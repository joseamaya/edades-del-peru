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

  it('stops when there is nothing of its kind near, and never turns to another trade', () => {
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
    const land = game.findLandNear(at.x + 20, at.z, 20);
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
    game.players[0]!.resources = { food: 0, wood: 0, silver: 0, stone: 0 };
    mission.complete(id);
    mission.updateCrews(1);
    expect(u.orderQueue, 'it waits a moment first').toEqual([]);
    for (const o of mission.def.objectives)
      if (mission.objState.get(o.id) === 'activo') mission.objState.set(o.id, 'pendiente');
    mission.updateCrews(5);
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
