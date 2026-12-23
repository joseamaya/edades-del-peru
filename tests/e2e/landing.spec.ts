import { test, expect, type Page } from '@playwright/test';

/** The landing is skipped for automation; these tests are about the landing. */
async function openLanding(page: Page): Promise<void> {
  await page.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }));
  await page.goto('/');
}

test('the lightweight landing defers the game bundle until entry', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const started = Date.now();
  await openLanding(page);
  await expect(page.locator('#landing-play')).toBeVisible();
  const landingMs = Date.now() - started;
  expect(requests.some((url) => /\/boot(?:-|\.)/g.test(url))).toBe(false);
  await page.locator('#landing-play').click();
  await page.waitForFunction(() => (window as unknown as { game?: unknown }).game !== undefined, null, {
    timeout: 30_000,
  });
  await expect(page.locator('.ed-menu-shell')).toBeVisible();
  await expect(page.locator('#landing')).toHaveCount(0);
  expect(landingMs).toBeLessThan(2_000);
  expect(requests.some((url) => /\/boot(?:-|\.)/g.test(url))).toBe(true);
  expect(errors).toEqual([]);
});

test('the landing opens the menu with the keyboard and hands it the focus', async ({ page }) => {
  await openLanding(page);
  await expect(page.locator('#landing').getByRole('link', { name: 'Conoce el juego' })).toHaveAttribute(
    'href',
    './acerca/',
  );
  await page.locator('#landing-play').focus();
  await page.keyboard.press('Enter');
  const play = page.locator('.ed-menu-screen .home-play');
  await expect(play).toBeFocused({ timeout: 30_000 });
  await expect(play).toContainText('Jugar La Ciudad Sagrada');
  await expect(play).toContainText('Culturas Preincas, misión 1 de 4');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: /Campañas/ })).toBeFocused();
});

test('a failed download offers a retry instead of a blank screen', async ({ page }) => {
  await page.route(/\/boot(?:-|\.)/, (route) => route.abort());
  await openLanding(page);
  await page.locator('#landing-play').click();
  await expect(page.locator('#landing [role="status"]')).toContainText('No se pudo cargar el juego');
  await page.unroute(/\/boot(?:-|\.)/);
  await page.getByRole('button', { name: 'Reintentar' }).click();
  await expect(page.locator('.ed-menu-shell')).toBeVisible({ timeout: 30_000 });
});

test('the menu timeline opens the chapter the player picks', async ({ page }) => {
  await page.goto('/?menu=1');
  const ages = page.getByRole('list', { name: 'Las cinco campañas' }).getByRole('button');
  await expect(ages).toHaveCount(5, { timeout: 30_000 });
  await ages.filter({ hasText: 'El Virreinato' }).click();
  await expect(page.locator('.ed-campaign-card[data-campaign="virreinato"]')).toHaveAttribute('aria-selected', 'true');
});

test('the home fits a phone without sideways scroll', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await openLanding(page);
  const overflow = (selector: string): Promise<number> =>
    page.locator(selector).evaluate((el) => el.scrollWidth - el.clientWidth);
  await expect(page.locator('#landing-play')).toBeInViewport();
  expect(await overflow('#landing')).toBe(0);
  await page.locator('#landing-play').click();
  await expect(page.locator('.ed-menu-screen .home-play')).toBeInViewport({ timeout: 30_000 });
  expect(await overflow('.ed-menu-screen')).toBe(0);
});
