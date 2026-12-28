import { describe, it, expect } from 'vitest';
import { cityWorkPace } from '../src/campaign/City';
import { Mission } from '../src/campaign/Mission';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { BuildingKind, Era, UnitKind } from '../src/core/types';
import { MOCHE_PHASE_PLAN } from '../src/model/defs/mocheCity';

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
        populationUsed: 5,
        populationCap: 30,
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
    employ: () => {},
    dismissUnit: (id: number) => game.units.delete(id),
    truces: [] as number[],
    declareTruce: (owner: number) => game.truces.push(owner),
    playSiteRitual: () => {},
    spawnScriptedUnit(kind: string, owner: number, x: number, z: number, tag = '') {
      const unit: any = {
        id: nextId++,
        tag,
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
        issueOrder(order: unknown) {
          unit.orderQueue.push(order);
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

describe('Moche, what it leaves behind', () => {
  it('takes leave of each act before the last in one line, with its basis', () => {
    const acts = MOCHE.triggers.flatMap((t) => t.effects.flatMap((fx) => (fx.type === 'act' ? [fx] : [])));
    expect(acts.map((fx) => fx.closing?.act)).toEqual(['Acto I', 'Acto II', 'Acto III']);
    for (const { closing } of acts) {
      expect(closing!.text.length, closing!.act).toBeLessThanOrEqual(115);
      expect(closing!.basis, closing!.act).toBeTruthy();
    }
  });
});

it('goes over what the player raised in its farewell, and skips what is not there', () => {
  const game = stubGame();
  const mission = new Mission(game, MOCHE, () => {});
  const places = () => mission.farewellShots().map((shot) => shot.title);
  expect(places()).toEqual(['La Huaca de la Luna', 'La Huaca del Sol']);
  [BuildingKind.HOUSE, BuildingKind.HOUSE, BuildingKind.SMELTER].forEach((kind, i) =>
    game.buildings.set(900 + i, { id: 900 + i, owner: 0, kind, constructionComplete: true, pos: { x: 0, z: 0 } }),
  );
  expect(places()).toEqual(['Las casas de la ciudad', 'Los talleres', 'La Huaca de la Luna', 'La Huaca del Sol']);
  expect(mission.farewellShots()[0]!.text).toContain('Levantaste 2 casas');
});

describe('Moche, the living city', () => {
  /** Act I done the community's way, with a stocked store. */
  function wakeCity(game: any, mission: Mission): void {
    mission.start();
    game.toggleCanal();
    tick(mission);
    game.toggleCanalBranch(0);
    tick(mission);
    build(game, BuildingKind.FARM, 3);
    build(game, BuildingKind.MILL, 1);
    tick(mission, 2);
  }
  const enemies = (game: any) => [...game.units.values()].filter((u: any) => u.owner === 1 && !u.dead) as any[];
  const plenty = () => ({ food: 3000, wood: 3000, silver: 1000, stone: 3000 });

  for (const choice of ['a3_paso_pactar', 'a3_paso_pelear'] as const)
    it(`plays the four acts to the feast by way of ${choice}`, () => {
      const game = stubGame();
      let won: boolean | null = null;
      const mission = new Mission(game, MOCHE, (win) => (won = win));
      wakeCity(game, mission);
      expect(game.sitePhase).toBe('adobe_yard');
      expect(mission.getObjectiveState('a1_turno_ciudad')).toBe('failed');
      expect(game.acts).toEqual(['Acto II · Los constructores de adobe']);
      expect(mission.city!.active).toBe(true);
      expect(mission.isBuildingUnlocked(BuildingKind.SMELTER)).toBe(true);
      expect(mission.isBuildingUnlocked(BuildingKind.MARKET)).toBe(false);

      // The first fight, then the stock and the rain on it.
      expect(enemies(game)).toHaveLength(4);
      for (const u of enemies(game)) u.dead = true;
      tick(mission);
      expect(mission.getObjectiveState('a2_rescate')).toBe('completed');
      game.players[0].resources = plenty();
      until(mission, 'a2_lluvia', 'activo');
      expect(game.environmentEvents).toEqual(['el_nino']);
      game.toggleCanal();
      tick(mission, 14);
      expect(mission.getObjectiveState('a2_tendal')).toBe('completed');
      expect(mission.getObjectiveState('a2_compuerta')).toBe('completed');
      expect(game.environmentEvents).toEqual(['el_nino', 'clearing', 'silt', 'silt_dry']);
      game.toggleCanal();
      expect(mission.callableAt('moche_huaca_luna')[0]!.def.id).toBe('a2_luna_nuevo');
      mission.activateObjective('a2_luna_nuevo');
      tick(mission);
      expect(game.sitePhase, 'the old temple is filled as the turn begins').toBe('new_temple_fill');
      until(mission, 'a2_luna_nuevo', 'completed');
      tick(mission);
      expect(game.sitePhase).toBe('new_temple');

      // Act III: the city grows, its workshops fill the stores and the road opens.
      build(game, BuildingKind.HOUSE, 8);
      for (const kind of [BuildingKind.SMELTER, BuildingKind.SAWMILL, BuildingKind.ARSENAL]) build(game, kind, 1);
      until(mission, 'a3_bienes', 'completed', 200);
      until(mission, 'a3_familias', 'completed', 200);
      build(game, BuildingKind.MARKET, 1);
      tick(mission, 3);
      expect(mission.getObjectiveState('a3_ruta')).toBe('completed');
      for (const u of enemies(game)) u.dead = true;
      game.spawned.length = 0;
      if (choice === 'a3_paso_pactar') {
        // In the stub every point is the origin, so the camp must stand for the assault not to complete.
        game.spawnScriptedUnit(UnitKind.RECUAY_WARRIOR, 1, 0, 0);
        const before = mission.city!.stockOf('textil');
        expect(mission.recordGoodsDelivery('a3_paso_pactar')).toBe(1);
        expect(mission.city!.stockOf('textil'), 'the price leaves the store').toBe(before - 4);
      }
      tick(mission, 2);
      expect(mission.getObjectiveState(choice)).toBe('completed');
      expect(mission.getObjectiveState(choice === 'a3_paso_pactar' ? 'a3_paso_pelear' : 'a3_paso_pactar')).toBe(
        'failed',
      );
      for (const u of enemies(game)) u.dead = true;
      tick(mission, 200);
      expect(enemies(game), 'a settled road is not raided').toHaveLength(0);
      game.players[0].resources = plenty();
      mission.activateObjective('a3_sol_cuerpo');
      until(mission, 'a3_sol_cuerpo', 'completed');
      tick(mission);
      mission.activateObjective('a3_sol_cumbre');
      until(mission, 'a3_sol_cumbre', 'completed');

      // Act IV: the eve, the host (by one side or by two) and the feast.
      tick(mission, 60);
      expect(mission.getObjectiveState('a4_batalla'), 'the eve gives time to muster').toBe('pendiente');
      until(mission, 'a4_grueso', 'activo', 30);
      tick(mission);
      // Two blows: a vanguard comes ahead, and beating it buys time but does not win the road.
      expect(enemies(game)).toHaveLength(5);
      for (const u of enemies(game)) u.dead = true;
      tick(mission, 20);
      expect(mission.getObjectiveState('a4_batalla'), 'the main body is still coming').toBe('pendiente');
      expect(game.truces).toEqual([]);
      until(mission, 'a4_batalla', 'activo', 60);
      tick(mission);
      expect(enemies(game)).toHaveLength(choice === 'a3_paso_pactar' ? 11 : 7);
      for (const u of enemies(game)) u.dead = true;
      tick(mission, 2);
      expect(game.truces).toEqual([1]);
      expect(mission.callableAt('moche_huaca_luna')[0]!.def.id).toBe('a4_renovacion');
      mission.activateObjective('a4_renovacion');
      until(mission, 'a4_renovacion', 'completed');
      tick(mission, 14);
      expect(game.sitePhase).toBe('late');
      expect(won).toBe(true);
    });

  /** A mission with these objectives already done, resumed as a save would leave it. */
  function resume(game: any, done: string[]): Mission {
    const mission = new Mission(game, MOCHE, () => {});
    mission.start();
    const save = mission.toSave();
    mission.applySave({
      ...save,
      objState: save.objState.map(([id, state]) => [id, done.includes(id) ? 'completed' : state]),
    });
    return mission;
  }

  it('lets the mud of the flood be sown while it is wet, and pays when the crop is cut', () => {
    const game = stubGame();
    const mission = resume(game, ['a2_lluvia']);
    tick(mission, 2);
    expect(mission.getObjectiveState('a2_barro')).toBe('activo');
    until(mission, 'a2_barro', 'completed', 40);
    tick(mission);
    expect(game.environmentEvents).toContain('flood_crop');
    const food = game.players[0].resources.food;
    until(mission, 'a2_barro_crece', 'completed', 70);
    tick(mission);
    expect(game.players[0].resources.food).toBe(food + 300);
    expect(game.environmentEvents).toContain('flood_harvest');
  });

  it('loses the mud to the sun when nobody sows it, and the mission goes on', () => {
    const game = stubGame();
    for (const u of game.units.values()) (u as any).pos = { x: 300, z: 300 };
    const mission = resume(game, ['a2_lluvia']);
    until(mission, 'a2_barro', 'failed', 130);
    expect(game.environmentEvents).not.toContain('flood_crop');
    expect(mission.ended).toBe(false);
  });

  for (const sector of ['comunidad', 'ciudad'] as const) {
    const event = sector === 'comunidad' ? 'dunes' : 'dunes_city';
    const farms = (game: any) =>
      [...game.buildings.values()].filter((b: any) => b.kind === BuildingKind.FARM && !b.dead);

    it(`sends the sand over the fields that drank first (${sector}) and lets the crews clear it`, () => {
      const game = stubGame();
      const mission = resume(game, [`a1_turno_${sector}`, 'a3_sol_cuerpo']);
      build(game, BuildingKind.FARM, 3);
      tick(mission);
      expect(game.environmentEvents).toEqual([event]);
      until(mission, `a3_arena_${sector}`, 'completed', 60);
      tick(mission);
      expect(game.environmentEvents).toEqual([event, 'dunes_cleared']);
      expect(mission.getObjectiveState(`a3_mudar_${sector}`)).toBe('failed');
      expect(farms(game)).toHaveLength(3);
    });

    it(`buries those fields (${sector}) once others are sown instead`, () => {
      const game = stubGame();
      for (const u of game.units.values()) (u as any).pos = { x: 300, z: 300 };
      const mission = resume(game, [`a1_turno_${sector}`, 'a3_sol_cuerpo']);
      build(game, BuildingKind.FARM, 3);
      tick(mission, 5);
      // Standing fields do not count as moved.
      expect(mission.getObjectiveState(`a3_mudar_${sector}`)).toBe('activo');
      build(game, BuildingKind.FARM, 2);
      tick(mission, 3);
      expect(mission.getObjectiveState(`a3_mudar_${sector}`)).toBe('completed');
      expect(mission.getObjectiveState(`a3_arena_${sector}`)).toBe('failed');
      expect(farms(game)).toHaveLength(2);
      expect(mission.ended).toBe(false);
    });
  }

  it('does not count the hands that tend the fields as the crew that clears them', () => {
    const game = stubGame();
    for (const u of game.units.values()) (u as any).orderQueue = [{ kind: 'gather', entityId: 1 }];
    const mission = resume(game, ['a1_turno_comunidad', 'a3_sol_cuerpo']);
    tick(mission, 60);
    expect(mission.getObjectiveState('a3_arena_comunidad')).toBe('activo');
    for (const u of game.units.values()) (u as any).orderQueue = [];
    until(mission, 'a3_arena_comunidad', 'completed', 60);
  });

  it('buries the fields when the player lets the sand decide', () => {
    const game = stubGame();
    for (const u of game.units.values()) (u as any).pos = { x: 300, z: 300 };
    const mission = resume(game, ['a1_turno_comunidad', 'a3_sol_cuerpo']);
    build(game, BuildingKind.FARM, 2);
    tick(mission, 140);
    expect([...game.buildings.values()].filter((b: any) => b.dead)).toHaveLength(0);
    tick(mission, 15);
    expect([...game.buildings.values()].filter((b: any) => b.dead)).toHaveLength(2);
  });

  it('shows the hunger: no smoke, a house left bare and the family on the road', () => {
    const game = stubGame();
    const mission = new Mission(game, MOCHE, () => {});
    wakeCity(game, mission);
    build(game, BuildingKind.HOUSE, 2);
    const looks: string[] = [];
    const left: unknown[] = [];
    game.dressBuilding = (_id: number, model: { type: string }) => looks.push(model.type);
    game.familyLeaves = (from: unknown) => left.push(from);
    game.players[0].resources = plenty();
    tick(mission, 3);
    expect(mission.city!.hearths()).toHaveLength(2);
    const { grace, every } = MOCHE.city!.hardship!;
    for (let i = 0; i < grace.food! + every + 10; i++) {
      game.players[0].resources.food = 0;
      tick(mission);
    }
    expect(mission.city!.hearths()).toHaveLength(0);
    expect(looks).toContain('house_moche_empty');
    expect(left.length).toBeGreaterThan(0);
    // A family that moves in puts the house back up.
    looks.length = 0;
    game.players[0].resources = plenty();
    tick(mission, MOCHE.city!.homes.every + 60);
    expect(looks).toContain('house_moche_quincha');
  });

  it('raids the road again and again until it is settled', () => {
    const game = stubGame();
    // Every point is the origin here: the camp's man keeps the assault goal open.
    game.spawnScriptedUnit(UnitKind.RECUAY_WARRIOR, 1, 0, 0);
    const mission = new Mission(game, MOCHE, () => {});
    mission.start();
    const save = mission.toSave();
    mission.applySave({
      ...save,
      objState: save.objState.map(([id, state]) => [id, id === 'a3_ruta' ? 'completed' : state]),
    });
    // The guide is heard first: the first party only comes down a while after the road opens.
    tick(mission, 20);
    expect(enemies(game)).toHaveLength(1);
    tick(mission, 10);
    expect(enemies(game)).toHaveLength(1 + 4);
    // Raids never pile up: the next one waits until this one is beaten, and then for its breather.
    tick(mission, 300);
    expect(enemies(game)).toHaveLength(1 + 4);
    for (const u of enemies(game)) if (u.tag) u.dead = true;
    tick(mission, 100);
    expect(enemies(game)).toHaveLength(1);
    tick(mission, 15);
    expect(enemies(game)).toHaveLength(1 + 4);
  });

  it('feeds content families, and loses hands when the city is neglected', () => {
    const game = stubGame();
    const mission = new Mission(game, MOCHE, () => {});
    wakeCity(game, mission);
    build(game, BuildingKind.HOUSE, 4);
    // Far from the canal, so none improves and the families stay four.
    game.runtime.canalDistance = () => 100;
    const workers = () => [...game.units.values()].filter((u: any) => u.kind === UnitKind.WORKER).length;
    game.players[0].resources = plenty();
    const before = workers();
    tick(mission, 120);
    expect(mission.city!.wellbeing).toBeGreaterThan(95);
    expect(workers()).toBeGreaterThan(before);
    expect(3000 - game.players[0].resources.food).toBeCloseTo(4 * MOCHE.city!.foodPerFamily * 120, 0);
    // Without vessels nobody leaves: only hunger and thirst empty the city.
    expect(mission.city!.homes.empty()).toBe(0);
  });

  it('warns of hunger, stops the workshops, empties the dwellings one by one and in the end loses the city', () => {
    const game = stubGame();
    const mission = new Mission(game, MOCHE, () => {});
    wakeCity(game, mission);
    build(game, BuildingKind.HOUSE, 4);
    build(game, BuildingKind.SMELTER, 1);
    const { grace, every, collapse } = MOCHE.city!.hardship!;
    const city = mission.city!;
    const res = game.players[0].resources;
    Object.assign(res, plenty());
    tick(mission, 5);
    res.food = 0;
    tick(mission, 10);
    expect(city.workshopAt(BuildingKind.SMELTER)!.idle).toBe('hungry');
    expect(city.hardship!.countdown()!.left).toBeLessThan(grace.food!);
    expect(city.homes.empty(), 'the warning comes before anybody leaves').toBe(0);
    tick(mission, grace.food! + every);
    expect(city.homes.empty()).toBeGreaterThanOrEqual(1);
    expect(city.homes.inhabited()).toBeGreaterThan(0);
    // It travels in the save.
    const other = new Mission(stubGame(), MOCHE, () => {});
    (other as any).game.buildings = game.buildings;
    other.start();
    other.applySave(JSON.parse(JSON.stringify(mission.toSave())));
    expect(other.city!.homes.empty()).toBe(city.homes.empty());
    expect(other.city!.hardship!.suffering()).toBe('food');
    // Handfuls that reach an empty store do not stop the hunger.
    const gone = city.homes.empty();
    for (let i = 0; i < 40; i++) {
      res.food = i % 10 === 0 ? 1 : 0;
      tick(mission);
    }
    expect(city.homes.empty()).toBeGreaterThan(gone);
    // Food in time brings the families back, one house after another.
    res.food = 5000;
    tick(mission, MOCHE.city!.homes.every + 20);
    expect(city.homes.empty()).toBe(0);
    expect(mission.ended).toBe(false);
    // Hunger that lasts empties the city, and an empty city is lost.
    for (let i = 0; i < grace.food! + every * 6; i++) {
      res.food = 0;
      tick(mission);
    }
    expect(city.homes.inhabited()).toBe(0);
    expect(city.families()).toBe(0);
    expect(mission.ended).toBe(false);
    tick(mission, collapse + 5);
    expect(mission.ended).toBe(true);
    expect(mission.won).toBe(false);
    expect(mission.lostTo).toBe(MOCHE.city!.hardship!.defeat);
  });

  it('bears a gate shut for the El Niño rain without losing a family', () => {
    const game = stubGame();
    const mission = new Mission(game, MOCHE, () => {});
    wakeCity(game, mission);
    build(game, BuildingKind.HOUSE, 2);
    Object.assign(game.players[0].resources, plenty());
    game.toggleCanal();
    tick(mission, 180);
    expect(mission.city!.homes.empty()).toBe(0);
    tick(mission, 120);
    expect(mission.city!.homes.empty()).toBeGreaterThan(0);
  });

  it('improves the dwellings by what they have around them, and lets them fall back', () => {
    const game = stubGame();
    const mission = new Mission(game, MOCHE, () => {});
    wakeCity(game, mission);
    const { every, patience, levels, waterReach } = MOCHE.city!.homes;
    const looks = new Map<number, string>();
    game.dressBuilding = (id: number, model: { type: string }) => looks.set(id, model.type);
    // The first dwelling stands by the canal and the second one far from it.
    build(game, BuildingKind.HOUSE, 2);
    const [near, far] = [...game.buildings.values()].filter((b: any) => b.kind === BuildingKind.HOUSE) as any[];
    far.pos = { x: 200, z: 0 };
    game.runtime.canalDistance = (x: number) => x;
    game.players[0].resources = plenty();
    const homes = mission.city!.homes;
    tick(mission, every + 1);
    expect(homes.stateOf(near)!.level).toBe(1);
    expect(near.providesPop).toBe(levels[1].population);
    expect(looks.get(near.id)).toBe(levels[1].model.type);
    expect(homes.stateOf(far)!.level).toBe(0);
    expect(homes.heldBack()).toEqual({ need: 'water', count: 1 });
    expect(mission.city!.families()).toBe(levels[1].families + levels[0].families);
    // The finest level waits for vessels and a workshop near.
    tick(mission, every * 2);
    expect(homes.stateOf(near)!.level).toBe(1);
    // It travels in the save, with its look.
    const again = stubGame();
    again.buildings = game.buildings;
    const dressed: string[] = [];
    again.dressBuilding = (_id: number, model: { type: string }) => dressed.push(model.type);
    const other = new Mission(again, MOCHE, () => {});
    other.start();
    other.applySave(JSON.parse(JSON.stringify(mission.toSave())));
    expect(other.city!.families()).toBe(mission.city!.families());
    expect(dressed).toEqual([levels[1].model.type]);
    // A gate shut against the rain is borne; a longer thirst is not.
    game.toggleCanal();
    tick(mission, patience - 5);
    expect(homes.stateOf(near)!.level).toBe(1);
    expect(homes.stateOf(near)!.failing).toBe(true);
    tick(mission, 10);
    expect(homes.stateOf(near)!.level).toBe(0);
    expect(waterReach).toBeLessThan(200);
  });

  it('works faster in a workshop with families living near it', () => {
    const game = stubGame();
    const mission = new Mission(game, MOCHE, () => {});
    wakeCity(game, mission);
    build(game, BuildingKind.SMELTER, 1);
    expect(mission.city!.workshopAt(BuildingKind.SMELTER)!.pace).toBe(1);
    build(game, BuildingKind.HOUSE, 5);
    expect(mission.city!.workshopAt(BuildingKind.SMELTER)!.pace).toBeCloseTo(1 + 5 * MOCHE.city!.homes.handsPace);
  });

  it('keeps the city alive after the victory for whoever stays', () => {
    const game = stubGame();
    const mission = new Mission(game, MOCHE, () => {});
    wakeCity(game, mission);
    expect(mission.stay(), 'only a won mission can be stayed in').toBe(false);
    for (const o of MOCHE.objectives) (mission as any).objState.set(o.id, 'completed');
    tick(mission);
    expect(mission.ended).toBe(true);
    build(game, BuildingKind.HOUSE, 1);
    game.players[0].resources = plenty();
    tick(mission, 20);
    expect(game.players[0].resources.food, 'the match stops with the epilogue').toBe(3000);
    expect(mission.stay()).toBe(true);
    tick(mission, 20);
    expect(game.players[0].resources.food).toBeLessThan(3000);
    const loaded = new Mission(stubGame(), MOCHE, () => {});
    loaded.applySave(JSON.parse(JSON.stringify(mission.toSave())));
    expect(loaded.staying).toBe(true);
  });

  it('keeps the workshops going, and stops one on request', () => {
    const game = stubGame();
    const mission = new Mission(game, MOCHE, () => {});
    wakeCity(game, mission);
    build(game, BuildingKind.SMELTER, 1);
    game.players[0].resources = { food: 500, wood: 500, silver: 0, stone: 25 };
    tick(mission, 60);
    // Two pieces of 10 clay each, then it waits for more.
    expect(mission.city!.stockOf('ceramica')).toBe(2);
    expect(mission.city!.workshopAt(BuildingKind.SMELTER)!.idle).toBe('stone');
    mission.city!.toggleWorkshop('ceramica');
    game.players[0].resources.stone = 100;
    tick(mission, 60);
    expect(mission.city!.stockOf('ceramica'), 'stopped by the player').toBe(2);
    expect(game.players[0].resources.stone).toBe(100);
    mission.city!.toggleWorkshop('ceramica');
    tick(mission, 17);
    expect(mission.city!.stockOf('ceramica')).toBe(3);
    // The city travels in the save.
    const other = new Mission(stubGame(), MOCHE, () => {});
    other.start();
    other.applySave(JSON.parse(JSON.stringify(mission.toSave())));
    expect(other.city!.toSave()).toEqual(mission.city!.toSave());
  });

  it('sends out only the vessels the city can spare', () => {
    const game = stubGame();
    const mission = new Mission(game, MOCHE, () => {});
    wakeCity(game, mission);
    build(game, BuildingKind.SMELTER, 1);
    game.players[0].resources = { food: 500, wood: 500, silver: 0, stone: 500 };
    const { amount, reserve, gives } = MOCHE.city!.route;
    while (mission.city!.stockOf('ceramica') < reserve + amount - 1) tick(mission, 1);
    mission.caravanArrived(0, 0);
    expect(game.players[0].resources.silver, 'nothing to spare').toBe(0);
    while (mission.city!.stockOf('ceramica') < reserve + amount) tick(mission, 1);
    mission.caravanArrived(0, 0);
    expect(mission.city!.stockOf('ceramica')).toBe(reserve);
    expect(game.players[0].resources.silver).toBe(gives.silver);
  });

  it('raises the huacas faster in a content city', () => {
    expect(cityWorkPace(100)).toBeCloseTo(1.4);
    expect(cityWorkPace(50)).toBeCloseTo(1);
    expect(cityWorkPace(0)).toBeCloseTo(0.6);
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
    // Full houses: nobody new turns up to cover the yard.
    game.players[0].populationCap = 5;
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
});
