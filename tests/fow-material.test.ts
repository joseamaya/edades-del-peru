import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { applyFow, applyFowToObject, createFowUniforms } from '../src/rendering/FowMaterial';
import { FOW_DIM_GLSL, FOW_ZONES, fowDimFactor } from '../src/rendering/fowGlsl';

function runCompile(material: THREE.Material): { uniforms: Record<string, unknown>; vertex: string; fragment: string } {
  const shader = {
    uniforms: {} as Record<string, unknown>,
    vertexShader: '#include <common>\n#include <project_vertex>',
    fragmentShader: '#include <common>\n#include <opaque_fragment>',
  };
  material.onBeforeCompile(shader as never, null as never);
  return { uniforms: shader.uniforms, vertex: shader.vertexShader, fragment: shader.fragmentShader };
}

describe('applyFow', () => {
  it('injects the shared fog grid and uniforms', () => {
    const material = new THREE.MeshStandardMaterial();
    const fow = createFowUniforms();
    applyFow(material, fow);

    const { uniforms, vertex, fragment } = runCompile(material);
    const texture = new THREE.Texture();
    fow.fowMap.value = texture;
    fow.fowEnabled.value = 1;
    fow.mapSize.value = 256;
    expect((uniforms.fowMap as { value: unknown }).value).toBe(texture);
    expect((uniforms.fowEnabled as { value: number }).value).toBe(1);
    expect((uniforms.fowMapSize as { value: number }).value).toBe(256);
    expect(vertex).toContain('vFowWorld');
    expect(fragment).toContain('uniform sampler2D fowMap');
    expect(fragment).toContain('texture2D(fowMap');
    expect(fragment).toContain('fowDim(');
    expect(material.userData.fow).toBe(fow);
  });

  it('follows a later match on a material cached for the session', () => {
    // Vegetation kits and shared GLBs keep their materials across matches; each match has its own uniforms.
    const material = new THREE.MeshStandardMaterial();
    const first = createFowUniforms();
    applyFow(material, first);
    const { uniforms, fragment } = runCompile(material);

    const second = createFowUniforms();
    second.fowEnabled.value = 1;
    second.mapSize.value = 320;
    applyFow(material, second);

    expect(material.userData.fow).toBe(second);
    expect((uniforms.fowEnabled as { value: number }).value).toBe(1);
    expect((uniforms.fowMapSize as { value: number }).value).toBe(320);
    // Patched once: a rebind does not inject the varyings again.
    expect(runCompile(material).fragment).toBe(fragment);
  });

  it('dims colour only: alpha dimming turned opaque meshes white in the post-processed frame', () => {
    const material = new THREE.MeshStandardMaterial();
    applyFow(material, createFowUniforms());
    const { fragment } = runCompile(material);
    expect(fragment).toContain('gl_FragColor.rgb *= fow');
    expect(fragment).not.toContain('gl_FragColor.a *= fow');
  });

  it('keeps the same colour-only rule for transparent landscape overlays', () => {
    const material = new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.25 });
    applyFow(material, createFowUniforms());
    const { fragment } = runCompile(material);
    expect(fragment).toContain('gl_FragColor.rgb *= fow');
    expect(fragment).not.toContain('gl_FragColor.a *= fow');
  });

  it('chains any pre-existing onBeforeCompile', () => {
    const material = new THREE.MeshStandardMaterial();
    let previousCalls = 0;
    material.onBeforeCompile = () => {
      previousCalls++;
    };
    applyFow(material, createFowUniforms());
    runCompile(material);
    expect(previousCalls).toBe(1);
  });
});

describe('fowDimFactor', () => {
  it('black in unexplored, clear when visible, and a dim step in between', () => {
    expect(fowDimFactor(0)).toBe(0);
    expect(fowDimFactor(1)).toBe(1);
    const explored = fowDimFactor(150 / 255);
    expect(explored).toBeGreaterThan(0);
    expect(explored).toBeLessThan(FOW_ZONES.exploredDim + 0.05);
    expect(fowDimFactor(0)).toBeLessThan(explored);
    expect(explored).toBeLessThan(fowDimFactor(1));
  });

  it('the GLSL curve is generated from the same zones', () => {
    expect(FOW_DIM_GLSL).toContain(String(FOW_ZONES.exploredLow));
    expect(FOW_DIM_GLSL).toContain(String(FOW_ZONES.exploredDim));
    expect(FOW_DIM_GLSL).toContain('fowDim(');
  });
});

describe('applyFowToObject', () => {
  it('patches every unique mesh material once', () => {
    const fow = createFowUniforms();
    const shared = new THREE.MeshStandardMaterial();
    const root = new THREE.Group();
    root.add(new THREE.Mesh(new THREE.BufferGeometry(), shared));
    root.add(new THREE.Mesh(new THREE.BufferGeometry(), shared));

    applyFowToObject(root, fow);
    expect(shared.userData.fow).toBe(fow);
    expect(root.children.every((c) => (c as THREE.Mesh).material === shared)).toBe(true);
  });
});
