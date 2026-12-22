import { test, expect } from '@playwright/test';
import { startMission } from './mission-start';

/**
 * La Breña 1882–1883: the community network is built with ordinary place/build orders. The map and the waves
 * depend on the seed, so the network is proven on three of them, not tuned to one.
 */
for (const seed of [777, 778, 779]) {
  test(`m_brena builds the community network with real commands (seed ${seed})`, async ({ page }) => {
    test.setTimeout(300_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto(`/?mission=m_brena&seed=${seed}&fog=0&low=1&noloop=1&intro=0`);
    await page.waitForFunction(() => (window as unknown as { game?: unknown }).game?.mission !== undefined, null, {
      timeout: 30_000,
    });
    await startMission(page);

    const out = await page.evaluate(() => {
      const g = (window as unknown as { game: any }).game;
      g.loop.stop();
      if (g.getPaused()) g.togglePause();
      const workers = [...g.units.values()].filter(
        (u: any) => u.owner === 0 && u.kind === 'worker' && !u.dead,
      ) as any[];
      const workerIds = workers.map((w) => w.id);
      const placed: boolean[] = [];
      const accepted: boolean[] = [];
      // The act cards pause the game; a player reads and closes them.
      const dismissCard = (): void => {
        if (g.hud.isMissionCardOpen()) document.querySelector<HTMLElement>('.ed-mission-card')?.click();
      };

      const placeCommunity = (x: number, z: number): void => {
        const spot = g.findFreeSpot(x, z, 2);
        if (!spot || !g.executeCommand({ kind: 'place', building: 'house', x: spot.x, z: spot.z }, false)) {
          placed.push(false);
          accepted.push(false);
          return;
        }
        const house = [...g.buildings.values()].find(
          (b: any) =>
            b.owner === 0 &&
            b.kind === 'house' &&
            !b.dead &&
            Math.abs(b.pos.x - spot.x) < 0.01 &&
            Math.abs(b.pos.z - spot.z) < 0.01,
        ) as any;
        if (!house) {
          placed.push(false);
          accepted.push(false);
          return;
        }
        placed.push(true);
        accepted.push(
          Boolean(
            g.executeCommand(
              { kind: 'order', unitIds: workerIds, order: { kind: 'build', entityId: house.id }, clear: true },
              false,
            ),
          ),
        );
        const dt = 1 / 60;
        let t = 0;
        // The third community lies across the valley: the builders walk to it, so wait for the house itself.
        for (let i = 0; i < Math.ceil(150 / dt) && !house.constructionComplete && !house.dead; i++) {
          dismissCard();
          g.update(dt, t);
          t += dt;
        }
      };

      // The sites come from the mission, so moving a community does not leave this test building elsewhere.
      const network = g.mission.def.objectives.find((o: any) => o.id === 'a1_comunidades');
      for (const node of network.nodes) {
        const at = g.resolveMissionPoint(node);
        placeCommunity(at.x, at.z);
      }
      const dt = 1 / 60;
      let t = 0;
      for (let i = 0; i < Math.ceil(5 / dt); i++) {
        dismissCard();
        g.update(dt, t);
        t += dt;
      }

      return {
        workers: workers.length,
        placed,
        accepted,
        comunidades: g.mission.getObjectiveState('a1_comunidades') as string,
        piedra: g.mission.getObjectiveState('a2_piedra') as string,
      };
    });

    expect(out.workers).toBeGreaterThan(0);
    expect(out.placed, 'a community could not be placed').toEqual([true, true, true]);
    expect(out.accepted, 'a build order was rejected').toEqual([true, true, true]);
    expect(out.comunidades, 'the community network did not complete').toBe('completed');
    expect(out.piedra, 'the galgas did not open after the network').toBe('activo');
    expect(errors).toEqual([]);
  });
}
