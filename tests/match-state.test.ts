import { describe, expect, it } from 'vitest';
import { MatchState } from '../src/game/MatchState';
import { Era, UnitKind, type PlayerState, type Resources, type Team } from '../src/core/types';
import { Unit } from '../src/entities/Unit';

const stock = (food = 0, wood = 0, silver = 0, stone = 0): Resources => ({ food, wood, silver, stone });

function player(id: number, team: number, resources: Resources): PlayerState {
  return { id, team: team as Team, resources } as unknown as PlayerState;
}

function unitAt(owner: number, x: number, z: number, id: number): Unit {
  const u = new Unit(UnitKind.SOLDIER, owner, Era.FORMATIVE, {} as never, id);
  u.pos.set(x, 0, z);
  return u;
}

describe('MatchState', () => {
  it('spends only a cost the stock covers, and reports what is missing', () => {
    const match = new MatchState();
    match.players = [player(0, 0, stock(100, 50))];

    expect(match.missingResources(0, { food: 60, wood: 80 })).toEqual([{ resource: 'wood', missing: 30 }]);
    expect(match.canAfford(0, { food: 60, wood: 80 })).toBe(false);
    expect(match.spendResource(0, stock(60, 80))).toBe(false);
    expect(match.players[0].resources).toEqual(stock(100, 50));

    expect(match.spendResource(0, stock(60, 20))).toBe(true);
    match.addResource(0, stock(0, 0, 5));
    expect(match.players[0].resources).toEqual(stock(40, 30, 5));
  });

  it('keeps a monotonic harvest ledger that survives a save round trip', () => {
    const match = new MatchState();
    match.recordHarvest(0, 'fishing', 12);
    match.recordHarvest(0, 'fishing', 0);
    match.recordHarvest(0, 'fishing', 8);
    match.recordHarvest(1, 'tree', 5);

    const restored = new MatchState();
    restored.restoreHarvested(match.harvestedSave());
    expect(restored.harvestedBy(0, 'fishing')).toBe(20);
    expect(restored.harvestedBy(1, 'tree')).toBe(5);
    expect(restored.harvestedBy(1, 'fishing')).toBe(0);
  });

  it('finds nearby units and only other teams as enemies', () => {
    const match = new MatchState();
    match.players = [player(0, 0, stock()), player(1, 1, stock()), player(2, 0, stock())];
    const own = unitAt(0, 0, 0, 1);
    const ally = unitAt(2, 2, 0, 2);
    const enemy = unitAt(1, 3, 0, 3);
    const far = unitAt(1, 40, 0, 4);
    for (const u of [own, ally, enemy, far]) match.units.set(u.id, u);
    match.rebuildSpatial();

    expect(
      match
        .unitsNear(0, 0, 5)
        .map((u) => u.id)
        .sort(),
    ).toEqual([1, 2, 3]);
    expect(match.enemiesNear(0, 0, 5, 0).map((u) => u.id)).toEqual([3]);

    enemy.dead = true;
    match.rebuildSpatial();
    expect(match.enemiesNear(0, 0, 5, 0)).toEqual([]);
  });

  it('seeds the RNG from the map seed, so the same seed hashes the same', () => {
    const a = new MatchState();
    const b = new MatchState();
    a.seed(1234);
    b.seed(1234);
    expect(a.rng.float()).toBe(b.rng.float());
    expect(a.stateHash()).toBe(b.stateHash());
    b.rng.float();
    expect(a.stateHash()).not.toBe(b.stateHash());
  });
});
