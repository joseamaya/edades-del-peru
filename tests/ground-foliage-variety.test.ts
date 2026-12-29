import { describe, expect, it } from 'vitest';
import { foliageTintFor } from '../src/rendering/TreeInstances';
import { TERRAIN_PALETTES } from '../src/model/defs/terrainPalettes';
import { MAP_PROFILES } from '../src/model/defs/profiles';
import { AUTHORED_SITES } from '../src/model/defs/sites';
import { TerrainData } from '../src/sim/TerrainData';
import { buildTerrainSplat } from '../src/rendering/terrainSplat';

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

  it('dries the turf painted on the desert coast into sand, keeping green on the banks and plots', () => {
    const site = AUTHORED_SITES.lima_site;
    expect(site.terrain.dryGround).toBeDefined();
    // Lima's painted coast, dried at the strength Chan Chan used before it painted its own desert. Lima's
    // river keeps more green banks than the old Chan Chan paint had, so the turf loses some 50 %, not more.
    const strong = { amount: 0.85, sand: 0.9, dirt: 0.7, wetBand: 0.4 };
    const data = new TerrainData(256, 128, 777, MAP_PROFILES.central_coast, undefined, site);
    const mean = (dry: typeof site.terrain.dryGround) => {
      const { data: w } = buildTerrainSplat(data, MAP_PROFILES.central_coast, { size: 128, seed: 777, dryGround: dry });
      const acc = [0, 0, 0, 0];
      for (let i = 0; i < w.length; i += 4) for (let c = 0; c < 4; c++) acc[c]! += w[i + c]! / 255;
      return acc.map((v) => v / (w.length / 4));
    };
    const painted = mean(undefined);
    const dried = mean(strong);
    expect(dried[0]).toBeLessThan(painted[0]! * 0.55);
    expect(dried[0]).toBeGreaterThan(0.05);
    expect(dried[2]).toBeGreaterThan(painted[2]! + 0.2);
    expect(AUTHORED_SITES.miraflores_site.terrain.dryGround).toBeDefined();
    // Arica and Tarapacá take the Atacama's own palette, which has no turf to dry.
    for (const id of ['arica_site', 'tarapaca_site'] as const) {
      expect(AUTHORED_SITES[id].terrain.palette, id).toBe('atacama');
    }
    // Caral, Moche and Chan Chan paint their own desert, plots and banks: no blanket drying.
    for (const id of ['caral_site', 'moche_site', 'chimu_site'] as const) {
      expect(AUTHORED_SITES[id].terrain.dryGround, id).toBeUndefined();
    }
  });
});
