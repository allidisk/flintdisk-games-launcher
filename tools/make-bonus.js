// Gets the bonus files ready (src/bonus.js): copies each PDF from its game's source (tools/bonus-src.json, paths
// under Documents) to tools/bonus-out/ for the `bonus` release, and draws its cover into src/bonus/<id>.jpg, with
// its page count, size and page shape in src/bonus/meta.json. Draws with the launcher's own pdf.js.
// Run with:  electron tools/make-bonus.js [id...]
const { app, BrowserWindow } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const sharp = require('sharp');

app.disableHardwareAcceleration();
const ROOT = path.join(__dirname, '..');
const DOCS = path.join(os.homedir(), 'Documents');
const OUT = path.join(__dirname, 'bonus-out');
const COVERS = path.join(ROOT, 'src', 'bonus');
const { items } = require('../src/bonus.js');
const SRC = require('./bonus-src.json');

app.whenReady().then(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  fs.mkdirSync(COVERS, { recursive: true });
  const metaFile = path.join(COVERS, 'meta.json');
  const meta = fs.existsSync(metaFile) ? JSON.parse(fs.readFileSync(metaFile, 'utf8')) : {};
  const want = process.argv.slice(2).filter((a) => !a.startsWith('-') && !a.endsWith('.js') && a !== '.');
  const win = new BrowserWindow({ show: false, width: 800, height: 800, webPreferences: { contextIsolation: false, nodeIntegration: false, sandbox: false } });
  await win.loadURL('data:text/html,<html><body></body></html>');
  const vendor = path.join(ROOT, 'src', 'renderer', 'vendor');
  await win.webContents.executeJavaScript(fs.readFileSync(path.join(vendor, 'pdf.worker.min.js'), 'utf8') + ';0');
  await win.webContents.executeJavaScript(fs.readFileSync(path.join(vendor, 'pdf.min.js'), 'utf8') + ';0');
  for (const it of items) {
    if (want.length && !want.includes(it.id)) continue;
    const src = path.join(DOCS, SRC[it.id] || '');
    if (!SRC[it.id] || !fs.existsSync(src)) { console.log('missing source for', it.id); continue; }
    const data = fs.readFileSync(src);
    fs.copyFileSync(src, path.join(OUT, it.file));
    const res = await win.webContents.executeJavaScript(`(async () => {
      pdfjsLib.GlobalWorkerOptions.workerSrc = '';
      const doc = await pdfjsLib.getDocument({ data: Uint8Array.from(atob(${JSON.stringify(data.toString('base64'))}), (c) => c.charCodeAt(0)), isEvalSupported: false }).promise;
      const page = await doc.getPage(1);
      const v1 = page.getViewport({ scale: 1 });
      const vp = page.getViewport({ scale: 900 / v1.height });
      const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
      const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
      await page.render({ canvasContext: ctx, viewport: vp }).promise;
      return { pages: doc.numPages, aspect: v1.width / v1.height, png: c.toDataURL('image/png') };
    })()`);
    await sharp(Buffer.from(res.png.split(',')[1], 'base64')).resize({ height: 600 }).jpeg({ quality: 84, mozjpeg: true }).toFile(path.join(COVERS, it.id + '.jpg'));
    meta[it.id] = { pages: res.pages, size: data.length, aspect: +res.aspect.toFixed(4) };
    console.log(it.id, res.pages, 'pages', (data.length / 1e6).toFixed(1), 'MB');
  }
  fs.writeFileSync(metaFile, JSON.stringify(meta, null, 2) + '\n');
  app.quit();
});
