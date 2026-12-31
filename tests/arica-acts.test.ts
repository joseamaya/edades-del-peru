import { describe, expect, it } from 'vitest';
import { m9GuerraPacifico as m } from '../src/campaign/defs/missions/m9_guerra_pacifico';
import { getEducational } from '../src/campaign/defs/educational';
import {
  ARICA_COCHRANE,
  ARICA_COCHRANE_IN_REACH,
  ARICA_COURSE,
  ARICA_GUN_REACH,
  ARICA_IN_REACH,
  ARICA_NORTH_REACH,
  aricaShipAt,
} from '../src/model/defs/aricaPlaza';
import { getAuthoredSite } from '../src/model/defs/sites';

const goal = (id: string) => m.objectives.find((o) => o.id === id)!;
const trigger = (id: string) => m.triggers.find((t) => t.id === id)!;
const effects = m.triggers.flatMap((t) => t.effects);
const said = JSON.stringify(effects);

describe('La Defensa de Arica in five acts', () => {
  it('names an act card for each act after the first, and stops the clock once', () => {
    const acts = effects.flatMap((e) => (e.type === 'act' ? [e] : []));
    expect([...new Set(acts.map((e) => e.kicker.split(' · ')[0]))]).toEqual([
      'Acto II',
      'Acto III',
      'Acto IV',
      'Acto V',
    ]);
    expect(new Set(acts.filter((e) => e.pause).map((e) => e.kicker)).size).toBe(1);
    expect(new Set(acts.map((e) => e.image)).size).toBe(5);
  });

  it('opens every goal it hides, the first apart', () => {
    const opened = new Set(effects.flatMap((e) => (e.type === 'objective' ? [e.objectiveId] : [])));
    for (const o of m.objectives) {
      if (o.id === 'a1_vigia') expect(o.hidden).toBe(false);
      else expect(opened.has(o.id), o.id).toBe(true);
    }
  });

  it('lets the Unión go whatever the player does, and pays the boxes in cartridges for June', () => {
    for (const n of [1, 2, 3]) {
      expect(goal(`a1_cajas_${n}`).optional).toBe(true);
      expect(trigger(`t_cajas_${n}`).effects).toContainEqual({ type: 'resources', amount: { silver: 45 } });
    }
    // Neither a dead gang nor a player who never gives the word keeps her in the port.
    expect(goal('a1_carbon').survivable).toBe(true);
    expect(trigger('t_lleno').condition).toMatchObject({ objectiveId: 'a1_carbon', state: 'over' });
    expect(trigger('t_se_acaba').effects).toContainEqual(
      expect.objectContaining({ objectiveId: 'a1_ahora', state: 'complete' }),
    );
    const march = m.triggers.slice(
      0,
      m.triggers.findIndex((t) => t.id === 't_acto2'),
    );
    expect(march.flatMap((t) => t.effects).some((e) => e.type === 'defeat')).toBe(false);
    // Bolognesi did not command the plaza yet.
    expect(JSON.stringify(march)).not.toMatch(/Bolognesi/);
  });

  it('turns the Cochrane only while she crosses the water of the northern batteries', () => {
    const away = (s: number) => {
      const ship = aricaShipAt(s, ARICA_COCHRANE);
      return Math.hypot(ship.x - ARICA_NORTH_REACH.x, ship.z - ARICA_NORTH_REACH.z) - ARICA_NORTH_REACH.radius;
    };
    const { from, to } = ARICA_COCHRANE_IN_REACH;
    expect(to - from).toBeGreaterThan(4);
    expect(away(from + 0.5)).toBeLessThan(0);
    expect(away(to - 0.5)).toBeLessThan(0);
    expect(away(from - 1)).toBeGreaterThan(0);
    expect(trigger('t_salva').requiresAll).toEqual(['a1_a_tiro']);
  });

  it('gives each ship one salvo, which only hits while she crosses the ring', () => {
    const inside = (s: number) => {
      const ship = aricaShipAt(s);
      return Math.hypot(ship.x - ARICA_GUN_REACH.x, ship.z - ARICA_GUN_REACH.z) <= ARICA_GUN_REACH.radius;
    };
    expect(ARICA_IN_REACH.to - ARICA_IN_REACH.from).toBeGreaterThan(5);
    expect(inside(ARICA_IN_REACH.from + 1) && inside(ARICA_IN_REACH.to - 1)).toBe(true);
    expect(inside(ARICA_IN_REACH.from - 2) || inside(ARICA_IN_REACH.to + 2)).toBe(false);
    expect(ARICA_COURSE.seconds).toBeGreaterThan(ARICA_IN_REACH.to + 10);
    for (const n of [1, 2, 3]) {
      expect(trigger(`t_blanco_${n}`).requiresAll).toEqual([`a2_a_tiro_${n}`]);
      expect(JSON.stringify(trigger(`t_blanco_${n}`).effects)).toContain(`a2_impacto_${n}`);
      expect(JSON.stringify(trigger(`t_corto_${n}`).effects)).not.toContain(`a2_impacto_${n}`);
    }
  });

  it('sends the Lautaro back along the beach without a fight', () => {
    const back = trigger('t_chinchorro').effects.find((e) => e.type === 'withdraw');
    expect(back).toMatchObject({ entityTag: 'lautaro' });
  });

  it('loses both forts whatever the player does, and pays for the men brought out', () => {
    for (const id of ['a3_ciudadela', 'a3_este', 'a3_repliega', 'a3_repliega_media'])
      expect(goal(id).optional).toBe(true);
    expect(goal('a3_alba').kind).toBe('wait');
    const phases = effects.flatMap((e) => (e.type === 'site_phase' ? [e.phase] : []));
    expect([...new Set(phases)]).toEqual(['brechas', 'ciudadela', 'norte']);
    expect(getAuthoredSite('arica_site')!.phases!.phases).toEqual(['plaza', 'brechas', 'ciudadela', 'norte']);
  });

  it('names nobody for the powder of the Ciudadela, whose author is disputed', () => {
    expect(said).not.toMatch(/Cadenas|Maldonado/);
    expect(getEducational(m.id)!.context).toMatch(/polvorín/);
  });

  it('counts the last cartridges on the summit alone', () => {
    expect(m.ammunition).toMatchObject({ resource: 'silver', crates: [{ from: 'a0_plaza', until: 'a5_reune' }] });
    expect([m.allowedUnits, m.allowedBuildings, m.allowedTechs]).toEqual([[], [], []]);
  });

  it('never makes the great mine go off', () => {
    expect(trigger('t_mina_grande').effects.some((e) => e.type === 'strike')).toBe(false);
  });

  it('tells how the chiefs died without staging it, and tells what was done to the men who gave up', () => {
    for (const tag of ['bolognesi', 'ugarte', 'more', 'inclan', 'saenz']) expect(m.fates?.[tag], tag).toBe('wounded');
    expect(said).not.toMatch(/caballo|bandera al mar/i);
    expect(m.victory).toMatch(/no cuentan igual/);
    expect(m.victory).toMatch(/se mató a hombres rendidos/);
  });
});
