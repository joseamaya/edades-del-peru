import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { tutorialForMission } from '../src/campaign/defs/tutorials';
import { getAuthoredSite } from '../src/model/defs/sites';
import {
  CUSCO_1536_PIRCAS,
  CUSCO_1536_PIRCA_GATE,
  CUSCO_1536_WORKS_LAYOUT,
  cusco1536WorksBlockers,
} from '../src/model/defs/cusco1536Works';
import { CUSCO_CITY_PLAZA, CUSCO_CITY_SACSAY } from '../src/model/defs/cuscoCity';
import { CivId, HistoricalPeriod, UnitKind } from '../src/core/types';

const CUSCO = MISSIONS.find((m) => m.id === 'm_cusco_1536')!;
const goal = (id: string) => CUSCO.objectives.find((o) => o.id === id)!;

describe('Cusco en llamas', () => {
  it('raises the qollqas and the siege pircas as phases of its own site', () => {
    expect(CUSCO.modelMission).toBe(true);
    expect(CUSCO.map.size).toBe(256);
    expect(CUSCO.period).toBe(HistoricalPeriod.VICEROYALTY);
    expect(CUSCO.playerCiv).toBe(CivId.INCA);
    const site = getAuthoredSite(CUSCO.layout?.site?.id)!;
    expect(site.id).toBe('cusco_inca_site');
    expect(site.phases?.phases).toEqual(['alzamiento', 'qollqas', 'pircas_obras', 'pircas']);
    expect(site.heritageProxies.map((p) => p.id)).toEqual(['cusco_ushnu', 'cusco_qollqas', 'cusco_pircas']);
    // The barricades' card appears with the works, not before.
    expect(site.heritageSince).toEqual({ cusco_pircas: 'pircas_obras' });
    const phases = CUSCO.triggers.flatMap((t) =>
      t.effects.filter((fx) => fx.type === 'site_phase').map((fx) => (fx.type === 'site_phase' ? fx.phase : '')),
    );
    expect(phases).toEqual(['qollqas', 'pircas_obras', 'pircas']);
    // Each works piece swaps for its finished asset; the qollqa works give way to the row.
    expect(CUSCO_1536_WORKS_LAYOUT.filter((p) => p.asset === 'pirca_works')).toHaveLength(2);
    for (const p of CUSCO_1536_WORKS_LAYOUT.filter((p) => p.asset === 'pirca_works')) {
      expect(p.phaseAssets).toEqual({ pircas: 'pirca' });
    }
  });

  it('plays four acts: the qollqas, Sacsayhuamán, the pircas and the siege, the withdrawal', () => {
    expect(goal('a1_maiz')).toMatchObject({
      kind: 'deliver',
      resource: 'food',
      count: 300,
      heritageId: 'cusco_qollqas',
    });
    expect(goal('a1_qollqas')).toMatchObject({ kind: 'hold', unitKind: UnitKind.WORKER, afterPhase: 'qollqas' });
    expect(goal('a1_qollqas').consume).toEqual({ resource: 'food', perSecond: 1.5 });
    expect(goal('a2_sacsay')).toMatchObject({ kind: 'hold', minUnits: 6, time: 60 });
    expect(goal('a3_piedra')).toMatchObject({
      kind: 'deliver',
      resource: 'stone',
      count: 200,
      heritageId: 'cusco_pircas',
    });
    expect(goal('a3_pircas')).toMatchObject({ kind: 'hold', unitKind: UnitKind.WORKER, afterPhase: 'pircas' });
    expect(goal('a3_cerco')).toMatchObject({ kind: 'hold', minUnits: 6, consume: { resource: 'food', perSecond: 6 } });
    expect(goal('a3_suministros').optional).toBe(true);
    expect(goal('a4_retirada')).toMatchObject({ kind: 'reach', entityTag: 'manco_inca' });
    expect(goal('a4_repliegue')).toMatchObject({ kind: 'hold', minUnits: 8, requires: 'a3_cerco' });
    expect(goal('obj_manco').kind).toBe('protect');
    // Every act goal after the first waits for its act; the deliveries outweigh the starting stock.
    for (const o of CUSCO.objectives.filter((o) => o.id !== 'a1_maiz' && o.id !== 'obj_manco')) {
      expect(o.hidden, o.id).toBe(true);
    }
    expect(CUSCO.startingResources.food).toBeLessThan(300);
    expect(CUSCO.startingResources.stone).toBeLessThan(200);
    const acts = CUSCO.triggers.flatMap((t) => t.effects.filter((fx) => fx.type === 'act'));
    expect(acts.map((fx) => (fx.type === 'act' ? fx.kicker.split(' ·')[0] : ''))).toEqual([
      'Acto I',
      'Acto II',
      'Acto III',
      'Acto IV',
    ]);
    // The roofs burn once Sacsayhuamán is taken, not from the opening.
    expect(CUSCO.fires?.every((f) => f.objectiveId === 'a2_sacsay')).toBe(true);
  });

  it('keeps the qollqas out of the war: the plaza sorties only once the army has marched', () => {
    expect(CUSCO.enemy.attacks).toBe(false);
    expect(CUSCO.enemy.economy).toBe(false);
    const waves = CUSCO.triggers.filter((t) => t.effects.some((fx) => fx.type === 'wave'));
    for (const t of waves) {
      expect(t.condition.type, t.id).toBe('objective');
      const after = t.condition.type === 'objective' ? t.condition.objectiveId : '';
      expect(['a2_sacsay', 'a3_pircas'], t.id).toContain(after);
    }
    // The horses ride at the crew raising the pircas: a cavalry sally answers the work turn.
    const sally = CUSCO.triggers.find((t) => t.id === 't_jinetes')!;
    expect(sally.condition).toEqual({ type: 'objective', objectiveId: 'a3_pircas', state: 'activate' });
    expect(sally.effects.some((e) => e.type === 'wave' && e.units.some((u) => u.kind === UnitKind.CAVALRY))).toBe(true);
  });

  it('draws the barricade line across the campiña road, clear of the city and of Sacsayhuamán', () => {
    // Two 12 m walls 18 m apart leave the road through a 6 m gate.
    expect(CUSCO_1536_PIRCAS.map((p) => p.x)).toEqual([CUSCO_1536_PIRCA_GATE.x, CUSCO_1536_PIRCA_GATE.x]);
    expect(Math.abs(CUSCO_1536_PIRCAS[0].z - CUSCO_1536_PIRCAS[1].z)).toBe(18);
    const gate = CUSCO_1536_PIRCA_GATE;
    expect(Math.hypot(gate.x - CUSCO_CITY_PLAZA.x, gate.z - CUSCO_CITY_PLAZA.z)).toBeGreaterThan(24 + 30);
    // Sacsayhuamán's terraces run 28 m either side of its anchor, 7 m deep; the walls stay out of them.
    for (const b of cusco1536WorksBlockers().filter((b) => b.since === 'pircas_obras')) {
      expect(b.x + b.w / 2).toBeLessThan(CUSCO_CITY_SACSAY.x - 28 - 7);
    }
  });

  it('teaches supplying the army, the fortress, guarding a work turn and the hungry siege', () => {
    expect(tutorialForMission('m_cusco_1536')!.steps.map((s) => s.id)).toEqual([
      'qollqas',
      'sacsay',
      'pircas',
      'cerco',
    ]);
  });
});
