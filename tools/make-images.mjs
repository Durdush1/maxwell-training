// Builds the social share image (1200x630) and Apple touch icon (180x180).
// Run: node tools/make-images.mjs   (needs the `sharp` package)
import { createRequire } from 'module';
import { readFileSync } from 'fs';
const require = createRequire(process.env.SHARP_FROM || import.meta.url);
const sharp = require('sharp');
import { fileURLToPath } from 'url';
const dir = fileURLToPath(new URL('../mt-deploy/', import.meta.url));

const W = 1200, H = 630, PW = 470;
const photo = await sharp(dir + 'images/photo-1.webp')
  .resize(PW, H, { fit: 'cover', position: 'top' }).toBuffer();

const text = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <rect width="${W}" height="${H}" fill="#f6f5f1"/>
  <g transform="translate(72,92)">
    <rect width="44" height="44" rx="9" fill="#181d1b"/>
    <path d="M9 34V10h6l7 10 7-10h6v24h-7V21l-6 9-6-9v13z" fill="#f6f5f1"/>
    <text x="62" y="31" font-family="Helvetica Neue, Arial, sans-serif" font-size="26" font-weight="700" fill="#181d1b">Maxwell Training</text>
  </g>
  <g font-family="Helvetica Neue, Arial, sans-serif" font-weight="800" font-size="70" letter-spacing="-2" fill="#181d1b">
    <text x="72" y="270">Your goals.</text>
    <text x="72" y="350">Your training.</text>
    <text x="72" y="430" fill="#ad392e">Your next level.</text>
  </g>
  <text x="72" y="520" font-family="Helvetica Neue, Arial, sans-serif" font-size="26" fill="#58615b">Custom programs for athletes. Preview free.</text>
</svg>`;

await sharp(Buffer.from(text))
  .composite([{ input: photo, left: W - PW, top: 0 }])
  .jpeg({ quality: 84, mozjpeg: true })
  .toFile(dir + 'images/og.jpg');

await sharp(readFileSync(dir + 'favicon.svg'), { density: 400 })
  .resize(180, 180).flatten({ background: '#111111' }).png()
  .toFile(dir + 'apple-touch-icon.png');

console.log('wrote images/og.jpg and apple-touch-icon.png');
