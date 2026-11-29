import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { COMMANDERS, commanderAccent } from '../src/model/defs/commanders';
import { dyeHeroCloth, heroClothTone, heroPatternTexture } from '../src/rendering/heroCloth';

const AYAR = Object.values(COMMANDERS).filter((commander) => commander.hero);

const hslOf = (color: THREE.Color): { h: number; s: number; l: number } => {
  const hsl = { h: 0, s: 0, l: 0 };
  color.getHSL(hsl);
  return hsl;
};

/**
 * A stand-in for the consolidated hero rig: the named garments keep their weave, the merge that draws them carries
 * the same map, and the body merge carries a different (skin) map.
 */
function heroRig(): {
  root: THREE.Group;
  merged: THREE.SkinnedMesh;
  body: THREE.SkinnedMesh;
  weave: THREE.Texture;
  skin: THREE.Texture;
} {
  const weave = new THREE.Texture();
  const skin = new THREE.Texture();
  const material = (map: THREE.Texture): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ map });
  const named = new THREE.SkinnedMesh(new THREE.BoxGeometry(), material(weave));
  named.name = 'attire_tunic_m';
  const merged = new THREE.SkinnedMesh(new THREE.BoxGeometry(), material(weave));
  merged.name = 'rig:consolidated';
  // The real merge bakes the palette tint into vertex colours; the dye must neutralise them.
  (merged.material as THREE.MeshStandardMaterial).vertexColors = true;
  merged.geometry.setAttribute(
    'color',
    new THREE.Float32BufferAttribute(
      Array.from({ length: merged.geometry.getAttribute('position').count * 3 }, () => 0.45),
      3,
    ),
  );
  const body = new THREE.SkinnedMesh(new THREE.BoxGeometry(), material(skin));
  body.name = 'rig:consolidated';
  const root = new THREE.Group();
  root.add(named, merged, body);
  return { root, merged, body, weave, skin };
}

describe('Ayar hero cloth', () => {
  it('dyes both the named garment meshes and the consolidated merge that draws the other rigs', () => {
    const { root, merged, body, skin } = heroRig();
    const named = root.getObjectByName('attire_tunic_m') as THREE.SkinnedMesh;
    const tone = heroClothTone('#4a9a5a');
    const pattern = heroPatternTexture('zigzag');
    const owned: THREE.Material[] = [];
    const geometries: THREE.BufferGeometry[] = [];
    expect(
      dyeHeroCloth(root, tone, pattern, {
        onMaterial: (material) => owned.push(material),
        onGeometry: (geometry) => geometries.push(geometry),
      }),
    ).toBe(2);
    const material = named.material as THREE.MeshStandardMaterial;
    expect(material.color.getHex()).toBe(tone.getHex());
    expect(material.map).toBe(pattern);
    expect(material.vertexColors).toBe(false);
    expect(merged.material).not.toBe(material);
    expect((merged.material as THREE.MeshStandardMaterial).color.getHex()).toBe(tone.getHex());
    expect((merged.material as THREE.MeshStandardMaterial).map).toBe(pattern);
    expect((merged.material as THREE.MeshStandardMaterial).vertexColors).toBe(false);
    expect((body.material as THREE.MeshStandardMaterial).color.getHex()).toBe(0xffffff);
    expect((body.material as THREE.MeshStandardMaterial).map).toBe(skin);
    expect(owned).toHaveLength(2);
    expect(owned).toContain(material);
    // The atlas UVs collapse a tiled map on the tunic, so the cloth is re-projected around the body.
    expect(geometries).toHaveLength(2);
    const uv = named.geometry.getAttribute('uv');
    expect(uv).toBeDefined();
    const original = heroRig().merged.geometry.getAttribute('uv');
    expect(uv.getX(0)).not.toBe(original.getX(0));
    // The vertical coordinate is normalised by the geometry's own span, so every rig tiles at the same density.
    const vs = Array.from({ length: uv.count }, (_, i) => uv.getY(i));
    expect(Math.min(...vs)).toBeCloseTo(0, 5);
    expect(Math.max(...vs)).toBeCloseTo(3, 5);
  });

  it('reports nothing to dye when the garment weave is missing', () => {
    const root = new THREE.Group();
    expect(dyeHeroCloth(root, heroClothTone('#4a9a5a'), null, { onMaterial: () => {} })).toBe(0);
  });

  it('dyes every Ayar tunic into cloth range instead of the skin tone it used to land on', () => {
    // The cream weave multiplied the accent, so the old 18 % lift read as a bare torso under the dusk light.
    for (const commander of AYAR) {
      const accent = new THREE.Color(commanderAccent(commander));
      const cloth = heroClothTone(accent);
      const { s, l, h } = hslOf(cloth);
      expect(s, commander.id).toBeGreaterThanOrEqual(0.6);
      expect(s, commander.id).toBeLessThanOrEqual(0.851);
      expect(l, commander.id).toBeLessThanOrEqual(0.361);
      expect(h, commander.id).toBeCloseTo(hslOf(accent).h, 2);
    }
  });

  it('keeps the eight accents distinguishable after the dye step', () => {
    const tones = new Set(AYAR.map((commander) => heroClothTone(commanderAccent(commander)).getHexString()));
    expect(tones.size).toBeGreaterThanOrEqual(6);
  });

  it('gives the weave a readable value contrast', () => {
    for (const pattern of ['checks', 'stripes', 'zigzag'] as const) {
      const texture = heroPatternTexture(pattern);
      expect(texture, pattern).not.toBeNull();
      const data = texture!.image.data as Uint8Array;
      const values = Array.from({ length: data.length / 4 }, (_, i) => data[i * 4]);
      expect(Math.min(...values), pattern).toBeLessThanOrEqual(0.51 * 255);
      expect(Math.max(...values), pattern).toBeGreaterThanOrEqual(0.95 * 255);
    }
    expect(heroPatternTexture('plain')).toBeNull();
  });
});
