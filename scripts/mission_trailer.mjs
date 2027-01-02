#!/usr/bin/env node
/**
 * Offline cinematic capture for the per-mission trailers (`scripts/mission-trailers.json`).
 *
 * Same technique as the 60 s trailer: the loop is stopped, `performance.now` is virtual, and every output
 * frame advances the simulation a fixed step, places the camera and renders once. Each mission is filmed
 * from its own plan; a shot may reuse a staged block of `trailer_stages.mjs` by `preset` and override it.
 *
 * Usage:
 *   node scripts/mission_trailer.mjs --mission=m1_caral --format=16x9 [--gpu] [--preview=3]
 *   node scripts/mission_trailer.mjs --mission=m1_caral,m2_chavin --only=apertura,cierre
 * Frames go to review/mission-trailers-<format>/<mission>/<shot>/00000.jpg (30 fps).
 */
import fs from 'fs';
import path from 'path';
import { cliArg, launchChromium, reviewDir, waitForHighlandKits, withViteServer } from './lib.mjs';
import { formatTarget, loadPlan } from './mission_trailers_plan.mjs';
import { presetShot } from './trailer_stages.mjs';
import { armCameraCheck, filmShot, stageShot } from './trailer_capture_lib.mjs';

const PLAN = loadPlan(cliArg('plan', '') || undefined);
const format = cliArg('format', '16x9');
const { vertical, width, height } = formatTarget(format);
const missions = cliArg('mission', '').split(',').filter(Boolean);
const only = cliArg('only', '').split(',').filter(Boolean);
// `--preview=4` films only that many frames per shot (staging checks).
const preview = Number(cliArg('preview', '0'));
const dir = path.resolve(cliArg('dir', path.join(reviewDir(), `mission-trailers-${format}`)));
// `--cine=0` lets a software renderer take the safe profile (the cinematic set can render black on it).
const cine = cliArg('cine', '1');

const started = Date.now();
let written = 0;
/** Camera collisions found while filming (lens inside a mesh, under the ground, or behind a wall). */
const warnings = [];

/** A plan shot resolved against the staging table: the name is the frame folder, `frames` the output count. */
function resolveShot(mission, shot) {
  const staged = shot.preset ? presetShot(shot.preset, shot) : shot;
  const full = Math.round((shot.seconds + 0.4) * PLAN.fps);
  const frames = preview || full;
  // A preview spreads its few frames over the whole shot, so a beat in the middle of it is seen too.
  return { ...staged, name: shot.name, mission, frames, steps: Math.max(2, Math.round((full * 2) / frames)) };
}

/**
 * `setup: { fishing: n, canal: true, drought: true, settle: seconds }` — player workers fish the n nearest
 * grounds, the canal gate opens, the drought event starts, then the simulation runs `settle` seconds.
 * `cast`, `party`, `memoryAt` and `routAt` stage a legend: named characters on their marks and the mission's own
 * effects at a second of the shot (Tambotoco).
 * `completeAt`, `effectsAt` and `ordersAt` play the mission itself: goals are met (its markers follow them), its
 * triggers' own effects run, so the men who appear are the script's, and a body on the field gets an order.
 */
async function applySetup(page, setup) {
  await page.evaluate((setup) => {
    const g = window.game;
    const order = (u, o) => g.executeCommand({ kind: 'order', unitIds: [u.id], order: o, clear: true }, false);
    if (setup.fishing) {
      const grounds = [...g.resourceNodes.values()].filter((n) => n.kind === 'fishing');
      const workers = [...g.units.values()].filter((u) => u.owner === 0 && u.kind === 'worker' && !u.dead);
      workers.forEach((u) => {
        const near = grounds
          .map((n) => [n, Math.hypot(n.pos.x - u.pos.x, n.pos.z - u.pos.z)])
          .sort((a, b) => a[1] - b[1])
          .slice(0, setup.fishing);
        if (near.length) order(u, { kind: 'gather', entityId: near[u.id % near.length][0].id });
      });
    }
    if (setup.canal && !g.canalOpen) g.toggleCanal();
    if (setup.drought) g.startEnvironmentalEvent('drought', true);
    // `cast`: named characters (the mission's tagged units) take their marks: `{ tag, at, to, order, select }`.
    const cast = [];
    for (const c of setup.cast ?? []) {
      const u = [...g.units.values()].find((x) => x.tag === c.tag && x.owner === 0 && !x.dead);
      if (!u) throw new Error(`cast: ${c.tag} is not on the field`);
      u.pos.x = c.at[0];
      u.pos.z = c.at[1];
      u.pos.y = g.terrain.getHeight(u.pos.x, u.pos.z);
      u.clearOrders?.();
      const to = c.to ?? c.at;
      const face = c.face ?? to;
      if (face[0] !== c.at[0] || face[1] !== c.at[1]) {
        u.view?.setRotationY?.(Math.atan2(face[0] - c.at[0], face[1] - c.at[1]));
        // The unit turns its figure back to its own heading on the next frame.
        u.yaw = u.targetYaw = Math.atan2(face[1] - c.at[1], face[0] - c.at[0]);
      }
      if (c.pace) u.moveSpeedLimit = c.pace;
      if (c.to && c.order !== 'hold') order(u, { kind: c.order ?? 'move', target: { x: c.to[0], z: c.to[1] } });
      if (c.select) cast.push(u.id);
      if (c.immortal !== false) {
        const prev = window.__hp;
        window.__hp = () => {
          prev?.();
          if (!u.dead) u.hp = u.maxHp;
        };
      }
    }
    if (cast.length) g.selectUnits([...g.getSelectedUnits().map((u) => u.id), ...cast]);
    // `party`: the rest of the people who left `from` wait at `to`, so a sibling's episode is theirs alone. With
    // `keepRows` the troops the shot itself staged (`rows`) stay where they are.
    if (setup.party) {
      const { from, to, radius = 30 } = setup.party;
      const named = new Set((setup.cast ?? []).map((c) => c.tag));
      for (const u of g.units.values()) {
        if (u.owner !== 0 || u.dead || named.has(u.tag)) continue;
        if (setup.party.keepRows && window.__rowIds?.has(u.id)) continue;
        if (Math.hypot(u.pos.x - from[0], u.pos.z - from[1]) > radius) continue;
        // `dismiss`: they leave the match, so the HUD does not count more people than the camp can house.
        if (setup.party.dismiss) {
          g.dismissUnit(u.id);
          continue;
        }
        u.pos.x += to[0] - from[0];
        u.pos.z += to[1] - from[1];
        u.pos.y = g.terrain.getHeight(u.pos.x, u.pos.z);
        u.clearOrders?.();
        if (setup.party.face)
          u.view?.setRotationY?.(Math.atan2(setup.party.face[0] - u.pos.x, setup.party.face[1] - u.pos.z));
      }
    }
    // Timed beats, in seconds of the shot: the legend's own effects, applied the way the mission applies them.
    // `memoryAt`: a sibling turns to stone (`{ tag, at }`, the mission's own `memory` effect).
    // `routAt`: a body breaks and runs (`{ at, owner, near, radius, to }`, the mission's scripted rout).
    const beats = [];
    if (setup.memoryAt) {
      const spec = setup.memoryAt;
      const fx = g.mission.def.triggers
        .flatMap((t) => t.effects)
        .find((e) => e.type === 'memory' && e.tag === spec.tag);
      if (!fx) throw new Error(`memoryAt: the mission has no memory of ${spec.tag}`);
      beats.push([spec.at, () => g.mission.applyEffect(fx)]);
    }
    if (setup.routAt) {
      const spec = setup.routAt;
      beats.push([
        spec.at,
        () => {
          const ids = [...g.units.values()]
            .filter(
              (u) =>
                u.owner === spec.owner &&
                !u.dead &&
                Math.hypot(u.pos.x - spec.near[0], u.pos.z - spec.near[1]) <= spec.radius,
            )
            .map((u) => u.id);
          g.mission.battleGroups.routTo(spec.owner, ids, { x: spec.to[0], z: spec.to[1] });
        },
      ]);
    }
    // `completeAt: [{ at, objective }]`: the goal is met, and what the mission shows for it (a thrown staff, a
    // rainbow) follows. `at: -1` leaves it done before the first frame.
    for (const spec of setup.completeAt ?? [])
      beats.push([spec.at, () => g.mission.objState.set(spec.objective, 'completed')]);
    // `effectsAt: [{ at, trigger, types }]`: the effects of those types of one of the mission's own triggers.
    for (const spec of setup.effectsAt ?? []) {
      const trigger = g.mission.def.triggers.find((t) => t.id === spec.trigger);
      const effects = trigger?.effects.filter((e) => spec.types.includes(e.type)) ?? [];
      if (!effects.length) throw new Error(`effectsAt: ${spec.trigger} has no ${spec.types.join(', ')}`);
      beats.push([spec.at, () => effects.forEach((e) => g.mission.applyEffect(e))]);
    }
    // `ordersAt: [{ at, owner, near, radius, to, order, from }]`: whoever stands near a point gets an order; `from`
    // first moves the body, ranks and all. With `tag` it is one character of the mission's own waves, of either side,
    // who takes the mark `from` and may `face` a point or walk at a `pace`.
    for (const spec of setup.ordersAt ?? []) {
      beats.push([
        spec.at,
        () => {
          for (const u of [...g.units.values()]) {
            if (u.owner !== spec.owner || u.dead || (u.kind === 'worker' && !spec.workers)) continue;
            if (spec.tag && u.tag !== spec.tag) continue;
            // A body keeps its ranks round the point; a named character stands on it.
            const [dx, dz] = spec.tag ? [0, 0] : [u.pos.x - spec.near[0], u.pos.z - spec.near[1]];
            if (Math.hypot(dx, dz) > spec.radius) continue;
            if (spec.from) {
              u.pos.x = spec.from[0] + dx;
              u.pos.z = spec.from[1] + dz;
              u.pos.y = g.terrain.getHeight(u.pos.x, u.pos.z);
            }
            u.clearOrders?.();
            if (spec.pace) u.moveSpeedLimit = spec.pace;
            if (spec.face) u.yaw = u.targetYaw = Math.atan2(spec.face[1] - u.pos.z, spec.face[0] - u.pos.x);
            if (spec.to)
              order(u, { kind: spec.order ?? 'attack_move', target: { x: spec.to[0] + dx, z: spec.to[1] + dz } });
          }
        },
      ]);
    }
    // `hornAt: { at, tag }`: the commander gives his call (`heroCalls.ts`), the pututu of Túpac Yupanqui.
    if (setup.hornAt) {
      const spec = setup.hornAt;
      beats.push([
        spec.at,
        () => {
          const hero = [...g.units.values()].find((u) => u.tag === spec.tag && u.owner === 0 && !u.dead);
          if (!hero || !g.heroCall(hero.id)) throw new Error(`hornAt: nobody hears ${spec.tag}`);
        },
      ]);
    }
    // `branchAt: { at, index }`: the water enters one of the mission's secondary acequias.
    if (setup.branchAt) {
      const { at, index } = setup.branchAt;
      beats.push([
        at,
        () => {
          g.canalBranches[index].open = true;
          g.refreshCanalWater();
        },
      ]);
    }
    beats.sort((a, b) => a[0] - b[0]);
    for (const beat of beats) {
      if (beat[0] >= 0) continue;
      beat.done = true;
      beat[1]();
    }
    if (beats.length) {
      const step = window.__step;
      const from = window.__t;
      window.__step = (n) => {
        for (let i = 0; i < n; i++) {
          step(1);
          for (const beat of beats) {
            if (!beat.done && window.__t - from >= beat[0]) {
              beat.done = true;
              beat[1]();
            }
          }
        }
      };
    }
    // `settle` runs before the beats' clock would: a shot that needs both counts its beats from there.
    if (setup.settle) window.__step(Math.round(setup.settle * 60));
  }, setup);
}

async function main() {
  fs.mkdirSync(dir, { recursive: true });
  const { base, close } = await withViteServer();
  const browser = await launchChromium();
  try {
    for (const [mission, plan] of Object.entries(PLAN.missions)) {
      if (missions.length && !missions.includes(mission)) continue;
      for (const raw of plan.shots) {
        if (only.length && !only.includes(raw.name)) continue;
        const shot = resolveShot(mission, raw);
        // `density` (a shot's `v`): a phone shows the 9:16 frame at a third of its size, so the HUD is laid out for a
        // smaller page and drawn that much denser, and its panels can be read. The frame keeps its pixels.
        const density = (vertical && shot.v?.density) || 1;
        const context = await browser.newContext({
          viewport: { width: width / density, height: height / density },
          deviceScaleFactor: density,
        });
        const page = await context.newPage();
        page.on('pageerror', (e) => console.error(`[mission] ${mission}/${shot.name} PAGEERROR`, e.message));
        await page.goto(`${base}/?mission=${mission}&seed=777&fog=0&cine=${cine}&intro=0&noloop=1`, {
          waitUntil: 'networkidle',
        });
        await page.waitForFunction(() => window.game?.mission !== undefined, null, { timeout: 90_000 });
        const briefing = page.locator('.ed-briefing');
        await briefing.waitFor({ state: 'visible', timeout: 90_000 });
        await briefing.getByRole('button', { name: /COMENZAR MISIÓN/ }).click();
        await briefing.waitFor({ state: 'detached', timeout: 15_000 });
        await page.waitForFunction(() => window.game.mission.started === true, null, { timeout: 30_000 });
        // Tambotoco's highland tree kits load a beat after the match starts.
        if (plan.highlandKits) await waitForHighlandKits(page);
        await stageShot(page, shot, { vertical });
        if (density !== 1) await page.evaluate((ratio) => window.game.renderer.setPixelRatio(ratio), density);
        // No x-ray silhouettes (#777) of units behind trees, buildings or each other: on film they read as flat blots.
        await page.evaluate(() => {
          const r = window.game.runtime;
          r.updateSilhouettes = function () {
            for (const s of this.silhouettes.values()) s.dispose();
            this.silhouettes.clear();
          };
        });
        // A cinematic shot films with a free lens, but the terrain keeps its near detail around the game's own
        // camera: park that camera on what the lens looks at, or a valley far from it films washed out.
        if (!shot.hud && shot.look) {
          await page.evaluate(([x, z]) => window.game.camera.moveTo(x, z, true), [shot.look[0][0], shot.look[0][2]]);
        } else if (shot.rts?.at) {
          await page.evaluate(([x, z]) => window.game.camera.moveTo(x, z, true), shot.rts.at);
          await page.evaluate(() => window.__cam(0));
        }
        // `setup`: staging the shared lib does not cover (episode beats): fishing, the canal gate, the drought.
        if (shot.setup) await applySetup(page, shot.setup);
        // The ground draws its detail around the camera on a step of the match: one step there before filming.
        await page.evaluate((hud) => {
          // Gameplay shots open on the ground right after works went up: it takes a few drawn steps to settle.
          for (let i = 0; i < (hud ? 20 : 1); i++) {
            window.__cam(0);
            window.__step(1);
            if (hud) window.game.runtime.render();
          }
        }, !!shot.hud);
        await armCameraCheck(page);
        written += await filmShot(page, shot, path.join(dir, mission), warnings);
        await context.close();
      }
    }
  } finally {
    await browser.close();
    await close();
  }
  console.log(`[mission] ${dir}: ${written} frames in ${((Date.now() - started) / 1000).toFixed(0)}s`);
  if (warnings.length) {
    console.warn(`\n[mission] ⚠ ${warnings.length} problema(s) de cámara:`);
    for (const w of warnings) console.warn(`  - ${w}`);
    console.warn('[mission] Reencuadra esas tomas con la cámara de director (?director=1, ver video/README.md).\n');
  }
}

try {
  await main();
} catch (error) {
  console.error('[mission]', error);
  process.exitCode = 1;
}
