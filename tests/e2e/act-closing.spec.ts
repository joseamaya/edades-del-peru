import { expect, test } from '@playwright/test';

for (const [width, height] of [
  [1440, 810],
  [844, 390],
] as const) {
  test(`Caral takes leave of an act before naming the next, at ${width}x${height}`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setViewportSize({ width, height });
    await page.goto('/?mission=m1_caral&seed=3000&fog=0&low=1&noloop=1&intro=0&goals=0');
    await page.getByRole('button', { name: /COMENZAR MISIÓN/ }).click({ timeout: 60_000 });
    await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission, null, { timeout: 30_000 });
    const banner = page.locator('#ed-obj-banner');
    await page.evaluate(() => {
      const g = (window as unknown as { game: any }).game;
      g.loop.stop();
      g.hud.dialogue.lines = [];
      const fx = g.mission.def.triggers
        .find((t: { id: string }) => t.id === 't_a2_acto')
        .effects.find((e: { type: string }) => e.type === 'act');
      g.hud.announceObjective('completed', 'Acto I · Remonta el río Supe hasta el valle', null, 'a1_valle');
      g.hud.showActPlaque(fx.kicker, fx.title, fx.closing);
      g.hud.showDialogue('Voz del valle', fx.text, 5);
      g.hud.announceObjective('new', 'Acto II · Prepara dos campos junto al canal', null, 'a1_pesca');
    });
    await expect(banner).toHaveClass(/close/);
    await expect(banner).toContainText('Termina el Acto I');
    await expect(banner).toContainText('La Huaca de los Ídolos creció sobre sí misma');
    await expect(banner).toContainText('Feldman');
    // The match goes on, and the narrator waits for the line to be read.
    await expect(page.locator('#ed-dialogue')).not.toHaveClass(/show/);
    expect(await page.evaluate(() => (window as unknown as { game: any }).game.getPaused())).toBe(false);
    const box = (await banner.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    if (process.env.SHOT) await page.waitForTimeout(1200);
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/close-${width}.png` });
    await expect(banner).toHaveClass(/act/, { timeout: 15_000 });
    await expect(banner).toContainText('El valle de Supe');
    await expect(page.locator('#ed-dialogue')).toHaveClass(/show/);
    expect(errors).toEqual([]);
  });
}

for (const [width, height] of [
  [1280, 800],
  [844, 390],
] as const)
  test(`the card of the crisis opens with the leave of act III, at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/?mission=m1_caral&seed=3000&fog=0&low=1&noloop=1&intro=0&goals=0');
    await page.getByRole('button', { name: /COMENZAR MISIÓN/ }).click({ timeout: 60_000 });
    await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission, null, { timeout: 30_000 });
    await page.evaluate(() => {
      const g = (window as unknown as { game: any }).game;
      const fx = g.mission.def.triggers
        .find((t: { id: string }) => t.id === 't_a4_acto')
        .effects.find((e: { type: string }) => e.type === 'act');
      g.hud.showActCard(fx.kicker, fx.title, fx.text, fx.image, fx.closing);
    });
    const card = page.locator('.ed-mission-card');
    await expect(card.locator('.closing')).toContainText('Caral vivió casi mil años');
    await expect(card.locator('.closing')).toBeInViewport({ ratio: 1 });
    await expect(card.locator('.hint')).toBeInViewport({ ratio: 1 });
    await expect(card.locator('h2')).toBeInViewport({ ratio: 1 });
    if (process.env.SHOT)
      await page.waitForTimeout(1500).then(() => page.screenshot({ path: `${process.env.SHOT}/card-${width}.png` }));
  });
