import { describe, expect, it } from 'vitest';
import { MINIMAP_SIDE_STYLE, minimapGroundColor, minimapSide } from '../src/ui/minimapPalette';

function channels(color: string): { r: number; g: number; b: number } {
  const match = color.match(/rgba?\((\d+),(\d+),(\d+)/);
  if (!match) throw new Error(`not a colour: ${color}`);
  return { r: Number(match[1]), g: Number(match[2]), b: Number(match[3]) };
}

describe('minimap palette', () => {
  it('paints the Atacama ochre instead of the hard-coded green bands', () => {
    const valley = channels(minimapGroundColor('atacama', 4, false, false));
    expect(valley.r).toBeGreaterThan(valley.g);
    expect(valley.g).toBeGreaterThan(valley.b);
    const slope = channels(minimapGroundColor('atacama', 6, false, false));
    expect(slope.r).toBeGreaterThan(slope.g);
  });

  it('keeps a green region green', () => {
    const amazon = channels(minimapGroundColor('amazon', 4, false, false));
    expect(amazon.g).toBeGreaterThan(amazon.r);
    const southCoast = channels(minimapGroundColor('south_coast', 4, false, false));
    expect(southCoast.g).toBeGreaterThan(southCoast.b);
  });

  it('keeps water and beaches readable in every palette', () => {
    const water = channels(minimapGroundColor('atacama', 1, true, false));
    expect(water.b).toBeGreaterThan(water.r);
    const beach = channels(minimapGroundColor('atacama', 3, false, true));
    expect(beach.r).toBeGreaterThan(beach.b);
  });

  it('reads allies by team instead of painting them as enemies', () => {
    expect(minimapSide(0, 0, 1, 1)).toBe('own');
    expect(minimapSide(3, 0, 1, 1)).toBe('ally');
    expect(minimapSide(2, 0, 2, 1)).toBe('enemy');
    // A player without a team is never mistaken for an ally.
    expect(minimapSide(3, 0, undefined, undefined)).toBe('enemy');
  });

  it('distinguishes the sides by size as well as colour', () => {
    expect(MINIMAP_SIDE_STYLE.own.size).toBeGreaterThan(MINIMAP_SIDE_STYLE.ally.size);
    expect(MINIMAP_SIDE_STYLE.ally.size).toBeGreaterThan(MINIMAP_SIDE_STYLE.enemy.size);
    expect(
      new Set([MINIMAP_SIDE_STYLE.own.color, MINIMAP_SIDE_STYLE.ally.color, MINIMAP_SIDE_STYLE.enemy.color]).size,
    ).toBe(3);
  });
});
