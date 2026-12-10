import { MOCHE_HEIGHTMAP_WORLD_SIZE } from './mocheHeightmap';
import { siteComposition } from './siteComposition';

/** The Moche mission runs on 320 m since the Caral-quality pass (model-mission-pattern.md §3). */
export const MOCHE_MAP_SIZE = 320;
/** The heightfield, the river and the kit were authored on the 256 m transect; stretch it onto the map. */
export const MOCHE_TRANSECT_SIZE = MOCHE_HEIGHTMAP_WORLD_SIZE;
export const MOCHE_STRETCH = MOCHE_MAP_SIZE / MOCHE_TRANSECT_SIZE;

const composition = siteComposition(MOCHE_MAP_SIZE);

export const MOCHE_COMPOSITION_SCALE = composition.scale;

/** Scale a length in the former 192 m site frame into the 320 m map. */
export const mocheLength = composition.length;

/** Move a point from the former 192 m site frame into the 320 m map. */
export const mochePoint = composition.point;

/** Move a point authored on the 256 m transect (the city kit and the heightfield) onto the 320 m map. */
export function mocheTransectPoint<T extends { x: number; z: number }>(p: T): T {
  return { ...p, x: p.x * MOCHE_STRETCH, z: p.z * MOCHE_STRETCH };
}

/** Stretch a distance authored on the 256 m transect onto the 320 m map. */
export const mocheTransectLength = (metres: number) => metres * MOCHE_STRETCH;
