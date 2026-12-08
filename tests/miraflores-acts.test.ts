import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { tutorialForMission } from '../src/campaign/defs/tutorials';
import { getAuthoredSite } from '../src/model/defs/sites';
import { UnitKind } from '../src/core/types';

const MIRAFLORES = MISSIONS.find((m) => m.id === 'm_miraflores')!;
const goal = (id: string) => MIRAFLORES.objectives.find((o) => o.id === id)!;

describe('Los reductos in four acts', () => {
  it('plays the truce, the fascine trench, the line and the ambulance', () => {
    const shown = ['a1_reductos', 'a1_cuarto', 'a3_caceres'];
    for (const id of shown) expect(goal(id).hidden, id).toBeFalsy();
    for (const o of MIRAFLORES.objectives.filter((o) => !shown.includes(o.id))) expect(o.hidden, o.id).toBe(true);

    const acts = MIRAFLORES.triggers.flatMap((t) => t.effects.filter((fx) => fx.type === 'act'));
    expect(acts.map((fx) => (fx.type === 'act' ? fx.kicker.split(' ·')[0] : ''))).toEqual([
      'Acto I',
      'Acto II',
      'Acto III',
      'Acto IV',
    ]);
    expect(new Set(acts.map((fx) => (fx.type === 'act' ? fx.image : undefined))).size).toBe(4);

    expect(goal('a2_fajina')).toMatchObject({
      kind: 'deliver',
      resource: 'wood',
      heritageId: 'miraflores_trinchera',
      requires: 'a1_reductos',
    });
    expect(goal('a2_trinchera')).toMatchObject({ kind: 'hold', unitKind: UnitKind.WORKER, afterPhase: 'trinchera' });
    expect(goal('a3_linea')).toMatchObject({ kind: 'hold', requires: 'a2_trinchera', minUnits: 6 });
    expect(goal('a4_viveres')).toMatchObject({
      kind: 'deliver',
      resource: 'food',
      heritageId: 'miraflores_ambulancia',
      requires: 'a3_linea',
    });
    expect(goal('a4_ambulancia')).toMatchObject({ kind: 'hold', unitKind: UnitKind.WORKER, afterPhase: 'ambulancia' });
    expect(goal('a4_retirada')).toMatchObject({ kind: 'reach', entityTag: 'caceres', requires: 'a4_ambulancia' });

    const phases = MIRAFLORES.triggers.flatMap((t) =>
      t.effects.flatMap((fx) => (fx.type === 'site_phase' ? [fx.phase] : [])),
    );
    expect(phases).toEqual(['trinchera_obras', 'trinchera', 'ambulancia_obras', 'ambulancia']);
    const site = getAuthoredSite(MIRAFLORES.layout?.site?.id)!;
    expect(site.phases).toEqual({
      phases: ['linea', 'trinchera_obras', 'trinchera', 'ambulancia_obras', 'ambulancia'],
      initial: 'linea',
    });
    expect(site.heritageSince).toEqual({
      miraflores_trinchera: 'trinchera_obras',
      miraflores_ambulancia: 'ambulancia_obras',
    });

    const activated = new Set(
      MIRAFLORES.triggers.flatMap((t) =>
        t.effects.flatMap((fx) => (fx.type === 'objective' && fx.state === 'activate' ? [fx.objectiveId] : [])),
      ),
    );
    for (const o of MIRAFLORES.objectives.filter((o) => o.hidden)) expect(activated.has(o.id), o.id).toBe(true);
  });

  it('keeps the trench on the line and the ambulance behind it', () => {
    const trench = goal('a2_trinchera').pos as { dx: number; dz: number };
    const line = goal('a3_linea').pos as { dx: number; dz: number };
    const ambulance = goal('a4_ambulancia').pos as { dx: number; dz: number };
    // The trench lies between the redoubts the line holds; the ambulance is north of it, towards Lima.
    expect(Math.abs(trench.dz - line.dz)).toBeLessThan(10);
    expect(ambulance.dz).toBeLessThan(line.dz - 15);
  });

  it('ships a tutorial for the redoubts, the fascine, the reserve and the ambulance', () => {
    const tutorial = tutorialForMission('m_miraflores')!;
    expect(tutorial.steps.map((step) => step.id)).toEqual(['reductos', 'fajina', 'reserva', 'ambulancia']);
  });
});
