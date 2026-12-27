import { describe, expect, it } from 'vitest';
import { City } from '../src/campaign/City';
import { START_BOND } from '../src/campaign/CityProvinces';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { BuildingKind, UnitKind } from '../src/core/types';
import { headlessMission } from './headless';

const WARI = MISSIONS.find((m) => m.id === 'm4_wari')!;
const DEF = WARI.city!;
const PROVINCES = DEF.provinces!;
const at = (id: string) => {
  const p = PROVINCES.centres.find((c) => c.id === id)!.at as { dx: number; dz: number };
  return { x: p.dx, z: p.dz };
};
const SEAT = { x: (PROVINCES.seat as { dx: number }).dx, z: (PROVINCES.seat as { dz: number }).dz };

/** The capital's centre and the named provincial ones, with caravans that arrive the moment they are told to. */
function world(
  centres = ['sur', 'norte'],
  goods: [string, number][] = [
    ['tunicas', 8],
    ['vasijas', 10],
  ],
) {
  let nextId = 1;
  const toasts: string[] = [];
  const game: any = {
    players: [
      {
        resources: { food: 9000, wood: 0, silver: 0, stone: 0 },
        populationUsed: 5,
        populationCap: 5,
        techs: new Set(),
      },
    ],
    units: new Map(),
    buildings: new Map(),
    environment: {},
    isCanalOpen: () => true,
    runtime: {
      canalDistance: () => 0,
      adjustStock: (_o: number, delta: Record<string, number>) => {
        for (const [k, n] of Object.entries(delta)) game.players[0].resources[k] += n;
      },
    },
    harvestedBy: () => 0,
    resolveMissionPoint: (p: { dx: number; dz: number }) => ({ x: p.dx, z: p.dz }),
    dressBuilding: () => {},
    hud: { showToast: (text: string) => toasts.push(text) },
  };
  const market = (p: { x: number; z: number }) => {
    const b = {
      id: nextId++,
      owner: 0,
      kind: BuildingKind.MARKET,
      constructionComplete: true,
      dead: false,
      pos: { ...p },
    };
    game.buildings.set(b.id, b);
    return b;
  };
  const seat = market(SEAT);
  for (const id of centres) market(at(id));
  const caravan = (p = SEAT) => {
    const u: any = { id: 100 + nextId++, owner: 0, kind: UnitKind.CARAVAN, dead: false, pos: { ...p }, orderQueue: [] };
    u.issueOrder = (o: any) => (u.orderQueue = [o]);
    game.units.set(u.id, u);
    return u;
  };
  const make = () =>
    new City(
      game,
      DEF,
      (id) => id === DEF.startsAfter,
      () => false,
      () => true,
    );
  const city = make();
  city.applySave({ ...city.toSave(), active: true, goods });
  /** The caravan reaches where it was going. */
  const arrive = (u: any, c = city) => {
    const target = game.buildings.get(u.orderQueue[0].entityId);
    u.pos = { ...target.pos };
    u.orderQueue = [];
    c.caravanArrived(target.pos.x, target.pos.z);
    return target;
  };
  const run = (seconds: number, c = city) => {
    for (let i = 0; i < seconds; i++) c.update(1);
  };
  return { game, city, make, caravan, arrive, run, seat, toasts };
}

describe('Wari, what it leaves behind', () => {
  it('takes leave of each act before the last in one line, with its basis', () => {
    const acts = WARI.triggers.flatMap((t) => t.effects.flatMap((fx) => (fx.type === 'act' ? [fx] : [])));
    expect(acts.map((fx) => fx.closing?.act)).toEqual(['Acto I', 'Acto II', 'Acto III']);
    for (const { closing } of acts) {
      expect(closing!.text.length, closing!.act).toBeLessThanOrEqual(115);
      expect(closing!.basis, closing!.act).toBeTruthy();
    }
  });
});

it('goes over what the player raised in its farewell, and does not count the houses given at the opening', () => {
  const game: any = headlessMission('m4_wari');
  const places = () => game.mission.farewellShots().map((shot: { title: string }) => shot.title);
  expect([...game.buildings.values()].filter((b) => b.owner === 0 && b.kind === 'house')).toHaveLength(3);
  expect(places()).toEqual(['La capital', 'Cerro Baúl']);
  game.spawnScriptedBuilding('house', 0, 67, 230);
  game.spawnScriptedBuilding('house', 0, 91, 230);
  const { sur } = Object.fromEntries(PROVINCES.centres.map((c) => [c.id, game.resolveMissionPoint(c.at)]));
  game.spawnScriptedBuilding('market', 0, sur.x, sur.z);
  expect(places()).toEqual(['Conchopata', 'La capital', 'Un centro de provincia', 'Cerro Baúl']);
  expect(game.mission.farewellShots()[0].text).toContain('Levantaste 2 casas');
  game.dispose?.();
});

describe('Wari, the city and its provincial centres', () => {
  it('sends an idle caravan with goods to the most distant centre and brings its produce home', () => {
    const { game, city, caravan, arrive, run, seat } = world();
    const u = caravan();
    run(1);
    expect(city.stockOf('tunicas')).toBe(7);
    expect(city.provinces!.states().find((s) => s.coming)?.def.id).toBe('sur');
    arrive(u);
    expect(city.provinces!.bondOf('sur')).toBeGreaterThan(START_BOND + PROVINCES.bond - 1);
    expect(game.players[0].resources.silver).toBe(15);
    // The goods were loaded at the capital: the arrival does not take a second lot.
    expect(city.stockOf('tunicas')).toBe(7);
    run(1);
    expect(arrive(u).id).toBe(seat.id);
    run(1);
    expect(city.provinces!.states().find((s) => s.coming)?.def.id).toBe('norte');
  });

  it('keeps the caravans home without goods, and sends two of them to different centres', () => {
    const empty = world(['sur', 'norte'], []);
    const idle = empty.caravan();
    empty.run(5);
    expect(idle.orderQueue).toHaveLength(0);
    const { city, caravan, run } = world();
    caravan();
    caravan();
    run(1);
    expect(city.provinces!.states().map((s) => s.coming)).toEqual([1, 1]);
  });

  it('is asked for different work by each centre while the drought lasts', () => {
    const { game, city, caravan, run } = world(
      ['sur', 'norte'],
      [
        ['tunicas', 8],
        ['vasijas', 10],
      ],
    );
    game.environment.drought = 1;
    caravan();
    caravan();
    run(1);
    const asked = Object.fromEntries(city.provinces!.states().map((s) => [s.def.id, s.asks]));
    expect(asked).toEqual({ sur: { vasijas: 2 }, norte: { tunicas: 2 } });
    expect(city.provinces!.states().map((s) => s.coming)).toEqual([1, 1]);
    expect([city.stockOf('tunicas'), city.stockOf('vasijas')], 'one load of each').toEqual([6, 8]);
    // With one workshop idle only the centre that asks for its goods waits.
    const short = world(['sur', 'norte'], [['vasijas', 10]]);
    short.game.environment.drought = 1;
    short.run(1);
    expect(short.city.provinces!.states().map((s) => s.short)).toEqual([null, 'tunicas']);
  });

  it('cools the bonds, faster in the drought and slower with the quipus', () => {
    const lost = (setup: (game: any) => void) => {
      const { game, city, run } = world(['sur'], []);
      setup(game);
      run(1);
      run(100);
      return START_BOND - city.provinces!.bondOf('sur')!;
    };
    const plain = lost(() => {});
    expect(plain).toBeCloseTo(PROVINCES.fade * 100, 1);
    expect(lost((g) => (g.environment.drought = 1))).toBeCloseTo(plain * PROVINCES.droughtFade, 1);
    expect(lost((g) => g.players[0].techs.add('quipus_watchers'))).toBeCloseTo(plain * PROVINCES.steady!.fade, 1);
  });

  it('does not warn again while a centre hovers round the line', () => {
    const { city, run, toasts } = world(['sur'], []);
    run(150);
    const warned = () => toasts.filter((text) => text.includes('se aleja')).length;
    expect(warned()).toBe(1);
    // One caravan brings it just over the line, and it drifts back under it.
    city.provinces!.shift(31 - city.provinces!.bondOf('sur')!);
    run(1);
    run(60);
    expect(warned()).toBe(1);
    // Well tended and then forgotten, it is worth a second warning.
    city.provinces!.shift(60 - city.provinces!.bondOf('sur')!);
    run(1);
    run(200);
    expect(warned()).toBe(2);
  });

  it('warns once when a centre drifts away, and counts only the ones close enough', () => {
    const { city, run, toasts } = world(['sur'], []);
    run(150);
    expect(toasts.filter((text) => text.includes('se aleja'))).toHaveLength(1);
    expect(city.provinces!.bonded(START_BOND)).toBe(0);
    expect(city.provinces!.bonded(1, ['norte'])).toBe(0);
    expect(city.provinces!.bonded(1, ['sur'])).toBe(1);
  });

  it('keeps bonds and loads on the road through a save', () => {
    const { city, make, caravan, arrive, run } = world();
    const u = caravan();
    run(3);
    const loaded = make();
    loaded.applySave(JSON.parse(JSON.stringify(city.toSave())));
    expect(loaded.provinces!.states()).toEqual(city.provinces!.states());
    const tunics = loaded.stockOf('tunicas');
    arrive(u, loaded);
    expect(loaded.stockOf('tunicas')).toBe(tunics);
    expect(loaded.provinces!.bondOf('sur')).toBeGreaterThan(START_BOND + PROVINCES.bond - 1);
  });
});
