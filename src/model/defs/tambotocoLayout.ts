import type { CropId } from '../preincaCrops';

/**
 * Authored layout of the Tambotoco ayllu site (legendary Ayar route) on the 320 m transect.
 * The renderer only draws these positions; the mission and the site colliders read the same data,
 * so a hut cannot drift from its blocker.
 *
 * The route runs from the cave in the south-west to the Cusco valley in the north-east
 * (Pacaritambo lies south-south-west of Cusco: Sarmiento ch. XI; Bauer 1991).
 */
export const TAMBOTOCO_CAVE = { x: 88, z: 248 } as const;
/** The hill's three openings face local +z; the turn shows them to the camera, over the party's camp. */
export const TAMBOTOCO_CAVE_YAW = 0.5;
/** Half length and half depth of the hill, along and across its face. */
export const TAMBOTOCO_HILL = { length: 10, depth: 5 } as const;
export const TAMBOTOCO_SHRINE = { x: 170, z: 170 } as const;
export const TAMBOTOCO_INTICANCHA = { x: 258, z: 100 } as const;
/** Radius of the trodden plaza, and of the yard each quarter's houses stand round. */
export const TAMBOTOCO_PLAZA_RADIUS = 6;
export const TAMBOTOCO_YARD_RADIUS = 3.4;
export type AylluHutKind = 'house' | 'storehouse' | 'shed';

export interface AylluHut {
  readonly x: number;
  readonly z: number;
  readonly w: number;
  readonly d: number;
  readonly wall: number;
  /** Chimney smoke while its phase is standing. */
  readonly smoke: boolean;
  /** Silhouette the kit draws; defaults to a house. */
  readonly kind?: AylluHutKind;
  /** Yaw in radians. */
  readonly ry?: number;
  /** Plan of a house, straight corners by default; the store and the shed ignore it. */
  readonly plan?: 'straight' | 'apse' | 'oval';
  /** Inticancha only: the quarter this hut belongs to (it goes up with it). */
  readonly cancha?: string;
}

/** The bare ground people wear round the huaca. */
export const TAMBOTOCO_SUMMIT_RADIUS = 5.5;
/** The keepers' house and their store, below the summit beside the way to Matahua: the top is left to the huaca. */
export const TAMBOTOCO_SHRINE_HUTS: readonly AylluHut[] = [
  { x: 187.5, z: 155.5, w: 2.7, d: 2.3, wall: 1.9, smoke: true, plan: 'oval' },
  { x: 182.5, z: 164, w: 2.6, d: 2.3, wall: 1.9, smoke: false, kind: 'storehouse' },
];

/**
 * Tambo Quiro, the first stop on the path, where Sarmiento has Sinchi Roca born (ch. XII): the party's
 * camp beside the road, raised by Act I's work turn. The crew works on the path side, in front of the huts.
 */
export const TAMBOTOCO_TAMBO = { x: 124, z: 218 } as const;
export const TAMBOTOCO_TAMBO_HUTS: readonly AylluHut[] = [
  { x: 120, z: 213, w: 3.2, d: 2.8, wall: 2.0, smoke: true, ry: 0.12, plan: 'apse' },
  { x: 127, z: 212, w: 2.6, d: 2.3, wall: 1.9, smoke: false, kind: 'storehouse' },
  { x: 131, z: 216, w: 3, d: 2.6, wall: 2.0, smoke: false, kind: 'shed', ry: -0.3 },
];

export const TAMBOTOCO_CANCHAS = [
  { dx: 247, dz: 106, name: 'Quinticancha', build: 'cancha_q' },
  { dx: 271, dz: 100, name: 'Chumpicancha', build: 'cancha_ch' },
  { dx: 264, dz: 88, name: 'Sayricancha', build: 'cancha_s' },
  { dx: 260, dz: 114, name: 'Yarampuycancha', build: 'cancha_y' },
] as const;

/** Yaw of a quarter's open side: the side of its yard that looks to the plaza. */
export function canchaYaw(x: number, z: number, facing: { x: number; z: number } = TAMBOTOCO_INTICANCHA): number {
  return Math.round(Math.atan2(facing.x - x, facing.z - z) / (Math.PI / 2)) * (Math.PI / 2);
}

/**
 * The House of the Sun, the first thing Manco's people raise (Sarmiento, ch. XIII; a small stone house with a roof of
 * straw, in Cieza, ch. VIII). It heads the plaza from the moment the place is traced; its size and spot are the game's.
 */
export const TAMBOTOCO_SUN_HOUSE = { x: 258, z: 94.6, w: 4.6, d: 3.4, wall: 2.5, ry: 0.05 } as const;

type QuarterHut = Pick<AylluHut, 'w' | 'd' | 'wall' | 'kind' | 'plan'> & {
  /** Offset from the middle of the yard: `across`, and `out` towards the plaza. */
  readonly across: number;
  readonly out: number;
  /** Turn away from facing the yard square on. */
  readonly turn: number;
  readonly smoke?: boolean;
};

/**
 * Inticancha's four canchas. Sarmiento calls them quarters of the town, not enclosures, so each is a handful of
 * houses round a yard, open to the plaza. He names them (ch. XIV) but says nothing of each one's use: the
 * dwelling, storage, assembly and kitchen/work uses are the game's.
 */
const QUARTERS: Readonly<Record<(typeof TAMBOTOCO_CANCHAS)[number]['name'], readonly QuarterHut[]>> = {
  // The families' houses.
  Quinticancha: [
    { across: -2.1, out: -4, w: 3.2, d: 2.7, wall: 2.1, turn: 0.1, plan: 'oval', smoke: true },
    { across: 2.2, out: -3.7, w: 3, d: 2.6, wall: 1.95, turn: -0.12 },
    { across: 4.6, out: 0.6, w: 3.3, d: 2.7, wall: 2.15, turn: 0.08, plan: 'apse', smoke: true },
  ],
  // The maize stores.
  Chumpicancha: [
    { across: -2.3, out: -3.6, w: 2.8, d: 2.8, wall: 2, turn: 0.1, kind: 'storehouse' },
    { across: 1.3, out: -4.1, w: 2.6, d: 2.6, wall: 1.85, turn: -0.05, kind: 'storehouse' },
    { across: 4, out: -0.9, w: 2.7, d: 2.7, wall: 2.05, turn: -0.1, kind: 'storehouse' },
  ],
  // The communal house and its ramada.
  Sayricancha: [
    { across: -0.9, out: -3.9, w: 4, d: 2.9, wall: 2.25, turn: 0.04, plan: 'apse', smoke: true },
    { across: 3.8, out: -2.2, w: 2.9, d: 2.5, wall: 2, turn: -0.2, kind: 'shed' },
  ],
  // Kitchen and workshop.
  Yarampuycancha: [
    { across: -2.2, out: -3.7, w: 3.1, d: 2.6, wall: 2, turn: 0.14, plan: 'oval', smoke: true },
    { across: 2.1, out: -4, w: 3, d: 2.6, wall: 2, turn: -0.08, kind: 'shed' },
    { across: -4.5, out: 1, w: 2.9, d: 2.5, wall: 1.9, turn: -0.1 },
  ],
};

export const TAMBOTOCO_INTICANCHA_HUTS: readonly AylluHut[] = TAMBOTOCO_CANCHAS.flatMap(({ dx, dz, name }) => {
  const open = canchaYaw(dx, dz);
  const [sin, cos] = [Math.round(Math.sin(open)), Math.round(Math.cos(open))];
  return QUARTERS[name].map(({ across, out, turn, smoke, ...hut }) => ({
    ...hut,
    x: dx + cos * across + sin * out,
    z: dz - sin * across + cos * out,
    smoke: smoke ?? false,
    // A hut at the back of the yard faces the plaza; one at its side faces across it.
    ry: open + (Math.abs(across) > Math.abs(out) ? -Math.sign(across) * (Math.PI / 2) : 0) + turn,
    cancha: name,
  }));
});

/** The hamlets' plots: the crops of Cusco's harvest feast (Cieza, II, ch. XXX). Which hamlet sowed what is not known. */
const HAMLET_CROPS: readonly CropId[] = ['potato', 'quinoa', 'potato', 'quinoa', 'potato', 'maize'];
/** Huanaypata, where the newcomers' sowing gave a fine crop of maize (Sarmiento, ch. XIII). */
const HUANAYPATA_CROPS: readonly CropId[] = ['maize'];

export interface AylluField {
  readonly x: number;
  readonly z: number;
  readonly w: number;
  readonly d: number;
  /** What each row holds, downhill, over and over. Sources: `docs/historia/paisaje-inca.md`. */
  readonly crops: readonly CropId[];
  /** Canal-side plot: its crop material shifts wet when the acequia opens. */
  readonly irrigated?: boolean;
}

export interface AylluVillage {
  readonly name: string;
  readonly x: number;
  readonly z: number;
  readonly huts: readonly AylluHut[];
  readonly field: AylluField;
}

/** The valley was already organized: these are the ayllus the chronicles name, drawn as hamlets. */
export const TAMBOTOCO_VILLAGES: readonly AylluVillage[] = [
  {
    name: 'hualla',
    x: 240,
    z: 122,
    huts: [
      { x: 236, z: 120, w: 3.1, d: 2.6, wall: 2.1, smoke: true, ry: -0.1, plan: 'oval' },
      { x: 244, z: 123, w: 2.9, d: 2.5, wall: 1.9, smoke: true, ry: 0.26 },
      { x: 240, z: 127, w: 3, d: 2.6, wall: 2.0, smoke: false, kind: 'storehouse' },
      { x: 234, z: 126, w: 3, d: 2.6, wall: 2.0, smoke: false, kind: 'shed', ry: -0.18 },
    ],
    field: { x: 238, z: 115, w: 8, d: 6, crops: HAMLET_CROPS },
  },
  {
    name: 'sauaseray',
    x: 280,
    z: 84,
    huts: [
      { x: 276, z: 82, w: 3.2, d: 2.6, wall: 2.05, smoke: true, ry: 0.08, plan: 'apse' },
      { x: 284, z: 85, w: 2.9, d: 2.6, wall: 1.9, smoke: true, ry: -0.24, plan: 'oval' },
      { x: 280, z: 89, w: 3, d: 2.6, wall: 2.0, smoke: false, kind: 'storehouse' },
      { x: 274, z: 88, w: 3, d: 2.6, wall: 2.0, smoke: false, kind: 'shed', ry: 0.2 },
    ],
    field: { x: 286, z: 74, w: 10, d: 7, crops: HAMLET_CROPS },
  },
  {
    name: 'alcabizas',
    x: 211,
    z: 104,
    huts: [
      { x: 218, z: 100, w: 2.9, d: 2.5, wall: 1.95, smoke: true, ry: -0.12 },
      { x: 216, z: 106, w: 3.1, d: 2.7, wall: 2.1, smoke: true, ry: 0.22, plan: 'apse' },
      { x: 214, z: 112, w: 3, d: 2.6, wall: 2.0, smoke: false, kind: 'storehouse' },
      { x: 220, z: 114, w: 3, d: 2.6, wall: 2.0, smoke: false, kind: 'shed', ry: -0.22 },
    ],
    field: { x: 210, z: 96, w: 10, d: 7, crops: HAMLET_CROPS },
  },
];

/** The named ayllu hamlet, so the mission never repeats its coordinates by hand. */
export function aylluVillage(name: string): AylluVillage {
  const village = TAMBOTOCO_VILLAGES.find((v) => v.name === name);
  if (!village) throw new Error(`no ayllu village named ${name}`);
  return village;
}

export interface AylluBridge {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly w: number;
  readonly d: number;
}

/**
 * The stream above its river: down the ravine from Huanacaure's flank to where its bed lies under the water. The
 * acequia leaves it on the way.
 */
export const TAMBOTOCO_HEADWATER = [
  { x: 199, z: 150 },
  { x: 202, z: 146 },
  { x: 208, z: 138 },
  { x: 214, z: 130 },
  { x: 220, z: 122 },
  { x: 226, z: 112 },
  { x: 229.5, z: 106 },
] as const;

/** The footpaths cross the acequia on small stone slab bridges: over the ditch and square to it. */
export const TAMBOTOCO_BRIDGES: readonly AylluBridge[] = [
  { x: 273.5, z: 119.4, yaw: 0.93, w: 2.3, d: 5 },
  { x: 226, z: 130.1, yaw: -0.36, w: 2.3, d: 5 },
];

export const TAMBOTOCO_FIELDS: readonly AylluField[] = [
  // Both Inticancha fields lie on the acequia's banks, one on each side and clear of its ditch, so the water
  // the ayllus take is the water that feeds them (the reach is measured from the trace).
  { x: 251.5, z: 124.5, w: 10, d: 6, crops: HUANAYPATA_CROPS },
  { x: 262, z: 138, w: 12, d: 8, crops: HUANAYPATA_CROPS, irrigated: true },
];

/** Footpaths that tie the hamlets, the shrine and Inticancha together (visual only). */
export interface AylluPath {
  readonly points: readonly { readonly x: number; readonly z: number }[];
  /** Metres. */
  readonly width: number;
  /** Site phase that raises the path; paths belong to the camp or to the founded Inticancha. */
  readonly since: 'cave' | 'inticancha';
}

export const TAMBOTOCO_PATHS: readonly AylluPath[] = [
  {
    since: 'cave',
    width: 1.5,
    points: [
      { x: 170, z: 170 },
      { x: 180, z: 156 },
      { x: 196, z: 140 },
      { x: 214, z: 132 },
      { x: 225, z: 133 },
      { x: 227.2, z: 127 },
      { x: 232, z: 125 },
      { x: 240, z: 122 },
    ],
  },
  {
    since: 'cave',
    width: 1.3,
    points: [
      { x: 211, z: 104 },
      { x: 209, z: 114 },
      { x: 208, z: 124 },
      { x: 214, z: 132 },
    ],
  },
  {
    since: 'cave',
    width: 1.3,
    points: [
      { x: 258, z: 100 },
      { x: 266, z: 95 },
      { x: 273, z: 93.5 },
      { x: 277, z: 91 },
      { x: 279.5, z: 85 },
    ],
  },
  {
    // The valley road's last steps, between the storehouse and the ramada to the hamlet's yard.
    since: 'cave',
    width: 2.2,
    points: [
      { x: 275, z: 96.8 },
      { x: 277.4, z: 94 },
      { x: 277, z: 90.5 },
      { x: 279.5, z: 85 },
    ],
  },
  {
    since: 'cave',
    width: 1.3,
    points: [
      { x: 258, z: 100 },
      { x: 250, z: 108 },
      { x: 244, z: 116 },
      { x: 240, z: 122 },
    ],
  },
  {
    since: 'inticancha',
    width: 1.2,
    points: [
      { x: 258, z: 100 },
      { x: 266, z: 106 },
      { x: 274, z: 112 },
      { x: 280, z: 104 },
    ],
  },
];
