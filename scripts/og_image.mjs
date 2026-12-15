import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

/**
 * Build the Open Graph card from a real capture: 1200x630, cover crop and a bottom shade so the
 * platform's title stays legible. Run `yarn seo:og` after replacing the source capture.
 */
const ROOT = process.cwd();
const SOURCE = path.join(ROOT, 'docs/media/hero.jpg');
const OUT = path.join(ROOT, 'public/og/edades-del-peru.jpg');
const WIDTH = 1200;
const HEIGHT = 630;

const shade = Buffer.from(
  `<svg width="${WIDTH}" height="${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#05070a" stop-opacity="0.08" />
        <stop offset="0.6" stop-color="#05070a" stop-opacity="0.18" />
        <stop offset="1" stop-color="#05070a" stop-opacity="0.82" />
      </linearGradient>
    </defs>
    <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#g)" />
  </svg>`,
);

fs.mkdirSync(path.dirname(OUT), { recursive: true });
await sharp(SOURCE)
  .resize(WIDTH, HEIGHT, { fit: 'cover', position: sharp.strategy.attention })
  .composite([{ input: shade }])
  .jpeg({ quality: 84, mozjpeg: true })
  .toFile(OUT);
const { size } = fs.statSync(OUT);
console.log(`[seo] ${path.relative(ROOT, OUT)} (${(size / 1024).toFixed(0)} KB, ${WIDTH}x${HEIGHT})`);
