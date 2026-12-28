import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { tutorialForMission } from '../src/campaign/defs/tutorials';
import { getAuthoredSite } from '../src/model/defs/sites';
import { LIMA_1821_CITY } from '../src/model/defs/lima1821Valley';
import { UnitKind } from '../src/core/types';

const LIMA = MISSIONS.find((m) => m.id === 'm_lima_1821')!;
const goal = (id: string) => LIMA.objectives.find((o) => o.id === id)!;
const effects = LIMA.triggers.flatMap((t) => t.effects);

describe('El cerco de Lima', () => {
  it('plays five acts of hunger and containment', () => {
    for (const o of LIMA.objectives) expect(!!o.hidden, o.id).toBe(!['a1_hambre', 'a2_san_martin'].includes(o.id));
    const acts = effects.flatMap((fx) => (fx.type === 'act' ? [fx] : []));
    expect(acts.map((fx) => fx.kicker.split(' ·')[0])).toEqual(['Acto II', 'Acto III', 'Acto IV', 'Acto V']);
    expect(acts.filter((fx) => fx.pause)).toHaveLength(1);
    // No act card repeats another's still, nor the briefing's.
    const images = acts.flatMap((fx) => (fx.image ? [fx.image] : []));
    expect(new Set(images).size).toBe(images.length);
    const briefing = LIMA.intro?.map((beat) => beat.image) ?? [];
    for (const image of images) expect(briefing).not.toContain(image);

    const activated = new Set(
      effects.flatMap((fx) => (fx.type === 'objective' && fx.state === 'activate' ? [fx.objectiveId] : [])),
    );
    for (const o of LIMA.objectives.filter((o) => o.hidden)) expect(activated.has(o.id), o.id).toBe(true);
  });

  it('asks for no assault: the city and the fort fall to hunger', () => {
    expect(goal('a1_hambre').kind).toBe('starve');
    expect(goal('a5_hambre').kind).toBe('starve');
    expect(LIMA.objectives.some((o) => o.kind === 'eliminate_all' || o.kind === 'deliver')).toBe(false);
    const tags = LIMA.objectives.flatMap((o) => (o.kind === 'destroy' ? [o.entityTag] : []));
    expect(tags).toEqual(['sueltos', 'sueltos_puerta', 'guardia_reses']);
  });

  it("never lets Canterac's army be fought: it marches and only looks on", () => {
    for (const tag of ['canterac', 'salida']) expect(LIMA.bystanders?.some((b) => b.tag === tag)).toBe(true);
    // San Martín's three positions close in from the east to the Callao road, each with a deadline.
    const line = ['a4_mendoza', 'a4_pino', 'a4_mirones'].map(goal);
    for (const o of line) expect(o).toMatchObject({ kind: 'hold', fighters: true, deadline: expect.any(Number) });
    const [mendoza, , mirones] = line.map((o) => o.pos!);
    expect(mendoza!.dx).toBeGreaterThan(LIMA_1821_CITY.x);
    expect(mirones!.dx).toBeLessThan(LIMA_1821_CITY.x);
  });

  it('gives the player two decisions, each with two answers', () => {
    const groups = LIMA.objectives.flatMap((o) => (o.kind === 'signal' ? [o.group] : []));
    expect(groups).toEqual(['asalto', 'asalto', 'canterac', 'canterac']);
  });

  it('calls the deserters with montoneras, without killing them', () => {
    expect(goal('a5_desertores')).toMatchObject({
      kind: 'sway',
      entityTag: 'salida',
      unitKind: UnitKind.PATRIOTA_MONTONERA,
      optional: true,
    });
  });

  it('raises the September battery without a work turn', () => {
    const phases = effects.flatMap((fx) => (fx.type === 'site_phase' ? [fx.phase] : []));
    expect(phases).toEqual(['sitio_obras', 'sitio']);
    expect(getAuthoredSite(LIMA.layout?.site?.id)!.phases?.phases).toEqual(['ciudad', ...phases]);
  });

  it('ships a tutorial for the pack trains, the proclamation, Canterac and the deserters', () => {
    const steps = tutorialForMission('m_lima_1821')!.steps.map((step) => step.id);
    expect(steps).toEqual(['recuas', 'plaza', 'canterac', 'desertores']);
  });
});
