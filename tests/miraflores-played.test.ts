import { afterEach, describe, expect, it } from 'vitest';
import { setAutoStart } from '../src/core/Game';
import { mirafloresBot, type MirafloresPlan } from './miraflores-bot';
import { headlessMission } from './headless';

let game: any = null;

/** Plays until the mission ends, `stop` says so or `seconds` go by. */
function play(plan: MirafloresPlan, stop?: (state: (id: string) => string) => boolean, seconds = 1200, step = 1 / 20) {
  game = headlessMission('m_miraflores');
  // The headless terrain has no ground wear to clear when the site changes phase.
  game.terrain.clearWear = () => {};
  const bot = mirafloresBot(game, plan, (id) => game.mission.signal(id));
  let clock = 0;
  for (let s = 0; s < seconds && !game.mission.ended && !stop?.(bot.state); s++) {
    if (s % 2 === 0) bot.think();
    for (let t = 0; t < 1 - 1e-6 && !game.mission.ended; t += step) game.update(step, (clock += step));
  }
  return { bot, minutes: clock / 60 };
}

afterEach(() => {
  game?.destroy();
  game = null;
  setAutoStart(true);
});

describe('Los reductos, played', () => {
  for (const sea of [true, false])
    for (const chase of [true, false])
      it(`can be won with the cartridges by the ${sea ? 'sea' : 'rails'} and ${chase ? 'a chase' : 'a halt'} after the second charge`, () => {
        const { bot, minutes } = play({ sea, chase }, undefined, 1200, sea ? 1 / 20 : 1 / 30);
        const left = game.mission.def.objectives.filter((o: { id: string }) => bot.state(o.id) === 'activo');
        expect(game.mission.won, JSON.stringify(left.map((o: { id: string }) => o.id))).toBe(true);
        // The player here never hesitates.
        expect(minutes).toBeGreaterThan(9);
        expect(minutes).toBeLessThan(18);
        expect(bot.state(sea ? 'a2_a_las_vias' : 'a2_al_mar')).toBe('failed');
        expect(bot.state(chase ? 'a3_volver' : 'a3_perseguir')).toBe('failed');
        expect(bot.state('a5_caceres')).toBe('completed');
      }, 90_000);

  it('sends the horse straight at the retreat if the grove was left standing', () => {
    const { bot } = play(
      { sea: false, chase: false, works: ['a1_sacos_mar', 'a1_reducto', 'a1_sacos_vias'] },
      (state) => state('a5_cubrir') === 'activo',
      900,
    );
    expect(bot.state('a1_olivar')).toBe('failed');
    for (let i = 0; i < 40; i++) game.update(1 / 20, 0);
    expect(bot.state('a5_olivos')).toBe('pendiente');
    const horse = [...game.units.values()].filter((u: any) => u.tag === 'caballeria_chilena');
    expect(horse.length).toBeGreaterThan(0);
  }, 90_000);

  it('has hands for three of the four works before San Juan falls', () => {
    const { bot, minutes } = play({ sea: true, chase: false }, (state) => state('a2_quebrada') === 'activo', 300);
    const works = ['a1_sacos_mar', 'a1_reducto', 'a1_olivar', 'a1_sacos_vias'];
    expect(works.map(bot.state)).toEqual(['completed', 'completed', 'completed', 'failed']);
    expect(bot.state('a1_canon')).toBe('completed');
    expect(minutes).toBeCloseTo(2.5, 0);
    expect(bot.hands(), 'the neighbours went home').toHaveLength(6);
    // Behind the finished ditch a third gets through; where nothing was dug, the wall alone stops half.
    const share = (x: number) => game.mission.shelter({ owner: 0, pos: { x, y: 0, z: 165 } }, { x, z: 185 });
    expect([share(109), share(142), share(178)]).toEqual([0.33, 0.33, 0.5]);
  }, 60_000);

  it('can still be won by who raised nothing: redoubt 2 is closed during the truce', () => {
    const { bot } = play({ sea: true, chase: false, works: [] });
    expect(bot.state('a1_reducto')).toBe('failed');
    expect(bot.state('a2_reducto')).toBe('completed');
    expect(game.mission.won).toBe(true);
  }, 90_000);

  it('never touches the enemy during the truce', () => {
    const { bot } = play({ sea: true, chase: false }, (state) => state('a2_tregua') === 'activo', 400);
    expect(bot.state('a2_tregua')).toBe('activo');
    const lagos = [...game.units.values()].filter((u: any) => u.tag === 'lagos') as any[];
    expect(lagos).toHaveLength(24);
    expect(lagos.every((u) => u.bystander && !u.dead)).toBe(true);
    expect(game.players[0].resources.silver).toBe(1500);
  }, 60_000);

  it('reaches every place of the field on foot', () => {
    game = headlessMission('m_miraflores');
    const paths = game.pathfinder;
    for (const o of game.mission.def.objectives.filter((o: any) => o.pos)) {
      const p = game.resolveMissionPoint(o.pos);
      expect(paths.componentAt(p.x, p.z), o.id).toBe(paths.mainComponent());
    }
  });
});
