import { BuildingKind, Era, CivId, HistoricalPeriod, UnitKind } from '../../../core/types';
import { TARAPACA_HEIGHTFIELD } from '../../../model/defs/tarapacaHeightmap';
import {
  TARAPACA_CUESTA,
  TARAPACA_GUNS,
  TARAPACA_PLACES,
  TARAPACA_PLOTS,
  TARAPACA_SIZE,
  TARAPACA_STREAM,
  TARAPACA_VILLAGE,
} from '../../../model/defs/tarapacaValley';
import type { MissionDef, MissionPoint, ObjectiveDef, TriggerDef, TriggerEffect } from '../../types';

// La quebrada in five acts, in the order of the day. Documented: no guard posted, Cáceres up the wall against Santa
// Cruz, the guns taken, Ramírez up the valley floor against Bolognesi, the shortage of cartridges, the charge of the
// Granaderos, the Chileans asleep by the water, Dávila's and Herrera's divisions from Pachica, the wounded left with
// the surgeons and the march to Arica. The game's own: every figure of the ammunition, the way round by the north,
// choosing what the afternoon strikes first, the wounded found by night, the guns hidden before leaving, what the six
// mules carry and what comes of it (docs/historia/campanas/tarapaca.md). The burnt houses of San Lorenzo are told, never shown nor ordered.
type Place = { readonly x: number; readonly z: number };
type Troops = { kind: UnitKind; count: number; tag?: string }[];
const at = (p: Place, dx = 0, dz = 0): MissionPoint => ({ dx: p.x + dx, dz: p.z + dz });
const norm = (p: Place) => ({ x: p.x / TARAPACA_SIZE, z: p.z / TARAPACA_SIZE });
const P = TARAPACA_PLACES;
const V = TARAPACA_VILLAGE;
/** The ground Cáceres takes and holds: Santa Cruz's halt, a little nearer the wall. */
const PAMPA = P.santaCruz;

const CACERES = 'Andrés A. Cáceres';
const SUAREZ = 'Belisario Suárez';
const BOLOGNESI = 'Francisco Bolognesi';

const { CARAVAN, CHILE_INFANTE, ARTILLERY, CAVALRY, REPUBLICA_DEFENSOR, RIFLEMAN, WORKER } = UnitKind;

const say = (speaker: string, text: string, duration = 7): TriggerEffect => ({
  type: 'dialogue',
  speaker,
  text,
  duration,
});
const open = (objectiveId: string): TriggerEffect => ({
  type: 'objective',
  objectiveId,
  state: 'activate',
  announce: true,
});
const close = (objectiveId: string, state: 'complete' | 'fail' = 'complete'): TriggerEffect => ({
  type: 'objective',
  objectiveId,
  state,
});
const walk = (owner: 0 | 1, entityTag: string, pos: MissionPoint, rout = false): TriggerEffect => ({
  type: 'withdraw',
  owner,
  entityTag,
  pos,
  ...(rout ? { rout } : {}),
});
const gone = (owner: 0 | 1, entityTag: string): TriggerEffect => ({
  type: 'withdraw',
  owner,
  entityTag,
  pos: at(P.pachica),
  disband: true,
});
const done = (objectiveId: string): TriggerDef['condition'] => ({ type: 'objective', objectiveId, state: 'completed' });
const opened = (objectiveId: string): TriggerDef['condition'] => ({
  type: 'objective',
  objectiveId,
  state: 'activate',
});
const join = (place: MissionPoint, units: Troops, radius = 4): TriggerEffect => ({
  type: 'wave',
  owner: 0,
  units,
  pos: place,
  radius,
  quiet: true,
});
/** Chileans who stand at a place. */
const post = (place: MissionPoint, units: Troops, radius = 4): TriggerEffect => ({
  type: 'wave',
  owner: 1,
  units,
  pos: place,
  objective: 'position',
  radius,
  quiet: true,
});
/** Chileans who come and keep coming. */
const column = (spawn: MissionPoint, target: MissionPoint, units: Troops): TriggerEffect => ({
  type: 'wave',
  owner: 1,
  units,
  pos: target,
  spawn,
  target,
  formation: 'line',
  press: true,
});
/** A shell that falls among the men. */
const shell = (p: Place, dx: number, dz: number, damage = 10): TriggerEffect => ({
  type: 'strike',
  pos: at(p, dx, dz),
  radius: 4,
  damage,
  owner: 0,
});

const stand = (id: string, pos: MissionPoint, radius: number, minUnits: number, time: number, title: string) =>
  ({
    id,
    kind: 'hold',
    pos,
    radius,
    time,
    minUnits,
    fighters: true,
    keepsTime: true,
    hidden: true,
    title,
  }) satisfies ObjectiveDef;

/** The wounded who can still walk, and where each group is found by night. */
const WOUNDED = [
  { id: 'a5_pampa', tag: 'heridos_pampa', place: { x: 122, z: 122 }, count: 6, where: 'de la pampa' },
  { id: 'a5_cuesta', tag: 'heridos_cuesta', place: { x: 140, z: 173 }, count: 5, where: 'de la cuesta de la Visagra' },
  { id: 'a5_borde', tag: 'heridos_borde', place: { x: 98, z: 194 }, count: 5, where: 'del borde de San Lorenzo' },
] as const;
/** Chilean soldiers who gave themselves up by night, asking for water. */
const THIRSTY = { x: 152, z: 206 } as const;
const GUN_PARK = { x: 101, z: 113 } as const;
const BROW_GUNS = [
  { x: P.borde.x - 5, z: P.borde.z + 5 },
  { x: P.borde.x + 5, z: P.borde.z - 5 },
] as const;
/** Where the scattered Chileans are found in the afternoon. */
const BY_THE_WATER = { x: 172, z: 170 } as const;
const AT_SAN_LORENZO = { x: 140, z: 222 } as const;

/** The quebrada from Pachica to San Lorenzo and the pampa over the village: x, z and radius of each stretch. */
const KNOWN_GROUND = [
  [P.pachica.x, P.pachica.z, 34],
  [P.quillahuasa.x, P.quillahuasa.z, 44],
  [P.norte.x, P.norte.z, 40],
  [150, 82, 40],
  [V.x, V.z, 48],
  [PAMPA.x, PAMPA.z, 44],
  [P.visagra.x, P.visagra.z, 40],
  [P.visagraPie.x + 8, P.visagraPie.z + 6, 40],
  [P.sanLorenzo.x, P.sanLorenzo.z, 40],
] as const;

/**
 * The six mules the army had left take three loads, a pair at a time. A pair can go back to a load already taken: `agua`
 * twice raises two groups on the cuesta, and so on.
 */
const MULE_LOADS = [
  {
    id: 'agua',
    tag: 'mula_agua',
    place: { x: 199, z: 124 },
    title: 'agua del arroyo',
    reward: 'Levanta a un grupo de hombres rendidos en la cuesta',
    said: '—Dos barriles por mula. Más no aguantan cuesta arriba.',
  },
  {
    id: 'heridos',
    tag: 'mula_heridos',
    place: { x: 170, z: 129 },
    title: 'heridos que no pueden andar',
    reward: 'Dos hombres menos se quedan con los cirujanos',
    said: '—Agárrate al arzón, y no te sueltes aunque te duermas.',
  },
  {
    id: 'cartuchos',
    tag: 'mula_cartuchos',
    place: { x: 186, z: 104 },
    title: 'los cartuchos que quedan',
    reward: 'La retaguardia podrá esperar a un grupo de rezagados',
    said: '—De San Francisco aquí dejamos cientos de cajas por el camino. Estas, no.',
  },
] as const;
type LoadId = (typeof MULE_LOADS)[number]['id'];
const TURNS = [1, 2, 3] as const;
const loaded = (load: LoadId, turn: number): string => `carga_${load}_${turn}`;
const LOAD_GOALS = MULE_LOADS.flatMap((l) => TURNS.map((turn) => loaded(l.id, turn)));
const MULES = ['mula', ...MULE_LOADS.map((l) => l.tag)];
const dropped = (load: LoadId): string => `a5_dejar_${load}`;
const shouldered = (load: LoadId): string => `a5_subir_${load}`;
/**
 * The two ways a load's pair number `turn` still counts on the cuesta: another pair carries the same, or nobody left the
 * load of the one that fell.
 */
const stillCounts = (load: LoadId, turn: number): Pick<TriggerDef, 'requiresAll' | 'unlessAny'>[] => [
  ...(turn < 3 ? [{ requiresAll: [loaded(load, turn), loaded(load, turn + 1)] }] : []),
  {
    requiresAll: [loaded(load, turn)],
    unlessAny: [...(turn < 3 ? [loaded(load, turn + 1)] : []), dropped(load)],
  },
];

const [, , HALFWAY, LAST_BEND, TOP] = TARAPACA_CUESTA;
/** Where the men who can go no further sit down, in the order the column passes. */
const EXHAUSTED = [
  { x: 256, z: 82 },
  { x: 282, z: 62 },
  { x: 277, z: 90 },
] as const;
/** Which pair falls, and what rules it out. */
const FALLS: readonly { load: LoadId; turn: number; unless: string[] }[] = [
  ...(['agua', 'heridos', 'cartuchos'] as const).map((load) => ({ load, turn: 2, unless: [] })),
  ...(['cartuchos', 'heridos', 'agua'] as const).map((load, i, order) => ({
    load,
    turn: 1,
    unless: [...MULE_LOADS.map((l) => loaded(l.id, 2)), ...order.slice(0, i).map((heavier) => loaded(heavier, 1))],
  })),
];
const MULE_YARD = { x: 186, z: 124 } as const;
const HOSPITAL = MULE_LOADS[1].place;
const RANKS = ['iquique', 'davila', 'herrera', ...WOUNDED.map((w) => w.tag)];

export const mTarapaca: MissionDef = {
  id: 'm_tarapaca',
  commanders: ['buendia', 'caceres', 'bolognesi'],
  title: 'La quebrada',
  buildingNames: { [BuildingKind.FORTRESS]: 'Fortín' },
  subtitle: 'Tarapacá · 27 de noviembre de 1879',
  history:
    'Tras la derrota de San Francisco (19 de noviembre), el ejército peruano llega al oasis de Tarapacá sin caballería, sin artillería y con hambre. El 27, una división chilena que lleva más de un día casi sin agua intenta cercarlo en tres columnas.\n' +
    'La niebla las desordena y los peruanos las baten una tras otra, por la mañana en la pampa y por la tarde junto al agua. Ganan la batalla y pierden la provincia: esa misma noche empieza la retirada a Arica.',
  victory:
    'El ejército llega a Pachica y sigue por la sierra: Mocha, Jaiña, Camiña, Codpa. Faltan el agua y el pan; en una sola jornada se quedan atrás cientos de hombres. Entra en Arica el 18 de diciembre, y a Buendía y a Suárez los espera un proceso. Tarapacá no volverá a ser peruana.',
  defeat:
    'El ejército del sur se deshace en la quebrada. Ya no queda quien pueda marchar a Arica, y el camino de Tacna está abierto.',
  period: HistoricalPeriod.REPUBLIC,
  periodNote: 'Campaña de Tarapacá · 1879',
  narrator: 'Ejército del Sur',
  playerCiv: CivId.REPUBLIC,
  enemyCiv: CivId.CHILE,
  playerName: 'Ejército del Perú',
  enemyName: 'Ejército de Chile',
  region: 'south_coast',
  map: { seed: 1879, type: 'coast', size: TARAPACA_SIZE },
  layout: {
    labels: [
      { text: 'Tarapacá', ...norm(V), kind: 'settlement' },
      { text: 'Quillahuasa', ...norm(P.quillahuasa), kind: 'settlement' },
      { text: 'San Lorenzo', ...norm(P.sanLorenzo), kind: 'settlement' },
      { text: 'Huarasiña', ...norm(P.huarasina), kind: 'settlement' },
      { text: 'Cuesta de la Visagra', ...norm({ x: 128, z: 167 }), kind: 'region' },
      { text: 'Cerro Redondo', ...norm({ x: 268, z: 150 }), kind: 'region' },
      { text: 'Pampa de Tarapacá', ...norm({ x: 50, z: 80 }), kind: 'region' },
      { text: 'Cuesta de Pachica', ...norm(LAST_BEND), kind: 'region' },
      { text: 'Camino de Pachica', ...norm(P.pachica), kind: 'region' },
    ],
    base: norm(V),
    opening: norm({ x: 166, z: 130 }),
    departure: norm(P.pachica),
    enemyBase: norm(P.dibujo),
    discoveries: [{ heritageId: 'tarapaca_visagra' }, { heritageId: 'tarapaca_san_lorenzo' }],
    site: {
      id: 'tarapaca_site',
      // The village pad is flat at 5 m in the mission heightfield; the test pins the pair.
      y: 5,
      heightField: TARAPACA_HEIGHTFIELD,
      focus: norm(V),
      keepout: [
        { ...norm(V), rx: 0.095, rz: 0.075 },
        { ...norm(P.quillahuasa), rx: 0.05, rz: 0.08 },
        { ...norm({ x: 136, z: 240 }), rx: 0.07, rz: 0.06 },
        { ...norm(P.huarasina), rx: 0.08, rz: 0.05 },
        { ...norm({ x: 134, z: 170 }), rx: 0.08, rz: 0.05 },
        { ...norm({ x: 206, z: 60 }), rx: 0.08, rz: 0.05 },
      ],
      buildKeepout: [{ ...norm(V), rx: 0.095, rz: 0.075 }],
    },
    // The wounded who cannot walk, and the men who give out on the cuesta.
    assembly: {
      tags: [...TURNS.map((n) => `graves_${n}`), ...[1, 2, 3, 4].map((n) => `rendidos_${n}`)],
      event: 'assembly_sits',
    },
    // Molles and fruit trees along the water; nothing grows on the pampa.
    groves: [
      { ...norm({ x: 236, z: 46 }), rx: 0.018, rz: 0.05, count: 9 },
      { ...norm({ x: 226, z: 90 }), rx: 0.02, rz: 0.03, count: 7 },
      { ...norm({ x: 196, z: 160 }), rx: 0.02, rz: 0.03, count: 8 },
      { ...norm({ x: 176, z: 196 }), rx: 0.02, rz: 0.03, count: 7 },
      { ...norm({ x: 152, z: 236 }), rx: 0.02, rz: 0.02, count: 6 },
      { ...norm({ x: 118, z: 252 }), rx: 0.02, rz: 0.02, count: 6 },
      { ...norm({ x: 112, z: 288 }), rx: 0.03, rz: 0.015, count: 6 },
    ],
    roads: [
      { from: at(V, 14, 2), to: at(P.quillahuasa, -4, 4), width: 3 },
      { from: at(P.quillahuasa, -4, 4), to: at(P.pachica), width: 3 },
      { from: at(P.quillahuasa, -8, -8), to: at(P.norte), width: 2 },
      { from: at(P.pachica), to: at(TARAPACA_CUESTA[0]), width: 3 },
      ...TARAPACA_CUESTA.slice(1).map((bend, i) => ({ from: at(TARAPACA_CUESTA[i]!), to: at(bend), width: 3 })),
      { from: at(V, 6, 8), to: at(P.visagraPie), width: 3 },
      { from: at(P.visagraPie), to: at(P.visagra), width: 3 },
      { from: at(P.visagraPie), to: at(P.sanLorenzo, -4, -6), width: 3 },
      { from: at(P.sanLorenzo, -4, -6), to: at(P.huarasina, -8, 0), width: 3 },
      { from: at(P.huarasina, -8, 0), to: at(P.dibujo), width: 3 },
    ],
  },
  mapOverrides: {
    climate: { aridity: 1, moisture: 0.12, temperature: 0.9 },
    vegetation: {
      density: 0,
      variants: { broad: 0, molle: 1 },
      groundCover: 0,
      groundCoverWeights: { grass: 0, ichu: 0, fern: 0, pebble: 1.6, gravel: 1.2 },
    },
    resources: { tree: 0, mine: 0, well: 0, berry: 0, hunt: 0, fishing: 0, scatter: 0 },
    culturalLandscape: null,
    groundTint: '#d2c4ae',
  },
  atmosphere: {
    fogDensity: 0.0012,
    sunWarmth: 1.0,
    skyTint: '#d9dcd8',
    naturalLight: {
      bounce: '#a89070',
      ground: { trodden: '#a68e6e', tilled: '#75624a', pale: '#b8a07a', stony: '#958b7a' },
    },
  },
  timeOfDay: 'morning',
  startingEra: Era.REPUBLIC,
  unitSpeedScale: 0.75,
  startingResources: { food: 0, wood: 0, silver: 1700, stone: 0 },
  start: {
    playerBase: false,
    enemyBase: false,
    enemyOpeningUnits: false,
    openingUnits: false,
    units: [
      { kind: RIFLEMAN, dx: -8, dz: 3, count: 1, tag: 'caceres' },
      { kind: RIFLEMAN, dx: -12, dz: 2, count: 22 },
      { kind: REPUBLICA_DEFENSOR, dx: 15, dz: -1, count: 1, tag: 'bolognesi' },
      { kind: REPUBLICA_DEFENSOR, dx: 12, dz: 3, count: 14 },
      { kind: WORKER, dx: 24, dz: -10, count: 5 },
    ],
  },
  // Every Chilean follows the script: Santa Cruz, Ramírez, Arteaga and the Granaderos.
  enemy: { active: true, difficulty: 'normal', aggression: 0.8, economy: false, attacks: false, scripted: true },
  tutorial: true,
  modelMission: true,
  introStyle: 'cinema',
  intro: [
    {
      kicker: 'Tarapacá · 27 de noviembre de 1879',
      title: 'Un hilo de agua',
      text: 'El ejército del sur ha cruzado el desierto después de San Francisco. Dejó atrás los cañones y no tiene caballos. En esta quebrada hay agua, maíz y fruta verde. Anoche nadie puso guardias: dos divisiones se han adelantado a Pachica en busca de víveres.',
      seconds: 17,
      source: 'docs/historia/campanas/tarapaca.md',
      image: 'media/tarapaca/cine-quebrada.webp',
      motion: 'push',
    },
    {
      kicker: 'El plan chileno',
      title: 'Tres columnas y una niebla',
      text: 'Arteaga quiere cerrar la quebrada por los dos extremos. Santa Cruz debe cortar el camino del norte, Ramírez subir por el fondo y él mismo llegar por la pampa. Pero la camanchaca ha extraviado a Santa Cruz, y sus hombres llevan más de un día casi sin beber.',
      seconds: 17,
      source: 'docs/historia/campanas/tarapaca.md',
      map: {
        view: { x: 0, z: 0, size: 320 },
        marks: [
          { x: V.x, z: V.z - 9, label: 'Tarapacá', side: 'player' },
          { x: P.quillahuasa.x + 6, z: P.quillahuasa.z - 8, label: 'Quillahuasa', side: 'place' },
          { x: P.huarasina.x + 10, z: P.huarasina.z + 6, label: 'Huarasiña', side: 'place' },
          { x: P.pachica.x, z: P.pachica.z + 6, label: 'A Pachica', side: 'place' },
        ],
        routes: [
          {
            side: 'enemy',
            label: 'Santa Cruz',
            points: [
              { x: 10, z: 214 },
              { x: 54, z: 150 },
              { x: PAMPA.x, z: PAMPA.z },
            ],
            delay: 1.2,
          },
          {
            side: 'enemy',
            label: 'Ramírez',
            points: [
              { x: P.dibujo.x, z: P.dibujo.z },
              { x: P.huarasina.x, z: P.huarasina.z },
              { x: 158, z: 196 },
              { x: V.x + 6, z: V.z + 14 },
            ],
            delay: 3,
          },
          {
            side: 'enemy',
            label: 'Arteaga',
            points: [
              { x: 8, z: 252 },
              { x: P.arteaga.x, z: P.arteaga.z },
              { x: 92, z: 146 },
            ],
            delay: 4.8,
          },
          {
            side: 'player',
            label: 'Dávila y Herrera',
            dashed: true,
            points: [
              { x: P.pachica.x, z: P.pachica.z },
              { x: P.quillahuasa.x, z: P.quillahuasa.z },
              { x: V.x + 14, z: V.z - 4 },
            ],
            delay: 6.4,
          },
        ],
      },
    },
    {
      kicker: 'Tu mando',
      title: 'Arriba o nada',
      text: 'Desde el fondo de la quebrada no se puede pelear: quien tenga el borde tendrá la batalla. Sube con Cáceres, deja a Bolognesi en el pueblo y cuenta los cartuchos. No hay más que los que se ven arriba.',
      seconds: 14,
      source: 'docs/historia/campanas/tarapaca.md',
      image: 'media/tarapaca/cine-linea.webp',
      motion: 'pan-right',
    },
  ],
  epilogueImage: 'media/tarapaca/intro-epilogo.webp',
  allowedUnits: [],
  allowedBuildings: [],
  allowedTechs: [],
  unitNames: {
    [RIFLEMAN]: 'Infante de línea',
    [REPUBLICA_DEFENSOR]: 'Guardia de Arequipa',
    [WORKER]: 'Arriero',
    [CARAVAN]: 'Mula',
    [ARTILLERY]: 'Cañón de montaña',
    [CHILE_INFANTE]: 'Infante chileno',
    [CAVALRY]: 'Granadero a caballo',
  },
  unitDescriptions: {
    [RIFLEMAN]:
      'Soldado de los batallones de línea, Zepita y Dos de Mayo entre ellos. Sin cartuchos pelea a la bayoneta.',
    [REPUBLICA_DEFENSOR]:
      'Soldado de la división de Bolognesi, que defendió el pueblo. Sin cartuchos pelea a la bayoneta.',
    [WORKER]: 'Hombre de la quebrada con sus mulas. No combate.',
    [CARAVAN]: 'Una de las seis que le quedan al ejército. Carga una sola cosa y no combate.',
    [ARTILLERY]: 'Pieza ligera de montaña de la división chilena.',
  },
  resourceNames: { silver: 'Cartuchos' },
  resourceIcons: { silver: '🧨' },
  commanderNotes: { buendia: 'General en jefe · dirige la batalla con Suárez; no es una unidad del mapa' },
  commanderRoles: { caceres: 'Perú · Segunda División', bolognesi: 'Perú · Tercera División, en el pueblo' },
  tagNames: {
    ugarte: 'Alfonso Ugarte',
    iquique: 'Infante del Iquique',
    santa_cruz: 'Columna Santa Cruz',
    krupp: 'Cañón de Santa Cruz',
    tomados: 'Cañón tomado',
    ramirez: '2.º de Línea',
    estandarte: 'Abanderado del 2.º de Línea',
    arteaga: 'Columna Arteaga',
    granaderos: 'Granadero a caballo',
    sedientos: 'Soldado chileno junto al agua',
    borde: 'Infante chileno',
    piezas: 'Cañón chileno',
    davila: 'Infante de la Vanguardia',
    herrera: 'Infante de la Primera División',
    entregados: 'Prisionero chileno',
    mula: 'Mula sin carga',
    mula_agua: 'Mula con agua',
    mula_heridos: 'Mula con un herido',
    mula_cartuchos: 'Mula con cartuchos',
    ...Object.fromEntries(TURNS.map((n) => [`graves_${n}`, 'Herido que no puede andar'])),
    ...Object.fromEntries([1, 2, 3, 4].map((n) => [`rendidos_${n}`, 'Soldado rendido'])),
    ...Object.fromEntries(WOUNDED.map((w) => [w.tag, 'Herido que puede andar'])),
  },
  // Cáceres and Bolognesi have more war ahead; Ugarte is hit in the head and lives.
  fates: { caceres: 'wounded', bolognesi: 'wounded', ugarte: 'wounded' },
  // The guns are things to be taken: the script fires them (`shell`), and nobody can blow them up.
  bystanders: [
    { tag: 'krupp' },
    { tag: 'piezas' },
    { tag: 'tomados' },
    { tag: 'entregados' },
    ...WOUNDED.map((w) => ({ tag: w.tag, until: w.id })),
    ...TURNS.map((n) => ({ tag: `graves_${n}` })),
    ...TURNS.map((n) => ({ tag: `rendidos_${n}`, until: `a5_rendidos_${n}` })),
    { tag: 'rendidos_4' },
  ],
  ammunition: {
    resource: 'silver',
    kinds: [REPUBLICA_DEFENSOR, RIFLEMAN],
    perShot: 5,
    pouches: {
      rounds: 25,
      from: 'a2_pampa',
      until: 'a3_salir',
      goal: 'a3_cananas',
      laid: [
        at(PAMPA, -12, 4),
        at(PAMPA, -4, 12),
        at(PAMPA, 6, 6),
        at(PAMPA, 14, 16),
        at(PAMPA, 10, -10),
        at(PAMPA, -8, -9),
        at(PAMPA, 20, 2),
        at(PAMPA, 2, 22),
      ],
    },
  },
  // Among the adobe houses of the village.
  shelters: [{ x0: 156, x1: 200, z0: 110, z1: 144, share: 0.6 }],
  lookouts: [
    { pos: at(BY_THE_WATER), radius: 26, from: 74, opens: 'a3_salir', closes: 'a4_fondo' },
    { pos: at(AT_SAN_LORENZO), radius: 26, from: 74, opens: 'a3_salir', closes: 'a4_fondo' },
  ],
  markers: [
    { kind: 'brook', path: TARAPACA_STREAM, width: 2.4, look: 'quebrada' },
    { kind: 'sown', plots: TARAPACA_PLOTS, crops: ['maize', 'alfalfa'] },
    { kind: 'flag', nation: 'peru', at: { x: V.x - 9, z: V.z + 2 } },
    { kind: 'flag', nation: 'chile', at: PAMPA, tag: 'estandarte', from: 'a1_alturas', until: 'a2_estandarte' },
    { kind: 'flag', nation: 'peru', at: { x: GUN_PARK.x + 5, z: GUN_PARK.z }, from: 'a1_alturas' },
    {
      kind: 'crates',
      at: [
        { x: 244, z: 36 },
        { x: 247, z: 33 },
      ],
      from: 'a3_salir',
    },
    {
      kind: 'kegs',
      at: [
        { x: 197, z: 121 },
        { x: 198.4, z: 121.4 },
        { x: 197.2, z: 122.4 },
      ],
      from: 'a4_fondo',
      until: 'a5_medianoche',
    },
    {
      kind: 'crates',
      at: [
        { x: 183.5, z: 102 },
        { x: 188.5, z: 102 },
      ],
      from: 'a4_fondo',
      until: 'a5_medianoche',
    },
  ],
  aftermath: {
    behind: [1, 2, 3, 4].map((n) => `rendidos_${n}`),
    also: [...TURNS.map((n) => ({ goal: loaded('heridos', n), men: 2 })), { goal: dropped('heridos'), men: -2 }],
    lines: [
      { text: 'Contigo salieron de la cuesta {men} hombres.' },
      { text: 'Otros {behind} se quedaron en ella, rendidos.', left: true },
      { text: 'No se quedó nadie rendido por el camino.', left: false },
      ...stillCounts('heridos', 1).map((when) => ({
        text: 'Heridos que no podían andar siguieron la marcha con el ejército.',
        ...when,
      })),
      { text: 'Los heridos de la pareja de mulas que cayó volvieron a Pachica.', requiresAll: [dropped('heridos')] },
      {
        text: 'Los heridos graves se quedaron en Tarapacá con los cirujanos, como en 1879.',
        unlessAny: [loaded('heridos', 1)],
      },
      ...stillCounts('cartuchos', 1).map((when) => ({
        text: 'Cuando el 8 de diciembre asoman jinetes chilenos cerca de Moquella, la columna da la vuelta sin combatir; todavía le quedan cartuchos.',
        ...when,
      })),
      ...[
        { requiresAll: [dropped('cartuchos')], unlessAny: [loaded('cartuchos', 2)] },
        { unlessAny: [loaded('cartuchos', 1)] },
      ].map((when) => ({
        text: 'Cuando el 8 de diciembre asoman jinetes chilenos cerca de Moquella, la columna da la vuelta sin combatir: apenas queda con qué disparar.',
        ...when,
      })),
    ],
  },
  objectives: [
    // --- Act I: they are above us ---
    {
      id: 'a1_frente',
      kind: 'signal',
      group: 'subida',
      title: 'Acto I · Sube por la cuesta de la Visagra: directo y bajo el fuego',
      call: {
        label: 'Por la Visagra',
        hint: 'El camino más corto. Santa Cruz aún espera a sus rezagados, pero sus cañones miran hacia la cuesta.',
      },
    },
    {
      id: 'a1_rodeo',
      kind: 'signal',
      group: 'subida',
      title: 'Acto I · Rodea por Quillahuasa: más largo, y por la espalda',
      call: {
        label: 'Por el norte',
        hint: 'Los sorprenderéis sentados. A cambio, sus rezagados tendrán tiempo de llegar.',
      },
    },
    // Only one of the two ways is walked: the group asks for no more (the same with the afternoon's choice).
    {
      ...stand('a1_norte', at(P.norte), 12, 8, 1, 'Acto I · Lleva 8 hombres a la subida del norte'),
      group: 'subida',
    },
    {
      id: 'a1_alturas',
      kind: 'reach',
      pos: at(PAMPA),
      radius: 20,
      clearEnemies: true,
      clearRadius: 28,
      hidden: true,
      title: 'Acto I · Bate a Santa Cruz en la pampa y toma sus cañones',
    },
    // --- Act II: two fronts ---
    stand('a2_pueblo', at(V, 4, 4), 26, 6, 75, 'Acto II · Defiende el pueblo con Bolognesi: sube el 2.º de Línea'),
    stand('a2_pampa', at(PAMPA), 26, 8, 75, 'Acto II · Aguanta arriba con Cáceres: llega Arteaga'),
    {
      id: 'a2_estandarte',
      kind: 'destroy',
      entityTag: 'estandarte',
      optional: true,
      hidden: true,
      title: 'Acto II · Toma el estandarte del 2.º de Línea',
      reward: 'Sin su bandera, el 2.º de Línea volverá con menos gente',
    },
    // --- Act III: the horse ---
    stand('a3_carga', at(PAMPA), 30, 6, 40, 'Acto III · Resiste la carga de los Granaderos'),
    {
      id: 'a3_cananas',
      kind: 'deliver',
      resource: 'silver',
      count: 200,
      optional: true,
      hidden: true,
      title: 'Acto III · Recoge las cananas de los caídos: pasa junto a ellas',
      reward: 'Cada una da 25 cartuchos',
    },
    {
      id: 'a3_ugarte',
      kind: 'reach',
      entityTag: 'ugarte',
      pos: at(P.pachica),
      radius: 18,
      hidden: true,
      title: 'Acto III · Saca a Alfonso Ugarte, herido, hacia Pachica',
    },
    stand('a3_salir', at(P.pachica), 18, 10, 3, 'Acto III · Retira a 10 hombres hacia Pachica: allí está la reserva'),
    // --- Act IV: while they drink ---
    {
      id: 'a4_visagra',
      kind: 'signal',
      group: 'tarde',
      hidden: true,
      title: 'Acto IV · Cierra primero la cuesta de la Visagra',
      call: {
        label: 'Cerrar la Visagra',
        hint: 'Ramírez quedará encerrado abajo. Los cañones del borde tendrán tiempo de disparar.',
      },
    },
    {
      id: 'a4_pampa',
      kind: 'signal',
      group: 'tarde',
      hidden: true,
      title: 'Acto IV · Ve por la pampa a por los cañones',
      call: {
        label: 'A los cañones',
        hint: 'Caeréis sobre ellos antes de que formen. Ramírez encontrará la cuesta libre y subirá.',
      },
    },
    {
      ...stand('a4_tapon', at(P.visagra), 16, 10, 35, 'Acto IV · Cierra la Visagra desde arriba: Ramírez quiere salir'),
      group: 'tarde',
    },
    {
      id: 'a4_piezas',
      kind: 'reach',
      pos: at(P.borde),
      radius: 12,
      clearEnemies: true,
      clearRadius: 20,
      hidden: true,
      title: 'Acto IV · Toma los cañones del borde, sobre San Lorenzo',
    },
    {
      id: 'a4_fondo',
      kind: 'reach',
      pos: at(AT_SAN_LORENZO),
      radius: 16,
      clearEnemies: true,
      clearRadius: 24,
      hidden: true,
      title: 'Acto IV · Despeja el arroyo: baja a la quebrada, junto a San Lorenzo',
    },
    // --- Act V: twenty days to Arica ---
    {
      id: 'a5_medianoche',
      kind: 'wait',
      group: 'marcha',
      time: 150,
      countdown: 'always',
      hidden: true,
      title: 'Acto V · A medianoche se marcha: recoge antes a los que puedas',
    },
    ...WOUNDED.map((w): ObjectiveDef => ({
      id: w.id,
      kind: 'reach',
      pos: at(w.place),
      radius: 8,
      optional: true,
      hidden: true,
      title: `Acto V · Recoge a los heridos ${w.where}`,
      reward: `${w.count} hombres que pueden andar`,
    })),
    {
      id: 'a5_agua',
      kind: 'reach',
      pos: at(THIRSTY),
      radius: 8,
      optional: true,
      hidden: true,
      title: 'Acto V · Lleva agua a los que se entregan: chilenos junto al arroyo',
      reward: 'Marcharán como prisioneros en vez de morir de sed',
    },
    {
      id: 'a5_canones',
      kind: 'hold',
      pos: at(GUN_PARK),
      radius: 11,
      unitKind: WORKER,
      minUnits: 3,
      time: 18,
      keepsTime: true,
      optional: true,
      hidden: true,
      title: 'Acto V · Esconde los cañones tomados: manda a los arrieros',
      reward: 'Seis mulas no bastan para llevarlos; así no los encontrarán mañana',
    },
    ...MULE_LOADS.flatMap((l) =>
      TURNS.map((turn): ObjectiveDef => ({
        id: loaded(l.id, turn),
        kind: 'hold',
        pos: at(l.place),
        radius: 6,
        crewTag: 'mula',
        minUnits: 2,
        time: 5,
        keepsTime: true,
        optional: true,
        unlisted: true,
        tracked: turn === 1,
        hidden: true,
        title: `Acto V · Lleva ${turn === 1 ? 'dos mulas' : 'otras dos'} a cargar ${l.title}`,
        reward: l.reward,
      })),
    ),
    {
      id: 'a5_partir',
      kind: 'signal',
      group: 'marcha',
      hidden: true,
      title: 'Acto V · Da ya la orden de marcha',
      call: {
        label: 'Marchar ya',
        hint: 'Los heridos que no hayas recogido se quedarán en la quebrada, y las mulas saldrán como estén.',
      },
    },
    {
      id: 'a5_caceres',
      kind: 'reach',
      entityTag: 'caceres',
      pos: at(P.pachica),
      radius: 18,
      hidden: true,
      title: 'Acto V · Lleva a Cáceres al camino de Pachica',
    },
    stand('a5_salir', at(P.pachica), 20, 14, 5, 'Acto V · Saca al menos a 14 hombres hacia Pachica'),
    // The cuesta of Pachica, the next night.
    stand('a5_media', at(HALFWAY), 10, 3, 1, 'Acto V · Sube con la columna a media cuesta'),
    ...MULE_LOADS.flatMap((l): ObjectiveDef[] => [
      {
        id: dropped(l.id),
        kind: 'signal',
        optional: true,
        unlisted: true,
        tracked: true,
        hidden: true,
        title: 'Acto V · Dos mulas han caído: deja su carga',
        reward: 'Nadie más se agota',
        call: {
          label: 'Dejar la carga',
          hint: {
            agua: 'Un grupo de rendidos se quedará sin agua.',
            heridos: 'Los bajan a Pachica: no llegarán a Arica con vosotros.',
            cartuchos: 'La retaguardia no podrá esperar a tantos.',
          }[l.id],
        },
      },
      {
        id: shouldered(l.id),
        kind: 'signal',
        optional: true,
        unlisted: true,
        tracked: true,
        hidden: true,
        title: 'Acto V · Dos mulas han caído: sube su carga a hombros',
        reward: 'Se conserva lo que llevaban',
        call: { label: 'Subirla a hombros', hint: 'No se pierde nada, pero dos hombres más no podrán seguir.' },
      },
    ]),
    ...TURNS.map((n): ObjectiveDef => ({
      id: `a5_rendidos_${n}`,
      kind: 'hold',
      pos: at(EXHAUSTED[n - 1]!),
      radius: 7,
      crewTag: 'mula_agua',
      time: 4,
      keepsTime: true,
      optional: true,
      unlisted: true,
      tracked: true,
      hidden: true,
      title: 'Acto V · Acerca una mula con agua a los rendidos',
      reward: 'Tres hombres vuelven a andar',
    })),
    {
      ...stand(
        'a5_retaguardia',
        at(LAST_BEND),
        9,
        6,
        12,
        'Acto V · Deja a 6 hombres en la última vuelta: que lleguen los rezagados',
      ),
      optional: true,
      unlisted: true,
      tracked: true,
      reward: 'Tres hombres por cada pareja de mulas con cartuchos',
    },
    {
      id: 'a5_cumbre',
      kind: 'reach',
      entityTag: 'caceres',
      pos: at(TOP),
      radius: 11,
      hidden: true,
      title: 'Acto V · Lleva a Cáceres a lo alto de la cuesta',
    },
    {
      ...stand('a5_arriba', at(TOP), 14, 3, 4, 'Acto V · Reúne arriba a la columna'),
      crewShare: 0.6,
    },
    {
      ...stand('bonus_muchos', at(TOP), 14, 36, 1, 'Acto V · Corona la cuesta con 36 hombres'),
      optional: true,
      reward: 'Más gente para defender Tacna y Arica',
    },
  ],
  triggers: [
    // --- Act I ---
    {
      id: 't_niebla',
      condition: { type: 'time', seconds: 0.3 },
      effects: [
        { type: 'environment', event: 'camanchaca' },
        post(at(PAMPA, 2, -4), [{ kind: CHILE_INFANTE, count: 7, tag: 'santa_cruz' }], 5),
        post(at(PAMPA, 0, 8), [{ kind: CHILE_INFANTE, count: 7, tag: 'santa_cruz' }], 5),
        ...TARAPACA_GUNS.slice(0, 2).map((g) => post(at(g), [{ kind: ARTILLERY, count: 1, tag: 'krupp' }], 1)),
        // Five days camped here: the army knows the ground, not who stands on it.
        ...KNOWN_GROUND.map(([x, z, radius]): TriggerEffect => ({ type: 'explore', pos: { dx: x, dz: z }, radius })),
      ],
    },
    {
      id: 't_alarma',
      condition: { type: 'time', seconds: 4 },
      effects: [
        say(SUAREZ, '—¡Arriba todos! ¡Los chilenos están en la pampa, encima del pueblo!', 6),
        say(CACERES, '—¡Segunda División, conmigo! Aquí abajo nos cazan. O la Visagra, o la vuelta por el norte.', 7),
        say(BOLOGNESI, '—Subid tranquilos. Con fiebre o sin ella, el pueblo lo tengo yo.', 6),
      ],
    },
    {
      id: 't_frente',
      condition: done('a1_frente'),
      unlessAny: ['a1_rodeo'],
      effects: [
        close('a1_rodeo', 'fail'),
        say(CACERES, '—¡Por la cuesta! ¡Abiertos, y nadie se para a mitad!', 5),
        open('a1_alturas'),
      ],
    },
    {
      id: 't_canones_cuesta',
      condition: done('a1_frente'),
      repeat: true,
      cooldown: 7,
      maxFires: 14,
      unlessAny: ['a1_alturas'],
      effects: [shell(P.visagra, 14, 7, 9), shell(P.visagra, -2, 2, 9)],
    },
    {
      id: 't_rodeo',
      condition: done('a1_rodeo'),
      unlessAny: ['a1_frente'],
      effects: [
        close('a1_frente', 'fail'),
        say(CACERES, '—Por Quillahuasa, sin ruido. Que la niebla nos sirva a nosotros.', 5),
        open('a1_norte'),
      ],
    },
    {
      id: 't_espalda',
      condition: done('a1_norte'),
      effects: [
        column(at(P.arteaga), at(PAMPA, -6, 6), [{ kind: CHILE_INFANTE, count: 8, tag: 'santa_cruz' }]),
        { type: 'strike', pos: at(PAMPA), radius: 30, damage: 40, quiet: true },
        say(CACERES, '—Están sentados. No nos han visto. ¡Ahora!', 5),
        open('a1_alturas'),
      ],
    },
    {
      id: 't_deshechos',
      condition: { type: 'army_below', count: 9 },
      unlessAny: ['a5_salir'],
      effects: [{ type: 'defeat', text: 'La división ya no existe: no queda quien pueda tener la quebrada.' }],
    },
    // --- Act II ---
    {
      id: 't_acto2',
      condition: done('a1_alturas'),
      effects: [
        { type: 'environment', event: 'camanchaca_lifts' },
        walk(1, 'santa_cruz', at(P.arteaga), true),
        gone(1, 'krupp'),
        {
          type: 'act',
          kicker: 'Acto II · Media mañana',
          title: 'Dos frentes',
          image: 'media/tarapaca/intro-pueblo.webp',
          text: 'La niebla se abre. Por el fondo de la quebrada sube Ramírez con el 2.º de Línea, y por la pampa llega Arteaga. Hay que pelear abajo y arriba a la vez.',
        },
        ...TARAPACA_GUNS.slice(0, 2).map((g) => join(at(g), [{ kind: ARTILLERY, count: 1, tag: 'tomados' }], 1)),
        say(CACERES, '—Los cañones son nuestros. Zubiaga ha muerto. Mi hermano también.', 7),
        join(at(P.visagraPie), [{ kind: RIFLEMAN, count: 1, tag: 'ugarte' }], 1),
        join(at(P.visagraPie, 5, -5), [{ kind: RIFLEMAN, count: 10, tag: 'iquique' }], 5),
        say('Alfonso Ugarte', '—El Iquique, a vuestras órdenes. Mandadnos donde haga falta.', 5),
        column(at(P.huarasina, 12, -14), at(V, 6, 12), [
          { kind: CHILE_INFANTE, count: 12, tag: 'ramirez' },
          { kind: CHILE_INFANTE, count: 1, tag: 'estandarte' },
        ]),
        column(at(P.arteaga), at(PAMPA, -4, 6), [{ kind: CHILE_INFANTE, count: 9, tag: 'arteaga' }]),
        open('a2_pueblo'),
        open('a2_pampa'),
        open('a2_estandarte'),
      ],
    },
    {
      id: 't_ramirez_sigue',
      condition: opened('a2_pueblo'),
      repeat: true,
      cooldown: 24,
      maxFires: 3,
      unlessAny: ['a2_pueblo'],
      effects: [column(at(P.huarasina, 12, -14), at(V, 6, 12), [{ kind: CHILE_INFANTE, count: 5, tag: 'ramirez' }])],
    },
    {
      id: 't_arteaga_sigue',
      condition: opened('a2_pampa'),
      repeat: true,
      cooldown: 24,
      maxFires: 3,
      unlessAny: ['a2_pampa'],
      effects: [column(at(P.arteaga), at(PAMPA, -4, 6), [{ kind: CHILE_INFANTE, count: 5, tag: 'arteaga' }])],
    },
    {
      id: 't_estandarte',
      condition: done('a2_estandarte'),
      effects: [say('Mariano Santos', '—¡El estandarte, mi coronel! ¡El estandarte del 2.º de Línea!', 6)],
    },
    {
      id: 't_pueblo_aguanta',
      condition: done('a2_pueblo'),
      effects: [
        walk(1, 'ramirez', at(P.huarasina, 0, 6), true),
        walk(1, 'estandarte', at(P.huarasina, 0, 6), true),
        say(BOLOGNESI, '—Se van hacia San Lorenzo. Han dejado la calle llena. Nosotros también.', 6),
      ],
    },
    {
      id: 't_pampa_aguanta',
      condition: done('a2_pampa'),
      effects: [
        walk(1, 'arteaga', at(P.arteaga), true),
        say(CACERES, '—¿Cuántos cartuchos os quedan? Pues buscad en las cananas de los muertos.', 6),
        open('a3_cananas'),
      ],
    },
    // --- Act III ---
    {
      id: 't_acto3',
      condition: done('a2_pampa'),
      requiresAll: ['a2_pueblo'],
      effects: [
        close('a2_estandarte', 'fail'),
        {
          type: 'act',
          kicker: 'Acto III · Cerca del mediodía',
          title: 'Los Granaderos',
          image: 'media/tarapaca/intro-granaderos.webp',
          text: 'Los Granaderos vuelven de abrevar en Quillahuasa. En la pampa llana no hay dónde cubrirse, y a la línea peruana se le acaban los cartuchos.',
        },
        { type: 'resources', amount: { silver: -250 } },
        column(at(P.norte, -24, -26), at(PAMPA, 4, 0), [{ kind: CAVALRY, count: 9, tag: 'granaderos' }]),
        column(at(P.arteaga), at(PAMPA, -4, 6), [{ kind: CHILE_INFANTE, count: 8, tag: 'arteaga' }]),
        say(SUAREZ, '—¡Caballería por el norte! ¡Juntaos! ¡Juntaos!', 4),
        open('a3_carga'),
      ],
    },
    {
      id: 't_ugarte',
      condition: done('a3_carga'),
      effects: [
        { type: 'strike', pos: at(PAMPA), radius: 1, damage: 9999, owner: 0, entityTag: 'ugarte', quiet: true },
        walk(1, 'granaderos', at(P.arteaga, 10, -20)),
        say(
          CACERES,
          '—Han herido a Ugarte en la cabeza. Sin cartuchos no hay línea que valga. ¡A Pachica, y en orden!',
          7,
        ),
        say(SUAREZ, '—Ya salió Coronado a buscar a Dávila y a Herrera. Los encontraremos por el camino.', 6),
        open('a3_ugarte'),
        open('a3_salir'),
        column(at(P.arteaga), at(PAMPA), [{ kind: CHILE_INFANTE, count: 7, tag: 'arteaga' }]),
      ],
    },
    // --- Act IV ---
    {
      id: 't_acto4',
      condition: done('a3_salir'),
      requiresAll: ['a3_ugarte'],
      effects: [
        close('a3_cananas', 'fail'),
        { type: 'withdraw', owner: 1, pos: at(P.dibujo), disband: true },
        { type: 'rest', owner: 0 },
        {
          type: 'act',
          kicker: 'Acto IV · Casi las cuatro de la tarde',
          title: 'Mientras beben',
          image: 'media/tarapaca/intro-reserva.webp',
          text: 'Los chilenos se creen vencedores. Han bajado a beber, encienden fuegos y duermen entre los maizales, sin centinelas. Dávila y Herrera acaban de llegar de Pachica con casi mil quinientos hombres frescos.',
        },
        { type: 'resources', amount: { silver: 1100 } },
        join(at(P.pachica, -8, 22), [{ kind: RIFLEMAN, count: 14, tag: 'davila' }], 6),
        join(at(P.pachica, -14, 34), [{ kind: RIFLEMAN, count: 12, tag: 'herrera' }], 6),
        post(at(BY_THE_WATER), [{ kind: CHILE_INFANTE, count: 8, tag: 'sedientos' }], 9),
        post(at(AT_SAN_LORENZO), [{ kind: CHILE_INFANTE, count: 8, tag: 'sedientos' }], 9),
        post(at(P.huarasina, 4, -6), [{ kind: CHILE_INFANTE, count: 6, tag: 'sedientos' }], 7),
        ...BROW_GUNS.map((g) => post(at(g), [{ kind: ARTILLERY, count: 1, tag: 'piezas' }], 1)),
        post(at(P.borde, -4, 6), [{ kind: CHILE_INFANTE, count: 7, tag: 'borde' }], 6),
        { type: 'camera', pos: at(BY_THE_WATER, -8, 14), reveal: 30, zoom: 50, seconds: 3 },
        say(SUAREZ, '—Ni un centinela. ¿Les cerramos la Visagra o vamos por los cañones?', 7),
        open('a4_visagra'),
        open('a4_pampa'),
      ],
    },
    {
      id: 't_visagra',
      condition: done('a4_visagra'),
      unlessAny: ['a4_pampa'],
      effects: [
        close('a4_pampa', 'fail'),
        say('Alejandro Herrera', '—La Primera División a la cuesta. Que no suba nadie.', 5),
        open('a4_tapon'),
        post(at(P.borde, 6, 10), [{ kind: CHILE_INFANTE, count: 5, tag: 'borde' }], 4),
      ],
    },
    // Shut in, Ramírez goes for the only way out; left alone, he comes up it behind those who take the guns.
    {
      id: 't_ramirez_sube',
      condition: { type: 'enemy_in_area', owner: 0, pos: at(P.visagra), radius: 18 },
      requiresAll: ['a4_visagra'],
      effects: [
        say(SUAREZ, '—¡Ahí suben! ¡Es Ramírez, con lo que le queda!', 5),
        column(at(BY_THE_WATER, -6, 14), at(P.visagra, 2, 1), [{ kind: CHILE_INFANTE, count: 9, tag: 'ramirez' }]),
      ],
    },
    {
      id: 't_ramirez_llega',
      condition: { type: 'enemy_in_area', owner: 0, pos: at(P.borde), radius: 36 },
      requiresAll: ['a4_pampa'],
      effects: [
        say(SUAREZ, '—¡Ramírez sube por la Visagra, a nuestra espalda!', 5),
        column(at(BY_THE_WATER, -6, 14), at(P.borde, 4, -6), [{ kind: CHILE_INFANTE, count: 9, tag: 'ramirez' }]),
      ],
    },
    // The regiment that kept its colours comes with more men.
    ...(['a4_visagra', 'a4_pampa'] as const).map((way): TriggerDef => ({
      id: `t_bandera_${way}`,
      condition: done(way),
      unlessAny: ['a2_estandarte'],
      effects: [post(at(BY_THE_WATER, -4, 10), [{ kind: CHILE_INFANTE, count: 4, tag: 'ramirez' }], 4)],
    })),
    {
      id: 't_granadas_visagra',
      condition: opened('a4_tapon'),
      repeat: true,
      cooldown: 9,
      maxFires: 14,
      unlessAny: ['a4_piezas'],
      effects: [shell(P.visagra, -4, 3, 9), shell(P.visagra, 5, -4, 9)],
    },
    {
      id: 't_tapon',
      condition: done('a4_tapon'),
      effects: [
        walk(1, 'ramirez', at(AT_SAN_LORENZO, -4, 4), true),
        say(CACERES, '—De ahí no salen. ¡Ahora los cañones del borde!', 5),
        open('a4_piezas'),
      ],
    },
    {
      id: 't_pampa',
      condition: done('a4_pampa'),
      unlessAny: ['a4_visagra'],
      effects: [
        close('a4_visagra', 'fail'),
        say('Justo Pastor Dávila', '—La Vanguardia, por la pampa y en guerrilla. Hasta que nos vean, ni un tiro.', 6),
        open('a4_piezas'),
      ],
    },
    {
      id: 't_piezas',
      condition: done('a4_piezas'),
      effects: [
        walk(1, 'borde', at(P.dibujo), true),
        gone(1, 'piezas'),
        ...BROW_GUNS.map((g) => join(at(g), [{ kind: ARTILLERY, count: 1, tag: 'tomados' }], 1)),
        say(SUAREZ, '—El borde es nuestro. Quedan los de abajo.', 5),
        open('a4_fondo'),
      ],
    },
    // --- Act V ---
    {
      id: 't_acto5',
      condition: done('a4_fondo'),
      effects: [
        ...['sedientos', 'ramirez', 'borde'].map((tag) => gone(1, tag)),
        { type: 'rest', owner: 0 },
        { type: 'environment', event: 'nightfall' },
        {
          type: 'act',
          kicker: 'Acto V · La noche del 27',
          title: 'Veinte días a Arica',
          image: 'media/tarapaca/intro-noche.webp',
          text: 'La batalla está ganada, pero no quedan cartuchos ni caballos para perseguir a nadie. Las casas de San Lorenzo han ardido con heridos chilenos dentro; allí ha muerto el comandante Ramírez. Los chilenos acusarán a soldados peruanos de haberlos matado. Hay que salir de la quebrada antes de que vuelvan.',
        },
        ...WOUNDED.map((w) => join(at(w.place), [{ kind: RIFLEMAN, count: w.count, tag: w.tag }], 4)),
        join(at(THIRSTY), [{ kind: CHILE_INFANTE, count: 6, tag: 'entregados' }], 4),
        ...WOUNDED.map((w): TriggerEffect => ({ type: 'explore', pos: at(w.place), radius: 12 })),
        ...TURNS.map((n) =>
          join(at(HOSPITAL, (n - 2) * 3, 4), [{ kind: RIFLEMAN, count: 2, tag: `graves_${n}` }], 1.5),
        ),
        join(at(MULE_YARD), [{ kind: CARAVAN, count: 6, tag: 'mula' }], 4),
        { type: 'environment', event: 'assembly_sits', instant: true },
        say(
          SUAREZ,
          '—Junta de guerra, y corta: a Arica, por la sierra, donde no nos busquen. Los graves, con los cirujanos.',
          7,
        ),
        say(SUAREZ, '—Quedan seis mulas. Agua, heridos o cartuchos: para todo no hay.', 6),
        open('a5_medianoche'),
        ...WOUNDED.map((w) => open(w.id)),
        open('a5_agua'),
        open('a5_canones'),
        ...MULE_LOADS.map((l) => open(loaded(l.id, 1))),
        open('a5_partir'),
      ],
    },
    ...MULE_LOADS.flatMap((l) =>
      TURNS.map((turn): TriggerDef => ({
        id: `t_${loaded(l.id, turn)}`,
        condition: done(loaded(l.id, turn)),
        effects: [
          {
            type: 'load',
            pos: at(l.place),
            count: 2,
            from: 'mula',
            as: l.tag,
            next: turn < 3 ? loaded(l.id, turn + 1) : undefined,
            spent: LOAD_GOALS,
          },
          ...(l.id === 'heridos' ? [gone(0, `graves_${turn}`)] : []),
          ...(turn === 1 ? [say('Arrieros', l.said, 5)] : []),
        ],
      })),
    ),
    ...WOUNDED.map((w, i): TriggerDef => ({
      id: `t_${w.tag}`,
      condition: done(w.id),
      effects: [
        say(
          'Heridos',
          [
            '—Creíamos que os habíais ido. Dadnos el brazo y andamos.',
            '—Dos no han llegado a la noche. Los demás, sí.',
            '—¿Hemos ganado? Eso dicen. Pues vámonos.',
          ][i]!,
          5,
        ),
      ],
    })),
    {
      id: 't_agua',
      condition: done('a5_agua'),
      effects: [
        walk(0, 'entregados', at(P.pachica)),
        say('Prisioneros', '—Agua. Por Dios, agua. No llevamos ni un cartucho.', 5),
      ],
    },
    {
      id: 't_canones',
      condition: done('a5_canones'),
      effects: [gone(0, 'tomados'), say('Arrieros', '—Ahí no los ven. Y si los ven, que caven.', 5)],
    },
    {
      id: 't_partir',
      condition: done('a5_partir'),
      unlessAny: ['a5_medianoche'],
      effects: [close('a5_medianoche')],
    },
    {
      id: 't_marcha',
      condition: done('a5_medianoche'),
      effects: [
        ...WOUNDED.map((w) => close(w.id, 'fail')),
        close('a5_agua', 'fail'),
        close('a5_canones', 'fail'),
        close('a5_partir', 'fail'),
        ...LOAD_GOALS.map((id) => close(id, 'fail')),
        ...MULES.map((tag) => walk(0, tag, at(P.pachica, 2, 8))),
        say(CACERES, '—Es la hora. A Pachica, y de ahí a la sierra. Llenad todo lo que guarde agua.', 6),
        open('a5_caceres'),
        open('a5_salir'),
      ],
    },
    {
      id: 't_cuesta',
      condition: done('a5_salir'),
      requiresAll: ['a5_caceres'],
      effects: [
        {
          type: 'act',
          kicker: 'Acto V · La noche del 28',
          title: 'La cuesta de Pachica',
          image: 'media/tarapaca/intro-cuesta.webp',
          text: 'El ejército ha descansado un día en Pachica, casi sin comer. Al anochecer del 28 empieza la subida a la sierra. Hasta Mocha hay ocho leguas, y ni un arroyo en el camino.',
        },
        { type: 'rest', owner: 0 },
        ...TARAPACA_CUESTA.map((bend): TriggerEffect => ({ type: 'explore', pos: at(bend), radius: 26 })),
        ...MULES.map((tag) => walk(0, tag, at(HALFWAY, 1, 2))),
        { type: 'camera', pos: at(TARAPACA_CUESTA[0]), zoom: 46, seconds: 2.5 },
        say(CACERES, '—Despacio y juntos. El que se siente, que lo diga antes de sentarse.', 5),
        open('a5_media'),
      ],
    },
    // Men sit down as the column goes by, wherever it has water or not.
    ...TURNS.flatMap((n): TriggerDef[] => {
      const spot = at(EXHAUSTED[n - 1]!);
      const passing: TriggerDef['condition'] = {
        type: 'enemy_in_area',
        owner: 0,
        pos: spot,
        radius: 8,
        unitKinds: [RIFLEMAN, REPUBLICA_DEFENSOR],
      };
      return [
        {
          id: `t_rendidos_${n}`,
          condition: passing,
          requiresAll: ['a5_salir', 'a5_caceres'],
          effects: [
            { type: 'desert', count: 3, pos: spot, as: `rendidos_${n}`, tags: RANKS },
            say(
              'Soldados',
              [
                '—Yo hasta aquí. Seguid vosotros.',
                '—Me he metido una piedra en la boca, a ver si engaño a la sed.',
                '—¿Falta mucho? No me lo digáis.',
              ][n - 1]!,
              4,
            ),
          ],
        },
        ...stillCounts('agua', n).map((when, i): TriggerDef => ({
          id: `t_agua_${n}_${i}`,
          condition: passing,
          ...when,
          requiresAll: ['a5_salir', 'a5_caceres', ...(when.requiresAll ?? [])],
          effects: [open(`a5_rendidos_${n}`)],
        })),
        {
          id: `t_en_pie_${n}`,
          condition: done(`a5_rendidos_${n}`),
          effects: [
            say(
              'Soldados',
              ['—Ya puedo. Ya puedo.', '—Un trago más y os alcanzo.', '—Arriba. No me dejéis dormir.'][n - 1]!,
              4,
            ),
          ],
        },
      ];
    }),
    // Halfway up a pair of mules lies down for good: of the load that has most pairs, and the heaviest if all have one.
    ...FALLS.map(({ load, turn, unless }): TriggerDef => ({
      id: `t_caen_${load}_${turn}`,
      condition: done('a5_media'),
      requiresAll: [loaded(load, turn)],
      unlessAny: unless,
      effects: [
        {
          type: 'strike',
          pos: at(HALFWAY),
          radius: 1,
          damage: 9999,
          owner: 0,
          entityTag: MULE_LOADS.find((l) => l.id === load)!.tag,
          count: 2,
          quiet: true,
        },
        say(
          'Arrieros',
          {
            agua: '—Se han echado dos, y ya no se levantan. ¿Qué hacemos con el agua?',
            heridos: '—Se han echado dos, y ya no se levantan. ¿Qué hacemos con los heridos?',
            cartuchos: '—Se han echado dos, y ya no se levantan. ¿Qué hacemos con las cajas?',
          }[load],
          6,
        ),
        open(dropped(load)),
        open(shouldered(load)),
      ],
    })),
    {
      id: 't_media',
      condition: done('a5_media'),
      effects: [
        ...MULES.map((tag) => walk(0, tag, at(TOP, 2, 2))),
        open('a5_cumbre'),
        open('a5_arriba'),
        open('bonus_muchos'),
      ],
    },
    ...MULE_LOADS.flatMap((l): TriggerDef[] => [
      {
        id: `t_dejar_${l.id}`,
        condition: done(dropped(l.id)),
        unlessAny: [shouldered(l.id)],
        effects: [
          close(shouldered(l.id), 'fail'),
          say(
            'Arrieros',
            {
              agua: '—Beban los que puedan. Lo demás, a la tierra.',
              heridos: '—Los bajamos nosotros a Pachica. Allí hay techo.',
              cartuchos: '—Al barranco con ellas. Que no las aproveche nadie.',
            }[l.id],
            5,
          ),
        ],
      },
      {
        id: `t_subir_${l.id}`,
        condition: done(shouldered(l.id)),
        unlessAny: [dropped(l.id)],
        effects: [
          close(dropped(l.id), 'fail'),
          { type: 'desert', count: 2, pos: at(HALFWAY, -3, 4), as: 'rendidos_4', tags: RANKS },
          say(CACERES, '—Entre todos. Cada cien pasos, relevo.', 5),
        ],
      },
      // Nobody gives the order: the drovers do not wait on the slope all night.
      {
        id: `t_nadie_manda_${l.id}`,
        condition: { type: 'objective', objectiveId: dropped(l.id), state: 'activate', after: 40 },
        effects: [close(dropped(l.id))],
      },
    ]),
    // The rearguard can only wait with something to fire.
    ...stillCounts('cartuchos', 1).map((when, i): TriggerDef => ({
      id: `t_retaguardia_${i}`,
      condition: {
        type: 'enemy_in_area',
        owner: 0,
        pos: at(LAST_BEND),
        radius: 9,
        unitKinds: [RIFLEMAN, REPUBLICA_DEFENSOR],
      },
      ...when,
      requiresAll: ['a5_media', ...(when.requiresAll ?? [])],
      effects: [
        open('a5_retaguardia'),
        say(BOLOGNESI, '—Dadme seis con cartuchos y espero aquí a los que vienen detrás.', 6),
      ],
    })),
    // It brings in the groups the water did not reach: one for each pair that carries cartridges.
    ...[0, 1, 2].flatMap((water) =>
      TURNS.filter((pair) => water + pair <= 3).flatMap((pair) =>
        stillCounts('cartuchos', pair).map((when, i): TriggerDef => ({
          id: `t_rezagados_${water}_${pair}_${i}`,
          condition: done('a5_retaguardia'),
          requiresAll: [...(water ? [loaded('agua', water)] : []), ...(when.requiresAll ?? [])],
          unlessAny: [loaded('agua', water + 1), ...(when.unlessAny ?? [])],
          effects: [close(`a5_rendidos_${water + pair}`)],
        })),
      ),
    ),
  ],
};
