import { describe, expect, it } from 'vitest';
import { buildReliefAttribute } from '../src/rendering/terrainRelief';

describe('terrain relief shading data', () => {
  const res = 20;
  const n = res + 1;
  const flat = (h: number) => new Float32Array(n * n).fill(h);

  it('is zero on flat ground and without a river', () => {
    const data = buildReliefAttribute(flat(5), res, 20, 2.2);
    expect(Math.max(...data.map(Math.abs))).toBe(0);
  });

  it('marks a gully negative and a crest positive', () => {
    const heights = flat(5);
    heights[10 * n + 10] = 3; // a pit in the middle
    heights[3 * n + 3] = 7; // a knob
    const data = buildReliefAttribute(heights, res, 20, 2.2);
    expect(data[(10 * n + 10) * 2]).toBeLessThan(-1);
    expect(data[(3 * n + 3) * 2]).toBeGreaterThan(1);
  });

  it('wets the low banks of the river only', () => {
    const heights = flat(2.6);
    for (let z = 0; z < n; z++) heights[z * n + 19] = 8; // a high terrace far from the river
    const river = {
      path: [
        [5, 0],
        [5, 20],
      ] as [number, number][],
      halfWidth: 1,
    };
    const data = buildReliefAttribute(heights, res, 20, 2.2, river);
    expect(data[(10 * n + 4) * 2 + 1]).toBeGreaterThan(0.9); // on the bank
    expect(data[(10 * n + 19) * 2 + 1]).toBe(0); // up on the terrace
  });
});
