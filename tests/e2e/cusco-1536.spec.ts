import { test, expect } from '@playwright/test';
import { startMission } from './mission-start';
import { installCampaignBot, type CampaignBotWindow } from './campaignBot';

/**
 * Cusco 1536: the army's qollqas are raised from the depot's store, and Sacsayhuamán is then taken with
 * ordinary move orders. The store is topped up (the economy is the four-act playtest's job,
 * campaign-playtest.spec); the depot, the qollqa work turn and the Sacsayhuamán occupation run through
 * the ordinary command layer.
 */
test('m_cusco_1536 raises the qollqas, takes Sacsayhuamán and loses it by the documented withdrawal', async ({
  page,
}) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await installCampaignBot(page);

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
    const state = (id: string) => m.getObjectiveState(id) as string;
    const workers = own('worker');
    const army = own()
      .filter((u) => u.kind !== 'worker' && u.kind !== 'scout' && u.tag !== 'manco_inca')
      .map((u) => u.id);
    const scout = own('scout')[0];
    const sacsay = m.getObjectiveAnchor('a2_sacsay') as { x: number; z: number };
    const qollqas = m.getObjectiveAnchor('a1_qollqas') as { x: number; z: number };
    const crossing = m.getObjectiveAnchor('a1_explorar') as { x: number; z: number };
    const rally = m.getObjectiveAnchor('a2_repliegue') as { x: number; z: number };
    if (workers.length < 4 || army.length < 6 || !scout) return { setup: false };

    // The army on the fortress during Act I does not take it: the act waits for the qollqas.
    bot.move(army, sacsay.x, sacsay.z);
    bot.run(60);
    const early = state('a2_sacsay');

    // The depot, then the store the works draw from (topped up: the playtest gathers it).
    const spot = g.findFreeSpot(86, 164, 2);
    g.executeCommand({ kind: 'place', building: 'mill', x: spot.x, z: spot.z });
    const depot = [...g.buildings.values()].find((b: any) => b.owner === 0 && b.kind === 'mill' && !b.dead) as any;
    bot.build([workers[0].id], depot.id);
    bot.run(30);
    g.players[0].resources.food += 500;
    g.players[0].resources.stone += 400;
    g.players[0].resources.wood += 300;
    bot.move([scout.id], crossing.x, crossing.z);
    bot.run(20);
    const depotState = state('a1_deposito');
    const explored = state('a1_explorar');

    // The qollqa turn: started from its card, the crew on the terrace, the depot paying the materials.
    bot.move(
      workers.map((u) => u.id),
      qollqas.x,
      qollqas.z,
    );
    let waited = 0;
    while (state('a1_qollqas') !== 'activo' && waited < 40) {
      const call = m.callableAt('cusco_qollqas')[0];
      if (call?.ready) m.activateObjective(call.def.id);
      bot.run(2);
      waited += 2;
    }
    waited = 0;
    while (state('a1_qollqas') !== 'completed' && waited < 90) {
      bot.move(
        workers.filter((u) => !u.dead).map((u) => u.id),
        qollqas.x,
        qollqas.z,
      );
      bot.run(2);
      waited += 2;
    }
    const qollqasDone = state('a1_qollqas');
    const qollqasPhase = g.sitePhase as string;

    // Act II: the army climbs the fortress road and holds the shoulder against the picket.
    const foot = m.getObjectiveAnchor('a2_marcha') as { x: number; z: number };
    bot.move(army, foot.x, foot.z);
    bot.run(20);
    waited = 0;
    while (state('a2_sacsay') !== 'completed' && waited < 180 && !m.ended) {
      g.executeCommand(
        {
          kind: 'order',
          unitIds: own()
            .filter((u) => u.kind !== 'worker' && u.kind !== 'scout' && u.tag !== 'manco_inca')
            .map((u) => u.id),
          order: { kind: 'attack_move', target: sacsay },
          clear: true,
        },
        false,
      );
      bot.run(5);
      waited += 5;
    }
    const sacsayDone = state('a2_sacsay');

    // The documented recovery: the garrison withdraws and the Spanish return to the fortress.
    const keep = own().filter((u) => u.kind !== 'worker' && u.kind !== 'scout' && u.tag !== 'manco_inca');
    bot.move(
      keep.slice(0, 4).map((u) => u.id),
      rally.x,
      rally.z,
    );
    waited = 0;
    while (state('a2_repliegue') !== 'completed' && waited < 90) {
      bot.move(
        keep
          .slice(0, 4)
          .filter((u) => !u.dead)
          .map((u) => u.id),
        rally.x,
        rally.z,
      );
      bot.run(3);
      waited += 3;
    }
    return {
      setup: true,
      early,
      depotState,
      explored,
      qollqasDone,
      qollqasPhase,
      sacsayDone,
      repliegue: state('a2_repliegue'),
      phase: g.sitePhase as string,
      pircas: state('a3_acopio'),
      pircaTurn: state('a3_pircas'),
      pircaCard: m.callableAt('cusco_pircas')[0]?.ready ?? false,
      ended: m.ended as boolean,
    };
  });

  const why = JSON.stringify(out);
  expect(out.setup, why).toBe(true);
  expect(out.early, 'the fortress waits for the qollqas').toBe('pendiente');
  expect(out.depotState, why).toBe('completed');
  expect(out.explored, why).toBe('completed');
  expect(out.qollqasDone, why).toBe('completed');
  expect(out.qollqasPhase, 'the qollqas stand after the work turn').toBe('qollqas');
  expect(out.sacsayDone, 'Sacsayhuamán was not held after real move orders').toBe('completed');
  expect(out.repliegue, why).toBe('completed');
  expect(out.phase, 'the barricades are traced after the withdrawal').toBe('pircas_obras');
  expect(['activo', 'completed'], 'the siege works open after the fortress').toContain(out.pircas);
  // The stockpile arms the card; the turn itself is the player's call, never automatic.
  expect(out.pircaTurn, 'the pirca work waits for its card').toBe('pendiente');
  expect(out.pircaCard, 'the pirca card is ready once the store is full').toBe(true);
  expect(out.ended).toBe(false);
  expect(errors).toEqual([]);
});
