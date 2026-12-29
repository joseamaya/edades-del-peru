import { JUNTA_CUSCO } from './juntaValley';
import { LIMA_1821_CITY } from './lima1821Valley';
import type { SiteBlocker } from './sites';

/**
 * Authored layout of the colonial sites (Lima 1535, Cusco 1814). Positions are world metres; the
 * renderer draws them and `sites.ts` derives the blockers from the same data.
 */
export interface ColonialHouse {
  readonly x: number;
  readonly z: number;
  readonly w: number;
  readonly d: number;
  readonly h: number;
  readonly ry: number;
}

export interface ColonialStall {
  readonly x: number;
  readonly z: number;
  readonly ry: number;
}

export interface ColonialLayout {
  readonly center: { x: number; z: number };
  readonly traza: readonly ColonialHouse[];
  readonly houses: readonly ColonialHouse[];
  readonly stalls: readonly ColonialStall[];
  readonly well: { x: number; z: number };
  /** Plots the player must build on: the kit leaves them empty and the traza marks them. */
  readonly reserved?: readonly { x: number; z: number; w: number; d: number }[];
}

export const LIMA_COLONIAL: ColonialLayout = {
  center: { x: 90, z: 150 },
  // The traced plaza: provisional shelters and cord lines before the cabildo is raised.
  traza: [
    { x: 78, z: 140, w: 3.4, d: 3, h: 2.1, ry: 0.2 },
    { x: 102, z: 158, w: 3.4, d: 3, h: 2.1, ry: -0.25 },
    { x: 100, z: 139, w: 3.4, d: 3, h: 2.1, ry: 0.1 },
  ],
  // The neighbourhood east of the kit's manzanas: two rows facing a lane, on the south bank (the Rímac
  // runs north of the city) and clear of the camp route from the south-west.
  houses: [
    { x: 150, z: 138, w: 4.2, d: 3.6, h: 3.1, ry: 0.05 },
    { x: 150, z: 150, w: 4.6, d: 4, h: 3.5, ry: -0.04 },
    { x: 150, z: 162, w: 4.2, d: 3.6, h: 3.1, ry: 0.02 },
    { x: 159, z: 138, w: 4.6, d: 4, h: 3.5, ry: 0.08 },
    { x: 159, z: 150, w: 4.2, d: 3.6, h: 3.1, ry: -0.06 },
    { x: 159, z: 162, w: 4.6, d: 4, h: 3.5, ry: -0.03 },
  ],
  stalls: [
    { x: 82, z: 144, ry: 0.2 },
    { x: 98, z: 144, ry: -0.2 },
    { x: 82, z: 156, ry: -0.15 },
    { x: 98, z: 156, ry: 0.15 },
  ],
  well: { x: 90, z: 159 },
  // The cabildo plot south of the plaza: the kit omits its cabildo for the Lima mission.
  reserved: [{ x: 90, z: 168.5, w: 16, d: 9 }],
};

/** The same city on El cerco de Lima's own map. */
const shiftLima = <T extends { x: number; z: number }>(points: readonly T[]): T[] =>
  points.map((p) => ({ ...p, x: p.x + LIMA_1821_CITY.x - 90, z: p.z + LIMA_1821_CITY.z - 150 }));
export const LIMA_1821_COLONIAL: ColonialLayout = {
  center: LIMA_1821_CITY,
  traza: [],
  houses: shiftLima(LIMA_COLONIAL.houses),
  stalls: shiftLima(LIMA_COLONIAL.stalls),
  well: shiftLima([LIMA_COLONIAL.well])[0]!,
};

export const CUSCO_COLONIAL: ColonialLayout = {
  center: JUNTA_CUSCO,
  traza: [],
  // East of the kit's manzanas, clear of the camp route from the south-west.
  houses: [
    { x: 154, z: 50, w: 4.2, d: 3.6, h: 3.2, ry: 0.03 },
    { x: 154, z: 62, w: 4.6, d: 4, h: 3.6, ry: -0.03 },
    { x: 154, z: 74, w: 4.2, d: 3.6, h: 3.2, ry: -0.02 },
    { x: 163, z: 50, w: 4.6, d: 4, h: 3.6, ry: 0.04 },
    { x: 163, z: 62, w: 4.2, d: 3.6, h: 3.2, ry: 0.06 },
    { x: 163, z: 74, w: 4.6, d: 4, h: 3.6, ry: -0.05 },
  ],
  stalls: [
    { x: 84, z: 57, ry: 0.2 },
    { x: 100, z: 57, ry: -0.2 },
    { x: 84, z: 67, ry: -0.15 },
    { x: 100, z: 67, ry: 0.15 },
  ],
  well: { x: 92, z: 69 },
};

export const COLONIAL_LAYOUTS = {
  lima_site: LIMA_COLONIAL,
  lima_1821_site: LIMA_1821_COLONIAL,
  cusco_junta_site: CUSCO_COLONIAL,
} as const;

/**
 * Blockers for the procedural houses the colonial life draws beside the kit: near-square plots, so the
 * authored width and depth are their footprint (the small yaw is left out of the AABB on purpose). `since`
 * ties them to the phase in which the houses are drawn, so a founding mission does not collide with
 * unbuilt houses.
 */
export function colonialHouseBlockers(layout: ColonialLayout, since?: string): SiteBlocker[] {
  return layout.houses.map((house) => ({
    x: house.x,
    z: house.z,
    w: house.w,
    d: house.d,
    ...(since ? { since } : {}),
  }));
}
