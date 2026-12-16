import { distanceToSegment } from '../util/math';

/** An authored mission road in world metres: the centreline the caravan follows. */
export interface RoadSegment {
  from: { x: number; z: number };
  to: { x: number; z: number };
}

/** How far from the centreline a caravan still counts as walking the road (m). */
export const ROAD_REACH = 4;
/** Caravan speed multiplier while it walks an authored road. */
export const ROAD_SPEED_FACTOR = 1.25;

/**
 * Speed multiplier for a caravan at (x, z): the authored roads are the state's infrastructure, so a
 * caravan on one moves faster. Off every road it keeps its normal speed.
 */
export function roadSpeedFactor(segments: readonly RoadSegment[], x: number, z: number): number {
  for (const segment of segments) {
    if (distanceToSegment(x, z, segment.from, segment.to) <= ROAD_REACH) return ROAD_SPEED_FACTOR;
  }
  return 1;
}
