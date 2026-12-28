import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { tutorialForMission } from '../src/campaign/defs/tutorials';
import { getAuthoredSite } from '../src/model/defs/sites';
import { REAL_FELIPE_CITY_ANCHOR } from '../src/model/defs/republicCity';
import { REAL_FELIPE_SAP } from '../src/model/defs/realFelipeWorks';
import { UnitKind } from '../src/core/types';

const FELIPE = MISSIONS.find((m) => m.id === 'm_real_felipe')!;
const goal = (id: string) => FELIPE.objectives.find((o) => o.id === id)!;
const effects = FELIPE.triggers.flatMap((t) => t.effects);

describe('El último bastión', () => {
  it('plays five acts, one still each and one pause', () => {
    for (const o of FELIPE.objectives) expect(!!o.hidden, o.id).toBe(!['a1_pastos', 'a4_salom'].includes(o.id));
    const acts = effects.flatMap((fx) => (fx.type === 'act' ? [fx] : []));
    expect(acts.map((fx) => fx.kicker.split(' ·')[0])).toEqual(['Acto II', 'Acto III', 'Acto IV', 'Acto V']);
    expect(acts.filter((fx) => fx.pause)).toHaveLength(1);
    expect(new Set(acts.map((fx) => fx.image)).size).toBe(4);
    const activated = new Set(
      effects.flatMap((fx) => (fx.type === 'objective' && fx.state === 'activate' ? [fx.objectiveId] : [])),
    );
    for (const o of FELIPE.objectives.filter((o) => o.hidden)) expect(activated.has(o.id), o.id).toBe(true);
  });

  it('asks for one short delivery only, and digs instead', () => {
    expect(FELIPE.objectives.filter((o) => o.kind === 'deliver').map((o) => [o.id, o.count])).toEqual([
      ['a2_fajinas', 200],
    ]);
    for (const n of [1, 2, 3])
      expect(goal(`a3_zapa${n}`)).toMatchObject({
        kind: 'hold',
        unitKind: UnitKind.WORKER,
        minUnits: 3,
        raisesPhase: `zapa_${n}`,
      });
  });

  it('brings the covered way closer to the walls leg by leg, out of line with them', () => {
    const away = (p: { x: number; z: number }) =>
      Math.hypot(p.x - REAL_FELIPE_CITY_ANCHOR.x, p.z - REAL_FELIPE_CITY_ANCHOR.z);
    const reach = REAL_FELIPE_SAP.map((leg) => away(leg.b));
    expect(reach[0]!).toBeLessThan(away(REAL_FELIPE_SAP[0]!.a));
    expect(reach[1]!).toBeLessThan(reach[0]!);
    expect(reach[2]!).toBeLessThan(reach[1]!);
    // Each leg turns back on the one before it.
    const heading = REAL_FELIPE_SAP.map((leg) => Math.sign(leg.b.x - leg.a.x));
    expect(heading).toEqual([-1, 1, -1]);
  });

  it('raises the works in order and names every phase in the site', () => {
    const phases = effects.flatMap((fx) => (fx.type === 'site_phase' ? [fx.phase] : []));
    expect(phases).toEqual(['bateria_a', 'zapa_1', 'zapa_2', 'zapa_3', 'parlamento']);
    const site = getAuthoredSite(FELIPE.layout?.site?.id)!;
    expect(site.phases).toEqual({ phases: ['cerco', ...phases], initial: 'cerco' });
    expect(site.heritageSince).toEqual({ callao_bateria_avanzada: 'zapa_1' });
  });

  it('never rewards leaving the families between the lines', () => {
    const cost = (id: string) =>
      FELIPE.triggers
        .find((t) => t.id === id)!
        .effects.flatMap((fx) => (fx.type === 'resources' ? [fx.amount.food] : []));
    expect(cost('t_familias_salvas')).toEqual([-120]);
    expect(cost('t_familias_tarde')).toEqual(cost('t_familias_salvas'));
    expect(FELIPE.bystanders?.some((b) => b.tag === 'familias')).toBe(true);
    // No button offers to turn them away.
    expect(FELIPE.objectives.flatMap((o) => (o.kind === 'signal' ? [o.group] : []))).toEqual(['minas', 'minas']);
  });

  it('ships a tutorial for the cattle, the families, the sap and the castle', () => {
    const steps = tutorialForMission('m_real_felipe')!.steps.map((step) => step.id);
    expect(steps).toEqual(['pastos', 'banderas', 'zapa', 'santa_rosa']);
  });
});
