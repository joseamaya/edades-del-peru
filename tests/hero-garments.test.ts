import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { COMMANDERS, type HeroGarment } from '../src/model/defs/commanders';
import { heroGarmentPieces, type HeroGarmentPalette } from '../src/rendering/heroGarments';
import { mergeColoredGeometry } from '../src/rendering/rigAttire';

const PALETTE: HeroGarmentPalette = {
  accent: new THREE.Color('#c98a3a'),
  cream: new THREE.Color('#d8c39c'),
  dark: new THREE.Color('#2a1e16'),
  stone: new THREE.Color('#8a8172'),
  wood: new THREE.Color('#6b4a2f'),
};

const KITS: Partial<Record<string, HeroGarment>> = {
  ayar_auca: 'stele',
  ayar_cachi: 'stone',
  ayar_uchu: 'huaca',
  mama_huaco: 'bolas',
  mama_ocllo: 'spindle',
  mama_ipacura: 'basket',
};

describe('hero garment kits', () => {
  it('declares a kit for six of the eight Ayar and leaves the documented gaps empty', () => {
    for (const [id, kit] of Object.entries(KITS)) {
      expect(COMMANDERS[id as keyof typeof COMMANDERS].garment, id).toBe(kit);
    }
    // Manco has the bespoke `manco_capac_hero` asset; Mama Raua has no documented role to base a kit on.
    expect(COMMANDERS.manco_capac.garment).toBeUndefined();
    expect(COMMANDERS.mama_raua.garment).toBeUndefined();
  });

  it('builds every declared kit as mergeable colour-vertex pieces', () => {
    for (const [id, kit] of Object.entries(KITS)) {
      const pieces = heroGarmentPieces(kit, PALETTE);
      expect(pieces.length, id).toBeGreaterThanOrEqual(4);
      for (const [geometry] of pieces) expect(geometry.getAttribute('position').count, id).toBeGreaterThan(0);
      const merged = mergeColoredGeometry(pieces);
      expect(merged, id).not.toBeNull();
      expect(merged!.getAttribute('color')?.count, id).toBe(merged!.getAttribute('position').count);
    }
  });

  it('gives each Ayar a different kit instead of one shared shape', () => {
    // Shape, not just counts: two kits with the same number of vertices but a different footprint must
    // still be told apart.
    const signature = (kit: HeroGarment): string => {
      const pieces = heroGarmentPieces(kit, PALETTE);
      const bounds = new THREE.Box3();
      let vertices = 0;
      for (const [geometry] of pieces) {
        const position = geometry.getAttribute('position');
        vertices += position.count;
        bounds.union(new THREE.Box3().setFromBufferAttribute(position));
      }
      const box = [bounds.min, bounds.max].flatMap((p) => [p.x, p.y, p.z].map((v) => v.toFixed(3))).join(',');
      return `${pieces.length}:${vertices}:${box}`;
    };
    const signatures = Object.values(KITS).map(signature);
    expect(new Set(signatures).size).toBe(signatures.length);
  });

  it('adds nothing for a hero without a kit', () => {
    expect(heroGarmentPieces(undefined, PALETTE)).toEqual([]);
  });
});
