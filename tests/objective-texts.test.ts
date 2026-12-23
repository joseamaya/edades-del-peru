import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { splitGoalTitle } from '../src/ui/objectiveTitle';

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
});
