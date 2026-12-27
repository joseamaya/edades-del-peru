import { describe, expect, it } from 'vitest';
import { tremor } from '../src/core/environment';
import { BuildingKind, UnitKind } from '../src/core/types';
import { stoneLevel, type StonePatch } from '../src/model/defs/hazards';
import { headlessMission } from './headless';

/** A mission with these goals behind it, its stores full and its communal store standing. */
function stage(id: string, done: string[]) {
  const game = headlessMission(id);
  const mission = game.mission!;
  const states = mission['objState'];
  for (const o of mission.def.objectives) if (states.get(o.id) === 'activo') states.set(o.id, 'pendiente');
  for (const goal of done) states.set(goal, 'completed');
  mission['fired'] = new Set(mission.def.triggers.filter((t) => t.condition.type === 'time').map((t) => t.id));
  const home = game.playerCenter(0);
  game.spawnScriptedBuilding(BuildingKind.MILL, 0, home.x + 14, home.z);
  const fill = () => Object.assign(game.players[0]!.resources, { food: 3000, wood: 3000, stone: 3000, silver: 300 });
  fill();
  const workers = () => [...game.units.values()].filter((u) => u.owner === 0 && !u.dead && u.kind === UnitKind.WORKER);
  while (workers().length < 10) game.spawnScriptedUnit(UnitKind.WORKER, 0, home.x, home.z);
  /** Stand `count` workers on a goal's ring, from the `skip`th on. */
  const send = (goal: string, count: number, skip = 0) => {
    const at = mission.getObjectiveAnchor(goal)!;
    for (const u of workers().slice(skip, skip + count)) {
      u.orderQueue = [];
      u.pos.x = at.x;
      u.pos.z = at.z;
    }
  };
  const tick = (seconds = 1) => {
    for (let i = 0; i < seconds; i++) {
      mission.update(1, 0);
      game.updateEnvironment(1);
    }
  };
  const until = (goal: string, state: string, cap: number) => {
    for (let i = 0; i < cap && mission.getObjectiveState(goal) !== state; i++) tick();
    expect(mission.getObjectiveState(goal), goal).toBe(state);
  };
  const state = (goal: string) => mission.getObjectiveState(goal);
  return { game, mission, workers, send, tick, until, state, fill };
}

describe('earthquakes', () => {
  it('shakes only while it runs, and the aftershock less', () => {
    expect(tremor({})).toBe(0);
    expect(tremor({ earthquake: 0.5 })).toBeGreaterThan(tremor({ aftershock: 0.5 }));
    expect(tremor({ earthquake: 1, aftershock: 1 }), 'a loaded match is still').toBe(0);
  });

  it('keeps the fallen stones until the crews carry them off', () => {
    const patch = { event: 'earthquake', clears: 'rubble_cleared' } as StonePatch;
    expect(stoneLevel({}, patch)).toEqual({ level: 0, cleared: 0 });
    expect(stoneLevel({ earthquake: 1, rubble_cleared: 0.4 }, patch)).toEqual({ level: 1, cleared: 0.4 });
  });
});

describe('Chavín, the great earthquake', () => {
  const HEIGHT = ['a1_monticulo', 'a2_canal', 'a4_edificio_a', 'a4_pututos', 'a4_feria', 'a4_patios', 'a4_ofrenda'];

  it('holds the face through the aftershock when the crew shores it first', () => {
    const { mission, game, send, tick, until, state } = stage('m2_chavin', HEIGHT);
    tick(2);
    expect(game.environment.earthquake).toBeGreaterThan(0);
    until('a4_sismo', 'completed', 15);
    tick();
    expect(mission.city!.closed()).toBe(true);
    expect(mission.city!.visitors()).toBeNull();
    send('a4_apuntalar', 6);
    until('a4_apuntalar', 'completed', 70);
    until('a4_replica', 'completed', 80);
    tick(8);
    expect(game.environment.aftershock).toBe(1);
    expect(game.environment.facade_falls).toBeUndefined();
    expect(state('a4_levantar')).toBe('pendiente');
    // The final works still wait for the drain.
    expect(state('a4_mantenimiento')).toBe('pendiente');
    send('a4_galeria', 6);
    until('a4_galeria', 'completed', 100);
    tick(2);
    expect(mission.city!.closed()).toBe(false);
    expect(state('a4_mantenimiento')).toBe('activo');
  });

  it('brings the visitors back sooner, and the face down, when the gallery goes first', () => {
    const { mission, game, send, tick, until, state } = stage('m2_chavin', HEIGHT);
    until('a4_sismo', 'completed', 15);
    tick();
    send('a4_galeria', 6);
    until('a4_galeria', 'completed', 70);
    tick();
    expect(mission.city!.visitors()?.phase).toBe('coming');
    until('a4_apuntalar', 'failed', 80);
    tick(8);
    expect(game.environment.facade_falls).toBe(1);
    expect(mission.ended, 'a fallen face is not a lost mission').toBe(false);
    send('a4_levantar', 6);
    until('a4_levantar', 'completed', 120);
    tick(2);
    expect(state('a4_mantenimiento')).toBe('activo');
  });
});

describe('Caral, the quake, the rains and the sand', () => {
  const HEIGHT = ['a2_excedente', 'a2_canal', 'a3_obra_muros', 'a3_prosperidad'];
  const homes = (game: any, count: number) => {
    for (let i = 0; i < count; i++) game.spawnScriptedBuilding(BuildingKind.HOUSE, 0, 140 + (i % 3) * 10, 130 + i * 6);
  };
  const crisis = (count = 5) => {
    const world = stage('m1_caral', HEIGHT);
    homes(world.game, count);
    world.until('a4_arena', 'completed', 90);
    world.tick();
    return world;
  };

  it('comes one blow after another and only then dries the valley', () => {
    const { game, tick, until } = stage('m1_caral', HEIGHT);
    tick(2);
    expect(game.environment.earthquake).toBeGreaterThan(0);
    expect(game.environment.el_nino).toBeUndefined();
    until('a4_lluvias', 'completed', 60);
    tick();
    expect(game.environment.dunes).toBeGreaterThan(0);
    expect(game.environment.drought).toBeUndefined();
    until('a4_arena', 'completed', 25);
    tick(2);
    expect(game.environment.clearing, 'the sky is clear before the haze').toBe(1);
    expect(game.environment.drought).toBeGreaterThan(0);
  });

  it('empties the valley houses for good when the families go to the coast', () => {
    const { mission, send, tick, until, state, workers } = crisis();
    const lived = mission.city!.homes.inhabited();
    const hands = workers().length;
    send('a4_llevar', 3);
    until('a4_llevar', 'completed', 25);
    tick(2);
    expect(state('a4_despensa')).toBe('failed');
    expect(mission.city!.homes.inhabited()).toBe(lived - 5);
    expect(workers()).toHaveLength(hands);
    expect(state('a4_sellar')).toBe('activo');
    tick(60);
    expect(mission.city!.homes.empty(), 'nobody moves into a dry valley').toBe(5);
  });

  it('spends the larder for more hands when they stay', () => {
    const { game, mission, send, tick, until, state, workers } = crisis();
    const hands = workers().length;
    const food = game.players[0]!.resources.food;
    send('a4_despensa', 3);
    until('a4_despensa', 'completed', 35);
    tick();
    expect(state('a4_llevar')).toBe('failed');
    expect(workers().length).toBe(hands + 4);
    expect(food - game.players[0]!.resources.food).toBeGreaterThanOrEqual(195);
    expect(mission.city!.homes.empty()).toBe(0);
    expect(state('a4_sellar')).toBe('activo');
  });

  it('never loses the mission for not deciding: the families go, and two hands with them', () => {
    const { mission, tick, until, state, workers } = crisis();
    const hands = workers().length;
    until('a4_llevar', 'failed', 110);
    tick();
    expect(workers()).toHaveLength(hands - 2);
    expect(mission.city!.homes.empty()).toBe(5);
    expect(state('a4_sellar')).toBe('activo');
    expect(mission.ended).toBe(false);
  });
});

describe('Wari, the store in the drought', () => {
  const drought = () => {
    const world = stage('m4_wari', ['a1_deposito', 'a1_canal', 'a3_sede', 'a3_red', 'a3_vinculos']);
    const { game, mission } = world;
    for (let i = 0; i < 4; i++) game.spawnScriptedBuilding(BuildingKind.HOUSE, 0, 90 + i * 9, 205);
    for (const c of mission.def.city!.provinces!.centres.slice(0, 2))
      game.spawnScriptedBuilding(BuildingKind.MARKET, 0, c.at.dx!, c.at.dz!);
    world.tick(3);
    const bond = () => mission.city!.provinces!.bondOf('sur')!;
    return { ...world, bond };
  };

  it('keeps the centres close and loses two houses when the store is shared', () => {
    const { mission, send, tick, until, state, bond } = drought();
    const before = bond();
    const empty = mission.city!.homes.empty();
    send('a3_repartir', 3);
    until('a3_repartir', 'completed', 30);
    tick();
    expect(bond()).toBeGreaterThan(before + 5);
    expect(mission.city!.homes.empty()).toBe(empty + 2);
    expect(state('a3_guardar')).toBe('failed');
  });

  it('keeps the houses and cools the bonds when it is saved for home', () => {
    const { mission, send, tick, until, state, bond } = drought();
    const before = bond();
    send('a3_guardar', 3);
    until('a3_guardar', 'completed', 30);
    tick();
    expect(bond()).toBeLessThan(before - 15);
    expect(mission.city!.homes.empty()).toBe(0);
    expect(state('a3_repartir')).toBe('failed');
  });

  it('costs a little of both when nobody decides', () => {
    const { mission, tick, until } = drought();
    until('a3_repartir', 'failed', 160);
    tick();
    expect(mission.city!.homes.empty()).toBe(1);
    expect(mission.ended).toBe(false);
  });

  it('leaves time to read the choice, walk to the capital and open the store, even as act IV starts', () => {
    const { mission, send, tick, until, state } = drought();
    tick(120);
    expect(state('a3_repartir')).toBe('activo');
    (mission as unknown as { objState: Map<string, string> }).objState.set('a3_mantener', 'completed');
    tick();
    expect(state('a4_camino')).toBe('activo');
    const empty = mission.city!.homes.empty();
    send('a3_repartir', 3);
    until('a3_repartir', 'completed', 25);
    tick();
    expect(mission.city!.homes.empty()).toBe(empty + 2);
    expect(state('a3_guardar')).toBe('failed');
  });
});
