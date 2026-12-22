import { Era, CivId, HistoricalPeriod, UnitKind, BuildingKind } from '../../../core/types';
import type { MissionDef } from '../../types';
import { YAHUAR_MAP_SIZE, chancaLength, yahuarLength, yahuarPoint } from '../../../model/defs/chancaSite';
import {
  YAHUAR_CARMENCA,
  YAHUAR_INTICANCHA_GATE,
  YAHUAR_PIRCA_NODES,
  YAHUAR_PIRCA_NODE_RADIUS,
} from '../../../model/defs/yahuarCusco';

// The field is sampled mirrored east-west (`chancaPoint`, `CHANCA_SITE_HEIGHTMAP`): the Chancas came from the
// west and north-west (Sarmiento ch. XXVI: Ichupampa, five leagues west of Cusco; Cieza, Señorío ch. XLV: by
// Vilcaconga onto Carmenca, over the city's north-west), so Cusco sits south-east and their camp north-west.
/** Cusco and the player's base, the pampa between the armies and the Chanca camp's terrace (normalized). */
const CHANCA_CUSCO = { x: 0.64, z: 0.62 } as const;
const CHANCA_PAMPA = { x: 0.5, z: 0.5 } as const;
/** The Chanca camp, standing in for Ichupampa (normalized); its centre is tagged `centro_chanca`. */
const CHANCA_HEIGHTS = { x: 0.2975, z: 0.38 } as const;
const CHANCA_CITY = CHANCA_HEIGHTS;
const CHANCA_CAMP_WORLD = { x: CHANCA_HEIGHTS.x * YAHUAR_MAP_SIZE, z: CHANCA_HEIGHTS.z * YAHUAR_MAP_SIZE };
// The three columns' entries off the player's base: Carmenca (north-west), the Apurímac road (west) and the
// Chocos-chacona side (south-west; Sarmiento: «in four directions»).
const CHANCA_WAVE_CARMENCA = {
  ref: 'player' as const,
  dx: -yahuarLength(chancaLength(34)),
  dz: -yahuarLength(chancaLength(20)),
};
const CHANCA_WAVE_WEST = {
  ref: 'player' as const,
  dx: -yahuarLength(chancaLength(40)),
  dz: yahuarLength(chancaLength(4)),
};
const CHANCA_WAVE_SOUTH = {
  ref: 'player' as const,
  dx: -yahuarLength(chancaLength(26)),
  dz: yahuarLength(chancaLength(20)),
};
/**
 * What each column marches on: the Carmenca works, the west pucará and the south-west one. Each point sits
 * clear of the fortress footprint and of the column's entry, so a wave never lands inside the ring it attacks.
 */
const TARGET_CARMENCA = { x: YAHUAR_CARMENCA.x + 10, z: YAHUAR_CARMENCA.z + 10 };
const TARGET_WEST = { x: 173, z: 206 };
const TARGET_SOUTH = { x: 180, z: 233 };
/** A world point as a mission point: no reference means absolute. */
const point = (p: { x: number; z: number }) => ({ dx: p.x, dz: p.z });
/** The hills east of the city, where the onlookers came down from. */
const ALLIES_HILLS = { dx: yahuarLength(226), dz: yahuarLength(128) };
/** The Carmenca works and the House of the Sun's gateway, in world metres (`yahuarCusco.ts`). */
const CARMENCA = { dx: YAHUAR_CARMENCA.x, dz: YAHUAR_CARMENCA.z };
const INTICANCHA_GATE = { dx: YAHUAR_INTICANCHA_GATE.x, dz: YAHUAR_INTICANCHA_GATE.z };
/** The staging height on the road to Ichupampa, and the route the defeated take towards Andahuaylas. */
const YAHUAR_MARCHA = { dx: 150, dz: 160 };
const YAHUAR_ANDAHUAYLAS = { dx: 35.2, dz: 141.6 };
/** The stone depot of the works, on the plaza's east edge, and the court before the House of the Sun. */
const YAHUAR_DEPOT = { dx: 226, dz: 212 };
const YAHUAR_COURT = { dx: 228, dz: 192 };
/**
 * The Killke town's quarters round the pampa (`yahuarCusco.ts`): Carmenca's spur, the upper town to the north, the kanchas north and
 * south of the Inticancha with the masons' yard, the southern edge and the storehouses up the eastern slope.
 * Trees, stone and the player's buildings keep off them. World metres, normalised to the map.
 */
const townKeepout = (x: number, z: number, rx: number, rz: number) => ({
  x: x / YAHUAR_MAP_SIZE,
  z: z / YAHUAR_MAP_SIZE,
  rx: rx / YAHUAR_MAP_SIZE,
  rz: rz / YAHUAR_MAP_SIZE,
});
const TOWN_KEEPOUTS = [
  townKeepout(172.5, 137.5, 22.5, 22),
  townKeepout(216, 160, 19.5, 11),
  townKeepout(258, 155, 19, 11),
  townKeepout(258, 214.5, 19, 11),
  townKeepout(216, 246, 19.5, 11),
  townKeepout(294, 211.5, 4.5, 15),
];
/**
 * Open ground no tree or outcrop is scattered on: the plaza (Huacaypata) round the opening base and the pampa
 * west and south of it, where the columns fight. The stone is cut up the hill (`quarries`).
 */
const OPEN_GROUND = [townKeepout(211, 206, 25, 26), townKeepout(153, 213, 33, 27)];
/** The player's seat on the plaza, in world metres (`CHANCA_CUSCO` on the 320 m map). */
const YAHUAR_SEAT = { x: CHANCA_CUSCO.x * YAHUAR_MAP_SIZE, z: CHANCA_CUSCO.z * YAHUAR_MAP_SIZE };
/**
 * The four pucarás on the plaza's rim, in world metres: two on the northern rim under the upper town (outside the
 * Carmenca ring the pircas go in), and west and south-west over the pampa. None stands on the plaza itself.
 */
const PLAZA_PUCARAS = [
  { x: 197, z: 178 },
  { x: 181, z: 206 },
  { x: 188, z: 231 },
  { x: 221, z: 177 },
];
/**
 * The Chanca columns fight as an Andean host (`waveFormation.ts`): the slingers open the battle as a screen
 * ahead of the club-and-mace mass, which holds behind them and then closes (Cobo, lib. XIV; Sarmiento
 * ch. XXVII). The three columns play different beats: the barrage at Carmenca, a flanking wing on the west
 * road and a charge from the south-west.
 */
const CHANCA_ASSAULT = { kind: 'barrage' as const, seconds: 15, standoff: 30 };
const CHANCA_FLANK = { kind: 'flank' as const, seconds: 10, standoff: 26, share: 0.4, reach: 16 };
const CHANCA_VOLLEY = { kind: 'volley' as const, seconds: 8, standoff: 18 };
/** The Inticancha's works: the crew eats from the depot while it lays the stored stone and wood. */
const YAHUAR_WORK_TURN_TIME = 25;
const YAHUAR_CREW_FOOD = 1.5;
/** The materials all three work turns consume, in the depot before the works start. */
const YAHUAR_WORKS_STOCK = { stone: 300, wood: 80, food: 150 } as const;
function yahuarWorkTurn(materials: { stone: number; wood: number }) {
  return {
    time: YAHUAR_WORK_TURN_TIME,
    consume: {
      resource: 'food' as const,
      perSecond: YAHUAR_CREW_FOOD,
      store: BuildingKind.MILL,
      materials,
    },
  } as const;
}

/** A normalized layout point, or an offset from the player's base, in world metres for the cinema map. */
const world = (p: { x: number; z: number }) => ({ x: p.x * YAHUAR_MAP_SIZE, z: p.z * YAHUAR_MAP_SIZE });
const fromCusco = (p: { dx: number; dz: number }) => ({
  x: CHANCA_CUSCO.x * YAHUAR_MAP_SIZE + p.dx,
  z: CHANCA_CUSCO.z * YAHUAR_MAP_SIZE + p.dz,
});

export const m5YahuarPampa: MissionDef = {
  id: 'm5_yahuar_pampa',
  commanders: ['cusi_yupanqui', 'asto_huaraca'],
  commanderNotes: { asto_huaraca: 'Mando chanca · en el campamento de Ichupampa' },
  title: 'Yahuar Pampa',
  subtitle: 'Cusco · c. 1438 (cronología tradicional)',
  history:
    'Hacia 1438, según la cronología tradicional, los chancas de Andahuaylas, guiados por los sinchis Asto Huaraca y Tomay Huaraca y con la imagen de su fundador Uscovilca, marchan sobre el Cusco. El inca Viracocha y su heredero Urco huyen; el príncipe Cusi Yupanqui organiza la defensa.\n' +
    'Resiste el asalto al Cusco y lleva la guerra a su campamento de Ichupampa. De esta victoria nacerá el Tahuantinsuyo.',
  victory:
    'Cusi Yupanqui vence a los chancas, primero ante el Cusco y luego en Ichupampa, y asume el poder como Pachacútec, el que transforma el mundo. La casa del Sol se levanta de nuevo y comienza el imperio.',
  defeat: 'El Cusco cae ante los chancas y el imperio no llega a nacer.',
  period: HistoricalPeriod.LATE_HORIZON,
  tutorial: true,
  modelMission: true,
  narrator: 'Cusi Yupanqui',
  // Played as a letterboxed film: two in-engine stills and a campaign map drawn from this terrain. The columns
  // on the map enter where the mission's waves spawn and march on the access each one attacks. The intro states
  // the siege, not its outcome: the counterattack and Pachacútec belong to the act cards and the epilogue.
  introStyle: 'cinema',
  intro: [
    {
      kicker: 'Cusco · c. 1438',
      title: 'La amenaza chanca',
      text: 'Los chancas, guiados por los sinchis Asto Huaraca y Tomay Huaraca y con la imagen de su fundador Uscovilca, marchan sobre el Cusco. El inca Viracocha y su heredero huyen; el príncipe Cusi Yupanqui organiza la defensa.',
      seconds: 13,
      source: 'docs/historia/campanas/yahuar_pampa.md',
      image: 'media/chanca/cine-cusco.webp',
      motion: 'push',
    },
    {
      kicker: 'Yahuar Pampa',
      title: 'La pampa de sangre',
      text: 'Desde su campamento de Ichupampa, a cinco leguas del Cusco en la geografía real y acercado aquí para poder jugarlo, las columnas chancas avanzan por Carmenca, por el oeste y por Chocos-chacona. Cusi resiste con los cusqueños y sus aliados; de esta defensa nace la tradición de los pururaucas.',
      seconds: 18,
      source: 'docs/historia/campanas/yahuar_pampa.md',
      map: {
        // From the Chanca camp in the west to the Cusco pucarás.
        view: { ...yahuarPoint({ x: 34, z: 56 }), size: yahuarLength(156) },
        marks: [
          { ...world(CHANCA_CUSCO), label: 'Cusco', side: 'place' },
          { ...world(CHANCA_PAMPA), label: 'Llano de Carmenca', side: 'place' },
          { ...world(CHANCA_HEIGHTS), label: 'Campamento de Ichupampa', side: 'place' },
          {
            ...fromCusco({ dx: chancaLength(8), dz: chancaLength(8) }),
            label: 'Cusi Yupanqui',
            side: 'player',
            delay: 0.6,
          },
          { ...world(CHANCA_CITY), label: 'Asto Huaraca', side: 'enemy', delay: 1 },
        ],
        routes: [
          {
            side: 'enemy',
            label: 'Por Carmenca',
            points: [fromCusco(CHANCA_WAVE_CARMENCA), TARGET_CARMENCA],
            delay: 1.8,
          },
          {
            side: 'enemy',
            label: 'Por el oeste',
            points: [fromCusco(CHANCA_WAVE_WEST), TARGET_WEST],
            delay: 4.4,
          },
          {
            side: 'enemy',
            label: 'Por Chocos-chacona',
            points: [fromCusco(CHANCA_WAVE_SOUTH), TARGET_SOUTH],
            delay: 6.6,
          },
        ],
      },
    },
    {
      kicker: 'Tu mando',
      title: 'Defiende el Cusco',
      text: 'Cusi Yupanqui manda la defensa desde la plaza. Cubre los accesos de Carmenca con pircas, deja una puerta para maniobrar, resiste las columnas chancas y mantén con vida al príncipe: sin él, la defensa se deshace.',
      seconds: 12,
      source: 'docs/historia/campanas/yahuar_pampa.md',
      image: 'media/chanca/cine-defensa.webp',
      motion: 'pan-right',
    },
  ],
  epilogueImage: 'media/chanca/intro-epilogo.webp',
  playerCiv: CivId.INCA,
  enemyCiv: CivId.CHANCA,
  region: 'high_andes',
  map: { seed: 1438, type: 'andes', size: YAHUAR_MAP_SIZE },
  // The 320 m pilot keeps the model-mission crossing band: 320 m / (2.4 m/s × 0.9) ≈ 2:28. The pampa gains
  // room, not walking time.
  unitSpeedScale: 0.9,
  layout: {
    labels: [
      { text: 'Cusco', x: CHANCA_CUSCO.x, z: CHANCA_CUSCO.z, kind: 'settlement' },
      { text: 'Llano de Carmenca', x: CHANCA_PAMPA.x, z: CHANCA_PAMPA.z, kind: 'region' },
      { text: 'Campamento de Ichupampa', x: CHANCA_HEIGHTS.x, z: CHANCA_HEIGHTS.z, kind: 'region' },
      {
        text: 'Camino a Andahuaylas',
        x: YAHUAR_ANDAHUAYLAS.dx / YAHUAR_MAP_SIZE,
        z: YAHUAR_ANDAHUAYLAS.dz / YAHUAR_MAP_SIZE,
        kind: 'region',
      },
    ],
    base: { x: CHANCA_CUSCO.x, z: CHANCA_CUSCO.z },
    enemyBase: { x: CHANCA_CITY.x, z: CHANCA_CITY.z },
    // The roads the armies and the stone use: the Carmenca approach, the Ichupampa road (compressed: five
    // leagues in the sources), the retreat towards Andahuaylas and the southern approach.
    roads: [
      { from: { ref: 'player', dx: 0, dz: 0 }, to: CARMENCA, width: 4 },
      {
        from: CARMENCA,
        to: { dx: CHANCA_CAMP_WORLD.x + 11, dz: CHANCA_CAMP_WORLD.z },
        width: 3.5,
        stonePath: true,
      },
      {
        from: { dx: CHANCA_CAMP_WORLD.x - 12, dz: CHANCA_CAMP_WORLD.z },
        to: YAHUAR_ANDAHUAYLAS,
        width: 3.5,
        stonePath: true,
      },
      { from: CHANCA_WAVE_SOUTH, to: { ref: 'player', dx: 0, dz: 0 }, width: 3 },
    ],
    site: {
      id: 'chanca_site',
      y: 5,
      focus: { x: CHANCA_HEIGHTS.x, z: CHANCA_HEIGHTS.z },
      // The camp, the House of the Sun's terrace, the Carmenca works and the town stay clear of trees and buildings.
      keepout: [
        { x: CHANCA_HEIGHTS.x, z: CHANCA_HEIGHTS.z, rx: 0.1, rz: 0.09 },
        { x: 0.8, z: 0.6, rx: 0.075, rz: 0.08 },
        { x: 0.543, z: 0.555, rx: 0.05, rz: 0.05 },
        ...TOWN_KEEPOUTS,
        ...OPEN_GROUND,
      ],
      buildKeepout: [
        { x: CHANCA_HEIGHTS.x, z: CHANCA_HEIGHTS.z, rx: 0.11, rz: 0.1 },
        { x: 0.8, z: 0.6, rx: 0.075, rz: 0.08 },
        // The Carmenca approach stays open to building: the player's pircas go there (Act I).
        ...TOWN_KEEPOUTS,
      ],
    },
    // The stone is cut on Sacsayhuamán's flank, over the city, as Cusco's builders did; the scatter leaves the
    // plaza open, so the pircas' and the House of the Sun's stone is carried down the hill.
    quarries: [
      { x: 250 / YAHUAR_MAP_SIZE, z: 122 / YAHUAR_MAP_SIZE, amount: 500 },
      { x: 272 / YAHUAR_MAP_SIZE, z: 136 / YAHUAR_MAP_SIZE, amount: 500 },
    ],
    terrain: {
      flats: [
        { name: 'Pampa de Yahuar', x: CHANCA_CUSCO.x, z: CHANCA_CUSCO.z, rx: 0.15, rz: 0.12 },
        { name: 'Alturas del Cusco', x: CHANCA_HEIGHTS.x, z: CHANCA_HEIGHTS.z, rx: 0.12, rz: 0.1 },
      ],
    },
  },
  mapOverrides: {
    culturalLandscape: null,
    // The Cusco pampa is high puna: the andes kit replaces the generic broadleaf/conifer mix with molle,
    // riverbank willow and an ichu ground cover. Density stays low so the battle line reads.
    vegetationKit: 'andes',
    vegetation: {
      density: 0.08,
      groundCover: 0.08,
      groundCoverWeights: { grass: 0, ichu: 1.6, pebble: 0, gravel: 0 },
      variants: { molle: 0.6, sauce: 0.4, broad: 0, needle: 0 },
    },
  },
  atmosphere: { fogDensity: 0.0012, sunWarmth: 0.94, skyTint: '#c9cdd2' },
  timeOfDay: 'morning',
  startingEra: Era.TAHUANTINSUYO,
  // Little stone in store: the pircas and, years later, the House of the Sun are quarried by hand.
  startingResources: { food: 500, wood: 350, silver: 150, stone: 20 },
  start: {
    enemyOpeningUnits: false,
    // The pucarás stand on the plaza's rim, over the western approaches the columns come by, and the
    // Huacaypata between them stays open ground (`openPlaza`).
    buildings: PLAZA_PUCARAS.map((p) => ({
      kind: BuildingKind.FORTRESS,
      dx: p.x - YAHUAR_SEAT.x,
      dz: p.z - YAHUAR_SEAT.z,
    })),
    units: [
      { kind: UnitKind.INCA_WARRIOR, dx: chancaLength(8), dz: chancaLength(8), tag: 'cusi_yupanqui', count: 1 },
      { kind: UnitKind.SOLDIER, dx: chancaLength(6), dz: chancaLength(10), count: 12 },
      { kind: UnitKind.INCA_SLINGER, dx: chancaLength(10), dz: chancaLength(10), count: 8 },
      // The townspeople who stayed: they bring the stone for the Carmenca pircas.
      { kind: UnitKind.WORKER, dx: -chancaLength(4), dz: -chancaLength(2), count: 5 },
    ],
  },
  mark: [
    { tag: 'cusco', kind: BuildingKind.CENTER, owner: 0 },
    { tag: 'centro_chanca', kind: BuildingKind.CENTER, owner: 1 },
  ],
  // The Chanca host is a marching army: its camp and a scripted city garrison, no peasant economy.
  // A field battle: the garrison opens at the centre and the host keeps the AI's own attacks, which can
  // pull it and the columns toward the player's base after their authored move.
  // The authored columns carry the offensive (`attacks: false`): the Act I works are not raided before the
  // assault, and the integrated Chancas stay quiet through the rebuild.
  enemy: { active: true, difficulty: 'hard', aggression: 1.3, economy: false, attacks: false },
  // The Inca line is melee and slings: no bow (RIFLEMAN) and no market economy in the Cusco defence.
  allowedUnits: [
    UnitKind.WORKER,
    UnitKind.SOLDIER,
    UnitKind.INCA_WARRIOR,
    UnitKind.INCA_SLINGER,
    UnitKind.SCOUT,
    UnitKind.COMMISSAR,
  ],
  allowedBuildings: [
    BuildingKind.HOUSE,
    BuildingKind.FARM,
    BuildingKind.MILL,
    BuildingKind.SAWMILL,
    BuildingKind.SMELTER,
    BuildingKind.REFINERY,
    BuildingKind.BARRACKS,
    BuildingKind.ARSENAL,
    BuildingKind.WALL,
    BuildingKind.GATE,
    BuildingKind.TOWER,
    BuildingKind.FORTRESS,
    BuildingKind.INSTITUTE,
  ],
  allowedTechs: ['irrigation_canal', 'andean_loom', 'quipus_watchers', 'amauta_words', 'swift_chasquis'],
  // The pircas are piled up by the workers, not dropped in place like the generic wall segments.
  labouredBuildings: [BuildingKind.WALL, BuildingKind.GATE],
  // The seat stands on the Huacaypata, the town's open ground: no plots or household props round it.
  openPlaza: true,
  // A low fieldstone parapet, not the generic crenellated wall.
  buildingModels: { [BuildingKind.WALL]: { type: 'pirca' }, [BuildingKind.FARM]: { type: 'anden' } },
  // The silver slot is prestige goods (cumbi cloth and metal), never coin; the seat on the Huacaypata is no colonial
  // «Plaza Mayor».
  resourceNames: { silver: 'Bienes de prestigio' },
  resourceIcons: { silver: '🧶' },
  buildingNames: {
    [BuildingKind.CENTER]: 'Sede del Inca',
    [BuildingKind.SMELTER]: 'Taller de metal',
    [BuildingKind.WALL]: 'Pirca',
    [BuildingKind.GATE]: 'Puerta de pirca',
    [BuildingKind.FORTRESS]: 'Pucará',
    [BuildingKind.ARSENAL]: 'Casa de armas',
    [BuildingKind.FARM]: 'Andén',
    [BuildingKind.MILL]: 'Depósito de la obra',
  },
  // Act IV stockpiles stone, wood and food "in the depot", so the depot takes all three. As a plain troje it took
  // food only: a player whose centre fell to the Chanca assault had nowhere to unload stone, and the crew stood
  // at the quarry with full loads for good.
  buildingDropTypes: {
    [BuildingKind.MILL]: ['food', 'wood', 'stone'],
  },
  objectives: [
    // --- Act I: el Cusco abandonado (Sarmiento ch. XXVII; Cieza, Señorío ch. XLV) ---
    {
      // Walk the Carmenca spur first: the player sees the approach before choosing where the line goes.
      id: 'a1_carmenca',
      kind: 'reach',
      pos: CARMENCA,
      radius: 14,
      title: 'Acto I · Reconoce la entrada de Carmenca',
    },
    {
      // The townspeople quarry the stone and pile up the pircas themselves, post by post, where the player
      // chooses: across the Carmenca approach, leaving the gate gap to sally through (Cieza, Señorío ch. XLV).
      id: 'a1_pircas',
      kind: 'network',
      buildingKind: BuildingKind.WALL,
      nodes: YAHUAR_PIRCA_NODES.map((p) => ({ dx: p.x, dz: p.z })),
      count: YAHUAR_PIRCA_NODES.length,
      radius: YAHUAR_PIRCA_NODE_RADIUS,
      hidden: true,
      requires: 'a1_carmenca',
      title: `Acto I · Cubre los ${YAHUAR_PIRCA_NODES.length} accesos marcados con pircas`,
    },
    {
      // A gap in the line with a gate: the Cusco forces sally and fall back in order.
      id: 'a1_acceso',
      kind: 'build',
      buildingKind: BuildingKind.GATE,
      count: 1,
      pos: CARMENCA,
      radius: 10,
      hidden: true,
      requires: 'a1_pircas',
      title: 'Acto I · Deja un acceso controlado: levanta una puerta en el hueco de la línea',
    },
    {
      id: 'a1_inticancha',
      kind: 'inspect',
      heritageIds: ['cusco_inticancha'],
      optional: true,
      title: 'Acto I · Visita la Inticancha, la casa del Sol',
    },
    { id: 'obj_cusi', kind: 'protect', entityTag: 'cusi_yupanqui', title: 'Mantén con vida a Cusi Yupanqui' },
    // --- Act II: por cuatro partes (Sarmiento ch. XXVII) ---
    {
      id: 'obj_defend',
      kind: 'defend',
      entityTag: 'cusco',
      time: 60,
      hidden: true,
      requires: 'a1_acceso',
      title: 'Acto II · Resiste la primera columna chanca en Carmenca',
    },
    {
      id: 'a2_oeste',
      kind: 'defend',
      entityTag: 'cusco',
      time: 45,
      hidden: true,
      requires: 'obj_defend',
      title: 'Acto II · Sostén el pucará del oeste contra la segunda columna',
    },
    {
      id: 'a2_cerros',
      kind: 'hold',
      pos: CARMENCA,
      radius: 14,
      time: 15,
      minUnits: 3,
      clearEnemies: true,
      clearRadius: 20,
      hidden: true,
      requires: 'a2_oeste',
      title: 'Acto II · Con los aliados de los cerros, recupera y sostén Carmenca',
    },
    // --- Act III: Ichupampa (Sarmiento ch. XXVIII) ---
    {
      id: 'a3_marcha',
      kind: 'reach',
      pos: YAHUAR_MARCHA,
      radius: 14,
      hidden: true,
      requires: 'a2_cerros',
      title: 'Acto III · Marcha con el ejército a las alturas frente a Ichupampa',
    },
    {
      id: 'a3_reconocer',
      kind: 'inspect',
      heritageIds: ['chanca_pucara'],
      inspectRadius: 14,
      optional: true,
      hidden: true,
      requires: 'a3_marcha',
      title: 'Acto III · Reconoce el campamento chanca antes de asaltarlo',
    },
    {
      id: 'obj_kill',
      kind: 'destroy',
      entityTag: 'centro_chanca',
      hidden: true,
      requires: 'a3_marcha',
      title: 'Acto III · Vence al ejército chanca en Ichupampa y toma su campamento',
    },
    {
      id: 'a3_ruta',
      kind: 'reach',
      pos: YAHUAR_ANDAHUAYLAS,
      radius: 10,
      hidden: true,
      requires: 'obj_kill',
      title: 'Acto III · Abre la ruta hacia Andahuaylas: los vencidos se repliegan',
    },
    // --- Act IV: Pachacútec rehace la casa del Sol (Sarmiento chs. XXX–XXXI) ---
    {
      // The old Inticancha is taken down before the new House of the Sun goes up on its ground.
      id: 'a4_desmonte',
      kind: 'hold',
      pos: INTICANCHA_GATE,
      radius: 10,
      unitKind: UnitKind.WORKER,
      time: 20,
      afterPhase: 'desmonte',
      hidden: true,
      requires: 'a3_ruta',
      title: 'Acto IV · Desmonta la vieja Inticancha: mantén obreros ante su puerta',
    },
    {
      id: 'a4_deposito',
      kind: 'build',
      buildingKind: BuildingKind.MILL,
      count: 1,
      pos: YAHUAR_DEPOT,
      radius: 12,
      hidden: true,
      requires: 'a4_desmonte',
      title: 'Acto IV · Levanta el depósito de la obra: la piedra se acopia allí',
    },
    {
      id: 'a4_acopio',
      kind: 'gather',
      stockpile: YAHUAR_WORKS_STOCK,
      pos: YAHUAR_DEPOT,
      radius: 16,
      hidden: true,
      requires: 'a4_deposito',
      title: 'Acto IV · Acumula en el depósito la piedra, la madera y la comida de la obra',
    },
    {
      id: 'a4_muros',
      kind: 'hold',
      pos: INTICANCHA_GATE,
      radius: 10,
      unitKind: UnitKind.WORKER,
      ...yahuarWorkTurn({ stone: 120, wood: 30 }),
      afterPhase: 'muros',
      raisesPhase: 'muros',
      awaitsCall: true,
      startsAt: { heritageId: 'cusco_inticancha', label: '🏗️ Iniciar la casa del Sol' },
      hidden: true,
      requires: 'a4_acopio',
      title: 'Acto IV · Levanta los muros del recinto sobre la planta antigua',
    },
    {
      id: 'a4_recintos',
      kind: 'hold',
      pos: INTICANCHA_GATE,
      radius: 10,
      unitKind: UnitKind.WORKER,
      ...yahuarWorkTurn({ stone: 100, wood: 30 }),
      afterPhase: 'recintos',
      raisesPhase: 'recintos',
      hidden: true,
      requires: 'a4_muros',
      title: 'Acto IV · Levanta los recintos y las salas de la casa del Sol',
    },
    {
      id: 'a4_casa',
      kind: 'hold',
      pos: INTICANCHA_GATE,
      radius: 10,
      unitKind: UnitKind.WORKER,
      ...yahuarWorkTurn({ stone: 80, wood: 20 }),
      afterPhase: 'coricancha',
      raisesPhase: 'coricancha',
      hidden: true,
      requires: 'a4_recintos',
      title: 'Acto IV · Termina la Casa del Sol con los muros ajustados',
    },
    {
      id: 'a4_recorrido',
      kind: 'inspect',
      heritageIds: ['cusco_inticancha', 'chanca_pucara'],
      optional: true,
      hidden: true,
      requires: 'a3_ruta',
      title: 'Acto IV · Recorre la casa del Sol y el viejo pucará chanca',
    },
    {
      id: 'a4_plaza',
      kind: 'hold',
      pos: YAHUAR_COURT,
      radius: 12,
      time: 15,
      minUnits: 4,
      hidden: true,
      requires: 'a4_casa',
      title: 'Acto IV · Reúne a la ciudad en el patio de la casa del Sol',
    },
  ],
  triggers: [
    {
      // The Chanca centre is not empty: with no peasant economy the host still garrisons it, holding its post.
      id: 't_guarnicion',
      condition: { type: 'time', seconds: 0.5 },
      effects: [
        {
          type: 'reinforce',
          owner: 1,
          // The sinchis' own guard: the Chanca warriors, whose long lances Sarmiento names (ch. XXVIII).
          units: [
            { kind: UnitKind.CHANCA_WARRIOR, count: 4 },
            { kind: UnitKind.SOLDIER, count: 4 },
            { kind: UnitKind.MUSKETEER, count: 3 },
          ],
          pos: { dx: CHANCA_CITY.x * YAHUAR_MAP_SIZE, dz: CHANCA_CITY.z * YAHUAR_MAP_SIZE },
          radius: chancaLength(4),
          objective: 'position',
          formation: 'host',
          tactic: { kind: 'hold_works' },
          facing: { ref: 'player', dx: 0, dz: 0 },
        },
      ],
    },
    {
      id: 't_acto_1',
      condition: { type: 'time', seconds: 12 },
      effects: [
        {
          type: 'dialogue',
          text: 'El inca Viracocha se ha ido a Chita con Urco. Los que quedamos cerraremos Carmenca con piedra.',
        },
        { type: 'camera', pos: CARMENCA, zoom: 46, seconds: 2.5 },
      ],
    },
    {
      id: 't_carmenca',
      condition: { type: 'objective', objectiveId: 'a1_carmenca', state: 'completed' },
      effects: [
        { type: 'objective', objectiveId: 'a1_pircas', state: 'activate' },
        {
          type: 'dialogue',
          text: 'Carmenca es la puerta del noroeste. Quien la cruza baja a la plaza: cubre los puntos marcados y deja un hueco para salir.',
        },
      ],
    },
    {
      id: 't_pircas',
      condition: { type: 'objective', objectiveId: 'a1_pircas', state: 'completed' },
      effects: [
        { type: 'objective', objectiveId: 'a1_acceso', state: 'activate' },
        {
          type: 'dialogue',
          text: 'La línea está cubierta. Levanta la puerta en el hueco: tus tropas saldrán por ella y los chancas tendrán que romper la piedra.',
        },
      ],
    },
    {
      id: 't_acceso',
      condition: { type: 'objective', objectiveId: 'a1_acceso', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'defences' },
        {
          type: 'act',
          kicker: 'Acto II · Por varias partes',
          title: 'El asalto al Cusco',
          image: 'media/chanca/intro-carmenca.webp',
          text: 'Los chancas de Asto Huaraca y Tomay Huaraca llegan con la imagen de Uscovilca y atacan el Cusco por varias partes. Muchos miran desde los cerros sin decidirse: resiste, y acude a cada entrada que ceda.',
        },
        { type: 'objective', objectiveId: 'obj_defend', state: 'activate' },
        { type: 'dialogue', text: '¡Los chancas bajan por Carmenca! ¡A las pircas!' },
        {
          type: 'wave',
          owner: 1,
          // `musketeer` is the legacy ranged id: in this era, the Chanca slingers.
          units: [
            { kind: UnitKind.SOLDIER, count: 12 },
            { kind: UnitKind.MUSKETEER, count: 6 },
          ],
          spawn: CHANCA_WAVE_CARMENCA,
          pos: point(TARGET_CARMENCA),
          target: point(TARGET_CARMENCA),
          radius: chancaLength(4),
          formation: 'host',
          tactic: CHANCA_ASSAULT,
        },
      ],
    },
    {
      // The second column comes up the Apurímac road once the first assault is held.
      id: 't_oeste',
      condition: { type: 'objective', objectiveId: 'obj_defend', state: 'completed' },
      effects: [
        { type: 'objective', objectiveId: 'a2_oeste', state: 'activate' },
        {
          type: 'dialogue',
          text: '¡Otra columna sube por el oeste! Busca el pucará de la plaza.',
        },
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 10 },
            { kind: UnitKind.MUSKETEER, count: 4 },
          ],
          spawn: CHANCA_WAVE_WEST,
          pos: point(TARGET_WEST),
          target: point(TARGET_WEST),
          radius: chancaLength(4),
          formation: 'host',
          tactic: CHANCA_FLANK,
        },
        { type: 'camera', pos: { dx: PLAZA_PUCARAS[1]!.x, dz: PLAZA_PUCARAS[1]!.z }, zoom: 44, seconds: 2.5 },
      ],
    },
    {
      // Sarmiento: as the Chancas pressed, «great numbers of men» came down from the hills; the Cusco
      // tradition turned them into the pururaucas, stones become warriors. The game shows the men, and names
      // the legend as legend. The allies are the counterattack's force, not a timer's decoration.
      id: 't_cerros',
      condition: { type: 'objective', objectiveId: 'a2_oeste', state: 'completed' },
      effects: [
        { type: 'objective', objectiveId: 'a2_cerros', state: 'activate' },
        {
          type: 'reinforce',
          owner: 0,
          units: [
            { kind: UnitKind.INCA_WARRIOR, count: 12 },
            { kind: UnitKind.INCA_SLINGER, count: 6 },
          ],
          pos: ALLIES_HILLS,
          radius: chancaLength(4),
          objective: 'position',
          formation: 'host',
          facing: CARMENCA,
        },
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 12 },
            { kind: UnitKind.MUSKETEER, count: 5 },
          ],
          spawn: CHANCA_WAVE_SOUTH,
          pos: point(TARGET_SOUTH),
          target: point(TARGET_SOUTH),
          radius: chancaLength(4),
          formation: 'host',
          tactic: CHANCA_VOLLEY,
        },
        {
          type: 'dialogue',
          text: '¡Bajan de los cerros a ayudarnos! La tradición dirá que eran piedras hechas guerreros, los pururaucas.',
        },
        { type: 'camera', pos: CARMENCA, zoom: 48, seconds: 3 },
      ],
    },
    {
      id: 't_contra',
      condition: { type: 'objective', objectiveId: 'a2_cerros', state: 'completed' },
      effects: [
        {
          type: 'act',
          kicker: 'Acto III · Ichupampa',
          title: 'La segunda batalla',
          image: 'media/chanca/intro-andahuaylas.webp',
          text: 'El Cusco resiste y la imagen de Uscovilca ha quedado en sus manos. Los chancas se rehacen en Ichupampa, al oeste, y juntan más gente. Marcha sobre ellos, vence a su ejército y abre la ruta hacia Andahuaylas por donde se repliegan.',
        },
        { type: 'dialogue', text: 'El Cusco resiste. ¡Marcha al oeste, a Ichupampa!' },
        { type: 'objective', objectiveId: 'a3_marcha', state: 'activate' },
      ],
    },
    {
      id: 't_marcha',
      condition: { type: 'objective', objectiveId: 'a3_marcha', state: 'completed' },
      effects: [
        { type: 'objective', objectiveId: 'obj_kill', state: 'activate' },
        { type: 'objective', objectiveId: 'a3_reconocer', state: 'activate' },
        {
          type: 'dialogue',
          text: 'Los chancas esperan en la altura. Reconoce su posición antes de atacar.',
        },
        // The city's reserve joins the army at the height: the assault is the Inca's, not a raid.
        {
          type: 'reinforce',
          owner: 0,
          units: [
            { kind: UnitKind.INCA_WARRIOR, count: 6 },
            { kind: UnitKind.INCA_SLINGER, count: 2 },
          ],
          pos: YAHUAR_MARCHA,
          radius: chancaLength(3),
          objective: 'position',
          formation: 'host',
          facing: { dx: CHANCA_CAMP_WORLD.x, dz: CHANCA_CAMP_WORLD.z },
        },
        { type: 'camera', pos: { dx: CHANCA_CAMP_WORLD.x, dz: CHANCA_CAMP_WORLD.z }, zoom: 52, seconds: 3 },
      ],
    },
    {
      id: 't_kill',
      condition: { type: 'objective', objectiveId: 'obj_kill', state: 'completed' },
      effects: [
        { type: 'objective', objectiveId: 'a3_ruta', state: 'activate' },
        {
          type: 'dialogue',
          text: 'Asto Huaraca y Tomay Huaraca han caído, cuenta Sarmiento. Los chancas que quedan buscan la salida hacia Andahuaylas.',
        },
      ],
    },
    {
      // The documented outcome: the Chancas join the Inca as military allies, and Cusi Yupanqui takes the
      // throne as Pachacútec. The rebuild of Cusco and of the House of the Sun follows (Sarmiento chs. XXIX–XXXI).
      id: 't_ruta',
      condition: { type: 'objective', objectiveId: 'a3_ruta', state: 'completed' },
      effects: [
        { type: 'truce' },
        {
          type: 'act',
          kicker: 'Acto IV · Pachacútec',
          title: 'El que transforma el mundo',
          image: 'media/chanca/intro-coricancha.webp',
          text: 'Pasan los años. Cusi Yupanqui reina como Pachacútec y los chancas luchan ya a su lado. Rehace el Cusco con piedra labrada y vuelve a levantar la casa del Sol sobre la vieja Inticancha.',
        },
        {
          type: 'dialogue',
          text: "Los chancas vencidos deponen las armas y se integran como aliados. Empieza otra era. Llegan las cuadrillas de la mit'a para la casa del Sol.",
        },
        // Years have passed and the works are the state's: crews come by turns (mit'a), not only the townspeople
        // who carried stone to Carmenca and may have fallen in the assault (D'Altroy, The Incas, on labour duty).
        {
          type: 'reinforce',
          owner: 0,
          units: [{ kind: UnitKind.WORKER, count: 6 }],
          pos: INTICANCHA_GATE,
          radius: chancaLength(3),
          objective: 'position',
        },
        { type: 'objective', objectiveId: 'a4_desmonte', state: 'activate' },
        { type: 'objective', objectiveId: 'a4_recorrido', state: 'activate' },
        { type: 'camera', pos: INTICANCHA_GATE, zoom: 50, seconds: 2.5 },
      ],
    },
    {
      id: 't_desmonte',
      condition: { type: 'objective', objectiveId: 'a4_desmonte', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'desmonte' },
        { type: 'objective', objectiveId: 'a4_deposito', state: 'activate' },
        {
          type: 'dialogue',
          text: 'La vieja casa del Sol está desmontada. Levanta el depósito de la obra: la piedra se acopia allí y se gasta en cada fase.',
        },
      ],
    },
    {
      id: 't_deposito',
      condition: { type: 'objective', objectiveId: 'a4_deposito', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'acopio' },
        { type: 'objective', objectiveId: 'a4_acopio', state: 'activate' },
        {
          type: 'dialogue',
          text: 'El depósito está en pie. Lleva piedra de las canteras, madera y comida de los andenes.',
        },
      ],
    },
    {
      id: 't_acopio',
      condition: { type: 'objective', objectiveId: 'a4_acopio', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Los materiales están en el depósito. Abre la ficha de la Inticancha y pulsa «Iniciar la casa del Sol».',
        },
        { type: 'camera', pos: INTICANCHA_GATE, zoom: 46, seconds: 2.5 },
      ],
    },
    {
      id: 't_muros',
      condition: { type: 'objective', objectiveId: 'a4_muros', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'muros' },
        { type: 'objective', objectiveId: 'a4_recintos', state: 'activate' },
        {
          type: 'dialogue',
          text: 'Los muros del recinto se levantan sobre la planta antigua. Continúa con los recintos.',
        },
      ],
    },
    {
      id: 't_recintos',
      condition: { type: 'objective', objectiveId: 'a4_recintos', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'recintos' },
        { type: 'objective', objectiveId: 'a4_casa', state: 'activate' },
        { type: 'dialogue', text: 'Las salas se cierran. Falta la piedra fina de la Casa del Sol.' },
      ],
    },
    {
      id: 't_casa',
      condition: { type: 'objective', objectiveId: 'a4_casa', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'coricancha' },
        { type: 'objective', objectiveId: 'a4_plaza', state: 'activate' },
        {
          type: 'dialogue',
          text: 'La casa del Sol está terminada. Reúne a la ciudad en su patio: desde aquí empieza el Tahuantinsuyo.',
        },
      ],
    },
  ],
};
