#!/usr/bin/env node
/**
 * Capture, score and cut every per-mission trailer in `scripts/mission-trailers.json`.
 *
 * Usage:
 *   node scripts/mission_trailers_all.mjs --mission=m1_caral [--format=16x9|9x16] [--gpu] [--only=juego]
 *   node scripts/mission_trailers_all.mjs --format=16x9 --gpu            # all 20
 *   node scripts/mission_trailers_all.mjs --format=9x16 --skip-capture   # recut from existing frames
 *
 * Each mission goes through the same three steps: `mission_trailer.mjs` films its shots into
 * `review/mission-trailers-<format>/<mission>/`, `mission_trailer_music.py` writes the cue and
 * `mission_trailer_edit.mjs` cuts the MP4 and its cover.
 */
import { execFileSync } from 'child_process';
import path from 'path';
import { cliArg, reviewDir } from './lib.mjs';
import { loadPlan } from './mission_trailers_plan.mjs';

const PLAN = loadPlan();
const format = cliArg('format', '16x9');
const missions = cliArg('mission', '').split(',').filter(Boolean);
const shots = cliArg('only', '').split(',').filter(Boolean);
const skipCapture = process.argv.includes('--skip-capture');
const single = process.argv.includes('--one');
const gpu = process.argv.includes('--gpu') ? ['--gpu'] : [];
const preview = cliArg('preview', '');
const dir = path.join(reviewDir(), `mission-trailers-${format}`);

if (single && !missions.length) {
  throw new Error('`trailer:mission` needs --mission=<id>; use `trailer:missions` for all 20');
}

const run = (cmd, args) => execFileSync(cmd, args, { stdio: 'inherit' });
const node = process.execPath;

for (const mission of Object.keys(PLAN.missions)) {
  if (missions.length && !missions.includes(mission)) continue;
  const tag = `[trailers] ${mission} · ${format}`;
  if (!skipCapture) {
    console.log(`${tag}: capture`);
    run(node, [
      'scripts/mission_trailer.mjs',
      `--mission=${mission}`,
      `--format=${format}`,
      ...gpu,
      ...(preview ? [`--preview=${preview}`] : []),
      ...(shots.length ? [`--only=${shots.join(',')}`] : []),
    ]);
  }
  console.log(`${tag}: music`);
  run('python3', [
    'scripts/mission_trailer_music.py',
    `--mission=${mission}`,
    `--out=${path.join(dir, `${mission}-music.wav`)}`,
  ]);
  console.log(`${tag}: cut`);
  run(node, ['scripts/mission_trailer_edit.mjs', `--mission=${mission}`, `--format=${format}`]);
}
console.log(`[trailers] done: ${dir}`);
