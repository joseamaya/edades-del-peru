import { describe, expect, it } from 'vitest';
import { buildRiverFlowMap, RIVER_FLOW_SIZE } from '../src/rendering/riverFlow';
import { CARAL_RIVER } from '../src/model/defs/sites';
import { CHAVIN_MAP_SIZE, CHAVIN_STRETCH, chavinLength } from '../src/model/defs/chavinCity';
import { CHAVIN_MOSNA_PATH, CHAVIN_RIVER_HALF_WIDTH, CHAVIN_WACHEQSA_PATH } from '../src/model/defs/chavinHeightmap';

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

  it('meets the main river with the same arc length, so the ripples do not tear at the confluence', () => {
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
    // The tributary's mouth reads 60, where it joins; a few metres up it, a little less.
    expect(Math.abs(at(joined, 90.5, 60.5).s - 50)).toBeLessThan(2);
    // Down the tributary's centreline and on into the main river, the arc length only ever creeps forward.
    let previous = at(joined, 60.5, 60.5).s;
    for (let x = 60.5 + cell; x < 101; x += cell) {
      const s = at(joined, x, 60.5).s;
      expect(s - previous).toBeGreaterThanOrEqual(0);
      expect(s - previous).toBeLessThan(3);
      previous = s;
    }
  });

  it('joins the Wacheqsa into the Mosna in Chavín without a seam', () => {
    const scale = (line: typeof CHAVIN_MOSNA_PATH) =>
      line.map(([x, z]): [number, number] => [x * CHAVIN_STRETCH, z * CHAVIN_STRETCH]);
    const half = chavinLength(CHAVIN_RIVER_HALF_WIDTH);
    const map = buildRiverFlowMap(scale(CHAVIN_MOSNA_PATH), half, CHAVIN_MAP_SIZE, [scale(CHAVIN_WACHEQSA_PATH)]);
    const mouth = scale(CHAVIN_WACHEQSA_PATH).at(-1)!;
    const c = CHAVIN_MAP_SIZE / RIVER_FLOW_SIZE;
    const idx = (x: number, z: number) => (Math.floor(z / c) * RIVER_FLOW_SIZE + Math.floor(x / c)) * 4;
    let worst = 0;
    for (let dz = -12; dz <= 12; dz += c) {
      for (let dx = -12; dx <= 12; dx += c) {
        const x = mouth[0] + dx;
        const z = mouth[1] + dz;
        const k = idx(x, z);
        const kr = idx(x + c, z);
        if (map[k + 2]! < 0.5 || map[kr + 2]! < 0.5) continue;
        worst = Math.max(worst, Math.abs(map[kr]! - map[k]!));
      }
    }
    // Measured from its own source the step was the Wacheqsa's whole length (about 190 m). What is left is the
    // angle it enters at (the nearest centreline swaps over a few metres up or down the Mosna), which the
    // water shader's seam guard absorbs.
    expect(worst).toBeLessThan(25);
  });

  it('covers the whole Supe in Caral', () => {
    const supe = buildRiverFlowMap(CARAL_RIVER.path, CARAL_RIVER.halfWidth, MAP);
    for (const [x, z] of CARAL_RIVER.path) {
      if (x < 0 || z < 0 || x >= MAP || z >= MAP) continue;
      expect(at(supe, x, z).mask).toBeGreaterThan(0.99);
    }
  });
});
