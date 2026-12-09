import { test, expect } from '@playwright/test';

/**
 * Entities may share immutable geometry/base materials, but any mutable
 * presentation state (outfit tint, carry colour, construction fade, placement
 * ghost) must stay per instance. These checks mutate one entity and assert the
 * change never leaks into another entity of the same kind.
 */
test('model materials are per instance and do not leak between entities', { tag: '@smoke' }, async ({ page }) => {
  await page.goto('/?play=1&civ=realistas&period=6&seed=777&fog=0&low=1');
  await page.waitForFunction(() => (window as unknown as { game?: unknown }).game !== undefined, null, {
    timeout: 30_000,
  });
  await page.waitForTimeout(1500);

  const res = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    const mats = (group: any): any[] => {
      const out: any[] = [];
      group.traverse((o: any) => {
        if (o.isMesh && o.visible) out.push(o.material);
      });
      return out;
    };

    const base = g.playerCenter(0);
    const c = g.findLandNear(base.x + 20, base.z + 20, 18);
    for (let i = 0; i < 6; i++) g.spawnScriptedUnit('worker', 0, c.x + i, c.z + i);
    const workers = [...g.units.values()].filter((u: any) => u.kind === 'worker' && u.owner === 0);

    const rigged = workers.filter((w: any) => w.rig);
    const pair = rigged.find((w: any, i: number) =>
      rigged.some((other: any, j: number) => j > i && other.gender === w.gender),
    );
    const tunicName = pair?.gender === 'female' ? 'attire_tunic_f' : 'attire_tunic_m';
    const tunicMat = pair?.rig.root.getObjectByName(tunicName)?.material ?? null;
    const partner = pair ? rigged.find((w: any) => w !== pair && w.gender === pair.gender) : null;
    const partnerMat = partner?.rig.root.getObjectByName(tunicName)?.material ?? null;
    const shared = !!tunicMat && tunicMat === partnerMat;
    let tunicLeak = false;
    if (tunicMat && partnerMat) {
      const original = tunicMat.color.getHex();
      tunicMat.color.setHex(0xff00ff);
      tunicLeak = partnerMat.color.getHex() === 0xff00ff;
      tunicMat.color.setHex(original);
    }

    // the carried load is baked in vertex colours per load (workerLoads.ts) on a per-worker material
    const carryMat = (w: any) => {
      const carry = w.rig?.root.getObjectByName('attire_post_carry');
      const mesh = carry?.children.find((child: any) => child.isMesh);
      return mesh?.material ?? null;
    };
    const carryA = carryMat(workers[0]);
    const carryB = carryMat(workers[1]);
    const carryVertexColors = carryA?.vertexColors ?? null;
    const sharedCarry = !!carryA && carryA === carryB;
    let carryLeak = false;
    if (carryA && carryB) {
      const original = carryA.color.getHex();
      carryA.color.setHex(0xff00ff);
      carryLeak = carryB.color.getHex() === 0xff00ff;
      carryA.color.setHex(original);
    }

    const center = [...g.buildings.values()].find((b: any) => b.kind === 'center' && b.owner === 0);
    const centerTransparentBefore = mats(center.view.group).filter((m) => m.transparent === true).length;

    // place a house: it begins construction (faded) and must not fade the center
    g.selectedUnits = [workers[0].id];
    g.startPlacement('house');
    const spot = g.findFreeSpot(center.pos.x, center.pos.z, 2);
    g.commitPlacement(spot.x, spot.z);
    const house = [...g.buildings.values()].find((b: any) => b.kind === 'house' && !b.constructionComplete);
    const centerTransparentAfter = mats(center.view.group).filter((m) => m.transparent === true).length;
    const houseFaded = mats(house.view.group).some((m) => m.transparent === true && m.opacity < 1);

    // the placement ghost tint must not leak onto the real house of the same kind
    const houseColorBefore = mats(house.view.group)[0].color.getHex();
    g.startPlacement('house');
    g.updatePlacementGhost(center.pos.x + 5, center.pos.z + 5);
    let ghostColor = 0;
    g.placingBuilding.ghost.traverse((o: any) => {
      if (o.isMesh) ghostColor = o.material.color.getHex();
    });
    const houseColorAfter = mats(house.view.group)[0].color.getHex();

    return {
      riggedCount: rigged.length,
      hasSameGenderPair: !!pair,
      tunicFound: !!pair && !!tunicMat && !!partnerMat,
      tunicLeak,
      shared,
      carryFound: !!carryA && !!carryB,
      carryLeak,
      sharedCarry,
      carryVertexColors,
      centerTransparentBefore,
      centerTransparentAfter,
      houseFaded,
      houseColorBefore,
      houseColorAfter,
      ghostColor,
    };
  });

  expect(res.riggedCount).toBeGreaterThanOrEqual(2);
  expect(res.hasSameGenderPair).toBe(true);
  expect(res.tunicFound).toBe(true);
  expect(res.shared).toBe(false);
  expect(res.tunicLeak).toBe(false);
  expect(res.carryFound).toBe(true);
  expect(res.sharedCarry).toBe(false);
  expect(res.carryLeak).toBe(false);
  expect(res.carryVertexColors).toBe(true);
  expect(res.centerTransparentAfter).toBe(res.centerTransparentBefore);
  expect(res.houseFaded).toBe(true);
  expect(res.houseColorAfter).toBe(res.houseColorBefore);
  // the ghost got tinted (valid/invalid color), but that tint stayed on the ghost
  expect(res.ghostColor).not.toBe(res.houseColorBefore);
});
