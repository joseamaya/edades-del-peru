import { Era, CivId, HistoricalPeriod, UnitKind, BuildingKind } from '../../../core/types';
import { QUIPAIPAN_HEIGHTFIELD } from '../../../model/defs/quipaipanHeightmap';
import type { MissionDef } from '../../types';
import {
  QUIPAIPAN_BRIDGE,
  QUIPAIPAN_CAMP,
  QUIPAIPAN_CUSCO,
  QUIPAIPAN_FIELD,
  QUIPAIPAN_FLANK_NORTH,
  QUIPAIPAN_FLANK_SOUTH,
  QUIPAIPAN_FORD,
  QUIPAIPAN_GULLY,
  QUIPAIPAN_HUASCAR,
  QUIPAIPAN_LITTER,
  QUIPAIPAN_MAP_SIZE,
  QUIPAIPAN_QOLLQA_FRONT,
  QUIPAIPAN_QOLLQAS,
  QUIPAIPAN_QUARRIES,
  QUIPAIPAN_QUIUIPAY,
  QUIPAIPAN_QUIUIPAY_GATE,
  QUIPAIPAN_RAVINE,
  QUIPAIPAN_ROAD,
  QUIPAIPAN_YAUINA,
} from '../../../model/defs/quipaipanCamp';

/**
 * La Guerra Civil on its own 320 m map, told as Sarmiento tells the end of the war (chs. LXIV-LXVII): the march
 * by the Cotabamba road, the first day at Huanacu-pampa (which Huáscar wins by firing the grass), the ambush in
 * the ravine the next day, the capture of Huáscar at his litter, the stratagem with the litter, the rout at the
 * narrow bridge and the victors' headquarters at the houses of Quiuipay. Every place is a world point of
 * `quipaipanCamp.ts`; the map folds some seventy kilometres of road into one valley.
 */
type Point = { readonly x: number; readonly z: number };
/** An absolute mission point. */
const at = (p: Point, dx = 0, dz = 0) => ({ dx: p.x + dx, dz: p.z + dz });
/** A normalized layout point. */
const norm = (p: Point) => ({ x: p.x / QUIPAIPAN_MAP_SIZE, z: p.z / QUIPAIPAN_MAP_SIZE });

/** In front of the qollqa row, and outside the gateway of the houses of Quiuipay. */
const QOLLQAS = at(QUIPAIPAN_QOLLQA_FRONT);
const QUIUIPAY = at(QUIPAIPAN_QUIUIPAY_GATE);
/** The east bank in front of the ford, where Huáscar's men cross towards the ravine. */
const EAST_OF_FORD = at(QUIPAIPAN_FORD, 30, 4);
/** The south end of the narrow bridge, on Huanacu-pampa's side. */
const BRIDGE_SOUTH = at(QUIPAIPAN_BRIDGE, 0, 16);
/** Where the routed Cusco host runs to: the valley north of the bridge, on the road to the city. */
const BEYOND_BRIDGE = at(QUIPAIPAN_BRIDGE, 0, -40);
/** A work turn: the crew eats from the store while it works. */
const WORK_TURN = { consume: { resource: 'food' as const, perSecond: 1.5 } };

export const m6bGuerraCivil: MissionDef = {
  id: 'm6b_guerra_civil',
  commanders: ['atahualpa', 'huascar', 'chalcuchimac', 'quizquiz', 'tomay_rima', 'arampa_yupanqui'],
  title: 'La Guerra Civil',
  subtitle: 'Cusco–Quito · c. 1529–1532',
  history:
    'Tras la muerte de Huayna Cápac, el Tahuantinsuyo se divide entre Huáscar, en el Cusco, y Atahualpa, en Quito. La guerra civil enfrenta a los ejércitos incas por el trono.\n' +
    'Los generales de Atahualpa, Chalcuchímac y Quizquiz, bajan hacia el Cusco por el camino de Cotabamba. Llena las qollqas, cruza el río, resiste en Huanacu-pampa, tiende la emboscada en la quebrada, captura a Huáscar y ocupa las casas de Quiuipay, a media legua del Cusco.',
  victory:
    'El ejército de Atahualpa vence: Chalcuchímac saca a Huáscar de su litera en la quebrada, rompe a su ejército con la litera del Inca y hace de las casas de Quiuipay su cuartel. Los ayllus del Cusco salen a reconocer a Atahualpa. Poco después llega Cusi Yupanqui y mata a las mujeres, los hijos y los parientes de Huáscar. Atahualpa, que espera en Cajamarca, tiene el Tahuantinsuyo cuando los españoles ya están en la costa norte.',
  defeat: 'El ejército de Huáscar resiste y el trono del Tahuantinsuyo queda en disputa.',
  period: HistoricalPeriod.LATE_HORIZON,
  tutorial: true,
  modelMission: true,
  narrator: 'Atahualpa',
  // Played as a letterboxed film: two in-engine stills and a campaign map drawn from this terrain. The intro
  // states the march and the battle, not their outcome: the capture and Cajamarca belong to the act cards and
  // the epilogue.
  introStyle: 'cinema',
  intro: [
    {
      kicker: 'Cusco–Quito · c. 1529–1532',
      title: 'La Guerra Civil',
      text: 'Tras la muerte de Huayna Cápac, el Tahuantinsuyo se divide entre Huáscar, en el Cusco, y Atahualpa, en Quito. La guerra civil enfrenta a los dos ejércitos incas por el trono.',
      seconds: 11,
      source: 'docs/historia/campanas/guerra_civil_inca.md',
      image: 'media/cusco-inca/cine-cusco.webp',
      motion: 'push',
    },
    {
      kicker: 'Cotabamba · 1532',
      title: 'El camino de Cotabamba',
      text: 'Atahualpa no va al frente: desde el norte envía sus órdenes por chasqui. Sus generales Chalcuchímac y Quizquiz dejan el camino real en Curahuasi para no cruzar el puente del Apurímac y bajan por el camino de Cotabamba. Huáscar sale del Cusco a su encuentro con todo su ejército.',
      seconds: 17,
      source: 'docs/historia/campanas/guerra_civil_inca.md',
      map: {
        // The whole map: the camp in the north-west, the river round the plateau, Cusco in the north-east.
        view: { x: 0, z: 0, size: 320 },
        marks: [
          { ...QUIPAIPAN_CAMP, label: 'Curahuasi', side: 'place' },
          { ...QUIPAIPAN_FIELD, label: 'Huanacu-pampa', side: 'place' },
          { ...QUIPAIPAN_CUSCO, label: 'Cusco', side: 'place' },
          { ...QUIPAIPAN_CAMP, label: 'Chalcuchímac y Quizquiz', side: 'player', delay: 0.6 },
          { ...QUIPAIPAN_HUASCAR, label: 'Huáscar', side: 'enemy', delay: 1 },
        ],
        routes: [
          {
            side: 'player',
            label: 'Camino de Cotabamba',
            points: [QUIPAIPAN_CAMP, QUIPAIPAN_ROAD, QUIPAIPAN_RAVINE, QUIPAIPAN_FORD, QUIPAIPAN_FIELD],
            delay: 1.6,
            draw: 3.2,
          },
          {
            side: 'enemy',
            label: 'Ejército del Cusco',
            dashed: true,
            points: [QUIPAIPAN_CUSCO, QUIPAIPAN_QUIUIPAY_GATE, QUIPAIPAN_BRIDGE, QUIPAIPAN_HUASCAR],
            delay: 5,
          },
        ],
      },
    },
    {
      kicker: 'Tu mando',
      title: 'Presenta batalla',
      text: "El ejército vive de las qollqas del camino: con la mit'a del valle, llénalas antes de marchar. Quizquiz y Chalcuchímac mandan el ejército; si cae uno de los dos, la campaña se pierde. Cruza el Cotabamba y busca a Huáscar: el Cusco no reconocerá a Atahualpa mientras Huáscar siga libre.",
      seconds: 18,
      source: 'docs/historia/campanas/guerra_civil_inca.md',
      image: 'media/cusco-inca/cine-quipaipan.webp',
      motion: 'pan-right',
    },
  ],
  epilogueImage: 'media/cusco-inca/intro-epilogo.webp',
  playerCiv: CivId.INCA,
  enemyCiv: CivId.INCA,
  playerName: 'Ejército de Atahualpa',
  enemyName: 'Ejército de Huáscar',
  playerColor: '#c8a040',
  enemyColor: '#b03028',
  map: { seed: 1532, type: 'andes', size: QUIPAIPAN_MAP_SIZE },
  // 320 m / (2.4 m/s × 0.9) ≈ 2:28, the 320 m model-mission crossing band.
  unitSpeedScale: 0.9,
  region: 'high_andes',
  layout: {
    // Act IV's quarries at the foot of the sierra beside Quiuipay, on any seed (drawn large, like Caral's).
    quarries: QUIPAIPAN_QUARRIES.map((q) => ({ ...norm(q), amount: 260, scale: 2.2 })),
    labels: [
      { text: 'Curahuasi', ...norm(QUIPAIPAN_CAMP), kind: 'settlement' },
      { text: 'Camino de Cotabamba', ...norm(QUIPAIPAN_ROAD), kind: 'region' },
      { text: 'La quebrada', ...norm(QUIPAIPAN_RAVINE), kind: 'region' },
      { text: 'Río Cotabamba', ...norm({ x: 124, z: 286 }), kind: 'water' },
      { text: 'Huanacu-pampa', ...norm(QUIPAIPAN_FIELD), kind: 'region' },
      { text: 'Puente angosto', ...norm(QUIPAIPAN_BRIDGE), kind: 'water' },
      { text: 'Cerro Yauina', ...norm(QUIPAIPAN_YAUINA), kind: 'region' },
      { text: 'Quiuipay', ...norm(QUIPAIPAN_QUIUIPAY), kind: 'settlement' },
      { text: 'Cusco', ...norm(QUIPAIPAN_CUSCO), kind: 'settlement' },
    ],
    base: norm(QUIPAIPAN_CAMP),
    enemyBase: norm(QUIPAIPAN_HUASCAR),
    site: {
      id: 'quipaipan_site',
      y: 5,
      // The same city as m_cusco_1536 (`model/defs/cuscoCity.ts`), moved to the north-east, plus the army's
      // qollqas and the houses of Quiuipay by phase (`quipaipanCamp.ts`); the bundled GLB stays hidden.
      hideModel: true,
      heightField: QUIPAIPAN_HEIGHTFIELD,
      focus: norm(QUIPAIPAN_FIELD),
      // The battle line, the qollqa terrace with its heaps, and the houses of Quiuipay with their gateway.
      keepout: [
        { ...norm(QUIPAIPAN_FIELD), rx: 0.08, rz: 0.07 },
        { ...norm({ x: QUIPAIPAN_QOLLQAS.x - 4, z: QUIPAIPAN_QOLLQAS.z }), rx: 0.035, rz: 0.05 },
        { ...norm({ x: QUIPAIPAN_QUIUIPAY.x, z: QUIPAIPAN_QUIUIPAY.z + 6 }), rx: 0.055, rz: 0.055 },
      ],
      buildKeepout: [
        { ...norm(QUIPAIPAN_FIELD), rx: 0.07, rz: 0.06 },
        { ...norm({ x: QUIPAIPAN_QOLLQAS.x - 4, z: QUIPAIPAN_QOLLQAS.z }), rx: 0.03, rz: 0.045 },
        { ...norm({ x: QUIPAIPAN_QUIUIPAY.x, z: QUIPAIPAN_QUIUIPAY.z + 6 }), rx: 0.05, rz: 0.05 },
      ],
    },
  },
  mapOverrides: { culturalLandscape: null },
  atmosphere: { fogDensity: 0.001, sunWarmth: 1.0, skyTint: '#c9d2d4' },
  timeOfDay: 'morning',
  startingEra: Era.TAHUANTINSUYO,
  // The maize for the qollqas comes from the valley by the camp; the stone for Quiuipay from the quarries by
  // Cusco. The cloth and goods are the Inca's gifts to his soldiers.
  startingResources: { food: 150, wood: 400, silver: 200, stone: 40 },
  start: {
    enemyBase: false,
    enemyOpeningUnits: false,
    buildings: [{ kind: BuildingKind.FORTRESS, dx: 10, dz: -8 }],
    units: [
      { kind: UnitKind.INCA_WARRIOR, dx: 10, dz: -2, count: 1, tag: 'quizquiz' },
      { kind: UnitKind.INCA_WARRIOR, dx: 12, dz: 1, count: 1, tag: 'chalcuchimac' },
      { kind: UnitKind.INCA_WARRIOR, dx: 13, dz: 4, count: 1, tag: 'tomay_rima' },
      { kind: UnitKind.SOLDIER, dx: 14, dz: 8, count: 24 },
      { kind: UnitKind.INCA_SLINGER, dx: 8, dz: 13, count: 12 },
      { kind: UnitKind.SCOUT, dx: 6, dz: -10, count: 2 },
      { kind: UnitKind.WORKER, dx: -6, dz: 10, count: 5 },
    ],
  },
  // Huáscar's army is the authored waves of the two days: no town, no economy and no raids of its own.
  enemy: { active: true, difficulty: 'normal', aggression: 0.4, economy: false, attacks: false },
  // The civil war is fought with Inca melee and slings: no bow, no market and no Amauta conversion.
  allowedUnits: [UnitKind.WORKER, UnitKind.SOLDIER, UnitKind.INCA_WARRIOR, UnitKind.INCA_SLINGER, UnitKind.SCOUT],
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
  allowedTechs: ['cotabamba_quipus', 'chasquis_a_atahualpa', 'irrigation_canal', 'andean_loom', 'quipus_watchers'],
  // The silver slot is what the Inca gave his soldiers (cloth and goods), never pay in coin.
  resourceNames: { silver: 'Ropa y bienes del Inca' },
  resourceIcons: { silver: '🧶' },
  // The farm is named an andén here, so it is drawn as one.
  buildingModels: { [BuildingKind.FARM]: { type: 'anden' } },
  buildingNames: {
    [BuildingKind.FORTRESS]: 'Pucará',
    [BuildingKind.ARSENAL]: 'Casa de armas',
    [BuildingKind.FARM]: 'Andén',
  },
  // Huáscar fires the grass of Huanacu-pampa at the end of the first day (Sarmiento, ch. LXIV); it burns out
  // by the time the army is back across the river.
  fires: [
    { objectiveId: 'a2_linea', until: 'a2_retirada', pos: at(QUIPAIPAN_FIELD), count: 3 },
    { objectiveId: 'a2_linea', until: 'a2_retirada', pos: at(QUIPAIPAN_FIELD, -16, 10), count: 2 },
    { objectiveId: 'a2_linea', until: 'a2_retirada', pos: at(QUIPAIPAN_FIELD, 14, -8), count: 2 },
    { objectiveId: 'a2_linea', until: 'a2_retirada', pos: at(QUIPAIPAN_FIELD, -4, -18), count: 2 },
    { objectiveId: 'a2_linea', until: 'a2_retirada', pos: at(QUIPAIPAN_FIELD, 22, 14), count: 2 },
  ],
  objectives: [
    // --- Act I: the Cotabamba road (Sarmiento ch. LXIV; the qollqas: LeVine 1992) ---
    {
      id: 'a1_maiz',
      kind: 'deliver',
      resource: 'food',
      count: 200,
      step: 50,
      heritageId: 'quipaipan_qollqas',
      pos: QOLLQAS,
      radius: 12,
      title: 'Acto I · Lleva 200 de maíz a las qollqas del camino',
    },
    {
      id: 'a1_quipus',
      kind: 'research',
      tech: 'cotabamba_quipus',
      title: 'Acto I · Cuenta las qollqas: investiga los quipus del camino en el campamento',
    },
    {
      id: 'a1_qollqas',
      kind: 'hold',
      pos: QOLLQAS,
      radius: 10,
      unitKind: UnitKind.WORKER,
      time: 25,
      ...WORK_TURN,
      afterPhase: 'qollqas',
      hidden: true,
      requires: 'a1_maiz',
      title: 'Acto I · Repara y techa las qollqas: mantén obreros en la terraza',
    },
    {
      id: 'a1_camino',
      kind: 'hold',
      pos: at(QUIPAIPAN_ROAD),
      radius: 16,
      minUnits: 10,
      unitKind: UnitKind.SOLDIER,
      time: 5,
      hidden: true,
      requiresAll: ['a1_qollqas', 'a1_quipus'],
      title: 'Acto I · Baja por el camino de Cotabamba con el ejército',
    },
    {
      id: 'a1_vado',
      kind: 'reach',
      pos: at(QUIPAIPAN_FORD, -12, 0),
      radius: 12,
      hidden: true,
      requires: 'a1_camino',
      title: 'Acto I · Busca el vado del Cotabamba al fondo de la quebrada',
    },
    {
      id: 'a1_cruce',
      kind: 'hold',
      pos: at(QUIPAIPAN_FIELD),
      radius: 20,
      minUnits: 10,
      unitKind: UnitKind.SOLDIER,
      time: 8,
      hidden: true,
      requires: 'a1_vado',
      title: 'Acto I · Cruza el vado y forma el ejército en Huanacu-pampa',
    },
    // --- Act II: the first day at Huanacu-pampa (Sarmiento ch. LXIV) ---
    {
      id: 'a2_linea',
      kind: 'hold',
      pos: at(QUIPAIPAN_FIELD),
      radius: 22,
      time: 120,
      // The whole host holds the line, slings included: counting warriors alone left the day without an end
      // when most of them had fallen and the slingers still stood.
      minUnits: 6,
      hidden: true,
      requires: 'a1_cruce',
      title: 'Acto II · Sostén la línea en Huanacu-pampa',
    },
    {
      // A beat: Arampa Yupanqui's flank reaches the line from the small ravine and Tomay Rima falls.
      id: 'a2_tomay',
      kind: 'wait',
      time: 40,
      hidden: true,
      requires: 'a1_cruce',
      title: 'Acto II · El flanco de Arampa Yupanqui',
    },
    {
      // A beat: the second gust of the grass fire catches those still on the plateau.
      id: 'a2_humo',
      kind: 'wait',
      time: 10,
      hidden: true,
      requires: 'a2_linea',
      title: 'Acto II · El pajonal arde',
    },
    {
      id: 'a2_retirada',
      kind: 'hold',
      pos: at(QUIPAIPAN_RAVINE),
      radius: 26,
      // Whatever the first day and the fire have left: the host regroups beyond the river in the night.
      minUnits: 6,
      time: 5,
      hidden: true,
      requires: 'a2_linea',
      title: 'Acto II · Retírate con el ejército al otro lado del Cotabamba',
    },
    // --- Act III: the ravine, the next day (Sarmiento ch. LXV) ---
    {
      id: 'a3_flanco_n',
      kind: 'hold',
      pos: at(QUIPAIPAN_FLANK_NORTH),
      radius: 12,
      minUnits: 5,
      leadTag: 'chalcuchimac',
      time: 10,
      hidden: true,
      requires: 'a2_retirada',
      title: 'Acto III · Aposta a Chalcuchímac en el flanco alto: su gente cubre la quebrada',
    },
    {
      id: 'a3_flanco_s',
      kind: 'hold',
      pos: at(QUIPAIPAN_FLANK_SOUTH),
      radius: 12,
      minUnits: 5,
      leadTag: 'quizquiz',
      time: 10,
      hidden: true,
      requires: 'a2_retirada',
      title: 'Acto III · Aposta a Quizquiz en el flanco bajo: su gente cierra la quebrada',
    },
    {
      id: 'a3_emboscada',
      kind: 'hold',
      pos: at(QUIPAIPAN_RAVINE),
      radius: 24,
      clearEnemies: true,
      clearRadius: 34,
      minUnits: 8,
      time: 6,
      hidden: true,
      requiresAll: ['a3_flanco_n', 'a3_flanco_s'],
      title: 'Acto III · Embosca a la avanzada de Tupac Atao en la quebrada',
    },
    {
      id: 'a3_huascar',
      kind: 'hold',
      pos: at(QUIPAIPAN_LITTER),
      radius: 10,
      clearEnemies: true,
      clearRadius: 18,
      minUnits: 4,
      leadTag: 'chalcuchimac',
      time: 15,
      hidden: true,
      requires: 'a3_emboscada',
      title: 'Acto III · Rompe el escuadrón de Huáscar: lleva a Chalcuchímac a su litera',
    },
    {
      id: 'a3_engano',
      kind: 'reach',
      pos: at(QUIPAIPAN_FIELD),
      radius: 20,
      entityTag: 'chalcuchimac',
      hidden: true,
      requires: 'a3_huascar',
      title: 'Acto III · Lleva la litera de Huáscar a Huanacu-pampa: Chalcuchímac va con ella',
    },
    {
      id: 'a3_puente',
      kind: 'hold',
      pos: BRIDGE_SOUTH,
      radius: 14,
      clearEnemies: true,
      clearRadius: 22,
      minUnits: 6,
      time: 8,
      hidden: true,
      requires: 'a3_huascar',
      title: 'Acto III · Persigue a los que huyen hasta el puente angosto',
    },
    { id: 'obj_quizquiz', kind: 'protect', entityTag: 'quizquiz', title: 'Mantén con vida a Quizquiz' },
    { id: 'obj_chalcuchimac', kind: 'protect', entityTag: 'chalcuchimac', title: 'Mantén con vida a Chalcuchímac' },
    // --- Act IV: the houses of Quiuipay, half a league from Cusco (Sarmiento chs. LXV-LXVI) ---
    {
      id: 'a4_quiuipay',
      kind: 'reach',
      pos: QUIUIPAY,
      radius: 12,
      hidden: true,
      requires: 'a3_puente',
      title: 'Acto IV · Cruza el puente y ocupa las casas de Quiuipay',
    },
    {
      id: 'a4_deposito',
      kind: 'build',
      buildingKind: BuildingKind.REFINERY,
      count: 1,
      pos: QUIUIPAY,
      radius: 34,
      hidden: true,
      requires: 'a4_quiuipay',
      title: 'Acto IV · Levanta una cantera junto a Quiuipay: guarda la piedra',
    },
    {
      id: 'a4_piedra',
      kind: 'deliver',
      resource: 'stone',
      count: 150,
      step: 50,
      heritageId: 'quiuipay',
      pos: QUIUIPAY,
      radius: 12,
      hidden: true,
      requires: 'a4_deposito',
      title: 'Acto IV · Entrega 150 de piedra: repararán las casas de Quiuipay',
    },
    {
      id: 'a4_obra',
      kind: 'hold',
      pos: QUIUIPAY,
      radius: 10,
      unitKind: UnitKind.WORKER,
      time: 30,
      ...WORK_TURN,
      afterPhase: 'quiuipay',
      hidden: true,
      requires: 'a4_piedra',
      title: 'Acto IV · Repara y techa las casas: mantén obreros en la obra',
    },
    {
      id: 'a4_ayllus',
      kind: 'hold',
      pos: QUIUIPAY,
      radius: 16,
      minUnits: 6,
      // Whoever is left of the host: after the ravine it can be slingers alone.
      fighters: true,
      time: 20,
      hidden: true,
      requires: 'a4_obra',
      title: 'Acto IV · Recibe a los ayllus del Cusco: mantén la guardia ante las casas',
    },
    {
      id: 'a4_chasquis',
      kind: 'research',
      tech: 'chasquis_a_atahualpa',
      hidden: true,
      requires: 'a4_ayllus',
      title: 'Acto IV · Envía chasquis a Atahualpa para pedir sus órdenes',
    },
    {
      id: 'a4_recorrido',
      kind: 'inspect',
      heritageIds: ['quipaipan_qollqas', 'cusco_ushnu', 'quiuipay'],
      optional: true,
      hidden: true,
      requires: 'a4_quiuipay',
      title: 'Acto IV · Recorre las qollqas, Quiuipay y el ushnu del Cusco',
      reward: 'Solo historia: los lugares de la guerra',
    },
  ],
  triggers: [
    {
      id: 't_dial_0',
      condition: { type: 'time', seconds: 15 },
      effects: [
        {
          type: 'dialogue',
          // Atahualpa stayed in the north (Sarmiento ch. LXV): his word comes by chasqui.
          speaker: 'atahualpa',
          text: '—Por chasqui, desde el norte: el Cusco no reconocerá mi mando mientras Huáscar siga libre. Llenad las qollqas del camino y bajad hacia el Cusco.',
        },
      ],
    },
    {
      id: 't_maiz',
      condition: { type: 'objective', objectiveId: 'a1_maiz', state: 'completed' },
      effects: [
        { type: 'objective', objectiveId: 'a1_qollqas', state: 'activate' },
        { type: 'dialogue', text: 'El maíz está en la terraza. Que los obreros reparen los depósitos y los techen.' },
      ],
    },
    {
      id: 't_qollqas',
      condition: { type: 'objective', objectiveId: 'a1_qollqas', state: 'completed' },
      effects: [{ type: 'site_phase', phase: 'qollqas' }],
    },
    {
      // The road opens once the stores are full and counted.
      id: 't_camino',
      condition: { type: 'objective', objectiveId: 'a1_qollqas', state: 'completed' },
      requiresAll: ['a1_quipus'],
      effects: [
        { type: 'objective', objectiveId: 'a1_camino', state: 'activate' },
        {
          type: 'dialogue',
          speaker: 'chalcuchimac',
          text: '—Huáscar guarda el puente del Apurímac. No iremos por el camino real: bajaremos por Cotabamba, por donde no nos esperan.',
        },
        { type: 'explore', pos: at(QUIPAIPAN_ROAD), radius: 40 },
      ],
    },
    {
      // Huáscar's scouts probe the west bank while the army comes down the road.
      id: 't_avanzada',
      condition: { type: 'objective', objectiveId: 'a1_camino', state: 'completed' },
      effects: [
        { type: 'objective', objectiveId: 'a1_vado', state: 'activate' },
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 6 },
            { kind: UnitKind.INCA_SLINGER, count: 3 },
          ],
          formation: 'host',
          spawn: EAST_OF_FORD,
          pos: at(QUIPAIPAN_RAVINE),
          target: at(QUIPAIPAN_RAVINE),
          radius: 8,
        },
        { type: 'dialogue', text: 'Exploradores de Huáscar cruzan el vado. Ya saben que venimos.' },
      ],
    },
    {
      id: 't_vado',
      condition: { type: 'objective', objectiveId: 'a1_vado', state: 'completed' },
      effects: [
        { type: 'objective', objectiveId: 'a1_cruce', state: 'activate' },
        { type: 'explore', pos: at(QUIPAIPAN_FIELD), radius: 50 },
        {
          type: 'dialogue',
          speaker: 'quizquiz',
          text: '—Al otro lado está Huanacu-pampa, un llano de ichu. Huáscar trae a todo el Cusco: cruzad y formad.',
        },
      ],
    },
    {
      // Sarmiento ch. LXIV: the battle from morning to sunset; Arampa Yupanqui kills Tomay Rima in a small ravine.
      id: 't_huanacupampa',
      condition: { type: 'objective', objectiveId: 'a1_cruce', state: 'completed' },
      effects: [
        {
          type: 'act',
          kicker: 'Acto II · Huanacu-pampa',
          title: 'El primer día',
          image: 'media/cusco-inca/intro-quipaipan.webp',
          text: 'Huáscar ha dividido su ejército en tres. Titu Atauchi y Tupac Atao atacan de frente; Arampa Yupanqui baja por una quebradilla del llano. La batalla dura desde la mañana hasta la puesta del sol. Sostén la línea y no dejes caer a Quizquiz ni a Chalcuchímac.',
        },
        { type: 'objective', objectiveId: 'a2_linea', state: 'activate' },
        { type: 'objective', objectiveId: 'a2_tomay', state: 'activate' },
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.INCA_WARRIOR, count: 4 },
            { kind: UnitKind.SOLDIER, count: 14 },
            { kind: UnitKind.INCA_SLINGER, count: 6 },
          ],
          formation: 'host',
          tactic: { kind: 'barrage', seconds: 10, standoff: 22 },
          spawn: at(QUIPAIPAN_HUASCAR, -20, -6),
          pos: at(QUIPAIPAN_FIELD),
          target: at(QUIPAIPAN_FIELD),
          radius: 8,
        },
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.INCA_WARRIOR, count: 1, tag: 'arampa_yupanqui' },
            { kind: UnitKind.SOLDIER, count: 6 },
            { kind: UnitKind.INCA_SLINGER, count: 2 },
          ],
          formation: 'host',
          spawn: at(QUIPAIPAN_GULLY),
          pos: at(QUIPAIPAN_FIELD, 6, 14),
          target: at(QUIPAIPAN_FIELD, 6, 14),
          radius: 6,
        },
      ],
    },
    {
      id: 't_tomay',
      condition: { type: 'objective', objectiveId: 'a2_tomay', state: 'completed' },
      effects: [
        { type: 'strike', pos: at(QUIPAIPAN_FIELD), radius: 1, damage: 999, owner: 0, entityTag: 'tomay_rima' },
        {
          type: 'dialogue',
          speaker: 'quizquiz',
          text: '—¡Arampa Yupanqui ha matado a Tomay Rima en la quebradilla! Cerrad la línea: el día no ha terminado.',
        },
        {
          // The reserve: the rest of the Cusco host comes up to the line in the afternoon.
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 10 },
            { kind: UnitKind.INCA_SLINGER, count: 4 },
          ],
          formation: 'host',
          spawn: at(QUIPAIPAN_HUASCAR, -12, 8),
          pos: at(QUIPAIPAN_FIELD),
          target: at(QUIPAIPAN_FIELD),
          radius: 8,
        },
      ],
    },
    {
      // Sarmiento ch. LXIV: Atahualpa's men fall back on the grass and Huáscar burns it; they withdraw across the
      // Cotabamba, and Huáscar does not follow.
      id: 't_fuego',
      condition: { type: 'objective', objectiveId: 'a2_linea', state: 'completed' },
      effects: [
        { type: 'withdraw', owner: 1, pos: at(QUIPAIPAN_HUASCAR) },
        { type: 'strike', pos: at(QUIPAIPAN_FIELD), radius: 34, damage: 15, owner: 0 },
        {
          type: 'dialogue',
          speaker: 'chalcuchimac',
          text: '—¡Huáscar ha prendido fuego al pajonal! Salid del llano: cruzad el río y reagrupaos en la quebrada.',
        },
        { type: 'objective', objectiveId: 'a2_humo', state: 'activate' },
        { type: 'objective', objectiveId: 'a2_retirada', state: 'activate' },
        { type: 'camera', pos: at(QUIPAIPAN_FIELD), zoom: 60, seconds: 2 },
      ],
    },
    {
      id: 't_humo',
      condition: { type: 'objective', objectiveId: 'a2_humo', state: 'completed' },
      effects: [{ type: 'strike', pos: at(QUIPAIPAN_FIELD), radius: 30, damage: 25, owner: 0 }],
    },
    {
      // Sarmiento ch. LXV: the next day Chalco Chima hides his men on both sides of the ravine.
      id: 't_quebrada',
      condition: { type: 'objective', objectiveId: 'a2_retirada', state: 'completed' },
      effects: [
        {
          type: 'act',
          kicker: 'Acto III · La quebrada',
          title: 'La emboscada',
          image: 'media/cusco-inca/intro-captura.webp',
          text: 'Huáscar ganó el primer día y cree rotos a los de Atahualpa. Al día siguiente manda a Tupac Atao a reconocer la quebrada. Chalcuchímac esconde a su gente en el flanco alto y Quizquiz en el bajo. Espera a que entren.',
        },
        { type: 'objective', objectiveId: 'a3_flanco_n', state: 'activate' },
        { type: 'objective', objectiveId: 'a3_flanco_s', state: 'activate' },
        {
          // The men scattered by the fire find their companies again in the night, beyond the river.
          type: 'reinforce',
          owner: 0,
          units: [
            { kind: UnitKind.SOLDIER, count: 14 },
            { kind: UnitKind.INCA_SLINGER, count: 6 },
          ],
          formation: 'host',
          pos: at(QUIPAIPAN_RAVINE, -14, 0),
          radius: 8,
        },
        {
          type: 'dialogue',
          speaker: 'quizquiz',
          text: '—Los que se dispersaron con el fuego han vuelto a sus compañías durante la noche. Repartidlos entre los dos flancos.',
        },
      ],
    },
    {
      id: 't_tupac_atao',
      condition: { type: 'objective', objectiveId: 'a3_flanco_n', state: 'completed' },
      requiresAll: ['a3_flanco_s'],
      effects: [
        { type: 'objective', objectiveId: 'a3_emboscada', state: 'activate' },
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 8 },
            { kind: UnitKind.SCOUT, count: 2 },
          ],
          formation: 'host',
          spawn: EAST_OF_FORD,
          pos: at(QUIPAIPAN_RAVINE),
          target: at(QUIPAIPAN_RAVINE),
          radius: 6,
        },
        { type: 'dialogue', text: 'La avanzada de Tupac Atao cruza el vado y entra en la quebrada.' },
      ],
    },
    {
      // Sarmiento ch. LXV: Tupac Atao, taken, says Huáscar comes behind with some five thousand men.
      id: 't_escuadron',
      condition: { type: 'objective', objectiveId: 'a3_emboscada', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'chalcuchimac',
          text: '—Tupac Atao es nuestro, y dice que Huáscar viene detrás con unos cinco mil hombres; el resto espera en Huanacu-pampa. Que entre: cerrad los dos flancos. Yo iré por su litera.',
          duration: 7,
        },
        {
          type: 'wave',
          owner: 1,
          // Huáscar's host is an Inca army too: its picked warriors stand in the battle line.
          units: [
            { kind: UnitKind.INCA_WARRIOR, count: 3 },
            { kind: UnitKind.SOLDIER, count: 9 },
            { kind: UnitKind.INCA_SLINGER, count: 4 },
          ],
          formation: 'host',
          tactic: { kind: 'hold_works' },
          // Huáscar is already inside the ravine when the ambush closes: his squadron forms at its mouth.
          spawn: at(QUIPAIPAN_LITTER, 18, 0),
          pos: at(QUIPAIPAN_LITTER),
          objective: 'position',
          radius: 5,
        },
        {
          // The rest of the Cusco army waits on the plateau for its Inca.
          type: 'reinforce',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 12 },
            { kind: UnitKind.INCA_SLINGER, count: 6 },
          ],
          formation: 'host',
          tactic: { kind: 'hold_works' },
          pos: at(QUIPAIPAN_FIELD, 16, 4),
          radius: 8,
          objective: 'position',
        },
        { type: 'objective', objectiveId: 'a3_huascar', state: 'activate' },
      ],
    },
    {
      // Sarmiento ch. LXV: Chalco Chima pulls Huáscar from his litter; nobody of the squadron escapes.
      id: 't_litera',
      condition: { type: 'objective', objectiveId: 'a3_huascar', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'chalcuchimac',
          text: '—Huáscar es prisionero: lo he sacado de su litera con mis manos. Ahora la litera vuelve al llano, con la cortina bajada. Que crean que es su Inca quien regresa.',
          duration: 7,
        },
        { type: 'objective', objectiveId: 'a3_engano', state: 'activate' },
        { type: 'camera', pos: at(QUIPAIPAN_LITTER), zoom: 45, seconds: 2 },
      ],
    },
    {
      // Sarmiento ch. LXV: the troops on the plateau take the litter for Huáscar returning and are routed; the
      // victors pursue them to the narrow bridge of Cotabamba, where many drown. They break as the litter comes
      // in sight, before it reaches them.
      id: 't_engano',
      condition: { type: 'unit_near', entityTag: 'chalcuchimac', pos: at(QUIPAIPAN_FIELD), radius: 55 },
      requiresAll: ['a3_huascar'],
      effects: [
        // The whole Cusco host runs for the narrow bridge and the valley beyond it.
        { type: 'withdraw', owner: 1, pos: BEYOND_BRIDGE },
        {
          type: 'dialogue',
          text: 'Los de Huanacu-pampa salen al encuentro de la litera y caen en la trampa. El ejército del Cusco se rompe y huye hacia el puente angosto.',
          duration: 6,
        },
        { type: 'objective', objectiveId: 'a3_puente', state: 'activate' },
      ],
    },
    {
      id: 't_ahogados',
      condition: { type: 'enemy_in_area', pos: at(QUIPAIPAN_BRIDGE), radius: 10 },
      requiresAll: ['a3_huascar'],
      effects: [
        { type: 'strike', pos: at(QUIPAIPAN_BRIDGE, 0, 6), radius: 20, damage: 60 },
        {
          type: 'dialogue',
          speaker: 'quizquiz',
          text: '—El puente es angosto: los que huyen se empujan y muchos caen al río y se ahogan. Titu Atauchi es prisionero.',
        },
      ],
    },
    {
      // Huáscar is taken and his army broken: the city waits. The victors make Quiuipay their headquarters.
      id: 't_quiuipay',
      condition: { type: 'objective', objectiveId: 'a3_puente', state: 'completed' },
      effects: [
        { type: 'truce' },
        {
          type: 'act',
          kicker: 'Acto IV · Quiuipay',
          title: 'Las casas de Quiuipay',
          image: 'media/cusco-inca/intro-quiuipay.webp',
          text: 'Chalcuchímac y Quizquiz llegan a las casas de Quiuipay, a media legua del Cusco, y hacen de ellas su cuartel. Desde el cerro Yauina se oye el llanto de la ciudad. Repara las casas, recibe a los ayllus del Cusco y pide órdenes a Atahualpa.',
        },
        { type: 'objective', objectiveId: 'a4_quiuipay', state: 'activate' },
        { type: 'objective', objectiveId: 'a4_recorrido', state: 'activate' },
        { type: 'explore', pos: QUIUIPAY, radius: 50 },
        { type: 'explore', pos: at(QUIPAIPAN_YAUINA), radius: 40 },
        { type: 'camera', pos: QUIUIPAY, zoom: 50, seconds: 2.5 },
      ],
    },
    {
      id: 't_casas',
      condition: { type: 'objective', objectiveId: 'a4_quiuipay', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'quiuipay_works' },
        { type: 'objective', objectiveId: 'a4_deposito', state: 'activate' },
        {
          type: 'dialogue',
          text: 'Las casas de Quiuipay están maltratadas por la guerra. Levantad un depósito de piedra a su lado, al pie del cerro: así la piedra no tiene que volver hasta el campamento.',
        },
      ],
    },
    {
      id: 't_deposito',
      condition: { type: 'objective', objectiveId: 'a4_deposito', state: 'completed' },
      effects: [
        { type: 'objective', objectiveId: 'a4_piedra', state: 'activate' },
        { type: 'dialogue', text: 'El depósito de piedra está en pie. Traed piedra para reparar las casas.' },
      ],
    },
    {
      id: 't_piedra',
      condition: { type: 'objective', objectiveId: 'a4_piedra', state: 'completed' },
      effects: [{ type: 'objective', objectiveId: 'a4_obra', state: 'activate' }],
    },
    {
      // Sarmiento ch. LXV: the Cusco ayllus come out and sit at Quiuipay to acknowledge Atahualpa.
      id: 't_obra',
      condition: { type: 'objective', objectiveId: 'a4_obra', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'quiuipay' },
        { type: 'objective', objectiveId: 'a4_ayllus', state: 'activate' },
        { type: 'ritual', pos: QUIUIPAY, sound: 'pututu' },
        {
          type: 'dialogue',
          text: 'Los ayllus del Cusco salen de la ciudad y se sientan ante las casas de Quiuipay para reconocer a Atahualpa.',
          duration: 6,
        },
      ],
    },
    {
      id: 't_ayllus',
      condition: { type: 'objective', objectiveId: 'a4_ayllus', state: 'completed' },
      effects: [
        { type: 'objective', objectiveId: 'a4_chasquis', state: 'activate' },
        {
          type: 'dialogue',
          speaker: 'quizquiz',
          text: '—El Cusco ha reconocido a Atahualpa. Que corran los chasquis al norte: él dirá qué se hace con Huáscar y con los suyos.',
        },
      ],
    },
    {
      // Sarmiento ch. LXVII: Atahualpa's answer is Cusi Yupanqui, who kills Huáscar's family on the Xaquixahuana
      // road. The game names it in the victory text and does not show it.
      id: 't_chasquis',
      condition: { type: 'objective', objectiveId: 'a4_chasquis', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'atahualpa',
          text: '—Por chasqui, desde Cajamarca: envío a Cusi Yupanqui al Cusco. Huáscar será traído al norte, ante mí.',
          duration: 7,
        },
      ],
    },
  ],
};
