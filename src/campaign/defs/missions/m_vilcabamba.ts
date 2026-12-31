import { Era, CivId, HistoricalPeriod, UnitKind } from '../../../core/types';
import type { EnvironmentEventId } from '../../../core/environment';
import { VILCABAMBA1572_HEIGHTFIELD } from '../../../model/defs/vilcabamba1572Heightmap';
import {
  VILCABAMBA_1572_ACEQUIAS,
  VILCABAMBA_1572_PLACES,
  VILCABAMBA_1572_ROAD,
  VILCABAMBA_1572_SIZE,
} from '../../../model/defs/vilcabamba1572Valley';
import {
  VILCABAMBA_1572_BOULDERS,
  VILCABAMBA_1572_FIRES,
  VILCABAMBA_1572_QUARTERS,
  VILCABAMBA_1572_SCENERY,
} from '../../../model/defs/vilcabamba1572Works';
import type { MissionDef, MissionGrove, MissionPoint, ObjectiveDef, TriggerDef, TriggerEffect } from '../../types';

// El último Inca in five acts, May to the end of the pursuit, 1572. Documented (Murúa, chapters 79 to 85): the stakes and
// snares of Cuyauchaca and the fight with Loyola; the split rock crossed on all fours under arrows and stones, and the
// two light guns; Puma Inga, who gave the plan of Huayna Pucará away; the hundred and fifty men who climbed over the
// ridge; the false alarm at Machu Pucará; the city found empty and smoking; the flight down the river, the Inca waiting
// for his wife, and their capture by a fire at night.
// The game's own: where the traps go, that delaying the column won hours for the people, holding the fort or leaving it,
// the order and the loads of the last night, the stages of the flight, and every number (docs/historia/campanas/vilcabamba.md).
type Place = { readonly x: number; readonly z: number };
type Troops = { kind: UnitKind; count: number; tag?: string }[];
const P = VILCABAMBA_1572_PLACES;
const at = (p: Place, dx = 0, dz = 0): MissionPoint => ({ dx: p.x + dx, dz: p.z + dz });
const spot = (p: Place, dx = 0, dz = 0): Place => ({ x: p.x + dx, z: p.z + dz });
const norm = (p: Place) => ({ x: p.x / VILCABAMBA_1572_SIZE, z: p.z / VILCABAMBA_1572_SIZE });

const { INCA_SLINGER, INCA_WARRIOR, MUSKETEER, SOLDIER, WORKER } = UnitKind;

const CURI = 'Curi Paucar';
const COLLA = 'Colla Topa';
const INCA = 'Túpac Amaru I';
const LOYOLA = 'Martín García de Loyola';
const PUMA = 'Puma Inga';
const HUALPA = 'Hualpa Yupanqui';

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
/** Every man of the player goes there: the army changes ground between two acts. */
const march = (pos: MissionPoint): TriggerEffect => ({ type: 'withdraw', owner: 0, pos });
const flee = (entityTag: string, pos: MissionPoint): TriggerEffect => ({
  type: 'withdraw',
  owner: 1,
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
/** `press` keeps a body on its target; one that `walk` sends on goes without, or it would lose its morale with the press. */
const column = (spawn: MissionPoint, target: MissionPoint, units: Troops, press = true): TriggerEffect => ({
  type: 'wave',
  owner: 1,
  units,
  pos: target,
  spawn,
  target,
  formation: 'line',
  press,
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
/** Porters at work on the loads. */
const load = (id: string, pos: MissionPoint, title: string, reward: string) =>
  ({
    id,
    kind: 'hold',
    pos,
    radius: 8,
    time: 14,
    minUnits: 4,
    unitKind: WORKER,
    keepsTime: true,
    hidden: true,
    optional: true,
    title,
    reward,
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
const mark = (id: string): ObjectiveDef => wait(id, 0, 'El último Inca');
const word = (
  id: string,
  title: string,
  label: string,
  hint: string,
  { group, reward }: { group?: string; reward?: string },
): ObjectiveDef => ({
  id,
  kind: 'signal',
  hidden: true,
  title,
  call: { label, hint },
  ...(group ? { group } : { optional: true, reward }),
});

/** Where the stakes and snares can go: the three trails and the clearing they come out at. */
const TRAPS = [
  { id: 'a1_norte', place: P.sendaNorte, name: 'la senda del norte' },
  { id: 'a1_medio', place: P.sendaMedio, name: 'la senda del medio' },
  { id: 'a1_sur', place: P.sendaSur, name: 'la senda del sur' },
  { id: 'a1_claro', place: spot(P.bosque, -14, 0), name: 'el claro' },
] as const;
/** The three bodies Loyola splits his five hundred allies into. */
const BODIES = [
  { tag: 'aliados_norte', from: spot(P.entrada, 8, -10), by: P.sendaNorte },
  { tag: 'aliados_medio', from: spot(P.entrada, 6, 0), by: P.sendaMedio },
  { tag: 'aliados_sur', from: spot(P.entrada, 8, 12), by: P.sendaSur },
] as const;

/** The companies that cross the split rock one behind the other, and the moment each is on it. */
const CROSSINGS = [1, 2, 3].map((n) => ({
  n,
  tag: `columna_${n}`,
  call: `a2_suelta_${n}`,
  on: `a2_encima_${n}`,
  past: `a2_pasa_${n}`,
  hit: `a2_golpe_${n}`,
  next: `a2_sigue_${n}`,
}));

/** Each stretch the fort is held. */
const STRETCHES = [1, 2, 3].map((n) => ({ n, id: `a3_tramo_${n}` }));

/** Two families in each quarter; they set out once someone knocks at their door. */
const FAMILIES = VILCABAMBA_1572_QUARTERS.flatMap((q, i) =>
  [0, 1].map((half) => ({
    tag: `familia_${i * 2 + half + 1}`,
    out: `a4_sale_${i * 2 + half + 1}`,
    call: `a4_avisa_${q.id}`,
    at: spot(q, half ? 5 : -5, -10),
  })),
);
const NEEDED = 4;
/** Every way of having `NEEDED` of the families out. */
const ENOUGH = FAMILIES.map((_, i) => i)
  .flatMap((a, i, all) =>
    all
      .slice(i + 1)
      .flatMap((b, j, rest) =>
        rest.slice(j + 1).flatMap((c, k, tail) => tail.slice(k + 1).map((d) => [a, b, c, d] as const)),
      ),
  )
  .map((set) => set.map((i) => FAMILIES[i]!.out));

/** What the porters of the court go for first. */
const FIRST = [
  {
    id: 'a4_primero_gente',
    call: { label: 'La gente', hint: 'Los cargadores avisan ya al barrio del este y sus familias salen enseguida.' },
    title: 'Acto IV · Primero la gente',
  },
  {
    id: 'a4_primero_comida',
    call: {
      label: 'La comida',
      hint: 'Los cargadores van a los depósitos. Con maíz, los heridos se recuperan en la huida.',
    },
    title: 'Acto IV · Primero la comida',
  },
  {
    id: 'a4_primero_idolo',
    call: {
      label: 'El ídolo del Sol',
      hint: 'Los cargadores van a la casa del Sol. Sus guardianes os seguirán en la huida.',
    },
    title: 'Acto IV · Primero el ídolo del Sol',
  },
] as const;
const FRONT_STORES = spot(P.depositos, 0, 7);
const FRONT_SUN = spot(P.casaSol, 0, 11);

const LOADS = [
  {
    id: 'a5_dejar',
    other: 'a5_conservar',
    title: 'Acto V · Deja las cargas',
    call: { label: 'Dejadlas', hint: 'Iréis más rápido, y los soldados se detendrán a recogerlas en el bohío.' },
  },
  {
    id: 'a5_conservar',
    other: 'a5_dejar',
    title: 'Acto V · Conserva las cargas',
    call: { label: 'Que sigan', hint: 'Ropa y comida para las familias del monte. Iréis más despacio.' },
  },
] as const;
/** The Inca's own road: he goes ahead, his wife catches up, and only then do they go on. */
const STAGES = [
  { id: 'a5_playa', place: P.playa, name: 'la playa del río' },
  { id: 'a5_bohio', place: P.puertaBohio, name: 'el bohío de los manaríes' },
  { id: 'a5_tramo', place: P.ultimoTramo, name: 'el último recodo' },
].map((s) => ({ ...s, wife: `${s.id}_ella` }));

const SPANIARDS: Troops = [
  { kind: SOLDIER, count: 4, tag: 'loyola_gente' },
  { kind: MUSKETEER, count: 2, tag: 'loyola_gente' },
];

const GROVES: readonly MissionGrove[] = (
  [
    // x, z, half-width, half-depth, trees, species
    [44, 36, 26, 6, 48, 'frond'],
    [46, 58, 24, 6, 46, 'broad'],
    [98, 33, 18, 7, 36, 'broad'],
    [104, 36, 8, 4, 14, 'frond'],
    [98, 64, 18, 6, 36, 'broad'],
    [106, 61, 8, 4, 14, 'frond'],
    [70, 12, 66, 10, 72, 'broad'],
    [72, 80, 66, 11, 84, 'broad'],
    [136, 30, 14, 9, 28, 'frond'],
    [138, 68, 14, 8, 28, 'broad'],
    [150, 104, 40, 24, 60, 'broad'],
    [60, 130, 44, 28, 64, 'broad'],
    [28, 178, 22, 14, 34, 'frond'],
    [250, 18, 34, 12, 28, 'broad'],
    [306, 40, 12, 22, 20, 'broad'],
    [312, 116, 5, 34, 26, 'frond'],
    [200, 132, 26, 26, 36, 'broad'],
    [206, 176, 18, 10, 18, 'frond'],
    [284, 220, 28, 36, 44, 'broad'],
    [84, 224, 10, 18, 24, 'broad'],
    [94, 206, 8, 8, 10, 'frond'],
    [150, 250, 40, 6, 40, 'frond'],
    [64, 240, 24, 14, 40, 'broad'],
    [120, 254, 16, 5, 14, 'broad'],
    [160, 304, 120, 9, 84, 'broad'],
    [276, 296, 34, 16, 24, 'broad'],
    [9, 222, 6, 30, 34, 'broad'],
    [42, 214, 8, 20, 36, 'frond'],
    [24, 198, 14, 6, 22, 'broad'],
    [20, 244, 8, 8, 10, 'frond'],
  ] as const
).map(([x, z, rx, rz, count, variant]) => ({
  x: x / VILCABAMBA_1572_SIZE,
  z: z / VILCABAMBA_1572_SIZE,
  rx: rx / VILCABAMBA_1572_SIZE,
  rz: rz / VILCABAMBA_1572_SIZE,
  count,
  variant,
}));

export const mVilcabamba: MissionDef = {
  id: 'm_vilcabamba',
  commanders: ['tupac_amaru_i', 'curi_paucar'],
  title: 'El último Inca',
  subtitle: 'Vilcabamba · 1572',
  history:
    'En 1571 muere Titu Cusi y le sucede su hermano Túpac Amaru en Vilcabamba, el último lugar donde gobierna un Inca. A comienzos de 1572 los suyos matan a Atilano de Anaya, enviado del virrey, y Francisco de Toledo declara la guerra. En mayo entra por la selva Martín Hurtado de Arbieto con unos 250 españoles, mestizos del Cusco y dos mil aliados andinos y cañaris.',
  victory:
    'La gente de Vilcabamba está en el monte y la ciudad que encuentran los soldados está vacía y humeante. A Túpac Amaru lo prenden semanas después, junto a una hoguera, con su mujer a punto de dar a luz. En el Cusco un juicio de pocos días lo condena, y el 24 de septiembre de 1572 es ejecutado en la plaza ante una multitud que llora.',
  defeat: 'La columna alcanza a la gente de Vilcabamba antes de que llegue al monte.',
  outcome: 'retirada',
  period: HistoricalPeriod.VICEROYALTY,
  periodNote: 'La misión va de mayo de 1572 al final de la persecución',
  narrator: 'Vilcabamba',
  playerCiv: CivId.INCA,
  enemyCiv: CivId.HUESTE_INDIANA,
  playerName: 'Gente de Vilcabamba',
  enemyName: 'Expedición de Toledo',
  region: 'amazon',
  map: { seed: 1572, type: 'jungle', size: VILCABAMBA_1572_SIZE },
  layout: {
    labels: [
      { text: 'Cuyauchaca', ...norm(spot(P.bosque, -8, -14)), kind: 'region' },
      { text: 'Chuquillusca', ...norm(spot(P.pena, 0, 6)), kind: 'region' },
      { text: 'Huayna Pucará', ...norm(P.fuerte), kind: 'region' },
      { text: 'Machu Pucará', ...norm(P.machuPucara), kind: 'region' },
      { text: 'Marcanay', ...norm(P.marcanay), kind: 'region' },
      { text: 'Vilcabamba', ...norm(P.plaza), kind: 'settlement' },
      { text: 'Río de los manaríes', x: 128 / 320, z: 282 / 320, kind: 'water' },
    ],
    base: norm(P.bosque),
    opening: norm(P.bosque),
    enemyBase: norm(P.entrada),
    discoveries: [{ heritageId: 'vilcabamba_casa_inca' }],
    site: {
      id: 'vilcabamba_site',
      y: 6,
      hideModel: true,
      heightField: VILCABAMBA1572_HEIGHTFIELD,
      focus: norm(P.plaza),
      keepout: [
        { ...norm(P.plaza), rx: 0.15, rz: 0.14 },
        { ...norm(P.marcanay), rx: 0.1, rz: 0.07 },
        { ...norm(P.bohio), rx: 0.08, rz: 0.06 },
        ...[
          P.sendaNorte,
          P.sendaMedio,
          P.sendaSur,
          P.bosque,
          P.salidaBosque,
          P.antePena,
          P.pena,
          P.balcon,
          P.trasPena,
          P.curva,
          P.cuchilla,
          P.alto,
          P.fuerte,
          P.puertaFuerte,
          P.otraOrilla,
          P.machuPucara,
          P.monteNorte,
          P.monteOeste,
          P.embarcadero,
          P.playa,
          P.ultimoTramo,
          P.claro,
        ].map((p) => ({ ...norm(p), rx: 0.035, rz: 0.035 })),
      ],
    },
    groves: GROVES,
    scenery: VILCABAMBA_1572_SCENERY,
    roads: [
      // It comes in from outside the map.
      { from: { dx: 0, dz: P.entrada.z }, to: at(P.entrada), width: 2.5 },
      { from: at(P.entrada), to: at(P.sendaMedio), width: 2.5 },
      { from: at(P.sendaMedio), to: at(P.bosque), width: 2.5 },
      { from: at(P.bosque), to: at(P.antePena), width: 2.5 },
      ...VILCABAMBA_1572_ROAD.slice(1).map(([x, z], i) => ({
        from: { dx: VILCABAMBA_1572_ROAD[i]![0], dz: VILCABAMBA_1572_ROAD[i]![1] },
        to: { dx: x, dz: z },
        width: 2.5,
      })),
      { from: at(P.machuPucara), to: at(P.marcanay), width: 3 },
      { from: at(P.marcanay, 0, -6), to: at(P.entradaCiudad), width: 3 },
      { from: at(P.entradaCiudad), to: at(P.salidaOeste), width: 3 },
      { from: at(P.salidaOeste), to: at(P.monteOeste), width: 2.5 },
      { from: at(P.casaInca, -13, 18), to: at(P.salidaNorte), width: 2.5 },
      { from: at(P.salidaNorte), to: at(P.monteNorte), width: 2.5 },
    ].map((road) => ({ ...road, trail: true })),
  },
  mapOverrides: {
    culturalLandscape: null,
    resources: { tree: 0, mine: 0, well: 0, berry: 0, hunt: 0, fishing: 0, scatter: 0 },
    vegetation: { groundCoverWeights: { fern: 2.4, grass: 1.2, pebble: 0.25, gravel: 0.2 } },
  },
  atmosphere: {
    fogDensity: 0.0014,
    sunWarmth: 0.9,
    skyTint: '#cfdcd4',
    naturalLight: { bounce: '#6f7650', ground: { trodden: '#80694a', tilled: '#5f4c35' } },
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
      { kind: INCA_WARRIOR, dx: 0, dz: 0, count: 1, tag: 'curi_paucar' },
      { kind: INCA_WARRIOR, dx: 2, dz: 3, count: 1, tag: 'colla_topa' },
      { kind: INCA_WARRIOR, dx: -4, dz: 2, count: 12 },
      { kind: INCA_SLINGER, dx: 6, dz: 0, count: 8 },
    ],
  },
  enemy: { active: true, difficulty: 'normal', aggression: 0.8, economy: false, attacks: false, scripted: true },
  tutorial: true,
  modelMission: true,
  epilogueImage: 'media/vilcabamba/intro-epilogo.webp',
  introStyle: 'cinema',
  intro: [
    {
      kicker: 'Vilcabamba · 1572',
      title: 'El último lugar del Inca',
      text: 'Hace treinta y cinco años que Manco Inca se retiró a esta selva, y su linaje sigue gobernando aquí. La ciudad imita la traza del Cusco. Tiene casa del Sol, y maíz tres veces al año. El virrey Toledo ha decidido acabar con ella.',
      seconds: 16,
      source: 'docs/historia/campanas/vilcabamba.md',
      image: 'media/vilcabamba/cine-ciudad.webp',
      motion: 'push',
    },
    {
      kicker: 'Mayo y junio',
      title: 'Un solo camino',
      text: 'La expedición tiene que cruzar el bosque de Cuyauchaca, pasar a gatas la peña rajada y seguir la media luna bajo Huayna Pucará. En cada paso puedes hacerle perder horas.',
      seconds: 16,
      source: 'docs/historia/campanas/vilcabamba.md',
      map: {
        view: { x: 0, z: 0, size: 320 },
        marks: [
          { x: P.bosque.x, z: P.bosque.z - 8, label: 'Cuyauchaca', side: 'enemy', delay: 1.4 },
          { x: P.pena.x, z: P.pena.z - 8, label: 'La peña rajada', side: 'enemy', delay: 2.4 },
          { x: P.fuerte.x, z: P.fuerte.z, label: 'Huayna Pucará', side: 'place', delay: 3.2 },
          { x: P.plaza.x, z: P.plaza.z + 8, label: 'Vilcabamba', side: 'place' },
        ],
        routes: [
          {
            side: 'enemy',
            label: 'Hurtado de Arbieto',
            points: [P.entrada, P.bosque, P.antePena, P.pena, P.trasPena, P.curva, P.machuPucara, P.entradaCiudad].map(
              ({ x, z }) => ({ x, z }),
            ),
            delay: 1,
            draw: 4,
          },
          {
            side: 'player',
            label: 'Río abajo',
            dashed: true,
            points: [P.embarcadero, P.playa, P.puertaBohio, P.ultimoTramo].map(({ x, z }) => ({ x, z })),
            delay: 6,
            draw: 2.4,
          },
        ],
      },
    },
    {
      kicker: 'Tu mando',
      title: 'Ganar tiempo',
      text: 'No puedes vencer a la columna. Cada retraso te dará más tiempo la última noche para sacar de la ciudad a las familias. Nadie vendrá a reemplazar a los que caigan.',
      seconds: 13,
      source: 'docs/historia/campanas/vilcabamba.md',
      image: 'media/vilcabamba/cine-fuerte.webp',
      motion: 'pan-left',
    },
  ],
  allowedUnits: [],
  allowedBuildings: [],
  allowedTechs: [],
  unitNames: {
    [INCA_WARRIOR]: 'Guerrero de Vilcabamba',
    [INCA_SLINGER]: 'Hondero',
    [WORKER]: 'Gente de Vilcabamba',
  },
  unitDescriptions: {
    [WORKER]: 'Hombres y mujeres de la ciudad. No pelean: hay que sacarlos de allí.',
  },
  commanderRoles: { tupac_amaru_i: 'Inca de Vilcabamba', curi_paucar: 'Capitán de los yauyos' },
  tagNames: {
    colla_topa: COLLA,
    paucar_unya: 'Paucar Unya',
    puma_inga: PUMA,
    hualpa_yupanqui: HUALPA,
    esposa: 'Esposa del Inca',
    ispaca: 'Ispaca',
    gigante: 'Guerrero de Vilcabamba',
    guarnicion: 'Guarnición del fuerte',
    flecheros: 'Flechero de la selva',
    manaries: 'Manarí',
    guardianes: 'Guardián del Sol',
    cargadores: 'Cargador de la corte',
    cargas: 'Cargador de la corte',
    rezagados: 'Últimas familias',
    ...Object.fromEntries(FAMILIES.map((f) => [f.tag, 'Familia de Vilcabamba'])),
    garcia_loyola: LOYOLA,
    ...Object.fromEntries([...BODIES, ...CROSSINGS].map((b) => [b.tag, 'Aliado de la expedición'])),
    canaris: 'Cañari',
    asalto: 'Soldado de Arbieto',
    campo: 'Soldado de Arbieto',
    loyola_gente: 'Soldado de Loyola',
    captores: 'Soldado de Loyola',
  },
  // All of them were taken alive, weeks later; no one falls in the fights told here.
  fates: {
    curi_paucar: 'wounded',
    colla_topa: 'wounded',
    paucar_unya: 'wounded',
    garcia_loyola: 'wounded',
    tupac_amaru_i: 'untouchable',
    esposa: 'untouchable',
    hualpa_yupanqui: 'untouchable',
  },
  bystanders: [
    { tag: 'puma_inga' },
    { tag: 'esposa' },
    { tag: 'hualpa_yupanqui' },
    { tag: 'ispaca' },
    { tag: 'manaries' },
    { tag: 'cargas' },
    { tag: 'captores' },
    ...FAMILIES.map((f) => ({ tag: f.tag, until: f.call })),
  ],
  covers: [spot(P.bosque, -8, -12), spot(P.bosque, -6, 13)].map((p) => ({
    pos: at(p),
    radius: 11,
    spot: 4,
    from: 'a1_listo',
    until: 'a1_ahora',
  })),
  lookouts: [
    { pos: at(P.sendaMedio), radius: 62, from: 400, opens: 'a1_listo', closes: 'a1_fin' },
    { pos: at(P.pena), radius: 50, from: 400, opens: 'a1_fin', closes: 'a2_fin' },
    { pos: at(P.curva, -8, 0), radius: 48, from: 400, opens: 'a2_fin', closes: 'a3_fin' },
    { pos: at(P.alto), radius: 44, from: 400, opens: 'a3_delacion', closes: 'a3_fin' },
    { pos: at(P.plaza), radius: 90, from: 400, opens: 'a3_fin', closes: 'a4_fin' },
    { pos: at(P.machuPucara), radius: 30, from: 400, opens: 'a3_fin', closes: 'a4_fin' },
    { pos: at(P.playa, -10, -4), radius: 80, from: 400, opens: 'a4_fin', closes: 'a5_fin' },
    { pos: at(P.claro, 8, 2), radius: 24, from: 400, opens: 'a5_tramo', closes: 'a5_fin' },
  ],
  fires: [
    ...VILCABAMBA_1572_FIRES.depositos.map((f) => ({ objectiveId: 'a4_quema_depositos', ...f, until: 'a4_fin' })),
    ...VILCABAMBA_1572_FIRES.casaSol.map((f) => ({ objectiveId: 'a4_quema_sol', ...f, until: 'a4_fin' })),
    { objectiveId: 'a5_noche', pos: at(P.claro, 0, -2), count: 2, height: 0.3 },
    { objectiveId: 'a3_fin', pos: at(P.machuPucara, 6, 2), count: 2, height: 0.3, until: 'a4_fin' },
  ],
  markers: [
    ...VILCABAMBA_1572_ACEQUIAS.map((path) => ({ kind: 'brook' as const, path, width: 1.4 })),
    {
      kind: 'sown',
      plots: [
        ...[204, 216, 228].flatMap((z) => [190].map((x) => ({ x, z, w: 10, d: 9, yaw: 0 }))),
        ...[172, 184].map((z) => ({ x: 188, z, w: 12, d: 9, yaw: 0.05 })),
        ...[116, 134, 152].map((x) => ({ x, z: 238, w: 15, d: 8, yaw: 0 })),
      ],
    },
    ...TRAPS.map((t) => ({
      kind: 'stakes' as const,
      at: [-4, -2, 0, 2, 4].flatMap((dz) => [spot(t.place, dz % 4 === 0 ? 0 : 2.2, dz)]),
      yaw: -Math.PI / 2,
      from: t.id,
      until: 'a1_fin',
    })),
    { kind: 'hanging_bridge', a: { ...P.puenteOeste }, b: { ...P.puenteEste } },
    {
      kind: 'camp',
      at: [spot(P.machuPucara, 4, 6), spot(P.machuPucara, 10, -2)],
      cloth: true,
      from: 'a3_fin',
      until: 'a4_fin',
    },
  ],
  objectives: [
    ...[
      'a1_listo',
      'a1_dentro',
      'a1_fin',
      'a2_fin',
      'a3_delacion',
      'a3_fin',
      'a4_fin',
      'a4_pocos',
      'a5_salvos',
      'a5_noche',
      'a5_fin',
      ...CROSSINGS.flatMap((c) => [c.on, c.past, c.hit]),
      ...FAMILIES.map((f) => f.out),
    ].map(mark),
    // --- Act I: the forest ---
    ...TRAPS.map((t): ObjectiveDef => ({
      ...stand(t.id, at(t.place), 7, 5, 15, `Acto I · Siembra púas y lazos en ${t.name}: 5 hombres`),
      optional: true,
      reward: 'Hieren a los que pasen por allí',
    })),
    { ...wait('a1_vienen', 58, 'Acto I · La vanguardia de Loyola entra en el bosque'), countdown: 'always' },
    word(
      'a1_ahora',
      'Acto I · Ataca cuando estén en el claro',
      '¡A ellos!',
      'Con los tres grupos ya entre los árboles, el golpe será mayor. Si te descubren antes, se pierde la sorpresa.',
      { reward: 'Con todos en el claro, el golpe es mayor' },
    ),
    wait('a1_descubren', 46, 'Acto I · Os han visto'),
    wait('a1_gigante', 12, 'Acto I · Cuerpo a cuerpo'),
    {
      ...stand('a1_tramo_1', at(P.bosque), 28, 5, 24, 'Acto I · Aguanta en el bosque: 5 hombres'),
      optional: true,
      reward: '15 segundos más la última noche',
    },
    {
      ...stand('a1_tramo_2', at(P.bosque), 28, 5, 26, 'Acto I · Sigue aguantando, si puedes: 5 hombres'),
      optional: true,
      reward: '15 segundos más la última noche',
    },
    word(
      'a1_retirada',
      'Acto I · Retírate cuando te convenga',
      'Al monte',
      'Cada tramo aguantado da tiempo a la ciudad, pero llegan más arcabuces. Los hombres que pierdas te faltarán después.',
      { reward: 'Los que salgan vivos pelearán en la peña' },
    ),
    wait('a1_tarde', 88, 'Acto I · Las tres de la tarde'),
    wait('a1_marcha', 14, 'Acto I · Camino de la peña'),
    // --- Act II: the split rock ---
    {
      ...stand('a2_sube', at(P.balcon), 9, 5, 7, 'Acto II · Sube al balcón sobre la peña y junta piedras: 5 hombres'),
      optional: true,
      reward: 'Podrás soltarlas sobre la columna',
    },
    wait('a2_empieza', 40, 'Acto II · La columna empieza a cruzar'),
    ...CROSSINGS.map((c): ObjectiveDef => ({
      ...word(
        c.call,
        'Acto II · Suelta las piedras cuando estén sobre la peña',
        'Soltad las piedras',
        'Cruzan despacio y de la mano. Si aciertas, ganas 12 segundos para la última noche.',
        { reward: '12 segundos más la última noche' },
      ),
    })),
    ...CROSSINGS.map((c) => wait(c.next, 9, 'Acto II · Viene otra compañía')),
    {
      id: 'a2_canaris',
      kind: 'destroy',
      entityTag: 'canaris',
      routCounts: true,
      hidden: true,
      optional: true,
      title: 'Acto II · Rechaza a los cañaris que suben solos',
      reward: '10 segundos más la última noche',
    },
    word(
      'a2_basta',
      'Acto II · Deja el balcón si te cuesta demasiada gente',
      'Dejad el balcón',
      'Guardas a tus hombres para el fuerte, pero el resto de la columna cruza sin estorbos.',
      { reward: 'Guardas a tu gente para el fuerte' },
    ),
    wait('a2_reposo', 13, 'Acto II · La columna ha pasado'),
    // --- Act III: Huayna Pucará ---
    {
      ...stand('a3_galgas', at(P.cuchilla), 12, 6, 6, 'Acto III · Ocupa la cuchilla junto a las galgas: 6 hombres'),
      optional: true,
      reward: 'Las palancas quedan listas',
    },
    wait('a3_calma', 34, 'Acto III · La columna no avanza'),
    word(
      'a3_soltar',
      'Acto III · Suelta las galgas, si quieres',
      'Soltad las galgas',
      'La columna no está debajo. Cortarás el camino un rato y ellos tampoco podrán usarlas: 10 segundos más la última noche.',
      { reward: '10 segundos más la última noche' },
    ),
    word(
      'a3_resistir',
      'Acto III · Resiste en el fuerte',
      'Al fuerte',
      'Cada tramo que aguantes da 15 segundos a la ciudad. Tienen artillería, y perderás gente.',
      { group: 'fuerte' },
    ),
    word(
      'a3_salvar',
      'Acto III · Salva a la guarnición',
      'Todos a la ciudad',
      'Llegas con más hombres a la última noche, y te ayudarán en la huida.',
      { group: 'fuerte' },
    ),
    wait('a3_duda', 20, 'Acto III · Hay que decidir'),
    ...STRETCHES.map((s): ObjectiveDef => ({
      ...stand(s.id, at(P.fuerte), 12, 5, 20, `Acto III · Aguanta en el fuerte, tramo ${s.n} de 3: 5 hombres`),
      optional: true,
      reward: '15 segundos más la última noche',
    })),
    word(
      'a3_basta',
      'Acto III · Sal del fuerte cuando te convenga',
      'Dejad el fuerte',
      'Baja con los que queden antes de que los rodeen.',
      { reward: 'Los que bajen ayudarán en la ciudad' },
    ),
    wait('a3_cae', 100, 'Acto III · El fuerte está perdido'),
    {
      id: 'a3_baja',
      kind: 'reach',
      entityTag: 'curi_paucar',
      pos: at(P.machuPucara, -4, 0),
      radius: 13,
      hidden: true,
      title: 'Acto III · Baja con Curi Paucar a Machu Pucará',
    },
    wait('a3_nadie', 60, 'Acto III · Llegan como pueden'),
    // --- Act IV: the last night ---
    {
      ...wait('a4_noche', 80, 'Acto IV · La columna llegará a la ciudad'),
      countdown: 'always',
      moreTime: [
        { id: 'a1_tramo_1', seconds: 15 },
        { id: 'a1_tramo_2', seconds: 15 },
        ...CROSSINGS.map((c) => ({ id: c.hit, seconds: 12 })),
        { id: 'a2_canaris', seconds: 10 },
        { id: 'a3_soltar', seconds: 10 },
        ...STRETCHES.map((s) => ({ id: s.id, seconds: 15 })),
        { id: 'a4_rebato', seconds: 30 },
      ],
    },
    ...FIRST.map((f): ObjectiveDef => ({
      id: f.id,
      kind: 'signal',
      group: 'primero',
      hidden: true,
      title: f.title,
      call: f.call,
    })),
    wait('a4_duda', 14, 'Acto IV · No hay tiempo'),
    ...VILCABAMBA_1572_QUARTERS.map((q, i): ObjectiveDef => ({
      id: `a4_avisa_${q.id}`,
      kind: 'reach',
      pos: at(q, 0, -9),
      radius: 7,
      hidden: true,
      optional: true,
      title: `Acto IV · Avisa a las familias del barrio ${['del oeste', 'del sur', 'del este'][i]}`,
      reward: 'Dos familias salen hacia el monte',
    })),
    {
      ...wait('a4_gente', 9999, `Acto IV · Lleva al monte a ${NEEDED} familias: por el oeste o por el norte`),
      tracked: true,
      optional: false,
    },
    load(
      'a4_comida',
      at(FRONT_STORES),
      'Acto IV · Carga el maíz de los depósitos: 4 personas',
      'Curará a los heridos en la huida',
    ),
    load(
      'a4_idolo',
      at(FRONT_SUN),
      'Acto IV · Saca el ídolo de la casa del Sol: 4 personas',
      'Cinco guardianes más en la huida',
    ),
    {
      ...stand('a4_quema_depositos', at(FRONT_STORES), 9, 2, 5, 'Acto IV · Quema los depósitos: 2 hombres'),
      optional: true,
      reward: 'Loyola tardará más en salir detrás de vosotros',
    },
    {
      ...stand('a4_quema_sol', at(FRONT_SUN), 9, 2, 5, 'Acto IV · Quema la casa del Sol: 2 hombres'),
      optional: true,
      reward: 'Solo es historia: la quemaron ellos mismos',
    },
    {
      ...stand(
        'a4_rebato',
        at(P.machuPucara, -6, 0),
        13,
        5,
        8,
        'Acto IV · Da un rebato en el campo español: 5 hombres',
      ),
      optional: true,
      reward: '30 segundos más esta noche',
    },
    word(
      'a4_irse',
      'Acto IV · Deja la ciudad cuando estés listo',
      'Dejad la ciudad',
      'Las familias que no hayan llegado al monte irán con el Inca río abajo.',
      { reward: 'Sales antes de que llegue la columna' },
    ),
    wait('a4_cierre', 1, 'Acto IV · Salen los últimos'),
    // --- Act V: down the river ---
    ...LOADS.map((l): ObjectiveDef => ({
      id: l.id,
      kind: 'signal',
      group: 'cargas',
      hidden: true,
      title: l.title,
      call: l.call,
    })),
    wait('a5_duda', 16, 'Acto V · Las cargas pesan'),
    ...STAGES.flatMap((s): ObjectiveDef[] => [
      {
        id: s.id,
        kind: 'reach',
        entityTag: 'tupac_amaru_i',
        pos: at(s.place),
        radius: 10,
        hidden: true,
        optional: true,
        title: `Acto V · Lleva al Inca hasta ${s.name}`,
        reward: 'Su esposa lo alcanza y descansa',
      },
      { ...wait(s.wife, 9999, 'Acto V · Espera a su mujer y cubre el camino'), tracked: true },
    ]),
    {
      ...wait('a5_sale', 24, 'Acto V · Loyola sale detrás de vosotros'),
      moreTime: [{ id: 'a4_quema_depositos', seconds: 14 }],
    },
    {
      ...stand(
        'a5_cubre',
        at(P.puertaBohio),
        16,
        4,
        22,
        'Acto V · Cubre el bohío mientras se van las últimas familias: 4 guerreros',
      ),
      optional: true,
      reward: 'Las familias se van con los manaríes',
    },
    wait('a5_se_van', 50, 'Acto V · Las familias se van'),
    wait('a5_registran', 26, 'Acto V · Recogen las cargas'),
    {
      id: 'a5_claro',
      kind: 'reach',
      entityTag: 'tupac_amaru_i',
      pos: at(P.claro),
      radius: 9,
      hidden: true,
      optional: true,
      title: 'Acto V · Busca un claro donde pasar la noche',
      reward: 'Un fuego para su esposa',
    },
    wait('a5_hoguera', 13, 'Acto V · Encienden un fuego'),
    { ...wait('a5_prenden', 15, 'Acto V · Dos soldados ven la hoguera'), optional: false },
  ],
  triggers: [
    // --- Act I ---
    {
      id: 't_bosque',
      condition: { type: 'time', seconds: 0.3 },
      effects: [
        { type: 'explore', pos: at(P.sendaMedio, 14, 0), radius: 74 },
        ...TRAPS.map((t) => open(t.id)),
        open('a1_vienen'),
      ],
    },
    {
      id: 't_llegan',
      condition: { type: 'time', seconds: 3 },
      effects: [
        say(CURI, '—Púas de palma en el suelo y lazos de bejuco. Vendrán por tres sendas, y no llegamos a todas.', 7),
        say(COLLA, '—Repartid a la gente. Donde no haya púas, habrá que poner el cuerpo.', 6),
      ],
    },
    {
      id: 't_entran',
      condition: done('a1_vienen'),
      effects: [
        close('a1_listo'),
        ...TRAPS.map((t) => close(t.id, 'fail')),
        ...BODIES.map((b) =>
          column(
            at(b.from),
            at(b.by),
            [
              { kind: INCA_WARRIOR, count: 8, tag: b.tag },
              { kind: MUSKETEER, count: 2, tag: b.tag },
            ],
            false,
          ),
        ),
        post(at(P.entrada, 4, 0), [{ kind: SOLDIER, count: 1, tag: 'garcia_loyola' }], 0.5),
        ...['garcia_loyola'].map((tag) => walk(1, tag, at(P.bosque, -12, 0), 2.2)),
        look(P.sendaMedio, 74),
        say(CURI, '—Escondeos a los lados del claro. Nadie se mueva hasta que yo grite.', 5),
        open('a1_ahora'),
        beat('a1_descubren'),
      ],
    },
    // Each trap answers the body that walks into it, once.
    ...TRAPS.map((t): TriggerDef => ({
      id: `t_trampa_${t.id}`,
      condition: { type: 'enemy_in_area', pos: at(t.place), radius: 6 },
      requiresAll: [t.id, 'a1_listo'],
      unlessAny: ['a1_fin'],
      effects: [{ type: 'strike', pos: at(t.place), radius: 8, damage: 28, quiet: true }],
    })),
    ...BODIES.map((b): TriggerDef => ({
      id: `t_sigue_${b.tag}`,
      condition: { type: 'unit_near', entityTag: b.tag, pos: at(b.by), radius: 8 },
      unlessAny: ['a1_fin'],
      effects: [walk(1, b.tag, at(P.bosque, -12, 0), 2.4)],
    })),
    {
      id: 't_dentro',
      condition: { type: 'unit_near', entityTag: 'garcia_loyola', pos: at(P.bosque, -14, 0), radius: 8 },
      effects: [close('a1_dentro')],
    },
    { id: 't_descubren', condition: done('a1_descubren'), unlessAny: ['a1_ahora'], effects: [close('a1_ahora')] },
    {
      id: 't_ataca',
      condition: done('a1_ahora'),
      effects: [
        close('a1_descubren', 'fail'),
        shout(CURI, '—¡A ellos!', 3),
        ...BODIES.map((b) => ({
          type: 'wave' as const,
          owner: 1 as const,
          quiet: true,
          press: true,
          formation: 'line' as const,
          units: [{ kind: SOLDIER, count: 2, tag: b.tag }],
          pos: at(P.bosque),
          spawn: at(b.by, -10, 0),
          target: at(P.bosque),
        })),
        join(at(P.bosque, 2, 0), [{ kind: INCA_WARRIOR, count: 1, tag: 'gigante' }], 0.5),
        walk(0, 'gigante', at(P.bosque, -12, 0), 3),
        beat('a1_gigante'),
        open('a1_tramo_1'),
        open('a1_retirada'),
        beat('a1_tarde'),
      ],
    },
    {
      id: 't_sorpresa',
      condition: done('a1_ahora'),
      requiresAll: ['a1_dentro'],
      unlessAny: ['a1_descubren'],
      effects: [{ type: 'strike', pos: at(P.bosque, -14, 0), radius: 20, damage: 18, quiet: true }],
    },
    {
      id: 't_gigante',
      condition: done('a1_gigante'),
      effects: [
        { type: 'strike', owner: 0, entityTag: 'gigante', pos: at(P.bosque), radius: 90, damage: 999, quiet: true },
        tell(
          'Un guerrero enorme levanta en brazos a Loyola. Un soldado suyo, Currillo, lo mata de dos cuchilladas.',
          6,
        ),
      ],
    },
    {
      id: 't_tramo_2',
      condition: done('a1_tramo_1'),
      unlessAny: ['a1_retirada'],
      effects: [
        open('a1_tramo_2'),
        shout(COLLA, '—¡Vienen más arcabuces!', 3),
        column(at(P.sendaMedio), at(P.bosque), [
          { kind: MUSKETEER, count: 3, tag: 'aliados_medio' },
          { kind: SOLDIER, count: 3, tag: 'aliados_medio' },
        ]),
      ],
    },
    {
      id: 't_mas_arcabuces',
      condition: opened('a1_tramo_2'),
      unlessAny: ['a1_retirada'],
      repeat: true,
      cooldown: 14,
      maxFires: 4,
      effects: [
        column(at(P.sendaMedio), at(P.bosque), [
          { kind: MUSKETEER, count: 2, tag: 'aliados_medio' },
          { kind: INCA_WARRIOR, count: 4, tag: 'aliados_medio' },
        ]),
      ],
    },
    { id: 't_tarde', condition: done('a1_tarde'), unlessAny: ['a1_retirada'], effects: [close('a1_retirada')] },
    {
      id: 't_agotados',
      condition: { type: 'army_below', count: 9 },
      requiresAll: ['a1_ahora'],
      unlessAny: ['a1_retirada'],
      effects: [close('a1_retirada')],
    },
    {
      id: 't_al_monte',
      condition: done('a1_retirada'),
      effects: [
        close('a1_tramo_1', 'fail'),
        close('a1_tramo_2', 'fail'),
        ...[...BODIES.map((b) => b.tag), 'garcia_loyola'].map((tag) => flee(tag, at(P.entrada))),
        march(at(P.salidaBosque, 8, 4)),
        tell('Ha caído Maras Inga, y de los otros, Parinango, general de los cayambis. En el monte nadie os sigue.', 7),
        beat('a1_marcha'),
      ],
    },
    // --- Act II ---
    {
      id: 't_acto2',
      condition: done('a1_marcha'),
      effects: [
        close('a1_fin'),
        clear(1),
        { type: 'rest', owner: 0 },
        {
          type: 'act',
          kicker: 'Acto II · junio de 1572',
          title: 'La peña rajada',
          image: 'media/vilcabamba/intro-pena.webp',
          text: 'El sarampión ha tenido a la columna trece días parada en Pampaconas. Ahora ha de pasar Chuquillusca, una peña rajada sobre el río que se cruza a gatas y de la mano. Desde arriba se ve cada paso.',
        },
        march(at(P.balcon, 0, 1)),
        look(P.pena, 58),
        open('a2_sube'),
        beat('a2_empieza'),
      ],
    },
    {
      id: 't_arriba',
      condition: done('a2_sube'),
      effects: [
        say(CURI, '—Una sola descarga por compañía. Esperad a que estén en medio.', 5),
        tell('Traen un verso de bronce al hombro y una culebrina pequeña. Pronto tirarán contra el balcón.', 6),
      ],
    },
    ...CROSSINGS.flatMap((c, i): TriggerDef[] => [
      {
        id: `t_cruza_${c.n}`,
        condition: done(i ? CROSSINGS[i - 1]!.next : 'a2_empieza'),
        unlessAny: ['a2_basta'],
        effects: [
          post(
            at(P.pena, -40, -3),
            [
              { kind: INCA_WARRIOR, count: 3, tag: c.tag },
              { kind: SOLDIER, count: 2, tag: c.tag },
              { kind: MUSKETEER, count: 1 + i, tag: c.tag },
            ],
            3,
          ),
          walk(1, c.tag, at(P.trasPena), 1.7),
          open(c.call),
          ...(i ? [] : [open('a2_basta')]),
        ],
      },
      {
        id: `t_encima_${c.n}`,
        condition: { type: 'unit_near', entityTag: c.tag, pos: at(P.pena, -1, 0), radius: 5 },
        effects: [close(c.on)],
      },
      {
        id: `t_pasa_${c.n}`,
        condition: { type: 'unit_near', entityTag: c.tag, pos: at(P.trasPena, -4, -3), radius: 8 },
        effects: [close(c.past), close(c.call, 'fail'), beat(c.next)],
      },
      {
        // No one is left to cross.
        id: `t_deshecha_${c.n}`,
        condition: { type: 'entity_dead', entityTag: c.tag },
        unlessAny: [c.past, 'a2_basta'],
        effects: [close(c.past), close(c.call, 'fail'), beat(c.next)],
      },
      {
        id: `t_suelta_${c.n}`,
        condition: done(c.call),
        effects: [{ type: 'strike', pos: at(P.pena), radius: 9, damage: 34, rocks: at(P.balcon, 0, -7) }],
      },
      {
        id: `t_acierta_${c.n}`,
        condition: done(c.call),
        requiresAll: [c.on, 'a2_sube'],
        unlessAny: [c.past],
        effects: [
          close(c.hit),
          walk(1, c.tag, at(P.trasPena), 1.1),
          tell(
            [
              'Se agarran a la peña y no avanzan.',
              'Otra vez parados. Los de atrás gritan.',
              'La cola ha vuelto atrás.',
            ][i]!,
            3,
          ),
        ],
      },
      {
        id: `t_falla_${c.n}`,
        condition: done(c.call),
        unlessAny: [c.on],
        effects: [tell('Demasiado pronto. Las piedras van al río y ellos esperan a que pasen.', 4)],
      },
    ]),
    ...[
      { id: 't_verso', over: P.balcon, cooldown: 11 },
      { id: 't_culebrina', over: spot(P.balcon, 1, 9), cooldown: 17 },
    ].map(({ id, over, cooldown }): TriggerDef => ({
      id,
      condition: done(CROSSINGS[0]!.on),
      unlessAny: ['a2_basta', 'a2_fin'],
      repeat: true,
      cooldown,
      maxFires: 7,
      effects: [{ type: 'strike', owner: 0, pos: at(over), radius: 4, damage: 6 }],
    })),
    {
      id: 't_canaris',
      condition: done(CROSSINGS[0]!.next),
      unlessAny: ['a2_basta'],
      effects: [
        column(at(P.subida, -14, -16), at(P.balcon, 0, 4), [{ kind: INCA_WARRIOR, count: 7, tag: 'canaris' }]),
        shout(COLLA, '—¡Cañaris por la cuesta! ¡Vienen sin arcabuces!', 4),
        open('a2_canaris'),
      ],
    },
    {
      id: 't_canaris_heridos',
      condition: done('a2_canaris'),
      effects: [tell('Los cañaris vuelven heridos a lanzadas al amparo de los arcabuces.', 5)],
    },
    { id: 't_ultima', condition: done(CROSSINGS[2]!.next), unlessAny: ['a2_basta'], effects: [close('a2_basta')] },
    {
      id: 't_deja_balcon',
      condition: done('a2_basta'),
      effects: [
        close('a2_sube', 'fail'),
        close('a2_canaris', 'fail'),
        ...CROSSINGS.map((c) => close(c.call, 'fail')),
        flee('canaris', at(P.antePena)),
        march(at(P.alto, 2, 3)),
        beat('a2_reposo'),
      ],
    },
    // --- Act III ---
    {
      id: 't_acto3',
      condition: done('a2_reposo'),
      effects: [
        close('a2_fin'),
        clear(1),
        { type: 'rest', owner: 0 },
        {
          type: 'act',
          kicker: 'Acto III · víspera de la entrada',
          title: 'Huayna Pucará',
          image: 'media/vilcabamba/intro-pucara.webp',
          text: 'El camino da una vuelta en media luna, angosto, entre el río y una cuchilla. Arriba hay piedras grandes con palancas, y un fuerte de piedra y barro. Al otro lado del río esperan los flecheros de la selva. Si la columna entra ahí, no saldrá.',
        },
        march(at(P.cuchilla, -1, -4)),
        join(at(P.fuerte), [{ kind: INCA_WARRIOR, count: 1, tag: 'paucar_unya' }], 0.5),
        join(
          at(P.fuerte),
          [
            { kind: INCA_WARRIOR, count: 5, tag: 'guarnicion' },
            { kind: INCA_SLINGER, count: 5, tag: 'guarnicion' },
          ],
          4,
        ),
        join(at(P.otraOrilla, -2, 0), [{ kind: INCA_SLINGER, count: 8, tag: 'flecheros' }], 4),
        post(
          at(P.trasPena, 4, 4),
          [
            { kind: SOLDIER, count: 8, tag: 'campo' },
            { kind: MUSKETEER, count: 4, tag: 'campo' },
          ],
          5,
        ),
        join(at(P.trasPena, -6, -4), [{ kind: INCA_WARRIOR, count: 1, tag: 'puma_inga' }], 0.5),
        look(P.curva, 66),
        open('a3_galgas'),
        beat('a3_calma'),
      ],
    },
    {
      id: 't_en_la_cuchilla',
      condition: done('a3_galgas'),
      effects: [say('Paucar Unya', '—Las palancas están puestas. ¿Por qué no entran en el camino?', 5)],
    },
    {
      id: 't_delacion',
      condition: done('a3_calma'),
      effects: [
        close('a3_delacion'),
        look(P.trasPena, 54),
        say(
          PUMA,
          '—El Inca quiere la paz, son sus capitanes los que no la dejan. Yo os diré por dónde se sube a esa cuchilla.',
          7,
        ),
        column(at(P.subida), at(P.cuchilla), [
          { kind: SOLDIER, count: 7, tag: 'asalto' },
          { kind: MUSKETEER, count: 4, tag: 'asalto' },
          { kind: INCA_WARRIOR, count: 3, tag: 'asalto' },
        ]),
        shout(CURI, '—¡Están encima de nosotros! ¡Han subido por detrás!', 5),
        open('a3_soltar'),
        open('a3_resistir'),
        open('a3_salvar'),
        beat('a3_duda'),
      ],
    },
    {
      id: 't_galgas',
      condition: done('a3_soltar'),
      effects: [
        { type: 'site_phase', phase: 'sueltas' },
        ...VILCABAMBA_1572_BOULDERS.map((b): TriggerEffect => ({
          type: 'strike',
          pos: at(P.curva, -2, b.z - 124),
          radius: 6,
          damage: 0,
          miss: true,
          rocks: at(b, 3, 0),
        })),
        tell('Las galgas caen sobre un camino vacío. La columna espera a que deje de rodar la piedra.', 6),
      ],
    },
    {
      id: 't_fuerte_dudas',
      condition: done('a3_duda'),
      unlessAny: ['a3_resistir', 'a3_salvar'],
      effects: [close('a3_salvar')],
    },
    {
      id: 't_resistir',
      condition: done('a3_resistir'),
      unlessAny: ['a3_salvar'],
      effects: [
        close('a3_salvar', 'fail'),
        close('a3_galgas', 'fail'),
        say(CURI, '—¡Al fuerte! ¡Piedras a la mano!', 4),
        open('a3_tramo_1'),
        open('a3_basta'),
        beat('a3_cae'),
      ],
    },
    ...STRETCHES.slice(1).map((s, i): TriggerDef => ({
      id: `t_${s.id}`,
      condition: done(STRETCHES[i]!.id),
      unlessAny: ['a3_basta'],
      effects: [open(s.id)],
    })),
    { id: 't_aguantado', condition: done('a3_tramo_3'), unlessAny: ['a3_basta'], effects: [close('a3_basta')] },
    { id: 't_cae', condition: done('a3_cae'), unlessAny: ['a3_basta'], effects: [close('a3_basta')] },
    {
      id: 't_fuerte_agotado',
      condition: { type: 'army_below', count: 9 },
      requiresAll: ['a3_resistir'],
      unlessAny: ['a3_basta'],
      effects: [close('a3_basta')],
    },
    {
      id: 't_artilleria',
      condition: done('a3_resistir'),
      unlessAny: ['a3_basta'],
      repeat: true,
      cooldown: 9,
      effects: [{ type: 'strike', owner: 0, pos: at(P.fuerte, -2, -2), radius: 5, damage: 6 }],
    },
    {
      id: 't_asalto',
      condition: done('a3_resistir'),
      unlessAny: ['a3_basta'],
      repeat: true,
      cooldown: 18,
      maxFires: 4,
      effects: [
        column(at(P.alto, 6, 2), at(P.fuerte), [
          { kind: SOLDIER, count: 3, tag: 'asalto' },
          { kind: MUSKETEER, count: 2, tag: 'asalto' },
          { kind: INCA_WARRIOR, count: 2, tag: 'asalto' },
        ]),
      ],
    },
    {
      id: 't_salvar',
      condition: done('a3_salvar'),
      unlessAny: ['a3_resistir'],
      effects: [
        close('a3_resistir', 'fail'),
        close('a3_galgas', 'fail'),
        say(CURI, '—Dejadles las piedras. Hacen más falta hombres en la ciudad.', 5),
        close('a3_basta'),
      ],
    },
    {
      id: 't_bajan',
      condition: done('a3_basta'),
      effects: [
        ...STRETCHES.map((s) => close(s.id, 'fail')),
        ...['curi_paucar', 'colla_topa', 'paucar_unya', 'guarnicion', 'flecheros'].map((tag) =>
          walk(0, tag, at(P.machuPucara, -4, 0)),
        ),
        open('a3_baja'),
        beat('a3_nadie'),
      ],
    },
    { id: 't_nadie', condition: done('a3_nadie'), unlessAny: ['a3_baja'], effects: [close('a3_baja')] },
    // --- Act IV ---
    {
      id: 't_acto4',
      condition: done('a3_baja'),
      effects: [
        close('a3_soltar', 'fail'),
        close('a3_fin'),
        clear(1),
        ...gone(0, 'puma_inga'),
        environment('nightfall'),
        {
          type: 'act',
          kicker: 'Acto IV · la noche del 23 de junio',
          title: 'La última noche',
          image: 'media/vilcabamba/intro-evacuacion.webp',
          text: 'La columna duerme en Machu Pucará y entrará mañana. En Vilcabamba arden las primeras antorchas. El tiempo que habéis ganado en el camino es el que hay para sacar a la gente.',
        },
        march(at(P.entradaCiudad, -6, 0)),
        post(
          at(P.machuPucara, 6, 2),
          [
            { kind: SOLDIER, count: 5, tag: 'campo' },
            { kind: MUSKETEER, count: 2, tag: 'campo' },
          ],
          5,
        ),
        join(at(P.casaInca, 0, 9), [{ kind: INCA_WARRIOR, count: 1, tag: 'tupac_amaru_i' }], 0.5),
        join(at(P.plaza, 6, -8), [{ kind: WORKER, count: 6, tag: 'cargadores' }], 3),
        ...FAMILIES.map((f) => join(at(f.at), [{ kind: WORKER, count: 4, tag: f.tag }], 2.5)),
        look(P.plaza, 78),
        say(INCA, '—Que no encuentren nada. Ni gente, ni maíz, ni al Sol. ¿Qué sacamos primero?', 6),
        open('a4_noche'),
        open('a4_gente'),
        ...VILCABAMBA_1572_QUARTERS.map((q) => open(`a4_avisa_${q.id}`)),
        ...FIRST.map((f) => open(f.id)),
        beat('a4_duda'),
      ],
    },
    {
      id: 't_primero_dudas',
      condition: done('a4_duda'),
      unlessAny: FIRST.map((f) => f.id),
      effects: [close('a4_primero_comida')],
    },
    ...FIRST.map((f): TriggerDef => ({
      id: `t_${f.id}`,
      condition: done(f.id),
      unlessAny: FIRST.filter((o) => o !== f).map((o) => o.id),
      effects: [
        ...FIRST.filter((o) => o !== f).map((o) => close(o.id, 'fail')),
        open('a4_comida'),
        open('a4_idolo'),
        open('a4_rebato'),
        ...(f.id === 'a4_primero_gente'
          ? [close('a4_avisa_naciente')]
          : [walk(0, 'cargadores', at(f.id === 'a4_primero_comida' ? FRONT_STORES : FRONT_SUN))]),
      ],
    })),
    ...VILCABAMBA_1572_QUARTERS.map((q): TriggerDef => ({
      id: `t_avisado_${q.id}`,
      condition: done(`a4_avisa_${q.id}`),
      effects: FAMILIES.filter((f) => f.call === `a4_avisa_${q.id}`).map((f) =>
        // They set out by themselves; the player may send them by the other way.
        walk(0, f.tag, at(q.id === 'poniente' ? P.monteOeste : P.monteNorte), 1.8),
      ),
    })),
    ...FAMILIES.flatMap((f) =>
      [P.monteOeste, P.monteNorte].map((p, i): TriggerDef => ({
        id: `t_${f.out}_${i}`,
        condition: { type: 'unit_near', entityTag: f.tag, pos: at(p), radius: 9 },
        requiresAll: ['a3_fin'],
        unlessAny: [f.out],
        effects: [close(f.out), ...gone(0, f.tag)],
      })),
    ),
    ...ENOUGH.map((set, i): TriggerDef => ({
      id: `t_bastantes_${i}`,
      condition: opened('a4_gente'),
      requiresAll: [...set],
      unlessAny: ['a4_gente'],
      effects: [
        close('a4_gente'),
        say(INCA, '—Ya hay bastantes en el monte. Quemad lo que quede.', 5),
        open('a4_irse'),
      ],
    })),
    {
      id: 't_comida',
      condition: done('a4_comida'),
      effects: [say(COLLA, '—El maíz va en camino. Lo demás, al fuego.', 4), open('a4_quema_depositos')],
    },
    {
      id: 't_idolo',
      condition: done('a4_idolo'),
      effects: [
        tell('El ídolo de oro sale envuelto en mantas. Quispe Titu se lo llevará por otro camino.', 6),
        open('a4_quema_sol'),
      ],
    },
    {
      id: 't_arden_solos',
      condition: done('a4_gente'),
      effects: [open('a4_quema_depositos'), open('a4_quema_sol')],
    },
    {
      id: 't_rebato',
      condition: done('a4_rebato'),
      effects: [
        flee('campo', at(P.puertaFuerte)),
        tell('Todo el campo español toma las armas en la oscuridad. Hasta que amanezca no se moverá nadie.', 6),
      ],
    },
    {
      id: 't_todos_fuera',
      condition: done('a4_gente'),
      requiresAll: [...FAMILIES.map((f) => f.out), 'a4_quema_depositos', 'a4_quema_sol'],
      unlessAny: ['a4_irse'],
      effects: [close('a4_irse')],
    },
    {
      id: 't_amanece',
      condition: done('a4_noche'),
      requiresAll: ['a4_gente'],
      unlessAny: ['a4_irse'],
      effects: [close('a4_irse')],
    },
    {
      id: 't_alcanzados',
      condition: done('a4_noche'),
      unlessAny: ['a4_gente'],
      effects: [
        {
          type: 'defeat',
          text: 'La columna entra en Vilcabamba con las familias todavía en sus casas. Avisa a los barrios en cuanto empiece la noche, y gana antes más tiempo en el bosque, en la peña y en el fuerte.',
        },
      ],
    },
    // --- Act V ---
    {
      id: 't_contados',
      condition: done('a4_irse'),
      effects: [close('a4_noche', 'fail'), beat('a4_cierre')],
    },
    {
      id: 't_pocos',
      condition: { type: 'army_below', count: 14 },
      requiresAll: ['a4_irse'],
      unlessAny: ['a4_fin'],
      effects: [close('a4_pocos')],
    },
    {
      id: 't_acto5',
      condition: done('a4_cierre'),
      effects: [
        close('a4_fin'),
        clear(0),
        clear(1),
        { type: 'site_phase', phase: 'cenizas' },
        environment('daylight'),
        {
          type: 'act',
          pause: true,
          kicker: 'Acto V · semanas después',
          title: 'Río abajo',
          image: 'media/vilcabamba/intro-rio.webp',
          text: 'El 24 de junio los soldados entraron a pie en una ciudad vacía, con las cenizas aún calientes. Desde entonces han prendido a casi toda la corte. Loyola baja ahora por el río con cuarenta hombres, detrás del Inca. Su mujer está a punto de dar a luz y tiene miedo de las canoas.',
        },
        join(at(P.embarcadero, -6, 2), [{ kind: INCA_WARRIOR, count: 1, tag: 'tupac_amaru_i' }], 0.5),
        join(at(P.embarcadero, -3, 2), [{ kind: WORKER, count: 1, tag: 'esposa' }], 0.5),
        join(at(P.embarcadero, -1, 0), [{ kind: INCA_WARRIOR, count: 1, tag: 'hualpa_yupanqui' }], 0.5),
        join(at(P.embarcadero, -12, 4), [{ kind: WORKER, count: 3, tag: 'rezagados' }], 2),
        join(at(P.embarcadero, 0, 4), [{ kind: WORKER, count: 4, tag: 'cargas' }], 2),
        join(
          at(P.embarcadero, 3, -2),
          [
            { kind: INCA_WARRIOR, count: 5 },
            { kind: INCA_SLINGER, count: 3 },
          ],
          4,
        ),
        join(at(P.puertaBohio, 8, 0), [{ kind: INCA_WARRIOR, count: 1, tag: 'ispaca' }], 0.5),
        join(at(P.puertaBohio, 2, 2), [{ kind: INCA_SLINGER, count: 4, tag: 'manaries' }], 4),
        look(P.embarcadero, 52),
        say(INCA, '—Caminaremos por la orilla. Yo la espero en cada recodo.', 6),
        ...LOADS.map((l) => open(l.id)),
        beat('a5_duda'),
        open('a5_playa'),
        beat('a5_sale'),
        walk(0, 'esposa', at(P.playa), 1.9),
        walk(0, 'hualpa_yupanqui', at(P.playa, 3, 1), 1.9),
        walk(0, 'cargas', at(P.playa, 4, -2), 1.9),
      ],
    },
    // Whoever did not reach the woods that night comes down the river with the Inca.
    ...FAMILIES.map((f, i): TriggerDef => ({
      id: `t_rezagada_${i + 1}`,
      condition: done('a4_fin'),
      unlessAny: [f.out],
      effects: [join(at(P.embarcadero, -14 + i * 2, 6), [{ kind: WORKER, count: 3, tag: 'rezagados' }], 1.5)],
    })),
    {
      id: 't_todas',
      condition: done('a4_fin'),
      requiresAll: FAMILIES.map((f) => f.out),
      effects: [tell('Las seis familias están en el monte. Con el Inca solo van los suyos y unos pocos ancianos.', 6)],
    },
    {
      id: 't_escolta',
      condition: done('a4_fin'),
      unlessAny: ['a4_pocos'],
      effects: [
        join(
          at(P.embarcadero, 6, -3),
          [
            { kind: INCA_WARRIOR, count: 4 },
            { kind: INCA_SLINGER, count: 2 },
          ],
          4,
        ),
      ],
    },
    {
      id: 't_guarnicion_sigue',
      condition: done('a4_fin'),
      requiresAll: ['a3_salvar'],
      effects: [join(at(P.embarcadero, 10, 0), [{ kind: INCA_WARRIOR, count: 5, tag: 'guarnicion' }], 3)],
    },
    {
      id: 't_guardianes',
      condition: done('a4_fin'),
      requiresAll: ['a4_idolo'],
      effects: [join(at(P.embarcadero, 0, -5), [{ kind: INCA_WARRIOR, count: 5, tag: 'guardianes' }], 3)],
    },
    {
      id: 't_cargas_dudas',
      condition: done('a5_duda'),
      unlessAny: LOADS.map((l) => l.id),
      effects: [close('a5_dejar')],
    },
    ...LOADS.map((l): TriggerDef => ({
      id: `t_${l.id}`,
      condition: done(l.id),
      unlessAny: [l.other],
      effects: [
        close(l.other, 'fail'),
        l.id === 'a5_dejar'
          ? say(HUALPA, '—En el bohío quedarán treinta cargas de ropa y de vajilla. Que se entretengan con ellas.', 6)
          : say(HUALPA, '—Entonces, que nadie se adelante a los cargadores.', 4),
      ],
    })),
    ...STAGES.flatMap((s, i): TriggerDef[] => [
      {
        id: `t_${s.id}`,
        condition: done(s.id),
        effects: [open(s.wife)],
      },
      {
        id: `t_${s.wife}`,
        condition: { type: 'unit_near', entityTag: 'esposa', pos: at(s.place), radius: 6 },
        requiresAll: [s.id],
        unlessAny: [s.wife],
        effects: [close(s.wife)],
      },
      ...LOADS.map((l): TriggerDef => {
        const next = STAGES[i + 1]?.place ?? P.claro;
        const pace = l.id === 'a5_dejar' ? 2.1 : 1.6;
        return {
          id: `t_${s.wife}_${l.id}`,
          condition: done(s.id === 'a5_bohio' ? 'a5_salvos' : s.wife),
          requiresAll: [l.id],
          effects: [
            open(STAGES[i + 1]?.id ?? 'a5_claro'),
            walk(0, 'esposa', at(next, 1, 1), pace),
            walk(0, 'hualpa_yupanqui', at(next, 3, 1), pace),
            ...(l.id === 'a5_conservar' || i === 0 ? [walk(0, 'cargas', at(next, 5, -1), pace)] : []),
          ],
        };
      }),
    ]),
    {
      id: 't_loyola_sale',
      condition: done('a5_sale'),
      effects: [
        post(at(P.machuPucara, -2, 20), [{ kind: SOLDIER, count: 1, tag: 'garcia_loyola' }], 1),
        column(at(P.machuPucara, -2, 18), at(P.playa), SPANIARDS),
        walk(1, 'garcia_loyola', at(P.playa), 2.2),
        shout(HUALPA, '—¡Ahí vienen! ¡Son los de Loyola!', 4),
      ],
    },
    {
      id: 't_acosan',
      condition: done('a5_sale'),
      unlessAny: ['a5_salvos'],
      repeat: true,
      cooldown: 21,
      maxFires: 6,
      effects: [column(at(P.embarcadero, 6, -6), at(P.puertaBohio), SPANIARDS)],
    },
    {
      id: 't_en_el_bohio',
      condition: done('a5_bohio_ella'),
      effects: [
        say('Ispaca', '—Mi gente se llevará a los tuyos donde no llegan las balsas. De ti no quiero nada.', 6),
        walk(0, 'rezagados', at(P.puertaBohio, 4, 0)),
        open('a5_cubre'),
        beat('a5_se_van'),
      ],
    },
    { id: 't_se_van', condition: done('a5_se_van'), unlessAny: ['a5_cubre'], effects: [close('a5_cubre')] },
    {
      id: 't_salvos',
      condition: { type: 'unit_near', entityTag: 'rezagados', pos: at(P.puertaBohio), radius: 11 },
      requiresAll: ['a5_cubre'],
      effects: [
        close('a5_salvos'),
        ...gone(0, 'rezagados'),
        tell('Los manaríes llevan a las últimas familias selva adentro.', 5),
      ],
    },
    {
      id: 't_registran',
      condition: done('a5_salvos'),
      requiresAll: ['a5_dejar'],
      effects: [
        ...gone(0, 'cargas'),
        flee('loyola_gente', at(P.playa)),
        tell('Los soldados se paran a abrir los fardos. Eso os da un rato.', 5),
        beat('a5_registran'),
      ],
    },
    ...[
      { id: 't_vuelven_dejar', when: done('a5_registran'), need: 'a5_dejar' },
      { id: 't_vuelven_conservar', when: done('a5_salvos'), need: 'a5_conservar' },
    ].map(({ id, when, need }): TriggerDef => ({
      id,
      condition: when,
      requiresAll: [need],
      unlessAny: ['a5_noche'],
      repeat: true,
      cooldown: 24,
      maxFires: 3,
      effects: [column(at(P.playa), at(P.ultimoTramo), SPANIARDS)],
    })),
    {
      id: 't_rezagados_mueren',
      condition: { type: 'entity_dead', entityTag: 'rezagados' },
      unlessAny: ['a5_salvos'],
      effects: [
        {
          type: 'defeat',
          text: 'Los soldados alcanzan a las últimas familias en la orilla. Mándalas delante con el Inca y cubre el camino con tus guerreros.',
        },
      ],
    },
    {
      id: 't_claro',
      condition: done('a5_claro'),
      effects: [
        close('a5_noche'),
        clear(1),
        environment('nightfall'),
        look(P.claro, 40),
        say(INCA, '—Aquí. Haced un fuego. Ella tiene frío.', 6),
        beat('a5_hoguera'),
      ],
    },
    {
      id: 't_hoguera',
      condition: done('a5_hoguera'),
      effects: [
        {
          type: 'wave',
          owner: 1,
          quiet: true,
          pos: at(P.claro, 16, 20),
          radius: 1.5,
          objective: 'position',
          units: [{ kind: SOLDIER, count: 2, tag: 'captores' }],
        },
        walk(1, 'captores', at(P.claro, 4, 4), 1.6),
        tell(
          'A las nueve de la noche, dos soldados mestizos ven la luz entre los árboles. Se acercan despacio y hablan al Inca con cortesía. Él no huye.',
          9,
        ),
        beat('a5_prenden'),
      ],
    },
    {
      id: 't_cargas_llegan',
      condition: done('a5_noche'),
      requiresAll: ['a5_conservar'],
      effects: [
        ...gone(0, 'cargas'),
        tell('Los cargadores siguen hacia el monte. Las familias tendrán ropa y comida.', 5),
      ],
    },
    { id: 't_fin', condition: done('a5_prenden'), effects: [close('a5_fin')] },
  ],
};
