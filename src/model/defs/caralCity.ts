import { CARAL_CIRCULAR_ALTAR, CARAL_HERITAGE_PROXIES, caralCityPoint, caralPoint, type SiteBlocker } from './sites';
import { CARAL_PHASE_PLAN, type CaralMayorPhase } from './caralPhases';
import type { ArchPlacement } from './architectureKit';

export { CARAL_PHASE_PLAN, type CaralMayorPhase };

/**
 * The Sacred City of Caral in use (c. 2600–2000 BC), assembled from the Blender architecture kit
 * (scripts/blender/build_caral_architecture_kit.py) on the authored site's terrace. Positions are game
 * units. The pyramids sit on the site's heritage volumes (their pick and pathing footprints); the rest
 * of the layout is an abstraction: the dossier documents the elements (six pyramids, sunken circular
 * plazas, the Amphitheatre, open plazas, upper-half residences larger than lower-half ones, a dwelling
 * periphery), not a surveyed plan for the game map.
 */
export type CaralArchAssetId =
  | 'pyramid_mayor'
  | 'pyramid_mayor_phase1'
  | 'pyramid_mayor_phase2'
  | 'pyramid_mayor_phase3'
  | 'pyramid_small'
  | 'circular_plaza'
  | 'house_common'
  | 'house_elite'
  | 'house_late'
  | 'house_late_elite'
  | 'house_aspero'
  | 'fair_tent'
  | 'huaca_idolos'
  | 'huaca_idolos_early'
  | 'camp_shelter'
  | 'shicra_stack'
  | 'stone_yard'
  | 'pyramid_small_phase1'
  | 'survey_stake'
  | 'huanca'
  | 'midden';

/** Construction states of the Pyramid Mayor (act III of docs/design/caral-model-mission.md). */
export const CARAL_MAYOR_PHASE_ASSET: Record<CaralMayorPhase, CaralArchAssetId> = {
  // Never drawn: the Mayor stands from `foundation` (the terrace is empty before the works).
  aspero: 'pyramid_mayor_phase1',
  terrace: 'pyramid_mayor_phase1',
  foundation: 'pyramid_mayor_phase1',
  fill: 'pyramid_mayor_phase2',
  finished: 'pyramid_mayor_phase3',
  in_use: 'pyramid_mayor',
  // The city's final built form during the drought: the Mayor is finished, the dwellings turn to stone.
  late: 'pyramid_mayor',
  // Sealed under stone: the bare plaster reads as the buried monument; the fire, the smoke and the
  // fair go out with the phase.
  sealed: 'pyramid_mayor_phase3',
};

export interface CaralArchPlacement extends ArchPlacement {
  asset: CaralArchAssetId;
  /** Marks the Pyramid Mayor, whose model follows the construction phase. */
  mayor?: boolean;
  /**
   * First Pyramid Mayor phase in which this piece stands. m1 opens with an empty terrace and the city
   * grows with the Mayor through act III; omitted means it stands from the start.
   */
  since?: CaralMayorPhase;
}

/**
 * The plaza model's floor is 1.2 below its origin. The terrain cannot be carved under it, so the floor
 * is seated just above the ground and the rim stands above it (the plaza still reads sunken from its rim).
 */
const PLAZA_FLOOR_DEPTH = 1.25;

/** Kit model footprints (from the export manifests) used to fit a model onto a heritage volume. */
const SMALL_PYRAMID_SIZE = { w: 19.4, d: 19.3, h: 9.6 };
const PLAZA_DIAMETER = 16;

/** Height of the Pyramid Mayor's top terrace in the kit (6 terraces of 2.7), ~8.7 people of 1.86 (art-direction §3). */
export const CARAL_MAYOR_HEIGHT = 16.2;

function heritage(id: string): { x: number; z: number; w: number; d: number; h: number } {
  const p = CARAL_HERITAGE_PROXIES.find((proxy) => proxy.id === id);
  if (!p) throw new Error(`missing heritage proxy ${id}`);
  return p;
}

/**
 * A smaller pyramid fitted to a heritage footprint, front towards `rotY`. Heights are the volumes'
 * heights times 1.6 (the kit compresses footprints more than heights, art-direction §3), kept below
 * 80 % of the Pyramid Mayor so it stays the dominant mass.
 */
function smallPyramid(id: string, rotY: number): CaralArchPlacement {
  const p = heritage(id);
  const quarter = Math.abs(Math.sin(rotY)) > 0.5;
  const w = quarter ? p.d : p.w;
  const d = quarter ? p.w : p.d;
  return {
    asset: 'pyramid_small',
    // Once the Mayor stands, each complex is the player's own work turn: it rises out of the ground while
    // the crew works at its foot and stands when the turn ends (`build`).
    since: 'finished',
    build: id,
    grows: true,
    x: p.x,
    z: p.z,
    rotY,
    scale: [
      w / SMALL_PYRAMID_SIZE.w,
      Math.min(p.h * 1.6, CARAL_MAYOR_HEIGHT * 0.8) / SMALL_PYRAMID_SIZE.h,
      d / SMALL_PYRAMID_SIZE.d,
    ],
  };
}

const mayor = heritage('caral_pyramid_mayor');
const amphitheatre = heritage('caral_anfiteatro');

const HALF_PI = Math.PI / 2;

/** Larger residences of the upper half (documented hierarchy; their plan is assumed). */
const ELITE_HOUSES: readonly [number, number, number][] = [
  [118, 93, HALF_PI],
  [84, 100, -HALF_PI],
];

/**
 * The construction camp on the west apron of the Pyramid Mayor. It stands from `foundation` until
 * `in_use` and is entirely visual: no scaffolding (explicitly undocumented in the dossier), only the
 * shicra heaps, the dressed stone and a cane ramada the crew uses. Positions are a game abstraction, given
 * from the Mayor's centre so the camp keeps to its west wall on any map size.
 */
export const CARAL_CAMP_LAYOUT: readonly CaralArchPlacement[] = [
  {
    asset: 'camp_shelter',
    x: mayor.x - 26.8,
    z: mayor.z + 3.2,
    rotY: 0.2,
    scale: [1, 1, 1],
    since: 'foundation',
    until: 'in_use',
  },
  {
    asset: 'shicra_stack',
    x: mayor.x - 24.6,
    z: mayor.z - 5.2,
    rotY: 0.35,
    scale: [1, 1, 1],
    since: 'foundation',
    until: 'in_use',
  },
  {
    asset: 'shicra_stack',
    x: mayor.x - 27.6,
    z: mayor.z + 8.4,
    rotY: -0.3,
    scale: [1, 1, 1],
    since: 'foundation',
    until: 'in_use',
  },
  {
    asset: 'camp_shelter',
    x: mayor.x - 28.2,
    z: mayor.z - 3.5,
    rotY: -0.4,
    scale: [1, 1, 1],
    since: 'foundation',
    until: 'in_use',
  },
  {
    asset: 'shicra_stack',
    x: mayor.x - 28.5,
    z: mayor.z + 7.5,
    rotY: -0.2,
    scale: [1, 1, 1],
    since: 'foundation',
    until: 'in_use',
  },
  {
    asset: 'stone_yard',
    x: mayor.x - 31.8,
    z: mayor.z + 0.0,
    rotY: 0.1,
    scale: [1, 1, 1],
    since: 'foundation',
    until: 'in_use',
  },
];

/** The carriers' loop: from the north shicra heap to the Mayor's west retaining wall and back. */
export const CARAL_CAMP_ROUTE: readonly { x: number; z: number }[] = [
  { x: mayor.x - 24.6, z: mayor.z - 3.2 },
  { x: mayor.x - 24.0, z: mayor.z - 0.4 },
];

/** Where the two stationary workers stand: one at the heap, one at the wall. */
export const CARAL_CAMP_STATIONS: readonly { x: number; z: number; yaw: number }[] = [
  { x: mayor.x - 25.0, z: mayor.z - 3.0, yaw: Math.PI },
  { x: mayor.x - 24.2, z: mayor.z + 0.0, yaw: Math.PI / 2 },
];

/**
 * The future plazas staked on the ground while the city is under construction: a stake every ~3.2 m
 * with a cord segment, removed when the plaza itself stands. The stake-and-cord reading is inferred
 * (no survey tooling is documented; issue 422).
 */
function surveyCircle(center: { x: number; z: number }, radius: number, until: CaralMayorPhase): CaralArchPlacement[] {
  const count = Math.max(12, Math.round((2 * Math.PI * radius) / 3.2));
  return Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2;
    return {
      asset: 'survey_stake',
      since: 'foundation',
      until,
      x: center.x + Math.cos(a) * radius,
      z: center.z + Math.sin(a) * radius,
      rotY: -a - Math.PI / 2,
      scale: [1, 1, 1],
    };
  });
}

/** The main sunken plaza in front of the Mayor's stair and the larger one at the amphitheatre. */
const MAIN_PLAZA = { x: mayor.x, z: mayor.z + mayor.d / 2 + 12.5, radius: PLAZA_DIAMETER / 2 };
/** The Plaza Central in game coordinates: the assembly's ground, at the foot of the Mayor's stair. */
export const CARAL_PLAZA_CENTER = { x: MAIN_PLAZA.x, z: MAIN_PLAZA.z } as const;
const AMPH_PLAZA = { x: amphitheatre.x, z: amphitheatre.z - 10, radius: 21 / 2 };

/** Traces of the main plaza (until `fill`) and the amphitheatre plaza (until `in_use`). */
export const CARAL_SURVEY_LAYOUT: readonly CaralArchPlacement[] = [
  ...surveyCircle(MAIN_PLAZA, MAIN_PLAZA.radius, 'fill'),
  ...surveyCircle(AMPH_PLAZA, AMPH_PLAZA.radius, 'in_use'),
];

/**
 * The city's people and their work, added with the 320 m map (positions in metres on that map). Shady's
 * plan of the Sacred City (2006; ICOMOS 2009) puts stone residences beside each pyramid of the upper half,
 * a large residential group (Sector A, ~2 ha) on the edge of the upper terrace, the workers' quincha
 * dwellings of the periphery (Sector X) between the city and the fields, and in the lower half a small
 * quincha group (NN2), the Templo de la Banqueta and a bead workshop (Sector J) at its east end; refuse was
 * dumped and burnt behind the dwellings. The huanca, a monolith 2.15 m tall, stands between the Galería and
 * the Huanca pyramids. Which house stands where is a game abstraction around those documented groups.
 */
const elite = (x: number, z: number, rotY: number): CaralArchPlacement => ({
  asset: 'house_elite',
  since: 'finished',
  phaseAssets: { late: 'house_late_elite' },
  x,
  z,
  rotY,
  scale: [1, 1, 1],
});
const midden = (x: number, z: number, rotY: number, since?: CaralMayorPhase): CaralArchPlacement => ({
  asset: 'midden',
  since,
  x,
  z,
  rotY,
  scale: [1, 1, 1],
});

/** Residences beside the pyramids (Cantera's B1, B2; Group 12 behind the Huanca; one by each other complex). */
const PYRAMID_RESIDENCES: readonly CaralArchPlacement[] = [
  elite(153, 96, HALF_PI),
  elite(153, 108, HALF_PI),
  elite(260, 50, -HALF_PI),
  elite(260, 88, -HALF_PI),
  elite(235, 12, 0),
  elite(162, 46, 0),
];

/** Sector X: the refuse heaps on the terrace rim above the fields (the workers' dwellings are the player's). */
const PERIPHERY: readonly CaralArchPlacement[] = [midden(148, 128, 0.4, 'fill'), midden(148, 148, -0.3, 'fill')];

/** The lower half: the NN2 group's refuse and the Templo de la Banqueta (N); its dwellings are the player's. */
const LOWER_HALF: readonly CaralArchPlacement[] = [
  midden(258, 204, 0.2, 'in_use'),
  {
    asset: 'pyramid_small',
    since: 'in_use',
    x: 156,
    z: 176,
    rotY: Math.PI,
    scale: [8 / SMALL_PYRAMID_SIZE.w, 0.35, 3.6 / SMALL_PYRAMID_SIZE.d],
  },
];

/**
 * The bead workshop of Sector J at the lower half's east end (Shady's plan): a small walled room where
 * artisans drilled shell and stone beads, like the necklaces of the élite burials. The room's plan and what
 * was made in it beyond beads are assumed.
 */
export const CARAL_BEAD_WORKSHOP = { x: 254, z: 190, rotY: -HALF_PI } as const;

/** The artisans of the bead workshop, at work around it while the city is in use (presentation only). */
export const BEAD_WORKSHOP_CREW = {
  route: [
    { x: CARAL_BEAD_WORKSHOP.x - 5, z: CARAL_BEAD_WORKSHOP.z - 4 },
    { x: CARAL_BEAD_WORKSHOP.x - 6, z: CARAL_BEAD_WORKSHOP.z + 4 },
    { x: CARAL_BEAD_WORKSHOP.x - 12, z: CARAL_BEAD_WORKSHOP.z + 8 },
  ],
  stations: [
    { x: CARAL_BEAD_WORKSHOP.x - 4.2, z: CARAL_BEAD_WORKSHOP.z - 1.2, yaw: HALF_PI },
    { x: CARAL_BEAD_WORKSHOP.x - 4.2, z: CARAL_BEAD_WORKSHOP.z + 1.4, yaw: HALF_PI },
  ],
  phases: { in_use: 3, late: 2 } as Record<string, number>,
};

/** The huanca between the Galería and the Huanca pyramids. */
export const CARAL_HUANCA_STONE = { x: 244, z: 71.3 } as const;

const CARAL_CITY_ADDITIONS: readonly CaralArchPlacement[] = [
  ...PYRAMID_RESIDENCES,
  {
    asset: 'house_common',
    since: 'in_use',
    phaseAssets: { late: 'house_late' },
    ...CARAL_BEAD_WORKSHOP,
    scale: [1, 1, 1],
  },
  ...PERIPHERY,
  ...LOWER_HALF,
  { asset: 'huanca', since: 'finished', ...CARAL_HUANCA_STONE, rotY: 0.15, scale: [1, 1, 1] },
];

/** The five smaller complexes the player raises one by one after the Pyramid Mayor. */
export const CARAL_COMPLEX_IDS = [
  'caral_pyramid_central',
  'caral_pyramid_quarry',
  'caral_pyramid_lesser',
  'caral_pyramid_gallery',
  'caral_pyramid_huanca',
] as const;

/**
 * A residence beside a pyramid (Shady's plan) is part of that complex's works: it stands once the
 * nearest complex is built, not with the Mayor.
 */
function withComplexResidences(layout: readonly CaralArchPlacement[]): CaralArchPlacement[] {
  const complexes = CARAL_COMPLEX_IDS.map((id) => ({ id, ...heritage(id) }));
  return layout.map((p) => {
    if (p.asset !== 'house_elite') return p;
    const near = complexes.reduce((a, b) =>
      Math.hypot(a.x - p.x, a.z - p.z) <= Math.hypot(b.x - p.x, b.z - p.z) ? a : b,
    );
    return { ...p, build: near.id };
  });
}

export const CARAL_CITY_LAYOUT: readonly CaralArchPlacement[] = withComplexResidences([
  {
    asset: 'pyramid_mayor',
    x: mayor.x,
    z: mayor.z,
    rotY: 0,
    scale: [1, 1, 1],
    mayor: true,
    // Absent on the empty terrace: the player's works raise its first platform.
    since: 'foundation',
    grows: true,
  },
  // Sunken circular plaza in front of the Pyramid Mayor's stair (the stair foot is ~4 beyond the base).
  {
    asset: 'circular_plaza',
    x: MAIN_PLAZA.x,
    z: MAIN_PLAZA.z,
    rotY: 0,
    scale: [1, 1, 1],
    lift: PLAZA_FLOOR_DEPTH,
    since: 'fill',
  },
  smallPyramid('caral_pyramid_central', HALF_PI),
  smallPyramid('caral_pyramid_quarry', 0),
  smallPyramid('caral_pyramid_lesser', -HALF_PI),
  smallPyramid('caral_pyramid_gallery', -HALF_PI),
  smallPyramid('caral_pyramid_huanca', -HALF_PI),
  // Templo del Anfiteatro: a temple platform behind the largest sunken circular plaza (layout assumed).
  {
    asset: 'pyramid_small',
    since: 'in_use',
    x: amphitheatre.x,
    z: amphitheatre.z + 6,
    rotY: Math.PI,
    scale: [amphitheatre.w / SMALL_PYRAMID_SIZE.w, 1.1, 11 / SMALL_PYRAMID_SIZE.d],
  },
  {
    asset: 'circular_plaza',
    since: 'in_use',
    x: AMPH_PLAZA.x,
    z: AMPH_PLAZA.z,
    rotY: 0,
    scale: [21 / PLAZA_DIAMETER, 1, 21 / PLAZA_DIAMETER],
    lift: PLAZA_FLOOR_DEPTH,
  },
  // Pirámide del Altar Redondo (Caral Bajo), on the site's circular-altar footprint.
  {
    asset: 'pyramid_small',
    since: 'in_use',
    x: CARAL_CIRCULAR_ALTAR.x,
    z: CARAL_CIRCULAR_ALTAR.z,
    rotY: 0,
    scale: [CARAL_CIRCULAR_ALTAR.w / SMALL_PYRAMID_SIZE.w, 0.55, CARAL_CIRCULAR_ALTAR.d / SMALL_PYRAMID_SIZE.d],
  },
  ...ELITE_HOUSES.map(([x, z, rotY]): CaralArchPlacement => ({
    asset: 'house_elite',
    since: 'finished',
    phaseAssets: { late: 'house_late_elite' },
    ...caralCityPoint({ x, z }),
    rotY,
    scale: [1, 1, 1],
  })),
  ...CARAL_CITY_ADDITIONS,
  ...CARAL_CAMP_LAYOUT,
  ...CARAL_SURVEY_LAYOUT,
]);

/** Footprints of the kit houses (walls plus platform), so units walk around them. */
const HOUSE_FOOTPRINT: Partial<Record<CaralArchAssetId, { w: number; d: number }>> = {
  house_common: { w: 5.4, d: 4.4 },
  house_elite: { w: 9.0, d: 7.4 },
};

/**
 * Footprints of the other solid pieces: the middens, the huanca and the Templo de la Banqueta (a small
 * pyramid without a heritage volume, sized from its scale).
 */
const FEATURE_FOOTPRINT: Partial<Record<CaralArchAssetId, { w: number; d: number }>> = {
  midden: { w: 4.6, d: 3.4 },
  huanca: { w: 1.6, d: 1.2 },
};

function featureBlockers(layout: readonly CaralArchPlacement[]): SiteBlocker[] {
  return layout.flatMap((p) => {
    const size =
      FEATURE_FOOTPRINT[p.asset] ??
      (p.asset === 'pyramid_small'
        ? { w: SMALL_PYRAMID_SIZE.w * p.scale[0], d: SMALL_PYRAMID_SIZE.d * p.scale[2] }
        : undefined);
    if (!size) return [];
    return [rotatedBlocker(p.x, p.z, size.w, size.d, p.rotY, p.since, undefined, p.build)];
  });
}

/** Fair tent footprint (posts, cover and a small clearance); the runtime adds the site padding. */
const FAIR_TENT_FOOTPRINT = { w: 4.2, d: 3.7 };

function rotatedBlocker(
  x: number,
  z: number,
  w: number,
  d: number,
  rotY: number,
  since?: string,
  until?: string,
  build?: string,
): SiteBlocker {
  // Exact axis-aligned bounds of the turned footprint: a 30-80° house keeps corners walkable with the
  // old quarter-turn swap.
  const cos = Math.abs(Math.cos(rotY));
  const sin = Math.abs(Math.sin(rotY));
  return { x, z, w: w * cos + d * sin, d: w * sin + d * cos, since, until, ...(build ? { build } : {}) };
}

export const CARAL_CITY_HOUSE_BLOCKERS: readonly SiteBlocker[] = CARAL_CITY_LAYOUT.flatMap((p) => {
  const size = HOUSE_FOOTPRINT[p.asset];
  if (!size) return [];
  return [rotatedBlocker(p.x, p.z, size.w, size.d, p.rotY, p.since, undefined, p.build)];
});

/**
 * Áspero, the fishing village at the river mouth where act I starts: the Huaca de los Ídolos north of
 * the player's base, facing east over its sunken circular plaza. Its 18.8 ha and 22 buildings are
 * documented (ZAC, *Áspero, ciudad pesquera*); this small group is a game abstraction around the base.
 */
export const ASPERO_HUACA = caralPoint({ x: 40, z: 148 });

/**
 * The Ídolos' east front on the 320 m map: its central stair ends 11.2 m east of the mound's origin (the kit
 * piece's front, turned east), where the sunken circular plaza is attached.
 */
const IDOLOS_STAIR_FOOT = 11.2;
const IDOLOS_PLAZA_SCALE = 0.62;
const IDOLOS_PLAZA = {
  x: ASPERO_HUACA.x + IDOLOS_STAIR_FOOT + 0.3 + (PLAZA_DIAMETER * IDOLOS_PLAZA_SCALE) / 2,
  z: ASPERO_HUACA.z,
};

/**
 * Áspero beyond the Huaca de los Ídolos (ZAC, *Áspero, ciudad pesquera*; Shady 2006). Documented: the
 * public buildings stand on the central and lower part of the hills; the Huaca Alta, its earliest stepped
 * pyramid, lies 13 m south of the Ídolos and faces east, with a sunken circular plaza at its base linked by
 * the central stair; the Ídolos faces east too, its plaza's access stair flanked by two andesite monoliths;
 * the Huaca de los Sacrificios, of river cobbles, stands at the south-east edge beside the Los Patos totoral,
 * its stair to the east; the main residential group (Sector R, seven small mounds of stone and quincha
 * houses among extensive ash middens) lies at the north-east end, a second one in the central part.
 * Game abstraction: the player's base occupies the ground due south of the Ídolos, so the Huaca Alta stands
 * south-west of it; the distances are compressed.
 */
export const ASPERO_HUACA_ALTA = { x: 32, z: 210 } as const;
const HUACA_ALTA_DEPTH = 10;
const HUACA_ALTA_PLAZA_SCALE = 0.5;
/** The Sector R houses north-east of the Ídolos and their ash-and-shell middens. */
const ASPERO_RESIDENTIAL: readonly CaralArchPlacement[] = [
  ...(
    [
      [57, 163, 0.2],
      [64, 157, -0.3],
      [71, 162, 0.45],
      [66, 169, 0.1],
    ] as const
  ).map(([x, z, rotY]): CaralArchPlacement => ({ asset: 'house_aspero', x, z, rotY, scale: [1, 1, 1] })),
  midden(61, 151, 0.4),
  midden(76, 171, 1.0),
];
const ASPERO_ADDITIONS: readonly CaralArchPlacement[] = [
  {
    asset: 'circular_plaza',
    ...IDOLOS_PLAZA,
    rotY: HALF_PI,
    scale: [IDOLOS_PLAZA_SCALE, 1, IDOLOS_PLAZA_SCALE],
    lift: PLAZA_FLOOR_DEPTH,
  },
  // The two andesite monoliths flanking the plaza's access stair, on its east rim (size assumed).
  ...[-1.4, 1.4].map((dz): CaralArchPlacement => ({
    asset: 'huanca',
    x: IDOLOS_PLAZA.x + (PLAZA_DIAMETER * IDOLOS_PLAZA_SCALE) / 2 + 0.9,
    z: IDOLOS_PLAZA.z + dz,
    rotY: HALF_PI,
    scale: [0.7, 0.7, 0.7],
  })),
  {
    asset: 'pyramid_small',
    ...ASPERO_HUACA_ALTA,
    rotY: HALF_PI,
    scale: [11 / SMALL_PYRAMID_SIZE.w, 5.5 / SMALL_PYRAMID_SIZE.h, HUACA_ALTA_DEPTH / SMALL_PYRAMID_SIZE.d],
  },
  {
    asset: 'circular_plaza',
    x: ASPERO_HUACA_ALTA.x + HUACA_ALTA_DEPTH / 2 + 0.5 + (PLAZA_DIAMETER * HUACA_ALTA_PLAZA_SCALE) / 2,
    z: ASPERO_HUACA_ALTA.z,
    rotY: HALF_PI,
    scale: [HUACA_ALTA_PLAZA_SCALE, 1, HUACA_ALTA_PLAZA_SCALE],
    lift: PLAZA_FLOOR_DEPTH,
  },
  // The Huaca de los Sacrificios, its stair to the east.
  {
    asset: 'pyramid_small',
    x: 62,
    z: 244,
    rotY: HALF_PI,
    scale: [8 / SMALL_PYRAMID_SIZE.w, 3.5 / SMALL_PYRAMID_SIZE.h, 7 / SMALL_PYRAMID_SIZE.d],
  },
  // The central residential group, south of the public buildings.
  { asset: 'house_aspero', x: 66, z: 212, rotY: -HALF_PI, scale: [1, 1, 1] },
  { asset: 'house_aspero', x: 62, z: 226, rotY: -0.3, scale: [1, 1, 1] },
  { asset: 'house_aspero', x: 50, z: 231, rotY: 0.4, scale: [1, 1, 1] },
  midden(40, 226, 0.3),
  midden(50, 245, -0.5),
  midden(76, 212, 1.2),
  ...ASPERO_RESIDENTIAL,
];

export const ASPERO_LAYOUT: readonly CaralArchPlacement[] = [
  // Two platforms in m1's opening; act I's offering and work turn raise the third with its summit rooms
  // (the documented growth by superposed phases). Every later phase shows the full mound.
  {
    asset: 'huaca_idolos_early',
    phaseAssets: { terrace: 'huaca_idolos' },
    grows: true,
    x: ASPERO_HUACA.x,
    z: ASPERO_HUACA.z,
    // Its façade and stair face east, to the plaza (ZAC); the kit piece's front is +Z.
    rotY: HALF_PI,
    scale: [1, 1, 1],
  },
  ...(
    [
      [27, 178, HALF_PI + 0.2],
      [31, 190, 0.6],
      [55, 188, -0.4],
      [57, 160, -HALF_PI],
    ] as const
  ).map(([x, z, rotY]): CaralArchPlacement => ({
    asset: 'house_aspero',
    ...caralPoint({ x, z }),
    rotY,
    scale: [1, 1, 1],
  })),
  ...ASPERO_ADDITIONS,
];

/**
 * The Áspero houses, the Huaca Alta and its plaza, the Huaca de los Sacrificios and the middens block their
 * footprints (the Ídolos blocks through its heritage volume).
 */
export const ASPERO_BLOCKERS: readonly SiteBlocker[] = [
  ...ASPERO_LAYOUT.flatMap((p) => {
    if (p.asset === 'house_aspero') return [rotatedBlocker(p.x, p.z, 5.4, 4.4, p.rotY)];
    if (p.asset === 'circular_plaza') {
      return [rotatedBlocker(p.x, p.z, PLAZA_DIAMETER * p.scale[0], PLAZA_DIAMETER * p.scale[2], p.rotY)];
    }
    return [];
  }),
  ...featureBlockers(ASPERO_ADDITIONS),
];

/**
 * Temporary fair tents in the open ground between the Pyramid Mayor and the residences, raised once the
 * city is in use. Shady documents postholes of temporary tents in the open plazas, for fairs with
 * pilgrims and traders; their frame and cover are assumed (see the architecture kit).
 */
export const CARAL_FAIR_TENTS: readonly CaralArchPlacement[] = (
  [
    [150, 84, 0.2],
    [157, 88, -0.1],
    [171, 86, 0.15],
    [171, 93.5, -0.2],
    [164, 92, 0],
  ] as const
).map(([x, z, rotY]) => ({
  asset: 'fair_tent',
  ...caralPoint({ x, z }),
  rotY,
  scale: [1, 1, 1],
  since: 'in_use',
  until: 'sealed',
}));

/**
 * Everything in the kit city that units must walk around: house walls, the sunken circular plazas
 * (their rims are a hard edge, so the whole basin is blocked) and the temporary fair tents, which
 * stand only between `in_use` and `sealed` (issue 393).
 */
export const CARAL_CITY_BLOCKERS: readonly SiteBlocker[] = [
  ...CARAL_CITY_HOUSE_BLOCKERS,
  ...featureBlockers(CARAL_CITY_ADDITIONS),
  ...CARAL_FAIR_TENTS.map((p) =>
    rotatedBlocker(p.x, p.z, FAIR_TENT_FOOTPRINT.w, FAIR_TENT_FOOTPRINT.d, p.rotY, p.since, p.until),
  ),
  ...CARAL_CITY_LAYOUT.filter((p) => p.asset === 'circular_plaza').map((p) =>
    rotatedBlocker(p.x, p.z, PLAZA_DIAMETER * p.scale[0], PLAZA_DIAMETER * p.scale[2], p.rotY, p.since),
  ),
];

/** Footprints of the camp pieces that feed the pathfinder while the camp stands. */
const CAMP_FOOTPRINT: Partial<Record<CaralArchAssetId, { w: number; d: number }>> = {
  camp_shelter: { w: 3.2, d: 3.7 },
  shicra_stack: { w: 2.8, d: 2.5 },
  stone_yard: { w: 3.2, d: 2.0 },
};

/** The camp stores block their footprint from `foundation` until the city is in use. */
export const CARAL_CAMP_BLOCKERS: readonly SiteBlocker[] = CARAL_CAMP_LAYOUT.flatMap((p) => {
  const size = CAMP_FOOTPRINT[p.asset];
  if (!size) return [];
  return [rotatedBlocker(p.x, p.z, size.w, size.d, p.rotY, p.since, p.until)];
});

/**
 * Neighbouring settlements of the Supe valley, drawn as small allied hamlets of quincha houses. The capital
 * zone held eight urban centres within ~10 km of the lower middle valley, four on each bank (Zona
 * Arqueológica Caral 2022). Pueblo Nuevo, on the right bank opposite Lurihuasi, is drawn from what its
 * survey records (Plan Maestro Supe-Barranca, vol. II): a great pyramid (54 × 100 × 20 m) with a
 * semicircular plaza, and a mound on the modified top of a hill, seen from the valley. Their sizes are
 * compressed with the map, the plaza is drawn round, and the houses and their layout are a game abstraction.
 */
/** Pueblo Nuevo's great pyramid, at the foot of the hills north of the hamlet, its front to the river. */
export const PUEBLO_NUEVO_MOUND = { x: 62, z: 13 } as const;
/**
 * Caral's neighbours on the same left bank, west of the Sacred City: Chupacigarro about 1 km away, with its
 * pyramidal buildings (Zona Arqueológica Caral, 2025), and Miraya about 2.5 km away (ZAC). Drawn small and
 * compressed between Caral and Lurihuasi; their plans are not modelled.
 */
export const CHUPACIGARRO_MOUND = { x: 140, z: 70 } as const;
export const MIRAYA_MOUND = { x: 108, z: 40 } as const;
/** The mound on the hilltop above Pueblo Nuevo. */
export const PUEBLO_NUEVO_HILLTOP = { x: 40, z: 2.5 } as const;
/** The plaza in front of the great pyramid (the survey's semicircular plaza, drawn round). */
const PUEBLO_NUEVO_PLAZA = { x: 62, z: 25, scale: 0.55 } as const;
/** A public building of Lurihuasi: the small pyramid scaled to a compressed footprint (w × d × h). */
function lurihuasiMound(
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
  rotY: number,
  seat?: 'centre',
): CaralArchPlacement {
  return {
    asset: 'pyramid_small',
    x,
    z,
    rotY,
    scale: [w / SMALL_PYRAMID_SIZE.w, h / SMALL_PYRAMID_SIZE.h, d / SMALL_PYRAMID_SIZE.d],
    ...(seat ? { seat } : {}),
  };
}

/**
 * Lurihuasi, on the left bank 3 km west of Caral, after the Zona Arqueológica Caral's site booklet: an urban
 * centre of 38 ha and 36 buildings raised on the elevated ground and slopes of a quebrada between the
 * Miraya and Lurihuasi hills, every façade turned to the quebrada's open centre, all of stone laid in mud
 * mortar (no quincha or adobe). It is drawn compressed at the foot of the northern hills, round an open
 * centre near (120, 22): four major pyramids (H1, E2, C2, A3, sizes scaled like Pueblo Nuevo's), a minor
 * one (F1), a low «extended» public building (M) and stone residential units. H1 (65 × 46 × 20 m) climbs
 * to the south-east with its residential annex behind it; which unit stands where is a game abstraction.
 */
export const LURIHUASI_LAYOUT: readonly CaralArchPlacement[] = [
  // H1, the largest: stair to the south-east, towards the open centre.
  lurihuasiMound(106, 14, 14, 10, 7, 0.55),
  // Its annex on the north side (25 m square, 4 m high, rooms on top), seated into the hill.
  { asset: 'house_late_elite', x: 104, z: 5.5, rotY: 0.3, scale: [1, 1, 1], seat: 'centre' },
  lurihuasiMound(122, 10, 11, 8, 6, 0),
  lurihuasiMound(132.5, 10.5, 6, 5, 3, -0.4),
  lurihuasiMound(140, 14, 10, 9, 6, -HALF_PI),
  lurihuasiMound(138, 33, 10, 8, 5, -HALF_PI - 0.25),
  // M: a low, wide platform with its enclosures facing the centre from the west.
  lurihuasiMound(104, 30, 10, 8, 2, HALF_PI),
  // Residential units of stone near the public buildings, their doors to the centre.
  ...(
    [
      ['house_late_elite', 142, 23.5, 0],
      ['house_late_elite', 127, 39, -2.2],
      ['house_late', 131, 45, -2.6],
      ['house_late_elite', 101, 22, HALF_PI],
      ['house_late', 115, 5.5, 0.15],
      ['house_late', 137.5, 5, -0.5],
      ['house_late', 103.5, 38.5, 2.2],
    ] as const
  ).map(([asset, x, z, rotY]): CaralArchPlacement => ({
    asset,
    x,
    z,
    rotY,
    scale: [1, 1, 1],
    ...(z < 8 ? { seat: 'centre' as const } : {}),
  })),
];

export const SUPE_HAMLETS: readonly CaralArchPlacement[] = [
  ...(
    [
      [36, 30, 0.3],
      [42, 24, -0.2],
      [30, 22, 1.4],
    ] as const
  ).map(([x, z, rotY]): CaralArchPlacement => ({
    asset: 'house_common',
    ...caralPoint({ x, z }),
    rotY,
    scale: [1, 1, 1],
  })),
  // Pueblo Nuevo's people: quincha houses round the plaza and the path down to the river, with the refuse
  // heaps behind them (the arrangement is a game abstraction).
  ...(
    [
      [30, 40, 1.2],
      [35, 50, 0.4],
      [27, 59, 1.5],
      [38, 61, -0.3],
      [29, 70, 0.9],
      [75, 33, -0.6],
      [68, 40, -1.4],
      [42, 72, 0.2],
    ] as const
  ).map(([x, z, rotY]): CaralArchPlacement => ({
    asset: 'house_common',
    x,
    z,
    rotY,
    scale: [1, 1, 1],
  })),
  midden(27, 80, 0.6),
  midden(78, 22, -0.4),
  // The great pyramid: 100 m wide along the hills, 54 m deep, 20 m high, compressed with the map.
  {
    asset: 'pyramid_small',
    ...PUEBLO_NUEVO_MOUND,
    rotY: 0,
    scale: [22 / SMALL_PYRAMID_SIZE.w, 8 / SMALL_PYRAMID_SIZE.h, 12 / SMALL_PYRAMID_SIZE.d],
  },
  {
    asset: 'circular_plaza',
    x: PUEBLO_NUEVO_PLAZA.x,
    z: PUEBLO_NUEVO_PLAZA.z,
    rotY: 0,
    scale: [PUEBLO_NUEVO_PLAZA.scale, PUEBLO_NUEVO_PLAZA.scale, PUEBLO_NUEVO_PLAZA.scale],
    lift: PLAZA_FLOOR_DEPTH,
  },
  // The hilltop mound, seated on the hill's crest so it reads from the valley floor.
  {
    asset: 'pyramid_small',
    ...PUEBLO_NUEVO_HILLTOP,
    rotY: 0,
    scale: [7 / SMALL_PYRAMID_SIZE.w, 3 / SMALL_PYRAMID_SIZE.h, 6 / SMALL_PYRAMID_SIZE.d],
    seat: 'centre',
  },
  // Chupacigarro and Miraya: a small pyramidal building with a few dwellings each.
  ...[CHUPACIGARRO_MOUND, MIRAYA_MOUND].flatMap((mound): CaralArchPlacement[] => [
    {
      asset: 'pyramid_small',
      ...mound,
      rotY: 0,
      scale: [9 / SMALL_PYRAMID_SIZE.w, 3.5 / SMALL_PYRAMID_SIZE.h, 7 / SMALL_PYRAMID_SIZE.d],
    },
    { asset: 'house_common', x: mound.x - 7, z: mound.z + 9, rotY: 0.3, scale: [1, 1, 1] },
    { asset: 'house_common', x: mound.x + 6, z: mound.z + 10, rotY: -0.4, scale: [1, 1, 1] },
  ]),
  ...LURIHUASI_LAYOUT,
];

const HAMLET_HOUSE_FOOTPRINT: Partial<Record<CaralArchAssetId, { w: number; d: number }>> = {
  house_common: { w: 5.4, d: 4.4 },
  house_late: { w: 5.4, d: 4.4 },
  house_late_elite: { w: 9.0, d: 7.4 },
};

/** Footprints of the hamlet houses (same as the city's common houses), Pueblo Nuevo's mounds and its plaza. */
export const SUPE_HAMLET_BLOCKERS: readonly SiteBlocker[] = [
  ...SUPE_HAMLETS.flatMap((p) => {
    const size = HAMLET_HOUSE_FOOTPRINT[p.asset];
    return size ? [rotatedBlocker(p.x, p.z, size.w, size.d, p.rotY)] : [];
  }),
  ...featureBlockers(SUPE_HAMLETS),
  rotatedBlocker(
    PUEBLO_NUEVO_PLAZA.x,
    PUEBLO_NUEVO_PLAZA.z,
    PLAZA_DIAMETER * PUEBLO_NUEVO_PLAZA.scale,
    PLAZA_DIAMETER * PUEBLO_NUEVO_PLAZA.scale,
    0,
  ),
];

/**
 * Pueblo Nuevo's people (presentation only): villagers walk between the houses, the mound and the river
 * bank, and a few work at their doors.
 */
export const PUEBLO_NUEVO_CREW = {
  route: [
    { x: 24, z: 65.5 },
    { x: 44, z: 65.5 },
    { x: 60, z: 60 },
    { x: 61, z: 44 },
    { x: 62, z: 35 },
    { x: 68, z: 32 },
    { x: 68, z: 22 },
  ],
  stations: [
    { x: 41, z: 52, yaw: -1.5 },
    { x: 42, z: 66, yaw: 0.3 },
    { x: 55.5, z: 22.5, yaw: 0.6 },
  ],
} as const;

/**
 * Musicians and officiants at the Amphitheatre Temple's sunken plaza while the city is in use: 32 bone flutes
 * and some 38 bone cornets were found in the temple (dossier). They walk the plaza's rim slowly and stop to
 * play; who played them and how is not documented.
 */
export const AMPHITHEATRE_CREW = {
  // One side of the rim, clear of the stair into the plaza.
  route: [-0.85, -1.25, -1.65, -2.05, -2.45].map((a) => ({
    x: AMPH_PLAZA.x + Math.sin(a) * (AMPH_PLAZA.radius + 3),
    z: AMPH_PLAZA.z - Math.cos(a) * (AMPH_PLAZA.radius + 3),
  })),
  stations: [] as { x: number; z: number; yaw: number }[],
  phases: { in_use: 5, late: 3 } as Record<string, number>,
};

/** Caral's phased kit blockers: the kit city (houses, plaza basins, fair tents), the camp, Áspero and the Supe hamlets. */
export const CARAL_KIT_BLOCKERS: readonly SiteBlocker[] = [
  ...CARAL_CITY_BLOCKERS,
  ...CARAL_CAMP_BLOCKERS,
  ...ASPERO_BLOCKERS,
  ...SUPE_HAMLET_BLOCKERS,
];
