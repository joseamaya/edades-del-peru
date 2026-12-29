import { layoutBlockers, type ArchPlacement } from './architectureKit';
import { ARICA_PLACES } from './aricaPlaza';
import { REPUBLIC_KIT_FOOTPRINTS } from './republicCity';
import type { SitePhasePlan } from './sitePhases';

/**
 * La Defensa de Arica (`m9_guerra_pacifico`): the works of the plaza, drawn with the Republican kit.
 * - `plaza`: everything stands.
 * - `brechas`: the attackers have cut the sandbags of both eastern forts.
 * - `ciudadela`: its powder has gone up and taken the rear wall with it.
 * - `norte`: the gunners have blown the three batteries of the beach.
 *
 * The two square forts of sandbags, the half moon of Cerro Gordo, the entrenchments of the Morro and the three low
 * batteries are documented (`docs/historia/campanas/guerra_del_pacifico.md`); the length of each wall, its gate and
 * the place of every trench are inferred.
 */
export const ARICA_PHASE_PLAN: SitePhasePlan = {
  phases: ['plaza', 'brechas', 'ciudadela', 'norte'],
  initial: 'plaza',
};

type Place = { readonly x: number; readonly z: number };
const P = ARICA_PLACES;
const EAST = Math.PI / 2;

/** Half the side of the two square forts. */
export const ARICA_FORT_HALF = 8.5;

/** A wall of sandbags of `length` metres; its front looks along `yaw` (0 is south, a quarter turn is east). */
const wall = (x: number, z: number, length: number, yaw: number, when: Partial<ArchPlacement> = {}): ArchPlacement => ({
  asset: 'parapet',
  x,
  z,
  rotY: yaw,
  scale: [length / 20, 1.15, 1.1],
  ...when,
});

/** Square, closed but for its gate on the side of the Morro; the middle of the front is where it is broken into. */
const fort = (p: Place, rear: Partial<ArchPlacement> = {}): ArchPlacement[] => {
  const h = ARICA_FORT_HALF;
  return [
    wall(p.x, p.z - h, 2 * h, Math.PI),
    wall(p.x, p.z + h, 2 * h, 0),
    wall(p.x + h, p.z - 5.7, 5.7, EAST),
    wall(p.x + h, p.z, 5.7, EAST, { until: 'brechas' }),
    wall(p.x + h, p.z + 5.7, 5.7, EAST),
    wall(p.x - h, p.z - 5.8, 5.4, -EAST, rear),
    wall(p.x - h, p.z + 5.8, 5.4, -EAST, rear),
  ];
};

/** A gun platform that looks out over the bay. */
const seaBattery = (p: Place, when: Partial<ArchPlacement> = {}): ArchPlacement => ({
  asset: 'battery',
  ...p,
  rotY: -EAST,
  scale: [1, 1, 1],
  ...when,
});

export const ARICA_NORTH_BATTERIES = [P.sanJose, P.dosDeMayo, P.santaRosa] as const;
/** The guns of the Morro over the sea, and the mast of its flag on the side of the town. */
export const ARICA_MORRO_GUNS = { x: 56, z: 222 } as const;
export const ARICA_MORRO_MAST = { x: 62, z: 206 } as const;
/** The last line across the headland. */
export const ARICA_LAST_LINE = { x: 96, z: 226 } as const;

export const ARICA_WORKS_LAYOUT: readonly ArchPlacement[] = [
  ...fort(P.ciudadela, { until: 'ciudadela' }),
  ...fort(P.este),
  // Two short trenches between the fuerte Este and Cerro Gordo.
  wall(188, 224, 8, EAST),
  wall(174, 233, 8, EAST),
  // Cerro Gordo, a half moon open to the Morro.
  wall(P.cerroGordo.x + 10, P.cerroGordo.z, 12, EAST),
  wall(P.cerroGordo.x + 5.5, P.cerroGordo.z - 9.5, 9, EAST + 0.8),
  wall(P.cerroGordo.x + 5.5, P.cerroGordo.z + 9.5, 9, EAST - 0.8),
  // The last line, with the way up from the town at its northern end.
  wall(ARICA_LAST_LINE.x, ARICA_LAST_LINE.z - 6, 9, EAST),
  wall(ARICA_LAST_LINE.x, ARICA_LAST_LINE.z + 6, 9, EAST),
  wall(ARICA_LAST_LINE.x - 6, ARICA_LAST_LINE.z + 15, 9, EAST - 0.8),
  seaBattery(ARICA_MORRO_GUNS),
  ...ARICA_NORTH_BATTERIES.map((p) => seaBattery(p, { until: 'norte' })),
  // The garrison's barracks and its magazine.
  { asset: 'adobe_house', x: 68, z: 240, rotY: 0, scale: [1.1, 0.8, 0.8] },
  { asset: 'magazine', x: 80, z: 236, rotY: 0, scale: [0.6, 0.6, 0.6] },
];

export function aricaWorksBlockers() {
  return layoutBlockers(ARICA_WORKS_LAYOUT, REPUBLIC_KIT_FOOTPRINTS);
}
