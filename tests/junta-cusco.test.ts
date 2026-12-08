import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { getEducational } from '../src/campaign/defs/educational';
import { tutorialForMission } from '../src/campaign/defs/tutorials';
import { getAuthoredSite } from '../src/model/defs/sites';
import { unitTrainableInPeriod } from '../src/model/defs/units';
import { BuildingKind, CivId, Era, HistoricalPeriod, UnitKind } from '../src/core/types';

const JUNTA = MISSIONS.find((m) => m.id === 'm_junta_cusco')!;

describe('La Junta del Cusco', () => {
  it('is the 256 m model mission of La Independencia', () => {
    expect(JUNTA.modelMission).toBe(true);
    expect(JUNTA.map.size).toBe(256);
    expect(JUNTA.map.type).toBe('andes');
    expect(JUNTA.unitSpeedScale).toBe(0.75);
    expect(JUNTA.period).toBe(HistoricalPeriod.INDEPENDENCE);
    // The period card reads 1821–1824; the mission itself is 1814–1815.
    expect(JUNTA.periodNote).toContain('1814–1815');
    expect(JUNTA.startingEra).toBe(Era.REPUBLIC);
    expect(JUNTA.playerCiv).toBe(CivId.PATRIOTAS);
    expect(JUNTA.enemyCiv).toBe(CivId.REALISTAS);
    expect(JUNTA.playerName).toBe('Junta del Cusco');

    const site = getAuthoredSite(JUNTA.layout?.site?.id);
    expect(site?.id).toBe('cusco_junta_site');
    expect(site?.heightField?.worldSize).toBe(256);
    expect(site?.heightField?.ground?.size).toBe(128);
  });

  it('plays four acts, raising the expedition ramada and the Llalli battery by deliveries and work turns', () => {
    const first = JUNTA.objectives.find((o) => o.id === 'a1_cabildo')!;
    expect(first.kind).toBe('inspect');
    expect(first.hidden).toBeFalsy();
    for (const o of JUNTA.objectives.filter((o) => !['a1_cabildo', 'a3_pumacahua'].includes(o.id))) {
      expect(o.hidden, o.id).toBe(true);
    }
    // The leader is protected from the start: losing him before the last act must fail the mission.
    expect(JUNTA.objectives.find((o) => o.id === 'a3_pumacahua')!.hidden).toBeFalsy();

    const acts = JUNTA.triggers.flatMap((t) => t.effects.filter((fx) => fx.type === 'act'));
    expect(acts.map((fx) => (fx.type === 'act' ? fx.kicker.split(' ·')[0] : ''))).toEqual([
      'Acto I',
      'Acto II',
      'Acto III',
      'Acto IV',
    ]);
    const goal = (id: string) => JUNTA.objectives.find((o) => o.id === id)!;
    expect(goal('a1_viveres')).toMatchObject({
      kind: 'deliver',
      resource: 'food',
      count: 300,
      heritageId: 'junta_viveres',
    });
    expect(goal('a1_expedicion')).toMatchObject({ kind: 'hold', unitKind: UnitKind.WORKER, afterPhase: 'expedicion' });
    expect(goal('a3_piedra')).toMatchObject({
      kind: 'deliver',
      resource: 'stone',
      count: 300,
      heritageId: 'junta_bateria',
    });
    expect(goal('a3_bateria')).toMatchObject({ kind: 'hold', unitKind: UnitKind.WORKER, afterPhase: 'bateria' });
    // The deliveries outweigh the starting stock: the provisions and the stone are gathered.
    expect(JUNTA.startingResources.food).toBeLessThan(300);
    expect(JUNTA.startingResources.stone).toBeLessThan(300);

    const site = getAuthoredSite(JUNTA.layout?.site?.id)!;
    expect(site.phases?.phases).toEqual(['ciudad', 'expedicion', 'bateria_obras', 'bateria']);
    expect(site.heritageSince).toEqual({ junta_bateria: 'bateria_obras' });
    const phases = JUNTA.triggers.flatMap((t) =>
      t.effects.flatMap((fx) => (fx.type === 'site_phase' ? [fx.phase] : [])),
    );
    expect(phases).toEqual(['expedicion', 'bateria_obras', 'bateria']);

    const activated = new Set(
      JUNTA.triggers.flatMap((t) =>
        t.effects.flatMap((fx) => (fx.type === 'objective' && fx.state === 'activate' ? [fx.objectiveId] : [])),
      ),
    );
    for (const o of JUNTA.objectives.filter((o) => o.hidden)) expect(activated.has(o.id), o.id).toBe(true);
    // A party tests the ford while the crew digs: the work turn is guarded.
    expect(JUNTA.triggers.find((t) => t.id === 't_tanteo')!.condition).toEqual({
      type: 'objective',
      objectiveId: 'a3_bateria',
      state: 'activate',
    });
  });

  it('makes the historical dilemma playable: hold the pass and save the leaders', () => {
    const apacheta = JUNTA.objectives.find((o) => o.id === 'a2_batalla')!;
    expect(apacheta.kind).toBe('hold');
    expect(apacheta.minUnits).toBeGreaterThan(1);
    const umachiri = JUNTA.objectives.find((o) => o.id === 'a4_resistir')!;
    expect(umachiri.kind).toBe('hold');
    expect(umachiri.time).toBeGreaterThan(0);
    expect(JUNTA.objectives.find((o) => o.id === 'a3_pumacahua')!.kind).toBe('protect');
    expect(JUNTA.objectives.find((o) => o.id === 'a3_melgar')!.optional).toBe(true);
    // The optional goals never gate victory.
    const required = JUNTA.objectives.filter((o) => !o.optional).map((o) => o.id);
    expect(required).not.toContain('a3_artilleria');
  });

  it('keeps the roster inside the Independence period', () => {
    expect(JUNTA.allowedUnits).toEqual(expect.arrayContaining([UnitKind.WORKER, UnitKind.PATRIOTA_MONTONERA]));
    for (const unit of JUNTA.allowedUnits!) {
      expect(unitTrainableInPeriod(unit, HistoricalPeriod.INDEPENDENCE, CivId.PATRIOTAS), unit).toBe(true);
    }
    for (const unit of [UnitKind.TANK, UnitKind.ANTI_AIR, UnitKind.NUCLEAR]) {
      expect(JUNTA.allowedUnits).not.toContain(unit);
    }
    expect(JUNTA.allowedBuildings).toEqual(expect.arrayContaining([BuildingKind.BARRACKS, BuildingKind.FORTRESS]));
  });

  it('ships a tutorial and an epilogue that tells the documented defeat', () => {
    const tutorial = tutorialForMission('m_junta_cusco')!;
    const ids = tutorial.steps.map((step) => step.id);
    expect(ids).toContain('cabildo');
    expect(ids).toEqual(['select', 'cabildo', 'cuartel', 'viveres', 'bateria']);
    const edu = getEducational('m_junta_cusco')!;
    expect(edu.epilogue).toContain('Umachiri');
    expect(edu.epilogue).toContain('Melgar');
    expect(edu.sources.length).toBeGreaterThan(0);
    expect(JUNTA.commanders).toEqual(['pumacahua', 'melgar', 'ramirez_orozco']);
  });
});
