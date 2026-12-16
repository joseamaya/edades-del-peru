import { test, expect, Page } from '@playwright/test';

async function start(page: Page): Promise<void> {
  await page.goto('/?mission=m4_wari&seed=777&fog=0&low=1&noloop=1&intro=0');
  await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });
  await page.getByRole('button', { name: /COMENZAR MISIÓN/i }).click();
  await page.waitForTimeout(800);
}

test('m4 loads the authored Wari site', async ({ page }) => {
  await start(page);
  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    const names: string[] = [];
    g.landmark?.traverse((o: any) => {
      if (o.isMesh && o.visible) names.push(o.name);
    });
    return {
      model: g.landmark?.getObjectByName('wari_site')?.name ?? null,
      procedural: g.landmark?.getObjectByName('wari_compound')?.name ?? null,
      heritage: g.landmark?.getObjectByName('wari_templo_d')?.userData?.heritageId ?? null,
      anchor: g.siteAnchor,
      names,
    };
  });
  expect(out.model).toBe('wari_site');
  expect(out.procedural).toBeNull();
  expect(out.heritage).toBe('wari_templo_d');
  expect(out.anchor.x).toBeCloseTo(179.167, 3);
  expect(out.anchor.z).toBeCloseTo(144, 3);
  expect(out.names.some((name) => /Wari_LOD1_(Apron|Terrain)/.test(name))).toBe(false);
});

test('m4 draws the provincial road network', async ({ page }) => {
  await start(page);
  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    const overlays = g.settlements.filter((s: any) => s.group?.name?.startsWith('mission-roads'));
    let meshes = 0;
    for (const overlay of overlays) {
      overlay.group.traverse((o: any) => {
        if (o.isMesh) meshes++;
      });
    }
    const planRoads = overlays.flatMap((s: any) => s.plan.roads);
    const endpoints = new Set(planRoads.flatMap((r: any) => [`${r.from.x},${r.from.z}`, `${r.to.x},${r.to.z}`]));
    const base = g.playerCenter(0);
    const baseLeg = planRoads.some((r: any) => Math.hypot(r.from.x - base.x, r.from.z - base.z) < 0.01);
    const road = planRoads[0];
    return {
      found: overlays.length > 0,
      overlays: overlays.length,
      meshes,
      roads: g.missionLayout?.roads?.length ?? 0,
      planRoads: planRoads.length,
      endpoints: endpoints.size,
      baseLeg,
      // The authored roads are infrastructure: a caravan on one moves faster.
      roadSpeed: g.roadSpeedAt((road.from.x + road.to.x) / 2, (road.from.z + road.to.z) / 2),
      names: overlays.map((s: any) => s.group.name),
    };
  });
  expect(out.found).toBe(true);
  expect(out.overlays).toBe(2);
  expect(out.roads).toBe(6);
  expect(out.planRoads).toBe(6);
  expect(out.endpoints).toBeGreaterThanOrEqual(6);
  expect(out.baseLeg).toBe(true);
  expect(out.roadSpeed).toBeGreaterThan(1);
  expect(out.names.every((name) => name.startsWith('mission-roads'))).toBe(true);
  expect(out.meshes).toBeGreaterThan(0);
});

test('m4 runs the acts, the caravan supply and the southern enclave without a battle', async ({ page }) => {
  await start(page);
  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const m = g.mission;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const dt = 1 / 60;
    let t = 0;
    const step = (seconds: number): void => {
      for (let i = 0; i < Math.ceil(seconds / dt) && !m.ended; i++) {
        document.querySelector<HTMLElement>('.ed-mission-card')?.click();
        g.update(dt, t);
        t += dt;
      }
    };
    const state = (id: string): string => m.getObjectiveState(id) as string;
    const complete = (id: string): void => {
      m.objState.set(id, 'completed');
      step(1);
    };
    const center = g.playerCenter(0);
    // Act I: the productive settlement's buildings stand.
    g.spawnScriptedBuilding('farm', 0, center.x + 8, center.z + 8);
    g.spawnScriptedBuilding('farm', 0, center.x - 8, center.z + 8);
    g.spawnScriptedBuilding('farm', 0, center.x + 8, center.z - 8);
    g.spawnScriptedBuilding('mill', 0, center.x, center.z + 12);
    g.spawnScriptedBuilding('institute', 0, center.x - 12, center.z + 4);
    for (const id of ['a1_andenes', 'a1_canal', 'a1_deposito', 'a1_talleres', 'a1_vasijas', 'a1_excedente']) {
      complete(id);
    }
    const actTwo = state('a2_acopio');
    for (const id of ['a2_acopio', 'a2_desmonte', 'a2_piedra', 'a2_obra', 'a2_sector', 'a2_viviendas', 'a2_ofrenda']) {
      complete(id);
    }
    const phaseAfterCapital = g.sitePhase;
    const actThree = state('a3_red');

    // Act III: the two provincial centres, then a real caravan arrival at the southern node.
    const network = m.def.objectives.find((o: any) => o.id === 'a3_red');
    const nodes = network.nodes.map((n: any) => g.resolveMissionPoint(n) as { x: number; z: number });
    for (const node of nodes) g.spawnScriptedBuilding('market', 0, node.x, node.z);
    complete('a3_red');
    complete('a3_deposito_a');
    complete('a3_deposito_b');
    g.players[0].resources.food = 1200;
    g.players[0].resources.wood = 600;
    const supply = m.def.objectives.find((o: any) => o.id === 'a3_abasto_a');
    const supplyAt = g.resolveMissionPoint(supply.pos) as { x: number; z: number };
    m.objState.set('a3_abasto_a', 'activo');
    const foodBefore = g.players[0].resources.food;
    m.caravanArrived(supplyAt.x, supplyAt.z, { x: nodes[1].x, z: nodes[1].z });
    const foodAfter = g.players[0].resources.food;
    const delivered = m.delivered.get('a3_abasto_a') ?? 0;
    for (const id of ['a3_abasto_a', 'a3_abasto_b', 'a3_quipus']) complete(id);

    // The network is kept: three people at the junction for 45 s, fed from the depot.
    m.objState.set('a3_mantener', 'activo');
    const junction = g.resolveMissionPoint(m.def.objectives.find((o: any) => o.id === 'a3_mantener').pos) as {
      x: number;
      z: number;
    };
    const crew = [...g.units.values()].filter((u: any) => u.owner === 0 && !u.dead).slice(0, 3) as any[];
    for (let i = 0; i < 70 * 60 && !m.ended; i++) {
      for (const unit of crew) unit.pos.set(junction.x, g.terrain.getHeight(junction.x, junction.z), junction.z);
      g.players[0].resources.food = Math.max(g.players[0].resources.food, 800);
      g.update(dt, t);
      t += dt;
    }
    const kept = state('a3_mantener');
    const phaseAfterNetwork = g.sitePhase;

    // Act IV: the enclave, a real caravan supply, and the closing hold through the drought.
    complete('a4_camino');
    const baul = g.resolveMissionPoint(m.def.objectives.find((o: any) => o.id === 'a4_centro').pos) as {
      x: number;
      z: number;
    };
    g.spawnScriptedBuilding('market', 0, baul.x, baul.z);
    complete('a4_centro');
    // The caravan hold itself is played by campaign-playtest; here the chain is what matters.
    complete('a4_abastecer');
    complete('a4_convivencia');
    for (let i = 0; i < 55 * 60 && !m.ended; i++) {
      for (const unit of crew) unit.pos.set(baul.x, g.terrain.getHeight(baul.x, baul.z), baul.z);
      g.players[0].resources.food = Math.max(g.players[0].resources.food, 800);
      g.update(dt, t);
      t += dt;
    }
    return {
      actTwo,
      actThree,
      phaseAfterCapital,
      phaseAfterNetwork,
      finalPhase: g.sitePhase,
      foodBefore,
      foodAfter,
      delivered,
      kept,
      supply: state('a3_abasto_a'),
      drought: g.environment.drought ?? 0,
      won: m.won as boolean | null,
      mapSize: g.settings.mapSize,
      objectives: Object.fromEntries(m.def.objectives.map((o: any) => [o.id, m.getObjectiveState(o.id)])),
    };
  });

  expect(out.mapSize, 'the model mission runs on 320 m').toBe(320);
  expect(out.actTwo, JSON.stringify(out)).not.toBe('pendiente');
  expect(out.actThree, JSON.stringify(out)).not.toBe('pendiente');
  expect(out.phaseAfterCapital).toBe('in_use');
  expect(out.phaseAfterNetwork).toBe('frontier');
  expect(out.finalPhase).toBe('late');
  // A caravan arrival unloads from the stores and counts for the supply goal.
  expect(out.foodBefore - out.foodAfter).toBe(40);
  expect(out.delivered).toBe(1);
  expect(out.kept).toBe('completed');
  expect(out.supply).toBe('completed');
  // The drought ramped to its peak; it is not the only ending cause, but it is present.
  expect(out.drought).toBeGreaterThan(0.5);
  expect(out.won, JSON.stringify(out)).toBe(true);
});

test('m4 end-of-match stats show the Middle Horizon, not the internal Tahuantinsuyo level', async ({ page }) => {
  await start(page);
  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    let t = 0;
    for (let i = 0; i < 60 * 6; i++) {
      g.update(1 / 60, t);
      t += 1 / 60;
    }
    g.endGame(0);
  });
  const stats = page.locator('#ed-stats-panel');
  await expect(stats).toContainText('Horizonte Medio');
  await expect(stats).not.toContainText('Tahuantinsuyo');
});
