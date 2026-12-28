import { expect, test } from '@playwright/test';

/** An Inca battle draws each soldier once; the shader that does it compiles and the hero keeps his own dress. */
test('soldiers draw as one piece and the commander keeps his', async ({ page }) => {
  const shaderErrors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' && /shader|WebGLProgram/i.test(m.text())) shaderErrors.push(m.text());
  });
  await page.goto('/?mission=m6b_guerra_civil&intro=0&seed=777&goals=0');
  await page.waitForFunction(() => (window as any).game?.mission);
  await page.getByRole('button', { name: /COMENZAR MISIÓN/i }).click();
  const census = () =>
    page.evaluate(() => {
      const g = (window as any).game;
      let joined = 0;
      let extra = 0;
      let heroes = 0;
      for (const u of g.units.values()) {
        if (!u.rig || u.dead) continue;
        const drawn: string[] = [];
        u.rig.root.children[0].traverseVisible((o: any) => {
          if (o.isMesh && o.layers.isEnabled(0) && !o.userData.silhouette) drawn.push(o.name);
        });
        const one = drawn.includes('rig:one-piece');
        if (/^inca_(cusco_)?(soldier|ranged)_/.test(u.rig.variantId ?? '') && !u.tag) {
          if (one) joined++;
          // The face stays apart up close, for the far level of detail to hide.
          extra += drawn.filter((n) => n !== 'rig:one-piece' && !/^(Eyes|Eyebrows)_/.test(n)).length;
        } else if (/_hero$/.test(u.rig.variantId ?? '') && one) heroes++;
      }
      return { joined, extra, heroes };
    });
  await expect.poll(async () => (await census()).joined, { timeout: 30_000 }).toBeGreaterThan(5);
  const { extra, heroes } = await census();
  expect(extra).toBe(0);
  expect(heroes).toBe(0);
  expect(shaderErrors).toEqual([]);
});
