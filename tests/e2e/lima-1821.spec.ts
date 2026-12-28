import { test, expect } from '@playwright/test';
import { startMission } from './mission-start';

/** Lima 1821: a pack train is taken with real orders, not by calling objectives. */
test('m_lima_1821 takes a pack train on the Lurín road with real orders', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/?mission=m_lima_1821&seed=777&fog=0&low=1&noloop=1&intro=0');
  await page.waitForFunction(() => (window as unknown as { game?: unknown }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });
  await startMission(page);

  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();

    const montoneras = [...g.units.values()].filter(
      (u: any) => u.owner === 0 && u.kind === 'patriota_montonera' && !u.dead,
    ) as any[];
    const food = g.players[0].resources.food as number;
    // The first train comes up from Lurín: the riders wait for it at Surco, then go for it.
    const order = (target: { x: number; z: number }) =>
      g.executeCommand(
        { kind: 'order', unitIds: montoneras.map((u) => u.id), order: { kind: 'attack_move', target }, clear: true },
        false,
      );
    order({ x: 236, z: 250 });
    const dt = 1 / 60;
    let t = 0;
    let stores = 0;
    for (let i = 0; i < Math.ceil(100 / dt) && g.players[0].resources.food <= food; i++) {
      if (g.hud.isMissionCardOpen()) document.querySelector<HTMLElement>('.ed-mission-card')?.click();
      if (i % 120 === 0) {
        const train = [...g.units.values()].find((u: any) => u.tag === 'recua' && u.pos.x < 250) as any;
        if (train) order({ x: train.pos.x, z: train.pos.z });
      }
      g.update(dt, t);
      t += dt;
      stores = g.mission.getObjectiveProgress('a1_hambre').current;
    }
    g.hud.update(0.3, t);
    return {
      montoneras: montoneras.length,
      gained: g.players[0].resources.food - food,
      stores,
      hud: document.body.innerText.includes('Víveres para'),
      ended: g.mission.ended as boolean,
    };
  });

  expect(out.montoneras).toBeGreaterThanOrEqual(3);
  expect(out.gained, 'the riders did not take the pack train').toBeGreaterThanOrEqual(60);
  expect(out.stores).toBeLessThan(190);
  expect(out.hud, 'the stores of Lima are not on the objectives panel').toBe(true);
  expect(out.ended).toBe(false);
  expect(errors).toEqual([]);
});
