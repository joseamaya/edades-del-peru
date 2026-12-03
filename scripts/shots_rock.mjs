#!/usr/bin/env node
/**
 * Evidence for the highland fieldstone prop: boots a deterministic `m_tambotoco` match, finds the rock
 * cluster nearest an anchor and photographs it through the game's own RTS camera at its closest zoom, with
 * post-processing off (`low=1`). Two trees can then be compared at the same camera.
 *
 * Usage: node scripts/shots_rock.mjs [--out=review/rock] [--anchor=144,170]
 *
 * Writes `<out>.png` and `<out>.json`; the JSON records the chosen cluster and its projected screen point,
 * so `scripts/rock_sheet.py` crops both halves at the same place.
 */
import fs from 'fs';
import path from 'path';
import { cliArg, launchChromium, reviewDir, startMission, waitForHighlandKits, withViteServer } from './lib.mjs';

const out = path.resolve(cliArg('out', path.join(reviewDir(), 'rock')));
const [anchorX, anchorZ] = cliArg('anchor', '144,170').split(',').map(Number);

const { base, close } = await withViteServer();
const browser = await launchChromium();
try {
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${base}/?mission=m_tambotoco&seed=777&fog=0&low=1&intro=0`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.game?.mission !== undefined, null, { timeout: 30_000 });
  const briefing = page.getByRole('button', { name: /COMENZAR MISIÓN/ });
  if (await briefing.count()) await briefing.click();
  else
    await page
      .locator('.ed-primary')
      .first()
      .click({ timeout: 3000 })
      .catch(() => {});
  await waitForHighlandKits(page);
  await page.waitForTimeout(2000);
  await page.addStyleTag({
    content: '#ui-root, #ed-world-labels { display: none !important; }',
  });

  const picked = await page.evaluate(
    ({ x, z }) => {
      const g = window.game;
      const kit = g.scene.getObjectByName('props_kit_rock');
      const mesh = kit && kit.visible ? kit : g.scene.getObjectByName('props_rock');
      if (!mesh) return null;
      const m = new window.THREE.Matrix4();
      const p = new window.THREE.Vector3();
      let best = null;
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, m);
        p.setFromMatrixPosition(m);
        const d = (p.x - x) ** 2 + (p.z - z) ** 2;
        if (!best || d < best.d) best = { d, x: p.x, z: p.z, scale: m.getMaxScaleOnAxis() };
      }
      if (!best) return null;
      g.loop.stop();
      const ground = g.terrain.getHeight(best.x, best.z);
      g.camera.follow(null);
      g.camera.moveTo(best.x, best.z - ground / Math.tan(0.9), true);
      g.camera.setHeight(g.camera.minZoom);
      g.camera.update(10, 10);
      g.runtime.frameShadows();
      g.renderer.render(g.scene, g.camera.camera);
      const cam = g.camera.camera;
      const world = new window.THREE.Vector3(best.x, ground + 0.3, best.z);
      const ndc = world.clone().project(cam);
      return {
        mesh: mesh.name,
        count: mesh.count,
        x: best.x,
        z: best.z,
        groundY: ground,
        scale: best.scale,
        screen: {
          x: Math.round((ndc.x * 0.5 + 0.5) * window.innerWidth),
          y: Math.round((-ndc.y * 0.5 + 0.5) * window.innerHeight),
        },
      };
    },
    { x: anchorX, z: anchorZ },
  );
  if (!picked) throw new Error('the rock prop never rendered');

  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}.png` });
  fs.writeFileSync(`${out}.json`, JSON.stringify(picked, null, 2) + '\n');
  console.log(
    `[rock] ${picked.mesh} (${picked.count} instances) nearest ${anchorX},${anchorZ} at ` +
      `${picked.x.toFixed(2)},${picked.z.toFixed(2)} → screen ${picked.screen.x},${picked.screen.y}`,
  );
  if (errors.length) console.log('page errors:', errors.slice(0, 5));
  console.log(`[rock] ${out}.png`);
} finally {
  await browser.close();
  await close();
}
