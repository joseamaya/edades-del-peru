import { CAMPAIGN_PACE } from '../src/core/GameLoop';
import { campaignSpeed } from '../src/game/campaignSpeed';
import { describe, expect, it } from 'vitest';
import { Game, setAutoStart } from '../src/core/Game';
import { DEFAULT_SETTINGS } from '../src/core/Config';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { getUnitStats } from '../src/model/defs/units';
import { Era, UnitKind } from '../src/core/types';

function headlessFor(missionId: string, seedOverride = false): Game {
  setAutoStart(false);
  return new Game(
    {
      ...DEFAULT_SETTINGS,
      missionId,
      showHints: false,
      soundEnabled: false,
      musicEnabled: false,
      fogOfWar: false,
      cinematic: false,
    },
    null,
    null,
    false,
    true,
    seedOverride,
  );
}

describe('campaign map seed', () => {
  it('keeps the authored seed unless the debug harness overrides it', () => {
    const caral = MISSIONS.find((m) => m.id === 'm1_caral')!;
    const authored = headlessFor('m1_caral');
    expect(authored.settings.mapSeed).toBe(caral.map.seed);
    const swept = new Game(
      {
        ...DEFAULT_SETTINGS,
        missionId: 'm1_caral',
        mapSeed: 12345,
        showHints: false,
        soundEnabled: false,
        musicEnabled: false,
        fogOfWar: false,
        cinematic: false,
      },
      null,
      null,
      false,
      true,
      true,
      true,
    );
    expect(swept.settings.mapSeed).toBe(12345);
  });
});

describe('campaign unit speed scale', () => {
  it('gives people on foot a brisk walk in every mission and keeps the mounts and the llamas at its pace', () => {
    for (const m of MISSIONS) {
      const scale = m.unitSpeedScale ?? 1;
      const real = (kind: UnitKind) =>
        campaignSpeed(kind, getUnitStats(kind, m.startingEra).speed, scale) * CAMPAIGN_PACE;
      const base = (kind: UnitKind) => getUnitStats(kind, m.startingEra).speed * scale * CAMPAIGN_PACE;
      for (const kind of [UnitKind.WORKER, UnitKind.SOLDIER, UnitKind.MUSKETEER, UnitKind.PRIEST]) {
        expect(real(kind), `${m.id} ${kind}`).toBeCloseTo(base(kind) * 1.15, 6);
      }
      expect(real(UnitKind.WORKER), m.id).toBeGreaterThan(3);
      expect(real(UnitKind.WORKER), m.id).toBeLessThan(4);
      expect(real(UnitKind.SCOUT), m.id).toBeLessThanOrEqual(6);
      expect(real(UnitKind.HUSSAR), m.id).toBeCloseTo(base(UnitKind.HUSSAR), 6);
      expect(real(UnitKind.CARAVAN), m.id).toBeCloseTo(base(UnitKind.CARAVAN), 6);
    }
  });

  it('spawns Caral’s people at that speed and slows a load', () => {
    const game = headlessFor('m1_caral');
    try {
      const worker = game.spawnScriptedUnit(UnitKind.WORKER, 0, 20, 20);
      expect(worker.stats.speed).toBeCloseTo(2.4 * 0.9 * 1.15, 6);
      expect(worker.walksBriskly).toBe(true);
      expect(worker.stats.speed * worker.loadedPace).toBeCloseTo(2.4 * 0.9, 6);
      expect(game.spawnScriptedUnit(UnitKind.SCOUT, 0, 20, 20).stats.speed).toBeCloseTo(4, 6);
    } finally {
      game.destroy();
      setAutoStart(true);
    }
  });

  it('leaves a skirmish without a scale at the base speed', () => {
    setAutoStart(false);
    const game = new Game(
      {
        ...DEFAULT_SETTINGS,
        mapSeed: 777,
        showHints: false,
        soundEnabled: false,
        musicEnabled: false,
        fogOfWar: false,
        cinematic: false,
      },
      null,
      null,
      false,
      true,
    );
    try {
      expect(game.unitSpeedScale).toBe(1);
      const base = getUnitStats(UnitKind.WORKER, Era.REGIONAL_STATES).speed;
      const worker = game.spawnScriptedUnit(UnitKind.WORKER, 0, 20, 20);
      expect(worker.stats.speed).toBeCloseTo(base, 6);
    } finally {
      game.destroy();
      setAutoStart(true);
    }
  });
});
