import { test, expect } from '@playwright/test';
import { MISSIONS } from '../../src/campaign/defs/campaign';

/**
 * Every mission must be winnable, not merely bootable. `campaign-objectives`
 * checks that the objective tags resolve; this test drives each mission to its
 * victory state so that an objective or trigger which can never be completed
 * (an unwinnable mission) fails the suite.
 *
 * The player is kept alive and its objectives are satisfied directly (kill the
 * tagged targets, gather, reach, build, advance era), while `survive`/`defend`/
 * `protect` objectives are satisfied by running the fixed-step clock. This
 * exercises the objective evaluator and the victory path deterministically.
 */
// Caral's authored site plus its 660 s clock is too slow for this generic loop;
// its narrative completion is covered by campaign.spec.ts.
const COMPLETABLE_MISSIONS = MISSIONS.filter((mis) => mis.id !== 'm1_caral');

for (const mis of COMPLETABLE_MISSIONS) {
  test(`campaign ${mis.id} is completable`, async ({ page }) => {
    // The period battles doubled the waves: Yahuar Pampa runs 1.4 min on a desktop and 2.1 min on the CI runners.
    test.setTimeout(240_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`/?mission=${mis.id}&seed=777&fog=0&low=1&noloop=1`);
    await page.waitForFunction(() => (window as unknown as { game?: unknown }).game !== undefined, null, {
      timeout: 30_000,
    });
    const out = await page.evaluate(() => {
      const g = (window as unknown as { game: any }).game;
      const m = g.mission;
      if (!m) return { noMission: true, won: null as boolean | null };
      g.loop.stop();
      if (g.getPaused()) g.togglePause();

      const def = m.def;
      // The harness proves the evaluator, not bodyguard micro: a protected officer is never teleported
      // into an objective point with the assault group, but he is not parked away from the army either.
      const protectedTags = new Set(
        def.objectives.filter((o: any) => o.kind === 'protect' && !o.optional).map((o: any) => o.entityTag as string),
      );
      const centerOf = (owner: number): { x: number; z: number } => {
        const c = [...g.buildings.values()].find(
          (b: any) => b.owner === owner && b.kind === 'center' && !b.dead,
        ) as any;
        return c ? { x: c.pos.x, z: c.pos.z } : { x: g.settings.mapSize / 2, z: g.settings.mapSize / 2 };
      };

      const refPoint = (p: any): { x: number; z: number } => {
        if (p.ref === 'enemy') return centerOf(1);
        if (p.ref === 'player') return centerOf(0);
        if (p.ref === 'canal') return g.canalSite ?? centerOf(0);
        if (p.ref === 'landmark') return g.landmark?.position ?? centerOf(0);
        if (p.ref === 'site') return g.siteCenter ?? g.siteAnchor ?? centerOf(0);
        if (p.ref === 'departure') return g.departureSite ?? centerOf(0);
        return { x: 0, z: 0 };
      };

      // The harness proves the evaluator, not the fight: it clears a ring as the player's army would.
      const clearRing = (o: any, tp: { x: number; z: number }): void => {
        const ring = o.clearRadius ?? o.radius ?? 6;
        const team = g.players[0].team;
        for (const u of g.units.values()) {
          if (u.owner === 0 || u.dead || g.players[u.owner]?.team === team) continue;
          if (Math.hypot(u.pos.x - tp.x, u.pos.z - tp.z) < ring) u.die();
        }
      };
      const words = new Set<string>();
      const rationed = def.triggers.some((k: any) => k.effects.some((e: any) => e.type === 'ration'));
      const dt = 1 / 60;
      // The longest `survive`/`defend` timer is 600 s; the Chimú war's marches and waits add up to more than 660.
      const maxSteps = Math.ceil(960 / dt);
      let t = 0;
      for (let i = 0; i < maxSteps && !m.ended; i++) {
        // Act cards hold the mission clock; this loop runs synchronously so their
        // dismiss timer never fires and the mission would never advance.
        if (g.hud.isMissionCardOpen()) document.querySelector<HTMLElement>('.ed-mission-card')?.click();
        // keep the player alive: waves would otherwise defeat it during the clock
        for (const u of g.units.values()) if (u.owner === 0 && !u.dead) u.hp = u.maxHp;
        for (const b of g.buildings.values()) if (b.owner === 0 && !b.dead) b.hp = b.maxHp;
        // An army on rations (m7) deserts when the store is empty; the player keeps it stocked.
        if (rationed) g.players[0].resources.food = Math.max(g.players[0].resources.food, 100);

        // A work turn the monument card offers (`awaitsCall`) is the player's call: press it when it is ready.
        for (const o of def.objectives) {
          if (o.awaitsCall && m.getObjectiveState(o.id) === 'pendiente' && m.canActivateObjective(o.id)) {
            m.activateObjective(o.id);
          }
        }
        // Two holds open at once (the Guerra Civil's two flanks) each need their own men.
        const claimed = new Set<number>();
        for (const o of def.objectives) {
          if (m.getObjectiveState(o.id) !== 'activo') continue;
          switch (o.kind) {
            case 'gather':
              // A stockpile fills every resource it needs (Caral, Chavín, Moche).
              if (o.stockpile) {
                for (const [resource, need] of Object.entries(o.stockpile)) {
                  g.players[0].resources[resource] = need;
                }
              } else if (o.fromNode) {
                // A node-scoped gather (Tambotoco's hunt) counts what was harvested from that node kind.
                const missing = (o.count ?? 0) - g.harvestedBy(0, o.fromNode);
                if (missing > 0) g.recordHarvest(0, o.fromNode, missing);
              } else g.players[0].resources[o.resource ?? 'food'] = o.count ?? 0;
              break;
            case 'deliver':
              // A craft basket is handed over only when its work turns, or the city's workshops, produced the goods.
              if (o.goods) {
                for (const [good, n] of Object.entries(o.goods))
                  m.city?.goods.set(good, Math.max(m.city.goods.get(good) ?? 0, n as number));
                m.recordGoodsDelivery(o.id);
              } else m.recordDelivery(o.resource ?? 'food', o.count ?? 0);
              break;
            case 'supply': {
              // A caravan arrival unloads goods from the stores into the centre, from the authored origin.
              if (!o.pos) break;
              const base = refPoint(o.pos);
              const tp = { x: base.x + o.pos.dx, z: base.z + o.pos.dz };
              const fromBase = o.from ? refPoint(o.from) : null;
              const origin = fromBase && o.from ? { x: fromBase.x + o.from.dx, z: fromBase.z + o.from.dz } : undefined;
              const resource = o.resource ?? 'food';
              g.players[0].resources[resource] = Math.max(
                g.players[0].resources[resource],
                (o.amount ?? 0) * (o.count ?? 1) + 10,
              );
              for (let n = 0; n < (o.count ?? 1); n++) m.caravanArrived(tp.x, tp.z, origin);
              break;
            }
            case 'signal':
              // The player gives the word; a choice takes its first option and the mission fails the other.
              if (o.group && words.has(o.group)) break;
              if (o.group) words.add(o.group);
              m.signal(o.id);
              break;
            case 'canal_open': {
              // A branch gate is its own sluice, and the goal may ask for a crew at it.
              if (o.pos) {
                const base = refPoint(o.pos);
                const tp = { x: base.x + o.pos.dx, z: base.z + o.pos.dz };
                const crew = [...g.units.values()].find((unit: any) => unit.owner === 0 && !unit.dead) as any;
                if (crew) crew.pos.set(tp.x, g.terrain.getHeight(tp.x, tp.z), tp.z);
              }
              if (o.branch !== undefined) {
                if (!g.isCanalOpen(o.branch)) g.toggleCanalBranch(o.branch);
              } else if (!g.isCanalOpen()) g.toggleCanal();
              break;
            }
            case 'canal_closed': {
              // The gate must be closed with a crew at the canal, not from anywhere on the map.
              if (o.pos) {
                const base = refPoint(o.pos);
                const tp = { x: base.x + o.pos.dx, z: base.z + o.pos.dz };
                const crew = [...g.units.values()].find((unit: any) => unit.owner === 0 && !unit.dead) as any;
                if (crew) crew.pos.set(tp.x, g.terrain.getHeight(tp.x, tp.z), tp.z);
              }
              if (g.isCanalOpen()) g.toggleCanal();
              break;
            }
            case 'network': {
              for (const node of o.nodes ?? []) {
                const base = refPoint(node);
                const bx = base.x + node.dx;
                const bz = base.z + node.dz;
                const have = [...g.buildings.values()].some(
                  (b: any) =>
                    b.owner === 0 &&
                    b.kind === o.buildingKind &&
                    b.constructionComplete &&
                    !b.dead &&
                    Math.hypot(b.pos.x - bx, b.pos.z - bz) <= (o.radius ?? 12),
                );
                if (!have) g.spawnScriptedBuilding(o.buildingKind, 0, bx, bz);
              }
              break;
            }
            case 'reach_era':
              g.players[0].era = Math.max(g.players[0].era, o.era ?? 0);
              break;
            case 'starve':
              // The harness takes every pack train on its road.
              for (const u of [...g.units.values()] as any[])
                if (o.siege?.carriers.some((c: any) => c.tag === u.tag)) g.dismissUnit(u.id);
              break;
            case 'destroy':
            case 'eliminate_all':
              for (const u of g.units.values()) {
                if (u.owner !== 0 && !u.dead && (!o.entityTag || u.tag === o.entityTag)) u.die();
              }
              for (const b of g.buildings.values()) {
                if (b.owner !== 0 && !b.dead && (!o.entityTag || b.tag === o.entityTag)) b.die();
              }
              break;
            case 'inspect': {
              if (o.pos) {
                const base = refPoint(o.pos!);
                const tp = { x: base.x + o.pos.dx, z: base.z + o.pos.dz };
                const u = [...g.units.values()].find((unit: any) => unit.owner === 0 && !unit.dead) as any;
                if (u) u.pos.set(tp.x, g.terrain.getHeight(tp.x, tp.z), tp.z);
              }
              for (const id of o.heritageIds ?? []) {
                // A gated tour needs a unit at each monument before the card is registered.
                if (o.inspectRadius) {
                  const proxy = g.siteDef?.heritageProxies.find((p: any) => p.id === id);
                  const u = [...g.units.values()].find((unit: any) => unit.owner === 0 && !unit.dead) as any;
                  if (proxy && u) {
                    const x = proxy.x + proxy.w / 2 + 4;
                    u.pos.set(x, g.terrain.getHeight(x, proxy.z), proxy.z);
                  }
                }
                g.visitHeritage(id);
              }
              break;
            }
            case 'reach': {
              if (!o.pos) break;
              const base = refPoint(o.pos!);
              const tp = { x: base.x + o.pos.dx, z: base.z + o.pos.dz };
              // Several places to clear at once (Concepción's four street mouths) are taken one after another.
              if (o.clearEnemies && !o.entityTag) {
                const open = def.objectives.filter(
                  (k: any) =>
                    k.kind === 'reach' && k.clearEnemies && !k.entityTag && m.getObjectiveState(k.id) === 'activo',
                );
                if (open[0] !== o) break;
                // Men put back on the spot at every step never get to fight: the harness clears the ring for them.
                clearRing(o, tp);
              }
              for (const u of g.units.values()) {
                if (u.owner === 0 && !u.dead && (o.entityTag ? u.tag === o.entityTag : !protectedTags.has(u.tag))) {
                  u.pos.set(tp.x, g.terrain.getHeight(tp.x, tp.z), tp.z);
                }
              }
              // A named leader goes alone: his army has cleared the place first.
              if (o.clearEnemies && o.entityTag) clearRing(o, tp);
              break;
            }
            case 'hold': {
              // A workshop turn (Moche's ceramic batch) has no ground to hold: the finished workshop works
              // it, and the player's part is keeping its food and materials in store.
              if (!o.pos && o.workAt && o.consume) {
                const stock = g.players[0].resources;
                if (stock[o.consume.resource] < 400) stock[o.consume.resource] = 400;
                for (const [material, need] of Object.entries(o.consume.materials ?? {})) {
                  if (stock[material] < (need as number)) stock[material] = need as number;
                }
                // No build objective asks for the metal workshop: the player raises it for the turn.
                const kind = o.workAt.buildingKind;
                const standing = [...g.buildings.values()].some(
                  (b: any) => b.owner === 0 && !b.dead && b.kind === kind && b.constructionComplete,
                );
                if (!standing) {
                  const c = centerOf(0);
                  const spot = g.findFreeSpot(c.x + 12, c.z + 12, 4);
                  const shop = spot && g.spawnScriptedBuilding(kind, 0, spot.x, spot.z);
                  if (shop && !shop.constructionComplete) shop.addBuildProgress?.(99999);
                }
              }
              if (!o.pos) break;
              const base = refPoint(o.pos!);
              const tp = { x: base.x + o.pos.dx, z: base.z + o.pos.dz };
              // A hold can require a cohort (Lima's siege needs 6 units), not just one.
              const holders = [...g.units.values()]
                .filter(
                  (unit: any) =>
                    unit.owner === 0 &&
                    !unit.dead &&
                    // Men who have left the player's hands (m7's deserters) hold nothing for him.
                    !unit.bystander &&
                    !claimed.has(unit.id) &&
                    (o.entityTag ? unit.tag === o.entityTag : !protectedTags.has(unit.tag)) &&
                    (!o.unitKind || unit.kind === o.unitKind) &&
                    (!o.crewTag || unit.tag === o.crewTag) &&
                    (!o.fighters || (unit.kind !== 'worker' && unit.kind !== 'scout')),
                )
                // A muster that asks for a share of the army (`crewShare`) gets that share and no more: with all of
                // it, another hold open at once found nobody left and raised eight new men at every step.
                .filter(
                  (_: any, i: number, all: any[]) =>
                    i < Math.max(1, o.minUnits ?? 1, Math.ceil(all.length * (o.crewShare ?? 0))),
                ) as any[];
              for (const u of holders) claimed.add(u.id);
              // A hold that asks for a cohort (Moche's five-worker temple turn, Wari's caravan) gets the
              // missing units, as the player would bring or train them.
              const need = Math.max(1, o.minUnits ?? 1);
              if (o.unitKind) {
                while (holders.length < need) holders.push(g.spawnScriptedUnit(o.unitKind, 0, tp.x, tp.z));
              }
              if (o.fighters) while (holders.length < need) holders.push(g.spawnScriptedUnit('soldier', 0, tp.x, tp.z));
              for (const u of holders) u.pos.set(tp.x, g.terrain.getHeight(tp.x, tp.z), tp.z);
              // A named lead goes in person, even when the mission also protects them (Ayar Manco's trace).
              if (o.leadTag) {
                const lead = [...g.units.values()].find(
                  (unit: any) => unit.owner === 0 && !unit.dead && unit.tag === o.leadTag,
                ) as any;
                if (lead) lead.pos.set(tp.x, g.terrain.getHeight(tp.x, tp.z), tp.z);
              }
              // A rite needs its leader too (Chavín's priest in the Lanzón gallery).
              if (o.leadKind) {
                const lead =
                  ([...g.units.values()].find(
                    (unit: any) => unit.owner === 0 && !unit.dead && unit.kind === o.leadKind,
                  ) as any) ?? g.spawnScriptedUnit(o.leadKind, 0, tp.x, tp.z);
                if (lead) lead.pos.set(tp.x, g.terrain.getHeight(tp.x, tp.z), tp.z);
              }
              // A named captain posts his men himself (the Guerra Civil's flanks): the hold waits for him.
              if (o.leadTag) {
                const lead = [...g.units.values()].find(
                  (unit: any) => unit.owner === 0 && !unit.dead && unit.tag === o.leadTag,
                ) as any;
                if (lead) lead.pos.set(tp.x, g.terrain.getHeight(tp.x, tp.z), tp.z);
              }
              // A contested hold (m6's bank, Tarapacá's ridge) needs its ring cleared.
              if (o.clearEnemies) clearRing(o, tp);
              // A work turn eats from the stores (Caral's crews, Chavín's pilgrims, Wari's enclave): keep them
              // stocked and raise the store it draws from, as the player would.
              if (o.consume) {
                const res = o.consume.resource;
                if (g.players[0].resources[res] < 400) g.players[0].resources[res] = 400;
                // The turn lays stone/wood from the same store: keep each material at its total.
                for (const [material, need] of Object.entries(o.consume.materials ?? {})) {
                  if (g.players[0].resources[material] < (need as number))
                    g.players[0].resources[material] = need as number;
                }
                const store = o.consume.store;
                if (
                  store &&
                  ![...g.buildings.values()].some(
                    (b: any) => b.owner === 0 && !b.dead && b.kind === store && b.constructionComplete,
                  )
                ) {
                  // Beside the plaza, or by the base when the terrace keep-out leaves no free ground there.
                  const c = centerOf(0);
                  const spot = g.findFreeSpot(tp.x - 14, tp.z + 14, 4) ?? g.findFreeSpot(c.x + 12, c.z + 12, 4);
                  const store0 = spot && g.spawnScriptedBuilding(store, 0, spot.x, spot.z);
                  if (store0 && !store0.constructionComplete) store0.addBuildProgress?.(99999);
                }
              }
              break;
            }
            case 'build': {
              const need = o.count ?? 1;
              // a location-scoped build must stand at the target point
              let bx: number;
              let bz: number;
              if (o.pos) {
                const base = refPoint(o.pos!);
                bx = base.x + o.pos.dx;
                bz = base.z + o.pos.dz;
              } else {
                const c = centerOf(0);
                bx = c.x + 6;
                bz = c.z + 6;
              }
              // A `newOnly` goal counts what is raised after it activates, so the harness raises its
              // full count instead of mistaking an older building in the ring for the new one.
              const have = o.newOnly
                ? 0
                : [...g.buildings.values()].filter(
                    (b: any) =>
                      b.owner === 0 &&
                      b.kind === o.buildingKind &&
                      b.constructionComplete &&
                      !b.dead &&
                      (!o.pos || Math.hypot(b.pos.x - bx, b.pos.z - bz) <= (o.radius ?? 12)),
                  ).length;
              // A grid of 2 m cells round the target, so a long count (m5's sixteen pirca segments) stays in the ring.
              const side = Math.ceil(Math.sqrt(need));
              for (let k = have; k < need; k++) {
                const ox = ((k % side) - (side - 1) / 2) * 2;
                const oz = (Math.floor(k / side) - (side - 1) / 2) * 2;
                g.spawnScriptedBuilding(o.buildingKind, 0, bx + ox, bz + oz);
              }
              break;
            }
            case 'city': {
              // The evaluator only: the houses, goods and mood a player grows (the playtest plays them for real).
              const c = centerOf(0);
              for (let k = 0; k < 40 && m.city.families() < (o.city?.families ?? 0); k++)
                g.spawnScriptedBuilding('house', 0, c.x + 8 + (k % 8) * 3, c.z + 8 + Math.floor(k / 8) * 3);
              for (const [good, n] of Object.entries(o.city?.goods ?? {})) m.city.goods.set(good, n);
              m.city.wellbeing = 100;
              if (o.city?.homes) {
                const { level, count } = o.city.homes;
                for (const b of [...m.city.homes.dwellings()].slice(0, count))
                  m.city.homes.homes.set(b.id, { level, growth: 0, lapse: 0 });
              }
              // Chavín's groups received and Wari's bonds with the centres that stand.
              m.city.guests.hosted = Math.max(m.city.guests.hosted, o.city?.hosted ?? 0);
              const bonds = m.city.provinces?.bonds as Map<string, number> | undefined;
              for (const id of o.city?.provinces ? [...(bonds?.keys() ?? [])] : []) bonds!.set(id, 100);
              break;
            }
            case 'research':
              if (o.tech) g.players[0].techs.add(o.tech);
              break;
            case 'sway': // optional everywhere
            case 'survive':
            case 'defend':
            case 'protect':
            case 'wait':
              // `wait` is a beat measured by the mission clock; the fixed-step loop below completes it.
              break; // satisfied by the clock / staying alive
            default:
              throw new Error(`unsupported objective kind in ${def.id}: ${o.kind}`);
          }
        }

        g.update(dt, t);
        t += dt;
      }
      const states = Object.fromEntries(def.objectives.map((o: any) => [o.id, m.getObjectiveState(o.id)]));
      return { noMission: false, won: m.won as boolean | null, states };
    });
    expect(out.noMission, `${mis.id} has no mission`).toBe(false);
    expect(out.won, `${mis.id} did not reach victory: ${JSON.stringify((out as any).states)}`).toBe(true);
    expect(errors).toEqual([]);
  });
}
