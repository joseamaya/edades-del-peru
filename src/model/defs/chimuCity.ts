import { layoutBlockers, type ArchPlacement } from './architectureKit';
import { CHIMU_CAPTIVES, CHIMU_FORTRESS } from './chimuSite';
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

/** The central ciudadela's audience platform: the lord's seat. */
export const CHIMU_CITY_ANCHOR = { x: CENTRE_X, z: 35 } as const;
/** The walkable plaza point south of the platform; the site anchor and camera frame read from it. */
export const CHIMU_SITE_ANCHOR = { x: CENTRE_X, z: CHIMU_CITY_ANCHOR.z + 10 } as const;
export const CHIMU_CIUDADELA_GATE = { x: CENTRE_X, z: NORTH_Z } as const;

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
    { asset: 'depositos', x: cx - 11, z: NORTH_Z + 6, rotY: 0, scale: ONE },
    { asset: 'depositos', x: cx + 11, z: NORTH_Z + 6, rotY: 0, scale: ONE },
  ];
}

const a = CHIMU_CITY_ANCHOR;
/** The lord's ciudadela: the terraced platform with the audiencia on its summit, among niched walls. */
const CENTRE: readonly ArchPlacement[] = [
  { asset: 'plaza', x: a.x, z: a.z, rotY: 0, scale: [0.8, 1, 0.85], lift: 0.02 },
  { asset: 'platform', x: a.x, z: a.z - 1, rotY: 0, scale: ONE },
  { asset: 'audiencia', x: a.x, z: a.z - 1, rotY: 0, scale: ONE, lift: 4.32 },
  { asset: 'niche_wall', x: a.x - 13, z: a.z, rotY: HALF_PI, scale: ONE },
  { asset: 'niche_wall', x: a.x + 13, z: a.z, rotY: -HALF_PI, scale: ONE },
  { asset: 'niche_wall', x: a.x - 8, z: a.z + 12, rotY: Math.PI, scale: ONE },
  { asset: 'niche_wall', x: a.x + 8, z: a.z + 12, rotY: Math.PI, scale: ONE },
];

/** A neighbouring ciudadela: a plaza inside the doorway, audiencias round it and the burial platform behind. */
function neighbour(cx: number, side: 1 | -1): ArchPlacement[] {
  return [
    { asset: 'plaza', x: cx, z: 32, rotY: 0, scale: [0.6, 1, 0.5], lift: 0.02 },
    { asset: 'audiencia', x: cx - side * 12, z: 33.5, rotY: side * HALF_PI, scale: ONE },
    { asset: 'depositos', x: cx + side * 11, z: 33.5, rotY: 0, scale: ONE },
    { asset: 'platform', x: cx + side * 6, z: 44.5, rotY: FACE_NORTH, scale: [1, 0.8, 0.75] },
    { asset: 'niche_wall', x: cx - side * 9, z: 46, rotY: Math.PI, scale: ONE },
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
  ...CENTRE,
  ...CHIMU_CIUDADELAS.flatMap(perimeter),
  ...neighbour(WEST_X, 1),
  ...neighbour(EAST_X, -1),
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
      { x: 116, z: 62 },
      { x: 104, z: 74 },
    ],
    stations: [
      { x: 96, z: 76, yaw: 0 },
      { x: 90, z: 84, yaw: HALF_PI },
      { x: 108, z: 88, yaw: Math.PI },
    ],
    phases: { chimor: 7, cautivos: 7, llevados: 7, libres: 7, rendicion: 6, fortaleza: 7 },
  },
  captives: {
    route: [
      { x: c.x - 4, z: c.z },
      { x: c.x + 5, z: c.z + 0.5 },
    ],
    stations: [],
    phases: { cautivos: 12 },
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
  acequia: {
    route: [
      { x: 204, z: 80 },
      { x: 186, z: 81.5 },
      { x: 168, z: 81.5 },
    ],
    stations: [
      { x: 200, z: 82, yaw: 0 },
      { x: 188, z: 87, yaw: Math.PI },
      { x: 176, z: 82, yaw: 0 },
      { x: 168, z: 87, yaw: Math.PI },
    ],
    phases: { rendicion: 8, fortaleza: 6 },
  },
} as const satisfies Record<string, CrewSpec>;

export function chimuCityBlockers(): SiteBlocker[] {
  return [...layoutBlockers(CHIMU_CITY_LAYOUT, MOCHE_KIT_FOOTPRINTS), ...gateBlockers()];
}
