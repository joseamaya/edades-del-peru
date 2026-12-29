import { test, expect } from '@playwright/test';
import { startMission } from './mission-start';

/** The bombardment of 6 June 1880: one salvo a ship, given from the HUD, which only tells while she crosses the ring. */
test('Arica fires on the ships from the HUD: too soon falls short, in the ring it hits', async ({ page }) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/?mission=m9_guerra_pacifico&seed=777&fog=0&low=1&noloop=1&intro=0');
  await page.waitForFunction(() => (window as unknown as { game?: unknown }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });
  await startMission(page);

  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    let t = 0;
    const until = (done: () => boolean, cap: number) => {
      for (let i = 0; i < cap * 20 && !done(); i++) {
        if (g.hud.isMissionCardOpen()) document.querySelector<HTMLElement>('.ed-mission-card')?.click();
        g.update(1 / 20, (t += 1 / 20));
      }
    };
    const state = (id: string) => m.getObjectiveState(id) as string;
    const button = (id: string) => document.querySelector<HTMLElement>(`#ed-signals [data-signal="${id}"]`);
    for (const id of ['a1_salvo', 'a1_consejo', 'a1_respuesta', 'a1_ciudadela', 'a1_este', 'a1_cerro'])
      m.objState.set(id, 'completed');
    until(() => !!button('a2_mar_1'), 20);
    const both = !!button('a2_mar_1') && !!button('a2_tierra_1');
    button('a2_mar_1')?.click();
    until(() => state('a2_agua_1') === 'completed', 5);
    const short = [state('a2_agua_1'), state('a2_impacto_1'), state('a2_tierra_1')];
    until(() => state('a2_a_tiro_2') === 'completed' && !!button('a2_mar_2'), 90);
    button('a2_mar_2')?.click();
    until(() => state('a2_impacto_2') === 'completed', 5);
    const hit = [state('a2_agua_2'), state('a2_impacto_2'), state('a2_tierra_2')];
    until(() => !button('a2_mar_2'), 2);
    return { both, short, hit, left: !!button('a2_mar_2') };
  });
  expect(out.both, 'the ship or the batteries').toBe(true);
  expect(out.short).toEqual(['completed', expect.not.stringMatching('completed'), 'failed']);
  expect(out.hit).toEqual([expect.not.stringMatching('completed'), 'completed', 'failed']);
  expect(out.left, 'one salvo a ship').toBe(false);
  expect(errors).toEqual([]);
});
