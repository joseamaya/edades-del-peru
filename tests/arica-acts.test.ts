import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { tutorialForMission } from '../src/campaign/defs/tutorials';
import { getAuthoredSite } from '../src/model/defs/sites';
import { UnitKind } from '../src/core/types';

const ARICA = MISSIONS.find((m) => m.id === 'm9_guerra_pacifico')!;
const goal = (id: string) => ARICA.objectives.find((o) => o.id === id)!;

describe('La Defensa de Arica in four acts', () => {
  it('plays the parley and the forts, the bombardment, the Morro by night and the assault', () => {
    const shown = ['obj_puerto', 'a1_parlamento', 'bonus_bateria'];
    for (const id of shown) expect(goal(id).hidden, id).toBeFalsy();
    for (const o of ARICA.objectives.filter((o) => !shown.includes(o.id))) expect(o.hidden, o.id).toBe(true);

    const acts = ARICA.triggers.flatMap((t) => t.effects.filter((fx) => fx.type === 'act'));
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
      heritageId: 'arica_fuertes',
      requires: 'a1_minas',
    });
    expect(goal('a1_fuertes')).toMatchObject({ kind: 'hold', unitKind: UnitKind.WORKER, afterPhase: 'fuertes' });
    expect(goal('a2_bombardeo')).toMatchObject({ kind: 'hold', requires: 'a1_fuertes' });
    expect(goal('a3_piedra')).toMatchObject({
      kind: 'deliver',
      resource: 'stone',
      heritageId: 'arica_morro',
      requires: 'a2_bombardeo',
    });
    expect(goal('a3_parapeto')).toMatchObject({ kind: 'hold', unitKind: UnitKind.WORKER, afterPhase: 'morro' });
    expect(goal('a4_asalto')).toMatchObject({ kind: 'hold', requires: 'a3_parapeto' });
    // The parapets are quarried: the deliveries outweigh the starting stone.
    expect(ARICA.startingResources.stone).toBeLessThan(goal('a1_piedra').count!);

    const phases = ARICA.triggers.flatMap((t) =>
      t.effects.flatMap((fx) => (fx.type === 'site_phase' ? [fx.phase] : [])),
    );
    expect(phases).toEqual(['fuertes', 'morro_obras', 'morro']);
    const site = getAuthoredSite(ARICA.layout?.site?.id)!;
    expect(site.phases).toEqual({
      phases: ['fuertes_obras', 'fuertes', 'morro_obras', 'morro'],
      initial: 'fuertes_obras',
    });
    expect(site.heritageSince).toEqual({ arica_morro: 'morro_obras' });

    const activated = new Set(
      ARICA.triggers.flatMap((t) =>
        t.effects.flatMap((fx) => (fx.type === 'objective' && fx.state === 'activate' ? [fx.objectiveId] : [])),
      ),
    );
    for (const o of ARICA.objectives.filter((o) => o.hidden)) expect(activated.has(o.id), o.id).toBe(true);
  });

  it('keeps the parapets in front of the lines the garrison holds', () => {
    // The work turns stand behind the parapet, inside the hold the act asks for.
    const near = (a: string, b: string) => {
      const p = goal(a).pos as { dx: number; dz: number };
      const q = goal(b).pos as { dx: number; dz: number };
      return Math.hypot(p.dx - q.dx, p.dz - q.dz);
    };
    expect(near('a1_fuertes', 'a2_bombardeo')).toBeLessThan(goal('a2_bombardeo').radius!);
    expect(near('a3_parapeto', 'a4_asalto')).toBeLessThan(goal('a4_asalto').radius!);
  });

  it('ships a tutorial for the fort, the mines, the parapets and the Morro', () => {
    const tutorial = tutorialForMission('m9_guerra_pacifico')!;
    expect(tutorial.steps.map((step) => step.id)).toEqual(['battery', 'parlamento', 'minas', 'parapetos', 'morro']);
  });
});
