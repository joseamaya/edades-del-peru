import { afterEach, describe, expect, it } from 'vitest';
import { setAutoStart, type Game } from '../src/core/Game';
import { CivId, Era, UnitKind } from '../src/core/types';
import { periodOrders, periodSlots } from '../src/game/periodFormations';
import { unitClassFor } from '../src/model/defs/units';
import type { Unit } from '../src/entities/Unit';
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

describe("the player's period orders", () => {
  it('offers each side the orders it fought in', () => {
    expect(periodOrders(CivId.INCA, Era.VICEROYALTY)).toEqual(['host']);
    expect(periodOrders(CivId.MOCHE, Era.REGIONAL_STATES)).toEqual(['host']);
    expect(periodOrders(CivId.HUESTE_INDIANA, Era.VICEROYALTY)).toEqual(['column']);
    expect(periodOrders(CivId.PATRIOTAS, Era.REPUBLIC)).toEqual(['firing_line', 'column']);
    expect(periodOrders(CivId.REPUBLIC, Era.REPUBLIC)).toEqual(['open', 'firing_line']);
    expect(periodOrders(CivId.INCA, Era.REPUBLIC)).toEqual(['host', 'firing_line']);
  });

  it('puts the shooters at the centre of a firing line and the riders on its wings', () => {
    const kinds = [
      UnitKind.SOLDIER,
      UnitKind.SOLDIER,
      UnitKind.SOLDIER,
      UnitKind.SOLDIER,
      UnitKind.MUSKETEER,
      UnitKind.MUSKETEER,
      UnitKind.MUSKETEER,
      UnitKind.MUSKETEER,
      UnitKind.CAVALRY,
      UnitKind.CAVALRY,
    ];
    const slots = periodSlots(kinds, 'firing_line', 1.5);
    const foot = slots.filter((_, i) => unitClassFor(kinds[i]) !== 'cavalry');
    const shooters = slots.filter((_, i) => unitClassFor(kinds[i]) === 'ranged');
    const bayonets = slots.filter((_, i) => kinds[i] === UnitKind.SOLDIER);
    const riders = slots.filter((_, i) => kinds[i] === UnitKind.CAVALRY);
    // Two ranks.
    expect(new Set(foot.map((s) => s.depth)).size).toBe(2);
    // The shooters hold the centre; the bayonets the ends.
    const widest = (list: typeof slots) => Math.max(...list.map((s) => Math.abs(s.lateral)));
    expect(widest(shooters)).toBeLessThan(widest(bayonets));
    // A rider on each wing, beyond the end of the foot.
    expect(riders.map((s) => Math.sign(s.lateral)).sort()).toEqual([-1, 1]);
    for (const r of riders) expect(Math.abs(r.lateral)).toBeGreaterThan(widest(foot));
  });

  it('forms riders alone as a two-rank squadron', () => {
    const slots = periodSlots(new Array(6).fill(UnitKind.CAVALRY), 'column', 2);
    expect(new Set(slots.map((s) => s.depth)).size).toBe(2);
  });

  it('cycles the box, the period orders, the line and dispersed order', () => {
    game = headlessMission('m8_independencia');
    const seen = [game.formationPreset as string];
    for (let i = 0; i < 5; i++) {
      game.cycleFormation();
      seen.push(game.formationPreset);
    }
    expect(seen).toEqual(['box', 'firing_line', 'column', 'line', 'dispersed', 'box']);
  });

  it('marches the men into the firing line, front on the clicked point', () => {
    game = headlessMission('m8_independencia');
    step(game, 1);
    const g = game;
    const c = g.playerCenter(0);
    const men: Unit[] = [];
    for (let i = 0; i < 4; i++) men.push(g.spawnScriptedUnit(UnitKind.SOLDIER, 0, c.x + 10 + i * 1.5, c.z + 10));
    for (let i = 0; i < 4; i++) men.push(g.spawnScriptedUnit(UnitKind.MUSKETEER, 0, c.x + 10 + i * 1.5, c.z + 12));
    g.selectUnits(men.map((u) => u.id));
    g.formationPreset = 'firing_line';
    const goal = { x: c.x + 10, z: c.z + 30 };
    g.commandMoveToWorld(goal.x, goal.z);
    step(g, 20);
    // Facing +z: depth is how far behind the clicked point a man stands; two ranks, the front on the point.
    const depths = men.map((u) => goal.z - u.pos.z);
    expect(Math.min(...depths)).toBeLessThan(1.5);
    expect(Math.max(...depths)).toBeLessThan(4);
    const centre = (list: Unit[]) => Math.max(...list.map((u) => Math.abs(u.pos.x - goal.x)));
    expect(centre(men.slice(4))).toBeLessThan(centre(men.slice(0, 4)));
  });
});

describe('fire by ranks', () => {
  it('halts the men, faces the enemy and puts the rear half of the shooters half a reload behind', () => {
    game = headlessMission('m8_independencia');
    step(game, 1);
    const g = game;
    const c = g.playerCenter(0);
    const front = [0, 1, 2].map((i) => g.spawnScriptedUnit(UnitKind.MUSKETEER, 0, c.x + 10 + i * 1.5, c.z + 12));
    const rear = [0, 1, 2].map((i) => g.spawnScriptedUnit(UnitKind.MUSKETEER, 0, c.x + 10 + i * 1.5, c.z + 10));
    const pike = g.spawnScriptedUnit(UnitKind.SOLDIER, 0, c.x + 6, c.z + 11);
    const foe = g.spawnScriptedUnit(UnitKind.SOLDIER, 1, c.x + 12, c.z + 60);
    foe.setCombatStance('pasivo');
    const all = [...front, ...rear, pike];
    for (const u of all) u.issueOrder({ kind: 'move', target: { x: c.x - 20, z: c.z } } as never);
    expect(g.executeCommand({ kind: 'volley', unitIds: all.map((u) => u.id) })).toBe(true);
    for (const u of all) {
      expect(u.orderQueue).toHaveLength(0);
      expect(u.combatStance).toBe('defensivo');
      expect(u.targetYaw).toBeCloseTo(Math.atan2(foe.pos.z - u.pos.z, foe.pos.x - u.pos.x), 0);
    }
    for (const u of front) expect(u.attackCooldown).toBe(0);
    for (const u of rear) expect(u.attackCooldown).toBeCloseTo(u.stats.attackSpeed / 2);
  });

  it('leaves a selection with no shooters as it was', () => {
    game = headlessMission('m8_independencia');
    step(game, 1);
    const c = game.playerCenter(0);
    const pike = game.spawnScriptedUnit(UnitKind.SOLDIER, 0, c.x + 6, c.z + 11);
    expect(game.executeCommand({ kind: 'volley', unitIds: [pike.id] })).toBe(false);
    expect(pike.combatStance).not.toBe('defensivo');
  });
});
