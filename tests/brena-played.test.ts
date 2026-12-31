import { afterEach, describe, expect, it } from 'vitest';
import { setAutoStart } from '../src/core/Game';
import { sampleAuthoredHeight } from '../src/model/defs/authoredTerrain';
import { BRENA_FORD, BRENA_PLACES } from '../src/model/defs/brenaValley';
import { MANTARO_HEIGHTFIELD } from '../src/model/defs/mantaroHeightmap';
import { brenaBot, type BrenaPlan } from './brena-bot';
import { headlessMission } from './headless';

let game: any = null;

/** Plays until the mission ends, `stop` says so or `seconds` go by. */
function play(plan: BrenaPlan, stop?: (state: (id: string) => string) => boolean, seconds = 1200) {
  game = headlessMission('m_brena');
  // The headless terrain has no ground wear to clear when the site changes phase.
  game.terrain.clearWear = () => {};
  const bot = brenaBot(game, plan, (id) => game.mission.signal(id));
  let clock = 0;
  for (let s = 0; s < seconds && !game.mission.ended && !stop?.(bot.state); s++) {
    if (s % 2 === 0) bot.think();
    for (let i = 0; i < 20 && !game.mission.ended; i++) game.update(1 / 20, (clock += 1 / 20));
  }
  return { bot, minutes: clock / 60 };
}
const tagged = (tag: string) => [...game.units.values()].filter((u: any) => u.tag === tag && !u.dead) as any[];

afterEach(() => {
  game?.destroy();
  game = null;
  setAutoStart(true);
});

describe('El brujo de los Andes, played', () => {
  for (const comas of [true, false])
    for (const road of [true, false])
      it(`can be won with the carbines in ${comas ? 'Comas' : 'the valley'} and ${road ? 'by Tarmatambo' : 'from San Juan Cruz'}`, () => {
        const { bot, minutes } = play({ comas, road });
        const left = game.mission.def.objectives.filter((o: { id: string }) => bot.state(o.id) === 'activo');
        expect(game.mission.won, JSON.stringify(left.map((o: { id: string }) => o.id))).toBe(true);
        // The player here never hesitates.
        expect(minutes).toBeGreaterThan(8);
        expect(minutes).toBeLessThan(16);
        expect(bot.state(comas ? 'a1_valle' : 'a1_comas')).toBe('failed');
        expect(bot.state(road ? 'a5_altura' : 'a5_ruinas')).toBe('failed');
      }, 90_000);

  it('can still be won by whoever skips every optional goal', () => {
    const { bot } = play({ comas: true, road: false, bare: true });
    expect(game.mission.won).toBe(true);
    for (const id of ['a1_ollas', 'a2_centro_puente', 'a2_norte_aviso', 'a3_flanco', 'a5_retaguardia'])
      expect(bot.state(id), id).toBe('failed');
  }, 90_000);

  it('can be won with any task in the villages, at Carato or in Chupaca', () => {
    for (const [task, carato] of [
      ['fogata', false],
      ['lanzas', true],
    ] as const) {
      const { bot } = play({ comas: true, road: true, task, carato }, (state) => state('a3_fuego') === 'activo', 500);
      expect(bot.state('a3_fuego'), task).toBe('activo');
      expect(bot.state(`a2_norte_${task}`)).toBe('completed');
      expect(bot.state('a2_norte_puente')).toBe('failed');
      expect(bot.state('a2_llano')).toBe(carato ? 'completed' : 'failed');
      game.destroy();
      game = null;
    }
  }, 90_000);

  it('leaves the villages to themselves until a messenger arrives', () => {
    play({ comas: true, road: true, bare: true }, (state) => state('a2_dias') === 'activo', 500);
    for (const tag of ['huaripampa', 'chongos']) {
      expect(tagged(tag)).toHaveLength(10);
      for (const u of tagged(tag)) expect(u.bystander).toBe(true);
    }
    const [runner] = tagged('chasqui');
    const { x, z } = BRENA_PLACES.huaripampa;
    runner.pos.set(x + 2, runner.pos.y, z);
    for (let i = 0; i < 40; i++) game.update(1 / 20, 0);
    expect(tagged('huaripampa').some((u) => u.bystander)).toBe(false);
    expect(tagged('chongos').every((u) => u.bystander)).toBe(true);
  }, 90_000);

  it('gives the carbines to one side only', () => {
    const men = (comas: boolean, goal: string) => {
      const { bot } = play({ comas, road: true }, (state) => state(goal) === 'activo', 500);
      for (let i = 0; i < 5; i++) game.update(1 / 20, 0);
      const count = bot.men().filter((u) => u.tag === 'comunero').length;
      game.destroy();
      game = null;
      return count;
    };
    expect(men(true, 'a4_norte') - men(false, 'a4_norte')).toBe(7);
  }, 90_000);

  it('lets the sick go by untouched, in the fog', () => {
    play(
      { comas: true, road: false },
      (state) => state('a5_tarma') === 'activo' || state('a5_retaguardia') !== 'pendiente',
    );
    for (let i = 0; i < 400; i++) game.update(1 / 20, 0);
    const sick = [
      ...tagged('enfermos'),
      ...[1, 2, 3].flatMap((n) => [...tagged(`camilla_${n}a`), ...tagged(`camilla_${n}b`)]),
    ];
    expect(sick).toHaveLength(12);
    for (const u of sick) expect([u.bystander, u.targetable, u.hp === u.maxHp]).toEqual([true, false, true]);
  }, 90_000);
});

describe('the valley', () => {
  const y = (p: { x: number; z: number }) => sampleAuthoredHeight(MANTARO_HEIGHTFIELD, p.x, p.z);

  it('hangs the ledge over the road, and is reached on foot everywhere the campaign goes', () => {
    const { galgas, sierralumi, comas, concepcion, tayacaja } = BRENA_PLACES;
    expect(y(galgas) - y(sierralumi)).toBeGreaterThan(5);
    expect(y(comas) - y(concepcion)).toBeGreaterThan(7);
    expect(y(tayacaja) - y(BRENA_PLACES.marcavalle)).toBeGreaterThan(5);
    game = headlessMission('m_brena');
    const paths = game.pathfinder;
    for (const o of game.mission.def.objectives.filter((o: any) => o.pos)) {
      const p = game.resolveMissionPoint(o.pos);
      // The parapet of galgas stands on its own mark: a step behind it will do.
      const reached = [0, 4, 7].some((d) => paths.componentAt(p.x - d, p.z - d) === paths.mainComponent());
      expect(reached, o.id).toBe(true);
    }
  });

  it('is crossed by one ford', () => {
    expect(y(BRENA_FORD)).toBeGreaterThan(1.45);
    expect(y(BRENA_FORD)).toBeLessThan(2.2);
    const { sicaya, chupaca, huaripampa, chongos, concepcion, huancayo } = BRENA_PLACES;
    for (const west of [sicaya, chupaca, huaripampa, chongos]) expect(west.x).toBeLessThan(BRENA_FORD.x);
    for (const east of [concepcion, huancayo]) expect(east.x).toBeGreaterThan(BRENA_FORD.x);
  });
});
