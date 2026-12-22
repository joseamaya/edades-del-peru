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

  it("keeps the independence armies off the Republic era's republican and rifle cards", () => {
    for (const civ of [CivId.REALISTAS, CivId.PATRIOTAS]) {
      for (const kind of [UnitKind.SOLDIER, UnitKind.MUSKETEER, UnitKind.RIFLEMAN]) {
        const card = unitDisplayDescription(kind, civ, Era.REPUBLIC);
        expect(card, `${civ} ${kind}`).not.toMatch(/Rep[uú]blica|republicano|rifle/);
        expect(card, `${civ} ${kind}`).toContain('fusil de chispa');
      }
    }
    expect(unitDisplayName(UnitKind.SOLDIER, CivId.REALISTAS, Era.REPUBLIC)).toBe('Infante realista');
    expect(unitDisplayName(UnitKind.RIFLEMAN, CivId.PATRIOTAS, Era.REPUBLIC)).toBe('Cazador');
  });

  it('shows the War of the Pacific line as breech-loading infantry, not elite marksmen', () => {
    for (const civ of [CivId.REPUBLIC, CivId.CHILE]) {
      expect(unitDisplayName(UnitKind.RIFLEMAN, civ, Era.REPUBLIC), civ).not.toContain('Élite');
      expect(unitDisplayDescription(UnitKind.RIFLEMAN, civ, Era.REPUBLIC), civ).toContain('fusil');
      expect(unitDisplayDescription(UnitKind.SOLDIER, civ, Era.REPUBLIC), civ).toContain('bayoneta');
      expect(unitDisplayDescription(UnitKind.ARTILLERY, civ, Era.REPUBLIC), civ).not.toContain('Asedio');
    }
    // «de la República» is Peru's name in the game: Chile's assault infantry must not carry it.
    expect(unitDisplayDescription(UnitKind.SOLDIER, CivId.CHILE, Era.REPUBLIC)).not.toMatch(/Rep[uú]blica/);
  });
});
