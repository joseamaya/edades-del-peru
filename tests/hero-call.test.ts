import { afterEach, describe, expect, it } from 'vitest';
import { setAutoStart, type Game } from '../src/core/Game';
import { UnitKind } from '../src/core/types';
import { HEARTENED_ATTACK, heroCall } from '../src/model/defs/heroCalls';
import { headlessMission } from './headless';

const CALL = heroCall('tupac_yupanqui')!;

describe("the prince's shell trumpet", () => {
  let game: Game | null = null;
  afterEach(() => {
    game = null;
    setAutoStart(true);
  });
  const start = () => {
    game = headlessMission('m6_chimu_inca');
    const mine = [...game.units.values()].filter((u) => u.owner === 0);
    const hero = mine.find((u) => u.tag === 'tupac_yupanqui')!;
    return { game, mine, hero };
  };
  const call = (g: Game, id: number) => g.executeCommand({ kind: 'heroCall', unitId: id });

  it('heartens the fighters who hear it, not workers, enemies or men out of earshot', () => {
    const { game, mine, hero } = start();
    const far = mine.find((u) => u.kind === UnitKind.SOLDIER)!;
    far.pos.x = hero.pos.x + CALL.radius + 5;
    const foe = mine.filter((u) => u.kind === UnitKind.SOLDIER)[1]!;
    foe.owner = 1;
    expect(call(game, hero.id)).toBe(true);
    expect(mine.filter((u) => u.heartened > 0).length).toBeGreaterThan(20);
    for (const u of [far, foe, ...mine.filter((m) => m.kind === UnitKind.WORKER)]) expect(u.heartened).toBe(0);
  });

  it('strikes harder while it lasts, and only then', () => {
    const { game, mine, hero } = start();
    const man = mine.find((u) => u.kind === UnitKind.SOLDIER)!;
    const blow = () => (man as unknown as { blow(): number }).blow();
    const plain = blow();
    call(game, hero.id);
    expect(blow()).toBeCloseTo(plain * HEARTENED_ATTACK);
    man.update(CALL.seconds + 0.1, 0);
    expect(blow()).toBeCloseTo(plain);
  });

  it('waits before it sounds again, across a save too', () => {
    const { game, mine, hero } = start();
    call(game, hero.id);
    expect(call(game, hero.id)).toBe(false);
    const saved = JSON.parse(JSON.stringify(hero.toSave()));
    hero.callCooldown = 0;
    hero.applySave(saved);
    expect(hero.callCooldown).toBe(CALL.cooldown);
    hero.update(CALL.cooldown, 0);
    expect(call(game, hero.id)).toBe(true);
    const soldier = mine.find((u) => u.kind === UnitKind.SOLDIER)!;
    expect(call(game, soldier.id)).toBe(false);
  });
});
