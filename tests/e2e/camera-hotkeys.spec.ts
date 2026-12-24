import { test, expect, type Page } from '@playwright/test';

async function boot(page: Page): Promise<void> {
  await page.goto('/?play=1&seed=777&fog=0&low=1&noloop=1');
  await page.waitForFunction(() => (window as unknown as { game?: unknown }).game !== undefined, null, {
    timeout: 30_000,
  });
  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    g.paused = false;
    g.ais.length = 0;
  });
}

test('camera bookmarks save and recall the view with F2-F4', { tag: '@smoke' }, async ({ page }) => {
  await boot(page);
  // Settle a zoom before storing it: setHeight eases, so step the camera until it arrives.
  const settle = (zoom: number) =>
    page.evaluate((zoom) => {
      const g = (window as unknown as { game: any }).game;
      g.camera.setHeight(zoom);
      for (let i = 0; i < 240; i++) g.camera.update(1 / 60, i / 60);
    }, zoom);
  await page.evaluate(() => (window as unknown as { game: any }).game.camera.moveTo(40, 50, true));
  await settle(36);
  await page.keyboard.press('Control+F2');
  await page.evaluate(() => (window as unknown as { game: any }).game.camera.moveTo(90, 95, true));
  await settle(80);
  await page.keyboard.press('F2');
  await settle(await page.evaluate(() => (window as unknown as { game: any }).game.camera.desiredZoom));
  const view = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    return { target: g.camera.getTarget(), zoom: g.camera.getZoom() };
  });
  expect(view.target.x).toBeCloseTo(40, 0);
  expect(view.target.z).toBeCloseTo(50, 0);
  expect(view.zoom).toBeCloseTo(36, 0);

  // An empty bookmark leaves the camera where it is and says how to store one.
  await page.keyboard.press('F3');
  await expect(page.locator('.ed-toast', { hasText: 'Ctrl+F3' })).toBeVisible();
  const after = await page.evaluate(() => (window as unknown as { game: any }).game.camera.getTarget());
  expect(after.x).toBeCloseTo(40, 0);
});

test('remapping a shortcut persists in settings', { tag: '@smoke' }, async ({ page }) => {
  await boot(page);
  await page.evaluate(() => (window as unknown as { game: any }).game.hud.showOptions('main'));
  const helpKey = page.locator('.ed-hotkey-row button').first();
  // F9 already opens the goals, so it is refused and the shortcut keeps its key.
  await helpKey.click();
  await page.keyboard.press('F9');
  await expect(helpKey).toHaveText('?');
  await helpKey.click();
  await page.keyboard.press('F10');
  await expect(helpKey).toHaveText('F10');
  const saved = await page.evaluate(() => {
    const raw = localStorage.getItem('peru-settings');
    return raw ? JSON.parse(raw).hotkeys.toggleHelp : null;
  });
  expect(saved).toBe('f10');
});

test('the tech tree opens from the match', { tag: '@smoke' }, async ({ page }) => {
  await boot(page);
  await page.evaluate(() => (window as unknown as { game: any }).game.hud.showTechTree());
  await expect(page.locator('#ed-tech-tree')).toBeVisible();
  // In a match the tree lists only the current era of this civilization and mission.
  await expect(page.locator('#ed-tech-tree .ed-tree-era')).toHaveCount(1);
});

test('command panels show and respond to their keyboard binding', { tag: '@smoke' }, async ({ page }) => {
  await boot(page);
  const before = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const center = [...g.buildings.values()].find((b: any) => b.owner === 0 && b.kind === 'center');
    g.players[0].resources = { food: 500, wood: 500, silver: 500, stone: 500 };
    g.selectBuilding(center.id);
    g.hud.renderBottom();
    return center.productionQueue.length as number;
  });
  await expect(page.locator('#ed-bottom .ed-hotkey').first()).toBeVisible();
  const key = (await page.locator('#ed-bottom .ed-hotkey').first().textContent()) ?? '';
  await page.keyboard.press(key.trim().toLowerCase());
  const after = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const center = [...g.buildings.values()].find((b: any) => b.owner === 0 && b.kind === 'center');
    return center.productionQueue.length + (g.input.placingBuilding ? 100 : 0);
  });
  expect(after).toBeGreaterThan(before);
});
