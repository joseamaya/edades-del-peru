import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { tutorialForMission } from '../src/campaign/defs/tutorials';
import { getAuthoredSite } from '../src/model/defs/sites';
import { UnitKind } from '../src/core/types';

const TARAPACA = MISSIONS.find((m) => m.id === 'm_tarapaca')!;
const goal = (id: string) => TARAPACA.objectives.find((o) => o.id === id)!;

describe('La quebrada in four acts', () => {
  it('plays the village, the heights, the midday rancho and the afternoon, and the retreat', () => {
    const shown = ['a1_pueblo', 'a3_caceres'];
    for (const id of shown) expect(goal(id).hidden, id).toBeFalsy();
    for (const o of TARAPACA.objectives.filter((o) => !shown.includes(o.id))) expect(o.hidden, o.id).toBe(true);

    const acts = TARAPACA.triggers.flatMap((t) => t.effects.filter((fx) => fx.type === 'act'));
    expect(acts.map((fx) => (fx.type === 'act' ? fx.kicker.split(' ·')[0] : ''))).toEqual([
      'Acto I',
      'Acto II',
      'Acto III',
      'Acto IV',
    ]);
    expect(new Set(acts.map((fx) => (fx.type === 'act' ? fx.image : undefined))).size).toBe(4);

    expect(goal('a3_viveres')).toMatchObject({
      kind: 'deliver',
      resource: 'food',
      heritageId: 'tarapaca_rancho',
      requires: 'a2_alturas',
    });
    expect(goal('a3_rancho')).toMatchObject({ kind: 'hold', unitKind: UnitKind.WORKER, afterPhase: 'rancho' });
    expect(goal('a3_resistir')).toMatchObject({ kind: 'hold', requires: 'a3_rancho' });
    expect(goal('a4_viveres')).toMatchObject({
      kind: 'deliver',
      resource: 'food',
      heritageId: 'tarapaca_convoy',
      requires: 'a3_resistir',
    });
    expect(goal('a4_convoy')).toMatchObject({ kind: 'hold', unitKind: UnitKind.WORKER, afterPhase: 'convoy' });
    expect(goal('a4_retirada')).toMatchObject({ kind: 'reach', entityTag: 'caceres', requires: 'a4_convoy' });
    // The rations are short: the deliveries outweigh the starting stock, so the oasis is gathered.
    expect(TARAPACA.startingResources.food).toBeLessThan(goal('a3_viveres').count!);

    const phases = TARAPACA.triggers.flatMap((t) =>
      t.effects.flatMap((fx) => (fx.type === 'site_phase' ? [fx.phase] : [])),
    );
    expect(phases).toEqual(['rancho_obras', 'rancho', 'convoy_obras', 'convoy']);
    const site = getAuthoredSite(TARAPACA.layout?.site?.id)!;
    expect(site.phases).toEqual({
      phases: ['combate', 'rancho_obras', 'rancho', 'convoy_obras', 'convoy'],
      initial: 'combate',
    });
    expect(site.heritageSince).toEqual({ tarapaca_rancho: 'rancho_obras', tarapaca_convoy: 'convoy_obras' });

    const activated = new Set(
      TARAPACA.triggers.flatMap((t) =>
        t.effects.flatMap((fx) => (fx.type === 'objective' && fx.state === 'activate' ? [fx.objectiveId] : [])),
      ),
    );
    for (const o of TARAPACA.objectives.filter((o) => o.hidden)) expect(activated.has(o.id), o.id).toBe(true);
  });

  it('brings the afternoon attack once the army has eaten, not while the rancho goes up', () => {
    const afternoon = TARAPACA.triggers.find((t) => t.id === 't_tarde')!;
    expect(afternoon.condition).toEqual({ type: 'objective', objectiveId: 'a3_rancho', state: 'completed' });
    const wave = afternoon.effects.find((fx) => fx.type === 'wave');
    if (wave?.type !== 'wave') throw new Error('missing the afternoon attack');
    expect(wave.tactic?.kind).toBe('volley');
  });

  it('ships a tutorial for the village, the heights, the rancho and the convoy', () => {
    const tutorial = tutorialForMission('m_tarapaca')!;
    expect(tutorial.steps.map((step) => step.id)).toEqual(['select', 'pueblo', 'alturas', 'rancho', 'convoy']);
  });
});
