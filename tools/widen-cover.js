// Widens a W-01S manual's cover picture (an SVG, 500x600) to 16:9 for the launcher: the sky and ground bands
// are drawn on to the left, the booklet's own sticker and footer strip are left off.
// usage: node tools/widen-cover.js <manual.html> <out.svg>
const fs = require('fs');
const [src, out] = process.argv.slice(2);
const html = fs.readFileSync(src, 'utf8');
const defs = (html.match(/<svg[^>]*>\s*<defs>[\s\S]*?<\/defs>\s*<\/svg>/) || [''])[0].replace(/<svg[^>]*>/, '').replace(/<\/svg>$/, '');
const at = html.indexOf('<svg', html.indexOf('<div class="page cover">'));
let svg = html.slice(at, html.indexOf('</svg>', at));
const sticker = svg.search(/<g transform="translate\(4\d\d 4\d\d\) rotate\(/);
if (sticker < 0) throw new Error('no sticker found');
svg = svg.slice(0, sticker);
svg = svg.replace(/viewBox="0 0 500 600"/, 'viewBox="-560 0 1060 596" width="1920" height="1080" preserveAspectRatio="xMidYMid slice"')
  .replace(/<rect (?![^>]*\bx=)([^>]*)width="500"/g, '<rect x="-600" $1width="1100"')
  .replace(/M-10 (\d+)/g, 'M-600 $1 L-10 $1')
  .replace(/L-10 610/g, 'L-600 610').replace(/H-10Z/g, 'H-600Z');
fs.writeFileSync(out, svg.replace(/>/, '>' + defs) + '</svg>\n');
console.log('wrote', out, svg.length);
