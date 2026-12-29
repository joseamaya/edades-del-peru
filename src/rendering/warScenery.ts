import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type Point = { readonly x: number; readonly z: number };
type Ground = (x: number, z: number) => number;

/** Coloured pieces merged into one geometry, drawn with one vertex-coloured material. */
class Model {
  private readonly parts: THREE.BufferGeometry[] = [];

  add(geometry: THREE.BufferGeometry, color: number): this {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    if (flat !== geometry) geometry.dispose();
    flat.deleteAttribute('uv');
    const c = new THREE.Color(color);
    const colors = new Float32Array(flat.getAttribute('position').count * 3);
    for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i);
    this.parts.push(flat.setAttribute('color', new THREE.BufferAttribute(colors, 3)));
    return this;
  }

  box(w: number, h: number, d: number, color: number, x: number, y: number, z: number, yaw = 0): this {
    return this.add(new THREE.BoxGeometry(w, h, d).rotateY(yaw).translate(x, y, z), color);
  }

  finish(): THREE.BufferGeometry {
    const merged = mergeGeometries(this.parts);
    for (const part of this.parts) part.dispose();
    return merged;
  }
}

/** A round bar from `a` to `b`. */
function bar(a: THREE.Vector3, b: THREE.Vector3, thick: number, thin = thick, sides = 5): THREE.BufferGeometry {
  const along = b.clone().sub(a);
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.clone().normalize());
  return new THREE.CylinderGeometry(thin, thick, along.length(), sides)
    .applyQuaternion(turn)
    .translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}

const HULL = 0x23262a;
const BOOT = 0x5c2a24;
const DECK = 0x8c7350;
const SPAR = 0x9b7a4c;

/** An ironclad or corvette of the squadron: a black hull with a ram, a funnel, two masts and guns on the beam. */
export function warshipGeometry(): THREE.BufferGeometry {
  const m = new Model();
  const LENGTH = 26;
  const hull = (top: number, bottom: number, color: number, wide: number) => {
    const g = new THREE.CylinderGeometry(1, 0.82, top - bottom, 20, 1).translate(0, (top + bottom) / 2, 0);
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const end = p.getZ(i);
      // Fine at the ends, full amidships.
      p.setX(i, Math.sign(p.getX(i)) * wide * Math.pow(Math.max(0, 1 - end * end), 0.62));
      p.setZ(i, (end * LENGTH) / 2);
    }
    g.computeVertexNormals();
    m.add(g, color);
  };
  hull(0.5, -1.2, BOOT, 2.5);
  hull(2.1, 0.5, HULL, 2.7);
  hull(2.25, 2.1, DECK, 2.5);
  m.box(2.6, 1.1, 5, 0xb9ad93, 0, 2.8, 0.6).box(3.4, 0.7, 1.4, 0xb9ad93, 0, 3.6, 3.4);
  m.add(new THREE.CylinderGeometry(0.62, 0.7, 4, 12).translate(0, 5, -0.4), 0x3a332b);
  m.add(new THREE.CylinderGeometry(0.66, 0.66, 0.35, 12).translate(0, 6.6, -0.4), 0x111214);
  m.add(new THREE.CylinderGeometry(1.35, 1.35, 1.1, 14).translate(0, 2.8, 6), 0x34383d);
  for (const [z, h] of [
    [8.2, 10],
    [-6, 9],
  ] as const) {
    m.add(bar(new THREE.Vector3(0, 2, z), new THREE.Vector3(0, 2 + h, z - 0.4), 0.16, 0.07), SPAR);
    for (const y of [0.45, 0.72])
      m.add(bar(new THREE.Vector3(-2.2, 2 + h * y, z), new THREE.Vector3(2.2, 2 + h * y, z), 0.06), SPAR);
    for (const side of [-1, 1])
      m.add(
        bar(new THREE.Vector3(side * 2, 2.1, z - 0.8), new THREE.Vector3(0, 2 + h * 0.9, z - 0.3), 0.025, 0.025, 3),
        0x3b342a,
      );
  }
  for (const side of [-1, 1])
    for (const z of [-3.6, -0.6, 2.4])
      m.add(bar(new THREE.Vector3(side * 1.9, 1.6, z), new THREE.Vector3(side * 3.6, 1.8, z), 0.16, 0.11, 7), 0x16181a);
  // The Chilean ensign at the stern.
  const flag = flagGeometry('chile').scale(1.1, 1.1, 1.1);
  m.add(bar(new THREE.Vector3(0, 2, -12), new THREE.Vector3(0, 5, -12.4), 0.05), SPAR);
  const hullGeometry = m.finish();
  flag.rotateY(Math.PI / 2).translate(0, 1.9, -12.3);
  const out = mergeGeometries([hullGeometry, flag]);
  hullGeometry.dispose();
  flag.dispose();
  return out;
}

/** The flag of 1881 (1.5 by 1 m) flying from the top of a 3 m pole that stands at the origin. */
export function flagGeometry(nation: 'peru' | 'chile'): THREE.BufferGeometry {
  const m = new Model();
  const RED = 0xb3202a;
  const WHITE = 0xe9e4d8;
  const W = 1.5;
  const cloth = (x0: number, x1: number, y0: number, y1: number, color: number) => {
    const steps = 4;
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, 0.03, steps, 1, 1).translate((x0 + x1) / 2, (y0 + y1) / 2, 0);
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + Math.sin((p.getX(i) / W) * 5) * 0.12);
    m.add(g, color);
  };
  if (nation === 'peru') {
    for (const [k, color] of [RED, WHITE, RED].entries()) cloth((k * W) / 3, ((k + 1) * W) / 3, 2, 3, color);
  } else {
    cloth(0, W, 2, 2.5, RED);
    cloth(0, W / 3, 2.5, 3, 0x1f3a78);
    cloth(W / 3, W, 2.5, 3, WHITE);
    m.add(new THREE.CircleGeometry(0.13, 5, Math.PI / 2).translate(W / 6, 2.75, 0.14), WHITE);
    m.add(new THREE.CircleGeometry(0.13, 5, Math.PI / 2).rotateY(Math.PI).translate(W / 6, 2.75, 0.02), WHITE);
  }
  m.add(new THREE.CylinderGeometry(0.035, 0.045, 3.1, 6).translate(0, 1.55, 0), 0x6d5233);
  return m.finish();
}

/** Points every `step` metres along a line. */
function walk(path: readonly Point[], step: number): { x: number; z: number; yaw: number }[] {
  const out: { x: number; z: number; yaw: number }[] = [];
  let left = 0;
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1]!, path[i]!];
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const yaw = Math.atan2(b.x - a.x, b.z - a.z);
    let d = left;
    for (; d < length; d += step)
      out.push({ x: a.x + ((b.x - a.x) * d) / length, z: a.z + ((b.z - a.z) * d) / length, yaw });
    left = d - length;
  }
  return out;
}

/** Sleepers and two rails on a low bank; where the ground falls away the track keeps its level on trestles. */
export function railsGeometry(path: readonly Point[], ground: Ground): THREE.BufferGeometry {
  const m = new Model();
  const STEP = 1.1;
  const track = walk(path, STEP);
  // Bridge a dip by holding the higher of the two banks within a span.
  const SPAN = 15;
  const own = track.map((p) => ground(p.x, p.z));
  const level = own.map((y, i) => {
    const before = Math.max(...own.slice(Math.max(0, i - SPAN), i + 1));
    const after = Math.max(...own.slice(i, i + SPAN + 1));
    return Math.max(y, Math.min(before, after));
  });
  track.forEach((p, i) => {
    const y = level[i]! + 0.1;
    m.box(2.3, 0.14, 0.34, i % 3 ? 0x4a3828 : 0x574433, p.x, y, p.z, p.yaw);
    const next = track[i + 1];
    if (next) {
      const nx = Math.cos(p.yaw) * 0.72;
      const nz = -Math.sin(p.yaw) * 0.72;
      for (const side of [-1, 1])
        m.add(
          bar(
            new THREE.Vector3(p.x + nx * side, y + 0.13, p.z + nz * side),
            new THREE.Vector3(next.x + nx * side, level[i + 1]! + 0.23, next.z + nz * side),
            0.055,
            0.055,
            4,
          ),
          0x6f6a66,
        );
    }
    const drop = level[i]! - own[i]!;
    if (drop > 0.45 && i % 4 === 0)
      for (const side of [-0.8, 0.8])
        m.box(
          0.24,
          drop + 0.4,
          0.24,
          0x4a3828,
          p.x + Math.cos(p.yaw) * side,
          y - 0.1 - (drop + 0.4) / 2,
          p.z - Math.sin(p.yaw) * side,
          p.yaw,
        );
  });
  return m.finish();
}

const BARK = 0x6b5c49;
const LEAVES = [0x677050, 0x5b6647, 0x75805c] as const;

/** Low grey-green crowns on short, forked, twisted trunks. */
export function olivesGeometry(at: readonly Point[], ground: Ground): THREE.BufferGeometry {
  const m = new Model();
  at.forEach((p, i) => {
    const y = ground(p.x, p.z);
    const turn = i * 2.4;
    const fork = new THREE.Vector3(p.x + Math.cos(turn) * 0.2, y + 1.2, p.z + Math.sin(turn) * 0.2);
    m.add(bar(new THREE.Vector3(p.x, y - 0.2, p.z), fork, 0.36, 0.26, 7), BARK);
    for (let k = 0; k < 3; k++) {
      const a = turn + (k / 3) * Math.PI * 2;
      const out = 1.05 + 0.2 * Math.sin(i * 3 + k);
      const tip = new THREE.Vector3(p.x + Math.cos(a) * out, y + 2.5 + 0.3 * Math.sin(k + i), p.z + Math.sin(a) * out);
      m.add(bar(fork, tip, 0.2, 0.09, 5), BARK);
      const crown = new THREE.IcosahedronGeometry(1.15 + 0.16 * Math.sin(i + k * 2), 1).scale(1, 0.72, 1);
      m.add(crown.rotateY(a * 3).translate(tip.x, tip.y + 0.35, tip.z), LEAVES[(i + k) % 3]!);
    }
    m.add(new THREE.IcosahedronGeometry(1.1, 1).scale(1, 0.7, 1).translate(p.x, y + 3.2, p.z), LEAVES[i % 3]!);
  });
  return m.finish();
}

/** The trees on the ground where they fell, a stump beside each. */
export function felledGeometry(at: readonly Point[], ground: Ground): THREE.BufferGeometry {
  const m = new Model();
  at.forEach((p, i) => {
    const y = ground(p.x, p.z);
    const a = i * 2.4;
    const [dx, dz] = [Math.cos(a), Math.sin(a)];
    m.add(new THREE.CylinderGeometry(0.3, 0.38, 0.45, 7).translate(p.x, y + 0.15, p.z), 0x9c8560);
    const root = new THREE.Vector3(p.x + dx * 0.6, y + 0.35, p.z + dz * 0.6);
    const top = new THREE.Vector3(p.x + dx * 2.4, ground(p.x + dx * 2.4, p.z + dz * 2.4) + 0.75, p.z + dz * 2.4);
    m.add(bar(root, top, 0.3, 0.18, 7), BARK);
    for (let k = 0; k < 4; k++) {
      const b = a + (k - 1.5) * 0.65;
      const [x, z] = [top.x + Math.cos(b) * 1.3, top.z + Math.sin(b) * 1.3];
      const tip = new THREE.Vector3(x, ground(x, z) + 0.45 + 0.35 * (k % 2), z);
      m.add(bar(top, tip, 0.12, 0.05, 5), BARK);
      const bough = new THREE.IcosahedronGeometry(0.8, 1).scale(1, 0.6, 1).rotateY(b);
      m.add(bough.translate(tip.x, tip.y, tip.z), LEAVES[(i + k) % 3]!);
    }
  });
  return m.finish();
}

/** Stacks of cartridge boxes, the top one open. */
export function cratesGeometry(at: readonly Point[], ground: Ground): THREE.BufferGeometry {
  const m = new Model();
  at.forEach((p, i) => {
    const y = ground(p.x, p.z);
    for (const [dx, dy, dz, yaw] of [
      [0, 0, 0, 0.1],
      [1.05, 0, 0.15, -0.12],
      [0.45, 0.46, 0.05, 0.3],
    ] as const) {
      const [x, z] = [p.x + dx, p.z + dz];
      m.box(0.95, 0.44, 0.6, i % 2 ? 0x8b6b42 : 0x977649, x, y + 0.24 + dy, z, yaw + i);
      m.box(0.97, 0.05, 0.62, 0x5a4329, x, y + 0.36 + dy, z, yaw + i);
    }
    m.box(0.8, 0.05, 0.44, 0xc9a24a, p.x + 0.45, y + 0.95, p.z + 0.05, 0.3 + i);
  });
  return m.finish();
}

/** A leather cartridge pouch with its belt, lying where a man fell. */
export function pouchGeometry(): THREE.BufferGeometry {
  return new Model()
    .box(0.55, 0.26, 0.34, 0x2f2118, 0, 0.16, 0)
    .box(0.57, 0.06, 0.36, 0x1f1611, 0, 0.31, 0)
    .box(0.1, 0.1, 0.03, 0xd8b04c, 0, 0.24, 0.18)
    .add(new THREE.TorusGeometry(0.5, 0.035, 5, 14).rotateX(Math.PI / 2).translate(0.25, 0.06, 0.2), 0xb9a582)
    .finish();
}

const CROPS = [0x56683a, 0x6c7443, 0x49603a, 0x777a4c] as const;

/** A steady scatter in 0..1 for the plant `i` of a row. */
const scatter = (i: number, row: number, salt: number): number => {
  const v = Math.sin(i * 12.9898 + row * 78.233 + salt * 37.719) * 43758.5453;
  return v - Math.floor(v);
};

/** Rows of low plants, uneven and thin in patches, as a field trodden by an army is. */
export function sownGeometry(
  plots: readonly { x: number; z: number; w: number; d: number; yaw: number }[],
  ground: Ground,
): THREE.BufferGeometry {
  const m = new Model();
  const STEP = 1.25;
  const ROW = 1.9;
  plots.forEach((plot, k) => {
    const [c, s] = [Math.cos(plot.yaw), Math.sin(plot.yaw)];
    for (let row = 0; row * ROW < plot.d; row++)
      for (let i = 0; i * STEP < plot.w; i++) {
        const patch = 0.5 + 0.5 * Math.sin(i * 0.23 + k * 2.1) * Math.cos(row * 0.55 + k);
        if (scatter(i, row, k) > 0.62 + 0.36 * patch) continue;
        const u = -plot.w / 2 + (i + 0.3 + 0.5 * scatter(i, row, k + 1)) * STEP;
        const v = -plot.d / 2 + (row + 0.5) * ROW + (scatter(i, row, k + 2) - 0.5) * 0.35;
        const [x, z] = [plot.x + u * c + v * s, plot.z - u * s + v * c];
        const size = 0.7 + 0.5 * scatter(i, row, k + 3);
        const plant = new THREE.SphereGeometry(0.58 * size, 5, 2, 0, Math.PI * 2, 0, Math.PI / 2);
        plant.rotateY(scatter(i, row, k + 4) * 6).translate(x, ground(x, z) - 0.04, z);
        m.add(plant, CROPS[(k + (scatter(i, row, k + 5) > 0.7 ? 1 : 0)) % 4]!);
      }
  });
  return m.finish();
}

/** A trickle that wanders a little about its path, wider here and thinner there. */
export function brookGeometry(path: readonly Point[], width: number, ground: Ground): THREE.BufferGeometry {
  const track = walk(path, 2);
  const at: number[] = [];
  const faces: number[] = [];
  track.forEach((p, i) => {
    const [ox, oz] = [Math.cos(p.yaw), -Math.sin(p.yaw)];
    const wander = Math.sin(i * 0.31) * 0.7 + Math.sin(i * 0.13 + 1) * 0.8;
    const half = (width / 2) * (0.8 + 0.3 * Math.sin(i * 0.47));
    for (const side of [-1, 1]) {
      const [x, z] = [p.x + ox * (wander + side * half), p.z + oz * (wander + side * half)];
      at.push(x, ground(p.x + ox * wander, p.z + oz * wander) + 0.1, z);
    }
    if (i) faces.push(2 * i - 2, 2 * i, 2 * i - 1, 2 * i - 1, 2 * i, 2 * i + 1);
  });
  const brook = new THREE.BufferGeometry();
  brook.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  brook.setIndex(faces);
  brook.computeVertexNormals();
  // Whichever way the path runs, the water looks up.
  if (brook.getAttribute('normal').getY(0) < 0) {
    brook.setIndex(faces.map((_, k) => faces[k - (k % 3) + (2 - (k % 3))]!));
    brook.computeVertexNormals();
  }
  return brook;
}
