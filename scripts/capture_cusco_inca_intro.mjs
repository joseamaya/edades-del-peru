import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { launchChromium, withViteServer, cliArg } from './lib.mjs';

/**
 * Capture the Inca civil war chapter-card and epilogue images from the game itself (an in-engine recreation,
 * never a historical photograph), each at its site phase on the 320 m map (`quipaipanCamp.ts`): the qollqas of
 * the Cotabamba road, the first day on Huanacu-pampa with the grass burning, the ambush in the ravine, the
 * houses of Quiuipay and a dusk epilogue there. Both armies are Inca: warriors, soldiers and slingers, never
 * firearms. Rendered without the HUD or nameplates at 1600x900 and stored as 960x540 WebP in
 * public/media/cusco-inca/.
 *
 * Each shot gives world metres: `center`, the camera `eye` as an offset with its height above the ground,
 * `look` as an offset from the centre, and `stage` rows of units walked a step toward their `face` point.
 *
 * Usage: node scripts/capture_cusco_inca_intro.mjs [--only=quipaipan]
 */
const OUT = path.join(process.cwd(), 'public', 'media', 'cusco-inca');
fs.mkdirSync(OUT, { recursive: true });

const SHOTS = [
  // Act I: the qollqa terrace above the army's camp at Curahuasi, the Cotabamba road below.
  {
    id: 'guerra',
    center: [86, 40],
    phase: 'camp',
    // From the north-east, so the frame looks into the valley and not off the map's edge.
    eye: [24, 12, -14],
    look: [-6, 1, 10],
    fov: 50,
    time: 0.58,
    stage: [{ kind: 'soldier', owner: 0, from: [70, 52], to: [82, 52], count: 10, rows: 2, face: [86, 40] }],
  },
  // Act II: the first day on Huanacu-pampa; the two Inca hosts face each other and the ichu burns behind
  // Atahualpa's line (Sarmiento, ch. LXIV).
  {
    id: 'quipaipan',
    center: [178, 242],
    phase: 'camp',
    // From the south, across the gap between the two lines: Atahualpa's on the left, Huáscar's on the right.
    eye: [4, 14, 46],
    look: [4, 0, -4],
    fov: 50,
    time: 0.72,
    fires: true,
    stage: [
      { kind: 'soldier', owner: 0, from: [164, 230], to: [164, 254], count: 14, rows: 2, face: [210, 242] },
      { kind: 'inca_slinger', owner: 0, from: [157, 234], to: [157, 250], count: 6, rows: 1, face: [210, 242] },
      { kind: 'inca_warrior', owner: 1, from: [196, 232], to: [196, 252], count: 8, rows: 1, face: [150, 242] },
      { kind: 'soldier', owner: 1, from: [202, 230], to: [202, 254], count: 12, rows: 2, face: [150, 242] },
    ],
  },
  // Act III: the night in the ravine, the army round the two lumps of fat (Santa Cruz Pachacuti).
  {
    id: 'noche',
    center: [58, 244],
    phase: 'camp',
    eye: [-13, 6, 11],
    look: [2, 1, -1],
    fov: 50,
    time: 0.275,
    fires: true,
    stage: [
      { kind: 'soldier', owner: 0, from: [50, 236], to: [66, 236], count: 10, rows: 1, face: [58, 244] },
      { kind: 'inca_slinger', owner: 0, from: [66, 240], to: [66, 252], count: 7, rows: 1, face: [58, 244] },
      { kind: 'inca_warrior', owner: 0, from: [54, 251], to: [62, 251], count: 4, rows: 1, face: [58, 244] },
    ],
  },
  // Act IV: the ravine; Huáscar's squadron below the litter, Chalcuchímac's and Quizquiz's men on both
  // flanks (Sarmiento, ch. LXV).
  {
    id: 'captura',
    center: [84, 245],
    phase: 'camp',
    eye: [-30, 18, 14],
    look: [6, 0, 0],
    fov: 50,
    time: 0.46,
    stage: [
      { kind: 'inca_warrior', owner: 1, from: [88, 241], to: [88, 249], count: 4, rows: 1, face: [70, 245] },
      { kind: 'soldier', owner: 1, from: [94, 239], to: [94, 251], count: 8, rows: 2, face: [70, 245] },
      { kind: 'soldier', owner: 0, from: [66, 224], to: [80, 224], count: 8, rows: 1, face: [84, 245] },
      { kind: 'inca_slinger', owner: 0, from: [66, 266], to: [80, 266], count: 6, rows: 1, face: [84, 245] },
    ],
  },
  // Act V: the houses of Quiuipay, half a league from Cusco, the city beyond.
  {
    id: 'quiuipay',
    center: [178, 108],
    phase: 'quiuipay',
    eye: [-26, 17, 30],
    look: [8, 1, -6],
    fov: 50,
    time: 0.5,
    stage: [{ kind: 'soldier', owner: 0, from: [170, 128], to: [186, 128], count: 8, rows: 2, face: [178, 108] }],
  },
  {
    id: 'epilogo',
    center: [178, 108],
    phase: 'quiuipay',
    eye: [-30, 20, 34],
    look: [40, 3, -22],
    fov: 50,
    time: 0.3,
    stage: [],
  },
];
const only = cliArg('only', '');

const { base, close } = await withViteServer();
const browser = await launchChromium();
try {
  for (const shot of SHOTS) {
    if (only && shot.id !== only) continue;
    const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
    await page.goto(`${base}/?mission=m6b_guerra_civil&intro=0&fog=0&seed=777&noloop=1`, {
      waitUntil: 'networkidle',
    });
    await page.waitForFunction(
      () => window.game?.mission !== undefined && !!window.game?.landmark?.getObjectByName('cusco_inca_site'),
      null,
      { timeout: 90_000 },
    );
    await page
      .locator('.ed-primary', { hasText: 'COMENZAR' })
      .first()
      .click({ timeout: 5000 })
      .catch(() => {});
    await page.waitForTimeout(2500);
    await page.evaluate(
      ({ shot }) => {
        const g = window.game;
        document.querySelector('.ed-mission-card')?.remove();
        const ui = document.getElementById('ui-root');
        if (ui) ui.style.display = 'none';
        if (g.getPaused()) g.togglePause();
        g.loop.stop();
        g.selectUnits([]);
        const rings = g.scene.getObjectByName('mission-rings');
        if (rings) rings.visible = false;
        const labels = document.getElementById('ed-world-labels');
        if (labels) labels.style.display = 'none';
        g.applyQualityPreset('high');
        // The scripted waves must not walk into the shot.
        g.mission.ended = true;
        if (shot.phase) g.setSitePhase(shot.phase);
        // The grass fire burns for a shot that asks for it: its objectives are marked complete and the fire tick
        // runs by hand, since the ended mission no longer updates.
        const fireIds = shot.fires ? [...new Set((g.mission.def.fires ?? []).map((f) => f.objectiveId))] : [];
        for (const id of fireIds) g.mission.objState.set(id, 'completed');
        let t = 1;
        const tick = (n) => {
          for (let i = 0; i < n; i++) {
            if (fireIds.length) g.mission.updateFires(0.05);
            g.update(0.05, t);
            t += 0.05;
          }
        };
        for (const row of shot.stage) {
          const perRow = Math.ceil(row.count / row.rows);
          const ids = [];
          for (let i = 0; i < row.count; i++) {
            const r = Math.floor(i / perRow);
            const k = (i % perRow) / Math.max(1, perRow - 1);
            const fx = row.face[0] - row.from[0];
            const fz = row.face[1] - row.from[1];
            const len = Math.hypot(fx, fz) || 1;
            const x = row.from[0] + (row.to[0] - row.from[0]) * k - (fx / len) * r * 1.9;
            const z = row.from[1] + (row.to[1] - row.from[1]) * k - (fz / len) * r * 1.9;
            ids.push(g.spawnScriptedUnit(row.kind, row.owner, x, z).id);
          }
          g.executeCommand(
            {
              kind: 'order',
              unitIds: ids,
              order: { kind: 'move', target: { x: row.face[0], z: row.face[1] } },
              clear: true,
            },
            false,
          );
        }
        // A short step turns the troops toward their front, then they halt.
        tick(6);
        for (const u of g.units.values()) if (u.orderQueue) u.orderQueue.length = 0;
        const [cx, cz] = shot.center;
        const lx = cx + shot.look[0];
        const lz = cz + shot.look[2];
        g.sky.setTimeOfDay(shot.time);
        g.camera.focusOn(lx, lz);
        tick(fireIds.length ? 60 : 8);
        if (!g.getPaused()) g.togglePause();
        const c = g.camera.camera;
        const ex = cx + shot.eye[0];
        const ez = cz + shot.eye[2];
        c.fov = shot.fov;
        c.position.set(ex, g.terrain.getHeight(ex, ez) + shot.eye[1], ez);
        c.lookAt(lx, g.terrain.getHeight(lx, lz) + shot.look[1], lz);
        c.updateProjectionMatrix();
        c.updateMatrixWorld();
        g.terrain.updateLod(c.position, true);
        g.runtime.frameShadows();
        g.trees.update(0, { x: lx, z: lz });
        g.runtime.render();
        g.characterLabels?.setVisible(false);
      },
      { shot },
    );
    await page.waitForTimeout(500);
    const png = await page.screenshot({ type: 'png' });
    const file = path.join(OUT, `intro-${shot.id}.webp`);
    await sharp(png).resize(960, 540).webp({ quality: 58 }).toFile(file);
    console.log(`captured ${path.relative(process.cwd(), file)} (${fs.statSync(file).size} bytes)`);
    await page.close();
  }
} finally {
  await browser.close();
  await close();
}
