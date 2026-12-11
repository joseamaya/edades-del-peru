import { expect, test } from '@playwright/test';

test('the sound stops with the hidden tab and the pause, and comes back after both', async ({ page }) => {
  await page.goto('/?play=1&civ=caral&period=0&seed=777&fog=0&low=1&noloop=1');
  await page.waitForFunction(() => (window as unknown as { game?: unknown }).game !== undefined, null, {
    timeout: 30_000,
  });
  // A click unlocks the audio, as in a real match.
  await page.mouse.click(400, 400);
  const state = () =>
    page.evaluate(() => (window as unknown as { game: any }).game.audio.ctx?.state as string | undefined);
  await expect.poll(state).toBe('running');
  const setHidden = (hidden: boolean) =>
    page.evaluate((h) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
  await setHidden(true);
  await expect.poll(state).toBe('suspended');
  await setHidden(false);
  await expect.poll(state).toBe('running');
  await page.evaluate(() => (window as unknown as { game: any }).game.togglePause());
  await expect.poll(state).toBe('suspended');
  await page.evaluate(() => (window as unknown as { game: any }).game.togglePause());
  await expect.poll(state).toBe('running');
});
