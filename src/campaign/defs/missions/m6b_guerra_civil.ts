import type { EnvironmentEventId } from '../../../core/environment';
import { whileOpen } from '../lines';
import { Era, CivId, HistoricalPeriod, UnitKind, BuildingKind } from '../../../core/types';
import { QUIPAIPAN_HEIGHTFIELD } from '../../../model/defs/quipaipanHeightmap';
import type { MissionDef, TriggerDef, TriggerEffect } from '../../types';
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
  QUIPAIPAN_QUIUIPAY,
  QUIPAIPAN_QUIUIPAY_GATE,
  QUIPAIPAN_RAVINE,
  QUIPAIPAN_TENTS,
  QUIPAIPAN_ROAD,
  QUIPAIPAN_YAUINA,
} from '../../../model/defs/quipaipanCamp';

/**
 * La Guerra Civil on its own 320 m map, told as Sarmiento tells the end of the war (chs. LXIV-LXVII): the march
 * by the Cotabamba road and the death of Tomay Rima, the day at Huanacu-pampa (which Huáscar wins by firing the
 * grass), the night, the ambush in the ravine and the capture, the stratagem with the litter, the rout at the narrow
 * bridge and the ayllus seated at Quiuipay. Every place is a world point of `quipaipanCamp.ts`; the map folds some
 * seventy kilometres of road into one valley.
 *
 * Huáscar's three divisions are Sarmiento's (ch. LXIV): the Collas of Arampa Yupanqui, Huanca Auqui against a flank,
 * and his own. That they stand waiting in view and go in by turns, the hour of the flank attack and the guard of eight
 * at his tent are the game's.
 *
 * Invention: the two choices (help Tomay Rima or form the line; send spies or let the army sleep), the fugitives who
 * warn Huáscar when the ambush is sprung too soon, and the player choosing the moment of the curtain. Abstraction:
 * the figures and the clocks. The omen of the two lumps of fat and the strong wind come from Santa Cruz Pachacuti,
 * whose story differs from Sarmiento's in the rest (docs/historia/campanas/guerra_civil_inca.md).
 */
type Point = { readonly x: number; readonly z: number };
/** An absolute mission point. */
const at = (p: Point, dx = 0, dz = 0) => ({ dx: p.x + dx, dz: p.z + dz });
/** A normalized layout point. */
const norm = (p: Point) => ({ x: p.x / QUIPAIPAN_MAP_SIZE, z: p.z / QUIPAIPAN_MAP_SIZE });

const QUIUIPAY = at(QUIPAIPAN_QUIUIPAY_GATE);
/** The east bank in front of the ford, where Huáscar's men come down to cross. */
const EAST_OF_FORD = at(QUIPAIPAN_FORD, 32, 4);
/** Where Huáscar's litter waits for the dawn: off the way of his vanguard, which would shove it along. */
const NIGHT_LITTER = at(QUIPAIPAN_FORD, 46, -20);
/** The closed end of the ravine, under the western range. */
const RAVINE_END = at(QUIPAIPAN_RAVINE, -20, 0);
/** The mouth of the ravine, by the ford: the only way out for a litter. */
const RAVINE_MOUTH = at(QUIPAIPAN_FORD, -12, 0);
/** Where the army sleeps after the first day, in the shelter of the ravine. */
const NIGHT_CAMP = at(QUIPAIPAN_RAVINE, -14, 0);
/** The Cusco host that waits for its Inca on the plateau. */
const PLAIN_HOST = at(QUIPAIPAN_FIELD, 22, 4);
/** The south end of the narrow bridge, on Huanacu-pampa's side. */
const BRIDGE_SOUTH = at(QUIPAIPAN_BRIDGE, 0, 16);
/** Where the army falls back to on the plateau: the dry grass with the ford behind it (Sarmiento, ch. LXIV). */
const PAJONAL = at(QUIPAIPAN_FIELD, -26, 0);
const PAJONAL_RADIUS = 20;
/** Huanca Auqui's division waits north of the line, by the river, to come in on its side. */
const FLANK_HOST = at(QUIPAIPAN_FIELD, 46, -40);
/** Where a rearguard stands, clear of the crush on the bridge itself. */
const REARGUARD = at(QUIPAIPAN_BRIDGE, 0, 28);
/** Where the routed Cusco host runs to: the valley north of the bridge, on the road to the city. */
const BEYOND_BRIDGE = at(QUIPAIPAN_BRIDGE, 0, -40);
/** The dry grass Huáscar's men fire, from their side of the plateau to the banks of the river. */
const GRASS = { x: 171, z: 243, rx: 45, rz: 36 } as const;
/** Metres a second the litter makes on its bearers' shoulders. */
const LITTER_PACE = 2.2;
const LITTER_FLIGHT = 0.8;

const line = (speaker: string, text: string, duration?: number, urgent?: boolean): TriggerEffect => ({
  type: 'dialogue',
  speaker,
  text,
  ...(duration ? { duration } : {}),
  ...(urgent ? { urgent } : {}),
});
const objective = (
  objectiveId: string,
  state: 'activate' | 'complete' | 'fail',
  announce?: boolean,
): TriggerEffect => ({
  type: 'objective',
  objectiveId,
  state,
  ...(announce === undefined ? {} : { announce }),
});
const environment = (event: EnvironmentEventId): TriggerEffect => ({ type: 'environment', event });

/** One body of Huáscar's army: picked warriors in front, a third of them slingers. */
const host = (tag: string, warriors: number, soldiers: number, slingers: number) => [
  ...(warriors ? [{ kind: UnitKind.INCA_WARRIOR, count: warriors, tag }] : []),
  { kind: UnitKind.SOLDIER, count: soldiers, tag },
  { kind: UnitKind.INCA_SLINGER, count: slingers, tag },
];

/** A captain of Huáscar's at the head of his men. */
const captain = (tag: string) => ({ kind: UnitKind.INCA_WARRIOR, count: 1, tag });
type Offset = { dx: number; dz: number };
/** A body that comes on over the plateau until the day ends; one that `waits` stands in view until its word. */
const dayWave = (
  units: ReturnType<typeof host>,
  spawn: Offset,
  options: { waits?: boolean; target?: Offset } = {},
): TriggerEffect => ({
  type: 'wave',
  owner: 1,
  units,
  formation: 'host',
  tactic: { kind: 'barrage', seconds: 20, standoff: 24 },
  spawn,
  pos: options.target ?? at(QUIPAIPAN_FIELD),
  target: options.target ?? at(QUIPAIPAN_FIELD),
  radius: 8,
  press: true,
  ...(options.waits ? { waits: true } : {}),
});
/** Everyone of Huáscar's who fights the first day, captains included. */
const DAY_HOST = ['cusco_dia', 'titu_atauchi', 'tupac_atao', 'flanco', 'huanca_auqui', 'segunda', 'reserva'] as const;

/** The day at Huanacu-pampa opens, however Tomay Rima's company was answered. */
const OPEN_DAY: TriggerEffect[] = [
  objective('a1_linea', 'complete'),
  {
    type: 'act',
    kicker: 'Acto II · Huanacu-pampa',
    title: 'El primer día',
    speaker: 'Crónica',
    image: 'media/cusco-inca/intro-quipaipan.webp',
    text: 'Huáscar mira desde lo alto. Titu Atauchi y Tupac Atao atacan de frente; las demás compañías esperan formadas en el llano. La batalla dura de la mañana a la puesta del sol.',
  },
  objective('a2_dia', 'activate'),
  objective('a2_ola2', 'activate'),
  objective('a2_ola3', 'activate'),
  objective('a2_repliegue', 'activate'),
  objective('a2_ola4', 'activate'),
  {
    type: 'wave',
    owner: 1,
    units: [{ kind: UnitKind.INCA_WARRIOR, count: 1, tag: 'huascar' }],
    spawn: at(QUIPAIPAN_HUASCAR),
    pos: at(QUIPAIPAN_HUASCAR),
    radius: 1,
    objective: 'position',
  },
  // His guard keeps his tent all day and the next.
  {
    type: 'wave',
    owner: 1,
    units: [{ kind: UnitKind.INCA_WARRIOR, count: 8, tag: 'guardia' }],
    formation: 'line',
    tactic: { kind: 'hold_works' },
    spawn: at(QUIPAIPAN_HUASCAR, 4, 0),
    pos: at(QUIPAIPAN_HUASCAR, 4, 0),
    radius: 4,
    objective: 'position',
  },
  dayWave([captain('titu_atauchi'), ...host('cusco_dia', 0, 11, 5)], at(QUIPAIPAN_HUASCAR, -13, 2)),
  dayWave([captain('tupac_atao'), ...host('cusco_dia', 0, 8, 4)], at(QUIPAIPAN_HUASCAR, -24, -18), { waits: true }),
  dayWave([captain('huanca_auqui'), ...host('flanco', 0, 9, 4)], FLANK_HOST, { waits: true }),
  dayWave(host('segunda', 0, 8, 4), at(QUIPAIPAN_HUASCAR, -22, 20), { waits: true }),
  dayWave(host('reserva', 2, 13, 7), at(QUIPAIPAN_HUASCAR, 8, -16), { waits: true, target: PAJONAL }),
];

/** The men scattered by the battle and the fire find their companies again. */
const SCATTERED: TriggerEffect = {
  type: 'wave',
  owner: 0,
  units: [
    { kind: UnitKind.SOLDIER, count: 8, tag: 'dispersos' },
    { kind: UnitKind.INCA_SLINGER, count: 4, tag: 'dispersos' },
  ],
  formation: 'host',
  spawn: at(QUIPAIPAN_ROAD, -8, 20),
  pos: NIGHT_CAMP,
  target: NIGHT_CAMP,
  radius: 8,
};

/** Dawn: Tupac Atao's column comes over the ford and goes up the ravine without a word. */
const DAWN: TriggerEffect[] = [
  objective('a3_alba', 'fail'),
  objective('a4_ahora', 'activate'),
  objective('a4_limite', 'activate'),
  objective('a4_sigilo', 'activate'),
  environment('dawn'),
  {
    type: 'act',
    kicker: 'Acto IV · La quebrada',
    title: 'La emboscada',
    speaker: 'Crónica',
    image: 'media/cusco-inca/intro-captura.webp',
    text: 'Huáscar cree rotos a los de Atahualpa y manda a Tupac Atao a reconocer la quebrada. Entra en silencio. Deja que llegue hasta el fondo.',
  },
  {
    type: 'wave',
    owner: 1,
    units: [{ kind: UnitKind.INCA_WARRIOR, count: 1, tag: 'tupac_atao' }, ...host('avanzada', 0, 8, 3)],
    formation: 'host',
    spawn: EAST_OF_FORD,
    pos: RAVINE_END,
    target: RAVINE_END,
    radius: 5,
    quiet: true,
  },
  {
    type: 'wave',
    owner: 1,
    units: host('zaga', 0, 4, 2),
    formation: 'host',
    spawn: at(QUIPAIPAN_FORD, 50, 4),
    pos: at(QUIPAIPAN_RAVINE),
    target: at(QUIPAIPAN_RAVINE),
    radius: 5,
    quiet: true,
  },
  { type: 'explore', pos: at(QUIPAIPAN_FORD), radius: 26 },
];

/** Huáscar comes in his litter, with the squadron the ambush has left him. */
const huascarEnters = (squadron: ReturnType<typeof host>): TriggerEffect[] => [
  objective('a4_cerrar', 'activate'),
  {
    type: 'wave',
    owner: 1,
    units: squadron,
    formation: 'host',
    spawn: at(QUIPAIPAN_FORD, 34, 4),
    pos: at(QUIPAIPAN_RAVINE, 4),
    target: at(QUIPAIPAN_RAVINE, 4),
    radius: 6,
    quiet: true,
  },
  { type: 'withdraw', owner: 1, entityTag: 'huascar', pos: at(QUIPAIPAN_RAVINE, 6), pace: LITTER_PACE },
  // The column is seen as it comes down to the ford.
  { type: 'camera', pos: at(QUIPAIPAN_FORD, 14, 0), zoom: 46, seconds: 2.5 },
];

/** The host on the plateau breaks and runs for the narrow bridge. */
const HOST_BREAKS: TriggerEffect[] = [
  { type: 'withdraw', owner: 1, entityTag: 'llano', pos: BEYOND_BRIDGE, rout: true },
  { type: 'withdraw', owner: 1, entityTag: 'titu_atauchi', pos: BRIDGE_SOUTH },
  objective('a4_puente', 'activate'),
  { type: 'explore', pos: at(QUIPAIPAN_BRIDGE), radius: 26 },
];

/** A lineage of Cusco comes out of the city and sits before the houses. */
const ayllu = (tag: string, dx: number): TriggerEffect => ({
  type: 'wave',
  owner: 1,
  units: [{ kind: UnitKind.WORKER, count: 7, tag }],
  formation: 'host',
  spawn: at(QUIPAIPAN_QUIUIPAY_GATE, 46 + dx, 0),
  pos: at(QUIPAIPAN_QUIUIPAY_GATE, dx, 7),
  target: at(QUIPAIPAN_QUIUIPAY_GATE, dx, 7),
  radius: 3,
  quiet: true,
});

export const m6bGuerraCivil: MissionDef = {
  id: 'm6b_guerra_civil',
  commanders: [
    'atahualpa',
    'huascar',
    'chalcuchimac',
    'quizquiz',
    'tomay_rima',
    'arampa_yupanqui',
    'tupac_atao',
    'titu_atauchi',
    'huanca_auqui',
  ],
  title: 'La Guerra Civil',
  subtitle: 'Cusco–Quito · c. 1529–1532',
  history:
    'Tras la muerte de Huayna Cápac, el Tahuantinsuyo se divide entre Huáscar, en el Cusco, y Atahualpa, en Quito. La guerra civil enfrenta a los ejércitos incas por el trono.\n' +
    'Los generales de Atahualpa, Chalcuchímac y Quizquiz, bajan hacia el Cusco por el camino de Cotabamba. Cruza el río, resiste el día en Huanacu-pampa, saca a tu gente del fuego, tiende la emboscada en la quebrada, captura a Huáscar y rompe a su ejército con su propia litera.',
  victory:
    'El ejército de Atahualpa vence: Chalcuchímac saca a Huáscar de su litera en la quebrada, rompe a su ejército con la litera del Inca y hace de las casas de Quiuipay su cuartel. Los ayllus del Cusco salen a reconocer a Atahualpa. Poco después llega Cusi Yupanqui y mata a las mujeres, los hijos y los parientes de Huáscar. Atahualpa, que espera en Cajamarca, tiene el Tahuantinsuyo cuando los españoles ya están en la costa norte.',
  defeat: 'El ejército de Huáscar resiste y el trono del Tahuantinsuyo queda en disputa.',
  period: HistoricalPeriod.LATE_HORIZON,
  statsPeriod: true,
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
      text: 'No hay ciudad que levantar ni gente que entrenar: los hombres que salves hoy son los de mañana. Quizquiz y Chalcuchímac mandan el ejército; si cae uno de los dos, la campaña se pierde. Cruza el Cotabamba y busca a Huáscar.',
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
    litter: {
      tag: 'huascar',
      heir: 'chalcuchimac',
      halt: { ...QUIPAIPAN_FIELD },
      canopy: true,
      bearers: 'inca_cusco_worker_m',
    },
    hazards: [
      {
        kind: 'burn',
        event: 'grass_fire',
        ...norm(GRASS),
        rx: GRASS.rx / QUIPAIPAN_MAP_SIZE,
        rz: GRASS.rz / QUIPAIPAN_MAP_SIZE,
        wind: { x: -1, z: 0 },
        damage: 9,
      },
    ],
    assembly: { tags: ['ayllu_hanan', 'ayllu_hurin'], event: 'assembly_sits' },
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
      // The two armies' tents, the city with Sacsayhuamán, and the bridge with both its heads: no tree in a tent, no rock on the logs.
      cleared: [
        { ...norm(QUIPAIPAN_CAMP), rx: 9 / QUIPAIPAN_MAP_SIZE, rz: 9 / QUIPAIPAN_MAP_SIZE },
        ...[...QUIPAIPAN_TENTS.captains.hearths, ...QUIPAIPAN_TENTS.huascar.hearths].map((hearth) => ({
          ...norm(hearth),
          rx: 11 / QUIPAIPAN_MAP_SIZE,
          rz: 11 / QUIPAIPAN_MAP_SIZE,
        })),
        // Where the captains' army stands at the opening: no crown hides the men.
        {
          ...norm({ x: QUIPAIPAN_CAMP.x + 13, z: QUIPAIPAN_CAMP.z + 11 }),
          rx: 15 / QUIPAIPAN_MAP_SIZE,
          rz: 14 / QUIPAIPAN_MAP_SIZE,
        },
        // Huáscar's own tent stands apart from the messes: no grass through its cloth.
        { ...norm(QUIPAIPAN_TENTS.huascar.chief!), rx: 6 / QUIPAIPAN_MAP_SIZE, rz: 6 / QUIPAIPAN_MAP_SIZE },
        {
          ...norm({ x: QUIPAIPAN_CUSCO.x, z: QUIPAIPAN_CUSCO.z - 1 }),
          rx: 58 / QUIPAIPAN_MAP_SIZE,
          rz: 56 / QUIPAIPAN_MAP_SIZE,
        },
        { ...norm(QUIPAIPAN_BRIDGE), rx: 5 / QUIPAIPAN_MAP_SIZE, rz: 16 / QUIPAIPAN_MAP_SIZE },
      ],
      buildKeepout: [
        { ...norm(QUIPAIPAN_FIELD), rx: 0.07, rz: 0.06 },
        { ...norm({ x: QUIPAIPAN_QOLLQAS.x - 4, z: QUIPAIPAN_QOLLQAS.z }), rx: 0.03, rz: 0.045 },
        { ...norm({ x: QUIPAIPAN_QUIUIPAY.x, z: QUIPAIPAN_QUIUIPAY.z + 6 }), rx: 0.05, rz: 0.05 },
      ],
    },
  },
  // Nothing is gathered on this march, and no source puts mines here: the scatter leaves them out.
  mapOverrides: {
    // Food shrub and cactus of the highlands (`docs/historia/paisaje-inca.md`).
    berryShrub: 'aguaymanto',
    cactus: 'cusco',
    culturalLandscape: null,
    resources: { noMines: true },
    // The same high country as Yahuar Pampa, and its trees: molle and willow instead of the generic broadleaf.
    vegetationKit: 'andes',
    vegetation: { variants: { molle: 0.6, sauce: 0.4, pacay: 0, broad: 0, needle: 0 } },
  },
  atmosphere: {
    fogDensity: 0.001,
    sunWarmth: 1.0,
    skyTint: '#c9d2d4',
    naturalLight: { bounce: '#8a8468', ground: { trodden: '#8f7752', tilled: '#6c5a3d' } },
  },
  timeOfDay: 'morning',
  startingEra: Era.TAHUANTINSUYO,
  // An army on the march, fed from the storehouses of the road: nothing is gathered, raised or trained.
  startingResources: { food: 400, wood: 0, silver: 0, stone: 0 },
  start: {
    enemyBase: false,
    enemyOpeningUnits: false,
    units: [
      { kind: UnitKind.INCA_WARRIOR, dx: 10, dz: 2, count: 1, tag: 'quizquiz' },
      { kind: UnitKind.INCA_WARRIOR, dx: 13, dz: 4, count: 1, tag: 'chalcuchimac' },
      { kind: UnitKind.INCA_WARRIOR, dx: 12, dz: 8, count: 8 },
      { kind: UnitKind.SOLDIER, dx: 14, dz: 13, count: 36 },
      { kind: UnitKind.INCA_SLINGER, dx: 8, dz: 18, count: 18 },
      { kind: UnitKind.SCOUT, dx: 18, dz: 2, count: 2 },
    ],
  },
  // Huáscar's army is the authored bodies of the two days: no town, no economy and no orders of an AI of its own.
  enemy: { active: true, difficulty: 'hard', aggression: 1.2, economy: false, attacks: false, scripted: true },
  allowedUnits: [],
  allowedBuildings: [],
  allowedTechs: [],
  // Both armies are in the field: tents from the storehouses of the road (Cieza, Señorío, ch. XXIII).
  buildingModels: {
    [BuildingKind.CENTER]: { type: 'chiefs_tent' },
    [BuildingKind.HOUSE]: { type: 'camp_tent' },
  },
  openingBuildingModels: true,
  markers: [
    { kind: 'field_camp', camp: QUIPAIPAN_TENTS.captains },
    { kind: 'field_camp', camp: QUIPAIPAN_TENTS.huascar },
  ],
  buildingNames: {
    [BuildingKind.CENTER]: 'Tienda de los capitanes',
    [BuildingKind.HOUSE]: 'Tienda',
    // The camp has no tower any more; matches saved before 2026-12-30 still hold one.
    [BuildingKind.FORTRESS]: 'Pucará',
  },
  fates: { huascar: 'untouchable', tupac_atao: 'captive', titu_atauchi: 'captive', huanca_auqui: 'captive' },
  covers: [
    // The crests of the two flanks, from the night until each of the two words is given.
    ...[
      at(QUIPAIPAN_FLANK_NORTH, -20),
      at(QUIPAIPAN_FLANK_NORTH, 2),
      at(QUIPAIPAN_FLANK_SOUTH, -20, 2),
      at(QUIPAIPAN_FLANK_SOUTH, 2, 2),
    ].flatMap((pos) => [
      { pos, radius: 14, spot: 6, from: 'a3_presagio', until: 'a4_ahora' },
      { pos, radius: 14, spot: 6, from: 'a4_avanzada', until: 'a4_cerrar' },
    ]),
    // Whoever walks round the litter passes for its escort.
    { tag: 'chalcuchimac', radius: 24, spot: 8, from: 'a4_huascar', until: 'a4_cortina' },
  ],
  // From the crests the bottom of the ravine and the ford are in plain view: the words are given by eye.
  lookouts: [
    // The plateau is open grass: whoever stands on it sees the companies that wait before Huáscar's tents.
    { pos: at(QUIPAIPAN_HUASCAR, -24), radius: 46, from: 125, opens: 'a1_linea', closes: 'a2_dia' },
    { pos: at(QUIPAIPAN_RAVINE), radius: 26, from: 45, opens: 'a3_presagio', closes: 'a4_huascar' },
    { pos: at(QUIPAIPAN_FORD, -8), radius: 28, from: 60, opens: 'a3_presagio', closes: 'a4_huascar' },
  ],
  // Two lumps of fat burn in the night, one for each Inca (Santa Cruz Pachacuti): Huáscar's flares and dies first.
  fires: [
    { objectiveId: 'a2_retirada', until: 'a3_presagio', pos: at(QUIPAIPAN_RAVINE, -8, -2), count: 5 },
    { objectiveId: 'a2_retirada', until: 'a3_brasa', pos: at(QUIPAIPAN_RAVINE, -8, 3), count: 2 },
  ],
  objectives: [
    // --- Act I: the Cotabamba road (Sarmiento ch. LXIV) ---
    {
      id: 'a1_qollqas',
      kind: 'hold',
      pos: at(QUIPAIPAN_QOLLQA_FRONT),
      radius: 14,
      fighters: true,
      minUnits: 14,
      time: 8,
      title: 'Acto I · Da de comer al ejército: llévalo a las qollqas del camino',
    },
    {
      id: 'a1_camino',
      kind: 'hold',
      pos: at(QUIPAIPAN_ROAD),
      radius: 18,
      minUnits: 14,
      fighters: true,
      time: 4,
      hidden: true,
      requires: 'a1_qollqas',
      title: 'Acto I · Baja por el camino de Cotabamba con el ejército',
    },
    {
      id: 'a1_vado',
      kind: 'reach',
      pos: RAVINE_MOUTH,
      radius: 13,
      clearEnemies: true,
      hidden: true,
      requires: 'a1_camino',
      title: 'Acto I · Busca el vado del Cotabamba al fondo de la quebrada',
    },
    {
      id: 'a1_socorrer',
      kind: 'signal',
      group: 'tomay',
      hidden: true,
      title: 'Acto I · Socorre a Tomay Rima: ha caído en una emboscada',
      call: {
        label: 'Socorrer a Tomay Rima',
        hint: 'Salvas a los que resisten; llegas al llano sin tiempo de formar.',
      },
    },
    {
      id: 'a1_formar',
      kind: 'signal',
      group: 'tomay',
      hidden: true,
      title: 'Acto I · Déjalo y forma el ejército en el llano',
      call: { label: 'Formar en el llano', hint: 'Tu gente descansa y forma; los collas te atacarán por el flanco.' },
    },
    { id: 'a1_tomay', kind: 'wait', time: 40, hidden: true, optional: true, title: 'Cae Tomay Rima' },
    {
      id: 'a1_rescate',
      kind: 'destroy',
      entityTag: 'collas',
      routCounts: true,
      optional: true,
      hidden: true,
      title: 'Acto I · Rompe a los collas en la quebradilla',
      reward: '8 hombres de Tomay Rima se unen a ti',
    },
    {
      id: 'a1_plazo',
      kind: 'wait',
      time: 75,
      countdown: 'always',
      hidden: true,
      optional: true,
      title: 'Acto I · Huáscar baja con todo el Cusco',
    },
    {
      id: 'a1_linea',
      kind: 'hold',
      pos: at(QUIPAIPAN_FIELD),
      radius: 24,
      minUnits: 14,
      fighters: true,
      time: 6,
      hidden: true,
      title: 'Acto I · Forma el ejército en Huanacu-pampa',
    },
    // --- Act II: the day at Huanacu-pampa (Sarmiento ch. LXIV) ---
    {
      id: 'a2_pajonal',
      kind: 'hold',
      pos: PAJONAL,
      radius: PAJONAL_RADIUS,
      minUnits: 8,
      crewShare: 0.6,
      fighters: true,
      time: 8,
      tracked: true,
      hidden: true,
      optional: true,
      title: 'Acto II · Retrocede al pajonal: reúne al ejército ante el vado',
      reward: 'Los heridos que lleguen se curan y el vado queda cerca',
    },
    {
      id: 'a2_dia',
      kind: 'hold',
      pos: at(QUIPAIPAN_FIELD),
      radius: 44,
      minUnits: 8,
      fighters: true,
      time: 195,
      keepsTime: true,
      hidden: true,
      title: 'Acto II · Resiste en Huanacu-pampa hasta la puesta del sol',
    },
    { id: 'a2_flanco', kind: 'wait', time: 36, hidden: true, optional: true, title: 'Los collas llegan por el flanco' },
    { id: 'a2_ola1', kind: 'wait', time: 22, hidden: true, optional: true, title: 'Entra Tupac Atao' },
    { id: 'a2_ola2', kind: 'wait', time: 52, hidden: true, optional: true, title: 'Huanca Auqui entra por el flanco' },
    { id: 'a2_ola3', kind: 'wait', time: 84, hidden: true, optional: true, title: 'Vuelven a la carga' },
    { id: 'a2_repliegue', kind: 'wait', time: 112, hidden: true, optional: true, title: 'Los del Cusco empujan' },
    { id: 'a2_ola4', kind: 'wait', time: 126, hidden: true, optional: true, title: 'El último empuje del día' },
    { id: 'a2_viento', kind: 'wait', time: 13, hidden: true, optional: true, title: 'Se levanta el viento' },
    {
      id: 'a2_retirada',
      kind: 'hold',
      pos: at(QUIPAIPAN_RAVINE),
      radius: 32,
      minUnits: 6,
      time: 6,
      hidden: true,
      title: 'Acto II · Saca a tu gente del fuego: cruza el Cotabamba hacia la quebrada',
    },
    // --- Act III: the night (Sarmiento ch. LXV; the omen, Santa Cruz Pachacuti) ---
    // Not optional, so the tracker names it: the night has begun and nobody has anything to do yet.
    {
      id: 'a3_presagio',
      kind: 'wait',
      time: 14,
      hidden: true,
      title: 'Acto III · Arden los dos sebos: mira cuál se apaga antes',
    },
    { id: 'a3_brasa', kind: 'wait', time: 28, hidden: true, optional: true, title: 'Queda el de Atahualpa' },
    {
      id: 'a3_espias',
      kind: 'signal',
      group: 'noche',
      hidden: true,
      title: 'Acto III · Manda espías al campo de Huáscar',
      call: { label: 'Mandar espías', hint: 'Sabrás por dónde y cuándo entran; tu gente no descansa.' },
    },
    {
      id: 'a3_descanso',
      kind: 'signal',
      group: 'noche',
      hidden: true,
      title: 'Acto III · Deja dormir al ejército',
      call: { label: 'Dejar dormir', hint: 'Se curan los heridos; no sabrás cuándo llega el enemigo.' },
    },
    {
      id: 'a3_vela',
      kind: 'wait',
      time: 130,
      countdown: 'always',
      hidden: true,
      optional: true,
      title: 'Acto III · Tupac Atao entrará por el vado al alba',
    },
    { id: 'a3_sueno', kind: 'wait', time: 115, hidden: true, optional: true, title: 'La noche pasa' },
    {
      id: 'a3_flanco_n',
      kind: 'hold',
      pos: at(QUIPAIPAN_FLANK_NORTH, -8),
      radius: 20,
      minUnits: 8,
      leadTag: 'chalcuchimac',
      time: 5,
      hidden: true,
      optional: true,
      title: 'Acto III · Esconde a Chalcuchímac y su gente en el flanco norte',
      reward: 'Quien espera arriba no es visto desde la quebrada',
    },
    {
      id: 'a3_flanco_s',
      kind: 'hold',
      pos: at(QUIPAIPAN_FLANK_SOUTH, -8, 2),
      radius: 20,
      minUnits: 8,
      leadTag: 'quizquiz',
      time: 5,
      hidden: true,
      optional: true,
      title: 'Acto III · Esconde a Quizquiz y su gente en el flanco sur',
      reward: 'Desde aquí se cierra la salida de la quebrada',
    },
    {
      // Both companies hidden: nothing is left to do but wait, so the player calls the dawn.
      id: 'a3_alba',
      kind: 'signal',
      hidden: true,
      optional: true,
      title: 'Acto III · Espera al alba: todos están escondidos',
      reward: 'La noche pasa enseguida',
      call: { label: 'Esperar al alba', hint: 'Pasa el resto de la noche; Tupac Atao entrará enseguida.' },
    },
    // --- Act IV: the ravine, the capture and the litter (Sarmiento ch. LXV) ---
    {
      id: 'a4_ahora',
      kind: 'signal',
      hidden: true,
      title: 'Acto IV · Deja entrar a Tupac Atao: da la señal cuando estén todos dentro',
      call: { label: '¡Ahora!', hint: 'Toda tu gente escondida cae sobre la avanzada.' },
    },
    { id: 'a4_limite', kind: 'wait', time: 80, hidden: true, optional: true, title: 'Os descubren' },
    /** Set by the script: the rear of the column is inside, or some of it got away. */
    { id: 'a4_dentro', kind: 'wait', time: 9999, hidden: true, optional: true, title: 'La zaga está dentro' },
    { id: 'a4_aviso', kind: 'wait', time: 9999, hidden: true, optional: true, title: 'Alguien ha escapado' },
    {
      id: 'a4_sigilo',
      kind: 'wait',
      time: 9999,
      hidden: true,
      optional: true,
      title: 'Acto IV · Que no escape ninguno de la avanzada',
      reward: 'Huáscar entra confiado y con menos gente',
    },
    {
      id: 'a4_avanzada',
      kind: 'destroy',
      entityTag: 'avanzada',
      routCounts: true,
      hidden: true,
      title: 'Acto IV · Acaba con la avanzada de Tupac Atao',
    },
    {
      id: 'a4_paso',
      kind: 'wait',
      time: 30,
      countdown: true,
      hidden: true,
      optional: true,
      title: 'Acto IV · Vuelve a los flancos: Huáscar viene detrás en su litera',
    },
    {
      // Nothing is left to do once the companies are back in hiding: the player calls the litter in.
      id: 'a4_listos',
      kind: 'signal',
      hidden: true,
      optional: true,
      title: 'Acto IV · Deja que venga Huáscar: todos están en los flancos',
      reward: 'La litera llega enseguida, sin esperar al reloj',
      call: { label: 'Que entre Huáscar', hint: 'Su columna llega al vado enseguida. Escóndete antes.' },
    },
    {
      id: 'a4_cerrar',
      kind: 'signal',
      hidden: true,
      title: 'Acto IV · Espera a que la litera entre en la quebrada',
      call: { label: '¡Cerrad la quebrada!', hint: 'Al verse atacado, Huáscar intentará volver al vado.' },
    },
    {
      id: 'a4_salida',
      kind: 'hold',
      pos: RAVINE_MOUTH,
      radius: 12,
      minUnits: 4,
      leadTag: 'quizquiz',
      time: 4,
      hidden: true,
      optional: true,
      title: 'Acto IV · Lleva a Quizquiz a la boca de la quebrada: que la litera no cruce el vado',
      reward: 'Huáscar queda encerrado',
    },
    {
      id: 'a4_huascar',
      kind: 'hold',
      pos: at(QUIPAIPAN_LITTER),
      radius: 14,
      clearEnemies: true,
      clearRadius: 16,
      minUnits: 4,
      leadTag: 'chalcuchimac',
      time: 8,
      hidden: true,
      requires: 'a4_salida',
      title: 'Acto IV · Saca a Huáscar de su litera: lleva a Chalcuchímac hasta ella',
    },
    {
      id: 'a4_cortina',
      kind: 'signal',
      hidden: true,
      title: 'Acto IV · Deja caer la cortina: antes, acerca la litera a los del llano',
      call: {
        label: 'Dejar caer la cortina',
        hint: 'Es la señal de ataque. Espera a que salgan a recibir a su Inca; no te acerques demasiado.',
      },
    },
    { id: 'a4_cerca', kind: 'wait', time: 9999, hidden: true, optional: true, title: 'Salen a recibir la litera' },
    { id: 'a4_encima', kind: 'wait', time: 9999, hidden: true, optional: true, title: 'Un herido los avisa' },
    { id: 'a4_pelean', kind: 'wait', time: 25, hidden: true, optional: true, title: 'Pelean antes de romperse' },
    {
      id: 'a4_puente',
      kind: 'hold',
      pos: BRIDGE_SOUTH,
      radius: 15,
      clearEnemies: true,
      clearRadius: 22,
      minUnits: 6,
      time: 6,
      hidden: true,
      title: 'Acto IV · Persigue a los que huyen hasta el puente angosto',
    },
    { id: 'obj_quizquiz', kind: 'protect', entityTag: 'quizquiz', title: 'Mantén con vida a Quizquiz' },
    { id: 'obj_chalcuchimac', kind: 'protect', entityTag: 'chalcuchimac', title: 'Mantén con vida a Chalcuchímac' },
    // --- Act V: the houses of Quiuipay, half a league from Cusco (Sarmiento chs. LXV-LXVI) ---
    {
      id: 'a5_quiuipay',
      kind: 'reach',
      pos: QUIUIPAY,
      radius: 12,
      hidden: true,
      title: 'Acto V · Cruza el puente y ocupa las casas de Quiuipay',
    },
    {
      id: 'a5_yauina',
      kind: 'reach',
      pos: at(QUIPAIPAN_YAUINA),
      radius: 12,
      hidden: true,
      requires: 'a5_quiuipay',
      title: 'Acto V · Sube al cerro Yauina y mira el Cusco',
    },
    {
      id: 'a5_perdon',
      kind: 'signal',
      hidden: true,
      requires: 'a5_yauina',
      title: 'Acto V · Manda a decir a los del Cusco que salgan sin miedo',
      call: { label: 'Mandar el mensaje', hint: 'Que vengan a Quiuipay a reconocer a Atahualpa.' },
    },
    {
      id: 'a5_ayllus',
      kind: 'hold',
      pos: QUIUIPAY,
      radius: 20,
      minUnits: 4,
      fighters: true,
      time: 26,
      hidden: true,
      requires: 'a5_perdon',
      title: 'Acto V · Rodea con tu gente a los ayllus del Cusco',
    },
    { id: 'a5_fin', kind: 'wait', time: 24, hidden: true, title: 'Los del Cusco miran hacia Cajamarca' },
    {
      id: 'a5_recorrido',
      kind: 'inspect',
      heritageIds: ['cusco_ushnu', 'quiuipay'],
      optional: true,
      hidden: true,
      requires: 'a5_quiuipay',
      title: 'Acto V · Recorre Quiuipay y el ushnu del Cusco',
      reward: 'Solo historia: los lugares de la guerra',
    },
  ],
  triggers: [
    {
      id: 't_dial_0',
      condition: { type: 'time', seconds: 4 },
      effects: [
        // Atahualpa stayed in the north (Sarmiento ch. LXV): his word comes by chasqui.
        line('atahualpa', '—Por chasqui, desde el norte: el Cusco no reconocerá mi mando mientras Huáscar siga libre.'),
        whileOpen(
          ['a1_qollqas'],
          line('quizquiz', '—Las qollqas del camino están llenas. Que la gente coma: mañana no habrá tiempo.'),
        ),
      ],
    },
    {
      id: 't_camino',
      condition: { type: 'objective', objectiveId: 'a1_qollqas', state: 'completed' },
      effects: [
        objective('a1_camino', 'activate'),
        { type: 'rest', owner: 0 },
        whileOpen(
          ['a1_camino'],
          line(
            'chalcuchimac',
            '—Huáscar guarda el puente del Apurímac. No iremos por el camino real: bajaremos por Cotabamba.',
          ),
        ),
        { type: 'explore', pos: at(QUIPAIPAN_ROAD), radius: 40 },
      ],
    },
    {
      // Huáscar's scouts probe the west bank while the army comes down the road.
      id: 't_exploradores',
      condition: { type: 'objective', objectiveId: 'a1_camino', state: 'completed' },
      effects: [
        objective('a1_vado', 'activate'),
        { type: 'explore', pos: at(QUIPAIPAN_RAVINE), radius: 40 },
        {
          type: 'wave',
          owner: 1,
          units: host('exploradores', 0, 8, 4),
          formation: 'host',
          spawn: EAST_OF_FORD,
          pos: RAVINE_MOUTH,
          target: at(QUIPAIPAN_RAVINE, 10),
          radius: 6,
        },
        whileOpen(
          ['a1_vado'],
          line(
            'Crónica',
            'Tomay Rima se ha adelantado con su compañía. Gente de Huáscar cruza el vado: ya saben que venís.',
          ),
        ),
      ],
    },
    {
      // Sarmiento ch. LXIV: before the great battle, the Collas kill Tomay Rima in a small ravine.
      id: 't_tomay',
      condition: { type: 'objective', objectiveId: 'a1_vado', state: 'completed' },
      effects: [
        {
          type: 'wave',
          owner: 0,
          units: [
            { kind: UnitKind.INCA_WARRIOR, count: 1, tag: 'tomay_rima' },
            { kind: UnitKind.SOLDIER, count: 10, tag: 'gente_tomay' },
          ],
          formation: 'host',
          spawn: at(QUIPAIPAN_GULLY, -3, -8),
          pos: at(QUIPAIPAN_GULLY, -3, -8),
          radius: 5,
          objective: 'position',
        },
        {
          type: 'wave',
          owner: 1,
          units: [{ kind: UnitKind.INCA_WARRIOR, count: 1, tag: 'arampa_yupanqui' }, ...host('collas', 0, 12, 4)],
          formation: 'host',
          spawn: at(QUIPAIPAN_GULLY, 26, 2),
          pos: at(QUIPAIPAN_GULLY, -3, -8),
          target: at(QUIPAIPAN_GULLY, -3, -8),
          radius: 6,
        },
        { type: 'explore', pos: at(QUIPAIPAN_GULLY), radius: 28 },
        { type: 'explore', pos: at(QUIPAIPAN_FIELD), radius: 45 },
        { type: 'camera', pos: at(QUIPAIPAN_GULLY), zoom: 45, seconds: 2 },
        objective('a1_tomay', 'activate'),
        objective('a1_socorrer', 'activate'),
        objective('a1_formar', 'activate'),
        whileOpen(
          ['a1_socorrer', 'a1_formar'],
          line(
            'quizquiz',
            '—¡Los collas de Arampa Yupanqui han cerrado a Tomay Rima en una quebradilla! Decidid rápido.',
            6,
            true,
          ),
        ),
      ],
    },
    {
      id: 't_cae_tomay',
      condition: { type: 'objective', objectiveId: 'a1_tomay', state: 'completed' },
      effects: [
        {
          type: 'strike',
          pos: at(QUIPAIPAN_GULLY),
          radius: 1,
          damage: 999,
          owner: 0,
          entityTag: 'tomay_rima',
          quiet: true,
        },
      ],
    },
    {
      // Nobody decided in time: with him dead there is only the plateau.
      id: 't_sin_decidir',
      condition: { type: 'objective', objectiveId: 'a1_tomay', state: 'completed' },
      unlessAny: ['a1_socorrer', 'a1_formar'],
      effects: [objective('a1_formar', 'complete')],
    },
    {
      // Nobody came: his company falls with him.
      id: 't_cae_compania',
      condition: { type: 'objective', objectiveId: 'a1_tomay', state: 'completed' },
      unlessAny: ['a1_socorrer'],
      effects: [
        {
          type: 'strike',
          pos: at(QUIPAIPAN_GULLY),
          radius: 1,
          damage: 999,
          owner: 0,
          entityTag: 'gente_tomay',
          quiet: true,
        },
      ],
    },
    {
      // Sarmiento ch. LXIV puts these words in Huáscar's mouth.
      id: 't_risa',
      condition: { type: 'entity_dead', entityTag: 'tomay_rima' },
      effects: [
        line('chalcuchimac', '—Tomay Rima ha muerto.'),
        line('huascar', '—Esta victoria es de los collas. Ahora nos toca a los del Cusco.'),
      ],
    },
    {
      id: 't_socorrer',
      condition: { type: 'objective', objectiveId: 'a1_socorrer', state: 'completed' },
      effects: [
        objective('a1_formar', 'fail'),
        objective('a1_rescate', 'activate'),
        whileOpen(['a1_rescate'], line('quizquiz', '—¡Pasad el vado! ¡A la quebradilla!')),
      ],
    },
    {
      id: 't_rescate',
      condition: { type: 'objective', objectiveId: 'a1_rescate', state: 'completed' },
      effects: [
        {
          type: 'wave',
          owner: 0,
          units: [{ kind: UnitKind.SOLDIER, count: 8, tag: 'gente_tomay' }],
          formation: 'host',
          spawn: at(QUIPAIPAN_GULLY, -8, -4),
          pos: at(QUIPAIPAN_FIELD, 4, 20),
          target: at(QUIPAIPAN_FIELD, 4, 20),
          radius: 5,
        },
        objective('a1_linea', 'activate'),
        line(
          'Crónica',
          'Ocho hombres de Tomay Rima salen de entre las peñas y se unen a ti. Huáscar ya baja al llano.',
        ),
      ],
    },
    {
      id: 't_formar',
      condition: { type: 'objective', objectiveId: 'a1_formar', state: 'completed' },
      effects: [
        objective('a1_socorrer', 'fail'),
        objective('a1_linea', 'activate'),
        objective('a1_plazo', 'activate'),
        { type: 'rest', owner: 0 },
        whileOpen(
          ['a1_linea'],
          line('chalcuchimac', '—Ya no llegamos. Que nadie rompa la formación: los collas vendrán por el costado.'),
        ),
      ],
    },
    {
      id: 't_dia_socorro',
      condition: { type: 'objective', objectiveId: 'a1_linea', state: 'completed' },
      // A road not taken counts as met, so the other choice is what rules this one out.
      unlessAny: ['a1_formar'],
      effects: [...OPEN_DAY, objective('a2_ola1', 'activate')],
    },
    {
      id: 't_dia_formado',
      condition: { type: 'objective', objectiveId: 'a1_plazo', state: 'completed' },
      effects: [...OPEN_DAY, objective('a2_flanco', 'activate')],
    },
    {
      // Nobody went to the ravine: the Collas come out of it against the side of the line.
      id: 't_flanco',
      condition: { type: 'objective', objectiveId: 'a2_flanco', state: 'completed' },
      effects: [
        { type: 'withdraw', owner: 1, entityTag: 'collas', pos: at(QUIPAIPAN_FIELD, 6, 14) },
        { type: 'withdraw', owner: 1, entityTag: 'arampa_yupanqui', pos: at(QUIPAIPAN_FIELD, 6, 14) },
        whileOpen(
          ['a2_dia'],
          line('quizquiz', '—¡Los collas salen de la quebradilla, por el sur! ¡Volved el flanco!', 5, true),
        ),
      ],
    },
    {
      id: 't_ola1',
      condition: { type: 'objective', objectiveId: 'a2_ola1', state: 'completed' },
      effects: [{ type: 'advance', entityTag: 'tupac_atao' }],
    },
    {
      id: 't_ola2',
      condition: { type: 'objective', objectiveId: 'a2_ola2', state: 'completed' },
      effects: [
        // Sarmiento ch. LXIV: Huáscar orders Huanca Auqui's division against one of the enemy's flanks.
        { type: 'advance', entityTag: 'flanco' },
        { type: 'advance', entityTag: 'huanca_auqui' },
        whileOpen(
          ['a2_dia'],
          line('quizquiz', '—¡Huanca Auqui viene por el costado del río! ¡Volved ese flanco!', 5, true),
        ),
      ],
    },
    {
      id: 't_ola3',
      condition: { type: 'objective', objectiveId: 'a2_ola3', state: 'completed' },
      effects: [
        // Held back while the Collas came in on the flank, if nobody went to the ravine.
        { type: 'advance', entityTag: 'tupac_atao' },
        whileOpen(
          ['a2_dia'],
          line('Crónica', 'Pasa el mediodía. Los del Cusco se turnan; los de Atahualpa son siempre los mismos.'),
        ),
      ],
    },
    {
      // With the Collas already in the fight, this company stays by Huáscar.
      id: 't_segunda',
      condition: { type: 'objective', objectiveId: 'a2_ola3', state: 'completed' },
      unlessAny: ['a1_formar'],
      effects: [{ type: 'advance', entityTag: 'segunda' }],
    },
    {
      // Sarmiento ch. LXIV: Atahualpa's men are pushed back to the tall dry grass. The order is the game's.
      id: 't_repliegue',
      condition: { type: 'objective', objectiveId: 'a2_repliegue', state: 'completed' },
      effects: [
        objective('a2_pajonal', 'activate'),
        whileOpen(
          ['a2_dia'],
          line(
            'quizquiz',
            '—¡Nos empujan! Retroceded al pajonal, con el vado a la espalda. ¡Sin romper la línea!',
            6,
            true,
          ),
        ),
      ],
    },
    {
      id: 't_pajonal',
      condition: { type: 'objective', objectiveId: 'a2_pajonal', state: 'completed' },
      effects: [
        { type: 'rest', owner: 0, pos: PAJONAL, radius: PAJONAL_RADIUS },
        whileOpen(
          ['a2_dia'],
          line('Crónica', 'La línea se rehace en el pajonal. Los hombres beben del río y se atan las heridas.'),
        ),
      ],
    },
    // Beaten that day, no captain is lost: the story needs them on the next. A last blow on the way strikes the order
    // from him, so it is given again to the one who falls.
    ...(['tupac_atao', 'titu_atauchi', 'huanca_auqui'] as const).flatMap((tag) =>
      [
        { id: `t_se_retira_${tag}`, below: 0.35 },
        { id: `t_se_levanta_${tag}`, below: 0.05 },
      ].map(({ id, below }): TriggerDef => ({
        id,
        condition: { type: 'entity_hurt', entityTag: tag, below },
        unlessAny: ['a2_dia'],
        effects: [{ type: 'withdraw', owner: 1, entityTag: tag, pos: at(QUIPAIPAN_HUASCAR, -4, 4) }],
      })),
    ),
    {
      id: 't_ola4',
      condition: { type: 'objective', objectiveId: 'a2_ola4', state: 'completed' },
      effects: [
        { type: 'advance', entityTag: 'reserva' },
        whileOpen(
          ['a2_dia'],
          line('chalcuchimac', '—Huáscar manda a los suyos. El sol baja: ¡aguantad hasta la noche!'),
        ),
      ],
    },
    {
      // Sarmiento ch. LXIV: they are pushed onto the long dry grass and Huáscar has it fired. The strong wind is
      // Pachacuti's.
      id: 't_puesta',
      condition: { type: 'objective', objectiveId: 'a2_dia', state: 'completed' },
      effects: [
        objective('a2_viento', 'activate'),
        objective('a2_retirada', 'activate'),
        objective('a2_pajonal', 'fail'),
        ...DAY_HOST.map((entityTag): TriggerEffect => ({
          type: 'withdraw',
          owner: 1,
          entityTag,
          pos: at(QUIPAIPAN_HUASCAR),
        })),
        { type: 'withdraw', owner: 1, entityTag: 'collas', pos: at(QUIPAIPAN_HUASCAR) },
        { type: 'withdraw', owner: 1, entityTag: 'arampa_yupanqui', pos: at(QUIPAIPAN_HUASCAR) },
        whileOpen(
          ['a2_retirada'],
          line(
            'chalcuchimac',
            '—Se apartan, y el viento sopla hacia nosotros. ¡Van a quemar el pajonal! ¡Todos al río!',
            6,
            true,
          ),
        ),
      ],
    },
    {
      id: 't_fuego',
      condition: { type: 'objective', objectiveId: 'a2_viento', state: 'completed' },
      effects: [environment('grass_fire'), environment('nightfall')],
    },
    {
      // Sarmiento ch. LXIV: Huáscar takes the high ground and does not cross after them.
      id: 't_noche',
      condition: { type: 'objective', objectiveId: 'a2_retirada', state: 'completed' },
      effects: [
        {
          type: 'act',
          kicker: 'Acto III · La noche',
          title: 'Al otro lado del Cotabamba',
          pause: true,
          image: 'media/cusco-inca/intro-noche.webp',
          text: 'El primer día es de Huáscar, que no cruza el río. En la quebrada, los generales queman dos trozos de sebo, uno por cada Inca, y miran cuál se apaga antes.',
        },
        ...DAY_HOST.map((entityTag): TriggerEffect => ({
          type: 'withdraw',
          owner: 1,
          entityTag,
          pos: at(QUIPAIPAN_HUASCAR),
          disband: true,
        })),
        { type: 'withdraw', owner: 1, entityTag: 'collas', pos: at(QUIPAIPAN_HUASCAR), disband: true },
        { type: 'withdraw', owner: 1, entityTag: 'exploradores', pos: at(QUIPAIPAN_HUASCAR), disband: true },
        { type: 'withdraw', owner: 1, entityTag: 'arampa_yupanqui', pos: at(QUIPAIPAN_HUASCAR), disband: true },
        // The litter spends the night near the ford, out of sight and clear of the column that marches at dawn.
        { type: 'withdraw', owner: 1, entityTag: 'huascar', pos: NIGHT_LITTER, pace: LITTER_PACE },
        environment('nightfall'),
        objective('a3_presagio', 'activate'),
        objective('a3_brasa', 'activate'),
        SCATTERED,
      ],
    },
    {
      id: 't_presagio',
      condition: { type: 'objective', objectiveId: 'a3_presagio', state: 'completed' },
      effects: [
        objective('a3_espias', 'activate'),
        objective('a3_descanso', 'activate'),
        objective('a3_flanco_n', 'activate'),
        objective('a3_flanco_s', 'activate'),
        line('Crónica', 'El sebo de Huáscar ardió más alto y se apagó primero. Los hombres cantan el haylli.'),
        whileOpen(
          ['a3_espias', 'a3_descanso'],
          line('chalcuchimac', '—Mañana entrará en esta quebrada. ¿Mandamos espías, o dejamos dormir a la gente?'),
        ),
      ],
    },
    {
      id: 't_espias',
      condition: { type: 'objective', objectiveId: 'a3_espias', state: 'completed' },
      effects: [
        objective('a3_descanso', 'fail'),
        objective('a3_vela', 'activate'),
        { type: 'explore', pos: at(QUIPAIPAN_FORD, 30), radius: 45 },
        whileOpen(
          ['a3_vela'],
          line(
            'Crónica',
            'Vuelven los espías: Tupac Atao cruzará el vado al alba con poca gente. Huáscar irá detrás, en su litera.',
            6,
          ),
        ),
      ],
    },
    {
      id: 't_descanso',
      condition: { type: 'objective', objectiveId: 'a3_descanso', state: 'completed' },
      effects: [
        objective('a3_espias', 'fail'),
        objective('a3_sueno', 'activate'),
        { type: 'rest', owner: 0 },
        whileOpen(
          ['a3_sueno'],
          line('quizquiz', '—Que duerman y curen a los heridos. Pero antes de que aclare, todos arriba.'),
        ),
      ],
    },
    ...(
      [
        ['a3_espias', 'a3_vela', 'a3_descanso'],
        ['a3_descanso', 'a3_sueno', 'a3_espias'],
      ] as const
    )
      // `requiresAll` takes the road not taken as met (one group), so that road is shut by name: with both clocks
      // rung, dawn broke twice and Tupac Atao's column came in double.
      .flatMap(([choice, clock, other]): TriggerDef[] => [
        {
          id: `t_escondidos_${choice}`,
          condition: { type: 'objective', objectiveId: 'a3_flanco_n', state: 'completed' },
          requiresAll: ['a3_flanco_s', choice],
          unlessAny: [clock, other],
          effects: [objective('a3_alba', 'activate')],
        },
        {
          id: `t_llama_alba_${choice}`,
          condition: { type: 'objective', objectiveId: 'a3_alba', state: 'completed' },
          requiresAll: [choice],
          unlessAny: [clock, other],
          effects: [objective(clock, 'complete')],
        },
      ]),
    {
      id: 't_alba_espias',
      condition: { type: 'objective', objectiveId: 'a3_vela', state: 'completed' },
      effects: DAWN,
    },
    {
      id: 't_alba_descanso',
      condition: { type: 'objective', objectiveId: 'a3_sueno', state: 'completed' },
      effects: DAWN,
    },
    {
      id: 't_zaga_dentro',
      condition: { type: 'unit_near', entityTag: 'zaga', pos: at(QUIPAIPAN_RAVINE), radius: 14 },
      unlessAny: ['a4_ahora'],
      effects: [
        objective('a4_dentro', 'complete'),
        whileOpen(['a4_ahora'], line('chalcuchimac', '—Ya están todos dentro.', 4, true)),
      ],
    },
    {
      // Seen, or struck by someone who did not wait: the word is given by itself.
      id: 't_descubiertos',
      condition: { type: 'entity_hurt', entityTag: 'avanzada', below: 0.99 },
      unlessAny: ['a4_ahora'],
      effects: [objective('a4_ahora', 'complete')],
    },
    {
      id: 't_limite',
      condition: { type: 'objective', objectiveId: 'a4_limite', state: 'completed' },
      unlessAny: ['a4_ahora'],
      effects: [
        objective('a4_ahora', 'complete'),
        whileOpen(['a4_avanzada'], line('quizquiz', '—¡Nos han visto! ¡A ellos!', 4, true)),
      ],
    },
    {
      id: 't_ahora_bien',
      condition: { type: 'objective', objectiveId: 'a4_ahora', state: 'completed' },
      requiresAll: ['a4_dentro'],
      unlessAny: ['a4_aviso'],
      effects: [
        objective('a4_sigilo', 'complete'),
        objective('a4_avanzada', 'activate'),
        { type: 'strike', pos: at(QUIPAIPAN_RAVINE, -4), radius: 36, damage: 35, quiet: true },
        { type: 'ritual', pos: at(QUIPAIPAN_RAVINE), sound: 'pututu' },
      ],
    },
    {
      id: 't_ahora_pronto',
      condition: { type: 'objective', objectiveId: 'a4_ahora', state: 'completed' },
      unlessAny: ['a4_dentro', 'a4_sigilo'],
      effects: [
        objective('a4_aviso', 'complete'),
        objective('a4_sigilo', 'fail'),
        objective('a4_avanzada', 'activate'),
        { type: 'withdraw', owner: 1, entityTag: 'zaga', pos: at(QUIPAIPAN_HUASCAR), rout: true },
        { type: 'ritual', pos: at(QUIPAIPAN_RAVINE), sound: 'pututu' },
        line('quizquiz', '—¡Demasiado pronto! La zaga escapa por el vado: Huáscar vendrá prevenido.', 5, true),
      ],
    },
    {
      // Sarmiento ch. LXV: Tupac Atao, taken badly wounded, says that Huáscar comes behind with five thousand men.
      id: 't_tupac_preso',
      condition: { type: 'objective', objectiveId: 'a4_avanzada', state: 'completed' },
      effects: [
        objective('a4_paso', 'activate'),
        objective('a4_listos', 'activate', false),
        { type: 'strike', pos: at(QUIPAIPAN_RAVINE), radius: 1, damage: 999, entityTag: 'tupac_atao', quiet: true },
        { type: 'withdraw', owner: 1, entityTag: 'tupac_atao', pos: RAVINE_END },
        { type: 'withdraw', owner: 1, entityTag: 'avanzada', pos: RAVINE_END, disband: true },
        { type: 'withdraw', owner: 1, entityTag: 'zaga', pos: RAVINE_END, disband: true },
        whileOpen(
          ['a4_cerrar'],
          line(
            'chalcuchimac',
            '—Tupac Atao está preso y malherido. Dice que Huáscar viene detrás con cinco mil hombres. ¡A los flancos otra vez!',
            6,
            true,
          ),
        ),
      ],
    },
    {
      id: 't_llama_litera',
      condition: { type: 'objective', objectiveId: 'a4_listos', state: 'completed' },
      unlessAny: ['a4_paso'],
      effects: [objective('a4_paso', 'complete', false)],
    },
    {
      id: 't_litera_en_camino',
      condition: { type: 'objective', objectiveId: 'a4_paso', state: 'completed' },
      unlessAny: ['a4_listos'],
      effects: [objective('a4_listos', 'fail', false)],
    },
    {
      id: 't_huascar_confiado',
      condition: { type: 'objective', objectiveId: 'a4_paso', state: 'completed' },
      requiresAll: ['a4_dentro'],
      effects: huascarEnters(host('escuadron', 4, 15, 6)),
    },
    {
      id: 't_huascar_prevenido',
      condition: { type: 'objective', objectiveId: 'a4_paso', state: 'completed' },
      requiresAll: ['a4_aviso'],
      effects: huascarEnters(host('escuadron', 7, 20, 9)),
    },
    {
      // He sees his dead on the ground and turns back, whether or not the word was given.
      id: 't_ve_muertos',
      condition: { type: 'unit_near', entityTag: 'huascar', pos: at(QUIPAIPAN_RAVINE, 6), radius: 6 },
      requiresAll: ['a4_paso'],
      unlessAny: ['a4_cerrar'],
      effects: [objective('a4_cerrar', 'complete')],
    },
    {
      id: 't_escuadron_herido',
      condition: { type: 'entity_hurt', entityTag: 'escuadron', below: 0.99 },
      unlessAny: ['a4_cerrar'],
      effects: [objective('a4_cerrar', 'complete')],
    },
    {
      id: 't_cerrar',
      condition: { type: 'objective', objectiveId: 'a4_cerrar', state: 'completed' },
      effects: [
        { type: 'withdraw', owner: 1, entityTag: 'huascar', pos: at(QUIPAIPAN_FORD, 40, 4), pace: LITTER_FLIGHT },
        objective('a4_salida', 'activate'),
        { type: 'strike', pos: at(QUIPAIPAN_RAVINE, 4), radius: 34, damage: 25, quiet: true },
        { type: 'ritual', pos: at(QUIPAIPAN_RAVINE), sound: 'pututu' },
        line('huascar', '—¡Son los nuestros los que yacen aquí! ¡Atrás! ¡Volved al vado!', 5, true),
        whileOpen(
          ['a4_salida', 'a4_huascar'],
          line('chalcuchimac', '—¡Quizquiz, cierra abajo! Yo voy por la litera.', 5),
        ),
      ],
    },
    {
      id: 't_encerrado',
      condition: { type: 'objective', objectiveId: 'a4_salida', state: 'completed' },
      effects: [
        { type: 'withdraw', owner: 1, entityTag: 'huascar', pos: at(QUIPAIPAN_LITTER), pace: LITTER_FLIGHT },
        objective('a4_huascar', 'activate'),
        whileOpen(['a4_huascar'], line('quizquiz', '—La salida está cerrada. ¡Es tuyo, Chalcuchímac!', 4, true)),
      ],
    },
    {
      id: 't_huascar_escapa',
      condition: { type: 'unit_near', entityTag: 'huascar', pos: at(QUIPAIPAN_FORD, 24, 4), radius: 9 },
      requiresAll: ['a4_cerrar'],
      unlessAny: ['a4_salida'],
      effects: [
        {
          type: 'defeat',
          text: 'La litera de Huáscar ha vuelto a cruzar el vado. Lleva a Quizquiz a la boca de la quebrada en cuanto des la señal.',
        },
      ],
    },
    {
      // Sarmiento ch. LXV: Chalcuchímac pulls him from the litter with his own hands and rides it to the plateau.
      id: 't_litera',
      condition: { type: 'objective', objectiveId: 'a4_huascar', state: 'completed' },
      effects: [
        environment('litter_taken'),
        { type: 'camera', pos: at(QUIPAIPAN_LITTER), zoom: 32, seconds: 2 },
        { type: 'withdraw', owner: 1, entityTag: 'escuadron', pos: at(QUIPAIPAN_HUASCAR), disband: true },
        { type: 'withdraw', owner: 1, entityTag: 'huascar', pos: at(QUIPAIPAN_RAVINE, -16, 2) },
        {
          type: 'wave',
          owner: 1,
          units: [{ kind: UnitKind.INCA_WARRIOR, count: 1, tag: 'titu_atauchi' }, ...host('llano', 4, 22, 9)],
          formation: 'host',
          tactic: { kind: 'hold_works' },
          spawn: PLAIN_HOST,
          pos: PLAIN_HOST,
          radius: 6,
          objective: 'position',
        },
        { type: 'explore', pos: at(QUIPAIPAN_FIELD), radius: 40 },
        objective('a4_cortina', 'activate'),
        whileOpen(
          ['a4_cortina'],
          line(
            'chalcuchimac',
            '—Huáscar es nuestro. Yo iré en su litera, con la cortina recogida, hasta los que esperan en el llano.',
            6,
          ),
        ),
        whileOpen(
          ['a4_cortina'],
          line(
            'quizquiz',
            '—Id junto a la litera y os tendrán por su escolta. Cuando caiga la cortina, atacamos todos.',
            6,
          ),
        ),
      ],
    },
    {
      id: 't_cerca',
      condition: { type: 'unit_near', entityTag: 'chalcuchimac', pos: PLAIN_HOST, radius: 36 },
      requiresAll: ['a4_huascar'],
      unlessAny: ['a4_cortina'],
      effects: [
        objective('a4_cerca', 'complete'),
        whileOpen(
          ['a4_cortina'],
          line('Crónica', 'Los del llano ven la litera y gritan de alegría: creen que vuelve su Inca.', 4, true),
        ),
      ],
    },
    {
      // Sarmiento ch. LXV: a wounded prisoner who got loose tells them who is in the litter.
      id: 't_encima',
      condition: { type: 'unit_near', entityTag: 'chalcuchimac', pos: PLAIN_HOST, radius: 16 },
      requiresAll: ['a4_huascar'],
      unlessAny: ['a4_cortina'],
      effects: [
        objective('a4_encima', 'complete'),
        objective('a4_cortina', 'complete'),
        line('titu_atauchi', '—¡Un herido dice que no es el Inca! ¡Es Chalcuchímac! ¡A las armas!', 5, true),
      ],
    },
    {
      // A blow struck before the signal gives the game away too.
      id: 't_llano_herido',
      condition: { type: 'entity_hurt', entityTag: 'llano', below: 0.99 },
      requiresAll: ['a4_huascar'],
      unlessAny: ['a4_cortina'],
      effects: [
        objective('a4_encima', 'complete'),
        objective('a4_cortina', 'complete'),
        line('titu_atauchi', '—¡No es el Inca! ¡Es una trampa! ¡A las armas!', 5, true),
      ],
    },
    {
      id: 't_cortina',
      condition: { type: 'objective', objectiveId: 'a4_cortina', state: 'completed' },
      effects: [environment('curtain_falls'), environment('litter_down')],
    },
    {
      id: 't_cortina_pronto',
      condition: { type: 'objective', objectiveId: 'a4_cortina', state: 'completed' },
      unlessAny: ['a4_cerca'],
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: host('retaguardia', 2, 12, 5),
          formation: 'host',
          tactic: { kind: 'hold_works' },
          spawn: REARGUARD,
          pos: REARGUARD,
          radius: 5,
          objective: 'position',
        },
        ...HOST_BREAKS,
        line('quizquiz', '—Estábamos lejos: huyen enteros, y su retaguardia guarda el puente.', 5, true),
      ],
    },
    {
      id: 't_cortina_justo',
      condition: { type: 'objective', objectiveId: 'a4_cortina', state: 'completed' },
      requiresAll: ['a4_cerca'],
      unlessAny: ['a4_encima'],
      effects: [
        { type: 'strike', pos: PLAIN_HOST, radius: 22, damage: 30, quiet: true },
        ...HOST_BREAKS,
        line('Crónica', 'Cae la cortina. Los del llano comprenden que su Inca está preso y se rompen.', 5, true),
      ],
    },
    {
      id: 't_cortina_tarde',
      condition: { type: 'objective', objectiveId: 'a4_encima', state: 'completed' },
      effects: [
        objective('a4_pelean', 'activate'),
        { type: 'withdraw', owner: 1, entityTag: 'llano', pos: at(QUIPAIPAN_FIELD, 6, 3) },
      ],
    },
    {
      id: 't_rompen',
      condition: { type: 'objective', objectiveId: 'a4_pelean', state: 'completed' },
      effects: [...HOST_BREAKS, line('Crónica', 'Sin su Inca, los del llano dejan de pelear y huyen hacia el puente.')],
    },
    {
      id: 't_ahogados',
      condition: { type: 'unit_near', entityTag: 'llano', pos: at(QUIPAIPAN_BRIDGE), radius: 10 },
      requiresAll: ['a4_cortina'],
      effects: [
        { type: 'strike', pos: at(QUIPAIPAN_BRIDGE), radius: 14, damage: 60, quiet: true },
        line('Crónica', 'El puente es angosto: los que huyen se empujan, y muchos caen al Cotabamba y se ahogan.'),
      ],
    },
    {
      id: 't_quiuipay',
      condition: { type: 'objective', objectiveId: 'a4_puente', state: 'completed' },
      effects: [
        { type: 'withdraw', owner: 1, pos: BEYOND_BRIDGE, disband: true },
        { type: 'truce' },
        { type: 'site_phase', phase: 'quiuipay' },
        {
          type: 'wave',
          owner: 1,
          units: [{ kind: UnitKind.INCA_WARRIOR, count: 1, tag: 'huascar' }],
          spawn: at(QUIPAIPAN_QUIUIPAY_GATE, -9, 0),
          pos: at(QUIPAIPAN_QUIUIPAY_GATE, -9, 0),
          radius: 1,
          objective: 'position',
        },
        {
          type: 'act',
          kicker: 'Acto V · Quiuipay',
          title: 'A media legua del Cusco',
          speaker: 'Crónica',
          image: 'media/cusco-inca/intro-quiuipay.webp',
          text: 'Titu Atauchi está preso y el camino queda libre. Los vencedores llevan a Huáscar a las casas de Quiuipay, a media legua del Cusco.',
        },
        objective('a5_quiuipay', 'activate'),
        { type: 'explore', pos: QUIUIPAY, radius: 50 },
        { type: 'explore', pos: at(QUIPAIPAN_YAUINA), radius: 30 },
        { type: 'camera', pos: QUIUIPAY, zoom: 50, seconds: 2.5 },
      ],
    },
    {
      id: 't_casas',
      condition: { type: 'objective', objectiveId: 'a5_quiuipay', state: 'completed' },
      effects: [
        objective('a5_yauina', 'activate'),
        objective('a5_recorrido', 'activate'),
        whileOpen(
          ['a5_yauina'],
          line('quizquiz', '—Que unos hombres suban al cerro Yauina. Quiero saber qué hace la ciudad.'),
        ),
      ],
    },
    {
      // Sarmiento ch. LXV: from Yauina they hear the city's mourning, and send word not to fear.
      id: 't_llanto',
      condition: { type: 'objective', objectiveId: 'a5_yauina', state: 'completed' },
      effects: [
        { type: 'explore', pos: at(QUIPAIPAN_CUSCO), radius: 60 },
        { type: 'camera', pos: at(QUIPAIPAN_CUSCO), zoom: 70, seconds: 3 },
        objective('a5_perdon', 'activate'),
        line('Crónica', 'Desde Yauina se oye el llanto de todo el Cusco.', 5),
        line('chalcuchimac', '—Decidles que no teman: la guerra era entre dos hermanos.', 5),
      ],
    },
    {
      id: 't_mensaje',
      condition: { type: 'objective', objectiveId: 'a5_perdon', state: 'completed' },
      effects: [
        ayllu('ayllu_hanan', -5),
        ayllu('ayllu_hurin', 6),
        objective('a5_ayllus', 'activate'),
        { type: 'camera', pos: QUIUIPAY, zoom: 45, seconds: 2.5 },
        line('Crónica', 'Los ayllus salen de la ciudad y se sientan por linajes. Gente armada los rodea.', 6),
      ],
    },
    {
      id: 't_sientan',
      condition: { type: 'unit_near', entityTag: 'ayllu_hanan', pos: at(QUIPAIPAN_QUIUIPAY_GATE, -5, 7), radius: 3 },
      effects: [environment('assembly_sits')],
    },
    {
      // Sarmiento ch. LXVI: the pardon and the punishments, and the obedience paid towards Cajamarca.
      id: 't_quizquiz_juzga',
      condition: { type: 'objective', objectiveId: 'a5_ayllus', state: 'completed' },
      effects: [
        objective('a5_fin', 'activate'),
        line('quizquiz', '—Merecíais la muerte y os perdono. Pero los capitanes de Huáscar recibirán su castigo.', 7),
        line(
          'Crónica',
          'A unos los golpean con una piedra en la espalda y a los más culpables los matan. Los demás miran hacia Cajamarca, se arrancan pestañas y cejas como ofrenda y gritan: ¡Viva Atahualpa!',
          10,
        ),
      ],
    },
  ],
};
