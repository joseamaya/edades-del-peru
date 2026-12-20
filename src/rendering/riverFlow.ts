import { smoothstep, type Polyline } from '../util/math';

/** Flow-map resolution over the whole map (1.25 m a texel on the 320 m maps). */
export const RIVER_FLOW_SIZE = 256;

/**
 * River coordinates for the water shader, RGBA floats on a RIVER_FLOW_SIZE grid over the map:
 * R the arc length of the nearest point of the centreline, measured downstream from the first point
 * (metres), G the signed offset across it (metres, positive on the right bank looking downstream, y up), B the
 * channel mask (1 inside the channel, fading out a few metres past its half-width), A 1.
 *
 * Ripples drawn in these coordinates follow the river round its bends without the seams a
 * per-segment flow direction leaves where one segment hands over to the next. `tributaries` are side streams
 * that join it (Chavín's Wacheqsa into the Mosna), each flowing from its first point to its last. A tributary's
 * arc length is offset so that its mouth reads the main river's arc length where it joins: measured from its own
 * source, the two disagreed by the tributary's whole length across the confluence, and the ripples tore along a
 * line there. Pure.
 */
export function buildRiverFlowMap(
  path: Polyline,
  halfWidth: number,
  mapSize: number,
  tributaries: readonly Polyline[] = [],
): Float32Array {
  const n = RIVER_FLOW_SIZE;
  const out = new Float32Array(n * n * 4);
  const cell = mapSize / n;
  const reach = halfWidth + 10;
  const segments: { ax: number; az: number; bx: number; bz: number; start: number }[] = [];
  for (const [index, line] of [path, ...tributaries].entries()) {
    let arc = index === 0 ? 0 : arcAt(path, line[line.length - 1]!) - polylineLength(line);
    for (let i = 0; i + 1 < line.length; i++) {
      const [ax, az] = line[i]!;
      const [bx, bz] = line[i + 1]!;
      segments.push({ ax, az, bx, bz, start: arc });
      arc += Math.hypot(bx - ax, bz - az);
    }
  }
  for (let z = 0; z < n; z++) {
    const wz = (z + 0.5) * cell;
    for (let x = 0; x < n; x++) {
      const wx = (x + 0.5) * cell;
      let best = Infinity;
      let s = 0;
      let t = 0;
      for (const { ax, az, bx, bz, start } of segments) {
        // Outside the segment's box grown by `reach`, no point of it is within `reach`.
        if (wx < Math.min(ax, bx) - reach || wx > Math.max(ax, bx) + reach) continue;
        if (wz < Math.min(az, bz) - reach || wz > Math.max(az, bz) + reach) continue;
        const vx = bx - ax;
        const vz = bz - az;
        const len2 = vx * vx + vz * vz;
        if (len2 <= 0) continue;
        const u = Math.max(0, Math.min(1, ((wx - ax) * vx + (wz - az) * vz) / len2));
        const d = Math.hypot(wx - (ax + vx * u), wz - (az + vz * u));
        if (d < best) {
          best = d;
          const len = Math.sqrt(len2);
          s = start + u * len;
          // The right bank is positive: the cross product of the segment and the point (y up).
          t = (vx * (wz - az) - vz * (wx - ax)) / len;
        }
      }
      const k = (z * n + x) * 4;
      out[k] = s;
      out[k + 1] = t;
      out[k + 2] = best === Infinity ? 0 : 1 - smoothstep(halfWidth + 1, halfWidth + 5, best);
      out[k + 3] = 1;
    }
  }
  return out;
}

function polylineLength(line: Polyline): number {
  let total = 0;
  for (let i = 0; i + 1 < line.length; i++)
    total += Math.hypot(line[i + 1]![0] - line[i]![0], line[i + 1]![1] - line[i]![1]);
  return total;
}

/** Arc length along `line` of its point nearest to `p`. */
function arcAt(line: Polyline, p: readonly [number, number]): number {
  let best = Infinity;
  let arcBest = 0;
  let arc = 0;
  for (let i = 0; i + 1 < line.length; i++) {
    const [ax, az] = line[i]!;
    const [bx, bz] = line[i + 1]!;
    const vx = bx - ax;
    const vz = bz - az;
    const len2 = vx * vx + vz * vz;
    const len = Math.sqrt(len2);
    const u = len2 > 0 ? Math.max(0, Math.min(1, ((p[0] - ax) * vx + (p[1] - az) * vz) / len2)) : 0;
    const d = Math.hypot(p[0] - (ax + vx * u), p[1] - (az + vz * u));
    if (d < best) {
      best = d;
      arcBest = arc + u * len;
    }
    arc += len;
  }
  return arcBest;
}
