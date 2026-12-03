#!/usr/bin/env node
/**
 * Offline capture for the 60 s trailer (`scripts/trailer60.json`): one signature moment per shot instead of
 * one template. Each shot stages its own units, light, fires and site phases, and drives its own camera.
 * Gameplay shots (`hud: true`) keep the HUD and are captured from the page, not the canvas.
 *
 * Usage: node scripts/trailer60.mjs --format=16x9|9x16 [--gpu] [--only=caral,junin] [--dir=…] [--preview=4]
 * Frames go to review/trailer60-<format>/<shot>/00000.jpg (30 fps).
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { launchChromium, withViteServer, cliArg, reviewDir } from './lib.mjs';
import { SHOTS } from './trailer_stages.mjs';
import { stageShot, filmShot } from './trailer_capture_lib.mjs';

const PLAN = JSON.parse(
  fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'trailer60.json'), 'utf8'),
);
const format = cliArg('format', '16x9');
const only = cliArg('only', '');
const vertical = format === '9x16';
const width = vertical ? 1080 : 1920;
const height = vertical ? 1920 : 1080;
const dir = path.resolve(cliArg('dir', path.join(reviewDir(), `trailer60-${format}`)));
// `--preview=4` films only that many frames per shot (staging checks).
const preview = Number(cliArg('preview', '0'));

const ORDER = [...PLAN.acts.flatMap((a) => a.shots.map((s) => s.name)), ...PLAN.montage.shots.map((s) => s.name)];
const SHOT_PLAN = Object.fromEntries(
  [...PLAN.acts.flatMap((a) => a.shots), ...PLAN.montage.shots].map((s) => [s.name, s]),
);
const SECONDS = Object.fromEntries(Object.entries(SHOT_PLAN).map(([name, s]) => [name, s.seconds]));

let written = 0;
const started = Date.now();

async function main() {
  fs.mkdirSync(dir, { recursive: true });
  const { base, close } = await withViteServer();
  const browser = await launchChromium();
  try {
    for (const name of ORDER) {
      if (only && !only.split(',').includes(name)) continue;
      const shot = { name, ...SHOTS[name], frames: preview || Math.round((SECONDS[name] + 0.4) * PLAN.fps) };
      // The plan may give a shot its own tall-format camera (the wide cut keeps the preset's).
      if (vertical && SHOT_PLAN[name].v) shot.v = SHOT_PLAN[name].v;
      const context = await browser.newContext({ viewport: { width, height } });
      const page = await context.newPage();
      page.on('pageerror', (e) => console.error(`[t60] ${name} PAGEERROR`, e.message));
      await page.goto(`${base}/?mission=${shot.mission}&seed=777&fog=0&cine=1&intro=0&noloop=1`, {
        waitUntil: 'networkidle',
      });
      await page.waitForFunction(() => window.game?.mission !== undefined, null, { timeout: 90_000 });
      await page
        .locator('.ed-primary', { hasText: 'COMENZAR' })
        .first()
        .click({ timeout: 8000 })
        .catch(() => {});
      await page.waitForTimeout(2500);
      await stageShot(page, shot, { vertical });
      written += await filmShot(page, shot, dir);
      await context.close();
    }
  } finally {
    await browser.close();
    await close();
  }
  console.log(`[t60] ${dir}: ${written} frames in ${((Date.now() - started) / 1000).toFixed(0)}s`);
}

try {
  await main();
} catch (error) {
  console.error('[t60]', error);
  process.exitCode = 1;
}
