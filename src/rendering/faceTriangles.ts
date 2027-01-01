import * as THREE from 'three';

/**
 * Turn round the triangles wound against their own normals. Where a garment shell folds over itself a few of them
 * came out reversed: drawn from both sides, their light is inverted and they show as a pale or dark patch on the cloth.
 */
export function faceTriangles(geometry: THREE.BufferGeometry): number {
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const index = geometry.index;
  if (!position || !normal || !index) return 0;
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const facing = new THREE.Vector3();
  const lit = new THREE.Vector3();
  let turned = 0;
  for (let t = 0; t < index.count; t += 3) {
    const [i, j, k] = [index.getX(t), index.getX(t + 1), index.getX(t + 2)];
    a.fromBufferAttribute(position, i);
    b.fromBufferAttribute(position, j).sub(a);
    c.fromBufferAttribute(position, k).sub(a);
    facing.crossVectors(b, c);
    lit.set(0, 0, 0);
    for (const v of [i, j, k]) lit.add(a.fromBufferAttribute(normal, v));
    if (facing.dot(lit) < 0) {
      index.setX(t + 1, k);
      index.setX(t + 2, j);
      facing.negate();
      turned++;
    }
    // A corner lit from behind takes the light of its own face.
    facing.normalize();
    for (const v of [i, j, k]) {
      if (a.fromBufferAttribute(normal, v).dot(facing) >= -0.2) continue;
      normal.setXYZ(v, facing.x, facing.y, facing.z);
      normal.needsUpdate = true;
    }
  }
  if (turned) index.needsUpdate = true;
  return turned;
}
