import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { cliArg, launchChromium, reviewDir, withViteServer } from './lib.mjs';

/**
 * Capture the backstrap loom added to the household kit: one close-up per culture whose dossier documents
 * a textile tradition (Paracas, Wari, Inca). The loom is a real placement of `planSettlementDressing`, not a
 * staged prop, so the shot also proves the set mix on each base.
 *
 * Usage: node scripts/capture_dressing_loom.mjs [--out=docs/media/dressing-loom]
 *   The default output is `review/dressing-loom`; `--out=docs/media/…` is the committed sheet.
 */
const CULTURES = [
  { civ: 'paracas', period: 2, label: 'Paracas' },
  { civ: 'wari', period: 3, label: 'Wari' },
  { civ: 'inca', period: 5, label: 'Inca' },
];
const out = path.resolve(cliArg('out', path.join(reviewDir(), 'dressing-loom')));
fs.mkdirSync(path.dirname(out), { recursive: true });

/** A caption bar over a 640x360 tile. */
async function labelled(image, text) {
  const svg = Buffer.from(
    `<svg width="640" height="44"><rect width="640" height="44" fill="#0d0d0dcc"/>` +
      `<text x="14" y="29" font-family="sans-serif" font-size="20" fill="#f4efe6">${text}</text></svg>`,
  );
  return sharp(image)
    .composite([{ input: svg, top: 0, left: 0 }])
    .toBuffer();
}

const { base, close } = await withViteServer();
const browser = await launchChromium();
try {
  const shots = [];
  for (const culture of CULTURES) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(`PAGEERROR: ${culture.civ} ${error.message}`));
    try {
      const url = `${base}/?play=1&civ=${culture.civ}&period=${culture.period}&seed=777&intro=0&fog=0&low=0`;
      await page.goto(url, { waitUntil: 'networkidle' });
      await page.waitForFunction(() => window.game !== undefined, null, { timeout: 60_000 });
      await page.waitForFunction(() => window.game.settlementDressing?.[0]?.attached === true, null, {
        timeout: 60_000,
        polling: 500,
      });
      const framed = await page.evaluate(() => {
        const g = window.game;
        g.loop.stop();
        for (const id of ['ui-root', 'ed-world-labels'])
          document.getElementById(id)?.style.setProperty('display', 'none');
        const rings = g.scene.getObjectByName('mission-rings');
        if (rings) rings.visible = false;
        const dressing = g.settlementDressing[0];
        const loom = dressing.placements.find((p) => p.kind === 'loom');
        if (!loom) throw new Error('no loom placement on this base');
        const y = g.terrain.getHeight(loom.x, loom.z);
        const cam = g.camera.camera;
        cam.fov = 38;
        cam.position.set(loom.x + 1.35, y + 1.55, loom.z + 1.85);
        cam.lookAt(loom.x, y + 0.58, loom.z);
        cam.updateProjectionMatrix();
        cam.updateMatrixWorld();
        g.terrain.updateLod(cam.position, true);
        g.runtime.frameShadows();
        g.trees.update(0, { x: loom.x, z: loom.z });
        g.runtime.render();
        return { props: dressing.placements.length, ox: loom.x, oz: loom.z };
      });
      await page.waitForTimeout(350);
      const image = await labelled(
        await sharp(await page.screenshot({ type: 'png' }))
          .resize(640, 360)
          .toBuffer(),
        `${culture.label} · telar de cintura`,
      );
      shots.push(image);
      console.log(culture.civ, `${framed.props} props, loom at ${framed.ox.toFixed(1)}, ${framed.oz.toFixed(1)}`);
      if (errors.length) console.log(errors.join('\n'));
    } finally {
      await context.close();
    }
  }

  const legend = Buffer.from(
    `<svg width="1920" height="180"><rect width="1920" height="180" fill="#141414"/>` +
      `<text x="40" y="66" font-family="sans-serif" font-size="34" fill="#f4efe6">Telar de cintura · Paracas, Wari e Inca</text>` +
      `<text x="40" y="108" font-family="sans-serif" font-size="22" fill="#c9c1b4">` +
      `Solo en los sets con textilería documentada · marco de cuatro postes, panel teñido e hilos de urdimbre</text>` +
      `<text x="40" y="146" font-family="sans-serif" font-size="18" fill="#8f877b">yarn capture:loom · seed 777 · UI oculta</text></svg>`,
  );
  await sharp({ create: { width: 1920, height: 540, channels: 3, background: '#141414' } })
    .composite([
      ...shots.map((image, index) => ({ input: image, left: index * 640, top: 0 })),
      { input: legend, left: 0, top: 360 },
    ])
    .webp({ quality: 82 })
    .toFile(`${out}.webp`);
  console.log(`wrote ${path.relative(process.cwd(), `${out}.webp`)} (${shots.length} cultures)`);
} finally {
  await browser.close();
  await close();
}
