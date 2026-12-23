import { Era, CivId, HistoricalPeriod, UnitKind, BuildingKind } from '../../../core/types';
import type { MissionDef } from '../../types';
import { WARI_MAP_SIZE, wariLength } from '../../../model/defs/wariSite';
import {
  WARI_BAUL,
  WARI_BAUL_TIAHUANACO,
  WARI_CHEQO_WASI,
  WARI_CITY_ANCHOR,
  WARI_CONCHOPATA,
  WARI_CONCHOPATA_TEMPLE_D,
  WARI_ENCLOSURE,
  WARI_MORADUCHAYUQ,
} from '../../../model/defs/wariChancaCity';

// The places of the mission, in world metres on the 320 m map: Conchopata in the south-west, the capital in
// the middle, the two provincial nodes east and north-east and Cerro Baúl on the southern route. They are
// shared by the layout, the objectives and the cinema map.
const WARI_BASE = { x: WARI_CONCHOPATA.x / WARI_MAP_SIZE, z: WARI_CONCHOPATA.z / WARI_MAP_SIZE };
const WARI_SITE_FOCUS = { x: WARI_CITY_ANCHOR.x / WARI_MAP_SIZE, z: WARI_CITY_ANCHOR.z / WARI_MAP_SIZE };
// The junction south of the capital where the provincial roads meet.
const WARI_JUNCTION_OFFSET = { dx: 0, dz: wariLength(14) };
// Node A is the southern provincial centre, on the way to the enclave; node B the northern one.
const WARI_NODE_A_OFFSET = { dx: wariLength(38), dz: wariLength(34) };
const WARI_NODE_B_OFFSET = { dx: wariLength(40), dz: -wariLength(32) };
const WARI_BONUS_OFFSET = { dx: -wariLength(40), dz: -wariLength(10) };
// Objective anchors are absolute world points, so they resolve the same in the graphical game and in the
// headless contract (where `ref: 'site'` has no spawned site to point at).
const world = (p: { x: number; z: number }) => ({ dx: p.x, dz: p.z });
const WARI_NODE_A = world({
  x: WARI_CITY_ANCHOR.x + WARI_NODE_A_OFFSET.dx,
  z: WARI_CITY_ANCHOR.z + WARI_NODE_A_OFFSET.dz,
});
const WARI_NODE_B = world({
  x: WARI_CITY_ANCHOR.x + WARI_NODE_B_OFFSET.dx,
  z: WARI_CITY_ANCHOR.z + WARI_NODE_B_OFFSET.dz,
});
const WARI_BONUS_NODE = world({
  x: WARI_CITY_ANCHOR.x + WARI_BONUS_OFFSET.dx,
  z: WARI_CITY_ANCHOR.z + WARI_BONUS_OFFSET.dz,
});
const WARI_JUNCTION = world({
  x: WARI_CITY_ANCHOR.x + WARI_JUNCTION_OFFSET.dx,
  z: WARI_CITY_ANCHOR.z + WARI_JUNCTION_OFFSET.dz,
});
const WARI_BAUL_AT = world(WARI_BAUL);
const WARI_TIAHUANACO_AT = world(WARI_BAUL_TIAHUANACO);
// Moraduchayuq, where the old temple is razed and the patio groups go up (WARI_MORADUCHAYUQ in
// wariChancaCity.ts). The works' circle is wider on the 320 m map.
const WARI_PATIOS = world(WARI_MORADUCHAYUQ);
// The administrative sector and the funerary chambers, raised after the patios.
const WARI_SECTOR_AT = world(WARI_ENCLOSURE);
const WARI_CHEQO_AT = world(WARI_CHEQO_WASI);
// The plaza offering.
const WARI_PLAZA_AT = world(WARI_CITY_ANCHOR);
// The fields the canal waters, south of Conchopata.
const WARI_FIELDS_AT = { dx: 0.26 * WARI_MAP_SIZE, dz: 0.76 * WARI_MAP_SIZE };
const WARI_QUARRIES_AT = { dx: 0.865 * WARI_MAP_SIZE, dz: 0.15 * WARI_MAP_SIZE };

// A construction turn as at Caral: the masons stay on the works and eat from the depósito's stores.
const WARI_WORK_TURN = {
  time: 20,
  consume: { resource: 'food', perSecond: 1.2, store: BuildingKind.MILL },
} as const;

export const m4Wari: MissionDef = {
  id: 'm4_wari',
  title: 'El Horizonte Medio',
  subtitle: 'Horizonte Medio · c. 600–1000 d.C.',
  history:
    'Wari, desde el valle de Ayacucho, levanta uno de los primeros estados expansivos andinos: centros provinciales planificados, unidos por caminos y sostenidos por andenes, caminos y talleres. En el mismo valle, Conchopata crece como asentamiento productivo y ceremonial. Al sur, Tiahuanaco domina el altiplano y comparte con Wari la imagen del dios de los báculos.\n' +
    'La misión comprime el territorio: Conchopata está a unos 10 km de la capital y Cerro Baúl a unos 550–600 km al sureste, en Moquegua. No hay una guerra única documentada: tu arma es la red de centros, caminos y caravanas.',
  victory:
    'La red wari abastece sus centros y el enclave del sur se sostiene. El Horizonte Medio transforma los Andes centrales: hacia 1000–1100 d.C. los grandes centros wari y tiahuanaco se debilitan y el Intermedio Tardío reorganiza el territorio.',
  defeat: 'La red se queda sin víveres y sus centros dejan de sostener la esfera wari.',
  period: HistoricalPeriod.MIDDLE_HORIZON,
  tutorial: true,
  modelMission: true,
  narrator: 'Voz de los Andes',
  introStyle: 'cinema',
  intro: [
    {
      kicker: 'VALLE DE AYACUCHO · c. 600–1000 d.C.',
      title: 'El Horizonte Medio',
      text: 'Wari, para muchos arqueólogos el primer estado expansivo andino, levanta centros planificados unidos por caminos. El templo en D, los patios rodeados de galerías y los grandes recintos amurallados articulan culto, administración y vida de élite.',
      seconds: 12,
      source: 'docs/historia/campanas/wari_tiahuanaco.md',
      image: 'media/wari/cine-complejo.webp',
      motion: 'push',
    },
    {
      kicker: 'UNA RED, NO UN SOLO LUGAR',
      title: 'El territorio wari',
      text: 'Conchopata produce y celebra junto a la capital; los centros provinciales articulan el resto. El mapa comprime ese territorio: las distancias reales son mucho mayores. Al sureste, en Cerro Baúl, Wari convivió con colonias tiahuanaco.',
      seconds: 13,
      source: 'docs/historia/campanas/wari_tiahuanaco.md',
      map: {
        // From Conchopata to the capital, the provincial nodes and the southern enclave.
        view: { x: 40, z: 70, size: 250 },
        marks: [
          {
            x: WARI_SITE_FOCUS.x * WARI_MAP_SIZE,
            z: WARI_SITE_FOCUS.z * WARI_MAP_SIZE - 12,
            label: 'Complejo Wari',
            side: 'place',
          },
          {
            x: WARI_BASE.x * WARI_MAP_SIZE,
            z: WARI_BASE.z * WARI_MAP_SIZE + 8,
            label: 'Conchopata',
            side: 'player',
            delay: 0.6,
          },
          { x: WARI_BAUL.x - 10, z: WARI_BAUL.z, label: 'Cerro Baúl', side: 'place', delay: 4.6 },
        ],
        routes: [
          {
            side: 'player',
            label: 'Camino',
            points: [
              { x: WARI_BASE.x * WARI_MAP_SIZE + 4, z: WARI_BASE.z * WARI_MAP_SIZE - 4 },
              { x: WARI_SITE_FOCUS.x * WARI_MAP_SIZE, z: WARI_SITE_FOCUS.z * WARI_MAP_SIZE },
            ],
            delay: 1.2,
          },
          {
            side: 'player',
            points: [
              { x: WARI_SITE_FOCUS.x * WARI_MAP_SIZE, z: WARI_SITE_FOCUS.z * WARI_MAP_SIZE },
              {
                x: WARI_SITE_FOCUS.x * WARI_MAP_SIZE + wariLength(38),
                z: WARI_SITE_FOCUS.z * WARI_MAP_SIZE + wariLength(34),
              },
            ],
            delay: 2.6,
          },
          {
            side: 'player',
            points: [
              { x: WARI_SITE_FOCUS.x * WARI_MAP_SIZE, z: WARI_SITE_FOCUS.z * WARI_MAP_SIZE },
              {
                x: WARI_SITE_FOCUS.x * WARI_MAP_SIZE + wariLength(40),
                z: WARI_SITE_FOCUS.z * WARI_MAP_SIZE - wariLength(32),
              },
            ],
            delay: 3.8,
          },
          {
            side: 'player',
            label: 'Ruta del sur',
            dashed: true,
            points: [
              {
                x: WARI_SITE_FOCUS.x * WARI_MAP_SIZE + wariLength(38),
                z: WARI_SITE_FOCUS.z * WARI_MAP_SIZE + wariLength(34),
              },
              { x: WARI_BAUL.x, z: WARI_BAUL.z },
            ],
            delay: 5.6,
          },
        ],
      },
    },
    {
      kicker: 'TU RED',
      title: 'La ciudad y el estado',
      text: 'Empiezas en Conchopata: acondiciona andenes, abre el canal, guarda el excedente y levanta talleres. La capital se construye por sectores y la red se sostiene con caravanas que llevan bienes a los centros. La red se sostiene con lo que produce y hace circular.',
      seconds: 15,
      source: 'docs/historia/campanas/wari_tiahuanaco.md',
      image: 'media/wari/cine-camino.webp',
      motion: 'pan-right',
    },
  ],
  epilogueImage: 'media/wari/intro-epilogo.webp',
  playerCiv: CivId.WARI,
  enemyCiv: CivId.TIAHUANACO,
  region: 'high_andes',
  // Conchopata and the capital sit in a semi-arid valley at ~2700 m: the vicuña is a puna animal and alpacas are
  // herded, not wild, so the hunt is deer and the scatter keeps llamas (herds) and condors.
  fauna: { hunt: 'deer', weights: { alpaca: 0, vicuna: 0 } },
  map: { seed: 800, type: 'andes', size: WARI_MAP_SIZE },
  // 320 m on the Caral recipe (model-mission-pattern.md §3): a worker crosses in ≈2:28.
  unitSpeedScale: 0.9,
  layout: {
    labels: [
      { text: 'Conchopata', ...WARI_BASE, kind: 'settlement' },
      { text: 'Complejo Wari', ...WARI_SITE_FOCUS, kind: 'settlement' },
      { text: 'Centro provincial', x: WARI_SITE_FOCUS.x + 0.21, z: WARI_SITE_FOCUS.z - 0.17, kind: 'settlement' },
      { text: 'Cerro Baúl', x: WARI_BAUL.x / WARI_MAP_SIZE, z: WARI_BAUL.z / WARI_MAP_SIZE, kind: 'settlement' },
      { text: 'Valle de Ayacucho', x: 0.34, z: 0.76, kind: 'region' },
      { text: 'Puna de Ayacucho', x: 0.72, z: 0.1, kind: 'region' },
      { text: 'Ruta hacia Moquegua', x: 0.8, z: 0.7, kind: 'region' },
    ],
    // Act I opens by the Conchopata settlement and its fields.
    opening: { x: 0.28, z: 0.72 },
    base: { ...WARI_BASE },
    site: {
      id: 'wari_site',
      y: 5.0,
      focus: { ...WARI_SITE_FOCUS },
      keepout: [
        // The capital, Conchopata and the Baúl mesa.
        { x: WARI_SITE_FOCUS.x, z: WARI_SITE_FOCUS.z, rx: 0.2, rz: 0.17 },
        { x: WARI_BASE.x, z: WARI_BASE.z, rx: 0.07, rz: 0.07 },
        { x: WARI_BAUL.x / WARI_MAP_SIZE, z: WARI_BAUL.z / WARI_MAP_SIZE, rx: 0.09, rz: 0.08 },
        // The provincial nodes are planned clearings: their centres and approaches stay free of scrub.
        {
          x: (WARI_CITY_ANCHOR.x + WARI_NODE_A_OFFSET.dx) / WARI_MAP_SIZE,
          z: (WARI_CITY_ANCHOR.z + WARI_NODE_A_OFFSET.dz) / WARI_MAP_SIZE,
          rx: 0.06,
          rz: 0.05,
        },
        {
          x: (WARI_CITY_ANCHOR.x + WARI_NODE_B_OFFSET.dx) / WARI_MAP_SIZE,
          z: (WARI_CITY_ANCHOR.z + WARI_NODE_B_OFFSET.dz) / WARI_MAP_SIZE,
          rx: 0.06,
          rz: 0.05,
        },
        {
          x: (WARI_CITY_ANCHOR.x + WARI_BONUS_OFFSET.dx) / WARI_MAP_SIZE,
          z: (WARI_CITY_ANCHOR.z + WARI_BONUS_OFFSET.dz) / WARI_MAP_SIZE,
          rx: 0.05,
          rz: 0.05,
        },
      ],
      buildKeepout: [
        // The ceremonial core of the capital and of Conchopata: houses are allowed in the residential zones.
        { x: WARI_SITE_FOCUS.x, z: WARI_SITE_FOCUS.z - 0.03, rx: 0.17, rz: 0.13 },
        {
          x: WARI_CONCHOPATA_TEMPLE_D.x / WARI_MAP_SIZE,
          z: WARI_CONCHOPATA_TEMPLE_D.z / WARI_MAP_SIZE,
          rx: 0.05,
          rz: 0.035,
        },
      ],
      houseZones: [
        // The capital's residential sectors, north-west and south-west of the plaza.
        { x: WARI_SITE_FOCUS.x - 0.09, z: WARI_SITE_FOCUS.z - 0.1, rx: 0.045, rz: 0.045 },
        { x: WARI_SITE_FOCUS.x - 0.09, z: WARI_SITE_FOCUS.z + 0.1, rx: 0.045, rz: 0.045 },
        // Conchopata's dwellings, round the base.
        { x: WARI_BASE.x, z: WARI_BASE.z, rx: 0.045, rz: 0.04 },
      ],
      // The capital opens with its ceremonial core and the old temple: the rest is the player's work.
      phase: 'capital',
    },
    terrain: {
      flats: [
        { name: 'Conchopata y andenes', ...WARI_BASE, rx: 0.1, rz: 0.11 },
        { name: 'Complejo Wari', ...WARI_SITE_FOCUS, rx: 0.15, rz: 0.14 },
        {
          name: 'Centro provincial norte',
          x: WARI_SITE_FOCUS.x + 0.21,
          z: WARI_SITE_FOCUS.z - 0.17,
          rx: 0.08,
          rz: 0.08,
        },
        { name: 'Centro provincial sur', x: WARI_SITE_FOCUS.x + 0.2, z: WARI_SITE_FOCUS.z + 0.18, rx: 0.08, rz: 0.08 },
        {
          name: 'Mesa de Cerro Baúl',
          x: WARI_BAUL.x / WARI_MAP_SIZE,
          z: WARI_BAUL.z / WARI_MAP_SIZE,
          rx: 0.09,
          rz: 0.08,
        },
      ],
    },
    roads: [
      { from: { ref: 'player', dx: 0, dz: 0 }, to: WARI_JUNCTION, width: wariLength(2.5) },
      { from: WARI_JUNCTION, to: { ref: 'site', dx: 0, dz: 0 }, width: wariLength(2.5) },
      { from: WARI_JUNCTION, to: WARI_NODE_A, width: wariLength(2.5) },
      { from: WARI_JUNCTION, to: WARI_NODE_B, width: wariLength(2.5) },
      { from: WARI_NODE_A, to: WARI_NODE_B, width: wariLength(2) },
      { from: WARI_NODE_A, to: WARI_BAUL_AT, width: wariLength(2) },
    ],
    canal: {
      // Wari's highland canals are stone-walled.
      lining: 'stone',
      name: 'Canal de riego del valle',
      // The intake is on the western edge; the gate the player opens sits by Conchopata's fields.
      x: 0.2,
      z: 0.71,
      length: 18,
      path: [
        { x: 0.12, z: 0.66 },
        { x: 0.16, z: 0.68 },
        { x: 0.2, z: 0.71 },
        { x: 0.24, z: 0.75 },
        { x: 0.28, z: 0.78 },
        { x: 0.33, z: 0.8 },
      ],
      width: 1.8,
      initiallyOpen: false,
      irrigation: true,
      heritageId: 'wari_canal',
      lockedUntilObjective: 'a1_canal',
    },
    // The Tiwanaku sphere at the southern enclave reuses the documented monumental-complex landmark.
    decor: {
      model: 'tiahuanaco_complex',
      at: 'site',
      dx: WARI_BAUL_TIAHUANACO.x - WARI_CITY_ANCHOR.x,
      dz: WARI_BAUL_TIAHUANACO.z - WARI_CITY_ANCHOR.z,
      yaw: -0.4,
      scale: 0.55,
    },
    quarries: [
      { x: 0.84, z: 0.12, amount: 300, scale: 2.2 },
      { x: 0.89, z: 0.18, amount: 300, scale: 2.0 },
    ],
  },
  mapOverrides: {
    terrain: { terraceChance: 0.6, riverCount: 0 },
    // The Ayacucho–Huanta valley (~2700–2900 m) is semi-arid, rains December–March, with molle-dominated
    // xerophytic scrub and riverside willows; no pacay (Pulgar Vidal 1987, Quechua baja).
    climate: { aridity: 0.4, moisture: 0.35, temperature: 0.25 },
    vegetation: { density: 0.4, variants: { molle: 0.85, sauce: 0.15, pacay: 0, broad: 0, needle: 0 } },
    // No food shrubs: the dossier documents no wild fruit for the valley, and the generic red-berry bush is not a
    // real plant. Food comes from the andenes, the chacras and the hunt.
    resources: { tree: 0.55, mine: 0.7, well: 0.5, hunt: 0.35, berry: 0 },
    culturalLandscape: null,
    // Pale ochre earth, near Caral's: the darker #a89873 read the noon basin dim and muddy at the game camera
    // (luminance 69, Caral's 98); a linear grade can barely lift that once it reaches the screen's sRGB.
    groundTint: '#c8b48e',
    vegetationKit: 'andes',
  },
  atmosphere: { fogDensity: 0.001, sunWarmth: 1.0, skyTint: '#c9d2d4' },
  timeOfDay: 'noon',
  startingEra: Era.TAHUANTINSUYO,
  // Tahuantinsuyo is only the technical level of the Middle Horizon (periods.ts): the stats show the period.
  statsPeriod: true,
  startingResources: { food: 400, wood: 700, silver: 200, stone: 100 },
  start: {},
  enemy: { active: false, difficulty: 'easy', aggression: 0 },
  // An administrative network with no enemy on the map: no war camp, no soldiers and no guardian (the
  // briefing says there is no documented war), and no arsenal, stable, pucará, walls or towers.
  allowedBuildings: [
    BuildingKind.HOUSE,
    BuildingKind.FARM,
    BuildingKind.MILL,
    BuildingKind.SAWMILL,
    BuildingKind.REFINERY,
    BuildingKind.SMELTER,
    BuildingKind.INSTITUTE,
    BuildingKind.MARKET,
  ],
  allowedUnits: [UnitKind.WORKER, UnitKind.CARAVAN, UnitKind.SCOUT],
  // Wari's farms are the andenes its bonus names: stepped plots, not flat valley fields.
  buildingModels: { [BuildingKind.FARM]: { type: 'anden' } },
  allowedTechs: [
    'irrigation_canal',
    'andean_loom',
    'silver_metallurgy',
    'quipus_watchers',
    'wari_mitimaes',
    'wari_ceramics',
  ],
  // The depot takes everything the works and the caravan supply need; the provincial centres keep the rest.
  buildingDropTypes: {
    [BuildingKind.MILL]: ['food', 'wood', 'stone'],
    [BuildingKind.MARKET]: ['food', 'wood', 'silver'],
  },
  // The silver slot is prestige goods (tapestry, fine pottery, shell), never a coin.
  resourceNames: { silver: 'Bienes de prestigio' },
  resourceIcons: { silver: '🧶' },
  buildingNames: {
    [BuildingKind.MARKET]: 'Centro administrativo wari',
    [BuildingKind.INSTITUTE]: 'Talleres de alfareros',
    [BuildingKind.SMELTER]: 'Taller de orfebrería',
    [BuildingKind.MILL]: 'Depósito',
    [BuildingKind.SAWMILL]: 'Depósito de madera',
    [BuildingKind.REFINERY]: 'Depósito de piedra',
    [BuildingKind.FARM]: 'Andén',
  },
  objectives: [
    // --- Act I: Conchopata, the productive community ---
    {
      id: 'a1_andenes',
      kind: 'build',
      buildingKind: BuildingKind.FARM,
      count: 3,
      // The terraced fields by the canal: a tight ring round the water, not the whole valley floor.
      pos: WARI_FIELDS_AT,
      radius: 14,
      title: 'Acto I · Prepara tres andenes junto al canal de Conchopata',
    },
    {
      id: 'a1_canal',
      kind: 'canal_open',
      hidden: true,
      title: 'Acto I · Abre la compuerta del canal de riego',
    },
    {
      id: 'a1_deposito',
      kind: 'build',
      buildingKind: BuildingKind.MILL,
      count: 1,
      hidden: true,
      title: 'Acto I · Levanta un depósito para las cosechas',
    },
    {
      id: 'a1_talleres',
      kind: 'build',
      buildingKind: BuildingKind.INSTITUTE,
      count: 1,
      hidden: true,
      title: 'Acto I · Construye los talleres de Conchopata',
    },
    {
      id: 'a1_vasijas',
      kind: 'research',
      tech: 'wari_ceramics',
      hidden: true,
      title: 'Acto I · Aprende la técnica de los alfares de Conchopata',
    },
    {
      id: 'a1_excedente',
      kind: 'gather',
      stockpile: { food: 150, wood: 80 },
      hidden: true,
      title: 'Acto I · Guarda el excedente: 150 de comida y 80 de madera',
    },
    {
      id: 'a1_templo_d',
      kind: 'inspect',
      heritageIds: ['wari_conchopata_d'],
      optional: true,
      title: 'Acto I · Visita el templo en D de Conchopata',
      reward: 'Solo historia: qué se hacía en el templo en D',
    },
    // --- Act II: the capital ---
    {
      id: 'a2_acopio',
      kind: 'gather',
      stockpile: { stone: 120, wood: 80, food: 120 },
      // The ring marks the northern quarries; the stockpile counts in the depot.
      pos: WARI_QUARRIES_AT,
      radius: 30,
      hidden: true,
      title: 'Acto II · Reúne en el depósito: 120 de piedra, 80 de madera y 120 de comida',
    },
    {
      // The old sunken temple is dismantled before the patio groups go up over it: the first work turn.
      id: 'a2_desmonte',
      kind: 'hold',
      pos: WARI_PATIOS,
      radius: 22,
      ...WARI_WORK_TURN,
      unitKind: UnitKind.WORKER,
      afterPhase: 'patio_works',
      hidden: true,
      title: 'Acto II · Desmonta el viejo templo hundido de Moraduchayuq',
    },
    {
      id: 'a2_piedra',
      kind: 'deliver',
      resource: 'stone',
      count: 100,
      step: 50,
      heritageId: 'wari_moraduchayuq',
      pos: WARI_PATIOS,
      radius: 24,
      hidden: true,
      title: 'Acto II · Entrega 100 de piedra para los muros de Moraduchayuq',
    },
    {
      id: 'a2_obra',
      kind: 'hold',
      pos: WARI_PATIOS,
      radius: 22,
      ...WARI_WORK_TURN,
      consume: { ...WARI_WORK_TURN.consume, materials: { stone: 50 } },
      unitKind: UnitKind.WORKER,
      afterPhase: 'patio_groups',
      raisesPhase: 'patio_groups',
      requires: 'a2_piedra',
      hidden: true,
      title: 'Acto II · Levanta los patios y galerías de Moraduchayuq',
    },
    {
      id: 'a2_sector',
      kind: 'hold',
      pos: WARI_SECTOR_AT,
      radius: 24,
      time: 20,
      consume: { resource: 'food', perSecond: 1.0, store: BuildingKind.MILL, materials: { stone: 50, wood: 30 } },
      unitKind: UnitKind.WORKER,
      awaitsCall: true,
      startsAt: { heritageId: 'wari_galeria', label: '🏗️ Iniciar construcción' },
      raisesBuild: 'wari_galeria',
      hidden: true,
      title: 'Acto II · Levanta el recinto administrativo y sus galerías',
    },
    {
      id: 'a2_cheqo',
      kind: 'hold',
      pos: WARI_CHEQO_AT,
      radius: 22,
      time: 15,
      consume: { resource: 'food', perSecond: 1.0, store: BuildingKind.MILL, materials: { stone: 50 } },
      unitKind: UnitKind.WORKER,
      awaitsCall: true,
      startsAt: { heritageId: 'wari_cheqo_wasi', label: '🏗️ Iniciar construcción' },
      raisesBuild: 'wari_cheqo_wasi',
      optional: true,
      hidden: true,
      title: 'Acto II · Acondiciona las cámaras de Cheqo Wasi',
      reward: 'Las cámaras quedan en pie en tu capital',
    },
    {
      id: 'a2_viviendas',
      kind: 'build',
      buildingKind: BuildingKind.HOUSE,
      count: 4,
      newOnly: true,
      pos: { dx: 0.47 * WARI_MAP_SIZE, dz: 0.55 * WARI_MAP_SIZE },
      radius: 32,
      hidden: true,
      title: 'Acto II · Levanta cuatro viviendas en la capital',
    },
    {
      id: 'a2_ofrenda',
      kind: 'hold',
      pos: WARI_PLAZA_AT,
      radius: 20,
      time: 15,
      minUnits: 3,
      unitKind: UnitKind.WORKER,
      consume: { resource: 'food', perSecond: 1, store: BuildingKind.MILL, materials: { wood: 30 } },
      requiresAll: ['a2_sector', 'a2_viviendas'],
      hidden: true,
      title: 'Acto II · Reúne a la ciudad y celebra la ofrenda en la plaza',
    },
    {
      id: 'a2_recorrido',
      kind: 'inspect',
      heritageIds: ['wari_cheqo_wasi', 'wari_galeria', 'wari_mural'],
      optional: true,
      hidden: true,
      inspectRadius: 10,
      title: 'Acto II · Recorre la capital: Cheqo Wasi, los grandes recintos y los muros pintados',
      reward: 'Solo historia: cómo era la capital wari',
    },
    // --- Act III: the territorial network ---
    {
      id: 'a3_red',
      kind: 'network',
      buildingKind: BuildingKind.MARKET,
      count: 2,
      nodes: [WARI_NODE_A, WARI_NODE_B],
      radius: wariLength(16),
      requires: 'a2_ofrenda',
      hidden: true,
      title: 'Acto III · Funda dos centros provinciales en la red de caminos',
    },
    // Each provincial centre is a cell: the administrative seat, its depot and a flow of goods.
    {
      id: 'a3_deposito_a',
      kind: 'build',
      buildingKind: BuildingKind.MILL,
      count: 1,
      pos: WARI_NODE_A,
      radius: wariLength(16),
      // The prerequisite also repairs old saves: the objective is new, and its activating
      // trigger already fired in a save written before it existed (Mission.applySave).
      requires: 'a3_red',
      hidden: true,
      title: 'Acto III · Levanta el depósito del centro del sur',
    },
    {
      id: 'a3_deposito_b',
      kind: 'build',
      buildingKind: BuildingKind.MILL,
      count: 1,
      pos: WARI_NODE_B,
      radius: wariLength(16),
      requires: 'a3_red',
      hidden: true,
      title: 'Acto III · Levanta el depósito del centro del norte',
    },
    {
      id: 'a3_abasto_a',
      kind: 'supply',
      pos: WARI_NODE_A,
      radius: wariLength(16),
      count: 2,
      resource: 'food',
      amount: 40,
      // The goods must come from the other centre, not from a market beside the target.
      from: WARI_NODE_B,
      fromRadius: wariLength(16),
      requires: 'a3_deposito_a',
      hidden: true,
      title: 'Acto III · Lleva comida al centro del sur: dos caravanas desde el norte',
    },
    {
      id: 'a3_abasto_b',
      kind: 'supply',
      pos: WARI_NODE_B,
      radius: wariLength(16),
      count: 1,
      resource: 'stone',
      amount: 40,
      from: WARI_NODE_A,
      fromRadius: wariLength(16),
      requires: 'a3_deposito_b',
      hidden: true,
      title: 'Acto III · Lleva piedra al centro del norte: una caravana desde el sur',
    },
    {
      id: 'a3_quipus',
      kind: 'research',
      tech: 'quipus_watchers',
      optional: true,
      hidden: true,
      title: 'Acto III · Desarrolla la administración con quipus',
      reward: 'Tus unidades y edificios ven más lejos; abre el tercer centro',
    },
    {
      id: 'a3_mantener',
      kind: 'hold',
      pos: WARI_JUNCTION,
      radius: wariLength(14),
      time: 45,
      minUnits: 3,
      requiresAll: ['a3_abasto_a', 'a3_abasto_b'],
      // The road administration eats while it keeps the two centres talking: the drought bites here.
      consume: { resource: 'food', perSecond: 2, store: BuildingKind.MILL },
      hidden: true,
      title: 'Acto III · Mantén la red operativa en la confluencia',
    },
    {
      id: 'bonus_riego',
      kind: 'research',
      tech: 'irrigation_canal',
      optional: true,
      hidden: true,
      title: 'Acto III · Investiga los canales de regadío: ayudan contra la sequía',
      reward: '+15% de recolección de comida',
    },
    {
      id: 'bonus_red',
      kind: 'build',
      buildingKind: BuildingKind.MARKET,
      count: 1,
      pos: WARI_BONUS_NODE,
      radius: wariLength(16),
      // The third centre is the reward of the administrative tech, not another copy of the loop.
      requires: 'a3_quipus',
      optional: true,
      hidden: true,
      title: 'Amplía la red con un tercer centro',
      reward: 'Otra plaza para tus caravanas',
    },
    {
      id: 'bonus_sostener',
      kind: 'supply',
      pos: WARI_BONUS_NODE,
      radius: wariLength(16),
      count: 2,
      resource: 'food',
      amount: 40,
      optional: true,
      hidden: true,
      title: 'Abastece el tercer centro: dos caravanas',
      reward: 'Solo historia: una red wari de tres centros',
    },
    // --- Act IV: Cerro Baúl ---
    {
      id: 'a4_camino',
      kind: 'reach',
      pos: WARI_BAUL_AT,
      radius: 22,
      hidden: true,
      title: 'Acto IV · Llega a Cerro Baúl por la ruta del sur',
    },
    {
      id: 'a4_centro',
      kind: 'build',
      buildingKind: BuildingKind.MARKET,
      count: 1,
      pos: WARI_BAUL_AT,
      radius: 26,
      hidden: true,
      title: 'Acto IV · Levanta el centro wari en Cerro Baúl',
    },
    {
      id: 'a4_abastecer',
      kind: 'supply',
      pos: WARI_BAUL_AT,
      radius: 28,
      count: 1,
      resource: 'food',
      amount: 40,
      hidden: true,
      title: 'Acto IV · Abastece el enclave con una caravana (comida)',
    },
    {
      id: 'a4_convivencia',
      kind: 'deliver',
      resource: 'food',
      count: 100,
      step: 50,
      heritageId: 'wari_tiahuanaco_sector',
      pos: WARI_TIAHUANACO_AT,
      radius: 22,
      hidden: true,
      title: 'Acto IV · Establece contacto con el sector tiahuanaco',
    },
    {
      id: 'a4_sequia',
      kind: 'hold',
      pos: WARI_BAUL_AT,
      radius: 24,
      time: 45,
      minUnits: 2,
      consume: { resource: 'food', perSecond: 2.5, store: BuildingKind.MILL },
      hidden: true,
      title: 'Acto IV · Sostén el enclave durante la sequía',
    },
    {
      id: 'a4_recorrido',
      kind: 'inspect',
      heritageIds: ['wari_cerro_baul', 'wari_tiahuanaco_sector'],
      optional: true,
      hidden: true,
      inspectRadius: 12,
      title: 'Acto IV · Recorre el enclave y el sector tiahuanaco',
      reward: 'Solo historia: cómo convivían wari y tiahuanaco',
    },
  ],
  triggers: [
    {
      id: 't_dial_0',
      condition: { type: 'time', seconds: 20 },
      effects: [
        {
          type: 'dialogue',
          text: 'Conchopata vive del campo y del taller. Prepara andenes junto al canal: el agua del valle decide la cosecha.',
        },
      ],
    },
    {
      id: 't_a1_andenes',
      condition: { type: 'objective', objectiveId: 'a1_andenes', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Los andenes están listos. Abre la compuerta del canal para regarlos: su toma está al oeste del asentamiento.',
        },
        { type: 'objective', objectiveId: 'a1_canal', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a1_canal',
      condition: { type: 'objective', objectiveId: 'a1_canal', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'El agua corre hacia los campos. Guarda la cosecha en un depósito: sus reservas alimentarán a los canteros y a la red.',
        },
        { type: 'objective', objectiveId: 'a1_deposito', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a1_deposito',
      condition: { type: 'objective', objectiveId: 'a1_deposito', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'El depósito está en pie. Los talleres de Conchopata transforman la producción en bienes que el estado necesita: levántalos.',
        },
        { type: 'objective', objectiveId: 'a1_talleres', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a1_talleres',
      condition: { type: 'objective', objectiveId: 'a1_talleres', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Los alfares de Conchopata hacían desde grandes urnas ceremoniales, rotas a propósito en ofrendas, hasta tinajas de uso diario. Aprende su técnica: más carga para los obreros y la red.',
        },
        { type: 'objective', objectiveId: 'a1_vasijas', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a1_vasijas',
      condition: { type: 'objective', objectiveId: 'a1_vasijas', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Vasijas mejores aguantan más grano y más viaje. Reúne el excedente que sostendrá la gran obra de la capital.',
        },
        { type: 'objective', objectiveId: 'a1_excedente', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a1_excedente',
      condition: { type: 'objective', objectiveId: 'a1_excedente', state: 'completed' },
      effects: [
        {
          type: 'act',
          kicker: 'Acto II · La capital',
          title: 'El corazón de Wari',
          image: 'media/wari/intro-complejo.webp',
          text: 'Con excedente, Conchopata sostiene la obra de la capital. Wari crece por sectores: patios, galerías, recintos amurallados, cámaras funerarias y espacios ceremoniales. Reúne materiales en el depósito y empieza por Moraduchayuq.',
        },
        { type: 'camera', pos: { ref: 'site', dx: 0, dz: 0 } },
        { type: 'reveal', heritageId: 'wari_moraduchayuq' },
        { type: 'objective', objectiveId: 'a2_acopio', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a2_acopio',
      condition: { type: 'objective', objectiveId: 'a2_acopio', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Los materiales esperan en el depósito. En Moraduchayuq, los canteros desmontan primero el viejo templo hundido: lleva obreros y mantén comida en el depósito.',
        },
        { type: 'objective', objectiveId: 'a2_desmonte', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a2_desmonte',
      condition: { type: 'objective', objectiveId: 'a2_desmonte', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'patio_works' },
        {
          type: 'dialogue',
          text: 'El templo viejo cayó. Los patios wari se construían por módulos: un patio cuadrado rodeado de galerías, repetido. Lleva piedra a la obra.',
          duration: 9,
        },
        { type: 'objective', objectiveId: 'a2_piedra', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a2_piedra',
      condition: { type: 'objective', objectiveId: 'a2_piedra', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'La piedra está en la obra. Deja obreros en Moraduchayuq y comida en el depósito: los canteros levantan los patios.',
        },
        { type: 'objective', objectiveId: 'a2_obra', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a2_obra',
      condition: { type: 'objective', objectiveId: 'a2_obra', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'patio_groups' },
        {
          type: 'dialogue',
          text: 'Los patios de Moraduchayuq están en pie. La capital necesita el recinto administrativo, las cámaras de Cheqo Wasi y las viviendas de quienes trabajan en ella.',
        },
        { type: 'objective', objectiveId: 'a2_viviendas', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a2_sector',
      condition: { type: 'objective', objectiveId: 'a2_sector', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Las galerías del recinto reúnen y administran. Los centros provinciales repetirán esa celda de patio y galerías; el depósito del juego es una abstracción, porque no se ha documentado un almacenamiento estatal a gran escala.',
        },
      ],
    },
    {
      id: 't_a2_cheqo',
      condition: { type: 'objective', objectiveId: 'a2_cheqo', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Las cámaras de Cheqo Wasi guardan los enterramientos de los principales. La piedra labrada de Wari no es la mampostería inca posterior.',
        },
      ],
    },
    {
      id: 't_a2_viviendas',
      condition: { type: 'objective', objectiveId: 'a2_viviendas', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Las familias de la capital ya tienen dónde vivir. Cuando los sectores estén listos, reúne a la ciudad y celebra la ofrenda en la plaza.',
        },
        { type: 'objective', objectiveId: 'a2_ofrenda', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a2_recorrido', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a2_ofrenda',
      condition: { type: 'objective', objectiveId: 'a2_ofrenda', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'in_use' },
        {
          type: 'act',
          kicker: 'Acto III · La red',
          title: 'Los caminos del estado',
          image: 'media/wari/cine-camino.webp',
          text: 'La capital está en uso. El estado sale del valle: funda centros en los caminos, dótalos de depósito y mantenlos con caravanas. La integración de las regiones fue diversa: no fue una conquista militar uniforme.',
        },
        { type: 'objective', objectiveId: 'a3_red', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a3_quipus', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'bonus_riego', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a3_red',
      condition: { type: 'objective', objectiveId: 'a3_red', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Los centros están enlazados. Cada centro provincial es una celda: la sede administrativa, su depósito y el flujo de bienes entre ambos. Levanta los dos depósitos.',
        },
        { type: 'objective', objectiveId: 'a3_deposito_a', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a3_deposito_b', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'bonus_red', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a3_deposito_a',
      condition: { type: 'objective', objectiveId: 'a3_deposito_a', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'El centro del sur ya guarda. Forma caravanas y llévalas al sur desde el norte: cada llegada descarga comida del depósito y cuenta como abasto.',
        },
        { type: 'objective', objectiveId: 'a3_abasto_a', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a3_deposito_b',
      condition: { type: 'objective', objectiveId: 'a3_deposito_b', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'El centro del norte guarda sus reservas. Llévale piedra desde el sur: la red no solo recibe, también devuelve lo que cada centro necesita.',
        },
        { type: 'objective', objectiveId: 'a3_abasto_b', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a3_abasto_a',
      condition: { type: 'objective', objectiveId: 'a3_abasto_a', state: 'completed' },
      effects: [
        // The Quelccaya ice cores record a long drought around AD 562-594: the evidence is
        // palaeoclimatic, its relation to Wari's expansion a hypothesis (the dialogue says so).
        { type: 'environment', event: 'drought' },
        {
          type: 'dialogue',
          text: 'Las lluvias fallan. Los Andes conocieron sequías largas: el hielo del Quelccaya registra una hacia 562–594 d.C., justo antes del auge wari; su relación con la expansión es una hipótesis, no una causa demostrada. Los andenes rinden menos y el canal se seca: guarda comida y sigue abasteciendo desde el norte.',
          duration: 10,
        },
      ],
    },
    {
      id: 't_a3_abasto_b',
      condition: { type: 'objective', objectiveId: 'a3_abasto_b', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Los dos centros intercambian bienes bajo la sequía. La red se sostiene con lo que circula: mantén la administración de la confluencia.',
        },
        { type: 'objective', objectiveId: 'a3_mantener', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a3_mantener',
      condition: { type: 'objective', objectiveId: 'a3_mantener', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'frontier' },
        {
          type: 'act',
          kicker: 'Acto IV · Cerro Baúl',
          title: 'Dos sociedades en la frontera',
          image: 'media/wari/intro-frontera.webp',
          text: 'Al sureste, en la ruta hacia Moquegua, Wari levantó Cerro Baúl junto a colonias tiahuanaco. No hubo allí una guerra permanente documentada: el juego representa presencia, abasto y convivencia, no una invasión.',
        },
        { type: 'explore', pos: WARI_BAUL_AT, radius: 46 },
        { type: 'camera', pos: WARI_BAUL_AT, zoom: 42, seconds: 2.4 },
        { type: 'objective', objectiveId: 'a4_camino', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a4_recorrido', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a4_camino',
      condition: { type: 'objective', objectiveId: 'a4_camino', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Cerro Baúl domina el valle alto de Moquegua. Levanta aquí un centro, abastécelo con una caravana y trata con el sector tiahuanaco.',
        },
        { type: 'objective', objectiveId: 'a4_centro', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a4_convivencia', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a4_centro',
      condition: { type: 'objective', objectiveId: 'a4_centro', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'El centro wari está en la mesa. Con su depósito en pie, las caravanas podrán abastecerlo.',
        },
        { type: 'objective', objectiveId: 'a4_abastecer', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a4_convivencia',
      condition: { type: 'objective', objectiveId: 'a4_convivencia', state: 'completed' },
      effects: [
        // The goods handed over come back as exchange silver: an abstraction of the frontier exchange.
        { type: 'resources', amount: { silver: 80 } },
        {
          type: 'dialogue',
          text: 'El contacto con el sector tiahuanaco se mantiene en paz. Las dos esferas convivieron a la vista una de otra, con poco intercambio documentado y sin guerra conocida; los bienes que recibes son una abstracción del juego.',
        },
      ],
    },
    {
      id: 't_a4_abastecer',
      condition: { type: 'objective', objectiveId: 'a4_abastecer', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'El enclave tiene víveres. Sostén la plaza durante la sequía: dos personas y comida en el depósito hasta que la red aguante.',
        },
        { type: 'objective', objectiveId: 'a4_sequia', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a4_sequia',
      condition: { type: 'objective', objectiveId: 'a4_sequia', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'late' },
        {
          type: 'dialogue',
          text: 'La red y el enclave se sostienen. El Horizonte Medio no cayó por una sola causa: hacia 1000–1100 d.C. los grandes centros se debilitaron entre presiones climáticas, políticas y económicas, y el Intermedio Tardío reorganizó los Andes. En Cerro Baúl, los wari elaboraban chicha de molle en una gran cervecería; al abandonar la mesa, hacia el 1000 d.C., quemaron el recinto de festines y rompieron sus vasijas en un ritual de cierre.',
          duration: 10,
        },
      ],
    },
    {
      id: 't_bonus_red',
      condition: { type: 'objective', objectiveId: 'bonus_red', state: 'completed' },
      effects: [{ type: 'objective', objectiveId: 'bonus_sostener', state: 'activate', announce: true }],
    },
    {
      id: 't_dial_1',
      condition: { type: 'time', seconds: 200 },
      effects: [
        {
          type: 'dialogue',
          text: 'En el altiplano, Tiahuanaco comparte con Wari la imagen del dios de los báculos: dos estados coetáneos que se vigilan a distancia, sin una guerra única documentada.',
        },
      ],
    },
    {
      id: 't_dial_2',
      condition: { type: 'time', seconds: 420 },
      effects: [
        {
          type: 'dialogue',
          text: 'Los caminos wari unieron valles y centros; muchos tramos fueron reutilizados siglos después por el Qhapaq Ñan inca. La extensión y la autoría de la red se discuten.',
        },
      ],
    },
  ],
};
