import { describe, expect, it } from 'vitest';
import { BuildingKind, CivId, Era, OrderKind, UnitKind } from '../src/core/types';
import { distance2D } from '../src/util/math';
import { headlessMission } from './headless';
import { Pathfinder } from '../src/game/Pathfinding';
import { buildingObstacle } from '../src/model/defs/buildingFootprints';

describe('building footprints', () => {
  it('sends a walker around the whole compound, not through its corner', () => {
    const nav = new Pathfinder(64, 1);
    const centre = buildingObstacle(BuildingKind.CENTER, Era.FORMATIVE, CivId.CARAL, 32, 32);
    nav.addObstacle(centre);
    // The walls stand 3.25 m from the middle on each side: the old circle left them open from 2.4 m.
    expect(nav.isWalkable(32 + 0.3 + 2.9, 32.5)).toBe(false);
    expect(nav.isWalkable(32 + 0.3 - 2.9, 32.5)).toBe(false);
    for (const point of nav.pathfind(24, 34, 41, 31)) {
      const inside = Math.abs(point.x - 32.3) < 3 && Math.abs(point.z - 32.5) < 2.2;
      expect(inside, `waypoint ${point.x},${point.z}`).toBe(false);
    }
  });

  it('keeps the round obstacle for the buildings it already covers', () => {
    expect(buildingObstacle(BuildingKind.HOUSE, Era.FORMATIVE, CivId.INCA, 5, 6)).toEqual({ x: 5, z: 6, radius: 1.2 });
    expect(buildingObstacle(BuildingKind.FARM, Era.FORMATIVE, CivId.CARAL, 0, 0).radius).toBeGreaterThan(0);
  });

  it('keeps Áspero fishers out of the communal compound on their way to the sea and back', () => {
    const game = headlessMission('m1_caral');
    const centre = [...game.buildings.values()].find((b) => b.owner === 0 && b.kind === BuildingKind.CENTER)!;
    const crew = [...game.units.values()].filter((u) => u.owner === 0 && u.kind === UnitKind.WORKER);
    const shoal = [...game.resourceNodes.values()]
      .filter((n) => n.kind === 'fishing')
      .sort((a, b) => distance2D(a.pos.x, a.pos.z, 22, 210) - distance2D(b.pos.x, b.pos.z, 22, 210))[0];
    for (const u of crew)
      game.executeCommand({
        kind: 'order',
        unitIds: [u.id],
        order: { kind: OrderKind.GATHER, entityId: shoal.id },
        clear: true,
      });
    const food = game.players[0].resources.food;
    let inside = 0;
    for (let i = 0; i < 20 * 100; i++) {
      game.update(1 / 20, i / 20);
      for (const u of crew) {
        if (Math.abs(u.pos.x - centre.pos.x - 0.3) < 3 && Math.abs(u.pos.z - centre.pos.z - 0.5) < 2.2) inside++;
      }
    }
    expect(game.players[0].resources.food, 'the catch reaches the compound').toBeGreaterThan(food);
    expect(inside, 'steps inside the walls').toBe(0);
  });

  it('leaves no closed pocket between the buildings of an opening base', () => {
    for (const id of ['m1_caral', 'm2_chavin', 'm3_moche_recuay']) {
      const game = headlessMission(id);
      const nav = game.pathfinder;
      const { x, z } = game.playerCenter(0);
      const closed: string[] = [];
      for (let dx = -14; dx <= 14; dx++) {
        for (let dz = -14; dz <= 14; dz++) {
          if (nav.isWalkable(x + dx, z + dz) && nav.componentAt(x + dx, z + dz) !== nav.mainComponent())
            closed.push(`${dx},${dz}`);
        }
      }
      expect(closed, id).toEqual([]);
      game.destroy();
    }
  });

  it('walks a caravan out of the market raised over it, without a jump, and it reaches the far one', () => {
    const game = headlessMission('m3_moche_recuay');
    game.spawnScriptedBuilding(BuildingKind.MARKET, 0, 192, 185.6);
    const far = game.spawnScriptedBuilding(BuildingKind.MARKET, 0, 236.8, 211.2)!;
    const parked = game.spawnScriptedUnit(UnitKind.WORKER, 0, 190.5, 186.5);
    const caravan = game.spawnScriptedUnit(UnitKind.CARAVAN, 0, 150, 185);
    for (const u of [parked, caravan]) {
      u.pos.x = 190.5;
      u.pos.z = 186.5;
    }
    expect(game.pathfinder.isWalkable(190.5, 186.5)).toBe(false);
    caravan.issueOrder({ kind: OrderKind.TRADE, entityId: far.id, origin: { x: 192, z: 185.6 } });
    let longest = 0;
    for (let i = 0; i < 20 * 5; i++) {
      const { x, z } = caravan.pos;
      game.update(1 / 20, i / 20);
      longest = Math.max(longest, distance2D(x, z, caravan.pos.x, caravan.pos.z));
    }
    expect(longest, 'metres in one step').toBeLessThan(0.5);
    expect(game.pathfinder.isWalkable(parked.pos.x, parked.pos.z), 'the idle worker is out').toBe(true);
    // At the far market's door, which stands further out the larger the mission raises it.
    const door = 4.4 * far.scale;
    let nearest = Infinity;
    for (let i = 0; i < 20 * 60 && nearest > door; i++) {
      game.update(1 / 20, 5 + i / 20);
      nearest = Math.min(nearest, distance2D(caravan.pos.x, caravan.pos.z, far.pos.x, far.pos.z));
    }
    expect(nearest, 'metres from the far market').toBeLessThanOrEqual(door);
    game.destroy();
  });
});
