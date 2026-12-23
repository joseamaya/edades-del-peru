import { test, expect, type Page } from '@playwright/test';

async function openMenu(page: Page): Promise<void> {
  await page.goto('/?menu=1&noloop=1');
  await page.waitForFunction(() => (window as unknown as { game?: unknown }).game !== undefined, null, {
    timeout: 30_000,
  });
}

test('the main menu keeps the Spanish UI copy', async ({ page }) => {
  await openMenu(page);
  await expect(page.getByRole('heading', { name: /Edades\s+del Perú/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Campañas/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Campañas/ })).toContainText('cinco capítulos de la historia');
  await expect(page.getByRole('button', { name: /Escaramuza/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Cómo jugar/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Opciones/ })).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Jugar La Ciudad Sagrada Culturas Preincas, misión 1 de 4' }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: /Culturas Preincas.*0 de 4 misiones/ })).toBeVisible();
});

test('options and campaign labels come from the i18n table', async ({ page }) => {
  await openMenu(page);
  await page.getByRole('button', { name: /Opciones/ }).click();
  await expect(page.getByRole('heading', { name: 'OPCIONES' })).toBeVisible();
  await expect(page.getByText('Efectos cinematográficos')).toBeVisible();
  await expect(page.getByText('Velocidad de cámara')).toBeVisible();
  // The options are grouped in sections since #776; the hotkeys section is titled by its own heading.
  await expect(page.locator('.ed-opt-section h3', { hasText: 'ATAJOS' })).toBeVisible();
  await page.getByRole('button', { name: 'Volver' }).click();

  await page.getByRole('button', { name: /Campañas/ }).click();
  await expect(page.getByRole('heading', { name: 'Campañas' })).toBeVisible();
  await expect(page.getByText('LA SENDA DEL SOL', { exact: true })).toBeVisible();
  await expect(page.getByText(/CAMPAÑA I DE V/)).toBeVisible();
  await expect(page.getByText(/Cinco capítulos de la historia del Perú/)).toBeVisible();
  await expect(page.locator('.ed-campaign-card')).toHaveCount(5);
  await expect(page.getByText(/CAMPAÑA V DE V/)).toBeVisible();
});

test('the briefing numbers the mission inside its four-entry chapter', async ({ page }) => {
  await page.goto('/?mission=m_lima&seed=777&fog=0&low=1&intro=0');
  await page.locator('.ed-briefing').waitFor({ state: 'visible', timeout: 30_000 });
  await expect(page.locator('.ed-briefing .ed-menu-kicker')).toHaveText('Campaña III · El Virreinato · Misión 1 de 4');
});
