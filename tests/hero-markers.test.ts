import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { Unit } from '../src/entities/Unit';
import { HeroMarkers } from '../src/rendering/HeroMarkers';
import { uprightStaff } from '../src/rendering/UnitView';

function hero(tag: string): Unit {
  return { dead: false, owner: 0, tag, pos: { x: 10, y: 2, z: 20 } } as unknown as Unit;
}

describe('hero field markers', () => {
  it('marks each hero with a ring on the ground and nothing standing in the air beside them', () => {
    const markers = new HeroMarkers(new THREE.Scene());
    markers.sync([hero('manco_capac'), hero('mama_huaco')]);
    const meshes = markers.group.children as THREE.InstancedMesh[];
    expect(meshes).toHaveLength(1);
    expect(meshes[0].count).toBe(2);
    const matrix = new THREE.Matrix4();
    meshes[0].getMatrixAt(0, matrix);
    meshes[0].geometry.computeBoundingBox();
    const box = meshes[0].geometry.boundingBox!.clone().applyMatrix4(matrix);
    expect(box.min.y).toBeGreaterThanOrEqual(2);
    expect(box.max.y).toBeLessThan(2.1);
    markers.dispose();
  });

  it('owns its geometries, so two live matches never share or dispose each other', () => {
    const scene = new THREE.Scene();
    const first = new HeroMarkers(scene);
    const second = new HeroMarkers(scene);
    const geometries = (markers: HeroMarkers): string[] =>
      markers.group.children
        .filter((child): child is THREE.InstancedMesh => (child as THREE.InstancedMesh).isInstancedMesh)
        .map((mesh) => mesh.geometry.uuid);
    const shared = new Set(geometries(first));
    expect(geometries(second).some((uuid) => shared.has(uuid))).toBe(false);
    first.sync([hero('manco_capac')]);
    first.dispose();
    second.sync([hero('manco_capac')]);
    expect(second.group.visible).toBe(true);
    second.dispose();
  });
});

describe('hero staff', () => {
  it('stays plumb while the arm swings, and follows the hand in a blow', () => {
    const root = new THREE.Group();
    const arm = new THREE.Group();
    const hand = new THREE.Group();
    const staff = new THREE.Group();
    root.add(arm);
    arm.add(hand);
    hand.add(staff);
    const aim = uprightStaff(root, staff)!;
    const up = (): THREE.Vector3 => {
      root.updateMatrixWorld(true);
      return new THREE.Vector3(0, 1, 0).transformDirection(staff.matrixWorld);
    };
    for (const swing of [-0.8, 0, 0.9]) {
      arm.rotation.x = swing;
      hand.rotation.z = swing / 2;
      aim('walk');
      expect(up().y).toBeCloseTo(1, 5);
    }
    aim('attack');
    expect(up().y).toBeLessThan(0.9);
  });
});
