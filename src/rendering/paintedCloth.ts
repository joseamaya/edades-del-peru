import * as THREE from 'three';
import { dequantize } from './mergeStatic';
import type { PaintedDesign } from '../model/defs/preincaDress';
import type { ClothPart } from './naturalCloth';

/**
 * Whole outfits painted on one small picture: the tunic, the sash and the lower garment read it at their own height,
 * so a design runs over the three as over one cloth, and a figure still wears a single texture. The designs abstract
 * documented textiles (`docs/historia/atuendos.md` §2ter); none copies a piece.
 */

/** The picture covers this much of a standing figure, in metres; the sleeves run past its sides. */
const WIDTH = 1.2;
const HEIGHT = 1.3;
const FLOOR = 0.3;
const SIZE = 256;

/** Metres per unit of each shared garment, and the height of its lowest edge (`human_base.glb`). */
const GARMENT: Record<'m' | 'f', Record<ClothPart, { unit: number; foot: number }>> = {
  m: {
    tunic: { unit: 0.565, foot: 0.87 },
    lower: { unit: 0.293, foot: 0.54 },
    sash: { unit: 0.26, foot: 0.87 },
  },
  f: {
    tunic: { unit: 0.368, foot: 0.87 },
    lower: { unit: 0.322, foot: 0.35 },
    sash: { unit: 0.25, foot: 0.87 },
  },
};

const BLACK = 0x2e2824;
const CREAM = 0xc9bc9c;
const MADDER = 0x7f3a2e;
const OCHRE = 0xb08a45;
const BLUE = 0x46565f;
const COTTON = 0xc6b998;
const TAN = 0xa98b64;
const WOOL = 0x7a634b;

/** The stepped V of red at the neck of the Inca tunics, front and back. */
const yoke = (x: number, y: number): boolean => {
  const step = Math.floor((y - 1.24) / 0.045);
  return step >= 0 && Math.abs(x) < Math.min(0.17, 0.028 + step * 0.03);
};

/** A framed square of the tocapu band: four motifs in turn, none of them a real sign. */
function tocapu(x: number, y: number, cell: number): number {
  const cx = Math.floor(x / cell);
  const cy = Math.floor(y / cell);
  const u = x / cell - cx - 0.5;
  const v = y / cell - cy - 0.5;
  if (Math.max(Math.abs(u), Math.abs(v)) > 0.42) return BLACK;
  const kind = (((cx * 3 + cy * 5) % 4) + 4) % 4;
  const ground = [MADDER, OCHRE, BLUE, CREAM][kind]!;
  const ink = [OCHRE, MADDER, CREAM, BLACK][kind]!;
  const inside = [
    Math.max(Math.abs(u), Math.abs(v)) < 0.17,
    Math.abs(u - v) < 0.14,
    Math.abs(u) < 0.1 || Math.abs(v) < 0.1,
    Math.abs(u) + Math.abs(v) < 0.24,
  ][kind];
  return inside ? ink : ground;
}

/** A sea bird in profile with stepped outlines, as on Chan Chan's walls: eight by six stitches. */
const BIRD = ['01100000', '11110001', '00111111', '00011110', '00001100', '00011000'];
function birds(x: number, y: number): boolean {
  const cell = 0.17;
  const row = Math.floor(y / 0.13);
  const u = x / cell + (row % 2 ? 0.5 : 0);
  const stitch = Math.floor((u - Math.floor(u)) * 11) - 1;
  const line = 6 - Math.floor((y / 0.13 - row) * 8);
  return BIRD[line]?.[stitch] === '1';
}

const between = (v: number, low: number, high: number): boolean => v >= low && v < high;

interface Design {
  /** What shows where the body pushes through the cloth. */
  ground: number;
  /** The same inside the neck opening, when the yoke is of another colour. */
  neck?: number;
  at(x: number, y: number): number;
}

const DESIGNS: Record<PaintedDesign, Design> = {
  // Xerez saw a squad in «a livery of colours like a chessboard»; black, white and a red yoke in the preserved ones.
  inca_checks: {
    ground: 0x7a7060,
    neck: MADDER,
    at: (x, y) => {
      if (yoke(x, y)) return MADDER;
      return (Math.floor(x / 0.095 + 0.5) + Math.floor(y / 0.095)) % 2 === 0 ? BLACK : CREAM;
    },
  },
  // Xerez: the slingers wore quilted cotton jackets. The seams, and the tunic below, are the game's.
  inca_quilt: {
    ground: COTTON,
    at: (x, y) => {
      if (y < 0.86) return WOOL;
      const seam = Math.abs(x / 0.07 - Math.round(x / 0.07)) < 0.11 || Math.abs(y / 0.13 - Math.round(y / 0.13)) < 0.06;
      return seam ? 0x8f8164 : COTTON;
    },
  },
  // Fine cloth of the nobles: a band of framed squares at the waist and the same yoke.
  inca_tocapu: {
    ground: CREAM,
    neck: MADDER,
    at: (x, y) => {
      if (yoke(x, y)) return MADDER;
      if (between(y, 0.84, 1.08)) return tocapu(x + 0.06, y - 0.84, 0.12);
      return CREAM;
    },
  },
  // Undyed brown cotton; the band is the game's, to tell warriors from townspeople.
  chimu_band: {
    ground: TAN,
    at: (_x, y) => {
      if (between(y, 1.08, 1.2)) return BLUE;
      if (between(y, 1.055, 1.225)) return COTTON;
      return between(y, 0.53, 0.62) ? BLUE : y < 0.87 ? COTTON : TAN;
    },
  },
  // The lord's own men: white cotton with the band doubled.
  chimu_guard: {
    ground: COTTON,
    at: (_x, y) => {
      if (between(y, 1.12, 1.24) || between(y, 0.94, 1.02)) return BLUE;
      if (between(y, 1.02, 1.12)) return MADDER;
      return between(y, 0.53, 0.62) ? MADDER : COTTON;
    },
  },
  // The three pieces of a dignitary's suit carry one design, red above all (Museo Chileno de Arte Precolombino).
  chimu_lord: {
    ground: MADDER,
    at: (x, y) => {
      if (between(y, 0.87, 0.93) || y < 0.6) return Math.floor(x / 0.03) % 2 === 0 ? OCHRE : CREAM;
      return birds(x + 1.2, y) ? CREAM : MADDER;
    },
  },
};

export function designGround(design: PaintedDesign, part: ClothPart): number {
  const { ground, neck } = DESIGNS[design];
  return part === 'tunic' ? (neck ?? ground) : ground;
}

const pictures = new Map<PaintedDesign, THREE.DataTexture>();

function picture(design: PaintedDesign): THREE.DataTexture {
  const made = pictures.get(design);
  if (made) return made;
  const data = new Uint8Array(SIZE * SIZE * 4);
  const color = new THREE.Color();
  const texel = new THREE.Color();
  const thread = (seed: number): number => {
    const v = Math.sin(seed * 127.1 + 11.7) * 43758.5453;
    return v - Math.floor(v);
  };
  for (let row = 0; row < SIZE; row++) {
    for (let column = 0; column < SIZE; column++) {
      // Four samples a texel: the edges of the squares stay straight without crawling.
      color.setRGB(0, 0, 0);
      for (const [dx, dy] of [
        [0.25, 0.25],
        [0.75, 0.25],
        [0.25, 0.75],
        [0.75, 0.75],
      ] as const) {
        const x = ((column + dx) / SIZE - 0.5) * WIDTH;
        const y = FLOOR + ((row + dy) / SIZE) * HEIGHT;
        color.add(texel.setHex(DESIGNS[design].at(x, y)));
      }
      // Hand-spun threads of uneven tone.
      const over = (column + row) % 2 === 0;
      color.multiplyScalar(0.25 * (0.9 + 0.2 * thread(over ? column : row + 911))).convertLinearToSRGB();
      const i = (row * SIZE + column) * 4;
      data[i] = Math.min(255, Math.round(color.r * 255));
      data[i + 1] = Math.min(255, Math.round(color.g * 255));
      data[i + 2] = Math.min(255, Math.round(color.b * 255));
      data[i + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(data, SIZE, SIZE);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  texture.name = `painted-${design}`;
  pictures.set(design, texture);
  return texture;
}

/** The shared garments laid over the picture, for the session. */
const laid = new Map<string, THREE.BufferGeometry>();

/** Lay a garment, already shaped as cloth, over an outfit's picture. Its material must be the rig's own. */
export function applyPaintedCloth(mesh: THREE.Mesh, part: ClothPart, design: PaintedDesign, body: 'm' | 'f'): void {
  const key = `${mesh.geometry.uuid}|${part}|${body}`;
  let geometry = laid.get(key);
  if (!geometry) {
    geometry = dequantize(mesh.geometry);
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    const middle = (box.min.x + box.max.x) / 2;
    const { unit, foot } = GARMENT[body][part];
    const position = geometry.getAttribute('position');
    const uv = new Float32Array(position.count * 2);
    for (let i = 0; i < position.count; i++) {
      uv[i * 2] = ((position.getX(i) - middle) * unit) / WIDTH + 0.5;
      uv[i * 2 + 1] = (foot - FLOOR + (position.getY(i) - box.min.y) * unit) / HEIGHT;
    }
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (!geometry.getAttribute('color'))
      geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(position.count * 3).fill(0.82), 3));
    laid.set(key, geometry);
  }
  mesh.geometry = geometry;
  const material = mesh.material as THREE.MeshStandardMaterial;
  material.map = picture(design);
  material.color.setRGB(1, 1, 1);
  material.roughness = 1;
  material.vertexColors = true;
  material.needsUpdate = true;
}
