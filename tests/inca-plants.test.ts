import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { TAMBOTOCO_FIELDS, TAMBOTOCO_VILLAGES } from '../src/model/defs/tambotocoLayout';
import { aguaymantoGeometry, cactusGeometry } from '../src/model/highlandPlants';
import { terracedField, type Parts } from '../src/rendering/aylluKit';

const overrides = (id: string) => MISSIONS.find((m) => m.id === id)!.mapOverrides!;

function box(geometry: THREE.BufferGeometry): THREE.Vector3 {
  geometry.computeBoundingBox();
  return geometry.boundingBox!.getSize(new THREE.Vector3());
}

describe('plants of the Inca missions', () => {
  it('gives the highlands their own fruit and cactus, and the coast its own', () => {
    for (const id of ['m_tambotoco', 'm5_yahuar_pampa', 'm6b_guerra_civil'])
      expect([overrides(id).berryShrub, overrides(id).cactus], id).toEqual(['aguaymanto', 'cusco']);
    expect([overrides('m6_chimu_inca').berryShrub, overrides('m6_chimu_inca').cactus]).toEqual(['pacae', 'giganton']);
  });

  it('sows maize in Huanaypata, and mostly potato and quinoa in the hamlets', () => {
    for (const f of TAMBOTOCO_FIELDS) expect(new Set(f.crops)).toEqual(new Set(['maize']));
    for (const { field } of TAMBOTOCO_VILLAGES) {
      expect(new Set(field.crops)).toEqual(new Set(['potato', 'quinoa', 'maize']));
      expect(field.crops.filter((c) => c === 'maize')).toHaveLength(1);
    }
  });

  it('draws a plot plant by plant, inside its edges and on the slope', () => {
    const ground = (x: number, z: number): number => x * 0.05 + z * 0.08;
    const f = TAMBOTOCO_FIELDS[1]!;
    const parts: Parts = [];
    terracedField(parts, f, ground);
    const plants = parts.filter((g) => g.userData.surface === 'cropsWet');
    expect(plants.length).toBeGreaterThan(200);
    for (const g of plants) {
      g.computeBoundingBox();
      const c = g.boundingBox!.getCenter(new THREE.Vector3());
      expect(Math.abs(c.x - f.x)).toBeLessThan(f.w / 2 + 0.3);
      expect(Math.abs(c.z - f.z)).toBeLessThan(f.d / 2 + 0.3);
      expect(g.boundingBox!.min.y - ground(c.x, c.z)).toBeGreaterThan(-0.2);
    }
  });

  it('keeps the wild plants low enough to see troops, and light to draw', () => {
    const triangles = (g: THREE.BufferGeometry): number => (g.index ?? g.getAttribute('position')).count / 3;
    for (const [name, g, tall, most] of [
      ['aguaymanto', aguaymantoGeometry(), 1.6, 800],
      ['cusco', cactusGeometry('cusco'), 3.2, 600],
      ['giganton', cactusGeometry('giganton'), 3.2, 400],
    ] as const) {
      expect(box(g).y, name).toBeLessThan(tall);
      expect(box(g).y, name).toBeGreaterThan(0.8);
      expect(triangles(g), name).toBeLessThan(most);
    }
  });
});
