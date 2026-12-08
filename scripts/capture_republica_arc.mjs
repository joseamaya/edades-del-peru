import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { launchChromium, withViteServer, cliArg } from './lib.mjs';

/**
 * Capture the República arc's own in-engine intro, briefing and epilogue images:
 * Tarapacá (quebrada, heights, the midday rancho and the retreat's convoy at their site phases), Miraflores (the
 * line in the truce, the fascine trench and the field ambulance at their site phases, the redoubts)
 * and La Breña (Mantaro, the galgas and the communities' depot at their site phases, Concepción). Game captures, never photographs.
 *
 * Every card ships at 960x540 WebP q58 with the world label layer hidden: the chapter card already names
 * the place, and the smaller 640x360 cards the arcs started with went soft next to the rest of the set.
 *
 * Usage: node scripts/capture_republica_arc.mjs [--mission=ID] [--only=ID]
 */
const only = cliArg('only', '');
const onlyMission = cliArg('mission', '');

const SHOTS = [
  {
    mission: 'm_tarapaca',
    dir: 'tarapaca',
    id: 'quebrada',
    at: [96, 168],
    height: 34,
    time: 0.55,
  },
  {
    mission: 'm_tarapaca',
    dir: 'tarapaca',
    id: 'alturas',
    at: [160, 120],
    height: 42,
    time: 0.5,
  },
  // La quebrada, Act III: the rations piled on the quebrada floor in the midday pause (`rancho_obras`), the
  // village behind.
  {
    mission: 'm_tarapaca',
    dir: 'tarapaca',
    id: 'rancho',
    phase: 'rancho_obras',
    cinematic: { center: [100, 140], eye: [18, 12, -16], look: [0, 2, 0], fov: 50, time: 0.5 },
  },
  // Act IV: the retreat's loads made up on the road to the sierra (`convoy_obras`), at dusk.
  {
    mission: 'm_tarapaca',
    dir: 'tarapaca',
    id: 'convoy',
    phase: 'convoy_obras',
    cinematic: { center: [132, 92], eye: [-16, 14, 24], look: [0, 2, 0], fov: 50, time: 0.3 },
  },
  {
    mission: 'm_tarapaca',
    dir: 'tarapaca',
    id: 'epilogo',
    cinematic: { center: [96, 168], eye: [26, 18, -34], look: [0, 3, 0], fov: 50, time: 0.24 },
  },
  // Los reductos, Act I: the truce, the village and the redoubt line beyond it (`linea`).
  {
    mission: 'm_miraflores',
    dir: 'miraflores',
    id: 'linea',
    phase: 'linea',
    cinematic: { center: [112, 194], eye: [6, 24, -44], look: [0, 2, 0], fov: 50, time: 0.45 },
  },
  // Act II: the fascine trench going up between redoubts 1 and 2, in Cáceres' sector (`trinchera_obras`).
  {
    mission: 'm_miraflores',
    dir: 'miraflores',
    id: 'trinchera',
    phase: 'trinchera_obras',
    cinematic: { center: [92, 192], eye: [-18, 12, -20], look: [0, 2, 0], fov: 50, time: 0.5 },
  },
  {
    mission: 'm_miraflores',
    dir: 'miraflores',
    id: 'reductos',
    at: [112, 190],
    height: 40,
    time: 0.55,
  },
  {
    mission: 'm_miraflores',
    dir: 'miraflores',
    id: 'retirada',
    // Act IV: the field ambulance being set up on the road to Lima as the line gives way (`ambulancia_obras`).
    phase: 'ambulancia_obras',
    cinematic: { center: [110, 160], eye: [18, 12, 24], look: [0, 2, 0], fov: 50, time: 0.32 },
  },
  {
    mission: 'm_miraflores',
    dir: 'miraflores',
    id: 'epilogo',
    cinematic: { center: [90, 150], eye: [28, 18, -34], look: [0, 3, 0], fov: 50, time: 0.26 },
  },
  {
    mission: 'm_brena',
    dir: 'brena',
    id: 'mantaro',
    at: [90, 160],
    height: 48,
    time: 0.55,
  },
  // La Breña, Act II: the comuneros stacking the galgas on the slope above the pass (`galgas_obras`).
  {
    mission: 'm_brena',
    dir: 'brena',
    id: 'galgas',
    phase: 'galgas_obras',
    cinematic: { center: [158, 152], eye: [-12, 10, 16], look: [0, 1, 0], fov: 50, time: 0.5 },
  },
  {
    mission: 'm_brena',
    dir: 'brena',
    id: 'huamachuco',
    at: [180, 95],
    height: 44,
    time: 0.45,
  },
  // Act IV: the communities' depot south of Concepción, loads being made up for the montoneras (`acopio_obras`).
  {
    mission: 'm_brena',
    dir: 'brena',
    id: 'acopio',
    phase: 'acopio_obras',
    cinematic: { center: [164, 120], eye: [-16, 11, 18], look: [0, 1, 0], fov: 50, time: 0.36 },
  },
  {
    mission: 'm_brena',
    dir: 'brena',
    id: 'epilogo',
    cinematic: { center: [120, 150], eye: [-34, 20, 38], look: [0, 3, 0], fov: 50, time: 0.26 },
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
        if (shot.mission === 'm_miraflores') {
          // The overhead card stages them 20 m apart, so the three read as one line inside its frame; the
          // phased act cards use the mission's own nodes, which leave the trench between redoubts 1 and 2 clear.
          const xs = shot.phase ? [72, 112, 152] : [92, 112, 132];
          for (const x of xs) g.spawnScriptedBuilding('fortress', 0, x, 190);
        }
        g.trees.kitLod0Radius = 60;
        g.sky.setTimeOfDay(shot.time ?? 0.5);
        let t = 1;
        for (let i = 0; i < 30; i++) {
          g.update(0.05, t);
          t += 0.05;
        }
        if (shot.phase) {
          // The four-act missions' cards open on a site phase: capture the works the act raises.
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
