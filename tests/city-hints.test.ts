import { afterEach, describe, expect, it } from 'vitest';
import type { Game } from '../src/core/Game';
import { BuildingKind } from '../src/core/types';
import { headlessMission } from './headless';

const CITIES = ['m1_caral', 'm2_chavin', 'm3_moche_recuay', 'm4_wari'];

let game: Game | null = null;
afterEach(() => {
  game?.destroy();
  game = null;
});

/** The living cities never ask for a building the mission still keeps closed. */
describe('city hints before the workshops open', () => {
  it.each(CITIES)('%s tells the workshop and the household pieces as something for later', (id) => {
    game = headlessMission(id);
    const city = game.mission!.city!;
    expect(city.homes.provider('workshop')).toBe('locked');
    city.applySave({ ...city.toSave(), active: true });
    const house = [...game.buildings.values()].find((b) => b.owner === 0 && b.kind === BuildingKind.HOUSE)!;
    game.players[0].resources.food = 5000;
    city.update(0.1);
    // The second level is the one that asks for a workshop.
    const saved = city.homes.toSave();
    city.homes.applySave(saved.map(([home, , growth, lapse]) => [home, 1, growth, lapse]));
    const checks = city.homes.stateOf(house)!.checks;
    expect(checks.find((c) => c.need === 'workshop')).toMatchObject({ ok: false, later: true });
    expect(checks.find((c) => c.need === 'household')).toMatchObject({ ok: false, later: true });
    expect(city.homes.heldBack()?.need).not.toBe('workshop');
  });

  it.each(CITIES)('%s asks to build one once it opens, and speaks of distance only when one stands', (id) => {
    game = headlessMission(id);
    const mission = game.mission!;
    const city = mission.city!;
    const shop = city.def.workshops.find((w) => w.good === city.def.household.good)!.building;
    mission['objState'].set(mission.def.buildingUnlocks![shop]!, 'activo');
    expect(city.homes.provider('workshop')).toBe('unbuilt');
    expect(city.missingHouseholdShop()).toBe(shop);
    const { x, z } = game.playerCenter(0);
    game.spawnScriptedBuilding(shop, 0, x + 20, z);
    expect(city.homes.provider('workshop')).toBe('standing');
    expect(city.missingHouseholdShop()).toBeNull();
  });

  it('Caral can raise its sacred fire from the start, so a missing one is asked for', () => {
    game = headlessMission('m1_caral');
    expect(game.mission!.city!.homes.provider('fire')).toBe('unbuilt');
  });
});
