import { test, expect } from '@playwright/test';
import { startMission } from './mission-start';
import { installHeritageClick } from './heritage';
import { installCampaignBot, type CampaignBotWindow } from './campaignBot';

/**
 * Cusco 1536: Sacsayhuamán waits for the army's qollqas, and is then taken with ordinary move orders. The
 * store is topped up for the deliveries (the economy is the four-act playtest's job, campaign-playtest.spec);
 * the maize is handed over through the qollqas' field card and the crew raises them in a work turn.
 */
test('m_cusco_1536 takes Sacsayhuamán with real move orders once the qollqas stand', async ({ page }) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await installCampaignBot(page);
  await installHeritageClick(page);

  await page.goto('/?mission=m_cusco_1536&seed=777&fog=0&low=1&noloop=1&intro=0');
  await page.waitForFunction(() => (window as unknown as { game?: unknown }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });
  await startMission(page);

  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const bot = (window as unknown as CampaignBotWindow).__campaignBot;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    const own = (kind?: string) =>
      [...g.units.values()].filter((u: any) => u.owner === 0 && !u.dead && (!kind || u.kind === kind)) as any[];
    const army = own()
      .filter((u) => u.kind !== 'worker' && u.tag !== 'manco_inca')
      .map((u) => u.id);
    const workers = own('worker').map((u) => u.id);
    const sacsay = m.getObjectiveAnchor('a2_sacsay') as { x: number; z: number };
    const qollqas = m.getObjectiveAnchor('a1_maiz') as { x: number; z: number };

    // The army on the fortress during Act I does not take it: the act waits for the qollqas.
    bot.move(army, sacsay.x, sacsay.z);
    bot.run(70);
    const early = m.getObjectiveState('a2_sacsay') as string;

    g.players[0].resources.food += 300;
    bot.move(workers, qollqas.x, qollqas.z);
    let waited = 0;
    while (m.getObjectiveState('a1_maiz') !== 'completed' && waited < 120) {
      bot.deliver('cusco_qollqas');
      bot.run(2);
      waited += 2;
    }
    const maiz = m.getObjectiveState('a1_maiz') as string;
    waited = 0;
    while (m.getObjectiveState('a1_qollqas') !== 'completed' && waited < 90) {
      bot.run(2);
      waited += 2;
    }
    const qollqasPhase = g.sitePhase as string;

    // Act II: the army is already up; it holds against the picket from the plaza.
    waited = 0;
    while (m.getObjectiveState('a2_sacsay') !== 'completed' && waited < 150 && !m.ended) {
      g.executeCommand(
        {
          kind: 'order',
          unitIds: own()
            .filter((u) => u.kind !== 'worker' && u.tag !== 'manco_inca')
            .map((u) => u.id),
          order: { kind: 'attack_move', target: sacsay },
          clear: true,
        },
        false,
      );
      bot.run(5);
      waited += 5;
    }
    return {
      army: army.length,
      early,
      maiz,
      qollqas: m.getObjectiveState('a1_qollqas') as string,
      qollqasPhase,
      sacsay: m.getObjectiveState('a2_sacsay') as string,
      piedra: m.getObjectiveState('a3_piedra') as string,
      phase: g.sitePhase as string,
      ended: m.ended as boolean,
    };
  });

  const why = JSON.stringify(out);
  expect(out.army).toBeGreaterThanOrEqual(6);
  expect(out.early, 'the fortress waits for the qollqas').toBe('pendiente');
  expect(out.maiz, why).toBe('completed');
  expect(out.qollqas, why).toBe('completed');
  expect(out.qollqasPhase, 'the qollqas stand after the work turn').toBe('qollqas');
  expect(out.sacsay, 'Sacsayhuamán was not held after real move orders').toBe('completed');
  expect(out.piedra, 'the siege works did not open after the fortress').toBe('activo');
  expect(out.phase, 'the barricades are traced when Act III opens').toBe('pircas_obras');
  expect(out.ended).toBe(false);
  expect(errors).toEqual([]);
});
