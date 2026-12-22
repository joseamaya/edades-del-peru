import { UnitKind } from '../core/types';
import { unitClassFor } from '../model/defs/units';

/**
 * People on foot walk this much faster than the mission's `unitSpeedScale`: at `CAMPAIGN_PACE` they cover 3.1–3.9 m
 * a real second, a brisk walk. A mount, a gun and a llama train keep the mission's own pace.
 */
const FOOT_SPEED = 1.15;
/** A loaded worker keeps the plain walk. */
export const CAMPAIGN_LOADED_PACE = 1 / FOOT_SPEED;
/** Top speed of a scout, 6 m a real second: it used to outrun Age of Empires IV's mounted one. */
const SCOUT_TOP_SPEED = 4;

/** Speed of a unit in a mission, from its era's speed and the mission's scale. */
export function campaignSpeed(kind: UnitKind, base: number, missionScale: number): number {
  const speed = base * missionScale;
  if (kind === UnitKind.SCOUT) return Math.min(speed, SCOUT_TOP_SPEED);
  const cls = unitClassFor(kind);
  const afoot = cls !== 'cavalry' && cls !== 'siege' && kind !== UnitKind.CARAVAN;
  return afoot ? speed * FOOT_SPEED : speed;
}
