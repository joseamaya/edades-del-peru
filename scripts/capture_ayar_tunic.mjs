import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { cliArg, launchChromium, reviewDir, withViteServer } from './lib.mjs';

/**
 * Before/after of the Ayar tunic pass. The "before" panel is the pre-pass capture of the same scene, taken from
 * the base commit, so the comparison is the real shipped look instead of a re-applied recipe:
 *
 *   git show <base>:docs/media/tambotoco-heroes-close.webp > review/ayar-tunic-before.webp
 *   node scripts/capture_ayar_tunic.mjs --before=review/ayar-tunic-before.webp \
 *     --out=docs/media/tambotoco-heroes-tunic-before-after
 *
 * The other two panels are the shipped look and a close-up where the weave must read. Without `--before` the
 * sheet only carries the shipped panels, so the file can never imply a comparison it did not make.
 */
const out = path.resolve(cliArg('out', path.join(reviewDir(), 'ayar-tunic-before-after')));
fs.mkdirSync(path.dirname(out), { recursive: true });

const HEROES = ['manco_capac', 'ayar_auca', 'mama_huaco', 'ayar_cachi'];

const { base, close } = await withViteServer();
const browser = await launchChromium();
const context = await browser.newContext({ viewport: { width: 1600, height: 900 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
try {
  await page.goto(base + '/?mission=m_tambotoco&seed=777&fog=0&low=1&intro=0', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.game?.mission !== undefined, null, { timeout: 30_000 });
  await page.getByRole('button', { name: /COMENZAR MISIÓN/ }).click();
  await page.waitForTimeout(2600);
  await page.addStyleTag({ content: '#ui-root { display: none !important; }' });

  const posed = await page.evaluate((ids) => {
    const g = window.game;
    g.loop.stop();
    const heroes = ids.map((id) => [...g.units.values()].find((u) => u.tag === id)).filter(Boolean);
    const base = g.playerCenter(0);
    const c = g.findLandNear(base.x - 14, base.z + 18, 22);
    heroes.forEach((u, i) => {
      const x = c.x + (i - (ids.length - 1) / 2) * 2.1;
      const z = c.z + (i % 2 === 0 ? -0.2 : 0.4);
      u.clearOrders();
      u.pos.set(x, g.terrain.getHeight(x, z), z);
      u.view.setPosition(x, u.pos.y, z);
      u.view.setRotationY(0.2);
      u.rig?.play('idle', 0);
      u.rig?.update(0.4);
    });
    g.characterLabels?.setVisible(false);
    g.heroMarkers?.sync(heroes, 30, g.camera.maxZoom);
    const manco = heroes[0];
    return {
      x: c.x,
      z: c.z,
      y: g.terrain.getHeight(c.x, c.z),
      manco: { x: manco.pos.x, y: manco.pos.y, z: manco.pos.z },
    };
  }, HEROES);

  const groupView = () => `(() => {
    const g = window.game;
    const cam = g.camera.camera;
    cam.position.set(${posed.x} + 1.4, ${posed.y} + 2.3, ${posed.z} + 7.2);
    cam.lookAt(${posed.x}, ${posed.y} + 1.0, ${posed.z});
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    g.renderer.render(g.scene, cam);
  })()`;

  // Shipped look: the wide group and a chest close-up where the weave must read.
  await page.evaluate(groupView());
  await page.waitForTimeout(200);
  const after = await sharp(await page.screenshot({ type: 'png' }))
    .resize(640, 540)
    .toBuffer();

  await page.evaluate(`(() => {
    const g = window.game;
    const cam = g.camera.camera;
    cam.position.set(${posed.manco.x} + 0.25, ${posed.manco.y} + 1.32, ${posed.manco.z} + 1.25);
    cam.lookAt(${posed.manco.x}, ${posed.manco.y} + 1.25, ${posed.manco.z});
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    g.renderer.render(g.scene, cam);
  })()`);
  await page.waitForTimeout(200);
  const weave = await sharp(await page.screenshot({ type: 'png' }))
    .resize(640, 540)
    .toBuffer();

  const beforePath = cliArg('before', '');
  const before = beforePath ? await sharp(path.resolve(beforePath)).resize(640, 540).toBuffer() : null;

  if (errors.length) throw new Error(errors.join('\n'));

  const caption = (text) =>
    Buffer.from(
      `<svg width="640" height="46"><rect width="640" height="46" fill="#0d0d0dcc"/>` +
        `<text x="14" y="30" font-family="sans-serif" font-size="20" fill="#f4efe6">${text}</text></svg>`,
    );
  const panels = [
    ...(before ? [{ image: before, label: 'BEFORE · shipped base capture (wider camera)' }] : []),
    { image: after, label: 'AFTER · dyed tone, visible weave' },
    { image: weave, label: 'WEAVE · close-up of the shipped cloth' },
  ];
  const labelled = await Promise.all(
    panels.map(async (panel) =>
      sharp(panel.image)
        .composite([{ input: caption(panel.label), top: 0, left: 0 }])
        .toBuffer(),
    ),
  );
  const width = labelled.length * 640;
  const footer = Buffer.from(
    `<svg width="${width}" height="40"><rect width="${width}" height="40" fill="#141414"/>` +
      `<text x="20" y="27" font-family="sans-serif" font-size="17" fill="#8f877b">` +
      `node scripts/capture_ayar_tunic.mjs · m_tambotoco · seed 777 · UI hidden` +
      (before ? ' · before: the shipped capture at the base commit' : '') +
      `</text></svg>`,
  );
  await sharp({ create: { width, height: 580, channels: 3, background: '#141414' } })
    .composite([
      ...labelled.map((image, index) => ({ input: image, left: index * 640, top: 0 })),
      { input: footer, left: 0, top: 540 },
    ])
    .webp({ quality: 82 })
    .toFile(`${out}.webp`);
  console.log(`wrote ${path.relative(process.cwd(), `${out}.webp`)}`);
} finally {
  await browser.close();
  await close();
}
