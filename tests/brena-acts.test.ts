import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { tutorialForMission } from '../src/campaign/defs/tutorials';
import { getAuthoredSite } from '../src/model/defs/sites';
import { UnitKind } from '../src/core/types';

const BRENA = MISSIONS.find((m) => m.id === 'm_brena')!;
const goal = (id: string) => BRENA.objectives.find((o) => o.id === id)!;

describe('El brujo de los Andes in four acts', () => {
  it('plays the communities, the galgas and the ambush, Concepción and the depot', () => {
    const shown = ['a1_comunidades', 'a3_caceres'];
    for (const id of shown) expect(goal(id).hidden, id).toBeFalsy();
    for (const o of BRENA.objectives.filter((o) => !shown.includes(o.id))) expect(o.hidden, o.id).toBe(true);

    const acts = BRENA.triggers.flatMap((t) => t.effects.filter((fx) => fx.type === 'act'));
    expect(acts.map((fx) => (fx.type === 'act' ? fx.kicker.split(' ·')[0] : ''))).toEqual([
      'Acto II',
      'Acto III',
      'Acto IV',
    ]);
    expect(new Set(acts.map((fx) => (fx.type === 'act' ? fx.image : undefined))).size).toBe(3);

    expect(goal('a2_piedra')).toMatchObject({
      kind: 'deliver',
      resource: 'stone',
      heritageId: 'brena_galgas',
      requires: 'a1_comunidades',
    });
    expect(goal('a2_obra')).toMatchObject({ kind: 'hold', unitKind: UnitKind.WORKER, afterPhase: 'galgas' });
    expect(goal('a2_galgas')).toMatchObject({ kind: 'hold', requires: 'a2_obra' });
    expect(goal('a3_concepcion')).toMatchObject({ kind: 'reach', clearEnemies: true, requires: 'a2_galgas' });
    expect(goal('a4_viveres')).toMatchObject({
      kind: 'deliver',
      resource: 'food',
      heritageId: 'brena_acopio',
      requires: 'a3_concepcion',
    });
    expect(goal('a4_acopio')).toMatchObject({ kind: 'hold', unitKind: UnitKind.WORKER, afterPhase: 'acopio' });
    expect(goal('a4_oroya')).toMatchObject({ kind: 'hold', requires: 'a4_acopio' });
    // The galgas are quarried: the delivery outweighs the starting stone.
    expect(BRENA.startingResources.stone).toBeLessThan(goal('a2_piedra').count!);

    const phases = BRENA.triggers.flatMap((t) =>
      t.effects.flatMap((fx) => (fx.type === 'site_phase' ? [fx.phase] : [])),
    );
    expect(phases).toEqual(['galgas_obras', 'galgas', 'acopio_obras', 'acopio']);
    const site = getAuthoredSite(BRENA.layout?.site?.id)!;
    expect(site.phases).toEqual({
      phases: ['comunidades', 'galgas_obras', 'galgas', 'acopio_obras', 'acopio'],
      initial: 'comunidades',
    });
    expect(site.heritageSince).toEqual({ brena_galgas: 'galgas_obras', brena_acopio: 'acopio_obras' });

    const activated = new Set(
      BRENA.triggers.flatMap((t) =>
        t.effects.flatMap((fx) => (fx.type === 'objective' && fx.state === 'activate' ? [fx.objectiveId] : [])),
      ),
    );
    for (const o of BRENA.objectives.filter((o) => o.hidden)) expect(activated.has(o.id), o.id).toBe(true);
  });

  it('marches the Chilean column only once the galgas stand', () => {
    const ready = BRENA.triggers.find((t) => t.id === 't_galgas_listas')!;
    expect(ready.condition).toEqual({ type: 'objective', objectiveId: 'a2_obra', state: 'completed' });
    expect(ready.effects.some((fx) => fx.type === 'wave')).toBe(true);
    const opening = BRENA.triggers.find((t) => t.id === 't_comunidades')!;
    // The act opens with a requisition party on Sicaya. It keeps to the west bank (the Mantaro runs at
    // x ~136), so it never walks under the galgas before they stand.
    const raids = opening.effects.filter((fx) => fx.type === 'wave');
    expect(raids).toHaveLength(1);
    const raid = raids[0] as { pos: { dx: number }; target: { dx: number; dz: number } };
    const sicaya = (goal('a1_comunidades').nodes as { dx: number; dz: number }[])[0];
    expect(raid.target).toEqual(sicaya);
    expect(raid.pos.dx).toBeLessThan(120);
    expect(raid.target.dx).toBeLessThan(120);
    expect(BRENA.triggers.find((t) => t.id === 't_galgas')!.requiresAll).toEqual(['a2_obra']);
    // The galgas' work turn stands inside the ambush the act holds.
    const obra = goal('a2_obra').pos as { dx: number; dz: number };
    const pass = goal('a2_galgas').pos as { dx: number; dz: number };
    expect(Math.hypot(obra.dx - pass.dx, obra.dz - pass.dz)).toBeLessThan(goal('a2_galgas').radius!);
  });

  it('starts the evacuating column far enough from the depot to see it coming', () => {
    const wave = BRENA.triggers.find((t) => t.id === 't_acopio')!.effects.find((fx) => fx.type === 'wave') as {
      spawn: { dx: number; dz: number };
    };
    const depot = goal('a4_acopio').pos as { dx: number; dz: number };
    expect(Math.hypot(wave.spawn.dx - depot.dx, wave.spawn.dz - depot.dz)).toBeGreaterThan(50);
    expect(wave.spawn.dz, 'it comes up from the south').toBeGreaterThan(depot.dz);
  });

  it('ships a tutorial for the communities, the galgas, the ambush and the depot', () => {
    const tutorial = tutorialForMission('m_brena')!;
    expect(tutorial.steps.map((step) => step.id)).toEqual(['comunidades', 'galgas', 'emboscada', 'acopio']);
  });
});
