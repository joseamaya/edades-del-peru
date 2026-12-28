import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  OccluderGrid,
  SILHOUETTE_RENDER_ORDER,
  UNIT_RENDER_ORDER,
  UnitSilhouette,
  mayBeOccluded,
  TERRAIN_RENDER_ORDER,
} from '../src/rendering/UnitSilhouettes';

const towardEye = { x: 0, z: 1 }; // the camera looks from +Z

describe('mayBeOccluded', () => {
  it('flags a crown between the unit and the eye', () => {
    expect(mayBeOccluded(0, 0, towardEye, [{ x: 0.5, z: 3, radius: 3.5 }])).toBe(true);
  });

  it('ignores a crown behind the unit', () => {
    expect(mayBeOccluded(0, 0, towardEye, [{ x: 0, z: -6, radius: 3.5 }])).toBe(false);
  });

  it('ignores a crown far to the side of the line of sight', () => {
    expect(mayBeOccluded(0, 0, towardEye, [{ x: 9, z: 2, radius: 3.5 }])).toBe(false);
  });

  it('ignores an occluder far away', () => {
    expect(mayBeOccluded(0, 0, towardEye, [{ x: 0, z: 30, radius: 3.5 }])).toBe(false);
  });
});

describe('draw order', () => {
  it('draws the ground after what stands on it and before the silhouettes a hill can cover', () => {
    const standing = new THREE.Mesh().renderOrder;
    expect(TERRAIN_RENDER_ORDER).toBeGreaterThan(standing);
    expect(TERRAIN_RENDER_ORDER).toBeLessThan(SILHOUETTE_RENDER_ORDER);
    expect(SILHOUETTE_RENDER_ORDER).toBeLessThan(UNIT_RENDER_ORDER);
  });
});

describe('OccluderGrid', () => {
  it('returns the occluders of the neighbouring cells only', () => {
    const grid = new OccluderGrid(8);
    grid.add({ x: 4, z: 4, radius: 3 });
    grid.add({ x: 100, z: 100, radius: 3 });
    const near = [...grid.near(6, 6, 4)];
    expect(near).toHaveLength(1);
    expect(near[0]!.x).toBe(4);
  });
});

describe('UnitSilhouette', () => {
  it('copies the casters as hidden x-ray children drawn before the unit', () => {
    const root = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
    body.castShadow = true;
    const trim = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
    root.add(body, trim);
    const s = new UnitSilhouette(root, new THREE.Color(0x3366ff));
    expect(s.meshCount).toBe(1);
    expect(body.renderOrder).toBe(UNIT_RENDER_ORDER);
    expect(trim.renderOrder).toBe(UNIT_RENDER_ORDER);
    const copy = body.children[0] as THREE.Mesh;
    expect(copy.renderOrder).toBe(SILHOUETTE_RENDER_ORDER);
    expect(copy.visible).toBe(false);
    expect((copy.material as THREE.MeshBasicMaterial).depthFunc).toBe(THREE.GreaterDepth);
    s.setShown(true);
    expect(copy.visible).toBe(true);
    s.dispose();
    expect(body.children).toHaveLength(0);
  });
});
