import { describe, expect, it } from 'vitest';
import { setAutoStart } from '../src/core/Game';
import { BuildingKind, UnitKind } from '../src/core/types';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { ARICA_PLACES } from '../src/model/defs/aricaPlaza';
import { headlessMission } from './headless';

/**
 * Missions whose enemy is a scripted force or a garrison that keeps a town: they keep their centre and
 * houses but must not run the generic peasant economy (no opening crew, sawmill or mill). Tambotoco stays out because its
 * third-act test measures the AI's units against the player's hold; base-less battles (Tarapacá, Arica, the
 * civil war's two days at Huanacu-pampa and the ravine) are out because they have no centre or houses to keep and are pinned by their own tests; m_lima (the
 * 1535 besieging camp) is the deliberate control that keeps its economy.
 */
const SCRIPTED_ENEMY = [
  'm3_moche_recuay',
  'm5_yahuar_pampa',
  'm6_chimu_inca',
  'm_cusco_1536',
  'm_vilcabamba',
  'm_real_felipe',
  'm_lima_1821',
  'm8_independencia',
] as const;

describe('campaign force contract', () => {
  it("leaves room to train over every mission's starting army", () => {
    // The period battles doubled the garrisons; a roster that fills the cap to the last man (Moche, Arica)
    // left the barracks unable to queue anyone.
    for (const def of MISSIONS) {
      if (!def.start.units?.length) continue;
      const game = headlessMission(def.id);
      try {
        const p = game.players[0];
        expect(p.populationCap - p.populationUsed, def.id).toBeGreaterThan(0);
      } finally {
        game.destroy();
        setAutoStart(true);
      }
    }
  }, 20_000);

  it('never gives a base-less party the generic four workers and scout', () => {
    const game = headlessMission('m_tambotoco');
    try {
      expect(game.startBaseFor(0)).toBe(false);
      expect(game.openingUnitsFor(0), 'opening units default to the seat base flag').toBe(false);
      // The valley ayllus are a scripted garrison: no skirmish town, no peasant crew.
      expect(game.startBaseFor(1)).toBe(false);
      expect(game.openingUnitsFor(1)).toBe(false);
      const workers = [...game.units.values()].filter((u) => u.owner === 0 && !u.dead && u.kind === UnitKind.WORKER);
      // Tambotoco's authored party is eight workers, not eight plus the generic four.
      expect(workers).toHaveLength(8);
      const playerBuildings = [...game.buildings.values()].filter((b) => b.owner === 0 && !b.dead);
      expect(playerBuildings).toHaveLength(0);
    } finally {
      game.destroy();
      setAutoStart(true);
    }
  });

  it('anchors the opening frame on the army, not on the base', () => {
    // The four missions whose troops stood in a corner: the army is well away from the centre building.
    for (const id of ['m_lima', 'm_lima_1821', 'm_real_felipe', 'm_cusco_1536']) {
      const game = headlessMission(id);
      try {
        const focus = game.seatFocus(0);
        const base = game.playerCenter(0);
        expect(Math.hypot(focus.x - base.x, focus.z - base.z), `${id} frames the base`).toBeGreaterThan(3);
      } finally {
        game.destroy();
        setAutoStart(true);
      }
    }
    // The landmark missions keep their army on the authored opening, so the cave/huaca still frames the shot.
    for (const id of ['m1_caral', 'm_tambotoco', 'm_tarapaca']) {
      const game = headlessMission(id);
      try {
        const focus = game.seatFocus(0);
        const size = game.settings.mapSize;
        const opening = game.missionLayout!.opening!;
        const distance = Math.hypot(focus.x - opening.x * size, focus.z - opening.z * size);
        expect(distance, `${id} would lose its landmark frame`).toBeLessThanOrEqual(20);
      } finally {
        game.destroy();
        setAutoStart(true);
      }
    }
  });

  it('starts a mission without an enemy economy with no peasant crew', () => {
    for (const id of SCRIPTED_ENEMY) {
      const game = headlessMission(id);
      try {
        const crew = (kind: UnitKind) =>
          [...game.units.values()].filter((u) => u.owner === 1 && !u.dead && u.kind === kind);
        expect(crew(UnitKind.WORKER), `${id} still fields the generic enemy crew`).toHaveLength(0);
        expect(crew(UnitKind.SCOUT), `${id} still fields the generic enemy scout`).toHaveLength(0);
        const def = MISSIONS.find((m) => m.id === id)!;
        expect(def.enemy.economy, `${id} runs a generic enemy economy`).toBe(false);
        // Chimú and Cusco 1536 must not let launchAttack override their held garrisons. Moche keeps its
        // camp without an AI offensive: its Recuay frontier is an optional authored episode.
        // Yahuar Pampa's columns are authored waves, so its Act I works and the Act IV rebuild are not raided.
        expect(def.enemy.attacks, `${id} must hold its garrison`).toBe(false);
        const centre = [...game.buildings.values()].find((b) => b.owner === 1 && b.kind === BuildingKind.CENTER);
        expect(centre, `${id} lost the enemy town it keeps around the scripted force`).toBeDefined();
        expect(centre!.dead).toBeFalsy();
        const houses = [...game.buildings.values()].filter(
          (b) => b.owner === 1 && !b.dead && b.kind === BuildingKind.HOUSE,
        );
        expect(houses.length, `${id} lost the houses it keeps around the scripted force`).toBeGreaterThan(0);
      } finally {
        game.destroy();
        setAutoStart(true);
      }
    }
    // A besieging army keeps its own economy: the Lima camp feeds the siege.
    const town = headlessMission('m_lima');
    try {
      expect([...town.units.values()].some((u) => u.owner === 1 && u.kind === UnitKind.WORKER)).toBe(true);
      expect(MISSIONS.find((m) => m.id === 'm_lima')!.enemy.economy).not.toBe(false);
      // A minute later the camp has hired past its five opening crew: with `economy: false` those five
      // would survive unchanged, so this is what proves the hunger of a besieging army.
      // The camp's opening force is authored; only what it trains later must fit the roster.
      const opened = new Set([...town.units.values()].filter((u) => u.owner === 1).map((u) => u.kind));
      const opening = [...town.units.values()].filter(
        (u) => u.owner === 1 && !u.dead && (u.kind === UnitKind.WORKER || u.kind === UnitKind.SCOUT),
      ).length;
      for (let i = 0; i < 60 * 60; i++) town.update(1 / 60, i / 60);
      const crew = [...town.units.values()].filter(
        (u) => u.owner === 1 && !u.dead && (u.kind === UnitKind.WORKER || u.kind === UnitKind.SCOUT),
      );
      expect(crew.length, 'the Lima camp stopped hiring').toBeGreaterThan(opening);
      // …but as an Andean army of 1536: no stable, workshop or arquebusiers, whatever it can afford.
      for (let i = 0; i < 6 * 60 * 60; i++) town.update(1 / 60, i / 60);
      const roster = MISSIONS.find((m) => m.id === 'm_lima')!.enemy.roster!;
      for (const b of town.buildings.values()) {
        if (b.owner !== 1 || b.kind === BuildingKind.CENTER) continue;
        expect(roster.buildings, `Quizu's camp raised a ${b.kind}`).toContain(b.kind);
      }
      for (const u of town.units.values()) {
        if (u.owner !== 1 || opened.has(u.kind)) continue;
        expect(roster.units, `Quizu's camp trained a ${u.kind}`).toContain(u.kind);
      }
      expect(town.players[1].techs.size, "Quizu's camp researched").toBe(0);
    } finally {
      town.destroy();
      setAutoStart(true);
    }
  }, 90_000); // a headless minute over every mission; the shared runner is slow

  it('keeps the enemy from hiring or building once the economy is off', () => {
    // The AI's first sawmill lands within a second of a revert, so a minute is long enough to falsify the
    // `economy: false` flag; the mill at ~203 s would never be reached because construction already ran.
    for (const id of SCRIPTED_ENEMY) {
      const game = headlessMission(id);
      try {
        for (let i = 0; i < 60 * 60; i++) game.update(1 / 60, i / 60);
        const enemy = [...game.units.values()].filter((u) => u.owner === 1 && !u.dead);
        expect(
          enemy.filter((u) => u.kind === UnitKind.WORKER),
          `${id} grew a peasant crew`,
        ).toHaveLength(0);
        expect(
          enemy.filter((u) => u.kind === UnitKind.SCOUT),
          `${id} grew a scout`,
        ).toHaveLength(0);
        const industry = [...game.buildings.values()].filter(
          (b) => b.owner === 1 && !b.dead && (b.kind === BuildingKind.SAWMILL || b.kind === BuildingKind.MILL),
        );
        expect(industry, `${id} built a sawmill or mill`).toHaveLength(0);
        const standing = [...game.buildings.values()].filter((b) => b.owner === 1 && !b.dead);
        expect(
          standing.some((b) => b.kind === BuildingKind.CENTER),
          `${id} lost its centre`,
        ).toBe(true);
        expect(
          standing.some((b) => b.kind === BuildingKind.HOUSE),
          `${id} lost its houses`,
        ).toBe(true);
      } finally {
        game.destroy();
        setAutoStart(true);
      }
    }
  }, 90_000); // 60 s of simulation over twelve missions; 30 s timed out on a loaded CI runner.

  it('keeps a scripted garrison at its post', () => {
    // `reinforce` defaults to an attack-move on the player's camp (a relief column); a garrison has to say
    // `objective: 'position'`, or it walks off and leaves the city it was meant to hold. Headless has no
    // site geometry, so this pins the order; the authored post and its clearance are exercised by the
    // canal/surrender spec and the real-order playtest.
    for (const id of ['m5_yahuar_pampa', 'm6_chimu_inca']) {
      const game = headlessMission(id);
      try {
        for (let i = 0; i < 2 * 60; i++) game.update(1 / 60, i / 60);
        const guards = [...game.units.values()].filter(
          (u) => u.owner === 1 && !u.dead && u.kind !== UnitKind.WORKER && u.kind !== UnitKind.SCOUT,
        );
        expect(guards.length, `${id} opens without a scripted garrison`).toBeGreaterThan(0);
        const posts = new Map(guards.map((guard) => [guard.id, { x: guard.pos.x, z: guard.pos.z }]));
        for (let i = 0; i < 60 * 60; i++) game.update(1 / 60, i / 60);
        for (const guard of guards) {
          const post = posts.get(guard.id)!;
          const distance = Math.hypot(guard.pos.x - post.x, guard.pos.z - post.z);
          expect(distance, `${id} guard ${guard.id} abandoned its post`).toBeLessThanOrEqual(24);
        }
      } finally {
        game.destroy();
        setAutoStart(true);
      }
    }
  }, 30_000); // 62 s of simulation over three missions (~2.2 s locally); the default 5 s is too tight on CI.

  it('keeps the Concepción assault infantry-only', () => {
    // Cáceres's two mountain guns stay with him in the south, and fire when he says so.
    const brena = MISSIONS.find((m) => m.id === 'm_brena')!;
    const guns = (list: typeof brena.triggers) =>
      list
        .flatMap((t) => t.effects)
        .flatMap((e) => (e.type === 'wave' ? e.units : []))
        .filter((u) => u.kind === UnitKind.ARTILLERY);
    expect(guns(brena.triggers.filter((t) => t.id === 't_acto4'))).toHaveLength(0);
    expect(guns(brena.triggers).map((u) => u.tag)).toEqual(['piezas', 'piezas']);
    expect(brena.bystanders).toContainEqual({ tag: 'piezas' });
  });

  it('ends a mission whose army is gone and nothing can train another', () => {
    const game = headlessMission('m3_moche_recuay');
    try {
      const house =
        [...game.buildings.values()].find((b) => b.owner === 0 && b.kind === BuildingKind.HOUSE) ??
        game.spawnScriptedBuilding(BuildingKind.HOUSE, 0, 120, 120);
      for (const b of [...game.buildings.values()]) if (b.owner === 0 && b.id !== house.id) game.buildings.delete(b.id);
      for (const u of [...game.units.values()]) if (u.owner === 0) game.units.delete(u.id);
      game.update(1 / 60, 0);
      // A standing house cannot rebuild the army: without units or a training building the mission is lost.
      expect(game.mission.ended, 'a house without an army must end the mission').toBe(true);
      expect(game.mission.won).toBe(false);
    } finally {
      game.destroy();
      setAutoStart(true);
    }
  });

  it('does not take a training building whose roster is barred in this period for an army', () => {
    const game = headlessMission('m3_moche_recuay');
    try {
      for (const b of [...game.buildings.values()]) if (b.owner === 0) game.buildings.delete(b.id);
      // The workshop is not buildable in this era; it is here to pin the predicate: its whole roster is
      // post-1532, so it is not a production path in the Moche period.
      game.spawnScriptedBuilding(BuildingKind.FACTORY, 0, 120, 120);
      for (const u of [...game.units.values()]) if (u.owner === 0) game.units.delete(u.id);
      game.update(1 / 60, 0);
      expect(game.mission.ended, 'a period-locked workshop cannot rebuild the army').toBe(true);
      expect(game.mission.won).toBe(false);
    } finally {
      game.destroy();
      setAutoStart(true);
    }
  });

  it('does not take a market for an army', () => {
    const game = headlessMission('m3_moche_recuay');
    try {
      for (const b of [...game.buildings.values()]) if (b.owner === 0) game.buildings.delete(b.id);
      // A caravan can trade but not gather or fight: the party is still gone.
      game.spawnScriptedBuilding(BuildingKind.MARKET, 0, 120, 120);
      for (const u of [...game.units.values()]) if (u.owner === 0) game.units.delete(u.id);
      game.update(1 / 60, 0);
      expect(game.mission.ended, 'a market alone can never rebuild the army').toBe(true);
      expect(game.mission.won).toBe(false);
    } finally {
      game.destroy();
      setAutoStart(true);
    }
  });

  it('keeps a mission alive while a building can still train', () => {
    const game = headlessMission('m3_moche_recuay');
    try {
      const center = [...game.buildings.values()].find((b) => b.owner === 0 && b.kind === BuildingKind.CENTER)!;
      for (const b of [...game.buildings.values()])
        if (b.owner === 0 && b.id !== center.id) game.buildings.delete(b.id);
      for (const u of [...game.units.values()]) if (u.owner === 0) game.units.delete(u.id);
      game.update(1 / 60, 0);
      expect(game.mission.ended, 'a centre can still train the next worker').toBe(false);
    } finally {
      game.destroy();
      setAutoStart(true);
    }
  });

  it('lets a withdrawal survive a lost camp while it has units', () => {
    const game = headlessMission('m_vilcabamba');
    try {
      for (const b of [...game.buildings.values()]) if (b.owner === 0) game.buildings.delete(b.id);
      game.update(1 / 60, 0);
      // The historical outcome is a retreat: the baggage train is not the court.
      expect(game.mission.ended, 'a lost camp alone ends the withdrawal').toBe(false);
    } finally {
      game.destroy();
      setAutoStart(true);
    }
  });

  it('ends a retreat once too few men are left to hold, whoever the script could still send', () => {
    const game = headlessMission('m_miraflores');
    try {
      const m = game.mission as any;
      for (const o of m.def.objectives) m.objState.set(o.id, 'completed');
      // The flag is still behind redoubt 2: its bearer is one man, not the five the rearguard needs.
      m.objState.set('a5_bandera', 'activo');
      m.objState.set('a5_cubrir', 'activo');
      for (const tr of m.def.triggers) if (tr.id !== 't_bandera') m.fired.add(tr.id);
      for (const u of [...game.units.values()]) if (u.owner === 0 && u.tag !== 'caceres') u.dead = true;
      game.update(1 / 60, 0);
      expect(game.mission.ended, 'a lone bearer keeps a lost line alive').toBe(true);
      expect(game.mission.won).toBe(false);
    } finally {
      game.destroy();
      setAutoStart(true);
    }
  });

  it('keeps a documented scripted defence without an enemy economy', () => {
    const m9 = MISSIONS.find((m) => m.id === 'm9_guerra_pacifico')!;
    expect([m9.enemy.economy, m9.enemy.attacks, m9.start?.enemyBase]).toEqual([false, false, false]);
    // The seventh division holds its forts instead of chasing.
    const seventh = (m9.start?.units ?? []).filter((u) => u.tag !== 'bolognesi');
    expect(seventh.every((u) => u.stance === 'defensivo')).toBe(true);
    expect(seventh.reduce((sum, u) => sum + (u.count ?? 1), 0)).toBe(25);
    // Each regiment comes in once, by either way of the night: sixteen on the Ciudadela and fifteen on the Este.
    for (const id of ['t_acto3_a2_norte', 't_acto3_a2_medio']) {
      const columns = m9.triggers
        .find((t) => t.id === id)!
        .effects.flatMap((e) => (e.type === 'wave' && e.owner !== 0 ? [e.units.reduce((n, u) => n + u.count, 0)] : []));
      expect(columns).toEqual([16, 15]);
    }
  });

  it('sends Arica’s columns from the land side, at a fort or at the Morro', () => {
    const m9 = MISSIONS.find((m) => m.id === 'm9_guerra_pacifico')!;
    const { ciudadela, este, cerroGordo, morro, sendero, subida, wateree } = ARICA_PLACES;
    const aims = [ciudadela, este, cerroGordo, morro, sendero, subida, wateree];
    let columns = 0;
    for (const effect of m9.triggers.flatMap((t) => t.effects)) {
      if (effect.type !== 'wave' || effect.owner === 0 || !effect.target) continue;
      columns++;
      const target = effect.target as { dx: number; dz: number };
      const entry = effect.spawn as { dx: number; dz: number };
      expect(Math.min(...aims.map((p) => Math.hypot(p.x - target.dx, p.z - target.dz)))).toBeLessThan(15);
      // Never out of the sea, nor from behind the summit.
      expect(entry.dx).toBeGreaterThan(125);
    }
    expect(columns).toBeGreaterThan(8);
  });

  it('lets a scripted battle disable both seats and skip the opening resource ring', () => {
    // Tarapacá is one day's battle: only the army and the quebrada's muleteers.
    const game = headlessMission('m_tarapaca');
    try {
      expect(game.startBaseFor(0)).toBe(false);
      expect(game.startBaseFor(1)).toBe(false);
      expect(game.openingUnitsFor(0)).toBe(false);
      expect(game.openingUnitsFor(1)).toBe(false);
      const workers = [...game.units.values()].filter((u) => u.owner === 0 && !u.dead && u.kind === UnitKind.WORKER);
      expect(workers).toHaveLength(5);
      expect(game.buildings.size).toBe(0);
      expect(game.players[0].resources).toEqual({ food: 0, wood: 0, silver: 1700, stone: 0 });
    } finally {
      game.destroy();
      setAutoStart(true);
    }
  });
});
