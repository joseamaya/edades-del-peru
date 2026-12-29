#!/usr/bin/env node
/**
 * Cut a per-mission trailer from `scripts/mission-trailers.json`: the plan's shots in order, a title card over
 * the opening (mission, campaign, place), the standard end card over the closing shot, the same grade as the
 * 60 s trailer, and `--music` muxed on top. Shots marked `"grade": "night"` get the day-for-night grade.
 *
 * Usage:
 *   python3 scripts/mission_trailer_music.py --mission=m1_caral --out=review/m1_caral-music.wav
 *   node scripts/mission_trailer_edit.mjs --mission=m1_caral --format=16x9
 */
import fs from 'fs';
import path from 'path';
import { cliArg, reviewDir } from './lib.mjs';
import { formatTarget, loadPlan, missionTimeline } from './mission_trailers_plan.mjs';
import {
  GOLD,
  CREAM,
  DISPLAY,
  SANS,
  GRADE_BASE,
  run,
  text,
  fitText,
  mux,
  cutVideo,
  endCard,
  endOverlay,
  flash,
  letterbox,
  encodeSegments,
} from './trailer_edit_lib.mjs';

const planPath = cliArg('plan', '') || 'scripts/mission-trailers.json';
const PLAN = loadPlan(planPath);
const mission = cliArg('mission', 'm1_caral');
const plan = PLAN.missions[mission];
if (!plan) throw new Error(`mission ${mission} is not in ${planPath}`);
const FPS = PLAN.fps;
const format = cliArg('format', '16x9');
const { vertical, width, height } = formatTarget(format);
const dir = path.resolve(cliArg('dir', path.join(reviewDir(), `mission-trailers-${format}`)));
const music = path.resolve(cliArg('music', path.join(dir, `${mission}-music.wav`)));
const out = path.resolve(cliArg('out', path.join(dir, `${mission}.mp4`)));
const cover = out.replace(/\.mp4$/i, '-cover.jpg');
// `--only=a,b` cuts just those shots; `--plain` drops the title/end cards (a story clip) and
// `--silent` skips the music mux.
const only = cliArg('only', '').split(',').filter(Boolean);
const chosen = only.length ? { ...plan, shots: plan.shots.filter((shot) => only.includes(shot.name)) } : plan;
if (!chosen.shots.length) throw new Error(`no shots of ${mission} match --only=${only.join(',')}`);
const plain = cliArg('plain', '0') === '1' || PLAN.plain === true;
const silent = cliArg('silent', '0') === '1';

const timeline = missionTimeline(PLAN, chosen);
const { total: TOTAL, end: END } = timeline;
/** Segments in order, with the frame folder and the per-shot grade/HUD flags the cut needs. */
const segments = timeline.shots.map((shot) => ({
  ...shot,
  folder: path.join(dir, mission, shot.name),
  // The capture films `seconds + 0.4` so every shot has slack before its cut.
  start: 4,
}));
const tmp = path.join(dir, mission, 'edit');
fs.mkdirSync(tmp, { recursive: true });

/**
 * The opening title card: campaign, mission number, name and place over the first shot. The name and
 * the place are fitted to the frame (split at the colon, then shrunk), so a long title such as Chavín's
 * keeps every word on screen.
 */
/** The shot under the title card: `titleShot` names it (a trailer may open on a wordless hook), else the first. */
const titleSeg = segments.find((seg) => seg.name === plan.titleShot) ?? segments[0];

function titleCard(vertical) {
  const k = vertical ? 0.8 : 1;
  const at = titleSeg.t;
  const end = at + Math.min(titleSeg.seconds - 0.1, 3.6);
  const number = String(plan.number).padStart(2, '0');
  const max = width * 0.86;
  // A hook (the Reel's question) takes the big line; the mission title follows it in gold.
  if (plan.hook) {
    const hook = fitText(plan.hook.toUpperCase(), { width: max, size: vertical ? 62 : 78, ratio: 0.58 });
    const hookY = vertical ? 'h*0.26' : 'h*0.3';
    const push = Math.round(hook.lines.length * hook.size * 1.18);
    return [
      text(`MISIÓN ${number} · ${plan.act}`, {
        font: SANS,
        size: Math.round(30 * k),
        color: GOLD,
        y: vertical ? 'h*0.2' : 'h*0.22',
        from: at + 0.35,
        to: end,
        spacing: 1,
        border: 2,
      }),
      ...hook.lines.map((line, i) =>
        text(line, {
          font: DISPLAY,
          size: Math.round(hook.size),
          y: `${hookY}+${i}*${Math.round(hook.size * 1.18)}`,
          from: at + 0.45,
          to: end,
          pop: true,
          border: 4,
        }),
      ),
      text(plan.title.toUpperCase(), {
        font: SANS,
        size: Math.round(32 * k),
        color: GOLD,
        y: `${vertical ? 'h*0.3' : 'h*0.36'}+${push}`,
        from: at + 0.75,
        to: end,
        border: 3,
      }),
    ];
  }
  const title = fitText(plan.title.toUpperCase(), { width: max, size: vertical ? 74 : 100, ratio: 0.58 });
  const place = fitText(plan.place.toUpperCase(), { width: max, size: Math.round(26 * k), ratio: 0.65 });
  const titleY = vertical ? 'h*0.245' : 'h*0.33';
  const placeY = vertical ? 'h*0.29' : 'h*0.43';
  const push = Math.round((title.lines.length - 1) * title.size * 1.15);
  return [
    text(`MISIÓN ${number} · ${plan.act}`, {
      font: SANS,
      size: Math.round(30 * k),
      color: GOLD,
      y: vertical ? 'h*0.2' : 'h*0.24',
      from: at + 0.35,
      to: end,
      spacing: 1,
      border: 2,
    }),
    ...title.lines.map((line, i) =>
      text(line, {
        font: DISPLAY,
        size: Math.round(title.size),
        y: `${titleY}+${i}*${Math.round(title.size * 1.15)}`,
        from: at + 0.45,
        to: end,
        pop: true,
        border: 4,
      }),
    ),
    ...place.lines.map((line, i) =>
      text(line, {
        font: SANS,
        size: Math.round(place.size),
        color: GOLD,
        y: `${placeY}+${push}+${i}*${Math.round(place.size * 1.3)}`,
        from: at + 0.7,
        to: end,
        border: 2,
      }),
    ),
  ];
}

/** Split a line into as many lines as it needs at a fixed size: the type never shrinks. */
function wrapAt(str, size, maxWidth, ratio = 0.62) {
  const max = Math.max(8, Math.floor(maxWidth / (size * ratio)));
  const lines = [];
  let line = '';
  for (const word of str.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (next.length > max && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** `wrapAt` with the words shared out: no line of a punch is left with a single word. */
function wrapEven(str, size, maxWidth, ratio) {
  const lines = wrapAt(str, size, maxWidth, ratio);
  for (let width = maxWidth * 0.95; width > maxWidth * 0.4; width *= 0.95) {
    const tighter = wrapAt(str, size, width, ratio);
    if (tighter.length > lines.length) break;
    lines.splice(0, lines.length, ...tighter);
  }
  return lines;
}

/**
 * A showcase shot names its goal (`caption`) and the act it belongs to. The first shot of an act carries
 * the act card; every captioned shot gets its line at the foot of the frame.
 */
function captions(vertical) {
  const out = [];
  segments.forEach((seg, i) => {
    if (!seg.caption && !seg.subtitle && !seg.texts?.length && !seg.chapter) return;
    const from = seg.t + 0.12;
    const to = seg.t + seg.seconds - 0.08;
    // Chapter marker ("3/6 · EL AGUA") at the top while its block plays.
    if (seg.chapter) {
      out.push(
        text(seg.chapter.toUpperCase(), {
          font: SANS,
          size: vertical ? 26 : 28,
          color: GOLD,
          y: vertical ? 'h*0.16' : 'h*0.14',
          from,
          to,
          spacing: 1,
          border: 2,
        }),
      );
    }
    // Free lines of a story clip (title, one didactic line, source): one fixed size for every line,
    // wrapped by words when it needs more than one, with room between the lines.
    for (const entry of seg.texts ?? []) {
      const size = entry.size ?? 40;
      const wrap = entry.pop ? wrapEven : wrapAt;
      const lines = wrap(entry.str, size, width * 0.9, entry.font === 'display' ? 0.58 : 0.62);
      lines.forEach((line, n) =>
        out.push(
          text(line, {
            font: entry.font === 'display' ? DISPLAY : SANS,
            size,
            color: entry.color === 'gold' ? GOLD : entry.color === 'soft' ? '0xB9AF97' : CREAM,
            y: `${entry.y ?? 'h*0.7'}+${n}*${Math.round(size * 1.6)}`,
            from: from + (entry.delay ?? 0),
            // `until` closes a line before the shot ends, so a story can tell one sentence at a time.
            to: entry.until !== undefined ? seg.t + entry.until : to,
            band: entry.band ?? false,
            // A trailer's punch line pops in with a stroke so it reads over fire and sky.
            pop: entry.pop ?? false,
            border: entry.pop ? 4 : 0,
          }),
        ),
      );
    }
    // A subtitle tells the story over the picture: one fixed size, wrapped by words, on a band so it
    // reads on any ground, and stacked upward with room between the lines.
    if (seg.subtitle) {
      const size = vertical ? 46 : 48;
      const lines = wrapAt(seg.subtitle, size, width * 0.9);
      const base = vertical ? 'h*0.86' : 'h*0.88';
      lines.forEach((line, n) =>
        out.push(
          text(line, {
            font: SANS,
            size,
            color: CREAM,
            y: `${base}-${(lines.length - 1 - n) * Math.round(size * 1.6)}`,
            from: from + 0.1,
            to,
            band: true,
          }),
        ),
      );
    }
    if (!seg.caption) return;
    if (seg.act && seg.act !== segments[i - 1]?.act) {
      out.push(
        text(seg.act.toUpperCase(), {
          font: DISPLAY,
          size: vertical ? 44 : 52,
          color: GOLD,
          y: vertical ? 'h*0.34' : 'h*0.32',
          from,
          to: Math.min(to, from + 2.4),
          pop: true,
          border: 3,
        }),
      );
    }
    out.push(
      text(seg.caption.toUpperCase(), {
        font: SANS,
        size: vertical ? 26 : 28,
        color: CREAM,
        y: vertical ? 'h*0.84' : 'h*0.87',
        from,
        to,
        border: 2,
      }),
    );
  });
  return out;
}

function gradeAndTitles(list) {
  const noHud = segments
    .filter((seg) => seg.hud)
    .map((seg) => `between(t,${seg.t},${seg.t + seg.seconds})`)
    .join('+');
  const filters = [
    ...GRADE_BASE,
    ...letterbox(noHud, vertical),
    ...(plain ? [] : [endOverlay(END, TOTAL), flash(END, 0.18, 0.85)]),
    'fade=t=in:st=0:d=0.4',
    `fade=t=out:st=${TOTAL - 0.5}:d=0.5`,
    ...(plain ? [] : titleCard(vertical)),
    ...captions(vertical),
    ...(plain
      ? []
      : endCard(
          { ...PLAN.end, ...(plan.endLine ? { line: plan.endLine } : {}) },
          { from: END, total: TOTAL, vertical, width, sources: plan.sources ?? [] },
        )),
  ].join(',');
  return cutVideo(list, filters, { fps: FPS, out: path.join(tmp, 'graded.mp4') });
}

if (!silent && !fs.existsSync(music)) throw new Error(`missing music ${music} (run scripts/mission_trailer_music.py)`);
const list = encodeSegments(segments, { fps: FPS, width, height, tmp });
const graded = gradeAndTitles(list);
if (silent) run(['-i', graded, '-c', 'copy', out]);
else mux(graded, music, out);
// The cover is the mission, not the brand card: a frame under its title card.
run(['-ss', String(titleSeg.t + titleSeg.seconds * 0.45), '-i', out, '-frames:v', '1', '-q:v', '2', cover]);
console.log(
  `[mission-edit] ${out} (${(fs.statSync(out).size / 1e6).toFixed(1)} MB, ${TOTAL.toFixed(1)} s) + ${path.basename(cover)}`,
);
