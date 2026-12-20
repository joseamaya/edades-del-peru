import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { GroundCover } from '../src/rendering/GroundCover';
import { farGeometryFor, rigLodReady, setRigFar, RIG_LOD_RATIO } from '../src/rendering/rigLod';
import { MAP_PROFILES } from '../src/model/defs/profiles';

const SIZE = 192;
const terrain = {
  size: SIZE,
  getHeight: () => 0,
  getSlope: () => 0.1,
  getMoisture: () => 0.6,
  isWater: () => false,
  isBeach: () => false,
  getSplatWeights: () => ({ grass: 0.5, dirt: 0.1, sand: 0.2, rock: 0.2 }),
};
const profile = MAP_PROFILES.andean_valley;
const fow = {
  fowMap: { value: null },
  fowEnabled: { value: 0 },
  mapSize: { value: SIZE },
} as unknown as ConstructorParameters<typeof GroundCover>[4];

function cover(): GroundCover {
  return new GroundCover(terrain, profile, 7, { isExcluded: () => false }, fow);
}

function drawn(c: GroundCover): number {
  let n = 0;
  c.group.traverse((o) => {
    if ((o as THREE.InstancedMesh).isInstancedMesh) n += (o as THREE.InstancedMesh).count;
  });
  return n;
}

function camera(x: number, z: number, lookX: number, lookZ: number): THREE.PerspectiveCamera {
  const cam = new THREE.PerspectiveCamera(48, 16 / 9, 0.5, 2000);
  cam.position.set(x, 42, z);
  cam.lookAt(lookX, 0, lookZ);
  return cam;
}

describe('ground cover culling', () => {
  it('uploads only the chunks in view, and every live instance from above the whole map', () => {
    const c = cover();
    expect(c.instanceCount).toBeGreaterThan(1000);
    c.cull(camera(96, 140, 96, 106));
    expect(c.visibleCount).toBeGreaterThan(0);
    expect(c.visibleCount).toBeLessThan(c.instanceCount * 0.6);
    expect(drawn(c)).toBe(c.visibleCount);
    const top = new THREE.PerspectiveCamera(90, 1, 1, 5000);
    top.position.set(96, 400, 96);
    top.lookAt(96, 0, 96);
    c.cull(top);
    expect(c.visibleCount).toBe(c.instanceCount);
  });

  it('keeps excluded instances out of later uploads', () => {
    const c = cover();
    const top = new THREE.PerspectiveCamera(90, 1, 1, 5000);
    top.position.set(96, 400, 96);
    top.lookAt(96, 0, 96);
    c.excludeCircle(96, 96, 30);
    c.cull(top);
    expect(c.visibleCount).toBeLessThan(c.instanceCount);
    expect(c.visibleCount).toBeGreaterThan(c.instanceCount * 0.5);
  });

  it('keeps the same instances (and colours) in view whichever way the camera came', () => {
    const a = cover();
    const b = cover();
    a.cull(camera(96, 140, 96, 106));
    b.cull(camera(20, 20, 30, 0));
    b.cull(camera(96, 140, 96, 106));
    expect(b.visibleCount).toBe(a.visibleCount);
    const meshA = a.group.children[0] as THREE.InstancedMesh;
    const meshB = b.group.children[0] as THREE.InstancedMesh;
    const n = meshA.count * 3;
    expect(Array.from(meshB.instanceColor!.array.slice(0, n))).toEqual(
      Array.from(meshA.instanceColor!.array.slice(0, n)),
    );
  });
});

describe('ground cover teardown', () => {
  it('frees every instanced mesh, so a restarted match does not leak instance buffers', () => {
    const c = cover();
    const meshes: THREE.InstancedMesh[] = [];
    c.group.traverse((o) => {
      if ((o as THREE.InstancedMesh).isInstancedMesh) meshes.push(o as THREE.InstancedMesh);
    });
    expect(meshes.length).toBeGreaterThan(0);
    const freed = new Set<THREE.InstancedMesh>();
    for (const mesh of meshes) mesh.addEventListener('dispose', () => freed.add(mesh));
    c.dispose();
    expect(freed.size).toBe(meshes.length);
  });
});

describe('ground cover dryness', () => {
  it('reads the terrain noise at the meadow frequencies, so straw tufts sit on the dry patches', async () => {
    const { TERRAIN_NOISE_GLSL } = await import('../src/rendering/terrainNoise');
    const caralLike = { ...profile, vegetation: { ...profile.vegetation, coverStyle: 'caral' as const } };
    // The grass atlas loads through the DOM; the shader is all this test reads.
    const load = vi.spyOn(THREE.TextureLoader.prototype, 'load').mockReturnValue(new THREE.Texture());
    const c = new GroundCover(terrain, caralLike, 7, { isExcluded: () => false }, fow);
    const shaders = new Set<string>();
    c.group.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.ShaderMaterial | undefined;
      if (m?.vertexShader?.includes('patchDry')) shaders.add(m.vertexShader);
    });
    expect(shaders.size).toBeGreaterThan(0);
    for (const vs of shaders) {
      expect(vs).toContain(TERRAIN_NOISE_GLSL);
      // The same patches as the ground's meadow block in Terrain.ts.
      expect(vs).toContain('fbm(root * 0.035 + 31.0)');
      expect(vs).toContain('fbm(root * 0.16 + 5.0)');
    }
    c.dispose();
    load.mockRestore();
  });
});

describe('rig far geometry', () => {
  it('simplifies a skinned part over the same vertex buffers and swaps back', async () => {
    expect(await rigLodReady()).toBe(true);
    const source = new THREE.SphereGeometry(1, 48, 32);
    const count = source.getAttribute('position').count;
    source.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(count * 4), 4));
    source.setAttribute('skinWeight', new THREE.Float32BufferAttribute(new Float32Array(count * 4).fill(0.25), 4));
    const mesh = new THREE.SkinnedMesh(source, new THREE.MeshBasicMaterial());
    mesh.name = 'Body_m';
    const brow = new THREE.SkinnedMesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial());
    brow.name = 'Eyebrows_m';
    const eyes = new THREE.SkinnedMesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial());
    eyes.name = 'Eyes_m';
    const root = new THREE.Group();
    root.add(mesh, brow, eyes);

    const far = farGeometryFor(source)!;
    expect(far).not.toBeNull();
    expect(far.getAttribute('position')).toBe(source.getAttribute('position'));
    expect(far.getAttribute('skinWeight')).toBe(source.getAttribute('skinWeight'));
    expect(far.index!.count).toBeLessThanOrEqual(source.index!.count * (RIG_LOD_RATIO + 0.1));
    expect(farGeometryFor(source)).toBe(far);

    setRigFar(root, true);
    expect(mesh.geometry).toBe(far);
    expect(brow.visible).toBe(false);
    expect(eyes.visible).toBe(false);
    setRigFar(root, true);
    expect(mesh.geometry).toBe(far);
    setRigFar(root, false);
    expect(mesh.geometry).toBe(source);
    expect(brow.visible).toBe(true);
    expect(eyes.visible).toBe(true);
  });
});
