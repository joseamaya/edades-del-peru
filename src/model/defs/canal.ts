import { distanceToPath } from '../../util/math';

/** Default water width for an authored canal in world units. */
export const DEFAULT_CANAL_WIDTH = 2.2;
/** Distance from the channel centreline where the irrigation bonus fades out (m). */
export const CANAL_IRRIGATION_REACH = 2.5;
/** Channel is dry (and its stone plug back in place) from this drought level. */
export const CANAL_DRY_DROUGHT = 0.35;
/** The summer flood (sierra rains) fills the channel from this wet-season level. */
export const CANAL_WET_FLOW = 0.35;
/** Extra bed width beyond the water ribbon (m). */
export const CANAL_BED_EXTRA = 1;
/** Width of each earth berm (m). */
export const CANAL_BANK_WIDTH = 0.6;
/** Margin kept free of props and resources beyond the bank edge (m). */
export const CANAL_PROP_MARGIN = 2.5;

/** Half the length of canal a crossing of slabs spans (m). */
export const CANAL_CROSSING_HALF = 1.45;
/** Beyond the water's edge people still step in the channel (m). */
const CANAL_WADE_MARGIN = 0.25;

/** Whether a point is in the water of a canal, away from the crossings laid over it. */
export function wadesCanal(
  path: readonly { x: number; z: number }[],
  width: number,
  crossings: readonly { x: number; z: number }[],
  x: number,
  z: number,
): boolean {
  const reach = width / 2 + CANAL_WADE_MARGIN;
  if (distanceToPath(x, z, path) >= reach) return false;
  return !crossings.some((c) => Math.hypot(c.x - x, c.z - z) < Math.hypot(reach, CANAL_CROSSING_HALF));
}

/** Half-width from the trace to the outer edge of the earth berms. */
export function canalEdgeHalfWidth(width: number): number {
  return width / 2 + CANAL_BANK_WIDTH * 1.5;
}

/** Irrigation strength (0..1) at a point, from its distance to the authored channel. */
export function canalIrrigationAt(
  path: readonly { x: number; z: number }[],
  x: number,
  z: number,
  reach = CANAL_IRRIGATION_REACH,
): number {
  return Math.max(0, 1 - distanceToPath(x, z, path) / reach);
}
