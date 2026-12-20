import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Water } from '../src/rendering/Water';
import { applyKitFade, GroundCover } from '../src/rendering/GroundCover';
import { MAP_PROFILES } from '../src/model/defs/profiles';

function water(): Water {
  return new Water(new THREE.Scene(), new Float32Array(33 * 33), 320, 2.2, false, null, 16);
}

describe('water quality gate', () => {
  it('drops the detailed sea normals on low quality and skips the flow map without a river', () => {
    const w = water();
    const mat = w.mesh.material as THREE.ShaderMaterial;
    expect(mat.uniforms.waterDetail.value).toBe(1);
    w.setLowDetail(true);
    expect(mat.uniforms.waterDetail.value).toBe(0);
    w.setLowDetail(false);
    expect(mat.uniforms.waterDetail.value).toBe(1);
    expect(mat.fragmentShader).toContain('if (seaDetail > 0.0 && waterDetail > 0.5)');
    expect(mat.fragmentShader).toContain('if (useRiver > 0.5) {');
    w.dispose();
  });
});

function compile(material: THREE.Material): {
  vertex: string;
  fragment: string;
  uniforms: Record<string, { value: unknown }>;
} {
  const shader = {
    uniforms: {} as Record<string, { value: unknown }>,
    vertexShader: '#include <common>\n#include <project_vertex>',
    fragmentShader: '#include <common>\n#include <clipping_planes_fragment>',
  };
  material.onBeforeCompile(shader as never, null as never);
  return { vertex: shader.vertexShader, fragment: shader.fragmentShader, uniforms: shader.uniforms };
}

describe('kit shrub fade', () => {
  it('dithers each shrub out by its own distance, like the procedural cover', () => {
    const material = new THREE.MeshStandardMaterial();
    applyKitFade(material, { start: 100, end: 200 });
    const { vertex, fragment, uniforms } = compile(material);
    expect(vertex).toContain('instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)');
    expect(vertex).toContain('vKitFade = 1.0 - smoothstep(uKitFadeStart, uKitFadeEnd, kitDist)');
    expect(fragment).toContain('if (kitDither > vKitFade) discard;');
    expect(uniforms.uKitFadeStart.value).toBe(100);
    expect(uniforms.uKitFadeEnd.value).toBe(200);
    expect(material.customProgramCacheKey()).toContain('kit-fade');
  });

  it('rebinds the band on a material cached for the session without patching it twice', () => {
    const material = new THREE.MeshStandardMaterial();
    applyKitFade(material, { start: 100, end: 200 });
    const first = compile(material);
    applyKitFade(material, { start: 150, end: 300 });
    expect(first.uniforms.uKitFadeEnd.value).toBe(300);
    expect(compile(material).fragment).toBe(first.fragment);
  });
});

describe('ground cover quality gate', () => {
  const SIZE = 192;
  const terrain = {
    size: SIZE,
    getHeight: () => 0,
    getSlope: () => 0.1,
    getMoisture: () => 0.6,
    isWater: () => false,
    isBeach: () => false,
    getSplatWeights: () => ({ grass: 0.5, dirt: 0.1, sand: 0.2, rock: 0.2 }),
  };
  const fow = {
    fowMap: { value: null },
    fowEnabled: { value: 0 },
    mapSize: { value: SIZE },
  } as unknown as ConstructorParameters<typeof GroundCover>[4];

  it('keeps the kit shrubs on their far LOD on low quality, even with the camera close', () => {
    const cover = new GroundCover(terrain, MAP_PROFILES.andean_valley, 7, { isExcluded: () => false }, fow);
    const near = new THREE.PerspectiveCamera(48, 16 / 9, 0.5, 2000);
    near.position.set(SIZE / 2, 12, SIZE / 2 + 20);
    near.lookAt(SIZE / 2, 0, SIZE / 2);
    const lods = () => {
      const picks = (cover as unknown as { lastPicks: Map<unknown, { near: boolean }[]> }).lastPicks!;
      return [...picks.values()].flat();
    };
    // A shrub layer without its kit never asks for LOD0; give one a stand-in kit to see the choice.
    const layer = [
      ...(cover as unknown as { layers: Map<string, { kit?: unknown; entries: unknown[] }> }).layers.values(),
    ][0]!;
    const capacity = layer.entries.length;
    layer.kit = {
      forms: [{ lods: [[], []] }],
      formOf: new Uint8Array(capacity),
      contact: new THREE.InstancedMesh(new THREE.BufferGeometry(), undefined, capacity),
    };
    cover.cull(near);
    expect(lods().some((p) => p.near)).toBe(true);
    cover.setLowDetail(true);
    cover.cull(near);
    expect(lods().some((p) => p.near)).toBe(false);
    layer.kit = undefined;
    cover.dispose();
  });
});

describe('preset render scale', () => {
  it('renders a 1x screen at 0.85 on low and leaves the other presets at the device ratio', async () => {
    const { presetPixelRatio, LOW_RENDER_SCALE } = await import('../src/core/RuntimeController');
    expect(LOW_RENDER_SCALE).toBe(0.85);
    expect(presetPixelRatio('low', 1)).toBeCloseTo(0.85);
    expect(presetPixelRatio('medium', 1)).toBe(1);
    expect(presetPixelRatio('high', 1)).toBe(1);
    // HiDPI: low drops to 1x, the others keep the device ratio up to 2.
    expect(presetPixelRatio('low', 2)).toBe(1);
    expect(presetPixelRatio('high', 2)).toBe(2);
    expect(presetPixelRatio('high', 3)).toBe(2);
  });
});
