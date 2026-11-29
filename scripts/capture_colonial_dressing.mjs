import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { cliArg, launchChromium, reviewDir, withViteServer } from './lib.mjs';

/**
 * Capture the post-1532 camp dressing (asset audit P2-4): the supply crate and barrel on the Spanish/royalist
 * patio, the patriot/republican camp and the Andean field camp of the 1780 campaign. The props are real
 * placements of `planSettlementDressing`, not staged pieces, so each shot also proves the set mix of the base.
 * The frames use a neutral midday sun and no fog (like `fog=0` in the other sheets), because the mission's own
 * dusk would hide the supply props this sheet exists to show.
 *
 * Usage: node scripts/capture_colonial_dressing.mjs [--out=docs/media/dressing-colonial]
 *   The default output is `review/dressing-colonial`; `--out=docs/media/…` is the committed sheet.
 */
const CAMPS = [
  { civ: 'hueste_indiana', period: 6, label: 'Hueste indiana · patio de avituallamiento', index: 0 },
  { civ: 'republica', period: 8, label: 'República · campamento', index: 0 },
  { mission: 'm7_tupac_amaru', label: 'Rebelión de 1780 · campamento andino', index: 0, prefer: 'bench', wide: true },
];
const out = path.resolve(cliArg('out', path.join(reviewDir(), 'dressing-colonial')));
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

/** Three-quarter view of the framed prop, high enough to clear walls and trunks. */
const frameCode = (indexExpr, targetExpr, wide = false) => `(() => {
  const g = window.game;
  const p = ${targetExpr};
  const y = g.terrain.getHeight(p.x, p.z);
  const cam = g.camera.camera;
  cam.fov = 42;
  const [dx, dy, dz] = ${wide ? '[2.4, 2.0, 2.8]' : '[1.7, 1.35, 2.0]'};
  cam.position.set(p.x + dx, y + dy, p.z + dz);
  cam.lookAt(p.x, y + 0.3, p.z);
  g.renderer.render(g.scene, cam);
})()`;

const TARGET = (index, prefer) => `(() => {
  const dressing = window.game.settlementDressing[${index}];
  return (
    dressing.placements.find((p) => p.kind === '${prefer}') ??
    dressing.placements.find((p) => p.kind === 'crate') ??
    dressing.placements.find((p) => p.kind === 'barrel') ??
    dressing.placements.find((p) => p.kind === 'hearth') ??
    dressing.placements[0]
  );
})()`;

const hideUi = `(() => {
  const g = window.game;
  g.loop.stop();
  g.sky.setTimeOfDay(0.5);
  g.sky.update(0);
  document.querySelector('.ed-mission-card')?.remove();
  for (const id of ['ui-root', 'ed-world-labels']) document.getElementById(id)?.style.setProperty('display', 'none');
  const rings = g.scene.getObjectByName('mission-rings');
  if (rings) rings.visible = false;
})()`;

const { base, close } = await withViteServer();
const browser = await launchChromium();
const pageErrors = [];
try {
  const shots = [];
  for (const camp of CAMPS) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await context.newPage();
    page.on('pageerror', (error) => pageErrors.push(`PAGEERROR: ${camp.label} ${error.message}`));
    try {
      const query = camp.mission ? `mission=${camp.mission}` : `play=1&civ=${camp.civ}&period=${camp.period}&seed=777`;
      await page.goto(`${base}/?${query}&intro=0&fog=0&low=0&seed=777`, { waitUntil: 'networkidle' });
      if (camp.mission) {
        await page.waitForFunction(() => window.game?.mission !== undefined, null, { timeout: 90_000 });
        const start = page.getByRole('button', { name: /COMENZAR MISIÓN/ });
        await start.waitFor({ state: 'visible', timeout: 90_000 });
        await start.click();
        await page.waitForTimeout(2500);
      }
      await page.waitForFunction(() => window.game !== undefined, null, { timeout: 60_000 });
      await page.waitForFunction((index) => window.game.settlementDressing?.[index]?.attached === true, camp.index, {
        timeout: 60_000,
        polling: 500,
      });
      const framed = await page.evaluate(`(() => {
        ${hideUi};
        const target = ${TARGET(camp.index, camp.prefer ?? 'crate')};
        ${frameCode(camp.index, 'target', camp.wide)}
        return {
          x: target.x,
          z: target.z,
          kind: target.kind,
          props: window.game.settlementDressing[${camp.index}].placements.length,
        };
      })()`);
      await page.waitForTimeout(250);
      const after = await labelled(
        await sharp(await page.screenshot({ type: 'png' }))
          .resize(640, 360)
          .toBuffer(),
        `${camp.label} · ${framed.kind.replace('_', ' ')}`,
      );
      shots.push({ ...camp, ...framed, image: after });
      console.log(camp.label, `${framed.props} props, framed ${framed.kind}`);

      if (camp.civ === 'hueste_indiana') {
        await page.evaluate(`(() => {
          window.game.settlementDressing[0].group.visible = false;
          ${frameCode(0, JSON.stringify({ x: framed.x, z: framed.z }))}
        })()`);
        await page.waitForTimeout(180);
        const before = await labelled(
          await sharp(await page.screenshot({ type: 'png' }))
            .resize(640, 360)
            .toBuffer(),
          'Hueste indiana · sin props',
        );
        await sharp({ create: { width: 1280, height: 360, channels: 3, background: '#141414' } })
          .composite([
            { input: before, left: 0, top: 0 },
            { input: after, left: 640, top: 0 },
          ])
          .webp({ quality: 82 })
          .toFile(`${out}-before-after.webp`);
        console.log(`wrote ${path.relative(process.cwd(), `${out}-before-after.webp`)}`);
      }
    } finally {
      await context.close();
    }
  }
  if (pageErrors.length) throw new Error(pageErrors.join('\n'));
  await sharp({ create: { width: 1920, height: 360, channels: 3, background: '#141414' } })
    .composite(shots.map((shot, index) => ({ input: shot.image, left: index * 640, top: 0 })))
    .webp({ quality: 82 })
    .toFile(`${out}.webp`);
  console.log(`wrote ${path.relative(process.cwd(), `${out}.webp`)} (${shots.length} camps)`);
} finally {
  await browser.close();
  await close();
}
