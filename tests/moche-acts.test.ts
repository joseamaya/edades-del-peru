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
        resources: { food: 0, wood: 0, silver: 0, stone: 0 },
        era: Era.REGIONAL_STATES,
        techs: new Set<string>(),
      },
    ],
    units: new Map(
      [1, 2, 3, 4, 5].map((id) => [
        id,
        { id, tag: '', owner: 0, dead: false, kind: UnitKind.WORKER, pos: { x: 0, z: 0 } },
      ]),
    ),
    buildings: new Map(),
    canalOpen: false,
    branchOpen: [false, false],
    isCanalOpen(branch?: number) {
      return branch === undefined ? this.canalOpen : this.branchOpen[branch];
    },
    toggleCanal() {
      this.canalOpen = !this.canalOpen;
    },
    toggleCanalBranch(index: number) {
      this.branchOpen[index] = !this.branchOpen[index];
    },
    runtime: {
      adjustStock(_owner: number, delta: Record<string, number>) {
        for (const [key, value] of Object.entries(delta)) {
          game.players[0].resources[key as keyof (typeof game.players)[0]['resources']] += value;
        }
      },
    },
    buildingName: (kind: BuildingKind) => (kind === BuildingKind.MILL ? 'Depósito' : String(kind)),
    resourceInfo: (key: string) => ({ name: String(key) }),
    sitePhase: 'old_temple',
    sitePhasePlan: MOCHE_PHASE_PLAN,
    acts: [] as string[],
    dialogues: [] as string[],
    revealed: [] as string[],
    visited: new Set<string>(),
    toasts: [] as string[],
    hasBuildings: () => true,
    spawned: [] as string[],
    environment: {} as Record<string, number>,
    environmentEvents: [] as string[],
    startEnvironmentalEvent(event: string) {
      this.environment[event] = 1;
      this.environmentEvents.push(event);
    },
    truces: [] as number[],
    declareTruce: (owner: number) => game.truces.push(owner),
    playSiteRitual: () => {},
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
    const b: any = { id, owner: 0, kind, constructionComplete: true, dead: false, maxHp: 100, pos: { x: 0, z: 0 } };
    b.takeDamage = () => (b.dead = true);
    game.buildings.set(id, b);
  }
}

function tick(mission: Mission, seconds = 1): void {
  for (let i = 0; i < seconds; i++) mission.update(1, 0);
}

/** Run until an objective reaches a state, failing loudly instead of looping forever. */
function until(mission: Mission, id: string, state: string, cap = 60): void {
  for (let i = 0; i < cap && mission.getObjectiveState(id) !== state; i++) tick(mission);
  expect(mission.getObjectiveState(id), id).toBe(state);
}

describe('Moche model mission', () => {
  it('plays the four acts: the irrigated valley, the adobe huacas, the city and the exchange', () => {
    const game = stubGame();
    let won: boolean | null = null;
    const mission = new Mission(game, MOCHE, (win) => (won = win));
    expect(game.sitePhase).toBe('old_temple');
    expect(mission.callableAt('moche_huaca_luna'), 'no start command before the stockpile').toEqual([]);
    mission.start();
    tick(mission, 9);
    expect(game.dialogues[0]).toBe('Voz de los valles moche');
    // The valley opens with houses, chacras and the Depósito; the rest develops act by act.
    for (const kind of [BuildingKind.HOUSE, BuildingKind.FARM, BuildingKind.MILL]) {
      expect(mission.isBuildingUnlocked(kind), kind).toBe(true);
    }
    for (const kind of [
      BuildingKind.SMELTER,
      BuildingKind.SAWMILL,
      BuildingKind.BARRACKS,
      BuildingKind.ARSENAL,
      BuildingKind.MARKET,
    ]) {
      expect(mission.isBuildingUnlocked(kind), kind).toBe(false);
    }

    // Act I: the canal, the first turn of water, three irrigated plots and the Depósito. No food to wait for.
    game.toggleCanal();
    tick(mission);
    expect(mission.getObjectiveState('obj_canal')).toBe('completed');
    expect(mission.getObjectiveState('a1_turno_comunidad')).toBe('activo');
    expect(mission.getObjectiveState('a1_turno_ciudad')).toBe('activo');
    game.toggleCanalBranch(0);
    tick(mission);
    expect(mission.getObjectiveState('a1_turno_comunidad')).toBe('completed');
    // The road not taken closes, and the families who drink first join the work.
    expect(mission.getObjectiveState('a1_turno_ciudad')).toBe('failed');
    expect(game.spawned).toEqual([UnitKind.WORKER, UnitKind.WORKER]);
    build(game, BuildingKind.FARM, 3);
    tick(mission, 2);
    expect(mission.getObjectiveState('a1_campos_comunidad')).toBe('completed');
    // The adobe yard opens with the irrigated fields.
    expect(game.sitePhase).toBe('adobe_yard');
    build(game, BuildingKind.MILL, 1);
    tick(mission, 2);
    expect(game.acts).toEqual(['Acto II · Los constructores de adobe']);
    // The first fight: an escort answers the caravan's call while the crews dig.
    expect(mission.isBuildingUnlocked(BuildingKind.BARRACKS), 'a lost escort can be raised again').toBe(true);
    const enemies = () => [...game.units.values()].filter((u: any) => u.owner === 1 && !u.dead);
    expect(enemies()).toHaveLength(4);
    tick(mission, 2);
    expect(mission.getObjectiveState('a2_rescate'), 'the band still holds the road').toBe('activo');
    for (const u of enemies() as any[]) u.dead = true;
    const ore = game.players[0].resources.silver;
    tick(mission);
    expect(mission.getObjectiveState('a2_rescate')).toBe('completed');
    expect(game.players[0].resources.silver).toBe(ore + 100);

    // Act II: clay, mud, the works' stock; then the rain falls on all of it.
    game.players[0].resources.stone = 400;
    game.players[0].resources.wood = 1000;
    game.players[0].resources.food = 200;
    until(mission, 'a2_lluvia', 'activo');
    expect(mission.getObjectiveState('a2_barro')).toBe('completed');
    expect(mission.getObjectiveState('a2_acopio')).toBe('completed');
    expect(game.environmentEvents).toEqual(['el_nino']);
    expect(mission.getObjectiveState('a2_tendal')).toBe('activo');
    expect(mission.getObjectiveProgress('a2_compuerta')?.secondsLeft).toBeGreaterThan(70);
    expect(
      mission.callableAt('moche_huaca_luna').some((c) => c.ready),
      'no works under the rain',
    ).toBe(false);
    game.toggleCanal();
    game.players[0].resources = { food: 2000, wood: 2000, silver: 0, stone: 2000 };
    tick(mission, 14);
    expect(mission.getObjectiveState('a2_tendal')).toBe('completed');
    expect(mission.getObjectiveState('a2_compuerta')).toBe('completed');
    // Nothing left to save: the sky clears without waiting out the storm's clock.
    expect(game.players[0].resources.stone, 'the covered adobes are all there').toBe(2000);
    expect(game.environmentEvents).toEqual(['el_nino', 'clearing']);
    const fill = mission.callableAt('moche_huaca_luna')[0]!;
    expect(fill.def.id).toBe('a2_luna_relleno');
    expect(fill.ready).toBe(true);
    expect(mission.activateObjective('a2_luna_relleno')).toBe(true);
    tick(mission, 21);
    expect(game.sitePhase).toBe('new_temple_fill');
    // The gate shut against the flood has to be opened again before the new temple goes up.
    expect(mission.getObjectiveState('a2_reabrir')).toBe('activo');
    expect(mission.getObjectiveState('a2_luna_nuevo')).toBe('pendiente');
    game.toggleCanal();
    tick(mission, 23);
    expect(game.sitePhase).toBe('new_temple');
    expect(game.acts).toHaveLength(2);

    // Act III: three workshops open at once, each paying for the road; the sector that waited gets its water.
    for (const kind of [BuildingKind.SMELTER, BuildingKind.SAWMILL, BuildingKind.ARSENAL])
      expect(mission.isBuildingUnlocked(kind), kind).toBe(true);
    expect(mission.getObjectiveState('a3_acequia_ciudad')).toBe('activo');
    expect(mission.getObjectiveState('a3_acequia_comunidad')).toBe('pendiente');
    const sol = mission.callableAt('moche_huaca_sol')[0]!;
    expect(sol.def.id).toBe('a3_sol_cuerpo');
    mission.activateObjective('a3_sol_cuerpo');
    tick(mission, 21);
    expect(game.sitePhase).toBe('sol_first');
    game.players[0].resources = { food: 2000, wood: 2000, silver: 200, stone: 2000 };
    game.spawned.length = 0;
    // Metal first, pottery last: the order is the player's.
    for (const [kind, lot, seconds] of [
      [BuildingKind.ARSENAL, 'a3_metal_lote', 18],
      [BuildingKind.SAWMILL, 'a3_textil_lote', 12],
      [BuildingKind.SMELTER, 'a3_ceramica_lote', 15],
    ] as const) {
      build(game, kind, 1);
      tick(mission, 2);
      // The batch is an action of the workshop's own panel: it waits for the call, then runs there.
      expect(mission.getObjectiveState(lot)).toBe('pendiente');
      expect(mission.workTurnsAt(kind).map(({ def }) => def.id)).toEqual([lot]);
      expect(mission.activateObjective(lot)).toBe(true);
      tick(mission, seconds + 1);
      expect(mission.getObjectiveState(lot)).toBe('completed');
    }
    expect(game.spawned).toEqual([
      UnitKind.MOCHE_WARRIOR,
      UnitKind.MOCHE_WARRIOR,
      UnitKind.MUSKETEER,
      UnitKind.MUSKETEER,
      UnitKind.MUSKETEER,
    ]);
    build(game, BuildingKind.HOUSE, 4);
    game.toggleCanalBranch(1);
    tick(mission, 2);
    expect(mission.getObjectiveState('a3_acequia_ciudad')).toBe('completed');
    build(game, BuildingKind.FARM, 2);
    tick(mission, 2);
    expect(mission.getObjectiveState('a3_campos_ciudad')).toBe('completed');
    const summit = mission.callableAt('moche_huaca_sol').find((c) => c.def.id === 'a3_sol_cumbre')!;
    expect(summit.ready).toBe(true);
    mission.activateObjective('a3_sol_cumbre');
    tick(mission, 21);
    expect(game.sitePhase).toBe('sol_second');
    expect(game.acts).toHaveLength(3);

    // Act IV: the basket, the escort and the road; then the truce, the caravan and the friezes.
    // The first escort fell on the way: only the two armed by the workshop are left.
    for (const u of [...game.units.values()].filter((w: any) => w.kind === UnitKind.MOCHE_WARRIOR).slice(0, 4) as any[])
      u.dead = true;
    build(game, BuildingKind.MARKET, 1);
    tick(mission, 2);
    expect(mission.getObjectiveState('a4_feria')).toBe('completed');
    expect(mission.craftedGoods()).toEqual(
      new Map([
        ['ceramica', 1],
        ['textil', 1],
        ['metal', 1],
      ]),
    );
    expect(mission.recordGoodsDelivery('a4_entregar_bienes')).toBe(1);
    expect(mission.recordGoodsDelivery('a4_entregar_bienes')).toBe(0);
    expect(mission.getObjectiveState('a4_llevar_comida'), 'no caravan before the road is safe').toBe('pendiente');
    // Two armed by the workshop are not enough: the warriors' house has to train the rest.
    build(game, BuildingKind.BARRACKS, 1);
    tick(mission, 6);
    expect(mission.getObjectiveState('a4_frontera')).toBe('activo');
    for (let i = 0; i < 2; i++) game.spawnScriptedUnit(UnitKind.MOCHE_WARRIOR, 0, 0, 0);
    tick(mission, 5);
    expect(mission.getObjectiveState('a4_frontera')).toBe('completed');
    expect(enemies()).toHaveLength(6);
    tick(mission, 20);
    expect(mission.getObjectiveState('a4_ruta'), 'contested ground is not taken').toBe('activo');
    for (const u of enemies() as any[]) u.dead = true;
    tick(mission, 10);
    expect(mission.getObjectiveState('a4_ruta')).toBe('completed');
    build(game, BuildingKind.MARKET, 1);
    tick(mission, 2);
    expect(enemies(), 'the second attack comes from two sides').toHaveLength(8);
    for (const u of enemies() as any[]) u.dead = true;
    tick(mission, 14);
    expect(mission.getObjectiveState('a4_defensa')).toBe('completed');
    expect(game.truces).toEqual([1]);
    mission.caravanArrived(0, 0, { x: 0, z: 0 });
    tick(mission);
    expect(mission.getObjectiveState('a4_llevar_comida')).toBe('completed');
    // The renovation's call lives on the Luna's card, not on the thin frieze proxy.
    expect(mission.callableAt('moche_frisos')).toEqual([]);
    expect(mission.callableAt('moche_huaca_luna')[0]!.def.id).toBe('a4_renovacion');
    mission.activateObjective('a4_renovacion');
    tick(mission, 21);
    expect(game.sitePhase).toBe('renovation');
    expect(won).toBe(null);
    tick(mission, 13);
    expect(game.sitePhase).toBe('late');
    expect(won).toBe(true);
  });

  it('gives the other reward and the other fields when the adobe makers drink first', () => {
    const game = stubGame();
    const mission = new Mission(game, MOCHE, () => {});
    mission.start();
    game.toggleCanal();
    tick(mission);
    const clay = game.players[0].resources.stone;
    game.toggleCanalBranch(1);
    tick(mission);
    expect(mission.getObjectiveState('a1_turno_comunidad')).toBe('failed');
    expect(game.players[0].resources.stone).toBe(clay + 100);
    expect(mission.getObjectiveState('a1_campos_ciudad')).toBe('activo');
    expect(mission.getObjectiveState('a1_campos_comunidad')).toBe('pendiente');
    // The road not taken does not lose the mission, and the alternative satisfies what asked for either.
    build(game, BuildingKind.FARM, 3);
    build(game, BuildingKind.MILL, 1);
    tick(mission, 3);
    expect(mission.getObjectiveState('a1_deposito')).toBe('completed');
    expect(mission.ended).toBe(false);
  });

  it('takes the uncovered adobes and two chacras when nobody answers the rain, and plays on', () => {
    const game = stubGame();
    const mission = new Mission(game, MOCHE, () => {});
    mission.start();
    game.toggleCanal();
    game.toggleCanalBranch(0);
    tick(mission, 2);
    build(game, BuildingKind.FARM, 3);
    build(game, BuildingKind.MILL, 1);
    game.players[0].resources = { food: 500, wood: 500, silver: 0, stone: 160 };
    until(mission, 'a2_tendal', 'activo');
    for (const u of game.units.values()) u.pos = { x: 1e4, z: 1e4 };
    const { wood, stone } = game.players[0].resources;
    tick(mission, 134);
    expect(mission.getObjectiveState('a2_tendal')).toBe('failed');
    expect(mission.getObjectiveState('a2_compuerta')).toBe('failed');
    expect(game.players[0].resources.stone).toBe(stone - 100);
    expect(game.players[0].resources.wood).toBe(wood - 20);
    const farms = [...game.buildings.values()].filter((b: any) => b.kind === BuildingKind.FARM);
    expect(farms.filter((b: any) => b.dead)).toHaveLength(2);
    expect(mission.ended).toBe(false);
    expect(mission.callableAt('moche_huaca_luna')[0]!.ready).toBe(true);
  });

  it('keeps a scoped acequia goal open until a unit stands at its intake', () => {
    const game = stubGame();
    const mission = new Mission(game, MOCHE, () => {});
    mission.start();
    game.toggleCanal();
    tick(mission);
    expect(mission.getObjectiveState('a1_turno_comunidad')).toBe('activo');
    // Open the branch with every unit far from the ring: the water runs, the goal does not count.
    for (const u of game.units.values()) u.pos = { x: 1e4, z: 1e4 };
    game.toggleCanalBranch(0);
    tick(mission);
    expect(mission.getObjectiveState('a1_turno_comunidad')).toBe('activo');
    expect(mission.getObjectiveProgress('a1_turno_comunidad')?.crew).toEqual({ current: 0, need: 1 });
    // Only the move toward the goal is gated: an open branch can always be closed again.
    expect(mission.gateCrewNeeded(0, false)).toBe(true);
    expect(mission.gateCrewNeeded(0, true)).toBe(false);
    // One unit back at the intake completes it.
    [...game.units.values()][0]!.pos = { x: 0, z: 0 };
    tick(mission);
    expect(mission.getObjectiveState('a1_turno_comunidad')).toBe('completed');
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
        id === 'a2_luna_relleno' ? 'activo' : id === 'a2_lluvia' ? 'completed' : state,
      ]),
    });
    const progress = () => mission.getObjectiveProgress('a2_luna_relleno')?.current ?? -1;
    tick(mission, 21);
    expect(progress()).toBe(0);
    expect(mission.getObjectiveState('a2_luna_relleno')).toBe('activo');
    expect(game.toasts.length).toBeGreaterThan(0);

    game.players[0].resources = { food: 200, wood: 200, silver: 0, stone: 200 };
    tick(mission, 20);
    expect(mission.getObjectiveState('a2_luna_relleno')).toBe('completed');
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

  it('names an existing objective for every building it unlocks, and only allowed buildings', () => {
    const ids = new Set(MOCHE.objectives.map((o) => o.id));
    for (const [kind, id] of Object.entries(MOCHE.buildingUnlocks ?? {})) {
      expect(ids.has(id!), `${kind} → ${id}`).toBe(true);
      expect(MOCHE.allowedBuildings, kind).toContain(kind);
    }
    // A community that builds: only workers at the start and no fortifications in the menu.
    expect((MOCHE.start?.units ?? []).every((u) => u.kind === UnitKind.WORKER)).toBe(true);
    for (const kind of [BuildingKind.WALL, BuildingKind.GATE, BuildingKind.TOWER, BuildingKind.FORTRESS]) {
      expect(MOCHE.allowedBuildings, kind).not.toContain(kind);
    }
  });

  it('gives each workshop a documented raw material and a named product', () => {
    const input = (id: string) => MOCHE.objectives.find((o) => o.id === id)!.consume!.materials!;
    expect(input('a3_ceramica_lote')).toEqual({ stone: 40, wood: 20 });
    // Cotton is the engine's plant-fibre slot (`wood`), the same abstraction Caral documents.
    expect(input('a3_textil_lote')).toEqual({ wood: 40 });
    // Silver ore and charcoal: clay is not a metal input, even where the stone slot is named Arcilla.
    expect(input('a3_metal_lote')).toEqual({ silver: 30, wood: 20 });
    expect(MOCHE.objectives.find((o) => o.id === 'a3_metal_lote')!.yields).toEqual({ good: 'metal' });
  });

  it('pauses a craft batch when its materials run out and spends the authored totals', () => {
    const game = stubGame();
    build(game, BuildingKind.SMELTER, 1);
    const mission = new Mission(game, MOCHE, () => {});
    mission.start();
    const save = mission.toSave();
    mission.applySave({
      ...save,
      objState: save.objState.map(([id, st]) => [id, id === 'a3_ceramica_lote' ? 'activo' : st]),
    });
    game.players[0].resources = { food: 100, wood: 100, stone: 100, silver: 0 };
    tick(mission, 5);
    expect(mission.getObjectiveState('a3_ceramica_lote')).toBe('activo');
    expect(game.players[0].resources.stone).toBeCloseTo(100 - (40 * 5) / 15, 4);
    expect(game.players[0].resources.wood).toBeCloseTo(100 - (20 * 5) / 15, 4);
    expect(game.players[0].resources.food).toBeCloseTo(95, 4);
    // An empty clay store stops the turn where it is: it neither completes nor resets.
    game.players[0].resources.stone = 0;
    tick(mission, 5);
    expect(mission.getObjectiveProgress('a3_ceramica_lote')?.current).toBeCloseTo(5, 4);
    expect(mission.getObjectiveState('a3_ceramica_lote')).toBe('activo');
    // Refilled, it finishes, spends the whole turn and records the product. The stone was refilled to
    // 100 after the first half was discarded, so its balance is the last 10 s of work; wood and food
    // were never reset and show the turn's full totals (20 and 15).
    game.players[0].resources.stone = 100;
    tick(mission, 11);
    expect(mission.getObjectiveState('a3_ceramica_lote')).toBe('completed');
    expect(game.players[0].resources.stone).toBeCloseTo(100 - (40 * 10) / 15, 4);
    expect(game.players[0].resources.wood).toBeCloseTo(80, 4);
    // The batch cost 15 of food and its jars kept 150 more.
    expect(game.players[0].resources.food).toBeCloseTo(85 + 150, 4);
    expect(mission.craftedGoods().get('ceramica')).toBe(1);
  });

  it('counts the caravan supply only from the plaza and only when it can unload', () => {
    const game = stubGame();
    const mission = new Mission(game, MOCHE, () => {});
    mission.start();
    const save = mission.toSave();
    mission.applySave({
      ...save,
      objState: save.objState.map(([id, st]) => [id, id === 'a4_llevar_comida' ? 'activo' : st]),
    });
    game.players[0].resources = { food: 100, wood: 0, silver: 0, stone: 0 };
    // A market elsewhere is not the authored origin.
    mission.caravanArrived(0, 0, { x: 1e6, z: 1e6 });
    expect(mission.getObjectiveState('a4_llevar_comida')).toBe('activo');
    expect(game.players[0].resources.food).toBe(100);
    // An empty store wastes the trip instead of counting it.
    game.players[0].resources.food = 10;
    mission.caravanArrived(0, 0, { x: 0, z: 0 });
    expect(mission.getObjectiveState('a4_llevar_comida')).toBe('activo');
    expect(game.players[0].resources.food).toBe(10);
    // The plaza's caravan unloads 40 and the trip counts.
    game.players[0].resources.food = 100;
    mission.caravanArrived(0, 0, { x: 0, z: 0 });
    tick(mission);
    expect(mission.getObjectiveState('a4_llevar_comida')).toBe('completed');
    expect(game.players[0].resources.food).toBe(60);
  });
});
