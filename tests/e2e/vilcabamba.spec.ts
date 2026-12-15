import { test, expect } from '@playwright/test';
import { startMission } from './mission-start';
import { installHeritageClick } from './heritage';
import { installCampaignBot, type CampaignBotWindow } from './campaignBot';

/**
 * Vilcabamba 1572: the parapet is raised from its field card in two work turns paid from the depot,
 * the galgas are released on the column, and the pucará is held with ordinary move orders. The economy
 * is topped up here (the gather-and-store play is campaign-playtest.spec's job); the turns, the strike
 * and the tactical holds are the mechanics under test.
 */
test('m_vilcabamba raises the galgas from the depot and holds Huayna Pucará with real orders', async ({ page }) => {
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
    const garrison = () =>
      own()
        .filter(
          (u) =>
            (u.kind === 'inca_warrior' || u.kind === 'soldier' || u.kind === 'inca_slinger') && u.tag !== 'curi_paucar',
        )
        .map((u) => u.id);
    const workers = own('worker').map((u) => u.id);
    const point = (id: string) =>
      g.resolveMissionPoint(m.def.objectives.find((o: any) => o.id === id).pos) as { x: number; z: number };
    const attackMove = (ids: number[], target: { x: number; z: number }) => {
      if (ids.length)
        g.executeCommand({ kind: 'order', unitIds: ids, order: { kind: 'attack_move', target }, clear: true }, false);
    };
    const runUntil = (id: string, cap: number, each?: () => void, step = 2) => {
      let waited = 0;
      while (m.getObjectiveState(id) !== 'completed' && waited < cap && !m.ended) {
        each?.();
        bot.run(step);
        waited += step;
      }
      return m.getObjectiveState(id) as string;
    };
    const fort = point('a2_huayna');
    const access = point('a2_acceso');
    const galgas = point('a1_galgas_obras');

    // The pucará is not held before the works: the act waits for the galgas.
    bot.move(garrison(), fort.x, fort.z);
    bot.run(30);
    const early = m.getObjectiveState('a2_huayna') as string;

    // Act I: the depot is stocked, the workers climb, and the two turns are called from the card.
    g.players[0].resources.stone += 300;
    g.players[0].resources.wood += 90;
    g.players[0].resources.food += 300;
    bot.move(workers, galgas.x, galgas.z);
    bot.run(2);
    const piedra = m.getObjectiveState('a1_piedra') as string;
    bot.visit('vilcabamba_galgas', 'Alzar el parapeto');
    attackMove(garrison(), galgas);
    const obras = runUntil('a1_galgas_obras', 90, () => attackMove(garrison(), galgas));
    bot.visit('vilcabamba_galgas', 'Subir las galgas');
    const galgasDone = runUntil(
      'a1_galgas',
      90,
      () => {
        bot.move(workers, galgas.x, galgas.z);
        attackMove(garrison(), { x: galgas.x, z: galgas.z - 6 });
      },
      3,
    );
    const galgasPhase = g.sitePhase as string;

    // Act II: clear the access, release the boulders, hold the fort, withdraw to the south gate.
    attackMove(garrison(), access);
    const acceso = runUntil('a2_acceso', 150, () => attackMove(garrison(), access), 3);
    bot.move(workers, galgas.x, galgas.z);
    const soltar = runUntil('a2_soltar', 90, () => bot.move(workers, galgas.x, galgas.z), 3);
    attackMove(garrison(), fort);
    const huayna = runUntil('a2_huayna', 240, () => attackMove(garrison(), fort), 4);
    const gate = point('a2_repliegue');
    bot.move(
      [
        ...garrison(),
        ...own()
          .filter((u) => u.tag === 'curi_paucar')
          .map((u) => u.id),
      ],
      gate.x,
      gate.z,
    );
    const repliegue = runUntil('a2_repliegue', 90, () => bot.move(garrison(), gate.x, gate.z), 3);

    return {
      early,
      piedra,
      obras,
      galgas: galgasDone,
      galgasPhase,
      acceso,
      soltar,
      huayna,
      repliegue,
      viveres: m.getObjectiveState('a3_viveres') as string,
      huida: m.getObjectiveState('a4_huida') as string,
      curi: m.getObjectiveState('obj_curi') as string,
      phase: g.sitePhase as string,
      ended: m.ended as boolean,
    };
  });

  const why = JSON.stringify(out);
  expect(out.early, 'the pucará waits for the galgas').toBe('pendiente');
  expect(out.piedra, why).toBe('completed');
  expect(out.obras, why).toBe('completed');
  expect(out.galgas, why).toBe('completed');
  expect(out.galgasPhase, 'the galgas stand after the second work turn').toBe('galgas');
  expect(out.acceso, why).toBe('completed');
  expect(out.soltar, why).toBe('completed');
  expect(out.huayna, 'Huayna Pucará was not held after real move orders').toBe('completed');
  expect(out.repliegue, why).toBe('completed');
  expect(out.curi, 'Curi Paucar survived').not.toBe('failed');
  expect(out.viveres, 'the court cargo did not open after the pucará').toBe('activo');
  expect(out.phase, 'the cargo ramada stands when Act III opens').toBe('carga');
  expect(out.huida, 'the flight opened before the evacuation').toBe('pendiente');
  expect(out.ended).toBe(false);
  expect(errors).toEqual([]);
});

/**
 * Vilcabamba is a withdrawal: losing the camp must not end it while the court still has people who
 * can continue the resistance. Only losing every unit does.
 */
test('m_vilcabamba survives the loss of its camp while the court still has units', async ({ page }) => {
  test.setTimeout(120_000);
  await installCampaignBot(page);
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
    const center = [...g.buildings.values()].find((b: any) => b.owner === 0 && b.kind === 'center') as any;
    center.takeDamage(100000, -1);
    bot.run(3);
    const afterCamp = {
      ended: g.mission.ended as boolean,
      units: [...g.units.values()].filter((u: any) => u.owner === 0 && !u.dead).length,
    };
    for (const unit of [...g.units.values()] as any[]) if (unit.owner === 0 && !unit.dead) unit.takeDamage(100000, -1);
    bot.run(3);
    return { afterCamp, afterUnits: { ended: g.mission.ended as boolean, won: g.mission.won as boolean | null } };
  });
  expect(out.afterCamp.units, 'the court still had units').toBeGreaterThan(0);
  expect(out.afterCamp.ended, 'the camp is not the court').toBe(false);
  expect(out.afterUnits.ended, 'losing every unit ends it').toBe(true);
  expect(out.afterUnits.won).toBe(false);
});
