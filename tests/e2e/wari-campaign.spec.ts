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

test('m4 runs the acts, the bonds of its centres and the southern enclave without a battle', async ({ page }) => {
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
    for (const id of [
      'a1_andenes',
      'a1_canal',
      'a1_deposito',
      'a1_viviendas',
      'a1_talleres',
      'a1_vasijas',
      'a1_excedente',
    ]) {
      complete(id);
    }
    const actTwo = state('a2_acopio');
    for (const id of [
      'a2_acopio',
      'a2_desmonte',
      'a2_piedra',
      'a2_obra',
      'a2_sector',
      'a2_viviendas',
      'a2_tejedores',
      'a2_cerveceria',
      'a2_chicha',
      'a2_ofrenda',
    ]) {
      complete(id);
    }
    const phaseAfterCapital = g.sitePhase;
    const actThree = state('a3_red');

    // Act III: the two provincial centres, then a real caravan arrival at the southern node.
    const network = m.def.objectives.find((o: any) => o.id === 'a3_red');
    const nodes = network.nodes.map((n: any) => g.resolveMissionPoint(n) as { x: number; z: number });
    for (const node of nodes) g.spawnScriptedBuilding('market', 0, node.x, node.z);
    complete('a3_red');
    // A capital in good order: its own centre, pots in the houses and both bonds high.
    const seat = g.resolveMissionPoint(m.def.city.provinces.seat) as { x: number; z: number };
    g.spawnScriptedBuilding('market', 0, seat.x, seat.z);
    complete('a3_sede');
    g.players[0].resources.food = 1200;
    g.players[0].resources.wood = 600;
    const goods = [
      ['tunicas', 8],
      ['vasijas', 10],
      ['chicha', 8],
    ];
    const setCity = (bonds: [string, number][]) =>
      m.city.applySave({
        ...m.city.toSave(),
        active: true,
        wellbeing: 80,
        goods,
        provinces: { bonds, cargo: [] },
      });
    // A real caravan leaves the capital on its own, loaded, and its arrival brings the centre closer.
    setCity([
      ['sur', 40],
      ['norte', 90],
    ]);
    g.spawnScriptedUnit('caravan', 0, seat.x + 5, seat.z + 5);
    const silverBefore = g.players[0].resources.silver;
    for (let i = 0; i < 120 && m.city.provinces.bondOf('sur') < 50; i++) step(1);
    const bond = m.city.provinces.bondOf('sur') as number;
    const silverGained = g.players[0].resources.silver - silverBefore;
    const tunics = m.city.stockOf('tunicas') as number;
    complete('a3_vinculos');
    // The store is shared at once: this run crosses act IV in seconds, and an open choice would lapse in its hold.
    complete('a3_repartir');

    // The network is kept through the drought: a minute with both bonds and the city's mood high enough.
    const hold = (id: string, bonds: [string, number][]) => {
      setCity(bonds);
      for (let i = 0; i < 150 && state(id) !== 'completed'; i++) {
        g.players[0].resources.food = Math.max(g.players[0].resources.food, 800);
        step(1);
      }
      return state(id);
    };
    const kept = hold('a3_mantener', [
      ['sur', 95],
      ['norte', 95],
    ]);
    const phaseAfterNetwork = g.sitePhase;

    // Act IV: the enclave, a real caravan supply, and the closing hold through the drought.
    complete('a4_camino');
    const baul = g.resolveMissionPoint(m.def.objectives.find((o: any) => o.id === 'a4_centro').pos) as {
      x: number;
      z: number;
    };
    g.spawnScriptedBuilding('market', 0, baul.x, baul.z);
    complete('a4_centro');
    complete('a4_abastecer');
    complete('a4_cerveceria');
    complete('a4_convivencia');
    // The leaders' toast: the capital's chicha brings every centre closer.
    setCity([
      ['sur', 60],
      ['norte', 60],
      ['baul', 60],
    ]);
    m.recordGoodsDelivery('a4_brindis');
    step(1);
    const toast = [state('a4_brindis'), Math.round(m.city.provinces.bondOf('sur'))];
    const sustained = hold('a4_sequia', [
      ['sur', 95],
      ['norte', 95],
      ['baul', 95],
    ]);
    step(2);
    const feast = m.recordGoodsDelivery('a4_banquete') as number;
    step(2);
    return {
      actTwo,
      actThree,
      phaseAfterCapital,
      phaseAfterNetwork,
      finalPhase: g.sitePhase,
      bond,
      silverGained,
      tunics,
      kept,
      sustained,
      toast,
      feast,
      drought: g.environment.drought ?? 0,
      won: m.won as boolean | null,
      mapSize: g.settings.mapSize,
      objectives: Object.fromEntries(m.def.objectives.map((o: any) => [o.id, m.getObjectiveState(o.id)])),
    };
  });

  expect(out.mapSize, 'the model mission runs on 320 m').toBe(320);
  expect(out.actTwo, JSON.stringify(out)).not.toBe('pendiente');
  expect(out.actThree, JSON.stringify(out)).not.toBe('pendiente');
  expect(out.toast[0], JSON.stringify(out)).toBe('completed');
  expect(out.toast[1]).toBeGreaterThan(68);
  expect(out.phaseAfterCapital).toBe('in_use');
  expect(out.phaseAfterNetwork).toBe('frontier');
  expect(out.finalPhase).toBe('late');
  // One load closer (16), the southern centre's goods home, and two tunics or fewer on the road.
  expect(out.bond, JSON.stringify(out)).toBeGreaterThan(50);
  expect(out.silverGained).toBeGreaterThanOrEqual(15);
  expect(out.tunics).toBeLessThan(8);
  expect(out.kept).toBe('completed');
  expect(out.sustained).toBe('completed');
  expect(out.feast).toBeGreaterThan(0);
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

test('m4 opens close to its people once the title card is closed', async ({ page }) => {
  await page.goto('/?mission=m4_wari&low=1&noloop=1&cardhold=1');
  await page.getByRole('button', { name: /COMENZAR MISIÓN/i }).click({ timeout: 60_000 });
  await page.waitForFunction(() => !!(window as unknown as { game?: any }).game?.mission);
  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    g.hud.showMissionTitle(g.missionDef);
    g.introEnabled = true;
    g.playIntro();
    let time = 0;
    const after = (seconds: number): number => {
      for (let i = 0; i < seconds * 30; i++) g.camera.update(1 / 30, (time += 1 / 30));
      return g.camera.getZoom();
    };
    const held = after(8);
    document.querySelector<HTMLElement>('.ed-mission-card')!.click();
    return { held, landed: after(8) };
  });
  expect(out.held, 'the flight waits for the card').toBeGreaterThan(62);
  expect(out.landed).toBeCloseTo(60, 0);
});
