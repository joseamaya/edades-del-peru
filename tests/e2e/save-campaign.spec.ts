import { test, expect } from '@playwright/test';

async function startMission(page: import('@playwright/test').Page): Promise<void> {
  await page.waitForFunction(() => (window as unknown as { game?: unknown }).game !== undefined, null, {
    timeout: 30_000,
  });
  const start = page.getByRole('button', { name: /COMENZAR MISIÓN/ });
  await start.waitFor({ state: 'visible', timeout: 15_000 });
  await start.click();
  await start.waitFor({ state: 'detached', timeout: 15_000 });
}

const capture = () => {
  const g = (window as unknown as { game: any }).game;
  g.loop.stop();
  const objs: Record<string, string> = {};
  for (const o of g.mission.def.objectives) objs[o.id] = g.mission.getObjectiveState(o.id);
  return { units: g.units.size, buildings: g.buildings.size, objs };
};

test('saves and loads a campaign mission', async ({ page }) => {
  await page.goto('/?mission=m1_caral&seed=777&fog=0&low=1&intro=0');
  await startMission(page);
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game?: any }).game;
      return !!g?.mission && g.units.size > 0;
    },
    null,
    { timeout: 15_000 },
  );

  const before = await page.evaluate(capture);
  await page.evaluate(() => (window as unknown as { game: any }).game.saveMatch());

  await page.goto('/?load=1');
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game?: any }).game;
      return !!g?.mission && g.units.size > 0 && g.buildings.size > 0;
    },
    null,
    { timeout: 20_000 },
  );
  const after = await page.evaluate(capture);

  expect(after.units).toBe(before.units);
  expect(after.buildings).toBe(before.buildings);
  expect(after.objs).toEqual(before.objs);
  // the briefing must not reappear on load (the mission is already running)
  await expect(page.getByRole('button', { name: /COMENZAR MISIÓN/ })).toHaveCount(0);

  // continuing must not reload the snapshot (`?load=1`) instead of the next mission
  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.settings.missionId = 'm2_chavin';
    g.resetGame();
  });
  await page.waitForURL(/mission=m2_chavin/, { timeout: 30_000 });
  expect(new URL(page.url()).searchParams.has('load')).toBe(false);
});

test('saves and loads Caral halfway through a work turn without losing or repeating materials', async ({ page }) => {
  await page.goto('/?mission=m1_caral&seed=777&fog=0&low=1&intro=0');
  await startMission(page);
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game?: any }).game;
      return !!g?.mission && g.units.size > 0;
    },
    null,
    { timeout: 20_000 },
  );
  // Every unit stays parked on the works so only the turn moves the store.
  const tick = (seconds: number) => {
    const g = (window as unknown as { game: any }).game;
    const site = g.resolveMissionPoint({ ref: 'site', dx: 0, dz: 0 });
    for (let i = 0; i < seconds * 20; i++) {
      // A middling city works at the plain pace.
      g.mission.city.wellbeing = 50;
      document.querySelector<HTMLElement>('.ed-mission-card')?.remove();
      for (const u of g.units.values()) {
        if (u.owner !== 0 || u.dead) continue;
        u.orderQueue.length = 0;
        u.pos.set(site.x, g.terrain.getHeight(site.x, site.z), site.z);
      }
      g.update(1 / 20, i / 20);
    }
  };
  const snapshot = () => {
    const g = (window as unknown as { game: any }).game;
    const m = g.mission;
    const r = g.players[0].resources;
    return {
      phase: g.sitePhase as string,
      state: m.getObjectiveState('a3_obra_relleno') as string,
      progress: Math.round(m.getObjectiveProgress('a3_obra_relleno')?.current ?? -1),
      stone: Math.round(r.stone),
      wood: Math.round(r.wood),
    };
  };
  const before = await page.evaluate(
    ({ tick: tickSrc, snap }) => {
      const g = (window as unknown as { game: any }).game;
      g.loop.stop();
      if (g.getPaused()) g.togglePause();
      const m = g.mission;
      // The provisioning and the first turn are done; the shicra fill is under way with its materials in store.
      for (const id of ['a1_pesca', 'a1_vivienda', 'a1_valle', 'a2_campos', 'a2_canal', 'a2_troje', 'a2_redes']) {
        m.objState.set(id, 'completed');
      }
      m.objState.set('a2_excedente', 'completed');
      m.update(0.1, 0);
      m.objState.set('a3_acopio', 'completed');
      // The shicra fill needs its technique.
      g.players[0].techs.add('caral_shicras');
      m.objState.set('a3_shicras', 'completed');
      m.update(0.1, 0);
      m.objState.set('a3_obra_terreno', 'completed');
      m.update(0.1, 0);
      const c = g.playerCenter(0);
      g.spawnScriptedBuilding('mill', 0, c.x + 6, c.z);
      Object.assign(g.players[0].resources, { stone: 60, wood: 120, food: 300 });
      new Function(`return (${tickSrc})`)()(10);
      const out = new Function(`return (${snap})`)()();
      g.saveMatch();
      return out;
    },
    { tick: tick.toString(), snap: snapshot.toString() },
  );
  expect(before.phase).toBe('foundation');
  expect(before.state).toBe('activo');
  expect(before.progress).toBe(10);
  expect(before.wood).toBe(60);
  expect(before.stone).toBe(30);

  await page.goto('/?load=1');
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game?: any }).game;
      return !!g?.mission && g.units.size > 0;
    },
    null,
    { timeout: 20_000 },
  );
  const after = await page.evaluate(
    ({ tick: tickSrc, snap }) => {
      const g = (window as unknown as { game: any }).game;
      g.loop.stop();
      if (g.getPaused()) g.togglePause();
      const take = new Function(`return (${snap})`)();
      const loaded = take();
      new Function(`return (${tickSrc})`)()(11);
      return { loaded, done: take() };
    },
    { tick: tick.toString(), snap: snapshot.toString() },
  );
  expect(after.loaded).toEqual(before);
  // The rest of the turn takes only the other half of the materials, and the fill stands.
  expect(after.done.state).toBe('completed');
  expect(after.done.phase).toBe('fill');
  expect(after.done.wood).toBe(0);
  expect(after.done.stone).toBe(0);
});

test('saves and loads the Chavín work turn, canal and site phase', async ({ page }) => {
  await page.goto('/?mission=m2_chavin&seed=900&fog=0&low=1&intro=0');
  await startMission(page);
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game?: any }).game;
      return !!g?.mission && g.units.size > 0;
    },
    null,
    { timeout: 20_000 },
  );
  const before = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    const anchor = g.siteAnchor as { x: number; z: number };
    const worker = [...g.units.values()].find((u: any) => u.owner === 0 && u.kind === 'worker' && !u.dead) as any;
    let point = anchor;
    const place = () => worker.pos.set(point.x, g.terrain.getHeight(point.x, point.z), point.z);
    place();
    let t = 0;
    const tick = (seconds: number) => {
      const dt = 1 / 60;
      for (let i = 0; i < Math.ceil(seconds / dt) && !m.ended; i++) {
        document.querySelector('.ed-mission-card')?.remove();
        place();
        g.update(dt, t);
        t += dt;
      }
    };
    const at = (id: string) => {
      const p = m.getObjectiveAnchor(id) as { x: number; z: number } | null;
      if (p) {
        point = p;
        place();
      }
    };
    tick(5);
    const store = m.getObjectiveAnchor('a1_deposito');
    g.spawnScriptedBuilding('mill', 0, store.x, store.z);
    tick(2);
    g.players[0].resources = { food: 1000, wood: 1000, silver: 0, stone: 1000 };
    tick(2);
    at('a1_monticulo');
    m.activateObjective('a1_monticulo');
    tick(5);
    // The gate is part of the saved world once its Act II objective is under way.
    m.objState.set('a2_canal', 'activo');
    g.canalOpen = true;
    g.updateCanalVisual();
    g.saveMatch();
    return {
      phase: g.sitePhase as string,
      work: m.getObjectiveProgress('a1_monticulo'),
      workState: m.getObjectiveState('a1_monticulo') as string,
      tutorialStep: g.tutorial?.toSave().stepId ?? null,
      canal: g.isCanalOpen(),
      stone: Math.round(g.players[0].resources.stone),
    };
  });
  expect(before.phase).toBe('community');
  expect(before.work?.current).toBeGreaterThan(3);
  expect(before.work?.current).toBeLessThan(7);
  expect(before.workState).toBe('activo');
  expect(before.tutorialStep).not.toBeNull();
  expect(before.canal).toBe(true);

  await page.goto('/?load=1');
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game?: any }).game;
      return !!g?.mission && g.units.size > 0;
    },
    null,
    { timeout: 20_000 },
  );
  const after = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    return {
      phase: g.sitePhase as string,
      work: g.mission.getObjectiveProgress('a1_monticulo'),
      workState: g.mission.getObjectiveState('a1_monticulo') as string,
      tutorialStep: g.tutorial?.toSave().stepId ?? null,
      canal: g.isCanalOpen(),
      stone: Math.round(g.players[0].resources.stone),
    };
  });
  expect(after.phase).toBe(before.phase);
  expect(after.work?.target).toBe(before.work?.target);
  expect(after.work?.current ?? 0).toBeCloseTo(before.work?.current ?? 0, 0);
  expect(after.workState).toBe(before.workState);
  expect(after.tutorialStep).toBe(before.tutorialStep);
  expect(after.canal).toBe(before.canal);
  expect(after.stone).toBe(before.stone);
});

test('saves and loads the Moche canal, adobe work turn and site phase', async ({ page }) => {
  await page.goto('/?mission=m3_moche_recuay&seed=400&fog=0&low=1&intro=0');
  await startMission(page);
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game?: any }).game;
      return !!g?.mission && g.units.size > 0;
    },
    null,
    { timeout: 20_000 },
  );
  const before = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    g.toggleCanal();
    g.update(1 / 60, 0);
    // Acts I are played in campaign-playtest: land the save in the Luna's first adobe turn.
    for (const id of ['a1_turno_comunidad', 'a1_deposito', 'a2_acopio', 'a2_lluvia'])
      g.mission.objState.set(id, 'completed');
    // The network's branch gate is part of the saved state too: the community had the first turn.
    g.toggleCanalBranch(0);
    g.setSitePhase('adobe_yard');
    g.players[0].resources = { food: 2000, wood: 2000, silver: 0, stone: 2000 };
    const base = g.playerCenter(0) as { x: number; z: number };
    g.spawnScriptedBuilding('mill', 0, base.x + 8, base.z + 6);
    const work = g.resolveMissionPoint(g.mission.def.objectives.find((o: any) => o.id === 'a2_luna_nuevo').pos) as {
      x: number;
      z: number;
    };
    g.mission.activateObjective('a2_luna_nuevo');
    const workers = [...g.units.values()]
      .filter((u: any) => u.owner === 0 && !u.dead && u.kind === 'worker')
      .slice(0, 4) as any[];
    const dt = 1 / 60;
    let t = 0;
    for (let i = 0; i < Math.ceil(8 / dt); i++) {
      for (const w of workers) {
        w.clearOrders();
        w.pos.set(work.x, g.terrain.getHeight(work.x, work.z), work.z);
      }
      g.update(dt, t);
      t += dt;
    }
    g.saveMatch();
    return {
      canal: g.isCanalOpen(),
      branch: g.isCanalOpen(0),
      work: g.mission.getObjectiveProgress('a2_luna_nuevo'),
      tutorialStep: g.tutorial?.toSave().stepId ?? null,
      phase: g.sitePhase,
    };
  });
  expect(before.canal).toBe(true);
  expect(before.branch).toBe(true);
  expect(before.work?.current).toBeGreaterThan(0);
  // The Templo Viejo is filled as the work begins.
  expect(before.phase).toBe('new_temple_fill');
  expect(before.tutorialStep).not.toBeNull();

  await page.goto('/?load=1');
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game?: any }).game;
      return !!g?.mission && g.units.size > 0;
    },
    null,
    { timeout: 20_000 },
  );
  const after = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    return {
      canal: g.isCanalOpen(),
      branch: g.isCanalOpen(0),
      work: g.mission.getObjectiveProgress('a2_luna_nuevo'),
      tutorialStep: g.tutorial?.toSave().stepId ?? null,
      phase: g.sitePhase,
    };
  });
  expect(after).toEqual(before);
});

test('saves and loads the Wari network, its bonds and a loaded caravan', async ({ page }) => {
  await page.goto('/?mission=m4_wari&seed=777&fog=0&low=1&intro=0');
  await startMission(page);
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game?: any }).game;
      return !!g?.mission && g.units.size > 0;
    },
    null,
    { timeout: 20_000 },
  );
  const before = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    const dt = 1 / 60;
    let t = 0;
    const step = (seconds: number): void => {
      for (let i = 0; i < Math.ceil(seconds / dt); i++) {
        document.querySelector<HTMLElement>('.ed-mission-card')?.click();
        g.update(dt, t);
        t += dt;
      }
    };
    // Acts I–II are played in campaign-playtest: mark them done so the save lands in the network.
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
    g.players[0].resources.food = 900;
    const home = g.playerCenter(0);
    g.spawnScriptedBuilding('mill', 0, home.x, home.z + 10);
    step(2);
    const network = m.def.objectives.find((o: any) => o.id === 'a3_red');
    const nodes = network.nodes.map((n: any) => g.resolveMissionPoint(n) as { x: number; z: number });
    for (const node of nodes) g.spawnScriptedBuilding('market', 0, node.x, node.z);
    m.objState.set('a3_red', 'completed');
    step(2);
    // A capital in good order: its own centre, pots in the houses and both bonds high.
    const seat = g.resolveMissionPoint(m.def.city.provinces.seat) as { x: number; z: number };
    g.spawnScriptedBuilding('market', 0, seat.x, seat.z);
    m.objState.set('a3_sede', 'completed');
    m.objState.set('a3_vinculos', 'completed');
    m.city.applySave({
      ...m.city.toSave(),
      active: true,
      wellbeing: 80,
      goods: [
        ['vasijas', 10],
        ['tunicas', 8],
      ],
      provinces: {
        bonds: [
          ['sur', 70],
          ['norte', 80],
        ],
        cargo: [],
      },
    });
    // A caravan takes the road loaded and the minute through the drought starts to count: both must round-trip.
    g.spawnScriptedUnit('caravan', 0, seat.x + 5, seat.z + 5);
    m.objState.set('a3_mantener', 'activo');
    step(10);
    g.saveMatch();
    return {
      provinces: m.city.toSave().provinces,
      mantener: m.getObjectiveProgress('a3_mantener'),
      tutorialStep: g.tutorial?.toSave().stepId ?? null,
      roads: g.settlements.filter((s: any) => s.group?.name?.startsWith('mission-roads')).length,
      phase: g.sitePhase,
    };
  });
  expect(before.provinces.cargo).toHaveLength(1);
  expect(before.mantener?.current).toBeGreaterThan(0);
  expect(before.phase).toBe('in_use');
  expect(before.tutorialStep).not.toBeNull();

  await page.goto('/?load=1');
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game?: any }).game;
      return !!g?.mission && g.units.size > 0;
    },
    null,
    { timeout: 20_000 },
  );
  const after = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    const m = g.mission;
    return {
      provinces: m.city.toSave().provinces,
      mantener: m.getObjectiveProgress('a3_mantener'),
      tutorialStep: g.tutorial?.toSave().stepId ?? null,
      roads: g.settlements.filter((s: any) => s.group?.name?.startsWith('mission-roads')).length,
      phase: g.sitePhase,
    };
  });
  expect(after).toEqual(before);
});

test('saves and loads m9 during the bombardment', async ({ page }) => {
  await page.goto('/?mission=m9_guerra_pacifico&seed=777&fog=0&low=1&intro=0');
  await startMission(page);
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game?: any }).game;
      return !!g?.mission && g.units.size > 0;
    },
    null,
    { timeout: 20_000 },
  );
  const before = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    const dt = 1 / 60;
    let t = 0;
    const step = () => {
      g.update(dt, t);
      t += dt;
      document.querySelector<HTMLElement>('.ed-mission-card')?.click();
    };
    // Act I -> Act II: the summons, the mines and the eastern forts' parapets, then the bombardment hold and
    // Bolognesi's guard become active.
    for (const id of ['a1_parlamento', 'a1_minas', 'a1_piedra', 'a1_fuertes']) {
      m.objState.set(id, 'completed');
      step();
    }
    // The hold counts a crew on the cuartel line, not the garrison's start south of the base: post three
    // soldiers there so the saved state carries real progress.
    const line = m.getObjectiveAnchor('a2_bombardeo') as { x: number; z: number };
    const minUnits = m.def.objectives.find((o: any) => o.id === 'a2_bombardeo')?.minUnits ?? 3;
    const crew: any[] = [];
    for (const u of g.units.values()) {
      if (u.owner !== 0 || u.dead || u.kind === 'worker' || crew.length >= minUnits + 2) continue;
      crew.push(u);
    }
    // Keep the crew pinned for the fixture: a teleport alone walks back to the spawn, and one stray step
    // out of the radius resets the hold. Two spare over `minUnits` cover the count.
    for (let i = 0; i < Math.ceil(6 / dt) && !m.ended; i++) {
      for (const u of crew) {
        u.orderQueue.length = 0;
        u.pos.set(line.x, g.terrain.getHeight(line.x, line.z), line.z);
      }
      step();
    }
    g.saveMatch();
    return {
      state: m.getObjectiveState('a2_bombardeo'),
      bolognesi: m.getObjectiveState('a2_bolognesi'),
      hold: m.getObjectiveProgress('a2_bombardeo'),
      tutorialStep: g.tutorial?.toSave().stepId ?? null,
    };
  });
  expect(before.state).toBe('activo');
  expect(before.bolognesi).toBe('activo');
  expect(before.hold?.current ?? 0).toBeGreaterThan(0);

  await page.goto('/?load=1');
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game?: any }).game;
      return !!g?.mission && g.units.size > 0;
    },
    null,
    { timeout: 20_000 },
  );
  const after = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    return {
      state: g.mission.getObjectiveState('a2_bombardeo'),
      bolognesi: g.mission.getObjectiveState('a2_bolognesi'),
      hold: g.mission.getObjectiveProgress('a2_bombardeo'),
      tutorialStep: g.tutorial?.toSave().stepId ?? null,
    };
  });
  expect(after).toEqual(before);
});

test('saves and loads m7 during the Sangarará hold', async ({ page }) => {
  await page.goto('/?mission=m7_tupac_amaru&seed=777&fog=0&low=1&intro=0');
  await startMission(page);
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game?: any }).game;
      return !!g?.mission && g.units.size > 0;
    },
    null,
    { timeout: 20_000 },
  );
  const before = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    const dt = 1 / 60;
    let t = 0;
    const step = () => {
      g.update(dt, t);
      t += dt;
      document.querySelector<HTMLElement>('.ed-mission-card')?.click();
    };
    // Act I (the cuartel, the provisions and their work turn) -> Sangarará: the hold and its waves become active.
    for (const id of ['a1_cuartel', 'a1_viveres', 'a1_acopio']) {
      m.objState.set(id, 'completed');
      step();
    }
    m.objState.set('a2_sangarara', 'completed');
    step();
    const anchor = m.getObjectiveAnchor('a2_batalla') as { x: number; z: number };
    for (const u of [...g.units.values()].filter((u: any) => u.owner === 0 && !u.dead && u.kind !== 'worker')) {
      u.pos.set(anchor.x, g.terrain.getHeight(anchor.x, anchor.z), anchor.z);
    }
    for (let i = 0; i < Math.ceil(5 / dt) && !m.ended; i++) step();
    g.saveMatch();
    return {
      phase: g.sitePhase,
      sangarara: m.getObjectiveState('a2_sangarara'),
      batalla: m.getObjectiveState('a2_batalla'),
      hold: m.getObjectiveProgress('a2_batalla'),
      tutorialStep: g.tutorial?.toSave().stepId ?? null,
    };
  });
  expect(before.phase, 'the loads made up at Tungasuca survive the save').toBe('acopio');
  expect(before.sangarara).toBe('completed');
  expect(before.batalla).toBe('activo');
  expect(before.hold?.current ?? 0).toBeGreaterThan(0);

  await page.goto('/?load=1');
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game?: any }).game;
      return !!g?.mission && g.units.size > 0;
    },
    null,
    { timeout: 20_000 },
  );
  const after = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    return {
      phase: g.sitePhase,
      sangarara: g.mission.getObjectiveState('a2_sangarara'),
      batalla: g.mission.getObjectiveState('a2_batalla'),
      hold: g.mission.getObjectiveProgress('a2_batalla'),
      tutorialStep: g.tutorial?.toSave().stepId ?? null,
    };
  });
  expect(after).toEqual(before);
});

test('saves and loads Tambotoco while the canchas of Inticancha go up', async ({ page }) => {
  await page.goto('/?mission=m_tambotoco&seed=777&fog=0&low=1&intro=0');
  await startMission(page);
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game?: any }).game;
      return !!g?.mission && g.units.size > 0;
    },
    null,
    { timeout: 20_000 },
  );
  const before = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    g.setSitePhase('inticancha');
    if (g.sitePhase !== 'inticancha') return { phase: g.sitePhase };
    const m = g.mission;
    // Everything before the canchas is behind, whichever branch it took.
    const canchas = m.def.objectives.findIndex((o: any) => o.id === 'a5_quinti');
    for (const o of m.def.objectives.slice(0, canchas)) if (o.id !== 'a1_manco') m.objState.set(o.id, 'completed');
    m.objState.set('a5_quinti', 'activo');
    const dt = 1 / 60;
    let t = 0;
    for (let i = 0; i < Math.ceil(2 / dt) && !g.mission.ended; i++) {
      document.querySelector<HTMLElement>('.ed-mission-card')?.click();
      g.update(dt, t);
      t += dt;
    }
    const heroes = [...g.units.values()]
      .filter((u: any) => u.tag)
      .map((u: any) => ({ tag: u.tag, gender: u.gender, variant: u.unitView?.rig?.variantId ?? null }))
      .sort((a: any, b: any) => a.tag.localeCompare(b.tag));
    g.saveMatch();
    return {
      phase: g.sitePhase,
      timer: g.mission.timer,
      heroes,
      heritage: g.getVisitedHeritage(),
      canchas: g.mission.getObjectiveProgress('a5_quinti'),
      objectives: Object.fromEntries(
        g.mission.def.objectives.map((o: any) => [o.id, g.mission.getObjectiveState(o.id)]),
      ),
      tutorialStep: g.tutorial?.toSave().stepId ?? null,
    };
  });
  expect(before.phase).toBe('inticancha');
  expect(before.tutorialStep).not.toBeNull();
  expect(before.objectives.a5_acopio).toBe('completed');
  expect(before.objectives.a5_quinti).toBe('activo');
  expect(before.canchas?.current).toBe(0);

  await page.goto('/?load=1');
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game?: any }).game;
      return !!g?.mission && g.units.size > 0;
    },
    null,
    { timeout: 20_000 },
  );
  const after = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    const heroes = [...g.units.values()]
      .filter((u: any) => u.tag)
      .map((u: any) => ({ tag: u.tag, gender: u.gender, variant: u.unitView?.rig?.variantId ?? null }))
      .sort((a: any, b: any) => a.tag.localeCompare(b.tag));
    return {
      phase: g.sitePhase,
      timer: g.mission.timer,
      heroes,
      heritage: g.getVisitedHeritage(),
      canchas: g.mission.getObjectiveProgress('a5_quinti'),
      objectives: Object.fromEntries(
        g.mission.def.objectives.map((o: any) => [o.id, g.mission.getObjectiveState(o.id)]),
      ),
      tutorialStep: g.tutorial?.toSave().stepId ?? null,
    };
  });
  expect(after).toEqual(before);
});

test('saves and loads Lima during the ciudad siege', async ({ page }) => {
  await page.goto('/?mission=m_lima&seed=777&fog=0&low=1&intro=0');
  await startMission(page);
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game?: any }).game;
      return !!g?.mission && g.units.size > 0;
    },
    null,
    { timeout: 20_000 },
  );
  const before = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    g.setSitePhase('ciudad');
    if (g.sitePhase !== 'ciudad') return { phase: g.sitePhase, setup: false };
    const m = g.mission;
    for (const id of ['a1_traza', 'a1_solares', 'a1_cabildo', 'a2_madera', 'a2_piedra', 'a2_obra'])
      m.objState.set(id, 'completed');
    m.objState.set('a3_cerco', 'activo');
    const anchor = m.getObjectiveAnchor('a3_cerco') as { x: number; z: number };
    for (const u of [...g.units.values()].filter((u: any) => u.owner === 0 && !u.dead && u.kind !== 'worker')) {
      u.pos.set(anchor.x, g.terrain.getHeight(anchor.x, anchor.z), anchor.z);
    }
    const dt = 1 / 60;
    let t = 0;
    for (let i = 0; i < Math.ceil(5 / dt) && !g.mission.ended; i++) {
      document.querySelector<HTMLElement>('.ed-mission-card')?.click();
      g.update(dt, t);
      t += dt;
    }
    g.saveMatch();
    return {
      phase: g.sitePhase,
      timer: g.mission.timer,
      cerco: g.mission.getObjectiveProgress('a3_cerco'),
      objectives: Object.fromEntries(
        g.mission.def.objectives.map((o: any) => [o.id, g.mission.getObjectiveState(o.id)]),
      ),
      tutorialStep: g.tutorial?.toSave().stepId ?? null,
    };
  });
  expect(before.phase).toBe('ciudad');
  expect(before.tutorialStep).not.toBeNull();
  expect(before.objectives.a3_cerco).toBe('activo');
  expect(before.cerco?.current ?? 0).toBeGreaterThan(0);

  await page.goto('/?load=1');
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game?: any }).game;
      return !!g?.mission && g.units.size > 0;
    },
    null,
    { timeout: 20_000 },
  );
  const after = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    return {
      phase: g.sitePhase,
      timer: g.mission.timer,
      cerco: g.mission.getObjectiveProgress('a3_cerco'),
      objectives: Object.fromEntries(
        g.mission.def.objectives.map((o: any) => [o.id, g.mission.getObjectiveState(o.id)]),
      ),
      tutorialStep: g.tutorial?.toSave().stepId ?? null,
    };
  });
  expect(after).toEqual(before);
});

test('saves and loads La Junta during the Apacheta hold', async ({ page }) => {
  await page.goto('/?mission=m_junta_cusco&seed=777&fog=0&low=1&intro=0');
  await startMission(page);
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game?: any }).game;
      return !!g?.mission && g.units.size > 0;
    },
    null,
    { timeout: 20_000 },
  );
  const before = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    const dt = 1 / 60;
    let t = 0;
    const step = () => {
      g.update(dt, t);
      t += dt;
      document.querySelector<HTMLElement>('.ed-mission-card')?.click();
    };
    // Act I -> Act II: the Apacheta hold and its wave become active.
    m.objState.set('a1_cabildo', 'completed');
    step();
    m.objState.set('a1_cuartel', 'completed');
    step();
    m.objState.set('a1_viveres', 'completed');
    step();
    m.objState.set('a1_expedicion', 'completed');
    step();
    m.objState.set('a2_apacheta', 'completed');
    step();
    const anchor = m.getObjectiveAnchor('a2_batalla') as { x: number; z: number };
    for (const u of [...g.units.values()].filter((u: any) => u.owner === 0 && !u.dead && u.kind !== 'worker')) {
      u.pos.set(anchor.x, g.terrain.getHeight(anchor.x, anchor.z), anchor.z);
    }
    for (let i = 0; i < Math.ceil(5 / dt) && !m.ended; i++) step();
    g.saveMatch();
    return {
      apacheta: m.getObjectiveState('a2_batalla'),
      hold: m.getObjectiveProgress('a2_batalla'),
      pumacahua: m.getObjectiveState('a3_pumacahua'),
      tutorialStep: g.tutorial?.toSave().stepId ?? null,
    };
  });
  expect(before.apacheta).toBe('activo');
  expect(before.hold?.current ?? 0).toBeGreaterThan(0);

  await page.goto('/?load=1');
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game?: any }).game;
      return !!g?.mission && g.units.size > 0;
    },
    null,
    { timeout: 20_000 },
  );
  const after = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    return {
      apacheta: g.mission.getObjectiveState('a2_batalla'),
      hold: g.mission.getObjectiveProgress('a2_batalla'),
      pumacahua: g.mission.getObjectiveState('a3_pumacahua'),
      tutorialStep: g.tutorial?.toSave().stepId ?? null,
    };
  });
  expect(after).toEqual(before);
});

test('saves and loads La Junta during the Umachiri resistance, behind the finished battery', async ({ page }) => {
  await page.goto('/?mission=m_junta_cusco&seed=777&fog=0&low=1&intro=0');
  await startMission(page);
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game?: any }).game;
      return !!g?.mission && g.units.size > 0;
    },
    null,
    { timeout: 20_000 },
  );
  const before = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    const dt = 1 / 60;
    let t = 0;
    const step = () => {
      g.update(dt, t);
      t += dt;
      document.querySelector<HTMLElement>('.ed-mission-card')?.click();
    };
    // Act IV: the battery stands on the Llalli and the resistance hold becomes active.
    for (const id of [
      'a1_cabildo',
      'a1_cuartel',
      'a1_viveres',
      'a1_expedicion',
      'a2_apacheta',
      'a2_batalla',
      'a3_piedra',
      'a3_bateria',
    ]) {
      m.objState.set(id, 'completed');
      step();
    }
    const anchor = m.getObjectiveAnchor('a4_resistir') as { x: number; z: number };
    for (const u of [...g.units.values()].filter((u: any) => u.owner === 0 && !u.dead && u.kind !== 'worker')) {
      u.pos.set(anchor.x, g.terrain.getHeight(anchor.x, anchor.z), anchor.z);
    }
    for (let i = 0; i < Math.ceil(5 / dt) && !m.ended; i++) step();
    g.saveMatch();
    return {
      resistir: m.getObjectiveProgress('a4_resistir'),
      timer: m.timer,
      phase: g.sitePhase,
      pumacahua: m.getObjectiveState('a3_pumacahua'),
      objectives: Object.fromEntries(m.def.objectives.map((o: any) => [o.id, m.getObjectiveState(o.id)])),
      tutorialStep: g.tutorial?.toSave().stepId ?? null,
    };
  });
  expect(before.objectives.a4_resistir).toBe('activo');
  expect(before.phase).toBe('bateria');
  expect(before.resistir?.current ?? 0).toBeGreaterThan(0);

  await page.goto('/?load=1');
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game?: any }).game;
      return !!g?.mission && g.units.size > 0;
    },
    null,
    { timeout: 20_000 },
  );
  const after = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    return {
      resistir: g.mission.getObjectiveProgress('a4_resistir'),
      timer: g.mission.timer,
      phase: g.sitePhase,
      pumacahua: g.mission.getObjectiveState('a3_pumacahua'),
      objectives: Object.fromEntries(
        g.mission.def.objectives.map((o: any) => [o.id, g.mission.getObjectiveState(o.id)]),
      ),
      tutorialStep: g.tutorial?.toSave().stepId ?? null,
    };
  });
  expect(after).toEqual(before);
});

test('saves and loads m5 during the House of the Sun rebuild', async ({ page }) => {
  await page.goto('/?mission=m5_yahuar_pampa&seed=777&fog=0&low=1&intro=0');
  await startMission(page);
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game?: any }).game;
      return !!g?.mission && g.units.size > 0;
    },
    null,
    { timeout: 20_000 },
  );
  const snapshot = () => {
    const g = (window as unknown as { game: any }).game;
    return {
      phase: g.sitePhase as string,
      teams: g.players.map((p: any) => p.team),
      borla: g.mission.getObjectiveState('a5_borla'),
      deposito: g.mission.getObjectiveState('a5_deposito'),
      acopio: g.mission.getObjectiveState('a5_acopio'),
      muros: g.mission.getObjectiveState('a5_muros'),
      progress: g.mission.getObjectiveProgress('a5_muros'),
      resources: { ...g.players[0].resources },
      cusi: g.mission.getObjectiveState('obj_cusi'),
      tutorialStep: g.tutorial?.toSave().stepId ?? null,
    };
  };
  const before = await page.evaluate((snap) => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    // Acts I–IV (the pircas, the defence, the image, Ichupampa) are played in campaign-playtest: mark them done so
    // the save lands in Act V, after the old Inticancha came down and with the Chancas integrated.
    for (const id of [
      'a1_carmenca',
      'a1_plazo',
      'a1_esperar',
      'a1_alarma',
      'a2_paso_oeste',
      'a2_paso_sur',
      'obj_defend',
      'a2_oeste',
      'a2_sur',
      'a3_carga',
      'a3_imagen',
      'a3_huida',
      'a3_persigue',
      'a4_marcha',
      'obj_kill',
      'a4_ruta',
      'a5_despojos',
      'a5_pisa',
      'a5_seguir',
      'a5_retorno',
    ])
      g.mission.objState.set(id, 'completed');
    const dt = 1 / 60;
    let t = 0;
    const run = (seconds: number) => {
      for (let i = 0; i < Math.ceil(seconds / dt) && !g.mission.ended; i++) {
        document.querySelector<HTMLElement>('.ed-mission-card')?.click();
        g.update(dt, t);
        t += dt;
      }
    };
    run(2);
    g.mission.objState.set('a5_borla', 'completed');
    run(3);
    g.mission.objState.set('a5_deposito', 'completed');
    run(2);
    // Materials hauled to the depot before the works start.
    Object.assign(g.players[0].resources, { stone: 260, wood: 90, food: 220 });
    g.mission.objState.set('a5_acopio', 'completed');
    run(2);
    g.mission.activateObjective('a5_muros');
    run(2);
    g.mission.holdTimers.set('a5_muros', 10);
    g.saveMatch();
    return new Function(`return (${snap})()`)();
  }, snapshot.toString());
  expect(before.phase).toBe('acopio');
  expect(before.borla).toBe('completed');
  expect(before.deposito).toBe('completed');
  expect(before.acopio).toBe('completed');
  expect(before.muros).toBe('activo');
  expect(before.progress?.current ?? 0).toBeGreaterThan(0);
  expect(before.resources.stone).toBe(260);
  expect(before.teams[1], 'the Chancas joined the Inca').toBe(before.teams[0]);

  await page.goto('/?load=1');
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game?: any }).game;
      return !!g?.mission && g.units.size > 0;
    },
    null,
    { timeout: 20_000 },
  );
  const after = await page.evaluate((snap) => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    return new Function(`return (${snap})()`)();
  }, snapshot.toString());
  expect(after).toEqual(before);
});

test('saves and loads m6 while the lord of Chimu bows before the prince', async ({ page }) => {
  await page.goto('/?mission=m6_chimu_inca&seed=777&fog=0&low=1&intro=0');
  await startMission(page);
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game?: any }).game;
      return !!g?.mission && g.units.size > 0;
    },
    null,
    { timeout: 20_000 },
  );
  const snapshot = () => {
    const g = (window as unknown as { game: any }).game;
    const lord = [...g.units.values()].find((u: any) => u.tag === 'minchancaman') as any;
    return {
      phase: g.sitePhase as string,
      teams: g.players.map((p: any) => p.team),
      captives: g.mission.getObjectiveState('a2_libres'),
      homage: g.mission.getObjectiveState('a5_homenaje'),
      acequia: g.mission.getObjectiveState('a5_acequia'),
      lord: lord ? [Math.round(lord.pos.x), Math.round(lord.pos.z)] : null,
      events: Object.keys(g.environment).sort(),
      tutorialStep: g.tutorial?.toSave().stepId ?? null,
    };
  };
  const before = await page.evaluate((snap) => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    let t = 0;
    const run = (seconds: number, until?: () => boolean) => {
      for (let i = 0; i < Math.ceil(seconds * 60) && !m.ended && !until?.(); i++) {
        document.querySelector<HTMLElement>('.ed-mission-card')?.click();
        if (g.getPaused()) g.togglePause();
        g.update(1 / 60, t);
        t += 1 / 60;
      }
    };
    // Acts I to IV are played in campaign-playtest: mark them done so the save lands in the homage.
    for (const o of m.def.objectives) if (/^(a[1-4]_|a5_formar)/.test(o.id)) m.objState.set(o.id, 'completed');
    run(90, () => m.getObjectiveState('a5_homenaje') === 'activo');
    run(2);
    g.saveMatch();
    return new Function(`return (${snap})()`)();
  }, snapshot.toString());
  expect(before.phase).toBe('rendicion');
  expect(before.homage).toBe('activo');
  expect(before.acequia).toBe('pendiente');
  expect(before.lord).not.toBeNull();
  expect(before.teams[1], 'Chimor surrendered into a truce').toBe(before.teams[0]);

  await page.goto('/?load=1');
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game?: any }).game;
      return !!g?.mission && g.units.size > 0;
    },
    null,
    { timeout: 20_000 },
  );
  const after = await page.evaluate((snap) => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    return new Function(`return (${snap})()`)();
  }, snapshot.toString());
  expect(after).toEqual(before);
});

test('saves and loads m6b in the middle of the ambush', async ({ page }) => {
  await page.goto('/?mission=m6b_guerra_civil&seed=777&fog=0&low=1&intro=0');
  await startMission(page);
  const ready = () => {
    const g = (window as unknown as { game?: any }).game;
    return !!g?.mission && g.units.size > 0;
  };
  await page.waitForFunction(ready, null, { timeout: 20_000 });
  const snapshot = () => {
    const g = (window as unknown as { game: any }).game;
    const units = [...g.units.values()] as any[];
    return {
      ahora: g.mission.getObjectiveState('a4_ahora'),
      descanso: g.mission.getObjectiveState('a3_descanso'),
      hidden: units.filter((u) => u.hidden && !u.dead).length,
      column: units.filter((u) => u.tag === 'avanzada' && !u.dead).length,
      captain: units.find((u) => u.tag === 'tupac_atao')?.fate,
      buttons: [...document.querySelectorAll<HTMLElement>('#ed-signals [data-signal]')].map((b) => b.dataset.signal),
    };
  };
  const before = await page.evaluate((snap) => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    // Acts I to III are played in campaign-playtest: the save lands at dawn, with the men on the crests.
    for (const o of g.mission.def.objectives)
      if (/^a[12]_/.test(o.id) || o.id === 'a3_presagio' || o.id === 'a3_brasa')
        g.mission.objState.set(o.id, 'completed');
    for (const id of ['a1_formar', 'a3_descanso']) g.mission.objState.set(id, 'failed');
    for (const t of g.mission.def.triggers)
      if (t.condition.type === 'objective' && /^a[12]_|^a3_(presagio|brasa|descanso)/.test(t.condition.objectiveId))
        g.mission.fired.add(t.id);
    const crest = g.resolveMissionPoint(g.mission.def.objectives.find((o: any) => o.id === 'a3_flanco_n').pos);
    let n = 0;
    for (const u of g.units.values())
      if (u.owner === 0 && u.kind !== 'scout')
        u.setPosition?.(crest.x - 4 + (n % 8), crest.z - 3 + Math.floor(n++ / 8));
    const dt = 1 / 60;
    let t = 0;
    const run = (seconds: number) => {
      for (let i = 0; i < Math.ceil(seconds / dt) && !g.mission.ended; i++) {
        document.querySelector<HTMLElement>('.ed-mission-card')?.click();
        g.update(dt, t);
        t += dt;
      }
    };
    run(1);
    g.mission.objState.set('a3_espias', 'completed');
    g.mission.objState.set('a3_vela', 'completed');
    run(4);
    g.saveMatch();
    return new Function(`return (${snap})()`)();
  }, snapshot.toString());
  expect(before.ahora).toBe('activo');
  expect(before.column).toBeGreaterThan(8);
  expect(before.captain).toBe('captive');
  expect(before.buttons).toEqual(['a4_ahora']);

  await page.goto('/?load=1');
  await page.waitForFunction(ready, null, { timeout: 45_000 });
  const after = await page.evaluate((snap) => {
    const g = (window as unknown as { game: any }).game;
    // Without a GPU each frame of the loaded match takes seconds: step the clock by hand until the button is out.
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    for (let i = 0; i < 60 && !document.querySelector('#ed-signals [data-signal]'); i++) g.update(1 / 60, i / 60);
    return new Function(`return (${snap})()`)();
  }, snapshot.toString());
  expect(after).toEqual(before);
});

test('saves and loads Cusco 1536 while the siege pircas go up', async ({ page }) => {
  await page.goto('/?mission=m_cusco_1536&seed=777&fog=0&low=1&intro=0');
  await startMission(page);
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game?: any }).game;
      return !!g?.mission && g.units.size > 0;
    },
    null,
    { timeout: 20_000 },
  );
  const snapshot = () => {
    const g = (window as unknown as { game: any }).game;
    return {
      phase: g.sitePhase as string,
      sacsay: g.mission.getObjectiveState('a2_sacsay'),
      repliegue: g.mission.getObjectiveState('a2_repliegue'),
      acopio: g.mission.getObjectiveState('a3_acopio'),
      pircas: g.mission.getObjectiveState('a3_pircas'),
      progress: g.mission.getObjectiveProgress('a3_pircas'),
      cerco: g.mission.getObjectiveState('a3_cerco'),
      tutorialStep: g.tutorial?.toSave().stepId ?? null,
    };
  };
  const before = await page.evaluate((snap) => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    // Acts I–II are played in campaign-playtest: mark them done so the save lands in Act III, when the
    // fortress has been lost and the barricades are traced.
    for (const id of [
      'a1_deposito',
      'a1_explorar',
      'a1_maiz',
      'a1_materiales',
      'a1_qollqas',
      'a2_marcha',
      'a2_sacsay',
      'a2_repliegue',
    ])
      g.mission.objState.set(id, 'completed');
    // The pirca work turn is under way with part of its timer and materials spent: the save must
    // round-trip the partial hold, not just a pending objective.
    g.mission.objState.set('a3_acopio', 'completed');
    g.mission.objState.set('a3_pircas', 'activo');
    g.mission.holdTimers.set('a3_pircas', 12);
    const dt = 1 / 60;
    let t = 0;
    for (let i = 0; i < Math.ceil(4 / dt) && !g.mission.ended; i++) {
      document.querySelector<HTMLElement>('.ed-mission-card')?.click();
      g.update(dt, t);
      t += dt;
    }
    g.saveMatch();
    return new Function(`return (${snap})()`)();
  }, snapshot.toString());
  expect(before.phase).toBe('pircas_obras');
  expect(before.sacsay).toBe('completed');
  expect(before.repliegue).toBe('completed');
  expect(before.acopio).toBe('completed');
  expect(before.pircas).toBe('activo');
  expect(before.progress.current, 'the partial work turn is saved').toBeGreaterThan(0);
  expect(before.cerco).toBe('pendiente');

  await page.goto('/?load=1');
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game?: any }).game;
      return !!g?.mission && g.units.size > 0;
    },
    null,
    { timeout: 45_000 },
  );
  const after = await page.evaluate((snap) => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    return new Function(`return (${snap})()`)();
  }, snapshot.toString());
  expect(after).toEqual(before);
});

test('saves and loads Vilcabamba while the court makes up its cargo', async ({ page }) => {
  await page.goto('/?mission=m_vilcabamba&seed=777&fog=0&low=1&intro=0');
  await startMission(page);
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game?: any }).game;
      return !!g?.mission && g.units.size > 0;
    },
    null,
    { timeout: 20_000 },
  );
  const snapshot = () => {
    const g = (window as unknown as { game: any }).game;
    return {
      phase: g.sitePhase as string,
      huayna: g.mission.getObjectiveState('a2_huayna'),
      viveres: g.mission.getObjectiveState('a3_viveres'),
      progress: g.mission.getObjectiveProgress('a3_viveres'),
      evacua: g.mission.getObjectiveState('a3_evacua'),
      tutorialStep: g.tutorial?.toSave().stepId ?? null,
    };
  };
  const before = await page.evaluate((snap) => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    // Acts I–II (the galgas, Huayna Pucará) are played in campaign-playtest: mark them done so the save lands in
    // Act III, with the galgas standing and the court's cargo waiting for the depot.
    for (const id of [
      'a1_piedra',
      'a1_galgas_obras',
      'a1_galgas',
      'a2_acceso',
      'a2_soltar',
      'a2_huayna',
      'a2_repliegue',
    ])
      g.mission.objState.set(id, 'completed');
    const dt = 1 / 60;
    let t = 0;
    for (let i = 0; i < Math.ceil(4 / dt) && !g.mission.ended; i++) {
      document.querySelector<HTMLElement>('.ed-mission-card')?.click();
      g.update(dt, t);
      t += dt;
    }
    g.saveMatch();
    return new Function(`return (${snap})()`)();
  }, snapshot.toString());
  expect(before.phase).toBe('carga');
  expect(before.huayna).toBe('completed');
  expect(before.viveres).toBe('activo');
  expect(before.evacua).toBe('pendiente');

  await page.goto('/?load=1');
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game?: any }).game;
      return !!g?.mission && g.units.size > 0;
    },
    null,
    { timeout: 45_000 },
  );
  const after = await page.evaluate((snap) => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    return new Function(`return (${snap})()`)();
  }, snapshot.toString());
  expect(after).toEqual(before);
});

test('saves and loads m8 mid-Ayacucho', async ({ page }) => {
  await page.goto('/?mission=m8_independencia&seed=777&fog=0&low=1&intro=0');
  await startMission(page);
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game?: any }).game;
      return !!g?.mission && g.units.size > 0;
    },
    null,
    { timeout: 20_000 },
  );
  const before = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    // Acts I–III (played in campaign-playtest): the rations, the review camp, Junín, the march and the bivouac.
    for (const id of ['a1_viveres', 'a1_revista', 'obj_junin', 'obj_marcha', 'a3_lena', 'a3_vivac'])
      m.objState.set(id, 'completed');
    g.setSitePhase('vivac');
    m.objState.set('obj_ayacucho', 'activo');
    const anchor = m.getObjectiveAnchor('obj_ayacucho') as { x: number; z: number };
    const army = [...g.units.values()].filter((u: any) => u.owner === 0 && !u.dead).slice(0, 8) as any[];
    for (const u of army) u.pos.set(anchor.x, g.terrain.getHeight(anchor.x, anchor.z), anchor.z);
    const dt = 1 / 60;
    let t = 0.1;
    for (let i = 0; i < Math.ceil(5 / dt) && !m.ended; i++) {
      document.querySelector<HTMLElement>('.ed-mission-card')?.click();
      for (const u of army) u.pos.set(anchor.x, g.terrain.getHeight(anchor.x, anchor.z), anchor.z);
      g.update(dt, t);
      t += dt;
    }
    g.saveMatch();
    return {
      ayacucho: g.mission.getObjectiveProgress('obj_ayacucho'),
      junin: m.getObjectiveState('obj_junin'),
      phase: g.sitePhase as string,
      tutorialStep: g.tutorial?.toSave().stepId ?? null,
    };
  });
  expect(before.ayacucho?.current ?? 0).toBeGreaterThan(2);
  expect(before.junin).toBe('completed');
  expect(before.phase, 'the bivouac stands').toBe('vivac');

  await page.goto('/?load=1');
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game?: any }).game;
      return !!g?.mission && g.units.size > 0;
    },
    null,
    { timeout: 20_000 },
  );
  const after = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    return {
      ayacucho: g.mission.getObjectiveProgress('obj_ayacucho'),
      junin: g.mission.getObjectiveState('obj_junin'),
      phase: g.sitePhase as string,
      tutorialStep: g.tutorial?.toSave().stepId ?? null,
    };
  });
  expect(after).toEqual(before);
});

test('saves and loads the Real Felipe siege', async ({ page }) => {
  await page.goto('/?mission=m_real_felipe&seed=777&fog=0&low=1&intro=0');
  await startMission(page);
  const before = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    // Open the sortie act through its prerequisites; the triggers fire on the next updates.
    for (const id of ['a1_piedra', 'a1_bateria', 'a2_bloqueo', 'a3_piedra']) m.objState.set(id, 'completed');
    g.setSitePhase('bateria_b_obras');
    for (let i = 0; i < 180; i++) {
      if (g.hud.isMissionCardOpen()) document.querySelector<HTMLElement>('.ed-mission-card')?.click();
      g.update(1 / 60, i / 60);
    }
    g.saveMatch();
    return {
      food: g.players[0].resources.food,
      phase: g.sitePhase,
      salidas: m.getObjectiveState('a3_bateria'),
      hold: m.getObjectiveProgress('a3_bateria'),
      royalists: [...g.units.values()].filter((u: any) => u.owner === 1 && !u.dead).length,
    };
  });
  expect(before.salidas).toBe('activo');
  expect(before.phase).toBe('bateria_b_obras');

  await page.goto('/?load=1');
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game?: any }).game;
      return !!g?.mission && g.units.size > 0;
    },
    null,
    { timeout: 20_000 },
  );
  const after = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    const m = g.mission;
    return {
      food: g.players[0].resources.food,
      phase: g.sitePhase,
      salidas: m.getObjectiveState('a3_bateria'),
      hold: m.getObjectiveProgress('a3_bateria'),
      royalists: [...g.units.values()].filter((u: any) => u.owner === 1 && !u.dead).length,
    };
  });
  expect(after).toEqual(before);
});

test('saves and loads Tarapacá while the rancho goes up', async ({ page }) => {
  await page.goto('/?mission=m_tarapaca&seed=777&fog=0&low=1&intro=0');
  await startMission(page);
  const before = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    // Open the rancho's work turn through its prerequisites; the triggers fire on the next updates.
    for (const id of ['a1_pueblo', 'a2_alturas', 'a3_viveres']) m.objState.set(id, 'completed');
    g.setSitePhase('rancho_obras');
    for (let i = 0; i < 180; i++) {
      if (g.hud.isMissionCardOpen()) document.querySelector<HTMLElement>('.ed-mission-card')?.click();
      g.update(1 / 60, i / 60);
    }
    g.saveMatch();
    return {
      food: g.players[0].resources.food,
      phase: g.sitePhase,
      rancho: m.getObjectiveState('a3_rancho'),
      hold: m.getObjectiveProgress('a3_rancho'),
      farms: [...g.buildings.values()].filter((b: any) => b.isFarm).map((b: any) => Math.round(b.foodAmount)),
    };
  });
  expect(before.rancho).toBe('activo');
  expect(before.phase).toBe('rancho_obras');

  await page.goto('/?load=1');
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game?: any }).game;
      return !!g?.mission && g.units.size > 0;
    },
    null,
    { timeout: 20_000 },
  );
  const after = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    const m = g.mission;
    return {
      food: g.players[0].resources.food,
      phase: g.sitePhase,
      rancho: m.getObjectiveState('a3_rancho'),
      hold: m.getObjectiveProgress('a3_rancho'),
      farms: [...g.buildings.values()].filter((b: any) => b.isFarm).map((b: any) => Math.round(b.foodAmount)),
    };
  });
  expect(after).toEqual(before);
});

test('saves and loads Arica while the Morro line goes up', async ({ page }) => {
  await page.goto('/?mission=m9_guerra_pacifico&seed=777&fog=0&low=1&intro=0');
  await startMission(page);
  const before = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    // Open the Morro's work turn through its prerequisites; the triggers fire on the next updates.
    for (const id of ['a1_parlamento', 'a1_minas', 'a1_piedra', 'a1_fuertes', 'a2_bombardeo', 'a3_piedra'])
      m.objState.set(id, 'completed');
    g.setSitePhase('morro_obras');
    for (let i = 0; i < 180; i++) {
      if (g.hud.isMissionCardOpen()) document.querySelector<HTMLElement>('.ed-mission-card')?.click();
      g.update(1 / 60, i / 60);
    }
    g.saveMatch();
    return {
      stone: g.players[0].resources.stone,
      phase: g.sitePhase,
      parapeto: m.getObjectiveState('a3_parapeto'),
      hold: m.getObjectiveProgress('a3_parapeto'),
      asalto: m.getObjectiveState('a4_asalto'),
    };
  });
  expect(before.parapeto).toBe('activo');
  expect(before.phase).toBe('morro_obras');

  await page.goto('/?load=1');
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game?: any }).game;
      return !!g?.mission && g.units.size > 0;
    },
    null,
    { timeout: 20_000 },
  );
  const after = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    const m = g.mission;
    return {
      stone: g.players[0].resources.stone,
      phase: g.sitePhase,
      parapeto: m.getObjectiveState('a3_parapeto'),
      hold: m.getObjectiveProgress('a3_parapeto'),
      asalto: m.getObjectiveState('a4_asalto'),
    };
  });
  expect(after).toEqual(before);
});

test('saves and loads Miraflores while the trench goes up', async ({ page }) => {
  await page.goto('/?mission=m_miraflores&seed=777&fog=0&low=1&intro=0');
  await startMission(page);
  const before = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    // Open the trench's work turn through its prerequisites; the triggers fire on the next updates.
    for (const id of ['a1_reductos', 'a2_fajina']) m.objState.set(id, 'completed');
    g.setSitePhase('trinchera_obras');
    for (let i = 0; i < 180; i++) {
      if (g.hud.isMissionCardOpen()) document.querySelector<HTMLElement>('.ed-mission-card')?.click();
      g.update(1 / 60, i / 60);
    }
    g.saveMatch();
    return {
      wood: g.players[0].resources.wood,
      phase: g.sitePhase,
      trinchera: m.getObjectiveState('a2_trinchera'),
      hold: m.getObjectiveProgress('a2_trinchera'),
      linea: m.getObjectiveState('a3_linea'),
    };
  });
  expect(before.trinchera).toBe('activo');
  expect(before.phase).toBe('trinchera_obras');

  await page.goto('/?load=1');
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game?: any }).game;
      return !!g?.mission && g.units.size > 0;
    },
    null,
    { timeout: 20_000 },
  );
  const after = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    const m = g.mission;
    return {
      wood: g.players[0].resources.wood,
      phase: g.sitePhase,
      trinchera: m.getObjectiveState('a2_trinchera'),
      hold: m.getObjectiveProgress('a2_trinchera'),
      linea: m.getObjectiveState('a3_linea'),
    };
  });
  expect(after).toEqual(before);
});

test('saves and loads the Breña while the galgas go up', async ({ page }) => {
  await page.goto('/?mission=m_brena&seed=777&fog=0&low=1&intro=0');
  await startMission(page);
  const before = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    // Open the galgas' work turn through its prerequisites; the triggers fire on the next updates.
    for (const id of ['a1_comunidades', 'a2_piedra']) m.objState.set(id, 'completed');
    g.setSitePhase('galgas_obras');
    for (let i = 0; i < 180; i++) {
      if (g.hud.isMissionCardOpen()) document.querySelector<HTMLElement>('.ed-mission-card')?.click();
      g.update(1 / 60, i / 60);
    }
    g.saveMatch();
    return {
      stone: g.players[0].resources.stone,
      phase: g.sitePhase,
      obra: m.getObjectiveState('a2_obra'),
      hold: m.getObjectiveProgress('a2_obra'),
      galgas: m.getObjectiveState('a2_galgas'),
    };
  });
  expect(before.obra).toBe('activo');
  expect(before.phase).toBe('galgas_obras');

  await page.goto('/?load=1');
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game?: any }).game;
      return !!g?.mission && g.units.size > 0;
    },
    null,
    { timeout: 20_000 },
  );
  const after = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    const m = g.mission;
    return {
      stone: g.players[0].resources.stone,
      phase: g.sitePhase,
      obra: m.getObjectiveState('a2_obra'),
      hold: m.getObjectiveProgress('a2_obra'),
      galgas: m.getObjectiveState('a2_galgas'),
    };
  });
  expect(after).toEqual(before);
});

test('saves and loads the later campaign missions', async ({ context }) => {
  // Seventeen missions booted, played 15 s, saved and loaded: 1.5–1.8 min on a CI runner, 2.7 min on two local
  // cores, and a slow runner ran past the old 180 s while the code was unchanged.
  test.setTimeout(360_000);
  for (const id of [
    'm4_wari',
    'm_tambotoco',
    'm5_yahuar_pampa',
    'm6_chimu_inca',
    'm6b_guerra_civil',
    'm7_tupac_amaru',
    'm_lima',
    'm_cusco_1536',
    'm_vilcabamba',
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
    // Save/load is under test, not the narrated intros (Tambotoco's runs ~29 s, past the 15 s wait).
    await page.goto(`/?mission=${id}&seed=777&fog=0&low=1&intro=0`);
    await startMission(page);
    await page.waitForFunction(
      () => {
        const g = (window as unknown as { game?: any }).game;
        return !!g?.mission && g.units.size > 0;
      },
      null,
      { timeout: 20_000 },
    );
    const before = await page.evaluate(() => {
      const g = (window as unknown as { game: any }).game;
      g.loop.stop();
      if (g.getPaused()) g.togglePause();
      const dt = 1 / 60;
      for (let i = 0; i < Math.ceil(15 / dt); i++) g.update(dt, i * dt);
      const objs: Record<string, string> = {};
      const progress: Record<string, unknown> = {};
      for (const o of g.mission.def.objectives) {
        objs[o.id] = g.mission.getObjectiveState(o.id);
        progress[o.id] = g.mission.getObjectiveProgress(o.id);
      }
      g.saveMatch();
      return {
        missionId: g.settings.missionId,
        units: g.units.size,
        buildings: g.buildings.size,
        objs,
        progress,
        tutorialStep: g.tutorial?.toSave().stepId ?? null,
        resources: { ...g.players[0].resources },
      };
    });

    await page.goto('/?load=1&noloop=1');
    await page.waitForFunction(
      () => {
        const g = (window as unknown as { game?: any }).game;
        return !!g?.mission && g.units.size > 0;
      },
      null,
      { timeout: 20_000 },
    );
    const after = await page.evaluate(() => {
      const g = (window as unknown as { game: any }).game;
      g.loop.stop();
      const objs: Record<string, string> = {};
      const progress: Record<string, unknown> = {};
      for (const o of g.mission.def.objectives) {
        objs[o.id] = g.mission.getObjectiveState(o.id);
        progress[o.id] = g.mission.getObjectiveProgress(o.id);
      }
      return {
        missionId: g.settings.missionId,
        units: g.units.size,
        buildings: g.buildings.size,
        objs,
        progress,
        tutorialStep: g.tutorial?.toSave().stepId ?? null,
        resources: { ...g.players[0].resources },
      };
    });

    expect(after, `${id} save round-trip`).toEqual(before);
    await expect(page.getByRole('button', { name: /COMENZAR MISIÓN/ })).toHaveCount(0);
    await page.close();
  }
});

test('saves and loads Vilcabamba in each of its four acts', async ({ page }) => {
  test.setTimeout(240_000);
  const cases = [
    { act: 'I', phase: 'huayna', done: [] as string[], active: 'a1_piedra', timer: null as string | null },
    {
      act: 'II',
      phase: 'galgas',
      done: ['a1_piedra', 'a1_galgas_obras', 'a1_galgas'],
      active: 'a2_acceso',
      timer: null,
    },
    {
      act: 'III',
      phase: 'carga',
      done: [
        'a1_piedra',
        'a1_galgas_obras',
        'a1_galgas',
        'a2_acceso',
        'a2_soltar',
        'a2_huayna',
        'a2_repliegue',
        'a3_viveres',
      ],
      active: 'a3_fardos_obras',
      timer: 'a3_fardos_obras',
    },
    {
      act: 'IV',
      phase: 'fardos',
      done: [
        'a1_piedra',
        'a1_galgas_obras',
        'a1_galgas',
        'a2_acceso',
        'a2_soltar',
        'a2_huayna',
        'a2_repliegue',
        'a3_viveres',
        'a3_fardos_obras',
        'a3_fardos',
        'a3_evacua',
      ],
      active: 'a4_vado',
      timer: null,
    },
  ];
  const snapshot = () => {
    const g = (window as unknown as { game: any }).game;
    const m = g.mission;
    return {
      phase: g.sitePhase as string,
      states: Object.fromEntries(
        ['a1_piedra', 'a2_acceso', 'a3_viveres', 'a4_vado', 'a3_fardos_obras'].map((id) => [
          id,
          m.getObjectiveState(id),
        ]),
      ),
      progress: m.getObjectiveProgress('a3_fardos_obras'),
    };
  };
  for (const item of cases) {
    await page.goto('/?mission=m_vilcabamba&seed=777&fog=0&low=1&intro=0');
    await startMission(page);
    await page.waitForFunction(
      () => {
        const g = (window as unknown as { game?: any }).game;
        return !!g?.mission && g.units.size > 0;
      },
      null,
      { timeout: 20_000 },
    );
    const before = await page.evaluate(
      ({ item, snap }) => {
        const g = (window as unknown as { game: any }).game;
        g.loop.stop();
        if (g.getPaused()) g.togglePause();
        g.setSitePhase(item.phase);
        for (const id of item.done) g.mission.objState.set(id, 'completed');
        g.mission.objState.set(item.active, 'activo');
        if (item.timer) g.mission.holdTimers.set(item.timer, 7.5);
        g.saveMatch();
        return { act: item.act, ...new Function(`return (${snap})()`)() };
      },
      { item, snap: snapshot.toString() },
    );
    await page.goto('/?load=1');
    await page.waitForFunction(
      () => {
        const g = (window as unknown as { game?: any }).game;
        return !!g?.mission && g.units.size > 0;
      },
      null,
      { timeout: 45_000 },
    );
    const after = await page.evaluate(
      ({ item, snap }) => {
        const g = (window as unknown as { game: any }).game;
        g.loop.stop();
        return { act: item.act, ...new Function(`return (${snap})()`)() };
      },
      { item, snap: snapshot.toString() },
    );
    expect(after, `act ${item.act}`).toEqual(before);
  }
});
