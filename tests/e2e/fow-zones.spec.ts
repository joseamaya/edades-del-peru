import { test, expect, Page } from '@playwright/test';

/**
 * Regression for #70/#74: the cultural layers (landscape, settlement overlays,
 * landmark) must dim with the SAME fog-of-war mask as the terrain, distinguishing
 * the three zones: unexplored (0), explored-but-not-visible (intermediate) and
 * currently visible (1). This complements `tests/fow-material.test.ts` (shader
 * injection + curve) and the wiring check in `landscape.spec.ts`.
 */

const FOG_URL = '/?play=1&civ=moche&period=2&seed=777&low=1&noloop=1';
const TAMBOTOCO_URL = '/?mission=m_tambotoco&seed=1200&fog=1&low=1&noloop=1&intro=0';
const CASES = [
  { layer: 'landscape', url: FOG_URL },
  { layer: 'settlement', url: FOG_URL },
  { layer: 'landmark', url: FOG_URL },
  // The ayllu site is a child of the landmark in Tambotoco; boot the mission so it exists.
  { layer: 'ayllu', url: TAMBOTOCO_URL },
] as const;

async function boot(page: Page, url: string): Promise<void> {
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => (window as unknown as { game?: unknown }).game !== undefined, null, {
    timeout: 30_000,
  });
}

async function bootMission(page: Page): Promise<void> {
  await page.goto(TAMBOTOCO_URL, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /COMENZAR MISIÓN/ }).click({ timeout: 30_000 });
  await page.waitForFunction(() => (window as unknown as { game?: any }).game?.aylluSite != null, null, {
    timeout: 30_000,
  });
}

test('the cultural layers share the terrain fog mask', { tag: '@smoke' }, async ({ page }) => {
  await boot(page, FOG_URL);
  const res = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    const mask = g.fowTexture.texture;
    const terrainMask = g.terrain.mesh.material.uniforms.fowMap.value;

    const groups: [string, any][] = [];
    if (g.landscape) groups.push(['landscape', g.landscape.group]);
    for (const s of g.settlements ?? []) groups.push(['settlement', s.group]);
    if (g.landmark) groups.push(['landmark', g.landmark]);

    const unique = (root: any): any[] => {
      const seen = new Set<any>();
      root.traverse((o: any) => {
        if (!o.isMesh) return;
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m) seen.add(m);
      });
      return [...seen];
    };

    const perGroup = groups.map(([name, root]) => {
      const mats = unique(root);
      const patched = mats.filter((m) => m.userData?.fow);
      const sameMask = patched.filter((m) => m.userData.fow.fowMap.value === mask).length;
      return { name, mats: mats.length, patched: patched.length, sameMask };
    });

    const enabledValues = () =>
      groups.flatMap(([, root]) => unique(root).map((m) => m.userData?.fow?.fowEnabled?.value));
    const on = enabledValues();
    g.setFogOfWar(false);
    const off = enabledValues();
    g.setFogOfWar(true);

    return {
      terrainMaskIsFow: terrainMask === mask,
      perGroup,
      count: on.length,
      enabledOn: on.length > 0 && on.every((v) => v === 1),
      enabledOff: off.length > 0 && off.every((v) => v === 0),
    };
  });

  expect(res.terrainMaskIsFow, 'terrain must sample the same Fow texture').toBe(true);
  expect(res.perGroup.length).toBeGreaterThanOrEqual(3);
  for (const grp of res.perGroup) {
    expect(grp.mats, `${grp.name} has meshes`).toBeGreaterThan(0);
    expect(grp.patched, `${grp.name} materials are fog-patched`).toBe(grp.mats);
    expect(grp.sameMask, `${grp.name} uses the Fow texture`).toBe(grp.mats);
  }
  expect(res.count, 'fog-patched materials found').toBeGreaterThan(0);
  expect(res.enabledOn, 'fog on -> fowEnabled=1 everywhere').toBe(true);
  expect(res.enabledOff, 'fog off -> fowEnabled=0 everywhere').toBe(true);
});

test('the cultural layers dim per fog zone (unexplored/explored/visible)', { tag: '@smoke' }, async ({ page }) => {
  for (const testCase of CASES) {
    const layer = testCase.layer;
    if (layer === 'ayllu') await bootMission(page);
    else await boot(page, testCase.url);
    const r = await page.evaluate((which: string) => {
      const g = (window as unknown as { game: any }).game;
      const THREE = (window as unknown as { THREE: any }).THREE;

      let root: any;
      if (which === 'landscape') root = g.landscape?.group;
      // The base no longer draws decal plots (only faint road wear), so the settlement layer that reads on
      // screen is its household dressing, under the same fog mask.
      else if (which === 'settlement') root = g.settlementDressing?.[0]?.group;
      else if (which === 'ayllu') {
        // The ayllu site is the landmark in Tambotoco; the Inticancha phase has a ground-level plaza
        // that the minimum-zoom camera can frame (the shrine stone is too tall for the sampler).
        g.setSitePhase('inticancha');
        root = g.landmark;
      } else root = g.landmark;
      if (!root) return { ok: false, reason: 'missing group' };

      // pick a mesh guaranteed to carry the feature (prefer the wide ones)
      const prefer = which === 'landscape' ? 'field' : which === 'ayllu' ? 'ayllu:inticancha:stone' : null;
      let mesh: any = null;
      if (prefer) root.traverse((o: any) => (mesh ||= o.isMesh && o.name === prefer ? o : null));
      // An instanced kit mesh places its triangles by instance matrix, so prefer a plain mesh.
      if (!mesh)
        root.traverse(
          (o: any) => (mesh ||= o.isMesh && !o.isInstancedMesh && o.geometry?.attributes?.position ? o : null),
        );
      if (!mesh) root.traverse((o: any) => (mesh ||= o.isMesh && o.geometry?.attributes?.position ? o : null));
      if (!mesh) return { ok: false, reason: 'no mesh' };

      // aim at the centroid of the first triangle: a point inside the feature.
      // The landmark is a Group with its own transform, so map local -> world.
      const pos = mesh.geometry.getAttribute('position');
      const index = mesh.geometry.getIndex();
      const a = index ? index.getX(0) : 0;
      const b = index ? index.getX(1) : 1;
      const c = index ? index.getX(2) : 2;
      mesh.updateWorldMatrix(true, false);
      const centre = new THREE.Vector3(
        (pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3,
        (pos.getY(a) + pos.getY(b) + pos.getY(c)) / 3,
        (pos.getZ(a) + pos.getZ(b) + pos.getZ(c)) / 3,
      ).applyMatrix4(mesh.matrixWorld);
      const x = centre.x;
      const z = centre.z;

      // isolate the layer: keep only it and the lights, so the sampled pixel is
      // the feature (or the black background), never the terrain/water
      for (const child of g.scene.children) child.visible = child.isLight || child === root;
      root.visible = true;

      g.loop.stop();
      g.camera.moveTo(x, z, true);
      g.camera.setHeight(g.camera.minZoom);
      for (let i = 0; i < 8; i++) g.camera.update(0.5, 0);

      // sample the pixel the feature projects to (the camera looks at y=0, so an
      // elevated feature is off-centre; the centre pixel would be background)
      const ndc = centre.clone().project(g.camera.camera);
      if (Math.abs(ndc.x) > 1 || Math.abs(ndc.y) > 1) return { ok: false, reason: 'feature off-screen' };
      const size = 128;
      const px = Math.round((ndc.x * 0.5 + 0.5) * size);
      const py = Math.round((ndc.y * 0.5 + 0.5) * size);
      const rt = new THREE.WebGLRenderTarget(size, size);
      const buf = new Uint8Array(size * size * 4);
      const read = (): number => {
        g.renderer.setRenderTarget(rt);
        g.renderer.render(g.scene, g.camera.camera);
        g.renderer.readRenderTargetPixels(rt, 0, 0, size, size, buf);
        g.renderer.setRenderTarget(null);
        // brightest of a 3x3 patch around the projected point (robust to AA/edges)
        let best = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const ix = Math.min(size - 1, Math.max(0, px + dx));
            const iy = Math.min(size - 1, Math.max(0, py + dy));
            const o = (iy * size + ix) * 4;
            best = Math.max(best, (buf[o] + buf[o + 1] + buf[o + 2]) / 3);
          }
        }
        return best;
      };
      const cellByte = (): number => {
        const cells = g.fow.cells;
        const gx = Math.max(0, Math.min(cells - 1, Math.floor(x / g.fow.cell)));
        const gz = Math.max(0, Math.min(cells - 1, Math.floor(z / g.fow.cell)));
        return g.fowTexture.texture.image.data[(gz * cells + gx) * 4];
      };

      // noloop -> the grid starts all-unexplored
      const p0 = read();
      const grid0 = cellByte();
      g.fow.reveal(x, z, 12);
      g.fowTexture.upload();
      const p1 = read();
      const grid1 = cellByte();
      g.fow.decay();
      g.fowTexture.upload();
      const p2 = read();
      const grid2 = cellByte();
      rt.dispose();

      return { ok: true, p0, p1, p2, grid0, grid1, grid2 };
    }, layer);

    expect(r.ok, `${layer}: ${(r as { reason?: string }).reason ?? ''}`).toBe(true);
    const { p0, p1, p2, grid0, grid1, grid2 } = r as Record<string, number>;
    // the mask really holds the three states
    expect(grid0, `${layer}: unexplored grid`).toBe(0);
    expect(grid1, `${layer}: visible grid`).toBe(255);
    expect(grid2, `${layer}: explored grid`).toBe(150);
    // the rendered feature dims by zone: 0 < intermediate < 1
    expect(p1, `${layer}: visible pixel is lit (framing guard)`).toBeGreaterThan(3);
    expect(p0, `${layer}: unexplored is black`).toBeLessThan(Math.max(3, 0.1 * p1));
    expect(p2, `${layer}: explored is above unexplored`).toBeGreaterThan(p0);
    expect(p2, `${layer}: explored is below visible`).toBeLessThan(p1);
    expect(p2, `${layer}: explored is clearly intermediate`).toBeGreaterThan(0.2 * p1);
    expect(p2, `${layer}: explored is clearly intermediate`).toBeLessThan(0.9 * p1);
  }
});

test('a hidden army raises no dust, and one in sight does and shows on the minimap', async ({ page }) => {
  await page.goto('/?mission=m6_chimu_inca&seed=3000&fog=1&low=1&noloop=1&intro=0&goals=0', {
    waitUntil: 'networkidle',
  });
  await page.getByRole('button', { name: /COMENZAR MISIÓN/ }).click({ timeout: 30_000 });
  await page.waitForFunction(() => (window as unknown as { game?: any }).game?.mission != null, null, {
    timeout: 30_000,
  });
  const res = await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    // The garrison of Paramonga comes in on the first second.
    for (let i = 0; i < 40; i++) g.update(0.05, g.time + 0.05);
    const units = [...g.units.values()].filter((u: any) => !u.dead);
    const own = units.find((u: any) => u.owner === 0);
    const foe = units.find((u: any) => u.owner === 1 && u.stats.speed > 0);
    const puffs: { x: number; z: number }[] = [];
    const emit = g.particles.emit.bind(g.particles);
    g.particles.emit = (o: any) => {
      if (o.kind === 'dust') puffs.push(o);
      emit(o);
    };
    const walk = () => {
      puffs.length = 0;
      foe.issueOrder({ kind: 'move', target: { x: foe.pos.x + 6, z: foe.pos.z } });
      let near = 0;
      for (let i = 0; i < 40; i++) {
        g.update(0.05, g.time + 0.05);
        near = Math.max(near, puffs.filter((p) => Math.hypot(p.x - foe.pos.x, p.z - foe.pos.z) < 1.5).length);
      }
      return { near, seen: g.fow.isVisible(foe.pos.x, foe.pos.z), drawn: foe.view.group.visible };
    };
    const hidden = walk();
    foe.pos.set(own.pos.x + 5, own.pos.y, own.pos.z);
    return { hidden, sighted: walk() };
  });
  expect(res.hidden).toEqual({ near: 0, seen: false, drawn: false });
  expect(res.sighted.near).toBeGreaterThan(0);
  // Between two frames, which is when the minimap asks.
  expect(res.sighted).toMatchObject({ seen: true, drawn: true });
});
