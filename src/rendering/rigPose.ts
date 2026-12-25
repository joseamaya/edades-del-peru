import * as THREE from 'three';
import type { RigInstance } from './RigInstance';

/** Bones turned on top of the playing clip, in the rig's own space (+Z forward, +X the figure's left). */
export interface RigPose {
  /** Put the bones back; call it before each mixer update, or a bone without a track accumulates the turn. */
  reset(): void;
  turn(bone: string, axis: 'x' | 'z', degrees: number): void;
}

const AXES = { x: new THREE.Vector3(1, 0, 0), z: new THREE.Vector3(0, 0, 1) } as const;

export function createRigPose(rig: RigInstance, names: readonly string[]): RigPose {
  const bones = new Map<string, { bone: THREE.Object3D; base: THREE.Quaternion }>();
  for (const name of names) {
    const bone = rig.root.getObjectByName(name);
    if (bone) bones.set(name, { bone, base: bone.quaternion.clone() });
  }
  const parentQ = new THREE.Quaternion();
  const delta = new THREE.Quaternion();
  const axis = new THREE.Vector3();
  return {
    reset() {
      for (const { bone, base } of bones.values()) bone.quaternion.copy(base);
    },
    turn(name, around, degrees) {
      const bone = bones.get(name)?.bone;
      if (!bone?.parent) return;
      // The parent's orientation relative to the rig root, from local rotations only: no world-matrix walk.
      parentQ.identity();
      for (let q: THREE.Object3D | null = bone.parent; q && q !== rig.root; q = q.parent)
        parentQ.premultiply(q.quaternion);
      axis.copy(AXES[around]).applyQuaternion(parentQ.invert());
      delta.setFromAxisAngle(axis, THREE.MathUtils.degToRad(degrees));
      bone.quaternion.premultiply(delta);
    },
  };
}
