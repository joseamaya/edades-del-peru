/** A heightfield authored in metres for a campaign site (not procedural noise). */
import type { Polyline } from '../../util/math';

export interface AuthoredHeightField {
  /** Number of samples per side. */
  size: number;
  /** World size in metres represented by the field. */
  worldSize: number;
  /** Row-major heights in world metres. */
  heights: Float32Array;
  /**
   * Optional painted ground: RGBA (grass, dirt, sand, rock) weights on a `size` x `size` grid. `variant`
   * (same grid, RGBA) is the share of each of those four drawn with the site's variant material
   * (`SiteTerrainStyle.variants`): river cobbles instead of sand in a wash, desert gravel instead of earth.
   */
  ground?: { size: number; weights: Uint8Array; variant?: Uint8Array };
  /** Optional rocks read from the relief, packed 6 bytes each (`decodeAuthoredRocks`). Visual only. */
  rocks?: Uint8Array;
  /**
   * Optional carved river: its centreline in world metres, its half-width and any other channels of the same
   * width (La Guerra del Norte crosses four).
   */
  river?: { path: Polyline; halfWidth: number; tributaries?: readonly Polyline[] };
  /** Optional coastline as the waterline x sampled every `step` metres along z. */
  coast?: { step: number; x: readonly number[] };
  /**
   * Optional shallow fords over the `river`: centre and half-width in metres, along z, or along x where the river runs
   * from east to west (the Rímac). The bed sits under the waterline, so the pathfinder must treat these cells as
   * walkable water.
   */
  fords?: readonly (({ z: number; x?: undefined } | { x: number; z?: undefined }) & { halfWidth: number })[];
}

/** Bilinear lookup of the painted ground weights (grass, dirt, sand, rock; 0..1), or null. */
export function sampleAuthoredGround(
  field: AuthoredHeightField,
  x: number,
  z: number,
): [number, number, number, number] | null {
  const g = field.ground;
  if (!g) return null;
  return sampleGroundGrid(g.weights, g.size, field.worldSize, x, z);
}

/** Bilinear lookup of the painted variant shares (grass, dirt, sand, rock; 0..1), or null. */
export function sampleAuthoredVariant(
  field: AuthoredHeightField,
  x: number,
  z: number,
): [number, number, number, number] | null {
  const g = field.ground;
  if (!g?.variant) return null;
  return sampleGroundGrid(g.variant, g.size, field.worldSize, x, z);
}

function sampleGroundGrid(
  weights: Uint8Array,
  n: number,
  worldSize: number,
  x: number,
  z: number,
): [number, number, number, number] {
  const fx = Math.max(0, Math.min(n - 1, (x / worldSize) * n - 0.5));
  const fz = Math.max(0, Math.min(n - 1, (z / worldSize) * n - 0.5));
  const x0 = Math.floor(fx);
  const z0 = Math.floor(fz);
  const x1 = Math.min(n - 1, x0 + 1);
  const z1 = Math.min(n - 1, z0 + 1);
  const tx = fx - x0;
  const tz = fz - z0;
  const out: [number, number, number, number] = [0, 0, 0, 0];
  for (let c = 0; c < 4; c++) {
    const a = weights[(z0 * n + x0) * 4 + c]! * (1 - tx) + weights[(z0 * n + x1) * 4 + c]! * tx;
    const b = weights[(z1 * n + x0) * 4 + c]! * (1 - tx) + weights[(z1 * n + x1) * 4 + c]! * tx;
    out[c] = (a * (1 - tz) + b * tz) / 255;
  }
  return out;
}

/** Bilinear lookup into an authored heightfield; outside the field is clamped. */
export function sampleAuthoredHeight(field: AuthoredHeightField, x: number, z: number): number {
  const n = field.size;
  const fx = (x / field.worldSize) * (n - 1);
  const fz = (z / field.worldSize) * (n - 1);
  const x0 = Math.max(0, Math.min(n - 1, Math.floor(fx)));
  const z0 = Math.max(0, Math.min(n - 1, Math.floor(fz)));
  const x1 = Math.min(n - 1, x0 + 1);
  const z1 = Math.min(n - 1, z0 + 1);
  const tx = Math.max(0, Math.min(1, fx - x0));
  const tz = Math.max(0, Math.min(1, fz - z0));
  const h00 = field.heights[z0 * n + x0];
  const h10 = field.heights[z0 * n + x1];
  const h01 = field.heights[z1 * n + x0];
  const h11 = field.heights[z1 * n + x1];
  const a = h00 + (h10 - h00) * tx;
  const b = h01 + (h11 - h01) * tx;
  return a + (b - a) * tz;
}

export type AuthoredRockKind = 'outcrop' | 'boulder' | 'stone';

export interface AuthoredRock {
  kind: AuthoredRockKind;
  /** World metres. */
  x: number;
  z: number;
  /** Rough diameter in world metres. */
  size: number;
  /** Radians. */
  yaw: number;
}

const ROCK_KINDS: readonly AuthoredRockKind[] = ['outcrop', 'boulder', 'stone'];

/**
 * Unpack `AuthoredHeightField.rocks`: per rock, x and z as little-endian 16-bit fractions of the map, the
 * size in 2.5 cm steps, then the kind (top two bits) and the yaw in 64 steps.
 */
export function decodeAuthoredRocks(field: AuthoredHeightField): AuthoredRock[] {
  const bytes = field.rocks;
  if (!bytes) return [];
  const out: AuthoredRock[] = [];
  for (let i = 0; i + 6 <= bytes.length; i += 6) {
    const kind = ROCK_KINDS[bytes[i + 5]! >> 6];
    if (!kind) continue;
    out.push({
      kind,
      x: ((bytes[i]! | (bytes[i + 1]! << 8)) / 65535) * field.worldSize,
      z: ((bytes[i + 2]! | (bytes[i + 3]! << 8)) / 65535) * field.worldSize,
      size: bytes[i + 4]! / 40,
      yaw: ((bytes[i + 5]! & 63) / 64) * Math.PI * 2,
    });
  }
  return out;
}
