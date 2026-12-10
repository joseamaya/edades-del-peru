import { expect, test, type Page } from '@playwright/test';

const URL = '/?mission=m2_chavin&seed=900&fog=0&low=1&noloop=1&intro=0';

async function startMission(page: Page): Promise<void> {
  await page.waitForFunction(() => (window as unknown as { game?: unknown }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });
  const overlay = page.locator('.ed-overlay', { hasText: 'El Oráculo de Chavín' });
  await overlay.getByRole('button', { name: /COMENZAR MISIÓN/ }).click();
  await overlay.waitFor({ state: 'detached', timeout: 15_000 });
}

test('m2 loads the authored Chavín site and its phased kit without the CyArk Lanzón', async ({ page }) => {
  await page.goto(URL);
  await startMission(page);
  await page.waitForFunction(
    () => (window as unknown as { game?: any }).game?.landmark?.getObjectByName?.('chavin_site') !== undefined,
    null,
    { timeout: 30_000 },
  );
  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const landmark = g.landmark;
    const hidden: Record<string, boolean> = {};
    const materials = new Set<string>();
    landmark.traverse((object: any) => {
      if (object.isMesh) {
        const list = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of list) if (material?.name) materials.add(material.name);
        if (/Terrain|Reference/.test(object.name)) hidden[object.name] = object.visible;
      }
    });
    return {
      model: landmark.getObjectByName('chavin_site')?.name ?? null,
      anchor: g.siteAnchor,
      center: g.siteCenter,
      phase: g.sitePhase,
      kit: !!g.chavinCity,
      siteVisible: landmark.getObjectByName('chavin_site')?.visible,
      hidden,
      materials: [...materials],
    };
  });
  expect(out.model).toBe('chavin_site');
  // The anchor is the open ground east of the Plaza Circular; `ref: 'site'` is the plaza itself, on 320 m.
  expect(out.anchor).toEqual({ x: 177.5, z: 145 });
  expect(out.center?.x).toBeCloseTo(0.539 * 320, 5);
  expect(out.center?.z).toBeCloseTo(0.4375 * 320, 5);
  expect(out.phase).toBe('old_temple_foundation');
  expect(out.kit).toBe(true);
  expect(out.siteVisible).toBe(false);
  expect(Object.values(out.hidden).length).toBeGreaterThan(0);
  expect(Object.values(out.hidden).every((visible) => visible === false)).toBe(true);
  expect(out.materials.some((name) => /Lanzon_Scan/.test(name))).toBe(false);
});

test('m2 plays the four acts from the offering to the documented decline', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto(URL);
  await startMission(page);
  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const m = g.mission;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const anchor = g.siteAnchor as { x: number; z: number };
    const worker = [...g.units.values()].find((u: any) => u.owner === 0 && u.kind === 'worker' && !u.dead) as any;
    let point = anchor;
    const placeWorker = () => worker.pos.set(point.x, g.terrain.getHeight(point.x, point.z), point.z);
    placeWorker();
    let t = 0;
    const tick = (seconds: number) => {
      const dt = 1 / 60;
      for (let i = 0; i < Math.ceil(seconds / dt) && !m.ended; i++) {
        document.querySelector<HTMLElement>('.ed-mission-card')?.click();
        placeWorker();
        for (const u of g.units.values()) if (u.owner === 0 && !u.dead) u.hp = u.maxHp;
        for (const b of g.buildings.values()) if (b.owner === 0 && !b.dead) b.hp = b.maxHp;
        g.update(dt, t);
        t += dt;
      }
    };
    const at = (id: string) => {
      const p = m.getObjectiveAnchor(id) as { x: number; z: number } | null;
      if (p) {
        point = p;
        placeWorker();
      }
    };
    const phases: string[] = [g.sitePhase];
    const recordPhase = () => {
      if (phases[phases.length - 1] !== g.sitePhase) phases.push(g.sitePhase);
    };
    tick(5);
    // Act I: reach the centre and hand over the first offerings of food at Edificio B.
    at('a1_ofrenda');
    m.recordDelivery('food', 50);
    m.recordDelivery('food', 50);
    tick(2);
    const actI = { offer: m.getObjectiveState('a1_ofrenda') };
    // Act II: depot, andenes, provisioning and the Old Temple's two work turns.
    g.spawnScriptedBuilding('mill', 0, anchor.x - 16, anchor.z + 30);
    const base = g.playerCenter(0) as { x: number; z: number };
    g.spawnScriptedBuilding('farm', 0, base.x + 6, base.z + 6);
    g.spawnScriptedBuilding('farm', 0, base.x - 6, base.z + 8);
    const fair = m.getObjectiveAnchor('a2_feria') as { x: number; z: number };
    g.spawnScriptedBuilding('market', 0, fair.x, fair.z);
    g.players[0].resources = { food: 2000, wood: 2000, silver: 100, stone: 2000 };
    tick(2);
    at('a2_obra_plataforma');
    m.activateObjective('a2_obra_plataforma');
    tick(21);
    recordPhase();
    at('a2_obra_cuerpo');
    tick(21);
    recordPhase();
    at('a2_peregrinaje');
    tick(61);
    recordPhase();
    // Act III: the New Temple's two work turns, research and the great pilgrimage.
    g.players[0].resources = { food: 2000, wood: 2000, silver: 100, stone: 2000 };
    tick(2);
    at('a3_obra_cuerpo');
    m.activateObjective('a3_obra_cuerpo');
    tick(21);
    recordPhase();
    at('a3_obra_portada');
    tick(21);
    recordPhase();
    g.players[0].techs.add('chavin_pilgrimage');
    tick(2);
    at('a3_peregrinaje');
    g.players[0].resources.food = 2000;
    tick(91);
    recordPhase();
    // Act IV: the five cards, then the silence beat while the fair goes out.
    const proxies = (g.siteDef?.heritageProxies ?? []) as { id: string; x: number; z: number }[];
    for (const id of [
      'chavin_plaza_circular',
      'chavin_edificio_b',
      'chavin_edificio_a',
      'chavin_portada',
      'chavin_galeria',
    ]) {
      const proxy = proxies.find((p) => p.id === id);
      if (proxy) {
        point = { x: proxy.x, z: proxy.z };
        placeWorker();
      }
      g.visitHeritage(id);
      tick(1);
    }
    tick(2);
    recordPhase();
    tick(21);
    return {
      actI,
      phases,
      won: m.won,
      ended: m.ended,
      states: Object.fromEntries(m.def.objectives.map((o: any) => [o.id, m.getObjectiveState(o.id)])),
    };
  });
  expect(out.actI.offer).toBe('completed');
  expect(out.phases).toEqual([
    'old_temple_foundation',
    'old_temple_wings',
    'old_temple',
    'new_temple_foundation',
    'new_temple_body',
    'new_temple',
    'apogee',
    'decline',
  ]);
  expect(out.states.a2_peregrinaje).toBe('completed');
  expect(out.states.a2_feria).toBe('completed');
  expect(out.states.a3_intercambio).toBe('completed');
  expect(out.states.a4_registro).toBe('completed');
  expect(out.won).toBe(true);
  expect(out.ended).toBe(true);
});

test('m2 briefing hides later acts and the advisor teaches the offering', async ({ page }) => {
  const tick = (seconds: number) =>
    page.evaluate((duration: number) => {
      const g = (window as unknown as { game: any }).game;
      g.loop.stop();
      if (g.getPaused()) g.togglePause();
      let t = 0;
      for (let i = 0; i < Math.ceil(duration * 60); i++) {
        document.querySelector<HTMLElement>('.ed-mission-card')?.click();
        g.update(1 / 60, t);
        t += 1 / 60;
      }
    }, seconds);
  await page.goto(URL);
  const briefing = page.locator('.ed-overlay', { hasText: 'El Oráculo de Chavín' });
  await expect(briefing).toBeVisible({ timeout: 30_000 });
  await expect(briefing).not.toContainText('Recibe a los peregrinos');
  await expect(briefing).not.toContainText('Abre la feria');
  // The arrival opens Act I; the food offering is the next step and stays out of the briefing.
  await expect(briefing).toContainText('Llega al centro ceremonial de Chavín');
  await expect(briefing).not.toContainText('Entrega 100 de alimentos');
  await briefing.getByRole('button', { name: /COMENZAR MISIÓN/ }).click();
  await tick(2);
  const tutorial = page.locator('#ed-tutorial');
  await expect(tutorial).toBeVisible({ timeout: 30_000 });
  // Caral taught the selection: Chavín opens on its own mechanic, the offering, spoken by its advisor.
  await expect(tutorial).toContainText('Voz de los peregrinos');
  await expect(tutorial).toContainText('lleva un obrero al centro ceremonial');
  await expect(tutorial).toContainText('Paso 1 / 11');

  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const anchor = g.siteAnchor as { x: number; z: number };
    const worker = [...g.units.values()].find((u: any) => u.owner === 0 && u.kind === 'worker' && !u.dead) as any;
    worker.pos.set(anchor.x, g.terrain.getHeight(anchor.x, anchor.z), anchor.z);
  });
  await tick(0.2);
  await expect(tutorial).toContainText('Para ofrendar', { timeout: 10_000 });
});
