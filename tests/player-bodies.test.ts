import { describe, expect, it } from 'vitest';
import { PLAYER_BODY_MIN, PlayerBodies } from '../src/game/playerBodies';
import { extrasFor } from '../src/rendering/WaveExtras';

describe('player formed bodies', () => {
  it('forms a body of the men moved in a period order, but not a squad', () => {
    const p = new PlayerBodies();
    p.form([1, 2, 3]);
    expect(p.bodies).toHaveLength(0);
    p.form([1, 2, 3, 4, 5, 6]);
    expect(p.bodies).toHaveLength(1);
    expect(p.bodies[0]).toMatchObject({ ids: [1, 2, 3, 4, 5, 6], start: 6, routedFor: null });
  });

  it('takes a man given another order out of his body, without counting him as fallen', () => {
    const p = new PlayerBodies();
    p.form([1, 2, 3, 4, 5, 6]);
    const body = p.bodies[0];
    p.release([6]);
    expect(p.bodies[0]).toBe(body);
    expect(body.ids).toEqual([1, 2, 3, 4, 5]);
    // A full body of five: the extras of five whole men, not of six with one lost.
    expect(extrasFor(body, 5)).toBe(extrasFor({ ids: [], start: 5, routedFor: null }, 5));
  });

  it('breaks up a body left too small, or re-formed into another', () => {
    const p = new PlayerBodies();
    p.form([1, 2, 3, 4, 5]);
    p.release([4, 5]);
    expect(p.bodies).toHaveLength(0);
    p.form([1, 2, 3, 4, 5, 6, 7, 8]);
    p.form([5, 6, 7, 8, 9]);
    // The first body keeps its four men; the second stands on its own.
    expect(p.bodies.map((b) => b.ids)).toEqual([
      [1, 2, 3, 4],
      [5, 6, 7, 8, 9],
    ]);
    expect(p.bodies[0].start).toBe(PLAYER_BODY_MIN);
  });

  it('drops a body when its last man falls', () => {
    const p = new PlayerBodies();
    p.form([1, 2, 3, 4]);
    p.prune((id) => id === 2);
    expect(p.bodies).toHaveLength(1);
    p.prune(() => false);
    expect(p.bodies).toHaveLength(0);
  });
});
