import { layoutBlockers, type ArchFootprint, type ArchPlacement } from './architectureKit';
import type { SitePhasePlan } from './sitePhases';

/**
 * La Junta del Cusco (`m_junta_cusco`): colonial Cusco (the colonial kit, `colonialCity.ts`) plus the works of
 * the Junta, following the mission's acts:
 * - `ciudad`: west of the city, the Junta gathers the provisions of its expeditions under a ramada.
 * - `expedicion`: the provisions are made up in loads and the columns can march (Act I's work turn).
 * - `bateria_obras`: at Umachiri, on the west bank of the Llalli, the Junta digs a battery facing the ford (Act III).
 * - `bateria`: the earthwork stands either side of the guns' embrasure, facing the river.
 *
 * The Junta's three expeditions (Huamanga, Puno–La Paz, Arequipa) and Melgar directing the rebel artillery at
 * Umachiri, with the royalist infantry crossing the Llalli under its fire, are documented
 * (`docs/historia/campanas/junta_cusco.md`). The ramada and the plan of the battery are inferred. Positions are
 * world metres on the 256 m map; the Cusco kit draws the ramada and the works, the Independence kit the
 * finished earthwork.
 */
export const JUNTA_PHASE_PLAN: SitePhasePlan = {
  phases: ['ciudad', 'expedicion', 'bateria_obras', 'bateria'],
  initial: 'ciudad',
};

const ONE: [number, number, number] = [1, 1, 1];
const HALF_PI = Math.PI / 2;
/** Yaw that turns a kit piece's front (+Z) east (+X), towards the river and the royalist bank. */
const FACE_EAST = HALF_PI;

/** The expedition ramada beside the Junta's camp west of the city. */
export const JUNTA_VIVERES = { x: 60, z: 108 } as const;
/** In front of the ramada, where the loads are lined up: the food is delivered here and the crew works. */
export const JUNTA_VIVERES_FRONT = { x: JUNTA_VIVERES.x, z: JUNTA_VIVERES.z + 5 } as const;

/**
 * Melgar's battery on the west bank of the Llalli at Umachiri, facing the ford the royalist infantry crossed:
 * a north-south earthwork in two runs, leaving the guns' embrasure between them. Axis-aligned so its
 * blockers are the walls themselves.
 */
export const JUNTA_BATERIA = { x: 174, z: 208 } as const;
/** Behind the battery: where the stone is delivered and the crew works. */
export const JUNTA_BATERIA_REAR = { x: JUNTA_BATERIA.x - 5, z: JUNTA_BATERIA.z } as const;
const along = (offset: number) => ({ x: JUNTA_BATERIA.x, z: JUNTA_BATERIA.z + offset });
const RUNS = [along(-6.5), along(6.5)] as const;

/** The Junta's works drawn with Cusco kit pieces: the ramada and the battery under construction. */
export const JUNTA_CUSCO_WORKS_LAYOUT: readonly ArchPlacement[] = [
  { asset: 'fardos_works', ...JUNTA_VIVERES, rotY: 0, scale: ONE, until: 'expedicion' },
  { asset: 'fardos', ...JUNTA_VIVERES, rotY: 0, scale: ONE, since: 'expedicion' },
  ...RUNS.map((p): ArchPlacement => ({
    asset: 'pirca_works',
    ...p,
    rotY: FACE_EAST,
    scale: [0.85, 1, 1],
    since: 'bateria_obras',
    until: 'bateria',
  })),
];

/** The finished battery, drawn with the Independence kit's field earthwork. */
export const JUNTA_INDEPENDENCE_WORKS_LAYOUT: readonly ArchPlacement[] = RUNS.map((p): ArchPlacement => ({
  asset: 'earthwork',
  ...p,
  rotY: FACE_EAST,
  scale: ONE,
  since: 'bateria',
}));

const FARDOS_FOOTPRINT: ArchFootprint = { minX: -3.2, maxX: 3.2, minZ: -2.2, maxZ: 2.2 };
const RUN_FOOTPRINT: ArchFootprint = { minX: -5, maxX: 5, minZ: -0.7, maxZ: 0.7 };
export const JUNTA_WORKS_FOOTPRINTS: Partial<Record<string, ArchFootprint>> = {
  fardos_works: FARDOS_FOOTPRINT,
  fardos: FARDOS_FOOTPRINT,
  pirca_works: RUN_FOOTPRINT,
  earthwork: RUN_FOOTPRINT,
};

/** The Junta's works block in the phases they stand (the city's own blockers come from `colonialCity.ts`). */
export function juntaWorksBlockers() {
  return [
    ...layoutBlockers(JUNTA_CUSCO_WORKS_LAYOUT, JUNTA_WORKS_FOOTPRINTS),
    ...layoutBlockers(JUNTA_INDEPENDENCE_WORKS_LAYOUT, JUNTA_WORKS_FOOTPRINTS),
  ];
}

const behind = (offset: number, back: number) => {
  const p = along(offset);
  return { x: p.x - back, z: p.z, yaw: FACE_EAST };
};

/**
 * The presentation-only crews (rigs, never units): the porters bringing the provisions to the ramada, the
 * diggers at the battery and the gunners' watch behind the finished earthwork.
 */
export const JUNTA_CREWS = {
  porters: {
    route: [
      { x: 74, z: 96 },
      { x: 66, z: 102 },
      { x: JUNTA_VIVERES_FRONT.x - 3, z: JUNTA_VIVERES_FRONT.z - 1 },
    ],
    stations: [
      { x: JUNTA_VIVERES.x - 2, z: JUNTA_VIVERES.z + 3.6, yaw: Math.PI },
      { x: JUNTA_VIVERES.x + 1, z: JUNTA_VIVERES.z + 3.6, yaw: Math.PI },
    ],
    phases: { ciudad: 5, expedicion: 3 } as Record<string, number>,
  },
  diggers: {
    route: [
      { x: 156, z: 196 },
      { x: 162, z: 204 },
      { x: JUNTA_BATERIA_REAR.x, z: JUNTA_BATERIA_REAR.z },
    ],
    stations: [behind(10, 1.6), behind(3.5, 1.6), behind(-3.5, 1.6), behind(-10, 1.6)],
    phases: { bateria_obras: 8 } as Record<string, number>,
  },
  watch: {
    route: [behind(12, 3), behind(-12, 3), { x: JUNTA_BATERIA_REAR.x, z: JUNTA_BATERIA_REAR.z }].map(({ x, z }) => ({
      x,
      z,
    })),
    stations: [] as { x: number; z: number; yaw: number }[],
    phases: { bateria: 5 } as Record<string, number>,
  },
} as const;
