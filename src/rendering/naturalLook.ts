import * as THREE from 'three';

/**
 * Natural light (docs/design/art-direction.md §7): one light model for ground, plants, buildings and people,
 * straw-coloured thatch, one haze over everything and contact shade. It is rolled out by stages, so a mission
 * opts in with `atmosphere.naturalLight`; every other mission keeps the previous look untouched.
 *
 * Module state, not a parameter: surfaces are prepared deep inside the model builders and the kit loaders. A
 * match always starts from a page load and `Game` sets it before it builds anything.
 */
let active = false;

/**
 * The haze never hides more than this share of a colour (the terrain shader's own cap): distance reads, and
 * the far edge of the view stays legible.
 */
export const HAZE_CAP = 0.3;
/** The terrain's haze is `1 - exp(-2.2 (density * distance)^2)`; three's FogExp2 has no factor. */
const HAZE_DENSITY = Math.sqrt(2.2);
/**
 * The ground palettes were graded under a light that added the sky at full strength. The shared formula keeps
 * their sunlit brightness with this gain and lets the shade fall to where the buildings' shade is.
 */
export const GROUND_GAIN = 1.32;
/** The same for loose grass and stones, whose colours were graded under a light half as strong as the ground's. */
export const COVER_GAIN = 0.77;

/** Shared generated sets that natural light replaces. */
const SURFACE_SWAP: Readonly<Record<string, string>> = { roof_thatch: 'roof_ichu' };

const stockFog = THREE.ShaderChunk.fog_fragment;

export function setNaturalLook(on: boolean): void {
  active = on;
  // `scene.fog` stays null in the other missions, so only natural-light programs ever compile this.
  THREE.ShaderChunk.fog_fragment = on
    ? stockFog.replace(
        'gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );',
        `gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, min( fogFactor, ${HAZE_CAP.toFixed(2)} ) );`,
      )
    : stockFog;
}

export function isNaturalLook(): boolean {
  return active;
}

/** The generated set to use for a surface under the current look. */
export function surfaceSet(kind: string): string {
  return active ? (SURFACE_SWAP[kind] ?? kind) : kind;
}

/** The scene haze that matches the terrain shader's aerial perspective. */
export function sceneHaze(color: THREE.Color, density: number): THREE.FogExp2 {
  return new THREE.FogExp2(color.getHex(), density * HAZE_DENSITY);
}

const _tone = new THREE.Color();
const _hsl = { h: 0, s: 0, l: 0 };

/**
 * A thatch part's paint under natural light. The ichu set already carries the straw's colour, so the part only
 * brings its shade (a dark ridge, an old mat) and a trace of its hue: multiplying two straw colours is what
 * turned every roof orange.
 */
export function thatchTone(color: string): string {
  _tone.set(color).getHSL(_hsl);
  const shade = Math.min(1, 0.55 + _hsl.l * 0.75);
  _tone.setHSL(_hsl.h, Math.min(0.12, _hsl.s * 0.2), shade * 0.94);
  return `#${_tone.getHexString()}`;
}
