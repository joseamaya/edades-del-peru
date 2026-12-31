import { afterEach, describe, expect, it } from 'vitest';
import { setAutoStart } from '../src/core/Game';
import { LIMA_1821_GATE } from '../src/model/defs/lima1821Valley';
import { limaBot, type LimaPlan } from './lima-1821-bot';
import { headlessMission } from './headless';
import { trial, winsAt } from './trial';

let game: any = null;

/** Plays until the mission ends, `stop` says so or `seconds` go by. */
function play(plan: LimaPlan, stop?: (state: (id: string) => string) => boolean, seconds = 1500) {
  game = headlessMission('m_lima_1821');
  // The headless terrain has no ground wear to clear when the site changes phase.
  game.terrain.clearWear = () => {};
  const bot = limaBot(
    game,
    plan,
    (id) => game.mission.signal(id),
    () => game.setVisitedHeritage(['lima_plaza']),
  );
  let clock = 0;
  for (let s = 0; s < seconds && !game.mission.ended && !stop?.(bot.state); s++) {
    if (s % 2 === 0) bot.think();
    for (let i = 0; i < 20 && !game.mission.ended; i++) game.update(1 / 20, (clock += 1 / 20));
  }
  return { bot, minutes: clock / 60 };
}

const living = (tag: string): any[] => [...game.units.values()].filter((u: any) => u.tag === tag && !u.dead);
const stores = () => game.mission.getObjectiveProgress('a1_hambre').current as number;

afterEach(() => {
  game?.destroy();
  game = null;
  setAutoStart(true);
});

describe('El cerco de Lima, played', () => {
  for (const bold of [false, true])
    it(`can be won ${bold ? 'risking the gate and harassing Canterac' : 'falling back and holding back'}`, () => {
      const { bot, minutes } = play({ risk: bold, harass: bold });
      const left = game.mission.def.objectives.filter((o: { id: string }) => bot.state(o.id) === 'activo');
      expect(game.mission.won, JSON.stringify(left.map((o: { id: string }) => o.id))).toBe(true);
      expect(minutes).toBeGreaterThan(12);
      expect(minutes).toBeLessThan(22);
      expect(bot.state('a2_trigo')).toBe('completed');
      expect(bot.state('a5_desertores')).toBe('completed');
      expect(bot.state(bold ? 'a3_volver' : 'a3_arriesgar')).toBe('failed');
      expect(bot.state(bold ? 'a4_contener' : 'a4_hostigar')).toBe('failed');
    }, 90_000);

  it('does not starve Lima for a player who leaves its roads open', () => {
    const { bot } = play({ risk: false, harass: false, cut: false }, undefined, 600);
    expect(bot.state('a1_hambre')).toBe('activo');
    expect(stores()).toBeGreaterThan(120);
  }, 60_000);

  it('takes a pack train once its escort is beaten, and feeds Lima with one that gets in', () => {
    play({ risk: false, harass: false, cut: false }, undefined, 14);
    const [train] = living('recua');
    const food = game.players[0].resources.food;
    const rider = [...game.units.values()].find((u: any) => u.kind === 'patriota_montonera') as any;
    const at = train.pos;
    rider.pos.set(at.x + 2, at.y, at.z);
    for (let i = 0; i < 10; i++) game.update(1 / 20, 20 + i / 20);
    expect(train.dead || !game.units.has(train.id), 'the escort still guards it').toBe(false);
    for (const u of living('escolta')) u.die();
    rider.pos.set(train.pos.x + 2, at.y, train.pos.z);
    for (let i = 0; i < 10; i++) game.update(1 / 20, 21 + i / 20);
    expect(living('recua')).toEqual([]);
    expect(game.players[0].resources.food).toBeGreaterThanOrEqual(food + 60);

    const { bot } = play({ risk: false, harass: false, cut: false }, () => living('recua').length > 0, 60);
    const [next] = living('recua');
    const before = stores();
    next.pos.set(176, next.pos.y, 166);
    for (let i = 0; i < 10; i++) game.update(1 / 20, 60 + i / 20);
    expect(bot.state('a1_hambre')).toBe('activo');
    expect(stores()).toBeGreaterThan(before + 25);
  }, 60_000);

  it('loses Lima to Canterac when nobody covers it', () => {
    game = headlessMission('m_lima_1821');
    game.terrain.clearWear = () => {};
    for (const id of ['a1_hambre', 'a2_legua', 'a2_plaza', 'a3_bellavista', 'a3_presos', 'a3_volver', 'a3_retirada']) {
      game.mission.complete(id);
      for (let i = 0; i < 3; i++) game.update(1 / 20, i / 20);
    }
    expect(living('canterac')).toHaveLength(35);
    for (let i = 0; i < 20 * 140 && !game.mission.ended; i++) game.update(1 / 20, 1 + i / 20);
    expect(game.mission.won).toBe(false);
    expect(living('canterac'), 'his column is never fought').toHaveLength(35);
  }, 60_000);

  it('reaches every place of the valley on foot', () => {
    game = headlessMission('m_lima_1821');
    const pf = game.pathfinder;
    for (const o of game.mission.def.objectives.filter((x: any) => x.kind === 'hold')) {
      const p = game.resolveMissionPoint(o.pos);
      expect(pf.componentAt(p.x, p.z), o.id).toBe(pf.mainComponent());
    }
    for (const u of game.units.values())
      expect(pf.componentAt(u.pos.x, u.pos.z), `${u.kind} starts cut off`).toBe(pf.mainComponent());
  });

  it('leaves the men to be taken outside the fort, wounded or already prisoners', () => {
    game = headlessMission('m_lima_1821');
    const [wounded, prisoner] = [28, 34].map((dx) => {
      const u = game.spawnScriptedUnit('soldier', 1, LIMA_1821_GATE.x + dx, LIMA_1821_GATE.z + 12, 'sueltos');
      u.fate = 'captive';
      return u;
    });
    wounded.hp = 4;
    prisoner.hp = 1;
    const from = [wounded, prisoner].map((u) => ({ x: u.pos.x, z: u.pos.z }));
    // The commander sends his wounded home every few seconds: these two would walk into the fort, out of reach.
    for (let i = 0; i < 20 * 20; i++) game.update(1 / 20, i / 20);
    for (const [i, u] of [wounded, prisoner].entries())
      expect(Math.hypot(u.pos.x - from[i]!.x, u.pos.z - from[i]!.z)).toBeLessThan(4);
  });
});

describe('the enemy does not wait', () => {
  const player = (game: any) =>
    limaBot(
      game,
      { risk: false, harass: false },
      (id) => game.mission.signal(id),
      () => game.setVisitedHeritage(['lima_plaza']),
    );

  it('gives a slow player time to win', () => {
    // Slower than this the hunger of Act V is lost more often than won: the margin is the mission's, not the test's.
    const { wins, log } = winsAt('m_lima_1821', player, [6, 8, 10]);
    expect(wins, log).toBeGreaterThanOrEqual(2);
  }, 120_000);

  it.each(['a5_hambre'])(
    'is lost by whoever lets go at %s',
    (stop) => {
      const { ended, won, menAtStop } = trial('m_lima_1821', player, { stop });
      expect(menAtStop).toBeGreaterThan(20);
      expect({ ended, won }).toEqual({ ended: true, won: false });
    },
    120_000,
  );
});
