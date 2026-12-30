// Store pages (a full page per game: media, about, features, details, tags, what's new) and the shelf layouts
// (Row, Grid, List), chosen separately for the Library and Downloads tabs. Uses app.js's globals.

ICON.info = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>';
ICON.row = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="9" rx="2"/><path d="M3 17h4M10 17h4M17 17h4"/></svg>';
ICON.grid = '<svg viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/></svg>';
ICON.list = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="5" height="4" rx="1"/><rect x="3" y="10" width="5" height="4" rx="1"/><rect x="3" y="16" width="5" height="4" rx="1"/><path d="M11 6h10M11 12h10M11 18h10"/></svg>';
ICON.left = '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>';
ICON.right = '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>';
ICON.expand = '<svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';

// ------------------------------------------------------------ layouts
const LAYOUTS = [
  { id: 'row', name: 'Row', icon: ICON.row },
  { id: 'grid', name: 'Grid', icon: ICON.grid },
  { id: 'list', name: 'List', icon: ICON.list },
];
const layoutOf = (t = tab) => { const v = localStorage.getItem('layout:' + t); return LAYOUTS.some((l) => l.id === v) ? v : 'row'; };

function applyLayout() {
  const l = layoutOf();
  for (const x of LAYOUTS) document.body.classList.toggle('layout-' + x.id, x.id === l);
  // In Row the shelf is one line under the buttons, so up always goes to them; in Grid and List it moves between cards.
  // Grid and List keep moves inside the shelf; up from the top row goes to the selected game's buttons.
  if (l === 'grid') shelf.dataset.navStay = 'left right up';
  else if (l === 'list') shelf.dataset.navStay = 'left up';
  else delete shelf.dataset.navStay;
  shelf.dataset.navOutUp = '#actions .btn:not([disabled])';
  for (const el of shelf.children) {
    if (l === 'row') el.dataset.navUp = '#actions .btn';
    else delete el.dataset.navUp;
  }
  renderViews();
  shelf.scrollLeft = 0;
  shelf.scrollTop = 0;
}

function renderViews() {
  const l = layoutOf();
  $('#views').innerHTML = LAYOUTS.map((x) => `<button class="view${x.id === l ? ' on' : ''}" data-view="${x.id}" title="${x.name} view">${x.icon}</button>`).join('') + Nav.glyph('layout');
}

function setLayout(id) {
  localStorage.setItem('layout:' + tab, id);
  applyLayout();
  const c = currentCard();
  if (c) Nav.focus(c);
  renderHints();
}
function cycleLayout() {
  const i = LAYOUTS.findIndex((x) => x.id === layoutOf());
  setLayout(LAYOUTS[(i + 1) % LAYOUTS.length].id);
}
$('#views').addEventListener('click', (ev) => { const b = ev.target.closest('[data-view]'); if (b) setLayout(b.dataset.view); });

// What a card says about its game in the List view.
function cardStatus(g) {
  if (g.running) return 'Playing now';
  if (g.job) return g.job.queued ? 'Queued' : g.job.phase === 'download' && g.job.total ? `Downloading ${Math.floor((g.job.received / g.job.total) * 100)}%` : 'Installing';
  if (g.updateAvailable) return `Update to ${g.latest.version}`;
  if (g.installed) return g.installed.lastPlayed ? `Played ${ago(g.installed.lastPlayed)}` : `Installed · ${g.installed.version}`;
  if (!g.supported) return 'Not on this system';
  if (g.latest && g.latest.hasAsset) return g.latest.size ? `${g.latest.version} · ${bytes(g.latest.size)}` : g.latest.version;
  return g.checkError === 'No release yet' ? (g.preload ? 'Coming Soon... · Pre-loaded' : 'Coming Soon...') : 'Unavailable';
}

// ------------------------------------------------------------ the store page
const page = $('#page');
const pageScroll = $('#page-scroll');
let pageId = null;
let pageMedia = 0;
let pageSig = '';
const pageOpen = () => !page.hidden && !!pageId;

const PLATFORM_NAMES = { win32: 'Windows', linux: 'Linux', darwin: 'macOS' };
const dateOf = (iso) => (iso ? new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '');

function openPage(id) {
  const g = game(id);
  if (!g) return;
  if (!ageOk(g)) { select(id); return askAge(id); }
  if (onShelf(g)) select(id);
  const fresh = pageId !== id;
  pageId = id;
  if (fresh) pageMedia = 0;
  page.hidden = false;
  document.body.classList.add('page-open');
  Nav.setScope(page);
  renderPage(fresh);
  if (fresh) pageScroll.scrollTop = 0;
  Nav.focus($('#pg-actions .btn:not([disabled])') || $('[data-focus]', page));
  renderHints();
}

function closePage() {
  if (!pageOpen()) return false;
  const v = $('#pg-main video');
  if (v) v.pause();
  page.hidden = true;
  document.body.classList.remove('page-open');
  pageScroll.innerHTML = '';
  pageId = null;
  pageSig = '';
  Nav.setScope(baseScope());
  Nav.focus(baseFocus());
  renderHints();
  return true;
}

function detailRows(g) {
  const st = g.store, d = st.details || {};
  const rows = [];
  if (d.developer) rows.push(['Developer', d.developer]);
  if (d.released) rows.push(['Released', d.released]);
  rows.push(['Genre', g.genre]);
  if (d.players) rows.push(['Players', d.players]);
  if (d.online) rows.push(['Online', d.online]);
  if (d.controller) rows.push(['Controls', d.controller]);
  if (g.platforms.length) rows.push(['Platforms', g.platforms.map((p) => PLATFORM_NAMES[p] || p).join(', ')]);
  if (g.latest) rows.push(['Version', g.latest.version + (g.latest.prerelease ? ' (early access)' : g.final ? ' (final)' : '')]);
  if (g.latest && g.latest.publishedAt) rows.push([g.final ? 'Release date' : 'Updated', `${dateOf(g.latest.publishedAt)}${g.final ? '' : ` · ${ago(g.latest.publishedAt)}`}`]);
  if (g.latest && g.latest.size) rows.push(['Download', bytes(g.latest.size)]);
  if (g.installed) rows.push(['Installed', `${g.installed.version}${g.installed.sizeBytes ? ` · ${bytes(g.installed.sizeBytes)}` : ''}`]);
  if (g.installed && g.installed.playSeconds) rows.push(['Played', duration(g.installed.playSeconds)]);
  if (g.installed && g.installed.lastPlayed) rows.push(['Last played', ago(g.installed.lastPlayed)]);
  if (g.rating || g.ageGate) rows.push(['Age', g.rating || `${g.ageGate.age}+`]);
  return rows;
}

function mediaThumb(m, i) {
  const pic = m.type === 'image' ? `<img src="${m.src}" alt="" loading="lazy">`
    : m.poster ? `<img src="${m.poster}" alt="" loading="lazy">`
    : `<video src="${m.src}#t=3" preload="metadata" muted></video>`;
  return `<button class="pm-thumb${i === pageMedia ? ' on' : ''}" data-focus data-media="${i}" data-hint="View" title="${esc(m.caption)}">${pic}${m.type === 'video' ? `<span class="pm-play">${ICON.play}</span>` : ''}</button>`;
}

function showMedia(i, { focusThumb = false } = {}) {
  const g = game(pageId);
  const list = g.store.media;
  if (!list.length) return;
  pageMedia = (i + list.length) % list.length;
  const m = list[pageMedia];
  const box = $('#pg-main');
  const old = $('video', box);
  if (old) old.pause();
  box.innerHTML = (m.type === 'image'
    ? `<img src="${m.src}" alt="">`
    : `<video src="${m.src}" ${m.poster ? `poster="${m.poster}"` : ''} autoplay muted loop playsinline></video>`)
    + `<div class="pm-cap"><span>${esc(m.caption)}</span><em>${pageMedia + 1} / ${list.length}${m.type === 'video' ? ' · muted preview' : ''}</em></div>`
    + `<span class="pm-expand">${ICON.expand}</span>`;
  box.classList.toggle('pixel', !!g.store.pixel);
  page.querySelectorAll('.pm-thumb').forEach((t) => t.classList.toggle('on', +t.dataset.media === pageMedia));
  if (focusThumb) Nav.focus($(`.pm-thumb[data-media="${pageMedia}"]`, page));
}

// The launcher's controller layer (main.js startPadLayer): its layout, like Steam's controller layout view.
function padBlock(g) {
  if (!g.pad) return '';
  const h = g.pad.help || {};
  const list = (rows) => `<dl class="pad-list">${rows.map(([b, d]) => `<dt>${esc(b)}</dt><dd>${esc(d)}</dd>`).join('')}</dl>`;
  const off = S.settings.padLayer === false;
  if (g.pad.note) return `<div class="pg-block readable" data-focus tabindex="-1"><h2>Controller</h2><p>${esc(g.pad.note)}${off ? ' <b>(Turned off in Settings.)</b>' : ''}</p></div>`;
  const intro = g.pad.menuOnly
    ? 'This game plays with a controller by itself. Its menus need a pointer, so the launcher adds one while it shows the mouse:'
    : "This game has no controller support of its own, so the launcher plays it for you with its keyboard and mouse controls. Plug in an Xbox-style controller and start it from here:";
  return `<div class="pg-block readable" data-focus tabindex="-1"><h2>Controller</h2>
    <p>${intro}${off ? ' <b>(turned off in Settings)</b>' : ''}</p>
    <div class="pad-cols">${h.play ? `<div><h3>Playing</h3>${list(h.play)}</div>` : ''}${h.menu ? `<div><h3>In menus</h3>${list(h.menu)}</div>` : ''}</div></div>`;
}

function renderPage(full) {
  const g = game(pageId);
  if (!g) return closePage();
  const st = g.store;
  const root = document.documentElement;
  root.style.setProperty('--accent', g.accent);
  root.style.setProperty('--accent-ink', inkFor(g.accent));
  if (full) {
    setBackground(g.art.cover);
    root.style.setProperty('--bg-dim', g.art.dim);
    const sibs = g.group ? shown().filter((x) => x.group === g.group && x.id !== g.id) : [];
    const gr = g.group && groupById(g.group);
    pageScroll.innerHTML = `
      <div class="pg-top">
        <button class="btn square pg-back" data-focus id="pg-back" title="Back" data-hint="Back">${ICON.arrowLeft}</button>
        <div class="pg-crumb">${g.installed ? 'Library' : 'Downloads'}${gr ? ` <i>›</i> ${esc(gr.name)}` : ''} <i>›</i> <b>${esc(g.name)}</b></div>
      </div>
      <section class="pg-hero">
        <img class="pg-logo" src="${g.art.logo}" alt="${esc(g.name)}">
        ${st.tagline ? `<p class="pg-tagline">${esc(st.tagline)}</p>` : ''}
        <div class="meta" id="pg-meta"></div>
        <div class="actions" id="pg-actions"></div>
        <div class="progress" id="pg-progress" hidden><div class="bar"><i></i></div><div class="progress-text"><span class="pl"></span><span class="pn"></span></div></div>
        <div class="status-line" id="pg-status"></div>
      </section>
      ${st.media.length ? `<section class="pg-media">
        <button class="pm-main" id="pg-main" data-focus data-nav-right=".pm-thumb.on" data-hint="Full screen"></button>
        <div class="pm-strip" id="pg-strip">${st.media.map(mediaThumb).join('')}</div>
      </section>` : ''}
      <section class="pg-cols">
        <div class="pg-main">
          <div class="pg-block readable" data-focus tabindex="-1">
            <h2>About this game</h2>
            ${(st.about.length ? st.about : [g.blurb]).map((p) => `<p>${esc(p)}</p>`).join('')}
            ${g.notes.length ? `<div class="notes">${g.notes.map((n) => `<div>${esc(n)}</div>`).join('')}</div>` : ''}
          </div>
          ${st.features.length ? `<div class="pg-block readable" data-focus tabindex="-1"><h2>Features</h2><div class="pg-features">${st.features.map((f) => `<div class="feat"><b>${esc(f.title)}</b><span>${esc(f.text)}</span></div>`).join('')}</div></div>` : ''}
          ${padBlock(g)}
          ${bonusBlock(g)}
          <div class="pg-block" id="pg-news"><h2>What's new</h2><div class="pg-news-body notes-body" id="pg-news-body"><p class="empty">Loading the latest release notes…</p></div>
            <div class="pg-row"><button class="btn" data-focus id="pg-allnotes" data-hint="Open">${ICON.notes}<span>Full patch notes</span></button><button class="btn" data-focus id="pg-gh" data-hint="Open">${ICON.github}<span>All releases</span></button></div></div>
          ${sibs.length ? `<div class="pg-block"><h2>More in ${esc(gr ? gr.name : 'this series')}</h2><div class="pg-sibs">${sibs.map((x) => `<button class="pg-sib" data-focus data-sib="${x.id}" data-hint="Open"><img src="${x.art.thumb}" alt=""><img class="sl" src="${x.art.logo}" alt="${esc(x.name)}"><span>${esc(x.subtitle || x.genre)}</span></button>`).join('')}</div></div>` : ''}
        </div>
        <aside class="pg-side">
          <div class="pg-block readable" data-focus tabindex="-1"><h2>Details</h2><dl id="pg-details"></dl></div>
          ${st.tags.length ? `<div class="pg-block"><h2>Tags</h2><div class="pg-tags">${st.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</div></div>` : ''}
        </aside>
      </section>`;
    $('#pg-back').onclick = closePage;
    $('#pg-allnotes').onclick = () => openNotes(g.id);
    $('#pg-gh').onclick = () => launcher.openReleases(g.id);
    if (st.media.length) {
      $('#pg-main').onclick = () => openGallery(g.id, pageMedia);
      page.querySelectorAll('.pm-thumb').forEach((t) => {
        const i = +t.dataset.media;
        t.addEventListener('navfocus', () => { if (i !== pageMedia) showMedia(i); });
        t.addEventListener('mouseenter', () => { if (i !== pageMedia) showMedia(i); });
        t.addEventListener('click', () => openGallery(g.id, i));
      });
      showMedia(pageMedia);
    }
    page.querySelectorAll('[data-sib]').forEach((b) => b.addEventListener('click', () => openPage(b.dataset.sib)));
    loadNews(g);
    pageSig = '';
  }
  // The live parts: buttons, chips, download progress, details.
  $('#pg-meta').innerHTML = metaChips(g);
  const list = actionsFor(g).filter((a) => a.role !== 'page');
  const sig = g.id + '|' + list.map((a) => `${a.role}:${a.label || ''}:${a.cls}:${!!a.disabled}`).join('|');
  if (sig !== pageSig) {
    pageSig = sig;
    const box = $('#pg-actions');
    const cur = Nav.current();
    const had = cur && box.contains(cur) ? cur.dataset.role : null;
    box.innerHTML = '';
    for (const a of list) {
      const b = document.createElement('button');
      b.className = 'btn ' + a.cls;
      b.dataset.role = a.role;
      b.dataset.focus = '';
      if (a.hint) b.dataset.hint = a.hint;
      if (a.title) b.title = a.title;
      b.disabled = !!a.disabled;
      b.innerHTML = a.icon + (a.label ? `<span>${esc(a.label)}</span>` : '');
      if (a.run) b.addEventListener('click', () => a.run());
      box.appendChild(b);
    }
    if (had) Nav.focus($(`[data-role="${had}"]`, box) || $('.btn:not([disabled])', box) || $('#pg-back'));
  }
  const job = g.job, pg = $('#pg-progress');
  pg.hidden = !job;
  if (job) {
    const pct = job.total ? (job.received / job.total) * 100 : 0;
    $('.bar', pg).classList.toggle('indeterminate', job.queued || job.phase !== 'download' || !job.total);
    $('.bar i', pg).style.width = `${pct}%`;
    $('.pl', pg).textContent = (job.queued ? 'Waiting for other downloads' : { download: job.update ? 'Downloading update' : 'Downloading', extract: 'Unpacking', install: 'Installing', verify: 'Checking files' }[job.phase] || 'Working') + (job.phase === 'download' && job.total ? ` · ${Math.floor(pct)}%` : '');
    $('.pn', pg).textContent = job.phase === 'download' && job.total ? `${bytes(job.received)} of ${bytes(job.total)}` : '';
  }
  $('#pg-status').textContent = statusText(g);
  $('#pg-details').innerHTML = detailRows(g).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('');
}

async function loadNews(g) {
  const body = $('#pg-news-body');
  if (!g.latest) { body.innerHTML = '<p class="empty">No release yet.</p>'; $('#pg-allnotes').hidden = true; return; }
  let notes = null;
  try { notes = await launcher.releaseNotes(g.id); } catch {}
  if (pageId !== g.id || !body.isConnected) return;
  const html = !notes || !notes.body.trim() ? '<p class="empty">No patch notes for this release.</p>' : notes.format === 'html' ? sanitizeHtml(notes.body) : mdToHtml(notes.body);
  body.innerHTML = `<div class="pg-news-head"><b>${esc(notes ? notes.name : g.latest.name || g.latest.version)}</b>${notes && notes.publishedAt ? `<span>${esc(dateOf(notes.publishedAt))}</span>` : ''}</div>${html}`;
  body.querySelectorAll('[data-href]').forEach((a) => a.addEventListener('click', () => launcher.openUrl(a.dataset.href)));
  body.classList.toggle('long', body.scrollHeight > 320);
}

// Next or previous game page in the current tab (LB / RB), in shelf order.
function pageStep(step) {
  const list = shown().filter((g) => inTab(g));
  if (!list.length) return;
  const i = list.findIndex((g) => g.id === pageId);
  let j = i;
  for (let k = 0; k < list.length; k++) { j = (j + step + list.length) % list.length; if (ageOk(list[j])) break; }
  const g = list[j];
  if (g.group && folderOn(g.group) && openGroup !== g.group) { openGroup = g.group; localStorage.setItem('openGroup', g.group); for (const x of S.games) updateCard(x); updateFolders(); renderShelfSummary(); }
  else if (!inFolder(g) && openGroup) { openGroup = null; localStorage.removeItem('openGroup'); for (const x of S.games) updateCard(x); updateFolders(); renderShelfSummary(); }
  openPage(g.id);
}

// ------------------------------------------------------------ full-screen gallery
function openGallery(id, index) {
  const g = game(id);
  const list = g.store.media;
  const n = list.length;
  const m = list[index];
  const preview = $('#pg-main video');
  if (preview) preview.pause();
  modal.classList.add('video', 'gallery');
  openModal(`
    <div class="player${g.store.pixel ? ' pixel' : ''}">${m.type === 'image' ? `<img src="${m.src}" alt="">` : `<video id="gv" src="${m.src}" autoplay playsinline></video>`}</div>
    <footer class="vctl">
      <div class="vtitle"><b>${esc(m.caption || g.name)}</b><span>${index + 1} of ${n}</span></div>
      <button class="btn square" data-focus id="gv-prev" title="Previous" data-hint="Previous">${ICON.left}</button>
      ${m.type === 'video' ? `<button class="btn primary" data-focus id="gv-play" data-hint="Pause">${ICON.pause}<span>Pause</span></button>` : ''}
      <button class="btn square" data-focus id="gv-next" title="Next" data-hint="Next">${ICON.right}</button>
      <button class="btn" data-focus id="gv-close" data-hint="Close">Close</button>
    </footer>`, { focus: m.type === 'video' ? '#gv-play' : '#gv-next', onClose: () => { modal.classList.remove('video', 'gallery'); galleryAt = null; if (pageOpen()) { showMedia(index); const v = $('#pg-main video'); if (v) v.play().catch(() => {}); } } });
  galleryAt = { id, index };
  const v = $('#gv');
  if (v) {
    const sync = () => { const b = $('#gv-play'); if (!b) return; const on = !v.paused && !v.ended; b.innerHTML = (on ? ICON.pause : ICON.play) + `<span>${on ? 'Pause' : v.ended ? 'Replay' : 'Play'}</span>`; b.dataset.hint = on ? 'Pause' : 'Play'; renderHints(); };
    ['play', 'pause', 'ended'].forEach((e) => v.addEventListener(e, sync));
    const toggle = () => { if (v.ended) v.currentTime = 0; if (v.paused || v.ended) v.play(); else v.pause(); };
    v.addEventListener('click', toggle);
    $('#gv-play').onclick = toggle;
  }
  const go = (to, btn) => { if (v) { v.pause(); v.removeAttribute('src'); v.load(); } closeModal(); openGallery(id, (to + n) % n); Nav.focus($(btn)); };
  $('#gv-prev').onclick = () => go(index - 1, '#gv-prev');
  $('#gv-next').onclick = () => go(index + 1, '#gv-next');
  $('#gv-close').onclick = closeModal;
}
let galleryAt = null;
