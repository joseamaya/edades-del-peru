import { describe, it, expect } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { EDUCATIONAL, PROLOGUE, getEducational } from '../src/campaign/defs/educational';
import { tutorialForMission } from '../src/campaign/defs/tutorials';
import { getPeriod } from '../src/model/defs/periods';
import { getCiv } from '../src/model/defs/civs';
import { BuildingKind, CivId, HistoricalPeriod, UnitKind } from '../src/core/types';
import { BUILDING_DEFS } from '../src/model/defs/buildings';
import { COLONIAL_COMPOSITION_SCALE } from '../src/model/defs/colonialSite';
import { UNIT_ARCHETYPES, unitTrainableInPeriod } from '../src/model/defs/units';
import { getTech, techAvailable } from '../src/model/defs/techs';

describe('campaign educational content', () => {
  it('the prologue is not empty', () => {
    expect(PROLOGUE.length).toBeGreaterThan(40);
  });

  it('mission ids are unique', () => {
    const ids = MISSIONS.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('gives every mission unique trigger ids', () => {
    // `Mission.evalTriggers` marks a trigger fired by id, so a repeated id silently disables the
    // second trigger: m_brena's rockfall consumed the act III activation and the mission stalled.
    for (const mis of MISSIONS) {
      const ids = mis.triggers.map((t) => t.id);
      expect(new Set(ids).size, `${mis.id} repeats a trigger id`).toBe(ids.length);
    }
  });

  it('every mission has educational content with cited sources', () => {
    for (const mis of MISSIONS) {
      const edu = getEducational(mis.id);
      expect(edu, `missing educational content for ${mis.id}`).toBeDefined();
      expect(edu!.context.length).toBeGreaterThan(20);
      expect(edu!.didYouKnow.length).toBeGreaterThan(10);
      expect(edu!.sources.length).toBeGreaterThan(0);
      for (const f of edu!.sources) expect(f.text.length).toBeGreaterThan(3);
    }
  });

  it('gives every campaign mission a closing epilogue', () => {
    for (const mis of MISSIONS) {
      const edu = getEducational(mis.id);
      expect(edu?.epilogue, `${mis.id} has no epilogue`).toBeTruthy();
      expect(edu!.epilogue!.length, `${mis.id} epilogue is too short`).toBeGreaterThan(80);
    }
  });

  it('there are no orphan educational entries', () => {
    for (const id of Object.keys(EDUCATIONAL)) {
      expect(
        MISSIONS.some((m) => m.id === id),
        `entry without a mission: ${id}`,
      ).toBe(true);
    }
  });

  it('every mission references a valid period and civilizations', () => {
    for (const mis of MISSIONS) {
      expect(getPeriod(mis.period), `invalid period in ${mis.id}`).toBeDefined();
      expect(getCiv(mis.playerCiv).id).toBe(mis.playerCiv);
      expect(getCiv(mis.enemyCiv).id).toBe(mis.enemyCiv);
    }
  });

  it('the first mission brings the guided tutorial', () => {
    expect(MISSIONS[0].tutorial).toBe(true);
  });

  it('the Caral model mission plays four acts, from Áspero to the sealing of the city', () => {
    const caral = MISSIONS.find((m) => m.id === 'm1_caral')!;
    const kinds = caral.objectives.map((o) => o.kind);
    expect(kinds).not.toContain('destroy');
    expect(kinds).not.toContain('survive');
    expect(caral.objectives.some((o) => o.buildingKind === BuildingKind.MARKET)).toBe(false);
    expect(caral.startingResources.silver).toBe(0);
    expect(caral.narrator).toBeTruthy();
    // m1 opens in Áspero, before its Huaca's enlargement; Caral Alto stays empty until the works.
    expect(caral.layout?.site?.phase).toBe('aspero');

    // Only the first goal is visible; every act unlocks the next one.
    const required = caral.objectives.filter((o) => !o.optional);
    expect(required[0]!.id).toBe('a1_pesca');
    expect(required[0]!.hidden).toBeFalsy();
    for (const o of required.slice(1)) expect(o.hidden, o.id).toBe(true);
    const activated = new Set(
      caral.triggers.flatMap((t) =>
        t.effects.flatMap((fx) => (fx.type === 'objective' && fx.state === 'activate' ? [fx.objectiveId] : [])),
      ),
    );
    // `awaitsCall` goals are started by the player from a field card (the works, the communal assembly).
    for (const o of caral.objectives.filter((objective) => objective.hidden && !objective.awaitsCall)) {
      expect(activated.has(o.id), `${o.id} is never activated`).toBe(true);
    }

    // Acts II-IV open with a chapter card; act III builds the Pyramid Mayor through its phases.
    const acts = caral.triggers.flatMap((t) => t.effects.filter((fx) => fx.type === 'act'));
    expect(acts.map((fx) => (fx.type === 'act' ? fx.kicker.split(' ·')[0] : ''))).toEqual([
      'Acto II',
      'Acto III',
      'Acto IV',
    ]);
    const phases = caral.triggers.flatMap((t) =>
      t.effects.flatMap((fx) => (fx.type === 'site_phase' ? [fx.phase] : [])),
    );
    // Act I raises the third platform of Áspero's Huaca ('terrace'), then act III the Pyramid Mayor.
    expect(phases).toEqual(['terrace', 'foundation', 'fill', 'finished', 'in_use', 'late', 'sealed']);
    // The monument is raised from the communal store's stock: no hand-over at the site. The one delivery is
    // Lurihuasi's optional barter, which gives cotton fibre back.
    const deliveries = caral.objectives.filter((o) => o.kind === 'deliver');
    expect(deliveries.map((o) => [o.id, o.heritageId, o.optional, o.returns])).toEqual([
      ['obj_lurihuasi', 'caral_lurihuasi', true, { wood: 40 }],
    ]);
    const starts = caral.objectives.filter((o) => o.startsAt);
    expect(starts.map((o) => [o.startsAt!.heritageId, o.requires])).toEqual([
      ['aspero_huaca_idolos', 'a1_huaca_acopio'],
      ['caral_pyramid_mayor', 'a3_acopio'],
      // After the Mayor, each smaller complex is its own turn, started from its card once the city is planned.
      ['caral_pyramid_central', 'a3_planificacion'],
      ['caral_pyramid_quarry', 'a3_planificacion'],
      ['caral_pyramid_lesser', 'a3_planificacion'],
      ['caral_pyramid_gallery', 'a3_planificacion'],
      ['caral_pyramid_huanca', 'a3_planificacion'],
    ]);
    expect(caral.objectives.find((o) => o.id === 'a3_obra_relleno')?.requires, 'no fill before shicras').toBe(
      'a3_shicras',
    );

    const edu = getEducational('m1_caral')!;
    expect(edu.briefing?.length).toBeGreaterThan(20);
    expect(edu.epilogue).toContain('Vichama');
    expect(edu.didYouKnow).toContain('posible quipu');
  });

  it('mission atmosphere overrides stay within the supported range', () => {
    for (const mis of MISSIONS) {
      const a = mis.atmosphere;
      if (!a) continue;
      if (a.fogDensity !== undefined) {
        expect(a.fogDensity, `${mis.id} fogDensity`).toBeGreaterThanOrEqual(0);
        expect(a.fogDensity, `${mis.id} fogDensity`).toBeLessThanOrEqual(0.005);
      }
      if (a.skyTint !== undefined) expect(a.skyTint, `${mis.id} skyTint`).toMatch(/^#[0-9a-f]{6}$/i);
      if (a.sunWarmth !== undefined) expect(a.sunWarmth, `${mis.id} sunWarmth`).toBeGreaterThan(0);
    }
  });

  it('the coetaneous missions are construction scenarios (no documented war)', () => {
    const peaceful = ['m1_caral', 'm2_chavin', 'm4_wari'];
    for (const id of peaceful) {
      const mis = MISSIONS.find((m) => m.id === id)!;
      expect(mis.enemy.active, `${id} has an active enemy`).toBe(false);
      // no marked rival base (the enemy was removed, not merely disabled)
      expect(mis.mark ?? [], `${id} still marks a rival`).toEqual([]);
      // no starting combat units
      for (const u of mis.start.units ?? []) expect(u.kind, `${id} starts with a combat unit`).toBe(UnitKind.WORKER);
      // no pre-spawned building that a `build` objective would auto-satisfy
      const preBuilt = (mis.start.buildings ?? []).map((b) => b.kind);
      for (const o of mis.objectives) {
        if (o.kind === 'build' && o.buildingKind) expect(preBuilt, `${id}/${o.id}`).not.toContain(o.buildingKind);
      }
      // no scripted combat waves; a reinforcement may only bring people who do not fight (Chavín's pilgrims)
      for (const t of mis.triggers) {
        for (const fx of t.effects) {
          expect(fx.type, `${id}/${t.id}`).not.toBe('wave');
          if (fx.type === 'reinforce') {
            expect(fx.owner, `${id}/${t.id} owner`).toBe(0);
            // Non-combat people only; the ritual specialist is Chavín's own abstraction.
            const allowed =
              id === 'm2_chavin'
                ? [UnitKind.WORKER, UnitKind.CARAVAN, UnitKind.PRIEST]
                : [UnitKind.WORKER, UnitKind.CARAVAN];
            for (const u of fx.units) expect(allowed, `${id}/${t.id}`).toContain(u.kind);
          }
        }
      }
      // non-combat objectives only, and it teaches building
      const nonCombat =
        id === 'm1_caral'
          ? ['gather', 'build', 'reach', 'hold', 'inspect', 'canal_open', 'deliver', 'research', 'wait']
          : [
              'gather',
              'build',
              'survive',
              'hold',
              'deliver',
              'network',
              'reach',
              'inspect',
              'research',
              'canal_open',
              'canal_closed',
              'supply',
            ];
      for (const o of mis.objectives) expect(nonCombat, `${id}/${o.id}`).toContain(o.kind);
      expect(
        mis.objectives.some((o) => o.kind === 'build'),
        `${id} teaches building`,
      ).toBe(true);
    }
  });

  it('uses varied mechanics, not only defend/survive/destroy', () => {
    const kinds = new Set<string>();
    for (const mis of MISSIONS) for (const o of mis.objectives) kinds.add(o.kind);
    // the campaign introduces exploration (reach) and settlement (build)
    expect(kinds.has('reach')).toBe(true);
    expect(kinds.has('build')).toBe(true);
    expect(kinds.size).toBeGreaterThanOrEqual(7);
  });

  it('a mission roster restriction only lists valid units and keeps workers', () => {
    const kinds = new Set<string>(Object.values(UnitKind));
    for (const mis of MISSIONS) {
      // An empty list is the explicit no-economy battle (Tarapacá), not a forgotten worker.
      if (!mis.allowedUnits || mis.allowedUnits.length === 0) continue;
      for (const u of mis.allowedUnits) expect(kinds.has(u), `${mis.id} allows unknown unit ${u}`).toBe(true);
      // A base-less opening (Tambotoco) starts with its workers but has no centre to train more.
      if (mis.start.base === false) {
        expect(
          mis.start.units?.some((u) => u.kind === UnitKind.WORKER),
          `${mis.id} starts without workers`,
        ).toBe(true);
        continue;
      }
      expect(mis.allowedUnits.includes(UnitKind.WORKER), `${mis.id} restriction excludes workers`).toBe(true);
    }
    // the naval mission has no siege train
    const naval = MISSIONS.find((m) => m.id === 'm9_guerra_pacifico')!;
    expect(naval.allowedUnits).toBeDefined();
    expect(naval.allowedUnits!.includes(UnitKind.ARTILLERY)).toBe(false);
  });

  it('fields post-1532 unique units in the independence and republic campaigns', () => {
    const m7 = MISSIONS.find((m) => m.id === 'm7_tupac_amaru')!;
    const m8 = MISSIONS.find((m) => m.id === 'm8_independencia')!;
    const m9 = MISSIONS.find((m) => m.id === 'm9_guerra_pacifico')!;
    const effectKinds = (mission: (typeof MISSIONS)[number], type: 'wave' | 'reinforce'): UnitKind[] =>
      mission.triggers.flatMap((t) => t.effects).flatMap((e) => (e.type === type ? e.units.map((u) => u.kind) : []));
    const waveKinds = (mission: (typeof MISSIONS)[number]): UnitKind[] => effectKinds(mission, 'wave');
    const reinforceKinds = (mission: (typeof MISSIONS)[number]): UnitKind[] => effectKinds(mission, 'reinforce');
    expect(reinforceKinds(m8)).toContain(UnitKind.PATRIOTA_MONTONERA);
    expect(m9.start.units?.some((u) => u.kind === UnitKind.REPUBLICA_DEFENSOR)).toBe(true);
    expect(m9.allowedUnits?.includes(UnitKind.REPUBLICA_DEFENSOR)).toBe(true);
    expect(waveKinds(m7)).toContain(UnitKind.REALISTA_DRAGON);
    expect(waveKinds(m8)).toContain(UnitKind.REALISTA_DRAGON);
    expect(waveKinds(m9)).toContain(UnitKind.CHILE_INFANTE);
  });

  it('keeps the Inca commanders and their ranged line documented', () => {
    for (const [id, tag] of [
      ['m5_yahuar_pampa', 'cusi_yupanqui'],
      ['m6_chimu_inca', 'tupac_yupanqui'],
    ] as const) {
      const mission = MISSIONS.find((m) => m.id === id)!;
      const commander = mission.start.units?.find((u) => u.tag === tag);
      expect(commander?.kind, `${id} commander`).toBe(UnitKind.INCA_WARRIOR);
      const kinds = mission.start.units?.map((u) => u.kind) ?? [];
      expect(kinds, `${id} bows`).not.toContain(UnitKind.RIFLEMAN);
      expect(kinds.filter((k) => k === UnitKind.INCA_SLINGER).length, `${id} slings`).toBeGreaterThan(0);
    }
  });

  it('keeps documented unique units available and named in chapter I-II campaign missions', () => {
    const cases: Array<[string, UnitKind, UnitKind?]> = [
      ['m3_moche_recuay', UnitKind.MOCHE_WARRIOR, UnitKind.RECUAY_WARRIOR],
      ['m5_yahuar_pampa', UnitKind.INCA_WARRIOR, UnitKind.CHANCA_WARRIOR],
      ['m6_chimu_inca', UnitKind.INCA_WARRIOR, UnitKind.CHIMU_FIXI],
      ['m6b_guerra_civil', UnitKind.INCA_WARRIOR, UnitKind.INCA_WARRIOR],
    ];
    for (const [id, playerUnit, enemyUnit] of cases) {
      const mis = MISSIONS.find((m) => m.id === id)!;
      const edu = getEducational(id);
      expect(mis.allowedUnits, `${id} player unique`).toContain(playerUnit);
      expect(unitTrainableInPeriod(playerUnit, mis.period, mis.playerCiv), `${id} player unique`).toBe(true);
      expect(BUILDING_DEFS[BuildingKind.BARRACKS].trainable, `${id} barracks roster`).toContain(playerUnit);
      expect(edu, `${id} briefing`).toBeDefined();
      expect(edu!.briefing, `${id} briefing names its player unique`).toContain(UNIT_ARCHETYPES[playerUnit].name);
      if (enemyUnit) {
        expect(unitTrainableInPeriod(enemyUnit, mis.period, mis.enemyCiv), `${id} enemy unique`).toBe(true);
        expect(BUILDING_DEFS[BuildingKind.BARRACKS].trainable, `${id} enemy barracks roster`).toContain(enemyUnit);
        expect(edu!.briefing, `${id} briefing names its enemy unique`).toContain(UNIT_ARCHETYPES[enemyUnit].name);
      } else {
        expect(mis.enemy.active, `${id} has no enemy unique but an active enemy`).toBe(false);
      }
    }
  });

  it('m9 follows the documented fall of Arica', () => {
    const m9 = MISSIONS.find((m) => m.id === 'm9_guerra_pacifico')!;
    expect(m9.start.buildings?.some((b) => b.kind === BuildingKind.FORTRESS)).toBe(true);
    // The player base (the cuartel) is the auto-built settlement centre; a second `center` here would
    // stack on top of it. Only the fort is authored.
    expect(m9.start.buildings?.some((b) => b.kind === BuildingKind.CENTER)).toBe(false);
    expect(m9.periodNote).toBeDefined();
    // Model mission: 256 m, a three-beat cinema intro and its own epilogue capture.
    expect(m9.modelMission).toBe(true);
    expect(m9.map.size).toBe(256);
    expect(m9.unitSpeedScale).toBe(0.75);
    expect(m9.intro?.length).toBe(3);
    // A cinema intro: two in-engine stills of Arica and one campaign map beat.
    expect(m9.intro?.filter((beat) => beat.image).every((beat) => beat.image!.startsWith('media/arica/'))).toBe(true);
    expect(m9.intro?.filter((beat) => beat.map).length).toBe(1);
    expect(m9.epilogueImage).toContain('media/arica/');
    // The defence is played, but its outcome is not rewritten: the final line ends the mission and the
    // epilogue tells the fall. No victory objective keeps Bolognesi alive for the whole mission and none
    // asks to destroy the Chilean command.
    expect(m9.objectives.some((o) => o.kind === 'destroy')).toBe(false);
    const bolognesi = m9.objectives.find((o) => o.kind === 'protect' && o.entityTag === 'bolognesi')!;
    expect(bolognesi.hidden).toBe(true);
    expect(
      m9.triggers.some((t) =>
        t.effects.some((fx) => fx.type === 'objective' && fx.objectiveId === bolognesi.id && fx.state === 'complete'),
      ),
      'Bolognesi is credited at the act transition, not at the fall',
    ).toBe(true);
    // Acts: the summons beat, the sappers' work turn, the bombardment and the final line.
    expect(m9.objectives.some((o) => o.id === 'a1_parlamento' && o.kind === 'wait')).toBe(true);
    const minas = m9.objectives.find((o) => o.id === 'a1_minas')!;
    expect(minas.kind).toBe('hold');
    expect(minas.unitKind).toBe(UnitKind.WORKER);
    expect(minas.consume?.resource, 'the sappers work a costed turn').toBe('food');
    expect(m9.objectives.some((o) => o.id === 'a2_bombardeo' && o.kind === 'hold')).toBe(true);
    expect(m9.objectives.some((o) => o.id === 'a4_asalto' && o.kind === 'hold')).toBe(true);
    expect(m9.triggers.some((t) => t.effects.some((fx) => fx.type === 'act'))).toBe(true);
    expect(m9.victory).toContain('historia');
    expect(m9.victory).not.toMatch(/Arica resiste/i);
    const edu = getEducational(m9.id)!;
    expect(edu.epilogue).toContain('cayó');
    expect(edu.context).toContain('Salvo');
  });

  it('scales the opening economy: a scarcity mission forces expansion', () => {
    const wari = MISSIONS.find((m) => m.id === 'm4_wari')!;
    // a lean start, well below the campaign's richer openers
    expect(wari.startingResources.food).toBeLessThan(500);
    // gathering is a stated goal, not merely implied by the low start
    expect(wari.objectives.some((o) => o.kind === 'gather')).toBe(true);
    // an expansion objective: a provincial center founded at the frontier
    const expand = wari.objectives.find((o) => o.id === 'a3_red')!;
    expect(expand.nodes?.length, 'network has no nodes').toBe(2);
    expect(expand.radius ?? 0).toBeGreaterThan(0);
  });

  it('m7 plays the documented rebellion, not a counterfactual', () => {
    const amaru = MISSIONS.find((m) => m.id === 'm7_tupac_amaru')!;
    // The city is not taken: no victory objective destroys the Cusco centre or survives a clock.
    expect(
      amaru.objectives.some((o) => o.kind === 'destroy'),
      'm7 wins by taking Cusco',
    ).toBe(false);
    expect(
      amaru.objectives.some((o) => o.kind === 'survive'),
      'm7 wins by holding a timer',
    ).toBe(false);
    expect(
      amaru.objectives.some((o) => o.group),
      'm7 still branches on a counterfactual',
    ).toBe(false);
    // Túpac is not a victory-gating protect; his death is an explicit scripted defeat.
    expect(amaru.objectives.some((o) => o.kind === 'protect' && o.entityTag === 'tupac_amaru')).toBe(false);
    expect(
      amaru.triggers.some(
        (t) =>
          t.condition.type === 'entity_dead' &&
          t.condition.entityTag === 'tupac_amaru' &&
          t.effects.some((fx) => fx.type === 'defeat'),
      ),
      'Túpac dying must end the mission',
    ).toBe(true);
    // Acts: the rising and its provisions, Sangarará, the siege line that does not take the city, the retreat.
    expect(amaru.objectives.some((o) => o.id === 'a1_cuartel' && o.kind === 'build')).toBe(true);
    expect(amaru.objectives.some((o) => o.id === 'a1_viveres' && o.kind === 'deliver')).toBe(true);
    expect(amaru.objectives.some((o) => o.id === 'a2_batalla' && o.kind === 'hold')).toBe(true);
    expect(amaru.objectives.some((o) => o.id === 'a3_piedra' && o.kind === 'deliver')).toBe(true);
    expect(amaru.objectives.some((o) => o.id === 'a3_sostener' && o.kind === 'hold')).toBe(true);
    const retreat = amaru.objectives.find((o) => o.id === 'a4_retirada')!;
    expect(retreat.kind).toBe('reach');
    expect(retreat.entityTag).toBe('tupac_amaru');
    expect(amaru.layout?.departure).toBeDefined();
    expect(amaru.periodNote).toBeDefined();
    // Model mission: 256 m, a three-beat cinema intro and its own epilogue capture.
    expect(amaru.modelMission).toBe(true);
    expect(amaru.map.size).toBe(256);
    expect(amaru.unitSpeedScale).toBe(0.75);
    expect(amaru.intro?.length).toBe(3);
    // Cinema intro: two of its own stills around the campaign map.
    expect(amaru.introStyle).toBe('cinema');
    const stills = (amaru.intro ?? []).flatMap((beat) => (beat.image ? [beat.image] : []));
    expect(stills.every((image) => image.startsWith('media/cusco/cine-'))).toBe(true);
    expect(new Set(stills).size, 'two distinct intro captures').toBe(2);
    expect(amaru.intro?.filter((beat) => beat.map).length).toBe(1);
    expect(amaru.epilogueImage).toContain('media/cusco/');
    // The 4/3 composition scale reaches the mission anchors and hold radii, not only the heightfield.
    const scale = COLONIAL_COMPOSITION_SCALE;
    // Mirrored east-west with the heightfield (Cusco and Sangarará lie north-west of Tinta): x -> 192 - x.
    // The provisions are delivered at the ramada beside Tungasuca (142, 138 in the 192 m composition).
    const viveres = amaru.objectives.find((o) => o.id === 'a1_viveres')!.pos!;
    expect(Math.hypot(viveres.dx - 142 * scale, viveres.dz - 138 * scale)).toBeLessThan(14);
    const sangarara = amaru.objectives.find((o) => o.id === 'a2_batalla')!.pos!;
    expect(sangarara.dx).toBeCloseTo(87 * scale);
    expect(sangarara.dz).toBeCloseTo(80 * scale);
    expect(amaru.objectives.find((o) => o.id === 'a2_batalla')!.radius).toBeCloseTo(18 * scale);
    // Every chapter card carries its own image.
    for (const trigger of amaru.triggers) {
      for (const effect of trigger.effects) {
        if (effect.type === 'act') expect(effect.image, `${trigger.id} chapter card`).toBeTruthy();
      }
    }
    // 1780 rebels had no artillery train: the old roster's two cannon are gone.
    expect(amaru.allowedUnits).not.toContain(UnitKind.ARTILLERY);
    expect(amaru.victory).toMatch(/no toma la ciudad|retira/i);
    expect(amaru.victory).not.toMatch(/centro realista cae/i);
    const edu = getEducational(amaru.id)!;
    expect(edu.epilogue).toContain('Sangarará');
    expect(edu.context).toContain('Langui');
  });

  it('every objective group is a real choice (at least two members)', () => {
    const counts = new Map<string, number>();
    for (const mis of MISSIONS) {
      for (const o of mis.objectives) if (o.group) counts.set(o.group, (counts.get(o.group) ?? 0) + 1);
    }
    for (const [g, n] of counts) expect(n, `group ${g} has only ${n} objective(s)`).toBeGreaterThanOrEqual(2);
  });

  it('bonus objectives are optional and never the only goal', () => {
    const withBonus = MISSIONS.filter((m) => m.objectives.some((o) => o.optional));
    expect(withBonus.length, 'no mission has a bonus objective').toBeGreaterThanOrEqual(1);
    for (const mis of MISSIONS) {
      const bonus = mis.objectives.filter((o) => o.optional);
      for (const o of bonus) expect(o.group, `${mis.id}/${o.id} bonus is in a strategic group`).toBeUndefined();
      if (bonus.length) {
        expect(
          mis.objectives.some((o) => !o.optional),
          `${mis.id} has only optional objectives`,
        ).toBe(true);
      }
    }
    // the documented bonus goals are present
    expect(MISSIONS.find((m) => m.id === 'm2_chavin')!.objectives.some((o) => o.id === 'a4_ofrenda')).toBe(true);
    expect(MISSIONS.find((m) => m.id === 'm3_moche_recuay')!.objectives.some((o) => o.id === 'bonus_luna')).toBe(true);
    expect(MISSIONS.find((m) => m.id === 'm4_wari')!.objectives.some((o) => o.id === 'bonus_red')).toBe(true);
  });

  it('m9 is the Arica land defense, not a naval promise', () => {
    const m9 = MISSIONS.find((m) => m.id === 'm9_guerra_pacifico')!;
    expect(m9.title).toContain('Arica');
    expect(m9.objectives.some((o) => o.entityTag === 'bolognesi')).toBe(true);
    expect(m9.start.units?.some((u) => u.tag === 'bolognesi')).toBe(true);
    expect(m9.objectives.map((o) => o.title).join(' ')).not.toMatch(/monitor|Huáscar|escuadra/i);
    expect(m9.defeat).toContain('Arica');
  });

  it('m2 builds the ceremonial centre from a community, not from pilgrims', () => {
    const m2 = MISSIONS.find((m) => m.id === 'm2_chavin')!;
    // The opening is the community: no deliver objective can gate Act I and no pilgrim starts the story.
    expect(m2.title).not.toContain('Oráculo');
    expect(m2.layout?.site?.phase).toBe('community');
    expect(m2.objectives[0]?.id).toBe('a1_explorar');
    expect(m2.objectives.some((o) => o.kind === 'deliver' && o.hidden !== true)).toBe(false);
    // The monumental projects are work turns fed by the Depósito, with stockpiles before them.
    expect(m2.objectives.some((o) => o.kind === 'gather' && o.stockpile)).toBe(true);
    expect(
      m2.objectives.some((o) => o.id === 'a1_monticulo' && o.kind === 'hold' && o.consume?.materials?.stone === 50),
    ).toBe(true);
    expect(m2.objectives.some((o) => o.id === 'a3_portada' && o.kind === 'hold')).toBe(true);
    // Water is Chavín's own gate: drainage and ritual, not irrigation.
    expect(m2.objectives.some((o) => o.id === 'a2_canal' && o.kind === 'canal_open')).toBe(true);
    expect(m2.objectives.some((o) => o.id === 'a3_agua' && o.kind === 'canal_closed')).toBe(true);
    expect(m2.layout?.canal?.irrigation).toBe(false);
    // The gallery is a place: a specialist leads the Lanzón descent, and the pututu sounds at the apogee.
    expect(m2.objectives.some((o) => o.id === 'a3_lanzon' && o.leadKind === UnitKind.PRIEST)).toBe(true);
    expect(m2.triggers.some((t) => t.effects.some((fx) => fx.type === 'ritual' && fx.sound === 'pututu'))).toBe(true);
    // Pilgrims are late: their holds are hidden and come after the centre stands.
    expect(m2.objectives.find((o) => o.id === 'a3_visitantes')?.hidden).toBe(true);
    expect(m2.objectives.find((o) => o.id === 'a3_gran_peregrinacion')?.hidden).toBe(true);
    expect(m2.allowedBuildings).toContain(BuildingKind.MARKET);
    expect(m2.allowedUnits).toContain(UnitKind.WORKER);
    expect(m2.allowedTechs).toContain('chavin_stonework');
    expect(m2.allowedTechs).not.toContain('irrigation_canal');
    for (const id of m2.allowedTechs ?? []) {
      const tech = getTech(id);
      expect(tech, id).toBeDefined();
      expect(techAvailable(tech!, HistoricalPeriod.EARLY_HORIZON, CivId.CHAVIN), id).toBe(true);
    }
  });

  it('chapter IV has briefings and guided tutorials', () => {
    for (const [id, steps] of [
      ['m_cusco_1536', 6],
      ['m_vilcabamba', 4],
      ['m_lima_1821', 4],
      ['m8_independencia', 4],
      ['m_real_felipe', 4],
      ['m9_guerra_pacifico', 5],
      ['m_tarapaca', 5],
      ['m_miraflores', 4],
      ['m_brena', 4],
    ] as const) {
      const mis = MISSIONS.find((m) => m.id === id)!;
      expect(mis.tutorial, `${id} tutorial flag`).toBe(true);
      expect(getEducational(id)?.briefing?.length, `${id} briefing`).toBeGreaterThan(40);
      // Later missions teach only what they introduce, so the step count is the mission's own.
      expect(tutorialForMission(id)?.steps.length, `${id} tutorial steps`).toBe(steps);
    }
  });

  it('the late campaign missions have acts, triggers and documented outcomes', () => {
    for (const [id, period] of [
      ['m_cusco_1536', HistoricalPeriod.VICEROYALTY],
      ['m_vilcabamba', HistoricalPeriod.VICEROYALTY],
      ['m_lima_1821', HistoricalPeriod.INDEPENDENCE],
      ['m_real_felipe', HistoricalPeriod.INDEPENDENCE],
      ['m_tarapaca', HistoricalPeriod.REPUBLIC],
      ['m_miraflores', HistoricalPeriod.REPUBLIC],
      ['m_brena', HistoricalPeriod.REPUBLIC],
    ] as const) {
      const mis = MISSIONS.find((m) => m.id === id)!;
      expect(mis.period, `${id} period`).toBe(period);
      expect(mis.modelMission, `${id} model mission`).toBe(true);
      expect(mis.objectives.length, `${id} objectives`).toBeGreaterThanOrEqual(5);
      expect(
        mis.objectives.some((o) => o.hidden),
        `${id} hidden objectives`,
      ).toBe(true);
      expect(mis.triggers.length, `${id} triggers`).toBeGreaterThanOrEqual(4);
      expect(
        mis.triggers.some((t) => t.effects.some((e) => e.type === 'act')),
        `${id} act cards`,
      ).toBe(true);
      expect(mis.victory.trim().length, `${id} victory text`).toBeGreaterThan(40);
      expect(mis.defeat.trim().length, `${id} defeat text`).toBeGreaterThan(40);
    }
  });

  it('chapter III has a briefing and a guided tutorial', () => {
    const mis = MISSIONS.find((m) => m.id === 'm7_tupac_amaru')!;
    expect(mis.tutorial).toBe(true);
    expect(getEducational(mis.id)?.briefing?.length).toBeGreaterThan(40);
    expect(tutorialForMission(mis.id)?.steps.length).toBeGreaterThanOrEqual(2);
  });

  it('m3 briefing does not spoil its hidden huaca or exchange goals', () => {
    const m3 = MISSIONS.find((m) => m.id === 'm3_moche_recuay')!;
    const edu = getEducational('m3_moche_recuay')!;
    const briefing = `${edu.briefing ?? ''} ${edu.didYouKnow}`;
    for (const objective of m3.objectives.filter((o) => o.hidden)) {
      expect(briefing).not.toContain(objective.title);
    }
    expect(briefing).not.toMatch(/huacas|intercambio/i);
  });

  it('chapter II has briefings and guided tutorials', () => {
    for (const id of ['m5_yahuar_pampa', 'm6_chimu_inca', 'm6b_guerra_civil']) {
      const mis = MISSIONS.find((m) => m.id === id)!;
      expect(mis.tutorial, `${id} tutorial flag`).toBe(true);
      expect(getEducational(id)?.briefing?.length, `${id} briefing`).toBeGreaterThan(40);
      expect(tutorialForMission(id)?.steps.length, `${id} tutorial steps`).toBeGreaterThanOrEqual(2);
    }
  });

  it('m3 is a model mission with four acts and in-engine images', () => {
    const m3 = MISSIONS.find((m) => m.id === 'm3_moche_recuay')!;
    expect(m3.modelMission).toBe(true);
    expect(m3.narrator).toBe('Voz de los valles moche');
    expect(m3.map.size).toBe(320);
    expect(m3.unitSpeedScale).toBe(0.9);
    expect(m3.intro?.length).toBe(3);
    // Cinema intro: two in-engine stills of the mission and one campaign map.
    expect(m3.introStyle).toBe('cinema');
    expect(m3.intro?.filter((beat) => beat.map)).toHaveLength(1);
    const m3Stills = m3.intro?.flatMap((beat) => (beat.image ? [beat.image] : [])) ?? [];
    expect(new Set(m3Stills).size, 'two distinct cinema stills').toBe(2);
    expect(m3Stills.every((image) => image.startsWith('media/moche/cine-'))).toBe(true);
    expect(m3.epilogueImage).toContain('media/moche/');
    for (const trigger of m3.triggers) {
      for (const effect of trigger.effects) {
        if (effect.type === 'act') expect(effect.image, `${trigger.id} act card`).toBeTruthy();
      }
    }
    const actTitles = m3.triggers.flatMap((t) => t.effects.flatMap((e) => (e.type === 'act' ? [e.title] : [])));
    expect(actTitles).toHaveLength(3);
    expect(actTitles[0]).toContain('templo');
    expect(actTitles[1]).toContain('ciudad');
    expect(actTitles[2]).toContain('apogeo');
    // The adobe economy: the Depósito is the works' store, and the stock is counted in the stone slot
    // relabelled as adobes (there are no stone quarries for the huacas).
    expect(m3.objectives.some((o) => o.id === 'a1_deposito' && o.buildingKind === BuildingKind.MILL)).toBe(true);
    expect(
      m3.objectives.some((o) => o.id === 'a2_acopio' && o.kind === 'gather' && (o.stockpile?.stone ?? 0) > 0 && o.pos),
    ).toBe(true);
    const mud = m3.objectives.find((o) => o.id === 'a2_barro')!;
    expect(mud.kind).toBe('hold');
    expect(mud.minUnits).toBeGreaterThanOrEqual(2);
    const fill = m3.objectives.find((o) => o.id === 'a2_luna_relleno')!;
    expect(fill.kind).toBe('hold');
    expect(fill.requires).toBe('a2_lluvia');
    expect(fill.awaitsCall).toBe(true);
    expect(fill.startsAt?.heritageId).toBe('moche_huaca_luna');
    expect(fill.consume?.materials?.stone).toBe(60);
    expect(fill.raisesPhase).toBe('new_temple_fill');
    const temple = m3.objectives.find((o) => o.id === 'a2_luna_nuevo')!;
    expect(temple.raisesPhase).toBe('new_temple');
    // Both huacas have their own work turns, not one static decoration.
    expect(m3.objectives.find((o) => o.id === 'a3_sol_cuerpo')?.raisesPhase).toBe('sol_first');
    expect(m3.objectives.find((o) => o.id === 'a3_sol_cumbre')?.raisesPhase).toBe('sol_second');
    // The exchange is real: a caravan circuit pays goods from the player's stores, and the craft
    // goods are handed over at the urban core, not a hold that only waits.
    const supplies = m3.objectives.filter((o) => o.kind === 'supply');
    expect(supplies.length).toBeGreaterThanOrEqual(1);
    for (const supply of supplies) {
      expect(supply.from, supply.id).toBeDefined();
      expect(supply.amount, supply.id).toBeGreaterThan(0);
      expect(supply.resource, supply.id).toBeDefined();
    }
    const handOver = m3.objectives.find((o) => o.kind === 'deliver');
    expect(handOver?.heritageId).toBe('moche_nucleo_urbano');
    // The basket is checked, not a raw resource: each good comes from a completed workshop turn.
    expect(handOver?.resource).toBeUndefined();
    expect(handOver?.goods).toEqual({ ceramica: 1, textil: 1, metal: 1 });
    expect(handOver?.requiresAll).toEqual(
      expect.arrayContaining(['a3_ceramica_lote', 'a3_textil_lote', 'a3_metal_lote']),
    );
    // The water is a network: a main canal and two gates of its own.
    expect(m3.layout?.canal?.branches?.length).toBe(2);
    expect(m3.objectives.some((o) => o.kind === 'canal_open' && o.branch === 0)).toBe(true);
    expect(m3.objectives.some((o) => o.kind === 'canal_open' && o.branch === 1)).toBe(true);
    // The ending is a documented transformation, not an invented final battle.
    expect(m3.objectives.some((o) => o.id === 'a4_transformacion' && o.kind === 'wait')).toBe(true);
  });

  it('m3 opens the canal, grows the city and sustains the exchange', () => {
    const m3 = MISSIONS.find((m) => m.id === 'm3_moche_recuay')!;
    expect(m3.tutorial).toBe(true);
    expect(m3.layout?.site?.id).toBe('moche_site');
    expect(m3.layout?.canal?.heritageId).toBe('moche_canal');
    expect(m3.layout?.canal?.path?.length).toBeGreaterThan(2);
    expect(m3.objectives.some((o) => o.id === 'obj_canal' && o.kind === 'canal_open')).toBe(true);
    expect(m3.layout?.site?.houseZones?.length).toBeGreaterThan(0);
    expect(m3.objectives.some((o) => o.id === 'a3_taller_ceramica' && o.buildingKind === BuildingKind.SMELTER)).toBe(
      true,
    );
    expect(m3.objectives.some((o) => o.id === 'a3_taller_textil' && o.buildingKind === BuildingKind.SAWMILL)).toBe(
      true,
    );
    // The frontier is the climax, but on the sierra road: no band is ever sent against the valley.
    const road = m3.objectives.find((o) => o.id === 'a4_frontera')!;
    expect(road.optional).not.toBe(true);
    const waves = m3.triggers.flatMap((t) => t.effects).filter((e) => e.type === 'wave');
    const rescue = m3.objectives.find((o) => o.id === 'a2_rescate')!;
    expect(waves).toHaveLength(4);
    for (const [i, wave] of waves.entries()) {
      expect(wave.type === 'wave' && wave.objective).toBe('position');
      // The first band holds the caravan on the way up; the other three fight for the frontier.
      expect(wave.type === 'wave' && wave.pos).toEqual(i === 0 ? rescue.pos : road.pos);
    }
    expect(m3.triggers.some((t) => t.id === 't_canal')).toBe(true);
    expect(m3.triggers.some((t) => t.id === 't_renovacion')).toBe(true);
  });

  it('m6 closes the Chan Chan gate and m6b captures Huáscar at his litter', () => {
    const m6 = MISSIONS.find((m) => m.id === 'm6_chimu_inca')!;
    expect(m6.modelMission).toBe(true);
    expect(m6.narrator).toBe('Túpac Yupanqui');
    expect(m6.map.size).toBe(256);
    expect(m6.unitSpeedScale).toBe(0.75);
    expect(m6.intro?.length).toBe(3);
    // Cinema intro: two in-engine stills of the mission and one campaign map.
    expect(m6.introStyle).toBe('cinema');
    expect(m6.intro?.filter((beat) => beat.map)).toHaveLength(1);
    const m6Stills = m6.intro?.flatMap((beat) => (beat.image ? [beat.image] : [])) ?? [];
    expect(new Set(m6Stills).size, 'two distinct cinema stills').toBe(2);
    expect(m6Stills.every((image) => image.startsWith('media/chimu/cine-'))).toBe(true);
    expect(m6.epilogueImage).toContain('media/chimu/');
    const actTitles = m6.triggers.flatMap((t) => t.effects.flatMap((e) => (e.type === 'act' ? [e.title] : [])));
    // Four acts: Paramonga, the canal bank, the capitulation and the Inca centre.
    expect(actTitles).toHaveLength(3);
    expect(actTitles[1]).toContain('Chan Chan');
    const surrender = m6.objectives.find((o) => o.id === 'obj_rendicion')!;
    expect(surrender.kind).toBe('hold');
    expect(surrender.requires).toBe('a2_defensa');
    expect(surrender.hidden).toBe(true);
    expect(m6.layout?.canal?.heritageId).toBe('chimu_canal');
    expect(m6.layout?.canal?.initiallyOpen).toBe(true);
    expect(m6.layout?.canal?.lockedUntilObjective).toBe('obj_canal');
    const gate = m6.objectives.find((o) => o.id === 'obj_canal')!;
    expect(gate.kind).toBe('canal_closed');
    expect(gate.entityTag).toBeUndefined();
    expect(gate.pos, 'the ring sits at the intake, by the gate').toEqual(
      m6.objectives.find((o) => o.id === 'a2_dique')!.pos,
    );
    expect(gate.radius).toBe(14);

    const m6b = MISSIONS.find((m) => m.id === 'm6b_guerra_civil')!;
    // The first day at Huanacu-pampa: the line holds, then Huáscar fires the grass (Sarmiento ch. LXIV).
    const battle = m6b.objectives.find((o) => o.id === 'a2_linea')!;
    expect(battle.kind).toBe('hold');
    expect(battle.time).toBe(120);
    expect(battle.minUnits).toBe(6);
    // Any of the host holds it: with warriors alone, slingers left on the line could not end the day.
    expect(battle.unitKind).toBeUndefined();
    expect(battle.requires).toBe('a1_cruce');
    expect(m6b.fires?.every((fire) => fire.objectiveId === 'a2_linea' && fire.until === 'a2_retirada')).toBe(true);
    // The Cusco centre is not the victory: the war ends with Huáscar taken at his litter by Chalcuchímac.
    expect(m6b.mark).toBeUndefined();
    expect(m6b.objectives.some((o) => o.kind === 'destroy' && o.entityTag === 'huascar')).toBe(false);
    expect(m6b.modelMission).toBe(true);
    expect(m6b.narrator).toBe('Atahualpa');
    expect(m6b.map.size).toBe(320);
    expect(m6b.unitSpeedScale).toBe(0.9);
    expect(m6b.intro?.length).toBe(3);
    // Cinema intro: two in-engine stills of the mission and one campaign map.
    expect(m6b.introStyle).toBe('cinema');
    expect(m6b.intro?.filter((beat) => beat.map)).toHaveLength(1);
    const m6bStills = m6b.intro?.flatMap((beat) => (beat.image ? [beat.image] : [])) ?? [];
    expect(new Set(m6bStills).size, 'two distinct cinema stills').toBe(2);
    expect(m6bStills.every((image) => image.startsWith('media/cusco-inca/cine-'))).toBe(true);
    expect(m6b.epilogueImage).toContain('media/cusco-inca/');
    const m6bActTitles = m6b.triggers.flatMap((t) => t.effects.flatMap((e) => (e.type === 'act' ? [e.title] : [])));
    // Four acts: the Cotabamba road, Huanacu-pampa, the ravine and Quiuipay (cards from Act II on).
    expect(m6bActTitles).toEqual(['El primer día', 'La emboscada', 'Las casas de Quiuipay']);
    const capture = m6b.objectives.find((o) => o.id === 'a3_huascar')!;
    expect(capture.kind).toBe('hold');
    expect(capture.leadTag).toBe('chalcuchimac');
    expect(capture.clearEnemies).toBe(true);
    expect(capture.requires).toBe('a3_emboscada');
    expect(capture.hidden).toBe(true);
    // The stratagem: Chalcuchímac himself carries the litter back to the plateau.
    const ruse = m6b.objectives.find((o) => o.id === 'a3_engano')!;
    expect(ruse.kind).toBe('reach');
    expect(ruse.entityTag).toBe('chalcuchimac');
    expect(m6b.objectives.filter((o) => o.kind === 'research').map((o) => o.tech)).toEqual([
      'cotabamba_quipus',
      'chasquis_a_atahualpa',
    ]);
  });

  it('m4 is a model mission with four acts and in-engine images', () => {
    const m4 = MISSIONS.find((m) => m.id === 'm4_wari')!;
    expect(m4.modelMission).toBe(true);
    expect(m4.narrator).toBe('Voz de los Andes');
    expect(m4.map.size).toBe(320);
    expect(m4.unitSpeedScale).toBe(0.9);
    expect(m4.intro?.length).toBe(3);
    // Cinema intro: two in-engine stills of the mission and one campaign map.
    expect(m4.introStyle).toBe('cinema');
    expect(m4.intro?.filter((beat) => beat.map)).toHaveLength(1);
    const m4Stills = m4.intro?.flatMap((beat) => (beat.image ? [beat.image] : [])) ?? [];
    expect(new Set(m4Stills).size, 'two distinct cinema stills').toBe(2);
    expect(m4Stills.every((image) => image.startsWith('media/wari/cine-'))).toBe(true);
    expect(m4.epilogueImage).toContain('media/wari/');
    const actTitles = m4.triggers.flatMap((t) => t.effects.flatMap((e) => (e.type === 'act' ? [e.title] : [])));
    expect(actTitles).toHaveLength(3);
    expect(actTitles[0]).toContain('corazón de Wari');
    expect(actTitles[2]).toContain('Dos sociedades');
    // Caral's pattern: Moraduchayuq's patio groups are the player's work, fed from the depósito.
    const work = m4.objectives.find((o) => o.id === 'a2_obra')!;
    expect(work.kind).toBe('hold');
    expect(work.requires).toBe('a2_piedra');
    expect(work.afterPhase).toBe('patio_groups');
    expect(work.consume?.store).toBe('mill');
    const network = m4.objectives.find((o) => o.id === 'a3_red')!;
    expect(network.hidden).toBe(true);
    expect(network.requires).toBe('a2_ofrenda');
  });

  it('m4 has a two-node network, a contested frontier and andenes', () => {
    const m4 = MISSIONS.find((m) => m.id === 'm4_wari')!;
    const network = m4.objectives.find((o) => o.id === 'a3_red')!;
    expect(network.kind).toBe('network');
    expect(network.nodes?.length).toBe(2);
    expect(m4.objectives.some((o) => o.id === 'a4_sequia' && o.kind === 'hold')).toBe(true);
    expect(m4.objectives.some((o) => o.id === 'a1_andenes' && o.buildingKind === BuildingKind.FARM)).toBe(true);
  });

  it('m5 is a model mission with four acts and in-engine images', () => {
    const m5 = MISSIONS.find((m) => m.id === 'm5_yahuar_pampa')!;
    expect(m5.modelMission).toBe(true);
    expect(m5.narrator).toBe('Cusi Yupanqui');
    // The 320 m pilot keeps the crossing band with faster feet (`model-mission-pattern.md` §3).
    expect(m5.map.size).toBe(320);
    expect(m5.unitSpeedScale).toBe(0.9);
    expect(m5.intro?.length).toBe(3);
    // Cinema intro: two in-engine stills of the mission and one campaign map.
    expect(m5.introStyle).toBe('cinema');
    expect(m5.intro?.filter((beat) => beat.map)).toHaveLength(1);
    const m5Stills = m5.intro?.flatMap((beat) => (beat.image ? [beat.image] : [])) ?? [];
    expect(new Set(m5Stills).size, 'two distinct cinema stills').toBe(2);
    expect(m5Stills.every((image) => image.startsWith('media/chanca/cine-'))).toBe(true);
    expect(m5.epilogueImage).toContain('media/chanca/');
    const actTitles = m5.triggers.flatMap((t) => t.effects.flatMap((e) => (e.type === 'act' ? [e.title] : [])));
    // Acts II, III and IV, and the years that pass inside the last one.
    expect(actTitles).toHaveLength(4);
    expect(actTitles[3]).toContain('transforma el mundo');
    expect(m5.objectives.find((o) => o.id === 'a3_ruta')?.optional).toBeUndefined();
    const counterattack = m5.objectives.find((o) => o.id === 'obj_kill')!;
    expect(counterattack.hidden).toBe(true);
    expect(counterattack.requires).toBe('a3_marcha');
  });

  it('opens every mission without an Act I card: the briefing already sets the scene, cards mark Acts II-IV', () => {
    for (const m of MISSIONS) {
      const kickers = m.triggers.flatMap((t) => t.effects.flatMap((e) => (e.type === 'act' ? [e.kicker] : [])));
      expect(
        kickers.filter((k) => /^Acto I ·/.test(k)),
        m.id,
      ).toEqual([]);
    }
  });

  it('m8 has Junín and Ayacucho as two hold phases', () => {
    const m8 = MISSIONS.find((m) => m.id === 'm8_independencia')!;
    const junin = m8.objectives.find((o) => o.id === 'obj_junin');
    const ayacucho = m8.objectives.find((o) => o.id === 'obj_ayacucho');
    expect(junin?.kind).toBe('hold');
    expect(junin?.unitKind).toBe(UnitKind.CAVALRY);
    expect(ayacucho?.kind).toBe('hold');
    expect(ayacucho?.hidden).toBe(true);
    // Bolívar commanded at Junín and Sucre's infantry did not fight there: the protected rider is Miller,
    // who took over the cavalry when Necochea fell, and Sucre is not a horseman in the charge.
    expect(m8.commanders).toEqual(['bolivar', 'sucre']);
    const miller = m8.start.units?.find((u) => u.tag === 'miller');
    expect(miller?.kind).toBe(UnitKind.CAVALRY);
    expect(m8.start.units?.some((u) => u.tag === 'sucre')).toBe(false);
    expect(m8.objectives.some((o) => o.kind === 'protect' && o.entityTag === 'miller')).toBe(true);
    expect(m8.modelMission).toBe(true);
    expect(m8.narrator).toBe('Simón Bolívar');
    expect(m8.map.size).toBe(256);
    expect(m8.unitSpeedScale).toBe(0.75);
    expect(m8.intro?.length).toBe(3);
    // Cinema intro: two distinct in-engine stills around the campaign map.
    const stills = (m8.intro ?? []).flatMap((beat) => (beat.image ? [beat.image] : []));
    expect(new Set(stills).size, 'two distinct intro captures').toBe(2);
    expect(stills.every((image) => image.startsWith('media/independencia/'))).toBe(true);
    expect(m8.intro?.filter((beat) => beat.map).length).toBe(1);
    expect(m8.epilogueImage).toContain('media/independencia/');
    const marcha = m8.objectives.find((o) => o.id === 'obj_marcha')!;
    expect(marcha.kind).toBe('reach');
    expect(marcha.requires).toBe('obj_junin');
    expect(marcha.radius).toBeCloseTo(10.667, 3);
    expect(marcha.pos?.ref).toBe('enemy');
    // Junín and Ayacucho must be two fields, not one: each anchors to its own side of the campaign.
    expect(junin!.pos?.ref, 'Junín is the patriot approach').toBe('player');
    expect(ayacucho!.pos?.ref, 'Ayacucho is the field under the royalist camp').toBe('enemy');
    // Ayacucho lies south-east of Junín (+x east, +z south).
    const base = m8.layout!.base!;
    const royalist = m8.layout!.enemyBase!;
    expect(royalist.x).toBeGreaterThan(base.x);
    expect(royalist.z).toBeGreaterThan(base.z);
    // The patriots waited on the pampa and the royalists came down to attack: the hold sits west of the
    // royalist camp and a royalist wave marches onto it when the act opens (after the bivouac, Act IV).
    expect(ayacucho!.pos!.dx).toBeLessThan(0);
    const attack = m8.triggers.find((t) => t.id === 't_acto4')!.effects.find((e) => e.type === 'wave');
    expect(attack?.type).toBe('wave');
    if (attack?.type === 'wave') expect(attack.pos).toEqual(ayacucho!.pos);
    expect(marcha.pos!.ref).toBe('enemy');
    // The royalist charge must defend the Junín hold it is named after, not a point of its own.
    const juninWave = m8.triggers.find((t) => t.id === 't_wave_1')!.effects.find((e) => e.type === 'wave');
    expect(juninWave?.type).toBe('wave');
    if (juninWave?.type === 'wave') expect(juninWave.pos).toEqual(junin!.pos);
    expect(ayacucho?.requires).toBe('a3_vivac');
    expect(junin?.radius).toBeCloseTo(18.667, 3);
    expect(ayacucho?.radius).toBeCloseTo(24, 3);
    expect(ayacucho?.time).toBe(180);
    const actTitles = m8.triggers.flatMap((t) => t.effects.flatMap((e) => (e.type === 'act' ? [e.title] : [])));
    expect(actTitles).toEqual(['Junín', 'La marcha', 'Ayacucho']);
  });

  it('keeps Junín cavalry-only and joins the infantry for Ayacucho', () => {
    const m8 = MISSIONS.find((m) => m.id === 'm8_independencia')!;
    // Junín was a cavalry action with no firearms: no infantry, artillery or montoneras open the mission.
    const openingKinds = m8.start.units?.map((u) => u.kind) ?? [];
    expect(openingKinds).not.toContain(UnitKind.SOLDIER);
    expect(openingKinds).not.toContain(UnitKind.RIFLEMAN);
    expect(openingKinds).not.toContain(UnitKind.ARTILLERY);
    expect(openingKinds).not.toContain(UnitKind.PATRIOTA_MONTONERA);
    expect(openingKinds.filter((k) => k === UnitKind.CAVALRY).length).toBeGreaterThanOrEqual(1);
    // The royalist charge is cavalry too; the infantry only appears at Ayacucho.
    const juninWave = m8.triggers
      .flatMap((t) => t.effects)
      .find((e) => e.type === 'wave' && e.units.some((u) => u.kind === UnitKind.REALISTA_DRAGON));
    expect(juninWave?.type).toBe('wave');
    if (juninWave?.type === 'wave') {
      expect(juninWave.units.map((u) => u.kind)).not.toContain(UnitKind.SOLDIER);
      expect(juninWave.units.map((u) => u.kind)).not.toContain(UnitKind.ARTILLERY);
    }
    // The infantry, montoneras and artillery join after the hold, for the march and Ayacucho.
    const joined = m8.triggers
      .find((t) => t.id === 't_junin')!
      .effects.filter((e) => e.type === 'reinforce')
      .flatMap((e) => (e.type === 'reinforce' ? e.units.map((u) => u.kind) : []));
    expect(joined).toEqual(
      expect.arrayContaining([UnitKind.RIFLEMAN, UnitKind.PATRIOTA_MONTONERA, UnitKind.ARTILLERY]),
    );
  });

  it('hold objectives declare a position, radius and positive time', () => {
    for (const mis of MISSIONS) {
      for (const o of mis.objectives) {
        if (o.kind !== 'hold') continue;
        expect(o.time, `${mis.id}/${o.id} hold without time`).toBeGreaterThan(0);
        // A workshop turn is worked from the building's panel, so it draws no crew ring.
        if (o.workAt) {
          expect(o.pos, `${mis.id}/${o.id} workshop hold with a ring`).toBeUndefined();
          continue;
        }
        expect(o.pos, `${mis.id}/${o.id} hold without pos`).toBeDefined();
        expect(o.radius, `${mis.id}/${o.id} hold without radius`).toBeGreaterThan(0);
      }
    }
  });

  it('keeps the Inca ranged line as slingers and the fixed battles free of phantom options', () => {
    const mission = (id: string) => MISSIONS.find((m) => m.id === id)!;
    // m5/m6/m6b: no archers; the Inca ranged line is the hondero (INCA_SLINGER), commanders are warriors.
    for (const id of ['m5_yahuar_pampa', 'm6_chimu_inca', 'm6b_guerra_civil']) {
      const m = mission(id);
      expect(m.allowedUnits, `${id} archers`).not.toContain(UnitKind.RIFLEMAN);
      expect(m.allowedUnits, `${id} slings`).toContain(UnitKind.INCA_SLINGER);
      expect(m.allowedBuildings, `${id} market`).not.toContain(BuildingKind.MARKET);
      expect(m.allowedTechs, `${id} bow tech`).not.toContain('bow_and_bolas');
    }
    expect(
      mission('m5_yahuar_pampa').start.units?.some(
        (u) => u.kind === UnitKind.INCA_WARRIOR && u.tag === 'cusi_yupanqui',
      ),
    ).toBe(true);
    expect(
      mission('m6_chimu_inca').start.units?.some((u) => u.kind === UnitKind.INCA_WARRIOR && u.tag === 'tupac_yupanqui'),
    ).toBe(true);
    // Cusco/Vilcabamba keep an Inca sling line and their own techs; no Spanish market.
    for (const id of ['m_cusco_1536', 'm_vilcabamba']) {
      const m = mission(id);
      expect(m.allowedUnits, `${id} slingers`).toContain(UnitKind.INCA_SLINGER);
      expect(m.allowedUnits, `${id} archers`).not.toContain(UnitKind.RIFLEMAN);
      expect(m.allowedBuildings, `${id} market`).not.toContain(BuildingKind.MARKET);
      expect(m.allowedBuildings, `${id} institute`).toContain(BuildingKind.INSTITUTE);
      expect(m.allowedTechs, `${id} quipus`).toContain('quipus_watchers');
      expect(m.allowedTechs, `${id} cavalry`).not.toContain('shock_cavalry');
      expect(m.allowedTechs, `${id} evangelization`).not.toContain('evangelization');
    }
    // Junín is a cavalry camp: no infantry/artillery buildings.
    const junin = mission('m8_independencia');
    for (const kind of [BuildingKind.BARRACKS, BuildingKind.ARSENAL, BuildingKind.FACTORY, BuildingKind.INSTITUTE]) {
      expect(junin.allowedBuildings, `m8 ${kind}`).not.toContain(kind);
    }
    expect(junin.allowedBuildings, 'm8 stable').toContain(BuildingKind.STABLE);
    // Tarapacá is a fixed field battle: no production and no research.
    const tarapaca = mission('m_tarapaca');
    expect(tarapaca.allowedUnits).toEqual([]);
    expect(tarapaca.allowedBuildings).toEqual([]);
    expect(tarapaca.allowedTechs).toEqual([]);
    // Miraflores keeps its guns (workshop); Breña only has the captured starting piece.
    expect(mission('m_miraflores').allowedBuildings).toContain(BuildingKind.FACTORY);
    expect(mission('m_miraflores').allowedUnits).toContain(UnitKind.ARTILLERY);
    expect(mission('m_brena').allowedUnits).not.toContain(UnitKind.ARTILLERY);
    expect(mission('m_brena').allowedBuildings).not.toContain(BuildingKind.FACTORY);
  });

  it('keeps the audited rosters and technology allowlists stable', () => {
    const mission = (id: string) => MISSIONS.find((m) => m.id === id)!;
    const m3 = mission('m3_moche_recuay');
    expect(m3.allowedUnits).toEqual(
      expect.arrayContaining([UnitKind.MOCHE_WARRIOR, UnitKind.MUSKETEER, UnitKind.CARAVAN]),
    );
    expect(m3.allowedUnits).not.toContain(UnitKind.RIFLEMAN);
    expect(m3.allowedBuildings).toEqual(expect.arrayContaining([BuildingKind.ARSENAL, BuildingKind.MARKET]));
    // No fortifications or ancestors' house: no objective gives them a role.
    for (const kind of [BuildingKind.INSTITUTE, BuildingKind.WALL, BuildingKind.FORTRESS]) {
      expect(m3.allowedBuildings).not.toContain(kind);
    }
    expect(m3.allowedTechs).not.toContain('bow_and_bolas');

    const m4 = mission('m4_wari');
    // The network mission has no army: workers, caravans and a scout, and no war camp.
    expect(m4.allowedUnits).toEqual(expect.arrayContaining([UnitKind.CARAVAN, UnitKind.WORKER]));
    expect(m4.allowedUnits).not.toContain(UnitKind.WARI_GUARDIAN);
    expect(m4.allowedUnits).not.toContain(UnitKind.MUSKETEER);
    expect(m4.allowedUnits).not.toContain(UnitKind.RIFLEMAN);
    expect(m4.allowedBuildings).not.toContain(BuildingKind.BARRACKS);
    expect(m4.allowedBuildings).toEqual(expect.arrayContaining([BuildingKind.INSTITUTE, BuildingKind.SMELTER]));
    expect(m4.allowedTechs).toContain('quipus_watchers');

    const tambotoco = mission('m_tambotoco');
    expect(tambotoco.allowedUnits).toEqual([UnitKind.SOLDIER, UnitKind.MUSKETEER]);
    // The ayllus learn only in the communal store: Mama Huaco's staffs and the valley's andenes.
    expect(tambotoco.allowedTechs).toEqual(['killke_andenes']);

    const junta = mission('m_junta_cusco');
    expect(junta.allowedUnits).not.toContain(UnitKind.RIFLEMAN);
    for (const id of ['bow_and_bolas', 'siege_mortars', 'hunters', 'workshops']) {
      expect(junta.allowedTechs, `m_junta ${id}`).not.toContain(id);
    }

    for (const id of ['m_lima_1821', 'm_real_felipe']) {
      const m = mission(id);
      expect(m.allowedUnits, `${id} elite rifles`).toContain(UnitKind.RIFLEMAN);
      expect(m.allowedTechs, `${id} rifle drill`).toContain('rifle_drill');
      expect(m.allowedTechs, `${id} bow`).not.toContain('bow_and_bolas');
      for (const tech of ['siege_mortars', 'hunters', 'workshops']) {
        expect(m.allowedTechs, `${id} ${tech}`).not.toContain(tech);
      }
    }

    const arica = mission('m9_guerra_pacifico');
    expect(arica.allowedUnits).toEqual(expect.arrayContaining([UnitKind.RIFLEMAN, UnitKind.SNIPER]));
    for (const kind of [BuildingKind.STABLE, BuildingKind.FACTORY, BuildingKind.INSTITUTE]) {
      expect(arica.allowedBuildings, `m9 ${kind}`).not.toContain(kind);
    }
    expect(arica.allowedTechs, 'm9 rifle drill').toContain('rifle_drill');
    expect(arica.allowedTechs, 'm9 bow').not.toContain('bow_and_bolas');
    for (const tech of ['shock_cavalry', 'siege_engines', 'siege_mortars']) {
      expect(arica.allowedTechs, `m9 ${tech}`).not.toContain(tech);
    }
  });

  it('every objective and trigger entityTag is declared by a start, mark or wave tag', () => {
    for (const mis of MISSIONS) {
      const declared = new Set<string>();
      for (const u of mis.start.units ?? []) if (u.tag) declared.add(u.tag);
      for (const b of mis.start.buildings ?? []) if (b.tag) declared.add(b.tag);
      for (const m of mis.mark ?? []) declared.add(m.tag);
      for (const e of mis.triggers.flatMap((t) => t.effects)) {
        if (e.type === 'wave') for (const u of e.units) if (u.tag) declared.add(u.tag);
      }
      for (const o of mis.objectives) {
        if (o.entityTag) {
          expect(declared.has(o.entityTag), `${mis.id} objective ${o.id} references unknown tag ${o.entityTag}`).toBe(
            true,
          );
        }
      }
      for (const t of mis.triggers) {
        const c = t.condition;
        if ((c.type === 'entity_dead' || c.type === 'unit_near') && c.entityTag) {
          expect(declared.has(c.entityTag), `${mis.id} trigger ${t.id} references unknown tag ${c.entityTag}`).toBe(
            true,
          );
        }
      }
    }
  });
});
