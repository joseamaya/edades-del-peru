import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { tutorialForMission } from '../src/campaign/defs/tutorials';
import { getAuthoredSite } from '../src/model/defs/sites';
import { UnitKind } from '../src/core/types';

const M8 = MISSIONS.find((m) => m.id === 'm8_independencia')!;
const goal = (id: string) => M8.objectives.find((o) => o.id === id)!;

describe('La Independencia in four acts', () => {
  it('plays the review at Rancas, Junín, the march and the bivouac, and Ayacucho', () => {
    expect(goal('a1_viveres').hidden).toBeFalsy();
    expect(goal('obj_miller').hidden).toBeFalsy();
    for (const o of M8.objectives.filter((o) => !['a1_viveres', 'obj_miller'].includes(o.id))) {
      expect(o.hidden, o.id).toBe(true);
    }

    const acts = M8.triggers.flatMap((t) => t.effects.filter((fx) => fx.type === 'act'));
    expect(acts.map((fx) => (fx.type === 'act' ? fx.kicker.split(' ·')[0] : ''))).toEqual([
      'Acto I',
      'Acto II',
      'Acto III',
      'Acto IV',
    ]);
    const images = acts.map((fx) => (fx.type === 'act' ? fx.image : undefined));
    expect(new Set(images).size).toBe(4);

    expect(goal('a1_viveres')).toMatchObject({
      kind: 'deliver',
      resource: 'food',
      count: 400,
      heritageId: 'rancas_viveres',
    });
    expect(goal('a1_revista')).toMatchObject({ kind: 'hold', unitKind: UnitKind.WORKER, afterPhase: 'revista' });
    expect(goal('obj_junin')).toMatchObject({ kind: 'hold', unitKind: UnitKind.CAVALRY, requires: 'a1_revista' });
    expect(goal('a3_lena')).toMatchObject({
      kind: 'deliver',
      resource: 'wood',
      count: 500,
      heritageId: 'quinua_vivac',
      requires: 'obj_marcha',
    });
    expect(goal('a3_vivac')).toMatchObject({ kind: 'hold', unitKind: UnitKind.WORKER, afterPhase: 'vivac' });
    expect(goal('obj_ayacucho')).toMatchObject({ kind: 'hold', requires: 'a3_vivac' });
    // The deliveries outweigh the starting stock: the rations and the firewood are gathered.
    expect(M8.startingResources.food).toBeLessThan(400);
    expect(M8.startingResources.wood).toBeLessThan(500);
    // Workers carry them: the army starts with its labourers as well as Junín's horse.
    expect(M8.start?.units?.some((u) => u.kind === UnitKind.WORKER && u.count >= 3)).toBe(true);

    const phases = M8.triggers.flatMap((t) => t.effects.flatMap((fx) => (fx.type === 'site_phase' ? [fx.phase] : [])));
    expect(phases).toEqual(['revista', 'vivac_obras', 'vivac']);
    const site = getAuthoredSite(M8.layout?.site?.id)!;
    expect(site.phases).toEqual({ phases: ['campo', 'revista', 'vivac_obras', 'vivac'], initial: 'campo' });
    expect(site.heritageSince).toEqual({ quinua_vivac: 'vivac_obras' });

    const activated = new Set(
      M8.triggers.flatMap((t) =>
        t.effects.flatMap((fx) => (fx.type === 'objective' && fx.state === 'activate' ? [fx.objectiveId] : [])),
      ),
    );
    for (const o of M8.objectives.filter((o) => o.hidden)) expect(activated.has(o.id), o.id).toBe(true);
    // The Junín charge comes with Act II, not on a clock that would run through Act I.
    expect(M8.triggers.find((t) => t.id === 't_wave_1')!.condition).toEqual({
      type: 'objective',
      objectiveId: 'obj_junin',
      state: 'activate',
    });
    // Royalist skirmishers harass the bivouac while it goes up: the work turn is guarded.
    expect(M8.triggers.find((t) => t.id === 't_matara')!.condition).toEqual({
      type: 'objective',
      objectiveId: 'a3_vivac',
      state: 'activate',
    });
  });

  it('brings the royalist army down from the Condorcunca as a formed line at Ayacucho', () => {
    const act = M8.triggers.find((t) => t.id === 't_acto4')!;
    const wave = act.effects.find((fx) => fx.type === 'wave');
    if (wave?.type !== 'wave') throw new Error('missing the Ayacucho attack');
    expect(wave.formation).toBe('line');
    expect(wave.tactic?.kind).toBe('volley');
    expect(wave.units.reduce((sum, unit) => sum + unit.count, 0)).toBeGreaterThanOrEqual(20);
  });

  it('ships a tutorial for the rations, the charge, the march and the bivouac', () => {
    const tutorial = tutorialForMission('m8_independencia')!;
    expect(tutorial.steps.map((step) => step.id)).toEqual(['viveres', 'charge', 'march', 'vivac']);
  });
});
