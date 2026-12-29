import { layoutBlockers, type ArchFootprint, type ArchPlacement } from './architectureKit';
import { mocheTransectPoint } from './mocheSite';
import type { SitePhasePlan } from './sitePhases';
import type { HeritageBuildingId } from './heritage';

/**
 * The Huacas del Sol y de la Luna (`m3_moche_recuay`), assembled from the north-coast adobe kit
 * (`scripts/blender/build_moche_architecture_kit.py`) that Chan Chan (`chimuCity.ts`) shares.
 *
 * A representative massing, not a survey: battered tiered platforms and painted frieze registers. One
 * placement list and one blocker list keep what is drawn and what blocks in sync.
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
  burial_platform: { minX: -6.6, maxX: 6.3, minZ: -3.5, maxZ: 3.5 },
  podium: { minX: -5, maxX: 5, minZ: -1.55, maxZ: 1.5 },
  huachaque: { minX: -4.5, maxX: 4.5, minZ: -3.5, maxZ: 3.5 },
  audiencia: { minX: -3.6, maxX: 3.6, minZ: -3, maxZ: 3.4 },
  niche_wall: { minX: -5.07, maxX: 5.07, minZ: -0.76, maxZ: 0.76 },
  ciudadela_wall: { minX: -6.1, maxX: 6.1, minZ: -1.45, maxZ: 1.45 },
  depositos: { minX: -4.55, maxX: 4.55, minZ: -3.56, maxZ: 3.56 },
  fortaleza: { minX: -12.4, maxX: 12.4, minZ: -9.8, maxZ: 10.6 },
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

/** Where the people of the Luna's plaza stand round its centre (m): the crowd's size and places are the game's. */
const PLAZA_CROWD = [
  [-4.6, -5.2],
  [-3.1, -3.4],
  [-5.2, -1.6],
  [-2.4, -0.9],
  [-4.1, 0.8],
  [-2.8, 2.6],
  [-5.4, 3.3],
  [-3.6, 5],
  [-0.9, -4.4],
  [-0.4, 1.4],
  [-1.2, 4.2],
  [-6.6, 0.4],
] as const;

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
  celebrants: {
    // The community gathered before the repainted friezes: a loose crowd on the plaza floor, facing the Luna.
    route: [
      { x: 158, z: 92 },
      { x: 166, z: 92 },
    ].map(mocheTransectPoint),
    stations: PLAZA_CROWD.map(([dx, dz]) => ({ ...at(MOCHE_CITY_ANCHOR_256, dx, dz), yaw: HALF_PI })).map(
      mocheTransectPoint,
    ),
    phases: { renovation: PLAZA_CROWD.length } as Record<string, number>,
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

/** Every solid piece blocks; the plaza floor and the audiencia's own hall stay as drawn. */
export function mocheCityBlockers() {
  return layoutBlockers(MOCHE_CITY_LAYOUT, MOCHE_KIT_FOOTPRINTS);
}
