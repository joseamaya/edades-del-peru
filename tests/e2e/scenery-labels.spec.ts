import { expect, test } from '@playwright/test';

/** The place's own buildings say what they are under the mouse, and only on ground already explored. */
for (const [mission, asset, title] of [
  ['m1_caral', 'house_aspero', 'Casa de Áspero'],
  ['m2_chavin', 'house', 'Casa del valle'],
  ['m3_moche_recuay', 'workshop', 'Taller de la ciudad'],
  ['m4_wari', 'room_row', 'Cuartos de Conchopata'],
] as const) {
  test(`${mission}: the tooltip names a building of the place`, async ({ page }) => {
    await page.goto(`/?mission=${mission}&intro=0&noloop=1&fog=0&goals=0`);
    await page.waitForFunction(() => (window as any).game?.sceneryCity?.standing.length > 0);
    await page.getByRole('button', { name: /COMENZAR MISIÓN/i }).click();
    const spot = await page.evaluate(
      ({ asset, title }) => {
        const g = (window as any).game;
        g.loop.stop();
        g.fow.enabled = false;
        for (const p of g.sceneryCity.standing.filter((s: any) => s.asset === asset)) {
          g.camera.fly = null;
          g.camera.moveTo(p.x, p.z, true);
          g.camera.setHeight(30);
          for (let i = 0; i < 60; i++) g.camera.update(1 / 20, i);
          g.camera.camera.updateMatrixWorld(true);
          const s = g.input.projectToScreen(p.x, g.terrain.getHeight(p.x, p.z) + 0.8, p.z);
          if (g.input.computeHover(g.input.pickScene(s.x, s.y))?.title !== title) continue;
          g.fow.enabled = true;
          const explored = g.fow.isExplored;
          g.fow.isExplored = () => false;
          const hidden = g.input.computeHover(g.input.pickScene(s.x, s.y));
          g.fow.isExplored = explored;
          g.fow.enabled = false;
          g.runtime.render();
          return { ...s, hidden };
        }
        return null;
      },
      { asset, title },
    );
    expect(spot).not.toBeNull();
    expect(spot!.hidden).toBeNull();
    await page.mouse.move(spot!.x + 1, spot!.y);
    await page.mouse.move(spot!.x, spot!.y);
    const tip = page.locator('.h-title', { hasText: title });
    await expect(tip).toBeVisible();
    await expect(page.locator('.h-sub')).toContainText('no se controla');
    await page.mouse.click(spot!.x, spot!.y);
    expect(await page.evaluate(() => (window as any).game.selectedBuilding)).toBeNull();
  });
}
