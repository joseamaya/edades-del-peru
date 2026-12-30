import { writeFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { setAutoStart } from '../src/core/Game';
import { LIMA_1535_PLACES } from '../src/model/defs/lima1535Valley';
import { lima1535Bot, type LimaPlan } from './lima-1535-bot';
import { headlessMission } from './headless';

let game: any = null;

function play(plan: LimaPlan, seconds = 1300) {
  game = headlessMission('m_lima');
  // The headless terrain has no ground wear to clear when the site changes phase.
  game.terrain.clearWear = () => {};
  const bot = lima1535Bot(game, plan, (id) => game.mission.signal(id));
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

describe('La Ciudad de los Reyes, played', () => {
  const ways: LimaPlan[] = [
    { lot: 'casas', party: 'muchos', night: 'avisar', siege: 'guardar' },
    { lot: 'almacen', party: 'pocos', night: 'frenar', siege: 'guardar' },
    { lot: 'caballeriza', party: 'muchos', night: 'frenar', siege: 'cerro' },
    { lot: 'casas', party: 'pocos', night: 'avisar', siege: 'cerro' },
  ];
  for (const plan of ways)
    it(`is won by ${Object.values(plan).join(', ')}`, () => {
      const { bot, minutes } = play(plan);
      const pending = game.mission.def.objectives.filter((o: { id: string }) => bot.state(o.id) === 'activo');
      expect(game.mission.won, JSON.stringify(pending.map((o: { id: string }) => o.id))).toBe(true);
      expect(minutes).toBeGreaterThan(9);
    }, 90_000);
  const usual: LimaPlan = ways[0]!;

  it('saves more men by letting the horses go with Quizu in the streets', () => {
    const right = play(usual).left;
    game.destroy();
    const soon = play({ ...usual, horses: 'soon' }).left;
    game.destroy();
    const late = play({ ...usual, horses: 'late' }).left;
    expect(right).toBeGreaterThan(soon + 1);
    expect(right).toBeGreaterThan(late + 1);
  }, 180_000);

  it('goes on for whoever decides nothing', () => {
    const { bot } = play({ ...usual, mute: true });
    for (const id of ['a1_casas', 'a2_pocos', 'a3_avisar', 'a4_guardar', 'a5_ahora'])
      expect(bot.state(id), id).toBe('completed');
    expect(game.mission.won).toBe(true);
  }, 90_000);

  it('is lost by whoever stands idle in the siege', () => {
    play({ ...usual, asleep: true });
    expect([game.mission.ended, game.mission.won]).toEqual([true, false]);
  }, 90_000);
});

describe('the valley of Lima', () => {
  it('is reached on foot everywhere the armies go, each place from the others', () => {
    game = headlessMission('m_lima');
    const paths = game.pathfinder;
    // Lots, not places to stand on.
    const lots = new Set(['curaca', 'iglesia', 'casas', 'casasSur', 'almacen', 'caballeriza', 'fondo']);
    for (const [name, p] of Object.entries(LIMA_1535_PLACES)) {
      if (lots.has(name)) continue;
      expect(paths.componentAt(p.x, p.z), name).toBe(paths.mainComponent());
    }
  });
});
