import { layoutBlockers, type ArchPlacement } from './architectureKit';
import { COLONIAL_KIT_FOOTPRINTS } from './colonialCity';
import { JUNTA_CUSCO } from './juntaValley';
import type { SiteBlocker } from './sites';
import { TUPAC_CUSCO } from './tupacValley';

/**
 * The Cusco of 1780 (`m7_tupac_amaru`) and 1814 (`m_junta_cusco`): the Plaza Mayor under the cathedral, the Regocijo
 * with the cabildo and La Merced, and the Saphy between them. The city is turned an eighth so that its streets follow
 * the map: the cathedral, north-east of the real square, stands north; the Compañía east; the Regocijo south-west.
 *
 * Documented: which building stands on which side, the portales except before the cathedral and the Jesuits, the river
 * under the squares and its bridges of slabs, houses round courts and streets with water down the middle. Licences: the
 * turn, every size, the form of the portales, the number and place of the blocks, and where the water shows
 * (`docs/historia/campanas/tupac_amaru.md`, `junta_cusco.md`).
 */
type Place = { readonly x: number; readonly z: number };
const ONE: [number, number, number] = [1, 1, 1];
const HALF_PI = Math.PI / 2;
const from = (p: Place, dx: number, dz: number) => ({ x: p.x + dx, z: p.z + dz });

/** The centre of the Plaza Mayor. In 1780 it lies a little south of the city's label, clear of the guns below the hill. */
export const CUSCO_1814_PLAZA = JUNTA_CUSCO;
export const CUSCO_1780_PLAZA = from(TUPAC_CUSCO, 0, 7);

/** Offsets from the plaza's centre that the missions share. */
export const CUSCO_CATEDRAL = { dx: 0, dz: -25.1 } as const;
export const CUSCO_CABILDO = { dx: -59.5, dz: 32.5 } as const;
export const CUSCO_REGOCIJO = { dx: -42.5, dz: 32.5 } as const;

/** The river's bed: from the houses west of the squares to those east of the college. */
const RIVER_Z = 21;
export const CUSCO_RIVER_WIDTH = 2.6;
const RIVER_WEST = -58;
const RIVER_EAST = 66;
/** Under the houses of the Plaza Mayor and the college it runs below flags. */
const RIVER_UNDER = { west: -24.5, east: 50.3 } as const;
/** The two streets that cross it, each on two spans of single stones. */
const BRIDGES = [-36, 52.8] as const;
const BRIDGE_SPAN = 1.4;
const BRIDGE_HALF = 2.8;

export interface CuscoStream {
  path: readonly Place[];
  width: number;
  covered: readonly { x: number; z: number; halfX: number; halfZ: number }[];
  crossings: readonly Place[];
}

/** The Saphy (Huatanay below the square), drawn like the stone canals. */
export function cuscoStream(plaza: Place): CuscoStream {
  const under = (RIVER_UNDER.west + RIVER_UNDER.east) / 2;
  return {
    path: [from(plaza, RIVER_WEST, RIVER_Z), from(plaza, 0, RIVER_Z), from(plaza, RIVER_EAST, RIVER_Z)],
    width: CUSCO_RIVER_WIDTH,
    covered: [
      { ...from(plaza, under, RIVER_Z), halfX: (RIVER_UNDER.east - RIVER_UNDER.west) / 2, halfZ: CUSCO_RIVER_WIDTH },
    ],
    crossings: BRIDGES.flatMap((dx) => [-BRIDGE_SPAN, BRIDGE_SPAN].map((d) => from(plaza, dx + d, RIVER_Z))),
  };
}

/** People cross the river by its bridges. */
function streamBlockers(plaza: Place): SiteBlocker[] {
  const reaches: [number, number][] = [
    [RIVER_WEST, BRIDGES[0] - BRIDGE_HALF],
    [BRIDGES[0] + BRIDGE_HALF, RIVER_UNDER.west],
    [BRIDGES[1] + BRIDGE_HALF, RIVER_EAST],
  ];
  return reaches.map(([a, b]) => ({ ...from(plaza, (a + b) / 2, RIVER_Z), w: b - a, d: CUSCO_RIVER_WIDTH }));
}

/** `since` is not needed: the city stands from the start of both missions. */
function squares(plaza: Place): ArchPlacement[] {
  const put = (asset: string, dx: number, dz: number, rotY = 0, scale = ONE): ArchPlacement => ({
    asset,
    ...from(plaza, dx, dz),
    rotY,
    scale,
  });
  const water = (dx: number, dz: number, length: number, rotY = 0) => put('acequia', dx, dz, rotY, [length / 10, 1, 1]);
  return [
    // --- The Plaza Mayor ---
    { ...put('plaza_cusco', 0, 0), lift: 0.02 },
    { ...put('pileta', 0, 0), lift: 0.08 },
    put('catedral_cusco', CUSCO_CATEDRAL.dx, CUSCO_CATEDRAL.dz),
    put('compania', 35.4, 0, -HALF_PI),
    // The Jesuits' college, over the river.
    put('manzana', 37.5, 26, 0),
    put('portales', -28.9, 0, HALF_PI),
    put('portales', -14, 20, Math.PI),
    put('portales', 14, 20, Math.PI),
    // --- The Regocijo ---
    { ...put('plaza_regocijo', CUSCO_REGOCIJO.dx, CUSCO_REGOCIJO.dz), lift: 0.02 },
    put('cabildo', CUSCO_CABILDO.dx, CUSCO_CABILDO.dz, HALF_PI),
    put('merced', -18.9, 32.2, -HALF_PI),
    // --- The houses the river comes out of and goes under ---
    put('casona', -60.6, 19, 0),
    put('casona', 68, 19.4, 0),
    // --- Blocks and streets ---
    put('manzana', -50, 0, HALF_PI),
    put('manzana_adobe', 64.4, 0, -HALF_PI),
    water(-36, 0, 26, HALF_PI),
    water(51, -2, 26, HALF_PI),
    water(0, 20, 7, HALF_PI),
  ];
}

const block = (plaza: Place, asset: string, dx: number, dz: number, rotY = 0, lift = 0): ArchPlacement => ({
  asset,
  ...from(plaza, dx, dz),
  rotY,
  scale: ONE,
  ...(lift ? { lift } : {}),
});

/** 1814: the city between the hills and the barracks. */
export const CUSCO_1814_LAYOUT: readonly ArchPlacement[] = [
  ...squares(CUSCO_1814_PLAZA),
  block(CUSCO_1814_PLAZA, 'manzana_adobe', -40, -30),
  block(CUSCO_1814_PLAZA, 'manzana', 40, -30),
  block(CUSCO_1814_PLAZA, 'manzana', 66, 38.5, HALF_PI),
  block(CUSCO_1814_PLAZA, 'portales', CUSCO_REGOCIJO.dx, 43.3, Math.PI),
];

/** 1780: open to the north, where the slope of Picchu begins and the guns stand; a block more to the south. */
export const CUSCO_1780_LAYOUT: readonly ArchPlacement[] = [
  ...squares(CUSCO_1780_PLAZA),
  block(CUSCO_1780_PLAZA, 'manzana_adobe', 9.5, 39.5, 0, -0.25),
  block(CUSCO_1780_PLAZA, 'portales', CUSCO_REGOCIJO.dx, 43.3, Math.PI, -0.3),
];

/** Every building of the city and the open river. */
export function cusco1814Blockers(): SiteBlocker[] {
  return [...layoutBlockers(CUSCO_1814_LAYOUT, COLONIAL_KIT_FOOTPRINTS), ...streamBlockers(CUSCO_1814_PLAZA)];
}

export function cusco1780Blockers(): SiteBlocker[] {
  return [...layoutBlockers(CUSCO_1780_LAYOUT, COLONIAL_KIT_FOOTPRINTS), ...streamBlockers(CUSCO_1780_PLAZA)];
}

/** The streets, worn by those who walk them (`esplanades.ts`). */
export function cuscoStreets(plaza: Place): { points: [number, number][]; width: number; strength: number }[] {
  const street = (width: number, ...points: [number, number][]) => ({
    points: points.map(([dx, dz]): [number, number] => [plaza.x + dx, plaza.z + dz]),
    width,
    strength: 0.75,
  });
  return [
    street(6, [-56, -16], [-24, -16]),
    street(6, [24, -16], [54, -16]),
    street(6, [-36, -16], [-36, 26]),
    street(6, [51, -16], [52.8, 40]),
    street(6, [-56, 16], [-26, 16]),
    street(7, [0, 14], [0, 26]),
    street(5, [-30, 40.5], [22, 40.5]),
  ];
}
