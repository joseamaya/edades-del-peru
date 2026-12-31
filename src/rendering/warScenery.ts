import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { plantGeometry, type CropId } from '../model/preincaCrops';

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

/**
 * A hull of `length` metres painted in bands, from the keel up: each one ends at the height `[top, colour]` where the next
 * begins. Fine at both ends, `wide` metres to each side amidships, and a little fuller towards the rail.
 */
function shipHull(m: Model, length: number, wide: number, keel: number, bands: readonly [number, number][]): void {
  const rail = bands[bands.length - 1]![0];
  const full = (y: number) => 0.86 + (0.14 * (y - keel)) / (rail - keel);
  let bottom = keel;
  for (const [top, color] of bands) {
    const g = new THREE.CylinderGeometry(full(top), full(bottom), top - bottom, 28, 1);
    g.translate(0, (top + bottom) / 2, 0);
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const size = full(p.getY(i));
      const end = p.getZ(i) / size;
      p.setX(i, Math.sign(p.getX(i)) * wide * size * Math.pow(Math.max(0, 1 - end * end), 0.55));
      p.setZ(i, (end * size * length) / 2);
    }
    g.computeVertexNormals();
    m.add(g, color);
    bottom = top;
  }
}

/** Hull and flag in one geometry, the flag at the stern, `z` metres from amidships. */
function underFlag(m: Model, nation: 'peru' | 'chile', y: number, z: number): THREE.BufferGeometry {
  const hull = m.finish();
  const flag = flagGeometry(nation)
    .rotateY(Math.PI / 2)
    .translate(0, y, z);
  const out = mergeGeometries([hull, flag]);
  hull.dispose();
  flag.dispose();
  return out;
}

/** The *Unión*, a wooden screw corvette of 1865: three masts, sails furled on their yards, one funnel and a row of
 * gun ports along a pale band. Her lines are a type, not a survey. */
export function corvetteGeometry(): THREE.BufferGeometry {
  const m = new Model();
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  shipHull(m, 25.3, 2.6, -1.2, [
    [0.4, 0x6d4631],
    [1.5, 0x1f1d1c],
    [2.05, 0xd8d0bc],
    [2.6, 0x1f1d1c],
  ]);
  shipHull(m, 24.4, 2.4, 2.5, [[2.66, DECK]]);
  for (const side of [-1, 1])
    for (let k = -3; k <= 3; k++) {
      m.box(0.12, 0.42, 0.62, 0x16130f, side * 2.52, 1.78, k * 1.75);
      m.add(bar(v(side * 2, 1.8, k * 1.75), v(side * 3.05, 1.84, k * 1.75), 0.13, 0.1, 6), 0x16181a);
    }
  m.box(1.5, 0.7, 2.4, 0xb9a57e, 0, 3, -7.4).box(1.2, 0.5, 1.6, 0xb9a57e, 0, 2.9, 5);
  m.add(new THREE.CylinderGeometry(0.52, 0.58, 3.6, 12).translate(0, 4.4, 1.9), 0x2b2622);
  m.add(bar(v(0, 2.5, 11.6), v(0, 4.3, 16.4), 0.15, 0.07), SPAR);
  const masts = [
    [7.8, 10.6],
    [-1.2, 11.6],
    [-8.6, 8.6],
  ] as const;
  for (const [i, [z, h]] of masts.entries()) {
    m.add(bar(v(0, 2.4, z), v(0, 2.4 + h, z - 0.5), 0.17, 0.06), SPAR);
    // The mizzen carries only its gaff.
    if (i < 2)
      for (const [y, reach] of [
        [0.42, 3],
        [0.66, 2.3],
        [0.85, 1.6],
      ] as const) {
        m.add(bar(v(-reach, 2.4 + h * y, z), v(reach, 2.4 + h * y, z), 0.07), SPAR);
        m.add(bar(v(-reach * 0.88, 2.55 + h * y, z), v(reach * 0.88, 2.55 + h * y, z), 0.14, 0.14, 6), 0xd9d0b8);
      }
    else m.add(bar(v(0, 2.4 + h * 0.36, z), v(0, 2.4 + h * 0.7, z - 3), 0.08), SPAR);
    for (const side of [-1, 1])
      m.add(bar(v(side * 2.3, 2.5, z - 0.9), v(0, 2.4 + h * 0.86, z - 0.3), 0.025, 0.025, 3), 0x3b342a);
  }
  m.add(bar(v(0, 4.3, 16.2), v(0, 2.4 + 10.6 * 0.86, 7.4), 0.025, 0.025, 3), 0x3b342a);
  return underFlag(m, 'peru', 2.4, -12);
}

/** The *Huáscar* under the Chilean flag: a low ram with one round turret, the tripod mast behind it and a funnel. */
export function huascarGeometry(): THREE.BufferGeometry {
  const m = new Model();
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  shipHull(m, 24, 2.5, -1.2, [
    [0.3, BOOT],
    [1.35, 0x2a2d31],
  ]);
  shipHull(m, 23.2, 2.3, 1.3, [[1.42, DECK]]);
  // Raised at the bows and the stern.
  m.box(2, 0.8, 2.6, 0x2a2d31, 0, 1.75, 8.6).box(2.4, 0.8, 3, 0x2a2d31, 0, 1.75, -7.8);
  m.add(new THREE.CylinderGeometry(1.65, 1.65, 1.6, 20).translate(0, 2.1, 4.2), 0x3f4347);
  for (const x of [-0.5, 0.5]) m.add(bar(v(x, 2.2, 5.4), v(x, 2.3, 7.4), 0.2, 0.15, 7), 0x141618);
  m.box(1.5, 1.4, 1.2, 0x4a4e52, 0, 2.1, 1);
  m.add(new THREE.CylinderGeometry(0.62, 0.7, 3.8, 12).translate(0, 3.2, -1.6), 0x3a332b);
  m.add(bar(v(0, 1.4, 2.2), v(0, 9.6, 1.9), 0.17, 0.07), SPAR);
  for (const side of [-1, 1]) m.add(bar(v(side * 1.5, 1.4, 0.4), v(0, 7.4, 1.95), 0.12, 0.08), SPAR);
  m.add(bar(v(-1.7, 6.6, 2), v(1.7, 6.6, 2), 0.06), SPAR);
  return underFlag(m, 'chile', 1.5, -11);
}

/** A harbour lighter with four men at her oars, bows along +z. */
export function lighterGeometry(): THREE.BufferGeometry {
  const m = new Model();
  shipHull(m, 6.4, 1.05, -0.25, [[0.55, 0x5a3d27]]);
  shipHull(m, 5.9, 0.88, 0.5, [[0.57, 0x3a2a1c]]);
  for (const [i, z] of [-1.9, 1.7].entries())
    for (const side of [-1, 1]) {
      m.box(0.3, 0.55, 0.24, i ? 0xcfc3a8 : 0xb9ab8c, side * 0.42, 0.95, z);
      m.add(new THREE.SphereGeometry(0.15, 8, 6).translate(side * 0.42, 1.38, z), 0x8a5c3f);
      m.add(new THREE.CylinderGeometry(0.1, 0.24, 0.12, 8).translate(side * 0.42, 1.5, z), 0xc9ad72);
      m.add(bar(new THREE.Vector3(side * 0.4, 0.95, z + 0.3), new THREE.Vector3(side * 2.4, 0.1, z), 0.04), SPAR);
    }
  return m.finish();
}

/** What a lighter carries amidships. */
export function lighterLoadGeometry(cargo: 'coal' | 'boxes'): THREE.BufferGeometry {
  const m = new Model();
  if (cargo === 'boxes')
    for (const [x, y, z] of [
      [-0.38, 0.75, -0.45],
      [0.38, 0.75, -0.45],
      [-0.38, 0.75, 0.35],
      [0.38, 0.75, 0.35],
      [0, 1.15, 0],
    ] as const)
      m.box(0.72, 0.4, 0.6, 0x977649, x, y, z, x * 0.2);
  else
    for (let i = 0; i < 9; i++) {
      const lump = new THREE.IcosahedronGeometry(0.34 + (i % 3) * 0.07, 0).rotateY(i * 1.3);
      m.add(
        lump.translate(((i % 3) - 1) * 0.42, 0.72 + (i % 4 === 0 ? 0.28 : 0), (Math.floor(i / 3) - 1) * 0.5),
        0x1d1c1e,
      );
    }
  return m.finish();
}

/** Heaps of coal on the ground, the lumps smaller towards the edge. */
export function coalGeometry(at: readonly Point[], ground: Ground): THREE.BufferGeometry {
  const m = new Model();
  at.forEach((p, h) => {
    for (let i = 0; i < 110; i++) {
      const out = Math.sqrt(i / 110) * 2.2;
      const angle = i * 2.39996 + h + scatter(i, h, 1) * 0.9;
      const [x, z] = [p.x + Math.cos(angle) * out, p.z + Math.sin(angle) * out];
      const lump = new THREE.IcosahedronGeometry(0.34 - 0.12 * (out / 2.2) + (i % 3) * 0.05, 0).rotateY(i);
      m.add(lump.translate(x, ground(x, z) + 1.1 * (1 - out / 2.3), z), [0x2c2a28, 0x3f3c39, 0x201f1e][i % 3]!);
    }
  });
  return m.finish();
}

/** A beacon not yet lit: poles leaning on each other over a bed of ichu, as tall as a man. */
export function beaconGeometry(at: readonly Point[], ground: Ground): THREE.BufferGeometry {
  const m = new Model();
  for (const p of at) {
    const y = ground(p.x, p.z);
    m.add(new THREE.ConeGeometry(1.05, 0.9, 9).translate(p.x, y + 0.4, p.z), 0xb79a58);
    for (let i = 0; i < 11; i++) {
      const angle = i * 2.39996;
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      const foot = new THREE.Vector3(p.x + c * 1.25, y - 0.1, p.z + s * 1.25);
      const tip = new THREE.Vector3(p.x - c * 0.22, y + 2.1 + (i % 3) * 0.22, p.z - s * 0.22);
      m.add(bar(foot, tip, 0.1, 0.06), [0x6b5138, 0x5a4430, 0x7a5f42][i % 3]!);
    }
  }
  return m.finish();
}

/** A low islet of dark rock, whitened by the birds: `rx` by `rz` metres, its foot under the water. */
export function isletGeometry(rx: number, rz: number): THREE.BufferGeometry {
  const m = new Model();
  for (let i = 0; i < 34; i++) {
    const out = Math.sqrt(i / 34);
    const angle = i * 2.39996;
    const size = 1.9 - out * 0.9 + (i % 4) * 0.16;
    const rock = new THREE.DodecahedronGeometry(size, 0).scale(1.2, 0.72, 1).rotateY(i * 1.7);
    m.add(
      rock.translate(Math.cos(angle) * out * rx, 0.95 * (1 - out * out) - 0.35, Math.sin(angle) * out * rz),
      i % 5 === 1 ? 0xb8b1a0 : [0x5c554b, 0x6b6357, 0x4f4a43][i % 3]!,
    );
  }
  return m.finish();
}

/** A turret ship: a raft of iron awash, one round turret with two guns, a pilot house on it and a single funnel. */
export function monitorGeometry(): THREE.BufferGeometry {
  const m = new Model();
  const raft = new THREE.CylinderGeometry(1, 0.95, 1.3, 24, 1).translate(0, 0.05, 0);
  const p = raft.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const end = p.getZ(i);
    p.setX(i, Math.sign(p.getX(i)) * 2.5 * Math.pow(Math.max(0, 1 - end * end), 0.42));
    p.setZ(i, end * 11);
  }
  raft.computeVertexNormals();
  m.add(raft, 0x2c2f31);
  m.add(new THREE.CylinderGeometry(1.75, 1.75, 1.7, 20).translate(0, 1.5, 3.4), 0x3a3d3f);
  m.add(new THREE.CylinderGeometry(0.75, 0.75, 0.9, 12).translate(0, 2.8, 3.4), 0x44484a);
  for (const side of [-0.5, 0.5])
    m.add(bar(new THREE.Vector3(side, 1.5, 4.6), new THREE.Vector3(side, 1.6, 6.6), 0.2, 0.15, 7), 0x141618);
  m.add(new THREE.CylinderGeometry(0.65, 0.75, 3.4, 12).translate(0, 2.3, -2.4), 0x4b4034);
  m.box(0.9, 0.7, 1.6, 0x55585a, 0, 1, -5.2);
  const hull = m.finish();
  const flag = flagGeometry('peru')
    .rotateY(Math.PI / 2)
    .translate(0, 0.6, -9.4);
  const out = mergeGeometries([hull, flag]);
  hull.dispose();
  flag.dispose();
  return out;
}

/** A gutted wooden steamer, heeled over on the sand: ribs, a deck half gone and the stump of a mast. */
export function hulkGeometry(): THREE.BufferGeometry {
  const m = new Model();
  const WOOD = [0x6d6152, 0x7b6d5a, 0x5f5447] as const;
  const wide = (z: number) => 2.4 * Math.pow(Math.max(0, 1 - (z / 10) ** 2), 0.5);
  for (let k = 0; k < 14; k++) {
    const [z0, z1] = [-9.8 + k * 1.4, -8.4 + k * 1.4];
    for (const side of [-1, 1])
      for (let row = 0; row < 4; row++) {
        // The planking is missing here and there, more on one side.
        if ((k * 7 + row * 5 + (side > 0 ? 3 : 0)) % (side > 0 ? 5 : 9) === 0) continue;
        const spread = 0.62 + row * 0.13;
        const y = 0.25 + row * 0.72;
        m.add(
          bar(
            new THREE.Vector3(side * wide(z0) * spread, y, z0),
            new THREE.Vector3(side * wide(z1) * spread, y, z1),
            0.38,
            0.38,
            4,
          ),
          WOOD[(k + row) % 3]!,
        );
      }
    if (k % 2 === 0) m.box(2 * wide(z0), 0.16, 0.3, WOOD[k % 3]!, 0, 2.5, z0);
  }
  m.add(bar(new THREE.Vector3(0, 0.5, 2.5), new THREE.Vector3(0.3, 5.2, 2.2), 0.24, 0.18, 7), WOOD[1]);
  return m.finish().rotateZ(0.24).translate(0, -0.35, 0);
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

/** Sleepers and two rails on a low bank of gravel; where the ground falls away the track keeps its level on trestles. */
export function railsGeometry(path: readonly Point[], ground: Ground): THREE.BufferGeometry {
  const m = new Model();
  const STEP = 0.75;
  const track = walk(path, STEP);
  // Bridge a dip by holding the higher of the two banks within a span.
  const SPAN = 22;
  const own = track.map((p) => ground(p.x, p.z));
  const level = own.map((y, i) => {
    const before = Math.max(...own.slice(Math.max(0, i - SPAN), i + 1));
    const after = Math.max(...own.slice(i, i + SPAN + 1));
    return Math.max(y, Math.min(before, after));
  });
  track.forEach((p, i) => {
    const y = level[i]! + 0.1;
    if (i % 2 === 0) m.box(3, 0.1, STEP * 2 + 0.1, i % 4 ? 0x9a8c76 : 0x8f826d, p.x, y - 0.06, p.z, p.yaw);
    m.box(2.3, 0.14, 0.3, i % 3 ? 0x4a3828 : 0x574433, p.x, y, p.z, p.yaw);
    const next = track[i + 1];
    if (next) {
      const nx = Math.cos(p.yaw) * 0.72;
      const nz = -Math.sin(p.yaw) * 0.72;
      for (const side of [-1, 1])
        m.add(
          bar(
            new THREE.Vector3(p.x + nx * side, y + 0.13, p.z + nz * side),
            new THREE.Vector3(next.x + nx * side, level[i + 1]! + 0.23, next.z + nz * side),
            0.07,
            0.07,
            4,
          ),
          0x5d5a58,
        );
    }
    const drop = level[i]! - own[i]!;
    if (drop > 0.45 && i % 6 === 0)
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
const OLIVE = [0x6f785c, 0x666f54, 0x788164] as const;

/** Sprays of narrow leaves over a dark heart, `r` by `h`: light passes between them, as through an olive. */
function spray(m: Model, at: THREE.Vector3, r: number, h: number, seed: number, count = 96): void {
  const heart = new THREE.IcosahedronGeometry(r * 0.62, 1).scale(1, h / r, 1).rotateY(seed);
  m.add(heart.translate(at.x, at.y, at.z), 0x555e47);
  for (let tone = 0; tone < 3; tone++) {
    const position: number[] = [];
    const normal: number[] = [];
    for (let i = tone; i < count; i += 3) {
      const up = 1 - (2 * (i + 0.5)) / count;
      const a = i * 2.39996 + seed;
      const flat = Math.sqrt(1 - up * up);
      const out = 0.72 + 0.34 * scatter(i, tone, seed);
      const n = new THREE.Vector3(Math.cos(a) * flat, up, Math.sin(a) * flat);
      const p = new THREE.Vector3(at.x + n.x * r * out, at.y + n.y * h * out, at.z + n.z * r * out);
      const along = new THREE.Vector3(-n.z, 0.35 - scatter(i, 7, seed), n.x).normalize().multiplyScalar(r * 0.2);
      const wide = new THREE.Vector3()
        .crossVectors(along, n)
        .normalize()
        .multiplyScalar(r * 0.075);
      const quad = [p.clone().sub(along), p.clone().add(wide), p.clone().add(along), p.clone().sub(wide)];
      for (const k of [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]) {
        position.push(quad[k]!.x, quad[k]!.y, quad[k]!.z);
        normal.push(n.x, n.y * 0.7 + 0.4, n.z);
      }
    }
    const leaves = new THREE.BufferGeometry();
    leaves.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    leaves.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    m.add(leaves, OLIVE[tone]!);
  }
}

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
      spray(m, tip.setY(tip.y + 0.35), 1.2 + 0.16 * Math.sin(i + k * 2), 0.85, i * 3 + k);
    }
    spray(m, new THREE.Vector3(p.x, y + 3.25, p.z), 1.15, 0.8, i * 5 + 1);
  });
  return m.finish();
}

/** Young willows as tall as a man: a thin stem tied to its stake, and a few hanging boughs. */
export function saplingsGeometry(at: readonly Point[], ground: Ground): THREE.BufferGeometry {
  const m = new Model();
  at.forEach((p, i) => {
    const y = ground(p.x, p.z);
    const tall = 1.7 + 0.45 * Math.sin(i * 1.7);
    const top = new THREE.Vector3(p.x + 0.08 * Math.sin(i), y + tall, p.z + 0.08 * Math.cos(i * 2));
    m.add(bar(new THREE.Vector3(p.x, y - 0.1, p.z), top, 0.045, 0.02, 5), BARK);
    m.add(
      bar(new THREE.Vector3(p.x + 0.16, y - 0.1, p.z), new THREE.Vector3(p.x + 0.1, y + 1.2, p.z), 0.035, 0.03, 4),
      0x9c8560,
    );
    for (let k = 0; k < 6; k++) {
      const a = i + (k / 6) * Math.PI * 2;
      const from = new THREE.Vector3(p.x, y + tall * (0.62 + 0.06 * k), p.z);
      const out = 0.42 - 0.03 * k;
      const leaf = new THREE.SphereGeometry(1, 5, 4).scale(0.13, 0.34, 0.13).rotateZ(-0.5).rotateY(-a);
      m.add(
        leaf.translate(from.x + Math.cos(a) * out * 0.7, from.y, from.z + Math.sin(a) * out * 0.7),
        LEAVES[(i + k) % 3]!,
      );
    }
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
      spray(m, tip, 0.85, 0.5, i * 4 + k, 60);
    }
  });
  return m.finish();
}

/** Rafts of three reed bundles, bound across and turned up at the bow. */
export function raftsGeometry(at: readonly (Point & { readonly yaw: number })[], ground: Ground): THREE.BufferGeometry {
  const m = new Model();
  at.forEach((p, i) => {
    const y = ground(p.x, p.z) + 0.3;
    const place = (g: THREE.BufferGeometry) => g.rotateY(p.yaw).translate(p.x, y, p.z);
    for (const side of [-0.55, 0, 0.55]) {
      const color = [0xb79a56, 0xc3a864, 0xa98c4b][(i + Math.round(side * 2) + 3) % 3]!;
      m.add(place(new THREE.CylinderGeometry(0.34, 0.34, 3.6, 8).rotateX(Math.PI / 2).translate(side, 0, 0)), color);
      const bow = bar(new THREE.Vector3(side, 0, 1.75), new THREE.Vector3(side * 0.4, 0.75, 2.9), 0.33, 0.1, 8);
      m.add(place(bow), color);
    }
    for (const z of [-1.4, -0.4, 0.6, 1.6])
      m.add(place(new THREE.BoxGeometry(1.86, 0.74, 0.09).translate(0, 0, z)), 0x6e5630);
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

/** A steady scatter in 0..1 for the plant `i` of a row. */
const scatter = (i: number, row: number, salt: number): number => {
  const v = Math.sin(i * 12.9898 + row * 78.233 + salt * 37.719) * 43758.5453;
  return v - Math.floor(v);
};

const CROPS = [0x56683a, 0x6c7443, 0x49603a, 0x777a4c] as const;

export interface SownPlot {
  x: number;
  z: number;
  w: number;
  d: number;
  yaw: number;
}

/** Rows of low plants, uneven and thin in patches, as a field trodden by an army is. */
export function sownGeometry(plots: readonly SownPlot[], ground: Ground): THREE.BufferGeometry {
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

/** Metres between rows and between the plants of one, and how much larger than on a building's plot each stands. */
const SOWN: Partial<Record<CropId, { row: number; step: number; size: number }>> = {
  maize: { row: 1.2, step: 0.75, size: 1.9 },
  alfalfa: { row: 1, step: 0.95, size: 1.8 },
};
const SOWN_LOW = { row: 1.3, step: 0.95, size: 1.8 };

/** One plot sown plant by plant, uneven and thin in patches, as a field trodden by an army is. One draw call. */
export function sownPlot(
  plot: SownPlot,
  crop: CropId,
  k: number,
  material: THREE.Material,
  ground: Ground,
): THREE.InstancedMesh {
  const { row: ROW, step: STEP, size } = SOWN[crop] ?? SOWN_LOW;
  const [c, s] = [Math.cos(plot.yaw), Math.sin(plot.yaw)];
  const at = new THREE.Object3D();
  const spots: THREE.Matrix4[] = [];
  for (let row = 0; (row + 0.5) * ROW < plot.d; row++)
    for (let i = 0; i * STEP < plot.w; i++) {
      const patch = 0.5 + 0.5 * Math.sin(i * 0.23 + k * 2.1) * Math.cos(row * 0.55 + k);
      if (scatter(i, row, k) > 0.72 + 0.28 * patch) continue;
      const u = -plot.w / 2 + (i + 0.3 + 0.4 * scatter(i, row, k + 1)) * STEP;
      const v = -plot.d / 2 + (row + 0.5) * ROW + (scatter(i, row, k + 2) - 0.5) * 0.2;
      const [x, z] = [plot.x + u * c + v * s, plot.z - u * s + v * c];
      at.position.set(x, ground(x, z) - 0.03, z);
      at.rotation.y = scatter(i, row, k + 4) * 6.28;
      at.scale.setScalar(size * (0.75 + 0.45 * scatter(i, row, k + 3)));
      at.updateMatrix();
      spots.push(at.matrix.clone());
    }
  const mesh = new THREE.InstancedMesh(plantGeometry(crop), material, spots.length);
  spots.forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.name = 'sown_plot';
  mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  return mesh;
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

/** Pools of no regular outline, lying on the ground. */
export function puddlesGeometry(
  pools: readonly (Point & { readonly r: number })[],
  wide: number,
  ground: Ground,
): THREE.BufferGeometry {
  const SIDES = 20;
  const at: number[] = [];
  const faces: number[] = [];
  for (const [i, p] of pools.entries()) {
    const hub = at.length / 3;
    at.push(p.x, ground(p.x, p.z) + 0.1, p.z);
    for (let k = 0; k < SIDES; k++) {
      const a = (k / SIDES) * Math.PI * 2;
      const r = p.r * wide * (0.78 + 0.16 * Math.sin(a * 2 + i) + 0.1 * Math.sin(a * 3 + i * 2.3));
      const [x, z] = [p.x + Math.cos(a) * r * 1.25, p.z + Math.sin(a) * r * 0.85];
      at.push(x, ground(x, z) + 0.1, z);
      faces.push(hub, hub + 1 + ((k + 1) % SIDES), hub + 1 + k);
    }
  }
  const pool = new THREE.BufferGeometry();
  pool.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  pool.setIndex(faces);
  pool.computeVertexNormals();
  return pool;
}

/**
 * A stream down its own bed, from a thread at its source to the breadth of the river it becomes. Its water never
 * climbs, and it is level from bank to bank. UVs in metres with V along the flow; the vertex alpha thins the source and
 * the edges. `spread` widens it, for the wet ground beside the water; `wild` runs it wider here and thinner there.
 */
export function streamGeometry(
  path: readonly Point[],
  width: number,
  ground: Ground,
  spread = 0,
  drape = false,
  wild = false,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(p.x, 0, p.z)));
  const length = curve.getLength();
  const steps = Math.ceil(length / 1.2);
  const position: number[] = [];
  const uv: number[] = [];
  const color: number[] = [];
  const index: number[] = [];
  const ACROSS = [-1, -0.6, 0, 0.6, 1];
  let level = Infinity;
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    const [p, way] = [curve.getPointAt(t), curve.getTangentAt(t)];
    const opened = 0.12 + 0.88 * THREE.MathUtils.smoothstep(t * length, 0, 14);
    const half =
      (width / 2) *
        opened *
        (0.92 + (wild ? 0.2 * Math.sin(k * 0.31) + 0.16 * Math.sin(k * 0.83 + 1) : 0.12 * Math.sin(k * 0.92))) +
      spread;
    // A trickle over uneven ground lies on it; a stream runs level or down, never up.
    level = drape
      ? Math.max(...ACROSS.map((a) => ground(p.x - way.z * a * half, p.z + way.x * a * half))) - 0.08
      : Math.min(level, ground(p.x, p.z));
    for (const a of ACROSS) {
      position.push(p.x - way.z * a * half, level + (spread ? 0.1 : 0.22), p.z + way.x * a * half);
      uv.push(a * half, t * length);
      color.push(1, 1, 1, Math.abs(a) === 1 ? 0 : 0.92 * Math.min(1, (t * length) / 5));
    }
    if (!k) continue;
    for (let i = 0; i + 1 < ACROSS.length; i++) {
      const b = k * ACROSS.length + i;
      const back = b - ACROSS.length;
      index.push(back, back + 1, b, back + 1, b + 1, b);
    }
  }
  const stream = new THREE.BufferGeometry();
  stream.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  stream.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  stream.setAttribute('color', new THREE.Float32BufferAttribute(color, 4));
  stream.setIndex(index);
  stream.computeVertexNormals();
  return stream;
}

/**
 * The water of a spring: a round pool, dark in the middle and shallow at the stones, and the runnel that leaves it,
 * narrowing and thinning out until the ground drinks it. One sheet, UVs in metres with V along the flow, and the depth
 * in the vertex colours (RGB tint, alpha cover). `spread` widens both, for the wet ground beside the water.
 */
export function springGeometry(at: Point, yaw: number, ground: Ground, spread = 0): THREE.BufferGeometry {
  const position: number[] = [];
  const uv: number[] = [];
  const color: number[] = [];
  const index: number[] = [];
  const put = (x: number, y: number, z: number, u: number, v: number, tint: number, alpha: number): number => {
    position.push(x, y, z);
    uv.push(u, v);
    color.push(tint, tint, tint, alpha);
    return position.length / 3 - 1;
  };
  const lift = spread ? 0.03 : 0.07;
  const level = ground(at.x, at.z) + (spread ? 0.05 : 0.2);
  const SIDES = 28;
  const radius = 1.5 + spread;
  const middle = put(at.x, level, at.z, 0, 0, 0.62, 1);
  for (let i = 0; i <= SIDES; i++) {
    const a = (i / SIDES) * Math.PI * 2;
    const [ox, oz] = [Math.sin(a) * radius, Math.cos(a) * radius];
    // Still water: its streaks lie broad and faint, unlike the runnel's.
    put(at.x + ox, level, at.z + oz, ox * 0.3, oz * 0.3, 1, spread ? 0 : 0.9);
    if (i) index.push(middle, middle + i, middle + i + 1);
  }
  // Downhill, wandering, from under the stones of the lip.
  const STEPS = 46;
  const LENGTH = 9;
  for (let k = 0; k <= STEPS; k++) {
    const t = k / STEPS;
    const along = 0.9 + t * LENGTH;
    const course = (d: number) => ({
      x: at.x + Math.sin(yaw) * d + Math.cos(yaw) * Math.sin(d * 0.9) * 0.09 * d,
      z: at.z + Math.cos(yaw) * d - Math.sin(yaw) * Math.sin(d * 0.9) * 0.09 * d,
    });
    const [p, next] = [course(along), course(along + 0.1)];
    const heading = Math.atan2(next.x - p.x, next.z - p.z);
    const half = 0.42 * (1 - 0.6 * t) * (0.9 + 0.14 * Math.sin(k * 0.9)) + spread * (1 - 0.5 * t);
    // It leaves the pool at the pool's level and reaches the ground within the first metre.
    const spill = Math.max(0, 1 - (t * LENGTH) / 1.1);
    const alpha = 0.9 * Math.min(1, (1 - t) * 2.6);
    for (const side of [-1, 0, 1]) {
      const [x, z] = [p.x + Math.cos(heading) * half * side, p.z - Math.sin(heading) * half * side];
      const y = Math.max(ground(x, z) + lift, level * spill + (ground(x, z) + lift) * (1 - spill));
      put(x, y, z, half * side, along, side ? 1 : 0.78, spread && side ? 0 : alpha);
    }
    if (!k) continue;
    const row = position.length / 3 - 6;
    for (const c of [0, 1]) index.push(row + c, row + c + 3, row + c + 1, row + c + 1, row + c + 3, row + c + 4);
  }
  const water = new THREE.BufferGeometry();
  water.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  water.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  water.setAttribute('color', new THREE.Float32BufferAttribute(color, 4));
  water.setIndex(index);
  water.computeVertexNormals();
  return water;
}

/** Cables between two pairs of posts, a floor of boughs that sags between them and its hand ropes. */
export function hangingBridgeGeometry(a: Point, b: Point, ground: Ground): THREE.BufferGeometry {
  const m = new Model();
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  const yaw = Math.atan2(b.x - a.x, b.z - a.z);
  const [ux, uz] = [Math.sin(yaw), Math.cos(yaw)];
  const [ya, yb] = [ground(a.x, a.z) + 0.5, ground(b.x, b.z) + 0.5];
  const HALF = 0.75;
  const point = (t: number, side: number, up: number): THREE.Vector3 =>
    new THREE.Vector3(
      a.x + ux * length * t + uz * side * HALF,
      ya + (yb - ya) * t - 1.3 * 4 * t * (1 - t) + up,
      a.z + uz * length * t - ux * side * HALF,
    );
  for (const [p, y] of [
    [a, ya],
    [b, yb],
  ] as const) {
    m.box(3.4, 1.8, 2.2, 0x857d70, p.x, y - 0.9, p.z, yaw);
    for (const side of [-1, 1]) {
      const [x, z] = [p.x + uz * side * 1.0, p.z - ux * side * 1.0];
      m.add(bar(new THREE.Vector3(x, y - 0.6, z), new THREE.Vector3(x, y + 1.9, z), 0.14, 0.11, 6), 0x5c4530);
    }
  }
  const STEPS = 14;
  for (let i = 0; i < STEPS; i++) {
    const [t, u] = [i / STEPS, (i + 1) / STEPS];
    for (const side of [-1, 1]) {
      m.add(bar(point(t, side, 0), point(u, side, 0), 0.07), 0xa58d5c);
      m.add(bar(point(t, side, 1.1), point(u, side, 1.1), 0.05), 0xa58d5c);
      m.add(bar(point(t, side, 0), point(t, side, 1.1), 0.03), 0x9a8152);
    }
  }
  const slats = Math.round(length / 0.55);
  for (let i = 0; i <= slats; i++) {
    const p = point(i / slats, 0, 0.06);
    m.box(1.7, 0.08, 0.4, i % 3 ? 0x7d6442 : 0x6a5236, p.x, p.y, p.z, yaw + Math.sin(i * 2.1) * 0.05);
  }
  return m.finish();
}

/** Field stones heaped breast high, without mortar. */
export function pircaGeometry(a: Point, b: Point, ground: Ground): THREE.BufferGeometry {
  const m = new Model();
  const STONE = [0x8b8478, 0x7a7468, 0x968d7c, 0x6e695f] as const;
  walk([a, b], 0.62).forEach((p, i) => {
    for (let row = 0; row < 3; row++) {
      const r = 0.42 - row * 0.06;
      const wobble = Math.sin(i * 1.7 + row * 2.3);
      m.add(
        new THREE.DodecahedronGeometry(r, 0)
          .scale(1.15, 0.85, 1)
          .rotateY(i * 1.3 + row)
          .translate(p.x + wobble * 0.12, ground(p.x, p.z) + 0.25 + row * 0.42, p.z + Math.cos(i * 2.9 + row) * 0.12),
        STONE[(i + row) % STONE.length]!,
      );
    }
  });
  return m.finish();
}

/** A ditch between its two banks of thrown earth, and three courses of sandbags behind it (on the right of `a` to `b`). */
export function earthworksGeometry(runs: readonly { a: Point; b: Point }[], ground: Ground): THREE.BufferGeometry {
  const m = new Model();
  const EARTH = [0x8a7250, 0x7d6747, 0x957c58] as const;
  const SACK = [0xb7a582, 0xab9874, 0xc0ae8b] as const;
  const STEP = 0.8;
  for (const { a, b } of runs) {
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    // Towards the enemy: the left hand of whoever walks from `a` to `b` with +z to the south.
    const [nx, nz] = [-(b.z - a.z) / length, (b.x - a.x) / length];
    walk([a, b], STEP).forEach((p, i) => {
      const put = (part: THREE.BufferGeometry, out: number, up: number, color: number) => {
        const [x, z] = [p.x + nx * out, p.z + nz * out];
        m.add(part.rotateY(p.yaw).translate(x, ground(x, z) + up, z), color);
      };
      const wobble = Math.sin(i * 2.7);
      put(new THREE.BoxGeometry(1.5, 0.06, STEP + 0.05), 1.75, 0.03, 0x3f3122);
      put(new THREE.DodecahedronGeometry(0.5, 0).scale(1, 0.62 + wobble * 0.08, 1.25), 0.75, 0.05, EARTH[i % 3]!);
      put(
        new THREE.DodecahedronGeometry(0.46, 0).scale(1.1, 0.5 - wobble * 0.08, 1.3),
        2.75,
        0.02,
        EARTH[(i + 1) % 3]!,
      );
      for (let row = 0; row < 3; row++)
        put(
          new THREE.SphereGeometry(0.44, 7, 5).scale(0.62, 0.42, 1).translate(0, 0, row % 2 ? STEP / 2 : 0),
          row * -0.05,
          0.18 + row * 0.31,
          SACK[(i + row) % 3]!,
        );
    });
  }
  return m.finish();
}

/** Ladders of two poles and lashed rungs, their feet out from the wall. */
export function laddersGeometry(
  at: readonly { x: number; z: number; yaw: number }[],
  height: number,
  ground: Ground,
): THREE.BufferGeometry {
  const m = new Model();
  const lean = 0.3;
  const length = height / Math.cos(lean);
  const rungs = Math.floor(length / 0.42);
  for (const l of at) {
    const place = (part: THREE.BufferGeometry): THREE.BufferGeometry =>
      part.rotateX(-lean).rotateY(l.yaw).translate(l.x, ground(l.x, l.z), l.z);
    for (const side of [-0.32, 0.32])
      m.add(place(new THREE.CylinderGeometry(0.05, 0.07, length + 0.6, 6).translate(side, length / 2, 0)), 0x6d5236);
    for (let i = 1; i <= rungs; i++)
      m.add(
        place(new THREE.CylinderGeometry(0.035, 0.035, 0.78, 5).rotateZ(Math.PI / 2).translate(0, i * 0.42, 0)),
        0x86683f,
      );
  }
  return m.finish();
}

/** Height that clears the parapet of the kit's flat adobe house, and how far a roof stands out over its walls. */
const HOUSE_TOP = 3.65;
const EAVES = 0.5;

/** A gable roof on each house, its ridge along the house, in courses of tile or combed straw. */
export function roofsGeometry(
  houses: readonly { x: number; z: number; w: number; d: number; yaw: number }[],
  tile: boolean,
  ground: Ground,
): THREE.BufferGeometry {
  const m = new Model();
  const TONES = tile ? [0x86543f, 0x784a38, 0x916047] : [0xa08a5a, 0x8f7a4e, 0xac9666];
  houses.forEach((h, n) => {
    const rise = h.d * (tile ? 0.34 : 0.46);
    const base = ground(h.x, h.z) + HOUSE_TOP - 0.25;
    const place = (g: THREE.BufferGeometry): THREE.BufferGeometry => g.rotateY(h.yaw).translate(h.x, base, h.z);
    const half = h.d / 2 + EAVES;
    const slope = Math.atan2(rise, h.d / 2);
    const run = half / Math.cos(slope);
    const ROWS = 5;
    for (const side of [-1, 1])
      for (let i = 0; i < ROWS; i++) {
        // Each course lies on the one below it.
        const along = ((i + 0.5) / ROWS) * run;
        const course = new THREE.BoxGeometry(h.w + EAVES * 2, tile ? 0.12 : 0.24, run / ROWS + 0.1)
          .rotateX(side * (slope + 0.05))
          .translate(0, rise - Math.sin(slope) * along + 0.1, side * Math.cos(slope) * along);
        m.add(place(course), TONES[(i + n) % TONES.length]!);
      }
    m.add(
      place(new THREE.BoxGeometry(h.w + EAVES * 2, 0.24, 0.42).translate(0, rise + 0.16, 0)),
      tile ? 0x6c4232 : 0x7a673f,
    );
    // The adobe gables under it.
    const gable = new THREE.Shape([
      new THREE.Vector2(-h.d / 2, 0),
      new THREE.Vector2(h.d / 2, 0),
      new THREE.Vector2(0, rise),
    ]);
    const wall = new THREE.ExtrudeGeometry(gable, { depth: h.w - 0.1, bevelEnabled: false })
      .translate(0, 0, -(h.w - 0.1) / 2)
      .rotateY(Math.PI / 2);
    m.add(place(wall), 0xa98a5e);
  });
  return m.finish();
}

/** Two poles, a blanket and the man under it, along z. */
export function stretcherGeometry(): THREE.BufferGeometry {
  const m = new Model();
  for (const side of [-1, 1]) m.box(0.07, 0.07, 2.6, 0x6b5033, side * 0.32, 0.82, 0);
  return m
    .box(0.62, 0.06, 1.85, 0x9a8a6b, 0, 0.8, 0)
    .box(0.46, 0.24, 1.3, 0x5b5148, 0, 0.93, 0.14)
    .add(new THREE.SphereGeometry(0.15, 8, 6).translate(0, 0.98, -0.72), 0xa6795a)
    .finish();
}
