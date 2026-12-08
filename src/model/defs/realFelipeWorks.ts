import { layoutBlockers, type ArchFootprint, type ArchPlacement } from './architectureKit';
import { INDEPENDENCE_KIT_FOOTPRINTS } from './independenceCity';
import { REAL_FELIPE_CITY_ANCHOR, REPUBLIC_KIT_FOOTPRINTS } from './republicCity';
import type { SitePhasePlan } from './sitePhases';

/**
 * El último bastión (`m_real_felipe`): the Real Felipe drawn by the Republican kit (`republicCity.ts`) plus
 * Salom's siege batteries, following the mission's acts:
 * - `cerco`: south-east of the fortress, by Bellavista, the first battery is being dug (Act I).
 * - `bateria_a`: the Bellavista battery stands, its guns turned on the fortress (Act I's work turn).
 * - `bateria_b_obras`: closer in, the advanced battery is being dug under Rodil's sorties (Act III).
 * - `bateria_b`: the advanced battery stands (Act III's work turn).
 *
 * Salom besieged the Real Felipe by land from Bellavista from 1824 to January 1826, and the siege lines and
 * batteries closed on the fortress (`docs/historia/campanas/real_felipe.md`); the place and plan of these two
 * batteries are inferred. Positions are world metres on the 256 m map; the Cusco kit draws the works going
 * up, the Republican kit the gun platforms and the Independence kit the earthworks either side.
 */
export const REAL_FELIPE_PHASE_PLAN: SitePhasePlan = {
  phases: ['cerco', 'bateria_a', 'bateria_b_obras', 'bateria_b'],
  initial: 'cerco',
};

const ONE: [number, number, number] = [1, 1, 1];
const FORT = REAL_FELIPE_CITY_ANCHOR;

/** The Bellavista battery (Act I), south-east of the fortress on the road from the camp. */
export const REAL_FELIPE_BATTERY_A = { x: 212.5, z: 153.6 } as const;
/** The advanced battery (Act III), closer to the fortress. */
export const REAL_FELIPE_BATTERY_B = { x: 204.8, z: 128 } as const;

interface Battery {
  at: { x: number; z: number };
  /** Yaw that turns a kit piece's front (+Z) towards the fortress. */
  yaw: number;
  /** World offset `lateral` metres along the battery's line and `depth` metres towards the fortress. */
  place: (lateral: number, depth: number) => { x: number; z: number };
}

function battery(at: { x: number; z: number }): Battery {
  const yaw = Math.atan2(FORT.x - at.x, FORT.z - at.z);
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  // The renderer's yaw: local +X runs along (cos, -sin), local +Z (the front) along (sin, cos).
  const place = (lateral: number, depth: number) => ({
    x: at.x + lateral * cos + depth * sin,
    z: at.z - lateral * sin + depth * cos,
  });
  return { at, yaw, place };
}

const A = battery(REAL_FELIPE_BATTERY_A);
const B = battery(REAL_FELIPE_BATTERY_B);
const WING = 11.5;

/** Behind each battery, away from the fortress: the stone is delivered here and the crew works. */
export const REAL_FELIPE_BATTERY_A_REAR = A.place(0, -7);
export const REAL_FELIPE_BATTERY_B_REAR = B.place(0, -7);

/** The works of one battery, standing until `until` (and from `since`, when it is not the opening). */
const works = (b: Battery, until: string, since?: string): ArchPlacement[] =>
  [0, -WING, WING].map((lateral) => ({
    asset: 'pirca_works',
    ...b.place(lateral, 0),
    rotY: b.yaw,
    scale: [0.9, 1, 1] as [number, number, number],
    ...(since ? { since } : {}),
    until,
  }));

/** The batteries going up, drawn with the Cusco kit's works. */
export const REAL_FELIPE_CUSCO_WORKS_LAYOUT: readonly ArchPlacement[] = [
  ...works(A, 'bateria_a'),
  ...works(B, 'bateria_b', 'bateria_b_obras'),
];

/** The gun platforms (Republican kit). */
export const REAL_FELIPE_REPUBLIC_WORKS_LAYOUT: readonly ArchPlacement[] = [
  { asset: 'battery', ...A.at, rotY: A.yaw, scale: ONE, lift: 0.08, since: 'bateria_a' },
  { asset: 'battery', ...B.at, rotY: B.yaw, scale: ONE, lift: 0.08, since: 'bateria_b' },
];

/** The earthworks either side of each platform (Independence kit). */
export const REAL_FELIPE_INDEPENDENCE_WORKS_LAYOUT: readonly ArchPlacement[] = [
  ...[-WING, WING].map((lateral) => ({
    asset: 'earthwork',
    ...A.place(lateral, 0),
    rotY: A.yaw,
    scale: ONE,
    since: 'bateria_a',
  })),
  ...[-WING, WING].map((lateral) => ({
    asset: 'earthwork',
    ...B.place(lateral, 0),
    rotY: B.yaw,
    scale: ONE,
    since: 'bateria_b',
  })),
];

const WORKS_FOOTPRINT: ArchFootprint = { minX: -5, maxX: 5, minZ: -0.7, maxZ: 0.7 };

/** The siege works block in the phases they stand (the fortress's own come from `republicCity.ts`). */
export function realFelipeWorksBlockers() {
  return [
    ...layoutBlockers(REAL_FELIPE_CUSCO_WORKS_LAYOUT, { pirca_works: WORKS_FOOTPRINT }),
    ...layoutBlockers(REAL_FELIPE_REPUBLIC_WORKS_LAYOUT, REPUBLIC_KIT_FOOTPRINTS),
    ...layoutBlockers(REAL_FELIPE_INDEPENDENCE_WORKS_LAYOUT, INDEPENDENCE_KIT_FOOTPRINTS),
  ];
}

const behind = (b: Battery, lateral: number, back: number) => ({ ...b.place(lateral, -back), yaw: b.yaw });
const strip = ({ x, z }: { x: number; z: number }) => ({ x, z });

/**
 * The presentation-only crews (rigs, never units): Salom's soldiers digging each battery and the gunners'
 * watch behind the finished works.
 */
export const REAL_FELIPE_CREWS = {
  diggersA: {
    route: [{ x: 222, z: 176 }, { x: 218, z: 166 }, strip(REAL_FELIPE_BATTERY_A_REAR)],
    stations: [behind(A, 12, 1.8), behind(A, 4, 1.8), behind(A, -4, 1.8), behind(A, -12, 1.8)],
    phases: { cerco: 8 } as Record<string, number>,
  },
  diggersB: {
    route: [{ x: 218, z: 160 }, { x: 212, z: 146 }, strip(REAL_FELIPE_BATTERY_B_REAR)],
    stations: [behind(B, 12, 1.8), behind(B, 4, 1.8), behind(B, -4, 1.8), behind(B, -12, 1.8)],
    phases: { bateria_b_obras: 8 } as Record<string, number>,
  },
  watch: {
    route: [strip(behind(A, 14, 4)), strip(behind(A, -14, 4)), strip(behind(B, -14, 4)), strip(behind(B, 14, 4))],
    stations: [] as { x: number; z: number; yaw: number }[],
    phases: { bateria_a: 3, bateria_b_obras: 3, bateria_b: 6 } as Record<string, number>,
  },
} as const;
