import { expect, test } from '@playwright/test';

/** Figures out of view are neither posed nor drawn while the match runs, and nothing visible ever goes missing. */
test('figures out of view sleep, wake in view and leave their body on the field', async ({ page }) => {
  await page.goto('/?mission=m6b_guerra_civil&intro=0&seed=777&goals=0');
  await page.waitForFunction(() => (window as any).game?.mission);
  await page.getByRole('button', { name: /COMENZAR MISIÓN/i }).click();
  await page.waitForFunction(() => [...(window as any).game.units.values()].some((u: any) => u.owner === 0 && u.rig));
  const aim = (far: boolean) =>
    page.evaluate((away) => {
      const g = (window as any).game;
      const u = [...g.units.values()].find((v: any) => v.owner === 0 && v.rig && !v.dead);
      const size = g.settings.mapSize;
      g.camera.fly = null;
      g.camera.moveTo(away ? size - u.pos.x : u.pos.x, away ? size - u.pos.z : u.pos.z, true);
      g.camera.setHeight(30);
      return u.id as number;
    }, far);
  const drawn = (id: number) =>
    page.evaluate((unit) => (window as any).game.units.get(unit)?.rig.root.children[0].visible, id);

  const id = await aim(true);
  await expect.poll(() => drawn(id)).toBe(false);
  await aim(false);
  await expect.poll(() => drawn(id)).toBe(true);

  // Killed out of view, the body is there when the camera comes.
  await aim(true);
  await expect.poll(() => drawn(id)).toBe(false);
  const body = await page.evaluate((unit) => {
    const g = (window as any).game;
    const u = g.units.get(unit);
    const model = u.rig.root.children[0];
    u.takeDamage(1e6, null);
    return { dead: u.dead, visible: model.visible };
  }, id);
  expect(body).toEqual({ dead: true, visible: true });
});
