import { layoutBlockers, type ArchFootprint, type ArchPlacement } from './architectureKit';
import { chimuPoint } from './chimuSite';
import { SINGLE_PHASE, type SitePhasePlan } from './sitePhases';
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
 * (Uceda and Morales 2010). The mission plays one rebuild: the older temple in use, the adobe yard the
 * opened canal feeds, the chambered fill rising over the old temple, and the new temple with its stepped
 * façade of frieze registers.
 */
export const MOCHE_PHASE_PLAN: SitePhasePlan = {
  phases: ['old_temple', 'adobe_yard', 'new_temple_fill', 'new_temple'],
  initial: 'old_temple',
};
/** Chan Chan stays a single-phase composition. */
export const CHIMU_PHASE_PLAN: SitePhasePlan = SINGLE_PHASE;

const ONE: [number, number, number] = [1, 1, 1];
const at = (anchor: { x: number; z: number }, dx: number, dz: number) => ({ x: anchor.x + dx, z: anchor.z + dz });
const HALF_PI = Math.PI / 2;
/** Yaw that turns a kit piece (front +Z, south) to face west (-X) or north (-Z). */
const FACE_WEST = -HALF_PI;
const FACE_NORTH = Math.PI;

/**
 * The Huacas de Moche in world metres on the 256 m map (x east, z south; the river runs north of the site and
 * Cerro Blanco rises east). The plan follows the documented arrangement, compressed for the game: the Huaca
 * del Sol west with its ramp to the north, the Huaca de la Luna east at the foot of Cerro Blanco with its
 * plaza in front, and the urban core of compounds and workshops between and around them.
 */
/** Plaza 1, in front of the Huaca de la Luna: the plaza the mission holds. */
export const MOCHE_CITY_ANCHOR = { x: 164, z: 92 };
export const MOCHE_HUACA_SOL_ANCHOR = { x: 136, z: 86 };
export const MOCHE_HUACA_LUNA_ANCHOR = { x: 186, z: 92 };
/** The Luna's stepped façade on the plaza, where the friezes face the west. */
export const MOCHE_LUNA_FACADE = { x: 174.6, z: 92 };
/** The adobe makers' yard south of the Luna, fed by the canal from the adobe-yard phase. */
export const MOCHE_ADOBE_YARD = { x: 182, z: 113 };
/** The middle of the urban core's west block, south of the Huaca del Sol. */
export const MOCHE_URBAN_CORE = { x: 133, z: 115 };
/** The Chimú compound centre, on the 256 m transect. */
export const CHIMU_CITY_ANCHOR = chimuPoint({ x: 142.8, z: 65 });
/** The walkable plaza point south of the platform; the site anchor and camera frame read from it. */
export const CHIMU_SITE_ANCHOR = at(CHIMU_CITY_ANCHOR, 0, 4.5);

/**
 * Solid footprints in model space (Blender bounds, game +Z = Blender -Y). The Luna and Sol ramps stay
 * walkable (the units climb no ramp, but they must reach the façade); the Sol's front arm is solid. The
 * plaza floors and the adobe yard have none. A temple is keyed by its base asset: the old temple by its own
 * bounds, the rebuild by the new platform the fill and the new temple share.
 */
export const MOCHE_KIT_FOOTPRINTS: Partial<Record<string, ArchFootprint>> = {
  luna_old: { minX: -11, maxX: 11, minZ: -8, maxZ: 12 },
  luna_fill: { minX: -15, maxX: 15, minZ: -12, maxZ: 12 },
  sol: { minX: -15, maxX: 15, minZ: -11, maxZ: 19 },
  compound: { minX: -5, maxX: 5, minZ: -4, maxZ: 4 },
  compound_elite: { minX: -7, maxX: 7, minZ: -5.5, maxZ: 5.5 },
  workshop: { minX: -5, maxX: 5, minZ: -4, maxZ: 4 },
  platform: { minX: -7, maxX: 7, minZ: -5, maxZ: 9.4 },
  audiencia: { minX: -4.5, maxX: 4.5, minZ: -3.5, maxZ: 3.5 },
  niche_wall: { minX: -5.07, maxX: 5.07, minZ: -0.76, maxZ: 0.76 },
};

const HUACAS: readonly ArchPlacement[] = [
  { asset: 'plaza_luna', ...MOCHE_CITY_ANCHOR, rotY: FACE_WEST, scale: ONE },
  // The older temple stands until the rebuild buries it.
  { asset: 'luna_old', ...MOCHE_HUACA_LUNA_ANCHOR, rotY: FACE_WEST, scale: ONE, until: 'new_temple_fill' },
  {
    asset: 'luna_fill',
    phaseAssets: { new_temple: 'luna_new' },
    ...MOCHE_HUACA_LUNA_ANCHOR,
    rotY: FACE_WEST,
    scale: ONE,
    since: 'new_temple_fill',
  },
  { asset: 'sol', ...MOCHE_HUACA_SOL_ANCHOR, rotY: FACE_NORTH, scale: ONE },
  // Adobe making goes on once the canal brings water: the yard stays for the Sol's segments and repairs.
  { asset: 'adobe_yard', ...MOCHE_ADOBE_YARD, rotY: 0, scale: ONE, since: 'adobe_yard' },
];

/**
 * The urban core: compounds, elite residences and workshops in blocks with streets between them, leaving the
 * avenue from the south (x ~148-172) open to the plaza. Positions are a game abstraction of the excavated
 * sector between the huacas.
 */
const URBAN: readonly [string, number, number, number][] = [
  // West block, south of the Huaca del Sol.
  ['compound', 126, 103, 0],
  ['workshop', 139, 103, 0],
  ['compound_elite', 127, 115, 0],
  ['compound', 141, 114, 0],
  ['workshop', 126, 127, FACE_NORTH],
  ['compound', 139, 126.5, FACE_NORTH],
  // North of the plaza, between the Sol's arm and the Luna's ramp.
  ['compound', 158.2, 70, FACE_NORTH],
  ['workshop', 170.6, 70, FACE_NORTH],
  // East block, south of the adobe yard.
  ['compound', 178, 123, 0],
  ['workshop', 191, 123, 0],
  ['compound_elite', 180, 137, FACE_WEST],
  ['compound', 193, 135, FACE_NORTH],
];

const URBAN_CORE: readonly ArchPlacement[] = URBAN.map(([asset, x, z, rotY]) => ({ asset, x, z, rotY, scale: ONE }));

export const MOCHE_CITY_LAYOUT: readonly ArchPlacement[] = [...HUACAS, ...URBAN_CORE];

/** Phase from which each heritage card stands; omitted cards stand from the opening. */
export const MOCHE_HERITAGE_SINCE: Partial<Record<HeritageBuildingId, string>> = {
  moche_adobes: 'adobe_yard',
};

/**
 * The presentation-only crews (rigs, never units): adobe makers at the yard once the canal runs, carriers
 * hauling adobes from the yard up to the Luna's working tiers while the fill rises, townspeople between the
 * urban core and the plaza, and the procession to the new temple's ramp.
 */
export const MOCHE_CREWS = {
  adobeMakers: {
    // From the mud pit to the drying rows and the stacks.
    route: [at(MOCHE_ADOBE_YARD, -4.6, -1.6), at(MOCHE_ADOBE_YARD, 3.6, -2)],
    stations: [
      { ...at(MOCHE_ADOBE_YARD, -2.6, 2.2), yaw: Math.PI },
      { ...at(MOCHE_ADOBE_YARD, 0.4, 1.4), yaw: Math.PI },
      { ...at(MOCHE_ADOBE_YARD, -6.8, -1.6), yaw: HALF_PI },
    ],
    phases: { adobe_yard: 6, new_temple_fill: 3, new_temple: 3 } as Record<string, number>,
  },
  fillCarriers: {
    // From the cured stacks to the Luna's south flank, where the fill rises.
    route: [at(MOCHE_ADOBE_YARD, 3, -3.5), { x: 184, z: 108.6 }, { x: 179, z: 108.4 }],
    stations: [
      { x: 176.4, z: 108.2, yaw: Math.PI },
      { x: 190.5, z: 108.4, yaw: Math.PI },
    ],
    phases: { new_temple_fill: 8 } as Record<string, number>,
  },
  townspeople: {
    // From the west block along the street south of the Sol into the plaza's gate.
    route: [
      { x: 133, z: 108.5 },
      { x: 147, z: 108.5 },
      { x: 152, z: 99 },
      { x: 158, z: 92 },
    ],
    stations: [] as { x: number; z: number; yaw: number }[],
    phases: { old_temple: 5, adobe_yard: 5, new_temple_fill: 4, new_temple: 6 } as Record<string, number>,
  },
  procession: {
    // Up the avenue from the south, through the plaza gate to the foot of the new temple's ramp.
    route: [
      { x: 160, z: 132 },
      { x: 160, z: 112 },
      { x: 156, z: 96 },
      { x: 163, z: 88 },
      { x: 166, z: 80 },
    ],
    stations: [] as { x: number; z: number; yaw: number }[],
    phases: { new_temple: 12 } as Record<string, number>,
  },
} as const;

/**
 * Chimú: the compound plaza, the terraced platform with the audiencia on its summit, four niched walls on
 * the flanks and north, and the southern niched walls with the 6 m gate the approach passes through.
 */
export const CHIMU_CITY_LAYOUT: readonly ArchPlacement[] = [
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

/** Every solid piece blocks; the plaza floor and the audiencia's own hall stay as drawn. */
export function mocheCityBlockers() {
  return layoutBlockers(MOCHE_CITY_LAYOUT, MOCHE_KIT_FOOTPRINTS);
}

export function chimuCityBlockers() {
  return layoutBlockers(CHIMU_CITY_LAYOUT, MOCHE_KIT_FOOTPRINTS);
}

/** The composition each north-coast site draws; both share the kit and its materials. */
export const MOCHE_LAYOUTS = {
  moche_site: MOCHE_CITY_LAYOUT,
  chimu_site: CHIMU_CITY_LAYOUT,
} as const;
