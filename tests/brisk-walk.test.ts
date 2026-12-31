import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { rigClipStateFor } from '../src/model/defs/modelAssets';
import { BRISK_WALK_CLIP, briskWalkClip, groundClip, levelFeet } from '../src/rendering/briskWalk';

const X = new THREE.Vector3(1, 0, 0);

/** A clip whose bones swing about X; the jog starts at another point of its cycle, as authored loops do. */
function swing(duration: number, amplitude: number, offset: number): THREE.AnimationClip {
  const steps = 24;
  const track = (bone: string, half: number) => {
    const times: number[] = [];
    const values: number[] = [];
    for (let i = 0; i <= steps; i++) {
      times.push((i / steps) * duration);
      const angle = amplitude * Math.sin((i / steps + offset + half) * Math.PI * 2);
      values.push(...new THREE.Quaternion().setFromAxisAngle(X, angle).toArray());
    }
    return new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, times, values);
  };
  return new THREE.AnimationClip('c', duration, [track('thigh_l', 0), track('thigh_r', 0.5), track('Head', 0)]);
}

const reach = (clip: THREE.AnimationClip, bone: string): number => {
  const track = clip.tracks.find((t) => t.name === `${bone}.quaternion`)!;
  let most = 0;
  for (let i = 0; i < track.times.length; i++) {
    const q = new THREE.Quaternion().fromArray(track.values, i * 4);
    most = Math.max(most, q.angleTo(new THREE.Quaternion()));
  }
  return most;
};

describe('brisk walk', () => {
  it('lengthens the legs between the walk and the jog, whatever the phase of the jog', () => {
    for (const offset of [0, 0.25, 0.5]) {
      const clip = briskWalkClip(swing(1.33, 0.4, 0), swing(0.93, 0.8, offset));
      expect(clip.name).toBe(BRISK_WALK_CLIP);
      expect(clip.duration).toBeCloseTo(1.33, 5);
      expect(reach(clip, 'thigh_l')).toBeCloseTo(0.6, 1);
      expect(reach(clip, 'Head'), 'the head stays that of a walker').toBeCloseTo(0.4, 2);
    }
  });

  it('is played by a unit covering ground, and not under a load', () => {
    const moving = { moving: true, gathering: false, building: false, attacking: false, brisk: true };
    expect(rigClipStateFor({ ...moving, carrying: false })).toBe('brisk');
    expect(rigClipStateFor({ ...moving, carrying: true })).toBe('walk_carry');
    expect(rigClipStateFor({ ...moving, carrying: false, running: true })).toBe('run');
  });

  it('keeps the lower foot on the ground through the whole cycle', () => {
    const root = new THREE.Group();
    const bone = (name: string, y: number, parent: THREE.Object3D): THREE.Object3D => {
      const made = new THREE.Bone();
      made.name = name;
      made.position.y = y;
      parent.add(made);
      return made;
    };
    const pelvis = bone('pelvis', 1, root);
    const feet = ['l', 'r'].map((side) => bone(`foot_${side}`, -0.95, bone(`thigh_${side}`, 0, pelvis)));
    const walk = swing(1.33, 0.4, 0);
    const clip = groundClip(root, briskWalkClip(walk, swing(0.93, 0.9, 0.25)), walk);
    const lowest = (source: THREE.AnimationClip): number[] => {
      const mixer = new THREE.AnimationMixer(root);
      const action = mixer.clipAction(source);
      action.play();
      const heights = Array.from({ length: 32 }, (_, i) => {
        action.time = (i / 32) * source.duration;
        mixer.update(0);
        root.updateMatrixWorld(true);
        return Math.min(...feet.map((foot) => foot.getWorldPosition(new THREE.Vector3()).y));
      });
      mixer.stopAllAction();
      return heights;
    };
    const down = Math.min(...lowest(walk));
    for (const height of lowest(clip)) expect(height).toBeCloseTo(down, 3);
    expect(pelvis.position.y, 'the rig is left in its own pose').toBeCloseTo(1, 5);
  });

  it('lays a foot flat that the clip holds on its toes', () => {
    const root = new THREE.Group();
    const foot = new THREE.Bone();
    foot.name = 'foot_l';
    root.add(foot);
    const mesh = new THREE.SkinnedMesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial());
    root.add(mesh);
    mesh.bind(new THREE.Skeleton([foot]));
    const tiptoe = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.4).toArray();
    const idle = new THREE.AnimationClip('Idle_Loop', 1, [
      new THREE.QuaternionKeyframeTrack('foot_l.quaternion', [0, 1], [...tiptoe, ...tiptoe]),
    ]);
    const track = levelFeet(root, idle).tracks.find((t) => t.name === 'foot_l.quaternion')!;
    const held = new THREE.Quaternion().fromArray(track.values as unknown as number[]);
    expect(new THREE.Vector3(0, 1, 0).applyQuaternion(held).y).toBeCloseTo(1, 5);
  });
});
