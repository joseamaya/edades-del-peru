import { test, expect } from '@playwright/test';
import {
  TAMBOTOCO_HUANAYPATA,
  TAMBOTOCO_INTAKE,
  TAMBOTOCO_SAUASERAY,
  TAMBOTOCO_OUTLET,
  TAMBOTOCO_SECOND_SECTOR,
} from '../../src/campaign/defs/missions/m_tambotoco';
import type { HeritageBuildingId } from '../../src/model/defs/heritage';
import { installHeritageClick, type HeritageClickWindow } from './heritage';
import { installCampaignBot, type CampaignBotWindow } from './campaignBot';

/** Caral's Act III and IV objective ids, used by the real-command playtest. */
const CARAL_ACTS_III_IV = [
  'a3_acopio',
  'a3_shicras',
  'a3_obra_terreno',
  'a3_obra_relleno',
  'a3_entierro',
  'a3_obra_muros',
  'a3_planificacion',
  'a3_complejo_central',
  'a3_complejo_quarry',
  'a3_complejo_lesser',
  'a3_complejo_gallery',
  'a3_complejo_huanca',
  'a3_viviendas',
  'a3_fuego',
  'a3_feria',
  'a4_sellar',
  'a4_partida',
] as const;

// The PR `campaign` job runs this file in four CI shards. The `slow` project is not fullyParallel,
// so Playwright would shard it by file and hand all of it to shard 1 (~14 min, the rest idle).
// Parallel mode lets it shard test by test; the tests share no state. Each shard takes four
// consecutive tests, so the order below groups them into four runs of ~3.5 min each on CI
// (from PR #763's timings): keep that balance in mind when adding or moving a playtest.
test.describe.configure({ mode: 'parallel' });

/**
 * Caral is the campaign's gold standard: this plays its four acts through the ordinary command layer
 * (build, gather and move orders, the canal gate and the Pyramid Mayor card's «Iniciar construcción»)
 * instead of satisfying objectives or spawning finished buildings directly. The stone and fibre for the
 * works reach the communal store only by gathering. A small bot re-assigns idle workers to whatever the
 * current act needs.
 */
test('plays m1 Caral with real construction and gathering, without objective cheats', async ({ page }) => {
  test.setTimeout(420_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/?mission=m1_caral&seed=777&fog=0&low=1&noloop=1');
  const overlay = page.locator('.ed-overlay', { hasText: 'La Ciudad Sagrada' });
  await expect(overlay).toBeVisible({ timeout: 30_000 });
  await overlay.getByRole('button', { name: /COMENZAR MISIÓN/ }).click();
  await overlay.waitFor({ state: 'detached', timeout: 15_000 });
  await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });

  const out = await page.evaluate((act3Ids: readonly string[]) => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    const res = g.players[0].resources;
    const state = (id: string) => m.getObjectiveState(id) as string;
    const active = (id: string) => state(id) === 'activo';
    const workers = () =>
      [...g.units.values()].filter((u: any) => u.owner === 0 && u.kind === 'worker' && !u.dead) as any[];
    const scout = [...g.units.values()].find((u: any) => u.owner === 0 && u.kind === 'scout' && !u.dead) as any;
    const center = [...g.buildings.values()].find((b: any) => b.owner === 0 && b.kind === 'center') as any;
    if (!center || workers().length < 3 || !scout) return { setup: false };

    const order = (unit: any, o: any) =>
      g.executeCommand({ kind: 'order', unitIds: [unit.id], order: o, clear: true }, false);
    const nearest = (from: any, filter: (n: any) => boolean) =>
      ([...g.resourceNodes.values()].filter((n: any) => !n.dead && filter(n)) as any[]).sort(
        (a, b) => Math.hypot(a.pos.x - from.x, a.pos.z - from.z) - Math.hypot(b.pos.x - from.x, b.pos.z - from.z),
      )[0];
    const placed = new Map<string, any[]>();
    const place = (kind: string, at: { x: number; z: number }, builder: any): any => {
      const spot = g.findFreeSpot(
        at.x,
        at.z,
        kind === 'farm' ? 3 : 2,
        kind === 'house' || kind === 'fire_altar' ? kind : undefined,
      );
      if (!spot || !g.executeCommand({ kind: 'place', building: kind, x: spot.x, z: spot.z })) return null;
      const b = [...g.buildings.values()].find(
        (c: any) => c.owner === 0 && c.kind === kind && !c.dead && c.pos.x === spot.x && c.pos.z === spot.z,
      ) as any;
      if (!b) return null;
      placed.set(kind, [...(placed.get(kind) ?? []), b]);
      order(builder, { kind: 'build', entityId: b.id });
      return b;
    };
    const site = g.resolveMissionPoint({ ref: 'site', dx: 0, dz: 0 });
    const canal = g.canalSite;
    const gatherFrom = (unit: any, kind: string) => {
      const node = nearest(unit.pos, (n) => n.kind === kind);
      if (node) order(unit, { kind: 'gather', entityId: node.id });
    };
    const idle = (u: any) => u.orderQueue.length === 0;
    const crew: any[] = [];
    let cards = 0;
    let starts = 0;
    let startedEarly = false;
    let mayorBeforeWorks = false;
    const complexes = [
      'caral_pyramid_central',
      'caral_pyramid_quarry',
      'caral_pyramid_lesser',
      'caral_pyramid_gallery',
      'caral_pyramid_huanca',
    ];
    const complexTurns = complexes.map((id) => `a3_${id.replace('caral_pyramid_', 'complejo_')}`);
    const turns = [
      'a1_huaca_obra',
      'a3_obra_terreno',
      'a3_obra_relleno',
      // The crew stays at the works while the priest buries the stage.
      'a3_entierro',
      'a3_obra_muros',
      ...complexTurns,
      'a3_fuego',
      'a4_sellar',
    ];
    let complexStarts = 0;
    const fairLog: Record<string, number> = {};
    let caralHouses = 0;
    const works = m.def.objectives.filter((o: any) => o.consume?.materials);
    const stock = m.def.objectives.find((o: any) => o.id === 'a3_acopio').stockpile;
    /** Stone and fibre the store still needs: the stockpile first, then whatever the turns left to do take. */
    const needOf = (resource: string): number => {
      if (state('a3_acopio') !== 'completed') return stock[resource] ?? 0;
      const houses = resource === 'wood' && state('a3_viviendas') !== 'completed' ? 30 * (6 - caralHouses) : 0;
      return (
        houses +
        works
          .filter((o: any) => state(o.id) !== 'completed')
          .reduce((sum: number, o: any) => sum + (o.consume.materials[resource] ?? 0), 0)
      );
    };

    const think = () => {
      const card = document.querySelector<HTMLElement>('.ed-mission-card');
      if (card) {
        card.click();
        cards++;
      }
      const ws = workers();
      if (res.food >= 50 && ws.length < 9 && center.productionQueue?.length === 0) {
        g.executeCommand({ kind: 'train', buildingId: center.id, unit: 'worker' }, false);
      }
      if (active('a1_vivienda') && !placed.get('house'))
        place('house', { x: center.pos.x + 10, z: center.pos.z }, ws[0]);
      if (active('a1_valle') && idle(scout)) {
        const p = m.getObjectiveAnchor('a1_valle');
        order(scout, { kind: 'move', target: { x: p.x, z: p.z } });
      }
      if (active('a2_campos') && (placed.get('farm')?.length ?? 0) < 2) {
        place('farm', { x: canal.x + 6, z: canal.z + 6 }, ws[0]);
        place('farm', { x: canal.x - 6, z: canal.z + 8 }, ws[1]);
      }
      if (active('a2_canal') && !g.isCanalOpen()) g.toggleCanal();
      if (active('a2_troje') && !placed.get('mill')) place('mill', { x: canal.x, z: canal.z + 16 }, ws[2]);
      const mill = placed.get('mill')?.[0];
      if (active('a2_redes') && mill?.constructionComplete && mill.researchQueue.length === 0) {
        g.executeCommand({ kind: 'research', buildingId: mill.id, tech: 'cotton_nets' }, false);
      }
      // A second communal store by the quarries east of Caral Alto, as a player would, so the stone haul is short.
      if (active('a3_acopio') && (placed.get('mill')?.length ?? 0) < 2) place('mill', { x: 266, z: 47 }, ws[3]);
      const building = ws.filter((u) => u.orderQueue[0]?.kind === 'build');
      // The card's «Iniciar construcción» command: only offered, and only pressed, once the store is full.
      const start = m.callableAt('caral_pyramid_mayor')[0];
      if (start?.ready && state('a3_acopio') !== 'completed') startedEarly = true;
      if (start?.ready && m.activateObjective(start.def.id)) starts++;
      // The shicra fill needs its technique, researched at a communal store.
      const store = (placed.get('mill') ?? []).find((b) => b.constructionComplete && !b.dead);
      if (
        active('a3_shicras') &&
        store &&
        store.researchQueue.length === 0 &&
        !g.players[0].techs.has('caral_shicras')
      ) {
        g.executeCommand({ kind: 'research', buildingId: store.id, tech: 'caral_shicras' }, false);
      }
      // The smaller complexes are planned first, with a clay model researched at the communal precinct; a
      // player who knows it researches it once the shicras are done, before the Mayor's walls stand.
      const precinct = [...g.buildings.values()].find(
        (b: any) => b.owner === 0 && b.kind === 'center' && b.constructionComplete && !b.dead,
      ) as any;
      if (
        (active('a3_planificacion') || state('a3_obra_relleno') === 'completed') &&
        precinct &&
        precinct.researchQueue.length === 0 &&
        !g.players[0].techs.has('caral_planning')
      ) {
        g.executeCommand({ kind: 'research', buildingId: precinct.id, tech: 'caral_planning' }, false);
      }
      // After the Mayor, each smaller complex from its own card, one at a time.
      if (!complexTurns.some(active)) {
        for (const id of complexes) {
          const call = m.callableAt(id)[0];
          if (call?.ready && m.activateObjective(call.def.id)) {
            complexStarts++;
            break;
          }
        }
      }
      // The families' houses, in the periphery's residential sector.
      if (active('a3_viviendas') && caralHouses < 6) {
        const builder = ws.find((u) => !crew.includes(u) && u.orderQueue[0]?.kind !== 'build');
        if (builder && place('house', { x: 152, z: 120 + caralHouses * 9 }, builder)) caralHouses++;
      }
      // Act I's «Ampliar la huaca» on the Huaca de los Ídolos, once its cane and food are gathered.
      const huaca = m.callableAt('aspero_huaca_idolos')[0];
      if (huaca?.ready) m.activateObjective(huaca.def.id);
      // Before the works the site is in 'aspero' (Áspero's Huaca not yet enlarged) or 'terrace' (empty terrace).
      if (state('a3_obra_terreno') === 'pendiente' && !['aspero', 'terrace'].includes(g.sitePhase)) {
        mayorBeforeWorks = true;
      }
      if (active('a4_partida')) {
        const p = m.getObjectiveAnchor('a4_partida');
        for (const u of ws) if (idle(u) || u.orderQueue[0]?.kind !== 'move') order(u, { kind: 'move', target: p });
        return;
      }
      // The rites need a priest: as act III opens a worker raises a
      // sacred-fire altar in the residential sector, the altar trains one priest, and it stands at the works for
      // the stage burial, the fire and the sealing.
      if (state('a3_acopio') !== 'pendiente' && !placed.get('fire_altar')) {
        const builder = ws.find((u) => !crew.includes(u) && u.orderQueue[0]?.kind !== 'build');
        // In the periphery's residential sector, beyond the families' houses.
        if (builder) place('fire_altar', { x: 152, z: 168 }, builder);
      }
      // The works crew can take the altar's builder away: put another worker back on it.
      const altarSite = placed.get('fire_altar')?.[0];
      if (altarSite && !altarSite.constructionComplete && !altarSite.dead) {
        const onIt = ws.some((u) => u.orderQueue[0]?.kind === 'build' && u.orderQueue[0].entityId === altarSite.id);
        const builder = ws.find((u) => !crew.includes(u) && u.orderQueue[0]?.kind !== 'build');
        if (!onIt && builder) order(builder, { kind: 'build', entityId: altarSite.id });
      }
      const altar = (placed.get('fire_altar') ?? []).find((b) => b.constructionComplete && !b.dead);
      const priest = [...g.units.values()].find((u: any) => u.owner === 0 && u.kind === 'priest' && !u.dead) as any;
      if (!priest && altar && altar.productionQueue.length === 0 && res.food >= 80 && res.wood >= 30) {
        g.executeCommand({ kind: 'train', buildingId: altar.id, unit: 'priest' }, false);
      }
      if (priest && state('a3_obra_relleno') === 'completed') {
        if (Math.hypot(priest.pos.x - site.x, priest.pos.z - site.z) > 8 && priest.orderQueue[0]?.kind !== 'move') {
          order(priest, { kind: 'move', target: { x: site.x + 2, z: site.z + 2 } });
        }
      }
      // The interregional fair needs two merchants of the communal store, which Intercambio Interregional (at
      // the precinct) unlocks: a player who sees the city near done prepares them while the complexes rise.
      const techs = g.players[0].techs;
      if (complexStarts > 0 && !techs.has('caral_trade') && precinct && precinct.researchQueue.length === 0) {
        g.executeCommand({ kind: 'research', buildingId: precinct.id, tech: 'caral_trade' }, false);
      }
      const merchants = [...g.units.values()].filter(
        (u: any) => u.owner === 0 && u.kind === 'merchant' && !u.dead,
      ) as any[];
      const queued = (placed.get('mill') ?? []).reduce(
        (sum: number, b: any) => sum + (b.productionQueue ?? []).filter((q: any) => q.unit === 'merchant').length,
        0,
      );
      if (techs.has('caral_trade')) fairLog.trade ??= Math.round(t);
      if (merchants.length) fairLog[`merchants${merchants.length}`] ??= Math.round(t);
      if (active('a3_feria')) fairLog.active ??= Math.round(t);
      // One merchant per communal store, so both are ready together.
      if (techs.has('caral_trade')) {
        let missing = 2 - merchants.length - queued;
        for (const b of placed.get('mill') ?? []) {
          if (missing <= 0) break;
          if (!b.constructionComplete || b.dead || b.productionQueue.length > 0) continue;
          if (g.executeCommand({ kind: 'train', buildingId: b.id, unit: 'merchant' }, false)) missing--;
        }
      }
      if (active('a3_feria')) {
        const fair = m.getObjectiveAnchor('a3_feria');
        for (const u of merchants)
          if (Math.hypot(u.pos.x - fair.x, u.pos.z - fair.z) > 8 && u.orderQueue[0]?.kind !== 'move')
            order(u, { kind: 'move', target: { x: fair.x, z: fair.z } });
      }
      // The works crew: three workers stand at the works (the Huaca in act I, the Pyramid Mayor later).
      const turn = turns.find(active);
      if (turn) {
        const at = turn === 'a1_huaca_obra' || complexTurns.includes(turn) ? m.getObjectiveAnchor(turn) : site;
        for (const u of ws) if (crew.length < 3 && !crew.includes(u) && !building.includes(u)) crew.push(u);
        for (const u of crew)
          if (!u.dead && (idle(u) || Math.hypot(u.pos.x - at.x, u.pos.z - at.z) > 8)) {
            if (u.orderQueue[0]?.kind !== 'move') order(u, { kind: 'move', target: { x: at.x, z: at.z } });
          }
      } else crew.length = 0;
      const act3 = act3Ids.some((id) => state(id) !== 'pendiente');
      const shortOf = (resource: string) => act3 && res[resource] < needOf(resource);
      // The planning research costs fibre too: keep some cutters on it until it is researched.
      const planningWood =
        state('a3_obra_relleno') === 'completed' && !g.players[0].techs.has('caral_planning') && res.wood < 100;
      // So does Intercambio Interregional, which the fair's merchants need.
      const tradeWood = complexStarts > 0 && !g.players[0].techs.has('caral_trade') && res.wood < 100;
      // The fair's merchants and its anchoveta come out of the food store: keep fishers on it once the city
      // is in use, or the works' wood and stone take every hand.
      const fairFood = state('a3_fuego') === 'completed' && state('a3_feria') !== 'completed' && res.food < 150;
      const needKind = fairFood
        ? 'fishing'
        : planningWood || tradeWood
          ? 'tree'
          : shortOf('stone')
            ? 'well'
            : shortOf('wood')
              ? 'tree'
              : null;
      const farms = (placed.get('farm') ?? []).filter((f) => f.constructionComplete && !f.dead);
      for (const u of ws) {
        if (crew.includes(u) || building.includes(u) || !idle(u)) continue;
        if (needKind) gatherFrom(u, needKind);
        else if (farms.length && ws.indexOf(u) % 2 === 0) order(u, { kind: 'gather', entityId: farms[0].id });
        else gatherFrom(u, 'fishing');
      }
      // A worker that returns to its old resource after a build no longer frees up for the store's
      // shortfall (issue 381); keep three workers on it, as a player would.
      if (needKind) {
        const onNeed = (u: any) => {
          const id = u.orderQueue[0]?.entityId;
          return id !== undefined && g.resourceNodes.get(id)?.kind === needKind;
        };
        if (ws.filter(onNeed).length < 3) {
          const spare = ws.find(
            (u) => !crew.includes(u) && !building.includes(u) && !onNeed(u) && u.orderQueue[0]?.kind === 'gather',
          );
          if (spare) gatherFrom(spare, needKind);
        }
      }
    };

    const dt = 1 / 20;
    let t = 0;
    let idleCarriers = 0;
    const idleLog: string[] = [];
    const doneAt: Record<string, number> = {};
    let parked = false;
    for (let i = 0; i < Math.ceil(2100 / dt) && !m.ended; i++) {
      if (i % 20 === 0) {
        think();
        for (const o of m.def.objectives)
          if (doneAt[o.id] === undefined && m.getObjectiveState(o.id) === 'completed')
            doneAt[o.id] = Math.round(t / 6) / 10;
      }
      g.update(dt, t);
      t += dt;
      // Act IV parks the community on the beach on purpose; that is not an idle carrier.
      parked = parked || active('a4_partida');
      if (parked) continue;
      for (const u of g.units.values()) {
        // The crew stands on site for the works, not an economy worker.
        if (crew.includes(u) || u.owner !== 0 || u.kind !== 'worker' || u.dead || u.orderQueue.length > 0) continue;
        const carry = u.gatherCarry.food + u.gatherCarry.wood + u.gatherCarry.silver + u.gatherCarry.stone;
        if (carry > 0) {
          idleCarriers++;
          if (idleLog.length < 6)
            idleLog.push(
              `${Math.round(t)}s #${u.id} (${u.pos.x.toFixed(0)},${u.pos.z.toFixed(0)}) ${JSON.stringify(u.gatherCarry)} last=${u.lastGather?.kind ?? '-'}`,
            );
        }
      }
    }
    return {
      setup: true,
      minutes: Math.round(t / 6) / 10,
      cards,
      starts,
      complexStarts,
      startedEarly,
      mayorBeforeWorks,
      idleCarriers,
      idleLog,
      doneAt,
      fairLog,
      rites: (() => {
        const altar = placed.get('fire_altar')?.[0];
        const priest = [...g.units.values()].find((u: any) => u.owner === 0 && u.kind === 'priest' && !u.dead) as any;
        return {
          altar: altar
            ? { done: altar.constructionComplete, x: altar.pos.x, z: altar.pos.z, queue: altar.productionQueue.length }
            : null,
          priest: priest ? { x: priest.pos.x, z: priest.pos.z, order: priest.orderQueue[0]?.kind ?? null } : null,
        };
      })(),
      phase: g.sitePhase,
      environment: { ...g.environment },
      droughtTarget: g.environmentTargets?.drought ?? 0,
      won: m.won as boolean | null,
      ended: m.ended as boolean,
      resources: { ...res },
      objectives: Object.fromEntries(m.def.objectives.map((o: any) => [o.id, state(o.id)])),
    };
  }, CARAL_ACTS_III_IV);

  expect(out.setup, 'Caral playtest could not set up its base').toBe(true);
  test.info().annotations.push({ type: 'caral-bot', description: `${out.minutes} min` });
  expect(out.ended, JSON.stringify(out)).toBe(true);
  expect(out.won, JSON.stringify(out)).toBe(true);
  for (const id of [
    'a1_pesca',
    'a1_vivienda',
    'a1_huaca_acopio',
    'a1_huaca_obra',
    'a1_valle',
    'a2_campos',
    'a2_canal',
    'a2_troje',
    'a2_redes',
    'a2_excedente',
  ]) {
    expect(out.objectives[id], id).toBe('completed');
  }
  for (const id of CARAL_ACTS_III_IV) {
    expect(out.objectives[id], id).toBe('completed');
  }
  expect(out.cards, 'acts II-IV open with a chapter card').toBe(3);
  expect(out.startedEarly, 'the start command is not offered before the store holds the materials').toBe(false);
  expect(out.starts, 'the player starts the works once, from the pyramid card').toBe(1);
  expect(out.complexStarts, 'each smaller complex is started from its own card').toBe(5);
  expect(out.mayorBeforeWorks, 'nothing of the Pyramid Mayor stands before the works start').toBe(false);
  expect(out.idleCarriers, `no worker stands idle holding a load: ${out.idleLog.join(' | ')}`).toBe(0);
  // Act IV seals the pyramid before the community leaves.
  expect(out.phase).toBe('sealed');
  // The winter flood greens the valley in act II; act IV starts the drought. Its 40 s visual ramp can still
  // be running when the match ends, so assert the event plus an in-progress level instead of a full ramp.
  expect(out.environment.wet_season).toBe(1);
  expect(out.droughtTarget, 'act IV starts the drought event').toBe(1);
  expect(out.environment.drought).toBeGreaterThan(0);
  // Target length of the model mission (docs/design/caral-model-mission.md): roughly 30-40 minutes for a
  // learning player. The bot is faster (it staffs the store's shortfall itself) and needs ~17 min with
  // the Caral speed scale (0.5) and Act I's real fishing count (issue 378): lock the pacing so a reverted
  // scale or a shortened mission fails.
  expect(out.minutes, JSON.stringify(out)).toBeGreaterThan(15);
  // A bot plays faster than a person: under the 30–40 min target's middle (the rites, the stage burial and the
  // planning research put it near 30).
  expect(out.minutes, JSON.stringify(out)).toBeLessThan(35);
  expect(errors).toEqual([]);
});

test('plays Los hijos de Tambotoco in four acts: the tambo, Huanacaure, the valley and Inticancha', async ({
  page,
}) => {
  test.setTimeout(420_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await installCampaignBot(page);
  await installHeritageClick(page);
  await page.goto('/?mission=m_tambotoco&seed=777&fog=0&low=1&noloop=1&intro=0');
  await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });
  const overlay = page.locator('.ed-overlay', { hasText: 'Los hijos de Tambotoco' });
  await overlay.getByRole('button', { name: /COMENZAR MISIÓN/ }).click();
  await overlay.waitFor({ state: 'detached', timeout: 15_000 });
  const points = {
    sauaseray: TAMBOTOCO_SAUASERAY,
    outlet: TAMBOTOCO_OUTLET,
    huanaypata: TAMBOTOCO_HUANAYPATA,
    intake: TAMBOTOCO_INTAKE,
    second: TAMBOTOCO_SECOND_SECTOR,
  };
  const out = await page.evaluate((points) => {
    const g = (window as unknown as { game: any }).game;
    const bot = (window as unknown as CampaignBotWindow).__campaignBot;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    const clickHeritage = (id: HeritageBuildingId, labelSource: string) =>
      (window as unknown as HeritageClickWindow).__heritageClick(id, labelSource);
    const res = () => g.players[0].resources;
    const order = (unitIds: number[], o: any) =>
      unitIds.length && g.executeCommand({ kind: 'order', unitIds, order: o, clear: true }, false);
    const workerUnits = () =>
      [...g.units.values()].filter((u: any) => u.owner === 0 && u.kind === 'worker' && !u.dead) as any[];
    const workers = () => workerUnits().map((u) => u.id);
    const army = () =>
      [...g.units.values()].filter((u: any) => u.owner === 0 && !u.dead && u.kind !== 'worker').map((u: any) => u.id);
    const point = (id: string) => {
      const objective = m.def.objectives.find((o: any) => o.id === id);
      if (!objective) throw new Error(`missing objective ${id}: ${m.def.objectives.map((o: any) => o.id).join(',')}`);
      return g.resolveMissionPoint(objective.pos) as { x: number; z: number };
    };
    const marks: Record<string, number> = {};
    const runUntil = (objectiveId: string, cap: number, each?: () => void, step = 2) => {
      let waited = 0;
      while (bot.state(objectiveId) !== 'completed' && waited < cap && !bot.ended()) {
        each?.();
        bot.run(step);
        waited += step;
      }
      marks[objectiveId] = Math.round(bot.time());
      return bot.state(objectiveId);
    };
    const placeNear = (kind: string, x: number, z: number) => {
      for (const [ox, oz] of [
        [0, 0],
        [4, 0],
        [-4, 0],
        [0, 4],
        [0, -4],
        [7, 7],
        [-7, -7],
        [9, -5],
      ]) {
        const placed = g.placeBuilding(kind, x + ox, z + oz);
        if (placed) return placed;
      }
      return null;
    };
    const raise = (kind: string, x: number, z: number, objectiveId?: string) => {
      const b = placeNear(kind, x, z);
      if (b) order(workers(), { kind: 'build', entityId: b.id });
      let wait = 0;
      while (b && !b.constructionComplete && !b.dead && wait < 90 && !bot.ended()) {
        bot.run(2);
        wait += 2;
      }
      if (objectiveId) marks[objectiveId] = Math.round(bot.time());
      return b;
    };
    // Once the party has fields, its maize comes from them: the valley's game is thin and what is left of
    // it lies under the alcabizas' guard.
    const fields: any[] = [];
    const mine = (resource: string, near: { x: number; z: number }, kind?: string) => {
      const sown = fields.filter((f) => !f.dead && f.constructionComplete);
      let turn = 0;
      for (const u of workerUnits()) {
        if (u.orderQueue.length > 0) continue;
        if (resource === 'food' && !kind && sown.length) {
          order([u.id], { kind: 'gather', entityId: sown[turn++ % sown.length].id });
          continue;
        }
        const node = ([...g.resourceNodes.values()] as any[])
          .filter((n) => !n.dead && !n.depleted && n.resource === resource && (!kind || n.kind === kind))
          .sort(
            (a, b) => Math.hypot(a.pos.x - near.x, a.pos.z - near.z) - Math.hypot(b.pos.x - near.x, b.pos.z - near.z),
          )[0];
        if (node) order([u.id], { kind: 'gather', entityId: node.id });
      }
    };
    const stockUp = (resource: string, amount: number, cap: number, near: { x: number; z: number }) => {
      let wait = 0;
      while (res()[resource] < amount && wait < cap && !bot.ended()) {
        mine(resource, near);
        bot.run(3);
        wait += 3;
      }
      return { wait, have: Math.round(res()[resource]) };
    };
    const phases: Record<string, string> = { start: g.sitePhase };

    // Act I: out of the cave, the communal store, the hunt and the tambo at Tambo Quiro.
    const exit = point('a1_salida');
    bot.move(workers().slice(0, 1), exit.x, exit.z);
    const salida = runUntil('a1_salida', 90);
    raise('mill', 108, 228);
    const campamento = runUntil('a1_campamento', 30);
    const caza = runUntil('a1_caza', 300, () => mine('food', { x: 108, z: 228 }, 'hunt'), 3);
    const tambo = point('a1_tambo');
    const tamboDone = runUntil('a1_tambo', 150, () => bot.move(workers(), tambo.x, tambo.z));
    phases.tambo = g.sitePhase;

    // Act I ends at Haysquisro: the party walks on and Ayar Cachi is sent back to the cave.
    const tagged = (tag: string) =>
      [...g.units.values()].filter((u: any) => u.owner === 0 && !u.dead && u.tag === tag).map((u: any) => u.id);
    const attackMove = (unitIds: number[], x: number, z: number) =>
      unitIds.length &&
      g.executeCommand(
        { kind: 'order', unitIds, order: { kind: 'attack_move', target: { x, z } }, clear: true },
        false,
      );
    const foes = (at: { x: number; z: number }, radius: number) =>
      [...g.units.values()].filter(
        (u: any) => u.owner === 1 && !u.dead && Math.hypot(u.pos.x - at.x, u.pos.z - at.z) < radius,
      ).length;
    const cachiAttack = [...g.units.values()].find((u: any) => u.tag === 'ayar_cachi')?.stats.attack ?? 0;
    const slingAttack =
      [...g.units.values()].find((u: any) => u.owner === 0 && u.kind === 'musketeer' && !u.tag)?.stats.attack ?? 0;
    const hays = point('a1_haysquisro');
    bot.move(army(), hays.x, hays.z);
    const haysquisro = runUntil('a1_haysquisro', 150);
    const capac = point('a1_cachi');
    bot.move(tagged('ayar_cachi'), capac.x, capac.z);
    const cachi = runUntil('a1_cachi', 240);
    const cachiGone = tagged('ayar_cachi').length === 0;

    // Act II: up to Huanacaure, the huaca's card, and Ayar Uchu onto the huaca.
    const shrine = point('a2_huanacaure');
    // Only the army goes up: the families wait at the tambo.
    bot.move(army(), shrine.x, shrine.z + 6);
    let waited = 0;
    while (waited < 180 && !bot.ended()) {
      bot.run(2);
      waited += 2;
      const near = [...g.units.values()].some(
        (u: any) => u.owner === 0 && !u.dead && Math.hypot(u.pos.x - shrine.x, u.pos.z - shrine.z) <= 14,
      );
      if (near && bot.state('a2_huanacaure') === 'active') break;
    }
    clickHeritage('tambotoco_huanacaure', 'Visitar');
    const huanacaure = runUntil('a2_huanacaure', 10);
    const huaca = point('a2_uchu');
    bot.move(tagged('ayar_uchu'), huaca.x, huaca.z);
    const uchu = runUntil('a2_uchu', 90);
    // Ayar Uchu's offering: the army stays at the huaca while the store pays the maize and game.
    const ofrenda = runUntil('a2_ofrenda', 60);

    // Act III: Matahua, Ayar Auca's flight, the two staffs and the three ayllus of the valley.
    const matahua = point('a3_huarachico');
    bot.move([...army(), ...tagged('mama_ocllo')], matahua.x, matahua.z);
    const huarachico = runUntil('a3_huarachico', 240);
    const stone = point('a3_auca');
    bot.move(tagged('ayar_auca'), stone.x, stone.z);
    const auca = runUntil('a3_auca', 200);
    const colca = point('a3_vara_colca');
    bot.move(tagged('mama_huaco'), colca.x, colca.z);
    const varaColca = runUntil('a3_vara_colca', 120);
    const vara = point('a3_vara_huanay');
    bot.move(army(), vara.x - 4, vara.z + 3);
    bot.move(tagged('mama_huaco'), vara.x, vara.z);
    const varaHuanay = runUntil('a3_vara_huanay', 120);
    const huallasOut = foes(points.huanaypata, 20);
    attackMove(army(), points.huanaypata.x, points.huanaypata.z);
    let sinceOrder = 0;
    const huallas = runUntil(
      'a3_huallas',
      240,
      () => {
        sinceOrder += 3;
        if (sinceOrder < 24) return;
        sinceOrder = 0;
        attackMove(army(), points.huanaypata.x, points.huanaypata.z);
      },
      3,
    );
    if (huallas !== 'completed')
      return { failedAt: 'a3_huallas', huallasOut, foes: foes(points.huanaypata, 20), army: army().length };
    // Copalimayta comes out as Manco advances: back to Huanaypata, and hold it.
    const armyAfterHuallas = army().length;
    const avancePoint = point('a3_avance');
    bot.move(army(), avancePoint.x, avancePoint.z);
    const avance = runUntil('a3_avance', 90);
    const sortie = foes(points.sauaseray, 40);
    attackMove(army(), points.huanaypata.x, points.huanaypata.z);
    const resiste = runUntil('a3_resiste', 300);
    if (resiste !== 'completed')
      return { failedAt: 'a3_resiste', sortie, armyAfterHuallas, army: army().length, ended: bot.ended() };
    // The months at Huanaypata: the families come down, a store, a barracks, two houses and more warriors.
    const camp = { x: points.huanaypata.x - 10, z: points.huanaypata.z + 12 };
    bot.move(workers(), camp.x, camp.z);
    bot.run(60);
    raise('mill', camp.x, camp.z);
    stockUp('wood', 160, 300, camp);
    const barracks = raise('barracks', camp.x - 8, camp.z + 6);
    const cuartel = runUntil('a3_cuartel', 20);
    stockUp('wood', 80, 300, camp);
    raise('house', camp.x + 8, camp.z + 8);
    stockUp('wood', 40, 300, camp);
    raise('house', camp.x - 2, camp.z + 14);
    // Two fields at Huanaypata feed the host from here on: two families stay on them.
    stockUp('wood', 20, 200, camp);
    for (const at of [
      [camp.x + 4, camp.z - 4],
      [camp.x + 12, camp.z + 2],
    ] as const) {
      const field = raise('farm', at[0], at[1]);
      if (field) fields.push(field);
    }
    // Half the families cut timber, the rest work the fields: warriors cost both.
    const tend = (near: { x: number; z: number } = camp) => {
      const all = workerUnits();
      const cutters = all.slice(0, Math.ceil(all.length / 2));
      for (const u of cutters) {
        const node = g.resourceNodes.get(u.orderQueue[0]?.entityId);
        if (u.orderQueue[0]?.kind === 'gather' && node?.resource === 'wood') continue;
        const tree = ([...g.resourceNodes.values()] as any[])
          .filter((n) => !n.dead && !n.depleted && n.resource === 'wood')
          .sort(
            (p, q) => Math.hypot(p.pos.x - near.x, p.pos.z - near.z) - Math.hypot(q.pos.x - near.x, q.pos.z - near.z),
          )[0];
        if (tree) order([u.id], { kind: 'gather', entityId: tree.id });
      }
      mine('food', near);
    };
    tend();
    const casas = runUntil('a3_chacras', 20);
    let trained = 0;
    for (let i = 0; i < 80 && army().length < 14 && !bot.ended(); i++) {
      tend();
      mine('food', camp);
      if (barracks && g.executeCommand({ kind: 'train', buildingId: (barracks as any).id, unit: 'soldier' }, false))
        trained++;
      bot.run(6);
    }
    const host = army().length;
    const guard = foes(points.sauaseray, 24);
    // Ayar Manco waits at Huanaypata, wounded from the first clash, until the guard is beaten.
    const fighters = () => army().filter((id: number) => !tagged('manco_capac').includes(id));
    bot.move(fighters(), camp.x + 6, camp.z - 6);
    bot.run(20);
    attackMove(fighters(), points.sauaseray.x, points.sauaseray.z);
    sinceOrder = 0;
    const sauaseray = runUntil(
      'a3_sauaseray',
      360,
      () => {
        sinceOrder += 3;
        if (sinceOrder < 24) return;
        sinceOrder = 0;
        if (foes(points.sauaseray, 20) > 0) attackMove(fighters(), points.sauaseray.x, points.sauaseray.z);
        else bot.move(tagged('manco_capac'), points.sauaseray.x, points.sauaseray.z);
      },
      3,
    );
    if (sauaseray !== 'completed')
      return {
        failedAt: 'a3_sauaseray',
        cuartel,
        casas,
        host,
        trained,
        guard,
        left: foes(points.sauaseray, 24),
        army: army().length,
        ended: bot.ended(),
        won: bot.won(),
        res: res(),
      };

    // Act IV: trace Inticancha with Ayar Manco, stock the communal deposit and raise the four canchas.
    const plaza = point('a4_traza');
    // The warriors go back to guard Huanaypata, where the alcabizas will strike; Ayar Manco founds.
    bot.move(fighters(), camp.x + 2, camp.z - 2);
    bot.move(tagged('manco_capac'), plaza.x + 2, plaza.z + 2);
    const traza = runUntil('a4_traza', 180, () => bot.move(workers().slice(0, 2), plaza.x, plaza.z));
    phases.traza = g.sitePhase;
    if (traza !== 'completed') return { failedAt: 'a4_traza', traza, sauaseray, workers: workers().length, res: res() };
    // The barracks and the warriors spent the timber: gather the second store's share at the camp first.
    stockUp('wood', 80, 240, camp);
    raise('mill', plaza.x + 20, plaza.z + 14);
    // Copalimayta's people sow beside the new store.
    for (const at of [
      [plaza.x + 26, plaza.z + 20],
      [plaza.x + 14, plaza.z + 22],
    ] as const) {
      const field = raise('farm', at[0], at[1]);
      if (field) fields.push(field);
    }
    tend({ x: plaza.x + 20, z: plaza.z + 14 });
    const food = stockUp('food', 200, 420, { x: plaza.x + 20, z: plaza.z + 14 });
    const wood = stockUp('wood', 140, 420, { x: plaza.x + 20, z: plaza.z + 14 });
    const acopio = runUntil('a4_acopio', 30, () => bot.move(workers(), plaza.x, plaza.z));
    if (acopio !== 'completed')
      return {
        failedAt: 'a4_acopio',
        acopio,
        food,
        wood,
        res: res(),
        stock: m.getObjectiveProgress('a4_acopio'),
        workers: workers().length,
        ended: bot.ended(),
        won: bot.won(),
        alive: [...g.units.values()].filter((u: any) => u.owner === 0 && !u.dead).map((u: any) => u.tag ?? u.kind),
        deadTags: [...g.units.values()].filter((u: any) => u.owner === 0 && u.dead && u.tag).map((u: any) => u.tag),
      };
    const cancha = (label: string, id: string) => {
      clickHeritage('tambotoco_inticancha', label);
      return runUntil(id, 150, () => bot.move(workers(), plaza.x, plaza.z));
    };
    const q = cancha('🏗️ Quinticancha', 'a4_obra_q');
    phases.canchaQ = g.sitePhase;
    if (q !== 'completed') return { failedAt: 'a4_obra_q', q, workers: workers().length, res: res() };
    const ch = cancha('🏗️ Chumpicancha', 'a4_obra_ch');
    const s = cancha('🏗️ Sayricancha', 'a4_obra_s');
    const y = cancha('🏗️ Yarampuycancha', 'a4_obra_y');
    phases.fundada = g.sitePhase;

    // Act V: take the acequia, open its gate and irrigate the new fields.
    const intake = points.intake;
    // The alcabizas guard their water: the army clears the intake.
    // The valley fights thinned the party: arm more warriors at the barracks before going for the water.
    const fightersBefore = fighters().length;
    // The families gather beside Inticancha, away from the alcabizas' guard at the intake.
    const safe = { x: plaza.x + 20, z: plaza.z + 14 };
    for (let i = 0; i < 80 && fighters().length < 11 && !bot.ended(); i++) {
      tend(safe);
      if (barracks && !(barracks as any).dead)
        g.executeCommand({ kind: 'train', buildingId: (barracks as any).id, unit: 'soldier' }, false);
      bot.run(6);
    }
    bot.move(fighters(), plaza.x - 12, plaza.z + 10);
    bot.run(25);
    const intakeGuard = foes(intake, 18);
    attackMove(fighters(), intake.x, intake.z);
    sinceOrder = 0;
    const toma = runUntil(
      'a5_toma',
      300,
      () => {
        sinceOrder += 3;
        if (sinceOrder < 24) return;
        sinceOrder = 0;
        if (foes(intake, 18) > 0) attackMove(fighters(), intake.x, intake.z);
        else bot.move(fighters().slice(0, 2), intake.x, intake.z);
      },
      3,
    );
    if (toma !== 'completed')
      return {
        failedAt: 'a5_toma',
        fightersBefore,
        fighters: fighters().length,
        intakeGuard,
        left: foes(intake, 18),
        army: army().length,
        marks,
        ended: bot.ended(),
        won: bot.won(),
        y,
        res: res(),
      };
    clickHeritage('tambotoco_acequia', 'Abrir compuerta');
    const acequia = runUntil('a5_acequia', 10);
    // The andenes are learned in the store before the irrigated field goes up.
    stockUp('food', 140, 120, { x: plaza.x + 20, z: plaza.z + 14 });
    stockUp('wood', 40, 120, { x: plaza.x + 20, z: plaza.z + 14 });
    bot.research('killke_andenes');
    const andenes = runUntil('a4_andenes', 90, () => {
      if (!g.players[0].techs.has('killke_andenes')) bot.research('killke_andenes');
    });
    // The andén's own maize: the warriors armed for the water ate the store's.
    tend(safe);
    stockUp('food', 110, 420, safe);
    stockUp('wood', 20, 200, safe);
    bot.move(workers(), points.outlet.x, points.outlet.z);
    bot.run(12);
    const farm = raise('farm', points.outlet.x + 2.5, points.outlet.z);
    if (!farm) return { failedAt: 'a5_riego', res: res(), workers: workers().length };
    const wetYield = (farm as any)?.terrainYield ?? 0;
    // Close the gate and back: the yield must follow the water, not only the terrain.
    if (g.isCanalOpen()) g.toggleCanal();
    const dryYield = (farm as any)?.terrainYield ?? 0;
    if (!g.isCanalOpen()) g.toggleCanal();
    const farmYield = wetYield - dryYield;
    const riego = runUntil('a5_riego', 200, () => bot.move(workers(), points.outlet.x, points.outlet.z));
    // The first sowing on the watered field, then Inticancha in use.
    stockUp('food', 40, 150, safe);
    const siembra = runUntil('a4_siembra', 120, () => bot.move(workers(), points.outlet.x, points.outlet.z));
    const enUso = runUntil('a4_en_uso', 60);
    bot.run(3);
    return {
      salida,
      campamento,
      caza,
      tamboDone,
      haysquisro,
      cachi,
      cachiGone,
      cachiAttack,
      slingAttack,
      huanacaure,
      uchu,
      ofrenda,
      huarachico,
      auca,
      varaColca,
      varaHuanay,
      huallasOut,
      huallas,
      avance,
      sortie,
      resiste,
      cuartel,
      casas,
      trained,
      host,
      guard,
      sauaseray,
      intakeGuard,
      traza,
      acopio,
      q,
      ch,
      s,
      y,
      toma,
      acequia,
      andenes,
      riego,
      siembra,
      enUso,
      farmYield,
      phases,
      marks,
      minutes: Math.round(bot.time() / 6) / 10,
      objectives: Object.fromEntries(m.def.objectives.map((o: any) => [o.id, m.getObjectiveState(o.id)])),
      won: m.won as boolean | null,
    };
  }, points);
  const why = JSON.stringify(out);
  expect(out.salida, why).toBe('completed');
  expect(out.campamento, why).toBe('completed');
  expect(out.caza, why).toBe('completed');
  expect(out.tamboDone, why).toBe('completed');
  expect(out.phases.start).toBe('cave');
  expect(out.phases.tambo, 'the tambo stands after the work turn').toBe('tambo');
  expect(out.huanacaure, why).toBe('completed');
  expect(out.ofrenda, why).toBe('completed');
  expect(out.haysquisro, why).toBe('completed');
  expect(out.cachi, why).toBe('completed');
  expect(out.cachiGone, 'Ayar Cachi leaves the board at Capac Tocco').toBe(true);
  expect(out.cachiAttack, 'Ayar Cachi hits harder than an ordinary slinger').toBeGreaterThan(out.slingAttack ?? 0);
  expect(out.uchu, why).toBe('completed');
  expect(out.huarachico, why).toBe('completed');
  expect(out.auca, why).toBe('completed');
  expect(out.varaColca, why).toBe('completed');
  expect(out.varaHuanay, why).toBe('completed');
  expect(out.huallasOut, 'the huallas come out to defend Huanaypata').toBeGreaterThan(0);
  expect(out.huallas, why).toBe('completed');
  expect(out.avance, why).toBe('completed');
  expect(out.sortie, 'Copalimayta comes out with his people').toBeGreaterThan(0);
  expect(out.resiste, why).toBe('completed');
  expect(out.cuartel, why).toBe('completed');
  expect(out.casas, why).toBe('completed');
  expect(out.sauaseray, why).toBe('completed');
  expect(out.intakeGuard, 'the alcabizas guard the intake').toBeGreaterThan(0);
  expect(out.traza, why).toBe('completed');
  expect(out.phases.traza, 'the plaza and plots are traced').toBe('inticancha');
  expect(out.acopio, why).toBe('completed');
  for (const key of ['q', 'ch', 's', 'y'] as const) expect(out[key], why).toBe('completed');
  expect(out.phases.canchaQ).toBe('cancha_q');
  expect(out.phases.fundada, 'the four canchas found Inticancha').toBe('fundada');
  expect(out.toma, why).toBe('completed');
  expect(out.acequia, why).toBe('completed');
  expect(out.andenes, why).toBe('completed');
  expect(out.riego, why).toBe('completed');
  expect(out.siembra, why).toBe('completed');
  expect(out.enUso, why).toBe('completed');
  expect(out.farmYield, 'the farm yield drops when the acequia closes').toBeGreaterThan(0);
  // Pacing lock: a bot plays faster than a person; a player should land in the 30-40 min target.
  expect(out.minutes, why).toBeGreaterThanOrEqual(14);
  expect(out.minutes, why).toBeLessThanOrEqual(34);
  expect(out.won, why).toBe(true);
  expect(errors).toEqual([]);
});

test('plays m4 Wari in four acts: Conchopata, the capital, the caravan network and Cerro Baúl', async ({ page }) => {
  test.setTimeout(600_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await installCampaignBot(page);
  await installHeritageClick(page);
  await page.goto('/?mission=m4_wari&seed=777&fog=0&low=1&noloop=1&intro=0');
  await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });
  const overlay = page.locator('.ed-overlay', { hasText: 'El Horizonte Medio' });
  await overlay.getByRole('button', { name: /COMENZAR MISIÓN/ }).click();
  await overlay.waitFor({ state: 'detached', timeout: 15_000 });

  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const bot = (window as unknown as CampaignBotWindow).__campaignBot;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    const res = () => g.players[0].resources;
    const state = (id: string) => m.getObjectiveState(id) as string;
    const active = (id: string) => state(id) === 'activo';
    const workers = () =>
      [...g.units.values()].filter((u: any) => u.owner === 0 && u.kind === 'worker' && !u.dead) as any[];
    const ids = (list: any[]) => list.filter((u) => u && !u.dead).map((u) => u.id);
    const center = [...g.buildings.values()].find((b: any) => b.owner === 0 && b.kind === 'center') as any;
    if (!center) return { setup: false, reason: 'no centre' };
    const placeAndBuild = (kind: string, x: number, z: number, worker: any): any => {
      const spot = g.findFreeSpot(x, z, kind === 'farm' ? 3 : 5);
      if (!spot || !g.executeCommand({ kind: 'place', building: kind, x: spot.x, z: spot.z })) return null;
      const building = [...g.buildings.values()].find(
        (b: any) => b.owner === 0 && b.kind === kind && !b.dead && b.pos.x === spot.x && b.pos.z === spot.z,
      ) as any;
      if (building) bot.build([worker.id], building.id);
      return building ?? null;
    };
    const farmOn = (worker: any, farm: any): void => {
      if (farm && !farm.dead && worker.orderQueue[0]?.entityId !== farm.id)
        g.executeCommand(
          { kind: 'order', unitIds: [worker.id], order: { kind: 'gather', entityId: farm.id }, clear: true },
          false,
        );
    };
    const gatherNearest = (list: any[], resource: string, near?: { x: number; z: number }): void => {
      // The bot leaves a loaded worker alone, so one that went idle with a scrap of its last load (0.99 of
      // stone after a hold) would never take a new job: order it to the new source directly.
      const at = near ?? center.pos;
      const source = [...g.resourceNodes.values()]
        .filter((n: any) => n.resource === resource && !n.dead && !n.depleted)
        .sort(
          (a: any, b: any) => Math.hypot(a.pos.x - at.x, a.pos.z - at.z) - Math.hypot(b.pos.x - at.x, b.pos.z - at.z),
        )[0] as any;
      for (const u of list)
        if (source && u && !u.dead && u.orderQueue.length === 0 && u.carryCountNow() > 0)
          g.executeCommand(
            { kind: 'order', unitIds: [u.id], order: { kind: 'gather', entityId: source.id }, clear: true },
            false,
          );
      bot.gather(ids(list), resource, near ?? center.pos);
    };
    const shortOf = (objectiveId: string): string | null => {
      const stock = m.getObjectiveProgress(objectiveId)?.stock ?? [];
      const missing = stock.find((s: any) => s.have < s.need);
      return missing ? missing.resource : null;
    };
    const marks: Record<string, number> = {};
    const runUntil = (objectiveId: string, cap: number, each?: () => void): string => {
      let waited = 0;
      while (state(objectiveId) !== 'completed' && waited < cap && !bot.ended()) {
        each?.();
        bot.run(2);
        waited += 2;
      }
      marks[objectiveId] = Math.round(bot.time());
      return state(objectiveId);
    };
    const keepFarms = (list: any[]) => {
      for (let i = 0; i < list.length; i++) farmOn([farmerA, farmerB, farmerC][i], list[i]);
    };
    // More hands: the network needs harvesters and haulers at once.
    for (let i = 0; i < 4; i++) g.executeCommand({ kind: 'train', buildingId: center.id, unit: 'worker' }, false);
    bot.run(30);
    const pool = workers();
    const [farmerA, farmerB, farmerC, builder, quarryA] = pool;
    const quarryB = pool[5] ?? quarryA;
    const spare = pool.slice(6);
    if (!builder) return { setup: false, reason: 'workers' };

    // --- Act I: Conchopata, the productive community ---
    const fields = g.resolveMissionPoint(m.def.objectives.find((o: any) => o.id === 'a1_andenes').pos) as {
      x: number;
      z: number;
    };
    const farms = [
      placeAndBuild('farm', fields.x - 6, fields.z - 4, farmerA),
      placeAndBuild('farm', fields.x, fields.z + 5, farmerB),
      placeAndBuild('farm', fields.x + 6, fields.z - 4, farmerC),
    ];
    if (farms.some((f) => !f)) return { setup: false, reason: 'farm placement' };
    const terraces = runUntil('a1_andenes', 240);
    keepFarms(farms);
    // The canal gate is a normal command on the canal.
    let canalTries = 0;
    while (active('a1_canal') && canalTries < 10 && !bot.ended()) {
      g.toggleCanal();
      bot.run(1);
      canalTries++;
    }
    const canal = runUntil('a1_canal', 30);
    placeAndBuild('mill', center.pos.x, center.pos.z + 12, builder);
    const deposito = runUntil('a1_deposito', 180, () => {
      gatherNearest([quarryA, quarryB, ...spare], 'wood');
      keepFarms(farms);
    });
    const institute = placeAndBuild('institute', center.pos.x - 16, center.pos.z + 4, builder);
    const talleres = runUntil('a1_talleres', 220, () => {
      gatherNearest([quarryA, quarryB, ...spare], 'wood');
      if (institute && !institute.constructionComplete) bot.build([builder.id], institute.id);
      keepFarms(farms);
    });
    let researched = false;
    const vasijas = runUntil('a1_vasijas', 140, () => {
      if (!researched) researched = bot.research('wari_ceramics');
      gatherNearest([quarryA, quarryB, ...spare], 'wood');
      keepFarms(farms);
    });
    const excedente = runUntil('a1_excedente', 360, () => {
      keepFarms(farms);
      if (shortOf('a1_excedente') === 'wood') gatherNearest([quarryA, quarryB, ...spare], 'wood');
    });

    // --- Act II: the capital ---
    const acopio = runUntil('a2_acopio', 480, () => {
      keepFarms(farms);
      const need = shortOf('a2_acopio');
      if (need === 'stone') {
        for (const u of [quarryA, quarryB, ...spare]) {
          if (!u || u.dead || u.orderQueue.length > 0) continue;
          const node = ([...g.resourceNodes.values()] as any[])
            .filter((n) => !n.dead && !n.depleted && n.resource === 'stone')
            .sort(
              (a, b) =>
                Math.hypot(a.pos.x - center.pos.x, a.pos.z - center.pos.z) -
                Math.hypot(b.pos.x - center.pos.x, b.pos.z - center.pos.z),
            )[0];
          if (node)
            g.executeCommand(
              { kind: 'order', unitIds: [u.id], order: { kind: 'gather', entityId: node.id }, clear: true },
              false,
            );
        }
      } else if (need === 'wood') gatherNearest([quarryA, quarryB, ...spare], 'wood');
    });
    const works = g.resolveMissionPoint(m.def.objectives.find((o: any) => o.id === 'a2_desmonte').pos) as {
      x: number;
      z: number;
    };
    const crew = ids([builder, quarryA, quarryB]);
    const desmonte = runUntil('a2_desmonte', 180, () => {
      bot.move(crew, works.x, works.z);
      keepFarms(farms);
    });
    const phaseAfterRazing = g.sitePhase;
    let stoneWait = 0;
    while (res().stone < 100 && stoneWait < 300 && !bot.ended()) {
      gatherNearest([quarryA, quarryB, builder, ...spare], 'stone');
      bot.run(3);
      stoneWait += 3;
    }
    const stoneReady = { wait: stoneWait, stone: Math.round(res().stone) };
    let stoneLoads = 0;
    const piedra = runUntil('a2_piedra', 140, () => {
      bot.move(crew, works.x, works.z);
      if (bot.deliver('wari_moraduchayuq')) stoneLoads++;
    });
    let stoneAgain = 0;
    while (res().stone < 80 && stoneAgain < 300 && !bot.ended()) {
      gatherNearest([quarryA, quarryB, builder, ...spare], 'stone');
      bot.run(3);
      stoneAgain += 3;
    }
    const obra = runUntil('a2_obra', 160, () => {
      bot.move(crew, works.x, works.z);
      keepFarms(farms);
    });
    const phaseAfterWork = g.sitePhase;
    const obraState = state('a2_obra');
    const sectorAt = g.resolveMissionPoint(m.def.objectives.find((o: any) => o.id === 'a2_sector').pos) as {
      x: number;
      z: number;
    };
    bot.move(crew, sectorAt.x, sectorAt.z);
    bot.run(2);
    const sectorCallable = (m.callableAt('wari_galeria') ?? []).some(
      (call: any) => call.def.id === 'a2_sector' && call.ready,
    );
    if (sectorCallable) bot.visit('wari_galeria', '🏗️ Iniciar construcción');
    const sector = runUntil('a2_sector', 180, () => bot.move(crew, sectorAt.x, sectorAt.z));
    const houseSpots: any[] = [];
    for (let i = 0; i < 4; i++) {
      const house = placeAndBuild('house', 150 + (i % 2) * 10, 176 + Math.floor(i / 2) * 10, builder);
      if (house) houseSpots.push(house);
    }
    const viviendas = runUntil('a2_viviendas', 300, () => {
      for (const house of houseSpots) if (!house.constructionComplete) bot.build(ids([builder, quarryA]), house.id);
    });
    const plaza = g.resolveMissionPoint(m.def.objectives.find((o: any) => o.id === 'a2_ofrenda').pos) as {
      x: number;
      z: number;
    };
    const ofrenda = runUntil('a2_ofrenda', 180, () => {
      bot.move(ids([builder, quarryA, quarryB]), plaza.x, plaza.z);
      keepFarms(farms);
    });
    const phaseAfterOffering = g.sitePhase;

    // --- Act III: the network and the caravans ---
    const network = m.def.objectives.find((o: any) => o.id === 'a3_red');
    const nodes = network.nodes.map((n: any) => g.resolveMissionPoint(n) as { x: number; z: number });
    const markets: any[] = [];
    const red = runUntil('a3_red', 480, () => {
      if (markets.length < 2 && res().wood >= 120 && res().silver >= 40) {
        const who = markets.length === 0 ? builder : quarryA;
        const market = placeAndBuild('market', nodes[markets.length].x, nodes[markets.length].z, who);
        if (market) markets.push(market);
      }
      for (const market of markets) if (!market.constructionComplete) bot.build(ids([builder, quarryA]), market.id);
      if (markets.every((market) => market.constructionComplete)) {
        keepFarms(farms);
        gatherNearest([quarryA, quarryB, ...spare], 'wood');
      }
    });
    // Each provincial centre is a cell: its depot is part of the centre, not a bonus.
    let depotA: any = null;
    const depositoA = runUntil('a3_deposito_a', 300, () => {
      if (!depotA) {
        if (res().wood >= 50) depotA = placeAndBuild('mill', nodes[0].x + 10, nodes[0].z + 10, builder);
        else gatherNearest([quarryB, ...spare], 'wood');
      }
      if (depotA && !depotA.constructionComplete) bot.build(ids([builder]), depotA.id);
      keepFarms(farms);
    });
    let depotB: any = null;
    const depositoB = runUntil('a3_deposito_b', 300, () => {
      if (!depotB) {
        if (res().wood >= 50) depotB = placeAndBuild('mill', nodes[1].x + 10, nodes[1].z + 10, quarryA);
        else gatherNearest([quarryB, ...spare], 'wood');
      }
      if (depotB && !depotB.constructionComplete) bot.build(ids([quarryA]), depotB.id);
      keepFarms(farms);
    });
    const trainCaravan = (market: any): any => {
      if (!market) return null;
      let tries = 0;
      while (tries < 60 && !bot.ended()) {
        const caravan = [...g.units.values()].find(
          (u: any) => u.owner === 0 && u.kind === 'caravan' && !u.dead && u.orderQueue.length === 0,
        ) as any;
        if (caravan) return caravan;
        g.executeCommand({ kind: 'train', buildingId: market.id, unit: 'caravan' }, false);
        bot.run(3);
        tries += 3;
      }
      return null;
    };
    const caravans = [trainCaravan(markets[0]), trainCaravan(markets[0])].filter(Boolean) as any[];
    const trade = (caravan: any, target: any, origin: any): void => {
      g.executeCommand(
        {
          kind: 'order',
          unitIds: [caravan.id],
          order: { kind: 'trade', entityId: target.id, origin: { x: origin.pos.x, z: origin.pos.z } },
          clear: true,
        },
        false,
      );
    };
    const supplyUntil = (objectiveId: string, target: any, origin: any, cap: number): string => {
      if (!target || !origin) return 'sin centro';
      // Each caravan alternates: walk to the goal, unload (the arrival counts), walk back, repeat.
      const leg = new Map<number, 'target' | 'origin'>();
      for (const caravan of caravans) leg.set(caravan.id, 'target');
      let waited = 0;
      while (state(objectiveId) !== 'completed' && waited < cap && !bot.ended()) {
        for (const caravan of caravans) {
          if (caravan.dead || caravan.orderQueue.length > 0) continue;
          const goingToGoal = (leg.get(caravan.id) ?? 'target') === 'target';
          const dest = goingToGoal ? target : origin;
          const from = goingToGoal ? origin : target;
          const d = Math.hypot(caravan.pos.x - dest.pos.x, caravan.pos.z - dest.pos.z);
          if (d < 8) {
            trade(caravan, dest, from);
            leg.set(caravan.id, goingToGoal ? 'origin' : 'target');
          } else {
            g.executeCommand(
              {
                kind: 'order',
                unitIds: [caravan.id],
                order: { kind: 'move', target: { x: dest.pos.x, z: dest.pos.z } },
                clear: true,
              },
              false,
            );
          }
        }
        keepFarms(farms);
        bot.run(2);
        waited += 2;
      }
      marks[objectiveId] = Math.round(bot.time());
      return state(objectiveId);
    };
    const abastoA = supplyUntil('a3_abasto_a', markets[0], markets[1], 600);
    const deliveredA = m.delivered.get('a3_abasto_a') ?? 0;
    // The northern centre receives stone from the south: the network flows both ways.
    let stoneWaitB = 0;
    while (res().stone < 40 && stoneWaitB < 240 && !bot.ended()) {
      gatherNearest([quarryA, quarryB, ...spare], 'stone');
      keepFarms(farms);
      bot.run(3);
      stoneWaitB += 3;
    }
    const abastoB = supplyUntil('a3_abasto_b', markets[1], markets[0], 600);
    let quipusResearched = false;
    const quipus = runUntil('a3_quipus', 140, () => {
      if (!quipusResearched) quipusResearched = bot.research('quipus_watchers');
      keepFarms(farms);
    });
    const junction = g.resolveMissionPoint(m.def.objectives.find((o: any) => o.id === 'a3_mantener').pos) as {
      x: number;
      z: number;
    };
    const mantener = runUntil('a3_mantener', 180, () => {
      bot.move(ids([builder, quarryA, quarryB]), junction.x, junction.z);
      keepFarms(farms);
    });
    const phaseAfterNetwork = g.sitePhase;

    // --- Act IV: Cerro Baúl ---
    const baul = g.resolveMissionPoint(m.def.objectives.find((o: any) => o.id === 'a4_camino').pos) as {
      x: number;
      z: number;
    };
    const camino = runUntil('a4_camino', 240, () => bot.move(ids([builder, quarryA]), baul.x, baul.z));
    let baulWoodWait = 0;
    while (res().wood < 120 && baulWoodWait < 300 && !bot.ended()) {
      gatherNearest([quarryB, ...spare], 'wood');
      keepFarms(farms);
      bot.run(3);
      baulWoodWait += 3;
    }
    const baulMarket = placeAndBuild('market', baul.x, baul.z, builder);
    const centro = runUntil('a4_centro', 300, () => {
      if (baulMarket && !baulMarket.constructionComplete) bot.build(ids([builder, quarryA]), baulMarket.id);
      gatherNearest([quarryB, ...spare], 'wood');
    });
    // The frontier centre is provisioned by a real caravan run, like the provincial nodes.
    const abastecer = supplyUntil('a4_abastecer', baulMarket, markets[0], 600);
    const tiahu = g.resolveMissionPoint(m.def.objectives.find((o: any) => o.id === 'a4_convivencia').pos) as {
      x: number;
      z: number;
    };
    let exchanges = 0;
    const convivencia = runUntil('a4_convivencia', 240, () => {
      bot.move(ids([builder]), tiahu.x, tiahu.z);
      if (bot.deliver('wari_tiahuanaco_sector')) exchanges++;
    });
    const sequia = runUntil('a4_sequia', 180, () => {
      bot.move(ids([builder, quarryA]), baul.x, baul.z);
      keepFarms(farms);
    });
    bot.run(2);

    return {
      setup: true,
      terraces,
      canal,
      deposito,
      talleres,
      vasijas,
      excedente,
      acopio,
      desmonte,
      phaseAfterRazing,
      stoneReady,
      piedra,
      stoneLoads,
      obra,
      obraState,
      phaseAfterWork,
      sector,
      viviendas,
      ofrenda,
      phaseAfterOffering,
      red,
      markets: markets.length,
      caravans: caravans.length,
      abastoA,
      abastoB,
      depositoA,
      depositoB,
      deliveredA,
      poolSize: pool.length,
      spareSize: spare.length,
      quipus,
      mantener,
      phaseAfterNetwork,
      camino,
      centro,
      abastecer,
      convivencia,
      exchanges,
      sequia,
      minutes: Math.round(bot.time() / 6) / 10,
      marks,
      mapSize: g.settings.mapSize,
      site: g.siteDef?.id,
      won: m.won as boolean | null,
      objectives: Object.fromEntries(m.def.objectives.map((o: any) => [o.id, m.getObjectiveState(o.id)])),
    };
  });

  expect(out.setup, JSON.stringify(out)).toBe(true);
  expect(out.mapSize, 'the model mission runs on 320 m').toBe(320);
  expect(out.site).toBe('wari_site');
  for (const key of [
    'terraces',
    'canal',
    'deposito',
    'talleres',
    'vasijas',
    'excedente',
    'acopio',
    'desmonte',
    'piedra',
    'obra',
    'sector',
    'viviendas',
    'ofrenda',
    'red',
    'abastoA',
    'abastoB',
    'depositoA',
    'quipus',
    'mantener',
    'camino',
    'centro',
    'abastecer',
    'convivencia',
    'sequia',
  ]) {
    expect(out[key], `${key}: ${JSON.stringify(out)}`).toBe('completed');
  }
  expect(out.phaseAfterRazing).toBe('patio_works');
  expect(out.stoneLoads, JSON.stringify(out)).toBeGreaterThanOrEqual(2);
  expect(out.phaseAfterWork).toBe('patio_groups');
  expect(out.phaseAfterOffering).toBe('in_use');
  expect(out.phaseAfterNetwork).toBe('frontier');
  expect(out.exchanges, JSON.stringify(out)).toBeGreaterThanOrEqual(2);
  expect(out.won, JSON.stringify(out)).toBe(true);
  test.info().annotations.push({ type: 'wari-bot', description: `${out.minutes} min ${JSON.stringify(out.marks)}` });
  // Four full acts with a real caravan network: the bot never idles, so it is the fast bound. Measured 24.2 min
  // with the valley's red-berry bushes and 21.5 min without them (2026-12): the bushes only slowed the Act II
  // patio works. A human path is slower (the 30–40 target band).
  expect(out.minutes, JSON.stringify(out)).toBeGreaterThan(19);
  expect(out.minutes, JSON.stringify(out)).toBeLessThan(40);
  expect(errors).toEqual([]);
});

test('plays Cusco en llamas in four acts: the depot, the qollqas, Sacsayhuamán, the siege and the retreat', async ({
  page,
}) => {
  test.setTimeout(600_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await installCampaignBot(page);
  await page.goto('/?mission=m_cusco_1536&seed=777&fog=0&low=1&noloop=1&intro=0');
  await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });
  const overlay = page.locator('.ed-overlay', { hasText: 'Cusco en llamas' });
  await overlay.getByRole('button', { name: /COMENZAR MISIÓN/ }).click();
  await overlay.waitFor({ state: 'detached', timeout: 15_000 });

  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const bot = (window as unknown as CampaignBotWindow).__campaignBot;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    const center = [...g.buildings.values()].find((b: any) => b.owner === 0 && b.kind === 'center') as any;
    const manco = [...g.units.values()].find((u: any) => u.owner === 0 && u.tag === 'manco_inca') as any;
    const workers = [...g.units.values()].filter((u: any) => u.owner === 0 && u.kind === 'worker' && !u.dead) as any[];
    if (!center || !manco || workers.length < 4) return { setup: false, workers: workers.length };
    const ids = (list: any[]) => list.filter((u) => u && !u.dead).map((u) => u.id);
    const res = () => g.players[0].resources;
    const state = (id: string) => m.getObjectiveState(id) as string;
    const army = () =>
      [...g.units.values()]
        .filter((u: any) => u.owner === 0 && !u.dead && u.kind !== 'worker' && u.kind !== 'scout' && u !== manco)
        .map((u: any) => u.id);
    const point = (id: string) => {
      const def = m.def.objectives.find((o: any) => o.id === id);
      if (!def?.pos) throw new Error(`objective ${id} has no anchor`);
      return g.resolveMissionPoint(def.pos) as { x: number; z: number };
    };
    const move = (unitIds: number[], target: { x: number; z: number }) => {
      if (unitIds.length)
        g.executeCommand({ kind: 'order', unitIds, order: { kind: 'move', target }, clear: true }, false);
    };
    const attackMove = (unitIds: number[], target: { x: number; z: number }) => {
      if (unitIds.length)
        g.executeCommand({ kind: 'order', unitIds, order: { kind: 'attack_move', target }, clear: true }, false);
    };
    const marks: Record<string, number> = {};
    const runUntil = (objectiveId: string, cap: number, each?: () => void, step = 2) => {
      let waited = 0;
      while (state(objectiveId) !== 'completed' && waited < cap && !bot.ended()) {
        each?.();
        bot.run(step);
        waited += step;
      }
      marks[objectiveId] = Math.round(bot.time());
      return state(objectiveId);
    };
    // Like a player: an idle worker goes to the nearest node of what the act needs, even with a partial load.
    const mine = (resource: string, near: { x: number; z: number }) => {
      for (const u of workers) {
        if (!u || u.dead || u.orderQueue.length > 0) continue;
        const node = ([...g.resourceNodes.values()] as any[])
          .filter((n) => !n.dead && !n.depleted && n.resource === resource)
          .sort(
            (a, b) => Math.hypot(a.pos.x - near.x, a.pos.z - near.z) - Math.hypot(b.pos.x - near.x, b.pos.z - near.z),
          )[0];
        if (node)
          g.executeCommand(
            { kind: 'order', unitIds: [u.id], order: { kind: 'gather', entityId: node.id }, clear: true },
            false,
          );
      }
    };
    const stockUp = (resource: string, amount: number, cap: number, near: { x: number; z: number }) => {
      let wait = 0;
      while (res()[resource] < amount && wait < cap && !bot.ended()) {
        mine(resource, near);
        bot.run(3);
        wait += 3;
      }
      return { wait, have: Math.round(res()[resource]) };
    };
    const phases: Record<string, string> = { start: g.sitePhase };
    const camp = { x: center.pos.x, z: center.pos.z };
    const scout = [...g.units.values()].find((u: any) => u.owner === 0 && u.kind === 'scout' && !u.dead) as any;

    // Act I: the depot, the reconnaissance, the maize and the stores, then the qollqa work turn.
    const depotAt = point('a1_deposito');
    const spot = g.findFreeSpot(depotAt.x, depotAt.z, 2) ?? depotAt;
    g.executeCommand({ kind: 'place', building: 'mill', x: spot.x, z: spot.z });
    const depot = [...g.buildings.values()].find((b: any) => b.owner === 0 && b.kind === 'mill' && !b.dead) as any;
    let depotWaited = 0;
    while (depot && !depot.constructionComplete && depotWaited < 90) {
      bot.build([workers[0].id], depot.id);
      bot.run(3);
      depotWaited += 3;
    }
    const crossing = point('a1_explorar');
    const recon = runUntil('a1_explorar', 150, () => move(ids([scout]), crossing), 3);
    const maizStock = stockUp('food', 160, 420, camp);
    const maiz = state('a1_maiz');
    const stoneStock = stockUp('stone', 110, 360, camp);
    const woodStock = stockUp('wood', 70, 300, camp);
    const materiales = state('a1_materiales');
    const qollqas = point('a1_qollqas');
    let startWaited = 0;
    while (state('a1_qollqas') !== 'activo' && startWaited < 90) {
      const call = m.callableAt('cusco_qollqas')[0];
      if (call?.ready) m.activateObjective(call.def.id);
      bot.run(2);
      startWaited += 2;
    }
    const qollqasDone = runUntil('a1_qollqas', 180, () => move(ids(workers), qollqas), 3);
    phases.qollqas = g.sitePhase;

    // Act II: the march, the occupation, and the documented withdrawal.
    const foot = point('a2_marcha');
    const marcha = runUntil('a2_marcha', 180, () => move(army(), foot), 3);
    const sacsay = point('a2_sacsay');
    const sacsayDone = runUntil('a2_sacsay', 300, () => attackMove(army(), sacsay), 4);
    const rally = point('a2_repliegue');
    const repliegue = runUntil('a2_repliegue', 150, () => move(army().slice(0, 8), rally), 4);
    phases.trazo = g.sitePhase;

    // Act III: the pirca turn under the horse sally, then the ring on the plaza.
    const stoneIII = stockUp('stone', 160, 360, camp);
    const woodIII = stockUp('wood', 60, 300, camp);
    const acopio = state('a3_acopio');
    const pircasAt = point('a3_pircas');
    // The works are called from their card once the store has the materials.
    let pircaStart = 0;
    while (state('a3_pircas') !== 'activo' && pircaStart < 60 && !bot.ended()) {
      const call = m.callableAt('cusco_pircas')[0];
      if (call?.ready) m.activateObjective(call.def.id);
      bot.run(2);
      pircaStart += 2;
    }
    const pircasDone = runUntil(
      'a3_pircas',
      240,
      () => {
        move(ids(workers), pircasAt);
        attackMove(army(), { x: pircasAt.x + 4, z: pircasAt.z });
      },
      3,
    );
    phases.pircas = g.sitePhase;
    const plaza = point('a3_cerco');
    const cerco = runUntil(
      'a3_cerco',
      480,
      () => {
        attackMove(army(), plaza);
        if (res().food < 100) mine('food', camp);
      },
      4,
    );

    // Act IV: the sowing dispersion, the regroup, the rearguard and the way out.
    const fields = point('a4_siembra');
    const siembra = runUntil('a4_siembra', 150, () => move(ids(workers), fields), 3);
    const rally2 = point('a4_reagrupa');
    const reagrupa = runUntil('a4_reagrupa', 200, () => move(army(), rally2), 4);
    const pass = point('a4_retaguardia');
    const retaguardia = runUntil('a4_retaguardia', 260, () => attackMove(army(), pass), 4);
    const exit = point('a4_salida');
    const salida = runUntil('a4_salida', 240, () => move([manco.id, ...army()], exit), 4);
    const ejercito = runUntil('a4_ejercito', 150, () => move(army(), exit), 4);
    bot.run(3);
    return {
      setup: true,
      depot: depot ? depot.constructionComplete : false,
      recon,
      maizStock,
      maiz,
      stoneStock,
      woodStock,
      materiales,
      qollqasDone,
      marcha,
      sacsayDone,
      repliegue,
      stoneIII,
      woodIII,
      acopio,
      pircasDone,
      cerco,
      siembra,
      reagrupa,
      retaguardia,
      salida,
      ejercito,
      phases,
      marks,
      mancoAlive: !manco.dead,
      minutes: Math.round(bot.time() / 6) / 10,
      mapSize: g.settings.mapSize,
      site: g.siteDef?.id,
      objectives: Object.fromEntries(m.def.objectives.map((o: any) => [o.id, m.getObjectiveState(o.id)])),
      won: m.won as boolean | null,
    };
  });
  const why = JSON.stringify(out);
  test.info().annotations.push({ type: 'cusco-1536-bot', description: why });
  expect(out.setup, why).toBe(true);
  expect(out.depot, why).toBe(true);
  expect(out.recon, why).toBe('completed');
  expect(out.maiz, why).toBe('completed');
  expect(out.materiales, why).toBe('completed');
  expect(out.qollqasDone, why).toBe('completed');
  expect(out.phases?.qollqas, 'the qollqas stand after the work turn').toBe('qollqas');
  expect(out.marcha, why).toBe('completed');
  expect(out.sacsayDone, why).toBe('completed');
  expect(out.repliegue, why).toBe('completed');
  expect(out.phases?.trazo, 'the barricades are traced after the withdrawal').toBe('pircas_obras');
  expect(out.acopio, why).toBe('completed');
  expect(out.pircasDone, why).toBe('completed');
  expect(out.phases?.pircas, 'the barricades stand after the work turn').toBe('pircas');
  expect(out.cerco, why).toBe('completed');
  expect(out.siembra, why).toBe('completed');
  expect(out.reagrupa, why).toBe('completed');
  expect(out.retaguardia, why).toBe('completed');
  expect(out.salida, why).toBe('completed');
  expect(out.ejercito, why).toBe('completed');
  expect(out.mancoAlive, why).toBe(true);
  expect(out.objectives?.obj_manco, why).not.toBe('failed');
  // Pacing lock: the four acts with the depot economy and the 320 m map take the bot ~12.9 simulated
  // minutes (qollqas 5:42, Sacsayhuamán 7:46, the withdrawal 8:18, pircas 9:03, the ring 9:51, the
  // regrouped column 12:55). A human is far slower; the band only catches a collapsed or endless run.
  expect(out.minutes, why).toBeGreaterThanOrEqual(10);
  expect(out.minutes, why).toBeLessThanOrEqual(20);
  expect(out.mapSize, 'the model mission runs on 320 m').toBe(320);
  expect(out.site).toBe('cusco_inca_site');
  expect(out.won, why).toBe(true);
  expect(errors).toEqual([]);
});

test('plays m2 Chavín from the community through the centre and the documented decline', async ({ page }) => {
  test.setTimeout(900_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await installCampaignBot(page);
  await installHeritageClick(page);
  await page.goto('/?mission=m2_chavin&seed=900&fog=0&low=1&noloop=1&intro=0');
  await page.waitForFunction(() => (window as unknown as { game?: unknown }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });
  const overlay = page.locator('.ed-overlay', { hasText: 'Chavín de Huántar: la piedra y el agua' });
  await overlay.getByRole('button', { name: /COMENZAR MISIÓN/ }).click();
  await overlay.waitFor({ state: 'detached', timeout: 15_000 });

  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const bot = (window as unknown as CampaignBotWindow).__campaignBot;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    const res = () => g.players[0].resources;
    const state = (id: string) => m.getObjectiveState(id) as string;
    const units = (kind?: string) =>
      [...g.units.values()].filter((u: any) => u.owner === 0 && !u.dead && (!kind || u.kind === kind)) as any[];
    const workers = () => units('worker');
    const priest = () => units('priest')[0];
    const center = [...g.buildings.values()].find((b: any) => b.owner === 0 && b.kind === 'center') as any;
    if (!center || workers().length < 3) return { setup: false };
    const order = (unit: any, o: any) =>
      g.executeCommand({ kind: 'order', unitIds: [unit.id], order: o, clear: true }, false);
    const nearest = (from: any, filter: (n: any) => boolean) =>
      ([...g.resourceNodes.values()].filter((n: any) => !n.dead && !n.depleted && filter(n)) as any[]).sort(
        (a, b) => Math.hypot(a.pos.x - from.x, a.pos.z - from.z) - Math.hypot(b.pos.x - from.x, b.pos.z - from.z),
      )[0];
    const placed = new Map<string, any[]>();
    const place = (kind: string, at: { x: number; z: number }, builder: any): any => {
      const spot = g.findFreeSpot(at.x, at.z, kind === 'farm' ? 3 : 2);
      if (!spot || !g.executeCommand({ kind: 'place', building: kind, x: spot.x, z: spot.z }, false)) return null;
      const b = [...g.buildings.values()].find(
        (c: any) => c.owner === 0 && c.kind === kind && !c.dead && c.pos.x === spot.x && c.pos.z === spot.z,
      ) as any;
      if (!b) return null;
      placed.set(kind, [...(placed.get(kind) ?? []), b]);
      order(builder, { kind: 'build', entityId: b.id });
      return b;
    };
    const canRetask = (unit: any) => (unit.carryCountNow?.() ?? 0) === 0 && unit.orderQueue[0]?.kind !== 'deliver';
    const gatherFrom = (unit: any, resource: string, near?: { x: number; z: number }) => {
      if (!canRetask(unit)) return;
      const node = nearest(near ?? unit.pos, (n) => n.resource === resource);
      if (node) order(unit, { kind: 'gather', entityId: node.id });
    };
    const farms = () => (placed.get('farm') ?? []).filter((f) => f.constructionComplete && !f.dead);
    const gatherFood = (unit: any) => {
      if (!canRetask(unit)) return;
      const farm = farms()[0];
      if (farm) order(unit, { kind: 'gather', entityId: farm.id });
      else gatherFrom(unit, 'food', g.playerCenter(0));
    };
    const point = (id: string) => {
      const def = m.def.objectives.find((o: any) => o.id === id);
      return g.resolveMissionPoint(def.pos ?? { ref: 'site', dx: 0, dz: 0 }) as { x: number; z: number };
    };
    const waitBuilt = (building: any) => {
      let waited = 0;
      while (building && !building.constructionComplete && !building.dead && waited < 180 && !bot.ended()) {
        bot.run(5);
        waited += 5;
      }
    };
    const runFor = (id: string, cap: number, action: () => void) => {
      let waited = 0;
      while (state(id) !== 'completed' && waited < cap && !bot.ended()) {
        action();
        bot.run(5);
        waited += 5;
      }
      return waited;
    };
    const work = (p: { x: number; z: number }, id: string, ids: number[], cap = 150) =>
      runFor(id, cap, () => bot.move(ids, p.x, p.z));
    const keep = (resource: string, amount: number, cap: number, near: { x: number; z: number }) => {
      let waited = 0;
      while ((res()[resource] ?? 0) < amount && waited < cap && !bot.ended()) {
        for (const u of workers()) gatherFrom(u, resource, near);
        bot.run(5);
        waited += 5;
      }
      return waited;
    };
    const supply = (stone: number, wood: number, food: number, near: { x: number; z: number }, cap = 900) => {
      let waited = 0;
      while ((res().stone < stone || res().wood < wood || res().food < food) && waited < cap && !bot.ended()) {
        for (const u of workers()) {
          if (res().stone < stone) gatherFrom(u, 'stone', near);
          else if (res().wood < wood) gatherFrom(u, 'wood', g.playerCenter(0));
          else gatherFood(u);
        }
        bot.run(5);
        waited += 5;
      }
      return waited;
    };
    const abort = (why: string) => ({
      setup: true,
      aborted: why,
      phase: g.sitePhase,
      states: Object.fromEntries(m.def.objectives.map((o: any) => [o.id, state(o.id)])),
      resources: { ...res() },
      time: bot.time(),
    });

    const site = m.getObjectiveAnchor('a1_explorar') as { x: number; z: number };
    const base = g.playerCenter(0);
    const quarry = point('a1_canteras');
    const templeB = point('a1_monticulo');
    const templeA = point('a3_portada');

    // Act I: explore, the Depósito, the quarry, the stockpile, the first mound.
    runFor('a1_explorar', 180, () =>
      bot.move(
        workers().map((u) => u.id),
        site.x,
        site.z,
      ),
    );
    const mill = place('mill', { x: base.x + 16, z: base.z + 12 }, workers()[0]);
    waitBuilt(mill);
    runFor('a1_canteras', 240, () => bot.move([workers()[0].id], quarry.x, quarry.z));
    bot.move(
      workers().map((u) => u.id),
      quarry.x,
      quarry.z,
    );
    supply(130, 70, 90, quarry);
    const startMound = m.callableAt('chavin_edificio_b')[0];
    if (!startMound?.ready) return abort('mound not ready');
    m.activateObjective(startMound.def.id);
    const crew = workers()
      .slice(0, 3)
      .map((u) => u.id);
    work(templeB, 'a1_monticulo', crew);

    // Act II: platforms, drainage gate, gallery, chacras, consolidation.
    supply(170, 90, 120, quarry);
    const startPlatforms = m.callableAt('chavin_edificio_b').find((c: any) => c.def.id === 'a2_plataformas');
    if (!startPlatforms?.ready) return abort('platforms not ready');
    m.activateObjective(startPlatforms.def.id);
    work(templeB, 'a2_plataformas', crew);
    if (state('a2_canal') === 'activo' && !g.isCanalOpen()) g.toggleCanal();
    bot.run(3);
    work(point('a2_galeria'), 'a2_galeria', [crew[0]], 120);
    // Farms cost food and wood: stock both before ordering them, or the placement is refused.
    keep('wood', 220, 300, base);
    keep('food', 220, 300, base);
    const farmSpots = [
      { x: base.x + 8, z: base.z + 8 },
      { x: base.x - 8, z: base.z + 10 },
      { x: base.x + 10, z: base.z - 8 },
      { x: base.x - 10, z: base.z - 10 },
      { x: base.x + 24, z: base.z + 16 },
      { x: base.x + 24, z: base.z + 2 },
      { x: base.x - 20, z: base.z + 2 },
      { x: base.x - 4, z: base.z + 24 },
    ];
    const farmBuildings: any[] = [];
    for (const spot of farmSpots) {
      if (farmBuildings.length >= 2) break;
      const farm = place('farm', spot, workers()[farmBuildings.length + 1]);
      if (farm) farmBuildings.push(farm);
    }
    for (const farm of farmBuildings) waitBuilt(farm);
    if (farmBuildings.length < 2 || farmBuildings.some((farm) => !farm.constructionComplete))
      return abort(
        `farms not built ${JSON.stringify({
          farms: farmBuildings.map((farm) => ({ done: farm.constructionComplete, dead: farm.dead, pos: farm.pos })),
          progress: m.getObjectiveProgress('a2_chacras'),
        })}`,
      );
    work(point('a2_consolidar'), 'a2_consolidar', crew, 180);

    // Act III: fine stone, stonework, plaza, portada, water rite, Lanzón, great pilgrimage.
    const fine = point('a3_piedra_fina');
    const mill2 = place('mill', { x: fine.x + 10, z: fine.z + 10 }, workers()[1]);
    waitBuilt(mill2);
    supply(190, 90, 150, fine);
    bot.research('chavin_stonework');
    runFor('a3_canteria', 180, () => {});
    // The research spends food and wood: restock before each turn.
    supply(220, 120, 160, fine);
    const startPlaza = m.callableAt('chavin_plaza_circular').find((c: any) => c.def.id === 'a3_plaza');
    if (!startPlaza?.ready) return abort('plaza not ready');
    m.activateObjective(startPlaza.def.id);
    work(point('a3_plaza'), 'a3_plaza', crew, 240);
    supply(220, 130, 180, fine);
    const startPortada = m.callableAt('chavin_edificio_a').find((c: any) => c.def.id === 'a3_portada');
    if (!startPortada?.ready) return abort('portada not ready');
    m.activateObjective(startPortada.def.id);
    work(templeA, 'a3_portada', crew, 240);
    if (g.isCanalOpen()) g.toggleCanal();
    runFor('a3_agua', 30, () => {});
    if (!g.isCanalOpen()) g.toggleCanal();
    runFor('a3_agua_abrir', 30, () => {});
    const pr = priest();
    if (!pr) return abort('no priest');
    work(point('a3_lanzon'), 'a3_lanzon', [crew[0], crew[1], pr.id], 150);
    keep('food', 260, 300, base);
    work(point('a3_gran_peregrinacion'), 'a3_gran_peregrinacion', crew, 240);

    // Act IV: Edificio A, pututos, fair, tour, maintenance, closing.
    const startA = m.callableAt('chavin_edificio_a').find((c: any) => c.def.id === 'a4_edificio_a');
    if (!startA?.ready) return abort('edificio A not ready');
    m.activateObjective(startA.def.id);
    supply(140, 70, 140, fine);
    work(templeA, 'a4_edificio_a', crew, 240);
    const pr2 = priest();
    work(point('a4_pututos'), 'a4_pututos', [crew[0], pr2.id], 150);
    // The tour comes before the final works: they no longer wait for it, so doing it later races the ending.
    const stops: { id: string; x: number; z: number }[] = [
      { id: 'chavin_plaza_circular', x: 172.5, z: 140 },
      { id: 'chavin_edificio_b', x: 134, z: 140 },
      { id: 'chavin_edificio_a', x: 150, z: 167.5 },
      { id: 'chavin_portada', x: 183, z: 167.5 },
      { id: 'chavin_galeria', x: 162, z: 140 },
    ];
    for (const stop of stops) {
      bot.move([crew[0]], stop.x, stop.z);
      bot.run(15);
      bot.visit(stop.id);
      bot.run(2);
    }
    keep('wood', 160, 300, base);
    const fair = m.getObjectiveAnchor('a4_mercado') as { x: number; z: number };
    const market = place('market', fair, workers()[3]);
    waitBuilt(market);
    if (!market || !market.constructionComplete) return abort('market not built');
    work(m.getObjectiveAnchor('a4_feria') as { x: number; z: number }, 'a4_feria', [crew[0], crew[1]], 150);
    supply(100, 50, 100, fine);
    work(point('a4_mantenimiento'), 'a4_mantenimiento', crew, 180);
    work(point('a4_cierre'), 'a4_cierre', crew, 120);
    return {
      setup: true,
      time: bot.time(),
      minutes: Math.round(bot.time() / 6) / 10,
      won: m.won,
      ended: m.ended,
      phase: g.sitePhase,
      states: Object.fromEntries(m.def.objectives.map((o: any) => [o.id, state(o.id)])),
      resources: { ...res() },
    };
  });

  console.log('[chavin-pace]', JSON.stringify({ minutes: out.minutes, time: out.time, phase: out.phase }));
  expect(out.setup, JSON.stringify(out)).toBe(true);
  expect(out.aborted, JSON.stringify(out)).toBeUndefined();
  for (const id of [
    'a1_monticulo',
    'a2_plataformas',
    'a2_canal',
    'a2_galeria',
    'a2_chacras',
    'a2_consolidar',
    'a3_piedra_fina',
    'a3_canteria',
    'a3_plaza',
    'a3_portada',
    'a3_agua',
    'a3_agua_abrir',
    'a3_lanzon',
    'a3_gran_peregrinacion',
    'a4_edificio_a',
    'a4_pututos',
    'a4_feria',
    'a4_recorrido',
    'a4_mantenimiento',
    'a4_cierre',
  ]) {
    expect(out.states[id], JSON.stringify(out)).toBe('completed');
  }
  expect(out.phase).toBe('decline');
  expect(out.won, JSON.stringify(out)).toBe(true);
  expect(out.ended, JSON.stringify(out)).toBe(true);
  expect(out.minutes, JSON.stringify(out)).toBeGreaterThan(12);
  // Measured 54 min of simulated time on the automated path (2026-12): above the 30-40 min target, recorded
  // as an exception in chavin-model-mission.md. The bot hauls inefficiently; the band keeps regressions visible.
  expect(out.minutes, JSON.stringify(out)).toBeLessThan(60);
  expect(errors).toEqual([]);
});

test('plays m3 Moche with real movement, adobe works and the exchange', async ({ page }) => {
  test.setTimeout(720_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await installCampaignBot(page);
  await installHeritageClick(page);
  await page.goto('/?mission=m3_moche_recuay&seed=400&fog=0&low=1&noloop=1&intro=0');
  await page.waitForFunction(() => (window as unknown as { game?: unknown }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });
  const overlay = page.locator('.ed-overlay');
  await page.getByRole('button', { name: /COMENZAR MISIÓN/i }).click({ timeout: 30_000 });
  await overlay.waitFor({ state: 'detached', timeout: 15_000 });

  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const bot = (window as unknown as CampaignBotWindow).__campaignBot;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    const base = g.playerCenter(0) as { x: number; z: number };
    const canal = g.resolveMissionPoint({ ref: 'canal', dx: 0, dz: 0 }) as { x: number; z: number };
    const center = [...g.buildings.values()].find((b: any) => b.owner === 0 && b.kind === 'center' && !b.dead) as any;
    const workers = () =>
      [...g.units.values()].filter((u: any) => u.owner === 0 && u.kind === 'worker' && !u.dead) as any[];
    if (!center || workers().length < 4) return { setup: false };

    const order = (unit: any, o: any) =>
      g.executeCommand({ kind: 'order', unitIds: [unit.id], order: o, clear: true }, false);
    const at = (id: string) => {
      const objective = m.def.objectives.find((o: any) => o.id === id);
      if (!objective)
        throw new Error(`missing objective ${id}; have ${m.def.objectives.map((o: any) => o.id).join(',')}`);
      return g.resolveMissionPoint(objective.pos) as { x: number; z: number };
    };
    const clay = at('a2_arcilla');
    const state = (id: string) => bot.state(id);
    const placed = new Map<string, any[]>();
    const place = (
      kind: string,
      p: { x: number; z: number },
      builder: any,
      size = 3,
      accept?: (spot: { x: number; z: number }) => boolean,
    ): any => {
      // With a validator, search outward until a solar passes it; without one, keep the first free spot.
      for (let r = 0; r <= (accept ? 20 : 0); r += 4) {
        for (let a = 0; a < (accept ? 12 : 1); a++) {
          const q = accept
            ? { x: p.x + Math.cos((a / 12) * Math.PI * 2) * r, z: p.z + Math.sin((a / 12) * Math.PI * 2) * r }
            : p;
          const spot = g.findFreeSpot(q.x, q.z, size, kind);
          if (!spot || (accept && !accept(spot))) continue;
          if (!g.executeCommand({ kind: 'place', building: kind, x: spot.x, z: spot.z }, false)) {
            if (accept) continue;
            return null;
          }
          const b = [...g.buildings.values()].find(
            (c: any) => c.owner === 0 && c.kind === kind && !c.dead && c.pos.x === spot.x && c.pos.z === spot.z,
          ) as any;
          if (!b) {
            if (accept) continue;
            return null;
          }
          placed.set(kind, [...(placed.get(kind) ?? []), b]);
          if (builder && !builder.dead) bot.build([builder.id], b.id);
          return b;
        }
      }
      return null;
    };
    /** A market with a real approach for a caravan: the exchange is a game goal, not a pathing lottery. */
    const placeMarket = (p: { x: number; z: number }, builder: any, from?: any): any => {
      // A market's own footprint is 3: check the stand ring as it will be once the building stands.
      const reach = (from?.radius ?? 3) + 1.4;
      const approachOk = (spot: { x: number; z: number }): boolean =>
        from
          ? g.pathfinder.findApproachPath(from.pos.x, from.pos.z, spot.x, spot.z, Math.max(0.5, reach - 0.6), 0, {
              footprintRadius: 3,
            }).length > 0
          : g.pathfinder.standCapacity(spot.x, spot.z, reach, 0, { footprintRadius: 3 }) > 0;
      return place('market', p, builder, 3, approachOk);
    };
    const waitBuild = (b: any, cap = 180): void => {
      let waited = 0;
      while (b && !b.dead && !b.constructionComplete && waited < cap && !bot.ended()) {
        bot.run(3);
        waited += 3;
      }
    };
    /** Run until the objective completes, keeping the crew busy each tick. */
    const wait = (id: string, cap: number, onTick: () => void = () => {}): string => {
      let waited = 0;
      while (state(id) !== 'completed' && waited < cap && !bot.ended()) {
        onTick();
        bot.run(3);
        waited += 3;
      }
      return state(id);
    };
    const train = (unit: string) => {
      if (center.dead || (center.productionQueue?.length ?? 0) >= 2) return;
      g.executeCommand({ kind: 'train', buildingId: center.id, unit }, false);
    };
    /** The bigger work turns need five hands: train up to `n` before asking for them. */
    const ensureWorkers = (n: number) => {
      let waited = 0;
      while (workers().length < n && waited < 300 && !bot.ended()) {
        train('worker');
        bot.run(3);
        waited += 3;
      }
    };
    /**
     * Keep the stores above a turn's materials with the spare hands (the last workers), so the crew
     * already holding a work ring is not pulled away. Retasks explicitly: `bot.gather` leaves a worker
     * on its current resource.
     */
    const forceGather = (ids: number[], resource: string, near: { x: number; z: number }) => {
      for (const id of ids) {
        const u = g.units.get(id);
        if (!u || u.dead || u.carryCountNow() > 0 || u.orderQueue[0]?.kind === 'deliver') continue;
        const node = ([...g.resourceNodes.values()] as any[])
          .filter((n) => !n.dead && !n.depleted && n.resource === resource)
          .sort(
            (a, b) => Math.hypot(a.pos.x - near.x, a.pos.z - near.z) - Math.hypot(b.pos.x - near.x, b.pos.z - near.z),
          )[0];
        if (node) order(u, { kind: 'gather', entityId: node.id });
      }
    };
    const stock = (need: { wood?: number; stone?: number; food?: number; silver?: number }, cap = 600) => {
      let waited = 0;
      const short = () =>
        (need.wood ?? 0) > bot.resources().wood ||
        (need.stone ?? 0) > bot.resources().stone ||
        (need.food ?? 0) > bot.resources().food ||
        (need.silver ?? 0) > bot.resources().silver;
      while (short() && waited < cap && !bot.ended()) {
        const spare = workers().slice(-5);
        if (need.stone && spare[0]) forceGather([spare[0].id], 'stone', clay);
        if (need.stone && spare[1]) forceGather([spare[1].id], 'stone', clay);
        if (need.wood && spare[2]) forceGather([spare[2].id], 'wood', base);
        if (need.food && spare[3] && farms[0]) order(spare[3], { kind: 'gather', entityId: farms[0].id });
        if (need.silver && spare[4]) forceGather([spare[4].id], 'silver', clay);
        bot.run(3);
        waited += 3;
      }
    };
    const farmCrew = (farms: any[]) => {
      const crew = workers().slice(0, farms.length);
      for (const [i, w] of crew.entries()) {
        const farm = farms[i];
        if (farm && !farm.dead && w.orderQueue.length === 0) order(w, { kind: 'gather', entityId: farm.id });
      }
    };
    const gather = (n: number, resource: string, near: { x: number; z: number }) => {
      bot.gather(
        workers()
          .slice(0, n)
          .map((u) => u.id),
        resource,
        near,
      );
    };
    const crew = (n: number, p: { x: number; z: number }) => {
      const ids = workers()
        .slice(0, n)
        .map((u) => u.id);
      bot.move(ids, p.x, p.z);
      return ids;
    };
    /** Send a crew to a work ring once and let the turn run; a player does not re-click every second. */
    const hold = (id: string, n: number, p: { x: number; z: number }, cap = 300): string => {
      crew(n, p);
      let waited = 0;
      while (state(id) !== 'completed' && waited < cap && !bot.ended()) {
        bot.run(2);
        waited += 2;
      }
      return state(id);
    };
    /** Scripted progression starts the turn; visible-panel coverage is in the Moche campaign E2E. */
    const work = (id: string, cap = 180): string => {
      m.activateObjective(id);
      let waited = 0;
      while (state(id) !== 'completed' && waited < cap && !bot.ended()) {
        bot.run(2);
        waited += 2;
      }
      return state(id);
    };

    const marks: Record<string, number> = {};
    const mark = (name: string) => (marks[name] = Math.round(bot.time() / 6) / 10);
    /** Walk a worker to an intake and open its branch once the gate has its crew. */
    const openBranch = (id: string, index: number): string => {
      let waited = 0;
      order(workers()[0], { kind: 'move', target: at(id) });
      while (g.branchGateState(index).blocked !== null && waited < 240 && !bot.ended()) {
        bot.run(1);
        waited += 1;
      }
      g.toggleCanalBranch(index);
      bot.run(2);
      return state(id);
    };

    // Act I: the canal, the community's turn of water, three irrigated plots and the Depósito.
    const scoutWorker = workers()[0];
    order(scoutWorker, { kind: 'move', target: canal });
    train('worker');
    g.toggleCanal();
    bot.run(1);
    const acequia = openBranch('a1_turno_comunidad', 0);
    const fieldsAt = at('a1_campos_comunidad');
    const farms: any[] = [];
    for (let i = 0; i < 12 && farms.length < 3; i++) {
      const farm = place('farm', { x: fieldsAt.x - 8 + i * 8, z: fieldsAt.z + 6 }, workers()[i % workers().length]);
      if (farm) farms.push(farm);
      bot.run(0.5);
    }
    train('worker');
    for (const farm of farms) waitBuild(farm);
    // The Depósito sits by the clay bank, as a player shortens the adobe haul.
    const mill = place('mill', { x: clay.x - 12, z: clay.z - 10 }, workers()[0]);
    waitBuild(mill);
    const sown = state('a1_campos_comunidad');
    mark('act1');

    // The caravan's call: the escort climbs while the crews dig, as the guide asks.
    const rescueAt = at('a2_rescate');
    const escort = () => {
      if (state('a2_rescate') !== 'activo') return;
      for (const u of g.units.values() as Iterable<any>)
        if (u.owner === 0 && !u.dead && (u.kind === 'moche_warrior' || u.kind === 'musketeer') && !u.orderQueue.length)
          order(u, { kind: 'attack_move', target: rescueAt });
    };
    const rescueCrew = () =>
      [...g.units.values()].filter(
        (u: any) => u.owner === 0 && !u.dead && (u.kind === 'moche_warrior' || u.kind === 'musketeer'),
      ).length;
    let firstFight = 0;
    const watchRescue = () => {
      escort();
      if (!firstFight && [...g.units.values()].some((u: any) => u.owner === 1 && u.hp < u.maxHp)) {
        firstFight = 1;
        mark('fight');
      }
      if (state('a2_rescate') === 'completed' && marks.rescue === undefined) mark('rescue');
    };

    // Act II: clay from the bank, the mud turn, the works' stock and the huacas' turns.
    const clayed = wait('a2_arcilla', 900, () => {
      watchRescue();
      gather(4, 'stone', clay);
      farmCrew(farms);
      train('worker');
    });
    if (clayed !== 'completed')
      return {
        setup: true,
        aborted: 'clay not done',
        states: Object.fromEntries(m.def.objectives.map((o: any) => [o.id, state(o.id)])),
      };
    const mudAt = at('a2_barro');
    stock({ wood: 80 });
    const mud = hold('a2_barro', 2, mudAt, 120);
    const stocked = wait('a2_acopio', 900, () => {
      watchRescue();
      const hands = workers();
      for (const [i, w] of hands.entries()) {
        if (w.orderQueue.length > 0) continue;
        if (i < 2 && farms[i] && !farms[i].dead) order(w, { kind: 'gather', entityId: farms[i].id });
        else forceGather([w.id], i % 3 === 0 ? 'wood' : 'stone', i % 3 === 0 ? base : clay);
      }
      train('worker');
    });
    // The road is cleared before the rain asks for every hand.
    const rescued = wait('a2_rescate', 240, watchRescue);
    const escortLeft = rescueCrew();
    mark('rain');
    // The El Niño rain: four hands to the yard and one to the gate, at the same time.
    const rainCrew = workers();
    const yardAt = at('a2_tendal');
    const near = (p: { x: number; z: number }) =>
      [...rainCrew].sort((a, b) => Math.hypot(a.pos.x - p.x, a.pos.z - p.z) - Math.hypot(b.pos.x - p.x, b.pos.z - p.z));
    const yardCrew = near(yardAt).slice(0, 5);
    const gateHand = near(canal).find((u) => !yardCrew.includes(u));
    bot.move(
      yardCrew.map((u) => u.id),
      yardAt.x,
      yardAt.z,
    );
    if (gateHand) order(gateHand, { kind: 'move', target: canal });
    let rain = 0;
    while (state('a2_lluvia') !== 'completed' && rain < 130 && !bot.ended()) {
      if (g.isCanalOpen() && g.canalGateState().blocked === null) g.toggleCanal();
      bot.run(1);
      rain += 1;
    }
    const yard = state('a2_tendal');
    const gate = state('a2_compuerta');
    mark('clear');
    const startLuna = m.callableAt('moche_huaca_luna')[0];
    if (!startLuna?.ready) {
      return {
        setup: true,
        aborted: 'Luna start not ready',
        states: Object.fromEntries(m.def.objectives.map((o: any) => [o.id, state(o.id)])),
        resources: bot.resources(),
        mudProgress: m.getObjectiveProgress('a2_barro'),
        mudCrew: workers().filter((w) => Math.hypot(w.pos.x - mudAt.x, w.pos.z - mudAt.z) <= 50).length,
      };
    }
    m.activateObjective(startLuna.def.id);
    stock({ stone: 100, wood: 50, food: 120 });
    const lunaAt = at('a2_luna_relleno');
    ensureWorkers(9);
    const fill = hold('a2_luna_relleno', 4, lunaAt);
    const phaseAfterFill = g.sitePhase;
    // Shut against the flood, the canal has to run again before the new temple goes up.
    if (!g.isCanalOpen()) g.toggleCanal();
    bot.run(1);
    ensureWorkers(5);
    stock({ stone: 120, wood: 60, food: 120 });
    const temple = hold('a2_luna_nuevo', 5, lunaAt);
    const phaseAfterTemple = g.sitePhase;
    mark('act3');

    // Act III: the Sol's first body, then houses and the three workshops, metal first.
    const solAt = at('a3_sol_cuerpo');
    const startSol = m.callableAt('moche_huaca_sol').find((c: any) => c.def.id === 'a3_sol_cuerpo');
    if (!startSol?.ready)
      return {
        setup: true,
        aborted: 'Sol start not ready',
        states: Object.fromEntries(m.def.objectives.map((o: any) => [o.id, state(o.id)])),
        workers: workers().length,
        offer: m.callableAt('moche_huaca_sol').map((c: any) => [c.def.id, c.ready]),
      };
    m.activateObjective(startSol.def.id);
    stock({ stone: 60, wood: 30, food: 60 });
    const solBody = hold('a3_sol_cuerpo', 4, solAt);
    const builders = workers();
    // The residential sector west/south of the urban core, inside the mission's house zone.
    const houseSpots = [
      { x: 143, z: 150 },
      { x: 143, z: 158 },
      { x: 143, z: 166 },
      { x: 143, z: 174 },
    ];
    const houses = houseSpots.map((spot, i) => {
      stock({ wood: 60 }, 120);
      return place('house', spot, builders[i % builders.length], 2);
    });
    for (const house of houses) waitBuild(house, 120);
    stock({ wood: 200, silver: 60 });
    const metalShop = place('arsenal', { x: 205, z: 177 }, workers()[0], 3);
    waitBuild(metalShop, 240);
    stock({ silver: 30, wood: 20, food: 40 });
    const metalLot = work('a3_metal_lote');
    stock({ wood: 100, silver: 40 });
    const ceramic = place('smelter', { x: 188, z: 162 }, builders[0], 2);
    waitBuild(ceramic);
    // The potters' firing consumes clay and firewood at the workshop.
    stock({ stone: 40, wood: 20, food: 20 });
    const ceramicsLot = work('a3_ceramica_lote');
    stock({ wood: 100 });
    const textile = place('sawmill', { x: 205, z: 160 }, builders[1], 2);
    waitBuild(textile);
    stock({ wood: 40, food: 20 });
    const textileLot = work('a3_textil_lote');
    // The sector that waited gets its water and two fields.
    const cityAcequia = openBranch('a3_acequia_ciudad', 1);
    const cityFieldsAt = at('a3_campos_ciudad');
    for (let i = 0; i < 2; i++) {
      stock({ wood: 60 }, 120);
      const farm = place('farm', { x: cityFieldsAt.x - 6 + i * 12, z: cityFieldsAt.z + 6 }, workers()[i]);
      waitBuild(farm);
    }
    const cityFields = state('a3_campos_ciudad');
    ensureWorkers(5);
    const summit = m.callableAt('moche_huaca_sol').find((c: any) => c.def.id === 'a3_sol_cumbre');
    if (!summit?.ready)
      return {
        setup: true,
        aborted: 'summit not ready',
        states: Object.fromEntries(m.def.objectives.map((o: any) => [o.id, state(o.id)])),
        res: bot.resources(),
        marks,
      };
    m.activateObjective(summit.def.id);
    stock({ stone: 80, wood: 30, food: 60 });
    const solSummit = hold('a3_sol_cumbre', 5, at('a3_sol_cumbre'));
    const phaseAfterSummit = g.sitePhase;
    mark('act4');

    // Act IV: the plaza and its basket, the escort, the two fights for the road, and the caravan.
    stock({ wood: 200, silver: 40 });
    const marketAt = at('a4_feria');
    const market = placeMarket(marketAt, workers()[0]);
    waitBuild(market, 240);
    bot.run(2);
    const plazaBuilt = state('a4_feria');
    mark('plaza');
    // The workshop basket is put together at the urban core's field card: the three work turns' goods.
    const carrier = workers()[0];
    if (carrier && !carrier.dead) order(carrier, { kind: 'move', target: at('a4_entregar_bienes') });
    const craftGoods = [...m.craftedGoods().entries()];
    let deliverWait = 0;
    while (state('a4_entregar_bienes') !== 'completed' && deliverWait < 300 && !bot.ended()) {
      bot.deliver('moche_nucleo_urbano', 'Entregar bienes');
      bot.run(4);
      deliverWait += 4;
    }
    const supplyGoods = state('a4_entregar_bienes');
    mark('basket');
    stock({ wood: 180, silver: 40 });
    mark('casaStock');
    const casa = place('barracks', { x: marketAt.x - 26, z: marketAt.z + 6 }, workers()[1], 3);
    waitBuild(casa, 240);
    const army = () =>
      [...g.units.values()].filter(
        (u: any) => u.owner === 0 && !u.dead && (u.kind === 'moche_warrior' || u.kind === 'musketeer'),
      ) as any[];
    const enemies = () =>
      [...g.units.values()].filter((u: any) => u.owner === 1 && !u.dead && u.kind !== 'worker') as any[];
    const armed = army().length;
    /** Raise the escort to `n`, feeding the queue from the stores as a player does. */
    const raise = (n: number) => {
      let waited = 0;
      while (army().length < n && waited < 600 && !bot.ended()) {
        stock({ food: 80, silver: 40, wood: 40 }, 60);
        if ((casa?.productionQueue?.length ?? 0) < 2)
          g.executeCommand({ kind: 'train', buildingId: casa.id, unit: 'moche_warrior' }, false);
        bot.run(3);
        waited += 3;
      }
    };
    mark('armed');
    raise(8);
    mark('muster');
    const frontier = at('a4_frontera');
    const muster = army().length;
    const push = (id: string, cap: number): string => {
      let waited = 0;
      while (state(id) !== 'completed' && waited < cap && !bot.ended()) {
        // Like a player reading the panel's enemy count: go for the nearest one still on the ground.
        const foes = enemies().filter((e) => Math.hypot(e.pos.x - frontier.x, e.pos.z - frontier.z) < 30);
        for (const u of army()) {
          if (u.orderQueue.length > 0) continue;
          const gap = (e: any) => Math.hypot(e.pos.x - u.pos.x, e.pos.z - u.pos.z);
          const foe = foes.sort((a, b) => gap(a) - gap(b))[0];
          if (foe) order(u, { kind: 'attack_move', target: { x: foe.pos.x, z: foe.pos.z } });
          else if (Math.hypot(u.pos.x - frontier.x, u.pos.z - frontier.z) > 10)
            order(u, { kind: 'attack_move', target: frontier });
        }
        // Reinforce from the stores without leaving the line: gathering for it mid-fight cost the post.
        // With nobody left to fight, a thinned escort is what holds the act up: gather for the next warrior.
        if (foes.length === 0 && army().length < 4) stock({ food: 40, wood: 30, silver: 20 }, 60);
        if (army().length < 8 && casa && !casa.dead && casa.productionQueue.length < 1)
          g.executeCommand({ kind: 'train', buildingId: casa.id, unit: 'moche_warrior' }, false);
        bot.run(2);
        waited += 2;
      }
      return state(id);
    };
    const climb = push('a4_frontera', 300);
    const road = push('a4_ruta', 300);
    const afterFirst = army().length;
    mark('road');
    stock({ wood: 200, silver: 40 });
    const postAt = at('a4_puesto_sierra');
    // Refit before the post goes up: raising it is what brings them back.
    raise(8);
    // All eight on the spot first: building with half of them still on the road lost the fight in two halves.
    const mustered = () => army().every((u) => Math.hypot(u.pos.x - postAt.x, u.pos.z - postAt.z) < 14);
    for (let waited = 0; !mustered() && waited < 180 && !bot.ended(); waited += 3) {
      for (const u of army())
        if (u.orderQueue.length === 0 && Math.hypot(u.pos.x - postAt.x, u.pos.z - postAt.z) >= 14)
          order(u, { kind: 'move', target: postAt });
      bot.run(3);
    }
    mark('refit');
    let post = placeMarket(postAt, workers()[1], market);
    waitBuild(post, 300);
    bot.run(2);
    const postBuilt = state('a4_puesto_sierra');
    const defence = push('a4_defensa', 400);
    const afterSecond = army().length;
    const postHp = post && !post.dead ? Math.round((post.hp / post.maxHp) * 100) : 0;
    const enemyLeft = enemies().length;
    mark('truce');
    // The guide says it: a post that fell is raised again before the caravan leaves.
    if (!post || post.dead) {
      stock({ wood: 200, silver: 40 });
      post = placeMarket(postAt, workers()[1], market);
      waitBuild(post, 300);
    }
    // The exchange adds people (caravans) to a town already near its dwellings' cap.
    for (let i = 0; i < 2 && g.players[0].populationUsed >= g.players[0].populationCap; i++) {
      const extra = place('house', { x: 143 + i * 12, z: 178 + i * 4 }, builders[i % builders.length], 2);
      waitBuild(extra, 120);
    }
    const caravans = () =>
      [...g.units.values()].filter((u: any) => u.owner === 0 && u.kind === 'caravan' && !u.dead) as any[];
    // Form one caravan at the plaza and send it along the route: an arrival unloads goods from the stores.
    const trainCaravan = (): any => {
      if (!market || market.dead) return null;
      const before = caravans().length;
      g.executeCommand({ kind: 'train', buildingId: market.id, unit: 'caravan' }, false);
      let waited = 0;
      while (caravans().length <= before && waited < 180 && !bot.ended()) {
        bot.run(2);
        waited += 2;
      }
      return caravans().at(-1) ?? null;
    };
    const sendCaravan = (caravan: any): void => {
      if (!caravan || !post || !market) return;
      // Walk clear of the market's footprint before taking the route: a unit trained against the
      // building can have no path out of the cell it spawned in.
      if (Math.hypot(caravan.pos.x - market.pos.x, caravan.pos.z - market.pos.z) < 8) {
        let clearWait = 0;
        while (
          Math.hypot(caravan.pos.x - market.pos.x, caravan.pos.z - market.pos.z) < 8 &&
          clearWait < 40 &&
          !bot.ended()
        ) {
          order(caravan, { kind: 'move', target: { x: market.pos.x + 9, z: market.pos.z + 9 } });
          bot.run(2);
          clearWait += 2;
        }
        // Still wedged against the building: start the trip from the nearest open cell instead.
        if (Math.hypot(caravan.pos.x - market.pos.x, caravan.pos.z - market.pos.z) < 8) {
          const open = g.pathfinder.nearestWalkablePoint(market.pos.x + 9, market.pos.z + 9, g.pathfinder.grid.cols, 6);
          if (open) caravan.pos.set(open.x, g.terrain.getHeight(open.x, open.z), open.z);
        }
      }
      g.executeCommand(
        {
          kind: 'order',
          unitIds: [caravan.id],
          order: { kind: 'trade', entityId: post.id, origin: { x: market.pos.x, z: market.pos.z } },
          clear: true,
        },
        false,
      );
    };
    // Keep the stores above what each arrival unloads; a wasted trip is retried with a new caravan.
    // One caravan makes both round trips: a second one trained against the same market can find the
    // post's approach taken.
    let exchangeCaravan: any = null;
    const supplyTrip = (objective: string): string => {
      let waited = 0;
      while (state(objective) !== 'completed' && waited < 900 && !bot.ended()) {
        stock({ food: 60 }, 300);
        if (!exchangeCaravan || exchangeCaravan.dead) exchangeCaravan = trainCaravan();
        sendCaravan(exchangeCaravan);
        let trip = 0;
        while (state(objective) !== 'completed' && trip < 150 && !bot.ended()) {
          bot.run(3);
          trip += 3;
        }
        waited += trip;
      }
      // Back to the plaza for the next trip, and off the post's approach.
      if (exchangeCaravan && !exchangeCaravan.dead) {
        order(exchangeCaravan, { kind: 'move', target: { x: market.pos.x + 5, z: market.pos.z + 5 } });
        bot.run(8);
      }
      return state(objective);
    };
    const supplyFood = supplyTrip('a4_llevar_comida');
    mark('caravan');
    // The friezes are repainted and the community meets in the plaza.
    const renovationCall = m.callableAt('moche_huaca_luna').find((c: any) => c.def.id === 'a4_renovacion');
    if (renovationCall?.ready) m.activateObjective('a4_renovacion');
    ensureWorkers(5);
    stock({ stone: 70, wood: 35, food: 60 });
    const renovation = hold('a4_renovacion', 5, at('a4_renovacion'));
    bot.run(20);

    return {
      setup: true,
      canal: state('obj_canal'),
      acequia,
      sown,
      clayed,
      mud,
      stocked,
      rescued,
      escortLeft,
      fill,
      temple,
      phaseAfterFill,
      phaseAfterTemple,
      solBody,
      ceramicsLot,
      textileLot,
      cityAcequia,
      cityFields,
      solSummit,
      phaseAfterSummit,
      renovation,
      metalLot,
      yard,
      gate,
      armed,
      muster,
      climb,
      road,
      afterFirst,
      defence,
      afterSecond,
      postHp,
      enemyLeft,
      marks,
      plaza: plazaBuilt,
      post: postBuilt,
      supplyFood,
      supplyGoods,
      craftGoods,
      minutes: Math.round(bot.time() / 6) / 10,
      won: m.won as boolean | null,
    };
  });

  expect(out.setup, JSON.stringify(out)).toBe(true);
  expect(out.aborted, JSON.stringify(out)).toBeUndefined();
  expect(out.canal, JSON.stringify(out)).toBe('completed');
  expect(out.acequia, JSON.stringify(out)).toBe('completed');
  expect(out.sown, JSON.stringify(out)).toBe('completed');
  expect(out.clayed, JSON.stringify(out)).toBe('completed');
  expect(out.mud, JSON.stringify(out)).toBe('completed');
  expect(out.stocked, JSON.stringify(out)).toBe('completed');
  // The first fight comes early, and the escort the guide lends is enough to win it.
  expect(out.rescued, JSON.stringify(out)).toBe('completed');
  expect(out.escortLeft, JSON.stringify(out)).toBeGreaterThanOrEqual(3);
  expect(out.marks!.fight, JSON.stringify(out)).toBeLessThan(8);
  expect(out.fill, JSON.stringify(out)).toBe('completed');
  expect(out.temple, JSON.stringify(out)).toBe('completed');
  expect(out.phaseAfterFill).toBe('new_temple_fill');
  expect(out.phaseAfterTemple).toBe('new_temple');
  expect(out.solBody, JSON.stringify(out)).toBe('completed');
  expect(out.ceramicsLot, JSON.stringify(out)).toBe('completed');
  expect(out.textileLot, JSON.stringify(out)).toBe('completed');
  expect(out.cityAcequia, JSON.stringify(out)).toBe('completed');
  expect(out.cityFields, JSON.stringify(out)).toBe('completed');
  expect(out.solSummit, JSON.stringify(out)).toBe('completed');
  expect(out.phaseAfterSummit).toBe('sol_second');
  expect(out.renovation, JSON.stringify(out)).toBe('completed');
  expect(out.metalLot, JSON.stringify(out)).toBe('completed');
  // A player who answers the rain in time keeps the adobes and the fields.
  expect(out.yard, JSON.stringify(out)).toBe('completed');
  expect(out.gate, JSON.stringify(out)).toBe('completed');
  // The rescue's survivors plus two warriors and three slingers from the workshops; the road costs lives but
  // not the army.
  expect(out.armed, JSON.stringify(out)).toBe(out.escortLeft! + 5);
  expect(out.climb, JSON.stringify(out)).toBe('completed');
  expect(out.road, JSON.stringify(out)).toBe('completed');
  expect(out.defence, JSON.stringify(out)).toBe('completed');
  expect(out.afterSecond, JSON.stringify(out)).toBeGreaterThan(1);
  expect(out.plaza, JSON.stringify(out)).toBe('completed');
  expect(out.post, JSON.stringify(out)).toBe('completed');
  expect(out.supplyFood, JSON.stringify(out)).toBe('completed');
  expect(out.craftGoods, JSON.stringify(out)).toEqual([
    ['ceramica', 1],
    ['textil', 1],
    ['metal', 1],
  ]);
  expect(out.supplyGoods, JSON.stringify(out)).toBe('completed');
  expect(out.won, JSON.stringify(out)).toBe(true);
  test.info().annotations.push({ type: 'moche-bot', description: `${out.minutes} min ${JSON.stringify(out.marks)}` });
  // The four-act path (docs/design/moche-model-mission.md) keeps a measured band so a regression shows.
  // The bot hauls inefficiently; the band tracks its measured path (about 31 min), not the human one.
  expect(out.minutes, JSON.stringify(out)).toBeGreaterThan(20);
  expect(out.minutes, JSON.stringify(out)).toBeLessThan(42);
  expect(errors).toEqual([]);
});

test('plays m6b in four acts: the Cotabamba road, Huanacu-pampa, the ravine and the houses of Quiuipay', async ({
  page,
}) => {
  test.setTimeout(420_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await installCampaignBot(page);
  await installHeritageClick(page);
  await page.goto('/?mission=m6b_guerra_civil&seed=777&fog=0&low=1&noloop=1&intro=0');
  await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });
  const overlay = page.locator('.ed-overlay', { hasText: 'La Guerra Civil' });
  await overlay.getByRole('button', { name: /COMENZAR MISIÓN/ }).click();
  await overlay.waitFor({ state: 'detached', timeout: 15_000 });

  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const bot = (window as unknown as CampaignBotWindow).__campaignBot;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    const center = [...g.buildings.values()].find((b: any) => b.owner === 0 && b.kind === 'center') as any;
    const tagged = (tag: string) => [...g.units.values()].find((u: any) => u.owner === 0 && u.tag === tag) as any;
    const quizquiz = tagged('quizquiz');
    const chalcuchimac = tagged('chalcuchimac');
    const tomayRima = tagged('tomay_rima');
    const workers = [...g.units.values()].filter((u: any) => u.owner === 0 && u.kind === 'worker' && !u.dead) as any[];
    if (!center || !quizquiz || !chalcuchimac || !tomayRima || workers.length < 5)
      return { setup: false, workers: workers.length };
    const generals = new Set([quizquiz, chalcuchimac]);
    const ids = (list: any[]) => list.filter((u) => u && !u.dead).map((u) => u.id);
    const res = () => g.players[0].resources;
    const army = () =>
      [...g.units.values()]
        .filter((u: any) => u.owner === 0 && !u.dead && u.kind !== 'worker' && u.kind !== 'scout' && !generals.has(u))
        .map((u: any) => u.id);
    const point = (id: string) =>
      g.resolveMissionPoint(m.def.objectives.find((o: any) => o.id === id).pos) as { x: number; z: number };
    const order = (unitIds: number[], kind: 'attack_move' | 'move', target: { x: number; z: number }) => {
      if (unitIds.length) g.executeCommand({ kind: 'order', unitIds, order: { kind, target }, clear: true }, false);
    };
    const marks: Record<string, number> = {};
    // A goal that misses its cap ends the run: playing on through every later cap only hides it in a timeout.
    let missed = '';
    const runUntil = (objectiveId: string, cap: number, each?: () => void, step = 2) => {
      let waited = 0;
      while (!missed && bot.state(objectiveId) !== 'completed' && waited < cap && !bot.ended()) {
        each?.();
        bot.run(step);
        waited += step;
      }
      if (bot.state(objectiveId) !== 'completed') missed ||= objectiveId;
      marks[objectiveId] = Math.round(bot.time());
      return bot.state(objectiveId);
    };
    // Like a player: an idle worker goes to the nearest node of what the act needs, even with a partial load.
    const mine = (resource: string, near: { x: number; z: number }) => {
      for (const u of workers) {
        if (!u || u.dead || u.orderQueue.length > 0) continue;
        const node = ([...g.resourceNodes.values()] as any[])
          .filter((n) => !n.dead && !n.depleted && n.resource === resource)
          .sort(
            (a, b) => Math.hypot(a.pos.x - near.x, a.pos.z - near.z) - Math.hypot(b.pos.x - near.x, b.pos.z - near.z),
          )[0];
        if (node)
          g.executeCommand(
            { kind: 'order', unitIds: [u.id], order: { kind: 'gather', entityId: node.id }, clear: true },
            false,
          );
      }
    };
    const stockUp = (resource: string, amount: number, cap: number, near: { x: number; z: number }) => {
      let wait = 0;
      while (!missed && res()[resource] < amount && wait < cap && !bot.ended()) {
        mine(resource, near);
        bot.run(3);
        wait += 3;
      }
      return { wait, have: Math.round(res()[resource]) };
    };
    const phases: Record<string, string> = { start: g.sitePhase };
    const camp = { x: center.pos.x, z: center.pos.z };
    // The generals ride behind the host: a few metres back from where it is sent.
    const behind = (target: { x: number; z: number }, from: { x: number; z: number }, metres: number) => {
      const d = Math.hypot(target.x - from.x, target.z - from.z) || 1;
      return { x: target.x - ((target.x - from.x) / d) * metres, z: target.z - ((target.z - from.z) / d) * metres };
    };
    // A player keeps the generals inside the host, not ahead of it: they follow its centre, a little back.
    const hostCentre = () => {
      const list = army()
        .map((id: number) => g.units.get(id))
        .filter(Boolean) as any[];
      if (!list.length) return null;
      return {
        x: list.reduce((s, u) => s + u.pos.x, 0) / list.length,
        z: list.reduce((s, u) => s + u.pos.z, 0) / list.length,
      };
    };
    const lead = (target: { x: number; z: number }, from: { x: number; z: number }, metres = 18) => {
      order(army(), 'attack_move', target);
      const c = hostCentre();
      const goal = behind(target, from, metres);
      // Still marching: 8 m behind the host's centre. Arrived: at the goal, behind the front.
      const far = c && Math.hypot(goal.x - c.x, goal.z - c.z) > 12;
      order(ids([...generals]), 'move', far && c ? behind(c, goal, -8) : goal);
    };

    // Act I: the stores counted and filled, then down the Cotabamba road to the ford and across.
    const researched = bot.research('cotabamba_quipus');
    const qollqas = point('a1_maiz');
    const caminoBefore = bot.state('a1_camino');
    const maizStock = stockUp('food', 200, 300, camp);
    bot.move(ids(workers), qollqas.x, qollqas.z);
    let loadsI = 0;
    const maiz = runUntil('a1_maiz', 150, () => {
      if (bot.deliver('quipaipan_qollqas')) loadsI++;
      else if (res().food < 50) mine('food', camp);
    });
    const turnFood = stockUp('food', 60, 150, camp);
    const qollqasDone = runUntil('a1_qollqas', 150, () => bot.move(ids(workers), qollqas.x, qollqas.z));
    phases.qollqas = g.sitePhase;
    const quipus = runUntil('a1_quipus', 90);
    // The workers go back to the valley's food: the work turns ahead eat from the store.
    mine('food', camp);
    const road = point('a1_camino');
    const camino = runUntil('a1_camino', 240, () => lead(road, camp), 4);
    const ford = point('a1_vado');
    const westBank = behind(ford, road, 16);
    const hold = () => order(ids([...generals]), 'move', westBank);
    const vado = runUntil(
      'a1_vado',
      240,
      () => {
        order(army(), 'attack_move', ford);
        hold();
      },
      4,
    );
    // Huáscar's scouts first: the generals wait on the west bank until no sling reaches the ford.
    const foesNear = (p: { x: number; z: number }, r: number) =>
      ([...g.units.values()] as any[]).filter(
        (e) => e.owner === 1 && !e.dead && Math.hypot(e.pos.x - p.x, e.pos.z - p.z) < r,
      );
    let scoutWait = 0;
    while (foesNear(ford, 60).length > 0 && scoutWait < 120 && !bot.ended()) {
      const foe = foesNear(ford, 60)[0];
      order(army(), 'attack_move', { x: foe.pos.x, z: foe.pos.z });
      hold();
      bot.run(4);
      scoutWait += 4;
    }
    const field = point('a1_cruce');
    const cruce = runUntil(
      'a1_cruce',
      240,
      () => {
        order(army(), 'attack_move', field);
        hold();
      },
      4,
    );

    // Act II: hold the line through the day; Tomay Rima falls; then out of the burning grass across the river.
    // The generals cross once the host holds the far bank, and command from behind the line.
    const behindLine = behind(field, ford, 26);
    const linea = runUntil(
      'a2_linea',
      260,
      () => {
        mine('food', camp);
        order(army(), 'attack_move', field);
        order(ids([...generals]), 'move', behindLine);
      },
      4,
    );
    const tomayDead = tomayRima.dead === true;
    const armyAtLine = army().length;
    const fireOn = m.def.fires.length > 0;
    const ravine = point('a2_retirada');
    const retirada = runUntil(
      'a2_retirada',
      240,
      () => {
        order(army(), 'move', ravine);
        order(ids([...generals]), 'move', ravine);
      },
      4,
    );

    const armyAfterRetreat = army().length;
    // Act III: both flanks, each with its general; the ambush, the litter, the stratagem and the bridge.
    const north = point('a3_flanco_n');
    const south = point('a3_flanco_s');
    const flanks = () => {
      const host = army();
      const half = Math.ceil(host.length / 2);
      order(host.slice(0, half), 'move', north);
      order(host.slice(half), 'move', south);
      order([chalcuchimac.id], 'move', north);
      order([quizquiz.id], 'move', south);
    };
    const flancoN = runUntil('a3_flanco_n', 150, flanks, 4);
    const flancoS = runUntil('a3_flanco_s', 150, flanks, 4);
    const ravineFloor = point('a3_emboscada');
    const emboscada = runUntil('a3_emboscada', 200, () => order(army(), 'attack_move', ravineFloor), 4);
    const litter = point('a3_huascar');
    const huascar = runUntil(
      'a3_huascar',
      260,
      () => {
        order(army(), 'attack_move', litter);
        // Chalcuchímac goes to the litter once the squadron is thinned.
        const guard = [...g.units.values()].filter(
          (u: any) => u.owner === 1 && !u.dead && Math.hypot(u.pos.x - litter.x, u.pos.z - litter.z) < 24,
        ).length;
        order([chalcuchimac.id], 'move', guard < 6 ? litter : behind(litter, north, 20));
        order([quizquiz.id], 'move', behind(litter, south, 22));
      },
      4,
    );
    const engano = runUntil(
      'a3_engano',
      240,
      () => {
        order([chalcuchimac.id], 'move', field);
        order(army(), 'move', behind(field, ford, 30));
        order([quizquiz.id], 'move', behind(field, ford, 40));
      },
      4,
    );
    const bridge = point('a3_puente');
    const puente = runUntil(
      'a3_puente',
      240,
      () => {
        order(army(), 'attack_move', bridge);
        order(ids([...generals]), 'move', behind(bridge, field, 26));
      },
      4,
    );
    const teams = g.players.map((p: any) => p.team);

    // Act IV: the houses of Quiuipay, a depot for the valley's stone, the repairs, the ayllus and the chasquis.
    const quiuipay = point('a4_quiuipay');
    const casas = runUntil(
      'a4_quiuipay',
      240,
      () => {
        order(army(), 'move', quiuipay);
        order(ids([...generals]), 'move', quiuipay);
        bot.move(ids(workers), quiuipay.x, quiuipay.z);
      },
      4,
    );
    phases.casas = g.sitePhase;
    let depot: any = null;
    // The depot goes between the houses and the quarries at the sierra's foot, west of Quiuipay.
    for (const [ox, oz] of [
      [-12, -4],
      [-12, 6],
      [-14, -12],
      [-8, 14],
      [22, 8],
      [-22, 8],
    ]) {
      depot = g.placeBuilding('refinery', quiuipay.x + ox, quiuipay.z + oz);
      if (depot) break;
    }
    if (depot)
      g.executeCommand(
        { kind: 'order', unitIds: ids(workers), order: { kind: 'build', entityId: depot.id }, clear: true },
        false,
      );
    const deposito = runUntil('a4_deposito', 150);
    const stoneIV = stockUp('stone', 150, 420, quiuipay);
    bot.move(ids(workers), quiuipay.x, quiuipay.z);
    let loadsIV = 0;
    const piedra = runUntil('a4_piedra', 150, () => {
      if (bot.deliver('quiuipay')) loadsIV++;
    });
    const foodIV = stockUp('food', 70, 240, quiuipay);
    const obra = runUntil('a4_obra', 150, () => bot.move(ids(workers), quiuipay.x, quiuipay.z));
    phases.obra = g.sitePhase;
    const ayllus = runUntil('a4_ayllus', 120, () => order(army(), 'move', quiuipay), 4);
    const chasquisFood = stockUp('food', 100, 240, quiuipay);
    const chasquisStarted = bot.research('chasquis_a_atahualpa');
    const chasquis = runUntil('a4_chasquis', 120);
    bot.run(3);
    return {
      setup: true,
      missed,
      researched,
      caminoBefore,
      maizStock,
      maiz,
      loadsI,
      turnFood,
      qollqasDone,
      quipus,
      camino,
      vado,
      scoutWait,
      cruce,
      linea,
      tomayDead,
      armyAtLine,
      armyAfterRetreat,
      fireOn,
      retirada,
      flancoN,
      flancoS,
      emboscada,
      huascar,
      engano,
      puente,
      teams,
      casas,
      deposito,
      stoneIV,
      piedra,
      loadsIV,
      foodIV,
      obra,
      ayllus,
      chasquisFood,
      chasquisStarted,
      chasquis,
      phases,
      marks,
      army: army().length,
      generals: { quizquiz: Math.round(quizquiz.hp), chalcuchimac: Math.round(chalcuchimac.hp) },
      minutes: Math.round(bot.time() / 6) / 10,
      mapSize: g.settings.mapSize,
      site: g.siteDef?.id,
      objectives: Object.fromEntries(m.def.objectives.map((o: any) => [o.id, m.getObjectiveState(o.id)])),
      won: m.won as boolean | null,
    };
  });
  const why = JSON.stringify(out);
  expect(out.setup, why).toBe(true);
  expect(out.missed, why).toBe('');
  expect(out.caminoBefore, 'the march waits for the qollqas').toBe('pendiente');
  expect(out.maiz, why).toBe('completed');
  expect(out.qollqasDone, why).toBe('completed');
  expect(out.phases?.qollqas, 'the qollqas stand after the work turn').toBe('qollqas');
  expect(out.quipus, why).toBe('completed');
  expect(out.camino, why).toBe('completed');
  expect(out.vado, why).toBe('completed');
  expect(out.cruce, why).toBe('completed');
  expect(out.linea, why).toBe('completed');
  expect(out.tomayDead, 'Tomay Rima falls on the first day').toBe(true);
  expect(out.retirada, why).toBe('completed');
  expect(out.flancoN, why).toBe('completed');
  expect(out.flancoS, why).toBe('completed');
  expect(out.emboscada, why).toBe('completed');
  expect(out.huascar, why).toBe('completed');
  expect(out.engano, why).toBe('completed');
  expect(out.puente, why).toBe('completed');
  expect(out.teams?.[0], 'Huáscar is taken: his army stands down').toBe(out.teams?.[1]);
  expect(out.casas, why).toBe('completed');
  expect(out.phases?.casas, 'the victors repair the houses of Quiuipay').toBe('quiuipay_works');
  expect(out.deposito, why).toBe('completed');
  expect(out.piedra, why).toBe('completed');
  expect(out.obra, why).toBe('completed');
  expect(out.phases?.obra, 'the houses of Quiuipay stand repaired').toBe('quiuipay');
  expect(out.ayllus, why).toBe('completed');
  expect(out.chasquis, why).toBe('completed');
  expect(out.objectives?.obj_quizquiz, why).not.toBe('failed');
  expect(out.objectives?.obj_chalcuchimac, why).not.toBe('failed');
  // Pacing lock: the four acts take the bot ~14 simulated minutes (a player, who reads the cards and manages
  // the flanks by hand, lands near twice that); locked to 12–25 so a shortcut or a stall shows up.
  expect(out.minutes, why).toBeGreaterThanOrEqual(12);
  expect(out.minutes, why).toBeLessThanOrEqual(25);
  expect(out.mapSize, 'the model mission runs on 320 m').toBe(320);
  expect(out.site).toBe('quipaipan_site');
  expect(out.won, why).toBe(true);
  expect(errors).toEqual([]);
});

test('plays La Defensa de Arica in four acts: the summons and the forts, the bombardment, the Morro, the assault', async ({
  page,
}) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await installCampaignBot(page);
  await installHeritageClick(page);
  await page.goto('/?mission=m9_guerra_pacifico&seed=777&fog=0&low=1&noloop=1&intro=0');
  await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });
  const overlay = page.locator('.ed-overlay', { hasText: 'La Defensa de Arica' });
  await overlay.getByRole('button', { name: /COMENZAR MISIÓN/ }).click();
  await overlay.waitFor({ state: 'detached', timeout: 15_000 });

  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const bot = (window as unknown as CampaignBotWindow).__campaignBot;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    const fort = [...g.buildings.values()].find((b: any) => b.owner === 0 && b.tag === 'puerto') as any;
    const bolognesi = [...g.units.values()].find((u: any) => u.owner === 0 && u.tag === 'bolognesi') as any;
    const workers = [...g.units.values()].filter((u: any) => u.owner === 0 && u.kind === 'worker' && !u.dead) as any[];
    if (!fort || !bolognesi || workers.length < 3) return { setup: false, workers: workers.length };
    const ids = (list: any[]) => list.filter((u) => u && !u.dead).map((u) => u.id);
    const res = () => g.players[0].resources;
    // Bolognesi must survive the bombardment: a real player keeps the colonel by the fort.
    const army = () =>
      [...g.units.values()]
        .filter((u: any) => u.owner === 0 && !u.dead && u.kind !== 'worker' && u !== bolognesi)
        .map((u: any) => u.id);
    const point = (id: string) => m.getObjectiveAnchor(id) as { x: number; z: number };
    const attackMove = (unitIds: number[], target: { x: number; z: number }) => {
      if (unitIds.length)
        g.executeCommand({ kind: 'order', unitIds, order: { kind: 'attack_move', target }, clear: true }, false);
    };
    const marks: Record<string, number> = {};
    const runUntil = (objectiveId: string, cap: number, each?: () => void, step = 2) => {
      let waited = 0;
      while (bot.state(objectiveId) !== 'completed' && waited < cap && !bot.ended()) {
        each?.();
        bot.run(step);
        waited += step;
      }
      marks[objectiveId] = Math.round(bot.time());
      return bot.state(objectiveId);
    };
    const mine = (resource: string, near: { x: number; z: number }, crew = workers) => {
      for (const u of crew) {
        if (!u || u.dead || u.orderQueue.length > 0) continue;
        const node = ([...g.resourceNodes.values()] as any[])
          .filter((n) => !n.dead && !n.depleted && n.resource === resource)
          .sort(
            (a, b) => Math.hypot(a.pos.x - near.x, a.pos.z - near.z) - Math.hypot(b.pos.x - near.x, b.pos.z - near.z),
          )[0];
        if (node)
          g.executeCommand(
            { kind: 'order', unitIds: [u.id], order: { kind: 'gather', entityId: node.id }, clear: true },
            false,
          );
      }
    };
    const stockUp = (resource: string, amount: number, cap: number, near: { x: number; z: number }) => {
      let wait = 0;
      while (res()[resource] < amount && wait < cap && !bot.ended()) {
        mine(resource, near);
        bot.run(3);
        wait += 3;
      }
      return { wait, have: Math.round(res()[resource]) };
    };
    const phases: Record<string, string> = { start: g.sitePhase };
    const camp = { x: fort.pos.x, z: fort.pos.z };
    bot.move([bolognesi.id], camp.x - 4, camp.z - 4);

    // Act I: Arica refuses the summons, the sappers check Elmore's mines, then the stone goes to the eastern
    // forts and the crew raises their parapets.
    const parlamento = runUntil('a1_parlamento', 60);
    const mines = point('a1_minas');
    const minas = runUntil('a1_minas', 120, () => bot.move(ids(workers), mines.x, mines.z), 3);
    const rearA = point('a1_piedra');
    const bombardeoBefore = bot.state('a2_bombardeo');
    const stoneI = stockUp('stone', 420, 540, camp);
    bot.move(ids(workers), rearA.x, rearA.z);
    let loadsI = 0;
    const piedraI = runUntil('a1_piedra', 180, () => {
      if (bot.deliver('arica_fuertes')) loadsI++;
    });
    const fuertes = runUntil('a1_fuertes', 120, () => bot.move(ids(workers), rearA.x, rearA.z), 3);
    phases.fuertes = g.sitePhase;

    // Act II: the garrison holds the eastern line under the bombardment; the workers quarry behind it.
    const east = point('a2_bombardeo');
    const bombardeo = runUntil(
      'a2_bombardeo',
      240,
      () => {
        attackMove(army(), east);
        mine('stone', camp);
      },
      4,
    );

    // Act III: the last stone goes up to the Morro and the crew raises the summit's line.
    phases.morro_obras = g.sitePhase;
    const rearB = point('a3_piedra');
    const summit = point('a4_asalto');
    attackMove(army(), summit);
    const stoneIII = stockUp('stone', 420, 540, camp);
    const foodIII = stockUp('food', 300, 200, camp);
    bot.move(ids(workers), rearB.x, rearB.z);
    let loadsIII = 0;
    const piedraIII = runUntil('a3_piedra', 180, () => {
      if (bot.deliver('arica_morro')) loadsIII++;
    });
    const parapeto = runUntil('a3_parapeto', 150, () => bot.move(ids(workers), rearB.x, rearB.z), 3);
    phases.morro = g.sitePhase;
    bot.move(ids(workers), camp.x, camp.z);

    // Act IV: the garrison climbs to the summit and holds it until the final assault.
    const asalto = runUntil('a4_asalto', 300, () => attackMove(army(), summit), 4);
    bot.run(3);
    return {
      setup: true,
      parlamento,
      minas,
      bombardeoBefore,
      stoneI,
      piedraI,
      loadsI,
      fuertes,
      bombardeo,
      stoneIII,
      foodIII,
      piedraIII,
      loadsIII,
      parapeto,
      asalto,
      phases,
      marks,
      bolognesiAlive: !bolognesi.dead,
      minutes: Math.round(bot.time() / 6) / 10,
      mapSize: g.settings.mapSize,
      site: g.siteDef?.id,
      objectives: Object.fromEntries(m.def.objectives.map((o: any) => [o.id, m.getObjectiveState(o.id)])),
      ended: m.ended as boolean,
      won: m.won as boolean | null,
    };
  });
  const why = JSON.stringify(out);
  test.info().annotations.push({ type: 'arica-bot', description: why });
  expect(out.setup, why).toBe(true);
  expect(out.phases?.start, 'the defence opens with the eastern parapets being raised').toBe('fuertes_obras');
  expect(out.parlamento, why).toBe('completed');
  expect(out.minas, why).toBe('completed');
  expect(out.bombardeoBefore, 'the bombardment waits for the eastern parapets').toBe('pendiente');
  expect(out.piedraI, why).toBe('completed');
  expect(out.fuertes, why).toBe('completed');
  expect(out.phases?.fuertes, 'the eastern parapets stand after the work turn').toBe('fuertes');
  expect(out.bombardeo, why).toBe('completed');
  expect(out.phases?.morro_obras, 'the Morro works start with Act III').toBe('morro_obras');
  expect(out.piedraIII, why).toBe('completed');
  expect(out.parapeto, why).toBe('completed');
  expect(out.phases?.morro, 'the Morro line stands after the work turn').toBe('morro');
  expect(out.asalto, why).toBe('completed');
  expect(out.objectives?.a2_bolognesi, why).toBe('completed');
  expect(out.objectives?.obj_puerto, why).not.toBe('failed');
  // Pacing lock, like the other four-act missions.
  expect(out.minutes, why).toBeGreaterThanOrEqual(9);
  expect(out.minutes, why).toBeLessThanOrEqual(20);
  expect(out.mapSize, 'the model mission runs on 256 m').toBe(256);
  expect(out.site).toBe('arica_site');
  expect(out.ended, why).toBe(true);
  expect(out.won, why).toBe(true);
  expect(errors).toEqual([]);
});

test('plays Los reductos in four acts: the redoubts, the fascine trench, the line, the ambulance', async ({ page }) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await installCampaignBot(page);
  await installHeritageClick(page);
  await page.goto('/?mission=m_miraflores&seed=777&fog=0&low=1&noloop=1&intro=0');
  await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });
  const overlay = page.locator('.ed-overlay', { hasText: 'Los reductos' });
  await overlay.getByRole('button', { name: /COMENZAR MISIÓN/ }).click();
  await overlay.waitFor({ state: 'detached', timeout: 15_000 });

  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const bot = (window as unknown as CampaignBotWindow).__campaignBot;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    const center = [...g.buildings.values()].find((b: any) => b.owner === 0 && b.kind === 'center') as any;
    const caceres = [...g.units.values()].find((u: any) => u.owner === 0 && u.tag === 'caceres') as any;
    const workers = [...g.units.values()].filter((u: any) => u.owner === 0 && u.kind === 'worker' && !u.dead) as any[];
    if (!center || !caceres || workers.length < 3) return { setup: false, workers: workers.length };
    const ids = (list: any[]) => list.filter((u) => u && !u.dead).map((u) => u.id);
    const res = () => g.players[0].resources;
    // Cáceres is wounded in the act he must survive: a real player keeps him behind the line.
    const army = () =>
      [...g.units.values()]
        .filter((u: any) => u.owner === 0 && !u.dead && u.kind !== 'worker' && u !== caceres)
        .map((u: any) => u.id);
    const point = (id: string) => m.getObjectiveAnchor(id) as { x: number; z: number };
    const attackMove = (unitIds: number[], target: { x: number; z: number }) => {
      if (unitIds.length)
        g.executeCommand({ kind: 'order', unitIds, order: { kind: 'attack_move', target }, clear: true }, false);
    };
    const marks: Record<string, number> = {};
    const runUntil = (objectiveId: string, cap: number, each?: () => void, step = 2) => {
      let waited = 0;
      while (bot.state(objectiveId) !== 'completed' && waited < cap && !bot.ended()) {
        each?.();
        bot.run(step);
        waited += step;
      }
      marks[objectiveId] = Math.round(bot.time());
      return bot.state(objectiveId);
    };
    const mine = (resource: string, near: { x: number; z: number }, crew = workers) => {
      for (const u of crew) {
        if (!u || u.dead || u.orderQueue.length > 0) continue;
        const node = ([...g.resourceNodes.values()] as any[])
          .filter((n) => !n.dead && !n.depleted && n.resource === resource)
          .sort(
            (a, b) => Math.hypot(a.pos.x - near.x, a.pos.z - near.z) - Math.hypot(b.pos.x - near.x, b.pos.z - near.z),
          )[0];
        if (node)
          g.executeCommand(
            { kind: 'order', unitIds: [u.id], order: { kind: 'gather', entityId: node.id }, clear: true },
            false,
          );
      }
    };
    const stockUp = (resource: string, amount: number, cap: number, near: { x: number; z: number }) => {
      let wait = 0;
      while (res()[resource] < amount && wait < cap && !bot.ended()) {
        mine(resource, near);
        bot.run(3);
        wait += 3;
      }
      return { wait, have: Math.round(res()[resource]) };
    };
    // A redoubt is placed and built with the same `place` + `build` orders a player gives.
    const raise = (x: number, z: number) => {
      const spot = g.findFreeSpot(x, z, 2);
      if (!spot || !g.executeCommand({ kind: 'place', building: 'fortress', x: spot.x, z: spot.z }, false))
        return false;
      const redoubt = [...g.buildings.values()].find(
        (b: any) =>
          b.owner === 0 &&
          b.kind === 'fortress' &&
          !b.dead &&
          Math.abs(b.pos.x - spot.x) < 0.01 &&
          Math.abs(b.pos.z - spot.z) < 0.01,
      ) as any;
      if (!redoubt) return false;
      g.executeCommand(
        { kind: 'order', unitIds: ids(workers), order: { kind: 'build', entityId: redoubt.id }, clear: true },
        false,
      );
      let wait = 0;
      while (!redoubt.constructionComplete && !redoubt.dead && wait < 120) {
        bot.run(2);
        wait += 2;
      }
      return Boolean(redoubt.constructionComplete);
    };
    const phases: Record<string, string> = { start: g.sitePhase };
    const camp = { x: center.pos.x, z: center.pos.z };
    bot.move([caceres.id], camp.x - 4, camp.z - 4);

    // Act I: in the truce the workers make good the three redoubts the line already had.
    const fajinaBefore = bot.state('a2_fajina');
    const nodes = m.def.objectives.find((o: any) => o.id === 'a1_reductos').nodes as { dx: number; dz: number }[];
    const redoubts = nodes.map((n) => raise(n.dx, n.dz));
    const reductos = runUntil('a1_reductos', 30);
    const afterRedoubts = { wood: Math.round(res().wood), food: Math.round(res().food) };

    // Act II: the workers cut wood for the fascine, carry it to the trench and close it by a work turn.
    phases.trinchera_obras = g.sitePhase;
    const rearT = point('a2_fajina');
    const line = point('a3_linea');
    attackMove(army(), line);
    const woodII = stockUp('wood', 620, 540, camp);
    bot.move(ids(workers), rearT.x, rearT.z);
    let loadsII = 0;
    const fajina = runUntil('a2_fajina', 180, () => {
      if (bot.deliver('miraflores_trinchera')) loadsII++;
    });
    const trinchera = runUntil('a2_trinchera', 120, () => bot.move(ids(workers), rearT.x, rearT.z), 3);
    phases.trinchera = g.sitePhase;
    bot.move(ids(workers), camp.x, camp.z);

    // Act III: the line holds the redoubts against Lagos' division.
    // The Chilean riflemen fire from just beyond the reservists' reach: like a player, the bot sends the line
    // at whoever comes within 35 m of it instead of leaving it idle under fire.
    const linea = runUntil(
      'a3_linea',
      300,
      () => {
        const foe = ([...g.units.values()] as any[])
          .filter((u) => u.owner === 1 && !u.dead && Math.hypot(u.pos.x - line.x, u.pos.z - line.z) <= 35)
          .sort(
            (a, b) => Math.hypot(a.pos.x - line.x, a.pos.z - line.z) - Math.hypot(b.pos.x - line.x, b.pos.z - line.z),
          )[0];
        attackMove(army(), foe ? { x: foe.pos.x, z: foe.pos.z } : line);
      },
      4,
    );

    // Act IV: the line gives way; the workers stock the ambulance and set it up, then Cáceres goes to Lima.
    phases.ambulancia_obras = g.sitePhase;
    const ambulance = point('a4_viveres');
    attackMove(army(), ambulance);
    const foodIV = stockUp('food', 620, 400, camp);
    bot.move(ids(workers), ambulance.x, ambulance.z);
    let loadsIV = 0;
    const viveres = runUntil('a4_viveres', 180, () => {
      if (bot.deliver('miraflores_ambulancia')) loadsIV++;
    });
    const ambulancia = runUntil('a4_ambulancia', 120, () => bot.move(ids(workers), ambulance.x, ambulance.z), 3);
    phases.ambulancia = g.sitePhase;
    const road = point('a4_retirada');
    bot.move([caceres.id], road.x, road.z);
    const retirada = runUntil('a4_retirada', 120, () => bot.move([caceres.id], road.x, road.z), 3);
    bot.run(3);
    return {
      setup: true,
      fajinaBefore,
      redoubts,
      reductos,
      afterRedoubts,
      woodII,
      fajina,
      loadsII,
      trinchera,
      linea,
      foodIV,
      viveres,
      loadsIV,
      ambulancia,
      retirada,
      phases,
      marks,
      caceresAlive: !caceres.dead,
      minutes: Math.round(bot.time() / 6) / 10,
      mapSize: g.settings.mapSize,
      site: g.siteDef?.id,
      objectives: Object.fromEntries(m.def.objectives.map((o: any) => [o.id, m.getObjectiveState(o.id)])),
      ended: m.ended as boolean,
      won: m.won as boolean | null,
    };
  });
  const why = JSON.stringify(out);
  test.info().annotations.push({ type: 'miraflores-bot', description: why });
  expect(out.setup, why).toBe(true);
  expect(out.phases?.start, 'the truce opens on the redoubt line').toBe('linea');
  expect(out.fajinaBefore, 'the trench waits for the redoubts').toBe('pendiente');
  expect(out.redoubts, why).toEqual([true, true, true]);
  expect(out.reductos, why).toBe('completed');
  expect(out.phases?.trinchera_obras, 'the trench works start with Act II').toBe('trinchera_obras');
  expect(out.fajina, why).toBe('completed');
  expect(out.trinchera, why).toBe('completed');
  expect(out.phases?.trinchera, 'the trench stands after the work turn').toBe('trinchera');
  expect(out.linea, why).toBe('completed');
  expect(out.phases?.ambulancia_obras, 'the ambulance works start with Act IV').toBe('ambulancia_obras');
  expect(out.viveres, why).toBe('completed');
  expect(out.ambulancia, why).toBe('completed');
  expect(out.phases?.ambulancia, 'the ambulance stands after the work turn').toBe('ambulancia');
  expect(out.retirada, why).toBe('completed');
  expect(out.caceresAlive, why).toBe(true);
  // Pacing lock, like the other four-act missions.
  expect(out.minutes, why).toBeGreaterThanOrEqual(9);
  expect(out.minutes, why).toBeLessThanOrEqual(20);
  expect(out.mapSize, 'the model mission runs on 256 m').toBe(256);
  expect(out.site).toBe('miraflores_site');
  expect(out.ended, why).toBe(true);
  expect(out.won, why).toBe(true);
  expect(errors).toEqual([]);
});

test('plays El brujo de los Andes in four acts: the communities, the galgas and the ambush, Concepción, the stores and La Oroya', async ({
  page,
}) => {
  // About 12 simulated minutes; CI runs it twice as slowly as a desktop.
  test.setTimeout(480_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await installCampaignBot(page);
  await installHeritageClick(page);
  await page.goto('/?mission=m_brena&seed=777&fog=0&low=1&noloop=1&intro=0');
  await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });
  const overlay = page.locator('.ed-overlay', { hasText: 'El brujo de los Andes' });
  await overlay.getByRole('button', { name: /COMENZAR MISIÓN/ }).click();
  await overlay.waitFor({ state: 'detached', timeout: 15_000 });

  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const bot = (window as unknown as CampaignBotWindow).__campaignBot;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    const center = [...g.buildings.values()].find((b: any) => b.owner === 0 && b.kind === 'center') as any;
    const caceres = [...g.units.values()].find((u: any) => u.owner === 0 && u.tag === 'caceres') as any;
    const workers = [...g.units.values()].filter((u: any) => u.owner === 0 && u.kind === 'worker' && !u.dead) as any[];
    if (!center || !caceres || workers.length < 3) return { setup: false, workers: workers.length };
    const ids = (list: any[]) => list.filter((u) => u && !u.dead).map((u) => u.id);
    const res = () => g.players[0].resources;
    // Cáceres directs the campaign from the camp: a real player keeps him out of the fighting.
    const army = () =>
      [...g.units.values()]
        .filter((u: any) => u.owner === 0 && !u.dead && u.kind !== 'worker' && u !== caceres)
        .map((u: any) => u.id);
    const point = (id: string) => m.getObjectiveAnchor(id) as { x: number; z: number };
    const attackMove = (unitIds: number[], target: { x: number; z: number }) => {
      if (unitIds.length)
        g.executeCommand({ kind: 'order', unitIds, order: { kind: 'attack_move', target }, clear: true }, false);
    };
    // Like a player, the army goes for whoever comes within 35 m of the ground it holds.
    const engage = (at: { x: number; z: number }) => {
      const foe = ([...g.units.values()] as any[])
        .filter((u) => u.owner === 1 && !u.dead && Math.hypot(u.pos.x - at.x, u.pos.z - at.z) <= 35)
        .sort((a, b) => Math.hypot(a.pos.x - at.x, a.pos.z - at.z) - Math.hypot(b.pos.x - at.x, b.pos.z - at.z))[0];
      attackMove(army(), foe ? { x: foe.pos.x, z: foe.pos.z } : at);
    };
    const marks: Record<string, number> = {};
    const runUntil = (objectiveId: string, cap: number, each?: () => void, step = 2) => {
      let waited = 0;
      while (bot.state(objectiveId) !== 'completed' && waited < cap && !bot.ended()) {
        each?.();
        bot.run(step);
        waited += step;
      }
      marks[objectiveId] = Math.round(bot.time());
      return bot.state(objectiveId);
    };
    const mine = (resource: string, near: { x: number; z: number }, crew = workers) => {
      for (const u of crew) {
        if (!u || u.dead || u.orderQueue.length > 0) continue;
        const node = ([...g.resourceNodes.values()] as any[])
          .filter((n) => !n.dead && !n.depleted && n.resource === resource)
          .sort(
            (a, b) => Math.hypot(a.pos.x - near.x, a.pos.z - near.z) - Math.hypot(b.pos.x - near.x, b.pos.z - near.z),
          )[0];
        if (node)
          g.executeCommand(
            { kind: 'order', unitIds: [u.id], order: { kind: 'gather', entityId: node.id }, clear: true },
            false,
          );
      }
    };
    const stockUp = (
      resource: string,
      amount: number,
      cap: number,
      near: { x: number; z: number },
      each?: () => void,
    ) => {
      let wait = 0;
      while (res()[resource] < amount && wait < cap && !bot.ended()) {
        each?.();
        mine(resource, near);
        bot.run(3);
        wait += 3;
      }
      return { wait, have: Math.round(res()[resource]) };
    };
    // A community house is placed and built with the same `place` + `build` orders a player gives.
    const raise = (x: number, z: number) => {
      const spot = g.findFreeSpot(x, z, 2);
      if (!spot || !g.executeCommand({ kind: 'place', building: 'house', x: spot.x, z: spot.z }, false)) return false;
      const house = [...g.buildings.values()].find(
        (b: any) =>
          b.owner === 0 &&
          b.kind === 'house' &&
          !b.dead &&
          Math.abs(b.pos.x - spot.x) < 0.01 &&
          Math.abs(b.pos.z - spot.z) < 0.01,
      ) as any;
      if (!house) return false;
      g.executeCommand(
        { kind: 'order', unitIds: ids(workers), order: { kind: 'build', entityId: house.id }, clear: true },
        false,
      );
      let wait = 0;
      while (!house.constructionComplete && !house.dead && wait < 120) {
        bot.run(2);
        wait += 2;
      }
      return Boolean(house.constructionComplete);
    };
    const phases: Record<string, string> = { start: g.sitePhase };
    const camp = { x: center.pos.x, z: center.pos.z };
    bot.move([caceres.id], camp.x - 4, camp.z - 4);

    // Act I: the workers raise a house in each of the three Mantaro communities.
    const piedraBefore = bot.state('a2_piedra');
    const nodes = m.def.objectives.find((o: any) => o.id === 'a1_comunidades').nodes as { dx: number; dz: number }[];
    const houses = nodes.map((n) => raise(n.dx, n.dz));
    const comunidades = runUntil('a1_comunidades', 30);

    // Act II: the workers quarry stone, carry it to the slope above the pass and stack the galgas by a work
    // turn; then the army holds the pass while the Chilean column walks into the rockfall.
    phases.galgas_obras = g.sitePhase;
    const galgasAt = point('a2_piedra');
    const pass = point('a2_galgas');
    // The load is 200. Meanwhile the army answers the requisition party that comes down on Sicaya.
    const sicaya = { x: nodes[0].dx, z: nodes[0].dz };
    const stoneII = stockUp('stone', 220, 300, galgasAt, () => engage(sicaya));
    bot.move(ids(workers), galgasAt.x, galgasAt.z);
    let loadsII = 0;
    const piedra = runUntil('a2_piedra', 180, () => {
      if (bot.deliver('brena_galgas')) loadsII++;
    });
    const obra = runUntil('a2_obra', 120, () => bot.move(ids(workers), galgasAt.x, galgasAt.z), 3);
    phases.galgas = g.sitePhase;
    bot.move(ids(workers), camp.x, camp.z);
    const galgas = runUntil('a2_galgas', 300, () => engage(pass), 4);

    // Act III: the army storms the Concepción garrison and clears the town.
    const town = point('a3_concepcion');
    const concepcion = runUntil('a3_concepcion', 300, () => engage(town), 4);

    // Act IV: the workers stock the communities' store, make up the loads, and the army harries the retreat.
    phases.acopio_obras = g.sitePhase;
    const store = point('a4_viveres');
    const oroya = point('a4_oroya');
    attackMove(army(), camp);
    const foodIV = stockUp('food', 480, 400, camp);
    bot.move(ids(workers), store.x, store.z);
    let loadsIV = 0;
    const viveres = runUntil('a4_viveres', 180, () => {
      if (bot.deliver('brena_acopio')) loadsIV++;
    });
    const acopio = runUntil('a4_acopio', 120, () => bot.move(ids(workers), store.x, store.z), 3);
    phases.acopio = g.sitePhase;
    const hostiga = runUntil('a4_oroya', 300, () => engage(oroya), 4);
    bot.run(3);
    return {
      setup: true,
      piedraBefore,
      houses,
      comunidades,
      stoneII,
      piedra,
      loadsII,
      obra,
      galgas,
      concepcion,
      foodIV,
      viveres,
      loadsIV,
      acopio,
      hostiga,
      phases,
      marks,
      caceresAlive: !caceres.dead,
      minutes: Math.round(bot.time() / 6) / 10,
      mapSize: g.settings.mapSize,
      site: g.siteDef?.id,
      objectives: Object.fromEntries(m.def.objectives.map((o: any) => [o.id, m.getObjectiveState(o.id)])),
      ended: m.ended as boolean,
      won: m.won as boolean | null,
    };
  });
  const why = JSON.stringify(out);
  test.info().annotations.push({ type: 'brena-bot', description: why });
  expect(out.setup, why).toBe(true);
  expect(out.phases?.start, 'the valley opens on the communities').toBe('comunidades');
  expect(out.piedraBefore, 'the galgas wait for the communities').toBe('pendiente');
  expect(out.houses, why).toEqual([true, true, true]);
  expect(out.comunidades, why).toBe('completed');
  expect(out.phases?.galgas_obras, 'the galgas works start with Act II').toBe('galgas_obras');
  expect(out.piedra, why).toBe('completed');
  expect(out.obra, why).toBe('completed');
  expect(out.phases?.galgas, 'the galgas stand after the work turn').toBe('galgas');
  expect(out.galgas, why).toBe('completed');
  expect(out.concepcion, why).toBe('completed');
  expect(out.phases?.acopio_obras, 'the store works start with Act IV').toBe('acopio_obras');
  expect(out.viveres, why).toBe('completed');
  expect(out.acopio, why).toBe('completed');
  expect(out.phases?.acopio, 'the store stands after the work turn').toBe('acopio');
  expect(out.hostiga, why).toBe('completed');
  expect(out.caceresAlive, why).toBe(true);
  // Pacing lock, like the other four-act missions.
  expect(out.minutes, why).toBeGreaterThanOrEqual(9);
  expect(out.minutes, why).toBeLessThanOrEqual(20);
  expect(out.mapSize, 'the model mission runs on 256 m').toBe(256);
  expect(out.site).toBe('brena_site');
  expect(out.ended, why).toBe(true);
  expect(out.won, why).toBe(true);
  expect(errors).toEqual([]);
});

test('plays m5 Yahuar Pampa in four acts: the clock, the four columns, Ichupampa, the spoils and the rebuild', async ({
  page,
}) => {
  // The 320 m pilot map, the laboured pircas and the four acts take several minutes even with the bot.
  test.setTimeout(600_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await installCampaignBot(page);
  await installHeritageClick(page);
  await page.goto('/?mission=m5_yahuar_pampa&seed=777&fog=0&low=1&noloop=1&intro=0');
  await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });
  const overlay = page.locator('.ed-overlay', { hasText: 'Yahuar Pampa' });
  await overlay.getByRole('button', { name: /COMENZAR MISIÓN/ }).click();
  await overlay.waitFor({ state: 'detached', timeout: 15_000 });

  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const bot = (window as unknown as CampaignBotWindow).__campaignBot;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    const center = [...g.buildings.values()].find((b: any) => b.owner === 0 && b.kind === 'center') as any;
    const enemy = [...g.buildings.values()].find((b: any) => b.owner === 1 && b.kind === 'center' && !b.dead) as any;
    let workers = [...g.units.values()].filter((u: any) => u.owner === 0 && u.kind === 'worker' && !u.dead) as any[];
    if (!center || !enemy || workers.length < 4) return { setup: false, workers: workers.length };
    const ids = (list: any[]) => list.filter((u) => u && !u.dead).map((u) => u.id);
    const res = () => g.players[0].resources;
    const army = () =>
      [...g.units.values()]
        .filter((u: any) => u.owner === 0 && !u.dead && u.kind !== 'worker' && u.tag !== 'cusi_yupanqui')
        .map((u: any) => u.id);
    const cusi = () => [...g.units.values()].find((u: any) => u.tag === 'cusi_yupanqui' && !u.dead) as any;
    const point = (id: string) =>
      g.resolveMissionPoint(m.def.objectives.find((o: any) => o.id === id).pos) as { x: number; z: number };
    // Back to the quarry, like a player: an idle worker still holding a partial load is sent anyway. The
    // crew spreads over the three nearest quarries that still hold a load, as a player would: sending every
    // man to one face left them crowding a quarry with a few stones left (a flaky Act IV stockpile).
    let quarryTurn = 0;
    const quarry = (list: any[]) => {
      const faces = ([...g.resourceNodes.values()] as any[])
        .filter((n) => !n.dead && !n.depleted && n.resource === 'stone')
        .sort(
          (a, b) =>
            Math.hypot(a.pos.x - center.pos.x, a.pos.z - center.pos.z) -
            Math.hypot(b.pos.x - center.pos.x, b.pos.z - center.pos.z),
        );
      const loaded = faces.filter((n) => n.amount >= 20).slice(0, 3);
      for (const u of list) {
        if (!u || u.dead || u.orderQueue.length > 0) continue;
        const node = loaded.length > 0 ? loaded[quarryTurn++ % loaded.length] : faces[0];
        if (node)
          g.executeCommand(
            { kind: 'order', unitIds: [u.id], order: { kind: 'gather', entityId: node.id }, clear: true },
            false,
          );
      }
    };
    const marks: Record<string, number> = {};
    const runUntil = (objectiveId: string, cap: number, each?: () => void, step = 2) => {
      let waited = 0;
      while (bot.state(objectiveId) !== 'completed' && waited < cap && !bot.ended()) {
        each?.();
        bot.run(step);
        waited += step;
      }
      marks[objectiveId] = Math.round(bot.time());
      return bot.state(objectiveId);
    };
    const stockUp = (resource: string, amount: number, cap: number) => {
      let wait = 0;
      while (res()[resource] < amount && wait < cap && !bot.ended()) {
        quarry(workers);
        bot.run(3);
        wait += 3;
      }
      return { wait, have: Math.round(res()[resource]) };
    };
    const nearest = (kind: string, x: number, z: number) =>
      ([...g.buildings.values()] as any[]).find(
        (b) => b.owner === 0 && b.kind === kind && !b.dead && Math.hypot(b.pos.x - x, b.pos.z - z) < 2,
      );
    const phases: Record<string, string> = { start: g.sitePhase };
    const tagged = (tag: string) => [...g.units.values()].filter((u: any) => u.tag === tag && !u.dead) as any[];
    const order = (list: number[], kind: string, x: number, z: number) =>
      list.length &&
      g.executeCommand({ kind: 'order', unitIds: list, order: { kind, target: { x, z } }, clear: true }, false);
    const everyone = () => [...(cusi() ? [cusi().id] : []), ...army()];
    const census = () => ({
      army: army().length,
      foes: [...g.units.values()].filter((u: any) => u.owner === 1 && !u.dead).length,
      cusi: cusi() ? Math.round((100 * cusi().hp) / cusi().maxHp) : 0,
    });
    const log: Record<string, ReturnType<typeof census>> = {};
    // Every act needs the one before: a failed run reports where it stopped instead of spinning.
    let alive = true;
    const go = (id: string, cap: number, each?: () => void, step = 4) => {
      const result = alive ? runUntil(id, cap, each, step) : 'pendiente';
      log[id] = census();
      if (result !== 'completed') alive = false;
      return result;
    };
    // Read before Act I: the assault must not open before the clock.
    const defendBefore = bot.state('obj_defend');

    // Act I: walk the Carmenca spur, close the line, leave a gate and dig the pits with the time left.
    const carmenca = point('a1_carmenca');
    bot.move(army().slice(0, 2), carmenca.x, carmenca.z);
    go('a1_carmenca', 90, () => quarry(workers));
    const nodes = m.def.objectives
      .find((o: any) => o.id === 'a1_pircas')
      .nodes.map((n: any) => g.resolveMissionPoint(n)) as { x: number; z: number }[];
    const stoneI = stockUp('stone', nodes.length * 10 + 25, 150);
    const sites: any[] = [];
    for (const node of nodes) {
      if (!g.executeCommand({ kind: 'place', building: 'wall', x: node.x, z: node.z }, false)) continue;
      const b = nearest('wall', node.x, node.z);
      if (b) sites.push(b);
    }
    const gatePoint = point('a1_acceso');
    if (g.executeCommand({ kind: 'place', building: 'gate', x: gatePoint.x, z: gatePoint.z }, false)) {
      const b = nearest('gate', gatePoint.x, gatePoint.z);
      if (b) sites.push(b);
    }
    sites.forEach((b, i) =>
      g.executeCommand(
        { kind: 'order', unitIds: ids(workers), order: { kind: 'build', entityId: b.id }, clear: i === 0 },
        false,
      ),
    );
    go('a1_pircas', 150);
    go('a1_acceso', 90);
    const pits = point('a1_hoyos');
    go('a1_hoyos', 90, () => bot.move(ids(workers).slice(0, 4), pits.x, pits.z));
    const clockAt = Math.round(bot.time());
    go('a1_plazo', 300, () => {
      quarry(workers);
      bot.move(everyone(), carmenca.x + 18, carmenca.z + 14);
    });
    phases.assault = g.sitePhase;
    const start = census();

    // Act II: split the army over the columns still pressing; the prince keeps to the first, and is pulled out of
    // the line when he is badly hurt.
    const fronts: [string, number, number][] = [
      ['columna_carmenca', carmenca.x + 8, carmenca.z + 8],
      ['columna_oeste', 180, 200],
      ['columna_sur', 184, 230],
    ];
    const fight = () => {
      const live = fronts.filter(([tag]) => tagged(tag).some((u) => !u.routed));
      const men = army();
      live.forEach(([, x, z], i) =>
        order(
          men.filter((_: number, k: number) => k % live.length === i),
          'attack_move',
          x,
          z,
        ),
      );
      const prince = cusi();
      if (!prince || !live.length) return;
      if (prince.hp < prince.maxHp * 0.35) bot.move([prince.id], 225, 200);
      else order([prince.id], 'attack_move', live[0][1], live[0][2]);
    };
    go('obj_defend', 300, fight);
    go('a2_oeste', 240, fight);
    go('a2_sur', 240, fight);
    const defended = census();
    bot.move(everyone(), 184, 200);
    bot.run(20);
    const image = point('a2_imagen');
    go('a2_carga', 120, () => order(everyone(), 'attack_move', image.x, image.z));
    go('a2_imagen', 150, () => {
      order(army(), 'attack_move', image.x, image.z);
      if (cusi()) bot.move([cusi().id], image.x + 3, image.z);
    });
    const killBefore = bot.state('obj_kill');
    go('a2_huida', 30);

    // Act III: gather the army, then Tomay Huaraca's wing before Asto Huaraca.
    const marchPoint = point('a3_marcha');
    go('a3_marcha', 150, () => bot.move(everyone(), marchPoint.x + 4, marchPoint.z));
    bot.run(20);
    const before = census();
    const chase = (tag: string) => () => {
      const target = tagged(tag)[0];
      if (target) order(everyone(), 'attack_move', target.pos.x, target.pos.z);
    };
    go('a3_tomay', 240, chase('tomay_huaraca'));
    go('obj_kill', 300, chase('asto_huaraca'));
    const after = census();
    const rutaPoint = point('a3_ruta');
    go('a3_ruta', 180, () => order(army(), 'attack_move', rutaPoint.x, rutaPoint.z));

    // Act IV: the spoils to Viracocha, back to the city with a rear guard, the fringe; then the works.
    const spoils = point('a4_despojos');
    go('a4_despojos', 260, () => bot.move(everyone(), spoils.x, spoils.z));
    const gate = point('a4_retorno');
    const urco = tagged('gente_urco').length;
    go('a4_retorno', 200, () => {
      if (cusi()) bot.move([cusi().id, ...army().slice(0, 4)], gate.x, gate.z);
      order(army().slice(4), 'attack_move', spoils.x, spoils.z);
      quarry(workers);
    });
    const teamsBefore = g.players[1].team;
    go('a4_borla', 100, () => bot.move(everyone().slice(0, 6), gate.x, gate.z));
    bot.run(1);
    phases.borla = g.sitePhase;
    const truce = { before: teamsBefore === g.players[0].team, after: g.players[1].team === g.players[0].team };
    workers = [...g.units.values()].filter((u: any) => u.owner === 0 && u.kind === 'worker' && !u.dead);
    const depotPoint = point('a4_deposito');
    if (alive && g.executeCommand({ kind: 'place', building: 'mill', x: depotPoint.x, z: depotPoint.z }, false)) {
      const depot = nearest('mill', depotPoint.x, depotPoint.z);
      if (depot) bot.build(ids(workers), depot.id);
    }
    go('a4_deposito', 180);
    go('a4_acopio', 600, () => quarry(workers));
    for (let wait = 0; alive && wait < 150; wait += 2) {
      const call = m.callableAt('cusco_inticancha').find((c: any) => c.def.id === 'a4_muros');
      if (call?.ready && m.activateObjective('a4_muros')) break;
      bot.run(2);
    }
    go('a4_muros', 180, () => bot.move(ids(workers), gate.x, gate.z));
    go('a4_recintos', 180, () => bot.move(ids(workers), gate.x, gate.z));
    bot.run(1);
    phases.recintos = g.sitePhase;
    const court = point('a4_plaza');
    go('a4_plaza', 120, () => bot.move(everyone().slice(0, 7), court.x, court.z));
    phases.end = g.sitePhase;
    bot.run(3);
    return {
      setup: true,
      stoneI,
      sites: sites.length,
      defendBefore,
      killBefore,
      clockAt,
      start,
      defended,
      before,
      after,
      urco,
      truce,
      phases,
      marks,
      log,
      minutes: Math.round(bot.time() / 6) / 10,
      mapSize: g.settings.mapSize,
      site: g.siteDef?.id,
      objectives: Object.fromEntries(m.def.objectives.map((o: any) => [o.id, m.getObjectiveState(o.id)])),
      won: m.won as boolean | null,
    };
  });
  const why = JSON.stringify(out);
  expect(out.setup, why).toBe(true);
  expect(out.sites, 'every post and the gate were placed').toBe(5);
  expect(out.defendBefore, 'the assault waits for the clock').toBe('pendiente');
  expect(out.killBefore, 'Ichupampa waits for the image').toBe('pendiente');
  // Everything but the preparations and visits this bot leaves out.
  const skipped = ['a1_alas', 'a1_tierras', 'a1_listo', 'a1_inticancha', 'a3_reconocer', 'a4_recorrido'];
  const recruits = 'a3_paso_refuerzo';
  for (const [id, state] of Object.entries(out.objectives ?? {})) {
    if (!skipped.includes(id) && id !== recruits) expect(state, `${id}: ${why}`).toBe('completed');
  }
  expect(out.clockAt, 'the line and the pits fit in the preparation').toBeLessThan(270);
  // The assault is a battle, not a clock: it costs men, and the defenders are outnumbered when it opens.
  expect(out.start!.foes, why).toBeGreaterThan(out.start!.army);
  expect(out.defended!.army, 'the defence costs men').toBeLessThan(out.start!.army);
  expect(out.after!.army, 'Ichupampa costs men').toBeLessThan(out.before!.army);
  expect(out.urco, "Urco's men dispute the way back").toBeGreaterThan(0);
  expect(out.truce, 'the Chancas make peace with the fringe, not before').toEqual({ before: false, after: true });
  expect(out.phases, why).toEqual({
    start: 'killke',
    assault: 'defences',
    borla: 'desmonte',
    recintos: 'recintos',
    end: 'coricancha',
  });
  // Pacing lock: the headless strategies land between 9.9 (assault called early) and 12.4 minutes.
  expect(out.minutes, why).toBeGreaterThanOrEqual(9);
  expect(out.minutes, why).toBeLessThanOrEqual(25);
  expect(out.mapSize, 'the model mission runs on the 320 m pilot map').toBe(320);
  expect(out.site).toBe('chanca_site');
  expect(out.won, why).toBe(true);
  expect(errors).toEqual([]);
});

test('plays m6 in four acts: Paramonga, the canal bank, the capitulation and the Inca centre', async ({ page }) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await installCampaignBot(page);
  await installHeritageClick(page);
  await page.goto('/?mission=m6_chimu_inca&seed=777&fog=0&low=1&noloop=1&intro=0');
  await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });
  const overlay = page.locator('.ed-overlay', { hasText: 'La Guerra del Norte' });
  await overlay.getByRole('button', { name: /COMENZAR MISIÓN/ }).click();
  await overlay.waitFor({ state: 'detached', timeout: 15_000 });

  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const bot = (window as unknown as CampaignBotWindow).__campaignBot;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    const center = [...g.buildings.values()].find((b: any) => b.owner === 0 && b.kind === 'center') as any;
    const hero = [...g.units.values()].find((u: any) => u.owner === 0 && u.tag === 'tupac_yupanqui') as any;
    const workers = [...g.units.values()].filter((u: any) => u.owner === 0 && u.kind === 'worker' && !u.dead) as any[];
    if (!center || !hero || workers.length < 5) return { setup: false, workers: workers.length };
    const ids = (list: any[]) => list.filter((u) => u && !u.dead).map((u) => u.id);
    const res = () => g.players[0].resources;
    const army = () =>
      [...g.units.values()]
        .filter((u: any) => u.owner === 0 && !u.dead && u.kind !== 'worker' && u.kind !== 'scout' && u.id !== hero.id)
        .map((u: any) => u.id);
    const point = (id: string) =>
      g.resolveMissionPoint(m.def.objectives.find((o: any) => o.id === id).pos) as { x: number; z: number };
    const marks: Record<string, number> = {};
    const runUntil = (objectiveId: string, cap: number, each?: () => void, step = 2) => {
      let waited = 0;
      while (bot.state(objectiveId) !== 'completed' && waited < cap && !bot.ended()) {
        each?.();
        bot.run(step);
        waited += step;
      }
      marks[objectiveId] = Math.round(bot.time());
      return bot.state(objectiveId);
    };
    // Like a player: an idle worker goes back to the seam the act needs, nearest to the camp, even when it
    // still holds a partial load of something else.
    const mine = (resource: string) => {
      for (const u of workers) {
        if (!u || u.dead || u.orderQueue.length > 0) continue;
        const node = ([...g.resourceNodes.values()] as any[])
          .filter((n) => !n.dead && !n.depleted && n.resource === resource)
          .sort(
            (a, b) =>
              Math.hypot(a.pos.x - center.pos.x, a.pos.z - center.pos.z) -
              Math.hypot(b.pos.x - center.pos.x, b.pos.z - center.pos.z),
          )[0];
        if (node)
          g.executeCommand(
            { kind: 'order', unitIds: [u.id], order: { kind: 'gather', entityId: node.id }, clear: true },
            false,
          );
      }
    };
    const stockUp = (resource: string, amount: number, cap: number) => {
      let wait = 0;
      while (res()[resource] < amount && wait < cap && !bot.ended()) {
        mine(resource);
        bot.run(3);
        wait += 3;
      }
      return { wait, have: Math.round(res()[resource]) };
    };
    const phases: Record<string, string> = { start: g.sitePhase };

    // Act I: the line clears Paramonga and the prince follows it in; the workers quarry behind.
    const paramonga = point('obj_avanzar');
    let clearFor = 0;
    const avanzar = runUntil(
      'obj_avanzar',
      240,
      () => {
        const alive = army();
        if (alive.length)
          g.executeCommand(
            { kind: 'order', unitIds: alive, order: { kind: 'attack_move', target: paramonga }, clear: true },
            false,
          );
        const threats = [...g.units.values()].some(
          (u: any) => u.owner === 1 && !u.dead && Math.hypot(u.pos.x - paramonga.x, u.pos.z - paramonga.z) < 30,
        );
        clearFor = threats ? 0 : clearFor + 4;
        if (clearFor >= 8 && !hero.dead) bot.move([hero.id], paramonga.x, paramonga.z);
        mine('stone');
      },
      4,
    );
    const piedraBefore = bot.state('a2_piedra');

    // Act II: the stone goes to the intake, the crew throws the bank, the gate is closed and the bank held.
    const intake = point('a2_piedra');
    bot.move([hero.id], center.pos.x, center.pos.z);
    bot.move(army(), intake.x + 4, intake.z - 6);
    const stoneII = stockUp('stone', 150, 240);
    bot.move(ids(workers), intake.x, intake.z);
    let loadsII = 0;
    const piedra = runUntil('a2_piedra', 120, () => {
      if (bot.deliver('chimu_canal')) loadsII++;
    });
    const dique = runUntil('a2_dique', 120, () => bot.move(ids(workers), intake.x, intake.z));
    phases.dique = g.sitePhase;
    const openBefore = g.isCanalOpen() as boolean;
    bot.visit('chimu_canal', 'Cerrar compuerta');
    bot.run(1);
    const canal = bot.state('obj_canal');
    // The soldiers hold the bank against the column from the city; the workers go to the silver seams.
    const defensa = runUntil(
      'a2_defensa',
      200,
      () => {
        const alive = army();
        if (alive.length)
          g.executeCommand(
            { kind: 'order', unitIds: alive, order: { kind: 'attack_move', target: intake }, clear: true },
            false,
          );
        mine('silver');
      },
      4,
    );

    // Act III: the army marches to Chan Chan and holds the capitulation.
    const rendicionBefore = bot.state('obj_rendicion');
    const anchor = point('obj_rendicion');
    const rendicion = runUntil(
      'obj_rendicion',
      200,
      () => {
        bot.move(army(), anchor.x, anchor.z + 16);
        mine('silver');
      },
      5,
    );
    const teams = g.players.map((p: any) => p.team);

    // Act IV: the goldsmiths' silver, then the Inca centre: lay it out, hand over the adobes, raise it.
    const silver = stockUp('silver', 200, 240);
    const site = point('a4_orfebres');
    bot.move(ids(workers), site.x, site.z + 18);
    let loadsSilver = 0;
    const orfebres = runUntil('a4_orfebres', 150, () => {
      if (bot.deliver('chimu_compound')) loadsSilver++;
    });
    const tambo = point('a4_trazo');
    const trazo = runUntil('a4_trazo', 150, () => bot.move(ids(workers).slice(0, 2), tambo.x, tambo.z));
    phases.trazo = g.sitePhase;
    const stoneIV = stockUp('stone', 200, 300);
    bot.move(ids(workers), tambo.x, tambo.z);
    let loadsIV = 0;
    const adobes = runUntil('a4_adobes', 120, () => {
      if (bot.deliver('chimu_tambo')) loadsIV++;
    });
    const obra = runUntil('a4_obra', 150, () => bot.move(ids(workers), tambo.x, tambo.z));
    phases.obra = g.sitePhase;
    bot.run(3);
    return {
      setup: true,
      avanzar,
      piedraBefore,
      stoneII,
      piedra,
      loadsII,
      dique,
      openBefore,
      canal,
      defensa,
      rendicionBefore,
      rendicion,
      teams,
      silver,
      orfebres,
      loadsSilver,
      trazo,
      stoneIV,
      adobes,
      loadsIV,
      obra,
      phases,
      marks,
      hero: hero.dead ? 'dead' : 'alive',
      minutes: Math.round(bot.time() / 6) / 10,
      mapSize: g.settings.mapSize,
      site: g.siteDef?.id,
      objectives: Object.fromEntries(m.def.objectives.map((o: any) => [o.id, m.getObjectiveState(o.id)])),
      won: m.won as boolean | null,
    };
  });
  const why = JSON.stringify(out);
  expect(out.setup, why).toBe(true);
  expect(out.avanzar, why).toBe('completed');
  expect(out.piedraBefore, 'Paramonga opens the canal act').toBe('activo');
  expect(out.piedra, why).toBe('completed');
  expect(out.dique, why).toBe('completed');
  expect(out.phases?.dique, 'the bank stands after the work turn').toBe('dam');
  expect(out.openBefore, 'the bank alone does not close the gate').toBe(true);
  expect(out.canal, why).toBe('completed');
  expect(out.defensa, why).toBe('completed');
  expect(out.rendicionBefore, 'the capitulation waits for the bank to hold').toBe('activo');
  expect(out.rendicion, why).toBe('completed');
  expect(out.teams?.[0], 'Chan Chan capitulates into a truce').toBe(out.teams?.[1]);
  expect(out.orfebres, why).toBe('completed');
  expect(out.trazo, why).toBe('completed');
  expect(out.phases?.trazo, 'the Inca centre goes up').toBe('inca_works');
  expect(out.adobes, why).toBe('completed');
  expect(out.obra, why).toBe('completed');
  expect(out.phases?.obra, 'the Inca centre stands').toBe('inca_admin');
  expect(out.objectives?.obj_comandante, why).not.toBe('failed');
  // Pacing lock: the four acts take the bot ~10.4 simulated minutes, locked to 9–20 like Moche (a player,
  // slower, lands later).
  expect(out.minutes, why).toBeGreaterThanOrEqual(9);
  expect(out.minutes, why).toBeLessThanOrEqual(20);
  expect(out.mapSize, 'the model mission runs on 256 m').toBe(256);
  expect(out.site).toBe('chimu_site');
  expect(out.won, why).toBe(true);
  expect(errors).toEqual([]);
});

test('plays La Junta del Cusco in four acts: the expeditions, La Apacheta, the Llalli battery, Umachiri', async ({
  page,
}) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await installCampaignBot(page);
  await installHeritageClick(page);
  await page.goto('/?mission=m_junta_cusco&seed=777&fog=0&low=1&noloop=1&intro=0');
  await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });
  const overlay = page.locator('.ed-overlay', { hasText: 'La Junta del Cusco' });
  await overlay.getByRole('button', { name: /COMENZAR MISIÓN/ }).click();
  await overlay.waitFor({ state: 'detached', timeout: 15_000 });

  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const bot = (window as unknown as CampaignBotWindow).__campaignBot;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    const center = [...g.buildings.values()].find((b: any) => b.owner === 0 && b.kind === 'center') as any;
    const pumacahua = [...g.units.values()].find((u: any) => u.owner === 0 && u.tag === 'pumacahua') as any;
    const workers = [...g.units.values()].filter((u: any) => u.owner === 0 && u.kind === 'worker' && !u.dead) as any[];
    if (!center || !pumacahua || workers.length < 3) return { setup: false, workers: workers.length };
    const ids = (list: any[]) => list.filter((u) => u && !u.dead).map((u) => u.id);
    const res = () => g.players[0].resources;
    // Pumacahua must survive: a real player keeps the commander behind the line.
    const army = () =>
      [...g.units.values()]
        .filter((u: any) => u.owner === 0 && !u.dead && u.kind !== 'worker' && u.kind !== 'scout' && u !== pumacahua)
        .map((u: any) => u.id);
    const point = (id: string) =>
      g.resolveMissionPoint(m.def.objectives.find((o: any) => o.id === id).pos) as { x: number; z: number };
    const attackMove = (unitIds: number[], target: { x: number; z: number }) => {
      if (unitIds.length)
        g.executeCommand({ kind: 'order', unitIds, order: { kind: 'attack_move', target }, clear: true }, false);
    };
    const marks: Record<string, number> = {};
    const runUntil = (objectiveId: string, cap: number, each?: () => void, step = 2) => {
      let waited = 0;
      while (bot.state(objectiveId) !== 'completed' && waited < cap && !bot.ended()) {
        each?.();
        bot.run(step);
        waited += step;
      }
      marks[objectiveId] = Math.round(bot.time());
      return bot.state(objectiveId);
    };
    const mine = (resource: string, near: { x: number; z: number }, crew = workers) => {
      for (const u of crew) {
        if (!u || u.dead || u.orderQueue.length > 0) continue;
        const node = ([...g.resourceNodes.values()] as any[])
          .filter((n) => !n.dead && !n.depleted && n.resource === resource)
          .sort(
            (a, b) => Math.hypot(a.pos.x - near.x, a.pos.z - near.z) - Math.hypot(b.pos.x - near.x, b.pos.z - near.z),
          )[0];
        if (node)
          g.executeCommand(
            { kind: 'order', unitIds: [u.id], order: { kind: 'gather', entityId: node.id }, clear: true },
            false,
          );
      }
    };
    const stockUp = (resource: string, amount: number, cap: number, near: { x: number; z: number }) => {
      let wait = 0;
      while (res()[resource] < amount && wait < cap && !bot.ended()) {
        mine(resource, near);
        bot.run(3);
        wait += 3;
      }
      return { wait, have: Math.round(res()[resource]) };
    };
    const phases: Record<string, string> = { start: g.sitePhase };
    const camp = { x: center.pos.x, z: center.pos.z };

    // Act I: a worker convenes the Junta at the cabildo card; two raise the cuartel while the rest gather food;
    // the food goes to the expedition ramada and the crew makes up the loads.
    const cabildoAt = point('a1_cabildo');
    bot.move([workers[0].id], cabildoAt.x, cabildoAt.z);
    let cabildoClicks = 0;
    const cabildo = runUntil('a1_cabildo', 120, () => {
      const w = workers[0];
      if (Math.hypot(w.pos.x - cabildoAt.x, w.pos.z - cabildoAt.z) <= 15) {
        (window as unknown as HeritageClickWindow).__heritageClick('cusco_cabildo_1814', 'Visitar');
        cabildoClicks++;
      }
    });
    const builders = workers.slice(-2);
    let barracks: any = null;
    for (const [ox, oz] of [
      [12, 12],
      [-12, 12],
      [14, 0],
      [0, 14],
      [-14, 0],
      [0, -14],
    ]) {
      const spot = g.findFreeSpot(camp.x + ox, camp.z + oz, 2);
      if (spot && g.executeCommand({ kind: 'place', building: 'barracks', x: spot.x, z: spot.z }, false)) {
        barracks = [...g.buildings.values()]
          .filter((b: any) => b.owner === 0 && b.kind === 'barracks' && !b.dead)
          .sort((a: any, b: any) => b.id - a.id)[0];
        break;
      }
    }
    if (barracks) bot.build(ids(builders), barracks.id);
    const viveresBefore = bot.state('a1_viveres');
    const cuartel = runUntil(
      'a1_cuartel',
      240,
      () =>
        mine(
          'food',
          camp,
          workers.filter((u) => !builders.includes(u)),
        ),
      3,
    );
    const viveres = point('a1_viveres');
    const foodI = stockUp('food', 360, 420, camp);
    bot.move(ids(workers), viveres.x, viveres.z);
    let loadsI = 0;
    const viveresDone = runUntil('a1_viveres', 150, () => {
      if (bot.deliver('junta_viveres')) loadsI++;
    });
    const expedicion = runUntil('a1_expedicion', 120, () => bot.move(ids(workers), viveres.x, viveres.z), 3);
    phases.expedicion = g.sitePhase;

    // Act II: Pumacahua's column takes La Apacheta and holds it; the workers quarry the battery's stone.
    const apachetaAt = point('a2_batalla');
    bot.move([pumacahua.id], camp.x, camp.z);
    const apacheta = runUntil(
      'a2_apacheta',
      180,
      () => {
        attackMove(army(), apachetaAt);
        mine('stone', camp);
      },
      4,
    );
    const batalla = runUntil(
      'a2_batalla',
      240,
      () => {
        attackMove(army(), apachetaAt);
        mine('stone', camp);
      },
      4,
    );

    // Act III: the stone goes to the Llalli under the army's guard; the crew digs the battery while royalist
    // skirmishers test the ford.
    phases.bateria_obras = g.sitePhase;
    const rear = point('a3_piedra');
    const hold = point('a4_resistir');
    attackMove(army(), hold);
    const stoneIII = stockUp('stone', 300, 420, camp);
    const foodIII = stockUp('food', 70, 240, camp);
    bot.move(ids(workers), rear.x, rear.z);
    attackMove(army(), hold);
    let loadsIII = 0;
    const piedra = runUntil('a3_piedra', 180, () => {
      if (bot.deliver('junta_bateria')) loadsIII++;
    });
    const bateria = runUntil(
      'a3_bateria',
      120,
      () => {
        bot.move(ids(workers), rear.x, rear.z);
        attackMove(army(), hold);
      },
      3,
    );
    phases.bateria = g.sitePhase;
    bot.move(ids(workers), camp.x, camp.z);

    // Act IV: the line holds behind the battery while Ramírez's infantry crosses the Llalli.
    const resistir = runUntil('a4_resistir', 300, () => attackMove(army(), hold), 4);
    bot.run(3);
    return {
      setup: true,
      cabildo,
      cabildoClicks,
      viveresBefore,
      cuartel,
      foodI,
      viveresDone,
      loadsI,
      expedicion,
      apacheta,
      batalla,
      stoneIII,
      foodIII,
      piedra,
      loadsIII,
      bateria,
      resistir,
      phases,
      marks,
      pumacahuaAlive: !pumacahua.dead,
      minutes: Math.round(bot.time() / 6) / 10,
      mapSize: g.settings.mapSize,
      site: g.siteDef?.id,
      objectives: Object.fromEntries(m.def.objectives.map((o: any) => [o.id, m.getObjectiveState(o.id)])),
      won: m.won as boolean | null,
      royalistLost: g.players[1].totalLost as number,
      royalistKilledByPlayer: g.players[0].kills as number,
    };
  });
  const why = JSON.stringify(out);
  test.info().annotations.push({ type: 'junta-bot', description: why });
  expect(out.setup, why).toBe(true);
  expect(out.cabildo, why).toBe('completed');
  expect(out.viveresBefore, 'the provisions wait for the cuartel').toBe('pendiente');
  expect(out.cuartel, why).toBe('completed');
  expect(out.viveresDone, why).toBe('completed');
  expect(out.expedicion, why).toBe('completed');
  expect(out.phases?.expedicion, 'the loads are made up after the work turn').toBe('expedicion');
  expect(out.apacheta, why).toBe('completed');
  expect(out.batalla, why).toBe('completed');
  expect(out.phases?.bateria_obras, 'the battery works start with Act III').toBe('bateria_obras');
  expect(out.piedra, why).toBe('completed');
  expect(out.bateria, why).toBe('completed');
  expect(out.phases?.bateria, 'the battery stands after the work turn').toBe('bateria');
  expect(out.resistir, why).toBe('completed');
  expect(out.pumacahuaAlive, why).toBe(true);
  // Pumacahua survives to victory, so his protect goal is credited as achieved.
  expect(out.objectives?.a3_pumacahua, why).toBe('completed');
  // Pacing lock, like the other four-act missions.
  expect(out.minutes, why).toBeGreaterThanOrEqual(9);
  expect(out.minutes, why).toBeLessThanOrEqual(20);
  expect(out.mapSize, 'the model mission runs on 256 m').toBe(256);
  expect(out.site).toBe('cusco_junta_site');
  expect(out.won, why).toBe(true);
  // The victory table reads totalLost as "Pérdidas": every royalist the player killed is a royalist loss.
  expect(out.royalistLost).toBeGreaterThanOrEqual(out.royalistKilledByPlayer ?? 0);
  expect(errors).toEqual([]);
});

test('plays El cerco de Lima in four acts: the roads, the proclamation, the siege battery, Canterac', async ({
  page,
}) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await installCampaignBot(page);
  await installHeritageClick(page);
  await page.goto('/?mission=m_lima_1821&seed=777&fog=0&low=1&noloop=1&intro=0');
  await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });
  const overlay = page.locator('.ed-overlay', { hasText: 'El cerco de Lima' });
  await overlay.getByRole('button', { name: /COMENZAR MISIÓN/ }).click();
  await overlay.waitFor({ state: 'detached', timeout: 15_000 });

  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const bot = (window as unknown as CampaignBotWindow).__campaignBot;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    const center = [...g.buildings.values()].find((b: any) => b.owner === 0 && b.kind === 'center') as any;
    const sanMartin = [...g.units.values()].find((u: any) => u.owner === 0 && u.tag === 'san_martin') as any;
    const workers = [...g.units.values()].filter((u: any) => u.owner === 0 && u.kind === 'worker' && !u.dead) as any[];
    const montoneras = [...g.units.values()].filter(
      (u: any) => u.owner === 0 && u.kind === 'patriota_montonera' && !u.dead,
    ) as any[];
    if (!center || !sanMartin || workers.length < 3 || montoneras.length < 3)
      return { setup: false, workers: workers.length, montoneras: montoneras.length };
    const ids = (list: any[]) => list.filter((u) => u && !u.dead).map((u) => u.id);
    const res = () => g.players[0].resources;
    // San Martín must survive: a real player keeps the Protector behind the camp, out of the fighting.
    const army = () =>
      [...g.units.values()]
        .filter((u: any) => u.owner === 0 && !u.dead && u.kind !== 'worker' && u.kind !== 'scout' && u !== sanMartin)
        .map((u: any) => u.id);
    const point = (id: string) =>
      g.resolveMissionPoint(m.def.objectives.find((o: any) => o.id === id).pos) as { x: number; z: number };
    const attackMove = (unitIds: number[], target: { x: number; z: number }) => {
      if (unitIds.length)
        g.executeCommand({ kind: 'order', unitIds, order: { kind: 'attack_move', target }, clear: true }, false);
    };
    const marks: Record<string, number> = {};
    const runUntil = (objectiveId: string, cap: number, each?: () => void, step = 2) => {
      let waited = 0;
      while (bot.state(objectiveId) !== 'completed' && waited < cap && !bot.ended()) {
        each?.();
        bot.run(step);
        waited += step;
      }
      marks[objectiveId] = Math.round(bot.time());
      return bot.state(objectiveId);
    };
    const mine = (resource: string, near: { x: number; z: number }, crew = workers) => {
      for (const u of crew) {
        if (!u || u.dead || u.orderQueue.length > 0) continue;
        const node = ([...g.resourceNodes.values()] as any[])
          .filter((n) => !n.dead && !n.depleted && n.resource === resource)
          .sort(
            (a, b) => Math.hypot(a.pos.x - near.x, a.pos.z - near.z) - Math.hypot(b.pos.x - near.x, b.pos.z - near.z),
          )[0];
        if (node)
          g.executeCommand(
            { kind: 'order', unitIds: [u.id], order: { kind: 'gather', entityId: node.id }, clear: true },
            false,
          );
      }
    };
    const stockUp = (resource: string, amount: number, cap: number, near: { x: number; z: number }) => {
      let wait = 0;
      while (res()[resource] < amount && wait < cap && !bot.ended()) {
        mine(resource, near);
        bot.run(3);
        wait += 3;
      }
      return { wait, have: Math.round(res()[resource]) };
    };
    const phases: Record<string, string> = { start: g.sitePhase };
    const camp = { x: center.pos.x, z: center.pos.z };
    bot.move([sanMartin.id], camp.x, camp.z - 14);

    // Act I: the montoneras cut the Lurín road while the workers gather the capital's provisions; then the
    // Expedition marches into Lima.
    const lurin = point('a1_cortar');
    bot.move(ids(montoneras), lurin.x, lurin.z);
    const cortar = runUntil('a1_cortar', 240, () => mine('food', camp), 3);
    const plaza = point('a1_lima');
    const lima = runUntil(
      'a1_lima',
      180,
      () => {
        attackMove(army(), plaza);
        mine('food', camp);
      },
      4,
    );

    // Act II: the food goes to the Plaza Mayor, then a soldier proclaims at the plaza card.
    const viveresBefore = bot.state('a2_plaza');
    const foodII = stockUp('food', 430, 420, camp);
    bot.move(ids(workers), plaza.x, plaza.z);
    let loadsII = 0;
    const viveres = runUntil('a2_viveres', 180, () => {
      if (bot.deliver('lima_plaza')) loadsII++;
    });
    let plazaClicks = 0;
    const proclama = runUntil('a2_plaza', 90, () => {
      (window as unknown as HeritageClickWindow).__heritageClick('lima_plaza', 'Visitar');
      plazaClicks++;
    });

    // Act III: the stone goes to the works before the Callao under the army's guard; the crew raises the
    // battery while La Mar's garrison sallies.
    phases.sitio_obras = g.sitePhase;
    const rear = point('a3_piedra');
    const hold = point('a4_sitio');
    attackMove(army(), hold);
    const stoneIII = stockUp('stone', 300, 480, camp);
    const foodIII = stockUp('food', 70, 240, camp);
    bot.move(ids(workers), rear.x, rear.z);
    attackMove(army(), hold);
    let loadsIII = 0;
    const piedra = runUntil('a3_piedra', 180, () => {
      if (bot.deliver('lima_bateria_callao')) loadsIII++;
    });
    const bateria = runUntil(
      'a3_bateria',
      120,
      () => {
        bot.move(ids(workers), rear.x, rear.z);
        attackMove(army(), hold);
      },
      3,
    );
    phases.sitio = g.sitePhase;
    bot.move(ids(workers), camp.x, camp.z);

    // Act IV: the line holds behind the battery while Canterac's column tries to pass.
    const sitio = runUntil('a4_sitio', 300, () => attackMove(army(), hold), 4);
    bot.run(3);
    return {
      setup: true,
      cortar,
      lima,
      viveresBefore,
      foodII,
      viveres,
      loadsII,
      proclama,
      plazaClicks,
      stoneIII,
      foodIII,
      piedra,
      loadsIII,
      bateria,
      sitio,
      phases,
      marks,
      sanMartinAlive: !sanMartin.dead,
      minutes: Math.round(bot.time() / 6) / 10,
      mapSize: g.settings.mapSize,
      site: g.siteDef?.id,
      objectives: Object.fromEntries(m.def.objectives.map((o: any) => [o.id, m.getObjectiveState(o.id)])),
      won: m.won as boolean | null,
      royalistLost: g.players[1].totalLost as number,
      royalistKilledByPlayer: g.players[0].kills as number,
    };
  });
  const why = JSON.stringify(out);
  test.info().annotations.push({ type: 'lima-1821-bot', description: why });
  expect(out.setup, why).toBe(true);
  expect(out.cortar, why).toBe('completed');
  expect(out.lima, why).toBe('completed');
  expect(out.viveresBefore, 'the proclamation waits for the provisions').toBe('pendiente');
  expect(out.viveres, why).toBe('completed');
  expect(out.proclama, why).toBe('completed');
  expect(out.phases?.start, 'the 1821 city stands from the opening').toBe('ciudad');
  expect(out.phases?.sitio_obras, 'the siege works start with Act III').toBe('sitio_obras');
  expect(out.piedra, why).toBe('completed');
  expect(out.bateria, why).toBe('completed');
  expect(out.phases?.sitio, 'the battery stands after the work turn').toBe('sitio');
  expect(out.sitio, why).toBe('completed');
  expect(out.sanMartinAlive, why).toBe(true);
  expect(out.objectives?.a2_san_martin, why).toBe('completed');
  // Pacing lock, like the other four-act missions; the brisk walk brought the bot from 9.x to 8.8.
  expect(out.minutes, why).toBeGreaterThanOrEqual(8);
  expect(out.minutes, why).toBeLessThanOrEqual(20);
  expect(out.mapSize, 'the model mission runs on 256 m').toBe(256);
  expect(out.site).toBe('lima_site');
  expect(out.won, why).toBe(true);
  expect(out.royalistLost).toBeGreaterThanOrEqual(out.royalistKilledByPlayer ?? 0);
  expect(errors).toEqual([]);
});

test('plays La Independencia in four acts: Rancas, Junín, the march and the bivouac, Ayacucho', async ({ page }) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await installCampaignBot(page);
  await installHeritageClick(page);
  await page.goto('/?mission=m8_independencia&seed=777&fog=0&low=1&noloop=1&intro=0');
  await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });
  const overlay = page.locator('.ed-overlay', { hasText: 'La Independencia' });
  await overlay.getByRole('button', { name: /COMENZAR MISIÓN/ }).click();
  await overlay.waitFor({ state: 'detached', timeout: 15_000 });

  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const bot = (window as unknown as CampaignBotWindow).__campaignBot;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    const center = [...g.buildings.values()].find((b: any) => b.owner === 0 && b.kind === 'center') as any;
    const miller = [...g.units.values()].find((u: any) => u.owner === 0 && u.tag === 'miller') as any;
    const workers = [...g.units.values()].filter((u: any) => u.owner === 0 && u.kind === 'worker' && !u.dead) as any[];
    if (!center || !miller || workers.length < 3) return { setup: false, workers: workers.length };
    const ids = (list: any[]) => list.filter((u) => u && !u.dead).map((u) => u.id);
    const res = () => g.players[0].resources;
    const ofKind = (kind: string) =>
      [...g.units.values()]
        .filter((u: any) => u.owner === 0 && !u.dead && u.kind === kind && u !== miller)
        .map((u: any) => u.id);
    // Miller must survive: a real player keeps him behind the line.
    const army = () =>
      [...g.units.values()]
        .filter((u: any) => u.owner === 0 && !u.dead && u.kind !== 'worker' && u.kind !== 'scout' && u !== miller)
        .map((u: any) => u.id);
    const point = (id: string) =>
      g.resolveMissionPoint(m.def.objectives.find((o: any) => o.id === id).pos) as { x: number; z: number };
    const attackMove = (unitIds: number[], target: { x: number; z: number }) => {
      if (unitIds.length)
        g.executeCommand({ kind: 'order', unitIds, order: { kind: 'attack_move', target }, clear: true }, false);
    };
    const marks: Record<string, number> = {};
    const runUntil = (objectiveId: string, cap: number, each?: () => void, step = 2) => {
      let waited = 0;
      while (bot.state(objectiveId) !== 'completed' && waited < cap && !bot.ended()) {
        each?.();
        bot.run(step);
        waited += step;
      }
      marks[objectiveId] = Math.round(bot.time());
      return bot.state(objectiveId);
    };
    const mine = (resource: string, near: { x: number; z: number }, crew = workers) => {
      for (const u of crew) {
        if (!u || u.dead || u.orderQueue.length > 0) continue;
        const node = ([...g.resourceNodes.values()] as any[])
          .filter((n) => !n.dead && !n.depleted && n.resource === resource)
          .sort(
            (a, b) => Math.hypot(a.pos.x - near.x, a.pos.z - near.z) - Math.hypot(b.pos.x - near.x, b.pos.z - near.z),
          )[0];
        if (node)
          g.executeCommand(
            { kind: 'order', unitIds: [u.id], order: { kind: 'gather', entityId: node.id }, clear: true },
            false,
          );
      }
    };
    const stockUp = (resource: string, amount: number, cap: number, near: { x: number; z: number }) => {
      let wait = 0;
      while (res()[resource] < amount && wait < cap && !bot.ended()) {
        mine(resource, near);
        bot.run(3);
        wait += 3;
      }
      return { wait, have: Math.round(res()[resource]) };
    };
    const phases: Record<string, string> = { start: g.sitePhase };
    const camp = { x: center.pos.x, z: center.pos.z };
    bot.move([miller.id], camp.x - 10, camp.z - 10);

    // Act I: the workers gather the rations, carry them to the camp and raise the review camp.
    const viveres = point('a1_viveres');
    const juninBefore = bot.state('obj_junin');
    const foodI = stockUp('food', 460, 480, camp);
    bot.move(ids(workers), viveres.x, viveres.z);
    let loadsI = 0;
    const viveresDone = runUntil('a1_viveres', 180, () => {
      if (bot.deliver('rancas_viveres')) loadsI++;
    });
    const revista = runUntil('a1_revista', 120, () => bot.move(ids(workers), viveres.x, viveres.z), 3);
    phases.revista = g.sitePhase;

    // Act II: the horse holds the pampa of Junín; the workers cut the bivouac's wood meanwhile.
    const junin = point('obj_junin');
    const juninDone = runUntil(
      'obj_junin',
      240,
      () => {
        attackMove(ofKind('cavalry'), junin);
        mine('wood', camp);
      },
      4,
    );

    // Act III: the army marches to the pampa of Ayacucho with its workers, carries the firewood to the
    // bivouac and raises it while royalist skirmishers harass it.
    const marchaAt = point('obj_marcha');
    const vivac = point('a3_lena');
    const hold = point('obj_ayacucho');
    const woodIII = stockUp('wood', 520, 420, camp);
    const foodIII = stockUp('food', 70, 240, camp);
    const marcha = runUntil(
      'obj_marcha',
      240,
      () => {
        attackMove(army(), marchaAt);
        bot.move(ids(workers), vivac.x, vivac.z);
        bot.move([miller.id], vivac.x - 14, vivac.z);
      },
      4,
    );
    phases.vivac_obras = g.sitePhase;
    let loadsIII = 0;
    const lena = runUntil('a3_lena', 180, () => {
      attackMove(army(), hold);
      if (bot.deliver('quinua_vivac')) loadsIII++;
    });
    const vivacDone = runUntil(
      'a3_vivac',
      120,
      () => {
        bot.move(ids(workers), vivac.x, vivac.z);
        attackMove(army(), hold);
      },
      3,
    );
    phases.vivac = g.sitePhase;

    // Act IV: the line holds the pampa while La Serna and Canterac come down from the Condorcunca.
    const ayacucho = runUntil('obj_ayacucho', 400, () => attackMove(army(), hold), 4);
    bot.run(3);
    return {
      setup: true,
      juninBefore,
      foodI,
      viveresDone,
      loadsI,
      revista,
      juninDone,
      woodIII,
      foodIII,
      marcha,
      lena,
      loadsIII,
      vivacDone,
      ayacucho,
      phases,
      marks,
      millerAlive: !miller.dead,
      minutes: Math.round(bot.time() / 6) / 10,
      mapSize: g.settings.mapSize,
      site: g.siteDef?.id,
      objectives: Object.fromEntries(m.def.objectives.map((o: any) => [o.id, m.getObjectiveState(o.id)])),
      won: m.won as boolean | null,
      royalistLost: g.players[1].totalLost as number,
      royalistKilledByPlayer: g.players[0].kills as number,
    };
  });
  const why = JSON.stringify(out);
  test.info().annotations.push({ type: 'm8-bot', description: why });
  expect(out.setup, why).toBe(true);
  expect(out.juninBefore, 'Junín waits for the review').toBe('pendiente');
  expect(out.viveresDone, why).toBe('completed');
  expect(out.revista, why).toBe('completed');
  expect(out.phases?.revista, 'the review camp stands after the work turn').toBe('revista');
  expect(out.juninDone, why).toBe('completed');
  expect(out.marcha, why).toBe('completed');
  expect(out.phases?.vivac_obras, 'the bivouac works start on the pampa').toBe('vivac_obras');
  expect(out.lena, why).toBe('completed');
  expect(out.vivacDone, why).toBe('completed');
  expect(out.phases?.vivac, 'the bivouac stands after the work turn').toBe('vivac');
  expect(out.ayacucho, why).toBe('completed');
  expect(out.millerAlive, why).toBe(true);
  expect(out.objectives?.obj_miller, why).toBe('completed');
  // Pacing lock, like the other four-act missions.
  expect(out.minutes, why).toBeGreaterThanOrEqual(9);
  expect(out.minutes, why).toBeLessThanOrEqual(20);
  expect(out.mapSize, 'the model mission runs on 256 m').toBe(256);
  expect(out.site).toBe('independence_site');
  expect(out.won, why).toBe(true);
  expect(out.royalistLost).toBeGreaterThanOrEqual(out.royalistKilledByPlayer ?? 0);
  expect(errors).toEqual([]);
});

test('plays El último bastión in four acts: Bellavista, the blockade, the advanced battery, the capitulation', async ({
  page,
}) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await installCampaignBot(page);
  await installHeritageClick(page);
  await page.goto('/?mission=m_real_felipe&seed=777&fog=0&low=1&noloop=1&intro=0');
  await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });
  const overlay = page.locator('.ed-overlay', { hasText: 'El último bastión' });
  await overlay.getByRole('button', { name: /COMENZAR MISIÓN/ }).click();
  await overlay.waitFor({ state: 'detached', timeout: 15_000 });

  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const bot = (window as unknown as CampaignBotWindow).__campaignBot;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    const center = [...g.buildings.values()].find((b: any) => b.owner === 0 && b.kind === 'center') as any;
    const salom = [...g.units.values()].find((u: any) => u.owner === 0 && u.tag === 'salom') as any;
    const workers = [...g.units.values()].filter((u: any) => u.owner === 0 && u.kind === 'worker' && !u.dead) as any[];
    if (!salom || workers.length < 3) return { setup: false, workers: workers.length };
    const ids = (list: any[]) => list.filter((u) => u && !u.dead).map((u) => u.id);
    const res = () => g.players[0].resources;
    const ofKind = (kind: string) =>
      [...g.units.values()].filter((u: any) => u.owner === 0 && !u.dead && u.kind === kind).map((u: any) => u.id);
    // Salom must survive: a real player keeps the general behind the siege line.
    const army = () =>
      [...g.units.values()]
        .filter(
          (u: any) =>
            u.owner === 0 &&
            !u.dead &&
            u.kind !== 'worker' &&
            u.kind !== 'scout' &&
            u.kind !== 'artillery' &&
            u !== salom,
        )
        .map((u: any) => u.id);
    const point = (id: string) =>
      g.resolveMissionPoint(m.def.objectives.find((o: any) => o.id === id).pos) as { x: number; z: number };
    const attackMove = (unitIds: number[], target: { x: number; z: number }) => {
      if (unitIds.length)
        g.executeCommand({ kind: 'order', unitIds, order: { kind: 'attack_move', target }, clear: true }, false);
    };
    const marks: Record<string, number> = {};
    const runUntil = (objectiveId: string, cap: number, each?: () => void, step = 2) => {
      let waited = 0;
      while (bot.state(objectiveId) !== 'completed' && waited < cap && !bot.ended()) {
        each?.();
        bot.run(step);
        waited += step;
      }
      marks[objectiveId] = Math.round(bot.time());
      return bot.state(objectiveId);
    };
    const mine = (resource: string, near: { x: number; z: number }, crew = workers) => {
      for (const u of crew) {
        if (!u || u.dead || u.orderQueue.length > 0) continue;
        const node = ([...g.resourceNodes.values()] as any[])
          .filter((n) => !n.dead && !n.depleted && n.resource === resource)
          .sort(
            (a, b) => Math.hypot(a.pos.x - near.x, a.pos.z - near.z) - Math.hypot(b.pos.x - near.x, b.pos.z - near.z),
          )[0];
        if (node)
          g.executeCommand(
            { kind: 'order', unitIds: [u.id], order: { kind: 'gather', entityId: node.id }, clear: true },
            false,
          );
      }
    };
    const stockUp = (resource: string, amount: number, cap: number, near: { x: number; z: number }) => {
      let wait = 0;
      while (res()[resource] < amount && wait < cap && !bot.ended()) {
        mine(resource, near);
        bot.run(3);
        wait += 3;
      }
      return { wait, have: Math.round(res()[resource]) };
    };
    const phases: Record<string, string> = { start: g.sitePhase };
    const camp = center ? { x: center.pos.x, z: center.pos.z } : { x: salom.pos.x, z: salom.pos.z };
    bot.move([salom.id], camp.x + 10, camp.z + 8);

    // Act I: the workers quarry the stone, carry it to the Bellavista works and raise the battery.
    const rearA = point('a1_piedra');
    const bloqueoBefore = bot.state('a2_bloqueo');
    const stoneI = stockUp('stone', 420, 540, camp);
    bot.move(ids(workers), rearA.x, rearA.z);
    let loadsI = 0;
    const piedraI = runUntil('a1_piedra', 180, () => {
      if (bot.deliver('bellavista_bateria')) loadsI++;
    });
    const bateriaA = runUntil('a1_bateria', 120, () => bot.move(ids(workers), rearA.x, rearA.z), 3);
    phases.bateria_a = g.sitePhase;

    // Act II: the guns cover the beach for the squadron; the infantry screens them from the fortress.
    const beach = point('a2_bloqueo');
    bot.move(ofKind('artillery'), beach.x, beach.z);
    const bloqueo = runUntil(
      'a2_bloqueo',
      240,
      () => {
        bot.move(ofKind('artillery'), beach.x, beach.z);
        mine('stone', camp);
      },
      4,
    );

    // Act III: the stone goes to the advanced battery and the crew raises it under Rodil's sorties, with the
    // infantry between the fortress and the works.
    phases.bateria_b_obras = g.sitePhase;
    const rearB = point('a3_piedra');
    const screen = { x: (rearB.x + beach.x) / 2, z: rearB.z - 6 };
    const stoneIII = stockUp('stone', 420, 540, camp);
    const foodIII = stockUp('food', 680, 300, camp);
    attackMove(army(), screen);
    bot.move(ids(workers), rearB.x, rearB.z);
    let loadsIII = 0;
    const piedraIII = runUntil('a3_piedra', 180, () => {
      if (bot.deliver('callao_bateria_avanzada')) loadsIII++;
    });
    const bateriaB = runUntil(
      'a3_bateria',
      150,
      () => {
        bot.move(ids(workers), rearB.x, rearB.z);
        attackMove(army(), screen);
      },
      3,
    );
    phases.bateria_b = g.sitePhase;
    bot.move(ids(workers), camp.x, camp.z);

    // Act IV: the army closes on the fortress and holds until Rodil capitulates.
    const fort = point('a4_capitulacion');
    const capitulacion = runUntil('a4_capitulacion', 300, () => attackMove(army(), fort), 4);
    bot.run(3);
    return {
      setup: true,
      bloqueoBefore,
      stoneI,
      piedraI,
      loadsI,
      bateriaA,
      bloqueo,
      stoneIII,
      foodIII,
      piedraIII,
      loadsIII,
      bateriaB,
      capitulacion,
      phases,
      marks,
      salomAlive: !salom.dead,
      minutes: Math.round(bot.time() / 6) / 10,
      mapSize: g.settings.mapSize,
      site: g.siteDef?.id,
      objectives: Object.fromEntries(m.def.objectives.map((o: any) => [o.id, m.getObjectiveState(o.id)])),
      won: m.won as boolean | null,
      royalistLost: g.players[1].totalLost as number,
      royalistKilledByPlayer: g.players[0].kills as number,
    };
  });
  const why = JSON.stringify(out);
  test.info().annotations.push({ type: 'real-felipe-bot', description: why });
  expect(out.setup, why).toBe(true);
  expect(out.bloqueoBefore, 'the blockade waits for the first battery').toBe('pendiente');
  expect(out.phases?.start, 'the siege opens with the first battery being dug').toBe('cerco');
  expect(out.piedraI, why).toBe('completed');
  expect(out.bateriaA, why).toBe('completed');
  expect(out.phases?.bateria_a, 'the Bellavista battery stands after the work turn').toBe('bateria_a');
  expect(out.bloqueo, why).toBe('completed');
  expect(out.phases?.bateria_b_obras, 'the advanced battery works start with Act III').toBe('bateria_b_obras');
  expect(out.piedraIII, why).toBe('completed');
  expect(out.bateriaB, why).toBe('completed');
  expect(out.phases?.bateria_b, 'the advanced battery stands after the work turn').toBe('bateria_b');
  expect(out.capitulacion, why).toBe('completed');
  expect(out.salomAlive, why).toBe(true);
  expect(out.objectives?.a4_salom, why).toBe('completed');
  // Pacing lock, like the other four-act missions.
  expect(out.minutes, why).toBeGreaterThanOrEqual(9);
  expect(out.minutes, why).toBeLessThanOrEqual(20);
  expect(out.mapSize, 'the model mission runs on 256 m').toBe(256);
  expect(out.site).toBe('real_felipe_site');
  expect(out.won, why).toBe(true);
  expect(out.royalistLost).toBeGreaterThanOrEqual(out.royalistKilledByPlayer ?? 0);
  expect(errors).toEqual([]);
});

test('plays La quebrada in four acts: the village, the heights, the rancho and the afternoon, the retreat', async ({
  page,
}) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await installCampaignBot(page);
  await installHeritageClick(page);
  await page.goto('/?mission=m_tarapaca&seed=777&fog=0&low=1&noloop=1&intro=0');
  await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });
  const overlay = page.locator('.ed-overlay', { hasText: 'La quebrada' });
  await overlay.getByRole('button', { name: /COMENZAR MISIÓN/ }).click();
  await overlay.waitFor({ state: 'detached', timeout: 15_000 });

  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const bot = (window as unknown as CampaignBotWindow).__campaignBot;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    const hq = [...g.buildings.values()].find((b: any) => b.owner === 0 && b.kind === 'center') as any;
    const caceres = [...g.units.values()].find((u: any) => u.owner === 0 && u.tag === 'caceres') as any;
    const workers = [...g.units.values()].filter((u: any) => u.owner === 0 && u.kind === 'worker' && !u.dead) as any[];
    if (!hq || !caceres || workers.length < 3) return { setup: false, workers: workers.length };
    const ids = (list: any[]) => list.filter((u) => u && !u.dead).map((u) => u.id);
    const res = () => g.players[0].resources;
    // Cáceres must survive: a real player keeps him behind the line until the retreat.
    const army = () =>
      [...g.units.values()]
        .filter((u: any) => u.owner === 0 && !u.dead && u.kind !== 'worker' && u !== caceres)
        .map((u: any) => u.id);
    const point = (id: string) =>
      g.resolveMissionPoint(m.def.objectives.find((o: any) => o.id === id).pos) as { x: number; z: number };
    const attackMove = (unitIds: number[], target: { x: number; z: number }) => {
      if (unitIds.length)
        g.executeCommand({ kind: 'order', unitIds, order: { kind: 'attack_move', target }, clear: true }, false);
    };
    const marks: Record<string, number> = {};
    const runUntil = (objectiveId: string, cap: number, each?: () => void, step = 2) => {
      let waited = 0;
      while (bot.state(objectiveId) !== 'completed' && waited < cap && !bot.ended()) {
        each?.();
        bot.run(step);
        waited += step;
      }
      marks[objectiveId] = Math.round(bot.time());
      return bot.state(objectiveId);
    };
    // The oasis has no wild nodes: the train works the two chacras beside the headquarters.
    const mine = (_resource: string, _near: { x: number; z: number }, crew = workers) => {
      const chacras = ([...g.buildings.values()] as any[]).filter(
        (b) => b.owner === 0 && b.isFarm && !b.dead && b.foodAmount > 0,
      );
      crew.forEach((u, index) => {
        if (!u || u.dead || u.orderQueue.length > 0 || !chacras.length) return;
        const chacra = chacras[index % chacras.length];
        g.executeCommand(
          { kind: 'order', unitIds: [u.id], order: { kind: 'gather', entityId: chacra.id }, clear: true },
          false,
        );
      });
    };
    const stockUp = (resource: string, amount: number, cap: number, near: { x: number; z: number }) => {
      let wait = 0;
      while (res()[resource] < amount && wait < cap && !bot.ended()) {
        mine(resource, near);
        bot.run(3);
        wait += 3;
      }
      return { wait, have: Math.round(res()[resource]) };
    };
    const phases: Record<string, string> = { start: g.sitePhase };
    const base = { x: hq.pos.x, z: hq.pos.z };
    const village = point('a1_pueblo');
    const heights = point('a2_alturas');

    // Act I: the line holds the village against Ramírez's column; the train gathers the oasis meanwhile.
    const ranchoBefore = bot.state('a3_viveres');
    const pueblo = runUntil(
      'a1_pueblo',
      240,
      () => {
        attackMove(army(), village);
        mine('food', base);
      },
      3,
    );

    // Act II: the army clears the heights and takes the Krupp guns.
    const alturas = runUntil(
      'a2_alturas',
      300,
      () => {
        attackMove(army(), heights);
        mine('food', base);
      },
      4,
    );

    // Act III: the rations go to the rancho in the midday pause; the crew raises it, then the line holds the
    // heights against the afternoon attack.
    phases.rancho_obras = g.sitePhase;
    const rancho = point('a3_viveres');
    const foodIII = stockUp('food', 470, 360, base);
    bot.move(ids(workers), rancho.x, rancho.z);
    let loadsIII = 0;
    const viveresIII = runUntil('a3_viveres', 180, () => {
      if (bot.deliver('tarapaca_rancho')) loadsIII++;
    });
    const ranchoDone = runUntil('a3_rancho', 120, () => bot.move(ids(workers), rancho.x, rancho.z), 3);
    phases.rancho = g.sitePhase;
    const resistir = runUntil(
      'a3_resistir',
      300,
      () => {
        attackMove(army(), heights);
        mine('food', base);
      },
      4,
    );

    // Act IV: the food goes to the convoy on the sierra road, the crew makes up the loads, and Cáceres leads
    // the army off towards Arica.
    phases.convoy_obras = g.sitePhase;
    const convoy = point('a4_viveres');
    const foodIV = stockUp('food', 470, 360, base);
    bot.move(ids(workers), convoy.x, convoy.z);
    let loadsIV = 0;
    const viveresIV = runUntil('a4_viveres', 180, () => {
      if (bot.deliver('tarapaca_convoy')) loadsIV++;
    });
    const convoyDone = runUntil('a4_convoy', 120, () => bot.move(ids(workers), convoy.x, convoy.z), 3);
    phases.convoy = g.sitePhase;
    const arica = point('a4_retirada');
    const retirada = runUntil(
      'a4_retirada',
      240,
      () => {
        bot.move([caceres.id], arica.x, arica.z);
        attackMove(army(), arica);
      },
      4,
    );
    bot.run(3);
    return {
      setup: true,
      ranchoBefore,
      pueblo,
      alturas,
      foodIII,
      viveresIII,
      loadsIII,
      ranchoDone,
      resistir,
      foodIV,
      viveresIV,
      loadsIV,
      convoyDone,
      retirada,
      phases,
      marks,
      caceresAlive: !caceres.dead,
      minutes: Math.round(bot.time() / 6) / 10,
      mapSize: g.settings.mapSize,
      site: g.siteDef?.id,
      objectives: Object.fromEntries(m.def.objectives.map((o: any) => [o.id, m.getObjectiveState(o.id)])),
      won: m.won as boolean | null,
    };
  });
  const why = JSON.stringify(out);
  test.info().annotations.push({ type: 'tarapaca-bot', description: why });
  expect(out.setup, why).toBe(true);
  expect(out.ranchoBefore, 'the rancho waits for the heights').toBe('pendiente');
  expect(out.phases?.start, 'the battle opens in the village').toBe('combate');
  expect(out.pueblo, why).toBe('completed');
  expect(out.alturas, why).toBe('completed');
  expect(out.phases?.rancho_obras, 'the rancho works start with Act III').toBe('rancho_obras');
  expect(out.viveresIII, why).toBe('completed');
  expect(out.ranchoDone, why).toBe('completed');
  expect(out.phases?.rancho, 'the rancho stands after the work turn').toBe('rancho');
  expect(out.resistir, why).toBe('completed');
  expect(out.phases?.convoy_obras, 'the convoy is made up with Act IV').toBe('convoy_obras');
  expect(out.viveresIV, why).toBe('completed');
  expect(out.convoyDone, why).toBe('completed');
  expect(out.phases?.convoy, 'the convoy stands after the work turn').toBe('convoy');
  expect(out.retirada, why).toBe('completed');
  expect(out.caceresAlive, why).toBe(true);
  // Pacing lock, like the other four-act missions.
  expect(out.minutes, why).toBeGreaterThanOrEqual(9);
  expect(out.minutes, why).toBeLessThanOrEqual(20);
  expect(out.mapSize, 'the model mission runs on 256 m').toBe(256);
  expect(out.site).toBe('tarapaca_site');
  expect(out.won, why).toBe(true);
  expect(errors).toEqual([]);
});

/**
 * A bounded campaign playtest that does not satisfy objectives directly: it issues ordinary gather
 * commands to the player's workers and lets the mission run, so the economy works without cheats.
 */
test('plays m7 with real gathering and no objective cheats', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/?mission=m7_tupac_amaru&seed=777&fog=0&low=1&noloop=1');
  await page.waitForFunction(() => (window as unknown as { game?: unknown }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });

  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();

    const nodes = [...g.resourceNodes.values()].filter((n: any) => !n.dead && n.resource === 'wood') as any[];
    const workers = [...g.units.values()].filter((u: any) => u.owner === 0 && u.kind === 'worker' && !u.dead) as any[];
    const nearest = (worker: any) =>
      nodes.reduce((best: any, node: any) => {
        if (!best) return node;
        const dx = node.pos.x - worker.pos.x;
        const dz = node.pos.z - worker.pos.z;
        const bx = best.pos.x - worker.pos.x;
        const bz = best.pos.z - worker.pos.z;
        return dx * dx + dz * dz < bx * bx + bz * bz ? node : best;
      }, null);

    const before = { ...g.players[0].resources };
    for (const worker of workers) {
      const node = nearest(worker);
      if (node) {
        g.executeCommand(
          { kind: 'order', unitIds: [worker.id], order: { kind: 'gather', entityId: node.id }, clear: true },
          false,
        );
      }
    }

    const dt = 1 / 60;
    let t = 0;
    for (let i = 0; i < Math.ceil(45 / dt) && !g.mission.ended; i++) {
      g.update(dt, t);
      t += dt;
    }

    return {
      before,
      after: { ...g.players[0].resources },
      workers: workers.length,
      cuartel: g.mission.getObjectiveState('a1_cuartel') as string,
      ended: g.mission.ended as boolean,
      won: g.mission.won as boolean | null,
    };
  });

  expect(out.workers).toBeGreaterThan(0);
  expect(out.after.wood, 'the player economy did not gather wood').toBeGreaterThan(out.before.wood);
  expect(out.cuartel, 'the mission advanced without meeting its goals').toBe('activo');
  expect(out.ended).toBe(false);
  expect(out.won).toBe(null);
  expect(errors).toEqual([]);
});

test('plays La Gran Rebelión in four acts: the provisions, Sangarará, the siege line, the retreat', async ({
  page,
}) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await installCampaignBot(page);
  await installHeritageClick(page);
  await page.goto('/?mission=m7_tupac_amaru&seed=777&fog=0&low=1&noloop=1&intro=0');
  await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });
  const overlay = page.locator('.ed-overlay', { hasText: 'La Gran Rebelión' });
  await overlay.getByRole('button', { name: /COMENZAR MISIÓN/ }).click();
  await overlay.waitFor({ state: 'detached', timeout: 15_000 });

  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const bot = (window as unknown as CampaignBotWindow).__campaignBot;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    const center = [...g.buildings.values()].find((b: any) => b.owner === 0 && b.kind === 'center') as any;
    const tupac = [...g.units.values()].find((u: any) => u.owner === 0 && u.tag === 'tupac_amaru') as any;
    const micaela = [...g.units.values()].find((u: any) => u.owner === 0 && u.tag === 'micaela_bastidas') as any;
    // Micaela Bastidas runs the provisioning from the camp: the crew is the other workers.
    const workers = [...g.units.values()].filter(
      (u: any) => u.owner === 0 && u.kind === 'worker' && !u.dead && u !== micaela,
    ) as any[];
    if (!center || !tupac || workers.length < 3) return { setup: false, workers: workers.length };
    const ids = (list: any[]) => list.filter((u) => u && !u.dead).map((u) => u.id);
    const res = () => g.players[0].resources;
    // Túpac Amaru stays with the camp until the retreat: his death ends the rebellion.
    const army = () =>
      [...g.units.values()]
        .filter((u: any) => u.owner === 0 && !u.dead && u.kind !== 'worker' && u.kind !== 'scout' && u !== tupac)
        .map((u: any) => u.id);
    const point = (id: string) =>
      g.resolveMissionPoint(m.def.objectives.find((o: any) => o.id === id).pos) as { x: number; z: number };
    const attackMove = (unitIds: number[], target: { x: number; z: number }) => {
      if (unitIds.length)
        g.executeCommand({ kind: 'order', unitIds, order: { kind: 'attack_move', target }, clear: true }, false);
    };
    const marks: Record<string, number> = {};
    const runUntil = (objectiveId: string, cap: number, each?: () => void, step = 2) => {
      let waited = 0;
      while (bot.state(objectiveId) !== 'completed' && waited < cap && !bot.ended()) {
        each?.();
        bot.run(step);
        waited += step;
      }
      marks[objectiveId] = Math.round(bot.time());
      return bot.state(objectiveId);
    };
    const mine = (resource: string, near: { x: number; z: number }, crew = workers) => {
      for (const u of crew) {
        if (!u || u.dead || u.orderQueue.length > 0) continue;
        const node = ([...g.resourceNodes.values()] as any[])
          .filter((n) => !n.dead && !n.depleted && n.resource === resource)
          .sort(
            (a, b) => Math.hypot(a.pos.x - near.x, a.pos.z - near.z) - Math.hypot(b.pos.x - near.x, b.pos.z - near.z),
          )[0];
        if (node)
          g.executeCommand(
            { kind: 'order', unitIds: [u.id], order: { kind: 'gather', entityId: node.id }, clear: true },
            false,
          );
      }
    };
    const stockUp = (resource: string, amount: number, cap: number, near: { x: number; z: number }) => {
      let wait = 0;
      while (res()[resource] < amount && wait < cap && !bot.ended()) {
        mine(resource, near);
        bot.run(3);
        wait += 3;
      }
      return { wait, have: Math.round(res()[resource]) };
    };
    const phases: Record<string, string> = { start: g.sitePhase };
    const camp = { x: center.pos.x, z: center.pos.z };
    const keepMicaela = () => {
      if (micaela && !micaela.dead) mine('food', camp, [micaela]);
    };

    // Act I: two workers raise the cuartel by the camp while the rest gather food; the food goes to the ramada
    // at Tungasuca and the crew makes up the loads.
    const builders = workers.slice(-2);
    let barracks: any = null;
    for (const [ox, oz] of [
      [-14, 0],
      [0, -14],
      [14, 0],
      [0, 14],
      [-12, -12],
      [12, 12],
    ]) {
      const spot = g.findFreeSpot(camp.x + ox, camp.z + oz, 2);
      if (spot && g.executeCommand({ kind: 'place', building: 'barracks', x: spot.x, z: spot.z }, false)) {
        barracks = [...g.buildings.values()]
          .filter((b: any) => b.owner === 0 && b.kind === 'barracks' && !b.dead)
          .sort((a: any, b: any) => b.id - a.id)[0];
        break;
      }
    }
    if (barracks) bot.build(ids(builders), barracks.id);
    const viveresBefore = bot.state('a1_viveres');
    const cuartel = runUntil(
      'a1_cuartel',
      240,
      () => {
        mine(
          'food',
          camp,
          workers.filter((u) => !builders.includes(u)),
        );
        keepMicaela();
      },
      3,
    );
    const viveres = point('a1_viveres');
    const foodI = stockUp('food', 410, 420, camp);
    bot.move(ids(workers), viveres.x, viveres.z);
    let loadsI = 0;
    const viveresDone = runUntil('a1_viveres', 150, () => {
      if (bot.deliver('tupac_viveres')) loadsI++;
    });
    const acopio = runUntil('a1_acopio', 120, () => bot.move(ids(workers), viveres.x, viveres.z), 3);
    phases.acopio = g.sitePhase;

    // Act II: the army surrounds Sangarará and holds it against the column; the workers quarry the siege stone.
    const sangarara = point('a2_batalla');
    const reach = runUntil(
      'a2_sangarara',
      180,
      () => {
        attackMove(army(), sangarara);
        mine('stone', camp);
        keepMicaela();
      },
      4,
    );
    const batalla = runUntil(
      'a2_batalla',
      240,
      () => {
        attackMove(army(), sangarara);
        mine('stone', camp);
      },
      4,
    );

    // Act III: the stone goes to the line on the city's edge under the army's guard; the crew raises the parapets
    // while a party tests the works, and the army holds the line against the sorties.
    phases.cerco_obras = g.sitePhase;
    const rear = point('a3_piedra');
    const hold = point('a3_sostener');
    attackMove(army(), hold);
    const stoneIII = stockUp('stone', 300, 420, camp);
    const foodIII = stockUp('food', 70, 240, camp);
    bot.move(ids(workers), rear.x, rear.z);
    attackMove(army(), hold);
    let loadsIII = 0;
    const piedra = runUntil('a3_piedra', 150, () => {
      if (bot.deliver('tupac_trincheras')) loadsIII++;
    });
    const trincheras = runUntil(
      'a3_trincheras',
      120,
      () => {
        bot.move(ids(workers), rear.x, rear.z);
        attackMove(army(), { x: hold.x - 4, z: hold.z });
      },
      3,
    );
    phases.cerco = g.sitePhase;
    bot.move(ids(workers), camp.x, camp.z);
    const sostener = runUntil('a3_sostener', 240, () => attackMove(army(), hold), 4);

    // Act IV: Túpac Amaru and the army fall back to the road to Tungasuca.
    const departure = point('a4_retirada');
    const retirada = runUntil(
      'a4_retirada',
      300,
      () => {
        bot.move([tupac.id], departure.x, departure.z);
        attackMove(army(), departure);
      },
      4,
    );
    bot.run(3);
    return {
      setup: true,
      viveresBefore,
      cuartel,
      foodI,
      viveresDone,
      loadsI,
      acopio,
      reach,
      batalla,
      stoneIII,
      foodIII,
      piedra,
      loadsIII,
      trincheras,
      sostener,
      retirada,
      phases,
      marks,
      tupacAlive: !tupac.dead,
      minutes: Math.round(bot.time() / 6) / 10,
      mapSize: g.settings.mapSize,
      site: g.siteDef?.id,
      baseHeight: g.terrain.getHeight(camp.x, camp.z),
      objectives: Object.fromEntries(m.def.objectives.map((o: any) => [o.id, m.getObjectiveState(o.id)])),
      won: m.won as boolean | null,
    };
  });
  const why = JSON.stringify(out);
  test.info().annotations.push({ type: 'm7-bot', description: why });
  expect(out.setup, why).toBe(true);
  expect(out.viveresBefore, 'the provisions wait for the cuartel').toBe('pendiente');
  expect(out.cuartel, why).toBe('completed');
  expect(out.viveresDone, why).toBe('completed');
  expect(out.acopio, why).toBe('completed');
  expect(out.phases?.acopio, 'the loads are made up after the work turn').toBe('acopio');
  expect(out.reach, why).toBe('completed');
  expect(out.batalla, why).toBe('completed');
  expect(out.phases?.cerco_obras, 'the siege works start with Act III').toBe('cerco_obras');
  expect(out.piedra, why).toBe('completed');
  expect(out.trincheras, why).toBe('completed');
  expect(out.phases?.cerco, 'the parapets stand after the work turn').toBe('cerco');
  expect(out.sostener, why).toBe('completed');
  expect(out.retirada, why).toBe('completed');
  expect(out.tupacAlive, why).toBe(true);
  // Pacing lock: the four acts take the bot ~10.1 simulated minutes (cuartel 0:30, provisions 2:41, loads 3:17,
  // Sangarará 3:41 and held 5:01, stone 7:34, parapets 8:10, the line held 9:38, the retreat 10:08), locked to
  // 9–20 like the other four-act missions.
  expect(out.minutes, why).toBeGreaterThanOrEqual(9);
  expect(out.minutes, why).toBeLessThanOrEqual(20);
  expect(out.mapSize, 'the model mission runs on 256 m').toBe(256);
  expect(out.site).toBe('colonial_site');
  expect(out.baseHeight).toBeCloseTo(5, 1);
  expect(out.won, why).toBe(true);
  expect(errors).toEqual([]);
});

test('plays La Ciudad de los Reyes in four acts: the traza, the city, the siege and the break-out', async ({
  page,
}) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await installCampaignBot(page);
  await installHeritageClick(page);
  await page.goto('/?mission=m_lima&seed=777&fog=0&low=1&noloop=1');
  await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });
  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const bot = (window as unknown as CampaignBotWindow).__campaignBot;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    const center = [...g.buildings.values()].find((b: any) => b.owner === 0 && b.kind === 'center') as any;
    const pizarro = [...g.units.values()].find((u: any) => u.owner === 0 && u.tag === 'pizarro') as any;
    const workers = [...g.units.values()].filter((u: any) => u.owner === 0 && u.kind === 'worker' && !u.dead) as any[];
    if (!center || !pizarro || workers.length < 5) return { setup: false, workers: workers.length };
    const ids = (list: any[]) => list.filter((u) => u && !u.dead).map((u) => u.id);
    const res = () => g.players[0].resources;
    const army = () =>
      [...g.units.values()]
        .filter((u: any) => u.owner === 0 && !u.dead && u.kind !== 'worker' && u.kind !== 'missionary')
        .map((u: any) => u.id);
    const point = (id: string) =>
      g.resolveMissionPoint(m.def.objectives.find((o: any) => o.id === id).pos) as { x: number; z: number };
    const attackMove = (unitIds: number[], target: { x: number; z: number }) => {
      if (unitIds.length)
        g.executeCommand({ kind: 'order', unitIds, order: { kind: 'attack_move', target }, clear: true }, false);
    };
    const clickHeritage = (id: HeritageBuildingId, labelSource: string) =>
      (window as unknown as HeritageClickWindow).__heritageClick(id, labelSource);
    const marks: Record<string, number> = {};
    const runUntil = (objectiveId: string, cap: number, each?: () => void, step = 2) => {
      let waited = 0;
      while (bot.state(objectiveId) !== 'completed' && waited < cap && !bot.ended()) {
        each?.();
        bot.run(step);
        waited += step;
      }
      marks[objectiveId] = Math.round(bot.time());
      return bot.state(objectiveId);
    };
    // Like a player: an idle worker goes to the nearest node of what the act needs, even with a partial load.
    const mine = (resource: string, near: { x: number; z: number }) => {
      for (const u of workers) {
        if (!u || u.dead || u.orderQueue.length > 0) continue;
        const node = ([...g.resourceNodes.values()] as any[])
          .filter((n) => !n.dead && !n.depleted && n.resource === resource)
          .sort(
            (a, b) => Math.hypot(a.pos.x - near.x, a.pos.z - near.z) - Math.hypot(b.pos.x - near.x, b.pos.z - near.z),
          )[0];
        if (node)
          g.executeCommand(
            { kind: 'order', unitIds: [u.id], order: { kind: 'gather', entityId: node.id }, clear: true },
            false,
          );
      }
    };
    const stockUp = (resource: string, amount: number, cap: number, near: { x: number; z: number }) => {
      let wait = 0;
      while (res()[resource] < amount && wait < cap && !bot.ended()) {
        mine(resource, near);
        bot.run(3);
        wait += 3;
      }
      return { wait, have: Math.round(res()[resource]) };
    };
    const phases: Record<string, string> = { start: g.sitePhase };
    const camp = { x: center.pos.x, z: center.pos.z };
    const plaza = point('a1_traza');

    // Act I: the tutorial is sequential, so the infantry is selected first; a worker opens the plaza's card.
    const infantry = [...g.units.values()].find((u: any) => u.owner === 0 && u.kind === 'soldier') as any;
    g.selectUnits([infantry.id]);
    bot.move(ids(workers), plaza.x, plaza.z + 2);
    let walk = 0;
    while (Math.hypot(workers[0].pos.x - plaza.x, workers[0].pos.z - plaza.z) > 14 && walk < 60) {
      bot.run(1);
      walk++;
    }
    const tutorialBeforeVisit = g.tutorial?.toSave()?.stepId ?? null;
    const solaresBefore = bot.state('a1_solares');
    clickHeritage('lima_plaza', 'Visitar');
    bot.run(2);
    const traza = bot.state('a1_traza');
    const tutorialAfterVisit = g.tutorial?.toSave()?.stepId ?? null;
    const works = point('a1_solares');
    const solares = runUntil('a1_solares', 120, () => bot.move(ids(workers), works.x, works.z));
    phases.solares = g.sitePhase;

    let market: any = null;
    for (const [x, z] of [
      [plaza.x, plaza.z + 18.5],
      [plaza.x + 2, plaza.z + 19],
      [plaza.x - 2, plaza.z + 19],
    ]) {
      market = g.placeBuilding('market', x, z);
      if (market) break;
    }
    if (market)
      g.executeCommand(
        { kind: 'order', unitIds: ids(workers), order: { kind: 'build', entityId: market.id }, clear: true },
        false,
      );
    const cabildo = runUntil('a1_cabildo', 150);

    // Act II: timber from the riverside groves and cobbles from the Rímac, handed over at the plaza's card.
    const woodStock = stockUp('wood', 300, 300, plaza);
    bot.move(ids(workers), plaza.x, plaza.z + 4);
    let loadsWood = 0;
    const madera = runUntil('a2_madera', 90, () => {
      if (bot.deliver('lima_plaza')) loadsWood++;
    });
    const stoneStock = stockUp('stone', 150, 300, camp);
    bot.move(ids(workers), plaza.x, plaza.z + 4);
    let loadsStone = 0;
    const piedra = runUntil('a2_piedra', 90, () => {
      if (bot.deliver('lima_plaza')) loadsStone++;
    });
    const turnFood = stockUp('food', 70, 120, camp);
    const obra = runUntil('a2_obra', 150, () => bot.move(ids(workers), works.x, works.z));
    phases.obra = g.sitePhase;

    // Act III: Pizarro stays behind the plaza; the hueste holds it against the columns.
    bot.move([pizarro.id], plaza.x - 6, plaza.z + 10);
    const cerco = runUntil(
      'a3_cerco',
      200,
      () =>
        attackMove(
          army().filter((id) => id !== pizarro.id),
          plaza,
        ),
      4,
    );

    // Act IV: the break-out to Quizu's camp in the hills. Like a player: attack-move onto the camp until its
    // guard is down (the columns broken in the siege rally there), then strike the camp itself.
    const enemyCamp = [...g.buildings.values()].find((b: any) => b.tag === 'campamento_quizu' && !b.dead) as any;
    const ruptura = runUntil(
      'a4_ruptura',
      360,
      () => {
        if (!enemyCamp || enemyCamp.dead) return;
        const guard = [...g.units.values()].some(
          (u: any) => u.owner === 1 && !u.dead && Math.hypot(u.pos.x - enemyCamp.pos.x, u.pos.z - enemyCamp.pos.z) < 30,
        );
        g.executeCommand(
          guard
            ? { kind: 'order', unitIds: army(), order: { kind: 'attack_move', target: enemyCamp.pos }, clear: true }
            : { kind: 'order', unitIds: army(), order: { kind: 'attack', entityId: enemyCamp.id }, clear: true },
          false,
        );
      },
      6,
    );
    bot.run(2);
    return {
      setup: true,
      tutorialBeforeVisit,
      tutorialAfterVisit,
      solaresBefore,
      traza,
      solares,
      cabildo,
      woodStock,
      madera,
      loadsWood,
      stoneStock,
      piedra,
      loadsStone,
      turnFood,
      obra,
      cerco,
      ruptura,
      phases,
      marks,
      minutes: Math.round(bot.time() / 6) / 10,
      objectives: Object.fromEntries(m.def.objectives.map((o: any) => [o.id, m.getObjectiveState(o.id)])),
      won: m.won as boolean | null,
    };
  });
  const why = JSON.stringify(out);
  expect(out.setup, why).toBe(true);
  // The plaza card was opened through the HUD, and that is the tutorial's `traza` step.
  expect(out.tutorialBeforeVisit, why).toBe('traza');
  expect(out.tutorialAfterVisit, why).toBe('solares');
  expect(out.solaresBefore, 'the solares wait for the traza').toBe('pendiente');
  expect(out.traza, why).toBe('completed');
  expect(out.solares, why).toBe('completed');
  expect(out.phases?.solares, 'the city goes up after the work turn').toBe('obras');
  expect(out.cabildo, why).toBe('completed');
  expect(out.madera, why).toBe('completed');
  expect(out.piedra, why).toBe('completed');
  expect(out.obra, why).toBe('completed');
  expect(out.phases?.obra, 'the city stands after the last work turn').toBe('ciudad');
  expect(out.cerco, why).toBe('completed');
  expect(out.ruptura, why).toBe('completed');
  expect(out.objectives?.obj_pizarro, why).not.toBe('failed');
  // Pacing lock: the four acts take the bot ~10.4 simulated minutes (solares 0:41, cabildo 0:49, timber 4:25,
  // stone 6:06, the city 6:40, the siege 8:12, the camp 10:25), locked to 9–20 like the other model missions (a
  // player, slower, lands later).
  expect(out.minutes, why).toBeGreaterThanOrEqual(9);
  expect(out.minutes, why).toBeLessThanOrEqual(20);
  expect(out.won, why).toBe(true);
  expect(errors).toEqual([]);
});

test('plays El último Inca in four acts: the galgas, Huayna Pucará, the cargo and the evacuation, the flight', async ({
  page,
}) => {
  test.setTimeout(600_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await installCampaignBot(page);
  await installHeritageClick(page);
  await page.goto('/?mission=m_vilcabamba&seed=777&fog=0&low=1&noloop=1&intro=0');
  await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });
  const overlay = page.locator('.ed-overlay', { hasText: 'El último Inca' });
  await overlay.getByRole('button', { name: /COMENZAR MISIÓN/ }).click();
  await overlay.waitFor({ state: 'detached', timeout: 15_000 });

  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const bot = (window as unknown as CampaignBotWindow).__campaignBot;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    const curi = [...g.units.values()].find((u: any) => u.owner === 0 && u.tag === 'curi_paucar') as any;
    const center = [...g.buildings.values()].find((b: any) => b.owner === 0 && b.kind === 'center') as any;
    const workers = [...g.units.values()].filter((u: any) => u.owner === 0 && u.kind === 'worker' && !u.dead) as any[];
    if (!curi || !center || workers.length < 3) return { setup: false, workers: workers.length };
    const ids = (list: any[]) => list.filter((u) => u && !u.dead).map((u) => u.id);
    // Only a small crew climbs to the exposed crest; the rest keep gathering, so one bad fight
    // cannot leave the court with no workers at all.
    const crew = () => workers.filter((u) => !u.dead).slice(0, 3);
    const res = () => g.players[0].resources;
    // Curi Paucar marches with the army but stays in its rear: his presence at the ford rallies the rear guard.
    const army = () =>
      [...g.units.values()]
        .filter((u: any) => u.owner === 0 && !u.dead && u.kind !== 'worker' && u.kind !== 'scout' && u !== curi)
        .map((u: any) => u.id);
    const point = (id: string) => {
      const anchor = m.getObjectiveAnchor(id) as { x: number; z: number } | null;
      return anchor!;
    };
    const attackMove = (unitIds: number[], target: { x: number; z: number }) => {
      if (unitIds.length)
        g.executeCommand({ kind: 'order', unitIds, order: { kind: 'attack_move', target }, clear: true }, false);
    };
    const marks: Record<string, number> = {};
    const runUntil = (objectiveId: string, cap: number, each?: () => void, step = 2) => {
      let waited = 0;
      while (bot.state(objectiveId) !== 'completed' && waited < cap && !bot.ended()) {
        each?.();
        bot.run(step);
        waited += step;
      }
      marks[objectiveId] = Math.round(bot.time());
      return bot.state(objectiveId);
    };
    const mine = (resource: string, near: { x: number; z: number }) => {
      for (const u of workers) {
        if (!u || u.dead) continue;
        // A worker carrying a load finishes its delivery; anyone else is reassigned, so the next
        // stockUp (wood after stone, food after wood) actually changes what the crew gathers.
        if (u.carryCountNow() > 0) continue;
        const node = ([...g.resourceNodes.values()] as any[])
          .filter((n) => !n.dead && !n.depleted && n.resource === resource)
          .sort(
            (a, b) => Math.hypot(a.pos.x - near.x, a.pos.z - near.z) - Math.hypot(b.pos.x - near.x, b.pos.z - near.z),
          )[0];
        if (node)
          g.executeCommand(
            { kind: 'order', unitIds: [u.id], order: { kind: 'gather', entityId: node.id }, clear: true },
            false,
          );
      }
    };
    const stockUp = (resource: string, amount: number, cap: number, near: { x: number; z: number }) => {
      let wait = 0;
      while (res()[resource] < amount && wait < cap && !bot.ended()) {
        mine(resource, near);
        bot.run(3);
        wait += 3;
      }
      return { wait, have: Math.round(res()[resource]) };
    };
    const phases: Record<string, string> = { start: g.sitePhase };
    const camp = point('a1_piedra');
    const galgas = point('a1_galgas_obras');
    const fort = point('a2_huayna');
    const access = point('a2_acceso');

    // Act I: the quarry supplies the depot, and the crest crew raises the parapet in two paid turns.
    const stoneI = stockUp('stone', 300, 480, camp);
    const woodI = stockUp('wood', 60, 240, camp);
    bot.move(ids(crew()), galgas.x, galgas.z);
    attackMove(army(), galgas);
    bot.move([curi.id], galgas.x - 6, galgas.z + 6);
    bot.run(2);
    bot.visit('vilcabamba_galgas', 'Alzar el parapeto');
    const obrasI = runUntil(
      'a1_galgas_obras',
      150,
      () => {
        bot.move(ids(crew()), galgas.x, galgas.z);
        attackMove(army(), galgas);
      },
      3,
    );
    bot.visit('vilcabamba_galgas', 'Subir las galgas');
    const galgasDone = runUntil(
      'a1_galgas',
      150,
      () => {
        bot.move(ids(crew()), galgas.x, galgas.z);
        attackMove(army(), { x: galgas.x, z: galgas.z - 6 });
      },
      3,
    );
    phases.galgas = g.sitePhase;

    // Act II: clear the access, release the boulders, hold the pucará, withdraw to the south gate.
    attackMove(army(), access);
    const acceso = runUntil('a2_acceso', 180, () => attackMove(army(), access), 3);
    bot.move(ids(crew()), galgas.x, galgas.z);
    const soltar = runUntil('a2_soltar', 120, () => bot.move(ids(crew()), galgas.x, galgas.z), 3);
    attackMove(army(), fort);
    const huayna = runUntil('a2_huayna', 300, () => attackMove(army(), fort), 4);
    const gate = point('a2_repliegue');
    bot.move([...army(), curi.id], gate.x, gate.z);
    const repliegue = runUntil('a2_repliegue', 120, () => bot.move(army(), gate.x, gate.z), 3);
    phases.carga = g.sitePhase;

    // Act III: the depot feeds the court's cargo, the porters close it, and the column forms at the way out.
    const fardos = point('a3_fardos_obras');
    const foodIII = stockUp('food', 420, 540, camp);
    const woodIII = stockUp('wood', 100, 240, camp);
    bot.move(ids(crew()), fardos.x, fardos.z);
    attackMove(army(), fardos);
    bot.move([curi.id], fardos.x - 4, fardos.z + 6);
    bot.visit('vilcabamba_fardos', 'Atar los fardos');
    const fardos1 = runUntil(
      'a3_fardos_obras',
      150,
      () => {
        bot.move(ids(crew()), fardos.x, fardos.z);
        attackMove(army(), { x: fardos.x + 4, z: fardos.z - 4 });
      },
      3,
    );
    bot.visit('vilcabamba_fardos', 'Cerrar la carga');
    const fardos2 = runUntil(
      'a3_fardos',
      150,
      () => {
        bot.move(ids(crew()), fardos.x, fardos.z);
        attackMove(army(), { x: fardos.x + 4, z: fardos.z - 4 });
      },
      3,
    );
    phases.fardos = g.sitePhase;
    const exit = point('a3_evacua');
    const evacua = runUntil('a3_evacua', 150, () => bot.move([curi.id, ...army()], exit.x, exit.z), 4);

    // Act IV: cross the ford, regroup, and bring the court into the lower Urubamba. The captain stays
    // at the court's seat: he is a commander, not a line soldier, and the optional protect goal exists
    // precisely so his loss would not end the mission.
    bot.move([curi.id], center.pos.x, center.pos.z + 4);
    const ford = point('a4_vado');
    attackMove(army(), ford);
    const vado = runUntil('a4_vado', 300, () => attackMove(army(), ford), 4);
    const rally = point('a4_reagrupa');
    bot.move(army(), rally.x, rally.z);
    const reagrupa = runUntil('a4_reagrupa', 180, () => bot.move(army(), rally.x, rally.z), 4);
    const escape = point('a4_huida');
    bot.move(army(), escape.x, escape.z);
    const huida = runUntil('a4_huida', 240, () => bot.move(army(), escape.x, escape.z), 4);
    bot.run(3);
    return {
      setup: true,
      stoneI,
      woodI,
      obrasI,
      galgasDone,
      acceso,
      soltar,
      huayna,
      repliegue,
      foodIII,
      woodIII,
      fardos1,
      fardos2,
      evacua,
      vado,
      reagrupa,
      huida,
      phases,
      marks,
      curiAlive: !curi.dead,
      minutes: Math.round(bot.time() / 6) / 10,
      mapSize: g.settings.mapSize,
      site: g.siteDef?.id,
      objectives: Object.fromEntries(m.def.objectives.map((o: any) => [o.id, m.getObjectiveState(o.id)])),
      won: m.won as boolean | null,
    };
  });
  const why = JSON.stringify(out);
  test.info().annotations.push({ type: 'vilcabamba-bot', description: why });
  expect(out.setup, why).toBe(true);
  expect(out.obrasI, why).toBe('completed');
  expect(out.galgasDone, why).toBe('completed');
  expect(out.phases?.galgas, 'the galgas stand after the second work turn').toBe('galgas');
  expect(out.acceso, why).toBe('completed');
  expect(out.soltar, why).toBe('completed');
  expect(out.huayna, why).toBe('completed');
  expect(out.repliegue, why).toBe('completed');
  expect(out.phases?.carga, 'the cargo ramada stands when Act III opens').toBe('carga');
  expect(out.fardos1, why).toBe('completed');
  expect(out.fardos2, why).toBe('completed');
  expect(out.phases?.fardos, 'the loads are ready after the second cargo turn').toBe('fardos');
  expect(out.evacua, why).toBe('completed');
  expect(out.vado, why).toBe('completed');
  expect(out.reagrupa, why).toBe('completed');
  expect(out.huida, why).toBe('completed');
  // The protect goal is optional: the captain's loss costs the ford reinforcement, not the court.
  // A victory closes the open goals, so a living captain ends as completed (or still active mid-run).
  if (out.curiAlive) expect(['activo', 'completed'], why).toContain(out.objectives?.obj_curi);
  else expect(out.objectives?.obj_curi, why).toBe('failed');
  // Pacing lock: the four acts stay inside the model-mission band, 9–20 simulated minutes.
  expect(out.minutes, why).toBeGreaterThanOrEqual(9);
  expect(out.minutes, why).toBeLessThanOrEqual(20);
  expect(out.mapSize, 'the model mission runs on 320 m').toBe(320);
  expect(out.site).toBe('vilcabamba_site');
  expect(out.won, why).toBe(true);
  expect(errors).toEqual([]);
});
