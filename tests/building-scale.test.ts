import { describe, expect, it } from 'vitest';
import { BuildingKind } from '../src/core/types';
import { Building } from '../src/entities/Building';
import { headlessMission } from './headless';

/** The pre-Inca cities raise their buildings larger than their kind (`MissionDef.buildingScale`). */
describe('mission building scale', () => {
  it.each(['m1_caral', 'm2_chavin', 'm3_moche_recuay', 'm4_wari'])('%s leaves a lane round the seat', (id) => {
    const game = headlessMission(id);
    const own = [...game.buildings.values()].filter((b) => b.owner === 0);
    const seat = own.find((b) => b.kind === BuildingKind.CENTER)!;
    expect(seat.scale).toBe(1.5);
    const box = (b: Building) => game['obstacleHandles'].get(b.id) as { x: number; z: number; w: number; d: number };
    for (const a of own) {
      for (const b of own) {
        if (a.id >= b.id) continue;
        const [p, q] = [box(a), box(b)];
        const gap = Math.max(Math.abs(p.x - q.x) - (p.w + q.w) / 2, Math.abs(p.z - q.z) - (p.d + q.d) / 2);
        expect(gap, `${a.kind} ${a.id} – ${b.kind} ${b.id}`).toBeGreaterThan(0.5);
      }
    }
    for (const n of game.resourceNodes.values()) {
      if (n.kind !== 'tree') continue;
      // Caral's valley grove stands behind the village, north of the seat.
      const out = Math.hypot(n.pos.x - seat.pos.x, n.pos.z - seat.pos.z);
      if (n.pos.z > seat.pos.z - 10) expect(out).toBeGreaterThan(18);
      if (out < 45) expect(game.nearSiteWall(n.pos.x, n.pos.z, 0), 'a tree inside the walls').toBe(false);
    }
    for (const b of own) expect(game.nearSiteWall(b.pos.x, b.pos.z, 2.5), `${b.kind} on a site wall`).toBe(false);
    game.destroy();
  });

  it('keeps a building at the scale it was saved with', () => {
    const game = headlessMission('m2_chavin');
    const seat = [...game.buildings.values()].find((b) => b.owner === 0 && b.kind === BuildingKind.CENTER)!;
    const saved = seat.toSave();
    expect(saved.scale).toBe(1.5);
    expect(new Building(saved.kind, saved.owner, saved.era, saved.scale).radius).toBe(seat.radius);
    delete saved.scale; // a match begun before the mission enlarged it
    expect(new Building(saved.kind, saved.owner, saved.era, saved.scale).radius).toBe(seat.radius / 1.5);
    game.destroy();
  });

  it('fits the enlarged Moche workshops on their reserved plots', () => {
    const game = headlessMission('m3_moche_recuay');
    for (const plot of game.missionLayout!.site!.reservedPlots!) {
      const { size } = game.playerBuildingStats(plot.allows!);
      expect(size).toBeLessThan(plot.w / 2);
      expect(game.canPlace(plot.x, plot.z, size, plot.allows), plot.label).toBe(true);
    }
    game.destroy();
  });

  it('leaves the other missions at their own size', () => {
    const cusco = headlessMission('m5_yahuar_pampa');
    expect([...cusco.buildings.values()].every((b) => b.scale === 1)).toBe(true);
    cusco.destroy();
    // Only the player's: the Recuay camp of the Moche map keeps its size.
    const moche = headlessMission('m3_moche_recuay');
    expect([...moche.buildings.values()].filter((b) => b.owner !== 0).every((b) => b.scale === 1)).toBe(true);
    moche.destroy();
  });
});
