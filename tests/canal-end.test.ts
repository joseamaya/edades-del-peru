import type * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildCanalGeometry } from '../src/rendering/canal';

const dry = () => false;

describe('canal end', () => {
  const path = [
    { x: 0, z: 0 },
    { x: 10, z: 0 },
    { x: 20, z: 0 },
  ];
  const build = (close: boolean, waterLevel = -5) =>
    buildCanalGeometry(path, 2, () => 0, waterLevel, dry, [], 'earth', close)!;
  const reach = (geometry: THREE.BufferGeometry) => {
    geometry.computeBoundingBox();
    return geometry.boundingBox!.max.x;
  };

  it('closes on dry ground with water and berm round the end', () => {
    const [open, closed] = [build(false), build(true)];
    expect(reach(closed.water)).toBeGreaterThan(reach(open.water) + 0.3);
    expect(reach(closed.banks)).toBeGreaterThan(reach(closed.water));
    const normals = closed.water.getAttribute('normal');
    for (let i = 0; i < normals.count; i++) expect(normals.getY(i)).toBeGreaterThan(0.9);
  });

  it('stays open where it reaches the river', () => {
    expect(reach(build(true, 1).water)).toBeCloseTo(reach(build(false, 1).water));
  });
});
