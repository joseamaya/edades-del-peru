import { afterEach, describe, expect, it } from 'vitest';
import { setAutoStart } from '../src/core/Game';
import { tupacBot, type TupacPlan } from './tupac-amaru-bot';
import { headlessMission } from './headless';
import { trial } from './trial';

let game: any = null;

/** Plays until the mission ends, `stop` says so or `seconds` go by. */
function play(plan: TupacPlan, stop?: (state: (id: string) => string) => boolean, seconds = 1500) {
  game = headlessMission('m7_tupac_amaru');
  // The headless terrain has no ground wear to clear when the site changes phase.
  game.terrain.clearWear = () => {};
  const bot = tupacBot(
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

describe('La Gran Rebelión, played', () => {
  for (const hard of [false, true])
    it(`can be won ${hard ? 'attacking at once and striking the vanguard' : 'waiting at the church and holding fire'}`, () => {
      const { bot, minutes } = play({ wait: !hard, attack: hard });
      const left = game.mission.def.objectives.filter((o: { id: string }) => bot.state(o.id) === 'activo');
      expect(game.mission.won, JSON.stringify(left.map((o: { id: string }) => o.id))).toBe(true);
      expect(minutes).toBeGreaterThan(11);
      expect(minutes).toBeLessThan(20);
      expect(bot.state(hard ? 'a2_esperar' : 'a2_atacar')).toBe('failed');
      expect(bot.state(hard ? 'a4_contener' : 'a4_atacar')).toBe('failed');
    }, 90_000);

  it('loses its men to hunger when nobody works the fields', () => {
    const { bot } = play({ wait: true, attack: false, feed: false }, (state) => state('a4_subir') !== 'pendiente', 420);
    expect(game.players[0].resources.food).toBe(0);
    expect(bot.state('a3_viveres')).toBe('activo');
    expect(bot.fighters().length).toBeLessThan(35);
  }, 60_000);

  it('sends Túpac Amaru to the Collao without counting him lost', () => {
    const { bot } = play({ wait: false, attack: false }, (state) => state('a3_puente') === 'activo', 420);
    expect(bot.state('a3_puente')).toBe('activo');
    expect(living('tupac_amaru')).toHaveLength(0);
    expect(bot.state('vida_tupac')).toBe('activo');
    expect(game.mission.ended).toBe(false);
    // The women of Acos hold Pilpinto with their cacica.
    expect(living('honderas').every((u) => u.gender === 'female')).toBe(true);
    expect(living('tomasa_tito')).toHaveLength(1);
  }, 60_000);

  it('reaches every place of the valley on foot', () => {
    game = headlessMission('m7_tupac_amaru');
    const paths = game.pathfinder;
    for (const o of game.mission.def.objectives.filter((o: { pos?: unknown }) => o.pos)) {
      const p = game.resolveMissionPoint(o.pos);
      expect(paths.componentAt(p.x, p.z), o.id).toBe(paths.mainComponent());
    }
  });
});

describe('the enemy does not wait', () => {
  const player = (game: any) =>
    tupacBot(
      game,
      { wait: true, attack: false },
      (id) => game.mission.signal(id),
      (id) => game.deliverToHeritage(id),
    );

  it('gives a slow player time to win', () => {
    const { won, goals } = trial('m7_tupac_amaru', player, { delay: 25 });
    expect(won, goals).toBe(true);
  }, 120_000);

  it.each(['a3_puente', 'a4_subir'])(
    'is lost by whoever lets go at %s',
    (stop) => {
      const { ended, won, menAtStop } = trial('m7_tupac_amaru', player, { stop });
      expect(menAtStop).toBeGreaterThan(20);
      expect({ ended, won }).toEqual({ ended: true, won: false });
    },
    120_000,
  );
});
