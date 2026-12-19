import * as THREE from 'three';

/**
 * A tileable fractal value-noise texture for the terrain shader.
 *
 * The ground shader used to evaluate an ALU value-noise fbm (5 octaves of `fract(sin(...))` hashes) eight
 * times per pixel for detail, macro tiling breakup, the meadow patches and the micro bump. On integrated
 * GPUs that was about a quarter of the terrain's cost. The texture bakes the first three octaves; the
 * shader reads it twice (`TERRAIN_NOISE_GLSL`), once at the base frequency and once at eight times it for
 * the fine octaves, which keeps the same range and look for two filtered fetches.
 */

/** Lattice cells across one tile of the texture. */
export const TERRAIN_NOISE_PERIOD = 64;
/** Texels per lattice cell: the third octave still spans two texels. */
const TEXELS_PER_CELL = 8;
export const TERRAIN_NOISE_SIZE = TERRAIN_NOISE_PERIOD * TEXELS_PER_CELL;
const OCTAVES = 3;
/** Sum of the octave amplitudes (0.5 + 0.25 + 0.125): the baked value is divided by it to fill 0..255. */
const AMPLITUDE_SUM = 0.875;

function latticeHash(x: number, y: number, period: number): number {
  const px = ((x % period) + period) % period;
  const py = ((y % period) + period) % period;
  let h = Math.imul(px, 374761393) + Math.imul(py, 668265263) + Math.imul(period, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function valueNoise(x: number, y: number, period: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  let fx = x - ix;
  let fy = y - iy;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  const a = latticeHash(ix, iy, period);
  const b = latticeHash(ix + 1, iy, period);
  const c = latticeHash(ix, iy + 1, period);
  const d = latticeHash(ix + 1, iy + 1, period);
  const top = a + (b - a) * fx;
  const bottom = c + (d - c) * fx;
  return top + (bottom - top) * fy;
}

/** The baked octaves, row-major, one byte per texel; every octave wraps at the tile edge. */
export function buildTerrainNoiseData(): Uint8Array {
  const size = TERRAIN_NOISE_SIZE;
  const data = new Uint8Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let v = 0;
      let amp = 0.5;
      let freq = 1;
      for (let o = 0; o < OCTAVES; o++) {
        const period = TERRAIN_NOISE_PERIOD * freq;
        v += amp * valueNoise((x / TEXELS_PER_CELL) * freq, (y / TEXELS_PER_CELL) * freq, period);
        amp *= 0.5;
        freq *= 2;
      }
      data[y * size + x] = Math.round((v / AMPLITUDE_SUM) * 255);
    }
  }
  return data;
}

let shared: THREE.DataTexture | null = null;

/** One texture shared by every terrain: it never changes, so it is built once per page. */
export function getTerrainNoiseTexture(): THREE.DataTexture {
  if (shared) return shared;
  const tex = new THREE.DataTexture(
    buildTerrainNoiseData(),
    TERRAIN_NOISE_SIZE,
    TERRAIN_NOISE_SIZE,
    THREE.RedFormat,
    THREE.UnsignedByteType,
  );
  tex.name = 'terrain-noise';
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  shared = tex;
  return tex;
}

/**
 * GLSL `fbm(p)` over `uniform sampler2D terrainNoise`: the baked three octaves plus the same texture at
 * eight times the frequency for octaves four to six. Range about 0..0.98 and mean about 0.49, as the ALU
 * fbm it replaces.
 */
export const TERRAIN_NOISE_GLSL = /* glsl */ `
        uniform sampler2D terrainNoise;
        float fbm(vec2 p) {
          float coarse = texture2D(terrainNoise, p * ${(1 / TERRAIN_NOISE_PERIOD).toFixed(6)}).r;
          float fine = texture2D(terrainNoise, p * ${(8 / TERRAIN_NOISE_PERIOD).toFixed(6)} + vec2(0.37, 0.61)).r;
          return coarse * ${AMPLITUDE_SUM.toFixed(3)} + fine * 0.109;
        }`;
