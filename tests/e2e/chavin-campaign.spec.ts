import { expect, test, type Page } from '@playwright/test';

const URL = '/?mission=m2_chavin&seed=900&fog=0&low=1&noloop=1&intro=0';
const TITLE = 'Chavín de Huántar: la piedra y el agua';

async function startMission(page: Page): Promise<void> {
  await page.waitForFunction(() => (window as unknown as { game?: unknown }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });
  const overlay = page.locator('.ed-overlay', { hasText: TITLE });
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
  expect(out.phase).toBe('community');
  expect(out.kit).toBe(true);
  expect(out.siteVisible).toBe(false);
  expect(Object.values(out.hidden).length).toBeGreaterThan(0);
  expect(Object.values(out.hidden).every((visible) => visible === false)).toBe(true);
  expect(out.materials.some((name) => /Lanzon_Scan/.test(name))).toBe(false);
});

test('m2 plays the four acts from the community to the documented decline', async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto(URL);
  await startMission(page);
  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const m = g.mission;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const anchor = g.siteAnchor as { x: number; z: number };
    let point = anchor;
    const placeUnits = () => {
      for (const u of g.units.values())
        if (u.owner === 0 && !u.dead) u.pos.set(point.x, g.terrain.getHeight(point.x, point.z), point.z);
    };
    placeUnits();
    let t = 0;
    // Record inside the loop: a fast crew can raise two phases between the test's checkpoints.
    const phases: string[] = [g.sitePhase];
    const recordPhase = () => {
      if (phases[phases.length - 1] !== g.sitePhase) phases.push(g.sitePhase);
    };
    const tick = (seconds: number) => {
      const dt = 1 / 60;
      for (let i = 0; i < Math.ceil(seconds / dt) && !m.ended; i++) {
        document.querySelector<HTMLElement>('.ed-mission-card')?.click();
        placeUnits();
        for (const u of g.units.values()) if (u.owner === 0 && !u.dead) u.hp = u.maxHp;
        for (const b of g.buildings.values()) if (b.owner === 0 && !b.dead) b.hp = b.maxHp;
        g.update(dt, t);
        recordPhase();
        t += dt;
      }
    };
    const at = (id: string) => {
      const p = m.getObjectiveAnchor(id) as { x: number; z: number } | null;
      if (p) {
        point = p;
        placeUnits();
      }
    };
    /** Live with full stores until a city goal is met. */
    const live = (id: string, cap: number) => {
      for (let s = 0; s < cap && m.getObjectiveState(id) !== 'completed'; s += 5) {
        g.players[0].resources = { food: 4000, wood: 3000, silver: 200, stone: 3000 };
        tick(5);
      }
    };
    /** Raise buildings of a kind on the Wacheqsa's bank. */
    const bank = (kind: string, count: number) => {
      const p = m.getObjectiveAnchor('a2_viviendas') as { x: number; z: number };
      for (let i = 0; i < count; i++) {
        const spot = g.findFreeSpot(p.x, p.z, 2, kind);
        g.spawnScriptedBuilding(kind, 0, spot.x, spot.z);
      }
    };
    tick(5);
    // Act I: the Depósito, the stockpile and the first mound.
    const store = m.getObjectiveAnchor('a1_deposito');
    g.spawnScriptedBuilding('mill', 0, store.x, store.z);
    tick(2);
    g.players[0].resources = { food: 2000, wood: 2000, silver: 0, stone: 2000 };
    tick(2);
    at('a1_monticulo');
    m.activateObjective('a1_monticulo');
    tick(19);
    recordPhase();
    // Act II: platforms, the drainage gate, the gallery and the chacras.
    tick(2);
    at('a2_plataformas');
    m.activateObjective('a2_plataformas');
    tick(19);
    recordPhase();
    g.canalOpen = true;
    tick(2);
    const base = g.playerCenter(0) as { x: number; z: number };
    g.spawnScriptedBuilding('farm', 0, base.x + 6, base.z + 6);
    g.spawnScriptedBuilding('farm', 0, base.x - 6, base.z + 8);
    bank('house', 3);
    at('a2_galeria');
    tick(17);
    at('a2_consolidar');
    tick(19);
    recordPhase();
    // Act III: fine stone, stonework, the plaza, the portada, the water rite and the Lanzón.
    g.players[0].resources = { food: 3000, wood: 3000, silver: 0, stone: 3000 };
    g.players[0].techs.add('chavin_stonework');
    bank('sawmill', 1);
    bank('institute', 1);
    bank('house', 5);
    tick(2);
    at('a3_plaza');
    m.activateObjective('a3_plaza');
    tick(19);
    recordPhase();
    at('a3_portada');
    m.activateObjective('a3_portada');
    tick(19);
    recordPhase();
    g.canalOpen = false;
    tick(2);
    g.canalOpen = true;
    tick(2);
    // The ritual specialist is formed at the communal seat.
    const seat = [...g.buildings.values()].find((b: any) => b.owner === 0 && b.kind === 'center') as any;
    g.trainUnit(seat.id, 'priest');
    tick(30);
    at('a3_lanzon');
    tick(21);
    g.players[0].resources.food = 4000;
    at('a3_gran_peregrinacion');
    live('a3_gran_peregrinacion', 500);
    bank('smelter', 1);
    // Act IV: the Edificio A, pututos, the fair, the tour, the maintenance and the closing.
    at('a4_edificio_a');
    m.activateObjective('a4_edificio_a');
    tick(19);
    recordPhase();
    g.players[0].resources = { food: 4000, wood: 3000, silver: 200, stone: 3000 };
    at('a4_pututos');
    tick(21);
    const fair = m.getObjectiveAnchor('a4_mercado') as { x: number; z: number };
    g.spawnScriptedBuilding('market', 0, fair.x, fair.z);
    tick(2);
    live('a4_feria', 500);
    live('a4_patios', 300);
    const offering = m.def.objectives.find((o: any) => o.id === 'a4_ofrenda');
    for (let s = 0; s < 300 && !m.goodsReady(offering); s += 5) tick(5);
    m.recordGoodsDelivery('a4_ofrenda');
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
        placeUnits();
      }
      g.visitHeritage(id);
      tick(1);
    }
    // The quake: a crew of six shores the face, then opens the gallery.
    const camp = m.getObjectiveAnchor('a4_apuntalar') as { x: number; z: number };
    for (let i = 0; i < 6; i++) g.spawnScriptedUnit('worker', 0, camp.x, camp.z);
    g.players[0].resources = { food: 4000, wood: 3000, silver: 200, stone: 3000 };
    tick(12);
    at('a4_apuntalar');
    tick(47);
    at('a4_galeria');
    tick(47);
    at('a4_mantenimiento');
    tick(19);
    recordPhase();
    at('a4_cierre');
    tick(21);
    recordPhase();
    return {
      phases,
      won: m.won,
      ended: m.ended,
      states: Object.fromEntries(m.def.objectives.map((o: any) => [o.id, m.getObjectiveState(o.id)])),
    };
  });
  expect(out.phases).toEqual([
    'community',
    'separate_mound',
    'expansion',
    'consolidation',
    'plazas',
    'black_white',
    'apogee',
    'support',
    'decline',
  ]);
  expect(out.states.a2_canal).toBe('completed');
  expect(out.states.a3_lanzon).toBe('completed');
  for (const id of ['a3_bienes', 'a3_visitantes', 'a3_gran_peregrinacion', 'a4_feria', 'a4_patios', 'a4_ofrenda'])
    expect(out.states[id], id).toBe('completed');
  expect(out.states.a4_recorrido).toBe('completed');
  expect(out.won).toBe(true);
  expect(out.ended).toBe(true);
});

test('m2 briefing hides later acts and the advisor teaches the community opening', async ({ page }) => {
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
  const briefing = page.locator('.ed-overlay', { hasText: TITLE });
  await expect(briefing).toBeVisible({ timeout: 30_000 });
  await expect(briefing).not.toContainText('Acarrea piedra fina');
  await expect(briefing).not.toContainText('toque de pututos');
  // Only Act I's opening goal is visible; the stockpile and the works stay hidden.
  await expect(briefing).toContainText('Levanta el Depósito comunal');
  await expect(briefing).not.toContainText('Reúne piedra, madera y alimentos');
  await briefing.getByRole('button', { name: /COMENZAR MISIÓN/ }).click();
  await tick(2);
  const tutorial = page.locator('#ed-tutorial');
  await expect(tutorial).toBeVisible({ timeout: 30_000 });
  await expect(tutorial).toContainText('Cómo se juega');
  await expect(tutorial).toContainText('colócalo en el círculo dorado');
  await expect(tutorial).toContainText('Pista 1 / 14');
});

test('m2 opens the Plaza Circular card before the plaza stands', async ({ page }) => {
  await page.goto(URL);
  await startMission(page);
  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const THREE = (window as unknown as { THREE: any }).THREE;
    const m = g.mission;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const proxy = (g.siteDef.heritageProxies as { id: string; x: number; z: number }[]).find(
      (p) => p.id === 'chavin_plaza_circular',
    )!;
    // Park the community far from the plaza: `pickAt` favours units within 30 px of the cursor.
    for (const u of g.units.values()) if (u.owner === 0 && !u.dead) u.pos.set(proxy.x + 80, 0, proxy.z + 80);
    // Frame the plaza from the south directly on the camera: the game camera's damping would need
    // frames the `?noloop=1` page does not render.
    const cam = g.camera.camera;
    cam.position.set(proxy.x, 35, proxy.z + 45);
    cam.lookAt(proxy.x, 0, proxy.z);
    cam.updateMatrixWorld(true);
    const canvas = document.querySelector('#render-canvas') as HTMLCanvasElement;
    // Click the plaza's centre the way a player does and read back the field card.
    const clickPlaza = (): { selected: string | null; commands: string[] } => {
      const v = new THREE.Vector3(proxy.x, g.terrain.getHeight(proxy.x, proxy.z) + 1, proxy.z).project(cam);
      const sx = (v.x * 0.5 + 0.5) * window.innerWidth;
      const sy = (-v.y * 0.5 + 0.5) * window.innerHeight;
      if (sx < 0 || sx > window.innerWidth || sy < 0 || sy > window.innerHeight)
        throw new Error(`plaza off screen at ${sx},${sy}`);
      canvas.dispatchEvent(new MouseEvent('mousedown', { clientX: sx, clientY: sy, button: 0, bubbles: true }));
      window.dispatchEvent(new MouseEvent('mouseup', { clientX: sx, clientY: sy, button: 0, bubbles: true }));
      g.hud.bottomKey = '';
      g.hud.renderBottomIfChanged();
      return {
        selected: g.getSelectedHeritage()?.id ?? null,
        commands: [...document.querySelectorAll<HTMLButtonElement>('.ed-command')].map(
          (b) => `${b.disabled ? 'disabled: ' : ''}${b.textContent ?? ''}`,
        ),
      };
    };
    const before = clickPlaza();
    // Act III: the tip asks for the plaza card once cantería is done, before the fine stone is in store.
    g.setSitePhase('consolidation');
    m.objState.set('a3_canteria', 'completed');
    m.objState.set('a3_piedra_fina', 'pendiente');
    const after = clickPlaza();
    return { standing: g.heritageStanding('chavin_plaza_circular'), before, after };
  });
  // Nothing to call yet: the unbuilt monument must not answer the click.
  expect(out.before.selected).toBeNull();
  // The project raises its own phase, so the card opens while the plaza still does not stand.
  expect(out.standing).toBe(false);
  expect(out.after.selected).toBe('chavin_plaza_circular');
  // The button is offered but disabled, and the reason names the materials, not the finished research.
  expect(out.after.commands.join(' | ')).toContain(
    'disabled: 🏗️ Construir la Plaza Circular · faltan materiales en el depósito',
  );
});

test('m2 opens close to its people once the title card is closed', async ({ page }) => {
  await page.goto('/?mission=m2_chavin&low=1&noloop=1&cardhold=1');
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
