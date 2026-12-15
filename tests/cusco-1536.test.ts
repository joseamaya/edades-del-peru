import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { tutorialForMission } from '../src/campaign/defs/tutorials';
import { getAuthoredSite } from '../src/model/defs/sites';
import {
  CUSCO_1536_PIRCAS,
  CUSCO_1536_PIRCA_GATE,
  CUSCO_1536_QOLLQAS,
  CUSCO_1536_WORKS_LAYOUT,
  cusco1536WorksBlockers,
} from '../src/model/defs/cusco1536Works';
import { CUSCO_CITY_PLAZA, CUSCO_CITY_SACSAY } from '../src/model/defs/cuscoCity';
import { CivId, HistoricalPeriod, UnitKind } from '../src/core/types';

const CUSCO = MISSIONS.find((m) => m.id === 'm_cusco_1536')!;
const goal = (id: string) => CUSCO.objectives.find((o) => o.id === id)!;
const trigger = (id: string) => CUSCO.triggers.find((t) => t.id === id)!;

describe('Cusco en llamas', () => {
  it('runs on the 320 m map and raises the qollqas and the siege pircas as phases of its own site', () => {
    expect(CUSCO.modelMission).toBe(true);
    expect(CUSCO.map.size).toBe(320);
    expect(CUSCO.unitSpeedScale).toBe(0.9);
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
    // Each works piece swaps for its finished asset.
    expect(CUSCO_1536_WORKS_LAYOUT.filter((p) => p.asset === 'pirca_works')).toHaveLength(2);
    for (const p of CUSCO_1536_WORKS_LAYOUT.filter((p) => p.asset === 'pirca_works')) {
      expect(p.phaseAssets).toEqual({ pircas: 'pirca' });
    }
  });

  it('feeds the works from the army depot, never from a hand-over at the card', () => {
    // No direct deliveries: the resources are gathered into the store and the turns spend them.
    expect(CUSCO.objectives.filter((o) => o.kind === 'deliver')).toEqual([]);
    expect(CUSCO.objectives.filter((o) => o.heritageId !== undefined)).toEqual([]);

    for (const id of ['a1_maiz', 'a1_materiales', 'a3_acopio']) {
      expect(goal(id).kind, id).toBe('gather');
      expect(goal(id).stockpile, id).toBeDefined();
    }
    for (const id of ['a1_qollqas', 'a3_pircas']) {
      const o = goal(id);
      expect(o.kind, id).toBe('hold');
      expect(o.unitKind, id).toBe(UnitKind.WORKER);
      expect(o.awaitsCall, id).toBe(true);
      expect(o.startsAt, id).toBeDefined();
      expect(o.consume?.store, id).toBe('mill');
      expect(o.consume?.materials, id).toBeDefined();
      expect(o.raisesPhase, id).toBe(o.afterPhase);
    }
    expect(goal('a1_qollqas').consume?.materials).toEqual({ stone: 100, wood: 60 });
    expect(goal('a3_pircas').consume?.materials).toEqual({ stone: 150, wood: 50 });
    // The turns are called from their cards: completing the stockpile does not start them by itself.
    for (const [triggerId, objectiveId] of [
      ['t_materiales', 'a1_qollqas'],
      ['t_acopio_pircas', 'a3_pircas'],
    ] as const) {
      expect(
        trigger(triggerId).effects.some((fx) => fx.type === 'objective' && fx.objectiveId === objectiveId),
        triggerId,
      ).toBe(false);
    }
    // The depot is the player's own building, and it is the stone dropsite.
    expect(goal('a1_deposito')).toMatchObject({ kind: 'build', buildingKind: 'mill' });
    expect(CUSCO.buildingDropTypes?.mill).toContain('stone');
    // The army lives on what it gathers: the opening stock does not cover the works.
    expect(CUSCO.startingResources.food).toBeLessThan(150);
    expect(CUSCO.startingResources.stone).toBe(0);
  });

  it('plays four acts and keeps the documented Sacsayhuamán sequence', () => {
    const acts = CUSCO.triggers.flatMap((t) => t.effects.filter((fx) => fx.type === 'act'));
    expect(acts.map((fx) => (fx.type === 'act' ? fx.kicker.split(' ·')[0] : ''))).toEqual([
      'Acto II',
      'Acto III',
      'Acto IV',
    ]);
    // The occupation is a cleared hold; the withdrawal is required and the longer defence is the choice.
    expect(goal('a2_sacsay')).toMatchObject({ kind: 'hold', minUnits: 6, clearEnemies: true });
    expect(goal('a2_repliegue').requires).toBe('a2_sacsay');
    expect(goal('a2_sostener')).toMatchObject({ optional: true, requires: 'a2_sacsay' });
    // When the garrison withdraws the Spanish garrison returns to the fortress: never kept by the Incas.
    const recovery = trigger('t_repliegue');
    expect(recovery.condition).toEqual({ type: 'objective', objectiveId: 'a2_repliegue', state: 'completed' });
    expect(
      recovery.effects.some(
        (fx) =>
          fx.type === 'wave' &&
          fx.owner === 1 &&
          fx.pos.dx === CUSCO_CITY_SACSAY.x &&
          fx.pos.dz === CUSCO_CITY_SACSAY.z,
      ),
    ).toBe(true);
    expect(recovery.effects.some((fx) => fx.type === 'site_phase' && fx.phase === 'pircas_obras')).toBe(true);
    // The roofs burn once Sacsayhuamán is taken, not from the opening.
    expect(CUSCO.fires?.every((f) => f.objectiveId === 'a2_sacsay')).toBe(true);
  });

  it('separates the sowing dispersion from the end of the siege and wins with the army, not just Manco', () => {
    expect(goal('a4_siembra').requires).toBe('a3_cerco');
    expect(goal('a4_reagrupa').requires).toBe('a4_siembra');
    expect(goal('a4_retaguardia').requires).toBe('a4_reagrupa');
    expect(goal('a4_salida')).toMatchObject({ kind: 'reach', entityTag: 'manco_inca', requires: 'a4_retaguardia' });
    expect(goal('a4_ejercito')).toMatchObject({ kind: 'hold', minUnits: 9, requires: 'a4_retaguardia' });
    expect(goal('obj_manco').kind).toBe('protect');
    // Every act goal after the first waits for its act.
    for (const o of CUSCO.objectives.filter((o) => o.id !== 'a1_deposito' && o.id !== 'obj_manco')) {
      expect(o.hidden, o.id).toBe(true);
    }
    // The retreat road is a march across the map, not a point beside the camp.
    const exit = CUSCO.layout!.departure!;
    const camp = CUSCO.layout!.base!;
    expect(Math.hypot(exit.x - camp.x, exit.z - camp.z) * CUSCO.map.size).toBeGreaterThan(100);
  });

  it('keeps the qollqas out of the war and breaks cavalry on the pits', () => {
    expect(CUSCO.enemy.attacks).toBe(false);
    expect(CUSCO.enemy.economy).toBe(false);
    const waves = CUSCO.triggers.filter((t) => t.effects.some((fx) => fx.type === 'wave'));
    const allowed = ['a2_marcha', 'a2_sacsay', 'a2_repliegue', 'a3_pircas', 'a3_cerco', 'a4_retaguardia'];
    for (const t of waves) {
      expect(t.condition.type, t.id).toBe('objective');
      const after = t.condition.type === 'objective' ? t.condition.objectiveId : '';
      expect(allowed, t.id).toContain(after);
    }
    // The horses ride at the crew raising the pircas: a cavalry sally answers the work turn.
    const sally = trigger('t_jinetes');
    expect(sally.condition).toEqual({ type: 'objective', objectiveId: 'a3_pircas', state: 'activate' });
    expect(sally.effects.some((e) => e.type === 'wave' && e.units.some((u) => u.kind === UnitKind.CAVALRY))).toBe(true);
    // The pits answer horses only, both as a condition and as damage, and are armed by the works.
    const pits = trigger('t_hoyos');
    expect(pits.repeat).toBe(true);
    expect(pits.requiresAll).toEqual(['a3_pircas']);
    expect(pits.condition).toMatchObject({ type: 'enemy_in_area', unitKinds: [UnitKind.CAVALRY] });
    const strike = pits.effects.find((fx) => fx.type === 'strike');
    expect(strike).toMatchObject({ type: 'strike', owner: 1, unitKinds: [UnitKind.CAVALRY] });
  });

  it('draws the barricade line across the campiña road, clear of the city and of Sacsayhuamán', () => {
    // Two 12 m walls 18 m apart leave the road through a 6 m gate.
    expect(CUSCO_1536_PIRCAS.map((p) => p.x)).toEqual([CUSCO_1536_PIRCA_GATE.x, CUSCO_1536_PIRCA_GATE.x]);
    expect(Math.abs(CUSCO_1536_PIRCAS[0].z - CUSCO_1536_PIRCAS[1].z)).toBe(18);
    const gate = CUSCO_1536_PIRCA_GATE;
    expect(Math.hypot(gate.x - CUSCO_CITY_PLAZA.x, gate.z - CUSCO_CITY_PLAZA.z)).toBeGreaterThan(24 + 30);
    // The line stands south of Sacsayhuamán's terraces (their footprint reaches 10.5 m from the anchor).
    for (const b of cusco1536WorksBlockers().filter((b) => b.since === 'pircas_obras')) {
      expect(b.z - b.d / 2).toBeGreaterThan(CUSCO_CITY_SACSAY.z + 10.5);
    }
    // The storehouses are the army's, on the terrace by the camp.
    expect(Math.hypot(CUSCO_1536_QOLLQAS.x - 70, CUSCO_1536_QOLLQAS.z - 178)).toBeLessThan(24);

    // The pick volume covers the drawn walls and their pits, not a cross-street band.
    const proxy = getAuthoredSite('cusco_inca_site')!.heritageProxies.find((p) => p.id === 'cusco_pircas')!;
    expect(proxy.w).toBe(8);
    expect(proxy.d).toBe(30);
    for (const b of cusco1536WorksBlockers().filter((b) => b.since === 'pircas_obras')) {
      expect(Math.abs(b.x - proxy.x) + b.w / 2).toBeLessThanOrEqual(proxy.w / 2);
      expect(Math.abs(b.z - proxy.z) + b.d / 2).toBeLessThanOrEqual(proxy.d / 2);
    }
  });

  it('teaches the depot, the works, the fortress, the siege and the retreat', () => {
    expect(tutorialForMission('m_cusco_1536')!.steps.map((s) => s.id)).toEqual([
      'deposito',
      'qollqas',
      'sacsay',
      'pircas',
      'cerco',
      'retirada',
    ]);
  });
});
