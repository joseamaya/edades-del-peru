import { layoutBlockers, type ArchFootprint, type ArchPlacement } from './architectureKit';
import { INDEPENDENCE_KIT_FOOTPRINTS } from './independenceCity';
import { REAL_FELIPE_CITY_ANCHOR, REPUBLIC_KIT_FOOTPRINTS } from './republicCity';
import type { SitePhasePlan } from './sitePhases';

/**
 * El último bastión (`m_real_felipe`): the Real Felipe and the Santa Rosa drawn by the Republican kit
 * (`republicCity.ts`) plus Salom's siege works, following the mission's acts:
 * - `cerco`: south-east of the fortress, by Bellavista, the first battery is being dug (Acts I and II).
 * - `bateria_a`: it stands, its guns turned on the fortress, and the first leg of the covered way is being dug.
 * - `zapa_1`, `zapa_2`, `zapa_3`: the three legs of the covered way; the advanced battery goes up beside the second
 *   and stands from `zapa_2` (Act III).
 * - `parlamento`: the awning at the head of the sap where the capitulation was talked over (Act V).
 *
 * The four batteries (Bolívar, Valero, Puller, Libertad), the covered ditches dug towards the Callao and the awning
 * are documented (`docs/historia/campanas/real_felipe.md`); the place and plan of what is drawn here are inferred.
 * Positions are world metres on the 256 m map; the Cusco kit draws the works going up, the Republican kit the gun
 * platforms and the Independence kit the earthworks and the tents.
 */
export const REAL_FELIPE_PHASE_PLAN: SitePhasePlan = {
  phases: ['cerco', 'bateria_a', 'zapa_1', 'zapa_2', 'zapa_3', 'parlamento'],
  initial: 'cerco',
};

const ONE: [number, number, number] = [1, 1, 1];
const FORT = REAL_FELIPE_CITY_ANCHOR;

/** The Bellavista battery (Act II, the «Bolívar»), south-east of the fortress on the road from the camp. */
export const REAL_FELIPE_BATTERY_A = { x: 212.5, z: 153.6 } as const;
/** The advanced battery (Act III, the «Puller»), closer to the fortress. */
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

/** The corners of the covered way, from the Bellavista battery to the head of the sap. */
const SAP_CORNERS = [
  { x: 194, z: 161 },
  { x: 177, z: 154 },
  { x: 190, z: 144 },
  { x: 178, z: 134 },
] as const;

export interface SapLeg {
  a: { x: number; z: number };
  b: { x: number; z: number };
  /** Where its crew digs. */
  mid: { x: number; z: number };
}

/** The three legs, zigzag so that no gun of the fortress looks along them. */
export const REAL_FELIPE_SAP: readonly SapLeg[] = [0, 1, 2].map((i) => {
  const a = SAP_CORNERS[i]!;
  const b = SAP_CORNERS[i + 1]!;
  return { a, b, mid: { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 } };
});
/** The head of the sap, some 16 m from the walls: the awning of the capitulation stands here. */
export const REAL_FELIPE_SAP_HEAD = { x: 174, z: 137 } as const;
/** The hillock the Caracas held beside the Santa Rosa. */
export const REAL_FELIPE_HUACA = { x: 160, z: 141 } as const;
/** Where the fuses of the Santa Rosa's mines run out from the Real Felipe. */
export const REAL_FELIPE_FUSES = { x: 156, z: 118 } as const;
/** The beach where the squadron's boats land. */
export const REAL_FELIPE_LANDING = { x: 122, z: 123 } as const;

/** The parapet of one leg on the side of the fortress: `pieces` of a kit asset set along it. */
const sapParapet = (i: number, asset: string, model: number, phases: { since?: string; until?: string }) => {
  const { a, b, mid } = REAL_FELIPE_SAP[i]!;
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  const [tx, tz] = [(b.x - a.x) / length, (b.z - a.z) / length];
  // The normal that looks at the fortress.
  const side = Math.sign((FORT.x - mid.x) * -tz + (FORT.z - mid.z) * tx) || 1;
  const [nx, nz] = [-tz * side, tx * side];
  const run = length - 5;
  return [-1, 1].map((k): ArchPlacement => ({
    asset,
    x: mid.x + (tx * k * run) / 4 + nx * 2.1,
    z: mid.z + (tz * k * run) / 4 + nz * 2.1,
    rotY: Math.atan2(nx, nz),
    scale: [run / 2 / model, 1, 1],
    ...phases,
  }));
};

/** The batteries and the covered way going up, drawn with the Cusco kit's works. */
export const REAL_FELIPE_CUSCO_WORKS_LAYOUT: readonly ArchPlacement[] = [
  ...works(A, 'bateria_a'),
  ...works(B, 'zapa_2', 'zapa_1'),
  ...sapParapet(0, 'pirca_works', 10, { since: 'bateria_a', until: 'zapa_1' }),
  ...sapParapet(1, 'pirca_works', 10, { since: 'zapa_1', until: 'zapa_2' }),
  ...sapParapet(2, 'pirca_works', 10, { since: 'zapa_2', until: 'zapa_3' }),
];

/** The gun platforms (Republican kit). */
export const REAL_FELIPE_REPUBLIC_WORKS_LAYOUT: readonly ArchPlacement[] = [
  { asset: 'battery', ...A.at, rotY: A.yaw, scale: ONE, lift: 0.08, since: 'bateria_a' },
  { asset: 'battery', ...B.at, rotY: B.yaw, scale: ONE, lift: 0.08, since: 'zapa_2' },
];

/** The earthworks either side of each platform, the parapet of the covered way and the awning (Independence kit). */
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
    since: 'zapa_2',
  })),
  ...[0, 1, 2].flatMap((i) => sapParapet(i, 'earthwork', 10, { since: `zapa_${i + 1}` })),
  { asset: 'tent', ...REAL_FELIPE_SAP_HEAD, rotY: Math.PI, scale: [1.3, 1.2, 1.3], since: 'parlamento' },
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
    phases: { zapa_1: 8 } as Record<string, number>,
  },
  watch: {
    route: [strip(behind(A, 14, 4)), strip(behind(A, -14, 4)), strip(behind(B, -14, 4)), strip(behind(B, 14, 4))],
    stations: [] as { x: number; z: number; yaw: number }[],
    phases: { bateria_a: 3, zapa_1: 3, zapa_2: 5, zapa_3: 6, parlamento: 6 } as Record<string, number>,
  },
} as const;
