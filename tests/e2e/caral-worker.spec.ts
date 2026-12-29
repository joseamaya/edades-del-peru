import { test, expect, type Page } from '@playwright/test';
import { CARAL_WORKER_SHADOW_SKIP_MESHES } from '../../src/model/defs/modelAssets';

interface WorkerState {
  state: string | null;
  carry: boolean;
  tool: boolean;
}

async function startCaral(page: Page): Promise<void> {
  await page.goto('/?mission=m1_caral&low=1&noloop=1');
  await page.waitForFunction(() => (window as unknown as { game?: unknown }).game !== undefined, null, {
    timeout: 30_000,
  });
  await page.getByText('COMENZAR MISIÓN').click();
  await page.waitForTimeout(150);
}

test('the Caral worker is rigged, animated by its orders and keeps gameplay intact', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  await startCaral(page);
  const shadowSkip = CARAL_WORKER_SHADOW_SKIP_MESHES;

  const initial = await page.evaluate((skipNames) => {
    const g = (window as unknown as { game: any }).game;
    const workers = [...g.units.values()].filter((u: any) => u.kind === 'worker' && u.owner === 0);
    const worker = workers[0];
    const male = String(worker.rig.variantId).endsWith('_m');
    const tunic = male ? 'attire_tunic_m' : 'attire_tunic_f';
    const lower = male ? 'attire_wrap_m' : 'attire_skirt_f';
    const sash = male ? 'attire_sash_m' : 'attire_sash';
    const attire = [tunic, lower, sash, 'attire_headband', 'attire_carry', 'attire_tool'].map(
      (name) => !!worker.rig.root.getObjectByName(name),
    );
    // The proportion pass scales the head 1.12 around its bone pivot (female ~0.284 m, male ~0.269 m in the
    // bind pose); a revert or a pivot regression drops it back near 0.24.
    const body = worker.rig.root.getObjectByName(male ? 'Body_m' : 'Body_f') as any;
    let headHeight = 0;
    if (body) {
      const position = body.geometry.getAttribute('position');
      const skinIndex = body.geometry.getAttribute('skinIndex');
      const skinWeight = body.geometry.getAttribute('skinWeight');
      let min = Infinity;
      let max = -Infinity;
      for (let i = 0; i < position.count; i++) {
        let best = 0;
        for (let k = 1; k < 4; k++) {
          if (skinWeight.getComponent(i, k) > skinWeight.getComponent(i, best)) best = k;
        }
        if (body.skeleton.bones[skinIndex.getComponent(i, best)]?.name !== 'Head') continue;
        const y = position.getY(i);
        min = Math.min(min, y);
        max = Math.max(max, y);
      }
      headHeight = max - min;
    }
    const shadows = (name: string): { cast: boolean; receive: boolean } | null => {
      const mesh = worker.rig.root.getObjectByName(name) as {
        castShadow?: boolean;
        receiveShadow?: boolean;
      } | null;
      return mesh ? { cast: !!mesh.castShadow, receive: !!mesh.receiveShadow } : null;
    };
    return {
      assets: (window as unknown as { __modelAssets: () => any[] }).__modelAssets(),
      workers: workers.length,
      rigged: workers.filter((u: any) => !!u.rig).length,
      attire,
      headHeight,
      shadowSkipOk: skipNames.every((name) => {
        const flags = shadows(name);
        return !!flags && !flags.cast && !flags.receive;
      }),
      // Only the body is in the shadow pass (the VSM draws receivers too, so garments drop both flags).
      bodyOnlyShadow:
        [male ? 'Body_m' : 'Body_f'].every((name) => {
          const flags = shadows(name);
          return !!flags && flags.cast && flags.receive;
        }) &&
        [tunic, lower, male ? 'attire_sash_m' : 'attire_sash'].every((name) => {
          const flags = shadows(name);
          return !!flags && !flags.cast && !flags.receive;
        }),
      hasPickProxy: !!worker.view.pickProxy,
    };
  }, shadowSkip);
  expect(initial.assets.find((asset) => asset.id === 'human_base')?.state).toBe('ready');
  expect(initial.workers).toBeGreaterThan(0);
  expect(initial.rigged).toBe(initial.workers);
  expect(initial.headHeight).toBeGreaterThan(0.26);
  expect(initial.headHeight).toBeLessThan(0.31);
  expect(initial.attire.every(Boolean)).toBe(true);
  expect(initial.shadowSkipOk).toBe(true);
  expect(initial.bodyOnlyShadow).toBe(true);
  expect(initial.hasPickProxy).toBe(true);

  const simulation = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    let time = 0;
    for (let i = 0; i < 1800; i++) {
      time += 1 / 60;
      g.loop.onUpdate(1 / 60, time);
    }
    const workers = [...g.units.values()].filter((u: any) => u.kind === 'worker' && u.owner === 0);
    return workers.map((u: any) => ({
      state: u.rig?.currentState ?? null,
      carry: !!u.rig?.root.getObjectByName('attire_carry')?.visible,
      tool: !!u.rig?.root.getObjectByName('attire_tool')?.visible,
    })) as WorkerState[];
  });
  // The human opening workers stay idle at the base (no auto-gather).
  expect(simulation.every((worker) => worker.state === 'idle')).toBe(true);
  expect(simulation.every((worker) => !worker.carry)).toBe(true);

  const tasks = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const worker = [...g.units.values()].find((u: any) => u.kind === 'worker' && u.owner === 0);
    let time = 0;
    const step = (count: number): void => {
      for (let i = 0; i < count; i++) {
        time += 1 / 60;
        g.loop.onUpdate(1 / 60, time);
      }
    };
    /** Until he has walked the last steps and works. */
    const work = (): void => {
      step(8);
      for (let i = 0; i < 900 && /idle|walk|brisk|run/.test(worker.rig.currentState); i++) step(1);
      step(8);
    };
    const snapshot = () => ({
      state: worker.rig?.currentState ?? null,
      clip: worker.rig?.currentClipName ?? null,
      carry: !!worker.rig?.root.getObjectByName('attire_carry')?.visible,
      tool: !!worker.rig?.root.getObjectByName('attire_tool')?.visible,
      axe: !!worker.rig?.root.getObjectByName('attire_axe')?.visible,
      maul: !!worker.rig?.root.getObjectByName('attire_maul')?.visible,
    });
    const place = (x: number, z: number): void => {
      worker.clearOrders();
      worker.gatherCarry = { food: 0, wood: 0, silver: 0, stone: 0 };
      worker.currentResource = null;
      worker.walkCycle = 0;
      worker.path.length = 0;
      worker.pathIdx = 0;
      worker.pos.set(x, g.terrain.getHeight(x, z), z);
      worker.view.setPosition(x, worker.pos.y, z);
      g.camera.moveTo(x, z, true);
    };

    // The nearest first: a figure in the fog sleeps, and plays nothing.
    const away = (n: any): number => Math.hypot(n.pos.x - worker.pos.x, n.pos.z - worker.pos.z);
    const nodes = [...g.resourceNodes.values()].sort((a: any, b: any) => away(a) - away(b));
    const node = nodes.find((n: any) => !n.dead && n.resource === 'wood') ?? nodes.find((n: any) => !n.dead);
    place(node.pos.x + 1.2, node.pos.z);
    g.executeCommand({
      kind: 'order',
      unitIds: [worker.id],
      order: { kind: 'gather', entityId: node.id },
      clear: true,
    });
    worker.path.length = 0;
    worker.pathIdx = 0;
    worker.walkCycle = 0;
    work();
    const gather = snapshot();

    // Open ground: a worker standing on a tree or a wall walks out of it before anything else.
    const open = g.pathfinder.nearestWalkablePoint(node.pos.x + 6, node.pos.z, 20, g.pathfinder.mainComponent());
    const building = g.spawnScriptedBuilding('house', 0, open.x, open.z);
    building.beginConstruction();
    place(building.pos.x - (building.radius + 1.2), building.pos.z);
    g.executeCommand({
      kind: 'order',
      unitIds: [worker.id],
      order: { kind: 'build', entityId: building.id },
      clear: true,
    });
    worker.path.length = 0;
    worker.pathIdx = 0;
    worker.walkCycle = 0;
    work();
    const build = snapshot();

    const field = g.spawnScriptedBuilding('farm', 0, open.x + 8, open.z + 8);
    place(field.pos.x, field.pos.z);
    g.executeCommand({
      kind: 'order',
      unitIds: [worker.id],
      order: { kind: 'gather', entityId: field.id },
      clear: true,
    });
    worker.path.length = 0;
    worker.pathIdx = 0;
    worker.walkCycle = 0;
    work();
    const till = snapshot();

    const dropsite = [...g.buildings.values()].find(
      (b: any) => b.owner === 0 && b.isDropsite && b.dropTypes?.includes('wood'),
    );
    place(dropsite.pos.x + 8, dropsite.pos.z);
    worker.gatherCarry = { food: 0, wood: 10, silver: 0, stone: 0 };
    worker.currentResource = 'wood';
    g.executeCommand({
      kind: 'order',
      unitIds: [worker.id],
      order: { kind: 'deliver', entityId: dropsite.id },
      clear: true,
    });
    step(12);
    const deliver = snapshot();
    worker.clearOrders();
    worker.gatherCarry = { food: 0, wood: 0, silver: 0, stone: 0 };
    worker.currentResource = null;
    return { gather, build, till, deliver };
  });
  // Felling is a two-handed swing with the stone axe, not the field harvest with the digging stick.
  expect(tasks.gather).toMatchObject({ state: 'chop', clip: 'Fell_Loop', tool: false, axe: true });
  expect(tasks.build).toMatchObject({
    state: 'build',
    // A wall is laid by hand, on the knees.
    clip: 'Lay_Loop',
    carry: false,
    tool: false,
    axe: false,
    maul: false,
  });
  // A field is a building, not a node: it still asks for the digging stick.
  expect(tasks.till).toMatchObject({ state: 'dig', clip: 'Dig_Loop', tool: true, axe: false, maul: false });
  expect(tasks.deliver).toMatchObject({
    state: 'walk_carry',
    clip: 'Walk_Carry_Loop',
    carry: true,
    tool: false,
    axe: false,
  });

  const transitions = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const worker = [...g.units.values()].find((u: any) => u.kind === 'worker' && u.owner === 0);
    let time = 0;
    g.executeCommand({
      kind: 'order',
      unitIds: [worker.id],
      // North is open ground here: the communal seat stands to the west and a house of Áspero to the east.
      order: { kind: 'move', target: { x: worker.pos.x, z: worker.pos.z - 4 } },
      clear: true,
    });
    for (let i = 0; i < 60; i++) {
      time += 1 / 60;
      g.loop.onUpdate(1 / 60, time);
    }
    const walking = worker.rig?.currentState ?? null;
    worker.clearOrders();
    for (let i = 0; i < 90; i++) {
      time += 1 / 60;
      g.loop.onUpdate(1 / 60, time);
    }
    return { walking, idle: worker.rig?.currentState ?? null };
  });
  expect(transitions.walking, 'an unloaded worker walks briskly').toBe('brisk');
  expect(transitions.idle).toBe('idle');

  const lifecycle = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const worker = [...g.units.values()].find((u: any) => u.kind === 'worker' && u.owner === 0);
    g.selectUnits([worker.id]);
    const selected = g.selectedUnits.includes(worker.id);
    const saved = g.saveMatch();
    const workerAsset = () =>
      (window as unknown as { __modelAssets: () => any[] }).__modelAssets().find((asset) => asset.id === 'human_base');
    const refsBefore = workerAsset().refs;
    const spawned = g.spawnScriptedUnit('worker', 0, worker.pos.x + 3, worker.pos.z + 3);
    const spawnedRigged = !!spawned.rig;
    spawned.removeFromScene();
    const refsAfter = workerAsset().refs;
    return {
      selected,
      saved,
      spawnedRigged,
      refsBefore,
      refsAfter,
      id: worker.id,
      gender: worker.gender,
      variant: worker.rig?.variantId ?? null,
    };
  });
  expect(lifecycle.selected).toBe(true);
  expect(lifecycle.saved).toBe(true);
  expect(lifecycle.spawnedRigged).toBe(true);
  expect(lifecycle.refsAfter).toBe(lifecycle.refsBefore);
  expect(lifecycle.gender).toBeTruthy();
  expect(lifecycle.variant).toMatch(/_f$|_m$/);

  await page.goto('/?load=1');
  await page.evaluate((id) => ((window as unknown as { __savedUnitId: number }).__savedUnitId = id), lifecycle.id);
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game?: any }).game;
      return !!g && g.units.size > 0;
    },
    null,
    { timeout: 30_000 },
  );
  const restored = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const workers = [...g.units.values()].filter((u: any) => u.kind === 'worker' && u.owner === 0);
    const restoredWorker = workers.find((u: any) => u.id === window.__savedUnitId);
    return {
      workers: workers.length,
      rigged: workers.filter((u: any) => !!u.rig).length,
      asset: (window as unknown as { __modelAssets: () => any[] })
        .__modelAssets()
        .find((asset) => asset.id === 'human_base')?.state,
      gender: restoredWorker?.gender ?? null,
      variant: restoredWorker?.rig?.variantId ?? null,
    };
  });
  expect(restored.workers).toBeGreaterThan(0);
  expect(restored.rigged).toBe(restored.workers);
  expect(restored.asset).toBe('ready');
  expect(restored.gender).toBe(lifecycle.gender);
  expect(restored.variant).toBe(lifecycle.variant);
  expect(errors).toEqual([]);
});

test('a damaged worker flinches once and clears the hit reaction', async ({ page }) => {
  await startCaral(page);
  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    const worker = [...g.units.values()].find((u: any) => u.owner === 0 && !u.dead && u.kind === 'worker');
    const hpBefore = worker.hp;
    worker.takeDamage(5, -1);
    g.loop.onUpdate(1 / 60, 0);
    const started = { playing: worker.rig.hitPlaying, react: worker.hitReact };
    for (let i = 1; i <= 40; i++) g.loop.onUpdate(1 / 60, i / 60);
    return {
      started,
      hpBefore,
      hpAfter: worker.hp,
      after: worker.rig.hitPlaying,
      clip: worker.rig.currentClipName,
    };
  });
  expect(out.started.playing).toBe(true);
  expect(out.started.react).toBeGreaterThan(0);
  expect(out.hpAfter).toBeLessThan(out.hpBefore);
  expect(out.after).toBe(false);
  expect(out.clip).toBe('Idle_Loop');
});
