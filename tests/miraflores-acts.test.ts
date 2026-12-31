import { describe, expect, it } from 'vitest';
import { mMiraflores as m } from '../src/campaign/defs/missions/m_miraflores';
import { MIRAFLORES_REDOUBTS } from '../src/model/defs/mirafloresValley';

const goal = (id: string) => m.objectives.find((o) => o.id === id)!;
const trigger = (id: string) => m.triggers.find((t) => t.id === id)!;

describe('Los reductos in five acts', () => {
  it('names an act card for each act after the first', () => {
    const acts = m.triggers.flatMap((t) => t.effects).filter((e) => e.type === 'act');
    expect(acts.map((e) => e.type === 'act' && e.kicker?.split(' · ')[0])).toEqual([
      'Acto II',
      'Acto II',
      'Acto III',
      'Acto IV',
      'Acto V',
    ]);
  });

  it('blames no one for the first shot and says only that the reserve did not come', () => {
    const fire = trigger('t_fuego').effects.find((e) => e.type === 'act');
    expect(fire?.type === 'act' && fire.text).toContain('Cada bando dirá que empezó el otro');
    const refusal = JSON.stringify(trigger('t_refuerzos').effects);
    expect(refusal).not.toMatch(/Piérola|Echenique/);
  });

  it('keeps the children who fought out of the field', () => {
    expect(JSON.stringify([m.unitNames, m.tagNames, m.triggers, m.start])).not.toMatch(/niñ|muchach/i);
  });

  it('opens in December, before Cáceres, with four works that are all optional', () => {
    expect(m.start?.units?.some((u) => u.tag === 'caceres')).toBe(false);
    const works = m.objectives.filter((o) => o.id.startsWith('a1_') && o.kind === 'hold');
    expect(works).toHaveLength(4);
    expect(works.every((o) => o.optional && o.unitKind === 'worker')).toBe(true);
  });

  it('closes redoubt 2 with the sappers, and drops the three redoubts from the sea inland', () => {
    expect(goal('a2_reducto')).toMatchObject({ raisesPhase: 'reducto', unitKind: 'worker' });
    const times = ['a4_cae_1', 'a4_cae_2', 'a4_cae_3'].map((id) => goal(id).time!);
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(times[2]!).toBeLessThan(goal('a4_aguantar').time!);
    expect(MIRAFLORES_REDOUBTS.map((r) => r.x)).toEqual([...MIRAFLORES_REDOUBTS.map((r) => r.x)].sort((a, b) => a - b));
  });

  it('cannot be bought back: nothing trains, builds or makes cartridges', () => {
    expect([m.allowedUnits, m.allowedBuildings, m.allowedTechs]).toEqual([[], [], []]);
    expect(m.ammunition?.resource).toBe('silver');
    const given = m.triggers.flatMap((t) => t.effects).filter((e) => e.type === 'resources');
    expect(given.every((e) => e.type === 'resources' && (e.amount.silver ?? 0) < 0)).toBe(true);
  });

  it('always loses the line, and wins with Cáceres and a few on the road to Lima', () => {
    expect(m.outcome).toBe('retirada');
    expect(m.fates?.caceres).toBe('wounded');
    expect(goal('a5_caceres').optional).toBeUndefined();
    expect(goal('a5_salir').minUnits).toBe(8);
  });
});
