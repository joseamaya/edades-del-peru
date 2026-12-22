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
  it('sets every Caral unit to 0.9 so the 320 m transect takes about 2:28 to cross', () => {
    const caral = MISSIONS.find((m) => m.id === 'm1_caral')!;
    const game = headlessFor('m1_caral');
    try {
      expect(game.unitSpeedScale).toBe(0.9);
      for (const kind of [UnitKind.WORKER, UnitKind.SCOUT]) {
        const unit = game.spawnScriptedUnit(kind, 0, 20, 20);
        const base = getUnitStats(kind, Era.FORMATIVE).speed;
        expect(unit.stats.speed).toBeCloseTo(base * 0.9, 6);
      }
      const worker = [...game.units.values()].find((u) => u.kind === UnitKind.WORKER)!;
      const crossing = caral.map.size / worker.stats.speed;
      expect(crossing).toBeGreaterThan(135);
      expect(crossing).toBeLessThan(150);
    } finally {
      game.destroy();
      setAutoStart(true);
    }
  });

  it('quickens Moche’s people on foot, slows a load and reins the scout in', () => {
    const game = headlessFor('m3_moche_recuay');
    try {
      const real = (kind: UnitKind) => game.spawnScriptedUnit(kind, 0, 60, 230).stats.speed * game.loop.pace;
      expect(real(UnitKind.WORKER)).toBeCloseTo(3.73, 1);
      expect(real(UnitKind.MOCHE_WARRIOR)).toBeCloseTo(3.88, 1);
      expect(real(UnitKind.SCOUT)).toBeCloseTo(6, 1);
      const worker = game.spawnScriptedUnit(UnitKind.WORKER, 0, 60, 230);
      expect(worker.walksBriskly).toBe(true);
      expect(worker.stats.speed * worker.loadedPace).toBeCloseTo(2.4 * 0.9, 6);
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
