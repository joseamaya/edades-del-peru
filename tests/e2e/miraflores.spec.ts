import { test, expect } from '@playwright/test';
import { startMission } from './mission-start';

/** Los reductos: the grove is cut in December, the men who come back are found and the cartridges run down. */
test('m_miraflores raises its line, gathers the dispersed men and shows its cartridges', async ({ page }) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/?mission=m_miraflores&seed=777&fog=0&low=1&noloop=1&intro=0');
  await page.waitForFunction(() => (window as unknown as { game?: unknown }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });
  await startMission(page);

  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    let t = 0;
    const run = (seconds: number) => {
      for (let i = 0; i < seconds * 20; i++) {
        if (g.hud.isMissionCardOpen()) document.querySelector<HTMLElement>('.ed-mission-card')?.click();
        g.update(1 / 20, (t += 1 / 20));
      }
    };
    const mine = (kind: string) =>
      ([...g.units.values()] as any[]).filter((u) => u.owner === 0 && !u.dead && !u.bystander && u.kind === kind);
    const send = (units: any[], id: string) => {
      const target = g.resolveMissionPoint(g.mission.def.objectives.find((o: any) => o.id === id).pos);
      const unitIds = units.map((u) => u.id);
      g.executeCommand({ kind: 'order', unitIds, order: { kind: 'move', target }, clear: true }, false);
    };
    run(1);
    const before = mine('rifleman').length;
    const markers = Object.fromEntries(
      g.mission.def.layout
        ? g.missionMarkers.group.children.map((c: any, i: number) => [`${i}:${c.name}`, c.visible])
        : [],
    );
    send(mine('worker').slice(0, 6), 'a1_olivar');
    send(mine('worker').slice(6), 'a1_sacos_mar');
    run(110);
    const ditch = g.missionMarkers.group.children
      .filter((c: any) => c.name.startsWith('mission-marker:earthworks'))
      .map((c: any) => c.visible);
    document.querySelector<HTMLElement>('#ed-signals [data-signal="a1_basta"]')?.click();
    run(2);
    send(mine('cavalry'), 'a2_quebrada');
    run(60);
    // A volley from the wall spends the common store.
    const stock = g.players[0].resources.silver;
    g.mission.ammunition.spend(mine('rifleman')[0]);
    const spent = stock - g.players[0].resources.silver;
    run(1);
    return {
      red: document.querySelectorAll('.ed-res.res-low').length,
      before,
      after: mine('rifleman').length,
      ditch,
      quebrada: g.mission.getObjectiveState('a2_quebrada'),
      olivar: g.mission.getObjectiveState('a1_olivar'),
      spent,
      markers: Object.keys(markers).length,
    };
  });

  expect(out.before, 'in December the line has no regular infantry').toBe(0);
  expect(out.ditch, 'only the ditch that was dug shows').toEqual([true, false]);
  expect(out.quebrada).toBe('completed');
  expect(out.after, 'the men of the ravine did not join').toBe(10);
  expect(out.olivar, 'the grove still stands').toBe('completed');
  expect(out.spent).toBe(5);
  expect(out.markers).toBeGreaterThan(8);
  expect(out.red, 'an unused resource reads as a shortage').toBe(0);
  expect(errors).toEqual([]);
});
