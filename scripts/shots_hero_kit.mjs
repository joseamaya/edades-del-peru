#!/usr/bin/env node
/**
 * Close-up art evidence of one tagged hero in a live mission. Boots the mission, freezes the loop, hides the
 * UI and films the hero from a front-left and a rear view so a garment kit can be compared between trees.
 *
 * Usage: node scripts/shots_hero_kit.mjs --hero=ayar_cachi --mission=m_tambotoco [--out=review/hero-kit]
 *
 * `--out` is a file prefix, not a directory: the views land as `<out>-front.png` and `<out>-back.png`.
 */
import fs from 'fs';
import path from 'path';
import { bootMatch, cliArg, launchChromium, withViteServer } from './lib.mjs';

const hero = cliArg('hero', 'ayar_cachi');
const mission = cliArg('mission', 'm_tambotoco');
const out = path.resolve(cliArg('out', 'review/hero-kit'));
const seed = cliArg('seed', '777');

const VIEWS = [
  { name: 'front', yaw: 0, side: 1.6, dist: 3.4, height: 2.2 },
  { name: 'back', yaw: Math.PI, side: 0.6, dist: 3.4, height: 2.2 },
];

const { base, close } = await withViteServer();
const browser = await launchChromium();
try {
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const page = await (await browser.newContext({ viewport: { width: 1200, height: 900 } })).newPage();
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  await bootMatch(page, `${base}/?mission=${mission}&seed=${seed}&intro=0&fog=0`);
  await page.waitForFunction((tag) => [...window.game.units.values()].some((unit) => unit.tag === tag), hero, {
    timeout: 30_000,
  });
  await page.waitForTimeout(1500);
  await page.evaluate((tag) => {
    const g = window.game;
    g.loop.stop();
    document.getElementById('ui-root').style.display = 'none';
    window.__heroKit = [...g.units.values()].find((unit) => unit.tag === tag);
    // Isolate the hero: a neighbour in the sightline hides the garment the capture is about, and the gold
    // field markers would sit in front of it.
    for (const unit of g.units.values()) {
      if (unit !== window.__heroKit && unit.view) unit.view.group.visible = false;
    }
    for (const name of ['hero-markers', 'mission-rings']) {
      g.scene.getObjectByName(name)?.traverse((object) => (object.visible = false));
    }
  }, hero);
  for (const view of VIEWS) {
    await page.evaluate((view) => {
      const g = window.game;
      const u = window.__heroKit;
      const yaw = u.yaw + view.yaw;
      const front = { x: Math.sin(yaw), z: Math.cos(yaw) };
      const right = { x: Math.cos(yaw), z: -Math.sin(yaw) };
      const ex = u.pos.x - front.x * view.dist + right.x * view.side;
      const ez = u.pos.z - front.z * view.dist + right.z * view.side;
      const camera = g.camera.camera;
      camera.fov = 40;
      camera.position.set(ex, u.pos.y + view.height, ez);
      camera.lookAt(u.pos.x, u.pos.y + 1.15, u.pos.z);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      g.terrain.updateLod(camera.position, true);
      g.trees.update(0, { x: camera.position.x, z: camera.position.z });
      g.runtime.frameShadows();
      g.runtime.render();
    }, view);
    await page.waitForTimeout(250);
    await page.screenshot({ path: `${out}-${view.name}.png` });
    console.log(`[hero-kit] ${hero}/${view.name}: ${out}-${view.name}.png`);
  }
} finally {
  await browser.close();
  await close();
}
