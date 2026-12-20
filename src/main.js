// Flintdisk Games Launcher: main process.
// Finds each game's newest public GitHub release, downloads and unpacks it, keeps it updated,
// and starts it. No GitHub sign-in: it uses the public API, and falls back to the public
// release pages when the API's hourly limit for signed-out users runs out.
const { app, BrowserWindow, ipcMain, shell, dialog } = require('electron');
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
  autoUpdate: false,
  startFullscreen: false,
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

async function fetchReleasesApi(repo) {
  const cached = releaseCache[repo];
  const headers = { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
  if (cached && cached.etag && cached.source === 'api') headers['If-None-Match'] = cached.etag; // 304s don't count against the limit
  const res = await httpGet(`https://api.github.com/repos/${repo}/releases?per_page=30`, { headers });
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
    assets: r.assets.map((a) => ({ name: a.name, size: a.size, url: a.browser_download_url })),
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
  const updateAvailable = !!(inst && rel && l.asset && rel.tag !== installedTag);
  return {
    id: game.id,
    name: game.name,
    subtitle: game.subtitle || '',
    genre: game.genre,
    blurb: game.blurb,
    notes: game.notes || [],
    rating: game.rating || null,
    accent: game.accent,
    repo: game.repo,
    final: !!game.final,
    selfUpdates: !!game.selfUpdates,
    supported: !!plat,
    art: { dim: game.dim || 1, cover: `../games/${game.id}/cover.jpg`, thumb: `../games/${game.id}/thumb.jpg`, logo: `../games/${game.id}/logo.png` },
    installed: inst ? { version: displayVersion(inst.tag, game), tag: inst.tag, installedAt: inst.installedAt, playSeconds: inst.playSeconds || 0, lastPlayed: inst.lastPlayed || null, sizeBytes: inst.sizeBytes || 0 } : null,
    latest: rel ? {
      version: displayVersion(rel.tag, game), tag: rel.tag, name: rel.name, prerelease: rel.prerelease, publishedAt: rel.publishedAt,
      size: l.asset ? l.asset.size : 0, hasAsset: !!l.asset,
    } : null,
    checkError: l.error || null,
    checkedAt: l.checkedAt || null,
    updateAvailable,
    running: running.has(game.id),
    job: job ? { phase: job.phase, received: job.received, total: job.total, speed: job.speed, queued: job.queued, update: job.update } : null,
  };
}

const state = () => ({
  games: CATALOG.map(gameView),
  settings,
  platform: PLATFORM,
  version: app.getVersion(),
  apiLimited: Date.now() < apiBlockedUntil,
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
  if (settings.autoUpdate) {
    for (const g of CATALOG) {
      const v = gameView(g);
      if (v.updateAvailable && !v.running && !v.job) queueInstall(g.id, true);
    }
  }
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
      progress(job, 'download', base + got, total);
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
  if (wanted && wanted !== '.app') {
    const hit = found.find((f) => f.name.toLowerCase() === wanted.toLowerCase());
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
  if (!asset) throw new Error('This release has no download for your system');
  if (running.has(game.id)) throw new Error('Close the game before updating it');

  const dest = gameDir(game.id);
  const work = path.join(settings.gamesDir, '.work', game.id);
  await fsp.rm(work, { recursive: true, force: true });
  await fsp.mkdir(work, { recursive: true });

  try {
    if (plat.kind === 'manifest') {
      await installManifest(game, release, asset, dest, work, job);
    } else if (plat.kind === 'exe') {
      await downloadTo(asset.url, path.join(work, asset.name), job, 0, asset.size || null);
      progress(job, 'install');
      await fsp.mkdir(dest, { recursive: true });
      await fsp.rm(path.join(dest, asset.name), { force: true });
      await fsp.rename(path.join(work, asset.name), path.join(dest, asset.name));
    } else {
      const archive = path.join(work, asset.name);
      await downloadTo(asset.url, archive, job, 0, asset.size || null);
      if (job.abort.signal.aborted) throw new Error('cancelled');
      progress(job, 'extract');
      const out = path.join(work, 'files');
      await fsp.mkdir(out, { recursive: true });
      if (plat.kind === 'targz') await tar.x({ file: archive, cwd: out });
      else await extractZip(archive, { dir: out });
      await fsp.rm(archive, { force: true });
      progress(job, 'install');
      await mergeInto(await unwrapSingleFolder(out), dest);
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
}

// Bingit Hockey ships loose files plus a manifest with each file's sha256; fetch only what changed.
async function installManifest(game, release, asset, dest, work, job) {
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
  else proc = spawn(exe, [], { cwd: path.dirname(exe), detached: true, stdio: 'ignore' });
  const started = Date.now();
  running.set(id, { proc, started });
  inst.lastPlayed = new Date().toISOString();
  saveLibrary().catch(() => {});
  pushState();
  if (settings.minimizeOnPlay && win) setTimeout(() => win && win.minimize(), 600);
  const done = () => {
    if (!running.has(id)) return;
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

async function uninstall(id) {
  if (running.has(id)) throw new Error('Close the game first');
  cancelJob(id);
  await fsp.rm(gameDir(id), { recursive: true, force: true });
  delete library.games[id];
  await saveLibrary();
}

// ------------------------------------------------------------------ window
function createWindow() {
  win = new BrowserWindow({
    width: 1440, height: 860, minWidth: 1024, minHeight: 640,
    frame: false, backgroundColor: '#0d0b14', show: false,
    title: 'Flintdisk Games',
    icon: path.join(__dirname, 'renderer', 'icon.png'),
    fullscreen: !!settings.startFullscreen,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.removeMenu();
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.once('ready-to-show', () => win.show());
  win.on('maximize', () => send('window', { maximized: true }));
  win.on('unmaximize', () => send('window', { maximized: false }));
  win.on('enter-full-screen', () => send('window', { fullscreen: true }));
  win.on('leave-full-screen', () => send('window', { fullscreen: false }));
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
}

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => app.quit());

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
  handle('check', () => checkAll().then(state));
  handle('install', (id) => queueInstall(id, !!library.games[id]));
  handle('cancel', (id) => cancelJob(id));
  handle('play', (id) => play(id));
  handle('uninstall', (id) => uninstall(id).then(() => pushState()));
  handle('updateAll', () => { for (const g of CATALOG) { const v = gameView(g); if (v.updateAvailable && !v.running) queueInstall(g.id, true); } });
  handle('openFolder', (id) => shell.openPath(id ? gameDir(id) : settings.gamesDir));
  handle('openReleases', (id) => { const g = gameById(id); return shell.openExternal(`https://github.com/${g.repo}/releases`); });
  handle('openUrl', (url) => { if (/^https:\/\//.test(url)) return shell.openExternal(url); });
  handle('releaseNotes', (id) => {
    const l = latest[id];
    if (!l || !l.release) return null;
    return { name: l.release.name, tag: l.release.tag, publishedAt: l.release.publishedAt, body: l.release.body, format: l.release.bodyFormat };
  });
  handle('setSettings', async (patch) => {
    const allowed = ['minimizeOnPlay', 'autoUpdate', 'startFullscreen'];
    for (const k of allowed) if (k in patch) settings[k] = !!patch[k];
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
  win.webContents.once('did-finish-load', () => { pushState(); checkAll(); });
  if (process.env.FLINT_TEST) runTestScript(process.env.FLINT_TEST);
  setInterval(() => checkAll(), Math.max(5, settings.checkEveryMinutes) * 60 * 1000);
});

// Runs a JSON list of steps against the window: {wait}, {js}, {shot: file}, {waitFor: js}. Test use only.
async function runTestScript(file) {
  const steps = JSON.parse(fs.readFileSync(file, 'utf8'));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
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
