import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { TUTORIALS } from '../src/campaign/defs/tutorials';
import { latestAct, objectiveTitles, splitGoalTitle } from '../src/ui/objectiveTitle';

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

  it('asks in the Inticancha hint for the same stock as its goal', () => {
    const goal = MISSIONS.find((m) => m.id === 'm_tambotoco')!.objectives.find((o) => o.id === 'a5_acopio')!;
    const hint = TUTORIALS.m_tambotoco!.steps.find((step) => step.id === 'acopio')!;
    expect(hint.text).toContain(`${goal.stockpile!.food} de maíz y ${goal.stockpile!.wood} de madera`);
  });
});
