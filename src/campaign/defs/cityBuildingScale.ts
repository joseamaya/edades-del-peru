import { BuildingKind } from '../../core/types';

/**
 * How much larger than its kind each building of the pre-Inca living cities stands (`MissionDef.buildingScale`).
 * The seat leads the dwellings, and the stores and workshops read among them from the opening camera; none comes
 * near the size of a temple or a huaca. The sizes are the game's.
 * They change where units walk, so a new value needs a new `REPLAY_VERSION` (100 covers the present ones).
 */
export const CITY_BUILDING_SCALE: Partial<Record<BuildingKind, number>> = {
  [BuildingKind.CENTER]: 1.5,
  [BuildingKind.HOUSE]: 1.12,
  [BuildingKind.MILL]: 1.22,
  [BuildingKind.SAWMILL]: 1.22,
  [BuildingKind.SMELTER]: 1.22,
  [BuildingKind.INSTITUTE]: 1.22,
  [BuildingKind.ARSENAL]: 1.22,
  [BuildingKind.BARRACKS]: 1.22,
  [BuildingKind.MARKET]: 1.22,
  [BuildingKind.FIRE_ALTAR]: 1.22,
};
