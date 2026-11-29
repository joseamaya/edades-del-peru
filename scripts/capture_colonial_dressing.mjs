import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { cliArg, launchChromium, reviewDir, withViteServer } from './lib.mjs';

/**
 * Capture the post-1532 camp dressing (asset audit P2-4): the supply crate and barrel on the Spanish/royalist
 * patio, the republican camp and the 1780 rebel camp, whose provisioning the dossier documents. The props are
 * real placements of `planSettlementDressing`, not staged pieces, so each shot also proves the set mix of the
 * base. The frames raise the sun to midday so the pieces read; the 1780 terrain keeps its authored dusk tint,
 * which is why that tile is darker, and the campaign's units are hidden because the sheet is about the props.
 *
 * Usage: node scripts/capture_colonial_dressing.mjs [--out=docs/media/dressing-colonial]
 *   The default output is `review/dressing-colonial`; `--out=docs/media/…` is the committed sheet.
 */
const CAMPS = [
  { civ: 'hueste_indiana', period: 6, label: 'Hueste indiana · patio de avituallamiento', index: 0, prop: 'crate' },
  { civ: 'republica', period: 8, label: 'República · campamento', index: 0, prop: 'crate' },
  { mission: 'm7_tupac_amaru', label: 'Rebelión de 1780 · campamento rebelde', index: 0, prop: 'crate', wide: true },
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

const hideUi = `(() => {
  const g = window.game;
  g.loop.stop();
  g.sky.setTimeOfDay(0.5);
  g.sky.update(0);
  document.querySelector('.ed-mission-card')?.remove();
  for (const id of ['ui-root', 'ed-world-labels']) document.getElementById(id)?.style.setProperty('display', 'none');
  const rings = g.scene.getObjectByName('mission-rings');
  if (rings) rings.visible = false;
  for (const unit of g.units.values()) if (unit.view?.group) unit.view.group.visible = false;
})()`;

/** Yaw-relative three-quarter view of the framed prop, high enough to clear walls and trunks. */
const frameCode = (indexExpr, targetExpr, wide) => `(() => {
  const g = window.game;
  const p = ${targetExpr};
  const y = g.terrain.getHeight(p.x, p.z);
  const fx = Math.sin(p.yaw);
  const fz = Math.cos(p.yaw);
  const rx = Math.cos(p.yaw);
  const rz = -Math.sin(p.yaw);
  const front = ${wide ? 3.6 : 3.0};
  const side = ${wide ? 2.0 : 1.7};
  const cam = g.camera.camera;
  cam.fov = 42;
  cam.position.set(p.x + fx * front + rx * side, y + ${wide ? 2.2 : 1.7}, p.z + fz * front + rz * side);
  cam.lookAt(p.x, y + 0.3, p.z);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  g.terrain.updateLod(cam.position, true);
  g.runtime.frameShadows();
  g.trees.update(0, { x: p.x, z: p.z });
  g.settlementDressing[${indexExpr}].update({ x: p.x, z: p.z });
  g.runtime.render();
})()`;

const TARGET = (index, prefer) => `(() => {
  const dressing = window.game.settlementDressing[${index}];
  const target = dressing.placements.find((p) => p.kind === '${prefer}');
  if (!target) throw new Error('no ${prefer} placement on this base');
  return target;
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
      const query = camp.mission
        ? `mission=${camp.mission}&intro=0&fog=0&low=0&seed=777`
        : `play=1&civ=${camp.civ}&period=${camp.period}&intro=0&fog=0&low=0&seed=777`;
      await page.goto(`${base}/?${query}`, { waitUntil: 'networkidle' });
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
        const target = ${TARGET(camp.index, camp.prop)};
        ${frameCode(camp.index, 'target', Boolean(camp.wide))}
        return {
          x: target.x,
          z: target.z,
          yaw: target.yaw,
          kind: target.kind,
          props: window.game.settlementDressing[${camp.index}].placements.length,
        };
      })()`);
      await page.waitForTimeout(250);
      const after = await labelled(
        await sharp(await page.screenshot({ type: 'png' }))
          .resize(640, 360)
          .toBuffer(),
        `${camp.label} · ${framed.kind}`,
      );
      shots.push({ ...camp, ...framed, image: after });
      console.log(camp.label, `${framed.props} props, framed ${framed.kind}`);

      if (camp.civ === 'hueste_indiana') {
        await page.evaluate(`(() => {
          window.game.settlementDressing[0].group.visible = false;
          ${frameCode(0, JSON.stringify({ x: framed.x, z: framed.z, yaw: framed.yaw }), false)}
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
  // 2 x 2 grid: the three camps and a legend cell that states the confidence level.
  const legend = Buffer.from(
    `<svg width="640" height="360"><rect width="640" height="360" fill="#141414"/>` +
      `<text x="40" y="118" font-family="sans-serif" font-size="32" fill="#f4efe6">P2-4 · campamentos</text>` +
      `<text x="40" y="158" font-family="sans-serif" font-size="20" fill="#c9c1b4">Hueste · República · Rebelión de 1780</text>` +
      `<text x="40" y="200" font-family="sans-serif" font-size="18" fill="#c9c1b4">Cajón y barril: formas asumidas.</text>` +
      `<text x="40" y="226" font-family="sans-serif" font-size="18" fill="#c9c1b4">El avituallamiento de 1780 sí está</text>` +
      `<text x="40" y="252" font-family="sans-serif" font-size="18" fill="#c9c1b4">documentado en su dossier.</text>` +
      `<text x="40" y="300" font-family="sans-serif" font-size="16" fill="#8f877b">yarn capture:colonial · seed 777 · UI oculta</text></svg>`,
  );
  await sharp({ create: { width: 1280, height: 720, channels: 3, background: '#141414' } })
    .composite([
      ...shots.map((shot, index) => ({ input: shot.image, left: (index % 2) * 640, top: Math.floor(index / 2) * 360 })),
      { input: legend, left: 640, top: 360 },
    ])
    .webp({ quality: 82 })
    .toFile(`${out}.webp`);
  console.log(`wrote ${path.relative(process.cwd(), `${out}.webp`)} (${shots.length} camps)`);
} finally {
  await browser.close();
  await close();
}
