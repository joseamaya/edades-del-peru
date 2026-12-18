import * as THREE from 'three';
import type { HeroPattern } from '../model/defs/commanders';

/** The shared garment meshes the consolidation folds into `rig:consolidated`. */
const GARMENT_NAMES = ['attire_tunic_m', 'attire_tunic_f', 'attire_wrap_m', 'attire_skirt_f'] as const;

/**
 * The accent arrives as a light, fully lit game colour (gold, orange) and lands near the skin's value under the
 * dusk key light, so the tunic read as a bare torso. Keep the accent's hue, but raise its saturation and drop its
 * lightness into dyed-cloth range. The mantle is the light value and the ties the dark one, so the garment reads
 * as three values. Presentation only: the accent is already a game colour, not a historical dye.
 */
export function heroClothTone(accent: THREE.ColorRepresentation): THREE.Color {
  const cloth = new THREE.Color(accent);
  const hsl = { h: 0, s: 0, l: 0 };
  cloth.getHSL(hsl);
  // A near-neutral accent has no hue worth boosting; leave its chroma alone.
  const saturation = hsl.s > 0.15 ? Math.min(0.85, Math.max(0.6, hsl.s * 1.3)) : hsl.s;
  cloth.setHSL(hsl.h, saturation, Math.min(0.36, hsl.l * 0.7));
  return cloth;
}

/**
 * A small grayscale weave for the hero cloth. The material colour is the dyed accent, so the pattern only
 * changes value; it is an abstraction of Andean textile geometry, not a specific garment.
 */
const HERO_PATTERNS = new Map<HeroPattern, THREE.DataTexture>();

/**
 * Tocapu: 8-pixel framed squares, each with one of four motifs (a centred square, a diagonal, a step and a
 * cross), so the cloth reads as a grid of small emblems rather than a plain check. An abstraction of the
 * tocapu grid, not a copy of a particular tunic's signs.
 */
function tocapuValue(x: number, y: number): number {
  const cx = x >> 3;
  const cy = y >> 3;
  const u = x & 7;
  const v = y & 7;
  if (u === 0 || v === 0) return 0.3;
  const motif = (cx * 3 + cy) % 4;
  const inside =
    motif === 0
      ? u >= 3 && u <= 5 && v >= 3 && v <= 5
      : motif === 1
        ? Math.abs(u - v) <= 1
        : motif === 2
          ? (u <= 4 && v >= 5) || (u >= 3 && v >= 3 && u <= 6 && v <= 4)
          : u === 4 || v === 4;
  return inside ? 0.45 : 0.98;
}

export function heroPatternTexture(pattern: HeroPattern | undefined): THREE.DataTexture | null {
  if (!pattern || pattern === 'plain') return null;
  const cached = HERO_PATTERNS.get(pattern);
  if (cached) return cached;
  const size = 32;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const value =
        pattern === 'tocapu'
          ? tocapuValue(x, y)
          : pattern === 'stripes'
            ? x % 8 < 4
              ? 0.45
              : 0.98
            : pattern === 'checks'
              ? ((x >> 2) + (y >> 2)) % 2 === 0
                ? 0.5
                : 0.98
              : // Zigzag: horizontal chevron bands. The old (x + y) diagonal read as candy stripes, not a weave.
                (y + Math.abs((x % 16) - 8)) % 8 < 2
                ? 0.4
                : (y + Math.abs((x % 16) - 8)) % 8 < 4
                  ? 0.72
                  : 0.98;
      const i = (y * size + x) * 4;
      data[i] = Math.round(value * 255);
      data[i + 1] = Math.round(value * 255);
      data[i + 2] = Math.round(value * 255);
      data[i + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  HERO_PATTERNS.set(pattern, texture);
  return texture;
}

export interface HeroClothDye {
  onMaterial: (material: THREE.Material) => void;
  onGeometry?: (geometry: THREE.BufferGeometry) => void;
}

/**
 * The garments sample a small patch of the body atlas, so a tiled weave collapses to one colour on the tunic.
 * Re-project their UVs around the body (cylindrical for the tunic and skirt), which lets the pattern tile the
 * cloth instead of the atlas patch. Deterministic and local to the hero's cloned geometry.
 */
function weaveUvs(geometry: THREE.BufferGeometry): THREE.BufferAttribute {
  const position = geometry.getAttribute('position');
  const uv = new Float32Array(position.count * 2);
  // The merged rigs keep the source bind space, which can sit metres below the unit, so the vertical tiles are
  // normalised by the geometry's own span; an absolute Y tiled the merged cloth ~6x denser and mipped the weave
  // away (Auca measured 1.05x edge contrast against a flat cloth).
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  const span = Math.max(1e-3, maxY - minY);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const y = position.getY(i);
    uv[i * 2] = (Math.atan2(z, x) / (Math.PI * 2) + 0.5) * 3;
    uv[i * 2 + 1] = ((y - minY) / span) * 3;
  }
  return new THREE.BufferAttribute(uv, 2);
}

/**
 * The hero cloth has two draw paths: some rigs draw the named tunic/skirt meshes, and the consolidation folds
 * them into a `rig:consolidated` merge for the rest (the merged sources stay on the reference layer). Dye both —
 * the named garment meshes and every merge whose material samples a garment texture — and re-project the UVs of
 * whichever geometry is drawn, so the weave tiles the cloth instead of a flat atlas patch. Returns how many
 * meshes were dressed, so a missing asset is visible instead of silent.
 */
export function dyeHeroCloth(
  root: THREE.Object3D,
  tone: THREE.Color,
  pattern: THREE.Texture | null,
  { onMaterial, onGeometry }: HeroClothDye,
): number {
  const garmentMaps = new Set<string>();
  for (const name of GARMENT_NAMES) {
    const map = (root.getObjectByName(name) as THREE.Mesh | null)?.material as THREE.MeshStandardMaterial | undefined;
    if (map?.map) garmentMaps.add(map.map.uuid);
  }
  const materials = new Map<THREE.Material, THREE.MeshStandardMaterial>();
  const dress = (mesh: THREE.Mesh, source: THREE.MeshStandardMaterial): void => {
    let material = materials.get(source);
    if (!material) {
      material = source.clone();
      material.color.copy(tone);
      // The consolidated merge bakes the palette tint into vertex colours, which would multiply the accent and
      // split the tunic from the skirt; the hero cloth is one dyed tone.
      material.vertexColors = false;
      if (pattern) material.map = pattern;
      material.needsUpdate = true;
      materials.set(source, material);
      onMaterial(material);
    }
    mesh.material = material;
    // The merged sources stay on the reference layer and are never drawn; only rebuild the drawn geometry.
    if (!pattern || !mesh.visible || (mesh.layers.mask & 1) === 0) return;
    const geometry = mesh.geometry.clone();
    geometry.setAttribute('uv', weaveUvs(geometry));
    mesh.geometry = geometry;
    onGeometry?.(geometry);
  };
  let dyed = 0;
  for (const name of GARMENT_NAMES) {
    const mesh = root.getObjectByName(name) as THREE.Mesh | null;
    const source = mesh?.material as THREE.MeshStandardMaterial | undefined;
    if (!mesh?.isMesh || !source) continue;
    dress(mesh, source);
    dyed++;
  }
  root.traverse((object) => {
    const mesh = object as THREE.SkinnedMesh;
    if (!mesh.isSkinnedMesh || mesh.name !== 'rig:consolidated') return;
    const source = mesh.material as THREE.MeshStandardMaterial;
    if (!source?.map || !garmentMaps.has(source.map.uuid)) return;
    dress(mesh, source);
    dyed++;
  });
  return dyed;
}
