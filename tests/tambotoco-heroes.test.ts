import { afterEach, describe, expect, it } from 'vitest';
import { Game, setAutoStart } from '../src/core/Game';
import { DEFAULT_SETTINGS } from '../src/core/Config';
import { OrderKind, UnitKind } from '../src/core/types';
import { heroMight, withHeroMight } from '../src/model/defs/heroMight';
import { getUnitStats } from '../src/model/defs/units';
import { TAMBOTOCO_HUANAYPATA, TAMBOTOCO_SAUASERAY } from '../src/campaign/defs/missions/m_tambotoco';

let game: Game | null = null;

function tambotoco(): Game {
  setAutoStart(false);
  game = new Game(
    {
      ...DEFAULT_SETTINGS,
      missionId: 'm_tambotoco',
      fogOfWar: false,
      cinematic: false,
      showHints: false,
      soundEnabled: false,
    },
    null,
    null,
    false,
    true,
  );
  game.ais.length = 0;
  return game;
}

afterEach(() => {
  game?.destroy();
  game = null;
  setAutoStart(true);
});

const tagged = (g: Game, tag: string) => [...g.units.values()].find((u) => u.tag === tag)!;

describe('the Ayar the legend makes strong', () => {
  it('names only the siblings whose strength Sarmiento tells', () => {
    expect(heroMight('ayar_cachi')).toBeDefined();
    expect(heroMight('mama_huaco')).toBeDefined();
    expect(heroMight('manco_capac')).toBeDefined();
    for (const tag of ['ayar_uchu', 'ayar_auca', 'mama_ocllo', 'mama_ipacura', 'mama_raua', undefined, null]) {
      expect(heroMight(tag), String(tag)).toBeUndefined();
    }
    const base = { hp: 50, attack: 10 } as ReturnType<typeof getUnitStats>;
    expect(withHeroMight(base, 'ayar_uchu')).toBe(base);
    expect(withHeroMight(base, 'ayar_cachi').attack).toBeGreaterThan(base.attack);
  });

  it('spawns them stronger than the unit that carries them, at full health', () => {
    const g = tambotoco();
    const slinger = [...g.units.values()].find((u) => u.kind === UnitKind.MUSKETEER && !u.tag)!;
    const soldier = [...g.units.values()].find((u) => u.kind === UnitKind.SOLDIER && !u.tag)!;
    const cachi = tagged(g, 'ayar_cachi');
    expect(cachi.kind).toBe(UnitKind.MUSKETEER);
    expect(cachi.stats.attack).toBeGreaterThan(slinger.stats.attack * 2);
    expect(cachi.maxHp).toBeGreaterThan(slinger.maxHp);
    expect(cachi.hp).toBe(cachi.maxHp);
    const manco = tagged(g, 'manco_capac');
    expect(manco.maxHp).toBeGreaterThan(soldier.maxHp * 2);
    expect(manco.hp).toBe(manco.maxHp);
    // An ordinary sibling stays an ordinary unit.
    expect(tagged(g, 'ayar_uchu').maxHp).toBe(soldier.maxHp);
  });

  it('keeps a wounded hero wounded, and never compounds the strength', () => {
    const g = tambotoco();
    const manco = tagged(g, 'manco_capac');
    const full = manco.maxHp;
    const attack = manco.stats.attack;
    manco.hp = full - 30;
    // A restored save and a re-equipped unit both call it again.
    manco.applyHeroMight(false);
    manco.applyHeroMight(true);
    expect(manco.maxHp).toBe(full);
    expect(manco.stats.attack).toBe(attack);
    expect(manco.hp).toBe(full - 30);
    // Fresh stats (a new era's) take the strength once more, and a wound is kept.
    manco.stats = getUnitStats(manco.kind, manco.era);
    manco.applyHeroMight(false);
    expect(manco.maxHp).toBe(full);
    expect(manco.hp).toBe(full - 30);
  });
});

describe('the leader the mission is lost with', () => {
  const pursuit = (stance?: 'agresivo') => {
    const g = tambotoco();
    const manco = tagged(g, 'manco_capac');
    for (const u of [...g.units.values()]) if (u !== manco) g.dismissUnit(u.id);
    if (stance) manco.setCombatStance(stance);
    const post = { x: manco.pos.x, z: manco.pos.z };
    const foe = g.spawnScriptedUnit(UnitKind.SOLDIER, 1, post.x - 5, post.z);
    foe.setCombatStance('pasivo');
    foe.issueOrder({ kind: OrderKind.MOVE, target: { x: post.x - 70, z: post.z } });
    let farthest = 0;
    for (let i = 0; i < 40 * 30; i++) {
      foe.hp = foe.maxHp;
      g.update(1 / 30, i / 30);
      farthest = Math.max(farthest, Math.hypot(manco.pos.x - post.x, manco.pos.z - post.z));
    }
    return { stance: manco.combatStance, farthest };
  };

  it('does not run after a foe across the map, unless the player says so', () => {
    const held = pursuit();
    expect(held.stance).toBe('defensivo');
    expect(held.farthest).toBeLessThan(16);
    game?.destroy();
    expect(pursuit('agresivo').farthest).toBeGreaterThan(30);
  });
});

describe('a leader among armed friends', () => {
  const stepsOut = (escorted: boolean) => {
    const g = tambotoco();
    const manco = tagged(g, 'manco_capac');
    for (const u of g.units.values()) if (u !== manco) u.dead = true;
    const post = { x: manco.pos.x, z: manco.pos.z };
    manco.setCombatStance('defensivo');
    if (escorted) g.spawnScriptedUnit(UnitKind.SOLDIER, 0, post.x + 2, post.z).setCombatStance('pasivo');
    const slinger = g.spawnScriptedUnit(UnitKind.MUSKETEER, 1, post.x - 10, post.z);
    slinger.setCombatStance('pasivo');
    let farthest = 0;
    for (let i = 0; i < 6 * 30; i++) {
      slinger.hp = slinger.maxHp;
      if (i === 30) manco.takeDamage(1, slinger.id);
      manco.update(1 / 30, i / 30);
      farthest = Math.max(farthest, Math.hypot(manco.pos.x - post.x, manco.pos.z - post.z));
    }
    return farthest;
  };

  it('leaves whoever shoots from afar to them, and answers when alone', () => {
    expect(stepsOut(true)).toBeLessThan(2);
    game?.destroy();
    expect(stepsOut(false)).toBeGreaterThan(4);
  });
});

describe('a people that flees its land', () => {
  it('breaks the routed men, sends them away and rallies them where they are sent', () => {
    const g = tambotoco();
    const mission = g.mission as unknown as {
      applyEffect(fx: unknown): void;
      battleGroups: { update(dt: number): void };
    };
    const at = TAMBOTOCO_HUANAYPATA;
    const men = [0, 1, 2].map((i) => g.spawnScriptedUnit(UnitKind.SOLDIER, 1, at.x + i, at.z));
    const far = g.spawnScriptedUnit(UnitKind.SOLDIER, 1, at.x + 60, at.z + 60);
    mission.applyEffect({
      type: 'withdraw',
      owner: 1,
      from: { dx: at.x, dz: at.z },
      radius: 20,
      pos: { dx: TAMBOTOCO_SAUASERAY.x, dz: TAMBOTOCO_SAUASERAY.z },
      rout: true,
    });
    for (const man of men) expect(man.routed, 'the men in the circle break').toBe(true);
    expect(far.routed, 'a man outside the circle does not').toBe(false);
    // After the rally time they hold where they were sent, turning on no one on the way.
    mission.battleGroups.update(1);
    for (const man of men) expect(man.routed).toBe(true);
    mission.battleGroups.update(30);
    for (const man of men) {
      expect(man.routed).toBe(false);
      expect(man.combatStance).toBe('defensivo');
    }
  });
});
