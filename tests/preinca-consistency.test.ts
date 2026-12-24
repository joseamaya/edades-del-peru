import { afterEach, describe, expect, it } from 'vitest';
import type { Game } from '../src/core/Game';
import { distance2D } from '../src/util/math';
import { headlessMission } from './headless';

const CITIES = ['m1_caral', 'm2_chavin', 'm3_moche_recuay', 'm4_wari'];

let game: Game | null = null;
afterEach(() => {
  game?.destroy();
  game = null;
});

/** What the pre-Inca missions ask for agrees with what the map and the act allow. */
describe('pre-Inca goals agree with the map', () => {
  it.each(CITIES)('%s asks for no building it already has', (id) => {
    game = headlessMission(id);
    for (const o of game.mission!.def.objectives) {
      if (o.kind !== 'build' || o.newOnly) continue;
      const at = o.pos && !o.countAnywhere ? game.resolveMissionPoint(o.pos) : null;
      const standing = [...game.buildings.values()].filter(
        (b) =>
          b.owner === 0 &&
          b.kind === o.buildingKind &&
          (!at || distance2D(b.pos.x, b.pos.z, at.x, at.z) <= (o.radius ?? 12)),
      );
      expect(standing.length, o.id).toBeLessThan(o.count ?? 1);
    }
  });

  it('Wari rings the stone beside the road, not an outcrop across the map', () => {
    game = headlessMission('m4_wari');
    const goal = game.mission!.def.objectives.find((o) => o.id === 'a2_acopio')!;
    const ring = game.resolveMissionPoint(goal.pos!);
    const stone = [...game.resourceNodes.values()].filter(
      (n) => n.resource === 'stone' && distance2D(n.pos.x, n.pos.z, ring.x, ring.z) <= goal.radius!,
    );
    expect(stone.reduce((sum, n) => sum + n.amount, 0)).toBeGreaterThan(goal.stockpile!.stone!);
    const home = game.playerCenter(0);
    expect(distance2D(ring.x, ring.z, home.x, home.z)).toBeLessThan(80);
  });

  it('Wari opens the tour of the capital once its sectors stand', () => {
    game = headlessMission('m4_wari');
    const mission = game.mission!;
    mission['objState'].set('a2_viviendas', 'completed');
    mission.update(0.1, 0);
    expect(mission.getObjectiveState('a2_recorrido')).toBe('pendiente');
    mission['complete']('a2_sector');
    mission['complete']('a2_cheqo');
    mission.update(0.1, 0);
    expect(mission.getObjectiveState('a2_recorrido')).toBe('activo');
  });

  it('Moche knows the river is in flood until the rain clears', () => {
    game = headlessMission('m3_moche_recuay');
    const city = game.mission!.city!;
    expect(city.flooded()).toBe(false);
    game.environment.el_nino = 1;
    expect(city.flooded()).toBe(true);
    game.environment.clearing = 1;
    expect(city.flooded()).toBe(false);
  });
});
