import { layoutBlockers, type ArchFootprint, type ArchPlacement } from './architectureKit';
import { INDEPENDENCE_KIT_FOOTPRINTS } from './independenceCity';
import { REPUBLIC_KIT_FOOTPRINTS } from './republicCity';
import type { SitePhasePlan } from './sitePhases';
import { REBELLION, TUPAC_COMBAPATA, TUPAC_SANGARARA } from './tupacValley';

/**
 * La Gran Rebelión (`m7_tupac_amaru`): the villages and works of the rebellion, on the mission's own 320 m map:
 * - `alzamiento`: Sangarará with its church, the obraje of Pomacanchi, the hamlets and Tungasuca's provisions.
 * - `sangarara`: the powder has gone off in the church and a stretch of its wall lies in the square (Act II).
 * - `muro_obras`: at Combapata the rebels raise a wall of adobe across the road (Act V).
 * - `muro`: the wall stands, crowned with thorns.
 *
 * The church, the powder and the fallen wall, the obraje, and the adobe wall with thorns at Combapata are documented
 * (`docs/historia/campanas/tupac_amaru.md`); the plan and size of each place are the game's. World metres.
 */
export const TUPAC_PHASE_PLAN: SitePhasePlan = {
  phases: ['alzamiento', 'sangarara', 'muro_obras', 'muro'],
  initial: 'alzamiento',
};

type Place = { readonly x: number; readonly z: number };
const ONE: [number, number, number] = [1, 1, 1];
const HALF_PI = Math.PI / 2;
const from = (p: Place, dx: number, dz: number) => ({ x: p.x + dx, z: p.z + dz });

/** The provisions ramada at Tungasuca; its loads face south. */
export const TUPAC_VIVERES = from(REBELLION.tungasuca, -24, 6);
/** In front of the ramada, where the food is handed over. */
export const TUPAC_VIVERES_FRONT = from(TUPAC_VIVERES, 0, 5);

/** Sangarará's church closes the north of its square, the door to the south. */
export const TUPAC_CHURCH = from(TUPAC_SANGARARA, 0, -13);
export const TUPAC_CHURCH_DOOR = from(TUPAC_CHURCH, 0, 8);
/** The three ways out of the village. */
export const TUPAC_EXITS = {
  noroeste: from(TUPAC_SANGARARA, -16, -22),
  nordeste: from(TUPAC_SANGARARA, 16, -22),
  sur: from(TUPAC_SANGARARA, 0, 29),
} as const;

const CHURCH_SCALE: [number, number, number] = [1.35, 1.35, 1.35];

const HOUSE: [number, number, number] = [1.15, 1.15, 1.15];
/** Four thatched houses round a small open ground. */
const hamlet = (p: Place): ArchPlacement[] => [
  { asset: 'community_house', ...from(p, -7, -4), rotY: 0.35, scale: HOUSE },
  { asset: 'community_house', ...from(p, 6, -6), rotY: -0.3, scale: HOUSE },
  { asset: 'community_house', ...from(p, 8, 5), rotY: -HALF_PI, scale: HOUSE },
  { asset: 'community_house', ...from(p, -8, 6), rotY: HALF_PI, scale: HOUSE },
];

/** The church and the thatched houses of the communities (Independence kit). */
export const TUPAC_INDEPENDENCE_LAYOUT: readonly ArchPlacement[] = [
  { asset: 'chapel', ...TUPAC_CHURCH, rotY: 0, scale: CHURCH_SCALE },
  { asset: 'community_house', ...from(TUPAC_SANGARARA, -30, -10), rotY: HALF_PI, scale: HOUSE },
  { asset: 'community_house', ...from(TUPAC_SANGARARA, 30, -8), rotY: -HALF_PI, scale: HOUSE },
  { asset: 'community_house', ...from(TUPAC_SANGARARA, -29, 14), rotY: HALF_PI, scale: HOUSE },
  { asset: 'community_house', ...from(TUPAC_SANGARARA, 29, 16), rotY: -HALF_PI, scale: HOUSE },
  ...hamlet(REBELLION.pomacanchi),
  ...hamlet(REBELLION.acomayo),
  ...hamlet(REBELLION.acos),
  { asset: 'community_house', ...from(REBELLION.tungasuca, 24, 2), rotY: -HALF_PI, scale: HOUSE },
  { asset: 'community_house', ...from(REBELLION.tungasuca, 22, 14), rotY: -HALF_PI, scale: HOUSE },
  { asset: 'hacienda', ...from(REBELLION.obraje, 7, 1), rotY: -HALF_PI, scale: ONE },
];

/** Sangarará's streets, the obraje's sheds and yard walls, and the stones of the fallen wall (Republican kit). */
export const TUPAC_REPUBLIC_LAYOUT: readonly ArchPlacement[] = [
  { asset: 'adobe_row', ...from(TUPAC_SANGARARA, -20, 2), rotY: HALF_PI, scale: ONE },
  { asset: 'adobe_row', ...from(TUPAC_SANGARARA, 20, 2), rotY: -HALF_PI, scale: ONE },
  { asset: 'adobe_house', ...from(TUPAC_SANGARARA, -10, 21), rotY: Math.PI, scale: ONE },
  { asset: 'adobe_house', ...from(TUPAC_SANGARARA, 10, 21), rotY: Math.PI, scale: ONE },
  { asset: 'corral_wall', ...from(TUPAC_SANGARARA, -18.5, 19), rotY: 0, scale: ONE },
  { asset: 'corral_wall', ...from(TUPAC_SANGARARA, 18.5, 19), rotY: 0, scale: ONE },
  { asset: 'outcrop', ...from(TUPAC_CHURCH, -7.5, 7.2), rotY: 0.4, scale: [1.1, 0.7, 1], since: 'sangarara' },
  { asset: 'outcrop', ...from(TUPAC_CHURCH, -10.6, 5.4), rotY: 1.9, scale: [0.9, 0.55, 0.8], since: 'sangarara' },
  { asset: 'outcrop', ...from(TUPAC_CHURCH, -11.4, 1.6), rotY: 2.7, scale: [0.8, 0.8, 0.9], since: 'sangarara' },
  { asset: 'adobe_row', ...from(REBELLION.obraje, 0, -10), rotY: 0, scale: ONE },
  ...[-13, 13].flatMap((dx) =>
    [-1.5, 8].map((dz): ArchPlacement => ({
      asset: 'corral_wall',
      ...from(REBELLION.obraje, dx, dz),
      rotY: HALF_PI,
      scale: ONE,
    })),
  ),
  ...[-8, 8].map((dx): ArchPlacement => ({
    asset: 'corral_wall',
    ...from(REBELLION.obraje, dx, 13),
    rotY: 0,
    scale: ONE,
  })),
];

/** The wall of Combapata, facing north up the road the king's columns come down, with a gap for the road. */
const WALL = [-20.5, -8.5, 8.5, 20.5].map((dx) => from(TUPAC_COMBAPATA, dx, 0));
/** Behind the gap, where the wall is raised from and held. */
export const TUPAC_COMBAPATA_REAR = from(TUPAC_COMBAPATA, 0, 6);
/** The two runs of the finished wall: adobe, which no kit draws, so `MissionMarkers` builds them over these lines. */
export const TUPAC_WALL_RUNS = [
  { a: from(TUPAC_COMBAPATA, -26, 0), b: from(TUPAC_COMBAPATA, -2.8, 0) },
  { a: from(TUPAC_COMBAPATA, 2.8, 0), b: from(TUPAC_COMBAPATA, 26, 0) },
] as const;

export const TUPAC_WALL_HEIGHT = 1.6;
export const TUPAC_WALL_THICKNESS = 0.9;

/** Tungasuca's provisions and the wall going up (Cusco kit). */
export const TUPAC_WORKS_LAYOUT: readonly ArchPlacement[] = [
  { asset: 'fardos', ...TUPAC_VIVERES, rotY: 0, scale: ONE },
  ...WALL.map((p): ArchPlacement => ({
    asset: 'pirca_works',
    ...p,
    rotY: Math.PI,
    scale: ONE,
    since: 'muro_obras',
    until: 'muro',
  })),
];

/** The ramada blocks under its roof (the loads in front stay walkable); a parapet blocks along its wall. */
const PIRCA_FOOTPRINT: ArchFootprint = { minX: -6, maxX: 6, minZ: -0.5, maxZ: 0.5 };
export const TUPAC_WORKS_FOOTPRINTS: Partial<Record<string, ArchFootprint>> = {
  fardos: { minX: -3.2, maxX: 3.2, minZ: -2.2, maxZ: 2.2 },
  pirca_works: PIRCA_FOOTPRINT,
};

/** Villages and works block in the phases they stand (the city's own blockers come from `colonialCity.ts`). */
export function tupacWorksBlockers() {
  return [
    ...layoutBlockers(TUPAC_INDEPENDENCE_LAYOUT, INDEPENDENCE_KIT_FOOTPRINTS),
    ...layoutBlockers(TUPAC_REPUBLIC_LAYOUT, REPUBLIC_KIT_FOOTPRINTS),
    ...layoutBlockers(TUPAC_WORKS_LAYOUT, TUPAC_WORKS_FOOTPRINTS),
    ...TUPAC_WALL_RUNS.map(({ a, b }) => ({
      x: (a.x + b.x) / 2,
      z: a.z,
      w: b.x - a.x,
      d: TUPAC_WALL_THICKNESS,
      since: 'muro',
    })),
  ];
}

const behind = (dx: number, back = 1.8) => ({ ...from(TUPAC_COMBAPATA, dx, back), yaw: Math.PI });

/**
 * The presentation-only crews (rigs, never units): the communities' porters bringing provisions to Tungasuca and the
 * diggers at the wall of Combapata.
 */
export const TUPAC_CREWS = {
  porters: {
    route: [from(TUPAC_VIVERES, -20, 18), from(TUPAC_VIVERES, -10, 12), from(TUPAC_VIVERES_FRONT, -3, -1)],
    stations: [
      { ...from(TUPAC_VIVERES, -2, 3.6), yaw: Math.PI },
      { ...from(TUPAC_VIVERES, 1, 3.6), yaw: Math.PI },
    ],
    phases: { alzamiento: 4, sangarara: 5, muro_obras: 2, muro: 2 } as Record<string, number>,
  },
  diggers: {
    route: [from(TUPAC_COMBAPATA, 4, 30), from(TUPAC_COMBAPATA, 2, 16), TUPAC_COMBAPATA_REAR],
    stations: [behind(-22), behind(-12), behind(12), behind(22)],
    phases: { muro_obras: 8 } as Record<string, number>,
  },
} as const;
