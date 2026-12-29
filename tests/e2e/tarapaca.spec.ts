import { test, expect } from '@playwright/test';
import { startMission } from './mission-start';

/** La quebrada 1879: the fog lifts once the heights are taken, and the two guns change hands without firing. */
test('m_tarapaca climbs through the fog and takes the guns', async ({ page }) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/?mission=m_tarapaca&seed=777&fog=0&low=1&noloop=1&intro=0');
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
    const units = () => ([...g.units.values()] as any[]).filter((u) => !u.dead);
    const guns = () =>
      units()
        .filter((u) => u.kind === 'artillery')
        .map((u) => `${u.owner}:${u.tag}:${u.bystander}`);
    run(3);
    const dawn = { mist: g.mist.mesh.visible, guns: guns() };
    document.querySelector<HTMLElement>('#ed-signals [data-signal="a1_frente"]')!.click();
    const state = (id: string) => g.mission.getObjectiveState(id) as string;
    const target = g.resolveMissionPoint(g.mission.def.objectives.find((o: any) => o.id === 'a1_alturas').pos);
    for (let s = 0; s < 150 && state('a1_alturas') !== 'completed'; s += 5) {
      const unitIds = units()
        .filter((u) => u.owner === 0 && u.kind === 'rifleman' && !u.tag)
        .map((u) => u.id);
      g.executeCommand({ kind: 'order', unitIds, order: { kind: 'attack_move', target }, clear: true }, false);
      run(5);
    }
    run(3);
    const taken = { state: state('a1_alturas'), rodeo: state('a1_rodeo'), guns: guns() };
    run(100);
    return { dawn, taken, clear: !g.mist.mesh.visible, buildings: g.buildings.size };
  });

  expect(out.dawn.mist, 'the camanchaca covers the pampa').toBe(true);
  expect(out.dawn.guns).toEqual(['1:krupp:true', '1:krupp:true']);
  expect(out.taken.state, JSON.stringify(out)).toBe('completed');
  expect(out.taken.rodeo).toBe('failed');
  expect(out.taken.guns).toEqual(['0:tomados:true', '0:tomados:true']);
  expect(out.clear, 'the fog lifts through the morning').toBe(true);
  expect(out.buildings).toBe(0);
  expect(errors).toEqual([]);
});
