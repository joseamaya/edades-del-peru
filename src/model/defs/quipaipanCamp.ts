import { layoutBlockers, type ArchFootprint, type ArchPlacement } from './architectureKit';
import { CUSCO_CITY_LAYOUT, CUSCO_KIT_FOOTPRINTS } from './cuscoCity';
import type { SitePhasePlan } from './sitePhases';

/**
 * La Guerra Civil (`m6b_guerra_civil`): Cusco on its plaza (the shared `cuscoCity.ts` composition) plus the
 * works of Atahualpa's army, drawn by the Cusco kit and following the mission's acts:
 * - `camp`: the army's camp on the Quito road, its qollqas going up on a levelled terrace.
 * - `qollqas`: the storehouses stand, stocked for the march (Act I's work turn).
 * - `quiuipay_works`: after the capture the victors mark out their camp at Quiuipay, half a league from Cusco
 *   (Sarmiento, ch. LXV), and its walls go up.
 * - `quiuipay`: the walled camp stands, with the guard's hall and the house where Huáscar was kept.
 *
 * Sarmiento documents the camp, not its plan: the walled kancha is inferred. Storehouses in rows on the
 * royal roads are documented (LeVine, *Inka Storage Systems*); these are a representative row.
 * Positions are world metres on the 256 m map.
 */
export const QUIPAIPAN_PHASE_PLAN: SitePhasePlan = {
  phases: ['camp', 'qollqas', 'quiuipay_works', 'quiuipay'],
  initial: 'camp',
};

const ONE: [number, number, number] = [1, 1, 1];
const HALF_PI = Math.PI / 2;
/** Yaw that turns a kit piece (front +Z) to face west (-X), towards the camp. */
const FACE_WEST = -HALF_PI;
/** Yaw that turns a kit piece to face north (-Z), towards the Quito road. */
const FACE_NORTH = Math.PI;
const at = (anchor: { x: number; z: number }, dx: number, dz: number) => ({ x: anchor.x + dx, z: anchor.z + dz });

/** The qollqa terrace east of the army's camp; its row faces the camp. */
export const QUIPAIPAN_QOLLQAS = { x: 122, z: 78 } as const;
/** In front of the row, among the crew's heaps: where the maize is delivered and the crew works. */
export const QUIPAIPAN_QOLLQA_FRONT = { x: 113, z: 78 } as const;
/** The camp at Quiuipay, north-west of the city between the Quito road and Sacsayhuamán. */
export const QUIPAIPAN_QUIUIPAY = { x: 98, z: 146 } as const;
/** Outside the camp's gateway (its front faces north): the deliveries, the trace and the crew. */
export const QUIPAIPAN_QUIUIPAY_GATE = { x: 98, z: 132 } as const;

/** The army's works: the qollqa row and the camp at Quiuipay. */
export const QUIPAIPAN_WORKS_LAYOUT: readonly ArchPlacement[] = [
  { asset: 'qollqa_works', ...QUIPAIPAN_QOLLQAS, rotY: FACE_WEST, scale: ONE, until: 'qollqas' },
  { asset: 'qollqa_row', ...QUIPAIPAN_QOLLQAS, rotY: FACE_WEST, scale: ONE, since: 'qollqas' },
  {
    asset: 'quiuipay_works',
    phaseAssets: { quiuipay: 'quiuipay' },
    ...QUIPAIPAN_QUIUIPAY,
    rotY: FACE_NORTH,
    scale: ONE,
    since: 'quiuipay_works',
  },
];

/** The whole drawn site: Cusco round its plaza and the army's works. */
export const QUIPAIPAN_LAYOUT: readonly ArchPlacement[] = [...CUSCO_CITY_LAYOUT, ...QUIPAIPAN_WORKS_LAYOUT];

/** The qollqa terrace blocks (its heaps in front stay walkable); the camp blocks as one walled compound. */
const QOLLQA_FOOTPRINT: ArchFootprint = { minX: -11.8, maxX: 11.8, minZ: -2.8, maxZ: 2.85 };
const QUIUIPAY_FOOTPRINT: ArchFootprint = { minX: -13.07, maxX: 13.07, minZ: -10.07, maxZ: 10.07 };
export const QUIPAIPAN_KIT_FOOTPRINTS: Partial<Record<string, ArchFootprint>> = {
  ...CUSCO_KIT_FOOTPRINTS,
  qollqa_works: QOLLQA_FOOTPRINT,
  qollqa_row: QOLLQA_FOOTPRINT,
  quiuipay_works: QUIUIPAY_FOOTPRINT,
  quiuipay: QUIUIPAY_FOOTPRINT,
};

/** The army's works block in the phases they stand (the city's own blockers come from `cuscoCity.ts`). */
export function quipaipanWorksBlockers() {
  return layoutBlockers(QUIPAIPAN_WORKS_LAYOUT, QUIPAIPAN_KIT_FOOTPRINTS);
}

/**
 * The presentation-only crews (rigs, never units): the army's porters raising and then stocking the qollqas,
 * the masons raising the camp at Quiuipay, and the guard at the finished camp.
 */
export const QUIPAIPAN_CREWS = {
  porters: {
    route: [{ x: 96, z: 80 }, { x: 106, z: 82 }, at(QUIPAIPAN_QOLLQA_FRONT, 1, 3)],
    stations: [
      { x: 116.5, z: 70, yaw: HALF_PI },
      { x: 116.5, z: 76, yaw: HALF_PI },
      { x: 116.5, z: 86, yaw: HALF_PI },
    ],
    phases: { camp: 3, qollqas: 3 } as Record<string, number>,
  },
  masons: {
    route: [{ x: 108, z: 160 }, { x: 112, z: 136 }, at(QUIPAIPAN_QUIUIPAY_GATE, 4, 0)],
    stations: [
      { x: 88, z: 134.5, yaw: 0 },
      { x: 108, z: 134.5, yaw: 0 },
      { x: 112.5, z: 146, yaw: -HALF_PI },
      { x: 83.5, z: 150, yaw: HALF_PI },
    ],
    phases: { quiuipay_works: 8 } as Record<string, number>,
  },
  guard: {
    route: [at(QUIPAIPAN_QUIUIPAY_GATE, -6, -2), at(QUIPAIPAN_QUIUIPAY_GATE, 6, -2), { x: 116, z: 128 }],
    stations: [] as { x: number; z: number; yaw: number }[],
    phases: { quiuipay: 6 } as Record<string, number>,
  },
} as const;
