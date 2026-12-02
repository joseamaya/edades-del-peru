/**
 * Shared ffmpeg helpers for the offline trailers: type, colours, day-for-night grade, per-shot segment encoding
 * and the final mux. The 60 s trailer (`trailer60_edit.mjs`) and the per-mission trailers
 * (`mission_trailer_edit.mjs`) both cut from frame folders with the same rules.
 */
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';

export const GOLD = '0xE8C36A';
export const CREAM = '0xF6EAC8';
export const DISPLAY = '/usr/share/fonts/truetype/noto/NotoSerifDisplay-Bold.ttf';
export const GEORGIA = '/usr/share/fonts/truetype/msttcorefonts/Georgia_Bold.ttf';
export const SANS = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf';

/** The house grade every trailer shares: contrast, split-tone, vignette and a light sharpen. */
export const GRADE_BASE = [
  'eq=contrast=1.12:saturation=1.2:gamma=1.05',
  'colorbalance=rs=0.03:bs=-0.04:rh=0.04:bh=-0.05',
  'vignette=PI/5',
  'unsharp=5:5:0.6:5:5:0.0',
];

export const GRADES = {
  // Day for night: darker and cooler mids and shadows; highlights (the fire) keep their colour.
  night:
    'eq=brightness=-0.04:contrast=1.08:saturation=0.8:gamma=0.88,colorbalance=rs=-0.07:gs=-0.02:bs=0.09:rm=-0.04:gm=-0.01:bm=0.06',
};

export function run(args) {
  execFileSync('ffmpeg', ['-y', '-v', 'error', ...args], { stdio: 'inherit' });
}

const esc = (s) => s.replace(/\\/g, '\\\\').replace(/:/g, '\\:').replace(/'/g, "\\'").replace(/%/g, '\\%');

/** A `drawtext` filter with a soft fade, optional pop and an optional band behind it. */
export function text(str, { font, size, color = CREAM, y, from, to, spacing = 0, pop = false, border = 0 }) {
  const fade = 0.2;
  const alpha = `if(lt(t,${from + fade}),max(0,(t-${from})/${fade}),if(lt(t,${to - fade}),1,max(0,(${to}-t)/${fade})))`;
  const fs = pop ? `${size}*(1+0.2*max(0,1-(t-${from})/0.18))` : `${size}`;
  const spaced = spacing ? str.split('').join(' '.repeat(spacing)) : str;
  return (
    `drawtext=fontfile=${font}:text='${esc(spaced)}':fontcolor=${color}:fontsize='${fs}'` +
    `:shadowcolor=black@0.75:shadowx=0:shadowy=${Math.max(2, Math.round(size / 18))}` +
    (border ? `:borderw=${border}:bordercolor=black@0.35` : '') +
    `:x=(w-text_w)/2:y=${y}-text_h/2:alpha='${alpha}':enable='between(t,${from},${to})'`
  );
}

const frameCount = (folder) => fs.readdirSync(folder).filter((f) => f.endsWith('.jpg')).length;

/**
 * Encode one segment per shot into `tmp`, in order, and return the concat list. A shot a little short of its
 * slot holds its last frame; `slow` plays it slower instead (the closing drone).
 */
export function encodeSegments(segments, { fps, width, height, tmp }) {
  fs.mkdirSync(tmp, { recursive: true });
  const files = [];
  segments.forEach((seg, i) => {
    if (!fs.existsSync(seg.folder)) throw new Error(`missing shot ${seg.folder}`);
    const frames = Math.round(seg.seconds * fps);
    const available = frameCount(seg.folder);
    const slow = seg.slow && frames > available ? Math.min(1.6, frames / available) : 1;
    const needed = Math.ceil(frames / slow);
    const start = Math.max(0, Math.min(seg.start ?? 0, available - needed));
    const pad = Math.max(0, needed - (available - start));
    const filters = [
      `scale=${width}:${height}`,
      ...(slow > 1 ? [`setpts=${slow.toFixed(3)}*PTS`, `fps=${fps}`] : []),
      ...(seg.grade ? [GRADES[seg.grade]] : []),
      ...(pad ? [`tpad=stop_mode=clone:stop=${pad}`] : []),
    ];
    const file = path.join(tmp, `${String(i).padStart(2, '0')}.mp4`);
    run([
      '-framerate',
      String(fps),
      '-start_number',
      String(start),
      '-i',
      path.join(seg.folder, '%05d.jpg'),
      '-vf',
      filters.join(','),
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
    files.push(file);
  });
  const list = path.join(tmp, 'list.txt');
  fs.writeFileSync(list, files.map((f) => `file '${f}'`).join('\n') + '\n');
  return list;
}

/** Mux a graded video with its cue and flag it for streaming. */
export function mux(video, music, out) {
  run([
    '-i',
    video,
    '-i',
    music,
    '-map',
    '0:v',
    '-map',
    '1:a',
    '-c:v',
    'copy',
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    '-ar',
    '48000',
    '-shortest',
    '-movflags',
    '+faststart',
    out,
  ]);
}

/** The standard end card: brand, tagline, scale line, call to action and URL over the closing shot. */
export function endCard(texts, { from, total, vertical }) {
  return [
    text(texts.title, {
      font: GEORGIA,
      size: vertical ? 84 : 124,
      y: vertical ? 'h*0.36' : 'h*0.34',
      from: from + 0.1,
      to: total,
      pop: true,
      border: 3,
    }),
    text(texts.tagline, {
      font: SANS,
      size: vertical ? 24 : 34,
      color: GOLD,
      y: vertical ? 'h*0.42' : 'h*0.46',
      from: from + 0.5,
      to: total,
      spacing: 1,
    }),
    text(texts.line, {
      font: SANS,
      size: vertical ? 24 : 30,
      y: vertical ? 'h*0.46' : 'h*0.53',
      from: from + 0.8,
      to: total,
    }),
    text(texts.cta, {
      font: DISPLAY,
      size: vertical ? 54 : 60,
      color: GOLD,
      y: vertical ? 'h*0.56' : 'h*0.65',
      from: from + 1.3,
      to: total,
      pop: true,
      border: 2,
    }),
    text(texts.url, {
      font: SANS,
      size: vertical ? 30 : 32,
      y: vertical ? 'h*0.61' : 'h*0.74',
      from: from + 1.6,
      to: total,
    }),
  ];
}

/** The half-dark overlay that makes the end card readable. */
export function endOverlay(from, total) {
  return `drawbox=x=0:y=0:w=iw:h=ih:color=black@0.5:t=fill:enable='between(t,${from},${total})'`;
}

/** A white cut flash. */
export function flash(at, duration, alpha) {
  return `drawbox=x=0:y=0:w=iw:h=ih:color=white@${alpha}:t=fill:enable='between(t,${at},${at + duration})'`;
}

/** Cinematic bars; `noHud` is a filter expression that opens them while gameplay is on screen. */
export function letterbox(noHud, vertical) {
  if (vertical) return [];
  const open = noHud ? `enable='not(${noHud})'` : "enable='1'";
  return [
    `drawbox=x=0:y=0:w=iw:h=ih*0.07:color=black:t=fill:${open}`,
    `drawbox=x=0:y=ih*0.93:w=iw:h=ih*0.07:color=black:t=fill:${open}`,
  ];
}

/** The final H.264 cut of the concatenated segments, with the whole filter chain applied. */
export function cutVideo(list, filters, { fps, out }) {
  run([
    '-f',
    'concat',
    '-safe',
    '0',
    '-i',
    list,
    '-vf',
    filters,
    '-c:v',
    'libx264',
    '-preset',
    'slow',
    '-crf',
    '20',
    '-pix_fmt',
    'yuv420p',
    '-r',
    String(fps),
    out,
  ]);
  return out;
}
