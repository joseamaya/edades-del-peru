import * as THREE from 'three';

export type Side = 'l' | 'r';

/** Length of the four fingers past the knuckle line, the same on both shared bodies. */
const FINGERS = 0.128;
/** The same on the modelled heroes whose hands were left open. */
const HERO_FINGERS = 0.085;
/** A modelled hand with its fingers already hooked round a handle: how wide the hook is, and how deep its middle. */
const HOOK_WIDTH = 0.04;
const HOOK_DEPTH = 0.05;
/** Radius of the handle a fist is closed on. */
const HANDLE = 0.019;
/** Half the thickness of a finger. */
const HALF_FINGER = 0.014;
/** How far the thumb turns from beside the palm to across the handle. */
const THUMB_TURN = 0.75;

/** The modelled heroes' own bodies. */
const HERO_BODY = /^GEO-.*_Body/;

interface HandShape {
  /** Mesh space to the hand bone's. */
  toBone: THREE.Matrix4;
  /** Indices the hand bone leads, with their place in its space. */
  vertices: [number, THREE.Vector3][];
  knuckles: number;
  /** Middle plane of the fingers, across the palm. */
  middle: number;
  /** Which way the back of the hand faces along x. */
  back: 1 | -1;
  /** Centre of a hand modelled already closed. */
  hook: THREE.Vector3 | null;
}

/** Centre of the closed fist in the space of its hand bone: what it holds runs through here, along z. */
const gripOf = (hand: HandShape): THREE.Vector3 =>
  hand.hook ?? new THREE.Vector3(hand.middle - hand.back * (HANDLE + HALF_FINGER), hand.knuckles, 0);

function handShape(mesh: THREE.SkinnedMesh, geometry: THREE.BufferGeometry, side: Side): HandShape | null {
  const bone = mesh.skeleton.bones.findIndex((b) => b.name === `hand_${side}`);
  const position = geometry.getAttribute('position');
  const joints = geometry.getAttribute('skinIndex');
  const weights = geometry.getAttribute('skinWeight');
  if (bone < 0 || !position || !joints || !weights) return null;
  const toBone = mesh.skeleton.boneInverses[bone]!.clone().multiply(mesh.bindMatrix);
  const vertices: [number, THREE.Vector3][] = [];
  for (let i = 0; i < position.count; i++) {
    let share = 0;
    for (let k = 0; k < 4; k++) if (joints.getComponent(i, k) === bone) share += weights.getComponent(i, k);
    if (share > 0.5) vertices.push([i, new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(toBone)]);
  }
  if (!vertices.length) return null;
  const tip = Math.max(...vertices.map(([, p]) => p.y));
  const top = vertices.filter(([, p]) => p.y > tip - 0.02).map(([, p]) => p.x);
  const [from, to] = [Math.min(...top), Math.max(...top)];
  const hook = to - from > HOOK_WIDTH ? new THREE.Vector3((from + to) / 2, tip - HOOK_DEPTH, 0) : null;
  const knuckles = tip - (HERO_BODY.test(mesh.name) ? HERO_FINGERS : FINGERS);
  const fingers = vertices.filter(([, p]) => p.y > knuckles + 0.04);
  const middle = fingers.reduce((sum, [, p]) => sum + p.x, 0) / fingers.length;
  return { toBone, vertices, knuckles, middle, back: side === 'r' ? 1 : -1, hook };
}

const closed = new WeakMap<THREE.BufferGeometry, Map<string, THREE.BufferGeometry>>();
const grips = new WeakMap<THREE.BufferGeometry, Partial<Record<Side, THREE.Vector3>>>();

/**
 * The body with the named hands closed on a handle. Both bodies were built with still, open hands (their own
 * finger joints tore them, see `build_human_base.mjs`), so whatever a figure held floated against a flat palm.
 * The fingers are rolled round the handle and the thumb laid over it: each vertex keeps its bone, so every clip
 * and the far detail work as before. Shared by every figure that draws the same body.
 */
function closedGeometry(mesh: THREE.SkinnedMesh, sides: readonly Side[]): THREE.BufferGeometry {
  const source = mesh.geometry;
  const key = sides.join('');
  const cached = closed.get(source)?.get(key);
  if (cached) return cached;
  const geometry = source.clone();
  const held: Partial<Record<Side, THREE.Vector3>> = { ...grips.get(source) };
  const copy = (name: string): THREE.BufferAttribute => {
    const from = source.getAttribute(name);
    const to = new THREE.BufferAttribute(new Float32Array(from.count * 3), 3);
    for (let i = 0; i < from.count; i++) to.setXYZ(i, from.getX(i), from.getY(i), from.getZ(i));
    geometry.setAttribute(name, to);
    return to;
  };
  const position = copy('position');
  const normal = copy('normal');
  const n = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const axis = new THREE.Vector3();
  for (const side of sides) {
    if (held[side]) continue;
    const hand = handShape(mesh, source, side);
    if (!hand) continue;
    const { toBone, knuckles, middle, back } = hand;
    const toMesh = toBone.clone().invert();
    const grip = gripOf(hand);
    held[side] = grip;
    if (hand.hook) continue;
    const roll = HANDLE + HALF_FINGER;
    for (const [i, p] of hand.vertices) {
      const inward = (middle - p.x) * back;
      const along = p.y - knuckles;
      if (inward < 0.028 && along > 0) {
        // Finger: its length is wound on the circle that runs through its middle, palm side in.
        const angle = along / roll;
        const radius = Math.max(0.004, roll - inward);
        p.set(grip.x + back * radius * Math.cos(angle), knuckles + radius * Math.sin(angle), p.z * 0.94);
        turn.setFromAxisAngle(axis.set(0, 0, 1), back * angle);
      } else if (inward > 0.028) {
        // Thumb: turned at its root, more the further out, until it lies over the fingertips.
        const share = THREE.MathUtils.smoothstep(inward, 0.02, 0.05);
        const rootX = middle - back * 0.02;
        const rootZ = 0.03;
        const angle = back * THUMB_TURN * share;
        const x = p.x - rootX;
        const z = p.z - rootZ;
        p.x = rootX + x * Math.cos(angle) + z * Math.sin(angle);
        p.z = rootZ - x * Math.sin(angle) + z * Math.cos(angle);
        turn.setFromAxisAngle(axis.set(0, 1, 0), angle);
      } else continue;
      n.fromBufferAttribute(normal, i).transformDirection(toBone).applyQuaternion(turn).transformDirection(toMesh);
      normal.setXYZ(i, n.x, n.y, n.z);
      p.applyMatrix4(toMesh);
      position.setXYZ(i, p.x, p.y, p.z);
    }
  }
  geometry.name = `${source.name}:grip-${key}`;
  grips.set(geometry, held);
  if (!closed.has(source)) closed.set(source, new Map());
  closed.get(source)!.set(key, geometry);
  return geometry;
}

/** The body a dressed figure shows: one of the two shared ones or a modelled hero's. */
function shownBody(root: THREE.Object3D): THREE.SkinnedMesh | null {
  let body: THREE.SkinnedMesh | null = null;
  root.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh;
    if (!body && mesh.isSkinnedMesh && mesh.visible && (/^Body_[fm]$/.test(mesh.name) || HERO_BODY.test(mesh.name)))
      body = mesh;
  });
  return body;
}

/** Close the named hands of the shown body on what they hold, each once. */
export function closeHands(root: THREE.Object3D, sides: readonly Side[]): void {
  const body = shownBody(root);
  const open = sides.filter((side) => !body || !grips.get(body.geometry)?.[side]);
  if (body && open.length) body.geometry = closedGeometry(body, open);
}

/** Put an object in a closed hand: `offset` and `turn` are in the hand bone's space, from the centre of the fist. */
export function holdInHand(
  root: THREE.Object3D,
  side: Side,
  object: THREE.Object3D,
  turn?: THREE.Quaternion,
  offset?: THREE.Vector3,
): void {
  const bone = root.getObjectByName(`hand_${side}`);
  if (!bone) return;
  const body = shownBody(root);
  // A figure without the shared body keeps its things at the wrist.
  const grip = (body && grips.get(body.geometry)?.[side]) ?? new THREE.Vector3();
  bone.add(object);
  object.position.copy(grip);
  if (offset) object.position.add(offset);
  object.quaternion.copy(turn ?? new THREE.Quaternion());
  object.updateMatrixWorld(true);
}

/** How a handle modelled along +Y lies in the right fist: its head out on the thumb's side, leaning to the front and away from the face. */
export const HANDLE_IN_FIST: THREE.Quaternion = new THREE.Quaternion().setFromUnitVectors(
  new THREE.Vector3(0, 1, 0),
  new THREE.Vector3(0.34, 0.12, 1).normalize(),
);

/** A shield modelled facing +Z, held by the handle behind its boss: before the knuckles and the back of the left hand. */
const SHIELD_FACE = new THREE.Vector3(-0.7, 0.7, 0).normalize();
export const SHIELD_IN_FIST: THREE.Quaternion = new THREE.Quaternion().setFromRotationMatrix(
  new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1).cross(SHIELD_FACE), new THREE.Vector3(0, 0, 1), SHIELD_FACE),
);
export const SHIELD_OFFSET: THREE.Vector3 = SHIELD_FACE.clone().multiplyScalar(0.022);

/** The clips a figure stands and walks with: the ones an armed soldier plays with his weapon up. */
const CARRIED = new Set(['Idle_Loop', 'Walk_Loop', 'Brisk_Walk_Loop', 'Jog_Fwd_Loop']);
/** How far each forearm is raised from the hanging arm of the idle. */
const RAISED: Record<Side, number> = { r: 1.3, l: 0.85 };
/** Share of the raised pose each joint takes; the rest stays with the clip, so the arm still swings a little. */
const HELD: readonly (readonly [string, number])[] = [
  ['upperarm', 0.75],
  ['lowerarm', 0.85],
  ['hand', 0.9],
];

/** Degrees the forearm already stands raised in an armed figure's clips. */
export const raisedForearm = (side: Side): number => THREE.MathUtils.radToDeg(RAISED[side]) * 1.1;

export const isCarriedClip = (name: string): boolean => CARRIED.has(name);

/**
 * The clip with the weapon arm bent, so that the fist stands with its thumb up and the club rises out of it;
 * with a shield, the left forearm comes forward too. The name stays: it is the same gait.
 */
export function armedClip(
  root: THREE.Object3D,
  clip: THREE.AnimationClip,
  idle: THREE.AnimationClip,
  sides: readonly Side[],
): THREE.AnimationClip {
  const mixer = new THREE.AnimationMixer(root);
  mixer.clipAction(idle).play();
  mixer.update(0);
  root.updateMatrixWorld(true);
  const frame = root.getWorldQuaternion(new THREE.Quaternion());
  const across = new THREE.Vector3(1, 0, 0).applyQuaternion(frame);
  const goals = new Map<string, [THREE.Quaternion, number]>();
  for (const side of sides)
    for (const [part, share] of HELD) {
      const bone = root.getObjectByName(`${part}_${side}`);
      if (!bone?.parent) continue;
      const local = bone.quaternion.clone();
      if (part === 'lowerarm') {
        const world = bone.getWorldQuaternion(new THREE.Quaternion());
        world.premultiply(new THREE.Quaternion().setFromAxisAngle(across, -RAISED[side]));
        local.copy(bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert()).multiply(world);
      }
      goals.set(`${bone.name}.quaternion`, [local, share]);
    }
  mixer.stopAllAction();
  mixer.uncacheRoot(root);
  const q = new THREE.Quaternion();
  const tracks = clip.tracks.map((track) => {
    const goal = goals.get(track.name);
    if (!goal) return track;
    const raised = track.clone();
    for (let i = 0; i < raised.values.length; i += 4)
      q.fromArray(raised.values, i).slerp(goal[0], goal[1]).toArray(raised.values, i);
    return raised;
  });
  return new THREE.AnimationClip(clip.name, clip.duration, tracks);
}
