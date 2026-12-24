import { describe, expect, it } from 'vitest';
import { duneCover, duneLevel, sandAt, siltState, type DunePatch } from '../src/model/defs/hazards';
import { farmYieldMultiplier } from '../src/model/defs/farmYield';
import { headlessMission } from './headless';

const DUNE: DunePatch = { kind: 'dunes', event: 'dunes', x: 0.5, z: 0.5, rx: 0.1, rz: 0.1, wind: { x: 1, z: 0 } };

describe('disaster patches', () => {
  it('walks a dune across its patch from where the wind blows', () => {
    const cover = (level: number, x: number) => duneCover(DUNE, 100, level, x, 50);
    expect(cover(0, 45)).toBe(0);
    expect(cover(0.5, 44)).toBeGreaterThan(0.9);
    expect(cover(0.5, 56)).toBeLessThan(0.05);
    expect(cover(1, 56)).toBeGreaterThan(0.9);
    expect(cover(1, 61), 'outside the patch').toBe(0);
  });

  it('gives the ground back once the sand is cleared', () => {
    expect(duneLevel({ dunes: 0.6 }, 'dunes')).toBeCloseTo(0.6);
    expect(duneLevel({ dunes: 0.6, dunes_cleared: 1 }, 'dunes')).toBe(0);
    expect(duneLevel({ dunes: 1 }, 'dunes_city')).toBe(0);
    expect(sandAt([DUNE], 100, { dunes: 1, dunes_cleared: 1 }, 50, 50)).toBe(0);
    expect(sandAt(undefined, 100, { dunes: 1 }, 50, 50)).toBe(0);
  });

  it('grows the crop of the mud and cuts it', () => {
    expect(siltState({ silt: 1, flood_crop: 0.5 }).crop).toBe(0.5);
    expect(siltState({ silt: 1, flood_crop: 1, flood_harvest: 1 }).crop).toBe(0);
  });

  it('smothers a field without quite killing it', () => {
    const field = { terrace: 0, moisture: 0, canal: 0 };
    expect(farmYieldMultiplier({ ...field, sand: 1 })).toBeCloseTo(0.2);
    expect(farmYieldMultiplier(field)).toBe(1);
  });

  it('takes the yield of the Moche fields under the sand and returns it with the clearing', () => {
    const game = headlessMission('m3_moche_recuay');
    const patch = game.missionLayout!.hazards!.find((h): h is DunePatch => h.kind === 'dunes')!;
    const at = { x: patch.x * game.settings.mapSize, z: patch.z * game.settings.mapSize };
    const before = game.farmYieldAt(at.x, at.z);
    game.startEnvironmentalEvent('dunes');
    for (let i = 0; i < 160; i++) game.updateEnvironment(1);
    expect(game.farmYieldAt(at.x, at.z)).toBeLessThan(before * 0.3);
    game.startEnvironmentalEvent('dunes_cleared');
    for (let i = 0; i < 15; i++) game.updateEnvironment(1);
    expect(game.farmYieldAt(at.x, at.z)).toBeCloseTo(before);
  });
});
