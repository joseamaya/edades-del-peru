import { afterEach, describe, expect, it } from 'vitest';
import { setAutoStart } from '../src/core/Game';
import { ARICA_HEIGHTFIELD } from '../src/model/defs/aricaHeightmap';
import {
  ARICA_COCHRANE,
  ARICA_COURSE,
  ARICA_HUASCAR,
  ARICA_LIGHTERS,
  ARICA_MONITOR,
  ARICA_PLACES,
  ARICA_SORTIE,
  ARICA_UNION,
} from '../src/model/defs/aricaPlaza';
import { sampleAuthoredHeight } from '../src/model/defs/authoredTerrain';
import { aricaBot, type AricaPlan } from './arica-bot';
import { headlessMission } from './headless';

let game: any = null;

/** Plays until the mission ends, `stop` says so or `seconds` go by. */
function play(plan: AricaPlan, stop?: (state: (id: string) => string) => boolean, seconds = 1000) {
  game = headlessMission('m9_guerra_pacifico');
  // The headless terrain has no ground wear to clear when the site changes phase.
  game.terrain.clearWear = () => {};
  const bot = aricaBot(game, plan, (id) => game.mission.signal(id));
  let clock = 0;
  for (let s = 0; s < seconds && !game.mission.ended && !stop?.(bot.state); s++) {
    if (s % 2 === 0) bot.think();
    for (let i = 0; i < 20 && !game.mission.ended; i++) game.update(1 / 20, (clock += 1 / 20));
  }
  return { bot, minutes: clock / 60 };
}

afterEach(() => {
  game?.destroy();
  game = null;
  setAutoStart(true);
});

describe('La Defensa de Arica, played', () => {
  for (const sea of [true, false])
    for (const half of [true, false])
      it(`reaches the last cartridge with the guns ${sea ? 'on the ships' : 'on the batteries'} and the 8th ${half ? 'split' : 'in the north'}`, () => {
        const { bot, minutes } = play({ sea, half });
        const left = game.mission.def.objectives.filter((o: { id: string }) => bot.state(o.id) === 'activo');
        expect(game.mission.won, JSON.stringify(left.map((o: { id: string }) => o.id))).toBe(true);
        // The player here never hesitates.
        expect(minutes).toBeGreaterThan(8);
        expect(minutes).toBeLessThan(18);
        for (const n of [1, 2, 3]) expect(bot.state(`a1_cajas_${n}`), `boxes ${n}`).toBe('completed');
        expect(bot.state(half ? 'a2_norte' : 'a2_medio')).toBe('failed');
        for (const n of [1, 2, 3]) expect(bot.state(`a2_impacto_${n}`) === 'completed', `round ${n}`).toBe(sea);
      }, 90_000);

  it('falls too soon for whoever leaves the forts to die', () => {
    const { bot } = play({ sea: true, half: false, bare: true });
    // The Unión got away all the same.
    expect(bot.state('a1_fin')).toBe('completed');
    expect(bot.state('a1_cajas_1')).toBe('failed');
    expect(bot.state('a3_repliega')).toBe('failed');
    expect(game.mission.ended).toBe(true);
    expect(game.mission.won).toBe(false);
  }, 90_000);
});

describe('the plaza', () => {
  const y = (p: { x: number; z: number }) => sampleAuthoredHeight(ARICA_HEIGHTFIELD, p.x, p.z);

  it('stands the Morro over the town and the sea, with the forts on their knolls', () => {
    const { morro, pueblo, sanJose, hondonada, cerroGordo } = ARICA_PLACES;
    expect(y(morro) - y(pueblo)).toBeGreaterThan(11);
    expect(y(pueblo)).toBeGreaterThan(y(sanJose) - 1);
    expect(y(hondonada)).toBeLessThan(Math.min(y(morro), y(cerroGordo)));
  });

  it('floats every ship', () => {
    game = headlessMission('m9_guerra_pacifico');
    const courses = [
      ARICA_COURSE,
      ARICA_COCHRANE,
      ARICA_SORTIE,
      ARICA_HUASCAR.comes,
      ARICA_HUASCAR.goes,
      ARICA_UNION.sighted,
      ARICA_UNION.enters,
      ARICA_UNION.leaves,
    ].flatMap((c): readonly { x: number; z: number }[] => c.path);
    const boats = Object.values(ARICA_LIGHTERS).flatMap((l) => [l.a, l.b]);
    for (const p of [ARICA_MONITOR, ...courses, ...boats])
      expect(game.terrain.isWater(p.x, p.z), JSON.stringify(p)).toBe(true);
  });

  it('is reached on foot everywhere the defence goes', () => {
    game = headlessMission('m9_guerra_pacifico');
    const paths = game.pathfinder;
    for (const o of game.mission.def.objectives.filter((o: any) => o.pos && o.kind === 'hold')) {
      const p = game.resolveMissionPoint(o.pos);
      expect(paths.componentAt(p.x, p.z), o.id).toBe(paths.mainComponent());
    }
  });
});
