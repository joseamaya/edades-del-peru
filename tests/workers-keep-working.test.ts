import { afterEach, describe, expect, it } from 'vitest';
import { Game, setAutoStart } from '../src/core/Game';
import { DEFAULT_SETTINGS } from '../src/core/Config';
import { BuildingKind, OrderKind, UnitKind } from '../src/core/types';
import { Building } from '../src/entities/Building';
import { ResourceNode } from '../src/entities/ResourceNode';
import type { Unit } from '../src/entities/Unit';

let game: Game;

function open(missionId = 'm3_moche_recuay'): Game {
  setAutoStart(false);
  game = new Game(
    {
      ...DEFAULT_SETTINGS,
      missionId,
      fogOfWar: false,
      cinematic: false,
      showHints: false,
      soundEnabled: false,
      musicEnabled: false,
    },
    null,
    null,
    false,
    true,
  );
  return game;
}

afterEach(() => game?.destroy());

const step = (units: Unit[], seconds: number, until?: () => boolean): void => {
  for (let t = 0; t < seconds && !until?.(); t += 0.05) for (const u of units) u.update(0.05, t);
};
const worker = (): Unit => [...game.units.values()].find((u) => u.owner === 0 && u.kind === UnitKind.WORKER)!;

/** A clear stretch of ground by the centre, with every other node of the map out of the way. */
function clearing(): { x: number; z: number } {
  game.resourceNodes.clear();
  const home = game.playerCenter(0);
  return game.findLandNear(home.x + 22, home.z + 6, 20);
}
function node(kind: 'tree' | 'berry' | 'hunt' | 'well', x: number, z: number, amount: number): ResourceNode {
  const n = new ResourceNode(kind, x, z, amount);
  game.resourceNodes.set(n.id, n);
  return n;
}
function building(kind: BuildingKind, x: number, z: number, complete = true): Building {
  const b = new Building(kind, 0, game.players[0]!.era);
  b.pos.set(x, game.terrain.getHeight(x, z), z);
  b.setContext(game.unitContext);
  game.addBuilding(b);
  b.constructionComplete = complete;
  return b;
}
const gather = (u: Unit, id: number): void => u.issueOrder({ kind: OrderKind.GATHER, entityId: id });
const working = (u: Unit): number | undefined => u.orderQueue.find((o) => o.kind === OrderKind.GATHER)?.entityId;

describe("a player's workers keep working", () => {
  it('moves on to the nearest tree when its own runs out', () => {
    open();
    const at = clearing();
    const first = node('tree', at.x, at.z, 2);
    const near = node('tree', at.x + 8, at.z, 200);
    node('tree', at.x + 16, at.z, 200);
    const u = worker();
    u.pos.set(at.x + 2, 0, at.z);
    gather(u, first.id);
    step([u], 20, () => working(u) !== first.id);
    expect(working(u)).toBe(near.id);
  });

  it('ends the job when there is nothing of its kind near', () => {
    open();
    const at = clearing();
    const first = node('tree', at.x, at.z, 2);
    node('well', at.x + 8, at.z, 200);
    const u = worker();
    u.pos.set(at.x + 2, 0, at.z);
    gather(u, first.id);
    step([u], 60, () => u.orderQueue.length === 0);
    expect(u.orderQueue).toEqual([]);
  });

  it('leaves an AI seat to plan its own economy', () => {
    open();
    const at = clearing();
    const first = node('tree', at.x, at.z, 2);
    node('tree', at.x + 8, at.z, 200);
    const u = worker();
    game.players[0]!.isAI = true;
    u.pos.set(at.x + 2, 0, at.z);
    gather(u, first.id);
    step([u], 60, () => u.orderQueue.length === 0);
    expect(u.orderQueue).toEqual([]);
  });

  it('sows its chacra again and pays for it', () => {
    open();
    const at = clearing();
    const farm = building(BuildingKind.FARM, at.x, at.z);
    farm.foodAmount = 2;
    const u = worker();
    u.pos.set(at.x + 2, 0, at.z);
    game.players[0]!.resources.wood = 100;
    gather(u, farm.id);
    step([u], 20, () => farm.foodAmount > 50);
    expect(farm.foodAmount).toBeGreaterThan(50);
    expect(game.players[0]!.resources.wood).toBe(60);
    expect(working(u)).toBe(farm.id);
  });

  it('does not sow it when the player turned that off, and says so in the save', () => {
    open();
    const at = clearing();
    const farm = building(BuildingKind.FARM, at.x, at.z);
    farm.foodAmount = 2;
    const u = worker();
    u.pos.set(at.x + 2, 0, at.z);
    game.players[0]!.resources.wood = 100;
    game.executeCommand({ kind: 'autoReplant', on: false });
    gather(u, farm.id);
    step([u], 60, () => u.orderQueue.length === 0);
    expect(farm.foodAmount).toBe(0);
    expect(game.players[0]!.resources.wood).toBe(100);
  });

  it('works by the store it has just raised', () => {
    open();
    const at = clearing();
    const tree = node('tree', at.x + 10, at.z, 200);
    const store = building(BuildingKind.MILL, at.x, at.z, false);
    const u = worker();
    u.lastJob = null;
    u.pos.set(at.x + 4, 0, at.z);
    u.issueOrder({ kind: OrderKind.BUILD, entityId: store.id });
    store.constructionComplete = true;
    step([u], 1);
    expect(working(u)).toBe(tree.id);
  });

  it('goes back to its trade after a walk and a building with no work of its own', () => {
    open();
    const at = clearing();
    const tree = node('tree', at.x, at.z, 200);
    const house = building(BuildingKind.HOUSE, at.x + 14, at.z, false);
    const u = worker();
    u.pos.set(at.x + 2, 0, at.z);
    gather(u, tree.id);
    step([u], 0.5);
    u.issueOrder({ kind: OrderKind.MOVE, target: { x: at.x + 10, z: at.z } });
    step([u], 15, () => u.orderQueue.length === 0);
    expect(u.orderQueue, 'a walk the player ordered ends where it was sent').toEqual([]);
    u.issueOrder({ kind: OrderKind.BUILD, entityId: house.id });
    house.constructionComplete = true;
    step([u], 1);
    expect(working(u)).toBe(tree.id);
  });

  /** A worker with a load of wood, walked away from its tree by the player. */
  function walkedAway(): { u: Unit; tree: ResourceNode; at: { x: number; z: number } } {
    open();
    const at = clearing();
    const tree = node('tree', at.x, at.z, 200);
    const u = worker();
    u.pos.set(at.x + 2, 0, at.z);
    gather(u, tree.id);
    step([u], 4);
    expect(u.gatherCarry.wood).toBeGreaterThan(0);
    u.issueOrder({ kind: OrderKind.MOVE, target: { x: at.x + 10, z: at.z } });
    step([u], 15, () => u.orderQueue.length === 0);
    return { u, tree, at };
  }

  it('goes back to its trade by itself after a walk, and keeps its load', () => {
    const { u, tree } = walkedAway();
    const load = u.gatherCarry.wood;
    step([u], 4);
    expect(u.orderQueue, 'it waits a moment first').toEqual([]);
    step([u], 2);
    expect(working(u)).toBe(tree.id);
    expect(u.gatherCarry.wood).toBe(load);
  });

  it('stays when the player tells it to stop, also after a save', () => {
    const { u } = walkedAway();
    game.executeCommand({ kind: 'stop', unitIds: [u.id] });
    step([u], 20);
    expect(u.orderQueue).toEqual([]);
    const save = u.toSave();
    u.waits = false;
    u.applySave(save);
    step([u], 20);
    expect(u.orderQueue).toEqual([]);
  });

  it('does not walk back into the enemy', () => {
    const { u, tree, at } = walkedAway();
    const foe = game.spawnScriptedUnit(UnitKind.SOLDIER, 1, at.x, at.z);
    game.runtime.rebuildSpatial();
    step([u], 12);
    expect(u.orderQueue).toEqual([]);
    game.dismissUnit(foe.id);
    game.runtime.rebuildSpatial();
    step([u], 6);
    expect(working(u)).toBe(tree.id);
  });

  it('does not cross a fight on the way to its trade', () => {
    open();
    const at = clearing();
    const tree = node('tree', at.x, at.z, 200);
    const u = worker();
    u.waits = false;
    u.lastJob = { id: tree.id, kind: 'tree', x: tree.pos.x, z: tree.pos.z };
    const far = game.findLandNear(at.x + 66, at.z, 20);
    u.pos.set(far.x, 0, far.z);
    const foe = game.spawnScriptedUnit(UnitKind.SOLDIER, 1, 0, 0);
    // Out of reach of both ends, by the middle of the way.
    foe.pos.set((at.x + far.x) / 2, 0, (at.z + far.z) / 2 + 12);
    game.runtime.rebuildSpatial();
    expect(u.resumeJob()).toBe(false);
    game.dismissUnit(foe.id);
    game.runtime.rebuildSpatial();
    expect(u.resumeJob()).toBe(true);
  });

  it('takes other work near when its trade is over, and leaves its old load at the store', () => {
    const { u, tree, at } = walkedAway();
    game.resourceNodes.delete(tree.id);
    const bush = node('berry', at.x + 14, at.z, 200);
    step([u], 6);
    expect(u.orderQueue.map((o) => o.kind)).toEqual([OrderKind.DELIVER, OrderKind.GATHER]);
    expect(working(u)).toBe(bush.id);
  });

  it('leaves a named character where the player put them', () => {
    const { u } = walkedAway();
    u.tag = 'mama_ocllo';
    step([u], 20);
    expect(u.orderQueue).toEqual([]);
  });

  it('waits a while at a place the mission sends it to, then goes back', () => {
    const { u, tree } = walkedAway();
    const mission = game.mission!;
    const goal = mission.def.objectives.find((o) => o.kind === 'hold' || o.kind === 'deliver')!;
    const reach = { ...goal, id: 'ir', kind: 'reach' as const, pos: { dx: 0, dz: 0 }, radius: 6 };
    mission.def.objectives.push(reach);
    (mission as any).resolvePoint = () => ({ x: u.pos.x, z: u.pos.z });
    (mission as any).objState.set('ir', 'activo');
    step([u], 25);
    expect(u.orderQueue).toEqual([]);
    step([u], 10);
    expect(working(u)).toBe(tree.id);
    mission.def.objectives.pop();
  });

  it('sends a new worker to the resource its rally point was set on', () => {
    open();
    const at = clearing();
    const tree = node('tree', at.x, at.z, 200);
    const center = [...game.buildings.values()].find((b) => b.owner === 0 && b.kind === BuildingKind.CENTER)!;
    game.executeCommand({ kind: 'rally', buildingId: center.id, target: { x: at.x + 1, z: at.z } });
    const before = new Set(game.units.keys());
    expect(game.unitSpawn(center.id, UnitKind.WORKER, center.rallyPoint, true)).toBe(true);
    const born = [...game.units.values()].find((u) => !before.has(u.id))!;
    expect(working(born)).toBe(tree.id);
  });
});

describe('a work turn and its crew', () => {
  /** The mission's first work turn on the ground, running, with one worker of the wood trade in its ring. */
  function crewAt(): { u: Unit; tree: ResourceNode; id: string } {
    open();
    const mission = game.mission!;
    mission.start?.();
    const turn = mission.def.objectives.find((o) => o.kind === 'hold' && o.raisesPhase && o.pos)!;
    const at = mission.getObjectiveAnchor(turn.id)!;
    game.resourceNodes.clear();
    // By the edge of the ground, as a crew stands: its middle is the footprint of the works.
    const nav = game.pathfinder;
    const ring = Array.from({ length: 24 }, (_, i) => (i / 24) * Math.PI * 2).map((k) => ({
      x: at.x + Math.cos(k) * 20,
      z: at.z + Math.sin(k) * 20,
    }));
    const land = ring.find((p) => nav.isWalkable(p.x, p.z) && nav.componentAt(p.x, p.z) === nav.mainComponent())!;
    const tree = node('tree', land.x + 8, land.z, 200);
    const u = worker();
    for (const other of [...game.units.values()]) if (other !== u && other.owner === 0) other.pos.set(5, 0, 5);
    u.pos.set(land.x, 0, land.z);
    u.clearOrders();
    u.lastJob = { id: tree.id, kind: 'tree', x: tree.pos.x, z: tree.pos.z };
    (mission as any).objState.set(turn.id, 'activo');
    return { u, tree, id: turn.id };
  }

  it('does not count the crew at work among the idle hands', () => {
    const { u, id } = crewAt();
    expect(game.idleWorkerIds()).not.toContain(u.id);
    (game.mission as any).objState.set(id, 'pendiente');
    expect(game.idleWorkerIds()).toContain(u.id);
  });

  it('sends the crew back to its trade once the turn is over and none can follow', () => {
    const { u, tree, id } = crewAt();
    const mission = game.mission as any;
    u.waits = false;
    step([u], 20);
    expect(u.orderQueue, 'the turn under way keeps it').toEqual([]);
    game.players[0]!.resources = { food: 0, wood: 0, silver: 0, stone: 0 };
    mission.complete(id);
    for (const o of mission.def.objectives)
      if (mission.objState.get(o.id) === 'activo') mission.objState.set(o.id, 'pendiente');
    step([u], 6);
    expect(working(u)).toBe(tree.id);
  });

  it('never sends the crew across the map to an old trade: it works where it is, or stays', () => {
    const { u, tree } = crewAt();
    u.lastJob = { id: tree.id, kind: 'tree', x: tree.pos.x, z: tree.pos.z };
    const far = game.findLandNear(tree.pos.x - 110, tree.pos.z, 20);
    expect(Math.hypot(far.x - tree.pos.x, far.z - tree.pos.z)).toBeGreaterThan(70);
    u.pos.set(far.x, 0, far.z);
    expect(u.resumeJob()).toBe(false);
    const near = node('tree', far.x + 6, far.z, 200);
    expect(u.resumeJob()).toBe(true);
    expect(working(u)).toBe(near.id);
  });
});
