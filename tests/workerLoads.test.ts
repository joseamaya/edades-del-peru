import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import {
  createWorkerLoad,
  loadInArms,
  workerLoadFor,
  workerLoadGeometry,
  type WorkerLoad,
  type WorkerLoadLook,
} from '../src/rendering/workerLoads';

const LOOKS: WorkerLoadLook[] = [
  { style: 'caral' },
  { style: 'andean', cloth: [0xd8c8a0, 0xb02a2a, 0x2a2a2a] },
  { style: 'colonial' },
];
const LOADS: WorkerLoad[] = ['food', 'fish', 'wood', 'stone', 'ore', 'water', 'jar'];

const box = (geometry: THREE.BufferGeometry): THREE.Box3 => {
  geometry.computeBoundingBox();
  return geometry.boundingBox!;
};

describe('worker loads', () => {
  it('maps the carried resource to a load, with fish apart from field food', () => {
    expect(workerLoadFor('food')).toBe('food');
    expect(workerLoadFor('fish')).toBe('fish');
    expect(workerLoadFor('wood')).toBe('wood');
    expect(workerLoadFor('stone')).toBe('stone');
    expect(workerLoadFor('silver')).toBe('ore');
    expect(workerLoadFor('jar')).toBe('jar');
    expect(workerLoadFor(undefined)).toBe('food');
    expect(loadInArms('food', 'walk_carry')).toBe(true);
    expect(loadInArms('fish', 'walk_carry')).toBe(true);
    expect(loadInArms('food', 'gather')).toBe(false);
    expect(loadInArms('wood', 'walk_carry')).toBe(false);
  });

  it('builds every load once per look, vertex-coloured and within the triangle budget', () => {
    for (const look of LOOKS) {
      for (const load of LOADS) {
        for (const task of ['walk_carry', 'gather'] as const) {
          const geometry = workerLoadGeometry(look, load, task);
          expect(workerLoadGeometry(look, load, task)).toBe(geometry);
          expect(geometry.getAttribute('color')).toBeDefined();
          const triangles = geometry.getAttribute('position').count / 3;
          expect(triangles, `${look.style} ${load} ${task}`).toBeLessThan(900);
        }
      }
    }
  });

  it('holds the baskets in the arms on the carry walk and keeps the rest on the back', () => {
    for (const look of LOOKS) {
      for (const load of LOADS) {
        const walk = box(workerLoadGeometry(look, load, 'walk_carry'));
        const work = box(workerLoadGeometry(look, load, 'gather'));
        // Working, the load is behind the shoulder blades (the cords reach the chest knot in front).
        expect(work.min.z, `${look.style} ${load} work`).toBeLessThan(-0.12);
        if (loadInArms(load, 'walk_carry')) {
          // In the arms: wholly in front of the chest, between the hands.
          expect(walk.min.z, `${look.style} ${load} walk`).toBeGreaterThan(0.3);
        } else {
          // On the back, with the cords reaching forward to the hands.
          expect(walk.min.z, `${look.style} ${load} walk`).toBeLessThan(-0.12);
          expect(walk.max.z, `${look.style} ${load} walk`).toBeGreaterThan(0.45);
        }
      }
    }
  });

  it('swaps the geometry of one mesh and hides it while empty', () => {
    const material = new THREE.MeshStandardMaterial({ vertexColors: true });
    const handle = createWorkerLoad('attire_carry', { style: 'colonial' }, material);
    const mesh = handle.group.children[0] as THREE.Mesh;
    expect(handle.group.visible).toBe(false);
    handle.set('ore', 'walk_carry');
    expect(handle.group.visible).toBe(true);
    expect(mesh.geometry).toBe(workerLoadGeometry({ style: 'colonial' }, 'ore', 'walk_carry'));
    handle.set('ore', 'idle');
    expect(mesh.geometry).toBe(workerLoadGeometry({ style: 'colonial' }, 'ore', 'idle'));
    handle.set(null, 'idle');
    expect(handle.group.visible).toBe(false);
    expect(mesh.material).toBe(material);
  });
});
