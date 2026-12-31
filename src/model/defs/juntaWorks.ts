import { layoutBlockers, type ArchFootprint, type ArchPlacement } from './architectureKit';
import { COLONIAL_KIT_FOOTPRINTS } from './colonialCity';
import { JUNTA_CUARTEL, JUNTA_FUNDICION, JUNTA_PLACES } from './juntaValley';
import { REPUBLIC_KIT_FOOTPRINTS } from './republicCity';
import type { SitePhasePlan } from './sitePhases';

/**
 * La Junta del Cusco (`m_junta_cusco`): colonial Cusco (the colonial kit, `colonialCity.ts`) plus the places of the
 * Junta, on the mission's own 320 m map:
 * - `ciudad`: the barracks south of the city, the workshop that will be the foundry, and Chinchero.
 * - `fundicion_obras`: the foundry's furnace wall goes up (Act II).
 * - `fundicion`: the furnaces stand and the guns come out of them.
 *
 * The coup in the barracks and guns cast in the Cusco for Umachiri are told by the sources
 * (`docs/historia/campanas/junta_cusco.md`); the plan of the barracks and where the foundry stood are the game's.
 */
export const JUNTA_PHASE_PLAN: SitePhasePlan = {
  phases: ['ciudad', 'fundicion_obras', 'fundicion'],
  initial: 'ciudad',
};

type Place = { readonly x: number; readonly z: number };
const ONE: [number, number, number] = [1, 1, 1];
const HALF_PI = Math.PI / 2;
const from = (p: Place, dx: number, dz: number) => ({ x: p.x + dx, z: p.z + dz });

/** The gate of the barracks, on the side of the city, and the door of the room where the prisoners are held. */
export const JUNTA_CUARTEL_GATE = from(JUNTA_CUARTEL, 0, -13);
export const JUNTA_PRISON_DOOR = from(JUNTA_CUARTEL, 0, 6);
/** The foundry's yard: where the wood is handed over and the crew works. */
export const JUNTA_FUNDICION_YARD = from(JUNTA_FUNDICION, 0, 5);
/** The two furnaces, against the workshop's back wall. */
export const JUNTA_FURNACES = [from(JUNTA_FUNDICION, -4, -1.5), from(JUNTA_FUNDICION, 4, -1.5)] as const;

/** The barracks' front wall and well, the foundry's workshop and furnaces, and Ramírez's crags (Republican kit). */
export const JUNTA_REPUBLIC_LAYOUT: readonly ArchPlacement[] = [
  { asset: 'corral_wall', ...from(JUNTA_CUARTEL, -9, -13), rotY: 0, scale: ONE },
  { asset: 'corral_wall', ...from(JUNTA_CUARTEL, 9, -13), rotY: 0, scale: ONE },
  { asset: 'well', ...from(JUNTA_CUARTEL, 7, -4), rotY: 0, scale: ONE },
  { asset: 'warehouse', ...from(JUNTA_FUNDICION, 0, -7), rotY: 0, scale: ONE },
  { asset: 'corral_wall', ...from(JUNTA_FUNDICION, -11, -3), rotY: HALF_PI, scale: ONE },
  { asset: 'corral_wall', ...from(JUNTA_FUNDICION, 11, -3), rotY: HALF_PI, scale: ONE },
  ...JUNTA_FURNACES.map((p): ArchPlacement => ({
    asset: 'outcrop',
    ...p,
    rotY: 0.2,
    scale: [0.8, 1.5, 0.8],
    since: 'fundicion',
  })),
  ...(
    [
      [-19, -7, 0.4, 1.6],
      [-13, 3, 1.8, 1.3],
      [14, -9, 2.6, 1.5],
      [20, 1, 0.9, 1.7],
      [2, 13, 1.3, 1.4],
    ] as const
  ).map(([dx, dz, rotY, size]): ArchPlacement => ({
    asset: 'outcrop',
    ...from(JUNTA_PLACES.penascos, dx, dz),
    rotY,
    scale: [size * 1.3, size * 0.8, size * 1.2],
  })),
];

/** The barracks' runs of rooms round the yard, under tile, and Chinchero's houses of straw (colonial kit). */
export const JUNTA_COLONIAL_LAYOUT: readonly ArchPlacement[] = [
  ...[-6.4, 6.4].flatMap((d): ArchPlacement[] => [
    { asset: 'crujia', ...from(JUNTA_CUARTEL, d, 12), rotY: Math.PI, scale: ONE },
    { asset: 'crujia', ...from(JUNTA_CUARTEL, -15, d), rotY: HALF_PI, scale: ONE },
    { asset: 'crujia', ...from(JUNTA_CUARTEL, 15, d), rotY: -HALF_PI, scale: ONE },
  ]),
  { asset: 'casas_paja', ...from(JUNTA_PLACES.chinchero, -7, -5), rotY: 0.08, scale: ONE },
  { asset: 'casa_paja', ...from(JUNTA_PLACES.chinchero, 5, -8), rotY: -0.15, scale: ONE },
  { asset: 'casa_paja', ...from(JUNTA_PLACES.chinchero, -8, 7), rotY: HALF_PI - 0.1, scale: ONE },
];

/** The furnace wall going up (Cusco kit). */
export const JUNTA_CUSCO_WORKS_LAYOUT: readonly ArchPlacement[] = [
  {
    asset: 'pirca_works',
    ...from(JUNTA_FUNDICION, 0, -1.5),
    rotY: 0,
    scale: ONE,
    since: 'fundicion_obras',
    until: 'fundicion',
  },
];

export const JUNTA_WORKS_FOOTPRINTS: Partial<Record<string, ArchFootprint>> = {
  pirca_works: { minX: -6, maxX: 6, minZ: -0.5, maxZ: 0.5 },
};

/** The Junta's places block in the phases they stand (the city's own blockers come from `colonialCity.ts`). */
export function juntaWorksBlockers() {
  return [
    ...layoutBlockers(JUNTA_REPUBLIC_LAYOUT, REPUBLIC_KIT_FOOTPRINTS),
    ...layoutBlockers(JUNTA_COLONIAL_LAYOUT, COLONIAL_KIT_FOOTPRINTS),
    ...layoutBlockers(JUNTA_CUSCO_WORKS_LAYOUT, JUNTA_WORKS_FOOTPRINTS),
  ];
}

const facing = (dx: number) => ({ ...from(JUNTA_FUNDICION, dx, 0.6), yaw: Math.PI });

/** The presentation-only crew (rigs, never units): founders at the furnaces, once they are being built. */
export const JUNTA_CREWS = {
  founders: {
    route: [from(JUNTA_FUNDICION, 16, 14), from(JUNTA_FUNDICION, 8, 9), JUNTA_FUNDICION_YARD],
    stations: [facing(-5), facing(-2.5), facing(2.5), facing(5)],
    phases: { fundicion_obras: 6, fundicion: 4 } as Record<string, number>,
  },
} as const;
