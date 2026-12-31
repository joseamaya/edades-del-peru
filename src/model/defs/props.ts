import { scatterAmbient, type AmbientPlacement, type AmbientSample } from './scatter';
import type { AmbientQuery } from './ambientQuery';
import type { GeographicRegion } from './profiles';
import { RNG } from '../../util/rng';

/**
 * Scatter props (visual only): desert cacti, wetland totora, rock clusters, shrubs, and the Supe
 * riverbank canes (caña brava, carrizo; documented in docs/historia/campanas/caral.md) and the dune
 * achupallas (Tillandsia), which only the Caral valley plan places.
 */
export type PropId = 'cactus' | 'totora' | 'rock' | 'shrub' | 'cana_brava' | 'carrizo' | 'achupalla';

export const PROP_IDS: PropId[] = ['cactus', 'totora', 'rock', 'shrub', 'cana_brava', 'carrizo', 'achupalla'];

export type PropPlacement = AmbientPlacement<PropId>;

/** Base presence of each prop per geographic region. */
const REGION_WEIGHTS: Record<GeographicRegion, Record<PropId, number>> = {
  north_coast: { rock: 0.5, shrub: 0.5, cactus: 0.8, totora: 0.4, cana_brava: 0, carrizo: 0, achupalla: 0 },
  central_coast: { rock: 0.6, shrub: 0.5, cactus: 0.5, totora: 0.6, cana_brava: 0, carrizo: 0, achupalla: 0 },
  south_coast: { rock: 0.8, shrub: 0.3, cactus: 1.2, totora: 0.2, cana_brava: 0, carrizo: 0, achupalla: 0 },
  andean_valley: { rock: 0.6, shrub: 0.9, cactus: 0.4, totora: 0, cana_brava: 0, carrizo: 0, achupalla: 0 },
  high_andes: { rock: 1.0, shrub: 0.5, cactus: 0.3, totora: 0, cana_brava: 0, carrizo: 0, achupalla: 0 },
  altiplano: { rock: 0.7, shrub: 0.4, cactus: 0.3, totora: 0.7, cana_brava: 0, carrizo: 0, achupalla: 0 },
  amazon: { rock: 0.3, shrub: 0.8, cactus: 0, totora: 0, cana_brava: 0, carrizo: 0, achupalla: 0 },
};

/** How suitable the ground is for a prop (0 = never place). */
function suitability(id: PropId, s: AmbientSample): number {
  const wet = s.moisture;
  const dry = 1 - s.moisture;
  switch (id) {
    case 'cactus':
      return dry * 1.5 * (s.slope > 0.5 ? 0.3 : 1);
    case 'totora':
      return (s.beach ? 1.4 : 0) + wet * 0.8;
    case 'rock':
      return 0.4 + s.slope * 1.6;
    case 'shrub':
      return 0.3 + wet * 0.9;
    case 'cana_brava':
    case 'carrizo':
    case 'achupalla':
      return 0;
  }
}

/** How many props a map of `mapSize` carries. */
export function propCountFor(mapSize: number): number {
  return Math.round((mapSize * mapSize) / 1100);
}

/**
 * Clumps of totora along a lake: from knee-deep water to the wet ground beside it, in stands with open shore between
 * them. `depth` is how far the ground lies under the water (negative above it).
 */
export function planReeds(
  seed: number,
  beds: readonly { x: number; z: number; rx: number; rz: number; count: number }[],
  depth: (x: number, z: number) => number,
): PropPlacement[] {
  const rng = new RNG((seed * 2654435761 + 97) >>> 0);
  const out: PropPlacement[] = [];
  for (const bed of beds) {
    let placed = 0;
    for (let attempt = 0; attempt < bed.count * 40 && placed < bed.count; attempt++) {
      const x = bed.x + rng.range(-bed.rx, bed.rx);
      const z = bed.z + rng.range(-bed.rz, bed.rz);
      const under = depth(x, z);
      if (under > 0.75 || under < -0.75) continue;
      const stand = Math.sin(x * 0.19 + 1.1) * Math.sin(z * 0.23 + 0.4) + 0.5 * Math.sin((x + z) * 0.31);
      if (stand < -0.25) continue;
      out.push({ id: 'totora', x, z, rotY: rng.range(0, Math.PI * 2), scale: rng.range(0.8, 1.35) });
      placed++;
    }
  }
  return out;
}

/** Deterministic prop scatter (unit-tested with a fake query). */
export function planProps(
  region: GeographicRegion,
  seed: number,
  size: number,
  count: number,
  query: AmbientQuery,
): PropPlacement[] {
  const weights = REGION_WEIGHTS[region];
  return scatterAmbient<PropId>({
    seed,
    size,
    count,
    guard: 6,
    scaleRange: [0.8, 1.25],
    query,
    optionsFor: (s) => {
      const options: Array<[PropId, number]> = [];
      for (const id of PROP_IDS) {
        const base = weights[id];
        if (base > 0) options.push([id, base * suitability(id, s)]);
      }
      return options;
    },
  });
}
