import * as THREE from 'three';

/**
 * Work gestures the clip library lacks: a two-handed swing, the digging stick, laying a wall on the knees, a
 * stone's throw and four crafts done sitting. No source describes how these people moved: each gesture follows from
 * its tool (`docs/historia/oficios-preincas.md`). They are posed here by key figures and solved on the shared
 * skeleton once, so they add nothing to the download and cost what any other clip costs.
 *
 * Figure space: +Y up, +Z forward, +X the figure's left, in metres of the unscaled rig.
 */
export type WorkClipName =
  | 'Fell_Loop'
  | 'Quarry_Loop'
  | 'Dig_Loop'
  | 'Lay_Loop'
  | 'Hunt_Loop'
  | 'Net_Loop'
  | 'Bone_Loop'
  | 'Loom_Loop'
  | 'Pot_Loop';

type V3 = readonly [number, number, number];

interface Pose {
  /** Pelvis: height over the ground, and its shift forward. */
  hip: number;
  hipZ?: number;
  /** Degrees the trunk bends forward and turns to the figure's left. */
  lean?: number;
  twist?: number;
  /** Degrees the head bows on top of the trunk. */
  nod?: number;
  /** Ankles, and where the knees point. */
  footL: V3;
  footR: V3;
  knees: V3;
  /** Degrees the feet point down: a kneeling figure's lie back. */
  toes?: number;
  /** Right wrist, left wrist. */
  right: V3;
  /** Left out, the left hand closes on the shaft. */
  left?: V3;
  /** Direction of the tool from the right fist to its working end. */
  shaft?: V3;
}

/** `[share of the cycle, pose, pace into it]`: `in` strikes, `out` eases off, the default does both. */
type Key = readonly [number, Pose, ('in' | 'out')?];

interface WorkClip {
  seconds: number;
  /** Metres along the shaft from the right fist to the left (negative: toward the butt). */
  grip?: number;
  keys: readonly Key[];
}

const STANCE = { footL: [0.15, 0.09, 0.2], footR: [-0.15, 0.09, -0.16], knees: [0, 0, 1] } as const;
const SQUARE = { footL: [0.15, 0.09, 0.08], footR: [-0.15, 0.09, -0.04], knees: [0, 0, 1] } as const;
/** Down on both knees. */
const KNEEL = { footL: [0.11, 0.07, -0.42], footR: [-0.11, 0.07, -0.42], knees: [0, -0.6, 1], toes: 75 } as const;
/** Sitting back on the heels. */
const HEELS = { footL: [0.12, 0.07, -0.2], footR: [-0.12, 0.07, -0.2], knees: [0, 0.6, 1], toes: 75 } as const;
/** Sitting on a low bench. */
const BENCH = { footL: [0.14, 0.09, 0.5], footR: [-0.14, 0.09, 0.46], knees: [0, 1, 0.4] } as const;

const FELL_HIT: Pose = {
  ...STANCE,
  hip: 0.89,
  lean: 20,
  twist: 16,
  right: [-0.04, 0.98, 0.42],
  shaft: [0.2, -0.12, 1],
};
const QUARRY_HIT: Pose = { ...STANCE, hip: 0.82, lean: 44, right: [-0.05, 0.74, 0.5], shaft: [0.05, -0.6, 0.8] };
const DIG_LIFT: Pose = { ...SQUARE, hip: 0.95, lean: 12, right: [-0.1, 1.2, 0.36], shaft: [0.08, -1, 0.14] };
const DIG_IN: Pose = { ...SQUARE, hip: 0.86, lean: 34, nod: 6, right: [-0.1, 0.84, 0.42], shaft: [0.08, -1, 0.1] };
const LAY_SET: Pose = { ...KNEEL, hip: 0.46, lean: 34, nod: 10, right: [-0.13, 0.32, 0.54], left: [0.13, 0.32, 0.54] };
const HUNT_WATCH: Pose = {
  ...STANCE,
  hip: 0.78,
  lean: 26,
  twist: -18,
  nod: -14,
  right: [-0.32, 0.86, 0.06],
  left: [0.2, 1.0, 0.36],
};
const NET_TIE: Pose = { ...HEELS, hip: 0.27, lean: 14, nod: 22, right: [-0.07, 0.5, 0.36], left: [0.1, 0.5, 0.36] };
const BONE_BACK: Pose = { ...HEELS, hip: 0.29, lean: 34, nod: 14, right: [-0.06, 0.24, 0.42], left: [0.06, 0.24, 0.4] };
const LOOM_OPEN: Pose = { ...BENCH, hip: 0.4, lean: -4, nod: 20, right: [-0.2, 0.75, 0.42], left: [0.2, 0.75, 0.42] };
const LOOM_BEAT: Pose = { ...LOOM_OPEN, lean: -10, right: [-0.16, 0.67, 0.24], left: [0.16, 0.67, 0.24] };
const POT_LOW: Pose = { ...HEELS, hip: 0.27, lean: 18, nod: 18, right: [-0.2, 0.2, 0.4], left: [0.13, 0.42, 0.38] };

const CLIPS: Readonly<Record<WorkClipName, WorkClip>> = {
  // From behind the right shoulder, level into the trunk.
  Fell_Loop: {
    seconds: 1.5,
    grip: -0.24,
    keys: [
      [0, FELL_HIT],
      [0.12, FELL_HIT],
      [0.4, { ...STANCE, hip: 0.93, lean: 8, twist: -14, right: [-0.24, 1.12, 0.3], shaft: [-0.35, 0.5, 0.45] }],
      [0.72, { ...STANCE, hip: 0.94, lean: 2, twist: -38, right: [-0.32, 1.3, 0.1], shaft: [-0.5, 0.6, -0.45] }],
      [1, FELL_HIT, 'in'],
    ],
  },
  // Over the head and down on the block.
  Quarry_Loop: {
    seconds: 1.7,
    grip: -0.24,
    keys: [
      [0, QUARRY_HIT],
      [0.14, QUARRY_HIT],
      [0.45, { ...STANCE, hip: 0.92, lean: 10, right: [-0.1, 1.2, 0.4], shaft: [-0.05, 0.75, 0.5] }],
      [0.74, { ...STANCE, hip: 0.92, lean: -6, right: [-0.1, 1.6, 0.16], shaft: [0, 0.55, -0.8] }],
      [1, QUARRY_HIT, 'in'],
    ],
  },
  // Two thrusts, a pull on the stick to turn the earth, and a seed into the hole.
  Dig_Loop: {
    seconds: 5,
    grip: 0.26,
    keys: [
      [0, DIG_LIFT],
      [0.09, DIG_IN, 'in'],
      [0.14, DIG_IN],
      [0.26, DIG_LIFT],
      [0.35, DIG_IN, 'in'],
      [0.4, DIG_IN],
      [0.54, { ...SQUARE, hip: 0.82, lean: 30, right: [-0.1, 0.78, 0.24], shaft: [0.08, -0.9, 0.5] }],
      [
        0.66,
        { ...SQUARE, hip: 0.7, lean: 52, right: [-0.16, 0.84, 0.44], left: [0.1, 0.22, 0.52], shaft: [0, -1, 0.1] },
      ],
      [
        0.78,
        { ...SQUARE, hip: 0.7, lean: 54, right: [-0.16, 0.84, 0.44], left: [0.04, 0.17, 0.56], shaft: [0, -1, 0.1] },
      ],
      [1, DIG_LIFT],
    ],
  },
  // A load of mud or a stone from the side, set in place and pressed home.
  Lay_Loop: {
    seconds: 3.6,
    keys: [
      [0, LAY_SET],
      [0.22, { ...KNEEL, hip: 0.47, lean: 36, twist: -42, right: [-0.44, 0.16, 0.2], left: [-0.22, 0.16, 0.36] }],
      [0.32, { ...KNEEL, hip: 0.47, lean: 36, twist: -42, right: [-0.44, 0.16, 0.2], left: [-0.22, 0.16, 0.36] }],
      [0.52, { ...KNEEL, hip: 0.5, lean: 12, right: [-0.12, 0.62, 0.42], left: [0.12, 0.62, 0.42] }],
      [0.68, LAY_SET],
      [0.76, { ...LAY_SET, lean: 30, right: [-0.13, 0.42, 0.5] }],
      [0.84, LAY_SET, 'in'],
      [0.92, { ...LAY_SET, lean: 30, left: [0.13, 0.42, 0.5] }],
      [1, LAY_SET, 'in'],
    ],
  },
  // Low and still, then a stone thrown at the herd.
  Hunt_Loop: {
    seconds: 4,
    keys: [
      [0, HUNT_WATCH],
      [0.5, { ...HUNT_WATCH, hip: 0.75, nod: -18 }],
      [0.68, { ...STANCE, hip: 0.92, lean: -4, twist: -46, right: [-0.36, 1.5, -0.2], left: [0.12, 1.3, 0.42] }],
      [0.76, { ...STANCE, hip: 0.9, lean: 16, twist: 14, right: [-0.1, 1.52, 0.42], left: [0.26, 1.0, 0.16] }, 'in'],
      [0.84, { ...STANCE, hip: 0.86, lean: 34, twist: 26, right: [0.08, 0.86, 0.46], left: [0.3, 0.96, 0.0] }, 'out'],
      [1, HUNT_WATCH],
    ],
  },
  // Knot by knot: the right hand draws the cord out and comes back to the mesh.
  Net_Loop: {
    seconds: 2.6,
    keys: [
      [0, NET_TIE],
      [0.3, { ...NET_TIE, right: [-0.3, 0.64, 0.3] }, 'out'],
      [0.5, { ...NET_TIE, right: [-0.06, 0.58, 0.38] }],
      [0.7, { ...NET_TIE, right: [-0.05, 0.46, 0.38], left: [0.08, 0.53, 0.36] }],
      [1, NET_TIE],
    ],
  },
  // Rubbing a bone or a shell to shape on a flat stone.
  Bone_Loop: {
    seconds: 1.2,
    keys: [
      [0, BONE_BACK],
      [0.5, { ...BONE_BACK, lean: 40, right: [-0.06, 0.22, 0.54], left: [0.06, 0.22, 0.52] }],
      [1, BONE_BACK],
    ],
  },
  // Open the shed, pass the weft across, beat it down.
  Loom_Loop: {
    seconds: 4,
    keys: [
      [0, LOOM_OPEN],
      [0.18, { ...LOOM_OPEN, right: [-0.26, 0.71, 0.36], left: [0.18, 0.86, 0.46] }],
      [0.36, { ...LOOM_OPEN, right: [0.02, 0.72, 0.38], left: [0.24, 0.73, 0.36] }],
      [0.5, LOOM_OPEN],
      [0.6, LOOM_BEAT, 'in'],
      [0.72, LOOM_OPEN],
      [0.82, LOOM_BEAT, 'in'],
      [1, LOOM_OPEN],
    ],
  },
  // One hand steadies the rim, the other smooths the wall.
  Pot_Loop: {
    seconds: 1.8,
    keys: [
      [0, POT_LOW],
      [0.5, { ...POT_LOW, right: [-0.17, 0.4, 0.38], left: [0.11, 0.42, 0.42] }],
      [1, POT_LOW],
    ],
  },
};

export const WORK_CLIP_NAMES = Object.keys(CLIPS) as WorkClipName[];

/** Samples per second: enough for a strike to keep its snap. */
const RATE = 20;
/** The tool hangs from the right fist this way when it is dressed (`workerAttire.ts`). */
const TOOL_BIND = new THREE.Vector3(0, -1, 0).applyEuler(new THREE.Euler(-0.15, 0, 0));
const SPINE = ['spine_01', 'spine_02', 'spine_03'] as const;
const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);

const mix = (a: V3, b: V3, t: number): V3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
const pace = (t: number, how?: 'in' | 'out'): number =>
  how === 'in' ? t * t * t : how === 'out' ? 1 - (1 - t) ** 3 : t * t * (3 - 2 * t);

/** The bones alone, copied off the asset at rest: nothing here may touch the shared scene. */
class Skeleton {
  readonly bones = new Map<string, THREE.Object3D>();
  private readonly root = new THREE.Group();
  private readonly rest = new Map<THREE.Object3D, THREE.Quaternion>();
  private readonly hipRest = new THREE.Vector3();
  /** The tool's direction in the right hand's own axes. */
  private readonly toolInHand: THREE.Vector3;

  constructor(scene: THREE.Object3D, base: THREE.AnimationClip) {
    const copy = (from: THREE.Object3D, to: THREE.Object3D): void => {
      for (const child of from.children) {
        if (!(child as THREE.Bone).isBone && !child.getObjectByName('pelvis')) continue;
        const node = new THREE.Object3D();
        node.name = child.name;
        node.position.copy(child.position);
        node.quaternion.copy(child.quaternion);
        node.scale.copy(child.scale);
        to.add(node);
        this.bones.set(node.name, node);
        copy(child, node);
      }
    };
    copy(scene, this.root);
    for (const track of base.tracks) {
      const dot = track.name.lastIndexOf('.');
      const node = this.bones.get(track.name.slice(0, dot));
      if (!node || !track.name.endsWith('.quaternion')) continue;
      node.quaternion.fromArray(track.values as unknown as number[], 0);
    }
    // Attire is hung on the figure in the first frame of its idle.
    this.root.updateMatrixWorld(true);
    const hand = this.at('hand_r').getWorldQuaternion(new THREE.Quaternion());
    this.toolInHand = TOOL_BIND.clone().applyQuaternion(hand.invert());
    for (const node of this.bones.values()) this.rest.set(node, node.quaternion.clone());
    this.hipRest.copy(this.at('pelvis').position);
  }

  at(name: string): THREE.Object3D {
    const bone = this.bones.get(name);
    if (!bone) throw new Error(`work clips: the rig has no bone "${name}"`);
    return bone;
  }

  private where(name: string): THREE.Vector3 {
    return this.at(name).getWorldPosition(new THREE.Vector3());
  }

  /** Turn a bone by a rotation given in figure space. */
  private turn(name: string, by: THREE.Quaternion): void {
    const bone = this.at(name);
    const parent = bone.parent!.getWorldQuaternion(new THREE.Quaternion());
    bone.quaternion.premultiply(parent.clone().invert().multiply(by).multiply(parent));
    bone.updateMatrixWorld(true);
  }

  /** Swing a bone until its child lies toward `target`. */
  private aim(name: string, child: string, target: THREE.Vector3): void {
    const from = this.where(name);
    const now = this.where(child).sub(from).normalize();
    this.turn(name, new THREE.Quaternion().setFromUnitVectors(now, target.clone().sub(from).normalize()));
  }

  /** Two bones reaching for a point, the joint between them bent toward `pole`. */
  private reach(upper: string, lower: string, end: string, target: THREE.Vector3, pole: THREE.Vector3): void {
    const from = this.where(upper);
    const a = this.where(lower).distanceTo(from);
    const b = this.where(end).distanceTo(this.where(lower));
    const line = target.clone().sub(from);
    const d = Math.min(line.length(), (a + b) * 0.995);
    line.normalize();
    const along = (a * a - b * b + d * d) / (2 * d);
    const side = pole.clone().addScaledVector(line, -pole.dot(line)).normalize();
    const joint = from
      .clone()
      .addScaledVector(line, along)
      .addScaledVector(side, Math.sqrt(Math.max(0, a * a - along * along)));
    this.aim(upper, lower, joint);
    this.aim(lower, end, from.addScaledVector(line, d));
  }

  pose(p: Pose, left: V3): void {
    for (const [node, q] of this.rest) node.quaternion.copy(q);
    const feet = (['foot_l', 'foot_r'] as const).map((name) => {
      this.root.updateMatrixWorld(true);
      return this.at(name).getWorldQuaternion(new THREE.Quaternion());
    });
    const pelvis = this.at('pelvis');
    pelvis.position.copy(this.hipRest);
    pelvis.parent!.updateMatrixWorld(true);
    pelvis.position.copy(pelvis.parent!.worldToLocal(new THREE.Vector3(0, p.hip, p.hipZ ?? 0)));
    this.root.updateMatrixWorld(true);
    const rad = THREE.MathUtils.degToRad;
    const [lean, twist] = [rad(p.lean ?? 0), rad(p.twist ?? 0)];
    // The hips take a third of the bend; the spine shares the rest.
    this.turn('pelvis', new THREE.Quaternion().setFromAxisAngle(X, lean / 3));
    for (const bone of SPINE) {
      this.turn(bone, new THREE.Quaternion().setFromAxisAngle(Y, twist / 3));
      this.turn(bone, new THREE.Quaternion().setFromAxisAngle(X, (lean * 2) / 9));
    }
    // The eyes stay on the work, not on the ground under it.
    this.turn('neck_01', new THREE.Quaternion().setFromAxisAngle(Y, -twist * 0.6));
    this.turn('Head', new THREE.Quaternion().setFromAxisAngle(X, rad(p.nod ?? 0) - lean * 0.35));

    (['l', 'r'] as const).forEach((side, i) => {
      const out = side === 'l' ? 1 : -1;
      const knees = new THREE.Vector3(p.knees[0] + 0.22 * out, p.knees[1], p.knees[2]);
      this.reach(
        `thigh_${side}`,
        `calf_${side}`,
        `foot_${side}`,
        new THREE.Vector3(...(out > 0 ? p.footL : p.footR)),
        knees,
      );
      const foot = this.at(`foot_${side}`);
      const flat = new THREE.Quaternion().setFromAxisAngle(X, rad(p.toes ?? 0)).multiply(feet[i]!);
      foot.quaternion.copy(foot.parent!.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(flat));
      foot.updateMatrixWorld(true);
      const elbow = new THREE.Vector3(0.75 * out, -0.9, -0.35);
      const hand = new THREE.Vector3(...(out > 0 ? left : p.right));
      this.reach(`upperarm_${side}`, `lowerarm_${side}`, `hand_${side}`, hand, elbow);
    });
    if (p.shaft) {
      const hand = this.at('hand_r').getWorldQuaternion(new THREE.Quaternion());
      const now = this.toolInHand.clone().applyQuaternion(hand);
      this.turn('hand_r', new THREE.Quaternion().setFromUnitVectors(now, new THREE.Vector3(...p.shaft).normalize()));
    }
  }
}

/** The left wrist of a pose: its own place, or on the shaft. */
function leftOf(p: Pose, grip: number): V3 {
  if (p.left) return p.left;
  const d = new THREE.Vector3(...(p.shaft ?? [0, -1, 0])).normalize().multiplyScalar(grip);
  return [p.right[0] + d.x, p.right[1] + d.y, p.right[2] + d.z];
}

function between(a: Pose, b: Pose, t: number): Pose {
  const n = (x: number | undefined, y: number | undefined): number => (x ?? 0) + ((y ?? 0) - (x ?? 0)) * t;
  return {
    hip: n(a.hip, b.hip),
    hipZ: n(a.hipZ, b.hipZ),
    lean: n(a.lean, b.lean),
    twist: n(a.twist, b.twist),
    nod: n(a.nod, b.nod),
    toes: n(a.toes, b.toes),
    footL: mix(a.footL, b.footL, t),
    footR: mix(a.footR, b.footR, t),
    knees: mix(a.knees, b.knees, t),
    right: mix(a.right, b.right, t),
    shaft: a.shaft && b.shaft ? mix(a.shaft, b.shaft, t) : undefined,
  };
}

/** Solve one gesture on the skeleton of `scene`; `base`, its idle clip, gives every bone the gesture does not move. */
export function buildWorkClip(
  name: WorkClipName,
  scene: THREE.Object3D,
  base: THREE.AnimationClip,
): THREE.AnimationClip {
  const { seconds, grip = 0, keys } = CLIPS[name];
  const skeleton = new Skeleton(scene, base);
  const count = Math.round(seconds * RATE);
  const times = new Float32Array(count + 1);
  const turns = new Map([...skeleton.bones.keys()].map((bone) => [bone, new Float32Array((count + 1) * 4)]));
  const hips = new Float32Array((count + 1) * 3);
  const last = new THREE.Quaternion();
  for (let i = 0; i <= count; i++) {
    const share = i / count;
    times[i] = share * seconds;
    let k = 1;
    while (k < keys.length - 1 && keys[k]![0] < share) k++;
    const [from, a] = keys[k - 1]!;
    const [to, b, how] = keys[k]!;
    const t = pace(THREE.MathUtils.clamp((share - from) / (to - from), 0, 1), how);
    const pose = between(a, b, t);
    // On the shaft both hands move as one; anywhere else the left goes its own way.
    skeleton.pose(pose, a.left || b.left ? mix(leftOf(a, grip), leftOf(b, grip), t) : leftOf(pose, grip));
    skeleton.at('pelvis').position.toArray(hips, i * 3);
    for (const [bone, values] of turns) {
      const q = skeleton.at(bone).quaternion.normalize();
      if (i > 0 && last.fromArray(values, (i - 1) * 4).dot(q) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
      q.toArray(values, i * 4);
    }
  }
  const tracks: THREE.KeyframeTrack[] = [new THREE.VectorKeyframeTrack('pelvis.position', times, hips)];
  for (const [bone, values] of turns) {
    // A bone that never moves needs one key, not a hundred.
    let still = true;
    for (let i = 4; still && i < values.length; i++) still = Math.abs(values[i]! - values[i % 4]!) < 1e-5;
    tracks.push(
      new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, still ? [0] : times, still ? values.slice(0, 4) : values),
    );
  }
  return new THREE.AnimationClip(name, seconds, tracks);
}
