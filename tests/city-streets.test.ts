import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { peopleOut, pickErrand, type CityErrand } from '../src/campaign/CityStreets';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { createFowUniforms } from '../src/rendering/FowMaterial';
import { WornGround } from '../src/rendering/WornGround';
import { nearestOnPath } from '../src/util/math';
import { headlessMission } from './headless';

const STREETS = MISSIONS.find((m) => m.id === 'm1_caral')!.city!.streets!;
const errand = (kind: CityErrand['kind'], x: number): CityErrand => {
  const at = { x, z: 0 };
  return { kind, home: at, to: at, face: at };
};

describe('the people about the city', () => {
  it('grow with the families and thin out in the drought', () => {
    const city = { dry: false, indoors: false };
    expect(peopleOut(STREETS, { ...city, families: 0 })).toBe(0);
    expect(peopleOut(STREETS, { ...city, families: 4 })).toBe(1);
    expect(peopleOut(STREETS, { ...city, families: 20 })).toBe(6);
    expect(peopleOut(STREETS, { ...city, families: 60 })).toBe(STREETS.max);
    expect(peopleOut(STREETS, { ...city, families: 20, dry: true })).toBe(3);
    expect(peopleOut(STREETS, { ...city, families: 3, dry: true })).toBe(0);
    expect(peopleOut(STREETS, { ...city, families: 20, indoors: true })).toBe(0);
  });

  it('take turns between dwellings and see every errand of each', () => {
    const homes = [[errand('water', 1), errand('fire', 1)], [], [errand('workshop', 2), errand('fire', 2)]];
    const seen = Array.from({ length: 8 }, (_, i) => pickErrand(homes, i)!);
    expect(seen.slice(0, 4).map((e) => e.home.x)).toEqual([1, 2, 1, 2]);
    expect(new Set(seen.map((e) => `${e.home.x}${e.kind}`)).size).toBe(4);
    expect(pickErrand([[], []], 3)).toBeNull();
  });

  it('stay in while the city sleeps, and go for water only while the canal runs', () => {
    const game: any = headlessMission('m1_caral');
    const { city } = game.mission;
    expect(city.streets()).toBeNull();
    city.active = true;
    game.canalOpen = true;
    const home = game.spawnScriptedBuilding('house', 0, 146, 134);
    game.spawnScriptedBuilding('fire_altar', 0, 152, 142);
    city.update(1);
    const kinds = () =>
      new Set(
        city
          .streets()
          .all()
          .filter((e: CityErrand) => e.home.x === home.pos.x)
          .map((e: CityErrand) => e.kind),
      );
    expect(kinds()).toEqual(new Set(['water', 'fire']));
    game.environment.drought = 1;
    city.update(1);
    expect(kinds()).toEqual(new Set(['fire']));
    game.dispose?.();
  });

  it('go to the near bank of the river in Chavín, never to the drain', () => {
    const game: any = headlessMission('m2_chavin');
    const { city } = game.mission;
    city.active = true;
    game.canalOpen = true;
    const home = game.spawnScriptedBuilding('house', 0, 140, 90);
    city.update(1);
    const errands = () =>
      city
        .streets()
        .all()
        .filter((e: CityErrand) => e.home.x === home.pos.x);
    expect(errands()).toHaveLength(1);
    expect(errands()[0]).toMatchObject({ kind: 'water', to: { x: 140, z: 67 }, face: { x: 140, z: 64 } });
    game.dispose?.();
  });

  it('go to the acequia in Moche, and stay away from it while the gate is shut', () => {
    const game: any = headlessMission('m3_moche_recuay');
    const { city } = game.mission;
    city.active = true;
    game.canalOpen = true;
    const home = game.spawnScriptedBuilding('house', 0, 143, 160);
    game.spawnScriptedBuilding('smelter', 0, 172, 172);
    city.update(1);
    const kinds = () =>
      city
        .streets()
        .all()
        .filter((e: CityErrand) => e.home.x === home.pos.x)
        .map((e: CityErrand) => e.kind);
    expect(kinds()).toEqual(['water', 'workshop']);
    game.canalOpen = false;
    city.update(1);
    expect(kinds()).toEqual(['workshop']);
    game.dispose?.();
  });

  it('fetch water at Conchopata until the drought, and only go to the workshops in the capital', () => {
    const game: any = headlessMission('m4_wari');
    const { city } = game.mission;
    city.active = true;
    game.canalOpen = true;
    const capital = game.spawnScriptedBuilding('house', 0, 144, 182);
    game.spawnScriptedBuilding('sawmill', 0, 168, 186);
    city.update(1);
    const kinds = (at: (x: number) => boolean) => [
      ...new Set(
        city
          .streets()
          .all()
          .filter((e: CityErrand) => at(e.home.x))
          .map((e: CityErrand) => e.kind),
      ),
    ];
    expect(kinds((x) => x < 120)).toEqual(['water']);
    expect(kinds((x) => x === capital.pos.x)).toEqual(['workshop']);
    game.canalOpen = false;
    city.update(1);
    expect(kinds((x) => x < 120)).toEqual([]);
    game.dispose?.();
  });

  it('are asked for by the four cities before the Incas, each under its own name', () => {
    const drawn = MISSIONS.filter((m) => m.city?.streets);
    expect(drawn.map((m) => m.id)).toEqual(['m1_caral', 'm2_chavin', 'm3_moche_recuay', 'm4_wari']);
    expect(new Set(drawn.map((m) => m.city!.streets!.title)).size).toBe(4);
  });
});

describe('the worn ground', () => {
  it('shows only where somebody passed, more each time, and never beyond its patch', () => {
    const scene = new THREE.Scene();
    const ground = new WornGround(scene, { x: 50, z: 50, rx: 10, rz: 10 }, () => 0, createFowUniforms());
    expect(ground.mesh.visible).toBe(false);
    ground.tread(50, 50, 0.1);
    const once = ground.at(50, 50);
    for (let i = 0; i < 40; i++) ground.tread(50, 50, 0.1);
    expect(once).toBeGreaterThan(0);
    expect(ground.at(50, 50)).toBe(1);
    expect(ground.at(53, 50)).toBe(0);
    ground.tread(90, 50, 1);
    ground.tread(40, 40, 1);
    expect(ground.at(90, 50)).toBe(0);
    ground.update(1);
    expect(ground.mesh.visible).toBe(true);
    ground.dispose();
    expect(scene.children).toHaveLength(0);
  });

  it('leaves no path over the water of a canal', () => {
    const wet = (x: number) => Math.abs(x - 50) < 1.8;
    const patch = { x: 50, z: 50, rx: 10, rz: 10 };
    const ground = new WornGround(new THREE.Scene(), patch, () => 0, createFowUniforms(), undefined, wet);
    for (let x = 44; x <= 56; x += 0.35) ground.tread(x, 50, 1);
    for (const x of [48.5, 49, 50, 51, 51.5]) expect(ground.at(x, 50)).toBe(0);
    expect(ground.at(46, 50)).toBeGreaterThan(0.5);
    expect(ground.at(54, 50)).toBeGreaterThan(0.5);
    ground.dispose();
  });

  it('finds the nearest bank of a trace', () => {
    const path = [
      { x: 0, z: 0 },
      { x: 10, z: 0 },
      { x: 10, z: 10 },
    ];
    expect(nearestOnPath(4, 3, path)).toEqual({ x: 4, z: 0 });
    expect(nearestOnPath(20, 20, path)).toEqual({ x: 10, z: 10 });
    expect(nearestOnPath(0, 0, [])).toBeNull();
  });
});
