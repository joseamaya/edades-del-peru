#!/usr/bin/env node
/**
 * Close-range evidence for what a worker carries between the resource and the drop-off. For each era, six
 * workers walk side by side: one empty and one with each load (field food, fish, wood, stone, silver ore).
 * Four views per era: three-quarter front and back views on the carry walk (most loads ride on the back), the
 * RTS camera, and the workers stopped with their loads (the work pose).
 *
 * Usage: node scripts/capture_worker_loads.mjs [--out=review/worker-loads] [--tag=after] [--only=caral,inca]
 * Writes <out>/<tag>-<case>-{front,back,rts,stopped}.png and <out>/<tag>-sheet.png (all views stacked).
 */
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { launchChromium, withViteServer, cliArg } from './lib.mjs';

const OUT = path.resolve(cliArg('out', 'review/worker-loads'));
const TAG = cliArg('tag', 'after');
const only = cliArg('only', '');

const CASES = [
  { name: 'caral', label: 'Caral 3000 a.C.', mission: 'm1_caral' },
  { name: 'moche', label: 'Moche 400 d.C.', mission: 'm3_moche_recuay' },
  { name: 'inca', label: 'Inca 1438', mission: 'm5_yahuar_pampa' },
  { name: 'hueste', label: 'Hueste 1536', mission: 'm_lima' },
  { name: 'peru', label: 'Perú 1879', mission: 'm_tarapaca' },
];

/** Left to right: the empty worker first, then one per load (node kind decides fish vs field food). */
const LOADS = [
  { res: null, kind: null },
  { res: 'food', kind: 'berry' },
  { res: 'food', kind: 'fishing' },
  { res: 'wood', kind: 'tree' },
  { res: 'stone', kind: 'well' },
  { res: 'silver', kind: 'mine' },
];

const VIEWS = [
  { name: 'front', label: 'frente', dx: 3.2, dy: 2.1, dz: 11.5 },
  { name: 'back', label: 'espalda', dx: 4.2, dy: 2.1, dz: -11.5 },
  { name: 'rts', label: 'cámara del juego', dx: 0, dy: 15, dz: 13 },
  // Stopped with the load: everything rides on the back, the cords knotted on the chest.
  { name: 'stopped', label: 'parados', dx: 9, dy: 2.1, dz: 6, stop: true },
];

fs.mkdirSync(OUT, { recursive: true });
const { base, close } = await withViteServer();
const browser = await launchChromium();
const shots = [];
try {
  for (const c of CASES) {
    if (only && !only.split(',').includes(c.name)) continue;
    const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
    page.on('pageerror', (e) => console.error(`[loads] ${c.name} PAGEERROR`, e.message));
    await page.goto(`${base}/?mission=${c.mission}&intro=0&fog=0&seed=777&noloop=1`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.game?.mission !== undefined, null, { timeout: 90_000 });
    await page
      .locator('.ed-primary', { hasText: 'COMENZAR' })
      .first()
      .click({ timeout: 8000 })
      .catch(() => {});
    await page
      .getByRole('button', { name: /omitir tutorial/i })
      .click({ timeout: 2000 })
      .catch(() => {});
    await page.waitForTimeout(1500);
    const setup = await page.evaluate((loads) => {
      const g = window.game;
      document.querySelector('.ed-mission-card')?.remove();
      const ui = document.getElementById('ui-root');
      if (ui) ui.style.display = 'none';
      if (g.worldLabels) g.worldLabels.root.style.display = 'none';
      g.mission.ended = true;
      g.applyQualityPreset('high');
      const others = [...g.units.values()].filter((u) => !u.dead);
      const blds = [...g.buildings.values()].filter((b) => !b.dead);
      const clear = (x, z) =>
        !g.terrain.isWater(x, z) &&
        g.terrain.getSlope(x, z) < 0.1 &&
        others.every((u) => Math.hypot(u.pos.x - x, u.pos.z - z) > 30) &&
        blds.every((b) => Math.hypot(b.pos.x - x, b.pos.z - z) > 16);
      const size = g.terrain.size ?? 256;
      let x0 = size / 2;
      let z0 = size / 2;
      search: for (let r = 20; r < size / 2; r += 6) {
        for (let a = 0; a < Math.PI * 2; a += 0.35) {
          const x = size / 2 + Math.cos(a) * r;
          const z = size / 2 + Math.sin(a) * r;
          if (x > 14 && z > 24 && x < size - 14 && z < size - 24 && clear(x, z) && clear(x, z + 12)) {
            x0 = x;
            z0 = z;
            break search;
          }
        }
      }
      const workers = loads.map((_, i) => g.spawnScriptedUnit('worker', 0, x0 + (i - 2.5) * 1.2, z0));
      const goal = (u) => ({ kind: 'move', target: { x: u.pos.x, z: u.pos.z + 40 } });
      for (const [i, u] of workers.entries()) {
        u.issueOrder(goal(u));
        const load = loads[i];
        if (!load.res) continue;
        u.gatherCarry[load.res] = 6;
        u.currentResource = load.res;
        u.lastGather = { id: -1, kind: load.kind, x: u.pos.x, z: u.pos.z - 10 };
      }
      let t = 1;
      for (let s = 0; s < 46; s++) {
        g.update(0.05, t);
        t += 0.05;
      }
      if (!g.getPaused()) g.togglePause();
      g.sky.setTimeOfDay(0.42);
      return {
        ids: workers.map((u) => u.id),
        variants: workers.map((u) => g.units.get(u.id)?.rig?.variantId ?? null),
      };
    }, LOADS);
    console.log(`[loads] ${c.name}`, setup.variants.join(' '));
    for (const view of VIEWS) {
      await page.evaluate(
        ({ ids, view }) => {
          const g = window.game;
          const units = ids.map((id) => g.units.get(id)).filter(Boolean);
          if (view.stop) {
            if (g.getPaused()) g.togglePause();
            let t = 10;
            for (let s = 0; s < 20; s++) {
              for (const u of units) u.clearOrders();
              g.update(0.05, t);
              t += 0.05;
            }
            g.togglePause();
          }
          const cx = units.reduce((s, u) => s + u.pos.x, 0) / units.length;
          const cz = units.reduce((s, u) => s + u.pos.z, 0) / units.length;
          const cam = g.camera.camera;
          const gy = g.terrain.getHeight(cx, cz);
          cam.fov = 30;
          cam.position.set(cx + view.dx, gy + view.dy, cz + view.dz);
          cam.lookAt(cx, gy + 0.95, cz);
          cam.updateProjectionMatrix();
          cam.updateMatrixWorld();
          g.terrain.updateLod(cam.position, true);
          g.runtime.frameShadows();
          g.scene.traverse((o) => {
            if (/ring|selection|marker/i.test(o.name ?? '')) o.visible = false;
          });
          g.runtime.render();
        },
        { ids: setup.ids, view },
      );
      await page.waitForTimeout(400);
      const file = path.join(OUT, `${TAG}-${c.name}-${view.name}.png`);
      await page.screenshot({ path: file, clip: { x: 100, y: 170, width: 1400, height: 580 } });
      shots.push([file, `${c.label} (${view.label})`]);
      console.log(`[loads] ${path.relative(process.cwd(), file)}`);
    }
    await page.close();
  }
} finally {
  await browser.close();
  await close();
}
if (shots.length > 1) {
  const W = 480;
  const H = 199;
  const args = shots.flatMap(([f]) => ['-i', f]);
  const font = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf';
  const labelled = shots
    .map(
      ([, label], i) =>
        `[${i}]scale=${W}:${H},drawtext=fontfile=${font}:text='${label}':fontcolor=white:fontsize=15:x=10:y=10:box=1:boxcolor=black@0.5[v${i}]`,
    )
    .join(';');
  const cols = 4;
  const layout = shots.map((_, i) => `${(i % cols) * W}_${Math.floor(i / cols) * H}`).join('|');
  const sheet = path.join(OUT, `${TAG}-sheet.png`);
  execFileSync('ffmpeg', [
    '-y',
    '-v',
    'error',
    ...args,
    '-filter_complex',
    `${labelled};${shots.map((_, i) => `[v${i}]`).join('')}xstack=inputs=${shots.length}:layout=${layout}:fill=black`,
    '-frames:v',
    '1',
    sheet,
  ]);
  console.log(`[loads] ${path.relative(process.cwd(), sheet)}`);
}
