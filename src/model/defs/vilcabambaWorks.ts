import { layoutBlockers, type ArchFootprint, type ArchPlacement } from './architectureKit';
import type { SitePhasePlan } from './sitePhases';

/**
 * El último Inca (`m_vilcabamba`): the refuge of Vilcabamba and Huayna Pucará (the Wari kit's domestic pieces,
 * `wariChancaCity.ts`) plus the works of the neo-Inca court, drawn by the Cusco kit and following the acts:
 * - `huayna`: the garrison readies the ridge north of the pucará; the parapet is going up, the first boulders
 *   rolled up behind it.
 * - `galgas`: the parapet stands with its boulders heaped behind, ready to roll down on the column (Act I).
 * - `carga`: Huayna Pucará has held; by the refuge's south gate the court makes up its cargo for the flight.
 * - `fardos`: the loads are ready and the porters carry them out on the road to the lower Urubamba (Act III).
 *
 * The galgas are documented at Huayna Pucará (Hemming, *The Conquest of the Incas*; Bauer et al. 2016);
 * the court left Vilcabamba with what it could carry and fired the rest (Murúa; Arbieto's report). The
 * parapet, the heaps and the ramada are inferred. Positions are world metres on the 320 m map.
 */
export const VILCABAMBA_PHASE_PLAN: SitePhasePlan = {
  phases: ['huayna', 'galgas_obras', 'galgas', 'carga', 'fardos_obras', 'fardos'],
  initial: 'huayna',
};

const ONE: [number, number, number] = [1, 1, 1];
/** Yaw that turns a kit piece's front (+Z) north (-Z), towards the Spanish column. */
const FACE_NORTH = Math.PI;

/**
 * The galgas line on the ridge north of the refuge, west of the road the column climbs from Arbieto's camp: an
 * axis-aligned 12 m parapet facing north, so its blocker is the parapet and the heaps behind it.
 */
export const VILCABAMBA_GALGAS = { x: 172, z: 76 } as const;
/** Behind the parapet, between it and the refuge's north wall: where the stone is delivered and the crew works. */
export const VILCABAMBA_GALGAS_REAR = { x: VILCABAMBA_GALGAS.x, z: VILCABAMBA_GALGAS.z + 5.5 } as const;
/** The court's cargo, south-west of the refuge's south gate and clear of both roads, facing the way out. */
export const VILCABAMBA_FARDOS = { x: 164, z: 121 } as const;
/** In front of the ramada, where the loads are lined up: the food is delivered here and the porters work. */
export const VILCABAMBA_FARDOS_FRONT = { x: VILCABAMBA_FARDOS.x, z: VILCABAMBA_FARDOS.z + 5 } as const;

/** The court's works: the galgas on the ridge and the cargo by the south gate. */
export const VILCABAMBA_WORKS_LAYOUT: readonly ArchPlacement[] = [
  { asset: 'galgas_works', ...VILCABAMBA_GALGAS, rotY: FACE_NORTH, scale: ONE, until: 'galgas' },
  { asset: 'galgas', ...VILCABAMBA_GALGAS, rotY: FACE_NORTH, scale: ONE, since: 'galgas' },
  {
    asset: 'fardos_works',
    phaseAssets: { fardos: 'fardos' },
    ...VILCABAMBA_FARDOS,
    rotY: 0,
    scale: ONE,
    since: 'carga',
  },
];

/**
 * The parapet blocks with the heaps behind it (model -Z); the ramada blocks under its roof, while the loads
 * lined up in front stay walkable for the porters.
 */
const GALGAS_FOOTPRINT: ArchFootprint = { minX: -6, maxX: 6, minZ: -2.3, maxZ: 0.5 };
const FARDOS_FOOTPRINT: ArchFootprint = { minX: -3.2, maxX: 3.2, minZ: -2.2, maxZ: 2.2 };
export const VILCABAMBA_WORKS_FOOTPRINTS: Partial<Record<string, ArchFootprint>> = {
  galgas_works: GALGAS_FOOTPRINT,
  galgas: GALGAS_FOOTPRINT,
  fardos_works: FARDOS_FOOTPRINT,
  fardos: FARDOS_FOOTPRINT,
};

/** The court's works block in the phases they stand (the refuge's own blockers come from `wariChancaCity.ts`). */
export function vilcabambaWorksBlockers() {
  return layoutBlockers(VILCABAMBA_WORKS_LAYOUT, VILCABAMBA_WORKS_FOOTPRINTS);
}

const behindGalgas = (dx: number) => ({ x: VILCABAMBA_GALGAS.x + dx, z: VILCABAMBA_GALGAS.z + 3.2, yaw: FACE_NORTH });

/**
 * The presentation-only crews (rigs, never units): the garrison raising the parapet and rolling up the boulders,
 * the watch on the finished line, the porters making up the cargo and the court carrying it out towards the
 * road to the lower Urubamba.
 */
export const VILCABAMBA_CREWS = {
  masons: {
    route: [
      { x: 156, z: 92 },
      { x: 160, z: 84 },
      { x: VILCABAMBA_GALGAS_REAR.x - 4, z: VILCABAMBA_GALGAS_REAR.z },
    ],
    stations: [behindGalgas(-4.5), behindGalgas(-1.5), behindGalgas(1.5), behindGalgas(4.5)],
    phases: { huayna: 6, galgas_obras: 6 } as Record<string, number>,
  },
  watch: {
    route: [behindGalgas(-5), behindGalgas(5), { x: VILCABAMBA_GALGAS_REAR.x, z: VILCABAMBA_GALGAS_REAR.z }].map(
      ({ x, z }) => ({ x, z }),
    ),
    stations: [] as { x: number; z: number; yaw: number }[],
    phases: { galgas: 4 } as Record<string, number>,
  },
  porters: {
    route: [
      { x: 176, z: 110 },
      { x: 171, z: 115 },
      { x: VILCABAMBA_FARDOS_FRONT.x + 3, z: VILCABAMBA_FARDOS_FRONT.z - 1 },
    ],
    stations: [
      { x: VILCABAMBA_FARDOS.x - 2, z: VILCABAMBA_FARDOS.z + 3.6, yaw: Math.PI },
      { x: VILCABAMBA_FARDOS.x + 1, z: VILCABAMBA_FARDOS.z + 3.6, yaw: Math.PI },
    ],
    phases: { carga: 5, fardos_obras: 5 } as Record<string, number>,
  },
  court: {
    // From the loads to the way out where the road leaves for the lower Urubamba (`a3_evacua`).
    route: [
      { x: VILCABAMBA_FARDOS_FRONT.x, z: VILCABAMBA_FARDOS_FRONT.z },
      { x: 155, z: 132 },
      { x: 144, z: 138 },
    ],
    stations: [] as { x: number; z: number; yaw: number }[],
    phases: { fardos: 5 } as Record<string, number>,
  },
} as const;
