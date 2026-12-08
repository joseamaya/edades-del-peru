import { layoutBlockers, type ArchFootprint, type ArchPlacement } from './architectureKit';
import { INDEPENDENCE_KIT_FOOTPRINTS } from './independenceCity';
import { REPUBLIC_KIT_FOOTPRINTS } from './republicCity';
import type { SitePhasePlan } from './sitePhases';

/**
 * Los reductos (`m_miraflores`): the village drawn by the Republican kit (`republicCity.ts`) plus the
 * defenders' own works, following the mission's acts:
 * - `linea`: the redoubts are made good and garrisoned (Act I).
 * - `trinchera_obras`: in the truce of 14 January, the earth-and-fascine trench between redoubts 1 and 2, in
 *   Cáceres' sector by the sea, is being raised (Act II).
 * - `trinchera`: the trench stands (Act II's work turn).
 * - `ambulancia_obras`: when the line gives way, a field ambulance is being set up on the road to Lima
 *   (Act IV).
 * - `ambulancia`: the ambulance stands, tents and supplies (Act IV's work turn).
 *
 * The line of earth-and-fascine redoubts, the truce and Cáceres' wound are documented
 * (`docs/historia/campanas/miraflores.md`); the trench's plan and the ambulance are inferred. Positions are
 * world metres on the 256 m map; the Cusco kit draws the works going up, the Republican kit the standing
 * trench and the Independence kit the ambulance's tents.
 */
export const MIRAFLORES_PHASE_PLAN: SitePhasePlan = {
  phases: ['linea', 'trinchera_obras', 'trinchera', 'ambulancia_obras', 'ambulancia'],
  initial: 'linea',
};

const ONE: [number, number, number] = [1, 1, 1];
const at = (anchor: { x: number; z: number }, dx: number, dz: number) => ({ x: anchor.x + dx, z: anchor.z + dz });

/** The trench between redoubts 1 (x 72) and 2 (x 112) on the line at z 190, facing south to Barranco. */
export const MIRAFLORES_TRINCHERA = { x: 92, z: 192 } as const;
/** Behind the trench, towards Lima: the wood is delivered here and the crew works. */
export const MIRAFLORES_TRINCHERA_REAR = at(MIRAFLORES_TRINCHERA, 0, -7);
/** The field ambulance on the road to Lima, east of the village and north of the line. */
export const MIRAFLORES_AMBULANCIA = { x: 110, z: 158 } as const;
/** In front of the tents, towards the line: the food is delivered here and the crew works. */
export const MIRAFLORES_AMBULANCIA_FRONT = at(MIRAFLORES_AMBULANCIA, 0, 7);

/** The trench and the ambulance's supplies going up, drawn with Cusco kit pieces. */
export const MIRAFLORES_CUSCO_WORKS_LAYOUT: readonly ArchPlacement[] = [
  ...[-11, 0, 11].map((dx) => ({
    asset: 'pirca_works',
    ...at(MIRAFLORES_TRINCHERA, dx, 0),
    rotY: 0,
    scale: [0.95, 1, 1] as [number, number, number],
    since: 'trinchera_obras',
    until: 'trinchera',
  })),
  {
    asset: 'fardos_works',
    ...at(MIRAFLORES_AMBULANCIA, 6, 2),
    rotY: 0,
    scale: ONE,
    since: 'ambulancia_obras',
    until: 'ambulancia',
  },
  { asset: 'fardos', ...at(MIRAFLORES_AMBULANCIA, 6, 2), rotY: 0, scale: ONE, since: 'ambulancia' },
];

/** The standing trench (Republican kit). */
export const MIRAFLORES_REPUBLIC_WORKS_LAYOUT: readonly ArchPlacement[] = [-10, 10].map((dx) => ({
  asset: 'parapet',
  ...at(MIRAFLORES_TRINCHERA, dx, 0),
  rotY: Math.PI,
  scale: ONE,
  since: 'trinchera',
}));

/** The ambulance's tents (Independence kit). */
export const MIRAFLORES_INDEPENDENCE_WORKS_LAYOUT: readonly ArchPlacement[] = [
  { asset: 'tent', ...at(MIRAFLORES_AMBULANCIA, -5, -2), rotY: 0, scale: ONE, since: 'ambulancia' },
  { asset: 'tent', ...at(MIRAFLORES_AMBULANCIA, -5, -10), rotY: 0, scale: ONE, since: 'ambulancia' },
  { asset: 'tent', ...at(MIRAFLORES_AMBULANCIA, 5, -9), rotY: 0, scale: ONE, since: 'ambulancia' },
];

const WORKS_FOOTPRINT: ArchFootprint = { minX: -5, maxX: 5, minZ: -0.7, maxZ: 0.7 };
const FARDOS_FOOTPRINT: ArchFootprint = { minX: -3.2, maxX: 3.2, minZ: -2.2, maxZ: 2.2 };

/** The defenders' works block in the phases they stand (the village's own come from `republicCity.ts`). */
export function mirafloresWorksBlockers() {
  return [
    ...layoutBlockers(MIRAFLORES_CUSCO_WORKS_LAYOUT, {
      pirca_works: WORKS_FOOTPRINT,
      fardos_works: FARDOS_FOOTPRINT,
      fardos: FARDOS_FOOTPRINT,
    }),
    ...layoutBlockers(MIRAFLORES_REPUBLIC_WORKS_LAYOUT, REPUBLIC_KIT_FOOTPRINTS),
    ...layoutBlockers(MIRAFLORES_INDEPENDENCE_WORKS_LAYOUT, INDEPENDENCE_KIT_FOOTPRINTS),
  ];
}

/**
 * The presentation-only crews (rigs, never units): the reservists cutting fascines and raising the trench,
 * and the stretcher-bearers and nurses at the ambulance.
 */
export const MIRAFLORES_CREWS = {
  trinchera: {
    route: [{ x: 96, z: 172 }, MIRAFLORES_TRINCHERA_REAR],
    stations: [
      { x: MIRAFLORES_TRINCHERA.x - 8, z: MIRAFLORES_TRINCHERA.z - 1.8, yaw: 0 },
      { x: MIRAFLORES_TRINCHERA.x - 2, z: MIRAFLORES_TRINCHERA.z - 1.8, yaw: 0 },
      { x: MIRAFLORES_TRINCHERA.x + 4, z: MIRAFLORES_TRINCHERA.z - 1.8, yaw: 0 },
      { x: MIRAFLORES_TRINCHERA.x + 10, z: MIRAFLORES_TRINCHERA.z - 1.8, yaw: 0 },
    ],
    phases: { trinchera_obras: 8, trinchera: 3 } as Record<string, number>,
  },
  ambulancia: {
    route: [{ x: 112, z: 178 }, MIRAFLORES_AMBULANCIA_FRONT],
    stations: [
      { x: MIRAFLORES_AMBULANCIA.x + 4, z: MIRAFLORES_AMBULANCIA.z + 4.6, yaw: Math.PI },
      { x: MIRAFLORES_AMBULANCIA.x + 8, z: MIRAFLORES_AMBULANCIA.z + 4.6, yaw: Math.PI },
    ],
    phases: { ambulancia_obras: 6, ambulancia: 4 } as Record<string, number>,
  },
} as const;
