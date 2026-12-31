import { afterEach, describe, expect, it } from 'vitest';
import { setAutoStart } from '../src/core/Game';
import { REAL_FELIPE_LANDING } from '../src/model/defs/realFelipeWorks';
import { SANTA_ROSA_ANCHOR } from '../src/model/defs/republicCity';
import { headlessMission } from './headless';
import { trial, winsAt } from './trial';
import { felipeBot, type FelipePlan } from './real-felipe-bot';

let game: any = null;
let clock = 0;

function boot() {
  game = headlessMission('m_real_felipe');
  // The headless terrain has no ground wear to clear when the site changes phase.
  game.terrain.clearWear = () => {};
  clock = 0;
}

const run = (seconds: number) => {
  for (let i = 0; i < seconds * 20 && !game.mission.ended; i++) game.update(1 / 20, (clock += 1 / 20));
};

function play(plan: FelipePlan) {
  boot();
  const bot = felipeBot(
    game,
    plan,
    (id) => game.mission.signal(id),
    (id) => game.deliverToHeritage(id),
  );
  while (clock < 1500 && !game.mission.ended) {
    bot.think();
    run(2);
  }
  return { bot, minutes: clock / 60 };
}

afterEach(() => {
  game?.destroy();
  game = null;
  setAutoStart(true);
});

const fired = (id: string): boolean => game.mission.toSave().fired.includes(id);

describe('El último bastión, played', () => {
  for (const cut of [true, false])
    it(`can be won ${cut ? 'cutting the fuses first' : 'storming the Santa Rosa over its mines'}`, () => {
      const { bot, minutes } = play({ cut, families: cut });
      const left = game.mission.def.objectives.filter((o: { id: string }) => bot.state(o.id) === 'activo');
      expect(game.mission.won, JSON.stringify(left.map((o: { id: string }) => o.id))).toBe(true);
      expect(minutes).toBeGreaterThan(9);
      expect(minutes).toBeLessThan(22);
      expect(bot.state(cut ? 'a4_asaltar' : 'a4_guias')).toBe('failed');
      // The mines go off only if nobody cut their fuses.
      expect(fired('t_minas')).toBe(!cut);
      expect(game.players[1].totalLost).toBeGreaterThan(100);
    }, 120_000);

  it('brings the families to Bellavista once the picket is beaten', () => {
    boot();
    const state = (id: string) => game.mission.getObjectiveState(id);
    run(2);
    for (const id of ['a1_pastos', 'a1_canones']) {
      game.mission.complete(id);
      run(0.2);
    }
    const tagged = (tag: string) => [...game.units.values()].filter((u: any) => u.tag === tag && !u.dead) as any[];
    expect(tagged('familias')).toHaveLength(9);
    expect(state('a2_familias')).toBe('activo');
    for (const u of tagged('piquete')) u.die();
    run(80);
    expect(state('a2_familias')).toBe('completed');
    expect(tagged('familias')).toEqual([]);
  }, 60_000);

  it('reaches every place of the siege on foot, whatever is dug', () => {
    boot();
    const pf = game.pathfinder;
    const places = game.mission.def.objectives
      .filter((o: any) => o.pos)
      .map((o: any) => [o.id, game.resolveMissionPoint(o.pos)]);
    places.push(['landing', REAL_FELIPE_LANDING], ['courtyard', SANTA_ROSA_ANCHOR]);
    // Each act is walked in the works of its own time: a later battery may stand on an earlier act's ground.
    const acts: Record<string, RegExp> = {
      cerco: /^a[12]_/,
      bateria_a: /^a3_zapa1/,
      zapa_1: /^a3_(zapa2|piezas)/,
      zapa_2: /^a3_zapa3/,
      zapa_3: /^(a4_|landing|courtyard)/,
      parlamento: /^a5_/,
    };
    for (const [phase, own] of Object.entries(acts)) {
      game.setSitePhase(phase);
      run(0.1);
      for (const [id, p] of places.filter(([id]: [string]) => own.test(id))) {
        // The centre of a work site may lie under its own parapet: a step beside it must be open.
        const beside = [0, 2, -2, 4, -4].flatMap((dx) => [0, 2, -2, 4, -4].map((dz) => [p.x + dx, p.z + dz]));
        const open = beside.some(([x, z]) => pf.componentAt(x, z) === pf.mainComponent());
        expect(open, `${id} in ${phase}`).toBe(true);
      }
    }
  });
});

describe('the enemy does not wait', () => {
  const player = (game: any) =>
    felipeBot(
      game,
      { cut: true, families: true },
      (id) => game.mission.signal(id),
      (id) => game.deliverToHeritage(id),
    );

  it('gives a slow player time to win', () => {
    const { wins, log } = winsAt('m_real_felipe', player, [22, 25, 28]);
    expect(wins, log).toBeGreaterThanOrEqual(2);
  }, 120_000);

  it.each(['a2_fajinas', 'a3_zapa1'])(
    'is lost by whoever lets go at %s',
    (stop) => {
      const { ended, won, menAtStop } = trial('m_real_felipe', player, { stop });
      expect(menAtStop).toBeGreaterThan(20);
      expect({ ended, won }).toEqual({ ended: true, won: false });
    },
    120_000,
  );
});
