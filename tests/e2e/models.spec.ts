import { test, expect, type Page } from '@playwright/test';

interface RigSnapshot {
  states: (string | null)[];
  times: number[];
  bones: number[][];
}

interface AssetStatus {
  id: string;
  state: string;
  refs: number;
  clips: string[];
}

async function bootDemo(page: Page): Promise<void> {
  await page.goto('/?play=1&seed=777&fog=0&low=1&rig=1&noloop=1');
  await page.waitForFunction(
    () => {
      const w = window as unknown as { game?: unknown; __rigDemo?: unknown };
      return w.game !== undefined && w.__rigDemo !== undefined;
    },
    null,
    { timeout: 30_000 },
  );
}

test('local GLB rigs load, clone independently and animate without touching the simulation', async ({ page }) => {
  const errors: string[] = [];
  const modelWarnings: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
    if (msg.type() === 'warning' && msg.text().includes('[models]')) modelWarnings.push(msg.text());
  });

  await bootDemo(page);

  const state = await page.evaluate(() => {
    const w = window as unknown as { game: any; __modelAssets: () => AssetStatus[]; __rigDemo: any };
    return {
      assets: w.__modelAssets(),
      units: w.game.units.size,
      buildings: w.game.buildings.size,
      snapshot: w.__rigDemo.snapshot() as RigSnapshot,
    };
  });

  // `?rig=1` previews the shipped worker now; the 1.9 MB mannequin fixture is no longer loaded.
  const worker = state.assets.find((entry) => entry.id === 'human_base');
  expect(worker?.state).toBe('ready');
  expect(worker?.clips).toContain('Idle_Loop');
  // The shipped worker is also referenced by the match units, so the demo is not the only owner.
  expect(worker?.refs).toBeGreaterThanOrEqual(2);
  expect(state.snapshot.states).toEqual(['idle', 'gather']);
  expect(state.units).toBeGreaterThan(0);

  const before = state.snapshot;
  await page.evaluate(() => {
    const demo = (window as unknown as { __rigDemo: { update: (dt: number) => void } }).__rigDemo;
    for (let i = 0; i < 60; i++) demo.update(1 / 60);
  });
  const after = await page.evaluate(
    () => (window as unknown as { __rigDemo: { snapshot: () => RigSnapshot } }).__rigDemo.snapshot() as RigSnapshot,
  );

  expect(after.times[0]).toBeGreaterThan(before.times[0]);
  expect(after.times[1]).toBeGreaterThan(before.times[1]);
  expect(after.bones[0]).not.toEqual(after.bones[1]);
  expect(errors).toEqual([]);

  await page.evaluate(() => (window as unknown as { game: { destroy: () => void } }).game.destroy());
  const afterDestroy = await page.evaluate(
    () => (window as unknown as { __modelAssets: () => AssetStatus[] }).__modelAssets()[0],
  );
  expect(afterDestroy.state).toBe('idle');
  expect(modelWarnings).toEqual([]);
});

test('m7 cavalry, rebel infantry and riflemen load their rigs instead of procedural models', async ({ page }) => {
  const warnings: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'warning' && msg.text().includes('[models]')) warnings.push(msg.text());
  });
  await page.goto('/?play=1&mission=m7_tupac_amaru&seed=1780&fog=0&low=1&noloop=1');
  await page.waitForFunction(() => (window as unknown as { game?: unknown }).game !== undefined, null, {
    timeout: 30_000,
  });
  await page.getByRole('button', { name: /Comenzar misión/i }).click();
  // The riders and the fusileros join with the pack trains; here they are called at once.
  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const c = g.playerCenter(0);
    for (const [i, kind] of ['cavalry', 'cavalry', 'rifleman'].entries())
      g.spawnScriptedUnit(kind, 0, c.x - 12 + i * 3, c.z - 16);
  });
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game: { units: Map<string, { kind: string; rig: unknown }> } }).game;
      return [...g.units.values()]
        .filter((unit) => ['cavalry', 'artillery', 'rifleman'].includes(unit.kind))
        .every((unit) => unit.rig !== null);
    },
    null,
    { timeout: 15_000 },
  );
  const state = await page.evaluate(() => {
    const g = (
      window as unknown as {
        game: { units: Map<string, { kind: string; rig: { root: { name: string } } | null }> };
      }
    ).game;
    const cavalry = [...g.units.values()].filter((unit) => unit.kind === 'cavalry');
    const artillery = [...g.units.values()].filter((unit) => unit.kind === 'artillery');
    const infantry = [...g.units.values()].filter((unit) => unit.kind === 'rifleman');
    const assets = (window as unknown as { __modelAssets: () => AssetStatus[] }).__modelAssets();
    return {
      cavalry: cavalry.map((unit) => unit.rig?.root.name ?? null),
      artillery: artillery.map((unit) => unit.rig?.root.name ?? null),
      infantry: infantry.map((unit) => unit.rig?.root.name ?? null),
      mounted: assets.find((asset) => asset.id === 'mounted_rig')?.state,
      siege: assets.find((asset) => asset.id === 'siege_rig')?.state,
      worker: assets.find((asset) => asset.id === 'human_base')?.state,
    };
  });
  expect(state.cavalry.length).toBeGreaterThan(0);
  expect(state.cavalry.every((name) => name === 'rig:mounted_rig')).toBe(true);
  // The m7 dossier records that the rebels had no artillery train; this mission ships none.
  expect(state.artillery.length).toBe(0);
  expect(state.infantry.length).toBeGreaterThan(0);
  // Túpac Amaru II is a rifleman with his own hero rig; the rest of the infantry shares the human base.
  expect(state.infantry.filter((name) => name === 'rig:tupac_amaru_hero')).toHaveLength(1);
  expect(state.infantry.every((name) => name === 'rig:human_base' || name === 'rig:tupac_amaru_hero')).toBe(true);
  expect(state.mounted).toBe('ready');
  expect(state.worker).toBe('ready');
  expect(warnings).toEqual([]);
});

test('cavalry seats the shared infantry body astride the mount', async ({ page }) => {
  await page.goto('/?play=1&mission=m7_tupac_amaru&seed=1780&fog=0&low=1&noloop=1');
  await page.waitForFunction(() => (window as unknown as { game?: unknown }).game !== undefined, null, {
    timeout: 30_000,
  });
  await page.getByRole('button', { name: /Comenzar misión/i }).click();
  // The riders and the fusileros join with the pack trains; here they are called at once.
  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const c = g.playerCenter(0);
    for (const [i, kind] of ['cavalry', 'cavalry', 'rifleman'].entries())
      g.spawnScriptedUnit(kind, 0, c.x - 12 + i * 3, c.z - 16);
  });
  await page.waitForFunction(
    () => {
      const g = (window as unknown as { game: { units: Map<string, { kind: string; rig: unknown }> } }).game;
      const cavalry = [...g.units.values()].filter((unit) => unit.kind === 'cavalry');
      return cavalry.length > 0 && cavalry.every((unit) => unit.rig !== null);
    },
    null,
    { timeout: 15_000 },
  );
  // Let the mixers run a few frames so the seated pose is applied over the playing clip.
  await page.waitForTimeout(500);
  const riders = await page.evaluate(() => {
    type Obj = {
      name: string;
      visible: boolean;
      isMesh?: boolean;
      parent: Obj | null;
      traverse(fn: (o: Obj) => void): void;
      getObjectByName(name: string): Obj | undefined;
      getWorldPosition(v: Vec): Vec;
      getWorldDirection(v: Vec): Vec;
    };
    type Vec = {
      x: number;
      y: number;
      z: number;
      clone(): Vec;
      sub(v: Vec): Vec;
      normalize(): Vec;
      dot(v: Vec): number;
    };
    const g = (
      window as unknown as {
        game: { units: Map<string, { kind: string; pos: { y: number }; rig: { root: Obj } | null }> };
      }
    ).game;
    const cavalry = [...g.units.values()].filter((unit) => unit.kind === 'cavalry' && unit.rig);
    return cavalry.map((unit) => {
      const root = unit.rig!.root;
      let rider: Obj | null = null;
      root.traverse((o) => {
        if (o.name === 'rig:human_base') rider = o;
      });
      if (!rider) return { rider: false, seatParent: '', thighForward: 0, pelvisLift: 0 };
      const r = rider as Obj;
      // three's Vector3, reached through an existing vector: the page does not expose the module.
      const V = (r as unknown as { position: Vec }).position.constructor as new () => Vec;
      const pelvis = r.getObjectByName('pelvis')!.getWorldPosition(new V());
      const thigh = r.getObjectByName('thigh_l')!.getWorldPosition(new V());
      const calf = r.getObjectByName('calf_l')!.getWorldPosition(new V());
      const facing = r.getWorldDirection(new V());
      const femur = calf.clone().sub(thigh).normalize();
      return {
        rider: true,
        seatParent: r.parent?.name ?? '',
        // The femur points forward along the rider's facing, not down to the ground.
        thighForward: femur.dot(facing),
        pelvisLift: pelvis.y - root.getWorldPosition(new V()).y,
      };
    });
  });
  expect(riders.length).toBeGreaterThan(0);
  for (const rider of riders) {
    expect(rider.rider).toBe(true);
    expect(rider.seatParent).toBe('Torso2');
    expect(rider.thighForward).toBeGreaterThan(0.6);
    // Seated on a ~1.6 m back, not standing on the ground beside it.
    expect(rider.pelvisLift).toBeGreaterThan(1.5);
  }
});

test('contemporary Republic vehicles load their rigs', async ({ page }) => {
  const warnings: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'warning' && msg.text().includes('[models]')) warnings.push(msg.text());
  });
  await page.goto('/?play=1&period=9&civ=republica&seed=777&fog=0&low=1&noloop=1');
  await page.waitForFunction(() => (window as unknown as { game?: unknown }).game !== undefined, null, {
    timeout: 30_000,
  });
  const state = await page.evaluate(() => {
    const g = (
      window as unknown as {
        game: {
          playerCenter: (owner: number) => { x: number; z: number };
          spawnScriptedUnit: (
            kind: string,
            owner: number,
            x: number,
            z: number,
          ) => { kind: string; rig: { variantId: string | null; root: { name: string } } | null };
        };
      }
    ).game;
    const c = g.playerCenter(0);
    return [
      g.spawnScriptedUnit('hussar', 0, c.x - 6, c.z + 8),
      g.spawnScriptedUnit('anti_air', 0, c.x, c.z + 8),
      g.spawnScriptedUnit('nuclear', 0, c.x + 6, c.z + 8),
    ].map((unit) => ({
      kind: unit.kind,
      variant: unit.rig?.variantId ?? null,
      root: unit.rig?.root.name ?? null,
    }));
  });
  expect(state).toEqual([
    { kind: 'hussar', variant: 'vehicle_motorcycle', root: 'rig:vehicle_rig' },
    { kind: 'anti_air', variant: 'vehicle_aa', root: 'rig:vehicle_rig' },
    { kind: 'nuclear', variant: 'vehicle_rockets', root: 'rig:vehicle_rig' },
  ]);
  expect(warnings).toEqual([]);
});
