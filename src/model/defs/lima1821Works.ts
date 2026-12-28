import { layoutBlockers, type ArchFootprint, type ArchPlacement } from './architectureKit';
import { REPUBLIC_KIT_FOOTPRINTS, realFelipeLayoutAt } from './republicCity';
import { INDEPENDENCE_KIT_FOOTPRINTS } from './independenceCity';
import { LIMA_1821_FORT } from './lima1821Valley';

/**
 * El cerco de Lima (`m_lima_1821`): the Callao's fort and town, and the battery the Expedition raised on the
 * royal road, following the mission's acts:
 * - `sitio_obras`: soldiers dig the battery between Lima and the Callao (Act IV).
 * - `sitio`: it stands, an earthwork either side of the gun platform, facing west (Act V).
 *
 * The patriot line of 11 September 1821, from the Rímac to the Magdalena with a battery on the royal road, is
 * documented (García Camba 1846); the exact place and plan are inferred. The fort is the shared kit's regular
 * pentagon, not a survey. World metres on the mission's 320 m map (`lima1821Valley.ts`).
 */
export const LIMA_1821_PHASES = ['ciudad', 'sitio_obras', 'sitio'] as const;

const ONE: [number, number, number] = [1, 1, 1];
/** Yaw that turns a kit piece's front (+Z) west (-X), towards the Callao fortresses. */
const FACE_WEST = -Math.PI / 2;

/** The battery on the royal road from Lima to the Callao. */
export const LIMA_1821_SITIO = { x: 104, z: 160 } as const;
/** Behind the battery, where its crew works. */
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

/** The Real Felipe, the houses of the Callao outside its gate, and the finished gun platform (Republican kit). */
export const LIMA_1821_REPUBLIC_WORKS_LAYOUT: readonly ArchPlacement[] = [
  ...realFelipeLayoutAt(LIMA_1821_FORT, true),
  { asset: 'adobe_row', x: 78, z: 156, rotY: Math.PI / 2, scale: ONE },
  { asset: 'adobe_row', x: 70, z: 204, rotY: 0, scale: ONE },
  { asset: 'adobe_house', x: 88, z: 150, rotY: -Math.PI / 2, scale: ONE },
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
      { x: 128, z: 172 },
      { x: 118, z: 166 },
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
