import { describe, expect, it } from 'vitest';
import { OrderKind, UnitKind, type CombatStance } from '../src/core/types';
import type { Unit } from '../src/entities/Unit';
import { headlessMission } from './headless';

/**
 * A post left without orders, on the real battle loop: the shots fly and land as in the game, so whoever is hit has
 * to learn from the projectile itself who fired it.
 */
function post(foes: UnitKind[], distance: number, stance: CombatStance = 'agresivo') {
  const game: any = headlessMission('m3_moche_recuay');
  game.mission.def = { ...game.mission.def, triggers: [] };
  const road = game.mission.def.objectives.find((o: any) => o.id === 'a3_ruta').nodes[1];
  const at = game.resolveMissionPoint(road);
  const spawn = (kind: UnitKind, owner: number, x: number, z: number): Unit =>
    game.spawnScriptedUnit(kind, owner, at.x + x, at.z + z);
  const mine = Array.from({ length: 12 }, (_, i) =>
    spawn(UnitKind.MOCHE_WARRIOR, 0, -6 + (i % 6) * 2.4, 4 + Math.floor(i / 6) * 2.5),
  );
  for (const u of mine) u.setCombatStance(stance);
  const enemies = foes.map((kind, i) => spawn(kind, 1, 6 + distance, 4 + i * 1.5));
  const run = (seconds: number, until = () => false) => {
    for (let i = 0; i < seconds * 10 && !until(); i++) game.update(0.1, i);
  };
  return { at, mine, enemies, run, standing: (units: Unit[]) => units.filter((u) => !u.dead).length };
}

const SLINGERS = [UnitKind.MUSKETEER, UnitKind.MUSKETEER, UnitKind.MUSKETEER];

describe('a post left without orders', () => {
  it('goes after the slingers that wear it down from beyond its sight', () => {
    const { at, mine, enemies, run, standing } = post(SLINGERS, 20);
    for (const u of enemies) u.issueOrder({ kind: OrderKind.ATTACK_MOVE, target: { x: at.x, z: at.z + 4 } });
    run(60, () => standing(enemies) === 0);
    expect(standing(enemies), 'three slingers do not beat twelve warriors').toBe(0);
    expect(standing(mine)).toBeGreaterThanOrEqual(8);
  });

  it('answers a blow on a comrade, but only from beside him and at whoever struck', () => {
    const { mine, enemies, run } = post([UnitKind.MUSKETEER, UnitKind.MUSKETEER], 12);
    for (const u of enemies) u.setCombatStance('pasivo');
    run(1);
    expect(mine.every((u) => u.orderQueue.length === 0)).toBe(true);
    const front = mine[5]!;
    front.takeDamage(1, enemies[1]!.id);
    run(0.3);
    const answering = mine.filter((u) => u.orderQueue[0]?.kind === OrderKind.ATTACK);
    expect(answering.length).toBeGreaterThan(3);
    for (const u of answering) expect(u.orderQueue[0]!.entityId).toBe(enemies[1]!.id);
    expect(mine[0]!.orderQueue, 'the far end of the line keeps its place').toHaveLength(0);
  });

  it('keeps a unit on the order it was given', () => {
    const { at, mine, enemies, run } = post([UnitKind.MUSKETEER], 12);
    enemies[0]!.setCombatStance('pasivo');
    const marching = mine[4]!;
    marching.issueOrder({ kind: OrderKind.MOVE, target: { x: at.x - 20, z: at.z + 4 } });
    mine[5]!.takeDamage(1, enemies[0]!.id);
    run(0.3);
    expect(marching.orderQueue[0]?.kind).toBe(OrderKind.MOVE);
  });

  it('does not draw a unit told to hold its post further than a blow of its own would', () => {
    const { mine, enemies, run } = post([UnitKind.MUSKETEER], 11, 'defensivo');
    enemies[0]!.setCombatStance('pasivo');
    run(0.2);
    mine[5]!.takeDamage(1, enemies[0]!.id);
    run(0.3);
    expect(mine[2]!.orderQueue, 'too far from its post').toHaveLength(0);
  });

  it('leaves a gun on the target its crew was given', () => {
    const { mine, enemies, run } = post([UnitKind.ARTILLERY, UnitKind.ARTILLERY], 60);
    const gun = enemies[0]!;
    run(0.3);
    gun.takeDamage(1, mine[5]!.id);
    run(0.3);
    for (const g of enemies) expect(g.orderQueue).toHaveLength(0);
  });

  it('ignores a blow with nobody behind it', () => {
    const { mine, run } = post([], 0);
    mine[5]!.takeDamage(1, -1);
    run(0.3);
    expect(mine.every((u) => u.orderQueue.length === 0)).toBe(true);
  });
});
