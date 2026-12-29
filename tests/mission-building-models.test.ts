import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { m3MocheRecuay } from '../src/campaign/defs/missions/m3_moche_recuay';
import { m9GuerraPacifico } from '../src/campaign/defs/missions/m9_guerra_pacifico';
import { BuildingKind, Era } from '../src/core/types';
import { getBuildingGhostModel, getBuildingModel } from '../src/model/defs/buildings';
import { headlessMission } from './headless';

describe('mission-scoped building models', () => {
  it('draws Arica’s fort as an earthwork redoubt', () => {
    expect(getBuildingModel(BuildingKind.FORTRESS, Era.REPUBLIC, m9GuerraPacifico.buildingModels)).toEqual({
      type: 'redoubt_1881',
      scale: 1.06,
    });
  });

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
    expect(getBuildingModel(BuildingKind.BARRACKS, Era.REPUBLIC, m9GuerraPacifico.buildingModels)).toEqual(
      getBuildingModel(BuildingKind.BARRACKS, Era.REPUBLIC),
    );
  });

  it('shows the override in the placement ghost and the era model elsewhere', () => {
    expect(getBuildingGhostModel(BuildingKind.FORTRESS, m9GuerraPacifico.buildingModels)).toEqual({
      type: 'redoubt_1881',
      scale: 1.06,
    });
    expect(getBuildingGhostModel(BuildingKind.FORTRESS)).toEqual({ type: 'fortress_imperial', scale: 1 });
  });

  it('wires the override into the match build context', () => {
    const game = headlessMission('m9_guerra_pacifico');
    try {
      expect(game.makeBuildContext(0).buildingModels?.[BuildingKind.FORTRESS]).toEqual({
        type: 'redoubt_1881',
        scale: 1.06,
      });
    } finally {
      game.destroy();
    }
  });
});
