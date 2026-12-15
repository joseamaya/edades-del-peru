import { layoutBlockers, type ArchFootprint, type ArchPlacement } from './architectureKit';
import { CUSCO_CITY_LAYOUT, CUSCO_KIT_FOOTPRINTS } from './cuscoCity';
import type { SitePhasePlan } from './sitePhases';

/**
 * Cusco en llamas (`m_cusco_1536`): Cusco on its plaza (the shared `cuscoCity.ts` composition) plus the works of
 * Manco's army, drawn by the Cusco kit and following the mission's acts:
 * - `alzamiento`: the army gathers west of the city; its qollqas go up on a levelled terrace by the camp.
 * - `qollqas`: the storehouses stand, stocked for the siege (Act I's work turn).
 * - `pircas_obras`: before closing on the plaza the besiegers dig pits and raise barricades against the horses
 *   on the approach from the campiña (Act III).
 * - `pircas`: the barricades stand either side of the road, the pits dug in front of them.
 *
 * The qollqas are the same representative row as La Guerra Civil's (LeVine, *Inka Storage Systems*). The pits,
 * the flooded fields and the barricades against the cavalry are documented in general (Hemming, *The Conquest
 * of the Incas*, ch. 10); their plan and place here are inferred. Positions are world metres on the 320 m map.
 */
export const CUSCO_1536_PHASE_PLAN: SitePhasePlan = {
  phases: ['alzamiento', 'qollqas', 'pircas_obras', 'pircas'],
  initial: 'alzamiento',
};

const ONE: [number, number, number] = [1, 1, 1];
const HALF_PI = Math.PI / 2;
/** Yaw that turns a kit piece (front +Z) to face west (-X), towards the camp. */
const FACE_WEST = -HALF_PI;
/** Yaw that turns a barricade's front (+Z, the pits) east, towards the city. */
const FACE_CITY = HALF_PI;

/** The qollqa terrace beside Manco's camp in the campiña; its row faces the camp. */
export const CUSCO_1536_QOLLQAS = { x: 84, z: 192 } as const;
/** In front of the row, among the crew's heaps: where the maize is stored and the crew works. */
export const CUSCO_1536_QOLLQA_FRONT = { x: 74, z: 192 } as const;

/**
 * The barricade line west of the city, across the campiña road: two 12 m walls either side of a 6 m gate.
 * The pits are dug in front (east), facing the city; the road stays open through the gate. The line is
 * axis-aligned so its blockers are the walls themselves, not the box round a diagonal.
 */
/** The gate in the barricade line, on the road. */
export const CUSCO_1536_PIRCA_GATE = { x: 112, z: 188 } as const;
/** Behind the line on the camp side: where the stone is stacked and the crew works. */
export const CUSCO_1536_PIRCA_REAR = { x: CUSCO_1536_PIRCA_GATE.x - 6, z: CUSCO_1536_PIRCA_GATE.z } as const;
/** Each 12 m stretch stands 9 m north and south of the gate. */
const along = (offset: number) => ({ x: CUSCO_1536_PIRCA_GATE.x, z: CUSCO_1536_PIRCA_GATE.z + offset });
export const CUSCO_1536_PIRCAS = [along(-9), along(9)] as const;

/** The army's works: the qollqa row by the camp and the barricades on the approach. */
export const CUSCO_1536_WORKS_LAYOUT: readonly ArchPlacement[] = [
  { asset: 'qollqa_works', ...CUSCO_1536_QOLLQAS, rotY: FACE_WEST, scale: ONE, until: 'qollqas' },
  { asset: 'qollqa_row', ...CUSCO_1536_QOLLQAS, rotY: FACE_WEST, scale: ONE, since: 'qollqas' },
  // The crews' heaps and bundles: the maize coming in, the fieldstone stacked behind the line.
  { asset: 'fardos_works', ...CUSCO_1536_QOLLQA_FRONT, rotY: HALF_PI, scale: ONE, until: 'qollqas' },
  { asset: 'fardos', ...CUSCO_1536_QOLLQA_FRONT, rotY: HALF_PI, scale: ONE, since: 'qollqas' },
  { asset: 'stone_yard', ...CUSCO_1536_PIRCA_REAR, rotY: 0, scale: ONE, since: 'pircas_obras' },
  ...CUSCO_1536_PIRCAS.map((p): ArchPlacement => ({
    asset: 'pirca_works',
    phaseAssets: { pircas: 'pirca' },
    ...p,
    rotY: FACE_CITY,
    scale: ONE,
    since: 'pircas_obras',
  })),
];

/** The whole drawn site: Cusco round its plaza and the army's works. */
export const CUSCO_1536_LAYOUT: readonly ArchPlacement[] = [...CUSCO_CITY_LAYOUT, ...CUSCO_1536_WORKS_LAYOUT];

/** The qollqa terrace blocks (its heaps in front stay walkable); a barricade blocks along its wall, not its pits. */
const QOLLQA_FOOTPRINT: ArchFootprint = { minX: -11.8, maxX: 11.8, minZ: -2.8, maxZ: 2.85 };
const PIRCA_FOOTPRINT: ArchFootprint = { minX: -6, maxX: 6, minZ: -0.5, maxZ: 0.5 };
export const CUSCO_1536_KIT_FOOTPRINTS: Partial<Record<string, ArchFootprint>> = {
  ...CUSCO_KIT_FOOTPRINTS,
  qollqa_works: QOLLQA_FOOTPRINT,
  qollqa_row: QOLLQA_FOOTPRINT,
  pirca_works: PIRCA_FOOTPRINT,
  pirca: PIRCA_FOOTPRINT,
};

/** The army's works block in the phases they stand (the city's own blockers come from `cuscoCity.ts`). */
export function cusco1536WorksBlockers() {
  return layoutBlockers(CUSCO_1536_WORKS_LAYOUT, CUSCO_1536_KIT_FOOTPRINTS);
}

const behind = (offset: number, back: number, yaw = FACE_CITY) => {
  const p = along(offset);
  return { x: p.x - back, z: p.z, yaw };
};

/**
 * The presentation-only crews (rigs, never units): the porters raising and then stocking the qollqas, the
 * diggers at the pits and the barricades, and the watch behind the finished line.
 */
export const CUSCO_1536_CREWS = {
  porters: {
    route: [
      { x: 70, z: 182 },
      { x: 72, z: 188 },
      { x: CUSCO_1536_QOLLQA_FRONT.x + 1, z: CUSCO_1536_QOLLQA_FRONT.z + 3 },
    ],
    stations: [
      { x: 80, z: 186, yaw: HALF_PI },
      { x: 80, z: 192, yaw: HALF_PI },
      { x: 80, z: 198, yaw: HALF_PI },
    ],
    phases: { alzamiento: 3, qollqas: 3 } as Record<string, number>,
  },
  diggers: {
    route: [
      { x: 94, z: 190 },
      { x: 102, z: 192 },
      { x: CUSCO_1536_PIRCA_REAR.x, z: CUSCO_1536_PIRCA_REAR.z },
    ],
    stations: [behind(13, 1.6), behind(6, 1.6), behind(-6, 1.6), behind(-13, 1.6)],
    phases: { pircas_obras: 8 } as Record<string, number>,
  },
  watch: {
    route: [behind(14, 3), behind(-14, 3), { x: CUSCO_1536_PIRCA_REAR.x, z: CUSCO_1536_PIRCA_REAR.z }].map(
      ({ x, z }) => ({ x, z }),
    ),
    stations: [] as { x: number; z: number; yaw: number }[],
    phases: { pircas: 5 } as Record<string, number>,
  },
} as const;
