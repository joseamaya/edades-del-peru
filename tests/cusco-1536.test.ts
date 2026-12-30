import { describe, expect, it } from 'vitest';
import { mCusco1536 as m } from '../src/campaign/defs/missions/m_cusco_1536';
import { getEducational } from '../src/campaign/defs/educational';
import { tutorialForMission } from '../src/campaign/defs/tutorials';
import { getAuthoredSite } from '../src/model/defs/sites';
import { CUSCO_1536_LAYOUT } from '../src/model/defs/cusco1536Works';
import { CUSCO_1536_PLACES as P, OLLANTAYTAMBO_FLOOD } from '../src/model/defs/cusco1536Valley';
import { CUSCO1536_HEIGHTFIELD } from '../src/model/defs/cusco1536Heightmap';
import { sampleAuthoredHeight } from '../src/model/defs/authoredTerrain';
import { mireAt } from '../src/model/defs/hazards';

const goal = (id: string) => m.objectives.find((o) => o.id === id)!;
const trigger = (id: string) => m.triggers.find((t) => t.id === id)!;
const effects = m.triggers.flatMap((t) => t.effects);
const said = JSON.stringify(effects);
const y = (p: { x: number; z: number }) => sampleAuthoredHeight(CUSCO1536_HEIGHTFIELD, p.x, p.z);

describe('Cusco en llamas in five acts', () => {
  it('names an act card for each act after the first, and stops the clock once', () => {
    const acts = effects.flatMap((e) => (e.type === 'act' ? [e] : []));
    expect(acts.map((e) => e.kicker.split(' · ')[0])).toEqual(['Acto II', 'Acto III', 'Acto IV', 'Acto V']);
    expect(acts.filter((e) => e.pause)).toHaveLength(1);
    expect(new Set(acts.map((e) => e.image)).size).toBe(4);
  });

  it('opens every goal it hides', () => {
    const opened = new Set(effects.flatMap((e) => (e.type === 'objective' ? [e.objectiveId] : [])));
    for (const o of m.objectives) {
      if (o.hidden) expect(opened.has(o.id), o.id).toBe(true);
      else expect(['a1_piedras']).toContain(o.id);
    }
  });

  it('is an army that fights: nothing is built, gathered or trained', () => {
    expect([m.allowedUnits, m.allowedBuildings, m.allowedTechs]).toEqual([[], [], []]);
    expect(m.start.playerBase).toBe(false);
    expect(m.objectives.some((o) => ['deliver', 'build', 'gather'].includes(o.kind))).toBe(false);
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

  it('decides by itself what the player leaves undecided', () => {
    for (const [clock, taken] of [
      ['t_engano_solo', 'a2_quedarse'],
      ['t_salida_sola', 'a3_pocos'],
      ['t_siembra_sola', 'a4_mitad'],
      ['t_ordena', 'a5_agua'],
    ] as const)
      expect(trigger(clock).effects).toContainEqual({ type: 'objective', objectiveId: taken, state: 'complete' });
  });

  it('brings back in January who got out with Villac Umu and who went to sow', () => {
    const party = (id: string) => m.triggers.filter((t) => t.requiresAll?.[0] === id && t.id.includes('escolta'));
    expect(party('a3_pocos')).toHaveLength(6);
    expect(party('a3_muchos')).toHaveLength(14);
    expect(m.triggers.filter((t) => t.id.startsWith('t_vuelve_'))).toHaveLength(14);
    const back = (id: string) => {
      const wave = trigger(id).effects.find((e) => e.type === 'wave');
      return wave?.type === 'wave' ? wave.units[0]!.count : 0;
    };
    expect(back('t_vuelven_a4_casi')).toBeGreaterThan(back('t_vuelven_a4_mitad'));
  });

  it('puts Manco in the field only at Ollantaytambo', () => {
    const acts = m.triggers.findIndex((t) => t.id === 't_acto5');
    expect(JSON.stringify(m.triggers.slice(0, acts))).not.toContain('"manco');
    expect(m.fates?.manco_inca).toBe('untouchable');
    for (const tag of ['villac_umu', 'cusi_gualpa', 'juan_pizarro', 'hernando_pizarro', 'manco_a_caballo'])
      expect(m.fates?.[tag], tag).toBe('wounded');
  });

  it('leaves the tradition, the apparition and the mutilations to the card', () => {
    expect(said).not.toMatch(/Cahuide|mutil/);
    expect(said).not.toMatch(/aparici/);
    const { context } = getEducational(m.id)!;
    for (const word of [/Cahuide/, /mutilaron/, /Santiago/, /60 km/]) expect(context).toMatch(word);
  });

  it('teaches with five hints', () => {
    expect(tutorialForMission(m.id)?.steps.length).toBe(5);
  });
});

describe('the ground of Cusco en llamas', () => {
  it('burns every thatch but the refuge and the temple', () => {
    expect(getAuthoredSite('cusco_inca_site')!.phases!.phases).toEqual(['techos', 'cenizas']);
    const burns = CUSCO_1536_LAYOUT.filter((p) => p.phaseAssets).map((p) => p.asset);
    expect(new Set(burns)).toEqual(new Set(['kancha', 'kallanka']));
    expect(CUSCO_1536_LAYOUT.find((p) => p.asset === 'suntur_huasi')!.phaseAssets).toBeUndefined();
  });

  it('stands Sacsayhuamán over the city and its walls over the esplanade', () => {
    expect(y(P.cumbre) - y(P.plaza)).toBeGreaterThan(12);
    expect(y(P.cumbre) - y(P.explanada)).toBeGreaterThan(5);
    expect(y(P.templo) - y(P.llano)).toBeGreaterThan(9);
  });

  it('holds horses in the water, never people, and only where the plain floods', () => {
    const patch = [{ kind: 'flood' as const, ...OLLANTAYTAMBO_FLOOD, event: 'plain_flood' as const, mires: 0.3 }];
    expect(mireAt(patch, 320, {}, P.llano.x, P.llano.z)).toBe(1);
    expect(mireAt(patch, 320, { plain_flood: 1 }, P.llano.x, P.llano.z)).toBeCloseTo(0.3);
    expect(mireAt(patch, 320, { plain_flood: 1 }, P.puerta.x, P.puerta.z)).toBe(1);
  });
});
