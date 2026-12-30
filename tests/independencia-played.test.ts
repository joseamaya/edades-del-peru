import { afterEach, describe, expect, it } from 'vitest';
import { setAutoStart } from '../src/core/Game';
import { INDEPENDENCE_HEIGHTFIELD } from '../src/model/defs/independenceHeightmap';
import { INDEPENDENCE_PLACES as P } from '../src/model/defs/independenceValley';
import { sampleAuthoredHeight } from '../src/model/defs/authoredTerrain';
import { independenciaBot, type IndependenciaPlan } from './independencia-bot';
import { headlessMission } from './headless';

let game: any = null;

function play(plan: IndependenciaPlan, seconds = 1000) {
  game = headlessMission('m8_independencia');
  // The headless terrain has no ground wear to clear when the site changes phase.
  game.terrain.clearWear = () => {};
  const bot = independenciaBot(game, plan, (id) => game.mission.signal(id));
  let clock = 0;
  for (let s = 0; s < seconds && !game.mission.ended; s++) {
    if (s % 2 === 0) bot.think();
    for (let i = 0; i < 20 && !game.mission.ended; i++) game.update(1 / 20, (clock += 1 / 20));
  }
  return { bot, minutes: clock / 60, left: bot.mine().length };
}

afterEach(() => {
  game?.destroy();
  game = null;
  setAutoStart(true);
});

describe('La Independencia, played', () => {
  const ways: IndependenciaPlan[] = [
    { reserve: 'suarez', load: 'canon', camp: 'izquierda' },
    { reserve: 'suarez', load: 'parque', camp: 'centro' },
    { reserve: 'bruix', load: 'canon', camp: 'centro' },
    { reserve: 'bruix', load: 'parque', camp: 'izquierda' },
  ];
  for (const plan of ways)
    it(`is won with ${plan.reserve} behind, the ${plan.load} saved and Lara ${plan.camp}`, () => {
      const { bot, minutes } = play(plan);
      const pending = game.mission.def.objectives.filter((o: { id: string }) => bot.state(o.id) === 'activo');
      expect(game.mission.won, JSON.stringify(pending.map((o: { id: string }) => o.id))).toBe(true);
      // The player here never hesitates.
      expect(minutes).toBeGreaterThan(6);
      expect(minutes).toBeLessThan(13);
      expect(bot.state('a2_necochea')).toBe('completed');
      // Only one of the two loads gets over.
      expect(bot.state('a3_va_canon') === 'completed').toBe(plan.load === 'canon');
      expect(bot.state('a3_va_parque') === 'completed').toBe(plan.load === 'parque');
    }, 90_000);

  it('costs more to give the two orders too soon or too late', () => {
    const plan = { reserve: 'suarez', load: 'canon', camp: 'izquierda' } as const;
    const right = play(plan).left;
    game.destroy();
    const soon = play({ ...plan, timing: 'soon' }).left;
    game.destroy();
    const late = play({ ...plan, timing: 'late' }).left;
    expect(right).toBeGreaterThan(soon + 2);
    expect(right).toBeGreaterThan(late + 2);
  }, 180_000);

  it('goes on for whoever lingers in the strait until Canterac comes', () => {
    const { bot } = play({ reserve: 'suarez', load: 'canon', camp: 'izquierda', linger: true });
    expect(bot.state('a2_salir')).toBe('failed');
    expect(bot.state('a2_caballeria')).toBe('completed');
    expect(game.mission.won).toBe(true);
  }, 90_000);

  it('goes on when nobody chooses the load or sends Córdova: Lara takes the mules', () => {
    const { bot, minutes, left } = play({ reserve: 'suarez', load: 'canon', camp: 'centro', mute: true });
    const at = JSON.stringify({ minutes, left, won: game.mission.won });
    expect([bot.state('a3_canon'), bot.state('a3_parque')], at).toEqual(['failed', 'completed']);
    expect(bot.state('a5_manana'), at).toBe('completed');
    expect(bot.state('a5_centro'), at).toBe('completed');
    expect(game.mission.won, at).toBe(true);
  }, 90_000);

  it('is lost by whoever leaves the army on the wrong side of the ravine', () => {
    play({ reserve: 'suarez', load: 'canon', camp: 'centro', bare: true });
    expect(game.mission.ended).toBe(true);
    expect(game.mission.won).toBe(false);
  }, 90_000);
});

describe('the four places', () => {
  const y = (p: { x: number; z: number }) => sampleAuthoredHeight(INDEPENDENCE_HEIGHTFIELD, p.x, p.z);

  it('stands the Condorcunca over the pampa, and the pampa between two ravines', () => {
    expect(y(P.cumbre) - y(P.pampa)).toBeGreaterThan(9);
    expect(y(P.bateria)).toBeGreaterThan(y(P.pie) + 2);
    expect(y(P.pampa) - y({ x: P.pampa.x, z: 193 })).toBeGreaterThan(3);
    expect(y(P.pampa) - y({ x: P.pampa.x, z: 285 })).toBeGreaterThan(3);
    expect(Math.abs(y(P.izquierda) - y(P.derecha))).toBeLessThan(1);
  });

  it('cuts the ravine of Corpahuaico between its two banks, and fills the lake', () => {
    expect(Math.min(y(P.ceja), y(P.orilla)) - y(P.vado)).toBeGreaterThan(4);
    game = headlessMission('m8_independencia');
    expect(game.terrain.isWater(P.lago.x, P.lago.z)).toBe(true);
  });

  it('is reached on foot everywhere the army goes', () => {
    game = headlessMission('m8_independencia');
    const paths = game.pathfinder;
    for (const [name, p] of Object.entries(P)) {
      if (name === 'lago' || name === 'pantano' || name === 'casa' || name === 'socavon' || name === 'cobertizo')
        continue;
      expect(paths.componentAt(p.x, p.z), name).toBe(paths.mainComponent());
    }
  });
});
