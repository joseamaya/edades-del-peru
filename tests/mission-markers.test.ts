import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { MissionMarker } from '../src/campaign/types';
import { MissionMarkers } from '../src/rendering/MissionMarkers';

const MARKERS: MissionMarker[] = [
  { kind: 'staff', from: 'throw', thrownFrom: { x: 0, z: 0 }, pos: { x: 40, z: 0 }, sinks: true },
  { kind: 'landmarks', from: 'plant', until: 'truce', at: [{ x: 5, z: 5 }] },
  { kind: 'rainbow', from: 'climb', pos: { x: 0, z: 0 } },
];

function setup(states: Record<string, string>) {
  const markers = new MissionMarkers(new THREE.Scene(), MARKERS, () => 3);
  const [staff, landmarks, rainbow] = markers.group.children as THREE.Group[];
  return { step: (dt: number) => markers.update(dt, (id) => states[id]), staff: staff!, landmarks, rainbow, markers };
}

describe('mission markers', () => {
  it('flies the staff from the hand to the ground when its objective completes', () => {
    const states: Record<string, string> = { throw: 'activo' };
    const { step, staff, markers } = setup(states);
    step(0.1);
    expect(staff.visible).toBe(false);
    states.throw = 'completed';
    step(1.3);
    expect(staff.visible).toBe(true);
    expect(staff.position.x).toBeGreaterThan(5);
    expect(staff.position.x).toBeLessThan(35);
    expect(staff.position.y).toBeGreaterThan(10);
    step(5);
    expect(staff.position.x).toBe(40);
    expect(staff.position.y, 'good soil swallows part of it').toBeLessThan(3);
    markers.dispose();
  });

  it('finds the staff already standing in a loaded match', () => {
    const { step, staff } = setup({ throw: 'completed' });
    step(0.016);
    expect(staff.position.x).toBe(40);
  });

  it('plants the landmarks and pulls them out with the truce', () => {
    const states: Record<string, string> = { plant: 'completed' };
    const { step, landmarks, rainbow } = setup(states);
    step(0.1);
    expect(landmarks!.visible).toBe(true);
    expect(rainbow!.visible).toBe(false);
    states.truce = 'completed';
    step(0.1);
    expect(landmarks!.visible).toBe(false);
  });
});
