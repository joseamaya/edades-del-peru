import { describe, it, expect } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { postColonialWeaponFor } from '../src/model/defs/postColonialCharacters';
import { REBELDE_SPEC } from '../src/model/defs/rebeldeCharacters';

const mission = (id: string) => MISSIONS.find((m) => m.id === id)!;

describe('objective-bound campaign waves', () => {
  it('makes the host of Chimor answer the crossing of its river, not a clock', () => {
    const m6 = mission('m6_chimu_inca');
    expect(m6.triggers.find((t) => t.id === 't_valle')!.condition).toEqual({
      type: 'objective',
      objectiveId: 'a4_valle',
      state: 'completed',
    });
  });

  it('holds the entrance of Paramonga with twenty men', () => {
    const m6 = mission('m6_chimu_inca');
    const garrison = m6.triggers.find((t) => t.id === 't_entrada_guardia')!;
    const reinforce = garrison.effects.find((fx) => fx.type === 'reinforce');
    expect(reinforce).toBeDefined();
    if (reinforce?.type !== 'reinforce') return;
    expect(reinforce.units.reduce((sum, u) => sum + u.count, 0)).toBe(20);
    expect(reinforce.objective).toBe('position');
  });

  it('gives Yahuar Pampa the highland vegetation kit instead of broadleaf trees', () => {
    const vegetation = mission('m5_yahuar_pampa').mapOverrides?.vegetation;
    expect(mission('m5_yahuar_pampa').mapOverrides?.vegetationKit).toBe('andes');
    expect(vegetation?.density).toBeCloseTo(0.08);
    expect(vegetation?.groundCoverWeights?.ichu).toBeGreaterThan(1);
    expect(vegetation?.variants?.broad).toBe(0);
    expect(vegetation?.variants?.needle).toBe(0);
    expect(vegetation?.variants?.molle).toBeGreaterThan(0);
  });

  it('gives the rebel line a spear and keeps the musket for the ranged role', () => {
    expect(postColonialWeaponFor('soldier', REBELDE_SPEC.weapon, true)).toBe('spear');
    expect(postColonialWeaponFor('ranged', REBELDE_SPEC.weapon, true)).toBe('musket');
  });
});
