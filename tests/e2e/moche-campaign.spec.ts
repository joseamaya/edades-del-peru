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

/** Play the four acts with scripted buildings and workers placed on the work rings. */
async function playFourActs(page: Page) {
  return page.evaluate(() => {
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

    // Act I: the canal, three irrigated plots, the Depósito and the food reserve.
    const canalAt = g.resolveMissionPoint({ ref: 'canal', dx: 0, dz: 0 });
    place(1, canalAt);
    g.toggleCanal();
    step(0.3);
    const canal = state('obj_canal');
    const explore = state('a1_explorar');
    for (const dx of [-8, 0, 8]) g.spawnScriptedBuilding('farm', 0, canalAt.x + dx, canalAt.z + 8);
    step(0.3);
    g.spawnScriptedBuilding('mill', 0, canalAt.x, canalAt.z - 6);
    g.players[0].resources = { food: 3000, wood: 3000, silver: 0, stone: 3000 };
    step(1);
    const phases = [g.sitePhase as string];

    // Act II: clay, mud, the works' stock, the two Luna turns and the Sol's first body.
    place(2, at('a2_barro'));
    step(16);
    const barro = state('a2_barro');
    const firstLuna = m.callableAt('moche_huaca_luna')[0];
    m.activateObjective(firstLuna.def.id);
    place(4, at('a2_luna_relleno'));
    step(21);
    phases.push(g.sitePhase);
    const preWork = g.resolveMissionPoint({ ref: 'site', dx: 0, dz: 0 });
    g.spawnScriptedUnit('worker', 0, preWork.x, preWork.z);
    place(5, at('a2_luna_nuevo'));
    step(21);
    phases.push(g.sitePhase);
    const solBody = m.callableAt('moche_huaca_sol').find((c: any) => c.def.id === 'a2_sol_cuerpo');
    m.activateObjective(solBody.def.id);
    place(4, at('a2_sol_cuerpo'));
    step(21);
    phases.push(g.sitePhase);

    // Act III: houses, workshops, stored food and the Sol's summit.
    for (let i = 0; i < 6; i++) g.spawnScriptedBuilding('house', 0, 140 + i * 6, 175);
    g.spawnScriptedBuilding('smelter', 0, 188, 162);
    g.spawnScriptedBuilding('sawmill', 0, 205, 160);
    step(1);
    const houses = state('a3_viviendas');
    const ceramics = state('a3_taller_ceramica');
    const textiles = state('a3_taller_textil');
    const summit = m.callableAt('moche_huaca_sol').find((c: any) => c.def.id === 'a3_sol_cumbre');
    m.activateObjective(summit.def.id);
    place(5, at('a3_sol_cumbre'));
    step(21);
    phases.push(g.sitePhase);

    // Act IV: frieze renovation, ceremony, metallurgy, the plaza and the caravans' exchange.
    const renovation = m.callableAt('moche_frisos')[0];
    m.activateObjective(renovation.def.id);
    place(5, at('a4_renovacion'));
    step(21);
    phases.push(g.sitePhase);
    place(3, at('a4_ceremonia'));
    step(16);
    const ceremony = state('a4_ceremonia');
    g.players[0].techs.add('moche_metallurgy');
    g.spawnScriptedBuilding('market', 0, 192, 185.6);
    step(1);
    const core = at('obj_intercambio');
    g.spawnScriptedUnit('caravan', 0, core.x, core.z);
    g.spawnScriptedUnit('caravan', 0, core.x, core.z);
    step(1);
    const tradeActive = state('obj_intercambio');
    step(21);
    const trade = state('obj_intercambio');
    step(16);
    phases.push(g.sitePhase);

    return {
      canal,
      explore,
      barro,
      phases,
      houses,
      ceramics,
      textiles,
      ceremony,
      tradeActive,
      trade,
      acts,
      won: m.won as boolean | null,
    };
  });
}

test('m3 plays the four acts: water, adobe, city and exchange', async ({ page }) => {
  await start(page);
  const out = await playFourActs(page);
  expect(out.canal).toBe('completed');
  expect(out.explore).toBe('completed');
  expect(out.barro).toBe('completed');
  expect(out.houses).toBe('completed');
  expect(out.ceramics).toBe('completed');
  expect(out.textiles).toBe('completed');
  expect(out.ceremony).toBe('completed');
  expect(out.tradeActive).toBe('activo');
  expect(out.trade).toBe('completed');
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
    for (const id of ['a1_campos', 'a1_deposito', 'a1_comida', 'a2_arcilla', 'a2_barro', 'a2_acopio'])
      g.mission.objState.set(id, 'completed');
    g.selectedHeritage = 'moche_huaca_luna';
    g.hud.update(0.2, 0);
  });
  await expect(bottom).toContainText('Iniciar construcción');
  await page.getByRole('button', { name: /Iniciar construcción/ }).click();
  expect(
    await page.evaluate(() => (window as unknown as { game: any }).game.mission.getObjectiveState('a2_luna_relleno')),
  ).toBe('activo');

  // The friezes' card offers the renovation once the Sol is crowned.
  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.mission.objState.set('a3_sol_cumbre', 'completed');
    g.selectedHeritage = 'moche_frisos';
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
  // The first tip is the canal itself; it waits for the gate, then the plots tip follows.
  expect(out.first).toBe('canal');
  expect(out.waiting).toBe('canal');
  expect(out.canal).toBe('campos');
});
