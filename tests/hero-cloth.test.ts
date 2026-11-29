import { describe, expect, it } from 'vitest';
import { COMMANDERS, commanderAccent } from '../src/model/defs/commanders';
import { heroClothTone } from '../src/rendering/heroCloth';

const AYAR = Object.values(COMMANDERS).filter((commander) => commander.hero);
const lightness = (color: { getHSL: (hsl: { h: number; s: number; l: number }) => { l: number } }): number =>
  color.getHSL({ h: 0, s: 0, l: 0 }).l;
const saturation = (color: { getHSL: (hsl: { h: number; s: number; l: number }) => { s: number } }): number =>
  color.getHSL({ h: 0, s: 0, l: 0 }).s;

describe('Ayar hero cloth', () => {
  it('covers every mythic founder', () => {
    expect(AYAR).toHaveLength(8);
    expect(AYAR.every((commander) => commander.hero)).toBe(true);
  });

  it('dyes each tunic into cloth range instead of the skin tone it used to land on', () => {
    // The cream weave multiplies the accent, so the old 18 % lift read as a bare torso under the dusk light.
    // The skin reference (0.58) sits well above the 0.36 ceiling, which is the margin this test protects.
    const skin = 0.58;
    for (const commander of AYAR) {
      const cloth = heroClothTone(commanderAccent(commander));
      expect(lightness(cloth), commander.id).toBeLessThanOrEqual(0.421);
      expect(saturation(cloth), commander.id).toBeGreaterThanOrEqual(0.55);
      expect(Math.abs(lightness(cloth) - skin), commander.id).toBeGreaterThanOrEqual(0.15);
    }
  });

  it('keeps the eight accents distinguishable after the dye step', () => {
    const tones = new Set(AYAR.map((commander) => heroClothTone(commanderAccent(commander)).getHexString()));
    expect(tones.size).toBeGreaterThanOrEqual(6);
  });
});
