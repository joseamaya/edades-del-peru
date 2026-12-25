import { describe, expect, it } from 'vitest';
import { bannerSeconds, closeAct, takeBanner, type BannerNotice } from '../src/ui/objectiveBanner';

const goal = (kind: BannerNotice['kind'], id: string): BannerNotice => ({ kind, id, title: id });
const act = (title: string): BannerNotice => ({ kind: 'act', title, kicker: 'Acto III' });
const open = () => true;

describe('objective banner', () => {
  it('reads a burst as the goal met, then the act with every goal it opens', () => {
    const queue = [goal('completed', 'a'), act('La red'), goal('new', 'b'), goal('new', 'c'), goal('new', 'd')];
    expect(takeBanner(queue, open)).toEqual({ kind: 'completed', goals: ['a'] });
    expect(takeBanner(queue, open)).toEqual({
      kind: 'act',
      act: { title: 'La red', kicker: 'Acto III' },
      goals: ['b', 'c', 'd'],
    });
    expect(takeBanner(queue, open)).toBeNull();
  });

  it('groups by kind without crossing into the next act', () => {
    const queue = [goal('new', 'a'), goal('completed', 'x'), goal('new', 'b'), act('Después'), goal('new', 'c')];
    expect(takeBanner(queue, open)?.goals).toEqual(['a', 'b']);
    expect(takeBanner(queue, open)?.goals).toEqual(['x']);
    expect(takeBanner(queue, open)).toMatchObject({ kind: 'act', goals: ['c'] });
  });

  it('drops a new goal met while it waited, but still tells it was met', () => {
    const queue = [goal('new', 'gate'), goal('new', 'farm'), goal('completed', 'gate')];
    const isOpen = (id: string) => id !== 'gate';
    expect(takeBanner(queue, isOpen)).toEqual({ kind: 'new', goals: ['farm'] });
    expect(takeBanner(queue, isOpen)).toEqual({ kind: 'completed', goals: ['gate'] });
  });

  it('takes leave of an act in place of its waiting goals, all but the losses, and before the next act', () => {
    const queue = [goal('completed', 'a'), goal('failed', 'x'), goal('new', 'old')];
    closeAct(queue, { kind: 'close', title: 'Quedó la ofrenda', kicker: 'Termina el Acto I', basis: 'Feldman' });
    queue.push(act('El valle'), goal('new', 'b'));
    expect(takeBanner(queue, open)).toEqual({ kind: 'failed', goals: ['x'] });
    const leave = takeBanner(queue, open)!;
    expect(leave).toEqual({
      kind: 'close',
      act: { title: 'Quedó la ofrenda', kicker: 'Termina el Acto I', basis: 'Feldman' },
      goals: [],
    });
    expect(bannerSeconds(leave)).toBeGreaterThan(3);
    expect(takeBanner(queue, open)).toMatchObject({ kind: 'act', goals: ['b'] });
  });

  it('stays up longer for a list, within a limit', () => {
    const goals = (n: number) => Array.from({ length: n }, (_, i) => `${i}`);
    expect(bannerSeconds({ kind: 'new', goals: goals(1) })).toBe(3.6);
    expect(bannerSeconds({ kind: 'new', goals: goals(3) })).toBeCloseTo(5.2);
    expect(bannerSeconds({ kind: 'act', act: { title: '', kicker: '' }, goals: goals(20) })).toBe(8);
  });
});
