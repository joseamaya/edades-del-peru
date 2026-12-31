import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CourtPoser } from '../src/rendering/courtPose';
import type { RigInstance } from '../src/rendering/RigInstance';

const HIP = 0.9;

function rig(): RigInstance {
  const root = new THREE.Group();
  const pelvis = new THREE.Bone();
  pelvis.name = 'pelvis';
  pelvis.position.y = HIP;
  root.add(pelvis);
  return { root } as unknown as RigInstance;
}

describe('court pose', () => {
  it('returns the lift instead of moving the root, which the unit view places every frame', () => {
    const figure = rig();
    figure.root.position.y = 7;
    const lift = new CourtPoser(figure).apply({ seated: 1, seatHeight: 2, prostrate: 0 }, 1.25);
    // The hips end just over the seat, in world metres.
    expect(lift + HIP * 1.25).toBeCloseTo(2 + 0.1 * 1.25);
    expect(figure.root.position.y).toBe(7);
  });

  it('lowers whoever kneels or sits on the ground, and leaves the standing where they are', () => {
    const poser = new CourtPoser(rig());
    expect(poser.apply({ seated: 0, seatHeight: 0, prostrate: 1 }, 1)).toBeLessThan(-0.3);
    expect(poser.apply({ seated: 0, seatHeight: 0, prostrate: 0, squat: 1 }, 1)).toBeLessThan(-0.3);
    expect(poser.apply({ seated: 0, seatHeight: 0, prostrate: 0 }, 1)).toBeCloseTo(0);
  });
});
