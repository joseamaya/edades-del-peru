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
