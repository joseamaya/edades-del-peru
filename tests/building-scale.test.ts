import { describe, expect, it } from 'vitest';
import { BuildingKind } from '../src/core/types';
import { Building } from '../src/entities/Building';
import { headlessMission } from './headless';

/** Chavín raises its buildings larger than their kind (`MissionDef.buildingScale`). */
describe('mission building scale', () => {
  it('leaves a lane between the enlarged seat, its dwellings and the groves', () => {
    const game = headlessMission('m2_chavin');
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
      expect(Math.hypot(n.pos.x - seat.pos.x, n.pos.z - seat.pos.z)).toBeGreaterThan(18);
    }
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

  it('leaves the other missions at their own size', () => {
    const game = headlessMission('m3_moche_recuay');
    expect([...game.buildings.values()].every((b) => b.scale === 1)).toBe(true);
    game.destroy();
  });
});
