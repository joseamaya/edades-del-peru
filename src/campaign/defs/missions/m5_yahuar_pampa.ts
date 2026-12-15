import { Era, CivId, HistoricalPeriod, UnitKind, BuildingKind } from '../../../core/types';
import type { MissionDef } from '../../types';
import { YAHUAR_MAP_SIZE, chancaLength, yahuarLength, yahuarPoint } from '../../../model/defs/chancaSite';
import { YAHUAR_CARMENCA, YAHUAR_INTICANCHA_GATE } from '../../../model/defs/yahuarCusco';

// The field is sampled mirrored east-west (`chancaPoint`, `CHANCA_SITE_HEIGHTMAP`): the Chancas came from the
// west and north-west (Sarmiento ch. XXVI: Ichupampa, five leagues west of Cusco; Cieza, Señorío ch. XLV: by
// Vilcaconga onto Carmenca, over the city's north-west), so Cusco sits south-east and their camp north-west.
// Where the Chanca columns converge: the camp's edge, not the blocked centre of its buildings.
const CHANCA_CAMP_STAND = {
  ref: 'player' as const,
  dx: -yahuarLength(chancaLength(6)),
  dz: yahuarLength(chancaLength(4)),
};
/** The Chanca camp, standing in for Ichupampa (normalized); its centre is tagged `centro_chanca`. */
const CHANCA_CITY = { x: 0.2275, z: 0.38 } as const;
/** Cusco and the player's base, the pampa between the armies and the Chanca camp's terrace (normalized). */
const CHANCA_CUSCO = { x: 0.64, z: 0.62 } as const;
const CHANCA_PAMPA = { x: 0.5, z: 0.5 } as const;
const CHANCA_HEIGHTS = { x: 0.2975, z: 0.38 } as const;
// The two columns' entries off the player's base: the first by Carmenca (north-west), the second by the
// Apurímac road from the west.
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

// The third column (Sarmiento: «in four directions») comes from the south-west, by the Chocos-chacona side.
const CHANCA_WAVE_SOUTH = {
  ref: 'player' as const,
  dx: -yahuarLength(chancaLength(26)),
  dz: yahuarLength(chancaLength(20)),
};
/** The hills east of the city, where the onlookers came down from. */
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
const ALLIES_HILLS = { dx: yahuarLength(226), dz: yahuarLength(128) };
/** The Carmenca works and the House of the Sun's gateway, in world metres (`yahuarCusco.ts`). */
const CARMENCA = { dx: YAHUAR_CARMENCA.x, dz: YAHUAR_CARMENCA.z };
const INTICANCHA_GATE = { dx: YAHUAR_INTICANCHA_GATE.x, dz: YAHUAR_INTICANCHA_GATE.z };
/**
 * The Chanca columns fight as an Andean host (`waveFormation.ts`): the slingers open the battle as a screen
 * ahead of the club-and-mace mass, which holds behind them and then closes (Cobo, lib. XIV; Sarmiento
 * ch. XXVII). They halt this far short of the Cusco stand, about the Carmenca works on the first column's road.
 */
const CHANCA_ASSAULT = { kind: 'barrage' as const, seconds: 15, standoff: 30 };
/** Act I: the pirca segments the workers raise across the Carmenca approach (10 stone and 5 wood each). */
const YAHUAR_PIRCA_SEGMENTS = 16;
/** A work turn at the House of the Sun: the crew eats from the store while it builds. */
const YAHUAR_WORK_TURN = { time: 25, consume: { resource: 'food' as const, perSecond: 1.5 } };

/** A normalized layout point, or an offset from the player's base, in world metres for the cinema map. */
const world = (p: { x: number; z: number }) => ({ x: p.x * YAHUAR_MAP_SIZE, z: p.z * YAHUAR_MAP_SIZE });
const fromCusco = (p: { dx: number; dz: number }) => ({
  x: CHANCA_CUSCO.x * YAHUAR_MAP_SIZE + p.dx,
  z: CHANCA_CUSCO.z * YAHUAR_MAP_SIZE + p.dz,
});

export const m5YahuarPampa: MissionDef = {
  id: 'm5_yahuar_pampa',
  commanders: ['cusi_yupanqui', 'asto_huaraca'],
  title: 'Yahuar Pampa',
  subtitle: 'Cusco · c. 1438 (cronología tradicional)',
  history:
    'Hacia 1438, según la cronología tradicional, los chancas de Andahuaylas, guiados por los sinchis Asto Huaraca y Tomay Huaraca y con la imagen de su fundador Uscovilca, marchan sobre el Cusco. El inca Viracocha y su heredero Urco huyen; el príncipe Cusi Yupanqui organiza la defensa.\n' +
    'Resiste el asalto al Cusco y lleva la guerra a su campamento de Ichupampa. De esta victoria nacerá el Tahuantinsuyo.',
  victory:
    'Cusi Yupanqui vence a los chancas, primero ante el Cusco y luego en Ichupampa, y asume el poder como Pachacútec, el que transforma el mundo. Comienza el imperio.',
  defeat: 'El Cusco cae ante los chancas y el imperio no llega a nacer.',
  period: HistoricalPeriod.LATE_HORIZON,
  tutorial: true,
  modelMission: true,
  narrator: 'Cusi Yupanqui',
  // Played as a letterboxed film: two in-engine stills and a campaign map drawn from this terrain. The columns
  // on the map enter where the mission's waves spawn and march on the stand they target. The intro states the
  // siege, not its outcome: the counterattack and Pachacútec belong to the act cards and the epilogue.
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
      text: 'Desde su campamento, que el mapa acerca desde Ichupampa, las columnas chancas avanzan sobre el Cusco: primero por Carmenca, al noroeste; luego por el camino del Apurímac, al oeste. Cusi resiste con los cusqueños y sus aliados; de esta defensa nace la tradición de los pururaucas.',
      seconds: 16,
      source: 'docs/historia/campanas/yahuar_pampa.md',
      map: {
        // From the Chanca camp in the west to the Cusco pucarás.
        view: { ...yahuarPoint({ x: 34, z: 56 }), size: yahuarLength(156) },
        marks: [
          { ...world(CHANCA_CUSCO), label: 'Cusco', side: 'place' },
          { ...world(CHANCA_PAMPA), label: 'Pampa de Yahuar', side: 'place' },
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
            points: [fromCusco(CHANCA_WAVE_CARMENCA), fromCusco(CHANCA_CAMP_STAND)],
            delay: 1.8,
          },
          {
            side: 'enemy',
            label: 'Camino del Apurímac',
            points: [fromCusco(CHANCA_WAVE_WEST), fromCusco(CHANCA_CAMP_STAND)],
            delay: 4.4,
          },
        ],
      },
    },
    {
      kicker: 'Tu mando',
      title: 'Defiende el Cusco',
      text: 'Cusi Yupanqui manda la defensa desde los pucarás. Cierra Carmenca con pircas, resiste las columnas chancas y mantén con vida al príncipe: sin él, la defensa se deshace.',
      seconds: 11,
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
      { text: 'Pampa de Yahuar', x: CHANCA_PAMPA.x, z: CHANCA_PAMPA.z, kind: 'region' },
      { text: 'Camino a Andahuaylas', x: CHANCA_CITY.x, z: CHANCA_CITY.z, kind: 'region' },
    ],
    base: { x: CHANCA_CUSCO.x, z: CHANCA_CUSCO.z },
    enemyBase: { x: CHANCA_CITY.x, z: CHANCA_CITY.z },
    site: {
      id: 'chanca_site',
      y: 5,
      focus: { x: CHANCA_HEIGHTS.x, z: CHANCA_HEIGHTS.z },
      // The pucará, the House of the Sun's terrace, the Carmenca works and the town stay clear of trees and buildings.
      keepout: [
        { x: CHANCA_HEIGHTS.x, z: CHANCA_HEIGHTS.z, rx: 0.1, rz: 0.09 },
        { x: 0.8, z: 0.6, rx: 0.075, rz: 0.08 },
        { x: 0.543, z: 0.555, rx: 0.05, rz: 0.05 },
        ...TOWN_KEEPOUTS,
        ...OPEN_GROUND,
      ],
      buildKeepout: [
        { x: CHANCA_HEIGHTS.x, z: CHANCA_HEIGHTS.z, rx: 0.085, rz: 0.075 },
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
        { name: 'Alturas del Cusco', x: CHANCA_HEIGHTS.x, z: CHANCA_HEIGHTS.z, rx: 0.1, rz: 0.09 },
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
  startingResources: { food: 700, wood: 600, silver: 400, stone: 60 },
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
  allowedTechs: [
    'irrigation_canal',
    'andean_loom',
    'silver_metallurgy',
    'quipus_watchers',
    'amauta_words',
    'swift_chasquis',
  ],
  // The pircas are piled up by the workers, not dropped in place like the generic wall segments.
  labouredBuildings: [BuildingKind.WALL, BuildingKind.GATE],
  // The seat stands on the Huacaypata, the town's open ground: no plots or household props round it.
  openPlaza: true,
  // A low fieldstone parapet, not the generic crenellated wall.
  buildingModels: { [BuildingKind.WALL]: { type: 'pirca' } },
  buildingNames: {
    [BuildingKind.WALL]: 'Pirca',
    [BuildingKind.FORTRESS]: 'Pucará',
    [BuildingKind.ARSENAL]: 'Casa de armas',
    [BuildingKind.FARM]: 'Andén',
  },
  objectives: [
    // --- Act I: el Cusco abandonado (Sarmiento ch. XXVII; Cieza, Señorío ch. XLV) ---
    {
      // The townspeople quarry the stone and pile up the pircas themselves, segment by segment, where the player
      // chooses: across the Carmenca approach, leaving gaps to sally through (Cieza, Señorío ch. XLV).
      id: 'a1_pircas',
      kind: 'build',
      buildingKind: BuildingKind.WALL,
      count: YAHUAR_PIRCA_SEGMENTS,
      pos: CARMENCA,
      radius: 20,
      title: `Acto I · Levanta ${YAHUAR_PIRCA_SEGMENTS} tramos de pirca en la entrada de Carmenca`,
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
      time: 150,
      hidden: true,
      requires: 'a1_pircas',
      title: 'Acto II · Resiste el asalto chanca por Carmenca y por el oeste',
    },
    {
      id: 'a2_cerros',
      kind: 'defend',
      entityTag: 'cusco',
      time: 120,
      hidden: true,
      requires: 'obj_defend',
      title: 'Acto II · Sostén el Cusco con los que bajan de los cerros',
    },
    // --- Act III: Ichupampa (Sarmiento ch. XXVIII) ---
    {
      id: 'obj_kill',
      kind: 'destroy',
      entityTag: 'centro_chanca',
      hidden: true,
      requires: 'a2_cerros',
      title: 'Acto III · Contraataca y destruye el campamento chanca de Ichupampa',
    },
    {
      id: 'obj_persecucion',
      kind: 'reach',
      pos: { ref: 'site', dx: -yahuarLength(chancaLength(30)), dz: yahuarLength(chancaLength(10)) },
      radius: chancaLength(10),
      hidden: true,
      requires: 'obj_kill',
      title: 'Acto III · Persigue a los chancas hacia Andahuaylas',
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
      afterPhase: 'rebuild_works',
      hidden: true,
      requires: 'obj_persecucion',
      title: 'Acto IV · Desmonta la vieja Inticancha: mantén obreros ante su puerta',
    },
    {
      id: 'a4_piedra',
      kind: 'deliver',
      resource: 'stone',
      count: 250,
      step: 50,
      heritageId: 'cusco_inticancha',
      pos: INTICANCHA_GATE,
      radius: 12,
      hidden: true,
      requires: 'a4_desmonte',
      title: 'Acto IV · Entrega 250 de piedra labrada para los muros de la casa del Sol',
    },
    {
      id: 'a4_obra',
      kind: 'hold',
      pos: INTICANCHA_GATE,
      radius: 10,
      unitKind: UnitKind.WORKER,
      ...YAHUAR_WORK_TURN,
      time: 35,
      afterPhase: 'coricancha',
      hidden: true,
      requires: 'a4_piedra',
      title: 'Acto IV · Levanta la casa del Sol: mantén obreros en la obra',
    },
    {
      id: 'a4_recorrido',
      kind: 'inspect',
      heritageIds: ['cusco_inticancha', 'chanca_pucara'],
      optional: true,
      hidden: true,
      requires: 'obj_persecucion',
      title: 'Acto IV · Recorre la casa del Sol y el viejo pucará chanca',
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
          units: [
            { kind: UnitKind.SOLDIER, count: 10 },
            { kind: UnitKind.MUSKETEER, count: 4 },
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
          text: 'Los nobles se han ido a los cerros. Los que quedamos cerraremos Carmenca con piedra.',
        },
        { type: 'camera', pos: CARMENCA, zoom: 46, seconds: 2.5 },
      ],
    },
    {
      id: 't_pircas',
      condition: { type: 'objective', objectiveId: 'a1_pircas', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'defences' },
        {
          type: 'act',
          kicker: 'Acto II · Por cuatro partes',
          title: 'La pampa de sangre',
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
          pos: CHANCA_CAMP_STAND,
          target: CHANCA_CAMP_STAND,
          radius: chancaLength(6),
          formation: 'host',
          tactic: CHANCA_ASSAULT,
        },
      ],
    },
    {
      // The second column comes up the Apurímac road once the first is at the pircas.
      id: 't_wave_2',
      condition: { type: 'enemy_in_area', pos: CARMENCA, radius: 22 },
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 10 },
            { kind: UnitKind.MUSKETEER, count: 4 },
          ],
          spawn: CHANCA_WAVE_WEST,
          pos: CHANCA_CAMP_STAND,
          target: CHANCA_CAMP_STAND,
          radius: chancaLength(6),
          formation: 'host',
          tactic: CHANCA_ASSAULT,
        },
        { type: 'dialogue', text: '¡Otra columna sube por el camino del Apurímac, al oeste!' },
      ],
    },
    {
      // Sarmiento: as the Chancas pressed, «great numbers of men» came down from the hills; the Cusco
      // tradition turned them into the pururaucas, stones become warriors. The game shows the men, and names
      // the legend as legend.
      id: 't_cerros',
      condition: { type: 'objective', objectiveId: 'obj_defend', state: 'completed' },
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
            { kind: UnitKind.SOLDIER, count: 14 },
            { kind: UnitKind.MUSKETEER, count: 6 },
          ],
          spawn: CHANCA_WAVE_SOUTH,
          pos: CHANCA_CAMP_STAND,
          target: CHANCA_CAMP_STAND,
          radius: chancaLength(6),
          formation: 'host',
          tactic: CHANCA_ASSAULT,
        },
        {
          type: 'dialogue',
          text: '¡Bajan de los cerros a ayudarnos! La tradición dirá que eran piedras hechas guerreros, los pururaucas.',
        },
      ],
    },
    {
      id: 't_defend',
      condition: { type: 'objective', objectiveId: 'a2_cerros', state: 'completed' },
      effects: [
        {
          type: 'act',
          kicker: 'Acto III · Ichupampa',
          title: 'La segunda batalla',
          image: 'media/chanca/intro-andahuaylas.webp',
          text: 'El Cusco resiste y la imagen de Uscovilca ha caído. Los chancas se rehacen en su campamento de Ichupampa, al oeste: marcha sobre él, destrúyelo y persigue a los que huyen hacia Andahuaylas.',
        },
        { type: 'dialogue', text: 'El Cusco resiste. ¡Marcha al oeste, a Ichupampa, y destruye el campamento chanca!' },
        { type: 'objective', objectiveId: 'obj_kill', state: 'activate' },
      ],
    },
    {
      id: 't_kill',
      condition: { type: 'objective', objectiveId: 'obj_kill', state: 'completed' },
      effects: [
        { type: 'objective', objectiveId: 'obj_persecucion', state: 'activate' },
        {
          type: 'dialogue',
          text: 'Asto Huaraca y Tomay Huaraca han caído. ¡Que no se rehagan en el camino a Andahuaylas!',
        },
      ],
    },
    {
      // The documented outcome: the Chancas join the Inca as military allies, and Cusi Yupanqui takes the
      // fringe as Pachacútec. The rebuild of Cusco and of the House of the Sun follows (Sarmiento chs. XXIX–XXXI).
      id: 't_persecucion',
      condition: { type: 'objective', objectiveId: 'obj_persecucion', state: 'completed' },
      effects: [
        { type: 'truce' },
        {
          type: 'act',
          kicker: 'Acto IV · Pachacútec',
          title: 'El que transforma el mundo',
          image: 'media/chanca/intro-coricancha.webp',
          text: 'Pasan los años. Cusi Yupanqui reina como Pachacútec y los chancas luchan ya a su lado. Rehace el Cusco con piedra labrada y vuelve a levantar la casa del Sol: primero desmonta la vieja Inticancha.',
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
        { type: 'dialogue', text: "Llegan por turnos las cuadrillas de la mit'a para la obra de la casa del Sol." },
        { type: 'objective', objectiveId: 'a4_desmonte', state: 'activate' },
        { type: 'objective', objectiveId: 'a4_recorrido', state: 'activate' },
        { type: 'camera', pos: INTICANCHA_GATE, zoom: 50, seconds: 2.5 },
      ],
    },
    {
      id: 't_desmonte',
      condition: { type: 'objective', objectiveId: 'a4_desmonte', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'rebuild_works' },
        { type: 'objective', objectiveId: 'a4_piedra', state: 'activate' },
        {
          type: 'dialogue',
          text: 'La vieja casa del Sol está desmontada. Traed piedra labrada para los nuevos muros.',
        },
      ],
    },
    {
      id: 't_piedra_sol',
      condition: { type: 'objective', objectiveId: 'a4_piedra', state: 'completed' },
      effects: [{ type: 'objective', objectiveId: 'a4_obra', state: 'activate' }],
    },
    {
      id: 't_obra',
      condition: { type: 'objective', objectiveId: 'a4_obra', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'coricancha' },
        {
          type: 'dialogue',
          text: 'La casa del Sol se levanta otra vez, con muros de piedra ajustada. Desde aquí empieza el Tahuantinsuyo.',
        },
      ],
    },
  ],
};
