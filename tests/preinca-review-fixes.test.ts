import { describe, expect, it } from 'vitest';
import { buildCanalGeometry } from '../src/rendering/canal';
import { clayBank, oreOutcrop } from '../src/rendering/groundDeposits';
import { ResourceNode } from '../src/entities/ResourceNode';
import { RNG } from '../src/util/rng';
import { getMission } from '../src/campaign/defs/campaign';
import { headlessMission } from './headless';
import { WARI_CITY_LAYOUT, wariTerraceBeds } from '../src/model/defs/wariChancaCity';
import { quarryObstacleRadius } from '../src/model/defs/profiles';

describe('ground deposits', () => {
  it.each([
    ['clay bank', clayBank],
    ['ore outcrop', oreOutcrop],
  ])('draws a %s that stays low, sinks its rim and keeps to its ground', (_name, build) => {
    for (let seed = 1; seed <= 8; seed++) {
      const geometry = build(new RNG(seed));
      geometry.computeBoundingBox();
      const { min, max } = geometry.boundingBox!;
      expect(Object.values(min).concat(Object.values(max)).every(Number.isFinite)).toBe(true);
      expect(min.y).toBeLessThan(-0.2);
      expect(max.y).toBeGreaterThan(0.4);
      expect(max.y).toBeLessThan(2);
      expect(Math.max(-min.x, max.x, -min.z, max.z)).toBeLessThan(quarryObstacleRadius() + 0.7);
      expect(geometry.getAttribute('color').count).toBe(geometry.getAttribute('position').count);
      geometry.dispose();
    }
  });

  it('faces its ground upwards', () => {
    const geometry = clayBank(new RNG(3));
    const normal = geometry.getAttribute('normal');
    let up = 0;
    for (let i = 0; i < normal.count; i++) if (normal.getY(i) > 0) up++;
    expect(up / normal.count).toBeGreaterThan(0.9);
  });
});

describe('the roof of a covered drain', () => {
  const path = [
    { x: 0, z: 0 },
    { x: 30, z: 0 },
  ];
  const covered = (x: number) => x > 10 && x < 20;
  const roofTop = (natural: boolean) => {
    const { banks } = buildCanalGeometry(path, 2, () => 0, -Infinity, covered, [], 'stone', natural)!;
    const position = banks.getAttribute('position');
    const tops = new Set<string>();
    // Only drawn vertices: the open berms leave theirs unused where the drain is covered.
    for (const i of banks.index!.array)
      if (position.getX(i) > 11 && position.getX(i) < 19) tops.add(position.getY(i).toFixed(3));
    return { levels: tops.size, max: Math.max(...[...tops].map(Number)) };
  };

  it('is laid in uneven slabs under the natural look, still below the paving over it', () => {
    expect(roofTop(true).levels).toBeGreaterThan(roofTop(false).levels + 4);
    expect(roofTop(true).max).toBeLessThan(0.07);
  });
});

describe('Wari', () => {
  const wari = getMission('m4_wari')!;

  it('has no mines: prestige goods are not dug up', () => {
    const game = headlessMission('m4_wari');
    const nodes = [...game.resourceNodes.values()];
    expect(nodes.filter((n) => n.kind === 'mine')).toHaveLength(0);
    expect(nodes.filter((n) => n.kind === 'well').length).toBeGreaterThan(15);
    expect(wari.buildingDropTypes!.market).not.toContain('silver');
  });

  it('drops the mines an older save still carries, with their obstacles', () => {
    const game = headlessMission('m4_wari');
    const mine = new ResourceNode('mine', 60, 180, 300);
    game.resourceNodes.set(mine.id, mine);
    game.registerResourceObstacle(mine.id, 60, 180, 'mine');
    expect(game['obstacleHandles'].has(mine.id)).toBe(true);
    game.dropLeftOutNodes();
    expect(game.resourceNodes.has(mine.id)).toBe(false);
    expect(game['obstacleHandles'].has(mine.id)).toBe(false);
  });

  it('keeps a bed for every planted terrace', () => {
    const terraces = WARI_CITY_LAYOUT.filter((p) => p.asset === 'terrace');
    expect(wariTerraceBeds()).toHaveLength(terraces.length);
    for (const [i, bed] of wariTerraceBeds().entries()) {
      expect(bed.x).toBeCloseTo(terraces[i]!.x, 5);
      const inside = [...headlessMission('m4_wari').resourceNodes.values()].filter(
        (n) => Math.abs(n.pos.x - bed.x) < bed.w / 2 && Math.abs(n.pos.z - bed.z) < bed.d / 2,
      );
      expect(inside).toHaveLength(0);
    }
  });
});
