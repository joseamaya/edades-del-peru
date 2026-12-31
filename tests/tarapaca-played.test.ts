import { afterEach, describe, expect, it } from 'vitest';
import { setAutoStart } from '../src/core/Game';
import { UnitKind } from '../src/core/types';
import { TARAPACA_HEIGHTFIELD } from '../src/model/defs/tarapacaHeightmap';
import { TARAPACA_CUESTA, TARAPACA_PLACES, TARAPACA_STREAM, TARAPACA_VILLAGE } from '../src/model/defs/tarapacaValley';
import { sampleAuthoredHeight } from '../src/model/defs/authoredTerrain';
import { headlessMission } from './headless';
import { tarapacaBot, type TarapacaPlan } from './tarapaca-bot';

let game: any = null;

/** Plays until the mission ends, `stop` says so or `seconds` go by. */
function play(plan: TarapacaPlan, stop?: (state: (id: string) => string) => boolean, seconds = 1200) {
  game = headlessMission('m_tarapaca');
  // The headless terrain has no ground wear to clear when the site changes phase.
  game.terrain.clearWear = () => {};
  const bot = tarapacaBot(game, plan, (id) => game.mission.signal(id));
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

describe('La quebrada, played', () => {
  for (const front of [true, false])
    for (const shut of [true, false])
      it(`can be won ${front ? 'up the Visagra' : 'round by the north'} and with the ${shut ? 'cuesta shut' : 'guns'} first`, () => {
        const { bot, minutes } = play({ front, shut });
        const left = game.mission.def.objectives.filter((o: { id: string }) => bot.state(o.id) === 'activo');
        expect(game.mission.won, JSON.stringify(left.map((o: { id: string }) => o.id))).toBe(true);
        // The player here never hesitates.
        expect(minutes).toBeGreaterThan(8);
        expect(minutes).toBeLessThan(19);
        expect(bot.state(front ? 'a1_rodeo' : 'a1_frente')).toBe('failed');
        expect(bot.state(shut ? 'a4_pampa' : 'a4_visagra')).toBe('failed');
        expect(tagged('entregados')).toHaveLength(6);
      }, 90_000);

  it('leaves the wounded behind if the march is called at once', () => {
    const { bot } = play({ front: true, shut: false, hurry: true }, (state) => state('a5_salir') === 'activo');
    expect(bot.state('a5_pampa')).toBe('failed');
    expect(bot.state('carga_agua_1')).toBe('failed');
    expect(tagged('heridos_pampa').every((u) => u.bystander)).toBe(true);
  }, 90_000);

  it('still wins with nothing loaded and nobody helped, and says so', () => {
    const { bot } = play({ front: true, shut: false, hurry: true, cold: true });
    expect(game.mission.won).toBe(true);
    expect(bot.state('bonus_muchos')).not.toBe('completed');
    const told = game.mission.aftermath().join(' ');
    expect(told).toContain('Otros 9 se quedaron en ella');
    expect(told).toContain('con los cirujanos, como en 1879');
    expect(told).toContain('apenas queda con qué disparar');
  }, 90_000);

  it('lets water and the rearguard bring everybody up, but for the two who shoulder the load', () => {
    const { bot } = play({ front: true, shut: true, loads: ['agua', 'agua', 'cartuchos'], shoulder: true });
    expect(game.mission.won).toBe(true);
    for (const n of [1, 2, 3]) expect(bot.state(`a5_rendidos_${n}`), String(n)).toBe('completed');
    expect(tagged('mula_agua')).toHaveLength(2);
    const told = game.mission.aftermath().join(' ');
    expect(told).toContain('Otros 2 se quedaron en ella');
    expect(told).toContain('todavía le quedan cartuchos');
  }, 90_000);

  it('keeps what the other pair carries when one is left on the slope', () => {
    play({ front: true, shut: false, loads: ['cartuchos', 'cartuchos', 'heridos'] });
    expect(tagged('mula_cartuchos')).toHaveLength(2);
    const told = game.mission.aftermath().join(' ');
    expect(told).toContain('todavía le quedan cartuchos');
    expect(told).toContain('siguieron la marcha con el ejército');
  }, 90_000);

  it('never fires the captured guns, on either side', () => {
    play({ front: true, shut: true }, (state) => state('a2_pampa') === 'completed', 400);
    const guns = [...game.units.values()].filter((u: any) => u.kind === UnitKind.ARTILLERY && !u.dead) as any[];
    expect(guns.map((u) => [u.owner, u.tag, u.bystander])).toEqual([
      [0, 'tomados', true],
      [0, 'tomados', true],
    ]);
  }, 60_000);
});

describe('the quebrada', () => {
  const y = (p: { x: number; z: number }) => sampleAuthoredHeight(TARAPACA_HEIGHTFIELD, p.x, p.z);

  it('is sunk under the pampa, and reached on foot everywhere the battle goes', () => {
    for (const p of [TARAPACA_PLACES.santaCruz, TARAPACA_PLACES.visagra, TARAPACA_PLACES.borde])
      expect(y(p) - y(TARAPACA_VILLAGE)).toBeGreaterThan(7);
    game = headlessMission('m_tarapaca');
    const paths = game.pathfinder;
    for (const o of game.mission.def.objectives.filter((o: any) => o.pos)) {
      const p = game.resolveMissionPoint(o.pos);
      expect(paths.componentAt(p.x, p.z), o.id).toBe(paths.mainComponent());
    }
    // Sheer between the ways up: a man on the brow above the village cannot step down to it.
    const down = paths.findPath?.({ x: 140, z: 128 }, { x: 166, z: 128 });
    if (down) expect(down.length).toBeGreaterThan(3);
  });

  it('climbs to the sierra by the bends of the cuesta, not across the scree', () => {
    game = headlessMission('m_tarapaca');
    const [foot, top] = [TARAPACA_CUESTA[0], TARAPACA_CUESTA[TARAPACA_CUESTA.length - 1]!];
    const way = [foot, ...game.pathfinder.pathfind(foot.x, foot.z, top.x, top.z)];
    const length = way.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - way[i]!.x, p.z - way[i]!.z), 0);
    expect(length).toBeGreaterThan(130);
    expect(y(top) - y(foot)).toBeGreaterThan(18);
  });

  it('keeps the real order of its places down the stream', () => {
    const { pachica, quillahuasa, visagraPie, sanLorenzo, huarasina } = TARAPACA_PLACES;
    const zs = [pachica, quillahuasa, TARAPACA_VILLAGE, visagraPie, sanLorenzo, huarasina].map((p) => p.z);
    expect(zs).toEqual([...zs].sort((a, b) => a - b));
    const beds = TARAPACA_STREAM.map((p) => y(p));
    expect(Math.max(...beds)).toBeLessThan(6);
  });
});
