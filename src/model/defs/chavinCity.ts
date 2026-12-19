import { layoutBlockers, type ArchFootprint, type ArchPlacement } from './architectureKit';
import type { SiteBlocker, SiteKeepoutRect } from './sites';
import type { SitePhasePlan } from './sitePhases';
import type { HeritageBuildingId } from './heritage';
import { CHAVIN_HEIGHTMAP_WORLD_SIZE } from './chavinHeightmap';

/**
 * The site grows from a community with no monument to the monumental centre, following the five-stage
 * model of Kembel (2001, 2008) compressed into playable phases: Separate Mound, Expansion, Consolidation,
 * Black and White, Support. The names are the game's, not Kembel's phase labels, and the exact sequence is
 * a synthesis (docs/historia/campanas/chavin.md).
 */
export const CHAVIN_PHASE_PLAN: SitePhasePlan = {
  phases: [
    'community',
    'separate_mound',
    'expansion',
    'consolidation',
    'plazas',
    'black_white',
    'apogee',
    'support',
    'decline',
  ],
  initial: 'community',
};

/**
 * World size of the m2 transect map: 320 m since the Caral-quality pass. The heightfield, the river, the
 * fords and every position were authored on a 256 m transect and stretch by `CHAVIN_STRETCH`, so the
 * valley gains room while the temples and the kit offsets keep their size.
 */
export const CHAVIN_MAP_SIZE = 320;
export const CHAVIN_TRANSECT_SIZE = CHAVIN_HEIGHTMAP_WORLD_SIZE;
export const CHAVIN_STRETCH = CHAVIN_MAP_SIZE / CHAVIN_TRANSECT_SIZE;

/** The former 192 m frame sits at the centre of the transect (256), so every site-local point moves 32 m. */
const CHAVIN_SITE_SHIFT = 32;

/** Shift a point from the former 192 m site frame into the transect and stretch it onto the 320 m map. */
export function chavinPoint<T extends { x: number; z: number }>(p: T): T {
  return {
    ...p,
    x: (p.x + CHAVIN_SITE_SHIFT) * CHAVIN_STRETCH,
    z: (p.z + CHAVIN_SITE_SHIFT) * CHAVIN_STRETCH,
  };
}

/** Stretch a distance across the transect (a reach, a river's width) onto the 320 m map. */
export const chavinLength = (metres: number) => metres * CHAVIN_STRETCH;

/** Re-normalise a keepout from the former 192 m frame, keeping its metres and moving it with the site. */
export function chavinKeepout(r: SiteKeepoutRect): SiteKeepoutRect {
  // The keepout is normalised against the 256 m transect, like Caral's, so the reserved footprint keeps
  // the site's share of the map when the transect stretches onto 320 m.
  const k = 192 / CHAVIN_TRANSECT_SIZE;
  return {
    x: (r.x * 192 + CHAVIN_SITE_SHIFT) / CHAVIN_TRANSECT_SIZE,
    z: (r.z * 192 + CHAVIN_SITE_SHIFT) / CHAVIN_TRANSECT_SIZE,
    rx: r.rx * k,
    rz: r.rz * k,
  };
}

const HALF_PI = Math.PI / 2;
/** Yaw that turns a kit piece (front +Z, south) to face east (+X), west (-X) or north (-Z). */
const FACE_EAST = HALF_PI;
const FACE_WEST = -HALF_PI;
const FACE_NORTH = Math.PI;
const ONE: [number, number, number] = [1, 1, 1];

/**
 * The ceremonial centre in the 192 m site frame (x east, z south; the Wacheqsa runs north of the terrace and
 * the Mosna past its east flank). The final plan follows the documented arrangement (Rick 1998, Kembel 2001,
 * docs/historia/campanas/chavin.md), compressed for the game:
 *
 * - Edificio B is the early mound and the Lanzón gallery; the U-shaped platforms of the Expansion stage
 *   surround the open atrium.
 * - The Circular Plaza, the Plaza Mayor and the Portada belong to the late Black and White stage (Kembel;
 *   the Circular Plaza's date is debated), and Edificio A is the late Building A axis.
 * - Dwellings stand around the centre (residential sectors are documented; their plan is not).
 *
 * The traditional "Old Temple / New Temple" division is not the act sequence: the mission builds the stages
 * of the site model in order (CHAVIN_PHASE_PLAN).
 */
export const CHAVIN_TEMPLE_B = chavinPoint({ x: 84, z: 80 });
export const CHAVIN_PLAZA_CIRCULAR = chavinPoint({ x: 106, z: 80 });
export const CHAVIN_WING_NORTH = chavinPoint({ x: 97, z: 67 });
export const CHAVIN_WING_SOUTH = chavinPoint({ x: 97, z: 93 });
export const CHAVIN_TEMPLE_A = chavinPoint({ x: 97, z: 102 });
export const CHAVIN_PORTADA = chavinPoint({ x: 108, z: 102 });
export const CHAVIN_PLAZA_MAYOR = chavinPoint({ x: 122, z: 102 });
/** The gallery mouths on Edificio B's plaza front, beside its stair. */
export const CHAVIN_GALLERY = chavinPoint({ x: 92.5, z: 80 });

/**
 * Kit piece footprints in model space (+Z front), from the export manifests; stairs stay walkable. A temple is
 * keyed by its foundation piece (the placement's base asset): the finished temple stands on the same ground.
 */
const FOOTPRINT: Record<string, ArchFootprint> = {
  edificio_b_foundation: { minX: -9, maxX: 9, minZ: -8, maxZ: 8 },
  wing_foundation: { minX: -8, maxX: 8, minZ: -4, maxZ: 4 },
  edificio_a_foundation: { minX: -13, maxX: 13, minZ: -9, maxZ: 9 },
  portada: { minX: -5, maxX: 5, minZ: -2, maxZ: 1.4 },
  house: { minX: -2.8, maxX: 2.8, minZ: -2.3, maxZ: 2.3 },
  house_long: { minX: -4.4, maxX: 4.4, minZ: -2.3, maxZ: 2.3 },
  camp_ramada: { minX: -2.2, maxX: 2.2, minZ: -1.8, maxZ: 1.8 },
  stone_yard: { minX: -2.6, maxX: 2.6, minZ: -1.3, maxZ: 1.3 },
  fair_ramada: { minX: -2.4, maxX: 2.4, minZ: -1.9, maxZ: 1.9 },
};

const TEMPLES: readonly ArchPlacement[] = [
  {
    asset: 'edificio_b_foundation',
    phaseAssets: { consolidation: 'edificio_b' },
    ...CHAVIN_TEMPLE_B,
    rotY: FACE_EAST,
    scale: ONE,
    grows: true,
    since: 'separate_mound',
  },
  {
    asset: 'wing_foundation',
    phaseAssets: { expansion: 'wing' },
    ...CHAVIN_WING_NORTH,
    rotY: 0,
    scale: ONE,
    grows: true,
    since: 'expansion',
  },
  // The south wing is built over by the late Building A axis.
  {
    asset: 'wing_foundation',
    phaseAssets: { expansion: 'wing' },
    ...CHAVIN_WING_SOUTH,
    rotY: FACE_NORTH,
    scale: ONE,
    grows: true,
    since: 'expansion',
    until: 'black_white',
  },
  { asset: 'plaza_circular', ...CHAVIN_PLAZA_CIRCULAR, rotY: FACE_EAST, scale: ONE, since: 'plazas' },
  {
    asset: 'edificio_a_foundation',
    phaseAssets: { apogee: 'edificio_a' },
    ...CHAVIN_TEMPLE_A,
    rotY: FACE_EAST,
    scale: ONE,
    grows: true,
    since: 'black_white',
  },
  { asset: 'portada', ...CHAVIN_PORTADA, rotY: FACE_EAST, scale: ONE, grows: true, since: 'black_white' },
  { asset: 'plaza_mayor', ...CHAVIN_PLAZA_MAYOR, rotY: FACE_WEST, scale: ONE, since: 'black_white' },
];

/** The masons' camps: one beside the Old Temple while it goes up, one beside the New Temple. */
export const CHAVIN_OLD_CAMP = { yard: chavinPoint({ x: 76, z: 96 }), wall: chavinPoint({ x: 81.5, z: 90.6 }) };
export const CHAVIN_NEW_CAMP = { yard: chavinPoint({ x: 80, z: 106 }), wall: chavinPoint({ x: 87.4, z: 104 }) };

const CAMPS: readonly ArchPlacement[] = [
  {
    asset: 'stone_yard',
    ...CHAVIN_OLD_CAMP.yard,
    rotY: 0.3,
    scale: ONE,
    since: 'community',
    until: 'consolidation',
  },
  {
    asset: 'camp_ramada',
    ...chavinPoint({ x: 70, z: 99 }),
    rotY: -0.2,
    scale: ONE,
    since: 'community',
    until: 'consolidation',
  },
  {
    asset: 'stone_yard',
    ...CHAVIN_NEW_CAMP.yard,
    rotY: -0.4,
    scale: ONE,
    since: 'black_white',
    until: 'apogee',
  },
  {
    asset: 'camp_ramada',
    ...chavinPoint({ x: 74, z: 111 }),
    rotY: 0.25,
    scale: ONE,
    since: 'black_white',
    until: 'apogee',
  },
  // The Support stage is documented as maintenance work: the yard and ramada return to the old
  // temple flank while the community repairs what stands.
  {
    asset: 'stone_yard',
    ...CHAVIN_OLD_CAMP.yard,
    rotY: 0.3,
    scale: ONE,
    since: 'support',
    until: 'decline',
  },
  {
    asset: 'camp_ramada',
    ...chavinPoint({ x: 70, z: 99 }),
    rotY: -0.2,
    scale: ONE,
    since: 'support',
    until: 'decline',
  },
];

/** Dwellings: x, z in the 192 m frame, yaw, and the long two-room house. Positions are a game abstraction. */
const HOUSES: readonly [number, number, number, boolean][] = [
  // West of the Old Temple, facing the temple.
  [62, 64, FACE_EAST + 0.1, false],
  [60, 73, FACE_EAST - 0.15, true],
  [64, 83, FACE_EAST + 0.2, false],
  [59, 92, FACE_EAST - 0.05, false],
  [68, 70, FACE_EAST + 0.3, false],
  // Along the Huachecsa, north of the wings, facing the plaza.
  [84, 57, 0.1, true],
  [97, 56, -0.15, false],
  [108, 57, 0.2, false],
  [119, 58, -0.1, true],
  [128, 66, FACE_WEST + 0.4, false],
  // South-east, past the Plaza Mayor.
  [126, 124, FACE_NORTH - 0.1, false],
  [134, 117, FACE_WEST - 0.2, false],
  [100, 126, FACE_NORTH + 0.15, true],
  // La Banda, across the Mosna: on its flat east bank, about 13 m from the centreline (the site frame lands
  // at (source + 32) × 1.25, so the old x 160 sat on the temple bank, and x 172-175 stood in the channel).
  [178, 76, FACE_WEST + 0.1, false],
  [180, 88, FACE_WEST - 0.2, true],
  [179, 101, FACE_WEST + 0.25, false],
];

const DWELLINGS: readonly ArchPlacement[] = HOUSES.map(([x, z, rotY, long]) => ({
  asset: long ? 'house_long' : 'house',
  ...chavinPoint({ x, z }),
  rotY,
  scale: ONE,
}));

/** The pilgrimage fair's ramadas on the open ground east of the Plaza Circular, raised at the apogee. */
const FAIR: readonly ArchPlacement[] = (
  [
    [124, 72, 0.2],
    [131, 79, -0.35],
    [121, 91, 0.5],
    [134, 92, -0.1],
  ] as const
).map(([x, z, rotY]) => ({
  asset: 'fair_ramada',
  ...chavinPoint({ x, z }),
  rotY,
  scale: ONE,
  since: 'apogee',
  until: 'decline',
}));

export const CHAVIN_CITY_LAYOUT: readonly ArchPlacement[] = [...TEMPLES, ...CAMPS, ...DWELLINGS, ...FAIR];

/** One source for what is drawn and what blocks: every piece with a footprint blocks its turned bounds. */
export const CHAVIN_CITY_BLOCKERS: readonly SiteBlocker[] = layoutBlockers(CHAVIN_CITY_LAYOUT, FOOTPRINT);

/** Phase from which each heritage card stands; omitted cards stand from the opening. */
export const CHAVIN_HERITAGE_SINCE: Partial<Record<HeritageBuildingId, string>> = {
  // The Edificio B card is the community's first monumental project: it stands before the mound is raised.
  chavin_edificio_b: 'community',
  chavin_galeria: 'separate_mound',
  chavin_plaza_circular: 'plazas',
  chavin_edificio_a: 'black_white',
  chavin_portada: 'black_white',
  // The drainage gate is part of the terrace from the start; Act II unlocks it.
  chavin_canal: 'community',
};

/**
 * The presentation-only crews (rigs, never units): masons carrying stone from each camp's yard to its temple
 * wall while that temple goes up, and pilgrims walking from the Mosna ford to the Plaza Circular while the
 * centre receives them.
 */
export const CHAVIN_CREWS = {
  oldTemple: {
    route: [CHAVIN_OLD_CAMP.yard, CHAVIN_OLD_CAMP.wall],
    stations: [
      { ...chavinPoint({ x: 77.2, z: 94.8 }), yaw: Math.PI },
      { ...chavinPoint({ x: 80.5, z: 90.3 }), yaw: FACE_EAST },
    ],
    phases: { separate_mound: 6, expansion: 6, consolidation: 6, support: 4 } as Record<string, number>,
  },
  newTemple: {
    route: [CHAVIN_NEW_CAMP.yard, CHAVIN_NEW_CAMP.wall],
    stations: [
      { ...chavinPoint({ x: 81.2, z: 104.6 }), yaw: FACE_EAST },
      { ...chavinPoint({ x: 87, z: 101.5 }), yaw: FACE_EAST },
    ],
    phases: { black_white: 6, apogee: 6 } as Record<string, number>,
  },
  pilgrims: {
    // From the ford over the Mosna, west along the terrace's north edge, into the Plaza Circular's east stair.
    route: [
      chavinPoint({ x: 146, z: 118 }),
      chavinPoint({ x: 138, z: 104 }),
      chavinPoint({ x: 128, z: 86 }),
      chavinPoint({ x: 117, z: 80 }),
      chavinPoint({ x: 108, z: 80 }),
    ],
    stations: [] as { x: number; z: number; yaw: number }[],
    // The pilgrims are a consequence of the centre's growth: none walk to the plaza before it exists.
    phases: {
      plazas: 4,
      black_white: 8,
      apogee: 12,
    } as Record<string, number>,
  },
} as const;
