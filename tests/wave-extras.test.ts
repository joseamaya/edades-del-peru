import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  EXTRAS_MAX,
  EXTRAS_PER_MAN,
  castFigure,
  extrasFor,
  extrasSlots,
  standForCast,
} from '../src/rendering/WaveExtras';

describe('wave extras', () => {
  it('shows a share of the men, falls with their losses and melts away when the wave breaks', () => {
    const body = { ids: [], start: 20, routedFor: null };
    expect(extrasFor(body, 20)).toBe(Math.round(20 * EXTRAS_PER_MAN));
    expect(extrasFor(body, 10)).toBe(Math.round((20 * EXTRAS_PER_MAN) / 2));
    expect(extrasFor(body, 0)).toBe(0);
    expect(extrasFor({ ...body, routedFor: 3 }, 10)).toBe(0);
    expect(extrasFor({ ...body, start: 200 }, 200)).toBe(EXTRAS_MAX);
  });

  it('stands the extras in ranks behind the rearmost man, as wide as the front', () => {
    const fwd = { x: 0, z: 1 };
    const slots = extrasSlots(20, { x: 0, z: 0 }, fwd, 3, 12, () => true);
    expect(slots).toHaveLength(20);
    // Facing +z: every extra stands behind the wave's rear (z < -3).
    for (const s of slots) expect(s.z).toBeLessThan(-3);
    // A block, not a file: several ranks, each about as wide as the front.
    const xs = slots.map((s) => s.x);
    expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(16);
    expect(new Set(slots.map((s) => Math.round(s.z / 1.6))).size).toBeGreaterThan(1);
  });

  it('keeps each extra in his place from one frame to the next', () => {
    const a = extrasSlots(12, { x: 5, z: 5 }, { x: 1, z: 0 }, 2, 8, () => true);
    const b = extrasSlots(12, { x: 5, z: 5 }, { x: 1, z: 0 }, 2, 8, () => true);
    expect(b).toEqual(a);
  });

  it('skips ground no one can stand on and thins the crowd rather than stacking it', () => {
    const dry = (x: number) => x < 2;
    const slots = extrasSlots(20, { x: 0, z: 0 }, { x: 0, z: 1 }, 1, 12, dry);
    for (const s of slots) expect(s.x).toBeLessThan(2);
    expect(slots.length).toBeLessThanOrEqual(20);
  });

  it('casts a figure in the model frame, coloured by its materials', () => {
    const group = new THREE.Group();
    group.position.set(40, 2, -30);
    group.rotation.y = 1;
    const coat = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 1, 0.3).translate(0, 1, 0),
      new THREE.MeshStandardMaterial({ color: 0x2a4a8a }),
    );
    const hidden = new THREE.Mesh(new THREE.BoxGeometry(5, 5, 5), new THREE.MeshStandardMaterial());
    hidden.visible = false;
    const marker = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial());
    group.add(coat, hidden, marker);
    const figure = castFigure(group)!;
    expect(figure).not.toBeNull();
    figure.computeBoundingBox();
    const box = figure.boundingBox!;
    // In the model's own frame, not the world: the coat alone, the hidden part and the flat marker left out.
    expect(box.min.y).toBeCloseTo(0.5, 3);
    expect(box.max.y).toBeCloseTo(1.5, 3);
    expect(Math.max(Math.abs(box.min.x), Math.abs(box.max.x))).toBeCloseTo(0.25, 3);
    const color = figure.getAttribute('color');
    const coatTone = new THREE.Color(0x2a4a8a);
    expect(color.getX(0)).toBeCloseTo(coatTone.r, 4);
    expect(color.getZ(0)).toBeCloseTo(coatTone.b, 4);
  });

  it('stands the man at rest before casting him, so the extras are not frozen mid-stride', () => {
    const calls: string[] = [];
    standForCast({
      play: (state: string, fade?: number) => calls.push(`play:${state}:${fade}`),
      update: (dt: number) => calls.push(`update:${dt}`),
    });
    expect(calls).toEqual(['play:idle:0', 'update:0']);
    // A man without a rig is cast as he stands.
    expect(() => standForCast(null)).not.toThrow();
    expect(() => standForCast({})).not.toThrow();
  });
});
