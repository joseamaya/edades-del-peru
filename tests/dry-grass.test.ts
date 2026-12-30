import { describe, expect, it } from 'vitest';
import { BURNT_REACH, planDryGrass } from '../src/model/defs/dryGrass';
import type { BurnPatch } from '../src/model/defs/hazards';
import { getMission } from '../src/campaign/defs/campaign';

const mission = getMission('m6b_guerra_civil')!;
const size = mission.map.size;
const patch = mission.layout!.hazards!.find((h): h is BurnPatch => h.kind === 'burn')!;
const reach = (x: number, z: number) => Math.hypot((x / size - patch.x) / patch.rx, (z / size - patch.z) / patch.rz);

describe('dry grass of Huanacu-pampa', () => {
  const tufts = planDryGrass(patch, size, 7, () => false);

  it('covers the ground the fire crosses, and no more', () => {
    expect(tufts.length).toBeGreaterThan(1200);
    expect(tufts.length).toBeLessThan(4000);
    for (const t of tufts) expect(reach(t.x, t.z)).toBeLessThan(BURNT_REACH);
  });

  it('is the same field every time for a seed', () => {
    expect(planDryGrass(patch, size, 7, () => false)).toEqual(tufts);
  });

  it('leaves taken ground bare', () => {
    const west = planDryGrass(patch, size, 7, (x) => x > patch.x * size);
    expect(west.length).toBeGreaterThan(0);
    for (const t of west) expect(t.x).toBeLessThanOrEqual(patch.x * size);
  });
});
