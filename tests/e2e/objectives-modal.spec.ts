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
      // A slow machine takes this long to draw the plaque; for the match it is still the same moment.
      const drawn = performance.now() + 400;
      while (performance.now() < drawn);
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

test('the tracker leads with what there is to do, not with keeping the hero alive', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/?mission=m6_chimu_inca&seed=777&fog=0&low=1&intro=0');
  await startMission(page);
  const tracker = page.locator('#ed-obj-tracker');
  // The clock before the first clash leads, though keeping the prince alive is already open.
  await expect(tracker.locator('.line').first()).toContainText('Forma tu línea ante el vado', { timeout: 30_000 });
  // A goal to beat a host has no ring on the ground, so nothing else points the tracker at it.
  await page.evaluate(() => {
    const { game } = window as unknown as { game: any };
    game.loop.stop();
    game.mission.objState.set('a1_formar', 'completed');
    game.mission.objState.set('a1_sostener', 'activo');
    game.hud.refreshObjectives();
  });
  await expect(tracker.locator('.line').first()).toContainText('Rechaza a los que vuelven por la entrada del valle');
  await expect(tracker.locator('.others')).toContainText('+1');
  // Between two attacks the only thing to do is the bonus goal with the ring: it goes ahead of him too.
  await page.evaluate(() => {
    const { game } = window as unknown as { game: any };
    game.mission.objState.set('a1_sostener', 'completed');
    game.mission.objState.set('a3_rancho', 'activo');
    game.hud.refreshObjectives();
  });
  await expect(tracker.locator('.line').first()).toContainText('Sostén el campamento');
});

test('the cards of a mixed army keep their text inside', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/?mission=m6_chimu_inca&seed=777&fog=0&low=1&intro=0');
  await startMission(page);
  const cards = page.locator('.ed-card.cat-sel');
  // The opening may still clear a selection made too soon.
  await expect
    .poll(
      async () => {
        await page.evaluate(() => {
          const { game } = window as unknown as { game: any };
          const army = [...game.units.values()].filter((u) => u.owner === 0 && u.kind !== 'worker');
          game.selectUnits(army.map((u) => u.id));
        });
        return cards.count();
      },
      { timeout: 30_000 },
    )
    .toBeGreaterThan(1);
  const cut = await cards.evaluateAll((els) =>
    els.filter((el) => el.scrollHeight > el.clientHeight + 1).map((el) => el.textContent),
  );
  expect(cut).toEqual([]);
});
