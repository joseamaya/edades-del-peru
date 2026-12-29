import { layoutBlockers, type ArchPlacement } from './architectureKit';
import { BRENA_PLACES } from './brenaValley';
import type { SitePhasePlan } from './sitePhases';
import { VILCABAMBA_WORKS_FOOTPRINTS } from './vilcabambaWorks';

/**
 * El brujo de los Andes (`m_brena`): what changes in the valley between March and July 1882.
 * - `comas`: the comuneros heap the stones over the narrow of Sierralumi.
 * - `galgas`: they stand ready.
 * - `valle`: they have rolled; April.
 * - `chupaca`: Chupaca has burnt.
 * - `concepcion`: so has Concepción.
 * The galgas, the trench at the bridge and both fires are documented (`docs/historia/campanas/brena.md`); every plan is
 * inferred.
 */
export const BRENA_PHASE_PLAN: SitePhasePlan = {
  phases: ['comas', 'galgas', 'valle', 'chupaca', 'concepcion'],
  initial: 'comas',
};

/** The parapet faces the road below, to the south-east. */
const OVER_THE_ROAD = Math.PI / 4;
const EDGE = { x: BRENA_PLACES.galgas.x + 1.6, z: BRENA_PLACES.galgas.z + 1.6 } as const;

/** The heap over the narrow, drawn with the Cusco kit. */
export const BRENA_CUSCO_WORKS_LAYOUT: readonly ArchPlacement[] = [
  { asset: 'galgas_works', ...EDGE, rotY: OVER_THE_ROAD, scale: [0.8, 1, 0.8], until: 'galgas' },
  { asset: 'galgas', ...EDGE, rotY: OVER_THE_ROAD, scale: [0.8, 1, 0.8], since: 'galgas', until: 'valle' },
];

export function brenaWorksBlockers() {
  return layoutBlockers(BRENA_CUSCO_WORKS_LAYOUT, VILCABAMBA_WORKS_FOOTPRINTS);
}
