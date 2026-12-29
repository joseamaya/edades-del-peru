import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { m3MocheRecuay } from '../src/campaign/defs/missions/m3_moche_recuay';
import { BuildingKind, Era } from '../src/core/types';
import { getBuildingGhostModel, getBuildingModel } from '../src/model/defs/buildings';
import { headlessMission } from './headless';

describe('mission-scoped building models', () => {
  it('gives Moche’s exchange plaza its own market court, ghost included', () => {
    const spec = { type: 'market_moche', scale: 1 };
    expect(getBuildingModel(BuildingKind.MARKET, Era.REGIONAL_STATES, m3MocheRecuay.buildingModels)).toEqual(spec);
    expect(getBuildingGhostModel(BuildingKind.MARKET, m3MocheRecuay.buildingModels)).toEqual(spec);
    // Another mission keeps the shared Andean market.
    expect(getBuildingModel(BuildingKind.MARKET, Era.REGIONAL_STATES)).toEqual({
      type: 'market_imperial',
      scale: 1,
    });
  });

  it('keeps the stone fortress in every match without an override', () => {
    const stone = { type: 'fortress_imperial', scale: 1.06 };
    expect(getBuildingModel(BuildingKind.FORTRESS, Era.REPUBLIC)).toEqual(stone);
    expect(getBuildingModel(BuildingKind.FORTRESS, Era.REPUBLIC, undefined)).toEqual(stone);
    expect(getBuildingModel(BuildingKind.FORTRESS, Era.REPUBLIC, {})).toEqual(stone);
  });

  it('scopes the override to the mission and the building kind', () => {
    const tarapaca = MISSIONS.find((mission) => mission.id === 'm_tarapaca');
    expect(tarapaca).toBeDefined();
    expect(getBuildingModel(BuildingKind.FORTRESS, Era.REPUBLIC, tarapaca?.buildingModels)).toEqual(
      getBuildingModel(BuildingKind.FORTRESS, Era.REPUBLIC),
    );
    expect(getBuildingModel(BuildingKind.BARRACKS, Era.REPUBLIC, m3MocheRecuay.buildingModels)).toEqual(
      getBuildingModel(BuildingKind.BARRACKS, Era.REPUBLIC),
    );
  });

  it('wires the override into the match build context', () => {
    const game = headlessMission('m3_moche_recuay');
    try {
      expect(game.makeBuildContext(0).buildingModels?.[BuildingKind.MARKET]).toEqual({
        type: 'market_moche',
        scale: 1,
      });
    } finally {
      game.destroy();
    }
  });
});
