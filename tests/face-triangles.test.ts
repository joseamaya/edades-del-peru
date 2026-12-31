import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { faceTriangles } from '../src/rendering/faceTriangles';

describe('garment triangles', () => {
  it('turns round the triangle wound against its normals and leaves the rest', () => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    geometry.setIndex([0, 1, 2, 0, 3, 2]);
    expect(faceTriangles(geometry)).toBe(1);
    expect([...geometry.index!.array]).toEqual([0, 1, 2, 0, 2, 3]);
    expect(faceTriangles(geometry)).toBe(0);
  });
});
