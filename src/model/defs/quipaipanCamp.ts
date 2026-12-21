import { layoutBlockers, type ArchFootprint, type ArchPlacement } from './architectureKit';
import { CUSCO_CITY_LAYOUT, CUSCO_KIT_FOOTPRINTS } from './cuscoCity';
import type { SitePhasePlan } from './sitePhases';

/**
 * La Guerra Civil (`m6b_guerra_civil`) on its own 320 m map, drawn from Sarmiento (chs. LXIV-LXVII): the
 * army's road from Curahuasi in the north-west, the Cotabamba river across the middle, the grass plateau of
 * Huanacu-pampa with its ravine in the south, and Cusco in the north-east, with the houses of Quiuipay half a
 * league from it. The Cusco kit draws the city (the shared `cuscoCity.ts` composition, moved as a whole to the
 * north-east corner) and the army's works, following the mission's acts:
 * - `camp`: the army's camp on the road, its qollqas going up on a levelled terrace.
 * - `qollqas`: the storehouses stand, stocked for the march (Act I's work turn).
 * - `quiuipay_works`: after the capture the victors make the houses of Quiuipay their headquarters (Sarmiento,
 *   ch. LXV) and repair and roof them.
 * - `quiuipay`: the headquarters stands, with the guard's hall and the house where Huáscar was kept.
 *
 * Sarmiento documents the houses of Quiuipay, not their plan: the walled kancha is inferred. Storehouses in rows
 * on the royal roads are documented (LeVine, *Inka Storage Systems*); these are a representative row.
 * Positions are world metres on the 320 m map (x east, z south).
 */
export const QUIPAIPAN_PHASE_PLAN: SitePhasePlan = {
  phases: ['camp', 'qollqas', 'quiuipay_works', 'quiuipay'],
  initial: 'camp',
};

/** The map: authored natively at 320 m (`scripts/build_quipaipan_heightmap.py`). */
export const QUIPAIPAN_MAP_SIZE = 320;

const ONE: [number, number, number] = [1, 1, 1];
const HALF_PI = Math.PI / 2;
/** Yaw that turns a kit piece (front +Z) to face west (-X), towards the camp. */
const FACE_WEST = -HALF_PI;
/** Yaw that keeps a kit piece facing south (+Z), towards the road from the Cotabamba bridge. */
const FACE_SOUTH = 0;
const at = (anchor: { x: number; z: number }, dx: number, dz: number) => ({ x: anchor.x + dx, z: anchor.z + dz });

/** Where the shared Cusco composition's plaza stands in its own frame (`cuscoIncaPoint(124.8, 130.6)`). */
const CUSCO_COMPOSITION_CENTRE = { x: 166.4, z: 174.13333333333333 } as const;
/** The Cusco plaza on this map: the north-east valley, the end of the road. */
export const QUIPAIPAN_CUSCO = { x: 246, z: 74 } as const;
const shift = <T extends { x: number; z: number }>(p: T): T => ({
  ...p,
  x: p.x + QUIPAIPAN_CUSCO.x - CUSCO_COMPOSITION_CENTRE.x,
  z: p.z + QUIPAIPAN_CUSCO.z - CUSCO_COMPOSITION_CENTRE.z,
});
/** The city round its plaza, moved as a whole from the shared composition. */
export const QUIPAIPAN_CITY_LAYOUT: readonly ArchPlacement[] = CUSCO_CITY_LAYOUT.map(shift);
/** A point of the shared composition's frame (the skirts, the ushnu) moved with the city. */
export const quipaipanCityPoint = shift;

/** The army's camp on the road from Curahuasi, in the north-west, where the mission opens. */
export const QUIPAIPAN_CAMP = { x: 48, z: 66 } as const;
/** The qollqa terrace by the road, north-east of the camp; its row faces the camp. */
export const QUIPAIPAN_QOLLQAS = { x: 86, z: 40 } as const;
/** In front of the row, among the crew's heaps: where the maize is delivered and the crew works. */
export const QUIPAIPAN_QOLLQA_FRONT = { x: 77, z: 40 } as const;
/** The Cotabamba road, south along the west bank, out of sight of the main road and its bridge. */
export const QUIPAIPAN_ROAD = { x: 60, z: 178 } as const;
/** The ravine on the west bank where Chalcuchímac lays the ambush (Sarmiento, ch. LXV). */
export const QUIPAIPAN_RAVINE = { x: 66, z: 245 } as const;
/** The ravine's two flanks, where Chalcuchímac and Quizquiz wait (the north flank higher, the south lower). */
export const QUIPAIPAN_FLANK_NORTH = { x: 70, z: 220 } as const;
export const QUIPAIPAN_FLANK_SOUTH = { x: 70, z: 270 } as const;
/** Where Huáscar's squadron halts in the ravine, his litter among it. */
export const QUIPAIPAN_LITTER = { x: 84, z: 245 } as const;
/** The ford of the Cotabamba, between the west bank and Huanacu-pampa. */
export const QUIPAIPAN_FORD = { x: 110, z: 245 } as const;
/** Huanacu-pampa, the grass plateau where the first day's battle is fought (Sarmiento, ch. LXIV). */
export const QUIPAIPAN_FIELD = { x: 178, z: 242 } as const;
/** Huáscar's field camp at the far end of the plateau. */
export const QUIPAIPAN_HUASCAR = { x: 262, z: 262 } as const;
/** The small ravine that leads from Huanacu-pampa, where Tomay Rima falls. */
export const QUIPAIPAN_GULLY = { x: 206, z: 296 } as const;
/** The narrow bridge of Cotabamba, on the river's eastern reach, on the way to Cusco. */
export const QUIPAIPAN_BRIDGE = { x: 212, z: 174 } as const;
/** The hill of Yauina by Cusco, from where the mourning is heard (Sarmiento, ch. LXV). */
export const QUIPAIPAN_YAUINA = { x: 284, z: 146 } as const;
/** The houses of Quiuipay, half a league west of Cusco (Sarmiento, ch. LXV). */
export const QUIPAIPAN_QUIUIPAY = { x: 178, z: 108 } as const;
/** Outside the houses' gateway (it faces south, to the road from the bridge): deliveries, the crew. */
/**
 * Act IV's quarries: outcrops at the eastern foot of the sierra, a short haul west of Quiuipay. Cusco's fine
 * stone came from Rumiqolqa and Sacsayhuamán; the map folds those pits onto the nearest hillside, so the spots
 * are a game convenience, not mapped quarries.
 */
export const QUIPAIPAN_QUARRIES = [
  { x: 162, z: 92 },
  { x: 158, z: 110 },
  { x: 166, z: 78 },
] as const;
export const QUIPAIPAN_QUIUIPAY_GATE = { x: 178, z: 122 } as const;

/**
 * The Cotabamba, one channel round Huanacu-pampa: up from the south along the plateau's west side, then east
 * along its north side to the map's edge. It flows from the first point to the last. The terrain generator and
 * the flowing water read the same line.
 */
export const QUIPAIPAN_RIVER_PATH: readonly [number, number][] = [
  [322, 176],
  [296, 179],
  [268, 172],
  [240, 177],
  [212, 172],
  [184, 177],
  [156, 171],
  [134, 176],
  [118, 190],
  [112, 214],
  [110, 245],
  [104, 272],
  [108, 298],
  [102, 322],
];
export const QUIPAIPAN_RIVER_HALF_WIDTH = 6;
/**
 * The stream at the foot of the sierra, from the north edge down to the river's bend: the water that keeps the
 * army's road apart from the Cusco valley (the generals took the Cotabamba road to avoid the guarded main road).
 */
export const QUIPAIPAN_STREAM_PATH: readonly [number, number][] = [
  [122, -2],
  [120, 40],
  [124, 88],
  [119, 136],
  [118, 170],
  [120, 186],
];
export const QUIPAIPAN_STREAM_HALF_WIDTH = 4;
/** The ford's z band on the river's south-north reach (the east-west reach lies far outside it). */
export const QUIPAIPAN_FORD_HALF_WIDTH = 6;
/** The bridge's deck runs north-south across the eastern reach, this wide. */
export const QUIPAIPAN_BRIDGE_WIDTH = 4;

/** The army's works: the qollqa row and the camp at Quiuipay. */
export const QUIPAIPAN_WORKS_LAYOUT: readonly ArchPlacement[] = [
  { asset: 'qollqa_works', ...QUIPAIPAN_QOLLQAS, rotY: FACE_WEST, scale: ONE, until: 'qollqas' },
  { asset: 'qollqa_row', ...QUIPAIPAN_QOLLQAS, rotY: FACE_WEST, scale: ONE, since: 'qollqas' },
  {
    asset: 'quiuipay_works',
    phaseAssets: { quiuipay: 'quiuipay' },
    ...QUIPAIPAN_QUIUIPAY,
    rotY: FACE_SOUTH,
    scale: ONE,
    since: 'quiuipay_works',
  },
];

/** The whole drawn site: Cusco round its plaza and the army's works. */
export const QUIPAIPAN_LAYOUT: readonly ArchPlacement[] = [...QUIPAIPAN_CITY_LAYOUT, ...QUIPAIPAN_WORKS_LAYOUT];

/** The qollqa terrace blocks (its heaps in front stay walkable); the camp blocks as one walled compound. */
const QOLLQA_FOOTPRINT: ArchFootprint = { minX: -11.8, maxX: 11.8, minZ: -2.8, maxZ: 2.85 };
const QUIUIPAY_FOOTPRINT: ArchFootprint = { minX: -13.07, maxX: 13.07, minZ: -10.07, maxZ: 10.07 };
export const QUIPAIPAN_KIT_FOOTPRINTS: Partial<Record<string, ArchFootprint>> = {
  ...CUSCO_KIT_FOOTPRINTS,
  qollqa_works: QOLLQA_FOOTPRINT,
  qollqa_row: QOLLQA_FOOTPRINT,
  quiuipay_works: QUIUIPAY_FOOTPRINT,
  quiuipay: QUIUIPAY_FOOTPRINT,
};

/** The moved city's buildings, from the same layout the renderer bakes. */
export function quipaipanCityBlockers() {
  return layoutBlockers(QUIPAIPAN_CITY_LAYOUT, CUSCO_KIT_FOOTPRINTS);
}

/** The army's works block in the phases they stand. */
export function quipaipanWorksBlockers() {
  return layoutBlockers(QUIPAIPAN_WORKS_LAYOUT, QUIPAIPAN_KIT_FOOTPRINTS);
}

/**
 * The presentation-only crews (rigs, never units): the army's porters raising and then stocking the qollqas,
 * the masons raising the camp at Quiuipay, and the guard at the finished camp.
 */
export const QUIPAIPAN_CREWS = {
  porters: {
    route: [at(QUIPAIPAN_QOLLQAS, -26, 26), at(QUIPAIPAN_QOLLQAS, -16, 4), at(QUIPAIPAN_QOLLQA_FRONT, 1, 3)],
    stations: [
      { ...at(QUIPAIPAN_QOLLQAS, -5.5, -8), yaw: HALF_PI },
      { ...at(QUIPAIPAN_QOLLQAS, -5.5, -2), yaw: HALF_PI },
      { ...at(QUIPAIPAN_QOLLQAS, -5.5, 8), yaw: HALF_PI },
    ],
    phases: { camp: 3, qollqas: 3 } as Record<string, number>,
  },
  masons: {
    route: [at(QUIPAIPAN_QUIUIPAY, 10, 40), at(QUIPAIPAN_QUIUIPAY, 14, 16), at(QUIPAIPAN_QUIUIPAY_GATE, 4, 0)],
    stations: [
      { ...at(QUIPAIPAN_QUIUIPAY, -10, 11.5), yaw: Math.PI },
      { ...at(QUIPAIPAN_QUIUIPAY, 10, 11.5), yaw: Math.PI },
      { ...at(QUIPAIPAN_QUIUIPAY, 14.5, 0), yaw: -HALF_PI },
      { ...at(QUIPAIPAN_QUIUIPAY, -14.5, -4), yaw: HALF_PI },
    ],
    phases: { quiuipay_works: 8 } as Record<string, number>,
  },
  guard: {
    route: [at(QUIPAIPAN_QUIUIPAY_GATE, -6, 2), at(QUIPAIPAN_QUIUIPAY_GATE, 6, 2), at(QUIPAIPAN_QUIUIPAY, 18, 18)],
    stations: [] as { x: number; z: number; yaw: number }[],
    phases: { quiuipay: 6 } as Record<string, number>,
  },
} as const;
