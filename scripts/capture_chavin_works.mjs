import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { launchChromium, withViteServer } from './lib.mjs';

/**
 * Capture the five construction states of Chavín (m2) from the running game and rebuild the phase
 * contact sheet used by the design docs. In-engine recreations, never historical photographs.
 *
 * Usage (from the repo root): node scripts/capture_chavin_works.mjs
 * Outputs: review/chavin-{mound,expansion,plazas,black-white,decline}.png and
 *          docs/media/chavin-works-2026-12-10.webp.
 */
const ROOT = process.cwd();
const REVIEW = path.join(ROOT, 'review');
const OUT = path.join(ROOT, 'docs', 'media', 'chavin-works-2026-12-10.webp');
fs.mkdirSync(REVIEW, { recursive: true });

const SHOTS = [
  { id: 'chavin-mound', phase: 'separate_mound', at: [172.5, 140], height: 52, people: 6 },
  { id: 'chavin-expansion', phase: 'expansion', at: [172.5, 140], height: 52, people: 6 },
  { id: 'chavin-plazas', phase: 'plazas', at: [165, 147.5], height: 47.5, people: 6 },
  { id: 'chavin-black-white', phase: 'black_white', at: [177.5, 162.5], height: 55, people: 8 },
  { id: 'chavin-decline', phase: 'decline', at: [167.5, 152.5], height: 65, people: 2 },
];

const { base, close } = await withViteServer();
const browser = await launchChromium();
try {
  for (const shot of SHOTS) {
    const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
    await page.goto(`${base}/?mission=m2_chavin&intro=0&fog=0&low=1&noloop=1&seed=900`, {
      waitUntil: 'networkidle',
    });
    await page.waitForFunction(() => window.game?.mission !== undefined, null, { timeout: 90_000 });
    await page
      .locator('.ed-overlay', { hasText: 'Chavín de Huántar: la piedra y el agua' })
      .getByRole('button', { name: /COMENZAR MISIÓN/ })
      .click({ timeout: 15_000 });
    await page.waitForFunction(() => window.game?.chavinCity?.group.children.length > 0, null, { timeout: 60_000 });
    await page.evaluate(
      ({ shot }) => {
        const g = window.game;
        document.querySelector('.ed-mission-card')?.remove();
        const rings = g.scene.getObjectByName('mission-rings');
        if (rings) rings.visible = false;
        if (g.heroMarkers) g.heroMarkers.group.visible = false;
        const ui = document.getElementById('ui-root');
        if (ui) ui.style.display = 'none';
        const labels = document.getElementById('ed-world-labels');
        if (labels) labels.style.display = 'none';
        if (g.getPaused()) g.togglePause();
        g.applyQualityPreset('high');
        g.trees.kitLod0Radius = 70;
        g.setSitePhase(shot.phase);
        for (let i = 0; i < shot.people; i++) {
          g.spawnScriptedUnit('worker', 0, 182.5 + (i % 6) * 3.75, 132.5 + Math.floor(i / 6) * 3.75);
        }
        g.camera.moveTo(shot.at[0], shot.at[1], true);
        g.camera.setHeight(shot.height);
        let t = 1;
        for (let i = 0; i < 50; i++) {
          g.update(0.05, t);
          t += 0.05;
        }
      },
      { shot },
    );
    await page.waitForTimeout(800);
    await page.screenshot({ path: path.join(REVIEW, `${shot.id}.png`) });
    console.log(`captured ${shot.id}`);
    await page.close();
  }
} finally {
  await browser.close();
  await close();
}

const tiles = [
  ['chavin-wings.png', 'Alas del Templo Viejo'],
  ['chavin-old-temple.png', 'Templo Viejo terminado'],
  ['chavin-new-body.png', 'Edificio A del Templo Nuevo'],
  ['chavin-new-temple.png', 'Templo Nuevo y Portada'],
  ['chavin-decline.png', 'Declive: la feria se apaga'],
];
const W = 640;
const H = 360;
const cols = 3;
const composites = [];
for (let i = 0; i < tiles.length; i++) {
  const [file, label] = tiles[i];
  const x = (i % cols) * W;
  const y = Math.floor(i / cols) * H;
  const img = await sharp(path.join(REVIEW, file)).resize(W, H, { fit: 'cover' }).toBuffer();
  composites.push({ input: img, left: x, top: y });
  const svg = Buffer.from(
    `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="${H - 42}" width="${W}" height="42" fill="rgba(20,24,22,0.72)"/>
      <text x="16" y="${H - 15}" font-family="sans-serif" font-size="22" fill="#f4efe4">${label}</text>
    </svg>`,
  );
  composites.push({ input: svg, left: x, top: y });
}
await sharp({
  create: { width: W * cols, height: H * Math.ceil(tiles.length / cols), channels: 4, background: '#1a1d1b' },
})
  .composite(composites)
  .webp({ quality: 70 })
  .toFile(OUT);
console.log(`wrote ${OUT}`);
