import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { MissionMarker } from '../src/campaign/types';
import { CAMP_TENT, CHIEFS_TENT } from '../src/model/campTent';
import { fieldCamp } from '../src/model/defs/fieldCamp';
import { MissionMarkers } from '../src/rendering/MissionMarkers';

const MARKERS: MissionMarker[] = [
  { kind: 'staff', from: 'throw', thrownFrom: { x: 0, z: 0 }, pos: { x: 40, z: 0 }, sinks: true },
  { kind: 'landmarks', from: 'plant', until: 'truce', at: [{ x: 5, z: 5 }] },
  { kind: 'rainbow', from: 'climb', pos: { x: 0, z: 0 } },
];

function setup(states: Record<string, string>) {
  const markers = new MissionMarkers(new THREE.Scene(), MARKERS, () => 3);
  const [staff, landmarks, rainbow] = markers.group.children as THREE.Group[];
  return { step: (dt: number) => markers.update(dt, (id) => states[id]), staff: staff!, landmarks, rainbow, markers };
}

describe('mission markers', () => {
  it('rows the lighters only while the work they serve is open, loaded one way', () => {
    const states: Record<string, string> = { coal: 'activo' };
    const [a, b] = [
      { x: 0, z: 0 },
      { x: 20, z: 0 },
    ];
    const def: MissionMarker = { kind: 'lighters', a, b, cargo: 'coal', seconds: 10, works: ['coal'] };
    const markers = new MissionMarkers(new THREE.Scene(), [def], () => 0, undefined, 2);
    const [boat] = markers.group.children[0]!.children;
    const row = (dt: number) => markers.update(dt, (id) => states[id]);
    row(0);
    expect(boat!.position.x).toBeCloseTo(0, 1);
    row(4.9);
    expect(boat!.position.x).toBeGreaterThan(18);
    expect(boat!.children[1]!.visible).toBe(true);
    row(2);
    expect(boat!.children[1]!.visible).toBe(false);
    const x = boat!.position.x;
    states.coal = 'completed';
    row(1);
    expect(boat!.position.x).toBe(x);
    markers.dispose();
  });

  it('gives each ship her own lines, afloat at the water level', () => {
    for (const ship of ['corvette', 'huascar', 'monitor', undefined] as const) {
      const def: MissionMarker = {
        kind: 'steamer',
        path: [
          { x: 0, z: 0 },
          { x: 0, z: 40 },
        ],
        seconds: 4,
        ship,
      };
      const markers = new MissionMarkers(new THREE.Scene(), [def], () => 0, undefined, 2);
      markers.update(0, () => undefined);
      const box = new THREE.Box3().setFromObject(markers.group.children[0]!.children[0]!);
      expect(box.min.y, ship).toBeLessThan(2);
      expect(box.max.y, ship).toBeGreaterThan(3);
      expect(box.max.z - box.min.z, ship).toBeGreaterThan(20);
      markers.dispose();
    }
  });

  it('pitches the ridge tents of the camp where the mission asks for cloth, and the plain shelters elsewhere', () => {
    const at = [{ x: 10, z: 10 }];
    const build = (cloth?: boolean) =>
      new MissionMarkers(new THREE.Scene(), [{ kind: 'camp', at, cloth }], () => 3).group.children[0] as THREE.Group;
    const box = (group: THREE.Group) => new THREE.Box3().setFromObject(group.children[0]!);
    const tents = build(true);
    // Cloth, doors, wood and embers; the plain shelters have no door.
    expect(tents.children).toHaveLength(4);
    expect(build().children).toHaveLength(3);
    const { min, max } = box(tents);
    expect(min.y).toBeGreaterThanOrEqual(2.99);
    expect(max.y).toBeCloseTo(3 + CAMP_TENT.ridge, 1);
    expect(max.z - min.z).toBeGreaterThan(CAMP_TENT.half.d * 2 - 0.01);
  });

  it('lets a spring run as one sheet that follows the slope and flows while the match runs', () => {
    const slope = (_: number, z: number) => 20 - z * 0.4;
    const markers = new MissionMarkers(new THREE.Scene(), [{ kind: 'spring', pos: { x: 10, z: 10 } }], slope);
    const water = markers.group.getObjectByName('spring_water') as THREE.Mesh<
      THREE.BufferGeometry,
      THREE.MeshStandardMaterial
    >;
    const at = water.geometry.getAttribute('position');
    const normal = water.geometry.getAttribute('normal');
    let far = 0;
    for (let i = 0; i < at.count; i++) {
      // Never under the ground, and never standing over it beyond the lip of the pool.
      const over = at.getY(i) - slope(at.getX(i), at.getZ(i));
      const reach = at.getZ(i) - 10;
      if (reach > 2.2) expect(over).toBeLessThan(0.1);
      if (reach > 2.2) expect(over).toBeGreaterThan(0);
      expect(normal.getY(i)).toBeGreaterThan(0.5);
      far = Math.max(far, reach);
    }
    expect(far).toBeGreaterThan(8);
    const before = water.material.map!.offset.y;
    markers.update(0.5, () => undefined);
    expect(water.material.map!.offset.y).not.toBe(before);
    markers.dispose();
  });

  it('pitches an army in the field round its hearths, the leader in a larger tent and lances taller than the tents', () => {
    const camp = fieldCamp({ x: 50, z: 50 }, [{ dx: 12, dz: 0, tents: 3, side: Math.PI / 2 }], {
      x: 50,
      z: 50,
      yaw: 0,
    });
    const group = new MissionMarkers(new THREE.Scene(), [{ kind: 'field_camp', camp }], () => 3).group
      .children[0] as THREE.Group;
    expect(group.children).toHaveLength(4);
    const [cloth, , wood] = group.children.map((mesh) => new THREE.Box3().setFromObject(mesh));
    expect(cloth!.max.y).toBeCloseTo(3 + CHIEFS_TENT.ridge, 1);
    expect(wood!.max.y).toBeGreaterThan(3 + CAMP_TENT.ridge + 0.5);
    // Every door looks at its hearth.
    for (const tent of camp.tents) {
      const [dx, dz] = [camp.hearths[0]!.x - tent.x, camp.hearths[0]!.z - tent.z];
      expect((dx * Math.sin(tent.yaw) + dz * Math.cos(tent.yaw)) / Math.hypot(dx, dz)).toBeGreaterThan(0.95);
    }
  });

  it('stands the war scenery on its goals, and carries the flag with its bearer', () => {
    const spot = { x: 10, z: 10 };
    const defs: MissionMarker[] = [
      { kind: 'warships', at: [{ ...spot, yaw: 0 }] },
      { kind: 'rails', path: [spot, { x: 10, z: 40 }] },
      { kind: 'olives', at: [spot], until: 'cut' },
      { kind: 'felled', at: [spot], from: 'cut' },
      { kind: 'crates', at: [spot] },
      { kind: 'brook', path: [spot, { x: 10, z: 40 }], width: 2 },
      { kind: 'sown', plots: [{ ...spot, w: 10, d: 8, yaw: 0.1 }] },
      { kind: 'flag', nation: 'chile', at: spot, from: 'cut' },
      { kind: 'flag', nation: 'peru', at: spot, tag: 'bearer' },
    ];
    const states: Record<string, string> = {};
    const fogged: THREE.Object3D[] = [];
    const markers = new MissionMarkers(
      new THREE.Scene(),
      defs,
      () => 3,
      (o) => void fogged.push(o),
      2,
    );
    const groups = markers.group.children.slice(0, defs.length);
    const shown = () => groups.map((g) => g.visible);
    const hands: { x: number; y: number; z: number }[] = [];
    const step = (pouches: { x: number; z: number }[] = []) =>
      markers.update(0.1, (id) => states[id], { bearer: () => hands[0], pouches });
    step();
    expect(shown()).toEqual([true, true, true, false, true, true, true, false, false]);
    expect(fogged, 'the squadron is seen over the fog').not.toContain(groups[0]);
    states.cut = 'completed';
    hands.push({ x: 70, y: 3, z: 80 });
    step([spot, { x: 20, z: 5 }]);
    expect(shown()).toEqual([true, true, false, true, true, true, true, true, true]);
    expect(groups[8]!.position.x).toBeCloseTo(70, 0);
    const pouches = markers.group.getObjectByName('mission-pouches')!.children as THREE.InstancedMesh[];
    expect(pouches[0]!.count).toBe(2);
    step([spot]);
    expect(pouches[0]!.count).toBe(1);
    markers.dispose();
  });

  it('rows the boats to the beach before our eyes, and finds them there after a load', () => {
    const def: MissionMarker = {
      kind: 'boats',
      from: 'night',
      at: [
        { x: 0, z: 0 },
        { x: 5, z: 0 },
      ],
      to: { x: 0, z: 40 },
      seconds: 10,
    };
    const states: Record<string, string> = { night: 'activo' };
    const fleet = () => new MissionMarkers(new THREE.Scene(), [def], () => 0, undefined, 2);
    const markers = fleet();
    const step = (m: MissionMarkers, dt: number) => m.update(dt, (id) => states[id]);
    step(markers, 0.1);
    states.night = 'completed';
    step(markers, 5);
    const boat = markers.group.children[0]!.children[0]!;
    expect(boat.position.z).toBeCloseTo(20, 0);
    expect(boat.position.y, 'afloat').toBeGreaterThan(1.8);
    step(markers, 6);
    expect(boat.position.z).toBeCloseTo(40, 3);
    expect(boat.children[1]!.visible, 'nobody left aboard once ashore').toBe(false);
    const loaded = fleet();
    step(loaded, 0.1);
    expect(loaded.group.children[0]!.children[0]!.position.z).toBeCloseTo(40, 3);
  });

  it('flies the staff from the hand to the ground when its objective completes', () => {
    const states: Record<string, string> = { throw: 'activo' };
    const { step, staff, markers } = setup(states);
    step(0.1);
    expect(staff.visible).toBe(false);
    states.throw = 'completed';
    step(1.3);
    expect(staff.visible).toBe(true);
    expect(staff.position.x).toBeGreaterThan(5);
    expect(staff.position.x).toBeLessThan(35);
    expect(staff.position.y).toBeGreaterThan(10);
    step(5);
    expect(staff.position.x).toBe(40);
    expect(staff.position.y, 'good soil swallows part of it').toBeLessThan(3);
    markers.dispose();
  });

  it('finds the staff already standing in a loaded match', () => {
    const { step, staff } = setup({ throw: 'completed' });
    step(0.016);
    expect(staff.position.x).toBe(40);
  });

  it('plants the landmarks and pulls them out with the truce', () => {
    const states: Record<string, string> = { plant: 'completed' };
    const { step, landmarks, rainbow } = setup(states);
    step(0.1);
    expect(landmarks!.visible).toBe(true);
    expect(rainbow!.visible).toBe(false);
    states.truce = 'completed';
    step(0.1);
    expect(landmarks!.visible).toBe(false);
  });
});
