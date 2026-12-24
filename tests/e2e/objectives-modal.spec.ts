import { test, expect, type Page } from '@playwright/test';
import { startMission } from './mission-start';

const steps = (page: Page) => page.evaluate(() => (window as unknown as { game: any }).game.stepCount as number);

test('the goals are read in a modal on demand, with the match stopped', { tag: '@smoke' }, async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/?mission=m1_caral&seed=777&fog=0&low=1&intro=0');
  await startMission(page);
  const tracker = page.locator('#ed-obj-tracker');
  const goals = page.getByRole('dialog', { name: 'Objetivos' });
  await expect(tracker).toContainText('Reúne 150 de comida', { timeout: 30_000 });
  await expect(goals, 'automation (intro=0) starts without the modal').toBeHidden();

  await page.keyboard.press('F9');
  await expect(goals).toBeVisible();
  const held = await steps(page);
  await page.waitForTimeout(600);
  expect(await steps(page), 'the match waits behind the goals').toBe(held);
  // No other shortcut acts behind the modal, the pause included.
  await page.keyboard.press('p');
  await expect(page.locator('#ed-paused')).toHaveCount(0);

  await page.keyboard.press('Escape');
  await expect(goals).toBeHidden();
  await expect(page.locator('#ed-paused'), 'Escape closes the goals, not into the pause menu').toHaveCount(0);
  await expect.poll(() => steps(page), { timeout: 20_000 }).toBeGreaterThan(held);

  // The tracker opens it too, and a goal closes it and takes the camera to its place.
  await tracker.click();
  await expect(goals).toBeVisible();
  await goals.locator('.obj[data-obj]').first().click();
  await expect(goals).toBeHidden();
});

test('goals that arrive together are announced as one list, and reading them ends the announcement', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.goto('/?mission=m1_caral&seed=777&fog=0&low=1&intro=0');
  await startMission(page);
  const plaque = page.locator('#ed-obj-banner');
  await expect(page.locator('#ed-obj-tracker')).toContainText('Reúne 150 de comida', { timeout: 30_000 });
  const burst = () =>
    page.evaluate(() => {
      const { hud } = (window as unknown as { game: any }).game;
      hud.hideObjectiveBanner();
      hud.objBannerQueue.length = 0;
      hud.showActPlaque('Acto III · La red', 'Los caminos del estado');
      for (const goal of ['Funda un centro', 'Abre el camino', 'Teje túnicas'])
        hud.announceObjective('new', `Acto III · ${goal}: con detalle`);
      hud.announceObjective('completed', 'Acto II · Celebra la ofrenda');
    });
  await burst();
  await expect(plaque).toHaveClass(/act show/);
  await expect(plaque.locator('.n')).toHaveText('3 objetivos nuevos');
  await expect(plaque.locator('li')).toHaveText(['Funda un centro', 'Abre el camino', 'Teje túnicas']);
  // The goal met waits its turn on a plaque of its own.
  await expect(plaque).toHaveClass(/completed show/, { timeout: 20_000 });
  await expect(plaque.locator('.t')).toHaveText('Celebra la ofrenda');

  await burst();
  await page.keyboard.press('F9');
  await expect(page.getByRole('dialog', { name: 'Objetivos' })).toBeVisible();
  await expect(plaque).not.toHaveClass(/show/);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  await expect(plaque, 'what was read is not announced again').not.toHaveClass(/show/);
});
