import { layoutBlockers, type ArchFootprint, type ArchPlacement } from './architectureKit';
import { INDEPENDENCE_KIT_FOOTPRINTS } from './independenceCity';
import type { SitePhasePlan } from './sitePhases';

/**
 * La quebrada (`m_tarapaca`): the village of Tarapacá drawn by the Republican kit (`republicCity.ts`) plus the
 * Peruvian army's own works, following the mission's acts:
 * - `combate`: the morning battle for the village and the heights (Acts I and II).
 * - `rancho_obras`: in the midday pause, the army's rations piled on the quebrada floor (Act III).
 * - `rancho`: the rancho stands, tents and the cooking fires behind a low wall (Act III's work turn).
 * - `convoy_obras`: on the road to the sierra, the loads of the retreat being made up (Act IV).
 * - `convoy`: the convoy stands ready to march (Act IV's work turn).
 *
 * The Peruvian army reached Tarapacá exhausted and short of food and water after San Francisco, fought with
 * a pause at midday, and left the same night for Arica by the sierra (`docs/historia/campanas/tarapaca.md`);
 * the plans of the rancho and the convoy are inferred. Positions are world metres on the 256 m map; the Cusco
 * kit draws the loads, the Independence kit the tents and the wall.
 */
export const TARAPACA_PHASE_PLAN: SitePhasePlan = {
  phases: ['combate', 'rancho_obras', 'rancho', 'convoy_obras', 'convoy'],
  initial: 'combate',
};

const ONE: [number, number, number] = [1, 1, 1];
const at = (anchor: { x: number; z: number }, dx: number, dz: number) => ({ x: anchor.x + dx, z: anchor.z + dz });

/** The rancho on the quebrada floor, north of the village, out of the column's road. */
export const TARAPACA_RANCHO = { x: 100, z: 142 } as const;
/** In front of the loads, towards the village: the food is delivered here and the crew works. */
export const TARAPACA_RANCHO_FRONT = at(TARAPACA_RANCHO, 0, 6);
/** The convoy on the road north to the sierra and Arica. */
export const TARAPACA_CONVOY = { x: 132, z: 92 } as const;
/** Beside the loads, on the road from the village: the food is delivered here and the crew works. */
export const TARAPACA_CONVOY_FRONT = at(TARAPACA_CONVOY, -2, 6);

/** The loads drawn with Cusco kit pieces: the rations, then the retreat's loads going up. */
export const TARAPACA_CUSCO_WORKS_LAYOUT: readonly ArchPlacement[] = [
  { asset: 'fardos_works', ...TARAPACA_RANCHO, rotY: 0, scale: ONE, since: 'rancho_obras', until: 'rancho' },
  { asset: 'fardos', ...TARAPACA_RANCHO, rotY: 0, scale: ONE, since: 'rancho' },
  {
    asset: 'fardos_works',
    ...at(TARAPACA_CONVOY, -4, 0),
    rotY: 0.4,
    scale: ONE,
    since: 'convoy_obras',
    until: 'convoy',
  },
  {
    asset: 'fardos_works',
    ...at(TARAPACA_CONVOY, 4, -2),
    rotY: 0.4,
    scale: ONE,
    since: 'convoy_obras',
    until: 'convoy',
  },
  { asset: 'fardos', ...at(TARAPACA_CONVOY, -4, 0), rotY: 0.4, scale: ONE, since: 'convoy' },
  { asset: 'fardos', ...at(TARAPACA_CONVOY, 4, -2), rotY: 0.4, scale: ONE, since: 'convoy' },
];

/** The rancho's tents and wall, drawn with the Independence kit. */
export const TARAPACA_INDEPENDENCE_WORKS_LAYOUT: readonly ArchPlacement[] = [
  { asset: 'tent', ...at(TARAPACA_RANCHO, -9, -6), rotY: Math.PI, scale: ONE, since: 'rancho' },
  { asset: 'tent', ...at(TARAPACA_RANCHO, 9, -6), rotY: Math.PI, scale: ONE, since: 'rancho' },
  { asset: 'tent', ...at(TARAPACA_RANCHO, 0, -11), rotY: Math.PI, scale: ONE, since: 'rancho' },
  { asset: 'camp_wall', ...at(TARAPACA_RANCHO, 0, -16), rotY: 0, scale: ONE, since: 'rancho' },
];

const FARDOS_FOOTPRINT: ArchFootprint = { minX: -3.2, maxX: 3.2, minZ: -2.2, maxZ: 2.2 };

/** The army's works block in the phases they stand (the village's own come from `republicCity.ts`). */
export function tarapacaWorksBlockers() {
  return [
    ...layoutBlockers(TARAPACA_CUSCO_WORKS_LAYOUT, { fardos_works: FARDOS_FOOTPRINT, fardos: FARDOS_FOOTPRINT }),
    ...layoutBlockers(TARAPACA_INDEPENDENCE_WORKS_LAYOUT, INDEPENDENCE_KIT_FOOTPRINTS),
  ];
}

/**
 * The presentation-only crews (rigs, never units): the rabonas and soldiers bringing the rations to the
 * rancho, and the soldiers making up the retreat's loads.
 */
export const TARAPACA_CREWS = {
  rancho: {
    route: [{ x: 84, z: 150 }, { x: 92, z: 148 }, TARAPACA_RANCHO_FRONT],
    stations: [
      { x: TARAPACA_RANCHO.x - 2, z: TARAPACA_RANCHO.z + 3.6, yaw: Math.PI },
      { x: TARAPACA_RANCHO.x + 2, z: TARAPACA_RANCHO.z + 3.6, yaw: Math.PI },
    ],
    phases: { rancho_obras: 6, rancho: 4, convoy_obras: 2 } as Record<string, number>,
  },
  convoy: {
    route: [{ x: 112, z: 128 }, { x: 124, z: 108 }, TARAPACA_CONVOY_FRONT],
    stations: [
      { x: TARAPACA_CONVOY.x - 4, z: TARAPACA_CONVOY.z + 3.6, yaw: Math.PI },
      { x: TARAPACA_CONVOY.x + 4, z: TARAPACA_CONVOY.z + 1.6, yaw: Math.PI },
    ],
    phases: { convoy_obras: 6, convoy: 4 } as Record<string, number>,
  },
} as const;
