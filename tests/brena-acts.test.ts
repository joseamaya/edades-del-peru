import { describe, expect, it } from 'vitest';
import { mBrena as m } from '../src/campaign/defs/missions/m_brena';
import { getEducational } from '../src/campaign/defs/educational';
import { getAuthoredSite } from '../src/model/defs/sites';

const goal = (id: string) => m.objectives.find((o) => o.id === id)!;
const trigger = (id: string) => m.triggers.find((t) => t.id === id)!;
const effects = m.triggers.flatMap((t) => t.effects);

describe('El brujo de los Andes in five acts', () => {
  it('names an act card for each act after the first, and stops the clock once', () => {
    const acts = effects.filter((e) => e.type === 'act');
    const kickers = new Set(acts.map((e) => e.type === 'act' && e.kicker.split(' · ')[0]));
    expect([...kickers]).toEqual(['Acto II', 'Acto III', 'Acto IV', 'Acto V']);
    expect(acts.filter((e) => e.type === 'act' && e.pause)).toHaveLength(1);
    expect(new Set(acts.map((e) => e.type === 'act' && e.image)).size).toBe(4);
  });

  it('opens the ambush only once the stones are heaped and the bridge is shut', () => {
    expect(trigger('t_listos')).toMatchObject({
      condition: { objectiveId: 'a1_trinchera', state: 'completed' },
      requiresAll: ['a1_galgas'],
    });
    expect(trigger('t_vienen').condition).toMatchObject({ objectiveId: 'a1_ocultos' });
    // One load: the call completes, and nothing arms it again.
    for (const id of ['t_galgas', 't_galgas_humo']) expect(trigger(id).repeat).toBeUndefined();
  });

  it('gives Concepción to Gastó and Salazar, never to Cáceres', () => {
    const act = JSON.stringify(trigger('t_acto4').effects);
    expect(act).toContain('"tag":"gasto"');
    expect(act).toContain('"tag":"salazar"');
    expect(act).toMatch(/"entityTag":"caceres"[^}]*\}[^}]*"disband":true/);
  });

  it('tells the end of the garrison and the reprisals, and never makes them a goal', () => {
    const card = trigger('t_acto5').effects.find((e) => e.type === 'act');
    const told = card?.type === 'act' ? card.closing!.text : '';
    expect(told).toMatch(/setenta y siete/);
    expect(told).toMatch(/dos mujeres y un recién nacido/);
    expect(told).toMatch(/fusiló a vecinos y quemó el pueblo/);
    expect(JSON.stringify(m.objectives)).not.toMatch(/quem|incendi|remat|sin cuartel/i);
    expect(goal('a4_cerco').kind).toBe('hold');
    expect(getEducational('m_brena')!.context).toContain('recién nacido');
  });

  it('lets no one touch the sick', () => {
    const spared = m.bystanders!.map((b) => b.tag);
    for (const tag of ['enfermos', 'camilla_1a', 'camilla_1b', 'camilla_2a', 'camilla_3b'])
      expect(spared).toContain(tag);
    expect(goal('a5_retaguardia').entityTag).toBe('retaguardia');
  });

  it('does not make a victory of Tarmatambo, nor of the bridge of La Oroya', () => {
    expect(goal('a5_ruinas').clearEnemies).toBeUndefined();
    expect(JSON.stringify(trigger('t_a5_ruinas').effects)).toContain('Sin cartuchos no se toman trincheras');
    expect(JSON.stringify(trigger('t_acto5').effects)).toContain('Tafur no pudo cortarle el puente');
  });

  it('burns Chupaca and Concepción on the ground, for good', () => {
    const phases = effects.flatMap((e) => (e.type === 'site_phase' ? [e.phase] : []));
    // The heap goes as it rolls, with or without the pots; `t_sierralumi` clears it if nobody let it go.
    expect(phases).toEqual(['galgas', 'valle', 'valle', 'valle', 'chupaca', 'concepcion']);
    expect(getAuthoredSite('brena_site')!.phases!.phases).toEqual([
      'comas',
      'galgas',
      'valle',
      'chupaca',
      'concepcion',
    ]);
  });

  it('cannot be bought back: nothing trains, builds or makes cartridges', () => {
    expect([m.allowedUnits, m.allowedBuildings, m.allowedTechs]).toEqual([[], [], []]);
    expect(m.ammunition?.resource).toBe('silver');
  });
});
