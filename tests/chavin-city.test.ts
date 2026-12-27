import { describe, expect, it } from 'vitest';
import { City } from '../src/campaign/City';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { BuildingKind } from '../src/core/types';
import { headlessMission } from './headless';

const MISSION = MISSIONS.find((m) => m.id === 'm2_chavin')!;
const DEF = MISSION.city!;
const BANK = DEF.homes.springs![0].at as { dx: number; dz: number };

/** A bare map with the objectives in `done` met; the drain runs along x = 0. */
function world(done: string[] = ['a2_canal', 'a3_plaza']) {
  const met = new Set(done);
  const looks = new Map<number, string>();
  const toasts: string[] = [];
  let nextId = 1;
  const game: any = {
    players: [{ resources: { food: 5000, wood: 500, silver: 0, stone: 200 }, populationUsed: 5, populationCap: 5 }],
    units: new Map(),
    buildings: new Map(),
    environment: {},
    canalOpen: true,
    isCanalOpen: () => game.canalOpen,
    runtime: {
      canalDistance: (x: number) => Math.abs(x),
      adjustStock: (_owner: number, delta: Record<string, number>) => {
        for (const [k, n] of Object.entries(delta)) game.players[0].resources[k] += n;
      },
    },
    harvestedBy: () => 0,
    resolveMissionPoint: (p: { dx: number; dz: number }) => ({ x: p.dx, z: p.dz }),
    dressBuilding: (id: number, model: { type: string }) => looks.set(id, model.type),
    dismissUnit: (id: number) => game.units.delete(id),
    hud: { showToast: (text: string) => toasts.push(text) },
  };
  const build = (kind: BuildingKind, x = BANK.dx, z = BANK.dz) => {
    const b = { id: nextId++, owner: 0, kind, constructionComplete: true, dead: false, pos: { x, z }, providesPop: 0 };
    game.buildings.set(b.id, b);
    return b as any;
  };
  const city = new City(
    game,
    DEF,
    (id) => id === DEF.startsAfter || met.has(id),
    () => true,
    () => true,
  );
  const run = (seconds: number) => {
    for (let i = 0; i < seconds; i++) city.update(1);
  };
  const need = (id: string) => city.needs.find((n) => n.id === id)?.met;
  return { game, city, build, run, need, looks, toasts, met };
}

describe('Chavín, the living city', () => {
  it('waters the dwellings from the rivers, never from the drain', () => {
    const { build, run, looks, city } = world();
    const bank = build(BuildingKind.HOUSE);
    const byDrain = build(BuildingKind.HOUSE, 2, 900);
    build(BuildingKind.SAWMILL);
    run(120);
    expect(looks.get(bank.id)).toBe('house_chavin_patio');
    expect(looks.has(byDrain.id)).toBe(false);
    expect(city.homes.heldBack()).toEqual({ need: 'water', count: 1 });
  });

  it('rebuilds an improving dwelling with its own people', () => {
    const { game, build, run } = world();
    const crews: (readonly string[] | undefined)[] = [];
    game.dressBuilding = (_id: number, _model: unknown, builders?: readonly string[]) => crews.push(builders);
    build(BuildingKind.HOUSE);
    run(45);
    expect(crews).toEqual([DEF.homes.builders]);
    expect(DEF.homes.builders!.every((variant) => variant.startsWith('chavin_'))).toBe(true);
  });

  it('asks for the drain only once it exists, and minds when the gate is shut', () => {
    const { game, build, run, need, met } = world([]);
    build(BuildingKind.HOUSE);
    game.canalOpen = false;
    run(1);
    expect(need('water')).toBeUndefined();
    met.add('a2_canal');
    run(1);
    expect(need('water')).toBe(0);
    game.canalOpen = true;
    run(1);
    expect(need('water')).toBe(1);
  });

  it('receives a group with food, bowls and llamas: it leaves goods and spreads the word', () => {
    const { game, city, build, run } = world();
    build(BuildingKind.SAWMILL);
    build(BuildingKind.INSTITUTE);
    run(1);
    expect(city.visitors()).toMatchObject({ people: 6, food: 30, goods: { cuencos: 2, llamas: 1 }, phase: 'coming' });
    const first = city.visitors()!.left;
    run(Math.ceil(first) + 1);
    expect(city.groupsHosted()).toBe(1);
    expect(game.players[0].resources.silver).toBe(18);
    expect(city.visitors()).toMatchObject({ phase: 'staying', renown: 60 });
    run(DEF.visitors!.stay + 1);
    expect(city.visitors()!.phase).toBe('coming');
    expect(city.visitors()!.left, 'a known centre is visited sooner').toBeLessThan(first);
    // The word is out: after a feast the next group is at the door in half the wait.
    expect(city.visitors()!.left).toBeLessThanOrEqual(DEF.visitors!.soon!);
  });

  it('leaves more with a place for the exchange', () => {
    const { game, build, run } = world();
    for (const kind of [BuildingKind.SAWMILL, BuildingKind.INSTITUTE, BuildingKind.MARKET]) build(kind);
    run(100);
    expect(game.players[0].resources.silver).toBe(27);
  });

  it('lets a group go unreceived, and its fame falls', () => {
    const { city, run, toasts } = world();
    run(DEF.visitors!.every + DEF.visitors!.patience + 5);
    expect(city.groupsHosted()).toBe(0);
    expect(city.visitors()!.renown).toBe(35);
    expect(city.visitors()!.left, 'nobody hurries to a centre that fed no one').toBeGreaterThan(DEF.visitors!.soon!);
    expect(toasts.some((text) => text.includes('sin ser recibidos'))).toBe(true);
  });

  it('has no visitors before the plaza or once the centre declines', () => {
    const { city, run, met } = world(['a2_canal']);
    run(200);
    expect(city.visitors()).toBeNull();
    met.add('a3_plaza');
    run(1);
    expect(city.visitors()?.people).toBe(6);
    met.add('a4_edificio_a');
    expect(city.visitors()?.people).toBe(12);
    met.add('a4_mantenimiento');
    expect(city.visitors()).toBeNull();
  });

  it('carves only with the visitors’ shells and the corral’s llamas', () => {
    const { game, city, build, run } = world([]);
    build(BuildingKind.SMELTER);
    run(1);
    expect(city.workshopAt(BuildingKind.SMELTER)?.idle).toBe('silver');
    game.players[0].resources.silver = 20;
    run(1);
    expect(city.workshopAt(BuildingKind.SMELTER)?.idle).toEqual({ good: 'llamas' });
    build(BuildingKind.INSTITUTE);
    run(60);
    expect(city.stockOf('adornos')).toBeGreaterThan(0);
  });

  it('keeps the visitors across a save', () => {
    const a = world();
    a.run(90);
    const b = world();
    b.city.applySave(JSON.parse(JSON.stringify(a.city.toSave())));
    expect(b.city.visitors()).toEqual(a.city.visitors());
    // A save from before the visitors still loads.
    const { guests: _guests, ...old } = a.city.toSave();
    const c = world();
    c.city.applySave(old);
    expect(c.city.visitors()?.phase).toBe('coming');
  });

  it('draws each dwelling and workshop with a model of its own', () => {
    const types = [
      ...DEF.homes.levels.map((l) => l.model.type),
      ...DEF.workshops.map((w) => MISSION.buildingModels![w.building]!.type),
    ];
    expect(new Set(types).size).toBe(6);
    for (const type of types) expect(type).toContain('chavin');
  });

  it('has room for its dwellings on the bank the goal points at', () => {
    const game = headlessMission('m2_chavin');
    const goal = MISSION.objectives.find((o) => o.id === 'a2_viviendas')!;
    const at = game.resolveMissionPoint(goal.pos!);
    const spots: { x: number; z: number }[] = [];
    for (let dx = -36; dx <= 36; dx += 7)
      for (let dz = -36; dz <= 36; dz += 7)
        if (
          Math.hypot(dx, dz) <= goal.radius! &&
          game.canPlace(at.x + dx, at.z + dz, 2, BuildingKind.HOUSE) &&
          game.mission!.city!.homes.nearWater(at.x + dx, at.z + dz)
        )
          spots.push({ x: at.x + dx, z: at.z + dz });
    expect(spots.length).toBeGreaterThan(12);
    game.destroy();
  });
});
