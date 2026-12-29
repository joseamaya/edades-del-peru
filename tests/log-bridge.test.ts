import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { logBridge } from '../src/rendering/logBridge';

const spec = { x: 212, z: 174, width: 4, span: 19, deck: 3.12 };
const bank = () => 1;

/** Height of the deck under a point: what a man crossing would stand on. */
function deckAt(group: THREE.Group, x: number, z: number): number {
  group.updateMatrixWorld(true);
  const ray = new THREE.Raycaster(new THREE.Vector3(x, 20, z), new THREE.Vector3(0, -1, 0));
  return ray.intersectObject(group, true)[0]?.point.y ?? -Infinity;
}

describe('the log bridges', () => {
  it('keeps the rough bridge at the level the walkers cross it, all the way over', () => {
    const bridge = logBridge(bank, { ...spec, rough: true });
    for (let dz = -8; dz <= 8; dz += 1) {
      const y = deckAt(bridge, spec.x, spec.z + dz);
      expect(y, `deck at ${dz}`).toBeGreaterThan(spec.deck - 0.2);
      expect(y, `deck at ${dz}`).toBeLessThan(spec.deck + 0.15);
    }
  });

  it('draws it in one call per material and the same in every match', () => {
    const [a, b] = [0, 1].map(() => logBridge(bank, { ...spec, rough: true }));
    const triangles = (group: THREE.Group) => {
      let sum = 0;
      group.traverse((o) => {
        const g = (o as THREE.Mesh).geometry;
        if (g) sum += (g.index?.count ?? g.getAttribute('position').count) / 3;
      });
      return sum;
    };
    expect(a!.children.length).toBeLessThanOrEqual(8);
    expect(triangles(a!)).toBeLessThan(9000);
    expect(triangles(a!)).toBe(triangles(b!));
    expect(new THREE.Box3().setFromObject(a!)).toEqual(new THREE.Box3().setFromObject(b!));
  });

  it('leaves Pilpinto the plain bridge it had', () => {
    expect(logBridge(bank, spec).children).toHaveLength(4);
  });
});
