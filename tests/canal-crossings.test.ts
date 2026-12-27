import { describe, expect, it } from 'vitest';
import { Pathfinder } from '../src/game/Pathfinding';
import { wadesCanal } from '../src/model/defs/canal';
import { distanceToPath } from '../src/util/math';
import { buildCanalGeometry } from '../src/rendering/canal';
import { headlessMission } from './headless';

type Point = { x: number; z: number };

/** Metres of a walk that go through the water. */
function waded(from: Point, way: Point[], wet: (x: number, z: number) => boolean): number {
  let metres = 0;
  let at = from;
  for (const to of way) {
    const gap = Math.hypot(to.x - at.x, to.z - at.z);
    for (let d = 0; d < gap; d += 0.1)
      if (wet(at.x + ((to.x - at.x) * d) / gap, at.z + ((to.z - at.z) * d) / gap)) metres += 0.1;
    at = to;
  }
  return metres;
}

describe('the crossings of a canal', () => {
  const path = [
    { x: 0, z: 30 },
    { x: 60, z: 30 },
  ];
  const crossing = { x: 40, z: 30 };

  it('draw people round to them, and leave the water walkable for who is far from any', () => {
    const wet = (x: number, z: number) => wadesCanal(path, 1.8, [crossing], x, z);
    const near = new Pathfinder(60, 1);
    const straight = near.pathfind(30, 20, 30, 40);
    expect(waded({ x: 30, z: 20 }, straight, wet)).toBeGreaterThan(1);
    near.setWaded(wet);
    const round = near.pathfind(30, 20, 30, 40);
    expect(waded({ x: 30, z: 20 }, round, wet)).toBeLessThan(0.3);
    expect(round.some((p) => Math.abs(p.x - crossing.x) < 3)).toBe(true);
    expect(near.pathfind(1, 20, 1, 40).length).toBeGreaterThan(0);
    expect(near.isWalkable(20, 30)).toBe(true);
  });

  it('roof the channel only under their slabs', () => {
    const open = buildCanalGeometry(path, 1.8, () => 0)!;
    const crossed = buildCanalGeometry(path, 1.8, () => 0, -Infinity, undefined, [crossing])!;
    const faces = (g: typeof open) => g.water.getIndex()!.count;
    expect(faces(crossed)).toBeLessThan(faces(open));
    expect(faces(crossed)).toBeGreaterThan(faces(open) * 0.9);
  });

  it('join Conchopata and its fields', () => {
    const game: any = headlessMission('m4_wari');
    const trace: Point[] = game.canalPath;
    expect(game.canalCrossings).toHaveLength(2);
    for (const c of game.canalCrossings) expect(distanceToPath(c.x, c.z, trace)).toBeLessThan(0.01);
    const wet = (x: number, z: number) => wadesCanal(trace, 1.8, game.canalCrossings, x, z);
    const from = { x: 76.8, z: 232 };
    for (const to of [
      { x: 66, z: 240 },
      { x: 83, z: 252 },
      { x: 72, z: 246 },
    ]) {
      const way = game.pathfinder.pathfind(from.x, from.z, to.x, to.z, 0);
      expect(way.length).toBeGreaterThan(0);
      expect(waded(from, way, wet), `${to.x},${to.z}`).toBeLessThan(0.3);
    }
    game.dispose?.();
  });
});
