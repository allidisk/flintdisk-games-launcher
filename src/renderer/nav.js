// Controller, keyboard and mouse input, and spatial focus navigation.
// Everything focusable carries [data-focus]. Directions move focus to the nearest element that
// way; an element can override a direction with data-nav-up/down/left/right="<css selector>".
(function () {
  const Nav = {};
  let focused = null;
  let scope = null; // element that limits focus (open modal), or null for the whole page
  const handlers = {}; // action -> fn(focusedEl) ; return true if handled
  let inputMode = 'mouse'; // 'pad' | 'keys' | 'mouse'
  let padStyle = 'xbox'; // 'xbox' | 'ps' | 'nintendo'
  const listeners = new Set();

  const visible = (el) => {
    if (!el.isConnected || el.disabled || el.closest('[hidden]')) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const candidates = () => [...(scope || document).querySelectorAll('[data-focus]')].filter(visible);

  Nav.focus = (el, { scroll = true } = {}) => {
    if (!el || !visible(el)) return;
    if (focused && focused !== el) focused.classList.remove('focused');
    focused = el;
    el.classList.add('focused');
    if (document.activeElement !== el) el.focus({ preventScroll: true });
    if (scroll) {
      const shelf = el.closest('.shelf');
      if (shelf && shelf.scrollWidth > shelf.clientWidth + 2) {
        const r = el.getBoundingClientRect(), s = shelf.getBoundingClientRect();
        const pad = 80;
        if (r.left < s.left + pad) shelf.scrollBy({ left: r.left - s.left - pad });
        else if (r.right > s.right - pad) shelf.scrollBy({ left: r.right - s.right + pad });
      } else el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    el.dispatchEvent(new CustomEvent('navfocus', { bubbles: true }));
  };
  Nav.current = () => (focused && focused.isConnected && visible(focused) ? focused : null);
  Nav.setScope = (el) => { scope = el; };
  Nav.on = (action, fn) => { handlers[action] = fn; };
  Nav.mode = () => inputMode;
  Nav.padStyle = () => padStyle;
  Nav.onModeChange = (fn) => listeners.add(fn);
  const setMode = (m, style) => {
    const changed = m !== inputMode || (style && style !== padStyle);
    inputMode = m;
    if (style) padStyle = style;
    document.body.dataset.input = m;
    if (changed) listeners.forEach((fn) => fn(inputMode, padStyle));
  };

  function move(dir) {
    const cur = Nav.current();
    if (!cur) { const first = (scope || document).querySelector('[data-focus].preferred') || candidates()[0]; return Nav.focus(first); }
    const override = cur.dataset['nav' + dir[0].toUpperCase() + dir.slice(1)];
    if (override) {
      const t = (scope || document).querySelector(override);
      if (t && visible(t)) return Nav.focus(t);
    }
    const a = cur.getBoundingClientRect();
    const ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    // A container with data-nav-stay="left right" keeps those moves inside it (the end of a grid row is a wall).
    const box = cur.closest('[data-nav-stay]');
    const stay = box && box.dataset.navStay.split(' ').includes(dir) ? box : null;
    let best = null, bestScore = Infinity;
    for (const el of candidates()) {
      if (el === cur || (stay && !stay.contains(el))) continue;
      const b = el.getBoundingClientRect();
      const bx = b.left + b.width / 2, by = b.top + b.height / 2;
      let main, cross;
      if (dir === 'left') { if (b.right > a.left + 4 && bx >= ax) continue; main = ax - bx; cross = Math.abs(by - ay); }
      else if (dir === 'right') { if (b.left < a.right - 4 && bx <= ax) continue; main = bx - ax; cross = Math.abs(by - ay); }
      else if (dir === 'up') { if (b.bottom > a.top + 4) continue; main = ay - by; cross = Math.abs(bx - ax); }
      else { if (b.top < a.bottom - 4) continue; main = by - ay; cross = Math.abs(bx - ax); }
      if (main <= 0) continue;
      const score = main + cross * (dir === 'up' || dir === 'down' ? 0.6 : 2.2);
      if (score < bestScore) { bestScore = score; best = el; }
    }
    const out = stay && stay.dataset['navOut' + dir[0].toUpperCase() + dir.slice(1)];
    const outEl = !best && out ? [...(scope || document).querySelectorAll(out)].find(visible) : null;
    if (best) Nav.focus(best);
    else if (outEl) Nav.focus(outEl);
    else if (handlers['edge-' + dir]) handlers['edge-' + dir](cur);
  }

  // Nav.intercept(action, focusedEl, arg): a view on top (Bonus, the page reader) takes the input first; true = handled.
  function act(action) {
    if (Nav.intercept && Nav.intercept(action, Nav.current())) return;
    if (['up', 'down', 'left', 'right'].includes(action)) {
      if (handlers['pre-' + action] && handlers['pre-' + action](Nav.current())) return;
      return move(action);
    }
    if (action === 'accept') {
      const cur = Nav.current();
      if (handlers.accept && handlers.accept(cur)) return;
      if (cur) cur.click();
      return;
    }
    if (handlers[action]) handlers[action](Nav.current());
  }
  Nav.act = act;

  // ---------------------------------------------------------- keyboard
  const keyMap = {
    ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
    Enter: 'accept', ' ': 'accept', Escape: 'back', Backspace: 'back',
    F5: 'refresh', F11: 'fullscreen', PageUp: 'prev', PageDown: 'next', q: 'prev', e: 'next',
    n: 'notes', m: 'more', s: 'menu', 1: 'tabPrev', 2: 'tabNext', v: 'layout', Tab: null, Home: 'first', End: 'last',
  };
  window.addEventListener('keydown', (ev) => {
    if (ev.target && /INPUT|TEXTAREA/.test(ev.target.tagName)) return;
    const k = ev.key.length === 1 ? ev.key.toLowerCase() : ev.key;
    if (!(k in keyMap)) return;
    ev.preventDefault();
    if (k === 'Tab') { setMode('keys'); return move(ev.shiftKey ? 'left' : 'right'); }
    setMode('keys');
    act(keyMap[k]);
  });
  window.addEventListener('mousemove', () => { if (inputMode !== 'mouse') setMode('mouse'); }, { passive: true });
  document.addEventListener('mousedown', (ev) => {
    const el = ev.target.closest('[data-focus]');
    if (el) Nav.focus(el, { scroll: false });
  });

  // ---------------------------------------------------------- gamepads (standard mapping)
  const BTN = { 0: 'accept', 1: 'back', 2: 'notes', 3: 'more', 4: 'prev', 5: 'next', 6: 'tabPrev', 7: 'tabNext', 10: 'layout', 11: 'layout', 8: 'fullscreen', 9: 'menu', 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
  const REPEAT_DELAY = 380, REPEAT_RATE = 95, DEAD = 0.5;
  const held = {}; // key -> { since, last }
  let prevPoll = 0, pollGap = 0; // a long gap between polls means frames were throttled: don't treat it as holding
  function styleFor(id) {
    if (/045e|xbox|xinput/i.test(id)) return 'xbox';
    if (/054c|playstation|dualsense|dualshock/i.test(id)) return 'ps';
    if (/057e|nintendo|pro controller|joy-con/i.test(id)) return 'nintendo';
    return 'xbox';
  }
  function press(key, action, isDown, repeatable, pad) {
    const now = performance.now();
    const h = held[key];
    if (isDown) {
      if (!h) {
        held[key] = { since: now, last: now };
        setMode('pad', styleFor(pad.id));
        act(action);
      } else if (repeatable && pollGap < 120 && now - h.since > REPEAT_DELAY && now - h.last > REPEAT_RATE) {
        h.last = now;
        act(action);
      }
    } else if (h) delete held[key];
  }
  function poll() {
    const t = performance.now();
    pollGap = prevPoll ? t - prevPoll : 0;
    prevPoll = t;
    const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
    // Ignore the controller while another window (a game) has focus.
    if (document.hasFocus()) {
      for (const pad of pads) {
        const p = pad.index;
        for (const [i, action] of Object.entries(BTN)) {
          const b = pad.buttons[i];
          if (pollGap >= 120) for (const k of Object.keys(held)) if (held[k]) held[k].since = t;
          press(`${p}:b${i}`, action, !!(b && b.pressed), ['up', 'down', 'left', 'right', 'prev', 'next'].includes(action), pad);
        }
        const [lx = 0, ly = 0, , ry = 0] = pad.axes;
        press(`${p}:ly-`, 'up', ly < -DEAD, true, pad);
        press(`${p}:ly+`, 'down', ly > DEAD, true, pad);
        press(`${p}:lx-`, 'left', lx < -DEAD, true, pad);
        press(`${p}:lx+`, 'right', lx > DEAD, true, pad);
        if (Math.abs(ry) > 0.25 && !(Nav.intercept && Nav.intercept('scroll', Nav.current(), ry * 22)) && handlers.scroll) handlers.scroll(ry * 22);
      }
    } else for (const k of Object.keys(held)) delete held[k];
    requestAnimationFrame(poll);
  }
  window.addEventListener('gamepadconnected', (e) => { setMode('pad', styleFor(e.gamepad.id)); if (handlers.padConnected) handlers.padConnected(e.gamepad); });
  window.addEventListener('gamepaddisconnected', () => { if (handlers.padDisconnected) handlers.padDisconnected(); });
  requestAnimationFrame(poll);

  // ---------------------------------------------------------- button glyphs
  // Positions: south/east/west/north face buttons.
  const LABELS = {
    xbox: { accept: ['A', 'xa'], back: ['B', 'xb'], notes: ['X', 'xx'], more: ['Y', 'xy'], prev: 'LB', next: 'RB', tabPrev: 'LT', tabNext: 'RT', layout: 'RS', menu: '☰', fullscreen: '⧉' },
    ps: { accept: ['✕', 'ps a'], back: ['○', 'ps b'], notes: ['□', 'ps x'], more: ['△', 'ps y'], prev: 'L1', next: 'R1', tabPrev: 'L2', tabNext: 'R2', layout: 'R3', menu: 'OPT', fullscreen: 'SHR' },
    nintendo: { accept: ['B', ''], back: ['A', ''], notes: ['Y', ''], more: ['X', ''], prev: 'L', next: 'R', tabPrev: 'ZL', tabNext: 'ZR', layout: 'RS', menu: '+', fullscreen: '−' },
  };
  const KEYS = { accept: 'Enter', back: 'Esc', notes: 'N', more: 'M', prev: 'Q', next: 'E', tabPrev: '1', tabNext: '2', layout: 'V', menu: 'S', fullscreen: 'F11', refresh: 'F5' };
  Nav.glyph = (action) => {
    if (inputMode !== 'pad') return KEYS[action] ? `<span class="glyph key">${KEYS[action]}</span>` : '';
    const l = LABELS[padStyle][action];
    if (!l) return '';
    if (Array.isArray(l)) return `<span class="glyph ${l[1]}">${l[0]}</span>`;
    return `<span class="glyph bump">${l}</span>`;
  };
  document.body.dataset.input = inputMode;
  window.Nav = Nav;
})();
