// Trims transparent margins from rendered logos and sizes the app icon.
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
(async () => {
  const gamesDir = path.join(root, 'src', 'games');
  for (const id of fs.readdirSync(gamesDir)) {
    const raw = path.join(gamesDir, id, 'logo.raw.png');
    if (!fs.existsSync(raw)) continue;
    const buf = await sharp(raw).trim({ threshold: 1 }).toBuffer();
    await sharp(buf).extend({ top: 12, bottom: 12, left: 12, right: 12, background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .resize({ width: 1100, height: 520, fit: 'inside', withoutEnlargement: true }).png().toFile(path.join(gamesDir, id, 'logo.png'));
    fs.unlinkSync(raw);
    const cover = path.join(gamesDir, id, 'cover.jpg');
    await sharp(cover).resize(640, 360).jpeg({ quality: 82 }).toFile(path.join(gamesDir, id, 'thumb.jpg'));
    console.log('logo + thumb', id);
  }
  const icon = path.join(root, 'build', 'icon.raw.png');
  if (fs.existsSync(icon)) {
    await sharp(icon).resize(512, 512).png().toFile(path.join(root, 'build', 'icon.png'));
    await sharp(icon).resize(256, 256).png().toFile(path.join(root, 'src', 'renderer', 'icon.png'));
    fs.unlinkSync(icon);
    console.log('icon');
  }
})();
