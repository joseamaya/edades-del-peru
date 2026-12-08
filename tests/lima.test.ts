import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { getEducational } from '../src/campaign/defs/educational';
import { tutorialForMission } from '../src/campaign/defs/tutorials';
import { getAuthoredSite } from '../src/model/defs/sites';
import { unitTrainableInPeriod } from '../src/model/defs/units';
import { BuildingKind, CivId, Era, HistoricalPeriod, UnitKind } from '../src/core/types';

const LIMA = MISSIONS.find((m) => m.id === 'm_lima')!;

describe('La Ciudad de los Reyes', () => {
  it('is the 256 m conquest opening of El Virreinato', () => {
    expect(LIMA.modelMission).toBe(true);
    expect(LIMA.map.size).toBe(256);
    expect(LIMA.map.type).toBe('coast');
    expect(LIMA.unitSpeedScale).toBe(0.75);
    expect(LIMA.period).toBe(HistoricalPeriod.VICEROYALTY);
    expect(LIMA.periodNote).toContain('1535');
    expect(LIMA.startingEra).toBe(Era.VICEROYALTY);
    expect(LIMA.playerCiv).toBe(CivId.HUESTE_INDIANA);
    expect(LIMA.enemyCiv).toBe(CivId.INCA);
    expect(LIMA.playerName).toBe('Hueste indiana');

    const site = getAuthoredSite(LIMA.layout?.site?.id);
    expect(site?.id).toBe('lima_site');
    expect(site?.heightField?.worldSize).toBe(256);
    expect(site?.heightField?.size).toBe(129);
    expect(site?.heightField?.ground?.size).toBe(128);
    // The 1821 siege battery's proxy is only pickable from a phase the founding never reaches.
    expect(site?.heritageProxies.map((p) => p.id)).toEqual(['lima_plaza', 'lima_bateria_callao']);
    expect(site?.style).toBe('colonial');
    // El cerco de Lima (1821) goes on past `ciudad` to its siege battery; the founding stops there.
    expect(site?.phases?.phases).toEqual(['traza', 'obras', 'ciudad', 'sitio_obras', 'sitio']);
    const phases = LIMA.triggers.flatMap((t) =>
      t.effects.filter((fx) => fx.type === 'site_phase').map((fx) => (fx.type === 'site_phase' ? fx.phase : '')),
    );
    expect(phases).toEqual(['obras', 'ciudad']);
  });

  it('plays four acts: found, raise the city, hold and break the siege', () => {
    const goal = (id: string) => LIMA.objectives.find((o) => o.id === id)!;
    expect(goal('a1_traza').kind).toBe('inspect');
    expect(goal('a1_solares')).toMatchObject({ kind: 'hold', unitKind: UnitKind.WORKER, afterPhase: 'obras' });
    expect(goal('a1_solares').consume).toEqual({ resource: 'food', perSecond: 1.5 });
    expect(goal('a1_cabildo').buildingKind).toBe(BuildingKind.MARKET);
    expect(goal('a2_madera')).toMatchObject({
      kind: 'deliver',
      resource: 'wood',
      count: 300,
      heritageId: 'lima_plaza',
    });
    expect(goal('a2_piedra')).toMatchObject({
      kind: 'deliver',
      resource: 'stone',
      count: 150,
      heritageId: 'lima_plaza',
    });
    expect(goal('a2_obra')).toMatchObject({ kind: 'hold', unitKind: UnitKind.WORKER, afterPhase: 'ciudad' });
    expect(goal('a3_cerco').kind).toBe('hold');
    expect(goal('a4_ruptura').kind).toBe('destroy');
    expect(goal('obj_pizarro').kind).toBe('protect');
    // Every act goal after the first waits for its act; the deliveries outweigh the starting stock.
    for (const o of LIMA.objectives.filter((o) => o.id !== 'a1_traza' && o.id !== 'obj_pizarro')) {
      expect(o.hidden, o.id).toBe(true);
    }
    expect(LIMA.startingResources.wood).toBeLessThan(300);
    expect(LIMA.startingResources.stone).toBeLessThan(150);
    const acts = LIMA.triggers.flatMap((t) => t.effects.filter((fx) => fx.type === 'act'));
    expect(acts.map((fx) => (fx.type === 'act' ? fx.kicker.split(' ·')[0] : ''))).toEqual([
      'Acto II',
      'Acto III',
      'Acto IV',
    ]);
  });

  it('keeps the founding works out of reach of the siege until August 1536', () => {
    expect(LIMA.enemy.attacks).toBe(false);
    const waves = LIMA.triggers.filter((t) => t.effects.some((fx) => fx.type === 'wave'));
    for (const t of waves) {
      const after = t.condition.type === 'objective' ? t.condition.objectiveId : t.condition.type;
      expect(['a2_obra', 'a3_cerco'], t.id).toContain(after);
    }
  });

  it('keeps the founding and the siege as the historical problem', () => {
    expect(LIMA.layout?.canal).toBeUndefined();
    expect(LIMA.history).toContain('1535');
    expect(LIMA.victory).toContain('Cusco');
    expect(LIMA.objectives.find((o) => o.id === 'a3_curacas')!.optional).toBe(true);
  });

  it('keeps the roster inside the conquest', () => {
    expect(LIMA.allowedUnits).toEqual(
      expect.arrayContaining([UnitKind.WORKER, UnitKind.SOLDIER, UnitKind.MUSKETEER, UnitKind.CAVALRY]),
    );
    for (const unit of LIMA.allowedUnits!) {
      expect(unitTrainableInPeriod(unit, HistoricalPeriod.VICEROYALTY, CivId.HUESTE_INDIANA), unit).toBe(true);
    }
    expect(LIMA.allowedUnits).not.toContain(UnitKind.RIFLEMAN);
    expect(LIMA.allowedUnits).not.toContain(UnitKind.SNIPER);
    expect(LIMA.allowedUnits).not.toContain(UnitKind.TANK);
  });

  it('brings the falconete with the 1536 siege, not the 1535 foundation', () => {
    expect(LIMA.start.units?.some((u) => u.kind === UnitKind.ARTILLERY)).toBe(false);
    expect(LIMA.allowedUnits).not.toContain(UnitKind.ARTILLERY);
    expect(LIMA.allowedBuildings).not.toContain(BuildingKind.FACTORY);
    expect(LIMA.allowedTechs).not.toContain('siege_engines');
    expect(LIMA.allowedTechs).not.toContain('bow_and_bolas');
    expect(LIMA.allowedTechs).toContain('shock_cavalry');
    expect(LIMA.unitNames?.[UnitKind.ARTILLERY]).toBe('Falconete');
    const siege = LIMA.triggers.find((t) => t.id === 't_obra')!;
    expect(
      siege.effects.some((e) => e.type === 'reinforce' && e.units.some((u) => u.kind === UnitKind.ARTILLERY)),
    ).toBe(true);
  });

  it('fields the Andean allies as Andean units, not as Spanish soldiers', () => {
    expect(LIMA.start.units?.some((u) => u.kind === UnitKind.INCA_WARRIOR)).toBe(true);
    expect(LIMA.unitNames?.[UnitKind.INCA_WARRIOR]).toBe('Aliado andino');
    const curacas = LIMA.triggers.find((t) => t.id === 't_curacas')!;
    expect(
      curacas.effects.some((e) => e.type === 'reinforce' && e.units.some((u) => u.kind === UnitKind.INCA_WARRIOR)),
    ).toBe(true);
  });

  it('ships a tutorial and an epilogue that leaves Cusco besieged', () => {
    const tutorial = tutorialForMission('m_lima')!;
    expect(tutorial.steps.map((s) => s.id)).toEqual(['select', 'traza', 'solares', 'cabildo', 'entregas', 'cerco']);
    const edu = getEducational('m_lima')!;
    expect(edu.epilogue).toContain('Cusco');
    expect(edu.sources.length).toBeGreaterThan(0);
    expect(LIMA.commanders).toEqual(['pizarro', 'quizu_yupanqui']);
  });
});
