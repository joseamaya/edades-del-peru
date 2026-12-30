import { describe, it, expect } from 'vitest';
import { SKIRT_RINGS, buildBorderGrid, skirtLift, skirtSea, skirtWave } from '../src/rendering/terrainSkirt';

describe('terrain apron', () => {
  it('rises to a land ridge and falls back to the horizon', () => {
    expect(skirtLift(0, 0, 0)).toBe(0);
    const lifts = SKIRT_RINGS.map((t) => skirtLift(t, 0, 0));
    expect(Math.max(...lifts)).toBeGreaterThan(1);
    expect(lifts[lifts.length - 1]).toBeCloseTo(0, 5);
  });

  it('keeps the sea edge below the water instead of building a ridge', () => {
    for (const t of [0, ...SKIRT_RINGS, 1]) expect(skirtLift(t, 0, 1)).toBeLessThanOrEqual(0);
  });

  it('carries the ground past the border mirrored, from the border itself', () => {
    const size = 40;
    const grid = buildBorderGrid(size, 20, () => false);
    const at = (x: number, z: number) => {
      const i = grid.source.findIndex((_, k) => grid.ground[k * 2] === x && grid.ground[k * 2 + 1] === z);
      return { source: grid.source[i], flip: [grid.flip[i * 2], grid.flip[i * 2 + 1]] };
    };
    expect(at(0, 10).source, 'the border keeps the map vertex').toBe(5 * 21);
    expect(at(-10, 10), '10 m out is the ground 10 m in, its slope turned').toEqual({
      source: 5 * 21 + 5,
      flip: [-1, 1],
    });
    expect(Math.max(...grid.index)).toBeLessThan(grid.source.length);
    for (let i = 0; i < grid.index.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => grid.index[i + k]!);
      const [ax, az, bx, bz, cx, cz] = [a, b, c].flatMap((v) => [grid.ground[v! * 2]!, grid.ground[v! * 2 + 1]!]);
      const up = (bz! - az!) * (cx! - ax!) - (bx! - ax!) * (cz! - az!);
      expect(up, 'faces the sky').toBeGreaterThan(0);
      const mid = [(ax! + bx! + cx!) / 3, (az! + bz! + cz!) / 3];
      expect(mid.some((v) => v < 0 || v > size)).toBe(true);
    }
  });

  it('runs the sea bed on past the border instead of raising a second beach', () => {
    const grid = buildBorderGrid(40, 20, (i) => i % 21 === 0);
    for (let i = 0; i < grid.source.length; i++) {
      if (grid.ground[i * 2]! < 0) expect(grid.source[i]! % 21).toBe(0);
    }
  });

  it('treats the west edge as sea on coastal maps and as land inland', () => {
    expect(skirtSea(0)).toBe(1);
    expect(skirtSea(40)).toBe(0);
    expect(skirtSea(28)).toBeGreaterThan(0);
    expect(skirtSea(28)).toBeLessThan(1);
    expect(skirtSea(0, false)).toBe(0);
  });

  it('keeps the relief wave deterministic and bounded', () => {
    expect(skirtWave(12, 34)).toBe(skirtWave(12, 34));
    for (const [x, z] of [
      [0, 0],
      [128, 256],
      [-512, 1200],
    ]) {
      expect(Math.abs(skirtWave(x!, z!))).toBeLessThanOrEqual(1);
    }
  });
});
