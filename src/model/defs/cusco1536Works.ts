import { layoutBlockers, type ArchFootprint, type ArchPlacement } from './architectureKit';
import { CUSCO_KIT_FOOTPRINTS } from './cuscoCity';
import { CUSCO_1536_PLACES as P, OLLANTAYTAMBO_TERRACES } from './cusco1536Valley';
import { QOLLQA_FOOTPRINT } from './quipaipanCamp';
import type { SitePhasePlan } from './sitePhases';

/**
 * What stands on the map of Cusco en llamas (`m_cusco_1536`), all of it from the Cusco kit
 * (`scripts/blender/build_cusco_architecture_kit.py`):
 * - Cusco: walled kanchas along straight streets round the Haukaypata, with Cora Cora on its north side, Suntur Huasi
 *   and Hatun Cancha on its east side and the Coricancha at the far end. A representative plan, not a survey.
 * - Sacsayhuamán: the three zig-zag walls towards the esplanade on the north, with two gates, and the three towers.
 * - Ollantaytambo: the terraces, the stair, the six monoliths and the heads of two channels.
 * Phases: `techos` (the city roofed) and `cenizas` (what the fire of May 1536 left; Suntur Huasi, Hatun Cancha and the
 * Coricancha keep their roofs). The street barricades are builds of their own: they block once the crew ends them.
 */
export const CUSCO_1536_PHASE_PLAN: SitePhasePlan = { phases: ['techos', 'cenizas'], initial: 'techos' };

type Scale = [number, number, number];
const ONE: Scale = [1, 1, 1];
const QUARTER = Math.PI / 2;
const burnt = (asset: string) => ({ phaseAssets: { cenizas: `${asset}_burnt` } });

/** Block centres and the way each gateway looks (0 south, 1 east, 2 north, 3 west). */
const KANCHAS: readonly (readonly [x: number, z: number, turn: number])[] = [
  // The high quarter, below Colcampata.
  [182, 176, 0],
  [208, 176, 0],
  [250, 165, 0],
  [277, 168, 0],
  // West of the plaza, as far as the stream.
  [186, 199, 1],
  [186, 224, 1],
  // South of the plaza.
  [212, 235, 2],
  [237, 235, 2],
  [262, 237, 2],
  [212, 258, 0],
  [237, 258, 0],
  [186, 249, 1],
  // Beyond Hatun Cancha.
  [300, 206, 3],
];

const wall = (x: number, z: number, length: number, turned = false): ArchPlacement => ({
  asset: 'kancha_wall',
  x,
  z,
  rotY: turned ? QUARTER : 0,
  scale: [length / 12, 1.15, 1],
});

/** Hatun Cancha: one high enclosure with a single gate on the plaza and the halls the garrison lives in. */
const H = P.hatunCancha;
const HATUN_CANCHA: readonly ArchPlacement[] = [
  // The wall that ties the enclosure to the round hall.
  wall(255, 193.4, 3.4, true),
  wall(H.x, H.z - 13, 32),
  wall(H.x, H.z + 13, 32),
  wall(H.x + 16, H.z, 26, true),
  wall(H.x - 16, H.z - 8, 10, true),
  wall(H.x - 16, H.z + 8, 10, true),
  { asset: 'kallanka', x: H.x + 1, z: H.z - 8.4, rotY: 0, scale: [1, 1, 0.9] },
  { asset: 'kallanka', x: H.x + 1, z: H.z + 8.4, rotY: Math.PI, scale: [1, 1, 0.9] },
  { asset: 'wasi', x: H.x + 12, z: H.z, rotY: -QUARTER, scale: [0.8, 1, 1] },
];

const SACSAY_WALL_Z = 104;
const SACSAY: readonly ArchPlacement[] = [
  ...[188, 202, 224, 238, 260, 274].map((x): ArchPlacement => ({
    asset: 'sacsay_wall',
    x,
    z: SACSAY_WALL_Z,
    rotY: Math.PI,
    scale: ONE,
  })),
  { asset: 'tower_round', ...P.muyuq, rotY: 0, scale: ONE },
  { asset: 'tower_square', ...P.sallaq, rotY: 0, scale: ONE },
  { asset: 'tower_square', ...P.paucar, rotY: 0, scale: ONE },
];

/** The street barricades and the crew's ground beside them. */
export const CUSCO_1536_BARRICADES = {
  norte: { ...P.calleNorte, build: 'barricada_norte' },
  oeste: { ...P.calleOeste, build: 'barricada_oeste' },
} as const;

const T = OLLANTAYTAMBO_TERRACES;
const OLLANTAYTAMBO: readonly ArchPlacement[] = [
  ...T.walls.flatMap((z) =>
    T.x.map((x): ArchPlacement => ({ asset: 'anden_wall', x, z: z + 0.9, rotY: 0, scale: [1, 0.95, 1] })),
  ),
  { asset: 'monoliths', ...P.templo, rotY: 0, scale: ONE },
  { asset: 'kallanka', x: 42, z: 134, rotY: 0, scale: [0.7, 1, 0.8] },
  { asset: 'wasi', x: 86, z: 133, rotY: 0, scale: ONE },
  { asset: 'sluice', ...P.compuertaOeste, rotY: 0.7, scale: ONE },
  { asset: 'sluice', ...P.compuertaEste, rotY: -0.7, scale: ONE },
];

export const CUSCO_1536_LAYOUT: readonly ArchPlacement[] = [
  { asset: 'plaza', ...P.plaza, rotY: 0, scale: [0.95, 1, 0.95], lift: 0.02 },
  { asset: 'ushnu', x: P.plaza.x - 4, z: P.plaza.z + 1, rotY: 0, scale: [0.55, 0.7, 0.55] },
  { asset: 'kallanka', ...P.coraCora, rotY: 0, scale: [1.05, 1.1, 1], ...burnt('kallanka') },
  { asset: 'suntur_huasi', ...P.suntur, rotY: 0, scale: ONE },
  ...KANCHAS.map(([x, z, turn]): ArchPlacement => ({
    asset: 'kancha',
    x,
    z,
    rotY: turn * QUARTER,
    scale: ONE,
    ...burnt('kancha'),
  })),
  // Colcampata, on its terrace under the fortress.
  { asset: 'kallanka', ...P.colcampataSala, rotY: 0, scale: [0.9, 1, 0.85], ...burnt('kallanka') },
  // The storehouses of the east side: the maize was harvested in May, so in August it is here.
  { asset: 'qollqa_row', x: P.qollqas.x + 2, z: P.qollqas.z - 9, rotY: 0, scale: ONE },
  { asset: 'coricancha', ...P.coricancha, rotY: 0, scale: [0.85, 1, 0.85] },
  ...HATUN_CANCHA,
  ...SACSAY,
  ...Object.values(CUSCO_1536_BARRICADES).map((b): ArchPlacement => ({
    asset: 'barricade',
    x: b.x,
    z: b.z,
    rotY: 0,
    scale: ONE,
    build: b.build,
  })),
  ...OLLANTAYTAMBO,
];

const BLOCK: ArchFootprint = { minX: -10.5, maxX: 10.5, minZ: -8.5, maxZ: 8.5 };
const HALL: ArchFootprint = { minX: -10, maxX: 10, minZ: -3.5, maxZ: 3.5 };
export const CUSCO_1536_KIT_FOOTPRINTS: Partial<Record<string, ArchFootprint>> = {
  ...CUSCO_KIT_FOOTPRINTS,
  kancha: BLOCK,
  kallanka: HALL,
  suntur_huasi: { minX: -4.7, maxX: 4.7, minZ: -4.7, maxZ: 4.7 },
  coricancha: { minX: -14, maxX: 14, minZ: -11, maxZ: 11 },
  sacsay_wall: { minX: -7, maxX: 7, minZ: -1.5, maxZ: 10.5 },
  tower_round: { minX: -5.3, maxX: 5.3, minZ: -5.3, maxZ: 5.3 },
  tower_square: { minX: -4.5, maxX: 4.5, minZ: -4, maxZ: 4 },
  barricade: { minX: -4, maxX: 4, minZ: -0.8, maxZ: 0.8 },
  anden_wall: { minX: -7, maxX: 7, minZ: -0.9, maxZ: 0.6 },
  qollqa_row: QOLLQA_FOOTPRINT,
  monoliths: { minX: -5.7, maxX: 5.7, minZ: -0.7, maxZ: 0.7 },
  sluice: { minX: -1.7, maxX: 1.7, minZ: -0.6, maxZ: 0.6 },
};

export function cusco1536Blockers() {
  return layoutBlockers(CUSCO_1536_LAYOUT, CUSCO_1536_KIT_FOOTPRINTS);
}

/** The roofs each fire takes, at mid-roof, so a moved building takes its fire with it. */
const roof = (x: number, z: number, height = 4.6, count = 5) => ({ pos: { dx: x, dz: z }, height, count });
const near = (from: { x: number; z: number }, reach: number) =>
  KANCHAS.filter(([x, z]) => Math.hypot(x - from.x, z - from.z) <= reach).flatMap(([x, z]) => [
    roof(x - 5, z + 2),
    roof(x + 5, z - 3),
  ]);
export const CUSCO_1536_FIRES = {
  colcampata: [roof(204, 152, 5.4), roof(214, 152, 5.4), ...near(P.colcampata, 32)],
  coraCora: [roof(224, 183, 5.8), roof(236, 183, 5.8), ...near(P.coraCora, 36)],
  city: KANCHAS.filter(([, z]) => z > 190).flatMap(([x, z]) => [
    roof(x - 6, z + 5),
    roof(x + 1, z + 5),
    roof(x + 7, z - 1),
  ]),
} as const;
