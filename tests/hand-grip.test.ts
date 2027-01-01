import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { armedClip, closeHands, holdInHand } from '../src/rendering/handGrip';

/** An arm hanging down with a flat hand: a palm, four fingers' worth of vertices and a thumb. */
function openHand(): { root: THREE.Group; body: THREE.SkinnedMesh; hand: THREE.Bone; arm: THREE.Bone } {
  const arm = new THREE.Bone();
  arm.name = 'lowerarm_r';
  const hand = new THREE.Bone();
  hand.name = 'hand_r';
  arm.add(hand);
  const points: number[] = [];
  for (let y = 0; y <= 0.25; y += 0.01) for (const x of [-0.012, 0.012]) points.push(x, y, 0);
  points.push(-0.07, 0.1, 0.08);
  const count = points.length / 3;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(count).fill([1, 0, 0]).flat(), 3));
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Array(count).fill([0, 0, 0, 0]).flat(), 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(new Array(count).fill([1, 0, 0, 0]).flat(), 4));
  const body = new THREE.SkinnedMesh(geometry, new THREE.MeshBasicMaterial());
  body.name = 'Body_m';
  const root = new THREE.Group();
  root.add(arm, body);
  root.updateMatrixWorld(true);
  body.bind(new THREE.Skeleton([hand]));
  return { root, body, hand, arm };
}

describe('closed hands', () => {
  it('rolls the fingers round the handle and leaves the shared open hand as it was', () => {
    const { root, body, hand } = openHand();
    const open = body.geometry;
    const before = [...open.getAttribute('position').array];
    closeHands(root, ['r']);
    const closed = body.geometry;
    expect(closed).not.toBe(open);
    expect([...open.getAttribute('position').array]).toEqual(before);

    const held = new THREE.Object3D();
    holdInHand(root, 'r', held);
    expect(held.parent).toBe(hand);
    // The handle runs along z through the fist: fingers all round it, none through it and none stretched out.
    const position = closed.getAttribute('position');
    const angles: number[] = [];
    for (let i = 0; i < position.count; i++) {
      if (open.getAttribute('position').getY(i) < 0.13) continue;
      const x = position.getX(i) - held.position.x;
      const y = position.getY(i) - held.position.y;
      expect(Math.hypot(x, y)).toBeGreaterThan(0.017);
      expect(Math.hypot(x, y)).toBeLessThan(0.05);
      angles.push(Math.atan2(y, x));
    }
    expect(Math.max(...angles) - Math.min(...angles)).toBeGreaterThan(Math.PI);

    // Once closed it stays so, and a second figure shares the same geometry.
    closeHands(root, ['r']);
    expect(body.geometry).toBe(closed);
  });

  it('raises the forearm of an armed figure and keeps the name of the gait', () => {
    const { root, arm } = openHand();
    // The hanging arm: the bone's +Y points to the ground.
    const down = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI);
    const track = new THREE.QuaternionKeyframeTrack(
      'lowerarm_r.quaternion',
      [0, 1],
      [...down.toArray(), ...down.toArray()],
    );
    const idle = new THREE.AnimationClip('Idle_Loop', 1, [track]);
    const armed = armedClip(root, idle, idle, ['r']);
    expect(armed.name).toBe('Idle_Loop');
    arm.quaternion.fromArray(armed.tracks[0]!.values, 0);
    const forearm = new THREE.Vector3(0, 1, 0).applyQuaternion(arm.quaternion);
    expect(forearm.z).toBeGreaterThan(0.8);
    expect([...track.values]).toEqual([...idle.tracks[0]!.values]);
  });
});
