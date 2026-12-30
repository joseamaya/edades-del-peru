import { JUNTA_CUSCO } from './juntaValley';
import { LIMA_1821_CITY } from './lima1821Valley';
import type { SiteBlocker } from './sites';

/**
 * Authored layout of the colonial sites (Lima 1821, Cusco 1814). Positions are world metres; the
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
  readonly houses: readonly ColonialHouse[];
  readonly stalls: readonly ColonialStall[];
  readonly well: { x: number; z: number };
}

/** Offsets from the plaza of El cerco de Lima. */
const fromLima = <T extends { x: number; z: number }>(points: readonly T[]): T[] =>
  points.map((p) => ({ ...p, x: LIMA_1821_CITY.x + p.x, z: LIMA_1821_CITY.z + p.z }));

export const LIMA_1821_COLONIAL: ColonialLayout = {
  center: LIMA_1821_CITY,
  // The neighbourhood east of the kit's manzanas: two rows facing a lane, on the south bank.
  houses: fromLima([
    { x: 60, z: -12, w: 4.2, d: 3.6, h: 3.1, ry: 0.05 },
    { x: 60, z: 0, w: 4.6, d: 4, h: 3.5, ry: -0.04 },
    { x: 60, z: 12, w: 4.2, d: 3.6, h: 3.1, ry: 0.02 },
    { x: 69, z: -12, w: 4.6, d: 4, h: 3.5, ry: 0.08 },
    { x: 69, z: 0, w: 4.2, d: 3.6, h: 3.1, ry: -0.06 },
    { x: 69, z: 12, w: 4.6, d: 4, h: 3.5, ry: -0.03 },
  ]),
  stalls: fromLima([
    { x: -8, z: -6, ry: 0.2 },
    { x: 8, z: -6, ry: -0.2 },
    { x: -8, z: 6, ry: -0.15 },
    { x: 8, z: 6, ry: 0.15 },
  ]),
  well: fromLima([{ x: 0, z: 9 }])[0]!,
};

export const CUSCO_COLONIAL: ColonialLayout = {
  center: JUNTA_CUSCO,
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
