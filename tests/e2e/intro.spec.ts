import { test, expect, type Page } from '@playwright/test';
import { CARAL_SITE_CAMERA } from '../../src/model/defs/sites';

async function boot(page: Page, url: string): Promise<void> {
  await page.goto(url);
  await page.waitForFunction(() => (window as unknown as { game?: unknown }).game !== undefined, null, {
    timeout: 30_000,
  });
}

async function dismissBriefing(page: Page): Promise<void> {
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find((b) => /COMENZAR MISIÓN/.test(b.textContent ?? ''));
    if (btn) btn.click();
  });
}

/** The title card holds the opening flight; it may already have closed by itself on a slow machine. */
async function dismissTitleCard(page: Page): Promise<void> {
  await page.evaluate(() => document.querySelector<HTMLElement>('.ed-mission-card')?.click());
}

function target(page: Page): Promise<{ x: number; z: number }> {
  return page.evaluate(() => (window as unknown as { game: any }).game.camera.getTarget());
}

function base(page: Page): Promise<{ x: number; z: number }> {
  return page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const c = [...g.buildings.values()].find((b: any) => b.owner === 0 && b.kind === 'center');
    return { x: c.pos.x, z: c.pos.z };
  });
}

type OpeningFrame = { zoom: number; rect: { x: number; z: number; w: number; d: number } };

async function openingFocus(page: Page): Promise<{ x: number; z: number }> {
  return page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const opening = g.missionLayout?.opening;
    if (opening) return { x: opening.x * g.settings.mapSize, z: opening.z * g.settings.mapSize };
    const c = [...g.buildings.values()].find((x: any) => x.owner === 0 && x.kind === 'center');
    return { x: c.pos.x, z: c.pos.z };
  });
}

async function waitForOpeningFrame(page: Page): Promise<OpeningFrame> {
  const focus = await openingFocus(page);
  await page.waitForFunction(
    (focus) => {
      const g = (window as unknown as { game: any }).game;
      const t = g.camera.getTarget();
      // The target gets there before the zoom does: measure once the flight is over.
      return !g.camera.isFlying() && Math.hypot(t.x - focus.x, t.z - focus.z) < 1.5;
    },
    focus,
    { timeout: 30_000 },
  );
  return page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    return { zoom: g.camera.getZoom(), rect: g.camera.getGroundRect() };
  });
}

test('the campaign intro flies the camera from an overview to the authored opening frame', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await boot(page, '/?play=1&mission=m1_caral&seed=777&fog=0&low=1');
  await page.locator('.ed-cine button.skip').click({ timeout: 30_000 });
  await dismissBriefing(page);
  await page.waitForTimeout(120);
  const opening = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    return { flying: g.camera.isOpeningFlight(), cinematic: g.isCinematicActive() };
  });
  expect(opening.flying).toBe(true);
  expect(opening.cinematic).toBe(true);
  const start = await target(page);
  const b = await base(page);
  expect(Math.hypot(start.x - b.x, start.z - b.z)).toBeGreaterThan(25); // starts away from the base

  // real-time flight (~2.6 s) once the title card goes; poll until it settles on the base
  await dismissTitleCard(page);
  const view = await waitForOpeningFrame(page);
  const end = await target(page);
  const focus = await openingFocus(page);
  expect(Math.hypot(end.x - focus.x, end.z - focus.z)).toBeLessThan(1.5);
  expect(view.zoom).toBeCloseTo(CARAL_SITE_CAMERA.height, 0);
  expect(view.rect.x).toBeLessThan(8); // the Supe channel runs at x≈8; keep it in frame
  // The opening focus moved north to include the huaca; the base must still be framed.
  expect(b.x).toBeGreaterThanOrEqual(view.rect.x);
  expect(b.x).toBeLessThanOrEqual(view.rect.x + view.rect.w);
  expect(b.z).toBeGreaterThanOrEqual(view.rect.z);
  expect(b.z).toBeLessThanOrEqual(view.rect.z + view.rect.d);
});

test('the authored opening frame keeps the Supe channel at 1600x900', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await boot(page, '/?play=1&mission=m1_caral&seed=777&fog=0&low=1');
  await page.locator('.ed-cine button.skip').click({ timeout: 30_000 });
  await dismissBriefing(page);
  await dismissTitleCard(page);
  const view = await waitForOpeningFrame(page);
  expect(view.zoom).toBeCloseTo(CARAL_SITE_CAMERA.height, 0);
  expect(view.rect.x).toBeLessThan(8);
});

test('?intro=0 disables the flyover and keeps the authored opening focus', async ({ page }) => {
  await boot(page, '/?play=1&mission=m1_caral&seed=777&fog=0&low=1&intro=0');
  expect(await page.evaluate(() => (window as unknown as { game: any }).game.introEnabled)).toBe(false);
  await dismissBriefing(page);
  await page.waitForTimeout(300);
  const t = await target(page);
  const focus = await openingFocus(page);
  expect(Math.hypot(t.x - focus.x, t.z - focus.z)).toBeLessThan(3); // jumped straight to the frame
  expect(await page.evaluate(() => (window as unknown as { game: any }).game.camera.isFlying())).toBe(false);
});

test('skirmish has no intro', async ({ page }) => {
  await boot(page, '/?play=1&seed=777&fog=0&low=1');
  const mission = await page.evaluate(() => (window as unknown as { game: any }).game.mission);
  expect(mission).toBeNull();
});

test('Moche waits for its title card, then flies over the known valley and settles close to its people', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await boot(page, '/?play=1&mission=m3_moche_recuay&seed=400&low=1');
  const skip = page.locator('.ed-cine button.skip');
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await dismissBriefing(page);
  const card = page.locator('.ed-mission-card');
  await expect(card).toBeVisible();
  const start = await target(page);
  // Longer than the flight: under the card it must not have moved.
  await page.waitForTimeout(5000);
  const held = await target(page);
  expect(Math.hypot(held.x - start.x, held.z - start.z)).toBeLessThan(0.5);
  const known = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    return g.fow.isExplored(g.siteFocus.x, g.siteFocus.z);
  });
  expect(known).toBe(true);

  await dismissTitleCard(page);
  await page.waitForFunction(() => !(window as unknown as { game: any }).game.isCinematicActive(), null, {
    timeout: 15_000,
  });
  const end = await target(page);
  const focus = await page.evaluate(() => (window as unknown as { game: any }).game.seatFocus(0));
  expect(Math.hypot(end.x - focus.x, end.z - focus.z)).toBeLessThan(1.5);
  expect(Math.hypot(end.x - start.x, end.z - start.z)).toBeGreaterThan(25);
  expect(await page.evaluate(() => (window as unknown as { game: any }).game.camera.getZoom())).toBeCloseTo(60, 0);
});
