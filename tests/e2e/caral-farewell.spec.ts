import { expect, test, type Page } from '@playwright/test';

/** Caral as it is won: act III's dwellings and two fields raised, the Pyramid Mayor sealed. */
async function winCaral(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?mission=m1_caral&seed=3000&low=1&intro=0&goals=0');
  await page.getByRole('button', { name: /COMENZAR MISIÓN/ }).click({ timeout: 60_000 });
  await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission, null, { timeout: 30_000 });
  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.setSitePhase('sealed');
    for (const [x, z] of [
      [144, 124],
      [160, 124],
      [144, 142],
      [160, 142],
    ])
      g.spawnScriptedBuilding('house', 0, x, z);
    for (const [x, z] of [
      [122, 112],
      [122, 128],
    ])
      g.spawnScriptedBuilding('farm', 0, x, z);
    g.loop.setSpeed(3);
    // The opening line is not the one that closes the story.
    g.hud.dialogue.lines = [];
    g.missionEnd(true);
  });
  return errors;
}

const target = (page: Page) =>
  page.evaluate(() => (window as unknown as { game: any }).game.camera.getTarget() as { x: number; z: number });

test('the camera goes over what the player raised, and then the epilogue', async ({ page }) => {
  test.setTimeout(150_000);
  const errors = await winCaral(page);
  const tour = page.locator('.ed-farewell');
  const words = tour.locator('.words.told');
  await expect(tour).toBeVisible();
  await expect(page.locator('.ed-topbar')).toBeHidden();
  await expect(page.locator('.ed-epilogue')).toHaveCount(0);
  const fog = () => page.evaluate(() => (window as unknown as { game: any }).game.settings.fogOfWar as boolean);
  expect(await fog()).toBe(false);
  const seen: { x: number; z: number }[] = [];
  for (const [i, place] of ['Áspero', 'Las chacras del valle', 'Las casas de Caral', 'La Pirámide Mayor'].entries()) {
    await expect(words).toContainText(place, { timeout: 20_000 });
    if (place === 'Las casas de Caral') await expect(words).toContainText('Levantaste 4 casas');
    await page.waitForTimeout(3200);
    seen.push(await target(page));
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/farewell-${i}.png` });
  }
  // From the shore up the valley to the city.
  for (let i = 1; i < seen.length; i++) expect(seen[i]!.x).toBeGreaterThan(seen[i - 1]!.x);
  await expect(page.locator('.ed-epilogue')).toBeVisible({ timeout: 20_000 });
  await expect(tour).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { game: any }).game.loop.speed)).toBe(3);
  expect(await fog()).toBe(true);
  expect(errors).toEqual([]);
});

test('the farewell is skipped with its button or with Escape, on a phone held sideways', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await winCaral(page);
  const tour = page.locator('.ed-farewell');
  const skip = tour.getByRole('button', { name: 'Saltar' });
  await expect(skip).toBeInViewport({ ratio: 1 });
  await expect(tour.locator('.words.told')).toContainText('Áspero', { timeout: 20_000 });
  if (process.env.SHOT) await page.waitForTimeout(1500);
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/farewell-phone.png` });
  await skip.click();
  await expect(tour).toHaveCount(0);
  await expect(page.locator('.ed-epilogue')).toBeVisible();

  await winCaral(page);
  await expect(tour).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.ed-epilogue')).toBeVisible();
  await expect(tour).toHaveCount(0);
});
