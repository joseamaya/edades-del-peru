import { describe, expect, it } from 'vitest';
import { UnitKind } from '../src/core/types';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { facing, formationSlots, slotToWorld } from '../src/campaign/waveFormation';
import type { Game } from '../src/core/Game';
import type { Unit } from '../src/entities/Unit';
import { headlessMission } from './headless';

const SPACING = 1.5;

describe('wave formations', () => {
  it('puts the Andean host slingers in a screen ahead of the mass', () => {
    const ranged = [...new Array(14).fill(false), ...new Array(8).fill(true)];
    const slots = formationSlots(ranged, 'host', SPACING);
    expect(slots).toHaveLength(22);
    const screenBack = Math.max(...slots.filter((_, i) => ranged[i]).map((s) => s.depth));
    const massFront = Math.min(...slots.filter((_, i) => !ranged[i]).map((s) => s.depth));
    expect(massFront).toBeGreaterThan(screenBack);
    // The screen is loose: wider intervals than the mass.
    const screenRow = slots.filter((s, i) => ranged[i] && s.depth === 0).map((s) => s.lateral);
    expect(screenRow.length).toBeGreaterThan(1);
    expect(screenRow[1] - screenRow[0]).toBeGreaterThan(SPACING);
  });

  it('keeps every slot distinct and centred on the front', () => {
    for (const order of ['host', 'line', 'column', 'open'] as const) {
      const ranged = Array.from({ length: 17 }, (_, i) => i % 3 === 0);
      const slots = formationSlots(ranged, order, SPACING);
      const keys = new Set(slots.map((s) => `${s.lateral.toFixed(2)}:${s.depth.toFixed(2)}`));
      expect(keys.size, order).toBe(17);
      const mean = slots.reduce((sum, s) => sum + s.lateral, 0) / slots.length;
      expect(Math.abs(mean), order).toBeLessThan(SPACING);
      expect(Math.min(...slots.map((s) => s.depth)), order).toBe(0);
    }
  });

  it('shapes a line wide and a column deep', () => {
    const ranged = new Array(16).fill(false);
    const width = (order: 'line' | 'column' | 'open') => {
      const lat = formationSlots(ranged, order, SPACING).map((s) => s.lateral);
      return Math.max(...lat) - Math.min(...lat);
    };
    const depth = (order: 'line' | 'column') => Math.max(...formationSlots(ranged, order, SPACING).map((s) => s.depth));
    expect(width('line')).toBeGreaterThan(width('column') * 2);
    expect(depth('column')).toBeGreaterThan(depth('line') * 2);
    expect(width('open')).toBeGreaterThan(width('line'));
  });

  it('places the front ahead along the facing and the rear behind it', () => {
    const fwd = facing({ x: 0, z: 0 }, { x: 10, z: 0 });
    const front = slotToWorld({ x: 50, z: 50 }, fwd, { lateral: 0, depth: 0 });
    const rear = slotToWorld({ x: 50, z: 50 }, fwd, { lateral: 0, depth: 6 });
    const side = slotToWorld({ x: 50, z: 50 }, fwd, { lateral: 4, depth: 0 });
    expect(front).toEqual({ x: 50, z: 50 });
    expect(rear.x).toBeCloseTo(44);
    expect(side.x).toBeCloseTo(50);
    expect(Math.abs(side.z - 50)).toBeCloseTo(4);
  });
});

function step(game: Game, seconds: number): void {
  const n = Math.round(seconds * 30);
  for (let i = 0; i < n; i++) game.update(1 / 30, i / 30);
}

function enemyWave(game: Game, before: Set<number>): Unit[] {
  return [...game.units.values()].filter((u) => u.owner === 1 && !u.dead && !before.has(u.id));
}

describe('Yahuar Pampa: the Chanca assault in period order', () => {
  it('authors every Chanca column as a formed host with a period tactic', () => {
    const def = MISSIONS.find((m) => m.id === 'm5_yahuar_pampa')!;
    const waves = def.triggers.flatMap((t) => t.effects).filter((fx) => fx.type === 'wave' && fx.owner === 1);
    expect(waves.length).toBeGreaterThanOrEqual(3);
    const columns = waves.filter((fx) => fx.type === 'wave' && fx.units.some((u) => u.tag?.startsWith('columna_')));
    const tactics = columns.map((fx) => (fx.type === 'wave' ? fx.tactic?.kind : undefined));
    // At Carmenca they come «in fury and without order», at a run, or as a barrage out of their night camp; the west road is a
    // flanking wing, and the south-west column and the northern feint a volley.
    expect(tactics).toEqual([undefined, 'barrage', 'flank', 'volley', 'volley']);
    for (const fx of columns) {
      if (fx.type !== 'wave') continue;
      expect(fx.formation).toBe('host');
      const men = fx.units.reduce((sum, u) => sum + u.count, 0);
      // The three columns that press the city are hosts; the feint, the recruits and Urco's men are smaller.
      if (fx.units.some((u) => /^columna_(carmenca|oeste|sur)$/.test(u.tag ?? ''))) {
        expect(men).toBeGreaterThanOrEqual(20);
      }
    }
  });

  it('marches the first column as a host, opens with slings and then closes', () => {
    const game = headlessMission('m5_yahuar_pampa');
    try {
      step(game, 1);
      const before = new Set([...game.units.keys()]);
      // Clear the player's men so the barrage plays without contact; Cusi Yupanqui (protected) steps aside.
      for (const u of game.units.values()) {
        if (u.owner !== 0 || u.kind === UnitKind.WORKER) continue;
        if (u.tag === 'cusi_yupanqui') u.pos.set(300, u.pos.y, 300);
        else u.takeDamage(1e6, -1);
      }
      expect(game.mission!.runTrigger('t_columna_campo')).toBe(true);
      const wave = enemyWave(game, before);
      expect(wave).toHaveLength(34);
      const slingers = wave.filter((u) => u.kind === UnitKind.MUSKETEER);
      const mass = wave.filter((u) => u.kind === UnitKind.SOLDIER);
      const target = game.resolveMissionPoint({ dx: 183.75, dz: 187.5 });
      const ahead = (list: Unit[]) =>
        list.reduce((sum, u) => sum + Math.hypot(u.pos.x - target.x, u.pos.z - target.z), 0) / list.length;
      // At the spawn the screen stands nearer the objective than the mass.
      expect(ahead(slingers)).toBeLessThan(ahead(mass));
      expect(game.mission!.battleGroups.count).toBe(1);
      expect(game.mission!.battleGroups.phaseOf(mass[0].id)).toBe('march');

      // The host arrives on its halt line and the slingers go forward while the mass holds.
      let phase = game.mission!.battleGroups.phaseOf(mass[0].id);
      for (let t = 0; t < 80 && phase === 'march'; t++) {
        step(game, 1);
        phase = game.mission!.battleGroups.phaseOf(mass[0].id);
      }
      expect(phase).toBe('barrage');
      const held = mass.filter((u) => !u.dead).map((u) => ({ u, x: u.pos.x, z: u.pos.z }));
      step(game, 5);
      for (const { u, x, z } of held) expect(Math.hypot(u.pos.x - x, u.pos.z - z)).toBeLessThan(2.5);
      expect(slingers.some((u) => u.orderQueue.length > 0)).toBe(true);

      // After the barrage the mass charges and the group hands over.
      // On the 320 m map the charge from the halt line to the stand takes about 17 s.
      step(game, 20);
      expect(game.mission!.battleGroups.count).toBe(0);
      const moved = held.filter(({ u, x, z }) => Math.hypot(u.pos.x - x, u.pos.z - z) > 4);
      expect(moved.length).toBeGreaterThan(held.length / 2);
    } finally {
      game.dispose?.();
    }
  });

  it('keeps a formed group through save and load', () => {
    const game = headlessMission('m5_yahuar_pampa');
    try {
      step(game, 1);
      game.mission!.runTrigger('t_columna_campo');
      const save = game.mission!.toSave();
      expect(save.battleGroups).toHaveLength(1);
      expect(save.battleGroups![0].members).toHaveLength(34);
      game.mission!.applySave({ ...save, battleGroups: undefined });
      expect(game.mission!.battleGroups.count).toBe(0);
      game.mission!.applySave(save);
      expect(game.mission!.battleGroups.count).toBe(1);
    } finally {
      game.dispose?.();
    }
  });
});
