import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { launchChromium, withViteServer, cliArg } from './lib.mjs';

/**
 * Capture the Yahuar Pampa intro, chapter-card and epilogue images from the game itself (an in-engine
 * recreation, never a historical photograph): the Killke town round the old Inticancha, the Carmenca pircas,
 * the Chanca host at Ichupampa and Pachacútec's House of the Sun, plus a dusk epilogue. Rendered without the HUD or character nameplates at 1600x900
 * and stored as 960x540 WebP in public/media/chanca/ (or in `--out=` for a review copy).
 *
 * Usage: node scripts/capture_chanca_intro.mjs [--only=pampa]
 */
const OUT = path.resolve(process.cwd(), cliArg('out', path.join('public', 'media', 'chanca')));
fs.mkdirSync(OUT, { recursive: true });

const SHOTS = [
  // Act I: the Killke town round the old Inticancha, seen from the plaza side.
  {
    id: 'inticancha',
    phase: 'killke',
    heritage: 'inticancha',
    cinematic: { eye: [-30, 17, 22], look: [2, 2, 0], fov: 50, time: 0.55 },
  },
  // Act II: the pircas across the Carmenca approach, the pampa and the Chanca heights beyond.
  {
    id: 'carmenca',
    phase: 'defences',
    heritage: 'carmenca',
    cinematic: { eye: [-4, 12, 24], look: [-10, 2, -14], fov: 54, time: 0.55 },
  },
  // Act IV: Pachacútec's House of the Sun, finished, seen from the east past its curved wall.
  {
    id: 'coricancha',
    phase: 'coricancha',
    heritage: 'inticancha',
    cinematic: { eye: [36, 19, 24], look: [-2, 2, 0], fov: 48, time: 0.55 },
  },
  // Act III: Ichupampa, the Chanca host drawn up in the open under its two sinchis, seen from the Inca side.
  {
    id: 'ichupampa',
    phase: 'defences',
    trigger: 't_contra',
    seconds: 14,
    world: { x: 78, z: 206 },
    cinematic: { eye: [21, 7, 2], look: [-2, 1, 0], fov: 46, time: 0.5 },
  },
  // The epilogue: the finished House of the Sun at dusk, the empire beginning.
  {
    id: 'epilogo',
    phase: 'coricancha',
    heritage: 'inticancha',
    cinematic: { eye: [-38, 16, -26], look: [0, 2, 2], fov: 50, time: 0.26 },
  },
];
const only = cliArg('only', '');

const { base, close } = await withViteServer();
const browser = await launchChromium();
try {
  for (const shot of SHOTS) {
    if (only && shot.id !== only) continue;
    const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
    await page.goto(`${base}/?mission=m5_yahuar_pampa&intro=0&fog=0&seed=777&noloop=1`, {
      waitUntil: 'networkidle',
    });
    await page.waitForFunction(
      () =>
        window.game?.mission !== undefined &&
        !!window.game?.landmark?.getObjectByName('chanca_site') &&
        (window.game?.cuscoCity?.group?.children?.length ?? 0) > 0 &&
        (window.game?.tambotocoCity?.group?.children?.length ?? 0) > 0,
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
        const base = g.playerCenter(0);
        const proxy = (id) => g.siteDef?.heritageProxies?.find((p) => p.id === id);
        const routeDef = g.mission.def.objectives.find((o) => o.id === 'a3_ruta');
        const route = routeDef ? g.resolveMissionPoint(routeDef.pos) : { x: base.x, z: base.z };
        if (shot.phase) g.setSitePhase(shot.phase);
        const centre = shot.world
          ? shot.world
          : shot.heritage === 'inticancha'
            ? (proxy('cusco_inticancha') ?? base)
            : shot.heritage === 'carmenca'
              ? (proxy('yahuar_carmenca') ?? base)
              : shot.anchor === 'site'
                ? site
                : shot.centre === 'route'
                  ? route
                  : { x: base.x, z: base.z };
        g.sky.setTimeOfDay(shot.time ?? 0.5);
        let t = 1;
        if (shot.trigger) g.mission.runTrigger(shot.trigger);
        for (let i = 0; i < Math.max(30, (shot.seconds ?? 0) * 20); i++) {
          document.querySelector('.ed-mission-card')?.click();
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
