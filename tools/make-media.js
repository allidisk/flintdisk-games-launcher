// Builds the store pages' screenshots and clips from tools/media.json into src/games/<id>/media/,
// and writes src/games/<id>/media.json listing them in order. Needs ffmpeg on PATH.
// usage: node tools/make-media.js [id ...]   (no ids: every game in the spec)
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');

const DOCS = process.env.FLINT_DOCS || path.join(os.homedir(), 'Documents');
const spec = JSON.parse(fs.readFileSync(path.join(__dirname, 'media.json'), 'utf8'));
const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(spec).filter((k) => !k.startsWith('_'));
// Paths are relative to Documents, except art-src/... (this repo's tools/art-src, where the launcher's own captures live).
const src = (p) => (p.startsWith('art-src/') ? path.join(__dirname, p) : path.resolve(DOCS, p));
const ff = (args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: ['ignore', 'inherit', 'inherit'] });

for (const id of ids) {
  const s = spec[id];
  if (!s) { console.error('not in tools/media.json:', id); process.exitCode = 1; continue; }
  const out = path.join(__dirname, '..', 'src', 'games', id, 'media');
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  // Pixel art keeps its hard edges: whole-number scaling with no smoothing, then fitted to 720 high.
  const still = s.pixel ? 'scale=-2:720:flags=neighbor' : "scale='min(1280,iw)':-2:flags=lanczos";
  const list = [];
  s.items.forEach((it, i) => {
    const n = String(i + 1).padStart(2, '0');
    if (it.clip) {
      const from = src(it.clip);
      ff(['-ss', String(it.from), '-t', String(it.dur), '-i', from, '-vf', `${s.pixel ? 'scale=-2:720:flags=neighbor' : 'scale=-2:720'},format=yuv420p`,
        '-c:v', 'libx264', '-preset', 'slow', '-crf', '30', '-movflags', '+faststart', '-c:a', 'aac', '-b:a', '96k', path.join(out, `${n}.mp4`)]);
      ff(['-ss', String(it.from + Math.min(2, it.dur / 2)), '-i', from, '-frames:v', '1', '-vf', still, '-q:v', '4', path.join(out, `${n}-poster.jpg`)]);
      list.push({ type: 'video', src: `media/${n}.mp4`, poster: `media/${n}-poster.jpg`, caption: it.cap || '' });
    } else {
      ff([...(it.v ? ['-ss', String(it.t)] : []), '-i', src(it.v || it.img), '-frames:v', '1', '-vf', (it.crop ? `crop=${it.crop},` : '') + still, '-q:v', '3', path.join(out, `${n}.jpg`)]);
      list.push({ type: 'image', src: `media/${n}.jpg`, caption: it.cap || '' });
    }
  });
  fs.writeFileSync(path.join(out, '..', 'media.json'), JSON.stringify(list, null, 2) + '\n');
  const kb = fs.readdirSync(out).reduce((a, f) => a + fs.statSync(path.join(out, f)).size, 0) / 1024;
  console.log(`${id}: ${list.length} items, ${Math.round(kb)} KB`);
}
