import { describe, it, expect } from 'vitest';
import { Mission } from '../src/campaign/Mission';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { BuildingKind, Era, UnitKind } from '../src/core/types';
import { MOCHE_PHASE_PLAN } from '../src/model/defs/mocheChimuCity';

const MOCHE = MISSIONS.find((m) => m.id === 'm3_moche_recuay')!;

/** Minimal headless game: every map point resolves to the origin, so one worker stands on all of them. */
function stubGame() {
  let nextId = 100;
  const game: any = {
    players: [
      {
        resources: { food: 0, wood: 0, silver: 100, stone: 0 },
        era: Era.REGIONAL_STATES,
        techs: new Set<string>(),
      },
    ],
    units: new Map(
      [1, 2, 3, 4].map((id) => [
        id,
        { id, tag: '', owner: 0, dead: false, kind: UnitKind.WORKER, pos: { x: 0, z: 0 } },
      ]),
    ),
    buildings: new Map(),
    canalOpen: false,
    isCanalOpen() {
      return this.canalOpen;
    },
    toggleCanal() {
      this.canalOpen = !this.canalOpen;
    },
    buildingName: (kind: BuildingKind) => (kind === BuildingKind.MILL ? 'Depósito' : String(kind)),
    sitePhase: 'old_temple',
    sitePhasePlan: MOCHE_PHASE_PLAN,
    acts: [] as string[],
    dialogues: [] as string[],
    revealed: [] as string[],
    visited: new Set<string>(),
    toasts: [] as string[],
    hasBuildings: () => true,
    spawned: [] as string[],
    spawnScriptedUnit(kind: string, owner: number, x: number, z: number) {
      const unit: any = {
        id: nextId++,
        kind,
        owner,
        dead: false,
        hp: 100,
        maxHp: 100,
        pos: { x, z },
        yaw: 0,
        targetYaw: 0,
        orderQueue: [] as unknown[],
        combatStance: 'agresivo',
        stats: { speed: 2.4, attackSpeed: 1 },
        setCombatStance(stance: string) {
          unit.combatStance = stance;
        },
        issueOrder() {
          unit.orderQueue.push({});
        },
        takeDamage: () => {},
      };
      this.units.set(unit.id, unit);
      this.spawned.push(kind);
      return unit;
    },
    enemiesNear: () => [],
    playerCenter: () => ({ x: 0, z: 0 }),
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

describe('Moche model mission', () => {
  it('plays the four acts: the Luna from the Depósito, the frontier and the elite exchange', () => {
    const game = stubGame();
    let won: boolean | null = null;
    const mission = new Mission(game, MOCHE, (win) => (won = win));
    expect(game.sitePhase).toBe('old_temple');
    expect(mission.callableAt('moche_huaca_luna'), 'no start command before the stockpile').toEqual([]);
    mission.start();
    const tick = (seconds = 1) => {
      for (let i = 0; i < seconds; i++) mission.update(1, 0);
    };
    tick(5);
    expect(game.dialogues[0]).toBe('Voz de los valles moche');

    // Act I: open the canal and sow two irrigated plots.
    game.toggleCanal();
    tick(1);
    build(game, BuildingKind.FARM, 2);
    tick(2);
    expect(mission.getObjectiveState('a1_campos')).toBe('completed');
    expect(game.acts).toEqual(['Acto II · La obra de la Luna']);

    // Act II: the Depósito, the stockpile and the two work turns that fill and finish the Luna.
    build(game, BuildingKind.MILL, 1);
    game.players[0].resources = { food: 1000, wood: 1000, silver: 100, stone: 1000 };
    tick(2);
    expect(mission.getObjectiveState('a2_deposito')).toBe('completed');
    expect(mission.getObjectiveState('a2_acopio')).toBe('completed');
    expect(game.sitePhase).toBe('adobe_yard');
    const start = mission.callableAt('moche_huaca_luna')[0]!;
    expect(start.def.id).toBe('a2_obra_relleno');
    expect(start.ready).toBe(true);
    expect(mission.activateObjective('a2_obra_relleno')).toBe(true);
    tick(21);
    expect(game.sitePhase).toBe('new_temple_fill');
    expect(mission.getObjectiveState('a2_obra_templo')).toBe('activo');
    tick(21);
    expect(game.sitePhase).toBe('new_temple');
    expect(game.acts).toHaveLength(2);
    expect(mission.getObjectiveState('obj_huacas')).toBe('activo');

    // Act III: the plaza hold.
    tick(91);
    expect(mission.getObjectiveState('obj_huacas')).toBe('completed');
    expect(game.acts).toHaveLength(3);

    // Act IV: the workshop and the Plaza de intercambio gate the hand-over at the urban core.
    expect(mission.getObjectiveState('a4_metalurgia')).toBe('activo');
    expect(mission.getObjectiveState('a4_feria')).toBe('activo');
    expect(mission.getObjectiveState('obj_intercambio')).toBe('pendiente');
    game.players[0].techs.add('moche_metallurgy');
    build(game, BuildingKind.MARKET, 1);
    tick(2);
    expect(mission.getObjectiveState('a4_metalurgia')).toBe('completed');
    expect(mission.getObjectiveState('a4_feria')).toBe('completed');
    expect(mission.getObjectiveState('obj_intercambio')).toBe('activo');
    expect(mission.getObjectiveState('bonus_intercambio')).toBe('activo');

    // The optional 400 is a separate hand-over at the plaza: it can be completed before the required 250 at
    // the core closes the mission.
    game.players[0].resources.silver = 1000;
    mission.recordDelivery('silver', 400, undefined, 'moche_plaza');
    tick(1);
    expect(mission.getObjectiveState('bonus_intercambio')).toBe('completed');
    expect(mission.getObjectiveState('obj_intercambio')).toBe('activo');
    mission.recordDelivery('silver', 250, undefined, 'moche_nucleo_urbano');
    tick(2);
    expect(mission.getObjectiveState('obj_intercambio')).toBe('completed');
    expect(won).toBe(true);
  });

  it('pauses a work turn while the Depósito lacks materials and resumes when it is refilled', () => {
    const game = stubGame();
    build(game, BuildingKind.MILL, 1);
    const mission = new Mission(game, MOCHE, () => {});
    mission.start();
    const save = mission.toSave();
    mission.applySave({
      ...save,
      objState: save.objState.map(([id, state]) => [
        id,
        id === 'a2_obra_relleno' ? 'activo' : id === 'a2_acopio' ? 'completed' : state,
      ]),
    });
    const progress = () => mission.getObjectiveProgress('a2_obra_relleno')?.current ?? -1;
    for (let i = 0; i < 21; i++) mission.update(1, 0);
    expect(progress()).toBe(0);
    expect(mission.getObjectiveState('a2_obra_relleno')).toBe('activo');
    expect(game.toasts.length).toBeGreaterThan(0);

    game.players[0].resources = { food: 200, wood: 200, silver: 100, stone: 200 };
    for (let i = 0; i < 20; i++) mission.update(1, 0);
    expect(mission.getObjectiveState('a2_obra_relleno')).toBe('completed');
  });

  it('restores the Luna phase from the fired triggers of a save', () => {
    const game = stubGame();
    const mission = new Mission(game, MOCHE, () => {});
    mission.start();
    mission.applySave({
      ...mission.toSave(),
      fired: ['t_relleno', 't_templo'],
      lastFired: [
        ['t_relleno', 600],
        ['t_templo', 900],
      ],
    });
    expect(game.sitePhase).toBe('new_temple');
  });
});
