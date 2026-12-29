import { describe, expect, it } from 'vitest';
import { Ammunition } from '../src/campaign/Ammunition';
import type { MissionAmmunition, ObjState } from '../src/campaign/types';
import { UnitKind } from '../src/core/types';
import { headlessMission } from './headless';

const DEF: MissionAmmunition = {
  resource: 'silver',
  kinds: [UnitKind.RIFLEMAN],
  perShot: 5,
  crates: [{ pos: { dx: 50, dz: 0 }, radius: 10, from: 'open', until: 'shut' }],
  pouches: { rounds: 20, from: 'search', until: 'leave', goal: 'gathered', laid: [{ dx: 0, dz: 30 }] },
};

function setup(silver: number) {
  const states: Record<string, ObjState> = {};
  const stock = { food: 0, wood: 0, silver, stone: 0 };
  const man = (x: number, z: number, owner = 0) =>
    ({ owner, kind: UnitKind.RIFLEMAN, pos: { x, y: 0, z }, dead: false, stats: { range: 13 } }) as any;
  const units = [man(0, 0), man(50, 5)];
  const taken: number[] = [];
  const ammo = new Ammunition(DEF, {
    units: () => units,
    stock: () => stock as any,
    state: (id) => states[id],
    resolve: (p) => ({ x: p.dx, z: p.dz }),
    collected: (rounds) => void taken.push(rounds),
  });
  return { ammo, states, stock, units, taken, man };
}

describe('ammunition', () => {
  it('spends the common stock, except beside an open crate', () => {
    const { ammo, states, stock, units, man } = setup(12);
    ammo.spend(units[0]);
    expect(stock.silver).toBe(7);
    ammo.spend(man(0, 0, 1));
    expect(stock.silver, 'the enemy spends nothing of ours').toBe(7);
    states.open = 'completed';
    ammo.spend(units[1]);
    expect(stock.silver).toBe(7);
    states.shut = 'completed';
    ammo.spend(units[1]);
    ammo.spend(units[1]);
    expect(stock.silver, 'never below nothing').toBe(0);
  });

  it('leaves the bayonet to whoever has no cartridge, and gives the rifle back', () => {
    const { ammo, states, stock, units } = setup(0);
    states.open = 'completed';
    ammo.update();
    expect(units.map((u) => u.stats.range)).toEqual([0, 13]);
    stock.silver = 5;
    ammo.update();
    expect(units.map((u) => u.stats.range)).toEqual([13, 13]);
  });

  it('lets the living take the pouches of the fallen, once', () => {
    const { ammo, states, stock, units, taken } = setup(0);
    units[1].dead = true;
    ammo.update();
    expect(ammo.pouches, 'nobody searches the dead before he must').toHaveLength(0);
    states.search = 'completed';
    ammo.update();
    expect(ammo.pouches).toHaveLength(1);
    units[0].pos.z = 29;
    ammo.update();
    ammo.update();
    expect(ammo.pouches).toHaveLength(0);
    expect(stock.silver).toBe(20);
    expect(taken).toEqual([20]);
  });

  it('keeps the pouches through a save', () => {
    const first = setup(0);
    first.states.search = 'completed';
    first.ammo.update();
    const second = setup(0);
    second.states.search = 'completed';
    second.ammo.applySave(JSON.parse(JSON.stringify(first.ammo.toSave())));
    second.ammo.update();
    expect(second.ammo.pouches).toEqual([{ x: 0, z: 30 }]);
  });

  it('halves what comes over the wall, and nothing at arm’s length', () => {
    const game: any = headlessMission('m_miraflores');
    try {
      const ours = { owner: 0, pos: { x: 109, y: 0, z: 165 } };
      const foe = (z: number) => ({ x: 109, z });
      expect(game.mission.shelter(ours, foe(180))).toBe(0.5);
      expect(game.mission.shelter(ours, foe(167))).toBe(1);
      expect(game.mission.shelter({ ...ours, pos: { x: 109, y: 0, z: 200 } }, foe(210))).toBe(1);
    } finally {
      game.destroy();
    }
  });
});
