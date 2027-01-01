import { layoutBlockers, type ArchFootprint, type ArchPlacement } from './architectureKit';
import { BRENA_PLACES } from './brenaValley';
import { COLONIAL_KIT_FOOTPRINTS } from './colonialCity';
import { SINGLE_PHASE, type SitePhasePlan } from './sitePhases';

/**
 * The Independence architecture kit (`scripts/blender/build_independence_architecture_kit.py`) and the towns of the
 * Mantaro it draws in La Breña (`m_brena`). La Independencia lays its own places in `independenceWorks.ts`. Both are
 * representative abstractions, not surveys, and one placement list per site keeps what is drawn and what blocks in sync.
 */
export const INDEPENDENCE_PHASE_PLAN: SitePhasePlan = SINGLE_PHASE;

const ONE: [number, number, number] = [1, 1, 1];
const at = (anchor: { x: number; z: number }, dx: number, dz: number) => ({ x: anchor.x + dx, z: anchor.z + dz });

/** The Breña's site is Concepción, on the mission's own Mantaro valley (`brenaValley.ts`). */
export const BRENA_CITY_ANCHOR = BRENA_PLACES.concepcion;

/**
 * Solid footprints in model space (Blender bounds, game +Z = Blender -Y): the walls and bases, not the
 * eaves or the roof overhangs. The parade ground has none and stays walkable.
 */
export const INDEPENDENCE_KIT_FOOTPRINTS: Partial<Record<string, ArchFootprint>> = {
  chapel: { minX: -7, maxX: 7, minZ: -4, maxZ: 4 },
  hacienda: { minX: -4.5, maxX: 4.5, minZ: -3, maxZ: 3 },
  community_house: { minX: -3, maxX: 3, minZ: -2, maxZ: 2 },
  tent: { minX: -1.6, maxX: 1.6, minZ: -1.3, maxZ: 1.3 },
  camp_wall: { minX: -5, maxX: 5, minZ: -0.37, maxZ: 0.37 },
  well: { minX: -1.1, maxX: 1.1, minZ: -1.1, maxZ: 1.1 },
  earthwork: { minX: -5, maxX: 5, minZ: -0.71, maxZ: 0.71 },
};

/** A house of the valley: metres from its town's centre, size and yaw. */
type House = readonly [dx: number, dz: number, w: number, d: number, yaw: number];
const PLACES = BRENA_PLACES;
type Town = { readonly x: number; readonly z: number };
/** What covers the houses of a town: straw in the villages, tile in the towns of the road. */
type Roof = 'paja' | 'teja';
const house = (town: Town, roof: Roof, [dx, dz, w, d, rotY]: House): ArchPlacement => ({
  asset: `valle_${roof}`,
  ...at(town, dx, dz),
  rotY,
  scale: [w / 6, 1, d / 4],
});
/** A family's house and kitchen round a yard, behind those of the plaza. */
const yard = (town: Town, roof: Roof, [dx, dz, rotY]: readonly [number, number, number]): ArchPlacement => ({
  asset: `valle_patio_${roof}`,
  ...at(town, dx, dz),
  rotY,
  scale: ONE,
});
/** A house that burns: whole until the phase `lost`, and then four broken walls. */
const burnt = (whole: ArchPlacement, lost: string): ArchPlacement[] => [
  { ...whole, until: lost },
  { ...whole, asset: 'valle_ruina', since: lost },
];

/** Chupaca, burnt from 19 April 1882, and Concepción, burnt by Del Canto's division on 11 July. */
const CHUPACA_HOUSES: readonly House[] = [
  [-13, -9, 7, 4.5, 0],
  [1, -14, 7, 4.5, 0],
  [14, -8, 6.5, 4.5, 0],
  [-15, 6, 6.5, 4.5, Math.PI / 2],
  [15, 7, 6.5, 4.5, Math.PI / 2],
  [1, 14, 7, 4.5, Math.PI],
];
const CONCEPCION_HOUSES: readonly House[] = [
  [13, -13.5, 7.5, 4.5, 0],
  [-14.5, -13.5, 6.5, 4.5, 0],
  [-15, 13.5, 6.5, 4.5, Math.PI],
  [0, 14.5, 7.5, 4.5, Math.PI],
  [15, 13.5, 6.5, 4.5, Math.PI],
];

/** The barracks of the 77 beside the church: an ordinary building, and its roof was of straw. */
const CONCEPCION_BARRACKS = CONCEPCION_HOUSES[0]!;

/**
 * The towns of the Mantaro (1882), representative and never surveys: a church and adobe houses round each plaza of
 * bare earth, the ways in left open, and the yards of other families behind. Concepción's plaza is entered by its four
 * sides, and the barracks stood beside its church. These are the churches, the walls and the tents.
 */
export const BRENA_CITY_LAYOUT: readonly ArchPlacement[] = [
  { asset: 'chapel', ...at(BRENA_CITY_ANCHOR, 0, -15), rotY: 0, scale: [0.75, 0.9, 0.8] },
  { asset: 'chapel', ...at(PLACES.sicaya, -9, -8), rotY: 0, scale: [0.6, 0.7, 0.7] },
  { asset: 'chapel', ...at(PLACES.huaripampa, -2, -10), rotY: 0, scale: [0.55, 0.65, 0.65] },
  { asset: 'chapel', ...at(PLACES.chongos, 1, 11), rotY: Math.PI, scale: [0.55, 0.65, 0.65] },
  // Huancayo, the Chilean headquarters.
  { asset: 'chapel', ...at(PLACES.huancayo, 0, -13), rotY: 0, scale: [0.75, 0.9, 0.8] },
  { asset: 'hacienda', ...at(PLACES.marcavalle, -8, -8), rotY: 0, scale: [0.9, 1, 0.9] },
  { asset: 'tent', ...at(PLACES.marcavalle, 7, -7), rotY: 0, scale: ONE },
  { asset: 'tent', ...at(PLACES.marcavalle, 9, 2), rotY: Math.PI / 2, scale: ONE },
  // Tarma in its basin, and the old stone ruins of Tarmatambo over the road to it.
  { asset: 'chapel', ...at(PLACES.tarma, 0, -13), rotY: 0, scale: [0.75, 0.9, 0.8] },
  { asset: 'camp_wall', ...at(PLACES.tarmatambo, -6, -4), rotY: Math.PI / 2, scale: [0.6, 1.4, 1.6] },
  { asset: 'camp_wall', ...at(PLACES.tarmatambo, 4, -7), rotY: 0, scale: [0.6, 1.2, 1.6] },
  { asset: 'camp_wall', ...at(PLACES.tarmatambo, 7, 2), rotY: Math.PI / 2, scale: [0.5, 1, 1.6] },
];

/** The other towns: what roofs them, the houses of the plaza and the yards behind. */
const TOWNS: readonly {
  at: Town;
  roof: Roof;
  houses: readonly House[];
  yards: readonly (readonly [number, number, number])[];
}[] = [
  {
    at: PLACES.comas,
    roof: 'paja',
    houses: [
      [-6, -10, 6, 4, 0],
      [7, -8, 6, 4, 0],
      [9, 7, 6, 4, Math.PI / 2],
    ],
    yards: [[5, 16, Math.PI]],
  },
  {
    at: PLACES.sicaya,
    roof: 'paja',
    houses: [
      [6, -10, 6.5, 4.5, 0],
      [-12, 6, 6, 4, Math.PI / 2],
      [6, 10, 6.5, 4.5, Math.PI],
    ],
    yards: [
      [17, 0, -Math.PI / 2],
      [-19, -4, Math.PI / 2],
      [-2, -19, 0],
    ],
  },
  {
    at: PLACES.huaripampa,
    roof: 'paja',
    houses: [
      [-11, 3, 6, 4, Math.PI / 2],
      [9, -5, 6, 4, 0],
      [5, 9, 6, 4, Math.PI],
    ],
    yards: [
      [17, 4, -Math.PI / 2],
      [-5, 16, Math.PI],
    ],
  },
  {
    at: PLACES.chongos,
    roof: 'paja',
    houses: [
      [-10, -5, 6, 4, Math.PI / 2],
      [8, -9, 6, 4, 0],
      [-9, 7, 6, 4, Math.PI],
    ],
    yards: [
      [14, 10, -Math.PI / 2],
      [-9, -15, 0],
    ],
  },
  // Along its long street.
  {
    at: PLACES.huancayo,
    roof: 'teja',
    houses: [
      [-13, -4, 7, 4.5, Math.PI / 2],
      [-13, 7, 7, 4.5, Math.PI / 2],
      [13, -4, 7, 4.5, -Math.PI / 2],
      [13, 7, 7, 4.5, -Math.PI / 2],
    ],
    yards: [
      [9, -15, 0],
      [10, 16, Math.PI],
      [23, 0, -Math.PI / 2],
    ],
  },
  {
    at: PLACES.pucara,
    roof: 'paja',
    houses: [
      [-9, -5, 6.5, 4.5, 0],
      [9, 5, 6, 4, Math.PI / 2],
    ],
    yards: [
      [-2, 17, Math.PI],
      [-14, 10, Math.PI / 2],
    ],
  },
  {
    at: PLACES.tarma,
    roof: 'teja',
    houses: [
      [-14, -5, 7, 4.5, Math.PI / 2],
      [-14, 7, 7, 4.5, Math.PI / 2],
      [14, -6, 7, 4.5, -Math.PI / 2],
      [3, 13, 7, 4.5, Math.PI],
    ],
    yards: [
      [17, 4, -Math.PI / 2],
      [-9, -15, 0],
    ],
  },
];

/** The houses of the same towns, drawn with the colonial kit. */
export const BRENA_HOUSES_LAYOUT: readonly ArchPlacement[] = [
  ...CONCEPCION_HOUSES.flatMap((h) =>
    burnt(house(BRENA_CITY_ANCHOR, h === CONCEPCION_BARRACKS ? 'paja' : 'teja', h), 'concepcion'),
  ),
  ...CHUPACA_HOUSES.flatMap((h) => burnt(house(PLACES.chupaca, 'paja', h), 'chupaca')),
  ...(
    [
      [-8, 15, Math.PI],
      [-2, -23, 0],
    ] as const
  ).map((y) => yard(PLACES.chupaca, 'paja', y)),
  ...(
    [
      [-17, 4, Math.PI / 2],
      [19, 4, -Math.PI / 2],
    ] as const
  ).map((y) => yard(BRENA_CITY_ANCHOR, 'teja', y)),
  ...TOWNS.flatMap((t) => [
    ...t.houses.map((h) => house(t.at, t.roof, h)),
    ...t.yards.map((y) => yard(t.at, t.roof, y)),
  ]),
];

/** Where the thatch of Chupaca burns. */
export const BRENA_CHUPACA_ROOFS = CHUPACA_HOUSES.map(([dx, dz]) => at(PLACES.chupaca, dx, dz));

/** Every solid piece blocks. */
export function brenaCityBlockers() {
  return [
    ...layoutBlockers(BRENA_CITY_LAYOUT, INDEPENDENCE_KIT_FOOTPRINTS),
    ...layoutBlockers(BRENA_HOUSES_LAYOUT, COLONIAL_KIT_FOOTPRINTS),
  ];
}
