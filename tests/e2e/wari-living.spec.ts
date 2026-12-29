import { expect, test, type Page } from '@playwright/test';

const SHOT = process.env.SHOT;
// Two dwellings more at Conchopata and four in the capital, each quarter with its workshops.
const HOUSES = [
  [66, 214],
  [91, 230],
  [144, 170],
  [156, 170],
  [144, 182],
  [156, 182],
];
const WORKSHOPS = [
  ['institute', 93, 211],
  ['sawmill', 168, 186],
  ['smelter', 160, 198],
];

async function boot(page: Page, params = ''): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`/?mission=m4_wari&seed=900&low=1&intro=0&goals=0${params}`);
  await page.getByRole('button', { name: /COMENZAR MISIÓN/ }).click({ timeout: 60_000 });
  await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission, null, { timeout: 30_000 });
  return errors;
}

test('a dwelling of Conchopata is rebuilt over its old rooms', async ({ page }) => {
  const errors = await boot(page, '&fog=0&noloop=1');
  const step = (seconds: number) =>
    page.evaluate((seconds) => {
      const g = (window as unknown as { game: any }).game;
      for (let i = 0; i < seconds * 10; i++) g.updateHazards(0.1, i / 10);
      g.runtime.render();
      const nearby = g.homeWorks?.figureNear(0, 0, () => ({ x: 0, y: 0 })) ?? null;
      return { people: nearby !== null, works: g.homeWorks?.count ?? 0 };
    }, seconds);
  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    const { levels, builders } = g.mission.def.city.homes;
    const home = g.spawnScriptedBuilding('house', 0, 91, 230);
    g.camera.moveTo(91, 230, true);
    g.dressBuilding(home.id, levels[1].model, builders);
  });
  await expect.poll(async () => (await step(0.1)).people, { timeout: 20_000 }).toBe(true);
  await step(12);
  expect(await step(8)).toEqual({ people: false, works: 0 });
  expect(errors).toEqual([]);
});

test('the neighbours go to the canal and the workshops, and wear the ground of both quarters', async ({ page }) => {
  const errors = await boot(page, '&fog=0&noloop=1');
  await page.evaluate(
    ([houses, workshops]) => {
      const g = (window as unknown as { game: any }).game;
      g.loop.stop();
      g.mission.city.active = true;
      g.canalOpen = true;
      g.players[0].resources.food = 1000;
      for (const [x, z] of houses!) g.spawnScriptedBuilding('house', 0, x, z);
      for (const [kind, x, z] of workshops!) g.spawnScriptedBuilding(kind, 0, x, z);
      g.mission.city.update(1);
      g.updateHazards(0.1, 0);
    },
    [HOUSES, WORKSHOPS],
  );
  await page.waitForFunction(() => (window as unknown as { game: any }).game.neighbours?.ready, null, {
    timeout: 30_000,
  });
  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const units = g.units.size;
    const errands = new Set<string>();
    let jar = false;
    for (let i = 0; i < 4000; i++) {
      g.updateHazards(0.1, i / 10);
      for (const p of g.neighbours.people) {
        if (p.state === 'back' && p.errand.kind === 'water')
          jar ||= p.rig.hasState('gather') && !!p.rig.root.getObjectByName('attire_carry')?.visible;
        if (p.state !== 'there') continue;
        const { x, z } = p.rig.root.position;
        errands.add(`${x < 120 ? 'Conchopata' : 'capital'} ${p.errand.kind}`);
        if (!g.pathfinder.isWalkable(x, z)) errands.add('stuck');
      }
    }
    return {
      errands: [...errands].sort(),
      jar,
      title: g.neighbours.label.title,
      worn: g.neighbours.grounds.map((ground: any) => ground.mesh.visible),
      units: g.units.size - units,
    };
  });
  expect(out).toMatchObject({
    errands: ['Conchopata water', 'Conchopata workshop', 'capital workshop'],
    jar: true,
    title: 'Vecinos de Wari',
    worn: [true, true],
    units: 0,
  });
  expect(errors).toEqual([]);
});

test('Wari takes leave of an act before naming the next', async ({ page }) => {
  const errors = await boot(page, '&fog=0&noloop=1');
  const banner = page.locator('#ed-obj-banner');
  for (const [trigger, words, basis] of [
    ['t_a1_excedente', 'urnas enormes', 'Ochatoma'],
    ['t_a2_ofrenda', 'un templo hundido', 'Isbell'],
    ['t_a3_mantener', 'treinta kilómetros de hilo', 'interpretación'],
  ]) {
    await page.evaluate((trigger) => {
      const g = (window as unknown as { game: any }).game;
      g.loop.stop();
      const fx = g.mission.def.triggers
        .find((t: { id: string }) => t.id === trigger)
        .effects.find((e: { type: string }) => e.type === 'act');
      g.hud.showActPlaque(fx.kicker, fx.title, fx.closing);
    }, trigger);
    await expect(banner).toHaveClass(/close/, { timeout: 20_000 });
    await expect(banner).toContainText(words);
    await expect(banner).toContainText(basis);
    if (SHOT) await page.waitForTimeout(1000).then(() => page.screenshot({ path: `${SHOT}/close-${trigger}.png` }));
    await expect(banner).toHaveClass(/act/, { timeout: 15_000 });
  }
  expect(errors).toEqual([]);
});

test('the camera goes over what the player raised, and then the epilogue', async ({ page }) => {
  test.setTimeout(150_000);
  const errors = await boot(page);
  await page.evaluate(
    ([houses, workshops]) => {
      const g = (window as unknown as { game: any }).game;
      g.setSitePhase('late');
      const south = g.resolveMissionPoint(g.mission.def.city.provinces.centres[0].at);
      g.spawnScriptedBuilding('market', 0, south.x, south.z);
      for (const [x, z] of houses!) g.spawnScriptedBuilding('house', 0, x, z);
      for (const [kind, x, z] of workshops!) g.spawnScriptedBuilding(kind, 0, x, z);
      // The opening line is not the one that closes the story.
      g.hud.dialogue.lines = [];
      g.missionEnd(true);
    },
    [HOUSES, WORKSHOPS],
  );
  const words = page.locator('.ed-farewell .words.told');
  for (const [i, [place, text]] of [
    ['Conchopata', 'Levantaste 2 casas'],
    ['La capital', 'Patio a patio'],
    ['Un centro de provincia', 'patios y galerías'],
    ['Cerro Baúl', 'a la vista uno del otro'],
  ].entries()) {
    await expect(words).toContainText(place!, { timeout: 25_000 });
    await expect(words).toContainText(text!);
    if (SHOT) await page.waitForTimeout(4200).then(() => page.screenshot({ path: `${SHOT}/farewell-${i}.png` }));
  }
  await expect(page.locator('.ed-epilogue')).toBeVisible({ timeout: 25_000 });
  expect(errors).toEqual([]);
});

test('the families the drought drives out carry their bundles', async ({ page }) => {
  const errors = await boot(page, '&fog=0&noloop=1');
  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    const { leave } = g.mission.def.triggers
      .find((t: { id: string }) => t.id === 't_a3_repartir')
      .effects.find((e: { type: string }) => e.type === 'city');
    g.familyLeaves({ x: 91, z: 230 }, leave.to, leave.people);
  });
  await expect
    .poll(() =>
      page.evaluate(() => {
        const g = (window as unknown as { game: any }).game;
        return (g.leavers?.walkers ?? []).map((w: any) => !!w.rig.root.getObjectByName('attire_carry')?.visible);
      }),
    )
    .toEqual([true, true]);
  expect(errors).toEqual([]);
});

test('the works of the capital are seen: the old temple comes down and the chambers stand', async ({ page }) => {
  const errors = await boot(page, '&fog=0&noloop=1');
  const city = (js: string) =>
    page.evaluate((js) => {
      const g = (window as unknown as { game: any }).game;
      return new Function('g', js)(g);
    }, js);
  await page.waitForFunction(() => (window as unknown as { game: any }).game.workCity?.models?.size > 0, null, {
    timeout: 30_000,
  });
  const standing = (asset: string) =>
    `return g.workCity.placements.some((p) => p.asset === '${asset}' && g.workCity.stands(p))`;
  const falling = await city(`
    g.loop.stop();
    const c = g.workCity;
    c.setRising('patio_works', 0);
    const top = c.rising.fall.plane.constant;
    c.setRising('patio_works', 0.4);
    return { top, low: c.rising.fall.plane.constant };
  `);
  expect(falling.low).toBeLessThan(falling.top - 0.3);
  await city("g.setSitePhase('patio_works')");
  expect(await city(standing('sunken_temple'))).toBe(false);
  // The chambers belong to the player's own work: they stand once it is done.
  expect(await city(standing('chambers'))).toBe(false);
  await city("g.siteBuilds.add('wari_cheqo_wasi'); g.syncSiteBuilds(); g.setSitePhase('patio_groups')");
  expect(await city(standing('chambers'))).toBe(true);
  expect(errors).toEqual([]);
});

test('the tracker leads with a main goal, never with a bonus one', async ({ page }) => {
  const errors = await boot(page, '&fog=0&noloop=1');
  const lead = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    const m = g.mission;
    for (const o of m.def.objectives) m.objState.set(o.id, 'pendiente');
    const bonus = m.def.objectives.find((o: any) => o.optional && o.pos && o.kind === 'hold');
    const main = m.def.objectives.find((o: any) => !o.optional && o.kind === 'city');
    m.objState.set(bonus.id, 'activo');
    m.objState.set(main.id, 'activo');
    g.hud.refreshObjectives();
    const goal = (title: string) => title.replace(/^Acto [IVX]+ · /, '').split(':')[0];
    const row = document.querySelector('#ed-objectives .obj.focused .ttl')?.textContent ?? '';
    return { row, main: goal(main.title), bonus: goal(bonus.title) };
  });
  expect(lead.row).toContain(lead.main);
  expect(lead.row).not.toContain(lead.bonus);
  expect(errors).toEqual([]);
});

test('the line that closes the story is read before the farewell', async ({ page }) => {
  const errors = await boot(page, '&fog=0');
  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.hud.showDialogue('Voz de los Andes', 'La que cierra la historia.', 3);
    g.missionEnd(true);
  });
  await expect(page.locator('#ed-dialogue')).toContainText('La que cierra la historia.');
  await expect(page.locator('.ed-farewell')).toHaveCount(0);
  // A frame counts for at most 0.25 s of reading, so a runner without a GPU takes far longer than the line lasts.
  await expect(page.locator('.ed-farewell')).toBeVisible({ timeout: 45_000 });
  expect(errors).toEqual([]);
});
