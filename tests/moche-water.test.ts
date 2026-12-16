import { describe, expect, it } from 'vitest';
import { Building } from '../src/entities/Building';
import { BuildingKind } from '../src/core/types';
import { setAutoStart } from '../src/core/Game';
import { headlessMission } from './headless';

/** Add a finished farm at a world point without going through placement. */
function addFarm(game: ReturnType<typeof headlessMission>, x: number, z: number): void {
  const farm = new Building(BuildingKind.FARM, 0, game.players[0].era);
  farm.pos.set(x, 0, z);
  game.buildings.set(farm.id, farm);
}

describe('Moche irrigation network', () => {
  it('waters fields from an open branch and lets a closed one go dry', () => {
    const game = headlessMission('m3_moche_recuay');
    try {
      expect(game.missionLayout?.canal?.branches?.length).toBe(2);
      expect(game.canalBranches).toHaveLength(2);
      const trace = game.canalBranches[0].path;
      const point = trace[trace.length - 1];
      game.canalOpen = true;
      game.canalBranches[0].open = true;
      expect(game.runtime.authoredCanalAt(point.x, point.z)).toBeGreaterThan(0.9);
      game.canalBranches[0].open = false;
      expect(game.runtime.authoredCanalAt(point.x, point.z)).toBe(0);
      // The main canal alone does not reach the branch's far end.
      game.canalBranches[0].open = true;
      game.canalOpen = false;
      expect(game.runtime.authoredCanalAt(point.x, point.z)).toBe(0);
    } finally {
      game.destroy();
      setAutoStart(true);
    }
  });

  it('shares a finite flow: more connected fields than capacity lower every plot', () => {
    const game = headlessMission('m3_moche_recuay');
    try {
      const capacity = game.missionLayout?.canal?.capacity ?? 0;
      expect(capacity).toBeGreaterThan(0);
      game.canalOpen = true;
      game.canalBranches[0].open = true;
      const point = game.canalBranches[0].path[1];
      for (let i = 0; i < capacity; i++) addFarm(game, point.x + i * 0.2, point.z);
      game.runtime.invalidateCanalDemand();
      expect(game.runtime.canalDemand()).toBe(capacity);
      expect(game.runtime.canalShare()).toBe(1);
      // The share reaches the farm's own yield, not just the network bookkeeping.
      const watered = game.farmYieldAt(point.x, point.z);
      for (let i = 0; i < capacity; i++) addFarm(game, point.x + i * 0.2, point.z + 0.4);
      game.runtime.invalidateCanalDemand();
      expect(game.runtime.canalDemand()).toBe(capacity * 2);
      expect(game.runtime.canalShare()).toBeCloseTo(0.5, 5);
      expect(game.farmYieldAt(point.x, point.z)).toBeLessThan(watered);
      // A field far from every trace does not drink from the network.
      addFarm(game, 10, 10);
      game.runtime.invalidateCanalDemand();
      expect(game.runtime.canalDemand()).toBe(capacity * 2);
    } finally {
      game.destroy();
      setAutoStart(true);
    }
  });
});
