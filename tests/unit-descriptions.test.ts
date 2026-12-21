import { describe, expect, it } from 'vitest';
import { CivId, Era, UnitKind } from '../src/core/types';
import { unitDisplayDescription, unitDisplayName } from '../src/model/defs/units';

describe('unit cards', () => {
  it('shows the conquest hueste as sword-and-buckler men and its Andean allies as auxiliaries', () => {
    expect(unitDisplayName(UnitKind.SOLDIER, CivId.HUESTE_INDIANA, Era.VICEROYALTY)).toBe('Rodelero');
    const soldier = unitDisplayDescription(UnitKind.SOLDIER, CivId.HUESTE_INDIANA, Era.VICEROYALTY);
    expect(soldier).toContain('rodela');
    expect(soldier).not.toContain('virreinal');
    const ally = unitDisplayDescription(UnitKind.INCA_WARRIOR, CivId.HUESTE_INDIANA, Era.VICEROYALTY);
    expect(ally).toContain('Auxiliar andino');
    expect(ally).not.toContain('imperial');
  });
});
