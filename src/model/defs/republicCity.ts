import { layoutBlockers, type ArchFootprint, type ArchPlacement } from './architectureKit';
import { ARICA_PLACES } from './aricaPlaza';
import { aricaPoint } from './aricaSite';
import { MIRAFLORES_PLACES, MIRAFLORES_VILLAGE } from './mirafloresValley';
import { TARAPACA_PLACES, TARAPACA_VILLAGE } from './tarapacaValley';
import { SINGLE_PHASE, type SitePhasePlan } from './sitePhases';

/**
 * The Republican sites, assembled from the shared Republican architecture kit
 * (`scripts/blender/build_republic_architecture_kit.py`): Arica and its port, the Real
 * Felipe bastioned trace, and the Tarapacá village with its heights and the Pachica hamlet. Each
 * composition is a representative abstraction, not a survey; the mission docs record what is documented
 * and what is assumed.
 *
 * One placement list and one blocker list per site: what is drawn and what blocks comes from the same
 * data (`layoutBlockers`), headless included.
 */
export const REPUBLIC_PHASE_PLAN: SitePhasePlan = SINGLE_PHASE;

/** Tarapacá is static in its mission: one phase. The others are static in their missions: one phase. */
const ONE: [number, number, number] = [1, 1, 1];
const at = (anchor: { x: number; z: number }, dx: number, dz: number) => ({ x: anchor.x + dx, z: anchor.z + dz });

/** The coastal fort anchor of the Callao, on its 256 m map. */
export const REAL_FELIPE_CITY_ANCHOR = aricaPoint({ x: 134.8, z: 73 });
/** Houses that stand alone: every other one has the *mojinete*, the cut gable of the southern coast. */
const lone = (k: number) => (k % 2 ? 'casa_mojinete' : 'casa_plana');

/** A wall of earth-filled sacks `length` metres long, in stretches; its front looks along `yaw` (0 is south). */
export function sackWall(
  x: number,
  z: number,
  length: number,
  yaw: number,
  when: Partial<ArchPlacement> = {},
): ArchPlacement[] {
  const n = Math.max(1, Math.round(length / 6));
  return Array.from({ length: n }, (_, i) => {
    const d = length * ((i + 0.5) / n - 0.5);
    return {
      asset: 'sacos',
      x: x + Math.cos(yaw) * d,
      z: z - Math.sin(yaw) * d,
      rotY: yaw,
      scale: [length / n / 6, 1, 1],
      ...when,
    };
  });
}

/** The ditch before such a wall, `out` metres off its front. Drawn only: nobody is stopped by it. */
export function ditch(x: number, z: number, length: number, yaw: number, out = 2.1): ArchPlacement[] {
  return sackWall(x + Math.sin(yaw) * out, z + Math.cos(yaw) * out, length, yaw, { asset: 'foso', lift: 0.02 });
}

export const ARICA_CITY_ANCHOR = ARICA_PLACES.pueblo;
export const TARAPACA_CITY_ANCHOR = TARAPACA_VILLAGE;

/**
 * Solid footprints in model space (Blender bounds, game +Z = Blender -Y): the walls and bases, not the
 * eaves or the roof overhangs. Floors and the pier have none and stay walkable.
 */
export const REPUBLIC_KIT_FOOTPRINTS: Partial<Record<string, ArchFootprint>> = {
  battery: { minX: -6.5, maxX: 6.5, minZ: -3.7, maxZ: 3.7 },
  warehouse: { minX: -5, maxX: 5, minZ: -3, maxZ: 3 },
  curtain: { minX: -2, maxX: 2, minZ: -1, maxZ: 1.35 },
  bastion: { minX: -5, maxX: 5, minZ: -3.5, maxZ: 5 },
  magazine: { minX: -4, maxX: 4, minZ: -3, maxZ: 3 },
  well: { minX: -1.1, maxX: 1.1, minZ: -1.1, maxZ: 1.1 },
  chapel: { minX: -3.5, maxX: 3.5, minZ: -5, maxZ: 5.6 },
  adobe_house: { minX: -4, maxX: 4, minZ: -3, maxZ: 3 },
  adobe_row: { minX: -12.8, maxX: 12.8, minZ: -3.0, maxZ: 3.0 },
  corral_wall: { minX: -5, maxX: 5, minZ: -0.36, maxZ: 0.36 },
  parapet: { minX: -10, maxX: 10, minZ: -0.45, maxZ: 0.45 },
  // Houses wall to wall, their yards behind them.
  calle_a: { minX: -12.8, maxX: 12.8, minZ: -7.5, maxZ: 3 },
  calle_b: { minX: -12.8, maxX: 12.8, minZ: -7.5, maxZ: 3 },
  casa_plana: { minX: -4, maxX: 4, minZ: -3, maxZ: 3 },
  casa_mojinete: { minX: -4, maxX: 4, minZ: -3, maxZ: 3 },
  san_marcos: { minX: -4.7, maxX: 4.7, minZ: -8.8, maxZ: 8.8 },
  aduana: { minX: -10.2, maxX: 10.2, minZ: -4.2, maxZ: 4.2 },
  sacos: { minX: -3, maxX: 3, minZ: -0.5, maxZ: 0.5 },
  bateria_sacos: { minX: -6.5, maxX: 6.5, minZ: -3.7, maxZ: 3.7 },
  tapia: { minX: -5, maxX: 5, minZ: -0.36, maxZ: 0.36 },
  outcrop: { minX: -1.7, maxX: 1.7, minZ: -1.5, maxZ: 1.5 },
};

/**
 * Arica (1880), at the foot of the Morro on its own 320 m map (`aricaPlaza.ts`): the mole and the customs house (1871-74), San
 * Marcos with its iron plates (1875), the station of the Tacna railway, Bolognesi's house and a few streets. A representative composition, not a
 * survey; the works of the plaza are the mission's (`aricaWorks.ts`).
 */
const ARICA_HOUSES: ReadonlyArray<readonly [number, number, number, number, number]> = [
  [ARICA_PLACES.casa.x + 6, ARICA_PLACES.casa.z + 2, 9, 6, Math.PI / 2],
  [114, 150, 7, 5, 0.1],
  [55, 178, 7, 5, -0.1],
  [96, 178, 6, 5, 0],
  [118, 168, 6, 5, 0.2],
];

export const ARICA_CITY_LAYOUT: readonly ArchPlacement[] = [
  { asset: 'pier', x: 37, z: 152, rotY: Math.PI / 2, scale: [0.78, 1, 0.78], lift: 0.1 },
  { asset: 'aduana', x: 57.6, z: 162.5, rotY: Math.PI / 2, scale: [0.9, 0.9, 0.9] },
  { asset: 'san_marcos', x: 98, z: 144, rotY: 0, scale: [0.9, 0.9, 0.9] },
  { asset: 'warehouse', x: 112, z: 134, rotY: 0, scale: [0.8, 1, 0.8] },
  { asset: 'calle_a', x: 77.5, z: 155, rotY: 0, scale: ONE },
  { asset: 'calle_b', x: 77.5, z: 170, rotY: Math.PI, scale: ONE },
  ...ARICA_HOUSES.map(([x, z, w, d, rotY], k): ArchPlacement => ({
    asset: lone(k),
    x,
    z,
    rotY,
    scale: [w / 8, 1, d / 6],
  })),
];

/**
 * Real Felipe: an irregular pentagon of five bastions (Rey, Reina, San Felipe, San Carlos and San José) round its
 * courtyard. Documented: the shape, the two round towers of the bastions on the bay and the governor's house with its
 * battery on the opposite one. Reduced to about a twelfth in plan, with the exact sides of no survey. Each curtain is
 * laid in short segments so the axis-aligned blockers of the slanted sides stay close to the wall. The south and
 * east-south-east curtains open a 4 m sally gate toward the Bellavista siege camp (the sorties leave through them).
 * The magazine sits in the north-west quadrant and the well in the south-east one, clear of the gates.
 */
const REAL_FELIPE_TRACE = [
  [1.5, -17.5],
  [15.2, -4.9],
  [9.4, 12.9],
  [-9.4, 12.9],
  [-17, -4],
] as const;
/** The vertices with a tower: the governor's house looks inland, the Reina and the Rey over the bay. */
const REAL_FELIPE_TOWERS: Partial<Record<number, string>> = { 1: 'casa_gobernador', 3: 'torreon', 4: 'torreon' };
/** The top of a bastion, where its tower stands. */
const BASTION_TOP = 2.7;
/** Sides (0 = north-east, clockwise in screen space) that carry a sally gate: east-south-east and south. */
const REAL_FELIPE_GATED_SIDES = new Set([1, 2]);
const FORT_GATE = 4;

interface FortTrace {
  anchor: { x: number; z: number };
  /** Offsets of its corners from the anchor, clockwise on the screen. */
  corners: readonly (readonly [number, number])[];
  /** The sides, from corner k to the next, with a gate in the middle. */
  gated: ReadonlySet<number>;
  /** Scale of the bastions in plan, and of the walls in height and thickness. */
  bastion?: number;
  wall?: number;
}

/** A bastion on every corner, its salient turned outward, and the curtains between their flanks. */
function bastionedTrace({ anchor, corners, gated, bastion = 1, wall = 1 }: FortTrace): ArchPlacement[] {
  const out: ArchPlacement[] = [];
  const n = corners.length;
  corners.forEach(([x, z], k) => {
    const [px, pz] = corners[(k + n - 1) % n]!;
    const [qx, qz] = corners[(k + 1) % n]!;
    // Outward: away from the two neighbours, halfway between both sides.
    const unit = (dx: number, dz: number) => [dx / Math.hypot(dx, dz), dz / Math.hypot(dx, dz)] as const;
    const [ax, az] = unit(x - px, z - pz);
    const [bx, bz] = unit(x - qx, z - qz);
    out.push({
      asset: 'bastion',
      ...at(anchor, x, z),
      rotY: Math.atan2(ax + bx, az + bz),
      scale: [bastion, wall, bastion],
    });
    const side = Math.hypot(qx - x, qz - z);
    const run = side - 8 * bastion;
    const [tx, tz] = [(qx - x) / side, (qz - z) / side];
    // Clockwise on the screen, the field is on the left of the way: the front (+Z) looks along (tz, -tx).
    const rotY = Math.atan2(tz, -tx);
    const lay = (from: number, to: number) => {
      const pieces = Math.max(1, Math.round((to - from) / 3.8));
      const length = (to - from) / pieces;
      for (let i = 0; i < pieces; i++) {
        const d = side / 2 + from + length * (i + 0.5);
        out.push({
          asset: 'curtain',
          ...at(anchor, x + tx * d, z + tz * d),
          rotY,
          scale: [length / 4, wall, wall],
        });
      }
    };
    if (gated.has(k)) {
      lay(-run / 2, -FORT_GATE / 2);
      lay(FORT_GATE / 2, run / 2);
    } else lay(-run / 2, run / 2);
  });
  return out;
}

/** The trace at any anchor; `shut` closes the gates, so none is left in the walls. */
export function realFelipeLayoutAt(anchor: { x: number; z: number }, shut = false): readonly ArchPlacement[] {
  const gated = shut ? new Set<number>() : REAL_FELIPE_GATED_SIDES;
  const trace = bastionedTrace({ anchor, corners: REAL_FELIPE_TRACE, gated });
  const bastions = trace.filter((p) => p.asset === 'bastion');
  return [
    // The 30 x 24 m courtyard scaled to 18 x 18 so its corners stay inside the pentagon.
    { asset: 'fort_plaza', ...anchor, rotY: 0, scale: [0.6, 1, 0.75], lift: 0.02 },
    ...trace,
    ...bastions.flatMap((p, k): ArchPlacement[] => {
      const asset = REAL_FELIPE_TOWERS[k];
      return asset ? [{ ...p, asset, lift: BASTION_TOP }] : [];
    }),
    { asset: 'magazine', ...at(anchor, -5, -5), rotY: 0, scale: ONE },
    { asset: 'well', ...at(anchor, 6, 6), rotY: 0, scale: ONE },
  ];
}

/**
 * The castle of Santa Rosa (the royalists' San Rafael), the smaller fort south-west of the Real Felipe that the
 * squadron's men stormed on the night of 8 January 1826. Documented: a triangle on the shore. Its sides, its corner
 * bastions, the gate to the south and its place near Chucuito are an abstraction.
 */
export const SANTA_ROSA_ANCHOR = { x: 136, z: 135 } as const;
const SANTA_ROSA_LAYOUT: readonly ArchPlacement[] = [
  { asset: 'fort_plaza', ...at(SANTA_ROSA_ANCHOR, 0, 2), rotY: 0, scale: [0.36, 1, 0.3], lift: 0.02 },
  ...bastionedTrace({
    anchor: SANTA_ROSA_ANCHOR,
    corners: [
      [0, -12.5],
      [11.5, 7],
      [-11.5, 7],
    ],
    gated: new Set([1]),
    bastion: 0.6,
    wall: 0.85,
  }),
];

/** San Miguel, the square fort on the shore north of the Real Felipe. No act goes there: its gates are shut. */
export const SAN_MIGUEL_ANCHOR = { x: 172, z: 45 } as const;
const SAN_MIGUEL_LAYOUT: readonly ArchPlacement[] = [
  { asset: 'fort_plaza', ...SAN_MIGUEL_ANCHOR, rotY: 0, scale: [0.36, 1, 0.45], lift: 0.02 },
  ...bastionedTrace({
    anchor: SAN_MIGUEL_ANCHOR,
    corners: [
      [-7, -7],
      [7, -7],
      [7, 7],
      [-7, 7],
    ],
    gated: new Set(),
    bastion: 0.6,
    wall: 0.85,
  }),
];

export const REAL_FELIPE_CITY_LAYOUT: readonly ArchPlacement[] = [
  ...realFelipeLayoutAt(REAL_FELIPE_CITY_ANCHOR),
  ...SANTA_ROSA_LAYOUT,
  ...SAN_MIGUEL_LAYOUT,
];

/** The villages of the quebrada (1879), on their own 320 m map (`tarapacaValley.ts`). Representative, not surveys. */
type Spot = { readonly x: number; readonly z: number };
const TARAPACA_HOUSES: ReadonlyArray<readonly [Spot, number, number, number, number, number]> = [
  // Quillahuasa, upstream: a few houses among the orchards.
  [TARAPACA_PLACES.quillahuasa, 2, 12, 6, 4.5, 1.1 + Math.PI],
  [TARAPACA_PLACES.quillahuasa, 11, -6, 5.5, 4, 1.15],
  [TARAPACA_PLACES.quillahuasa, -8, -20, 5, 4, 0.5],
  // San Lorenzo, where the Chileans had their field hospital.
  [TARAPACA_PLACES.sanLorenzo, 11, -20, 6, 4.5, 1.0],
  [TARAPACA_PLACES.sanLorenzo, 8, 18, 5.5, 4.5, 0.9],
  // Huarasiña, at the mouth.
  [TARAPACA_PLACES.huarasina, -16, 10, 6, 4.5, 0.4],
  [TARAPACA_PLACES.huarasina, -27, 19, 5.5, 4, 1.3],
  [TARAPACA_PLACES.huarasina, 16, 2, 6, 4.5, 1.0],
];

export const TARAPACA_CITY_LAYOUT: readonly ArchPlacement[] = [
  // Two street fronts on a square of bare earth (`esplanades.ts`), with the church closing its west end.
  { asset: 'chapel', ...at(TARAPACA_CITY_ANCHOR, -18, -5), rotY: 0, scale: ONE },
  { asset: 'calle_a', ...at(TARAPACA_CITY_ANCHOR, 2, -12.5), rotY: 0, scale: ONE },
  { asset: 'calle_b', ...at(TARAPACA_CITY_ANCHOR, -4, 11), rotY: Math.PI, scale: ONE },
  { asset: 'chapel', ...at(TARAPACA_PLACES.sanLorenzo, 15, 7), rotY: 0.9 + Math.PI, scale: [0.7, 0.8, 0.7] },
  ...TARAPACA_HOUSES.map(([place, dx, dz, w, d, rotY], k): ArchPlacement => ({
    asset: lone(k),
    ...at(place, dx, dz),
    rotY,
    scale: [w / 8, 1, d / 6],
  })),
];

/**
 * Miraflores (1881) on its own 320 m map (`mirafloresValley.ts`): the village behind the line, with the mayor's house
 * and the railway station, and Barranco to the south, where the Chilean division formed. Representative
 * compositions, not surveys; the redoubts and the walls between them are the mission's works (`mirafloresWorks.ts`).
 */
export const MIRAFLORES_CITY_ANCHOR = MIRAFLORES_VILLAGE;
const MIRAFLORES_BARRANCO_ANCHOR = { x: 104, z: 290 } as const;

export const MIRAFLORES_CITY_LAYOUT: readonly ArchPlacement[] = [
  { asset: 'chapel', ...at(MIRAFLORES_CITY_ANCHOR, -19, -4), rotY: 0, scale: ONE },
  { asset: 'calle_b', ...at(MIRAFLORES_CITY_ANCHOR, 0, -14), rotY: 0, scale: ONE },
  { asset: 'calle_a', ...at(MIRAFLORES_CITY_ANCHOR, -8, 15), rotY: Math.PI, scale: ONE },
  { asset: 'well', ...at(MIRAFLORES_CITY_ANCHOR, -4, 2), rotY: 0, scale: ONE },
  // The mayor's house, a street east of the square, and the station beside the rails.
  { asset: 'casa_plana', ...at(MIRAFLORES_PLACES.schell, 0, -9), rotY: 0, scale: [1.4, 1.15, 1.3] },
  { asset: 'warehouse', ...at(MIRAFLORES_PLACES.estacion, 1, -7), rotY: 0, scale: ONE },
  // Barranco, sacked and burnt on the 14th.
  { asset: 'chapel', ...at(MIRAFLORES_BARRANCO_ANCHOR, -20, 0), rotY: 0, scale: ONE },
  { asset: 'calle_a', ...at(MIRAFLORES_BARRANCO_ANCHOR, 4, -8), rotY: 0, scale: ONE },
  { asset: 'calle_b', ...at(MIRAFLORES_BARRANCO_ANCHOR, 6, 12), rotY: Math.PI, scale: ONE },
];

/** Every solid piece blocks; the pier and the plaza floor stay walkable. */
export function aricaCityBlockers() {
  return layoutBlockers(ARICA_CITY_LAYOUT, REPUBLIC_KIT_FOOTPRINTS);
}

export function realFelipeCityBlockers() {
  return layoutBlockers(REAL_FELIPE_CITY_LAYOUT, REPUBLIC_KIT_FOOTPRINTS);
}

export function tarapacaCityBlockers() {
  return layoutBlockers(TARAPACA_CITY_LAYOUT, REPUBLIC_KIT_FOOTPRINTS);
}

export function mirafloresCityBlockers() {
  return layoutBlockers(MIRAFLORES_CITY_LAYOUT, REPUBLIC_KIT_FOOTPRINTS);
}

/** The composition each Republican site draws; all four share the kit and its materials. */
export const REPUBLIC_LAYOUTS = {
  arica_site: ARICA_CITY_LAYOUT,
  real_felipe_site: REAL_FELIPE_CITY_LAYOUT,
  tarapaca_site: TARAPACA_CITY_LAYOUT,
  miraflores_site: MIRAFLORES_CITY_LAYOUT,
} as const;
