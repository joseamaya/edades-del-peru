import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { updateDrawnMatrices } from '../src/rendering/drawnMatrices';

const scene = () => {
  const root = new THREE.Scene();
  const figure = new THREE.Group();
  const bone = new THREE.Bone();
  figure.add(bone);
  root.add(figure);
  bone.position.set(0, 1, 0);
  return { root, figure, bone };
};
const at = (o: THREE.Object3D) => new THREE.Vector3().setFromMatrixPosition(o.matrixWorld).toArray();

describe('matrices of a frame about to be drawn', () => {
  it('places what is seen as three does', () => {
    const { root, figure, bone } = scene();
    figure.position.set(5, 0, 2);
    updateDrawnMatrices(root);
    expect(at(bone)).toEqual([5, 1, 2]);
  });

  it('leaves a hidden figure alone and places it whole when it shows again', () => {
    const { root, figure, bone } = scene();
    updateDrawnMatrices(root);
    figure.visible = false;
    figure.position.set(9, 0, 0);
    updateDrawnMatrices(root);
    expect(at(bone)).toEqual([0, 1, 0]);
    figure.visible = true;
    updateDrawnMatrices(root);
    expect(at(bone)).toEqual([9, 1, 0]);
  });

  it('places a hidden object without matrixAutoUpdate when its parent moved meanwhile', () => {
    const { root, figure, bone } = scene();
    bone.updateMatrix();
    bone.matrixAutoUpdate = false;
    updateDrawnMatrices(root);
    bone.visible = false;
    figure.position.set(3, 0, 0);
    updateDrawnMatrices(root);
    bone.visible = true;
    updateDrawnMatrices(root);
    expect(at(bone)).toEqual([3, 1, 0]);
  });

  it('keeps the update of a skinned mesh, which carries its bind matrix', () => {
    const { root } = scene();
    const skin = new THREE.SkinnedMesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial());
    skin.position.set(4, 0, 0);
    root.add(skin);
    updateDrawnMatrices(root);
    expect(skin.bindMatrixInverse.elements[12]).toBe(-4);
  });
});
