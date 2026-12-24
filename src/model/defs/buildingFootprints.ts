import { BuildingKind, CivId, type Era } from '../../core/types';
import type { Obstacle } from '../../game/Pathfinding';
import { getBuildingStats } from './buildings';

/** Ground plan of a drawn building: its walls (m) and how far their centre sits from the building's origin. */
export interface BuildingFootprint {
  w: number;
  d: number;
  x?: number;
  z?: number;
}

/**
 * Buildings whose authored model is wider than the round obstacle its size gives (`size * 0.6`): with the
 * circle, a walker cut through the corner of the compound. Measured on the models between 0.25 and 1.8 m high;
 * a dwelling that grows takes the plan of its larger stages from the start.
 */
const FOOTPRINTS: Partial<Record<CivId, Partial<Record<BuildingKind, BuildingFootprint>>>> = {
  [CivId.CARAL]: {
    [BuildingKind.CENTER]: { w: 6.5, d: 4.9, x: 0.3, z: 0.5 },
    [BuildingKind.HOUSE]: { w: 4, d: 3.2 },
    [BuildingKind.MILL]: { w: 4.2, d: 3.4 },
    [BuildingKind.FIRE_ALTAR]: { w: 3.8, d: 4, z: -0.2 },
    [BuildingKind.SAWMILL]: { w: 3.7, d: 2.5, z: -0.3 },
    [BuildingKind.SMELTER]: { w: 4.1, d: 2.5 },
  },
  [CivId.CHAVIN]: {
    [BuildingKind.CENTER]: { w: 6.5, d: 5.6 },
    [BuildingKind.HOUSE]: { w: 4.1, d: 3.6, z: 0.1 },
    [BuildingKind.INSTITUTE]: { w: 4.6, d: 3.7 },
    [BuildingKind.SAWMILL]: { w: 3.8, d: 3.1 },
    [BuildingKind.SMELTER]: { w: 3.7, d: 3.1 },
    [BuildingKind.MILL]: { w: 3.8, d: 3.7 },
    [BuildingKind.MARKET]: { w: 5.3, d: 4.6 },
  },
  [CivId.MOCHE]: {
    [BuildingKind.CENTER]: { w: 6.5, d: 5.6 },
    [BuildingKind.HOUSE]: { w: 3.7, d: 3.2 },
    [BuildingKind.MILL]: { w: 4.1, d: 3.4 },
    [BuildingKind.SAWMILL]: { w: 3.8, d: 3.2 },
    [BuildingKind.SMELTER]: { w: 3.8, d: 3.2 },
    [BuildingKind.BARRACKS]: { w: 4.7, d: 4.3 },
    [BuildingKind.ARSENAL]: { w: 3.8, d: 3.2 },
    [BuildingKind.MARKET]: { w: 5.4, d: 4.6 },
  },
  [CivId.WARI]: {
    [BuildingKind.CENTER]: { w: 6.6, d: 6.6 },
    [BuildingKind.HOUSE]: { w: 3.7, d: 3.7 },
    [BuildingKind.MILL]: { w: 3.9, d: 3.9 },
    [BuildingKind.MARKET]: { w: 5.2, d: 5.2 },
    [BuildingKind.INSTITUTE]: { w: 4.7, d: 3.9 },
    [BuildingKind.SAWMILL]: { w: 4.4, d: 3.6 },
    [BuildingKind.SMELTER]: { w: 4.9, d: 3.9 },
  },
};

/** What the pathfinder walks around for a building standing at (x, z). */
export function buildingObstacle(
  kind: BuildingKind,
  era: Era,
  civ: CivId | undefined,
  x: number,
  z: number,
  scale = 1,
): Obstacle {
  const plan = civ && FOOTPRINTS[civ]?.[kind];
  if (!plan) return { x, z, radius: getBuildingStats(kind, era).size * 0.6 * scale };
  return {
    x: x + (plan.x ?? 0) * scale,
    z: z + (plan.z ?? 0) * scale,
    w: plan.w * scale,
    d: plan.d * scale,
    byCentre: true,
  };
}
