/**
 * Offline cinematic capture: freeze a live match into a hand-driven renderer and film frame-exact shots.
 *
 * The loop is stopped and `performance.now` is virtual, so every rendered frame advances the simulation a
 * fixed step, places the camera and renders once. Shared by the 60 s trailer and the per-mission trailers.
 */
import fs from 'fs';
import path from 'path';

export async function stageShot(page, shot, { vertical }) {
  await page.evaluate(
    ({ shot, vertical }) => {
      const g = window.game;
      // Anchored shots resolve from the live mission (site, opening, base or hero), so a plan survives a moved
      // site: `camera.from/to` are orbits { dist, height, azimuth } around that point, and rows may anchor too.
      const size = g.settings.mapSize;
      const normalized = (p) => ({ x: p.x * size, z: p.z * size });
      const anchorPoint = (name) => {
        const L = g.missionLayout ?? {};
        if (name === 'opening') return normalized(L.opening ?? L.base ?? { x: 0.5, z: 0.5 });
        // The authored kit anchor, for sites whose mission focus sits off the built city.
        if (name === 'kit' && g.siteAnchor) return { x: g.siteAnchor.x, z: g.siteAnchor.z };
        if (name === 'base') return g.playerCenter(0);
        if (name === 'hero' && window.__hero) return { x: window.__hero.pos.x, z: window.__hero.pos.z };
        if (name === 'canal' && g.canalSite) return { x: g.canalSite.x, z: g.canalSite.z };
        if (name === 'departure' && g.departureSite) return { x: g.departureSite.x, z: g.departureSite.z };
        // The showcase beat's own objective: its ring centre, the canal gate, or the Sacred City.
        if (name === 'objective') {
          const id = shot.objectives?.activate ?? shot.objectives?.through;
          const o = g.mission.def.objectives.find((candidate) => candidate.id === id);
          if (o?.pos) return g.resolveMissionPoint(o.pos);
          if (o?.kind === 'canal_open' && g.canalSite) return { x: g.canalSite.x, z: g.canalSite.z };
          if (g.siteCenter) return { x: g.siteCenter.x, z: g.siteCenter.z };
          return g.playerCenter(0);
        }
        if (g.siteCenter) return { x: g.siteCenter.x, z: g.siteCenter.z };
        if (L.site?.focus) return normalized(L.site.focus);
        return g.playerCenter(0);
      };
      const orbit = (p, c) => {
        const a = ((c.azimuth ?? 0) * Math.PI) / 180;
        const dist = c.dist ?? 60;
        return [p.x + dist * Math.cos(a) + (c.dx ?? 0), c.height ?? 24, p.z + dist * Math.sin(a) + (c.dz ?? 0)];
      };
      g.loop.stop();
      document.querySelector('.ed-mission-card')?.remove();
      g.hud.showToast = () => {};
      g.hud.showDialogue = () => {};
      g.hud.isMissionCardOpen = () => false;
      if (shot.hud) {
        // Narration, objectives and tutorial cards cover the play in a gameplay shot; hide them by id, not
        // by size (the 9:16 layout moved them past every size rule). Damage numbers pile up in a crowd: four
        // hits of 9 read as one of 9999.
        const style = document.createElement('style');
        style.textContent = '#ed-dialogue,#ed-obj-tracker,#ed-tutorial,.obj-list,.ed-dmg{display:none!important}';
        document.head.appendChild(style);
      }
      if (!shot.hud) {
        g.hud.root.style.display = 'none';
        g.hud.update = () => {};
        if (g.worldLabels) g.worldLabels.root.style.display = 'none';
      }
      g.qualityGovernor.update = () => {};
      g.settings.quality = 'high';
      g.qualityGovernor.setUserQuality('high');
      g.postfx.setCinematic(!shot.hud);
      g.postfx.setQuality('high');
      g.renderer.setPixelRatio(1);
      g.selectUnits([]);
      g.tutorial = null;
      g.missionRings = null;
      // Scripted waves and objectives stay out of the shot.
      g.mission.ended = true;
      // A showcase beat jumps the mission state the way the e2e playthrough does: earlier goals are marked
      // done and the beat's goal is open, so the caption matches what the scene shows. Setting the state
      // directly (not activateObjective) keeps triggers and their waves out of the shot.
      if (shot.objectives) {
        // `through`: everything before this goal in the mission order is done and the goal is open.
        if (shot.objectives.through) {
          const order = g.mission.def.objectives.map((o) => o.id);
          const at = order.indexOf(shot.objectives.through);
          order.forEach((id, i) =>
            g.mission.objState.set(id, i < at ? 'completed' : i === at ? 'activo' : 'pendiente'),
          );
        }
        for (const id of shot.objectives.complete ?? []) g.mission.objState.set(id, 'completed');
        if (shot.objectives.activate) g.mission.objState.set(shot.objectives.activate, 'activo');
      }
      // `canalAt` opens or closes the gate during the shot (a story shows the moment, not the result).
      if (shot.canal && shot.canalAt === undefined) {
        const open = shot.canal === 'open';
        if (g.isCanalOpen() !== open) g.toggleCanal();
      }
      // A staged construction needs the materials: fill the store instead of mimicking a full economy.
      if (shot.stock) Object.assign(g.players[0].resources, shot.stock);
      if (g.getPaused()) g.togglePause();
      g.trees.kitLod0Radius = 70;
      window.__clock = 0;
      window.__t = 0;
      Object.defineProperty(performance, 'now', { configurable: true, value: () => window.__clock * 1000 });
      const fires = [...(shot.fires ?? [])];
      // `missionFires`: the mission's own fires (`MissionDef.fires`), burning where the game places them.
      if (shot.missionFires) {
        for (const f of g.mission.def.fires ?? []) {
          const p = g.mission.resolvePoint(f.pos);
          // Three tongues along the roof: one point per house reads as a lamp, not a fire.
          for (const dx of [-1.6, 0, 1.6]) fires.push([p.x + dx, p.z, f.height ?? 0]);
        }
      }
      let emit = 0;
      window.__step = (n) => {
        for (let i = 0; i < n; i++) {
          window.__clock += 1 / 60;
          window.__t += 1 / 60;
          g.update(1 / 60, window.__t);
          window.__hp?.();
          for (const id of immortal) {
            const u = g.units.get(id);
            if (u && !u.dead) u.hp = u.maxHp;
          }
          // Burning roofs: fire at the ridge, smoke rising from it.
          if (fires.length && ++emit % 3 === 0) {
            for (const [x, z, h] of fires) {
              const y = g.terrain.getHeight(x, z) + h + 0.6;
              // Many small tongues read as flames; a few big particles read as glowing balls.
              g.particles.emit({
                x,
                y,
                z,
                count: 24,
                color: 0xff7a1c,
                kind: 'fire',
                speed: 2.6,
                life: 0.9,
                size: 1.4,
                spread: 3,
                emissive: true,
              });
              g.particles.emit({
                x,
                y: y + 0.4,
                z,
                count: 4,
                color: 0xffd060,
                kind: 'spark',
                speed: 3.2,
                life: 0.8,
                size: 0.6,
                spread: 2.4,
                emissive: true,
              });
            }
          }
        }
      };
      // Decided once per shot, like `fires`: the fauna stays visible only where the shot is about it.
      const hideFauna = !shot.hud && !shot.fauna;
      window.__hide = () => {
        if (shot.hud) {
          g.scene.getObjectByName('mission-rings')?.traverse((o) => (o.visible = false));
          return;
        }
        for (const u of g.units.values()) if (u.view?.healthBar) u.view.healthBar.visible = false;
        const isMarker = (o) => !!o && (o.name?.startsWith('mission-marker') || isMarker(o.parent));
        g.scene.traverse((o) => {
          const name = o.name ?? '';
          // `markers: true`: the shot is about what the mission leaves on the field (a thrown staff, a rainbow).
          if (shot.markers && isMarker(o)) return;
          // The rite's ring on the ground is a signal for the player, like the selection rings.
          if (o.geometry?.type === 'RingGeometry') o.visible = false;
          if (/ring|selection|marker/i.test(name)) o.visible = false;
          else if (hideFauna && /fauna|wildlife|herd|llama|vicu|deer/i.test(name)) o.visible = false;
        });
        // Tracer and impact glows read as big translucent balls when one passes near the lens.
        for (const o of g.scene.children) {
          const r = o.geometry?.type === 'SphereGeometry' ? o.geometry.parameters.radius : null;
          if ((r === 0.06 || r === 0.5) && o.material?.transparent) o.visible = false;
        }
      };
      const phases = shot.phases ?? [];
      if (phases.length) g.setSitePhase(phases[0][1]);
      // `builds: [[0.2, "cancha_q"]]`: single builds of the site, raised at that share of the shot.
      const builds = [...(shot.builds ?? [])];
      window.__phase = (k) => {
        while (builds.length && k >= builds[0][0]) g.addSiteBuild(builds.shift()[1]);
        let current = null;
        for (const [at, phase] of phases) if (k >= at) current = phase;
        if (current && current !== window.__lastPhase) {
          window.__lastPhase = current;
          g.setSitePhase(current);
        }
        if (shot.canal && shot.canalAt !== undefined && k >= shot.canalAt && !window.__canalDone) {
          window.__canalDone = true;
          const open = shot.canal === 'open';
          if (g.isCanalOpen() !== open) g.toggleCanal();
        }
      };

      // Unit blocks: the bulkiest member sets the pitch, and every member heads for its own slot.
      const selected = [];
      const immortal = [];
      const issue = (ids, order, at, to, row = {}) => {
        // `gather`: the worker takes the nearest source of `row.gather` (a resource node, or a building such
        // as a field) and works it, so the beat shows the trade instead of a walk.
        if (order === 'gather') {
          const source = row.gather ?? 'fishing';
          for (const id of ids) {
            const u = g.units.get(id);
            if (!u) continue;
            u.clearOrders?.();
            let best = null;
            let bestD = Infinity;
            for (const n of g.resourceNodes.values()) {
              if (n.dead || n.kind !== source) continue;
              const d = Math.hypot(n.pos.x - u.pos.x, n.pos.z - u.pos.z);
              if (d < bestD) {
                bestD = d;
                best = n;
              }
            }
            for (const b of g.buildings.values()) {
              if (b.dead || b.kind !== source) continue;
              const d = Math.hypot(b.pos.x - u.pos.x, b.pos.z - u.pos.z);
              if (d < bestD) {
                bestD = d;
                best = b;
              }
            }
            const work = best
              ? { kind: 'gather', entityId: best.id }
              : { kind: 'move', target: { x: to[0], z: to[1] } };
            g.executeCommand({ kind: 'order', unitIds: [id], order: work, clear: true }, false);
          }
          return;
        }
        for (const id of ids) {
          const u = g.units.get(id);
          if (!u) continue;
          u.clearOrders?.();
          if (order === 'hold') continue;
          const target = { x: to[0] + (u.pos.x - at[0]), z: to[1] + (u.pos.z - at[1]) };
          g.executeCommand({ kind: 'order', unitIds: [id], order: { kind: order, target }, clear: true }, false);
        }
      };
      for (const row of shot.rows ?? []) {
        if (row.anchor) {
          const p = anchorPoint(row.anchor);
          row.at = [p.x + (row.dx ?? 0), p.z + (row.dz ?? 0)];
          row.to = [row.at[0] + (row.toDx ?? 0), row.at[1] + (row.toDz ?? 0)];
        }
        const fx = row.to[0] - row.at[0];
        const fz = row.to[1] - row.at[1];
        const len = Math.hypot(fx, fz) || 1;
        const [ux, uz] = len > 0.01 ? [fx / len, fz / len] : [1, 0];
        // `cols` and `pitch` open a front: one rank with room between the men, so a melee reads as pairs.
        const cols = row.cols ?? Math.ceil(Math.sqrt(row.count * 2));
        const ids = [];
        let colPitch = 1.7;
        let rowPitch = 1.9;
        for (let i = 0; i < row.count; i++) {
          const u = g.spawnScriptedUnit(row.kind, row.owner, row.at[0], row.at[1]);
          if (!u) continue;
          if (i === 0) {
            colPitch = row.pitch ?? Math.max(1.7, (u.spacing ?? 1.4) + 0.4);
            rowPitch = Math.max(1.9, (u.spacing ?? 1.4) * 1.45);
          }
          const c = (i % cols) - (cols - 1) / 2;
          const r = Math.floor(i / cols);
          u.pos.x = row.at[0] - uz * c * colPitch - ux * r * rowPitch;
          u.pos.z = row.at[1] + ux * c * colPitch - uz * r * rowPitch;
          u.pos.y = g.terrain.getHeight(u.pos.x, u.pos.z);
          u.view?.setRotationY?.(Math.atan2(ux, uz));
          ids.push(u.id);
          (window.__rowIds ??= new Set()).add(u.id);
        }
        issue(ids, row.order, row.at, row.to, row);
        if (row.select) selected.push(...ids);
        // Targets that must outlive the warm-up: one volley killed the whole block before the camera rolled.
        if (row.immortal) immortal.push(...ids);
      }
      if (shot.hero) {
        const spec = shot.hero;
        const all = [...g.units.values()].filter((u) => !u.dead);
        const h =
          all.find((u) => u.tag === spec.tag && u.owner === 0) ??
          all.find((u) => u.tag === spec.tag) ??
          (spec.kind && g.spawnScriptedUnit(spec.kind, 0, spec.at[0], spec.at[1], spec.tag));
        if (!h) throw new Error(`hero ${spec.tag} not on the field`);
        h.pos.x = spec.at[0];
        h.pos.z = spec.at[1];
        h.pos.y = g.terrain.getHeight(h.pos.x, h.pos.z);
        h.clearOrders?.();
        const face = spec.face ?? spec.to;
        h.view?.setRotationY?.(Math.atan2(face[0] - spec.at[0], face[1] - spec.at[1]));
        if (spec.order !== 'hold') {
          g.executeCommand(
            {
              kind: 'order',
              unitIds: [h.id],
              order: { kind: spec.order, target: { x: spec.to[0], z: spec.to[1] } },
              clear: true,
            },
            false,
          );
        }
        window.__hp = () => {
          h.hp = h.maxHp;
        };
        window.__hero = h;
      }
      if (shot.follow) {
        // The hero leads the soldiers who stand near them toward the goal; the camera orbits from the face to
        // the profile (the full trailer's hero shot).
        const spec = shot.follow;
        const all = [...g.units.values()].filter((u) => !u.dead);
        const h = all.find((u) => u.tag === spec.tag && u.owner === 0);
        if (!h) throw new Error(`hero ${spec.tag} not on the field`);
        const home = { x: h.pos.x, z: h.pos.z };
        h.pos.x = spec.at[0];
        h.pos.z = spec.at[1];
        const dx = spec.to[0] - h.pos.x;
        const dz = spec.to[1] - h.pos.z;
        const len = Math.hypot(dx, dz) || 1;
        const d = [dx / len, dz / len];
        // Foot soldiers only: a rider overtakes the hero and crosses the lens.
        const army = all.filter(
          (u) =>
            u.owner === h.owner &&
            (u.kind !== 'worker' || u.tag) &&
            (u === h || (u.spacing ?? 1.4) <= 1.5) &&
            Math.hypot(u.pos.x - home.x, u.pos.z - home.z) < 30,
        );
        const rest = army.filter((u) => u !== h);
        const bulk = Math.max(1.4, ...army.map((u) => u.spacing ?? 1.4));
        const colPitch = Math.max(1.8, bulk + 0.4);
        const rowPitch = Math.max(2.1, bulk * 1.45);
        const cols = Math.min(7, Math.max(3, Math.ceil(Math.sqrt(rest.length * 1.5))));
        rest.forEach((u, i) => {
          const c = (i % cols) - (cols - 1) / 2;
          const r = Math.floor(i / cols) + 1;
          u.pos.x = h.pos.x - d[0] * (r * rowPitch + 0.6) - d[1] * c * colPitch;
          u.pos.z = h.pos.z - d[1] * (r * rowPitch + 0.6) + d[0] * c * colPitch;
          u.clearOrders?.();
        });
        const pace = Math.min(...army.map((u) => u.stats?.speed ?? 3));
        for (const u of army) u.moveSpeedLimit = pace;
        const goal = { x: h.pos.x + d[0] * 34, z: h.pos.z + d[1] * 34 };
        for (const u of army) {
          const target = { x: goal.x + (u.pos.x - h.pos.x), z: goal.z + (u.pos.z - h.pos.z) };
          g.executeCommand({ kind: 'order', unitIds: [u.id], order: { kind: 'move', target }, clear: true }, false);
        }
        window.__hero = h;
        window.__dir = d;
        window.__hp = () => {
          h.hp = h.maxHp;
          if (!h.dead && !h.orderQueue?.length && Math.hypot(h.pos.x - goal.x, h.pos.z - goal.z) > 3)
            h.issueOrder({ kind: 'move', target: goal }, true);
        };
      }
      // Construction sites: placed with the game's own command, built by the selected workers, raised by hand
      // on the shot's clock so the walls rise within 1.5 s.
      const sites = [];
      for (const spec of shot.build ?? []) {
        // Anchored sites resolve like anchored rows: the live mission's site, base or opening plus an offset.
        if (spec.anchor) {
          const p = anchorPoint(spec.anchor);
          spec.at = [p.x + (spec.dx ?? 0), p.z + (spec.dz ?? 0)];
        }
        const before = new Set(g.buildings.keys());
        // The hint spot first, then the nearest free one (the plaza blocks part of the field).
        if (!g.executeCommand({ kind: 'place', building: spec.kind, x: spec.at[0], z: spec.at[1] }, false)) {
          const spot = g.findFreeSpot(spec.at[0], spec.at[1], spec.search ?? 7);
          if (spot) g.executeCommand({ kind: 'place', building: spec.kind, x: spot.x, z: spot.z }, false);
        }
        const b = [...g.buildings.values()].find((x) => !before.has(x.id));
        if (!b) throw new Error(`could not place ${spec.kind} at ${spec.at}`);
        sites.push({ b, spec });
      }
      // Each site gets its share of the workers, already standing around it: walking there in one file
      // stacked them, and a builder is not idle, so the game's idle spacing does not open them.
      if (selected.length && sites.length) {
        const per = Math.ceil(selected.length / sites.length);
        sites.forEach(({ b }, si) => {
          const crew = selected.slice(si * per, (si + 1) * per);
          crew.forEach((id, i) => {
            const u = g.units.get(id);
            if (!u) return;
            // The near half of the footprint, toward the camera (south), so the crew is not hidden.
            const a = Math.PI * (0.15 + (0.7 * i) / Math.max(1, crew.length - 1));
            const r = (b.radius ?? 2.5) + 0.9;
            u.pos.x = b.pos.x + Math.cos(a) * r;
            u.pos.z = b.pos.z + Math.sin(a) * r;
            u.pos.y = g.terrain.getHeight(u.pos.x, u.pos.z);
            u.view?.setRotationY?.(Math.atan2(b.pos.x - u.pos.x, b.pos.z - u.pos.z));
          });
          g.executeCommand(
            { kind: 'order', unitIds: crew, order: { kind: 'build', entityId: b.id }, clear: true },
            false,
          );
        });
      }
      window.__build = (k) => {
        for (const { b, spec } of sites) {
          const ratio = spec.from + (spec.to - spec.from) * Math.min(1, k / 0.85);
          const want = ratio * b.stats.buildTime;
          if (want > b.constructionProgress) b.addBuildProgress(want - b.constructionProgress);
        }
      };
      window.__build(0);
      if (selected.length) g.selectUnits(selected);
      // A cinematic shot carries no selection UI: the rings and placement hints are gameplay, not b-roll.
      if (!shot.hud) g.selectUnits([]);
      g.sky.setTimeOfDay(shot.time);
      // `daylight: 0..1`: the dome keeps its sunset band at every hour, so a film of several acts would have one
      // sky. 0 leaves the dome as the game draws it, 1 clears it to the blue of midday; the light is the hour's.
      if (shot.daylight) {
        const { sky } = g;
        const u = sky.dome.material.uniforms;
        const [r, gr, b] = [sky.atmTint.r, sky.atmTint.g, sky.atmTint.b];
        const horizon = u.horizonColor.value.clone().setHex(0xc8d9e8);
        const top = u.topColor.value.clone().setHex(0x2f62a8);
        for (const c of [horizon, top]) c.setRGB(c.r * r, c.g * gr, c.b * b);
        const update = sky.update.bind(sky);
        sky.update = (time) => {
          update(time);
          u.horizonColor.value.lerp(horizon, shot.daylight);
          u.topColor.value.lerp(top, shot.daylight);
          u.sunIntensity.value *= 1 - 0.85 * shot.daylight;
        };
      }
      window.__step(Math.round((shot.warmup ?? 0.6) * 60));

      if (shot.anchor && !shot.eye) {
        const p = anchorPoint(shot.anchor);
        const lookAt = (c) => [p.x + (c.lookDx ?? 0), c.lookHeight ?? 2, p.z + (c.lookDz ?? 0)];
        const from = shot.camera?.from ?? { dist: 70, height: 28, azimuth: -30 };
        const to = shot.camera?.to ?? from;
        shot.eye = [orbit(p, from), orbit(p, to)];
        shot.look = [lookAt(from), lookAt(to)];
      }
      // A tall frame sees a narrow slice, so the plan may give the RTS camera an absolute centre and height.
      // It merges before the anchor resolves and wins over it: a shot uses `anchor` or `v.rts.at`, never both.
      // Without an `rts` shot there is nothing to stage, so `v.rts` there is inert; 16:9 never sees it.
      if (vertical && shot.v?.rts && shot.rts) shot.rts = { ...shot.rts, ...shot.v.rts };
      if (shot.rts?.anchor && !shot.rts.at) {
        const p = anchorPoint(shot.rts.anchor);
        const at = [p.x + (shot.rts.dx ?? 0), p.z + (shot.rts.dz ?? 0)];
        shot.rts = { ...shot.rts, at, to: [at[0] + (shot.rts.toDx ?? 0), at[1] + (shot.rts.toDz ?? 0)] };
      }

      const c = g.camera.camera;
      const ground = (x, z) => g.terrain.getHeight(x, z);
      const ease = (k) => k * k * (3 - 2 * k);
      const lerp = (a, b, e) => a.map((v, i) => v + (b[i] - v) * e);
      window.__cam = (k) => {
        const e = ease(k);
        if (shot.rts) {
          let [x, z] = lerp(shot.rts.at, shot.rts.to, e);
          if (shot.rts.follow && selected.length) {
            // Keep the selected army in the (narrow) frame as it marches.
            const alive = selected.map((id) => g.units.get(id)).filter((u) => u && !u.dead);
            if (alive.length) {
              const cx = alive.reduce((a, u) => a + u.pos.x, 0) / alive.length;
              const cz = alive.reduce((a, u) => a + u.pos.z, 0) / alive.length;
              const f = (window.__rf ??= { x: cx, z: cz });
              f.x += (cx - f.x) * 0.15;
              f.z += (cz - f.z) * 0.15;
              [x, z] = [f.x, f.z];
            }
          }
          g.camera.setYaw(0);
          g.camera.moveTo(x, z, true);
          g.camera.setHeight(shot.rts.height[0] + (shot.rts.height[1] - shot.rts.height[0]) * e);
          // The game glides to a new height: arrive before the first frame instead of opening on a zoom.
          if (!window.__arrived) for (let i = 0; i < 90; i++) g.camera.update(1 / 30, window.__t);
          window.__arrived = true;
          g.camera.update(1 / 30, window.__t);
          return;
        }
        if (shot.follow) {
          const h = window.__hero;
          const [dx, dz] = window.__dir;
          const p = (window.__p ??= { x: h.pos.x, z: h.pos.z });
          p.x += (h.pos.x - p.x) * 0.12;
          p.z += (h.pos.z - p.z) * 0.12;
          const a =
            (((shot.follow.arc?.[0] ?? 26) + ((shot.follow.arc?.[1] ?? 90) - (shot.follow.arc?.[0] ?? 26)) * e) *
              Math.PI) /
            180;
          const ox = dx * Math.cos(a) - dz * Math.sin(a);
          const oz = dx * Math.sin(a) + dz * Math.cos(a);
          const dist = (5.2 + 2.4 * e) * (vertical ? 1.3 : (shot.follow.dist ?? 1));
          const lead = vertical ? 0.8 : (shot.follow.lead ?? 3.5);
          const px = p.x + ox * dist;
          const pz = p.z + oz * dist;
          const tx = p.x + dx * lead * e;
          const tz = p.z + dz * lead * e;
          c.fov = vertical ? 58 : 34;
          c.position.set(px, Math.max(ground(px, pz), ground(p.x, p.z)) + 1.9 + 0.8 * e, pz);
          c.lookAt(tx, ground(tx, tz) + 1.25, tz);
        } else {
          // A tall frame tightens the same framing instead of widening the lens the whole way: without a
          // hand-tuned `v` pair the eye steps toward the target and the fov opens just enough.
          const close = (p, q) => [
            p[0] + (q[0] - p[0]) * 0.28,
            p[1] + (q[1] - p[1]) * 0.2,
            p[2] + (q[2] - p[2]) * 0.28,
          ];
          // `v.keep` is the wide vertical: the tall cut keeps the 16:9 eye and look instead of stepping in,
          // so an establishing shot still shows the city and the landscape around it.
          const keep = vertical && shot.v?.keep;
          const eye =
            vertical && shot.v?.eye
              ? shot.v.eye
              : vertical && !keep
                ? [close(shot.eye[0], shot.look[0]), close(shot.eye[1], shot.look[1])]
                : shot.eye;
          const look = vertical && shot.v?.look ? shot.v.look : shot.look;
          const [ex, ey, ez] = lerp(eye[0], eye[1], e);
          const [lx, ly, lz] = lerp(look[0], look[1], e);
          const fov = shot.fov ?? 50;
          c.fov = vertical ? (shot.v?.fov ?? Math.min(74, fov * 1.5)) : fov;
          c.position.set(ex, ground(ex, ez) + ey, ez);
          c.lookAt(lx, ground(lx, lz) + ly, lz);
        }
        // `shake: { at, seconds, size }`: the tremor the game gives its own camera, which a film lens does not use.
        if (shot.shake) {
          const t = window.__film - shot.shake.at;
          if (t > 0 && t < shot.shake.seconds) {
            const size = shot.shake.size * (1 - t / shot.shake.seconds) ** 2;
            c.position.y += size * Math.sin(t * 47);
            c.position.x += size * 0.7 * Math.sin(t * 61 + 1);
          }
        }
        c.updateProjectionMatrix();
        c.updateMatrixWorld();
        // Trees between the lens and the action: a trunk across the frame hid the clash.
        if (shot.clearLens && !window.__lensCleared) {
          window.__lensCleared = true;
          const eye = vertical && shot.v?.eye ? shot.v.eye : shot.eye;
          const look = vertical && shot.v?.look ? shot.v.look : shot.look;
          const [a, b] = [eye[0], look[0]];
          const [a2, b2] = [eye[1], look[1]];
          const near = (sx, sz, p, q) => {
            const dx = q[0] - p[0];
            const dz = q[2] - p[2];
            const t = Math.max(0, Math.min(0.75, ((sx - p[0]) * dx + (sz - p[2]) * dz) / (dx * dx + dz * dz)));
            return Math.hypot(sx - p[0] - dx * t, sz - p[2] - dz * t) < 6;
          };
          window.__lensTrees = [];
          g.trees.slots.forEach((t, i) => {
            if (!t.used || !(near(t.x, t.z, a, b) || near(t.x, t.z, a2, b2))) return;
            window.__lensTrees.push(i);
          });
        }
        g.terrain.updateLod(c.position, true);
        g.trees.update(0, { x: c.position.x, z: c.position.z });
        // The resource nodes re-show their trees on every simulation step: hide them again before each render.
        for (const i of window.__lensTrees ?? []) g.trees.setVisible(i, false);
        if (window.__lensTrees?.length) g.trees.update(0, { x: c.position.x, z: c.position.z });
      };
    },
    { shot, vertical },
  );
}

/**
 * Arms the collision check for the staged shot (`src/dev/cameraCheck.ts`, loaded through the Vite dev server):
 * `window.__camCheck()` reports whether the lens sits inside a mesh, under the ground, or against a wall.
 */
export async function armCameraCheck(page) {
  await page.evaluate(async () => {
    const { checkCamera, describeProblems } = await import('/src/dev/cameraCheck.ts');
    const g = window.game;
    window.__camCheck = () =>
      describeProblems(checkCamera(g.scene, g.camera.camera, (x, z) => g.terrain.getHeight(x, z)));
  });
}

/** Frames whose camera is checked: the first, the middle and the last. */
const checkedFrames = (n) => new Set([0, Math.floor((n - 1) / 2), n - 1]);

export async function filmShot(page, shot, dir, warnings = []) {
  const checked = checkedFrames(shot.frames);
  const started = Date.now();
  const folder = path.join(dir, shot.name);
  fs.rmSync(folder, { recursive: true, force: true });
  fs.mkdirSync(folder, { recursive: true });
  for (let i = 0; i < shot.frames; i++) {
    const k = shot.frames === 1 ? 1 : i / (shot.frames - 1);
    const file = path.join(folder, `${String(i).padStart(5, '0')}.jpg`);
    const result = await page.evaluate(
      ({ k, i, steps, hud, check }) => {
        const g = window.game;
        window.__phase(k);
        window.__build(k);
        window.__step(steps);
        window.__hide();
        window.__film = (i * steps) / 60;
        window.__cam(k);
        g.runtime.frameShadows();
        g.runtime.render();
        const problems = check && window.__camCheck ? window.__camCheck() : [];
        return { problems, b64: hud ? null : g.renderer.domElement.toDataURL('image/jpeg', 0.97) };
      },
      { k, i, steps: shot.steps ?? 2, hud: !!shot.hud, check: checked.has(i) },
    );
    const b64 = result.b64;
    for (const problem of result.problems) {
      const at = i === 0 ? 'inicio' : i === shot.frames - 1 ? 'final' : 'mitad';
      const line = `${shot.name} (${at}): ${problem}`;
      if (!warnings.includes(line)) warnings.push(line);
      console.warn(`[capture] ⚠ ${line}`);
    }
    // Gameplay shots keep the HUD, which lives in the page, not in the canvas.
    if (shot.hud) await page.screenshot({ path: file, type: 'jpeg', quality: 93 });
    else fs.writeFileSync(file, Buffer.from(b64.split(',')[1], 'base64'));
  }
  console.log(`[capture] shot ${shot.name}: ${shot.frames} frames (${((Date.now() - started) / 1000).toFixed(0)}s)`);
  return shot.frames;
}
