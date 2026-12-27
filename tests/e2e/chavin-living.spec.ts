import { expect, test, type Page } from '@playwright/test';

const SHOT = process.env.SHOT;
const HOUSES = [
  [126, 84],
  [140, 84],
  [154, 84],
  [133, 97],
  [147, 97],
];

async function boot(page: Page, params = ''): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`/?mission=m2_chavin&seed=900&low=1&intro=0&goals=0${params}`);
  await page.getByRole('button', { name: /COMENZAR MISIÓN/ }).click({ timeout: 60_000 });
  await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission, null, { timeout: 30_000 });
  return errors;
}

test('a dwelling by the Wacheqsa is rebuilt over its old rooms', async ({ page }) => {
  const errors = await boot(page, '&fog=0&noloop=1');
  const step = (seconds: number) =>
    page.evaluate((seconds) => {
      const g = (window as unknown as { game: any }).game;
      for (let i = 0; i < seconds * 10; i++) g.updateHazards(0.1, i / 10);
      g.runtime.render();
      const nearby = g.homeWorks?.figureNear(0, 0, () => ({ x: 0, y: 0 })) ?? null;
      return { people: nearby !== null, works: g.homeWorks?.count ?? 0 };
    }, seconds);
  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    const { levels, builders } = g.mission.def.city.homes;
    const home = g.spawnScriptedBuilding('house', 0, 140, 84);
    g.camera.moveTo(140, 84, true);
    g.dressBuilding(home.id, levels[1].model, builders);
  });
  await expect.poll(async () => (await step(0.1)).people, { timeout: 20_000 }).toBe(true);
  await step(12);
  expect(await step(8)).toEqual({ people: false, works: 0 });
  expect(errors).toEqual([]);
});

test('the neighbours go to the river and the workshop, and wear the ground', async ({ page }) => {
  const errors = await boot(page, '&fog=0&noloop=1');
  await page.evaluate((houses) => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    g.mission.city.active = true;
    g.players[0].resources.food = 1000;
    for (const [x, z] of houses) g.spawnScriptedBuilding('house', 0, x, z);
    g.spawnScriptedBuilding('smelter', 0, 164, 98);
    g.mission.city.update(1);
    g.updateHazards(0.1, 0);
  }, HOUSES);
  await page.waitForFunction(() => (window as unknown as { game: any }).game.neighbours?.ready, null, {
    timeout: 30_000,
  });
  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const units = g.units.size;
    const errands = new Set<string>();
    let jar = false;
    let atRiver = 0;
    for (let i = 0; i < 4000; i++) {
      g.updateHazards(0.1, i / 10);
      for (const p of g.neighbours.people) {
        if (p.state === 'back' && p.errand.kind === 'water')
          jar ||= p.rig.hasState('gather') && !!p.rig.root.getObjectByName('attire_carry')?.visible;
        if (p.state !== 'there') continue;
        errands.add(p.errand.kind);
        const { x, z } = p.rig.root.position;
        if (p.errand.kind === 'water' && z < 110) atRiver = Math.max(atRiver, z);
        if (!g.pathfinder.isWalkable(x, z)) errands.add('stuck');
      }
    }
    return {
      errands: [...errands].sort(),
      atRiver,
      jar,
      title: g.neighbours.label.title,
      worn: g.neighbours.grounds[0].mesh.visible,
      units: g.units.size - units,
    };
  });
  expect(out).toMatchObject({
    errands: ['water', 'workshop'],
    jar: true,
    title: 'Vecinos de Chavín',
    worn: true,
    units: 0,
  });
  // On the near bank, at the water's edge.
  expect(out.atRiver).toBeGreaterThan(64);
  expect(out.atRiver).toBeLessThan(72);
  expect(errors).toEqual([]);
});

test('Chavín takes leave of an act before naming the next', async ({ page }) => {
  const errors = await boot(page, '&fog=0&noloop=1');
  const banner = page.locator('#ed-obj-banner');
  for (const [trigger, words, basis] of [
    ['t_a1_monticulo', 'entre dos ríos', 'Kembel'],
    ['t_a2_consolidar', 'canales de piedra', 'Bustamante'],
    ['t_a3_gran_peregrinacion', 'cuencos rotos', 'Mesía Montenegro'],
  ]) {
    await page.evaluate((trigger) => {
      const g = (window as unknown as { game: any }).game;
      g.loop.stop();
      const fx = g.mission.def.triggers
        .find((t: { id: string }) => t.id === trigger)
        .effects.find((e: { type: string }) => e.type === 'act');
      g.hud.showActPlaque(fx.kicker, fx.title, fx.closing);
    }, trigger);
    await expect(banner).toHaveClass(/close/, { timeout: 20_000 });
    await expect(banner).toContainText(words);
    await expect(banner).toContainText(basis);
    if (SHOT) await page.waitForTimeout(1000).then(() => page.screenshot({ path: `${SHOT}/close-${trigger}.png` }));
    await expect(banner).toHaveClass(/act/, { timeout: 15_000 });
  }
  expect(errors).toEqual([]);
});

test('the camera goes over what the player raised, and then the epilogue', async ({ page }) => {
  test.setTimeout(150_000);
  const errors = await boot(page);
  await page.evaluate((houses) => {
    const g = (window as unknown as { game: any }).game;
    g.setSitePhase('decline');
    for (const [x, z] of houses) g.spawnScriptedBuilding('house', 0, x, z);
    g.spawnScriptedBuilding('smelter', 0, 164, 98);
    // The opening line is not the one that closes the story.
    g.hud.dialogue.lines = [];
    g.missionEnd(true);
  }, HOUSES);
  const words = page.locator('.ed-farewell .words.told');
  for (const [i, [place, text]] of [
    ['Las casas del Wacheqsa', 'Levantaste 5 casas'],
    ['El taller de hueso y concha', 'La Banda'],
    ['La Plaza Circular', 'Veinte caracolas'],
    ['El templo', 'el Lanzón sigue dentro'],
  ].entries()) {
    await expect(words).toContainText(place!, { timeout: 25_000 });
    await expect(words).toContainText(text!);
    if (SHOT) await page.waitForTimeout(4200).then(() => page.screenshot({ path: `${SHOT}/farewell-${i}.png` }));
  }
  await expect(page.locator('.ed-epilogue')).toBeVisible({ timeout: 25_000 });
  expect(errors).toEqual([]);
});
