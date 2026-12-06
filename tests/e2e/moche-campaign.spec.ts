import { test, expect, Page } from '@playwright/test';

async function start(page: Page): Promise<void> {
  await page.goto('/?mission=m3_moche_recuay&seed=777&fog=0&low=1&noloop=1&intro=0');
  await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });
  await page.getByRole('button', { name: /COMENZAR MISIÓN/i }).click();
  await page.waitForTimeout(800);
}

test('m3 loads the authored Huacas de Moche site', { tag: '@smoke' }, async ({ page }) => {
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
      proxies: {
        sol: proxy('moche_huaca_sol'),
        luna: proxy('moche_huaca_luna'),
        plaza: proxy('moche_plaza'),
      },
      lunaWalkable: g.pathfinder.isWalkable(186, 92),
      facadeFootWalkable: g.pathfinder.isWalkable(172, 92),
      phase: g.sitePhase,
      anchorWalkable: g.pathfinder.isWalkable(g.siteAnchor.x, g.siteAnchor.z),
      names,
    };
  });
  expect(out.model).toBe('moche_site');
  expect(out.procedural).toBeNull();
  expect(out.heritage).toBe('moche_huaca_luna');
  expect(out.anchor.x).toBeCloseTo(164, 3);
  expect(out.anchor.z).toBeCloseTo(108, 3);
  expect(out.proxies.sol?.x).toBeCloseTo(136, 3);
  expect(out.proxies.sol?.z).toBeCloseTo(86, 3);
  expect(out.proxies.luna?.x).toBeCloseTo(186, 3);
  expect(out.proxies.luna?.z).toBeCloseTo(92, 3);
  expect(out.proxies.plaza?.x).toBeCloseTo(164, 3);
  expect(out.proxies.plaza?.z).toBeCloseTo(92, 3);
  expect(out.lunaWalkable).toBe(false);
  expect(out.facadeFootWalkable).toBe(true);
  expect(out.phase).toBe('old_temple');
  expect(out.anchorWalkable).toBe(true);
  expect(out.names.some((name) => /Moche_LOD1_(Apron|Terrain)/.test(name))).toBe(false);
});

test('m3 opens its acts in order with their chapter cards', async ({ page }) => {
  await start(page);
  const card = page.locator('.ed-mission-card');
  // Act I is a timed card; the mission clock pauses until it is dismissed.
  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    for (let i = 0; i < 11 * 60; i++) g.update(1 / 60, i / 60);
  });
  await expect(card).toBeVisible();
  await expect(card).toContainText('Acto I');
  await expect(card).toContainText('El agua del valle');
  await card.click();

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

  // The adobes are handed over at the Luna and a worker fills the old temple: Act III.
  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const m = g.mission;
    const work = g.resolveMissionPoint(m.def.objectives.find((o: any) => o.id === 'a2_adobes').pos);
    const worker = [...g.units.values()].find((u: any) => u.owner === 0 && !u.dead && u.kind === 'worker') as any;
    g.players[0].resources.stone = 300;
    const dt = 1 / 60;
    let t = 11.3;
    for (let i = 0; i < Math.ceil(30 / dt) && m.getObjectiveState('a2_obra') !== 'completed'; i++) {
      worker.clearOrders();
      worker.pos.set(work.x, g.terrain.getHeight(work.x, work.z), work.z);
      if (m.getObjectiveState('a2_adobes') === 'activo') g.deliverToHeritage('moche_huaca_luna');
      g.update(dt, t);
      t += dt;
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

test('m3 canal and exchange field-card buttons work', { tag: '@smoke' }, async ({ page }) => {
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

  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    // Acts I–II (the plots and the Luna's rebuild) are covered by the act spec and the playtest.
    for (const id of ['a1_campos', 'a2_adobes', 'a2_obra']) g.mission.objState.set(id, 'completed');
    const anchor = g.siteAnchor as { x: number; z: number };
    for (const u of g.units.values())
      if (u.owner === 0 && !u.dead) u.pos.set(anchor.x, g.terrain.getHeight(anchor.x, anchor.z), anchor.z);
    const dt = 1 / 60;
    let t = 0;
    for (let i = 0; i < Math.ceil(95 / dt); i++) {
      document.querySelector<HTMLElement>('.ed-mission-card')?.click();
      for (const u of g.units.values()) if (u.owner === 0 && !u.dead) u.hp = u.maxHp;
      g.update(dt, t);
      t += dt;
    }
    // The mission's hand-over is the card's action: the generic trade button is not duplicated.
    g.players[0].resources.silver = 300;
    g.selectedHeritage = 'moche_huaca_luna';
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

test('m3 canal, huaca hold and elite exchange complete the mission', async ({ page }) => {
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
    // Act II: the adobes at the Luna, then the work turn fills the old temple.
    const work = g.resolveMissionPoint(m.def.objectives.find((o: any) => o.id === 'a2_adobes').pos);
    g.players[0].resources.stone = 300;
    place(work);
    for (let i = 0; i < 4; i++) g.deliverToHeritage('moche_huaca_luna');
    step(0.2);
    const adobes = m.getObjectiveState('a2_adobes');
    for (let s = 0; s < 30 && m.getObjectiveState('a2_obra') !== 'completed'; s++) {
      place(work);
      step(1);
    }
    phases.push(g.sitePhase);
    // Act III: the plaza hold under the Recuay columns.
    place(g.siteAnchor);
    step(92);
    const hold = m.getObjectiveState('obj_huacas');
    phases.push(g.sitePhase);
    g.players[0].resources.silver = 300;
    for (let i = 0; i < 5; i++) g.makeTrade('moche_huaca_luna');
    step(0.2);
    phases.push(g.sitePhase);
    // The closing plaza hold replaced the instant victory; the worker is already in the plaza.
    step(46);
    return {
      canal,
      adobes,
      work: m.getObjectiveState('a2_obra'),
      hold,
      trade: m.getObjectiveState('obj_intercambio'),
      silver: g.players[0].resources.silver,
      won: m.won as boolean | null,
      phases,
    };
  });
  // The plots open the adobe yard, the work turn fills the old temple, the plaza holds without changing it and
  // the exchange finishes the new temple.
  expect(out.phases).toEqual(['adobe_yard', 'new_temple_fill', 'new_temple_fill', 'new_temple']);
  expect(out.canal).toBe('completed');
  expect(out.adobes).toBe('completed');
  expect(out.work).toBe('completed');
  expect(out.hold).toBe('completed');
  expect(out.trade).toBe('completed');
  expect(out.silver).toBe(50);
  expect(out.won).toBe(true);
});

test('m3 tutorial waits for the canal and the Luna gates', async ({ page }) => {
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
  // The first tip is the canal itself; it waits for the gate, then the adobes tip follows (it waits for
  // Act II's delivery goal to open).
  expect(out.first).toBe('canal');
  expect(out.waiting).toBe('canal');
  expect(out.canal).toBe('adobes');
});
