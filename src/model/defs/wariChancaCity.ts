import { layoutBlockers, type ArchFootprint, type ArchPlacement } from './architectureKit';
import { chancaPoint, yahuarPoint } from './chancaSite';
import type { SiteBlocker } from './sites';
import { SINGLE_PHASE, type SitePhasePlan } from './sitePhases';
import type { HeritageBuildingId } from './heritage';
import { YAHUAR_CARMENCA_LAYOUT } from './yahuarCusco';
import { WARI_STRETCH } from './wariSite';

/**
 * The highland sites, assembled from the shared Wari architecture kit
 * (`scripts/blender/build_wari_architecture_kit.py`): the Wari capital (`m4_wari`), the Chanca pucará of
 * Yahuar Pampa (`m5_yahuar_pampa`) and the Vilcabamba refuge.
 *
 * The capital follows the documented sectors of Huari (Isbell, Brewster-Wray and Spickard 1991; Isbell and
 * McEwan 1991), compressed for the game; the pucará is a representative massing. One placement list and one
 * blocker list per site keep what is drawn and what blocks in sync.
 */
/**
 * At Moraduchayuq the Wari dismantled a semi-subterranean temple of fine cut stone and built an orthogonal
 * compound of patio groups over it (Isbell, Brewster-Wray and Spickard 1991). The mission plays that
 * rebuild with its acts: the capital with the old temple, the compound going up while the provincial network
 * is laid out, and the finished patio groups once the network holds. `in_use` is the city once its sectors
 * and plaza offering are complete, `frontier` the southern enclave, `late` the Horizon's close.
 */
export const WARI_PHASE_PLAN: SitePhasePlan = {
  phases: ['capital', 'patio_works', 'patio_groups', 'in_use', 'frontier', 'late'],
  initial: 'capital',
};
/**
 * The default for a highland site without its own plan. The Vilcabamba refuge draws no phased piece: its phases
 * are the court's works (`vilcabambaWorks.ts`); the Chanca pucará follows Yahuar Pampa's plan.
 */
export const HIGHLAND_PHASE_PLAN: SitePhasePlan = SINGLE_PHASE;

const ONE: [number, number, number] = [1, 1, 1];
const at = (anchor: { x: number; z: number }, dx: number, dz: number) => ({ x: anchor.x + dx, z: anchor.z + dz });
const HALF_PI = Math.PI / 2;
/** Yaw that turns a kit piece (front +Z, south) to face west (-X). */
const FACE_WEST = -HALF_PI;

/**
 * The Wari capital in world metres on the 320 m map (x east, z south). The ceremonial plaza sits in the
 * middle with the provincial road entering from the south; the D-shaped temple of Vegachayoq Moqo closes its
 * north, Moraduchayuq stands east of it, the chambers of Cheqo Wasi south-east and a great walled enclosure
 * west.
 */
export const WARI_CITY_ANCHOR = { x: 179.2, z: 144 };
/** The former 256 m composition's anchor: the sectors spread with the map stretch, pieces keep their size. */
const LEGACY_ANCHOR = { x: 143.3, z: 122 };
const legacy = (x: number, z: number) => ({
  x: WARI_CITY_ANCHOR.x + (x - LEGACY_ANCHOR.x) * WARI_STRETCH,
  z: WARI_CITY_ANCHOR.z + (z - LEGACY_ANCHOR.z) * WARI_STRETCH,
});

/** The middle of the D-shaped temple's straight wall, where its single doorway opens on the plaza. */
export const WARI_TEMPLE_D = legacy(143.3, 110);
/** Moraduchayuq: the old semi-subterranean temple, then the patio-group compound over it. */
export const WARI_MORADUCHAYUQ = legacy(165, 104);
/** The masons' yard south of the compound while it goes up. */
export const WARI_STONE_YARD = legacy(167, 127);
/** Cheqo Wasi, the megalithic chambers. */
export const WARI_CHEQO_WASI = legacy(166, 139);
/** The great walled enclosure west of the plaza. */
export const WARI_ENCLOSURE = legacy(117, 108);

/**
 * Conchopata, the productive settlement south-west of the capital: its own D-shaped precinct, the potters'
 * workshop and the terraced fields. It is compressed into the same map as the capital, ~10 km away in
 * reality, and the briefing says so.
 */
export const WARI_CONCHOPATA = { x: 76.8, z: 224 };
export const WARI_CONCHOPATA_TEMPLE_D = { x: 106, z: 232 };
export const WARI_CONCHOPATA_WORKSHOP = { x: 52, z: 204 };
export const WARI_CONCHOPATA_PLAZA = { x: 95, z: 244 };

/**
 * Cerro Baúl, the Wari enclave beside the Tiwanaku sphere on the southern route (~575 km south-east in
 * reality, compressed here), and the shared terrace between both settlements.
 */
export const WARI_BAUL = { x: 278.4, z: 268.8 };
export const WARI_BAUL_ENCLAVE = { x: 270, z: 258 };
export const WARI_BAUL_TIAHUANACO = { x: 292, z: 280 };

/** The Chanca pucará, on Yahuar Pampa's 320 m map. */
export const CHANCA_CITY_ANCHOR = yahuarPoint(chancaPoint({ x: 112.4, z: 60.8 }));

/**
 * Solid footprints in model space (Blender bounds, game +Z = Blender -Y). The plaza floor has none and the
 * andén is a low step (1.2 m), so both stay walkable; the walls, towers and buildings block. The compound
 * is keyed by its foundation (the placement's base asset): the finished patio groups stand on the same plan.
 */
export const WARI_KIT_FOOTPRINTS: Partial<Record<string, ArchFootprint>> = {
  d_temple: { minX: -9, maxX: 9, minZ: -9, maxZ: 9.5 },
  gallery: { minX: -7.15, maxX: 7.15, minZ: -2.65, maxZ: 2.65 },
  room: { minX: -3.6, maxX: 3.75, minZ: -2.7, maxZ: 2.7 },
  room_row: { minX: -11.55, maxX: 11.85, minZ: -2.7, maxZ: 2.7 },
  pukara_wall: { minX: -5, maxX: 5, minZ: -1.05, maxZ: 1.05 },
  tower: { minX: -1.85, maxX: 1.85, minZ: -1.85, maxZ: 1.85 },
  mural: { minX: -5.1, maxX: 5.1, minZ: -0.35, maxZ: 0.35 },
  // The andén is a low step (1.2 m): it reads as ground and stays walkable, like the plaza floor.
  altar: { minX: -1.6, maxX: 1.6, minZ: -1.2, maxZ: 1.2 },
  d_enclosure: { minX: -10.3, maxX: 10.3, minZ: -10.3, maxZ: 0.75 },
  sunken_temple: { minX: -7.5, maxX: 7.5, minZ: -7.5, maxZ: 7.7 },
  patio_foundation: { minX: -16.25, maxX: 16.25, minZ: -8.25, maxZ: 8.25 },
  chambers: { minX: -7, maxX: 7, minZ: -5.05, maxZ: 5.05 },
  great_wall: { minX: -5, maxX: 5, minZ: -0.85, maxZ: 0.85 },
  stone_yard: { minX: -3.9, maxX: 3.5, minZ: -2.4, maxZ: 2.5 },
  // The Chanca march camp: a tent, a llama pen, a hearth and the image on its litter.
  camp_tent: { minX: -2.4, maxX: 2.4, minZ: -2.5, maxZ: 2.5 },
  corral: { minX: -4.4, maxX: 4.4, minZ: -3.2, maxZ: 3.2 },
  campfire: { minX: -0.9, maxX: 0.9, minZ: -0.9, maxZ: 0.9 },
  idol: { minX: -1.3, maxX: 1.3, minZ: -0.6, maxZ: 0.6 },
};

/** The ceremonial core: the plaza, the D-shaped temple, the altar before its door and the painted panels. */
const WARI_CORE: readonly ArchPlacement[] = [
  { asset: 'plaza', ...WARI_CITY_ANCHOR, rotY: 0, scale: [0.95, 1, 1.1], lift: 0.02 },
  { asset: 'd_enclosure', ...WARI_TEMPLE_D, rotY: 0, scale: ONE },
  { asset: 'altar', ...at(WARI_CITY_ANCHOR, 0, -3.5), rotY: 0, scale: ONE },
  // The painted panels flank the plaza's south entrance, where the road comes in.
  { asset: 'mural', ...at(WARI_CITY_ANCHOR, -9.5, 13.2), rotY: Math.PI, scale: ONE, since: 'in_use' },
  { asset: 'mural', ...at(WARI_CITY_ANCHOR, 9.5, 13.2), rotY: Math.PI, scale: ONE, since: 'in_use' },
];

/** Moraduchayuq: the old temple until the works begin, then the compound's foundation and its patio groups. */
const WARI_COMPOUND: readonly ArchPlacement[] = [
  { asset: 'sunken_temple', ...WARI_MORADUCHAYUQ, rotY: 0, scale: ONE, until: 'patio_works', falls: true },
  {
    asset: 'patio_foundation',
    phaseAssets: { patio_groups: 'patio_group' },
    ...WARI_MORADUCHAYUQ,
    // The doorways face the plaza.
    rotY: FACE_WEST,
    scale: ONE,
    since: 'patio_works',
    grows: true,
  },
  { asset: 'stone_yard', ...WARI_STONE_YARD, rotY: 0, scale: ONE, since: 'patio_works', until: 'patio_groups' },
  // Raised by its own work turn, after the patios: the funerary chambers.
  { asset: 'chambers', ...WARI_CHEQO_WASI, rotY: 0, scale: ONE, build: 'wari_cheqo_wasi', grows: true },
];

/**
 * The great enclosure: high walls round a gallery and two houses, its gate on the south; and the houses of
 * the capital north-west and south-west of it. Positions are a game abstraction of the walled sectors.
 * Raised by the administrative work turn (`wari_galeria`).
 */
const WALL_LONG: [number, number, number] = [1.2, 1, 1];
const WALL_GATE: [number, number, number] = [0.7, 1, 1];
const WARI_ENCLOSURES: readonly ArchPlacement[] = [
  {
    asset: 'great_wall',
    ...at(WARI_ENCLOSURE, -6, -10),
    rotY: 0,
    scale: WALL_LONG,
    build: 'wari_galeria',
    grows: true,
  },
  {
    asset: 'great_wall',
    ...at(WARI_ENCLOSURE, 6, -10),
    rotY: 0,
    scale: WALL_LONG,
    build: 'wari_galeria',
    grows: true,
  },
  {
    asset: 'great_wall',
    ...at(WARI_ENCLOSURE, -8.5, 10),
    rotY: Math.PI,
    scale: WALL_GATE,
    build: 'wari_galeria',
    grows: true,
  },
  {
    asset: 'great_wall',
    ...at(WARI_ENCLOSURE, 8.5, 10),
    rotY: Math.PI,
    scale: WALL_GATE,
    build: 'wari_galeria',
    grows: true,
  },
  {
    asset: 'great_wall',
    ...at(WARI_ENCLOSURE, -12, -5),
    rotY: HALF_PI,
    scale: ONE,
    build: 'wari_galeria',
    grows: true,
  },
  {
    asset: 'great_wall',
    ...at(WARI_ENCLOSURE, -12, 5),
    rotY: HALF_PI,
    scale: ONE,
    build: 'wari_galeria',
    grows: true,
  },
  {
    asset: 'great_wall',
    ...at(WARI_ENCLOSURE, 12, -5),
    rotY: -HALF_PI,
    scale: ONE,
    build: 'wari_galeria',
    grows: true,
  },
  {
    asset: 'great_wall',
    ...at(WARI_ENCLOSURE, 12, 5),
    rotY: -HALF_PI,
    scale: ONE,
    build: 'wari_galeria',
    grows: true,
  },
  {
    asset: 'gallery',
    ...at(WARI_ENCLOSURE, 0, -4.5),
    rotY: 0,
    scale: [0.85, 1, 1],
    build: 'wari_galeria',
    grows: true,
  },
  {
    asset: 'room',
    ...at(WARI_ENCLOSURE, -5.4, 4),
    rotY: 0,
    scale: ONE,
    build: 'wari_galeria',
    grows: true,
  },
  {
    asset: 'room',
    ...at(WARI_ENCLOSURE, 5.3, 4),
    rotY: 0,
    scale: ONE,
    build: 'wari_galeria',
    grows: true,
  },
  { asset: 'room_row', x: 148.2, z: 102.75, rotY: 0, scale: ONE },
  { asset: 'room_row', x: 147.6, z: 151.5, rotY: Math.PI, scale: ONE },
];

/**
 * Conchopata's productive core: its own D-shaped precinct, a small plaza with a painted panel, the potters'
 * workshop (a gallery, a workroom and the kiln yard) and the terraced fields west of the settlement. The
 * settlement's houses are the mission base; these pieces are the documented sectors around it.
 */
const CONCHOPATA_TERRACES: readonly ArchPlacement[] = [
  { asset: 'terrace', x: 44, z: 236, rotY: 0, scale: [1.6, 1, 1.2] },
  { asset: 'terrace', x: 44, z: 246, rotY: 0, scale: [1.6, 1, 1.2] },
  { asset: 'terrace', x: 58, z: 252, rotY: 0, scale: [1.5, 1, 1.1] },
  { asset: 'terrace', x: 70, z: 254, rotY: 0, scale: [1.4, 1, 1] },
];
/** The andenes of the Wari map as rectangles: they stay walkable, but no tree, rock or node grows in their beds. */
export function wariTerraceBeds(): SiteBlocker[] {
  return layoutBlockers(
    WARI_CITY_LAYOUT.filter((p) => p.asset === 'terrace'),
    { terrace: { minX: -6.15, maxX: 6.15, minZ: -3.15, maxZ: 3.15 } },
  );
}
const WARI_CONCHOPATA_LAYOUT: readonly ArchPlacement[] = [
  { asset: 'd_enclosure', ...WARI_CONCHOPATA_TEMPLE_D, rotY: Math.PI, scale: [0.72, 1, 0.72] },
  { asset: 'plaza', ...WARI_CONCHOPATA_PLAZA, rotY: 0, scale: [0.38, 1, 0.32], lift: 0.02 },
  { asset: 'mural', ...at(WARI_CONCHOPATA_PLAZA, -7, -6), rotY: 0, scale: [0.8, 1, 0.8] },
  { asset: 'gallery', ...WARI_CONCHOPATA_WORKSHOP, rotY: HALF_PI, scale: [0.9, 1, 0.9] },
  { asset: 'room', x: 62, z: 190, rotY: HALF_PI, scale: ONE },
  // The kiln yard: salvaged stone, firing heaps and a ramada read as the potters' works.
  { asset: 'stone_yard', x: 64, z: 210, rotY: 0.4, scale: [0.9, 1, 0.9] },
  { asset: 'room_row', x: 96, z: 206, rotY: HALF_PI, scale: ONE },
  ...CONCHOPATA_TERRACES,
];

/**
 * The southern frontier: the Wari enclave on Cerro Baúl's mesa, a walled compound with a gallery and a house,
 * and the shared terrace beside the Tiwanaku sphere (drawn as the documented monumental complex). The mesa
 * is the mission's relief; these pieces are its settlement.
 */
const WARI_BAUL_PIECES: readonly ArchPlacement[] = [
  { asset: 'terrace', x: 285, z: 272, rotY: 0, scale: [1.5, 1, 1.3] },
  { asset: 'great_wall', ...at(WARI_BAUL_ENCLAVE, -7, -8), rotY: 0, scale: [1.1, 1, 1] },
  { asset: 'great_wall', ...at(WARI_BAUL_ENCLAVE, 7, -8), rotY: 0, scale: [1.1, 1, 1] },
  { asset: 'great_wall', ...at(WARI_BAUL_ENCLAVE, -10, 0), rotY: HALF_PI, scale: ONE },
  { asset: 'great_wall', ...at(WARI_BAUL_ENCLAVE, 10, 0), rotY: -HALF_PI, scale: ONE },
  { asset: 'great_wall', ...at(WARI_BAUL_ENCLAVE, -8, 8), rotY: 0, scale: [0.65, 1, 1] },
  { asset: 'great_wall', ...at(WARI_BAUL_ENCLAVE, 8, 8), rotY: 0, scale: [0.65, 1, 1] },
  { asset: 'gallery', ...at(WARI_BAUL_ENCLAVE, 0, -1), rotY: 0, scale: [0.75, 1, 0.9] },
  { asset: 'room', ...at(WARI_BAUL_ENCLAVE, 0, 14), rotY: 0, scale: ONE },
  { asset: 'altar', ...at(WARI_BAUL_ENCLAVE, 1, 5), rotY: 0, scale: ONE },
];
// The enclave belongs to Act IV's frontier phase, not to the opening city.
const WARI_BAUL_LAYOUT: readonly ArchPlacement[] = WARI_BAUL_PIECES.map((placement): ArchPlacement => ({
  ...placement,
  since: 'frontier',
}));

export const WARI_CITY_LAYOUT: readonly ArchPlacement[] = [
  ...WARI_CORE,
  ...WARI_COMPOUND,
  ...WARI_ENCLOSURES,
  ...WARI_CONCHOPATA_LAYOUT,
  ...WARI_BAUL_LAYOUT,
];

/** Phase from which each heritage card stands; omitted cards stand from the opening. */
export const WARI_HERITAGE_SINCE: Partial<Record<HeritageBuildingId, string>> = {
  // The sector cards answer from the phase in which their works can start; their pieces are build-gated.
  wari_galeria: 'patio_groups',
  wari_cheqo_wasi: 'patio_groups',
  wari_mural: 'in_use',
  wari_cerro_baul: 'frontier',
  wari_tiahuanaco_sector: 'frontier',
};

/**
 * The presentation-only crews (rigs, never units): masons hauling stone from the yard to the compound's
 * walls while they go up, townspeople between the plaza and the temple, mourners to Cheqo Wasi, a procession
 * of officiants from the old temple to the D-shaped temple, llama caravans bringing the provinces' goods
 * into the finished patio groups, potters at Conchopata, farmers on its terraces and the southern road's
 * caravans between the capital and Cerro Baúl.
 */
export const WARI_CREWS = {
  masons: {
    route: [at(WARI_STONE_YARD, -1, -2.6), { x: 195.5, z: 144.3 }, { x: 195.5, z: 118 }],
    stations: [
      { x: 196, z: 112.5, yaw: HALF_PI },
      { x: 204, z: 142.5, yaw: Math.PI },
      { x: 212, z: 142.5, yaw: Math.PI },
    ],
    phases: { patio_works: 8 } as Record<string, number>,
  },
  townspeople: {
    // From the south entrance across the plaza to the temple's doorway.
    route: [at(WARI_CITY_ANCHOR, -1, 12), at(WARI_CITY_ANCHOR, -1.5, 0), { x: 178.4, z: 130.6 }],
    stations: [] as { x: number; z: number; yaw: number }[],
    phases: { capital: 5, patio_works: 5, patio_groups: 5, in_use: 6 } as Record<string, number>,
  },
  mourners: {
    // From the plaza's south-east corner to the chambers' gate.
    route: [at(WARI_CITY_ANCHOR, 10, 11), { x: 197, z: 167 }, { x: 201, z: 172 }, { x: 207.6, z: 171.8 }],
    stations: [] as { x: number; z: number; yaw: number }[],
    phases: { in_use: 4 } as Record<string, number>,
  },
  procession: {
    // From the old temple's stair, west along the plaza's north edge, to the D-shaped temple's doorway.
    route: [at(WARI_MORADUCHAYUQ, 0, 11), { x: 193, z: 133 }, { x: 186, z: 132 }, { x: 179.4, z: 130.6 }],
    stations: [] as { x: number; z: number; yaw: number }[],
    phases: { capital: 7 } as Record<string, number>,
  },
  caravans: {
    // Up the provincial road from the south, across the plaza to the compound's south doorway.
    route: [{ x: 179.2, z: 177 }, at(WARI_CITY_ANCHOR, 0, 13), at(WARI_CITY_ANCHOR, 7, 7), { x: 196, z: 131 }],
    stations: [] as { x: number; z: number; yaw: number }[],
    phases: { patio_groups: 10, in_use: 10 } as Record<string, number>,
  },
  potters: {
    // Round the workshop and its kiln yard at Conchopata.
    route: [
      { x: 45, z: 200 },
      { x: 56, z: 198 },
      { x: 60, z: 208 },
      { x: 52, z: 212 },
      { x: 44, z: 208 },
    ],
    stations: [] as { x: number; z: number; yaw: number }[],
    phases: { capital: 4, patio_works: 4, patio_groups: 4, in_use: 4 } as Record<string, number>,
  },
  farmers: {
    // Along the Conchopata terraces.
    route: [
      { x: 40, z: 232 },
      { x: 52, z: 244 },
      { x: 66, z: 250 },
      { x: 74, z: 244 },
    ],
    stations: [] as { x: number; z: number; yaw: number }[],
    phases: { capital: 3, patio_works: 3, patio_groups: 3, in_use: 3 } as Record<string, number>,
  },
  southernCaravans: {
    // The long road from the capital's junction to Cerro Baúl.
    route: [
      { x: 179.2, z: 177 },
      { x: 212, z: 190 },
      { x: 242, z: 202 },
      { x: 262, z: 232 },
      { x: 272, z: 252 },
    ],
    stations: [] as { x: number; z: number; yaw: number }[],
    phases: { frontier: 8, late: 6 } as Record<string, number>,
  },
} as const;

/**
 * Chanca: the terraced enclosure, the thick walls on three sides and the two southern segments that leave
 * the gate, the round towers at the corners and the altar on the terrace. The camp is a marching army's:
 * the pucará's two gates (south for the pampa, east toward Cusco), tents, a corral and fires round it, and
 * the image of Uscovilca at its altar. Numbers and plan are a game abstraction.
 */
export const CHANCA_CITY_LAYOUT: readonly ArchPlacement[] = [
  // The muster ground inside the southern gate.
  { asset: 'plaza', ...at(CHANCA_CITY_ANCHOR, 0, 5.5), rotY: 0, scale: [0.4, 1, 0.16], lift: 0.02 },
  // The image of the Chanca founder on its altar, east of the Inca's seat, until the host carries it to the city.
  { asset: 'altar', ...at(CHANCA_CITY_ANCHOR, 4.5, -3.6), rotY: 0, scale: [0.7, 1, 0.7] },
  { asset: 'idol', ...at(CHANCA_CITY_ANCHOR, 4.5, -3.6), rotY: Math.PI, scale: ONE, lift: 1.0, until: 'defences' },
  // The pucará: the north and west walls closed, the east and south gates left open.
  { asset: 'pukara_wall', ...at(CHANCA_CITY_ANCHOR, 0, -9), rotY: 0, scale: [1.6, 1, 1] },
  { asset: 'pukara_wall', ...at(CHANCA_CITY_ANCHOR, -9, 0), rotY: Math.PI / 2, scale: [1.4, 1, 1] },
  { asset: 'pukara_wall', ...at(CHANCA_CITY_ANCHOR, 9, -5), rotY: -Math.PI / 2, scale: [0.55, 1, 1] },
  { asset: 'pukara_wall', ...at(CHANCA_CITY_ANCHOR, 9, 5), rotY: -Math.PI / 2, scale: [0.55, 1, 1] },
  { asset: 'pukara_wall', ...at(CHANCA_CITY_ANCHOR, -7, 9), rotY: 0, scale: [0.7, 1, 1] },
  { asset: 'pukara_wall', ...at(CHANCA_CITY_ANCHOR, 7, 9), rotY: 0, scale: [0.7, 1, 1] },
  { asset: 'tower', ...at(CHANCA_CITY_ANCHOR, -10.8, -10.8), rotY: 0, scale: ONE },
  { asset: 'tower', ...at(CHANCA_CITY_ANCHOR, 10.8, -10.8), rotY: 0, scale: ONE },
  { asset: 'tower', ...at(CHANCA_CITY_ANCHOR, -10.8, 10.8), rotY: 0, scale: ONE },
  { asset: 'tower', ...at(CHANCA_CITY_ANCHOR, 10.8, 10.8), rotY: 0, scale: ONE },
  // The camp round the walls: tents, a llama corral and its fires.
  { asset: 'camp_tent', ...at(CHANCA_CITY_ANCHOR, -18, 8), rotY: 0.3, scale: ONE },
  { asset: 'camp_tent', ...at(CHANCA_CITY_ANCHOR, -22, 18), rotY: -0.2, scale: ONE },
  { asset: 'camp_tent', ...at(CHANCA_CITY_ANCHOR, 20, 9), rotY: 0.5, scale: ONE },
  { asset: 'camp_tent', ...at(CHANCA_CITY_ANCHOR, 20, 20), rotY: -0.4, scale: ONE },
  { asset: 'corral', ...at(CHANCA_CITY_ANCHOR, -20, -8), rotY: 0, scale: ONE },
  { asset: 'campfire', ...at(CHANCA_CITY_ANCHOR, 17, -8), rotY: 0, scale: ONE },
  { asset: 'campfire', ...at(CHANCA_CITY_ANCHOR, -16, 17), rotY: 0, scale: ONE },
];

/** The two gates of the Chanca pucará, just outside their walls: the east one faces Cusco. */
export const CHANCA_CAMP_GATES = {
  east: { x: CHANCA_CITY_ANCHOR.x + 11, z: CHANCA_CITY_ANCHOR.z },
  south: { x: CHANCA_CITY_ANCHOR.x, z: CHANCA_CITY_ANCHOR.z + 11 },
} as const;

/** Every solid piece blocks; the plaza floor stays walkable and the lifted altar rides the terrace. */
export function wariCityBlockers() {
  return layoutBlockers(WARI_CITY_LAYOUT, WARI_KIT_FOOTPRINTS);
}

/** The pucará and the Carmenca works of Yahuar Pampa (`yahuarCusco.ts`), drawn by the same highland kit. */
export const YAHUAR_HIGHLAND_LAYOUT: readonly ArchPlacement[] = [...CHANCA_CITY_LAYOUT, ...YAHUAR_CARMENCA_LAYOUT];

export function chancaCityBlockers() {
  return layoutBlockers(YAHUAR_HIGHLAND_LAYOUT, WARI_KIT_FOOTPRINTS);
}

/**
 * Vilcabamba (Espíritu Pampa): a low cloud-forest refuge built from the highland kit's domestic pieces —
 * longhouses, a small plaza, a perimeter wall and the Huayna Pucará tower. It is a late-Inca settlement, not
 * an imperial complex, so the D-shaped temple, the galleries and the niches stay out of it.
 *
 * The perimeter wall is closed on three sides and keeps a **wide south gate** (about 10 m): the refuge must never be a sealed box (the
 * no-walkable-building rule needs a way in for the mission's columns).
 */
export const VILCABAMBA_REFUGE_ANCHOR = { x: 180, z: 97 } as const;

export const VILCABAMBA_REFUGE_LAYOUT: readonly ArchPlacement[] = [
  { asset: 'plaza', ...at(VILCABAMBA_REFUGE_ANCHOR, 0, 2), rotY: 0, scale: [0.42, 1, 0.34], lift: 0.02 },
  { asset: 'room', ...at(VILCABAMBA_REFUGE_ANCHOR, -4.6, -6), rotY: 0, scale: [0.7, 1, 0.7] },
  { asset: 'room', ...at(VILCABAMBA_REFUGE_ANCHOR, 2.8, -6), rotY: 0, scale: [0.7, 1, 0.7] },
  { asset: 'room', ...at(VILCABAMBA_REFUGE_ANCHOR, -5, 3), rotY: Math.PI / 2, scale: [0.8, 1, 0.8] },
  { asset: 'pukara_wall', ...at(VILCABAMBA_REFUGE_ANCHOR, 0, -11), rotY: 0, scale: [1.86, 1, 1] },
  { asset: 'pukara_wall', ...at(VILCABAMBA_REFUGE_ANCHOR, -10.5, -2), rotY: Math.PI / 2, scale: [2, 1, 1] },
  { asset: 'pukara_wall', ...at(VILCABAMBA_REFUGE_ANCHOR, 10.5, -2), rotY: -Math.PI / 2, scale: [2, 1, 1] },
  { asset: 'pukara_wall', ...at(VILCABAMBA_REFUGE_ANCHOR, -8.2, 9), rotY: 0, scale: [0.62, 1, 1] },
  { asset: 'pukara_wall', ...at(VILCABAMBA_REFUGE_ANCHOR, 8.2, 9), rotY: 0, scale: [0.62, 1, 1] },
  { asset: 'tower', ...at(VILCABAMBA_REFUGE_ANCHOR, 5.5, 4.5), rotY: 0, scale: [0.8, 1, 0.8] },
];

/**
 * The longhouses the 1572 fire lights (`MissionDef.fires`, on `a3_evacua`): the refuge burns behind the court.
 * A `room` walls up to 2.6 m under a ~1.5 m thatch gable, so the flames sit mid-roof; the positions are read
 * from the layout so a moved house takes its fire with it.
 */
export const VILCABAMBA_REFUGE_FIRES = VILCABAMBA_REFUGE_LAYOUT.filter((p) => p.asset === 'room').map((p) => ({
  pos: { dx: p.x, dz: p.z },
  count: 2,
  height: 3.4,
}));

export function vilcabambaRefugeBlockers() {
  return layoutBlockers(VILCABAMBA_REFUGE_LAYOUT, WARI_KIT_FOOTPRINTS);
}

/** The composition each highland site draws; all three share the kit and its materials. */
export const WARI_LAYOUTS = {
  wari_site: WARI_CITY_LAYOUT,
  chanca_site: YAHUAR_HIGHLAND_LAYOUT,
  vilcabamba_site: VILCABAMBA_REFUGE_LAYOUT,
} as const;
