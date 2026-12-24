import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { launchChromium, withViteServer, cliArg, reviewDir } from './lib.mjs';

/**
 * Capture the gameplay GIF of the README and itch.io: Caral's pyramid going up, then the Chanca assault on Cusco,
 * both with the game's own camera and HUD. The clock is driven by hand, so a slow renderer only takes longer.
 *
 * Both scenes are staged: Caral's works jump between their real phases and get extra workers, and Yahuar Pampa's
 * authored waves are fired at once with the defenders sent to meet them.
 *
 * Usage: `yarn gif [--gpu] [--only=caral] [--fps=10] [--width=720] [--colors=96] [--out=docs/media/gameplay.gif]`.
 */
const out = path.resolve(cliArg('out', 'docs/media/gameplay.gif'));
const fps = Number(cliArg('fps', '10'));
const width = Number(cliArg('width', '720'));
const colors = Number(cliArg('colors', '96'));
const only = cliArg('only', '');
const frameDir = path.join(reviewDir(), 'gif_frames');

/** `at` is the camera's target and height, still so the GIF stays small; `site` reads it from the mission's site. */
const SCENES = [
  {
    name: 'caral',
    mission: 'm1_caral',
    seconds: 5,
    warmup: 2,
    site: true,
    at: [-2, -8, 66],
    phases: [
      [0, 'foundation'],
      [0.25, 'fill'],
      [0.5, 'finished'],
      [0.75, 'in_use'],
    ],
    workers: 28,
  },
  {
    name: 'yahuar',
    mission: 'm5_yahuar_pampa',
    seconds: 6,
    warmup: 20,
    at: [167, 171, 25],
    waves: ['t_asalto', 't_oeste'],
    meet: [172, 176],
  },
];

async function capture(browser, base, scene) {
  const page = await browser.newPage({ viewport: { width: 1120, height: 630 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${base}/?mission=${scene.mission}&seed=777&fog=0&cine=1&intro=0&noloop=1&goals=0`, {
    waitUntil: 'networkidle',
  });
  await page.waitForFunction(() => window.game?.mission !== undefined, null, { timeout: 90_000 });
  await page
    .locator('.ed-primary', { hasText: 'COMENZAR' })
    .first()
    .click({ timeout: 8000 })
    .catch(() => {});
  // The site's models and crews load after the match exists.
  await page.waitForTimeout(4000);
  // The panels describe the mission's first act, not the staged moment.
  await page.addStyleTag({
    content:
      '#ed-dialogue,#ed-objectives,#ed-obj-tracker,#ed-toasts,#ed-alerts,#ed-tutorial,.obj-list,.ed-mission-card{display:none!important}',
  });
  await page.evaluate((scene) => {
    const g = window.game;
    g.loop.stop();
    g.qualityGovernor.update = () => {};
    g.qualityGovernor.setUserQuality('high');
    g.isCinematicActive = () => false;
    g.hud.showToast = () => {};
    g.missionRings = null;
    g.scene.getObjectByName('mission-rings')?.removeFromParent();
    if (g.getPaused()) g.togglePause();
    const site = scene.site ? g.resolveMissionPoint({ ref: 'site', dx: 0, dz: 0 }) : { x: 0, z: 0 };
    const order = (units, kind, x, z) =>
      g.executeCommand(
        { kind: 'order', unitIds: units.map((u) => u.id), order: { kind, target: { x, z } }, clear: true },
        false,
      );
    if (scene.phases) g.setSitePhase(scene.phases[0][1]);
    const crew = [];
    for (let i = 0; i < (scene.workers ?? 0); i++) {
      // Uneven steps, so they do not walk as a drilled grid.
      const x = site.x - 26 + (i % 7) * 8 + ((i * 5) % 7) - 3;
      crew.push(g.spawnScriptedUnit('worker', 0, x, site.z + 14 + Math.floor(i / 7) * 5 + ((i * 3) % 5)));
    }
    for (const u of crew.filter(Boolean)) order([u], 'move', u.pos.x * 0.6 + site.x * 0.4, u.pos.z - 26);
    for (const id of scene.waves ?? []) {
      if (!g.mission.runTrigger(id)) throw new Error(`trigger '${id}' does not exist in ${scene.mission}`);
    }
    if (scene.meet) {
      const men = [...g.units.values()].filter((u) => u.owner === 0 && !u.dead && u.kind !== 'worker');
      order(men, 'attack_move', ...scene.meet);
    }
    let t = 1;
    window.__step = (seconds) => {
      const steps = Math.round(seconds * 60);
      for (let i = 0; i < steps; i++) g.update(1 / 60, (t += 1 / 60));
    };
    window.__frame = (k) => {
      const phase = scene.phases?.findLast(([from]) => from <= k)?.[1];
      if (phase && phase !== window.__phase) g.setSitePhase((window.__phase = phase));
      const [x, z, height] = scene.at;
      g.camera.moveTo(site.x + x, site.z + z, true);
      g.camera.setHeight(height);
      for (let i = 0; i < 60; i++) g.camera.update(1 / 30, t);
      const lens = g.camera.camera;
      lens.updateMatrixWorld();
      g.terrain.updateLod(lens.position, true);
      g.trees.update(0, g.camera.getTarget());
      g.runtime.frameShadows();
      g.runtime.render();
    };
    window.__step(scene.warmup);
    // The first renders at a new place still blend the previous exposure and ground detail.
    for (let i = 0; i < 20; i++) {
      window.__step(1 / 60);
      window.__frame(0);
    }
  }, scene);

  const frames = scene.seconds * fps;
  const dir = path.join(frameDir, scene.name);
  fs.mkdirSync(dir, { recursive: true });
  for (let i = 0; i < frames; i++) {
    await page.evaluate(([dt, k]) => (window.__step(dt), window.__frame(k)), [1 / fps, i / (frames - 1)]);
    await page.screenshot({ path: path.join(dir, `${String(i).padStart(3, '0')}.png`) });
  }
  await page.close();
  if (errors.length) throw new Error(`${scene.name}: ${errors.slice(0, 2).join(' | ')}`);
  console.log(`[gif] ${scene.name}: ${frames} frames`);
}

const scenes = SCENES.filter((s) => !only || only.split(',').includes(s.name));
fs.rmSync(frameDir, { recursive: true, force: true });
const { base, close } = await withViteServer();
const browser = await launchChromium();
try {
  await Promise.all(scenes.map((scene) => capture(browser, base, scene)));
} finally {
  await browser.close();
  await close();
}
const inputs = scenes.flatMap((s) => ['-framerate', String(fps), '-i', path.join(frameDir, s.name, '%03d.png')]);
const streams = scenes.map((_, i) => `[${i}:v]`).join('');
const filter =
  `${streams}concat=n=${scenes.length}:v=1,scale=${width}:-1:flags=lanczos,split[a][b];` +
  `[a]palettegen=max_colors=${colors}[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`;
fs.mkdirSync(path.dirname(out), { recursive: true });
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...inputs, '-filter_complex', filter, '-loop', '0', out], {
  stdio: 'inherit',
});
console.log(`[gif] ${out} (${(fs.statSync(out).size / 1024 / 1024).toFixed(1)} MB)`);
