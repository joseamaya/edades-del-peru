import { MOCHE_SCENERY } from '../../../model/defs/sceneryLabels';
import { Era, CivId, HistoricalPeriod, UnitKind, BuildingKind } from '../../../core/types';
import type { MissionDef } from '../../types';
import { CITY_BUILDING_SCALE } from '../cityBuildingScale';
import type { CityDef } from '../../City';
import { MOCHE_MAP_SIZE, mocheLength } from '../../../model/defs/mocheSite';
import {
  MOCHE_CITY_ANCHOR,
  MOCHE_HUACA_SOL_ANCHOR,
  MOCHE_LUNA_WORKS,
  MOCHE_URBAN_CORE,
} from '../../../model/defs/mocheCity';

// The Moche valley reads west to east: the sea and the fishing hamlet, the irrigated fan and the
// community, the huacas terrace at the foot of Cerro Blanco, and the sierra route in the south-east.
const MOCHE_BASE = { x: 0.3, z: 0.66 } as const;
const MOCHE_SITE_FOCUS = { x: 0.62, z: 0.38 } as const;
const MOCHE_RIVER_LABEL = { x: 0.42, z: 0.1 } as const;
const MOCHE_CERRO_BLANCO = { x: 0.87, z: 0.36 } as const;
// The canal's intake is on the river; its contour runs past the huacas' west side into the fields.
const MOCHE_CANAL = { x: 0.42, z: 0.52 } as const;
const MOCHE_CANAL_PATH = [
  { x: 0.5, z: 0.11 },
  { x: 0.48, z: 0.2 },
  { x: 0.45, z: 0.3 },
  { x: 0.43, z: 0.42 },
  { x: 0.42, z: 0.52 },
  { x: 0.4, z: 0.62 },
  { x: 0.36, z: 0.7 },
  { x: 0.31, z: 0.74 },
] as const;
// Secondary acequias drawn from the main canal: the community's fields (Act I) and the city's southern
// sector (Act III). They are fed by the same river, so they share its water, not add to it.
const MOCHE_ACEQUIA_COMUNIDAD = [
  { x: 0.428, z: 0.47 },
  { x: 0.39, z: 0.5 },
  { x: 0.34, z: 0.54 },
  { x: 0.3, z: 0.59 },
] as const;
const MOCHE_ACEQUIA_CIUDAD = [
  { x: 0.4, z: 0.6 },
  { x: 0.44, z: 0.57 },
  { x: 0.48, z: 0.53 },
  { x: 0.53, z: 0.5 },
] as const;
// The middle of each branch, where its fields count.
const MOCHE_BRANCH_COMUNIDAD = MOCHE_ACEQUIA_COMUNIDAD[2];
const MOCHE_BRANCH_CIUDAD = MOCHE_ACEQUIA_CIUDAD[2];
// The clay bank in the irrigated fan west of the huacas: earth for the moulded adobes, far from the
// sierra frontier so the fighting never reaches the adobe crews.
const MOCHE_CLAY = { x: 0.45, z: 0.65 } as const;
const MOCHE_CLAY_RADIUS = mocheLength(32);
// The residential sector west of the urban core, where the city's dwellings may rise.
const MOCHE_HOUSE_ZONE = { x: 0.48, z: 0.52, rx: 0.055, rz: 0.065 } as const;
// The exchange plaza on the valley edge south of the site keepout (a market cannot rise inside it).
const MOCHE_FERIA = { x: 0.6, z: 0.58 } as const;
// Reserved plots for the ceramic, textile and metal workshops (world metres), clear of the urban blockers.
const MOCHE_CERAMICA = { x: 188, z: 162 } as const;
const MOCHE_TEXTIL = { x: 205, z: 160 } as const;
const MOCHE_METAL = { x: 205, z: 177 } as const;
const MOCHE_WORKSHOP_PLOTS = [
  {
    ...MOCHE_CERAMICA,
    w: 12,
    d: 12,
    label: 'Solar reservado para el taller de cerámica',
    allows: BuildingKind.SMELTER,
  },
  { ...MOCHE_TEXTIL, w: 12, d: 12, label: 'Solar reservado para el taller textil', allows: BuildingKind.SAWMILL },
  { ...MOCHE_METAL, w: 12, d: 12, label: 'Solar reservado para el taller metalúrgico', allows: BuildingKind.ARSENAL },
] as const;
// The yard where the adobes dry, beside the Luna: what the El Niño rain threatens in Act II.
const MOCHE_TENDAL = { x: 0.71, z: 0.46 } as const;
// The sierra route, where Act IV is decided; the Recuay camp sits beyond it.
const MOCHE_ENEMY_ANCHOR = { x: 0.82, z: 0.72 } as const;
const MOCHE_FRONTIER = { x: 0.74, z: 0.66 } as const;
// The exchange post stands on the route the player opened, where the valley's goods meet the highland's.
const MOCHE_PUESTO = MOCHE_FRONTIER;
// Where the band holds the caravan of Act II: on the road up, short of the frontier and far from the huacas.
const MOCHE_RESCATE = { x: 0.68, z: 0.69 } as const;
// Higher up the road, where the raids come down from.
const MOCHE_SIERRA = { x: 0.93, z: 0.8 } as const;
/** How far from each end of the road its market may stand. */
const MOCHE_MARKET_RADIUS = mocheLength(28);
// The dry quebrada south of the route: the raiders camp there, behind the post.
const MOCHE_QUEBRADA = { x: 0.66, z: 0.84 } as const;
// Its upper end, out of sight of the post, where the camp's men come in.
const MOCHE_QUEBRADA_HEAD = { x: 0.68, z: 0.94 } as const;
// Open apron west of the Huaca del Sol, where the crews work instead of on the monument's own mass.
const MOCHE_SOL_WORKS = { x: MOCHE_HUACA_SOL_ANCHOR.x - mocheLength(15), z: MOCHE_HUACA_SOL_ANCHOR.z } as const;

/** World metres of a map fraction, for the anchors that are not heritage points. */
const world = (p: { x: number; z: number }) => ({ x: p.x * MOCHE_MAP_SIZE, z: p.z * MOCHE_MAP_SIZE });
/** A normalized point as an absolute objective anchor. */
const objectiveAt = (p: { x: number; z: number }) => ({ dx: p.x * MOCHE_MAP_SIZE, dz: p.z * MOCHE_MAP_SIZE });
/** Map fraction of a world point, for the layout fields authored in metres. */
const fraction = (p: { x: number; z: number }) => ({ x: p.x / MOCHE_MAP_SIZE, z: p.z / MOCHE_MAP_SIZE });
const MOCHE_CLAY_AT = world(MOCHE_CLAY);
// Authored clay outcrops inside the ring: the circled ground always has clay to dig, whatever the
// seed scatters elsewhere. The stone slot is the adobes' material.
const MOCHE_CLAY_QUARRIES = [
  { x: MOCHE_CLAY_AT.x - mocheLength(14), z: MOCHE_CLAY_AT.z - mocheLength(6) },
  { x: MOCHE_CLAY_AT.x + mocheLength(12), z: MOCHE_CLAY_AT.z + mocheLength(10) },
  { x: MOCHE_CLAY_AT.x + mocheLength(1), z: MOCHE_CLAY_AT.z + mocheLength(20) },
] as const;
// Where the south bank comes to rest once the resource spawner has settled the three of them.
const MOCHE_CLAY_MARK = { x: MOCHE_CLAY_AT.x + mocheLength(2), z: MOCHE_CLAY_AT.z + mocheLength(16) };

// The huacas' monumental project, as at Caral: the Depósito feeds the crew and gives up the turn's
// adobes and timber; the timer pauses (it does not reset) when the store runs short.
const MOCHE_TURN_TIME = 30;
/** The Luna's one long turn: the fill of the Templo Viejo and the new temple beside it. */
const MOCHE_TEMPLE_TIME = 45;
const MOCHE_CREW_FOOD = 1.5;
const MOCHE_TEMPLE_MATERIALS = { stone: 140, wood: 50 } as const;
const MOCHE_SOL_BODY_MATERIALS = { stone: 60, wood: 20 } as const;
const MOCHE_SOL_SUMMIT_MATERIALS = { stone: 80, wood: 30 } as const;
const MOCHE_RENOVATION_MATERIALS = { stone: 70, wood: 35 } as const;
/** The project's materials, all in the Depósito before the works start. Game quantities, not a volume. */
const MOCHE_WORKS_STOCK = { stone: 160, wood: 80, food: 120 } as const;
/** The El Niño rain (Act II): game seconds the crews have, and what the yard loses if nobody covers it. */
const MOCHE_RAIN_TIME = 130;
// Staggered, so the loss of one is told before the next, and both before the sky clears.
const MOCHE_GATE_DEADLINE = 110;
const MOCHE_YARD_DEADLINE = 120;
/**
 * The low ground beside the main canal where the run-off stands, and the silt it leaves for whoever sows it before
 * it dries. Farming on El Niño floodwater is documented in the Chicama valley (Pampa de Mocán), not here.
 */
const MOCHE_BAJO = { x: 0.36, z: 0.44 } as const;
const MOCHE_SILT_DEADLINE = 110;
const MOCHE_SILT_GROWS = 60;
const MOCHE_SILT_FOOD = 300;
/**
 * The sand of Act III comes in from the coast over the fields that drank first. Bawden reports dunes over field
 * systems south of the river in this valley (c. AD 560-600); the front, its pace and the choice are the game's.
 */
const MOCHE_DUNE_TIME = 150;
const MOCHE_SAND = {
  comunidad: { x: 0.335, z: 0.565, rx: 0.085, rz: 0.07 },
  ciudad: { x: 0.475, z: 0.545, rx: 0.07, rz: 0.06 },
} as const;
const MOCHE_RAIN_LOSS = { stone: -100, wood: -20 } as const;

/** What the city has to reach before the Sol is crowned, and what the raiders ask to let the caravans pass. */
const MOCHE_CITY_FAMILIES = 16;
const MOCHE_CITY_WELLBEING = 60;
const MOCHE_CITY_GOODS = { ceramica: 6, textil: 4, metal: 4 } as const;
const MOCHE_PASS_PRICE = { ceramica: 5, textil: 4 } as const;
/** Game seconds of quiet between one raid beaten and the next, and the eve of the battle for it. */
const MOCHE_RAID_EVERY = 110;
/** Seconds between the opening of the road and the first raid on it. */
const MOCHE_FIRST_RAID = 25;
const MOCHE_EVE_TIME = 75;
/** Game seconds between the host's vanguard coming down and its main body: time to beat the first and close ranks. */
const MOCHE_VANGUARD_LEAD = 60;
const MOCHE_HOST_TAG = 'hueste_recuay';
const MOCHE_RAID_TAG = 'partida_recuay';
/** Ground the community knows from the start: its fields and river, both huacas, the clay and the lower road. */
const MOCHE_HOME_GROUND = [
  { at: MOCHE_BASE, radius: 52 },
  { at: MOCHE_CANAL, radius: 48 },
  { at: { x: 0.48, z: 0.2 }, radius: 40 },
  { at: MOCHE_SITE_FOCUS, radius: 62 },
  { at: { x: 0.52, z: 0.62 }, radius: 40 },
] as const;

/** The townspeople, as figures: whoever rebuilds a house, walks the streets or leaves the valley. */
const MOCHE_PEOPLE = ['moche_worker_m', 'moche_worker_f'] as const;
const MOCHE_QUINCHA = { type: 'house_moche_quincha', scale: 1 } as const;

/** The living city (`City`): what its families use, what its workshops make and what its road brings back. */
const MOCHE_CITY: CityDef = {
  startsAfter: 'a1_deposito',
  // Several families shared a compound, and the better built ones held larger households (Chapdelaine 2011; Van
  // Gijseghem 2001). One, two and three are game numbers (docs/historia/campanas/moche_recuay.md).
  homes: {
    emptyModel: { type: 'house_moche_empty', scale: 1 },
    levels: [
      { name: 'Casa de quincha', icon: '🛖', families: 1, population: 5, needs: [], model: MOCHE_QUINCHA },
      {
        name: 'Conjunto de adobe',
        icon: '🏠',
        families: 2,
        population: 7,
        needs: ['water', 'food'],
        model: { type: 'house_moche_adobe', scale: 1 },
      },
      {
        name: 'Gran conjunto con almacén',
        icon: '🏘️',
        families: 3,
        population: 9,
        needs: ['water', 'food', 'household', 'workshop'],
        model: { type: 'house_moche_fine', scale: 1 },
      },
    ],
    // Floors were covered with fill and laid again on top (Uceda 2010); that a cane house becomes an adobe
    // compound on its own spot, in seconds, is the game's.
    builders: MOCHE_PEOPLE,
    // The main canal waters the west edge of the residential sector and the workshops lie east of it: the city's
    // own acequia is what lets one place have both.
    waterReach: 18,
    workshopReach: 40,
    every: 40,
    // Longer than the El Niño rain, so closing the gate against it costs no dwelling its level.
    patience: 170,
    handsPace: 0.04,
    handsMax: 0.5,
  },
  // Canals brought water among the compounds (Chapdelaine, in Swenson and Chiguala 2018) and the workshops are
  // excavated; who went, how many, their paths and the jar are the game's. They never go to the huacas.
  streets: {
    title: 'Vecinos de la ciudad',
    detail: 'Van por agua a la acequia o al taller',
    people: MOCHE_PEOPLE,
    familiesEach: 3.3,
    max: 6,
    vessel: 'jar',
    // From the community's fields to the workshop quarter.
    ground: [{ x: 0.48, z: 0.525, rx: 0.18, rz: 0.115 }],
  },
  foodPerFamily: 0.11,
  household: { good: 'ceramica', lasts: 420, after: 'a3_familias' },
  workshops: [
    // Clay and firewood; cotton in the engine's plant-fibre slot (`wood`); ore and charcoal.
    {
      good: 'ceramica',
      building: BuildingKind.SMELTER,
      time: 14,
      cost: { stone: 10, wood: 3 },
      cap: 10,
      icon: '🏺',
    },
    { good: 'textil', building: BuildingKind.SAWMILL, time: 22, cost: { wood: 9 }, cap: 6, icon: '🧵' },
    { good: 'metal', building: BuildingKind.ARSENAL, time: 28, cost: { silver: 14, wood: 4 }, cap: 5, icon: '🔨' },
  ],
  guards: {
    house: BuildingKind.BARRACKS,
    reserve: 4,
    units: [
      { good: 'metal', unit: UnitKind.MOCHE_WARRIOR, food: 30, every: 25, max: 8 },
      { good: 'textil', unit: UnitKind.MUSKETEER, food: 20, every: 25, max: 5 },
    ],
  },
  growth: { min: 60, every: 50, maxWorkers: 18 },
  decline: { below: 25, every: 45, minWorkers: 6 },
  // Bawden reads the droughts and floods of c. 560-600 as a time when leaders could not feed their people; that the
  // city empties house by house, and every time here, are game rules (docs/historia/campanas/moche_recuay.md). The
  // water lasts longer than the El Niño rain, so shutting the gate against it drives nobody away.
  hardship: {
    grace: { food: 45, water: 240 },
    every: 18,
    collapse: 60,
    // South, out of the valley by the coast.
    leavers: { people: MOCHE_PEOPLE, to: objectiveAt({ x: 0.5, z: 0.95 }) },
    defeat:
      'Las casas han quedado vacías: sin comida ni agua, las familias buscaron otro lugar donde vivir. En la historia, la ciudad de las huacas siguió en pie después de las grandes lluvias.',
  },
  route: {
    from: objectiveAt(MOCHE_FERIA),
    to: objectiveAt(MOCHE_PUESTO),
    radius: MOCHE_MARKET_RADIUS,
    good: 'ceramica',
    amount: 2,
    // What the city's goal and the pass ask for stays home.
    reserve: 6,
    gives: { silver: 60, wood: 40 },
  },
};

function mocheWorkTurn(materials: { stone?: number; wood?: number }, minUnits = 4, time = MOCHE_TURN_TIME) {
  return {
    time,
    minUnits,
    consume: { resource: 'food', perSecond: MOCHE_CREW_FOOD, store: BuildingKind.MILL, materials },
  } as const;
}

export const m3MocheRecuay: MissionDef = {
  id: 'm3_moche_recuay',
  title: 'La Ciudad de las Huacas',
  subtitle: 'Moche · c. 100–800 d.C.',
  history:
    'En el valle bajo del río Moche, en la costa norte, una comunidad crece entre campos irrigados, talleres y las Huacas del Sol y de la Luna. El agua del río se reparte por canales; el barro del valle se vuelve adobe; y el adobe levanta los templos.\n' +
    'Levanta la ciudad y hazla vivir: reparte el agua, protégela de las lluvias de El Niño, mantén contentas a sus familias y defiende la ruta de la sierra.',
  victory:
    'El centro de las Huacas de Moche alcanza su apogeo: el valle irrigado, los talleres y los templos sostenidos por el trabajo comunal. Hacia 800–850 d.C. el centro de las Huacas de Moche pierde su poder y se abandona; las causas se debaten y el juego no las reduce a una sola.',
  defeat: 'El valle no logra sostener su comunidad ni sus templos.',
  period: HistoricalPeriod.EARLY_INTERMEDIATE,
  // The mission's own span: the period opens in 200 a.C., centuries before the huacas of Moche.
  periodNote: 'c. 100–800 d.C.',
  tutorial: true,
  modelMission: true,
  narrator: 'Voz de los valles moche',
  farewell: [
    {
      pos: objectiveAt(MOCHE_HOUSE_ZONE),
      raised: { kind: BuildingKind.HOUSE, radius: 60 },
      zoom: 60,
      seconds: 4,
      title: 'Las casas de la ciudad',
      text: 'Levantaste {count} casas. Bajo las de esta ciudad quedaron otras: piso sobre piso, durante siglos.',
    },
    {
      pos: objectiveAt(MOCHE_HOUSE_ZONE),
      raised: { kind: BuildingKind.SMELTER, radius: 160 },
      zoom: 48,
      seconds: 4,
      title: 'Los talleres',
      text: 'Aquí trabajaron el barro, el hilo y el metal. En la ciudad se hallaron moldes, martillos de piedra y restos de cobre.',
    },
    {
      pos: { dx: MOCHE_LUNA_WORKS.x + mocheLength(12), dz: MOCHE_LUNA_WORKS.z },
      zoom: 78,
      seconds: 5,
      title: 'La Huaca de la Luna',
      text: 'El relleno que cerró los templos viejos guardó también sus muros pintados.',
    },
    {
      pos: { dx: MOCHE_HUACA_SOL_ANCHOR.x, dz: MOCHE_HUACA_SOL_ANCHOR.z },
      zoom: 96,
      seconds: 5,
      title: 'La Huaca del Sol',
      text: 'La coronaste con la ciudad en pie. Siglos después desviaron el río para buscar oro, y se perdió la mayor parte.',
    },
  ],
  introStyle: 'cinema',
  intro: [
    {
      kicker: 'VALLE DE MOCHE · c. 100–800 d.C.',
      title: 'El valle de las huacas',
      text: 'El río Moche baja de los Andes, cruza el desierto costero y llega al mar. Con canales, el agua convierte la arena en campos; con barro, el valle levanta sus templos.',
      seconds: 12,
      source: 'docs/historia/campanas/moche_recuay.md',
      image: 'media/moche/cine-huacas.webp',
      motion: 'push',
    },
    {
      kicker: 'ENTRE EL DESIERTO Y EL RÍO',
      title: 'Un valle que hay que repartir',
      text: 'La Huaca de la Luna se alza al pie del Cerro Blanco; enfrente crecerá, por etapas, la del Sol. Entre ellas está el núcleo urbano: el centro que organiza el agua, la producción y el poder.',
      seconds: 13,
      source: 'docs/historia/campanas/moche_recuay.md',
      map: {
        view: { x: 60, z: 30, size: 260 },
        marks: [
          { x: world(MOCHE_SITE_FOCUS).x, z: world(MOCHE_SITE_FOCUS).z, label: 'Huacas', side: 'place' },
          { x: world(MOCHE_RIVER_LABEL).x, z: world(MOCHE_RIVER_LABEL).z, label: 'Río Moche', side: 'place' },
          { x: world(MOCHE_CLAY).x, z: world(MOCHE_CLAY).z, label: 'Arcilla', side: 'place' },
          { x: world(MOCHE_BASE).x, z: world(MOCHE_BASE).z + 8, label: 'Comunidad', side: 'player', delay: 0.6 },
        ],
        routes: [
          {
            side: 'player',
            label: 'Canal',
            dashed: true,
            points: MOCHE_CANAL_PATH.map((p) => world(p)),
            delay: 1.4,
          },
          {
            side: 'player',
            label: 'Adobes',
            points: [world(MOCHE_CLAY), MOCHE_CITY_ANCHOR],
            delay: 3.2,
          },
        ],
      },
    },
    {
      kicker: 'TU MANDO',
      title: 'Del barro al templo',
      text: 'Decide a quién llega primero el agua, protege los adobes cuando el cielo se cierre y cuida a las familias: una ciudad que vive bien levanta huacas, llena caravanas y arma a quien defienda su ruta.',
      seconds: 15,
      source: 'docs/historia/campanas/moche_recuay.md',
      image: 'media/moche/cine-plaza.webp',
      motion: 'pan-right',
    },
  ],
  epilogueImage: 'media/moche/intro-epilogo.webp',
  playerCiv: CivId.MOCHE,
  enemyCiv: CivId.RECUAY,
  region: 'north_coast',
  map: { seed: 400, type: 'coast', size: MOCHE_MAP_SIZE },
  // 320 m / (2.4 m/s × 0.9) ≈ 2:28, the model-mission crossing band (pattern §3).
  unitSpeedScale: 0.9,
  buildingScale: CITY_BUILDING_SCALE,
  // Extra hands shorten the works: spare workers are worth training.
  crewSpeed: true,
  layout: {
    scenery: MOCHE_SCENERY,
    labels: [
      { text: 'Valle de Moche', ...MOCHE_BASE, kind: 'settlement' },
      { text: 'Huacas del Sol y de la Luna', ...MOCHE_SITE_FOCUS, kind: 'region' },
      { text: 'Río Moche', ...MOCHE_RIVER_LABEL, kind: 'water' },
      { text: 'Cerro Blanco', ...MOCHE_CERRO_BLANCO, kind: 'region' },
      { text: 'Tendal de adobes', ...MOCHE_TENDAL, kind: 'region' },
      { text: 'Cantera de arcilla', ...MOCHE_CLAY, kind: 'region' },
      { text: 'Ruta de la sierra (hacia Áncash)', x: MOCHE_ENEMY_ANCHOR.x, z: MOCHE_ENEMY_ANCHOR.z, kind: 'region' },
    ],
    base: { ...MOCHE_BASE },
    // The Recuay camp sits on the sierra route; it only matters once the road opens.
    enemyBase: { x: MOCHE_ENEMY_ANCHOR.x, z: MOCHE_ENEMY_ANCHOR.z },
    site: {
      id: 'moche_site',
      y: 6,
      focus: { ...MOCHE_SITE_FOCUS },
      keepout: [{ ...MOCHE_SITE_FOCUS, rx: 0.2, rz: 0.19 }],
      // The residential sector the city's families raise inside the archaeological keepout.
      houseZones: [{ ...MOCHE_HOUSE_ZONE }],
      // The workshop quarter's plots: only their own building may rise there.
      reservedPlots: [...MOCHE_WORKSHOP_PLOTS],
      // The Templo Viejo stands in use; the acts raise the fill, the Templo Nuevo (east), the Sol and the
      // renovation.
      phase: 'old_temple',
    },
    canal: {
      name: 'Canal del valle de Moche',
      ...MOCHE_CANAL,
      length: mocheLength(36),
      yaw: 0.08,
      // From the river intake past the huacas' west side into the fields.
      path: MOCHE_CANAL_PATH.map((p) => ({ x: p.x, z: p.z })),
      width: 2.4,
      // Between the community, the clay and the city, and one over each acequia. Their place, number and form are
      // the game's.
      crossings: [
        { x: 0.456, z: 0.29 },
        { x: 0.416, z: 0.53 },
        { x: 0.391, z: 0.631 },
      ],
      irrigationReach: mocheLength(14),
      initiallyOpen: false,
      irrigation: true,
      heritageId: 'moche_canal',
      lockedHint: 'Primero abre la compuerta principal del canal; después las acequias reparten el agua.',
      // The river carries water for four fully watered plots: more fields than that share it.
      capacity: 4,
      branches: [
        {
          name: 'Acequia de la comunidad',
          path: MOCHE_ACEQUIA_COMUNIDAD.map((p) => ({ x: p.x, z: p.z })),
          crossings: [{ x: 0.35, z: 0.53 }],
          width: 1.8,
          irrigationReach: mocheLength(14),
          lockedUntilObjective: ['a1_turno_comunidad', 'a3_acequia_comunidad'],
          lockedHint: 'El río no da para dos acequias todavía: esta esperará al Acto III.',
        },
        {
          name: 'Acequia de la ciudad',
          path: MOCHE_ACEQUIA_CIUDAD.map((p) => ({ x: p.x, z: p.z })),
          crossings: [{ x: 0.46, z: 0.55 }],
          width: 1.8,
          irrigationReach: mocheLength(16),
          lockedUntilObjective: ['a1_turno_ciudad', 'a3_acequia_ciudad'],
          lockedHint: 'El río no da para dos acequias todavía: esta esperará al Acto III.',
        },
      ],
    },
    // The clay bank the adobe crews dig: drawn larger than the scattered stone so it reads from afar.
    quarries: MOCHE_CLAY_QUARRIES.map((q) => ({
      ...fraction(q),
      amount: 350,
      scale: 1.8,
    })),
    terrain: {
      flats: [
        { name: 'Valle de Moche', ...MOCHE_BASE, rx: 0.18, rz: 0.14 },
        { name: 'Huacas de Moche', ...MOCHE_SITE_FOCUS, rx: 0.2, rz: 0.17 },
        { name: 'Ruta de la sierra', x: MOCHE_ENEMY_ANCHOR.x, z: MOCHE_ENEMY_ANCHOR.z, rx: 0.1, rz: 0.08 },
      ],
    },
    hazards: [
      { kind: 'flood', ...MOCHE_BAJO, rx: 0.07, rz: 0.055, silt: true },
      { kind: 'flood', x: 0.345, z: 0.555, rx: 0.095, rz: 0.08, branch: 0 },
      { kind: 'flood', x: 0.47, z: 0.545, rx: 0.08, rz: 0.065, branch: 1 },
      { kind: 'dunes', ...MOCHE_SAND.comunidad, event: 'dunes', wind: { x: 0.8, z: -0.6 } },
      { kind: 'dunes', ...MOCHE_SAND.ciudad, event: 'dunes_city', wind: { x: 0.8, z: -0.6 } },
    ],
    // The highland piece marks the route to the sierra, not a Recuay occupation of the valley.
    decor: {
      model: 'recuay_pashash',
      at: 'enemy',
      dx: mocheLength(10),
      dz: 0,
      scale: 1.05,
      label: { title: 'Pashash', detalle: 'Centro recuay de la sierra; aquí solo marca el camino' },
    },
  },
  mapOverrides: {
    // The Moche river is carved in the authored heightfield, not by the procedural generator.
    terrain: { terraceChance: 0.08, riverCount: 0 },
    climate: { aridity: 0.78, moisture: 0.28 },
    // The valley's dry forest of algarrobo with riverside willows (Pulgar Vidal 1987, Chala/Yunga): the two
    // species the coastal kit draws, instead of the profile's generic broadleaf.
    // Ground cover as in Caral: grass tufts as blade cards and the coastal shrubs (chilca, pájaro bobo) from
    // the Blender kit; both grow on the north coast's irrigated valleys and river banks.
    vegetation: {
      density: 0.24,
      variants: { broad: 0, algarrobo: 0.7, sauce: 0.3 },
      coverStyle: 'caral',
      wild: { dry: 0.5 },
      groundCoverWeights: { grass: 1.6, shrub: 0.4, pebble: 0.4, gravel: 0.3 },
      groundCover: 0.7,
      // The valley has no dense algarrobo stands today (Bardolph 2017): by the river the willow leads.
      riverbank: { reach: 30, variants: { sauce: 0.75, algarrobo: 0.25 } },
    },
    // The food shrubs are pacae, a fruit the Moche dossier documents, not the generic red-berry bush.
    berryShrub: 'pacae',
    // The adobes come from clay banks (the stone slot, `well` nodes), not from stone quarries: plenty of
    // scattered clay and only a few silver mines, which the workshops need but the huacas never do.
    deposits: { well: 'clay', mine: 'ore' },
    resources: { tree: 0.45, mine: 0.25, well: 0.9, hunt: 0.25, scatter: 0.55 },
    culturalLandscape: null,
    // A light sand tint: the desert plain stays pale and the irrigated plots keep their green.
    groundTint: '#e2cc9a',
  },
  atmosphere: {
    fogDensity: 0.0014,
    sunWarmth: 1.05,
    skyTint: '#e2d8c6',
    naturalLight: { bounce: '#a89070', ground: { trodden: '#a68868', tilled: '#806d57', pale: '#b8986c' } },
  },
  timeOfDay: 'dusk',
  // Mid-afternoon sun from the west (~40°), not the preset dusk (~11°): at 0.28 the flat pampa took a fifth of
  // the direct light and half the frame read near black. The warm sky and the side shadows stay.
  timeOfDayValue: 0.38,
  startingEra: Era.REGIONAL_STATES,
  // No stone: the adobes have to be made. A little silver is a workshop material (the smelter and the
  // market cost some), never the exchange currency: the exchange is a basket of goods.
  startingResources: { food: 500, wood: 400, silver: 140, stone: 0 },
  start: {
    enemyOpeningUnits: false,
    // The valley is home ground: the community knows its river, its huacas and its clay from the start.
    explored: MOCHE_HOME_GROUND.map(({ at, radius }) => ({ pos: objectiveAt(at), radius: mocheLength(radius) })),
    // A community that builds, not an army: the opening crew (four workers and the scout that finds the canal
    // intake) plus two more hands, so the water, the plots and the wood can go at once. The first escort comes
    // with the caravan's call for help; the workshops and the Casa del guerrero give the rest.
    units: [{ kind: UnitKind.WORKER, dx: 5, dz: 5, count: 2 }],
  },
  // The Recuay camp on the sierra route, beyond the post the player raises in Act III.
  mark: [{ tag: 'campamento_recuay', kind: BuildingKind.CENTER, owner: 1 }],
  // A camp under pressure, not a skirmish player: no peasant economy behind the waves. Its own attacks
  // stay off: the bands on the sierra road are the only combat, and they fight for the route, never for the huacas.
  enemy: { active: true, difficulty: 'normal', aggression: 0.6, economy: false, attacks: false, keepsPost: true },
  // The dossier lists Moche warriors and honderos: the bow is not part of this roster.
  allowedUnits: [
    UnitKind.WORKER,
    UnitKind.CARAVAN,
    UnitKind.SOLDIER,
    UnitKind.MOCHE_WARRIOR,
    UnitKind.MUSKETEER,
    UnitKind.SCOUT,
  ],
  // Only what the acts use. No walls, gates, towers or fortress: the Recuay bands never come to the valley
  // floor, the player goes up to the route. No Casa de los ancestros: no objective gives it a role.
  allowedBuildings: [
    BuildingKind.CENTER,
    BuildingKind.HOUSE,
    BuildingKind.FARM,
    BuildingKind.MILL,
    BuildingKind.SAWMILL,
    BuildingKind.SMELTER,
    BuildingKind.BARRACKS,
    BuildingKind.ARSENAL,
    BuildingKind.MARKET,
  ],
  // The valley develops act by act: houses, chacras and the Depósito from the start; the potters and the warrior
  // house once the city wakes (Act II); the loom, the forge and the exchange plazas with the city of Act III.
  buildingUnlocks: {
    [BuildingKind.SMELTER]: 'a2_acopio',
    [BuildingKind.SAWMILL]: 'a3_bienes',
    [BuildingKind.ARSENAL]: 'a3_bienes',
    [BuildingKind.BARRACKS]: 'a2_rescate',
    [BuildingKind.MARKET]: 'a3_ruta',
  },
  // The canal gate is the irrigation mechanic; the generic «Canal de Regadío» tech would duplicate it.
  // No generic loom bonus: it is learnt in the Casa de los ancestros, which this mission does not build.
  // Only the workshop's own metallurgy: the generic «Metalurgia de la Plata» (+10 % armour) would be researched in
  // the pottery workshop, the SMELTER slot here, and Moche warriors wore no metal armour.
  allowedTechs: ['moche_metallurgy'],
  // The Depósito is the works' store: it takes food, wood, adobes (the stone slot) and the valley's little ore,
  // which has no other door: a miner with nowhere to unload stands by the mine for good. The exchange plaza takes
  // the basket's goods.
  buildingDropTypes: {
    [BuildingKind.MILL]: ['food', 'wood', 'stone', 'silver'],
    [BuildingKind.CENTER]: ['food', 'wood'],
    [BuildingKind.MARKET]: ['food', 'wood', 'stone'],
    // The ceramic workshop takes the clay and firewood it works; the textile one takes fibre. Cotton fibre is the engine's plant-fibre slot (`wood`), as in Caral: the game has
    // no separate fibre resource and the Moche dossier documents cotton at the loom
    // (docs/historia/campanas/moche_recuay.md).
    [BuildingKind.SMELTER]: ['stone', 'wood'],
    [BuildingKind.SAWMILL]: ['wood'],
  },
  buildingNames: {
    [BuildingKind.ARSENAL]: 'Taller metalúrgico',
    [BuildingKind.SMELTER]: 'Taller de cerámica',
    [BuildingKind.SAWMILL]: 'Taller textil',
    [BuildingKind.MARKET]: 'Plaza de intercambio',
    [BuildingKind.MILL]: 'Depósito',
    [BuildingKind.BARRACKS]: 'Casa del guerrero',
  },
  // The exchange plaza is an open Moche court with ramadas, not the shared Andean market box.
  buildingModels: {
    [BuildingKind.MARKET]: { type: 'market_moche', scale: 1 },
    [BuildingKind.HOUSE]: MOCHE_QUINCHA,
  },
  // The huacas are adobe: the stone slot is the clay bank, so the HUD and the node tooltip say so.
  // The silver slot is ore for the metal workshop (copper, silver and gold were all worked), never a coin.
  resourceNames: { stone: 'Arcilla', silver: 'Mineral' },
  resourceIcons: { stone: '🧱', silver: '⛏️' },
  // The workshops' finished goods live in the city's store (`MOCHE_CITY`), not in the resource bar.
  goodNames: { ceramica: 'Vasijas', textil: 'Textiles', metal: 'Piezas de metal' },
  city: MOCHE_CITY,
  objectives: [
    // --- Act I: the valley and its water ---
    {
      id: 'obj_canal',
      kind: 'canal_open',
      title: 'Acto I · Abre la compuerta del canal de Moche',
    },
    // The river is low and only one acequia can run: whoever drinks first pays the player back, the other
    // sector waits until Act III (`t_turno_*` closes the road not taken).
    {
      id: 'a1_turno_comunidad',
      kind: 'canal_open',
      branch: 0,
      // The branch's intake, where its gate opens off the main canal.
      pos: objectiveAt(MOCHE_ACEQUIA_COMUNIDAD[0]),
      radius: mocheLength(10),
      group: 'a1_turno',
      hidden: true,
      requires: 'obj_canal',
      title: 'Acto I · Da el primer turno de agua a la comunidad: dos familias se suman al trabajo',
    },
    {
      id: 'a1_turno_ciudad',
      kind: 'canal_open',
      branch: 1,
      pos: objectiveAt(MOCHE_ACEQUIA_CIUDAD[0]),
      radius: mocheLength(10),
      group: 'a1_turno',
      hidden: true,
      requires: 'obj_canal',
      title: 'Acto I · Da el primer turno de agua a los adoberos: tendrás 100 de arcilla ya extraída',
    },
    {
      id: 'a1_campos_comunidad',
      kind: 'build',
      buildingKind: BuildingKind.FARM,
      count: 3,
      // On the branch that carries the water: the ring is the acequia's reach.
      pos: objectiveAt(MOCHE_BRANCH_COMUNIDAD),
      radius: mocheLength(14),
      group: 'a1_campos',
      hidden: true,
      title: 'Acto I · Siembra tres chacras regadas: van junto a la acequia de la comunidad',
    },
    {
      id: 'a1_campos_ciudad',
      kind: 'build',
      buildingKind: BuildingKind.FARM,
      count: 3,
      pos: objectiveAt(MOCHE_BRANCH_CIUDAD),
      radius: mocheLength(16),
      group: 'a1_campos',
      hidden: true,
      title: 'Acto I · Siembra tres chacras regadas: van junto a la acequia de los adoberos',
    },
    {
      id: 'a1_deposito',
      kind: 'build',
      buildingKind: BuildingKind.MILL,
      count: 1,
      hidden: true,
      requires: 'a1_campos_comunidad',
      title: 'Acto I · Construye un Depósito: guardará la cosecha y los adobes',
    },
    // --- Act II: the city wakes, the adobe makers and the rain ---
    {
      // The mission's first fight, beside the works and not after them; listed first so the panel and the
      // ground ring point at it. As on the road later, the player goes up to it.
      id: 'a2_rescate',
      kind: 'reach',
      pos: objectiveAt(MOCHE_RESCATE),
      radius: mocheLength(16),
      unitKind: UnitKind.SOLDIER,
      clearEnemies: true,
      hidden: true,
      requires: 'a1_deposito',
      title: 'Acto II · Libera la caravana detenida: sube con la escolta por la ruta de la sierra',
    },
    {
      id: 'a2_acopio',
      kind: 'gather',
      stockpile: MOCHE_WORKS_STOCK,
      // Centred on a bank, not between them: the mark in the middle of a wide ring has to show clay.
      pos: { dx: MOCHE_CLAY_MARK.x, dz: MOCHE_CLAY_MARK.z },
      radius: MOCHE_CLAY_RADIUS,
      hidden: true,
      requires: 'a1_deposito',
      title: 'Acto II · Reúne materiales para la obra de la Luna: arcilla para los adobes, madera y comida',
    },
    {
      // The storm's clock. Its end clears the sky and settles what was saved and what was lost.
      id: 'a2_lluvia',
      kind: 'wait',
      time: MOCHE_RAIN_TIME,
      hidden: true,
      requires: 'a2_acopio',
      title: 'Acto II · Las lluvias de El Niño',
    },
    {
      id: 'a2_tendal',
      kind: 'hold',
      pos: objectiveAt(MOCHE_TENDAL),
      radius: mocheLength(14),
      time: 10,
      unitKind: UnitKind.WORKER,
      minUnits: 4,
      deadline: MOCHE_YARD_DEADLINE,
      // Missing it costs adobes, not the mission.
      optional: true,
      hidden: true,
      requires: 'a2_acopio',
      title: 'Acto II · Cubre los adobes con esteras: la lluvia llega al tendal',
      reward: 'No pierdes 100 de arcilla y 20 de madera',
    },
    {
      id: 'a2_compuerta',
      kind: 'canal_closed',
      pos: { ref: 'canal', dx: 0, dz: 0 },
      radius: mocheLength(10),
      deadline: MOCHE_GATE_DEADLINE,
      optional: true,
      hidden: true,
      requires: 'a2_acopio',
      title: 'Acto II · Cierra la compuerta del canal: viene la crecida',
      reward: 'No pierdes dos chacras',
    },
    // What the flood leaves: a quick crop for whoever spares the hands, while the temple waits for the same ones.
    {
      id: 'a2_barro',
      kind: 'hold',
      pos: objectiveAt(MOCHE_BAJO),
      radius: mocheLength(14),
      time: 25,
      unitKind: UnitKind.WORKER,
      minUnits: 4,
      handsFree: true,
      deadline: MOCHE_SILT_DEADLINE,
      optional: true,
      hidden: true,
      requires: 'a2_lluvia',
      title: 'Acto II · Siembra la tierra inundada: el barro se seca pronto',
      reward: `${MOCHE_SILT_FOOD} de comida al cosechar`,
    },
    {
      id: 'a2_barro_crece',
      kind: 'wait',
      time: MOCHE_SILT_GROWS,
      optional: true,
      hidden: true,
      requires: 'a2_barro',
      title: 'Acto II · Crece la siembra del barro',
      reward: `${MOCHE_SILT_FOOD} de comida`,
    },
    {
      // One long turn: the Templo Viejo is filled as it starts (`t_relleno`) and the new one rises with it.
      id: 'a2_luna_nuevo',
      kind: 'hold',
      pos: { dx: MOCHE_LUNA_WORKS.x, dz: MOCHE_LUNA_WORKS.z },
      radius: mocheLength(16),
      ...mocheWorkTurn(MOCHE_TEMPLE_MATERIALS, 4, MOCHE_TEMPLE_TIME),
      unitKind: UnitKind.WORKER,
      requires: 'a2_lluvia',
      hidden: true,
      awaitsCall: true,
      startsAt: { heritageId: 'moche_huaca_luna', label: '🏗️ Iniciar construcción' },
      raisesPhase: 'new_temple',
      title: 'Acto II · Levanta el Templo Nuevo de la Luna: cierra el Viejo con adobes; el Nuevo se alza al este',
    },
    // --- Act III: the city of the huacas and its road ---
    {
      id: 'a3_ruta',
      kind: 'network',
      buildingKind: BuildingKind.MARKET,
      // The plaza by the city first, then the barter post up the road.
      nodes: [objectiveAt(MOCHE_FERIA), objectiveAt(MOCHE_PUESTO)],
      count: 2,
      radius: MOCHE_MARKET_RADIUS,
      hidden: true,
      requires: 'a2_luna_nuevo',
      title: 'Acto III · Une la ciudad con la sierra: una Plaza de intercambio en el valle y otra en la ruta',
    },
    {
      id: 'a3_familias',
      kind: 'city',
      city: { families: MOCHE_CITY_FAMILIES, wellbeing: MOCHE_CITY_WELLBEING },
      hidden: true,
      requires: 'a2_luna_nuevo',
      title: `Acto III · Haz crecer la ciudad: ${MOCHE_CITY_FAMILIES} familias que vivan bien`,
    },
    {
      id: 'a3_bienes',
      kind: 'city',
      city: { goods: MOCHE_CITY_GOODS },
      hidden: true,
      requires: 'a2_luna_nuevo',
      title: 'Acto III · Abre los tres talleres y llena sus depósitos',
    },
    // The raids on the road end one way or the other, as the player chooses.
    {
      id: 'a3_paso_pactar',
      kind: 'deliver',
      goods: MOCHE_PASS_PRICE,
      count: 1,
      heritageId: 'moche_nucleo_urbano',
      pos: { dx: MOCHE_URBAN_CORE.x, dz: MOCHE_URBAN_CORE.z },
      group: 'a3_paso',
      hidden: true,
      requires: 'a3_ruta',
      title: 'Acto III · Pacta el paso: entrega vasijas y textiles en el núcleo urbano y tendrás aliados',
    },
    {
      // The guide is heard, and the choice read, before the first party comes down.
      id: 'a3_vistos',
      kind: 'wait',
      time: MOCHE_FIRST_RAID,
      optional: true,
      hidden: true,
      requires: 'a3_ruta',
      title: 'Acto III · Las partidas han visto la caravana',
    },
    {
      id: 'a3_paso_pelear',
      kind: 'reach',
      pos: objectiveAt(MOCHE_QUEBRADA),
      radius: mocheLength(18),
      unitKind: UnitKind.SOLDIER,
      clearEnemies: true,
      // Men drawn out of the camp still hold it; the post up the road stays outside.
      clearRadius: mocheLength(26),
      group: 'a3_paso',
      hidden: true,
      requires: 'a3_ruta',
      title: 'Acto III · Asalta el campamento de la quebrada: sostiene a las partidas, y guarda mineral',
    },
    {
      id: 'a3_sol_cuerpo',
      kind: 'hold',
      pos: { dx: MOCHE_SOL_WORKS.x, dz: MOCHE_SOL_WORKS.z },
      radius: mocheLength(18),
      ...mocheWorkTurn(MOCHE_SOL_BODY_MATERIALS),
      unitKind: UnitKind.WORKER,
      hidden: true,
      requires: 'a2_luna_nuevo',
      awaitsCall: true,
      startsAt: { heritageId: 'moche_huaca_sol', label: '🏗️ Iniciar construcción' },
      raisesPhase: 'sol_first',
      title: 'Acto III · Levanta el primer cuerpo de la Huaca del Sol',
    },
    {
      id: 'a3_sol_cumbre',
      kind: 'hold',
      pos: { dx: MOCHE_SOL_WORKS.x, dz: MOCHE_SOL_WORKS.z },
      radius: mocheLength(18),
      ...mocheWorkTurn(MOCHE_SOL_SUMMIT_MATERIALS, 5),
      unitKind: UnitKind.WORKER,
      hidden: true,
      requires: 'a3_sol_cuerpo',
      // A city that lives, works and trades gates the summit, not a list of buildings.
      requiresAll: ['a3_familias', 'a3_bienes', 'a3_paso_pactar'],
      awaitsCall: true,
      startsAt: { heritageId: 'moche_huaca_sol', label: '🏗️ Ampliar la cima' },
      raisesPhase: 'sol_second',
      title: 'Acto III · Corona la Huaca del Sol con la ciudad en pie',
    },
    // The sector that waited in Act I gets its turn: only one of the pair ever opens.
    {
      id: 'a3_acequia_ciudad',
      kind: 'canal_open',
      branch: 1,
      pos: objectiveAt(MOCHE_ACEQUIA_CIUDAD[0]),
      radius: mocheLength(10),
      optional: true,
      hidden: true,
      requires: 'a2_luna_nuevo',
      title: 'Acto III · Abre la acequia de la ciudad: le llegó su turno de agua',
      reward: 'Más tierra con riego',
    },
    {
      id: 'a3_acequia_comunidad',
      kind: 'canal_open',
      branch: 0,
      pos: objectiveAt(MOCHE_ACEQUIA_COMUNIDAD[0]),
      radius: mocheLength(10),
      optional: true,
      hidden: true,
      requires: 'a2_luna_nuevo',
      title: 'Acto III · Abre la acequia de la comunidad: le llegó su turno de agua',
      reward: 'Más tierra con riego',
    },
    // The sand over the fields that drank first: clear it, or give them up and sow by the other acequia.
    ...(['comunidad', 'ciudad'] as const).flatMap((sector) => [
      {
        id: `a3_arena_${sector}`,
        kind: 'hold' as const,
        pos: objectiveAt(MOCHE_SAND[sector]),
        radius: mocheLength(16),
        time: 40,
        unitKind: UnitKind.WORKER,
        minUnits: 5,
        handsFree: true,
        deadline: MOCHE_DUNE_TIME,
        optional: true,
        hidden: true,
        title: 'Acto III · Limpia la arena: cubre la acequia y sus chacras',
        reward: 'Conservas las chacras',
      },
      {
        id: `a3_mudar_${sector}`,
        kind: 'build' as const,
        buildingKind: BuildingKind.FARM,
        count: 2,
        newOnly: true,
        pos: objectiveAt(sector === 'comunidad' ? MOCHE_BRANCH_CIUDAD : MOCHE_BRANCH_COMUNIDAD),
        radius: mocheLength(16),
        optional: true,
        hidden: true,
        title: 'Acto III · O deja esas chacras: siembra dos en la otra acequia',
        reward: 'Nadie deja su trabajo para limpiar; la arena se queda con las viejas',
      },
    ]),
    {
      id: 'a3_metalurgia',
      kind: 'research',
      tech: 'moche_metallurgy',
      optional: true,
      hidden: true,
      requires: 'a2_luna_nuevo',
      title: 'Acto III · Aprende la metalurgia moche: investígala en el Taller metalúrgico',
      reward: '+10% de ataque a tus unidades',
    },
    // --- Act IV: the battle for the road and the feast ---
    {
      id: 'a4_vispera',
      kind: 'wait',
      time: MOCHE_EVE_TIME,
      hidden: true,
      requires: 'a3_sol_cumbre',
      countdown: true,
      title: 'Acto IV · Prepara la defensa del puesto: una hueste baja de la sierra',
    },
    {
      // Optional only so that a save written before the battle came in two blows can still be won.
      id: 'a4_grueso',
      kind: 'wait',
      time: MOCHE_VANGUARD_LEAD,
      optional: true,
      hidden: true,
      requires: 'a4_vispera',
      countdown: 'always',
      title: 'Acto IV · Rompe la avanzada recuay: el grueso de la hueste baja detrás',
    },
    {
      id: 'a4_batalla',
      kind: 'destroy',
      entityTag: MOCHE_HOST_TAG,
      // A host that breaks and runs is beaten: nobody has to be hunted down.
      routCounts: true,
      hidden: true,
      requires: 'a4_grueso',
      title: 'Acto IV · Vence a la hueste recuay: baja por la ruta de la sierra',
    },
    {
      id: 'a4_renovacion',
      kind: 'hold',
      pos: { dx: MOCHE_CITY_ANCHOR.x, dz: MOCHE_CITY_ANCHOR.z },
      radius: mocheLength(18),
      ...mocheWorkTurn(MOCHE_RENOVATION_MATERIALS, 5),
      unitKind: UnitKind.WORKER,
      // Hidden from the opening briefing only: `awaitsCall` still lists it once the road is won.
      hidden: true,
      requires: 'a4_batalla',
      awaitsCall: true,
      // The call sits on the Luna's own card: the thin frieze facade proxy is hard to find and click.
      startsAt: { heritageId: 'moche_huaca_luna', label: '🎨 Renovar los frisos' },
      raisesPhase: 'renovation',
      title: 'Acto IV · Celebra en la Luna: renueva los frisos con la comunidad en la plaza',
    },
    {
      id: 'a4_transformacion',
      kind: 'wait',
      time: 12,
      hidden: true,
      requires: 'a4_renovacion',
      title: 'Acto IV · La transformación del valle',
    },
    // --- Optional episode ---
    {
      id: 'bonus_luna',
      kind: 'inspect',
      heritageIds: ['moche_huaca_luna'],
      optional: true,
      title: 'Acto I · Visita la Huaca de la Luna: es el templo principal del valle',
      reward: 'Solo historia: cómo era el templo por dentro',
    },
  ],
  triggers: [
    // The voices are named by their trade: no Moche or Recuay person is known by name, and none is invented.
    {
      id: 't_dial_0',
      condition: { type: 'time', seconds: 8 },
      unlessAny: ['obj_canal'],
      effects: [
        {
          type: 'dialogue',
          text: 'El río baja de la sierra y este año viene corto. Lleva a alguien a la toma y abre la compuerta: sin agua no hay chacras.',
        },
      ],
    },
    {
      id: 't_canal',
      condition: { type: 'objective', objectiveId: 'obj_canal', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Repartidor del agua',
          text: 'El agua entra, pero no alcanza para dos acequias. La comunidad la pide para sus familias; los adoberos, para su barro. Decide quién riega primero: el otro sector esperará.',
        },
        { type: 'objective', objectiveId: 'a1_turno_comunidad', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a1_turno_ciudad', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_turno_comunidad',
      condition: { type: 'objective', objectiveId: 'a1_turno_comunidad', state: 'completed' },
      effects: [
        { type: 'objective', objectiveId: 'a1_turno_ciudad', state: 'fail' },
        {
          type: 'reinforce',
          owner: 0,
          units: [{ kind: UnitKind.WORKER, count: 2 }],
          pos: objectiveAt(MOCHE_BRANCH_COMUNIDAD),
          radius: 4,
        },
        {
          type: 'dialogue',
          speaker: 'Repartidor del agua',
          text: 'El agua llega a la comunidad y dos familias se suman a tu trabajo. Los adoberos tendrán que esperar. Siembra tres chacras junto a la acequia.',
        },
        { type: 'objective', objectiveId: 'a1_campos_comunidad', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_turno_ciudad',
      condition: { type: 'objective', objectiveId: 'a1_turno_ciudad', state: 'completed' },
      effects: [
        { type: 'objective', objectiveId: 'a1_turno_comunidad', state: 'fail' },
        { type: 'resources', player: 0, amount: { stone: 100 } },
        {
          type: 'dialogue',
          speaker: 'Repartidor del agua',
          text: 'El agua llega a los adoberos, que ya te guardan arcilla extraída. La comunidad tendrá que esperar. Siembra tres chacras junto a la acequia.',
        },
        { type: 'objective', objectiveId: 'a1_campos_ciudad', state: 'activate', announce: true },
      ],
    },
    ...(['a1_campos_comunidad', 'a1_campos_ciudad'] as const).map((id) => ({
      id: `t_${id.slice(3)}`,
      condition: { type: 'objective' as const, objectiveId: id, state: 'completed' as const },
      effects: [
        // Water for the mud: the adobe makers set up their yard beside the Luna.
        { type: 'site_phase' as const, phase: 'adobe_yard' },
        {
          type: 'dialogue' as const,
          text: 'Con las chacras regadas hay excedente. Construye un Depósito para guardarlo.',
        },
        { type: 'objective' as const, objectiveId: 'a1_deposito', state: 'activate' as const, announce: true },
      ],
    })),
    {
      id: 't_deposito',
      condition: { type: 'objective', objectiveId: 'a1_deposito', state: 'completed' },
      effects: [
        {
          type: 'act',
          kicker: 'Acto II · Los constructores de adobe',
          closing: {
            act: 'Acto I',
            text: 'Los canales llevaron el río al desierto, y de esos campos comió una ciudad.',
            basis: 'Canales del valle (Billman); quién alimentaba la ciudad se infiere (Chapdelaine)',
          },
          title: 'Del barro al templo',
          image: 'media/moche/intro-huacas.webp',
          text: 'La ciudad despierta: desde ahora sus familias comen, beben y esperan de ti. Si viven bien, llegan más manos. Las huacas se levantan con adobes secados al sol, muchos con marcas que suelen leerse como la señal de cada grupo de trabajo.',
        },
        { type: 'explore', pos: { dx: MOCHE_CLAY_AT.x, dz: MOCHE_CLAY_AT.z }, radius: 40 },
        {
          type: 'reinforce',
          owner: 0,
          units: [
            { kind: UnitKind.MOCHE_WARRIOR, count: 4 },
            { kind: UnitKind.MUSKETEER, count: 2 },
          ],
          pos: objectiveAt(MOCHE_BASE),
          radius: 5,
        },
        // The band takes its post on the road well before the escort can climb from the community, and waits
        // there: it never comes down to the valley.
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.RECUAY_WARRIOR, count: 3 },
            { kind: UnitKind.MUSKETEER, count: 1 },
          ],
          formation: 'host',
          spawn: objectiveAt(MOCHE_ENEMY_ANCHOR),
          pos: objectiveAt(MOCHE_RESCATE),
          objective: 'position',
          radius: mocheLength(6),
        },
        { type: 'explore', pos: objectiveAt(MOCHE_RESCATE), radius: 18 },
        { type: 'objective', objectiveId: 'a2_rescate', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a2_acopio', state: 'activate', announce: true },
        {
          type: 'dialogue',
          speaker: 'Guía de caravanas',
          duration: 10,
          text: 'Mi caravana volvía de la sierra con mineral y una partida recuay la tiene detenida en la ruta. Cuatro guerreros y dos honderos se presentan en tu plaza: sube con ellos y ábrenos paso.',
        },
      ],
    },
    {
      id: 't_rescate',
      condition: { type: 'objective', objectiveId: 'a2_rescate', state: 'completed' },
      effects: [
        { type: 'resources', player: 0, amount: { silver: 100, food: 100, wood: 120 } },
        {
          type: 'reinforce',
          owner: 0,
          units: [{ kind: UnitKind.WORKER, count: 2 }],
          pos: objectiveAt(MOCHE_FERIA),
          radius: 5,
        },
        {
          type: 'dialogue',
          speaker: 'Guía de caravanas',
          duration: 10,
          text: 'Pasamos gracias a ustedes: aquí quedan el mineral y la madera, y dos cargadores se suman a la obra. (La escena es del juego: los choques entre moches y recuay están atestiguados más al sur, en Santa y Nepeña.)',
        },
      ],
    },
    {
      id: 't_lluvia',
      condition: { type: 'objective', objectiveId: 'a2_acopio', state: 'completed' },
      effects: [
        { type: 'environment', event: 'el_nino' },
        {
          type: 'dialogue',
          speaker: 'Maestra de los adobes',
          duration: 9,
          text: 'El mar viene caliente y el cielo se cierra sobre el desierto. ¡Lluvia! Cuatro obreros al tendal con esteras y uno a la compuerta: si no llegamos, el agua se lleva los adobes y las chacras.',
        },
        { type: 'explore', pos: objectiveAt(MOCHE_TENDAL), radius: 24 },
        { type: 'objective', objectiveId: 'a2_lluvia', state: 'activate' },
        { type: 'objective', objectiveId: 'a2_tendal', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a2_compuerta', state: 'activate', announce: true },
      ],
    },
    {
      // Both saved: nothing is left to decide, so the sky clears without waiting out the clock.
      id: 't_lluvia_vencida',
      condition: { type: 'objective', objectiveId: 'a2_tendal', state: 'completed' },
      requiresAll: ['a2_compuerta'],
      effects: [{ type: 'objective', objectiveId: 'a2_lluvia', state: 'complete' }],
    },
    {
      id: 't_tendal_salvado',
      condition: { type: 'objective', objectiveId: 'a2_tendal', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Maestra de los adobes',
          text: 'Las esteras aguantan. Los adobes están a salvo.',
        },
      ],
    },
    {
      id: 't_tendal_perdido',
      condition: { type: 'objective', objectiveId: 'a2_tendal', state: 'failed' },
      effects: [
        { type: 'resources', player: 0, amount: MOCHE_RAIN_LOSS },
        {
          type: 'dialogue',
          speaker: 'Maestra de los adobes',
          text: 'La lluvia deshizo los adobes sin cubrir: hemos perdido cien de arcilla y veinte de madera. Habrá que volver a moldear.',
        },
      ],
    },
    {
      id: 't_compuerta_cerrada',
      condition: { type: 'objective', objectiveId: 'a2_compuerta', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Repartidor del agua',
          text: 'La compuerta está cerrada y la crecida pasa de largo por el río. Cuando escampe, vuelve a abrirla: la ciudad no aguanta mucho sin agua.',
        },
      ],
    },
    {
      id: 't_compuerta_perdida',
      condition: { type: 'objective', objectiveId: 'a2_compuerta', state: 'failed' },
      effects: [
        {
          type: 'flood',
          pos: objectiveAt(MOCHE_CANAL),
          radius: mocheLength(80),
          buildingKind: BuildingKind.FARM,
          count: 2,
        },
        {
          type: 'dialogue',
          speaker: 'Repartidor del agua',
          text: 'La crecida entró por el canal abierto y se llevó dos chacras. Hay que volver a sembrarlas.',
        },
      ],
    },
    {
      id: 't_escampa',
      condition: { type: 'objective', objectiveId: 'a2_lluvia', state: 'completed' },
      effects: [
        { type: 'environment', event: 'clearing' },
        { type: 'environment', event: 'silt' },
        { type: 'environment', event: 'silt_dry' },
        { type: 'objective', objectiveId: 'a2_barro', state: 'activate', announce: true },
        {
          type: 'dialogue',
          speaker: 'Repartidor del agua',
          duration: 9,
          text: 'El agua se retira y deja barro en el bajo, junto al canal. Cuatro obreros pueden sembrarlo antes de que se seque: dará comida pronto, pero son manos que la Luna también espera. Tú decides.',
        },
        {
          type: 'dialogue',
          speaker: 'Sacerdotisa de la Luna',
          duration: 8,
          text: 'Escampa: abre otra vez la compuerta. El Templo Viejo ha cumplido su tiempo: ciérralo con adobes y levanta uno nuevo al este. Selecciona la Huaca de la Luna y pulsa «Iniciar construcción».',
        },
      ],
    },
    {
      id: 't_barro',
      condition: { type: 'objective', objectiveId: 'a2_barro', state: 'completed' },
      effects: [
        { type: 'environment', event: 'flood_crop' },
        { type: 'objective', objectiveId: 'a2_barro_crece', state: 'activate' },
        {
          type: 'dialogue',
          speaker: 'Repartidor del agua',
          duration: 9,
          text: 'La siembra queda en el barro y no pide riego. (Cultivar con el agua de El Niño está documentado en el valle vecino de Chicama, en la Pampa de Mocán; traerlo aquí es del juego.)',
        },
      ],
    },
    {
      id: 't_barro_seco',
      condition: { type: 'objective', objectiveId: 'a2_barro', state: 'failed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Repartidor del agua',
          text: 'El barro del bajo se ha secado y agrietado. Ya no se puede sembrar.',
        },
      ],
    },
    {
      id: 't_barro_cosecha',
      condition: { type: 'objective', objectiveId: 'a2_barro_crece', state: 'completed' },
      effects: [
        { type: 'environment', event: 'flood_harvest' },
        { type: 'resources', player: 0, amount: { food: MOCHE_SILT_FOOD } },
        {
          type: 'dialogue',
          speaker: 'Repartidor del agua',
          text: `El bajo ha dado su cosecha: ${MOCHE_SILT_FOOD} de comida para la ciudad.`,
        },
      ],
    },
    {
      id: 't_relleno',
      condition: { type: 'objective', objectiveId: 'a2_luna_nuevo', state: 'activate' },
      effects: [
        { type: 'site_phase', phase: 'new_temple_fill' },
        {
          type: 'dialogue',
          duration: 8,
          text: 'Tras un episodio de El Niño hacia el 600 d.C., el Templo Viejo se clausuró y el Templo Nuevo se levantó al este. El juego resume en una sola tormenta lo que fueron años de clima adverso.',
        },
      ],
    },
    {
      id: 't_templo',
      condition: { type: 'objective', objectiveId: 'a2_luna_nuevo', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'new_temple' },
        {
          type: 'act',
          kicker: 'Acto III · La ciudad de las huacas',
          closing: {
            act: 'Acto II',
            text: 'En la Luna, un templo no se derribaba: se rellenaba de adobes y el siguiente se alzaba encima.',
            basis: 'Cinco edificios sucesivos (Uceda 2010); el Templo Nuevo, en cambio, se levantó al este',
          },
          title: 'La ciudad entre las huacas',
          image: 'media/moche/cine-plaza.webp',
          text: 'Entre las huacas crecen los conjuntos, los talleres y las calles. Los talleres trabajan solos mientras tengan materiales. En el valle hay poco mineral; el resto está en la sierra: abre pronto la ruta.',
        },
        // The camp the raids come from, in the dry quebrada: it holds its ground until the player goes for it.
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.RECUAY_WARRIOR, count: 5 },
            { kind: UnitKind.MUSKETEER, count: 2 },
          ],
          formation: 'host',
          tactic: { kind: 'hold_works' },
          spawn: objectiveAt(MOCHE_QUEBRADA_HEAD),
          pos: objectiveAt(MOCHE_QUEBRADA),
          objective: 'position',
          radius: mocheLength(6),
        },
        { type: 'objective', objectiveId: 'a3_ruta', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a3_familias', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a3_bienes', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a3_metalurgia', state: 'activate' },
      ],
    },
    {
      id: 't_acequia_ciudad',
      condition: { type: 'objective', objectiveId: 'a1_turno_comunidad', state: 'completed' },
      requiresAll: ['a2_luna_nuevo'],
      effects: [{ type: 'objective', objectiveId: 'a3_acequia_ciudad', state: 'activate' }],
    },
    {
      id: 't_acequia_comunidad',
      condition: { type: 'objective', objectiveId: 'a1_turno_ciudad', state: 'completed' },
      requiresAll: ['a2_luna_nuevo'],
      effects: [{ type: 'objective', objectiveId: 'a3_acequia_comunidad', state: 'activate' }],
    },
    {
      id: 't_sol_cuerpo',
      condition: { type: 'objective', objectiveId: 'a3_sol_cuerpo', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'sol_first' },
        {
          type: 'dialogue',
          speaker: 'Maestra de los adobes',
          text: 'La Huaca del Sol tiene ya su primer cuerpo. Con la ciudad llena, los talleres en marcha y la ruta tranquila podremos coronarla.',
        },
      ],
    },
    // The dunes take the fields that drank first, whichever they were.
    ...(['comunidad', 'ciudad'] as const).flatMap((sector) => {
      const clean = `a3_arena_${sector}`;
      const move = `a3_mudar_${sector}`;
      return [
        {
          id: `t_arena_${sector}`,
          condition: { type: 'objective' as const, objectiveId: `a1_turno_${sector}`, state: 'completed' as const },
          requiresAll: ['a3_sol_cuerpo'],
          effects: [
            { type: 'environment' as const, event: sector === 'comunidad' ? 'dunes' : 'dunes_city' },
            { type: 'objective' as const, objectiveId: clean, state: 'activate' as const, announce: true },
            { type: 'objective' as const, objectiveId: move, state: 'activate' as const, announce: true },
            {
              type: 'dialogue' as const,
              speaker: 'Repartidor del agua',
              duration: 10,
              text: 'El viento trae la arena de la costa y ya entra en la acequia. Cinco obreros pueden sacarla, o dejamos esas chacras y sembramos junto a la otra acequia, con su compuerta abierta. Si no decides, la arena decidirá.',
            },
          ],
        },
        {
          id: `t_arena_limpia_${sector}`,
          condition: { type: 'objective' as const, objectiveId: clean, state: 'completed' as const },
          effects: [
            { type: 'environment' as const, event: 'dunes_cleared' },
            { type: 'objective' as const, objectiveId: move, state: 'fail' as const },
            {
              type: 'dialogue' as const,
              speaker: 'Repartidor del agua',
              duration: 9,
              text: 'La acequia corre otra vez y las chacras se salvan. (Las dunas cubrieron campos al sur del río Moche hacia el siglo VI; esta faena es una escena del juego.)',
            },
          ],
        },
        {
          id: `t_mudanza_${sector}`,
          condition: { type: 'objective' as const, objectiveId: move, state: 'completed' as const },
          unlessAny: [clean],
          effects: [{ type: 'objective' as const, objectiveId: clean, state: 'fail' as const }],
        },
        {
          id: `t_arena_gana_${sector}`,
          condition: { type: 'objective' as const, objectiveId: clean, state: 'failed' as const },
          effects: [
            {
              type: 'flood' as const,
              pos: objectiveAt(MOCHE_SAND[sector]),
              radius: MOCHE_SAND[sector].rx * MOCHE_MAP_SIZE,
              buildingKind: BuildingKind.FARM,
              count: 3,
            },
            {
              type: 'dialogue' as const,
              speaker: 'Repartidor del agua',
              duration: 9,
              text: 'La arena se queda con la acequia y sus chacras. Siembra lejos de ella, donde el agua todavía corre. (Las dunas cubrieron campos al sur del río Moche hacia el siglo VI.)',
            },
          ],
        },
      ];
    }),
    {
      id: 't_ruta',
      condition: { type: 'objective', objectiveId: 'a3_ruta', state: 'completed' },
      effects: [
        {
          type: 'reinforce',
          owner: 0,
          units: [{ kind: UnitKind.CARAVAN, count: 1 }],
          pos: objectiveAt(MOCHE_FERIA),
          radius: 3,
        },
        {
          type: 'dialogue',
          speaker: 'Guía de caravanas',
          duration: 10,
          text: 'Mi caravana ya va y viene sola entre las dos plazas: cada dos vasijas vuelven como mineral y madera. Pero las partidas de la quebrada nos han visto. Podemos comprarles el paso con vasijas y textiles, o subir a echarlas.',
        },
        // The guide knows the way up: raids and the last battle are seen coming down it.
        { type: 'explore', pos: objectiveAt(MOCHE_ENEMY_ANCHOR), radius: 46 },
        { type: 'explore', pos: objectiveAt(MOCHE_SIERRA), radius: 34 },
        { type: 'explore', pos: objectiveAt(MOCHE_QUEBRADA), radius: 34 },
        { type: 'objective', objectiveId: 'a3_paso_pactar', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a3_paso_pelear', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a3_vistos', state: 'activate' },
      ],
    },
    {
      // The road is raided until the player settles it: they fight for the post, never for the huacas.
      id: 't_incursion',
      condition: { type: 'objective', objectiveId: 'a3_vistos', state: 'completed' },
      unlessAny: ['a3_paso_pactar', 'a3_paso_pelear'],
      unlessAlive: MOCHE_RAID_TAG,
      repeat: true,
      cooldown: MOCHE_RAID_EVERY,
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.RECUAY_WARRIOR, count: 3, tag: MOCHE_RAID_TAG },
            { kind: UnitKind.MUSKETEER, count: 1, tag: MOCHE_RAID_TAG },
          ],
          formation: 'host',
          spawn: objectiveAt(MOCHE_SIERRA),
          pos: objectiveAt(MOCHE_PUESTO),
          objective: 'position',
          radius: mocheLength(6),
        },
        {
          type: 'dialogue',
          speaker: 'Guía de caravanas',
          text: '¡Una partida recuay baja hacia el puesto! Lleva allí a tus guerreros.',
          urgent: true,
        },
      ],
    },
    {
      id: 't_paso_pactar',
      condition: { type: 'objective', objectiveId: 'a3_paso_pactar', state: 'completed' },
      effects: [
        { type: 'objective', objectiveId: 'a3_paso_pelear', state: 'fail' },
        {
          type: 'reinforce',
          owner: 0,
          units: [{ kind: UnitKind.RECUAY_WARRIOR, count: 4 }],
          pos: objectiveAt(MOCHE_PUESTO),
          radius: 5,
        },
        {
          type: 'dialogue',
          speaker: 'Guía de caravanas',
          duration: 9,
          text: 'Aceptan el trato y cuatro guerreros recuay se quedan a cuidar el puesto con los tuyos. No todos en la sierra están de acuerdo: el campamento de la quebrada sigue en pie. (El pacto es del juego; el intercambio entre costa y sierra está documentado.)',
        },
      ],
    },
    {
      id: 't_paso_pelear',
      condition: { type: 'objective', objectiveId: 'a3_paso_pelear', state: 'completed' },
      effects: [
        { type: 'objective', objectiveId: 'a3_paso_pactar', state: 'fail' },
        { type: 'resources', player: 0, amount: { silver: 150, food: 100 } },
        {
          type: 'dialogue',
          speaker: 'Guía de caravanas',
          duration: 9,
          text: 'El campamento cayó y su mineral es nuestro: sin él no saldrán más partidas; la que ya baja, hay que recibirla. (El asalto es del juego.) En las vasijas moche aparecen combates como este, cuerpo a cuerpo y con vencidos llevados cautivos.',
        },
      ],
    },
    {
      id: 't_sol_cumbre',
      condition: { type: 'objective', objectiveId: 'a3_sol_cumbre', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'sol_second' },
        {
          type: 'act',
          kicker: 'Acto IV · La ruta de la sierra',
          closing: {
            act: 'Acto III',
            text: 'Muchas marcas distintas quedaron en los adobes: quizá, la señal de cada grupo que los hizo.',
            basis: 'Adobes de las dos huacas (Hastings y Moseley 1975); lo que significan se debate',
          },
          title: 'El apogeo y la frontera',
          image: 'media/moche/intro-sierra.webp',
          text: 'Moche y Recuay fueron vecinos que comerciaron y también combatieron, más al sur, en Santa y Nepeña: el mapa acerca aquella frontera. La riqueza de la ciudad ha llamado a una hueste. Reúne a tus guerreros en el puesto.',
        },
        { type: 'rest' },
        {
          type: 'reinforce',
          owner: 0,
          units: [{ kind: UnitKind.MOCHE_WARRIOR, count: 2 }],
          pos: objectiveAt(MOCHE_FERIA),
          radius: 5,
        },
        { type: 'objective', objectiveId: 'a4_vispera', state: 'activate', announce: true },
      ],
    },
    {
      // The host comes in two blows: clubs and shields first, then the main body with the slingers. The slingers
      // stay with the second on purpose: a post left without orders only answers a foe that comes close.
      id: 't_avanzada',
      condition: { type: 'objective', objectiveId: 'a4_vispera', state: 'completed' },
      unlessAny: ['a4_batalla'],
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: [{ kind: UnitKind.RECUAY_WARRIOR, count: 5, tag: MOCHE_HOST_TAG }],
          formation: 'host',
          spawn: objectiveAt(MOCHE_SIERRA),
          pos: objectiveAt(MOCHE_PUESTO),
          objective: 'position',
          radius: mocheLength(6),
        },
        {
          type: 'dialogue',
          speaker: 'Guía de caravanas',
          urgent: true,
          duration: 8,
          text: '¡Ya baja la avanzada, con porras y escudos! Rómpela en el puesto y cierra filas: el grueso viene detrás. (Los dos golpes son una escena del juego.)',
        },
        { type: 'objective', objectiveId: 'a4_grueso', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_batalla',
      condition: { type: 'objective', objectiveId: 'a4_grueso', state: 'completed' },
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.RECUAY_WARRIOR, count: 4, tag: MOCHE_HOST_TAG },
            { kind: UnitKind.MUSKETEER, count: 3, tag: MOCHE_HOST_TAG },
          ],
          formation: 'host',
          spawn: objectiveAt(MOCHE_SIERRA),
          pos: objectiveAt(MOCHE_PUESTO),
          objective: 'position',
          radius: mocheLength(6),
        },
        {
          type: 'dialogue',
          speaker: 'Guía de caravanas',
          urgent: true,
          text: '¡Llega el grueso, y trae honderos! Que tus guerreros vayan a por ellos: de lejos hacen más daño. Que no pasen del puesto.',
        },
        { type: 'objective', objectiveId: 'a4_batalla', state: 'activate', announce: true },
      ],
    },
    {
      // The camp the player left standing sends its own men round by the dry quebrada.
      id: 't_batalla_quebrada',
      condition: { type: 'objective', objectiveId: 'a4_grueso', state: 'completed' },
      unlessAny: ['a3_paso_pelear'],
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.RECUAY_WARRIOR, count: 3, tag: MOCHE_HOST_TAG },
            { kind: UnitKind.MUSKETEER, count: 1, tag: MOCHE_HOST_TAG },
          ],
          formation: 'host',
          spawn: objectiveAt(MOCHE_QUEBRADA),
          pos: objectiveAt(MOCHE_PUESTO),
          objective: 'position',
          radius: mocheLength(6),
        },
      ],
    },
    {
      id: 't_victoria_ruta',
      condition: { type: 'objective', objectiveId: 'a4_batalla', state: 'completed' },
      effects: [
        { type: 'truce', owner: 1 },
        { type: 'resources', player: 0, amount: { silver: 80, wood: 40 } },
        {
          type: 'dialogue',
          speaker: 'Sacerdotisa de la Luna',
          duration: 9,
          text: 'La ruta es nuestra y en la sierra piden tregua. Que la Luna lo celebre: abre la ficha de la huaca y pulsa «Renovar los frisos». La comunidad se reunirá en la plaza. (La tregua es una escena del juego.)',
        },
      ],
    },
    {
      id: 't_renovacion',
      condition: { type: 'objective', objectiveId: 'a4_renovacion', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'renovation' },
        { type: 'ritual', pos: { dx: MOCHE_CITY_ANCHOR.x, dz: MOCHE_CITY_ANCHOR.z } },
        { type: 'environment', event: 'drought' },
        {
          type: 'dialogue',
          duration: 9,
          text: 'Los frisos brillan y la plaza está llena en pleno apogeo. Hacia 800–850 d.C. el centro perderá su poder. Las causas se debaten: el clima por sí solo no las explica, y no hubo una conquista final.',
        },
        { type: 'objective', objectiveId: 'a4_transformacion', state: 'activate' },
      ],
    },
    {
      id: 't_transformacion',
      condition: { type: 'objective', objectiveId: 'a4_transformacion', state: 'completed' },
      effects: [{ type: 'site_phase', phase: 'late' }],
    },
  ],
};
