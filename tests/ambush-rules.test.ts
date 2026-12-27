import { afterEach, describe, expect, it } from 'vitest';
import { Mission } from '../src/campaign/Mission';
import type { MissionDef } from '../src/campaign/types';
import { setAutoStart, type Game } from '../src/core/Game';
import { OrderKind, UnitKind } from '../src/core/types';
import { burnAt, type BurnPatch } from '../src/model/defs/hazards';
import { headlessMission } from './headless';

const GRASS: BurnPatch = {
  kind: 'burn',
  event: 'grass_fire',
  x: 0.5,
  z: 0.5,
  rx: 0.1,
  rz: 0.1,
  wind: { x: -1, z: 0 },
  damage: 6,
};

let game: Game | null = null;
afterEach(() => {
  game?.destroy();
  game = null;
  setAutoStart(true);
});

/** A bare mission of our own on a board that already has ground and two sides. */
function board(extra: Partial<MissionDef>): { game: Game; mission: Mission } {
  game = headlessMission('m6_chimu_inca');
  for (const u of game.units.values()) u.die();
  const def: MissionDef = { ...game.missionDef!, objectives: [], triggers: [], ...extra };
  const mission = new Mission(game, def, () => {});
  mission.start();
  return { game, mission };
}

describe('the player gives the word', () => {
  it('closes a signal goal with his button, once, and only while it is open', () => {
    const { mission } = board({
      objectives: [
        { id: 'ahora', kind: 'signal', title: 'Da la señal', call: { label: '¡Ahora!' } },
        { id: 'luego', kind: 'signal', title: 'Otra', hidden: true, call: { label: 'Otra' } },
        { id: 'espera', kind: 'wait', time: 900, title: 'Espera' },
      ],
    });
    expect(mission.openSignals().map((o) => o.id)).toEqual(['ahora']);
    expect(mission.signal('luego')).toBe(false);
    expect(mission.signal('espera')).toBe(false);
    expect(mission.signal('ahora')).toBe(true);
    expect(mission.signal('ahora')).toBe(false);
    expect(mission.openSignals()).toEqual([]);
  });
});

describe('men in ambush', () => {
  const setup = () => {
    const { game, mission } = board({
      objectives: [
        { id: 'oculta', kind: 'signal', title: 'Oculta', call: { label: 'Oculta' } },
        { id: 'ahora', kind: 'signal', title: 'Ahora', call: { label: '¡Ahora!' } },
      ],
      lookouts: [{ pos: { dx: 170, dz: 90 }, radius: 12, from: 30, opens: 'oculta', closes: 'ahora' }],
      covers: [{ pos: { dx: 150, dz: 90 }, radius: 14, spot: 5, from: 'oculta', until: 'ahora' }],
    });
    const mine = game.spawnScriptedUnit(UnitKind.SOLDIER, 0, 150, 90);
    const foe = game.spawnScriptedUnit(UnitKind.SOLDIER, 1, mine.pos.x + 9, mine.pos.z);
    const seen = () => game.enemiesNear(foe.pos.x, foe.pos.z, 30, 1).includes(mine);
    const tick = () => {
      game.match.rebuildSpatial();
      mission.update(0.3, 0);
    };
    return { mission, mine, foe, seen, tick };
  };

  it('are not seen until the word is given', () => {
    const { mission, mine, seen, tick } = setup();
    tick();
    expect(mine.hidden).toBe(false);
    expect(seen()).toBe(true);
    mission.signal('oculta');
    tick();
    expect(mine.hidden).toBe(true);
    expect(seen()).toBe(false);
    mission.signal('ahora');
    tick();
    expect(seen()).toBe(true);
  });

  it('watch the ground below while somebody is up there, until the word', () => {
    const { mission, mine } = setup();
    expect(mission.watched()).toEqual([]);
    mission.signal('oculta');
    expect(mission.watched()).toEqual([{ x: 170, z: 90, radius: 12 }]);
    mine.pos.x = 80;
    expect(mission.watched()).toEqual([]);
    mine.pos.x = 150;
    mission.signal('ahora');
    expect(mission.watched()).toEqual([]);
  });

  it('are found by an enemy who walks into them, and give themselves away when sent to attack', () => {
    const { mission, mine, foe, seen, tick } = setup();
    mission.signal('oculta');
    foe.pos.x = mine.pos.x + 2;
    tick();
    expect(seen()).toBe(true);
    foe.pos.x = mine.pos.x + 9;
    tick();
    expect(seen()).toBe(false);
    mine.issueOrder({ kind: OrderKind.ATTACK, entityId: foe.id });
    tick();
    expect(seen()).toBe(true);
  });
});

describe('characters history keeps alive', () => {
  it('spares an untouchable lord and takes a captain prisoner', () => {
    const { game } = board({});
    const lord = game.spawnScriptedUnit(UnitKind.SOLDIER, 1, 150, 90);
    const captain = game.spawnScriptedUnit(UnitKind.SOLDIER, 1, 152, 90);
    lord.fate = 'untouchable';
    captain.fate = 'captive';
    const full = lord.hp;
    lord.takeDamage(999);
    captain.takeDamage(999);
    captain.takeDamage(999);
    expect(lord.hp).toBe(full);
    expect(captain.dead).toBe(false);
    expect(captain.yielded).toBe(true);
    const near = game.enemiesNear(150, 90, 20, 0);
    expect(near).not.toContain(lord);
    expect(near).not.toContain(captain);
  });
});

describe('a grass fire', () => {
  it('runs with the wind and leaves black ground behind', () => {
    const at = (level: number, x: number) => burnAt(GRASS, 100, level, x, 50)!;
    expect(burnAt(GRASS, 100, 0, 50, 50)).toBeNull();
    expect(burnAt(GRASS, 100, 0.5, 61, 50), 'outside the grass').toBeNull();
    expect(at(0.5, 56), 'upwind, already burnt').toBeGreaterThan(1);
    expect(at(0.5, 44), 'downwind, not yet').toBeLessThan(0);
    expect(at(1, 40.5)).toBeGreaterThan(0.5);
  });

  it('burns whoever it catches, on either side, and spares who stands off the grass', () => {
    const base = board({});
    const size = base.game.settings.mapSize;
    const patch: BurnPatch = { ...GRASS, x: 150 / size, z: 90 / size };
    const def: MissionDef = {
      ...base.game.missionDef!,
      objectives: [{ id: 'w', kind: 'wait', time: 900, title: 'w' }],
      triggers: [],
      layout: { ...base.game.missionDef!.layout, hazards: [patch] },
    };
    const mission = new Mission(base.game, def, () => {});
    mission.start();
    const mine = base.game.spawnScriptedUnit(UnitKind.SOLDIER, 0, 150, 90);
    const foe = base.game.spawnScriptedUnit(UnitKind.SOLDIER, 1, mine.pos.x, mine.pos.z + 2);
    const away = base.game.spawnScriptedUnit(UnitKind.SOLDIER, 0, 150, 90 + 0.1 * size + 14);
    base.game.environment.grass_fire = 0.2;
    mission.update(1, 0);
    expect(mine.hp).toBe(mine.maxHp);
    base.game.environment.grass_fire = 0.5;
    mission.update(1, 0);
    expect(mine.hp).toBeLessThan(mine.maxHp);
    expect(foe.hp).toBeLessThan(foe.maxHp);
    expect(away.hp).toBe(away.maxHp);
  });
});
