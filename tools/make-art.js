// Renders the launcher's game art (covers, logos) and the app icon.
// Run with:  npx electron tools/make-art.js
// Inputs live in tools/art-src (copied from the games' own sources).
// Outputs go to src/games/<id>/cover.jpg, logo.png, and build/icon.png.
const { app, BrowserWindow } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

app.commandLine.appendSwitch('force-device-scale-factor', '1');
app.disableHardwareAcceleration();

const ROOT = path.join(__dirname, '..');
const SRC = path.join(__dirname, 'art-src');
const OUT = path.join(ROOT, 'src', 'games');
const TMP = path.join(__dirname, '.tmp');
const u = (p) => pathToFileURL(path.join(SRC, p)).href;
const ufont = (p) => pathToFileURL(p).href;

const HEAD = `<meta charset="utf-8"><style>
@font-face{font-family:OEF;src:url(${ufont(path.join(SRC, 'fonts/OldEnglishFive.ttf'))})}
@font-face{font-family:KF;src:url(${ufont(path.join(SRC, 'fonts/kenney_future.ttf'))})}
@font-face{font-family:KR;src:url(${ufont(path.join(SRC, 'fonts/kenney_rocket.ttf'))})}
@font-face{font-family:Silk;src:url(${ufont(path.join(SRC, 'fonts/Silkscreen-Regular.ttf'))})}
@font-face{font-family:Fredoka;src:url(${ufont(path.join(ROOT, 'src/renderer/fonts/Fredoka.ttf'))});font-weight:300 700}
@font-face{font-family:Nunito;src:url(${ufont(path.join(ROOT, 'src/renderer/fonts/Nunito.ttf'))});font-weight:200 1000}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:100%;height:100%;overflow:hidden;background:transparent}
.abs{position:absolute}
.stage{position:relative;width:100%;height:100%;overflow:hidden}
</style>`;

// Deterministic random so re-renders look the same.
function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function stars(n, seed, w = 1920, h = 1080, maxR = 2.6, color = '#fff') {
  const r = rng(seed);
  let s = '';
  for (let i = 0; i < n; i++) {
    const rad = (0.6 + r() * maxR).toFixed(1);
    s += `<circle cx="${(r() * w).toFixed(0)}" cy="${(r() * h).toFixed(0)}" r="${rad}" fill="${color}" opacity="${(0.35 + r() * 0.65).toFixed(2)}"/>`;
  }
  return s;
}

// ---------------------------------------------------------------- covers
const covers = {};

covers['g-fighter'] = () => {
  const pillarColors = ['#ff6fa8', '#6fc3ff', '#ffe36f', '#6fffc0', '#c08bff', '#ff9a5c', '#6fe0ff'];
  let pillars = '';
  for (let i = 0; i < 14; i++) {
    const x = 60 + i * 136;
    const c = pillarColors[i % pillarColors.length];
    pillars += `<path d="M${x} 690 L${x + 96} 690 L${x + 86} 810 L${x + 10} 810 Z" fill="${c}" opacity=".28"/>
      <rect x="${x + 10}" y="804" width="76" height="8" rx="4" fill="${c}" opacity=".9"/>`;
  }
  return `<div class="stage" style="background:repeating-linear-gradient(115deg,#1c1c46 0 110px,#23235c 110px 220px)">
  <svg class="abs" width="1920" height="1080" style="left:0;top:0">
    <defs>
      <radialGradient id="glow" cx="68%" cy="48%" r="55%"><stop offset="0" stop-color="#7b5cff" stop-opacity=".55"/><stop offset="1" stop-color="#16163a" stop-opacity="0"/></radialGradient>
      <radialGradient id="burst" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff6c8"/><stop offset=".35" stop-color="#ffd23f"/><stop offset="1" stop-color="#ff8c12" stop-opacity="0"/></radialGradient>
      <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b1b52"/><stop offset="1" stop-color="#0b0b26"/></linearGradient>
    </defs>
    <rect width="1920" height="1080" fill="url(#glow)"/>
    ${stars(140, 7, 1920, 700)}
    ${pillars}
    <rect x="0" y="812" width="1920" height="34" fill="#ffd23f"/>
    <rect x="0" y="846" width="1920" height="234" fill="url(#floor)"/>
    ${Array.from({ length: 15 }, (_, i) => `<rect x="${i * 136}" y="812" width="2" height="34" fill="#c9a21f"/>`).join('')}
    <g transform="translate(1340 470)">
      ${Array.from({ length: 22 }, (_, i) => {
        const a = (i / 22) * Math.PI * 2; const l = i % 2 ? 330 : 470;
        return `<path d="M0 0 L${(Math.cos(a - 0.05) * l).toFixed(0)} ${(Math.sin(a - 0.05) * l).toFixed(0)} L${(Math.cos(a + 0.05) * l).toFixed(0)} ${(Math.sin(a + 0.05) * l).toFixed(0)} Z" fill="#ffd23f" opacity=".16"/>`;
      }).join('')}
      <circle r="260" fill="url(#burst)" opacity=".55"/>
      <g transform="scale(3.3) translate(-64 -64)">
        <rect x="4" y="4" width="120" height="120" rx="24" fill="#1c1640" stroke="#101014" stroke-width="6"/>
        <circle cx="64" cy="64" r="44" fill="#ff8c12" stroke="#101014" stroke-width="6"/>
        <path d="M84 46 A26 26 0 1 0 88 72 L66 72 L66 62 L92 62" fill="none" stroke="#fffdf6" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>
      </g>
    </g>
    ${(() => { const r = rng(3); let s = ''; for (let i = 0; i < 40; i++) { const x = 1000 + r() * 800, y = 150 + r() * 620; s += `<path d="M${x.toFixed(0)} ${y.toFixed(0)} l6 -16 l6 16 l16 6 l-16 6 l-6 16 l-6 -16 l-16 -6 z" fill="#fff3b0" opacity="${(0.3 + r() * 0.7).toFixed(2)}" transform="scale(${(0.4 + r() * 0.8).toFixed(2)})" transform-origin="${x.toFixed(0)} ${y.toFixed(0)}"/>`; } return s; })()}
  </svg></div>`;
};

covers['arena-cards'] = () => `<div class="stage" style="background:#141826">
  <img class="abs" src="${u('rooftops.png')}" style="left:-40px;top:-40px;width:2000px;height:1125px;object-fit:cover;filter:blur(3px) saturate(.8) brightness(.75)">
  <div class="abs" style="inset:0;background:linear-gradient(90deg,rgba(14,18,32,.85) 0%,rgba(14,18,32,.35) 55%,rgba(14,18,32,.15) 100%),linear-gradient(0deg,rgba(14,18,32,.8),rgba(14,18,32,0) 45%)"></div>
  <svg class="abs" width="1920" height="1080" style="left:0;top:0">
    <defs>
      <filter id="sh" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="24" stdDeviation="22" flood-color="#000" flood-opacity=".55"/></filter>
      <pattern id="back" width="40" height="40" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="40" height="40" fill="#3f82d9"/><rect width="20" height="40" fill="#4a8fe6"/></pattern>
    </defs>
    <!-- back card -->
    <g transform="translate(1180 560) rotate(-22)" filter="url(#sh)">
      <rect x="-200" y="-290" width="400" height="580" rx="34" fill="#2f6fc4" stroke="#1a3d70" stroke-width="8"/>
      <rect x="-170" y="-260" width="340" height="520" rx="22" fill="url(#back)"/>
      <circle r="70" fill="none" stroke="#e9f2ff" stroke-width="14" opacity=".8"/>
    </g>
    <!-- boot card -->
    <g transform="translate(1620 600) rotate(18)" filter="url(#sh)">
      <rect x="-200" y="-290" width="400" height="580" rx="34" fill="#f3e9d2" stroke="#7a6a4c" stroke-width="8"/>
      <rect x="-170" y="-260" width="340" height="300" rx="18" fill="#2a3350"/>
      <path d="M-70 -200 h60 v120 h70 q40 0 40 40 v30 h-170 z" fill="#ffd23f" stroke="#141826" stroke-width="10" stroke-linejoin="round"/>
      <path d="M90 -140 l60 -10 M95 -100 l70 0 M90 -60 l60 10" stroke="#ffd23f" stroke-width="12" stroke-linecap="round"/>
      <rect x="-150" y="80" width="300" height="26" rx="13" fill="#c9bb9c"/>
      <rect x="-150" y="130" width="220" height="26" rx="13" fill="#c9bb9c"/>
      <rect x="-150" y="180" width="260" height="26" rx="13" fill="#c9bb9c"/>
    </g>
    <!-- crosshair card -->
    <g transform="translate(1400 500) rotate(-2)" filter="url(#sh)">
      <rect x="-210" y="-300" width="420" height="600" rx="36" fill="#f3e9d2" stroke="#7a6a4c" stroke-width="8"/>
      <circle r="120" fill="none" stroke="#d8382c" stroke-width="30"/>
      <rect x="-12" y="-185" width="24" height="110" rx="6" fill="#d8382c"/>
      <rect x="-12" y="75" width="24" height="110" rx="6" fill="#d8382c"/>
      <rect x="-185" y="-12" width="110" height="24" rx="6" fill="#d8382c"/>
      <rect x="75" y="-12" width="110" height="24" rx="6" fill="#d8382c"/>
      <circle r="22" fill="#d8382c"/>
    </g>
  </svg></div>`;

covers['grassroots'] = () => {
  const r = rng(11);
  let blades = '';
  for (let i = 0; i < 260; i++) {
    const x = r() * 1920, y = 820 + r() * 260, h = 18 + r() * 34;
    blades += `<path d="M${x.toFixed(0)} ${y.toFixed(0)} q${(r() * 10 - 5).toFixed(0)} ${(-h / 2).toFixed(0)} ${(r() * 16 - 8).toFixed(0)} ${(-h).toFixed(0)}" stroke="${r() > 0.5 ? '#4f9a3c' : '#66b34b'}" stroke-width="5" stroke-linecap="round" fill="none"/>`;
  }
  const sprouts = ['basic', 'glowbud', 'mossling', 'ember', 'bobber', 'lanternling', 'puffling', 'moonpetal', 'basic', 'mossling', 'glowbud'];
  const spots = [[1010, 830, 150], [1130, 880, 170], [1060, 950, 190], [1240, 940, 175], [940, 920, 160], [880, 840, 130], [1180, 800, 140], [1320, 860, 150], [790, 900, 140], [1360, 990, 190], [990, 1000, 200]];
  const imgs = spots.map(([x, y, s], i) => `<img class="abs" src="${u('sprouts/' + sprouts[i] + '.svg')}" style="left:${x - s / 2}px;top:${y - s}px;width:${s}px;height:${s}px;filter:drop-shadow(0 8px 6px rgba(30,60,20,.35))">`).join('');
  return `<div class="stage" style="background:linear-gradient(180deg,#8fd3f0 0%,#c9ecf5 45%,#eaf6d6 70%)">
  <svg class="abs" width="1920" height="1080" style="left:0;top:0">
    <defs><radialGradient id="sun" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fffbe0"/><stop offset=".4" stop-color="#ffe98a" stop-opacity=".9"/><stop offset="1" stop-color="#ffe98a" stop-opacity="0"/></radialGradient></defs>
    <circle cx="1560" cy="210" r="260" fill="url(#sun)"/>
    <g fill="#fff" opacity=".9"><ellipse cx="360" cy="190" rx="140" ry="44"/><ellipse cx="450" cy="170" rx="90" ry="50"/><ellipse cx="1180" cy="120" rx="120" ry="36"/><ellipse cx="1250" cy="100" rx="70" ry="40"/></g>
    <path d="M0 640 Q300 520 640 600 T1300 570 T1920 600 V1080 H0 Z" fill="#a8d88a"/>
    <path d="M0 720 Q420 610 860 700 T1920 660 V1080 H0 Z" fill="#86c76a"/>
    <path d="M0 820 Q500 740 1000 800 T1920 780 V1080 H0 Z" fill="#6bb553"/>
    ${blades}
  </svg>
  <img class="abs" src="${u('seed_captain.svg')}" style="left:1400px;top:470px;width:520px;height:520px;transform:scaleX(-1);filter:drop-shadow(0 16px 10px rgba(30,60,20,.4))">
  ${imgs}
  </div>`;
};

covers['project-echo'] = () => {
  let rings = '';
  for (let i = 1; i <= 9; i++) rings += `<circle cx="1380" cy="560" r="${i * 95}" fill="none" stroke="#7fe8ff" stroke-width="${i < 4 ? 5 : 3}" opacity="${(1 - i / 10) * 0.6}"/>`;
  let grid = '';
  for (let i = -20; i <= 20; i++) grid += `<line x1="${960 + i * 60}" y1="700" x2="${960 + i * 260}" y2="1080" stroke="#3aa8d8" stroke-opacity=".25" stroke-width="2"/>`;
  for (let j = 0; j < 8; j++) { const y = 700 + Math.pow(j / 7, 1.8) * 380; grid += `<line x1="0" y1="${y.toFixed(0)}" x2="1920" y2="${y.toFixed(0)}" stroke="#3aa8d8" stroke-opacity=".22" stroke-width="2"/>`; }
  return `<div class="stage" style="background:radial-gradient(ellipse at 72% 50%,#164a8c 0%,#0b2350 45%,#050d22 100%)">
  <svg class="abs" width="1920" height="1080" style="left:0;top:0">
    <defs>
      <radialGradient id="gem" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#e6fbff"/><stop offset=".4" stop-color="#5fd6ff"/><stop offset="1" stop-color="#1060c0"/></radialGradient>
      <radialGradient id="halo" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#7fe8ff" stop-opacity=".55"/><stop offset="1" stop-color="#7fe8ff" stop-opacity="0"/></radialGradient>
      <linearGradient id="ped" x1="0" x2="1"><stop offset="0" stop-color="#1b3c74"/><stop offset=".5" stop-color="#2d5ca6"/><stop offset="1" stop-color="#14305e"/></linearGradient>
      <linearGradient id="beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bff3ff" stop-opacity=".35"/><stop offset="1" stop-color="#bff3ff" stop-opacity="0"/></linearGradient>
    </defs>
    ${grid}
    <path d="M1300 0 L1460 0 L1600 860 L1160 860 Z" fill="url(#beam)"/>
    ${rings}
    <circle cx="1380" cy="560" r="230" fill="url(#halo)"/>
    <!-- pedestal -->
    <rect x="1260" y="660" width="240" height="40" rx="8" fill="#3a6cc0"/>
    <rect x="1285" y="700" width="190" height="240" fill="url(#ped)"/>
    <rect x="1250" y="930" width="260" height="44" rx="8" fill="#284f92"/>
    <!-- gem -->
    <g transform="translate(1380 560)">
      <path d="M-90 -20 L-50 -80 L50 -80 L90 -20 L0 95 Z" fill="url(#gem)" stroke="#d8f8ff" stroke-width="4" stroke-linejoin="round"/>
      <path d="M-90 -20 L90 -20 M-50 -80 L-25 -20 L0 95 L25 -20 L50 -80 M-25 -20 L0 -80 L25 -20" stroke="#d8f8ff" stroke-width="3" fill="none" opacity=".8"/>
    </g>
    <!-- lasers -->
    <g stroke="#ff4d6d" stroke-width="3" opacity=".75"><line x1="860" y1="1080" x2="1920" y2="610"/><line x1="1000" y1="1080" x2="1920" y2="760"/></g>
    <!-- footsteps ripple -->
    ${[0, 1, 2].map((k) => `<ellipse cx="${980 + k * 120}" cy="${930 - k * 40}" rx="${40 + k * 4}" ry="12" fill="none" stroke="#7fe8ff" stroke-width="3" opacity="${0.9 - k * 0.25}"/>`).join('')}
    ${stars(50, 5, 1920, 600, 1.4, '#9fe9ff')}
  </svg></div>`;
};

covers['bingit-hockey'] = () => `<div class="stage" style="background:#eef6ff">
  <img class="abs" src="${u('bingit_rink.png')}" style="left:0;top:0;width:1920px;height:1080px;object-fit:cover">
  <div class="abs" style="inset:0;background:radial-gradient(ellipse at 70% 50%,rgba(220,238,255,0) 30%,rgba(110,170,230,.35) 100%)"></div>
  <svg class="abs" width="1920" height="1080" style="left:0;top:0">
    <g transform="translate(1400 640) rotate(-28)">
      <path d="M-30 -520 L10 -520 L40 120 Q42 160 80 168 L320 190 Q350 196 344 226 L338 250 Q334 268 300 266 L40 250 Q-12 246 -14 190 Z" fill="#c98b4c" stroke="#3a2a1c" stroke-width="9" stroke-linejoin="round"/>
      <path d="M40 160 L330 190 L320 250 L40 232 Z" fill="#2b2b2b" opacity=".85"/>
    </g>
    <g transform="translate(1180 820)">
      <ellipse cx="0" cy="16" rx="78" ry="26" fill="#1a1a1a"/>
      <rect x="-78" y="-8" width="156" height="24" fill="#1a1a1a"/>
      <ellipse cx="0" cy="-8" rx="78" ry="26" fill="#3a3a3a" stroke="#111" stroke-width="5"/>
      <path d="M-150 -10 q-40 -8 -90 0 M-150 18 q-50 -4 -110 8 M-140 44 q-40 6 -80 18" stroke="#9fb7ff" stroke-width="8" stroke-linecap="round" fill="none" opacity=".8"/>
    </g>
  </svg></div>`;

covers['small-round-world'] = () => {
  const r = rng(21);
  let trees = '';
  for (let i = 0; i < 9; i++) {
    const a = -2.35 + i * 0.22 + r() * 0.06;
    const x = 1380 + Math.cos(a) * 395, y = 700 + Math.sin(a) * 395;
    const deg = (a * 180) / Math.PI + 90;
    const h = 50 + r() * 40;
    trees += `<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) rotate(${deg.toFixed(1)})"><rect x="-6" y="${-h * 0.5}" width="12" height="${h * 0.5 + 6}" fill="#7a4e2c"/><circle cx="0" cy="${-h * 0.6}" r="${(h * 0.42).toFixed(0)}" fill="${r() > 0.5 ? '#3f9a4a' : '#57b058'}" stroke="#2b2b2b" stroke-width="3"/></g>`;
  }
  return `<div class="stage" style="background:radial-gradient(ellipse at 70% 60%,#2b3a7a 0%,#141a3c 55%,#0a0d22 100%)">
  <svg class="abs" width="1920" height="1080" style="left:0;top:0">
    <defs>
      <radialGradient id="pl" cx="38%" cy="30%" r="75%"><stop offset="0" stop-color="#9be08a"/><stop offset=".55" stop-color="#6bb85e"/><stop offset="1" stop-color="#2f6a3a"/></radialGradient>
      <radialGradient id="atm" cx="50%" cy="50%" r="50%"><stop offset=".78" stop-color="#9fe0ff" stop-opacity=".0"/><stop offset=".86" stop-color="#9fe0ff" stop-opacity=".45"/><stop offset="1" stop-color="#9fe0ff" stop-opacity="0"/></radialGradient>
      <radialGradient id="lan" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffe9a0" stop-opacity=".9"/><stop offset="1" stop-color="#ffb84a" stop-opacity="0"/></radialGradient>
    </defs>
    ${stars(220, 9, 1920, 1080, 2.2)}
    <circle cx="520" cy="210" r="56" fill="#f2efe0"/><circle cx="500" cy="196" r="12" fill="#d9d4bd"/><circle cx="540" cy="232" r="8" fill="#d9d4bd"/>
    <circle cx="1380" cy="700" r="470" fill="url(#atm)"/>
    <circle cx="1380" cy="700" r="390" fill="url(#pl)" stroke="#2b2b2b" stroke-width="6"/>
    <path d="M1150 560 q60 -50 130 -10 q50 30 20 80 q-40 50 -110 30 q-80 -30 -40 -100 z" fill="#8fd17f" opacity=".85"/>
    <path d="M1460 820 q80 -40 140 10 q30 40 -20 70 q-70 30 -120 -10 q-30 -40 0 -70 z" fill="#8fd17f" opacity=".7"/>
    <ellipse cx="1300" cy="880" rx="80" ry="34" fill="#5ab0e0" opacity=".8"/>
    ${trees}
    <!-- house on top -->
    <g transform="translate(1380 312)">
      <rect x="-48" y="-70" width="96" height="74" fill="#f3e3c3" stroke="#2b2b2b" stroke-width="5"/>
      <path d="M-66 -66 L0 -126 L66 -66 Z" fill="#d9573f" stroke="#2b2b2b" stroke-width="5" stroke-linejoin="round"/>
      <rect x="-14" y="-36" width="28" height="40" fill="#8a5a34" stroke="#2b2b2b" stroke-width="4"/>
      <rect x="18" y="-56" width="20" height="18" fill="#ffe9a0" stroke="#2b2b2b" stroke-width="3"/>
    </g>
    <circle cx="1530" cy="330" r="60" fill="url(#lan)"/>
    <g transform="translate(1530 340) rotate(24)"><rect x="-3" y="-10" width="6" height="40" fill="#555"/><rect x="-12" y="-34" width="24" height="26" rx="5" fill="#ffd36a" stroke="#2b2b2b" stroke-width="4"/></g>
  </svg></div>`;
};

covers['share-simulator'] = () => {
  const r = rng(33);
  let grain = '';
  for (let i = 0; i < 70; i++) { const y = 260 + r() * 600; grain += `<path d="M720 ${y.toFixed(0)} q300 ${(r() * 20 - 10).toFixed(0)} 600 0 t600 0" stroke="#5e3a1e" stroke-opacity="${(0.15 + r() * 0.25).toFixed(2)}" stroke-width="${(1 + r() * 3).toFixed(1)}" fill="none"/>`; }
  const card = (x, y, rot, suit) => `<g transform="translate(${x} ${y}) rotate(${rot})"><rect x="-55" y="-78" width="110" height="156" rx="10" fill="#fbf6ea" stroke="#3a2a1c" stroke-width="4"/><text x="-38" y="-40" font-family="Silk" font-size="34" fill="${suit === '♥' || suit === '♦' ? '#c8322a' : '#222'}">${suit}</text><text x="0" y="26" text-anchor="middle" font-family="Silk" font-size="60" fill="${suit === '♥' || suit === '♦' ? '#c8322a' : '#222'}">${suit}</text></g>`;
  return `<div class="stage" style="background:radial-gradient(ellipse at 60% 45%,#5a3320 0%,#2c170d 60%,#160b06 100%)">
  <svg class="abs" width="1920" height="1080" style="left:0;top:0">
    <defs>
      <linearGradient id="wood" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a86b3c"/><stop offset="1" stop-color="#7c4a24"/></linearGradient>
      <radialGradient id="lamp" cx="70%" cy="20%" r="70%"><stop offset="0" stop-color="#ffd9a0" stop-opacity=".45"/><stop offset="1" stop-color="#ffd9a0" stop-opacity="0"/></radialGradient>
      <filter id="ds" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="6" dy="14" stdDeviation="10" flood-color="#000" flood-opacity=".45"/></filter>
    </defs>
    <!-- rug -->
    <rect x="560" y="120" width="1500" height="900" rx="30" fill="#6b2a2a"/>
    <rect x="600" y="160" width="1420" height="820" rx="20" fill="none" stroke="#d9a35a" stroke-width="10" stroke-dasharray="40 20"/>
    <!-- table -->
    <g filter="url(#ds)"><rect x="720" y="250" width="1200" height="620" rx="40" fill="url(#wood)" stroke="#3a2412" stroke-width="10"/></g>
    ${grain}
    <!-- mugs -->
    ${[[930, 380, '#e85d4a'], [1760, 420, '#4a90e2'], [1700, 760, '#f2c14e']].map(([x, y, c]) => `<g filter="url(#ds)"><circle cx="${x}" cy="${y}" r="62" fill="${c}" stroke="#2b1a0e" stroke-width="6"/><circle cx="${x}" cy="${y}" r="44" fill="#4a2a14"/><circle cx="${x - 12}" cy="${y - 12}" r="10" fill="#7a4a26"/><rect x="${x + 56}" y="${y - 18}" width="34" height="36" rx="14" fill="none" stroke="${c}" stroke-width="12"/></g>`).join('')}
    <!-- snack bowl -->
    <g filter="url(#ds)"><circle cx="1330" cy="560" r="130" fill="#e8e1d2" stroke="#2b1a0e" stroke-width="6"/><circle cx="1330" cy="560" r="104" fill="#f0c060"/>
    ${(() => { let s = ''; for (let i = 0; i < 30; i++) { const a = r() * 6.28, d = r() * 90; s += `<ellipse cx="${(1330 + Math.cos(a) * d).toFixed(0)}" cy="${(560 + Math.sin(a) * d).toFixed(0)}" rx="18" ry="11" fill="${r() > 0.5 ? '#e0a83c' : '#f7d27a'}" transform="rotate(${(r() * 180).toFixed(0)} ${(1330 + Math.cos(a) * d).toFixed(0)} ${(560 + Math.sin(a) * d).toFixed(0)})"/>`; } return s; })()}</g>
    <!-- cards -->
    <g filter="url(#ds)">${card(1050, 700, -14, '♠')}${card(1130, 720, 6, '♥')}${card(1210, 700, 22, '♦')}</g>
    <!-- phone -->
    <g filter="url(#ds)" transform="translate(1540 330) rotate(-12)"><rect x="-50" y="-95" width="100" height="190" rx="16" fill="#1a1a1a"/><rect x="-42" y="-82" width="84" height="160" rx="8" fill="#2d4f7c"/><rect x="-30" y="-60" width="60" height="10" rx="5" fill="#7fb2ff"/><rect x="-30" y="-40" width="40" height="10" rx="5" fill="#7fb2ff" opacity=".6"/></g>
    <rect width="1920" height="1080" fill="url(#lamp)"/>
  </svg></div>`;
};

covers['g-kart'] = () => {
  let lines = '';
  const r = rng(44);
  for (let i = 0; i < 40; i++) { const y = 120 + r() * 700; const x = 700 + r() * 1200; lines += `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${(120 + r() * 260).toFixed(0)}" height="4" rx="2" fill="#fff" opacity="${(0.25 + r() * 0.5).toFixed(2)}"/>`; }
  let checks = '';
  for (let i = 0; i < 40; i++) checks += `<rect x="${i * 50}" y="770" width="50" height="24" fill="${i % 2 ? '#fff' : '#e8383a'}"/>`;
  return `<div class="stage" style="background:linear-gradient(180deg,#5ec2ff 0%,#a7e2ff 55%,#d9f3ff 62%)">
  <svg class="abs" width="1920" height="1080" style="left:0;top:0">
    <g fill="#fff" opacity=".95"><ellipse cx="300" cy="160" rx="160" ry="50"/><ellipse cx="400" cy="140" rx="100" ry="58"/><ellipse cx="1500" cy="110" rx="140" ry="42"/><ellipse cx="1590" cy="90" rx="80" ry="46"/></g>
    <path d="M0 560 Q240 420 520 540 T1100 500 T1920 520 V800 H0 Z" fill="#7ad36a"/>
    <path d="M0 620 Q400 520 900 610 T1920 580 V800 H0 Z" fill="#59bb4f"/>
    <rect x="0" y="660" width="1920" height="110" fill="#59bb4f"/>
    ${checks}
    <rect x="0" y="794" width="1920" height="286" fill="#5b5f6b"/>
    ${Array.from({ length: 10 }, (_, i) => `<rect x="${i * 220 + 40}" y="930" width="120" height="16" rx="8" fill="#f2f2f2" opacity=".85"/>`).join('')}
    ${lines}
  </svg>
  <img class="abs" src="${u('kart_orange_guy.png')}" style="left:1020px;top:200px;width:520px;height:520px;transform:scaleX(-1);filter:drop-shadow(0 18px 10px rgba(0,0,0,.25))">
  <img class="abs" src="${u('kart_hop.png')}" style="left:1460px;top:320px;width:560px;height:560px;filter:drop-shadow(0 18px 10px rgba(0,0,0,.25))">
  <img class="abs" src="${u('kart_captain.png')}" style="left:880px;top:420px;width:760px;height:760px;filter:drop-shadow(0 24px 14px rgba(0,0,0,.3))">
  </div>`;
};

const arloCover = (n) => `<div class="stage" style="background:#0b0420">
  <img class="abs" src="${u('arlo' + n + '_title_bg.png')}" style="left:-120px;bottom:0;width:2160px;height:1512px;image-rendering:pixelated">
  <div class="abs" style="left:0;right:0;bottom:0;height:22px;background:#c8101a;border-top:6px solid #ffd21e"></div>
  ${n === 2 ? `<img class="abs" src="${u('arlo2_zip.png')}" style="left:1010px;bottom:150px;height:300px;image-rendering:pixelated">` : ''}
  <img class="abs" src="${u('arlo' + n + '_arlo_big.png')}" style="right:120px;bottom:40px;height:900px;image-rendering:pixelated">
  </div>`;
covers['arlo-1'] = () => arloCover(1);
covers['arlo-2'] = () => arloCover(2);

// Arlo 3: the manual cover's scene (Gear City by day, Servo's station over the sun, Blastick on a far chimney), from the
// manual's own sprites (docs/manual/sprites, the title-screen art at 4x), at 6x here. Arlo and Zip stand right, clear of
// the launcher's text, as on the manual cover.
covers['arlo-3'] = () => {
  const p = (f, x, y, w, extra = '') => `<img src="${u('arlo3/manual_' + f + '.png')}" style="position:absolute;left:${x}px;top:${y}px;width:${w}px;${extra}">`;
  return `<div class="stage" style="background:#240048">
  <div style="position:absolute;left:0;top:-264px;width:320px;height:224px;transform:scale(6);transform-origin:0 0;image-rendering:pixelated;overflow:hidden">
    ${p('t3_sky0', 0, 0, 320)}${p('t3_station0', 86, 74, 148)}${p('t3_city0', 0, 110, 320)}
    ${p('t3_bl0', 231, 113, 18)}${p('t3_roof0', 0, 198, 320)}${p('t3_arlo_stand', 144, 72, 100)}${p('t3_zip_stand', 246, 120, 80, 'transform:scaleX(-1)')}
  </div></div>`;
};

// Arlo Triple Attack: its manual cover's three panels (one per game, from each game's manual sprites), turned on their
// side for a wide picture: Arlo 1, 2 and 3 from left to right, split by the same dark-and-yellow slanted cuts.
covers['arlo-triple'] = () => {
  const t = (f, css) => `<img src="${u('triple/' + f + '.png')}" style="position:absolute;image-rendering:pixelated;${css}">`;
  const panel = (poly, inner) => `<div style="position:absolute;inset:0;overflow:hidden;clip-path:polygon(${poly})">${inner}</div>`;
  return `<div class="stage" style="background:#0b0420">
  ${panel('0 0, 720px 0, 560px 100%, 0 100%', t('a1_title_bg', 'left:-560px;top:0;height:1080px') + t('a1_arlo_big', 'left:40px;bottom:-30px;height:660px'))}
  ${panel('720px 0, 1340px 0, 1180px 100%, 560px 100%', t('a2_title_bg', 'left:120px;top:0;height:1080px') + t('a2_arlo_big', 'left:600px;bottom:-30px;height:660px;transform:scaleX(-1)') + t('a2_zip', 'left:950px;bottom:60px;height:250px'))}
  ${panel('1340px 0, 100% 0, 100% 100%, 1180px 100%', t('a3_t3_sky0', 'left:0;top:-200px;width:1920px') + t('a3_t3_city0', 'left:0;top:460px;width:1920px') + '<div style="position:absolute;left:0;right:0;top:1030px;bottom:0;background:#240048"></div>' + t('a3_t3_bl0', 'left:1262px;top:560px;height:126px') + t('a3_t3_arlo_stand', 'left:1330px;bottom:-60px;height:768px') + t('a3_t3_zip_stand', 'left:1640px;bottom:-40px;height:480px;transform:scaleX(-1)'))}
  <svg style="position:absolute;inset:0" width="1920" height="1080"><g stroke="#0b0420" stroke-width="30"><path d="M720 -10 L560 1090 M1340 -10 L1180 1090"/></g><g stroke="#ffd21e" stroke-width="16"><path d="M720 -10 L560 1090 M1340 -10 L1180 1090"/></g></svg>
  </div>`;
};

// Arlo Arcade: its manual cover (the sunburst, the cast, the cabinets and data chips), widened to 16:9. The cast stands
// right, clear of the launcher's text.
covers['arlo-arcade'] = () => `<div class="stage" style="background:#ff9a12">
  <img class="abs" src="${u('arcade/cover_bg.png')}" style="left:0;top:-640px;width:1920px;height:1920px">
  <img class="abs" src="${u('arcade/cab_race.png')}" style="left:700px;top:330px;height:420px;filter:drop-shadow(6px 8px 0 rgba(90,10,0,.35))">
  <img class="abs" src="${u('arcade/cab_claw.png')}" style="left:1700px;top:250px;height:420px;filter:drop-shadow(6px 8px 0 rgba(90,10,0,.35))">
  <img class="abs" src="${u('arcade/chip.png')}" style="left:1010px;top:250px;width:110px;transform:rotate(-14deg)">
  <img class="abs" src="${u('arcade/chip.png')}" style="left:1780px;top:760px;width:84px;transform:rotate(18deg)">
  <img class="abs" src="${u('arcade/cover.png')}" style="left:860px;bottom:20px;width:1050px">
  </div>`;

// Arlo Escapade (coming soon): a frame of High Steel from the game's own recording, the HUD cropped off.
covers['arlo-escapade'] = () => `<div class="stage"><img class="abs" src="${u('escapade/cover16.png')}" style="left:0;top:0;width:1920px;height:1080px;object-fit:cover"></div>`;
// The Legend of Shun Djeng (coming soon): cover and logo made for the launcher by the game's own project (docs/launcher).
covers['shun-djeng'] = () => `<div class="stage"><img class="abs" src="${u('shun/launcher_cover.png')}" style="left:0;top:0;width:1920px;height:1080px;image-rendering:pixelated"></div>`;

// Broodt 1 and 2: each manual's cover picture, widened to 16:9 by tools/widen-cover.js (the sky and ground run on
// to the left, under the launcher's text). The logos are the manuals' own colour logos (pics/c_logo*.png).
const svgFile = (p) => fs.readFileSync(path.join(SRC, p), 'utf8');
covers['broodt'] = () => `<div class="stage">${svgFile('broodt/cover.svg')}</div>`;
// Broodt 2's pink mountains go on zigzagging to the left instead of flattening out.
covers['broodt-2'] = () => `<div class="stage">${svgFile('broodt2/cover.svg').replace('M-600 470 L-10 470', 'M-600 430 L-500 372 L-400 440 L-290 362 L-170 450 L-80 404 L-10 470')}</div>`;

covers['project-hop'] = () => `<div class="stage"><img class="abs" src="${u('hop_cover.png')}" style="left:0;top:0;width:1920px;height:1080px;object-fit:cover"></div>`;

// A shot of the game's own plaza, rendered in Godot from the Plaza Chase project (Kenney kits, CC0).
covers['plaza-chase'] = () => `<div class="stage"><img class="abs" src="${u('plaza_cover.png')}" style="left:0;top:0;width:1920px;height:1080px;object-fit:cover"></div>`;

// ---------------------------------------------------------------- logos (transparent)
const logos = {};

logos['g-fighter'] = () => `<div style="display:flex;flex-direction:column;align-items:center;padding:40px">
  <div style="font-family:OEF;font-size:300px;line-height:1;color:#ffd23f;text-shadow:10px 12px 0 #12123a,0 0 40px rgba(0,0,0,.25)">G-Fighter</div>
  <div style="font-family:Fredoka;font-weight:600;font-size:76px;letter-spacing:10px;color:#8fd8ff;margin-top:6px;text-shadow:5px 6px 0 #12123a">CROSSOVER CLASH</div></div>`;

logos['arena-cards'] = () => `<div style="display:flex;align-items:center;gap:40px;padding:40px">
  <svg width="220" height="220" viewBox="-110 -110 220 220"><circle r="80" fill="none" stroke="#e8463a" stroke-width="22"/><rect x="-9" y="-108" width="18" height="70" rx="5" fill="#e8463a"/><rect x="-9" y="38" width="18" height="70" rx="5" fill="#e8463a"/><rect x="-108" y="-9" width="70" height="18" rx="5" fill="#e8463a"/><rect x="38" y="-9" width="70" height="18" rx="5" fill="#e8463a"/><circle r="16" fill="#e8463a"/></svg>
  <div style="font-family:KF;line-height:.95;color:#fff;text-shadow:6px 8px 0 rgba(0,0,0,.45)"><div style="font-size:170px">ARENA</div><div style="font-size:170px;color:#f3e9d2">CARDS</div></div></div>`;

logos['grassroots'] = () => `<div style="padding:50px;position:relative">
  <div style="font-family:Fredoka;font-weight:700;font-size:250px;line-height:1;color:#7cc45a;-webkit-text-stroke:34px #fffdf6;paint-order:stroke fill;filter:drop-shadow(0 10px 0 rgba(30,60,20,.35))"><span style="-webkit-text-stroke:34px #fffdf6">Grassroots</span></div>
  <div style="position:absolute;left:50px;top:50px;font-family:Fredoka;font-weight:700;font-size:250px;line-height:1;color:#7cc45a;-webkit-text-stroke:7px #2b2b2b;paint-order:stroke fill">Grassroots</div>
  <img src="${u('sprouts/basic.svg')}" style="position:absolute;right:10px;top:-40px;width:200px;height:200px;transform:rotate(12deg)"></div>`;

// Safe & Sound (was Project Echo): the game's orb-and-rings mark stands in for the O.
logos['project-echo'] = () => `<div style="padding:40px;display:flex;flex-direction:column;align-items:flex-start">
  <div style="font-family:Nunito;font-weight:800;font-size:70px;letter-spacing:34px;color:#9fe9ff;margin-left:8px">SAFE &amp;</div>
  <div style="display:flex;align-items:center;font-family:Nunito;font-weight:1000;font-size:240px;line-height:.9;color:#fff;letter-spacing:6px;text-shadow:0 0 40px rgba(127,232,255,.55)">S<svg width="200" height="200" viewBox="-100 -100 200 200" style="margin:0 6px"><circle r="34" fill="#7fe8ff"/><circle r="58" fill="none" stroke="#fff" stroke-width="12"/><circle r="84" fill="none" stroke="#7fe8ff" stroke-width="10" opacity=".7"/></svg>UND</div></div>`;

logos['bingit-hockey'] = () => `<img src="${u('bingit_logo.png')}" style="display:block;width:1200px;filter:drop-shadow(0 8px 0 rgba(20,50,90,.45))">`;

logos['small-round-world'] = () => `<div style="padding:40px;display:flex;align-items:center;gap:36px">
  <svg width="220" height="220" viewBox="0 0 128 128"><circle cx="64" cy="70" r="46" fill="#6bb85e" stroke="#fffdf6" stroke-width="8"/><circle cx="64" cy="70" r="46" fill="none" stroke="#2b2b2b" stroke-width="3"/><circle cx="50" cy="56" r="12" fill="#8fd17f"/><path d="M56 26 l8 -14 l8 14 z" fill="#d9573f" stroke="#2b2b2b" stroke-width="3" stroke-linejoin="round"/></svg>
  <div style="font-family:Fredoka;font-weight:700;line-height:.95;color:#fff;text-shadow:0 8px 0 #2b3a7a">
   <div style="font-size:120px">Small Round</div><div style="font-size:170px;color:#a9ef8f">World</div></div></div>`;

logos['share-simulator'] = () => `<div style="padding:40px;font-family:Silk;line-height:1;text-align:left">
  <div style="font-size:210px;color:#ffe7b8;text-shadow:10px 10px 0 #c8501e,20px 20px 0 rgba(0,0,0,.35)">SHARE</div>
  <div style="font-size:112px;color:#ffe7b8;text-shadow:6px 6px 0 #c8501e,12px 12px 0 rgba(0,0,0,.35);letter-spacing:4px">SIMULATOR</div></div>`;

// The game's own title-screen logo (Titan One, orange with a plum outline), from chasegame/branding.
logos['plaza-chase'] = () => `<img src="${u('plaza_chase_logo.png')}" style="display:block;width:1423px">`;

logos['g-kart'] = () => `<div style="padding:40px;display:flex;align-items:center;gap:30px">
  <div style="font-family:OEF;font-size:330px;line-height:1;color:#ffd23f;text-shadow:10px 12px 0 #12123a">G-Kart</div></div>`;

logos['arlo-1'] = () => `<img src="${u('arlo1_logo.png')}" style="display:block;width:1176px;image-rendering:pixelated">`;
// Arlo 3: the logo as on the title screen and the manual cover (Title3Art letters + THE ROBOT bar), at 4x.
logos['arlo-3'] = () => `<img src="${u('arlo3/logo.png')}" style="display:block;width:1280px;image-rendering:pixelated">`;
// Arlo Triple Attack: the cart's own wordmark (manual new/logo.png) over THREE GREAT GAMES! as on the manual cover.
// Arlo Arcade: the manual's logo.
logos['arlo-arcade'] = () => `<img src="${u('arcade/logo.png')}" style="display:block;width:1745px;filter:drop-shadow(8px 12px 0 rgba(90,10,0,.55))">`;
// Arlo Escapade: set in the game's own chrome lettering (art/font.png, made by its tools/font.js; KEYS, WIDE and CELL
// as in its scripts/orion/letters.gd).
const escKeys = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ/!?.:-'%+";
const escWide = [5.9,3.3,5.9,5.9,5.9,5.9,5.9,5.9,5.9,5.9,5.9,5.9,5.9,5.9,5.9,5.9,5.9,5.9,1.9,5.9,5.9,5.7,6.7,5.9,5.9,5.9,6.1,5.9,5.9,5.9,5.9,5.9,7.1,5.9,5.9,5.9,4.5,1.9,5.9,1.9,1.9,4.3,1.9,5.9,4.9];
const escWord = (text, k) => {
  let x = 0; const out = [];
  for (const ch of text) {
    if (ch === ' ') { x += 44 * k; continue; }
    const i = escKeys.indexOf(ch);
    out.push(`<div style="position:absolute;left:${x}px;top:0;width:${96 * k}px;height:${112 * k}px;background:url(${u('escapade/font.png')}) -${(i % 10) * 96 * k}px -${Math.floor(i / 10) * 112 * k}px / ${960 * k}px ${560 * k}px"></div>`);
    x += (escWide[i] * 14.6 + 8) * k;
  }
  return { html: out.join(''), w: x, h: 112 * k };
};
logos['arlo-escapade'] = () => {
  const top = escWord('ARLO 3D', 0.85), big = escWord('ARLO ESCAPADE', 1.4);
  return `<div style="padding:30px;filter:drop-shadow(0 10px 0 rgba(40,10,0,.45))">
  <div style="position:relative;width:${top.w}px;height:${top.h}px;margin-left:8px;filter:sepia(1) saturate(5) hue-rotate(-20deg) brightness(1.05)">${top.html}</div>
  <div style="position:relative;width:${big.w}px;height:${big.h}px;margin-top:-6px">${big.html}</div></div>`;
};
logos['shun-djeng'] = () => `<img src="${u('shun/launcher_logo.png')}" style="display:block;width:1656px;height:732px;image-rendering:pixelated">`;
logos['broodt'] = () => `<img src="${u('broodt/c_logo.png')}" style="display:block;width:1600px;image-rendering:pixelated">`;
// The 2 hangs under the logo's R and O, as on the Broodt 2 cover (logo 4.4in wide, the 2 at 1.32in, .81in, .62in wide).
logos['broodt-2'] = () => `<div style="position:relative;width:1600px;height:${(0.81 + 0.62 * 1.4) / 4.4 * 1600}px">
  <img src="${u('broodt2/c_logo.png')}" style="position:absolute;left:0;top:0;width:1600px;image-rendering:pixelated">
  <img src="${u('broodt2/c_logo2.png')}" style="position:absolute;left:${1.32 / 4.4 * 1600}px;top:${0.81 / 4.4 * 1600}px;width:${0.62 / 4.4 * 1600}px;image-rendering:pixelated"></div>`;
logos['arlo-triple'] = () => `<div style="display:flex;flex-direction:column;align-items:center;gap:6px">
  <img src="${u('triple/logo.png')}" style="display:block;width:1782px;image-rendering:pixelated">
  <div style="font-family:Impact,sans-serif;font-style:italic;font-size:150px;line-height:1.1;letter-spacing:9px;color:#ffd21e;-webkit-text-stroke:26px #3a0006;paint-order:stroke fill">THREE GREAT GAMES!</div></div>`;
logos['arlo-2'] = () => `<img src="${u('arlo2_logo.png')}" style="display:block;width:1432px;image-rendering:pixelated">`;
logos['project-hop'] = () => `<img src="${u('hop_logo.png')}" style="display:block;width:1600px;filter:drop-shadow(0 0 10px #fff) drop-shadow(0 0 4px #fff)">`;

// ---------------------------------------------------------------- app icon
const appIcon = () => `<div style="width:1024px;height:1024px;padding:40px">
 <div style="width:100%;height:100%;border-radius:220px;background:radial-gradient(circle at 30% 25%,#3a3550 0%,#1b1828 60%,#120f1c 100%);position:relative;overflow:hidden;box-shadow:inset 0 0 0 14px rgba(255,255,255,.06)">
  <div style="position:absolute;inset:0;background:radial-gradient(circle at 74% 78%,rgba(255,122,61,.55) 0%,rgba(255,122,61,0) 45%)"></div>
  <img src="${u('flintdisk_mark.png')}" style="position:absolute;left:50%;top:50%;width:640px;transform:translate(-50%,-52%)">
 </div></div>`;

// ---------------------------------------------------------------- render
async function shot(win, html, w, h, file, { transparent = false, jpeg = false } = {}) {
  fs.mkdirSync(TMP, { recursive: true });
  const tmp = path.join(TMP, 'scene.html');
  fs.writeFileSync(tmp, `<!doctype html><html><head>${HEAD}</head><body style="width:${w}px;height:${h}px;${transparent ? '' : 'background:#000'}">${html}</body></html>`);
  win.setContentSize(w, h);
  await win.loadFile(tmp);
  await win.webContents.executeJavaScript('document.fonts.ready.then(()=>Promise.all([...document.images].map(i=>i.complete?1:new Promise(r=>{i.onload=i.onerror=r}))))');
  await new Promise((r) => setTimeout(r, 250));
  const img = await win.webContents.capturePage({ x: 0, y: 0, width: w, height: h });
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, jpeg ? img.toJPEG(88) : img.toPNG());
  console.log('wrote', path.relative(ROOT, file), img.getSize());
}

app.whenReady().then(async () => {
  const only = process.argv.slice(2).find((a) => !a.startsWith('-') && !a.endsWith('.js'));
  const win = new BrowserWindow({ show: false, width: 1920, height: 1080, frame: false, transparent: true, backgroundColor: '#00000000', useContentSize: true, enableLargerThanScreen: true, webPreferences: { offscreen: true } });
  win.webContents.setFrameRate(10);
  for (const id of Object.keys(covers)) {
    if (only && only !== id) continue;
    await shot(win, covers[id](), 1920, 1080, path.join(OUT, id, 'cover.jpg'), { jpeg: true });
    await shot(win, `<div id="l" style="display:inline-block">${logos[id]()}</div>`, 1800, 900, path.join(OUT, id, 'logo.raw.png'), { transparent: true });
  }
  if (!only || only === 'icon') await shot(win, appIcon(), 1024, 1024, path.join(ROOT, 'build', 'icon.raw.png'), { transparent: true });
  app.quit();
});
