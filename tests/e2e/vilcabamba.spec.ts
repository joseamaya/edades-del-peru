import { test, expect } from '@playwright/test';
import { startMission } from './mission-start';
import { installHeritageClick } from './heritage';
import { installCampaignBot, type CampaignBotWindow } from './campaignBot';

/**
 * Vilcabamba 1572: Huayna Pucará waits for its galgas, and is then held with ordinary move orders. The store
 * is topped up for the delivery (the economy is the four-act playtest's job, campaign-playtest.spec); the stone
 * is handed over through the parapet's field card and the crew raises it in a work turn.
 */
test('m_vilcabamba holds Huayna Pucará with real move orders once the galgas stand', async ({ page }) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await installCampaignBot(page);
  await installHeritageClick(page);

  await page.goto('/?mission=m_vilcabamba&seed=777&fog=0&low=1&noloop=1&intro=0');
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
    // The garrison's warriors and soldiers hold the line; Curi Paucar, the required protect goal, stays back.
    const garrison = () =>
      own()
        .filter((u) => (u.kind === 'inca_warrior' || u.kind === 'soldier') && u.tag !== 'curi_paucar')
        .map((u) => u.id);
    const army = garrison();
    const workers = own('worker').map((u) => u.id);
    const fort = m.getObjectiveAnchor('a2_huayna') as { x: number; z: number };
    const galgas = m.getObjectiveAnchor('a1_piedra') as { x: number; z: number };

    // The garrison on the pucará during Act I does not hold it: the act waits for the galgas.
    bot.move(army, fort.x, fort.z);
    bot.run(70);
    const early = m.getObjectiveState('a2_huayna') as string;

    g.players[0].resources.stone += 250;
    g.players[0].resources.food += 100;
    bot.move(workers, galgas.x, galgas.z);
    // The vanguard probes the ridge once the work turn opens: the garrison comes down to guard the crew (an
    // attack-move: in its defensive stance a plain move leaves it watching the probe cut the workers down).
    g.executeCommand(
      { kind: 'order', unitIds: garrison(), order: { kind: 'attack_move', target: galgas }, clear: true },
      false,
    );
    let waited = 0;
    while (m.getObjectiveState('a1_piedra') !== 'completed' && waited < 150) {
      bot.deliver('vilcabamba_galgas');
      bot.run(2);
      waited += 2;
    }
    const piedra = m.getObjectiveState('a1_piedra') as string;
    waited = 0;
    while (m.getObjectiveState('a1_galgas') !== 'completed' && waited < 90) {
      bot.move(workers, galgas.x, galgas.z);
      bot.run(2);
      waited += 2;
    }
    const galgasPhase = g.sitePhase as string;

    // Act II: the garrison is already up; it holds against the column with real move orders.
    waited = 0;
    while (m.getObjectiveState('a2_huayna') !== 'completed' && waited < 150 && !m.ended) {
      bot.move(garrison(), fort.x, fort.z);
      bot.run(5);
      waited += 5;
    }
    return {
      army: army.length,
      early,
      piedra,
      galgas: m.getObjectiveState('a1_galgas') as string,
      galgasPhase,
      huayna: m.getObjectiveState('a2_huayna') as string,
      curi: m.getObjectiveState('obj_curi') as string,
      maiz: m.getObjectiveState('a3_maiz') as string,
      huida: m.getObjectiveState('a4_huida') as string,
      phase: g.sitePhase as string,
      ended: m.ended as boolean,
    };
  });

  const why = JSON.stringify(out);
  expect(out.army).toBeGreaterThanOrEqual(6);
  expect(out.early, 'the pucará waits for the galgas').toBe('pendiente');
  expect(out.piedra, why).toBe('completed');
  expect(out.galgas, why).toBe('completed');
  expect(out.galgasPhase, 'the galgas stand after the work turn').toBe('galgas');
  expect(out.huayna, 'Huayna Pucará was not held after real move orders').toBe('completed');
  expect(out.curi, 'Curi Paucar survived the hold').not.toBe('failed');
  expect(out.maiz, 'the court cargo did not open after the fortress').toBe('activo');
  expect(out.phase, 'the cargo is being made up when Act III opens').toBe('carga');
  expect(out.huida, 'the flight opened before the evacuation').toBe('pendiente');
  expect(out.ended).toBe(false);
  expect(errors).toEqual([]);
});
