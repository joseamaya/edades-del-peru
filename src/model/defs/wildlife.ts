import type { MapType } from '../../core/types';
import { scatterAmbient, type AmbientPlacement, type AmbientSample } from './scatter';
import type { AmbientQuery } from './ambientQuery';
import type { GeographicRegion } from './profiles';
import type { ModelAssetId, RigModelChoice } from './modelAssets';

/**
 * Ambient Peruvian fauna (visual only): llamas, alpacas and vicuñas graze the highlands,
 * condors soar over the Andes and pelicans work the coast. No entities, no
 * obstacles, no gameplay — placed deterministically from the map seed.
 *
 * Deer and riparian birds (documented for the Supe riparian forest, Shady; the bird species is
 * not named, so the model is a generic small bird) are only placed by the Caral valley plan
 * (`planCaralValleyFauna`), never by the regional scatter.
 */
export type SpeciesId = 'llama' | 'alpaca' | 'vicuna' | 'condor' | 'pelican' | 'deer' | 'riparian_bird';

export const SPECIES_IDS: SpeciesId[] = ['llama', 'alpaca', 'vicuna', 'condor', 'pelican', 'deer', 'riparian_bird'];

export type WildlifeSpawn = AmbientPlacement<SpeciesId>;

/**
 * Rigged fauna for a species, or `null` to keep the procedural model.
 * The llama is the #109 pilot (`scripts/blender/build_llama.py`) and the alpaca its short, woolly companion
 * (`build_alpaca.py`); the vicuña, condor and pelican have their own project models (`build_vicuna.py`,
 * `build_condor.py`, `build_pelican.py`). `huntModelChoice` gives the hunt herds the project vicuña/deer; the
 * ambient deer keeps the Caral kit and every template stays as the fallback.
 */
export function wildlifeModelChoice(id: SpeciesId): RigModelChoice | null {
  if (id === 'llama') return { asset: 'llama' };
  if (id === 'alpaca') return { asset: 'alpaca' };
  if (id === 'vicuna') return { asset: 'vicuna' };
  if (id === 'condor') return { asset: 'condor' };
  if (id === 'pelican') return { asset: 'pelican' };
  return null;
}

export type HuntSpecies = Extract<SpeciesId, 'vicuna' | 'deer'>;

/**
 * Rigged model for a hunt herd animal. The ambient deer is not mapped here: the Caral valley plan draws its
 * documented deer with the `caral_deer.glb` kit, while the hunt herds use the project deer.
 */
export function huntModelChoice(species: HuntSpecies): RigModelChoice | null {
  return wildlifeModelChoice(species) ?? (species === 'deer' ? { asset: 'deer' } : null);
}

/**
 * A mission's own fauna, when the region's defaults misplace it: Chavín's and Wari's valleys sit below the
 * puna, so their hunt is deer, not vicuña, and the domestic or puna camelids are thinned out of the scatter.
 */
export interface FaunaOverride {
  /** Hunt-herd species for every hunt node on the map. */
  hunt?: HuntSpecies;
  /** Per-species weights replacing the region's (0 removes a species). */
  weights?: Partial<Record<SpeciesId, number>>;
}

/** Rigged assets the hunt herds of a map type can spawn (preloaded at boot). */
export function huntModelAssetIds(mapType: MapType, hunt?: HuntSpecies): ModelAssetId[] {
  const choice = huntModelChoice(hunt ?? huntSpeciesFor(mapType));
  return choice ? [choice.asset] : [];
}

/** Coast/jungle reuse the Caral deer as an inferred game abstraction; the highlands use the vicuña. */
export function huntSpeciesFor(mapType: MapType): HuntSpecies {
  switch (mapType) {
    case 'andes':
    case 'altiplano':
      return 'vicuna';
    case 'coast':
    case 'jungle':
      return 'deer';
  }
}

/** Base presence of each species per geographic region. */
const REGION_WEIGHTS: Record<GeographicRegion, Record<SpeciesId, number>> = {
  north_coast: { pelican: 1.2, llama: 0.2, alpaca: 0, vicuna: 0, condor: 0, deer: 0, riparian_bird: 0 },
  central_coast: { pelican: 1.0, llama: 0.3, alpaca: 0, vicuna: 0, condor: 0, deer: 0, riparian_bird: 0 },
  south_coast: { pelican: 0.8, llama: 0.3, alpaca: 0, vicuna: 0, condor: 0.5, deer: 0, riparian_bird: 0 },
  andean_valley: { pelican: 0, llama: 0.7, alpaca: 0.5, vicuna: 0.4, condor: 0.6, deer: 0, riparian_bird: 0 },
  high_andes: { pelican: 0, llama: 0.6, alpaca: 0.6, vicuna: 1.2, condor: 1.0, deer: 0, riparian_bird: 0 },
  altiplano: { pelican: 0, llama: 0.8, alpaca: 0.8, vicuna: 0.8, condor: 0.4, deer: 0, riparian_bird: 0 },
  amazon: { pelican: 0, llama: 0, alpaca: 0, vicuna: 0, condor: 0.2, deer: 0, riparian_bird: 0 },
};

/** How many fauna a region carries (kept small: one mesh per animal). */
const REGION_COUNT: Record<GeographicRegion, number> = {
  north_coast: 10,
  central_coast: 10,
  south_coast: 9,
  andean_valley: 10,
  high_andes: 12,
  altiplano: 12,
  amazon: 4,
};

export function faunaCountFor(region: GeographicRegion): number {
  return REGION_COUNT[region];
}

/** Rigged assets a region can spawn (preloaded before the wildlife planner runs). */
export function wildlifeModelAssetIds(
  region: GeographicRegion,
  weights?: Partial<Record<SpeciesId, number>>,
): ModelAssetId[] {
  const ids = new Set<ModelAssetId>();
  const merged = { ...REGION_WEIGHTS[region], ...weights };
  for (const id of SPECIES_IDS) {
    if (merged[id] <= 0) continue;
    const choice = wildlifeModelChoice(id);
    if (choice) ids.add(choice.asset);
  }
  return [...ids];
}

/** Habitats are separated by altitude and water: pelicans on the shore, camelids on the puna. */
function suitability(id: SpeciesId, s: AmbientSample): number {
  switch (id) {
    case 'pelican':
      // `nearWater` is the reliable shore test; `isBeach` alone is a thin strip
      return s.nearWater ? 1.6 : s.beach ? 1.4 : 0;
    case 'llama':
      return s.height > 2 ? 1 : 0;
    // The alpaca likes the wet puna grass a little higher than the llama's valley floor.
    case 'alpaca':
      return s.height > 2.5 ? 1 : 0;
    case 'vicuna':
      return s.height > 4 ? 1.2 : 0;
    case 'condor':
      return s.height > 5 ? 1.3 : 0;
    case 'deer':
    case 'riparian_bird':
      return 0;
  }
}

/** Deterministic fauna placement (unit-tested with a fake query). */
export function planWildlife(
  region: GeographicRegion,
  seed: number,
  size: number,
  count: number,
  query: AmbientQuery,
  override?: Partial<Record<SpeciesId, number>>,
): WildlifeSpawn[] {
  const weights = { ...REGION_WEIGHTS[region], ...override };
  return scatterAmbient<SpeciesId>({
    seed,
    size,
    count,
    guard: 8,
    scaleRange: [0.9, 1.15],
    query,
    optionsFor: (s) => {
      const options: Array<[SpeciesId, number]> = [];
      for (const id of SPECIES_IDS) {
        const base = weights[id];
        if (base > 0) options.push([id, base * suitability(id, s)]);
      }
      return options;
    },
  });
}
