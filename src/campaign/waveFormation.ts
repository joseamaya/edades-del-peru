/**
 * Period battle orders for authored waves. A wave used to drop its men at random inside a circle and send each
 * one on its own attack-move, so a column reached the line as a trickle. A formation places the wave in the
 * order its period fought in and marches it as one body; `BattleGroups` then plays the period's tactic.
 *
 * - `host`: the Andean host. Slingers open the battle as a loose screen in front, the club-and-mace men
 *   follow massed behind it (Cobo, Historia del Nuevo Mundo, lib. XIV, on arms and the manner of fighting;
 *   Sarmiento, Historia de los Incas, chs. XXVII–XXVIII). Not a drilled line: the spawn adds a jitter so it
 *   reads as a crowd.
 * - `line`: line infantry, two ranks deep with a wide front (the Independence-era firing line).
 * - `column`: the column of attack, a narrow front four files wide and deep behind it.
 * - `open`: open (skirmish) order, one loose rank at two and a half intervals (the 1879–1881 rifle fight).
 */
export type WaveOrder = 'host' | 'line' | 'column' | 'open';

/**
 * The tactic a formed enemy wave plays once it arrives. `barrage`: the wave halts `standoff` metres short of
 * its objective, the ranged men go forward and shoot, and the melee mass holds behind them for `seconds`
 * before it charges; contact with the enemy brings the charge forward.
 */
export interface WaveTactic {
  kind: 'barrage';
  seconds: number;
  standoff: number;
}

/** A slot in the formation, in metres: `lateral` to the right of the front's centre, `depth` behind the front. */
export interface FormationSlot {
  lateral: number;
  depth: number;
}

/** Gap between the slingers' screen and the mass behind it, in metres. */
const SCREEN_GAP = 3;
/** The screen stands looser than the mass: men need room to whirl a sling. */
const SCREEN_SPREAD = 1.6;
/** Open order: two and a half intervals between men. */
const OPEN_SPREAD = 2.5;
/** Files of a column of attack. */
const COLUMN_FILES = 4;
/** Ranks of a firing line. */
const LINE_RANKS = 2;

/** Lay `count` men in rows of `files`, centred on the front; rows start `depth0` metres behind it. */
function block(count: number, files: number, spacing: number, depth0: number): FormationSlot[] {
  const out: FormationSlot[] = [];
  const rows = Math.ceil(count / files);
  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / files);
    // The last row may be short: centre it instead of leaving it hanging off one wing.
    const inRow = row === rows - 1 ? count - row * files : files;
    const col = i % files;
    out.push({ lateral: (col - (inRow - 1) / 2) * spacing, depth: depth0 + row * spacing });
  }
  return out;
}

/**
 * Slots for a wave, one per man in the order given: `ranged[i]` says whether man `i` fights at range.
 * `spacing` is the interval between men (the widest member's footprint).
 */
export function formationSlots(ranged: readonly boolean[], order: WaveOrder, spacing: number): FormationSlot[] {
  const n = ranged.length;
  if (n === 0) return [];
  if (order === 'host') {
    const screenIdx: number[] = [];
    const massIdx: number[] = [];
    ranged.forEach((r, i) => (r ? screenIdx : massIdx).push(i));
    const out: FormationSlot[] = new Array(n);
    const screenSpacing = spacing * SCREEN_SPREAD;
    // The screen is as wide as the mass behind it, or wider: one loose rank while it fits.
    const massFiles = Math.max(1, Math.ceil(Math.sqrt(massIdx.length * 3)));
    const screenFiles = Math.max(
      1,
      Math.max(Math.ceil((massFiles * spacing) / screenSpacing), Math.ceil(screenIdx.length / 2)),
    );
    const screen = block(screenIdx.length, Math.min(screenIdx.length, screenFiles), screenSpacing, 0);
    const screenRows = screenIdx.length > 0 ? Math.ceil(screenIdx.length / Math.min(screenIdx.length, screenFiles)) : 0;
    const massDepth = screenRows > 0 ? (screenRows - 1) * screenSpacing + SCREEN_GAP : 0;
    const mass = block(massIdx.length, Math.min(massIdx.length, massFiles), spacing, massDepth);
    screenIdx.forEach((idx, k) => (out[idx] = screen[k]));
    massIdx.forEach((idx, k) => (out[idx] = mass[k]));
    return out;
  }
  if (order === 'column') return block(n, Math.min(n, COLUMN_FILES), spacing, 0);
  if (order === 'open') return block(n, n, spacing * OPEN_SPREAD, 0);
  return block(n, Math.ceil(n / LINE_RANKS), spacing, 0);
}

/** World position of a slot, for a formation whose front centre is `anchor` and which faces along `fwd`. */
export function slotToWorld(
  anchor: { x: number; z: number },
  fwd: { x: number; z: number },
  slot: FormationSlot,
): { x: number; z: number } {
  // Right of the facing (x, z) is (-z, x) in the game's left-handed ground plane; either side is fine as
  // long as it is used consistently, since slots are symmetric about the centre.
  return {
    x: anchor.x - fwd.x * slot.depth - fwd.z * slot.lateral,
    z: anchor.z - fwd.z * slot.depth + fwd.x * slot.lateral,
  };
}

/** Unit vector from `from` to `to`; +z when the two points coincide. */
export function facing(from: { x: number; z: number }, to: { x: number; z: number }): { x: number; z: number } {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const len = Math.hypot(dx, dz);
  return len > 1e-6 ? { x: dx / len, z: dz / len } : { x: 0, z: 1 };
}
