import * as THREE from 'three';
import { clamp, distanceToSegment, smoothstep } from '../util/math';
import { fbm2 } from '../util/noise';
import type { Esplanade, GroundReach } from '../model/defs/esplanades';

/** Texels per side: about 0.3 m each on the 320 m maps, finer than the material splat. */
export const TRODDEN_SIZE = 1024;

export interface GroundPoint {
  x: number;
  z: number;
}

interface Bounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** Earth packed by feet, soil turned for planting, ground strewn with stones, blown sand or sun-dried grass. */
const CHANNELS = ['trodden', 'tilled', 'stony', 'pale'] as const;
export type GroundMark = (typeof CHANNELS)[number];

/** One mark on the ground: full at `distance` 0, gone at `reach` metres, with a ragged edge. */
export interface GroundStroke {
  kind: GroundMark;
  bounds: Bounds;
  distance(x: number, z: number): number;
  reach: number;
  strength: number;
  /** Size (1/m) of the bites in its edge; a long track wanders more slowly than a yard. */
  grain?: number;
}

/** How far the noise may push an edge out, as a share of the reach. */
const RAGGED = 0.35;

/** A turned rectangle: `yaw` is the +Y rotation of the model standing on it. */
export function boxStroke(
  kind: GroundStroke['kind'],
  at: GroundPoint,
  half: { x: number; z: number },
  yaw: number,
  reach: number,
  strength: number,
): GroundStroke {
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const pad = reach * (1 + RAGGED);
  const w = Math.abs(cos) * half.x + Math.abs(sin) * half.z + pad;
  const d = Math.abs(sin) * half.x + Math.abs(cos) * half.z + pad;
  return {
    kind,
    bounds: { minX: at.x - w, maxX: at.x + w, minZ: at.z - d, maxZ: at.z + d },
    distance: (x, z) => {
      const lx = (x - at.x) * cos - (z - at.z) * sin;
      const lz = (x - at.x) * sin + (z - at.z) * cos;
      return Math.hypot(Math.max(0, Math.abs(lx) - half.x), Math.max(0, Math.abs(lz) - half.z));
    },
    reach,
    strength,
  };
}

/** A round mark: full within `radius`. */
export function discStroke(at: GroundPoint, radius: number, reach: number, strength: number): GroundStroke {
  const r = radius + reach * (1 + RAGGED);
  return {
    kind: 'trodden',
    bounds: { minX: at.x - r, maxX: at.x + r, minZ: at.z - r, maxZ: at.z + r },
    distance: (x, z) => Math.max(0, Math.hypot(x - at.x, z - at.z) - radius),
    reach,
    strength,
  };
}

/** A track `width` metres wide along a polyline. */
export function pathStroke(
  points: readonly GroundPoint[],
  width: number,
  strength: number,
  kind: GroundMark = 'trodden',
): GroundStroke {
  const core = width * 0.12;
  const reach = width * 0.6;
  const pad = core + reach * (1 + RAGGED);
  const xs = points.map((p) => p.x);
  const zs = points.map((p) => p.z);
  return {
    kind,
    bounds: {
      minX: Math.min(...xs) - pad,
      maxX: Math.max(...xs) + pad,
      minZ: Math.min(...zs) - pad,
      maxZ: Math.max(...zs) + pad,
    },
    distance: (x, z) => {
      let best = Infinity;
      for (let i = 1; i < points.length; i++)
        best = Math.min(best, distanceToSegment(x, z, points[i - 1]!, points[i]!));
      return Math.max(0, best - core);
    },
    reach,
    strength,
    grain: 0.16,
  };
}

/** Where the doorstep of a model that faces +Z is, `out` metres off its front. */
export function doorstep(at: GroundPoint, halfDepth: number, yaw: number, out = 0.6): GroundPoint {
  const d = halfDepth + out;
  return { x: at.x + Math.sin(yaw) * d, z: at.z + Math.cos(yaw) * d };
}

/**
 * The ground a building wears: little along its back and sides, the yard before its door bare. Every kit model
 * and every player building faces +Z before its yaw.
 */
export function yardStrokes(at: GroundPoint, half: { x: number; z: number }, yaw: number): GroundStroke[] {
  // Nobody has a reason to walk round a monument: only a hut's sides are worn.
  const sides = clamp((7 - Math.max(half.x, half.z)) / 4, 0, 1);
  const depth = Math.min(3.2, 1.2 + half.x * 0.35);
  const yard = doorstep(at, half.z, yaw, depth * 0.4);
  const front = boxStroke('trodden', yard, { x: half.x * 0.5, z: depth * 0.4 }, yaw, depth, 1);
  return sides > 0 ? [boxStroke('trodden', at, half, yaw, 1.5, 0.5 * sides), front] : [front];
}

/** Pieces people do not live or gather at: only a faint skirt of bare earth. */
const BARE_FOOT = /wall|altar|idol|stake|huanca|campfire|mural|stack|tent/;

/** The ground a standing kit piece wears, `half` its placed half sizes about `at`. */
export function pieceStrokes(
  asset: string,
  at: GroundPoint,
  half: { x: number; z: number },
  yaw: number,
): GroundStroke[] {
  if (asset === 'terrace') return [boxStroke('tilled', at, half, yaw, 1.8, 0.9)];
  if (BARE_FOOT.test(asset)) return [boxStroke('trodden', at, half, yaw, 0.9, 0.5)];
  // A walled court is worn from wall to wall, and before its gateway.
  if (asset === 'quiuipay')
    return [boxStroke('trodden', at, { x: half.x - 4, z: half.z - 4 }, yaw, 3.2, 0.85), ...yardStrokes(at, half, yaw)];
  // People come to a plaza from every side.
  if (asset.includes('circular')) return [discStroke(at, Math.min(half.x, half.z), 3.2, 0.85)];
  if (asset.includes('plaza')) return [boxStroke('trodden', at, half, yaw, 3.2, 0.85)];
  return yardStrokes(at, half, yaw);
}

const reachStroke = ({ points, width, strength = 0.8 }: GroundReach, kind: GroundMark): GroundStroke =>
  pathStroke(
    points.map(([x, z]) => ({ x, z })),
    width,
    strength,
    kind,
  );

/** The roads and the stony and pale stretches of a site's open ground. */
export function esplanadeStrokes({ roads = [], stony, pale }: Esplanade): GroundStroke[] {
  return [
    ...roads.map((r) => reachStroke(r, 'trodden')),
    ...stony.map((r) => reachStroke(r, 'stony')),
    ...pale.map((r) => reachStroke(r, 'pale')),
  ];
}

/** How far a track may end from the piece it leads to. */
const TRACK_END = 9;

/** The tracks whose two ends stand: nobody has worn a way to a temple that is not there yet. */
export function trackStrokes(
  { tracks }: Esplanade,
  standing: readonly { at: GroundPoint; half: { x: number; z: number }; yaw: number }[],
): GroundStroke[] {
  const boxes = standing.map(({ at, half, yaw }) => boxStroke('trodden', at, half, yaw, 1, 1));
  const reached = ([x, z]: readonly [number, number]) => boxes.some((b) => b.distance(x, z) <= TRACK_END);
  return tracks
    .filter(({ points }) => reached(points[0]!) && reached(points.at(-1)!))
    .map((r) => reachStroke(r, 'trodden'));
}

/**
 * What people do to the ground, over the painted materials: earth packed at the doors and on the paths, soil
 * turned round the fields, stones and sand on the open ground. One channel each, which the terrain shader reads; purely visual. Each owner's
 * marks are kept, so a building that goes takes only its own.
 */
export class TroddenGround {
  readonly texture: THREE.DataTexture;
  private readonly data: Uint8Array;
  private readonly marks = new Map<string, readonly GroundStroke[]>();
  private readonly cell: number;

  constructor(
    mapSize: number,
    /** Where no foot leaves a mark: the water. */
    private readonly wet: (x: number, z: number) => boolean,
    readonly size = TRODDEN_SIZE,
  ) {
    this.cell = mapSize / size;
    this.data = new Uint8Array(size * size * CHANNELS.length);
    this.texture = new THREE.DataTexture(this.data, size, size, THREE.RGBAFormat);
    this.texture.minFilter = this.texture.magFilter = THREE.LinearFilter;
    this.texture.unpackAlignment = 1;
    this.texture.needsUpdate = true;
  }

  /** Replace what `owner` leaves on the ground; an empty list takes it away. */
  set(owner: string, strokes: readonly GroundStroke[]): void {
    const before = this.marks.get(owner) ?? [];
    if (!before.length && !strokes.length) return;
    if (strokes.length) this.marks.set(owner, strokes);
    else this.marks.delete(owner);
    if (before.length) {
      // What was under the old marks comes back: wipe their ground and lay everybody's again there.
      for (const { bounds } of before) this.each(bounds, (i) => this.data.fill(0, i, i + CHANNELS.length));
      for (const [other, marks] of this.marks)
        if (other !== owner)
          for (const mark of marks) for (const { bounds } of before) this.lay(mark, clip(mark.bounds, bounds));
    }
    for (const mark of strokes) this.lay(mark, mark.bounds);
    this.texture.needsUpdate = true;
  }

  /** How trodden and how tilled a point is (0..1 each). */
  at(x: number, z: number): { trodden: number; tilled: number } {
    const col = Math.floor(x / this.cell);
    const row = Math.floor(z / this.cell);
    if (col < 0 || row < 0 || col >= this.size || row >= this.size) return { trodden: 0, tilled: 0 };
    const i = (row * this.size + col) * CHANNELS.length;
    return { trodden: this.data[i]! / 255, tilled: this.data[i + 1]! / 255 };
  }

  dispose(): void {
    this.texture.dispose();
    this.marks.clear();
  }

  private lay(stroke: GroundStroke, bounds: Bounds): void {
    const grain = stroke.grain ?? 0.42;
    const channel = CHANNELS.indexOf(stroke.kind);
    this.each(bounds, (i, x, z) => {
      const d = stroke.distance(x, z);
      if (d >= stroke.reach * (1 + RAGGED)) return;
      const noise = d > 0 ? (fbm2(x * grain + 23, z * grain - 41, 2) - 0.5) * 2 * RAGGED * stroke.reach : 0;
      const value = Math.round(255 * stroke.strength * (1 - smoothstep(0, stroke.reach, d + noise)));
      if (value > this.data[i + channel]! && !this.wet(x, z)) this.data[i + channel] = value;
    });
  }

  private each({ minX, maxX, minZ, maxZ }: Bounds, visit: (i: number, x: number, z: number) => void): void {
    const { cell, size } = this;
    const x0 = Math.max(0, Math.floor(minX / cell));
    const x1 = Math.min(size - 1, Math.ceil(maxX / cell));
    const z0 = Math.max(0, Math.floor(minZ / cell));
    const z1 = Math.min(size - 1, Math.ceil(maxZ / cell));
    for (let row = z0; row <= z1; row++)
      for (let col = x0; col <= x1; col++)
        visit((row * size + col) * CHANNELS.length, (col + 0.5) * cell, (row + 0.5) * cell);
  }
}

function clip(a: Bounds, b: Bounds): Bounds {
  return {
    minX: Math.max(a.minX, b.minX),
    maxX: Math.min(a.maxX, b.maxX),
    minZ: Math.max(a.minZ, b.minZ),
    maxZ: Math.min(a.maxZ, b.maxZ),
  };
}
