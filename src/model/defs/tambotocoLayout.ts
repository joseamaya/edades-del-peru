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
/** Levelled plaza radius and the cancha plot footprint the `inticancha` phase traces. */
export const TAMBOTOCO_PLAZA_RADIUS = 6;
export const AYLLU_CANCHA_SIZE = { w: 10, d: 10 } as const;
export type AylluHutKind = 'house' | 'storehouse' | 'shed';

export interface AylluHut {
  readonly x: number;
  readonly z: number;
  readonly w: number;
  readonly d: number;
  readonly wall: number;
  /** Chimney smoke while its phase is standing. */
  readonly smoke: boolean;
  /** Silhouette the kit draws; defaults to a plastered house. */
  readonly kind?: AylluHutKind;
  /** Yaw in radians. */
  readonly ry?: number;
  /** Wall finish for a house; the qollqa and shed ignore it. */
  readonly wallColor?: 'earth' | 'plaster';
  /** Inticancha only: the cancha this hut belongs to (its phase follows it). */
  readonly cancha?: string;
}

export const TAMBOTOCO_SHRINE_HUTS: readonly AylluHut[] = [
  { x: 162, z: 164, w: 2.6, d: 2.3, wall: 1.9, smoke: true },
  { x: 178, z: 166, w: 2.6, d: 2.3, wall: 1.9, smoke: true, kind: 'storehouse' },
];

/**
 * Tambo Quiro, the first stop on the path, where Sarmiento has Sinchi Roca born (ch. XII): the party's
 * camp beside the road, raised by Act I's work turn. The crew works on the path side, in front of the huts.
 */
export const TAMBOTOCO_TAMBO = { x: 124, z: 218 } as const;
export const TAMBOTOCO_TAMBO_HUTS: readonly AylluHut[] = [
  { x: 120, z: 213, w: 3.2, d: 2.8, wall: 2.0, smoke: true, ry: 0.12, wallColor: 'earth' },
  { x: 127, z: 212, w: 2.6, d: 2.3, wall: 1.9, smoke: false, kind: 'storehouse' },
  { x: 131, z: 216, w: 3, d: 2.6, wall: 2.0, smoke: false, kind: 'shed', ry: -0.3 },
];

export const TAMBOTOCO_CANCHAS = [
  { dx: 247, dz: 106, name: 'Quinticancha', build: 'cancha_q' },
  { dx: 271, dz: 100, name: 'Chumpicancha', build: 'cancha_ch' },
  { dx: 264, dz: 88, name: 'Sayricancha', build: 'cancha_s' },
  { dx: 260, dz: 114, name: 'Yarampuycancha', build: 'cancha_y' },
] as const;

/** Yaw of a cancha's gateway: the side of the square enclosure that looks to the plaza. */
export function canchaYaw(x: number, z: number, facing: { x: number; z: number } = TAMBOTOCO_INTICANCHA): number {
  return Math.round(Math.atan2(facing.x - x, facing.z - z) / (Math.PI / 2)) * (Math.PI / 2);
}

/**
 * Inticancha's four canchas. Sarmiento names them (ch. XIV) but says nothing of each one's use:
 * the domestic, storage, assembly and kitchen/work hues below are an inferred game reconstruction.
 */
export const TAMBOTOCO_INTICANCHA_HUTS: readonly AylluHut[] = [
  // Quinticancha: the families' compound (west), its houses along the back wall.
  { x: 244.4, z: 103.4, w: 3.2, d: 2.8, wall: 2.1, smoke: true, ry: Math.PI / 2, cancha: 'Quinticancha' },
  {
    x: 244.4,
    z: 108.4,
    w: 3.2,
    d: 2.8,
    wall: 2.1,
    smoke: false,
    ry: Math.PI / 2,
    wallColor: 'earth',
    cancha: 'Quinticancha',
  },
  // Chumpicancha: the maize qollqas (east).
  { x: 273.7, z: 97.4, w: 2.8, d: 2.8, wall: 2.0, smoke: false, kind: 'storehouse', cancha: 'Chumpicancha' },
  { x: 273.7, z: 102.6, w: 2.8, d: 2.8, wall: 2.0, smoke: false, kind: 'storehouse', cancha: 'Chumpicancha' },
  // Sayricancha: the communal house and its ramada (north).
  { x: 261.6, z: 85.4, w: 3.6, d: 2.8, wall: 2.1, smoke: true, cancha: 'Sayricancha' },
  { x: 266.6, z: 85.4, w: 3, d: 2.6, wall: 2.0, smoke: false, kind: 'shed', cancha: 'Sayricancha' },
  // Yarampuycancha: kitchen and workshop (south).
  { x: 257.6, z: 116.6, w: 3.2, d: 2.8, wall: 2.1, smoke: true, wallColor: 'earth', cancha: 'Yarampuycancha' },
  { x: 262.6, z: 116.6, w: 3, d: 2.6, wall: 2.0, smoke: false, kind: 'shed', cancha: 'Yarampuycancha' },
];

export const TAMBOTOCO_TERRACES = [
  { x: 244, z: 136, w: 18, d: 1.1, ry: 0.06 },
  { x: 288, z: 114, w: 17, d: 1.1, ry: -0.08 },
] as const;

export interface AylluField {
  readonly x: number;
  readonly z: number;
  readonly w: number;
  readonly d: number;
  readonly rows: number;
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
      { x: 236, z: 120, w: 3, d: 2.6, wall: 2.0, smoke: true },
      { x: 244, z: 123, w: 3, d: 2.6, wall: 2.0, smoke: true, ry: 0.26, wallColor: 'earth' },
      { x: 240, z: 127, w: 3, d: 2.6, wall: 2.0, smoke: false, kind: 'storehouse' },
      { x: 234, z: 126, w: 3, d: 2.6, wall: 2.0, smoke: false, kind: 'shed', ry: -0.18 },
    ],
    field: { x: 238, z: 115, w: 8, d: 6, rows: 5 },
  },
  {
    name: 'sauaseray',
    x: 280,
    z: 84,
    huts: [
      { x: 276, z: 82, w: 3, d: 2.6, wall: 2.0, smoke: true },
      { x: 284, z: 85, w: 3, d: 2.6, wall: 2.0, smoke: true, ry: -0.24, wallColor: 'earth' },
      { x: 280, z: 89, w: 3, d: 2.6, wall: 2.0, smoke: false, kind: 'storehouse' },
      { x: 274, z: 88, w: 3, d: 2.6, wall: 2.0, smoke: false, kind: 'shed', ry: 0.2 },
    ],
    field: { x: 286, z: 74, w: 10, d: 7, rows: 5 },
  },
  {
    name: 'alcabizas',
    x: 211,
    z: 104,
    huts: [
      { x: 218, z: 100, w: 3, d: 2.6, wall: 2.0, smoke: true },
      { x: 216, z: 106, w: 3, d: 2.6, wall: 2.0, smoke: true, ry: 0.22, wallColor: 'earth' },
      { x: 214, z: 112, w: 3, d: 2.6, wall: 2.0, smoke: false, kind: 'storehouse' },
      { x: 220, z: 114, w: 3, d: 2.6, wall: 2.0, smoke: false, kind: 'shed', ry: -0.22 },
    ],
    field: { x: 210, z: 96, w: 10, d: 7, rows: 5 },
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

/** The east footpath crosses the acequia on a small stone slab bridge. */
export const TAMBOTOCO_BRIDGES: readonly AylluBridge[] = [{ x: 276, z: 120, yaw: 2.18, w: 2.3, d: 4.2 }];

export const TAMBOTOCO_FIELDS: readonly AylluField[] = [
  // Both Inticancha fields lie on the acequia's bank, so the water the ayllus take is the water
  // that feeds them (the reach is measured from the trace).
  { x: 250, z: 128, w: 12, d: 8, rows: 6 },
  { x: 268, z: 126, w: 12, d: 8, rows: 6, irrigated: true },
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
      { x: 232, z: 126 },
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
      { x: 266, z: 94 },
      { x: 274, z: 88 },
      { x: 280, z: 84 },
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
