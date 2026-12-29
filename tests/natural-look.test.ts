import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { applyArchSurface } from '../src/rendering/architectureKit';
import { applyFow, createFowUniforms } from '../src/rendering/FowMaterial';
import { HAZE_CAP, sceneHaze, setNaturalLook, surfaceSet, thatchTone, wallSet } from '../src/rendering/naturalLook';

function thatchTint(name: string): string {
  const material = new THREE.MeshStandardMaterial();
  applyArchSurface(material, name);
  return material.color.getHexString();
}

function fogFragment(): string {
  const material = new THREE.MeshStandardMaterial();
  applyFow(material, createFowUniforms());
  const shader = {
    uniforms: {},
    vertexShader: '#include <common>\n#include <project_vertex>',
    fragmentShader: '#include <common>\n#include <opaque_fragment>\n#include <fog_fragment>',
  };
  material.onBeforeCompile(shader as never, null as never);
  return shader.fragmentShader;
}

// Node has no images: the surfaces only need a texture object.
vi.spyOn(THREE.TextureLoader.prototype, 'load').mockImplementation(() => new THREE.Texture());

describe('natural light', () => {
  afterEach(() => setNaturalLook(false));

  it('changes the thatch set only while it is on', () => {
    expect(surfaceSet('roof_thatch')).toBe('roof_thatch');
    setNaturalLook(true);
    expect(surfaceSet('roof_thatch')).toBe('roof_ichu');
    expect(surfaceSet('adobe')).toBe('adobe');
  });

  it('gives the walls their own masonry and leaves every other mission alone', () => {
    const kinds = ['wall_fieldstone', 'wall_cutstone', 'plaster_detail', 'stone', 'wall_brick'];
    expect(kinds.map(wallSet)).toEqual(kinds);
    setNaturalLook(true);
    expect(kinds.map(wallSet)).toEqual(['wall_pirca', 'wall_ashlar', 'plaster_hand', 'wall_pirca', 'wall_brick']);
    // Quarry boulders wear the fieldstone photo through `surfaceSet`: no mortar on them.
    expect(surfaceSet('wall_fieldstone')).toBe('wall_fieldstone');
    setNaturalLook(true, { trodden: '#000000', tilled: '#000000', masonry: 'wall_caral' });
    expect(wallSet('stone')).toBe('wall_caral');
  });

  it('retints the highland roofs only while it is on', () => {
    const names = ['MAT-Arch_ChavinThatch', 'MAT-Arch_WariThatch', 'MAT-Arch_IncaThatch', 'MAT-Arch_KillkeThatch'];
    const before = names.map(thatchTint);
    setNaturalLook(true);
    const after = names.map(thatchTint);
    for (const [i, name] of names.entries()) expect(after[i], name).not.toBe(before[i]);
    setNaturalLook(false);
    expect(names.map(thatchTint)).toEqual(before);
  });

  it('keeps a dark ridge darker than its roof, both nearly neutral', () => {
    const hsl = (c: string) => new THREE.Color(thatchTone(c)).getHSL({ h: 0, s: 0, l: 0 });
    const roof = hsl('#d8b65e');
    const ridge = hsl('#7a5a24');
    expect(ridge.l).toBeLessThan(roof.l);
    expect(Math.max(roof.s, ridge.s)).toBeLessThanOrEqual(0.13);
  });

  it('caps the haze and dims it with the fog of war', () => {
    expect(fogFragment()).not.toContain('min( fogFactor');
    setNaturalLook(true);
    const fragment = fogFragment();
    expect(fragment).toContain(`min( fogFactor, ${HAZE_CAP.toFixed(2)} )`);
    expect(fragment).toContain('fogColor * fow');
  });

  it('matches the terrain haze: 1 - exp(-2.2 (density * distance)^2)', () => {
    const haze = sceneHaze(new THREE.Color('#cdd3d2'), 0.0015);
    const d = 150;
    expect(1 - Math.exp(-((haze.density * d) ** 2))).toBeCloseTo(1 - Math.exp(-2.2 * (0.0015 * d) ** 2), 6);
  });
});
