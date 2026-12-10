import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Game, setAutoStart } from '../src/core/Game';
import { DEFAULT_SETTINGS } from '../src/core/Config';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { FISHERS_PER_GROUND, HARVEST_STAND_RANGE, type Unit } from '../src/entities/Unit';
import { OrderKind, UnitKind } from '../src/core/types';
import { caralLength } from '../src/model/defs/sites';

const CARAL = MISSIONS.find((mission) => mission.id === 'm1_caral')!;

describe('Caral fishing grounds', () => {
  let game: Game;

  beforeAll(() => {
    setAutoStart(false);
    game = new Game(
      {
        ...DEFAULT_SETTINGS,
        missionId: 'm1_caral',
        fogOfWar: false,
        cinematic: false,
        showHints: false,
        soundEnabled: false,
      },
      null,
      null,
      false,
      true,
    );
  });

  afterAll(() => {
    game.destroy();
    setAutoStart(true);
  });

  it('places the authored sea banks on the checked shore', () => {
    const fish = [...game.resourceNodes.values()].filter((node) => node.kind === 'fishing' && !node.dead);
    for (const anchor of CARAL.layout?.fishing ?? []) {
      const x = anchor.x * game.settings.mapSize;
      const z = anchor.z * game.settings.mapSize;
      expect(
        fish.some((node) => Math.hypot(node.pos.x - x, node.pos.z - z) < 0.5),
        `missing authored fishing ground at (${x}, ${z})`,
      ).toBe(true);
    }
    const sea = fish.filter((node) => node.pos.x < caralLength(30));
    expect(sea.length, 'the coast of Áspero needs its own grounds').toBeGreaterThanOrEqual(3);
  });

  it('keeps every initial Caral bank in the sea, out of the Supe', () => {
    const fish = [...game.resourceNodes.values()].filter((node) => node.kind === 'fishing' && !node.dead);
    expect(fish.length).toBeGreaterThanOrEqual(8);
    for (const node of fish) {
      expect(game.terrain.isSea(node.pos.x, node.pos.z), `bank ${node.id} is not in the sea`).toBe(true);
      expect(game.terrain.isRiver(node.pos.x, node.pos.z), `bank ${node.id} sits in the Supe`).toBe(false);
    }
    for (const anchor of CARAL.layout?.fishing ?? []) {
      const x = anchor.x * game.settings.mapSize;
      const z = anchor.z * game.settings.mapSize;
      expect(game.terrain.isSea(x, z), 'the authored banks are on the coast').toBe(true);
    }
    // (10, 165) and (70, 90) on the 256 m transect.
    const coast = { x: caralLength(10), z: caralLength(165) };
    const channel = { x: caralLength(70), z: caralLength(90) };
    expect(game.terrain.isSea(coast.x, coast.z), 'the Áspero coast is sea').toBe(true);
    expect(game.terrain.isSea(channel.x, channel.z), 'the Supe channel is not sea').toBe(false);
    expect(game.terrain.isRiver(channel.x, channel.z), 'the Supe channel is river water').toBe(true);
    expect(game.terrain.isRiver(coast.x, coast.z), 'the Áspero sea is not river water').toBe(false);
  });

  it('gives every bank room for a fishing group and enough reserve for acts II-IV', () => {
    const fish = [...game.resourceNodes.values()].filter((node) => node.kind === 'fishing' && !node.dead);
    expect(fish.length).toBeGreaterThanOrEqual(8);
    const component = game.pathfinder.mainComponent();
    for (const node of fish) {
      const capacity = game.pathfinder.standCapacity(node.pos.x, node.pos.z, HARVEST_STAND_RANGE, undefined, {
        allowWater: true,
        component,
      });
      expect(capacity, `bank ${node.id} at (${node.pos.x}, ${node.pos.z})`).toBeGreaterThanOrEqual(FISHERS_PER_GROUND);
    }
    const reserve = fish.reduce((sum, node) => sum + node.amount, 0);
    expect(reserve).toBeGreaterThanOrEqual(2400);
  });

  it('counts only fished food for the Act I objective', () => {
    const mission = game.mission!;
    const objective = CARAL.objectives.find((entry) => entry.id === 'a1_pesca')!;
    expect(objective.fromNode).toBe('fishing');

    game.players[0].resources.food = 1000;
    expect(mission.getObjectiveProgress('a1_pesca')?.current).toBe(0);
    game.recordHarvest(0, 'fishing', 120);
    expect(mission.getObjectiveProgress('a1_pesca')?.current).toBe(120);
    // Spending the bank on units must not move a harvest counter backwards.
    game.players[0].resources.food = 0;
    expect(mission.getObjectiveProgress('a1_pesca')?.current).toBe(120);

    game.recordHarvest(0, 'fishing', 30);
    game.restoreHarvested(game.harvestedSave());
    expect(game.harvestedBy(0, 'fishing')).toBe(150);
  });

  it('credits the fishing goal when the catch reaches the store, with the stockpile', () => {
    const base = game.playerCenter(0);
    const fisher = game.spawnScriptedUnit(UnitKind.WORKER, 0, base.x, base.z);
    const sea = [...game.resourceNodes.values()].find(
      (node) => node.kind === 'fishing' && !node.dead && node.pos.x < caralLength(30) && node.pos.z < caralLength(140),
    )!;
    game.executeCommand(
      { kind: 'order', unitIds: [fisher.id], order: { kind: OrderKind.GATHER, entityId: sea.id }, clear: true },
      false,
    );
    const ledger = (): number => game.harvestedBy(0, 'fishing');
    const startLedger = ledger();
    const startFood = game.players[0].resources.food;
    let step = 0;
    while (fisher.carryCountNow() === 0 && step < 20 * 60) game.update(1 / 20, step++ / 20);
    expect(fisher.carryCountNow(), 'the fisher caught something').toBeGreaterThan(0);
    // Caught but still carried: neither the stockpile nor the goal has moved.
    expect(ledger()).toBe(startLedger);
    while (game.players[0].resources.food === startFood && step < 20 * 180) game.update(1 / 20, step++ / 20);
    const stocked = game.players[0].resources.food - startFood;
    expect(stocked, 'the catch reached the store').toBeGreaterThan(0);
    expect(ledger() - startLedger).toBeCloseTo(stocked, 5);
    fisher.hp = 0;
    game.update(1 / 20, step / 20);
  });

  it('spreads a group of eight fishers over nearby banks and keeps them working', () => {
    const base = game.playerCenter(0);
    const workers: Unit[] = [];
    for (let i = 0; i < 8; i++) {
      workers.push(
        game.spawnScriptedUnit(UnitKind.WORKER, 0, base.x + (i % 3) * 1.5 - 1.5, base.z + Math.floor(i / 3) * 1.5),
      );
    }
    // A bank north of the Áspero houses: the hamlet's walls now block the headless match too, so the
    // stress group uses a bank whose neighbouring banks stay reachable after the clicked one depletes.
    const sea = [...game.resourceNodes.values()].find(
      (node) => node.kind === 'fishing' && !node.dead && node.pos.x < caralLength(30) && node.pos.z < caralLength(140),
    )!;
    game.executeCommand(
      {
        kind: 'order',
        unitIds: workers.map((worker) => worker.id),
        order: { kind: OrderKind.GATHER, entityId: sea.id },
        clear: true,
      },
      false,
    );
    const assignment = new Map<number, number>();
    for (const worker of workers) {
      const bank = worker.orderQueue[0]?.entityId;
      if (bank !== undefined) assignment.set(bank, (assignment.get(bank) ?? 0) + 1);
    }
    expect(assignment.size, 'eight fishers do not fit on one bank').toBeGreaterThanOrEqual(2);
    for (const count of assignment.values()) expect(count).toBeLessThanOrEqual(4);

    const reserveNow = (): number =>
      [...game.resourceNodes.values()]
        .filter((node) => node.kind === 'fishing' && !node.dead)
        .reduce((sum, node) => sum + node.amount, 0);
    const before = reserveNow();
    for (let i = 0; i < 20 * 90; i++) game.update(1 / 20, i / 20);
    for (const worker of workers) {
      expect(worker.dead).toBe(false);
      expect(worker.isBusy(), `worker ${worker.id} abandoned its fishing order`).toBe(true);
      if (worker.carryCountNow() > 0) {
        expect(worker.orderQueue[0]?.kind, `worker ${worker.id} idles with a load`).not.toBeUndefined();
      }
    }
    expect(reserveNow(), 'the group keeps harvesting').toBeLessThan(before);

    // Let the clicked bank run out: its fishers must spill to a bank with room, not pile on one.
    sea.amount = 0.5;
    for (let i = 0; i < 20 * 60; i++) game.update(1 / 20, 90 + i / 20);
    for (const worker of workers) {
      expect(worker.isBusy(), `worker ${worker.id} abandoned after the bank ran out`).toBe(true);
      if (worker.carryCountNow() > 0) {
        expect(worker.orderQueue[0]?.kind, `worker ${worker.id} idles with a load after depletion`).not.toBeUndefined();
      }
    }
  });
});
