import * as THREE from 'three';
import { mergeVertices, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { cropParts, type CropId } from '../model/preincaCrops';
import { type AylluField, type AylluPath } from '../model/defs/tambotocoLayout';
import { smoothstep } from '../util/math';
import { noise2 } from '../util/noise';
import { conformWallGeometry } from './landscapeConform';

/**
 * Modular in-engine ayllu kit: fieldstone footings, earth/plaster walls, thatch roofs and terraced
 * plots, all generated from the authored positions in `tambotocoLayout.ts`. Every piece samples the
 * terrain, so nothing floats on the Pacaritambo slope and a hut, a field or a cancha can be retuned
 * without redrawing the whole site. It adds shapes and about 17k triangles over the former
 * box-per-hut pass, not a blanket polygon increase.
 */

export type Parts = THREE.BufferGeometry[];

/**
 * Surface families the kit merges by. Each family owns one material and one generated detail set;
 * vertex colours carry the actual hue, so stone, plaster, earth, thatch and wood read as different
 * materials without a texture per tint.
 */
export type SurfaceFamily =
  'stone' | 'rock' | 'earth' | 'plaster' | 'thatch' | 'wood' | 'crops' | 'cropsWet' | 'people';

export const AYLLU = {
  // Tints stay under art-direction §5's 0.8 albedo cap; the detail map multiplies them down again.
  // Warm fieldstone and straw thatch, not cold grey and mustard (tambotoco-art-pilot.md §4).
  stone: new THREE.Color('#8a8174'),
  rock: new THREE.Color('#8a7c6b'),
  darkStone: new THREE.Color('#6e675d'),
  plaster: new THREE.Color('#b49a78'),
  earth: new THREE.Color('#8a7358'),
  packedEarth: new THREE.Color('#a08a6a'),
  thatch: new THREE.Color('#b49b6a'),
  thatchDark: new THREE.Color('#8c774d'),
  tilled: new THREE.Color('#6b563d'),
  mouth: new THREE.Color('#120f0c'),
  cloth: new THREE.Color('#a0603c'),
  /** Props: a wood hue carried by the shadow-casting earth family (the `wood` family is shadowless). */
  timber: new THREE.Color('#6a5238'),
  textile: new THREE.Color('#8a5a3c'),
  maize: new THREE.Color('#b59a5a'),
  offeringCloth: new THREE.Color('#6f4334'),
  skin: new THREE.Color('#94694a'),
  wood: new THREE.Color('#6a5238'),
} as const;

function lcg(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

// Keyed by object identity. The plants of a plot carry their own colours and family (`cropRow`).
const SURFACE_OF = new Map<THREE.Color, SurfaceFamily>([
  [AYLLU.stone, 'stone'],
  [AYLLU.rock, 'rock'],
  [AYLLU.darkStone, 'stone'],
  [AYLLU.plaster, 'plaster'],
  [AYLLU.earth, 'earth'],
  [AYLLU.packedEarth, 'earth'],
  [AYLLU.thatch, 'thatch'],
  [AYLLU.thatchDark, 'thatch'],
  [AYLLU.tilled, 'earth'],
  [AYLLU.mouth, 'wood'],
  [AYLLU.cloth, 'people'],
  [AYLLU.skin, 'people'],
  [AYLLU.timber, 'earth'],
  [AYLLU.textile, 'earth'],
  [AYLLU.maize, 'plaster'],
  [AYLLU.offeringCloth, 'plaster'],
  [AYLLU.wood, 'wood'],
]);

function surfaceForColor(color: THREE.Color): SurfaceFamily {
  return SURFACE_OF.get(color) ?? 'stone';
}

export interface SurfaceDetail {
  readonly map: THREE.DataTexture;
  readonly normalMap: THREE.DataTexture;
  /** World metres covered by one texture repeat. */
  readonly tile: number;
  readonly roughness: number;
  readonly normalScale: number;
}

const DETAIL_SIZE = 128;
const DETAILS = new Map<SurfaceFamily, SurfaceDetail>();

function smooth(height: Float32Array, size: number, passes: number): void {
  for (let pass = 0; pass < passes; pass++) {
    const src = height.slice();
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        let sum = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            sum += src[((y + dy + size) % size) * size + ((x + dx + size) % size)]!;
          }
        }
        height[y * size + x] = sum / 9;
      }
    }
  }
}

function stoneHeight(rng: () => number, size: number): Float32Array {
  const height = new Float32Array(size * size).fill(0.55);
  const set = (x: number, y: number, v: number): void => {
    height[(((y % size) + size) % size) * size + (((x % size) + size) % size)] = v;
  };
  const rowHeights = [22, 29, 24, 32, 26];
  let y = 0;
  let row = 0;
  while (y < size) {
    const course = rowHeights[row % rowHeights.length]!;
    let x = (row * 13) % size;
    for (let dx = 0; dx < size; dx++) set(x + dx, y, 0.32);
    while (x < size + 40) {
      const width = 18 + Math.floor(rng() * 26);
      const shade = 0.5 + rng() * 0.16;
      for (let by = 2; by < course - 1; by++) {
        for (let bx = 2; bx < width - 1; bx++) {
          set(x + bx, y + by, shade + rng() * 0.12);
        }
      }
      for (let by = 0; by < course; by++) set(x + width - 1, y + by, 0.3);
      x += width;
    }
    y += course;
    row++;
  }
  // A few cracks and pitted stones keep the courses from looking printed.
  for (let i = 0; i < 20; i++) {
    let cx = Math.floor(rng() * size);
    let cy = Math.floor(rng() * size);
    for (let s = 0; s < 8 + rng() * 16; s++) {
      set(cx, cy, 0.28);
      cx += rng() > 0.5 ? 1 : 0;
      cy += rng() > 0.4 ? 1 : 0;
    }
  }
  smooth(height, size, 1);
  return height;
}

function thatchHeight(rng: () => number, size: number): Float32Array {
  const height = new Float32Array(size * size).fill(0.56);
  for (let i = 0; i < 900; i++) {
    let x = rng() * size;
    let y = rng() * size;
    const len = 10 + rng() * 26;
    const dx = (rng() - 0.5) * 0.35;
    const dy = -1;
    const shade = 0.62 + rng() * 0.34;
    for (let s = 0; s < len; s++) {
      const px = ((Math.round(x) % size) + size) % size;
      const py = ((Math.round(y) % size) + size) % size;
      height[py * size + px] = Math.max(height[py * size + px]!, shade);
      x += dx;
      y += dy;
    }
  }
  return height;
}

function plasterHeight(rng: () => number, size: number): Float32Array {
  const height = new Float32Array(size * size);
  for (let i = 0; i < height.length; i++) height[i] = 0.78 + rng() * 0.12;
  smooth(height, size, 2);
  for (let i = 0; i < 14; i++) {
    let x = Math.floor(rng() * size);
    let y = Math.floor(rng() * size);
    for (let s = 0; s < 6 + rng() * 16; s++) {
      height[((y + size) % size) * size + ((x + size) % size)] = 0.5;
      x += rng() > 0.55 ? 1 : 0;
      y += rng() > 0.3 ? 1 : 0;
    }
  }
  return height;
}

function earthHeight(rng: () => number, size: number): Float32Array {
  const height = new Float32Array(size * size);
  for (let i = 0; i < height.length; i++) height[i] = 0.62 + rng() * 0.22;
  smooth(height, size, 1);
  for (let i = 0; i < 80; i++) {
    const cx = rng() * size;
    const cy = rng() * size;
    const r = 0.7 + rng() * 1.8;
    for (let y = -2; y <= 2; y++) {
      for (let x = -2; x <= 2; x++) {
        if (x * x + y * y > r * r) continue;
        const px = ((Math.round(cx + x) % size) + size) % size;
        const py = ((Math.round(cy + y) % size) + size) % size;
        height[py * size + px] = 0.85;
      }
    }
  }
  return height;
}

function rockHeight(rng: () => number, size: number): Float32Array {
  const height = new Float32Array(size * size);
  for (let i = 0; i < height.length; i++) height[i] = 0.55 + rng() * 0.3;
  smooth(height, size, 2);
  // Fracture planes and pits: enough relief for a faceted boulder, no masonry courses.
  for (let i = 0; i < 26; i++) {
    const cx = rng() * size;
    const cy = rng() * size;
    const r = 2 + rng() * 8;
    for (let y = -r; y <= r; y++) {
      for (let x = -r; x <= r; x++) {
        if (x * x + y * y > r * r) continue;
        const px = ((Math.round(cx + x) % size) + size) % size;
        const py = ((Math.round(cy + y) % size) + size) % size;
        height[py * size + px] = Math.max(0.25, height[py * size + px]! - rng() * 0.25);
      }
    }
  }
  return height;
}

function woodHeight(rng: () => number, size: number): Float32Array {
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const grain = Math.sin(x * 0.22 + Math.sin(y * 0.04) * 2.1) * 0.5 + 0.5;
      height[y * size + x] = 0.58 + grain * 0.16 + rng() * 0.05;
    }
  }
  for (let i = 0; i < 5; i++) {
    const cx = Math.floor(rng() * size);
    const cy = Math.floor(rng() * size);
    for (let y = -3; y <= 3; y++) {
      for (let x = -3; x <= 3; x++) {
        if (x * x + y * y > 9) continue;
        const px = (((cx + x) % size) + size) % size;
        const py = (((cy + y) % size) + size) % size;
        height[py * size + px] = 0.36;
      }
    }
  }
  return height;
}

function heightSet(family: SurfaceFamily): Float32Array {
  const rng = lcg(1337 + family.length * 97 + family.charCodeAt(0));
  const size = DETAIL_SIZE;
  switch (family) {
    case 'stone':
      return stoneHeight(rng, size);
    case 'rock':
      return rockHeight(rng, size);
    case 'thatch':
      return thatchHeight(rng, size);
    case 'plaster':
      return plasterHeight(rng, size);
    case 'earth':
      return earthHeight(rng, size);
    case 'wood':
      return woodHeight(rng, size);
    default:
      return new Float32Array(size * size).fill(0.8);
  }
}

function buildDetail(family: SurfaceFamily): SurfaceDetail {
  const size = DETAIL_SIZE;
  const height = heightSet(family);
  const at = (x: number, y: number): number => height[((y + size) % size) * size + ((x + size) % size)]!;
  const albedo = new Uint8Array(size * size * 4);
  const normal = new Uint8Array(size * size * 4);
  const normalStrength = family === 'thatch' ? 3.4 : family === 'stone' ? 3.0 : 2.0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      // Near-white detail: the material colour and the baked vertex tint carry the hue.
      const v = Math.round((0.82 + at(x, y) * 0.18) * 255);
      albedo[i] = v;
      albedo[i + 1] = v;
      albedo[i + 2] = v;
      albedo[i + 3] = 255;
      const dx = (at(x + 1, y) - at(x - 1, y)) * normalStrength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * normalStrength;
      const length = Math.hypot(-dx, -dy, 1);
      normal[i] = ((-dx / length) * 0.5 + 0.5) * 255;
      normal[i + 1] = ((-dy / length) * 0.5 + 0.5) * 255;
      normal[i + 2] = (1 / length) * 255;
      normal[i + 3] = 255;
    }
  }
  const map = new THREE.DataTexture(albedo, size, size, THREE.RGBAFormat);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  const normalMap = new THREE.DataTexture(normal, size, size, THREE.RGBAFormat);
  normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.magFilter = THREE.LinearFilter;
  normalMap.minFilter = THREE.LinearMipmapLinearFilter;
  normalMap.generateMipmaps = true;
  normalMap.needsUpdate = true;
  const tuning: Record<SurfaceFamily, { tile: number; roughness: number; normalScale: number }> = {
    stone: { tile: 1.5, roughness: 0.95, normalScale: 0.5 },
    rock: { tile: 2.2, roughness: 0.98, normalScale: 0.55 },
    earth: { tile: 2.4, roughness: 0.95, normalScale: 0.4 },
    plaster: { tile: 2.1, roughness: 0.9, normalScale: 0.28 },
    thatch: { tile: 1.1, roughness: 0.86, normalScale: 0.6 },
    wood: { tile: 1.3, roughness: 0.82, normalScale: 0.4 },
    crops: { tile: 1, roughness: 1, normalScale: 0.2 },
    cropsWet: { tile: 1, roughness: 1, normalScale: 0.2 },
    people: { tile: 1, roughness: 0.9, normalScale: 0.2 },
  };
  return { map, normalMap, ...tuning[family] };
}

/** One generated detail set per surface family, shared by every phase and instance. */
export function surfaceDetail(family: SurfaceFamily): SurfaceDetail {
  let detail = DETAILS.get(family);
  if (!detail) {
    detail = buildDetail(family);
    DETAILS.set(family, detail);
  }
  return detail;
}

/** A world-scale UV tile size for a geometry, applied once when it is painted. */
function scaleSurfaceUv(geometry: THREE.BufferGeometry, family: SurfaceFamily): void {
  const uv = geometry.getAttribute('uv');
  if (!uv) return;
  const scale = 1 / surfaceDetail(family).tile;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * scale, uv.getY(i) * scale);
  uv.needsUpdate = true;
}

/** Rewrite BoxGeometry's per-face 0..1 UVs to world metres (paint divides by the family tile). */
function boxUv(geometry: THREE.BufferGeometry, w: number, h: number, d: number): void {
  const uv = geometry.getAttribute('uv');
  if (!uv) return;
  const dims: [number, number][] = [
    [d, h],
    [d, h],
    [w, d],
    [w, d],
    [w, h],
    [w, h],
  ];
  for (let face = 0; face < 6; face++) {
    const [su, sv] = dims[face]!;
    for (let i = 0; i < 4; i++) {
      const index = face * 4 + i;
      uv.setXY(index, uv.getX(index) * su, uv.getY(index) * sv);
    }
  }
  uv.needsUpdate = true;
}

/** Rewrite a cylinder/cone/sphere's 0..1 UVs to world metres around and along the primitive. */
function wrapUv(geometry: THREE.BufferGeometry, around: number, along: number): void {
  const uv = geometry.getAttribute('uv');
  if (!uv) return;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * around, uv.getY(i) * along);
  uv.needsUpdate = true;
}

type HeightAt = (x: number, z: number) => number;

/** Deterministic per-piece shade so merged geometry keeps a hand-laid, non-flat surface. */
function shadeFor(geometry: THREE.BufferGeometry, salt: number): number {
  const position = geometry.getAttribute('position');
  if (!position || position.count === 0) return 1;
  const h = Math.sin(position.getX(0) * 12.9898 + position.getZ(0) * 78.233 + salt) * 43758.5453;
  return 0.94 + (h - Math.floor(h)) * 0.08;
}

export function paint(geometry: THREE.BufferGeometry, color: THREE.Color, salt = 0): THREE.BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  if (flat !== geometry) geometry.dispose();
  const family = surfaceForColor(color);
  scaleSurfaceUv(flat, family);
  const count = flat.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  const tint = color.clone().multiplyScalar(shadeFor(flat, salt));
  for (let i = 0; i < count; i++) {
    colors[i * 3] = tint.r;
    colors[i * 3 + 1] = tint.g;
    colors[i * 3 + 2] = tint.b;
  }
  flat.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  flat.userData.surface = family;
  return flat;
}

export function box(
  parts: Parts,
  color: THREE.Color,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  ry = 0,
): void {
  const g = new THREE.BoxGeometry(w, h, d);
  boxUv(g, w, h, d);
  if (ry) g.rotateY(ry);
  g.translate(x, y + h / 2, z);
  parts.push(paint(g, color));
}

/**
 * Bake contact AO and low-frequency colour variation into a merged kit geometry. `groundAt` returns
 * the local ground under a vertex (site-space Y), so the AO follows the slope instead of the site
 * datum: a hut at 7 m on the hillside still darkens at its footing. The macro octaves sit inside the
 * 32–64 m band (≈50 m and ≈33 m); the detail map already covers 1–2 m.
 */
export function ageSurface(geometry: THREE.BufferGeometry, groundAt: HeightAt): void {
  const position = geometry.getAttribute('position');
  const color = geometry.getAttribute('color');
  const normal = geometry.getAttribute('normal');
  if (!position || !color) return;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const height = smoothstep(0, 1.6, y - groundAt(x, z));
    const nY = normal ? Math.abs(normal.getY(i)) : 0.5;
    const ao = nY > 0.7 ? 0.94 + 0.06 * height : 0.74 + 0.26 * height;
    const macro = 0.9 + 0.1 * (noise2(x * 0.02, z * 0.02) * 0.7 + noise2(x * 0.03 + 13.7, z * 0.03 - 7.1) * 0.3);
    const scale = ao * macro;
    color.setXYZ(
      i,
      Math.min(1, color.getX(i) * scale),
      Math.min(1, color.getY(i) * scale),
      Math.min(1, color.getZ(i) * scale),
    );
  }
  color.needsUpdate = true;
}

export function cylinder(
  parts: Parts,
  color: THREE.Color,
  x: number,
  y: number,
  z: number,
  rTop: number,
  rBottom: number,
  h: number,
  segments = 10,
): void {
  const g = new THREE.CylinderGeometry(rTop, rBottom, h, segments);
  wrapUv(g, Math.PI * (rTop + rBottom), h);
  g.translate(x, y + h / 2, z);
  parts.push(paint(g, color));
}

export function cone(
  parts: Parts,
  color: THREE.Color,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  segments = 8,
  ry = 0,
): void {
  const g = new THREE.ConeGeometry(r, h, segments);
  wrapUv(g, Math.PI * 2 * r, h);
  if (ry) g.rotateY(ry);
  g.translate(x, y + h / 2, z);
  parts.push(paint(g, color));
}

export function sphere(parts: Parts, color: THREE.Color, x: number, y: number, z: number, r: number): void {
  const g = new THREE.SphereGeometry(r, 6, 5);
  wrapUv(g, Math.PI * 2 * r, Math.PI * r);
  g.translate(x, y, z);
  parts.push(paint(g, color));
}

export function rock(parts: Parts, x: number, y: number, z: number, r: number, color = AYLLU.rock, spin = 0): void {
  const g = new THREE.DodecahedronGeometry(r, 0);
  g.scale(1, 0.8, 1);
  if (spin) g.rotateY(spin);
  g.translate(x, y + r * 0.45, z);
  parts.push(paint(g, color));
}

/** Local XZ offset rotated the same way as `Object3D.rotateY`. */
function rotate(lx: number, lz: number, ry: number): { x: number; z: number } {
  const cos = Math.cos(ry);
  const sin = Math.sin(ry);
  return { x: lx * cos + lz * sin, z: -lx * sin + lz * cos };
}

function vec(x: number, y: number, z: number): THREE.Vector3 {
  return new THREE.Vector3(x, y, z);
}

/** Whether the triangle would face into the volume; computed without mutating the caller's points. */
function facesInward(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, interior: THREE.Vector3): boolean {
  const normal = vec(b.x - a.x, b.y - a.y, b.z - a.z).cross(vec(c.x - a.x, c.y - a.y, c.z - a.z));
  const mid = vec((a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3, (a.z + b.z + c.z) / 3).sub(interior);
  return normal.dot(mid) < 0;
}

function quad(
  parts: Parts,
  color: THREE.Color,
  a: THREE.Vector3,
  b: THREE.Vector3,
  c: THREE.Vector3,
  d: THREE.Vector3,
  interior: THREE.Vector3,
  salt = 0,
): void {
  // Swap the quad's order, never the caller's Vector3s: gable faces reuse their corner points.
  const [p, q, r, s] = facesInward(a, b, c, interior) ? [a, d, c, b] : [a, b, c, d];
  const u = Math.max(1, p!.distanceTo(q!));
  const v = Math.max(1, p!.distanceTo(s!));
  const g = new THREE.BufferGeometry();
  g.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [p!.x, p!.y, p!.z, q!.x, q!.y, q!.z, r!.x, r!.y, r!.z, p!.x, p!.y, p!.z, r!.x, r!.y, r!.z, s!.x, s!.y, s!.z],
      3,
    ),
  );
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  g.computeVertexNormals();
  parts.push(paint(g, color, salt));
}

export interface SlabOptions {
  readonly x: number;
  readonly z: number;
  readonly w: number;
  readonly d: number;
  readonly ry?: number;
  /** Explicit top; otherwise the highest ground under the footprint plus `lift`. */
  readonly top?: number;
  /** Height above the highest corner; default 0.12. */
  readonly lift?: number;
  /** How far the slab is buried under the lowest corner; default 0.8. */
  readonly burial?: number;
  readonly getHeight: HeightAt;
}

/**
 * A terrain-conformed plinth: flat top at the highest corner, sides dropping below the lowest one.
 * This is what keeps houses, canchas and terraces from floating on a slope.
 */
export function slab(parts: Parts, color: THREE.Color, o: SlabOptions): number {
  const ry = o.ry ?? 0;
  const hw = o.w / 2;
  const hd = o.d / 2;
  const local: [number, number][] = [
    [-hw, -hd],
    [hw, -hd],
    [hw, hd],
    [-hw, hd],
  ];
  const rotateToWorld = ([lx, lz]: [number, number]): { x: number; z: number } => {
    const r = rotate(lx, lz, ry);
    return { x: o.x + r.x, z: o.z + r.z };
  };
  const world = local.map(rotateToWorld);
  // A 3x3 sample, not only the corners: a terrain bulge inside the footprint must not bury the top.
  const heights: number[] = [];
  for (let i = 0; i <= 2; i++) {
    for (let j = 0; j <= 2; j++) {
      const p = rotateToWorld([-hw + (o.w * i) / 2, -hd + (o.d * j) / 2]);
      heights.push(o.getHeight(p.x, p.z));
    }
  }
  const top = o.top ?? Math.max(...heights) + (o.lift ?? 0.12);
  const bottom = Math.min(...heights) - (o.burial ?? 0.8);
  const interior = vec(o.x, (top + bottom) / 2, o.z);
  const t = world.map((p) => vec(p.x, top, p.z));
  const b = world.map((p) => vec(p.x, bottom, p.z));
  quad(parts, color, t[0]!, t[1]!, t[2]!, t[3]!, interior, 3);
  quad(parts, color, b[0]!, b[1]!, b[2]!, b[3]!, interior, 3);
  // Two stone courses per side: a tall plinth or terrace face reads as masonry, not concrete.
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    for (let course = 0; course < 2; course++) {
      const y0 = bottom + ((top - bottom) * course) / 2;
      const y1 = bottom + ((top - bottom) * (course + 1)) / 2;
      quad(
        parts,
        color,
        vec(b[i]!.x, y0, b[i]!.z),
        vec(b[j]!.x, y0, b[j]!.z),
        vec(b[j]!.x, y1, b[j]!.z),
        vec(b[i]!.x, y1, b[i]!.z),
        interior,
        course === 0 ? 2 : 6,
      );
    }
  }
  return top;
}

/**
 * A thin paved disc that follows the ground vertex by vertex. Plazas use this instead of a levelled
 * platform: the mission places a building on the Inticancha plaza, so its floor must stay at grade.
 */
export function conformedDisc(
  parts: Parts,
  color: THREE.Color,
  x: number,
  z: number,
  radius: number,
  getHeight: HeightAt,
  rings = 6,
  sectors = 40,
  lift = 0.05,
): number {
  const positions: number[] = [x, getHeight(x, z) + lift, z];
  const uvs: number[] = [x, z];
  for (let ring = 1; ring <= rings; ring++) {
    const r = (radius * ring) / rings;
    for (let s = 0; s < sectors; s++) {
      const a = (s / sectors) * Math.PI * 2;
      const px = x + Math.cos(a) * r;
      const pz = z + Math.sin(a) * r;
      positions.push(px, getHeight(px, pz) + lift, pz);
      uvs.push(px, pz);
    }
  }
  const indices: number[] = [];
  for (let s = 0; s < sectors; s++) {
    indices.push(0, 1 + ((s + 1) % sectors), 1 + s);
  }
  for (let ring = 1; ring < rings; ring++) {
    const inner = 1 + (ring - 1) * sectors;
    const outer = 1 + ring * sectors;
    for (let s = 0; s < sectors; s++) {
      const next = (s + 1) % sectors;
      indices.push(inner + s, inner + next, outer + next);
      indices.push(inner + s, outer + next, outer + s);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  parts.push(paint(g, color));
  return getHeight(x, z) + lift;
}

/** A gridded floor that follows the ground; used for the cancha plots the player builds on. */
export function conformedFloor(
  parts: Parts,
  color: THREE.Color,
  x: number,
  z: number,
  w: number,
  d: number,
  ry: number,
  getHeight: HeightAt,
  segments = 4,
  lift = 0.06,
): number {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let j = 0; j <= segments; j++) {
    for (let i = 0; i <= segments; i++) {
      const r = rotate(-w / 2 + (w * i) / segments, -d / 2 + (d * j) / segments, ry);
      const px = x + r.x;
      const pz = z + r.z;
      positions.push(px, getHeight(px, pz) + lift, pz);
      uvs.push(px, pz);
    }
  }
  for (let j = 0; j < segments; j++) {
    for (let i = 0; i < segments; i++) {
      const a = j * (segments + 1) + i;
      const b = a + 1;
      const c = a + segments + 1;
      const dd = c + 1;
      indices.push(a, c, b, b, c, dd);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  parts.push(paint(g, color));
  return getHeight(x, z) + lift;
}

/** Metres between two rows of a plot. */
const CROP_ROW = 0.95;
/** Metres between two plants of a row, and how much larger than on a building's plot each one stands. */
const HAMLET_SOWN: Record<CropId, { step: number; size: number }> = {
  maize: { step: 0.6, size: 1.45 },
  quinoa: { step: 0.6, size: 1.5 },
  potato: { step: 0.7, size: 1.5 },
  bean: { step: 0.7, size: 1.5 },
  cotton: { step: 0.8, size: 1.5 },
  squash: { step: 1, size: 1.5 },
};

/** One row of a plot, plant by plant, each turned and sized by its place. */
function cropRow(parts: Parts, f: AylluField, crop: CropId, z: number, getHeight: HeightAt): void {
  const { step, size } = HAMLET_SOWN[crop];
  const count = Math.floor((f.w * 0.88) / step);
  const at = new THREE.Object3D();
  const plant = cropParts(crop).map((part) => ({ geometry: part.geometry(), tone: new THREE.Color(part.color) }));
  for (let k = 0; k <= count; k++) {
    const wave = Math.sin(k * 91.7 + z * 57.3 + f.x * 13.1) * 43758.5453;
    const t = wave - Math.floor(wave);
    const x = f.x + (k - count / 2) * step + (t - 0.5) * 0.16;
    const pz = z + (((t * 7) % 1) - 0.5) * 0.16;
    at.position.set(x, getHeight(x, pz) + 0.12, pz);
    at.rotation.y = t * Math.PI * 2;
    at.scale.setScalar(size * (0.82 + 0.36 * t));
    at.updateMatrix();
    for (const { geometry, tone } of plant) {
      const leaf = geometry.clone().applyMatrix4(at.matrix);
      const colors = new Float32Array(leaf.getAttribute('position').count * 3);
      for (let i = 0; i < colors.length; i += 3) tone.toArray(colors, i);
      leaf.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      leaf.userData.surface = (f.irrigated ? 'cropsWet' : 'crops') satisfies SurfaceFamily;
      leaf.userData.plot = `${f.x},${f.z}`;
      parts.push(leaf);
    }
  }
  for (const { geometry } of plant) geometry.dispose();
}

/**
 * A stepped, terraced plot: every strip gets a flat top at its own highest ground and a buried stone
 * face, so a field on the valley slope reads as work, not as a floating brown rectangle.
 */
export function terracedField(parts: Parts, f: AylluField, getHeight: HeightAt): void {
  const steps = 2;
  const depth = f.d / steps;
  for (let i = 0; i < steps; i++) {
    const cz = f.z - f.d / 2 + depth * (i + 0.5);
    // The plot follows the relief instead of sitting in a raised planter box; only the downhill edge
    // gets a retaining face.
    conformedFloor(parts, AYLLU.earth, f.x, cz, f.w, depth, 0, getHeight, 4, 0.08);
    const lip = cz + depth / 2;
    const face = conformWallGeometry({
      x: f.x,
      z: lip,
      size: f.w,
      yaw: 0,
      height: 0.42,
      depth: 0.32,
      offset: 0.04,
      getHeight,
      segment: 1.2,
    });
    parts.push(paint(face, AYLLU.darkStone));
    const rows = Math.max(2, Math.round(depth / CROP_ROW));
    for (let r = 0; r < rows; r++) {
      const rz = cz + (r - (rows - 1) / 2) * (depth / rows) * 0.9;
      // The ridge is low earth that follows the slope; what reads from the camera is the plants.
      conformedFloor(parts, AYLLU.tilled, f.x, rz, f.w * 0.92, 0.42, 0, getHeight, 4, 0.13);
      cropRow(parts, f, f.crops[(i * rows + r) % f.crops.length]!, rz, getHeight);
    }
    // A shallow irrigation furrow along the uphill edge.
    box(parts, AYLLU.earth, f.x, getHeight(f.x, cz - depth / 2) + 0.04, cz - depth / 2 + 0.2, f.w * 0.9, 0.06, 0.22);
  }
  rock(parts, f.x - f.w / 2 + 0.8, getHeight(f.x - f.w / 2 + 0.8, f.z), f.z - f.d / 2 + 0.6, 0.26);
  rock(parts, f.x + f.w / 2 - 1.1, getHeight(f.x + f.w / 2 - 1.1, f.z), f.z + f.d / 2 - 0.5, 0.2);
}

/**
 * The bare earth of a plaza or a quarter's yard, where the terrain cannot wear it itself (`TroddenGround`). It follows
 * the ground, since the player builds next to it. Nothing is paved: no source gives Manco's town a paved plaza or an altar.
 */
export function troddenYard(parts: Parts, x: number, z: number, radius: number, getHeight: HeightAt): number {
  conformedDisc(parts, AYLLU.packedEarth, x, z, radius, getHeight, 6, 40, 0.1);
  return getHeight(x, z) + 0.1;
}

/** Hearth, pots and a drying rack: the small props that make a hamlet lived in at RTS distance. */
export function villageDressing(
  parts: Parts,
  x: number,
  z: number,
  getHeight: HeightAt,
  phase: 'camp' | 'village',
  yard = true,
  base?: number,
  detail = true,
): number {
  const yardTop =
    base ??
    (yard
      ? conformedDisc(parts, AYLLU.packedEarth, x, z, phase === 'camp' ? 2 : 2.8, getHeight, 3, 20, 0.08)
      : getHeight(x, z));
  const hearth = yardTop;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    rock(parts, x + 0.6 + Math.cos(a) * 0.62, hearth - 0.1, z + 0.4 + Math.sin(a) * 0.62, 0.2, AYLLU.darkStone);
  }
  box(parts, AYLLU.mouth, x + 0.6, hearth - 0.02, z + 0.4, 0.7, 0.08, 0.7);
  for (const [ox, oz, r] of [
    [-1.4, 1.0, 0.22],
    [-1.0, 1.35, 0.17],
  ] as const) {
    cylinder(parts, AYLLU.earth, x + ox, yardTop, z + oz, r * 0.7, r, 0.36, 7);
  }
  const rackX = x - 1.8;
  const rackZ = z - 1.1;
  const rackY = yardTop;
  box(parts, AYLLU.wood, rackX, rackY, rackZ - 0.55, 0.1, 1.3, 0.1);
  box(parts, AYLLU.wood, rackX, rackY, rackZ + 0.55, 0.1, 1.3, 0.1);
  box(parts, AYLLU.wood, rackX, rackY + 1.15, rackZ, 0.08, 0.08, 1.3);
  // Woodpile, low yard wall and midden: the hamlet reads as a working household, not four boxes.
  for (let i = 0; i < 4; i++) {
    cylinder(parts, AYLLU.wood, x + 1.5 + (i % 2) * 0.22, yardTop + i * 0.14, z - 1.9, 0.1, 0.1, 1.1, 5);
  }
  for (const side of [-1, 1]) {
    box(parts, AYLLU.darkStone, x + side * 2.3, yardTop, z - 1.4, 0.34, 0.55, 2.0, side * 0.08);
  }
  for (let i = 0; i < 4; i++) {
    rock(parts, x - 1.2 + i * 0.28, yardTop - 0.1, z + 1.6 + (i % 2) * 0.2, 0.14 + (i % 3) * 0.04, AYLLU.darkStone);
  }
  box(parts, AYLLU.mouth, x - 0.7, yardTop - 0.02, z + 1.7, 0.9, 0.05, 0.7);
  if (detail) householdDetail(parts, x, z, yardTop);
  return yardTop;
}

/**
 * Household detail around a yard: a backstrap loom and a pottery pair. All of it merges into the
 * existing stone/earth families, so the extra lived-in detail costs no draw calls; the geometry budget
 * is a few hundred triangles. The late Inticancha phases skip earth shadows, so the props are matte.
 */
function householdDetail(parts: Parts, x: number, z: number, yardTop: number): void {
  // Loom: four posts, two beams and a hanging panel, set beside the house wall.
  const lx = x + 1.45;
  const lz = z + 1.35;
  for (const [ox, oz] of [
    [-0.42, -0.32],
    [0.42, -0.32],
    [-0.42, 0.32],
    [0.42, 0.32],
  ] as const) {
    box(parts, AYLLU.timber, lx + ox, yardTop, lz + oz, 0.07, 1.15, 0.07);
  }
  box(parts, AYLLU.timber, lx, yardTop + 1.1, lz, 0.92, 0.07, 0.07);
  box(parts, AYLLU.timber, lx, yardTop + 0.42, lz, 0.92, 0.06, 0.06);
  box(parts, AYLLU.textile, lx, yardTop + 0.5, lz, 0.72, 0.55, 0.03);
  // Pottery pair: two jars of different heights and mouths.
  for (const [ox, oz, r, h] of [
    [-0.35, -1.55, 0.18, 0.3],
    [0.55, -1.35, 0.2, 0.36],
  ] as const) {
    cylinder(parts, AYLLU.earth, x + ox, yardTop, z + oz, r * 0.8, r, h, 7);
    cylinder(parts, AYLLU.darkStone, x + ox, yardTop + h, z + oz, r * 0.62, r * 0.74, 0.06, 7);
  }
}

/** Offerings at the huaca: a stone cairn, two jars and a folded cloth at the platform edge. */
/** What stood before the older huaca already: two jars of chicha and a stack of small stones, on the bare ground. */
export function shrineOfferings(parts: Parts, x: number, z: number, getHeight: HeightAt): void {
  for (let i = 0; i < 5; i++) {
    const [rx, rz] = [x - 1.9 + (i % 2) * 0.3, z + 2.5 + Math.floor(i / 2) * 0.22];
    rock(parts, rx, getHeight(rx, rz) + i * 0.16, rz, 0.22 - i * 0.015, AYLLU.darkStone, i);
  }
  for (const [dx, dz, r] of [
    [1.75, 2.45, 0.26],
    [2.3, 2.2, 0.2],
  ] as const) {
    const y = getHeight(x + dx, z + dz) - 0.02;
    cylinder(parts, AYLLU.earth, x + dx, y, z + dz, r, r * 0.7, r * 1.3, 8);
    cylinder(parts, AYLLU.earth, x + dx, y + r * 1.3, z + dz, r * 0.5, r, r * 0.9, 8);
    cylinder(parts, AYLLU.plaster, x + dx, y + r * 2.2, z + dz, r * 0.62, r * 0.5, r * 0.3, 8);
  }
}

/** What the Ayar leave to their brother: a cloth on the ground with ears of maize on it. */
export function ayarOffering(parts: Parts, x: number, z: number, getHeight: HeightAt): void {
  const y = getHeight(x, z);
  box(parts, AYLLU.offeringCloth, x, y + 0.01, z, 1.15, 0.05, 0.8, 0.2);
  for (let i = 0; i < 7; i++) {
    const [cx, cz] = [x - 0.36 + (i % 4) * 0.24, z - 0.16 + Math.floor(i / 4) * 0.32];
    const ear = new THREE.CapsuleGeometry(0.055, 0.17, 2, 6);
    ear.rotateX(Math.PI / 2);
    ear.rotateY(0.2 + ((i * 5) % 3) * 0.25);
    ear.translate(cx, y + 0.11, cz);
    parts.push(paint(ear, AYLLU.maize, i));
  }
}

/**
 * A boundary cairn at a field's downhill corner: four stacked stones on the stone family, so it costs no draw
 * call. A presentation abstraction of the stone markers between plots, not a documented monument.
 */
export function fieldCairn(parts: Parts, f: AylluField, getHeight: HeightAt): void {
  const x = f.x + f.w / 2 + 0.7;
  const z = f.z + f.d / 2 - 0.5;
  const y = getHeight(x, z);
  for (let i = 0; i < 4; i++) {
    rock(
      parts,
      x + (i % 2) * 0.16 - 0.08,
      y - 0.06 + i * 0.16,
      z + (i === 1 ? 0.1 : 0),
      0.24 - i * 0.04,
      AYLLU.darkStone,
      i,
    );
  }
}

/**
 * Storage jars at the plaza edge, set between the four approaches. They merge into the earth and
 * stone families: a few hundred triangles, no draw call.
 */
export function plazaJars(parts: Parts, x: number, z: number, radius: number, getHeight: HeightAt): void {
  for (const [angle, r, h] of [
    [Math.PI * 0.25, 0.22, 0.42],
    [Math.PI * 0.3, 0.17, 0.32],
    [Math.PI * 1.25, 0.2, 0.38],
  ] as const) {
    const jx = x + Math.cos(angle) * (radius - 0.9);
    const jz = z + Math.sin(angle) * (radius - 0.9);
    const base = getHeight(jx, jz);
    cylinder(parts, AYLLU.earth, jx, base, jz, r * 0.8, r, h, 7);
    cylinder(parts, AYLLU.darkStone, jx, base + h, jz, r * 0.62, r * 0.74, 0.06, 7);
  }
}

/** Dry-stone terrace: a retaining face conformed to the slope, with a thin cap. */
export function retainingTerrace(
  parts: Parts,
  terrace: { x: number; z: number; w: number; d: number; ry: number },
  getHeight: HeightAt,
): void {
  const top = slab(parts, AYLLU.darkStone, {
    x: terrace.x,
    z: terrace.z,
    w: terrace.w,
    d: terrace.d,
    ry: terrace.ry,
    lift: 0.9,
    burial: 1.4,
    getHeight,
  });
  slab(parts, AYLLU.stone, {
    x: terrace.x,
    z: terrace.z,
    w: terrace.w + 0.3,
    d: terrace.d + 0.3,
    ry: terrace.ry,
    top: top + 0.14,
    burial: 0.4,
    getHeight,
  });
}

/** Rewrite the UVs of an uneven rock from world positions, so the detail map keeps its size on every face. */
function rockUv(g: THREE.BufferGeometry): void {
  const p = g.getAttribute('position');
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = p.getX(i) + p.getZ(i) * 0.7;
    uv[i * 2 + 1] = p.getY(i) + (p.getZ(i) - p.getX(i)) * 0.3;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

/** Smooth deterministic relief from a few crossed waves, in -1..1. */
function relief(x: number, y: number, z: number): number {
  return (
    Math.sin(x * 0.9 + y * 0.5) * 0.45 +
    Math.sin(z * 1.3 - x * 0.6 + 1.7) * 0.3 +
    Math.sin(y * 1.9 + z * 0.8 + x * 0.4 + 0.6) * 0.25
  );
}

/**
 * Huanacaure's huaca as Cobo describes it (Relación de los ceques): a stone of medium size, without figure and
 * somewhat tapered. No niche and no carving. It is what Ayar Uchu becomes, seated on the shoulders of the older huaca.
 */
export function shrineStone(parts: Parts, x: number, z: number, base: number): void {
  const half = 1.02;
  const g = cragGeometry({ along: 0, out: 0, rx: 0.86, ry: half, rz: 0.74, lift: 0, turn: 0 }, 4, 37);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const taper = 1 - 0.3 * ((p.getY(i) + half) / (2 * half));
    p.setXYZ(i, p.getX(i) * taper, p.getY(i), p.getZ(i) * taper);
  }
  g.computeVertexNormals();
  rockUv(g);
  g.translate(x, base + half * 0.85, z);
  parts.push(paint(g, AYLLU.rock));
}

/** The three openings of the hill in the order Sarmiento gives them (ch. XI): offset along the face and size. */
const HILL_WINDOWS = [
  // Maras-tocco, the way out of the Maras.
  { along: -5.6, w: 1.6, h: 2.6 },
  // Ccapac-tocco, the rich window in the middle: the Ayar's own.
  { along: 0, w: 2.3, h: 3.1 },
  // Sutic-tocco, the way out of the Tambos.
  { along: 5.5, w: 1.6, h: 2.6 },
] as const;

/** One crag of the hill: its centre along and across the face, its half sizes and how high its middle stands. */
interface Crag {
  readonly along: number;
  readonly out: number;
  readonly rx: number;
  readonly ry: number;
  readonly rz: number;
  readonly lift: number;
  readonly turn: number;
}

/** How far out of the hill's middle the dark of the openings stands. */
const HILL_MOUTH = 2.35;

/** The body of the hill, behind the openings. */
const HILL_BODY: readonly Crag[] = [
  { along: 0.6, out: -1.3, rx: 6.6, ry: 7.2, rz: 4.2, lift: 0.2, turn: 0.1 },
  { along: -6.4, out: -1.2, rx: 4.6, ry: 5.6, rz: 3.2, lift: 0, turn: -0.2 },
  { along: 6.6, out: -1.2, rx: 4.4, ry: 4.9, rz: 3.2, lift: 0, turn: 0.2 },
];
/** The boulders before it: the openings are the gaps they leave, each roofed by a block wedged further in. */
const HILL_FRONT: readonly Crag[] = [
  { along: -8.3, out: 2.6, rx: 2.3, ry: 3.4, rz: 1.9, lift: 0.3, turn: 0.2 },
  { along: -2.95, out: 2.9, rx: 1.9, ry: 4.5, rz: 1.9, lift: 0.3, turn: -0.12 },
  { along: 2.95, out: 2.8, rx: 1.9, ry: 4, rz: 2, lift: 0.3, turn: 0.16 },
  { along: 8.2, out: 2.5, rx: 2.2, ry: 3, rz: 1.9, lift: 0.2, turn: -0.2 },
  { along: -5.6, out: 1.5, rx: 2.3, ry: 1.2, rz: 1.5, lift: 3.9, turn: 0.1 },
  { along: 0.1, out: 1.9, rx: 2.8, ry: 1.5, rz: 1.7, lift: 4.75, turn: -0.08 },
  { along: 5.5, out: 1.5, rx: 2.3, ry: 1.2, rz: 1.5, lift: 3.8, turn: -0.14 },
];

/** A broken crag: a mass split along flat faces, weathered a little, with the beds of the rock across it. */
function cragGeometry(c: Crag, detail: number, seed: number): THREE.BufferGeometry {
  const ball = new THREE.IcosahedronGeometry(1, detail);
  ball.deleteAttribute('normal');
  ball.deleteAttribute('uv');
  const g = mergeVertices(ball, 1e-4);
  ball.dispose();
  const rng = lcg(seed * 7919);
  const faces = Array.from({ length: 11 + Math.round(detail * 0.7) }, () => {
    const up = rng() * 1.5 - 0.55;
    const a = rng() * Math.PI * 2;
    const flat = Math.sqrt(Math.max(0, 1 - Math.min(1, up * up)));
    return {
      n: new THREE.Vector3(Math.cos(a) * flat, Math.min(1, up), Math.sin(a) * flat).normalize(),
      d: 0.7 + rng() * 0.24,
    };
  });
  const p = g.getAttribute('position');
  const u = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    u.fromBufferAttribute(p, i).normalize();
    let k = 1.02;
    for (const { n, d } of faces) {
      const facing = n.dot(u);
      if (facing > 0.05) k = Math.min(k, d / facing);
    }
    const [wx, wy, wz] = [u.x * c.rx + seed * 3.7, u.y * c.ry + seed, u.z * c.rz - seed * 2.3];
    k *=
      1 +
      relief(wx * 2.3, wy * 2.1, wz * 2.3) * 0.045 +
      relief(wx * 5.3, wy * 4.7, wz * 5.1) * 0.02 +
      relief(wx * 0.8, wy * 0.7, wz * 0.8) * 0.07;
    // Beds: each course of rock steps back a little from the one under it.
    const y = u.y * c.ry * k;
    const bed = y / 1.4 - Math.floor(y / 1.4);
    const step = 1 - 0.05 * bed;
    p.setXYZ(i, u.x * c.rx * k * step, y, u.z * c.rz * k * step);
  }
  const rock = toCreasedNormals(g, 0.42);
  if (rock !== g) g.dispose();
  return rock;
}

/**
 * The hill of Tambotoco with its three openings: crags and large rocks with caves beneath, as Bingham saw Puma Orco,
 * which Bauer proposes for the place. Nothing here is built or carved: the masonry windows are a later look. Three
 * openings are Sarmiento's (Betanzos has one, a man's crawl wide); that people walk through them is the game's size.
 */
export function caveHill(
  parts: Parts,
  x: number,
  z: number,
  yaw: number,
  size: { length: number; depth: number },
  getHeight: HeightAt,
): void {
  const at = (lx: number, lz: number): { x: number; z: number } => {
    const r = rotate(lx, lz, yaw);
    return { x: x + r.x, z: z + r.z };
  };
  const base = getHeight(x, z);
  [...HILL_BODY, ...HILL_FRONT].forEach((c, i) => {
    const g = cragGeometry(c, i < HILL_BODY.length ? 10 : 7, i + 1);
    const q = at(c.along, c.out);
    g.rotateY(yaw + c.turn);
    g.translate(q.x, (c.lift > 2 ? base : Math.min(base, getHeight(q.x, q.z))) + c.lift, q.z);
    rockUv(g);
    parts.push(paint(g, AYLLU.rock));
  });
  for (const { along, w, h } of HILL_WINDOWS) {
    // The dark behind the gap: wider than it, so only the boulders draw its outline.
    const hole = new THREE.PlaneGeometry(w + 1.2, h + 1.2);
    hole.rotateY(yaw);
    const mouth = at(along, HILL_MOUTH);
    hole.translate(mouth.x, base + h / 2, mouth.z);
    parts.push(paint(hole, AYLLU.mouth));
  }
  // Fallen blocks at the foot: the crag meets the slope instead of standing on it like a stage flat.
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2 + (i % 3) * 0.05;
    const [lx, lz] = [
      Math.cos(a) * (size.length + 0.9 + (i % 3) * 0.7),
      Math.sin(a) * (size.depth + 0.4 + (i % 4) * 0.6),
    ];
    if (lz > 0 && HILL_WINDOWS.some((window) => Math.abs(window.along - lx) < window.w / 2 + 0.8)) continue;
    const r = 0.3 + ((i * 7) % 5) * 0.16;
    const g = cragGeometry({ along: 0, out: 0, rx: r * 1.25, ry: r * 0.85, rz: r, lift: 0, turn: 0 }, 1, i + 11);
    const q = at(lx, lz);
    g.rotateY(i * 1.3);
    g.translate(q.x, getHeight(q.x, q.z) + r * 0.25, q.z);
    rockUv(g);
    parts.push(paint(g, AYLLU.rock));
  }
}

/** Where Ayar Uchu's stone rests: the shoulders of the older huaca, above the ground and behind its head. */
export const HUACA_SHOULDERS = { y: 3.15, z: -0.42 } as const;

/** The older huaca: a foot, a body with two shoulders and a head, each an unworked crag. */
const OLD_HUACA: readonly Crag[] = [
  { along: 0, out: -0.2, rx: 2, ry: 1.2, rz: 1.5, lift: 0.4, turn: 0.2 },
  { along: 0, out: -0.2, rx: 1.45, ry: 1.7, rz: 1.1, lift: 1.7, turn: -0.08 },
  { along: -0.95, out: -0.2, rx: 0.85, ry: 0.95, rz: 0.85, lift: 2.5, turn: 0.3 },
  { along: 0.95, out: -0.2, rx: 0.85, ry: 0.9, rz: 0.85, lift: 2.4, turn: -0.4 },
  { along: 0.05, out: 0.4, rx: 0.62, ry: 0.72, rz: 0.6, lift: 3.6, turn: 0.3 },
];
/** The living rock of the summit round it, low and open to the south, where people come up. */
const SUMMIT_LEDGES: readonly Crag[] = [
  { along: -2.3, out: -0.9, rx: 1.5, ry: 0.75, rz: 1.3, lift: 0.1, turn: 0.5 },
  { along: 2.2, out: -1.2, rx: 1.4, ry: 0.95, rz: 1.2, lift: 0.1, turn: -0.4 },
  { along: -0.7, out: -2.2, rx: 1.9, ry: 0.85, rz: 1.1, lift: 0.05, turn: 0.1 },
  { along: 3.2, out: 0.2, rx: 0.8, ry: 0.4, rz: 0.7, lift: 0.05, turn: 0.9 },
  { along: -3.3, out: 0.5, rx: 0.7, ry: 0.35, rz: 0.8, lift: 0.05, turn: -0.7 },
];

/**
 * The huaca the Ayar find on Huanacaure: "in human shape" (Sarmiento, ch. XII), a great rock with a man's figure
 * (Molina). An unworked crag whose outline suggests one, its exact form the game's; nothing is built on the summit.
 */
export function summitHuaca(parts: Parts, x: number, z: number, getHeight: HeightAt): void {
  const base = getHeight(x, z);
  [...OLD_HUACA, ...SUMMIT_LEDGES].forEach((c, i) => {
    const g = cragGeometry(c, i < OLD_HUACA.length ? 5 : 3, i + 23);
    g.rotateY(c.turn);
    g.translate(x + c.along, base + c.lift, z + c.out);
    rockUv(g);
    parts.push(paint(g, AYLLU.rock));
  });
}

/** The boulder Tambochacay sets against Capac Tocco (Sarmiento, ch. XII), to stand in the middle gap of the hill. */
export function sealBoulder(): THREE.BufferGeometry {
  return cragGeometry({ along: 0, out: 0, rx: 1.75, ry: 2.1, rz: 1.15, lift: 0, turn: 0 }, 8, 5);
}

/**
 * A worn footpath: an earth ribbon conformed step by step, irregular flagstones and a few curb stones.
 * Small enough to follow the Pacaritambo slope without floating at either end.
 */
/** A small stone slab bridge over the acequia: two abutments, a deck and low parapets. */
export function stoneBridge(
  parts: Parts,
  bridge: { readonly x: number; readonly z: number; readonly yaw: number; readonly w: number; readonly d: number },
  getHeight: HeightAt,
): void {
  const { x, z, yaw, w, d } = bridge;
  const at = (lx: number, lz: number): { x: number; z: number } => {
    const r = rotate(lx, lz, yaw);
    return { x: x + r.x, z: z + r.z };
  };
  const ends = [at(0, -d / 2), at(0, d / 2)];
  const deckY = Math.max(...ends.map((p) => getHeight(p.x, p.z))) + 0.5;
  box(parts, AYLLU.stone, x, deckY, z, w, 0.18, d, yaw);
  for (const side of [-1, 1]) {
    const p = at(side * (w / 2 + 0.12), 0);
    box(parts, AYLLU.darkStone, p.x, deckY + 0.16, p.z, 0.22, 0.32, d, yaw);
  }
  for (const end of ends) {
    box(parts, AYLLU.darkStone, end.x, getHeight(end.x, end.z) - 0.1, end.z, w + 0.4, 0.6, 0.8, yaw);
  }
}

export function stonePath(parts: Parts, path: AylluPath, getHeight: HeightAt): void {
  const { points, width } = path;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i]!;
    const b = points[i + 1]!;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    if (len < 0.1) continue;
    const steps = Math.max(1, Math.ceil(len / 1.3));
    const yaw = Math.atan2(dx, dz);
    const px = -dz / len;
    const pz = dx / len;
    for (let s = 0; s < steps; s++) {
      const t = (s + 0.5) / steps;
      const cx = a.x + dx * t;
      const cz = a.z + dz * t;
      // A thin earth strip under the stones keeps grass from growing between every slab.
      conformedFloor(parts, AYLLU.packedEarth, cx, cz, width * 0.9, 1.3, yaw, getHeight, 2, 0.03);
      const offset = ((s % 2) - 0.5) * width * 0.28;
      const sx = cx + px * offset;
      const sz = cz + pz * offset;
      box(
        parts,
        s % 3 === 0 ? AYLLU.darkStone : AYLLU.stone,
        sx,
        getHeight(sx, sz) + 0.02,
        sz,
        0.68 + (s % 4) * 0.07,
        0.07,
        0.46 + (s % 3) * 0.05,
        yaw + ((s % 5) - 2) * 0.06,
      );
      if (s % 2 === 0) {
        for (const side of [-1, 1]) {
          const rx = cx + px * side * (width * 0.5 + 0.15);
          const rz = cz + pz * side * (width * 0.5 + 0.15);
          rock(parts, rx, getHeight(rx, rz) - 0.08, rz, 0.13 + (s % 3) * 0.03, AYLLU.rock, s);
        }
      }
    }
  }
}
