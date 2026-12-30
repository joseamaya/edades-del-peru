import { describe, expect, it } from 'vitest';
import { CUSCO1536_HEIGHTFIELD } from '../src/model/defs/cusco1536Heightmap';
import { CUSCO_1536_LAYOUT } from '../src/model/defs/cusco1536Works';
import { VILCABAMBA1572_HEIGHTFIELD } from '../src/model/defs/vilcabamba1572Heightmap';
import { VILCABAMBA_1572_PLACES, VILCABAMBA_1572_ROAD } from '../src/model/defs/vilcabamba1572Valley';
import { WATER_LEVEL } from '../src/model/defs/profiles';
import { MISSIONS } from '../src/campaign/defs/campaign';

type Field = { size: number; heights: ArrayLike<number> };
const height = (field: Field, x: number, z: number): number =>
  field.heights[Math.round(z) * field.size + Math.round(x)]!;

describe('the ground of the conquest maps', () => {
  it('keeps the river as wide under the bridge of the archers as above it, and shallow enough to wade', () => {
    const wet = (z: number): number =>
      Array.from({ length: 50 }, (_, i) => 265 + i).filter(
        (x) => height(VILCABAMBA1572_HEIGHTFIELD, x, z) < WATER_LEVEL,
      ).length;
    expect(wet(148)).toBeGreaterThanOrEqual(wet(138) * 0.8);
    // `Game` lets units wade a ford down to 0.75 m under the water.
    for (let x = 272; x <= 303; x++) {
      expect(height(VILCABAMBA1572_HEIGHTFIELD, x, 148), `ford at ${x}`).toBeGreaterThan(WATER_LEVEL - 0.75);
    }
  });

  it('draws the road of Vilcabamba without a gap from the edge of the map to Machu Pucará', () => {
    const roads = MISSIONS.find((m) => m.id === 'm_vilcabamba')!.layout!.roads!.map(
      (r) => [r.from, r.to] as { dx: number; dz: number }[],
    );
    const key = (p: { dx: number; dz: number }): string => `${p.dx},${p.dz}`;
    const reached = new Set(['0,48']);
    for (let pass = 0; pass < roads.length; pass++) {
      for (const [from, to] of roads) if (reached.has(key(from!))) reached.add(key(to!));
    }
    const { machuPucara, marcanay } = VILCABAMBA_1572_PLACES;
    expect(reached).toContain(`${machuPucara.x},${machuPucara.z}`);
    expect(reached).toContain(`${marcanay.x},${marcanay.z}`);
    expect(VILCABAMBA_1572_ROAD.at(-1)).toEqual([machuPucara.x, machuPucara.z]);
  });

  it('sets the hill behind the walls of Sacsayhuamán: level with the summit behind, never through the terraces', () => {
    for (const wall of CUSCO_1536_LAYOUT.filter((p) => p.asset === 'sacsay_wall')) {
      expect(height(CUSCO1536_HEIGHTFIELD, wall.x, wall.z + 3)).toBeGreaterThan(19.5);
      expect(height(CUSCO1536_HEIGHTFIELD, wall.x, wall.z - 3)).toBeLessThan(14);
    }
  });
});
