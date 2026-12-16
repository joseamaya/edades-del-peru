#!/usr/bin/env node
/**
 * Offline cinematic capture for the per-mission trailers (`scripts/mission-trailers.json`).
 *
 * Same technique as the 60 s trailer: the loop is stopped, `performance.now` is virtual, and every output
 * frame advances the simulation a fixed step, places the camera and renders once. Each mission is filmed
 * from its own plan; a shot may reuse a staged block of `trailer_stages.mjs` by `preset` and override it.
 *
 * Usage:
 *   node scripts/mission_trailer.mjs --mission=m1_caral --format=16x9 [--gpu] [--preview=3]
 *   node scripts/mission_trailer.mjs --mission=m1_caral,m2_chavin --only=apertura,cierre
 * Frames go to review/mission-trailers-<format>/<mission>/<shot>/00000.jpg (30 fps).
 */
import fs from 'fs';
import path from 'path';
import { cliArg, launchChromium, reviewDir, waitForHighlandKits, withViteServer } from './lib.mjs';
import { formatTarget, loadPlan } from './mission_trailers_plan.mjs';
import { presetShot } from './trailer_stages.mjs';
import { armCameraCheck, filmShot, stageShot } from './trailer_capture_lib.mjs';

const PLAN = loadPlan(cliArg('plan', '') || undefined);
const format = cliArg('format', '16x9');
const { vertical, width, height } = formatTarget(format);
const missions = cliArg('mission', '').split(',').filter(Boolean);
const only = cliArg('only', '').split(',').filter(Boolean);
// `--preview=4` films only that many frames per shot (staging checks).
const preview = Number(cliArg('preview', '0'));
const dir = path.resolve(cliArg('dir', path.join(reviewDir(), `mission-trailers-${format}`)));
// `--cine=0` lets a software renderer take the safe profile (the cinematic set can render black on it).
const cine = cliArg('cine', '1');

const started = Date.now();
let written = 0;
/** Camera collisions found while filming (lens inside a mesh, under the ground, or behind a wall). */
const warnings = [];

/** A plan shot resolved against the staging table: the name is the frame folder, `frames` the output count. */
function resolveShot(mission, shot) {
  const staged = shot.preset ? presetShot(shot.preset, shot) : shot;
  return { ...staged, name: shot.name, mission, frames: preview || Math.round((shot.seconds + 0.4) * PLAN.fps) };
}

/**
 * `setup: { fishing: n, canal: true, drought: true, settle: seconds }` — player workers fish the n nearest
 * grounds, the canal gate opens, the drought event starts, then the simulation runs `settle` seconds.
 */
async function applySetup(page, setup) {
  await page.evaluate((setup) => {
    const g = window.game;
    const order = (u, o) => g.executeCommand({ kind: 'order', unitIds: [u.id], order: o, clear: true }, false);
    if (setup.fishing) {
      const grounds = [...g.resourceNodes.values()].filter((n) => n.kind === 'fishing');
      const workers = [...g.units.values()].filter((u) => u.owner === 0 && u.kind === 'worker' && !u.dead);
      workers.forEach((u) => {
        const near = grounds
          .map((n) => [n, Math.hypot(n.pos.x - u.pos.x, n.pos.z - u.pos.z)])
          .sort((a, b) => a[1] - b[1])
          .slice(0, setup.fishing);
        if (near.length) order(u, { kind: 'gather', entityId: near[u.id % near.length][0].id });
      });
    }
    if (setup.canal && !g.canalOpen) g.toggleCanal();
    if (setup.drought) g.startEnvironmentalEvent('drought', true);
    if (setup.settle) window.__step(Math.round(setup.settle * 60));
  }, setup);
}

async function main() {
  fs.mkdirSync(dir, { recursive: true });
  const { base, close } = await withViteServer();
  const browser = await launchChromium();
  try {
    for (const [mission, plan] of Object.entries(PLAN.missions)) {
      if (missions.length && !missions.includes(mission)) continue;
      for (const raw of plan.shots) {
        if (only.length && !only.includes(raw.name)) continue;
        const shot = resolveShot(mission, raw);
        const context = await browser.newContext({ viewport: { width, height } });
        const page = await context.newPage();
        page.on('pageerror', (e) => console.error(`[mission] ${mission}/${shot.name} PAGEERROR`, e.message));
        await page.goto(`${base}/?mission=${mission}&seed=777&fog=0&cine=${cine}&intro=0&noloop=1`, {
          waitUntil: 'networkidle',
        });
        await page.waitForFunction(() => window.game?.mission !== undefined, null, { timeout: 90_000 });
        const briefing = page.locator('.ed-briefing');
        await briefing.waitFor({ state: 'visible', timeout: 90_000 });
        await briefing.getByRole('button', { name: /COMENZAR MISIÓN/ }).click();
        await briefing.waitFor({ state: 'detached', timeout: 15_000 });
        await page.waitForFunction(() => window.game.mission.started === true, null, { timeout: 30_000 });
        // Tambotoco's highland tree kits load a beat after the match starts.
        if (plan.highlandKits) await waitForHighlandKits(page);
        await stageShot(page, shot, { vertical });
        // Cinematic shots: no x-ray silhouettes (#777) of units behind trees or buildings; they read as ghosts.
        if (!shot.hud) {
          await page.evaluate(() => {
            const r = window.game.runtime;
            r.updateSilhouettes = function () {
              for (const s of this.silhouettes.values()) s.dispose();
              this.silhouettes.clear();
            };
          });
        }
        // `setup`: staging the shared lib does not cover (episode beats): fishing, the canal gate, the drought.
        if (shot.setup) await applySetup(page, shot.setup);
        await armCameraCheck(page);
        written += await filmShot(page, shot, path.join(dir, mission), warnings);
        await context.close();
      }
    }
  } finally {
    await browser.close();
    await close();
  }
  console.log(`[mission] ${dir}: ${written} frames in ${((Date.now() - started) / 1000).toFixed(0)}s`);
  if (warnings.length) {
    console.warn(`\n[mission] ⚠ ${warnings.length} problema(s) de cámara:`);
    for (const w of warnings) console.warn(`  - ${w}`);
    console.warn('[mission] Reencuadra esas tomas con la cámara de director (?director=1, ver video/README.md).\n');
  }
}

try {
  await main();
} catch (error) {
  console.error('[mission]', error);
  process.exitCode = 1;
}
