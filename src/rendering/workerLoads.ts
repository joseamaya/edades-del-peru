import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { RigClipState } from '../model/defs/modelAssets';

/**
 * What a worker carries home, drawn on the rig between the resource and the drop-off. Presentation only.
 *
 * The shared `Walk_Carry_Loop` holds both hands in front of the belly, as if around a box. The loads are
 * fitted to that pose instead of leaving it empty:
 * - field food and fish ride in a basket held in the arms, exactly where the hands are;
 * - firewood, stone and ore ride on the back, and the cords (or the knotted ends of the carrying cloth)
 *   run over the shoulders down to the hands, which hold them taut.
 * While the worker is still filling the load (the harvest or swing clips, or idle), everything rides on the
 * back and the cords are knotted on the chest, so the hands stay free for the tool.
 *
 * Pieces by period (plausible abstractions, not reconstructions):
 * - Caral: the shicra, the open-weave fibre bag of fieldstones of its platforms; fish in a cotton net (both
 *   in `docs/historia/civilizaciones/caral.md`); squash, beans and sweet potato in a reed basket (no maize).
 * - Later Andean cultures: the q'ipi, a lliklla (carrying cloth) in the culture's colours knotted around the
 *   load; maize and potatoes in the basket; fish in a totora basket.
 * - Colonial and republican workers: a cabuya sack for stone, a hide capacho for ore (the bag of the
 *   colonial mines), the same firewood bundle and baskets.
 *
 * - Fodder (`grass`) and adobes (`adobe`): a sheaf and three bricks on the back, for the founding of Lima.
 * - Water: a bottle gourd (mate) in the arms, for gourds were vessels long before pottery; a clay jar (`jar`)
 *   among people who had it.
 *
 * Every load is one vertex-coloured geometry shared by all workers of a look (never disposed), so a worker
 * carrying anything costs one draw with the attire's own vertex-colour material.
 */

/** The load a worker shows: the resource, with food split into field food and fish; `water` and `jar` are the townspeople's. */
export type WorkerLoad = 'food' | 'fish' | 'wood' | 'stone' | 'ore' | 'water' | 'jar' | 'grass' | 'adobe';

export type WorkerLoadStyle = 'caral' | 'andean' | 'colonial';

export interface WorkerLoadLook {
  style: WorkerLoadStyle;
  /** Lliklla colours of an Andean culture: ground, stripes, centre band. */
  cloth?: readonly [number, number, number];
}

/** Where the load rides: `walk` is the carry walk (hands on the load), `work` everything else. */
type LoadPose = 'walk' | 'work';

/**
 * Map the resource the view reports (`food`/`wood`/`stone`/`silver`, or `fish` when the food came from a
 * fishing ground) to the load drawn.
 */
export function workerLoadFor(resource: string | null | undefined): WorkerLoad {
  switch (resource) {
    case 'fish':
      return 'fish';
    case 'wood':
      return 'wood';
    case 'stone':
      return 'stone';
    case 'silver':
      return 'ore';
    case 'water':
    case 'jar':
    case 'grass':
    case 'adobe':
      return resource;
    default:
      return 'food';
  }
}

/** Baskets go into the arms for the carry walk; everything else stays on the back. */
export function loadInArms(load: WorkerLoad, task: RigClipState): boolean {
  return task === 'walk_carry' && (load === 'food' || load === 'fish' || load === 'water' || load === 'jar');
}

// Carry-frame coordinates: the attachment sits on `spine_03`, 2 cm below it and 17 cm behind it (the
// old bundle's anchor), axes as the bind pose (+Y up, +Z the character's front, +X its left). The hand
// points were measured on the shared skeleton in `Walk_Carry_Loop` (wrist bones at about (0.13,-0.18,0.52)
// and (-0.29,-0.17,0.42)); the grips sit in the palms, a little ahead of the wrists.
const GRIP_L = new THREE.Vector3(0.1, -0.19, 0.56);
const GRIP_R = new THREE.Vector3(-0.26, -0.18, 0.46);
/** The basket held between the hands: centre and yaw along the line between the grips. */
const ARMS_CENTRE = new THREE.Vector3(-0.08, -0.25, 0.5);
const ARMS_YAW = -Math.atan2(GRIP_L.z - GRIP_R.z, GRIP_L.x - GRIP_R.x);
/** Centre of a load on the back, just behind the shoulder blades. */
const BACK = new THREE.Vector3(0, 0.0, -0.08);

type Paint = THREE.Color | ((p: THREE.Vector3, face: number) => THREE.Color);
type Piece = readonly [THREE.BufferGeometry, Paint];

const col = (hex: number): THREE.Color => new THREE.Color(hex);

/** Merge pieces into one geometry with a colour per vertex (a constant, or a function of position/face). */
function paintAndMerge(pieces: readonly Piece[]): THREE.BufferGeometry {
  const flat: THREE.BufferGeometry[] = [];
  const p = new THREE.Vector3();
  for (const [source, paint] of pieces) {
    const geometry = source.index ? source.toNonIndexed() : source;
    if (geometry !== source) source.dispose();
    geometry.deleteAttribute('uv');
    const position = geometry.getAttribute('position');
    const colors = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i++) {
      const c = typeof paint === 'function' ? paint(p.fromBufferAttribute(position, i), Math.floor(i / 3)) : paint;
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    flat.push(geometry);
  }
  const merged = mergeGeometries(flat, false);
  flat.forEach((geometry) => geometry.dispose());
  if (!merged) throw new Error('workerLoads: could not merge the load');
  merged.computeBoundingSphere();
  return merged;
}

/** A cord or cloth end along a smooth path. */
function cord(points: readonly THREE.Vector3[], radius: number): THREE.BufferGeometry {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3([...points]), 8, radius, 3, false);
}

/** Small deterministic jitter, so the stones and sticks are not a grid (same on every worker). */
function jitter(i: number, k: number): number {
  const s = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return s - Math.floor(s) - 0.5;
}

/**
 * The two cords from the top corners of a back load: over the shoulders and down to the hands for the carry
 * walk, or crossed into a knot on the sternum otherwise.
 */
function backCords(pose: LoadPose, color: THREE.Color, radius: number, anchorY = 0.1): Piece[] {
  const pieces: Piece[] = [];
  for (const side of [1, -1] as const) {
    const anchor = new THREE.Vector3(side * 0.11, anchorY, -0.02);
    const shoulder = new THREE.Vector3(side * 0.12, 0.2, 0.15);
    const chest = new THREE.Vector3(side * 0.12, 0.1, 0.31);
    const path =
      pose === 'walk'
        ? [anchor, shoulder, chest, new THREE.Vector3(side > 0 ? 0.12 : -0.19, -0.05, 0.43), side > 0 ? GRIP_L : GRIP_R]
        : [anchor, shoulder, chest, new THREE.Vector3(side * 0.05, 0.05, 0.335), new THREE.Vector3(0, 0.03, 0.34)];
    pieces.push([cord(path, radius), color]);
  }
  if (pose === 'work') pieces.push([new THREE.SphereGeometry(radius * 2.4, 5, 3).translate(0, 0.03, 0.34), color]);
  return pieces;
}

/** Fieldstones or ore chunks heaped at the open top of a back load. */
function heap(kind: 'stone' | 'ore', top: number, spread: number): Piece[] {
  const greys = kind === 'stone' ? [0x8d8a84, 0x9a958c, 0x7f7c77, 0xa29d94] : [0x4a4640, 0x5a554c, 0x3e3a35, 0x6a645a];
  const pieces: Piece[] = [];
  for (let i = 0; i < 5; i++) {
    const r = 0.042 + jitter(i, 1) * 0.016;
    const x = (i - 2) * spread * 0.5 + jitter(i, 2) * 0.03;
    const z = jitter(i, 3) * 0.08;
    const y = top + (i % 2) * 0.025 - Math.abs(x) * 0.3;
    pieces.push([new THREE.DodecahedronGeometry(r, 0).rotateY(i).translate(x, y, z), col(greys[i % greys.length])]);
  }
  if (kind === 'ore') {
    // Native silver and galena glint in the ore.
    for (const [x, z] of [
      [0.04, 0.02],
      [-0.05, -0.03],
      [0.0, 0.05],
    ] as const) {
      pieces.push([new THREE.OctahedronGeometry(0.022, 0).translate(x, top + 0.035, z), col(0xd6dade)]);
    }
  }
  return pieces;
}

/** The q'ipi: a lliklla knotted around the load, its stripes running down the back. */
function qipi(cloth: readonly [number, number, number]): Piece {
  const [ground, stripe, centre] = cloth.map(col);
  const paint = (p: THREE.Vector3): THREE.Color => {
    const x = Math.abs(p.x);
    if (x < 0.025) return centre;
    if ((x > 0.06 && x < 0.08) || (x > 0.13 && x < 0.15)) return stripe;
    return ground;
  };
  return [new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0.35, Math.PI - 0.35).scale(0.2, 0.2, 0.13), paint];
}

/** The Caral shicra: an open-weave fibre bag, the stones bulging through its mouth. */
function shicra(fibre: THREE.Color): Piece[] {
  return [
    [new THREE.SphereGeometry(0.16, 10, 8).scale(1, 1.05, 0.78), fibre],
    [new THREE.TorusGeometry(0.125, 0.013, 4, 14).rotateX(Math.PI / 2).translate(0, 0.13, 0), fibre],
  ];
}

/** A woven basket: `[radius, height]` profile, banded like the weave, with a lashed rim. */
function basket(profile: readonly (readonly [number, number])[], light: number, dark: number, depth: number): Piece[] {
  const a = col(light);
  const b = col(dark);
  const rim = profile[profile.length - 1];
  const wall = new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    14,
  ).scale(1, 1, depth);
  return [
    [wall, (p) => (Math.floor(p.y / 0.03) % 2 === 0 ? a : b)],
    [
      new THREE.TorusGeometry(rim[0], 0.012, 3, 12)
        .rotateX(Math.PI / 2)
        .scale(1, 1, depth)
        .translate(0, rim[1], 0),
      b,
    ],
  ];
}

/** Produce heaped in the field basket: squash, beans and sweet potato at Caral, maize and potatoes later. */
function produce(style: WorkerLoadStyle, top: number): Piece[] {
  const pieces: Piece[] = [];
  if (style === 'caral') {
    pieces.push([
      new THREE.SphereGeometry(0.075, 8, 6).scale(1, 0.8, 1).translate(-0.04, top + 0.02, 0),
      col(0xc9862e),
    ]);
    pieces.push([
      new THREE.SphereGeometry(0.06, 8, 6).scale(1.2, 0.8, 1).translate(0.07, top + 0.01, 0.01),
      col(0x6f8a3a),
    ]);
    for (let i = 0; i < 4; i++) {
      pieces.push([
        new THREE.SphereGeometry(0.03, 6, 4)
          .scale(1.5, 0.9, 1)
          .rotateY(i)
          .translate(jitter(i, 4) * 0.2, top + 0.005, jitter(i, 5) * 0.12),
        col(i % 2 ? 0xa0583a : 0x7a3a2a),
      ]);
    }
    return pieces;
  }
  const maize = [0xe2b33c, 0xd9a52e, 0x5b2b55];
  for (let i = 0; i < 3; i++) {
    pieces.push([
      new THREE.SphereGeometry(1, 6, 4)
        .scale(0.032, 0.032, 0.09)
        .rotateY(0.5 + i * 0.9)
        .rotateX(0.3)
        .translate(-0.07 + i * 0.07, top + 0.03, jitter(i, 6) * 0.06),
      col(maize[i]),
    ]);
  }
  for (let i = 0; i < 4; i++) {
    pieces.push([
      new THREE.SphereGeometry(0.035, 5, 3).scale(1.2, 0.9, 1).translate(jitter(i, 7) * 0.22, top, jitter(i, 8) * 0.14),
      col(i % 2 ? 0x8f6a44 : 0x6a3e5a),
    ]);
  }
  return pieces;
}

/** Fish lying in a shallow basket, or wrapped in the cotton net at Caral. */
function fishCatch(style: WorkerLoadStyle, top: number): Piece[] {
  const silver = col(0xb3bec6);
  const back = col(0x4f6270);
  const pieces: Piece[] = [];
  for (let i = 0; i < 5; i++) {
    const yaw = 0.3 + jitter(i, 9) * 0.6 + (i % 2) * Math.PI;
    const x = -0.09 + i * 0.045;
    const y = top + (i % 3) * 0.018;
    const body = new THREE.SphereGeometry(1, 7, 4).scale(0.026, 0.022, 0.1);
    pieces.push([body.rotateY(yaw).translate(x, y, jitter(i, 10) * 0.05), (p) => (p.y > y + 0.008 ? back : silver)]);
    pieces.push([
      new THREE.ConeGeometry(0.025, 0.045, 4)
        .rotateX(-Math.PI / 2)
        .translate(0, 0, -0.12)
        .rotateY(yaw)
        .translate(x, y, jitter(i, 10) * 0.05),
      back,
    ]);
  }
  if (style === 'caral') {
    // The cotton net gathered around the catch: alternate faces are the mesh and the fish through it.
    const cotton = col(0xe6dcc2);
    pieces.push([
      new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.62)
        .scale(0.16, 0.13, 0.12)
        .rotateX(Math.PI)
        .translate(0, top + 0.07, 0),
      (_p, face) => (face % 4 < 2 ? cotton : silver),
    ]);
  }
  return pieces;
}

/** A dried bottle gourd: a round belly, a short neck and its dark mouth. */
function mate(): Piece[] {
  const profile = [
    [0, -0.03],
    [0.09, -0.01],
    [0.145, 0.06],
    [0.14, 0.13],
    [0.085, 0.2],
    [0.05, 0.235],
    [0.055, 0.27],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const [rind, shade] = [col(0xc08a45), col(0x9a6a32)];
  return [
    [new THREE.LatheGeometry(profile, 14), (p) => (p.y < 0.05 ? shade : rind)],
    [new THREE.CircleGeometry(0.05, 10).rotateX(-Math.PI / 2).translate(0, 0.262, 0), col(0x2e2114)],
  ];
}

/** A plain water jar: a round red-clay body, a narrow neck and a flared rim. */
function cantaro(): Piece[] {
  const profile = [
    [0, -0.04],
    [0.08, -0.025],
    [0.15, 0.05],
    [0.16, 0.12],
    [0.12, 0.19],
    [0.055, 0.225],
    [0.05, 0.27],
    [0.075, 0.3],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const [clay, soot] = [col(0xa8623c), col(0x7c4630)];
  return [
    [new THREE.LatheGeometry(profile, 14), (p) => (p.y < 0.03 ? soot : clay)],
    [new THREE.CircleGeometry(0.06, 10).rotateX(-Math.PI / 2).translate(0, 0.288, 0), col(0x2e1a12)],
  ];
}

function transform(pieces: readonly Piece[], matrix: THREE.Matrix4): Piece[] {
  return pieces.map(([geometry, paint]) => [geometry.applyMatrix4(matrix), paint] as const);
}

function backMatrix(): THREE.Matrix4 {
  return new THREE.Matrix4().makeTranslation(BACK.x, BACK.y, BACK.z);
}

function armsMatrix(): THREE.Matrix4 {
  return new THREE.Matrix4()
    .makeTranslation(ARMS_CENTRE.x, ARMS_CENTRE.y, ARMS_CENTRE.z)
    .multiply(new THREE.Matrix4().makeRotationY(ARMS_YAW));
}

function cordColour(look: WorkerLoadLook): THREE.Color {
  if (look.style === 'andean' && look.cloth) return col(look.cloth[0]).multiplyScalar(0.85);
  return col(look.style === 'caral' ? 0xa88c5c : 0x9a8460);
}

function buildLoad(look: WorkerLoadLook, load: WorkerLoad, pose: LoadPose): THREE.BufferGeometry {
  const style = look.style;
  const fibre = col(0xa88c5c);
  const cordC = cordColour(look);
  const pieces: Piece[] = [];
  if (load === 'water' || load === 'jar') {
    const vessel = load === 'jar' ? cantaro() : mate();
    if (pose === 'walk') return paintAndMerge(transform(vessel, armsMatrix()));
    pieces.push(...transform(vessel, backMatrix()), ...backCords(pose, cordC, 0.01));
    return paintAndMerge(pieces);
  }
  if (load === 'food' || load === 'fish') {
    const shallow = load === 'fish';
    const profile: (readonly [number, number])[] = shallow
      ? [
          [0, 0],
          [0.13, 0],
          [0.165, 0.05],
          [0.175, 0.09],
        ]
      : [
          [0, 0],
          [0.11, 0],
          [0.15, 0.04],
          [0.168, 0.12],
          [0.172, 0.16],
        ];
    const top = profile[profile.length - 1][1];
    const [light, dark] = shallow ? [0xb9b070, 0x8e8650] : [0xc8a466, 0x8d6c3e];
    const content = load === 'fish' ? fishCatch(style, top) : produce(style, top);
    const wovenBasket = load === 'fish' && style === 'caral' ? [] : basket(profile, light, dark, 0.8);
    const all = [...wovenBasket, ...content];
    if (pose === 'walk') return paintAndMerge(transform(all, armsMatrix()));
    // On the back the basket rides upright in a tumpline cradle.
    const onBack = backMatrix().multiply(new THREE.Matrix4().makeTranslation(0, -0.12, -0.04));
    pieces.push(...transform(all, onBack), ...backCords(pose, cordC, 0.01));
    return paintAndMerge(pieces);
  }
  if (load === 'wood') {
    // Firewood laid across the back, lashed twice.
    const bark = [0x6b4a2f, 0x5a3e28, 0x7a5636, 0x634430];
    const rows = [
      [0, 0],
      [0.05, 0],
      [-0.05, 0],
      [0.025, 0.045],
      [-0.025, 0.045],
      [0, 0.09],
      [0.05, 0.09],
      [-0.05, 0.09],
    ] as const;
    rows.forEach(([z, y], i) => {
      const length = 0.68 + jitter(i, 11) * 0.14;
      const r = 0.021 + jitter(i, 12) * 0.008;
      pieces.push([
        new THREE.CylinderGeometry(r, r * 1.1, length, 6)
          .rotateZ(Math.PI / 2 + jitter(i, 13) * 0.08)
          .translate(jitter(i, 14) * 0.06, y, z),
        col(bark[i % bark.length]),
      ]);
    });
    for (const x of [-0.18, 0.18]) {
      pieces.push([
        new THREE.TorusGeometry(0.085, 0.012, 4, 10)
          .scale(1, 0.9, 0.95)
          .rotateY(Math.PI / 2)
          .translate(x, 0.045, 0),
        fibre,
      ]);
    }
    const lowered = backMatrix().multiply(new THREE.Matrix4().makeTranslation(0, 0.07, -0.02));
    pieces.push(
      ...transform(pieces.splice(0), lowered),
      ...backCords(pose, style === 'andean' ? fibre : cordC, 0.01, 0.15),
    );
    return paintAndMerge(pieces);
  }
  if (load === 'grass') {
    // Cut grass across the back in one thick sheaf, its ends loose.
    const blades = [col(0x75783f), col(0x858452), col(0x63693a)];
    for (let i = 0; i < 9; i++) {
      const [a, r] = [i * 2.4, 0.03 + 0.012 * i];
      pieces.push([
        new THREE.CylinderGeometry(0.075, 0.05, 0.72 + jitter(i, 15) * 0.2, 5)
          .rotateZ(Math.PI / 2 + jitter(i, 16) * 0.24)
          .translate(jitter(i, 17) * 0.12, 0.05 + Math.sin(a) * r, Math.cos(a) * r),
        blades[i % blades.length]!,
      ]);
    }
    const lowered = backMatrix().multiply(new THREE.Matrix4().makeTranslation(0, 0.04, -0.1));
    pieces.push(...transform(pieces.splice(0), lowered), ...backCords(pose, fibre, 0.01, 0.15));
    return paintAndMerge(pieces);
  }
  if (load === 'adobe') {
    for (let i = 0; i < 3; i++) {
      pieces.push([
        new THREE.BoxGeometry(0.44, 0.1, 0.2).rotateY(jitter(i, 18) * 0.12).translate(0, -0.12 + i * 0.108, 0),
        col([0xa98a62, 0xb3946b, 0x9f8059][i]!),
      ]);
    }
    const lowered = backMatrix().multiply(new THREE.Matrix4().makeTranslation(0, 0, -0.05));
    pieces.push(...transform(pieces.splice(0), lowered), ...backCords(pose, fibre, 0.01, 0.12));
    return paintAndMerge(pieces);
  }
  // Stone or ore on the back.
  const kind = load === 'ore' ? 'ore' : 'stone';
  if (style === 'caral') {
    pieces.push(...shicra(fibre), ...heap(kind, 0.155, 0.11));
    pieces.push(...transform(pieces.splice(0), backMatrix()), ...backCords(pose, fibre, 0.009));
    return paintAndMerge(pieces);
  }
  if (style === 'andean') {
    pieces.push(qipi(look.cloth ?? [0x8a6a3a, 0xc8a040, 0x6b2a2a]), ...heap(kind, 0.175, 0.11));
    // The knotted corners on top of the bundle, where the cloth ends start.
    for (const side of [-1, 1]) {
      pieces.push([
        new THREE.SphereGeometry(0.03, 6, 4).translate(side * 0.11, 0.16, 0.04),
        col(look.cloth?.[0] ?? 0x8a6a3a),
      ]);
    }
    pieces.push(...transform(pieces.splice(0), backMatrix()), ...backCords(pose, cordColour(look), 0.016, 0.1));
    return paintAndMerge(pieces);
  }
  // Colonial and republican: a cabuya sack for stone, a hide capacho for ore, both open at the mouth.
  const bag = load === 'ore' ? col(0x6e4a2c) : col(0xb39d72);
  pieces.push([
    new THREE.CylinderGeometry(0.15, 0.17, 0.34, 10, 1, true).translate(0, -0.03, 0).scale(1, 1, 0.75),
    bag,
  ]);
  pieces.push([
    new THREE.CircleGeometry(0.17, 10)
      .rotateX(Math.PI / 2)
      .translate(0, -0.2, 0)
      .scale(1, 1, 0.75),
    bag,
  ]);
  pieces.push([
    new THREE.TorusGeometry(0.15, 0.014, 4, 12)
      .rotateX(Math.PI / 2)
      .scale(1, 1, 0.75)
      .translate(0, 0.14, 0),
    load === 'ore' ? col(0x4e3420) : col(0x8a7650),
  ]);
  pieces.push(...heap(kind, 0.12, 0.1));
  pieces.push(...transform(pieces.splice(0), backMatrix()), ...backCords(pose, cordC, 0.01, 0.09));
  return paintAndMerge(pieces);
}

const cache = new Map<string, THREE.BufferGeometry>();

/** The shared geometry of one load in one pose for a look (built once, never disposed). */
export function workerLoadGeometry(look: WorkerLoadLook, load: WorkerLoad, task: RigClipState): THREE.BufferGeometry {
  const pose: LoadPose = task === 'walk_carry' ? 'walk' : 'work';
  const key = `${look.style}|${look.cloth?.join(',') ?? ''}|${load}|${pose}`;
  let geometry = cache.get(key);
  if (!geometry) {
    geometry = buildLoad(look, load, pose);
    cache.set(key, geometry);
  }
  return geometry;
}

export interface WorkerLoadHandle {
  /** The group to attach to `spine_03`; hidden while empty. */
  readonly group: THREE.Group;
  /** Show `load` (null hides it) in the pose of `task`. Cheap to call every frame. */
  set(load: WorkerLoad | null, task: RigClipState): void;
}

/**
 * One mesh whose geometry swaps between the shared loads. `material` must use vertex colours; it is the
 * attire's own (the tool material on the Andean worker), so carrying adds no material.
 */
export function createWorkerLoad(name: string, look: WorkerLoadLook, material: THREE.Material): WorkerLoadHandle {
  const group = new THREE.Group();
  group.name = name;
  group.visible = false;
  const mesh = new THREE.Mesh(workerLoadGeometry(look, 'food', 'idle'), material);
  mesh.name = `${name}_load`;
  mesh.userData.sharedGeometry = true;
  group.add(mesh);
  let shownLoad: WorkerLoad | null = null;
  let shownWalk = false;
  return {
    group,
    set(load, task) {
      group.visible = load !== null;
      if (!load) return;
      const walk = task === 'walk_carry';
      if (load === shownLoad && walk === shownWalk) return;
      mesh.geometry = workerLoadGeometry(look, load, task);
      shownLoad = load;
      shownWalk = walk;
    },
  };
}
