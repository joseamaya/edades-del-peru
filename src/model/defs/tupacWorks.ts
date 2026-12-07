import { layoutBlockers, type ArchFootprint, type ArchPlacement } from './architectureKit';
import type { SitePhasePlan } from './sitePhases';

/**
 * La Gran Rebelión (`m7_tupac_amaru`): colonial Cusco (the colonial kit, `colonialCity.ts`) plus the works of the
 * rebellion, drawn with Cusco kit pieces and following the mission's acts:
 * - `alzamiento`: at Tungasuca, Micaela Bastidas gathers the provisions of the rebellion under a ramada.
 * - `acopio`: the provisions are made up in loads for the march (Act I's work turn).
 * - `cerco_obras`: on the slopes above Cusco the rebels raise stone parapets with ditches in front (Act III).
 * - `cerco`: the parapets stand either side of the road into the city.
 *
 * Micaela Bastidas's provisioning of the rebellion is documented in her letters and the trial records (Stavig;
 * Walker, *The Tupac Amaru Rebellion*). The rebels' camp on the heights above Cusco is documented; the plan and
 * the form of its parapets are inferred. Positions are world metres on the 256 m map.
 */
export const TUPAC_PHASE_PLAN: SitePhasePlan = {
  phases: ['alzamiento', 'acopio', 'cerco_obras', 'cerco'],
  initial: 'alzamiento',
};

const ONE: [number, number, number] = [1, 1, 1];
const HALF_PI = Math.PI / 2;
/** Yaw that turns a kit piece's front (+Z) west (-X), towards the city. */
const FACE_WEST = -HALF_PI;

/** The provisions ramada at Tungasuca, on the flat beside the cacicazgo; its loads face the camp road. */
export const TUPAC_VIVERES = { x: 194, z: 190 } as const;
/** In front of the ramada, where the loads are lined up: the food is delivered here and the crew works. */
export const TUPAC_VIVERES_FRONT = { x: TUPAC_VIVERES.x, z: TUPAC_VIVERES.z + 5 } as const;

/**
 * The siege line on the eastern edge of the city's terrace, where the ground falls to the rebel side: a
 * north-south line facing the city (west), leaving a 5 m gate where the sorties come out. Axis-aligned so
 * its blockers are the walls themselves.
 */
export const TUPAC_TRINCHERA_GATE = { x: 131, z: 126 } as const;
/** Behind the line on the rebel side, at the top of the slope: where the stone is delivered and the crew works. */
export const TUPAC_TRINCHERA_REAR = { x: TUPAC_TRINCHERA_GATE.x + 5, z: TUPAC_TRINCHERA_GATE.z } as const;
const along = (offset: number) => ({ x: TUPAC_TRINCHERA_GATE.x, z: TUPAC_TRINCHERA_GATE.z + offset });
export const TUPAC_TRINCHERAS = [along(-8.5), along(8.5)] as const;

/** The rebellion's works: the provisions at Tungasuca and the parapets above Cusco. */
export const TUPAC_WORKS_LAYOUT: readonly ArchPlacement[] = [
  { asset: 'fardos_works', ...TUPAC_VIVERES, rotY: 0, scale: ONE, until: 'acopio' },
  { asset: 'fardos', ...TUPAC_VIVERES, rotY: 0, scale: ONE, since: 'acopio' },
  ...TUPAC_TRINCHERAS.map((p): ArchPlacement => ({
    asset: 'pirca_works',
    phaseAssets: { cerco: 'pirca' },
    ...p,
    rotY: FACE_WEST,
    scale: ONE,
    since: 'cerco_obras',
  })),
];

/** The ramada blocks under its roof (the loads in front stay walkable); a parapet blocks along its wall. */
const FARDOS_FOOTPRINT: ArchFootprint = { minX: -3.2, maxX: 3.2, minZ: -2.2, maxZ: 2.2 };
const PIRCA_FOOTPRINT: ArchFootprint = { minX: -6, maxX: 6, minZ: -0.5, maxZ: 0.5 };
export const TUPAC_WORKS_FOOTPRINTS: Partial<Record<string, ArchFootprint>> = {
  fardos_works: FARDOS_FOOTPRINT,
  fardos: FARDOS_FOOTPRINT,
  pirca_works: PIRCA_FOOTPRINT,
  pirca: PIRCA_FOOTPRINT,
};

/** The rebellion's works block in the phases they stand (the city's own blockers come from `colonialCity.ts`). */
export function tupacWorksBlockers() {
  return layoutBlockers(TUPAC_WORKS_LAYOUT, TUPAC_WORKS_FOOTPRINTS);
}

const behind = (offset: number, back: number) => {
  const p = along(offset);
  return { x: p.x + back, z: p.z, yaw: FACE_WEST };
};

/**
 * The presentation-only crews (rigs, never units): the community porters bringing the provisions to Tungasuca,
 * the diggers at the parapets and the watch behind the finished line.
 */
export const TUPAC_CREWS = {
  porters: {
    route: [
      { x: 176, z: 172 },
      { x: 184, z: 182 },
      { x: TUPAC_VIVERES_FRONT.x - 3, z: TUPAC_VIVERES_FRONT.z - 1 },
    ],
    stations: [
      { x: TUPAC_VIVERES.x - 2, z: TUPAC_VIVERES.z + 3.6, yaw: Math.PI },
      { x: TUPAC_VIVERES.x + 1, z: TUPAC_VIVERES.z + 3.6, yaw: Math.PI },
    ],
    phases: { alzamiento: 5, acopio: 3 } as Record<string, number>,
  },
  diggers: {
    route: [
      { x: 150, z: 140 },
      { x: 142, z: 132 },
      { x: TUPAC_TRINCHERA_REAR.x, z: TUPAC_TRINCHERA_REAR.z },
    ],
    stations: [behind(12.5, 1.6), behind(5.5, 1.6), behind(-5.5, 1.6), behind(-12.5, 1.6)],
    phases: { cerco_obras: 8 } as Record<string, number>,
  },
  watch: {
    route: [behind(14, 3), behind(-14, 3), { x: TUPAC_TRINCHERA_REAR.x, z: TUPAC_TRINCHERA_REAR.z }].map(
      ({ x, z }) => ({ x, z }),
    ),
    stations: [] as { x: number; z: number; yaw: number }[],
    phases: { cerco: 5 } as Record<string, number>,
  },
} as const;
