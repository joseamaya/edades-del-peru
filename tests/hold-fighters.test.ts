import { afterAll, expect, it } from 'vitest';
import { setAutoStart } from '../src/core/Game';
import { UnitKind } from '../src/core/types';
import { headlessMission } from './headless';

afterAll(() => setAutoStart(true));

it('lets the slingers left of the host receive the ayllus, but not the workers', () => {
  const game = headlessMission('m6b_guerra_civil');
  try {
    const mission = game.mission!;
    const hold = mission.def.objectives.find((o) => o.id === 'a4_ayllus')!;
    const counts = (kind: UnitKind) =>
      (mission as unknown as { holdsFor(u: unknown, o: unknown): boolean }).holdsFor(
        game.spawnScriptedUnit(kind, 0, 160, 160),
        hold,
      );
    expect(counts(UnitKind.INCA_SLINGER)).toBe(true);
    expect(counts(UnitKind.SOLDIER)).toBe(true);
    expect(counts(UnitKind.WORKER)).toBe(false);
    expect(counts(UnitKind.SCOUT)).toBe(false);
  } finally {
    game.destroy();
  }
});
