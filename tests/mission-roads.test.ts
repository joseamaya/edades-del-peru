import { describe, expect, it } from 'vitest';
import { ROAD_REACH, ROAD_SPEED_FACTOR, roadSpeedFactor } from '../src/game/missionRoads';

describe('mission road speed', () => {
  const roads = [{ from: { x: 0, z: 0 }, to: { x: 100, z: 0 } }];

  it('boosts a caravan on the road and leaves it alone off the road', () => {
    expect(roadSpeedFactor(roads, 50, 0)).toBe(ROAD_SPEED_FACTOR);
    expect(roadSpeedFactor(roads, 50, ROAD_REACH - 0.1)).toBe(ROAD_SPEED_FACTOR);
    expect(roadSpeedFactor(roads, 50, ROAD_REACH + 0.1)).toBe(1);
    // Past the end of the segment, the nearest point is its endpoint.
    expect(roadSpeedFactor(roads, 120, 0)).toBe(1);
    expect(roadSpeedFactor([], 0, 0)).toBe(1);
  });
});
