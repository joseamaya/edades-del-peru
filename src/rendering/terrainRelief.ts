import { distanceToRiver, smoothstep, type Polyline } from '../util/math';

/** Box radius (in grid vertices) of the curvature sample: ~3 m on the 320 m maps. */
export const CAVITY_RADIUS = 3;

/**
 * Per-vertex relief shading data for the terrain shader, two floats a vertex:
 *
 * - cavity: the vertex height minus the mean of its neighbourhood (metres). Negative in gullies, channels
 *   and at the foot of slopes, positive on crests and spurs; the shader darkens the first and lifts the
 *   second a little, so the eroded relief reads under a high sun.
 * - wet: 1 on the low banks of an authored river, fading up the bank and away from the channel; the
 *   shader darkens it and makes it glossier.
 *
 * Pure: the same heights and river give the same data.
 */
export function buildReliefAttribute(
  heights: ArrayLike<number>,
  resolution: number,
  size: number,
  waterLevel: number,
  river?: { path: Polyline; halfWidth: number; tributaries?: readonly Polyline[] },
): Float32Array {
  const n = resolution + 1;
  const out = new Float32Array(n * n * 2);
  // Summed-area table for the neighbourhood mean.
  const sat = new Float64Array((n + 1) * (n + 1));
  for (let z = 0; z < n; z++) {
    let row = 0;
    for (let x = 0; x < n; x++) {
      row += heights[z * n + x]!;
      sat[(z + 1) * (n + 1) + x + 1] = sat[z * (n + 1) + x + 1]! + row;
    }
  }
  const r = CAVITY_RADIUS;
  const step = size / resolution;
  for (let z = 0; z < n; z++) {
    const z0 = Math.max(0, z - r);
    const z1 = Math.min(n - 1, z + r);
    for (let x = 0; x < n; x++) {
      const x0 = Math.max(0, x - r);
      const x1 = Math.min(n - 1, x + r);
      const sum =
        sat[(z1 + 1) * (n + 1) + x1 + 1]! -
        sat[z0 * (n + 1) + x1 + 1]! -
        sat[(z1 + 1) * (n + 1) + x0]! +
        sat[z0 * (n + 1) + x0]!;
      const mean = sum / ((x1 - x0 + 1) * (z1 - z0 + 1));
      const i = z * n + x;
      const h = heights[i]!;
      out[i * 2] = h - mean;
      if (river && h < waterLevel + 2.2) {
        const d = distanceToRiver(x * step, z * step, river);
        const near = 1 - smoothstep(river.halfWidth + 1.5, river.halfWidth + 6, d);
        out[i * 2 + 1] = near * (1 - smoothstep(0.5, 2.0, h - waterLevel));
      }
    }
  }
  return out;
}
