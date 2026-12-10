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
        plaza: proxy('moche_plaza'),
      },
      lunaWalkable: g.pathfinder.isWalkable(232.5, 115),
      facadeFootWalkable: g.pathfinder.isWalkable(218, 115),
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
  expect(out.proxies.luna?.x).toBeCloseTo(232.5, 3);
  expect(out.proxies.luna?.z).toBeCloseTo(115, 3);
  expect(out.proxies.plaza?.x).toBeCloseTo(205, 3);
  expect(out.proxies.plaza?.z).toBeCloseTo(115, 3);
  expect(out.lunaWalkable).toBe(false);
  expect(out.facadeFootWalkable).toBe(true);
  expect(out.phase).toBe('old_temple');
  expect(out.anchorWalkable).toBe(true);
  expect(out.names.some((name) => /Moche_LOD1_(Apron|Terrain)/.test(name))).toBe(false);
});

test('m3 opens its acts in order, Acts II–IV with their chapter cards', async ({ page }) => {
  await start(page);
  const card = page.locator('.ed-mission-card');
  // Act I opens on the briefing, with no chapter card of its own: only the valley's dialogue.
  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    for (let i = 0; i < 11 * 60; i++) g.update(1 / 60, i / 60);
  });
  await expect(card).toBeHidden();

  // The canal opens the plots goal; two irrigated plots beside it open Act II.
  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.toggleCanal();
    g.update(1 / 60, 11.1);
    const canal = g.resolveMissionPoint({ ref: 'canal', dx: 0, dz: 0 });
    g.spawnScriptedBuilding('farm', 0, canal.x - 5, canal.z + 8);
    g.spawnScriptedBuilding('farm', 0, canal.x + 5, canal.z + 8);
    g.update(1 / 60, 11.2);
  });
  await expect(card).toBeVisible();
  await expect(card).toContainText('Acto II');
  await expect(card).toContainText('Un templo sobre otro');
  await card.click();

  // The Depósito and the stockpile open the Luna's first work turn; the second finishes the temple: Act III.
  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const m = g.mission;
    const worker = [...g.units.values()].find((u: any) => u.owner === 0 && !u.dead && u.kind === 'worker') as any;
    g.players[0].resources = { food: 1000, wood: 1000, silver: 100, stone: 1000 };
    g.spawnScriptedBuilding('mill', 0, worker.pos.x + 6, worker.pos.z + 4);
    const work = g.resolveMissionPoint(m.def.objectives.find((o: any) => o.id === 'a2_obra_relleno').pos);
    const dt = 1 / 60;
    let t = 11.3;
    for (let i = 0; i < Math.ceil(3 / dt); i++) g.update(dt, t++);
    const start = m.callableAt('moche_huaca_luna')[0];
    m.activateObjective(start.def.id);
    for (let i = 0; i < Math.ceil(45 / dt) && m.getObjectiveState('a2_obra_templo') !== 'completed'; i++) {
      worker.clearOrders();
      worker.pos.set(work.x, g.terrain.getHeight(work.x, work.z), work.z);
      g.update(dt, t++);
    }
    g.update(dt, t);
  });
  await expect(card).toBeVisible();
  await expect(card).toContainText('Acto III');
  await expect(card).toContainText('Las huacas');
  await card.click();

  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    // The site anchor is the plaza the huacas hold defends; keep the holder alive there, as the
    // exchange spec does, so the hold measures its timer under the scripted columns.
    const anchor = g.siteAnchor as { x: number; z: number };
    const dt = 1 / 60;
    let t = 60;
    for (let i = 0; i < Math.ceil(92 / dt) && !g.mission.ended; i++) {
      const holder = [...g.units.values()].find((u: any) => u.owner === 0 && !u.dead && u.kind !== 'worker') as any;
      if (holder) {
        holder.clearOrders();
        holder.pos.set(anchor.x, g.terrain.getHeight(anchor.x, anchor.z), anchor.z);
        holder.hp = holder.maxHp;
      }
      g.update(dt, t);
      t += dt;
    }
  });
  await expect(card).toBeVisible();
  await expect(card).toContainText('Acto IV');
  await expect(card).toContainText('El intercambio con la sierra');
});

test('m3 canal, work and exchange field-card buttons work', { tag: '@smoke' }, async ({ page }) => {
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

  // The Luna's card offers «Iniciar construcción» only once the stockpile is in store.
  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.players[0].resources = { food: 1000, wood: 1000, silver: 300, stone: 1000 };
    for (const id of ['a1_campos', 'a2_deposito', 'a2_acopio']) g.mission.objState.set(id, 'completed');
    g.selectedHeritage = 'moche_huaca_luna';
    g.hud.update(0.2, 0);
  });
  await expect(bottom).toContainText('Iniciar construcción');
  await page.getByRole('button', { name: /Iniciar construcción/ }).click();
  expect(
    await page.evaluate(() => (window as unknown as { game: any }).game.mission.getObjectiveState('a2_obra_relleno')),
  ).toBe('activo');

  // The exchange is a hand-over at the urban core, not the temple: the card shows the delivery button.
  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const m = g.mission;
    for (const id of ['a2_obra_relleno', 'a2_obra_templo', 'obj_huacas', 'a4_metalurgia', 'a4_feria'])
      m.objState.set(id, 'completed');
    const trade = m.def.objectives.find((o: any) => o.id === 'obj_intercambio');
    m.objState.set('obj_intercambio', 'activo');
    m.objState.set('bonus_intercambio', 'activo');
    const core = g.resolveMissionPoint(trade.pos);
    const worker = [...g.units.values()].find((u: any) => u.owner === 0 && !u.dead && u.kind === 'worker') as any;
    worker.clearOrders();
    worker.pos.set(core.x, g.terrain.getHeight(core.x, core.z), core.z);
    g.selectedHeritage = 'moche_nucleo_urbano';
    g.hud.update(0.2, 0);
  });
  await expect(bottom).toContainText('Entregar materiales');
  for (let i = 0; i < 5; i++) {
    await page.getByRole('button', { name: /Entregar materiales/ }).click();
    await page.evaluate(() => (window as unknown as { game: any }).game.hud.update(0.2, 0));
  }
  await expect
    .poll(() =>
      page.evaluate(() => (window as unknown as { game: any }).game.mission.getObjectiveState('obj_intercambio')),
    )
    .toBe('completed');
  expect(await page.evaluate(() => (window as unknown as { game: any }).game.players[0].resources.silver)).toBe(50);
});

test('m3 canal, Luna works and elite exchange complete the mission', async ({ page }) => {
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
        for (const u of g.units.values()) if (u.owner === 0 && !u.dead) u.hp = u.maxHp;
        for (const b of g.buildings.values()) if (b.owner === 0 && !b.dead) b.hp = b.maxHp;
        g.update(dt, t);
        t += dt;
      }
    };
    const worker = [...g.units.values()].find((u: any) => u.owner === 0 && !u.dead && u.kind === 'worker') as any;
    const place = (p: { x: number; z: number }) => {
      worker.clearOrders();
      worker.pos.set(p.x, g.terrain.getHeight(p.x, p.z), p.z);
    };
    g.toggleCanal();
    step(0.3);
    const canal = m.getObjectiveState('obj_canal');
    // Act I: two irrigated plots by the canal open the adobe yard.
    const canalAt = g.resolveMissionPoint({ ref: 'canal', dx: 0, dz: 0 });
    g.spawnScriptedBuilding('farm', 0, canalAt.x - 5, canalAt.z + 8);
    g.spawnScriptedBuilding('farm', 0, canalAt.x + 5, canalAt.z + 8);
    step(0.3);
    const phases = [g.sitePhase as string];
    // Act II: the Depósito, the stockpile and the two work turns.
    g.spawnScriptedBuilding('mill', 0, worker.pos.x + 6, worker.pos.z + 4);
    g.players[0].resources = { food: 1000, wood: 1000, silver: 300, stone: 1000 };
    step(2);
    const deposito = m.getObjectiveState('a2_deposito');
    const acopio = m.getObjectiveState('a2_acopio');
    const start = m.callableAt('moche_huaca_luna')[0];
    m.activateObjective(start.def.id);
    const work = g.resolveMissionPoint(m.def.objectives.find((o: any) => o.id === 'a2_obra_relleno').pos);
    for (let s = 0; s < 30 && m.getObjectiveState('a2_obra_relleno') !== 'completed'; s++) {
      place(work);
      step(1);
    }
    phases.push(g.sitePhase);
    for (let s = 0; s < 30 && m.getObjectiveState('a2_obra_templo') !== 'completed'; s++) {
      place(work);
      step(1);
    }
    phases.push(g.sitePhase);
    // Act III: the plaza hold under the Recuay columns.
    place(g.siteAnchor);
    step(92);
    const hold = m.getObjectiveState('obj_huacas');
    // Act IV: the workshop, the Plaza de intercambio and the hand-over at the urban core.
    g.players[0].techs.add('silver_metallurgy');
    const feria = g.resolveMissionPoint(m.def.objectives.find((o: any) => o.id === 'a4_feria').pos);
    g.spawnScriptedBuilding('market', 0, feria.x, feria.z);
    step(2);
    const metalurgia = m.getObjectiveState('a4_metalurgia');
    const plaza = m.getObjectiveState('a4_feria');
    const core = g.resolveMissionPoint(m.def.objectives.find((o: any) => o.id === 'obj_intercambio').pos);
    place(core);
    for (let i = 0; i < 5; i++) g.deliverToHeritage('moche_nucleo_urbano');
    step(0.2);
    return {
      canal,
      deposito,
      acopio,
      phases,
      hold,
      metalurgia,
      plaza,
      trade: m.getObjectiveState('obj_intercambio'),
      silver: g.players[0].resources.silver,
      won: m.won as boolean | null,
    };
  });
  // The plots open the adobe yard; the two work turns fill and finish the Luna; the exchange is a trade at
  // the core and ends the mission with no closing wait.
  expect(out.phases).toEqual(['adobe_yard', 'new_temple_fill', 'new_temple']);
  expect(out.canal).toBe('completed');
  expect(out.deposito).toBe('completed');
  expect(out.acopio).toBe('completed');
  expect(out.hold).toBe('completed');
  expect(out.metalurgia).toBe('completed');
  expect(out.plaza).toBe('completed');
  expect(out.trade).toBe('completed');
  expect(out.silver).toBe(50);
  expect(out.won).toBe(true);
});

test('m3 tutorial waits for the canal and then teaches the Depósito', async ({ page }) => {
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
  // The first tip is the canal itself; it waits for the gate, then the Depósito tip follows.
  expect(out.first).toBe('canal');
  expect(out.waiting).toBe('canal');
  expect(out.canal).toBe('deposito');
});
