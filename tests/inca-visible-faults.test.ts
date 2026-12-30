import { afterEach, describe, expect, it } from 'vitest';
import { setAutoStart, type Game } from '../src/core/Game';
import { TAMBOTOCO_BRIDGES } from '../src/model/defs/tambotocoLayout';
import { canalEdgeHalfWidth } from '../src/model/defs/canal';
import { distanceToPath } from '../src/util/math';
import { headlessMission } from './headless';

let game: Game | null = null;
afterEach(() => {
  game?.destroy();
  game = null;
  setAutoStart(true);
});

describe('visible faults of the Inca missions', () => {
  it('lays the slab bridge of Tambotoco across the acequia, both ends on the banks', () => {
    const g = (game = headlessMission('m_tambotoco'));
    const path = g.canalPath!;
    const half = canalEdgeHalfWidth(1.6);
    for (const { x, z, yaw, d } of TAMBOTOCO_BRIDGES) {
      expect(distanceToPath(x, z, path)).toBeLessThan(0.6);
      for (const end of [-d / 2, d / 2]) {
        const [ex, ez] = [x + Math.sin(yaw) * end, z + Math.cos(yaw) * end];
        expect(distanceToPath(ex, ez, path)).toBeGreaterThan(half);
      }
    }
  });

  it('grows the Andean trees in La Guerra Civil, none over the army at the opening', () => {
    const g = (game = headlessMission('m6b_guerra_civil'));
    const { vegetationKit, vegetation } = g.mapProfile;
    expect(vegetationKit).toBe('andes');
    const grown = Object.entries(vegetation.variants).filter(([, share]) => share! > 0);
    expect(grown.map(([name]) => name).sort()).toEqual(['molle', 'sauce']);
    const men = [...g.units.values()].filter((u) => u.owner === 0);
    const trees = [...g.resourceNodes.values()].filter((n) => n.kind === 'tree');
    expect(trees.length).toBeGreaterThan(50);
    for (const { pos } of men)
      for (const tree of trees) expect(Math.hypot(tree.pos.x - pos.x, tree.pos.z - pos.z)).toBeGreaterThan(3.5);
  });
});
