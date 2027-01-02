import * as THREE from 'three';
import type { RigClipState, RigVariant } from '../model/defs/modelAssets';
import { MOUNTED_SPECS, PACK_LOADS, isMountedVariant, type MountedRigVariant } from '../model/defs/mountedCharacters';
import type { RigInstance } from './RigInstance';
import { createRigPose } from './rigPose';
import { createRigAttireTools, mergeColoredGeometry, type RigAttireTools } from './rigAttire';
import { consolidateRig } from './modelConsolidation';
import type { RigVariantHandle } from './rigVariants';
import { dressMule } from './muleAttire';

/**
 * The rider is the infantry's shared body in the same uniform, seated on the mount. Without the shared body
 * (an asset that failed to load) the horse goes riderless rather than showing a placeholder.
 */
export const MOUNTED_RIDER_VARIANTS: Record<MountedRigVariant, RigVariant | null> = {
  mounted_realistas: 'realistas_soldier_m',
  mounted_realistas_tricorn: 'realistas_tricorn_soldier_m',
  mounted_realistas_bicorn: 'realistas_bicorn_soldier_m',
  mounted_patriotas: 'patriotas_soldier_m',
  mounted_republica: 'republica_soldier_m',
  mounted_chile: 'chile_soldier_m',
  mounted_rebelde: 'rebelde_soldier_m',
  // The montonero rides in the patriot civilian's shirt, breeches and felt hat; the poncho and lance are
  // added on the seat (`dressLancer`).
  mounted_montonera: 'patriotas_scout_m',
  // Unku and headband; only the lance is added.
  mounted_inca: 'inca_worker_m',
  mounted_riderless: null,
  mounted_mule: null,
};

/**
 * Builds the shared-body rider. `ModelAssets` registers it (it owns the asset cache); routing it through a
 * setter keeps this dresser free of a runtime import back into the loader.
 */
let riderFactory: ((variant: RigVariant) => RigInstance | null) | null = null;

export function setMountedRiderFactory(factory: (variant: RigVariant) => RigInstance | null): void {
  riderFactory = factory;
}

/** Bone of the mount's mid-back the saddle and rider sit on; it carries the trot and gallop bob. */
const SEAT_BONE = 'Torso2';

/**
 * Horse materials (Quaternius) -> coat role. The coat and its light/dark shades follow the side's bay or
 * chestnut; mane, tail and lower legs take the points colour; eyes, muzzle and hooves keep the source.
 */
const HORSE_MATERIAL_ROLES: Record<string, 'coat' | 'light' | 'dark' | 'points'> = {
  Main: 'coat',
  Main_Light: 'light',
  Main_Dark: 'dark',
  Hair: 'points',
};

/**
 * The seated pose, as rotations in the rider's own space (+Z forward, +X the rider's left), applied on top
 * of the playing clip: thighs forward and apart around the barrel, knees down along the flank, the forearms
 * forward to the reins. Angles in degrees.
 */
export const RIDER_SEAT_POSE = {
  thighForward: -55,
  thighSpread: 18,
  kneeBend: 74,
  upperArmForward: -28,
  forearmForward: -52,
  /**
   * Pelvis above the seat bone, in metres. The bone runs inside the barrel: the back's surface is 0.31 above
   * it at the game scale (measured on the skinned mesh), the saddle 2 cm over that, the hip joint ~9 cm more.
   */
  seatLift: 0.42,
  /** Pelvis behind the seat bone, so the thighs fall on the saddle and not on the withers. */
  seatBack: 0.04,
} as const;

export function dressMounted(rig: RigInstance, variant: RigVariant): RigVariantHandle | null {
  if (!isMountedVariant(variant)) return null;
  const spec = MOUNTED_SPECS[variant];
  const root = rig.root;
  const tools = createRigAttireTools(root);
  const { dispose } = tools;

  const coat = new THREE.Color(spec.horseCoat);
  const shades = {
    coat,
    light: coat.clone().offsetHSL(0, -0.05, 0.08),
    dark: coat.clone().offsetHSL(0, 0, -0.08),
    points: new THREE.Color(spec.horsePoints),
  };
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    const source = mesh.material as THREE.MeshStandardMaterial;
    const role = HORSE_MATERIAL_ROLES[source.name];
    if (!role) return;
    const mat = source.clone();
    mat.color.copy(shades[role]);
    tools.ownedMaterials.push(mat);
    mesh.material = mat;
  });

  // The mount loads as one mesh per material (eight draws, plus its shadow) and is the only rig nothing
  // dresses, so `consolidateRig` never ran on it. Now the coat colours are final: merge the flat horse parts
  // onto the horse's own skeleton. Before the saddle, because the merged material borrows the first part's
  // roughness/metalness and the saddle's matte leather would flatten the horse's coat. The rider is a
  // separate rig with its own skeleton and is attached below, so it stays out of this pass.
  const consolidated = consolidateRig(root, { cacheKey: variant });
  tools.ownedMaterials.push(...consolidated.materials);
  if (variant === 'mounted_mule') return packMule(rig, tools, spec);
  addSaddle(tools, spec.trim);

  const riderVariant = MOUNTED_RIDER_VARIANTS[variant];
  const rider = riderVariant && seatRider(rig, riderVariant);
  if (!rider) return { dispose };
  if (variant === 'mounted_montonera' || variant === 'mounted_inca')
    dressLancer(tools, rider.root, variant === 'mounted_montonera');

  return {
    setTask(state: RigClipState) {
      rider.setState(state);
    },
    update(dt: number) {
      rider.update(dt);
    },
    onDeath() {
      rider.die();
    },
    dispose() {
      rider.dispose();
      dispose();
    },
  };
}

/** A mule that takes its load by name; a wounded man is seated on it the first time it carries one. */
function packMule(
  rig: RigInstance,
  tools: RigAttireTools,
  spec: (typeof MOUNTED_SPECS)[MountedRigVariant],
): RigVariantHandle {
  const show = dressMule(tools, SEAT_BONE, { pad: spec.trim, coat: spec.horseCoat });
  let man: SeatedRider | null = null;
  let tag: string | undefined;
  return {
    setCarrying(_carrying, _color, resource) {
      if (resource === tag) return;
      tag = resource;
      const load = PACK_LOADS[resource ?? ''] ?? null;
      show(load);
      if (load === 'wounded') man ??= seatRider(rig, 'republica_linea_soldier_m');
      if (man) man.root.visible = load === 'wounded';
    },
    update(dt) {
      man?.update(dt);
    },
    onDeath() {
      man?.die();
    },
    dispose() {
      man?.dispose();
      tools.dispose();
    },
  };
}

/**
 * Saddle cloth in the side's trim colour and a leather saddle with pommel and cantle, curved over the back
 * on the seat bone. Presentation tack, not a documented regimental saddle.
 */
function addSaddle(tools: ReturnType<typeof createRigAttireTools>, trim: number): void {
  const at = tools.bonePosition(SEAT_BONE);
  if (!at) return;
  const parts: [THREE.BufferGeometry, THREE.Color][] = [];
  const arc = (radius: number, length: number, spread: number, y: number) => {
    // theta = π is the cylinder's -z side; turned about x, the axis runs along the horse and that side is up.
    const g = new THREE.CylinderGeometry(radius, radius, length, 14, 1, true, Math.PI - spread / 2, spread);
    g.rotateX(Math.PI / 2);
    g.translate(0, y, 0);
    return g;
  };
  parts.push([arc(0.29, 0.66, Math.PI * 0.8, 0), new THREE.Color(trim)]);
  parts.push([arc(0.302, 0.44, Math.PI * 0.52, 0.004), new THREE.Color(0x3a2616)]);
  const pommel = new THREE.BoxGeometry(0.16, 0.08, 0.05).translate(0, 0.32, 0.2);
  const cantle = new THREE.BoxGeometry(0.2, 0.1, 0.05).translate(0, 0.33, -0.21);
  parts.push([pommel, new THREE.Color(0x3a2616)], [cantle, new THREE.Color(0x3a2616)]);
  const merged = mergeColoredGeometry(parts);
  if (!merged) return;
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  tools.ownedMaterials.push(mat);
  const saddle = new THREE.Mesh(tools.track(merged), mat);
  saddle.name = 'attire_mounted_saddle';
  // The bone runs inside the barrel; the saddle sits on the back above it, facing the horse's head.
  // The cloth's crown (radius 0.29) sits 2 cm over the back, which is 0.31 above the bone.
  const position = new THREE.Vector3(at.x, at.y + 0.33 - 0.29, at.z);
  saddle.position.copy(position);
  tools.attach(SEAT_BONE, saddle, position);
}

interface SeatedRider {
  readonly root: THREE.Object3D;
  setState(state: RigClipState): void;
  update(dt: number): void;
  die(): void;
  dispose(): void;
}

function seatRider(mount: RigInstance, riderVariant: RigVariant): SeatedRider | null {
  const seat = mount.root.getObjectByName(SEAT_BONE);
  const body = mount.root.getObjectByName('Body');
  const head = mount.root.getObjectByName('Head');
  if (!seat || !body || !head) return null;
  const rider = riderFactory?.(riderVariant) ?? null;
  if (!rider) return null;
  // The rider's body is the infantry uniform, which now carries the line's blade. A mounted trooper holds
  // the reins, not the pike or the sabre (`atuendos.md` documents sabre and firearm for the dragoon, not a
  // two-handed weapon in the rein hand), so the seat leaves the weapon at the saddle: the scabbard stays.
  rider.root.getObjectByName('attire_post_weapon')?.removeFromParent();

  // Place the rider in the mount's space with its pelvis on the seat, facing the horse's head, then hand it
  // to the seat bone so the trot and gallop carry it.
  mount.root.updateMatrixWorld(true);
  rider.root.updateMatrixWorld(true);
  const toMount = new THREE.Matrix4().copy(mount.root.matrixWorld).invert();
  const seatPos = seat.getWorldPosition(new THREE.Vector3()).applyMatrix4(toMount);
  const forward = head
    .getWorldPosition(new THREE.Vector3())
    .applyMatrix4(toMount)
    .sub(body.getWorldPosition(new THREE.Vector3()).applyMatrix4(toMount))
    .setY(0)
    .normalize();
  const pelvis = rider.root.getObjectByName('pelvis');
  const pelvisRest = pelvis ? pelvis.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(0, 1, 0);
  const yaw = Math.atan2(forward.x, forward.z);
  rider.root.rotation.set(0, yaw, 0);
  const back = forward.clone().multiplyScalar(-RIDER_SEAT_POSE.seatBack);
  rider.root.position
    .copy(seatPos)
    .add(back)
    .add(
      new THREE.Vector3(-pelvisRest.x, RIDER_SEAT_POSE.seatLift - pelvisRest.y, -pelvisRest.z).applyAxisAngle(
        THREE.Object3D.DEFAULT_UP,
        yaw,
      ),
    );
  mount.root.add(rider.root);
  rider.root.updateMatrixWorld(true);
  seat.attach(rider.root);

  const pose = seatPose(rider);
  let dead = false;
  let state: RigClipState = 'idle';
  const apply = () => pose.apply(state === 'attack' || dead);
  pose.reset();
  rider.update(0);
  apply();

  return {
    root: rider.root,
    setState(next) {
      if (dead) return;
      // The horse walks, trots and gallops; the rider sits still on it and only draws for the attack.
      state = next === 'attack' ? 'attack' : 'idle';
      rider.play(state, 0.15);
    },
    update(dt) {
      pose.reset();
      rider.update(dt);
      apply();
    },
    die() {
      dead = true;
      rider.playDeath();
    },
    dispose() {
      rider.dispose();
    },
  };
}

/** Madder-red montonero poncho with undyed warp stripes; a presentation abstraction, not a documented garment. */
const MONTONERO_PONCHO = 0x8a3a26;

/**
 * The montonero's kit on the seated civilian rider: a poncho over the shoulders and a long lance with a small
 * red-and-white pennant held upright in the right hand. The pieces take the rider's frame (it sits turned on
 * the mount) and ride on its bones, so the seat and the gallop carry them. Manco's horsemen carry the bare lance only.
 */
function dressLancer(tools: RigAttireTools, riderRoot: THREE.Object3D, montonero: boolean): void {
  riderRoot.updateMatrixWorld(true);
  const quaternion = riderRoot.getWorldQuaternion(new THREE.Quaternion());
  const scale = riderRoot.getWorldScale(new THREE.Vector3());
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  tools.ownedMaterials.push(material);
  const place = (boneName: string, parts: [THREE.BufferGeometry, THREE.Color][], name: string): void => {
    const bone = riderRoot.getObjectByName(boneName);
    const merged = mergeColoredGeometry(parts);
    if (!bone || !merged) return;
    const mesh = new THREE.Mesh(tools.track(merged), material);
    mesh.name = name;
    bone.getWorldPosition(mesh.position);
    mesh.quaternion.copy(quaternion);
    mesh.scale.copy(scale);
    mesh.updateMatrixWorld(true);
    bone.attach(mesh);
  };
  const cream = new THREE.Color(0xd8c39c);
  // Over the shirt and the arms' roots, wide enough to read from the RTS camera.
  const poncho = new THREE.CylinderGeometry(0.15, 0.4, 0.58, 16, 1, false);
  poncho.scale(1, 1, 0.78).translate(0, 0.0, 0.02);
  const ponchoParts: [THREE.BufferGeometry, THREE.Color][] = [[poncho, new THREE.Color(MONTONERO_PONCHO)]];
  for (const x of [-0.1, 0.1]) {
    for (const z of [1, -1]) {
      ponchoParts.push([
        new THREE.BoxGeometry(0.035, 0.52, 0.01).rotateX(-z * 0.38).translate(x * 1.15, -0.01, 0.02 + z * 0.205),
        cream,
      ]);
    }
  }
  if (montonero) place('spine_03', ponchoParts, 'attire_montonero_poncho');
  const wood = new THREE.Color(0x6b4a2f);
  const steel = new THREE.Color(0xb9c0c6);
  place(
    'hand_r',
    [
      [new THREE.CylinderGeometry(0.016, 0.02, 2.6, 6).translate(0, 0.6, 0), wood],
      [new THREE.ConeGeometry(0.03, 0.22, 6).translate(0, 2.0, 0), steel],
      ...(montonero
        ? ([
            [new THREE.BoxGeometry(0.005, 0.1, 0.16).translate(0, 1.8, -0.08), new THREE.Color(0xc8302a)],
            [new THREE.BoxGeometry(0.006, 0.05, 0.16).translate(0, 1.8, -0.08), new THREE.Color(0xe8e0d0)],
          ] as [THREE.BufferGeometry, THREE.Color][])
        : []),
    ],
    montonero ? 'attire_montonero_lance' : 'attire_inca_lance',
  );
}

const SEAT_BONES = ['thigh_l', 'thigh_r', 'calf_l', 'calf_r', 'upperarm_l', 'upperarm_r', 'lowerarm_l', 'lowerarm_r'];

/** Rotations applied after the clip, in the rider's space; bases restored before each mixer update. */
function seatPose(rider: RigInstance): { reset(): void; apply(armsFree: boolean): void } {
  const pose = createRigPose(rider, SEAT_BONES);
  const p = RIDER_SEAT_POSE;
  return {
    reset: () => pose.reset(),
    apply(armsFree) {
      for (const side of ['l', 'r'] as const) {
        pose.turn(`thigh_${side}`, 'z', side === 'l' ? p.thighSpread : -p.thighSpread);
        pose.turn(`thigh_${side}`, 'x', p.thighForward);
        pose.turn(`calf_${side}`, 'x', p.kneeBend);
        if (armsFree) continue;
        pose.turn(`upperarm_${side}`, 'x', p.upperArmForward);
        pose.turn(`lowerarm_${side}`, 'x', p.forearmForward);
      }
    },
  };
}
