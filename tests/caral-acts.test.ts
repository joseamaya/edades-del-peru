import { describe, it, expect } from 'vitest';
import { Mission } from '../src/campaign/Mission';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { BuildingKind, CivId, Era, UnitKind, type ResourceKind } from '../src/core/types';
import { BUILDING_DEFS } from '../src/model/defs/buildings';
import { UNIT_ARCHETYPES } from '../src/model/defs/units';
import { TECHS } from '../src/model/defs/techs';
import { CARAL_COMPLEX_IDS, CARAL_PHASE_PLAN, type CaralMayorPhase } from '../src/model/defs/caralCity';

const CARAL = MISSIONS.find((m) => m.id === 'm1_caral')!;

/** Minimal headless game: every map point resolves to the origin, so one worker stands on all of them. */
function stubGame() {
  const game: any = {
    players: [{ resources: { food: 0, wood: 0, silver: 0, stone: 0 }, era: Era.FORMATIVE, techs: new Set<string>() }],
    harvested: new Map<number, Map<ResourceKind, number>>(),
    harvestedBy: (owner: number, kind: ResourceKind) => game.harvested.get(owner)?.get(kind) ?? 0,
    recordHarvest: (owner: number, kind: ResourceKind, amount: number) =>
      game.harvested.set(
        owner,
        (game.harvested.get(owner) ?? new Map()).set(kind, (game.harvested.get(owner)?.get(kind) ?? 0) + amount),
      ),
    units: new Map(
      [1, 2, 3, 4].map((id) => [
        id,
        { id, tag: '', owner: 0, dead: false, kind: UnitKind.WORKER, pos: { x: 0, z: 0 } },
      ]),
    ),
    buildings: new Map(),
    buildingName: (kind: BuildingKind) => (kind === BuildingKind.MILL ? 'Depósito comunal' : String(kind)),
    resourceInfo: (key: string) => ({
      name:
        ({ food: 'Comida', wood: 'Madera', silver: 'Plata', stone: 'Piedra' } as Record<string, string>)[key] ?? key,
      icon: '',
    }),
    canalOpen: false,
    sitePhase: 'in_use' as CaralMayorPhase,
    sitePhasePlan: CARAL_PHASE_PLAN,
    acts: [] as string[],
    dialogues: [] as string[],
    rituals: [] as string[],
    revealed: [] as string[],
    environmentEvents: [] as string[],
    hasBuildings: () => true,
    getPaused: () => false,
    isCinematicActive: () => false,
    togglePause: () => {},
    playIntro: () => {},
    loop: { start: () => {} },
    toasts: [] as string[],
    hud: {
      showBriefing: (_d: unknown, cb: () => void) => cb(),
      isMissionCardOpen: () => false,
      showToast: (text: string) => game.toasts.push(text),
      announceObjective: () => {},
      showDialogue: (name: string) => game.dialogues.push(name),
      showActCard: (kicker: string) => game.acts.push(kicker),
      showActPlaque: (kicker: string) => game.acts.push(kicker),
    },
    audio: { uiClick: () => {} },
    camera: { focusOn: () => {}, flyTo: () => {}, getYaw: () => 0, getZoom: () => 40 },
    rng: { float: () => 0.5 },
    isCanalOpen: () => game.canalOpen,
    isHeritageVisited: () => false,
    getVisitedHeritage: () => [],
    setVisitedHeritage: () => {},
    setSitePhase: (phase: CaralMayorPhase) => (game.sitePhase = phase),
    playSiteRitual: () => game.rituals.push('burial'),
    revealDiscovery: (id: string) => game.revealed.push(id),
    drought: 0,
    droughtInstant: false,
    startEnvironmentalEvent: (event: string, instant = false) => {
      game.environmentEvents.push(event);
      if (event !== 'drought') return;
      game.drought = 1;
      game.droughtInstant = instant;
    },
    resolveMissionPoint: () => ({ x: 0, z: 0 }),
    siteBuilds: new Set<string>(),
    addSiteBuild: (id: string) => game.siteBuilds.add(id),
    environment: {} as Record<string, number>,
    runtime: {},
    looks: new Map<number, string>(),
    dressBuilding: (id: number, model: { type: string }) => game.looks.set(id, model.type),
    playerCenter: () => ({ x: 0, z: 0 }),
    employ: () => {},
    dismissUnit: (id: number) => game.units.delete(id),
    spawnScriptedUnit: (kind: UnitKind, owner: number, x: number, z: number) => {
      const unit = { id: 1000 + game.units.size, tag: '', owner, dead: false, kind, pos: { x, z } };
      game.units.set(unit.id, unit);
      return unit;
    },
  };
  return game;
}

function build(game: any, kind: BuildingKind, count: number): void {
  for (let i = 0; i < count; i++) {
    const id = game.buildings.size + 100;
    game.buildings.set(id, { id, owner: 0, kind, constructionComplete: true, dead: false, pos: { x: 0, z: 0 } });
  }
}

/** Put a mission in a given objective state, as a load would. */
function withStates(mission: Mission, states: Record<string, string>): void {
  const save = mission.toSave();
  mission.applySave({ ...save, objState: save.objState.map(([id, st]) => [id, states[id] ?? st]) });
}

/** The stone and fibre every Caral work turn takes, from the mission data. */
function turnMaterials(id: string): Record<string, number> {
  return { ...(CARAL.objectives.find((o) => o.id === id)!.consume?.materials ?? {}) };
}

describe('Caral model mission', () => {
  it('plays the four acts in order and ends with the community leaving for the coast', () => {
    const game = stubGame();
    let won: boolean | null = null;
    const mission = new Mission(game, CARAL, (win) => (won = win));
    // Áspero's three starting houses.
    build(game, BuildingKind.HOUSE, 3);
    expect(game.sitePhase).toBe('aspero');
    expect(mission.callableAt('caral_pyramid_mayor'), 'no start command before act III').toEqual([]);
    mission.start();
    const tick = (seconds = 1) => {
      for (let i = 0; i < seconds; i++) {
        // Once the city lives, its fishers and farmers keep at it.
        if (mission.city!.active) for (const source of ['fishing', 'farm']) game.recordHarvest(0, source, 3);
        mission.update(1, 0);
      }
    };
    tick(5);
    expect(game.dialogues[0]).toBe('Voz del valle');

    // Act I: fishing surplus, not a food balance (issue 378), then a house for the fishing families.
    game.players[0].resources.food = 300;
    tick(2);
    expect(mission.getObjectiveState('a1_pesca'), 'food in the bank is not fishing').toBe('activo');
    game.players[0].resources.food = 150;
    tick(2);
    expect(mission.getObjectiveProgress('a1_pesca')?.current).toBe(0);
    game.recordHarvest(0, 'fishing', 300);
    tick(2);
    expect(mission.getObjectiveState('a1_vivienda')).toBe('activo');
    tick(2);
    expect(mission.getObjectiveState('a1_vivienda'), 'the houses already standing are not «one more»').toBe('activo');
    expect(mission.getObjectiveProgress('a1_vivienda')?.current).toBe(0);
    // A load keeps the count of houses that stood when the goal began.
    mission.applySave(mission.toSave());
    tick(1);
    expect(mission.getObjectiveState('a1_vivienda')).toBe('activo');
    expect(game.acts, 'Áspero first: no valley before the house').toEqual([]);
    build(game, BuildingKind.HOUSE, 1);
    tick(2);

    // Áspero's Huaca grows by one platform: the Pyramid Mayor's provisioning and work turn, small.
    expect(game.acts, 'the Huaca before the valley').toEqual([]);
    expect(mission.getObjectiveState('a1_huaca_acopio')).toBe('activo');
    expect(mission.callableAt('aspero_huaca_idolos')).toEqual([
      expect.objectContaining({ ready: false, def: expect.objectContaining({ id: 'a1_huaca_obra' }) }),
    ]);
    const huaca = CARAL.objectives.find((o) => o.id === 'a1_huaca_acopio')!.stockpile!;
    game.players[0].resources = { food: huaca.food!, wood: huaca.wood!, silver: 0, stone: 0 };
    tick(2);
    expect(mission.getObjectiveState('a1_huaca_acopio')).toBe('completed');
    expect(mission.getObjectiveState('a1_huaca_obra'), 'the player starts the works').toBe('pendiente');
    expect(mission.activateObjective('a1_huaca_obra')).toBe(true);
    build(game, BuildingKind.CENTER, 1);
    tick(21);
    expect(game.sitePhase, 'the third platform stands').toBe('terrace');
    expect(game.players[0].resources.wood, 'the cane was laid').toBeCloseTo(0, 5);
    tick(2);
    expect(game.acts).toEqual(['Acto II · Generaciones después']);

    // Act II: fields, canal, storehouse and surplus.
    build(game, BuildingKind.FARM, 2);
    tick(2);
    game.canalOpen = true;
    tick(2);
    expect(game.environmentEvents).toContain('wet_season');
    build(game, BuildingKind.MILL, 1);
    tick(2);
    game.players[0].techs.add('cotton_nets');
    tick(2);
    game.players[0].resources.food = 500;
    tick(2);
    expect(game.acts).toHaveLength(2);
    // Nothing of the Pyramid Mayor stands before the works.
    expect(game.sitePhase).toBe('terrace');

    // Act III: the materials are gathered into the store first; the works cannot start before.
    const stock = CARAL.objectives.find((o) => o.id === 'a3_acopio')!.stockpile!;
    expect(mission.getObjectiveState('a3_acopio')).toBe('activo');
    expect(mission.callableAt('caral_pyramid_mayor')).toEqual([
      expect.objectContaining({ ready: false, def: expect.objectContaining({ id: 'a3_obra_terreno' }) }),
    ]);
    // Pressing it early neither starts the works nor queues them to start on their own.
    expect(mission.activateObjective('a3_obra_terreno')).toBe(false);
    game.players[0].resources = { food: stock.food! + 100, wood: stock.wood, silver: 0, stone: (stock.stone ?? 0) - 1 };
    tick(2);
    expect(mission.getObjectiveState('a3_acopio'), 'one stone short').toBe('activo');
    expect(mission.getObjectiveProgress('a3_acopio')?.stock).toContainEqual({
      resource: 'stone',
      have: (stock.stone ?? 0) - 1,
      need: stock.stone,
    });
    game.players[0].resources.stone = stock.stone;
    tick(2);
    expect(mission.getObjectiveState('a3_acopio')).toBe('completed');
    expect(mission.getObjectiveState('a3_obra_terreno'), 'the player starts the works').toBe('pendiente');
    tick(25);
    expect(game.sitePhase).toBe('terrace');
    expect(mission.callableAt('caral_pyramid_mayor')[0]!.ready).toBe(true);
    expect(mission.activateObjective('a3_obra_terreno')).toBe(true);

    // Three turns raise the platform, the shicra fill and the retaining walls from the stored materials.
    tick(21);
    expect(game.sitePhase).toBe('foundation');
    // The fill is shicra bags: it waits for the technique, researched in the communal store.
    tick(21);
    expect(game.sitePhase, 'no shicra fill before the technique').toBe('foundation');
    expect(mission.getObjectiveState('a3_obra_relleno')).toBe('pendiente');
    game.players[0].techs.add('caral_shicras');
    tick(1);
    expect(mission.getObjectiveState('a3_obra_relleno')).toBe('activo');
    tick(21);
    expect(game.sitePhase).toBe('fill');
    // The priest comes from a sacred-fire altar, marked in the residential sector since the provisioning.
    expect(mission.getObjectiveState('a3_altar')).toBe('activo');
    build(game, BuildingKind.FIRE_ALTAR, 1);
    tick(1);
    expect(mission.getObjectiveState('a3_altar')).toBe('completed');
    // The filled stage is buried with burnt offerings before the walls, and a priest leads the burial.
    expect(mission.getObjectiveState('a3_entierro')).toBe('activo');
    tick(21);
    expect(mission.getObjectiveState('a3_obra_muros'), 'no walls before the burial').toBe('pendiente');
    expect(game.rituals, 'nor its offerings').toEqual([]);
    game.units.set(9, { id: 9, tag: '', owner: 0, dead: false, kind: UnitKind.PRIEST, pos: { x: 0, z: 0 } });
    tick(13);
    expect(mission.getObjectiveState('a3_entierro')).toBe('completed');
    expect(game.rituals).toEqual(['burial']);
    expect(mission.getObjectiveState('a3_obra_muros')).toBe('activo');
    tick(21);
    expect(game.sitePhase).toBe('finished');
    expect(game.players[0].resources.stone, 'every stone of the project was used').toBeCloseTo(0, 5);
    expect(game.players[0].resources.wood, 'and every bundle of fibre').toBeCloseTo(0, 5);
    // The families eat too, so the store holds less than the crew alone would leave.
    expect(game.players[0].resources.food).toBeLessThan(stock.food! + 100 - 3 * 20 * 1.5);
    // After the Mayor the city rises building by building: each smaller complex from its own card, with its
    // own turn, and the families' houses are the player's.
    expect(game.siteBuilds.size, 'no complex rises with the Mayor').toBe(0);
    // The city is planned before it rises: the cards wait for the El Molino-style model.
    expect(mission.getObjectiveState('a3_planificacion')).toBe('activo');
    expect(mission.callableAt(CARAL_COMPLEX_IDS[0])[0]?.ready, 'no complex before the planning').toBe(false);
    game.players[0].techs.add('caral_planning');
    tick(1);
    expect(mission.getObjectiveState('a3_planificacion')).toBe('completed');
    for (const id of CARAL_COMPLEX_IDS) {
      const [turn] = mission.callableAt(id);
      expect(turn?.ready, id).toBe(true);
      game.players[0].resources = { food: 200, wood: 20, silver: 0, stone: 40 };
      expect(mission.activateObjective(turn!.def.id)).toBe(true);
      tick(21);
      expect(game.siteBuilds.has(id), id).toBe(true);
      expect(mission.getObjectiveState('a3_fuego'), 'no fire before the whole city').toBe('pendiente');
    }
    // The sacred fire needs a priest in the circle: the workers alone do not light it.
    const priest = game.units.get(9);
    game.units.delete(9);
    build(game, BuildingKind.HOUSE, 4);
    build(game, BuildingKind.SAWMILL, 1);
    build(game, BuildingKind.SMELTER, 1);
    game.canalOpen = true;
    game.players[0].resources = { food: 3000, wood: 400, silver: 0, stone: 200 };
    tick(25);
    expect(mission.getObjectiveState('a3_fuego'), 'no fire before its families live well').toBe('pendiente');
    // Fish and crops keep coming in while the houses are plastered and the workshops fill the store.
    tick(100);
    expect(mission.getObjectiveState('a3_familias')).toBe('completed');
    expect(mission.getObjectiveState('a3_bienes')).toBe('completed');
    expect(mission.getObjectiveState('a3_fuego')).toBe('activo');
    expect(mission.getObjectiveProgress('a3_fuego')?.lead).toEqual({
      unitKind: UnitKind.PRIEST,
      present: false,
    });
    expect(game.sitePhase, 'no fire without a priest').toBe('finished');
    game.units.set(9, priest);
    tick(25);
    // The city is in use first: the fair, the pilgrims and the sacred fire exist before the drought.
    expect(game.sitePhase).toBe('in_use');
    expect(game.acts).toHaveLength(2);
    expect(game.rituals).toEqual(['burial', 'burial']);
    // The consolidated city trades far: two merchants take the store's anchoveta and cotton to the fair,
    // and the drought waits for it.
    expect(mission.getObjectiveState('a3_feria')).toBe('activo');
    tick(25);
    expect(game.acts, 'no drought before the fair').toHaveLength(2);
    for (const id of [21, 22])
      game.units.set(id, { id, tag: '', owner: 0, dead: false, kind: UnitKind.MERCHANT, pos: { x: 0, z: 0 } });
    game.players[0].resources = { food: 200, wood: 100, silver: 0, stone: 0 };
    // Three barters, one group after another: the sierra's, the selva's and the north's.
    tick(9);
    expect(mission.getObjectiveState('a3_feria')).toBe('completed');
    tick(1);
    expect(game.players[0].resources.food, 'and the oca came back').toBeGreaterThan(200);
    expect(mission.getObjectiveState('a3_feria_selva'), 'the selva is still on the road').toBe('pendiente');
    tick(35);
    expect(mission.getObjectiveState('a3_feria_selva')).toBe('completed');
    expect(mission.getObjectiveState('a3_prosperidad'), 'the north has not come yet').toBe('pendiente');
    tick(36);
    expect(mission.getObjectiveState('a3_feria_norte')).toBe('completed');
    expect(game.players[0].resources.wood, 'the cotton went to the fair').toBeLessThanOrEqual(60);
    // Three dwellings are rebuilt on their stone platform before the city's last years.
    for (let i = 0; i < 90 && mission.getObjectiveState('a3_conjuntos') !== 'completed'; i++) {
      game.players[0].resources = { food: 900, wood: 200, silver: 0, stone: 100 };
      tick(1);
    }
    expect(mission.getObjectiveState('a3_conjuntos')).toBe('completed');
    expect([...game.looks.values()]).toContain('house_caral_platform');
    game.players[0].resources.stone = 0;
    tick(25);
    expect(game.acts).toHaveLength(3);

    // Act IV: the quake, the rains and the sand come first, and the families' choice is taken.
    expect(game.environmentEvents).toContain('earthquake');
    expect(game.drought).toBe(0);
    game.players[0].resources.food = 900;
    tick(95);
    // The drought starts; the dwellings are already granodiorite and the pyramid is sealed with
    // stone from the store.
    expect(game.drought).toBe(1);
    expect(game.environmentEvents).toContain('drought');
    expect(game.sitePhase).toBe('late');
    game.players[0].resources.stone = turnMaterials('a4_sellar').stone!;
    tick(21);
    expect(game.sitePhase).toBe('sealed');
    expect(won).toBeNull();
    tick(16);
    expect(won).toBe(true);
  });

  it('keeps the prosperity beat across a load and never completes it instantly', () => {
    const game = stubGame();
    const mission = new Mission(game, CARAL, () => {});
    mission.start();
    const save = mission.toSave();
    mission.applySave({
      ...save,
      timer: 100,
      objState: save.objState.map(([id, st]) => [id, id === 'a3_prosperidad' ? 'activo' : st]),
      activatedAt: undefined,
    });
    expect(mission.getObjectiveState('a3_prosperidad')).toBe('activo');
    for (let i = 0; i < 5; i++) mission.update(1, 0);
    expect(mission.getObjectiveState('a3_prosperidad'), 'an older save restarts the beat').toBe('activo');
    for (let i = 0; i < 20; i++) mission.update(1, 0);
    expect(mission.getObjectiveState('a3_prosperidad')).toBe('completed');
  });

  it('keeps a beat that was active from the start counting across a load', () => {
    const game = stubGame();
    const mission = new Mission(game, CARAL, () => {});
    mission.start();
    const save = mission.toSave();
    // A beat active from the start has no timestamp and counts from 0 (Arica's parley, saved at 4 s).
    mission.applySave({
      ...save,
      timer: 4,
      objState: save.objState.map(([id, st]) => [id, id === 'a3_prosperidad' ? 'activo' : st]),
      activatedAt: [],
    });
    expect(mission.getObjectiveProgress('a3_prosperidad')?.current).toBe(4);
  });

  it('waits for a beach cohort before the community departs', () => {
    const game = stubGame();
    const mission = new Mission(game, CARAL, () => {});
    expect(CARAL.objectives.find((o) => o.id === 'a4_partida')?.minUnits).toBe(3);
    mission.start();
    const save = mission.toSave();
    mission.applySave({
      ...save,
      objState: save.objState.map(([id, st]) => [id, id === 'a4_partida' ? 'activo' : st]),
    });
    // The town centre can still train workers, so one fisher left is a wait, not a lost mission.
    game.buildings.set(90, {
      id: 90,
      owner: 0,
      kind: BuildingKind.CENTER,
      constructionComplete: true,
      dead: false,
      pos: { x: 40, z: 40 },
    });
    // One fisher at the anchor is not the community.
    for (const id of [2, 3, 4]) game.units.delete(id);
    for (let i = 0; i < 20; i++) mission.update(1, 0);
    expect(mission.getObjectiveState('a4_partida')).toBe('activo');
    expect(mission.getObjectiveProgress('a4_partida')?.current).toBe(0);
    // Three workers gathered on the beach do complete it.
    for (const id of [2, 3]) {
      game.units.set(id, { id, tag: '', owner: 0, dead: false, kind: UnitKind.WORKER, pos: { x: 0, z: 0 } });
    }
    for (let i = 0; i < 16; i++) mission.update(1, 0);
    expect(mission.getObjectiveState('a4_partida')).toBe('completed');
  });

  it('trains its priests at the sacred-fire altar, a building only Caral has', () => {
    expect(CARAL.allowedBuildings).toContain(BuildingKind.FIRE_ALTAR);
    expect(CARAL.allowedUnits).toContain(UnitKind.PRIEST);
    expect(BUILDING_DEFS[BuildingKind.FIRE_ALTAR].trainable).toEqual([UnitKind.PRIEST]);
    expect(BUILDING_DEFS[BuildingKind.CENTER].trainable).not.toContain(UnitKind.PRIEST);
    expect(UNIT_ARCHETYPES[UnitKind.PRIEST].civs).toEqual([CivId.CARAL]);
    // The rites the priest leads: the stage burial, the sacred fire and the sealing.
    const led = CARAL.objectives.filter((o) => o.unitKind === UnitKind.PRIEST || o.leadKind === UnitKind.PRIEST);
    expect(led.map((o) => o.id)).toEqual(['a3_entierro', 'a3_fuego', 'a4_sellar']);
  });

  it('plans the city with a clay model and reads the sky at the fire altar', () => {
    expect(CARAL.allowedTechs).toEqual(expect.arrayContaining(['caral_planning', 'caral_astronomy']));
    const planning = TECHS.find((t) => t.id === 'caral_planning')!;
    expect(planning.building).toBe(BuildingKind.CENTER);
    expect(planning.requirements).toEqual(['caral_shicras']);
    expect(TECHS.find((t) => t.id === 'caral_astronomy')?.building).toBe(BuildingKind.FIRE_ALTAR);
    // The five complexes wait for the planning, and the planning opens with the finished Mayor.
    const complexes = CARAL.objectives.filter((o) => o.raisesBuild);
    expect(complexes).toHaveLength(CARAL_COMPLEX_IDS.length);
    expect(new Set(complexes.map((o) => o.requires))).toEqual(new Set(['a3_planificacion']));
  });

  it('opens the Lurihuasi barter once its merchants can be trained and closes it after three trades', () => {
    const game = stubGame();
    const mission = new Mission(game, CARAL, () => {});
    mission.start();
    game.mission = mission;
    expect(mission.getObjectiveState('obj_lurihuasi'), 'not in act I').toBe('pendiente');
    expect(mission.barterFor('caral_lurihuasi'), 'no route before act II').toBeNull();
    mission.objState.set('a1_valle', 'completed');
    mission.update(0.1, 0);
    expect(mission.getObjectiveState('obj_lurihuasi'), 'no store and no nets yet').toBe('pendiente');
    mission.objState.set('a2_redes', 'completed');
    mission.update(0.1, 0);
    expect(mission.getObjectiveState('obj_lurihuasi')).toBe('activo');
    expect(mission.activeDeliveryFor('caral_lurihuasi')?.def.returns).toEqual({ wood: 40 });
    for (let i = 0; i < 3; i++) expect(mission.recordDelivery('food', 50, undefined, 'caral_lurihuasi')).toBe(50);
    expect(mission.getObjectiveState('obj_lurihuasi')).toBe('completed');
    expect(mission.activeDeliveryFor('caral_lurihuasi'), 'the objective takes no fourth trade').toBeNull();
    // The merchants' route stays open after the objective is met.
    expect(mission.barterFor('caral_lurihuasi')?.id).toBe('obj_lurihuasi');
    expect(mission.barterPartners()).toEqual(['caral_lurihuasi']);
    expect(CARAL.allowedUnits).toContain(UnitKind.MERCHANT);
  });

  it('announces the assembly and the pyramid tour only once the walls stand', () => {
    const game = stubGame();
    const mission = new Mission(game, CARAL, () => {});
    mission.start();
    game.mission = mission;
    // Not listed from the opening, nor while the plaza is still a terrace.
    expect(mission.activeObjectives.map((o) => o.def.id)).not.toContain('obj_asamblea');
    withStates(mission, { a2_excedente: 'completed', a3_acopio: 'activo' });
    mission.update(0.1, 0);
    expect(mission.activeObjectives.map((o) => o.def.id)).not.toContain('obj_asamblea');
    expect(mission.getObjectiveState('obj_complejos'), 'no tour before its monuments exist').toBe('pendiente');
    expect(mission.inspectRadiusFor('caral_pyramid_mayor')).toBeNull();

    game.sitePhase = 'finished';
    mission.objState.set('a3_obra_muros', 'completed');
    mission.update(0.1, 0);
    expect(mission.getObjectiveState('obj_complejos'), 'no tour before the player raises the complexes').toBe(
      'pendiente',
    );
    // Completing the last complex retries the activations that waited for them (as `complete` does).
    for (const id of CARAL_COMPLEX_IDS)
      mission.objState.set(`a3_${id.replace('caral_pyramid_', 'complejo_')}`, 'completed');
    (mission as unknown as { retryDeferredActivations(): void }).retryDeferredActivations();
    mission.update(0.1, 0);
    expect(mission.getObjectiveState('obj_asamblea'), 'the assembly is announced, not started').toBe('pendiente');
    expect(
      mission.activeObjectives.map((o) => o.def.id),
      'and listed for the player',
    ).toContain('obj_asamblea');
    expect(mission.getObjectiveState('obj_complejos')).toBe('activo');
    expect(mission.inspectRadiusFor('caral_pyramid_mayor')).toBe(8);
    expect(game.revealed).toContain('caral_pyramid_mayor');
  });

  it('draws a goal marker for an active build objective with a location', () => {
    const game = stubGame();
    const mission = new Mission(game, CARAL, () => {});
    mission.start();
    const save = mission.toSave();
    mission.applySave({
      ...save,
      objState: save.objState.map(([id, st]) => [id, id === 'a2_campos' ? 'activo' : st]),
    });
    const goal = mission.activeGoals().find((g) => g.id === 'a2_campos');
    const def = CARAL.objectives.find((o) => o.id === 'a2_campos')!;
    expect(goal, 'the fields ring').toBeDefined();
    expect(goal!.radius).toBe(def.radius);
  });

  it('draws a goal marker for the active reach, hold and build objectives', () => {
    const game = stubGame();
    const mission = new Mission(game, CARAL, () => {});
    mission.start();
    const save = mission.toSave();
    mission.applySave({
      ...save,
      objState: save.objState.map(([id, st]) => [id, id === 'a1_valle' ? 'activo' : st]),
    });
    const ids = mission.activeGoals().map((goal) => goal.id);
    expect(ids).toContain('a1_valle');
    expect(
      ids.every((id) =>
        CARAL.objectives.some(
          (o) => o.id === id && (o.kind === 'reach' || o.kind === 'hold' || o.kind === 'build' || o.kind === 'gather'),
        ),
      ),
    ).toBe(true);
  });

  it('marks the anchoveta banks for the fishing goal at the start', () => {
    const game = stubGame();
    const mission = new Mission(game, CARAL, () => {});
    mission.start();
    const goal = mission.activeGoals().find((g) => g.id === 'a1_pesca');
    expect(goal, 'the fishing ring').toBeDefined();
    // Every authored bank (layout.fishing, map fractions) lies inside the ring (an absolute point).
    const pos = CARAL.objectives.find((o) => o.id === 'a1_pesca')!.pos!;
    expect(pos.ref).toBeUndefined();
    for (const bank of CARAL.layout!.fishing!) {
      expect(Math.hypot(bank.x * 320 - pos.dx, bank.z * 320 - pos.dz)).toBeLessThan(goal!.radius);
    }
  });

  it('shows the Pyramid Mayor works ring with the start button, before it is pressed', () => {
    const game = stubGame();
    const mission = new Mission(game, CARAL, () => {});
    mission.start();
    const save = mission.toSave();
    mission.applySave({
      ...save,
      objState: save.objState.map(([id, st]) => [id, id === 'a3_acopio' ? 'activo' : st]),
    });
    expect(mission.getObjectiveState('a3_obra_terreno')).toBe('pendiente');
    expect(mission.activeGoals().map((g) => g.id)).toContain('a3_obra_terreno');
    // The assembly is called once the walls stand, not while they rise.
    expect(mission.activeGoals().map((g) => g.id)).not.toContain('obj_asamblea');
  });

  it('keeps the optional assembly pending across a load', () => {
    const game = stubGame();
    const mission = new Mission(game, CARAL, () => {});
    const save = mission.toSave();
    mission.applySave({
      ...save,
      objState: save.objState.map(([id, st]) => [id, id === 'a3_obra_muros' ? 'completed' : st]),
    });
    expect(mission.getObjectiveState('obj_asamblea')).toBe('pendiente');
    // The plaza card can still invite the player to call it.
    expect(mission.canActivateObjective('obj_asamblea')).toBe(true);
  });

  it('puts the departure beach away from the fishing banks', () => {
    const size = CARAL.map.size;
    const departure = CARAL.objectives.find((o) => o.id === 'a4_partida')!;
    const anchor = CARAL.layout!.departure!;
    const point = { x: anchor.x * size, z: anchor.z * size };
    expect(departure.pos?.ref).toBe('departure');
    for (const bank of CARAL.layout!.fishing ?? []) {
      const distance = Math.hypot(point.x - bank.x * size, point.z - bank.z * size);
      expect(distance, `bank at ${bank.x},${bank.z}`).toBeGreaterThan((departure.radius ?? 8) + 4);
    }
  });

  it('pauses construction while the communal store is empty and resumes when refilled', () => {
    const game = stubGame();
    build(game, BuildingKind.MILL, 1);
    game.players[0].resources = { food: 0, silver: 0, ...turnMaterials('a3_obra_relleno') } as any;
    const mission = new Mission(game, CARAL, () => {});
    mission.start();
    const save = mission.toSave();
    mission.applySave({
      ...save,
      objState: save.objState.map(([id, st]) => [id, id === 'a3_obra_relleno' ? 'activo' : st]),
    });
    const progress = () => mission.getObjectiveProgress('a3_obra_relleno')?.current ?? -1;

    for (let i = 0; i < 21; i++) mission.update(1, 0);
    expect(progress()).toBe(0);
    expect(mission.getObjectiveState('a3_obra_relleno')).toBe('activo');

    game.players[0].resources.food = 31;
    for (let i = 0; i < 20; i++) mission.update(1, 0);
    expect(progress()).toBe(20);
    expect(mission.getObjectiveState('a3_obra_relleno')).toBe('completed');
    expect(game.sitePhase).toBe('fill');
    expect(game.players[0].resources.food).toBeCloseTo(1, 5);
  });

  it('keeps the work turn progress when the crew steps away and resumes on return', () => {
    const game = stubGame();
    build(game, BuildingKind.MILL, 1);
    game.players[0].resources = { food: 100, silver: 0, ...turnMaterials('a3_obra_relleno') } as any;
    const mission = new Mission(game, CARAL, () => {});
    mission.start();
    const save = mission.toSave();
    mission.applySave({
      ...save,
      objState: save.objState.map(([id, st]) => [id, id === 'a3_obra_relleno' ? 'activo' : st]),
    });
    const progress = () => mission.getObjectiveProgress('a3_obra_relleno')?.current ?? -1;

    for (let i = 0; i < 8; i++) mission.update(1, 0);
    expect(progress()).toBe(8);
    const paid = 100 - game.players[0].resources.food;
    // The crew leaves to gather: the turn pauses instead of restarting and charging again.
    for (const u of game.units.values()) u.pos = { x: 999, z: 999 };
    for (let i = 0; i < 10; i++) mission.update(1, 0);
    expect(progress()).toBe(8);
    expect(100 - game.players[0].resources.food).toBeCloseTo(paid, 5);
    // Three workers back on site finish the turn with the food already paid plus the rest.
    game.units.clear();
    for (const id of [1, 2, 3]) {
      game.units.set(id, { id, tag: '', owner: 0, dead: false, kind: UnitKind.WORKER, pos: { x: 0, z: 0 } });
    }
    for (let i = 0; i < 12; i++) mission.update(1, 0);
    expect(progress()).toBe(20);
    expect(mission.getObjectiveState('a3_obra_relleno')).toBe('completed');
    expect(100 - game.players[0].resources.food).toBeCloseTo(30, 5);
  });

  it('waits for the communal store before feeding the work turn', () => {
    const game = stubGame();
    game.players[0].resources = { food: 100, silver: 0, ...turnMaterials('a3_obra_relleno') } as any;
    const mission = new Mission(game, CARAL, () => {});
    mission.start();
    const save = mission.toSave();
    mission.applySave({
      ...save,
      objState: save.objState.map(([id, st]) => [id, id === 'a3_obra_relleno' ? 'activo' : st]),
    });
    const progress = () => mission.getObjectiveProgress('a3_obra_relleno')?.current ?? -1;

    for (let i = 0; i < 21; i++) mission.update(1, 0);
    expect(progress()).toBe(0);
    expect(game.players[0].resources.food).toBe(100);
    expect(game.toasts).toHaveLength(1);
    expect(game.toasts[0]).toContain('Depósito comunal');

    build(game, BuildingKind.MILL, 1);
    for (let i = 0; i < 21; i++) mission.update(1, 0);
    expect(progress()).toBe(20);
    expect(mission.getObjectiveState('a3_obra_relleno')).toBe('completed');
  });

  it('restores the pyramid phase from the fired triggers of a save', () => {
    const game = stubGame();
    const mission = new Mission(game, CARAL, () => {});
    const save = mission.toSave();
    mission.applySave({ ...save, fired: ['t_a3_obra_relleno', 't_a3_obra_muros'] });
    expect(game.sitePhase).toBe('finished');
  });

  it('restores the most recently fired phase, not the last one listed', () => {
    const game = stubGame();
    const mission = new Mission(game, CARAL, () => {});
    const save = mission.toSave();
    mission.applySave({
      ...save,
      fired: ['t_a3_obra_relleno', 't_a3_obra_muros'],
      lastFired: [
        ['t_a3_obra_relleno', 900],
        ['t_a3_obra_muros', 600],
      ],
    });
    expect(game.sitePhase).toBe('fill');
  });

  it('restores the winter flood from a save that already opened the canal', () => {
    const game = stubGame();
    const mission = new Mission(game, CARAL, () => {});
    mission.applySave({ ...mission.toSave(), fired: ['t_a2_canal'] });
    expect(game.environmentEvents).toContain('wet_season');
  });

  it('restores the drought of a save that passed act IV without replaying its effects', () => {
    const game = stubGame();
    const mission = new Mission(game, CARAL, () => {});
    mission.applySave({ ...mission.toSave(), fired: ['t_a4_arena'] });
    expect(game.drought).toBe(1);
    expect(game.droughtInstant).toBe(true);
  });

  it('takes each turn’s stone and fibre from the store and pauses, naming it, when one runs short', () => {
    const game = stubGame();
    build(game, BuildingKind.MILL, 1);
    const materials = turnMaterials('a3_obra_relleno');
    expect(materials.wood, 'the shicra fill uses fibre').toBeGreaterThan(0);
    game.players[0].resources = { food: 100, silver: 0, stone: materials.stone, wood: 0 } as any;
    const mission = new Mission(game, CARAL, () => {});
    mission.start();
    withStates(mission, { a3_obra_relleno: 'activo' });
    for (let i = 0; i < 10; i++) mission.update(1, 0);
    expect(mission.getObjectiveProgress('a3_obra_relleno')?.current).toBe(0);
    expect(game.toasts).toHaveLength(1);
    expect(game.toasts[0]).toContain('madera');
    expect(game.players[0].resources.stone, 'nothing is spent while it waits').toBe(materials.stone);

    game.players[0].resources.wood = materials.wood;
    for (let i = 0; i < 10; i++) mission.update(1, 0);
    const half = mission.getObjectiveProgress('a3_obra_relleno')!;
    expect(half.current).toBe(10);
    expect(half.materials).toContainEqual({ resource: 'wood', total: materials.wood, left: materials.wood! / 2 });
    expect(game.players[0].resources.wood).toBeCloseTo(materials.wood! / 2, 5);
    for (let i = 0; i < 10; i++) mission.update(1, 0);
    expect(mission.getObjectiveState('a3_obra_relleno')).toBe('completed');
    expect(game.players[0].resources.wood).toBeCloseTo(0, 5);
    expect(game.players[0].resources.stone).toBeCloseTo(0, 5);
  });

  it('keeps the start of the works waiting for the player across a load', () => {
    const game = stubGame();
    const mission = new Mission(game, CARAL, () => {});
    mission.start();
    withStates(mission, { a3_acopio: 'completed' });
    for (let i = 0; i < 5; i++) mission.update(1, 0);
    expect(mission.getObjectiveState('a3_obra_terreno')).toBe('pendiente');
    expect(
      mission.activeObjectives.map((o) => o.def.id),
      'listed with its button',
    ).toContain('a3_obra_terreno');
    const reloaded = new Mission(game, CARAL, () => {});
    reloaded.applySave(mission.toSave());
    expect(reloaded.callableAt('caral_pyramid_mayor')[0]?.ready).toBe(true);
  });

  it('says goodbye over what the player raised, and skips what no longer stands', () => {
    const game = stubGame();
    const mission = new Mission(game, CARAL, () => {});
    game.mission = mission;
    const places = () => mission.farewellShots().map((shot) => shot.title);
    expect(places()).toEqual(['Áspero', 'La Pirámide Mayor']);
    build(game, BuildingKind.HOUSE, 5);
    build(game, BuildingKind.FARM, 2);
    [...game.buildings.values()][0].dead = true;
    [...game.buildings.values()][1].constructionComplete = false;
    expect(places()).toEqual(['Áspero', 'Las chacras del valle', 'Las casas de Caral', 'La Pirámide Mayor']);
    expect(mission.farewellShots()[2]!.text).toContain('Levantaste 3 casas');
  });
});
