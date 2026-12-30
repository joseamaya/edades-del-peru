import { smoothstep } from '../util/math';

/** Radial offsets of the terrain apron, as fractions of its full width. The near rings matter most:
 * the camera sees the first few hundred metres outside the map, not the far horizon. */
export const SKIRT_RINGS = [0.005, 0.015, 0.04, 0.1, 0.22, 0.5, 1] as const;

/** 1 on the sea edge, 0 on the land edges; blends across the north/south coasts. Inland maps have no
 * sea edge, so every side gets the land ridge instead of a trough. */
export function skirtSea(x: number, coastal = true): number {
  return coastal ? 1 - smoothstep(18, 40, x) : 0;
}

/** Deterministic low-frequency relief along the apron. */
export function skirtWave(x: number, z: number): number {
  return Math.sin(x * 0.043 + z * 0.071) * 0.6 + Math.sin(x * 0.11 - z * 0.037 + 1.3) * 0.4;
}

/**
 * Height of one apron ring over the edge. The land side rises to a low ridge at mid-distance and falls back to the
 * edge height at the horizon; the sea side stays just below the water so the existing sea plane covers it.
 */
export function skirtLift(t: number, wave: number, sea: number): number {
  const ridge = Math.sin(Math.PI * Math.min(1, t * 1.25));
  return (1 - sea) * (2.2 + 1.8 * wave) * ridge - sea * 0.5 * t;
}

/** How far past the border (m) the ground itself goes on, before the plain apron takes over, and its rings. */
export const BORDER_REACH = 64;
const BORDER_RINGS = [2, 5, 10, 18, 32, 48, BORDER_REACH] as const;

export interface BorderGrid {
  /** Index of the terrain vertex each border vertex mirrors. */
  source: Uint32Array;
  /** World x, z of each border vertex. */
  ground: Float32Array;
  /** -1 where the mirror flips the normal on that axis, 1 elsewhere; x, z of each vertex. */
  flip: Int8Array;
  index: Uint32Array;
}

/**
 * The ground past the map's border: the relief just inside, mirrored, on rings that widen outwards. Its first row is the
 * terrain's own border vertices, so there is no crack. Where the border lies under water (`wet`, by terrain vertex) its
 * own bed runs on, since a mirror would raise a second shore off the first.
 */
export function buildBorderGrid(size: number, resolution: number, wet: (vertex: number) => boolean): BorderGrid {
  const n = resolution + 1;
  const step = size / resolution;
  const rings = [...new Set(BORDER_RINGS.map((m) => Math.min(resolution, Math.max(1, Math.round(m / step)))))];
  // Along one axis, in cells: the rings before the map, every vertex of the map, the rings after it.
  const axis = [
    ...rings.map((r) => -r).reverse(),
    ...Array.from({ length: n }, (_, i) => i),
    ...rings.map((r) => resolution + r),
  ];
  const first = rings.length;
  const last = first + resolution;
  const inside = (i: number): boolean => i > first && i < last;
  const ids = new Int32Array(axis.length * axis.length).fill(-1);
  const source: number[] = [];
  const ground: number[] = [];
  const flip: number[] = [];
  const onMap = (cell: number): number => Math.min(resolution, Math.max(0, cell));
  const mirror = (cell: number): number => (cell < 0 ? -cell : cell > resolution ? 2 * resolution - cell : cell);
  const outside = (cell: number): boolean => cell < 0 || cell > resolution;
  for (let j = 0; j < axis.length; j++) {
    for (let i = 0; i < axis.length; i++) {
      if (inside(i) && inside(j)) continue;
      const cx = axis[i]!;
      const cz = axis[j]!;
      const border = onMap(cz) * n + onMap(cx);
      ids[j * axis.length + i] = source.length;
      source.push(wet(border) ? border : mirror(cz) * n + mirror(cx));
      ground.push(cx * step, cz * step);
      flip.push(outside(cx) ? -1 : 1, outside(cz) ? -1 : 1);
    }
  }
  const index: number[] = [];
  for (let j = 0; j < axis.length - 1; j++) {
    for (let i = 0; i < axis.length - 1; i++) {
      if (i >= first && i < last && j >= first && j < last) continue;
      const a = ids[j * axis.length + i]!;
      const b = ids[j * axis.length + i + 1]!;
      const c = ids[(j + 1) * axis.length + i]!;
      const d = ids[(j + 1) * axis.length + i + 1]!;
      index.push(a, c, b, b, c, d);
    }
  }
  return {
    source: Uint32Array.from(source),
    ground: Float32Array.from(ground),
    flip: Int8Array.from(flip),
    index: Uint32Array.from(index),
  };
}
