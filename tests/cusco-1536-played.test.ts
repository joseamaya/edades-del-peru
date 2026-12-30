import { writeFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { setAutoStart } from '../src/core/Game';
import { CUSCO_1536_PLACES } from '../src/model/defs/cusco1536Valley';
import { cusco1536Bot, type CuscoPlan } from './cusco-1536-bot';
import { headlessMission } from './headless';

let game: any = null;

function play(plan: CuscoPlan, seconds = 1300) {
  game = headlessMission('m_cusco_1536');
  // The headless terrain has no ground wear to clear when the site changes phase.
  game.terrain.clearWear = () => {};
  const bot = cusco1536Bot(game, plan, (id) => game.mission.signal(id));
  const log: string[] = [];
  const seen = new Map<string, string>();
  let clock = 0;
  for (let s = 0; s < seconds && !game.mission.ended; s++) {
    if (s % 2 === 0) bot.think();
    if (process.env.LOG)
      for (const o of game.mission.def.objectives) {
        const st = bot.state(o.id);
        if (seen.get(o.id) !== st && seen.set(o.id, st) && s > 0) {
          const foes = [...game.units.values()].filter((u: any) => !u.dead && u.owner === 1).length;
          log.push(`${s} ${o.id} ${st} men=${bot.men().length} foes=${foes}`);
        }
      }
    for (let i = 0; i < 20 && !game.mission.ended; i++) game.update(1 / 20, (clock += 1 / 20));
  }
  if (process.env.LOG)
    writeFileSync(
      `${process.env.LOG}/${Object.values(plan).join('-')}.txt`,
      JSON.stringify(plan) + ` ${clock} ${game.mission.won} ${bot.men().length}\n` + log.join('\n'),
    );
  return { bot, minutes: clock / 60, left: bot.men().length };
}

afterEach(() => {
  game?.destroy();
  game = null;
  setAutoStart(true);
});

describe('Cusco en llamas, played', () => {
  const ways: CuscoPlan[] = [
    { quarter: 'colcampata', ruse: 'quedarse', party: 'pocos', sowing: 'mitad' },
    { quarter: 'colcampata', ruse: 'perseguir', party: 'muchos', sowing: 'mitad' },
    { quarter: 'coracora', ruse: 'quedarse', party: 'pocos', sowing: 'casi' },
    { quarter: 'coracora', ruse: 'perseguir', party: 'muchos', sowing: 'casi' },
  ];
  for (const plan of ways)
    it(`is won by ${Object.values(plan).join(', ')}`, () => {
      const { bot, minutes } = play(plan);
      const pending = game.mission.def.objectives.filter((o: { id: string }) => bot.state(o.id) === 'activo');
      expect(game.mission.won, JSON.stringify(pending.map((o: { id: string }) => o.id))).toBe(true);
      expect(minutes).toBeGreaterThan(9);
    }, 90_000);
  const usual: CuscoPlan = { quarter: 'colcampata', ruse: 'quedarse', party: 'pocos', sowing: 'mitad' };

  it('saves more men by letting the water go with the horses in the plain', () => {
    const right = play(usual).left;
    game.destroy();
    const soon = play({ ...usual, water: 'soon' }).left;
    game.destroy();
    const late = play({ ...usual, water: 'late' }).left;
    expect(right).toBeGreaterThan(soon + 1);
    expect(right).toBeGreaterThan(late + 5);
  }, 180_000);

  it('goes on for whoever decides nothing', () => {
    const { bot } = play({ ...usual, mute: true });
    for (const id of ['a2_quedarse', 'a3_pocos', 'a4_mitad', 'a5_agua']) expect(bot.state(id), id).toBe('completed');
    expect(game.mission.won).toBe(true);
  }, 90_000);

  it('can be won doing only what it asks, with fewer men left', () => {
    const { bot, left } = play({ ...usual, bare: true });
    expect(game.mission.won).toBe(true);
    expect(bot.state('a1_norte')).toBe('failed');
    expect(left).toBeLessThan(35);
  }, 90_000);

  it('is lost by whoever stands idle at Ollantaytambo', () => {
    play({ ...usual, asleep: true });
    expect([game.mission.ended, game.mission.won]).toEqual([true, false]);
  }, 90_000);
});

describe('the three grounds', () => {
  it('are reached on foot everywhere the armies go, each from the other', () => {
    game = headlessMission('m_cusco_1536');
    const paths = game.pathfinder;
    // Buildings, and the towers and sluices themselves.
    const solid = new Set([
      'plaza',
      'cumbre',
      'suntur',
      'coraCora',
      'colcampataSala',
      'coricancha',
      'muyuq',
      'sallaq',
      'paucar',
      'templo',
    ]);
    for (const [name, p] of Object.entries(CUSCO_1536_PLACES)) {
      if (solid.has(name) || name.startsWith('compuerta')) continue;
      expect(paths.componentAt(p.x, p.z), name).toBe(paths.mainComponent());
    }
  });
});
