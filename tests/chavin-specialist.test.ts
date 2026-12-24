import { afterEach, describe, expect, it } from 'vitest';
import type { Game } from '../src/core/Game';
import { BuildingKind, UnitKind } from '../src/core/types';
import { headlessMission } from './headless';

let game: Game | null = null;
afterEach(() => {
  game?.destroy();
  game = null;
});

const seatOf = (g: Game) =>
  [...g.buildings.values()].find((b) => b.owner === 0 && b.kind === BuildingKind.CENTER && !b.dead)!;

describe("Chavín's ritual specialist", () => {
  it('is trained at the communal seat once the Portada stands', () => {
    game = headlessMission('m2_chavin');
    const mission = game.mission!;
    const seat = seatOf(game);
    Object.assign(game.players[0].resources, { food: 500, wood: 500 });
    expect(game.trainUnit(seat.id, UnitKind.PRIEST), 'closed before the Portada').toBe(false);
    const before = mission.unlockedBuildingsKey();
    mission['complete']('a3_portada');
    mission.update(0.1, 0);
    expect(mission.getObjectiveState('a3_lanzon')).toBe('activo');
    expect(mission.unlockedBuildingsKey(), 'the panel redraws').not.toBe(before);
    expect(game.trainUnit(seat.id, UnitKind.PRIEST)).toBe(true);
    expect(game.players[0].resources).toMatchObject({ food: 420, wood: 470 });
    for (let t = 0; t < 40; t += 0.25) game.update(0.25, t);
    const specialist = [...game.units.values()].find((u) => u.owner === 0 && u.kind === UnitKind.PRIEST);
    expect(specialist).toBeDefined();
    expect(Math.hypot(specialist!.pos.x - seat.pos.x, specialist!.pos.z - seat.pos.z)).toBeLessThan(20);
  });

  it('leaves the seat of the other missions as it was', () => {
    game = headlessMission('m1_caral');
    Object.assign(game.players[0].resources, { food: 500, wood: 500 });
    expect(game.trainUnit(seatOf(game).id, UnitKind.PRIEST), 'Caral trains hers at the altar').toBe(false);
  });
});
