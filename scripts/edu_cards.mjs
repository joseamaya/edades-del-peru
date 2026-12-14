import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { reviewDir } from './lib.mjs';

/**
 * Educational story cards (1080x1920): a still captured from the game by `edu-stills.json` under a dark
 * gradient, a short didactic text and its sources. Every claim comes from the Caral dossier
 * (docs/historia) or the sources listed on the card; nothing is invented.
 *
 * Usage: node scripts/edu_cards.mjs [--only=ID]
 */
const FRAMES = path.join(reviewDir(), 'mission-trailers-9x16', 'm1_caral');
const OUT = path.join(reviewDir(), 'caral-edu');
fs.mkdirSync(OUT, { recursive: true });

const GOLD = '#E8C36A';
const CREAM = '#F6EAC8';
const SOFT = '#B9AF97';

const CARDS = [
  {
    id: 'shicras',
    title: 'SHICRAS',
    bullets: [
      'Eran bolsas tejidas con fibra vegetal, rellenas de piedras.',
      'Se colocaban en el relleno de las plataformas y cimentaciones.',
      'Al moverse las piedras dentro, absorbían la energía de los sismos.',
      'Sus fibras dieron fechados de ≈2627 a.C. para Caral.',
    ],
    source: 'Fuentes: ZAC–MinCul · Shady, Haas y Creamer, Science (2001) · Imperial College London',
  },
  {
    id: 'piramides',
    title: 'PIRÁMIDES QUE CRECÍAN POR CAPAS',
    bullets: [
      'Cada etapa se construía encima de la anterior.',
      'Antes de seguir, la etapa previa se enterraba con ofrendas quemadas.',
      'La ciudad llegó a tener seis pirámides escalonadas y plazas circulares hundidas.',
    ],
    source: 'Fuentes: Shady Solís (ZAC) · UNESCO/ICOMOS 1269',
  },
  {
    id: 'canal',
    title: 'EL CANAL Y EL AGUA',
    bullets: [
      'El río Supe es irregular: el agua se guardaba y se repartía.',
      'Los canales de riego llevaron agua a los campos del valle.',
      'Riego y pesca se complementaban: costa y valle dependían uno del otro.',
    ],
    source: 'Fuentes: dossier Caral · Shady Solís (ZAC)',
  },
  {
    id: 'pesca',
    title: 'PESCA CON REDES DE ALGODÓN',
    bullets: [
      'En Áspero se pescaba anchoveta con redes de algodón y pesas de piedra.',
      'El algodón no crece en la playa: llegaba del valle.',
      'El pescado seco subía al valle; el algodón y los mates bajaban a la costa.',
    ],
    source: 'Fuentes: dossier Caral · Shady Solís (ZAC)',
  },
  {
    id: 'feria',
    title: 'LA FERIA INTERREGIONAL',
    bullets: [
      'En las plazas de Caral Alto hay huellas de postes de tiendas temporales.',
      'Las ferias se celebraban en el calendario festivo.',
      'Llegaban comerciantes y peregrinos de toda el área norcentral.',
    ],
    source: 'Fuente: Shady Solís (ZAC)',
  },
  {
    id: 'fuego',
    title: 'EL FUEGO SAGRADO',
    bullets: [
      'Había altares del fuego sagrado, entre ellos el de la Pirámide Mayor.',
      'Los sacerdotes dirigían los ritos; según Shady, la religión cohesionaba la sociedad.',
      'En Caral se hallaron 32 flautas y 38 cornetas de hueso.',
    ],
    source: 'Fuentes: Shady Solís (ZAC) · dossier Caral',
  },
];

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Greedy word wrap by estimated characters per line. */
function wrap(str, max) {
  const lines = [];
  let line = '';
  for (const word of str.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (next.length > max && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

function overlay(card) {
  const titleSize = card.title.length > 24 ? 64 : 76;
  const titleLines = wrap(card.title, Math.floor(912 / (titleSize * 0.62)));
  const titleTop = 1120 - (titleLines.length - 1) * (titleSize + 10);
  const bulletTop = titleTop + titleLines.length * (titleSize + 10) + 64;
  // Keep the last bullet above the source line: shrink the body until the estimate fits.
  let bodySize = 37;
  let lineGap = 58;
  let wrapped = card.bullets.map((bullet) => wrap(bullet, 42));
  const bottom = () => wrapped.reduce((sum, lines) => sum + lines.length * lineGap + 14, bulletTop);
  while (bottom() > 1740 && bodySize > 30) {
    bodySize -= 3;
    lineGap -= 4;
    wrapped = card.bullets.map((bullet) => wrap(bullet, Math.floor(912 / (bodySize * 0.56))));
  }
  let y = bulletTop;
  const parts = [];
  parts.push(
    `<text x="84" y="140" font-family="DejaVu Sans" font-size="26" font-weight="bold" letter-spacing="5" fill="${GOLD}">EDADES DEL PERÚ · CARAL</text>`,
  );
  parts.push(`<rect x="84" y="164" width="96" height="3" fill="${GOLD}" opacity="0.85"/>`);
  titleLines.forEach((line, i) => {
    parts.push(
      `<text x="84" y="${titleTop + i * (titleSize + 10)}" font-family="DejaVu Serif" font-weight="bold" font-size="${titleSize}" fill="${CREAM}">${esc(line)}</text>`,
    );
  });
  for (const lines of wrapped) {
    lines.forEach((line, i) => {
      if (i === 0) {
        parts.push(
          `<rect x="88" y="${y - 24}" width="11" height="11" transform="rotate(45 93.5 ${y - 18.5})" fill="${GOLD}"/>`,
        );
      }
      parts.push(
        `<text x="122" y="${y}" font-family="DejaVu Sans" font-size="${bodySize}" fill="${CREAM}">${esc(line)}</text>`,
      );
      y += lineGap;
    });
    y += 14;
  }
  wrap(card.source, 68).forEach((line, i) =>
    parts.push(
      `<text x="84" y="${1800 + i * 30}" font-family="DejaVu Sans" font-size="23" letter-spacing="1" fill="${SOFT}">${esc(line)}</text>`,
    ),
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920">
  <defs>
    <linearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#040609" stop-opacity="0.6"/>
      <stop offset="0.14" stop-color="#040609" stop-opacity="0"/>
      <stop offset="0.4" stop-color="#040609" stop-opacity="0"/>
      <stop offset="0.56" stop-color="#040609" stop-opacity="0.82"/>
      <stop offset="1" stop-color="#040609" stop-opacity="0.97"/>
    </linearGradient>
  </defs>
  <rect width="1080" height="1920" fill="url(#shade)"/>
  ${parts.join('\n  ')}
</svg>`;
}

const only = process.argv.find((a) => a.startsWith('--only='))?.split('=')[1] ?? '';
for (const card of CARDS) {
  if (only && card.id !== only) continue;
  const frame = path.join(FRAMES, card.id, '00000.jpg');
  if (!fs.existsSync(frame)) throw new Error(`missing frame ${frame} (run mission_trailer.mjs with edu-videos.json)`);
  const out = path.join(OUT, `${card.id}.jpg`);
  await sharp(frame)
    .composite([{ input: Buffer.from(overlay(card)) }])
    .jpeg({ quality: 90 })
    .toFile(out);
  console.log(`[edu] ${path.relative(process.cwd(), out)} (${fs.statSync(out).size} bytes)`);
}
