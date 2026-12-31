import { describe, expect, it } from 'vitest';
import { mTarapaca as m } from '../src/campaign/defs/missions/m_tarapaca';
import { getEducational } from '../src/campaign/defs/educational';
import { getHeritageBuilding } from '../src/model/defs/heritage';

const goal = (id: string) => m.objectives.find((o) => o.id === id)!;
const trigger = (id: string) => m.triggers.find((t) => t.id === id)!;

describe('La quebrada in five acts', () => {
  it('names an act card for each act after the first', () => {
    const acts = m.triggers.flatMap((t) => t.effects).filter((e) => e.type === 'act');
    expect(acts.map((e) => e.type === 'act' && e.kicker?.split(' · ')[0])).toEqual([
      'Acto II',
      'Acto III',
      'Acto IV',
      'Acto V',
      'Acto V',
    ]);
    expect(new Set(acts.map((e) => e.type === 'act' && e.image)).size).toBe(5);
  });

  it('fights the heights before the village, and brings Ramírez up the valley, never from Pachica', () => {
    expect(trigger('t_acto2').condition).toMatchObject({ objectiveId: 'a1_alturas', state: 'completed' });
    const ramirez = m.triggers
      .flatMap((t) => t.effects)
      .filter((e) => e.type === 'wave')
      .filter((e) => e.type === 'wave' && e.units.some((u) => u.tag === 'ramirez'));
    expect(ramirez.length).toBeGreaterThan(2);
    // South of the village: Pachica lies north.
    for (const e of ramirez)
      if (e.type === 'wave') expect((e.spawn ?? e.pos).dz).toBeGreaterThan(goal('a2_pueblo').pos!.dz);
  });

  it('finds no guard posted on either side: the Chileans in the afternoon only stand by the water', () => {
    const rest = trigger('t_acto4').effects.filter((e) => e.type === 'wave' && e.owner === 1);
    expect(rest.every((e) => e.type === 'wave' && e.objective === 'position')).toBe(true);
  });

  it('tells the burnt houses of San Lorenzo with their source, and never shows nor orders them', () => {
    const night = trigger('t_acto5').effects.find((e) => e.type === 'act');
    expect(night?.type === 'act' && night.text).toMatch(/Ramírez.*Los chilenos acusarán/s);
    expect(getHeritageBuilding('tarapaca_san_lorenzo')?.summary).toMatch(/chilenas/);
    expect(getEducational('m_tarapaca')!.context).toContain('San Lorenzo');
    expect(m.fires ?? []).toEqual([]);
    expect(JSON.stringify(m.objectives)).not.toMatch(/quem|incendi|remat/i);
  });

  it('cannot be bought back: nothing trains, builds or makes cartridges', () => {
    expect([m.allowedUnits, m.allowedBuildings, m.allowedTechs]).toEqual([[], [], []]);
    expect(m.ammunition?.resource).toBe('silver');
  });

  it('wins the battle and still leaves the province', () => {
    expect(m.victory).toContain('18 de diciembre');
    expect(goal('a5_caceres').entityTag).toBe('caceres');
    expect(m.fates).toMatchObject({ caceres: 'wounded', bolognesi: 'wounded', ugarte: 'wounded' });
    expect(goal('a5_agua').optional).toBe(true);
  });

  it('shows from the start the ground of both ways up, not the enemy on it', () => {
    const known = trigger('t_niebla').effects.filter((e) => e.type === 'explore');
    const sees = (p: { dx: number; dz: number }) =>
      known.some((e) => e.type === 'explore' && Math.hypot(e.pos.dx - p.dx, e.pos.dz - p.dz) < e.radius);
    for (const id of ['a1_norte', 'a1_alturas', 'a3_salir', 'a4_tapon']) expect(sees(goal(id).pos!), id).toBe(true);
  });

  it('offers every load to every pair, and settles any split of the six mules with one fall at most', () => {
    const loads = ['agua', 'heridos', 'cartuchos'];
    for (const load of loads)
      for (const turn of [1, 2, 3])
        expect(goal(`carga_${load}_${turn}`)).toMatchObject({ crewTag: 'mula', minUnits: 2, optional: true });
    const falls = m.triggers.filter((t) => t.id.startsWith('t_caen_'));
    const pairs = [0, 1, 2, 3];
    for (const a of pairs)
      for (const h of pairs)
        for (const c of pairs) {
          if (a + h + c > 3) continue;
          const met = new Set(
            [a, h, c].flatMap((n, i) => Array.from({ length: n }, (_, k) => `carga_${loads[i]}_${k + 1}`)),
          );
          const fired = falls.filter(
            (t) => t.requiresAll!.every((id) => met.has(id)) && !t.unlessAny!.some((id) => met.has(id)),
          );
          expect(fired.length, `${a} ${h} ${c}`).toBe(a + h + c > 0 ? 1 : 0);
        }
  });

  it('never loses the march with the mules, and gives the figure of Codpa as a report', () => {
    for (const o of m.objectives.filter((o) => /^(carga|a5_(dejar|subir|rendidos|retaguardia))_?/.test(o.id)))
      expect(o.optional, o.id).toBe(true);
    expect(getEducational('m_tarapaca')!.epilogue).toMatch(/Codpa, dice, faltaban más de 650/);
  });
});
