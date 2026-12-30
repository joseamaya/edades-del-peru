import * as THREE from 'three';

const plainWalk = THREE.Object3D.prototype.updateMatrixWorld;

/**
 * `Object3D.updateMatrixWorld` for a frame about to be drawn: what is hidden is left as it was. Figures under the fog
 * or out of view hide their model, and their bones were most of the nodes walked every frame. What comes back into
 * sight is walked in full on that same frame. A kind of object with its own update (a skinned mesh, a light's camera)
 * keeps it.
 */
export function updateDrawnMatrices(object: THREE.Object3D, force = false): void {
  if (!object.visible) {
    object.matrixWorldNeedsUpdate = true;
    return;
  }
  if (object.updateMatrixWorld !== plainWalk) {
    object.updateMatrixWorld(force);
    return;
  }
  if (object.matrixAutoUpdate) object.updateMatrix();
  if (object.matrixWorldNeedsUpdate || force) {
    if (object.matrixWorldAutoUpdate) {
      if (object.parent) object.matrixWorld.multiplyMatrices(object.parent.matrixWorld, object.matrix);
      else object.matrixWorld.copy(object.matrix);
    }
    object.matrixWorldNeedsUpdate = false;
    force = true;
  }
  for (const child of object.children) updateDrawnMatrices(child, force);
}
