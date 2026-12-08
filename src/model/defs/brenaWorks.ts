import { layoutBlockers, type ArchPlacement } from './architectureKit';
import { INDEPENDENCE_KIT_FOOTPRINTS } from './independenceCity';
import type { SitePhasePlan } from './sitePhases';
import { VILCABAMBA_WORKS_FOOTPRINTS } from './vilcabambaWorks';

/**
 * El brujo de los Andes (`m_brena`): the sierra camp drawn by the Independence kit (`independenceCity.ts`) plus
 * the resistance's own works, following the mission's acts:
 * - `comunidades`: the network of Mantaro communities is being organised (Act I).
 * - `galgas_obras`: on the slope above the pass, the comuneros heap the boulders behind a parapet (Act II).
 * - `galgas`: the galgas stand ready to roll down on the Chilean column (Act II's work turn).
 * - `acopio_obras`: after Concepción falls, the communities' supplies are piled south of the town (Act IV).
 * - `acopio`: the depot stands, loads and tents, and the montoneras march out after the evacuating column.
 *
 * The communities, the galgas and the ambushes of the Breña campaign and the communities' supply of
 * Cáceres' army are documented (`docs/historia/campanas/brena.md`); the parapet's plan and the depot are
 * inferred. Positions are world metres on the 256 m map; the Cusco kit draws the galgas and the loads, the
 * Independence kit the depot's tents.
 */
export const BRENA_PHASE_PLAN: SitePhasePlan = {
  phases: ['comunidades', 'galgas_obras', 'galgas', 'acopio_obras', 'acopio'],
  initial: 'comunidades',
};

const ONE: [number, number, number] = [1, 1, 1];
/** Yaw that turns a kit piece's front (+Z) north (-Z), towards the column coming down from Concepción. */
const FACE_NORTH = Math.PI;

/**
 * The galgas on the slope east of the pass, above the road the column takes from Concepción: an axis-aligned
 * 12 m parapet facing north, inside the ambush the act holds.
 */
export const BRENA_GALGAS = { x: 158, z: 150 } as const;
/** Behind the parapet: the stone is delivered here and the comuneros work. */
export const BRENA_GALGAS_REAR = { x: BRENA_GALGAS.x, z: BRENA_GALGAS.z + 5.5 } as const;
/** The communities' depot south of Concepción, on the road the montoneras take north. */
export const BRENA_ACOPIO = { x: 164, z: 118 } as const;
/** In front of the loads, towards the camp: the food is delivered here and the crew works. */
export const BRENA_ACOPIO_FRONT = { x: BRENA_ACOPIO.x, z: BRENA_ACOPIO.z + 6 } as const;

/** The galgas and the depot's loads, drawn with the Cusco kit. */
export const BRENA_CUSCO_WORKS_LAYOUT: readonly ArchPlacement[] = [
  {
    asset: 'galgas_works',
    ...BRENA_GALGAS,
    rotY: FACE_NORTH,
    scale: ONE,
    since: 'galgas_obras',
    until: 'galgas',
  },
  { asset: 'galgas', ...BRENA_GALGAS, rotY: FACE_NORTH, scale: ONE, since: 'galgas' },
  {
    asset: 'fardos_works',
    ...BRENA_ACOPIO,
    rotY: 0,
    scale: ONE,
    since: 'acopio_obras',
    until: 'acopio',
  },
  { asset: 'fardos', ...BRENA_ACOPIO, rotY: 0, scale: ONE, since: 'acopio' },
];

/** The depot's tents (Independence kit). */
export const BRENA_INDEPENDENCE_WORKS_LAYOUT: readonly ArchPlacement[] = [
  { asset: 'tent', x: BRENA_ACOPIO.x - 9, z: BRENA_ACOPIO.z - 3, rotY: Math.PI / 2, scale: ONE, since: 'acopio' },
  { asset: 'tent', x: BRENA_ACOPIO.x + 9, z: BRENA_ACOPIO.z - 3, rotY: -Math.PI / 2, scale: ONE, since: 'acopio' },
];

/** The resistance's works block in the phases they stand (the camp's own come from `independenceCity.ts`). */
export function brenaWorksBlockers() {
  return [
    ...layoutBlockers(BRENA_CUSCO_WORKS_LAYOUT, VILCABAMBA_WORKS_FOOTPRINTS),
    ...layoutBlockers(BRENA_INDEPENDENCE_WORKS_LAYOUT, INDEPENDENCE_KIT_FOOTPRINTS),
  ];
}

const behindGalgas = (dx: number) => ({ x: BRENA_GALGAS.x + dx, z: BRENA_GALGAS.z + 3.2, yaw: FACE_NORTH });

/**
 * The presentation-only crews (rigs, never units): the comuneros rolling the boulders up behind the parapet,
 * the watch on the finished galgas, and the porters bringing the communities' supplies to the depot.
 */
export const BRENA_CREWS = {
  galgas: {
    route: [{ x: 150, z: 168 }, { x: 154, z: 160 }, BRENA_GALGAS_REAR],
    stations: [behindGalgas(-4.5), behindGalgas(-1.5), behindGalgas(1.5), behindGalgas(4.5)],
    phases: { galgas_obras: 8, galgas: 3 } as Record<string, number>,
  },
  acopio: {
    route: [{ x: 140, z: 136 }, { x: 150, z: 124 }, BRENA_ACOPIO_FRONT],
    stations: [
      { x: BRENA_ACOPIO.x - 2, z: BRENA_ACOPIO.z + 3.6, yaw: Math.PI },
      { x: BRENA_ACOPIO.x + 2, z: BRENA_ACOPIO.z + 3.6, yaw: Math.PI },
    ],
    phases: { acopio_obras: 6, acopio: 4 } as Record<string, number>,
  },
} as const;
