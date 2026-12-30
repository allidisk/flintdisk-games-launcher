// Flintdisk Games Launcher: main process.
// Finds each game's newest public GitHub release, downloads and unpacks it, keeps it updated,
// and starts it. No GitHub sign-in: it uses the public API, and falls back to the public
// release pages when the API's hourly limit for signed-out users runs out.
const { app, BrowserWindow, ipcMain, shell, dialog, screen } = require('electron');
const path = require('path');
const fs = require('fs');
const fsp = fs.promises;
const crypto = require('crypto');
const { spawn } = require('child_process');
const { Readable } = require('stream');
const { once } = require('events');
const extractZip = require('extract-zip');
const tar = require('tar');
const CATALOG = require('./catalog');
const BONUS = require('./bonus');

const UA = 'FlintdiskGamesLauncher/' + app.getVersion();
const PLATFORM = process.platform;

// Test hooks (never set in normal use): separate profile, scripted steps and screenshots.
if (process.env.FLINT_USERDATA) app.setPath('userData', process.env.FLINT_USERDATA);
if (!process.env.FLINT_TEST && !app.requestSingleInstanceLock()) app.quit();

let win = null;

// ------------------------------------------------------------------ settings & state
const userDir = () => app.getPath('userData');
const settingsFile = () => path.join(userDir(), 'settings.json');
const cacheFile = () => path.join(userDir(), 'release-cache.json');

const DEFAULT_SETTINGS = {
  gamesDir: path.join(app.getPath('home'), 'Flintdisk Games'),
  minimizeOnPlay: true,
  autoUpdateLauncher: true,
  gamesFullscreen: true,   // games with a fullscreenArg (no full-screen option of their own) start full screen
  hidden: [], // ids of games hidden from the library
  preload: [], // ids of unreleased games to download as soon as they come out
  autoUpdate: false,
  startFullscreen: false,
  padLayer: true,          // the controller layer for games without (full) controller support of their own
  checkEveryMinutes: 30,
};
let settings = { ...DEFAULT_SETTINGS };
let releaseCache = {}; // repo -> { etag, fetchedAt, releases }
let library = { games: {} }; // lives in <gamesDir>/library.json so it travels with the folder

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}
async function writeJson(file, data) {
  await fsp.mkdir(path.dirname(file), { recursive: true });
  const tmp = file + '.tmp';
  await fsp.writeFile(tmp, JSON.stringify(data, null, 2));
  await fsp.rename(tmp, file);
}
const libraryFile = () => path.join(settings.gamesDir, 'library.json');
function loadLibrary() { library = readJson(libraryFile(), { games: {} }); if (!library.games) library.games = {}; }
const saveLibrary = () => writeJson(libraryFile(), library);
const gameDir = (id) => path.join(settings.gamesDir, id);

// ------------------------------------------------------------------ helpers
const send = (channel, payload) => { if (win && !win.isDestroyed()) win.webContents.send(channel, payload); };
const gameById = (id) => CATALOG.find((g) => g.id === id);
const platformOf = (g) => g.platforms[PLATFORM] || null;

async function httpGet(url, { headers = {}, signal } = {}) {
  const res = await fetch(url, { headers: { 'User-Agent': UA, ...headers }, redirect: 'follow', signal });
  return res;
}

async function sha256File(file) {
  const h = crypto.createHash('sha256');
  for await (const chunk of fs.createReadStream(file)) h.update(chunk);
  return h.digest('hex');
}

async function exists(p) { try { await fsp.access(p); return true; } catch { return false; } }

// ------------------------------------------------------------------ releases
// A release as the launcher sees it.
// { tag, name, prerelease, publishedAt, body, bodyFormat: 'markdown'|'html', assets: [{ name, size, url }] }

async function fetchReleasesApi(repo, apiBase = 'https://api.github.com') {
  const cached = releaseCache[repo];
  const headers = { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
  if (cached && cached.etag && cached.source === 'api') headers['If-None-Match'] = cached.etag; // 304s don't count against the limit
  const res = await httpGet(`${apiBase}/repos/${repo}/releases?per_page=30`, { headers });
  if (res.status === 304 && cached) { cached.fetchedAt = Date.now(); return cached.releases; }
  if (res.status === 404) return [];
  if (!res.ok) {
    const err = new Error(`GitHub API ${res.status}`);
    err.status = res.status;
    err.rateLimited = res.status === 403 || res.status === 429;
    err.reset = Number(res.headers.get('x-ratelimit-reset')) * 1000 || 0;
    throw err;
  }
  const json = await res.json();
  const releases = json.filter((r) => !r.draft).map((r) => ({
    tag: r.tag_name,
    name: r.name || r.tag_name,
    prerelease: !!r.prerelease,
    publishedAt: r.published_at,
    body: r.body || '',
    bodyFormat: 'markdown',
    assets: r.assets.map((a) => ({ name: a.name, size: a.size, url: a.browser_download_url, digest: a.digest || null })),
  }));
  releaseCache[repo] = { etag: res.headers.get('etag'), fetchedAt: Date.now(), releases, source: 'api' };
  return releases;
}

const decodeEntities = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

// Fallback without the API: the releases Atom feed (newest first, includes pre-releases)
// plus the release page's asset list.
async function fetchReleasesPages(repo, tagPrefix) {
  const res = await httpGet(`https://github.com/${repo}/releases.atom`);
  if (res.status === 404) return [];
  if (!res.ok) throw new Error(`GitHub ${res.status}`);
  const xml = await res.text();
  const entries = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map((m) => m[1]);
  const releases = [];
  for (const e of entries) {
    const href = (e.match(/<link[^>]*href="([^"]+)"/) || [])[1] || '';
    const tag = decodeURIComponent((href.match(/\/releases\/tag\/([^"?#]+)/) || [])[1] || '');
    if (!tag || (tagPrefix && !tag.startsWith(tagPrefix))) continue;
    releases.push({
      tag,
      name: decodeEntities((e.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || tag),
      prerelease: false,
      publishedAt: (e.match(/<updated>([^<]+)<\/updated>/) || [])[1] || null,
      body: decodeEntities((e.match(/<content[^>]*>([\s\S]*?)<\/content>/) || [])[1] || ''),
      bodyFormat: 'html',
      assets: null, // filled in below for the release we need
    });
    break; // only the newest matching one is needed
  }
  for (const r of releases) {
    const page = await httpGet(`https://github.com/${repo}/releases/expanded_assets/${encodeURIComponent(r.tag)}`);
    const html = page.ok ? await page.text() : '';
    const names = new Set();
    const re = new RegExp(`/${repo.replace('/', '\\/')}/releases/download/[^/"]+/([^"]+)"`, 'g');
    for (const m of html.matchAll(re)) names.add(decodeURIComponent(m[1]));
    r.assets = [...names].map((name) => ({ name, size: 0, url: `https://github.com/${repo}/releases/download/${encodeURIComponent(r.tag)}/${encodeURIComponent(name)}` }));
  }
  releaseCache[repo] = { fetchedAt: Date.now(), releases, source: 'pages' };
  return releases;
}

let apiBlockedUntil = process.env.FLINT_FORCE_PAGES ? Infinity : 0; // test hook: skip the API
async function getReleases(game) {
  if (Date.now() >= apiBlockedUntil) {
    try { return { releases: await fetchReleasesApi(game.repo), source: 'api' }; }
    catch (e) {
      if (e.rateLimited) apiBlockedUntil = e.reset || Date.now() + 15 * 60 * 1000;
      else if (!(e.status >= 500)) throw e;
    }
  }
  return { releases: await fetchReleasesPages(game.repo, game.tagPrefix), source: 'pages' };
}

// Newest stable release (for this game's tag prefix); if a repo only has pre-releases, the newest pre-release.
function pickRelease(game, releases) {
  const mine = releases.filter((r) => !game.tagPrefix || r.tag.startsWith(game.tagPrefix));
  return mine.find((r) => !r.prerelease) || mine[0] || null;
}

function pickAsset(game, release) {
  const plat = platformOf(game);
  if (!plat || !release || !release.assets) return null;
  return release.assets.find((a) => plat.asset.test(a.name)) || null;
}
// The whole-game archive a manifest game also ships, if any.
function pickFull(game, release) {
  const plat = platformOf(game);
  if (!plat || !plat.full || !release || !release.assets) return null;
  return release.assets.find((a) => plat.full.asset.test(a.name)) || null;
}

// ------------------------------------------------------------------ catalog state for the UI
const latest = {}; // id -> { release, asset, error, checkedAt, offline }

function displayVersion(tag, game) {
  let t = tag || '';
  if (game && game.tagPrefix && t.startsWith(game.tagPrefix)) t = t.slice(game.tagPrefix.length);
  return t.replace(/^v(?=\d)/, '');
}

function gameView(game) {
  const plat = platformOf(game);
  const inst = library.games[game.id] || null;
  const l = latest[game.id] || {};
  const rel = l.release || null;
  const job = jobs.find((j) => j.id === game.id);
  const installedTag = inst ? inst.tag : null;
  const full = pickFull(game, rel);
  const updateAvailable = !!(inst && rel && (l.asset || full) && rel.tag !== installedTag);
  return {
    id: game.id,
    name: game.name,
    subtitle: game.subtitle || '',
    genre: game.genre,
    blurb: game.blurb,
    notes: game.notes || [],
    rating: game.rating || null,
    ageGate: game.ageGate || null,
    accent: game.accent,
    final: !!game.final,
    selfUpdates: !!game.selfUpdates,
    pad: game.pad ? { help: game.pad.help || {}, menuOnly: !game.pad.play, note: game.pad.note || '' } : null,
    hidden: (settings.hidden || []).includes(game.id),
    preload: (settings.preload || []).includes(game.id),
    store: storeOf(game),
    platforms: Object.keys(game.platforms || {}),
    repo: game.repo,
    group: game.group || null,
    supported: !!plat,
    art: { dim: game.dim || 1, cover: `../games/${game.id}/cover.jpg`, thumb: `../games/${game.id}/thumb.jpg`, logo: `../games/${game.id}/logo.png`, trailers: (game.trailers || []).map((t) => ({ src: `../games/${game.id}/${t.file}`, title: t.title })) },
    installed: inst ? { version: displayVersion(inst.tag, game), tag: inst.tag, installedAt: inst.installedAt, playSeconds: inst.playSeconds || 0, lastPlayed: inst.lastPlayed || null, sizeBytes: inst.sizeBytes || 0 } : null,
    latest: rel ? {
      version: displayVersion(rel.tag, game), tag: rel.tag, name: rel.name, prerelease: rel.prerelease, publishedAt: rel.publishedAt,
      size: full ? full.size : l.asset ? l.asset.size : 0, hasAsset: !!(l.asset || full),
    } : null,
    checkError: l.error || null,
    checkedAt: l.checkedAt || null,
    updateAvailable,
    running: running.has(game.id),
    job: job ? { phase: job.phase, received: job.received, total: job.total, speed: job.speed, queued: job.queued, update: job.update } : null,
  };
}

// Store pages: src/games/<id>/store.json (text, tags, details) and media.json (screenshots and clips, made by
// tools/make-media.js). Read once; trailers come first in the gallery.
const storeCache = new Map();
function storeOf(game) {
  if (storeCache.has(game.id)) return storeCache.get(game.id);
  const dir = path.join(__dirname, 'games', game.id);
  const read = (f, d) => { try { return JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch { return d; } };
  const st = read('store.json', {});
  const url = (p) => `../games/${game.id}/${p}`;
  const media = [
    ...(game.trailers || []).map((t) => ({ type: 'video', src: url(t.file), caption: t.title, trailer: true })),
    ...read('media.json', []).map((m) => ({ ...m, src: url(m.src), poster: m.poster ? url(m.poster) : null })),
  ];
  const v = { pixel: !!st.pixel, tagline: st.tagline || '', about: st.about || [], features: st.features || [], tags: st.tags || [], details: st.details || {}, media };
  storeCache.set(game.id, v);
  return v;
}

// Shelf folders, with the art they borrow from their games.
const groupView = (gr) => ({
  id: gr.id, name: gr.name, blurb: gr.blurb, accent: gr.accent,
  art: { cover: `../games/${gr.cover}/cover.jpg`, logo: `../games/${gr.logo}/logo.png`, dim: (gameById(gr.cover) || {}).dim || 1 },
});

// ------------------------------------------------------------------ bonus content (src/bonus.js)
// Downloaded the first time it is opened into <userData>/bonus and kept. FLINT_BONUS_LOCAL=<folder> takes the files
// from that folder instead (testing before the bonus release is up).
const bonusMeta = readJson(path.join(__dirname, 'bonus', 'meta.json'), {});
const bonusJobs = new Map();   // id -> { promise, got, total, abort }
const bonusDir = () => path.join(userDir(), 'bonus');
const bonusById = (id) => BONUS.items.find((it) => it.id === id);
const bonusFile = (it) => path.join(bonusDir(), it.file);
// A saved copy counts only if it is the size this launcher expects: when a file is replaced in the bonus release
// (a fix), meta.json gets the new size and copies saved before are fetched again.
function bonusSaved(it) {
  try { const want = (bonusMeta[it.id] || {}).size; return !want || fs.statSync(bonusFile(it)).size === want; }
  catch { return false; }
}
function bonusView(it) {
  const m = bonusMeta[it.id] || {};
  const j = bonusJobs.get(it.id);
  return { ...it, pages: m.pages || 0, size: m.size || 0, aspect: m.aspect || 0.72, cover: `../bonus/${it.id}.jpg`,
    downloaded: bonusSaved(it), job: j ? { got: j.got, total: j.total } : null };
}
function bonusFetch(id) {
  const it = bonusById(id);
  if (!it) return Promise.reject(new Error('Unknown bonus item'));
  if (bonusSaved(it)) return Promise.resolve(bonusFile(it));
  if (bonusJobs.has(id)) return bonusJobs.get(id).promise;
  const j = { got: 0, total: (bonusMeta[id] || {}).size || 0, abort: new AbortController() };
  let last = 0;
  j.onProgress = (got, total) => {
    j.got = got; if (total) j.total = total;
    const now = Date.now();
    if (now - last > 120) { last = now; send('bonusProgress', { id, got, total: j.total }); }
  };
  j.promise = (async () => {
    try {
      if (process.env.FLINT_BONUS_LOCAL) {
        await fsp.mkdir(bonusDir(), { recursive: true });
        await fsp.copyFile(path.join(process.env.FLINT_BONUS_LOCAL, it.file), bonusFile(it));
      } else await downloadTo(BONUS.url(it), bonusFile(it), j);
      return bonusFile(it);
    } finally { bonusJobs.delete(id); pushState(); }
  })();
  bonusJobs.set(id, j);
  pushState();
  return j.promise;
}

const state = () => ({
  bonus: BONUS.items.map(bonusView),
  bonusKinds: BONUS.KINDS,
  games: CATALOG.map(gameView),
  groups: (CATALOG.groups || []).map(groupView),
  settings,
  platform: PLATFORM,
  version: app.getVersion(),
  apiLimited: Date.now() < apiBlockedUntil,
  self: selfView(),
});
const pushState = () => send('state', state());

let checking = false;
async function checkAll() {
  if (checking) return;
  checking = true;
  send('checking', true);
  // One request per repo, even when several games share it.
  const byRepo = new Map();
  for (const g of CATALOG) {
    if (!byRepo.has(g.repo)) byRepo.set(g.repo, []);
    byRepo.get(g.repo).push(g);
  }
  await Promise.all([...byRepo.entries()].map(async ([repo, games]) => {
    try {
      // A shared repo goes through the API once; the pages fallback is per prefix.
      let releases;
      const res = await getReleases(games[0]);
      if (res.source === 'pages' && games.length > 1) {
        releases = [];
        for (const g of games) releases.push(...(await fetchReleasesPages(repo, g.tagPrefix)));
        releaseCache[repo] = { fetchedAt: Date.now(), releases, source: 'pages' };
      } else releases = res.releases;
      for (const g of games) {
        const release = pickRelease(g, releases);
        latest[g.id] = { release, asset: pickAsset(g, release), checkedAt: Date.now(), error: release ? null : 'No release yet' };
      }
    } catch (e) {
      const cached = releaseCache[repo];
      for (const g of games) {
        const release = cached ? pickRelease(g, cached.releases) : null;
        latest[g.id] = { release, asset: pickAsset(g, release), checkedAt: Date.now(), error: navigatorOffline(e) ? 'Offline' : 'Could not reach GitHub' };
      }
    }
  }));
  await writeJson(cacheFile(), releaseCache).catch(() => {});
  checking = false;
  send('checking', false);
  pushState();
  runPreloads();
  if (settings.autoUpdate) {
    for (const g of CATALOG) {
      const v = gameView(g);
      if (v.updateAvailable && !v.running && !v.job) queueInstall(g.id, true);
    }
  }
}
// Pre-load: a game marked before it comes out downloads as soon as its first release is up. The mark is dropped
// once it is installed, so uninstalling it later doesn't bring it straight back.
function runPreloads() {
  const ids = settings.preload || [];
  if (!ids.length) return;
  const keep = [];
  for (const id of ids) {
    const g = gameById(id);
    if (!g || library.games[id]) continue;
    keep.push(id);
    const v = gameView(g);
    if (v.supported && v.latest && v.latest.hasAsset && !v.job) queueInstall(id);
  }
  if (keep.length !== ids.length) { settings.preload = keep; writeJson(settingsFile(), settings).catch(() => {}); pushState(); }
}
const navigatorOffline = (e) => /fetch failed|ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ETIMEDOUT/i.test(String(e && (e.cause ? e.cause.code || e.cause.message : e.message)));

// ------------------------------------------------------------------ downloads & installs
const jobs = []; // { id, phase, received, total, speed, queued, update, abort }
let jobRunning = false;

function queueInstall(id, update = false) {
  if (jobs.some((j) => j.id === id)) return;
  jobs.push({ id, phase: 'queued', received: 0, total: 0, speed: 0, queued: true, update, abort: new AbortController() });
  pushState();
  runJobs();
}

function cancelJob(id) {
  const j = jobs.find((x) => x.id === id);
  if (!j) return;
  j.abort.abort();
  if (j.queued) { jobs.splice(jobs.indexOf(j), 1); pushState(); }
}

async function runJobs() {
  if (jobRunning) return;
  jobRunning = true;
  while (jobs.length) {
    const job = jobs[0];
    job.queued = false;
    const game = gameById(job.id);
    try {
      await install(game, job);
      send('toast', { kind: 'ok', text: `${game.name} ${job.update ? 'updated' : 'installed'}`, id: game.id });
    } catch (e) {
      if (job.abort.signal.aborted) send('toast', { kind: 'info', text: `${game.name}: download cancelled`, id: game.id });
      else { console.error(e); send('toast', { kind: 'error', text: `${game.name}: ${e.message}`, id: game.id }); }
    }
    jobs.shift();
    pushState();
  }
  jobRunning = false;
}

function progress(job, phase, received, total) {
  const now = Date.now();
  job.phase = phase;
  if (received != null) {
    if (job._t && now - job._t > 0) {
      const inst = ((received - job._r) / (now - job._t)) * 1000;
      job.speed = job.speed ? job.speed * 0.8 + inst * 0.2 : inst;
    }
    if (!job._t || now - job._t >= 250) { job._t = now; job._r = received; }
    job.received = received;
  }
  if (total != null) job.total = total;
  if (!job._sent || now - job._sent > 120 || phase !== job._lastPhase) {
    job._sent = now; job._lastPhase = phase;
    send('progress', { id: job.id, phase, received: job.received, total: job.total, speed: job.speed });
  }
}

async function downloadTo(url, dest, job, base = 0, grandTotal = null) {
  await fsp.mkdir(path.dirname(dest), { recursive: true });
  const res = await httpGet(url, { signal: job.abort.signal });
  if (!res.ok) throw new Error(`Download failed (${res.status})`);
  const len = Number(res.headers.get('content-length')) || 0;
  const total = grandTotal != null ? grandTotal : len;
  const part = dest + '.part';
  const out = fs.createWriteStream(part);
  let got = 0;
  try {
    for await (const chunk of Readable.fromWeb(res.body)) {
      if (!out.write(chunk)) await once(out, 'drain');
      got += chunk.length;
      if (job.onProgress) job.onProgress(base + got, total); else progress(job, 'download', base + got, total);
    }
    out.end();
    await once(out, 'close');
  } catch (e) {
    out.destroy();
    await fsp.rm(part, { force: true });
    throw e;
  }
  await fsp.rm(dest, { force: true });
  await fsp.rename(part, dest);
  return got;
}

// Copy everything from src over dst (keeping files the game made itself), then remove src.
async function mergeInto(src, dst) {
  await fsp.mkdir(dst, { recursive: true });
  await fsp.cp(src, dst, { recursive: true, force: true });
  await fsp.rm(src, { recursive: true, force: true });
}

// If an archive holds a single top folder, use what's inside it.
async function unwrapSingleFolder(dir) {
  const entries = (await fsp.readdir(dir)).filter((n) => n !== '__MACOSX');
  if (entries.length === 1) {
    const only = path.join(dir, entries[0]);
    if ((await fsp.stat(only)).isDirectory() && !only.endsWith('.app')) return only;
  }
  return dir;
}

async function findExecutable(dir, wanted) {
  const found = [];
  async function walk(d, depth) {
    let items;
    try { items = await fsp.readdir(d, { withFileTypes: true }); } catch { return; }
    for (const it of items) {
      const p = path.join(d, it.name);
      if (it.isDirectory()) {
        if (it.name.endsWith('.app')) { found.push({ p, size: 1e12, name: it.name }); continue; }
        if (depth < 3 && !it.name.startsWith('.')) await walk(p, depth + 1);
      } else found.push({ p, name: it.name, size: (await fsp.stat(p)).size });
    }
  }
  await walk(dir, 0);
  // `wanted` is a file name or a list of them, best first.
  for (const w of [].concat(wanted || [])) {
    if (w === '.app') continue;
    const hit = found.find((f) => f.name.toLowerCase() === w.toLowerCase());
    if (hit) return hit.p;
  }
  let pool;
  if (PLATFORM === 'win32') pool = found.filter((f) => /\.exe$/i.test(f.name) && !/console|crash|unins|setup|redist|vc_?redist|UnityCrash/i.test(f.name));
  else if (PLATFORM === 'darwin') pool = found.filter((f) => f.name.endsWith('.app'));
  else pool = found.filter((f) => /\.(x86_64|sh|AppImage)$/i.test(f.name));
  pool.sort((a, b) => b.size - a.size);
  return pool[0] ? pool[0].p : null;
}

async function dirSize(dir) {
  let total = 0;
  async function walk(d) {
    let items; try { items = await fsp.readdir(d, { withFileTypes: true }); } catch { return; }
    for (const it of items) {
      const p = path.join(d, it.name);
      if (it.isDirectory()) await walk(p); else { try { total += (await fsp.stat(p)).size; } catch {} }
    }
  }
  await walk(dir);
  return total;
}

async function install(game, job) {
  const plat = platformOf(game);
  if (!plat) throw new Error('Not available for this system');
  let l = latest[game.id];
  if (!l || !l.release) { await checkAll(); l = latest[game.id]; }
  if (!l || !l.release) throw new Error('No release found');
  const { release, asset } = l;
  const full = pickFull(game, release);
  if (!asset && !full) throw new Error('This release has no download for your system');
  if (running.has(game.id)) throw new Error('Close the game before updating it');

  const dest = gameDir(game.id);
  const work = path.join(settings.gamesDir, '.work', game.id);
  await fsp.rm(work, { recursive: true, force: true });
  await fsp.mkdir(work, { recursive: true });

  try {
    if (plat.kind === 'manifest') {
      if (asset) await installManifest(game, release, asset, full, plat.full, dest, work, job);
      else await installArchive(full, plat.full.kind, dest, work, job); // archive only, no file list
    } else if (plat.kind === 'exe') {
      await downloadTo(asset.url, path.join(work, asset.name), job, 0, asset.size || null);
      progress(job, 'install');
      await fsp.mkdir(dest, { recursive: true });
      await fsp.rm(path.join(dest, asset.name), { force: true });
      await fsp.rename(path.join(work, asset.name), path.join(dest, asset.name));
    } else {
      await installArchive(asset, plat.kind, dest, work, job);
    }
  } finally {
    await fsp.rm(work, { recursive: true, force: true }).catch(() => {});
  }

  const exe = await findExecutable(dest, plat.exe);
  if (!exe) throw new Error('Installed, but no game program was found in the download');
  if (PLATFORM !== 'win32' && !exe.endsWith('.app')) await fsp.chmod(exe, 0o755).catch(() => {});
  const prev = library.games[game.id] || {};
  library.games[game.id] = {
    ...prev,
    tag: release.tag,
    exe: path.relative(dest, exe),
    installedAt: new Date().toISOString(),
    sizeBytes: await dirSize(dest),
  };
  await saveLibrary();
  writeGameShortcut(game);
  if ((settings.preload || []).includes(game.id)) {   // pre-load done: drop the mark
    settings.preload = settings.preload.filter((x) => x !== game.id);
    await writeJson(settingsFile(), settings).catch(() => {});
  }
}

// Download a zip or tar.gz and merge it over the game folder (files the game made itself are kept).
async function installArchive(asset, kind, dest, work, job) {
  const archive = path.join(work, asset.name);
  await downloadTo(asset.url, archive, job, 0, asset.size || null);
  if (job.abort.signal.aborted) throw new Error('cancelled');
  progress(job, 'extract');
  const out = path.join(work, 'files');
  await fsp.rm(out, { recursive: true, force: true });
  await fsp.mkdir(out, { recursive: true });
  if (kind === 'targz') await tar.x({ file: archive, cwd: out });
  else await extractZip(archive, { dir: out });
  await fsp.rm(archive, { force: true });
  progress(job, 'install');
  await mergeInto(await unwrapSingleFolder(out), dest);
}

// Bingit Hockey ships loose files plus a manifest with each file's sha256, and the whole game in one
// archive. Only the files that changed are fetched, unless the archive is the smaller download (a new
// install) or some loose file is missing from the release; then the archive is used, and checked
// against the manifest afterwards.
async function installManifest(game, release, asset, full, fullPlat, dest, work, job) {
  progress(job, 'verify');
  const res = await httpGet(asset.url, { signal: job.abort.signal });
  if (!res.ok) throw new Error(`Could not read the file list (${res.status})`);
  const manifest = await res.json();
  const byName = new Map(release.assets.map((a) => [a.name, a]));
  const need = [];
  for (const f of manifest.files) {
    const target = path.join(dest, f.path);
    if (!path.resolve(target).startsWith(path.resolve(dest) + path.sep)) throw new Error('Bad path in file list');
    let ok = false;
    try {
      const st = await fsp.stat(target);
      ok = st.size === f.size && (await sha256File(target)) === f.sha256;
    } catch {}
    if (!ok) need.push(f);
  }
  const total = need.reduce((s, f) => s + (f.size || 0), 0);
  const looseMissing = need.some((f) => !byName.has(f.asset));
  if (full && need.length && (full.size < total || looseMissing)) {
    await installArchive(full, fullPlat.kind, dest, work, job);
    progress(job, 'verify');
    for (const f of manifest.files) {
      const target = path.join(dest, f.path);
      const st = await fsp.stat(target).catch(() => null);
      if (!st || st.size !== f.size || (await sha256File(target)) !== f.sha256) throw new Error(`${f.path} did not match its checksum`);
    }
    progress(job, 'install', full.size, full.size);
    return;
  }
  let done = 0;
  for (const f of need) {
    const a = byName.get(f.asset);
    const url = a ? a.url : `https://github.com/${game.repo}/releases/download/${encodeURIComponent(release.tag)}/${encodeURIComponent(f.asset)}`;
    const tmp = path.join(work, f.asset);
    await downloadTo(url, tmp, job, done, total);
    if ((await sha256File(tmp)) !== f.sha256) throw new Error(`${f.path} did not match its checksum`);
    const target = path.join(dest, f.path);
    await fsp.mkdir(path.dirname(target), { recursive: true });
    await fsp.rm(target, { force: true });
    await fsp.rename(tmp, target);
    done += f.size || 0;
  }
  progress(job, 'install', total, total);
}

// ------------------------------------------------------------------ playing
const running = new Map(); // id -> { proc, started }

async function play(id) {
  const game = gameById(id);
  const inst = library.games[id];
  if (!inst) throw new Error('Not installed');
  if (running.has(id)) return;
  const dest = gameDir(id);
  let exe = path.join(dest, inst.exe);
  if (!(await exists(exe))) {
    exe = await findExecutable(dest, (platformOf(game) || {}).exe);
    if (!exe) throw new Error('The game files are missing. Reinstall it from the menu.');
    inst.exe = path.relative(dest, exe);
  }
  let proc;
  if (PLATFORM === 'darwin' && exe.endsWith('.app')) proc = spawn('open', ['-W', '-a', exe], { detached: true, stdio: 'ignore' });
  else {
    proc = spawn(exe, launchArgs(game), { cwd: path.dirname(exe), detached: true, stdio: 'ignore' });
  }
  const started = Date.now();
  const pad = startPadLayer(game, dest);
  running.set(id, { proc, started, pad });
  inst.lastPlayed = new Date().toISOString();
  saveLibrary().catch(() => {});
  pushState();
  if (settings.minimizeOnPlay && win) setTimeout(() => win && win.minimize(), 600);
  const done = () => {
    if (!running.has(id)) return;
    stopPadLayer(running.get(id).pad);
    running.delete(id);
    const g = library.games[id];
    if (g) { g.playSeconds = (g.playSeconds || 0) + Math.round((Date.now() - started) / 1000); saveLibrary().catch(() => {}); }
    pushState();
    if (settings.minimizeOnPlay && win && running.size === 0) { if (win.isMinimized()) win.restore(); win.focus(); }
  };
  proc.on('exit', done);
  proc.on('error', (e) => { done(); send('toast', { kind: 'error', text: `${game.name} could not start: ${e.message}` }); });
  proc.unref();
}

// ------------------------------------------------------------------ controller layer
// Games with a `pad` profile in the catalog get tools/pad/flintpad.c running beside them: it turns an Xbox-style
// pad into that game's own keys and mouse while the game is in front (like a Steam Input config, without Steam).
// It stops, letting go of everything, when we close its stdin.
const padExe = () => app.isPackaged ? path.join(process.resourcesPath, 'flintpad.exe') : path.join(__dirname, '..', 'build', 'flintpad.exe');
function startPadLayer(game, dest) {
  if (PLATFORM !== 'win32' || !game.pad || settings.padLayer === false || !fs.existsSync(padExe())) return null;
  try {
    const lines = game.pad.solo ? ['solo'] : [];
    for (const mode of ['play', 'menu', 'always']) if (game.pad[mode]) lines.push(`mode ${mode}`, ...game.pad[mode]);
    const file = path.join(userDir(), 'pad', `${game.id}.txt`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, lines.join('\n') + '\n');
    const p = spawn(padExe(), [file, dest], { stdio: ['pipe', 'ignore', 'ignore'], windowsHide: true });
    p.on('error', () => {});
    p.stdin.on('error', () => {});
    return p;
  } catch { return null; }
}
function stopPadLayer(p) { try { if (p && p.exitCode === null) p.stdin.end(); } catch {} }

async function uninstall(id) {
  if (running.has(id)) throw new Error('Close the game first');
  cancelJob(id);
  await fsp.rm(gameDir(id), { recursive: true, force: true });
  delete library.games[id];
  await saveLibrary();
  removeGameShortcut(gameById(id));
}

// ------------------------------------------------------------------ Start menu shortcuts (Windows)
// Everything goes in a "Flintdisk Games" Start menu folder: the launcher itself, and each installed game.
const startMenuDir = () => process.env.FLINT_STARTMENU || path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Flintdisk Games');
const LAUNCHER_LINK = 'Flintdisk Games Launcher.lnk';
const linkName = (game) => game.name.replace(/[\\/:*?"<>|]/g, '') + '.lnk';

function writeLink(file, target, extra = {}) {
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const opts = { target, cwd: path.dirname(target), icon: target, iconIndex: 0, ...extra };
    // Leave a link alone when it already points at the right program with the right options.
    try { const cur = shell.readShortcutLink(file); if (cur.target === target && (cur.args || '') === (opts.args || '')) return; } catch {}
    shell.writeShortcutLink(file, 'create', opts) || shell.writeShortcutLink(file, 'replace', opts);
  } catch (e) { console.error('shortcut', file, e.message); }
}

// A game's launch options: the full-screen option for games that have no full-screen setting of their own.
function launchArgs(game) {
  const fsArg = (platformOf(game) || {}).fullscreenArg;
  return fsArg && settings.gamesFullscreen !== false ? [fsArg] : [];
}

function writeGameShortcut(game) {
  if (PLATFORM !== 'win32' || !game) return;
  const inst = library.games[game.id];
  if (!inst || !inst.exe) return;
  writeLink(path.join(startMenuDir(), linkName(game)), path.join(gameDir(game.id), inst.exe), { description: game.blurb.slice(0, 250), args: launchArgs(game).join(' ') });
}
function removeGameShortcut(game) {
  if (PLATFORM !== 'win32' || !game) return;
  fs.rmSync(path.join(startMenuDir(), linkName(game)), { force: true });
}

// The launcher's own shortcut. The installer makes it (in the same folder); the portable .exe makes it here.
function writeLauncherShortcut() {
  if (PLATFORM !== 'win32') return;
  const kind = selfKind();
  if (kind === 'portable') writeLink(path.join(startMenuDir(), LAUNCHER_LINK), process.env.FLINT_SELF_TARGET || process.env.PORTABLE_EXECUTABLE_FILE, { description: 'Flintdisk Games Launcher' });
  // Version 1.0.0's installer put a "Flintdisk Games" shortcut at the top of the Start menu; it lives in the folder now.
  if (kind === 'installer') {
    const old = path.join(path.dirname(startMenuDir()), 'Flintdisk Games.lnk');
    try { if (shell.readShortcutLink(old).target.toLowerCase() === process.execPath.toLowerCase()) fs.rmSync(old, { force: true }); } catch {}
  }
}

// Make the Start menu match the library: shortcuts for installed games, none for the rest.
function syncShortcuts() {
  if (PLATFORM !== 'win32') return;
  writeLauncherShortcut();
  for (const g of CATALOG) {
    const inst = library.games[g.id];
    if (inst && fs.existsSync(path.join(gameDir(g.id), inst.exe || ''))) writeGameShortcut(g);
    else removeGameShortcut(g);
    // A renamed game: drop shortcuts made under its old name.
    for (const old of g.oldNames || []) fs.rmSync(path.join(startMenuDir(), linkName({ name: old })), { force: true });
  }
}

// ------------------------------------------------------------------ launcher self-update
// The launcher updates itself from the public releases of its own repo.
//  - Portable .exe: the new portable .exe is downloaded, and a small hidden PowerShell script copies it
//    over the old file once the launcher has closed (same file name, so shortcuts keep working).
//  - Installed: the new setup .exe is downloaded and run silently; it replaces the installed copy.
// A ready update goes in when the launcher closes, or straight away with "Restart to update".
const SELF_REPO = 'allidisk/flintdisk-games-launcher';
const SELF_API = process.env.FLINT_SELF_API || 'https://api.github.com'; // test hook: local fake release feed
const self = { status: 'idle', version: null, notes: '', received: 0, total: 0, file: null, error: null, applying: false, checkedAt: null };
const selfStageFile = () => path.join(userDir(), 'updates', 'staged.json');

function selfKind() {
  if (process.env.FLINT_SELF_KIND) return process.env.FLINT_SELF_KIND; // test hook
  if (!app.isPackaged || PLATFORM !== 'win32') return null;
  return process.env.PORTABLE_EXECUTABLE_FILE ? 'portable' : 'installer';
}
function cmpVersions(a, b) {
  const pa = String(a).replace(/^v/, '').split(/[.+-]/).map((x) => parseInt(x, 10) || 0);
  const pb = String(b).replace(/^v/, '').split(/[.+-]/).map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < 3; i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
  return 0;
}
const currentVersion = () => process.env.FLINT_FAKE_VERSION || app.getVersion(); // test hook
function selfView() {
  return { kind: selfKind(), current: currentVersion(), status: self.status, version: self.version, received: self.received, total: self.total, error: self.error, checkedAt: self.checkedAt };
}
const pushSelf = () => send('self', selfView());

function loadStagedSelfUpdate() {
  const st = readJson(selfStageFile(), null);
  if (!st) return;
  if (st.file && fs.existsSync(st.file) && st.kind === selfKind() && cmpVersions(st.version, currentVersion()) > 0) {
    Object.assign(self, { status: 'ready', version: st.version, file: st.file });
  } else {
    // Already applied (or for another kind of install): clean up.
    fsp.rm(path.join(userDir(), 'updates'), { recursive: true, force: true }).catch(() => {});
  }
}

let selfChecking = false;
async function checkSelf(manual = false) {
  const kind = selfKind();
  if (!kind || selfChecking || ['downloading', 'ready'].includes(self.status)) return;
  selfChecking = true;
  self.status = 'checking'; self.error = null; pushSelf();
  try {
    let releases;
    try { releases = await fetchReleasesApi(SELF_REPO, SELF_API); }
    catch (e) { if (SELF_API !== 'https://api.github.com') throw e; releases = await fetchReleasesPages(SELF_REPO); }
    const rel = releases.find((r) => !r.prerelease && /^v?\d+\.\d+\.\d+$/.test(r.tag));
    self.checkedAt = Date.now();
    if (!rel || cmpVersions(rel.tag, currentVersion()) <= 0) { self.status = 'none'; self.version = null; }
    else {
      const re = kind === 'portable' ? /-portable\.exe$/i : /-setup\.exe$/i;
      const asset = (rel.assets || []).find((a) => re.test(a.name));
      if (!asset) { self.status = 'none'; }
      else {
        Object.assign(self, { status: 'available', version: rel.tag.replace(/^v/, ''), notes: rel.body, asset });
        if (settings.autoUpdateLauncher && !manual) downloadSelf().catch(() => {});
      }
    }
  } catch (e) {
    self.status = 'error'; self.error = 'Could not check for launcher updates';
  }
  selfChecking = false;
  pushSelf();
}

async function downloadSelf() {
  if (self.status !== 'available' || !self.asset) return;
  const asset = self.asset;
  const dir = path.join(userDir(), 'updates');
  await fsp.mkdir(dir, { recursive: true });
  const dest = path.join(dir, asset.name);
  self.status = 'downloading'; self.received = 0; self.total = asset.size || 0; pushSelf();
  let last = 0;
  const job = {
    abort: new AbortController(),
    onProgress: (got, total) => { self.received = got; self.total = total; const now = Date.now(); if (now - last > 200) { last = now; pushSelf(); } },
  };
  try {
    await downloadTo(asset.url, dest, job, 0, asset.size || null);
    if (asset.size && (await fsp.stat(dest)).size !== asset.size) throw new Error('The download was incomplete');
    if (asset.digest && asset.digest.startsWith('sha256:') && (await sha256File(dest)) !== asset.digest.slice(7)) throw new Error('The download did not match its checksum');
    self.file = dest;
    self.status = 'ready';
    await writeJson(selfStageFile(), { version: self.version, file: dest, kind: selfKind() });
    send('toast', { kind: 'ok', text: `Launcher ${self.version} is ready. It installs when you close the launcher, or restart to update now.` });
  } catch (e) {
    await fsp.rm(dest, { force: true }).catch(() => {});
    self.status = 'error'; self.error = e.message;
  }
  pushSelf();
}

function applySelfUpdate(relaunch) {
  if (self.status !== 'ready' || !self.file || self.applying) return;
  if (jobs.length) throw new Error('Wait for game downloads to finish first');
  self.applying = true;
  const kind = selfKind();
  if (kind === 'installer') {
    const args = ['--updated', '/S'];
    if (relaunch) args.push('--force-run');
    spawn(self.file, args, { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  } else if (kind === 'portable') {
    const target = process.env.FLINT_SELF_TARGET || process.env.PORTABLE_EXECUTABLE_FILE;
    const script = path.join(userDir(), 'updates', 'apply-update.ps1');
    fs.writeFileSync(script, [
      'param([string]$New, [string]$Target, [string]$Stage, [int]$Relaunch)',
      '# Copies the new launcher over the old one once the old one has closed and released the file.',
      '$log = Join-Path (Split-Path -Parent $Stage) "apply.log"',
      'Add-Content -LiteralPath $log -Value ("{0} updating {1}" -f (Get-Date -Format s), $Target)',
      '$ok = $false',
      'for ($i = 0; $i -lt 240; $i++) {',
      '  try { Copy-Item -LiteralPath $New -Destination $Target -Force -ErrorAction Stop; $ok = $true; break }',
      '  catch { Start-Sleep -Milliseconds 500 }',
      '}',
      'Add-Content -LiteralPath $log -Value ("{0} copied={1}" -f (Get-Date -Format s), $ok)',
      'if ($ok) { Remove-Item -LiteralPath $New -Force -ErrorAction SilentlyContinue; Remove-Item -LiteralPath $Stage -Force -ErrorAction SilentlyContinue }',
      'if ($Relaunch -eq 1) { Start-Process -FilePath $Target }',
    ].join('\r\n'));
    // Started through cmd's "start" so the helper outlives the launcher even where a plain
    // detached child would be closed along with it.
    spawn('cmd.exe', ['/d', '/c', 'start', '""', '/b', 'powershell.exe', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', script,
      '-New', self.file, '-Target', target, '-Stage', selfStageFile(), '-Relaunch', relaunch ? '1' : '0'],
      { detached: true, stdio: 'ignore', windowsHide: true, windowsVerbatimArguments: false }).unref();
  } else { self.applying = false; return; }
  if (relaunch) app.quit();
}

// ------------------------------------------------------------------ window
// The layout is made for at least 1200x700. In a smaller window (a big Windows scale, a small screen) the page is
// zoomed out to fit, down to 80%, rather than cut off. Bigger windows stay at 100%: text is never made larger.
function fitZoom() {
  if (!win || win.isDestroyed()) return;
  const [w, h] = win.getContentSize();
  const z = Math.max(0.8, Math.min(1, w / 1200, h / 700));
  if (Math.abs(win.webContents.getZoomFactor() - z) > 0.005) win.webContents.setZoomFactor(z);
}

function createWindow() {
  // Sized from the screen it opens on, in Windows' scaled pixels: at 150% a 1080p screen (a handheld PC's) has
  // room for about 1280x690, less than the 1440x860 the launcher would like, so it opens maximized there.
  const wa = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
  const small = wa.width < 1400 || wa.height < 820;
  win = new BrowserWindow({
    width: Math.min(1440, Math.round(wa.width * 0.92)), height: Math.min(860, Math.round(wa.height * 0.92)),
    minWidth: Math.min(960, wa.width), minHeight: Math.min(540, wa.height), center: true,
    frame: false, backgroundColor: '#0d0b14', show: false,
    title: 'Flintdisk Games',
    icon: path.join(__dirname, 'renderer', 'icon.png'),
    fullscreen: !!settings.startFullscreen,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.removeMenu();
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.once('ready-to-show', () => { if (small && !settings.startFullscreen) win.maximize(); fitZoom(); win.show(); });
  win.on('resize', fitZoom);
  screen.on('display-metrics-changed', fitZoom);
  win.on('maximize', () => send('window', { maximized: true }));
  win.on('unmaximize', () => send('window', { maximized: false }));
  win.on('enter-full-screen', () => send('window', { fullscreen: true }));
  win.on('leave-full-screen', () => send('window', { fullscreen: false }));
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
}

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => app.quit());
// A downloaded launcher update that wasn't applied with "Restart" goes in quietly when the launcher closes.
app.on('before-quit', () => { if (self.status === 'ready' && !self.applying) { try { applySelfUpdate(false); } catch (e) { console.error(e); } } });

const handle = (name, fn) => ipcMain.handle(name, async (_e, ...args) => {
  try { return { ok: true, value: await fn(...args) }; } catch (e) { return { ok: false, error: e.message }; }
});

app.whenReady().then(async () => {
  settings = { ...DEFAULT_SETTINGS, ...readJson(settingsFile(), {}) };
  releaseCache = readJson(cacheFile(), {});
  loadLibrary();
  // Show cached release info right away; refresh in the background.
  for (const g of CATALOG) {
    const c = releaseCache[g.repo];
    if (c) { const release = pickRelease(g, c.releases); latest[g.id] = { release, asset: pickAsset(g, release), checkedAt: c.fetchedAt }; }
  }

  handle('state', () => state());
  handle('bonusRead', async (id) => new Uint8Array(await fsp.readFile(await bonusFetch(id))));
  handle('bonusCancel', (id) => { const j = bonusJobs.get(id); if (j) j.abort.abort(); });
  handle('bonusDelete', async (id) => { const it = bonusById(id); if (it) await fsp.rm(bonusFile(it), { force: true }); pushState(); });
  handle('bonusOpenFile', async (id) => { const it = bonusById(id); if (it && fs.existsSync(bonusFile(it))) { const e = await shell.openPath(bonusFile(it)); if (e) throw new Error(e); } });
  handle('bonusSave', async (id) => {
    const it = bonusById(id);
    const r = await dialog.showSaveDialog(win, { title: 'Save a copy', defaultPath: path.join(app.getPath('documents'), it.file), filters: [{ name: 'PDF', extensions: ['pdf'] }] });
    if (r.canceled || !r.filePath) return false;
    await fsp.copyFile(await bonusFetch(id), r.filePath);
    return true;
  });
  handle('check', () => checkAll().then(state));
  handle('install', (id) => queueInstall(id, !!library.games[id]));
  handle('cancel', (id) => cancelJob(id));
  handle('play', (id) => play(id));
  handle('uninstall', (id) => uninstall(id).then(() => pushState()));
  handle('updateAll', () => { for (const g of CATALOG) { const v = gameView(g); if (v.updateAvailable && !v.running && !v.hidden) queueInstall(g.id, true); } });
  handle('openFolder', (id) => shell.openPath(id ? gameDir(id) : settings.gamesDir));
  handle('openReleases', (id) => { const g = gameById(id); return shell.openExternal(`https://github.com/${g.repo}/releases`); });
  handle('openUrl', (url) => { if (/^https:\/\//.test(url)) return shell.openExternal(url); });
  handle('releaseNotes', (id) => {
    const l = latest[id];
    if (!l || !l.release) return null;
    return { name: l.release.name, tag: l.release.tag, publishedAt: l.release.publishedAt, body: l.release.body, format: l.release.bodyFormat };
  });
  handle('setSettings', async (patch) => {
    const allowed = ['minimizeOnPlay', 'autoUpdate', 'startFullscreen', 'autoUpdateLauncher', 'gamesFullscreen', 'padLayer'];
    const wasFs = settings.gamesFullscreen;
    for (const k of allowed) if (k in patch) settings[k] = !!patch[k];
    if (settings.gamesFullscreen !== wasFs) syncShortcuts();   // shortcuts carry the full-screen option too
    if (Array.isArray(patch.hidden)) settings.hidden = [...new Set(patch.hidden.filter((id) => gameById(id)))];
    if (Array.isArray(patch.preload)) settings.preload = [...new Set(patch.preload.filter((id) => gameById(id)))];
    if (Array.isArray(patch.preload)) setImmediate(runPreloads);   // already out? start now
    await writeJson(settingsFile(), settings);
    pushState();
    return settings;
  });
  handle('chooseGamesDir', async () => {
    if (jobs.length) throw new Error('Wait for downloads to finish first');
    const r = await dialog.showOpenDialog(win, { title: 'Choose where to keep your games', properties: ['openDirectory', 'createDirectory'], defaultPath: settings.gamesDir });
    if (r.canceled || !r.filePaths[0]) return settings;
    settings.gamesDir = r.filePaths[0];
    await writeJson(settingsFile(), settings);
    loadLibrary();
    syncShortcuts();
    pushState();
    return settings;
  });
  handle('win', (action) => {
    if (!win) return;
    if (action === 'min') win.minimize();
    else if (action === 'max') (win.isMaximized() ? win.unmaximize() : win.maximize());
    else if (action === 'close') win.close();
    else if (action === 'fullscreen') win.setFullScreen(!win.isFullScreen());
    return { maximized: win.isMaximized(), fullscreen: win.isFullScreen() };
  });

  createWindow();
  syncShortcuts();
  win.webContents.once('did-finish-load', () => { pushState(); checkAll(); });
  if (process.env.FLINT_TEST) runTestScript(process.env.FLINT_TEST);
  setInterval(() => { checkAll(); checkSelf(); }, Math.max(5, settings.checkEveryMinutes) * 60 * 1000);
  loadStagedSelfUpdate();
  setTimeout(() => checkSelf(), 4000);
  handle('selfCheck', () => checkSelf(true).then(selfView));
  handle('selfDownload', () => downloadSelf().then(selfView));
  handle('selfApply', () => applySelfUpdate(true));
});

// Runs a JSON list of steps against the window: {wait}, {js}, {shot: file}, {waitFor: js}. Test use only.
async function runTestScript(file) {
  const steps = JSON.parse(fs.readFileSync(file, 'utf8'));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  win.webContents.on('console-message', (e, level, message, line, source) => { if (level >= 2) console.log(`[console] ${message} (${path.basename(source || '')}:${line})`); });
  await new Promise((r) => win.webContents.once('did-finish-load', r));
  for (const s of steps) {
    try {
      if (s.wait) await sleep(s.wait);
      if (s.js) console.log('[js]', JSON.stringify(await win.webContents.executeJavaScript(s.js)));
      if (s.waitFor) { const t0 = Date.now(); while (!(await win.webContents.executeJavaScript(s.waitFor)) && Date.now() - t0 < (s.timeout || 600000)) await sleep(500); console.log('[waitFor]', s.waitFor.slice(0, 60), Date.now() - t0, 'ms'); }
      if (s.shot) { const img = await win.webContents.capturePage(); fs.writeFileSync(s.shot, img.toPNG()); console.log('[shot]', s.shot); }
      if (s.size) win.setContentSize(s.size[0], s.size[1]);
    } catch (e) { console.log('[step error]', e.message); }
  }
  if (!process.env.FLINT_KEEP) app.quit();
}
