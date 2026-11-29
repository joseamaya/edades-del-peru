import * as THREE from 'three';

/**
 * The hero cloth multiplies the commander accent by a cream weave map, so a light accent (gold, orange) landed on
 * the skin's value and the tunic read as a bare torso. Keep the accent's hue, but raise its saturation and drop
 * its lightness into dyed-cloth range: the cream multiply and the dusk key light then leave it clearly below the
 * skin tone. The mantle is the light value and the belt the dark one, so the garment reads as three values.
 * Presentation only: the accent is already a game colour, not a historical dye.
 */
export function heroClothTone(accent: string | number): THREE.Color {
  const cloth = new THREE.Color(accent);
  const hsl = { h: 0, s: 0, l: 0 };
  cloth.getHSL(hsl);
  cloth.setHSL(hsl.h, Math.min(1, Math.max(0.6, hsl.s * 1.35)), Math.min(0.36, hsl.l * 0.7));
  return cloth;
}
