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
    const wave = fire(g, 't_tiroteo');
    const shooters = wave.filter((u) => u.kind === UnitKind.MUSKETEER);
    const foot = wave.filter((u) => unitClassFor(u.kind) !== 'cavalry');
    expect(g.mission!.battleGroups.phaseOf(foot[0].id)).toBe('march');

    expect(until(g, foot[0].id, ['fire', null], 120)).toBe('fire');
    // Every man holds his place in a defensive stance; the ranks reload in turn.
    for (const u of wave) expect(u.combatStance, u.kind).toBe('defensivo');
    const cooldowns = new Set(shooters.map((u) => Math.round(u.attackCooldown * 10)));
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
    const g = boot('m_cusco_1536');
    // Past the assault, which an army of none would lose on the spot.
    g.mission!.runTrigger('t_acto2');
    clearPlayer(g);
    const wave = fire(g, 't_maiz_0');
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

    expect(until(g, front[0].id, ['fire', null], 120)).not.toBe('march');
    // While the front fires from its halt line, the wing stands well out to the side of the objective.
    expect(until(g, front[0].id, [null], 60)).toBeNull();
    expect(Math.abs(mean(wing, side))).toBeGreaterThan(Math.abs(mean(front, side)) + 5);
  });

  it('trots the squadron to its launch line, then gallops in and hands it over', () => {
    const g = boot('m8_independencia');
    clearPlayer(g);
    const riders = fire(g, 't_canterac');
    const save = g.mission!.battleGroups.toSave()[0];
    expect(save.tactic.kind).toBe('charge');
    // The trot: the squadron keeps to less than its full pace on the way to the launch line.
    for (const u of riders) expect(u.moveSpeedLimit!).toBeLessThan(u.stats.speed);
    // At the launch line the group hands the squadron over at the gallop: no pace limit, the charge builds.
    expect(until(g, riders[0].id, [null], 120)).toBeNull();
    for (const u of riders.filter((r) => !r.dead)) expect(u.moveSpeedLimit).toBeNull();
    step(g, 2);
    expect(Math.max(...riders.map((u) => u.chargeRun))).toBeGreaterThan(0);
  });

  it('keeps a garrison on its works in a defensive stance', () => {
    const g = boot('m7_tupac_amaru');
    const garrison = fire(g, 't_atacar');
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

  it('breaks a wave that has lost half its men, runs it home and rallies it there', () => {
    const g = boot('m_lima_1821');
    clearPlayer(g);
    const wave = fire(g, 't_tiroteo');
    const home = {
      x: wave.reduce((s, u) => s + u.pos.x, 0) / wave.length,
      z: wave.reduce((s, u) => s + u.pos.z, 0) / wave.length,
    };
    step(g, 6);
    expect(g.mission!.battleGroups.moraleOf(wave[0].id)).toBe('standing');
    // Lose one short of half: the wave still stands.
    const half = Math.floor(wave.length / 2);
    for (const u of wave.slice(0, half - 1)) u.takeDamage(1e6, -1);
    step(g, 1);
    const left = wave.slice(half - 1);
    expect(g.mission!.battleGroups.moraleOf(left[0].id)).toBe('standing');
    // The man that makes it half breaks it: the survivors leave the formed group and run back.
    left[0].takeDamage(1e6, -1);
    step(g, 1);
    const survivors = left.slice(1);
    expect(g.mission!.battleGroups.moraleOf(survivors[0].id)).toBe('routed');
    expect(g.mission!.battleGroups.phaseOf(survivors[0].id)).toBeNull();
    for (const u of survivors) {
      expect(u.routed).toBe(true);
      const goal = u.orderQueue[0]?.target;
      expect(goal && Math.hypot(goal.x - home.x, goal.z - home.z)).toBeLessThan(6);
    }
    // The officers rally it at home: the men fight again, but only to hold their ground there.
    step(g, 26);
    expect(g.mission!.battleGroups.moraleOf(survivors[0].id)).toBeNull();
    for (const u of survivors.filter((x) => !x.dead)) {
      expect(u.routed).toBe(false);
      expect(u.combatStance).toBe('defensivo');
      expect(Math.hypot(u.leashOrigin!.x - home.x, u.leashOrigin!.z - home.z)).toBeLessThan(6);
    }
  });

  it('goes after the army that moved on from the ground a pressing wave was sent to', () => {
    // Regression: the host of Chimu stood in the empty valley, 22 m behind the army and out of its sight, and
    // the goal of breaking it stayed open for good.
    const g = boot('m6_chimu_inca');
    clearPlayer(g);
    const wave = fire(g, 't_valle');
    const valley = { x: 138, z: 84 };
    const toValley = (u: Unit) => Math.hypot(u.pos.x - valley.x, u.pos.z - valley.z);
    step(g, 60);
    expect(wave.every((u) => toValley(u) < 12)).toBe(true);
    const prince = [...g.units.values()].find((u) => u.tag === 'tupac_yupanqui')!;
    prince.pos.set(valley.x, prince.pos.y, valley.z - 22);
    const hp = prince.hp;
    step(g, 12);
    expect(prince.hp).toBeLessThan(hp);
  });

  it('leaves a company called off its attack a body that can break', () => {
    // Regression: the Lautaro, told to turn back in Arica, lost its morale with its attack and fought to a man.
    const g = boot('m9_guerra_pacifico');
    clearPlayer(g);
    const groups = g.mission!.battleGroups;
    const wave = fire(g, 't_lautaro').filter((u) => u.tag === 'lautaro');
    expect(wave.length).toBe(12);
    step(g, 2);
    expect(g.mission!.runTrigger('t_chinchorro')).toBe(true);
    expect(groups.moraleOf(wave[0].id)).toBe('standing');
    for (const u of wave.slice(0, 6)) u.takeDamage(1e6, -1);
    step(g, 1);
    expect(groups.moraleOf(wave[6].id)).toBe('routed');
  });

  it('lets a broken company that is called away rally where it is sent', () => {
    const g = boot('m9_guerra_pacifico');
    clearPlayer(g);
    const groups = g.mission!.battleGroups;
    const wave = fire(g, 't_lautaro').filter((u) => u.tag === 'lautaro');
    expect(wave.length).toBe(12);
    step(g, 2);
    for (const u of wave.slice(0, 6)) u.takeDamage(1e6, -1);
    step(g, 1);
    const left = wave.slice(6);
    expect(left.every((u) => u.routed)).toBe(true);
    groups.callOff(
      left.map((u) => u.id),
      { x: 190, z: 146 },
    );
    step(g, 26);
    expect(left.some((u) => u.routed)).toBe(false);
    expect(left.every((u) => u.combatStance === 'defensivo')).toBe(true);
  });

  it('keeps a broken wave broken through save and load', () => {
    const g = boot('m_lima_1821');
    clearPlayer(g);
    const wave = fire(g, 't_tiroteo');
    for (const u of wave.slice(0, Math.ceil(wave.length / 2))) u.takeDamage(1e6, -1);
    step(g, 1);
    const save = g.mission!.toSave();
    expect(save.waveBodies?.[0].routedFor).not.toBeNull();
    g.mission!.applySave({ ...save, waveBodies: undefined });
    expect(g.mission!.battleGroups.moraleOf(wave[wave.length - 1].id)).toBeNull();
    g.mission!.applySave(save);
    expect(g.mission!.battleGroups.moraleOf(wave[wave.length - 1].id)).toBe('routed');
  });

  it('keeps a body in reserve until its word, through save and load, or until it is attacked in earnest', () => {
    const g = boot('m6b_guerra_civil');
    clearPlayer(g);
    const men = fire(g, 't_dia_formado');
    const of = (tag: string) => men.filter((u) => u.tag === tag);
    const groups = g.mission!.battleGroups;
    const [reserve, flank] = [of('reserva'), of('flanco')];
    const stood = reserve.map((u) => ({ x: u.pos.x, z: u.pos.z }));
    step(g, 12);
    expect(groups.phaseOf(reserve[0]!.id)).toBe('wait');
    reserve.forEach((u, i) => expect(Math.hypot(u.pos.x - stood[i]!.x, u.pos.z - stood[i]!.z)).toBeLessThan(2));

    groups.applySave(JSON.parse(JSON.stringify(groups.toSave())));
    expect(groups.phaseOf(reserve[0]!.id)).toBe('wait');
    expect(groups.phaseOf(flank[0]!.id)).toBe('wait');
    groups.release(flank[0]!.id);
    expect(groups.phaseOf(flank[0]!.id), 'the word is given to one body').toBe('march');
    expect(groups.phaseOf(reserve[0]!.id)).toBe('wait');

    // One man struck is a skirmish; a third of them is an attack.
    reserve[0]!.takeDamage(1, -1);
    step(g, 1);
    expect(groups.phaseOf(reserve[1]!.id)).toBe('wait');
    for (const u of reserve.slice(0, Math.ceil(reserve.length / 3))) u.takeDamage(1, -1);
    step(g, 1);
    expect(groups.phaseOf(reserve[1]!.id)).toBeNull();
    expect(reserve.some((u) => u.orderQueue.length > 0)).toBe(true);
  });

  it('brings a beaten captain back to Huáscar even when a last blow falls on his way', () => {
    const g = boot('m6b_guerra_civil');
    clearPlayer(g);
    const titu = fire(g, 't_dia_formado').find((u) => u.tag === 'titu_atauchi')!;
    const lord = [...g.units.values()].find((u) => u.tag === 'huascar')!;
    const away = () => Math.hypot(titu.pos.x - lord.pos.x, titu.pos.z - lord.pos.z);
    step(g, 14);
    const start = away();
    titu.hp = titu.maxHp * 0.3;
    step(g, 1);
    titu.takeDamage(999, -1);
    expect(titu.beaten).toBe(true);
    step(g, 40);
    expect(start).toBeGreaterThan(20);
    expect(away()).toBeLessThan(12);
  });

  it('heals at the dry grass only the men who fell back to it', () => {
    const g = boot('m6b_guerra_civil');
    const m = g.mission!;
    const men = [...g.units.values()].filter((u) => u.owner === 0 && u.kind === UnitKind.SOLDIER);
    const grass = m.resolvePoint(m.def.objectives.find((o) => o.id === 'a2_pajonal')!.pos!);
    men.forEach((u, i) => {
      u.hp = 5;
      u.pos.x = grass.x + (i % 2 ? 60 : 0);
      u.pos.z = grass.z;
    });
    m.runTrigger('t_pajonal');
    expect(men.length).toBeGreaterThan(10);
    men.forEach((u, i) => expect(u.hp).toBe(i % 2 ? 5 : u.maxHp));
  });

  it('keeps the wing and the riders through save and load', () => {
    const g = boot('m_cusco_1536');
    fire(g, 't_maiz_0');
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
