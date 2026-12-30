import { describe, expect, it } from 'vitest';
import { m8Independencia as m } from '../src/campaign/defs/missions/m8_independencia';
import { getEducational } from '../src/campaign/defs/educational';
import { getAuthoredSite } from '../src/model/defs/sites';

const goal = (id: string) => m.objectives.find((o) => o.id === id)!;
const trigger = (id: string) => m.triggers.find((t) => t.id === id)!;
const effects = m.triggers.flatMap((t) => t.effects);
const said = JSON.stringify(effects);

describe('La Independencia in five acts', () => {
  it('names an act card for each act after the first, and stops the clock once', () => {
    const acts = effects.flatMap((e) => (e.type === 'act' ? [e] : []));
    expect([...new Set(acts.map((e) => e.kicker.split(' · ')[0]))]).toEqual([
      'Acto II',
      'Acto III',
      'Acto IV',
      'Acto V',
    ]);
    expect(acts.filter((e) => e.pause)).toHaveLength(1);
    expect(new Set(acts.map((e) => e.image)).size).toBe(4);
  });

  it('opens every goal it hides', () => {
    const opened = new Set(effects.flatMap((e) => (e.type === 'objective' ? [e.objectiveId] : [])));
    for (const o of m.objectives) {
      if (o.hidden) expect(opened.has(o.id), o.id).toBe(true);
      else expect(['a1_socavon', 'a1_cobertizo', 'a5_paz']).toContain(o.id);
    }
  });

  it('is an army on the march: nothing is built, gathered or trained', () => {
    expect([m.allowedUnits, m.allowedBuildings, m.allowedTechs]).toEqual([[], [], []]);
    expect(m.start?.playerBase).toBe(false);
    expect(m.objectives.some((o) => ['deliver', 'build', 'gather'].includes(o.kind))).toBe(false);
  });

  it('fires no shot at Junín', () => {
    const until = m.triggers.findIndex((t) => t.id === 't_acto3');
    const kinds = m.triggers
      .slice(0, until)
      .flatMap((t) => t.effects)
      .flatMap((e) => (e.type === 'wave' ? e.units.map((u) => [u.kind, u.tag]) : []));
    // The royal infantry only marches away.
    for (const [kind, tag] of kinds)
      if (tag !== 'infanteria_real') expect(['cavalry', 'realista_dragon', 'patriota_montonera']).toContain(kind);
    expect(m.bystanders?.some((b) => b.tag === 'infanteria_real')).toBe(true);
  });

  it('breaks the first line whatever the player does, and pays only the charge given in time', () => {
    expect(trigger('t_rota').condition).toMatchObject({ objectiveId: 'a2_choque' });
    expect(trigger('t_carga_a_tiempo')).toMatchObject({ requiresAll: ['a2_rebasa'], unlessAny: ['a2_tarde'] });
    expect(JSON.stringify(trigger('t_carga_a_tiempo').effects)).toContain('caballeria_real');
    expect(JSON.stringify(trigger('t_carga_pronto').effects)).toContain('reserva');
  });

  it('never loses the mission by failing a goal from the script', () => {
    for (const t of m.triggers)
      for (const e of t.effects)
        if (e.type === 'objective' && e.state === 'fail') {
          const o = goal(e.objectiveId);
          // A choice may close its other branch: the one just taken keeps the group.
          const taken = t.condition.type === 'objective' ? goal(t.condition.objectiveId) : null;
          expect(o.optional === true || (!!o.group && o.group === taken?.group), `${t.id}: ${o.id}`).toBe(true);
        }
  });

  it('makes each choice cost the other', () => {
    for (const [a, b] of [
      ['a1_suarez', 'a1_bruix'],
      ['a3_canon', 'a3_parque'],
      ['a4_izquierda', 'a4_centro'],
    ] as const) {
      expect(goal(a).group).toBe(goal(b).group);
      expect(goal(a).group).toBeTruthy();
    }
    expect(trigger('t_segundo_canon').requiresAll).toEqual(['a3_va_canon']);
    expect(trigger('t_parque').requiresAll).toEqual(['a3_va_parque']);
  });

  it('counts cartridges on the last day alone', () => {
    expect(m.ammunition).toMatchObject({ resource: 'silver', crates: [{ from: 'a0_campana', until: 'a5_manana' }] });
  });

  it('kills no one who lived, and takes the viceroy prisoner', () => {
    for (const tag of ['miller', 'suarez', 'bruix', 'silva', 'sucre', 'cordova', 'la_mar', 'lara'])
      expect(m.fates?.[tag], tag).toBe('wounded');
    expect(m.fates?.la_serna).toBe('captive');
  });

  it('leaves the disputed order of Rázuri to the card, and tells who fought for the king', () => {
    expect(said).not.toMatch(/Rázuri/);
    expect(getEducational(m.id)!.context).toMatch(/Rázuri/);
    expect(m.victory).toMatch(/habían nacido en el Perú/);
    expect(said).toMatch(/Huanta y Huando/);
  });

  it('raises the two camps of the last night', () => {
    const phases = effects.flatMap((e) => (e.type === 'site_phase' ? [e.phase] : []));
    expect([...new Set(phases)]).toEqual(['sierra', 'vivac']);
    expect(getAuthoredSite('independence_site')!.phases!.phases).toEqual(['rancas', 'sierra', 'vivac']);
  });
});
