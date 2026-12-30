import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { getEducational } from '../src/campaign/defs/educational';
import { tutorialForMission } from '../src/campaign/defs/tutorials';
import { citySkirtBlockers } from '../src/model/defs/cityFabric';
import { colonialCityBlockers } from '../src/model/defs/colonialCity';
import { JUNTA_CUSCO, JUNTA_SIZE } from '../src/model/defs/juntaValley';
import { juntaWorksBlockers } from '../src/model/defs/juntaWorks';
import { getAuthoredSite } from '../src/model/defs/sites';
import { unitTrainableInPeriod } from '../src/model/defs/units';
import { CivId, Era, HistoricalPeriod, UnitKind } from '../src/core/types';

const JUNTA = MISSIONS.find((m) => m.id === 'm_junta_cusco')!;
const goal = (id: string) => JUNTA.objectives.find((o) => o.id === id)!;
const effects = (id: string) => JUNTA.triggers.find((t) => t.id === id)!.effects;

describe('La Junta del Cusco', () => {
  it('runs on its own valley, with the foundry as phases of its site', () => {
    expect(JUNTA.modelMission).toBe(true);
    expect(JUNTA.map.size).toBe(JUNTA_SIZE);
    expect(JUNTA.period).toBe(HistoricalPeriod.INDEPENDENCE);
    // The period card reads 1821–1824; the mission itself is 1814–1815.
    expect(JUNTA.periodNote).toContain('1814–1815');
    expect(JUNTA.startingEra).toBe(Era.REPUBLIC);
    expect(JUNTA.playerCiv).toBe(CivId.PATRIOTAS);
    expect(JUNTA.enemyCiv).toBe(CivId.REALISTAS);
    const site = getAuthoredSite(JUNTA.layout?.site?.id)!;
    expect(site.id).toBe('cusco_junta_site');
    expect(site.phases?.phases).toEqual(['ciudad', 'fundicion_obras', 'fundicion']);
    const phases = JUNTA.triggers.flatMap((t) =>
      t.effects.flatMap((fx) => (fx.type === 'site_phase' ? [fx.phase] : [])),
    );
    expect(phases).toEqual(['fundicion_obras', 'fundicion']);
  });

  it('plays five acts and opens every hidden goal', () => {
    const acts = JUNTA.triggers.flatMap((t) => t.effects.flatMap((fx) => (fx.type === 'act' ? [fx.kicker] : [])));
    // The last act opens the same way whether Ramírez was stopped at the fords or got over one of them.
    expect([...new Set(acts.map((k) => k.split(' ·')[0]))]).toEqual(['Acto II', 'Acto III', 'Acto IV', 'Acto V']);
    const opened = new Set(
      JUNTA.triggers.flatMap((t) =>
        t.effects.flatMap((fx) => (fx.type === 'objective' && fx.state === 'activate' ? [fx.objectiveId] : [])),
      ),
    );
    for (const o of JUNTA.objectives.filter((o) => o.hidden)) expect(opened.has(o.id), o.id).toBe(true);
  });

  it('never makes a target of anybody in the coup', () => {
    const night = effects('t_noche').flatMap((fx) => (fx.type === 'wave' ? fx.units : []));
    expect(night.length).toBeGreaterThan(5);
    const calm = new Set(JUNTA.bystanders!.filter((b) => !b.until).map((b) => b.tag));
    for (const unit of night) expect(calm.has(unit.tag!), unit.tag).toBe(true);
    // The guards are won by Angulo's word, not by numbers.
    for (const id of ['a1_cuartel', 'a1_plaza', 'a1_caja']) expect(goal(id).leadTag).toBe('jose_angulo');
  });

  it('asks its two decisions, and closes the road not taken', () => {
    for (const ids of [
      ['a2_con_pumacahua', 'a2_a_la_paz'],
      ['a5_flancos', 'a5_cubrir'],
    ]) {
      expect(new Set(ids.map((id) => goal(id).group)).size).toBe(1);
      for (const id of ids) expect(goal(id)).toMatchObject({ kind: 'signal', call: expect.any(Object) });
    }
    const failed = (id: string) =>
      effects(id).flatMap((fx) => (fx.type === 'objective' && fx.state === 'fail' ? [fx.objectiveId] : []));
    expect(failed('t_con_pumacahua')).toEqual(['a2_a_la_paz']);
    expect(failed('t_a_la_paz')).toEqual(['a2_con_pumacahua']);
    expect(failed('t_flancos')).toEqual(['a5_cubrir']);
    expect(failed('t_cubrir')).toEqual(['a5_flancos']);
  });

  it('loses the battle whatever is done, and is won by those who leave', () => {
    // The line breaks when its clock runs out, not when the player fails.
    expect(effects('t_linea_rota').some((fx) => fx.type === 'desert')).toBe(true);
    expect(JUNTA.outcome).toBe('retirada');
    expect(goal('a5_salvar').optional).toBeUndefined();
    for (const id of ['bonus_ronda', 'a4_canones', 'bonus_rio', 'bonus_muchos']) {
      expect(goal(id).optional, id).toBe(true);
      expect(goal(id).reward, id).toBeTruthy();
    }
  });

  it('leaves the executions of the leaders to the epilogue', () => {
    const said = JUNTA.triggers.flatMap((t) => t.effects.flatMap((fx) => ('text' in fx ? [fx.text] : [])));
    for (const line of said) expect(line).not.toMatch(/Melgar es fusilado|ejecut|29 de mayo/i);
    expect(JUNTA.victory).toContain('29 de mayo de 1815');
    const edu = getEducational('m_junta_cusco')!;
    expect(edu.epilogue).toContain('Umachiri');
    expect(edu.epilogue).toContain('Melgar');
    expect(edu.epilogue).toContain('es del juego');
    expect(JUNTA.fates).toMatchObject({ picoaga: 'captive', moscoso: 'captive', pumacahua: 'wounded' });
  });

  it('keeps the roster inside the period and never makes a musket', () => {
    for (const unit of JUNTA.allowedUnits!)
      expect(unitTrainableInPeriod(unit, HistoricalPeriod.INDEPENDENCE, CivId.PATRIOTAS), unit).toBe(true);
    expect(JUNTA.allowedUnits).not.toContain(UnitKind.MUSKETEER);
  });

  it('draws the works clear of the city', () => {
    const city = [...colonialCityBlockers(JUNTA_CUSCO, 'ciudad'), ...citySkirtBlockers('cusco_junta_site')];
    for (const w of juntaWorksBlockers())
      for (const b of city)
        expect(
          Math.abs(w.x - b.x) < (w.w + b.w) / 2 + 1 && Math.abs(w.z - b.z) < (w.d + b.d) / 2 + 1,
          `${w.x},${w.z} vs ${b.x},${b.z}`,
        ).toBe(false);
  });

  it('teaches the guards, the two parties, the foundry and the fords', () => {
    expect(tutorialForMission('m_junta_cusco')!.steps.map((s) => s.id)).toEqual([
      'presos',
      'guardias',
      'grupos',
      'fundicion',
      'vados',
    ]);
  });
});
