import { test, expect, type Page } from '@playwright/test';

const SKIRMISH = '/?play=1&seed=777&fog=0&low=1&noloop=1';
const CARAL = '/?mission=m1_caral&seed=777&fog=0&low=1&noloop=1&intro=0';

async function boot(page: Page, url = SKIRMISH): Promise<void> {
  await page.goto(url);
  await page.waitForFunction(() => (window as unknown as { game?: unknown }).game !== undefined, null, {
    timeout: 30_000,
  });
}

/** Stop the loop, select one of the player's buildings and paint the command panel. */
async function selectBuilding(page: Page, kind = 'center'): Promise<void> {
  await page.evaluate((kind) => {
    const g = (window as any).game;
    g.loop.stop();
    const b = [...g.buildings.values()].find((x: any) => x.owner === 0 && x.kind === kind);
    g.selectedUnits = [];
    g.selectedBuilding = b.id;
    g.selectedHeritage = null;
    g.refreshSelectionVisuals();
    g.hud.update(0.2, 0);
  }, kind);
}

test('the idle-worker counter reacts to a click', { tag: '@smoke' }, async ({ page }) => {
  await boot(page);
  const before = await page.evaluate(() => {
    const g = (window as any).game;
    g.loop.stop();
    g.paused = false;
    g.hud.update(0.2, 0);
    return { idle: g.idleWorkerIds().length, selected: g.selectedUnits.length };
  });
  expect(before.idle).toBeGreaterThan(0);

  await page.locator('#ed-idle').click();
  const after = await page.evaluate(() => {
    const g = (window as any).game;
    const unit = g.units.get(g.selectedUnits[0]);
    return { selected: g.selectedUnits.length, kind: unit?.kind ?? null };
  });
  expect(after.selected).toBe(1);
  expect(after.kind).toBe('worker');
});

test('a click on a top-bar counter does not reach the map', { tag: '@smoke' }, async ({ page }) => {
  await boot(page);
  const selected = await page.evaluate(() => {
    const g = (window as any).game;
    g.loop.stop();
    const ids = [...g.units.values()]
      .filter((u: any) => u.owner === 0)
      .slice(0, 5)
      .map((u: any) => u.id);
    g.selectUnits(ids);
    g.hud.update(0.2, 0);
    return g.selectedUnits.length;
  });
  expect(selected).toBe(5);

  await page.locator('#ed-res-wood').click();
  expect(await page.evaluate(() => (window as any).game.selectedUnits.length)).toBe(5);
});

test('the speed buttons follow ?speed=', async ({ page }) => {
  await boot(page, `${SKIRMISH}&speed=2`);
  const active = await page.evaluate(() => {
    const g = (window as any).game;
    g.loop.stop();
    g.hud.update(0.2, 0);
    return [...document.querySelectorAll('#ed-speed .speed-btn')].find((b) => b.classList.contains('active'))
      ?.textContent;
  });
  expect(active).toBe('2×');
});

test('the stop tooltip shows the key that is really bound', async ({ page }) => {
  await boot(page);
  const out = await page.evaluate(() => {
    const g = (window as any).game;
    g.loop.stop();
    const w = [...g.units.values()].find((u: any) => u.owner === 0 && u.kind === 'worker');
    g.selectUnits([w.id]);
    g.hud.update(0.2, 0);
    const stop = [...document.querySelectorAll<HTMLButtonElement>('#ed-commands button')].find((b) =>
      (b.textContent ?? '').includes('Detener'),
    );
    return { title: stop?.title ?? '', hotkey: stop?.dataset.hotkey ?? '' };
  });
  expect(out.hotkey).toBeTruthy();
  expect(out.title).toBe(out.hotkey.toUpperCase());
});

test('the speed hotkeys step through the speeds', async ({ page }) => {
  await boot(page);
  await page.evaluate(() => {
    const g = (window as any).game;
    g.loop.stop();
    g.loop.speed = 1;
    g.hud.setSpeed(1);
  });
  await page.keyboard.press('>');
  expect(await page.evaluate(() => (window as any).game.loop.speed)).toBe(2);
  await page.keyboard.press('<');
  expect(await page.evaluate(() => (window as any).game.loop.speed)).toBe(1);
  await page.keyboard.press('<');
  expect(await page.evaluate(() => (window as any).game.loop.speed)).toBe(0.5);
});

test('the top bar names its resources and warns about population', async ({ page }) => {
  await boot(page);
  const out = await page.evaluate(() => {
    const g = (window as any).game;
    g.loop.stop();
    g.hud.update(0.2, 0);
    const wood = document.querySelector('#ed-res-wood') as HTMLElement;
    const p = g.players[0];
    p.populationUsed = p.populationCap - 1;
    g.hud.update(0.2, 0);
    const pop = document.querySelector('#ed-pop') as HTMLElement;
    return {
      woodTitle: wood.title,
      woodAria: wood.getAttribute('aria-label'),
      popNear: pop.classList.contains('near'),
      popTitle: pop.title,
    };
  });
  expect(out.woodTitle).toContain('Madera');
  expect(out.woodAria).toContain('Madera');
  expect(out.popNear).toBe(true);
  expect(out.popTitle).toContain('Población');
});

test('hover and alert labels are inserted as text, not markup', async ({ page }) => {
  await boot(page);
  const out = await page.evaluate(() => {
    const g = (window as any).game;
    g.loop.stop();
    g.hud.setHover({ icon: '', title: '<b id="xss-t">t</b>', detalle: '<i id="xss-d">d</i>' }, 10, 10);
    g.hud.pushAlert({ icon: '', text: '<img id="xss-a" src=x>', x: 0, z: 0 });
    const hover = document.querySelector('#ed-hover') as HTMLElement;
    const alert = document.querySelector('.ed-alert') as HTMLElement;
    return {
      hoverMarkup: !!hover.querySelector('b, i'),
      hoverText: hover.textContent ?? '',
      alertMarkup: !!alert.querySelector('img'),
      alertText: alert.textContent ?? '',
      alertRole: alert.getAttribute('role'),
    };
  });
  expect(out.hoverMarkup).toBe(false);
  expect(out.hoverText).toContain('<b id="xss-t">t</b>');
  expect(out.alertMarkup).toBe(false);
  expect(out.alertText).toContain('<img');
  expect(out.alertRole).toBe('button');
});

test('the selection panel follows health and stance', { tag: '@smoke' }, async ({ page }) => {
  await boot(page);
  const text = await page.evaluate(() => {
    const g = (window as any).game;
    g.loop.stop();
    const w = [...g.units.values()].find((u: any) => u.owner === 0 && u.kind === 'worker');
    g.selectUnits([w.id]);
    w.hp = 13;
    w.combatStance = 'pasivo';
    g.hud.update(0.2, 0);
    return document.querySelector('#ed-bottom')?.textContent ?? '';
  });
  expect(text).toContain('HP 13/');
  expect(text).toContain('Pasivo');
});

test('a group panel shows the group health, not the first unit', async ({ page }) => {
  await boot(page);
  const out = await page.evaluate(() => {
    const g = (window as any).game;
    g.loop.stop();
    const [a, b] = [...g.units.values()].filter((u: any) => u.owner === 0 && u.kind === 'worker');
    a.hp = 10;
    b.hp = 20;
    a.combatStance = 'agresivo';
    b.combatStance = 'agresivo';
    g.selectUnits([a.id, b.id]);
    g.hud.update(0.2, 0);
    return {
      text: document.querySelector('#ed-bottom')?.textContent ?? '',
      expected: `HP 30/${Math.ceil(a.maxHp + b.maxHp)}`,
    };
  });
  expect(out.text).toContain(out.expected);
});

test('a selected building panel follows its health', async ({ page }) => {
  await boot(page);
  await selectBuilding(page);
  const out = await page.evaluate(() => {
    const g = (window as any).game;
    const b = g.getSelectedBuilding();
    b.hp -= 7;
    g.hud.update(0.2, 0);
    return { text: document.querySelector('#ed-bottom')?.textContent ?? '', hp: Math.ceil(b.hp) };
  });
  expect(out.text).toContain(`HP ${out.hp}/`);
});

test('the worker train card is not styled as military', async ({ page }) => {
  await boot(page);
  await selectBuilding(page);
  const out = await page.evaluate(() => {
    const g = (window as any).game;
    const name = g.unitName('worker', 0);
    const cards = [...document.querySelectorAll<HTMLElement>('.ed-grid .ed-card')];
    const card = cards.find((c) => c.querySelector('.nm')?.textContent === name);
    return { name, className: card?.className ?? '' };
  });
  expect(out.className, JSON.stringify(out)).toContain('ed-card');
  expect(out.className).not.toContain('cat-mil');
});

test('the rally button arms a map click', async ({ page }) => {
  await boot(page);
  await selectBuilding(page);

  const rallyButton = page.getByRole('button', { name: /Punto de reunión/ });
  await rallyButton.click();
  expect(await page.evaluate(() => (window as any).game.input.rallyTargeting !== null)).toBe(true);

  // Right click cancels even over the HUD, where the canvas never sees the event.
  await page.locator('#ed-res-wood').click({ button: 'right' });
  const cancelled = await page.evaluate(() => {
    const g = (window as any).game;
    return { armed: g.input.rallyTargeting, rally: g.buildings.get(g.selectedBuilding).hasRallyPoint };
  });
  expect(cancelled.armed).toBe(null);
  expect(cancelled.rally).toBe(false);

  await rallyButton.click();
  await page.mouse.click(640, 360);
  const out = await page.evaluate(() => {
    const g = (window as any).game;
    const b = g.buildings.get(g.selectedBuilding);
    return { armed: g.input.rallyTargeting, rally: b.hasRallyPoint };
  });
  expect(out.armed).toBe(null);
  expect(out.rally).toBe(true);
});

test('the pause menu asks before leaving the match', async ({ page }) => {
  await boot(page);
  await page.evaluate(() => {
    const g = (window as any).game;
    g.loop.stop();
    if (!g.getPaused()) g.togglePause();
  });
  const button = page.locator('#ed-paused .ed-pause-mainmenu');
  await button.click();
  await expect(button).toHaveText(/¿Seguro/);
  expect(page.url()).toContain('play=1');
});

test('Esc opens and closes the pause menu', async ({ page }) => {
  await boot(page);
  const selected = await page.evaluate(() => {
    const g = (window as any).game;
    g.loop.stop();
    const u = [...g.units.values()].find((x: any) => x.owner === 0);
    g.selectUnits([u.id]);
    return g.selectedUnits.length;
  });
  // A selection must not swallow Esc: it opens the menu (a placement/rally would still cancel first).
  expect(selected).toBe(1);
  await page.keyboard.press('Escape');
  await expect(page.locator('#ed-paused')).toBeVisible();
  await expect(page.locator('#ed-pause-btn')).toHaveText('▶');
  await page.keyboard.press('Escape');
  await expect(page.locator('#ed-paused')).toHaveCount(0);
  await expect(page.locator('#ed-pause-btn')).toHaveText('⏸');
});

test('toasts drop below an objective banner', async ({ page }) => {
  await boot(page);
  const out = await page.evaluate(() => {
    const g = (window as any).game;
    g.loop.stop();
    g.hud.announceObjective('new', 'Acto I · Prueba de banner');
    g.hud.showToast('Población máxima alcanzada', 'warning');
    const toasts = document.querySelector('#ed-toasts') as HTMLElement;
    return { below: toasts.classList.contains('below-banner'), text: toasts.textContent ?? '' };
  });
  expect(out.below).toBe(true);
  expect(out.text).toContain('Población máxima alcanzada');
});

test('a worker in a skirmish shows no military orders', async ({ page }) => {
  await boot(page);
  const commands = await page.evaluate(() => {
    const g = (window as any).game;
    g.loop.stop();
    const w = [...g.units.values()].find((u: any) => u.owner === 0 && u.kind === 'worker');
    g.selectUnits([w.id]);
    g.hud.update(0.2, 0);
    return document.querySelector('#ed-commands')?.textContent ?? '';
  });
  expect(commands).toContain('Detener');
  expect(commands).not.toContain('Formación');
  expect(commands).not.toContain('Patrullar');
});

test('the top bar fits at 1024 px', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await boot(page);
  const out = await page.evaluate(() => {
    const g = (window as any).game;
    g.loop.stop();
    g.hud.update(0.2, 0);
    const era = document.querySelector('#ed-era') as HTMLElement;
    const menu = document.querySelector('.ed-topbar .ed-topbtn:last-child') as HTMLElement;
    return {
      eraClipped: era.scrollWidth > era.clientWidth,
      eraWidth: era.getBoundingClientRect().width,
      eraScroll: era.scrollWidth,
      eraText: era.textContent,
      menuHeight: menu.getBoundingClientRect().height,
    };
  });
  expect(out.eraClipped, JSON.stringify(out)).toBe(false);
  expect(out.menuHeight).toBeLessThan(34);
});

test('Caral dims silver instead of flagging it red', async ({ page }) => {
  await boot(page, CARAL);
  const classes = await page.evaluate(() => {
    const g = (window as any).game;
    g.loop.stop();
    g.hud.update(0.2, 0);
    const el = document.querySelector('#ed-res-silver') as HTMLElement;
    return { unavailable: el.classList.contains('res-unavailable'), low: el.classList.contains('res-low') };
  });
  expect(classes.unavailable).toBe(true);
  expect(classes.low).toBe(false);
});
