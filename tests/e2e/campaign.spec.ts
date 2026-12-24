import { test, expect, type BrowserContext } from '@playwright/test';
import { CITY_SKIRTS } from '../../src/model/defs/citySkirts';
import { tutorialForMission } from '../../src/campaign/defs/tutorials';

const tutorialSteps = (id: string): number => tutorialForMission(id)?.steps.length ?? 0;

/** Missions with a narrated intro open with the cinematic (or the cinema intro) before the briefing; skip it. */
async function skipMissionIntro(page: import('@playwright/test').Page): Promise<void> {
  const skip = page.locator('.ed-cinematic-skip, .ed-cine button.skip');
  await skip.waitFor({ state: 'visible', timeout: 30_000 });
  await skip.click();
}

/** Boot the menu and open the campaign hub, as a fresh profile does. */
async function openCampaignHub(page: import('@playwright/test').Page): Promise<void> {
  await page.goto('/?menu=1');
  await page.waitForFunction(() => (window as unknown as { game?: unknown }).game !== undefined, null, {
    timeout: 30_000,
  });
  await page.getByRole('button', { name: /Campañas/ }).click();
}

test('starting a campaign from the menu launches the selected mission', { tag: '@smoke' }, async ({ page }) => {
  await page.goto('/?menu=1');
  await page.waitForFunction(() => (window as unknown as { game?: unknown }).game !== undefined, null, {
    timeout: 30_000,
  });
  await page.getByRole('button', { name: /Campañas/ }).click();
  await page.getByRole('button', { name: /Jugar La Ciudad Sagrada/ }).click();
  await expect(page.locator('.ed-cine', { hasText: 'Gente del mar' })).toBeVisible({ timeout: 30_000 });
  await skipMissionIntro(page);
  await expect(page.locator('.ed-briefing', { hasText: 'La Ciudad Sagrada' })).toBeVisible({ timeout: 30_000 });
  const url = new URL(page.url());
  expect(url.searchParams.get('menu')).toBeNull();
  expect(url.searchParams.get('mission')).toBe('m1_caral');
  expect(url.searchParams.get('play')).toBe('1');
});

test('a non-opening mission launches from the campaign hub on a fresh profile', async ({ page }) => {
  await openCampaignHub(page);
  await page
    .locator('.ed-campaign-panel')
    .getByRole('button', { name: /Jugar Chavín de Huántar: la piedra y el agua/ })
    .click();
  await page.waitForURL(/mission=m2_chavin/);
  expect(new URL(page.url()).searchParams.get('play')).toBe('1');

  await openCampaignHub(page);
  const hub = page.locator('.ed-campaign-panel');
  await hub.locator('.ed-campaign-card[data-campaign="republica"]').click();
  await hub.getByRole('button', { name: /Jugar La Defensa de Arica/ }).click();
  await page.waitForURL(/mission=m9_guerra_pacifico/);
  expect(new URL(page.url()).searchParams.get('play')).toBe('1');
});

test('shows the campaign hub and its replayable prologue', { tag: '@smoke' }, async ({ page }) => {
  await page.goto('/?menu=1');
  await page.waitForFunction(() => (window as unknown as { game?: unknown }).game !== undefined, null, {
    timeout: 30_000,
  });
  await page.getByRole('button', { name: /Campañas/ }).click();
  const hub = page.locator('.ed-campaign-panel');
  await expect(hub).toBeVisible();
  await expect(hub).toContainText('Culturas Preincas');
  await expect(hub.getByRole('button', { name: /Jugar La Ciudad Sagrada/ })).toBeVisible();
  await expect(hub).toContainText('La Independencia');
  await expect(hub).toContainText('La República');
  // Every released mission is open on a fresh profile, not only each chapter's opening.
  await expect(hub.locator('.ed-campaign-card[data-campaign="independencia"]')).toBeEnabled();
  await expect(hub.locator('.ed-campaign-card[data-campaign="republica"]')).toBeEnabled();
  await expect(hub.getByRole('button', { name: /Jugar Chavín de Huántar: la piedra y el agua/ })).toBeVisible();
  await hub.locator('.ed-campaign-card[data-campaign="republica"]').click();
  await expect(hub.getByRole('button', { name: /Jugar La Defensa de Arica/ })).toBeVisible();
  await hub.locator('.ed-campaign-card[data-campaign="preinca"]').click();

  await hub.getByRole('button', { name: /Prólogo: Culturas Preincas/ }).click();
  const intro = page.locator('.ed-cinematic', { hasText: 'CULTURAS PREINCAS' });
  await expect(intro).toBeVisible();
  await expect(intro).toContainText('una de las primeras civilizaciones del mundo');
  await intro.getByRole('button', { name: /Volver a campañas/ }).click();
  await expect(hub).toBeVisible();
});

test('the mission briefing includes context and sources', { tag: '@smoke' }, async ({ page }) => {
  await page.goto('/?mission=m1_caral&seed=777&fog=0&low=1&cardhold=1');
  await skipMissionIntro(page);
  const overlay = page.locator('.ed-overlay', { hasText: 'La Ciudad Sagrada' });
  await expect(overlay).toBeVisible({ timeout: 30_000 });
  await expect(overlay).toContainText('Contexto');
  await expect(overlay).toContainText('¿Sabías que…?');
  await expect(overlay.getByText('Fuentes históricas')).toBeVisible();
  await expect(overlay).toContainText('Acto I · Reúne 150 de comida');
  // later acts are discoveries, not spoiled here
  await expect(overlay).not.toContainText('Acto II');
  await expect(overlay).not.toContainText('Acto III ·');
  await expect(overlay).not.toContainText('Recorre los seis');
  await expect(overlay).not.toContainText('Convoca una asamblea');
});

test('the codex opens with periods, civilizations and dossiers', async ({ page }) => {
  await page.goto('/?menu=1');
  await page.waitForFunction(() => (window as unknown as { game?: unknown }).game !== undefined, null, {
    timeout: 30_000,
  });
  await page.getByRole('button', { name: /Códice/ }).click();
  const codex = page.locator('#ed-codex');
  await expect(codex).toBeVisible();
  await expect(codex).toContainText('Códice del Perú');
  await codex.getByRole('button', { name: /Civilizaciones/ }).click();
  await expect(codex.locator('.ed-codex-nav')).toContainText('Caral-Supe');
  await codex.getByRole('button', { name: /Campañas/ }).click();
  await expect(codex.locator('.ed-codex-nav')).toContainText('La Ciudad Sagrada');
  await expect(codex.locator('.ed-codex-nav')).toContainText('Chavín de Huántar: la piedra y el agua');
  await expect(codex.locator('.ed-codex-nav')).toContainText('La Ciudad de las Huacas');
  await expect(codex.locator('.ed-codex-nav')).toContainText('El Horizonte Medio');
  await codex.getByRole('button', { name: /Dossiers/ }).click();
  await expect(codex.locator('.ed-codex-content')).toContainText('Fuentes');
});

test('every campaign mission shows its educational epilogue on victory', async ({ context }) => {
  for (const mission of [
    'm2_chavin',
    'm3_moche_recuay',
    'm4_wari',
    'm_tambotoco',
    'm5_yahuar_pampa',
    'm6_chimu_inca',
    'm6b_guerra_civil',
    'm_lima',
    'm_cusco_1536',
    'm_vilcabamba',
    'm7_tupac_amaru',
    'm_junta_cusco',
    'm_lima_1821',
    'm8_independencia',
    'm_real_felipe',
    'm9_guerra_pacifico',
    'm_tarapaca',
    'm_miraflores',
    'm_brena',
  ]) {
    const page = await context.newPage();
    await page.goto(`/?mission=${mission}&seed=777&fog=0&low=1&noloop=1`);
    await page.waitForFunction(() => (window as unknown as { game?: unknown }).game !== undefined, null, {
      timeout: 30_000,
    });
    await page.evaluate(() => (window as unknown as { game: any }).game.showVictory(0));
    const victory = page.locator('.ed-epilogue');
    await expect(victory).toBeVisible({ timeout: 15_000 });
    const heading = (await victory.locator('.epilogue-title').innerText()).trim();
    expect(['VICTORIA', 'RESISTENCIA CUMPLIDA', 'RETIRADA CUMPLIDA']).toContain(heading);
    await expect(victory).toContainText('Epílogo');
    await expect(victory).toContainText('Códice');
    await page.close();
  }
});

test('a documented resistance ends with its label and no kill tally', async ({ page }) => {
  await page.goto('/?mission=m9_guerra_pacifico&seed=777&fog=0&low=1&noloop=1');
  await page.waitForFunction(() => (window as unknown as { game?: unknown }).game !== undefined, null, {
    timeout: 30_000,
  });
  await page.evaluate(() => (window as unknown as { game: any }).game.showVictory(0));
  const epilogue = page.locator('.ed-epilogue');
  await expect(epilogue).toBeVisible({ timeout: 15_000 });
  await expect(epilogue.locator('.epilogue-title')).toHaveText('RESISTENCIA CUMPLIDA');
  await expect(epilogue).not.toContainText('Bajas infligidas');
});

test('the tutorial guides in the first mission', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('/?mission=m1_caral&seed=777&fog=0&low=1&intro=0');
  const overlay = page.locator('.ed-overlay', { hasText: 'La Ciudad Sagrada' });
  await expect(overlay).toBeVisible({ timeout: 30_000 });
  await overlay.getByRole('button', { name: /COMENZAR MISIÓN/ }).click();
  await overlay.waitFor({ state: 'detached', timeout: 15_000 });
  const tutorial = page.locator('#ed-tutorial');
  // the first step appears after the card and the ~2.6s opening flight
  await expect(tutorial).toBeVisible({ timeout: 60_000 });
  await expect(tutorial).toContainText('Selecciona a tus obreros');
  await expect(tutorial).toContainText(`Pista 1 / ${tutorialSteps('m1_caral')}`);
});

test('the chapter card freezes the mission clock and shows the full subtitle', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('/?mission=m1_caral&seed=777&fog=0&low=1&cardhold=1');
  await skipMissionIntro(page);
  const briefing = page.locator('.ed-overlay', { hasText: 'La Ciudad Sagrada' });
  await expect(briefing).toBeVisible({ timeout: 30_000 });
  await briefing.getByRole('button', { name: /COMENZAR MISIÓN/ }).click();
  const card = page.locator('.ed-mission-card');
  await expect(card).toBeVisible({ timeout: 60_000 });
  const subtitle = card.locator('.place');
  await expect(subtitle).toContainText('pescadores de anchoveta tejen sus redes con algodón');
  expect((await subtitle.textContent()) ?? '').not.toContain('…');
  await expect(page.locator('#ed-obj-tracker'), 'objectives stay hidden behind the card').toBeHidden();

  await page.waitForTimeout(2500);
  const held = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    return { timer: g.mission?.timer ?? 0, paused: g.getPaused() };
  });
  expect(held.timer, 'the mission clock must not run behind the card').toBe(0);

  await page.evaluate(() => document.querySelector<HTMLElement>('.ed-mission-card')?.click());
  const justClosed = await page.evaluate(() => (window as unknown as { game: any }).game.mission?.timer ?? 0);
  expect(justClosed, 'the timer starts at 0:00 when the card closes').toBeLessThan(0.5);
  // The opening flight runs on drawn frames, so a slow machine takes longer to end it.
  await expect(page.locator('#ed-objectives'), 'the goals open once the flight lands').toBeVisible({ timeout: 40_000 });
  await page.locator('#ed-objectives').getByRole('button', { name: 'Empezar' }).click();
  await expect(page.locator('#ed-objectives')).toBeHidden();
  await expect(page.locator('#ed-obj-tracker'), 'the tracker stays while playing').toBeVisible();
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { game: any }).game.mission?.timer ?? 0), {
      message: 'the timer resumes after the card and the opening flight',
      timeout: 40_000,
    })
    .toBeGreaterThan(0);
});

test('Caral guarantees coastal fishing grounds for the tutorial', async ({ page }) => {
  await page.goto('/?mission=m1_caral&seed=777&fog=0&low=1&noloop=1');
  await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });
  const state = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    const fish = [...g.resourceNodes.values()].filter((n: any) => n.kind === 'fishing' && !n.dead) as any[];
    const sea = fish.filter((n: any) => n.pos.x < 30);
    return { count: fish.length, sea: sea.length };
  });
  expect(state.count, 'the guaranteed supply is eight checked banks').toBeGreaterThanOrEqual(8);
  expect(state.sea, 'the coast of Áspero has its own banks, not only the river').toBeGreaterThanOrEqual(3);
});

test('the Caral mission closes with a narrative epilogue, not a quiz', async ({ page }) => {
  await page.goto('/?mission=m1_caral&seed=777&fog=0&low=1&noloop=1');
  const overlay = page.locator('.ed-overlay', { hasText: 'La Ciudad Sagrada' });
  await expect(overlay).toBeVisible({ timeout: 30_000 });
  await overlay.getByRole('button', { name: /COMENZAR MISIÓN/ }).click();
  await overlay.waitFor({ state: 'detached', timeout: 15_000 });
  await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });
  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    // Complete every act; the victory screen is what this test checks.
    for (const o of g.mission.def.objectives) if (!o.optional) g.mission.objState.set(o.id, 'completed');
    const m = g.mission;
    const dt = 1 / 60;
    for (let i = 0; i < Math.ceil(5 / dt) && !m.ended; i++) {
      for (const b of g.buildings.values()) if (b.owner === 0 && !b.dead) b.hp = b.maxHp;
      for (const u of g.units.values()) if (u.owner === 0 && !u.dead) u.hp = u.maxHp;
      g.update(dt, i * dt);
    }
    return m.won;
  });
  const victory = page.locator('.ed-overlay', { hasText: 'VICTORIA' });
  await expect(victory).toBeVisible({ timeout: 15_000 });
  await expect(victory).toContainText('Epílogo');
  await expect(victory).toContainText('Códice');
  await expect(victory).not.toContainText('Pregunta');
  await expect(victory).not.toContainText('Puntaje');
});

test('chapter II tutorials open with their first step', async ({ page }) => {
  test.setTimeout(240_000);
  for (const [id, title] of [
    ['m5_yahuar_pampa', 'Yahuar Pampa'],
    ['m6_chimu_inca', 'La Guerra del Norte'],
    ['m6b_guerra_civil', 'La Guerra Civil'],
  ]) {
    await page.goto(`/?mission=${id}&seed=777&fog=0&low=1&intro=0`);
    const overlay = page.locator('.ed-overlay', { hasText: title });
    await expect(overlay).toBeVisible({ timeout: 30_000 });
    await overlay.getByRole('button', { name: /COMENZAR MISIÓN/ }).click();
    await overlay.waitFor({ state: 'detached', timeout: 15_000 });
    await expect(page.locator('#ed-tutorial.show')).toContainText(`Pista 1 / ${tutorialSteps(id)}`, {
      timeout: 60_000,
    });
  }
});

test('the chapter III tutorial opens with its first step', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('/?mission=m7_tupac_amaru&seed=777&fog=0&low=1&intro=0');
  const overlay = page.locator('.ed-overlay', { hasText: 'La Gran Rebelión' });
  await expect(overlay).toBeVisible({ timeout: 30_000 });
  await overlay.getByRole('button', { name: /COMENZAR MISIÓN/ }).click();
  await overlay.waitFor({ state: 'detached', timeout: 15_000 });
  await expect(page.locator('#ed-tutorial.show')).toContainText(`Pista 1 / ${tutorialSteps('m7_tupac_amaru')}`, {
    timeout: 60_000,
  });
});

test('an informational tutorial step advances on its own', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('/?mission=m9_guerra_pacifico&seed=777&fog=0&low=1&intro=0');
  const overlay = page.locator('.ed-overlay', { hasText: 'La Defensa de Arica' });
  await expect(overlay).toBeVisible({ timeout: 30_000 });
  await overlay.getByRole('button', { name: /COMENZAR MISIÓN/ }).click();
  await overlay.waitFor({ state: 'detached', timeout: 15_000 });
  const tutorial = page.locator('#ed-tutorial');
  await expect(tutorial).toContainText('Pista 1 /', { timeout: 60_000 });

  // Step 1 needs a rifleman next to the fort; step 2 is informational and advances on its own.
  await expect(tutorial).toContainText('El fuerte cubre el puerto');
  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const rifle = [...g.units.values()].find((u: any) => u.owner === 0 && u.kind === 'rifleman' && !u.dead) as any;
    const fort = [...g.buildings.values()].find((b: any) => b.tag === 'puerto') as any;
    rifle.pos.set(fort.pos.x + 2, g.terrain.getHeight(fort.pos.x + 2, fort.pos.z), fort.pos.z + 2);
  });
  await expect(tutorial).toContainText('Pista 2 /', { timeout: 20_000 });
  await expect(tutorial).toContainText('Los zapadores son obreros');
  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    g.tutorial.update(15);
  });
  await expect(tutorial).toContainText('Pista 3 /', { timeout: 5_000 });
  await expect(tutorial).toContainText('Lleva dos obreros');
});

test('chapter IV tutorials open with their first step', async ({ page }) => {
  test.setTimeout(240_000);
  for (const [id, title] of [
    ['m8_independencia', 'La Independencia'],
    ['m9_guerra_pacifico', 'La Defensa de Arica'],
  ]) {
    await page.goto(`/?mission=${id}&seed=777&fog=0&low=1&intro=0`);
    const overlay = page.locator('.ed-overlay', { hasText: title });
    await expect(overlay).toBeVisible({ timeout: 30_000 });
    await overlay.getByRole('button', { name: /COMENZAR MISIÓN/ }).click();
    await overlay.waitFor({ state: 'detached', timeout: 15_000 });
    await expect(page.locator('#ed-tutorial.show')).toContainText(`Pista 1 / ${tutorialSteps(id)}`, {
      timeout: 60_000,
    });
  }
});

async function expectCampaignLayout(context: BrowserContext, ids: string[]): Promise<void> {
  for (const id of ids) {
    const page = await context.newPage();
    await page.setViewportSize({ width: 1600, height: 900 });
    await page.goto(`/?mission=${id}&seed=777&fog=0&low=1&intro=0`);
    const briefing = page.locator('.ed-briefing');
    await expect(briefing).toBeVisible({ timeout: 30_000 });
    const briefingBox = await briefing.boundingBox();
    expect(briefingBox, `${id} briefing has no box`).not.toBeNull();
    expect(briefingBox!.x).toBeGreaterThanOrEqual(0);
    expect(briefingBox!.y).toBeGreaterThanOrEqual(0);
    expect(briefingBox!.x + briefingBox!.width).toBeLessThanOrEqual(1600);
    expect(briefingBox!.y + briefingBox!.height).toBeLessThanOrEqual(900);
    await briefing.getByRole('button', { name: /COMENZAR MISIÓN/ }).click();
    await briefing.waitFor({ state: 'detached', timeout: 15_000 });
    const tutorial = page.locator('#ed-tutorial.show');
    await expect(tutorial).toBeVisible({ timeout: 60_000 });
    // An act card opening early (Arica's Act I) hides the objectives until it is dismissed. Step the
    // opening's first seconds in the simulation (dismissing any card) rather than waiting for them in real
    // time: CI's software WebGL renders a few frames a second, and twelve missions waiting 8 s of mission
    // clock each overran the tests' budget.
    await expect
      .poll(
        () =>
          page.evaluate(() => {
            const g = (window as unknown as { game: any }).game;
            for (let i = 0; i < 600 && g.mission.timer <= 8; i++) {
              document.querySelector<HTMLElement>('.ed-mission-card')?.click();
              g.update(1 / 30, g.mission.timer);
            }
            document.querySelector<HTMLElement>('.ed-mission-card')?.click();
            return g.mission.timer > 8 && !document.querySelector('.ed-mission-card');
          }),
        { timeout: 60_000 },
      )
      .toBe(true);
    await expect(page.locator('#ed-obj-tracker')).toBeVisible({ timeout: 5_000 });
    const tutorialBox = await tutorial.boundingBox();
    const objectivesBox = await page.locator('#ed-obj-tracker').boundingBox();
    expect(tutorialBox, `${id} tutorial has no box`).not.toBeNull();
    expect(objectivesBox, `${id} objectives have no box`).not.toBeNull();
    expect(tutorialBox!.x).toBeGreaterThanOrEqual(0);
    expect(tutorialBox!.x + tutorialBox!.width).toBeLessThanOrEqual(1600);
    expect(tutorialBox!.y + tutorialBox!.height).toBeLessThanOrEqual(900);
    expect(objectivesBox!.x + objectivesBox!.width).toBeLessThanOrEqual(1600);
    expect(objectivesBox!.y + objectivesBox!.height).toBeLessThanOrEqual(900);
    await page.close();
  }
}

test('later campaign briefing and tutorial fit 1600x900 (m5-m6b)', async ({ context }) => {
  test.setTimeout(360_000);
  await expectCampaignLayout(context, ['m_tambotoco', 'm5_yahuar_pampa', 'm6_chimu_inca', 'm6b_guerra_civil']);
});

// Twelve missions in one test does not fit a 360 s budget on CI software WebGL (~30 s each). Split in
// two so each half fits and the shards can run them in parallel.
test('later campaign briefing and tutorial fit 1600x900 (m7-m9a)', async ({ context }) => {
  test.setTimeout(360_000);
  await expectCampaignLayout(context, [
    'm_lima',
    'm_cusco_1536',
    'm_vilcabamba',
    'm7_tupac_amaru',
    'm_junta_cusco',
    'm_lima_1821',
  ]);
});

test('later campaign briefing and tutorial fit 1600x900 (m7-m9b)', async ({ context }) => {
  test.setTimeout(360_000);
  await expectCampaignLayout(context, [
    'm8_independencia',
    'm_real_felipe',
    'm9_guerra_pacifico',
    'm_tarapaca',
    'm_miraflores',
    'm_brena',
  ]);
});

test('later campaign briefings show their draft intro art with art=all', async ({ page }) => {
  test.setTimeout(120_000);
  for (const id of [
    'm_tambotoco',
    'm5_yahuar_pampa',
    'm6_chimu_inca',
    'm6b_guerra_civil',
    'm_lima',
    'm_cusco_1536',
    'm_vilcabamba',
    'm7_tupac_amaru',
    'm_junta_cusco',
    'm_lima_1821',
    'm8_independencia',
    'm_real_felipe',
    'm9_guerra_pacifico',
    'm_tarapaca',
    'm_miraflores',
    'm_brena',
  ]) {
    await page.goto(`/?mission=${id}&seed=777&fog=0&low=1&art=all&intro=0`);
    const img = page.locator('.ed-briefing .ed-art img');
    await expect(img).toBeVisible({ timeout: 30_000 });
    await expect(img).toHaveJSProperty('complete', true);
    expect(await img.evaluate((node) => (node as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  }
});

test('the missions with corrected rosters boot with units and no errors', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const ids = [
    'm3_moche_recuay',
    'm_tambotoco',
    'm5_yahuar_pampa',
    'm6_chimu_inca',
    'm6b_guerra_civil',
    'm_lima',
    'm_cusco_1536',
    'm_vilcabamba',
    'm7_tupac_amaru',
    'm_junta_cusco',
    'm_lima_1821',
    'm_real_felipe',
    'm9_guerra_pacifico',
    'm_tarapaca',
    'm_miraflores',
    'm_brena',
  ];
  for (const id of ids) {
    await page.goto(`/?mission=${id}&seed=777&fog=0&low=1`);
    await page.waitForFunction(() => (window as unknown as { game?: unknown }).game !== undefined, null, {
      timeout: 30_000,
    });
    const info = await page.evaluate(() => {
      const g = (
        window as unknown as { game: { units: Map<number, unknown>; buildings: Map<number, unknown>; mission?: any } }
      ).game;
      const start = g.mission?.def?.start;
      const expectsBuildings = (start?.playerBase ?? start?.base ?? true) || (start?.enemyBase ?? true);
      return { units: g.units.size, buildings: g.buildings.size, expectsBuildings };
    });
    expect(info.units, `${id} has no units`).toBeGreaterThan(0);
    expect(info.buildings, `${id} has no buildings`).toBeGreaterThanOrEqual(info.expectsBuildings ? 1 : 0);
  }
  expect(errors).toEqual([]);
});

test('a mission roster restriction blocks disallowed units', async ({ page }) => {
  await page.goto('/?mission=m9_guerra_pacifico&seed=777&fog=0&low=1&noloop=1');
  await page.waitForFunction(() => (window as unknown as { game?: unknown }).game !== undefined, null, {
    timeout: 30_000,
  });
  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    const c = g.playerCenter(0);
    const b = g.spawnScriptedBuilding('barracks', 0, c.x + 6, c.z + 6);
    // the naval mission has no siege train, but infantry is allowed
    return { artillery: g.trainUnit(b.id, 'artillery'), soldier: g.trainUnit(b.id, 'soldier') };
  });
  expect(out.artillery).toBe(false);
  expect(out.soldier).toBe(true);
});

test('the network objective needs both provincial nodes', async ({ page }) => {
  await page.goto('/?mission=m4_wari&seed=777&fog=0&low=1&noloop=1');
  await page.waitForFunction(() => (window as unknown as { game?: unknown }).game !== undefined, null, {
    timeout: 30_000,
  });
  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    const m = g.mission;
    const o = m.def.objectives.find((x: any) => x.id === 'a3_red');
    const nodes = o.nodes.map((n: any) => g.resolveMissionPoint(n) as { x: number; z: number });
    const home = g.playerCenter(0);
    // Acts I–II first (played in campaign-playtest): the network is hidden until Moraduchayuq's patios stand.
    for (const id of [
      'a1_andenes',
      'a1_canal',
      'a1_deposito',
      'a1_viviendas',
      'a1_talleres',
      'a1_vasijas',
      'a1_excedente',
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
    ])
      m.objState.set(id, 'completed');
    g.players[0].resources.food = 600;
    for (let i = 0; i < 8; i++) {
      m.update(0.1, i * 0.1);
      document.querySelector<HTMLElement>('.ed-mission-card')?.click();
    }
    g.spawnScriptedBuilding('market', 0, home.x + 8, home.z + 8);
    m.update(0.1, 0);
    const atHome = m.getObjectiveState('a3_red');
    g.spawnScriptedBuilding('market', 0, nodes[0].x, nodes[0].z);
    m.update(0.1, 0);
    const oneNode = m.getObjectiveState('a3_red');
    g.spawnScriptedBuilding('market', 0, nodes[1].x, nodes[1].z);
    m.update(0.1, 0);
    const bothNodes = m.getObjectiveState('a3_red');
    return { atHome, oneNode, bothNodes };
  });
  expect(out.atHome).not.toBe('completed');
  expect(out.oneNode).not.toBe('completed');
  expect(out.bothNodes).toBe('completed');
});

test('m6 cuts the canal to force Chan Chan to surrender', async ({ page }) => {
  await page.goto('/?mission=m6_chimu_inca&seed=777&fog=0&low=1&noloop=1&intro=0');
  await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });
  const start = page.getByRole('button', { name: /COMENZAR MISIÓN/ });
  await start.waitFor({ state: 'visible', timeout: 15_000 });
  await start.click();
  await start.waitFor({ state: 'detached', timeout: 15_000 });
  const setup = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    const tupac = [...g.units.values()].find((u: any) => u.tag === 'tupac_yupanqui') as any;
    const canal = g.canalSite as { x: number; z: number } | null;
    const setPos = (x: number, z: number) => tupac.pos.set(x, g.terrain.getHeight(x, z), z);
    const group = g.scene.getObjectByName('canal');
    let t = 0;
    const run = (seconds: number) => {
      for (let i = 0; i < Math.ceil(seconds * 60) && !m.ended; i++) {
        document.querySelector<HTMLElement>('.ed-mission-card')?.click();
        g.update(1 / 60, t);
        t += 1 / 60;
      }
    };
    // The gate is locked until the bank stands: reaching Paramonga only opens the stone deliveries.
    const lockedOpen = g.toggleCanal() as boolean;
    const paramonga = m.getObjectiveAnchor('obj_avanzar') as { x: number; z: number };
    setPos(paramonga.x, paramonga.z);
    run(0.5);
    const afterParamonga = {
      piedra: m.getObjectiveState('a2_piedra') as string,
      canal: m.getObjectiveState('obj_canal') as string,
      stillLocked: g.toggleCanal() as boolean,
    };
    // The deliveries and the work turn are played in campaign-playtest: mark them done so the bank stands.
    for (const id of ['a2_piedra', 'a2_dique']) m.objState.set(id, 'completed');
    run(1);
    if (!canal) return { afterParamonga, canal: false, won: m.won as boolean | null };
    // Reaching the canal is not cutting it: the objective stays active and the water keeps running.
    const gate = m.getObjectiveAnchor('obj_canal') as { x: number; z: number };
    setPos(gate.x, gate.z);
    run(0.2);
    // Open the field card the way clicking the canal does, so the HUD renders its action.
    g.selectedUnits = [];
    g.selectedBuilding = null;
    g.selectedHeritage = 'chimu_canal';
    g.refreshSelectionVisuals();
    // Let the stopped loop's HUD tick render the field card before the click.
    for (let i = 1; i <= 12; i++) g.update(1 / 60, t + i / 60);
    t += 0.25;
    document.querySelector<HTMLElement>('.ed-mission-card')?.click();
    return {
      afterParamonga,
      canal: true,
      lockedOpen,
      phase: g.sitePhase as string,
      atCanal: m.getObjectiveState('obj_canal') as string,
      openAtCanal: g.isCanalOpen() as boolean,
      wonAtCanal: m.won as boolean | null,
      canalVisual: !!group,
      waterVisual: !!group?.getObjectByName('canal_water'),
      gateVisual: !!group?.getObjectByName('canal_gate'),
      canalHeritage: group?.userData.heritageId ?? null,
      chimuSite: g.siteDef?.id === 'chimu_site',
    };
  });
  expect(setup.canal).toBe(true);
  expect(setup.lockedOpen, 'the gate is locked before Paramonga').toBe(true);
  expect(setup.afterParamonga).toEqual({ piedra: 'activo', canal: 'pendiente', stillLocked: true });
  expect(setup.phase, 'the work turn raised the bank').toBe('dam');
  expect(setup.atCanal, 'reaching the canal does not complete the objective').toBe('activo');
  expect(setup.openAtCanal).toBe(true);
  expect(setup.wonAtCanal, 'the mission cannot be won from the canal alone').not.toBe(true);
  expect(setup.canalVisual).toBe(true);
  expect(setup.waterVisual).toBe(true);
  expect(setup.gateVisual).toBe(true);
  expect(setup.canalHeritage).toBe('chimu_canal');
  expect(setup.chimuSite).toBe(true);

  // The player closes the gate through the field card, not through a debug API.
  await page.getByRole('button', { name: /Cerrar compuerta/ }).click();
  const closed = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.update(1 / 60, 0.02);
    document.querySelector<HTMLElement>('.ed-mission-card')?.click();
    g.update(1 / 60, 0.04);
    return {
      closed: !g.isCanalOpen(),
      canalObjective: g.mission.getObjectiveState('obj_canal') as string,
      defence: g.mission.getObjectiveState('a2_defensa') as string,
      surrender: g.mission.getObjectiveState('obj_rendicion') as string,
      won: g.mission.won as boolean | null,
    };
  });
  expect(closed.closed).toBe(true);
  expect(closed.canalObjective).toBe('completed');
  expect(closed.defence, 'closing the gate brings Chan Chan out against the bank').toBe('activo');
  expect(closed.surrender).toBe('pendiente');
  expect(closed.won).not.toBe(true);

  // Act III: once the bank is held, the army marches to Chan Chan and holds the surrender.
  const surrender = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const m = g.mission;
    m.objState.set('a2_defensa', 'completed');
    // The whole army marches: the commander is a required protect objective.
    const army = [...g.units.values()].filter((u: any) => u.owner === 0 && !u.dead) as any[];
    const placeAt = (point: { x: number; z: number }): void => {
      for (const u of army) u.pos.set(point.x, g.terrain.getHeight(point.x, point.z), point.z);
    };
    const dt = 1 / 60;
    let t = 0.1;
    for (let i = 0; i < 30; i++) {
      document.querySelector<HTMLElement>('.ed-mission-card')?.click();
      g.update(dt, t);
      t += dt;
    }
    // The surrender anchors on the mission focus (Chan Chan), not on the kit's composition anchor.
    const anchor = m.getObjectiveAnchor('obj_rendicion') as { x: number; z: number };
    const hold = { x: anchor.x, z: anchor.z };
    placeAt(hold);
    // The hold is 30 s; leave margin for the act card.
    for (let i = 0; i < Math.ceil(36 / dt) && m.getObjectiveState('obj_rendicion') !== 'completed'; i++) {
      document.querySelector<HTMLElement>('.ed-mission-card')?.click();
      placeAt(hold);
      g.update(dt, t);
      t += dt;
    }
    for (let i = 0; i < 30; i++) {
      document.querySelector<HTMLElement>('.ed-mission-card')?.click();
      g.update(dt, t);
      t += dt;
    }
    return {
      surrender: m.getObjectiveState('obj_rendicion') as string,
      won: m.won as boolean | null,
      teams: g.players.map((p: any) => p.team),
      goldsmiths: m.getObjectiveState('a4_orfebres') as string,
      layout: m.getObjectiveState('a4_trazo') as string,
      progress: m.getObjectiveProgress('obj_rendicion'),
    };
  });
  expect(surrender.surrender, JSON.stringify(surrender)).toBe('completed');
  expect(surrender.won, 'the surrender opens the Inca centre, not victory').not.toBe(true);
  expect(surrender.teams[1], 'Chan Chan capitulates into a truce').toBe(surrender.teams[0]);
  expect(surrender.goldsmiths).toBe('activo');
  expect(surrender.layout).toBe('activo');
});

test('authored campaign geography spawns its local base and features', async ({ context }) => {
  const cases = [
    { id: 'm2_chavin', river: true, decor: null, site: 'chavin_site', canal: true },
    // Three authored clay banks inside the clay ring: the huacas are built from adobe, not stone.
    { id: 'm3_moche_recuay', flats: true, decor: 'mission_decor_recuay_pashash', canal: true, quarries: 3 },
    { id: 'm4_wari', flats: true, decor: 'mission_decor_tiahuanaco_complex', canal: true, quarries: 2 },
    { id: 'm_tambotoco', flats: true, decor: null, site: 'tambotoco_site', canal: true },
    { id: 'm5_yahuar_pampa', flats: true, decor: null, site: 'chanca_site', canal: false },
    { id: 'm6_chimu_inca', flats: true, decor: null, site: 'chimu_site', canal: true },
    // Quipaipán's ground is its authored site heightfield (320 m map): no layout flats.
    { id: 'm6b_guerra_civil', decor: null, site: 'quipaipan_site', canal: false },
    { id: 'm_lima', flats: true, decor: null, site: 'lima_site', canal: false },
    { id: 'm7_tupac_amaru', flats: true, decor: null, site: 'colonial_site', canal: false },
    { id: 'm_junta_cusco', flats: true, decor: 'mission_decor_patriotas_camp', site: 'cusco_junta_site', canal: false },
    { id: 'm8_independencia', flats: true, decor: null, site: 'independence_site', canal: false },
    { id: 'm9_guerra_pacifico', flats: true, decor: null, site: 'arica_site', canal: false },
  ];
  for (const item of cases) {
    const page = await context.newPage();
    await page.goto(`/?mission=${item.id}&seed=777&fog=0&low=1&noloop=1`);
    await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission !== undefined, null, {
      timeout: 30_000,
    });
    const out = await page.evaluate(() => {
      const g = (window as unknown as { game: any }).game;
      const center = g.playerCenter(0);
      return {
        water: center ? g.terrain.isWater(center.x, center.z) : true,
        buildable: center ? g.terrain.isBuildable(center.x, center.z) : false,
        // Chavín keeps its river in the authored site heightfield, not in the ignored layout terrain.
        river: !!g.missionLayout?.terrain?.river || !!g.siteDef?.heightField?.river,
        flats: g.missionLayout?.terrain?.flats?.length ?? 0,
        decor: g.scenarioDecor?.name ?? null,
        site: g.siteDef?.id ?? null,
        canal: !!g.canalSite,
        // The authored quarries are the only resource nodes drawn larger than the scattered stone.
        quarries: [...g.resourceNodes.values()].filter((n: any) => n.scale > 1).length,
      };
    });
    expect(out.water, `${item.id} starts in water`).toBe(false);
    expect(out.buildable, `${item.id} start is not buildable`).toBe(true);
    if (item.river) expect(out.river).toBe(true);
    if (item.flats) expect(out.flats).toBeGreaterThan(0);
    if (item.decor) expect(out.decor).toBe(item.decor);
    if (item.site) expect(out.site).toBe(item.site);
    if (item.canal !== undefined) expect(out.canal).toBe(item.canal);
    if (item.quarries !== undefined) expect(out.quarries, `${item.id} authored quarries`).toBe(item.quarries);
    await page.close();
  }
});

test('m2 community opens the first mound act', async ({ page }) => {
  await page.goto('/?mission=m2_chavin&seed=777&fog=0&low=1&noloop=1&intro=0');
  await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });
  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    const anchor = g.siteAnchor as { x: number; z: number } | null;
    const unit = [...g.units.values()].find((u: any) => u.owner === 0 && !u.dead) as any;
    if (!anchor || !unit) return { anchor: false, unit: false };
    let t = 0;
    const tick = (seconds: number) => {
      const dt = 1 / 60;
      for (let i = 0; i < Math.ceil(seconds / dt) && !m.ended; i++) {
        document.querySelector('.ed-mission-card')?.remove();
        g.update(dt, t);
        t += dt;
      }
    };
    const at = (id: string) => {
      const p = m.getObjectiveAnchor(id) as { x: number; z: number } | null;
      if (p) unit.pos.set(p.x, g.terrain.getHeight(p.x, p.z), p.z);
    };
    tick(5);
    const store = m.getObjectiveAnchor('a1_deposito');
    g.spawnScriptedBuilding('mill', 0, store.x, store.z);
    tick(2);
    g.players[0].resources = { food: 2000, wood: 2000, silver: 0, stone: 2000 };
    tick(2);
    return {
      anchor: true,
      unit: true,
      depot: m.getObjectiveState('a1_deposito') as string,
      stock: m.getObjectiveState('a1_acopio') as string,
      callable: (m.callableAt('chavin_edificio_b') as { def: { id: string }; ready: boolean }[]).map((c) => ({
        id: c.def.id,
        ready: c.ready,
      })),
      phase: g.sitePhase as string,
    };
  });
  expect(out.anchor).toBe(true);
  expect(out.unit).toBe(true);
  expect(out.explore).toBe('completed');
  expect(out.depot).toBe('completed');
  expect(out.quarry).toBe('completed');
  expect(out.stock).toBe('completed');
  // The first work turn is offered from the Edificio B card once its materials are in store.
  expect(out.callable).toEqual([{ id: 'a1_monticulo', ready: true }]);
  expect(out.phase).toBe('community');
});

test('m4 network opens the southern enclave', async ({ page }) => {
  await page.goto('/?mission=m4_wari&seed=777&fog=0&low=1&noloop=1');
  await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });
  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    const dt = 1 / 60;
    let t = 0;
    const step = (seconds: number, each?: () => void): void => {
      for (let i = 0; i < Math.ceil(seconds / dt) && !m.ended; i++) {
        document.querySelector<HTMLElement>('.ed-mission-card')?.click();
        each?.();
        g.update(dt, t);
        t += dt;
      }
    };
    // Acts I–II first (played in campaign-playtest).
    for (const id of [
      'a1_andenes',
      'a1_canal',
      'a1_deposito',
      'a1_viviendas',
      'a1_talleres',
      'a1_vasijas',
      'a1_excedente',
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
    ])
      m.objState.set(id, 'completed');
    g.players[0].resources.food = 1600;
    const home = g.playerCenter(0);
    g.spawnScriptedBuilding('mill', 0, home.x, home.z + 10);
    step(2);
    const network = m.def.objectives.find((x: any) => x.id === 'a3_red');
    const nodes = network.nodes.map((n: any) => g.resolveMissionPoint(n) as { x: number; z: number });
    for (const node of nodes) g.spawnScriptedBuilding('market', 0, node.x, node.z);
    m.objState.set('a3_red', 'completed');
    step(2);
    // A capital in good order: its own centre, pots in the houses and both bonds high.
    const seat = g.resolveMissionPoint(m.def.city.provinces.seat) as { x: number; z: number };
    g.spawnScriptedBuilding('market', 0, seat.x, seat.z);
    m.objState.set('a3_sede', 'completed');
    m.objState.set('a3_vinculos', 'completed');
    step(2);
    const active = m.getObjectiveState('a3_mantener') as string;
    m.city.applySave({
      ...m.city.toSave(),
      wellbeing: 80,
      goods: [['vasijas', 10]],
      provinces: {
        bonds: [
          ['sur', 95],
          ['norte', 95],
        ],
        cargo: [],
      },
    });
    step(125);
    return {
      network: m.getObjectiveState('a3_red') as string,
      active,
      kept: m.getObjectiveState('a3_mantener') as string,
      phase: g.sitePhase,
      route: m.getObjectiveState('a4_camino') as string,
      won: m.won as boolean | null,
    };
  });
  expect(out.network).toBe('completed');
  expect(out.active).toBe('activo');
  expect(out.kept).toBe('completed');
  expect(out.phase).toBe('frontier');
  expect(out.route).toBe('activo');
  expect(out.won).toBeNull();
});

test('m9 ends on the documented fall, not on Arica resisting', async ({ page }) => {
  await page.goto('/?mission=m9_guerra_pacifico&seed=777&fog=0&low=1&noloop=1');
  await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });
  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    const centers = [...g.buildings.values()].filter(
      (b: any) => b.owner === 0 && b.kind === 'center' && !b.dead,
    ).length;
    const dismiss = () => document.querySelector<HTMLElement>('.ed-mission-card')?.click();
    const step = () => {
      g.update(1 / 60, 0);
      // Chapter cards pause the mission clock; a test that does not close them never reaches Act III.
      dismiss();
    };
    // Act I: the summons beat reveals the sappers' work turn.
    m.objState.set('a1_parlamento', 'completed');
    step();
    const minas = m.getObjectiveState('a1_minas') as string;
    m.objState.set('a1_minas', 'completed');
    step();
    // Act I also raises the eastern forts' parapets (played in campaign-playtest).
    m.objState.set('a1_piedra', 'completed');
    step();
    m.objState.set('a1_fuertes', 'completed');
    step();
    const bombardeo = m.getObjectiveState('a2_bombardeo') as string;
    const bolognesi = m.getObjectiveState('a2_bolognesi') as string;
    // Act III: the bombardment gives way to the assault and Bolognesi is credited at the transition.
    m.objState.set('a2_bombardeo', 'completed');
    step();
    // Act III raises the Morro's last line by night (played in campaign-playtest).
    m.objState.set('a3_piedra', 'completed');
    step();
    m.objState.set('a3_parapeto', 'completed');
    step();
    const asalto = m.getObjectiveState('a4_asalto') as string;
    const bolognesiCredited = m.getObjectiveState('a2_bolognesi') as string;
    // Holding the last line ends the mission: the epilogue tells the fall. The hold needs boots on the
    // marker, which is its own line now rather than the spawn.
    const lastHold = m.def.objectives.find((o: any) => o.id === 'a4_asalto')!;
    const line = m.getObjectiveAnchor('a4_asalto') as { x: number; z: number };
    let posted = 0;
    for (const u of g.units.values()) {
      if (u.owner !== 0 || u.dead || u.kind === 'worker' || posted >= (lastHold.minUnits ?? 1)) continue;
      u.pos.set(line.x, g.terrain.getHeight(line.x, line.z), line.z);
      posted++;
    }
    m.holdTimers.set('a4_asalto', lastHold.time ?? 0);
    step();
    return {
      centers,
      minas,
      bombardeo,
      bolognesi,
      asalto,
      bolognesiCredited,
      victory: m.def.victory as string,
      ended: m.ended as boolean,
      won: m.won as boolean | null,
    };
  });
  expect(out.centers).toBe(1);
  expect(out.minas).toBe('activo');
  expect(out.bombardeo).toBe('activo');
  expect(out.bolognesi).toBe('activo');
  expect(out.asalto).toBe('activo');
  expect(out.bolognesiCredited).toBe('completed');
  expect(out.victory).not.toMatch(/Arica resiste/i);
  expect(out.ended, JSON.stringify(out)).toBe(true);
  expect(out.won).toBe(true);
});

test('m9 credits Bolognesi at the act transition, not before', async ({ page }) => {
  const boot = async () => {
    await page.goto('/?mission=m9_guerra_pacifico&seed=777&fog=0&low=1&noloop=1');
    await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission !== undefined, null, {
      timeout: 30_000,
    });
  };

  // Act II: the bombardment still needs him; his death breaks the defence.
  await boot();
  const act2 = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    const step = () => {
      g.update(1 / 60, 0);
      document.querySelector<HTMLElement>('.ed-mission-card')?.click();
    };
    m.objState.set('a1_parlamento', 'completed');
    step();
    m.objState.set('a1_minas', 'completed');
    step();
    // Act I also raises the eastern forts' parapets (played in campaign-playtest).
    m.objState.set('a1_piedra', 'completed');
    step();
    m.objState.set('a1_fuertes', 'completed');
    step();
    const before = m.getObjectiveState('a2_bolognesi') as string;
    const hero = [...g.units.values()].find((u: any) => u.tag === 'bolognesi') as any;
    hero.die();
    g.update(1 / 60, 0);
    return {
      before,
      after: m.getObjectiveState('a2_bolognesi') as string,
      ended: m.ended as boolean,
      won: m.won as boolean | null,
    };
  });
  expect(act2.before).toBe('activo');
  expect(act2.after).toBe('failed');
  expect(act2.ended).toBe(true);
  expect(act2.won).toBe(false);

  // Act III: the objective is credited at the transition, so his fall no longer ends the mission.
  await boot();
  const act3 = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    const step = () => {
      g.update(1 / 60, 0);
      document.querySelector<HTMLElement>('.ed-mission-card')?.click();
    };
    m.objState.set('a1_parlamento', 'completed');
    step();
    m.objState.set('a1_minas', 'completed');
    step();
    // Act I also raises the eastern forts' parapets (played in campaign-playtest).
    m.objState.set('a1_piedra', 'completed');
    step();
    m.objState.set('a1_fuertes', 'completed');
    step();
    m.objState.set('a2_bombardeo', 'completed');
    step();
    // Act III raises the Morro's last line by night (played in campaign-playtest).
    m.objState.set('a3_piedra', 'completed');
    step();
    m.objState.set('a3_parapeto', 'completed');
    step();
    const credited = m.getObjectiveState('a2_bolognesi') as string;
    const hero = [...g.units.values()].find((u: any) => u.tag === 'bolognesi') as any;
    hero.die();
    g.update(1 / 60, 0);
    return {
      credited,
      after: m.getObjectiveState('a2_bolognesi') as string,
      asalto: m.getObjectiveState('a4_asalto') as string,
      ended: m.ended as boolean,
    };
  });
  expect(act3.credited).toBe('completed');
  expect(act3.after).toBe('completed');
  expect(act3.asalto).toBe('activo');
  expect(act3.ended).toBe(false);
});

test('m9 fails when the plaza falls before the final assault', async ({ page }) => {
  await page.goto('/?mission=m9_guerra_pacifico&seed=777&fog=0&low=1&noloop=1');
  await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });
  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    const fort = [...g.buildings.values()].find((b: any) => b.tag === 'puerto') as any;
    const before = m.getObjectiveState('obj_puerto') as string;
    fort.die();
    g.update(1 / 60, 0);
    return {
      before,
      after: m.getObjectiveState('obj_puerto') as string,
      ended: m.ended as boolean,
      won: m.won as boolean | null,
    };
  });
  expect(out.before).toBe('activo');
  expect(out.after).toBe('failed');
  expect(out.ended).toBe(true);
  expect(out.won).toBe(false);
});

test('m8 holds Junín, marches and then Ayacucho with Miller alive', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/?mission=m8_independencia&seed=777&fog=0&low=1&noloop=1&intro=0');
  await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });
  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    // The hold asks for three riders now: one scout on the marker is not a line.
    const cavalry = [...g.units.values()].filter((u: any) => u.kind === 'cavalry' && u.owner === 0 && !u.dead) as any[];
    const dismiss = () => document.querySelector<HTMLElement>('.ed-mission-card')?.click();
    const move = (x: number, z: number) => {
      for (const c of cavalry) c.pos.set(x, g.terrain.getHeight(x, z), z);
    };
    const junin = m.getObjectiveAnchor('obj_junin') as { x: number; z: number };
    const ayacucho = m.getObjectiveAnchor('obj_ayacucho') as { x: number; z: number };
    const dt = 1 / 60;
    // Act I (played in campaign-playtest): Junín is hidden until the review camp stands.
    for (const id of ['a1_viveres', 'a1_revista']) m.objState.set(id, 'completed');
    // Junín: hold the forward position for 120s.
    for (let i = 0; i < Math.ceil(125 / dt) && !m.ended; i++) {
      dismiss();
      move(junin.x, junin.z);
      for (const u of g.units.values()) if (u.owner === 0 && !u.dead) u.hp = u.maxHp;
      g.update(dt, i * dt);
    }
    const afterJunin = {
      junin: m.getObjectiveState('obj_junin'),
      marcha: m.getObjectiveState('obj_marcha'),
      ayacucho: m.getObjectiveState('obj_ayacucho'),
      won: m.won as boolean | null,
    };
    // Act II: march to the Ayacucho marker.
    const marcha = m.getObjectiveAnchor('obj_marcha') as { x: number; z: number };
    for (let i = 0; i < Math.ceil(5 / dt) && !m.ended; i++) {
      dismiss();
      move(marcha.x, marcha.z);
      for (const u of g.units.values()) if (u.owner === 0 && !u.dead) u.hp = u.maxHp;
      g.update(dt, i * dt);
    }
    // The bivouac's delivery and work turn (played in campaign-playtest) open Ayacucho.
    const lena = m.getObjectiveState('a3_lena');
    for (const id of ['a3_lena', 'a3_vivac']) m.objState.set(id, 'completed');
    for (let i = 0; i < 8; i++) {
      dismiss();
      g.update(dt, i * dt);
    }
    const afterMarcha = {
      marcha: m.getObjectiveState('obj_marcha'),
      lena,
      ayacucho: m.getObjectiveState('obj_ayacucho'),
    };
    // Act IV: hold Ayacucho for 180s.
    for (let i = 0; i < Math.ceil(185 / dt) && !m.ended; i++) {
      dismiss();
      move(ayacucho.x, ayacucho.z);
      for (const u of g.units.values()) if (u.owner === 0 && !u.dead) u.hp = u.maxHp;
      g.update(dt, i * dt);
    }
    return {
      afterJunin,
      afterMarcha,
      ayacucho: m.getObjectiveState('obj_ayacucho'),
      miller: m.getObjectiveState('obj_miller'),
      won: m.won as boolean | null,
    };
  });
  expect(out.afterJunin.junin).toBe('completed');
  expect(out.afterJunin.marcha).toBe('activo');
  expect(out.afterJunin.ayacucho).toBe('pendiente');
  expect(out.afterJunin.won).not.toBe(true);
  expect(out.afterMarcha.marcha).toBe('completed');
  expect(out.afterMarcha.lena, 'the march opens the bivouac').toBe('activo');
  expect(out.afterMarcha.ayacucho).toBe('activo');
  expect(out.ayacucho).toBe('completed');
  expect(out.miller).not.toBe('failed');
  expect(out.won).toBe(true);
});

test('m7 raises the rebellion, wins at Sangarará, lays the siege line and withdraws from Cusco', async ({ page }) => {
  await page.goto('/?mission=m7_tupac_amaru&seed=777&fog=0&low=1&noloop=1');
  await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });
  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    const step = () => {
      g.update(1 / 60, 0);
      document.querySelector<HTMLElement>('.ed-mission-card')?.click();
    };
    const states: Record<string, string> = {};
    const phases: Record<string, string> = { start: g.sitePhase };
    // Each goal opens the next: the cuartel, the provisions and their work turn, Sangarará, the siege stone
    // and its work turn, the hold, the retreat.
    const chain = [
      'a1_cuartel',
      'a1_viveres',
      'a1_acopio',
      'a2_sangarara',
      'a2_batalla',
      'a3_piedra',
      'a3_trincheras',
      'a3_sostener',
    ];
    for (const id of chain) {
      states[id] = m.getObjectiveState(id) as string;
      m.objState.set(id, 'completed');
      step();
      phases[id] = g.sitePhase;
    }
    const retirada = m.getObjectiveState('a4_retirada') as string;
    // Only reaching the departure with Túpac wins.
    const anchor = m.getObjectiveAnchor('a4_retirada') as { x: number; z: number };
    const tupac = [...g.units.values()].find((u: any) => u.tag === 'tupac_amaru') as any;
    tupac.pos.set(anchor.x, g.terrain.getHeight(anchor.x, anchor.z), anchor.z);
    step();
    return { states, phases, retirada, ended: m.ended as boolean, won: m.won as boolean | null };
  });
  const why = JSON.stringify(out);
  for (const state of Object.values(out.states)) expect(state, why).toBe('activo');
  expect(out.phases.start).toBe('alzamiento');
  expect(out.phases.a1_acopio, 'the loads are made up after the work turn').toBe('acopio');
  expect(out.phases.a2_batalla, 'the siege works start with Act III').toBe('cerco_obras');
  expect(out.phases.a3_trincheras, 'the parapets stand after the work turn').toBe('cerco');
  expect(out.retirada).toBe('activo');
  expect(out.ended, why).toBe(true);
  expect(out.won).toBe(true);
});

test('the campaign hub shows preinca progress and its four missions', async ({ page }) => {
  // legacy numeric progress migrates to the first two released missions
  await page.addInitScript(() => {
    localStorage.setItem('peru-campaign', '2');
  });
  await page.goto('/?menu=1');
  await page.waitForFunction(() => (window as unknown as { game?: unknown }).game !== undefined, null, {
    timeout: 30_000,
  });
  await page.getByRole('button', { name: /Campañas/ }).click();
  const menu = page.locator('.ed-campaign-panel');
  await expect(menu).toContainText('Culturas Preincas');
  await expect(menu).toContainText('2 / 4 misiones completadas');
  await expect(menu.getByRole('button', { name: 'Volver a jugar La Ciudad Sagrada' })).toBeVisible();
  await expect(
    menu.getByRole('button', { name: 'Volver a jugar Chavín de Huántar: la piedra y el agua' }),
  ).toBeVisible();
  await expect(menu.getByRole('button', { name: /Jugar La Ciudad Sagrada/ })).toHaveCount(0);
  await expect(menu.getByRole('button', { name: /Jugar La Ciudad de las Huacas/ })).toBeVisible();
  await expect(menu.getByRole('button', { name: /Jugar El Horizonte Medio/ })).toBeVisible();
  const inca = menu.locator('.ed-campaign-card[data-campaign="inca"]');
  await expect(inca).toBeEnabled();
  await expect(inca).toContainText('0 / 4 misiones completadas');
});

test('the launch catalogue shows four entries per campaign', async ({ page }) => {
  await page.goto('/?menu=1');
  await page.waitForFunction(() => (window as unknown as { game?: unknown }).game !== undefined, null, {
    timeout: 30_000,
  });
  await page.getByRole('button', { name: /Campañas/ }).click();
  const menu = page.locator('.ed-campaign-panel');
  const virreinato = menu.locator('.ed-campaign-card[data-campaign="virreinato"]');
  await expect(virreinato).toContainText('CAMPAÑA III DE V');
  // The Virreinato arc is fully released, so its card carries no "in development" count.
  await expect(virreinato).toContainText('Disponible');
  await expect(virreinato).toContainText('0 / 4 misiones completadas');
  await expect(virreinato).not.toContainText('en desarrollo');
  await virreinato.click();
  const rows = menu.locator('.ed-senda-mission');
  await expect(rows).toHaveCount(4);
  await expect(rows.nth(0)).toContainText('Misión 1 de 4');
  await expect(rows.nth(0)).toContainText('La Ciudad de los Reyes');
  await expect(rows.nth(1)).toContainText('Misión 2 de 4');
  await expect(rows.nth(1)).toContainText('Cusco en llamas');
  await expect(rows.nth(1)).not.toHaveClass(/planned/);
  await expect(menu.locator('.ed-senda-mission.planned')).toHaveCount(0);
  await expect(rows.nth(3)).toContainText('Misión 4 de 4');
  await expect(rows.nth(3)).toContainText('La Gran Rebelión');
});

test('the campaign hub shows each chapter completed missions from legacy progress', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('peru-campaign', '9');
  });
  await page.goto('/?menu=1');
  await page.waitForFunction(() => (window as unknown as { game?: unknown }).game !== undefined, null, {
    timeout: 30_000,
  });
  await page.getByRole('button', { name: /Campañas/ }).click();
  const menu = page.locator('.ed-campaign-panel');
  const inca = menu.locator('.ed-campaign-card[data-campaign="inca"]');
  // The legacy path's nine missions are done; two of them (Yahuar Pampa and La Guerra del Norte) belong to
  // the Inca campaign after the re-cut, so the chapter opens with 2/4 and Tambotoco still to play.
  await expect(inca).toBeEnabled();
  await expect(inca).toHaveAttribute('aria-selected', 'true');
  await expect(inca).toContainText('2 / 4 misiones completadas');
  await expect(menu.getByRole('button', { name: /Jugar Los hijos de Tambotoco/ })).toBeVisible();
  await expect(menu.getByRole('button', { name: /Volver a jugar La Guerra del Norte/ })).toBeVisible();
  await expect(menu.locator('.ed-campaign-card[data-campaign="virreinato"]')).toBeEnabled();
  await expect(menu.locator('.ed-campaign-card[data-campaign="independencia"]')).toBeEnabled();
  await expect(menu.locator('.ed-campaign-card[data-campaign="republica"]')).toBeEnabled();
  await expect(inca).not.toContainText('en desarrollo');
  // The chapter shows its four released missions in play order, with no planned entries.
  const rows = menu.locator('.ed-senda-mission');
  await expect(rows).toHaveCount(4);
  await expect(rows.nth(0)).not.toHaveClass(/planned/);
  await expect(rows.nth(0)).toContainText('Los hijos de Tambotoco');
  await expect(rows.nth(0)).toContainText('Leyenda');
  await expect(rows.nth(0)).toContainText('Misión 1 de 4');
  await expect(rows.nth(0).getByRole('button', { name: /Jugar Los hijos de Tambotoco/ })).toBeVisible();
  await expect(rows.nth(1)).toContainText('Yahuar Pampa');
  await expect(rows.nth(3)).toContainText('La Guerra Civil');
  await expect(rows.nth(3)).toContainText('Misión 4 de 4');
  await expect(menu.locator('.ed-senda-mission.planned')).toHaveCount(0);

  await menu.locator('.ed-campaign-card[data-campaign="preinca"]').click();
  await expect(menu).toContainText('4 / 4 misiones completadas');
  for (const title of [
    'La Ciudad Sagrada',
    'Chavín de Huántar: la piedra y el agua',
    'La Ciudad de las Huacas',
    'El Horizonte Medio',
  ]) {
    await expect(menu.getByRole('button', { name: `Volver a jugar ${title}` })).toBeVisible();
  }
});

test('Caral opens with a chapter card and chains into Chavín', async ({ page }) => {
  await page.goto('/?mission=m1_caral&seed=777&fog=0&low=1&cardhold=1');
  await skipMissionIntro(page);
  const briefing = page.locator('.ed-briefing');
  await expect(briefing).toBeVisible({ timeout: 30_000 });
  await briefing.getByRole('button', { name: /COMENZAR MISIÓN/ }).click();
  const card = page.locator('.ed-mission-card');
  await expect(card).toBeVisible({ timeout: 60_000 });
  await expect(card).toContainText('La Ciudad Sagrada');
  await page.evaluate(() => document.querySelector('.ed-mission-card')?.remove());
  await expect(card).toHaveCount(0);

  await page.evaluate(() => (window as unknown as { game: any }).game.showVictory(0));
  const victory = page.locator('.ed-epilogue');
  await expect(victory).toContainText('Continuar: Chavín de Huántar: la piedra y el agua');
  await victory.getByRole('button', { name: /Continuar: Chavín de Huántar: la piedra y el agua/ }).click();
  await page.waitForURL(/mission=m2_chavin/);
  // Chavín now has its own narrated intro: skip it and assert the briefing, not the cinematic.
  await skipMissionIntro(page);
  await expect(page.locator('.ed-briefing', { hasText: 'Chavín de Huántar: la piedra y el agua' })).toBeVisible({
    timeout: 30_000,
  });
  expect(await page.evaluate(() => localStorage.getItem('peru-campaign'))).toContain('m1_caral');
});

test('Wari closes the preinca chapter', async ({ page }) => {
  await page.goto('/?mission=m4_wari&seed=777&fog=0&low=1&noloop=1');
  await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });
  await page.evaluate(() => (window as unknown as { game: any }).game.showVictory(0));
  const victory = page.locator('.ed-epilogue');
  await expect(victory).toContainText('Fin de la primera campaña');
  await expect(victory.getByRole('button', { name: /Volver a campañas/ })).toBeVisible();
});

test('peaceful missions hide combat statistics and combat missions keep them', async ({ page }) => {
  for (const id of ['m1_caral', 'm2_chavin', 'm4_wari']) {
    await page.goto(`/?mission=${id}&seed=777&fog=0&low=1&noloop=1`);
    await page.waitForFunction(() => (window as unknown as { game?: unknown }).game?.mission !== undefined, null, {
      timeout: 30_000,
    });
    await page.evaluate(() => (window as unknown as { game: any }).game.showVictory(0));
    const victory = page.locator('.ed-epilogue');
    await expect(victory).not.toContainText('Bajas infligidas');
    await expect(victory.getByRole('tab', { name: 'Militar' })).toHaveCount(0);
  }

  await page.goto('/?mission=m3_moche_recuay&seed=777&fog=0&low=1&noloop=1');
  await page.waitForFunction(() => (window as unknown as { game?: unknown }).game?.mission !== undefined, null, {
    timeout: 30_000,
  });
  await page.evaluate(() => (window as unknown as { game: any }).game.showVictory(0));
  const victory = page.locator('.ed-epilogue');
  await expect(victory).toContainText('Bajas infligidas');
  await expect(victory.getByRole('tab', { name: 'Militar' })).toBeVisible();
});

test('chapter endings name the right campaign ordinal', async ({ page }) => {
  for (const [id, label] of [
    ['m6b_guerra_civil', 'Fin de la segunda campaña.'],
    ['m7_tupac_amaru', 'Fin de la tercera campaña.'],
    ['m_real_felipe', 'Fin de la cuarta campaña.'],
    ['m_brena', 'Fin de la quinta campaña.'],
  ]) {
    await page.goto(`/?mission=${id}&seed=777&fog=0&low=1&noloop=1`);
    await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission !== undefined, null, {
      timeout: 30_000,
    });
    await page.evaluate(() => (window as unknown as { game: any }).game.showVictory(0));
    const victory = page.locator('.ed-epilogue');
    await expect(victory).toContainText(label, { timeout: 15_000 });
  }
});

test('a peaceful mission briefing shows no rival side', async ({ page }) => {
  for (const mission of ['m1_caral', 'm2_chavin', 'm4_wari']) {
    // This test covers the briefing, not the cinematic: skip every mission's narrated intro
    // instead of assuming only Caral has one.
    await page.goto(`/?mission=${mission}&seed=777&fog=0&low=1&intro=0`);
    const overlay = page.locator('.ed-overlay').filter({ hasText: 'OBJETIVOS' });
    await expect(overlay).toBeVisible({ timeout: 30_000 });
    await expect(overlay).toContainText('Bandos');
    await expect(overlay).toContainText('sin enfrentamiento documentado');
  }
});

test('a bonus objective does not gate victory', async ({ page }) => {
  await page.goto('/?mission=m2_chavin&seed=777&fog=0&low=1&noloop=1');
  await page.waitForFunction(() => (window as unknown as { game?: unknown }).game !== undefined, null, {
    timeout: 30_000,
  });
  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const m = g.mission;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const save = m.toSave();
    // Every required objective is done; the optional major offering is not. The real m2 chain is covered
    // by campaign-playtest.spec.ts; this isolated check keeps the rule in the fast suite.
    m.applySave({
      ...save,
      objState: m.def.objectives.filter((o: any) => !o.optional).map((o: any) => [o.id, 'completed']),
    });
    g.update(0.1, 0);
    return {
      won: m.won as boolean | null,
      bonus: m.getObjectiveState('bonus_ofrenda_mayor') as string,
    };
  });
  expect(out.bonus).not.toBe('completed');
  expect(out.won).toBe(true);
});

test('the Ayar cast is on the board and named after the briefing', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1280, height: 720 });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?mission=m_tambotoco&seed=777&fog=0&low=1&intro=0&noloop=1');
  const briefing = page.locator('.ed-briefing');
  await briefing.waitFor({ state: 'visible', timeout: 30_000 });
  // Eight siblings: the briefing is the legend's cast list, not two generic commanders.
  await expect(briefing.locator('.ed-cmd-card')).toHaveCount(8);
  await expect(briefing.locator('.ed-cmd-card', { hasText: 'Ayar Manco' })).toBeVisible();
  // The campaign map is the backdrop: it marks the cave and draws the legend's road to the Cusco.
  await expect(page.locator('.brief-map .site-label')).toHaveText('Tambotoco');
  await expect(page.locator('.brief-map .route')).toHaveCount(1);
  await expect(page.locator('.brief-map-legend')).toContainText('Ayllus de Ayar');
  // The render becomes a framed vignette and keeps its disclaimer.
  await expect(briefing.locator('.brief-vignette figcaption')).toContainText('No es una fotografía histórica');
  // At 1280×720 the whole briefing fits without a hidden cast row.
  const box = await briefing.evaluate((el) => ({ scroll: el.scrollHeight, client: el.clientHeight }));
  expect(box.scroll, 'the briefing scrolls at 1280×720').toBeLessThanOrEqual(box.client + 1);
  await briefing.getByRole('button', { name: /COMENZAR MISIÓN/ }).click();
  await briefing.waitFor({ state: 'detached' });
  await page.waitForFunction(
    () => (window as unknown as { game?: { mission?: { started: boolean } } }).game?.mission?.started === true,
    null,
    { timeout: 30_000 },
  );
  await page.waitForFunction(
    () => !(window as unknown as { game: { isCinematicActive(): boolean } }).game.isCinematicActive(),
    null,
    { timeout: 60_000 },
  );
  const info = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const tagged = [...g.units.values()].filter((u: any) => u.owner === 0 && u.tag) as any[];
    const manco = tagged.find((u: any) => u.tag === 'manco_capac')!;
    g.selectUnits([manco.id]);
    for (let i = 0; i < 20; i++) g.update(1 / 60, i / 60);
    const heroMarkers = g.heroMarkers ? (g.heroMarkers.rings.count as number) : 0;
    const heroScale = manco.unitView?.view.group.scale.x ?? 0;
    const single = document.querySelector('#ed-desc')?.textContent ?? '';
    const singleChips = document.querySelectorAll('#ed-desc .ed-hero-chip').length;
    g.selectUnits(tagged.map((u: any) => u.id));
    for (let i = 0; i < 20; i++) g.update(1 / 60, 20 / 60 + i / 60);
    const labels = g.characterLabels ? [...g.characterLabels.labels.values()] : [];
    const chipEls = [...document.querySelectorAll('#ed-desc .ed-hero-chip')];
    const chips = chipEls.length;
    const chipTitles = chipEls.map((el) => el.getAttribute('title') ?? '');
    const desc = document.getElementById('ed-desc');
    const descFits = !!desc && desc.scrollHeight <= desc.clientHeight + 1;
    return {
      tags: tagged.map((u: any) => u.tag as string),
      labels: labels.length,
      visibleLabels: labels.filter((l: { visible: boolean }) => l.visible).length,
      single,
      singleChips,
      heroMarkers,
      heroScale,
      chips,
      chipTitles,
      descFits,
      party: document.querySelector('#ed-desc')?.textContent ?? '',
    };
  });
  expect(info.tags).toEqual(
    expect.arrayContaining([
      'manco_capac',
      'mama_huaco',
      'ayar_cachi',
      'ayar_uchu',
      'ayar_auca',
      'mama_ocllo',
      'mama_ipacura',
      'mama_raua',
    ]),
  );
  expect(info.labels).toBe(8);
  expect(info.visibleLabels, 'nameplates must show at the default zoom').toBe(8);
  expect(info.single).toContain('Ayar Manco');
  expect(info.heroMarkers).toBe(8);
  expect(info.heroScale).toBeGreaterThan(1.15);
  expect(info.single).toContain('★');
  // A box selection of the party still names its characters (not just "Soldado ×7").
  // One chip per named character, with the short name visible and the full name on the tooltip.
  expect(info.singleChips, 'a single hero keeps the plain panel').toBe(0);
  expect(info.chips).toBe(8);
  expect(info.chipTitles).toContain('Ayar Manco');
  expect(info.descFits, 'the chips and the stat block fit without a scroll').toBe(true);
  expect(info.party).toContain('Grupo ×8');
  expect(info.party).toContain('Manco');
  expect(info.party).toContain('Ocllo');
  expect(info.party).not.toContain('Personajes');
  expect(errors).toEqual([]);
});

test('the Ayar raise Killke buildings, not the generic Andean ones', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?mission=m_tambotoco&seed=777&fog=0&low=1&intro=0&noloop=1');
  const briefing = page.locator('.ed-briefing');
  await briefing.waitFor({ state: 'visible', timeout: 30_000 });
  await briefing.getByRole('button', { name: /COMENZAR MISIÓN/ }).click();
  await briefing.waitFor({ state: 'detached' });
  await page.waitForFunction(
    () => (window as unknown as { game?: { mission?: { started: boolean } } }).game?.mission?.started === true,
    null,
    { timeout: 30_000 },
  );
  const models = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const expected: Record<string, string> = {
      house: 'killke_house',
      mill: 'killke_store',
      barracks: 'killke_warrior_house',
      arsenal: 'killke_armoury',
    };
    const out: Record<string, { killke: boolean; banner: boolean; height: number }> = {};
    Object.entries(expected).forEach(([kind, name], i) => {
      const b = g.spawnScriptedBuilding(kind, 0, 150 + i * 12, 190);
      const box = new window.THREE.Box3().setFromObject(b.view.group);
      let banner = false;
      b.view.group.traverse((o: any) => {
        if (/banner|flag/i.test(o.name)) banner = true;
      });
      out[kind] = {
        killke: !!b.view.group.getObjectByName(name),
        banner,
        height: box.max.y - box.min.y,
      };
    });
    return out;
  });
  for (const [kind, model] of Object.entries(models)) {
    expect(model.killke, kind).toBe(true);
    // Families' buildings: no heraldic banner and no tower. The generic civic house stood over 3 m.
    expect(model.banner, kind).toBe(false);
    expect(model.height, kind).toBeLessThan(3);
  }
  expect(errors).toEqual([]);
});

test('the Tambotoco tutorial advances with the player actions', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?mission=m_tambotoco&seed=777&fog=0&low=1&intro=0&noloop=1');
  const briefing = page.locator('.ed-briefing');
  await briefing.waitFor({ state: 'visible', timeout: 30_000 });
  await briefing.getByRole('button', { name: /COMENZAR MISIÓN/ }).click();
  await briefing.waitFor({ state: 'detached' });
  await page.waitForFunction(
    () => (window as unknown as { game?: { mission?: { started: boolean } } }).game?.mission?.started === true,
    null,
    { timeout: 30_000 },
  );
  await page.waitForFunction(
    () => !(window as unknown as { game: { isCinematicActive(): boolean } }).game.isCinematicActive(),
    null,
    { timeout: 60_000 },
  );
  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    for (let i = 0; i < 60 * 2; i++) g.update(1 / 60, i / 60);
    const before = g.tutorial?.toSave()?.stepId ?? null;
    // Step 1 teaches moving the party; it advances when the party leaves the cave.
    const ids = [...g.units.values()].filter((u: any) => u.owner === 0 && !u.dead).map((u: any) => u.id);
    g.executeCommand(
      { kind: 'order', unitIds: ids, order: { kind: 'move', target: { x: 116, z: 224 } }, clear: true },
      false,
    );
    for (let i = 0; i < 60 * 90 && g.mission.getObjectiveState('a1_salida') !== 'completed'; i++)
      g.update(1 / 60, i / 60);
    for (let i = 0; i < 60 * 3; i++) g.update(1 / 60, 90 + i / 60);
    const save = g.tutorial?.toSave();
    return {
      before,
      step: save?.stepId ?? null,
      finished: save?.finished ?? null,
      panel: document.querySelector('#ed-tutorial')?.textContent ?? '',
    };
  });
  expect(out.before).toBe('mover');
  // Leaving the cave opens the camp: the tutorial now teaches placing the communal store.
  expect(out.step).toBe('campamento');
  expect(out.finished).toBe(false);
  expect(out.panel).toContain('Depósito comunal');
  expect(errors).toEqual([]);
});

test('the ayllu site grows through its phases', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?mission=m_tambotoco&seed=777&fog=0&low=1&intro=0&noloop=1');
  const briefing = page.locator('.ed-briefing');
  await briefing.waitFor({ state: 'visible', timeout: 30_000 });
  await briefing.getByRole('button', { name: /COMENZAR MISIÓN/ }).click();
  await briefing.waitFor({ state: 'detached' });
  await page.waitForFunction(
    () => (window as unknown as { game?: { mission?: { started: boolean } } }).game?.mission?.started === true,
    null,
    { timeout: 30_000 },
  );
  const states = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const visible = (): { name: string; visible: boolean }[] =>
      (g.aylluSite.group.children as { visible: boolean; name: string }[]).map((group) => ({
        name: group.name,
        visible: group.visible,
      }));
    const at = (phase: string) => {
      g.setSitePhase(phase);
      return visible();
    };
    const before = at('cave');
    const shrine = at('huanacaure');
    const inticancha = at('inticancha');
    const fundada = at('fundada');
    g.setSitePhase('inticancha');
    g.setSitePhase('bogus');
    let lifeCalls = 0;
    const life = g.aylluSite.updateLife.bind(g.aylluSite);
    g.aylluSite.updateLife = (...args: unknown[]) => {
      lifeCalls++;
      life(...args);
    };
    for (let i = 0; i < 60; i++) g.update(1 / 60, i / 60);
    return { before, shrine, inticancha, fundada, afterBogus: g.sitePhase, lifeCalls };
  });
  expect(states.before).toEqual([
    { name: 'ayllu_hero', visible: true },
    { name: 'ayllu:cave', visible: true },
    { name: 'ayllu:inticancha', visible: false },
    { name: 'ayllu:fundada', visible: false },
  ]);
  expect(states.shrine.map((s) => s.visible)).toEqual([true, true, false, false]);
  // Act IV only traces Inticancha; the lived-in settlement waits for the four canchas.
  expect(states.inticancha.map((s) => s.visible)).toEqual([true, true, true, false]);
  expect(states.fundada.map((s) => s.visible)).toEqual([true, true, true, true]);
  expect(states.afterBogus).toBe('inticancha');
  // The presentation tick must reach the ayllu kit, not only Caral/Chavín.
  expect(states.lifeCalls).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('Lima grows from a traced plaza through its works into the colonial city', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?mission=m_lima&seed=777&fog=0&low=1&intro=0&noloop=1');
  const briefing = page.locator('.ed-briefing');
  await briefing.waitFor({ state: 'visible', timeout: 30_000 });
  await briefing.getByRole('button', { name: /COMENZAR MISIÓN/ }).click();
  await briefing.waitFor({ state: 'detached' });
  // The game hands out the city before its kit finishes loading and baking, so a snapshot taken as soon
  // as `colonialCity` exists raced the load: the mesh count was 0 or 4 depending on the machine. A mounted
  // group means the load resolved and `bake` already ran.
  await page.waitForFunction(
    () =>
      (window as unknown as { game?: { colonialCity?: { group?: { parent?: unknown } } } }).game?.colonialCity?.group
        ?.parent != null,
    null,
    { timeout: 60_000 },
  );
  await page.waitForFunction(
    () => !(window as unknown as { game: { isCinematicActive(): boolean } }).game.isCinematicActive(),
    null,
    { timeout: 60_000 },
  );
  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const phaseGroups = (): { name: string; visible: boolean }[] =>
      (g.colonialSite.group.children as { type: string; visible: boolean; children: { name: string }[] }[])
        .filter((child) => child.type === 'Group')
        .map((group) => ({
          name: group.children[0]?.name ?? '?',
          visible: group.visible,
        }));
    // The reserved cabildo plot is a persistent mesh, not a phase group: it stays marked while the city rises.
    const reserved = (): { present: boolean; visible: boolean } => {
      const mesh = (g.colonialSite.group.children as { name: string; visible: boolean }[]).find(
        (child) => child.name === 'colonial:reserved',
      );
      return { present: mesh !== undefined, visible: mesh?.visible ?? false };
    };
    const direct = (): number => g.colonialSite.group.children.length;
    const city = (): { phase: string | null; meshes: number; assets: string[] } => ({
      phase: g.colonialCity?.currentPhase ?? null,
      meshes: g.colonialCity?.group.children[0]?.children.length ?? 0,
      assets: g.colonialCity?.standingAssets() ?? [],
    });
    const before = { phase: g.sitePhase, groups: phaseGroups(), reserved: reserved(), direct: direct(), model: city() };
    let lifeCalls = 0;
    const life = g.colonialSite.updateLife.bind(g.colonialSite);
    g.colonialSite.updateLife = (...args: unknown[]) => {
      lifeCalls++;
      life(...args);
    };
    for (let i = 0; i < 60; i++) g.update(1 / 60, i / 60);
    g.setSitePhase('obras');
    const works = { phase: g.sitePhase, groups: phaseGroups(), model: city() };
    g.setSitePhase('ciudad');
    const after = { phase: g.sitePhase, groups: phaseGroups(), reserved: reserved(), direct: direct(), model: city() };
    return { before, works, after, lifeCalls };
  });
  expect(out.before.phase).toBe('traza');
  expect(out.before.groups).toEqual([
    { name: 'colonial:traza', visible: true },
    { name: 'colonial:ciudad', visible: false },
  ]);
  // The two founding solares come from the same generated plan the game bakes, so a regeneration cannot
  // silently drift from this test.
  const founding = CITY_SKIRTS.lima_site.placements.filter((p) => !p.since).map((p) => p.asset);
  // The founding draws the packed-earth traza with its two founding blocks (twelve casonas) already
  // standing; the Plaza Mayor, its fountain and the cathedral arrive with the city.
  expect(out.before.model.phase).toBe('traza');
  expect([...out.before.model.assets].sort()).toEqual([...founding].sort());
  // The only pieces standing at `traza` are those rows, so a non-empty bake proves they were drawn, not
  // merely planned.
  expect(out.before.model.meshes).toBeGreaterThan(0);
  // Act I's work turn raises the city: the traza stays round its works, which carry no roofs yet.
  expect(out.works.groups).toEqual([
    { name: 'colonial:traza', visible: true },
    { name: 'colonial:ciudad', visible: false },
  ]);
  expect(out.works.model.assets).toEqual(
    expect.arrayContaining(['catedral_works', 'portal_works', 'casona_works', 'casona_row_works', 'patio_wall']),
  );
  expect(out.works.model.assets).not.toContain('catedral');
  expect(out.works.model.assets).not.toContain('plaza');
  expect(out.after.groups).toEqual([
    { name: 'colonial:traza', visible: false },
    { name: 'colonial:ciudad', visible: true },
  ]);
  // The reserved cabildo plot stays marked in both phases: one direct mesh beside the two phase groups.
  expect(out.before.reserved).toEqual({ present: true, visible: true });
  expect(out.after.reserved).toEqual({ present: true, visible: true });
  expect(out.before.direct).toBe(3);
  expect(out.after.direct).toBe(3);
  expect(out.after.model.phase).toBe('ciudad');
  // `m_lima` omits the kit's cabildo: the mission's own market is the cabildo the player raises.
  expect(out.after.model.assets).toEqual(expect.arrayContaining(['plaza', 'pileta', 'catedral']));
  expect(out.after.model.assets).not.toContain('catedral_works');
  expect(out.after.model.assets.length).toBeGreaterThan(out.before.model.assets.length);
  expect(out.after.model.meshes).toBeGreaterThan(out.before.model.meshes);
  expect(out.lifeCalls).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('the cave is explored with fog on and the intro is what frames it', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/?mission=m_tambotoco&seed=777&low=1&intro=0&noloop=1');
  const briefing = page.locator('.ed-briefing');
  await briefing.waitFor({ state: 'visible', timeout: 30_000 });
  await briefing.getByRole('button', { name: /COMENZAR MISIÓN/ }).click();
  await briefing.waitFor({ state: 'detached' });
  await page.waitForFunction(
    () => (window as unknown as { game?: { mission?: { started: boolean } } }).game?.mission?.started === true,
    null,
    { timeout: 30_000 },
  );
  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const opening = g.missionLayout?.opening;
    return {
      fogOn: g.settings.fogOfWar,
      explored: opening
        ? (g.fow.isExplored(opening.x * g.settings.mapSize, opening.z * g.settings.mapSize) as boolean)
        : null,
      caveExplored: g.fow.isExplored(88, 248) as boolean,
      openingHeight: g.siteDef?.openingHeight ?? null,
      baseZ: (g.missionLayout?.base.z ?? 0) * g.settings.mapSize,
      camera: g.camera.getTarget(),
    };
  });
  expect(out.fogOn).toBe(true);
  expect(out.caveExplored, 'the cave must not sit under unexplored fog').toBe(true);
  expect(out.openingHeight).toBe(30);
  // ?intro=0 skips the cave hold: the skipped intro must not leave the player parked at the cave.
  expect(out.camera.z).toBeGreaterThan(out.baseZ - 25);
});
