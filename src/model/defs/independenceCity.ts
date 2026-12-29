import { layoutBlockers, type ArchFootprint, type ArchPlacement } from './architectureKit';
import { independencePoint } from './independenceSite';
import { BRENA_PLACES } from './brenaValley';
import { SINGLE_PHASE, type SitePhasePlan } from './sitePhases';

/**
 * The Independence sites, assembled from the shared Independence architecture kit
 * (`scripts/blender/build_independence_architecture_kit.py`): the chapel and camp on the Ayacucho field
 * (`m8_independencia`) and the towns of the Mantaro in La Breña (`m_brena`).
 *
 * Both are representative abstractions, not surveys. The camp composition leaves the east-west lane
 * open: the Ayacucho march crosses the site, and the mission's walkable corridor must survive the kit's
 * blockers. One placement list and one blocker list per site keep what is drawn and what blocks in sync.
 */
export const INDEPENDENCE_PHASE_PLAN: SitePhasePlan = SINGLE_PHASE;

const ONE: [number, number, number] = [1, 1, 1];
const at = (anchor: { x: number; z: number }, dx: number, dz: number) => ({ x: anchor.x + dx, z: anchor.z + dz });

/**
 * The royalist chapel/camp point under the Condorcunca on the 256 m map. The Junín–Ayacucho heightfield is
 * mirrored north-south (Ayacucho lies south-east of Junín), so the authored z 71 becomes 192 - 71 = 121.
 */
export const INDEPENDENCE_CITY_ANCHOR = independencePoint({ x: 134.8, z: 121 });
/** The Breña's site is Concepción, on the mission's own Mantaro valley (`brenaValley.ts`). */
export const BRENA_CITY_ANCHOR = BRENA_PLACES.concepcion;

/** The Ayacucho chapel sits north of the parade ground, its door facing the open lane. */
export const INDEPENDENCE_CHAPEL_ANCHOR = at(INDEPENDENCE_CITY_ANCHOR, 0, -12.2);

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

/**
 * Ayacucho: the 24 x 16 m parade ground, the chapel closing the north side, the hacienda closing the
 * south, four tents on the flanks, low north/south walls behind the buildings and the well.
 * The east-west lane is free (about 8.5 m clear between the padded tent blockers): the Junín-Ayacucho
 * march and the walkable corridor cross it.
 */
export const INDEPENDENCE_CITY_LAYOUT: readonly ArchPlacement[] = [
  { asset: 'parade_ground', ...INDEPENDENCE_CITY_ANCHOR, rotY: 0, scale: ONE, lift: 0.02 },
  { asset: 'chapel', ...INDEPENDENCE_CHAPEL_ANCHOR, rotY: 0, scale: ONE },
  // The hacienda faces the parade ground from the south.
  { asset: 'hacienda', ...at(INDEPENDENCE_CITY_ANCHOR, 0, 11.5), rotY: Math.PI, scale: ONE },
  // Tents on the flanks, outside the chapel/hacienda doors and the central lane.
  { asset: 'tent', ...at(INDEPENDENCE_CITY_ANCHOR, -9, -6.5), rotY: -Math.PI / 2, scale: ONE },
  { asset: 'tent', ...at(INDEPENDENCE_CITY_ANCHOR, 9, -6.5), rotY: -Math.PI / 2, scale: ONE },
  { asset: 'tent', ...at(INDEPENDENCE_CITY_ANCHOR, -9, 6.5), rotY: Math.PI / 2, scale: ONE },
  { asset: 'tent', ...at(INDEPENDENCE_CITY_ANCHOR, 9, 6.5), rotY: Math.PI / 2, scale: ONE },
  // Low boundary walls behind the chapel and the hacienda; the east and west ends stay open.
  { asset: 'camp_wall', ...at(INDEPENDENCE_CITY_ANCHOR, -7, -18.6), rotY: 0, scale: ONE },
  { asset: 'camp_wall', ...at(INDEPENDENCE_CITY_ANCHOR, 7, -18.6), rotY: 0, scale: ONE },
  { asset: 'camp_wall', ...at(INDEPENDENCE_CITY_ANCHOR, -7, 17.2), rotY: 0, scale: ONE },
  { asset: 'camp_wall', ...at(INDEPENDENCE_CITY_ANCHOR, 7, 17.2), rotY: 0, scale: ONE },
  { asset: 'well', ...at(INDEPENDENCE_CITY_ANCHOR, 10, 12.5), rotY: 0, scale: ONE },
];

/** A house of the valley: metres from its town's centre, size and yaw. */
type House = readonly [dx: number, dz: number, w: number, d: number, yaw: number];
const PLACES = BRENA_PLACES;
const house = (town: { x: number; z: number }, [dx, dz, w, d, rotY]: House): ArchPlacement => ({
  asset: 'community_house',
  ...at(town, dx, dz),
  rotY,
  scale: [w / 6, 1, d / 4],
});
/** A house that burns: whole until the phase `lost`, and then two of its walls. */
const burnt = (town: { x: number; z: number }, spec: House, lost: string): ArchPlacement[] => {
  const [dx, dz, w, d, rotY] = spec;
  const wall = (along: number, across: number, length: number, turn: number): ArchPlacement => ({
    asset: 'camp_wall',
    ...at(
      town,
      dx + along * Math.cos(rotY) + across * Math.sin(rotY),
      dz - along * Math.sin(rotY) + across * Math.cos(rotY),
    ),
    rotY: rotY + turn,
    scale: [length / 10, 1.5, 0.8],
    since: lost,
  });
  return [
    { ...house(town, spec), until: lost },
    wall(0, -d / 2 + 0.3, w, 0),
    wall(-w / 2 + 0.3, 0, d - 0.8, Math.PI / 2),
  ];
};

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

/**
 * The towns of the Mantaro (1882), representative and never surveys: a church and a few adobe houses round each plaza,
 * the ways in left open. Concepción's plaza is entered by its four sides, and the barracks stood beside its church.
 */
export const BRENA_CITY_LAYOUT: readonly ArchPlacement[] = [
  { asset: 'parade_ground', ...BRENA_CITY_ANCHOR, rotY: 0, scale: ONE, lift: 0.02 },
  { asset: 'chapel', ...at(BRENA_CITY_ANCHOR, 0, -15), rotY: 0, scale: [0.75, 0.9, 0.8] },
  ...CONCEPCION_HOUSES.flatMap((h) => burnt(BRENA_CITY_ANCHOR, h, 'concepcion')),
  // Comas, in the heights.
  ...(
    [
      [-6, -10, 6, 4, 0],
      [7, -8, 6, 4, 0],
      [9, 7, 6, 4, Math.PI / 2],
    ] as House[]
  ).map((h) => house(PLACES.comas, h)),
  // Sicaya and Chupaca, on the west bank.
  { asset: 'chapel', ...at(PLACES.sicaya, -9, -8), rotY: 0, scale: [0.6, 0.7, 0.7] },
  ...(
    [
      [6, -10, 6.5, 4.5, 0],
      [-12, 6, 6, 4, Math.PI / 2],
      [6, 10, 6.5, 4.5, Math.PI],
    ] as House[]
  ).map((h) => house(PLACES.sicaya, h)),
  ...CHUPACA_HOUSES.flatMap((h) => burnt(PLACES.chupaca, h, 'chupaca')),
  // Huancayo, the Chilean headquarters, along its long street.
  { asset: 'chapel', ...at(PLACES.huancayo, 0, -13), rotY: 0, scale: [0.75, 0.9, 0.8] },
  ...(
    [
      [-13, -4, 7, 4.5, Math.PI / 2],
      [-13, 7, 7, 4.5, Math.PI / 2],
      [13, -4, 7, 4.5, -Math.PI / 2],
      [13, 7, 7, 4.5, -Math.PI / 2],
    ] as House[]
  ).map((h) => house(PLACES.huancayo, h)),
  // The outposts south of it.
  ...(
    [
      [-9, -5, 6.5, 4.5, 0],
      [9, 5, 6, 4, Math.PI / 2],
    ] as House[]
  ).map((h) => house(PLACES.pucara, h)),
  { asset: 'hacienda', ...at(PLACES.marcavalle, -8, -8), rotY: 0, scale: [0.9, 1, 0.9] },
  { asset: 'tent', ...at(PLACES.marcavalle, 7, -7), rotY: 0, scale: ONE },
  { asset: 'tent', ...at(PLACES.marcavalle, 9, 2), rotY: Math.PI / 2, scale: ONE },
  // Tarma in its basin, and the old stone ruins of Tarmatambo over the road to it.
  { asset: 'chapel', ...at(PLACES.tarma, 0, -13), rotY: 0, scale: [0.75, 0.9, 0.8] },
  ...(
    [
      [-14, -5, 7, 4.5, Math.PI / 2],
      [-14, 7, 7, 4.5, Math.PI / 2],
      [14, -6, 7, 4.5, -Math.PI / 2],
      [3, 13, 7, 4.5, Math.PI],
    ] as House[]
  ).map((h) => house(PLACES.tarma, h)),
  { asset: 'camp_wall', ...at(PLACES.tarmatambo, -6, -4), rotY: Math.PI / 2, scale: [0.6, 1.4, 1.6] },
  { asset: 'camp_wall', ...at(PLACES.tarmatambo, 4, -7), rotY: 0, scale: [0.6, 1.2, 1.6] },
  { asset: 'camp_wall', ...at(PLACES.tarmatambo, 7, 2), rotY: Math.PI / 2, scale: [0.5, 1, 1.6] },
];

/** What each town's houses need over them: `MissionMarkers` lays the roofs, as the kit's houses are flat. */
const roofs = (town: { x: number; z: number }) =>
  BRENA_CITY_LAYOUT.filter((p) => p.asset === 'community_house' && Math.hypot(p.x - town.x, p.z - town.z) < 24).map(
    (p) => ({ x: p.x, z: p.z, w: p.scale[0] * 6, d: p.scale[2] * 4, yaw: p.rotY }),
  );
export const BRENA_ROOFS = {
  comas: roofs(PLACES.comas),
  sicaya: roofs(PLACES.sicaya),
  chupaca: roofs(PLACES.chupaca),
  concepcion: roofs(PLACES.concepcion),
  huancayo: roofs(PLACES.huancayo),
  pucara: roofs(PLACES.pucara),
  tarma: roofs(PLACES.tarma),
} as const;

/** Every solid piece blocks; the parade ground stays walkable. */
export function independenceCityBlockers() {
  return layoutBlockers(INDEPENDENCE_CITY_LAYOUT, INDEPENDENCE_KIT_FOOTPRINTS);
}

export function brenaCityBlockers() {
  return layoutBlockers(BRENA_CITY_LAYOUT, INDEPENDENCE_KIT_FOOTPRINTS);
}

/** The composition each Independence site draws; both share the kit and its materials. */
export const INDEPENDENCE_LAYOUTS = {
  independence_site: INDEPENDENCE_CITY_LAYOUT,
  brena_site: BRENA_CITY_LAYOUT,
} as const;
