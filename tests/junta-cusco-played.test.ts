import { afterEach, describe, expect, it } from 'vitest';
import { setAutoStart } from '../src/core/Game';
import { juntaBot, type JuntaPlan } from './junta-cusco-bot';
import { headlessMission } from './headless';
import { trial } from './trial';

let game: any = null;

/** Plays until the mission ends, `stop` says so or `seconds` go by. */
function play(plan: JuntaPlan, stop?: (state: (id: string) => string) => boolean, seconds = 1500) {
  game = headlessMission('m_junta_cusco');
  // The headless terrain has no ground wear to clear when the site changes phase.
  game.terrain.clearWear = () => {};
  const bot = juntaBot(
    game,
    plan,
    (id) => game.mission.signal(id),
    (id) => game.deliverToHeritage(id),
  );
  let clock = 0;
  for (let s = 0; s < seconds && !game.mission.ended && !stop?.(bot.state); s++) {
    if (s % 2 === 0) bot.think();
    for (let i = 0; i < 20 && !game.mission.ended; i++) game.update(1 / 20, (clock += 1 / 20));
  }
  return { bot, minutes: clock / 60 };
}

const living = (tag: string): any[] => [...game.units.values()].filter((u: any) => u.tag === tag && !u.dead);

afterEach(() => {
  game?.destroy();
  game = null;
  setAutoStart(true);
});

describe('La Junta del Cusco, played', () => {
  for (const north of [false, true])
    it(`can be won with the muskets sent to ${north ? 'La Paz and the riders on the flanks' : 'Arequipa and the riders kept back'}`, () => {
      const { bot, minutes } = play({ laPaz: north, flanks: north });
      const left = game.mission.def.objectives.filter((o: { id: string }) => bot.state(o.id) === 'activo');
      expect(game.mission.won, JSON.stringify(left.map((o: { id: string }) => o.id))).toBe(true);
      expect(minutes).toBeGreaterThan(10);
      expect(minutes).toBeLessThan(20);
      expect(bot.state(north ? 'a2_con_pumacahua' : 'a2_a_la_paz')).toBe('failed');
      expect(bot.state(north ? 'a5_cubrir' : 'a5_flancos')).toBe('failed');
      expect(bot.state('bonus_ronda')).toBe('completed');
      expect(bot.state('a4_canones')).toBe('completed');
    }, 90_000);

  it('takes the Cusco without a blow, even when the patrol cries out', () => {
    const { bot } = play(
      { laPaz: false, flanks: false, careless: true },
      (state) => state('a2_lena') === 'activo',
      300,
    );
    expect(bot.state('a2_lena')).toBe('activo');
    expect(bot.state('bonus_ronda')).toBe('failed');
    expect([...game.units.values()].filter((u: any) => u.dead)).toHaveLength(0);
    // Eight plotters and the three guards that came over: the patrol did not.
    expect(bot.fighters()).toHaveLength(30);
  }, 60_000);

  it('brings the men of La Paz back only if the muskets went there', () => {
    const { bot } = play({ laPaz: true, flanks: false }, (state) => state('a4_llano') === 'activo', 600);
    const before = bot.fighters().length;
    for (let i = 0; i < 40; i++) game.update(1 / 20, 0);
    expect(bot.state('a4_llano')).toBe('activo');
    expect(before).toBeGreaterThan(30);
    expect(living('columna_la_paz')).toHaveLength(0);
    expect(living('vivorones')).toHaveLength(3);
  }, 60_000);

  it('reaches every place of the valley on foot', () => {
    game = headlessMission('m_junta_cusco');
    const paths = game.pathfinder;
    for (const o of game.mission.def.objectives.filter((o: any) => o.pos && o.kind !== 'inspect')) {
      const p = game.resolveMissionPoint(o.pos);
      expect(paths.componentAt(p.x, p.z), o.id).toBe(paths.mainComponent());
    }
  });
});

describe('the enemy does not wait', () => {
  const player = (game: any) =>
    juntaBot(
      game,
      { laPaz: false, flanks: false },
      (id) => game.mission.signal(id),
      (id) => game.deliverToHeritage(id),
    );

  it('gives a slow player time to win', () => {
    const { won, goals } = trial('m_junta_cusco', player, { delay: 25 });
    expect(won, goals).toBe(true);
  }, 120_000);

  it.each(['a4_llano', 'a5_formar'])(
    'is lost by whoever lets go at %s',
    (stop) => {
      const { ended, won, menAtStop } = trial('m_junta_cusco', player, { stop });
      expect(menAtStop).toBeGreaterThan(20);
      expect({ ended, won }).toEqual({ ended: true, won: false });
    },
    120_000,
  );
});
