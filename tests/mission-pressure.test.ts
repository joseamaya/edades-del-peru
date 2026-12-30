import { afterEach, describe, expect, it } from 'vitest';
import { setAutoStart } from '../src/core/Game';
import type { ObjectiveDef, TriggerCond, TriggerDef } from '../src/campaign/types';
import { headlessMission } from './headless';

let game: any = null;

/** The first seconds of El cerco de Lima with other goals and triggers: only the clocks of the mission matter. */
function boot(objectives: ObjectiveDef[], triggers: TriggerDef[]) {
  game = headlessMission('m_lima_1821');
  const { mission } = game;
  mission.def = { ...mission.def, objectives, triggers };
  mission.objState = new Map(objectives.map((o) => [o.id, o.hidden ? 'pendiente' : 'activo']));
  mission.activatedAt = new Map();
  return mission;
}
const run = (seconds: number) => {
  for (let i = 0; i < seconds * 20 && !game.mission.ended; i++) game.update(1 / 20, 0);
};
const far = { dx: 20, dz: 20 };
const hold = (extra: Partial<ObjectiveDef> = {}): ObjectiveDef => ({
  id: 'ford',
  kind: 'hold',
  pos: far,
  radius: 2,
  time: 10,
  title: 'Cierra el vado',
  ...extra,
});
const later: ObjectiveDef = { id: 'later', kind: 'wait', time: 500, hidden: true, requires: 'ford', title: 'Después' };
const opens = (condition: TriggerCond): TriggerDef => ({
  id: 't',
  condition,
  effects: [{ type: 'objective', objectiveId: 'later', state: 'activate' }],
});

afterEach(() => {
  game?.destroy();
  game = null;
  setAutoStart(true);
});

describe('the enemy’s clocks', () => {
  it('goes on after a survivable goal is lost, and loses the mission on any other', () => {
    const over = opens({ type: 'objective', objectiveId: 'ford', state: 'over' });
    let mission = boot([hold({ deadline: 3, survivable: true }), later], [over]);
    run(4);
    expect(mission.getObjectiveState('ford')).toBe('failed');
    expect(mission.getObjectiveState('later')).toBe('activo');
    expect(mission.ended).toBe(false);
    game.destroy();
    mission = boot([hold({ deadline: 3 }), later], [over]);
    run(4);
    expect(mission.ended).toBe(true);
    expect(mission.won).toBe(false);
  });

  it('fires once a goal has been open long enough, never before', () => {
    const mission = boot(
      [hold(), later],
      [opens({ type: 'objective', objectiveId: 'ford', state: 'activate', after: 5 })],
    );
    mission.def.objectives[1] = { ...later, requires: undefined };
    run(4);
    expect(mission.getObjectiveState('later')).toBe('pendiente');
    run(2);
    expect(mission.getObjectiveState('later')).toBe('activo');
  });

  it('undoes work on an open goal down to nothing', () => {
    const mission = boot([hold({ keepsTime: true }), later], []);
    mission.holdTimers.set('ford', 6);
    mission.applyEffect({ type: 'setback', objectiveId: 'ford', seconds: 4 });
    expect(mission.holdTimers.get('ford')).toBe(2);
    mission.applyEffect({ type: 'setback', objectiveId: 'ford', seconds: 4 });
    expect(mission.holdTimers.get('ford')).toBe(0);
  });

  it('knows when a besieged place is filling up again', () => {
    const siege: ObjectiveDef = {
      id: 'siege',
      kind: 'starve',
      pos: far,
      radius: 5,
      time: 50,
      siege: { carriers: [], most: 100 },
      title: 'Cerco',
    };
    const full: TriggerDef = {
      id: 'full',
      condition: { type: 'stores_above', objectiveId: 'siege', seconds: 90 },
      effects: [{ type: 'defeat', text: 'Roto' }],
    };
    const mission = boot([siege], [full]);
    run(1);
    expect(mission.ended).toBe(false);
    mission.delivered.set('siege', 50);
    run(1);
    expect(mission.ended).toBe(true);
  });

  it('lets the men outside the Callao back in when nobody cuts them off', () => {
    const { mission } = (game = headlessMission('m_lima_1821'));
    game.terrain.clearWear = () => {};
    for (const id of ['a1_hambre', 'a2_legua', 'a2_plaza']) {
      mission.complete(id);
      run(0.5);
    }
    // The army stays by the camp, far from the gate.
    mission.complete('a3_bellavista');
    run(60);
    expect(mission.getObjectiveState('a3_presos')).toBe('failed');
    expect(mission.getObjectiveState('a3_retirada')).toBe('activo');
    expect(mission.ended).toBe(false);
  }, 60_000);
});
