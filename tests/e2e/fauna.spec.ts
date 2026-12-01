import { test, expect, type Page } from '@playwright/test';

interface WildlifeEntry {
  species: string;
  rigged: boolean;
  state: string | null;
  x: number;
  y: number;
  z: number;
}

interface AssetStatus {
  id: string;
  state: string;
  refs: number;
}

async function step(page: Page, steps: number): Promise<void> {
  await page.evaluate((count) => {
    const g = (window as unknown as { game: any }).game;
    let time = 0;
    for (let i = 0; i < count; i++) {
      time += 1 / 60;
      g.loop.onUpdate(1 / 60, time);
    }
  }, steps);
}

test('the llama and vicuña use their rigged models and keep the procedural fallback', async ({ page }) => {
  const errors: string[] = [];
  const modelWarnings: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
    if (msg.type() === 'warning' && msg.text().includes('[models]')) modelWarnings.push(msg.text());
  });

  await page.goto('/?play=1&seed=777&map=altiplano&low=1&fog=0&noloop=1');
  await page.waitForFunction(() => (window as unknown as { game?: unknown }).game !== undefined, null, {
    timeout: 30_000,
  });

  const initial = await page.evaluate(() => {
    const w = window as unknown as { __modelAssets: () => AssetStatus[]; game: any };
    return {
      assets: w.__modelAssets(),
      fauna: w.game.wildlife.debugSnapshot() as WildlifeEntry[],
      region: w.game.mapProfile.region as string,
    };
  });
  expect(initial.region).toBe('altiplano');
  expect(initial.assets.find((asset) => asset.id === 'llama')?.state).toBe('ready');
  expect(initial.fauna.length).toBeGreaterThan(0);
  expect(initial.fauna.length).toBeLessThanOrEqual(16);

  await step(page, 240);

  const observed = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const fauna = g.wildlife.debugSnapshot() as WildlifeEntry[];
    return {
      fauna,
      terrain: fauna.filter((a) => a.rigged).map((a) => ({ y: a.y, ground: g.terrain.getHeight(a.x, a.z) as number })),
    };
  });
  const llamas = observed.fauna.filter((a) => a.species === 'llama');
  expect(llamas.some((a) => a.rigged)).toBe(true);
  expect(observed.fauna.some((a) => a.species === 'vicuna' && a.rigged)).toBe(true);
  expect(llamas.some((a) => a.state === 'walk' || a.state === 'eat')).toBe(true);
  for (const sample of observed.terrain) expect(Math.abs(sample.y - sample.ground)).toBeLessThan(0.02);

  const orientation = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const THREE = (window as unknown as { THREE: any }).THREE;
    let walking: any = null;
    for (let i = 0; i < 240 && !walking; i++) {
      g.wildlife.update(1 / 60);
      walking = g.wildlife.animals.find((a: any) => a.rig?.currentState === 'walk');
    }
    if (!walking) return null;
    const before = walking.group.position.clone();
    g.wildlife.update(1 / 60);
    const velocity = walking.group.position.clone().sub(before);
    if (velocity.lengthSq() < 1e-8) return null;
    const quaternion = new THREE.Quaternion();
    walking.group.getWorldQuaternion(quaternion);
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(quaternion);
    return { dot: velocity.normalize().dot(forward.normalize()) };
  });
  expect(orientation).not.toBeNull();
  expect(orientation!.dot).toBeGreaterThan(0.9);

  expect(errors).toEqual([]);
  expect(modelWarnings).toEqual([]);

  await page.evaluate(() => (window as unknown as { game: { destroy: () => void } }).game.destroy());
  const afterDestroy = await page.evaluate(() =>
    (window as unknown as { __modelAssets: () => AssetStatus[] }).__modelAssets(),
  );
  expect(afterDestroy.find((asset) => asset.id === 'llama')?.state).toBe('idle');
});

const FLIGHT_CASES = [
  { species: 'condor', map: 'andes', seed: 777, regions: ['andean_valley'], minHeight: 5 },
  {
    species: 'pelican',
    map: 'coast',
    seed: 1780,
    regions: ['north_coast', 'central_coast', 'south_coast'],
    minHeight: 3,
  },
];

for (const flight of FLIGHT_CASES) {
  test(`the ${flight.species} flies its rig over the ${flight.map} map`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.goto(`/?play=1&seed=${flight.seed}&map=${flight.map}&low=1&fog=0&noloop=1`);
    await page.waitForFunction(() => (window as unknown as { game?: unknown }).game !== undefined, null, {
      timeout: 30_000,
    });
    await step(page, 240);

    const state = await page.evaluate((species) => {
      const g = (window as unknown as { game: any }).game;
      return {
        region: g.mapProfile.region as string,
        assets: (window as unknown as { __modelAssets: () => AssetStatus[] }).__modelAssets(),
        birds: (g.wildlife.debugSnapshot() as WildlifeEntry[])
          .filter((a) => a.species === species)
          .map((a) => ({ ...a, ground: g.terrain.getHeight(a.x, a.z) as number })),
      };
    }, flight.species);
    expect(flight.regions).toContain(state.region);
    expect(state.assets.find((asset) => asset.id === flight.species)?.state).toBe('ready');
    expect(state.birds.length).toBeGreaterThan(0);
    for (const bird of state.birds) {
      expect(bird.rigged).toBe(true);
      expect(bird.y - bird.ground).toBeGreaterThan(flight.minHeight);
      expect(['idle', 'flap']).toContain(bird.state);
    }
    expect(errors).toEqual([]);

    await page.evaluate(() => (window as unknown as { game: { destroy: () => void } }).game.destroy());
  });
}

test('hunt nodes start as a walking herd and become stylised carcasses', async ({ page }) => {
  await page.goto('/?play=1&seed=777&map=altiplano&low=1&fog=0&noloop=1');
  await page.waitForFunction(() => (window as unknown as { game?: unknown }).game !== undefined, null, {
    timeout: 30_000,
  });

  const state = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const node = [...g.resourceNodes.values()].find((n: any) => n.kind === 'hunt');
    if (!node) return null;
    const herd = node.nodeView!.view.getObjectByName('hunt_herd');
    if (!herd) return null;
    const body = herd.getObjectByName('hunt_bodies');
    const carcasses = herd.getObjectByName('hunt_carcasses');
    if (!body || !carcasses) return null;
    // The highland hunt uses the project vicuña, so the live herd is rigged; the instanced bodies are the
    // fallback and stay at zero instances.
    const rigs = (herd.children as any[]).filter((child) => String(child.name).startsWith('hunt_animal_'));
    if (rigs.length !== 3) return null;
    const before = [rigs[0].position.x, rigs[0].position.z];
    // Grazing pauses the walk, so sample a few seconds of steps to see the herd move.
    for (let i = 1; i <= 60; i++) node.update(1 + i * 0.1);
    const after = [rigs[0].position.x, rigs[0].position.z];
    const liveAtStart = rigs.filter((rig) => rig.visible).length;
    const bodiesAtStart = body.count;

    node.subtract(node.maxAmount * 0.5);
    const afterHalf = { live: rigs.filter((rig) => rig.visible).length, carcasses: carcasses.count };

    node.subtract(node.maxAmount * 0.4);
    const afterMost = { live: rigs.filter((rig) => rig.visible).length, carcasses: carcasses.count };

    node.subtract(node.maxAmount);
    const depleted = {
      live: rigs.filter((rig) => rig.visible).length,
      carcasses: carcasses.count,
      rotation: node.nodeView!.view.rotation.x,
    };

    return { before, after, liveAtStart, bodiesAtStart, afterHalf, afterMost, depleted };
  });

  expect(state).not.toBeNull();
  expect(state!.before).not.toEqual(state!.after);
  expect(state!.liveAtStart).toBe(3);
  expect(state!.bodiesAtStart).toBe(0);
  expect(state!.afterHalf).toEqual({ live: 2, carcasses: 1 });
  expect(state!.afterMost).toEqual({ live: 1, carcasses: 2 });
  expect(state!.depleted).toEqual({ live: 0, carcasses: 3, rotation: 0 });
});
