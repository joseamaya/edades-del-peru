import { describe, it, expect } from 'vitest';
import { Mission } from '../src/campaign/Mission';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { BuildingKind, Era, UnitKind } from '../src/core/types';
import { CHAVIN_PHASE_PLAN } from '../src/model/defs/chavinCity';
import { CHAVIN_HEIGHTMAP, CHAVIN_HEIGHTMAP_SIZE } from '../src/model/defs/chavinHeightmap';

const CHAVIN = MISSIONS.find((m) => m.id === 'm2_chavin')!;

/** Minimal headless game: every map point resolves to the origin, so one worker stands on all of them. */
function stubGame() {
  const game: any = {
    players: [
      { resources: { food: 0, wood: 0, silver: 0, stone: 0 }, era: Era.REGIONAL_STATES, techs: new Set<string>() },
    ],
    units: new Map(
      [1, 2, 3, 4].map((id) => [
        id,
        { id, tag: '', owner: 0, dead: false, kind: UnitKind.WORKER, pos: { x: 0, z: 0 } },
      ]),
    ),
    buildings: new Map(),
    buildingName: (kind: BuildingKind) => (kind === BuildingKind.MILL ? 'Depósito' : String(kind)),
    sitePhase: 'community',
    sitePhasePlan: CHAVIN_PHASE_PLAN,
    canalOpen: false,
    acts: [] as string[],
    dialogues: [] as string[],
    revealed: [] as string[],
    visited: new Set<string>(),
    toasts: [] as string[],
    hasBuildings: () => true,
    spawned: [] as string[],
    spawnScriptedUnit(kind: string) {
      this.spawned.push(kind);
      return { id: 0 };
    },
    getPaused: () => false,
    isCinematicActive: () => false,
    togglePause: () => {},
    playIntro: () => {},
    loop: { start: () => {} },
    isCanalOpen: () => game.canalOpen,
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
    camera: {
      focusOn: () => {},
      getYaw: () => 0,
      getZoom: () => 30,
      flyTo: () => {},
    },
    rng: { float: () => 0.5 },
    isHeritageVisited: (id: string) => game.visited.has(id),
    getVisitedHeritage: () => [...game.visited],
    setVisitedHeritage: (ids: string[]) => (game.visited = new Set(ids)),
    setSitePhase: (phase: string) => (game.sitePhase = phase),
    revealDiscovery: (id: string) => game.revealed.push(id),
    startEnvironmentalEvent: () => {},
    environment: {},
    runtime: {
      adjustStock: (_owner: number, delta: Record<string, number>) => {
        for (const [k, n] of Object.entries(delta)) game.players[0].resources[k] += n;
      },
    },
    harvestedBy: () => 0,
    dressBuilding: () => {},
    playerCenter: () => ({ x: 0, z: 0 }),
    employ: () => {},
    playSiteRitual: () => {},
    resolveMissionPoint: () => ({ x: 0, z: 0 }),
  };
  return game;
}

function build(game: any, kind: BuildingKind, count: number): void {
  for (let i = 0; i < count; i++) {
    const id = game.buildings.size + 100;
    game.buildings.set(id, { id, owner: 0, kind, constructionComplete: true, dead: false, pos: { x: 0, z: 0 } });
  }
}

function addPriest(game: any): void {
  const id = game.units.size + 100;
  game.units.set(id, { id, tag: '', owner: 0, dead: false, kind: UnitKind.PRIEST, pos: { x: 0, z: 0 } });
}

function stock(game: any, values: Partial<Record<'food' | 'wood' | 'silver' | 'stone', number>>): void {
  game.players[0].resources = { food: 0, wood: 0, silver: 0, stone: 0, ...values };
}

/** A mission with the first mound's work turn already active and a Depósito in place. */
function workTurnGame(): { game: any; mission: Mission } {
  const game = stubGame();
  build(game, BuildingKind.MILL, 1);
  const mission = new Mission(game, CHAVIN, () => {});
  mission.start();
  const save = mission.toSave();
  mission.applySave({
    ...save,
    objState: save.objState.map(([id, state]) => [
      id,
      id === 'a1_monticulo' ? 'activo' : id === 'a1_acopio' ? 'completed' : state,
    ]),
  });
  return { game, mission };
}

describe('Chavín model mission', () => {
  it('plays the four acts: community, mound, water, plazas, oracle and the documented decline', () => {
    const game = stubGame();
    let won: boolean | null = null;
    const mission = new Mission(game, CHAVIN, (win) => (won = win));
    expect(game.sitePhase).toBe('community');
    expect(mission.callableAt('chavin_edificio_b'), 'no start command before act I').toEqual([]);
    mission.start();
    const tick = (seconds = 1) => {
      for (let i = 0; i < seconds; i++) mission.update(1, 0);
    };
    /** Live until a city goal is met, with full stores. */
    const live = (cap: number, id: string) => {
      for (let i = 0; i < cap && mission.getObjectiveState(id) !== 'completed'; i++) {
        stock(game, { food: 4000, wood: 2000, stone: 2000 });
        tick(1);
      }
      expect(mission.getObjectiveState(id), id).toBe('completed');
    };
    tick(5);
    expect(game.dialogues[0]).toBe('Voz de la comunidad');
    // Act I: explore (the stub worker is on every point), the store, the quarry and the first work turn.
    tick(2);
    build(game, BuildingKind.MILL, 1);
    stock(game, { food: 1000, wood: 1000, stone: 1000 });
    tick(2);
    expect(mission.getObjectiveState('a1_acopio')).toBe('completed');
    const startMound = mission.callableAt('chavin_edificio_b')[0]!;
    expect(startMound.def.id).toBe('a1_monticulo');
    expect(startMound.ready).toBe(true);
    expect(mission.activateObjective('a1_monticulo')).toBe(true);
    tick(19);
    expect(game.sitePhase).toBe('separate_mound');
    expect(game.acts).toEqual(['Acto II · Generaciones después']);
    // Act II: platforms, the drainage gate, the gallery and the chacras.
    stock(game, { food: 2000, wood: 2000, stone: 2000 });
    tick(2);
    const startPlatforms = mission.callableAt('chavin_edificio_b')[0]!;
    expect(startPlatforms.def.id).toBe('a2_plataformas');
    mission.activateObjective('a2_plataformas');
    tick(19);
    expect(game.sitePhase).toBe('expansion');
    game.canalOpen = true;
    tick(2);
    expect(mission.getObjectiveState('a2_canal')).toBe('completed');
    build(game, BuildingKind.FARM, 2);
    build(game, BuildingKind.HOUSE, 3);
    stock(game, { food: 2000, wood: 2000, stone: 2000 });
    tick(17);
    expect(mission.getObjectiveState('a2_galeria')).toBe('completed');
    // The extra hands may already have finished consolidating: the phase is what matters.
    expect(mission.getObjectiveState('a2_consolidar')).not.toBe('pendiente');
    tick(19);
    expect(game.sitePhase).toBe('consolidation');
    expect(game.acts).toHaveLength(2);
    // Act III: bowls and llamas, fine stone, stonework, the Circular Plaza and the Portada.
    build(game, BuildingKind.SAWMILL, 1);
    build(game, BuildingKind.INSTITUTE, 1);
    stock(game, { food: 2000, wood: 2000, stone: 2000 });
    game.players[0].techs.add('chavin_stonework');
    tick(2);
    const startPlaza = mission.callableAt('chavin_plaza_circular')[0]!;
    expect(startPlaza.def.id).toBe('a3_plaza');
    mission.activateObjective('a3_plaza');
    tick(19);
    expect(game.sitePhase).toBe('plazas');
    const startPortada = mission.callableAt('chavin_edificio_a')[0]!;
    expect(startPortada.def.id).toBe('a3_portada');
    mission.activateObjective('a3_portada');
    tick(19);
    expect(game.sitePhase).toBe('black_white');
    expect(game.spawned, 'the player trains the specialist').not.toContain('priest');
    expect(mission.unitsTrainedAt(BuildingKind.CENTER)).toEqual([UnitKind.PRIEST]);
    addPriest(game);
    // The water rite closes and reopens the same gate.
    game.canalOpen = false;
    tick(2);
    expect(mission.getObjectiveState('a3_agua')).toBe('completed');
    game.canalOpen = true;
    tick(2);
    expect(mission.getObjectiveState('a3_agua_abrir')).toBe('completed');
    stock(game, { food: 2000, wood: 2000, stone: 2000 });
    tick(21);
    expect(mission.getObjectiveState('a3_lanzon')).toBe('completed');
    // The great pilgrimage waits for groups received and for a city that lives well.
    expect(mission.getObjectiveState('a3_gran_peregrinacion')).not.toBe('completed');
    build(game, BuildingKind.HOUSE, 4);
    live(400, 'a3_gran_peregrinacion');
    expect(mission.getObjectiveState('a3_bienes')).toBe('completed');
    expect(mission.getObjectiveState('a3_visitantes')).toBe('completed');
    expect(game.acts).toHaveLength(3);
    // Act IV: the Edificio A, pututos, the fair, the optional tour, the maintenance and the closing.
    const startA = mission.callableAt('chavin_edificio_a')[0]!;
    expect(startA.def.id).toBe('a4_edificio_a');
    mission.activateObjective('a4_edificio_a');
    tick(19);
    expect(game.sitePhase).toBe('apogee');
    stock(game, { food: 4000, wood: 2000, stone: 2000 });
    tick(21);
    expect(mission.getObjectiveState('a4_pututos')).toBe('completed');
    expect(mission.getObjectiveState('a4_mantenimiento'), 'no shoring up before the height').toBe('pendiente');
    // The tour stays completable as optional flavour.
    for (const id of [
      'chavin_plaza_circular',
      'chavin_edificio_b',
      'chavin_edificio_a',
      'chavin_portada',
      'chavin_galeria',
    ]) {
      game.visited.add(id);
    }
    tick(2);
    expect(mission.getObjectiveState('a4_recorrido')).toBe('completed');
    build(game, BuildingKind.MARKET, 1);
    tick(2);
    expect(mission.getObjectiveState('a4_mercado')).toBe('completed');
    live(500, 'a4_feria');
    live(200, 'a4_patios');
    build(game, BuildingKind.SMELTER, 1);
    game.players[0].resources.silver = 60;
    for (let i = 0; i < 200 && !mission.goodsReady(CHAVIN.objectives.find((o) => o.id === 'a4_ofrenda')!); i++) {
      stock(game, { food: 4000, wood: 2000, stone: 2000, silver: 60 });
      tick(1);
    }
    expect(mission.recordGoodsDelivery('a4_ofrenda')).toBe(1);
    stock(game, { food: 4000, wood: 2000, stone: 2000 });
    // Two more pairs of hands: the quake asks for a crew of six.
    for (const id of [90, 91, 92])
      game.units.set(id, { id, tag: '', owner: 0, dead: false, kind: UnitKind.WORKER, pos: { x: 0, z: 0 } });
    // The quake, the timbers and the gallery, the support walls and the last gathering.
    tick(110);
    expect(mission.getObjectiveState('a4_apuntalar')).toBe('completed');
    expect(mission.getObjectiveState('a4_levantar'), 'nothing fell').toBe('pendiente');
    expect(game.sitePhase).toBe('decline');
    expect(won).toBe(true);
  });

  it('keeps the centre tour optional: the final works do not wait for it', () => {
    const tour = CHAVIN.objectives.find((o) => o.id === 'a4_recorrido')!;
    expect(tour.optional).toBe(true);
    const works = CHAVIN.objectives.find((o) => o.id === 'a4_mantenimiento')!;
    expect(works.requiresAll).not.toContain('a4_recorrido');
    // The tour's own trigger is flavour only: it must not be what unlocks the ending.
    const recorrido = CHAVIN.triggers.find((t) => t.id === 't_a4_recorrido')!;
    expect(recorrido.effects.some((e) => e.type === 'objective')).toBe(false);
  });

  it('pauses a work turn while the Depósito has no food and resumes when it is refilled', () => {
    const { game, mission } = workTurnGame();
    const progress = () => mission.getObjectiveProgress('a1_monticulo')?.current ?? -1;
    for (let i = 0; i < 19; i++) mission.update(1, 0);
    expect(progress()).toBe(0);
    expect(mission.getObjectiveState('a1_monticulo')).toBe('activo');
    expect(game.toasts.length).toBeGreaterThan(0);

    stock(game, { food: 100, wood: 100, stone: 100 });
    for (let i = 0; i < 18; i++) mission.update(1, 0);
    expect(mission.getObjectiveState('a1_monticulo')).toBe('completed');
  });

  it('raises a work turn faster with more hands', () => {
    const progressAfter = (hands: number): number => {
      const { game, mission } = workTurnGame();
      for (const id of [2, 3, 4].slice(0, 4 - hands)) game.units.delete(id);
      stock(game, { food: 1000, wood: 1000, stone: 1000 });
      for (let i = 0; i < 4; i++) mission.update(1, 0);
      return mission.getObjectiveProgress('a1_monticulo')?.current ?? 0;
    };
    expect(progressAfter(1)).toBeCloseTo(4, 5);
    // Four hands work at the 2x cap, not four times.
    expect(progressAfter(4)).toBeCloseTo(8, 5);
  });

  it('slows a work turn when the store is short instead of stopping it', () => {
    const { game, mission } = workTurnGame();
    for (const id of [2, 3, 4]) game.units.delete(id);
    // One second of work needs ~2.78 stone: a single stone lays ~0.36 s, not none.
    stock(game, { food: 1000, wood: 1000, stone: 1 });
    mission.update(1, 0);
    const progress = mission.getObjectiveProgress('a1_monticulo')?.current ?? 0;
    expect(progress).toBeGreaterThan(0);
    expect(progress).toBeLessThan(1);
    expect(game.players[0].resources.stone).toBeCloseTo(0, 5);
  });

  it('traces the drainage canal downhill', () => {
    const path = CHAVIN.layout?.canal?.path ?? [];
    expect(path.length).toBeGreaterThan(2);
    const heightAt = (p: { x: number; z: number }) => {
      const ix = Math.round(p.x * (CHAVIN_HEIGHTMAP_SIZE - 1));
      const iz = Math.round(p.z * (CHAVIN_HEIGHTMAP_SIZE - 1));
      return CHAVIN_HEIGHTMAP[iz * CHAVIN_HEIGHTMAP_SIZE + ix]!;
    };
    const heights = path.map(heightAt);
    for (let i = 1; i < heights.length; i++) {
      expect(heights[i], `point ${i}: ${heights[i - 1]} -> ${heights[i]}`).toBeLessThanOrEqual(heights[i - 1]! + 0.3);
    }
  });

  it('takes leave of each act before the last in one line, with its basis', () => {
    const acts = CHAVIN.triggers.flatMap((t) => t.effects.flatMap((fx) => (fx.type === 'act' ? [fx] : [])));
    expect(acts.map((fx) => fx.closing?.act)).toEqual(['Acto I', 'Acto II', 'Acto III']);
    for (const { closing } of acts) {
      expect(closing!.text.length, closing!.act).toBeLessThanOrEqual(115);
      expect(closing!.basis, closing!.act).toBeTruthy();
    }
  });

  it('goes over what the player raised in its farewell, and skips what is not there', () => {
    const game = stubGame();
    const mission = new Mission(game, CHAVIN, () => {});
    const places = () => mission.farewellShots().map((shot) => shot.title);
    expect(places()).toEqual(['La Plaza Circular', 'El templo']);
    build(game, BuildingKind.HOUSE, 6);
    build(game, BuildingKind.SMELTER, 1);
    expect(places()).toEqual([
      'Las casas del Wacheqsa',
      'El taller de hueso y concha',
      'La Plaza Circular',
      'El templo',
    ]);
    expect(mission.farewellShots()[0]!.text).toContain('Levantaste 6 casas');
  });

  it('restores the site phase from the fired triggers of a save', () => {
    const game = stubGame();
    const mission = new Mission(game, CHAVIN, () => {});
    mission.start();
    mission.applySave({
      ...mission.toSave(),
      fired: ['t_a2_plataformas', 't_a2_consolidar'],
      lastFired: [
        ['t_a2_plataformas', 600],
        ['t_a2_consolidar', 900],
      ],
    });
    expect(game.sitePhase).toBe('consolidation');
  });
});
