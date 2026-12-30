import { describe, expect, it } from 'vitest';
import { mLima as m } from '../src/campaign/defs/missions/m_lima';
import { getEducational } from '../src/campaign/defs/educational';
import { tutorialForMission } from '../src/campaign/defs/tutorials';
import { sampleAuthoredHeight } from '../src/model/defs/authoredTerrain';
import { LIMA1535_HEIGHTFIELD } from '../src/model/defs/lima1535Heightmap';
import { LIMA_1535_PLACES as P } from '../src/model/defs/lima1535Valley';

const goal = (id: string) => m.objectives.find((o) => o.id === id)!;
const trigger = (id: string) => m.triggers.find((t) => t.id === id)!;
const effects = m.triggers.flatMap((t) => t.effects);
const said = JSON.stringify(effects);
const y = (p: { x: number; z: number }) => sampleAuthoredHeight(LIMA1535_HEIGHTFIELD, p.x, p.z);

describe('La Ciudad de los Reyes in five acts', () => {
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
      else expect(['a1_curaca']).toContain(o.id);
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
      ['t_solar_dudas', 'a1_casas'],
      ['t_socorro_dudas', 'a2_pocos'],
      ['t_aviso_dudas', 'a3_avisar'],
      ['t_cerco_dudas', 'a4_guardar'],
      ['t_ordena', 'a5_ahora'],
    ] as const)
      expect(trigger(clock).effects).toContainEqual({ type: 'objective', objectiveId: taken, state: 'complete' });
  });

  it('counts every rider: whoever falls is missing from each act that follows', () => {
    for (const when of ['reserva', 'cuadra', 'celada']) {
      const mounts = m.triggers.filter((t) => t.id.startsWith(`t_${when}_jinete_`));
      expect(mounts, when).toHaveLength(24);
      for (const t of mounts) expect(t.unlessAny, t.id).toEqual([t.id.replace(`t_${when}_jinete`, 'cae')]);
    }
    // Lerma rode out with twenty.
    expect(m.triggers.filter((t) => t.id.startsWith('t_patrulla_'))).toHaveLength(20);
  });

  it('kills Quizu in the streets, neither before the river nor in his camp', () => {
    expect(goal('a5_quizu')).toMatchObject({ kind: 'destroy', entityTag: 'quizu_yupanqui' });
    const born = m.triggers.filter((t) => JSON.stringify(t.effects).includes('"quizu_yupanqui"'));
    expect(born.map((t) => t.id)).toEqual(['t_cruza', 't_pronto', 't_regresa']);
    expect(m.layout?.litter).toMatchObject({ tag: 'quizu_yupanqui', falls: true });
  });

  it('leaves the tradition and what the sources dispute to the card', () => {
    expect(said).not.toMatch(/milagro|aparici|cruz\b/);
    const { context, didYouKnow, epilogue } = getEducational(m.id)!;
    for (const word of [/Murúa/, /septiembre/, /cuatro mil/, /no consta/]) expect(context).toMatch(word);
    expect(didYouKnow).toMatch(/Puruchuco/);
    expect(epilogue).toMatch(/Cusco continúa cercado/);
  });

  it('teaches with six hints', () => {
    expect(tutorialForMission(m.id)?.steps.length).toBe(6);
  });
});

describe('the valley of 1535', () => {
  it('fords both arms of the river, with no bridge', () => {
    const water = 2.2;
    for (const ford of [P.vadoSur, P.vadoNorte, P.vadoOeste]) {
      // Knee-deep: under the water, and still on foot.
      expect(y(ford)).toBeLessThan(water);
      expect(y(ford)).toBeGreaterThan(water - 0.75);
    }
    expect(y({ x: 140, z: 128 })).toBeLessThan(water);
    expect(m.markers?.some((k) => k.kind === 'hanging_bridge')).toBe(false);
  });

  it('stands both hills over the city', () => {
    expect(y(P.cristobal) - y(P.plaza)).toBeGreaterThan(9);
    expect(y(P.agustino) - y(P.plaza)).toBeGreaterThan(9);
  });
});
