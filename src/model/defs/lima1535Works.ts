import { layoutBlockers, type ArchFootprint, type ArchPlacement } from './architectureKit';
import { COLONIAL_KIT_FOOTPRINTS } from './colonialCity';
import { LIMA_1535_PLACES as P } from './lima1535Valley';
import type { SceneryRule } from './sceneryLabels';
import type { SitePhasePlan } from './sitePhases';

/**
 * What stands on the map of La Ciudad de los Reyes (`m_lima`), from the founding pieces of the colonial kit
 * (`scripts/blender/build_colonial_architecture_kit.py`): walled lots on a grid round a bare earth square, low adobe
 * houses under cane mats. No tile, paving, fountain or bridge: they are later than the siege.
 * Phases: `valle` (Taulichusco's compound and his people's houses), `traza` (the grid staked out), `casas` (the first
 * lot), `pregon` (January 1536, the ordinances cried by the post), `ciudad` (mid 1536, where Pizarro's lot has taken the
 * place of the compound, as tradition has it) and `cerco` (the same city with nobody at work in its streets).
 * The three lots the player chooses from are builds: the first goes up by his work, the others with the act of 1536.
 */
export const LIMA_1535_PHASE_PLAN: SitePhasePlan = {
  phases: ['valle', 'traza', 'casas', 'pregon', 'ciudad', 'cerco'],
  initial: 'valle',
};

export const LIMA_1535_BUILDS = {
  casas: 'lima_casas',
  almacen: 'lima_almacen',
  caballeriza: 'lima_caballeriza',
} as const;

type Scale = [number, number, number];
const ONE: Scale = [1, 1, 1];
const QUARTER = Math.PI / 2;
const block = (asset: string, p: { x: number; z: number }, turn: number): ArchPlacement => ({
  asset,
  x: p.x,
  z: p.z,
  rotY: turn * QUARTER,
  scale: ONE,
});

/** The hamlet by the fields, and the few houses along the road to it. */
const RANCHOS: readonly (readonly [x: number, z: number, yaw: number])[] = [
  [40, 200, 0.4],
  [49, 197, -0.2],
  [54, 205, -1.3],
  [38, 210, 1.2],
  [47, 213, 2.9],
  [70, 238, -0.5],
  [66, 206, 0.2],
  [96, 82, 0.6],
  [104, 88, -0.4],
  [230, 232, -0.8],
];

export const LIMA_1535_LAYOUT: readonly ArchPlacement[] = [
  { ...block('traza', P.plaza, 0), since: 'traza', until: 'ciudad' },
  // The rollo stood in the square from the founding, and through the siege.
  { ...block('picota', P.plaza, 0), since: 'traza' },
  // The lot of the adobe makers is given out by 1536, and the horses have their yard.
  { ...block('adobera', P.adobera, 0), since: 'traza', until: 'ciudad' },
  { ...block('amarradero', P.amarradero, 1), since: 'traza', until: 'ciudad' },
  { ...block('casa_curaca', P.curaca, 0), phaseAssets: { ciudad: 'solar' } },
  { ...block('solar', P.casas, 0), since: 'casas', grows: true },
  { ...block('solar', P.casasSur, 2), build: LIMA_1535_BUILDS.casas, grows: true },
  { ...block('almacen', P.almacen, 0), build: LIMA_1535_BUILDS.almacen, grows: true },
  { ...block('caballeriza', P.caballeriza, 2), build: LIMA_1535_BUILDS.caballeriza, grows: true },
  // The church looks west, over the square.
  { ...block('iglesia', P.iglesia, 3), since: 'ciudad' },
  { ...block('solar', { x: 114, z: 152 }, 0), since: 'ciudad' },
  { ...block('solar', { x: 186, z: 220 }, 2), since: 'ciudad' },
  ...RANCHOS.map(([x, z, rotY]): ArchPlacement => ({ asset: 'rancho', x, z, rotY, scale: ONE })),
];

const LOT: ArchFootprint = { minX: -13, maxX: 13, minZ: -11, maxZ: 11 };
export const LIMA_1535_KIT_FOOTPRINTS: Partial<Record<string, ArchFootprint>> = {
  ...COLONIAL_KIT_FOOTPRINTS,
  solar: LOT,
  almacen: LOT,
  caballeriza: LOT,
  casa_curaca: { minX: -12.5, maxX: 12.5, minZ: -10.5, maxZ: 10.5 },
  iglesia: { minX: -8.2, maxX: 11.8, minZ: -10.4, maxZ: 8 },
  picota: { minX: -0.4, maxX: 0.4, minZ: -0.4, maxZ: 0.4 },
  adobera: { minX: -6.7, maxX: 6, minZ: -4.2, maxZ: 4.5 },
  amarradero: { minX: -3.6, maxX: 3.6, minZ: -0.9, maxZ: 0.2 },
  rancho: { minX: -2.7, maxX: 2.7, minZ: -2.1, maxZ: 2.1 },
};

export function lima1535Blockers() {
  return layoutBlockers(LIMA_1535_LAYOUT, LIMA_1535_KIT_FOOTPRINTS);
}

export const LIMA_1535_SCENERY: readonly SceneryRule[] = [
  {
    assets: ['casa_curaca'],
    title: 'Casa de Taulichusco',
    detalle: 'El curaca de Lima vive aquí desde antes de la fundación',
  },
  {
    assets: ['picota'],
    title: 'Rollo de la plaza',
    detalle: 'Un tronco tosco: aquí se leen los bandos y se castiga a los condenados',
  },
  {
    assets: ['adobera'],
    title: 'Tendal de adobes',
    detalle: 'Aquí se secan los adobes de las primeras casas. Su lugar es del juego',
  },
  { assets: ['amarradero'], title: 'Amarradero', detalle: 'Los caballos de la hueste, a la vista de la plaza' },
  {
    assets: ['solar'],
    at: { ...P.casas, r: 2 },
    title: 'Solar de García de Salcedo',
    detalle: 'Aquí se reúne el cabildo, que aún no tiene casa propia',
  },
  { assets: ['solar'], title: 'Solar', detalle: 'Casas bajas de adobe con techo de esteras' },
  { assets: ['almacen'], title: 'Almacén', detalle: 'Maíz, mantas y forraje para el cerco' },
  { assets: ['caballeriza'], title: 'Caballeriza', detalle: 'Los caballos de la hueste' },
  { assets: ['iglesia'], title: 'Iglesia', detalle: 'Una nave de adobe, sin torre todavía' },
  { assets: ['rancho'], title: 'Casa del valle', detalle: 'La gente de Taulichusco siembra las chacras del Rímac' },
];

const face = (from: { x: number; z: number }, to: { x: number; z: number }) => ({
  ...from,
  yaw: Math.atan2(to.x - from.x, to.z - from.z),
});
/** Those who stop to hear the crier: an arc before the post, on the side away from the channel. */
const LISTENERS = [-1.15, -0.7, -0.25, 0.2, 0.65, 1.1].map((a, i) => {
  const r = 5 + (i % 2) * 1.2;
  return face({ x: P.plaza.x + Math.sin(a) * r, z: P.plaza.z + Math.cos(a) * r }, P.plaza);
});

/**
 * The people of the square and the streets while there is peace: figures in each phase, none in the siege. Where they
 * stand, how many they are and the ways they walk are approved licences (docs/historia/campanas/lima.md).
 */
export const LIMA_1535_CREWS = {
  /** From the adobe yard to the lot going up; the last two make the bricks. */
  adobes: {
    route: [
      { x: 121, z: 150 },
      { x: 131, z: 163 },
      { x: 145, z: 169.5 },
      { x: 172, z: 169 },
      { x: 184, z: 165.5 },
    ],
    stations: [face({ x: 111.2, z: 157.5 }, P.adobera), face({ x: 115, z: 157.6 }, P.adobera)],
    phases: { traza: 4, casas: 5, pregon: 4 } as Record<string, number>,
  },
  /** At the walls round the lots, which each householder had a year to close. */
  walls: {
    route: [{ x: 178, z: 164.6 }],
    stations: [
      { x: 178, z: 164.4, yaw: Math.PI },
      { x: 194, z: 164.4, yaw: Math.PI },
      { x: 172, z: 156, yaw: Math.PI / 2 },
    ],
    phases: { casas: 3, pregon: 2 } as Record<string, number>,
  },
  /** Firewood and grass, in from the western road and up to the square. */
  carriers: {
    route: [
      { x: 88, z: 204 },
      { x: 108, z: 203 },
      { x: 131, z: 203 },
      { x: 139, z: 196 },
      { x: 141, z: 191 },
    ],
    stations: [],
    phases: { casas: 4, pregon: 3, ciudad: 4 } as Record<string, number>,
  },
  crier: {
    route: [P.plaza],
    stations: [{ x: P.plaza.x, z: P.plaza.z + 1.8, yaw: 0 }, ...LISTENERS],
    phases: { pregon: 7 } as Record<string, number>,
  },
  friars: {
    route: [
      { x: 169, z: 176 },
      { x: 168.5, z: 186 },
      { x: 169, z: 195 },
    ],
    stations: [],
    phases: { traza: 2, casas: 2, pregon: 2, ciudad: 2 } as Record<string, number>,
  },
  horses: {
    route: [P.amarradero],
    stations: [-2.4, 0, 2.3].map((dz) => ({ x: P.amarradero.x + 1.7, z: P.amarradero.z + dz, yaw: -Math.PI / 2 })),
    phases: { traza: 3, casas: 3, pregon: 2 } as Record<string, number>,
  },
} as const;
