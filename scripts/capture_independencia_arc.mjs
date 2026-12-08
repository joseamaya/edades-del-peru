import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { launchChromium, withViteServer, cliArg } from './lib.mjs';

/**
 * Capture the Independencia arc's own in-engine intro, briefing, act-card and epilogue images:
 * the capital from the patriot camp, the Plaza Mayor, the siege battery and the Callao for m_lima_1821; the bastion,
 * Salom's two batteries by act and the epilogue for m_real_felipe; the rations at Rancas for m8_independencia; the works the
 * four-act missions raise by deliveries
 * and work turns, at the site phase (`phase`) their card opens on. These are game captures, never
 * historical photographs.
 *
 * Every card ships at 960x540 WebP q58 with the world label layer hidden: the chapter card already names
 * the place, and the smaller 640x360 cards the arcs started with went soft next to the rest of the set.
 *
 * Usage: node scripts/capture_independencia_arc.mjs [--mission=ID] [--only=ID]
 */
const only = cliArg('only', '');
const onlyMission = cliArg('mission', '');

const SHOTS = [
  {
    mission: 'm_lima_1821',
    dir: 'lima-1821',
    id: 'plaza',
    at: [90, 150],
    height: 38,
    time: 0.62,
  },
  // El cerco de Lima, Act I: the capital from the patriot camp north of the Rímac, the roads that feed it and
  // the Callao on the coast.
  {
    mission: 'm_lima_1821',
    dir: 'lima-1821',
    id: 'lurin',
    phase: 'ciudad',
    cinematic: { center: [90, 110], eye: [-6, 30, -58], look: [0, 2, 8], fov: 52, time: 0.33 },
  },
  // Act III: the siege battery going up before the Callao (`sitio_obras`), the fortresses beyond.
  {
    mission: 'm_lima_1821',
    dir: 'lima-1821',
    id: 'sitio',
    phase: 'sitio_obras',
    cinematic: { center: [68, 100], eye: [24, 10, -12], look: [-2, 2, 2], fov: 50, time: 0.4 },
  },
  // Act IV: the finished battery facing the Callao (`sitio`), where the line waits for Canterac.
  {
    mission: 'm_lima_1821',
    dir: 'lima-1821',
    id: 'callao',
    phase: 'sitio',
    cinematic: { center: [66, 102], eye: [24, 12, 16], look: [-2, 2, -2], fov: 50, time: 0.3 },
  },
  {
    mission: 'm_lima_1821',
    dir: 'lima-1821',
    id: 'epilogo',
    cinematic: { center: [90, 140], eye: [-38, 22, 44], look: [0, 3, 0], fov: 50, time: 0.28 },
  },
  {
    mission: 'm_real_felipe',
    dir: 'real-felipe',
    id: 'bastion',
    cinematic: { center: [179.7, 97.3], eye: [-22, 9, 12], look: [0, 3, 0], fov: 55, time: 0.55 },
  },
  // El último bastión, Act I: Salom's soldiers digging the Bellavista battery (`cerco`), the fortress beyond.
  {
    mission: 'm_real_felipe',
    dir: 'real-felipe',
    id: 'obras',
    phase: 'cerco',
    cinematic: { center: [212.5, 153.6], eye: [14, 10, 20], look: [-2, 2, -3], fov: 50, time: 0.45 },
  },
  // Act II: the finished Bellavista battery facing the Real Felipe (`bateria_a`), the bay beyond.
  {
    mission: 'm_real_felipe',
    dir: 'real-felipe',
    id: 'baterias',
    phase: 'bateria_a',
    cinematic: { center: [212.5, 153.6], eye: [16, 12, 22], look: [-2, 2, -3], fov: 50, time: 0.4 },
  },
  // Act III: the advanced battery going up closer in (`bateria_b_obras`), under the fortress's walls.
  {
    mission: 'm_real_felipe',
    dir: 'real-felipe',
    id: 'salidas',
    phase: 'bateria_b_obras',
    cinematic: { center: [204.8, 128], eye: [16, 10, 18], look: [-2, 2, -3], fov: 50, time: 0.36 },
  },
  // Act IV: both batteries standing (`bateria_b`), the Real Felipe at the end of the siege.
  {
    mission: 'm_real_felipe',
    dir: 'real-felipe',
    id: 'capitulacion',
    phase: 'bateria_b',
    cinematic: { center: [204.8, 128], eye: [22, 16, 26], look: [-4, 2, -6], fov: 50, time: 0.3 },
  },
  {
    mission: 'm_real_felipe',
    dir: 'real-felipe',
    id: 'epilogo',
    cinematic: { center: [179.7, 97.3], eye: [28, 16, -30], look: [0, 3, 0], fov: 50, time: 0.25 },
  },
  // La Independencia, Act I: the army's rations at the camp on the pampa (`campo`), the soldiers and the
  // community porters about them.
  {
    mission: 'm8_independencia',
    dir: 'independencia',
    id: 'rancas',
    phase: 'campo',
    cinematic: { center: [66, 98], eye: [22, 12, 20], look: [-2, 1, -4], fov: 50, time: 0.35 },
  },
  // La Junta, Act I: the expedition ramada west of the city, the porters at the loads and the Junta's camp
  // behind (the opening `ciudad` phase).
  {
    mission: 'm_junta_cusco',
    dir: 'junta',
    id: 'viveres',
    phase: 'ciudad',
    cinematic: { center: [60, 108], eye: [9, 9, 13], look: [-1, 2, -3], fov: 48, time: 0.42 },
  },
  // Act III: Melgar's battery going up on the west bank of the Llalli (`bateria_obras`), the ford beyond.
  {
    mission: 'm_junta_cusco',
    dir: 'junta',
    id: 'bateria',
    phase: 'bateria_obras',
    cinematic: { center: [174, 208], eye: [-15, 10, 9], look: [4, 3, -1], fov: 50, time: 0.36 },
  },
  // Act IV: the finished battery facing the ford at dawn (`bateria`), the altiplano beyond the river.
  {
    mission: 'm_junta_cusco',
    dir: 'junta',
    id: 'umachiri',
    phase: 'bateria',
    cinematic: { center: [176, 208], eye: [-20, 12, -12], look: [8, 3, 2], fov: 52, time: 0.27 },
  },
];

const { base, close } = await withViteServer();
const browser = await launchChromium();
try {
  for (const shot of SHOTS) {
    if ((only && shot.id !== only) || (onlyMission && shot.mission !== onlyMission)) continue;
    const out = path.join(process.cwd(), 'public', 'media', shot.dir);
    fs.mkdirSync(out, { recursive: true });
    const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
    await page.goto(`${base}/?mission=${shot.mission}&intro=0&fog=0&seed=777&noloop=1`, {
      waitUntil: 'networkidle',
    });
    await page.waitForFunction(() => window.game?.mission !== undefined, null, { timeout: 90_000 });
    await page
      .locator('.ed-primary', { hasText: 'COMENZAR' })
      .first()
      .click({ timeout: 5000 })
      .catch(() => {});
    await page.waitForTimeout(3000);
    await page.evaluate(
      ({ shot }) => {
        const g = window.game;
        document.querySelector('.ed-mission-card')?.remove();
        const rings = g.scene.getObjectByName('mission-rings');
        if (rings) rings.visible = false;
        const ui = document.getElementById('ui-root');
        if (ui) ui.style.display = 'none';
        // The card already names the place: the world label layer would bake a second caption in.
        const labels = document.getElementById('ed-world-labels');
        if (labels) labels.style.display = 'none';
        if (g.getPaused()) g.togglePause();
        g.applyQualityPreset('high');
        g.trees.kitLod0Radius = 60;
        g.sky.setTimeOfDay(shot.time ?? 0.5);
        let t = 1;
        for (let i = 0; i < 30; i++) {
          g.update(0.05, t);
          t += 0.05;
        }
        if (shot.phase) {
          g.setSitePhase(shot.phase);
          for (let i = 0; i < 20; i++) {
            document.querySelector('.ed-mission-card')?.remove();
            g.update(0.05, t);
            t += 0.05;
          }
        }
        if (shot.cinematic) {
          const { eye, look, fov, time, center } = shot.cinematic;
          const centre = { x: center[0], z: center[1] };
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
      },
      { shot },
    );
    await page.waitForTimeout(500);
    const png = await page.screenshot({ type: 'png' });
    const file = path.join(out, `intro-${shot.id}.webp`);
    await sharp(png).resize(960, 540).webp({ quality: 58 }).toFile(file);
    console.log(`captured ${path.relative(process.cwd(), file)} (${fs.statSync(file).size} bytes)`);
    await page.close();
  }
} finally {
  await browser.close();
  await close();
}
