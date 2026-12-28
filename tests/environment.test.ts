import { describe, expect, it } from 'vitest';
import {
  ENVIRONMENT_EVENTS,
  NIGHT_SKY,
  nightSkyHour,
  rainLevel,
  WATER_LEVEL_OFFSET,
  waterLevelOffset,
} from '../src/core/environment';

describe('environment events', () => {
  it('moves the water plane for the winter flood and lets the drought override it', () => {
    expect(waterLevelOffset({})).toBe(0);
    expect(waterLevelOffset({ wet_season: 1 })).toBeCloseTo(WATER_LEVEL_OFFSET.wetSeason, 6);
    expect(waterLevelOffset({ drought: 1 })).toBeCloseTo(WATER_LEVEL_OFFSET.drought, 6);
    expect(waterLevelOffset({ wet_season: 1, drought: 1 })).toBeCloseTo(WATER_LEVEL_OFFSET.drought, 6);
    // Halfway through the drought the flood still holds back part of the drop.
    expect(waterLevelOffset({ wet_season: 1, drought: 0.5 })).toBeCloseTo(-0.15, 6);
  });

  it('swells the river while an El Niño rain lasts and gives it back when it clears', () => {
    expect(rainLevel({})).toBe(0);
    expect(rainLevel({ el_nino: 1 })).toBe(1);
    expect(rainLevel({ el_nino: 1, clearing: 0.5 })).toBeCloseTo(0.5, 6);
    expect(waterLevelOffset({ el_nino: 1 })).toBeCloseTo(WATER_LEVEL_OFFSET.rain, 6);
    expect(waterLevelOffset({ el_nino: 1, clearing: 1 })).toBe(0);
  });

  it('gives every event a duration', () => {
    for (const def of Object.values(ENVIRONMENT_EVENTS)) expect(def.duration).toBeGreaterThan(0);
  });

  it('runs the sky from the mission hour to a playable night and on to dawn', () => {
    expect(nightSkyHour(0.62, {})).toBe(0.62);
    expect(nightSkyHour(0.62, { nightfall: 1 })).toBeCloseTo(NIGHT_SKY.night, 6);
    expect(nightSkyHour(0.62, { nightfall: 1, dawn: 1 })).toBeCloseTo(NIGHT_SKY.dawn, 6);
    // The morning goes on to the mission's own hour; without a night there is nothing to come back from.
    expect(nightSkyHour(0.62, { nightfall: 1, dawn: 1, daylight: 1 })).toBeCloseTo(0.62, 6);
    expect(nightSkyHour(0.62, { daylight: 0.5 })).toBeCloseTo(0.62, 6);
    // Halfway down the evening the sky is between the two, and dawn never overshoots into full day.
    const dusk = nightSkyHour(0.62, { nightfall: 0.5 });
    expect(dusk).toBeLessThan(0.62);
    expect(dusk).toBeGreaterThan(NIGHT_SKY.night);
    expect(NIGHT_SKY.dawn).toBeLessThan(0.5);
    // Below 0.25 the ground goes black and the units cannot be read.
    expect(NIGHT_SKY.night).toBeGreaterThan(0.25);
  });
});
