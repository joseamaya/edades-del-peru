import { describe, expect, it } from 'vitest';
import { headlessMission } from './headless';
import { tambotocoBot, type TambotocoPlan } from './tambotoco-bot';

/** Plays until the mission ends, or until `stop` says so. */
function play(plan: TambotocoPlan, stop?: (state: (id: string) => string) => boolean, late = 0) {
  const game = headlessMission('m_tambotoco') as any;
  const bot = tambotocoBot(game, plan, (id) => game.mission.signal(id));
  let clock = 0;
  for (let i = 0; i < late * 20; i++) game.update(1 / 20, (clock += 1 / 20));
  for (let s = 0; s < 2100 && !game.mission.ended && !stop?.(bot.state); s++) {
    bot.think();
    for (let i = 0; i < 20 && !game.mission.ended; i++) game.update(1 / 20, (clock += 1 / 20));
  }
  return { game, bot, minutes: clock / 60 };
}

const living = (game: any, tag: string) => [...game.units.values()].filter((u: any) => u.tag === tag && !u.dead);

describe('Los hijos de Tambotoco, played', () => {
  for (const sling of [false, true])
    for (const harvest of [false, true])
      it(`can be won with ${sling ? 'the sling' : 'Ayar Cachi set aside'} and ${harvest ? 'the harvest' : 'a quick assault'}`, () => {
        // The bot is a mediocre captain and a second's delay changes its battles, so one lost war proves nothing:
        // the plan is winnable when one of a few starts wins it.
        let run = play({ sling, harvest });
        for (let late = 1; late < 5 && !run.game.mission.won; late++) {
          run.game.destroy();
          run = play({ sling, harvest }, undefined, late);
        }
        const { game, bot, minutes } = run;
        const left = game.mission.def.objectives.filter((o: { id: string }) => bot.state(o.id) === 'activo');
        expect(game.mission.won, JSON.stringify(left.map((o: { id: string }) => o.id))).toBe(true);
        expect(minutes).toBeGreaterThan(10);
        expect(bot.state(harvest ? 'a4_pronto' : 'a4_cosecha')).toBe('failed');
        expect(living(game, 'copalimayta'), 'he left the valley').toEqual([]);
        game.destroy();
      }, 120_000);

  it('makes the sling cost a family, and setting him aside costs none', () => {
    for (const sling of [true, false]) {
      const { game } = play({ sling, harvest: true }, (state) => state('a2_tambochacay') === 'completed');
      // They may fall in the fight; only the choice makes the whole ayllu go.
      if (sling) expect(living(game, 'ayllu_harto')).toEqual([]);
      else expect(living(game, 'ayllu_harto').length).toBeGreaterThan(0);
      expect(living(game, 'ayar_cachi')).toEqual([]);
      expect(living(game, 'tambochacay')).toEqual([]);
      game.destroy();
    }
  }, 30_000);

  it('beats a named sibling without killing them, and a halt mends them', () => {
    const { game } = play({ sling: true, harvest: true }, (state) => state('a1_salida') === 'completed');
    const uchu = living(game, 'ayar_uchu')[0];
    uchu.takeDamage(99_999);
    expect(uchu.dead).toBe(false);
    expect(uchu.hp).toBe(1);
    expect(uchu.targetable, 'out of the fight').toBe(false);
    uchu.hp = uchu.maxHp;
    expect(uchu.targetable).toBe(true);
    game.destroy();
  });

  it('is lost with Ayar Manco', () => {
    const { game } = play({ sling: true, harvest: true }, (state) => state('a1_salida') === 'completed');
    living(game, 'manco_capac')[0].takeDamage(99_999);
    for (let i = 0; i < 40; i++) game.update(1 / 20, 100 + i / 20);
    expect(game.mission.won).toBe(false);
    game.destroy();
  });
});
