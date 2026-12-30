import type { ObjectiveDef } from './types';

/**
 * A `wait` that only tells what happens next («night falls»): the player has nothing to do about it. One with a clock
 * to read (`countdown`) or an order in it (`tracked`) is a goal like the others.
 */
export function isStoryBeat(def: Pick<ObjectiveDef, 'kind' | 'countdown' | 'tracked'>): boolean {
  return def.kind === 'wait' && !def.countdown && !def.tracked;
}
