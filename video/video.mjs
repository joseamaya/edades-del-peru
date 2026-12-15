#!/usr/bin/env node
/**
 * One command for every video made from the game: per-mission trailers and educational episodes.
 *
 *   yarn video trailer  --mission=m1_caral [--format=16x9|9x16|all] [--gpu]
 *   yarn video episodio --mission=m1_caral [--format=...] [--gpu]
 *   yarn video todo     --mission=all --gpu          # both kinds, both formats, every mission
 *   yarn video lista                                 # episodes, their blocks and the shots still pending
 *
 * Flags: `--preview=N` films N frames per shot and stops before the cut (staging check; frames are kept),
 * `--only=b3,b5` films only those shots (with --preview), `--keep-frames` keeps the frames after a cut,
 * `--skip-capture` cuts from frames kept earlier.
 *
 * Output: `video/out/trailers/<format>/<mission>.mp4` and `video/out/episodios/<format>/episodio-NN-slug.mp4`.
 * Frames go to `video/out/.frames/` and are deleted once the MP4 is cut, so the folder holds finished videos.
 */
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { cliArg } from '../scripts/lib.mjs';
import {
  ROOT,
  OUT,
  TRAILERS_PATH,
  loadEpisode,
  paths,
  selectFormats,
  selectMissions,
  sellingTrailer,
  writeCapturePlan,
} from './lib.mjs';

const command = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'ayuda';
const gpu = process.argv.includes('--gpu') ? ['--gpu'] : [];
const preview = cliArg('preview', '');
const only = cliArg('only', '');
const keepFrames = process.argv.includes('--keep-frames') || !!preview;
const skipCapture = process.argv.includes('--skip-capture');

const node = process.execPath;
const run = (cmd, args) => execFileSync(cmd, args, { stdio: 'inherit', cwd: ROOT });
const rel = (p) => path.relative(ROOT, p);

function capture(planArgs, mission, format, dir) {
  if (skipCapture) return;
  run(node, [
    'scripts/mission_trailer.mjs',
    ...planArgs,
    `--mission=${mission}`,
    `--format=${format}`,
    `--dir=${dir}`,
    ...gpu,
    ...(preview ? [`--preview=${preview}`] : []),
    ...(only ? [`--only=${only}`] : []),
  ]);
}

function dropFrames(dir, mission) {
  if (!keepFrames) fs.rmSync(path.join(dir, mission), { recursive: true, force: true });
}

function trailer(mission, format) {
  const dir = paths.frames('trailers', format);
  const out = paths.trailer(format, mission);
  // The selling trailer (`video/trailers.json`) where the mission has one; the short legacy cut otherwise.
  const planArgs = sellingTrailer(mission) ? [`--plan=${TRAILERS_PATH}`] : [];
  console.log(
    `\n[video] trailer ${mission} · ${format}${planArgs.length ? '' : ' (corto, sin plan en video/trailers.json)'}`,
  );
  capture(planArgs, mission, format, dir);
  if (preview) return console.log(`[video] vista previa en ${rel(path.join(dir, mission))}`);
  const music = path.join(dir, `${mission}-music.wav`);
  run('python3', ['scripts/mission_trailer_music.py', ...planArgs, `--mission=${mission}`, `--out=${music}`]);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  run(node, [
    'scripts/mission_trailer_edit.mjs',
    ...planArgs,
    `--mission=${mission}`,
    `--format=${format}`,
    `--dir=${dir}`,
    `--music=${music}`,
    `--out=${out}`,
  ]);
  fs.rmSync(music, { force: true });
  dropFrames(dir, mission);
  console.log(`[video] → ${rel(out)}`);
}

function episode(mission, format) {
  const ep = loadEpisode(mission);
  const dir = paths.frames('episodios', format);
  const out = paths.episode(format, ep.slug);
  console.log(`\n[video] episodio ${ep.number} ${mission} · ${format}`);
  const plan = writeCapturePlan(ep, path.join(dir, `${mission}.plan.json`));
  capture([`--plan=${plan}`], mission, format, dir);
  if (preview) return console.log(`[video] vista previa en ${rel(path.join(dir, mission))}`);
  run(node, [
    'video/cut-episodio.mjs',
    `--mission=${mission}`,
    `--format=${format}`,
    `--frames=${dir}`,
    `--out=${out}`,
  ]);
  fs.rmSync(plan, { force: true });
  dropFrames(dir, mission);
  console.log(`[video] → ${rel(out)}`);
}

function list() {
  let pending = 0;
  for (const mission of selectMissions(cliArg('mission', 'all'), { required: false })) {
    const ep = loadEpisode(mission);
    console.log(`\n${String(ep.number).padStart(2)} · ${ep.title}  (${mission}, ${ep.guion})`);
    ep.blocks.forEach((b) => {
      const flag = b.pendiente ? '  PENDIENTE' : '';
      pending += b.pendiente ? 1 : 0;
      console.log(`   ${b.shot}  ${b.label.padEnd(24)} ← ${b.use ?? 'propia'}${flag}`);
      if (b.pendiente) console.log(`        se debe ver: ${b.seen}`);
    });
  }
  console.log(`\n${pending} tomas pendientes de escenificar (usan una toma prestada mientras tanto).`);
}

const HELP = `uso: yarn video <trailer|episodio|todo|lista> --mission=<id[,id]|all> [--format=16x9|9x16|all] [--gpu]
     [--preview=N] [--only=b1,b2] [--keep-frames] [--skip-capture]
salida: ${rel(OUT)}/`;

try {
  if (command === 'lista') list();
  else if (['trailer', 'episodio', 'todo'].includes(command)) {
    const missions = selectMissions(cliArg('mission', ''));
    const formats = selectFormats(cliArg('format', 'all'));
    for (const mission of missions) {
      for (const format of formats) {
        if (command !== 'episodio') trailer(mission, format);
        if (command !== 'trailer') episode(mission, format);
      }
    }
  } else console.log(HELP);
} catch (error) {
  console.error(`[video] ${error.message}`);
  process.exitCode = 1;
}
