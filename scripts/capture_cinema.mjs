import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { launchChromium, withViteServer, cliArg, waitForHighlandKits } from './lib.mjs';
import { CINEMA_SHOTS } from './cinema-shots/index.mjs';

/**
 * Capture the stills of the cinema intros from the game itself (in-engine recreations, never photographs):
 * a low camera, staged troops and the light of the hour, rendered at 1920x1080 and stored as full-HD WebP in
 * public/media/<dir>/<id>.webp. The intro pans and zooms over them, so they keep their full resolution.
 *
 * The shots live in scripts/cinema-shots/<campaign>.mjs, one entry per mission:
 *   { mission, dir, shots: [{ id, center, eye, look, fov, time, clear?, width?, phase?, buildings?, stage }] }
 * `center` is the world point the camera is placed around; `eye` and `look` are offsets from it (y is height
 * above the ground). `phase` sets the site phase (`Game.setSitePhase`) before the shot; `fires: true` lights the mission fires; `buildings` places finished
 * buildings (`{ kind, owner, at: [x, z] }`, e.g. the redoubts a mission asks the player to build). `stage` lists troops to place before the shot: `kind`, `owner`, a row from `from` to `to`
 * (world coordinates) with `count` units in `rows`, then a short march toward `face` so they turn to it.
 *
 * `day: true` drops the night or the fog a mission opens with, `flood: true` raises the river to its wet-season level.
 * A row with `hold: true` stands where it is put, facing `face`: named people (`tag`) already on the map are moved
 * there. `triggers` + `seconds` play a moment of the mission first, `done` marks objectives (what they build shows),
 * `builds` and `stones` raise a site's own works and memory stones,
 * `flags` plants the war's own flags (`{ nation, at: [x, z], lift?, yaw?, scale? }`),
 * `plain` dresses the Republic's workers as townspeople, `posts` raises pircas on those objectives' nodes and `march` keeps the troops walking for that many ticks.
 *
 * Usage: node scripts/capture_cinema.mjs [--mission=ID] [--only=SHOT_ID,SHOT_ID] [--out=DIR] [--gpu]
 */
const only = cliArg('only', '').split(',').filter(Boolean);
/** Byte target per still (the test allows 160 KB) and the lowest WebP quality used to reach it. */
const TARGET_BYTES = 80 * 1024;
const MIN_QUALITY = 45;
const onlyMission = cliArg('mission', '');

const missions = CINEMA_SHOTS.filter((m) => !onlyMission || m.mission === onlyMission);
if (missions.length === 0) {
  console.error(`no cinema shots for mission '${onlyMission}'`);
  process.exit(1);
}

const { base, close } = await withViteServer();
const browser = await launchChromium();
try {
  for (const entry of missions) {
    const out = path.join(path.resolve(cliArg('out', path.join('public', 'media'))), entry.dir);
    fs.mkdirSync(out, { recursive: true });
    for (const shot of entry.shots) {
      if (only.length && !only.includes(shot.id)) continue;
      const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
      await page.goto(`${base}/?mission=${entry.mission}&intro=0&fog=0&seed=777&noloop=1`, {
        waitUntil: 'networkidle',
      });
      await page.waitForFunction(() => window.game?.mission !== undefined, null, { timeout: 90_000 });
      await page
        .locator('.ed-primary', { hasText: 'COMENZAR' })
        .first()
        .click({ timeout: 5000 })
        .catch(() => {});
      await page
        .getByRole('button', { name: /omitir pistas/i })
        .click({ timeout: 2000 })
        .catch(() => {});
      await page.waitForTimeout(2500);
      if (entry.mission === 'm_tambotoco') await waitForHighlandKits(page);
      await page.evaluate(
        async ({ shot }) => {
          const g = window.game;
          document.querySelector('.ed-mission-card')?.remove();
          const ui = document.getElementById('ui-root');
          if (ui) ui.style.display = 'none';
          // Place names, character names and objective rings belong to the game view, not to a still.
          if (g.worldLabels) g.worldLabels.root.style.display = 'none';
          const hideRings = () =>
            g.scene.traverse((o) => {
              // The x-ray copies of units behind a tree are an aid of the game view as well.
              if (
                (/ring|selection|marker/i.test(o.name ?? '') && !/^mission-marker/.test(o.name)) ||
                o.userData?.silhouette
              )
                o.visible = false;
            });
          hideRings();
          let t = 1;
          for (const id of shot.done ?? []) g.mission.objState.set(id, 'completed');
          // Work turns under way, each so far along (0 to 1): their crews dig instead of standing about.
          for (const [id, ratio] of Object.entries(shot.working ?? {})) {
            g.mission.objState.set(id, 'activo');
            g.mission.holdTimers.set(id, ratio * g.mission.def.objectives.find((o) => o.id === id).time);
          }
          // A shot can play a moment of the mission itself (`triggers`, then `seconds`) before it is framed.
          if (shot.triggers) {
            if (g.getPaused()) g.togglePause();
            for (const id of shot.triggers) g.mission.runTrigger(id);
            for (let i = 0; i < shot.seconds * 20; i++) {
              document.querySelector('.ed-mission-card')?.click();
              g.update(0.05, t);
              t += 0.05;
            }
          }
          // `day` drops the night a mission has opened with; `flood` brings the river up.
          if (shot.day)
            for (const event of ['nightfall', 'dawn', 'daylight', 'camanchaca', 'camanchaca_lifts']) {
              delete g.environment[event];
              delete g.environmentTargets[event];
            }
          if (shot.day) g.sky.setOvercast(0);
          if (shot.flood) g.startEnvironmentalEvent('wet_season', true);
          // `flooded` lets the sluices of a terrace go (`plain_flood`).
          if (shot.flooded) g.startEnvironmentalEvent('plain_flood', true);
          // The scripted waves must not walk into the shot.
          g.mission.ended = true;
          // A site that grows by phases (Chavín, Caral) can be shown at a later stage than the opening.
          if (shot.phase) g.setSitePhase(shot.phase);
          if (g.getPaused()) g.togglePause();
          g.applyQualityPreset('high');
          g.trees.kitLod0Radius = 60;
          // A shot can show the mission fires (`MissionDef.fires`) burning: their objectives are marked complete
          // and the fire tick runs by hand, since the ended mission no longer updates.
          const fireIds = shot.fires ? [...new Set((g.mission.def.fires ?? []).map((f) => f.objectiveId))] : [];
          for (const id of fireIds) g.mission.objState.set(id, 'completed');
          // `plain` dresses the Republic's workers as townspeople: undyed linen instead of the army's blue.
          if (shot.plain) {
            const { POST_COLONIAL_SPECS } = await import('/src/model/defs/postColonialCharacters.ts');
            Object.assign(POST_COLONIAL_SPECS.republica, { civilianCoat: 0xcfc3a8, civilianLower: 0x3a3328 });
          }
          // `empty` leaves on the map only those the shot stages.
          if (shot.empty) for (const unit of [...g.units.values()]) g.dismissUnit(unit.id);
          // Named people already on the map are moved to their place, not doubled.
          const held = [];
          for (const row of (shot.stage ?? []).filter((s) => s.hold)) {
            const taken = new Set(held.map((h) => h.unit));
            for (let i = 0; i < row.count; i++) {
              const k = row.count > 1 ? i / (row.count - 1) : 0;
              // A crowd is not a ruled line: each one stands a little off it.
              const off = row.count > 2 ? 1 : 0;
              const x = row.from[0] + (row.to[0] - row.from[0]) * k + Math.sin(i * 2.4 + 1) * off;
              const z = row.from[1] + (row.to[1] - row.from[1]) * k + Math.cos(i * 1.7) * off;
              const unit =
                (row.tag && [...g.units.values()].find((u) => u.tag === row.tag && !u.dead && !taken.has(u))) ||
                g.spawnScriptedUnit(row.kind, row.owner, x, z, row.tag);
              taken.add(unit);
              held.push({ unit, x, z, yaw: Math.atan2(row.face[1] - z, row.face[0] - x) });
            }
          }
          // `clear` sends everybody the shot does not name to a corner of the map, out of the frame.
          if (shot.clear)
            for (const unit of g.units.values())
              if (!held.some((h) => h.unit === unit)) held.push({ unit, x: shot.clear[0], z: shot.clear[1], yaw: 0 });
          for (const id of shot.builds ?? []) g.addSiteBuild(id);
          for (const s of shot.stones ?? []) g.raiseMemoryStone(s.id, s.at[0], s.at[1], '');
          const hold = () => {
            for (const { unit, x, z, yaw } of held) {
              unit.stop?.();
              unit.pos.set(x, g.terrain.getHeight(x, z), z);
              unit.yaw = unit.targetYaw = yaw;
            }
          };
          const tick = (n) => {
            for (let i = 0; i < n; i++) {
              if (fireIds.length) g.mission.updateFires(0.05);
              hold();
              g.update(0.05, t);
              t += 0.05;
            }
          };
          // Whoever was moved needs a moment to come to rest.
          if (held.length) tick(20);
          for (const row of (shot.stage ?? []).filter((s) => !s.hold)) {
            const perRow = Math.ceil(row.count / row.rows);
            const ids = [];
            for (let i = 0; i < row.count; i++) {
              const r = Math.floor(i / perRow);
              const k = (i % perRow) / Math.max(1, perRow - 1);
              // Rows step back away from the facing point.
              const fx = row.face[0] - row.from[0];
              const fz = row.face[1] - row.from[1];
              const len = Math.hypot(fx, fz) || 1;
              const x = row.from[0] + (row.to[0] - row.from[0]) * k - (fx / len) * r * 1.9;
              const z = row.from[1] + (row.to[1] - row.from[1]) * k - (fz / len) * r * 1.9;
              // A tag picks the dress of a named leader or of an allied people.
              const unit = g.spawnScriptedUnit(row.kind, row.owner, x, z, row.tag);
              ids.push(unit.id);
            }
            g.executeCommand(
              {
                kind: 'order',
                unitIds: ids,
                order: { kind: 'move', target: { x: row.face[0], z: row.face[1] } },
                clear: true,
              },
              false,
            );
          }
          // The camera goes there first: a crowd out of its sight is not posed, and marches through the shot unseen.
          g.camera.focusOn(shot.center[0] + shot.look[0], shot.center[1] + shot.look[2]);
          // The dress of a unit nobody had yet fielded loads on demand: without a pause it is a bare placeholder.
          await new Promise((done) => setTimeout(done, 2500));
          // A short step turns the troops toward their front, then they halt.
          tick(shot.march ?? 6);
          if (!shot.march) for (const u of g.units.values()) if (u.orderQueue) u.orderQueue.length = 0;
          if (!shot.march) tick(4);
          hold();
          const { eye, look, fov, time, center } = shot;
          const lx = center[0] + look[0];
          const lz = center[1] + look[2];
          g.sky.setTimeOfDay(time);
          // The dome keeps a dusk glow at every hour; `clear` (0..1) lifts it to the blue of midday, as the trailers do.
          if (shot.clear) {
            const { sky } = g;
            const u = sky.dome.material.uniforms;
            const tint = sky.atmTint;
            const horizon = u.horizonColor.value.clone().setHex(0xc8d9e8).multiply(tint);
            const top = u.topColor.value.clone().setHex(0x2f62a8).multiply(tint);
            const update = sky.update.bind(sky);
            sky.update = (now) => {
              update(now);
              u.horizonColor.value.lerp(horizon, shot.clear);
              u.topColor.value.lerp(top, shot.clear);
              u.sunIntensity.value *= 1 - 0.85 * shot.clear;
            };
          }
          g.camera.focusOn(lx, lz);
          // Fires need a few seconds of emission before the flames and the smoke fill in.
          tick(fireIds.length ? 60 : shot.march ? 1 : 6);
          hold();
          if (!g.getPaused()) g.togglePause();
          // Buildings go in after the last tick: an armed redoubt would open fire on the staged column
          // and paint impact discs on the ground.
          for (const id of shot.posts ?? [])
            for (const n of g.mission.def.objectives.find((o) => o.id === id).nodes) {
              const p = g.resolveMissionPoint(n);
              g.spawnScriptedBuilding('wall', 0, p.x, p.z);
            }
          if (shot.flags) {
            const { flagGeometry } = await import('/src/rendering/warScenery.ts');
            let sample = null;
            g.scene.traverse((o) => {
              if (!sample && o.type === 'Mesh' && !o.isInstancedMesh && !o.isSkinnedMesh) sample = o;
            });
            let cloth = null;
            g.scene.traverse((o) => {
              if (!cloth && o.material?.type === 'MeshStandardMaterial') cloth = o.material;
            });
            const Mesh = Object.getPrototypeOf(sample).constructor;
            const material = new (Object.getPrototypeOf(cloth).constructor)({ vertexColors: true, roughness: 0.9 });
            for (const f of shot.flags) {
              const flag = new Mesh(flagGeometry(f.nation), material);
              flag.position.set(f.at[0], g.terrain.getHeight(f.at[0], f.at[1]) + (f.lift ?? 0), f.at[1]);
              flag.rotation.y = f.yaw ?? 0;
              flag.scale.setScalar(f.scale ?? 1);
              flag.castShadow = true;
              g.scene.add(flag);
            }
          }
          for (const b of shot.buildings ?? []) g.spawnScriptedBuilding(b.kind, b.owner, b.at[0], b.at[1]);
          const c = g.camera.camera;
          const ey = g.terrain.getHeight(center[0] + eye[0], center[1] + eye[2]) + eye[1];
          const ly = g.terrain.getHeight(lx, lz) + look[1];
          c.fov = fov;
          // The title and its text cover the lower third: `raise` moves the picture up by that share of its height.
          if (shot.raise) c.setViewOffset(1920, 1080, 0, 1080 * shot.raise, 1920, 1080);
          c.position.set(center[0] + eye[0], ey, center[1] + eye[2]);
          c.lookAt(lx, ly, lz);
          c.updateProjectionMatrix();
          c.updateMatrixWorld();
          g.terrain.updateLod(c.position, true);
          g.runtime.frameShadows();
          g.trees.update(0, { x: lx, z: lz });
          // The apron around the playable map is a dark frame for the RTS camera; at a still's low angle
          // it reads as a grey band under the sky. Fade only the apron's vertex colours towards the
          // horizon with the camera distance, like an exponential fog applied to it alone: the playable
          // ground, the water and everything on the map keep their own look.
          const apron = g.terrain.skirt;
          if (apron) {
            const horizon = g.sky.dome.material.uniforms.horizonColor.value;
            const pos = apron.geometry.attributes.position;
            const col = apron.geometry.attributes.color;
            const world = apron.matrixWorld;
            const v = c.position.clone();
            for (let i = 0; i < pos.count; i++) {
              v.fromBufferAttribute(pos, i).applyMatrix4(world);
              const d = v.distanceTo(c.position) * 0.012;
              const f = 1 - Math.exp(-d * d);
              col.setXYZ(
                i,
                col.getX(i) + (horizon.r - col.getX(i)) * f,
                col.getY(i) + (horizon.g - col.getY(i)) * f,
                col.getZ(i) + (horizon.b - col.getZ(i)) * f,
              );
            }
            col.needsUpdate = true;
          }
          for (const u of g.units.values()) if (u.view?.healthBar) u.view.healthBar.visible = false;
          hideRings();
          // Shots fired during the staging ticks leave tracer and impact glows (pooled spheres added to
          // the scene by ProjectileView); an expanding impact reads as a translucent disc on a still.
          for (const view of g.projectileViews.values()) view.dispose();
          g.projectileViews.clear();
          g.projectiles.length = 0;
          for (const o of g.scene.children) {
            const r = o.geometry?.type === 'SphereGeometry' ? o.geometry.parameters.radius : null;
            if ((r === 0.06 || r === 0.5) && o.material?.transparent) o.visible = false;
          }
          g.selection?.clear?.();
          g.runtime.render();
        },
        { shot },
      );
      await page.waitForTimeout(600);
      const png = await page.screenshot({ type: 'png' });
      // A campaign's closing may borrow another mission's ground: `out` names the folder the still belongs to.
      const dir = shot.out ? path.join(out, '..', shot.out) : out;
      fs.mkdirSync(dir, { recursive: true });
      const file = path.join(dir, `${shot.id}.webp`);
      // ADR 0008 fits forty stills in about 3 MB, so each aims at ~80 KB (the test allows 160 KB). Busy ground (forest,
      // grass) compresses badly, so the quality steps down until the still fits.
      let quality = 80;
      // Act cards are stored small (`width`); the intro stills keep their full resolution.
      const still = shot.width ? await sharp(png).resize(shot.width).png().toBuffer() : png;
      let webp = await sharp(still).webp({ quality, effort: 6 }).toBuffer();
      while (webp.length > TARGET_BYTES && quality > MIN_QUALITY) {
        quality -= 5;
        webp = await sharp(still).webp({ quality, effort: 6 }).toBuffer();
      }
      fs.writeFileSync(file, webp);
      console.log(`captured ${path.relative(process.cwd(), file)} (${webp.length} bytes, q${quality})`);
      if (webp.length > TARGET_BYTES) console.warn(`  over the ${TARGET_BYTES}-byte target: reframe the shot`);
      await page.close();
    }
  }
} finally {
  await browser.close();
  await close();
}
