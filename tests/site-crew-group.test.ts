import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { SiteCrew } from '../src/rendering/SiteCrew';

vi.mock('../src/rendering/ModelAssets', () => ({
  loadModelAsset: async () => ({}),
  acquireRig: () => {
    const root = new THREE.Group();
    return {
      root,
      play: () => {},
      update: () => {},
      setCarrying: () => {},
      dispose: () => root.removeFromParent(),
    };
  },
}));
vi.mock('../src/rendering/rigLod', () => ({
  RIG_FAR_DISTANCE: 50,
  rigLodReady: async () => {},
  setRigFar: () => {},
}));

const ROUTE = [
  { x: 0, z: 0 },
  { x: 40, z: 0 },
];

describe('a group that comes, stays and goes', () => {
  it('walks in, stands at the end of the road and leaves it empty when it goes', async () => {
    let size = 0;
    const crew = new SiteCrew(new THREE.Scene(), () => 0, ROUTE, [], {
      group: () => size,
      workersFor: () => 0,
      speed: 2,
    });
    crew.setPhase('plazas');
    await crew.load();
    const run = (seconds: number) => {
      for (let i = 0; i < seconds * 10; i++) crew.update(0.1);
    };
    const xs = () => crew.group.children.map((figure) => figure.position.x);
    run(5);
    expect(crew.count, 'an empty road between two groups').toBe(0);
    size = 6;
    run(3);
    expect(crew.count).toBe(6);
    expect(Math.max(...xs())).toBeLessThan(10);
    run(25);
    expect(Math.max(...xs())).toBeCloseTo(40, 1);
    expect(Math.min(...xs())).toBeGreaterThan(34);
    // They stay put while they are received.
    const standing = xs();
    run(3);
    expect(xs()).toEqual(standing);
    size = 0;
    run(5);
    expect(crew.count).toBe(6);
    expect(Math.max(...xs())).toBeLessThan(35);
    run(25);
    expect(crew.count).toBe(0);
    expect(crew.group.visible).toBe(false);
  });
});
