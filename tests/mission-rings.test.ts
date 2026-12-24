import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { MissionRings } from '../src/rendering/MissionRings';

function rings(scene: THREE.Scene): THREE.Object3D[] {
  return scene.getObjectByName('mission-rings')?.children ?? [];
}

describe('mission goal rings', () => {
  it('draws one ring per goal, moves it and drops it when the goal ends', () => {
    const scene = new THREE.Scene();
    const ringsFx = new MissionRings(scene, () => 3, null);
    ringsFx.sync([{ id: 'a1_valle', x: 88, z: 110, radius: 12 }]);
    expect(rings(scene)).toHaveLength(1);
    const sphere = () => (rings(scene)[0] as THREE.Mesh).geometry.boundingSphere!;
    expect(sphere().center.x).toBeCloseTo(88, 1);
    expect(sphere().radius).toBeCloseTo(12, 0);

    ringsFx.sync([{ id: 'a1_valle', x: 90, z: 110, radius: 12 }]);
    expect(sphere().center.x).toBeCloseTo(90, 1);

    ringsFx.sync([]);
    expect(rings(scene)).toHaveLength(0);
    ringsFx.dispose();
  });

  it('keeps the quest marker over fog and pulses its material', () => {
    const scene = new THREE.Scene();
    const ringsFx = new MissionRings(scene, () => 2);
    ringsFx.sync([{ id: 'a1_valle', x: 10, z: 10, radius: 8 }]);
    expect(rings(scene), 'the marker guides the player without revealing terrain').toHaveLength(1);
    const material = (rings(scene)[0] as THREE.Mesh).material as THREE.MeshBasicMaterial;
    ringsFx.pulse(0);
    const atZero = material.opacity;
    ringsFx.pulse(0.7);
    expect(material.opacity).not.toBe(atZero);
    ringsFx.dispose();
  });

  it('draws a hold’s progress as a bright arc that grows with its timer', () => {
    const scene = new THREE.Scene();
    const ringsFx = new MissionRings(scene, () => 0);
    ringsFx.sync([{ id: 'a3_plaza', x: 0, z: 0, radius: 10, progress: 0.5 }]);
    expect(rings(scene)).toHaveLength(2);
    const [band, arc] = rings(scene) as THREE.Mesh[];
    const bandCount = band!.geometry.getAttribute('position').count;
    const arcCount = arc!.geometry.getAttribute('position').count;
    // Half the circle keeps about half of the band's segments.
    expect(arcCount).toBeLessThan(bandCount);
    expect(arcCount).toBeGreaterThan(bandCount * 0.4);

    // No progress to report: the arc goes away instead of staying empty.
    ringsFx.sync([{ id: 'a3_plaza', x: 0, z: 0, radius: 10 }]);
    expect(rings(scene)).toHaveLength(1);
    ringsFx.dispose();
  });

  it('marks the centre of a zone too wide to see its edge from the middle', () => {
    const scene = new THREE.Scene();
    const ringsFx = new MissionRings(scene, () => 0);
    const nearest = () => {
      const at = (rings(scene)[0] as THREE.Mesh).geometry.getAttribute('position');
      return Math.min(...Array.from({ length: at.count }, (_, i) => Math.hypot(at.getX(i), at.getZ(i))));
    };
    ringsFx.sync([{ id: 'a2_acopio', x: 0, z: 0, radius: 46 }]);
    expect(nearest()).toBeLessThan(5);
    ringsFx.sync([{ id: 'a2_acopio', x: 0, z: 0, radius: 12 }]);
    expect(nearest()).toBeGreaterThan(10);
    ringsFx.dispose();
  });

  it('drapes a wide ring over rolling ground instead of floating a flat disc', () => {
    // Junín: a 40 m hold zone on rolling ground showed as a loose golden arc.
    const ground = (x: number, z: number) => Math.sin(x * 0.2) * 4 + z * 0.15;
    const scene = new THREE.Scene();
    const ringsFx = new MissionRings(scene, ground);
    ringsFx.sync([{ id: 'obj_junin', x: 50, z: 40, radius: 40 }]);
    const position = (rings(scene)[0] as THREE.Mesh).geometry.getAttribute('position');
    for (let i = 0; i < position.count; i++) {
      const lift = position.getY(i) - ground(position.getX(i), position.getZ(i));
      expect(lift).toBeGreaterThan(0);
      expect(lift).toBeLessThan(0.5);
    }
    ringsFx.dispose();
  });
});
