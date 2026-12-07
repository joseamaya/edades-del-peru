import { describe, expect, it } from 'vitest';
import { foliageTintFor } from '../src/rendering/TreeInstances';
import { TERRAIN_PALETTES } from '../src/model/defs/terrainPalettes';
import { MAP_PROFILES } from '../src/model/defs/profiles';

describe('ground and foliage variety', () => {
  it('gives every tree its own deterministic canopy tint around the region', () => {
    const region = [0.9, 1.0, 0.9] as const;
    const a = foliageTintFor(10.5, 20.25, region);
    expect(foliageTintFor(10.5, 20.25, region).equals(a)).toBe(true);
    const tints = Array.from({ length: 40 }, (_, i) => foliageTintFor(i * 3.7, i * 5.3, region).g);
    expect(Math.max(...tints) - Math.min(...tints)).toBeGreaterThan(0.12);
    for (const g of tints) expect(g).toBeGreaterThan(0.8);
  });

  it('grades the mustard palettes and leaves Caral as authored', () => {
    for (const id of ['high_andes', 'north_coast', 'central_coast', 'south_coast'] as const) {
      const b = TERRAIN_PALETTES[id].grade?.balance;
      expect(b?.[2], id).toBeGreaterThan(1);
    }
    expect(TERRAIN_PALETTES.caral.grade).toBeUndefined();
    expect(TERRAIN_PALETTES.caral.foliage).toBeUndefined();
    // Coasts, valleys and the montaña tint their trees differently.
    expect(TERRAIN_PALETTES.amazon.foliage).not.toEqual(TERRAIN_PALETTES.south_coast.foliage);
    expect(TERRAIN_PALETTES.high_andes.foliage).not.toEqual(TERRAIN_PALETTES.andean_valley.foliage);
  });

  it('plants native trees by default: no conifers and no generic crowns outside the Amazon', () => {
    for (const [id, profile] of Object.entries(MAP_PROFILES)) {
      expect(profile.vegetation.variants.needle ?? 0, id).toBe(0);
      if (id !== 'amazon') expect(profile.vegetation.variants.broad ?? 0, id).toBe(0);
    }
  });
});
