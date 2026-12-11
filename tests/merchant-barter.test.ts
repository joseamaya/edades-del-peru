import { describe, expect, it } from 'vitest';
import { Unit, type UnitContext } from '../src/entities/Unit';
import { Era, OrderKind, UnitKind, type Resources } from '../src/core/types';
import { UNIT_ARCHETYPES, getUnitStats } from '../src/model/defs/units';
import { BUILDING_DEFS } from '../src/model/defs/buildings';
import { BuildingKind, CivId } from '../src/core/types';

/** A merchant on a flat board: the store at the origin, the trading partner 40 m east. */
function harness(food: number) {
  const resources: Resources = { food, wood: 0, silver: 0, stone: 0 };
  const store = {
    id: 1,
    kind: BuildingKind.MILL,
    pos: { x: 0, z: 0 },
    radius: 2,
    owner: 0,
    dead: false,
    constructionComplete: true,
    dropTypes: ['food', 'wood', 'stone'],
  };
  const deals: number[] = [];
  let open = true;
  const ctx = {
    getHeight: () => 0,
    findPath: (_sx: number, _sz: number, tx: number, tz: number) => [{ x: tx, z: tz }],
    findApproachPath: (_sx: number, _sz: number, tx: number, tz: number) => [{ x: tx, z: tz }],
    reachableToNode: () => true,
    isWalkable: () => true,
    isWater: () => false,
    nearestWalkable: () => null,
    unitsNear: () => [],
    enemiesNear: () => [],
    entitiesById: new Map(),
    resourceNodes: new Map(),
    buildings: new Map([[store.id, store]]),
    resolveDamage: () => {},
    spawnProjectile: () => {},
    particles: null,
    players: [{ resources }],
    getPlayer: () => ({ resources }),
    event: () => {},
    gather: () => {},
    recordHarvest: () => {},
    tradeIncome: () => {},
    barterOffer: () => (open ? { resource: 'food', amount: 50 } : null),
    barterAt: (_o: number, _h: string, _r: string, amount: number) => {
      deals.push(amount);
      return { wood: 40 };
    },
    adjustStock: (_o: number, delta: Partial<Resources>) => {
      for (const [k, v] of Object.entries(delta)) resources[k as keyof Resources] += v ?? 0;
    },
    worldSize: 128,
    period: 0,
    unitSpawn: () => false,
    techComplete: () => {},
  } as unknown as UnitContext;
  const unit = new Unit(UnitKind.MERCHANT, 0, Era.FORMATIVE, {} as never);
  unit.setContext(ctx);
  unit.pos.set(4, 0, 0);
  unit.snapToGround();
  unit.issueOrder({
    kind: OrderKind.BARTER,
    entityId: store.id,
    target: { x: 40, z: 0 },
    barter: { heritageId: 'caral_lurihuasi', stage: 'load', load: {} },
  });
  return { unit, resources, deals, close: () => (open = false) };
}

function run(unit: Unit, seconds: number): void {
  let t = 0;
  for (let elapsed = 0; elapsed < seconds; elapsed += 0.05) {
    unit.update(0.05, t);
    t += 0.05;
  }
}

describe('Caral merchant', () => {
  it('is a Caral unit of the communal store, unlocked by Intercambio Interregional', () => {
    expect(UNIT_ARCHETYPES.merchant.civs).toEqual([CivId.CARAL]);
    expect(UNIT_ARCHETYPES.merchant.requiresTech).toEqual(['caral_trade']);
    expect(BUILDING_DEFS.mill.trainable).toContain(UnitKind.MERCHANT);
    expect(getUnitStats(UnitKind.MERCHANT, Era.FORMATIVE).attack).toBe(0);
  });

  it('loads the surplus at the store, barters it and brings the goods back, trip after trip', () => {
    const { unit, resources, deals } = harness(120);
    run(unit, 2);
    expect(resources.food, 'the first load leaves the store').toBe(70);
    expect(unit.carryCountNow()).toBe(50);
    run(unit, 120);
    // Two trips paid for with 100 food; the third waits at the store until there is surplus again.
    expect(deals).toEqual([50, 50]);
    expect(resources).toMatchObject({ food: 20, wood: 80 });
    expect(unit.orderQueue[0]?.kind, 'still on the route, waiting for food').toBe(OrderKind.BARTER);
    expect(Math.hypot(unit.pos.x, unit.pos.z), 'and it waits at the store').toBeLessThan(5);
    resources.food += 50;
    run(unit, 60);
    expect(deals).toHaveLength(3);
    expect(resources.wood).toBe(120);
  });

  it('keeps the trip in the save and stops once the partner takes nothing more', () => {
    const { unit, resources, close } = harness(50);
    run(unit, 8);
    const saved = unit.toSave().orders[0];
    expect(saved.barter?.stage).toBe('go');
    expect(saved.barter?.load).toEqual({ food: 50 });
    close();
    run(unit, 90);
    expect(unit.isBusy(), 'back home with the goods, the merchant stops').toBe(false);
    expect(resources).toMatchObject({ food: 0, wood: 40 });
  });
});
