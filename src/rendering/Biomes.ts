import * as THREE from 'three';
import { surfaceSet } from './naturalLook';

/**
 * PBR textures in WebP:
 *   - terrain:   `src/assets/textures/terrain/{slot}_{albedo|surface}.webp`
 *                (albedo RGB + AO alpha; surface = normal.xy + roughness + height)
 *   - materials: `src/assets/textures/materials/{mat}_{diffuse|normal|roughness}.webp`
 * If files are missing, null is returned and the usual procedural material
 * acts as a fallback (works offline / without assets).
 */
const terrainMods = import.meta.glob('../assets/textures/terrain/*_{albedo,surface}.webp', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

const materialMods = import.meta.glob('../assets/textures/materials/*_{diffuse,normal,roughness}.webp', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

export interface PbrSet {
  diffuse: THREE.Texture;
  normal: THREE.Texture | null;
  roughness: THREE.Texture | null;
}

/** Packed terrain material: albedo (RGB + AO alpha) and surface (normal.xy + roughness + height). */
export interface GroundPbrSet {
  albedo: THREE.Texture;
  surface: THREE.Texture;
}

const loader = new THREE.TextureLoader();
const cache = new Map<string, THREE.Texture | null>();

function load(
  mods: Record<string, string>,
  base: string,
  key: string,
  type: string,
  color: boolean,
  wrap: THREE.Wrapping = THREE.MirroredRepeatWrapping,
): THREE.Texture | null {
  const ck = `${base}/${key}_${type}_${wrap}`;
  if (cache.has(ck)) return cache.get(ck)!;
  const url = mods[`${base}/${key}_${type}.webp`];
  if (!url) {
    cache.set(ck, null);
    return null;
  }
  const t = loader.load(url);
  t.wrapS = t.wrapT = wrap;
  t.anisotropy = 8;
  t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  cache.set(ck, t);
  return t;
}

/** Packed PBR terrain set for a slot (grass/dirt/sand/rock/snow + regional slots). */
export function getGroundPBR(slot: string): GroundPbrSet | null {
  const base = '../assets/textures/terrain';
  const albedo = load(terrainMods, base, slot, 'albedo', true, THREE.RepeatWrapping);
  if (!albedo) return null;
  const surface = load(terrainMods, base, slot, 'surface', false, THREE.RepeatWrapping);
  if (!surface) return null;
  return { albedo, surface };
}

/** URLs of a packed terrain slot (albedo RGB + AO alpha, surface normal.xy + roughness + height), or null. */
export function getGroundPbrUrls(slot: string): { albedo: string; surface: string } | null {
  const base = '../assets/textures/terrain';
  const albedo = terrainMods[`${base}/${slot}_albedo.webp`];
  const surface = terrainMods[`${base}/${slot}_surface.webp`];
  return albedo && surface ? { albedo, surface } : null;
}

const TILING_SETS = new Set(['roof_ichu', 'wall_ashlar', 'wall_caral', 'wall_pirca', 'floor_pavers', 'plaster_hand']);

/** PBR material set for modeling (wood, adobe, tile, clay, mud, textile). */
export function getGeneratedMaterial(kind: string): PbrSet | null {
  const base = '../assets/textures/materials';
  const set = surfaceSet(kind);
  // Drawn to tile without mirroring: mirrored, every second tile would be lit from the wrong side.
  const wrap = TILING_SETS.has(set) ? THREE.RepeatWrapping : THREE.MirroredRepeatWrapping;
  const diffuse = load(materialMods, base, set, 'diffuse', true, wrap);
  if (!diffuse) return null;
  return {
    diffuse,
    normal: load(materialMods, base, set, 'normal', false, wrap),
    roughness: load(materialMods, base, set, 'roughness', false, wrap),
  };
}

/**
 * Overlay the AI-generated PBR set for `slot` onto an existing standard material
 * (map + normal + roughness). `tint` multiplies the albedo (default white, the
 * true generated colour). Returns `false` and leaves the material untouched when
 * the slot has no generated assets, so callers keep their procedural/colour
 * fallback (offline / no assets). The generated textures use
 * `MirroredRepeatWrapping`, so callers must bake the UV repeat into the geometry
 * (do not mutate the shared texture's `repeat`).
 */
export function applyGeneratedPbr(
  material: THREE.MeshStandardMaterial,
  slot: string,
  opts: { tint?: THREE.ColorRepresentation; normalScale?: number } = {},
): boolean {
  const gen = getGeneratedMaterial(slot);
  if (!gen) return false;
  material.map = gen.diffuse;
  material.color.set(opts.tint ?? 0xffffff);
  const ns = opts.normalScale ?? 0.8;
  if (gen.normal) {
    material.normalMap = gen.normal;
    material.normalScale = new THREE.Vector2(ns, ns);
  }
  if (gen.roughness) {
    material.roughnessMap = gen.roughness;
    material.roughness = 1;
  }
  material.needsUpdate = true;
  return true;
}
