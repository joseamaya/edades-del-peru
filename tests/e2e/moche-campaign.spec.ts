import { test, expect, Page } from '@playwright/test';

async function start(page: Page): Promise<void> {
  await page.goto('/?mission=m3_moche_recuay&seed=777&fog=0&low=1&noloop=1&intro=0');
  await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });
  await page.getByRole('button', { name: /COMENZAR MISIÓN/i }).click();
  await page.waitForTimeout(800);
}

test('m3 loads the authored Huacas de Moche site on the 320 m map', { tag: '@smoke' }, async ({ page }) => {
  await start(page);
  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    const names: string[] = [];
    g.landmark?.traverse((o: any) => {
      if (o.isMesh && o.visible) names.push(o.name);
    });
    const proxy = (name: string) => {
      const p = g.landmark?.getObjectByName(name);
      return p ? { x: p.position.x, z: p.position.z } : null;
    };
    return {
      model: g.landmark?.getObjectByName('moche_site')?.name ?? null,
      procedural: g.landmark?.getObjectByName('moche_huaca')?.name ?? null,
      heritage: g.landmark?.getObjectByName('moche_huaca_luna')?.userData?.heritageId ?? null,
      anchor: g.siteAnchor,
      mapSize: g.mission.def.map.size,
      proxies: {
        sol: proxy('moche_huaca_sol'),
        luna: proxy('moche_huaca_luna'),
        nuevo: proxy('moche_templo_nuevo'),
        plaza: proxy('moche_plaza'),
      },
      lunaWalkable: g.pathfinder.isWalkable(230, 112.5),
      facadeFootWalkable: g.pathfinder.isWalkable(210, 115),
      phase: g.sitePhase,
      anchorWalkable: g.pathfinder.isWalkable(g.siteAnchor.x, g.siteAnchor.z),
      names,
    };
  });
  expect(out.model).toBe('moche_site');
  expect(out.procedural).toBeNull();
  expect(out.heritage).toBe('moche_huaca_luna');
  expect(out.mapSize).toBe(320);
  expect(out.anchor.x).toBeCloseTo(205, 3);
  expect(out.anchor.z).toBeCloseTo(135, 3);
  expect(out.proxies.sol?.x).toBeCloseTo(170, 3);
  expect(out.proxies.sol?.z).toBeCloseTo(107.5, 3);
  // The Templo Viejo stands west of the Templo Nuevo, on Cerro Blanco's slope.
  expect(out.proxies.luna?.x).toBeCloseTo(230, 3);
  expect(out.proxies.luna?.z).toBeCloseTo(112.5, 3);
  expect(out.proxies.nuevo?.x).toBeCloseTo(255, 3);
  expect(out.proxies.nuevo?.z).toBeCloseTo(112.5, 3);
  expect(out.proxies.plaza?.x).toBeCloseTo(205, 3);
  expect(out.proxies.plaza?.z).toBeCloseTo(115, 3);
  expect(out.lunaWalkable).toBe(false);
  expect(out.facadeFootWalkable).toBe(true);
  expect(out.phase).toBe('old_temple');
  expect(out.anchorWalkable).toBe(true);
  expect(out.names.some((name) => /Moche_LOD1_(Apron|Terrain)/.test(name))).toBe(false);
});

test('m3 rings every open goal, one per place, and the panel picks the bright one', async ({ page }) => {
  await start(page);
  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const m = g.mission;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    // Open three goals at once, as Act III does. The HUD refreshes every 0.15 s, so run a few ticks.
    for (const id of ['a3_ruta', 'a3_sol_cuerpo', 'a3_sol_cumbre']) m.objState.set(id, 'activo');
    for (let i = 0; i < 12; i++) g.update(1 / 60, i / 60);
    // Bands are the base rings (renderOrder 2); a work turn adds a brighter progress arc on top.
    const bands = () =>
      g.scene.getObjectByName('mission-rings').children.filter((o: any) => o.renderOrder === 2).length;
    const bright = () => m.ringGoals().filter((goal: any) => !goal.faint).length;
    const before = { rings: bands(), bright: bright(), focused: m.focusedObjectiveId() };
    // Every main goal under way is in sight, outside any fold.
    const inSight = [...document.querySelectorAll<HTMLElement>('.obj-current > .obj[data-obj]')].map(
      (row) => row.dataset.obj,
    );
    // Click the summit's row like a player: its ring, its details and the camera go to it.
    document.querySelector<HTMLElement>('.obj[data-obj="a3_sol_cumbre"]')?.click();
    for (let i = 12; i < 24; i++) g.update(1 / 60, i / 60);
    const goal = m.focusedGoal();
    const target = g.camera.getTarget();
    return {
      before,
      inSight,
      order: [...document.querySelectorAll<HTMLElement>('.obj-current > .obj[data-obj]')].map((row) => row.dataset.obj),
      opened: document.querySelector<HTMLElement>('.obj.focused')?.dataset.obj,
      cameraOff: Math.hypot(target.x - goal.x, target.z - goal.z),
      after: { rings: bands(), bright: bright(), focused: m.focusedObjectiveId() },
    };
  });
  // The canal gate, the road's two plazas and one circle for the two Sol turns, which share their ground.
  expect(out.before).toMatchObject({ rings: 4, bright: 1, focused: 'obj_canal' });
  expect(out.after).toMatchObject({ rings: 4, bright: 1 });
  expect(out.after.focused).toBe('a3_sol_cumbre');
  expect(out.inSight).toEqual(expect.arrayContaining(['a3_ruta', 'a3_sol_cuerpo', 'a3_sol_cumbre']));
  expect(out.order, 'a click never shuffles the list').toEqual(out.inSight);
  expect(out.opened).toBe('a3_sol_cumbre');
  expect(out.cameraOff).toBeLessThan(1);
});

test('m3 shows its living city: the panel, a workshop stopped by its card and the caravan on its own', async ({
  page,
}) => {
  await start(page);
  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const m = g.mission;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    for (const id of ['obj_canal', 'a1_deposito', 'a2_luna_nuevo', 'a3_familias', 'a3_bienes', 'a3_paso_pelear'])
      m.objState.set(id, 'completed');
    m.objState.set('a3_ruta', 'activo');
    g.canalOpen = true;
    // The road is at peace: this checks the trade, the playtest bot checks the raids.
    g.declareTruce(1);
    g.players[0].resources = { food: 900, wood: 500, silver: 0, stone: 500 };
    const [feria, post] = m.def.objectives
      .find((o: any) => o.id === 'a3_ruta')
      .nodes.map((n: any) => g.resolveMissionPoint(n));
    for (const p of [feria, post]) g.spawnScriptedBuilding('market', 0, p.x, p.z);
    const shop = g.spawnScriptedBuilding('smelter', 0, 188, 162);
    const w = window as unknown as { __run: (seconds: number) => void; __shop: number };
    let t = 0;
    w.__shop = shop.id;
    w.__run = (seconds) => {
      for (let i = 0; i < seconds * 60; i++) {
        document.querySelector<HTMLElement>('.ed-mission-card')?.click();
        g.update(1 / 60, t);
        t += 1 / 60;
      }
      g.hud.update(0.2, t);
    };
    w.__run(40);
  });
  const panel = page.locator('#ed-city');
  await expect(panel).toBeVisible();
  await expect(panel).toContainText('familias');
  await expect(panel).toContainText('Agua ✓');
  // Everything the panel says fits in it.
  expect(
    await panel.evaluate((el) =>
      [...el.querySelectorAll('span')].every(
        (s) => s.getBoundingClientRect().right <= el.getBoundingClientRect().right,
      ),
    ),
  ).toBe(true);

  // The workshop has been working since it stood; its card stops it.
  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.selectBuilding((window as unknown as { __shop: number }).__shop);
    g.hud.update(0.2, 0);
  });
  const card = page.locator('[data-city-good="ceramica"]');
  await expect(card).toContainText('Vasijas');
  await card.click();
  await page.evaluate(() => (window as unknown as { game: any }).game.hud.update(0.2, 0));
  await expect(card).toContainText('Detenido');
  await card.click();

  // The guide's caravan leaves by itself and comes back with the highland's goods.
  const trade = await page.evaluate(() => {
    const w = window as unknown as { game: any; __run: (seconds: number) => void };
    const { mission, players } = w.game;
    const caravans = () => [...w.game.units.values()].filter((u: any) => u.owner === 0 && u.kind === 'caravan').length;
    let barters = 0;
    const barter = mission.city.caravanArrived.bind(mission.city);
    mission.city.caravanArrived = (x: number, z: number) => {
      const before = players[0].resources.wood;
      barter(x, z);
      if (players[0].resources.wood > before) barters++;
    };
    for (let i = 0; i < 60 && barters < 2; i++) w.__run(5);
    return { road: mission.getObjectiveState('a3_ruta'), caravans: caravans(), barters };
  });
  expect(trade).toEqual({ road: 'completed', caravans: 1, barters: 2 });
});

test('m3 dwellings improve by their place, and the city goes on after the victory', async ({ page }) => {
  await start(page);
  const homes = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const m = g.mission;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    for (const id of ['obj_canal', 'a1_deposito']) m.objState.set(id, 'completed');
    g.canalOpen = true;
    g.declareTruce(1);
    g.players[0].resources = { food: 9000, wood: 900, silver: 0, stone: 500 };
    const near = g.spawnScriptedBuilding('house', 0, 143, 160);
    const far = g.spawnScriptedBuilding('house', 0, 164, 160);
    for (let i = 0; i < 45 * 4; i++) m.city.update(0.25);
    // The compound goes up before the eyes: let its works end.
    for (let i = 0; i < 200; i++) g.homeWorks?.update(0.1);
    const look = (b: any) => {
      const names: string[] = [];
      b.view.group.traverse((o: any) => names.push(o.name));
      return names.find((n) => n.startsWith('moche_'));
    };
    g.selectBuilding(near.id);
    g.hud.update(0.2, 0);
    return { near: look(near), far: look(far) };
  });
  expect(homes).toEqual({ near: 'moche_house', far: 'moche_quincha' });
  await expect(page.locator('#ed-bottom')).toContainText('Conjunto de adobe');

  // Placing a dwelling says what the spot has around it, and the label goes with the placement.
  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.selectUnits([[...g.units.values()].find((u: any) => u.owner === 0 && u.kind === 'worker').id]);
    g.startPlacement('house');
    g.updatePlacementGhost(143, 170);
  });
  await expect(page.locator('.ed-place-hint')).toContainText('Agua cerca');
  await expect(page.locator('.ed-place-hint')).toContainText('Más adelante querrán un taller cerca');
  await page.evaluate(() => (window as unknown as { game: any }).game.cancelPlacement());
  await expect(page.locator('.ed-place-hint')).toHaveCount(0);

  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.mission.win();
  });
  await page.locator('[data-stay]').click();
  await expect(page.locator('.ed-epilogue')).toHaveCount(0);
  const after = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    const before = g.players[0].resources.food;
    for (let i = 0; i < 120; i++) g.update(1 / 60, i / 60);
    return { ended: g.gameEnded, eats: g.players[0].resources.food < before, saves: g.saveMatch() };
  });
  expect(after).toEqual({ ended: false, eats: true, saves: true });
});

test('m3 canal, Luna and frieze field-card buttons work', { tag: '@smoke' }, async ({ page }) => {
  await start(page);
  const bottom = page.locator('#ed-bottom');
  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    g.selectedHeritage = 'moche_canal';
    g.hud.update(0.2, 0);
  });
  await expect(bottom).toContainText('Abrir compuerta');
  await page.getByRole('button', { name: /Abrir compuerta/ }).click();
  await page.evaluate(() => (window as unknown as { game: any }).game.update(1 / 60, 0));
  expect(await page.evaluate(() => (window as unknown as { game: any }).game.isCanalOpen())).toBe(true);
  await page.evaluate(() => (window as unknown as { game: any }).game.update(1 / 60, 0));
  expect(
    await page.evaluate(() => (window as unknown as { game: any }).game.mission.getObjectiveState('obj_canal')),
  ).toBe('completed');

  // The Luna's card offers «Iniciar construcción» only once the adobe stockpile is in store.
  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.players[0].resources = { food: 1000, wood: 1000, silver: 300, stone: 1000 };
    for (const id of ['a1_deposito', 'a2_acopio', 'a2_lluvia']) g.mission.objState.set(id, 'completed');
    g.selectedHeritage = 'moche_huaca_luna';
    g.hud.update(0.2, 0);
  });
  await expect(bottom).toContainText('Iniciar construcción');
  await page.getByRole('button', { name: /Iniciar construcción/ }).click();
  expect(
    await page.evaluate(() => (window as unknown as { game: any }).game.mission.getObjectiveState('a2_luna_nuevo')),
  ).toBe('activo');

  // The friezes' card offers the renovation once the road is won: the call sits on the Luna.
  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.mission.objState.set('a4_batalla', 'completed');
    g.selectedHeritage = 'moche_huaca_luna';
    g.hud.update(0.2, 0);
  });
  await expect(bottom).toContainText('Renovar los frisos');
  await page.getByRole('button', { name: /Renovar los frisos/ }).click();
  expect(
    await page.evaluate(() => (window as unknown as { game: any }).game.mission.getObjectiveState('a4_renovacion')),
  ).toBe('activo');
});

test('m3 tutorial follows the new act chain', async ({ page }) => {
  await start(page);
  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const dt = 1 / 60;
    let t = 0;
    const step = (seconds: number): void => {
      for (let i = 0; i < Math.ceil(seconds / dt); i++) {
        document.querySelector<HTMLElement>('.ed-mission-card')?.click();
        g.update(dt, t);
        t += dt;
      }
    };
    step(2);
    const first = g.tutorial?.toSave().stepId ?? null;
    step(3);
    const waiting = g.tutorial?.toSave().stepId ?? null;
    g.toggleCanal();
    step(0.3);
    const canal = g.tutorial?.toSave().stepId ?? null;
    return { first, waiting, canal };
  });
  // The first tip is the canal itself; it waits for the gate, then the tip about sharing the water follows.
  expect(out.first).toBe('canal');
  expect(out.waiting).toBe('canal');
  expect(out.canal).toBe('reparto');
});

test('m3 build cards and placement wait for their materials', async ({ page }) => {
  await start(page);
  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const worker = [...g.units.values()].find((u: any) => u.owner === 0 && !u.dead && u.kind === 'worker') as any;
    g.selectUnits([worker.id]);
    const houseCard = (): HTMLElement | null =>
      [...document.querySelectorAll<HTMLElement>('.ed-card')].find((el) => el.textContent?.includes('Vivienda')) ??
      null;
    const probe = () => {
      g.hud.update(0.2, 0);
      const card = houseCard();
      g.startPlacement('house');
      const placing = g.input.placingBuilding !== null;
      g.cancelPlacement();
      return {
        disabled: card?.classList.contains('disabled') ?? false,
        title: card?.title ?? '',
        marked: card?.querySelector('.cost .miss')?.textContent ?? '',
        placing,
      };
    };
    g.players[0].resources = { food: 0, wood: 0, silver: 0, stone: 0 };
    const poor = probe();
    g.players[0].resources = { food: 5000, wood: 5000, silver: 5000, stone: 5000 };
    const rich = probe();
    return { poor, rich };
  });
  // Without stock the card is off (and marks the missing cost) and placement does not start.
  expect(out.poor.disabled).toBe(true);
  expect(out.poor.title).toContain('Falta');
  expect(out.poor.marked).not.toBe('');
  expect(out.poor.placing).toBe(false);
  expect(out.rich.disabled).toBe(false);
  expect(out.rich.placing).toBe(true);
});

test('m3 hunger warns in the panel, empties the city and says why it was lost', async ({ page }) => {
  await page.goto('/?mission=m3_moche_recuay&seed=400&fog=0&low=1&noloop=1&intro=0');
  await page.getByRole('button', { name: /COMENZAR MISIÓN/i }).click({ timeout: 30_000 });
  await page.waitForFunction(() => !!(window as unknown as { game?: any }).game?.mission?.city, null, {
    timeout: 30_000,
  });
  const starve = (seconds: number) =>
    page.evaluate((secs) => {
      const g = (window as unknown as { game: any }).game;
      g.loop.stop();
      if (g.getPaused()) g.togglePause();
      g.mission.city.active = true;
      for (let i = 0; i < secs * 30 && !g.mission.ended; i++) {
        g.players[0].resources.food = 0;
        document.querySelector<HTMLElement>('.ed-mission-card')?.click();
        g.update(1 / 30, i / 30);
      }
    }, seconds);
  await starve(20);
  await expect(page.locator('#ed-city .advice')).toContainText('Sin comida, las familias se irán');
  await starve(60);
  await expect(page.locator('#ed-city .homes')).toContainText('🚪');
  await starve(140);
  await expect(page.locator('.ed-overlay')).toContainText('Las casas han quedado vacías');
});

test('m3 disasters show on the ground: flood, silt, crop, sand, dry fields and families leaving', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && /shader|WebGL/i.test(m.text()) && errors.push(m.text()));
  await start(page);
  const out = await page.evaluate(async () => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    const set = (levels: Record<string, number>) => {
      for (const [event, level] of Object.entries(levels)) g.environment[event] = g.environmentTargets[event] = level;
    };
    const shown = () => {
      const names = new Set<string>();
      g.scene.traverse((o: any) => o.name?.startsWith('hazard_') && o.visible && names.add(o.name));
      return [...names].sort();
    };
    const pass = (seconds: number) => {
      for (let i = 0; i < seconds; i++) g.updateHazards(1, i);
      g.renderer.render(g.scene, g.camera.camera);
      return shown();
    };
    const farm = g.spawnScriptedBuilding('farm', 0, 107, 179);
    g.camera.moveTo(107, 176, true);
    const calm = pass(1);
    g.canalOpen = g.canalBranches[0].open = true;
    set({ el_nino: 1 });
    pass(90);
    const open = g.hazardLayer.floodOn(1);
    const flood = shown();
    g.canalOpen = false;
    pass(30);
    const shut = g.hazardLayer.floodOn(1);
    set({ clearing: 1, silt: 1, flood_crop: 1 });
    const crop = pass(30);
    set({ flood_harvest: 1, dunes: 0.5 });
    const sand = pass(1);
    set({ dunes_cleared: 1 });
    pass(120);
    const parched = farm ? g.fieldWither.parchedAt(farm.id) : -1;
    g.familyLeaves({ x: 150, z: 165 }, g.mission.def.city.hardship.leavers.to, [
      'moche_villager_m',
      'moche_villager_f',
    ]);
    for (let i = 0; i < 100 && !g.leavers?.count; i++) await new Promise((r) => setTimeout(r, 100));
    return { calm, open, flood, shut, crop, sand, parched, leaving: g.leavers?.count };
  });
  expect(out.calm).toEqual([]);
  expect(out.open).toBe(1);
  expect(out.flood).toEqual(['hazard_water']);
  expect(out.shut, 'a shut gate drains the fields').toBe(0);
  expect(out.crop).toEqual(['hazard_crop', 'hazard_silt']);
  expect(out.sand).toEqual(['hazard_dunes', 'hazard_silt']);
  expect(out.parched).toBe(1);
  expect(out.leaving).toBe(2);
  expect(errors).toEqual([]);
});
