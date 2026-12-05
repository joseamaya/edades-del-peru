import { Era, CivId, HistoricalPeriod, UnitKind, BuildingKind } from '../../../core/types';
import type { MissionDef } from '../../types';
import { CHANCA_MAP_SIZE, chancaLength } from '../../../model/defs/chancaSite';

// The field is sampled mirrored east-west (`chancaPoint`, `CHANCA_SITE_HEIGHTMAP`): the Chancas came from the
// west and north-west (Sarmiento ch. XXVI: Ichupampa, five leagues west of Cusco; Cieza, Señorío ch. XLV: by
// Vilcaconga onto Carmenca, over the city's north-west), so Cusco sits south-east and their camp north-west.
// Where the Chanca columns converge: the camp's edge, not the blocked centre of its buildings.
const CHANCA_CAMP_STAND = { ref: 'player' as const, dx: -chancaLength(6), dz: chancaLength(4) };
/** The Chanca camp, standing in for Ichupampa (normalized); its centre is tagged `centro_chanca`. */
const CHANCA_CITY = { x: 0.2275, z: 0.38 } as const;
/** Cusco and the player's base, the pampa between the armies and the Chanca camp's terrace (normalized). */
const CHANCA_CUSCO = { x: 0.64, z: 0.62 } as const;
const CHANCA_PAMPA = { x: 0.5, z: 0.5 } as const;
const CHANCA_HEIGHTS = { x: 0.2975, z: 0.38 } as const;
// The two columns' entries off the player's base: the first by Carmenca (north-west), the second by the
// Apurímac road from the west.
const CHANCA_WAVE_CARMENCA = { ref: 'player' as const, dx: -chancaLength(34), dz: -chancaLength(20) };
const CHANCA_WAVE_WEST = { ref: 'player' as const, dx: -chancaLength(40), dz: chancaLength(4) };

/** A normalized layout point, or an offset from the player's base, in world metres for the cinema map. */
const world = (p: { x: number; z: number }) => ({ x: p.x * CHANCA_MAP_SIZE, z: p.z * CHANCA_MAP_SIZE });
const fromCusco = (p: { dx: number; dz: number }) => ({
  x: CHANCA_CUSCO.x * CHANCA_MAP_SIZE + p.dx,
  z: CHANCA_CUSCO.z * CHANCA_MAP_SIZE + p.dz,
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
        view: { x: 34, z: 56, size: 156 },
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
      text: 'Cusi Yupanqui manda la defensa desde los pucarás. Sostén el Cusco ocho minutos frente a las columnas chancas y mantén con vida al príncipe: sin él, la defensa se deshace.',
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
  map: { seed: 1438, type: 'andes', size: CHANCA_MAP_SIZE },
  // 256 m / (2.4 m/s × 0.75) ≈ 2:22, the model-mission crossing band.
  unitSpeedScale: 0.75,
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
      keepout: [{ x: CHANCA_HEIGHTS.x, z: CHANCA_HEIGHTS.z, rx: 0.1, rz: 0.09 }],
      buildKeepout: [{ x: CHANCA_HEIGHTS.x, z: CHANCA_HEIGHTS.z, rx: 0.085, rz: 0.075 }],
    },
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
  timeOfDay: 'dusk',
  startingEra: Era.TAHUANTINSUYO,
  startingResources: { food: 700, wood: 600, silver: 400, stone: 200 },
  start: {
    enemyOpeningUnits: false,
    buildings: [
      { kind: BuildingKind.FORTRESS, dx: -chancaLength(9), dz: -chancaLength(7) },
      { kind: BuildingKind.FORTRESS, dx: chancaLength(9), dz: -chancaLength(7) },
      { kind: BuildingKind.FORTRESS, dx: -chancaLength(9), dz: chancaLength(7) },
      { kind: BuildingKind.FORTRESS, dx: chancaLength(9), dz: chancaLength(7) },
    ],
    units: [
      { kind: UnitKind.INCA_WARRIOR, dx: chancaLength(8), dz: chancaLength(8), tag: 'cusi_yupanqui', count: 1 },
      { kind: UnitKind.SOLDIER, dx: chancaLength(6), dz: chancaLength(10), count: 6 },
      { kind: UnitKind.INCA_SLINGER, dx: chancaLength(10), dz: chancaLength(10), count: 2 },
    ],
  },
  mark: [
    { tag: 'cusco', kind: BuildingKind.CENTER, owner: 0 },
    { tag: 'centro_chanca', kind: BuildingKind.CENTER, owner: 1 },
  ],
  // The Chanca host is a marching army: its camp and a scripted city garrison, no peasant economy.
  // A field battle: the garrison opens at the centre and the host keeps the AI's own attacks, which can
  // pull it and the columns toward the player's base after their authored move.
  enemy: { active: true, difficulty: 'hard', aggression: 1.3, economy: false },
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
  buildingNames: {
    [BuildingKind.FORTRESS]: 'Pucará',
    [BuildingKind.ARSENAL]: 'Casa de armas',
  },
  objectives: [
    { id: 'obj_defend', kind: 'defend', entityTag: 'cusco', time: 480, title: 'Defiende el Cusco 8 minutos' },
    {
      id: 'obj_kill',
      kind: 'destroy',
      entityTag: 'centro_chanca',
      hidden: true,
      requires: 'obj_defend',
      title: 'Contraataca y destruye el campamento chanca de Ichupampa',
    },
    { id: 'obj_cusi', kind: 'protect', entityTag: 'cusi_yupanqui', title: 'Mantén con vida a Cusi Yupanqui' },
    {
      id: 'obj_persecucion',
      kind: 'reach',
      pos: { ref: 'site', dx: -chancaLength(30), dz: chancaLength(10) },
      radius: chancaLength(10),
      hidden: true,
      requires: 'obj_kill',
      title: 'Persigue a los chancas hacia Andahuaylas',
    },
  ],
  triggers: [
    {
      // The Chanca centre is not empty: with no peasant economy the host still garrisons it. The guard
      // opens on the centre, so `obj_kill` is contested while it stands; the AI's own offensive can pull
      // it away later.
      id: 't_guarnicion',
      condition: { type: 'time', seconds: 0.5 },
      effects: [
        {
          type: 'reinforce',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 5 },
            { kind: UnitKind.MUSKETEER, count: 2 },
          ],
          pos: { dx: CHANCA_CITY.x * CHANCA_MAP_SIZE, dz: CHANCA_CITY.z * CHANCA_MAP_SIZE },
          radius: chancaLength(4),
          // `reinforce` defaults to an attack-move on the player's camp; this garrison opens holding its post,
          // but the AI's strategic offensive can later pull it toward the player's base.
          objective: 'position',
        },
      ],
    },
    {
      id: 't_dial_0',
      condition: { type: 'time', seconds: 15 },
      effects: [
        {
          type: 'act',
          kicker: 'Acto I · La defensa del Cusco',
          title: 'La pampa de sangre',
          image: 'media/chanca/intro-cusco.webp',
          text: 'Los chancas creen que huiremos como los nobles. Atacarán el Cusco por varios lados: defiéndelo y sostén la pampa antes de pensar en el contraataque.',
        },
        {
          type: 'dialogue',
          text: 'Los chancas creen que huiremos como los nobles. ¡Aquí se defiende el Cusco!',
        },
      ],
    },
    {
      id: 't_wave_1',
      condition: { type: 'time', seconds: 90 },
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: [{ kind: UnitKind.SOLDIER, count: 6 }],
          // The line says «por Carmenca»: enter from the north-west instead of materialising at the camp.
          spawn: CHANCA_WAVE_CARMENCA,
          pos: CHANCA_CAMP_STAND,
          target: CHANCA_CAMP_STAND,
          radius: chancaLength(6),
        },
        { type: 'dialogue', text: '¡Los chancas de Asto Huaraca bajan por Carmenca! ¡A las armas!' },
      ],
    },
    {
      id: 't_defend',
      condition: { type: 'objective', objectiveId: 'obj_defend', state: 'completed' },
      effects: [
        {
          type: 'act',
          kicker: 'Acto II · El contraataque',
          title: 'Ichupampa',
          image: 'media/chanca/intro-pampa.webp',
          text: 'El Cusco resiste. Los chancas se repliegan a su campamento de Ichupampa, al oeste: marcha sobre él y destruye el campamento de Asto Huaraca y Tomay Huaraca.',
        },
        {
          type: 'dialogue',
          text: 'El Cusco resiste. ¡Marcha al oeste, a Ichupampa, y destruye el campamento chanca!',
        },
        { type: 'objective', objectiveId: 'obj_kill', state: 'activate' },
      ],
    },
    {
      id: 't_kill',
      condition: { type: 'objective', objectiveId: 'obj_kill', state: 'completed' },
      effects: [
        {
          type: 'act',
          kicker: 'Acto III · Andahuaylas',
          title: 'El camino a Pachacútec',
          image: 'media/chanca/intro-andahuaylas.webp',
          text: 'El campamento ha caído. Persigue a los restos chancas hacia Andahuaylas: la victoria se cierra en el camino, y Cusi Yupanqui asumirá el poder como Pachacútec.',
        },
        { type: 'objective', objectiveId: 'obj_persecucion', state: 'activate' },
      ],
    },
    {
      id: 't_wave_2',
      condition: { type: 'time', seconds: 200 },
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 5 },
            { kind: UnitKind.MUSKETEER, count: 2 },
          ],
          spawn: CHANCA_WAVE_WEST,
          pos: CHANCA_CAMP_STAND,
          target: CHANCA_CAMP_STAND,
          radius: chancaLength(6),
        },
      ],
    },
  ],
};
