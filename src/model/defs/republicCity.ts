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
export const ARICA_CITY_ANCHOR = ARICA_PLACES.pueblo;
export const TARAPACA_CITY_ANCHOR = TARAPACA_VILLAGE;

/**
 * Solid footprints in model space (Blender bounds, game +Z = Blender -Y): the walls and bases, not the
 * eaves or the roof overhangs. Floors and the pier have none and stay walkable.
 */
export const REPUBLIC_KIT_FOOTPRINTS: Partial<Record<string, ArchFootprint>> = {
  battery: { minX: -6.5, maxX: 6.5, minZ: -3.7, maxZ: 3.7 },
  warehouse: { minX: -5, maxX: 5, minZ: -3, maxZ: 3 },
  curtain: { minX: -6, maxX: 6, minZ: -1.05, maxZ: 1.05 },
  bastion: { minX: -5, maxX: 5, minZ: -3.5, maxZ: 5 },
  magazine: { minX: -4, maxX: 4, minZ: -3, maxZ: 3 },
  well: { minX: -1.1, maxX: 1.1, minZ: -1.1, maxZ: 1.1 },
  chapel: { minX: -3.5, maxX: 3.5, minZ: -5, maxZ: 5.6 },
  adobe_house: { minX: -4, maxX: 4, minZ: -3, maxZ: 3 },
  adobe_row: { minX: -12.8, maxX: 12.8, minZ: -3.0, maxZ: 3.0 },
  corral_wall: { minX: -5, maxX: 5, minZ: -0.36, maxZ: 0.36 },
  parapet: { minX: -10, maxX: 10, minZ: -0.45, maxZ: 0.45 },
  outcrop: { minX: -1.7, maxX: 1.7, minZ: -1.5, maxZ: 1.5 },
};

/**
 * Arica (1880), at the foot of the Morro on its own 320 m map (`aricaPlaza.ts`): the mole and the customs house, San
 * Marcos, the station of the Tacna railway, Bolognesi's house and a few streets. A representative composition, not a
 * survey; the works of the plaza are the mission's (`aricaWorks.ts`).
 */
const ARICA_HOUSES: ReadonlyArray<readonly [number, number, number, number, number]> = [
  [ARICA_PLACES.casa.x + 6, ARICA_PLACES.casa.z + 2, 9, 6, Math.PI / 2],
  [114, 150, 7, 5, 0.1],
  [58, 174, 7, 5, -0.1],
  [96, 178, 6, 5, 0],
  [118, 168, 6, 5, 0.2],
];

export const ARICA_CITY_LAYOUT: readonly ArchPlacement[] = [
  { asset: 'pier', x: 37, z: 152, rotY: Math.PI / 2, scale: [0.78, 1, 0.78], lift: 0.1 },
  { asset: 'warehouse', x: 54, z: 160, rotY: Math.PI / 2, scale: ONE },
  { asset: 'chapel', x: 98, z: 145, rotY: 0, scale: ONE },
  { asset: 'warehouse', x: 112, z: 134, rotY: 0, scale: [0.8, 1, 0.8] },
  { asset: 'adobe_row', x: 77, z: 155, rotY: 0, scale: ONE },
  { asset: 'adobe_row', x: 77, z: 170, rotY: Math.PI, scale: ONE },
  ...ARICA_HOUSES.map(([x, z, w, d, rotY]): ArchPlacement => ({
    asset: 'adobe_house',
    x,
    z,
    rotY,
    scale: [w / 8, 1, d / 6],
  })),
];

/**
 * Real Felipe: a pentagonal bastioned trace around a paved courtyard. The fortress (begun 1747 under José
 * Amich) is an irregular pentagon with five bastions (Rey, Reina, San Felipe, San Carlos and San José); this
 * is a regular pentagon from the shared kit, not a survey. The Rey and Reina towers (torreones) are not in
 * the kit yet. One vertex points north; each curtain is laid as short segments so the axis-aligned blockers
 * of the slanted sides stay close to the wall. The south and east-south-east curtains open a 4 m sally gate
 * toward the Bellavista siege camp (the sortie leaves through them). The magazine sits in the north-west
 * quadrant and the well in the south-east one, clear of the gates.
 */
export const REAL_FELIPE_VERTEX_RADIUS = 16;
const REAL_FELIPE_SIDES = 5;
/** Curtain run between the two bastion flanks of one side. */
const REAL_FELIPE_CURTAIN = 10.8;
const REAL_FELIPE_GATE = 4;
/** Sides (0 = north-east, clockwise in screen space) that carry a sally gate: east-south-east and south. */
const REAL_FELIPE_GATED_SIDES = new Set([1, 2]);

/** Centre of side `k` (between vertex k and k+1) as an angle in the x-z plane (+x east, +z south). */
export function realFelipeSideAngle(k: number): number {
  return -Math.PI / 2 + ((k + 0.5) * 2 * Math.PI) / REAL_FELIPE_SIDES;
}

/** The trace at any anchor; `shut` raises the drawbridges, so no gate is left in the walls. */
export function realFelipeLayoutAt(a: { x: number; z: number }, shut = false): readonly ArchPlacement[] {
  const inradius = REAL_FELIPE_VERTEX_RADIUS * Math.cos(Math.PI / REAL_FELIPE_SIDES);
  const out: ArchPlacement[] = [
    // The 30 x 24 m courtyard scaled to 18 x 18 so its corners stay inside the pentagon.
    { asset: 'fort_plaza', ...a, rotY: 0, scale: [0.6, 1, 0.75], lift: 0.02 },
  ];
  for (let k = 0; k < REAL_FELIPE_SIDES; k++) {
    // Bastion on vertex k, its salient (+Z in model space) turned outward: rotY = pi/2 - theta.
    const theta = -Math.PI / 2 + (k * 2 * Math.PI) / REAL_FELIPE_SIDES;
    out.push({
      asset: 'bastion',
      ...at(a, REAL_FELIPE_VERTEX_RADIUS * Math.cos(theta), REAL_FELIPE_VERTEX_RADIUS * Math.sin(theta)),
      rotY: Math.PI / 2 - theta,
      scale: ONE,
    });
    // Curtain segments along side k: the model's +X runs along the side when rotY = -phi - pi/2.
    const phi = realFelipeSideAngle(k);
    const mx = inradius * Math.cos(phi);
    const mz = inradius * Math.sin(phi);
    const tx = -Math.sin(phi);
    const tz = Math.cos(phi);
    const rotY = -phi - Math.PI / 2;
    const pieces: Array<[number, number]> =
      !shut && REAL_FELIPE_GATED_SIDES.has(k)
        ? (() => {
            const len = (REAL_FELIPE_CURTAIN - REAL_FELIPE_GATE) / 2;
            const off = REAL_FELIPE_GATE / 2 + len / 2;
            return [
              [-off, len],
              [off, len],
            ];
          })()
        : (() => {
            const len = REAL_FELIPE_CURTAIN / 3;
            return [
              [-len, len],
              [0, len],
              [len, len],
            ];
          })();
    for (const [offset, len] of pieces) {
      out.push({
        asset: 'curtain',
        ...at(a, mx + tx * offset, mz + tz * offset),
        rotY,
        scale: [len / 12, 1, 1],
      });
    }
  }
  out.push({ asset: 'magazine', ...at(a, -5, -5), rotY: 0, scale: ONE });
  out.push({ asset: 'well', ...at(a, 6, 6), rotY: 0, scale: ONE });
  return out;
}

/**
 * The castle of Santa Rosa (the royalists' San Rafael), the smaller fort south-west of the Real Felipe that the
 * squadron's men stormed on the night of 8 January 1826. Its plan is not known to us: a small square with a bastion on
 * each corner, its gate to the south, and its place near Chucuito are an abstraction.
 */
export const SANTA_ROSA_ANCHOR = { x: 136, z: 135 } as const;
const SANTA_ROSA_HALF = 7;

function santaRosaLayout(): readonly ArchPlacement[] {
  const wall = (dx: number, dz: number, rotY: number, length: number): ArchPlacement => ({
    asset: 'curtain',
    ...at(SANTA_ROSA_ANCHOR, dx, dz),
    rotY,
    scale: [length / 12, 0.85, 0.8],
  });
  const h = SANTA_ROSA_HALF;
  return [
    { asset: 'fort_plaza', ...SANTA_ROSA_ANCHOR, rotY: 0, scale: [0.4, 1, 0.5], lift: 0.02 },
    ...([1, 3, 5, 7] as const).map((k): ArchPlacement => {
      const theta = (k * Math.PI) / 4;
      return {
        asset: 'bastion',
        ...at(SANTA_ROSA_ANCHOR, h * Math.SQRT2 * Math.cos(theta), h * Math.SQRT2 * Math.sin(theta)),
        rotY: Math.PI / 2 - theta,
        scale: [0.6, 0.85, 0.6],
      };
    }),
    wall(0, -h, Math.PI, 9),
    wall(-h, 0, -Math.PI / 2, 9),
    wall(h, 0, Math.PI / 2, 9),
    wall(-3.5, h, 0, 2.6),
    wall(3.5, h, 0, 2.6),
  ];
}

export const REAL_FELIPE_CITY_LAYOUT: readonly ArchPlacement[] = [
  ...realFelipeLayoutAt(REAL_FELIPE_CITY_ANCHOR),
  ...santaRosaLayout(),
];

/** The villages of the quebrada (1879), on their own 320 m map (`tarapacaValley.ts`). Representative, not surveys. */
type Spot = { readonly x: number; readonly z: number };
const TARAPACA_HOUSES: ReadonlyArray<readonly [Spot, number, number, number, number, number]> = [
  // Quillahuasa, upstream: a few houses among the orchards.
  [TARAPACA_PLACES.quillahuasa, -12, 6, 6, 4.5, 1.1],
  [TARAPACA_PLACES.quillahuasa, 11, -6, 5.5, 4, 1.15],
  [TARAPACA_PLACES.quillahuasa, 8, -20, 5, 4, 0.5],
  // San Lorenzo, where the Chileans had their field hospital.
  [TARAPACA_PLACES.sanLorenzo, 15, 7, 6.5, 5, 1.0],
  [TARAPACA_PLACES.sanLorenzo, 8, 18, 5.5, 4.5, 0.9],
  // Huarasiña, at the mouth.
  [TARAPACA_PLACES.huarasina, -16, 10, 6, 4.5, 0.4],
  [TARAPACA_PLACES.huarasina, -22, -4, 5.5, 4, 1.3],
  [TARAPACA_PLACES.huarasina, 16, 2, 6, 4.5, 1.0],
];

export const TARAPACA_CITY_LAYOUT: readonly ArchPlacement[] = [
  // The packed plaza and main street: walkable, with the church closing the west end.
  { asset: 'apron', ...TARAPACA_CITY_ANCHOR, rotY: 0, scale: [0.6, 1, 0.5], lift: 0.02 },
  { asset: 'chapel', ...at(TARAPACA_CITY_ANCHOR, -18, -5), rotY: 0, scale: ONE },
  { asset: 'adobe_row', ...at(TARAPACA_CITY_ANCHOR, 2, -12.5), rotY: 0, scale: ONE },
  { asset: 'adobe_row', ...at(TARAPACA_CITY_ANCHOR, -4, 11), rotY: Math.PI, scale: ONE },
  { asset: 'corral_wall', ...at(TARAPACA_CITY_ANCHOR, 17, 9), rotY: Math.PI / 2, scale: [0.6, 1, 1] },
  { asset: 'chapel', ...at(TARAPACA_PLACES.sanLorenzo, -7, 13), rotY: 0.9, scale: [0.7, 0.8, 0.7] },
  ...TARAPACA_HOUSES.map(([place, dx, dz, w, d, rotY]): ArchPlacement => ({
    asset: 'adobe_house',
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
  // The packed street is walkable; the buildings are what block.
  { asset: 'apron', ...MIRAFLORES_CITY_ANCHOR, rotY: 0, scale: [0.8, 1, 0.6], lift: 0.02 },
  { asset: 'chapel', ...at(MIRAFLORES_CITY_ANCHOR, -19, -4), rotY: 0, scale: ONE },
  { asset: 'adobe_row', ...at(MIRAFLORES_CITY_ANCHOR, 0, -14), rotY: 0, scale: ONE },
  { asset: 'adobe_row', ...at(MIRAFLORES_CITY_ANCHOR, -8, 15), rotY: Math.PI, scale: ONE },
  { asset: 'well', ...at(MIRAFLORES_CITY_ANCHOR, -4, 2), rotY: 0, scale: ONE },
  // The mayor's house, a street east of the square, and the station beside the rails.
  { asset: 'adobe_house', ...at(MIRAFLORES_PLACES.schell, 0, -9), rotY: 0, scale: [1.4, 1.15, 1.3] },
  { asset: 'warehouse', ...at(MIRAFLORES_PLACES.estacion, 1, -7), rotY: 0, scale: ONE },
  // Barranco, sacked and burnt on the 14th.
  { asset: 'chapel', ...at(MIRAFLORES_BARRANCO_ANCHOR, -20, 0), rotY: 0, scale: ONE },
  { asset: 'adobe_row', ...at(MIRAFLORES_BARRANCO_ANCHOR, 4, -8), rotY: 0, scale: ONE },
  { asset: 'adobe_row', ...at(MIRAFLORES_BARRANCO_ANCHOR, 6, 12), rotY: Math.PI, scale: ONE },
];

/** Every solid piece blocks; the apron, the pier and the plaza floor stay walkable. */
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
