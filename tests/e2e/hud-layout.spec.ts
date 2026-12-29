import { test, expect, type Page } from '@playwright/test';
import { MISSIONS } from '../../src/campaign/defs/campaign';
import { CAMERA_CONFIG } from '../../src/core/cameraMath';

/**
 * Geometric check of the in-match HUD: the persistent panels must never cover each other at the
 * reference resolutions, including late in a mission (many finished objectives, archive expanded,
 * shortcuts open). It compares bounding boxes (not pixels) so it stays deterministic under
 * software WebGL.
 */
const PANELS = [
  'ed-dialogue',
  'ed-bottom',
  'ed-minimap-wrap',
  'ed-obj-tracker',
  'ed-tutorial',
  'ed-help',
  'ed-help-open',
] as const;

const MISSION_IDS = MISSIONS.map((m) => m.id);

/**
 * Every mission runs at the smallest reference size; the larger review sizes boot only Caral, the
 * model mission and the one the issue measured (m1_caral). Software WebGL makes a 1920×1080 boot
 * expensive, and ten of them starved the CI shard.
 */
const RESOLUTIONS = [
  { width: 1280, height: 720, missions: MISSION_IDS },
  { width: 1600, height: 900, missions: ['m1_caral'] },
  { width: 1920, height: 1080, missions: ['m1_caral'] },
] as const;

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

type State = Record<string, Box | null>;

interface Snapshots {
  initial: State;
  dialogue: State;
  chips: State;
  build: State;
  building: State;
  threePanels: State;
  postTutorial: State;
  advanced: State;
  archive: State;
  helpOpen: State;
  activeTitle: string;
}

/** Boot a campaign mission, start it from the briefing and dismiss its chapter card. */
async function bootMission(page: Page, missionId: string): Promise<void> {
  await page.goto(`/?mission=${missionId}&seed=777&fog=0&low=1&intro=0`);
  await page.waitForFunction(() => (window as unknown as { game?: unknown }).game !== undefined, null, {
    timeout: 30_000,
  });
  await page.getByRole('button', { name: /COMENZAR MISIÓN/ }).click({ timeout: 30_000 });
  const ready = await page.waitForFunction(
    () => {
      const card = document.querySelector<HTMLElement>('.ed-mission-card');
      if (card) {
        card.click();
        return false;
      }
      const objectives = document.getElementById('ed-obj-tracker');
      return !!objectives && getComputedStyle(objectives).display !== 'none' && !!objectives.textContent?.trim();
    },
    null,
    { timeout: 30_000, polling: 100 },
  );
  expect(await ready.jsonValue()).toBe(true);
  // measure the mission's own first tutorial step, not a fixture (CI software WebGL is slow)
  await page.waitForSelector('#ed-tutorial.show', { timeout: 60_000 });
}

/**
 * Stop the simulation and snapshot the HUD: the real start state, with dialogue, with a worker's
 * build panel, with a building panel, after the tutorial closes, with a late-mission objective list
 * (archive folded and expanded) and with the shortcuts panel open.
 */
async function snapshots(page: Page): Promise<Snapshots> {
  return page.evaluate(async (panels) => {
    const g = (window as unknown as { game: any }).game;
    const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 60));
    g.loop.stop();

    const shownByClass = new Set(['ed-dialogue', 'ed-tutorial']);
    const read = () => {
      const out: Record<string, { x: number; y: number; w: number; h: number } | null> = {};
      for (const id of panels) {
        const el = document.getElementById(id);
        if (!el) {
          out[id] = null;
          continue;
        }
        const style = getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        const hidden =
          style.display === 'none' ||
          style.visibility === 'hidden' ||
          rect.width <= 0 ||
          rect.height <= 0 ||
          (shownByClass.has(id) && !el.classList.contains('show'));
        out[id] = hidden ? null : { x: rect.left, y: rect.top, w: rect.width, h: rect.height };
      }
      return out;
    };
    const render = async () => {
      g.hud.update(0.2, 0);
      await settle();
      g.hud.update(0.2, 0);
      await settle();
    };

    await render();
    const initial = read();

    // The opening lines are read first: skip them so the measured one is on screen.
    const box = document.getElementById('ed-dialogue') as HTMLElement;
    while (box.classList.contains('show')) box.click();
    g.mission.triggerDialogue(
      'Voz del valle: —La obra no puede parar; defiende la chacra mientras llega la comida del depósito comunal.',
      600,
    );
    await render();
    const dialogue = read();

    // A selected party of named characters grows the description column with portrait chips.
    const tagged = [...g.units.values()].filter((u: any) => u.owner === 0 && u.tag).map((u: any) => u.id);
    if (tagged.length) {
      g.selectUnits(tagged);
      await render();
    }
    const chips = read();

    const canBuild = (g.mission.def.allowedBuildings?.length ?? 1) > 0;
    let build: State;
    let buildingSnap: State;
    if (!canBuild) {
      // A one-day battle has no economy and no build menu: measure the same command panel with a
      // selected unit instead of injecting a worker the mission would never have.
      const first = [...g.units.values()].find((u: any) => u.owner === 0 && !u.dead) as { id: number } | undefined;
      if (first) g.selectUnits([first.id]);
      await render();
      build = read();
      buildingSnap = build;
    } else {
      const worker = [...g.units.values()].find((u: any) => u.owner === 0 && u.kind === 'worker' && !u.dead) as
        { id: number } | undefined;
      if (!worker) throw new Error('the mission has no player worker to open the build panel');
      g.selectUnits([worker.id]);
      await render();
      build = read();

      let building = [...g.buildings.values()].find((b: any) => b.owner === 0 && !b.dead) as { id: number } | undefined;
      // A party that starts with nothing built (Tambotoco): raise a building to measure the panel.
      const noBase = (g.mission.def.start.playerBase ?? g.mission.def.start.base) === false;
      if (!building && noBase) {
        const c = g.playerCenter(0);
        building = g.spawnScriptedBuilding('mill', 0, c.x + 6, c.z + 6);
      }
      if (!building) throw new Error('the mission has no player building to open its panel');
      g.selectBuilding(building.id);
      await render();
      buildingSnap = read();
    }

    // Issue 402: with the tutorial open, opening the shortcuts must keep three panels in the column.
    (document.getElementById('ed-help-open') as HTMLElement | null)?.click();
    await render();
    const threePanels = read();
    document.querySelector<HTMLElement>('#ed-help .ed-help-close')?.click();
    await render();

    // The shortcuts start folded in a campaign; closing the tutorial must not reveal them.
    g.hud.hideTutorial();
    await render();
    const postTutorial = read();

    // Late mission as the issue describes it: acts I-III finished and the Act IV goals still active.
    const defs = g.mission.def.objectives as { id: string; title: string }[];
    const lastAct = defs.filter((o) => /^Acto IV ·/.test(o.title));
    const remaining = lastAct.length ? lastAct : defs.slice(-2);
    for (const o of defs) g.mission.objState.set(o.id, remaining.includes(o) ? 'activo' : 'completed');
    const active = remaining[0];
    await render();
    const advanced = read();

    // The finished goals are folded into one archive line that expands on click.
    document.querySelector<HTMLElement>('#ed-objectives details.obj-archive > summary')?.click();
    await render();
    const archive = read();

    // Opening the shortcuts with the real button must still leave every panel in its own place.
    (document.getElementById('ed-help-open') as HTMLElement | null)?.click();
    await render();
    const helpOpen = read();

    return {
      initial,
      dialogue,
      chips,
      build,
      building: buildingSnap,
      threePanels,
      postTutorial,
      advanced,
      archive,
      helpOpen,
      // The act heads the panel, so the line shows the goal without its «Acto IV ·» prefix.
      activeTitle: active.title.replace(/^Acto [IVXL]+ · /, ''),
    };
  }, PANELS);
}

function overlaps(a: Box, b: Box): boolean {
  const width = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const height = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return width > 0.5 && height > 0.5;
}

function violations(state: State): string[] {
  const found: string[] = [];
  const visible = Object.entries(state).filter((entry): entry is [string, Box] => entry[1] !== null);
  for (let i = 0; i < visible.length; i++) {
    for (let j = i + 1; j < visible.length; j++) {
      const [idA, a] = visible[i];
      const [idB, b] = visible[j];
      if (overlaps(a, b)) {
        found.push(`#${idA} ${JSON.stringify(a)} overlaps #${idB} ${JSON.stringify(b)}`);
      }
    }
  }
  return found;
}

/** Side/bottom panels must leave the camera's edge-scroll band clickable. */
function bandViolations(state: State, width: number, height: number): string[] {
  const gap = CAMERA_CONFIG.edgeBand.sides;
  const found: string[] = [];
  for (const id of [
    'ed-bottom',
    'ed-minimap-wrap',
    'ed-obj-tracker',
    'ed-tutorial',
    'ed-help',
    'ed-help-open',
    'ed-dialogue',
  ]) {
    const box = state[id];
    if (!box) continue;
    if (box.x < gap - 1) found.push(`${id} starts at x=${box.x}`);
    if (box.x + box.w > width - gap + 1) found.push(`${id} ends at x=${box.x + box.w}`);
    if (box.y + box.h > height - gap + 1) found.push(`${id} ends at y=${box.y + box.h}`);
  }
  return found;
}

/** The objective tracker must end above the command bar. */
function objectivesFit(state: State): string[] {
  const found: string[] = [];
  const panel = state['ed-obj-tracker'];
  const bar = state['ed-bottom'];
  if (panel && bar && panel.y + panel.h > bar.y + 0.5) {
    found.push(`objectives end at ${panel.y + panel.h} over the command bar at ${bar.y}`);
  }
  return found;
}

for (const { width, height, missions } of RESOLUTIONS) {
  test.describe(`${width}x${height}`, () => {
    test.use({ viewport: { width, height } });

    for (const missionId of missions) {
      // The PR smoke gate checks Caral at every resolution; the full main run covers every mission.
      const tag = missionId === 'm1_caral' ? ['@smoke'] : [];
      test(`the HUD panels do not overlap in ${missionId}`, { tag }, async ({ page }) => {
        test.setTimeout(120_000);
        const errors: string[] = [];
        page.on('pageerror', (e) => errors.push(e.message));

        await bootMission(page, missionId);
        const snap = await snapshots(page);

        // The check is only meaningful if the panels under test are actually laid out.
        expect(snap.initial['ed-obj-tracker'], 'objective tracker is not visible').not.toBeNull();
        expect(snap.initial['ed-tutorial'], 'tutorial panel is not visible').not.toBeNull();
        expect(snap.initial['ed-minimap-wrap'], 'minimap is not visible').not.toBeNull();
        expect(snap.dialogue['ed-dialogue'], 'dialogue box is not visible').not.toBeNull();
        expect(snap.build['ed-bottom'], 'command panel is not visible with a worker selected').not.toBeNull();
        expect(snap.building['ed-bottom'], 'command panel is not visible with a building selected').not.toBeNull();
        expect(snap.postTutorial['ed-help'], 'the shortcuts start folded in a campaign (issue 402)').toBeNull();
        expect(snap.postTutorial['ed-help-open'], 'the "?" button gives access to the shortcuts').not.toBeNull();
        expect(snap.helpOpen['ed-help'], 'the shortcuts open on demand').not.toBeNull();
        expect(snap.archive['ed-obj-tracker'], 'the late-mission objectives are visible').not.toBeNull();
        // Issue 402: objectives, tutorial and shortcuts coexist without overlapping.
        expect(snap.threePanels['ed-obj-tracker']).not.toBeNull();
        expect(snap.threePanels['ed-tutorial']).not.toBeNull();
        expect(snap.threePanels['ed-help']).not.toBeNull();

        expect(violations(snap.initial), 'start state').toEqual([]);
        expect(violations(snap.dialogue), 'dialogue dock against the other panels').toEqual([]);
        expect(violations(snap.chips), 'selected cast with portrait chips').toEqual([]);
        // `read()` returns null for a panel the current overlay makes unmeasurable; the overlap pass
        // tolerates that, so only assert the dock shape when both boxes exist.
        const dock = snap.dialogue['ed-dialogue'];
        const minimap = snap.dialogue['ed-minimap-wrap'];
        const command = snap.dialogue['ed-bottom'];
        if (dock) {
          expect(Math.abs(dock.x + dock.w / 2 - width / 2), 'dialogue in the middle').toBeLessThan(2);
        }
        if (dock && minimap) {
          expect(dock.x, 'dialogue clear of the minimap').toBeGreaterThanOrEqual(minimap.x + minimap.w);
        }
        if (dock && command) {
          expect(dock.y + dock.h, 'dialogue above the command bar').toBeLessThanOrEqual(command.y + 1);
        }
        expect(violations(snap.build), 'worker build panel').toEqual([]);
        expect(violations(snap.building), 'building panel').toEqual([]);
        expect(violations(snap.threePanels), 'objectives, tutorial and shortcuts together').toEqual([]);
        expect(violations(snap.postTutorial), 'shortcuts folded').toEqual([]);
        expect(violations(snap.advanced), 'late mission, archive folded').toEqual([]);
        expect(violations(snap.archive), 'late mission, archive expanded').toEqual([]);
        expect(violations(snap.helpOpen), 'shortcuts open over a long objective list').toEqual([]);
        expect(objectivesFit(snap.archive), 'expanded objectives reach the command bar').toEqual([]);
        expect(objectivesFit(snap.helpOpen), 'objectives reach the command bar with the shortcuts open').toEqual([]);

        for (const [label, state] of [
          ['start', snap.initial],
          ['dialogue', snap.dialogue],
          ['build', snap.build],
          ['shortcuts open', snap.helpOpen],
        ] as const) {
          expect(bandViolations(state, width, height), `edge band clear (${label})`).toEqual([]);
        }

        // The focused goal is the row the panel keeps open; it must stay wholly visible, even with the
        // archive open. The other goals are folded by design.
        await page.evaluate(() => (window as unknown as { game: any }).game.hud.openObjectives());
        const fit = await page.evaluate(() => {
          const panel = document.getElementById('ed-objectives')!;
          const current = panel.querySelector('.obj-current')!;
          const focused = current.querySelector('.obj');
          const pr = panel.getBoundingClientRect();
          const cr = current.getBoundingClientRect();
          const ar = focused?.getBoundingClientRect() ?? null;
          return {
            text: focused?.textContent ?? '',
            inside: !!ar && ar.top >= cr.top - 0.5 && ar.bottom <= cr.bottom + 0.5 && ar.bottom <= pr.bottom + 0.5,
          };
        });
        expect(fit.text.length, 'the focused goal has a row').toBeGreaterThan(0);
        expect(fit.inside, 'the focused objective is fully visible').toBe(true);

        // The archive opened with a real click on its summary, keeps a per-act summary and, when it
        // does not fit, actually scrolls so its last row is reachable inside the panel.
        const archive = await page.evaluate(() => {
          const panel = document.getElementById('ed-objectives')!;
          const details = panel.querySelector('details.obj-archive') as HTMLDetailsElement | null;
          if (!details) return null;
          const fits = details.scrollHeight <= details.clientHeight + 1;
          details.scrollTop = details.scrollHeight;
          const scrolled = details.scrollTop;
          // A re-render must keep the archive open and its scroll: flip a finished, non-filtered goal.
          const g = (window as unknown as { game: any }).game;
          const witness = (g.mission.def.objectives as { id: string; kind: string }[]).find(
            (o) => o.kind !== 'wait' && g.mission.objState.get(o.id) === 'completed',
          );
          if (!witness) return { missingWitness: true as const };
          g.mission.objState.set(witness.id, 'failed');
          g.hud.update(1, 0);
          const rebuilt = panel.querySelector('details.obj-archive') as HTMLDetailsElement | null;
          if (!rebuilt) return { missingRebuild: true as const };
          const rows = [...rebuilt.querySelectorAll<HTMLElement>('.obj')];
          const last = rows[rows.length - 1];
          const dr = rebuilt.getBoundingClientRect();
          const pr = panel.getBoundingClientRect();
          const rr = last?.getBoundingClientRect();
          const maxScroll = Math.max(0, rebuilt.scrollHeight - rebuilt.clientHeight);
          return {
            fits,
            scrolled,
            rebuilt: rebuilt !== details,
            // The summary/act counts can change the content height on the witness flip; preserving the
            // position means reaching the same row, not an impossible offset past the new bottom.
            scrollKept: rebuilt.scrollTop === Math.min(scrolled, maxScroll),
            open: rebuilt.open,
            summary: (rebuilt.querySelector('summary') as HTMLElement | null)?.textContent ?? '',
            rows: rows.length,
            text: last?.textContent ?? '',
            lastVisible: !!rr && rr.bottom <= Math.min(dr.bottom, pr.bottom) + 1 && rr.top >= dr.top - 1,
          };
        });
        expect(archive, 'the finished objectives fold into an archive').not.toBeNull();
        expect(archive && 'missingWitness' in archive, 'a finished goal to force a re-render').toBe(false);
        expect(archive && 'missingRebuild' in archive, 'the archive is rebuilt').toBe(false);
        const built = archive as Exclude<typeof archive, null>;
        expect(built.rebuilt, 'the objective refresh replaced the details node').toBe(true);
        expect(built.open, 'a re-render keeps the archive open').toBe(true);
        expect(built.summary).toContain('Finalizados');
        expect(built.rows).toBeGreaterThan(0);
        expect(built.text.length).toBeGreaterThan(0);
        expect(built.lastVisible, 'the last finished objective is reachable').toBe(true);
        if (!built.fits) {
          expect(built.scrolled, 'the archive scrolls when it does not fit').toBeGreaterThan(0);
          expect(built.scrollKept, 'a re-render keeps the archive scroll position').toBe(true);
        }

        const helpText = await page.evaluate(() => document.getElementById('ed-help')?.textContent ?? '');
        expect(helpText, 'the "?" opens the real shortcut body').toContain('Atajos');
        expect(errors).toEqual([]);
      });
    }
  });
}

test.describe('objectives at 1280x720', () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  /** Put the mission in the recorded Act III state and show the real step 9 of 10. */
  const act3State = (page: Page) =>
    page.evaluate(async () => {
      const g = (window as unknown as { game: any }).game as any;
      g.loop.stop();
      const box = document.getElementById('ed-dialogue') as HTMLElement;
      while (box.classList.contains('show')) box.click();
      const active = new Set(['a1_valle', 'a3_acopio', 'obj_asamblea']);
      for (const o of g.mission.def.objectives as { id: string; title: string }[]) {
        // Later acts are still pending, not archived as finished; Act I/II are done.
        const state = active.has(o.id) ? 'activo' : /^Acto (III|IV) ·/.test(o.title) ? 'pendiente' : 'completed';
        g.mission.objState.set(o.id, state);
      }
      const worker = [...g.units.values()].find((u: any) => u.owner === 0 && u.kind === 'worker' && !u.dead) as
        { id: number } | undefined;
      if (!worker) throw new Error('the mission has no player worker');
      g.selectUnits([worker.id]);
      g.hud.showTutorialStep(
        'Manda obreros a las canteras con clic derecho sobre la piedra: la llevan solos al depósito comunal ' +
          'más cercano. Un depósito junto a las canteras acorta el camino. La obra empieza cuando la piedra, ' +
          'la madera y la comida están guardadas.',
        8,
        10,
      );
      const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 80));
      g.hud.openObjectives();
      for (let i = 0; i < 3; i++) {
        g.hud.update(0.2, 0);
        await settle();
        // The panel folds the other goals by design: open every fold so the overflow case is measured.
        for (const d of document.querySelectorAll<HTMLDetailsElement>('#ed-objectives details.obj-more')) d.open = true;
      }
      const panel = document.getElementById('ed-objectives')!;
      const current = panel.querySelector<HTMLElement>('.obj-current')!;
      const cr = current.getBoundingClientRect();
      const pr = panel.getBoundingClientRect();
      const rows = [...current.querySelectorAll<HTMLElement>('.obj')].map((el) => {
        const r = el.getBoundingClientRect();
        return {
          text: el.textContent ?? '',
          top: r.top,
          bottom: r.bottom,
          // The list ignores an overflow of one whole pixel, up to 1.5 before rounding.
          inside: r.top >= cr.top - 1.5 && r.bottom <= cr.bottom + 1.5,
        };
      });
      return {
        rows,
        texts: rows.map((row) => row.text),
        current: { top: cr.top, bottom: cr.bottom, height: cr.height, scrollHeight: current.scrollHeight },
        panel: { top: pr.top, bottom: pr.bottom, height: pr.height },
        scrollable: current.classList.contains('is-scrollable'),
        scrollbar: getComputedStyle(current).scrollbarWidth,
        straddling: rows.filter((row) => row.top < cr.bottom - 1.5 && row.bottom > cr.bottom + 1.5).length,
      };
    });

  /**
   * Issue 421: with three active goals and a long tutorial (Act III, step 9 of 10), `.obj-current`
   * used to be capped at 60 % of a shrunken panel and cut a row through the middle. The active list
   * must now size to its content, or show a real scroll affordance instead of a silent cut.
   */
  test('the Act III goals stay whole in the modal', { tag: '@smoke' }, async ({ page }) => {
    test.setTimeout(120_000);
    await bootMission(page, 'm1_caral');
    const state = await act3State(page);
    expect(state.texts.join(' | ')).toContain('Remonta el río Supe');
    expect(state.texts.join(' | ')).toContain('Reúne piedra, madera y caña, y comida');
    expect(state.texts.join(' | ')).toContain('Convoca una asamblea comunal');
    expect(state.rows).toHaveLength(3);
    // The modal hugs its content and stays on the screen.
    expect(state.panel.top).toBeGreaterThanOrEqual(0);
    expect(state.panel.bottom).toBeLessThanOrEqual(720);
    const allInside = state.rows.every((row) => row.inside);
    if (!allInside) {
      expect(state.scrollable, 'a clipped active list must advertise its scroll').toBe(true);
      expect(state.scrollbar).not.toBe('none');
      expect(state.current.scrollHeight).toBeGreaterThan(state.current.height);
    }
    expect(allInside || state.scrollable).toBe(true);
    // Whatever the height, a row is never painted half outside the list at rest.
    expect(state.straddling, 'no active row is cut through the middle').toBe(0);
  });

  /** A long Act III list must scroll without ever resting on a half row. */
  test('an overflowing goal list ends on a whole row and keeps a visible scroll signal', async ({ page }) => {
    test.setTimeout(120_000);
    await bootMission(page, 'm1_caral');
    const state = await page.evaluate(async () => {
      const g = (window as unknown as { game: any }).game as any;
      g.loop.stop();
      const defs = g.mission.def.objectives as { id: string; title: string; kind: string }[];
      const act3 = defs.filter((o) => /^Acto III ·/.test(o.title) && o.kind !== 'wait').slice(0, 6);
      const active = new Set(['a1_valle', 'obj_asamblea', ...act3.map((o) => o.id)]);
      for (const o of defs) g.mission.objState.set(o.id, active.has(o.id) ? 'activo' : 'completed');
      const worker = [...g.units.values()].find((u: any) => u.owner === 0 && u.kind === 'worker' && !u.dead) as
        { id: number } | undefined;
      if (!worker) throw new Error('the mission has no player worker');
      g.selectUnits([worker.id]);
      g.hud.showTutorialStep(
        'Haz clic en el emplazamiento de la Pirámide Mayor y pulsa «Iniciar construcción». Mantén obreros en ' +
          'la obra: cada turno toma la piedra, la madera y la comida del depósito comunal.',
        8,
        10,
      );
      const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 80));
      g.hud.openObjectives();
      for (let i = 0; i < 3; i++) {
        g.hud.update(0.2, 0);
        await settle();
        // The panel folds the other goals by design: open every fold so the list really overflows.
        for (const d of document.querySelectorAll<HTMLDetailsElement>('#ed-objectives details.obj-more')) d.open = true;
      }
      const current = document.querySelector<HTMLElement>('#ed-objectives .obj-current')!;
      // The list may have restored a scroll from an earlier render; start from the top like the issue.
      current.scrollTop = 0;
      await settle();
      const measure = () => {
        const cr = current.getBoundingClientRect();
        const rows = [...current.querySelectorAll<HTMLElement>('.obj')].map((el) => {
          const r = el.getBoundingClientRect();
          return {
            top: r.top,
            bottom: r.bottom,
            inside: r.top >= cr.top - 0.5 && r.bottom <= cr.bottom + 0.5,
          };
        });
        return {
          bottom: cr.bottom,
          rows,
          scrollable: current.classList.contains('is-scrollable'),
          scrollbar: getComputedStyle(current).scrollbarWidth,
          scrollHeight: current.scrollHeight,
          clientHeight: current.clientHeight,
          maxHeight: current.style.maxHeight,
          className: current.className,
        };
      };
      const before = measure();
      current.scrollTop = current.scrollHeight;
      await settle();
      const atEnd = measure();
      const last = atEnd.rows[atEnd.rows.length - 1];
      const panel = document.getElementById('ed-objectives')!;
      return {
        before,
        atEnd,
        panelBottom: panel.getBoundingClientRect().bottom,
        active: before.rows.length,
        lastVisibleAtEnd: !!last && last.bottom <= atEnd.bottom + 1,
      };
    });
    expect(state.active).toBeGreaterThanOrEqual(6);
    expect(state.before.scrollable, 'the overflow list advertises its scroll').toBe(true);
    expect(state.before.scrollbar).not.toBe('none');
    expect(state.before.scrollHeight).toBeGreaterThan(state.before.clientHeight);
    expect(
      state.before.rows.filter((row) => row.top < state.before.bottom - 0.5 && row.bottom > state.before.bottom + 0.5),
      'the list rests on a row boundary, not on half a line',
    ).toHaveLength(0);
    expect(state.lastVisibleAtEnd, 'the last goal is reachable by scrolling').toBe(true);
    expect(state.panelBottom).toBeLessThanOrEqual(720);
  });

  /** Fixing the overflow must not make a one-goal panel stretch to the command bar. */
  test('a short goal list keeps the panel at its content height', { tag: '@smoke' }, async ({ page }) => {
    test.setTimeout(120_000);
    await bootMission(page, 'm1_caral');
    const state = await page.evaluate(async () => {
      const g = (window as unknown as { game: any }).game as any;
      g.loop.stop();
      for (const o of g.mission.def.objectives as { id: string }[]) {
        g.mission.objState.set(o.id, o.id === 'a3_fuego' ? 'activo' : 'completed');
      }
      g.hud.hideTutorial();
      const worker = [...g.units.values()].find((u: any) => u.owner === 0 && u.kind === 'worker' && !u.dead) as
        { id: number } | undefined;
      if (!worker) throw new Error('the mission has no player worker');
      g.selectUnits([worker.id]);
      g.hud.openObjectives();
      g.hud.update(0.2, 0);
      await new Promise<void>((resolve) => setTimeout(resolve, 120));
      g.hud.update(0.2, 0);
      const panel = document.getElementById('ed-objectives')!.getBoundingClientRect();
      return {
        panelHeight: panel.height,
        scrollable: document.querySelector('#ed-objectives .obj-current')!.classList.contains('is-scrollable'),
      };
    });
    expect(state.scrollable).toBe(false);
    expect(state.panelHeight, 'one goal should not produce an empty tall panel').toBeLessThan(340);
  });
});

test.describe('final screen layering', () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  /**
   * Issue 415: a panel of the right column out-painted the final screen veil while `.ed-overlay` had
   * no z-index. Probe the objective tracker with elementFromPoint while the pause menu, victory and defeat own the screen.
   */
  test(
    'the objectives column never paints over the pause menu, victory or defeat',
    { tag: '@smoke' },
    async ({ page }) => {
      test.setTimeout(120_000);
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await bootMission(page, 'm1_caral');
      await expect(page.locator('.ed-overlay')).toHaveCount(0);

      const state = await page.evaluate(async () => {
        const g = (window as unknown as { game: any }).game;
        const settle = () =>
          new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
        g.loop.stop();

        // The recording's state: Acts I-III finished, the Act IV goals still active.
        const defs = g.mission.def.objectives as { id: string; title: string }[];
        const remaining = defs.filter((o) => /^Acto IV ·/.test(o.title));
        for (const o of defs) g.mission.objState.set(o.id, remaining.includes(o) ? 'activo' : 'completed');
        g.hud.update(0.2, 0);
        await settle();
        g.hud.update(0.2, 0);

        const summary = document.querySelector<HTMLElement>('#ed-objectives details.obj-archive > summary');
        if (!summary) throw new Error('the late mission has no archive summary');
        const box = document.getElementById('ed-obj-tracker')!.getBoundingClientRect();
        const point = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
        const column = document.getElementById('ed-right-column')!;
        const probe = () => {
          const hit = document.elementFromPoint(point.x, point.y);
          const overlay = document.querySelector<HTMLElement>('.ed-overlay:not(.hidden)');
          return {
            overlay: !!overlay,
            title: overlay?.querySelector('.epilogue-title')?.textContent ?? null,
            insideColumn: !!hit && column.contains(hit),
            insideOverlay: !!overlay && !!hit && (hit === overlay || overlay.contains(hit)),
            hit: hit ? `${hit.tagName.toLowerCase()}#${hit.id}.${String(hit.className)}` : null,
          };
        };

        const open = probe();
        if (!g.getPaused()) g.togglePause();
        await settle();
        const paused = probe();
        if (g.getPaused()) g.togglePause();
        await settle();
        const resumed = probe();
        g.showVictory(0);
        await settle();
        const victory = probe();
        g.showVictory(1);
        await settle();
        const defeat = probe();

        return { summary: summary.textContent ?? '', open, paused, resumed, victory, defeat };
      });

      expect(state.summary, 'the archive summary is the line the issue names').toMatch(
        /Finalizados \(\d+\) · Acto I ✔ \d+\/\d+/,
      );
      expect(state.open.insideColumn, 'the probe starts over the objectives column').toBe(true);
      expect(state.open.overlay, 'no overlay is open before the pause').toBe(false);
      expect(state.victory.title, 'the winner gets the victory screen').toBe('VICTORIA');
      expect(state.defeat.title, 'the loser gets the defeat screen').toBe('DERROTA');
      for (const [name, probe] of [
        ['the pause menu', state.paused],
        ['victory', state.victory],
        ['defeat', state.defeat],
      ] as const) {
        expect(probe.overlay, `${name} owns the screen`).toBe(true);
        expect(probe.insideColumn, `${name}: no objectives element paints over the veil (${probe.hit})`).toBe(false);
        expect(probe.insideOverlay, `${name}: the veil owns that point (${probe.hit})`).toBe(true);
      }
      expect(state.resumed.overlay, 'closing the pause menu removes its veil').toBe(false);
      expect(state.resumed.insideColumn, 'the objectives column returns when the pause closes').toBe(true);
      expect(errors).toEqual([]);
    },
  );
});

test('the transient HUD keeps clear of the camera band', async ({ page }) => {
  await page.goto('/?play=1&seed=777&fog=0&low=1&intro=0');
  await page.waitForFunction(() => (window as unknown as { game?: unknown }).game !== undefined, null, {
    timeout: 30_000,
  });
  const out = await page.evaluate(() => {
    const root = document.getElementById('ui-root')!;
    const gap = Number.parseFloat(getComputedStyle(root).getPropertyValue('--bar-gap'));
    const alerts = document.getElementById('ed-alerts');
    const fps = document.getElementById('ed-fps');
    return {
      gap,
      alertsLeft: alerts ? Number.parseFloat(getComputedStyle(alerts).left) : null,
      fpsRight: fps ? Number.parseFloat(getComputedStyle(fps).right) : null,
    };
  });
  expect(out.alertsLeft).toBeGreaterThanOrEqual(out.gap);
  expect(out.fpsRight).toBeGreaterThanOrEqual(out.gap);
});

for (const [width, height] of [
  [1440, 810],
  [844, 390],
  [740, 360],
  [667, 375],
] as const) {
  test(`the act plaque and the line that tells it do not overlap at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await bootMission(page, 'm_tarapaca');
    const gaps = await page.evaluate(async () => {
      const g = (window as unknown as { game: any }).game;
      g.loop.stop();
      // The longest text any act without a pause tells.
      const act = g.mission.def.triggers
        .find((tr: { id: string }) => tr.id === 't_resistir')
        .effects.find((fx: { type: string }) => fx.type === 'act');
      const box = (id: string) => document.getElementById(id)!.getBoundingClientRect();
      const army = [...g.units.values()].filter((u: any) => u.owner === 0 && !u.dead).map((u: any) => u.id);
      const measure = async (ids: number[]) => {
        g.selectUnits(ids);
        g.hud.update(0.2, 0);
        g.hud.showActPlaque(act.kicker, act.title);
        // With the goals a crowded act opens at once.
        for (let i = 1; i <= 5; i++) g.hud.announceObjective('new', `Acto III · Funda dos centros provinciales, ${i}`);
        g.hud.dialogue.lines = [];
        g.hud.showDialogue('Defensores de Tarapacá', act.text, 5);
        await new Promise<void>((resolve) => setTimeout(resolve, 600));
        return box('ed-dialogue').top - box('ed-obj-banner').bottom;
      };
      g.hud.hideTutorial();
      const alone = await measure([]);
      // The command bar pushes the line up.
      const withArmy = await measure(army);
      g.hud.showTutorialStep('Selecciona a los tuyos y llévalos al círculo dorado de la quebrada.', 0, 4);
      const hint = await measure(army);
      const beside = box('ed-tutorial').left - box('ed-dialogue').right;
      return { alone, army: withArmy, hint, beside };
    });
    expect(gaps.alone).toBeGreaterThan(0);
    expect(gaps.army, 'with the army selected').toBeGreaterThan(0);
    expect(gaps.hint, 'with a hint open').toBeGreaterThan(0);
    expect(gaps.beside, 'the hint is not covered').toBeGreaterThanOrEqual(0);
  });
}

test('a hint that has been read folds, and opens and closes by hand', async ({ page }) => {
  await page.goto('/?mission=m6_chimu_inca&seed=777&fog=1&low=1&noloop=1&intro=0&goals=0');
  await page.getByRole('button', { name: /COMENZAR MISIÓN/ }).click({ timeout: 30_000 });
  await page.waitForFunction(() => (window as unknown as { game?: any }).game?.hud);
  await page.evaluate(() => {
    const g = (window as unknown as { game: any }).game;
    g.loop.stop();
    g.hud.showTutorialStep('Forma tu línea.', 0, 4, () => {});
    g.hud.foldTutorial();
  });
  const step = page.locator('#ed-tutorial .tut-step');
  await expect(step).toBeHidden();
  await page.getByRole('button', { name: 'Ver pista' }).click();
  await expect(step).toBeVisible();
  // Opened by hand, the clock does not close it; a click does.
  await page.evaluate(() => (window as unknown as { game: any }).game.hud.foldTutorial());
  await expect(step).toBeVisible();
  await page.getByRole('button', { name: 'Plegar' }).click();
  await expect(step).toBeHidden();
  // The next hint opens.
  await page.evaluate(() => (window as unknown as { game: any }).game.hud.showTutorialStep('Cruza el vado.', 1, 4));
  await expect(step).toBeVisible();
});
