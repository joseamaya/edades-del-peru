import * as THREE from 'three';
import { dequantize } from './mergeStatic';

/**
 * The shared garments as cloth, for the missions with natural light: the shell sits closer to the chest, folds
 * run up from the sash and down to the hem, and their shade is baked in the vertex colours. It is one more copy
 * of the garment's geometry shared by everyone who wears it, so it adds no draw call and no texture per unit.
 */

/** Mean of the weave below: the colour a garment's dye is multiplied by. */
export const NATURAL_WEAVE = 0xd6d2ca;

export type ClothPart = 'tunic' | 'lower' | 'sash';

/** A woven or painted design over the garment's ground; `x`, `f` are the width (-1..1) and the height (0..1). */
export type ClothPattern = 'wari_stripe' | 'wari_tapestry' | 'chavin_chest' | 'moche_border';

const MADDER = 0x8e3a30;
const INDIGO = 0x3c4f6e;
const GOLD = 0xb98f4c;
const CREAM = 0xc4b38f;
const CHAVIN_BROWN = 0x4e3526;

/** The design's colour at a point, or null for the ground. */
const PATTERNS: Record<ClothPattern, (x: number, f: number) => number | null> = {
  // One coloured warp stripe down each side of a plain wool tunic. Plausible, not a documented piece.
  wari_stripe: (x) => (Math.abs(Math.abs(x) - 0.3) < 0.07 ? MADDER : null),
  // Tapestry tunic: plain columns between columns of tall stepped blocks.
  wari_tapestry: (x, f) => {
    const column = Math.floor(x / 0.2 + 0.5);
    if (column % 2 === 0) return MADDER;
    const row = Math.floor(f * 5.5);
    return [GOLD, INDIGO, CREAM][(((row + (column >> 1)) % 3) + 3) % 3];
  },
  // Painted cotton: a band of stepped squares between two lines, across the chest where the mantle opens.
  chavin_chest: (x, f) => {
    if (f < 0.36 || f > 0.66) return null;
    if (f < 0.41 || f > 0.61) return CHAVIN_BROWN;
    return (Math.floor(x / 0.11 + 0.5) + Math.floor(f / 0.07)) % 2 === 0 ? CHAVIN_BROWN : null;
  },
  // A red painted border over the hem.
  moche_border: (_x, f) => (f > 0.06 && f < 0.17 ? MADDER : null),
};

/** Widths (`x`) where a design changes colour: the cloth is cut along them, or its edge follows the triangles. */
const CUTS: Partial<Record<ClothPattern, readonly number[]>> = { wari_stripe: [-0.37, -0.23, 0.23, 0.37] };

/** Half of the shell's 3–4 cm off the skin, in the garment's own units (1 = half its width). */
const TAKE_IN = 0.035;
const FOLD_DEPTH = 0.028;
/** Beyond this share of the width a tunic is sleeve, which keeps its place on the arm. */
const TORSO_EDGE = 0.55;

const smooth = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Fold height (0 valley, 1 ridge), its strength and the resting shade at a point of the garment. */
function foldAt(
  part: ClothPart,
  x: number,
  f: number,
  theta: number,
): { ridge: number; strength: number; shade: number } {
  if (part === 'tunic') {
    const torso = 1 - smooth(TORSO_EDGE - 0.1, TORSO_EDGE + 0.12, Math.abs(x));
    const wave = Math.sin(theta * 9 + 1.6 * Math.sin(theta * 2) + f * 2.5);
    const gather = 1 - smooth(0.05, 0.75, f);
    // The armpit and the sash keep the light out; the cuff is a turned edge.
    const pit = Math.exp(-(((Math.abs(x) - TORSO_EDGE) / 0.12) ** 2)) * (1 - smooth(0.55, 0.85, f));
    const cuff = smooth(0.9, 0.95, Math.abs(x));
    return {
      ridge: 0.5 + 0.5 * wave,
      strength: torso * (0.25 + 0.75 * gather),
      shade: (1 - 0.22 * pit) * (1 - 0.18 * cuff) * (0.86 + 0.14 * smooth(0, 0.3, f)),
    };
  }
  const wave = Math.sin(theta * 11 + 1.3 * Math.sin(theta * 3));
  if (part === 'sash') return { ridge: 0.5 + 0.5 * wave, strength: 0.5, shade: 0.9 };
  const hem = 1 - smooth(0.02, 0.07, f);
  return {
    ridge: 0.5 + 0.5 * wave,
    strength: 0.35 + 0.65 * (1 - smooth(0.1, 0.9, f)),
    shade: (1 - 0.2 * hem) * (1 - 0.16 * smooth(0.75, 1, f)),
  };
}

/** Smooth normals across the vertices the exporter split at UV seams. */
function weldedNormals(geometry: THREE.BufferGeometry): void {
  geometry.computeVertexNormals();
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const sums = new Map<string, THREE.Vector3>();
  const keys: string[] = [];
  const n = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    const key = `${position.getX(i).toFixed(3)},${position.getY(i).toFixed(3)},${position.getZ(i).toFixed(3)}`;
    keys.push(key);
    n.fromBufferAttribute(normal, i);
    const sum = sums.get(key);
    if (sum) sum.add(n);
    else sums.set(key, n.clone());
  }
  for (const sum of sums.values()) sum.normalize();
  for (let i = 0; i < position.count; i++) {
    const sum = sums.get(keys[i])!;
    normal.setXYZ(i, sum.x, sum.y, sum.z);
  }
}

/** Bone weights of a point between two vertices: both sets blended, the four heaviest kept. */
function blendSkin(a: readonly number[], b: readonly number[], t: number): { bones: number[]; weights: number[] } {
  const sum = new Map<number, number>();
  for (let k = 0; k < 4; k++) {
    sum.set(a[k]!, (sum.get(a[k]!) ?? 0) + a[k + 4]! * (1 - t));
    sum.set(b[k]!, (sum.get(b[k]!) ?? 0) + b[k + 4]! * t);
  }
  const top = [...sum].sort((p, q) => q[1] - p[1]).slice(0, 4);
  while (top.length < 4) top.push([0, 0]);
  const total = top.reduce((all, [, w]) => all + w, 0) || 1;
  return { bones: top.map(([bone]) => bone), weights: top.map(([, w]) => w / total) };
}

/** Split the triangles of an unindexed garment along the plane `x = at`, or `y = at` with axis 1. */
function cutAcross(source: THREE.BufferGeometry, at: number, axis: 0 | 1 = 0): THREE.BufferGeometry {
  const attributes = Object.entries(source.attributes) as [string, THREE.BufferAttribute][];
  const read = (i: number): number[][] =>
    attributes.map(([, a]) => Array.from({ length: a.itemSize }, (_, c) => a.getComponent(i, c)));
  const slot = (name: string): number => attributes.findIndex(([n]) => n === name);
  const [xyz, bones, weights] = [slot('position'), slot('skinIndex'), slot('skinWeight')];
  const between = (a: number[][], b: number[][]): number[][] => {
    // From the same end on both sides of an edge, so that its two triangles meet.
    if (a[xyz]![axis]! > b[xyz]![axis]!) return between(b, a);
    const t = (at - a[xyz]![axis]!) / (b[xyz]![axis]! - a[xyz]![axis]!);
    const out = a.map((values, n) => values.map((v, c) => v + (b[n]![c]! - v) * t));
    if (bones >= 0 && weights >= 0) {
      const skin = blendSkin([...a[bones]!, ...a[weights]!], [...b[bones]!, ...b[weights]!], t);
      out[bones] = skin.bones;
      out[weights] = skin.weights;
    }
    return out;
  };
  const data: number[][] = attributes.map(() => []);
  const emit = (...corners: number[][][]): void => {
    for (const corner of corners) corner.forEach((values, n) => data[n]!.push(...values));
  };
  const count = source.getAttribute('position').count;
  for (let i = 0; i + 2 < count; i += 3) {
    const v = [read(i), read(i + 1), read(i + 2)];
    const side = v.map((corner) => corner[xyz]![axis]! > at);
    const lone = side.findIndex((s, k) => s !== side[(k + 1) % 3] && s !== side[(k + 2) % 3]);
    if (lone < 0) {
      emit(...v);
      continue;
    }
    const [a, b, c] = [v[lone]!, v[(lone + 1) % 3]!, v[(lone + 2) % 3]!];
    const [ab, ac] = [between(a, b), between(a, c)];
    emit(a, ab, ac, ab, b, c, ab, c, ac);
  }
  const out = new THREE.BufferGeometry();
  attributes.forEach(([name, a], n) =>
    out.setAttribute(name, new THREE.BufferAttribute(new Float32Array(data[n]!), a.itemSize)),
  );
  source.dispose();
  return out;
}

function clothGeometry(
  source: THREE.BufferGeometry,
  part: ClothPart,
  pattern: ClothPattern | undefined,
  ground: THREE.Color,
): THREE.BufferGeometry {
  let geometry = dequantize(source);
  geometry.computeBoundingBox();
  const box = geometry.boundingBox!;
  const half = Math.max(box.max.x - box.min.x, 1e-3) / 2;
  const midX = (box.max.x + box.min.x) / 2;
  const midZ = (box.max.z + box.min.z) / 2;
  const height = Math.max(box.max.y - box.min.y, 1e-3);
  const across = (v: THREE.Vector3): number => (v.x - midX) / half;
  const up = (v: THREE.Vector3): number => (v.y - box.min.y) / height;

  const point = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const position = geometry.getAttribute('position');
  if (part === 'tunic') {
    // The men's tunic was cut from the body with a loose scrap at each elbow, a pale dot on the bare arm: fold it away.
    const reach = Array.from({ length: position.count }, (_, i) =>
      Math.abs(across(point.fromBufferAttribute(position, i))),
    );
    if (reach.some((x) => x > 0.9) && !reach.some((x) => x > 0.7 && x < 0.9)) {
      for (const side of [-1, 1]) {
        // Onto one of its own corners: anywhere else, the forearm's bones would carry it off.
        const scrap = reach.flatMap((x, i) => (x > 0.9 && (position.getX(i) - midX) * side > 0 ? [i] : []));
        const [x, y, z] = [position.getX(scrap[0]!), position.getY(scrap[0]!), position.getZ(scrap[0]!)];
        for (const i of scrap) position.setXYZ(i, x, y, z);
      }
    }
  }
  const normals = geometry.getAttribute('normal');
  const shades = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i);
    normal.fromBufferAttribute(normals, i).normalize();
    const fold = foldAt(part, across(point), up(point), Math.atan2(point.z - midZ, point.x - midX));
    // The sash holds the cloth at the waist: a tunic drawn in there left the sash standing off it like a hoop.
    const free = part === 'tunic' ? smooth(0.2, 0.5, up(point)) : 1;
    const taken = part === 'tunic' ? TAKE_IN * fold.strength : 0;
    point.addScaledVector(normal, -(taken + FOLD_DEPTH * fold.strength * (1 - fold.ridge)) * half * free);
    position.setXYZ(i, point.x, point.y, point.z);
    const shade = fold.shade * (1 - 0.34 * fold.strength * (1 - fold.ridge));
    shades.fill(shade, i * 3, i * 3 + 3);
  }
  weldedNormals(geometry);
  geometry.setAttribute('color', new THREE.BufferAttribute(shades, 3));
  if (!geometry.getAttribute('uv')) {
    // The shared sash was flat colour: lay the weave round it.
    const uv = new Float32Array(position.count * 2);
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i);
      uv[i * 2] = 0.5 + across(point) * 0.5;
      uv[i * 2 + 1] = up(point) * 0.12;
    }
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }
  if (!pattern) return geometry;

  // Unshared vertices: each triangle takes one colour of the design, so its edges stay hard, under the folds' shade.
  const flat = geometry.toNonIndexed();
  geometry.dispose();
  geometry = flat;
  for (const x of CUTS[pattern] ?? []) geometry = cutAcross(geometry, midX + x * half);
  const at = PATTERNS[pattern];
  const points = geometry.getAttribute('position');
  const colors = geometry.getAttribute('color');
  const cell = new THREE.Color();
  const corner = new THREE.Vector3();
  for (let i = 0; i + 2 < points.count; i += 3) {
    point.set(0, 0, 0);
    for (let k = 0; k < 3; k++) point.add(corner.fromBufferAttribute(points, i + k));
    point.multiplyScalar(1 / 3);
    const color = at(across(point), up(point));
    if (color === null) continue;
    cell.setHex(color);
    for (let k = i; k < i + 3; k++) {
      const shade = colors.getX(k);
      colors.setXYZ(k, (shade * cell.r) / ground.r, (shade * cell.g) / ground.g, (shade * cell.b) / ground.b);
    }
  }
  return geometry;
}

/** How far down the wrap the loincloth's band reaches, and half the width of its front panel (1 = half the wrap's). */
const LOINCLOTH_BAND = 0.62;
const PANEL = 0.36;

/** Men of the north coast: the shared wrap cut down to a band round the hips and a panel hanging in front. */
export function loinclothFrom(mesh: THREE.Mesh): void {
  const key = `${mesh.geometry.uuid}|loincloth`;
  let geometry = garments.get(key);
  if (!geometry) {
    const whole = dequantize(mesh.geometry);
    let cut = whole.index ? whole.toNonIndexed() : whole;
    if (cut !== whole) whole.dispose();
    cut.computeBoundingBox();
    const { min, max } = cut.boundingBox!;
    const band = min.y + (max.y - min.y) * LOINCLOTH_BAND;
    const [middle, half, depth] = [(min.x + max.x) / 2, (max.x - min.x) / 2, (min.z + max.z) / 2];
    cut = cutAcross(cut, band, 1);
    for (const side of [-1, 1]) cut = cutAcross(cut, middle + side * half * PANEL);
    const position = cut.getAttribute('position');
    const kept: number[] = [];
    for (let i = 0; i + 2 < position.count; i += 3) {
      const mean = (get: (n: number) => number): number => (get(i) + get(i + 1) + get(i + 2)) / 3;
      const x = mean((n) => position.getX(n));
      const panel = Math.abs(x - middle) < half * PANEL && mean((n) => position.getZ(n)) - depth > 0;
      if (mean((n) => position.getY(n)) > band || panel) kept.push(i, i + 1, i + 2);
    }
    geometry = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(cut.attributes) as [string, THREE.BufferAttribute][]) {
      const data = new Float32Array(kept.length * a.itemSize);
      kept.forEach((from, to) => {
        for (let c = 0; c < a.itemSize; c++) data[to * a.itemSize + c] = a.getComponent(from, c);
      });
      geometry.setAttribute(name, new THREE.BufferAttribute(data, a.itemSize));
    }
    cut.dispose();
    garments.set(key, geometry);
  }
  mesh.geometry = geometry;
}

/** For the session, like the asset it is made from. */
const garments = new Map<string, THREE.BufferGeometry>();

let weave: THREE.DataTexture | null = null;

/** Hand-spun plain weave: threads of uneven thickness and tone, drawn once and shared by every garment. */
function weaveTexture(): THREE.DataTexture {
  if (weave) return weave;
  const size = 128;
  const thread = (seed: number): number => {
    const v = Math.sin(seed * 127.1 + 11.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const values = new Float32Array(size * size);
  let sum = 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const warp = x >> 2;
      const weft = y >> 2;
      const over = (warp + weft) % 2 === 0;
      const across = over ? (x & 3) / 3 : (y & 3) / 3;
      const round = 0.8 + 0.2 * Math.sin(across * Math.PI);
      const v = round * (0.86 + 0.14 * thread(over ? warp : weft + 97));
      values[y * size + x] = v;
      sum += v;
    }
  }
  const mean = sum / values.length;
  const target = new THREE.Color(NATURAL_WEAVE);
  const texel = new THREE.Color();
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < values.length; i++) {
    texel
      .copy(target)
      .multiplyScalar(values[i] / mean)
      .convertLinearToSRGB();
    data[i * 4] = Math.min(255, Math.round(texel.r * 255));
    data[i * 4 + 1] = Math.min(255, Math.round(texel.g * 255));
    data[i * 4 + 2] = Math.min(255, Math.round(texel.b * 255));
    data[i * 4 + 3] = 255;
  }
  weave = new THREE.DataTexture(data, size, size);
  weave.colorSpace = THREE.SRGBColorSpace;
  weave.wrapS = weave.wrapT = THREE.RepeatWrapping;
  weave.repeat.set(3, 3);
  weave.magFilter = THREE.LinearFilter;
  weave.minFilter = THREE.LinearMipmapLinearFilter;
  weave.generateMipmaps = true;
  weave.anisotropy = 4;
  weave.needsUpdate = true;
  weave.name = 'natural-weave';
  return weave;
}

/** Turn a shared garment into cloth of `color`. Its material must already be the rig's own. */
export function applyNaturalCloth(mesh: THREE.Mesh, part: ClothPart, color: number, pattern?: ClothPattern): void {
  const ground = new THREE.Color(color);
  const key = `${mesh.geometry.uuid}|${part}|${pattern ? `${pattern}|${color}` : ''}`;
  let geometry = garments.get(key);
  if (!geometry) {
    geometry = clothGeometry(mesh.geometry, part, pattern, ground);
    garments.set(key, geometry);
  }
  mesh.geometry = geometry;
  const material = mesh.material as THREE.MeshStandardMaterial;
  const mean = new THREE.Color(NATURAL_WEAVE);
  material.map = weaveTexture();
  material.color.setRGB(ground.r / mean.r, ground.g / mean.g, ground.b / mean.b);
  material.roughness = 1;
  material.vertexColors = true;
  material.needsUpdate = true;
}

/**
 * Close the sash's top up to the waist. The shared sash stands off the tunic to clear the skirt's top, which
 * did not show while it was the skirt's colour; in a colour of its own it read as a hoop.
 */
export function fillSash(mesh: THREE.Mesh): void {
  const source = mesh.geometry;
  const key = `${source.uuid}|sash`;
  let geometry = garments.get(key);
  if (!geometry) {
    geometry = dequantize(source);
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    const midX = (box.max.x + box.min.x) / 2;
    const midZ = (box.max.z + box.min.z) / 2;
    const position = geometry.getAttribute('position');
    // An open band: its top edge goes in to the waist, and the body hides where it ends.
    const top = box.max.y - (box.max.y - box.min.y) * 0.05;
    for (let i = 0; i < position.count; i++) {
      if (position.getY(i) < top) continue;
      position.setX(i, midX + (position.getX(i) - midX) * 0.68);
      position.setZ(i, midZ + (position.getZ(i) - midZ) * 0.68);
    }
    geometry.computeVertexNormals();
    garments.set(key, geometry);
  }
  mesh.geometry = geometry;
}
