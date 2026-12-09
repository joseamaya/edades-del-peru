import { layoutBlockers, type ArchFootprint, type ArchPlacement } from './architectureKit';
import { chancaPoint, yahuarPoint } from './chancaSite';
import { SINGLE_PHASE, type SitePhasePlan } from './sitePhases';
import type { HeritageBuildingId } from './heritage';
import { YAHUAR_CARMENCA_LAYOUT } from './yahuarCusco';

/**
 * The highland sites, assembled from the shared Wari architecture kit
 * (`scripts/blender/build_wari_architecture_kit.py`): the Wari capital (`m4_wari`), the Chanca pucará of
 * Yahuar Pampa (`m5_yahuar_pampa`) and the Vilcabamba refuge.
 *
 * The capital follows the documented sectors of Huari (Isbell, Brewster-Wray and Spickard 1991; Isbell and
 * McEwan 1991), compressed for the game; the pucará is a representative massing. One placement list and one
 * blocker list per site keep what is drawn and what blocks in sync.
 */
/**
 * At Moraduchayuq the Wari dismantled a semi-subterranean temple of fine cut stone and built an orthogonal
 * compound of patio groups over it (Isbell, Brewster-Wray and Spickard 1991). The mission plays that
 * rebuild with its acts: the capital with the old temple, the compound going up while the provincial network
 * is laid out, and the finished patio groups once the network holds.
 */
export const WARI_PHASE_PLAN: SitePhasePlan = {
  phases: ['capital', 'patio_works', 'patio_groups'],
  initial: 'capital',
};
/**
 * The default for a highland site without its own plan. The Vilcabamba refuge draws no phased piece: its phases
 * are the court's works (`vilcabambaWorks.ts`); the Chanca pucará follows Yahuar Pampa's plan.
 */
export const HIGHLAND_PHASE_PLAN: SitePhasePlan = SINGLE_PHASE;

const ONE: [number, number, number] = [1, 1, 1];
const at = (anchor: { x: number; z: number }, dx: number, dz: number) => ({ x: anchor.x + dx, z: anchor.z + dz });
const HALF_PI = Math.PI / 2;
/** Yaw that turns a kit piece (front +Z, south) to face west (-X). */
const FACE_WEST = -HALF_PI;

/**
 * The Wari capital in world metres on the 256 m map (x east, z south). The ceremonial plaza sits in the
 * middle with the provincial road entering from the south; the D-shaped temple of Vegachayoq Moqo closes its
 * north, Moraduchayuq stands east of it, the chambers of Cheqo Wasi south-east and a great walled enclosure
 * west.
 */
export const WARI_CITY_ANCHOR = { x: 143.3, z: 122 };
/** The middle of the D-shaped temple's straight wall, where its single doorway opens on the plaza. */
export const WARI_TEMPLE_D = { x: 143.3, z: 110 };
/** Moraduchayuq: the old semi-subterranean temple, then the patio-group compound over it. */
export const WARI_MORADUCHAYUQ = { x: 165, z: 104 };
/** The masons' yard south of the compound while it goes up. */
export const WARI_STONE_YARD = { x: 167, z: 127 };
/** Cheqo Wasi, the megalithic chambers. */
export const WARI_CHEQO_WASI = { x: 166, z: 139 };
/** The great walled enclosure west of the plaza. */
export const WARI_ENCLOSURE = { x: 117, z: 108 };
/** The Chanca pucará, on Yahuar Pampa's 320 m map. */
export const CHANCA_CITY_ANCHOR = yahuarPoint(chancaPoint({ x: 112.4, z: 60.8 }));

/**
 * Solid footprints in model space (Blender bounds, game +Z = Blender -Y). The plaza floor has none and the
 * andén is a low step (1.2 m), so both stay walkable; the walls, towers and buildings block. The compound
 * is keyed by its foundation (the placement's base asset): the finished patio groups stand on the same plan.
 */
export const WARI_KIT_FOOTPRINTS: Partial<Record<string, ArchFootprint>> = {
  d_temple: { minX: -9, maxX: 9, minZ: -9, maxZ: 9.5 },
  gallery: { minX: -7.15, maxX: 7.15, minZ: -2.65, maxZ: 2.65 },
  room: { minX: -3.6, maxX: 3.75, minZ: -2.7, maxZ: 2.7 },
  room_row: { minX: -11.55, maxX: 11.85, minZ: -2.7, maxZ: 2.7 },
  pukara_wall: { minX: -5, maxX: 5, minZ: -1.05, maxZ: 1.05 },
  tower: { minX: -1.85, maxX: 1.85, minZ: -1.85, maxZ: 1.85 },
  mural: { minX: -5.1, maxX: 5.1, minZ: -0.35, maxZ: 0.35 },
  // The andén is a low step (1.2 m): it reads as ground and stays walkable, like the plaza floor.
  altar: { minX: -1.6, maxX: 1.6, minZ: -1.2, maxZ: 1.2 },
  d_enclosure: { minX: -10.3, maxX: 10.3, minZ: -10.3, maxZ: 0.75 },
  sunken_temple: { minX: -7.5, maxX: 7.5, minZ: -7.5, maxZ: 7.7 },
  patio_foundation: { minX: -16.25, maxX: 16.25, minZ: -8.25, maxZ: 8.25 },
  chambers: { minX: -7, maxX: 7, minZ: -5.05, maxZ: 5.05 },
  great_wall: { minX: -5, maxX: 5, minZ: -0.85, maxZ: 0.85 },
  stone_yard: { minX: -3.9, maxX: 3.5, minZ: -2.4, maxZ: 2.5 },
};

/** The ceremonial core: the plaza, the D-shaped temple, the altar before its door and the painted panels. */
const WARI_CORE: readonly ArchPlacement[] = [
  { asset: 'plaza', ...WARI_CITY_ANCHOR, rotY: 0, scale: [0.85, 1, 1], lift: 0.02 },
  { asset: 'd_enclosure', ...WARI_TEMPLE_D, rotY: 0, scale: ONE },
  { asset: 'altar', ...at(WARI_CITY_ANCHOR, 0, -3.5), rotY: 0, scale: ONE },
  // The painted panels flank the plaza's south entrance, where the road comes in.
  { asset: 'mural', ...at(WARI_CITY_ANCHOR, -8.3, 11.5), rotY: Math.PI, scale: ONE },
  { asset: 'mural', ...at(WARI_CITY_ANCHOR, 8.3, 11.5), rotY: Math.PI, scale: ONE },
];

/** Moraduchayuq: the old temple until the works begin, then the compound's foundation and its patio groups. */
const WARI_COMPOUND: readonly ArchPlacement[] = [
  { asset: 'sunken_temple', ...WARI_MORADUCHAYUQ, rotY: 0, scale: ONE, until: 'patio_works' },
  {
    asset: 'patio_foundation',
    phaseAssets: { patio_groups: 'patio_group' },
    ...WARI_MORADUCHAYUQ,
    // The doorways face the plaza.
    rotY: FACE_WEST,
    scale: ONE,
    since: 'patio_works',
  },
  { asset: 'stone_yard', ...WARI_STONE_YARD, rotY: 0, scale: ONE, since: 'patio_works', until: 'patio_groups' },
  { asset: 'chambers', ...WARI_CHEQO_WASI, rotY: 0, scale: ONE },
];

/**
 * The great enclosure: high walls round a gallery and two houses, its gate on the south; and the houses of
 * the capital north-west and south-west of it. Positions are a game abstraction of the walled sectors.
 */
const WALL_LONG: [number, number, number] = [1.2, 1, 1];
const WALL_GATE: [number, number, number] = [0.7, 1, 1];
const WARI_ENCLOSURES: readonly ArchPlacement[] = [
  { asset: 'great_wall', ...at(WARI_ENCLOSURE, -6, -10), rotY: 0, scale: WALL_LONG },
  { asset: 'great_wall', ...at(WARI_ENCLOSURE, 6, -10), rotY: 0, scale: WALL_LONG },
  { asset: 'great_wall', ...at(WARI_ENCLOSURE, -8.5, 10), rotY: Math.PI, scale: WALL_GATE },
  { asset: 'great_wall', ...at(WARI_ENCLOSURE, 8.5, 10), rotY: Math.PI, scale: WALL_GATE },
  { asset: 'great_wall', ...at(WARI_ENCLOSURE, -12, -5), rotY: HALF_PI, scale: ONE },
  { asset: 'great_wall', ...at(WARI_ENCLOSURE, -12, 5), rotY: HALF_PI, scale: ONE },
  { asset: 'great_wall', ...at(WARI_ENCLOSURE, 12, -5), rotY: -HALF_PI, scale: ONE },
  { asset: 'great_wall', ...at(WARI_ENCLOSURE, 12, 5), rotY: -HALF_PI, scale: ONE },
  { asset: 'gallery', ...at(WARI_ENCLOSURE, 0, -4.5), rotY: 0, scale: [0.85, 1, 1] },
  { asset: 'room', ...at(WARI_ENCLOSURE, -5.4, 4), rotY: 0, scale: ONE },
  { asset: 'room', ...at(WARI_ENCLOSURE, 5.3, 4), rotY: 0, scale: ONE },
  { asset: 'room_row', x: 118.5, z: 89, rotY: 0, scale: ONE },
  { asset: 'room_row', x: 118, z: 128, rotY: Math.PI, scale: ONE },
];

export const WARI_CITY_LAYOUT: readonly ArchPlacement[] = [...WARI_CORE, ...WARI_COMPOUND, ...WARI_ENCLOSURES];

/** Phase from which each heritage card stands; omitted cards stand from the opening. */
export const WARI_HERITAGE_SINCE: Partial<Record<HeritageBuildingId, string>> = {};

/**
 * The presentation-only crews (rigs, never units): masons hauling stone from the yard to the compound's
 * walls while they go up, townspeople between the plaza and the temple, mourners to Cheqo Wasi, a procession
 * of officiants from the old temple to the D-shaped temple, and llama caravans bringing the provinces' goods
 * into the finished patio groups.
 */
export const WARI_CREWS = {
  masons: {
    route: [at(WARI_STONE_YARD, -1, -2.6), { x: 155.4, z: 122.6 }, { x: 155.4, z: 100 }],
    stations: [
      { x: 155.8, z: 96, yaw: HALF_PI },
      { x: 161, z: 121.2, yaw: Math.PI },
      { x: 169, z: 121.2, yaw: Math.PI },
    ],
    phases: { patio_works: 8 } as Record<string, number>,
  },
  townspeople: {
    // From the south entrance across the plaza to the temple's doorway.
    route: [at(WARI_CITY_ANCHOR, -1, 10), at(WARI_CITY_ANCHOR, -1.5, 0), { x: 142.4, z: 111.6 }],
    stations: [] as { x: number; z: number; yaw: number }[],
    phases: { capital: 5, patio_works: 5, patio_groups: 5 } as Record<string, number>,
  },
  mourners: {
    // From the plaza's south-east corner to the chambers' gate.
    route: [at(WARI_CITY_ANCHOR, 8, 9), { x: 157.5, z: 140 }, { x: 160.5, z: 145.6 }, { x: 166, z: 145.6 }],
    stations: [] as { x: number; z: number; yaw: number }[],
    phases: { capital: 4, patio_works: 3, patio_groups: 4 } as Record<string, number>,
  },
  procession: {
    // From the old temple's stair, west along the plaza's north edge, to the D-shaped temple's doorway.
    route: [at(WARI_MORADUCHAYUQ, 0, 9), { x: 156, z: 114 }, { x: 150, z: 113 }, { x: 144.2, z: 111.6 }],
    stations: [] as { x: number; z: number; yaw: number }[],
    phases: { capital: 7 } as Record<string, number>,
  },
  caravans: {
    // Up the provincial road from the south, across the plaza to the compound's south doorway.
    route: [{ x: 143.3, z: 152 }, at(WARI_CITY_ANCHOR, 0, 12.5), at(WARI_CITY_ANCHOR, 7, 6), { x: 155.4, z: 112 }],
    stations: [] as { x: number; z: number; yaw: number }[],
    phases: { patio_groups: 10 } as Record<string, number>,
  },
} as const;

/**
 * Chanca: the terraced enclosure, the thick walls on three sides and the two southern segments that leave
 * the gate, the round towers at the corners and the altar on the terrace.
 */
export const CHANCA_CITY_LAYOUT: readonly ArchPlacement[] = [
  { asset: 'plaza', ...CHANCA_CITY_ANCHOR, rotY: 0, scale: [0.5, 1, 0.6], lift: 0.02 },
  { asset: 'terrace', ...CHANCA_CITY_ANCHOR, rotY: 0, scale: [0.8, 1, 0.8] },
  { asset: 'altar', ...CHANCA_CITY_ANCHOR, rotY: 0, scale: ONE, lift: 1.12 },
  { asset: 'pukara_wall', ...at(CHANCA_CITY_ANCHOR, 0, -6.2), rotY: 0, scale: [1.4, 1, 1] },
  { asset: 'pukara_wall', ...at(CHANCA_CITY_ANCHOR, -7.6, 0), rotY: Math.PI / 2, scale: ONE },
  { asset: 'pukara_wall', ...at(CHANCA_CITY_ANCHOR, 7.6, 0), rotY: -Math.PI / 2, scale: ONE },
  { asset: 'pukara_wall', ...at(CHANCA_CITY_ANCHOR, -5.2, 6.4), rotY: 0, scale: [0.6, 1, 1] },
  { asset: 'pukara_wall', ...at(CHANCA_CITY_ANCHOR, 5.2, 6.4), rotY: 0, scale: [0.6, 1, 1] },
  { asset: 'tower', ...at(CHANCA_CITY_ANCHOR, -9.3, -8.7), rotY: 0, scale: ONE },
  { asset: 'tower', ...at(CHANCA_CITY_ANCHOR, 9.3, -8.7), rotY: 0, scale: ONE },
  { asset: 'tower', ...at(CHANCA_CITY_ANCHOR, -10.2, 7.6), rotY: 0, scale: ONE },
  { asset: 'tower', ...at(CHANCA_CITY_ANCHOR, 10.2, 7.6), rotY: 0, scale: ONE },
];

/** Every solid piece blocks; the plaza floor stays walkable and the lifted altar rides the terrace. */
export function wariCityBlockers() {
  return layoutBlockers(WARI_CITY_LAYOUT, WARI_KIT_FOOTPRINTS);
}

/** The pucará and the Carmenca works of Yahuar Pampa (`yahuarCusco.ts`), drawn by the same highland kit. */
export const YAHUAR_HIGHLAND_LAYOUT: readonly ArchPlacement[] = [...CHANCA_CITY_LAYOUT, ...YAHUAR_CARMENCA_LAYOUT];

export function chancaCityBlockers() {
  return layoutBlockers(YAHUAR_HIGHLAND_LAYOUT, WARI_KIT_FOOTPRINTS);
}

/**
 * Vilcabamba (Espíritu Pampa): a low cloud-forest refuge built from the highland kit's domestic pieces —
 * longhouses, a small plaza, a perimeter wall and the Huayna Pucará tower. It is a late-Inca settlement, not
 * an imperial complex, so the D-shaped temple, the galleries and the niches stay out of it.
 *
 * The perimeter wall is closed on three sides and keeps a **wide south gate** (about 10 m): the refuge must never be a sealed box (the
 * no-walkable-building rule needs a way in for the mission's columns).
 */
export const VILCABAMBA_REFUGE_ANCHOR = { x: 180, z: 97 } as const;

export const VILCABAMBA_REFUGE_LAYOUT: readonly ArchPlacement[] = [
  { asset: 'plaza', ...at(VILCABAMBA_REFUGE_ANCHOR, 0, 2), rotY: 0, scale: [0.42, 1, 0.34], lift: 0.02 },
  { asset: 'room', ...at(VILCABAMBA_REFUGE_ANCHOR, -4.6, -6), rotY: 0, scale: [0.7, 1, 0.7] },
  { asset: 'room', ...at(VILCABAMBA_REFUGE_ANCHOR, 2.8, -6), rotY: 0, scale: [0.7, 1, 0.7] },
  { asset: 'room', ...at(VILCABAMBA_REFUGE_ANCHOR, -5, 3), rotY: Math.PI / 2, scale: [0.8, 1, 0.8] },
  { asset: 'pukara_wall', ...at(VILCABAMBA_REFUGE_ANCHOR, 0, -11), rotY: 0, scale: [1.86, 1, 1] },
  { asset: 'pukara_wall', ...at(VILCABAMBA_REFUGE_ANCHOR, -10.5, -2), rotY: Math.PI / 2, scale: [2, 1, 1] },
  { asset: 'pukara_wall', ...at(VILCABAMBA_REFUGE_ANCHOR, 10.5, -2), rotY: -Math.PI / 2, scale: [2, 1, 1] },
  { asset: 'pukara_wall', ...at(VILCABAMBA_REFUGE_ANCHOR, -8.2, 9), rotY: 0, scale: [0.62, 1, 1] },
  { asset: 'pukara_wall', ...at(VILCABAMBA_REFUGE_ANCHOR, 8.2, 9), rotY: 0, scale: [0.62, 1, 1] },
  { asset: 'tower', ...at(VILCABAMBA_REFUGE_ANCHOR, 5.5, 4.5), rotY: 0, scale: [0.8, 1, 0.8] },
];

/**
 * The longhouses the 1572 fire lights (`MissionDef.fires`, on `a3_evacua`): the refuge burns behind the court.
 * A `room` walls up to 2.6 m under a ~1.5 m thatch gable, so the flames sit mid-roof; the positions are read
 * from the layout so a moved house takes its fire with it.
 */
export const VILCABAMBA_REFUGE_FIRES = VILCABAMBA_REFUGE_LAYOUT.filter((p) => p.asset === 'room').map((p) => ({
  pos: { dx: p.x, dz: p.z },
  count: 2,
  height: 3.4,
}));

export function vilcabambaRefugeBlockers() {
  return layoutBlockers(VILCABAMBA_REFUGE_LAYOUT, WARI_KIT_FOOTPRINTS);
}

/** The composition each highland site draws; all three share the kit and its materials. */
export const WARI_LAYOUTS = {
  wari_site: WARI_CITY_LAYOUT,
  chanca_site: YAHUAR_HIGHLAND_LAYOUT,
  vilcabamba_site: VILCABAMBA_REFUGE_LAYOUT,
} as const;
