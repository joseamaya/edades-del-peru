import { test, expect, type Page } from '@playwright/test';

async function bootMission(page: Page): Promise<void> {
  await page.goto('/?play=1&mission=m5_yahuar_pampa&seed=777&fog=0&low=1&noloop=1');
  await page.waitForFunction(() => (window as unknown as { game?: unknown }).game !== undefined, null, {
    timeout: 30_000,
  });
}

test('the mission briefing shows commander portrait cards @smoke', async ({ page }) => {
  await bootMission(page);
  await page.waitForSelector('.ed-cmd-card');
  const out = await page.evaluate(() => ({
    cards: document.querySelectorAll('.ed-cmd-card').length,
    portraits: document.querySelectorAll('.ed-cmd-card .ed-portrait').length,
    names: [...document.querySelectorAll('.ed-cmd-info b')].map((e) => e.textContent),
    stylized: document.querySelectorAll('.ed-cmd-info .ed-stylized').length,
  }));
  expect(out.names).toEqual([
    'Cusi Yupanqui',
    'Apu Mayta',
    'Vicaquirao',
    'Chañan Curi Coca',
    'Viracocha Inca',
    'Inca Urco',
    'Asto Huaraca',
    'Tomay Huaraca',
  ]);
  expect(out.cards).toBe(8);
  expect(out.portraits).toBe(8);
  // pre-Hispanic figures have no attested likeness: every card is marked as such
  expect(out.stylized).toBe(8);
});

test('a named dialogue speaker gets their portrait @smoke', async ({ page }) => {
  await bootMission(page);
  await page.evaluate(() => {
    // exercise the speaker auto-detection used by mission triggers
    (window as unknown as { game: any }).game.mission.triggerDialogue('Miguel Grau: —El enemigo es superior.', 5);
  });
  await expect(page.locator('#ed-dialogue')).toHaveClass(/show/);
  await expect(page.locator('#ed-dialogue .who')).toHaveText('Miguel Grau');
  await expect(page.locator('#ed-dialogue .pic .ed-portrait')).toHaveCount(1);
  // the redundant "Nombre:" prefix is stripped from the body
  await expect(page.locator('#ed-dialogue .txt')).toHaveText('—El enemigo es superior.');
});

test('a short historical name resolves to the commander card', async ({ page }) => {
  await bootMission(page);
  await page.evaluate(() => {
    (window as unknown as { game: any }).game.mission.triggerDialogue('Cáceres: —Sostened la línea.', 5);
  });
  await expect(page.locator('#ed-dialogue .who')).toHaveText('Andrés A. Cáceres');
  await expect(page.locator('#ed-dialogue .pic .ed-portrait')).toHaveCount(1);
  await expect(page.locator('#ed-dialogue .txt')).toHaveText('—Sostened la línea.');
});

test('a colon in prose is not read as the speaker', async ({ page }) => {
  await bootMission(page);
  const line = 'El algodón del valle baja a la costa: con él, Áspero teje sus redes.';
  await page.evaluate((text) => {
    (window as unknown as { game: any }).game.mission.triggerDialogue(text, 5);
  }, line);
  // The narrator speaks, and the clause stays in the body instead of becoming the name.
  await expect(page.locator('#ed-dialogue .who')).toHaveText('Cusi Yupanqui');
  await expect(page.locator('#ed-dialogue .txt')).toHaveText(line);
});

test('two lines of one moment are read in order and a click skips to the next', async ({ page }) => {
  await bootMission(page);
  const box = page.locator('#ed-dialogue');
  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    const el = document.getElementById('ed-dialogue') as HTMLElement;
    while (el.classList.contains('show')) el.click();
    g.mission.triggerDialogue('Primera noticia.', 5);
    g.mission.triggerDialogue('Segunda noticia.', 5);
  });
  await expect(box.locator('.txt')).toHaveText('Primera noticia.');
  await expect(box.locator('.next')).toHaveText('Siguiente ▸');
  // The briefing still covers the screen in this boot: send the click to the plaque itself.
  await box.dispatchEvent('click');
  await expect(box.locator('.txt')).toHaveText('Segunda noticia.');
  await box.locator('.next').dispatchEvent('click');
  await expect(box).not.toHaveClass(/show/);
});

test('the act card has the screen to itself and drops the lines of the act that ended', async ({ page }) => {
  await page.goto('/?mission=m1_caral&seed=777&intro=0');
  await page.getByRole('button', { name: /COMENZAR MISIÓN/i }).click();
  await page.waitForFunction(() => !(window as any).game.isCinematicActive());
  const dialogue = page.locator('#ed-dialogue');
  await page.evaluate(() => {
    const hud = (window as any).game.hud;
    while (hud.dialogue.current) hud.dialogue.next();
    hud.showDialogue('Voz del valle', 'Que un explorador remonte el río Supe.', 20);
  });
  await expect(dialogue).toHaveClass(/show/);
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    const hud = (window as any).game.hud;
    hud.showActCard('Acto II', 'El valle de Supe', 'Río arriba.');
    hud.showDialogue('Voz del valle', 'El valle es fértil.', 20);
  });
  await expect(page.locator('.ed-mission-card')).toBeVisible();
  await expect(dialogue).not.toHaveClass(/show/);
  await page.locator('.ed-mission-card').click();
  await expect(dialogue).toHaveClass(/show/);
  await expect(dialogue.locator('.txt')).toHaveText('El valle es fértil.');
});

test('a brief act is named on the plaque and told by the narrator without stopping play', async ({ page }) => {
  await page.goto('/?mission=m1_caral&seed=777&intro=0');
  await page.getByRole('button', { name: /COMENZAR MISIÓN/i }).click();
  await page.waitForFunction(() => !(window as any).game.isCinematicActive());
  await page.evaluate(() => {
    const g = (window as any).game;
    const before = ['a1_pesca', 'a1_vivienda', 'a1_huaca_acopio', 'a1_huaca_obra', 'a1_valle'];
    for (const id of before) g.mission.objState.set(id, 'completed');
    g.hud.objBannerQueue.length = 0;
    g.mission.update(0.1, 0);
  });
  await expect(page.locator('#ed-obj-banner.act .t')).toHaveText('El valle de Supe', { timeout: 30_000 });
  await expect(page.locator('.ed-mission-card')).toHaveCount(0);
  expect(await page.evaluate(() => (window as any).game.isCinematicActive())).toBe(false);
});
