/* global Nav, launcher */
const $ = (s, root = document) => root.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const ICON = {
  play: '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l12-7.5z" fill="currentColor" stroke="none"/></svg>',
  download: '<svg viewBox="0 0 24 24"><path d="M12 3v12m0 0-5-5m5 5 5-5M5 21h14"/></svg>',
  update: '<svg viewBox="0 0 24 24"><path d="M12 19V7m0 0-5 5m5-5 5 5M5 3h14"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  notes: '<svg viewBox="0 0 24 24"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></svg>',
  more: '<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="19" cy="12" r="1.6" fill="currentColor"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  folder: '<svg viewBox="0 0 24 24"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
  github: '<svg viewBox="0 0 24 24"><path d="M9 19c-4 1.5-4-2-6-2.5m12 5v-3.5a3 3 0 0 0-.9-2.4c3-.3 6.1-1.5 6.1-6.6a5.2 5.2 0 0 0-1.4-3.6 4.8 4.8 0 0 0-.1-3.6s-1.1-.3-3.7 1.4a12.6 12.6 0 0 0-6.6 0C5.8 1.5 4.7 1.8 4.7 1.8a4.8 4.8 0 0 0-.1 3.6A5.2 5.2 0 0 0 3.2 9c0 5.1 3.1 6.3 6.1 6.6a3 3 0 0 0-.9 2.4V22"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6m4-6v6M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13M9 7V4h6v3"/></svg>',
  repair: '<svg viewBox="0 0 24 24"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/></svg>',
  clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  pad: '<svg viewBox="0 0 24 24"><path d="M7 9h4M9 7v4M15.5 9.5h.01M18 8h.01M6.3 5h11.4a3 3 0 0 1 3 2.6l1 7.2a2.8 2.8 0 0 1-5 2.2L15 15H9l-1.7 2a2.8 2.8 0 0 1-5-2.2l1-7.2A3 3 0 0 1 6.3 5z"/></svg>',
  hide: '<svg viewBox="0 0 24 24"><path d="M3 3l18 18M10.6 5.1A10.4 10.4 0 0 1 12 5c6 0 9.5 7 9.5 7a17 17 0 0 1-3.1 3.9M6.6 6.6C4 8.4 2.5 12 2.5 12S6 19 12 19a9.6 9.6 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>',
  film: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9.2v5.6l4.8-2.8z" fill="currentColor" stroke="none"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14" stroke-width="3.2"/></svg>',
  back10: '<svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v5h5"/><text x="12" y="15.5" text-anchor="middle" font-size="7.5" font-weight="900" fill="currentColor" stroke="none">10</text></svg>',
  prevT: '<svg viewBox="0 0 24 24"><path d="M6 5v14"/><path d="M19 5v14L9 12z" fill="currentColor" stroke="none"/></svg>',
  nextT: '<svg viewBox="0 0 24 24"><path d="M18 5v14"/><path d="M5 5v14l10-7z" fill="currentColor" stroke="none"/></svg>',
  fwd10: '<svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.4-5.7M20 4v5h-5"/><text x="12" y="15.5" text-anchor="middle" font-size="7.5" font-weight="900" fill="currentColor" stroke="none">10</text></svg>',
  arrowLeft: '<svg viewBox="0 0 24 24"><path d="M19 12H5m0 0 6-6m-6 6 6 6"/></svg>',
  lock: '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
};

// ------------------------------------------------------------ formatting
function bytes(n) {
  if (!n) return '';
  const u = ['B', 'KB', 'MB', 'GB'];
  let i = 0;
  while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
  return `${n >= 100 || i === 0 ? Math.round(n) : n.toFixed(1)} ${u[i]}`;
}
function ago(iso) {
  if (!iso) return '';
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'just now';
  const m = s / 60, h = m / 60, d = h / 24;
  if (m < 60) return `${Math.round(m)} min ago`;
  if (h < 24) return `${Math.round(h)} h ago`;
  if (d < 2) return 'yesterday';
  if (d < 30) return `${Math.round(d)} days ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}
function duration(sec) {
  if (!sec) return '';
  const h = Math.floor(sec / 3600), m = Math.round((sec % 3600) / 60);
  return h ? `${h} h ${m} min` : `${Math.max(1, m)} min`;
}
function eta(job) {
  if (!job.speed || !job.total) return '';
  const s = (job.total - job.received) / job.speed;
  if (!isFinite(s) || s < 0) return '';
  return s < 60 ? `${Math.ceil(s)} s left` : `${Math.ceil(s / 60)} min left`;
}
function inkFor(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 150 ? '#170f1c' : '#ffffff';
}

// ------------------------------------------------------------ state
let S = null;
let SELF = null; // launcher self-update status
let selectedId = localStorage.getItem('selected:' + (localStorage.getItem('tab') === 'downloads' ? 'downloads' : 'library')) || localStorage.getItem('selected') || null;
const game = (id) => S && S.games.find((g) => g.id === id);
const shown = () => (S ? S.games.filter((g) => !g.hidden) : []); // games on the shelf (not hidden)
const selected = () => game(selectedId) || shown()[0];

// ------------------------------------------------------------ shelf
const shelf = $('#shelf');
const cards = new Map();

// ------------------------------------------------------------ folders (groups of games on the shelf)
// A game with a group lives in that folder. Closed, the folder is one card; open, the shelf shows only its games,
// after a Back card. The hero shows the folder's own page while its card (or its Back card) is selected.
let openGroup = localStorage.getItem('openGroup') || null;
let heroFolder = null;
const groupById = (id) => S && (S.groups || []).find((x) => x.id === id);
// ------------------------------------------------------------ tabs: Library (installed games) and Downloads (the rest)
// A game being downloaded stays in Downloads with its progress until it is installed, then moves to Library.
let tab = localStorage.getItem('tab') === 'downloads' ? 'downloads' : 'library';
const inTab = (g, t = tab) => (t === 'library') === !!g.installed;
const tabCount = (t) => shown().filter((g) => inTab(g, t)).length;
const emptyTab = () => !!S && !tabCount(tab);
const members = (gid) => shown().filter((g) => g.group === gid && inTab(g));
// A folder only shows when it holds two or more games in this tab; a lone game sits on the shelf by itself.
const folderOn = (gid) => !!gid && members(gid).length >= 2;
const inFolder = (g) => folderOn(g.group);
const onShelf = (g) => !!g && !g.hidden && inTab(g) && (openGroup ? g.group === openGroup : !inFolder(g));
let emptyCard = null;
const folderCards = new Map();
const backCards = new Map();
const visibleCards = () => [...shelf.children].filter((el) => !el.hidden);
function currentCard() {
  if (emptyTab()) return emptyCard;
  if (heroFolder) return openGroup === heroFolder ? backCards.get(heroFolder) : folderCards.get(heroFolder);
  return cards.get(selectedId);
}

function buildShelf() {
  for (const g of S.games) {
    if (cards.has(g.id)) continue;
    const el = document.createElement('button');
    el.className = 'card';
    el.dataset.focus = '';
    el.dataset.id = g.id;
    el.dataset.navUp = '#actions .btn';
    el.innerHTML = `<img class="thumb" src="${g.art.thumb}" alt="" loading="lazy"><div class="fade"></div><img class="clogo" src="${g.art.logo}" alt="${esc(g.name)}"><div class="badge" hidden></div><div class="cinfo"><b>${esc(g.name)}</b><small></small></div><div class="cbar" hidden><i></i></div>`;
    el.addEventListener('navfocus', () => select(g.id));
    el.addEventListener('click', () => select(g.id));
    el.addEventListener('dblclick', () => { if (tab === 'downloads') openPage(g.id); else primaryAction(); });
    shelf.appendChild(el);
    cards.set(g.id, el);
  }
  if (!emptyCard) {
    emptyCard = document.createElement('button');
    emptyCard.className = 'card empty';
    emptyCard.dataset.focus = '';
    emptyCard.dataset.empty = '';
    emptyCard.dataset.navUp = '#actions .btn';
    emptyCard.innerHTML = `<div class="backin">${ICON.download}<b></b><small></small></div>`;
    emptyCard.addEventListener('click', () => setTab(tab === 'library' ? 'downloads' : 'library'));
    shelf.appendChild(emptyCard);
  }
  for (const gr of S.groups || []) {
    const first = S.games.find((g) => g.group === gr.id);
    if (folderCards.has(gr.id) || !first) continue;
    const f = document.createElement('button');
    f.className = 'card folder';
    f.dataset.focus = '';
    f.dataset.folder = gr.id;
    f.dataset.navUp = '#actions .btn';
    f.innerHTML = `<div class="stack"></div><div class="fade"></div><div class="flabel"><b>${ICON.folder}${esc(gr.name)}</b><small></small></div><div class="badge" hidden></div>`;
    f.addEventListener('navfocus', () => showFolder(gr.id));
    f.addEventListener('click', () => showFolder(gr.id));
    f.addEventListener('dblclick', () => openFolder(gr.id));
    shelf.insertBefore(f, cards.get(first.id));
    folderCards.set(gr.id, f);
    const b = document.createElement('button');
    b.className = 'card back';
    b.dataset.focus = '';
    b.dataset.back = gr.id;
    b.dataset.navUp = '#actions .btn';
    b.innerHTML = `<div class="backin">${ICON.arrowLeft}<b>All games</b><small>Leave ${esc(gr.name)}</small></div>`;
    b.addEventListener('navfocus', () => showFolder(gr.id));
    b.addEventListener('click', () => closeFolder());
    shelf.prepend(b);
    backCards.set(gr.id, b);
  }
}

function updateFolders() {
  if (emptyCard) emptyCard.hidden = !emptyTab();
  for (const gr of S.groups || []) {
    const f = folderCards.get(gr.id), b = backCards.get(gr.id);
    if (!f) continue;
    const list = members(gr.id);
    f.hidden = !!openGroup || list.length < 2;
    b.hidden = openGroup !== gr.id;
    f.classList.toggle('selected', heroFolder === gr.id && !openGroup);
    b.classList.toggle('selected', heroFolder === gr.id && openGroup === gr.id);
    f.style.setProperty('--accent', gr.accent);
    b.style.setProperty('--accent', gr.accent);
    // The newest three games' covers, fanned like a stack, newest in front.
    const top = list.slice(-3);
    const sig = top.map((g) => g.id).join();
    if (f.dataset.sig !== sig) {
      f.dataset.sig = sig;
      $('.stack', f).innerHTML = top.map((g, i) => `<img src="${g.art.thumb}" alt="" style="--i:${top.length - 1 - i}">`).join('');
    }
    $('small', f).textContent = `${list.length} game${list.length === 1 ? '' : 's'}${tab === 'downloads' ? ' to download' : ''}`;
    const badge = $('.badge', f);
    const upd = list.filter((g) => g.updateAvailable).length;
    let html = '', cls = '';
    if (list.some((g) => g.running)) { html = 'PLAYING'; cls = 'run'; }
    else if (list.some((g) => g.job)) html = 'INSTALLING';
    else if (upd) { html = `${ICON.update}${upd > 1 ? upd + ' UPDATES' : 'UPDATE'}`; cls = 'update'; }
    badge.hidden = !html;
    badge.className = 'badge ' + cls;
    badge.innerHTML = html;
  }
}

function showFolder(gid) {
  if (!groupById(gid)) return;
  const changed = heroFolder !== gid;
  heroFolder = gid;
  for (const g of S.games) updateCard(g);
  updateFolders();
  if (changed) renderDetails(true);
  renderHints();
}

function openFolder(gid) {
  const list = members(gid);
  if (list.length < 2) return;
  openGroup = gid;
  localStorage.setItem('openGroup', gid);
  const pick = list.find((g) => g.id === selectedId) || list.find((g) => g.id === localStorage.getItem('last:' + gid)) || list[0];
  heroFolder = null;
  select(pick.id);
  updateFolders();
  renderShelfSummary();
  Nav.focus(cards.get(pick.id));
}

function closeFolder() {
  const gid = openGroup;
  if (!gid) return false;
  openGroup = null;
  localStorage.removeItem('openGroup');
  showFolder(gid);
  renderShelfSummary();
  Nav.focus(folderCards.get(gid));
  return true;
}

function updateCard(g) {
  const el = cards.get(g.id);
  if (!el) return;
  el.hidden = !onShelf(g);
  el.classList.toggle('selected', g.id === selectedId && !heroFolder && !emptyTab());
  el.classList.toggle('not-installed', !g.installed);
  el.style.setProperty('--accent', g.accent);
  const badge = $('.badge', el);
  let html = '', cls = '';
  if (g.running) { html = 'PLAYING'; cls = 'run'; }
  else if (g.job) { html = g.job.queued ? 'QUEUED' : g.job.phase === 'download' && g.job.total ? `${Math.floor((g.job.received / g.job.total) * 100)}%` : 'INSTALLING'; }
  else if (g.updateAvailable) { html = `${ICON.update}UPDATE`; cls = 'update'; }
  else if (g.installed) { html = ICON.check; cls = 'ok'; }
  else if (!g.supported) { html = ICON.lock; }
  badge.hidden = !html;
  badge.className = 'badge ' + cls;
  badge.innerHTML = html;
  $('.cinfo small', el).textContent = cardStatus(g);
  const bar = $('.cbar', el);
  bar.hidden = !(g.job && !g.job.queued);
  if (g.job && g.job.total) $('i', bar).style.width = `${(g.job.received / g.job.total) * 100}%`;
}

// Library, Downloads and Bonus. Bonus is its own view on top of the shelf (bonus.js); `tab` stays the shelf's tab.
const inBonus = () => typeof bonusOpen === 'function' && bonusOpen();
function tabsHtml() {
  const on = (id) => (id === 'bonus' ? inBonus() : !inBonus() && tab === id);
  const t = (id, label, n) => `<button class="tab${on(id) ? ' on' : ''}" data-tab="${id}">${label}<em>${n}</em></button>`;
  return `${Nav.glyph('tabPrev')}${t('library', 'Library', tabCount('library'))}${t('downloads', 'Downloads', tabCount('downloads'))}${(S.bonus || []).length ? t('bonus', 'Bonus', S.bonus.length) : ''}${Nav.glyph('tabNext')}`;
}
function goTab(t) {
  if (t === 'bonus') return openBonus();
  if (inBonus()) closeBonus();
  setTab(t);
}
// What is underneath a modal or a game page, to give the controller back to when it closes.
function baseScope() {
  if (typeof readerOpen === 'function' && readerOpen()) return $('#reader');
  if (pageOpen()) return page;
  if (inBonus()) return $('#bonus');
  return null;
}
function baseFocus() {
  if (typeof readerOpen === 'function' && readerOpen()) return $('#rd-stage');
  if (pageOpen()) return $('[data-focus]', page);
  if (inBonus()) return bonusFocusEl();
  return currentCard();
}

function renderShelfSummary() {
  const gr = openGroup && groupById(openGroup);
  $('#tabs').innerHTML = tabsHtml();
  $('#crumb').innerHTML = gr ? `<i>›</i>${esc(gr.name)}` : '';
  const list = (gr ? members(gr.id) : shown().filter((g) => inTab(g)));
  const updates = list.filter((g) => g.updateAvailable).length;
  const nHidden = S.games.filter((g) => g.hidden && inTab(g) && (!gr || g.group === gr.id)).length;
  const busy = list.filter((g) => g.job && !g.installed).length;
  const bits = [];
  if (gr) bits.push(`${list.length} game${list.length === 1 ? '' : 's'}`);
  if (nHidden) bits.push(`${nHidden} hidden`);
  if (busy) bits.push(`${busy} downloading`);
  if (updates) bits.push(`${updates} update${updates > 1 ? 's' : ''}`);
  $('#shelf-summary').textContent = bits.join(' · ');
  const btn = $('#btn-update-all');
  btn.hidden = updates < 2;
  $('#update-count').textContent = updates;
}

// ------------------------------------------------------------ hero / details
let bgFront = $('#bg-a'), bgBack = $('#bg-b');
let shownId = null;

function setBackground(src) {
  if (bgFront.getAttribute('src') === src) return;
  bgBack.onload = () => {
    bgBack.classList.add('show');
    bgFront.classList.remove('show');
    [bgFront, bgBack] = [bgBack, bgFront];
  };
  bgBack.src = src;
}

// ------------------------------------------------------------ age confirmation
const ageOk = (g) => !g.ageGate || localStorage.getItem(`age-ok:${g.id}`) === '1';
let lastClearId = null; // last game that needs no confirmation, to go back to on "No"

function askAge(id) {
  const g = game(id);
  if (!g || ageOk(g) || !layer.hidden) return;
  let answered = false;
  openModal(`
    <header><img src="${g.art.logo}" alt=""><div><h3>This game contains mature content</h3><div class="sub">${esc(g.name)} is for players aged ${g.ageGate.age} and over</div></div></header>
    <div class="body"><p style="margin:0;color:#ddd8ec;line-height:1.55"><b>${esc(g.name)} ${esc(g.ageGate.warning)}.</b> It is not suitable for children. Please confirm you are ${g.ageGate.age} or older to view it.</p></div>
    <footer><button class="btn" data-focus id="age-no" data-hint="Go back">No, go back</button><button class="btn primary" data-focus id="age-yes" data-hint="Confirm"><span>I'm ${g.ageGate.age} or older</span></button></footer>`, {
    focus: '#age-no',
    onClose: () => {
      if (answered) return;
      // "No", B / Esc, or a click outside: go back to another game.
      const ids = S.games.filter(onShelf).map((x) => x.id);
      const i = ids.indexOf(id);
      const back = (lastClearId && lastClearId !== id && game(lastClearId)) ? lastClearId : (ids[i - 1] || ids[i + 1]);
      select(back);
      returnFocus = cards.get(back);
    },
  });
  $('#age-no').onclick = closeModal;
  $('#age-yes').onclick = () => { answered = true; localStorage.setItem(`age-ok:${id}`, '1'); closeModal(); };
}

function select(id) {
  if (!onShelf(game(id))) return;
  if (ageOk(game(id))) lastClearId = id;
  const changed = id !== selectedId || !!heroFolder;
  heroFolder = null;
  selectedId = id;
  if (game(id).group) localStorage.setItem('last:' + game(id).group, id);   // where to land when the folder opens again
  localStorage.setItem('selected', id);
  localStorage.setItem('selected:' + tab, id);
  for (const g of S.games) updateCard(g);
  updateFolders();
  if (changed || shownId !== id) renderDetails(true);
  if (!ageOk(game(id))) askAge(id);
}

function statusText(g) {
  const bits = [];
  if (g.installed && g.installed.playSeconds) bits.push(`Played ${duration(g.installed.playSeconds)}`);
  if (g.installed && g.installed.lastPlayed) bits.push(`last played ${ago(g.installed.lastPlayed)}`);
  if (g.checkError && g.checkError !== 'No release yet') bits.push(g.checkError === 'Offline' ? 'Offline: showing the last known versions' : 'Could not reach GitHub: showing the last known versions');
  return bits.join(' · ');
}

function metaChips(g) {
  const c = [];
  c.push(`<span class="chip accent">${esc(g.genre)}</span>`);
  if (g.rating) c.push(`<span class="chip rating">${esc(g.rating)}</span>`);
  if (g.installed) {
    if (g.updateAvailable) c.push(`<span class="chip warn">Installed <b>${esc(g.installed.version)}</b></span><span class="chip ok">New <b>${esc(g.latest.version)}</b></span>`);
    else c.push(`<span class="chip ok">${ICON.check}Installed <b>${esc(g.installed.version)}</b></span>`);
  } else if (g.latest) c.push(`<span class="chip">Version <b>${esc(g.latest.version)}</b></span>`);
  if (!g.latest && !g.installed && g.checkError === 'No release yet') c.push(g.preload ? `<span class="chip ok">${ICON.check}Pre-loaded: downloads when it comes out</span>` : '');
  if (g.latest && g.latest.prerelease) c.push('<span class="chip warn">Early access</span>');
  if (g.latest && g.latest.publishedAt && !g.final) c.push(`<span class="chip">${ICON.clock}${esc(ago(g.latest.publishedAt))}</span>`);
  if (g.final && g.latest) c.push('<span class="chip">Final release</span>');
  const size = g.installed && g.installed.sizeBytes ? g.installed.sizeBytes : g.latest && g.latest.size;
  if (size) c.push(`<span class="chip">${bytes(size)}</span>`);
  return c.join('');
}

// Decide what the buttons are; the signature avoids rebuilding (and losing focus) on every tick.
function actionsFor(g) {
  const list = [];
  if (!g.supported) list.push({ role: 'primary', cls: 'primary', icon: ICON.lock, label: 'Not on this system', disabled: true });
  else if (g.job) list.push({ role: 'primary', cls: 'primary busy', icon: ICON.x, label: g.job.queued ? 'Queued · Cancel' : 'Cancel', hint: 'Cancel', run: () => launcher.cancel(g.id) });
  else if (g.running) list.push({ role: 'primary', cls: 'primary busy', icon: ICON.play, label: 'Playing', disabled: true });
  else if (g.updateAvailable) {
    list.push({ role: 'primary', cls: 'primary update', icon: ICON.update, label: 'Update', hint: 'Update', run: () => launcher.install(g.id) });
    list.push({ role: 'play', cls: '', icon: ICON.play, label: 'Play', hint: 'Play', run: () => doPlay(g.id) });
  } else if (g.installed) list.push({ role: 'primary', cls: 'primary', icon: ICON.play, label: 'Play', hint: 'Play', run: () => doPlay(g.id) });
  else if (g.latest && g.latest.hasAsset) list.push({ role: 'primary', cls: 'primary', icon: ICON.download, label: 'Install', hint: 'Install', run: () => launcher.install(g.id) });
  else if (g.checkError === 'No release yet') {
    list.push({ role: 'primary', cls: 'primary', icon: ICON.clock, label: 'Coming Soon...', disabled: true });
    list.push(g.preload
      ? { role: 'preload', cls: 'on', icon: ICON.check, label: 'Pre-loaded', hint: 'Cancel pre-load', run: () => setPreload(g.id, false) }
      : { role: 'preload', cls: '', icon: ICON.download, label: 'Pre-load', hint: 'Pre-load', run: () => setPreload(g.id, true) });
  } else list.push({ role: 'primary', cls: 'primary', icon: ICON.clock, label: 'Unavailable', disabled: true });
  if (g.art.trailers.length) list.push({ role: 'trailer', cls: 'square', icon: ICON.film, title: g.art.trailers.length > 1 ? `Watch trailers (${g.art.trailers.length})` : 'Watch trailer', hint: g.art.trailers.length > 1 ? 'Trailers' : 'Trailer', run: () => openTrailer(g.id) });
  list.push({ role: 'page', cls: 'square', icon: ICON.info, title: 'Game page', hint: 'Game page', run: () => openPage(g.id) });
  if (g.latest) list.push({ role: 'notes', cls: 'square', icon: ICON.notes, title: 'Patch notes', hint: 'Patch notes', run: () => openNotes(g.id) });
  list.push({ role: 'more', cls: 'square', icon: ICON.more, title: 'More options', hint: 'Options', run: () => openMenu(g.id) });
  return list;
}

let actionsSig = '';
function renderActions(g) {
  drawActions(g.id, actionsFor(g));
}
function drawActions(key, list) {
  const sig = key + '|' + list.map((a) => `${a.role}:${a.label || ''}:${a.cls}:${!!a.disabled}`).join('|');
  if (sig === actionsSig) return;
  actionsSig = sig;
  const box = $('#actions');
  const cur = Nav.current();
  const hadFocus = cur && box.contains(cur) ? cur.dataset.role : null;
  box.innerHTML = '';
  for (const a of list) {
    const b = document.createElement('button');
    b.className = 'btn ' + a.cls;
    b.dataset.role = a.role;
    b.dataset.focus = '';
    b.dataset.navDown = '.card.selected';
    if (a.hint) b.dataset.hint = a.hint;
    if (a.title) b.title = a.title;
    b.disabled = !!a.disabled;
    b.innerHTML = a.icon + (a.label ? `<span>${esc(a.label)}</span>` : '');
    if (a.run) b.addEventListener('click', () => a.run());
    box.appendChild(b);
  }
  if (hadFocus) {
    const again = $(`[data-role="${hadFocus}"]`, box) || $('.btn:not([disabled])', box);
    if (again) Nav.focus(again); else Nav.focus(currentCard());
  }
  renderHints();
}

function renderProgress(g) {
  const box = $('#progress');
  const job = g.job;
  box.hidden = !job;
  if (!job) return;
  const bar = $('.bar', box);
  const pct = job.total ? (job.received / job.total) * 100 : 0;
  const indeterminate = job.queued || job.phase !== 'download' || !job.total;
  bar.classList.toggle('indeterminate', indeterminate);
  $('#progress-fill').style.width = `${pct}%`;
  const label = job.queued ? 'Waiting for other downloads' : { download: job.update ? 'Downloading update' : 'Downloading', extract: 'Unpacking', install: 'Installing', verify: 'Checking files' }[job.phase] || 'Working';
  $('#progress-label').textContent = label + (job.phase === 'download' && job.total ? ` · ${Math.floor(pct)}%` : '');
  $('#progress-numbers').textContent = job.phase === 'download' && job.total ? `${bytes(job.received)} of ${bytes(job.total)}${job.speed ? ` · ${bytes(job.speed)}/s` : ''}${eta(job) ? ` · ${eta(job)}` : ''}` : '';
}

function renderFolderDetails(gr, animate) {
  const root = document.documentElement;
  root.style.setProperty('--accent', gr.accent);
  root.style.setProperty('--accent-ink', inkFor(gr.accent));
  const key = 'folder:' + gr.id;
  if (shownId !== key) {
    shownId = key;
    setBackground(gr.art.cover);
    root.style.setProperty('--bg-dim', gr.art.dim);
    $('#game-logo').src = gr.art.logo;
    $('#game-logo').alt = gr.name;
    if (animate) { const d = $('#details'); d.classList.remove('swap'); void d.offsetWidth; d.classList.add('swap'); }
  }
  const list = members(gr.id);
  const upd = list.filter((g) => g.updateAvailable).length;
  $('#game-meta').innerHTML = `<span class="chip accent">${ICON.folder}Folder</span><span class="chip${tab === 'library' ? ' ok' : ''}">${list.length} game${list.length === 1 ? '' : 's'} ${tab === 'library' ? 'installed' : 'to download'}</span>${upd ? `<span class="chip warn">${upd} update${upd > 1 ? 's' : ''}</span>` : ''}`;
  $('#game-blurb').textContent = gr.blurb;
  $('#game-notes').innerHTML = `<div>${list.map((g) => esc(g.name)).join(' · ')}</div>`;
  const open = openGroup === gr.id;
  drawActions(key + (open ? ':open' : ''), [open
    ? { role: 'primary', cls: 'primary', icon: ICON.arrowLeft, label: 'All games', hint: 'All games', run: () => closeFolder() }
    : { role: 'primary', cls: 'primary', icon: ICON.folder, label: 'Open', hint: 'Open', run: () => openFolder(gr.id) }]);
  $('#progress').hidden = true;
  $('#status-line').textContent = '';
}

function renderEmptyDetails() {
  const lib = tab === 'library';
  const key = 'empty:' + tab;
  if (shownId !== key) {
    shownId = key;
    const pick = shown()[0];
    if (pick) setBackground(pick.art.cover);
    document.documentElement.style.setProperty('--bg-dim', 1.6);
  }
  document.documentElement.style.setProperty('--accent', '#ff8a3d');
  document.documentElement.style.setProperty('--accent-ink', inkFor('#ff8a3d'));
  $('#game-logo').removeAttribute('src');
  $('#game-logo').alt = '';
  $('#details').classList.add('empty');
  $('#game-meta').innerHTML = `<h1 class="empty-title">${lib ? 'No games installed yet' : "You've got every game"}</h1>`;
  $('#game-blurb').textContent = lib ? 'Pick one in Downloads and install it. It shows up here once it is ready to play.' : 'Everything is installed, so it all lives in your Library. New games show up here when they come out.';
  $('#game-notes').innerHTML = '';
  drawActions(key, [{ role: 'primary', cls: 'primary', icon: lib ? ICON.download : ICON.play, label: lib ? 'Browse Downloads' : 'Go to Library', hint: lib ? 'Downloads' : 'Library', run: () => setTab(lib ? 'downloads' : 'library') }]);
  $('#progress').hidden = true;
  $('#status-line').textContent = '';
  const c = emptyCard;
  if (c) { $('b', c).textContent = lib ? 'Nothing installed' : 'All installed'; $('small', c).textContent = lib ? 'Open Downloads' : 'Open Library'; }
}

function renderDetails(animate = false) {
  if (emptyTab()) return renderEmptyDetails();
  $('#details').classList.remove('empty');
  if (heroFolder && groupById(heroFolder)) return renderFolderDetails(groupById(heroFolder), animate);
  const g = selected();
  if (!g) return;
  const root = document.documentElement;
  root.style.setProperty('--accent', g.accent);
  root.style.setProperty('--accent-ink', inkFor(g.accent));
  if (shownId !== g.id) {
    shownId = g.id;
    setBackground(g.art.cover);
    document.documentElement.style.setProperty('--bg-dim', g.art.dim);
    $('#game-logo').src = g.art.logo;
    $('#game-logo').alt = g.name;
    if (animate) { const d = $('#details'); d.classList.remove('swap'); void d.offsetWidth; d.classList.add('swap'); }
  }
  $('#game-meta').innerHTML = metaChips(g);
  $('#game-blurb').textContent = g.blurb;
  const notes = [...g.notes];
  if (g.selfUpdates && g.installed) notes.push('This game can also update itself from its own menu.');
  $('#game-notes').innerHTML = notes.map((n) => `<div>${esc(n)}</div>`).join('');
  renderActions(g);
  renderProgress(g);
  $('#status-line').textContent = statusText(g);
}

// ------------------------------------------------------------ actions
function primaryAction() {
  if (heroFolder || emptyTab()) { const b = $('#actions [data-role="primary"]'); if (b && !b.disabled) b.click(); return; }
  if (!ageOk(game(selectedId))) return askAge(selectedId);
  const b = $('#actions [data-role="primary"]');
  if (b && !b.disabled) b.click();
}
async function doPlay(id) {
  try { await launcher.play(id); toast('info', `Starting ${game(id).name}…`); } catch (e) { toast('error', e.message); }
}

// ------------------------------------------------------------ modals
const layer = $('#modal-layer'), modal = $('#modal');
let returnFocus = null;
let modalOnClose = null;

function openModal(html, { onClose, focus } = {}) {
  returnFocus = Nav.current();
  modal.innerHTML = html;
  layer.hidden = false;
  Nav.setScope(modal);
  modalOnClose = onClose || null;
  const first = (focus && $(focus, modal)) || $('[data-focus]', modal);
  if (first) Nav.focus(first);
  renderHints();
}
function closeModal() {
  if (layer.hidden) return false;
  layer.hidden = true;
  modal.innerHTML = '';
  Nav.setScope(baseScope());
  if (modalOnClose) modalOnClose();
  if (returnFocus && returnFocus.isConnected && !returnFocus.closest('[hidden]')) Nav.focus(returnFocus);
  else Nav.focus(baseFocus());
  renderHints();
  return true;
}
layer.addEventListener('mousedown', (e) => { if (e.target === layer) closeModal(); });

// Release notes arrive as Markdown (API) or HTML (fallback); both are reduced to a few safe tags.
function mdToHtml(md) {
  const inline = (s) => esc(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|\W)[*_]([^*_]+)[*_](?=\W|$)/g, '$1<em>$2</em>')
    .replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g, '<a data-href="$2">$1</a>');
  const out = [];
  let list = false;
  for (const raw of md.replace(/\r/g, '').split('\n')) {
    const line = raw.trimEnd();
    const li = line.match(/^\s*[-*+]\s+(.*)$/);
    if (li) { if (!list) { out.push('<ul>'); list = true; } out.push(`<li>${inline(li[1])}</li>`); continue; }
    if (list) { out.push('</ul>'); list = false; }
    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) out.push(`<h${h[1].length + 1}>${inline(h[2])}</h${h[1].length + 1}>`);
    else if (line.trim()) out.push(`<p>${inline(line)}</p>`);
  }
  if (list) out.push('</ul>');
  return out.join('');
}
function sanitizeHtml(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const ok = new Set(['P', 'UL', 'OL', 'LI', 'H1', 'H2', 'H3', 'H4', 'STRONG', 'B', 'EM', 'I', 'CODE', 'BR', 'A']);
  const walk = (node) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === 1) {
        walk(child);
        if (!ok.has(child.tagName)) { child.replaceWith(...child.childNodes); continue; }
        const href = child.tagName === 'A' ? child.getAttribute('href') : null;
        for (const a of [...child.attributes]) child.removeAttribute(a.name);
        if (href && /^https:\/\//.test(href)) child.dataset.href = href;
      } else if (child.nodeType !== 3) child.remove();
    }
  };
  walk(doc.body);
  return doc.body.innerHTML;
}

async function openNotes(id) {
  const g = game(id);
  let notes = null;
  try { notes = await launcher.releaseNotes(id); } catch {}
  const body = !notes || !notes.body.trim() ? '<p class="empty">No patch notes for this release.</p>' : notes.format === 'html' ? sanitizeHtml(notes.body) : mdToHtml(notes.body);
  openModal(`
    <header><img src="${g.art.logo}" alt=""><div><h3>${esc(notes ? notes.name : g.name)}</h3><div class="sub">${notes ? esc(ago(notes.publishedAt)) : ''}</div></div></header>
    <div class="body notes-body" id="notes-scroll">${body}</div>
    <footer><button class="btn" data-focus id="notes-gh" data-hint="Open">${ICON.github}<span>All releases</span></button><button class="btn primary" data-focus id="notes-close" data-hint="Close">Close</button></footer>`, { focus: '#notes-close' });
  $('#notes-close').onclick = closeModal;
  $('#notes-gh').onclick = () => launcher.openReleases(id);
  modal.querySelectorAll('[data-href]').forEach((a) => a.addEventListener('click', () => launcher.openUrl(a.dataset.href)));
}

function openMenu(id) {
  const g = game(id);
  const items = [];
  if (g.installed && !g.job) {
    items.push({ id: 'folder', icon: ICON.folder, label: 'Open game folder', sub: 'See the files on this computer', run: () => launcher.openFolder(id) });
    items.push({ id: 'repair', icon: ICON.repair, label: 'Reinstall latest version', sub: 'Downloads the newest release again over your copy', run: () => launcher.install(id) });
  }
  items.push({ id: 'gh', icon: ICON.github, label: 'View releases on GitHub', sub: g.repo, run: () => launcher.openReleases(id) });
  items.push({ id: 'hide', icon: ICON.hide, label: 'Hide from library', sub: g.installed ? 'Stays installed. Show it again from Settings' : 'Show it again any time from Settings', run: () => hideGame(id) });
  if (g.installed) items.push({ id: 'uninstall', icon: ICON.trash, label: 'Uninstall', sub: 'Removes the game folder', danger: true, run: () => confirmUninstall(id) });
  openModal(`
    <header><img src="${g.art.logo}" alt=""><div><h3>${esc(g.name)}</h3><div class="sub">${g.installed ? `Installed ${esc(g.installed.version)}` : 'Not installed'}</div></div></header>
    <div class="body"><div class="menu">${items.map((it) => `<button class="menu-item ${it.danger ? 'danger' : ''}" data-focus data-item="${it.id}" data-hint="Select">${it.icon}<span>${esc(it.label)}<small>${esc(it.sub)}</small></span></button>`).join('')}</div></div>
    <footer><button class="btn" data-focus id="menu-close" data-hint="Close">Close</button></footer>`);
  for (const it of items) $(`[data-item="${it.id}"]`, modal).onclick = () => { if (it.id !== 'uninstall') closeModal(); it.run(); };
  $('#menu-close').onclick = closeModal;
}

// ------------------------------------------------------------ hiding games
// Hidden games leave the shelf (and "Update all") but stay installed; Settings lists them to bring back.
// Pre-load: download a coming-soon game the moment it comes out (main.js runPreloads).
async function setPreload(id, on) {
  const g = game(id);
  const ids = (S.settings.preload || []).filter((x) => x !== id);
  if (on) ids.push(id);
  await launcher.setSettings({ preload: ids });
  toast('info', on ? `${g ? g.name : 'It'} will download as soon as it comes out` : `Pre-load cancelled`);
}
async function setHidden(ids) {
  await launcher.setSettings({ hidden: ids });
}
async function hideGame(id) {
  const g = game(id);
  const rest = shown().filter((x) => x.id !== id);
  if (!rest.length) return toast('error', 'At least one game has to stay in the library');
  // Move the selection to a neighbour first, so the shelf never points at a hidden card.
  const ids = S.games.filter(onShelf).map((x) => x.id);
  const i = ids.indexOf(id);
  const next = game(ids[i + 1]) || game(ids[i - 1]);
  if (selectedId === id) {
    if (next) { select(next.id); Nav.focus(cards.get(next.id)); }
    else if (openGroup) closeFolder();   // the folder's last game: back out to the library
    else { select(rest[0].id); Nav.focus(cards.get(rest[0].id)); }
  }
  try {
    await setHidden([...(S.settings.hidden || []), id]);
    toast('ok', `${g.name} hidden. Bring it back from Settings.`);
  } catch (e) { toast('error', e.message); }
}

// ------------------------------------------------------------ trailer player
// A big modal with the video and a row of buttons, so a controller can play, pause and skip.
// Games with more than one trailer get previous/next buttons too.
function openTrailer(id, index = 0) {
  const g = game(id);
  const list = g.art.trailers;
  const n = list.length;
  const t = list[index];
  const many = n > 1;
  modal.classList.add('video');
  openModal(`
    <div class="player"><video id="tv" src="${t.src}" autoplay playsinline preload="auto"></video>
      <div class="vbar"><i id="tv-fill"></i></div></div>
    <footer class="vctl">
      <div class="vtitle"><b>${esc(g.name)}${many ? ` · ${esc(t.title)}` : ''}</b><span id="tv-time">${many ? `${index + 1} of ${n} · ` : ''}0:00</span></div>
      ${many ? `<button class="btn square" data-focus id="tv-prev" title="Previous trailer" data-hint="Previous trailer">${ICON.prevT}</button>` : ''}
      <button class="btn square" data-focus id="tv-back" title="Back 10 seconds" data-hint="Back 10s">${ICON.back10}</button>
      <button class="btn primary" data-focus id="tv-play" data-hint="Pause">${ICON.pause}<span>Pause</span></button>
      <button class="btn square" data-focus id="tv-fwd" title="Forward 10 seconds" data-hint="Forward 10s">${ICON.fwd10}</button>
      ${many ? `<button class="btn square" data-focus id="tv-next" title="Next trailer" data-hint="Next trailer">${ICON.nextT}</button>` : ''}
      <button class="btn" data-focus id="tv-close" data-hint="Close">Close</button>
    </footer>`, { focus: '#tv-play', onClose: () => modal.classList.remove('video') });
  const v = $('#tv');
  const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const sync = () => {
    const playing = !v.paused && !v.ended;
    const b = $('#tv-play');
    if (!b) return;
    b.innerHTML = (playing ? ICON.pause : ICON.play) + `<span>${playing ? 'Pause' : v.ended ? 'Replay' : 'Play'}</span>`;
    b.dataset.hint = playing ? 'Pause' : v.ended ? 'Replay' : 'Play';
    renderHints();
  };
  const toggle = () => { if (v.ended) v.currentTime = 0; if (v.paused || v.ended) v.play(); else v.pause(); };
  v.addEventListener('timeupdate', () => {
    $('#tv-fill').style.width = `${(v.currentTime / (v.duration || 1)) * 100}%`;
    $('#tv-time').textContent = `${many ? `${index + 1} of ${n} · ` : ''}${fmt(v.currentTime)} / ${fmt(v.duration || 0)}`;
  });
  ['play', 'pause', 'ended'].forEach((e) => v.addEventListener(e, sync));
  v.addEventListener('click', toggle);
  $('.vbar', modal).addEventListener('click', (e) => { const r = e.currentTarget.getBoundingClientRect(); v.currentTime = ((e.clientX - r.left) / r.width) * (v.duration || 0); });
  $('#tv-play').onclick = toggle;
  $('#tv-back').onclick = () => { v.currentTime = Math.max(0, v.currentTime - 10); };
  $('#tv-fwd').onclick = () => { v.currentTime = Math.min(v.duration || 0, v.currentTime + 10); };
  $('#tv-close').onclick = closeModal;
  if (many) {
    // Swap to another trailer in place; keep focus on the button that was pressed.
    const go = (to, btn) => { v.pause(); v.removeAttribute('src'); v.load(); closeModal(); openTrailer(id, (to + n) % n); Nav.focus($(btn)); };
    $('#tv-prev').onclick = () => go(index - 1, '#tv-prev');
    $('#tv-next').onclick = () => go(index + 1, '#tv-next');
  }
}

function confirmUninstall(id) {
  const g = game(id);
  openModal(`
    <header><img src="${g.art.logo}" alt=""><div><h3>Uninstall ${esc(g.name)}?</h3></div></header>
    <div class="body"><p style="margin:0;color:#ddd8ec;line-height:1.55">This deletes the game's folder from this computer. Most games keep their saves elsewhere, so they should still be there if you install it again. You can reinstall it any time.</p></div>
    <footer><button class="btn" data-focus id="un-no" data-hint="Keep">Keep it</button><button class="btn danger" data-focus id="un-yes" data-hint="Uninstall">${ICON.trash}<span>Uninstall</span></button></footer>`, { focus: '#un-no' });
  $('#un-no').onclick = closeModal;
  $('#un-yes').onclick = async () => {
    closeModal();
    try { await launcher.uninstall(id); toast('ok', `${g.name} uninstalled`); } catch (e) { toast('error', e.message); }
  };
}

function openSettings() {
  const s = S.settings;
  const row = (key, title, desc) => `<div class="setting"><div class="txt"><b>${title}</b><span>${desc}</span></div><button class="toggle ${s[key] ? 'on' : ''}" data-focus data-key="${key}" data-hint="Toggle" role="switch" aria-checked="${!!s[key]}"></button></div>`;
  openModal(`
    <header><img src="flintdisk-mark.png" alt="" style="height:38px"><div><h3>Settings</h3><div class="sub">Flintdisk Games Launcher ${esc(S.version)}</div></div></header>
    <div class="body">
      ${row('minimizeOnPlay', 'Minimize while playing', 'Gets out of the way when a game starts and comes back when it closes.')}
      ${row('autoUpdate', 'Update games automatically', 'Downloads new versions of installed games as soon as they come out.')}
      ${row('startFullscreen', 'Start in full screen', 'Good for the couch. Toggle any time with F11 or the View button.')}
      ${row('padLayer', 'Controller layer', 'Lets you play games that don\'t support a controller (or only in part) with one: the launcher turns the controller into their keys and mouse while they run. Works for games started from the launcher.')}
      ${row('gamesFullscreen', 'Open games full screen', 'For games without a full-screen setting of their own (the Arlo games). Turn off to play them in a window.')}
      ${row('autoUpdateLauncher', 'Update the launcher automatically', 'Downloads new launcher versions in the background and installs them when you close it.')}
      <div class="setting"><div class="txt"><b>Launcher version ${esc(S.version)}</b><span id="self-line">${esc(selfLine(SELF))}</span></div>
        <button class="btn" data-focus id="self-check" data-hint="Check">Check now</button></div>
      <div class="setting hidden-games"><div class="txt"><b>Hidden games</b><span id="hidden-line"></span><div class="chips" id="hidden-list"></div></div></div>
      <div class="setting"><div class="txt"><b>Games folder</b><span id="games-dir">${esc(s.gamesDir)}</span></div>
        <button class="btn square" data-focus id="dir-open" title="Open folder" data-hint="Open">${ICON.folder}</button>
        <button class="btn" data-focus id="dir-change" data-hint="Change">Change</button></div>
      <div class="about">Games come straight from their public GitHub releases, so there's nothing to sign in to.${S.apiLimited ? ' GitHub\'s hourly limit for update checks has been reached; the launcher is reading the release pages instead until it resets.' : ''}</div>
    </div>
    <footer><button class="btn primary" data-focus id="set-close" data-hint="Close">Done</button></footer>`);
  modal.querySelectorAll('.toggle').forEach((t) => (t.onclick = async () => {
    const on = !t.classList.contains('on');
    t.classList.toggle('on', on);
    t.setAttribute('aria-checked', on);
    await launcher.setSettings({ [t.dataset.key]: on });
  }));
  $('#self-check').onclick = async () => {
    try { const u = await launcher.selfCheck(); renderSelf(u); if (u.status === 'available' && !S.settings.autoUpdateLauncher) toast('info', `Launcher ${u.version} is available`); else if (u.status === 'available') launcher.selfDownload().catch(() => {}); } catch (e) { toast('error', e.message); }
  };
  $('#dir-open').onclick = () => launcher.openFolder(null);
  $('#dir-change').onclick = async () => {
    try { const ns = await launcher.chooseGamesDir(); $('#games-dir').textContent = ns.gamesDir; } catch (e) { toast('error', e.message); }
  };
  $('#set-close').onclick = closeModal;
  renderHiddenList();
}
let hiddenFocus = null; // chip to focus once the list redraws after a game is shown again
function renderHiddenList() {
  const list = $('#hidden-list');
  if (!list) return;
  const hidden = S.games.filter((g) => g.hidden);
  $('#hidden-line').textContent = hidden.length ? 'Select a game to put it back in the library.' : "None. Hide a game from its Options menu.";
  list.innerHTML = hidden.map((g) => `<button class="btn unhide" data-focus data-id="${g.id}" data-hint="Show">${ICON.hide}<span>${esc(g.name)}</span></button>`).join('');
  list.querySelectorAll('.unhide').forEach((b) => (b.onclick = async () => {
    const id = b.dataset.id;
    const after = b.nextElementSibling || b.previousElementSibling;
    hiddenFocus = { shown: id, next: after ? after.dataset.id : null };
    await setHidden((S.settings.hidden || []).filter((x) => x !== id));
    toast('ok', `${game(id).name} is back in the library`);
  }));
  // Once the game just shown has left the list, move focus to its neighbour (or Done).
  if (hiddenFocus && !hidden.some((g) => g.id === hiddenFocus.shown)) {
    Nav.focus((hiddenFocus.next && $(`.unhide[data-id="${hiddenFocus.next}"]`)) || $('#set-close'));
    hiddenFocus = null;
  }
}

// ------------------------------------------------------------ launcher self-update
function selfLine(u) {
  if (!u || !u.kind) return 'Updates itself from GitHub when installed or run as the portable .exe.';
  switch (u.status) {
    case 'checking': return 'Checking for a new version…';
    case 'available': return `Version ${u.version} is available.`;
    case 'downloading': return `Downloading version ${u.version}${u.total ? ` · ${Math.floor((u.received / u.total) * 100)}%` : ''}…`;
    case 'ready': return `Version ${u.version} is ready. It installs when you close the launcher.`;
    case 'error': return u.error || 'Could not check for updates.';
    case 'none': return 'Up to date.';
    default: return '';
  }
}
function renderSelf(u) {
  SELF = u;
  const b = $('#btn-self');
  const show = u && ['available', 'downloading', 'ready'].includes(u.status);
  b.hidden = !show;
  if (show) {
    b.classList.toggle('ready', u.status === 'ready');
    b.classList.toggle('busy', u.status === 'downloading');
    const pct = u.total ? Math.floor((u.received / u.total) * 100) : 0;
    $('#self-label').innerHTML = u.status === 'ready' ? 'Restart to update' : u.status === 'downloading' ? `Updating launcher <span class="mini"><i style="width:${pct}%"></i></span>` : `Launcher ${esc(u.version)}`;
    b.dataset.hint = u.status === 'ready' ? 'Restart' : u.status === 'available' ? 'Download' : '';
    b.title = u.status === 'ready' ? `Restart to install launcher ${u.version}` : `Launcher ${u.version}`;
  }
  const line = $('#self-line');
  if (line) line.textContent = selfLine(u);
}
async function selfButton() {
  if (!SELF) return;
  try {
    if (SELF.status === 'ready') await launcher.selfApply();
    else if (SELF.status === 'available') await launcher.selfDownload();
  } catch (e) { toast('error', e.message); }
}

// ------------------------------------------------------------ hints & toasts
let padConnected = false;
function renderHints() {
  if (S) renderShelfSummary();   // the tab glyphs follow the input (keys or controller)
  if (typeof bonusHints === 'function' && bonusHints()) return;
  if (typeof renderViews === 'function') renderViews();
  const cur = Nav.current();
  const inModal = !layer.hidden;
  const h = [];
  const accept = cur && cur.dataset.hint ? cur.dataset.hint : cur && cur.dataset.id && cur.classList.contains('card') && tab === 'downloads' ? 'Game page' : cur && cur.classList.contains('card') ? (($('#actions [data-role="primary"]') || {}).dataset || {}).hint || 'Select' : 'Select';
  h.push(`<span class="hint">${Nav.glyph('accept')}${esc(accept)}</span>`);
  if (inModal) h.push(`<span class="hint">${Nav.glyph('back')}Back</span>`);
  else if (pageOpen()) {
    const g = game(pageId);
    h.push(`<span class="hint">${Nav.glyph('back')}Back</span>`);
    if (g && g.latest) h.push(`<span class="hint">${Nav.glyph('notes')}Patch notes</span>`);
    h.push(`<span class="hint">${Nav.glyph('more')}Options</span>`);
    h.push(`<span class="hint">${Nav.glyph('prev')}${Nav.glyph('next')}Switch game</span>`);
  } else {
    const g = selected();
    if (openGroup) h.push(`<span class="hint">${Nav.glyph('back')}All games</span>`);
    if (!heroFolder && !emptyTab()) {
      if (g && tab === 'library') h.push(`<span class="hint">${Nav.glyph('notes')}Game page</span>`);
      h.push(`<span class="hint">${Nav.glyph('more')}Options</span>`);
    }
    if (!emptyTab()) h.push(`<span class="hint">${Nav.glyph('prev')}${Nav.glyph('next')}Switch game</span>`);
    h.push(tab === 'library' ? `<span class="hint">${Nav.glyph('tabNext')}Downloads</span>` : `<span class="hint">${Nav.glyph('tabPrev')}Library</span>`);
    h.push(`<span class="hint">${Nav.glyph('layout')}${LAYOUTS.find((x) => x.id === layoutOf()).name} view</span>`);
    h.push(`<span class="hint">${Nav.glyph('menu')}Settings</span>`);
  }
  h.push('<span class="sp"></span>');
  if (padConnected) h.push(`<span class="pad-name">${ICON.pad}Controller ready</span>`);
  $('#hints').innerHTML = h.join('');
}

function toast(kind, text) {
  const t = document.createElement('div');
  t.className = 'toast ' + kind;
  t.textContent = text;
  $('#toasts').appendChild(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 320); }, 3800);
}

// ------------------------------------------------------------ input wiring
function cycle(step) {
  const list = visibleCards();
  if (!list.length) return;
  const i = (list.indexOf(currentCard()) + step + list.length) % list.length;
  const el = list[i];
  const cur = Nav.current();
  const onCard = !cur || cur.classList.contains('card');
  if (el.dataset.id) select(el.dataset.id); else showFolder(el.dataset.folder || el.dataset.back);
  if (onCard) Nav.focus(el);
  else { const p = $('#actions .btn:not([disabled])'); if (p) Nav.focus(p); }
}

Nav.on('back', () => {
  if (closeModal()) return;
  if (closePage()) return;
  const cur = Nav.current();
  if (!cur || !cur.classList.contains('card')) Nav.focus(currentCard());
  else closeFolder();   // on the shelf inside a folder: back out to the library
});
Nav.on('accept', (cur) => {
  if (cur && 'empty' in cur.dataset) { cur.click(); return true; }
  if (cur && cur.dataset.folder) { openFolder(cur.dataset.folder); return true; }
  if (cur && cur.dataset.back) { closeFolder(); return true; }
  if (cur && cur.classList.contains('card')) { select(cur.dataset.id); if (tab === 'downloads') openPage(cur.dataset.id); else primaryAction(); return true; }
  return false;
});
document.addEventListener('click', (ev) => { const b = ev.target.closest('[data-tab]'); if (b) goTab(b.dataset.tab); });
Nav.on('tabPrev', () => { if (layer.hidden && !pageOpen()) setTab('library'); });
Nav.on('tabNext', () => { if (layer.hidden && !pageOpen()) { if (tab === 'downloads' && (S.bonus || []).length) openBonus(); else setTab('downloads'); } });
Nav.on('layout', () => { if (layer.hidden && !pageOpen()) cycleLayout(); });
Nav.on('prev', () => { if (!layer.hidden) { if (galleryAt) $('#gv-prev').click(); return; } if (pageOpen()) pageStep(-1); else cycle(-1); });
Nav.on('next', () => { if (!layer.hidden) { if (galleryAt) $('#gv-next').click(); return; } if (pageOpen()) pageStep(1); else cycle(1); });
// X / N: the game page from the shelf; on the page, its patch notes.
Nav.on('notes', () => {
  if (!layer.hidden) return;
  if (pageOpen()) { const g = game(pageId); if (g && g.latest) openNotes(g.id); return; }
  if (heroFolder || emptyTab()) return;
  const g = selected(); if (g) openPage(g.id);
});
Nav.on('more', () => { if (!layer.hidden) return; if (pageOpen()) openMenu(pageId); else if (!heroFolder && !emptyTab()) openMenu(selectedId); });
Nav.on('menu', () => { if (layer.hidden) openSettings(); else closeModal(); });
Nav.on('refresh', () => refresh());
Nav.on('fullscreen', () => launcher.win('fullscreen'));
Nav.on('scroll', (dy) => { const sc = $('#notes-scroll') || $('.modal .body'); if (!layer.hidden && sc) sc.scrollBy({ top: dy }); else if (layer.hidden && pageOpen()) pageScroll.scrollBy({ top: dy }); });
// In the patch notes, up/down scroll the text before leaving it.
const scrollFirst = (dy) => () => {
  const sc = $('#notes-scroll');
  if (!sc || layer.hidden) return false;
  const before = sc.scrollTop;
  sc.scrollBy({ top: dy });
  return sc.scrollTop !== before;
};
Nav.on('pre-up', scrollFirst(-120));
Nav.on('pre-down', scrollFirst(120));
Nav.on('padConnected', () => { padConnected = true; renderHints(); toast('info', 'Controller connected'); });
Nav.on('padDisconnected', () => { padConnected = [...navigator.getGamepads()].some(Boolean); renderHints(); });
Nav.onModeChange(() => renderHints());
document.addEventListener('navfocus', () => renderHints());

async function refresh() {
  $('#btn-refresh').classList.add('spin');
  try { await launcher.check(); } catch (e) { toast('error', e.message); }
}

$('#btn-refresh').onclick = refresh;
$('#btn-settings').onclick = openSettings;
$('#btn-update-all').onclick = () => launcher.updateAll();
$('#btn-self').onclick = selfButton;
$('#btn-self').dataset.navDown = '#actions .btn';
$('#btn-refresh').dataset.navDown = '#actions .btn';
$('#btn-settings').dataset.navDown = '#actions .btn';
$('#btn-update-all').dataset.navDown = '#actions .btn';
$('#win-min').onclick = () => launcher.win('min');
$('#win-max').onclick = () => launcher.win('max');
$('#win-close').onclick = () => launcher.win('close');

// ------------------------------------------------------------ main-process events
const cardKey = (el) => el.dataset.id || (el.dataset.folder ? 'folder:' + el.dataset.folder : null);

// After the games, the tab or a folder change, make sure the selection is something on the shelf: the game itself,
// else its closed folder, else the nearest card to where it was (`order`: the shelf's cards before the change).
function fixSelection(order = []) {
  if (openGroup && !folderOn(openGroup)) { openGroup = null; localStorage.removeItem('openGroup'); }
  if (heroFolder && (!folderOn(heroFolder) || openGroup)) heroFolder = openGroup && folderOn(heroFolder) ? heroFolder : null;
  if (heroFolder) return;
  const g = game(selectedId);
  if (onShelf(g)) return;
  if (g && !g.hidden && inTab(g) && inFolder(g) && !openGroup) { heroFolder = g.group; return; }
  const ok = (k) => k && (k.startsWith('folder:') ? !openGroup && folderOn(k.slice(7)) : onShelf(game(k)));
  const take = (k) => { if (k.startsWith('folder:')) heroFolder = k.slice(7); else selectedId = k; };
  const i = order.indexOf(selectedId);
  if (i >= 0) for (let d = 1; d < order.length; d++) for (const j of [i + d, i - d]) if (ok(order[j])) return take(order[j]);
  const first = [...shelf.children].map(cardKey).find(ok) || (S.games.find(onShelf) || {}).id
    || ((S.groups || []).find((gr) => !openGroup && folderOn(gr.id)) ? 'folder:' + (S.groups || []).find((gr) => folderOn(gr.id)).id : null);
  if (first) take(first);
}

function setTab(t, keepId) {
  if (!S || (t === tab && !keepId)) return;
  if (!heroFolder && !emptyTab()) localStorage.setItem('selected:' + tab, selectedId);
  tab = t;
  localStorage.setItem('tab', t);
  openGroup = null;
  localStorage.removeItem('openGroup');
  heroFolder = null;
  const want = keepId || localStorage.getItem('selected:' + t);
  if (want && game(want)) selectedId = want;
  if (keepId && inFolder(game(keepId)) && inTab(game(keepId))) { openGroup = game(keepId).group; localStorage.setItem('openGroup', openGroup); }
  fixSelection();
  for (const g of S.games) updateCard(g);
  updateFolders();
  renderShelfSummary();
  applyLayout();
  renderDetails(true);
  renderHints();
  Nav.focus(currentCard());
}

let firstState = true;
function applyState(next) {
  const order = S ? [...shelf.children].filter((el) => !el.hidden).map(cardKey).filter(Boolean) : [];
  const before = S && game(selectedId);
  const follow = before && !before.installed && tab === 'downloads' && !heroFolder && layer.hidden;
  S = next;
  // A new machine with nothing installed starts on Downloads.
  if (firstState) { firstState = false; if (!S.games.some((g) => g.installed && !g.hidden)) { tab = 'downloads'; localStorage.setItem('tab', tab); } }
  // The game you were looking at finished installing: follow it to the Library, where Play is.
  if (follow && game(before.id) && game(before.id).installed) { setTab('library', before.id); }
  if (!game(selectedId) || game(selectedId).hidden) { const k = order.find((x) => !x.startsWith('folder:') && game(x) && !game(x).hidden); if (!k) selectedId = (shown()[0] || S.games[0]).id; }
  fixSelection(order);
  buildShelf();
  if (typeof applyLayout === 'function' && !applyState.laidOut) { applyState.laidOut = true; applyLayout(); }
  if (typeof pageOpen === 'function' && pageOpen()) { const pg = game(pageId); if (!pg || pg.hidden) closePage(); else renderPage(false); }
  for (const g of S.games) updateCard(g);
  updateFolders();
  renderShelfSummary();
  renderDetails();
  renderHints();
  renderHiddenList();
  // A card that was hidden (or came back) can leave the shelf focus off the selection: put it back on it.
  const cur = Nav.current();
  const lost = !cur || !cur.isConnected || !!cur.closest('[hidden]');
  if (layer.hidden && cards.size && !inBonus() && (lost || (cur.classList.contains('card') && cur !== currentCard()))) Nav.focus(currentCard());
}

launcher.onState((st) => { applyState(st); renderSelf(st.self); });
launcher.onSelf((u) => renderSelf(u));
launcher.onChecking((on) => { $('#checking').hidden = !on; if (!on) $('#btn-refresh').classList.remove('spin'); });
launcher.onToast((t) => toast(t.kind, t.text));
launcher.onWindow((w) => { if ('fullscreen' in w) document.body.classList.toggle('fullscreen', w.fullscreen); });
launcher.onProgress((p) => {
  const g = game(p.id);
  if (!g) return;
  g.job = { ...(g.job || {}), ...p, queued: false };
  updateCard(g);
  updateFolders();
  if (p.id === selectedId && !heroFolder) { renderProgress(g); renderActions(g); }
});

launcher.state().then((st) => {
  applyState(st);
  renderSelf(st.self);
  Nav.focus(currentCard());
  if (!heroFolder && !ageOk(game(selectedId))) askAge(selectedId);
  padConnected = [...navigator.getGamepads()].some(Boolean);
  renderHints();
});
