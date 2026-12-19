import { describe, expect, it } from 'vitest';
import { buildTerrainNoiseData, TERRAIN_NOISE_GLSL, TERRAIN_NOISE_SIZE } from '../src/rendering/terrainNoise';

describe('terrain noise texture', () => {
  const data = buildTerrainNoiseData();
  const n = TERRAIN_NOISE_SIZE;
  const at = (x: number, y: number) => data[(((y % n) + n) % n) * n + (((x % n) + n) % n)];

  it('is deterministic', () => {
    expect(buildTerrainNoiseData()).toEqual(data);
  });

  it('fills the byte range around the middle, like the fbm it replaces', () => {
    let sum = 0;
    let min = 255;
    let max = 0;
    for (const v of data) {
      sum += v;
      min = Math.min(min, v);
      max = Math.max(max, v);
    }
    const mean = sum / data.length;
    expect(mean).toBeGreaterThan(110);
    expect(mean).toBeLessThan(145);
    expect(min).toBeLessThan(50);
    expect(max).toBeGreaterThan(205);
  });

  it('tiles without a seam: steps across the wrap are no larger than steps inside', () => {
    let inside = 0;
    let wrap = 0;
    for (let i = 0; i < n; i++) {
      inside = Math.max(inside, Math.abs(at(n - 2, i) - at(n - 1, i)), Math.abs(at(i, n - 2) - at(i, n - 1)));
      wrap = Math.max(wrap, Math.abs(at(n - 1, i) - at(0, i)), Math.abs(at(i, n - 1) - at(i, 0)));
    }
    expect(wrap).toBeLessThanOrEqual(inside + 2);
  });

  it('is smooth: neighbouring texels never jump by more than a quarter of the range', () => {
    let worst = 0;
    for (let y = 0; y < n; y += 7) {
      for (let x = 0; x < n; x++) worst = Math.max(worst, Math.abs(at(x, y) - at(x + 1, y)));
    }
    expect(worst).toBeLessThan(64);
  });

  it('exposes fbm() over the terrainNoise sampler', () => {
    expect(TERRAIN_NOISE_GLSL).toContain('uniform sampler2D terrainNoise');
    expect(TERRAIN_NOISE_GLSL).toContain('float fbm(vec2 p)');
  });
});
