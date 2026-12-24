import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { Building } from '../src/entities/Building';

vi.mock('../src/rendering/ModelAssets', () => ({ loadModelAsset: async () => null, acquireRig: () => null }));
const { HOME_WORKS_SECONDS, HomeWorks, homeWorksAt } = await import('../src/rendering/HomeWorks');

const house = (height: number) => {
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(3, height, 3), new THREE.MeshStandardMaterial());
  mesh.position.y = height / 2;
  group.add(mesh);
  return { group, material: mesh.material };
};

function site() {
  const scene = new THREE.Scene();
  const works = new HomeWorks({
    scene,
    fow: {} as never,
    heightAt: () => 0,
    seen: () => true,
    walkable: () => true,
    dust: () => {},
  });
  const [before, after] = [house(1), house(2)];
  const home = { id: 7, dead: false, radius: 2, pos: { x: 0, y: 0, z: 0 }, view: { group: before.group } };
  const raise = vi.fn(() => (home.view = { group: after.group }));
  works.start(home as unknown as Building, ['caral_worker_f'], raise);
  return { scene, works, before, after, home, raise };
}

describe('a dwelling rebuilt over its old rooms', () => {
  it('brings the old walls down into the fill before the new ones go up', () => {
    let last = homeWorksAt(0);
    expect(last).toEqual({ old: 1, fill: 0, raised: 0 });
    for (let t = 0.02; t <= 1; t += 0.02) {
      const now = homeWorksAt(t);
      expect(now.old).toBeLessThanOrEqual(last.old);
      expect(now.raised).toBeGreaterThanOrEqual(last.raised);
      if (now.raised > 0) expect(now.old).toBe(0);
      last = now;
    }
    expect(last).toEqual({ old: 0, fill: 0, raised: 1 });
  });

  it('swaps the model once, half buried, and leaves nothing behind', () => {
    const { scene, works, before, after, raise } = site();
    expect(before.material.clippingPlanes).toHaveLength(1);
    expect(scene.getObjectByName('home_fill')).toBeDefined();
    works.update(HOME_WORKS_SECONDS * 0.3);
    expect(raise).not.toHaveBeenCalled();
    works.update(HOME_WORKS_SECONDS * 0.2);
    expect(raise).toHaveBeenCalledTimes(1);
    expect(after.material.clippingPlanes).toHaveLength(1);
    works.update(HOME_WORKS_SECONDS);
    expect(raise).toHaveBeenCalledTimes(1);
    expect(works.count).toBe(0);
    expect(after.material.clippingPlanes).toBeNull();
    expect(after.material.side).toBe(THREE.FrontSide);
    expect(after.material.customProgramCacheKey()).not.toContain('home-works');
    expect(scene.getObjectByName('home_fill')).toBeUndefined();
  });

  it('rebuilds three houses at once and just changes the rest', () => {
    const { works } = site();
    const raises = [1, 2, 3].map((id) => {
      const raise = vi.fn();
      const home = { id, dead: false, radius: 2, pos: { x: 9 * id, y: 0, z: 0 }, view: { group: house(1).group } };
      works.start(home as unknown as Building, ['caral_worker_f'], raise);
      return raise.mock.calls.length;
    });
    expect(works.count).toBe(3);
    expect(raises).toEqual([0, 0, 1]);
  });

  it('stands the new house at once when the works are cut short, and none when the house is lost', () => {
    const cut = site();
    cut.works.finish(7);
    expect(cut.raise).toHaveBeenCalledTimes(1);
    const lost = site();
    lost.home.dead = true;
    lost.works.update(1);
    expect(lost.raise).not.toHaveBeenCalled();
    expect(lost.works.count).toBe(0);
  });
});
