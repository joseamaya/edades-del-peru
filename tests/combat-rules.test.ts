import { afterEach, describe, expect, it } from 'vitest';
import { setAutoStart, type Game } from '../src/core/Game';
import { OrderKind, UnitKind } from '../src/core/types';
import { FLANK_BONUS, REAR_BONUS, flankMultiplier } from '../src/game/combat';
import { headlessMission } from './headless';

const DT = 1 / 30;
let game: Game | null = null;

afterEach(() => {
  game?.destroy();
  game = null;
  setAutoStart(true);
});

function step(g: Game, seconds: number): void {
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) g.update(DT, i * DT);
}

describe('flank and rear', () => {
  // The target stands at the origin facing +X (yaw 0).
  const at = { x: 0, z: 0 };
  it('leaves a blow from the front as it is', () => {
    expect(flankMultiplier(0, at, { x: 5, z: 0 }, false)).toBe(1);
    expect(flankMultiplier(0, at, { x: 5, z: 2 }, false)).toBe(1);
  });

  it('adds the flank bonus from the side and the rear bonus from behind', () => {
    expect(flankMultiplier(0, at, { x: 0, z: 5 }, false)).toBeCloseTo(1 + FLANK_BONUS);
    expect(flankMultiplier(0, at, { x: 0, z: -5 }, false)).toBeCloseTo(1 + FLANK_BONUS);
    expect(flankMultiplier(0, at, { x: -5, z: 0 }, false)).toBeCloseTo(1 + REAR_BONUS);
  });

  it('gives shots half the bonus', () => {
    expect(flankMultiplier(0, at, { x: 0, z: 5 }, true)).toBeCloseTo(1 + FLANK_BONUS / 2);
    expect(flankMultiplier(0, at, { x: -5, z: 0 }, true)).toBeCloseTo(1 + REAR_BONUS / 2);
  });

  it('follows the facing round the circle', () => {
    // Facing +Z (yaw π/2): +Z is the front, -Z the rear, ±X the flanks.
    const yaw = Math.PI / 2;
    expect(flankMultiplier(yaw, at, { x: 0, z: 5 }, false)).toBe(1);
    expect(flankMultiplier(yaw, at, { x: 0, z: -5 }, false)).toBeCloseTo(1 + REAR_BONUS);
    expect(flankMultiplier(yaw, at, { x: 5, z: 0 }, false)).toBeCloseTo(1 + FLANK_BONUS);
    // Wrapping past ±π lands in the same arcs.
    expect(flankMultiplier(Math.PI, at, { x: 5, z: 0.01 }, false)).toBeCloseTo(1 + REAR_BONUS);
  });

  /** The first blow a soldier lands on a soldier that faces +X, from in front or behind. */
  const blowFrom = (behind: boolean, tag?: string): number => {
    const g = game!;
    const c = g.playerCenter(1);
    const x = c.x + 30;
    const z = c.z + 30;
    const target = g.spawnScriptedUnit(UnitKind.SOLDIER, 0, x, z);
    if (tag) target.tag = tag;
    target.setCombatStance('pasivo');
    target.maxHp = target.hp = 1e5;
    target.yaw = target.targetYaw = 0;
    const attacker = g.spawnScriptedUnit(UnitKind.SOLDIER, 1, behind ? x - 1.2 : x + 1.2, z);
    const blows: number[] = [];
    const take = target.takeDamage.bind(target);
    target.takeDamage = (dmg: number, from?: number) => {
      if (from === attacker.id) blows.push(dmg);
      take(dmg, from);
    };
    attacker.issueOrder({ kind: OrderKind.ATTACK, entityId: target.id });
    for (let i = 0; i < 120 && blows.length === 0; i++) {
      target.yaw = target.targetYaw = 0;
      g.update(DT, i * DT);
    }
    target.takeDamage(1e9, -1);
    attacker.takeDamage(1e9, -1);
    return blows[0];
  };

  it('strikes harder from behind in the game', () => {
    game = headlessMission('m8_independencia');
    step(game, 1);
    const front = blowFrom(false);
    const rear = blowFrom(true);
    expect(front).toBeGreaterThan(0);
    expect(rear / front).toBeCloseTo(1 + REAR_BONUS, 1);
  });

  it('never takes a named commander from behind: his guard closes round him', () => {
    game = headlessMission('m8_independencia');
    step(game, 1);
    expect(blowFrom(true, 'commander') / blowFrom(false, 'commander')).toBeCloseTo(1, 1);
  });
});

describe('the charge', () => {
  it("lands a rider's first blow after a gallop harder, and only the first", () => {
    game = headlessMission('m8_independencia');
    step(game, 1);
    const g = game;
    const c = g.playerCenter(1);
    const target = g.spawnScriptedUnit(UnitKind.SOLDIER, 0, c.x + 30, c.z + 30);
    target.setCombatStance('pasivo');
    target.maxHp = target.hp = 1e5;
    const rider = g.spawnScriptedUnit(UnitKind.CAVALRY, 1, c.x + 30, c.z + 50);
    const blows: number[] = [];
    const take = target.takeDamage.bind(target);
    target.takeDamage = (dmg: number, from?: number) => {
      if (from === rider.id) blows.push(dmg);
      take(dmg, from);
    };
    rider.issueOrder({ kind: OrderKind.ATTACK, entityId: target.id });
    for (let i = 0; i < 30 * 30 && blows.length < 3; i++) {
      // Keep the soldier facing the rider so only the charge differs between the blows.
      target.yaw = target.targetYaw = Math.atan2(rider.pos.z - target.pos.z, rider.pos.x - target.pos.x);
      g.update(DT, i * DT);
    }
    expect(blows.length).toBeGreaterThanOrEqual(3);
    expect(blows[0] / blows[1]).toBeGreaterThan(1.3);
    expect(blows[2]).toBeCloseTo(blows[1], 3);
    expect(rider.chargeRun).toBe(0);
  });
});
