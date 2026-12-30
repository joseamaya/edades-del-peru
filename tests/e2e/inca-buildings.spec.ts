import { test, expect } from '@playwright/test';
import { startMission } from './mission-start';

/**
 * The Inca raise Inca buildings: each role has its own model (kancha, qollqas, masma, kallanka, pucará…)
 * in both the Tahuantinsuyo and the post-1532 missions, and none falls back to the generic Andean block
 * with its heraldic banner, the crenellated keep or the hinged door.
 */
const EXPECTED: Record<string, string> = {
  center: 'inca_court',
  house: 'inca_house',
  mill: 'inca_store',
  sawmill: 'inca_wood_store',
  smelter: 'inca_metal_workshop',
  refinery: 'inca_stone_yard',
  barracks: 'inca_kallanka',
  arsenal: 'inca_arms_store',
  institute: 'inca_fine_hall',
  fortress: 'inca_pucara',
  tower: 'inca_tower',
  gate: 'inca_gate',
};

for (const [mission, wall, farm] of [
  // Yahuar Pampa keeps its own dry-stone pirca for the wall.
  ['m5_yahuar_pampa', null, 'anden'],
  ['m_vilcabamba', 'inca_wall', null],
] as const) {
  test(`${mission}: every Inca building role draws its own Inca model`, async ({ page }) => {
    test.setTimeout(120_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`/?mission=${mission}&seed=777&fog=0&low=1&noloop=1&intro=0`);
    await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission !== undefined, null, {
      timeout: 30_000,
    });
    await startMission(page);

    const out = await page.evaluate(
      ({ expected, wall }) => {
        const g = (window as unknown as { game: any }).game;
        const anchor = [...g.buildings.values(), ...g.units.values()].find((e: any) => e.owner === 0);
        const kinds = Object.keys(expected).concat(wall ? ['wall'] : []);
        const names: Record<string, string> = { ...expected, ...(wall ? { wall } : {}) };
        const res: Record<string, { own: boolean; banner: boolean }> = {};
        kinds.forEach((kind, i) => {
          const b = g.spawnScriptedBuilding(
            kind,
            0,
            anchor.pos.x - 20 + (i % 7) * 7,
            anchor.pos.z + 14 + (i > 6 ? 9 : 0),
          );
          let banner = false;
          b.view.group.traverse((o: any) => {
            if (/banner|flag/i.test(o.name)) banner = true;
          });
          res[kind] = { own: !!b.view.group.getObjectByName(names[kind]), banner };
        });
        const farm = g.spawnScriptedBuilding('farm', 0, anchor.pos.x + 30, anchor.pos.z + 14);
        return { res, farmModel: g.mission.def.buildingModels?.farm?.type ?? null, farm: !!farm.view.group };
      },
      { expected: EXPECTED, wall },
    );

    for (const [kind, model] of Object.entries(out.res)) {
      expect(model.own, kind).toBe(true);
      expect(model.banner, kind).toBe(false);
    }
    // Yahuar Pampa calls the farm an andén, so it draws it as one.
    expect(out.farmModel).toBe(farm);
    expect(errors).toEqual([]);
  });
}
