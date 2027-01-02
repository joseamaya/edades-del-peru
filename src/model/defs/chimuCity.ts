import { layoutBlockers, type ArchPlacement } from './architectureKit';
import {
  CHIMU_CAPTIVES,
  CHIMU_FORTRESS,
  CHIMU_TENTS,
  CHIMU_CAMP,
  CHIMU_ALLIES_CAMP,
  CHIMU_SANTA_CAMP,
} from './chimuSite';
import { fieldCampBlockers, fieldCampPeople } from './fieldCamp';
import { MOCHE_KIT_FOOTPRINTS } from './mocheCity';
import type { SitePhasePlan } from './sitePhases';
import type { SiteBlocker } from './sites';

/**
 * Chan Chan, the villages of the three valleys on the way and the fortress of Paramonga (`m6_chimu_inca`),
 * from the north-coast adobe kit (`scripts/blender/build_moche_architecture_kit.py`). A representative
 * massing, not a survey. The phases follow the war:
 * - `chimor`: the kingdom at peace with itself, its people in the fields.
 * - `cautivos`: Huarmey taken, its people held between the village and the river.
 * - `llevados` / `libres`: what the player decided about them.
 * - `valles`: the lord of Chimu has called up the men of all his valleys; nobody works the land.
 * - `rendicion`: the surrender, and the crews at the new acequia.
 * - `fortaleza`: the fortress of Paramonga stands as the trophy of the war (Garcilaso, VI, 33).
 */
export const CHIMU_PHASE_PLAN: SitePhasePlan = {
  phases: ['chimor', 'cautivos', 'llevados', 'libres', 'valles', 'rendicion', 'fortaleza'],
  initial: 'chimor',
};

const ONE: [number, number, number] = [1, 1, 1];
const HALF_PI = Math.PI / 2;
/** Yaw that turns a kit piece (front +Z, south) to face west, east or north. */
const FACE_WEST = -HALF_PI;
const FACE_EAST = HALF_PI;
const FACE_NORTH = Math.PI;

/**
 * Three ciudadelas side by side with a street between each pair. Each is a walled rectangle with its single
 * doorway in the north wall; the real ones are several hundred metres long and there were nine or ten of them.
 */
const NORTH_Z = 16;
const WALL_STEP = 12;
const SOUTH_Z = NORTH_Z + 3 * WALL_STEP;
/** Side walls stand this far from the axis, clear of the wall ends. */
const SIDE = 19.2;
/** The axes of the west, the central and the east ciudadela. */
export const CHIMU_CIUDADELAS = [94, 138, 182] as const;
const [WEST_X, CENTRE_X, EAST_X] = CHIMU_CIUDADELAS;

/** The central ciudadela's audiencias: the lord's seat. */
export const CHIMU_CITY_ANCHOR = { x: CENTRE_X, z: 35 } as const;
/** The walkable point between the burial platform and the pool; the site anchor and camera frame read from it. */
export const CHIMU_SITE_ANCHOR = { x: CENTRE_X, z: CHIMU_CITY_ANCHOR.z + 10 } as const;
export const CHIMU_CIUDADELA_GATE = { x: CENTRE_X, z: NORTH_Z } as const;

/** The walls of a ciudadela, its doorway in the north one. */
function perimeter(cx: number): ArchPlacement[] {
  const wall = (x: number, z: number, rotY: number): ArchPlacement => ({
    asset: 'ciudadela_wall',
    x,
    z,
    rotY,
    scale: ONE,
  });
  return [
    wall(cx - WALL_STEP, NORTH_Z, FACE_NORTH),
    { asset: 'ciudadela_gate', x: cx, z: NORTH_Z, rotY: FACE_NORTH, scale: ONE },
    wall(cx + WALL_STEP, NORTH_Z, FACE_NORTH),
    ...[-WALL_STEP, 0, WALL_STEP].map((dx) => wall(cx + dx, SOUTH_Z, 0)),
    ...[0.5, 1.5, 2.5].flatMap((k) => [
      wall(cx - SIDE, NORTH_Z + k * WALL_STEP, FACE_WEST),
      wall(cx + SIDE, NORTH_Z + k * WALL_STEP, FACE_EAST),
    ]),
  ];
}

/**
 * The inside of a ciudadela, in the three sectors of the excavated plans, from the doorway in: the open plaza with its
 * low bench and ramp; the U-shaped audiencias among the storerooms; and, at the back, the burial platform with its
 * side ramp and the sunken pool. There is no pyramid or temple in it. The two
 * audiencias face each other over a small court, so their open side shows: which way they looked is the game's. `side` mirrors the back sector.
 */
function sectors(cx: number, side: 1 | -1): ArchPlacement[] {
  const put = (asset: string, dx: number, z: number, rotY: number): ArchPlacement => ({
    asset,
    x: cx + dx,
    z,
    rotY,
    scale: ONE,
  });
  return [
    { asset: 'plaza', x: cx, z: 24, rotY: 0, scale: [1.12, 1, 0.56], lift: 0.02 },
    put('podium', 0, 30.7, FACE_NORTH),
    put('niche_wall', -12.6, 30.8, FACE_NORTH),
    put('niche_wall', 12.6, 30.8, FACE_NORTH),
    put('audiencia', -6, 37.88, FACE_EAST),
    put('audiencia', 6, 37.88, FACE_WEST),
    put('depositos', -14, 37.4, FACE_EAST),
    put('depositos', 14, 37.4, FACE_WEST),
    put('burial_platform', -side * 10.2, 47, FACE_NORTH),
    put('huachaque', side * 10, 47, 0),
  ];
}

const house = (asset: 'compound' | 'workshop', x: number, z: number, rotY = 0): ArchPlacement => ({
  asset,
  x,
  z,
  rotY,
  scale: ONE,
});
/** The people who were not lords lived outside the walls, in cane and adobe quarters. */
const QUARTERS: readonly ArchPlacement[] = [
  house('workshop', 78, 58.5),
  house('compound', 91, 58.5),
  house('workshop', 176, 59),
  house('compound', 189, 59),
  house('compound', 214, 57, FACE_WEST),
];
/** A village in each valley of the way. */
export const CHIMU_VILLAGES: readonly ArchPlacement[] = [
  // The Santa, on both banks.
  house('compound', 172, 155),
  house('workshop', 186, 153),
  house('compound', 72, 204, FACE_EAST),
  // Huarmey.
  house('compound', 158, 252),
  house('workshop', 171, 252),
  house('compound', 172, 241, FACE_WEST),
  // Paramonga.
  house('compound', 98, 314),
  house('workshop', 85, 315),
  house('compound', 92, 303, FACE_EAST),
];

export const CHIMU_CITY_LAYOUT: readonly ArchPlacement[] = [
  ...CHIMU_CIUDADELAS.flatMap(perimeter),
  ...sectors(CENTRE_X, 1),
  ...sectors(WEST_X, -1),
  ...sectors(EAST_X, 1),
  ...QUARTERS,
  ...CHIMU_VILLAGES,
  { asset: 'fortaleza', ...CHIMU_FORTRESS, rotY: 0, scale: ONE, since: 'fortaleza' },
];

/**
 * Each doorway's two halves block on their own (one footprint for the piece would close the passage). The
 * gate faces north, so its jambs step out to the north of the wall line.
 */
const GATE_HALF = { offset: 3.78, w: 4.55, dzMin: -2.55, dzMax: 1.45 };
function gateBlockers(): SiteBlocker[] {
  const d = GATE_HALF.dzMax - GATE_HALF.dzMin;
  const z = NORTH_Z + (GATE_HALF.dzMin + GATE_HALF.dzMax) / 2;
  return CHIMU_CIUDADELAS.flatMap((x) =>
    [-1, 1].map((side) => ({ x: x + side * GATE_HALF.offset, z, w: GATE_HALF.w, d })),
  );
}

type Station = { x: number; z: number; yaw: number };
interface CrewSpec {
  route: readonly { x: number; z: number }[];
  stations: readonly Station[];
  phases: Readonly<Record<string, number>>;
}
const c = CHIMU_CAPTIVES;
/** Twelve people sitting close, the rows out of step; each looks a little his own way. */
const CAPTIVE_SEATS: readonly Station[] = Array.from({ length: 12 }, (_, i) => {
  const [row, place] = [Math.floor(i / 4), i % 4];
  return {
    x: c.x - 2.6 + place * 1.55 + (row % 2) * 0.7 + Math.sin(i * 5.1) * 0.16,
    z: c.z - 1.6 + row * 1.5 + Math.sin(i * 3.7) * 0.16,
    yaw: Math.sin(i * 2.3) * 0.5,
  };
});
/**
 * People drawn in the scene, never units and never fighters: townspeople, farmers, the captives of Huarmey
 * and the crews at the new acequia.
 */
export const CHIMU_CREWS = {
  townspeople: {
    route: [
      { x: 160, z: 11 },
      { x: CENTRE_X, z: 11 },
      { x: CENTRE_X, z: 24 },
    ],
    stations: [],
    phases: { chimor: 6, cautivos: 6, llevados: 6, libres: 6, rendicion: 8, fortaleza: 8 },
  },
  farmers: {
    route: [
      { x: 116, z: 14 },
      { x: 116, z: 60 },
      // Over the old acequia by its crossing.
      { x: 100, z: 62.5 },
      { x: 100, z: 69 },
      { x: 104, z: 74 },
    ],
    stations: [
      { x: 96, z: 76, yaw: 0 },
      { x: 90, z: 84, yaw: HALF_PI },
      { x: 108, z: 88, yaw: Math.PI },
    ],
    phases: { chimor: 7, cautivos: 7, llevados: 7, libres: 7, rendicion: 6, fortaleza: 7 },
  },
  // They wait on the ground in three short rows, under the eyes of the allied lords' men.
  captives: {
    route: [
      { x: c.x - 4, z: c.z },
      { x: c.x + 5, z: c.z + 0.5 },
    ],
    stations: CAPTIVE_SEATS,
    phases: { cautivos: CAPTIVE_SEATS.length },
  },
  freed: {
    route: [
      { x: c.x - 4, z: c.z },
      { x: c.x + 4.5, z: 247 },
      { x: 180, z: 264 },
    ],
    stations: [],
    phases: { libres: 10, rendicion: 10, fortaleza: 10 },
  },
  // Those who carry pass clear of those who work at the edge.
  acequia: {
    route: [
      { x: 204, z: 77.5 },
      { x: 186, z: 78.5 },
      { x: 168, z: 78.5 },
    ],
    stations: [
      { x: 200, z: 82, yaw: 0 },
      { x: 188, z: 87, yaw: Math.PI },
      { x: 176, z: 82, yaw: 0 },
      { x: 168, z: 87, yaw: Math.PI },
    ],
    phases: { rendicion: 8, fortaleza: 6 },
  },
  // The army's three camps, each peopled while the army is by it.
  princeCamp: {
    route: [
      { x: CHIMU_CAMP.x + 6, z: CHIMU_CAMP.z + 8 },
      { x: CHIMU_CAMP.x + 17.5, z: CHIMU_CAMP.z + 13 },
    ],
    stations: fieldCampPeople(CHIMU_TENTS.prince),
    phases: { chimor: 7 },
  },
  alliesCamp: {
    route: [
      { x: CHIMU_ALLIES_CAMP.x + 9, z: CHIMU_ALLIES_CAMP.z + 7 },
      { x: CHIMU_ALLIES_CAMP.x + 8, z: CHIMU_ALLIES_CAMP.z - 10.5 },
    ],
    stations: fieldCampPeople(CHIMU_TENTS.allies),
    phases: { cautivos: 7, llevados: 7, libres: 7 },
  },
  santaCamp: {
    route: [
      { x: CHIMU_SANTA_CAMP.x + 6, z: CHIMU_SANTA_CAMP.z - 9 },
      { x: CHIMU_SANTA_CAMP.x + 12.5, z: CHIMU_SANTA_CAMP.z + 1 },
    ],
    stations: fieldCampPeople(CHIMU_TENTS.santa),
    phases: { llevados: 7, libres: 7, rendicion: 7 },
  },
} as const satisfies Record<string, CrewSpec>;

export function chimuCityBlockers(): SiteBlocker[] {
  return [
    ...layoutBlockers(CHIMU_CITY_LAYOUT, MOCHE_KIT_FOOTPRINTS),
    ...gateBlockers(),
    ...fieldCampBlockers(CHIMU_TENTS.prince),
    ...fieldCampBlockers(CHIMU_TENTS.allies, 'cautivos'),
    // `llevados` and `libres` are the two answers that open the march on the Santa.
    ...fieldCampBlockers(CHIMU_TENTS.santa, 'llevados'),
  ];
}
