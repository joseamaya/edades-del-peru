import { layoutBlockers, type ArchFootprint, type ArchPlacement } from './architectureKit';
import { MIRAFLORES_FAR_REDOUBTS, MIRAFLORES_REDOUBTS } from './mirafloresValley';
import { ditch, REPUBLIC_KIT_FOOTPRINTS, sackWall } from './republicCity';
import type { SitePhasePlan } from './sitePhases';

/**
 * Los reductos (`m_miraflores`): the line of 1881, drawn with the Republican kit. Five earth redoubts, open behind,
 * and the adobe garden walls between them, with a gap at Cáceres' post, one for the railway and one in Suárez's
 * stretch. Redoubt 2 was still unfinished when the battle came:
 * - `linea`: its front is missing.
 * - `reducto_obras`: not raised in December, the reservists close it during the truce (Act II).
 * - `reducto`: the line is closed.
 *
 * The redoubts, the walls and the unfinished works are documented (`docs/historia/campanas/miraflores.md`); the plan
 * of each redoubt, the gaps and finishing that front during the truce are the game's.
 */
export const MIRAFLORES_PHASE_PLAN: SitePhasePlan = {
  phases: ['linea', 'reducto_obras', 'reducto'],
  initial: 'linea',
};

type Place = { readonly x: number; readonly z: number };
const HALF_PI = Math.PI / 2;
const from = (p: Place, dx: number, dz: number) => ({ x: p.x + dx, z: p.z + dz });

/** How far the front parapet stands south of a redoubt's centre. */
export const MIRAFLORES_FRONT = 8;
/** The front of redoubt 2, and the ground inside it where the crew works. */
export const MIRAFLORES_REDOUBT_FRONT = from(MIRAFLORES_REDOUBTS[1], 0, MIRAFLORES_FRONT);
export const MIRAFLORES_REDOUBT_YARD = from(MIRAFLORES_REDOUBTS[1], 0, 2);

const front = (p: Place, when: Partial<ArchPlacement> = {}) => {
  const f = from(p, 0, MIRAFLORES_FRONT);
  return sackWall(f.x, f.z, 20, 0, when);
};
const frontDitch = (p: Place) => ditch(p.x, p.z + MIRAFLORES_FRONT, 20, 0);
const sides = (p: Place): ArchPlacement[] =>
  [-1, 1].flatMap((side) => {
    const s = from(p, side * 10.2, 1);
    return sackWall(s.x, s.z, 14, side * HALF_PI);
  });
/** A stretch of garden wall from `x0` to `x1`. */
const wall = (x0: number, x1: number, z = 172): ArchPlacement => ({
  asset: 'tapia',
  x: (x0 + x1) / 2,
  z,
  rotY: 0,
  scale: [(x1 - x0) / 10, 1, 1.2],
});

const [first, second, third] = MIRAFLORES_REDOUBTS;

export const MIRAFLORES_REPUBLIC_WORKS_LAYOUT: readonly ArchPlacement[] = [
  // The small fort by the cliff.
  ...sackWall(60, 176, 8.4, 0),
  ...[first, third, ...MIRAFLORES_FAR_REDOUBTS].flatMap((p) => [...front(p), ...sides(p)]),
  ...front(second, { since: 'reducto', grows: true }),
  // The ditches of the others are dug with the reserve in Act I (`MIRAFLORES_EARTHWORKS`).
  ...[second, ...MIRAFLORES_FAR_REDOUBTS].flatMap(frontDitch),
  ...sides(second),
  wall(89, 97),
  wall(97, 105),
  wall(113, 122),
  wall(122, 131),
  wall(169, 178),
  wall(178, 187),
  wall(223, 232, 170),
  wall(232, 241, 168),
  wall(241, 250, 166),
  wall(275, 284, 156),
  wall(284, 292, 154),
];

/**
 * The ditch and sandbags of Act I, in front of each stretch of the line, and where its crew stands. That there were
 * ditches and earth-filled sacks is documented; their course along the walls is the game's.
 */
export const MIRAFLORES_EARTHWORKS = {
  mar: [
    { a: { x: 66, z: 177.6 }, b: { x: 86, z: 177.6 } },
    { a: { x: 89, z: 173.6 }, b: { x: 105, z: 173.6 } },
    { a: { x: 113, z: 173.6 }, b: { x: 131, z: 173.6 } },
  ],
  vias: [
    { a: { x: 169, z: 173.6 }, b: { x: 187, z: 173.6 } },
    { a: { x: 200, z: 177.6 }, b: { x: 220, z: 177.6 } },
    { a: { x: 223, z: 171.6 }, b: { x: 232, z: 171.6 } },
  ],
  marYard: { x: 100, z: 178 },
  viasYard: { x: 186, z: 178 },
} as const;

/** The front of redoubt 2 going up (Cusco kit). */
export const MIRAFLORES_CUSCO_WORKS_LAYOUT: readonly ArchPlacement[] = [-5, 5].map((dx) => ({
  asset: 'pirca_works',
  ...from(MIRAFLORES_REDOUBT_FRONT, dx, 0),
  rotY: 0,
  scale: [0.86, 1, 1] as [number, number, number],
  since: 'reducto_obras',
  until: 'reducto',
}));

const WORKS_FOOTPRINT: ArchFootprint = { minX: -5, maxX: 5, minZ: -0.7, maxZ: 0.7 };

/** The line blocks in the phases it stands (the villages' own blockers come from `republicCity.ts`). */
export function mirafloresWorksBlockers() {
  return [
    ...layoutBlockers(MIRAFLORES_REPUBLIC_WORKS_LAYOUT, REPUBLIC_KIT_FOOTPRINTS),
    ...layoutBlockers(MIRAFLORES_CUSCO_WORKS_LAYOUT, { pirca_works: WORKS_FOOTPRINT }),
  ];
}

const station = (dx: number) => ({ ...from(MIRAFLORES_REDOUBT_FRONT, dx, -1.8), yaw: 0 });

/** The presentation-only crew (rigs, never units): reservists raising the front of their redoubt. */
export const MIRAFLORES_CREWS = {
  reducto: {
    route: [from(second, -4, -16), MIRAFLORES_REDOUBT_YARD],
    stations: [station(-7), station(-2.5), station(2.5), station(7)],
    phases: { reducto_obras: 8 } as Record<string, number>,
  },
} as const;
