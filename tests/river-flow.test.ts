import { describe, expect, it } from 'vitest';
import { buildRiverFlowMap, RIVER_FLOW_SIZE } from '../src/rendering/riverFlow';
import { CARAL_RIVER } from '../src/model/defs/sites';

const MAP = 320;
const cell = MAP / RIVER_FLOW_SIZE;
const at = (map: Float32Array, x: number, z: number) => {
  const i = (Math.floor(z / cell) * RIVER_FLOW_SIZE + Math.floor(x / cell)) * 4;
  return { s: map[i]!, t: map[i + 1]!, mask: map[i + 2]! };
};

describe('river flow map', () => {
  // A straight river flowing south (+z) down x = 100.
  const map = buildRiverFlowMap(
    [
      [100, 0],
      [100, 100],
      [100, 200],
    ],
    5,
    MAP,
  );

  it('measures arc length downstream and the offset across, the right bank positive', () => {
    const a = at(map, 100.5, 50.5);
    const b = at(map, 100.5, 150.5);
    expect(b.s - a.s).toBeCloseTo(100, 0);
    // Looking down +z with y up, the right bank is -x.
    expect(at(map, 96, 80).t).toBeGreaterThan(3);
    expect(at(map, 104, 80).t).toBeLessThan(-3);
  });

  it('runs continuously across the joint between two segments', () => {
    const above = at(map, 100.5, 99);
    const below = at(map, 100.5, 101.5);
    expect(below.s - above.s).toBeGreaterThan(0);
    expect(below.s - above.s).toBeLessThan(4);
  });

  it('masks the channel and fades out past its half-width', () => {
    expect(at(map, 101, 60).mask).toBe(1);
    expect(at(map, 108, 60).mask).toBeGreaterThan(0);
    expect(at(map, 112, 60).mask).toBe(0);
    expect(at(map, 250, 60).mask).toBe(0);
  });

  it('flows down a tributary into the main river, measured from its own source', () => {
    // A stream flowing east (+x) along z = 60 into the river at x = 100.
    const joined = buildRiverFlowMap(
      [
        [100, 0],
        [100, 200],
      ],
      5,
      MAP,
      [
        [
          [20, 60],
          [100, 60],
        ],
      ],
    );
    const a = at(joined, 40.5, 60.5);
    const b = at(joined, 70.5, 60.5);
    expect(a.mask).toBe(1);
    expect(b.s - a.s).toBeCloseTo(30, 0);
    // Looking down +x with y up, the right bank is +z.
    expect(at(joined, 50.5, 64).t).toBeGreaterThan(3);
    // The main river is unchanged away from the confluence.
    expect(Math.abs(at(joined, 100.5, 150.5).s - 150)).toBeLessThan(1);
  });

  it('covers the whole Supe in Caral', () => {
    const supe = buildRiverFlowMap(CARAL_RIVER.path, CARAL_RIVER.halfWidth, MAP);
    for (const [x, z] of CARAL_RIVER.path) {
      if (x < 0 || z < 0 || x >= MAP || z >= MAP) continue;
      expect(at(supe, x, z).mask).toBeGreaterThan(0.99);
    }
  });
});
