import { writeFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { setAutoStart } from '../src/core/Game';
import { VILCABAMBA_1572_PLACES } from '../src/model/defs/vilcabamba1572Valley';
import { vilcabamba1572Bot, type VilcabambaPlan } from './vilcabamba-1572-bot';
import { headlessMission } from './headless';

let game: any = null;

function play(plan: VilcabambaPlan, seconds = 1300) {
  game = headlessMission('m_vilcabamba');
  // The headless terrain has no ground wear to clear when the site changes phase.
  game.terrain.clearWear = () => {};
  const bot = vilcabamba1572Bot(game, plan, (id) => game.mission.signal(id));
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

describe('El último Inca, played', () => {
  const ways: VilcabambaPlan[] = [
    { forest: 'largo', rock: 'todo', fort: 'resistir', first: 'gente', loads: 'dejar' },
    { forest: 'corto', rock: 'poco', fort: 'salvar', first: 'comida', loads: 'conservar' },
    { forest: 'corto', rock: 'todo', fort: 'salvar', first: 'idolo', loads: 'dejar' },
    { forest: 'largo', rock: 'poco', fort: 'resistir', first: 'comida', loads: 'conservar' },
  ];
  for (const plan of ways)
    it(`is won by ${Object.values(plan).join(', ')}`, () => {
      const { bot, minutes } = play(plan);
      const pending = game.mission.def.objectives.filter((o: { id: string }) => bot.state(o.id) === 'activo');
      expect(game.mission.won, JSON.stringify(pending.map((o: { id: string }) => o.id))).toBe(true);
      expect(minutes).toBeGreaterThan(8);
      // The second stretch of the forest is a risk, not a lost cause: the first companies break, they do not die to a man.
      if (plan.forest === 'largo') expect(bot.state('a1_tramo_2')).toBe('completed');
    }, 90_000);

  it('is lost by whoever does nothing', () => {
    play({ ...ways[0]!, asleep: true });
    expect([game.mission.ended, game.mission.won]).toEqual([true, false]);
  }, 90_000);
});

describe('the road of Vilcabamba', () => {
  it('is reached on foot everywhere the people go, each place from the others', () => {
    game = headlessMission('m_vilcabamba');
    const paths = game.pathfinder;
    // Buildings, not places to stand on.
    const built = new Set(['casaInca', 'casaSol', 'depositos', 'bohio', 'puenteOeste']);
    const apart = Object.entries(VILCABAMBA_1572_PLACES)
      .filter(([name, p]) => !built.has(name) && paths.componentAt(p.x, p.z) !== paths.mainComponent())
      .map(([name]) => name);
    expect(apart).toEqual([]);
  });
});
