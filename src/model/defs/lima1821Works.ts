import { layoutBlockers, type ArchFootprint, type ArchPlacement } from './architectureKit';
import { REPUBLIC_KIT_FOOTPRINTS } from './republicCity';
import { INDEPENDENCE_KIT_FOOTPRINTS } from './independenceCity';

/**
 * El cerco de Lima (`m_lima_1821`): the colonial city of `lima_site` plus the patriot siege works before the
 * Callao, following the mission's acts. `lima_site` is shared with the founding of Lima (`m_lima`), whose
 * plan ends at `ciudad`; this mission opens at `ciudad` and goes on:
 * - `sitio_obras`: east of the Callao, the Expedition digs a siege battery facing the fortresses (Act III).
 * - `sitio`: the battery stands, an earthwork either side of the gun platform, facing west.
 *
 * The land siege of the Callao (13 July–19 September 1821) and Canterac's passage between the patriot lines
 * to reach the fortresses are documented (`docs/historia/campanas/lima_1821.md`); the place and plan of this
 * battery are inferred. Positions are world metres on the 256 m map; the Cusco kit draws the works going up,
 * the Republican kit the gun platform and the Independence kit the earthworks.
 */
export const LIMA_1821_PHASES = ['traza', 'obras', 'ciudad', 'sitio_obras', 'sitio'] as const;

const ONE: [number, number, number] = [1, 1, 1];
/** Yaw that turns a kit piece's front (+Z) west (-X), towards the Callao fortresses. */
const FACE_WEST = -Math.PI / 2;

/** The siege battery east of the Callao, on the north bank of the Rímac. */
export const LIMA_1821_SITIO = { x: 68, z: 100 } as const;
/** Behind the battery: where the stone is delivered and the crew works. */
export const LIMA_1821_SITIO_REAR = { x: LIMA_1821_SITIO.x + 7, z: LIMA_1821_SITIO.z } as const;
const along = (offset: number) => ({ x: LIMA_1821_SITIO.x, z: LIMA_1821_SITIO.z + offset });
const FLANKS = [along(-11.5), along(11.5)] as const;

/** The battery going up, drawn with the Cusco kit's works (dug ground, baskets and tools). */
export const LIMA_1821_CUSCO_WORKS_LAYOUT: readonly ArchPlacement[] = [along(0), ...FLANKS].map((p): ArchPlacement => ({
  asset: 'pirca_works',
  ...p,
  rotY: FACE_WEST,
  scale: [0.9, 1, 1],
  since: 'sitio_obras',
  until: 'sitio',
}));

/** The finished gun platform (Republican kit). */
export const LIMA_1821_REPUBLIC_WORKS_LAYOUT: readonly ArchPlacement[] = [
  { asset: 'battery', ...along(0), rotY: FACE_WEST, scale: ONE, lift: 0.08, since: 'sitio' },
];

/** The earthworks either side of the platform (Independence kit). */
export const LIMA_1821_INDEPENDENCE_WORKS_LAYOUT: readonly ArchPlacement[] = FLANKS.map((p): ArchPlacement => ({
  asset: 'earthwork',
  ...p,
  rotY: FACE_WEST,
  scale: ONE,
  since: 'sitio',
}));

const WORKS_FOOTPRINT: ArchFootprint = { minX: -5, maxX: 5, minZ: -0.7, maxZ: 0.7 };

/** The siege works block in the phases they stand (the city's own blockers come from `colonialCity.ts`). */
export function lima1821WorksBlockers() {
  return [
    ...layoutBlockers(LIMA_1821_CUSCO_WORKS_LAYOUT, { pirca_works: WORKS_FOOTPRINT }),
    ...layoutBlockers(LIMA_1821_REPUBLIC_WORKS_LAYOUT, REPUBLIC_KIT_FOOTPRINTS),
    ...layoutBlockers(LIMA_1821_INDEPENDENCE_WORKS_LAYOUT, INDEPENDENCE_KIT_FOOTPRINTS),
  ];
}

const behind = (offset: number, back: number) => {
  const p = along(offset);
  return { x: p.x + back, z: p.z, yaw: FACE_WEST };
};

/**
 * The presentation-only crews (rigs, never units): the Expedition's soldiers digging the battery and the
 * gunners' watch behind the finished works.
 */
export const LIMA_1821_CREWS = {
  diggers: {
    route: [
      { x: 96, z: 84 },
      { x: 86, z: 94 },
      { x: LIMA_1821_SITIO_REAR.x, z: LIMA_1821_SITIO_REAR.z },
    ],
    stations: [behind(14, 1.8), behind(6, 1.8), behind(-6, 1.8), behind(-14, 1.8)],
    phases: { sitio_obras: 8 } as Record<string, number>,
  },
  watch: {
    route: [behind(15, 4), behind(-15, 4), { x: LIMA_1821_SITIO_REAR.x, z: LIMA_1821_SITIO_REAR.z }].map(
      ({ x, z }) => ({ x, z }),
    ),
    stations: [] as { x: number; z: number; yaw: number }[],
    phases: { sitio: 5 } as Record<string, number>,
  },
} as const;
