import { Era, CivId, HistoricalPeriod, UnitKind } from '../../../core/types';
import type { EnvironmentEventId } from '../../../core/environment';
import { LIMA1535_HEIGHTFIELD } from '../../../model/defs/lima1535Heightmap';
import {
  LIMA_1535_ACEQUIAS,
  LIMA_1535_LOT_ACEQUIAS,
  LIMA_1535_PLACES,
  LIMA_1535_PLAZA_ACEQUIA,
  LIMA_1535_PUDDLES,
  LIMA_1535_SAPLINGS,
  LIMA_1535_SIZE,
} from '../../../model/defs/lima1535Valley';
import { LIMA_1535_SCENERY, LIMA_1535_BUILDS } from '../../../model/defs/lima1535Works';
import type { MissionDef, MissionGrove, MissionPoint, ObjectiveDef, TriggerDef, TriggerEffect } from '../../types';

// La Ciudad de los Reyes in five acts, January 1535 to the siege of 1536. Documented: the founding on Taulichusco's land;
// the relief columns lost in the ravines of the sierra; Pedro de Lerma's ride by night with twenty horsemen, his broken
// teeth and his fighting retreat; the food and hands of the valley's people; the horses kept hidden; Quizu carried ahead of
// his host into the streets, and his death there; the help from Huaylas.
// The game's own: the lot raised first, how many ride to the ravine and whom they save, warning the city or holding the
// pass, the attack on the hill, the moment of the ambush, and every number of men (docs/historia/campanas/lima.md).
type Place = { readonly x: number; readonly z: number };
type Troops = { kind: UnitKind; count: number; tag?: string }[];
const P = LIMA_1535_PLACES;
const at = (p: Place, dx = 0, dz = 0): MissionPoint => ({ dx: p.x + dx, dz: p.z + dz });
const spot = (p: Place, dx = 0, dz = 0): Place => ({ x: p.x + dx, z: p.z + dz });
const norm = (p: Place) => ({ x: p.x / LIMA_1535_SIZE, z: p.z / LIMA_1535_SIZE });

const { CAVALRY, INCA_SLINGER, INCA_WARRIOR, MUSKETEER, SOLDIER, WORKER } = UnitKind;

const PIZARRO = 'Francisco Pizarro';
const TAULI = 'Taulichusco';
const LERMA = 'Pedro de Lerma';
const AGUERO = 'Diego de Agüero';
const QUIZU = 'Quizu Yupanqui';

const say = (speaker: string, text: string, duration = 7): TriggerEffect => ({
  type: 'dialogue',
  speaker,
  text,
  duration,
});
/** Said over whatever was being told: a word that would come too late. */
const shout = (speaker: string, text: string, duration = 5): TriggerEffect => ({
  type: 'dialogue',
  speaker,
  text,
  duration,
  urgent: true,
});
const tell = (text: string, duration = 7): TriggerEffect => ({ type: 'dialogue', text, duration });
const open = (objectiveId: string): TriggerEffect => ({
  type: 'objective',
  objectiveId,
  state: 'activate',
  announce: true,
});
/** A clock the player is not told about. */
const beat = (objectiveId: string): TriggerEffect => ({ type: 'objective', objectiveId, state: 'activate' });
const close = (objectiveId: string, state: 'complete' | 'fail' = 'complete'): TriggerEffect => ({
  type: 'objective',
  objectiveId,
  state,
});
const walk = (owner: 0 | 1, entityTag: string, pos: MissionPoint, pace?: number): TriggerEffect => ({
  type: 'withdraw',
  owner,
  entityTag,
  pos,
  ...(pace === undefined ? {} : { pace }),
});
const flee = (owner: 0 | 1, entityTag: string, pos: MissionPoint): TriggerEffect => ({
  type: 'withdraw',
  owner,
  entityTag,
  pos,
  rout: true,
});
const gone = (owner: 0 | 1, ...tags: string[]): TriggerEffect[] =>
  tags.map((entityTag) => ({ type: 'withdraw', owner, entityTag, pos: at(P.plaza), disband: true }));
/** A whole side leaves the board. */
const clear = (owner: 0 | 1): TriggerEffect => ({ type: 'withdraw', owner, pos: at(P.plaza), disband: true });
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
/** Enemies who stand at a place. */
const post = (place: MissionPoint, units: Troops, radius = 4): TriggerEffect => ({
  type: 'wave',
  owner: 1,
  units,
  pos: place,
  objective: 'position',
  radius,
  quiet: true,
});
/** Enemies who come and keep coming. */
const column = (spawn: MissionPoint, target: MissionPoint, units: Troops): TriggerEffect => ({
  type: 'wave',
  owner: 1,
  units,
  pos: target,
  spawn,
  target,
  formation: 'line',
  press: true,
  quiet: true,
});
const look = (p: Place, zoom = 56): TriggerEffect => ({
  type: 'camera',
  pos: at(p),
  reveal: 34,
  zoom,
  seconds: 2.5,
});
const environment = (event: EnvironmentEventId): TriggerEffect => ({ type: 'environment', event });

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
/** The people of the valley at work on something. */
const work = (id: string, pos: MissionPoint, radius: number, hands: number, time: number, title: string) =>
  ({
    id,
    kind: 'hold',
    pos,
    radius,
    time,
    minUnits: hands,
    unitKind: WORKER,
    keepsTime: true,
    hidden: true,
    title,
  }) satisfies ObjectiveDef;
const wait = (id: string, time: number, title: string): ObjectiveDef => ({
  id,
  kind: 'wait',
  time,
  hidden: true,
  optional: true,
  title,
});
/** Something that has happened, for what follows from it: completed by the script, never shown. */
const mark = (id: string): ObjectiveDef => wait(id, 0, 'La Ciudad de los Reyes');

/** The three lots the player can strengthen first; the others go up later, and give nothing. */
const LOTS = [
  {
    id: 'a1_casas',
    work: 'a1_obra_casas',
    build: LIMA_1535_BUILDS.casas,
    place: spot(P.casasSur, 0, -15),
    name: 'las casas',
    call: { label: 'Más casas', hint: 'Cabrá más gente: seis aliados andinos defenderán la ciudad durante el cerco.' },
    reward: 'Seis aliados más en el cerco',
    gain: [{ kind: INCA_WARRIOR, count: 6 }],
  },
  {
    id: 'a1_almacen',
    work: 'a1_obra_almacen',
    build: LIMA_1535_BUILDS.almacen,
    place: spot(P.almacen, 0, 15),
    name: 'el almacén',
    call: { label: 'El almacén', hint: 'Pólvora y mecha a cubierto: cuatro arcabuceros más durante el cerco.' },
    reward: 'Cuatro arcabuceros más en el cerco',
    gain: [{ kind: MUSKETEER, count: 4 }],
  },
  {
    id: 'a1_caballeriza',
    work: 'a1_obra_caballeriza',
    build: LIMA_1535_BUILDS.caballeriza,
    place: spot(P.caballeriza, 0, -15),
    name: 'la caballeriza',
    call: { label: 'La caballeriza', hint: 'Caballos mejor cuidados: cuatro jinetes más en la batalla final.' },
    reward: 'Cuatro jinetes más en la batalla final',
    gain: [],
  },
] as const;

/** The horsemen of Lima, one by one: whoever falls in the ravine or at Ate is missing in the siege. */
const FEW = 4;
const MANY = 10;
const RIDERS = Array.from({ length: 24 }, (_, i) => ({ tag: `jinete_${i + 1}`, fell: `cae_${i + 1}` }));
/** Those who go out by night with Lerma: twenty, less the ones already lost. */
const PATROL = RIDERS.slice(FEW);
const PARTIES = [
  {
    id: 'a2_pocos',
    other: 'a2_muchos',
    title: 'Acto II · Envía a cuatro jinetes',
    call: { label: 'Que vayan cuatro', hint: 'Arriesgas poco, pero les costará abrir camino entre las piedras.' },
  },
  {
    id: 'a2_muchos',
    other: 'a2_pocos',
    title: 'Acto II · Envía a diez jinetes',
    call: { label: 'Que vayan diez', hint: 'Abrirán camino antes. Los que caigan faltarán en Lima.' },
  },
] as const;
/** What is left of the column: each man is saved when he himself reaches the mouth of the ravine. */
const RESCUED = Array.from({ length: 8 }, (_, i) => ({
  tag: `socorro_${i + 1}`,
  saved: `a2_salvo_${i + 1}`,
  out: `a2_fuera_${i + 1}`,
  kind: i < 5 ? SOLDIER : INCA_WARRIOR,
}));

const WARNINGS = [
  {
    id: 'a3_avisar',
    other: 'a3_frenar',
    title: 'Acto III · Vuelve a avisar',
    call: {
      label: 'A avisar',
      hint: 'La gente de las chacras se pondrá a salvo y ocho hombres más defenderán la ciudad.',
    },
  },
  {
    id: 'a3_frenar',
    other: 'a3_avisar',
    title: 'Acto III · Frena el avance en el paso',
    call: {
      label: 'A frenarlos',
      hint: 'Si aguantas en el paso, el primer ataque a Lima llegará más débil. Costará jinetes.',
    },
  },
] as const;

/** The three times food comes in from the valley, and where it comes from. */
const LOADS = [
  {
    n: 1,
    from: P.chacras,
    raid: spot(P.chacras, -20, 28),
    text: '—Mi gente trae maíz de las chacras. Que no la maten en el camino.',
  },
  { n: 2, from: P.caminoSur, raid: spot(P.caminoSur, 34, 4), text: '—Otra carga viene por el camino del sur.' },
  {
    n: 3,
    from: P.vadoOeste,
    raid: spot(P.vadoOeste, -8, -24),
    text: '—Traen pescado y leña por el vado de abajo. Es lo último que queda.',
  },
].map((l) => ({ ...l, goal: `a4_carga_${l.n}`, tag: `carga_${l.n}` }));

/** The bodies that storm the city in turns. */
const STORM = ['norte', 'este'].flatMap((side) => [0, 1].map((turn) => `asalto_${side}_${turn}`));

const SIEGE = [
  {
    id: 'a4_cerro',
    other: 'a4_guardar',
    title: 'Acto IV · Ataca el cerro',
    call: {
      label: 'Al cerro',
      hint: 'Cuesta arriba y bajo las hondas. Si lo tomas, cesarán los ataques del norte y Quizu traerá menos honderos.',
    },
  },
  {
    id: 'a4_guardar',
    other: 'a4_cerro',
    title: 'Acto IV · Guarda los caballos',
    call: {
      label: 'Guarda los caballos',
      hint: 'Los caballos descansan: tres jinetes más y todos sanos en la batalla final.',
    },
  },
] as const;

/** Riders in rows of `cols` round a place; the fallen leave their gap. */
const mount = (
  riders: readonly { tag: string; fell: string }[],
  place: Place,
  cols: number,
  id: string,
  when: string,
) =>
  riders.map((r, i): TriggerDef => ({
    id: `t_${id}_${r.tag}`,
    condition: done(when),
    unlessAny: [r.fell],
    effects: [
      join(
        at(place, ((i % cols) - (cols - 1) / 2) * 2.4, (Math.floor(i / cols) - 1) * 2.8),
        [{ kind: CAVALRY, count: 1, tag: r.tag }],
        0.5,
      ),
    ],
  }));
const riderTags = RIDERS.map((r) => r.tag);
const ride = (to: Place) => riderTags.map((tag) => walk(0, tag, at(to)));

/** Stones let go from the slope over a stretch of the ravine. */
const stones = (id: string, over: Place, from: Place, cooldown: number): TriggerDef => ({
  id,
  condition: opened('a2_saca'),
  unlessAny: ['a2_saca'],
  repeat: true,
  cooldown,
  effects: [{ type: 'strike', owner: 0, pos: at(over), radius: 6, damage: 38, rocks: at(from) }],
});

const LOST =
  'El ejército de Quizu se queda con la ciudad. Aguanta a pie ante la plaza y suelta la caballería cuando él ya esté dentro de las calles.';

/** Taulichusco's fields: west of the city, and the ones the channel waters south and east of it. */
const PLOTS = [
  ...[222, 236, 250].flatMap((z) => [30, 50, 70].map((x) => ({ x, z, w: 16, d: 10, yaw: 0 }))),
  ...[262, 276].flatMap((z) => [126, 148, 170].map((x) => ({ x, z, w: 17, d: 10, yaw: 0.05 }))),
  ...[132, 146].flatMap((z) => [20, 42, 64].map((x) => ({ x, z, w: 16, d: 10, yaw: -0.06 }))),
  ...[196, 212].map((z) => ({ x: 226, z, w: 10, d: 12, yaw: 0 })),
];

const GROVES: readonly MissionGrove[] = (
  [
    // x, z, half-width, half-depth, trees, species
    [214, 142, 4, 18, 9, 'sauce'],
    [218, 226, 6, 16, 10, 'pacay'],
    [150, 252, 34, 5, 16, 'pacay'],
    [92, 258, 20, 6, 12, 'pacay'],
    [30, 208, 12, 5, 9, 'pacay'],
    [84, 226, 5, 22, 12, 'algarrobo'],
    [70, 188, 16, 10, 14, 'algarrobo'],
    [40, 158, 30, 5, 12, 'sauce'],
    [120, 124, 22, 8, 14, 'sauce'],
    [124, 94, 24, 6, 12, 'sauce'],
    [238, 128, 26, 6, 14, 'sauce'],
    [250, 106, 34, 5, 14, 'sauce'],
    [40, 98, 30, 6, 12, 'algarrobo'],
    [188, 268, 12, 8, 8, 'pacay'],
  ] as const
).map(([x, z, rx, rz, count, variant]) => ({
  x: x / LIMA_1535_SIZE,
  z: z / LIMA_1535_SIZE,
  rx: rx / LIMA_1535_SIZE,
  rz: rz / LIMA_1535_SIZE,
  count,
  variant,
}));

export const mLima: MissionDef = {
  id: 'm_lima',
  commanders: ['pizarro', 'quizu_yupanqui'],
  title: 'La Ciudad de los Reyes',
  subtitle: 'Lima · 1535–1536',
  history:
    'El 18 de enero de 1535 Francisco Pizarro funda la Ciudad de los Reyes junto al Rímac, en tierras del curaca Taulichusco. Un año después Manco Inca se levanta y cerca el Cusco. Las columnas que Pizarro envía en su ayuda se pierden en las quebradas de la sierra. Y el ejército que las ha destruido, al mando de Quizu Yupanqui, baja hacia Lima.',
  victory:
    'Quizu Yupanqui ha muerto en las calles y su ejército deja los cerros. Lima sigue en pie por sus jinetes, por la gente del valle que le dio de comer y por los aliados de Huaylas y otros pueblos andinos. La guerra no termina aquí: el Cusco continúa cercado y Manco Inca sigue en armas.',
  defeat: 'El ejército de Quizu toma las calles. Los españoles que quedan huyen hacia los barcos.',
  period: HistoricalPeriod.VICEROYALTY,
  periodNote: 'La misión va de enero de 1535 al cerco de 1536',
  narrator: 'Crónica de la Ciudad de los Reyes',
  playerCiv: CivId.HUESTE_INDIANA,
  enemyCiv: CivId.INCA,
  playerName: 'Hueste de Pizarro y aliados andinos',
  enemyName: 'Ejército de Quizu Yupanqui',
  region: 'central_coast',
  map: { seed: 1535, type: 'coast', size: LIMA_1535_SIZE },
  layout: {
    labels: [
      { text: 'Mar del Sur', x: 12 / LIMA_1535_SIZE, z: 170 / LIMA_1535_SIZE, kind: 'water' },
      { text: 'Río Rímac', ...norm(spot(P.vadoOeste, 34, -6)), kind: 'water' },
      { text: 'Ciudad de los Reyes', ...norm(P.plaza), kind: 'settlement' },
      { text: 'Chacras de Taulichusco', ...norm(P.chacras), kind: 'region' },
      { text: 'Cerro San Cristóbal', ...norm(P.cristobal), kind: 'region' },
      { text: 'Cerro El Agustino', ...norm(P.agustino), kind: 'region' },
      { text: 'Ate', ...norm(P.ate), kind: 'region' },
      { text: 'Quebrada de la sierra', ...norm(P.estrecho), kind: 'region' },
      { text: 'Camino de Huaylas', ...norm(P.huaylas), kind: 'region' },
    ],
    base: norm(spot(P.plaza, -18, 58)),
    opening: norm(spot(P.plaza, -18, 58)),
    enemyBase: norm(P.cristobal),
    discoveries: [{ heritageId: 'lima_plaza' }],
    site: {
      id: 'lima_site',
      y: 5,
      hideModel: true,
      heightField: LIMA1535_HEIGHTFIELD,
      focus: norm(P.plaza),
      keepout: [
        { ...norm(P.plaza), rx: 0.2, rz: 0.19 },
        { ...norm(P.chacras), rx: 0.11, rz: 0.1 },
        { ...norm(P.caserio), rx: 0.07, rz: 0.06 },
        ...[
          P.vadoSur,
          P.vadoNorte,
          P.isla,
          P.vadoOeste,
          P.cristobal,
          P.reparo,
          P.paso,
          P.ate,
          P.boca,
          P.estrecho,
          P.columna,
          P.pieAgustino,
        ].map((p) => ({ ...norm(p), rx: 0.05, rz: 0.05 })),
      ],
    },
    // The orchards and willows of an irrigated valley: along the channels, the river banks and round the fields.
    groves: GROVES,
    scenery: LIMA_1535_SCENERY,
    litter: { tag: 'quizu_yupanqui', halt: { ...P.vadoNorte }, bearers: 'inca_worker_m', falls: true },
    roads: [
      { from: at(P.caminoSur), to: at(P.plaza, -18, 58), width: 3 },
      { from: at(P.plaza, -18, 58), to: at(P.plaza, -19, 18), width: 3 },
      { from: at(P.vadoSur, 1, 6), to: at(P.esquina, 1, 34), width: 3 },
      { from: at(P.vadoNorte, 0, -6), to: at(P.reparo, -4, 8), width: 3 },
      { from: at(P.oeste, 0, 0), to: at(P.caserio, 8, 6), width: 2.5 },
      { from: at(P.plaza, 19, -18), to: at(P.salidaEste), width: 3 },
      { from: at(P.salidaEste), to: at(P.paso), width: 3 },
      { from: at(P.paso), to: at(P.ate, 20, 0), width: 3 },
      { from: at(P.vadoOeste, 0, 6), to: at(P.oeste), width: 2.5 },
      { from: at(P.vadoOeste, 0, -6), to: at(P.huaylas), width: 2.5 },
    ].map((road) => ({ ...road, trail: true })),
  },
  mapOverrides: {
    culturalLandscape: null,
    resources: { tree: 0, mine: 0, well: 0, berry: 0, hunt: 0, fishing: 0, scatter: 0 },
  },
  atmosphere: {
    fogDensity: 0.0014,
    sunWarmth: 0.95,
    skyTint: '#d7dcd8',
    naturalLight: { bounce: '#a09474', ground: { trodden: '#968462', tilled: '#6f5c42' } },
  },
  timeOfDay: 'morning',
  startingEra: Era.VICEROYALTY,
  unitSpeedScale: 0.9,
  startingResources: { food: 0, wood: 0, silver: 0, stone: 0 },
  start: {
    playerBase: false,
    enemyBase: false,
    enemyOpeningUnits: false,
    openingUnits: false,
    units: [
      { kind: CAVALRY, dx: 0, dz: -4, count: 1, tag: 'pizarro' },
      { kind: SOLDIER, dx: -3, dz: 2, count: 8 },
      { kind: MUSKETEER, dx: 4, dz: 4, count: 3 },
      { kind: INCA_WARRIOR, dx: 0, dz: 8, count: 5 },
      { kind: WORKER, dx: -6, dz: 8, count: 4 },
    ],
  },
  enemy: { active: true, difficulty: 'normal', aggression: 0.8, economy: false, attacks: false, scripted: true },
  tutorial: true,
  modelMission: true,
  epilogueImage: 'media/lima/intro-epilogo.webp',
  introStyle: 'cinema',
  intro: [
    {
      kicker: 'Rímac · enero de 1535',
      title: 'Un valle con dueño',
      text: 'Pizarro busca un puerto cerca y tierra llana para sus caballos. La encuentra junto al Rímac. El valle ya tiene acequias, chacras y un señor: Taulichusco.',
      seconds: 13,
      source: 'docs/historia/campanas/lima.md',
      image: 'media/lima/cine-llano.webp',
      motion: 'push',
    },
    {
      kicker: 'De 1535 a 1536',
      title: 'La ciudad y el cerco',
      text: 'Trazarás la ciudad. Año y medio después verás perderse los socorros que van al Cusco, y el ejército de Quizu Yupanqui llegará por Ate y ocupará los cerros. Lima no tiene murallas.',
      seconds: 17,
      source: 'docs/historia/campanas/lima.md',
      map: {
        view: { x: 0, z: 0, size: 320 },
        marks: [
          { x: P.plaza.x, z: P.plaza.z + 8, label: 'Ciudad de los Reyes', side: 'place' },
          { x: P.cristobal.x, z: P.cristobal.z, label: 'San Cristóbal', side: 'enemy', delay: 3 },
          { x: P.agustino.x, z: P.agustino.z + 6, label: 'El Agustino', side: 'enemy', delay: 3.6 },
          { x: P.estrecho.x, z: P.estrecho.z + 8, label: 'La quebrada', side: 'enemy', delay: 1 },
        ],
        routes: [
          {
            side: 'enemy',
            label: 'Quizu Yupanqui',
            points: [spot(P.ate, 24, 0), P.ate, P.paso, spot(P.pieAgustino, 0, -12)].map(({ x, z }) => ({ x, z })),
            delay: 1.8,
            draw: 2.4,
          },
          {
            side: 'player',
            label: 'Aliados de Huaylas',
            dashed: true,
            points: [spot(P.huaylas, -6, -30), P.huaylas, P.vadoOeste].map(({ x, z }) => ({ x, z })),
            delay: 5.4,
            draw: 2,
          },
        ],
      },
    },
    {
      kicker: 'Tu mando',
      title: 'La hueste de Pizarro',
      text: 'Cada jinete cuenta: el que pierdas en la quebrada o en la noche de Ate faltará en el cerco. En las cuestas mandan las piedras y las hondas. En el llano, los caballos.',
      seconds: 14,
      source: 'docs/historia/campanas/lima.md',
      image: 'media/lima/cine-ciudad.webp',
      motion: 'pan-left',
    },
  ],
  allowedUnits: [],
  allowedBuildings: [],
  allowedTechs: [],
  unitNames: {
    [SOLDIER]: 'Rodelero',
    [MUSKETEER]: 'Arcabucero',
    [CAVALRY]: 'Jinete',
    [INCA_WARRIOR]: 'Aliado andino',
    [WORKER]: 'Gente del valle',
  },
  unitDescriptions: {
    [INCA_WARRIOR]: 'Guerrero de los pueblos andinos que pelean junto a los españoles contra Manco Inca.',
    [WORKER]: 'Gente de Taulichusco: levanta las casas de la ciudad y le da de comer.',
  },
  commanderRoles: { pizarro: 'Gobernador · manda en Lima', quizu_yupanqui: 'Capitán de Manco Inca' },
  tagNames: {
    taulichusco: TAULI,
    pedro_de_lerma: LERMA,
    ...Object.fromEntries(RESCUED.map((r) => [r.tag, 'Superviviente del socorro'])),
    ...Object.fromEntries(LOADS.map((l) => [l.tag, 'Portador de Taulichusco'])),
    huaylas: 'Guerrero de Huaylas',
    hueste: 'Guerrero de Quizu',
    guardia: 'Guardia de Quizu',
    capitan: 'Capitán inca',
    cerro: 'Guerrero de Quizu',
    ...Object.fromEntries(['asalto', ...STORM].map((tag) => [tag, 'Guerrero de Quizu'])),
    galgas: 'Guerrero de Quizu',
  },
  // Both outlived the siege: Lerma lost his teeth at Ate, not his life.
  fates: { pizarro: 'wounded', pedro_de_lerma: 'wounded' },
  bystanders: [
    { tag: 'taulichusco' },
    // Hemmed in until the horses reach them.
    ...RESCUED.map((r) => ({ tag: r.tag, until: 'a2_llega' })),
    ...RIDERS.map((r, i) => ({ tag: r.tag, until: i < FEW ? 'a2_salen' : i < MANY ? 'a2_salen_mas' : 'a2_fin' })),
  ],
  covers: [P.celadaEste, P.celadaSur].map((p) => ({
    pos: at(p),
    radius: 14,
    spot: 5,
    from: 'a4_fin',
    until: 'a5_ahora',
  })),
  lookouts: [
    { pos: at(P.plaza), radius: 74, from: 400, opens: 'a1_curaca', closes: 'a1_fin' },
    { pos: at(P.estrecho, 6, 2), radius: 58, from: 400, opens: 'a1_fin', closes: 'a2_fin' },
    { pos: at(P.plaza), radius: 74, from: 400, opens: 'a3_fin', closes: 'a5_paz' },
    { pos: at(P.reparo, 6, -14), radius: 40, from: 400, opens: 'a3_fin', closes: 'a5_paz' },
    { pos: at(P.pieAgustino), radius: 34, from: 400, opens: 'a3_fin', closes: 'a5_paz' },
  ],
  markers: [
    ...LIMA_1535_ACEQUIAS.map((path) => ({ kind: 'brook' as const, path, width: 1.6 })),
    { kind: 'brook', path: LIMA_1535_PLAZA_ACEQUIA, width: 1.3, until: 'a1_orden' },
    { kind: 'puddles', at: LIMA_1535_PUDDLES, until: 'a1_orden' },
    ...LIMA_1535_LOT_ACEQUIAS.map((path, i) => ({
      kind: 'brook' as const,
      path,
      width: i ? 0.7 : 1.3,
      from: 'a1_orden',
    })),
    { kind: 'saplings', at: LIMA_1535_SAPLINGS, from: 'a1_orden' },
    {
      kind: 'sown',
      plots: PLOTS,
    },
    {
      kind: 'camp',
      at: [spot(P.reparo, 26, 2), spot(P.reparo, 34, -6), spot(P.pieAgustino, 8, 14), spot(P.pieAgustino, 10, 26)],
      from: 'a3_fin',
    },
    { kind: 'pirca', a: spot(P.reparo, -8, 0), b: spot(P.reparo, 8, 0), from: 'a3_fin' },
  ],
  objectives: [
    ...[
      'a1_fin',
      'a2_salen',
      'a2_salen_mas',
      'a2_fin',
      'a3_contacto',
      'a3_fin',
      'a4_fin',
      'a5_dentro',
      'a5_fin',
      ...RIDERS.map((r) => r.fell),
      ...RESCUED.flatMap((r) => [r.saved, r.out]),
    ].map(mark),
    // The lots nobody chose first stand by 1536 all the same.
    ...LOTS.map((l): ObjectiveDef => ({ ...mark(`${l.id}_1536`), raisesBuild: l.build })),
    // --- Act I: the grid ---
    {
      id: 'a1_curaca',
      kind: 'reach',
      entityTag: 'pizarro',
      pos: at(P.puertaCuraca),
      radius: 9,
      title: 'Acto I · Lleva a Pizarro ante Taulichusco',
    },
    {
      ...work('a1_traza', at(P.plaza), 13, 5, 10, 'Acto I · Tiende los cordeles de la plaza: 5 del valle'),
      raisesPhase: 'traza',
    },
    {
      ...work('a1_solares', at(P.casas, 0, 15), 9, 5, 14, 'Acto I · Levanta las primeras casas: 5 del valle'),
      raisesPhase: 'casas',
    },
    ...LOTS.map((l): ObjectiveDef => ({
      id: l.id,
      kind: 'signal',
      group: 'solar',
      hidden: true,
      title: `Acto I · Refuerza ${l.name}`,
      call: l.call,
    })),
    ...LOTS.map((l): ObjectiveDef => ({
      ...work(l.work, at(l.place), 9, 5, 16, `Acto I · Levanta ${l.name}: 5 del valle`),
      group: 'obra',
      raisesBuild: l.build,
      reward: l.reward,
    })),
    wait('a1_duda', 45, 'Acto I · Hay que decidir'),
    wait('a1_obra_hecha', 6, 'Acto I · La primera obra está en pie'),
    wait('a1_orden', 10, 'Acto I · El cabildo manda'),
    wait('a1_reposo', 9, 'Acto I · La ciudad empieza'),
    // --- Act II: the relief ---
    ...PARTIES.map((p): ObjectiveDef => ({
      id: p.id,
      kind: 'signal',
      group: 'socorro',
      hidden: true,
      title: p.title,
      call: p.call,
    })),
    wait('a2_duda', 30, 'Acto II · Piden ayuda'),
    {
      id: 'a2_llega',
      kind: 'reach',
      pos: at(P.columna),
      radius: 13,
      unitKind: CAVALRY,
      hidden: true,
      title: 'Acto II · Llega con los jinetes al fondo de la quebrada',
    },
    wait('a2_perdida', 120, 'Acto II · Nadie llega a tiempo'),
    {
      ...wait('a2_saca', 85, 'Acto II · Saca de la quebrada a los que puedas'),
      countdown: 'always',
    },
    wait('a2_cuenta', 9, 'Acto II · Los que han vuelto'),
    // --- Act III: the night of Ate ---
    {
      id: 'a3_sale',
      kind: 'reach',
      entityTag: 'pedro_de_lerma',
      pos: at(P.ate, -8, 2),
      radius: 15,
      hidden: true,
      title: 'Acto III · Sal con Lerma a reconocer el camino de Ate',
    },
    ...WARNINGS.map((w): ObjectiveDef => ({
      id: w.id,
      kind: 'signal',
      group: 'aviso',
      hidden: true,
      title: w.title,
      call: w.call,
    })),
    wait('a3_duda', 16, 'Acto III · Los rodean'),
    {
      ...stand('a3_paso', at(P.paso), 15, 6, 40, 'Acto III · Frena el avance en el paso: 6 jinetes'),
      optional: true,
      reward: 'El primer ataque a Lima será más débil',
    },
    {
      id: 'a3_vuelve',
      kind: 'reach',
      entityTag: 'pedro_de_lerma',
      pos: at(P.salidaEste, -4, 0),
      radius: 12,
      hidden: true,
      title: 'Acto III · Vuelve con Lerma a la ciudad',
    },
    wait('a3_tarde', 130, 'Acto III · Sus hombres lo sacan'),
    wait('a3_alba', 8, 'Acto III · Amanece'),
    // --- Act IV: the siege ---
    {
      ...stand('a4_plaza', at(P.plaza), 46, 6, 215, 'Acto IV · Resiste en la ciudad los días del cerco: 6 hombres'),
      countdown: 'always',
    },
    ...LOADS.map((l): ObjectiveDef => ({
      id: l.goal,
      kind: 'reach',
      entityTag: l.tag,
      pos: at(P.oeste),
      radius: 9,
      hidden: true,
      optional: true,
      title: 'Acto IV · Protege a los que traen comida hasta la ciudad',
      reward: 'Los heridos se recuperan',
    })),
    wait('a4_turno_norte', 27, 'Acto IV · Otro grupo baja del cerro'),
    wait('a4_turno_este', 33, 'Acto IV · Otro grupo viene del este'),
    wait('a4_dia_2', 60, 'Acto IV · Segundo día'),
    wait('a4_dia_3', 135, 'Acto IV · Los días pasan'),
    ...SIEGE.map((s): ObjectiveDef => ({
      id: s.id,
      kind: 'signal',
      group: 'cerco',
      hidden: true,
      title: s.title,
      call: s.call,
    })),
    wait('a4_duda', 26, 'Acto IV · Los caballos esperan'),
    {
      ...stand('a4_cumbre', at(P.cristobal), 13, 6, 6, 'Acto IV · Toma la cumbre del cerro: 6 hombres'),
      clearEnemies: true,
      optional: true,
      deadline: 95,
      reward: 'Cesan los ataques del norte',
    },
    wait('a4_noche', 9, 'Acto IV · Cesan los ataques'),
    // --- Act V: the streets ---
    { ...wait('a5_viene', 40, 'Acto V · Quizu cruza el río'), countdown: 'always' },
    {
      id: 'a5_ahora',
      kind: 'signal',
      hidden: true,
      title: 'Acto V · Suelta la caballería cuando Quizu esté en las calles',
      call: {
        label: '¡Ahora, a caballo!',
        hint: 'Con Quizu dentro de la ciudad no podrá volverse. Antes, verá los caballos y escapará. Después, la plaza estará perdida.',
      },
    },
    wait('a5_tarde', 20, 'Acto V · Llegan a la plaza'),
    wait('a5_ordena', 22, 'Acto V · Pizarro da la orden'),
    wait('a5_caida', 110, 'Acto V · La ciudad se pierde'),
    wait('a5_regreso', 24, 'Acto V · Quizu rehace su gente'),
    wait('a5_huaylas', 16, 'Acto V · Vienen de Huaylas'),
    {
      id: 'a5_quizu',
      kind: 'destroy',
      entityTag: 'quizu_yupanqui',
      hidden: true,
      title: 'Acto V · Derriba a Quizu Yupanqui',
    },
    {
      ...stand('a5_persigue', at(P.reparo, 0, 9), 13, 6, 10, 'Acto V · Persíguelos hasta el pie del cerro: 6 hombres'),
      optional: true,
      reward: 'Solo es historia: allí resistieron tras un muro',
    },
    wait('a5_huyen', 70, 'Acto V · Dejan los cerros'),
    { ...wait('a5_paz', 13, 'Acto V · El cerco se levanta'), optional: false },
  ],
  triggers: [
    // --- Act I ---
    {
      id: 't_valle',
      condition: { type: 'time', seconds: 0.3 },
      effects: [
        { type: 'explore', pos: at(P.plaza, -30, 10), radius: 120 },
        join(at(P.puertaCuraca, 0, -3), [{ kind: INCA_WARRIOR, count: 1, tag: 'taulichusco' }], 0.5),
      ],
    },
    {
      id: 't_llegada',
      condition: { type: 'time', seconds: 3 },
      effects: [
        say(PIZARRO, '—Agua, leña y tierra llana para los caballos. Vamos a hablar con el señor de este valle.', 7),
      ],
    },
    {
      id: 't_curaca',
      condition: done('a1_curaca'),
      effects: [
        say(TAULI, '—Estas acequias las abrieron nuestros abuelos. ¿Cuánto tiempo pensáis quedaros?', 7),
        say(PIZARRO, '—Aquí irá la plaza. Que traigan cordeles y estacas.', 5),
        join(at(P.puertaCuraca, 6, 4), [{ kind: WORKER, count: 6 }], 4),
        open('a1_traza'),
      ],
    },
    {
      id: 't_traza',
      condition: done('a1_traza'),
      effects: [
        { type: 'site_phase', phase: 'traza' },
        tell(
          'Calles rectas y manzanas iguales, como un tablero, en torno a una plaza. Cada vecino recibe su solar en tierra ajena.',
          8,
        ),
        open('a1_solares'),
      ],
    },
    {
      id: 't_solares',
      condition: done('a1_solares'),
      effects: [
        { type: 'site_phase', phase: 'casas' },
        tell('Las primeras casas son bajas, de adobe y cañas, con un techo de esteras. En Lima apenas llueve.', 6),
        say(PIZARRO, '—No alcanzan las manos para todo. ¿Qué levantamos primero?', 5),
        ...LOTS.map((l) => open(l.id)),
        beat('a1_duda'),
      ],
    },
    ...LOTS.map((l): TriggerDef => ({
      id: `t_${l.id}`,
      condition: done(l.id),
      unlessAny: LOTS.filter((o) => o !== l).map((o) => o.id),
      effects: [...LOTS.filter((o) => o !== l).map((o) => close(o.id, 'fail')), open(l.work)],
    })),
    {
      id: 't_solar_dudas',
      condition: done('a1_duda'),
      unlessAny: LOTS.map((l) => l.id),
      effects: [close('a1_casas')],
    },
    ...LOTS.map((l): TriggerDef => ({
      id: `t_${l.work}`,
      condition: done(l.work),
      effects: [
        look(P.plaza, 74),
        say(TAULI, '—Mi casa ha quedado dentro de vuestra ciudad.', 5),
        beat('a1_obra_hecha'),
      ],
    })),
    {
      id: 't_pregon',
      condition: done('a1_obra_hecha'),
      effects: [
        { type: 'site_phase', phase: 'pregon' },
        look(P.plaza, 44),
        tell('Enero de 1536. El cabildo hace pregonar sus ordenanzas.', 4),
        say('Pregonero', '—¡Que cada vecino cerque su solar y plante árboles! ¡Y que la acequia salga de la plaza!', 6),
        beat('a1_orden'),
      ],
    },
    {
      id: 't_orden',
      condition: done('a1_orden'),
      effects: [
        look(P.plaza, 74),
        tell('El agua ya no cruza la plaza. Pasa de solar en solar, por detrás de las casas.', 7),
        beat('a1_reposo'),
      ],
    },
    // --- Act II ---
    {
      id: 't_acto2',
      condition: done('a1_reposo'),
      effects: [
        close('a1_fin'),
        clear(0),
        ...LOTS.map((l) => close(`${l.id}_1536`)),
        { type: 'site_phase', phase: 'ciudad' },
        {
          type: 'act',
          pause: true,
          kicker: 'Acto II · mediados de 1536',
          title: 'Los socorros',
          image: 'media/lima/intro-socorros.webp',
          text: 'Han pasado unos meses. Manco Inca tiene cercado el Cusco, y Pizarro no sabe si sus hermanos viven. Envía una columna tras otra a la sierra. En las quebradas, la gente de Quizu Yupanqui las deja entrar y les cierra la salida.',
        },
        join(at(P.boca, -26, -20), [{ kind: CAVALRY, count: 1, tag: 'pizarro' }], 1),
        ...RESCUED.map((r, i) =>
          join(at(P.columna, ((i % 4) - 1.5) * 2.4, i < 4 ? 0 : 3), [{ kind: r.kind, count: 1, tag: r.tag }], 0.5),
        ),
        post(
          at(P.estrecho, 8, 2),
          [
            { kind: SOLDIER, count: 4, tag: 'galgas' },
            { kind: INCA_WARRIOR, count: 2, tag: 'galgas' },
          ],
          5,
        ),
        post(
          at(P.columna, -8, 1),
          [
            { kind: SOLDIER, count: 3, tag: 'galgas' },
            { kind: INCA_SLINGER, count: 3, tag: 'galgas' },
          ],
          4,
        ),
        look(P.columna, 58),
        shout(AGUERO, '—¡Los tienen encerrados en la quebrada! ¡Les echan piedras desde arriba!', 6),
        say(PIZARRO, '—¿Cuántos caballos podemos arriesgar?', 4),
        ...PARTIES.map((p) => open(p.id)),
        beat('a2_duda'),
      ],
    },
    ...mount(RIDERS, spot(P.boca, -20, -8), 6, 'reserva', 'a1_fin'),
    ...RIDERS.map((r): TriggerDef => ({
      id: `t_${r.fell}`,
      condition: { type: 'entity_dead', entityTag: r.tag },
      effects: [close(r.fell)],
    })),
    ...PARTIES.map((p): TriggerDef => ({
      id: `t_${p.id}`,
      condition: done(p.id),
      unlessAny: [p.other],
      effects: [
        close(p.other, 'fail'),
        close('a2_salen'),
        ...(p.id === 'a2_muchos' ? [close('a2_salen_mas')] : []),
        look(P.boca, 52),
        open('a2_llega'),
        beat('a2_perdida'),
        tell('Las piedras caen en los pasos estrechos. Entre una descarga y otra hay tiempo de cruzar.', 6),
      ],
    })),
    {
      id: 't_socorro_dudas',
      condition: done('a2_duda'),
      unlessAny: PARTIES.map((p) => p.id),
      effects: [close('a2_pocos')],
    },
    { id: 't_perdida', condition: done('a2_perdida'), unlessAny: ['a2_llega'], effects: [close('a2_llega')] },
    {
      id: 't_alcanzados',
      condition: done('a2_llega'),
      effects: [
        shout('Un superviviente', '—¡Somos los últimos! ¡Sacadnos de aquí!', 4),
        open('a2_saca'),
        post(
          at(P.estrecho, -4, 0),
          [
            { kind: SOLDIER, count: 3, tag: 'galgas' },
            { kind: INCA_WARRIOR, count: 2, tag: 'galgas' },
          ],
          5,
        ),
        column(at(P.fondo), at(P.columna), [
          { kind: SOLDIER, count: 5, tag: 'galgas' },
          { kind: INCA_WARRIOR, count: 2, tag: 'galgas' },
        ]),
      ],
    },
    {
      id: 't_cierran',
      condition: opened('a2_saca'),
      unlessAny: ['a2_saca'],
      repeat: true,
      cooldown: 18,
      maxFires: 6,
      effects: [
        column(at(P.fondo), at(P.estrecho), [
          { kind: SOLDIER, count: 4, tag: 'galgas' },
          { kind: INCA_SLINGER, count: 2, tag: 'galgas' },
        ]),
      ],
    },
    stones('t_galgas_1', P.estrecho, spot(P.estrecho, 4, -24), 9),
    stones('t_galgas_2', spot(P.columna, -16, -3), spot(P.columna, -14, -27), 12),
    ...RESCUED.flatMap((r): TriggerDef[] => [
      {
        id: `t_${r.saved}`,
        condition: { type: 'unit_near', entityTag: r.tag, pos: at(P.boca), radius: 13 },
        requiresAll: ['a2_llega'],
        effects: [close(r.saved), close(r.out), ...gone(0, r.tag)],
      },
      {
        id: `t_muere_${r.tag}`,
        condition: { type: 'entity_dead', entityTag: r.tag },
        unlessAny: [r.saved],
        effects: [close(r.out)],
      },
    ]),
    {
      id: 't_todos_fuera',
      condition: opened('a2_saca'),
      requiresAll: RESCUED.map((r) => r.out),
      effects: [close('a2_saca')],
    },
    {
      id: 't_quebrada_fin',
      condition: done('a2_saca'),
      effects: [
        tell(
          'La columna se ha perdido, como las otras que subieron a la sierra. Los que han salido vuelven a Lima a pie.',
          7,
        ),
        ...ride(P.boca),
        beat('a2_cuenta'),
      ],
    },
    // --- Act III ---
    {
      id: 't_acto3',
      condition: done('a2_cuenta'),
      effects: [
        { type: 'site_phase', phase: 'cerco' },
        clear(1),
        ...riderTags.flatMap((tag) => gone(0, tag)),
        ...RESCUED.flatMap((r) => gone(0, r.tag)),
        ...gone(0, 'pizarro'),
        close('a2_salen_mas'),
        close('a2_fin'),
        environment('nightfall'),
        {
          type: 'act',
          kicker: 'Acto III · agosto de 1536',
          title: 'La noche de Ate',
          image: 'media/lima/intro-ate.webp',
          text: 'Diego de Agüero llega huyendo: el ejército que destruyó los socorros baja hacia Lima. Al caer la noche, Pizarro manda a Pedro de Lerma con los jinetes a averiguar cuántos son.',
        },
        join(at(P.salidaEste, 8, 0), [{ kind: CAVALRY, count: 1, tag: 'pedro_de_lerma' }], 0.5),
        post(
          at(P.ate, 8, 6),
          [
            { kind: SOLDIER, count: 5, tag: 'hueste' },
            { kind: INCA_SLINGER, count: 3, tag: 'hueste' },
          ],
          5,
        ),
        look(P.salidaEste, 50),
        say(LERMA, '—Sin ruido y sin luces. Vemos cuántos son y volvemos.', 5),
        open('a3_sale'),
      ],
    },
    ...mount(PATROL, spot(P.salidaEste, 0, 0), 5, 'patrulla', 'a2_fin'),
    {
      id: 't_contacto',
      condition: done('a3_sale'),
      effects: [
        close('a3_contacto'),
        shout(LERMA, '—¡Esto no es una avanzada! ¡Es el ejército entero!', 5),
        column(at(P.ate, 20, 4), at(P.ate, -8, 2), [
          { kind: SOLDIER, count: 7, tag: 'hueste' },
          { kind: INCA_WARRIOR, count: 5, tag: 'hueste' },
          { kind: INCA_SLINGER, count: 4, tag: 'hueste' },
        ]),
        post(
          at(P.paso, 2, 2),
          [
            { kind: SOLDIER, count: 3, tag: 'hueste' },
            { kind: INCA_WARRIOR, count: 3, tag: 'hueste' },
          ],
          5,
        ),
        { type: 'strike', owner: 0, entityTag: 'pedro_de_lerma', pos: at(P.ate), radius: 60, damage: 45, quiet: true },
        tell('Una piedra de honda le rompe los dientes a Lerma, que sigue a caballo.', 5),
        ...WARNINGS.map((w) => open(w.id)),
        beat('a3_duda'),
      ],
    },
    {
      id: 't_aviso_dudas',
      condition: done('a3_duda'),
      unlessAny: WARNINGS.map((w) => w.id),
      effects: [close('a3_avisar')],
    },
    {
      id: 't_avisar',
      condition: done('a3_avisar'),
      unlessAny: ['a3_frenar'],
      effects: [
        close('a3_frenar', 'fail'),
        say(LERMA, '—¡A Lima! ¡Revolveos solo si os alcanzan!', 4),
        open('a3_vuelve'),
        beat('a3_tarde'),
      ],
    },
    {
      id: 't_frenar',
      condition: done('a3_frenar'),
      unlessAny: ['a3_avisar'],
      effects: [
        close('a3_avisar', 'fail'),
        say(LERMA, '—Atrás hasta el paso, entre el río y el cerro. ¡Allí les damos la cara!', 5),
        open('a3_paso'),
        open('a3_vuelve'),
        beat('a3_tarde'),
      ],
    },
    {
      id: 't_persiguen',
      condition: done('a3_contacto'),
      unlessAny: ['a3_vuelve'],
      repeat: true,
      cooldown: 15,
      maxFires: 5,
      effects: [
        column(at(P.ate, 16, 2), at(P.paso), [
          { kind: SOLDIER, count: 4, tag: 'hueste' },
          { kind: INCA_WARRIOR, count: 2, tag: 'hueste' },
        ]),
      ],
    },
    {
      id: 't_paso',
      condition: done('a3_paso'),
      effects: [say(LERMA, '—Ya saben lo que cuesta pasar. ¡Ahora sí, a la ciudad!', 5)],
    },
    { id: 't_lo_sacan', condition: done('a3_tarde'), unlessAny: ['a3_vuelve'], effects: [close('a3_vuelve')] },
    {
      id: 't_vuelven',
      condition: done('a3_vuelve'),
      effects: [
        flee(1, 'hueste', at(P.ate)),
        close('a3_paso', 'fail'),
        environment('dawn'),
        say(LERMA, '—Cubren el valle. Al amanecer los veréis en los cerros.', 6),
        beat('a3_alba'),
      ],
    },
    // --- Act IV ---
    {
      id: 't_acto4',
      condition: done('a3_alba'),
      effects: [
        close('a3_fin'),
        clear(1),
        ...riderTags.flatMap((tag) => gone(0, tag)),
        ...gone(0, 'pedro_de_lerma'),
        environment('daylight'),
        {
          type: 'act',
          kicker: 'Acto IV · agosto de 1536',
          title: 'El cerco',
          image: 'media/lima/intro-cerco.webp',
          text: 'El ejército de Quizu ocupa los cerros a los dos lados de la ciudad. Lima no tiene murallas ni mucha comida. La que entra la traen las gentes de Taulichusco, y no todos los días.',
        },
        join(
          at(P.plaza, 0, 4),
          [
            { kind: CAVALRY, count: 1, tag: 'pizarro' },
            { kind: SOLDIER, count: 12 },
            { kind: MUSKETEER, count: 7 },
            { kind: INCA_WARRIOR, count: 10 },
          ],
          10,
        ),
        join(at(P.plaza, -8, 8), [{ kind: CAVALRY, count: 1, tag: 'pedro_de_lerma' }], 1),
        post(
          at(P.cristobal),
          [
            { kind: SOLDIER, count: 6, tag: 'cerro' },
            { kind: INCA_SLINGER, count: 5, tag: 'cerro' },
          ],
          6,
        ),
        look(P.plaza, 74),
        open('a4_plaza'),
        beat('a4_turno_norte'),
        beat('a4_turno_este'),
        beat('a4_dia_2'),
        beat('a4_dia_3'),
      ],
    },
    ...mount(RIDERS, spot(P.caballeriza, -4, -15), 8, 'cuadra', 'a3_fin'),
    ...LOTS.filter((l) => l.gain.length).map((l): TriggerDef => ({
      id: `t_fruto_${l.id}`,
      condition: done('a3_fin'),
      requiresAll: [l.work],
      effects: [join(at(P.plaza, 0, -6), [...l.gain], 5)],
    })),
    {
      id: 't_avisados',
      condition: done('a3_fin'),
      requiresAll: ['a3_avisar'],
      effects: [
        join(at(P.plaza, -6, 0), [{ kind: INCA_WARRIOR, count: 8 }], 5),
        tell('Con el aviso, la gente de las chacras ha entrado a tiempo en la ciudad.', 5),
      ],
    },
    {
      id: 't_primer_ataque',
      condition: done('a3_fin'),
      unlessAny: ['a3_paso'],
      effects: [
        column(at(P.pieAgustino, 14, -20), at(P.plaza, 14, -10), [
          { kind: SOLDIER, count: 7, tag: 'asalto' },
          { kind: INCA_WARRIOR, count: 4, tag: 'asalto' },
        ]),
      ],
    },
    // Two bodies take turns on each side, and none comes down again while the last one still fights.
    ...[0, 1].flatMap((turn): TriggerDef[] => [
      {
        id: `t_norte_${turn}`,
        condition: turn ? done('a4_turno_norte') : opened('a4_plaza'),
        unlessAny: ['a4_plaza', 'a4_cumbre'],
        unlessAlive: `asalto_norte_${turn}`,
        repeat: true,
        cooldown: 54,
        effects: [
          column(at(P.reparo, 0, 6), at(P.plaza, 10, -12), [
            { kind: SOLDIER, count: 6, tag: `asalto_norte_${turn}` },
            { kind: INCA_WARRIOR, count: 4, tag: `asalto_norte_${turn}` },
            { kind: INCA_SLINGER, count: 3, tag: `asalto_norte_${turn}` },
          ]),
        ],
      },
      {
        id: `t_este_${turn}`,
        condition: turn ? done('a4_turno_este') : opened('a4_plaza'),
        unlessAny: ['a4_plaza'],
        unlessAlive: `asalto_este_${turn}`,
        repeat: true,
        cooldown: 66,
        effects: [
          column(at(P.pieAgustino), at(P.plaza, 14, 0), [
            { kind: SOLDIER, count: 5, tag: `asalto_este_${turn}` },
            { kind: INCA_WARRIOR, count: 4, tag: `asalto_este_${turn}` },
            { kind: INCA_SLINGER, count: 2, tag: `asalto_este_${turn}` },
          ]),
        ],
      },
    ]),
    ...LOADS.flatMap((l): TriggerDef[] => [
      {
        id: `t_sale_${l.tag}`,
        condition: l.n === 1 ? opened('a4_plaza') : done(`a4_dia_${l.n}`),
        effects: [
          join(at(l.from), [{ kind: WORKER, count: 3, tag: l.tag }], 2),
          walk(0, l.tag, at(P.oeste), 1.7),
          column(at(l.raid), at(P.oeste, -16, 0), [
            { kind: SOLDIER, count: 3 + l.n, tag: 'asalto' },
            { kind: INCA_SLINGER, count: 1, tag: 'asalto' },
          ]),
          say(TAULI, l.text, 6),
          open(l.goal),
        ],
      },
      {
        id: `t_llega_${l.tag}`,
        condition: done(l.goal),
        effects: [
          ...gone(0, l.tag),
          { type: 'rest', owner: 0 },
          tell('La comida entra en la ciudad. Los heridos se recuperan.', 4),
        ],
      },
      {
        id: `t_cae_${l.tag}`,
        condition: { type: 'entity_dead', entityTag: l.tag },
        unlessAny: [l.goal],
        effects: [close(l.goal, 'fail'), tell('Han muerto los que traían la comida. Esta noche nadie cena.', 5)],
      },
    ]),
    {
      id: 't_dia_2',
      condition: done('a4_dia_2'),
      effects: [
        say(PIZARRO, '—Desde ese cerro nos ven hasta en los patios. ¿Subimos, o guardamos los caballos?', 6),
        ...SIEGE.map((s) => open(s.id)),
        beat('a4_duda'),
      ],
    },
    {
      id: 't_cerco_dudas',
      condition: done('a4_duda'),
      unlessAny: SIEGE.map((s) => s.id),
      effects: [close('a4_guardar')],
    },
    {
      id: 't_cerro',
      condition: done('a4_cerro'),
      unlessAny: ['a4_guardar'],
      effects: [
        close('a4_guardar', 'fail'),
        open('a4_cumbre'),
        say(LERMA, '—En esa cuesta el caballo no corre. Que suban también los de a pie.', 5),
      ],
    },
    {
      id: 't_guardar',
      condition: done('a4_guardar'),
      unlessAny: ['a4_cerro'],
      effects: [close('a4_cerro', 'fail'), say(LERMA, '—Bien. En el llano valdrán por diez. Que esperen.', 5)],
    },
    {
      id: 't_cumbre',
      condition: done('a4_cumbre'),
      effects: [tell('La cumbre es tuya, pero la ciudad se ha quedado sin gente. Toca bajar.', 6)],
    },
    {
      id: 't_cesan',
      condition: done('a4_plaza'),
      effects: [
        ...['asalto', ...STORM].map((tag) => flee(1, tag, at(P.reparo))),
        ...LOADS.map((l) => close(l.goal, 'fail')),
        close('a4_cumbre', 'fail'),
        tell('Una mañana no ataca nadie. En los cerros se oyen tambores y caracolas.', 6),
        beat('a4_noche'),
      ],
    },
    {
      id: 't_deshecho_4',
      condition: { type: 'army_below', count: 6 },
      requiresAll: ['a3_fin'],
      unlessAny: ['a4_fin'],
      effects: [
        {
          type: 'defeat',
          text: 'Los ataques desde los cerros acaban con la guarnición. Mantén a tus hombres juntos en la ciudad y haz que entre la comida: cada carga cura a los heridos.',
        },
      ],
    },
    // --- Act V ---
    {
      id: 't_acto5',
      condition: done('a4_noche'),
      effects: [
        close('a4_fin'),
        clear(1),
        ...riderTags.flatMap((tag) => gone(0, tag)),
        { type: 'rest', owner: 0 },
        {
          type: 'act',
          kicker: 'Acto V · el último asalto',
          title: 'Las calles',
          image: 'media/lima/intro-calles.webp',
          text: 'Quizu ha decidido entrar en Lima o morir. Pizarro esconde la caballería tras la iglesia y al sur de la plaza. A la vista solo quedan los de a pie.',
        },
        look(P.plaza, 74),
        beat('a5_viene'),
      ],
    },
    ...mount(RIDERS.slice(0, 12), P.celadaEste, 4, 'celada', 'a4_fin'),
    ...mount(RIDERS.slice(12), P.celadaSur, 3, 'celada', 'a4_fin'),
    {
      id: 't_fruto_a1_caballeriza',
      condition: done('a4_fin'),
      requiresAll: ['a1_obra_caballeriza'],
      effects: [join(at(P.celadaEste, 0, 8), [{ kind: CAVALRY, count: 4 }], 2)],
    },
    {
      id: 't_descansados',
      condition: done('a4_fin'),
      requiresAll: ['a4_guardar'],
      effects: [join(at(P.celadaSur, 0, 9), [{ kind: CAVALRY, count: 3 }], 2)],
    },
    {
      id: 't_cruza',
      condition: done('a5_viene'),
      effects: [
        column(at(P.vadoNorte, 0, -10), at(P.esquina, -6, 4), [
          { kind: INCA_SLINGER, count: 5, tag: 'hueste' },
          { kind: SOLDIER, count: 16, tag: 'hueste' },
        ]),
        {
          type: 'wave',
          owner: 1,
          quiet: true,
          pos: at(P.vadoNorte, 0, -16),
          radius: 5,
          objective: 'position',
          units: [
            { kind: INCA_WARRIOR, count: 1, tag: 'quizu_yupanqui' },
            { kind: INCA_WARRIOR, count: 9, tag: 'capitan' },
            { kind: INCA_WARRIOR, count: 11, tag: 'guardia' },
          ],
        },
        ...['quizu_yupanqui', 'capitan', 'guardia'].map((tag) => walk(1, tag, at(P.esquina, 0, -4), 2.1)),
        look(P.vadoSur, 60),
        shout(QUIZU, '—Hoy entro en ese pueblo. Quien venga conmigo, ha de saber que si yo muero, mueren todos.', 6),
        say(PIZARRO, '—Nadie se mueva. Dejad que entren.', 4),
        open('a5_ahora'),
        open('a5_quizu'),
      ],
    },
    {
      id: 't_honderos',
      condition: done('a5_viene'),
      unlessAny: ['a4_cumbre'],
      effects: [
        column(at(P.vadoNorte, -4, -12), at(P.esquina, -4, 0), [{ kind: INCA_SLINGER, count: 6, tag: 'hueste' }]),
      ],
    },
    {
      id: 't_dentro',
      condition: { type: 'unit_near', entityTag: 'quizu_yupanqui', pos: at(P.calle, 0, 2), radius: 9 },
      requiresAll: ['a5_viene'],
      effects: [close('a5_dentro'), beat('a5_tarde')],
    },
    {
      id: 't_en_la_plaza',
      condition: done('a5_tarde'),
      unlessAny: ['a5_ahora'],
      effects: [
        beat('a5_ordena'),
        column(at(P.vadoNorte, 0, -10), at(P.plaza), [
          { kind: SOLDIER, count: 8, tag: 'hueste' },
          { kind: INCA_WARRIOR, count: 6, tag: 'hueste' },
        ]),
        shout(AGUERO, '—¡Están en la plaza! ¿A qué esperamos?', 4),
      ],
    },
    {
      // They do not wait at the corner: whoever does nothing loses the city.
      id: 't_no_paran',
      condition: done('a5_tarde'),
      unlessAny: ['a5_quizu'],
      repeat: true,
      cooldown: 24,
      maxFires: 3,
      effects: [
        walk(1, 'guardia', at(P.plaza)),
        column(at(P.vadoNorte, 0, -10), at(P.plaza), [
          { kind: SOLDIER, count: 7, tag: 'hueste' },
          { kind: INCA_WARRIOR, count: 4, tag: 'hueste' },
        ]),
      ],
    },
    {
      id: 't_ordena',
      condition: done('a5_ordena'),
      unlessAny: ['a5_ahora'],
      effects: [close('a5_ahora'), beat('a5_caida')],
    },
    {
      id: 't_a_caballo',
      condition: done('a5_ahora'),
      effects: [shout(PIZARRO, '—¡Ahora! ¡Santiago!', 4), beat('a5_huaylas')],
    },
    {
      id: 't_a_tiempo',
      condition: done('a5_ahora'),
      requiresAll: ['a5_dentro'],
      unlessAny: ['a5_tarde'],
      effects: [
        { type: 'strike', pos: at(P.calle, 0, 6), radius: 30, damage: 40, quiet: true },
        tell('La caballería sale por los dos lados. En la calle no hay sitio para rehacer las filas.', 6),
      ],
    },
    {
      id: 't_pronto',
      condition: done('a5_ahora'),
      unlessAny: ['a5_dentro'],
      effects: [
        ...['quizu_yupanqui', 'capitan', 'guardia'].map((tag) => walk(1, tag, at(P.vadoNorte, 0, -14), 3)),
        tell('Los de Quizu ven los caballos antes de entrar y vuelven a cruzar el río. Regresarán con más gente.', 6),
        beat('a5_regreso'),
      ],
    },
    {
      id: 't_regresa',
      condition: done('a5_regreso'),
      unlessAny: ['a5_quizu'],
      effects: [
        beat('a5_caida'),
        ...['quizu_yupanqui', 'capitan', 'guardia'].map((tag) => walk(1, tag, at(P.esquina, 0, -4), 2.4)),
        column(at(P.vadoNorte, 0, -10), at(P.plaza), [
          { kind: SOLDIER, count: 18, tag: 'hueste' },
          { kind: INCA_WARRIOR, count: 14, tag: 'hueste' },
          { kind: INCA_SLINGER, count: 9, tag: 'hueste' },
        ]),
      ],
    },
    {
      id: 't_ayuda_huaylas',
      condition: done('a5_huaylas'),
      effects: [
        join(at(P.huaylas), [{ kind: INCA_WARRIOR, count: 10, tag: 'huaylas' }], 5),
        walk(0, 'huaylas', at(P.vadoNorte)),
        tell('Por el norte llegan guerreros de Huaylas, el pueblo de la familia de Inés, la compañera de Pizarro.', 7),
      ],
    },
    {
      id: 't_muere_quizu',
      condition: done('a5_quizu'),
      effects: [
        close('a5_fin'),
        close('a5_ahora'),
        ...['hueste', 'capitan', 'guardia'].map((tag) => flee(1, tag, at(P.cristobal))),
        post(
          at(P.reparo, 0, -5),
          [
            { kind: SOLDIER, count: 5, tag: 'cerro' },
            { kind: INCA_SLINGER, count: 3, tag: 'cerro' },
          ],
          4,
        ),
        tell('Quizu Yupanqui cae de una lanzada en la calle, junto a sus andas. Mueren con él sus capitanes.', 7),
        say(LERMA, '—¡Se van al cerro! ¡Tras ellos!', 4),
        open('a5_persigue'),
        beat('a5_huyen'),
      ],
    },
    {
      id: 't_huyen',
      condition: done('a5_huyen'),
      unlessAny: ['a5_persigue'],
      effects: [close('a5_persigue', 'fail'), beat('a5_paz')],
    },
    { id: 't_al_pie', condition: done('a5_persigue'), effects: [beat('a5_paz')] },
    {
      id: 't_paz',
      condition: opened('a5_paz'),
      effects: [
        ...['hueste', 'capitan', 'guardia', 'cerro'].map((tag) => flee(1, tag, at(P.cristobal, 0, -20))),
        look(P.plaza, 74),
        say(PIZARRO, '—Lima está a salvo. Del Cusco seguimos sin noticias.', 6),
      ],
    },
    {
      id: 't_ciudad_tomada',
      condition: done('a5_caida'),
      unlessAny: ['a5_quizu'],
      effects: [{ type: 'defeat', text: LOST }],
    },
    {
      id: 't_deshecho_5',
      condition: { type: 'army_below', count: 5 },
      requiresAll: ['a4_fin'],
      unlessAny: ['a5_fin'],
      effects: [
        {
          type: 'defeat',
          text: LOST,
        },
      ],
    },
  ],
};
