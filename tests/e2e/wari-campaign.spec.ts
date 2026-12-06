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
  expect(out.anchor.x).toBeCloseTo(141, 3);
  expect(out.anchor.z).toBeCloseTo(115, 3);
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
    return {
      found: overlays.length > 0,
      overlays: overlays.length,
      meshes,
      roads: g.missionLayout?.roads?.length ?? 0,
      planRoads: planRoads.length,
      endpoints: endpoints.size,
      baseLeg,
      names: overlays.map((s: any) => s.group.name),
    };
  });
  expect(out.found).toBe(true);
  expect(out.overlays).toBe(2);
  expect(out.roads).toBe(4);
  expect(out.planRoads).toBe(4);
  expect(out.endpoints).toBeGreaterThanOrEqual(4);
  expect(out.baseLeg).toBe(true);
  expect(out.names.some((name) => name.startsWith('mission-roads-2'))).toBe(true);
  expect(out.meshes).toBeGreaterThan(0);
});

test('m4 network and frontier complete the mission without a battle', async ({ page }) => {
  await start(page);
  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const m = g.mission;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const redBefore = m.getObjectiveState('obj_red') as string;
    const center = g.playerCenter(0);
    g.spawnScriptedBuilding('farm', 0, center.x + 8, center.z + 8);
    g.spawnScriptedBuilding('farm', 0, center.x - 8, center.z + 8);
    g.spawnScriptedBuilding('mill', 0, center.x, center.z + 12);
    // Act II (Moraduchayuq's works) is played in campaign-playtest; mark it done here.
    for (const id of ['a2_desmonte', 'a2_piedra', 'a2_obra']) m.objState.set(id, 'completed');
    // Enough stores for the enclave's upkeep and the closing act's 1000 food.
    g.players[0].resources.food = 1600;
    const site = g.siteCenter as { x: number; z: number };
    const network = m.def.objectives.find((o: any) => o.id === 'obj_red');
    const nodes = network.nodes.map((n: any) => ({ x: site.x + n.dx, z: site.z + n.dz }));
    for (const node of nodes) g.spawnScriptedBuilding('market', 0, node.x, node.z);
    const dt = 1 / 60;
    let t = 0;
    const step = (seconds: number): void => {
      for (let i = 0; i < Math.ceil(seconds / dt) && !m.ended; i++) {
        document.querySelector<HTMLElement>('.ed-mission-card')?.click();
        // The enclave is held by two people, fed from the stores.
        const crew = [...g.units.values()].filter((u: any) => u.owner === 0 && !u.dead).slice(0, 2) as any[];
        for (const unit of crew) unit.pos.set(nodes[0].x, g.terrain.getHeight(nodes[0].x, nodes[0].z), nodes[0].z);
        g.update(dt, t);
        t += dt;
      }
    };
    step(2);
    const redAfter = m.getObjectiveState('obj_red') as string;
    const networkState = m.getObjectiveState('obj_red') as string;
    const frontier = m.getObjectiveState('obj_frontera') as string;
    step(500);
    return {
      redBefore,
      redAfter,
      network: networkState,
      frontierActive: frontier,
      frontierDone: m.getObjectiveState('obj_frontera') as string,
      andenes: m.getObjectiveState('obj_andenes') as string,
      supplies: m.getObjectiveState('obj_suministros') as string,
      won: m.won as boolean | null,
    };
  });
  expect(out.redBefore, 'the network waits for Acts I and II').toBe('pendiente');
  expect(out.redAfter, 'the network activates after Act II').not.toBe('pendiente');
  expect(out.network).toBe('completed');
  expect(out.frontierActive).toBe('activo');
  expect(out.frontierDone).toBe('completed');
  expect(out.andenes).toBe('completed');
  expect(out.supplies).toBe('completed');
  expect(out.won).toBe(true);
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
