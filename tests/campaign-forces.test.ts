import { describe, expect, it } from 'vitest';
import { setAutoStart } from '../src/core/Game';
import { BuildingKind, UnitKind } from '../src/core/types';
import { MISSIONS } from '../src/campaign/defs/campaign';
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
  'm_miraflores',
  'm_brena',
  'm_junta_cusco',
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
    // The howitzer's 56 m, area shells one-shot the 60 s infantry hold; the battery is out of the assault
    // and stays a player asset (Arica precedent).
    const brena = MISSIONS.find((m) => m.id === 'm_brena')!;
    const waves = brena.triggers.flatMap((t) => t.effects).filter((e) => e.type === 'wave');
    const artillery = waves.flatMap((w) => w.units).filter((u) => u.kind === UnitKind.ARTILLERY);
    expect(artillery).toHaveLength(0);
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

  it('ends a retreat whose required build goal has no camp and no worker', () => {
    const game = headlessMission('m_miraflores');
    try {
      for (const b of [...game.buildings.values()]) if (b.owner === 0) game.buildings.delete(b.id);
      for (const u of [...game.units.values()]) if (u.owner === 0 && u.kind === UnitKind.WORKER) u.dead = true;
      game.update(1 / 60, 0);
      // Cáceres is still alive, but the redoubts can no longer be raised: no dead end disguised as a retreat.
      expect(game.mission.ended, 'an impossible build goal never ends the retreat').toBe(true);
      expect(game.mission.won).toBe(false);
    } finally {
      game.destroy();
      setAutoStart(true);
    }
  });

  it('keeps the Miraflores assault infantry-only and the line at six', () => {
    // The siege battery one-shots the reservist line; the hold's core is six after the real-order pass.
    const miraflores = MISSIONS.find((m) => m.id === 'm_miraflores')!;
    const waves = miraflores.triggers.flatMap((t) => t.effects).filter((e) => e.type === 'wave');
    const artillery = waves.flatMap((w) => w.units).filter((u) => u.kind === UnitKind.ARTILLERY);
    expect(artillery).toHaveLength(0);
    expect(miraflores.objectives.find((o) => o.id === 'a3_linea')!.minUnits).toBe(6);
  });

  it('keeps a documented scripted defence without an enemy economy', () => {
    const m9 = MISSIONS.find((m) => m.id === 'm9_guerra_pacifico')!;
    // Its dossier says the enemy runs no economy; the pressure is the authored bombardment and assault.
    expect(m9.enemy.economy).toBe(false);
    expect(m9.enemy.attacks).toBe(false);
    // The Chilean camp is a staging area, not a town, and the garrison holds instead of chasing.
    expect(m9.start?.enemyBase).toBe(false);
    const units = m9.start?.units ?? [];
    expect(units.filter((u) => u.kind !== UnitKind.WORKER).every((u) => u.stance === 'defensivo')).toBe(true);
    const waves = m9.triggers.filter((t) => t.effects.some((e) => e.type === 'wave'));
    const sizes = waves.flatMap((t) =>
      t.effects.filter((e) => e.type === 'wave').map((e) => e.units.reduce((sum, u) => sum + u.count, 0)),
    );
    // The reserve (first in the trigger list), the bombardment's column and the two columns of the assault.
    expect(sizes).toEqual([12, 12, 12, 8]);
  });

  it('pins Arica’s lines to the ground and sends its waves at them', () => {
    const m9 = MISSIONS.find((m) => m.id === 'm9_guerra_pacifico')!;
    const game = headlessMission(m9.id);
    try {
      const holds = m9.objectives.filter((o) => o.kind === 'hold' && o.pos);
      expect(holds.map((o) => o.id)).toEqual(['a1_minas', 'a1_fuertes', 'a2_bombardeo', 'a3_parapeto', 'a4_asalto']);
      // The two lines the garrison holds; the work turns stand behind their parapets.
      const lines = holds.filter((o) => o.id === 'a2_bombardeo' || o.id === 'a4_asalto');
      const before = lines.map((o) => game.resolveMissionPoint(o.pos!));
      // The Lautaro's column goes for the beach forts, here the protected port fort.
      const fort = [...game.buildings.values()].find((b) => b.owner === 0 && b.kind === BuildingKind.FORTRESS)!;
      const defended = [...before, { x: fort.pos.x, z: fort.pos.z }];
      // The bombardment can raze the town; a line anchored on the centre would move with the rubble.
      for (const b of [...game.buildings.values()]) if (b.owner === 0) game.buildings.delete(b.id);
      lines.forEach((o, i) => expect(game.resolveMissionPoint(o.pos!)).toEqual(before[i]));

      const waves = m9.triggers.flatMap((t) => t.effects).filter((e) => e.type === 'wave');
      // The bombardment's column, the two of the assault and the reserve that follows them up the Morro.
      expect(waves.length).toBe(4);
      for (const wave of waves) {
        // Each column attacks a defended line, not the town behind it.
        const target = game.resolveMissionPoint((wave.target ?? wave.pos)!);
        const nearest = Math.min(...defended.map((p) => Math.hypot(p.x - target.x, p.z - target.z)));
        expect(nearest, 'a wave aims at the town instead of a defended line or the port fort').toBeLessThan(6);
        // It enters on the landward side, clear of the ground it attacks (the contract only guarantees the
        // radius; a column could still appear inside the town and march out). The main assault came from
        // the east (Azapa), a smaller column down the coast from the north; none from the sea or the Morro.
        const entry = game.resolveMissionPoint((wave.spawn ?? wave.pos)!);
        const toLine = Math.min(...before.map((p) => Math.hypot(p.x - entry.x, p.z - entry.z)));
        expect(toLine, 'a wave spawns inside the defended ground').toBeGreaterThan(20);
        const port = game.playerCenter(0);
        expect(
          entry.x > port.x + 20 || entry.z < port.z - 20,
          'a wave enters from the sea or the Morro side instead of the east or the north',
        ).toBe(true);
        // A 56 m gun against 13 m weapons removes the garrison before it can fight; the bombardment is told.
        expect(wave.units.map((u) => u.kind)).not.toContain(UnitKind.ARTILLERY);
      }
    } finally {
      game.destroy();
      setAutoStart(true);
    }
  });

  it('lets a scripted battle disable both seats and skip the opening resource ring', () => {
    // Tarapacá keeps no generic base or opening crew: only its authored headquarters, the oasis's chacras and
    // the army's train.
    const game = headlessMission('m_tarapaca');
    try {
      expect(game.startBaseFor(0)).toBe(false);
      expect(game.startBaseFor(1)).toBe(false);
      expect(game.openingUnitsFor(0)).toBe(false);
      expect(game.openingUnitsFor(1)).toBe(false);
      const workers = [...game.units.values()].filter((u) => u.owner === 0 && !u.dead && u.kind === UnitKind.WORKER);
      expect(workers).toHaveLength(6);
      expect([...game.buildings.values()].map((b) => `${b.owner}:${b.kind}:${b.tag ?? ''}`)).toEqual([
        '0:center:cuartel_tarapaca',
        '0:farm:chacra',
        '0:farm:chacra',
      ]);
      expect(game.players[0].resources).toEqual({ food: 60, wood: 0, silver: 0, stone: 0 });
    } finally {
      game.destroy();
      setAutoStart(true);
    }
  });
});
