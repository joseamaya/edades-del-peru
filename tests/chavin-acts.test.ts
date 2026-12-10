import { describe, it, expect } from 'vitest';
import { Mission } from '../src/campaign/Mission';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { BuildingKind, Era, UnitKind } from '../src/core/types';
import { CHAVIN_PHASE_PLAN } from '../src/model/defs/chavinCity';

const CHAVIN = MISSIONS.find((m) => m.id === 'm2_chavin')!;

/** Minimal headless game: every map point resolves to the origin, so one worker stands on all of them. */
function stubGame() {
  const game: any = {
    players: [
      { resources: { food: 0, wood: 0, silver: 100, stone: 0 }, era: Era.REGIONAL_STATES, techs: new Set<string>() },
    ],
    units: new Map(
      [1, 2, 3, 4].map((id) => [
        id,
        { id, tag: '', owner: 0, dead: false, kind: UnitKind.WORKER, pos: { x: 0, z: 0 } },
      ]),
    ),
    buildings: new Map(),
    buildingName: (kind: BuildingKind) => (kind === BuildingKind.MILL ? 'Depósito' : String(kind)),
    sitePhase: 'old_temple_foundation',
    sitePhasePlan: CHAVIN_PHASE_PLAN,
    acts: [] as string[],
    dialogues: [] as string[],
    revealed: [] as string[],
    visited: new Set<string>(),
    toasts: [] as string[],
    hasBuildings: () => true,
    spawned: [] as string[],
    spawnScriptedUnit(kind: string) {
      this.spawned.push(kind);
      return null;
    },
    getPaused: () => false,
    isCinematicActive: () => false,
    togglePause: () => {},
    playIntro: () => {},
    loop: { start: () => {} },
    hud: {
      showBriefing: (_d: unknown, cb: () => void) => cb(),
      isMissionCardOpen: () => false,
      showToast: (text: string) => game.toasts.push(text),
      announceObjective: () => {},
      showDialogue: (name: string) => game.dialogues.push(name),
      showActCard: (kicker: string) => game.acts.push(kicker),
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

function deliver(mission: Mission, game: any, heritage: string, amount: number): void {
  while (mission.activeDeliveryFor(heritage)) {
    game.players[0].resources.food = 1000;
    if (mission.recordDelivery('food', 50) <= 0) break;
    if (amount-- <= 0) break;
  }
}

describe('Chavín model mission', () => {
  it('plays the four acts: the oracle, the two temple works and the documented decline', () => {
    const game = stubGame();
    let won: boolean | null = null;
    const mission = new Mission(game, CHAVIN, (win) => (won = win));
    expect(game.sitePhase).toBe('old_temple_foundation');
    expect(mission.callableAt('chavin_edificio_b'), 'no start command before act II').toEqual([]);
    mission.start();
    const tick = (seconds = 1) => {
      for (let i = 0; i < seconds; i++) mission.update(1, 0);
    };
    tick(5);
    expect(game.dialogues[0]).toBe('Voz de los peregrinos');

    // Act I: the party reaches the centre and hands over the first offerings of food.
    tick(2);
    expect(mission.getObjectiveState('a1_ofrenda')).toBe('activo');
    deliver(mission, game, 'chavin_edificio_b', 2);
    tick(2);
    expect(game.acts).toEqual(['Acto II · Generaciones después']);

    // Act II: depot, andenes, provisioning, the Old Temple's two work turns, pilgrims and fair.
    build(game, BuildingKind.MILL, 1);
    build(game, BuildingKind.FARM, 2);
    build(game, BuildingKind.MARKET, 1);
    game.players[0].resources = { food: 1000, wood: 1000, silver: 100, stone: 1000 };
    tick(2);
    expect(mission.getObjectiveState('a2_deposito')).toBe('completed');
    expect(mission.getObjectiveState('a2_campos')).toBe('completed');
    expect(mission.getObjectiveState('a2_acopio')).toBe('completed');
    expect(mission.getObjectiveState('a2_feria')).toBe('completed');
    // Nothing of the Old Temple's finished masonry stands before the works.
    expect(game.sitePhase).toBe('old_temple_foundation');

    const startOld = mission.callableAt('chavin_edificio_b')[0]!;
    expect(startOld.def.id).toBe('a2_obra_plataforma');
    expect(startOld.ready).toBe(true);
    expect(mission.activateObjective('a2_obra_plataforma')).toBe(true);
    tick(21);
    expect(game.sitePhase).toBe('old_temple_wings');
    tick(21);
    expect(game.sitePhase).toBe('old_temple');
    expect(mission.getObjectiveState('a2_peregrinaje')).toBe('activo');
    // The hosting eats the store down: Act III opens short of the New Temple's stockpile.
    game.players[0].resources = { food: 200, wood: 100, silver: 100, stone: 0 };
    tick(61);
    expect(game.acts).toHaveLength(2);
    expect(mission.getObjectiveState('a3_acopio')).toBe('activo');

    // Act III: the New Temple's two work turns, research and the great pilgrimage.
    expect(game.sitePhase).toBe('new_temple_foundation');
    game.players[0].resources = { food: 2000, wood: 2000, silver: 100, stone: 2000 };
    tick(2);
    expect(mission.getObjectiveState('a3_acopio')).toBe('completed');
    const startNew = mission.callableAt('chavin_edificio_a')[0]!;
    expect(startNew.def.id).toBe('a3_obra_cuerpo');
    expect(startNew.ready).toBe(true);
    expect(mission.activateObjective('a3_obra_cuerpo')).toBe(true);
    tick(21);
    expect(game.sitePhase).toBe('new_temple_body');
    tick(21);
    expect(game.sitePhase).toBe('new_temple');
    game.players[0].techs.add('chavin_pilgrimage');
    tick(2);
    expect(mission.getObjectiveState('a3_intercambio')).toBe('completed');
    expect(mission.getObjectiveState('a3_peregrinaje')).toBe('activo');
    game.players[0].resources.food = 2000;
    tick(91);
    expect(game.acts).toHaveLength(3);
    expect(game.sitePhase).toBe('apogee');

    // Act IV: walk the five cards; the fair goes out with the decline, then the silent beat.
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
    expect(game.sitePhase).toBe('decline');
    expect(mission.getObjectiveState('a4_silencio')).toBe('activo');
    tick(21);
    expect(won).toBe(true);
  });

  it('pauses a work turn while the Depósito has no food and resumes when it is refilled', () => {
    const game = stubGame();
    build(game, BuildingKind.MILL, 1);
    const mission = new Mission(game, CHAVIN, () => {});
    mission.start();
    const save = mission.toSave();
    mission.applySave({
      ...save,
      objState: save.objState.map(([id, state]) => [
        id,
        id === 'a2_obra_plataforma' ? 'activo' : id === 'a2_acopio' ? 'completed' : state,
      ]),
    });
    const progress = () => mission.getObjectiveProgress('a2_obra_plataforma')?.current ?? -1;
    for (let i = 0; i < 21; i++) mission.update(1, 0);
    expect(progress()).toBe(0);
    expect(mission.getObjectiveState('a2_obra_plataforma')).toBe('activo');
    expect(game.toasts.length).toBeGreaterThan(0);

    game.players[0].resources = { food: 100, wood: 100, silver: 100, stone: 100 };
    for (let i = 0; i < 20; i++) mission.update(1, 0);
    expect(mission.getObjectiveState('a2_obra_plataforma')).toBe('completed');
  });

  it('restores the site phase from the fired triggers of a save', () => {
    const game = stubGame();
    const mission = new Mission(game, CHAVIN, () => {});
    mission.start();
    mission.applySave({
      ...mission.toSave(),
      fired: ['t_a2_obra_plataforma', 't_a2_obra_cuerpo'],
      lastFired: [
        ['t_a2_obra_plataforma', 600],
        ['t_a2_obra_cuerpo', 900],
      ],
    });
    expect(game.sitePhase).toBe('old_temple');
  });
});
