import { describe, it, expect, beforeAll, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { acquireRig, clearModelAssets, loadModelAssetFromData } from '../src/rendering/ModelAssets';
import { clearFaunaTemplates } from '../src/rendering/faunaModels';
import { MAX_ANIMALS, Wildlife } from '../src/rendering/Wildlife';
import { AYLLU_HERD } from '../src/model/defs/aylluHerd';
import { faunaCountFor } from '../src/model/defs/wildlife';

const MODEL_URL = new URL('../src/assets/models/llama.glb', import.meta.url);
const ALPACA_URL = new URL('../src/assets/models/alpaca.glb', import.meta.url);
const VICUNA_URL = new URL('../src/assets/models/vicuna.glb', import.meta.url);
const CONDOR_URL = new URL('../src/assets/models/condor.glb', import.meta.url);
const PELICAN_URL = new URL('../src/assets/models/pelican.glb', import.meta.url);
const DEER_URL = new URL('../src/assets/models/deer.glb', import.meta.url);
let glb: ArrayBuffer;
let alpacaGlb: ArrayBuffer;
let vicunaGlb: ArrayBuffer;
let condorGlb: ArrayBuffer;
let pelicanGlb: ArrayBuffer;
let deerGlb: ArrayBuffer;

beforeAll(() => {
  const file = fs.readFileSync(fileURLToPath(MODEL_URL));
  glb = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer;
  const alpaca = fs.readFileSync(fileURLToPath(ALPACA_URL));
  alpacaGlb = alpaca.buffer.slice(alpaca.byteOffset, alpaca.byteOffset + alpaca.byteLength) as ArrayBuffer;
  const vicuna = fs.readFileSync(fileURLToPath(VICUNA_URL));
  vicunaGlb = vicuna.buffer.slice(vicuna.byteOffset, vicuna.byteOffset + vicuna.byteLength) as ArrayBuffer;
  const condor = fs.readFileSync(fileURLToPath(CONDOR_URL));
  condorGlb = condor.buffer.slice(condor.byteOffset, condor.byteOffset + condor.byteLength) as ArrayBuffer;
  const pelican = fs.readFileSync(fileURLToPath(PELICAN_URL));
  pelicanGlb = pelican.buffer.slice(pelican.byteOffset, pelican.byteOffset + pelican.byteLength) as ArrayBuffer;
  const deer = fs.readFileSync(fileURLToPath(DEER_URL));
  deerGlb = deer.buffer.slice(deer.byteOffset, deer.byteOffset + deer.byteLength) as ArrayBuffer;
});

afterEach(() => {
  clearModelAssets();
  clearFaunaTemplates();
  vi.restoreAllMocks();
});

describe('ayllu herd', () => {
  it('fits inside the wildlife cap after the seeded scatter', () => {
    // `Wildlife.spawn` truncates from the front, so an ayllu herd over the cap loses its last animals.
    expect(faunaCountFor('andean_valley') + AYLLU_HERD.length).toBeLessThanOrEqual(MAX_ANIMALS);
    expect(AYLLU_HERD.some((animal) => animal.id === 'alpaca')).toBe(true);
  });
});

describe('rigged fauna assets', () => {
  it('loads the llama with idle, walk and eat clips', async () => {
    const asset = await loadModelAssetFromData('llama', glb);
    expect([...asset.clipNames.keys()].sort()).toEqual(['Eating', 'Idle', 'Walk']);
    expect(asset.definition.scale).toBeGreaterThan(0);
  });

  it('loads the alpaca with idle, walk and eat clips on the llama rig', async () => {
    const asset = await loadModelAssetFromData('alpaca', alpacaGlb);
    expect([...asset.clipNames.keys()].sort()).toEqual(['Eating', 'Idle', 'Walk']);
    const skinned = asset.scene.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh | undefined;
    expect(skinned?.skeleton.bones.map((bone) => bone.name)).toEqual(
      expect.arrayContaining(['Back', 'Head', 'Neck1', 'Neck2', 'Tail']),
    );
    expect(asset.definition.scale).toBeCloseTo(0.4, 5);
  });

  it('loads the vicuña with idle, walk and eat clips', async () => {
    const asset = await loadModelAssetFromData('vicuna', vicunaGlb);
    expect([...asset.clipNames.keys()].sort()).toEqual(['Eating', 'Idle', 'Walk']);
    const skinned = asset.scene.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh | undefined;
    expect(skinned?.skeleton.bones.map((bone) => bone.name)).toEqual(
      expect.arrayContaining(['Back', 'Head', 'Neck1', 'Neck2']),
    );
  });

  it('consolidates the llama primitives into one flat-colour skinned mesh', async () => {
    const asset = await loadModelAssetFromData('llama', glb);
    let meshes = 0;
    let skinned = 0;
    let triangles = 0;
    let vertexColors = false;
    const materials = new Set<THREE.Material>();
    asset.scene.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      meshes++;
      if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) skinned++;
      const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const material of list) materials.add(material);
      const geometry = mesh.geometry;
      triangles += (geometry.index ? geometry.index.count : geometry.getAttribute('position').count) / 3;
      vertexColors ||= !!geometry.getAttribute('color');
    });
    expect(meshes).toBe(1);
    expect(skinned).toBe(1);
    expect(materials.size).toBe(1);
    expect(vertexColors).toBe(true);
    // The fauna rig budget is 5,000 triangles and 5 draws (`yarn bench:check`); the llama sits at 2,398 / 2.
    expect(triangles).toBeGreaterThan(1500);
    expect(triangles).toBeLessThanOrEqual(5000);
    const skinnedMesh = asset.scene.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh | undefined;
    expect(skinnedMesh?.skeleton.bones.map((bone) => bone.name)).toEqual(
      expect.arrayContaining(['Back', 'Head', 'Neck1', 'Neck2']),
    );
  });

  type FlyingBirdGlb = { id: 'condor' | 'pelican'; glb: () => ArrayBuffer; minHeight: number };
  const FLYING_BIRDS: FlyingBirdGlb[] = [
    { id: 'condor', glb: () => condorGlb, minHeight: 8 },
    { id: 'pelican', glb: () => pelicanGlb, minHeight: 5 },
  ];

  it.each(FLYING_BIRDS)('loads the $id with soar and flap clips and articulated wings', async ({ id, glb: data }) => {
    const asset = await loadModelAssetFromData(id, data());
    expect([...asset.clipNames.keys()].sort()).toEqual(['Flap', 'Soar']);
    expect(asset.definition.ground).toBe(false);
    let meshes = 0;
    let triangles = 0;
    let vertexColors = false;
    const materials = new Set<THREE.Material>();
    asset.scene.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      meshes++;
      const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const material of list) materials.add(material);
      const geometry = mesh.geometry;
      triangles += (geometry.index ? geometry.index.count : geometry.getAttribute('position').count) / 3;
      vertexColors ||= !!geometry.getAttribute('color');
    });
    expect(meshes).toBe(1);
    expect(materials.size).toBe(1);
    expect(vertexColors).toBe(true);
    // The fauna rig budget is 5,000 triangles and 5 draws (`yarn bench:check`); the birds sit at ~2k / 1.
    expect(triangles).toBeLessThanOrEqual(5000);
    const skinned = asset.scene.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh | undefined;
    expect(skinned?.skeleton.bones.map((bone) => bone.name)).toEqual(
      expect.arrayContaining(['Head', 'Neck1', 'Neck2', 'WingL1', 'WingL2', 'WingR1', 'WingR2', 'Tail']),
    );
  });

  it.each(FLYING_BIRDS)(
    'articulates the $id neck and wings across the soar and flap clips',
    async ({ id, glb: data }) => {
      await loadModelAssetFromData(id, data());
      const rig = acquireRig(id)!;
      rig.play('idle', 0);
      rig.update(0.5);
      const neckSoar = rig.root.getObjectByName('Neck2')!.quaternion.clone();
      const wingSoar = rig.root.getObjectByName('WingL1')!.quaternion.clone();
      rig.play('flap', 0);
      rig.update(0.25);
      expect(rig.root.getObjectByName('Neck2')!.quaternion.equals(neckSoar)).toBe(false);
      expect(rig.root.getObjectByName('WingL1')!.quaternion.equals(wingSoar)).toBe(false);
      rig.dispose();
    },
  );

  it.each(FLYING_BIRDS)('keeps the procedural $id when its asset is unavailable', ({ id }) => {
    const wildlife = new Wildlife(new THREE.Scene());
    wildlife.spawn([{ id, x: 4, z: 6, scale: 1 }], () => 0);
    const before = wildlife.debugSnapshot();
    expect(before).toHaveLength(1);
    expect(before[0].rigged).toBe(false);
    wildlife.update(1 / 60);
    wildlife.dispose();
  });

  it.each(FLYING_BIRDS)(
    'flies the rigged $id above the terrain, alternating soar and flap',
    async ({ id, glb: data, minHeight }) => {
      await loadModelAssetFromData(id, data());
      const wildlife = new Wildlife(new THREE.Scene());
      wildlife.spawn([{ id, x: 4, z: 6, scale: 1 }], () => 0);
      const states = new Set<string>();
      let highest = -Infinity;
      for (let i = 0; i < 900; i++) {
        wildlife.update(1 / 60);
        const entry = wildlife.debugSnapshot()[0];
        if (entry.state) states.add(entry.state);
        highest = Math.max(highest, entry.y);
      }
      expect([...states].sort()).toEqual(['flap', 'idle']);
      expect(highest).toBeGreaterThan(minHeight);
      wildlife.dispose();
    },
  );

  it('loads the deer with idle, walk and eat clips on a grounded four-legged rig', async () => {
    const asset = await loadModelAssetFromData('deer', deerGlb);
    expect([...asset.clipNames.keys()].sort()).toEqual(['Eating', 'Idle', 'Walk']);
    expect(asset.definition.ground).toBe(true);
    let meshes = 0;
    let triangles = 0;
    const materials = new Set<THREE.Material>();
    asset.scene.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      meshes++;
      const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const material of list) materials.add(material);
      const geometry = mesh.geometry;
      triangles += (geometry.index ? geometry.index.count : geometry.getAttribute('position').count) / 3;
    });
    expect(meshes).toBe(1);
    expect(materials.size).toBe(1);
    expect(triangles).toBeLessThanOrEqual(5000);
    const skinned = asset.scene.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh | undefined;
    expect(skinned?.skeleton.bones.map((bone) => bone.name)).toEqual(
      expect.arrayContaining(['Head', 'Neck1', 'Neck2', 'FrontUpperLegL', 'BackUpperLegR', 'Tail']),
    );
    const rig = acquireRig('deer')!;
    const bounds = new THREE.Box3().setFromObject(rig.root);
    expect(Math.abs(bounds.min.y - (asset.definition.groundClearance ?? 0))).toBeLessThan(0.01);
    rig.dispose();
  });

  it.each([
    ['deer', [0, 1.02, 0.34], 'x'],
    ['riparian_bird', [0, 0.03, 0.13], 'y'],
  ] as const)('animates the kit-authored Caral head of the %s', (species, pivot, axis) => {
    const geometry = new THREE.BoxGeometry(0.1, 0.1, 0.1);
    const scene = new THREE.Scene();
    const wildlife = new Wildlife(scene);
    wildlife.spawn([{ id: species, x: 4, z: 6, scale: 1 }], () => 0);
    // The kit arrives after spawn (async load); the head must be added to the existing animal.
    wildlife.attachKit(species, { body: geometry, head: geometry, leg: geometry, wing: geometry });
    wildlife.spawn([{ id: species, x: 8, z: 6, scale: 1 }], () => 0);
    const heads = scene.children
      .filter((group) => group.name === `fauna_${species}`)
      .map((group) => group.getObjectByName('fauna_head'))
      .filter((head): head is THREE.Group => !!head);
    expect(heads).toHaveLength(2);
    expect(heads[0].position.toArray()).toEqual(pivot);

    const before = heads[0].rotation[axis];
    for (let i = 0; i < 120; i++) wildlife.update(1 / 60);
    expect(heads[0].rotation[axis]).not.toBe(before);

    wildlife.dispose();
    geometry.dispose();
  });

  it('keeps the procedural fallback when the fauna asset is unavailable', () => {
    const wildlife = new Wildlife(new THREE.Scene());
    wildlife.spawn([{ id: 'llama', x: 4, z: 6, scale: 1 }], () => 0);
    const before = wildlife.debugSnapshot();
    expect(before).toHaveLength(1);
    expect(before[0].rigged).toBe(false);
    wildlife.update(1 / 60);
    wildlife.dispose();
  });

  it('keeps a procedural flier moving through the grazing window, while ground animals pause', () => {
    // One graze cycle is 2π / 0.3 ≈ 21 s; sample 25 s in one-second windows.
    const stalledSeconds = (id: 'riparian_bird' | 'deer'): number => {
      const wildlife = new Wildlife(new THREE.Scene());
      wildlife.spawn([{ id, x: 4, z: 6, scale: 1 }], () => 0);
      let stalled = 0;
      for (let second = 0; second < 25; second++) {
        const before = wildlife.debugSnapshot()[0];
        for (let i = 0; i < 60; i++) wildlife.update(1 / 60);
        const after = wildlife.debugSnapshot()[0];
        if (Math.hypot(after.x - before.x, after.z - before.z) < 1e-6) stalled++;
      }
      wildlife.dispose();
      return stalled;
    };
    expect(stalledSeconds('riparian_bird')).toBe(0);
    expect(stalledSeconds('deer')).toBeGreaterThan(0);
  });

  it('keeps the procedural vicuña when its asset is unavailable', () => {
    const wildlife = new Wildlife(new THREE.Scene());
    wildlife.spawn([{ id: 'vicuna', x: 4, z: 6, scale: 1 }], () => 0);
    const before = wildlife.debugSnapshot();
    expect(before).toHaveLength(1);
    expect(before[0].rigged).toBe(false);
    wildlife.update(1 / 60);
    wildlife.dispose();
  });

  it('fills the documented fauna cap instead of stopping at half of it', () => {
    const wildlife = new Wildlife(new THREE.Scene());
    const spawns = Array.from({ length: 12 }, (_, i) => ({ id: 'llama' as const, x: i, z: i, scale: 1 }));
    wildlife.spawn(spawns, () => 0);
    expect(wildlife.debugSnapshot()).toHaveLength(12);
    wildlife.spawn(spawns, () => 0);
    expect(wildlife.debugSnapshot()).toHaveLength(16);
    wildlife.dispose();
  });

  it('dresses the caravan llama with a cargo pack on the Back bone', async () => {
    await loadModelAssetFromData('llama', glb);
    const rig = acquireRig('llama', 'caravan')!;
    const pack = rig.root.getObjectByName('attire_caravan_pack');
    expect(pack).toBeDefined();
    expect(pack?.parent?.name).toBe('Back');
    rig.dispose();
  });

  it('clones independent camelid skeletons and grounds the feet', async () => {
    const asset = await loadModelAssetFromData('llama', glb);
    const a = acquireRig('llama')!;
    const b = acquireRig('llama')!;
    expect(a.root.getObjectByName('Head')).not.toBe(b.root.getObjectByName('Head'));

    a.play('idle', 0);
    b.play('walk', 0);
    for (let i = 0; i < 30; i++) {
      a.update(1 / 60);
      b.update(1 / 60);
    }
    expect(a.root.getObjectByName('Head')!.quaternion.equals(b.root.getObjectByName('Head')!.quaternion)).toBe(false);

    const bounds = new THREE.Box3().setFromObject(a.root);
    expect(Math.abs(bounds.min.y - (asset.definition.groundClearance ?? 0))).toBeLessThan(0.01);
    expect(bounds.max.y - bounds.min.y).toBeGreaterThan(1);

    a.play('eat', 0.25);
    a.update(0.3);
    expect(a.currentState).toBe('eat');
    a.play('walk', 0.25);
    a.update(0.3);
    expect(a.currentState).toBe('walk');

    a.dispose();
    b.dispose();
  });
});
