import { test, expect } from '@playwright/test';
import { PROP_IDS } from '../../src/model/defs/props';
import { SPECIES_IDS, wildlifeModelChoice } from '../../src/model/defs/wildlife';

/** A species that still uses the procedural template, so the fallback-animation check always has a subject. */
const PROCEDURAL_SPECIES = SPECIES_IDS.find((id) => wildlifeModelChoice(id) === null)!;

test('ambient props and fauna are placed at boot', async ({ page }) => {
  await page.goto('/?civ=inca&period=5&seed=777&fog=0&low=1');
  await page.waitForFunction(() => (window as unknown as { game?: unknown }).game !== undefined, null, {
    timeout: 30_000,
  });
  const out = await page.evaluate((proceduralSpecies) => {
    const g = (window as unknown as { game: any }).game;
    const meshes = [...g.props.meshes.values()] as { count: number }[];
    const fauna = g.wildlife.animals as {
      group: { name: string; children: unknown[] };
      rig: unknown | null;
      homeX: number;
      homeZ: number;
      legs: { rotation: { x: number; z: number } }[];
      wings: { pivot: { rotation: { x: number; z: number } } }[];
    }[];
    const rigged = fauna.filter((a) => a.rig);
    // The fallback path is what this test samples, so make sure a procedural animal exists even on a seed whose
    // planner picks only rigged species (llama/vicuña/condor/pelican).
    if (!fauna.some((a) => !a.rig)) {
      g.wildlife.spawn(
        [{ id: proceduralSpecies, x: (fauna[0]?.homeX ?? 64) + 6, z: (fauna[0]?.homeZ ?? 64) + 6, scale: 1 }],
        (x: number, z: number) => g.terrain.getHeight(x, z),
      );
    }
    const procedural = fauna.filter((a) => !a.rig);
    const sample = procedural.find((a) => a.legs.length) ?? procedural.find((a) => a.wings.length);
    let limbMoved = false;
    if (sample) {
      const limb = sample.legs[0] ?? sample.wings[0].pivot;
      // Grazing pauses the gait, so sample a window that covers a full grazing cycle.
      let previous = limb.rotation.x + limb.rotation.z;
      for (let i = 0; i < 120; i++) {
        g.wildlife.update(0.1);
        const now = limb.rotation.x + limb.rotation.z;
        if (Math.abs(now - previous) > 1e-4) limbMoved = true;
        previous = now;
      }
    }
    return {
      propKinds: meshes.length,
      instances: meshes.reduce((n, m) => n + m.count, 0),
      fauna: fauna.length,
      rigged: rigged.length,
      articulated: procedural.every((a) => a.group.children.length > 1),
      speciesOk: procedural.every(
        (a) => (a.legs.length === 4 && a.wings.length === 0) || (a.wings.length === 2 && a.legs.length === 0),
      ),
      procedural: procedural.length,
      limbMoved,
    };
  }, PROCEDURAL_SPECIES);
  expect(out.propKinds).toBe(PROP_IDS.length);
  expect(out.instances).toBeGreaterThan(0);
  expect(out.fauna).toBeGreaterThan(0);
  expect(out.rigged).toBeGreaterThan(0); // llama pilot
  expect(out.procedural).toBeGreaterThan(0); // the fallback still has a subject to sample
  expect(out.articulated).toBe(true); // procedural body + animated limbs/wings
  expect(out.speciesOk).toBe(true); // procedural quadrupeds 4 legs, birds 2 wings
  expect(out.limbMoved).toBe(true); // the procedural gait/flap actually animates
});

test('buildings grow while under construction', async ({ page }) => {
  await page.goto('/?play=1&seed=777&fog=0&noloop=1');
  await page.waitForFunction(() => (window as unknown as { game?: unknown }).game !== undefined, null, {
    timeout: 30_000,
  });
  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const b = [...g.buildings.values()].find((x: any) => x.owner === 0 && x.kind === 'center');
    b.beginConstruction();
    b.addBuildProgress(1);
    b.update(1 / 60, 0);
    const growing = b.view.group.scale.y;
    b.addBuildProgress(9999);
    b.update(1 / 60, 0);
    return { growing, complete: b.view.group.scale.y };
  });
  expect(out.growing).toBeLessThan(0.5);
  expect(out.complete).toBe(1);
});
