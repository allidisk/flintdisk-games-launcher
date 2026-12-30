// The Bonus tab (manuals, magazines, extras: src/bonus.js) and the page reader they open in. Uses app.js's and
// store.js's globals. Files are downloaded by the main process the first time they're opened, then read with pdf.js
// (vendor/, loaded the first time the reader opens).

const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const bonusEl = $('#bonus');
const bonusScroll = $('#bonus-scroll');
const readerEl = $('#reader');
let bnOpen = false;
let bnSel = localStorage.getItem('bonus:sel') || '';
let bnKind = localStorage.getItem('bonus:kind') || 'all';

const bonusOpen = () => bnOpen;
const readerOpen = () => !readerEl.hidden;
const bonusItems = () => (S && S.bonus) || [];
const bonusItem = (id) => bonusItems().find((it) => it.id === id);
const KIND_ONE = { manual: 'Manual', magazine: 'Magazine', extra: 'Extra' };
const BONUS_ICON = {
  book: '<svg viewBox="0 0 24 24"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5zM4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/></svg>',
  save: '<svg viewBox="0 0 24 24"><path d="M12 3v12m0 0-5-5m5 5 5-5M5 21h14"/></svg>',
  open: '<svg viewBox="0 0 24 24"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
  zoom: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5M11 8v6M8 11h6"/></svg>',
  spread: '<svg viewBox="0 0 24 24"><path d="M3 5h8v14H3zM13 5h8v14h-8z"/></svg>',
  left: '<svg viewBox="0 0 24 24"><path d="m15 5-7 7 7 7"/></svg>',
  right: '<svg viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg>',
};

function bonusMeta(it, long) {
  const bits = [];
  if (long) bits.push(KIND_ONE[it.kind] || 'Extra');
  if (it.year) bits.push(it.year);
  if (it.pages) bits.push(`${it.pages} pages`);
  if (long) bits.push(it.downloaded ? 'Saved on this PC' : bytes(it.size));
  return bits.join(' · ');
}

// Shelves: by the game's series (its folder), else the game, else the item's own series.
function bonusShelves(list) {
  const out = [];
  for (const it of list) {
    const g = it.game && game(it.game);
    const gr = g && g.group && groupById(g.group);
    const key = it.series || (gr ? 'g:' + gr.id : g ? 'id:' + g.id : 'other');
    const name = it.series || (gr ? gr.name : g ? g.name : 'More');
    let s = out.find((x) => x.key === key);
    if (!s) out.push((s = { key, name, items: [] }));
    s.items.push(it);
  }
  return out;
}

function tileHtml(it) {
  const pct = it.job && it.job.total ? Math.round((it.job.got / it.job.total) * 100) : 0;
  return `<button class="bn-tile${it.id === bnSel ? ' sel' : ''}" data-focus data-bonus="${it.id}" data-hint="Read">
    <div class="bn-cover" style="aspect-ratio:${it.aspect}"><img src="${it.cover}" alt="" loading="lazy">
      ${it.downloaded ? `<span class="bn-badge">${ICON.check}Saved</span>` : ''}
      ${it.job ? `<i class="bn-prog"><b style="width:${pct}%"></b></i>` : ''}</div>
    <b class="bn-title">${esc(it.title)}</b><span class="bn-sub">${esc(bonusMeta(it))}</span></button>`;
}

function renderBonus() {
  if (!bnOpen) return;
  const all = bonusItems();
  const kinds = Object.keys(S.bonusKinds || {}).filter((k) => all.some((it) => it.kind === k));
  if (bnKind !== 'all' && !kinds.includes(bnKind)) bnKind = 'all';
  const list = all.filter((it) => bnKind === 'all' || it.kind === bnKind);
  if (!list.find((it) => it.id === bnSel)) bnSel = (list[0] || {}).id || '';
  const had = Nav.current();
  const hadKey = had && bonusEl.contains(had) ? (had.dataset.bonus ? 'tile' : had.id || had.dataset.kind) : null;
  bonusScroll.innerHTML = `
    <div class="bn-head"><h2><span class="tabs" id="bn-tabs">${tabsHtml()}</span></h2></div>
    <div class="bn-hero" id="bn-hero"></div>
    ${kinds.length > 1 ? `<div class="bn-filters">${Nav.glyph('prev')}${['all', ...kinds].map((k) => `<button class="chip-btn${k === bnKind ? ' on' : ''}" data-focus data-kind="${k}" data-hint="Show">${k === 'all' ? 'Everything' : esc(S.bonusKinds[k])}<em>${k === 'all' ? all.length : all.filter((it) => it.kind === k).length}</em></button>`).join('')}${Nav.glyph('next')}</div>` : ''}
    ${bonusShelves(list).map((s) => `<section class="bn-shelf"><h3>${esc(s.name)}</h3><div class="bn-grid" data-nav-stay="left right">${s.items.map(tileHtml).join('')}</div></section>`).join('')}
    ${list.length ? '' : '<p class="empty">Nothing here yet.</p>'}`;
  renderBonusHero();
  for (const b of $$('[data-kind]', bonusEl)) b.onclick = () => setBonusKind(b.dataset.kind);
  if (hadKey === 'tile' || !hadKey) Nav.focus(bonusFocusEl(), { scroll: false });
  else Nav.focus($(`#${hadKey}`, bonusEl) || $(`[data-kind="${hadKey}"]`, bonusEl) || bonusFocusEl(), { scroll: false });
}

function renderBonusHero() {
  const it = bonusItem(bnSel);
  const hero = $('#bn-hero');
  if (!hero) return;
  if (!it) { hero.innerHTML = '<div class="bn-intro"><h1>Bonus</h1><p>Manuals, magazines and extras for your games.</p></div>'; return; }
  const g = it.game && game(it.game);
  const busy = it.job;
  hero.innerHTML = `<img class="bn-big" src="${it.cover}" alt="" style="aspect-ratio:${it.aspect}">
    <div class="bn-info">
      <div class="meta"><span class="chip accent">${esc(KIND_ONE[it.kind] || 'Extra')}</span>${g ? `<span class="chip">${esc(g.name)}</span>` : ''}${it.pages ? `<span class="chip">${it.pages} pages</span>` : ''}<span class="chip">${it.downloaded ? `${ICON.check}Saved on this PC` : bytes(it.size)}</span></div>
      <h1>${esc(it.title)}</h1>
      <p class="blurb">${esc(it.blurb || '')}</p>
      <div class="actions">
        <button class="btn primary" data-focus id="bn-read" data-hint="Read">${busy ? `${ICON.download}<span>Downloading ${busy.total ? Math.round((busy.got / busy.total) * 100) : 0}%</span>` : `${BONUS_ICON.book}<span>Read</span>`}</button>
        ${g ? `<button class="btn" data-focus id="bn-game" data-hint="Open">${ICON.notes}<span>Game page</span></button>` : ''}
        <button class="btn square" data-focus id="bn-more" data-hint="Options" title="Options">${ICON.more}</button>
      </div>
    </div>`;
  $('#bn-read').onclick = () => openReader(it.id);
  if (g) $('#bn-game').onclick = () => openPage(g.id);
  $('#bn-more').onclick = () => bonusMenu(it.id);
  setBackground(g ? g.art.cover : it.cover);
}

function bonusFocusEl() {
  return $(`[data-bonus="${bnSel}"]`, bonusEl) || $('[data-bonus]', bonusEl) || $('[data-focus]', bonusEl);
}

function setBonusKind(k) {
  bnKind = k;
  localStorage.setItem('bonus:kind', k);
  bnSel = '';
  renderBonus();
  Nav.focus(bonusFocusEl());
  bonusScroll.scrollTop = 0;
}

function openBonus() {
  if (!S || !bonusItems().length) return;
  if (pageOpen()) closePage();
  bnOpen = true;
  localStorage.setItem('bonusOpen', '1');
  bonusEl.hidden = false;
  document.body.classList.add('bonus-open');
  Nav.setScope(bonusEl);
  renderBonus();
  Nav.focus(bonusFocusEl());
  renderHints();
}

function closeBonus() {
  if (!bnOpen) return false;
  bnOpen = false;
  localStorage.removeItem('bonusOpen');
  bonusEl.hidden = true;
  document.body.classList.remove('bonus-open');
  bonusScroll.innerHTML = '';
  Nav.setScope(null);
  renderDetails(true);
  Nav.focus(currentCard());
  renderHints();
  return true;
}

function bonusMenu(id) {
  const it = bonusItem(id);
  if (!it) return;
  const g = it.game && game(it.game);
  const items = [{ id: 'read', icon: BONUS_ICON.book, label: 'Read', sub: it.downloaded ? 'Saved on this PC' : `Downloads ${bytes(it.size)} the first time`, run: () => openReader(id) }];
  items.push({ id: 'save', icon: BONUS_ICON.save, label: 'Save a copy', sub: 'Keep the PDF wherever you like, or print it', run: () => launcher.bonusSave(id).then((ok) => ok && toast('ok', 'Saved')).catch((e) => toast('error', e.message)) });
  if (it.downloaded) items.push({ id: 'pdf', icon: BONUS_ICON.open, label: 'Open in your PDF app', sub: 'For printing or reading outside the launcher', run: () => launcher.bonusOpenFile(id).catch((e) => toast('error', e.message)) });
  if (g && !pageOpen()) items.push({ id: 'game', icon: ICON.notes, label: `${g.name} game page`, sub: g.installed ? 'Installed' : 'Not installed', run: () => { closeReader(); openPage(g.id); } });
  if (it.downloaded) items.push({ id: 'del', icon: ICON.trash, label: 'Remove from this PC', sub: `Frees ${bytes(it.size)}. It downloads again next time you read it`, danger: true, run: () => launcher.bonusDelete(id).then(() => toast('ok', 'Removed')) });
  openModal(`
    <header><img class="bn-modal-cover" src="${it.cover}" alt=""><div><h3>${esc(it.title)}</h3><div class="sub">${esc(bonusMeta(it, true))}</div></div></header>
    <div class="body"><div class="menu">${items.map((x) => `<button class="menu-item ${x.danger ? 'danger' : ''}" data-focus data-item="${x.id}" data-hint="Select">${x.icon}<span>${esc(x.label)}<small>${esc(x.sub)}</small></span></button>`).join('')}</div></div>
    <footer><button class="btn" data-focus id="menu-close" data-hint="Close">Close</button></footer>`);
  for (const x of items) $(`[data-item="${x.id}"]`, modal).onclick = () => { closeModal(); x.run(); };
  $('#menu-close').onclick = closeModal;
}

// A game page's Bonus section (store.js renderPage).
function bonusBlock(g) {
  const list = bonusItems().filter((it) => it.game === g.id || (it.games || []).includes(g.id));
  if (!list.length) return '';
  return `<div class="pg-block"><h2>Bonus</h2><div class="pg-bonus">${list.map((it) => `
    <button class="pg-bn" data-focus data-bonus-read="${it.id}" data-hint="Read"><img src="${it.cover}" alt="" style="aspect-ratio:${it.aspect}">
      <span><b>${esc(it.title)}</b><small>${esc(bonusMeta(it, true))}</small><em>${esc(it.blurb || '')}</em></span></button>`).join('')}</div></div>`;
}

document.addEventListener('click', (ev) => {
  const t = ev.target.closest('[data-bonus], [data-bonus-read]');
  if (t) openReader(t.dataset.bonus || t.dataset.bonusRead);
});
document.addEventListener('navfocus', (ev) => {
  const t = ev.target;
  if (bnOpen && t.dataset && t.dataset.bonus && t.dataset.bonus !== bnSel) {
    bnSel = t.dataset.bonus;
    localStorage.setItem('bonus:sel', bnSel);
    for (const el of $$('.bn-tile.sel', bonusEl)) el.classList.remove('sel');
    t.classList.add('sel');
    renderBonusHero();
  }
});

// ------------------------------------------------------------ the page reader
// One page or two side by side (a magazine spread: the cover alone, then 2-3, 4-5, ...), fitted to the window, or
// zoomed to the window's width and scrolled. pdf.js draws each page at the screen's real pixel size.
let pdfjsReady = null;
function loadPdfjs() {
  if (!pdfjsReady) {
    pdfjsReady = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'vendor/pdf.min.js';
      s.onload = () => { pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js'; resolve(pdfjsLib); };
      s.onerror = () => { pdfjsReady = null; reject(new Error('The reader could not start')); };
      document.head.appendChild(s);
    });
  }
  return pdfjsReady;
}

let R = null;   // { id, doc, at (first page shown), zoom, two, token, cache }
let readerReturn = null, readerScope = null;
const twoPref = () => localStorage.getItem('reader:two') !== '0';

async function openReader(id) {
  const it = bonusItem(id);
  if (!it || readerOpen()) return;
  readerReturn = Nav.current();
  readerScope = baseScope();
  const saved = Number(localStorage.getItem('reader:at:' + id)) || 1;
  R = { id, doc: null, at: saved, zoom: false, token: 0, cache: new Map(), sizes: [] };
  readerEl.hidden = false;
  document.body.classList.add('reading');
  readerEl.innerHTML = `
    <div class="rd-top"><div class="rd-title"><img src="${it.cover}" alt=""><div><b>${esc(it.title)}</b><span id="rd-count">${it.pages ? `${it.pages} pages` : ''}</span></div></div>
      <div class="rd-tools"><button class="icon-btn" id="rd-two" title="One page or two">${BONUS_ICON.spread}</button><button class="icon-btn" id="rd-zoom" title="Zoom">${BONUS_ICON.zoom}</button><button class="icon-btn" id="rd-more" title="Options">${ICON.more}</button><button class="icon-btn" id="rd-close" title="Close">${ICON.x}</button></div></div>
    <div class="rd-stage" id="rd-stage" data-focus tabindex="-1"><div class="rd-spread" id="rd-spread"></div>
      <div class="rd-load" id="rd-load"><div class="rd-load-in"><b>${it.downloaded ? 'Opening…' : `Downloading ${esc(it.title)}`}</b><div class="bar"><i id="rd-fill"></i></div><span id="rd-nums">${it.downloaded ? '' : bytes(it.size)}</span></div></div></div>
    <button class="rd-turn prev" id="rd-prev" title="Previous page">${BONUS_ICON.left}</button><button class="rd-turn next" id="rd-next" title="Next page">${BONUS_ICON.right}</button>`;
  $('#rd-close').onclick = closeReader;
  $('#rd-zoom').onclick = toggleZoom;
  $('#rd-two').onclick = toggleTwo;
  $('#rd-more').onclick = () => bonusMenu(id);
  $('#rd-prev').onclick = () => turn(-1);
  $('#rd-next').onclick = () => turn(1);
  const stage = $('#rd-stage');
  stage.addEventListener('click', (ev) => {
    if (!R || !R.doc || R.zoom) return;
    const r = stage.getBoundingClientRect();
    const x = (ev.clientX - r.left) / r.width;
    if (x < 0.3) turn(-1); else if (x > 0.7) turn(1); else toggleZoom();
  });
  stage.addEventListener('wheel', (ev) => {
    if (!R || !R.doc || R.zoom) return;
    ev.preventDefault();
    const now = performance.now();
    if (now - (R.wheelAt || 0) < 260) return;
    R.wheelAt = now;
    turn(ev.deltaY > 0 ? 1 : -1);
  }, { passive: false });
  Nav.setScope(readerEl);
  Nav.focus(stage);
  renderHints();
  const token = ++R.token;
  try {
    const [lib, data] = await Promise.all([loadPdfjs(), launcher.bonusRead(id)]);
    if (!R || R.token !== token) return;
    R.doc = await lib.getDocument({ data, isEvalSupported: false }).promise;
    if (!R || R.token !== token) return;
    // Page shapes, so spreads and sizes are known before drawing.
    for (let n = 1; n <= R.doc.numPages; n++) { const p = await R.doc.getPage(n); const v = p.getViewport({ scale: 1 }); R.sizes[n] = { w: v.width, h: v.height }; }
    if (R.at > R.doc.numPages) R.at = 1;
    $('#rd-load').hidden = true;
    await draw(true);
  } catch (e) {
    if (R && R.token === token) { closeReader(); if (!/cancel|abort/i.test(e.message)) toast('error', `Couldn't open ${it.title}: ${e.message}`); }
  }
}

function closeReader() {
  if (!readerOpen()) return false;
  if (R && !R.doc) launcher.bonusCancel(R.id).catch(() => {});
  if (R && R.doc) R.doc.destroy();
  R = null;
  readerEl.hidden = true;
  readerEl.innerHTML = '';
  document.body.classList.remove('reading');
  Nav.setScope(readerScope && readerScope.isConnected && !readerScope.hidden ? readerScope : baseScope());
  if (readerReturn && readerReturn.isConnected && !readerReturn.closest('[hidden]')) Nav.focus(readerReturn); else Nav.focus(baseFocus());
  renderHints();
  return true;
}

// The spreads for the stage's shape: two pages side by side only if they still come out big enough.
function spreads() {
  const n = R.doc.numPages;
  const stage = $('#rd-stage');
  const W = stage.clientWidth - 40, H = stage.clientHeight - 30;
  const a = R.sizes[2] ? R.sizes[2].w / R.sizes[2].h : 0.72;
  const two = twoPref() && n > 2 && 2 * a * H <= W * 1.3;
  R.two = two;
  const out = [[1]];
  for (let p = 2; p <= n; p += two ? 2 : 1) out.push(two && p + 1 <= n ? [p, p + 1] : [p]);
  return out;
}
const spreadIndex = (list) => Math.max(0, list.findIndex((s) => s.includes(R.at)));

async function pageCanvas(n, cssW, cssH) {
  const dpr = window.devicePixelRatio || 1;
  const key = `${n}:${Math.round(cssW * dpr)}`;
  if (R.cache.has(key)) return R.cache.get(key);
  const page = await R.doc.getPage(n);
  const v1 = page.getViewport({ scale: 1 });
  const vp = page.getViewport({ scale: (cssW * dpr) / v1.width });
  const c = document.createElement('canvas');
  c.width = Math.round(vp.width); c.height = Math.round(vp.height);
  c.style.width = cssW + 'px'; c.style.height = cssH + 'px';
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  await page.render({ canvasContext: ctx, viewport: vp }).promise;
  R.cache.set(key, c);
  if (R.cache.size > 10) R.cache.delete(R.cache.keys().next().value);
  return c;
}

// Page sizes on screen: fitted, side by side in the stage; zoomed, one under the other at a readable width.
function dims(pages, W, H) {
  if (R.zoom) { const w = Math.min(W, 1100); return pages.map((n) => ({ w, h: (w * R.sizes[n].h) / R.sizes[n].w })); }
  const ws = pages.map((n) => R.sizes[n].w / R.sizes[n].h);
  const h = Math.min(H, W / ws.reduce((x, y) => x + y, 0));
  return ws.map((a) => ({ w: a * h, h }));
}

async function draw(first = false, dir = 0) {
  if (!R || !R.doc) return;
  const token = ++R.token;
  const list = spreads();
  const i = spreadIndex(list);
  const pages = list[i];
  R.at = pages[0];
  localStorage.setItem('reader:at:' + R.id, R.at);
  const stage = $('#rd-stage');
  const W = stage.clientWidth - 40, H = stage.clientHeight - 30;
  const canvases = await Promise.all(dims(pages, W, H).map((d, k) => pageCanvas(pages[k], d.w, d.h)));
  if (!R || R.token !== token) return;
  const sp = $('#rd-spread');
  sp.className = 'rd-spread' + (pages.length > 1 ? ' two' : '') + (R.zoom ? ' zoom' : '') + (dir ? (dir > 0 ? ' in-next' : ' in-prev') : '');
  sp.replaceChildren(...canvases);
  stage.classList.toggle('zoomed', R.zoom);
  if (first || dir) stage.scrollTop = 0;
  const n = R.doc.numPages;
  $('#rd-count').textContent = pages.length > 1 ? `Pages ${pages[0]}–${pages[1]} of ${n}` : `Page ${pages[0]} of ${n}`;
  $('#rd-prev').disabled = i === 0;
  $('#rd-next').disabled = i === list.length - 1;
  $('#rd-two').classList.toggle('on', twoPref());
  $('#rd-zoom').classList.toggle('on', R.zoom);
  // Get the next spread ready.
  const nx = list[i + 1];
  if (nx) setTimeout(() => { if (R && R.token === token) dims(nx, W, H).forEach((d, k) => pageCanvas(nx[k], d.w, d.h).catch(() => {})); }, 60);
}

function turn(step) {
  if (!R || !R.doc) return;
  const list = spreads();
  const i = spreadIndex(list);
  const j = Math.min(list.length - 1, Math.max(0, i + step));
  if (j === i) return;
  R.at = list[j][0];
  draw(false, step);
}
function goPage(n) { if (!R || !R.doc) return; R.at = Math.min(R.doc.numPages, Math.max(1, n)); draw(false, n > 1 ? 1 : -1); }
function toggleZoom() { if (!R || !R.doc) return; R.zoom = !R.zoom; draw(); renderHints(); }
function toggleTwo() { localStorage.setItem('reader:two', twoPref() ? '0' : '1'); if (R && R.doc) { R.cache.clear(); draw(); } renderHints(); }

let resizeTimer = 0;
window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { if (R && R.doc) draw(); }, 150); });

// ------------------------------------------------------------ input and hints
Nav.intercept = (action, cur, arg) => {
  if (!layer.hidden) return false;
  if (readerOpen()) {
    const stage = $('#rd-stage');
    switch (action) {
      case 'back': closeReader(); return true;
      case 'left': case 'prev': turn(-1); return true;
      case 'right': case 'next': turn(1); return true;
      case 'up': case 'down': if (R && R.zoom) stage.scrollBy({ top: action === 'up' ? -180 : 180, behavior: 'smooth' }); return true;
      case 'scroll': if (R && R.zoom) stage.scrollBy({ top: arg * 1.4 }); return true;
      case 'accept': if (cur && cur !== stage && readerEl.contains(cur)) return false; toggleZoom(); return true;
      case 'notes': toggleTwo(); return true;
      case 'more': if (R) bonusMenu(R.id); return true;
      case 'first': case 'tabPrev': goPage(1); return true;
      case 'last': case 'tabNext': if (R && R.doc) goPage(R.doc.numPages); return true;
      case 'layout': return true;
      default: return false;
    }
  }
  if (pageOpen() || !bnOpen) return false;
  switch (action) {
    case 'tabPrev': closeBonus(); setTab('downloads'); return true;
    case 'tabNext': case 'layout': return true;
    case 'prev': case 'next': {
      const ks = $$('[data-kind]', bonusEl).map((b) => b.dataset.kind);
      if (ks.length > 1) setBonusKind(ks[(ks.indexOf(bnKind) + (action === 'next' ? 1 : -1) + ks.length) % ks.length]);
      return true;
    }
    case 'more': if (bnSel) bonusMenu(bnSel); return true;
    case 'notes': { const it = bonusItem(bnSel); if (it && it.game && game(it.game)) openPage(it.game); return true; }
    case 'back': if (!cur || !cur.dataset.bonus) Nav.focus(bonusFocusEl()); return true;
    case 'scroll': bonusScroll.scrollBy({ top: arg }); return true;
    default: return false;
  }
};

function bonusHints() {
  if (!layer.hidden || (!readerOpen() && (!bnOpen || pageOpen()))) return false;
  const h = [];
  const hint = (g, text) => h.push(`<span class="hint">${g}${esc(text)}</span>`);
  if (readerOpen()) {
    hint(Nav.glyph('accept'), R && R.zoom ? 'Fit page' : 'Zoom');
    hint(Nav.glyph('prev') + Nav.glyph('next'), 'Turn page');
    hint(Nav.glyph('notes'), twoPref() ? 'One page' : 'Two pages');
    hint(Nav.glyph('more'), 'Options');
    hint(Nav.glyph('back'), 'Close');
  } else {
    const cur = Nav.current();
    hint(Nav.glyph('accept'), (cur && cur.dataset.hint) || 'Read');
    const it = bonusItem(bnSel);
    if (it && it.game && game(it.game)) hint(Nav.glyph('notes'), 'Game page');
    hint(Nav.glyph('more'), 'Options');
    if ($$('[data-kind]', bonusEl).length > 1) hint(Nav.glyph('prev') + Nav.glyph('next'), 'Show');
    hint(Nav.glyph('tabPrev'), 'Downloads');
    hint(Nav.glyph('menu'), 'Settings');
  }
  h.push('<span class="sp"></span>');
  if (padConnected) h.push(`<span class="pad-name">${ICON.pad}Controller ready</span>`);
  $('#hints').innerHTML = h.join('');
  return true;
}

launcher.onState(() => { if (bnOpen && layer.hidden) renderBonus(); else if (bnOpen) renderBonusHero(); });
launcher.onBonusProgress((p) => {
  const it = bonusItem(p.id);
  if (it) it.job = { got: p.got, total: p.total };
  const pct = p.total ? Math.round((p.got / p.total) * 100) : 0;
  const tile = bnOpen && $(`[data-bonus="${p.id}"] .bn-prog b`, bonusEl);
  if (tile) tile.style.width = pct + '%';
  if (R && R.id === p.id && $('#rd-fill')) { $('#rd-fill').style.width = pct + '%'; $('#rd-nums').textContent = `${bytes(p.got)} of ${bytes(p.total)}`; }
  if (bnOpen && p.id === bnSel && $('#bn-read span')) $('#bn-read span').textContent = `Downloading ${pct}%`;
});
launcher.state().then(() => setTimeout(() => { if (localStorage.getItem('bonusOpen') === '1') openBonus(); }, 0));
