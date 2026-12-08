import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { launchChromium, withViteServer, cliArg } from './lib.mjs';

/**
 * Capture the Arica act cards and epilogue from the game itself (in-engine recreations, never historical
 * photographs): the eastern parapets going up and standing, the Morro's last line at dusk and at the
 * assault's dawn, and the epilogue over the Pacific. The briefing beats are cinema stills
 * (scripts/capture_cinema.mjs). Rendered without the HUD at 1600x900 and stored as 960x540 WebP in
 * public/media/arica/.
 *
 * Usage: node scripts/capture_arica_intro.mjs [--only=parlamento|bombardeo|morro|asalto|epilogo]
 */
const OUT = path.join(process.cwd(), 'public', 'media', 'arica');
fs.mkdirSync(OUT, { recursive: true });

const SCALE = 256 / 192;
const SITE = { x: 134.8 * SCALE, z: 73 * SCALE };

// The eastern line and the Morro summit (`ARICA_EAST_WORKS`, `ARICA_MORRO_WORKS` in src/model/defs/aricaWorks.ts).
const EAST = [148, 149.3];
const MORRO = [66.7, 213.3];

const SHOTS = [
  // Act I: the garrison raising the eastern forts' parapets after refusing the summons (`fuertes_obras`).
  {
    id: 'parlamento',
    phase: 'fuertes_obras',
    cinematic: { center: EAST, eye: [-20, 13, 20], look: [0, 2, 0], fov: 50, time: 0.4 },
  },
  // Act II: the eastern line stands under the bombardment, seen from the Azapa side (`fuertes`).
  {
    id: 'bombardeo',
    phase: 'fuertes',
    cinematic: { center: EAST, eye: [22, 12, -20], look: [0, 2, 0], fov: 50, time: 0.5 },
  },
  // Act III: the Morro's last line going up the night before the assault (`morro_obras`), at dusk.
  {
    id: 'morro',
    phase: 'morro_obras',
    cinematic: { center: MORRO, eye: [-16, 14, 14], look: [0, 9, 0], fov: 50, time: 0.27 },
  },
  // Act IV: the parapet and the battery on the summit at the assault's dawn, the Pacific behind (`morro`).
  {
    id: 'asalto',
    phase: 'morro',
    cinematic: { center: MORRO, eye: [24, 12, 14], look: [0, 9, 0], fov: 50, time: 0.22 },
  },
  // Eye and target relative to the battery, with the field of view and time of day.
  {
    id: 'epilogo',
    cinematic: { center: [SITE.x, SITE.z], eye: [44, 20, 10], look: [0, 2, 0], fov: 50, time: 0.3 },
  },
];
const only = cliArg('only', '');

const { base, close } = await withViteServer();
const browser = await launchChromium();
try {
  for (const shot of SHOTS) {
    if (only && shot.id !== only) continue;
    const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
    await page.goto(`${base}/?mission=m9_guerra_pacifico&intro=0&fog=0&seed=777&noloop=1`, {
      waitUntil: 'networkidle',
    });
    await page.waitForFunction(
      () => window.game?.mission !== undefined && !!window.game?.landmark?.getObjectByName('arica_site'),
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
        // The chapter card already names the place: hide the world labels too.
        const labels = document.getElementById('ed-world-labels');
        if (labels) labels.style.display = 'none';
        if (g.getPaused()) g.togglePause();
        g.loop.stop();
        g.applyQualityPreset('high');
        g.trees.kitLod0Radius = 60;
        // The act cards open on a site phase: capture the works the act raises.
        if (shot.phase) g.setSitePhase(shot.phase);
        const site = g.resolveMissionPoint({ ref: 'site', dx: 0, dz: 0 });
        g.sky.setTimeOfDay(shot.time ?? 0.5);
        let t = 1;
        for (let i = 0; i < 30; i++) {
          document.querySelector('.ed-mission-card')?.remove();
          g.update(0.05, t);
          t += 0.05;
        }
        if (shot.cinematic) {
          const { eye, look, fov, time } = shot.cinematic;
          const centre = shot.cinematic.center ? { x: shot.cinematic.center[0], z: shot.cinematic.center[1] } : site;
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
          const [x, z] = shot.at;
          g.camera.focusOn(x, z);
          g.camera.setHeight(shot.height);
          for (let i = 0; i < 60; i++) {
            g.update(0.05, t);
            t += 0.05;
          }
          g.trees.update(0, g.camera.getTarget());
        }
        g.runtime.render();
        // Hide the HTML nameplates after the frame sync re-shows them, and before the screenshot.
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
