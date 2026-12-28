import { RNG, weightedPick } from '../../util/rng';
import type { GeographicRegion, GroundCoverSpecies, HistoricalMapProfile } from './profiles';

/** Re-exported for consumers of the ground-cover planner. */
export type { GroundCoverSpecies };

export const GROUND_COVER_SPECIES: readonly GroundCoverSpecies[] = [
  'grass',
  'ichu',
  'fern',
  'pebble',
  'gravel',
  'shrub',
];

/** Hard cap shared by the renderer, tests and the benchmark. */
export const GROUND_COVER_INSTANCE_BUDGET = 16000;

export interface GroundCoverWeights {
  grass: number;
  dirt: number;
  sand: number;
  rock: number;
}

/** Terrain/material sample at a candidate point. */
export interface GroundCoverSample {
  height: number;
  slope: number;
  moisture: number;
  beach: boolean;
  weights: GroundCoverWeights;
}

/** Terrain queries the ground-cover planner needs (satisfied by `Terrain`; fake in tests). */
export interface GroundCoverQuery {
  size: number;
  getHeight(x: number, z: number): number;
  getSlope(x: number, z: number): number;
  getMoisture(x: number, z: number): number;
  isWater(x: number, z: number): boolean;
  isBeach(x: number, z: number): boolean;
  getSplatWeights(x: number, z: number): GroundCoverWeights;
  /** Buildings, fields, roads, reserved site footprints and other keep-outs. */
  isExcluded(x: number, z: number): boolean;
}

export interface GroundCoverPlacement {
  species: GroundCoverSpecies;
  x: number;
  z: number;
  rotY: number;
  scale: number;
}

/**
 * Relative presence of each species per geographic region. Low shrubs (`shrub`) are opt-in per mission
 * (`vegetation.groundCoverWeights`), so the regions keep their former mix until their model pass.
 */
const REGION_WEIGHTS: Record<GeographicRegion, Record<GroundCoverSpecies, number>> = {
  north_coast: { grass: 0.9, ichu: 0, fern: 0, pebble: 0.9, gravel: 0.7, shrub: 0 },
  central_coast: { grass: 1.0, ichu: 0, fern: 0, pebble: 0.7, gravel: 0.5, shrub: 0 },
  south_coast: { grass: 0.35, ichu: 0, fern: 0, pebble: 1.2, gravel: 1.0, shrub: 0 },
  andean_valley: { grass: 1.1, ichu: 0.5, fern: 0, pebble: 0.35, gravel: 0.3, shrub: 0 },
  high_andes: { grass: 0.45, ichu: 1.3, fern: 0, pebble: 0.6, gravel: 0.5, shrub: 0 },
  altiplano: { grass: 0.6, ichu: 1.2, fern: 0, pebble: 0.4, gravel: 0.35, shrub: 0 },
  amazon: { grass: 0.7, ichu: 0, fern: 1.2, pebble: 0.15, gravel: 0.1, shrub: 0 },
};

const SCALE_RANGE: Record<GroundCoverSpecies, readonly [number, number]> = {
  grass: [0.75, 1.25],
  ichu: [0.8, 1.35],
  fern: [0.8, 1.2],
  pebble: [0.6, 1.4],
  gravel: [0.5, 1.2],
  shrub: [0.7, 1.35],
};

const STONES: ReadonlySet<GroundCoverSpecies> = new Set(['pebble', 'gravel']);
/** Presence of scrub where the valley's grass does not reach. */
const SCRUB = 0.22;

/** Per-species habitat weight at a sample (0 = never place). */
function habitatWeight(id: GroundCoverSpecies, s: GroundCoverSample, vegetation: number): number {
  const w = s.weights;
  const dry = 1 - s.moisture;
  const flat = Math.max(0, 1 - s.slope * 1.15);
  switch (id) {
    case 'grass':
      return (
        (w.grass + w.dirt * 0.2 + Math.max(0, s.moisture - 0.3) * 0.9) *
        (0.35 + s.moisture * 1.1) *
        (0.4 + vegetation) *
        flat
      );
    case 'ichu':
      return (w.grass * 0.85 + w.rock * 0.25) * (0.5 + dry * 0.7) * (0.5 + vegetation * 0.5) * flat;
    case 'fern':
      return w.grass * (0.2 + s.moisture * 1.4) * (0.2 + vegetation) * flat;
    case 'pebble':
      return (w.sand * 1.2 + w.rock * 0.9 + (s.beach ? 0.8 : 0)) * (0.7 + s.slope * 0.6);
    case 'gravel':
      return (w.sand * 0.8 + w.rock * 1.1 + w.dirt * 0.25) * (0.6 + s.slope * 0.8);
    case 'shrub':
      // Valley scrub (field margins, ditch and river banks): it needs the valley's grass and its water table.
      // Never on the beach, the sand or the dry terrace and desert, where only stones and achupallas belong.
      if (s.beach || w.grass < 0.35 || w.sand > 0.25 || s.moisture < 0.3) return 0;
      return (w.grass * 0.8 + w.dirt * 0.3) * (0.3 + s.moisture) * flat * flat;
  }
}

const lattice = (x: number, z: number): number => {
  const v = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Smooth 0..1 noise over the ground, one hill per unit. */
function patchNoise(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const u = fx * fx * (3 - 2 * fx);
  const v = fz * fz * (3 - 2 * fz);
  const top = lattice(ix, iz) * (1 - u) + lattice(ix + 1, iz) * u;
  const bottom = lattice(ix, iz + 1) * (1 - u) + lattice(ix + 1, iz + 1) * u;
  return top * (1 - v) + bottom * v;
}

/** Metres of bank that open water keeps green. */
const BANK_REACH = [3, 7, 12] as const;

/** 1 at the water's edge, falling to 0 past the bank. */
function bankAt(query: Pick<GroundCoverQuery, 'isWater' | 'size'>, x: number, z: number): number {
  for (let r = 0; r < BANK_REACH.length; r++)
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + r * 0.4;
      const px = x + Math.cos(a) * BANK_REACH[r]!;
      const pz = z + Math.sin(a) * BANK_REACH[r]!;
      if (px < 0 || pz < 0 || px > query.size || pz > query.size) continue;
      if (query.isWater(px, pz)) return 1 - r / BANK_REACH.length;
    }
  return 0;
}

/** How thick the wild plants stand at a point (0 bare .. 1 the heart of a patch). */
export function wildPatch(x: number, z: number, seed: number): number {
  const o = (seed % 97) * 3.7;
  const broad = patchNoise(x / 17 + o, z / 17 - o);
  const fine = patchNoise(x / 4.5 - o, z / 4.5 + o);
  return clamp01((broad * 0.55 + fine * 0.45 - 0.4) / 0.26);
}

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/** Target instance count before the hard budget cap. */
export function groundCoverCount(size: number, vegetation: number, budget: number): number {
  return Math.min(budget, Math.round(size * size * 0.55 * (0.4 + vegetation * 0.6)));
}

/**
 * Deterministic low ground cover: tufts, ferns and gravel on terrain whose
 * material weights and moisture make it suitable. Pure (same seed + profile +
 * query → same placements), so it can be unit-tested headless.
 */
export function planGroundCover(
  profile: Pick<HistoricalMapProfile, 'region' | 'vegetation'>,
  seed: number,
  count: number,
  query: GroundCoverQuery,
): GroundCoverPlacement[] {
  const rng = new RNG((seed * 2654435761 + 0x7f4a7c15) >>> 0);
  const region = { ...REGION_WEIGHTS[profile.region] };
  for (const id of GROUND_COVER_SPECIES) {
    const value = profile.vegetation.groundCoverWeights?.[id];
    if (value !== undefined) region[id] = value;
  }
  const vegetation = profile.vegetation.density;
  const wild = profile.vegetation.wild;
  const target = Math.max(0, Math.floor(count));
  const out: GroundCoverPlacement[] = [];
  let tries = 0;
  while (out.length < target && tries++ < target * 6) {
    const x = rng.range(2, query.size - 2);
    const z = rng.range(2, query.size - 2);
    if (query.isWater(x, z) || query.isExcluded(x, z)) continue;
    const sample: GroundCoverSample = {
      height: query.getHeight(x, z),
      slope: query.getSlope(x, z),
      moisture: query.getMoisture(x, z),
      beach: query.isBeach(x, z),
      weights: query.getSplatWeights(x, z),
    };
    if (sample.slope > 0.85 || sample.weights.dirt > 0.65) continue;
    // Plants gather in patches and along the banks; between patches the ground stays open (stones keep their scatter).
    // Inland, the strip the terrain calls a beach is a riverbank: it is where the scrub grows.
    const shore = sample.beach && !wild?.highland;
    const bank = wild && !shore ? bankAt(query, x, z) : 0;
    const patch = wild ? Math.max(wildPatch(x, z, seed), bank * 0.85) : 1;
    const options: Array<[GroundCoverSpecies, number]> = [];
    let even = 0;
    let patched = 0;
    for (const id of GROUND_COVER_SPECIES) {
      const base = region[id];
      if (base <= 0) continue;
      let weight = base * habitatWeight(id, sample, vegetation);
      even += weight;
      if (wild && !STONES.has(id)) {
        if (id === 'shrub' && weight === 0 && !shore && (wild.dryScrub || bank > 0))
          weight = base * SCRUB * Math.max(0, 1 - sample.slope);
        weight *= patch * (1 + bank * (id === 'shrub' ? 12 : 1.5));
      }
      patched += weight;
      if (weight > 0.001) options.push([id, weight]);
    }
    // Thin ground stays thin: without this the stones would take every place the plants leave.
    if (wild && rng.float() * even > patched) continue;
    const id = weightedPick(rng, options);
    if (!id) continue;
    if (wild && !STONES.has(id)) {
      const [min, max] = SCALE_RANGE[id];
      const vigour = 0.7 + 0.35 * patch + 0.2 * bank;
      out.push({ species: id, x, z, rotY: rng.range(0, Math.PI * 2), scale: rng.range(min, max) * vigour });
      if (id === 'shrub') continue;
      // Grass seeds beside its parent: a tussock with smaller tufts round it, never one tuft alone in a grid.
      const brood = Math.round(1 + rng.float() * (1.5 + 3 * patch));
      for (let i = 0; i < brood && out.length < target; i++) {
        const a = rng.range(0, Math.PI * 2);
        const r = rng.range(0.3, 1.15);
        const px = x + Math.cos(a) * r;
        const pz = z + Math.sin(a) * r;
        if (query.isWater(px, pz) || query.isExcluded(px, pz)) continue;
        const scale = rng.range(min, max) * vigour * rng.range(0.55, 0.95);
        out.push({ species: id, x: px, z: pz, rotY: rng.range(0, Math.PI * 2), scale });
      }
      continue;
    }
    const [min, max] = SCALE_RANGE[id];
    out.push({ species: id, x, z, rotY: rng.range(0, Math.PI * 2), scale: rng.range(min, max) });
  }
  return out;
}
