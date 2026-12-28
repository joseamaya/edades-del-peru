import { afterEach, describe, expect, it } from 'vitest';
import { setAutoStart } from '../src/core/Game';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { headlessMission } from './headless';
import { yahuarBot, type YahuarPlan } from './yahuar-bot';

let game: any = null;

/** Plays until the mission ends, or until `stop` says so. */
function play(plan: YahuarPlan, stop?: (state: (id: string) => string) => boolean) {
  game = headlessMission('m5_yahuar_pampa');
  // The headless terrain has no ground wear to clear when a building falls or the site changes phase.
  game.terrain.clearWear = () => {};
  const press = (id: string) =>
    game.mission.objective(id).kind === 'signal' ? game.mission.signal(id) : game.mission.activateObjective(id);
  const bot = yahuarBot(game, plan, press);
  let clock = 0;
  for (let s = 0; s < 1500 && !game.mission.ended && !stop?.(bot.state); s++) {
    bot.think();
    for (let i = 0; i < 20 && !game.mission.ended; i++) game.update(1 / 20, (clock += 1 / 20));
  }
  return { bot, minutes: clock / 60 };
}

const living = (tag: string): any[] => [...game.units.values()].filter((u: any) => u.tag === tag && !u.dead);
const army = () => [...game.units.values()].filter((u: any) => u.owner === 0 && !u.dead && !u.bystander).length;
const step = (seconds: number) => {
  for (let i = 0; i < seconds * 20; i++) game.update(1 / 20, 500 + i / 20);
};

afterEach(() => {
  game?.destroy();
  game = null;
  setAutoStart(true);
});

describe('Yahuar Pampa, played', () => {
  for (const [parley, ring] of [
    [true, true],
    [false, false],
  ] as const)
    it(`can be won ${parley ? 'after the parley' : 'waiting behind the line'} and ${ring ? 'ringing the wood' : 'riding on'}`, () => {
      const { bot, minutes } = play({ parley, ring, bold: parley });
      const left = game.mission.def.objectives.filter((o: { id: string }) => bot.state(o.id) === 'activo');
      expect(game.mission.won, JSON.stringify(left.map((o: { id: string }) => o.id))).toBe(true);
      expect(minutes).toBeGreaterThan(12);
      expect(bot.state(parley ? 'a1_esperar' : 'a1_parlamento')).toBe('failed');
      expect(bot.state(ring ? 'a5_seguir' : 'a5_rodear')).toBe('failed');
      // Ichupampa is fought: both hosts hold the field instead of marching past the prince on Cusco.
      expect(bot.strength.a4_marcha! - bot.strength.obj_kill!).toBeGreaterThan(3);
    }, 90_000);

  it('gives more time to who parleys, and a worse assault', () => {
    const until = (state: (id: string) => string) => state('a1_alarma') === 'completed';
    const column = () => living('columna_carmenca').length;
    const plan = { ring: false, bold: false };
    const parley = play({ ...plan, parley: true }, until);
    const formed = column();
    expect(parley.bot.state('a1_noche')).toBe('completed');
    expect(living('asto_huaraca'), 'he got away').toEqual([]);
    game.destroy();
    play({ ...plan, parley: false }, until);
    expect(formed).toBeGreaterThan(column());
  }, 60_000);

  it('talks before it fights, falls into night, and leaves no Chanca lord standing by the line', () => {
    const plan = { parley: true, ring: false, bold: false };
    play(plan, (state) => state('a1_palabras') === 'activo');
    expect(living('comitiva_asto').length).toBe(7);
    expect(living('comitiva_asto').every((u) => u.bystander && u.hp === u.maxHp)).toBe(true);
    game.destroy();
    const { bot } = play(plan, (state) => state('a1_rina') === 'completed' || state('a1_alarma') === 'completed');
    expect(bot.state('a1_rina')).toBe('completed');
    step(40);
    expect(game.environment.nightfall).toBe(1);
    expect(living('asto_huaraca'), 'he sleeps in his camp').toEqual([]);
  }, 60_000);

  it('brings both captains fit to the charge on the image', () => {
    const plan = { parley: false, ring: false, bold: false };
    play(plan, (state) => {
      // Beaten at the line, as they are in most matches.
      if (state('a2_sur') !== 'completed')
        for (const tag of ['apu_mayta', 'vicaquirao']) if (living(tag)[0]) living(tag)[0].hp = 1;
      return state('a3_carga') === 'activo';
    });
    for (const tag of ['apu_mayta', 'vicaquirao']) expect(living(tag)[0].hp, tag).toBe(living(tag)[0].maxHp);
  }, 60_000);

  it('lets the people on the hills and Viracocha only look on', () => {
    game = headlessMission('m5_yahuar_pampa');
    step(1);
    const lord = living('inca_viracocha')[0];
    const before = game.players[0].populationUsed;
    expect(lord.bystander).toBe(true);
    expect(lord.targetable).toBe(false);
    lord.stop();
    game.executeCommand(
      { kind: 'order', unitIds: [lord.id], order: { kind: 'move', target: { x: 60, z: 60 } }, clear: true },
      false,
    );
    expect(lord.orderQueue).toHaveLength(0);
    // He is not one of the men the player has to house or can count on.
    expect(before).toBe(army());
    game.mission.runTrigger('t_asalto');
    const watchers = living('gente_cerros');
    expect(watchers.length).toBeGreaterThan(8);
    expect(watchers.every((u) => u.bystander)).toBe(true);
    game.mission.objState.set('a3_carga', 'completed');
    step(1);
    expect(watchers.every((u) => !u.bystander && u.targetable)).toBe(true);
  });

  it('brings more neighbours if they were asked, and more still if they saw Carmenca hold', () => {
    const men = (done: string[]) => {
      game = headlessMission('m5_yahuar_pampa');
      game.terrain.clearWear = () => {};
      step(1);
      for (const id of done) game.mission.objState.set(id, 'completed');
      const before = army();
      game.mission.objState.set('a3_persigue', 'completed');
      step(0.2);
      const came = army() - before;
      game.destroy();
      return came;
    };
    expect([men([]), men(['a1_mensajeros', 'a2_cede']), men(['a1_mensajeros'])]).toEqual([6, 15, 24]);
  });

  it('wins people over by riding on, and nobody by ringing the wood', () => {
    const joined = (choice: string) => {
      game = headlessMission('m5_yahuar_pampa');
      step(1);
      game.mission.objState.set(choice, 'completed');
      const before = army();
      game.mission.objState.set('a5_retorno', 'completed');
      step(0.2);
      const came = army() - before;
      game.destroy();
      return came;
    };
    expect(joined('a5_seguir')).toBe(9);
    expect(joined('a5_rodear')).toBe(0);
  });

  it('beats the captains of Cusco without killing them', () => {
    game = headlessMission('m5_yahuar_pampa');
    step(1);
    for (const tag of ['apu_mayta', 'vicaquirao']) {
      const captain = living(tag)[0];
      captain.takeDamage(99_999);
      expect(captain.dead, tag).toBe(false);
      expect(captain.targetable, tag).toBe(false);
    }
  });

  it('keeps every reach and hold on ground that can be walked', () => {
    game = headlessMission('m5_yahuar_pampa');
    const def = MISSIONS.find((m) => m.id === 'm5_yahuar_pampa')!;
    for (const o of def.objectives) {
      if (!o.pos || !['reach', 'hold'].includes(o.kind)) continue;
      const p = game.resolveMissionPoint(o.pos);
      const spot = game.mainComponentSpot(p.x, p.z);
      expect(Math.hypot(spot.x - p.x, spot.z - p.z), o.id).toBeLessThan(3);
    }
  });
});
