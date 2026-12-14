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
export function text(
  str,
  { font, size, color = CREAM, y, from, to, spacing = 0, pop = false, border = 0, band = false },
) {
  const fade = 0.2;
  const alpha = `if(lt(t,${from + fade}),max(0,(t-${from})/${fade}),if(lt(t,${to - fade}),1,max(0,(${to}-t)/${fade})))`;
  const fs = pop ? `${size}*(1+0.2*max(0,1-(t-${from})/0.18))` : `${size}`;
  const spaced = spacing ? str.split('').join(' '.repeat(spacing)) : str;
  return (
    `drawtext=fontfile=${font}:text='${esc(spaced)}':fontcolor=${color}:fontsize='${fs}'` +
    `:shadowcolor=black@0.75:shadowx=0:shadowy=${Math.max(2, Math.round(size / 18))}` +
    (border ? `:borderw=${border}:bordercolor=black@0.35` : '') +
    (band ? `:box=1:boxcolor=black@0.45:boxborderw=${Math.round(size * 0.5)}` : '') +
    `:x=(w-text_w)/2:y=${y}-text_h/2:alpha='${alpha}':enable='between(t,${from},${to})'`
  );
}

/**
 * Fit a line of text to `width` pixels without measuring the font: keep one line when the estimated
 * width fits, otherwise split at the first natural separator, and only then shrink the size.
 * `ratio` is the average glyph width in ems for the font in use.
 */
export function fitText(str, { width, size, ratio = 0.6, min = 0.55 }) {
  const fits = (s, at) => s.length * at * ratio <= width;
  if (fits(str, size)) return { lines: [str], size };
  for (const sep of [': ', ' · ']) {
    const at = str.indexOf(sep);
    if (at <= 0) continue;
    const lines = [str.slice(0, at).trim(), str.slice(at + sep.length).trim()];
    if (lines.every((line) => fits(line, size))) return { lines, size };
  }
  // Two balanced lines at a word boundary beat a tiny single line.
  const words = str.split(' ');
  let best = null;
  for (let i = 1; i < words.length; i++) {
    const lines = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
    const worst = Math.max(...lines.map((line) => line.length));
    if (lines.every((line) => fits(line, size)) && (!best || worst < best.worst)) best = { worst, lines };
  }
  if (best) return { lines: best.lines, size };
  let shrunk = size;
  while (shrunk > size * min && !fits(str, shrunk)) shrunk -= 2;
  return { lines: [str], size: shrunk };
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
export function endCard(texts, { from, total, vertical, width = vertical ? 1080 : 1920, sources = [] }) {
  const max = width * 0.86;
  const out = [];
  // Every line is fitted to the frame: a long brand or CTA shrinks instead of running off the edge.
  const block = (str, { size, ratio = 0.6, y, at, ...rest }) => {
    const fit = fitText(str, { width: max, size, ratio });
    fit.lines.forEach((line, i) =>
      out.push(
        text(line, {
          size: fit.size,
          y: `${y}+${i}*${Math.round(fit.size * 1.2)}`,
          from: at,
          to: total,
          ...rest,
        }),
      ),
    );
  };
  block(texts.title, {
    font: GEORGIA,
    size: vertical ? 84 : 124,
    y: vertical ? 'h*0.36' : 'h*0.34',
    at: from + 0.1,
    pop: true,
    border: 3,
  });
  block(texts.tagline, {
    font: SANS,
    size: vertical ? 24 : 34,
    ratio: 0.65,
    color: GOLD,
    y: vertical ? 'h*0.42' : 'h*0.46',
    at: from + 0.5,
    spacing: vertical ? 0 : 1,
  });
  block(texts.line, {
    font: SANS,
    size: vertical ? 24 : 30,
    ratio: 0.65,
    y: vertical ? 'h*0.46' : 'h*0.53',
    at: from + 0.8,
  });
  block(texts.cta, {
    font: DISPLAY,
    size: vertical ? 54 : 60,
    ratio: 0.6,
    color: GOLD,
    y: vertical ? 'h*0.56' : 'h*0.65',
    at: from + 1.3,
    pop: true,
    border: 2,
  });
  block(texts.url, {
    font: SANS,
    size: vertical ? 30 : 32,
    ratio: 0.65,
    y: vertical ? 'h*0.61' : 'h*0.74',
    at: from + 1.6,
  });
  // The sources of the whole piece, on the same final screen instead of under every part.
  sources.forEach((line, i) =>
    out.push(
      text(line, {
        font: SANS,
        size: vertical ? 20 : 22,
        color: '0xB9AF97',
        y: `${vertical ? 'h*0.78' : 'h*0.82'}+${i}*${vertical ? 28 : 30}`,
        from: from + 2.0,
        to: total,
      }),
    ),
  );
  return out;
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
    '18',
    '-pix_fmt',
    'yuv420p',
    '-r',
    String(fps),
    out,
  ]);
  return out;
}
