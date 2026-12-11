import { describe, expect, it } from 'vitest';
import { barterLabel, barterReturn } from '../src/campaign/barter';

describe('barter at a field card', () => {
  it('gives the goods back for a full step and its share for a partial one', () => {
    expect(barterReturn({ wood: 40 }, 1)).toEqual({ wood: 40 });
    expect(barterReturn({ wood: 40 }, 0.5)).toEqual({ wood: 20 });
    // Never more than one step's worth, never negative.
    expect(barterReturn({ wood: 40 }, 3)).toEqual({ wood: 40 });
    expect(barterReturn({ wood: 40 }, -1)).toEqual({ wood: 0 });
  });

  it('names what comes back in the player’s words', () => {
    expect(barterLabel({ wood: 40 })).toBe('40 de madera');
    expect(barterLabel(undefined)).toBe('');
  });
});
