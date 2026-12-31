import { describe, expect, it } from 'vitest';
import { Era } from '../src/core/types';
import { isStoryBeat } from '../src/campaign/storyBeat';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { TUTORIALS } from '../src/campaign/defs/tutorials';
import { bonusOfTheAct, latestAct, namesWait, objectiveTitles, splitGoalTitle } from '../src/ui/objectiveTitle';

const goals = MISSIONS.flatMap((m) =>
  m.objectives.filter((o) => o.kind !== 'wait').map((o) => ({ ...o, where: `${m.id}/${o.id}` })),
);

describe('objective texts', () => {
  it('splits a title into the goal and how to reach it', () => {
    expect(splitGoalTitle('Acto III · Pacta el paso: entrega vasijas')).toEqual({
      goal: 'Pacta el paso',
      how: 'Entrega vasijas',
    });
    expect(splitGoalTitle('Mantén con vida a Manco Inca')).toEqual({ goal: 'Mantén con vida a Manco Inca', how: '' });
  });

  it('keeps every goal short enough to read at a glance', () => {
    expect(goals.filter((o) => splitGoalTitle(o.title).goal.length > 52).map((o) => o.where)).toEqual([]);
  });

  it('names a beat of the story while nothing but «keep him alive» is open', () => {
    const alive = { kind: 'protect' };
    const fight = { kind: 'hold' };
    expect(namesWait({}, [])).toBe(true);
    expect(namesWait({}, [alive]), 'Minchancaman kneels').toBe(true);
    expect(namesWait({}, [alive, fight])).toBe(false);
    expect(namesWait({ optional: true }, [alive]), 'a timer of the script').toBe(false);
    expect(namesWait({ optional: true }, [])).toBe(true);
    expect(namesWait({ optional: true, countdown: true }, [alive])).toBe(true);
    expect(namesWait({ countdown: true }, [fight])).toBe(false);
    expect(namesWait({ countdown: 'always' }, [fight])).toBe(true);
  });

  it('announces as a goal only what the player can do something about', () => {
    expect(isStoryBeat({ kind: 'wait' }), 'night falls').toBe(true);
    expect(isStoryBeat({ kind: 'wait', countdown: true }), 'the eve of an attack').toBe(false);
    expect(isStoryBeat({ kind: 'wait', tracked: true }), 'hold the line, the truce stands').toBe(false);
    expect(isStoryBeat({ kind: 'hold' })).toBe(false);
  });

  it('never speaks a line that is already old news', () => {
    const born = MISSIONS.flatMap((m) =>
      m.triggers.flatMap((tr) => {
        const closed = [
          ...(tr.condition.type === 'objective' && tr.condition.state !== 'activate' ? [tr.condition.objectiveId] : []),
          ...(tr.requiresAll ?? []),
          ...tr.effects.flatMap((fx) => (fx.type === 'objective' && fx.state !== 'activate' ? [fx.objectiveId] : [])),
        ];
        return tr.effects.flatMap((fx) =>
          fx.type === 'dialogue' && fx.until?.some((id) => closed.includes(id)) ? [`${m.id}/${tr.id}`] : [],
        );
      }),
    );
    expect(born).toEqual([]);
  });

  it('says the urgent line first in the Inca missions: it wipes whatever was said before it in the same moment', () => {
    const inca = MISSIONS.filter((m) => m.startingEra === Era.TAHUANTINSUYO);
    const wiped = inca.flatMap((m) =>
      m.triggers.flatMap((tr) => {
        const lines = tr.effects.filter((fx) => fx.type === 'dialogue' || (fx.type === 'act' && !fx.pause));
        return lines.some((fx, i) => i > 0 && fx.type === 'dialogue' && fx.urgent) ? [`${m.id}/${tr.id}`] : [];
      }),
    );
    expect(wiped).toEqual([]);
  });

  it('drops a line only on goals its mission has', () => {
    const lost = MISSIONS.flatMap((m) =>
      m.triggers.flatMap((tr) =>
        tr.effects.flatMap((fx) =>
          fx.type === 'dialogue' ? (fx.until ?? []).filter((id) => !m.objectives.some((o) => o.id === id)) : [],
        ),
      ),
    );
    expect(lost).toEqual([]);
  });

  it('opens with the order, not with what the enemy or fate does', () => {
    // «Objetivo cumplido: Vuelven por Huarmey» read as a defeat.
    const news = /^(Vuelven|Vienen|Llegan|Cae|Último|Ningún|Todos|La línea|Ramírez|Tomay Rima|Minchancaman|Canterac)\b/;
    expect(goals.filter((o) => news.test(splitGoalTitle(o.title).goal)).map((o) => o.where)).toEqual([]);
  });

  it('dates the final summary by the period where the era bears the name of one side', () => {
    const inca = MISSIONS.filter((m) => m.startingEra === Era.TAHUANTINSUYO);
    expect(inca.length).toBeGreaterThan(3);
    expect(inca.filter((m) => !m.statsPeriod).map((m) => m.id)).toEqual([]);
  });

  it('says what every optional goal gives', () => {
    expect(goals.filter((o) => o.optional && !o.reward).map((o) => o.where)).toEqual([]);
  });

  it('joins alternatives with «o» only while both roads are open', () => {
    const wait = { title: 'Acto I · Prepara la defensa', group: 'hora' };
    const night = { title: 'Acto I · Aprovecha la noche', group: 'hora' };
    expect(objectiveTitles([wait, night])[1]).toBe('Acto I · o Aprovecha la noche');
    expect(
      objectiveTitles([
        { ...wait, state: 'activo' },
        { ...night, state: 'activo' },
      ])[1],
    ).toBe('Acto I · o Aprovecha la noche');
    expect(
      objectiveTitles([
        { ...wait, state: 'failed' },
        { ...night, state: 'activo' },
      ])[1],
    ).toBe('Acto I · Aprovecha la noche');
  });

  it('names the latest act, whatever the order of the goals', () => {
    expect(latestAct(['Acto IV · Vence', 'Acto V · Vuelve', 'Acto I · Visita', 'Mantén con vida'])).toBe('Acto V');
    expect(latestAct(['Mantén con vida'])).toBeUndefined();
  });

  it('leads with the bonus goal of the act in hand, never with one left behind', () => {
    const alive = { def: { title: 'Mantén con vida a Quizquiz' }, state: 'activo' as const };
    const rescue = { def: { title: 'Acto I · Rompe a los collas en la quebradilla' }, state: 'activo' as const };
    const later = { def: { title: 'Acto II · Resiste' }, state: 'pendiente' as const };
    expect(bonusOfTheAct([rescue], [alive, rescue, later])).toBe(rescue);
    expect(bonusOfTheAct([rescue], [alive, rescue, { ...later, state: 'completed' }])).toBeUndefined();
    expect(bonusOfTheAct([{ ...rescue, state: 'pendiente' }], [alive])).toBeUndefined();
  });

  it('asks in the Inticancha hint for the same stock as its goal', () => {
    const goal = MISSIONS.find((m) => m.id === 'm_tambotoco')!.objectives.find((o) => o.id === 'a5_acopio')!;
    const hint = TUTORIALS.m_tambotoco!.steps.find((step) => step.id === 'acopio')!;
    expect(hint.text).toContain(`${goal.stockpile!.food} de maíz y ${goal.stockpile!.wood} de madera`);
  });
});
