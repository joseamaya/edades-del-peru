import { describe, it, expect } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { COMMANDERS } from '../src/model/defs/commanders';
import { UnitKind } from '../src/core/types';

const mission = (id: string) => MISSIONS.find((m) => m.id === id)!;

describe('republic campaign contract', () => {
  it('marks Bolognesi and Cáceres as field commanders with an accent', () => {
    expect(COMMANDERS.bolognesi.fieldCommander).toBe(true);
    expect(COMMANDERS.bolognesi.accent).toBeTruthy();
    expect(COMMANDERS.caceres.fieldCommander).toBe(true);
    expect(COMMANDERS.caceres.accent).toBeTruthy();
  });

  it('puts the Junín label on the pampa and gives the charge twelve riders', () => {
    const m8 = mission('m8_independencia');
    const label = m8.layout!.labels!.find((entry) => entry.text === 'Pampa de Junín')!;
    // The camp is at 0.35; the hold is 32 m east of it.
    expect(label.x).toBeGreaterThan(0.42);
    const charge = m8.triggers.find((tr) => tr.id === 't_wave_1')!;
    const wave = charge.effects.find((fx) => fx.type === 'wave');
    if (wave?.type !== 'wave') throw new Error('missing Junín charge');
    expect(wave.units).toEqual([
      { kind: UnitKind.REALISTA_DRAGON, count: 8 },
      { kind: UnitKind.CAVALRY, count: 4 },
    ]);
    const junin = m8.triggers.find((tr) => tr.id === 't_junin')!;
    expect(junin.effects.some((fx) => fx.type === 'withdraw')).toBe(true);
  });
});
