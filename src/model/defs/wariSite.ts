import { WARI_HEIGHTMAP_WORLD_SIZE } from './wariHeightmap';

/**
 * The Wari model mission runs on a 320 m map since the Caral-quality redesign
 * (`model-mission-pattern.md` §3). The heightfield, the roads and the places were authored on the
 * 256 m transect and stretch by `WARI_STRETCH`, so the territory gains room while the monuments, the
 * houses and the kit offsets around each anchor keep their size (the Caral recipe).
 */
export const WARI_MAP_SIZE = 320;
export const WARI_TRANSECT_SIZE = WARI_HEIGHTMAP_WORLD_SIZE;
export const WARI_STRETCH = WARI_MAP_SIZE / WARI_TRANSECT_SIZE;

/** Stretch a point authored on the 256 m transect onto the 320 m map. */
export const wariTransectPoint = <T extends { x: number; z: number }>(p: T): T => ({
  ...p,
  x: p.x * WARI_STRETCH,
  z: p.z * WARI_STRETCH,
});

/** Stretch a distance authored on the 256 m transect onto the 320 m map. */
export const wariTransectLength = (metres: number) => metres * WARI_STRETCH;

/**
 * The capital's kit was authored in the former 192 m site frame; the mission samples it on the 320 m
 * map, so the composition scale is 320 / 192.
 */
export const WARI_COMPOSITION_SCALE = WARI_MAP_SIZE / 192;

/** Scale a length in the former 192 m site frame into the 320 m map. */
export const wariLength = (metres: number) => metres * WARI_COMPOSITION_SCALE;

/** Move a point from the former 192 m site frame into the 320 m map. */
export const wariPoint = <T extends { x: number; z: number }>(p: T): T => ({
  ...p,
  x: p.x * WARI_COMPOSITION_SCALE,
  z: p.z * WARI_COMPOSITION_SCALE,
});
