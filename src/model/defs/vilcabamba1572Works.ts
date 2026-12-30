import { layoutBlockers, type ArchFootprint, type ArchPlacement } from './architectureKit';
import { CUSCO_KIT_FOOTPRINTS } from './cuscoCity';
import type { SceneryRule } from './sceneryLabels';
import type { SitePhasePlan } from './sitePhases';
import { VILCABAMBA_1572_PLACES as P } from './vilcabamba1572Valley';

/**
 * What stands on the map of El último Inca (`m_vilcabamba`), from the Cusco kit
 * (`scripts/blender/build_cusco_architecture_kit.py`): the fort of Huayna Pucará and the heaps of boulders on the ridge
 * over the road, the city round its square, and the huge hut down the river.
 * Documented (Murúa, chapters 79 to 84): the city laid out after Cusco under good thatch, the Inca's tiled house of two
 * storeys, the House of the Sun, the stores burnt by the Incas themselves, the fort of stone and mud, the hut of twenty
 * doors. The plan, the number of houses and every size are the game's.
 * Phases: `ciudad`, `sueltas` (the boulders let go) and `cenizas` (the stores and the House of the Sun burnt).
 */
export const VILCABAMBA_1572_PHASE_PLAN: SitePhasePlan = {
  phases: ['ciudad', 'sueltas', 'cenizas'],
  initial: 'ciudad',
};

type Scale = [number, number, number];
const ONE: Scale = [1, 1, 1];
const QUARTER = Math.PI / 2;
const burnt = (asset: string) => ({ phaseAssets: { cenizas: `${asset}_burnt` } });

/** The quarters where the families live: the yard of each opens on a street. */
export const VILCABAMBA_1572_QUARTERS = [
  { id: 'poniente', x: 109, z: 214, turn: 2 },
  { id: 'sur', x: 136, z: 224, turn: 2 },
  { id: 'naciente', x: 163, z: 215, turn: 2 },
] as const;

/** The fields' own houses, out of the city, and a house by the fort at Machu Pucará. */
const OUTLYING: readonly (readonly [x: number, z: number, yaw: number])[] = [
  [204, 224, 2.6],
  [214, 196, -0.5],
];

/** Heaps of boulders with their levers, in a line along the brow over the half moon of the road. */
export const VILCABAMBA_1572_BOULDERS = [110, 124, 138].map((z) => ({ x: 247, z }));

/** The fort's gate looks south-east, to the way down to the road. */
const FORT_YAW = 0.84;

export const VILCABAMBA_1572_LAYOUT: readonly ArchPlacement[] = [
  // The square is trodden earth (`ESPLANADES.vilcabamba_site`): no source gives it a sand floor or a kerb.
  { asset: 'casa_inca', ...P.casaInca, rotY: 0, scale: ONE },
  { asset: 'casa_sol', ...P.casaSol, rotY: 0, scale: ONE, ...burnt('casa_sol') },
  { asset: 'deposito', ...P.depositos, rotY: 0, scale: ONE, ...burnt('deposito') },
  ...VILCABAMBA_1572_QUARTERS.map(({ x, z, turn }): ArchPlacement => ({
    asset: 'buhios',
    x,
    z,
    rotY: turn * QUARTER,
    scale: ONE,
  })),
  ...OUTLYING.map(([x, z, rotY]): ArchPlacement => ({ asset: 'buhios', x, z, rotY, scale: [0.8, 0.95, 0.8] })),
  { asset: 'fuerte', ...P.fuerte, rotY: FORT_YAW, scale: ONE },
  ...VILCABAMBA_1572_BOULDERS.map((p): ArchPlacement => ({
    asset: 'galgas',
    ...p,
    rotY: QUARTER,
    scale: [0.8, 1, 1],
    until: 'sueltas',
  })),
  { asset: 'bohio_manari', ...P.bohio, rotY: 0, scale: ONE },
  // Rafts drawn up on the bank, on the side away from the road.
  { asset: 'balsa', x: 199, z: 253, rotY: 0.3, scale: ONE },
  { asset: 'balsa', x: 195, z: 256, rotY: 0.5, scale: ONE },
];

export const VILCABAMBA_1572_FOOTPRINTS: Partial<Record<string, ArchFootprint>> = {
  ...CUSCO_KIT_FOOTPRINTS,
  casa_inca: { minX: -8.6, maxX: 8.6, minZ: -3.9, maxZ: 3.9 },
  casa_sol: { minX: -9.6, maxX: 9.6, minZ: -7.6, maxZ: 7.6 },
  deposito: { minX: -8.7, maxX: 8.7, minZ: -3.2, maxZ: 3.2 },
  buhios: { minX: -9.6, maxX: 9.6, minZ: -6.8, maxZ: 7 },
  bohio_manari: { minX: -15, maxX: 15, minZ: -4.6, maxZ: 4.6 },
};

/** The fort's wall blocks along its curve, never its inside: the same arc `fuerte` builds (gate at model +Z). */
function fortWall() {
  const steps = 12;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = ((-52 + (284 * i) / steps) * Math.PI) / 180;
    const lx = Math.cos(a) * 9;
    const lz = -Math.sin(a) * 9 * 0.78;
    return {
      x: P.fuerte.x + lx * Math.cos(FORT_YAW) + lz * Math.sin(FORT_YAW),
      z: P.fuerte.z - lx * Math.sin(FORT_YAW) + lz * Math.cos(FORT_YAW),
      w: 2,
      d: 2,
    };
  });
}

export function vilcabamba1572Blockers() {
  return [...layoutBlockers(VILCABAMBA_1572_LAYOUT, VILCABAMBA_1572_FOOTPRINTS), ...fortWall()];
}

/** The roofs the Incas set fire to themselves. */
const roof = (p: { x: number; z: number }, dx: number, dz: number, height: number, count = 5) => ({
  pos: { dx: p.x + dx, dz: p.z + dz },
  height,
  count,
});
export const VILCABAMBA_1572_FIRES = {
  depositos: [-5.7, 0, 5.7].map((dx) => roof(P.depositos, dx, 0, 3.4)),
  casaSol: [-4.5, 0, 4.5].map((dx) => roof(P.casaSol, dx, -2.6, 4.8)),
} as const;

export const VILCABAMBA_1572_SCENERY: readonly SceneryRule[] = [
  { assets: ['casa_inca'], title: 'Casa del Inca', detalle: 'Dos pisos, techo de tejas y puertas de cedro' },
  { assets: ['casa_sol'], title: 'Casa del Sol', detalle: 'Aquí se guardaba el ídolo de oro del Sol' },
  { assets: ['deposito'], title: 'Depósitos', detalle: 'Maíz y comida de la ciudad' },
  { assets: ['buhios'], title: 'Buhíos', detalle: 'Casas de paja de las familias' },
  { assets: ['fuerte'], title: 'Huayna Pucará', detalle: 'Muro de piedra y barro con montones de piedras' },
  { assets: ['galgas'], title: 'Galgas', detalle: 'Piedras grandes listas para echarlas al camino' },
  { assets: ['balsa'], title: 'Balsas', detalle: 'Troncos atados para bajar por el río' },
  { assets: ['bohio_manari'], title: 'Bohío de los manaríes', detalle: 'Una sola casa enorme, con veinte puertas' },
];
