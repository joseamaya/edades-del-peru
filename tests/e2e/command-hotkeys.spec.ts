import { test, expect, type Page } from '@playwright/test';

const SKIRMISH = '/?play=1&seed=777&fog=0&low=1&noloop=1';
const CARAL = '/?mission=m1_caral&seed=777&fog=0&low=1&noloop=1&intro=0';

async function boot(page: Page, url = SKIRMISH): Promise<void> {
  await page.goto(url);
  await page.waitForFunction(() => (window as unknown as { game?: unknown }).game !== undefined, null, {
    timeout: 30_000,
  });
}

test('an order keeps its key across selections', async ({ page }) => {
  await boot(page);
  const keys = await page.evaluate(() => {
    const g = (window as any).game;
    g.loop.stop();
    const worker = [...g.units.values()].find((u: any) => u.owner === 0 && u.kind === 'worker');
    g.selectUnits([worker.id]);
    g.hud.update(0.2, 0);
    const stop1 = document.querySelector<HTMLElement>('[data-command="orderStop"]')?.dataset.hotkey;
    const house = document.querySelector<HTMLElement>('[data-tutorial="build:house"]')?.dataset.hotkey;
    const farm = document.querySelector<HTMLElement>('[data-tutorial="build:farm"]')?.dataset.hotkey;
    const all = [...g.units.values()].filter((u: any) => u.owner === 0).map((u: any) => u.id);
    g.selectUnits(all);
    g.hud.update(0.2, 0);
    const stop2 = document.querySelector<HTMLElement>('[data-command="orderStop"]')?.dataset.hotkey;
    return {
      stop1,
      stop2,
      house,
      farm,
      globalHouse: g.settings.hotkeys.buildHouse,
      globalFarm: g.settings.hotkeys.buildFarm,
    };
  });
  expect(keys.stop1).toBeTruthy();
  expect(keys.stop1).toBe(keys.stop2);
  expect(keys.house).toBe(keys.globalHouse);
  expect(keys.farm).toBe(keys.globalFarm);
});

test('the tutorial pulse follows a concrete build card across rebuilds', async ({ page }) => {
  await boot(page, CARAL);
  const out = await page.evaluate(() => {
    const g = (window as any).game;
    g.loop.stop();
    const workers = [...g.units.values()].filter((u: any) => u.owner === 0 && u.kind === 'worker');
    g.selectUnits(workers.map((u: any) => u.id));
    g.hud.update(0.2, 0);
    // Drive the real tutorial step, not just the HUD primitive.
    const tutorial = g.tutorial;
    tutorial.idx = tutorial.pasos.findIndex((p: any) => p.id === 'house');
    tutorial.show();
    const before = document.querySelector('[data-tutorial="build:house"]')?.classList.contains('ed-hint-pulse');
    // A real selection change rebuilds the panel; the pulse must land on the new card.
    g.selectUnits([workers[0].id, workers[1].id]);
    g.hud.update(0.2, 0);
    const after = document.querySelector('[data-tutorial="build:house"]')?.classList.contains('ed-hint-pulse');
    const bar = document.querySelector('#ed-bottom')?.classList.contains('ed-hint-pulse');
    // With no selection the bar is hidden and must not be pulsed as a vague fallback.
    g.selectUnits([]);
    g.hud.update(0.2, 0);
    const barWhenMissing = document.querySelector('#ed-bottom')?.classList.contains('ed-hint-pulse');
    return { before, after, bar, barWhenMissing };
  });
  expect(out.before).toBe(true);
  expect(out.after).toBe(true);
  expect(out.bar).toBe(false);
  expect(out.barWhenMissing).toBe(false);
});

test('a global build key starts one placement, not two', async ({ page }) => {
  await boot(page);
  await page.evaluate(() => {
    const g = (window as any).game;
    g.loop.stop();
    const worker = [...g.units.values()].find((u: any) => u.owner === 0 && u.kind === 'worker');
    g.selectUnits([worker.id]);
    g.hud.update(0.2, 0);
    const original = g.makeBuildContext.bind(g);
    (window as any).__placementCalls = 0;
    g.makeBuildContext = (...args: any[]) => {
      (window as any).__placementCalls++;
      return original(...args);
    };
  });
  const key = await page.evaluate(() => (window as any).game.settings.hotkeys.buildHouse);
  await page.keyboard.press(key);
  expect(await page.evaluate(() => (window as any).__placementCalls)).toBe(1);
});
