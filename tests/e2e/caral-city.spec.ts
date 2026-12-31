import { expect, test } from '@playwright/test';
import { OPENING_BASE_CLEARANCE } from '../../src/core/Config';
import { CARAL_CIRCULAR_ALTAR, CARAL_SITE_BLOCKERS, CARAL_SUPE_FORDS } from '../../src/model/defs/sites';
import {
  CARAL_CAMP_BLOCKERS,
  CARAL_CITY_BLOCKERS,
  CARAL_CITY_LAYOUT,
  CARAL_FAIR_TENTS,
} from '../../src/model/defs/caralCity';
import { CANAL_WATER_LIFT } from '../../src/rendering/canal';

const URL = '/?mission=m1_caral&seed=3000&fog=0&low=1&noloop=1&intro=0';

async function boot(page: import('@playwright/test').Page, requireModules = true) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(URL);
  const overlay = page.locator('.ed-overlay', { hasText: 'La Ciudad Sagrada' });
  await expect(overlay).toBeVisible({ timeout: 30_000 });
  await overlay.getByRole('button', { name: /COMENZAR MISIÓN/ }).click();
  await overlay.waitFor({ state: 'detached', timeout: 15_000 });
  await page.waitForFunction(
    (expectModules: boolean) => {
      const g = (window as unknown as { game?: any }).game;
      const landmark = g?.landmark;
      if (g?.setpiece === undefined || landmark === undefined) return false;
      if (!expectModules) return true;
      return (
        landmark.getObjectByName('caral_pyramid_mayor') !== undefined &&
        landmark.getObjectByName('caral_anfiteatro') !== undefined &&
        ['central', 'quarry', 'lesser', 'gallery', 'huanca'].every(
          (name) => landmark.getObjectByName(`caral_pyramid_${name}`) !== undefined,
        )
      );
    },
    requireModules,
    { timeout: 30_000 },
  );
  await page.waitForFunction(
    () => (window as unknown as { game?: any }).game?.landmark?.getObjectByName('caral_site'),
    null,
    {
      timeout: 30_000,
    },
  );
  // Settle one frame: the HUD must have rendered the opening objectives and the
  // skinned worker must have its skeleton matrices before tests read either.
  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const dismiss = () => document.querySelector<HTMLElement>('.ed-mission-card')?.click();
    dismiss();
    if (g.getPaused()) g.togglePause();
    g.update(1 / 60, 0);
    dismiss();
    g.hud.update(0.2, 0);
    g.runtime.render();
  });
  return errors;
}

test('the Caral scenario loads the authored sacred-city site', { tag: '@smoke' }, async ({ page }) => {
  const errors = await boot(page);
  const state = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const site = g.missionLayout.site;
    const model = g.landmark.getObjectByName('caral_site');
    let verts = 0;
    let meshes = 0;
    model?.traverse((o: any) => {
      if (o.isMesh && o.geometry?.attributes?.position) {
        verts += o.geometry.attributes.position.count;
        meshes++;
      }
    });
    const inRect = (n: any, r: any) => Math.abs(n.pos.x - r.x) <= r.rx && Math.abs(n.pos.z - r.z) <= r.rz;
    const resources = g.missionLayout.site.keepout.map(
      (r: any) => [...g.resourceNodes.values()].filter((n: any) => inRect(n, r)).length,
    );
    const base = [...g.buildings.values()].find((b: any) => b.owner === 0 && b.kind === 'center');
    const names = [
      'caral_pyramid_mayor',
      'caral_pyramid_central',
      'caral_pyramid_quarry',
      'caral_pyramid_lesser',
      'caral_pyramid_gallery',
      'caral_pyramid_huanca',
      'caral_anfiteatro',
    ];
    return {
      siteId: site?.id ?? null,
      focusX: site?.focus?.x ?? null,
      focusZ: site?.focus?.z ?? null,
      meshes,
      verts,
      landmarkX: g.landmark?.position.x ?? null,
      landmarkZ: g.landmark?.position.z ?? null,
      anchorX: g.siteAnchor?.x ?? null,
      anchorZ: g.siteAnchor?.z ?? null,
      modelName: model?.name ?? null,
      modelScale: model?.scale.x ?? null,
      hiddenSourceLayers: (() => {
        let visible = 0;
        g.landmark.traverse((o: any) => {
          if (!/Infra_(Terrain|Reference)/.test(o.name)) return;
          let p = o;
          while (p) {
            if (!p.visible) return;
            p = p.parent;
          }
          visible++;
        });
        return visible;
      })(),
      hasSetpiece: !!g.setpiece,
      heritage: names.map((name) => [name, !!g.landmark?.getObjectByName(name)]),
      heritageIds: names.map((name) => [name, g.landmark?.getObjectByName(name)?.userData?.heritageId ?? null]),
      resources,
      base: base ? { x: base.pos.x, z: base.pos.z } : null,
      // Act I starts at Áspero, on the shore west of the valley.
      baseNearSea: base ? g.terrain.isWater(base.pos.x - 30, base.pos.z) : null,
      baseWest: base ? base.pos.x : null,
      riverWest: g.terrain.isWater(5, 112.5),
      cityDry: !g.terrain.isWater(205, 112.5),
      upperDry: !g.terrain.isWater(205, 37.5),
      lowerDry: !g.terrain.isWater(205, 190),
    };
  });
  expect(state.siteId).toBe('caral_site');
  // 320 m map: the focus keeps its offset from the Pyramid Mayor's anchor (205, 37.5).
  expect(state.focusX).toBeCloseTo(204.84 / 320, 3);
  expect(state.focusZ).toBeCloseTo(60.684 / 320, 3);
  expect(state.modelName).toBe('caral_site');
  expect(state.modelScale).toBeCloseTo(0.25, 3);
  expect(state.hiddenSourceLayers).toBe(0);
  expect(state.meshes).toBeGreaterThan(3);
  expect(state.verts).toBeGreaterThan(5000);
  expect(state.hasSetpiece).toBe(false);
  for (const [name, present] of state.heritage) expect(present, name).toBe(true);
  for (const [name, id] of state.heritageIds) expect(id, name).toBe(name);
  for (const count of state.resources) expect(count).toBe(0);
  expect(state.base).not.toBeNull();
  expect(state.baseNearSea).toBe(true);
  expect(state.baseWest).toBeLessThan(65);
  expect(state.riverWest).toBe(true);
  expect(state.cityDry).toBe(true);
  expect(state.upperDry).toBe(true);
  expect(state.lowerDry).toBe(true);
  expect(state.landmarkX).toBe(0);
  expect(state.landmarkZ).toBe(0);
  expect(state.anchorX).toBe(205);
  expect(state.anchorZ).toBe(37.5);
  expect(errors).toEqual([]);
});

test('the Caral city in use replaces the ruins and follows the Pyramid Mayor phase', async ({ page }) => {
  const errors = await boot(page);
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game: any }).game;
      return !!g.landmark?.getObjectByName('caral_city') && !!g.landmark?.getObjectByName('caral_site');
    },
    null,
    { timeout: 60_000 },
  );
  const state = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const city = g.caralCity;
    const lod = (n: number) => g.landmark.getObjectByName(`caral_city_lod${n}`);
    const tris = () => {
      let n = 0;
      lod(0).traverse((o: any) => {
        if (o.isMesh) n += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
      });
      return n;
    };
    // m1 opens on the empty terrace; act III builds the phases.
    const opening = city.mayorPhase;
    g.setSitePhase('foundation');
    const foundation = tris();
    g.setSitePhase('in_use');
    const inUse = tris();
    const phase = city.mayorPhase;
    g.setSitePhase('foundation');
    return {
      ruinsVisible: g.landmark.getObjectByName('caral_site').visible,
      lod0Meshes: lod(0).children.length,
      lod1Meshes: lod(1).children.length,
      opening,
      phase,
      inUse,
      foundation,
      back: tris(),
    };
  });
  expect(state.ruinsVisible).toBe(false);
  expect(state.lod0Meshes).toBeGreaterThan(0);
  expect(state.lod0Meshes).toBeLessThanOrEqual(8);
  expect(state.lod1Meshes).toBeLessThanOrEqual(8);
  expect(state.opening).toBe('aspero');
  expect(state.phase).toBe('in_use');
  expect(state.foundation).not.toBe(state.inUse);
  expect(state.back).toBe(state.foundation);
  expect(errors).toEqual([]);
});

test('the authored site blocks monument footprints without sealing the city', async ({ page }) => {
  const errors = await boot(page);
  const state = await page.evaluate(
    (house) => {
      const g = (window as unknown as { game: any }).game;
      // The finished city: every monument stands.
      g.setSitePhase('in_use');
      return {
        mayor: g.pathfinder.isWalkable(205, 37.5),
        anfiteatro: g.pathfinder.isWalkable(205, 190),
        // The sunken circular plaza is blocked (issue 393); the ring north of its rim is open.
        plaza: g.pathfinder.isWalkable(205, 59.5),
        base: g.pathfinder.isWalkable(42.5, 215),
        // From Áspero across a ford of the Supe to the city.
        route: g.pathfinder.pathfind(42.5, 215, 205, 59.5).length,
        buildOnMayor: g.canPlace(205, 37.5, 4),
        // Open valley ground has room to build (a grove tree may stand on this very point).
        buildInValley: !!g.findFreeSpot(60, 137.5, 4),
        buildInGap: g.canPlace(207.5, 170.6, 4),
        // The city in use: a building of the architecture kit blocks its footprint (the dwellings are the player's
        // now; the residence beside a complex waits for that complex).
        residentialWall: g.pathfinder.isWalkable(house.x, house.z),
        openValley: g.pathfinder.isWalkable(60, 137.5),
        baseBuildable: !!g.findFreeSpot(57.5, 206, 4),
        commandBlocked: (() => {
          const before = g.buildings.size;
          const ok = g.executeCommand({ kind: 'place', building: 'house', x: 205, z: 37.5 });
          return { ok, before, after: g.buildings.size };
        })(),
      };
    },
    CARAL_CITY_BLOCKERS.find((b) => !b.build)!,
  );
  expect(state.mayor).toBe(false);
  expect(state.anfiteatro).toBe(false);
  expect(state.plaza).toBe(true);
  expect(state.base).toBe(true);
  expect(state.route).toBeGreaterThan(0);
  expect(state.buildOnMayor).toBe(false);
  expect(state.buildInValley).toBe(true);
  expect(state.buildInGap).toBe(false);
  expect(state.residentialWall).toBe(false);
  expect(state.openValley).toBe(true);
  expect(state.baseBuildable).toBe(true);
  expect(state.commandBlocked.ok).toBe(false);
  expect(state.commandBlocked.after).toBe(state.commandBlocked.before);
  expect(errors).toEqual([]);
});

test('the Caral objectives reveal in acts, announce the assembly with the city and the tour after the complexes', async ({
  page,
}) => {
  await boot(page);
  const objectives = page.locator('#ed-objectives');
  const advance = (complete: string) =>
    page.evaluate((id: string) => {
      const g = (window as unknown as { game: any }).game;
      g.loop.stop();
      g.mission.objState.set(id, 'completed');
      g.mission.update(0.1, 0);
      document.querySelector<HTMLElement>('.ed-mission-card')?.click();
      g.mission.update(0.1, 0);
      g.hud.update(0.2, 0);
    }, complete);
  await expect(objectives.locator('h4 .act')).toHaveText('Acto I');
  await expect(objectives).toContainText('Reúne 150 de comida');
  await expect(objectives).not.toContainText('Acto II');
  await expect(objectives).not.toContainText('depósito comunal');
  await expect(objectives).not.toContainText('0/6');
  const plaza = page.locator('#ed-bottom');
  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.selectedHeritage = 'caral_pyramid_mayor';
    g.hud.update(0.2, 0);
  });
  await expect(plaza).not.toContainText('Convocar asamblea');
  await expect(plaza).not.toContainText('Entregar materiales');

  await advance('a1_pesca');
  await expect(objectives).toContainText('Levanta una vivienda más en Áspero');
  await advance('a1_vivienda');
  await expect(objectives).toContainText('Reúne madera y caña, y comida');
  await advance('a1_huaca_acopio');
  await advance('a1_huaca_obra');
  await expect(objectives).toContainText('Remonta el río Supe');
  await advance('a1_valle');
  await expect(page.locator('.ed-mission-card')).toHaveCount(0);
  await expect(objectives.locator('h4 .act')).toHaveText('Acto II');
  await expect(objectives).toContainText('Prepara dos campos');
  await advance('a2_campos');
  await expect(objectives).toContainText('Abre la compuerta del canal comunal');
  await advance('a2_canal');
  await expect(objectives).toContainText('depósito comunal');
  await advance('a2_troje');
  await expect(objectives).toContainText('Teje redes de algodón');
  await advance('a2_redes');
  await expect(objectives).toContainText('excedente de 500');
  await advance('a2_excedente');
  await expect(objectives.locator('h4 .act')).toHaveText('Acto III');
  await expect(objectives).toContainText('Reúne piedra, madera y caña, y comida');
  await expect(objectives).toContainText('Piedra en el depósito: 0/');
  // The tour waits for the walls: five complexes do not stand yet.
  await expect(objectives).not.toContainText('0/6');
  const selectMayor = () =>
    page.evaluate(() => {
      const g = (window as unknown as { game: any }).game;
      g.selectedHeritage = 'caral_pyramid_mayor';
      g.hud.update(0.2, 0);
    });
  await selectMayor();
  // The works are offered from the pyramid card, but only start once the store holds the materials.
  await expect(plaza.locator('.ed-command.disabled')).toContainText('Iniciar construcción · faltan materiales');
  await expect(plaza).not.toContainText('Convocar asamblea');
  await expect(plaza).not.toContainText('Entregar materiales');
  await advance('a3_acopio');
  await selectMayor();
  await expect(plaza.locator('.ed-command:not(.disabled)', { hasText: 'Iniciar construcción' })).toHaveCount(1);
  await plaza.locator('.ed-command', { hasText: 'Iniciar construcción' }).click();
  expect(
    await page.evaluate(() => (window as unknown as { game: any }).game.mission.getObjectiveState('a3_obra_terreno')),
  ).toBe('activo');
  await advance('a3_obra_terreno');
  await advance('a3_obra_relleno');
  await advance('a3_obra_muros');
  // The walls lay out the plaza: the assembly is announced and the tour opens.
  await expect(objectives).toContainText('Convoca una asamblea');
  await selectMayor();
  await expect(plaza).toContainText('Convocar asamblea');
  // The tour opens once the five complexes stand beside the Mayor.
  await expect(objectives).not.toContainText(/(?<!\d)0\/6(?!\d)/);
  for (const id of ['central', 'quarry', 'lesser', 'gallery']) await advance(`a3_complejo_${id}`);
  // The last one closes through the mission itself, which is what opens the goals waiting for it.
  await page.evaluate(() => (window as unknown as { game: any }).game.mission.complete('a3_complejo_huanca'));
  await advance('a3_complejo_huanca');
  await expect(objectives).toContainText('0/6');
});

test('an empty communal store pauses the pyramid work turn until the store is back and fed', async ({ page }) => {
  await boot(page);
  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const m = g.mission;
    // Complete the first work turn; its trigger activates the shicra fill (the technique is known), whose
    // stone and fibre are in store.
    g.players[0].techs.add('caral_shicras');
    m.objState.set('a3_shicras', 'completed');
    m.objState.set('a3_obra_terreno', 'completed');
    m.update(0.1, 0);
    g.players[0].resources.stone = 60;
    g.players[0].resources.wood = 120;
    // The crew is fed from the communal store, so it must stand before the turn can advance.
    const c = g.playerCenter(0);
    g.spawnScriptedBuilding('mill', 0, c.x + 6, c.z);
    const site = g.resolveMissionPoint({ ref: 'site', dx: 0, dz: 0 });
    const worker = [...g.units.values()].find((u: any) => u.owner === 0 && u.kind === 'worker' && !u.dead) as any;
    worker.pos.set(site.x, g.terrain.getHeight(site.x, site.z), site.z);
    g.players[0].resources.food = 0;
    let t = 0;
    for (let i = 0; i < 21; i++) {
      g.update(1, t);
      t += 1;
    }
    const paused = m.getObjectiveProgress('a3_obra_relleno')?.current ?? -1;
    const phaseWhilePaused = g.sitePhase;
    g.players[0].resources.food = 100;
    for (let i = 0; i < 20; i++) {
      g.update(1, t);
      t += 1;
    }
    return {
      paused,
      phaseWhilePaused,
      state: m.getObjectiveState('a3_obra_relleno') as string,
      phase: g.sitePhase,
    };
  });
  expect(out.paused).toBe(0);
  expect(out.phaseWhilePaused).toBe('foundation');
  expect(out.state).toBe('completed');
  expect(out.phase).toBe('fill');
});

test('the Caral base uses compound architecture for its center and houses', async ({ page }) => {
  await boot(page);
  const state = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const center = [...g.buildings.values()].find((b: any) => b.owner === 0 && b.kind === 'center' && !b.dead);
    const house = [...g.buildings.values()].find((b: any) => b.owner === 0 && b.kind === 'house' && !b.dead);
    const roof = (b: any) => {
      const group = b.view.group.getObjectByName('caral_roof');
      const panels = group?.children ?? [];
      const patio = b.view.group.localToWorld(new window.THREE.Vector3(0, 5, 0));
      const ray = new window.THREE.Raycaster(patio, new window.THREE.Vector3(0, -1, 0));
      return { panels: panels.length, patioOpen: ray.intersectObject(group, true).length === 0 };
    };
    return {
      center: !!center?.view?.group?.getObjectByName('caral_center'),
      house: !!house?.view?.group?.getObjectByName('caral_house'),
      centerRoof: roof(center),
      houseRoof: roof(house),
    };
  });
  expect(state.center).toBe(true);
  expect(state.house).toBe(true);
  expect(state.centerRoof.panels).toBeGreaterThan(0);
  expect(state.houseRoof.panels).toBeGreaterThan(0);
  expect(state.centerRoof.patioOpen).toBe(true);
  expect(state.houseRoof.patioOpen).toBe(true);
});

test('the Caral dwellings read at unit scale and keep the central plaza dominant', async ({ page }) => {
  await boot(page);
  const heights = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const center = [...g.buildings.values()].find((b: any) => b.owner === 0 && b.kind === 'center' && !b.dead);
    const house = [...g.buildings.values()].find((b: any) => b.owner === 0 && b.kind === 'house' && !b.dead);
    const worker = [...g.units.values()].find((u: any) => u.owner === 0 && u.kind === 'worker' && !u.garrisonedIn);
    // Precise bounds: a consolidated worker mesh keeps its merged parts in the anchor's bind space, so
    // only the skinned vertex positions tell how tall the drawn worker is.
    const height = (obj: any) => {
      obj.updateWorldMatrix(true, false);
      // The full update, as a render does it: only this one refreshes the skinned meshes' inverse bind.
      obj.updateMatrixWorld(true);
      return new window.THREE.Box3().setFromObject(obj, true).getSize(new window.THREE.Vector3()).y;
    };
    return {
      center: height(center.view.group.getObjectByName('caral_center')),
      house: height(house.view.group.getObjectByName('caral_house')),
      worker: height(worker.view.group),
    };
  });
  expect(heights.house).toBeGreaterThanOrEqual(1.5);
  // People are drawn at `CHARACTER_SCALE` (1.15): a dwelling at 0.87 of a life-size worker is 0.75 of a drawn one.
  expect(heights.house / heights.worker).toBeGreaterThanOrEqual(0.72);
  expect(heights.center).toBeGreaterThanOrEqual(2.0);
  expect(heights.center / heights.house).toBeGreaterThanOrEqual(1.2);
});

test('the Caral opening keeps the base clear of mines, wells, cacti and vicuñas', async ({ page }) => {
  await boot(page);
  const state = await page.evaluate((clearance: number) => {
    const g = (window as unknown as { game: any }).game;
    const center = [...g.buildings.values()].find((b: any) => b.owner === 0 && b.kind === 'center' && !b.dead);
    const nodes = [...g.resourceNodes.values()].map((n: any) => ({
      kind: n.kind,
      d: Math.hypot(n.pos.x - center.pos.x, n.pos.z - center.pos.z),
    }));
    const nearProps: string[] = [];
    for (const [kind, mesh] of g.props.meshes ?? []) {
      for (let i = 0; i < mesh.count; i++) {
        const matrix = new window.THREE.Matrix4();
        mesh.getMatrixAt(i, matrix);
        const p = new window.THREE.Vector3().setFromMatrixPosition(matrix);
        if (Math.hypot(p.x - center.pos.x, p.z - center.pos.z) < clearance) nearProps.push(kind);
      }
    }
    const fauna = g.wildlife.debugSnapshot();
    return {
      near: nodes.filter((n: any) => n.d < clearance).map((n: any) => n.kind),
      nearProps,
      nearFauna: fauna
        .filter((a: any) => Math.hypot(a.x - center.pos.x, a.z - center.pos.z) < clearance)
        .map((a: any) => a.species),
      species: fauna.map((a: any) => a.species),
      mines: nodes.filter((n: any) => n.kind === 'mine').length,
      hunts: nodes.filter((n: any) => n.kind === 'hunt').length,
      quarries: nodes.filter((n: any) => n.kind === 'well').length,
      cacti: g.scene.getObjectByName('props_cactus')?.count ?? -1,
    };
  }, OPENING_BASE_CLEARANCE);
  expect(state.near).toEqual([]);
  expect(state.nearProps).toEqual([]);
  expect(state.nearFauna).toEqual([]);
  expect(state.species).not.toContain('llama');
  expect(state.species).not.toContain('vicuna');
  expect(state.mines).toBe(0);
  expect(state.hunts).toBe(0);
  expect(state.quarries).toBeGreaterThan(0);
  expect(state.cacti).toBe(0);
});

test('the Caral stone nodes use the granodiorite kit and sit on the terrain', async ({ page }) => {
  await boot(page);
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game: any }).game;
      return (
        g.quarries &&
        (g.scene.getObjectByName('props_kit_granodiorite_lod0')?.count ?? 0) +
          (g.scene.getObjectByName('props_kit_granodiorite_lod1')?.count ?? 0) >
          0
      );
    },
    null,
    { timeout: 30_000 },
  );
  const state = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const T = (window as unknown as { THREE: any }).THREE;
    const wells = [...g.resourceNodes.values()].filter((n: any) => n.kind === 'well');
    const lists = g.quarries.ordered as any[][];
    const lod = lists[0].length > 0 ? 0 : 1;
    const mesh = g.scene.getObjectByName(`props_kit_granodiorite_lod${lod}`) as any;
    const ordered = lists[lod];
    const matrix = new T.Matrix4();
    mesh.getMatrixAt(0, matrix);
    const pos = new T.Vector3();
    const quat = new T.Quaternion();
    const scale = new T.Vector3();
    matrix.decompose(pos, quat, scale);
    const first = ordered[0];
    const fallback = wells[0]?.nodeView?.view.children.find(
      (child: any) => child.isGroup && child.children.some((part: any) => part.userData.keep),
    );
    return {
      style: g.mapProfile.quarryStyle,
      wells: wells.length,
      instances:
        (g.scene.getObjectByName('props_kit_granodiorite_lod0')?.count ?? 0) +
        (g.scene.getObjectByName('props_kit_granodiorite_lod1')?.count ?? 0),
      ordered: lists[0].length + lists[1].length,
      // The base is seated on the lowest corner minus a small sink, never above the centre.
      centerError: first ? g.terrain.getHeight(first.x, first.z) - pos.y : -1,
      fallbackRemoved: fallback === undefined,
    };
  });
  expect(state.style).toBe('granodiorite');
  expect(state.wells).toBeGreaterThan(0);
  expect(state.instances).toBe(state.ordered);
  expect(state.instances).toBeGreaterThan(0);
  expect(state.centerError).toBeGreaterThan(-0.05);
  expect(state.centerError).toBeLessThan(1.5);
  expect(state.fallbackRemoved, 'the procedural quarry is removed once the kit loads').toBe(true);
});

test(
  'the quarry obstacle covers the visible outcrop and still allows gathering',
  { tag: '@smoke' },
  async ({ page }) => {
    await boot(page);
    await page.waitForFunction(
      () => {
        const g = (window as unknown as { game?: any }).game;
        return [...(g?.resourceNodes?.values() ?? [])].some((n: any) => n.kind === 'well' && n.navRadius > 3);
      },
      null,
      { timeout: 30_000 },
    );
    const state = await page.evaluate(() => {
      const g = (window as unknown as { game: any }).game;
      const base = g.playerCenter(0);
      const node = [...g.resourceNodes.values()]
        .filter((n: any) => n.kind === 'well')
        .sort(
          (a: any, b: any) =>
            Math.hypot(a.pos.x - base.x, a.pos.z - base.z) - Math.hypot(b.pos.x - base.x, b.pos.z - base.z),
        )[0];
      const start = g.findLandNear(node.pos.x - 12, node.pos.z, 10);
      const end = g.findLandNear(node.pos.x + 12, node.pos.z, 10);
      const cross = g.pathfinder.pathfind(start.x, start.z, end.x, end.z);
      const inside = cross.filter(
        (point: any) => Math.hypot(point.x - node.pos.x, point.z - node.pos.z) < node.navRadius - 0.05,
      );
      const approach = g.pathfinder.findApproachPath(
        start.x,
        start.z,
        node.pos.x,
        node.pos.z,
        node.navRadius + 0.4,
        undefined,
        { footprintRadius: node.navRadius },
      );
      const last = approach[approach.length - 1];
      const departure = g.resolveMissionPoint({ ref: 'departure', dx: 0, dz: 0 });
      return {
        opening: { x: node.pos.x, z: node.pos.z },
        baseDistance: Math.hypot(node.pos.x - base.x, node.pos.z - base.z),
        departureDistance: Math.hypot(node.pos.x - departure.x, node.pos.z - departure.z),
        navRadius: node.navRadius,
        centerBlocked: !g.pathfinder.isWalkable(node.pos.x, node.pos.z),
        pathLength: cross.length,
        inside: inside.length,
        approachLength: approach.length,
        standDistance: last ? Math.hypot(last.x - node.pos.x, last.z - node.pos.z) : -1,
      };
    });
    expect(state.navRadius).toBeGreaterThan(3);
    // The nearest outcrop is the scatter's (320 m map): on Áspero's rise, a short walk from the base.
    expect(state.opening.x).toBeLessThan(70);
    expect(state.baseDistance).toBeLessThan(40);
    expect(state.departureDistance, 'the opening quarry clears the Act IV departure').toBeGreaterThan(
      state.navRadius + 1,
    );
    expect(state.centerBlocked, 'the outcrop centre is not walkable').toBe(true);
    expect(state.pathLength).toBeGreaterThan(0);
    expect(state.inside, 'a route never cuts through the visible rock').toBe(0);
    expect(state.approachLength, 'workers still find a stand point outside the outcrop').toBeGreaterThan(0);
    expect(state.standDistance).toBeGreaterThan(state.navRadius - 0.3);
  },
);

test(
  'the Caral food nodes use the pacae kit and its trees use only kit species',
  { tag: '@smoke' },
  async ({ page }) => {
    await boot(page);
    // The pacae are scattered by the seed: look at one so the near LOD holds it, wherever the scatter put it.
    await page.evaluate(() => {
      const g = (window as unknown as { game: any }).game;
      const berry = [...g.resourceNodes.values()].find((n: any) => n.kind === 'berry' && !n.dead);
      if (berry) g.camera.focusOn(berry.pos.x, berry.pos.z);
    });
    await page.waitForFunction(
      () => {
        const g = (window as unknown as { game?: any }).game;
        return (g?.scene.getObjectByName('props_kit_pacae_lod0')?.count ?? 0) > 0;
      },
      null,
      { timeout: 30_000 },
    );
    const state = await page.evaluate(() => {
      const g = (window as unknown as { game: any }).game;
      const T = (window as unknown as { THREE: any }).THREE;
      const berries = [...g.resourceNodes.values()].filter((n: any) => n.kind === 'berry' && !n.dead);
      const trees = [...g.resourceNodes.values()].filter((n: any) => n.kind === 'tree' && !n.dead);
      const lod0 = g.scene.getObjectByName('props_kit_pacae_lod0');
      const lod1 = g.scene.getObjectByName('props_kit_pacae_lod1');
      // Fog/LOD visibility hides some instances: pick the first one in the visible LOD set and read
      // the matrix from that LOD's own mesh (each material has a mesh, all with the same instances).
      const lists = g.pacae.ordered as any[][];
      const lod = lists[0].length > 0 ? 0 : 1;
      const first = lists[lod][0];
      const matrix = new T.Matrix4();
      (lod === 0 ? lod0 : lod1).getMatrixAt(0, matrix);
      const pos = new T.Vector3();
      const quat = new T.Quaternion();
      matrix.decompose(pos, quat, new T.Vector3());
      const up = new T.Vector3(0, 1, 0).applyQuaternion(quat);
      const ray = new T.Raycaster(
        new T.Vector3(first.x, g.terrain.getHeight(first.x, first.z) + 30, first.z),
        new T.Vector3(0, -1, 0),
      );
      const hits: { id: number }[] = [];
      g.pacae.raycast(ray, hits);
      return {
        berryShrub: g.mapProfile.berryShrub,
        berries: berries.length,
        berryViews: berries.map((n: any) => n.nodeView?.berryShrub ?? null),
        instances: (lod0?.count ?? 0) + (lod1?.count ?? 0),
        registered: berries.every((n: any) => g.pacae.placements.has(n.id)),
        fallback: berries.filter((n: any) => (n.nodeView?.view.children.length ?? 0) > 0).length,
        upright: up.y,
        // The upright shrub seats on the lowest ground of its footprint (PropKitInstances), not its centre.
        heightError: first
          ? Math.abs(
              pos.y -
                (Math.min(
                  ...[
                    [0, 0],
                    [-1, 0],
                    [1, 0],
                    [0, -1],
                    [0, 1],
                  ].map(([dx, dz]) =>
                    g.terrain.getHeight(first.x + dx! * 0.6 * first.scale, first.z + dz! * 0.6 * first.scale),
                  ),
                ) -
                  0.06 * first.scale),
            )
          : -1,
        picked: hits.some((hit) => hit.id === first.id),
        treeVariants: [...new Set(trees.filter((n: any) => !n.reed).map((n: any) => n.nodeView?.treeVariant))],
        // Cane brakes are tree-kind fibre drawn with their plant's kit clump, never a tree species.
        reedBeds: trees.filter((n: any) => n.reed).map((n: any) => g.reeds[n.reed]?.placements.has(n.id) === true),
      };
    });
    expect(state.berryShrub).toBe('pacae');
    expect(state.berries).toBeGreaterThan(0);
    expect(state.berryViews.every((view: string | null) => view === 'pacae')).toBe(true);
    expect(state.instances).toBeGreaterThan(0);
    expect(state.registered, 'every food node is registered with the instancer').toBe(true);
    expect(state.fallback, 'the procedural shrub is removed once the kit loads').toBe(0);
    // The shrub is upright by construction; the remaining tilt is the per-instance wind sway.
    expect(state.upright, 'the instanced shrub stays upright').toBeGreaterThan(0.995);
    expect(state.heightError).toBeLessThan(0.05);
    expect(state.picked, 'the instanced shrub is pickable').toBe(true);
    expect(state.treeVariants.every((variant: string) => variant === 'algarrobo' || variant === 'sauce')).toBe(true);
    expect(state.reedBeds.length, 'the Supe has cane brakes').toBeGreaterThan(0);
    expect(state.reedBeds.every(Boolean), 'each cane brake is drawn by its plant kit').toBe(true);
  },
);

test('the Act III camp dresses the Mayor with a working crew', { tag: '@smoke' }, async ({ page }) => {
  const errors = await boot(page);
  // The terrace is empty until the works start; the camp and its crew come with the first platform.
  await page.evaluate(() => (window as unknown as { game: any }).game.setSitePhase('foundation'));
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game?: any }).game;
      return (g?.siteCrew?.count ?? 0) > 0 && !!g.landmark?.getObjectByName('caral_city_lod0');
    },
    null,
    { timeout: 30_000 },
  );
  const blocker = CARAL_CAMP_BLOCKERS[0]!;
  const state = await page.evaluate(
    async ({ bx, bz }) => {
      const g = (window as unknown as { game: any }).game;
      const crew = g.siteCrew;
      // The camera starts at the Act I base; the crew only draws near the works.
      const site = g.resolveMissionPoint({ ref: 'site', dx: 0, dz: 0 });
      g.camera.moveTo(site.x, site.z, true);
      for (let i = 0; i < 60; i++) g.camera.update(1 / 60);
      crew.update(0.1, g.camera.getTarget());
      const first = (): { x: number; z: number } => crew['actors'][0].rig.root.position;
      const focus = g.camera.getTarget();
      const before = { ...first() };
      for (let i = 0; i < 30; i++) crew.update(0.1, focus);
      const after = { ...first() };
      return {
        count: crew.count,
        phase: crew.currentPhase,
        visible: crew.group.visible,
        rigs: crew.group.children.length,
        moved: Math.hypot(after.x - before.x, after.z - before.z),
        foundationBlocked: !g.pathfinder.isWalkable(bx, bz),
        campMeshes: ['MAT-Arch_Wood', 'MAT-Arch_CaneMat', 'MAT-Arch_Shicra'].every(
          (name) => g.landmark.getObjectByName(`caral_city_${name}`) !== undefined,
        ),
        units: g.units.size,
        campInUnits: [...g.units.values()].some((u: any) => u.view?.rig?.root === crew.group.children[0]),
      };
    },
    { bx: blocker.x, bz: blocker.z },
  );
  expect(state.count).toBe(6);
  expect(state.phase).toBe('foundation');
  expect(state.visible).toBe(true);
  expect(state.rigs).toBe(6);
  expect(state.moved, 'the carriers move along the camp route').toBeGreaterThan(0.05);
  expect(state.foundationBlocked, 'the supply pile is an obstacle during the works').toBe(true);
  expect(state.campMeshes, 'the cane shelter and the shicra heaps are baked into the city').toBe(true);
  expect(state.campInUnits, 'the crew is not a simulated unit').toBe(false);

  const after = await page.evaluate(
    ({ bx, bz }) => {
      const g = (window as unknown as { game: any }).game;
      g.setSitePhase('finished');
      const crew = g.siteCrew;
      const finished = {
        count: crew.count,
        modes: (crew['actors'] as { mode: string }[]).map((actor) => actor.mode).sort(),
      };
      g.setSitePhase('in_use');
      const state = {
        count: crew.count,
        visible: crew.group.visible,
        blocked: !g.pathfinder.isWalkable(bx, bz),
      };
      g.setSitePhase('foundation');
      return { ...state, finished };
    },
    { bx: blocker.x, bz: blocker.z },
  );
  expect(after.finished.count, 'the crew shrinks with the works').toBe(3);
  expect(after.finished.modes, 'two carriers and one worker remain at finished').toEqual(['carry', 'carry', 'work']);
  expect(after.count, 'the camp is gone once the city is in use').toBe(0);
  expect(after.visible).toBe(false);
  expect(after.blocked, 'the camp obstacle is lifted with the camp').toBe(false);
  expect(errors).toEqual([]);
});

test('the valley paints the Áspero approach and grows edge groves of fellable trees', async ({ page }) => {
  const errors = await boot(page);
  const state = await page.evaluate(
    ({ fords }) => {
      const g = (window as unknown as { game: any }).game;
      const valley = g.caralValleyPlan;
      const route = valley.approaches[0];
      const size = g.settings.mapSize;
      const inKeepout = (x: number, z: number) =>
        g.missionLayout.site.keepout.some(
          (r: any) => Math.abs(x - r.x * size) <= r.rx * size && Math.abs(z - r.z * size) <= r.rz * size,
        );
      let wetOutsideFord = 0;
      if (route) {
        for (let i = 1; i < route.points.length; i++) {
          const from = route.points[i - 1];
          const to = route.points[i];
          const steps = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z));
          for (let step = 0; step <= steps; step++) {
            const t = step / steps;
            const x = from.x + (to.x - from.x) * t;
            const z = from.z + (to.z - from.z) * t;
            const atFord = fords.some((ford: any) => Math.abs(z - ford.z) <= ford.halfWidth);
            if (g.terrain.isWater(x, z) && !atFord) wetOutsideFord++;
          }
        }
      }
      const sample = route.points[Math.max(1, route.points.length - 2)];
      const path = g.terrain.getSplatWeights(sample.x, sample.z);
      const offPath = g.terrain.getSplatWeights(sample.x, sample.z - 8);
      const end = route.points[route.points.length - 1];
      const target = g.world.caralValleySiteTarget();
      // The riparian groves are real trees: resource nodes with their species.
      const groveTrees = [...g.resourceNodes.values()]
        .filter((n: any) => n.kind === 'tree' && n.variant && !n.dead)
        .map((n: any) => ({ id: n.id, x: n.pos.x, z: n.pos.z, slot: n.treeSlot, variant: n.variant }));
      return {
        approaches: valley.approaches.length,
        groves: valley.groves.length,
        species: [...new Set(valley.groves.map((grove: any) => grove.species))].sort(),
        placed: groveTrees.length,
        treeSpecies: [...new Set(groveTrees.map((tree: any) => tree.variant))].sort(),
        pickable: groveTrees.every((tree: any) => g.trees.nodeIdAt(tree.slot) === tree.id),
        decor: g.decorGroves.length,
        inKeepout: groveTrees.some((tree: any) => inKeepout(tree.x, tree.z)),
        negativeResources: [...g.resourceNodes.keys()].some((id: number) => id < 0),
        wetOutsideFord,
        pathSand: path.sand,
        offPathSand: offPath.sand,
        footHeight: g.terrain.getHeight(end.x, end.z),
        targetHeight: g.terrain.getHeight(target.x, target.z),
      };
    },
    { fords: CARAL_SUPE_FORDS },
  );
  expect(state.approaches).toBe(1);
  expect(state.groves).toBeGreaterThanOrEqual(8);
  expect(state.species).toEqual(['algarrobo', 'sauce']);
  // Every grove tree is wood the workers can fell, drawn as its own species; none is left as decoration.
  expect(state.placed).toBe(state.groves);
  expect(state.treeSpecies).toEqual(['algarrobo', 'sauce']);
  expect(state.pickable, 'the grove trees are pickable resources').toBe(true);
  expect(state.decor).toBe(0);
  expect(state.inKeepout, 'groves stay outside the city keep-out').toBe(false);
  expect(state.negativeResources).toBe(false);
  expect(state.wetOutsideFord, 'the approach crosses the Supe only at its ford').toBe(0);
  expect(state.pathSand, 'the painted approach reads as a compacted trail').toBeGreaterThan(state.offPathSand + 0.1);
  expect(state.footHeight, 'the approach stops at the foot of the terrace').toBeLessThan(state.targetHeight - 1);
  expect(errors).toEqual([]);
});

test('the fair tents and sunken circular plazas block unit paths', async ({ page }) => {
  await boot(page);
  const state = await page.evaluate(
    ([tents, plazas]) => {
      const g = (window as unknown as { game: any }).game;
      g.setSitePhase('in_use');
      const p = g.pathfinder;
      const inside = (pt: any, blocks: any[]) =>
        blocks.some((b) => Math.abs(pt.x - b.x) <= b.w / 2 && Math.abs(pt.z - b.z) <= b.d / 2);
      const tent = tents[0];
      const tentPath = p.pathfind(tent.x - 9, tent.z, tent.x + 9, tent.z);
      const plaza = plazas[0];
      const plazaPath = p.pathfind(plaza.x, plaza.z - 10, plaza.x, plaza.z + 10);
      return {
        tentsWalkable: tents.map((t: any) => p.isWalkable(t.x, t.z)),
        plazasWalkable: plazas.map((pl: any) => p.isWalkable(pl.x, pl.z)),
        tentPath,
        plazaPath,
        tentCrosses: tentPath.filter((pt: any) => inside(pt, tents)).length,
        plazaCrosses: plazaPath.filter((pt: any) => inside(pt, [plaza])).length,
      };
    },
    [CARAL_FAIR_TENTS, CARAL_CITY_LAYOUT.filter((p) => p.asset === 'circular_plaza')],
  );
  expect(state.tentsWalkable).toEqual(CARAL_FAIR_TENTS.map(() => false));
  expect(state.plazasWalkable).toEqual(CARAL_CITY_LAYOUT.filter((p) => p.asset === 'circular_plaza').map(() => false));
  expect(state.tentPath.length).toBeGreaterThan(0);
  expect(state.plazaPath.length).toBeGreaterThan(0);
  expect(state.tentCrosses).toBe(0);
  expect(state.plazaCrosses).toBe(0);
});

test('the authored site blocks every solid monument and leaves the plaza ring walkable', async ({ page }) => {
  await boot(page);
  const state = await page.evaluate(
    ([blockers, altar]) => {
      const g = (window as unknown as { game: any }).game;
      // Every monument stands once the city is in use and the player has raised the five complexes.
      g.setSitePhase('in_use');
      for (const b of blockers) if (b.build) g.addSiteBuild(b.build);
      const p = g.pathfinder;
      const inside = (x: number, z: number) =>
        blockers.find((b: any) => Math.abs(x - b.x) <= b.w / 2 && Math.abs(z - b.z) <= b.d / 2);
      const path = p.pathfind(173.75, 37.5, 236.25, 37.5);
      const aimed = p.pathfind(173.75, 37.5, 205, 37.5);
      const aimedEnd = aimed[aimed.length - 1];
      return {
        navCell: p.grid.cell,
        monuments: blockers.filter((b: any) => !p.isWalkable(b.x, b.z)).length,
        path: path.map((pt: any) => ({ x: pt.x, z: pt.z })),
        // The sunken circular plaza is blocked (issue 393); the approach north of its rim stays open.
        open: p.isWalkable(205, 125) && p.isWalkable(205, 59.5),
        altar: p.isWalkable(altar.x, altar.z),
        pathCrosses: path.filter((pt: any) => inside(pt.x, pt.z)).length,
        aimedInside: aimedEnd ? !!inside(aimedEnd.x, aimedEnd.z) : false,
      };
    },
    [CARAL_SITE_BLOCKERS, CARAL_CIRCULAR_ALTAR],
  );
  expect(state.navCell).toBe(1);
  expect(state.monuments).toBe(CARAL_SITE_BLOCKERS.length);
  expect(state.open).toBe(true);
  expect(state.altar).toBe(false);
  expect(state.path.length).toBeGreaterThan(0);
  expect(state.pathCrosses).toBe(0);
  expect(state.aimedInside).toBe(false);
});

test('each smaller complex blocks once the player raises it; its card offers the works from finished', async ({
  page,
}) => {
  await boot(page);
  const assets = await page.evaluate(() =>
    (window as unknown as { game: { caralCity: { assets(): string[] } } }).game.caralCity.assets(),
  );
  expect(assets).toEqual(expect.arrayContaining(['pyramid_small', 'survey_stake']));
  const state = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const p = g.pathfinder;
    const read = () => ({
      central: p.isWalkable(164.4, 71.9),
      amphitheatre: p.isWalkable(205, 189.6),
      mayor: p.isWalkable(205, 37.5),
      huaca: p.isWalkable(50, 185),
      centralCard: g.heritageStanding('caral_pyramid_central'),
    });
    const opening = { phase: g.sitePhase, ...read() };
    g.setSitePhase('foundation');
    const foundation = read();
    g.setSitePhase('finished');
    const finished = read();
    g.setSitePhase('in_use');
    const inUse = read();
    // A worker holding the complex's site stands where the pyramid rises: it must not stay buried in it.
    const worker = [...g.units.values()].find((u: any) => u.owner === 0 && u.kind === 'worker' && !u.dead);
    worker.orderQueue.length = 0;
    worker.pos.x = 164.4;
    worker.pos.z = 71.9;
    g.addSiteBuild('caral_pyramid_central');
    const built = read();
    const released = {
      walkable: p.isWalkable(worker.pos.x, worker.pos.z, 0),
      main: p.componentAt(worker.pos.x, worker.pos.z) === p.mainComponent(),
      moved: Math.hypot(worker.pos.x - 164.4, worker.pos.z - 71.9),
    };
    return { opening, foundation, finished, inUse, built, released };
  });
  // Act I: only Áspero stands (its Huaca before the enlargement); Caral Alto is an empty terrace, open to walk.
  expect(state.opening.phase).toBe('aspero');
  expect(state.opening.central).toBe(true);
  expect(state.opening.mayor).toBe(true);
  expect(state.opening.centralCard).toBe(false);
  expect(state.opening.huaca).toBe(false);
  // The Mayor's works: its first platform blocks; the smaller complexes are still open ground, and the
  // amphitheatre and its plaza wait for in_use.
  expect(state.foundation.central).toBe(true);
  expect(state.foundation.amphitheatre).toBe(true);
  expect(state.foundation.centralCard).toBe(false);
  expect(state.foundation.mayor).toBe(false);
  // Once the Mayor stands, the complex's card answers (to start its own works), but its site stays open
  // until the player raises it.
  expect(state.finished.central).toBe(true);
  expect(state.finished.centralCard).toBe(true);
  expect(state.finished.amphitheatre).toBe(true);
  expect(state.inUse.amphitheatre).toBe(false);
  expect(state.inUse.central).toBe(true);
  expect(state.built.central).toBe(false);
  expect(state.released.walkable, 'the worker steps out of the finished pyramid').toBe(true);
  expect(state.released.main, 'onto ground joined to the rest of the map').toBe(true);
  expect(state.released.moved).toBeGreaterThan(2);
});

test('Áspero fishers cast a net and move on when a fishing ground runs out', async ({ page }) => {
  await boot(page);
  const state = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const base = g.playerCenter(0);
    const grounds = [...g.resourceNodes.values()]
      .filter((n: any) => n.kind === 'fishing')
      .sort(
        (a: any, b: any) =>
          Math.hypot(a.pos.x - base.x, a.pos.z - base.z) - Math.hypot(b.pos.x - base.x, b.pos.z - base.z),
      ) as any[];
    const first = grounds[0];
    const worker = [...g.units.values()].find((u: any) => u.owner === 0 && u.kind === 'worker') as any;
    g.executeCommand(
      { kind: 'order', unitIds: [worker.id], order: { kind: 'gather', entityId: first.id }, clear: true },
      false,
    );
    let t = 0;
    let netSeen = false;
    for (let i = 0; i < 20 * 40; i++) {
      g.update(0.05, t);
      t += 0.05;
      g.scene.traverse((o: any) => {
        if (o.name === 'fishing_net' && o.visible) netSeen = true;
      });
    }
    const fishingFirst = worker.lastGather?.kind;
    first.amount = 0.5;
    for (let i = 0; i < 20 * 60; i++) {
      g.update(0.05, t);
      t += 0.05;
    }
    const order = worker.orderQueue.find((o: any) => o.kind === 'gather');
    return {
      fishingFirst,
      netSeen,
      grounds: grounds.length,
      retargeted: !!order && order.entityId !== first.id,
      targetKind: order ? g.resourceNodes.get(order.entityId)?.kind : null,
    };
  });
  expect(state.grounds).toBeGreaterThan(1);
  expect(state.fishingFirst).toBe('fishing');
  expect(state.netSeen).toBe(true);
  expect(state.retargeted).toBe(true);
  expect(state.targetKind).toBe('fishing');
});

test('a fisher ordered to a tree does not return to the sea when the tree is taken', async ({ page }) => {
  await boot(page);
  const state = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (g.getPaused()) g.togglePause();
    const base = g.playerCenter(0);
    const grounds = [...g.resourceNodes.values()]
      .filter((n: any) => n.kind === 'fishing' && !n.dead)
      .sort(
        (a: any, b: any) =>
          Math.hypot(a.pos.x - base.x, a.pos.z - base.z) - Math.hypot(b.pos.x - base.x, b.pos.z - base.z),
      ) as any[];
    const worker = [...g.units.values()].find((u: any) => u.owner === 0 && u.kind === 'worker' && !u.dead) as any;
    if (!worker || grounds.length === 0) return { ok: false, reason: 'missing worker or fishing ground' };

    g.executeCommand(
      { kind: 'order', unitIds: [worker.id], order: { kind: 'gather', entityId: grounds[0].id }, clear: true },
      false,
    );
    let t = 0;
    for (let i = 0; i < 20 * 60 && worker.lastGather?.kind !== 'fishing'; i++) {
      g.update(0.05, t);
      t += 0.05;
    }
    const fishingFirst = worker.lastGather?.kind;

    const tree = [...g.resourceNodes.values()]
      .filter((n: any) => n.kind === 'tree' && !n.dead && n.amount > 0)
      .sort(
        (a: any, b: any) =>
          Math.hypot(a.pos.x - worker.pos.x, a.pos.z - worker.pos.z) -
          Math.hypot(b.pos.x - worker.pos.x, b.pos.z - worker.pos.z),
      )[0] as any;
    if (!tree) return { ok: false, reason: 'no tree' };
    g.executeCommand(
      { kind: 'order', unitIds: [worker.id], order: { kind: 'gather', entityId: tree.id }, clear: true },
      false,
    );
    const lastGatherAfterOrder = worker.lastGather?.kind;
    // Another worker fells the tree before this fisher arrives.
    tree.amount = 0;
    for (let i = 0; i < 20 * 10; i++) {
      g.update(0.05, t);
      t += 0.05;
    }
    const order = worker.orderQueue.find((o: any) => o.kind === 'gather');
    const stillFishing = order ? g.resourceNodes.get(order.entityId)?.kind === 'fishing' : false;
    const lastGatherKind = worker.lastGather?.kind ?? null;

    const liveTree = [...g.resourceNodes.values()]
      .filter((n: any) => n.kind === 'tree' && !n.dead && n.amount > 0)
      .sort(
        (a: any, b: any) =>
          Math.hypot(a.pos.x - worker.pos.x, a.pos.z - worker.pos.z) -
          Math.hypot(b.pos.x - worker.pos.x, b.pos.z - worker.pos.z),
      )[0] as any;
    if (!liveTree) return { ok: false, reason: 'no live tree' };
    g.executeCommand(
      { kind: 'order', unitIds: [worker.id], order: { kind: 'gather', entityId: liveTree.id }, clear: true },
      false,
    );
    // The new tree can be far on the 320 m map: walk the path there at the mission's speed, plus the chop.
    const treePath = g.pathfinder.pathfind(worker.pos.x, worker.pos.z, liveTree.pos.x, liveTree.pos.z);
    let treeDistance = 0;
    for (let i = 1; i < treePath.length; i++)
      treeDistance += Math.hypot(treePath[i].x - treePath[i - 1].x, treePath[i].z - treePath[i - 1].z);
    const travelBudget = Math.max(60, treeDistance * 1.5 + 20) / g.unitSpeedScale;
    for (let i = 0; i < 20 * travelBudget && worker.gatherCarry.wood <= 0; i++) {
      g.update(0.05, t);
      t += 0.05;
    }
    return {
      ok: true,
      fishingFirst,
      lastGatherAfterOrder,
      lastGatherKind,
      stillFishing,
      woodGathered: worker.gatherCarry.wood,
    };
  });
  expect(state.ok, state.reason ?? '').toBe(true);
  expect(state.fishingFirst).toBe('fishing');
  expect(state.lastGatherAfterOrder).toBe('tree');
  expect(state.lastGatherKind).not.toBe('fishing');
  expect(state.stillFishing, 'the fisher must not go back to the sea').toBe(false);
  expect(state.woodGathered, 'the fisher must chop the new tree').toBeGreaterThan(0);
});

test('the Caral tutorial hides the shortcut help while it is open', async ({ page }) => {
  await boot(page);
  await expect(page.locator('#ed-tutorial')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('#ed-help')).toBeHidden();
});

test('the Caral HUD keeps the tutorial and objectives separate at both review sizes', async ({ page }) => {
  await boot(page);
  await expect(page.locator('#ed-tutorial')).toBeVisible({ timeout: 30_000 });
  await page.evaluate(() => (window as unknown as { game: any }).game.loop.stop());
  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 1600, height: 900 },
  ]) {
    await page.setViewportSize(viewport);
    const tutorial = await page.locator('#ed-tutorial').boundingBox();
    const objectives = await page.locator('#ed-obj-tracker').boundingBox();
    expect(tutorial).not.toBeNull();
    expect(objectives).not.toBeNull();
    const overlap =
      tutorial!.x < objectives!.x + objectives!.width &&
      tutorial!.x + tutorial!.width > objectives!.x &&
      tutorial!.y < objectives!.y + objectives!.height &&
      tutorial!.y + tutorial!.height > objectives!.y;
    expect(overlap, `${viewport.width}x${viewport.height} ${JSON.stringify({ tutorial, objectives })}`).toBe(false);
  }
});

test('a peaceful victory summarises optional achievements and offers the next mission', async ({ page }) => {
  await boot(page);
  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    for (const id of [
      'caral_pyramid_mayor',
      'caral_pyramid_central',
      'caral_pyramid_quarry',
      'caral_pyramid_lesser',
      'caral_pyramid_gallery',
      'caral_pyramid_huanca',
    ]) {
      g.visitHeritage(id);
    }
    g.mission.objState.set('obj_asamblea', 'completed');
    g.mission.objState.set('obj_complejos', 'completed');
    g.mission.update(0.1, 0);
    g.showVictory(0);
  });
  const victory = page.locator('.ed-overlay', { hasText: 'VICTORIA' });
  await expect(victory).toBeVisible();
  // Caral has no enemy: one column, never an empty «(IA)» rival (issue 403).
  await expect(page.locator('#ed-stats-panel .ed-stats-table thead th')).toHaveCount(2);
  await expect(page.locator('#ed-stats-panel')).not.toContainText('(IA)');
  await expect(victory).toContainText('Logros opcionales');
  await expect(victory).toContainText('Convoca una asamblea comunal');
  await expect(victory).toContainText('Recorre los seis complejos piramidales');
  await expect(victory).toContainText('Continuar: Chavín de Huántar: la piedra y el agua');
  await expect(victory).not.toContainText('Bajas infligidas');
  await victory.getByRole('button', { name: /Continuar: Chavín de Huántar: la piedra y el agua/ }).click();
  await page.waitForURL(/mission=m2_chavin/);
  await expect(page.locator('.ed-overlay', { hasText: 'Chavín de Huántar: la piedra y el agua' })).toBeVisible({
    timeout: 30_000,
  });
});

test('a Caral Blender pyramid opens an educational field card', async ({ page }) => {
  await boot(page);
  await page.evaluate(() => document.querySelector('#ed-tutorial')?.remove());
  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.camera.moveTo(205, 42.5, true);
    g.camera.setHeight(48);
    g.camera.update(1, 0);
  });
  await page.waitForTimeout(800);
  const point = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const model = g.landmark.getObjectByName('caral_pyramid_mayor');
    const box = new window.THREE.Box3().setFromObject(model);
    // Mid-height of the heritage volume: its top (the 7-person-tall in-use pyramid) can fall off-screen
    // with this close test camera.
    const center = box.getCenter(new window.THREE.Vector3());
    const projected = center.project(g.camera.camera);
    return { x: (projected.x * 0.5 + 0.5) * window.innerWidth, y: (-projected.y * 0.5 + 0.5) * window.innerHeight };
  });
  await page.mouse.click(point.x, point.y);
  const bottom = page.locator('#ed-bottom');
  await expect(bottom).toBeVisible();
  await expect(bottom).toContainText('Pirámide Mayor y Plaza Central');
  await expect(bottom).toContainText('Caral Alto');
  await expect(bottom).toContainText('documentado');
  await expect(bottom).toContainText('Dossier de Caral');
  const visit = page.getByRole('button', { name: /Visitar/ });
  await expect(visit).toHaveCount(1);
  await visit.dispatchEvent('pointerdown', { button: 0 });
  await page.evaluate(() => (window as unknown as { game: any }).game.hud.update(0.2, 0));
  await expect(bottom).toContainText('Ficha registrada');
  const complexes = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.mission.objState.set('a2_excedente', 'completed');
    g.mission.update(0.1, 0);
    document.querySelector<HTMLElement>('.ed-mission-card')?.click();
    g.mission.update(0.1, 0);
    // The tour opens once the Mayor is finished and the player has raised the five smaller complexes.
    for (const name of ['central', 'quarry', 'lesser', 'gallery', 'huanca']) {
      g.mission.objState.set(`a3_complejo_${name}`, 'completed');
      g.addSiteBuild(`caral_pyramid_${name}`);
    }
    g.mission.objState.set('a3_obra_muros', 'completed');
    g.mission.update(0.1, 0);
    // The visit is a walk through the city: a unit has to reach each monument.
    const worker = [...g.units.values()].find((u: any) => u.owner === 0 && !u.dead) as any;
    for (const name of ['central', 'quarry', 'lesser', 'gallery', 'huanca']) {
      const id = `caral_pyramid_${name}`;
      const proxy = g.siteDef.heritageProxies.find((p: any) => p.id === id);
      // Beside the footprint, where a player can actually stand (not inside the monument).
      const x = proxy.x + proxy.w / 2 + 4;
      worker.pos.set(x, g.terrain.getHeight(x, proxy.z), proxy.z);
      g.visitHeritage(id);
    }
    g.mission.update(0.1, 0);
    return g.mission.getObjectiveState('obj_complejos');
  });
  expect(complexes).toBe('completed');
});

test('the Caral canal is an earth trace that follows the relief', async ({ page }) => {
  await boot(page);
  const state = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    const group = g.canalGroup;
    const children = group ? [...group.children] : [];
    const water = group?.getObjectByName('canal_water');
    const position = water?.geometry?.attributes?.position;
    let minLift = Infinity;
    let maxLift = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    if (position) {
      for (let i = 0; i < position.count; i++) {
        const x = position.getX(i);
        const y = position.getY(i);
        const z = position.getZ(i);
        const lift = y - g.terrain.getHeight(x, z);
        minLift = Math.min(minLift, lift);
        maxLift = Math.max(maxLift, lift);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
      }
    }
    return {
      path: g.canalPath?.length ?? 0,
      names: children.map((child: any) => child.name),
      boxes: children.filter((child: any) => child.geometry?.type === 'BoxGeometry').length,
      minLift,
      maxLift,
      span: maxY - minY,
      hasGate: !!group?.getObjectByName('canal_gate'),
    };
  });
  expect(state.path).toBeGreaterThanOrEqual(4);
  expect(state.names).toEqual(expect.arrayContaining(['canal_bed', 'canal_water', 'canal_bank', 'canal_gate']));
  expect(state.boxes, 'Caral must not use the legacy canal boxes').toBe(0);
  // The water lies level between the berms, cut to the highest ground under each section: always above
  // the terrain, never perched far over it.
  expect(state.minLift, 'the water sits above the ground').toBeGreaterThan(CANAL_WATER_LIFT / 2);
  expect(state.maxLift, 'the water is not perched over the ground').toBeLessThan(1.2);
  expect(state.span).toBeGreaterThan(0.1);
  expect(state.hasGate).toBe(true);
});

test('opening the Caral canal raises the yield at its banks', async ({ page }) => {
  await boot(page);
  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.mission.objState.set('a2_campos', 'completed');
    g.mission.update(0.1, 0);
  });
  const before = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const path = (g.canalPath ?? []) as Array<{ x: number; z: number }>;
    return {
      site: g.canalSite,
      open: g.isCanalOpen(),
      yield: g.farmYieldAt(g.canalSite.x, g.canalSite.z),
      waterColor: g.canalWater.material.color.getHex(),
      gateVisible: g.canalGate.visible,
      irrigation: path.map((p) => g.authoredCanalAt(p.x, p.z)),
    };
  });
  expect(before.site).not.toBeNull();
  expect(before.open).toBe(false);
  expect(before.irrigation.length).toBeGreaterThanOrEqual(4);
  expect(before.irrigation.every((value: number) => value === 0)).toBe(true);
  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.camera.moveTo(g.canalSite.x, g.canalSite.z, true);
  });
  await page.waitForTimeout(800);
  const point = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const path = (g.canalPath ?? []) as Array<{ x: number; z: number }>;
    const p = path[Math.floor(path.length / 2)] ?? g.canalSite;
    const water = new window.THREE.Vector3(p.x, g.terrain.getHeight(p.x, p.z) + 0.1, p.z);
    const projected = water.project(g.camera.camera);
    return { x: (projected.x * 0.5 + 0.5) * window.innerWidth, y: (-projected.y * 0.5 + 0.5) * window.innerHeight };
  });
  await page.mouse.click(point.x, point.y);
  await expect(page.locator('#ed-bottom')).toContainText('Canal comunal del valle');
  await page.getByRole('button', { name: /Abrir compuerta/ }).dispatchEvent('pointerdown', { button: 0 });
  await expect(page.locator('.ed-toast', { hasText: 'chacras' })).toBeVisible();
  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.mission.update(0.1, 0);
    g.hud.update(0.2, 0);
  });
  const after = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const path = (g.canalPath ?? []) as Array<{ x: number; z: number }>;
    return {
      open: g.isCanalOpen(),
      yield: g.farmYieldAt(g.canalSite.x, g.canalSite.z),
      waterColor: g.canalWater.material.color.getHex(),
      gateVisible: g.canalGate.visible,
      irrigation: path.map((p) => g.authoredCanalAt(p.x, p.z)),
    };
  });
  expect(after.open).toBe(true);
  expect(after.yield).toBeGreaterThan(before.yield);
  expect(after.waterColor).not.toBe(before.waterColor);
  expect(after.gateVisible).toBe(false);
  expect(after.irrigation.every((value: number) => value > 0.9)).toBe(true);
  const riego = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.mission.update(0.2, 0);
    return g.mission.objState.get('a2_canal');
  });
  expect(riego).toBe('completed');

  const guards = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const path = (g.canalPath ?? []) as Array<{ x: number; z: number }>;
    const p = path[Math.floor(path.length / 2)];
    const spot = g.findFreeSpot(g.canalSite.x + 10, g.canalSite.z + 10, 4);
    return { onCanal: g.canPlace(p.x, p.z, 4), reserved: g.isReserved(p.x, p.z), offCanal: !!spot };
  });
  expect(guards.onCanal, 'a building cannot sit in the channel').toBe(false);
  expect(guards.reserved, 'props stay off the canal corridor').toBe(true);
  expect(guards.offCanal, 'the valley beside the canal remains buildable').toBe(true);

  const farm = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const path = (g.canalPath ?? []) as Array<{ x: number; z: number }>;
    const i = Math.floor(path.length / 2);
    const a = path[i - 1] ?? path[i];
    const b = path[i + 1] ?? path[i];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz) || 1;
    let placed: any = null;
    for (const side of [-4, 4]) {
      const x = path[i].x - (dz / len) * side;
      const z = path[i].z + (dx / len) * side;
      if (!g.executeCommand({ kind: 'place', building: 'farm', x, z })) continue;
      placed = [...g.buildings.values()].find(
        (candidate: any) => candidate.kind === 'farm' && candidate.owner === 0 && candidate.pos.x === x,
      );
      if (placed) break;
    }
    if (!placed) return null;
    placed.constructionComplete = true;
    return { id: placed.id as number, foodOpen: placed.foodAmount as number };
  });
  expect(farm).not.toBeNull();
  const closed = await page.evaluate((id) => {
    const g = (window as unknown as { game: any }).game;
    g.toggleCanal();
    return { open: g.isCanalOpen(), food: g.buildings.get(id).foodAmount as number };
  }, farm!.id);
  expect(closed.open).toBe(false);
  expect(closed.food).toBeLessThan(farm!.foodOpen);
});

test('the Caral canal water follows the gate, the flood and the drought', async ({ page }) => {
  await boot(page);
  const states = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    const snap = () => ({
      gate: g.canalGate.visible as boolean,
      color: g.canalWater.material.color.getHex() as number,
      opacity: g.canalWater.material.opacity as number,
    });
    g.environment.wet_season = 0;
    g.environment.drought = 0;
    // The gate is inert until Act II asks for it.
    g.mission.objState.set('a2_canal', 'activo');
    if (g.isCanalOpen()) g.toggleCanal();
    g.updateCanalVisual();
    const closed = snap();
    g.toggleCanal();
    const open = snap();
    g.toggleCanal();
    g.startEnvironmentalEvent('wet_season');
    g.updateEnvironment(100);
    const wet = snap();
    g.startEnvironmentalEvent('drought');
    g.updateEnvironment(100);
    const drought = snap();
    return { closed, open, wet, drought };
  });
  expect(states.closed.gate, 'the stone plug is in place when the gate is closed').toBe(true);
  expect(states.open.gate, 'the plug is removed when the gate opens').toBe(false);
  expect(states.open.color).not.toBe(states.closed.color);
  expect(states.wet.gate, 'the flood runs through even with the gate closed').toBe(false);
  expect(states.drought.gate, 'the drought dries the channel and brings the plug back').toBe(true);
  expect(states.drought.color).toBe(states.closed.color);
});

test('the drought dries the irrigated field and the replanted one is not a fresh harvest', async ({ page }) => {
  await boot(page);
  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    const canal = g.canalPath?.[2];
    if (!canal) return null;
    const spot = g.findFreeSpot(canal.x + 1.5, canal.z, 3);
    const farm = g.placeBuilding('farm', spot.x, spot.z);
    if (!farm) return null;
    g.mission.objState.set('a2_canal', 'activo');
    if (!g.isCanalOpen()) g.toggleCanal();
    // The yield on the trace itself carries the irrigation bonus; the farm may sit on the bank.
    const wet = g.farmYieldAt(canal.x, canal.z);
    const wetReserve = farm.foodAmount as number;
    g.startEnvironmentalEvent('drought');
    for (let i = 0; i < 45; i++) g.updateEnvironment(1);
    const dry = g.farmYieldAt(canal.x, canal.z);
    const dryReserve = farm.foodAmount as number;
    farm.foodAmount = 0;
    g.players[0].resources.wood = 100;
    g.replantFarm(farm.id);
    return { wet, dry, wetReserve, dryReserve, replanted: farm.foodAmount as number };
  });
  expect(out).not.toBeNull();
  expect(out!.dry, 'the dried field loses the canal bonus and half its potential').toBeLessThan(out!.wet * 0.5);
  expect(out!.dryReserve).toBeLessThan(out!.wetReserve);
  expect(out!.replanted).toBeLessThan(out!.wetReserve);
});

test('the sea keeps its level while the Supe follows the drought and the flood', async ({ page }) => {
  await boot(page);
  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    const seaY = g.water.mesh.position.y as number;
    g.startEnvironmentalEvent('drought');
    for (let i = 0; i < 60; i++) g.updateEnvironment(1);
    return {
      seaY,
      meshY: g.water.mesh.position.y as number,
      offset: g.water.uniforms.inlandOffset.value as number,
      useCoast: g.water.uniforms.useCoast.value as number,
      seasonDry: g.terrain.mesh.material.uniforms.seasonDry.value as number,
      seaSurface: g.waterSurfaceAt(12.5, 160) as number,
      riverSurface: g.waterSurfaceAt(87.5, 160) as number,
      fordWater: g.terrain.isWater(87.5, 80) as boolean,
      fordWalkable: g.pathfinder.isWalkable(87.5, 80) as boolean,
    };
  });
  expect(out.meshY, 'the water plane is not moved as a whole').toBe(out.seaY);
  expect(out.useCoast, 'the coastline mask is bound to the shader').toBe(1);
  expect(out.seasonDry, 'the drought grades the terrain').toBe(1);
  expect(out.offset).toBeLessThan(0);
  expect(out.seaSurface, 'the Pacific does not dry with the Supe').toBe(out.seaY);
  expect(out.riverSurface).toBeLessThan(out.seaY);
  expect(out.fordWater, 'the ford is shallow water').toBe(true);
  expect(out.fordWalkable, 'and the pathfinder wades it').toBe(true);
});

test('the Act III reveal clears the fog over the whole city with the fog on', async ({ page }) => {
  await page.goto('/?mission=m1_caral&seed=3000&low=1&noloop=1&intro=0&fog=1');
  const overlay = page.locator('.ed-overlay', { hasText: 'La Ciudad Sagrada' });
  await overlay.getByRole('button', { name: /COMENZAR MISIÓN/ }).click();
  await overlay.waitFor({ state: 'detached', timeout: 20_000 });
  await page.waitForFunction(() => (window as unknown as { game?: any }).game?.landmark !== undefined, null, {
    timeout: 30_000,
  });
  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    const label = g.siteDef?.placeName ?? { x: 164, z: 69.2 };
    const before = g.fow.isExplored(label.x, label.z) as boolean;
    g.mission.objState.set('a2_excedente', 'completed');
    g.mission.update(0.1, 0);
    document.querySelector<HTMLElement>('.ed-mission-card')?.click();
    g.mission.update(0.1, 0);
    for (let i = 0; i < 30; i++) g.update(0.1, i * 0.1);
    const site = g.discoveries.sites.find((entry: { id: string }) => entry.id === 'caral_pyramid_mayor');
    return { before, state: site?.state as string, explored: g.fow.isExplored(label.x, label.z) as boolean };
  });
  expect(out.before, 'the city starts under fog').toBe(false);
  expect(out.state, 'the discovery animation runs to the end').toBe('done');
  expect(out.explored, 'the label and the upper half are visible').toBe(true);
});

test('the late city sows a little maize in the standing fields', { tag: '@smoke' }, async ({ page }) => {
  await boot(page);
  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    // The field merges its parts by material, so the late maize shows up as extra geometry; the close
    // capture in docs/media/caral-late-maize.webp is the visual check.
    const farmVerts = (farm: any): number => {
      let total = 0;
      farm.view.group.traverse((o: any) => {
        if (o.isMesh) total += o.geometry.attributes.position.count;
      });
      return total;
    };
    g.players[0].resources.food = 800;
    g.players[0].resources.wood = 400;
    const base = g.playerCenter(0);
    const early = g.findFreeSpot(base.x + 10, base.z + 10, 4);
    if (!early) return null;
    const farm = g.placeBuilding('farm', early.x, early.z);
    if (!farm) return null;
    const earlyVerts = farmVerts(farm);
    const lateBefore = g.caralLate as boolean;
    g.startEnvironmentalEvent('drought', true);
    const rebuiltVerts = farmVerts(farm);
    const lateAfter = g.caralLate as boolean;
    const spot = g.findFreeSpot(base.x + 18, base.z + 6, 4);
    if (!spot) return null;
    const newFarm = g.placeBuilding('farm', spot.x, spot.z);
    if (!newFarm) return null;
    return {
      earlyVerts,
      rebuiltVerts,
      newVerts: farmVerts(newFarm),
      lateBefore,
      lateAfter,
      kind: newFarm.kind as string,
    };
  });
  expect(out).not.toBeNull();
  expect(out!.lateBefore, 'the opening city is not the late period').toBe(false);
  expect(out!.lateAfter, 'the Act IV drought marks the late period').toBe(true);
  expect(out!.kind).toBe('farm');
  expect(out!.rebuiltVerts, 'a field sown before the drought is resown').toBeGreaterThan(out!.earlyVerts);
  expect(out!.newVerts, 'a field sown in the late period carries the same crops').toBe(out!.rebuiltVerts);
});

test('the city lives in use before the drought and is sealed afterwards', async ({ page }) => {
  await boot(page);
  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    const finish = (id: string) => {
      g.mission.objState.set(id, 'completed');
      g.mission.update(0.1, 0);
      document.querySelector<HTMLElement>('.ed-mission-card')?.click();
      g.mission.update(0.1, 0);
    };
    finish('a2_excedente');
    finish('a3_acopio');
    finish('a3_obra_terreno');
    finish('a3_obra_relleno');
    finish('a3_obra_muros');
    finish('a3_fuego');
    const afterFire = { phase: g.sitePhase as string, drought: (g.environment.drought ?? 0) as number };
    // The consolidated city holds its interregional fair first; the drought waits for it.
    for (let i = 0; i < 25; i++) g.update(1, i);
    const duringFair = {
      fair: g.mission.getObjectiveState('a3_feria') as string,
      drought: (g.environment.drought ?? 0) as number,
    };
    // The rebuilt compounds stand by then: the closing beat waits for them too.
    finish('a3_conjuntos');
    finish('a3_feria');
    finish('a3_feria_selva');
    finish('a3_feria_norte');
    for (let i = 0; i < 25; i++) g.update(1, i);
    const afterBeat = {
      quake: (g.environment.earthquake ?? 0) as number,
      drought: (g.environment.drought ?? 0) as number,
    };
    const beatListed = (document.querySelector('#ed-objectives')?.textContent ?? '').includes('La ciudad en uso');
    document.querySelector<HTMLElement>('.ed-mission-card')?.click();
    // The quake, the rains and the sand, one after another, and then the dry valley.
    for (let i = 0; i < 90; i++) g.update(1, i);
    const crisis = { ...g.environment } as Record<string, number>;
    const capBefore = g.scene.getObjectByName('sealed_summit') !== undefined;
    g.mission.objState.set('a4_sellar', 'completed');
    g.mission.update(0.1, 0);
    return {
      afterFire,
      duringFair,
      afterBeat,
      crisis,
      beatListed,
      capBefore,
      sealed: g.sitePhase as string,
      capAfter: g.scene.getObjectByName('sealed_summit') !== undefined,
    };
  });
  expect(out.afterFire.phase, 'the fair and the sacred fire exist before the crisis').toBe('in_use');
  expect(out.afterFire.drought, 'no drought during the prosperity beat').toBe(0);
  expect(out.duringFair.fair, 'the fair opens with the city in use').toBe('activo');
  expect(out.duringFair.drought, 'no drought while the fair waits for its merchants').toBe(0);
  expect(out.afterBeat.quake, 'the crisis comes after the city has lived').toBeGreaterThan(0);
  expect(out.afterBeat.drought, 'and the drought closes it, not opens it').toBe(0);
  for (const event of ['el_nino', 'clearing', 'dunes', 'drought']) expect(out.crisis[event], event).toBeGreaterThan(0);
  expect(out.beatListed, 'a beat is not a listed objective').toBe(false);
  expect(out.capBefore).toBe(false);
  expect(out.sealed, 'sealing the Mayor changes the phase').toBe('sealed');
  expect(out.capAfter, 'and buries the summit under stone').toBe(true);
});

test('a drought save restores the sealed city and the dry grove', async ({ page }) => {
  await boot(page);
  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    g.setSitePhase('sealed');
    g.startEnvironmentalEvent('drought');
    for (let i = 0; i < 60; i++) g.updateEnvironment(1);
    g.saveMatch();
  });
  await page.goto('/?load=1&fog=0&low=1&noloop=1');
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game?: any }).game;
      if (g?.sitePhase !== 'sealed' || g?.environment?.drought !== 1) return false;
      const river = g.siteDef?.heightField?.river;
      return [...g.resourceNodes.values()].some(
        (node: any) =>
          node.kind === 'tree' &&
          node.nodeView?.dry === true &&
          Math.hypot(node.pos.x - river.path[0][0], node.pos.z - river.path[0][1]) < 40,
      );
    },
    null,
    { timeout: 30_000 },
  );
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game?: any }).game;
      return (
        (g?.scene.getObjectByName('props_kit_granodiorite_lod0')?.count ?? 0) +
          (g?.scene.getObjectByName('props_kit_granodiorite_lod1')?.count ?? 0) >
        0
      );
    },
    null,
    { timeout: 30_000 },
  );
  const quarryIds = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const ids = [...g.quarries.placements.keys()] as number[];
    return { ids, registered: ids.every((id) => g.resourceNodes.has(id)) };
  });
  expect(quarryIds.ids.length).toBeGreaterThan(0);
  expect(quarryIds.registered, 'loaded quarry instances keep the saved node ids').toBe(true);
  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const dry = [...g.resourceNodes.values()].filter((n: any) => n.kind === 'tree' && n.nodeView?.dry).length;
    return { phase: g.sitePhase as string, drought: g.environment.drought as number, dry };
  });
  expect(out.phase).toBe('sealed');
  expect(out.drought).toBe(1);
  expect(out.dry, 'the riparian grove is still dry, not leafy').toBeGreaterThan(0);
});

test('a drought save restores the late field', async ({ page }) => {
  await boot(page);
  const before = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    g.players[0].resources.food = 400;
    g.players[0].resources.wood = 200;
    const base = g.playerCenter(0);
    const spot = g.findFreeSpot(base.x + 10, base.z + 10, 4);
    if (!spot) return null;
    const farm = g.placeBuilding('farm', spot.x, spot.z);
    if (!farm) return null;
    g.startEnvironmentalEvent('drought', true);
    let verts = 0;
    farm.view.group.traverse((o: any) => {
      if (o.isMesh) verts += o.geometry.attributes.position.count;
    });
    g.saveMatch();
    return { id: farm.id as number, verts, late: g.caralLate as boolean };
  });
  expect(before).not.toBeNull();
  expect(before!.late, 'the drought marks the late period before saving').toBe(true);
  await page.goto('/?load=1&fog=0&low=1&noloop=1');
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game?: any }).game;
      return g?.caralLate === true && [...g.buildings.values()].some((b: any) => b.kind === 'farm' && b.view);
    },
    null,
    { timeout: 30_000 },
  );
  const after = await page.evaluate((id: number) => {
    const g = (window as unknown as { game: any }).game;
    const farm = g.buildings.get(id) ?? [...g.buildings.values()].find((b: any) => b.kind === 'farm');
    let verts = 0;
    farm.view.group.traverse((o: any) => {
      if (o.isMesh) verts += o.geometry.attributes.position.count;
    });
    return { verts, late: g.caralLate as boolean };
  }, before!.id);
  expect(after.late, 'the loaded save restores the late period from the drought').toBe(true);
  expect(after.verts, 'the loaded field keeps the late crop model').toBe(before!.verts);
});

test('the canal gate only answers once Act II asks for it', async ({ page }) => {
  await boot(page);
  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    const before = g.isCanalOpen() as boolean;
    const early = g.toggleCanal() as boolean;
    const lockedState = g.mission.getObjectiveState('a2_canal') as string;
    g.mission.objState.set('a2_campos', 'completed');
    g.mission.update(0.1, 0);
    const askedState = g.mission.getObjectiveState('a2_canal') as string;
    const opened = g.toggleCanal() as boolean;
    g.mission.update(0.1, 0);
    return { before, early, lockedState, askedState, opened, after: g.mission.getObjectiveState('a2_canal') as string };
  });
  expect(out.before).toBe(false);
  expect(out.lockedState).toBe('pendiente');
  expect(out.early, 'the gate is scenery until the objective appears').toBe(false);
  expect(out.askedState).toBe('activo');
  expect(out.opened).toBe(true);
  expect(out.after).toBe('completed');
});

test('the pyramid tour waits for the five complexes, needs a unit in the city and the assembly is announced', async ({
  page,
}) => {
  await boot(page);
  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    g.mission.objState.set('a2_excedente', 'completed');
    g.mission.update(0.1, 0);
    document.querySelector<HTMLElement>('.ed-mission-card')?.click();
    g.mission.update(0.1, 0);
    const atActStart = g.mission.getObjectiveState('obj_complejos') as string;
    const assembly = g.mission.getObjectiveState('obj_asamblea') as string;
    g.mission.objState.set('a3_obra_muros', 'completed');
    g.mission.update(0.1, 0);
    const afterWalls = g.mission.getObjectiveState('obj_complejos') as string;
    // The player raises the five smaller complexes, each from its own work turn.
    for (const name of ['central', 'quarry', 'lesser', 'gallery', 'huanca']) g.mission.complete(`a3_complejo_${name}`);
    g.mission.update(0.1, 0);
    const afterComplexes = g.mission.getObjectiveState('obj_complejos') as string;
    // A unit on the beach cannot register the cards from across the valley.
    const worker = [...g.units.values()].find((u: any) => u.owner === 0 && !u.dead) as any;
    worker.pos.set(26, g.terrain.getHeight(26, 190), 190);
    const farVisit = g.visitHeritage('caral_pyramid_mayor') as boolean;
    const farState = g.mission.getObjectiveState('obj_complejos') as string;
    // Walking the city: each card registers with a unit at its own monument.
    for (const id of [
      'caral_pyramid_mayor',
      'caral_pyramid_central',
      'caral_pyramid_quarry',
      'caral_pyramid_lesser',
      'caral_pyramid_gallery',
      'caral_pyramid_huanca',
    ]) {
      const proxy = g.siteDef.heritageProxies.find((p: any) => p.id === id);
      // Beside the footprint, where a player can actually stand (not inside the monument).
      const x = proxy.x + proxy.w / 2 + 4;
      worker.pos.set(x, g.terrain.getHeight(x, proxy.z), proxy.z);
      g.visitHeritage(id);
    }
    g.mission.update(0.1, 0);
    return {
      atActStart,
      afterWalls,
      afterComplexes,
      assembly,
      farVisit,
      farState,
      state: g.mission.getObjectiveState('obj_complejos') as string,
    };
  });
  expect(out.atActStart, 'the tour is not announced before its monuments exist').toBe('pendiente');
  expect(out.afterWalls, 'the Mayor alone does not open the tour').toBe('pendiente');
  expect(out.afterComplexes, 'the five complexes the player raised open it').toBe('activo');
  expect(out.assembly, 'the assembly is announced but still waits for the call').toBe('pendiente');
  expect(out.farVisit, 'visiting from the beach is refused').toBe(false);
  expect(out.farState).toBe('activo');
  expect(out.state, 'a unit in the city completes the tour').toBe('completed');
});

test('the Chacra and communal-store panels explain their historical abstractions', async ({ page }) => {
  await boot(page);
  const ids = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const center = [...g.buildings.values()].find((b: any) => b.kind === 'center' && b.owner === 0);
    if (!center) return null;
    g.players[0].resources.wood = 300;
    const place = (kind: string, dx: number, dz: number): number | null => {
      const spot = g.findFreeSpot(center.pos.x + dx, center.pos.z + dz, 3);
      if (!spot || !g.executeCommand({ kind: 'place', building: kind, x: spot.x, z: spot.z })) return null;
      const b = [...g.buildings.values()].find(
        (candidate: any) => candidate.kind === kind && candidate.owner === 0 && candidate.pos.x === spot.x,
      );
      if (!b) return null;
      b.constructionComplete = true;
      return b.id as number;
    };
    return { farm: place('farm', 7, 0), mill: place('mill', -7, 0) };
  });
  expect(ids).not.toBeNull();
  expect(ids!.farm).not.toBeNull();
  expect(ids!.mill).not.toBeNull();
  const depot = await page.evaluate((id) => {
    const g = (window as unknown as { game: any }).game;
    return g.buildings.get(id)?.view?.group.getObjectByName('caral_depot') !== undefined;
  }, ids!.mill);
  expect(depot, 'the communal store uses the Caral depot model').toBe(true);
  const bottom = page.locator('#ed-bottom');
  await page.evaluate((id) => {
    const g = (window as unknown as { game: any }).game;
    g.selectBuilding(id);
    g.hud.update(0.2, 0);
  }, ids!.farm);
  await expect(bottom).toContainText('Chacra');
  await expect(bottom).toContainText('abstracción jugable');
  await expect(bottom).toContainText('Dossier de Caral');
  await page.evaluate((id) => {
    const g = (window as unknown as { game: any }).game;
    g.selectBuilding(id);
    g.hud.update(0.2, 0);
  }, ids!.mill);
  await expect(bottom).toContainText('Depósito comunal');
  await expect(bottom).toContainText('depósito comunal');
  await expect(bottom).toContainText('Dossier de Caral');
});

test('the Plaza Central card announces the communal assembly', async ({ page }) => {
  await boot(page);
  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.mission.objState.set('a2_excedente', 'completed');
    g.mission.update(0.1, 0);
    document.querySelector<HTMLElement>('.ed-mission-card')?.click();
    // The plaza is laid out with the retaining walls.
    g.mission.objState.set('a3_obra_muros', 'completed');
    g.mission.update(0.1, 0);
    g.selectedHeritage = 'caral_pyramid_mayor';
    g.hud.update(0.2, 0);
  });
  const bottom = page.locator('#ed-bottom');
  await expect(bottom).toContainText('Pirámide Mayor y Plaza Central');
  await expect(page.getByRole('button', { name: /Convocar asamblea/ })).toHaveCount(1);
  const state = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    if (!g.startAssembly()) return 'not-started';
    const worker = [...g.units.values()].find((u: any) => u.kind === 'worker' && u.owner === 0);
    if (!worker) return 'no-worker';
    worker.pos.set(g.siteCenter.x, g.landmark.position.y, g.siteCenter.z);
    g.mission.update(25, 0);
    return g.getAssemblyState();
  });
  expect(state).toBe('completed');
});

test(
  'the heritage panel skips the disabled certainty chip when binding hotkeys',
  { tag: '@smoke' },
  async ({ page }) => {
    await boot(page);
    await page.evaluate(() => {
      const g = (window as unknown as { game: any }).game;
      g.selectedUnits = [];
      g.selectedBuilding = null;
      g.selectedHeritage = 'caral_pyramid_mayor';
      g.hud.update(0.2, 0);
    });
    const bottom = page.locator('#ed-bottom');
    await expect(bottom.locator('.ed-card.disabled .ed-hotkey')).toHaveCount(0);
    // The first real command keeps a key; the exact letter comes from its stable slot.
    await expect(bottom.locator('#ed-commands .ed-command').first().locator('.ed-hotkey')).toBeVisible();
  },
);

test('the start button waits for the store and names what is missing', { tag: '@smoke' }, async ({ page }) => {
  await boot(page);
  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    g.mission.objState.set('a3_acopio', 'activo');
    Object.assign(g.players[0].resources, { stone: 0, wood: 500, food: 500 });
    g.selectedUnits = [];
    g.selectedBuilding = null;
    g.selectedHeritage = 'caral_pyramid_mayor';
    g.mission.update(0.1, 0);
    g.hud.update(0.2, 0);
  });
  await expect(page.locator('#ed-commands .ed-command.disabled')).toContainText('faltan materiales en el depósito');
  await expect(page.locator('#ed-objectives')).toContainText('Piedra en el depósito: 0/240');
  // No hand-over: the store fills with gathering, and nothing of the pyramid stands yet.
  await expect(page.locator('#ed-commands')).not.toContainText('Entregar materiales');
  expect(await page.evaluate(() => (window as unknown as { game: any }).game.sitePhase)).toBe('aspero');

  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.players[0].resources.stone = 240;
    g.mission.update(0.1, 0);
    g.hud.update(0.2, 0);
  });
  await expect(page.locator('#ed-commands .ed-command').first()).toContainText('Iniciar construcción');
  await expect(page.locator('#ed-commands .ed-command.disabled')).toHaveCount(0);
});

test('the tutorial names the configured build keys', { tag: '@smoke' }, async ({ page }) => {
  await boot(page);
  const text = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.settings.hotkeys = { ...g.settings.hotkeys, buildHouse: 'z' };
    g.camera.setKeymap(g.settings.hotkeys);
    g.tutorial.applySave({
      idx: 0,
      stepId: 'house',
      begun: true,
      finished: false,
      delay: 0,
      stepTime: 0,
      base: { houses: 0, barracks: 0, soldiers: 0, farms: 0, mills: 0, markets: 0 },
    });
    g.tutorial.update(0);
    return document.getElementById('ed-tutorial')?.textContent ?? '';
  });
  expect(text).toContain('Z');
  expect(text).not.toContain('{key:');
});

test('the Act IV departure waits for the beach cohort, not the fishers', { tag: '@smoke' }, async ({ page }) => {
  await boot(page);
  const state = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    const mission = g.mission;
    mission.objState.set('a4_partida', 'activo');
    const workers = [...g.units.values()].filter((u: any) => u.owner === 0 && u.kind === 'worker');
    const banks = [...g.resourceNodes.values()].filter((n: any) => n.kind === 'fishing');
    const anchor = mission.getObjectiveAnchor('a4_partida');
    const dist = (n: any) => Math.hypot(anchor.x - n.pos.x, anchor.z - n.pos.z);
    const nearest = [...banks].sort((a: any, b: any) => dist(a) - dist(b))[0];
    // Worst case: the whole crew works the bank closest to the departure marker.
    workers.forEach((u: any) => {
      u.pos.set(nearest.pos.x, g.terrain.getHeight(nearest.pos.x, nearest.pos.z), nearest.pos.z);
    });
    for (let i = 0; i < 20 * 20; i++) mission.update(1 / 20, i / 20);
    const afterFishers = mission.getObjectiveState('a4_partida');
    // Three of the community walk to the dedicated departure marker.
    workers.slice(0, 3).forEach((u: any) => {
      u.pos.set(anchor.x, g.terrain.getHeight(anchor.x, anchor.z), anchor.z);
    });
    for (let i = 0; i < 20 * 20; i++) mission.update(1 / 20, i / 20);
    return {
      afterFishers,
      afterCohort: mission.getObjectiveState('a4_partida'),
      anchor,
      walkable: g.pathfinder.isWalkable(anchor.x, anchor.z),
      workers: workers.length,
      nearestBank: dist(nearest),
      banks: banks.length,
    };
  });
  expect(state.afterFishers, 'fishers on the banks must not end the mission').toBe('activo');
  expect(state.walkable, 'the departure marker sits on walkable beach').toBe(true);
  expect(state.workers).toBeGreaterThanOrEqual(3);
  expect(state.banks).toBeGreaterThanOrEqual(3);
  expect(state.nearestBank, 'even the closest bank is outside the hold').toBeGreaterThan(15);
  expect(state.afterCohort).toBe('completed');
});

test('a load keeps the optional assembly waiting for the player', { tag: '@smoke' }, async ({ page }) => {
  await boot(page);
  const state = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    g.mission.objState.set('a3_obra_muros', 'completed');
    const save = g.mission.toSave();
    g.mission.applySave({
      ...save,
      objState: save.objState.map(([id, st]: [string, string]) => [id, id === 'a3_obra_muros' ? 'completed' : st]),
    });
    return {
      pending: g.mission.getObjectiveState('obj_asamblea'),
      canCall: g.mission.canActivateObjective('obj_asamblea'),
    };
  });
  expect(state.pending).toBe('pendiente');
  expect(state.canCall).toBe(true);
});

test('the Caral build menu uses period names and icons', { tag: '@smoke' }, async ({ page }) => {
  await boot(page);
  const state = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    const worker = [...g.units.values()].find((u: any) => u.owner === 0 && u.kind === 'worker');
    g.selectedUnits = [worker.id];
    g.selectedBuilding = null;
    g.selectedHeritage = null;
    g.hud.renderBottom();
    const cards = [...document.querySelectorAll('#ed-bottom .ed-card')].map((el) => ({
      name: el.querySelector('.nm')?.textContent ?? '',
      icon: el.querySelector('.ic')?.textContent ?? '',
    }));
    const center = [...g.buildings.values()].find((b: any) => b.owner === 0 && b.kind === 'center');
    g.selectedUnits = [];
    g.selectedBuilding = center.id;
    g.hud.renderBottom();
    const title = document.querySelector('#ed-bottom h3')?.textContent ?? '';
    const centerCards = [...document.querySelectorAll('#ed-bottom .ed-card .nm')].map((el) => el.textContent ?? '');
    return { cards, title, centerCards };
  });
  const mill = state.cards.find((card) => card.name.includes('Depósito comunal'));
  const farm = state.cards.find((card) => card.name.includes('Chacra'));
  expect(mill, 'the mill is the communal store').toBeTruthy();
  expect(farm?.icon, 'Caral does not use the maize icon').toBe('🌱');
  expect(state.cards.some((card) => card.name.includes('Troje'))).toBe(false);
  expect(state.title).toContain('Recinto comunal');
  expect(state.title).not.toContain('Plaza Mayor');
  expect(state.centerCards).not.toContain('Canal de Regadío');
  // The shicras are researched in the communal store (act II), not in Áspero's opening.
  expect(state.centerCards.some((name) => name.includes('Shicras'))).toBe(false);
});

test('the Caral site uses the source LOD and has no procedural fallback mesh', async ({ page }) => {
  await boot(page);
  const state = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const model = g.landmark.getObjectByName('caral_site');
    let meshes = 0;
    g.landmark.traverse((o: any) => {
      if (o.isMesh) meshes++;
    });
    return {
      procedural: !!g.setpiece,
      model: !!model,
      sourceLod: model?.userData?.sourceLod ?? null,
      meshes,
    };
  });
  expect(state.procedural).toBe(false);
  expect(state.model).toBe(true);
  expect(state.sourceLod).toBe(1);
  expect(state.meshes).toBeGreaterThan(3);
});

test('a loaded Caral save keeps the Blender setpiece and the same valley scenery', async ({ page }) => {
  await boot(page);
  const fresh = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    g.visitHeritage('caral_pyramid_mayor');
    g.mission.objState.set('a2_excedente', 'completed');
    g.mission.update(0.1, 0);
    document.querySelector<HTMLElement>('.ed-mission-card')?.click();
    g.mission.objState.set('a3_acopio', 'completed');
    g.mission.update(0.1, 0);
    g.mission.objState.set('a3_obra_terreno', 'completed');
    g.mission.update(0.1, 0);
    g.mission.objState.set('a3_obra_relleno', 'completed');
    g.mission.update(0.1, 0);
    // The walls lay out the plaza, so the assembly can be called.
    g.mission.objState.set('a3_obra_muros', 'completed');
    g.mission.update(0.1, 0);
    g.mission.objState.set('a2_canal', 'activo');
    g.toggleCanal();
    g.startAssembly();
    g.saveMatch();
    return {
      groves: [...g.resourceNodes.values()]
        .filter((n: any) => n.kind === 'tree' && n.variant && !n.dead)
        .map((n: any) => ({ id: n.id, x: n.pos.x, z: n.pos.z, slot: n.treeSlot, variant: n.variant })).length as number,
      reeds: [...g.resourceNodes.values()]
        .filter((n: any) => n.reed && !n.dead)
        .map((n: any) => `${n.reed}@${n.pos.x.toFixed(2)},${n.pos.z.toFixed(2)}`)
        .sort() as string[],
    };
  });
  await page.goto('/?load=1&fog=0&low=1&noloop=1');
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game?: any }).game;
      const landmark = g?.landmark;
      return (
        g?.setpiece === null &&
        g?.isHeritageVisited('caral_pyramid_mayor') === true &&
        g?.isCanalOpen() === true &&
        g?.getAssemblyState() === 'activo' &&
        g?.sitePhase === 'finished' &&
        g?.caralValleyPlan?.approaches.length === 1 &&
        [...(g?.resourceNodes?.values() ?? [])].some((n: any) => n.kind === 'tree' && n.variant) &&
        landmark?.getObjectByName('caral_site') !== undefined &&
        landmark?.getObjectByName('caral_pyramid_mayor') !== undefined &&
        landmark?.getObjectByName('caral_anfiteatro') !== undefined &&
        ['central', 'quarry', 'lesser', 'gallery', 'huanca'].every(
          (name) => landmark?.getObjectByName(`caral_pyramid_${name}`) !== undefined,
        )
      );
    },
    null,
    { timeout: 30_000 },
  );
  const loaded = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const wells = [...g.resourceNodes.values()].filter((n: any) => n.kind === 'well');
    const groveTrees = [...g.resourceNodes.values()]
      .filter((n: any) => n.kind === 'tree' && n.variant && !n.dead)
      .map((n: any) => ({ id: n.id, x: n.pos.x, z: n.pos.z, slot: n.treeSlot, variant: n.variant }));
    return {
      groves: groveTrees.length as number,
      reeds: [...g.resourceNodes.values()]
        .filter((n: any) => n.reed && !n.dead)
        .map((n: any) => `${n.reed}@${n.pos.x.toFixed(2)},${n.pos.z.toFixed(2)}`)
        .sort() as string[],
      // The scenery's reeds keep clear of the beds the load re-plans: it must be the saved beds.
      planned: (g.caralReedBeds ?? [])
        .map((b: any) => `${b.species}@${b.x.toFixed(2)},${b.z.toFixed(2)}`)
        .sort() as string[],
      quarryRadius: Math.min(...wells.map((n: any) => n.navRadius)),
      inField: groveTrees.some((grove: any) =>
        g.caralValleyPlan.fields.some(
          (field: any) =>
            Math.abs(grove.x - field.x) <= field.size / 2 && Math.abs(grove.z - field.z) <= field.size / 2,
        ),
      ),
    };
  });
  expect(loaded.groves, 'the saved grove trees come back, with their species').toBe(fresh.groves);
  expect(fresh.reeds.length, 'the Supe has cane brakes and reed beds to cut').toBeGreaterThanOrEqual(6);
  expect(loaded.reeds, 'the saved cane brakes come back, with their plant').toEqual(fresh.reeds);
  expect(loaded.planned, 'the reloaded scenery clears the same beds').toEqual(fresh.reeds);
  expect(loaded.inField, 'no grove grows inside a reserved valley field').toBe(false);
  expect(loaded.quarryRadius, 'saved quarry nodes rebuild their larger obstacle').toBe(4);
});

test('the authored Caral geometry is deterministic for the same mission seed', async ({ page }) => {
  const read = () =>
    page.evaluate(() => {
      const g = (window as unknown as { game: any }).game;
      const names = [
        'caral_pyramid_mayor',
        'caral_pyramid_central',
        'caral_pyramid_quarry',
        'caral_pyramid_lesser',
        'caral_pyramid_gallery',
        'caral_pyramid_huanca',
        'caral_anfiteatro',
        'caral_site',
      ];
      return names.map((name) => {
        const object = g.landmark.getObjectByName(name);
        if (!object) return `${name}:missing`;
        const p = object.getWorldPosition(new window.THREE.Vector3());
        let verts = 0;
        object.traverse((o: any) => {
          if (o.isMesh && o.geometry?.attributes?.position) verts += o.geometry.attributes.position.count;
        });
        return `${name}:${p.x.toFixed(2)}:${p.y.toFixed(2)}:${p.z.toFixed(2)}:${verts}`;
      });
    });
  await boot(page);
  const first = await read();
  await boot(page);
  const second = await read();
  expect(first).toEqual(second);
});

test('the act IV drought swaps the quincha dwellings for granodiorite', async ({ page }) => {
  await boot(page);
  const out = await page.evaluate(async () => {
    const g = (window as unknown as { game: any }).game;
    const deadline = Date.now() + 20_000;
    while (!g.caralCity && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 50));
    const city = g.caralCity;
    if (!city) throw new Error('the authored Caral city did not load');
    const vertices = (): number => {
      let count = 0;
      city.group.traverse((object: any) => {
        if (object.isMesh && object.geometry?.attributes?.position) count += object.geometry.attributes.position.count;
      });
      return count;
    };
    g.setSitePhase('in_use');
    // The residences come with the complexes the player raised.
    for (const name of ['central', 'quarry', 'lesser', 'gallery', 'huanca']) g.addSiteBuild(`caral_pyramid_${name}`);
    const quincha = vertices();
    // `models` only holds the pieces whose GLB parsed, so it proves the stone kit actually loaded.
    const models: string[] = [...(city.models?.keys?.() ?? [])];
    const housesBefore = city.standingHouses().length;
    g.setSitePhase('late');
    return {
      phase: g.sitePhase,
      quincha,
      stone: vertices(),
      models,
      housesBefore,
      housesAfter: city.standingHouses().length,
    };
  });
  expect(out.phase).toBe('late');
  expect(out.models).toEqual(expect.arrayContaining(['house_late', 'house_late_elite']));
  expect(out.housesAfter, 'the late phase keeps every dwelling').toBe(out.housesBefore);
  expect(out.housesAfter).toBeGreaterThanOrEqual(
    CARAL_CITY_LAYOUT.filter((p) => p.asset === 'house_common' || p.asset === 'house_elite').length,
  );
  expect(out.stone, 'the phase change re-bakes the dwellings').not.toBe(out.quincha);
});

test('the neighbours leave their dwellings, come home and wear the ground', async ({ page }) => {
  const errors = await boot(page);
  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    g.mission.city.active = true;
    // Nobody is about in a hungry city.
    g.mission.city.fillLarder();
    g.players[0].resources.food = 1000;
    g.canalOpen = true;
    for (const [x, z] of [
      [146, 122],
      [158, 122],
      [146, 146],
      [158, 146],
    ])
      g.spawnScriptedBuilding('house', 0, x, z);
    g.spawnScriptedBuilding('fire_altar', 0, 152, 134);
    g.mission.city.update(1);
    g.updateHazards(0.1, 0);
  });
  await page.waitForFunction(() => (window as unknown as { game: any }).game.neighbours?.ready, null, {
    timeout: 30_000,
  });
  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const units = g.units.size;
    const seen = new Set<string>();
    let most = 0;
    for (let i = 0; i < 3000; i++) {
      g.updateHazards(0.1, i / 10);
      for (const p of g.neighbours.people) seen.add(p.state);
      most = Math.max(most, g.neighbours.count);
    }
    const worn = g.neighbours.grounds[0].mesh.visible;
    g.runtime.render();
    g.environment.drought = 1;
    for (let i = 0; i < 1800; i++) g.updateHazards(0.1, i / 10);
    return { seen: [...seen].sort(), most, worn, dry: g.neighbours.people.length, units: g.units.size - units };
  });
  // The families of the four houses and Áspero's own: two figures, and one of them once the canal is dry.
  expect(out).toEqual({ seen: ['back', 'indoors', 'out', 'there'], most: 2, worn: true, dry: 1, units: 0 });
  expect(errors).toEqual([]);
});

test('an improving dwelling is rebuilt over its old rooms, and a load finds it finished', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await boot(page);
  const out = await page.evaluate(async () => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    const { levels, builders } = g.mission.def.city.homes;
    const at = g.mission.getObjectiveAnchor('a3_familias');
    const home = g.spawnScriptedBuilding('house', 0, at.x, at.z);
    g.camera.moveTo(at.x, at.z, true);
    const before = home.view;
    g.dressBuilding(home.id, levels[1].model, builders);
    const kept = home.view === before;
    const step = (seconds: number) => {
      for (let i = 0; i < seconds * 10; i++) g.updateHazards(0.1, i / 10);
      g.runtime.render();
    };
    for (let i = 0; i < 100 && !g.homeWorks.figureNear(0, 0, () => ({ x: 0, y: 0 })); i++) {
      step(0.1);
      if (g.homeWorks.figureNear(0, 0, () => ({ x: 0, y: 0 })) !== null) break;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    const people = g.homeWorks.figureNear(0, 0, () => ({ x: 0, y: 0 })) !== null;
    step(9);
    const swapped = home.view !== before;
    step(12);
    return { kept, people, swapped, left: g.homeWorks.count, fill: !!g.scene.getObjectByName('home_fill') };
  });
  expect(out).toEqual({ kept: true, people: true, swapped: true, left: 0, fill: false });
  expect(errors).toEqual([]);
});
