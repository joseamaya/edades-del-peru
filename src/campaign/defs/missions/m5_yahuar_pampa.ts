import { Era, CivId, HistoricalPeriod, UnitKind, BuildingKind } from '../../../core/types';
import type { MissionDef, TriggerEffect } from '../../types';
import { YAHUAR_MAP_SIZE, chancaLength, yahuarLength, yahuarPoint } from '../../../model/defs/chancaSite';
import {
  YAHUAR_CARMENCA,
  YAHUAR_IMAGE,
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
/** Carmenca's slope over the pampa, where the onlookers came down from once the prince had charged. */
const ONLOOKERS_HILL = { dx: 168, dz: 168 };
/** Chocos-chacona, the way in from the south-west: where Chañan Curi Coca and her neighbours stand. */
const CHOCOS_CHACONA = { dx: 180, dz: 238 };
/** The feint from the north: Sarmiento counts four directions and names only Chocos-chacona. */
const CHANCA_WAVE_NORTH = { dx: 232, dz: 118 };
const TARGET_NORTH = { dx: 226, dz: 184 };
/** The image of Uscovilca on the pampa, and where its guard marches in from. */
const IMAGE = { dx: YAHUAR_IMAGE.x, dz: YAHUAR_IMAGE.z };
const IMAGE_GUARD_ENTRY = { dx: 100, dz: 196 };
/** The ground in front of the Carmenca line where the pits are dug (Cieza, Señorío ch. XLV). */
const CARMENCA_PITS = { dx: 164, dz: 167 };
const PITS_RADIUS = 9;
/** The Carmenca works and the House of the Sun's gateway, in world metres (`yahuarCusco.ts`). */
const CARMENCA = { dx: YAHUAR_CARMENCA.x, dz: YAHUAR_CARMENCA.z };
const INTICANCHA_GATE = { dx: YAHUAR_INTICANCHA_GATE.x, dz: YAHUAR_INTICANCHA_GATE.z };
/** The staging height on the road to Ichupampa, and the route the defeated take towards Andahuaylas. */
const YAHUAR_MARCHA = { dx: 136, dz: 208 };
/**
 * Ichupampa: the open grass west of the pampa, where the second battle is fought in the field (Sarmiento, ch.
 * XXVIII: the armies «encountered, and mixed together»). Each sinchi leads his own body; the order is a game choice.
 */
const ICHUPAMPA_TOMAY = { dx: 108, dz: 222 };
const ICHUPAMPA_ASTO = { dx: 88, dz: 194 };
/** The sinchis stand behind their men, on the side away from Cusco. */
const ICHUPAMPA_TOMAY_POST = { dx: ICHUPAMPA_TOMAY.dx - 9, dz: ICHUPAMPA_TOMAY.dz + 3 };
const ICHUPAMPA_ASTO_POST = { dx: ICHUPAMPA_ASTO.dx - 10, dz: ICHUPAMPA_ASTO.dz - 2 };
const ICHUPAMPA_FIELD = { dx: 98, dz: 208 };
const ICHUPAMPA_ENTRY = { dx: 48, dz: 216 };
/** Carmenca's height over the field, from which the two bodies can be told apart. */
const ICHUPAMPA_LOOKOUT = { dx: 150, dz: 166 };
/** Where the host gathers more men (Sarmiento, ch. XXVIII), and where the beaten run. */
const CHANCA_RECRUITS = { dx: 96, dz: 146 };
const CHANCA_FLIGHT = { dx: 30, dz: 112 };
/** Viracocha's retreat in the northern hills: the chronicles do not agree on the place (Sarmiento, ch. XXVIII). */
const VIRACOCHA_CAMP = { dx: 172, dz: 100 };
const URCO_ENTRY = { dx: 158, dz: 84 };
/** A column is fighting while it stands this close to what it attacks; past it, its men have gone back to camp. */
const COLUMN_FIELD = 70;
/** Seconds the player has between the reconnaissance and the assault. */
const PREPARATION_TIME = 270;
/** The posts beside the gate are the line itself; the two outer ones are the optional reinforcement. */
const PIRCA_LINE = YAHUAR_PIRCA_NODES.slice(1, -1);
const PIRCA_WINGS = [YAHUAR_PIRCA_NODES[0]!, YAHUAR_PIRCA_NODES[YAHUAR_PIRCA_NODES.length - 1]!];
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
 * west and south of it, where the columns fight, and Ichupampa, where the two hosts meet in the open. The stone is
 * cut up the hill (`quarries`).
 */
const OPEN_GROUND = [
  townKeepout(211, 206, 25, 26),
  townKeepout(153, 213, 33, 27),
  townKeepout(ICHUPAMPA_FIELD.dx - 2, ICHUPAMPA_FIELD.dz, 28, 27),
];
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
/** The materials both work turns consume, in the depot before the works start. */
const YAHUAR_WORKS_STOCK = { stone: 240, wood: 60, food: 120 } as const;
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

/** What Act I may leave unfinished: the assault closes it, so no stale goal stays on the panel. */
const ACT_I_PREPARATIONS = [
  'a1_paso_aviso',
  'a1_pircas',
  'a1_acceso',
  'a1_hoyos',
  'a1_alas',
  'a1_tierras',
  'a1_listo',
] as const;

/** A normalized layout point, or an offset from the player's base, in world metres for the cinema map. */
const world = (p: { x: number; z: number }) => ({ x: p.x * YAHUAR_MAP_SIZE, z: p.z * YAHUAR_MAP_SIZE });
const fromCusco = (p: { dx: number; dz: number }) => ({
  x: CHANCA_CUSCO.x * YAHUAR_MAP_SIZE + p.dx,
  z: CHANCA_CUSCO.z * YAHUAR_MAP_SIZE + p.dz,
});

export const m5YahuarPampa: MissionDef = {
  id: 'm5_yahuar_pampa',
  commanders: ['cusi_yupanqui', 'chanan_curi_coca', 'asto_huaraca', 'tomay_huaraca'],
  commanderNotes: {
    asto_huaraca: 'Sinchi chanca · manda en Ichupampa',
    tomay_huaraca: 'Sinchi chanca · guarda con él la imagen de Uscovilca',
  },
  title: 'Yahuar Pampa',
  subtitle: 'Cusco · c. 1438 (cronología tradicional)',
  history:
    'Hacia 1438, según la cronología tradicional, los chancas de Andahuaylas, guiados por los sinchis Asto Huaraca y Tomay Huaraca y con la imagen de su fundador Uscovilca, marchan sobre el Cusco. El inca Viracocha y su heredero Urco huyen; el príncipe Cusi Yupanqui organiza la defensa.\n' +
    'Resiste el asalto al Cusco y vence a los sinchis en Ichupampa. De esta victoria nacerá el Tahuantinsuyo.',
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
      text: 'Desde su campamento de Ichupampa, a cinco leguas del Cusco en la geografía real y acercado aquí para poder jugarlo, las columnas chancas avanzan por Carmenca, por el oeste y por Chocos-chacona. Cusi resiste con los pocos que se quedaron; de esta defensa nace la tradición de los pururaucas.',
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
      text: 'Los chancas están a punto de llegar y no hay tiempo para todo: cierra Carmenca, cava hoyos o llama a más gente. Después, Cusi Yupanqui debe abrirse paso hasta la imagen de Uscovilca. Si el príncipe muere, la defensa se deshace.',
      seconds: 15,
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
        text: 'Ichupampa',
        x: ICHUPAMPA_FIELD.dx / YAHUAR_MAP_SIZE,
        z: ICHUPAMPA_FIELD.dz / YAHUAR_MAP_SIZE,
        kind: 'region',
      },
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
    // --- Act I: los que se quedaron (Sarmiento chs. XXVI–XXVII; Cieza, Señorío ch. XLV) ---
    {
      // Walk the Carmenca spur first: the player sees the approach before choosing where the line goes.
      id: 'a1_carmenca',
      kind: 'reach',
      pos: CARMENCA,
      radius: 14,
      title: 'Acto I · Reconoce la entrada de Carmenca',
    },
    {
      // The clock of the act: the assault comes when it runs out, ready or not. No source gives the interval.
      id: 'a1_plazo',
      kind: 'defend',
      entityTag: 'cusco',
      time: PREPARATION_TIME,
      hidden: true,
      requires: 'a1_carmenca',
      title: 'Acto I · Prepara la defensa: los chancas llegarán pronto',
    },
    {
      id: 'a1_paso_aviso',
      kind: 'wait',
      time: PREPARATION_TIME - 60,
      optional: true,
      hidden: true,
      title: 'Aviso del asalto',
    },
    {
      // The townspeople quarry the stone and pile up the pircas themselves, post by post, where the player
      // chooses: across the Carmenca approach, leaving the gate gap to sally through. Optional only for the
      // engine: a player caught by the clock fights without a line, and is not defeated for it.
      id: 'a1_pircas',
      kind: 'network',
      buildingKind: BuildingKind.WALL,
      nodes: PIRCA_LINE.map((p) => ({ dx: p.x, dz: p.z })),
      count: PIRCA_LINE.length,
      radius: YAHUAR_PIRCA_NODE_RADIUS,
      optional: true,
      hidden: true,
      requires: 'a1_carmenca',
      title: `Acto I · Cierra Carmenca: cubre los ${PIRCA_LINE.length} puntos marcados con pircas`,
      reward: 'Un muro ante los chancas; abre la puerta y las alas',
    },
    {
      // A gap in the line with a gate: the Cusco forces sally and fall back in order.
      id: 'a1_acceso',
      kind: 'build',
      buildingKind: BuildingKind.GATE,
      count: 1,
      pos: CARMENCA,
      radius: 10,
      optional: true,
      hidden: true,
      requires: 'a1_pircas',
      title: 'Acto I · Levanta una puerta en el hueco de la línea',
      reward: 'Tus tropas salen sin abrir la línea; luego puedes adelantar el asalto',
    },
    {
      // Cieza (ch. XLV): deep holes in the approaches, covered on top. Nobody is recorded falling into them.
      id: 'a1_hoyos',
      kind: 'hold',
      pos: CARMENCA_PITS,
      radius: PITS_RADIUS,
      unitKind: UnitKind.WORKER,
      minUnits: 3,
      time: 50,
      consume: { resource: 'food', perSecond: 0.6, materials: { wood: 40 } },
      optional: true,
      hidden: true,
      requires: 'a1_carmenca',
      title: 'Acto I · Cava hoyos cubiertos ante Carmenca: mantén 3 obreros en la obra',
      reward: 'Dañan a los chancas al llegar a Carmenca',
    },
    {
      id: 'a1_alas',
      kind: 'network',
      buildingKind: BuildingKind.WALL,
      nodes: PIRCA_WINGS.map((p) => ({ dx: p.x, dz: p.z })),
      count: PIRCA_WINGS.length,
      radius: YAHUAR_PIRCA_NODE_RADIUS,
      optional: true,
      hidden: true,
      requires: 'a1_pircas',
      title: 'Acto I · Alarga la línea: una pirca más en cada extremo',
      reward: 'Un muro más largo ante los chancas',
    },
    {
      // Cieza (ch. XLV): land was offered to whoever came to be a citizen of Cusco.
      id: 'a1_tierras',
      kind: 'build',
      buildingKind: BuildingKind.HOUSE,
      count: 2,
      newOnly: true,
      optional: true,
      hidden: true,
      requires: 'a1_carmenca',
      title: 'Acto I · Ofrece tierras a quien venga: levanta 2 casas',
      reward: '8 defensores: 5 guerreros y 3 honderos',
    },
    {
      // The player who is ready does not wait for the clock.
      id: 'a1_listo',
      kind: 'hold',
      pos: CARMENCA,
      radius: 14,
      leadTag: 'cusi_yupanqui',
      minUnits: 10,
      time: 8,
      optional: true,
      hidden: true,
      requires: 'a1_acceso',
      title: 'Acto I · Adelanta el asalto: reúne en Carmenca a Cusi Yupanqui y 9 más si ya estás listo',
      reward: 'El asalto empieza sin esperar el reloj',
    },
    {
      id: 'a1_inticancha',
      kind: 'inspect',
      heritageIds: ['cusco_inticancha'],
      optional: true,
      title: 'Acto I · Visita la Inticancha, la casa del Sol',
      reward: 'Solo historia: cómo era la casa del Sol',
    },
    // --- Act II: por cuatro partes (Sarmiento ch. XXVII) ---
    {
      id: 'obj_defend',
      kind: 'destroy',
      entityTag: 'columna_carmenca',
      routCounts: true,
      pos: point(TARGET_CARMENCA),
      radius: COLUMN_FIELD,
      hidden: true,
      requires: 'a1_plazo',
      title: 'Acto II · Rechaza la columna que baja por Carmenca',
    },
    { id: 'a2_paso_oeste', kind: 'wait', time: 40, hidden: true, title: 'La columna del oeste se acerca' },
    {
      id: 'a2_oeste',
      kind: 'destroy',
      entityTag: 'columna_oeste',
      routCounts: true,
      pos: point(TARGET_WEST),
      radius: COLUMN_FIELD,
      hidden: true,
      requires: 'a1_plazo',
      title: 'Acto II · Rechaza la columna del oeste, junto a su pucará',
    },
    { id: 'a2_paso_sur', kind: 'wait', time: 85, hidden: true, title: 'La columna de Chocos-chacona se acerca' },
    {
      id: 'a2_sur',
      kind: 'destroy',
      entityTag: 'columna_sur',
      routCounts: true,
      pos: point(TARGET_SOUTH),
      radius: COLUMN_FIELD,
      hidden: true,
      requires: 'a1_plazo',
      title: 'Acto II · Ayuda a Chañan Curi Coca a cerrar Chocos-chacona',
    },
    {
      id: 'a2_carga',
      kind: 'reach',
      entityTag: 'cusi_yupanqui',
      pos: IMAGE,
      radius: 26,
      hidden: true,
      requiresAll: ['obj_defend', 'a2_oeste', 'a2_sur'],
      title: 'Acto II · Carga contra la imagen de Uscovilca: lleva a Cusi Yupanqui a la pampa del oeste',
    },
    {
      id: 'a2_imagen',
      kind: 'hold',
      pos: IMAGE,
      radius: 9,
      leadTag: 'cusi_yupanqui',
      minUnits: 5,
      time: 10,
      hidden: true,
      requires: 'a2_carga',
      title: 'Acto II · Toma la imagen: Cusi Yupanqui y 4 más junto a ella',
    },
    { id: 'a2_huida', kind: 'wait', time: 12, hidden: true, title: 'Los chancas huyen' },
    // --- Act III: Ichupampa (Sarmiento ch. XXVIII) ---
    {
      id: 'a3_marcha',
      kind: 'reach',
      pos: YAHUAR_MARCHA,
      radius: 14,
      entityTag: 'cusi_yupanqui',
      hidden: true,
      requires: 'a2_imagen',
      title: 'Acto III · Reúne al ejército ante Ichupampa: Cusi Yupanqui debe ir con él',
    },
    {
      id: 'a3_reconocer',
      kind: 'reach',
      pos: ICHUPAMPA_LOOKOUT,
      radius: 10,
      optional: true,
      hidden: true,
      requires: 'a2_imagen',
      title: 'Acto III · Sube a la altura y mira dónde está cada sinchi',
      reward: 'Descubres los dos cuerpos enemigos',
    },
    {
      // Sarmiento: Tomay Huaraca was already dead when Asto Huaraca fell. Beating him first breaks one body.
      id: 'a3_tomay',
      kind: 'destroy',
      entityTag: 'tomay_huaraca',
      optional: true,
      hidden: true,
      requires: 'a3_marcha',
      title: 'Acto III · Vence antes a Tomay Huaraca',
      reward: 'Su ala huye del campo',
    },
    {
      id: 'obj_kill',
      kind: 'destroy',
      entityTag: 'asto_huaraca',
      hidden: true,
      requires: 'a3_marcha',
      title: 'Acto III · Vence a Asto Huaraca en Ichupampa',
    },
    {
      // Optional for the engine: it only times the recruits, and is closed if Asto Huaraca falls before.
      id: 'a3_paso_refuerzo',
      kind: 'wait',
      time: 45,
      optional: true,
      hidden: true,
      requires: 'a3_marcha',
      title: 'Los chancas juntan más gente',
    },
    {
      id: 'a3_ruta',
      kind: 'reach',
      pos: YAHUAR_ANDAHUAYLAS,
      radius: 14,
      hidden: true,
      requires: 'obj_kill',
      title: 'Acto III · Persigue a los vencidos por el camino de Andahuaylas',
    },
    // --- Act IV: los despojos, la borla y la casa del Sol (Sarmiento chs. XXVIII–XXXI) ---
    {
      id: 'a4_despojos',
      kind: 'reach',
      entityTag: 'cusi_yupanqui',
      pos: VIRACOCHA_CAMP,
      radius: 12,
      hidden: true,
      requires: 'a3_ruta',
      title: 'Acto IV · Lleva los despojos al inca Viracocha: Cusi Yupanqui lo busca en los cerros del norte',
    },
    {
      id: 'a4_retorno',
      kind: 'reach',
      entityTag: 'cusi_yupanqui',
      pos: INTICANCHA_GATE,
      radius: 11,
      hidden: true,
      requires: 'a4_despojos',
      title: 'Acto IV · Vuelve con Cusi Yupanqui a la casa del Sol: la retaguardia cubre el camino',
    },
    {
      id: 'a4_borla',
      kind: 'hold',
      pos: INTICANCHA_GATE,
      radius: 11,
      leadTag: 'cusi_yupanqui',
      minUnits: 4,
      time: 8,
      hidden: true,
      requires: 'a4_retorno',
      title: 'Acto IV · Cusi Yupanqui recibe la borla: reúne a 3 más con él ante la casa del Sol',
    },
    {
      id: 'a4_deposito',
      kind: 'build',
      buildingKind: BuildingKind.MILL,
      count: 1,
      pos: YAHUAR_DEPOT,
      radius: 12,
      hidden: true,
      requires: 'a4_borla',
      title: 'Acto IV · Levanta el depósito de la obra: la piedra se acopia allí',
    },
    {
      id: 'a4_acopio',
      kind: 'gather',
      stockpile: YAHUAR_WORKS_STOCK,
      pos: YAHUAR_DEPOT,
      radius: 16,
      hidden: true,
      requires: 'a4_borla',
      title: 'Acto IV · Acopia la piedra, la madera y la comida de la obra',
    },
    {
      id: 'a4_muros',
      kind: 'hold',
      pos: INTICANCHA_GATE,
      radius: 10,
      unitKind: UnitKind.WORKER,
      ...yahuarWorkTurn({ stone: 140, wood: 40 }),
      afterPhase: 'muros',
      raisesPhase: 'muros',
      awaitsCall: true,
      startsAt: { heritageId: 'cusco_inticancha', label: '🏗️ Iniciar la casa del Sol' },
      hidden: true,
      requires: 'a4_acopio',
      requiresAll: ['a4_deposito'],
      title: 'Acto IV · Levanta los muros del recinto: siguen la planta antigua',
    },
    {
      id: 'a4_recintos',
      kind: 'hold',
      pos: INTICANCHA_GATE,
      radius: 10,
      unitKind: UnitKind.WORKER,
      ...yahuarWorkTurn({ stone: 100, wood: 20 }),
      afterPhase: 'recintos',
      raisesPhase: 'recintos',
      hidden: true,
      requires: 'a4_muros',
      title: 'Acto IV · Levanta los recintos y las salas de la casa del Sol',
    },
    {
      id: 'a4_recorrido',
      kind: 'inspect',
      heritageIds: ['cusco_inticancha', 'chanca_pucara'],
      optional: true,
      hidden: true,
      requires: 'a4_borla',
      title: 'Acto IV · Recorre la casa del Sol y el viejo pucará chanca',
      reward: 'Solo historia: qué cambió con Pachacútec',
    },
    {
      // The last phase rises while the city gathers in the court: the close is not one more shift of works.
      id: 'a4_plaza',
      kind: 'hold',
      pos: YAHUAR_COURT,
      radius: 12,
      time: 15,
      minUnits: 4,
      leadTag: 'cusi_yupanqui',
      afterPhase: 'coricancha',
      raisesPhase: 'coricancha',
      hidden: true,
      requires: 'a4_recintos',
      title: 'Acto IV · Termina la casa del Sol: reúne a la ciudad con Pachacútec en el patio',
    },
    // Last on the list: the panel opens the first goal of the act, never a standing condition.
    { id: 'obj_cusi', kind: 'protect', entityTag: 'cusi_yupanqui', title: 'Mantén con vida a Cusi Yupanqui' },
    {
      // Carmenca may fall and the fight go on in the plaza; the Inca's seat may not.
      id: 'obj_sede',
      kind: 'protect',
      entityTag: 'cusco',
      hidden: true,
      requires: 'a1_plazo',
      title: 'No dejes caer la sede del Inca',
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
          text: 'El inca Viracocha se ha ido a Chita con Urco. Apu Mayta y Vicaquirao se quedan conmigo. Mirad primero Carmenca.',
        },
        { type: 'camera', pos: CARMENCA, zoom: 46, seconds: 2.5 },
      ],
    },
    {
      id: 't_carmenca',
      condition: { type: 'objective', objectiveId: 'a1_carmenca', state: 'completed' },
      effects: [
        { type: 'objective', objectiveId: 'a1_plazo', state: 'activate' },
        { type: 'objective', objectiveId: 'a1_pircas', state: 'activate' },
        { type: 'objective', objectiveId: 'a1_hoyos', state: 'activate' },
        { type: 'objective', objectiveId: 'a1_tierras', state: 'activate' },
        {
          type: 'dialogue',
          duration: 9,
          text: 'Los chancas ya vienen y no alcanzará para todo. Primero, las pircas de Carmenca. Luego elegid: cavar hoyos ante la línea o levantar casas para quien venga a ser vecino del Cusco.',
        },
      ],
    },
    {
      id: 't_pircas',
      condition: { type: 'objective', objectiveId: 'a1_pircas', state: 'completed' },
      effects: [
        { type: 'objective', objectiveId: 'a1_acceso', state: 'activate' },
        { type: 'objective', objectiveId: 'a1_alas', state: 'activate' },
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
        { type: 'objective', objectiveId: 'a1_listo', state: 'activate' },
        {
          type: 'dialogue',
          text: 'Carmenca está cerrada. Usa el tiempo que queda, o reúnenos aquí si ya quieres esperarlos.',
        },
      ],
    },
    {
      id: 't_hoyos_listos',
      condition: { type: 'objective', objectiveId: 'a1_hoyos', state: 'completed' },
      effects: [{ type: 'dialogue', text: 'Los hoyos están cavados y cubiertos. Que nadie de los nuestros los pise.' }],
    },
    {
      id: 't_tierras',
      condition: { type: 'objective', objectiveId: 'a1_tierras', state: 'completed' },
      effects: [
        {
          type: 'reinforce',
          owner: 0,
          units: [
            { kind: UnitKind.SOLDIER, count: 5 },
            { kind: UnitKind.INCA_SLINGER, count: 3 },
          ],
          pos: { ref: 'player', dx: 10, dz: 10 },
          radius: 4,
          objective: 'position',
        },
        { type: 'dialogue', text: 'Han oído la oferta y vienen a ser vecinos del Cusco. Traen sus hondas y macanas.' },
      ],
    },
    {
      id: 't_listo',
      condition: { type: 'objective', objectiveId: 'a1_listo', state: 'completed' },
      effects: [{ type: 'objective', objectiveId: 'a1_plazo', state: 'complete' }],
    },
    {
      // Halfway warning, so the clock never ends by surprise.
      id: 't_aviso',
      condition: { type: 'objective', objectiveId: 'a1_plazo', state: 'activate' },
      effects: [{ type: 'objective', objectiveId: 'a1_paso_aviso', state: 'activate' }],
    },
    {
      id: 't_aviso_voz',
      condition: { type: 'objective', objectiveId: 'a1_paso_aviso', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Se ve el polvo de los chancas sobre Carmenca. Queda poco: lo que no esté hecho, ya no se hará.',
        },
      ],
    },
    {
      // The assault, on the clock. What was not finished is closed: it no longer matters.
      id: 't_asalto',
      condition: { type: 'objective', objectiveId: 'a1_plazo', state: 'completed' },
      effects: [
        ...ACT_I_PREPARATIONS.map((objectiveId): TriggerEffect => ({ type: 'objective', objectiveId, state: 'fail' })),
        { type: 'site_phase', phase: 'defences' },
        // The warning is read first; the chronicle can wait.
        { type: 'dialogue', text: '¡Los chancas bajan por Carmenca! ¡A las pircas!' },
        {
          type: 'act',
          kicker: 'Acto II · Por cuatro partes',
          title: 'El asalto al Cusco',
          speaker: 'Crónica',
          image: 'media/chanca/intro-carmenca.webp',
          text: 'Los chancas atacan por cuatro partes, cuenta Sarmiento, que solo nombra una, Chocos-chacona, donde pelea Chañan Curi Coca; las otras entradas son del juego. Muchos miran desde los cerros sin decidirse.',
        },
        { type: 'objective', objectiveId: 'obj_sede', state: 'activate' },
        { type: 'objective', objectiveId: 'obj_defend', state: 'activate' },
        { type: 'objective', objectiveId: 'a2_paso_oeste', state: 'activate' },
        { type: 'objective', objectiveId: 'a2_paso_sur', state: 'activate' },
        {
          type: 'wave',
          owner: 1,
          // `musketeer` is the legacy ranged id: in this era, the Chanca slingers.
          units: [
            { kind: UnitKind.SOLDIER, count: 22, tag: 'columna_carmenca' },
            { kind: UnitKind.MUSKETEER, count: 8, tag: 'columna_carmenca' },
          ],
          spawn: CHANCA_WAVE_CARMENCA,
          pos: point(TARGET_CARMENCA),
          target: point(TARGET_CARMENCA),
          radius: chancaLength(4),
          formation: 'host',
          tactic: CHANCA_ASSAULT,
        },
        // Chañan Curi Coca and the neighbours who hold Chocos-chacona with her (Sarmiento has her fighting there;
        // that she commands them is the game's).
        {
          type: 'wave',
          owner: 0,
          units: [
            { kind: UnitKind.INCA_WARRIOR, count: 1, tag: 'chanan_curi_coca' },
            { kind: UnitKind.SOLDIER, count: 4 },
            { kind: UnitKind.INCA_SLINGER, count: 2 },
          ],
          spawn: { dx: 201, dz: 222 },
          pos: CHOCOS_CHACONA,
          radius: 3,
          objective: 'position',
          formation: 'host',
          tactic: { kind: 'hold_works' },
        },
      ],
    },
    {
      // The pits answer the first men who cross them, a few times, and only if they were dug.
      id: 't_hoyos',
      condition: { type: 'enemy_in_area', pos: CARMENCA_PITS, radius: PITS_RADIUS },
      requiresAll: ['a1_hoyos', 'a1_plazo'],
      repeat: true,
      cooldown: 4,
      maxFires: 4,
      effects: [
        { type: 'strike', pos: CARMENCA_PITS, radius: PITS_RADIUS, damage: 26 },
        { type: 'dialogue', text: '¡El suelo cede bajo ellos! Los hoyos les rompen el paso.' },
      ],
    },
    {
      // Losing Carmenca is not losing the game: the fight goes on in the plaza.
      id: 't_carmenca_cede',
      condition: { type: 'enemy_in_area', pos: point(TARGET_CARMENCA), radius: 8 },
      requiresAll: ['a1_plazo'],
      effects: [
        {
          type: 'dialogue',
          text: '¡Han pasado Carmenca! Replegaos a la plaza, bajo los pucarás: aún no nos han vencido.',
        },
      ],
    },
    {
      // The west road's column comes while Carmenca is still fighting.
      id: 't_oeste',
      condition: { type: 'objective', objectiveId: 'a2_paso_oeste', state: 'completed' },
      effects: [
        { type: 'objective', objectiveId: 'a2_oeste', state: 'activate' },
        { type: 'dialogue', text: '¡Otra columna sube por el oeste! Busca el pucará de la plaza.' },
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 14, tag: 'columna_oeste' },
            { kind: UnitKind.MUSKETEER, count: 6, tag: 'columna_oeste' },
          ],
          spawn: CHANCA_WAVE_WEST,
          pos: point(TARGET_WEST),
          target: point(TARGET_WEST),
          radius: chancaLength(4),
          formation: 'host',
          tactic: CHANCA_FLANK,
        },
      ],
    },
    {
      id: 't_sur',
      condition: { type: 'objective', objectiveId: 'a2_paso_sur', state: 'completed' },
      effects: [
        { type: 'objective', objectiveId: 'a2_sur', state: 'activate' },
        {
          type: 'dialogue',
          speaker: 'chanan_curi_coca',
          text: '¡Entran por Chocos-chacona! Somos pocos, pero de aquí no pasan.',
        },
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 14, tag: 'columna_sur' },
            { kind: UnitKind.MUSKETEER, count: 6, tag: 'columna_sur' },
          ],
          spawn: CHANCA_WAVE_SOUTH,
          pos: point(TARGET_SOUTH),
          target: point(TARGET_SOUTH),
          radius: chancaLength(4),
          formation: 'host',
          tactic: CHANCA_VOLLEY,
        },
        // The fourth direction: a feint on the northern rim that asks for a few men and no goal of its own.
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 6, tag: 'columna_norte' },
            { kind: UnitKind.MUSKETEER, count: 2, tag: 'columna_norte' },
          ],
          spawn: CHANCA_WAVE_NORTH,
          pos: TARGET_NORTH,
          target: TARGET_NORTH,
          radius: chancaLength(3),
          formation: 'host',
          tactic: CHANCA_VOLLEY,
        },
      ],
    },
    {
      // The prince fights in the front, and losing him ends the mission: the player is told in time.
      id: 't_cusi_herido',
      condition: { type: 'entity_hurt', entityTag: 'cusi_yupanqui', below: 0.5 },
      repeat: true,
      cooldown: 40,
      maxFires: 3,
      effects: [
        {
          type: 'dialogue',

          text: 'Estoy malherido. Sacadme de la línea, que si caigo yo cae el Cusco.',
        },
      ],
    },
    {
      id: 't_chanan_cae',
      condition: { type: 'entity_dead', entityTag: 'chanan_curi_coca' },
      effects: [
        {
          type: 'dialogue',
          text: 'Chañan Curi Coca ha caído herida y los suyos la sacan del combate. ¡Que no pasen por donde ella los detuvo!',
        },
      ],
    },
    {
      // Every column turned back: the image stands on the pampa, and the two sinchis guard it (Sarmiento ch. XXVII).
      id: 't_imagen',
      condition: { type: 'objective', objectiveId: 'a2_sur', state: 'completed' },
      requiresAll: ['obj_defend', 'a2_oeste'],
      effects: [
        { type: 'objective', objectiveId: 'a2_carga', state: 'activate' },
        {
          type: 'dialogue',
          duration: 8,
          text: 'Las columnas ceden. Allí, en la pampa, está la imagen de Uscovilca, con Asto Huaraca y Tomay Huaraca. Voy yo: seguidme.',
        },
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.CHANCA_WARRIOR, count: 1, tag: 'asto_huaraca' },
            { kind: UnitKind.CHANCA_WARRIOR, count: 1, tag: 'tomay_huaraca' },
            { kind: UnitKind.CHANCA_WARRIOR, count: 6, tag: 'guardia_imagen' },
            { kind: UnitKind.SOLDIER, count: 7, tag: 'guardia_imagen' },
            { kind: UnitKind.MUSKETEER, count: 5, tag: 'guardia_imagen' },
          ],
          spawn: IMAGE_GUARD_ENTRY,
          pos: IMAGE,
          radius: chancaLength(4),
          objective: 'position',
          formation: 'host',
          tactic: { kind: 'hold_works' },
        },
        { type: 'camera', pos: IMAGE, zoom: 46, seconds: 3, reveal: 18 },
      ],
    },
    {
      // The sinchis get away as soon as the men of Cusco come on: they have a second battle to lead. That they
      // leave before their guard does is the game's; Sarmiento only has them here first and at Ichupampa later.
      id: 't_sinchis',
      condition: { type: 'enemy_in_area', pos: IMAGE, radius: 32, owner: 0 },
      requiresAll: ['a2_sur', 'obj_defend', 'a2_oeste'],
      effects: [
        { type: 'withdraw', owner: 1, entityTag: 'tomay_huaraca', pos: ICHUPAMPA_TOMAY_POST, rout: true },
        { type: 'withdraw', owner: 1, entityTag: 'asto_huaraca', pos: ICHUPAMPA_ASTO_POST, rout: true },
        { type: 'dialogue', text: 'Asto Huaraca y Tomay Huaraca se retiran, pero su guardia no suelta la imagen.' },
      ],
    },
    {
      // Sarmiento's order: the prince charges, «great numbers of men» come down from the hills, the Chancas give
      // way and leave the image. The Cusco tradition turned those men into the pururaucas, stones become
      // warriors: the game shows the men, and names the legend as legend.
      id: 't_cerros',
      condition: { type: 'objective', objectiveId: 'a2_carga', state: 'completed' },
      effects: [
        { type: 'objective', objectiveId: 'a2_imagen', state: 'activate' },
        {
          type: 'reinforce',
          owner: 0,
          units: [
            { kind: UnitKind.INCA_WARRIOR, count: 8 },
            { kind: UnitKind.INCA_SLINGER, count: 4 },
          ],
          pos: ONLOOKERS_HILL,
          radius: chancaLength(4),
          objective: 'position',
          formation: 'host',
          facing: IMAGE,
        },
        {
          type: 'dialogue',
          duration: 8,
          text: '¡Bajan de los cerros a ayudarnos! La tradición dirá que eran piedras hechas guerreros, los pururaucas.',
        },
        { type: 'ritual', pos: ONLOOKERS_HILL, sound: 'pututu' },
      ],
    },
    {
      // The guard breaks and leaves the image. The flight is played before the act card covers the field.
      id: 't_huida',
      condition: { type: 'objective', objectiveId: 'a2_imagen', state: 'completed' },
      effects: [
        { type: 'withdraw', owner: 1, entityTag: 'guardia_imagen', pos: ICHUPAMPA_FIELD, rout: true },
        { type: 'dialogue', text: '¡Huyen, y dejan a su fundador en el suelo! La imagen de Uscovilca es nuestra.' },
        { type: 'objective', objectiveId: 'a2_huida', state: 'activate' },
      ],
    },
    {
      id: 't_contra',
      condition: { type: 'objective', objectiveId: 'a2_huida', state: 'completed' },
      effects: [
        // Time passes: the wounded recover, and the beaten columns are not a second enemy scattered over the pampa.
        { type: 'rest' },
        ...['columna_carmenca', 'columna_oeste', 'columna_sur', 'columna_norte', 'guardia_imagen'].map(
          (entityTag): TriggerEffect => ({
            type: 'withdraw',
            owner: 1,
            entityTag,
            pos: ICHUPAMPA_FIELD,
            disband: true,
          }),
        ),
        {
          type: 'act',
          kicker: 'Acto III · Ichupampa',
          title: 'La segunda batalla',
          speaker: 'Crónica',
          image: 'media/chanca/intro-ichupampa.webp',
          text: 'Los chancas huyen y abandonan la imagen de Uscovilca. En Ichupampa juntan más gente, y Asto Huaraca manda decir al Cusco que se someta. Cusi Yupanqui se niega.',
        },
        {
          type: 'dialogue',
          duration: 7,
          speaker: 'asto_huaraca',
          text: 'Que el Cusco se someta. Tengo más gente que antes, y esta vez no la dividiré.',
        },
        { type: 'objective', objectiveId: 'a3_marcha', state: 'activate' },
        { type: 'objective', objectiveId: 'a3_reconocer', state: 'activate' },
        // The two bodies, with the long lances Sarmiento gives them.
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.CHANCA_WARRIOR, count: 7, tag: 'ala_tomay' },
            { kind: UnitKind.SOLDIER, count: 7, tag: 'ala_tomay' },
            { kind: UnitKind.MUSKETEER, count: 4, tag: 'ala_tomay' },
          ],
          spawn: ICHUPAMPA_ENTRY,
          pos: ICHUPAMPA_TOMAY,
          radius: chancaLength(4),
          objective: 'position',
          formation: 'host',
        },
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.CHANCA_WARRIOR, count: 10, tag: 'hueste_asto' },
            { kind: UnitKind.SOLDIER, count: 9, tag: 'hueste_asto' },
            { kind: UnitKind.MUSKETEER, count: 5, tag: 'hueste_asto' },
          ],
          spawn: ICHUPAMPA_ENTRY,
          pos: ICHUPAMPA_ASTO,
          radius: chancaLength(4),
          objective: 'position',
          formation: 'host',
        },
        // The city's reserve joins the army on the road.
        {
          type: 'reinforce',
          owner: 0,
          units: [
            { kind: UnitKind.INCA_WARRIOR, count: 4 },
            { kind: UnitKind.INCA_SLINGER, count: 2 },
          ],
          pos: { dx: 160, dz: 200 },
          radius: chancaLength(3),
          objective: 'position',
          formation: 'host',
          facing: ICHUPAMPA_FIELD,
        },
      ],
    },
    {
      id: 't_reconocer',
      condition: { type: 'objective', objectiveId: 'a3_reconocer', state: 'completed' },
      effects: [
        { type: 'explore', pos: ICHUPAMPA_TOMAY, radius: 20 },
        { type: 'explore', pos: ICHUPAMPA_ASTO, radius: 20 },
        {
          type: 'dialogue',
          duration: 7,
          text: 'Son dos cuerpos. Tomay Huaraca está al sur, con menos gente; Asto Huaraca, al norte, con las lanzas.',
        },
        { type: 'camera', pos: ICHUPAMPA_FIELD, zoom: 52, seconds: 3 },
      ],
    },
    {
      id: 't_marcha',
      condition: { type: 'objective', objectiveId: 'a3_marcha', state: 'completed' },
      effects: [
        { type: 'objective', objectiveId: 'obj_kill', state: 'activate' },
        { type: 'objective', objectiveId: 'a3_tomay', state: 'activate' },
        {
          type: 'dialogue',
          duration: 8,
          text: 'Si cae Tomay Huaraca, su ala huirá, pero daremos tiempo a que lleguen más chancas. Ir de frente contra Asto Huaraca es más corto y más duro.',
        },
        { type: 'camera', pos: ICHUPAMPA_FIELD, zoom: 52, seconds: 3 },
      ],
    },
    {
      // The battle has begun: the Chancas' new men are on their way.
      id: 't_choque',
      condition: { type: 'enemy_in_area', pos: ICHUPAMPA_FIELD, radius: 28, owner: 0 },
      requiresAll: ['a3_marcha'],
      effects: [{ type: 'objective', objectiveId: 'a3_paso_refuerzo', state: 'activate' }],
    },
    {
      id: 't_refuerzo',
      condition: { type: 'objective', objectiveId: 'a3_paso_refuerzo', state: 'completed' },
      effects: [
        { type: 'dialogue', text: '¡Llega más gente del campamento chanca!' },
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.CHANCA_WARRIOR, count: 4, tag: 'refuerzo_chanca' },
            { kind: UnitKind.SOLDIER, count: 5, tag: 'refuerzo_chanca' },
          ],
          spawn: CHANCA_RECRUITS,
          pos: ICHUPAMPA_ASTO,
          target: ICHUPAMPA_ASTO,
          radius: chancaLength(3),
          formation: 'host',
        },
      ],
    },
    {
      id: 't_tomay',
      condition: { type: 'objective', objectiveId: 'a3_tomay', state: 'completed' },
      effects: [
        { type: 'withdraw', owner: 1, entityTag: 'ala_tomay', pos: CHANCA_FLIGHT, rout: true },
        { type: 'dialogue', text: 'Tomay Huaraca ha caído y su ala huye. Queda Asto Huaraca.' },
      ],
    },
    {
      id: 't_kill',
      condition: { type: 'objective', objectiveId: 'obj_kill', state: 'completed' },
      effects: [
        { type: 'objective', objectiveId: 'a3_paso_refuerzo', state: 'fail' },
        // Sarmiento has both sinchis dead on the field.
        { type: 'strike', pos: ICHUPAMPA_FIELD, radius: 1, damage: 10_000, entityTag: 'tomay_huaraca' },
        // The whole host runs wherever it stands: men who slipped past to the city do not fight on without him.
        { type: 'withdraw', owner: 1, entityTag: 'hueste_asto', pos: CHANCA_FLIGHT, rout: true },
        { type: 'withdraw', owner: 1, entityTag: 'ala_tomay', pos: CHANCA_FLIGHT, rout: true },
        { type: 'withdraw', owner: 1, entityTag: 'refuerzo_chanca', pos: CHANCA_FLIGHT, rout: true },
        { type: 'objective', objectiveId: 'a3_ruta', state: 'activate' },
        {
          type: 'dialogue',
          duration: 7,
          text: 'Asto Huaraca y Tomay Huaraca han muerto. Alzad sus cabezas en las lanzas, que los suyos las vean, y seguidlos hacia Andahuaylas.',
        },
      ],
    },
    {
      id: 't_ruta',
      condition: { type: 'objective', objectiveId: 'a3_ruta', state: 'completed' },
      effects: [
        // The fugitives are gone by the time the spoils reach Viracocha, before they rally on the prince's road;
        // the camp's own men stay in it.
        { type: 'withdraw', owner: 1, entityTag: 'hueste_asto', pos: CHANCA_FLIGHT, disband: true },
        { type: 'withdraw', owner: 1, entityTag: 'ala_tomay', pos: CHANCA_FLIGHT, disband: true },
        { type: 'withdraw', owner: 1, entityTag: 'refuerzo_chanca', pos: CHANCA_FLIGHT, disband: true },
        { type: 'withdraw', owner: 1, from: ICHUPAMPA_FIELD, radius: 60, pos: CHANCA_FLIGHT, disband: true },
        { type: 'withdraw', owner: 1, from: CHANCA_FLIGHT, radius: 50, pos: CHANCA_FLIGHT, disband: true },
        {
          type: 'act',
          kicker: 'Acto IV · Los despojos',
          title: 'El padre y el heredero',
          speaker: 'Crónica',
          image: 'media/chanca/intro-epilogo.webp',
          text: 'Cusi Yupanqui lleva los despojos y los prisioneros al inca Viracocha para que los pise, como manda la costumbre. Tras la primera batalla, Viracocha había querido dar ese honor a Urco, su heredero. Los cronistas no coinciden en el lugar.',
        },
        { type: 'objective', objectiveId: 'a4_despojos', state: 'activate' },
        {
          type: 'dialogue',
          text: 'Llevaré los despojos a mi padre. Que me acompañe una escolta: la gente de Urco no nos quiere bien.',
        },
        { type: 'camera', pos: VIRACOCHA_CAMP, zoom: 50, seconds: 3, reveal: 20 },
      ],
    },
    {
      // Sarmiento (ch. XXVIII): on the way back a quarrel broke out in the rear between Urco's men and the
      // prince's; others say Urco had laid an ambush. Yupanqui took no notice and went on to Cusco. They play on
      // the enemy side as Inca warriors, so the truce with the Chancas waits until this is over.
      id: 't_despojos',
      condition: { type: 'objective', objectiveId: 'a4_despojos', state: 'completed' },
      effects: [
        { type: 'objective', objectiveId: 'a4_retorno', state: 'activate' },
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.INCA_WARRIOR, count: 10, tag: 'gente_urco' },
            { kind: UnitKind.INCA_SLINGER, count: 5, tag: 'gente_urco' },
          ],
          spawn: URCO_ENTRY,
          pos: VIRACOCHA_CAMP,
          target: VIRACOCHA_CAMP,
          radius: chancaLength(3),
          formation: 'host',
        },
        {
          type: 'dialogue',
          duration: 9,
          text: 'Viracocha ha pisado los despojos. ¡Atrás se pelean con la gente de Urco! Unos dicen que fue una riña; otros, una emboscada. No me detengo: cubridme hasta el Cusco.',
        },
      ],
    },
    {
      id: 't_retorno',
      condition: { type: 'objective', objectiveId: 'a4_retorno', state: 'completed' },
      effects: [
        { type: 'withdraw', owner: 1, entityTag: 'gente_urco', pos: URCO_ENTRY, rout: true },
        { type: 'objective', objectiveId: 'a4_borla', state: 'activate' },
        {
          type: 'dialogue',
          text: 'La casa del Sol nos espera. Que se acerquen los que se quedaron cuando los demás se fueron.',
        },
        { type: 'camera', pos: INTICANCHA_GATE, zoom: 46, seconds: 2.5 },
      ],
    },
    {
      // Sarmiento (ch. XXIX): the fringe is placed on him in the House of the Sun, without his father's consent.
      // The Chancas later march with the Inca, and the rebuild of Cusco follows (chs. XXX–XXXI, XXXVIII).
      id: 't_borla',
      condition: { type: 'objective', objectiveId: 'a4_borla', state: 'completed' },
      effects: [
        { type: 'withdraw', owner: 1, entityTag: 'gente_urco', pos: URCO_ENTRY, disband: true },
        { type: 'truce' },
        { type: 'ritual', pos: INTICANCHA_GATE, sound: 'pututu' },
        {
          type: 'act',
          kicker: 'Acto IV · Años después',
          title: 'El que transforma el mundo',
          pause: true,
          image: 'media/chanca/intro-coricancha.webp',
          text: 'Cusi Yupanqui recibe la borla en la casa del Sol, sin el consentimiento de su padre. Pasan los años. Reina como Pachacútec y los chancas luchan ya a su lado. Rehace el Cusco con piedra labrada: la vieja Inticancha se desmonta para levantar otra sobre su planta.',
        },
        { type: 'site_phase', phase: 'desmonte' },
        {
          type: 'dialogue',
          text: "Llegan las cuadrillas de la mit'a. Levanta el depósito y acopia piedra de las canteras, madera y comida.",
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
        { type: 'objective', objectiveId: 'a4_deposito', state: 'activate' },
        { type: 'objective', objectiveId: 'a4_acopio', state: 'activate' },
        { type: 'objective', objectiveId: 'a4_recorrido', state: 'activate' },
        { type: 'camera', pos: INTICANCHA_GATE, zoom: 50, seconds: 2.5 },
      ],
    },
    {
      id: 't_deposito',
      condition: { type: 'objective', objectiveId: 'a4_deposito', state: 'completed' },
      effects: [{ type: 'site_phase', phase: 'acopio' }],
    },
    {
      id: 't_acopio',
      condition: { type: 'objective', objectiveId: 'a4_acopio', state: 'completed' },
      requiresAll: ['a4_deposito'],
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
        { type: 'objective', objectiveId: 'a4_plaza', state: 'activate' },
        {
          type: 'dialogue',
          text: 'Falta la piedra fina, y esa la verá la ciudad entera. Reuníos en el patio: desde aquí empieza el Tahuantinsuyo.',
        },
      ],
    },
    {
      id: 't_plaza',
      condition: { type: 'objective', objectiveId: 'a4_plaza', state: 'completed' },
      effects: [{ type: 'site_phase', phase: 'coricancha' }],
    },
  ],
};
