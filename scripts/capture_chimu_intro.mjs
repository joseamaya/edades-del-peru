import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { launchChromium, withViteServer, cliArg } from './lib.mjs';

/**
 * Capture the Chimú–Inca intro, chapter-card and epilogue images from the game itself (an in-engine
 * recreation, never a historical photograph): the north coast, Paramonga, the canal bank, the
 * ciudadela, the Inca centre and a dusk epilogue. Rendered without the HUD or character nameplates at 1600x900 and stored as 960x540 WebP in
 * public/media/chimu/.
 *
 * Usage: node scripts/capture_chimu_intro.mjs [--only=canal]
 */
const OUT = path.join(process.cwd(), 'public', 'media', 'chimu');
fs.mkdirSync(OUT, { recursive: true });

const SHOTS = [
  {
    id: 'paramonga',
    centre: 'paramonga',
    cinematic: { eye: [-28, 16, 22], look: [0, 3, 0], fov: 50, time: 0.5 },
  },
  // Act II: the crew's bank across the intake, with the ciudadela beyond.
  {
    id: 'canal',
    anchor: 'canal',
    phase: 'dam',
    cinematic: { eye: [2, 11, 14], look: [17, 1, -3], fov: 50, time: 0.56 },
  },
  // Act III: the ciudadela wall and its single doorway.
  {
    id: 'rendicion',
    anchor: 'site',
    phase: 'dam',
    cinematic: { eye: [-30, 18, -42], look: [0, 3, -10], fov: 50, time: 0.4 },
  },
  // Act IV: the Inca administrative centre beside the conquered city.
  {
    id: 'tambo',
    anchor: 'tambo',
    phase: 'inca_admin',
    cinematic: { eye: [-30, 18, 26], look: [2, 2, 0], fov: 50, time: 0.45 },
  },
  {
    id: 'epilogo',
    anchor: 'site',
    phase: 'inca_admin',
    cinematic: { eye: [-42, 20, 38], look: [0, 3, 0], fov: 50, time: 0.24 },
  },
];
const only = cliArg('only', '');

const { base, close } = await withViteServer();
const browser = await launchChromium();
try {
  for (const shot of SHOTS) {
    if (only && shot.id !== only) continue;
    const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
    await page.goto(`${base}/?mission=m6_chimu_inca&intro=0&fog=0&seed=777&noloop=1`, { waitUntil: 'networkidle' });
    await page.waitForFunction(
      () => window.game?.mission !== undefined && !!window.game?.landmark?.getObjectByName('chimu_site'),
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
        const site = g.resolveMissionPoint({ ref: 'site', dx: 0, dz: 0 });
        const enemy = g.resolveMissionPoint({ ref: 'enemy', dx: 0, dz: 0 });
        const canal = g.canalSite ?? site;
        const base = g.playerCenter(0);
        // Paramonga is its own fortress up the valley, not an offset from the capital.
        const paramonga = g.mission.getObjectiveAnchor('obj_avanzar') ?? { x: enemy.x - 24, z: enemy.z };
        // The Inca centre stands on the level strip west of the city (CHIMU_TAMBO).
        const tambo = { x: 156, z: 108 };
        if (shot.phase) g.setSitePhase(shot.phase);
        const centre =
          shot.anchor === 'canal'
            ? canal
            : shot.anchor === 'tambo'
              ? tambo
              : shot.anchor === 'site'
                ? site
                : shot.centre === 'paramonga'
                  ? paramonga
                  : { x: base.x, z: base.z };
        g.sky.setTimeOfDay(shot.time ?? 0.5);
        let t = 1;
        for (let i = 0; i < 30; i++) {
          g.update(0.05, t);
          t += 0.05;
        }
        if (shot.cinematic) {
          const { eye, look, fov, time } = shot.cinematic;
          const lx = centre.x + look[0];
          const ly = look[1];
          const lz = centre.z + look[2];
          g.sky.setTimeOfDay(time);
          g.camera.focusOn(lx, lz);
          for (let i = 0; i < 6; i++) {
            g.update(0.05, t);
            t += 0.05;
          }
          if (!g.getPaused()) g.togglePause();
          const c = g.camera.camera;
          c.fov = fov;
          c.position.set(centre.x + eye[0], eye[1], centre.z + eye[2]);
          c.lookAt(lx, ly, lz);
          c.updateProjectionMatrix();
          c.updateMatrixWorld();
          g.terrain.updateLod(c.position, true);
          g.runtime.frameShadows();
          g.trees.update(0, { x: lx, z: lz });
        } else {
          g.camera.focusOn(centre.x, centre.z);
          g.camera.setHeight(shot.height);
          for (let i = 0; i < 60; i++) {
            g.update(0.05, t);
            t += 0.05;
          }
          g.trees.update(0, g.camera.getTarget());
        }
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
