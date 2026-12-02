#!/usr/bin/env node
/**
 * Cut the 60 s trailer from `scripts/trailer60.json`: the Caral intro, five acts with one title card each,
 * a small lower third per shot (hero and place), the gameplay montage with one word per shot and the end
 * card. Shots marked `"grade": "night"` get a day-for-night grade (the fire stays the brightest thing).
 * Gameplay shots keep their HUD, so the letterbox opens while they play.
 *
 * Usage:
 *   python3 scripts/trailer60_music.py --out=review/trailer60_music.wav
 *   node scripts/trailer60_edit.mjs --format=16x9 [--out=review/trailer60-16x9.mp4]
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { cliArg, reviewDir } from './lib.mjs';
import {
  GOLD,
  DISPLAY,
  SANS,
  GRADE_BASE,
  run,
  text,
  mux,
  cutVideo,
  endCard,
  endOverlay,
  flash,
  letterbox,
  encodeSegments as encodeShots,
} from './trailer_edit_lib.mjs';

const PLAN = JSON.parse(
  fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'trailer60.json'), 'utf8'),
);
const FPS = PLAN.fps;
const format = cliArg('format', '16x9');
const vertical = format === '9x16';
const dir = path.resolve(cliArg('dir', path.join(reviewDir(), `trailer60-${format}`)));
const epic = path.join(reviewDir(), `trailer-epic-${format}`);
const music = path.resolve(cliArg('music', path.join(reviewDir(), 'trailer60_music.wav')));
const out = path.resolve(cliArg('out', path.join(reviewDir(), `trailer60-${format}.mp4`)));
const cover = out.replace(/\.mp4$/i, '-cover.jpg');
const ROMAN = ['I', 'II', 'III', 'IV', 'V'];

const folderOf = (name) => (name.startsWith('epic:') ? path.join(epic, name.slice(5)) : path.join(dir, name));

/** Segments in order: { folder, seconds, start, grade, kind, ... } with their start time `t`. */
const segments = [];
let t = 0;
const push = (seg) => {
  segments.push({ ...seg, t });
  t += seg.seconds;
};
push({ kind: 'intro', folder: folderOf(PLAN.intro.folder), seconds: PLAN.intro.seconds, start: PLAN.intro.start });
PLAN.acts.forEach((act, ai) =>
  act.shots.forEach((s, si) =>
    push({ kind: 'shot', act: ai, first: si === 0, folder: folderOf(s.name), seconds: s.seconds, start: 4, ...s }),
  ),
);
PLAN.montage.shots.forEach((s) =>
  push({ kind: 'montage', folder: folderOf(s.name), seconds: s.seconds, start: 4, ...s }),
);
const END = t;
push({ kind: 'end', folder: folderOf(PLAN.end.folder), seconds: PLAN.end.seconds, start: PLAN.end.start });
const TOTAL = t;

const tmp = path.join(dir, 'edit');
fs.mkdirSync(tmp, { recursive: true });

function gradeAndTitles(list) {
  const k = vertical ? 0.8 : 1;
  const titles = [];
  const bands = [];
  const flashes = [];
  const hud = [];
  for (const seg of segments) {
    const { t: s0, seconds } = seg;
    const s1 = s0 + seconds;
    if (seg.kind === 'intro') {
      titles.push(
        text('ESTRATEGIA EN TIEMPO REAL', {
          font: SANS,
          size: Math.round(32 * k),
          color: GOLD,
          y: 'h*0.38',
          from: 0.3,
          to: s1 - 0.1,
          spacing: 1,
          border: 2,
        }),
        text('5.000 AÑOS DE HISTORIA', {
          font: DISPLAY,
          // 92 px ran past both edges of the 1080 px frame.
          size: vertical ? 64 : 112,
          y: vertical ? 'h*0.44' : 'h*0.48',
          from: 0.5,
          to: s1 - 0.1,
          pop: true,
          border: 2,
        }),
      );
      bands.push([0.3, s1 - 0.1, vertical ? 0.34 : 0.3, vertical ? 0.14 : 0.24]);
    }
    if (seg.kind === 'shot') {
      if (seg.first) {
        // One card per act, over its first shot.
        titles.push(
          text(`ACTO ${ROMAN[seg.act]}`, {
            font: SANS,
            size: Math.round(30 * k),
            color: GOLD,
            y: vertical ? 'h*0.17' : 'h*0.19',
            from: s0 + 0.1,
            to: s0 + 2.1,
            spacing: 1,
            border: 2,
          }),
          text(PLAN.acts[seg.act].title, {
            font: DISPLAY,
            size: vertical ? 70 : 92,
            y: vertical ? 'h*0.21' : 'h*0.27',
            from: s0 + 0.2,
            to: s0 + 2.1,
            pop: true,
            border: 2,
          }),
        );
        bands.push([s0 + 0.1, s0 + 2.1, vertical ? 0.14 : 0.13, vertical ? 0.11 : 0.2]);
        flashes.push([s0, 0.12, 0.5]);
      }
      // A small lower third: the hero in the display face, the place under it.
      const from = s0 + 0.35;
      const to = s1 - 0.15;
      const y = vertical ? 0.8 : 0.83;
      // A band behind the lower third: the small gold line alone was lost over bright ground.
      if (seg.hero) {
        titles.push(
          text(seg.hero.toUpperCase(), { font: DISPLAY, size: vertical ? 56 : 52, y: `h*${y}`, from, to, border: 2 }),
          text(seg.place.toUpperCase(), {
            font: SANS,
            size: vertical ? 30 : 28,
            color: GOLD,
            y: `h*${y + (vertical ? 0.034 : 0.055)}`,
            from: from + 0.1,
            to,
            border: 2,
          }),
        );
        bands.push([from, to, y - 0.012, vertical ? 0.072 : 0.115]);
      } else {
        titles.push(
          text(seg.place.toUpperCase(), {
            font: SANS,
            size: 32,
            color: GOLD,
            y: `h*${y + (vertical ? 0.012 : 0.02)}`,
            from,
            to,
            border: 2,
          }),
        );
        bands.push([from, to, y + (vertical ? 0.002 : 0.006), vertical ? 0.035 : 0.06]);
      }
      if (seg.name.startsWith('caral')) hud.push([s0, s1]);
    }
    if (seg.kind === 'montage') {
      titles.push(
        text(seg.text, {
          font: DISPLAY,
          size: vertical ? 120 : 150,
          y: 'h*0.45',
          from: s0 + 0.05,
          to: s1,
          pop: true,
          border: 3,
        }),
      );
      flashes.push([s0, 0.1, 0.55]);
      hud.push([s0, s1]);
    }
    if (seg.kind === 'end') {
      titles.push(...endCard(PLAN.end, { from: s0, total: TOTAL, vertical }));
      flashes.push([s0, 0.22, 0.85]);
    }
  }
  // The letterbox (16:9) opens while a gameplay shot shows its HUD.
  const noHud = hud.map(([a, b]) => `between(t,${a},${b})`).join('+') || '0';
  const filters = [
    ...GRADE_BASE,
    ...letterbox(noHud, vertical),
    endOverlay(END, TOTAL),
    ...bands.map(
      ([from, to, y, h]) =>
        `drawbox=x=0:y=ih*${y.toFixed(3)}:w=iw:h=ih*${h}:color=black@0.32:t=fill:enable='between(t,${from},${to})'`,
    ),
    ...flashes.map(([at, d, a]) => flash(at, d, a)),
    'fade=t=in:st=0:d=0.5',
    `fade=t=out:st=${TOTAL - 0.7}:d=0.7`,
    ...titles,
  ].join(',');
  return cutVideo(list, filters, { fps: FPS, out: path.join(tmp, 'graded.mp4') });
}

const list = encodeShots(
  segments.map((seg) => ({ ...seg, slow: seg.kind === 'end' })),
  { fps: FPS, width: vertical ? 1080 : 1920, height: vertical ? 1920 : 1080, tmp },
);
mux(gradeAndTitles(list), music, out);
run(['-ss', String(END + 3), '-i', out, '-frames:v', '1', '-q:v', '2', cover]);
console.log(
  `[t60-edit] ${out} (${(fs.statSync(out).size / 1e6).toFixed(1)} MB, ${TOTAL.toFixed(1)} s) + ${path.basename(cover)}`,
);
