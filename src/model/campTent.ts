import * as THREE from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** The tents a camp's buildings take: the soldiers' tent and the captains'. */
export interface TentSize {
  /** Half the width at the hem, half the length along the ridge and the height of the poles' fork. */
  half: { w: number; d: number };
  ridge: number;
}

export const CAMP_TENT: TentSize = { half: { w: 1.7, d: 2 }, ridge: 1.95 };
/** The captains' tent is only larger: no source describes it. */
export const CHIEFS_TENT: TentSize = { half: { w: 2.1, d: 2.7 }, ridge: 2.7 };

/** Undyed cloth, the same on the camp's buildings and its drawn tents. */
export const CAMP_CLOTH = '#c4b594';

const COLS = 4;

/**
 * The cloth of a field tent, its door toward +Z: a ridge that sags between two poles, sides that hang in a belly and
 * a hem lifted between the pegs. The same shape as `camp_tent` in the highland kit
 * (`scripts/blender/build_wari_architecture_kit.py`), so the camp's buildings and its drawn tents read as one: change
 * both.
 */
export function tentCloth({ half, ridge }: TentSize): THREE.BufferGeometry {
  const rows = Math.round(half.d * 4);
  const pegs = Math.round(half.d * 2);
  const at = (u: number, v: number, side: number): THREE.Vector3 => {
    const top = ridge - 0.1 * ridge * Math.sin(Math.PI * u);
    const hem = 0.1 * Math.abs(Math.sin(Math.PI * u * pegs));
    const belly = 0.08 * ridge * Math.sin(Math.PI * v);
    return new THREE.Vector3(side * (half.w * v - belly * 0.6), top * (1 - v) + hem * v - belly, half.d * (1 - 2 * u));
  };
  const out: number[] = [];
  const face = (...points: THREE.Vector3[]): void => {
    for (const p of points) out.push(p.x, p.y, p.z);
  };
  for (const side of [-1, 1]) {
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < COLS; j++) {
        const [a, b, c, d] = [
          at(i / rows, j / COLS, side),
          at(i / rows, (j + 1) / COLS, side),
          at((i + 1) / rows, (j + 1) / COLS, side),
          at((i + 1) / rows, j / COLS, side),
        ];
        if (side > 0) face(a, b, c, a, c, d);
        else face(a, c, b, a, d, c);
      }
    }
  }
  // The two gables close under the same curve.
  for (const u of [0, 1]) {
    const rim: THREE.Vector3[] = [];
    for (let j = COLS; j > 0; j--) rim.push(at(u, j / COLS, -1));
    for (let j = 0; j <= COLS; j++) rim.push(at(u, j / COLS, 1));
    const foot = new THREE.Vector3(0, 0, rim[0]!.z);
    for (let k = 0; k + 1 < rim.length; k++) {
      if (u === 0) face(rim[k + 1]!, rim[k]!, foot);
      else face(rim[k]!, rim[k + 1]!, foot);
    }
  }
  // The cloth hangs smooth; only the ridge and the gables' edges fold.
  return toCreasedNormals(polygons(out), 0.6);
}

/** The door: a dark opening in the front gable. */
export function tentDoor({ half, ridge }: TentSize): THREE.BufferGeometry {
  const z = half.d + 0.02;
  const w = half.w * 0.3;
  return polygons([-w, 0, z, w, 0, z, 0, ridge * 0.77, z]);
}

/** The door's flap, turned back to one side. */
export function tentFlap({ half, ridge }: TentSize): THREE.BufferGeometry {
  const z = half.d + 0.03;
  const w = half.w * 0.3;
  return polygons([w, 0, z, w * 1.9, 0.02, z + 0.34, 0.02, ridge * 0.78, z]);
}

function polygons(points: number[]): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.computeVertexNormals();
  return geometry;
}
