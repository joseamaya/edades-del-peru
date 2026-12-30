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

  it('puts the Junín label on the pampa and outnumbers its first line', () => {
    const m8 = mission('m8_independencia');
    const label = m8.layout!.labels!.find((entry) => entry.text === 'Pampa de Junín')!;
    expect(label.x).toBeGreaterThan(0.42);
    // Canterac comes at them with all his cavalry, and with nothing else.
    const charge = m8.triggers.find((tr) => tr.id === 't_canterac')!;
    const wave = charge.effects.find((fx) => fx.type === 'wave');
    if (wave?.type !== 'wave') throw new Error('missing Junín charge');
    expect(wave.units.map((u) => u.kind)).toEqual([UnitKind.REALISTA_DRAGON, UnitKind.CAVALRY]);
    expect(wave.tactic?.kind).toBe('charge');
    const riders = wave.units.reduce((sum, u) => sum + u.count, 0);
    // More of them than of the squadrons caught in the strait.
    const front = m8.start.units!.reduce((sum, u) => sum + u.count, 0) - 9;
    expect(riders).toBeGreaterThan(front);
  });
});
