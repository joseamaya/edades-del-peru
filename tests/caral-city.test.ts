import { getMission } from '../src/campaign/defs/campaign';
import { CARAL_HOUSE_ZONE, CARAL_SITE_ANCHOR } from '../src/model/defs/sites';
import { describe, expect, it } from 'vitest';
import { barterLabel } from '../src/campaign/barter';
import { headlessMission } from './headless';
import { City } from '../src/campaign/City';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { BuildingKind, UnitKind, type HarvestSource } from '../src/core/types';

const DEF = MISSIONS.find((m) => m.id === 'm1_caral')!.city!;
const SPRING = DEF.homes.springs![0].at as { dx: number; dz: number };

/** A bare map: the canal runs along x = 0 and a point is its own coordinates. */
function world() {
  const harvested = new Map<HarvestSource, number>();
  const looks = new Map<number, string>();
  let nextId = 1;
  const game: any = {
    players: [{ resources: { food: 5000, wood: 500, silver: 0, stone: 200 }, populationUsed: 5, populationCap: 5 }],
    units: new Map(),
    buildings: new Map(),
    environment: {} as Record<string, number>,
    canalOpen: true,
    isCanalOpen: () => game.canalOpen,
    runtime: { canalDistance: (x: number) => Math.abs(x) },
    harvestedBy: (_owner: number, kind: HarvestSource) => harvested.get(kind) ?? 0,
    resolveMissionPoint: (p: { dx: number; dz: number }) => ({ x: p.dx, z: p.dz }),
    dressBuilding: (id: number, model: { type: string }) => looks.set(id, model.type),
    dismissUnit: (id: number) => game.units.delete(id),
    hud: { showToast: () => {} },
  };
  const gather = (kind: HarvestSource, amount: number) => harvested.set(kind, (harvested.get(kind) ?? 0) + amount);
  const build = (kind: BuildingKind, x: number, z: number) => {
    const b = { id: nextId++, owner: 0, kind, constructionComplete: true, dead: false, pos: { x, z }, providesPop: 0 };
    game.buildings.set(b.id, b);
    return b as any;
  };
  const city = new City(
    game,
    DEF,
    () => true,
    () => true,
    () => true,
  );
  const run = (seconds: number, food: { sea?: number; valley?: number } = { sea: 3, valley: 3 }) => {
    for (let i = 0; i < seconds; i++) {
      gather('fishing', food.sea ?? 0);
      gather('farm', food.valley ?? 0);
      city.update(1);
    }
  };
  const met = (id: string) => city.needs.find((n) => n.id === id)?.met;
  return { game, city, build, run, met, looks };
}

describe('Caral, the living city', () => {
  it('asks for the coast and the valley, not for a full store', () => {
    const { city, build, run, met } = world();
    for (let i = 0; i < 6; i++) build(BuildingKind.HOUSE, 10, i * 9);
    run(1);
    expect(city.needs.map((n) => n.id)).toEqual(['water', 'sea', 'valley', 'household']);
    expect(met('sea')).toBe(1);
    // Nobody fishes: the store is full of crops and the families still miss the sea.
    run(900, { valley: 3 });
    expect(met('valley')).toBe(1);
    expect(met('sea')).toBe(0);
    run(60, { sea: 3 });
    expect(met('sea')).toBe(1);
  });

  it('shows the works when a dwelling improves, never when a save dresses it again', () => {
    const { game, build, run, city } = world();
    const builders: unknown[] = [];
    game.dressBuilding = (_id: number, _model: unknown, people?: unknown) => builders.push(people);
    build(BuildingKind.HOUSE, 10, 0);
    run(100);
    expect(builders).toEqual([DEF.homes.builders]);
    expect(DEF.homes.builders?.length).toBeGreaterThan(0);
    city.homes.applySave(city.homes.toSave());
    expect(builders).toEqual([DEF.homes.builders, undefined]);
  });

  it('feeds nobody from an empty store, whatever came in before', () => {
    const { game, build, run, met } = world();
    build(BuildingKind.HOUSE, 10, 0);
    run(5);
    game.players[0].resources.food = 0;
    run(1);
    expect(met('sea')).toBe(0);
    expect(met('valley')).toBe(0);
  });

  it('rebuilds a dwelling on its platform only with water, a workshop and an altar near', () => {
    const { build, run, city, looks } = world();
    const near = build(BuildingKind.HOUSE, 10, 0);
    const alone = build(BuildingKind.HOUSE, 10, 120);
    const dry = build(BuildingKind.HOUSE, 200, 0);
    build(BuildingKind.SAWMILL, 12, 20);
    run(100);
    expect(looks.get(near.id), 'no altar yet').toBe('house_caral_painted');
    expect(city.homes.heldBack()).toEqual({ need: 'water', count: 1 });
    build(BuildingKind.FIRE_ALTAR, 10, 12);
    run(100);
    expect(looks.get(near.id)).toBe('house_caral_platform');
    expect(looks.get(alone.id)).toBe('house_caral_painted');
    expect(looks.has(dry.id)).toBe(false);
    expect(city.families()).toBe(3 + 2 + 1);
  });

  it('empties in the drought, while Áspero keeps drinking from its wetland', () => {
    const { game, build, run, city, met, looks } = world();
    const caral = build(BuildingKind.HOUSE, 10, 0);
    const aspero = build(BuildingKind.HOUSE, SPRING.dx, SPRING.dz);
    run(60);
    expect(city.families()).toBe(4);
    game.environment.drought = 1;
    run(DEF.homes.dryPatience! + 5);
    expect(met('water')).toBe(0);
    expect(looks.get(caral.id)).toBe('house_caral_quincha');
    expect(looks.get(aspero.id)).toBe('house_caral_painted');
    expect(city.families()).toBe(3);
  });

  it('keeps its larders across a save', () => {
    const a = world();
    a.build(BuildingKind.HOUSE, 10, 0);
    a.run(30, { valley: 3 });
    const b = world();
    b.city.applySave(JSON.parse(JSON.stringify(a.city.toSave())));
    expect(b.city.toSave()).toEqual(a.city.toSave());
  });

  it('has no guards, no market road and nothing to stay in after the departure', () => {
    expect(DEF.guards).toBeUndefined();
    expect(DEF.route).toBeUndefined();
    expect(DEF.abandoned).toBe(true);
    const { game, city, build, run } = world();
    game.units.set(1, { id: 1, owner: 0, dead: false, kind: UnitKind.CARAVAN, orderQueue: [], pos: { x: 0, z: 0 } });
    build(BuildingKind.MARKET, 0, 0);
    run(10);
    expect(city.routeOpen()).toBe(false);
    expect(city.barters(0, 0)).toBe(false);
    expect(game.units.get(1).orderQueue).toEqual([]);
  });

  it('takes food and no cane for a new worker, and gives the same back when it is cancelled', () => {
    const game = headlessMission('m1_caral');
    const centre = [...game.buildings.values()].find((b) => b.owner === 0 && b.kind === BuildingKind.CENTER)!;
    const before = { ...game.players[0].resources };
    expect(game.trainUnit(centre.id, UnitKind.WORKER)).toBe(true);
    expect(game.players[0].resources).toEqual({ ...before, food: before.food - 50 });
    game.cancelProduction(centre.id, 0);
    expect(game.players[0].resources).toEqual(before);
    game.destroy();
  });

  it('prices its bead workshop without silver, which Caral did not use', () => {
    const m = MISSIONS.find((x) => x.id === 'm1_caral')!;
    expect(m.startingResources.silver).toBe(0);
    expect(m.buildingCosts![BuildingKind.SMELTER]!.silver ?? 0).toBe(0);
    for (const w of m.city!.workshops) expect(w.cost.silver ?? 0, w.good).toBe(0);
  });
});

describe('Caral opening', () => {
  it('knows the fishers shore from the start and keeps the valley for the way up the river', () => {
    const mission = getMission('m1_caral')!;
    const known = (x: number, z: number): boolean =>
      (mission.start!.explored ?? []).some(({ pos, radius }) => Math.hypot(x - pos.dx, z - pos.dz) <= radius);
    for (const bank of mission.layout!.fishing!)
      expect(known(bank.x * mission.map!.size!, bank.z * mission.map!.size!)).toBe(true);
    expect(known(CARAL_HOUSE_ZONE.x, CARAL_HOUSE_ZONE.z)).toBe(false);
    expect(known(CARAL_SITE_ANCHOR.x, CARAL_SITE_ANCHOR.z)).toBe(false);
  });
});

describe('Caral names', () => {
  it('stores timber and cane under one name, and brings cotton fibre back from Lurihuasi', () => {
    const m = getMission('m1_caral')!;
    expect(m.resourceNames?.wood).toBe('Madera y caña');
    const trade = m.objectives.find((o) => o.heritageId === 'caral_lurihuasi' && o.returns)!;
    expect(barterLabel(trade.returns, trade.returnsName)).toBe('40 de fibra de algodón');
  });
});
