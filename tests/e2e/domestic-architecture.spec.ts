import { expect, test, type Page } from '@playwright/test';

/**
 * Chavín, Moche and Wari build their own economy buildings (docs/historia/campanas/*.md, «Arquitectura
 * doméstica»), not the shared stepped-platform structure: a Chavín house is not a temple, a Moche house is
 * not a huaca, and the six Wari economy buildings are not one model. Chavín's field has no andén walls and its
 * exchange is not a market house.
 */
const CASES: Array<{ mission: string; expected: Record<string, string> }> = [
  {
    mission: 'm2_chavin',
    expected: {
      center: 'chavin_center',
      house: 'chavin_cane_house',
      mill: 'chavin_depot',
      farm: 'chavin_field',
      market: 'chavin_exchange',
    },
  },
  {
    mission: 'm3_moche_recuay',
    expected: {
      center: 'moche_center',
      house: 'moche_quincha',
      mill: 'moche_depot',
      sawmill: 'moche_workshop_textile',
      smelter: 'moche_workshop_ceramics',
      arsenal: 'moche_workshop_metal',
      barracks: 'moche_warrior_house',
    },
  },
  {
    mission: 'm4_wari',
    expected: {
      house: 'wari_room',
      mill: 'wari_depot',
      sawmill: 'wari_weavers',
      smelter: 'wari_brewery',
      institute: 'wari_pottery',
      market: 'wari_admin',
    },
  },
];

async function loadMission(page: Page, mission: string): Promise<void> {
  await page.goto(`/?mission=${mission}&seed=900&fog=0&low=1&noloop=1&intro=0`);
  await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });
}

for (const { mission, expected } of CASES) {
  test(`${mission} builds its own domestic architecture`, async ({ page }) => {
    await loadMission(page, mission);
    const names = await page.evaluate((kinds) => {
      const g = (window as unknown as { game: any }).game;
      const at = g.camera.getTarget();
      const out: Record<string, string | null> = {};
      kinds.forEach((kind, i) => {
        const b = g.spawnScriptedBuilding(kind, 0, at.x + (i % 3) * 10 - 10, at.z + Math.floor(i / 3) * 10);
        let found: string | null = null;
        b.view?.group?.traverse((o: { name: string }) => {
          if (!found && /^(chavin|moche|wari)_/.test(o.name)) found = o.name;
        });
        out[kind] = found;
      });
      return out;
    }, Object.keys(expected));
    expect(names).toEqual(expected);
  });
}
