import { describe, it, expect } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { UnitKind } from '../src/core/types';
import { postColonialWeaponFor } from '../src/model/defs/postColonialCharacters';
import { REBELDE_SPEC } from '../src/model/defs/rebeldeCharacters';

const mission = (id: string) => MISSIONS.find((m) => m.id === id)!;

describe('objective-bound campaign waves', () => {
  it('makes the Chimú counteroffensive answer the cut canal, not a clock', () => {
    const m6 = mission('m6_chimu_inca');
    expect(m6.triggers.find((t) => t.id === 't_wave_1')!.condition).toEqual({
      type: 'objective',
      objectiveId: 'obj_canal',
      state: 'completed',
    });
  });

  it('garrisons Paramonga with eight soldiers and four slingers', () => {
    const m6 = mission('m6_chimu_inca');
    const garrison = m6.triggers.find((t) => t.id === 't_paramonga_guarnicion')!;
    const reinforce = garrison.effects.find((fx) => fx.type === 'reinforce');
    expect(reinforce).toBeDefined();
    if (reinforce?.type !== 'reinforce') return;
    expect(reinforce.units).toEqual([
      { kind: UnitKind.SOLDIER, count: 8 },
      { kind: UnitKind.MUSKETEER, count: 4 },
    ]);
    expect(reinforce.objective).toBe('position');
  });

  it("sends the civil war's waves as Sarmiento's two days unfold", () => {
    const m6b = mission('m6b_guerra_civil');
    // Huanacu-pampa opens with the front and Arampa Yupanqui's flank; the ambush waits for both flanks.
    expect(m6b.triggers.find((t) => t.id === 't_huanacupampa')!.condition).toEqual({
      type: 'objective',
      objectiveId: 'a1_cruce',
      state: 'completed',
    });
    const ambush = m6b.triggers.find((t) => t.id === 't_tupac_atao')!;
    expect(ambush.requiresAll).toEqual(['a3_flanco_s']);
    const flank = m6b.triggers
      .find((t) => t.id === 't_huanacupampa')!
      .effects.find((e) => e.type === 'wave' && e.units.some((u) => u.tag === 'arampa_yupanqui'));
    expect(flank).toBeDefined();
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
