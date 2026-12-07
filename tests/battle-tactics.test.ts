import { afterEach, describe, expect, it } from 'vitest';
import { setAutoStart, type Game } from '../src/core/Game';
import { UnitKind } from '../src/core/types';
import { MISSIONS } from '../src/campaign/defs/campaign';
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

function boot(id: string): Game {
  game = headlessMission(id);
  step(game, 1);
  return game;
}

function step(g: Game, seconds: number): void {
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) g.update(DT, i * DT);
}

/** Clear the player's fighters so a tactic plays without contact; named men step far aside. */
function clearPlayer(g: Game): void {
  for (const u of g.units.values()) {
    if (u.owner !== 0 || u.dead || u.kind === UnitKind.WORKER) continue;
    if (u.tag) u.pos.set(8, u.pos.y, 8);
    else u.takeDamage(1e6, -1);
  }
}

/** Fire `trigger` and return the enemy men it brought on. */
function fire(g: Game, trigger: string): Unit[] {
  const before = new Set(g.units.keys());
  expect(g.mission!.runTrigger(trigger)).toBe(true);
  return [...g.units.values()].filter((u) => u.owner === 1 && !u.dead && !before.has(u.id));
}

/** Step until the group holding `id` reaches `phase` (or leaves it); returns the phase reached. */
function until(g: Game, id: number, phases: (string | null)[], seconds: number): string | null {
  let phase = g.mission!.battleGroups.phaseOf(id);
  for (let t = 0; t < seconds / DT && !phases.includes(phase); t++) {
    g.update(DT, t * DT);
    phase = g.mission!.battleGroups.phaseOf(id);
  }
  return phase;
}

describe('period tactics: authoring', () => {
  it('gives each tactic the wave it needs', () => {
    let tactics = 0;
    for (const def of MISSIONS) {
      for (const fx of def.triggers.flatMap((t) => t.effects)) {
        if ((fx.type !== 'wave' && fx.type !== 'reinforce') || !fx.tactic) continue;
        tactics++;
        expect(fx.formation, `${def.id}: a tactic plays a formed wave`).toBeDefined();
        const kinds = fx.units.map((u) => u.kind);
        if (fx.tactic.kind === 'hold_works') {
          expect(fx.objective, `${def.id}: a garrison holds a position`).toBe('position');
          expect(fx.type === 'wave' && fx.target, `${def.id}: a garrison does not march on a target`).toBeFalsy();
        }
        if (fx.tactic.kind === 'charge') {
          expect(
            kinds.some((k) => unitClassFor(k) === 'cavalry'),
            `${def.id}: a charge needs riders`,
          ).toBe(true);
        }
        if (fx.tactic.kind === 'volley') {
          expect(
            kinds.some((k) => unitClassFor(k) === 'ranged'),
            `${def.id}: a volley needs muskets or rifles`,
          ).toBe(true);
        }
        if (fx.type === 'wave' && fx.tactic.kind !== 'hold_works') {
          expect(fx.owner, `${def.id}: tactics drive enemy waves`).toBe(1);
          expect(fx.spawn ?? fx.target, `${def.id}: a tactic needs a march`).toBeDefined();
        }
      }
    }
    expect(tactics).toBeGreaterThanOrEqual(25);
  });
});

// Each test simulates up to a few minutes of battle headless: seconds locally, several times that on CI.
describe('period tactics: play', { timeout: 60_000 }, () => {
  it('halts the line at firing range, fires by ranks, then goes in with the bayonet', () => {
    const g = boot('m_lima_1821');
    clearPlayer(g);
    const wave = fire(g, 't_plaza');
    const riflemen = wave.filter((u) => u.kind === UnitKind.RIFLEMAN);
    const foot = wave.filter((u) => unitClassFor(u.kind) !== 'cavalry');
    expect(g.mission!.battleGroups.phaseOf(foot[0].id)).toBe('march');

    expect(until(g, foot[0].id, ['fire', null], 120)).toBe('fire');
    // Every man holds his place in a defensive stance; the ranks reload in turn.
    for (const u of wave) expect(u.combatStance, u.kind).toBe('defensivo');
    const cooldowns = new Set(riflemen.map((u) => Math.round(u.attackCooldown * 10)));
    expect(cooldowns.size, 'the rear rank starts half a reload behind').toBeGreaterThan(1);
    // Stragglers dress on their slots; then the line holds its ground while it fires.
    step(g, 3);
    const held = foot.map((u) => ({ u, x: u.pos.x, z: u.pos.z }));
    step(g, 5);
    for (const { u, x, z } of held) expect(Math.hypot(u.pos.x - x, u.pos.z - z)).toBeLessThan(2.5);

    // After the fire the line charges: the stance is loosed and the men leave the halt line.
    step(g, 9);
    expect(g.mission!.battleGroups.phaseOf(foot[0].id)).not.toBe('fire');
    for (const u of wave) expect(u.combatStance).toBe('agresivo');
    step(g, 6);
    const moved = held.filter(({ u, x, z }) => Math.hypot(u.pos.x - x, u.pos.z - z) > 4);
    expect(moved.length).toBeGreaterThan(held.length / 2);
  });

  it('sends a wing round the flank while the front pins the objective', () => {
    const g = boot('m_tarapaca');
    clearPlayer(g);
    const wave = fire(g, 't_pueblo');
    const save = g.mission!.battleGroups.toSave();
    expect(save).toHaveLength(1);
    const wing = save[0].members.filter((m) => m.wing);
    const front = save[0].members.filter((m) => !m.wing);
    // A third of the wave, riders first.
    expect(wing.length).toBe(Math.round(wave.length * 0.35));
    expect(wing.filter((m) => m.mounted)).toHaveLength(wave.filter((u) => unitClassFor(u.kind) === 'cavalry').length);
    const { target, fwd } = save[0];
    const side = (id: number) => {
      const u = g.units.get(id)!;
      return (u.pos.x - target.x) * -fwd.z + (u.pos.z - target.z) * fwd.x;
    };
    const mean = (list: { id: number }[], f: (id: number) => number) =>
      list.reduce((s, m) => s + f(m.id), 0) / list.length;

    expect(until(g, front[0].id, ['fire', 'shock', null], 120)).not.toBe('march');
    // While the front fires from its halt line, the wing stands well out to the side of the objective.
    const phase = until(g, front[0].id, ['shock', null], 60);
    expect(phase === 'shock' || phase === null).toBe(true);
    expect(Math.abs(mean(wing, side))).toBeGreaterThan(Math.abs(mean(front, side)) + 10);
  });

  it('trots the squadron to its launch line, gallops and strikes once on contact', () => {
    const g = boot('m8_independencia');
    clearPlayer(g);
    const riders = fire(g, 't_wave_1');
    const save = g.mission!.battleGroups.toSave()[0];
    expect(save.tactic.kind).toBe('charge');
    // A foot soldier waits on the Junín ground for the charge.
    const target = save.target;
    const foe = g.spawnScriptedUnit(UnitKind.SOLDIER, 0, target.x, target.z);
    foe.maxHp = foe.hp = 1e5;
    const blows: { from: number; dmg: number }[] = [];
    const take = foe.takeDamage.bind(foe);
    foe.takeDamage = (dmg: number, from?: number) => {
      blows.push({ from: from ?? -1, dmg });
      take(dmg, from);
    };
    // The trot: the squadron keeps to less than its full pace on the way to the launch line.
    for (const u of riders) expect(u.moveSpeedLimit!).toBeLessThan(u.stats.speed);

    expect(until(g, riders[0].id, ['shock', null], 120)).toBe('shock');
    // The gallop: no limit on the pace.
    for (const u of riders) expect(u.moveSpeedLimit).toBeNull();
    until(g, riders[0].id, [null], 20);
    // The first blow from each rider that reached the soldier carries the weight of the horse.
    const first = new Map<number, number>();
    for (const b of blows) if (!first.has(b.from)) first.set(b.from, b.dmg);
    const shocked = riders.filter((u) => (first.get(u.id) ?? 0) >= u.stats.attack * 1.5 - 0.01);
    expect(shocked.length).toBeGreaterThan(0);
    for (const u of shocked) {
      // ...and only the first.
      expect(blows.filter((b) => b.from === u.id && b.dmg >= u.stats.attack * 1.5 - 0.01)).toHaveLength(1);
    }
  });

  it('keeps a garrison on its works in a defensive stance', () => {
    const g = boot('m7_tupac_amaru');
    const garrison = fire(g, 't_sangarara');
    expect(garrison.length).toBeGreaterThan(0);
    expect(g.mission!.battleGroups.count).toBe(0);
    for (const u of garrison) {
      expect(u.combatStance).toBe('defensivo');
      // The leash anchors on his place on the works, not where he spawned.
      const goal = u.orderQueue[0]?.target;
      expect(goal).toBeDefined();
      expect(u.leashOrigin).toEqual({ x: goal!.x, z: goal!.z });
    }
  });

  it('keeps the wing and the riders through save and load', () => {
    const g = boot('m_tarapaca');
    fire(g, 't_pueblo');
    const save = g.mission!.toSave();
    const members = save.battleGroups![0].members;
    expect(members.some((m) => m.wing)).toBe(true);
    expect(members.some((m) => m.mounted)).toBe(true);
    g.mission!.applySave({ ...save, battleGroups: undefined });
    expect(g.mission!.battleGroups.count).toBe(0);
    g.mission!.applySave(save);
    const back = g.mission!.battleGroups.toSave()[0];
    expect(back.tactic.kind).toBe('flank');
    expect(back.members.filter((m) => m.wing)).toHaveLength(members.filter((m) => m.wing).length);
  });
});
