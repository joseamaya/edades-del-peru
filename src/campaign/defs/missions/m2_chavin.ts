import { Era, CivId, HistoricalPeriod, UnitKind, BuildingKind } from '../../../core/types';
import type { CityDef } from '../../City';
import type { MissionDef } from '../../types';
import {
  CHAVIN_GALLERY,
  CHAVIN_MAP_SIZE,
  CHAVIN_PORTADA,
  CHAVIN_TEMPLE_A,
  CHAVIN_TEMPLE_B,
  chavinKeepout,
  chavinLength,
} from '../../../model/defs/chavinCity';
import { CHAVIN_LANDSCAPE } from '../../../model/defs/landscape';

// The geography of the Wacheqsa-Mosna valley, shared by the layout, the objectives and the cinema map
// (map fractions). The site frame is the same one chavinCity.ts authors.
/** The heart of the centre (Plaza Circular / atrium), what `ref: 'site'` resolves to. */
const CHAVIN_SITE_FOCUS = { x: 0.539, z: 0.4375 } as const;
/** The community's residential sector on the west side of the terrace. */
const CHAVIN_BASE = { x: 0.33, z: 0.52 } as const;
/** Opening focus between the community and the monumental terrace. */
const CHAVIN_OPENING = { x: 0.4, z: 0.48 } as const;
/**
 * Two stone sources. The exact fronts are not mapped: the local one stands on the west slope, the fine
 * stone one (granite/limestone of the carved architecture) on the north-west edge, a long haul away.
 * Both are game abstractions (docs/historia/campanas/chavin.md).
 */
const world = (p: { x: number; z: number }) => ({ x: p.x * CHAVIN_MAP_SIZE, z: p.z * CHAVIN_MAP_SIZE });
const CHAVIN_QUARRY_LOCAL = { x: 0.21, z: 0.55 } as const;
const CHAVIN_QUARRY_FINE = { x: 0.3, z: 0.33 } as const;
const CHAVIN_QUARRY_LOCAL_AT = world(CHAVIN_QUARRY_LOCAL);
const CHAVIN_QUARRY_FINE_AT = world(CHAVIN_QUARRY_FINE);
/**
 * The drainage canal runs from the Wacheqsa, under and around the ceremonial terrace, to the Mosna.
 * The gate is the authored point; the trace is representative, not a surveyed line (Bustamante,
 * Crousillat and Rick 2021; Contreras 2007).
 */
const CHAVIN_CANAL = { x: 0.477, z: 0.4375 } as const;
const CHAVIN_CANAL_PATH = [
  // The collector starts at the terrace edge beside the Wacheqsa (the bank top, not the carved
  // channel), crosses the flat terrace and drops to the Mosna: the trace runs downhill.
  { x: 0.24, z: 0.315 },
  { x: 0.32, z: 0.34 },
  { x: 0.41, z: 0.38 },
  { x: CHAVIN_CANAL.x, z: CHAVIN_CANAL.z },
  { x: 0.56, z: 0.5 },
  { x: 0.66, z: 0.56 },
  { x: 0.76, z: 0.62 },
] as const;
const CHAVIN_RIVER_Z = 0.2;
const CHAVIN_FORD_X = 0.36;
const CHAVIN_MOSNA_X = 0.79;
const CHAVIN_BASE_AT = world(CHAVIN_BASE);
const CHAVIN_SITE_AT = world(CHAVIN_SITE_FOCUS);
const CHAVIN_FORD_AT = world({ x: CHAVIN_FORD_X, z: CHAVIN_RIVER_Z });
const CHAVIN_MOSNA_AT = world({ x: CHAVIN_MOSNA_X, z: 0.62 });
/**
 * Ground the community knows from the start: its dwellings and the Wacheqsa it drinks from. The terrace and the
 * quarry stay unknown, since finding them is act I. The extent is the game's.
 */
const CHAVIN_HOME_GROUND = [
  { x: CHAVIN_BASE_AT.x, z: CHAVIN_BASE_AT.z, radius: 34 },
  { x: 112, z: 118, radius: 34 },
  { x: CHAVIN_FORD_AT.x, z: CHAVIN_FORD_AT.z + 8, radius: 36 },
] as const;
const CHAVIN_TEMPLE_B_POINT = { dx: CHAVIN_TEMPLE_B.x, dz: CHAVIN_TEMPLE_B.z };
const CHAVIN_TEMPLE_A_POINT = { dx: CHAVIN_TEMPLE_A.x, dz: CHAVIN_TEMPLE_A.z };
const CHAVIN_GALLERY_POINT = { dx: CHAVIN_GALLERY.x, dz: CHAVIN_GALLERY.z };

/**
 * Game quantities, not a measured volume: the dossier records phased construction and communal labour,
 * not counts. Every project is a stockpile in the Depósito plus work turns that consume it.
 */
const CHAVIN_TURN_TIME = 18;
const CHAVIN_CREW_FOOD = 1.5;
const CHAVIN_FIRST_WORKS = { stone: 120, wood: 60, food: 80 } as const;
const CHAVIN_EXPANSION_WORKS = { stone: 150, wood: 80, food: 100 } as const;
const CHAVIN_PLAZA_WORKS = { stone: 170, wood: 60, food: 110 } as const;

function chavinWorkTurn(materials: { stone?: number; wood?: number }) {
  return {
    time: CHAVIN_TURN_TIME,
    // The crew eats from the Depósito and lays the turn's stone and timber from the same store.
    consume: { resource: 'food', perSecond: CHAVIN_CREW_FOOD, store: BuildingKind.MILL, materials },
  } as const;
}

/** Where the community moves to: the bank of the Wacheqsa north of the terrace, whose dwellings were dug. */
const CHAVIN_RIVERSIDE = { dx: chavinLength(112), dz: chavinLength(72) } as const;
/** Metres from a river's course that its water serves. */
const CHAVIN_BANK = 44;

const CHAVIN_CITY_GOODS = { cuencos: 3, llamas: 2 } as const;
const CHAVIN_OFFERING = { adornos: 3 } as const;
const CHAVIN_CITY_FAMILIES = 14;
const CHAVIN_CITY_WELLBEING = 60;
const CHAVIN_PATIO_GROUPS = 3;
/** Groups received: the first, those before the great pilgrimage, and all of them by the apogee. */
const CHAVIN_GROUPS = { first: 1, pilgrimage: 3, apogee: 5 } as const;

const CHAVIN_CANE_HOUSE = { type: 'house_chavin_cane', scale: 1 } as const;

/**
 * The living city (`City`): country people moved in around the centre to provide for it and its visitors (Burger
 * 2019). They raise llamas, make the bowls of the feasts and carve bone and shell. How often visitors come, what
 * they eat and what they leave are game numbers (docs/historia/campanas/chavin.md).
 */
const CHAVIN_CITY: CityDef = {
  startsAfter: 'a1_monticulo',
  // The Wacheqsa sector went from cane and mud on low stone footings to the craftsmen's «Cuartos de piedra» (Mesía
  // Montenegro 2023), and La Banda had rooms about a stone patio (Rosenfeld 2023). Families per dwelling: the game's.
  homes: {
    levels: [
      { name: 'Casa de barro y cañas', icon: '🛖', families: 1, population: 5, needs: [], model: CHAVIN_CANE_HOUSE },
      {
        name: 'Cuarto de piedra',
        icon: '🏠',
        families: 2,
        population: 7,
        needs: ['water', 'food'],
        model: { type: 'house_chavin_stone', scale: 1 },
      },
      {
        name: 'Conjunto con patio',
        icon: '🏘️',
        families: 3,
        population: 9,
        needs: ['water', 'food', 'household', 'workshop'],
        model: { type: 'house_chavin_patio', scale: 1 },
      },
    ],
    // No `waterReach`: the canal only drains the terrace. That it also brought drinking water is a hypothesis, so
    // the families drink from the Wacheqsa and the Mosna.
    springs: [
      ...[0.28, 0.38, 0.48, 0.58, 0.68].map((x) => ({
        at: { dx: x * CHAVIN_MAP_SIZE, dz: CHAVIN_RIVER_Z * CHAVIN_MAP_SIZE },
        radius: CHAVIN_BANK,
      })),
      ...[0.3, 0.4, 0.5, 0.6].map((z) => ({
        at: { dx: CHAVIN_MOSNA_X * CHAVIN_MAP_SIZE, dz: z * CHAVIN_MAP_SIZE },
        radius: CHAVIN_BANK,
      })),
    ],
    workshopReach: 34,
    every: 40,
    patience: 90,
    handsPace: 0.04,
    handsMax: 0.5,
  },
  foodPerFamily: 0.07,
  household: { good: 'cuencos', lasts: 420, after: 'a3_bienes' },
  workshops: [
    // The bones show the turn from deer hunting to llama herding (Miller and Burger 1995); the food is the
    // herders'.
    { good: 'llamas', building: BuildingKind.INSTITUTE, time: 26, cost: { food: 12 }, cap: 6, icon: '🦙' },
    { good: 'cuencos', building: BuildingKind.SAWMILL, time: 16, cost: { wood: 6 }, cap: 10, icon: '🥣' },
    // Camelid bone and the sea shell the visitors bring (Rosenfeld 2023).
    {
      good: 'adornos',
      building: BuildingKind.SMELTER,
      time: 24,
      cost: { silver: 8 },
      uses: { llamas: 1 },
      cap: 5,
      icon: '📿',
    },
  ],
  growth: { min: 60, every: 50, maxWorkers: 16 },
  decline: { below: 30, every: 45, minWorkers: 6 },
  drains: 'a2_canal',
  // The Wacheqsa midden kept the remains of meals too large for one family: many bowls, and camelid bone (Mesía
  // Montenegro 2023).
  visitors: {
    stages: [
      { after: 'a3_plaza', people: 6 },
      { after: 'a3_portada', people: 9 },
      { after: 'a4_edificio_a', people: 12 },
    ],
    until: 'a4_mantenimiento',
    every: 70,
    patience: 75,
    stay: 25,
    foodEach: 5,
    serves: { cuencos: 3, llamas: 6 },
    gives: { silver: 3 },
    exchange: { building: BuildingKind.MARKET, bonus: 0.5 },
    icon: '🧳',
  },
  words: {
    water: {
      icon: '🌧️',
      label: 'Drenaje',
      advice: 'El agua de lluvia se estanca en la terraza: abre la compuerta de drenaje.',
    },
    food: { icon: '🥔', label: 'Comida', advice: 'Las familias pasan hambre: manda más obreros a las chacras.' },
    household: {
      icon: '🥣',
      label: 'Cuencos',
      advice: 'Faltan cuencos en las casas: la alfarería necesita leña.',
    },
  },
};

export const m2Chavin: MissionDef = {
  id: 'm2_chavin',
  title: 'Chavín de Huántar: la piedra y el agua',
  // The absolute chronology is debated: Rick puts the monumental start before 1200 BC, Burger around 950;
  // both end the ceremonial function around 500-400 BC (docs/historia/campanas/chavin.md).
  subtitle: 'Horizonte Temprano · c. 1200–400 a.C.',
  periodNote: 'La cronología absoluta está debatida; la misión abarca el desarrollo del centro, no una fecha única.',
  history:
    'En el Callejón de Conchucos, a 3180 msnm, el Wacheqsa se une al Mosna. Allí una comunidad construyó, durante generaciones, uno de los centros ceremoniales más importantes de los Andes: plataformas, galerías, plazas y canales.\n' +
    'No hay guerra documentada: tu obra es la piedra, el agua y el trabajo colectivo. Empieza como comunidad, levanta el centro por etapas y acompaña su apogeo ceremonial y su declive final.',
  victory:
    'El centro ceremonial perdió su función hacia 500–400 a.C. La comunidad siguió en el valle; el arte y el culto de Chavín sobrevivieron en las tradiciones regionales que vinieron después.',
  defeat: 'La obra se detiene antes de consolidarse y el centro no llega a sostener su vida ceremonial.',
  period: HistoricalPeriod.EARLY_HORIZON,
  narrator: 'Voz de la comunidad',
  epilogueImage: 'media/chavin/intro-declive.webp',
  introStyle: 'cinema',
  intro: [
    {
      kicker: 'CALLEJÓN DE CONCHUCOS · HORIZONTE TEMPRANO',
      title: 'Entre los ríos y las alturas',
      text: 'A 3180 msnm, donde el Wacheqsa se une al Mosna, una terraza estrecha se abre entre montañas. La comunidad que vive aquí conoce el agua, la piedra y las laderas. El centro monumental crecerá durante generaciones.',
      seconds: 12,
      source: 'docs/historia/campanas/chavin.md',
      image: 'media/chavin/cine-valle.webp',
      motion: 'push',
    },
    {
      kicker: 'LA COMUNIDAD',
      title: 'Piedra, agua y trabajo',
      text: 'La cuenca ofrece cuarcita, arenisca y, probablemente más lejos, granito y caliza para las tallas. Los ríos bajan de las montañas y se desbordan en la estación húmeda: hay que encauzarlos y drenar el sitio.',
      seconds: 13,
      source: 'docs/historia/civilizaciones/chavin.md',
      map: {
        // The valley between the community, the two rivers and the ceremonial terrace.
        view: { x: chavinLength(40), z: chavinLength(30), size: chavinLength(176) },
        marks: [
          {
            x: CHAVIN_SITE_AT.x,
            z: CHAVIN_SITE_AT.z - chavinLength(12),
            label: 'Chavín de Huántar',
            side: 'place',
          },
          {
            x: CHAVIN_SITE_AT.x - chavinLength(2),
            z: CHAVIN_RIVER_Z * CHAVIN_MAP_SIZE - chavinLength(8),
            label: 'Río Wacheqsa',
            side: 'place',
          },
          { x: CHAVIN_MOSNA_AT.x - chavinLength(4), z: CHAVIN_MOSNA_AT.z, label: 'Río Mosna', side: 'place' },
          {
            x: CHAVIN_BASE_AT.x,
            z: CHAVIN_BASE_AT.z + chavinLength(8),
            label: 'Comunidad',
            side: 'player',
            delay: 0.6,
          },
        ],
        routes: [
          {
            side: 'player',
            label: 'Al sitio',
            points: [
              { x: CHAVIN_BASE_AT.x + chavinLength(4), z: CHAVIN_BASE_AT.z - chavinLength(4) },
              { x: CHAVIN_SITE_AT.x - chavinLength(8), z: CHAVIN_SITE_AT.z + chavinLength(8) },
            ],
            delay: 1.2,
          },
          {
            side: 'player',
            label: 'Camino del Wacheqsa',
            dashed: true,
            points: [
              { x: CHAVIN_FORD_AT.x, z: CHAVIN_FORD_AT.z },
              { x: CHAVIN_SITE_AT.x - chavinLength(6), z: CHAVIN_SITE_AT.z - chavinLength(8) },
            ],
            delay: 3.6,
          },
        ],
      },
    },
    {
      kicker: 'TU OBRA',
      title: 'Un centro que crece por etapas',
      text: 'Levanta el templo por etapas y la comunidad que lo sostiene: casas junto al río, chacras, corrales y talleres. Cuando lleguen los visitantes, habrá que darles de comer. La secuencia es arqueológica; las cantidades son del juego.',
      seconds: 13,
      source: 'docs/historia/campanas/chavin.md',
      image: 'media/chavin/cine-plaza.webp',
      motion: 'pan-left',
    },
  ],
  tutorial: true,
  modelMission: true,
  playerCiv: CivId.CHAVIN,
  // No documented enemy: the coetaneous pairing is not a war, so the seat is inactive and shares the civ.
  enemyCiv: CivId.CHAVIN,
  region: 'andean_valley',
  // At 3150 m in the Mosna valley the faunal record shows deer early and llamas later (Miller and Burger 1995);
  // vicuña and alpaca belong to the puna above, so the hunt is deer and the scatter keeps llamas and condors.
  fauna: { hunt: 'deer', weights: { alpaca: 0, vicuna: 0 } },
  map: { seed: 900, type: 'andes', size: CHAVIN_MAP_SIZE },
  timeOfDay: 'noon',
  // The thin, clear air at 3150 m: Caral's light haze, not a fog bank (0.0042 washed the valley white from
  // the usual camera heights).
  atmosphere: { fogDensity: 0.0018, skyTint: '#c8d6d0', sunWarmth: 0.9 },
  layout: {
    labels: [
      { text: 'Chavín de Huántar', ...CHAVIN_SITE_FOCUS, kind: 'settlement' },
      { text: 'Callejón de Conchucos', x: 0.22, z: 0.69, kind: 'region' },
      { text: 'Comunidad de Chavín', ...CHAVIN_BASE, kind: 'settlement' },
      { text: 'Río Wacheqsa', x: 0.4, z: CHAVIN_RIVER_Z, kind: 'water' },
      { text: 'Río Mosna', x: CHAVIN_MOSNA_X, z: 0.62, kind: 'water' },
      // La Banda, the dwellings across the Mosna (chavinCity.ts), named only.
      { text: 'La Banda', x: 0.84, z: 0.46, kind: 'settlement' },
    ],
    base: { ...CHAVIN_BASE },
    opening: { ...CHAVIN_OPENING },
    // The Edificio B project card opens the mission; the late plazas are found by scouting.
    discoveries: [
      { heritageId: 'chavin_edificio_b', initial: true },
      { heritageId: 'chavin_plaza_circular', radius: chavinLength(55) },
    ],
    quarries: [
      { ...CHAVIN_QUARRY_LOCAL, amount: 600 },
      { ...CHAVIN_QUARRY_FINE, amount: 600 },
    ],
    // Ways of the community and the works; the pilgrimage route keeps its own painted path.
    roads: [
      { from: { ref: 'player', dx: 0, dz: 0 }, to: { ref: 'site', dx: 0, dz: 0 }, width: 4, stonePath: true },
      {
        from: { dx: CHAVIN_QUARRY_LOCAL_AT.x, dz: CHAVIN_QUARRY_LOCAL_AT.z },
        to: { ref: 'player', dx: 0, dz: 0 },
        width: 3,
      },
      {
        from: { dx: CHAVIN_QUARRY_FINE_AT.x, dz: CHAVIN_QUARRY_FINE_AT.z },
        to: { ref: 'site', dx: 0, dz: 0 },
        width: 3,
      },
    ],
    site: {
      id: 'chavin_site',
      y: 4.6,
      focus: { ...CHAVIN_SITE_FOCUS },
      keepout: [chavinKeepout({ ...CHAVIN_SITE_FOCUS, rx: 0.19, rz: 0.17 })],
      buildKeepout: [chavinKeepout({ ...CHAVIN_SITE_FOCUS, rx: 0.17, rz: 0.15 })],
      // The community opens with no monument: every temple piece stands from its later phase.
      phase: 'community',
    },
    canal: {
      // Chavín's channels are stone-lined (the temple's galleries and drains).
      lining: 'stone',
      name: 'Canal de drenaje del centro ceremonial',
      x: CHAVIN_CANAL.x,
      z: CHAVIN_CANAL.z,
      length: 20,
      path: [...CHAVIN_CANAL_PATH],
      width: 1.8,
      initiallyOpen: false,
      // Not Caral's irrigation canal: the gate drains the terrace and carries the ritual water.
      irrigation: false,
      heritageId: 'chavin_canal',
      lockedUntilObjective: 'a2_canal',
      lockedHint: 'Primero levanta las plataformas: el drenaje se habilita con la obra del Acto II.',
    },
  },
  mapOverrides: {
    terrain: { riverCount: 0, terraceChance: 0.1 },
    // Quechua region of Conchucos (~3150 m), with a marked dry season (Pulgar Vidal 1987): molle and riverside
    // willows, no pacay (a lower-valley tree).
    climate: { aridity: 0.2, moisture: 0.55, temperature: 0.3 },
    vegetation: { density: 0.7, variants: { molle: 0.65, sauce: 0.35, pacay: 0, broad: 0, needle: 0 } },
    // No silver mines: the small silver stock is the fair's abstraction of long-distance goods, not an offering.
    // No food shrubs: no wild fruit is documented for the Mosna valley at 3150 m, and the generic red-berry bush is
    // not a real plant. Food comes from the chacras and the hunt.
    resources: { tree: 0.8, mine: 0, well: 0.5, hunt: 0.4, berry: 0 },
    culturalLandscape: CHAVIN_LANDSCAPE,
    groundTint: '#c6c896',
    vegetationKit: 'andes',
  },
  startingEra: Era.REGIONAL_STATES,
  statsPeriod: true,
  unitSpeedScale: 0.9,
  // The seat stands half as large again and leads the dwellings; none of it comes near the temple.
  buildingScale: {
    [BuildingKind.CENTER]: 1.5,
    [BuildingKind.HOUSE]: 1.12,
    [BuildingKind.MILL]: 1.22,
    [BuildingKind.SAWMILL]: 1.22,
    [BuildingKind.INSTITUTE]: 1.22,
    [BuildingKind.SMELTER]: 1.22,
    [BuildingKind.MARKET]: 1.22,
  },
  // Chavín is a builder's mission: a bigger crew shortens its long hold turns.
  crewSpeed: true,
  startingResources: { food: 180, wood: 140, silver: 0, stone: 0 },
  // Dwellings, the Depósito, chacras, the three workshops and, late, the place for the exchange. No army.
  allowedBuildings: [
    BuildingKind.HOUSE,
    BuildingKind.MILL,
    BuildingKind.FARM,
    BuildingKind.SAWMILL,
    BuildingKind.INSTITUTE,
    BuildingKind.SMELTER,
    BuildingKind.MARKET,
  ],
  buildingUnlocks: {
    [BuildingKind.SAWMILL]: 'a3_bienes',
    [BuildingKind.INSTITUTE]: 'a3_bienes',
    [BuildingKind.SMELTER]: 'a3_visitantes',
    [BuildingKind.MARKET]: 'a4_mercado',
  },
  // Food for the newcomers; timber is for building, chacras included, so an empty store can still be filled. No
  // workshop costs the visitors' shells to raise.
  unitCosts: { [UnitKind.WORKER]: { food: 50 } },
  buildingCosts: {
    [BuildingKind.FARM]: { wood: 50 },
    [BuildingKind.SAWMILL]: { wood: 50 },
    [BuildingKind.INSTITUTE]: { wood: 30, stone: 40 },
    [BuildingKind.SMELTER]: { wood: 40, stone: 30 },
  },
  buildingModels: {
    [BuildingKind.HOUSE]: CHAVIN_CANE_HOUSE,
    [BuildingKind.SAWMILL]: { type: 'sawmill_chavin', scale: 1 },
    [BuildingKind.INSTITUTE]: { type: 'institute_chavin', scale: 1 },
    [BuildingKind.SMELTER]: { type: 'smelter_chavin', scale: 1 },
  },
  goodNames: { llamas: 'Llamas', cuencos: 'Cuencos', adornos: 'Adornos de hueso y concha' },
  city: CHAVIN_CITY,
  allowedUnits: [UnitKind.WORKER, UnitKind.SCOUT],
  // Stonework replaces the old «Peregrinaje al Lanzón» tech: the Lanzón is a gallery, not a technology.
  // The irrigation tech is excluded: the gate is the water mechanic, and it is not an irrigation canal.
  allowedTechs: ['chavin_stonework'],
  buildingDropTypes: {
    [BuildingKind.MILL]: ['food', 'wood', 'stone'],
    [BuildingKind.CENTER]: ['food', 'wood'],
    [BuildingKind.MARKET]: ['food', 'wood', 'silver'],
    [BuildingKind.SAWMILL]: ['wood'],
    [BuildingKind.INSTITUTE]: ['food'],
    [BuildingKind.SMELTER]: ['stone'],
  },
  // The silver slot is the long-distance goods of the visitors (Spondylus, obsidian, fine pottery), never coin.
  resourceNames: { silver: 'Bienes exóticos' },
  resourceIcons: { silver: '🐚' },
  buildingNames: {
    [BuildingKind.CENTER]: 'Recinto comunal',
    [BuildingKind.MILL]: 'Depósito',
    // No market or fair is attested at Chavín: the goods that reached it are (shells, obsidian, pottery).
    [BuildingKind.MARKET]: 'Ramadas de intercambio',
    // No Formative andenes are documented at Chavín: the field is a chacra on the valley floor.
    [BuildingKind.FARM]: 'Chacra',
    [BuildingKind.SAWMILL]: 'Alfarería',
    [BuildingKind.INSTITUTE]: 'Corral de llamas',
    [BuildingKind.SMELTER]: 'Taller de hueso y concha',
  },
  buildingIcons: {
    [BuildingKind.CENTER]: '🏘️',
    [BuildingKind.FARM]: '🌱',
    [BuildingKind.SAWMILL]: '🥣',
    [BuildingKind.INSTITUTE]: '🦙',
    [BuildingKind.SMELTER]: '📿',
  },
  // No Chavín office is known: the shared ritual-specialist model gets a neutral mission name.
  unitNames: { [UnitKind.PRIEST]: 'Especialista ritual' },
  start: {
    explored: CHAVIN_HOME_GROUND.map(({ x, z, radius }) => ({ pos: { dx: x, dz: z }, radius })),
  },
  enemy: { active: false, difficulty: 'easy', aggression: 0 },
  objectives: [
    // --- Act I: the community and the first mound (Separate Mound) ---
    {
      id: 'a1_explorar',
      kind: 'reach',
      pos: { ref: 'site', dx: 0, dz: 0 },
      radius: chavinLength(16),
      title: 'Acto I · Explora la terraza ceremonial: está en la confluencia de los ríos',
    },
    {
      id: 'a1_deposito',
      kind: 'build',
      buildingKind: BuildingKind.MILL,
      count: 1,
      hidden: true,
      title: 'Acto I · Levanta el Depósito comunal para la obra',
    },
    {
      id: 'a1_canteras',
      kind: 'reach',
      pos: { dx: CHAVIN_QUARRY_LOCAL_AT.x, dz: CHAVIN_QUARRY_LOCAL_AT.z },
      radius: 20,
      hidden: true,
      title: 'Acto I · Localiza la cantera de piedra: está en la ladera occidental',
    },
    {
      id: 'a1_acopio',
      kind: 'gather',
      stockpile: CHAVIN_FIRST_WORKS,
      hidden: true,
      title: 'Acto I · Reúne piedra, madera y alimentos en el Depósito',
    },
    {
      id: 'a1_monticulo',
      kind: 'hold',
      pos: CHAVIN_TEMPLE_B_POINT,
      radius: chavinLength(16),
      ...chavinWorkTurn({ stone: 50, wood: 25 }),
      unitKind: UnitKind.WORKER,
      requires: 'a1_acopio',
      hidden: true,
      awaitsCall: true,
      startsAt: { heritageId: 'chavin_edificio_b', label: '🏗️ Iniciar el montículo' },
      raisesPhase: 'separate_mound',
      title: 'Acto I · Levanta el primer montículo y abre su galería',
    },
    {
      id: 'a1_galeria',
      kind: 'inspect',
      heritageIds: ['chavin_galeria'],
      optional: true,
      hidden: true,
      requires: 'a1_monticulo',
      inspectRadius: chavinLength(10),
      title: 'Acto I · Recorre la galería del primer montículo',
      reward: 'Solo historia: para qué servían las galerías',
    },
    // --- Act II: the U-shaped expansion and the water (Expansion, Consolidation) ---
    {
      id: 'a2_acopio',
      kind: 'gather',
      stockpile: CHAVIN_EXPANSION_WORKS,
      hidden: true,
      title: 'Acto II · Reúne materiales para las plataformas en U',
    },
    {
      id: 'a2_chacras',
      kind: 'build',
      buildingKind: BuildingKind.FARM,
      count: 2,
      pos: { ref: 'player', dx: 0, dz: 0 },
      radius: chavinLength(30),
      hidden: true,
      title: 'Acto II · Prepara dos chacras: dan de comer a las familias y a la cuadrilla',
    },
    {
      id: 'a2_viviendas',
      kind: 'build',
      buildingKind: BuildingKind.HOUSE,
      count: 3,
      newOnly: true,
      pos: CHAVIN_RIVERSIDE,
      radius: 40,
      hidden: true,
      title: 'Acto II · Levanta tres viviendas junto al río Wacheqsa: el agua cerca las mejora',
    },
    {
      id: 'a2_plataformas',
      kind: 'hold',
      pos: CHAVIN_TEMPLE_B_POINT,
      radius: chavinLength(16),
      ...chavinWorkTurn({ stone: 70, wood: 35 }),
      unitKind: UnitKind.WORKER,
      requires: 'a2_acopio',
      hidden: true,
      awaitsCall: true,
      startsAt: { heritageId: 'chavin_edificio_b', label: '🏗️ Ampliar plataformas' },
      raisesPhase: 'expansion',
      title: 'Acto II · Levanta las plataformas y las alas en U',
    },
    {
      id: 'a2_canal',
      kind: 'canal_open',
      hidden: true,
      title: 'Acto II · Abre la compuerta de drenaje: la obra no sigue sin ella',
    },
    {
      id: 'a2_galeria',
      kind: 'hold',
      pos: CHAVIN_GALLERY_POINT,
      radius: chavinLength(10),
      time: 15,
      unitKind: UnitKind.WORKER,
      consume: { resource: 'food', perSecond: CHAVIN_CREW_FOOD, store: BuildingKind.MILL },
      hidden: true,
      title: 'Acto II · Despeja y ventila la galería con un obrero',
    },
    {
      id: 'a2_consolidar',
      kind: 'hold',
      pos: { ref: 'site', dx: 0, dz: 0 },
      radius: chavinLength(16),
      ...chavinWorkTurn({ stone: 60, wood: 30 }),
      unitKind: UnitKind.WORKER,
      hidden: true,
      requiresAll: ['a2_viviendas', 'a2_chacras'],
      raisesPhase: 'consolidation',
      title: 'Acto II · Consolida las terrazas del conjunto',
    },
    // --- Act III: plazas, galleries and fine stone (Consolidation, Black and White) ---
    {
      id: 'a3_piedra_fina',
      kind: 'gather',
      stockpile: CHAVIN_PLAZA_WORKS,
      pos: { dx: CHAVIN_QUARRY_FINE_AT.x, dz: CHAVIN_QUARRY_FINE_AT.z },
      radius: 24,
      hidden: true,
      title: 'Acto III · Acarrea piedra fina y materiales para las plazas',
    },
    {
      id: 'a3_canteria',
      kind: 'research',
      tech: 'chavin_stonework',
      hidden: true,
      title: 'Acto III · Investiga la cantería en el Recinto comunal',
    },
    {
      id: 'a3_bienes',
      kind: 'city',
      city: { goods: { ...CHAVIN_CITY_GOODS } },
      pos: CHAVIN_RIVERSIDE,
      radius: 40,
      hidden: true,
      title: 'Acto III · Levanta la alfarería y el corral: cuencos y llamas para recibir a los visitantes',
    },
    {
      id: 'a3_plaza',
      kind: 'hold',
      pos: { ref: 'site', dx: 0, dz: 0 },
      radius: chavinLength(16),
      ...chavinWorkTurn({ stone: 80, wood: 25 }),
      unitKind: UnitKind.WORKER,
      // Two distinct gates: the research offers the card; the stone must also be in store.
      requires: 'a3_canteria',
      requiresAll: ['a3_piedra_fina'],
      hidden: true,
      awaitsCall: true,
      startsAt: { heritageId: 'chavin_plaza_circular', label: '🏗️ Construir la Plaza Circular' },
      raisesPhase: 'plazas',
      title: 'Acto III · Construye la Plaza Circular Hundida',
    },
    {
      id: 'a3_visitantes',
      kind: 'city',
      city: { hosted: CHAVIN_GROUPS.first },
      pos: { ref: 'site', dx: 0, dz: 0 },
      radius: chavinLength(14),
      hidden: true,
      requires: 'a3_plaza',
      title: 'Acto III · Recibe al primer grupo de visitantes: comida, cuencos y llamas para el banquete',
    },
    {
      id: 'a3_portada',
      kind: 'hold',
      pos: CHAVIN_TEMPLE_A_POINT,
      radius: chavinLength(20),
      ...chavinWorkTurn({ stone: 90, wood: 30 }),
      unitKind: UnitKind.WORKER,
      requires: 'a3_plaza',
      hidden: true,
      awaitsCall: true,
      startsAt: { heritageId: 'chavin_edificio_a', label: '🏗️ Levantar la Portada' },
      raisesPhase: 'black_white',
      title: 'Acto III · Levanta la Portada de las Falcónidas: con ella, la Plaza Mayor',
    },
    {
      id: 'a3_agua',
      kind: 'canal_closed',
      hidden: true,
      title: 'Acto III · Cierra la compuerta: el posible uso ritual del agua',
    },
    {
      id: 'a3_agua_abrir',
      kind: 'canal_open',
      hidden: true,
      title: 'Acto III · Vuelve a abrir la compuerta: el agua debe seguir drenando',
    },
    {
      id: 'a3_lanzon',
      kind: 'hold',
      pos: CHAVIN_GALLERY_POINT,
      radius: chavinLength(10),
      time: 20,
      unitKind: UnitKind.WORKER,
      leadKind: UnitKind.PRIEST,
      hidden: true,
      title: 'Acto III · Desciende a la Galería del Lanzón: lleva a un especialista ritual',
    },
    {
      id: 'a3_gran_peregrinacion',
      kind: 'city',
      city: {
        hosted: CHAVIN_GROUPS.pilgrimage,
        families: CHAVIN_CITY_FAMILIES,
        wellbeing: CHAVIN_CITY_WELLBEING,
      },
      pos: { ref: 'site', dx: 0, dz: 0 },
      radius: chavinLength(14),
      hidden: true,
      requiresAll: ['a3_lanzon', 'a3_agua_abrir', 'a3_visitantes'],
      title: `Acto III · Que el centro sea conocido: ${CHAVIN_GROUPS.pilgrimage} grupos recibidos y ${CHAVIN_CITY_FAMILIES} familias, con bienestar de ${CHAVIN_CITY_WELLBEING}`,
    },
    // --- Act IV: apogee, pututos, exchange and maintenance (Black and White, Support) ---
    {
      id: 'a4_edificio_a',
      kind: 'hold',
      pos: CHAVIN_TEMPLE_A_POINT,
      radius: chavinLength(20),
      ...chavinWorkTurn({ stone: 70, wood: 25 }),
      unitKind: UnitKind.WORKER,
      requires: 'a3_gran_peregrinacion',
      hidden: true,
      awaitsCall: true,
      startsAt: { heritageId: 'chavin_edificio_a', label: '🏗️ Completar el Edificio A' },
      raisesPhase: 'apogee',
      title: 'Acto IV · Amplía las terrazas del Edificio A',
    },
    {
      id: 'a4_pututos',
      kind: 'hold',
      pos: { ref: 'site', dx: 0, dz: 0 },
      radius: chavinLength(14),
      time: 20,
      unitKind: UnitKind.WORKER,
      leadKind: UnitKind.PRIEST,
      hidden: true,
      title: 'Acto IV · Reúne a la comunidad para el toque de pututos',
    },
    {
      id: 'a4_mercado',
      kind: 'build',
      buildingKind: BuildingKind.MARKET,
      count: 1,
      pos: { ref: 'site', dx: chavinLength(34), dz: chavinLength(10) },
      radius: chavinLength(16),
      hidden: true,
      title: 'Acto IV · Levanta las ramadas de intercambio: van al este del templo',
    },
    {
      id: 'a4_feria',
      kind: 'city',
      city: { hosted: CHAVIN_GROUPS.apogee },
      pos: { ref: 'site', dx: chavinLength(34), dz: chavinLength(10) },
      radius: chavinLength(16),
      hidden: true,
      requires: 'a4_mercado',
      title: `Acto IV · Recibe ${CHAVIN_GROUPS.apogee} grupos en total: con las ramadas dejan más bienes`,
    },
    {
      id: 'a4_patios',
      kind: 'city',
      city: { homes: { level: 2, count: CHAVIN_PATIO_GROUPS } },
      pos: CHAVIN_RIVERSIDE,
      radius: 40,
      hidden: true,
      title: `Acto IV · ${CHAVIN_PATIO_GROUPS} conjuntos con patio: viviendas con agua, comida, cuencos y un taller cerca`,
    },
    {
      id: 'a4_ofrenda',
      kind: 'deliver',
      // The Galería de las Ofrendas held shell, bone and fine pottery; what was given and by whom is not known.
      goods: { ...CHAVIN_OFFERING },
      heritageId: 'chavin_edificio_b',
      pos: CHAVIN_TEMPLE_B_POINT,
      radius: chavinLength(14),
      hidden: true,
      title: 'Acto IV · Ofrenda al templo adornos de hueso y concha: entrégalos en el Edificio B',
    },
    {
      id: 'a4_recorrido',
      kind: 'inspect',
      heritageIds: [
        'chavin_plaza_circular',
        'chavin_edificio_b',
        'chavin_edificio_a',
        'chavin_portada',
        'chavin_galeria',
      ],
      hidden: true,
      // A tour of the centre is flavour, not a gate: the ending must not depend on clicking five cards.
      optional: true,
      inspectRadius: chavinLength(10),
      title: 'Acto IV · Recorre las obras del centro ceremonial',
      reward: 'Solo historia: cómo creció el templo',
    },
    {
      id: 'a4_mantenimiento',
      kind: 'hold',
      pos: { ref: 'site', dx: 0, dz: 0 },
      radius: chavinLength(16),
      ...chavinWorkTurn({ stone: 30, wood: 15 }),
      unitKind: UnitKind.WORKER,
      hidden: true,
      // The centre is at its height before it needs shoring up.
      requiresAll: ['a4_pututos', 'a4_feria', 'a4_patios', 'a4_ofrenda'],
      raisesPhase: 'support',
      title: 'Acto IV · Refuerza el centro con muros de apoyo',
    },
    {
      id: 'a4_cierre',
      kind: 'hold',
      pos: { ref: 'site', dx: 0, dz: 0 },
      radius: chavinLength(14),
      time: 20,
      unitKind: UnitKind.WORKER,
      hidden: true,
      title: 'Acto IV · La última reunión de la comunidad',
    },
  ],
  triggers: [
    {
      id: 't_a1_inicio',
      condition: { type: 'time', seconds: 4 },
      effects: [
        {
          type: 'dialogue',
          text: 'Somos la comunidad del valle. Los ríos bajan de las montañas y la terraza es nuestra: la trabajamos desde hace generaciones. Hoy empezamos a levantar un centro que durará más que nosotros.',
          duration: 9,
        },
      ],
    },
    {
      id: 't_a1_explorar',
      condition: { type: 'objective', objectiveId: 'a1_explorar', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'La terraza está entre el Wacheqsa y el Mosna. Levantemos un Depósito para guardar la piedra, la madera y los alimentos, y busquemos una cantera en la ladera.',
        },
        { type: 'objective', objectiveId: 'a1_deposito', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a1_canteras', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a1_deposito',
      condition: { type: 'objective', objectiveId: 'a1_deposito', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'El Depósito está listo. Los obreros llevan aquí la piedra de la cantera y la madera del valle; desde aquí se paga cada turno de obra.',
        },
      ],
    },
    {
      id: 't_a1_canteras',
      condition: { type: 'objective', objectiveId: 'a1_canteras', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'La piedra de la ladera sirve para los muros. Reunamos piedra, madera y comida antes de tocar el terreno del montículo.',
        },
        { type: 'objective', objectiveId: 'a1_acopio', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a1_acopio',
      condition: { type: 'objective', objectiveId: 'a1_acopio', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Todo está en el Depósito. Es hora de levantar el primer montículo, piedra sobre piedra, entre todos.',
        },
      ],
    },
    {
      id: 't_a1_monticulo',
      condition: { type: 'objective', objectiveId: 'a1_monticulo', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'separate_mound' },
        {
          type: 'act',
          kicker: 'Acto II · Generaciones después',
          title: 'La expansión en U y el agua',
          image: 'media/chavin/intro-templo.webp',
          text: 'Han pasado generaciones. Familias del campo se mudan junto al montículo para servirlo, y el templo crece: plataformas en U, nuevas galerías y canales para el agua de lluvia.',
        },
        { type: 'objective', objectiveId: 'a1_galeria', state: 'activate', announce: false },
        // The families eat from the day they move in: the chacras come with them.
        { type: 'objective', objectiveId: 'a2_chacras', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a2_viviendas', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a2_acopio', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a1_galeria',
      condition: { type: 'objective', objectiveId: 'a1_galeria', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Las galerías son pasajes, cámaras y ductos de ventilación. El juego muestra una secuencia representativa, no las más de treinta galerías documentadas: la cifra crece con cada temporada.',
        },
      ],
    },
    {
      id: 't_a2_viviendas',
      condition: { type: 'objective', objectiveId: 'a2_viviendas', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Las primeras casas junto al Wacheqsa son de barro y cañas sobre cimientos de piedra. Con los años, quienes viven bien las levantan enteras de piedra.',
        },
      ],
    },
    {
      id: 't_a2_acopio',
      condition: { type: 'objective', objectiveId: 'a2_acopio', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Los materiales esperan. El montículo tendrá dos alas, una a cada lado, abiertas hacia donde sale el sol.',
        },
      ],
    },
    {
      id: 't_a2_plataformas',
      condition: { type: 'objective', objectiveId: 'a2_plataformas', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'expansion' },
        {
          type: 'dialogue',
          text: 'El conjunto se cierra en U. Antes de seguir, el agua: si la lluvia se queda en la terraza, los muros no aguantan.',
        },
        { type: 'objective', objectiveId: 'a2_canal', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a2_canal',
      condition: { type: 'objective', objectiveId: 'a2_canal', state: 'completed' },
      effects: [
        { type: 'environment', event: 'wet_season' },
        {
          type: 'dialogue',
          text: 'El agua de lluvia corre bajo la terraza hacia el Mosna. Ahora falta que el aire entre en la galería.',
        },
        { type: 'objective', objectiveId: 'a2_galeria', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a2_galeria',
      condition: { type: 'objective', objectiveId: 'a2_galeria', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'El aire corre otra vez por la galería y los ductos. La piedra, el agua y el interior del templo empiezan a formar un solo sistema. Antes de las plazas, los muros deben sostener todo lo levantado.',
        },
        { type: 'objective', objectiveId: 'a2_consolidar', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a2_chacras',
      condition: { type: 'objective', objectiveId: 'a2_chacras', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Las chacras dan papa y quinua, y algo de maíz. Con ellas comen las familias que llegan.',
        },
      ],
    },
    {
      id: 't_a2_consolidar',
      condition: { type: 'objective', objectiveId: 'a2_consolidar', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'consolidation' },
        {
          type: 'act',
          kicker: 'Acto III · La piedra fina',
          title: 'Las plazas y las galerías',
          image: 'media/chavin/intro-nuevo.webp',
          text: 'Llegan las plazas y las grandes tallas. Su granito y su caliza vienen, probablemente, de fuentes más alejadas que la piedra de los muros. Acarrear esa piedra y abrir el interior del templo será la obra del acto.',
        },
        { type: 'objective', objectiveId: 'a3_bienes', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a3_piedra_fina', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a3_canteria', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a3_bienes',
      condition: { type: 'objective', objectiveId: 'a3_bienes', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Antes cazábamos venados; ahora criamos llamas, que cargan y dan carne. Con cuencos para muchos, la comunidad puede dar de comer a gente de fuera.',
        },
      ],
    },
    {
      id: 't_a3_visitantes',
      condition: { type: 'objective', objectiveId: 'a3_visitantes', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Los primeros visitantes comieron con nosotros. Dejan conchas del mar cálido y obsidiana de la sierra sur: en el patio del taller, el hueso y la concha se vuelven cuentas y tubos para el templo.',
        },
      ],
    },
    {
      id: 't_a3_piedra_fina',
      condition: { type: 'objective', objectiveId: 'a3_piedra_fina', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'La piedra fina está en el Depósito. El granito y la caliza se trabajan con cuidado: son las piedras de las tallas y de la Plaza Circular.',
        },
      ],
    },
    {
      id: 't_a3_canteria',
      condition: { type: 'objective', objectiveId: 'a3_canteria', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Los canteros saben cortar y pulir la piedra. Con ella haremos una plaza redonda y hundida, frente al templo.',
        },
      ],
    },
    {
      id: 't_a3_plaza',
      condition: { type: 'objective', objectiveId: 'a3_plaza', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'plazas' },
        { type: 'camera', pos: { ref: 'site', dx: 0, dz: 0 }, zoom: chavinLength(44), seconds: 1.2 },
        {
          type: 'dialogue',
          text: 'La Plaza Circular Hundida organiza el acceso ritual. Su pavimento y sus gradas son parte de la planta documentada; su fecha exacta sigue en debate. La Portada del Edificio A espera su turno de obra, y los visitantes empiezan a llegar.',
        },
        { type: 'objective', objectiveId: 'a3_visitantes', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a3_portada',
      condition: { type: 'objective', objectiveId: 'a3_portada', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'black_white' },
        { type: 'camera', pos: CHAVIN_TEMPLE_A_POINT, zoom: chavinLength(44), seconds: 1.2 },
        {
          type: 'dialogue',
          text: 'La Portada de las Falcónidas y la Plaza Mayor se alzan en el eje tardío. Un especialista ritual se une a la comunidad: el interior del templo lo necesita.',
        },
        {
          type: 'reinforce',
          owner: 0,
          units: [{ kind: UnitKind.PRIEST, count: 1 }],
          // The specialist comes out of the Portada that was just raised, not from thin air mid-site.
          pos: { dx: CHAVIN_PORTADA.x + chavinLength(4), dz: CHAVIN_PORTADA.z },
          radius: chavinLength(6),
        },
        { type: 'objective', objectiveId: 'a3_agua', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a3_lanzon', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a3_agua',
      condition: { type: 'objective', objectiveId: 'a3_agua', state: 'completed' },
      effects: [
        { type: 'ritual', pos: { ref: 'site', dx: 0, dz: 0 } },
        {
          type: 'dialogue',
          text: 'El agua se detiene en el canal mientras dura la reunión. Los canales servían sobre todo para drenar las lluvias, y se ha propuesto un uso ritual: el juego lo representa con esta secuencia, sin inventar una ceremonia concreta.',
        },
        { type: 'objective', objectiveId: 'a3_agua_abrir', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a3_agua_abrir',
      condition: { type: 'objective', objectiveId: 'a3_agua_abrir', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'El agua vuelve a correr. La compuerta queda abierta: el drenaje protege las estructuras.',
        },
      ],
    },
    {
      id: 't_a3_lanzon',
      condition: { type: 'objective', objectiveId: 'a3_lanzon', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'El Lanzón está empotrado en su cámara de la galería, no es una estela exenta. No conocemos los cargos ni los nombres de quienes lo servían: el especialista es una abstracción del juego.',
        },
        { type: 'objective', objectiveId: 'a3_gran_peregrinacion', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a3_gran_peregrinacion',
      condition: { type: 'objective', objectiveId: 'a3_gran_peregrinacion', state: 'completed' },
      effects: [
        {
          type: 'act',
          kicker: 'Acto IV · El apogeo',
          title: 'El centro en uso',
          image: 'media/chavin/intro-declive.webp',
          text: 'Llegan visitantes de otras regiones con bienes de larga distancia; los pututos suenan en las reuniones y los especialistas rituales sostienen la vida ceremonial. Alrededor viven ya cientos de familias; en el juego, unas pocas las representan.',
        },
      ],
    },
    {
      id: 't_a4_edificio_a',
      condition: { type: 'objective', objectiveId: 'a4_edificio_a', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'apogee' },
        {
          type: 'dialogue',
          text: 'El Edificio A y sus terrazas completan el conjunto. La comunidad se reúne para el toque de pututos y prepara el intercambio.',
        },
        { type: 'objective', objectiveId: 'a4_pututos', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a4_mercado', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a4_patios', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a4_mercado',
      condition: { type: 'objective', objectiveId: 'a4_mercado', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Las ramadas de intercambio están listas. Los visitantes tienen dónde tender sus mantas y dejan más bienes.',
        },
        { type: 'objective', objectiveId: 'a4_feria', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a4_pututos',
      condition: { type: 'objective', objectiveId: 'a4_pututos', state: 'completed' },
      effects: [
        { type: 'ritual', pos: { ref: 'site', dx: 0, dz: 0 }, sound: 'pututu' },
        {
          type: 'dialogue',
          text: 'El sonido de los pututos de caracola cruza la plaza. Las conchas de Strombus están documentadas en el sitio; el toque es una abstracción sonora del juego, no una ceremonia concreta.',
        },
        { type: 'objective', objectiveId: 'a4_ofrenda', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a4_recorrido', state: 'activate', announce: true },
        // The final works wait for the city at its height, never for the optional tour.
        { type: 'objective', objectiveId: 'a4_mantenimiento', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a4_feria',
      condition: { type: 'objective', objectiveId: 'a4_feria', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Llegan bienes de lejos, como las conchas Spondylus y Strombus del mar cálido del norte, obsidiana de Quispisisa, en la sierra centro-sur, y cerámica de otras regiones, parte de ella hallada en la Galería de las Ofrendas. No hay un mercado ni una feria atestiguados: la forma del intercambio es una abstracción del juego.',
        },
      ],
    },
    {
      id: 't_a4_ofrenda',
      condition: { type: 'objective', objectiveId: 'a4_ofrenda', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'La ofrenda queda en el templo. En el patio de La Banda se hallaron cuentas, tubos y cucharas de hueso a medio hacer; que fueran para el templo es una interpretación de quienes lo excavaron.',
        },
      ],
    },
    {
      id: 't_a4_recorrido',
      condition: { type: 'objective', objectiveId: 'a4_recorrido', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Hemos recorrido el centro. Plazas, galerías, portada y templos están en pie. Falta la última etapa: los muros de apoyo que sostienen lo construido.',
        },
      ],
    },
    {
      id: 't_a4_mantenimiento',
      condition: { type: 'objective', objectiveId: 'a4_mantenimiento', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'support' },
        {
          type: 'dialogue',
          text: 'La última etapa añade muros de apoyo que refuerzan y sostienen lo construido. Después, la comunidad se reúne una última vez.',
        },
        { type: 'objective', objectiveId: 'a4_cierre', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a4_cierre',
      condition: { type: 'objective', objectiveId: 'a4_cierre', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'decline' },
        {
          type: 'dialogue',
          text: 'El centro deja de convocar peregrinos y las obras se detienen. La comunidad sigue en el valle; hacia 500–400 a.C. la función ceremonial de Chavín se apaga y su influencia se fragmenta. No hay guerra ni destrucción documentada en este final.',
        },
      ],
    },
    {
      id: 't_cronologia',
      condition: { type: 'time', seconds: 300 },
      effects: [
        {
          type: 'dialogue',
          text: 'Los arqueólogos debaten la cronología. Rick propone el inicio monumental antes de 1200 a.C.; Burger, hacia 950 a.C. Ambos sitúan el final de la función ceremonial hacia 500–400 a.C. La secuencia del juego es una síntesis divulgativa.',
        },
      ],
    },
  ],
};
