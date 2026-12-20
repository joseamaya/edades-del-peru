import { describe, it, expect } from 'vitest';
import { gpuTier, isSoftwareRenderer, suggestedQuality } from '../src/util/gpu';

describe('software renderer detection', () => {
  it('recognizes software rasterizers', () => {
    expect(isSoftwareRenderer('Google SwiftShader')).toBe(true);
    expect(isSoftwareRenderer('Mesa/X.org llvmpipe (LLVM 15.0.7, 256 bits)')).toBe(true);
    expect(isSoftwareRenderer('Software Rasterizer')).toBe(true);
    expect(isSoftwareRenderer('Microsoft Basic Render Driver')).toBe(true);
  });

  it('does not flag real GPUs', () => {
    expect(isSoftwareRenderer('ANGLE (NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0)')).toBe(false);
    expect(isSoftwareRenderer('ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11)')).toBe(false);
    expect(isSoftwareRenderer('Apple M1')).toBe(false);
    expect(isSoftwareRenderer('AMD Radeon RX 6800')).toBe(false);
    expect(isSoftwareRenderer('')).toBe(false);
  });
});

describe('GPU tier and starting quality', () => {
  const cases: [string, ReturnType<typeof gpuTier>, 'high' | 'medium' | 'low'][] = [
    ['ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11 vs_5_0 ps_5_0, D3D11)', 'entry', 'low'],
    ['ANGLE (Intel, Mesa Intel(R) Graphics (RPL-S), OpenGL 4.6)', 'entry', 'low'],
    ['Intel(R) HD Graphics 520', 'entry', 'low'],
    ['ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)', 'integrated', 'medium'],
    ['ANGLE (Intel, Mesa Intel(R) Arc(tm) Graphics (MTL), OpenGL 4.6)', 'integrated', 'medium'],
    ['ANGLE (Intel, Intel(R) Arc(TM) A770 Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)', 'discrete', 'high'],
    ['ANGLE (AMD, AMD Radeon(TM) Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)', 'integrated', 'medium'],
    ['ANGLE (AMD, AMD Radeon RX 6800 Direct3D11 vs_5_0 ps_5_0, D3D11)', 'discrete', 'high'],
    ['AMD Radeon Pro 5500M OpenGL Engine', 'discrete', 'high'],
    ['ANGLE (NVIDIA, NVIDIA GeForce MX350 Direct3D11 vs_5_0 ps_5_0, D3D11)', 'integrated', 'medium'],
    ['ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)', 'discrete', 'high'],
    ['ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)', 'integrated', 'medium'],
    ['Adreno (TM) 640', 'mobile', 'low'],
    ['Mali-G78', 'mobile', 'low'],
    ['Google SwiftShader', 'software', 'low'],
    ['Apple GPU', 'unknown', 'high'],
    ['', 'unknown', 'high'],
  ];
  it.each(cases)('%s is %s and starts at %s', (name, tier, quality) => {
    expect(gpuTier(name)).toBe(tier);
    expect(suggestedQuality(name)).toBe(quality);
  });
});
