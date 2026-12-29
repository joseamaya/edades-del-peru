import { test, expect } from '@playwright/test';
import { startMission } from './mission-start';

/** Sierralumi 1882: the stones wait for the player's word, fall on the column under the ledge and leave the cattle to Comas. */
test('m_brena lets the galgas go on the column from the HUD', async ({ page }) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/?mission=m_brena&seed=777&fog=0&low=1&noloop=1&intro=0');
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
    const run = (seconds: number) => {
      for (let i = 0; i < seconds * 20; i++) {
        if (g.hud.isMissionCardOpen()) document.querySelector<HTMLElement>('.ed-mission-card')?.click();
        g.update(1 / 20, (t += 1 / 20));
      }
    };
    const state = (id: string) => m.getObjectiveState(id) as string;
    const spot = (id: string) => g.resolveMissionPoint(m.def.objectives.find((o: any) => o.id === id).pos);
    const units = () => ([...g.units.values()] as any[]).filter((u) => !u.dead);
    const send = (list: any[], target: { x: number; z: number }) =>
      g.executeCommand(
        { kind: 'order', unitIds: list.map((u) => u.id), order: { kind: 'move', target }, clear: true },
        false,
      );
    const column = () => units().filter((u) => u.owner === 1 && !u.bystander);
    const button = () => document.querySelector<HTMLElement>('#ed-signals [data-signal="a1_ahora"]');
    const hands = units().filter((u) => u.owner === 0 && u.kind === 'worker');
    send(hands.slice(0, 4), spot('a1_galgas'));
    send(hands.slice(4), spot('a1_trinchera'));
    send(
      units().filter((u) => u.owner === 0 && u.kind !== 'worker'),
      spot('a1_ocultos'),
    );
    const early = !!button();
    let under = 0;
    for (let s = 0; s < 240 && under < 5; s++) {
      run(1);
      if (button()) under = column().filter((u) => Math.hypot(u.pos.x - 253, u.pos.z - 68) < 11).length;
    }
    const strength = () => column().reduce((sum, u) => sum + u.hp, 0) as number;
    const before = strength();
    const phase = g.sitePhase;
    button()?.click();
    run(3);
    return {
      early,
      under,
      before,
      after: strength(),
      phase,
      fallen: g.sitePhase,
      ahora: state('a1_ahora'),
    };
  });
  const why = JSON.stringify(out);
  expect(out.early, 'the word is not offered before the stones are stacked').toBe(false);
  expect(out.phase, why).toBe('galgas');
  expect(out.under, why).toBeGreaterThanOrEqual(5);
  expect(out.ahora, why).toBe('completed');
  expect(out.fallen, 'the heap is gone from the ledge').toBe('valle');
  expect(out.after, 'the stones break the column').toBeLessThan(out.before / 2);
  expect(errors).toEqual([]);
});
