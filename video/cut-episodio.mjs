#!/usr/bin/env node
/**
 * Educational episode cut: one shot per guion block, subtitle cards timed by reading speed, the block's label
 * on top, music under it and the end card over the last shot. No voice: the subtitles carry the story.
 *
 *   node video/cut-episodio.mjs --mission=m1_caral --format=9x16 --frames=<dir> --out=<file.mp4>
 *
 * `--frames` is the capture directory (`<dir>/<mission>/<shot>/00000.jpg`). Every block's shot is retimed to
 * the time its cards take to read, so the capture length only sets how smooth the motion is.
 */
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { cliArg } from '../scripts/lib.mjs';
import { formatTarget } from '../scripts/mission_trailers_plan.mjs';
import { GOLD, DISPLAY, SANS, GRADE_BASE, text, run, endCard, endOverlay } from '../scripts/trailer_edit_lib.mjs';
import { ROOT, loadEpisode, subtitleCards, trailerPlan } from './lib.mjs';

const mission = cliArg('mission', '');
const EP = loadEpisode(mission);
const { vertical, width, height, format } = formatTarget(cliArg('format', '9x16'));
const FRAMES = path.resolve(cliArg('frames', ''), mission);
const out = path.resolve(cliArg('out', `${EP.slug}-${format}.mp4`));
const tmp = path.join(path.dirname(out), `.cut-${EP.slug}`);
fs.mkdirSync(tmp, { recursive: true });

const FPS = 30;
const LEAD = 0.25; // silence before each block
const TAIL = 0.35; // after each block
const CPS = Number(cliArg('cps', '13')); // reading speed, characters per second
const CARD_BASE = 0.4; // seconds to find a card and start reading
const CARD_MIN = 2.2;
const END_CARD = 5; // the end card's own reading time
const END_HOLD = 1.2;
const XFADE = 0.5;
const SKIP = 4; // warm-up frames at the head of every shot

// Chavín's highland mist washes out low cameras: lift contrast and colour on its shots.
const SHOT_GRADES = {
  mist: "curves=all='0/0 0.35/0.22 0.75/0.68 1/1',eq=saturation=1.6:gamma=0.95,colorbalance=gm=0.04:rs=0.02",
};
const shotGrade = EP.grade ? `,${SHOT_GRADES[EP.grade]}` : '';

// Layout per format: the tall cut keeps cards in the lower third, the wide one lower still with longer lines.
const L = vertical
  ? {
      line: 24,
      size: 52,
      lineGap: 70,
      subY: 0.7,
      labelSize: 50,
      labelY: 0.105,
      seriesSize: 30,
      seriesY: 0.065,
      band: [0.04, 0.11],
    }
  : {
      line: 42,
      size: 46,
      lineGap: 60,
      subY: 0.8,
      labelSize: 46,
      labelY: 0.1,
      seriesSize: 26,
      seriesY: 0.05,
      band: [0.02, 0.13],
    };

const cardSeconds = (c) => Math.max(CARD_MIN, CARD_BASE + c.join(' ').length / CPS);

// Blocks: the guion's filmed blocks, then the closing over the end card.
const BLOCKS = EP.blocks;
const NS = BLOCKS.length;
const blockCards = BLOCKS.map((b) => subtitleCards(b.text, L.line));
const lengths = [...blockCards.map((cs) => cs.reduce((n, c) => n + cardSeconds(c), 0)), END_CARD];

let t = 0;
const starts = [];
const slots = lengths.map((len) => {
  starts.push(t + LEAD);
  const slot = LEAD + len + TAIL;
  t += slot;
  return slot;
});
const END = starts[NS] - LEAD;
const TOTAL = t + END_HOLD;

// Segments: each shot retimed to its slot; the last shot also carries the end card.
const files = BLOCKS.map((b, i) => {
  const folder = path.join(FRAMES, b.shot);
  if (!fs.existsSync(folder)) throw new Error(`faltan los frames de ${mission}/${b.shot} en ${FRAMES}`);
  const available = fs.readdirSync(folder).filter((f) => f.endsWith('.jpg')).length - SKIP;
  const seconds = (i === NS - 1 ? slots[i] + slots[NS] + END_HOLD : slots[i]) + (i ? XFADE : 0);
  const frames = Math.round(seconds * FPS);
  const factor = frames / Math.max(1, available);
  const file = path.join(tmp, `${i}.mp4`);
  run([
    '-framerate',
    String(FPS),
    '-start_number',
    String(SKIP),
    '-i',
    path.join(folder, '%05d.jpg'),
    '-vf',
    `scale=${width}:${height},setpts=${factor.toFixed(4)}*PTS,fps=${FPS}${shotGrade},tpad=stop_mode=clone:stop=30`,
    '-frames:v',
    String(frames),
    '-c:v',
    'libx264',
    '-preset',
    'medium',
    '-crf',
    '15',
    '-pix_fmt',
    'yuv420p',
    file,
  ]);
  return file;
});

// Dissolves: shot k fades in over the XFADE seconds before its block starts.
let boundary = 0;
const xfades = files.slice(1).map((_, k) => {
  boundary += slots[k];
  const from = k === 0 ? '[0:v]' : `[x${k}]`;
  return `${from}[${k + 1}:v]xfade=transition=fade:duration=${XFADE}:offset=${(boundary - XFADE).toFixed(3)}[x${k + 1}]`;
});
const last = files.length > 1 ? `[x${files.length - 1}]` : '[0:v]';

const subs = [];
BLOCKS.forEach((_b, i) => {
  let at = starts[i];
  for (const c of blockCards[i]) {
    const len = cardSeconds(c);
    c.forEach((line, j) =>
      subs.push(
        text(line.toUpperCase(), {
          font: SANS,
          size: L.size,
          y: `h*${L.subY}+${Math.round((j - (c.length - 1) / 2) * L.lineGap)}`,
          from: at,
          to: at + len - 0.05,
          border: 6,
        }),
      ),
    );
    at += len;
  }
});
const labels = BLOCKS.map((b, i) =>
  text(b.label.toUpperCase(), {
    font: DISPLAY,
    size: L.labelSize,
    color: GOLD,
    y: `h*${L.labelY}`,
    from: starts[i] - LEAD + 0.05,
    to: (i === NS - 1 ? END : starts[i + 1] - LEAD) - 0.05,
    border: 4,
  }),
);
const series = text(`EPISODIO ${EP.number}`, {
  font: SANS,
  size: L.seriesSize,
  y: `h*${L.seriesY}`,
  from: 0,
  to: END - 0.05,
  border: 3,
});
const end = trailerPlan().end;

const filters = [
  ...GRADE_BASE,
  `drawbox=x=0:y=ih*${L.band[0]}:w=iw:h=ih*${L.band[1]}:color=black@0.25:t=fill:enable='lt(t,${END})'`,
  endOverlay(END, TOTAL),
  `fade=t=out:st=${(TOTAL - 0.4).toFixed(2)}:d=0.4`,
  series,
  ...labels,
  ...subs,
  ...endCard(
    { title: end.title, tagline: end.tagline, line: EP.endLine, cta: end.cta, url: end.url },
    { from: END, total: TOTAL, vertical },
  ),
].join(',');
const graded = path.join(tmp, 'graded.mp4');
const graph = [...xfades, `${last}${filters}[v]`].join(';');
run([
  ...files.flatMap((f) => ['-i', f]),
  '-filter_complex',
  graph,
  '-map',
  '[v]',
  '-c:v',
  'libx264',
  '-preset',
  'slow',
  '-crf',
  '20',
  '-pix_fmt',
  'yuv420p',
  '-r',
  String(FPS),
  '-t',
  TOTAL.toFixed(2),
  graded,
]);

// Music: the trailer cue generator, fed a plan whose shot lengths follow this cut.
const musicPlan = path.join(tmp, 'music-plan.json');
const shotSeconds = slots.slice(0, NS - 1).concat([slots[NS - 1] + slots[NS] + END_HOLD]);
fs.writeFileSync(
  musicPlan,
  JSON.stringify({
    fps: FPS,
    end: { seconds: TOTAL - END },
    missions: {
      [mission]: { number: EP.number, shots: BLOCKS.map((b, i) => ({ name: b.shot, seconds: shotSeconds[i] })) },
    },
  }),
);
const music = path.join(tmp, 'music.wav');
execFileSync(
  'python3',
  [
    path.join(ROOT, 'scripts/mission_trailer_music.py'),
    `--plan=${musicPlan}`,
    `--mission=${mission}`,
    `--out=${music}`,
  ],
  { stdio: 'inherit' },
);

fs.mkdirSync(path.dirname(out), { recursive: true });
run([
  '-i',
  music,
  '-i',
  graded,
  '-map',
  '1:v',
  '-map',
  '0:a',
  '-c:v',
  'copy',
  '-c:a',
  'aac',
  '-b:a',
  '192k',
  '-ar',
  '48000',
  '-t',
  TOTAL.toFixed(2),
  '-movflags',
  '+faststart',
  out,
]);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`[episodio] ${out} ${(fs.statSync(out).size / 1e6).toFixed(1)} MB, ${TOTAL.toFixed(1)} s`);
