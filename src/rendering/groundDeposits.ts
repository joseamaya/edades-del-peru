import * as THREE from 'three';
import type { RNG } from '../util/rng';
import { clamp, smoothstep } from '../util/math';
import { noise2 } from '../util/noise';

/**
 * The deposits of a valley under natural light, each one mesh with its earths in the vertex colours: a clay bank
 * people dig, and an outcrop of weathered ore. No timber, no blocks and nothing shiny: both are ground, not works.
 */

interface Surface {
  /** Height (m) at a point, before the edge sinks into the ground. */
  height(x: number, z: number): number;
  /** The earth at a point, given how steep it is there (0 flat, 1 a wall). */
  tone(x: number, z: number, height: number, steep: number, out: THREE.Color): void;
  radius: number;
  /** Seed of the ragged outline. */
  ragged: number;
  /** Flat-shaded faces, for broken rock; smooth for earth. */
  faceted: boolean;
}

const RINGS = 15;
const SPOKES = 36;
/** The rim goes this far under the ground (m), so the deposit meets any slope without a seam. */
const RIM_SINK = 0.3;
/** Metres per texture tile. */
const TILE = 1.6;

function relief({ height, tone, radius, ragged, faceted }: Surface): THREE.BufferGeometry {
  const at = (x: number, z: number): number => {
    const r = Math.hypot(x, z) / (radius * (0.82 + 0.3 * noise2(x * 0.9 + ragged, z * 0.9)));
    return height(x, z) * (1 - smoothstep(0.62, 1, r)) - RIM_SINK * smoothstep(0.8, 1, r);
  };
  const position: number[] = [];
  const uv: number[] = [];
  const color: number[] = [];
  const index: number[] = [];
  const shade = new THREE.Color();
  for (let ring = 0; ring <= RINGS; ring++) {
    for (let spoke = 0; spoke < SPOKES; spoke++) {
      const a = ((spoke + (ring % 2) * 0.5) / SPOKES) * Math.PI * 2;
      const r = (ring / RINGS) * radius;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const y = at(x, z);
      const e = 0.06;
      const slope = Math.hypot(at(x + e, z) - at(x - e, z), at(x, z + e) - at(x, z - e)) / (2 * e);
      position.push(x, y, z);
      uv.push((x + y * 0.5) / TILE, (z + y * 0.5) / TILE);
      tone(x, z, y, smoothstep(0.5, 1.6, slope), shade);
      color.push(shade.r, shade.g, shade.b);
      if (ring === RINGS) continue;
      const next = (spoke + 1) % SPOKES;
      const [p, q, s, t] = [ring, ring, ring + 1, ring + 1].map((k, i) => k * SPOKES + (i % 2 ? next : spoke)) as [
        number,
        number,
        number,
        number,
      ];
      // Odd rings are turned half a step, so the diagonals change side with them.
      if (ring % 2) index.push(p, q, t, p, t, s);
      else index.push(p, q, s, q, t, s);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  geometry.setIndex(index);
  const shaped = faceted ? geometry.toNonIndexed() : geometry;
  if (shaped !== geometry) geometry.dispose();
  shaped.computeVertexNormals();
  return shaped;
}

const heap = (x: number, z: number, cx: number, cz: number, r: number, h: number): number =>
  h * (1 - smoothstep(0, 1, Math.hypot(x - cx, z - cz) / r));

/** A bank of valley clay with a cut face, the damp pit at its foot and the clay already dug heaped beside it. */
export function clayBank(rng: RNG): THREE.BufferGeometry {
  const seed = rng.range(0, 500);
  const crust = new THREE.Color('#8b7a62');
  const cut = new THREE.Color('#6d5848');
  const damp = new THREE.Color('#453a31');
  const heaps = [
    [-0.8, 0.75, 0.55, 0.42],
    [-0.15, 1.05, 0.42, 0.28],
    [0.95, 0.7, 0.48, 0.34],
  ].map(([x, z, r, h]) => [x! + rng.range(-0.1, 0.1), z! + rng.range(-0.1, 0.1), r!, h! * rng.range(0.85, 1.15)]);
  const face = (x: number): number => -0.15 + 0.2 * -Math.cos(x * 1.1) + (noise2(x * 1.1 + seed, 3) - 0.5) * 0.6;
  const dug = (x: number, z: number): number =>
    heaps.reduce((top, [cx, cz, r, h]) => Math.max(top, heap(x, z, cx!, cz!, r!, h!)), 0);
  return relief({
    radius: 1.75,
    ragged: seed,
    faceted: false,
    height: (x, z) => {
      const rough = (noise2(x * 1.5 + seed, z * 1.5) - 0.5) * 0.2 + (noise2(x * 4 + seed, z * 4) - 0.5) * 0.1;
      const bank =
        0.95 *
        (0.55 * (1 - smoothstep(-0.12, 0.08, z - face(x))) + 0.45 * (1 - smoothstep(-0.05, 0.12, z - face(x) + 0.42))) *
        (1 - 0.25 * Math.abs(x));
      return Math.max(0.06, bank + dug(x, z) + rough);
    },
    tone: (x, z, _y, steep, out) => {
      const pit = clamp(1 - Math.abs(z - face(x) - 0.35) / 0.5, 0, 1) * clamp(1.4 - Math.abs(x), 0, 1);
      const fresh = Math.max(steep, smoothstep(0.03, 0.12, dug(x, z)));
      out.copy(crust).lerp(cut, fresh * 0.9);
      out.lerp(damp, pit * (1 - steep * 0.5) * 0.8);
      out.multiplyScalar(0.9 + noise2(x * 3 + seed, z * 3 + 9) * 0.2);
    },
  });
}

/** An outcrop of ore as it weathers: rusty broken rock with a little copper green in its seams, and its rubble. */
export function oreOutcrop(rng: RNG): THREE.BufferGeometry {
  const seed = rng.range(0, 500);
  const rock = new THREE.Color('#6f675d');
  const rust = new THREE.Color('#6f5140');
  const green = new THREE.Color('#5c7064');
  const crags = Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * Math.PI * 2 + rng.range(-0.4, 0.4);
    const r = i ? rng.range(0.35, 0.75) : 0;
    return [Math.cos(a) * r, Math.sin(a) * r - 0.2, rng.range(0.4, 0.62), i ? rng.range(0.35, 0.8) : 1.05] as const;
  });
  return relief({
    radius: 1.7,
    ragged: seed,
    faceted: true,
    height: (x, z) => {
      const crag = crags.reduce((top, [cx, cz, r, h]) => {
        const d = Math.max(Math.abs(x - cx), Math.abs(z - cz) * 0.9, Math.hypot(x - cx, z - cz) * 0.8) / r;
        return Math.max(top, h * (1 - smoothstep(0.55, 1.1, d)));
      }, 0);
      const rubble = noise2(x * 3.2 + seed, z * 3.2) * 0.3;
      return crag * (0.75 + noise2(x * 1.8 + seed, z * 1.8) * 0.3) + rubble;
    },
    tone: (x, z, y, _steep, out) => {
      const stain = smoothstep(0.4, 0.75, noise2(x * 0.9 + seed, z * 0.9 + y * 0.5));
      const seam = smoothstep(0.74, 0.84, noise2(x * 1.5 - seed, z * 1.5 + y));
      out
        .copy(rock)
        .lerp(rust, stain * 0.85)
        .lerp(green, seam * 0.55);
      out.multiplyScalar(0.85 + noise2(x * 2 + seed, z * 2) * 0.3);
    },
  });
}
