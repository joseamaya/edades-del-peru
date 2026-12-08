import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { tutorialForMission } from '../src/campaign/defs/tutorials';
import { getAuthoredSite } from '../src/model/defs/sites';
import { UnitKind } from '../src/core/types';

const FELIPE = MISSIONS.find((m) => m.id === 'm_real_felipe')!;
const goal = (id: string) => FELIPE.objectives.find((o) => o.id === id)!;

describe('El último bastión in four acts', () => {
  it('plays the Bellavista battery, the blockade, the advanced battery and the capitulation', () => {
    const shown = ['a1_piedra', 'a4_salom'];
    for (const id of shown) expect(goal(id).hidden, id).toBeFalsy();
    for (const o of FELIPE.objectives.filter((o) => !shown.includes(o.id))) expect(o.hidden, o.id).toBe(true);

    const acts = FELIPE.triggers.flatMap((t) => t.effects.filter((fx) => fx.type === 'act'));
    expect(acts.map((fx) => (fx.type === 'act' ? fx.kicker.split(' ·')[0] : ''))).toEqual([
      'Acto I',
      'Acto II',
      'Acto III',
      'Acto IV',
    ]);
    expect(new Set(acts.map((fx) => (fx.type === 'act' ? fx.image : undefined))).size).toBe(4);

    expect(goal('a1_piedra')).toMatchObject({
      kind: 'deliver',
      resource: 'stone',
      count: 400,
      heritageId: 'bellavista_bateria',
    });
    expect(goal('a1_bateria')).toMatchObject({ kind: 'hold', unitKind: UnitKind.WORKER, afterPhase: 'bateria_a' });
    expect(goal('a2_bloqueo')).toMatchObject({ kind: 'hold', unitKind: UnitKind.ARTILLERY, requires: 'a1_bateria' });
    expect(goal('a3_piedra')).toMatchObject({
      kind: 'deliver',
      resource: 'stone',
      count: 400,
      heritageId: 'callao_bateria_avanzada',
      requires: 'a2_bloqueo',
    });
    expect(goal('a3_bateria')).toMatchObject({ kind: 'hold', unitKind: UnitKind.WORKER, afterPhase: 'bateria_b' });
    expect(goal('a4_capitulacion')).toMatchObject({ kind: 'hold', requires: 'a3_bateria' });
    // The stone of both batteries is quarried: the deliveries outweigh the starting stock.
    expect(FELIPE.startingResources.stone).toBeLessThan(400);

    const phases = FELIPE.triggers.flatMap((t) =>
      t.effects.flatMap((fx) => (fx.type === 'site_phase' ? [fx.phase] : [])),
    );
    expect(phases).toEqual(['bateria_a', 'bateria_b_obras', 'bateria_b']);
    const site = getAuthoredSite(FELIPE.layout?.site?.id)!;
    expect(site.phases).toEqual({ phases: ['cerco', 'bateria_a', 'bateria_b_obras', 'bateria_b'], initial: 'cerco' });
    expect(site.heritageSince).toEqual({ callao_bateria_avanzada: 'bateria_b_obras' });

    const activated = new Set(
      FELIPE.triggers.flatMap((t) =>
        t.effects.flatMap((fx) => (fx.type === 'objective' && fx.state === 'activate' ? [fx.objectiveId] : [])),
      ),
    );
    for (const o of FELIPE.objectives.filter((o) => o.hidden)) expect(activated.has(o.id), o.id).toBe(true);
  });

  it("sends Rodil's sorties against the advanced battery while it goes up", () => {
    const sorties = FELIPE.triggers.find((t) => t.id === 't_salidas_oleadas')!;
    expect(sorties.condition).toEqual({ type: 'objective', objectiveId: 'a3_bateria', state: 'activate' });
    const wave = sorties.effects.find((fx) => fx.type === 'wave');
    if (wave?.type !== 'wave') throw new Error('missing the sortie');
    expect(wave.formation).toBe('line');
    expect(wave.target).toEqual(goal('a3_bateria').pos);
  });

  it('ships a tutorial for the battery, the blockade, the sorties and the capitulation', () => {
    const tutorial = tutorialForMission('m_real_felipe')!;
    expect(tutorial.steps.map((step) => step.id)).toEqual(['baterias', 'bloqueo', 'salidas', 'capitulacion']);
  });
});
