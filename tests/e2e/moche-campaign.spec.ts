import { test, expect, Page } from '@playwright/test';

async function start(page: Page): Promise<void> {
  await page.goto('/?mission=m3_moche_recuay&seed=777&fog=0&low=1&noloop=1&intro=0');
  await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });
  await page.getByRole('button', { name: /COMENZAR MISIÓN/i }).click();
  await page.waitForTimeout(800);
}

async function exposeMocheWorkshopAction(page: Page): Promise<void> {
  await page.exposeFunction(
    '__mocheWorkshopAction',
    async (buildingId: number, objectiveId: string, label: string, checkControls: boolean) => {
      const point = await page.evaluate((id) => {
        const w = window as unknown as { game: any; THREE: any; innerWidth: number; innerHeight: number };
        const g = w.game;
        const building = g.buildings.get(id);
        g.camera.moveTo(building.pos.x, building.pos.z, true);
        g.camera.update(0, performance.now() / 1000);
        g.camera.camera.updateMatrixWorld(true);
        const projected = new w.THREE.Vector3(
          building.pos.x,
          building.pos.y + Math.max(0.5, building.stats.size * 0.5),
          building.pos.z,
        ).project(g.camera.camera);
        return {
          x: (projected.x * 0.5 + 0.5) * w.innerWidth,
          y: (-projected.y * 0.5 + 0.5) * w.innerHeight,
        };
      }, buildingId);
      await page.mouse.click(point.x, point.y);
      const selected = await page.evaluate((id) => {
        const g = (window as unknown as { game: any }).game;
        return g.getSelectedBuilding()?.id === id;
      }, buildingId);
      if (!selected) throw new Error(`The visible map click did not select workshop ${buildingId}`);
      await page.evaluate(() => {
        const g = (window as unknown as { game: any }).game;
        g.hud.update(0.2, 0);
      });

      const action = page.locator('.ed-card').filter({ hasText: label }).first();
      await expect(action).toBeVisible();
      const idleText = await action.innerText();
      let speed: number | null = null;
      let pausedStable: boolean | null = null;
      if (checkControls) {
        const speedButton = page.locator('#ed-speed button[data-speed="2"]');
        await speedButton.click();
        await expect(speedButton).toHaveClass(/active/);
        speed = await page.evaluate(() => (window as unknown as { game: any }).game.loop.speed);
      }

      await action.click();
      await page.evaluate(() => {
        const g = (window as unknown as { game: any }).game;
        g.hud.update(0.2, 0);
      });
      await expect(page.locator(`[data-work-id="${objectiveId}"]`)).toBeVisible();
      if (checkControls) {
        const beforePause = await page.evaluate((id) => {
          const g = (window as unknown as { game: any }).game;
          const card = document.querySelector<HTMLElement>(`[data-work-id="${id}"]`);
          return {
            food: g.players[0].resources.food,
            progress: card?.querySelector('.cost')?.textContent ?? '',
          };
        }, objectiveId);
        await page.locator('#ed-pause-btn').click();
        await expect(page.locator('#ed-paused')).toBeVisible();
        await page.evaluate(() => {
          const g = (window as unknown as { game: any }).game;
          g.update(1, 0);
        });
        const afterPause = await page.evaluate((id) => {
          const g = (window as unknown as { game: any }).game;
          const card = document.querySelector<HTMLElement>(`[data-work-id="${id}"]`);
          return {
            food: g.players[0].resources.food,
            progress: card?.querySelector('.cost')?.textContent ?? '',
          };
        }, objectiveId);
        pausedStable = beforePause.food === afterPause.food && beforePause.progress === afterPause.progress;
        await page.locator('#ed-paused .ed-primary').click();
        await expect(page.locator('#ed-paused')).toHaveCount(0);
      }
      return { selected, idleText, speed, pausedStable };
    },
  );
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

test('m3 keeps one objective ring and lets the panel switch it', async ({ page }) => {
  await start(page);
  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const m = g.mission;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    // Open three goals at once, as Act III does. The HUD refreshes every 0.15 s, so run a few ticks.
    for (const id of ['a3_viviendas', 'a3_taller_ceramica', 'a3_taller_textil']) m.objState.set(id, 'activo');
    for (let i = 0; i < 12; i++) g.update(1 / 60, i / 60);
    // Bands are the base rings (renderOrder 2); a work turn adds a brighter progress arc on top.
    const bands = () =>
      g.scene.getObjectByName('mission-rings').children.filter((o: any) => o.renderOrder === 2).length;
    const before = { rings: bands(), focused: m.focusedObjectiveId() };
    // The panel folds the others: open the fold and click the textile row like a player.
    document.querySelector<HTMLElement>('details.obj-more[data-more="main"] summary')?.click();
    document.querySelector<HTMLElement>('.obj[data-obj="a3_taller_textil"]')?.click();
    g.update(1 / 60, 1);
    return { before, after: { rings: bands(), focused: m.focusedObjectiveId() } };
  });
  // One band for the focused goal, never one per open goal.
  expect(out.before.rings).toBe(1);
  expect(out.after.rings).toBe(1);
  expect(out.after.focused).toBe('a3_taller_textil');
});

test('m3 exchange: a caravan unloads goods at the exchange post', async ({ page }) => {
  await start(page);
  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const m = g.mission;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const point = (id: string) => g.resolveMissionPoint(m.def.objectives.find((o: any) => o.id === id).pos);
    const feriaAt = point('a4_feria');
    const postAt = point('a4_puesto_sierra');
    const feria = g.spawnScriptedBuilding('market', 0, feriaAt.x, feriaAt.z);
    const post = g.spawnScriptedBuilding('market', 0, postAt.x, postAt.z);
    for (const id of ['a4_feria', 'a4_puesto_sierra', 'a4_defensa', 'a4_entregar_bienes'])
      m.objState.set(id, 'completed');
    // The caravan only leaves once the road is at peace.
    g.declareTruce(1);
    m.objState.set('a4_llevar_comida', 'activo');
    g.players[0].resources = { food: 500, wood: 500, silver: 500, stone: 500 };
    const dt = 1 / 60;
    let t = 0;
    const advance = (seconds: number, until?: () => boolean): void => {
      for (let i = 0; i < Math.ceil(seconds / dt) && !(until?.() ?? false); i++) {
        g.update(dt, t);
        t += dt;
      }
    };
    // The player's path: form the caravan at the plaza.
    g.executeCommand({ kind: 'train', buildingId: feria.id, unit: 'caravan' }, false);
    advance(60, () => [...g.units.values()].some((u: any) => u.owner === 0 && u.kind === 'caravan' && !u.dead));
    const caravan = [...g.units.values()].find((u: any) => u.owner === 0 && u.kind === 'caravan' && !u.dead) as any;
    g.executeCommand(
      {
        kind: 'order',
        unitIds: [caravan.id],
        order: { kind: 'trade', entityId: post.id, origin: { x: feria.pos.x, z: feria.pos.z } },
        clear: true,
      },
      false,
    );
    advance(180, () => m.getObjectiveState('a4_llevar_comida') === 'completed');
    return {
      state: m.getObjectiveState('a4_llevar_comida'),
      order: caravan.orderQueue[0]?.kind ?? null,
      caravan: { x: Math.round(caravan.pos.x), z: Math.round(caravan.pos.z) },
      feria: { x: Math.round(feria.pos.x), z: Math.round(feria.pos.z) },
      post: { x: Math.round(post.pos.x), z: Math.round(post.pos.z) },
      postAlive: !post.dead,
      postHp: Math.round(post.hp),
      food: g.players[0].resources.food,
    };
  });
  expect(out.state, JSON.stringify(out)).toBe('completed');
  // After the truce the camp leaves the post on its road alone.
  expect(out.postAlive, JSON.stringify(out)).toBe(true);
});

/** Play the four acts with scripted buildings and workers placed on the work rings. */
async function playFourActs(page: Page) {
  return page.evaluate(async () => {
    const g = (window as unknown as { game: any }).game;
    const m = g.mission;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const dt = 1 / 60;
    let t = 0;
    const acts: string[] = [];
    const step = (seconds: number): void => {
      for (let i = 0; i < Math.ceil(seconds / dt) && !m.ended; i++) {
        const card = document.querySelector<HTMLElement>('.ed-mission-card');
        if (card) {
          acts.push(card.textContent ?? '');
          card.click();
        }
        for (const u of g.units.values()) if (u.owner === 0 && !u.dead) u.hp = u.maxHp;
        for (const b of g.buildings.values()) if (b.owner === 0 && !b.dead) b.hp = b.maxHp;
        g.update(dt, t);
        t += dt;
      }
    };
    /** Send every idle warrior at the closest band member on the road, as the panel's count asks. */
    const attackNearest = (): void => {
      const road = at('a4_ruta');
      const alive = [...g.units.values()].filter((u: any) => !u.dead) as any[];
      const foes = alive.filter(
        (u) => u.owner === 1 && u.kind !== 'worker' && Math.hypot(u.pos.x - road.x, u.pos.z - road.z) < 30,
      );
      for (const u of alive.filter((w) => w.owner === 0 && w.kind === 'moche_warrior' && !w.orderQueue.length)) {
        const gap = (e: any) => Math.hypot(e.pos.x - u.pos.x, e.pos.z - u.pos.z);
        const foe = foes.sort((x, y) => gap(x) - gap(y))[0];
        if (foe) g.orderUnit(u, { kind: 'attack_move', target: { x: foe.pos.x, z: foe.pos.z } }, true);
      }
    };
    /** Run until the goal is met, so a long beat costs only the time it takes. */
    const until = (id: string, cap: number): void => {
      for (let i = 0; i < cap && state(id) !== 'completed' && !m.ended; i++) {
        if (i % 3 === 0) attackNearest();
        step(1);
      }
    };
    const workers = () =>
      [...g.units.values()].filter((u: any) => u.owner === 0 && !u.dead && u.kind === 'worker') as any[];
    const place = (n: number, p: { x: number; z: number }) => {
      for (const w of workers().slice(0, n)) {
        w.clearOrders();
        w.pos.set(p.x, g.terrain.getHeight(p.x, p.z), p.z);
      }
    };
    const at = (id: string) => g.resolveMissionPoint(m.def.objectives.find((o: any) => o.id === id).pos);
    const state = (id: string) => m.getObjectiveState(id);
    const build = (kind: string, x: number, z: number) => g.spawnScriptedBuilding(kind, 0, x, z);
    const marketNear = (p: { x: number; z: number }) =>
      [...g.buildings.values()]
        .filter((b: any) => b.owner === 0 && b.kind === 'market' && b.constructionComplete && !b.dead)
        .sort(
          (a: any, b: any) => Math.hypot(a.pos.x - p.x, a.pos.z - p.z) - Math.hypot(b.pos.x - p.x, b.pos.z - p.z),
        )[0];
    const work = async (
      id: string,
      building: { id: number },
      label: string,
      duration: number,
      checkControls = false,
    ) => {
      const activate = (
        window as unknown as {
          __mocheWorkshopAction: (
            buildingId: number,
            objectiveId: string,
            label: string,
            checkControls: boolean,
          ) => Promise<{
            selected: boolean;
            idleText: string;
            speed: number | null;
            pausedStable: boolean | null;
          }>;
        }
      ).__mocheWorkshopAction;
      const stateBefore = state(id);
      const foodBefore = g.players[0].resources.food;
      const ui = await activate(building.id, id, label, checkControls);
      const stateAfterStart = state(id);
      step(1);
      g.hud.update(0.2, t);
      const foodAfterOneSecond = g.players[0].resources.food;
      const progressText = document.querySelector<HTMLElement>(`[data-work-id="${id}"] .cost`)?.textContent ?? '';
      const progress = Number.parseInt(progressText, 10) || 0;
      const stateDuring = state(id);
      step(duration);
      return {
        stateBefore,
        stateAfterStart,
        stateDuring,
        state: state(id),
        progressText,
        progress,
        foodBefore,
        foodAfterOneSecond,
        foodConsumed: foodBefore - foodAfterOneSecond,
        ui,
      };
    };

    // Act I: the canal, its community branch, three irrigated plots, the Depósito and the food reserve.
    const canalAt = g.resolveMissionPoint({ ref: 'canal', dx: 0, dz: 0 });
    place(1, canalAt);
    g.toggleCanal();
    step(0.3);
    const canal = state('obj_canal');
    const explore = state('a1_explorar');
    // The branch gate waits for a crew at its intake: away from the ring it does not open.
    place(1, g.playerCenter(0));
    const branchWithoutCrew = g.toggleCanalBranch(0);
    const branchBlocked = g.branchGateState(0).blocked;
    place(1, at('a1_turno_comunidad'));
    step(0.3);
    const branchWithCrew = g.toggleCanalBranch(0);
    step(0.3);
    const acequia = state('a1_turno_comunidad');
    const communityFields = at('a1_campos_comunidad');
    for (const dx of [-8, 0, 8]) build('farm', communityFields.x + dx, communityFields.z + 8);
    step(0.3);
    build('mill', canalAt.x, canalAt.z - 6);
    g.players[0].resources = { food: 4000, wood: 4000, silver: 1000, stone: 4000 };
    step(1);
    const phases = [g.sitePhase as string];

    // Act II: clay, mud, the works' stock, the two Luna turns and the Sol's first body.
    // The band that holds the caravan falls to the escort; the playtest bot checks that fight's balance.
    const rescueAt = at('a2_rescate');
    for (const u of g.units.values())
      if (u.owner === 0 && u.kind === 'moche_warrior') g.orderUnit(u, { kind: 'attack_move', target: rescueAt }, true);
    until('a2_rescate', 180);
    const rescue = state('a2_rescate');
    place(2, at('a2_barro'));
    until('a2_barro', 20);
    const barro = state('a2_barro');
    step(1);
    // The El Niño rain: a crew covers the yard and one worker shuts the gate.
    const rain = g.environment.el_nino ?? 0;
    place(5, at('a2_tendal'));
    step(12);
    const yard = state('a2_tendal');
    place(1, canalAt);
    step(0.3);
    g.toggleCanal();
    step(0.3);
    const gate = state('a2_compuerta');
    until('a2_lluvia', 110);
    step(0.3);
    const firstLuna = m.callableAt('moche_huaca_luna')[0];
    m.activateObjective(firstLuna.def.id);
    place(4, at('a2_luna_relleno'));
    step(21);
    phases.push(g.sitePhase);
    g.toggleCanal();
    step(0.3);
    const preWork = g.resolveMissionPoint({ ref: 'site', dx: 0, dz: 0 });
    g.spawnScriptedUnit('worker', 0, preWork.x, preWork.z);
    place(5, at('a2_luna_nuevo'));
    step(21);
    phases.push(g.sitePhase);
    const solBody = m.callableAt('moche_huaca_sol').find((c: any) => c.def.id === 'a3_sol_cuerpo');
    m.activateObjective(solBody.def.id);
    place(4, at('a3_sol_cuerpo'));
    step(21);
    phases.push(g.sitePhase);

    // Act III: houses, the potters' firing, the weavers' piece, the second acequia and the summit.
    g.players[0].resources = { food: 4000, wood: 4000, silver: 1000, stone: 4000 };
    for (let i = 0; i < 4; i++) build('house', 140 + i * 6, 175);
    const ceramic = build('smelter', 188, 162);
    step(1);
    const houses = state('a3_viviendas');
    const ceramics = state('a3_taller_ceramica');
    // The workshop turns are called from each workshop's panel, not a crew ring.
    const ceramicTurn = await work('a3_ceramica_lote', ceramic, 'Hornear hornada de cerámica', 15);
    const ceramicsLot = ceramicTurn.state;
    const textile = build('sawmill', 205, 160);
    step(1);
    const textiles = state('a3_taller_textil');
    const textileTurn = await work('a3_textil_lote', textile, 'Tejer pieza textil', 12);
    const textileLot = textileTurn.state;
    const metalWorkshop = build('arsenal', 205, 177);
    step(1);
    const metalTurn = await work('a3_metal_lote', metalWorkshop, 'Forjar pieza de metal', 18, true);
    const metalLot = metalTurn.state;
    g.players[0].techs.add('moche_metallurgy');
    step(1);
    const metallurgy = state('a3_metalurgia');
    place(1, g.playerCenter(0));
    const cityBranchWithoutCrew = g.toggleCanalBranch(1);
    place(1, at('a3_acequia_ciudad'));
    step(0.3);
    const cityBranchWithCrew = g.toggleCanalBranch(1);
    step(0.3);
    const cityAcequia = state('a3_acequia_ciudad');
    const cityFields = at('a3_campos_ciudad');
    for (const dx of [-6, 6]) build('farm', cityFields.x + dx, cityFields.z + 6);
    step(0.3);
    const cityFieldsDone = state('a3_campos_ciudad');
    const summit = m.callableAt('moche_huaca_sol').find((c: any) => c.def.id === 'a3_sol_cumbre');
    m.activateObjective(summit.def.id);
    place(5, at('a3_sol_cumbre'));
    step(21);
    phases.push(g.sitePhase);

    // Act IV: the basket, the escort, the two fights for the road, the caravan and the friezes.
    const feriaAt = at('a4_feria');
    build('market', feriaAt.x, feriaAt.z);
    step(1);
    // A worker stands at the urban core and the real gate checks the three goods, not a resource.
    place(1, at('a4_entregar_bienes'));
    step(0.3);
    const goodsReady = [...m.craftedGoods().entries()];
    const goodsGate = g.deliveryGate('moche_nucleo_urbano');
    const goodsDelivered = g.deliverToHeritage('moche_nucleo_urbano');
    step(0.3);
    const supplyGoods = state('a4_entregar_bienes');
    build('barracks', feriaAt.x - 26, feriaAt.z + 6);
    step(1);
    const roadAt = at('a4_frontera');
    for (let i = 0; i < 6; i++) g.spawnScriptedUnit('moche_warrior', 0, roadAt.x + i, roadAt.z);
    // The helper keeps the player's units whole: this checks the chain, the playtest bot checks the balance.
    until('a4_ruta', 90);
    step(0.3);
    const road = state('a4_ruta');
    const postAt = at('a4_puesto_sierra');
    build('market', postAt.x, postAt.z);
    until('a4_defensa', 120);
    step(0.3);
    const post = state('a4_puesto_sierra');
    const defence = state('a4_defensa');
    const feria = marketNear(feriaAt);
    const postMarket = marketNear(postAt);
    const caravan = g.spawnScriptedUnit('caravan', 0, feria.pos.x, feria.pos.z);
    g.orderUnit(caravan, { kind: 'trade', entityId: postMarket.id, origin: { x: feria.pos.x, z: feria.pos.z } }, true);
    until('a4_llevar_comida', 120);
    step(0.3);
    const supplyFood = state('a4_llevar_comida');
    const renovation = m.callableAt('moche_huaca_luna')[0];
    m.activateObjective(renovation.def.id);
    place(5, at('a4_renovacion'));
    step(21);
    phases.push(g.sitePhase);
    step(14);
    phases.push(g.sitePhase);

    return {
      canal,
      explore,
      branchWithoutCrew,
      branchBlocked,
      branchWithCrew,
      acequia,
      barro,
      phases,
      houses,
      ceramics,
      ceramicTurn,
      ceramicsLot,
      textiles,
      textileTurn,
      textileLot,
      cityBranchWithoutCrew,
      cityBranchWithCrew,
      cityAcequia,
      cityFieldsDone,
      rescue,
      rain,
      yard,
      gate,
      road,
      defence,
      post,
      metalTurn,
      metalLot,
      metallurgy,
      supplyFood,
      supplyGoods,
      goodsReady,
      goodsGate,
      goodsDelivered,
      acts,
      won: m.won as boolean | null,
    };
  });
}

test('m3 plays the four acts and starts workshop batches from their visible panels', async ({ page }) => {
  await start(page);
  await exposeMocheWorkshopAction(page);
  const out = await playFourActs(page);
  expect(out.canal).toBe('completed');
  expect(out.explore).toBe('completed');
  // The acequia opens only with a crew at its intake, and then the goal completes.
  expect(out.branchWithoutCrew).toBe(false);
  expect(out.branchBlocked).toBe('crew');
  expect(out.branchWithCrew).toBe(true);
  expect(out.acequia).toBe('completed');
  expect(out.rescue).toBe('completed');
  expect(out.barro).toBe('completed');
  expect(out.houses).toBe('completed');
  expect(out.ceramics).toBe('completed');
  expect(out.ceramicsLot).toBe('completed');
  expect(out.ceramicTurn.stateBefore).toBe('pendiente');
  expect(out.ceramicTurn.stateAfterStart).toBe('activo');
  expect(out.ceramicTurn.stateDuring).toBe('activo');
  expect(out.ceramicTurn.progress).toBeGreaterThan(0);
  expect(out.ceramicTurn.foodConsumed).toBeGreaterThan(0);
  expect(out.ceramicTurn.ui.selected).toBe(true);
  expect(out.ceramicTurn.ui.idleText).toContain('15 s');
  expect(out.textiles).toBe('completed');
  expect(out.textileLot).toBe('completed');
  expect(out.textileTurn.stateBefore).toBe('pendiente');
  expect(out.textileTurn.stateAfterStart).toBe('activo');
  expect(out.textileTurn.progress).toBeGreaterThan(0);
  expect(out.textileTurn.foodConsumed).toBeGreaterThan(0);
  expect(out.textileTurn.ui.selected).toBe(true);
  expect(out.textileTurn.ui.idleText).toContain('12 s');
  expect(out.cityBranchWithoutCrew).toBe(false);
  expect(out.cityBranchWithCrew).toBe(true);
  expect(out.cityAcequia).toBe('completed');
  expect(out.cityFieldsDone).toBe('completed');
  expect(out.rain).toBeGreaterThan(0);
  expect(out.yard).toBe('completed');
  expect(out.gate).toBe('completed');
  expect(out.road).toBe('completed');
  expect(out.defence).toBe('completed');
  expect(out.post).toBe('completed');
  expect(out.metalLot).toBe('completed');
  expect(out.metalTurn.stateBefore).toBe('pendiente');
  expect(out.metalTurn.stateAfterStart).toBe('activo');
  expect(out.metalTurn.stateDuring).toBe('activo');
  expect(out.metalTurn.progress).toBeGreaterThan(0);
  expect(out.metalTurn.foodConsumed).toBeGreaterThan(0);
  expect(out.metalTurn.ui.selected).toBe(true);
  expect(out.metalTurn.ui.idleText).toContain('18 s');
  expect(out.metalTurn.ui.idleText).toContain('30 Mineral');
  expect(out.metalTurn.ui.idleText).toContain('20 Madera');
  expect(out.metalTurn.ui.idleText).toContain('1 Comida/s');
  expect(out.metalTurn.ui.speed).toBe(2);
  expect(out.metalTurn.ui.pausedStable).toBe(true);
  expect(out.metallurgy).toBe('completed');
  expect(out.supplyFood).toBe('completed');
  // The exchange takes the basket the workshops really made, and the hand-over runs once.
  expect(out.goodsReady).toEqual([
    ['ceramica', 1],
    ['textil', 1],
    ['metal', 1],
  ]);
  expect(out.goodsGate.ok).toBe(true);
  expect(out.goodsDelivered).toBe(true);
  expect(out.supplyGoods).toBe('completed');
  // Every act opens with its chapter card.
  const acts = out.acts.join(' ');
  expect(acts).toContain('Acto II');
  expect(acts).toContain('Acto III');
  expect(acts).toContain('Acto IV');
  // The site grows in order: adobe yard, Luna fill, Templo Nuevo, Sol, summit, renovation, late.
  expect(out.phases).toEqual([
    'adobe_yard',
    'new_temple_fill',
    'new_temple',
    'sol_first',
    'sol_second',
    'renovation',
    'late',
  ]);
  expect(out.won).toBe(true);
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
    for (const id of ['a1_deposito', 'a2_arcilla', 'a2_barro', 'a2_acopio', 'a2_lluvia'])
      g.mission.objState.set(id, 'completed');
    g.selectedHeritage = 'moche_huaca_luna';
    g.hud.update(0.2, 0);
  });
  await expect(bottom).toContainText('Iniciar construcción');
  await page.getByRole('button', { name: /Iniciar construcción/ }).click();
  expect(
    await page.evaluate(() => (window as unknown as { game: any }).game.mission.getObjectiveState('a2_luna_relleno')),
  ).toBe('activo');

  // The friezes' card offers the renovation once the caravan is back: the call sits on the Luna.
  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.mission.objState.set('a4_llevar_comida', 'completed');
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
