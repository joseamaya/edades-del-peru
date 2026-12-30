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
 * lot) and `ciudad` (1536, where Pizarro's lot has taken the place of the compound, as tradition has it).
 * The three lots the player chooses from are builds: the first goes up by his work, the others with the act of 1536.
 */
export const LIMA_1535_PHASE_PLAN: SitePhasePlan = {
  phases: ['valle', 'traza', 'casas', 'ciudad'],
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
  { assets: ['solar'], title: 'Solar', detalle: 'Casas bajas de adobe con techo de esteras' },
  { assets: ['almacen'], title: 'Almacén', detalle: 'Maíz, mantas y forraje para el cerco' },
  { assets: ['caballeriza'], title: 'Caballeriza', detalle: 'Los caballos de la hueste' },
  { assets: ['iglesia'], title: 'Iglesia', detalle: 'Una nave de adobe, sin torre todavía' },
  { assets: ['rancho'], title: 'Casa del valle', detalle: 'La gente de Taulichusco siembra las chacras del Rímac' },
];
