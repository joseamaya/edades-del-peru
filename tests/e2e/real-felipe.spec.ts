import { test, expect } from '@playwright/test';
import { startMission } from './mission-start';

/** Real Felipe 1825: the first leg of the covered way is dug by walking workers to it with ordinary orders. */
test('m_real_felipe digs the first leg of the covered way and shows it', async ({ page }) => {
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
    const run = (seconds: number) => {
      for (let i = 0; i < Math.ceil(seconds / dt) && !m.ended; i++) {
        if (g.hud.isMissionCardOpen()) document.querySelector<HTMLElement>('.ed-mission-card')?.click();
        g.update(dt, t);
        t += dt;
      }
    };
    const sap = () => g.missionMarkers.group.children.find((c: any) => c.name === 'mission-marker:sap:a3_zapa1');
    for (const id of ['a1_pastos', 'a1_canones', 'a2_fajinas', 'a2_bateria', 'a2_duelo'])
      m.objState.set(id, 'completed');
    run(2);
    const before = { phase: g.sitePhase as string, sap: sap().visible as boolean };
    const crew = ([...g.units.values()] as any[]).filter((u) => u.owner === 0 && u.kind === 'worker' && !u.bystander);
    const leg = g.resolveMissionPoint(m.def.objectives.find((o: any) => o.id === 'a3_zapa1').pos);
    g.executeCommand(
      { kind: 'order', unitIds: crew.map((u) => u.id), order: { kind: 'move', target: leg }, clear: true },
      false,
    );
    // The sortie that comes for the crew is the played test's business: here nobody guards them.
    for (let i = 0; i < 120 && m.getObjectiveState('a3_zapa1') !== 'completed'; i++) {
      for (const u of [...g.units.values()] as any[]) if (u.owner === 1 && !u.dead) g.dismissUnit(u.id);
      run(1);
    }
    run(1);
    return {
      before,
      crew: crew.length,
      dug: m.getObjectiveState('a3_zapa1') as string,
      next: m.getObjectiveState('a3_zapa2') as string,
      phase: g.sitePhase as string,
      sap: sap().visible as boolean,
    };
  });

  expect(out.before).toEqual({ phase: 'bateria_a', sap: false });
  expect(out.crew).toBeGreaterThanOrEqual(3);
  expect(out.dug, 'the workers did not dig the leg after a real move order').toBe('completed');
  expect(out.next).toBe('activo');
  expect(out.phase).toBe('zapa_1');
  expect(out.sap, 'the covered way is on the ground').toBe(true);
  expect(errors).toEqual([]);
});
