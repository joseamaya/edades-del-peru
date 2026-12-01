import { afterEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { clearModelAssets, loadModelAssetFromData } from '../src/rendering/ModelAssets';
import { HuntHerd } from '../src/rendering/HuntHerd';
import { ResourceNode } from '../src/entities/ResourceNode';
import { clearResourceCaches } from '../src/rendering/ResourceNodeView';
import { attachResource } from '../src/rendering/RenderSync';
import { clearFaunaTemplates, faunaTemplate } from '../src/rendering/faunaModels';
import { huntSpeciesFor } from '../src/model/defs/wildlife';

afterEach(() => {
  clearFaunaTemplates();
  clearResourceCaches();
  clearModelAssets();
});

describe('hunt herd presentation', () => {
  it('uses the vicuña in the highlands and the deer on the coast/jungle', () => {
    expect(huntSpeciesFor('andes')).toBe('vicuna');
    expect(huntSpeciesFor('altiplano')).toBe('vicuna');
    expect(huntSpeciesFor('coast')).toBe('deer');
    expect(huntSpeciesFor('jungle')).toBe('deer');
  });

  it('forwards the map type species to the hunt herd', () => {
    const scene = new THREE.Scene();
    const coast = new ResourceNode('hunt', 10, 10, 150);
    attachResource(scene, coast, 'coast');
    const coastBodies = coast.nodeView!.view.getObjectByName('hunt_bodies') as THREE.InstancedMesh;
    expect(coastBodies.geometry).toBe(faunaTemplate('deer').body);

    const andes = new ResourceNode('hunt', 20, 20, 150);
    attachResource(scene, andes, 'andes');
    const andesBodies = andes.nodeView!.view.getObjectByName('hunt_bodies') as THREE.InstancedMesh;
    expect(andesBodies.geometry).toBe(faunaTemplate('vicuna').body);

    coast.remove();
    andes.remove();
  });

  it('starts as a walking herd and converts animals to carcasses as it is harvested', () => {
    const herd = new HuntHerd(7, 'vicuna');
    expect(herd.live).toBe(3);
    expect(herd.carcassCount).toBe(0);

    herd.setRemaining(0.7);
    expect(herd.live).toBe(3);
    expect(herd.carcassCount).toBe(0);

    herd.setRemaining(0.5);
    expect(herd.live).toBe(2);
    expect(herd.carcassCount).toBe(1);

    herd.setRemaining(0.2);
    expect(herd.live).toBe(1);
    expect(herd.carcassCount).toBe(2);

    herd.setRemaining(0);
    expect(herd.live).toBe(0);
    expect(herd.carcassCount).toBe(3);
    herd.dispose();
  });

  it('walks the rigged deer when its asset is loaded', async () => {
    const file = fs.readFileSync(fileURLToPath(new URL('../src/assets/models/deer.glb', import.meta.url)));
    await loadModelAssetFromData('deer', file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
    const herd = new HuntHerd(7, 'deer');
    const rigs = herd.group.children.filter((child) => child.name.startsWith('hunt_animal_'));
    expect(rigs).toHaveLength(3);
    expect((herd.group.getObjectByName('hunt_bodies') as THREE.InstancedMesh).count).toBe(0);

    const before = rigs[0].position.clone();
    herd.update(1.5);
    expect(rigs[0].position.equals(before)).toBe(false);

    herd.setRemaining(0.5);
    expect(rigs.filter((rig) => rig.visible)).toHaveLength(2);
    expect(herd.carcassCount).toBe(1);

    const bodies = herd.group.getObjectByName('hunt_bodies') as THREE.InstancedMesh;
    herd.update(2, 200);
    expect(rigs.every((rig) => !rig.visible)).toBe(true);
    expect(bodies.count).toBe(2);
    herd.update(2.1, 5);
    expect(rigs.filter((rig) => rig.visible)).toHaveLength(2);
    expect(bodies.count).toBe(0);
    herd.dispose();
  });

  it('moves the herd over time instead of leaving it in a static pose', () => {
    const herd = new HuntHerd(3, 'vicuna');
    const before = herd.group.getObjectByName('hunt_bodies') as THREE.InstancedMesh;
    const first = before.instanceMatrix.array.slice(12, 15);
    herd.update(1.5);
    const after = before.instanceMatrix.array.slice(12, 15);
    expect(Array.from(after)).not.toEqual(Array.from(first));
    herd.dispose();
  });
});

it('reconstructs a partially harvested herd from a saved node', () => {
  const scene = new THREE.Scene();
  const node = new ResourceNode('hunt', 10, 10, 150);
  attachResource(scene, node, 'coast');
  node.subtract(75);
  const saved = node.toSave();
  expect(saved.maxAmount).toBe(150);

  const loaded = new ResourceNode('hunt', saved.x, saved.z, saved.amount);
  attachResource(scene, loaded, 'coast');
  loaded.applySave(saved);
  expect((loaded.nodeView!.view.getObjectByName('hunt_bodies') as THREE.InstancedMesh).count).toBe(2);
  expect((loaded.nodeView!.view.getObjectByName('hunt_carcasses') as THREE.InstancedMesh).count).toBe(1);
  node.remove();
  loaded.remove();
});
