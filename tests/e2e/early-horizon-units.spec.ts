import { expect, test, type Page } from '@playwright/test';

const URL = '/?mission=m2_chavin&intro=0&fog=0&low=1&noloop=1';

async function boot(page: Page): Promise<void> {
  await page.goto(URL);
  await page.waitForFunction(() => (window as unknown as { game?: unknown }).game !== undefined, null, {
    timeout: 30_000,
  });
}

test('the Chavín campaign rival shares its rig and Paracas infantry keeps its own outfit', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await boot(page);

  const out = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    const base = g.playerCenter(0);
    const units = [...g.units.values()].filter((u: any) => u.owner === 0 && !u.dead);
    const pick = (kind: string) => units.find((u: any) => u.kind === kind);
    const soldier = g.spawnScriptedUnit('soldier', 0, base.x + 10, base.z + 4);
    const ranged = g.spawnScriptedUnit('musketeer', 0, base.x + 8, base.z + 8);
    // The Chavín mission deliberately shares its civ with the inactive rival seat (#805), so the
    // rival dresses as Chavín. Borrow the seat's civ to dress a Paracas soldier and restore it after.
    const rival = g.spawnScriptedUnit('soldier', 1, base.x + 14, base.z + 4);
    const rivalCiv = g.players[1].civ;
    g.players[1].civ = 'paracas';
    const paracas = g.spawnScriptedUnit('soldier', 1, base.x + 18, base.z + 4);
    g.players[1].civ = rivalCiv;
    const visible = (unit: any, name: string): boolean => {
      const mesh = unit?.rig?.root.getObjectByName(name);
      return !!mesh && mesh.visible;
    };
    // The dress by rank (Chavín) and the shared Andean outfit (Paracas) each name their own mantle.
    const mantle = (unit: any) =>
      ['attire_mantle', 'attire_andean_manta']
        .map((name) => unit?.rig?.root.getObjectByName(name))
        .find((mesh: any) => mesh?.visible);
    const describe = (unit: any) => ({
      variant: unit?.rig?.variantId ?? null,
      tool: visible(unit, 'attire_tool'),
      carry: visible(unit, 'attire_carry'),
      manta: !!mantle(unit),
      // The manta is a fitted shell, not a cylinder with a `height` parameter: measure its bounds.
      mantaHeight: (() => {
        const geometry = mantle(unit)?.geometry;
        if (!geometry) return null;
        geometry.computeBoundingBox();
        return geometry.boundingBox.max.y - geometry.boundingBox.min.y;
      })(),
      helmet: visible(unit, 'attire_andean_helmet'),
      backflap: visible(unit, 'attire_andean_backflap'),
      ear: visible(unit, 'attire_andean_ear'),
      belt: visible(unit, 'attire_andean_belt'),
      shield: visible(unit, 'attire_andean_shield'),
      macana: visible(unit, 'attire_andean_macana'),
      sling: visible(unit, 'attire_andean_sling'),
      hasAttack: unit?.rig?.hasState('attack') ?? false,
      attackClip: unit?.rig?.currentClipName ?? null,
    });
    soldier?.rig?.play('attack', 0);
    ranged?.rig?.play('attack', 0);
    paracas?.rig?.play('attack', 0);
    return {
      soldier: describe(soldier),
      ranged: describe(ranged),
      rival: describe(rival),
      paracas: describe(paracas),
      worker: describe(pick('worker')),
      scout: describe(pick('scout')),
      allRigged: [...units, soldier, ranged, rival, paracas].every((u: any) => !!u.rig),
    };
  });

  expect(out.soldier.variant).toMatch(/^chavin_soldier_[fm]$/);
  expect(out.soldier.macana).toBe(true);
  expect(out.soldier.shield).toBe(false);
  expect(out.soldier.helmet).toBe(false);
  expect(out.soldier.backflap).toBe(false);
  expect(out.soldier.ear).toBe(false);
  expect(out.soldier.belt).toBe(false);
  expect(out.soldier.tool).toBe(false);
  expect(out.soldier.hasAttack).toBe(true);
  expect(out.soldier.attackClip).toBe('Sword_Regular_A');

  expect(out.ranged.variant).toMatch(/^chavin_ranged_[fm]$/);
  expect(out.ranged.sling).toBe(true);
  expect(out.ranged.hasAttack).toBe(true);
  expect(out.ranged.attackClip).toBe('OverhandThrow');

  // The shared-civ rival keeps the Chavín outfit: no Paracas-only long manta leaks across cultures.
  expect(out.rival.variant).toMatch(/^chavin_soldier_[fm]$/);
  expect(out.rival.manta).toBe(true);
  expect(out.rival.mantaHeight).toBe(out.soldier.mantaHeight);

  expect(out.paracas.variant).toMatch(/^paracas_soldier_[fm]$/);
  expect(out.paracas.macana).toBe(true);
  expect(out.paracas.shield).toBe(false);
  expect(out.paracas.helmet).toBe(false);
  expect(out.paracas.backflap).toBe(false);
  expect(out.paracas.manta).toBe(true);
  expect(out.paracas.mantaHeight).toBeGreaterThan(out.soldier.mantaHeight as number);

  expect(out.worker.variant).toMatch(/^chavin_worker_[fm]$/);
  expect(out.worker.tool).toBe(true);
  expect(out.worker.carry).toBe(false);
  // Working people wear undyed cotton with no mantle over it.
  expect(out.worker.manta).toBe(false);
  expect(out.worker.macana).toBe(false);

  expect(out.scout.variant).toMatch(/^chavin_scout_[fm]$/);
  expect(out.scout.tool).toBe(false);
  expect(out.scout.carry).toBe(false);
  expect(out.allRigged).toBe(true);
  expect(errors).toEqual([]);
});
