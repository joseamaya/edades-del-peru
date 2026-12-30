import { afterEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { getMission } from '../src/campaign/defs/campaign';
import { ESPLANADES } from '../src/model/defs/esplanades';
import { LIMA_1535_LAYOUT } from '../src/model/defs/lima1535Works';
import { LIMA_1535_PLACES } from '../src/model/defs/lima1535Valley';
import { VILCABAMBA_1572_LAYOUT } from '../src/model/defs/vilcabamba1572Works';
import { applyArchSurface } from '../src/rendering/architectureKit';
import { setNaturalLook } from '../src/rendering/naturalLook';
import { trackStrokes } from '../src/rendering/TroddenGround';

// Node has no images: the surfaces only need a texture object.
vi.spyOn(THREE.TextureLoader.prototype, 'load').mockImplementation(() => new THREE.Texture());

const paint = (name: string) => {
  const material = new THREE.MeshStandardMaterial({ color: 0xc9a878 });
  applyArchSurface(material, name);
  return material.color.getHexString();
};

describe('natural light in the conquest', () => {
  afterEach(() => setNaturalLook(false));

  it.each(['m_cusco_1536', 'm_lima', 'm_vilcabamba'])('lights %s like the Inca missions', (id) => {
    expect(getMission(id)?.atmosphere?.naturalLight).toBeDefined();
  });

  it('mutes the adobe and mats of the founding, and leaves the later colonial missions as they are', () => {
    const names = ['MAT-Arch_ColonialAdobe', 'MAT-Arch_ColonialMat'];
    const before = names.map(paint);
    setNaturalLook(true);
    const after = names.map(paint);
    for (const [i, name] of names.entries()) expect(after[i], name).not.toBe(before[i]);
    setNaturalLook(false);
    expect(names.map(paint)).toEqual(before);
  });

  it('gives Vilcabamba a square of bare earth, not the sand floor of Cusco', () => {
    expect(VILCABAMBA_1572_LAYOUT.some((p) => p.asset === 'plaza')).toBe(false);
    expect(ESPLANADES.vilcabamba_site!.roads).toHaveLength(1);
  });

  it('wears the square of Lima only once the city is laid out', () => {
    const at = (asset: string, p: { x: number; z: number }, x: number, z: number) => {
      expect(LIMA_1535_LAYOUT.some((q) => q.asset === asset && q.x === p.x && q.z === p.z)).toBe(true);
      return { at: p, half: { x, z }, yaw: 0 };
    };
    const curaca = at('casa_curaca', LIMA_1535_PLACES.curaca, 12.5, 10.5);
    const church = at('iglesia', LIMA_1535_PLACES.iglesia, 10, 9);
    expect(trackStrokes(ESPLANADES.lima_site!, [curaca])).toHaveLength(0);
    expect(trackStrokes(ESPLANADES.lima_site!, [curaca, church])).toHaveLength(1);
  });
});
