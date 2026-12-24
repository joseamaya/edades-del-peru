import { describe, expect, it } from 'vitest';
import { Game, setAutoStart } from '../src/core/Game';
import { DEFAULT_SETTINGS } from '../src/core/Config';
import { BuildingKind } from '../src/core/types';
import { bus } from '../src/core/EventBus';
import { CUSCO_CITY_PLAZA } from '../src/model/defs/cuscoCity';
import { headlessMission } from './headless';
import { CARAL_CAMP_BLOCKERS, CARAL_CITY_HOUSE_BLOCKERS } from '../src/model/defs/caralCity';
import { CHAVIN_CITY_BLOCKERS, CHAVIN_PLAZA_CIRCULAR, CHAVIN_PORTADA } from '../src/model/defs/chavinCity';
import { CARAL_HOUSE_ZONE, caralLength } from '../src/model/defs/sites';
import { MISSIONS } from '../src/campaign/defs/campaign';

describe('headless Game', () => {
  it('runs an AI-vs-AI match without DOM or renderer', () => {
    setAutoStart(false);
    const game = new Game(
      { ...DEFAULT_SETTINGS, mapSize: 128, fogOfWar: false, cinematic: false, showHints: false, soundEnabled: false },
      null,
      null,
      false,
      true,
    );
    game.ais.length = 0;
    game.addAI(0, 'normal');
    game.addAI(1, 'normal');
    for (let i = 0; i < 600; i++) game.update(1 / 60, i / 60);
    expect(game.stepCount).toBe(600);
    expect(game.units.size).toBeGreaterThan(0);
    expect(game.buildings.size).toBeGreaterThan(0);
    const alerts: string[] = [];
    const onAlert = (payload: { text: string }): void => {
      alerts.push(payload.text);
    };
    bus.on('alert', onAlert);
    const center = [...game.buildings.values()].find((building) => building.owner === 0 && building.kind === 'center');
    expect(center).toBeDefined();
    game.lastBaseAlert = -10_000;
    game.resolveDamage(0, center!.id, 1, { owner: 0 }, 'heavy');
    expect(alerts.length).toBeGreaterThan(0);
    bus.off('alert', onAlert);
    game.destroy();
    setAutoStart(true);
  });
});

describe('authored-site construction', () => {
  it('reserves the colonial kit footprints but opens Lima’s plaza apron', () => {
    const game = headlessMission('m_lima');
    try {
      // The east apron is outside the plaza-core keepout and clear of the portal/casona blockers.
      expect(game.canPlace(103, 150, 4)).toBe(true);
      // Inside the east casona: the authored footprint must reject the building.
      expect(game.canPlace(108, 160, 4)).toBe(false);
    } finally {
      game.destroy();
      setAutoStart(true);
    }
  });
});

/** Headless Caral match: the authored valley, its river and its fords. */
function caralGame(): Game {
  setAutoStart(false);
  const game = new Game(
    {
      ...DEFAULT_SETTINGS,
      missionId: 'm1_caral',
      fogOfWar: false,
      cinematic: false,
      showHints: false,
      soundEnabled: false,
    },
    null,
    null,
    false,
    true,
  );
  game.ais.length = 0;
  return game;
}

describe('drought grove', () => {
  it('dries only the riparian trees and leaves them standing', () => {
    const game = caralGame();
    const make = (id: number, x: number, z: number): { dry: boolean } => {
      const view = {
        dry: false,
        setDry(): void {
          this.dry = true;
        },
      };
      game.resourceNodes.set(id, {
        id,
        kind: 'tree',
        dead: false,
        depleted: false,
        pos: { x, y: 0, z },
        nodeView: view,
      } as never);
      return view;
    };
    const river = make(1, 70, 64);
    const desert = make(2, 230, 20);
    game.dryRiparianGrove();
    expect(river.dry, 'the grove along the Supe dies').toBe(true);
    expect(desert.dry, 'the desert keeps its trees').toBe(false);
    game.resourceNodes.clear();
    game.destroy();
    setAutoStart(true);
  });
});

describe('one simulation step for browser and headless', () => {
  it('advances an environmental event through the regular step, without a renderer', () => {
    setAutoStart(false);
    const game = new Game(
      { ...DEFAULT_SETTINGS, mapSize: 128, fogOfWar: false, cinematic: false, showHints: false, soundEnabled: false },
      null,
      null,
      false,
      true,
    );
    game.ais.length = 0;
    const farm = game.spawnScriptedBuilding(BuildingKind.FARM, 0, 64, 64);
    const before = farm.foodAmount;

    game.startEnvironmentalEvent('drought');
    const step = game.stepCount;
    // The headless loop used to skip the environment: a drought never reached the fields without a browser.
    for (let i = 0; i < 45; i++) game.update(1, i);
    expect(game.stepCount).toBe(step + 45);
    expect(game.environment.drought).toBe(1);
    expect(farm.foodAmount).toBeLessThan(before);

    game.destroy();
    setAutoStart(true);
  });
});

describe('drought on standing fields', () => {
  it('dries the harvest down and replanting does not refill it', () => {
    setAutoStart(false);
    const game = new Game(
      { ...DEFAULT_SETTINGS, mapSize: 128, fogOfWar: false, cinematic: false, showHints: false, soundEnabled: false },
      null,
      null,
      false,
      true,
    );
    game.ais.length = 0;
    const farm = game.spawnScriptedBuilding(BuildingKind.FARM, 0, 64, 64);
    const before = farm.foodAmount;
    expect(before).toBeGreaterThan(0);

    game.startEnvironmentalEvent('drought');
    for (let i = 0; i < 45; i++) game.updateEnvironment(1);
    expect(game.environment.drought).toBe(1);
    expect(farm.foodAmount).toBeLessThan(before);
    expect(farm.foodAmount).toBeCloseTo(before * 0.5, -1);

    // A field sown during the drought yields less than the one it replaces, never a full irrigated crop.
    const dry = farm.foodAmount;
    farm.foodAmount = 0;
    game.players[0].resources.wood = 100;
    expect(game.replantFarm(farm.id)).toBe(true);
    expect(farm.foodAmount).toBeGreaterThan(0);
    // The dried yield (the ramp rounds at each step), never the full irrigated harvest.
    expect(farm.foodAmount).toBeLessThan(dry * 1.05);
    expect(farm.foodAmount).toBeLessThan(before);
    expect(farm.foodAmount).toBeLessThan(before);
    // The rescale is ratio-based: applying it again (the load path does) does not dry the field twice.
    const once = farm.foodAmount;
    game.refreshFarmYields();
    expect(farm.foodAmount).toBe(once);

    game.destroy();
    setAutoStart(true);
  });
});

describe('seasonal water', () => {
  it('keeps the sea level while the Supe follows the drought', () => {
    const game = caralGame();
    const sea = game.mapProfile.water.level;
    expect(game.waterSurfaceAt(caralLength(10), caralLength(128)), 'the Pacific starts at sea level').toBe(sea);
    game.startEnvironmentalEvent('drought');
    for (let i = 0; i < 45; i++) game.updateEnvironment(1);
    expect(game.environment.drought).toBe(1);
    expect(game.waterSurfaceAt(caralLength(10), caralLength(128)), 'the Pacific does not follow the Supe').toBe(sea);
    expect(game.waterSurfaceAt(caralLength(70), caralLength(128)), 'the river does drop').toBeLessThan(sea);
    game.destroy();
    setAutoStart(true);
  });
});

/** Headless Tambotoco match: the authored valley, its stream and the dry ford bar. */
function tambotocoGame(): Game {
  setAutoStart(false);
  const game = new Game(
    {
      ...DEFAULT_SETTINGS,
      missionId: 'm_tambotoco',
      fogOfWar: false,
      cinematic: false,
      showHints: false,
      soundEnabled: false,
    },
    null,
    null,
    false,
    true,
  );
  game.ais.length = 0;
  return game;
}

describe('Tambotoco stream ford', () => {
  it('crosses on the dry bar and keeps the deep channel impassable', () => {
    const game = tambotocoGame();
    const ford = { x: 220, z: 122 };
    expect(game.isFordAt(ford.x, ford.z), 'the bar is inside the authored ford').toBe(true);
    expect(game.terrain.isWater(ford.x, ford.z), 'the bar is dry').toBe(false);
    expect(game.pathfinder.isWalkable(ford.x, ford.z), 'the bar is crossable').toBe(true);
    // The wide dry bar follows the stream through the authored band; the deep channel downstream stays water.
    expect(game.isFordAt(218, 124), 'the authored 10 m band is kept').toBe(true);
    expect(game.isFordAt(222, 120), 'the bar continues across the stream').toBe(true);
    expect(game.isFordAt(231, 105), 'downstream is outside the ford').toBe(false);
    expect(game.pathfinder.isWalkable(231, 105), 'deep water is not').toBe(false);
    const route = game.pathfinder.pathfind(ford.x - 10, ford.z, ford.x + 10, ford.z);
    expect(route.length, 'a route crosses the stream on the bar').toBeGreaterThan(0);
    game.destroy();
    setAutoStart(true);
  });
});

describe('Supe fords', () => {
  it('keeps the river continuous and walkable at the crossings', () => {
    const game = caralGame();
    // Authored on the 256 m transect (the northern ford at z 64, the Supe at x 70), stretched to 320 m.
    const at = (x: number, z: number) => [caralLength(x), caralLength(z)] as const;
    // The bar sits under the waterline (so the river reads as continuous) but the pathfinder wades it.
    expect(game.isFordAt(...at(70, 64))).toBe(true);
    expect(game.terrain.isWater(...at(70, 64))).toBe(true);
    expect(game.pathfinder.isWalkable(...at(70, 64)), 'the ford is crossable').toBe(true);
    // Off the ford the channel is open water and stays impassable.
    expect(game.isFordAt(...at(70, 54))).toBe(false);
    expect(game.pathfinder.isWalkable(...at(70, 54)), 'deep water is not').toBe(false);
    // Bank to bank: the route the units take crosses the ford instead of stopping at the water.
    const route = game.pathfinder.pathfind(...at(55, 64), ...at(85, 64));
    expect(route.length, 'a route exists across the Supe').toBeGreaterThan(0);
    expect(
      route.some((point) => Math.abs(point.z - caralLength(64)) <= caralLength(4.5)),
      'it crosses on the ford',
    ).toBe(true);
    game.destroy();
    setAutoStart(true);
  });
});

describe('headless authored-site collision', () => {
  it('blocks Cusco’s ushnu without a renderer', () => {
    setAutoStart(false);
    const game = new Game(
      {
        ...DEFAULT_SETTINGS,
        missionId: 'm_cusco_1536',
        fogOfWar: false,
        cinematic: false,
        showHints: false,
        soundEnabled: false,
      },
      null,
      null,
      false,
      true,
    );
    // The ushnu is the layout's centred piece at the plaza anchor; the plaza floor around it stays open
    // (the urban fabric starts past the plaza ring, so the square itself is still walkable).
    expect(game.pathfinder.isWalkable(CUSCO_CITY_PLAZA.x, CUSCO_CITY_PLAZA.z)).toBe(false);
    expect(game.pathfinder.isWalkable(CUSCO_CITY_PLAZA.x - 9, CUSCO_CITY_PLAZA.z + 7)).toBe(true);
    game.destroy();
    setAutoStart(true);
  });

  it('blocks Lima’s cathedral without a renderer and keeps the plaza walkable', () => {
    setAutoStart(false);
    const game = new Game(
      {
        ...DEFAULT_SETTINGS,
        missionId: 'm_lima_1821',
        fogOfWar: false,
        cinematic: false,
        showHints: false,
        soundEnabled: false,
      },
      null,
      null,
      false,
      true,
    );
    const site = game.siteDef!;
    // The cathedral sits 19.5 m north of the plaza anchor; the plaza itself stays open around the fountain.
    expect(game.pathfinder.isWalkable(site.anchor.x, site.anchor.z - 19.5)).toBe(false);
    expect(game.pathfinder.isWalkable(site.anchor.x + 4, site.anchor.z + 4)).toBe(true);
    game.destroy();
    setAutoStart(true);
  });

  it('opens only Caral’s periphery to the player’s houses inside the site keepout', () => {
    setAutoStart(false);
    const game = new Game(
      {
        ...DEFAULT_SETTINGS,
        missionId: 'm1_caral',
        fogOfWar: false,
        cinematic: false,
        showHints: false,
        soundEnabled: false,
      },
      null,
      null,
      false,
      true,
    );
    const zone = CARAL_HOUSE_ZONE;
    expect(game.canPlace(zone.x, zone.z, 2, BuildingKind.HOUSE), 'a house in the periphery').toBe(true);
    expect(game.canPlace(zone.x, zone.z, 4, BuildingKind.MILL), 'no other building there').toBe(false);
    // The rest of the city stays reserved, houses included.
    expect(game.canPlace(205, 110, 2, BuildingKind.HOUSE)).toBe(false);
    game.destroy();
    setAutoStart(true);
  });

  it('admits only the reserved buildings through Moche’s site keepout', () => {
    setAutoStart(false);
    const game = new Game(
      {
        ...DEFAULT_SETTINGS,
        missionId: 'm3_moche_recuay',
        fogOfWar: false,
        cinematic: false,
        showHints: false,
        soundEnabled: false,
      },
      null,
      null,
      false,
      true,
    );
    const mission = MISSIONS.find((m) => m.id === 'm3_moche_recuay')!;
    const plots = mission.layout?.site?.reservedPlots ?? [];
    expect(plots.length).toBeGreaterThan(0);
    for (const plot of plots) {
      expect(plot.allows).toBeTruthy();
      expect(game.canPlace(plot.x, plot.z, 2, plot.allows), `${plot.label} admits its building`).toBe(true);
      expect(game.canPlace(plot.x, plot.z, 2, BuildingKind.MILL), `no other building on ${plot.label}`).toBe(false);
    }
    game.destroy();
    setAutoStart(true);
  });

  it('blocks Caral’s kit houses without a renderer once the city is in use', () => {
    setAutoStart(false);
    const game = new Game(
      {
        ...DEFAULT_SETTINGS,
        missionId: 'm1_caral',
        fogOfWar: false,
        cinematic: false,
        showHints: false,
        soundEnabled: false,
      },
      null,
      null,
      false,
      true,
    );
    const house = CARAL_CITY_HOUSE_BLOCKERS[0]!;
    const camp = CARAL_CAMP_BLOCKERS[0]!;
    // The terrace opens empty; the house waits for `finished`, the camp stands from `foundation` until the city
    // is in use.
    expect(game.pathfinder.isWalkable(house.x, house.z)).toBe(true);
    expect(game.pathfinder.isWalkable(camp.x, camp.z)).toBe(true);
    game.setSitePhase('foundation');
    expect(game.pathfinder.isWalkable(camp.x, camp.z)).toBe(false);
    game.setSitePhase('in_use');
    // A residence beside a complex comes with that complex's works, not with the phase.
    expect(house.build, 'the kit residences belong to a complex').toBeTruthy();
    expect(game.pathfinder.isWalkable(house.x, house.z)).toBe(true);
    game.addSiteBuild(house.build!);
    expect(game.pathfinder.isWalkable(house.x, house.z)).toBe(false);
    expect(game.pathfinder.isWalkable(camp.x, camp.z)).toBe(true);
    expect(game.pathfinder.isWalkable(house.x + 30, house.z + 30)).toBe(true);
    game.destroy();
    setAutoStart(true);
  });

  it('blocks Chavín’s temple masses without a renderer', () => {
    setAutoStart(false);
    const game = new Game(
      {
        ...DEFAULT_SETTINGS,
        missionId: 'm2_chavin',
        fogOfWar: false,
        cinematic: false,
        showHints: false,
        soundEnabled: false,
      },
      null,
      null,
      false,
      true,
    );
    const temple = CHAVIN_CITY_BLOCKERS[0]!;
    const portada = CHAVIN_CITY_BLOCKERS.find(
      (b) => Math.abs(b.x - CHAVIN_PORTADA.x) < 2 && Math.abs(b.z - CHAVIN_PORTADA.z) < 2,
    )!;
    // The community opens with no temple mass: the first mound blocks once it is raised.
    expect(game.pathfinder.isWalkable(temple.x, temple.z)).toBe(true);
    game.setSitePhase('separate_mound');
    expect(game.pathfinder.isWalkable(temple.x, temple.z)).toBe(false);
    // The portada waits for the Black and White stage.
    expect(game.pathfinder.isWalkable(portada.x, portada.z)).toBe(true);
    game.setSitePhase('black_white');
    expect(game.pathfinder.isWalkable(portada.x, portada.z)).toBe(false);
    // The Plaza Circular stays open: the pilgrims are hosted inside it.
    expect(game.pathfinder.isWalkable(CHAVIN_PLAZA_CIRCULAR.x, CHAVIN_PLAZA_CIRCULAR.z)).toBe(true);
    game.destroy();
    setAutoStart(true);
  });
});

describe('Moche clay bank', () => {
  it('guarantees clay inside the ring the adobe goal draws', () => {
    const game = headlessMission('m3_moche_recuay');
    try {
      const mission = MISSIONS.find((m) => m.id === 'm3_moche_recuay')!;
      const clay = mission.objectives.find((o) => o.id === 'a2_acopio')!;
      const at = clay.pos!;
      const radius = clay.radius ?? 0;
      const authored = mission.layout?.quarries ?? [];
      expect(authored.length).toBeGreaterThan(0);
      const wells = [...game.resourceNodes.values()].filter(
        (n) => n.kind === 'well' && !n.dead && Math.hypot(n.pos.x - at.dx, n.pos.z - at.dz) <= radius,
      );
      // The stone slot is the adobes' clay: the ring must never be an empty circle.
      expect(wells.length).toBeGreaterThanOrEqual(authored.length);
      // The authored banks are the large outcrops; the scattered stone stays small.
      expect(wells.filter((n) => n.scale > 1).length).toBe(authored.length);
      // The mark in the middle of so wide a ring stands on clay too.
      expect(wells.some((n) => Math.hypot(n.pos.x - at.dx, n.pos.z - at.dz) < 5)).toBe(true);
    } finally {
      game.destroy();
      setAutoStart(true);
    }
  });
});

describe('heritage card availability', () => {
  it('offers Chavín’s plaza and portada cards before their monuments stand', () => {
    const game = headlessMission('m2_chavin');
    try {
      const mission = game.mission!;
      game.setSitePhase('consolidation');
      // No call offered yet: the unbuilt monument stays unpickable.
      expect(game.heritagePickable('chavin_plaza_circular')).toBe(false);
      mission.objState.set('a3_canteria', 'completed');
      // The Plaza Circular raises its own phase: its card answers clicks while it is still to rise,
      // listed but disabled until the fine stone is in store.
      expect(game.heritageStanding('chavin_plaza_circular')).toBe(false);
      expect(game.heritagePickable('chavin_plaza_circular')).toBe(true);
      expect(mission.callableAt('chavin_plaza_circular')[0]?.ready).toBe(false);
      mission.objState.set('a3_piedra_fina', 'completed');
      expect(mission.callableAt('chavin_plaza_circular')[0]?.ready).toBe(true);
      // The Portada raises Black and White from the Edificio A card, which stands with that same phase.
      mission.objState.set('a3_plaza', 'completed');
      game.setSitePhase('plazas');
      expect(game.heritageStanding('chavin_edificio_a')).toBe(false);
      expect(game.heritagePickable('chavin_edificio_a')).toBe(true);
    } finally {
      game.destroy();
      setAutoStart(true);
    }
  });
});
