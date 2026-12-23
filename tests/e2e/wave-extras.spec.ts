import { test, expect } from '@playwright/test';

test('a formed wave marches with extras behind it, and they melt away when it breaks', async ({ page }) => {
  await page.goto('/?mission=m_lima_1821&seed=777&fog=0&low=1&noloop=1&intro=0');
  await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });
  const briefing = page.locator('.ed-overlay').filter({ hasText: 'OBJETIVOS' });
  await expect(briefing).toBeVisible({ timeout: 30_000 });
  await briefing.getByRole('button', { name: /COMENZAR MISIÓN/ }).click();
  await briefing.waitFor({ state: 'detached', timeout: 15_000 });
  // The opening camera flight holds the mission clock, and with it the waves' morale: let it finish.
  await page.waitForFunction(() => !(window as unknown as { game: any }).game.isCinematicActive(), null, {
    timeout: 30_000,
  });
  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    const before = new Set(g.units.keys());
    // La Mar's sally against the siege works: a formed line from the Callao (`t_salida`).
    g.mission.runTrigger('t_salida');
    // The act's chapter card holds the mission clock; the player clicks it away.
    (document.querySelector('.ed-mission-card') as HTMLElement | null)?.click();
    const wave = [...g.units.values()].filter((u: any) => !before.has(u.id) && u.owner === 1);
    const run = (seconds: number) => {
      for (let i = 0; i < seconds * 30; i++) g.update(1 / 30, i / 30);
    };
    const extras = () => {
      let figures = 0;
      let meshes = 0;
      g.scene.traverse((o: any) => {
        if (o.name !== 'wave-extras') return;
        meshes++;
        figures += o.count;
      });
      return { figures, meshes };
    };
    run(8);
    const marching = extras();
    // Break the wave: half its men fall, and the survivors run.
    for (const u of wave.slice(0, Math.ceil(wave.length / 2))) u.takeDamage(1e6, -1);
    run(6);
    const broken = extras();
    return { men: wave.length, marching, broken };
  });
  expect(out.marching.meshes).toBe(1);
  expect(out.marching.figures).toBeGreaterThan(out.men);
  expect(out.broken.figures).toBe(0);
});

test("the player's men moved in a period order march with extras, and lose them when given another order", async ({
  page,
}) => {
  await page.goto('/?mission=m_lima_1821&seed=777&fog=0&low=1&noloop=1&intro=0');
  await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });
  const briefing = page.locator('.ed-overlay').filter({ hasText: 'OBJETIVOS' });
  await expect(briefing).toBeVisible({ timeout: 30_000 });
  await briefing.getByRole('button', { name: /COMENZAR MISIÓN/ }).click();
  await briefing.waitFor({ state: 'detached', timeout: 15_000 });
  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    const run = (seconds: number) => {
      for (let i = 0; i < seconds * 30; i++) g.update(1 / 30, i / 30);
    };
    const figures = () => {
      let n = 0;
      g.scene.traverse((o: any) => {
        if (o.name === 'wave-extras') n += o.count;
      });
      return n;
    };
    const men = [...g.units.values()].filter(
      (u: any) => u.owner === 0 && !u.dead && !u.tag && ['soldier', 'musketeer', 'rifleman'].includes(u.kind),
    );
    const cx = men.reduce((s: number, u: any) => s + u.pos.x, 0) / men.length;
    const cz = men.reduce((s: number, u: any) => s + u.pos.z, 0) / men.length;
    const goal = { x: cx + 12, z: cz };
    g.selectUnits(men.map((u: any) => u.id));
    const before = figures();
    g.formationPreset = 'firing_line';
    g.commandMoveToWorld(goal.x, goal.z);
    run(4);
    const formed = figures();
    // Any other order breaks the body up.
    g.formationPreset = 'box';
    g.commandMoveToWorld(goal.x, goal.z);
    run(3);
    return { men: men.length, before, formed, after: figures() };
  });
  expect(out.men).toBeGreaterThanOrEqual(4);
  expect(out.before).toBe(0);
  expect(out.formed).toBeGreaterThan(out.men);
  expect(out.after).toBe(0);
});

test('Moche draws no extras: every Recuay in the last battle can be fought', async ({ page }) => {
  await page.goto('/?mission=m3_moche_recuay&seed=777&fog=0&low=1&noloop=1&intro=0');
  await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });
  await page.getByRole('button', { name: /COMENZAR MISIÓN/ }).click();
  await page.waitForFunction(() => !(window as unknown as { game: any }).game.isCinematicActive(), null, {
    timeout: 30_000,
  });
  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    const before = new Set(g.units.keys());
    g.mission.runTrigger('t_batalla');
    (document.querySelector('.ed-mission-card') as HTMLElement | null)?.click();
    for (let i = 0; i < 150; i++) g.update(1 / 30, i / 30);
    let figures = 0;
    g.scene.traverse((o: any) => {
      if (o.name === 'wave-extras') figures += o.count;
    });
    const men = [...g.units.values()].filter((u: any) => !before.has(u.id) && u.owner === 1).length;
    return { men, tracked: g.mission.battleGroups.waveBodies.length, figures };
  });
  expect(out.men).toBe(12);
  expect(out.tracked, 'the wave is still a formed body, with its morale').toBeGreaterThan(0);
  expect(out.figures).toBe(0);
});
