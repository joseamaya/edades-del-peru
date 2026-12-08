import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { tutorialForMission } from '../src/campaign/defs/tutorials';
import { getAuthoredSite } from '../src/model/defs/sites';
import { LIMA_1821_SITIO } from '../src/model/defs/lima1821Works';
import { UnitKind } from '../src/core/types';

const LIMA = MISSIONS.find((m) => m.id === 'm_lima_1821')!;
const goal = (id: string) => LIMA.objectives.find((o) => o.id === id)!;

describe('El cerco de Lima', () => {
  it('plays four acts, carrying the capital its provisions and raising the siege battery by a work turn', () => {
    expect(goal('a1_cortar').hidden).toBeFalsy();
    expect(goal('a2_san_martin').hidden).toBeFalsy();
    for (const o of LIMA.objectives.filter((o) => !['a1_cortar', 'a2_san_martin'].includes(o.id))) {
      expect(o.hidden, o.id).toBe(true);
    }

    const acts = LIMA.triggers.flatMap((t) => t.effects.filter((fx) => fx.type === 'act'));
    expect(acts.map((fx) => (fx.type === 'act' ? fx.kicker.split(' ·')[0] : ''))).toEqual([
      'Acto I',
      'Acto II',
      'Acto III',
      'Acto IV',
    ]);
    // Every act card has its own in-engine still, none of them the briefing's.
    const images = acts.map((fx) => (fx.type === 'act' ? fx.image : undefined));
    expect(new Set(images).size).toBe(4);
    const briefing = LIMA.intro?.map((beat) => beat.image) ?? [];
    for (const image of images) expect(briefing).not.toContain(image);

    expect(goal('a2_viveres')).toMatchObject({
      kind: 'deliver',
      resource: 'food',
      count: 400,
      heritageId: 'lima_plaza',
    });
    expect(goal('a2_plaza')).toMatchObject({ kind: 'inspect', requires: 'a2_viveres' });
    expect(goal('a3_piedra')).toMatchObject({
      kind: 'deliver',
      resource: 'stone',
      count: 300,
      heritageId: 'lima_bateria_callao',
    });
    expect(goal('a3_bateria')).toMatchObject({ kind: 'hold', unitKind: UnitKind.WORKER, afterPhase: 'sitio' });
    expect(goal('a4_sitio')).toMatchObject({ kind: 'hold', requires: 'a3_bateria' });
    // The deliveries outweigh the starting stock: the provisions and the stone are gathered.
    expect(LIMA.startingResources.food).toBeLessThan(400);
    expect(LIMA.startingResources.stone).toBeLessThan(300);

    const phases = LIMA.triggers.flatMap((t) =>
      t.effects.flatMap((fx) => (fx.type === 'site_phase' ? [fx.phase] : [])),
    );
    expect(phases).toEqual(['sitio_obras', 'sitio']);
    expect(LIMA.layout?.site?.phase).toBe('ciudad');
    const site = getAuthoredSite(LIMA.layout?.site?.id)!;
    expect(site.phases?.phases.slice(site.phases.phases.indexOf('ciudad'))).toEqual(['ciudad', ...phases]);

    const activated = new Set(
      LIMA.triggers.flatMap((t) =>
        t.effects.flatMap((fx) => (fx.type === 'objective' && fx.state === 'activate' ? [fx.objectiveId] : [])),
      ),
    );
    for (const o of LIMA.objectives.filter((o) => o.hidden)) expect(activated.has(o.id), o.id).toBe(true);
    // La Mar sallies against the works while they go up: the work turn is guarded.
    expect(LIMA.triggers.find((t) => t.id === 't_salida')!.condition).toEqual({
      type: 'objective',
      objectiveId: 'a3_bateria',
      state: 'activate',
    });
  });

  it("forms Canterac's relief column against the siege line, well clear of it", () => {
    const relief = LIMA.triggers.find((t) => t.id === 't_acto4')!.effects.find((fx) => fx.type === 'wave');
    if (relief?.type !== 'wave') throw new Error('missing Canterac column');
    const line = goal('a4_sitio');
    expect(relief.target).toEqual(line.pos);
    expect(relief.units.reduce((sum, unit) => sum + unit.count, 0)).toBeGreaterThanOrEqual(20);
    // The column spawns well clear of the line, so it has to march; the line stands behind the battery.
    const from = relief.pos!;
    const at = line.pos!;
    expect(Math.hypot(from.dx - at.dx, from.dz - at.dz)).toBeGreaterThan(50);
    expect(Math.hypot(at.dx - LIMA_1821_SITIO.x, at.dz - LIMA_1821_SITIO.z)).toBeLessThan(15);
  });

  it('ships a tutorial for the provisions, the proclamation and the battery', () => {
    const tutorial = tutorialForMission('m_lima_1821')!;
    expect(tutorial.steps.map((step) => step.id)).toEqual(['montoneras', 'viveres', 'plaza', 'bateria']);
  });
});
