import { layoutBlockers, type ArchFootprint, type ArchPlacement } from './architectureKit';
import { INDEPENDENCE_KIT_FOOTPRINTS } from './independenceCity';
import type { SitePhasePlan } from './sitePhases';

/**
 * La Independencia (`m8_independencia`): the chapel and camp of the Ayacucho field (`independenceCity.ts`)
 * plus the patriot army's own works, following the mission's acts:
 * - `campo`: at the patriot camp, the army gathers its rations before the review.
 * - `revista`: the review camp stands, tents round a parade ground (Act I's work turn): Bolívar reviewed the
 *   united army on the pampa of Rancas on 2 August 1824, four days before Junín.
 * - `vivac_obras`: on the pampa of Ayacucho, behind the patriot line, the army stacks the firewood of its
 *   bivouac (Act III).
 * - `vivac`: the bivouac stands, tents and a low wall, the night before the battle (Act III's work turn).
 *
 * The review at Rancas and Sucre's army camped on the pampa below the Condorcunca are documented
 * (`docs/historia/campanas/independencia.md`); the plans of the review camp and the bivouac are inferred.
 * Positions are world metres on the 256 m map; the Cusco kit draws the loads, the Independence kit the camps.
 */
export const AYACUCHO_PHASE_PLAN: SitePhasePlan = {
  phases: ['campo', 'revista', 'vivac_obras', 'vivac'],
  initial: 'campo',
};

const ONE: [number, number, number] = [1, 1, 1];
const at = (anchor: { x: number; z: number }, dx: number, dz: number) => ({ x: anchor.x + dx, z: anchor.z + dz });

/** The army's rations beside the patriot camp, south-west of the centre. */
export const RANCAS_VIVERES = { x: 76, z: 108 } as const;
/** In front of the loads: the food is delivered here and the crew works. */
export const RANCAS_VIVERES_FRONT = at(RANCAS_VIVERES, 0, -5);
/** The review camp west of the patriot camp: a parade ground with tents on its long sides. */
export const RANCAS_CAMP = { x: 60, z: 92 } as const;

/** The bivouac on the pampa of Ayacucho, behind the patriot line (west of the hold). */
export const QUINUA_VIVAC = { x: 122, z: 150 } as const;
/** In front of the bivouac, towards the line: the firewood is delivered here and the crew works. */
export const QUINUA_VIVAC_FRONT = at(QUINUA_VIVAC, 6, 0);

/** The loads drawn with Cusco kit pieces: the rations, then the bivouac's firewood going up. */
export const AYACUCHO_CUSCO_WORKS_LAYOUT: readonly ArchPlacement[] = [
  { asset: 'fardos_works', ...RANCAS_VIVERES, rotY: 0, scale: ONE, until: 'revista' },
  { asset: 'fardos', ...RANCAS_VIVERES, rotY: 0, scale: ONE, since: 'revista' },
  { asset: 'fardos_works', ...QUINUA_VIVAC, rotY: Math.PI / 2, scale: ONE, since: 'vivac_obras', until: 'vivac' },
  { asset: 'fardos', ...QUINUA_VIVAC, rotY: Math.PI / 2, scale: ONE, since: 'vivac' },
];

/** The review camp and the bivouac drawn with the Independence kit. */
export const AYACUCHO_INDEPENDENCE_WORKS_LAYOUT: readonly ArchPlacement[] = [
  { asset: 'parade_ground', ...RANCAS_CAMP, rotY: 0, scale: ONE, lift: 0.02, since: 'revista' },
  ...[-8, 0, 8].flatMap((dx): ArchPlacement[] => [
    { asset: 'tent', ...at(RANCAS_CAMP, dx, -11), rotY: 0, scale: ONE, since: 'revista' },
    { asset: 'tent', ...at(RANCAS_CAMP, dx, 11), rotY: Math.PI, scale: ONE, since: 'revista' },
  ]),
  // The bivouac: tents behind the loads, a low wall on the side facing the Condorcunca.
  { asset: 'tent', ...at(QUINUA_VIVAC, -5, -7), rotY: Math.PI / 2, scale: ONE, since: 'vivac' },
  { asset: 'tent', ...at(QUINUA_VIVAC, -5, 7), rotY: Math.PI / 2, scale: ONE, since: 'vivac' },
  { asset: 'tent', ...at(QUINUA_VIVAC, -9, 0), rotY: Math.PI / 2, scale: ONE, since: 'vivac' },
  { asset: 'camp_wall', ...at(QUINUA_VIVAC, -2, -13), rotY: 0, scale: ONE, since: 'vivac' },
];

const FARDOS_FOOTPRINT: ArchFootprint = { minX: -3.2, maxX: 3.2, minZ: -2.2, maxZ: 2.2 };

/** The army's works block in the phases they stand (the chapel and camp's own come from `independenceCity.ts`). */
export function ayacuchoWorksBlockers() {
  return [
    ...layoutBlockers(AYACUCHO_CUSCO_WORKS_LAYOUT, { fardos_works: FARDOS_FOOTPRINT, fardos: FARDOS_FOOTPRINT }),
    ...layoutBlockers(AYACUCHO_INDEPENDENCE_WORKS_LAYOUT, INDEPENDENCE_KIT_FOOTPRINTS),
  ];
}

/**
 * The presentation-only crews (rigs, never units): the community porters bringing the rations, the soldiers
 * drilling on the review ground and the soldiers stacking the bivouac's firewood.
 */
export const AYACUCHO_CREWS = {
  porters: {
    route: [
      { x: 92, z: 122 },
      { x: 84, z: 114 },
      { x: RANCAS_VIVERES_FRONT.x + 2, z: RANCAS_VIVERES_FRONT.z },
    ],
    stations: [
      { x: RANCAS_VIVERES.x - 2, z: RANCAS_VIVERES.z - 3.6, yaw: 0 },
      { x: RANCAS_VIVERES.x + 1, z: RANCAS_VIVERES.z - 3.6, yaw: 0 },
    ],
    phases: { campo: 5, revista: 2 } as Record<string, number>,
  },
  drill: {
    route: [at(RANCAS_CAMP, -9, -4), at(RANCAS_CAMP, 9, -4), at(RANCAS_CAMP, 9, 4), at(RANCAS_CAMP, -9, 4)],
    stations: [] as { x: number; z: number; yaw: number }[],
    phases: { revista: 6 } as Record<string, number>,
  },
  bivouac: {
    route: [
      { x: 104, z: 140 },
      { x: 112, z: 146 },
      { x: QUINUA_VIVAC_FRONT.x, z: QUINUA_VIVAC_FRONT.z },
    ],
    stations: [
      { x: QUINUA_VIVAC.x + 3.6, z: QUINUA_VIVAC.z - 2, yaw: -Math.PI / 2 },
      { x: QUINUA_VIVAC.x + 3.6, z: QUINUA_VIVAC.z + 2, yaw: -Math.PI / 2 },
    ],
    phases: { vivac_obras: 6, vivac: 3 } as Record<string, number>,
  },
} as const;
