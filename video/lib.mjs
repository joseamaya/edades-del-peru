/**
 * Shared reads of the video environment: the episode plan (`video/episodios.json`), each episode's guion
 * (`video/episodios/NN-slug.md`) and the shot plans in `scripts/` that episode shots reuse by `use`.
 *
 * The guion is the source of the text: its table gives each block's label and subtitle, so editing the
 * guion changes the video. The plan only says which mission, which shot films each block and how long it
 * is captured. Rendered output lives under `video/out/` (gitignored); nothing in it is a source.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

export const VIDEO = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.dirname(VIDEO);
export const OUT = path.join(VIDEO, 'out');
export const EPISODES_PATH = path.join(VIDEO, 'episodios.json');
/** Selling trailers (45–60 s): hook, promise, escalation, climax. Missions not in it keep the short cut. */
export const TRAILERS_PATH = path.join(VIDEO, 'trailers.json');

/** The shot plans an episode shot may borrow from: `use: "<source>:<shot>"`. */
export const SOURCES = {
  trailers: 'scripts/mission-trailers.json',
  video: 'video/trailers.json',
  cuts: 'scripts/mission-cuts.json',
  reels: 'scripts/mission-reels.json',
  showcases: 'scripts/mission-showcases.json',
};

const cache = new Map();
export function readJson(file) {
  const full = path.resolve(ROOT, file);
  if (!cache.has(full)) cache.set(full, JSON.parse(fs.readFileSync(full, 'utf8')));
  return cache.get(full);
}

export const trailerPlan = () => readJson(SOURCES.trailers);
export const episodePlan = () => readJson(EPISODES_PATH);
export const sellingTrailer = (mission) => readJson(TRAILERS_PATH).missions[mission] ?? null;

/** Mission ids in campaign order (the trailer plan's order). */
export const missionIds = () => Object.keys(trailerPlan().missions);

/** `--mission=a,b` or `--mission=all` (or nothing with `all`) → the missions to process, validated. */
export function selectMissions(arg, { required = true } = {}) {
  const all = missionIds();
  if (!arg || arg === 'all' || arg === 'todas') {
    if (!arg && required) throw new Error('falta --mission=<id> (o --mission=all)');
    return all;
  }
  const picked = arg.split(',').filter(Boolean);
  const unknown = picked.filter((m) => !all.includes(m));
  if (unknown.length) throw new Error(`misión desconocida: ${unknown.join(', ')}. Válidas: ${all.join(', ')}`);
  return picked;
}

/** `--format=16x9|9x16|all` → the formats to render. */
export function selectFormats(arg = 'all') {
  if (arg === 'all' || arg === 'ambos') return ['16x9', '9x16'];
  if (arg !== '16x9' && arg !== '9x16') throw new Error(`formato desconocido: ${arg} (16x9, 9x16 o all)`);
  return [arg];
}

/**
 * The guion's table: `| # | label | text | what is seen |`, or `| # | Tipo | label | text | what is seen |`. Numbered rows are filmed blocks; the last row
 * (`—` or `Cierre`) is the closing over the end card. Returns the title (the `#` heading) too.
 */
export function parseGuion(file) {
  const md = fs.readFileSync(path.resolve(VIDEO, file), 'utf8');
  const title = md.match(/^# (.+)$/m)?.[1].trim() ?? '';
  const section = md.split(/^## Guion\s*$/m)[1]?.split(/^## /m)[0] ?? '';
  const rows = section
    .split('\n')
    .filter((l) => /^\|\s*(\d+|—)\s*\|/.test(l))
    .map((l) =>
      l
        .split('|')
        .slice(1, -1)
        .map((c) => c.trim()),
    );
  if (rows.length < 2) throw new Error(`${file}: la tabla de "## Guion" necesita bloques y un cierre`);
  const clean = (s) => s.replace(/`/g, '').replace(/\s+/g, ' ').trim();
  // The fact/game format adds a `Tipo` column (gancho, contexto, hecho, juego, simplifica, reto) after `#`.
  const typed = /^\|\s*#\s*\|\s*Tipo\s*\|/im.test(section);
  const blocks = rows.map((cells) => {
    const [n, type, label, text, seen] = typed ? cells : [cells[0], 'hecho', ...cells.slice(1)];
    return { n, type: clean(type).toLowerCase(), label: clean(label), text: clean(text), seen: clean(seen ?? '') };
  });
  return { title, blocks: blocks.slice(0, -1), closing: blocks.at(-1) };
}

/** A shot borrowed from another plan, with the episode's overrides on top (`use` and `pendiente` dropped). */
export function resolveUse(mission, shot) {
  if (!shot.use) return shot;
  const [source, name] = shot.use.split(':');
  if (!SOURCES[source]) throw new Error(`${mission}/${shot.name}: fuente desconocida "${source}" en use`);
  const plan = readJson(SOURCES[source]);
  const base = plan.missions?.[mission]?.shots?.find((s) => s.name === name);
  if (!base) throw new Error(`${mission}/${shot.name}: ${SOURCES[source]} no tiene la toma "${name}"`);
  const { use: _use, pendiente: _pendiente, ...overrides } = shot;
  return { ...JSON.parse(JSON.stringify(base)), ...overrides };
}

/** An episode with its guion read and its shots resolved; checks that blocks and shots line up. */
export function loadEpisode(mission) {
  const ep = episodePlan().episodes[mission];
  if (!ep) throw new Error(`${mission}: no está en video/episodios.json`);
  const guion = parseGuion(ep.guion);
  if (guion.blocks.length !== ep.shots.length) {
    throw new Error(`${mission}: el guion tiene ${guion.blocks.length} bloques y el plan ${ep.shots.length} tomas`);
  }
  return {
    ...ep,
    mission,
    title: guion.title,
    blocks: guion.blocks.map((b, i) => ({
      ...b,
      shot: ep.shots[i].name,
      use: ep.shots[i].use ?? null,
      pendiente: !!ep.shots[i].pendiente,
    })),
    closing: guion.closing,
    shots: ep.shots.map((s) => resolveUse(mission, s)),
  };
}

/**
 * A capture plan in the trailer format (`scripts/mission_trailer.mjs --plan`) holding just this episode's
 * shots, written next to the frames so the capture script films episodes exactly like trailers.
 */
export function writeCapturePlan(episode, file) {
  const trailer = trailerPlan().missions[episode.mission] ?? {};
  const plan = {
    fps: episodePlan().fps,
    end: trailerPlan().end,
    missions: {
      [episode.mission]: {
        number: episode.number,
        ...(trailer.highlandKits ? { highlandKits: true } : {}),
        shots: episode.shots,
      },
    },
  };
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(plan, null, 2));
  return file;
}

/**
 * Subtitle cards of at most two lines of `width` characters (three for a long phrase). A card never spans two
 * sentences, and inside a sentence it breaks at commas when it can, so each card holds a whole phrase. A short
 * lead-in ("Así,") joins the phrase after it instead of flashing alone.
 */
export function subtitleCards(str, width) {
  const wrap = (words) => {
    const lines = [];
    let line = '';
    for (const word of words) {
      if (line && (line + ' ' + word).length > width) {
        lines.push(line);
        line = word;
      } else line = line ? `${line} ${word}` : word;
    }
    if (line) lines.push(line);
    return lines;
  };
  const result = [];
  for (const sentence of str.split(/(?<=[.:;?!…])\s+/)) {
    let card = [];
    for (const clause of sentence.split(/(?<=,)\s+/)) {
      const words = clause.split(' ');
      const held = card.join(' ').split(' ').filter(Boolean);
      const joined = wrap([...held, ...words]);
      if (joined.length <= 2) {
        card = joined;
        continue;
      }
      const carry = held.join(' ').length < 12 ? held : [];
      if (card.length && !carry.length) result.push(card);
      // A long phrase: cards of two lines, or three where two would leave a line alone.
      const lines = wrap([...carry, ...words]);
      const sizes =
        lines.length <= 2
          ? [lines.length]
          : lines.length % 2
            ? [3, ...Array((lines.length - 3) / 2).fill(2)]
            : Array(lines.length / 2).fill(2);
      let at = 0;
      sizes.forEach((n, k) => {
        const chunk = lines.slice(at, at + n);
        at += n;
        if (k < sizes.length - 1) result.push(chunk);
        else card = chunk;
      });
    }
    if (card.length) result.push(card);
  }
  return result;
}

/** Output layout under `video/out/`. Frames are scratch: the runner deletes them after a successful cut. */
export const paths = {
  frames: (kind, format) => path.join(OUT, '.frames', kind, format),
  trailer: (format, mission) => path.join(OUT, 'trailers', format, `${mission}.mp4`),
  episode: (format, slug) => path.join(OUT, 'episodios', format, `episodio-${slug}.mp4`),
};
