import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { launchChromium, withViteServer } from './lib.mjs';

/**
 * Capture the Chavín intro, chapter-card and epilogue images from the game itself (an in-engine
 * recreation, never a historical photograph): the Old Temple chapter card,
 * the New Temple and the final decline (the intro beats are cinema stills now). Staged through the
 * debug harness, rendered without the HUD at 1600x900 and stored as 800x450 WebP in public/media/chavin/.
 *
 * Usage: node scripts/capture_chavin_intro.mjs
 */
const OUT = path.join(process.cwd(), 'public', 'media', 'chavin');
fs.mkdirSync(OUT, { recursive: true });

const SHOTS = [
  // The Old Temple's U and the Plaza Circular; the New Temple, its Portada and the Plaza Mayor; the whole
  // centre from higher up after the fair goes out. Coordinates are world metres on the 320 m map.
  { id: 'intro-templo', phase: 'consolidation', at: [165, 147.5], height: 47.5, people: 5 },
  { id: 'intro-nuevo', phase: 'black_white', at: [177.5, 162.5], height: 50, people: 10 },
  { id: 'intro-declive', phase: 'decline', at: [167.5, 152.5], height: 65, people: 2 },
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
        // The card already names the temple: the world label layer would bake a second caption in.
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
    const png = path.join(OUT, `${shot.id}.png`);
    await page.screenshot({ path: png });
    await sharp(png)
      .resize(960, 540, { fit: 'cover' })
      .webp({ quality: 58 })
      .toFile(path.join(OUT, `${shot.id}.webp`));
    fs.unlinkSync(png);
    console.log(`captured ${shot.id}`);
    await page.close();
  }
} finally {
  await browser.close();
  await close();
}
