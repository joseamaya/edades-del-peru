import { layoutBlockers, type ArchFootprint, type ArchPlacement } from './architectureKit';
import { chimuPoint } from './chimuSite';
import { mocheTransectPoint } from './mocheSite';
import type { SitePhasePlan } from './sitePhases';
import type { SiteBlocker } from './sites';
import type { HeritageBuildingId } from './heritage';

/**
 * The north-coast adobe sites, assembled from the shared Moche architecture kit
 * (`scripts/blender/build_moche_architecture_kit.py`): the Huacas del Sol y de la Luna (`m3_moche_recuay`)
 * and the Chimú compound of Chan Chan (`m6_chimu_inca`).
 *
 * Both are representative massings, not surveys, and both belong to the same north-coast adobe tradition:
 * battered tiered platforms, painted frieze registers (Moche) and niched compound walls (Chimú). One
 * placement list and one blocker list per site keep what is drawn and what blocks in sync.
 */
/**
 * The Huaca de la Luna was rebuilt several times, each new temple filling and encasing the one before
 * (Uceda and Morales 2010). After an El Niño-like event around 600 AD the old temple was closed and the
 * new one was built east of it, on the same slope of Cerro Blanco (Uceda and Morales 2010; Latin American
 * Antiquity review of the Huacas de Moche climate record). The mission plays that rebuild plus the
 * Huaca del Sol's own amplification and the growth of the urban core between them:
 *
 * opening → adobe yard → Luna fill → Templo Nuevo (east) → Sol first body → Sol summit → renovation → late.
 */
export const MOCHE_PHASE_PLAN: SitePhasePlan = {
  phases: [
    'old_temple',
    'adobe_yard',
    'new_temple_fill',
    'new_temple',
    'sol_first',
    'sol_second',
    'renovation',
    'late',
  ],
  initial: 'old_temple',
};
/**
 * Chan Chan and the Inca order on the north coast (`m6_chimu_inca`):
 * - `chimor`: the ciudadela in use, and the Inca crew's earth and stone heaped at the canal intake.
 * - `dam`: the bank thrown across the canal at its intake (Act II's work turn).
 * - `inca_works`: after the capitulation, the Inca administrative centre goes up west of the ciudadela.
 * - `inca_admin`: the centre stands finished beside the conquered capital.
 */
export const CHIMU_PHASE_PLAN: SitePhasePlan = {
  phases: ['chimor', 'dam', 'inca_works', 'inca_admin'],
  initial: 'chimor',
};

const ONE: [number, number, number] = [1, 1, 1];
const at = (anchor: { x: number; z: number }, dx: number, dz: number) => ({ x: anchor.x + dx, z: anchor.z + dz });
const HALF_PI = Math.PI / 2;
/** Yaw that turns a kit piece (front +Z, south) to face west (-X) or north (-Z). */
const FACE_WEST = -HALF_PI;
const FACE_NORTH = Math.PI;

/**
 * The Huacas de Moche in world metres on the 256 m transect (x east, z south; the river runs north of the site
 * and Cerro Blanco rises east). The plan follows the documented arrangement, compressed for the game: the Huaca
 * del Sol west with its ramp to the north, the Huaca de la Luna east at the foot of Cerro Blanco with its
 * plaza in front, and the urban core of compounds and workshops between and around them. The mission stretches
 * every position by `MOCHE_STRETCH` onto its 320 m map, while the kit pieces keep their size.
 */
const MOCHE_CITY_ANCHOR_256 = { x: 164, z: 92 };
const MOCHE_HUACA_SOL_ANCHOR_256 = { x: 136, z: 86 };
/** The Templo Viejo, in use at the opening. */
const MOCHE_HUACA_LUNA_ANCHOR_256 = { x: 184, z: 90 };
/** The Templo Nuevo, raised east of the old one on the same slope of Cerro Blanco (Uceda). */
const MOCHE_HUACA_LUNA_NEW_ANCHOR_256 = { x: 204, z: 90 };
const MOCHE_LUNA_FACADE_256 = { x: 173.5, z: 90 };
/** The Luna's working tiers on the plaza, clear of the fill's west face, where the crew starts each turn. */
const MOCHE_LUNA_WORKS_256 = { x: 168, z: 92 };
const MOCHE_ADOBE_YARD_256 = { x: 182, z: 113 };
const MOCHE_URBAN_CORE_256 = { x: 133, z: 115 };

/** Plaza 1, in front of the Huaca de la Luna: the plaza the mission holds. */
export const MOCHE_CITY_ANCHOR = mocheTransectPoint(MOCHE_CITY_ANCHOR_256);
export const MOCHE_HUACA_SOL_ANCHOR = mocheTransectPoint(MOCHE_HUACA_SOL_ANCHOR_256);
export const MOCHE_HUACA_LUNA_ANCHOR = mocheTransectPoint(MOCHE_HUACA_LUNA_ANCHOR_256);
export const MOCHE_HUACA_LUNA_NEW_ANCHOR = mocheTransectPoint(MOCHE_HUACA_LUNA_NEW_ANCHOR_256);
/** The Luna's stepped façade on the plaza, where the friezes face the west. */
export const MOCHE_LUNA_FACADE = mocheTransectPoint(MOCHE_LUNA_FACADE_256);
/** The Luna's working tiers, the work turns' anchor. */
export const MOCHE_LUNA_WORKS = mocheTransectPoint(MOCHE_LUNA_WORKS_256);
/** The adobe makers' yard south of the Luna, fed by the canal from the adobe-yard phase. */
export const MOCHE_ADOBE_YARD = mocheTransectPoint(MOCHE_ADOBE_YARD_256);
/** The middle of the urban core's west block, south of the Huaca del Sol. */
export const MOCHE_URBAN_CORE = mocheTransectPoint(MOCHE_URBAN_CORE_256);
/** The Chimú compound centre, on the 256 m transect. */
export const CHIMU_CITY_ANCHOR = chimuPoint({ x: 142.8, z: 65 });
/** The walkable plaza point south of the platform; the site anchor and camera frame read from it. */
export const CHIMU_SITE_ANCHOR = at(CHIMU_CITY_ANCHOR, 0, 4.5);
/**
 * The ciudadela's single doorway, in its north wall (the ciudadelas opened to the north). The perimeter runs
 * round the terrace's west, north and south edges; the hills close it on the east.
 */
export const CHIMU_CIUDADELA_GATE = { x: CHIMU_CITY_ANCHOR.x, z: 68 } as const;
/** The canal intake: the gate end of the Chan Chan canal (centre (128, 128), 37.3 m long, yaw 0.2). */
export const CHIMU_CANAL_GATE = { x: 146.3, z: 124.3 } as const;
/** Beside the gate on the canal's line, clear of the bank: where the stone is handed over and the crew works. */
export const CHIMU_INTAKE = { x: 149.2, z: 123.7 } as const;
/** The bank across the canal, 3 m inside the gate. */
export const CHIMU_DAM = { x: 143.4, z: 124.9 } as const;
/** The canal's axis yaw (`m6_chimu_inca` layout.canal.yaw): the dam is turned across it. */
const CHIMU_CANAL_YAW = 0.2;
/** The Inca administrative centre on the level strip west of the ciudadela, its doorway facing the capital. */
export const CHIMU_TAMBO = { x: 156, z: 108 } as const;
/** In front of the centre's doorway (its front faces east): where the deliveries and the crew stand. */
export const CHIMU_TAMBO_GATE = { x: 168.5, z: 108 } as const;
const FACE_EAST = HALF_PI;

/**
 * Solid footprints in model space (Blender bounds, game +Z = Blender -Y). The Luna and Sol ramps stay
 * walkable (the units climb no ramp, but they must reach the façade); the Sol's front arm is solid. The
 * plaza floors and the adobe yard have none. A temple is keyed by its base asset: the old temple by its own
 * bounds, the rebuild by the new platform the fill and the new temple share.
 */
export const MOCHE_KIT_FOOTPRINTS: Partial<Record<string, ArchFootprint>> = {
  luna_old: { minX: -11, maxX: 11, minZ: -8, maxZ: 12 },
  luna_fill: { minX: -15, maxX: 15, minZ: -12, maxZ: 12 },
  luna_new: { minX: -15, maxX: 15, minZ: -12, maxZ: 12 },
  sol: { minX: -15, maxX: 15, minZ: -11, maxZ: 19 },
  compound: { minX: -5, maxX: 5, minZ: -4, maxZ: 4 },
  compound_elite: { minX: -7, maxX: 7, minZ: -5.5, maxZ: 5.5 },
  workshop: { minX: -5, maxX: 5, minZ: -4, maxZ: 4 },
  platform: { minX: -7, maxX: 7, minZ: -5, maxZ: 9.4 },
  audiencia: { minX: -4.5, maxX: 4.5, minZ: -3.5, maxZ: 3.5 },
  niche_wall: { minX: -5.07, maxX: 5.07, minZ: -0.76, maxZ: 0.76 },
  ciudadela_wall: { minX: -6.1, maxX: 6.1, minZ: -1.45, maxZ: 1.45 },
  depositos: { minX: -4.55, maxX: 4.55, minZ: -3.56, maxZ: 3.56 },
  dam_works: { minX: -2.9, maxX: 2.9, minZ: -1.8, maxZ: 1.8 },
  dam: { minX: -3.5, maxX: 3.5, minZ: -1.7, maxZ: 1.7 },
  inca_tambo_works: { minX: -12.2, maxX: 12.2, minZ: -9.3, maxZ: 9.3 },
  inca_tambo: { minX: -12.2, maxX: 12.2, minZ: -9.3, maxZ: 9.3 },
};

const HUACAS: readonly ArchPlacement[] = [
  { asset: 'plaza_luna', ...MOCHE_CITY_ANCHOR_256, rotY: FACE_WEST, scale: ONE },
  // The old temple stands until the rebuild buries it.
  { asset: 'luna_old', ...MOCHE_HUACA_LUNA_ANCHOR_256, rotY: FACE_WEST, scale: ONE, until: 'new_temple_fill' },
  {
    // The chambered fill encases the old temple; it stays as the buried core under the new one.
    asset: 'luna_fill',
    ...MOCHE_HUACA_LUNA_ANCHOR_256,
    rotY: FACE_WEST,
    scale: ONE,
    since: 'new_temple_fill',
    grows: true,
  },
  {
    // The Templo Nuevo goes up east of the old one, on Cerro Blanco's slope, not over the same spot.
    asset: 'luna_new',
    ...MOCHE_HUACA_LUNA_NEW_ANCHOR_256,
    rotY: FACE_WEST,
    scale: ONE,
    since: 'new_temple',
    grows: true,
  },
  // The Sol grows with its own work turns: the first body and then the summit.
  { asset: 'sol', ...MOCHE_HUACA_SOL_ANCHOR_256, rotY: FACE_NORTH, scale: ONE, since: 'sol_first', grows: true },
  // Adobe making goes on once the canal brings water: the yard stays for the Sol's segments and repairs.
  { asset: 'adobe_yard', ...MOCHE_ADOBE_YARD_256, rotY: 0, scale: ONE, since: 'adobe_yard' },
];

/**
 * The urban core: compounds, elite residences and workshops in blocks with streets between them, leaving the
 * avenue from the south (x ~148-172) open to the plaza. Positions are a game abstraction of the excavated
 * sector between the huacas. The opening town keeps the west block and the plaza's north side; the eastern
 * and southern blocks are added once the Sol's summit is crowned (`sol_second`), so the core visibly densifies by act.
 */
interface UrbanBlock {
  asset: string;
  x: number;
  z: number;
  rotY: number;
  /** First phase in which the block stands; omitted from the opening. */
  since?: string;
}

const URBAN: readonly UrbanBlock[] = [
  // West block, south of the Huaca del Sol.
  { asset: 'compound', x: 126, z: 103, rotY: 0 },
  { asset: 'workshop', x: 139, z: 103, rotY: 0 },
  { asset: 'compound_elite', x: 127, z: 115, rotY: 0 },
  { asset: 'compound', x: 141, z: 114, rotY: 0 },
  // North of the plaza, between the Sol's arm and the Luna's ramp.
  { asset: 'compound', x: 158.2, z: 70, rotY: FACE_NORTH },
  { asset: 'workshop', x: 170.6, z: 70, rotY: FACE_NORTH },
  // The city grows: the southern residential blocks and the eastern workshop quarter.
  { asset: 'workshop', x: 126, z: 127, rotY: FACE_NORTH, since: 'sol_second' },
  { asset: 'compound', x: 139, z: 126.5, rotY: FACE_NORTH, since: 'sol_second' },
  { asset: 'compound', x: 178, z: 123, rotY: 0, since: 'sol_second' },
  { asset: 'workshop', x: 191, z: 123, rotY: 0, since: 'sol_second' },
  { asset: 'compound_elite', x: 180, z: 137, rotY: FACE_WEST, since: 'sol_second' },
  { asset: 'compound', x: 193, z: 135, rotY: FACE_NORTH, since: 'sol_second' },
  { asset: 'workshop', x: 204, z: 123, rotY: FACE_WEST, since: 'sol_second' },
  { asset: 'compound_elite', x: 207, z: 140, rotY: FACE_WEST, since: 'sol_second' },
];

const URBAN_CORE: readonly ArchPlacement[] = URBAN.map(({ asset, x, z, rotY, since }) => ({
  asset,
  x,
  z,
  rotY,
  scale: ONE,
  ...(since ? { since } : {}),
}));

/** The authored 256 m composition stretched onto the mission's 320 m map. */
export const MOCHE_CITY_LAYOUT: readonly ArchPlacement[] = [...HUACAS, ...URBAN_CORE].map((p) => mocheTransectPoint(p));

/** Phase from which each heritage card stands; omitted cards stand from the opening. */
export const MOCHE_HERITAGE_SINCE: Partial<Record<HeritageBuildingId, string>> = {
  moche_adobes: 'adobe_yard',
  moche_templo_nuevo: 'new_temple',
};

/**
 * The presentation-only crews (rigs, never units): adobe makers at the yard once the canal runs, carriers
 * hauling adobes from the yard up to the Luna's working tiers while the fill rises, townspeople between the
 * urban core and the plaza, and the procession to the new temple's ramp.
 */
export const MOCHE_CREWS = {
  adobeMakers: {
    // From the mud pit to the drying rows and the stacks.
    route: [at(MOCHE_ADOBE_YARD_256, -4.6, -1.6), at(MOCHE_ADOBE_YARD_256, 3.6, -2)].map(mocheTransectPoint),
    stations: [
      { ...at(MOCHE_ADOBE_YARD_256, -2.6, 2.2), yaw: Math.PI },
      { ...at(MOCHE_ADOBE_YARD_256, 0.4, 1.4), yaw: Math.PI },
      { ...at(MOCHE_ADOBE_YARD_256, -6.8, -1.6), yaw: HALF_PI },
    ].map(mocheTransectPoint),
    phases: { adobe_yard: 6, new_temple_fill: 3, new_temple: 3 } as Record<string, number>,
  },
  fillCarriers: {
    // From the cured stacks to the Luna's south flank, where the fill rises.
    route: [at(MOCHE_ADOBE_YARD_256, 3, -3.5), { x: 190, z: 108 }, { x: 186, z: 108 }].map(mocheTransectPoint),
    stations: [
      { x: 182, z: 108, yaw: Math.PI },
      { x: 192, z: 108, yaw: Math.PI },
    ].map(mocheTransectPoint),
    phases: { new_temple_fill: 8 } as Record<string, number>,
  },
  solBuilders: {
    // From the adobe yard across the valley floor to the Sol's south apron.
    route: [at(MOCHE_ADOBE_YARD_256, 3, -3.5), { x: 172, z: 106 }, { x: 160, z: 103 }, { x: 148, z: 100 }].map(
      mocheTransectPoint,
    ),
    stations: [
      { x: 146, z: 100, yaw: Math.PI },
      { x: 150, z: 100, yaw: Math.PI },
    ].map(mocheTransectPoint),
    phases: { sol_first: 6, sol_second: 8 } as Record<string, number>,
  },
  townspeople: {
    // From the west block along the street south of the Sol into the plaza's gate.
    route: [
      { x: 133, z: 108.5 },
      { x: 147, z: 108.5 },
      { x: 152, z: 99 },
      { x: 158, z: 92 },
    ].map(mocheTransectPoint),
    stations: [] as { x: number; z: number; yaw: number }[],
    phases: {
      old_temple: 5,
      adobe_yard: 5,
      new_temple_fill: 4,
      new_temple: 6,
      sol_first: 5,
      sol_second: 6,
      renovation: 6,
      late: 3,
    } as Record<string, number>,
  },
  procession: {
    // Up the avenue from the south, round the old temple's south flank to the new temple's ramp (east).
    route: [
      { x: 160, z: 132 },
      { x: 160, z: 112 },
      { x: 160, z: 108 },
      { x: 185, z: 108 },
      { x: 196, z: 108 },
    ].map(mocheTransectPoint),
    stations: [] as { x: number; z: number; yaw: number }[],
    phases: { new_temple: 12 } as Record<string, number>,
  },
} as const;

/**
 * Chimú: the compound plaza, the terraced platform with the audiencia on its summit, four niched walls on
 * the flanks and north, and the southern niched walls with the 6 m gate.
 */
const CHIMU_COMPOUND: readonly ArchPlacement[] = [
  { asset: 'plaza', ...CHIMU_CITY_ANCHOR, rotY: 0, scale: [0.8, 1, 0.85], lift: 0.02 },
  { asset: 'platform', ...at(CHIMU_CITY_ANCHOR, 0, -1), rotY: 0, scale: ONE },
  { asset: 'audiencia', ...at(CHIMU_CITY_ANCHOR, 0, -1), rotY: 0, scale: ONE, lift: 4.32 },
  { asset: 'niche_wall', ...at(CHIMU_CITY_ANCHOR, -10.5, 0), rotY: Math.PI / 2, scale: ONE },
  { asset: 'niche_wall', ...at(CHIMU_CITY_ANCHOR, 10.5, 0), rotY: -Math.PI / 2, scale: ONE },
  { asset: 'niche_wall', ...at(CHIMU_CITY_ANCHOR, -7, -10.2), rotY: 0, scale: ONE },
  { asset: 'niche_wall', ...at(CHIMU_CITY_ANCHOR, 7, -10.2), rotY: 0, scale: ONE },
  { asset: 'niche_wall', ...at(CHIMU_CITY_ANCHOR, -8, 11.5), rotY: Math.PI, scale: ONE },
  { asset: 'niche_wall', ...at(CHIMU_CITY_ANCHOR, 8, 11.5), rotY: Math.PI, scale: ONE },
];

/**
 * The ciudadela: tall battered perimeter walls with their relief band facing out, on the west, north and
 * south edges of the terrace, the single doorway in the north wall on the compound's axis, and two blocks of
 * storerooms between the north wall and the compound. The real ciudadelas are several hundred metres long;
 * this one encloses the terrace (36 x 36 m).
 */
const WALL_STEP = 12;
const CIUDADELA_X = [-12, 0, 12].map((dx) => CHIMU_CITY_ANCHOR.x + dx);
const CIUDADELA_WEST_X = CHIMU_CITY_ANCHOR.x - 19.2;
const CIUDADELA_NORTH_Z = CHIMU_CIUDADELA_GATE.z;
const CIUDADELA_SOUTH_Z = CIUDADELA_NORTH_Z + 3 * WALL_STEP;
const CHIMU_CIUDADELA: readonly ArchPlacement[] = [
  ...CIUDADELA_X.filter((x) => x !== CHIMU_CIUDADELA_GATE.x).map((x): ArchPlacement => ({
    asset: 'ciudadela_wall',
    x,
    z: CIUDADELA_NORTH_Z,
    rotY: FACE_NORTH,
    scale: ONE,
  })),
  { asset: 'ciudadela_gate', ...CHIMU_CIUDADELA_GATE, rotY: FACE_NORTH, scale: ONE },
  ...CIUDADELA_X.map((x): ArchPlacement => ({ asset: 'ciudadela_wall', x, z: CIUDADELA_SOUTH_Z, rotY: 0, scale: ONE })),
  ...[0.5, 1.5, 2.5].map((k): ArchPlacement => ({
    asset: 'ciudadela_wall',
    x: CIUDADELA_WEST_X,
    z: CIUDADELA_NORTH_Z + k * WALL_STEP,
    rotY: FACE_WEST,
    scale: ONE,
  })),
  { asset: 'depositos', x: CIUDADELA_X[0]!, z: CIUDADELA_NORTH_Z + 4.5, rotY: 0, scale: [1, 1, 0.85] },
  { asset: 'depositos', x: CIUDADELA_X[2]!, z: CIUDADELA_NORTH_Z + 4.5, rotY: 0, scale: [1, 1, 0.85] },
];

/**
 * The Inca works: the crew's heaps at the canal intake until the bank closes it, and the administrative
 * centre west of the ciudadela after the capitulation.
 */
const CHIMU_INCA_WORKS: readonly ArchPlacement[] = [
  {
    asset: 'dam_works',
    x: CHIMU_CANAL_GATE.x + 4.5 * Math.sin(CHIMU_CANAL_YAW),
    z: CHIMU_CANAL_GATE.z + 4.5 * Math.cos(CHIMU_CANAL_YAW),
    rotY: CHIMU_CANAL_YAW,
    scale: ONE,
    until: 'dam',
  },
  { asset: 'dam', ...CHIMU_DAM, rotY: CHIMU_CANAL_YAW + HALF_PI, scale: ONE, since: 'dam' },
  {
    asset: 'inca_tambo_works',
    phaseAssets: { inca_admin: 'inca_tambo' },
    ...CHIMU_TAMBO,
    rotY: FACE_EAST,
    scale: ONE,
    since: 'inca_works',
  },
];

export const CHIMU_CITY_LAYOUT: readonly ArchPlacement[] = [...CHIMU_COMPOUND, ...CHIMU_CIUDADELA, ...CHIMU_INCA_WORKS];

/**
 * The doorway's two halves block on their own (one footprint for the piece would close the passage). The gate
 * faces north, so its jambs step out to the north of the wall line.
 */
const GATE_HALF = { offset: 3.78, w: 4.55, dzMin: -2.55, dzMax: 1.45 };
function ciudadelaGateBlockers(): SiteBlocker[] {
  const { x, z } = CHIMU_CIUDADELA_GATE;
  const d = GATE_HALF.dzMax - GATE_HALF.dzMin;
  const cz = z + (GATE_HALF.dzMin + GATE_HALF.dzMax) / 2;
  return [-1, 1].map((side) => ({ x: x + side * GATE_HALF.offset, z: cz, w: GATE_HALF.w, d }));
}

/**
 * The presentation-only crews (rigs, never units): the people of Chan Chan between the doorway and the
 * plaza while the city is Chimú, the Inca masons at the centre's works, and Inca officials and Chimú
 * townspeople between the finished centre and the ciudadela.
 */
export const CHIMU_CREWS = {
  townspeople: {
    route: [
      { x: CHIMU_CIUDADELA_GATE.x, z: CHIMU_CIUDADELA_GATE.z - 6 },
      { x: CHIMU_CIUDADELA_GATE.x, z: CHIMU_CIUDADELA_GATE.z + 4 },
      { x: CHIMU_CITY_ANCHOR.x, z: CHIMU_CITY_ANCHOR.z - 4 },
    ],
    stations: [] as { x: number; z: number; yaw: number }[],
    phases: { chimor: 6, dam: 6, inca_works: 4 } as Record<string, number>,
  },
  masons: {
    route: [at(CHIMU_TAMBO_GATE, 2, 6), at(CHIMU_TAMBO_GATE, 0, 0), at(CHIMU_TAMBO_GATE, 2, -6)],
    stations: [
      { ...at(CHIMU_TAMBO, 9.8, -10), yaw: Math.PI },
      { ...at(CHIMU_TAMBO, 9.8, 10), yaw: 0 },
      { ...at(CHIMU_TAMBO, -10, 0), yaw: HALF_PI },
    ],
    phases: { inca_works: 8 } as Record<string, number>,
  },
  officials: {
    route: [at(CHIMU_TAMBO_GATE, 1, 0), { x: 172, z: 112 }, { x: CHIMU_CITY_ANCHOR.x - 4, z: 110 }],
    stations: [] as { x: number; z: number; yaw: number }[],
    phases: { inca_admin: 6 } as Record<string, number>,
  },
} as const;

/** Every solid piece blocks; the plaza floor and the audiencia's own hall stay as drawn. */
export function mocheCityBlockers() {
  return layoutBlockers(MOCHE_CITY_LAYOUT, MOCHE_KIT_FOOTPRINTS);
}

export function chimuCityBlockers(): SiteBlocker[] {
  return [...layoutBlockers(CHIMU_CITY_LAYOUT, MOCHE_KIT_FOOTPRINTS), ...ciudadelaGateBlockers()];
}

/** The composition each north-coast site draws; both share the kit and its materials. */
export const MOCHE_LAYOUTS = {
  moche_site: MOCHE_CITY_LAYOUT,
  chimu_site: CHIMU_CITY_LAYOUT,
} as const;
