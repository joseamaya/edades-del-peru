import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { COMMANDERS } from '../src/model/defs/commanders';
import { heroGarmentPieces, type HeroGarmentPalette } from '../src/rendering/heroGarments';
import { mergeColoredGeometry } from '../src/rendering/rigAttire';

const PALETTE: HeroGarmentPalette = {
  accent: new THREE.Color('#c98a3a'),
  cream: new THREE.Color('#d8c39c'),
  dark: new THREE.Color('#2a1e16'),
  stone: new THREE.Color('#8a8172'),
};

const HEROES = Object.values(COMMANDERS).filter((commander) => commander.hero);

describe('hero garment kits', () => {
  it('declares a kit only for the hero that has one, and it is a known kit', () => {
    expect(COMMANDERS.ayar_cachi.garment).toBe('stone');
    for (const hero of HEROES) {
      if (hero.id === 'ayar_cachi') continue;
      expect(hero.garment, hero.id).toBeUndefined();
    }
  });

  it('builds the stone kit as mergeable colour-vertex pieces', () => {
    const pieces = heroGarmentPieces('stone', PALETTE);
    expect(pieces.length).toBeGreaterThanOrEqual(4);
    for (const [geometry] of pieces) {
      expect(geometry.getAttribute('position').count).toBeGreaterThan(0);
    }
    const merged = mergeColoredGeometry(pieces);
    expect(merged).not.toBeNull();
    expect(merged!.getAttribute('color')?.count).toBe(merged!.getAttribute('position').count);
  });

  it('adds nothing for a hero without a kit', () => {
    expect(heroGarmentPieces(undefined, PALETTE)).toEqual([]);
  });
});
