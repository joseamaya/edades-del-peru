import { describe, expect, it } from 'vitest';
import { getAuthoredSite } from '../src/model/defs/sites';
import { TERRAIN_PALETTES } from '../src/model/defs/terrainPalettes';
import { getMission } from '../src/campaign/defs/campaign';

describe('regional look', () => {
  it('lays the broad tone over every site with Caral-style relief shading', () => {
    for (const id of ['caral_site', 'chavin_site', 'moche_site', 'wari_site', 'tambotoco_site'] as const) {
      const shading = getAuthoredSite(id)?.terrain?.shading;
      expect(shading?.cavity, id).toBe(1);
      expect(shading?.broadTone, id).toBe(1);
    }
  });

  it('grades the Moche desert paler and less saturated, the Chavín valley warmer and richer', () => {
    const moche = TERRAIN_PALETTES.moche_coast.grade!;
    expect(moche.saturation).toBeLessThan(1);
    expect(moche.balance![2]).toBeGreaterThan(moche.balance![0]);
    const chavin = TERRAIN_PALETTES.chavin_valley.grade!;
    expect(chavin.saturation).toBeGreaterThan(1);
    expect(chavin.balance![0]).toBeGreaterThan(chavin.balance![2]);
  });

  it('lights Moche with an afternoon sun, not the near-horizon dusk', () => {
    const moche = getMission('m3_moche_recuay')!;
    expect(moche.timeOfDayValue).toBeGreaterThan(0.33);
  });
});
