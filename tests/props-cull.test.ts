import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Props } from '../src/rendering/Props';
import type { KitModel } from '../src/rendering/vegetationKit';

const part = () => ({ geometry: new THREE.BoxGeometry(), material: new THREE.MeshBasicMaterial() });
const kit = (id: string) => ({ id, lods: [[part()], [part()]] }) as unknown as KitModel;

function field() {
  const scene = new THREE.Scene();
  const props = new Props(scene);
  props.place(
    [
      { id: 'shrub', x: 0, z: 0, rotY: 0, scale: 1 },
      { id: 'shrub', x: 200, z: 0, rotY: 0, scale: 1 },
      { id: 'rock', x: 200, z: 0, rotY: 0, scale: 1 },
    ],
    () => 0,
  );
  props.attachKit('shrub', kit('chilca'));
  props.attachKit('rock', kit('rock'));
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  const look = (x: number) => {
    camera.position.set(x, 20, 20);
    camera.lookAt(x, 0, 0);
    props.cull(camera);
  };
  const drawn = (id: string) => scene.getObjectByName(`props_kit_${id}`) as THREE.InstancedMesh;
  const xOf = (mesh: THREE.InstancedMesh) => {
    const m = new THREE.Matrix4();
    mesh.getMatrixAt(0, m);
    return new THREE.Vector3().setFromMatrixPosition(m).x;
  };
  return { props, look, drawn, xOf };
}

describe('props drawn only in view', () => {
  it('draws the shrub in front of the camera, and the other one when the camera moves there', () => {
    const { look, drawn, xOf } = field();
    look(0);
    expect(drawn('shrub').count).toBe(1);
    expect(xOf(drawn('shrub'))).toBe(0);
    look(200);
    expect(drawn('shrub').count).toBe(1);
    expect(xOf(drawn('shrub'))).toBe(200);
  });

  it('keeps every rock, whose shadow may reach the view from outside it', () => {
    const { look, drawn } = field();
    look(0);
    expect(drawn('rock').castShadow).toBe(true);
    expect(drawn('rock').count).toBe(1);
  });

  it('leaves out what the fog hides and brings it back once explored', () => {
    const { props, look, drawn } = field();
    look(0);
    props.updateFog(() => false);
    look(0);
    expect(drawn('shrub').count).toBe(0);
    props.updateFog(() => true);
    look(0);
    expect(drawn('shrub').count).toBe(1);
  });
});
