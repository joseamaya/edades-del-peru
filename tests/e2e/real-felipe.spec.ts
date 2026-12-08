import { test, expect } from '@playwright/test';
import { startMission } from './mission-start';

/** Real Felipe 1824–1826: the blockade is held by moving the guns to the beach, not by calling objectives. */
test('m_real_felipe covers the beach with real move orders and opens the advanced battery', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/?mission=m_real_felipe&seed=777&fog=0&low=1&noloop=1&intro=0');
  await page.waitForFunction(() => (window as unknown as { game?: unknown }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });
  await startMission(page);

  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    const dt = 1 / 60;
    let t = 0;
    const run = (seconds: number, until?: () => boolean) => {
      for (let i = 0; i < Math.ceil(seconds / dt) && !m.ended && !until?.(); i++) {
        if (g.hud.isMissionCardOpen()) document.querySelector<HTMLElement>('.ed-mission-card')?.click();
        g.update(dt, t);
        t += dt;
      }
    };
    // Act I (the Bellavista battery) is the deliveries' own playtest; open Act II through it.
    m.objState.set('a1_piedra', 'completed');
    m.objState.set('a1_bateria', 'completed');
    run(3);
    const phaseII = g.sitePhase as string;

    const guns = [...g.units.values()].filter((u: any) => u.owner === 0 && u.kind === 'artillery' && !u.dead) as any[];
    const beachDef = m.def.objectives.find((o: any) => o.id === 'a2_bloqueo').pos;
    const beach = g.resolveMissionPoint(beachDef);
    for (const gun of guns) {
      g.executeCommand(
        { kind: 'order', unitIds: [gun.id], order: { kind: 'move', target: beach }, clear: true },
        false,
      );
    }
    // The guns cross about 110 m at siege pace and hold the beach 60 s.
    run(170, () => m.getObjectiveState('a2_bloqueo') === 'completed');
    run(2);

    return {
      guns: guns.length,
      phaseII,
      bloqueo: m.getObjectiveState('a2_bloqueo') as string,
      piedra: m.getObjectiveState('a3_piedra') as string,
      phaseIII: g.sitePhase as string,
      ended: m.ended as boolean,
    };
  });

  expect(out.guns, 'the mission starts without guns').toBeGreaterThanOrEqual(2);
  expect(out.phaseII, 'the Bellavista battery stands with Act II').toBe('bateria_a');
  expect(out.bloqueo, 'the guns did not hold the beach after a real move order').toBe('completed');
  expect(out.piedra, 'the advanced battery did not open after the blockade').toBe('activo');
  expect(out.phaseIII, 'the advanced battery works start with Act III').toBe('bateria_b_obras');
  expect(out.ended).toBe(false);
  expect(errors).toEqual([]);
});
