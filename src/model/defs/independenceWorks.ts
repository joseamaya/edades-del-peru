import { layoutBlockers, type ArchFootprint, type ArchPlacement } from './architectureKit';
import { INDEPENDENCE_KIT_FOOTPRINTS } from './independenceCity';
import { INDEPENDENCE_PLACES } from './independenceValley';
import type { SitePhasePlan } from './sitePhases';

/**
 * La Independencia (`m8_independencia`): what stands on the ground of the campaign of 1824.
 * - `rancas`: the review camp, with the army at drill.
 * - `sierra`: the army has marched; nobody is left at Rancas.
 * - `vivac`: Sucre's tents behind the line at Quinua, and La Serna's on the Condorcunca.
 *
 * Stores hidden in worked-out mines and sheds put up along the road are Miller's; the village of Quinua behind the
 * patriots and the house on their left are documented (`docs/historia/campanas/independencia.md`). Every plan, and
 * how many houses and tents, is inferred.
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
const house = (p: Place, dx: number, dz: number, w: number, d: number, rotY: number): ArchPlacement => ({
  asset: 'community_house',
  ...from(p, dx, dz),
  rotY,
  scale: [w / 6, 1, d / 4],
});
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
/** The tents behind the patriot line. */
export const QUINUA_TENTS = from(P.quinua, 24, 6);

/** The smithy, the shed, the village and the lone house (Independence kit): flat, and roofed by `MissionMarkers`. */
const SHED = house(P.cobertizo, 0, 0, 9, 4.5, 0);
const FORGE = house(P.herreria, 0, -4, 7, 4.5, 0);
const LONE_HOUSE = house(P.casa, 0, 0, 7, 4.5, 0.15);
const VILLAGE: readonly ArchPlacement[] = [
  house(P.quinua, -15, -6, 7, 4.5, HALF_PI),
  house(P.quinua, -15, 6, 7, 4.5, HALF_PI),
  house(P.quinua, 10, -12, 7, 4.5, 0),
  house(P.quinua, -4, 14, 7.5, 4.5, Math.PI),
  house(P.quinua, 8, 14, 6.5, 4.5, Math.PI),
];

export const INDEPENDENCE_SITE_LAYOUT: readonly ArchPlacement[] = [
  // Rancas: tents along two sides of the ground where Bolívar reviewed the army.
  { asset: 'parade_ground', ...P.rancas, rotY: 0, scale: ONE, lift: 0.02 },
  ...[-8, 0, 8].flatMap((dx) => [
    tent(P.rancas, dx, -12, 0, { until: 'sierra' }),
    tent(P.rancas, dx, 13, Math.PI, { until: 'sierra' }),
  ]),
  FORGE,
  SHED,
  { asset: 'camp_wall', ...from(P.cobertizo, 9, 2), rotY: HALF_PI, scale: [0.8, 1, 1] },
  // Quinua.
  { asset: 'parade_ground', ...P.quinua, rotY: 0, scale: [0.8, 1, 0.9], lift: 0.02 },
  { asset: 'chapel', ...QUINUA_CHURCH, rotY: 0, scale: [0.75, 0.9, 0.8] },
  ...VILLAGE,
  LONE_HOUSE,
  // The two camps of the night of the 8th.
  tent(QUINUA_TENTS, 0, -10, -HALF_PI, { since: 'vivac' }),
  tent(QUINUA_TENTS, 0, 0, -HALF_PI, { since: 'vivac' }),
  tent(QUINUA_TENTS, 0, 10, -HALF_PI, { since: 'vivac' }),
  tent(P.cumbre, 1, -14, HALF_PI, { since: 'vivac' }),
  tent(P.cumbre, 3, 2, HALF_PI, { since: 'vivac' }),
  tent(P.cumbre, 1, 14, HALF_PI, { since: 'vivac' }),
];

/** The hidden stores and the ones under the shed (Cusco kit). */
export const INDEPENDENCE_STORES_LAYOUT: readonly ArchPlacement[] = [
  { asset: 'fardos', ...P.socavon, rotY: HALF_PI, scale: ONE },
  { asset: 'fardos', ...from(P.cobertizo, -9, 2), rotY: 0, scale: [0.8, 1, 0.8] },
];

const roof = (p: ArchPlacement) => ({ x: p.x, z: p.z, w: p.scale[0] * 6, d: p.scale[2] * 4, yaw: p.rotY });
export const INDEPENDENCE_ROOFS = {
  straw: [FORGE, SHED, LONE_HOUSE].map(roof),
  tile: VILLAGE.map(roof),
} as const;

const FARDOS_FOOTPRINT: ArchFootprint = { minX: -3.2, maxX: 3.2, minZ: -2.2, maxZ: 2.2 };

export function independenceWorksBlockers() {
  return [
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
