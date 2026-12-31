import { layoutBlockers, type ArchFootprint, type ArchPlacement } from './architectureKit';
import { COLONIAL_KIT_FOOTPRINTS } from './colonialCity';
import { INDEPENDENCE_KIT_FOOTPRINTS } from './independenceCity';
import { INDEPENDENCE_PLACES } from './independenceValley';
import type { SitePhasePlan } from './sitePhases';

/**
 * La Independencia (`m8_independencia`): what stands on the ground of the campaign of 1824.
 * - `rancas`: the review camp, with the army at drill.
 * - `sierra`: the army has marched; nobody is left at Rancas.
 * - `vivac`: La Serna's tents on the Condorcunca. Sucre's men lie in the open behind their line (the mission's markers).
 *
 * Stores hidden in worked-out mines and sheds put up along the road are Miller's; the village of Quinua behind the
 * patriots and the house on their left are documented (`docs/historia/campanas/independencia.md`). Every plan, and
 * how many houses, messes and tents, is inferred.
 */
export const INDEPENDENCE_WORKS_PHASES: SitePhasePlan = {
  phases: ['rancas', 'sierra', 'vivac'],
  initial: 'rancas',
};

type Place = { readonly x: number; readonly z: number };
const P = INDEPENDENCE_PLACES;
const ONE: [number, number, number] = [1, 1, 1];
const HALF_PI = Math.PI / 2;
const from = (p: Place, dx: number, dz: number) => ({ x: p.x + dx, z: p.z + dz });
const hut = (
  asset: 'casa_paja' | 'casas_paja',
  p: Place,
  dx: number,
  dz: number,
  rotY: number,
  scale: [number, number, number] = ONE,
): ArchPlacement => ({ asset, ...from(p, dx, dz), rotY, scale });
const tent = (p: Place, dx: number, dz: number, rotY: number, when: Partial<ArchPlacement> = {}): ArchPlacement => ({
  asset: 'tent',
  ...from(p, dx, dz),
  rotY,
  scale: ONE,
  ...when,
});

/** Where the riders load: in front of the mine's mouth and of the shed. */
export const INDEPENDENCE_SOCAVON_FRONT = from(P.socavon, 6, 0);
export const INDEPENDENCE_COBERTIZO_FRONT = from(P.cobertizo, 0, 8);
/** The church of Quinua, on the side of the road to Huamanga. */
export const QUINUA_CHURCH = from(P.quinua, -4, -13);
/** Where Sucre's men lay behind their line. */
export const QUINUA_BIVOUAC = from(P.quinua, 24, 6);
/** The messes of the patriot army, in the open: Miller's sheds held a few, and most of the men slept outside. */
export const RANCAS_MESSES = [-16, -5, 6, 17].flatMap((dx, i) => [
  from(P.rancas, dx, -15 - (i % 2) * 1.5),
  from(P.rancas, dx + 2, 16 + (i % 2) * 1.5),
]);
export const QUINUA_MESSES = [-12, -4, 4, 12].flatMap((dz, i) => [
  from(QUINUA_BIVOUAC, -2 + (i % 2) * 1.5, dz),
  from(QUINUA_BIVOUAC, 7 - (i % 2) * 1.5, dz + 3),
]);

/**
 * The village, the lone house, the smithy and the shed: adobe under straw (colonial kit). Miller saw "miserable
 * habitations" and walls of mud at Quinua and does not say what covered them; the straw is the game's.
 */
export const INDEPENDENCE_HOUSES_LAYOUT: readonly ArchPlacement[] = [
  hut('casa_paja', P.herreria, 0, -4, 0),
  hut('casa_paja', P.cobertizo, 0, 0, 0, [1.4, 1.1, 1]),
  hut('casa_paja', P.casa, 0, 0, 0.15),
  hut('casas_paja', P.quinua, -17, -7, HALF_PI),
  hut('casa_paja', P.quinua, -15, 5, HALF_PI - 0.12),
  hut('casa_paja', P.quinua, -12, 15, Math.PI - 0.35),
  hut('casa_paja', P.quinua, 10, -13, -0.08),
  hut('casa_paja', P.quinua, 19, -11, -0.3),
  hut('casa_paja', P.quinua, -1, 15.5, Math.PI + 0.06),
  hut('casas_paja', P.quinua, 11, 16, Math.PI - 0.1),
];

export const INDEPENDENCE_SITE_LAYOUT: readonly ArchPlacement[] = [
  { asset: 'camp_wall', ...from(P.cobertizo, 9, 2), rotY: HALF_PI, scale: [0.8, 1, 1] },
  { asset: 'chapel', ...QUINUA_CHURCH, rotY: 0, scale: [0.75, 0.9, 0.8] },
  // La Serna's and Canterac's tents, the night of the 8th.
  tent(P.cumbre, 1, -14, HALF_PI, { since: 'vivac' }),
  tent(P.cumbre, 3, 2, HALF_PI, { since: 'vivac' }),
  tent(P.cumbre, 1, 14, HALF_PI, { since: 'vivac' }),
];

/** The hidden stores and the ones under the shed (Cusco kit). */
export const INDEPENDENCE_STORES_LAYOUT: readonly ArchPlacement[] = [
  { asset: 'fardos', ...P.socavon, rotY: HALF_PI, scale: ONE },
  { asset: 'fardos', ...from(P.cobertizo, -9, 2), rotY: 0, scale: [0.8, 1, 0.8] },
];

const FARDOS_FOOTPRINT: ArchFootprint = { minX: -3.2, maxX: 3.2, minZ: -2.2, maxZ: 2.2 };

export function independenceWorksBlockers() {
  return [
    ...layoutBlockers(INDEPENDENCE_HOUSES_LAYOUT, COLONIAL_KIT_FOOTPRINTS),
    ...layoutBlockers(INDEPENDENCE_SITE_LAYOUT, INDEPENDENCE_KIT_FOOTPRINTS),
    ...layoutBlockers(INDEPENDENCE_STORES_LAYOUT, { fardos: FARDOS_FOOTPRINT }),
  ];
}

/** Presentation only (rigs, never units): the infantry at drill, and villagers who bring stores to the shed. */
export const INDEPENDENCE_CREWS = {
  porters: {
    route: [from(P.cobertizo, -44, 6), from(P.cobertizo, -22, 7), from(P.cobertizo, -9, 7)],
    stations: [
      { ...from(P.cobertizo, -11, 5.4), yaw: Math.PI },
      { ...from(P.cobertizo, -7, 5.4), yaw: Math.PI },
    ],
    phases: { rancas: 4 } as Record<string, number>,
  },
  drill: {
    route: [from(P.rancas, -9, -5), from(P.rancas, 9, -5), from(P.rancas, 9, 5), from(P.rancas, -9, 5)],
    stations: [] as { x: number; z: number; yaw: number }[],
    phases: { rancas: 8 } as Record<string, number>,
  },
} as const;
