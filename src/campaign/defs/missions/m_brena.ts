import { Era, CivId, HistoricalPeriod, UnitKind } from '../../../core/types';
import {
  BRENA_FORD,
  BRENA_HANGING_BRIDGE,
  BRENA_NORTH_BRIDGE,
  BRENA_PLACES,
  BRENA_PLOTS,
  BRENA_SIZE,
  BRENA_SOUTH_BRIDGE,
} from '../../../model/defs/brenaValley';
import { BRENA_ROOFS } from '../../../model/defs/independenceCity';
import { MANTARO_HEIGHTFIELD } from '../../../model/defs/mantaroHeightmap';
import { highValleyVegetation } from '../../../model/defs/profiles';
import type { MissionDef, MissionPoint, ObjectiveDef, TriggerDef, TriggerEffect } from '../../types';

// El brujo de los Andes in five acts, March to July 1882. Documented: the ambush of Sierralumi with its galgas, its
// trench at the bridge and the smoking pots of Comas; the villages of the west bank in the week of 10 April, with their
// open cabildos, their messengers, beacons, cut bridges and forged lances, the patrol ambushed by Huaripampa, the false
// news of the 16th and the three columns that crushed them; Sicaya's hanging bridge cut on 18 April and Chupaca burnt
// from the 19th; the gun fired at 5:30 on 9 July, Cáceres on the right and Manuel Tafur round the left; the four ways into
// Concepción's plaza; Tarmatambo, San Juan Cruz and the night of fog in which Del Canto left Tarma with 480 sick.
// The game's own: who gets the carbines and what comes of it, one task for each village and what it gives, choosing
// whether to fight on the plain of Carato, the grain of Chupaca and what the villages send in July, choosing
// one of the two attacks on Tarma, and every number of men (docs/historia/campanas/brena.md). The end of Concepción's
// garrison and the burning of the town are told, never played.
type Place = { readonly x: number; readonly z: number };
type Troops = { kind: UnitKind; count: number; tag?: string }[];
const at = (p: Place, dx = 0, dz = 0): MissionPoint => ({ dx: p.x + dx, dz: p.z + dz });
const spot = (p: Place, dx = 0, dz = 0): Place => ({ x: p.x + dx, z: p.z + dz });
const norm = (p: Place) => ({ x: p.x / BRENA_SIZE, z: p.z / BRENA_SIZE });
const P = BRENA_PLACES;

const CACERES = 'Andrés A. Cáceres';
const SALAZAR = 'Ambrosio Salazar';
const GASTO = 'Juan Gastó';
const FLORES = 'Manuel María Flores';
const MENDOZA = 'Buenaventura Mendoza';
const ALIAGA = 'Ceferino Aliaga';

const { ARTILLERY, CARAVAN, CAVALRY, CHILE_INFANTE, RIFLEMAN, SOLDIER, WORKER } = UnitKind;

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
const walk = (
  owner: 0 | 1,
  entityTag: string,
  pos: MissionPoint,
  how: { rout?: boolean; pace?: number } = {},
): TriggerEffect => ({ type: 'withdraw', owner, entityTag, pos, ...how });
/** A side leaves the board between two acts; its captains by name first, so that none is taken for dead. */
const clear = (owner: 0 | 1, ...captains: string[]): TriggerEffect[] => [
  ...captains.map((entityTag): TriggerEffect => ({
    type: 'withdraw',
    owner,
    entityTag,
    pos: at(P.comas),
    disband: true,
  })),
  { type: 'withdraw', owner, pos: at(P.comas), disband: true },
];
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
const shell = (p: Place, dx: number, dz: number, damage = 24): TriggerEffect => ({
  type: 'strike',
  pos: at(p, dx, dz),
  radius: 4.5,
  damage,
});
const look = (p: Place, zoom = 54): TriggerEffect => ({ type: 'camera', pos: at(p), reveal: 34, zoom, seconds: 2.5 });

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
const work = (id: string, pos: MissionPoint, radius: number, minUnits: number, time: number, title: string) =>
  ({
    id,
    kind: 'hold',
    pos,
    radius,
    time,
    minUnits,
    unitKind: WORKER,
    keepsTime: true,
    title,
  }) satisfies ObjectiveDef;

/** The narrow the galgas sweep: two reaches of road under the ledge. */
const UNDER_THE_LEDGE = [spot(P.sierralumi, 2, -2), spot(P.sierralumi, -8, 7)] as const;
/** The square of Comas, where the pots smoke. */
const POTS = { x: P.comas.x - 6, z: P.comas.z + 8 } as const;
/** The trench of field stones beyond the bridge, in two lengths with a way between them. */
const TRENCH = [
  { a: { x: 231, z: 84 }, b: { x: 229, z: 88.5 } },
  { a: { x: 233.5, z: 95 }, b: { x: 236, z: 98.5 } },
] as const;
const BEHIND_THE_TRENCH = { x: 226, z: 96 } as const;

/** The two towns nearest the Chileans, and their people. */
const TOWNS = [
  { id: 'a2_sicaya', tag: 'familias_sicaya', place: spot(P.sicaya, 4, 1), name: 'Sicaya', count: 6 },
  { id: 'a2_chupaca', tag: 'familias_chupaca', place: spot(P.chupaca, -5, -2), name: 'Chupaca', count: 8 },
] as const;
/** Between both towns, where the cabildo of Chupaca gathers its men. */
const MUSTER = { x: 84, z: 206 } as const;
/** Where the beacons call: over Chupaca, on the way to the heights. */
const CALLED = { x: 50, z: 224 } as const;

/**
 * The west bank in the week of 10 April: each village has hands for one task. Up and down the river they wait for a
 * messenger from Chupaca (`tag`: its people, who only look on until he arrives).
 */
const VILLAGES = [
  {
    id: 'a2_centro',
    name: 'Chupaca',
    bridge: { name: 'Sicaya', at: { x: 101, z: 171 }, reward: 'Nadie os llegará por Sicaya' },
    beacon: { x: 52, z: 212 },
    forge: spot(P.chupaca, 6, 5),
    watch: BRENA_FORD,
  },
  {
    id: 'a2_norte',
    tag: 'huaripampa',
    name: 'Huaripampa',
    place: spot(P.huaripampa, 2, 0),
    bridge: {
      name: 'Huaripampa',
      at: { x: 76, z: 139 },
      reward: 'La columna del norte no llegará a tiempo',
    },
    beacon: { x: 44, z: 152 },
    forge: spot(P.huaripampa, -2, 6),
    watch: BRENA_NORTH_BRIDGE.a,
  },
  {
    id: 'a2_sur',
    tag: 'chongos',
    name: 'Chongos',
    place: spot(P.chongos, 2, 0),
    bridge: { name: 'Chacahuaro', at: { x: 93, z: 273 }, reward: 'La columna del sur tendrá que buscar un vado' },
    beacon: { x: 48, z: 266 },
    forge: spot(P.chongos, -1, -4),
    watch: BRENA_SOUTH_BRIDGE.a,
  },
] as const;
const TASKS = ['puente', 'fogata', 'lanzas'] as const;
/** Up the river from Huaripampa, where a patrol mends the bridge of Llocllapampa, and its way back. */
const PATROL = { x: 20, z: 116 } as const;
const PATROL_WAY = { x: 50, z: 128 } as const;

/** The four ways into Concepción's plaza and the officer or sergeant's party that closes each. */
const C = P.concepcion;
const MOUTHS = [
  { id: 'a4_norte', side: 'del norte', place: spot(C, 9, -21) },
  { id: 'a4_este', side: 'del este', place: spot(C, 21, 0) },
  { id: 'a4_sur', side: 'del sur', place: spot(C, 8, 21) },
  { id: 'a4_oeste', side: 'del oeste', place: spot(C, -21, 0) },
] as const;
/** The barracks, beside the church. */
const BARRACKS = spot(C, 13, -13.5);

/** Three of the seventy-two who left Tarma on stretchers. */
const STRETCHERS = [1, 2, 3].map((n) => ({ front: `camilla_${n}a`, back: `camilla_${n}b` }));

export const mBrena: MissionDef = {
  id: 'm_brena',
  commanders: ['caceres'],
  title: 'El brujo de los Andes',
  subtitle: 'Valle del Mantaro · marzo a julio de 1882',
  history:
    'Tras la caída de Lima, Andrés A. Cáceres sostiene la guerra en la sierra casi sin ejército. En 1882 una división chilena ocupa el valle del Mantaro y vive de lo que quita: ganado, grano y cupos en plata. Los pueblos se alzan.\n' +
    'De la emboscada de Sierralumi, en marzo, a la ofensiva de julio, campesinos con rejones y hondas y unos pocos batallones devuelven golpe por golpe. El tifus hace el resto.',
  victory:
    'La división de Del Canto sale del valle con 480 enfermos, 72 de ellos en camilla, y más de quinientas bajas en cinco meses. La sierra central queda libre. Un año después, en Huamachuco (10 de julio de 1883), Cáceres ataca a Gorostiaga en el cerro Sazón; sus hombres se quedan sin cartuchos y no llevan bayoneta, y la caballería chilena rompe la línea. Gorostiaga hace fusilar a prisioneros y heridos, entre ellos Leoncio Prado. Cáceres escapa a Ayacucho.',
  defeat:
    'La guerrilla se deshace. Sin los pueblos no hay víveres, ni avisos, ni hombres, y la sierra se queda sola ante la ocupación.',
  outcome: 'resistencia',
  period: HistoricalPeriod.REPUBLIC,
  periodNote: 'Campaña de la Breña · 1881–1883 · la misión se sitúa en 1882',
  narrator: 'Campaña de la Breña',
  playerCiv: CivId.REPUBLIC,
  enemyCiv: CivId.CHILE,
  playerName: 'Resistencia de la Breña',
  enemyName: 'Ejército de Chile',
  region: 'high_andes',
  map: { seed: 1883, type: 'andes', size: BRENA_SIZE },
  layout: {
    labels: [
      { text: 'Comas', ...norm(P.comas), kind: 'settlement' },
      { text: 'Sierralumi', ...norm(P.sierralumi), kind: 'region' },
      { text: 'Concepción', ...norm(P.concepcion), kind: 'settlement' },
      { text: 'Piedra Parada', ...norm({ x: 178, z: 102 }), kind: 'region' },
      { text: 'El León', ...norm({ x: 182, z: 166 }), kind: 'region' },
      { text: 'Huancayo', ...norm(P.huancayo), kind: 'settlement' },
      { text: 'Pucará', ...norm(P.pucara), kind: 'settlement' },
      { text: 'Marcavalle', ...norm(P.marcavalle), kind: 'settlement' },
      { text: 'Alturas de Tayacaja', ...norm(P.tayacaja), kind: 'region' },
      { text: 'Sicaya', ...norm(P.sicaya), kind: 'settlement' },
      { text: 'Chupaca', ...norm(P.chupaca), kind: 'settlement' },
      { text: 'Huaripampa', ...norm(P.huaripampa), kind: 'settlement' },
      { text: 'Chongos', ...norm(P.chongos), kind: 'settlement' },
      { text: 'Llano de Carato', ...norm(P.carato), kind: 'region' },
      { text: 'Río Mantaro', ...norm({ x: 122, z: 250 }), kind: 'region' },
      { text: 'Camino de Jauja', ...norm(P.jauja), kind: 'region' },
      { text: 'Tarmatambo', ...norm(P.tarmatambo), kind: 'region' },
      { text: 'San Juan Cruz', ...norm(P.sanJuanCruz), kind: 'region' },
      { text: 'Tarma', ...norm(P.tarma), kind: 'settlement' },
      { text: 'Camino de La Oroya', ...norm(P.oroya), kind: 'region' },
    ],
    base: norm(P.comas),
    opening: norm(P.sierralumi),
    enemyBase: norm(P.huancayo),
    discoveries: [{ heritageId: 'brena_galgas' }, { heritageId: 'brena_puente' }, { heritageId: 'brena_concepcion' }],
    site: {
      id: 'brena_site',
      y: 5,
      heightField: MANTARO_HEIGHTFIELD,
      focus: norm(P.concepcion),
      keepout: [
        { ...norm(P.concepcion), rx: 0.085, rz: 0.085 },
        { ...norm({ x: 256, z: 64 }), rx: 0.13, rz: 0.12 },
        { ...norm(P.huancayo), rx: 0.07, rz: 0.07 },
        { ...norm(P.pucara), rx: 0.055, rz: 0.05 },
        { ...norm({ x: 204, z: 288 }), rx: 0.11, rz: 0.09 },
        { ...norm(P.sicaya), rx: 0.07, rz: 0.07 },
        { ...norm(P.chupaca), rx: 0.08, rz: 0.08 },
        { ...norm(P.huaripampa), rx: 0.06, rz: 0.055 },
        { ...norm(P.chongos), rx: 0.06, rz: 0.055 },
        { ...norm(P.tarma), rx: 0.08, rz: 0.07 },
        { ...norm(P.tarmatambo), rx: 0.05, rz: 0.05 },
        { ...norm(P.sanJuanCruz), rx: 0.045, rz: 0.05 },
        { ...norm({ x: 236, z: 268 }), rx: 0.05, rz: 0.05 },
      ],
      buildKeepout: [{ ...norm(P.concepcion), rx: 0.085, rz: 0.085 }],
    },
    // Alders and quishuares by the water and in the shelter of the towns.
    groves: [
      { ...norm({ x: 112, z: 128 }), rx: 0.02, rz: 0.02, count: 6 },
      { ...norm({ x: 146, z: 206 }), rx: 0.012, rz: 0.02, count: 5 },
      { ...norm({ x: 142, z: 152 }), rx: 0.012, rz: 0.03, count: 6 },
      { ...norm({ x: 102, z: 222 }), rx: 0.02, rz: 0.02, count: 5 },
      { ...norm({ x: 196, z: 212 }), rx: 0.02, rz: 0.03, count: 7 },
      { ...norm({ x: 146, z: 262 }), rx: 0.02, rz: 0.03, count: 7 },
      { ...norm({ x: 60, z: 122 }), rx: 0.03, rz: 0.02, count: 7 },
    ],
    roads: [
      { from: at(P.comas, -8, 8), to: at(P.sierralumi), width: 3 },
      { from: at(P.sierralumi), to: at(P.puente), width: 3 },
      { from: at(P.puente), to: { dx: 214, dz: 104 }, width: 3 },
      { from: { dx: 214, dz: 104 }, to: at(C, 14, -2), width: 3 },
      { from: at(C, 0, 10), to: at(P.huancayo, 0, -7), width: 3 },
      { from: at(P.huancayo, 0, 8), to: at(P.pucara), width: 3 },
      { from: at(P.pucara), to: at(P.marcavalle), width: 3 },
      { from: at(P.marcavalle), to: at(P.tayacaja), width: 3 },
      { from: at(P.huancayo, -6, 8), to: { dx: BRENA_FORD.x, dz: BRENA_FORD.z }, width: 3 },
      { from: { dx: BRENA_FORD.x, dz: BRENA_FORD.z }, to: at(P.chupaca, 8, 0), width: 3 },
      { from: at(P.chupaca, 2, -8), to: at(P.sicaya, 0, 8), width: 3 },
      { from: at(P.sicaya, 6, -2), to: at(BRENA_HANGING_BRIDGE.a, -2, 1), width: 3 },
      { from: at(P.chupaca, -10, -2), to: at(P.refugio), width: 2 },
      { from: at(P.sicaya, -4, -4), to: at(P.huaripampa, 2, 4), width: 3 },
      { from: at(P.huaripampa, 6, 0), to: at(BRENA_NORTH_BRIDGE.a), width: 3 },
      { from: at(P.huaripampa, -4, -4), to: { dx: PATROL.x, dz: PATROL.z }, width: 2 },
      { from: at(P.chupaca, 4, 9), to: at(P.chongos, 2, -5), width: 3 },
      { from: at(P.chongos, 6, 0), to: at(BRENA_SOUTH_BRIDGE.a), width: 3 },
      { from: at(C, -10, -4), to: at(P.jauja), width: 3 },
      { from: at(P.jauja), to: at(P.tarmatambo), width: 3 },
      { from: at(P.tarmatambo), to: at(P.tarma, 6, 4), width: 3 },
      { from: at(P.tarma, -6, 0), to: at(P.oroya), width: 3 },
    ],
  },
  mapOverrides: {
    vegetationKit: 'andes',
    vegetation: highValleyVegetation(0.35),
    resources: { tree: 0, mine: 0, well: 0, berry: 0, hunt: 0, fishing: 0, scatter: 0 },
  },
  atmosphere: {
    fogDensity: 0.001,
    sunWarmth: 1,
    skyTint: '#c8d1d2',
    naturalLight: { bounce: '#8a8468', ground: { trodden: '#8f7b5c', tilled: '#6c5a3d' } },
  },
  timeOfDay: 'noon',
  startingEra: Era.REPUBLIC,
  unitSpeedScale: 0.75,
  startingResources: { food: 0, wood: 0, silver: 500, stone: 0 },
  start: {
    playerBase: false,
    enemyBase: false,
    enemyOpeningUnits: false,
    openingUnits: false,
    units: [
      { kind: RIFLEMAN, dx: -26, dz: -8, count: 1, tag: 'salazar' },
      { kind: RIFLEMAN, dx: -30, dz: -10, count: 5, tag: 'comunero' },
      { kind: SOLDIER, dx: -24, dz: -12, count: 11 },
      { kind: WORKER, dx: -32, dz: -2, count: 8 },
    ],
  },
  enemy: { active: true, difficulty: 'normal', aggression: 0.8, economy: false, attacks: false, scripted: true },
  tutorial: true,
  modelMission: true,
  introStyle: 'cinema',
  intro: [
    {
      kicker: 'Sierra central · marzo de 1882',
      title: 'Lo que queda',
      text: 'Lima ha caído y el Perú no tiene ejército que oponer. Cáceres se ha retirado a Ayacucho con unos cientos de hombres. En el valle del Mantaro manda una división chilena que vive de lo que quita a los pueblos: ganado, grano, plata.',
      seconds: 16,
      source: 'docs/historia/campanas/brena.md',
      image: 'media/brena/cine-valle.webp',
      motion: 'push',
    },
    {
      kicker: 'El valle ocupado',
      title: 'Una línea demasiado larga',
      text: 'Las guarniciones se estiran desde Marcavalle hasta Tarma, y el único camino a Lima pasa por La Oroya. Entre una y otra hay pueblos que ya no quieren pagar. Un piquete vuelve de la hacienda Runatullo con reses requisadas y tiene que pasar por Comas.',
      seconds: 17,
      source: 'docs/historia/campanas/brena.md',
      map: {
        view: { x: 0, z: 0, size: 320 },
        marks: [
          { x: P.comas.x - 6, z: P.comas.z - 8, label: 'Comas', side: 'player' },
          { x: P.sicaya.x, z: P.sicaya.z - 6, label: 'Sicaya', side: 'player' },
          { x: P.chupaca.x, z: P.chupaca.z + 6, label: 'Chupaca', side: 'player' },
          { x: P.huaripampa.x, z: P.huaripampa.z, label: 'Huaripampa', side: 'player' },
          { x: P.chongos.x, z: P.chongos.z, label: 'Chongos', side: 'player' },
          { x: C.x, z: C.z, label: 'Concepción', side: 'enemy' },
          { x: P.huancayo.x, z: P.huancayo.z, label: 'Huancayo', side: 'enemy' },
          { x: P.marcavalle.x, z: P.marcavalle.z, label: 'Marcavalle', side: 'enemy' },
          { x: P.tarma.x, z: P.tarma.z, label: 'Tarma', side: 'enemy' },
        ],
        routes: [
          {
            side: 'enemy',
            label: 'A La Oroya y Lima',
            dashed: true,
            points: [P.huancayo, C, P.jauja, P.tarmatambo, P.tarma, P.oroya].map(({ x, z }) => ({ x, z })),
            delay: 1.4,
          },
          {
            side: 'enemy',
            label: 'Las reses',
            points: [{ x: 312, z: 12 }, P.comas, P.sierralumi, P.puente, { x: 214, z: 104 }].map(({ x, z }) => ({
              x,
              z,
            })),
            delay: 4.6,
          },
        ],
      },
    },
    {
      kicker: 'Tu mando',
      title: 'Piedras y paciencia',
      text: 'Empiezas con los comuneros de Comas y Ambrosio Salazar: rejones, unos pocos rifles viejos y una ladera llena de piedras. Cada pueblo que prepares o protejas dará hombres. En julio volverá Cáceres, y todo lo que hayas guardado contará.',
      seconds: 15,
      source: 'docs/historia/campanas/brena.md',
      image: 'media/brena/cine-sierralumi.webp',
      motion: 'pan-right',
    },
  ],
  epilogueImage: 'media/brena/intro-epilogo.webp',
  allowedUnits: [],
  allowedBuildings: [],
  allowedTechs: [],
  unitNames: {
    [SOLDIER]: 'Guerrillero',
    [RIFLEMAN]: 'Tirador',
    [WORKER]: 'Comunero',
    [ARTILLERY]: 'Cañón de montaña',
    [CHILE_INFANTE]: 'Infante chileno',
    [CAVALRY]: 'Carabinero de Yungay',
  },
  unitDescriptions: {
    [SOLDIER]: 'Campesino de los pueblos del Mantaro. Pelea de cerca y no gasta cartuchos.',
    [RIFLEMAN]: 'Hombre con rifle: soldado de línea o comunero armado. Cuando se acaban los cartuchos, pelea de cerca.',
    [WORKER]: 'Gente del pueblo que levanta pircas, corta puentes y carga el grano. No combate.',
    [ARTILLERY]: 'Pieza ligera del Ejército del Centro. Dispara a la orden de Cáceres.',
  },
  resourceNames: { silver: 'Cartuchos' },
  resourceIcons: { silver: '🧨' },
  commanderNotes: { caceres: 'Vuelve en el Acto III, con el Ejército del Centro' },
  commanderRoles: { caceres: 'Perú · jefe de la resistencia en la sierra' },
  tagNames: {
    salazar: SALAZAR,
    comunero: 'Comunero con rifle',
    flores: FLORES,
    chasqui: 'Chasqui',
    huaripampa: 'Gente de Huaripampa',
    chongos: 'Gente de Chongos',
    patrulla: 'Patrulla chilena',
    gasto: GASTO,
    carabineros: 'Carabinero de Yungay',
    reses: 'Res requisada',
    familias_sicaya: 'Familia de Sicaya',
    familias_chupaca: 'Familia de Chupaca',
    piezas: 'Cañón de montaña',
    plaza: 'Infante del Chacabuco',
    correos: 'Jinete con el aviso',
    lautaro: 'Infante del Lautaro',
    guarnicion: 'Infante del 2.º de Línea',
    retaguardia: 'Retaguardia chilena',
    enfermos: 'Soldado enfermo de tifus',
    ...Object.fromEntries(STRETCHERS.flatMap((s) => [s.front, s.back]).map((tag) => [tag, 'Camillero'])),
  },
  // Each of them has more to do, or a death of his own that this mission only tells.
  fates: { caceres: 'wounded', salazar: 'wounded', gasto: 'wounded', flores: 'wounded' },
  bystanders: [
    { tag: 'reses' },
    { tag: 'piezas' },
    { tag: 'enfermos' },
    ...TOWNS.map((t) => ({ tag: t.tag })),
    ...VILLAGES.flatMap((v) => ('tag' in v ? [{ tag: v.tag, until: `${v.id}_aviso` }] : [])),
    ...STRETCHERS.flatMap((s) => [{ tag: s.front }, { tag: s.back }]),
  ],
  ammunition: {
    resource: 'silver',
    kinds: [RIFLEMAN],
    perShot: 5,
    pouches: {
      rounds: 40,
      from: 'a3_marcavalle',
      until: 'a3_pucara',
      goal: 'a3_cargas',
      laid: [
        at(P.marcavalle, 4, 4),
        at(P.marcavalle, -3, 8),
        at(P.marcavalle, 1, -13),
        at(P.marcavalle, -7, -19),
        at(P.pucara, 8, 15),
        at(P.pucara, 3, 10),
      ],
    },
  },
  // Lying in wait on the ledge and behind the trench.
  covers: [
    { pos: at(P.galgas), radius: 13, spot: 5, from: 'a1_trinchera', until: 'a1_ahora' },
    { pos: at(BEHIND_THE_TRENCH), radius: 13, spot: 6, from: 'a1_trinchera', until: 'a1_ahora' },
    // The ditch by the road up the river from Huaripampa.
    { pos: at(PATROL_WAY), radius: 10, spot: 6, from: 'a2_norte_aviso', until: 'a2_llegan' },
  ],
  // The adobe walls of Chupaca, for those who wait behind them.
  shelters: [
    {
      x0: P.chupaca.x - 20,
      x1: P.chupaca.x + 20,
      z0: P.chupaca.z - 18,
      z1: P.chupaca.z + 18,
      share: 0.4,
      from: 'a2_casas',
    },
  ],
  lookouts: [
    // The men by a beacon see who comes to their crossing, wherever the rest are.
    ...VILLAGES.map((v) => ({
      pos: at(v.watch),
      radius: 18,
      from: BRENA_SIZE,
      opens: `${v.id}_fogata`,
      closes: 'a2_alturas',
    })),
    // From the slopes over the road out of Tarma, even in the fog, a column is heard and then seen.
    { pos: at(P.oroya, 14, -2), radius: 24, from: 44, opens: 'a5_noche', closes: 'a5_tarma' },
  ],
  fires: [
    { objectiveId: 'a1_ollas', pos: at(POTS), count: 2, until: 'a1_batir' },
    // The beacons, where somebody stacked one, and the smiths who beat hoes into lances.
    ...VILLAGES.flatMap((v) => [
      {
        objectiveId: 'a2_llegan',
        requires: `${v.id}_fogata`,
        pos: at(v.beacon),
        count: 7,
        height: 1.4,
        until: 'a2_alturas',
      },
      { objectiveId: `${v.id}_lanzas`, pos: at(v.forge), count: 1, height: 0.2, until: 'a2_llegan' },
    ]),
    // Chupaca: the thatch of three houses goes first, while the village is held; then the whole of it, to the walls.
    ...BRENA_ROOFS.chupaca
      .filter((_, i) => i % 2 === 0)
      .flatMap((h) => {
        const roof = { pos: at(h), count: 5, height: 4.6, until: 'a2_resiste' };
        // Only once they are in the town: after Carato, or at once where nobody went out to meet them.
        return [
          { objectiveId: 'a2_llano', ...roof },
          { objectiveId: 'a2_llegan', requires: 'a2_casas', ...roof },
        ];
      }),
    ...BRENA_ROOFS.chupaca.map((h) => ({
      objectiveId: 'a2_resiste',
      pos: at(h),
      count: 5,
      height: 1.2,
      until: 'a2_alturas',
    })),
    { objectiveId: 'a4_cerco', pos: at(BARRACKS), count: 6, height: 2.6, until: 'a5_noche' },
  ],
  markers: [
    { kind: 'sown', plots: BRENA_PLOTS, crops: ['maize', 'potato', 'bean'] },
    // Straw in the villages, tile in the towns of the road; the two that burn lose theirs with the walls.
    {
      kind: 'roofs',
      tile: false,
      houses: (['comas', 'sicaya', 'huaripampa', 'chongos', 'pucara'] as const).flatMap((town) => BRENA_ROOFS[town]),
    },
    { kind: 'roofs', tile: true, houses: [...BRENA_ROOFS.huancayo, ...BRENA_ROOFS.tarma] },
    { kind: 'roofs', tile: false, houses: BRENA_ROOFS.chupaca, until: 'a2_resiste' },
    { kind: 'roofs', tile: true, houses: BRENA_ROOFS.concepcion, until: 'a4_cerco' },
    { kind: 'hanging_bridge', ...BRENA_HANGING_BRIDGE, until: 'a2_centro_puente' },
    { kind: 'hanging_bridge', ...BRENA_NORTH_BRIDGE, until: 'a2_norte_puente' },
    { kind: 'hanging_bridge', ...BRENA_SOUTH_BRIDGE, until: 'a2_sur_puente' },
    ...VILLAGES.map((v) => ({
      kind: 'beacon' as const,
      at: [v.beacon],
      from: `${v.id}_fogata`,
      until: 'a2_alturas',
    })),
    ...TRENCH.map((t) => ({ kind: 'pirca' as const, ...t, from: 'a1_trinchera', until: 'a1_batir' })),
    { kind: 'flag', nation: 'chile', at: spot(P.marcavalle, -1, -4), until: 'a3_marcavalle' },
    { kind: 'flag', nation: 'peru', at: spot(P.marcavalle, -1, -4), from: 'a3_marcavalle' },
    { kind: 'flag', nation: 'chile', at: spot(BARRACKS, -4.6, 3.4), until: 'a4_cerco' },
    { kind: 'flag', nation: 'chile', at: spot(P.tarma, 5, -5), until: 'a5_niebla' },
    { kind: 'flag', nation: 'peru', at: spot(P.tarma, 5, -5), from: 'a5_tarma' },
    { kind: 'crates', at: [spot(P.tarma, -5, 6), spot(P.tarma, -8, 4)] },
    ...STRETCHERS.map((s) => ({ kind: 'stretcher' as const, ...s })),
  ],
  objectives: [
    // --- Act I: Sierralumi ---
    {
      ...work(
        'a1_galgas',
        at(P.galgas, -1, -3),
        10,
        4,
        22,
        'Acto I · Amontona galgas en el saliente: manda a 4 comuneros',
      ),
      raisesPhase: 'galgas',
    },
    work(
      'a1_trinchera',
      at({ x: 230, z: 91 }),
      10,
      3,
      18,
      'Acto I · Cierra el camino pasado el puente: 3 comuneros a la pirca',
    ),
    {
      ...work('a1_ollas', at(POTS), 6, 1, 6, 'Acto I · Pon a humear cuatro ollas en Comas: basta un comunero'),
      optional: true,
      reward: 'Los chilenos creerán que el pueblo se prepara y entrarán deprisa y juntos en el desfiladero',
    },
    stand('a1_ocultos', at(P.galgas), 13, 8, 3, 'Acto I · Esconde a 8 hombres en el saliente, sobre el camino'),
    {
      id: 'a1_ahora',
      kind: 'signal',
      hidden: true,
      title: 'Acto I · Suelta las galgas cuando pasen por debajo',
      call: { label: '¡Soltad las galgas!', hint: 'Solo hay una carga. Espera a que estén bajo el saliente.' },
    },
    {
      id: 'a1_batir',
      kind: 'destroy',
      entityTag: 'carabineros',
      routCounts: true,
      hidden: true,
      title: 'Acto I · Bate a los Carabineros de Yungay: que no salgan del desfiladero',
    },
    {
      id: 'a1_comas',
      kind: 'signal',
      group: 'carabinas',
      hidden: true,
      title: 'Acto I · Deja las carabinas en Comas',
      call: { label: 'Para Comas', hint: 'Los de Comas bajarán mejor armados cuando toque ir a Concepción.' },
    },
    {
      id: 'a1_valle',
      kind: 'signal',
      group: 'carabinas',
      hidden: true,
      title: 'Acto I · Reparte las carabinas en el valle',
      call: {
        label: 'Para el valle',
        hint: 'Tiradores en Chupaca en abril y en Marcavalle en julio. Comas se queda con rejones.',
      },
    },
    // --- Act II: every village its own band ---
    {
      id: 'a2_dias',
      kind: 'wait',
      time: 105,
      countdown: 'always',
      hidden: true,
      title: 'Acto II · Prepara los pueblos: cada uno tiene manos para una sola tarea',
    },
    ...VILLAGES.flatMap((v): ObjectiveDef[] => [
      ...('tag' in v
        ? [
            {
              id: `${v.id}_aviso`,
              kind: 'reach' as const,
              pos: at(v.place),
              radius: 9,
              hidden: true,
              optional: true,
              tracked: true,
              title: `Acto II · Alza a ${v.name}: manda un chasqui`,
              reward: `6 guerrilleros y 4 comuneros de ${v.name}`,
            },
          ]
        : []),
      {
        ...work(
          `${v.id}_puente`,
          at(v.bridge.at),
          8,
          3,
          20,
          `Acto II · Corta el puente de ${v.bridge.name}: 3 comuneros a la cabecera`,
        ),
        hidden: true,
        optional: true,
        reward: v.bridge.reward,
      },
      {
        ...work(
          `${v.id}_fogata`,
          at(v.beacon),
          8,
          3,
          16,
          `Acto II · Prepara la fogata de ${v.name}: 3 comuneros al cerro`,
        ),
        hidden: true,
        optional: true,
        reward: 'Verás quién cruza por ese lado, y el humo juntará 6 hombres en Chupaca',
      },
      {
        ...work(
          `${v.id}_lanzas`,
          at(v.forge),
          7,
          3,
          20,
          `Acto II · Forja lanzas en ${v.name}: 3 comuneros a la fragua`,
        ),
        hidden: true,
        optional: true,
        reward: '4 guerrilleros más, desde ahora',
      },
    ]),
    {
      id: 'a2_patrulla',
      kind: 'destroy',
      entityTag: 'patrulla',
      routCounts: true,
      hidden: true,
      optional: true,
      title: 'Acto II · Embosca a la patrulla: escóndete junto al camino, río arriba de Huaripampa',
      reward: 'Sus rifles arman a 3 comuneros',
    },
    {
      id: 'a2_carato',
      kind: 'signal',
      group: 'parte',
      hidden: true,
      title: 'Acto II · Da batalla en el llano de Carato',
      call: {
        label: 'A Carato',
        hint: 'Lejos de las casas: las familias y el grano ganan tiempo. Pero en el llano no hay dónde cubrirse de los cañones.',
      },
    },
    {
      id: 'a2_casas',
      kind: 'signal',
      group: 'parte',
      hidden: true,
      title: 'Acto II · Espera entre las casas de Chupaca',
      call: {
        label: 'En Chupaca',
        hint: 'Las tapias paran más de la mitad de las balas. Pero llegarán antes al pueblo.',
      },
    },
    ...TOWNS.map((t): ObjectiveDef => ({
      id: t.id,
      kind: 'reach',
      pos: at(t.place),
      radius: 6,
      hidden: true,
      optional: true,
      title: `Acto II · Saca a las familias de ${t.name}: manda a alguien a avisar`,
      reward: `${t.count} familias a salvo, y 3 guerrilleros más en julio`,
    })),
    {
      ...work('a2_grano', at(P.chupaca, -4, 6), 9, 3, 24, 'Acto II · Esconde el grano de Chupaca: 3 comuneros'),
      hidden: true,
      optional: true,
      reward: 'Con qué comer: 4 soldados más se quedan con Cáceres',
    },
    {
      id: 'a2_llegan',
      kind: 'wait',
      time: 60,
      countdown: 'always',
      hidden: true,
      title: 'Acto II · Tres columnas chilenas buscan cómo cruzar el Mantaro',
    },
    {
      ...stand('a2_llano', at(P.carato), 17, 4, 24, 'Acto II · Aguanta en el llano de Carato'),
      optional: true,
      tracked: true,
      reward: 'Cada minuto aquí es un minuto más para las familias',
    },
    stand('a2_resiste', at(P.chupaca, 6, 0), 26, 4, 30, 'Acto II · Aguanta en Chupaca para que las familias se alejen'),
    stand('a2_alturas', at(P.refugio, 6, 4), 20, 4, 4, 'Acto II · Retira a los tuyos a las alturas del poniente'),
    // --- Act III: 9 July ---
    {
      ...stand(
        'a3_flanco',
        at(P.flanco),
        13,
        8,
        2,
        'Acto III · Rodea por las alturas con Tafur: 8 hombres sobre Marcavalle',
      ),
      optional: true,
      reward: 'Si el cañonazo los encuentra rodeados, la sorpresa será completa',
    },
    {
      id: 'a3_fuego',
      kind: 'signal',
      hidden: true,
      title: 'Acto III · Da la señal: el primer cañonazo, a las cinco y media',
      call: { label: 'Fuego', hint: 'Mejor cuando Tafur esté en su sitio. Si no, atacarás solo de frente.' },
    },
    {
      id: 'a3_marcavalle',
      kind: 'reach',
      pos: at(P.marcavalle),
      radius: 15,
      clearEnemies: true,
      clearRadius: 22,
      hidden: true,
      title: 'Acto III · Toma Marcavalle',
    },
    {
      id: 'a3_cargas',
      kind: 'deliver',
      resource: 'silver',
      count: 160,
      optional: true,
      hidden: true,
      title: 'Acto III · Recoge las municiones que dejan en la fuga: pasa junto a ellas',
      reward: 'Cada carga da 40 cartuchos',
    },
    {
      id: 'a3_auxilio',
      kind: 'wait',
      time: 40,
      countdown: true,
      hidden: true,
      optional: true,
      title: 'Acto III · Sale el auxilio de Huancayo',
    },
    {
      id: 'a3_pucara',
      kind: 'reach',
      pos: at(P.pucara),
      radius: 15,
      clearEnemies: true,
      clearRadius: 22,
      hidden: true,
      title: 'Acto III · Persíguelos hasta Pucará',
    },
    // --- Act IV: Concepción ---
    ...MOUTHS.map((m): ObjectiveDef => ({
      id: m.id,
      kind: 'reach',
      pos: at(m.place),
      radius: 8,
      clearEnemies: true,
      clearRadius: 9,
      hidden: true,
      title: `Acto IV · Toma la entrada ${m.side} de la plaza`,
    })),
    {
      id: 'a4_correos',
      kind: 'destroy',
      entityTag: 'correos',
      optional: true,
      hidden: true,
      title: 'Acto IV · Corta el paso a los jinetes: van a pedir auxilio a Huancayo',
      reward: 'Del Canto tardará en saberlo, y Tarma tendrá menos defensores',
    },
    stand('a4_cerco', at(C), 22, 5, 60, 'Acto IV · Cerca el cuartel hasta que caiga la noche'),
    // --- Act V: the fog ---
    {
      id: 'a5_tarmatambo',
      kind: 'signal',
      group: 'tarma',
      hidden: true,
      title: 'Acto V · Ataca por Tarmatambo: el camino, de frente',
      call: {
        label: 'Por Tarmatambo',
        hint: 'El camino más corto, contra una compañía atrincherada en las ruinas. Le llegará auxilio de Tarma.',
      },
    },
    {
      id: 'a5_sanjuan',
      kind: 'signal',
      group: 'tarma',
      hidden: true,
      title: 'Acto V · Sube a San Juan Cruz: la altura que domina Tarma',
      call: {
        label: 'Por San Juan Cruz',
        hint: 'Más rodeo y menos guardia. Pero dos compañías subirán a quitártela.',
      },
    },
    {
      ...stand(
        'a5_ruinas',
        at(P.tarmatambo, 4, 6),
        22,
        5,
        50,
        'Acto V · Aprieta a los de Tarmatambo: aguanta ante sus trincheras hasta la tarde',
      ),
      group: 'tarma',
    },
    {
      ...stand('a5_altura', at(P.sanJuanCruz), 14, 5, 35, 'Acto V · Toma San Juan Cruz y aguanta el contraataque'),
      clearEnemies: true,
      group: 'tarma',
    },
    { id: 'a5_noche', kind: 'wait', time: 24, hidden: true, title: 'Acto V · Anochece y cae la niebla' },
    {
      id: 'a5_niebla',
      kind: 'wait',
      time: 95,
      countdown: 'always',
      hidden: true,
      title: 'Acto V · El ataque será al amanecer',
    },
    {
      id: 'a5_retaguardia',
      kind: 'destroy',
      entityTag: 'retaguardia',
      routCounts: true,
      optional: true,
      hidden: true,
      title: 'Acto V · Hostiga la retaguardia: acércate al camino de La Oroya',
      reward: 'El valle recupera el ganado. Los enfermos van desarmados: nadie los toca',
    },
    {
      id: 'a5_tarma',
      kind: 'reach',
      entityTag: 'caceres',
      pos: at(P.tarma),
      radius: 14,
      hidden: true,
      title: 'Acto V · Entra en Tarma con Cáceres',
    },
  ],
  triggers: [
    // --- Act I ---
    {
      id: 't_ladera',
      condition: { type: 'time', seconds: 0.3 },
      // They were born here: the ground is known, not who walks on it.
      effects: [{ type: 'explore', pos: { dx: BRENA_SIZE / 2, dz: BRENA_SIZE / 2 }, radius: BRENA_SIZE }],
    },
    {
      id: 't_comas',
      condition: { type: 'time', seconds: 3 },
      effects: [
        say(
          SALAZAR,
          '—Vuelven de Runatullo con nuestras reses. Son unos treinta y cinco, a caballo y con carabina. Nosotros tenemos la ladera.',
          8,
        ),
        say('Comuneros', '—Arriba, piedras. Abajo, el puente. Que entren todos y que no salga ninguno.', 6),
      ],
    },
    { id: 't_piedras', condition: done('a1_galgas'), effects: [{ type: 'site_phase', phase: 'galgas' }] },
    {
      id: 't_ollas',
      condition: done('a1_ollas'),
      effects: [say('Comuneros', '—Agua y paja mojada: mucho humo y ninguna sopa. Que piensen que somos mil.', 6)],
    },
    {
      id: 't_listos',
      condition: done('a1_trinchera'),
      requiresAll: ['a1_galgas'],
      effects: [open('a1_ocultos'), say(SALAZAR, '—Arriba, y al suelo. Nadie tira hasta que caigan las piedras.', 5)],
    },
    {
      id: 't_vienen',
      condition: done('a1_ocultos'),
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: [{ kind: CAVALRY, count: 9, tag: 'carabineros' }],
          pos: { dx: 214, dz: 104 },
          spawn: { dx: 306, dz: 22 },
          target: { dx: 214, dz: 104 },
          press: true,
          quiet: true,
        },
        post({ dx: 312, dz: 14 }, [{ kind: CARAVAN, count: 5, tag: 'reses' }], 4),
        walk(1, 'reses', at(P.sierralumi, 6, -6), { pace: 1.6 }),
        say('Comuneros', '—¡Ya vienen! Traen las reses por delante. No, por detrás. ¡Silencio!', 5),
        open('a1_batir'),
        open('a1_ahora'),
      ],
    },
    // Forgotten or left too late: the men on the ledge let go by themselves as the first rider reaches the bridge.
    {
      id: 't_solas',
      condition: { type: 'enemy_in_area', pos: at(P.puente), radius: 6 },
      requiresAll: ['a1_ocultos'],
      unlessAny: ['a1_ahora'],
      effects: [close('a1_ahora')],
    },
    {
      id: 't_galgas',
      condition: done('a1_ahora'),
      unlessAny: ['a1_ollas', 'a1_batir'],
      effects: [
        ...UNDER_THE_LEDGE.map((p): TriggerEffect => ({ type: 'strike', pos: at(p), radius: 9, damage: 110 })),
        { type: 'site_phase', phase: 'valle' },
        say(SALAZAR, '—¡Ahora! ¡Al camino!', 4),
      ],
    },
    {
      id: 't_galgas_humo',
      condition: done('a1_ahora'),
      requiresAll: ['a1_ollas'],
      unlessAny: ['a1_batir'],
      effects: [
        ...UNDER_THE_LEDGE.map((p): TriggerEffect => ({ type: 'strike', pos: at(p), radius: 11, damage: 150 })),
        { type: 'site_phase', phase: 'valle' },
        say(SALAZAR, '—¡Venían corriendo! ¡Todos dentro! ¡Al camino!', 4),
      ],
    },
    {
      id: 't_sierralumi',
      condition: done('a1_batir'),
      effects: [
        { type: 'site_phase', phase: 'valle' },
        close('a1_ahora'),
        close('a1_ollas', 'fail'),
        walk(1, 'carabineros', { dx: 170, dz: 150 }),
        walk(1, 'reses', at(P.comas, 3, 5), { pace: 2.4 }),
        say(
          SALAZAR,
          '—Las reses, a sus dueños. Y estas carabinas… En el valle no tienen con qué. Pero han caído aquí, y aquí volverán a buscarlas.',
          9,
        ),
        open('a1_comas'),
        open('a1_valle'),
      ],
    },
    {
      id: 't_para_comas',
      condition: done('a1_comas'),
      unlessAny: ['a1_valle'],
      effects: [close('a1_valle', 'fail'), say('Comuneros', '—De aquí no salen. Ya diremos nosotros cuándo bajan.', 5)],
    },
    {
      id: 't_para_valle',
      condition: done('a1_valle'),
      unlessAny: ['a1_comas'],
      effects: [close('a1_comas', 'fail'), say('Comuneros', '—Os las lleváis todas. Acordaos de quién las ganó.', 5)],
    },
    {
      id: 't_sin_comas',
      condition: { type: 'army_below', count: 5 },
      unlessAny: ['a1_batir'],
      effects: [
        { type: 'defeat', text: 'Los comuneros de Comas se dispersan. El piquete llega a Concepción con el ganado.' },
      ],
    },
    // --- Act II ---
    ...(['a1_comas', 'a1_valle'] as const).map((way): TriggerDef => ({
      id: `t_acto2_${way}`,
      condition: done(way),
      effects: [
        ...clear(1),
        ...clear(0, 'salazar'),
        {
          type: 'act',
          kicker: 'Acto II · 10 de abril de 1882',
          title: 'Cada pueblo, su guerrilla',
          image: 'media/brena/intro-cabildo.webp',
          text: 'La noticia de Sierralumi corre por el valle. En la orilla oeste los pueblos se reúnen en cabildo, nombran jefes y se niegan a pagar cupos. Chupaca elige a Manuel María Flores. En Huancayo, al otro lado del río, Del Canto prepara el castigo.',
        },
        join(at(MUSTER), [{ kind: RIFLEMAN, count: 1, tag: 'flores' }], 1),
        join(at(MUSTER, 2, 3), [{ kind: SOLDIER, count: 10 }], 5),
        join(at(MUSTER, 5, -2), [{ kind: RIFLEMAN, count: way === 'a1_valle' ? 10 : 5, tag: 'comunero' }], 4),
        join(at(MUSTER, 4, -6), [{ kind: WORKER, count: 4 }], 3),
        join(at(MUSTER, -5, -1), [{ kind: WORKER, count: 2, tag: 'chasqui' }], 1.5),
        ...TOWNS.map((t) => join(at(t.place, -4, 0), [{ kind: WORKER, count: t.count, tag: t.tag }], 5)),
        ...VILLAGES.flatMap((v) =>
          'tag' in v
            ? [
                join(
                  at(v.place, -1, 1),
                  [
                    { kind: SOLDIER, count: 6, tag: v.tag },
                    { kind: WORKER, count: 4, tag: v.tag },
                  ],
                  5,
                ),
              ]
            : [],
        ),
        post(at(PATROL), [{ kind: CHILE_INFANTE, count: 4, tag: 'patrulla' }], 3),
        look(MUSTER),
        say(
          FLORES,
          '—Si vienen, vendrán por tres sitios. Un chasqui a Huaripampa y otro a Chongos: que cada pueblo haga lo suyo, y que lo haga ya.',
          8,
        ),
        open('a2_dias'),
        open('a2_norte_aviso'),
        open('a2_sur_aviso'),
        ...TASKS.map((task) => open(`a2_centro_${task}`)),
      ],
    })),
    ...VILLAGES.flatMap((v): TriggerDef[] =>
      'tag' in v
        ? [
            {
              id: `t_${v.id}_aviso`,
              condition: done(`${v.id}_aviso`),
              effects: [
                ...TASKS.map((task) => open(`${v.id}_${task}`)),
                v.id === 'a2_norte'
                  ? say(
                      MENDOZA,
                      '—Huaripampa está en pie. Río arriba hay una patrulla arreglando el puente de Llocllapampa. Volverá por la orilla.',
                      7,
                    )
                  : say(ALIAGA, '—Chongos responde. Decidnos qué queréis: el puente, la fogata o lanzas.', 5),
              ],
            },
          ]
        : [],
    ),
    // One task for each village: the hands that did it have no time for another.
    ...VILLAGES.flatMap((v) =>
      TASKS.map((task): TriggerDef => {
        const others = TASKS.filter((other) => other !== task).map((other) => `${v.id}_${other}`);
        return {
          id: `t_${v.id}_${task}`,
          condition: done(`${v.id}_${task}`),
          unlessAny: others,
          effects: [
            ...others.map((id) => close(id, 'fail')),
            ...(task === 'lanzas' ? [join(at(v.forge), [{ kind: SOLDIER, count: 4 }], 3)] : []),
            say(
              'Comuneros',
              {
                puente:
                  v.id === 'a2_centro'
                    ? '—Tres generaciones cruzando por él. Ahí va, al río.'
                    : `—El puente de ${v.bridge.name}, abajo. Que se mojen.`,
                fogata: '—Leña seca, y encima ichu mojado. Se verá el humo desde Chupaca.',
                lanzas: '—Rejas, picos, lo que haya. Con un palo largo, todo es lanza.',
              }[task],
              5,
            ),
          ],
        };
      }),
    ),
    // --- The patrol of Llocllapampa
    {
      id: 't_patrulla',
      condition: done('a2_norte_aviso'),
      unlessAny: ['a2_llegan'],
      effects: [open('a2_patrulla')],
    },
    {
      id: 't_patrulla_vuelve',
      condition: { type: 'objective', objectiveId: 'a2_patrulla', state: 'activate', after: 26 },
      effects: [
        walk(1, 'patrulla', at(BRENA_NORTH_BRIDGE.a, -3, 1), { pace: 1.1 }),
        say(MENDOZA, '—Ya vuelven, con las herramientas al hombro. Quietos hasta que pasen por delante.', 5),
      ],
    },
    {
      id: 't_patrulla_cae',
      condition: done('a2_patrulla'),
      effects: [
        join(at(PATROL_WAY, 2, 6), [{ kind: RIFLEMAN, count: 3, tag: 'comunero' }], 3),
        say(MENDOZA, '—Cuatro rifles menos allá y tres más aquí. Ahora sí que vendrán.', 5),
      ],
    },
    {
      id: 't_patrulla_pasa',
      condition: { type: 'unit_near', entityTag: 'patrulla', pos: at(BRENA_NORTH_BRIDGE.a), radius: 7 },
      unlessAny: ['a2_patrulla'],
      effects: [
        { type: 'withdraw', owner: 1, entityTag: 'patrulla', pos: at(BRENA_NORTH_BRIDGE.b), disband: true },
        close('a2_patrulla', 'fail'),
        say(MENDOZA, '—Han pasado. En Jauja sabrán esta noche que estamos en armas.', 5),
      ],
    },
    // --- The news of the 16th
    {
      id: 't_parte',
      condition: done('a2_dias'),
      effects: [
        say(
          ALIAGA,
          '—¡Parte de la Comandancia, 16 de abril! Tomás Patiño viene por Ñahuinpuquio y el general Cáceres se ha puesto en marcha contra Huancayo.',
          9,
        ),
        say(FLORES, '—¿Quién los ha visto? —Nadie. Lo dice el papel.', 5),
        open('a2_llegan'),
        open('a2_carato'),
        open('a2_casas'),
        ...TOWNS.map((t) => open(t.id)),
        open('a2_grano'),
      ],
    },
    {
      id: 't_a_carato',
      condition: done('a2_carato'),
      unlessAny: ['a2_casas'],
      effects: [
        close('a2_casas', 'fail'),
        say(
          FLORES,
          '—Si el general viene, que nos encuentre en el campo. ¡A Carato! Las familias, mientras, al cerro.',
          6,
        ),
      ],
    },
    {
      id: 't_en_las_casas',
      condition: done('a2_casas'),
      unlessAny: ['a2_carato'],
      effects: [
        close('a2_carato', 'fail'),
        say(FLORES, '—Un papel no pelea. Los esperamos aquí, detrás de las tapias, y que la gente salga ya.', 6),
      ],
    },
    // Nobody gave the word: they are caught in the town.
    {
      id: 't_sin_decidir',
      condition: done('a2_llegan'),
      unlessAny: ['a2_carato', 'a2_casas'],
      effects: [close('a2_casas')],
    },
    // The bridge of Sicaya stands: they are across it before anyone expects them.
    {
      id: 't_cruzan_puente',
      condition: { type: 'objective', objectiveId: 'a2_llegan', state: 'activate', after: 44 },
      unlessAny: ['a2_centro_puente'],
      effects: [
        say('Comuneros', '—¡Están pasando por el puente de Sicaya!', 4),
        column(at(P.sicaya, 15, -6), at(P.chupaca, 4, -4), [{ kind: CHILE_INFANTE, count: 2, tag: 'castigo' }]),
      ],
    },
    {
      id: 't_columna_norte',
      condition: { type: 'objective', objectiveId: 'a2_llegan', state: 'activate', after: 54 },
      unlessAny: ['a2_norte_puente'],
      effects: [
        column(at(BRENA_NORTH_BRIDGE.a), at(P.chupaca, 2, -4), [{ kind: CHILE_INFANTE, count: 2, tag: 'castigo' }]),
      ],
    },
    {
      id: 't_columna_sur',
      condition: { type: 'objective', objectiveId: 'a2_llegan', state: 'activate', after: 58 },
      unlessAny: ['a2_sur_puente'],
      effects: [
        column(at(BRENA_SOUTH_BRIDGE.a), at(P.carato), [
          { kind: CHILE_INFANTE, count: 2, tag: 'castigo' },
          { kind: CAVALRY, count: 1, tag: 'castigo' },
        ]),
      ],
    },
    // Chacahuaro is down: the southern column fords the river and comes last.
    {
      id: 't_columna_sur_vado',
      condition: { type: 'objective', objectiveId: 'a2_resiste', state: 'activate', after: 12 },
      requiresAll: ['a2_sur_puente'],
      effects: [
        say('Comuneros', '—¡Los del sur han encontrado un vado!', 4),
        column(at(P.carato, 24, 10), at(P.chupaca, 4, 6), [{ kind: CHILE_INFANTE, count: 2, tag: 'castigo' }]),
      ],
    },
    ...VILLAGES.map((v): TriggerDef => ({
      id: `t_${v.id}_humo`,
      condition: done('a2_llegan'),
      requiresAll: [`${v.id}_fogata`],
      effects: [
        join(at(CALLED, 0, (VILLAGES.indexOf(v) - 1) * 5), [{ kind: SOLDIER, count: 6 }], 3),
        say(
          'Comuneros',
          v.id === 'a2_centro' ? '—¡Fuego en el cerro! ¡A Chupaca todos!' : `—¡Humo en ${v.name}! ¡Vienen por ahí!`,
          4,
        ),
      ],
    })),
    ...TOWNS.map((t, i): TriggerDef => ({
      id: `t_salen_${i}`,
      condition: done(t.id),
      effects: [
        walk(0, t.tag, at(P.refugio, i ? 2 : -4, i ? 6 : -10), { pace: 2.2 }),
        say(
          i ? 'Familias de Chupaca' : 'Familias de Sicaya',
          i ? '—La iglesia no, al cerro. Coged a los viejos primero.' : '—¿Y las casas? —Las casas no andan. ¡Vamos!',
          5,
        ),
      ],
    })),
    ...TOWNS.map((t, i): TriggerDef => ({
      id: `t_quedan_${i}`,
      condition: { type: 'objective', objectiveId: 'a2_resiste', state: 'activate', after: 8 },
      unlessAny: [t.id],
      effects: [
        close(t.id, 'fail'),
        { type: 'withdraw', owner: 0, entityTag: t.tag, pos: at(P.comas), disband: true },
        say(FLORES, `—En ${t.name} no dio tiempo. Que cada uno se esconda donde pueda.`, 5),
      ],
    })),
    {
      id: 't_grano',
      condition: done('a2_grano'),
      effects: [say('Comuneros', '—Tapado y con estiércol encima. Que lo busquen.', 5)],
    },
    {
      id: 't_llegan',
      condition: done('a2_llegan'),
      effects: [
        ...VILLAGES.flatMap((v) => [
          ...('tag' in v ? [close(`${v.id}_aviso`, 'fail')] : []),
          ...TASKS.map((task) => close(`${v.id}_${task}`, 'fail')),
        ]),
        close('a2_patrulla', 'fail'),
        say(FLORES, '—La caballería ha encontrado el vado. ¿Y Cáceres? —En Ayacucho. No viene nadie.', 6),
      ],
    },
    // Nobody called them: some come by themselves, with nothing prepared.
    ...VILLAGES.flatMap((v, i) =>
      'tag' in v
        ? [
            {
              id: `t_${v.id}_solos`,
              condition: done('a2_llegan'),
              unlessAny: [`${v.id}_aviso`],
              effects: [
                { type: 'withdraw', owner: 0, entityTag: v.tag, pos: at(P.refugio), disband: true },
                join(at(CALLED, 4, (i - 1) * 4), [{ kind: SOLDIER, count: 6 }], 3),
                say('Comuneros', `—Los de ${v.name} vienen sin que nadie los llamara.`, 4),
              ],
            } satisfies TriggerDef,
          ]
        : [],
    ),
    // Carato: a pitched battle against guns.
    {
      id: 't_batalla',
      condition: done('a2_llegan'),
      requiresAll: ['a2_carato'],
      unlessAny: ['a2_casas'],
      effects: [
        column(at(BRENA_FORD, -14, 6), at(P.carato), [{ kind: CAVALRY, count: 3, tag: 'castigo' }]),
        column(at(BRENA_FORD, -12, 0), at(P.carato), [{ kind: CHILE_INFANTE, count: 5, tag: 'castigo' }]),
        open('a2_llano'),
      ],
    },
    {
      id: 't_canones',
      condition: opened('a2_llano'),
      repeat: true,
      cooldown: 8,
      maxFires: 3,
      unlessAny: ['a2_llano'],
      effects: [shell(P.carato, 4, -4, 18), shell(P.carato, -5, 5, 18)],
    },
    {
      id: 't_repliegue',
      condition: done('a2_llano'),
      effects: [say(FLORES, '—¡No hay más que hacer aquí! ¡A las casas, y sin dar la espalda!', 5), open('a2_resiste')],
    },
    {
      id: 't_a_las_casas',
      condition: done('a2_llegan'),
      requiresAll: ['a2_casas'],
      unlessAny: ['a2_carato'],
      effects: [
        close('a2_llano', 'fail'),
        column(at(BRENA_FORD, -10, -2), at(P.chupaca, 6, 0), [{ kind: CAVALRY, count: 3, tag: 'castigo' }]),
        column(at(BRENA_FORD, -8, 4), at(P.chupaca, 4, 2), [{ kind: CHILE_INFANTE, count: 3, tag: 'castigo' }]),
        open('a2_resiste'),
      ],
    },
    {
      id: 't_mas_castigo',
      condition: { type: 'objective', objectiveId: 'a2_resiste', state: 'activate', after: 6 },
      repeat: true,
      cooldown: 22,
      maxFires: 2,
      unlessAny: ['a2_alturas'],
      effects: [
        column(at(BRENA_FORD, -10, 0), at(P.chupaca, 4, 2), [{ kind: CHILE_INFANTE, count: 2, tag: 'castigo' }]),
      ],
    },
    {
      id: 't_arde',
      condition: done('a2_resiste'),
      effects: [
        close('a2_grano', 'fail'),
        { type: 'site_phase', phase: 'chupaca' },
        // They stay to sack the town.
        walk(1, 'castigo', at(P.chupaca, 4, 0)),
        say(FLORES, '—Están quemando las casas. Ya no hay nada que guardar aquí. ¡Al cerro!', 6),
        open('a2_alturas'),
      ],
    },
    {
      id: 't_sin_valle',
      condition: { type: 'army_below', count: 3 },
      requiresAll: ['a2_dias'],
      unlessAny: ['a2_alturas'],
      effects: [
        {
          type: 'defeat',
          text: 'La guerrilla del poniente ha caído entera en Chupaca. Nadie más se alzará en el valle.',
        },
      ],
    },
    // --- Act III ---
    {
      id: 't_acto3',
      condition: done('a2_alturas'),
      effects: [
        ...clear(1),
        ...clear(0, 'flores', ...TOWNS.map((t) => t.tag)),
        { type: 'environment', event: 'nightfall' },
        {
          type: 'act',
          kicker: 'Acto III · 9 de julio de 1882',
          title: 'Las cinco y media',
          image: 'media/brena/intro-marcavalle.webp',
          closing: {
            act: 'Acto II · Cada pueblo, su guerrilla',
            text: 'Chupaca ardió varios días. Murieron unos cuatrocientos comuneros. A Vicente Samaniego y a otros dos jefes de Sicaya los fusilaron en Huancayo. La orilla oeste no volvió a alzarse hasta julio.',
            basis: 'Documentado: Manrique (1978) da la cifra; los «tres héroes de Sicaya» se recuerdan cada abril.',
          },
          text: 'Cáceres ha rehecho su ejército en Ayacucho y ha vuelto. En los cuarteles chilenos el tifus mata más que las balas, y Del Canto tiene orden de replegarse. Cáceres quiere golpear antes, en todas partes a la vez: Máximo Tafur en el puente de La Oroya, Gastó en Concepción y él aquí, en Marcavalle.',
        },
        { type: 'resources', amount: { silver: 900 } },
        join(at(P.tayacaja, 0, 0), [{ kind: RIFLEMAN, count: 1, tag: 'caceres' }], 1),
        join(at(P.tayacaja, -3, 2), [{ kind: RIFLEMAN, count: 15 }], 6),
        join(at(P.tayacaja, 6, 2), [{ kind: SOLDIER, count: 6 }], 4),
        join(at(P.tayacaja, -6, -9), [{ kind: ARTILLERY, count: 1, tag: 'piezas' }], 1),
        join(at(P.tayacaja, 1, -11), [{ kind: ARTILLERY, count: 1, tag: 'piezas' }], 1),
        join(at(P.flanco, 14, 26), [{ kind: SOLDIER, count: 8 }], 5),
        post(at(P.marcavalle, 0, 4), [{ kind: CHILE_INFANTE, count: 14, tag: 'santiago' }], 8),
        post(at(P.pucara, 2, 2), [{ kind: CHILE_INFANTE, count: 11, tag: 'santiago' }], 7),
        look(P.tayacaja),
        say(
          CACERES,
          '—Yo, por la derecha con los cañones. Manuel Tafur, por las alturas de la izquierda. Al primer cañonazo, todos.',
          8,
        ),
        open('a3_flanco'),
        open('a3_fuego'),
      ],
    },
    // What April saved comes down with Tafur in July.
    ...TOWNS.map((t, i): TriggerDef => ({
      id: `t_hombres_${i}`,
      condition: opened('a3_fuego'),
      requiresAll: [t.id],
      effects: [join(at(P.flanco, 10 + i * 6, 30), [{ kind: SOLDIER, count: 3 }], 3)],
    })),
    // And so do the two that had something ready, whatever it was.
    ...VILLAGES.flatMap((v, i) =>
      'tag' in v
        ? TASKS.map((task): TriggerDef => ({
            id: `t_julio_${v.id}_${task}`,
            condition: opened('a3_fuego'),
            requiresAll: [`${v.id}_${task}`],
            effects: [join(at(P.flanco, 4 + i * 6, 26), [{ kind: SOLDIER, count: 3 }], 3)],
          }))
        : [],
    ),
    {
      id: 't_soldados',
      condition: opened('a3_fuego'),
      requiresAll: ['a2_grano'],
      effects: [join(at(P.tayacaja, -10, 4), [{ kind: RIFLEMAN, count: 4 }], 3)],
    },
    {
      id: 't_carabinas_valle',
      condition: opened('a3_fuego'),
      requiresAll: ['a1_valle'],
      unlessAny: ['a1_comas'],
      effects: [join(at(P.flanco, 18, 24), [{ kind: RIFLEMAN, count: 5, tag: 'comunero' }], 3)],
    },
    {
      id: 't_fuego',
      condition: done('a3_fuego'),
      effects: [
        { type: 'environment', event: 'dawn' },
        shell(P.marcavalle, 2, 6),
        shell(P.marcavalle, -4, 0),
        say(CACERES, '—¡Fuego! ¡Arriba, muchachos, a Marcavalle!', 4),
        open('a3_marcavalle'),
      ],
    },
    {
      id: 't_sorpresa',
      condition: done('a3_fuego'),
      requiresAll: ['a3_flanco'],
      effects: [
        { type: 'strike', pos: at(P.marcavalle), radius: 24, damage: 30, quiet: true },
        say('Manuel Tafur', '—¡Ahí está el cañón! ¡Cuesta abajo, que los tenemos de espaldas!', 5),
      ],
    },
    {
      id: 't_baterias',
      condition: done('a3_fuego'),
      repeat: true,
      cooldown: 8,
      maxFires: 3,
      unlessAny: ['a3_marcavalle'],
      effects: [shell(P.marcavalle, 4, -3), shell(P.marcavalle, -6, 5)],
    },
    {
      id: 't_marcavalle',
      condition: done('a3_marcavalle'),
      effects: [
        close('a3_flanco', 'fail'),
        { type: 'environment', event: 'daylight' },
        walk(1, 'santiago', at(P.pucara, 0, -2)),
        say(CACERES, '—Media hora. ¡A Pucará, sin dejarles formar! Lo que tiren por el camino, para nosotros.', 7),
        open('a3_pucara'),
        open('a3_cargas'),
        open('a3_auxilio'),
      ],
    },
    {
      id: 't_auxilio',
      condition: done('a3_auxilio'),
      unlessAny: ['a3_pucara'],
      effects: [
        say(CACERES, '—Viene Del Canto desde Huancayo. ¡Acabad con Pucará o seremos nosotros los cogidos!', 6),
        column(at(P.huancayo, 4, 8), at(P.pucara, 0, 2), [
          { kind: CHILE_INFANTE, count: 8, tag: 'santiago' },
          { kind: CAVALRY, count: 3, tag: 'santiago' },
        ]),
      ],
    },
    {
      id: 't_sin_ejercito',
      condition: { type: 'army_below', count: 6 },
      requiresAll: ['a3_fuego'],
      unlessAny: ['a5_ruinas', 'a5_altura'],
      effects: [
        { type: 'defeat', text: 'Al Ejército del Centro no le quedan hombres. La sierra no podrá levantar otro.' },
      ],
    },
    // --- Act IV ---
    {
      id: 't_acto4',
      condition: done('a3_pucara'),
      effects: [
        close('a3_cargas', 'fail'),
        close('a3_auxilio', 'fail'),
        ...clear(1),
        ...clear(0, 'caceres'),
        {
          type: 'act',
          kicker: 'Acto IV · Esa misma tarde',
          title: 'La plaza de Concepción',
          image: 'media/brena/intro-concepcion.webp',
          text: 'Mientras Cáceres persigue por el sur, Juan Gastó llega a los cerros de Concepción con sus columnas, y Ambrosio Salazar con la gente de Comas. Abajo hay una sola compañía chilena, la 4.ª del Chacabuco. La manda Ignacio Carrera Pinto y cierra las cuatro entradas de la plaza.',
        },
        join({ dx: 178, dz: 100 }, [{ kind: RIFLEMAN, count: 1, tag: 'gasto' }], 1),
        join({ dx: 178, dz: 98 }, [{ kind: RIFLEMAN, count: 10 }], 6),
        join({ dx: 214, dz: 122 }, [{ kind: RIFLEMAN, count: 1, tag: 'salazar' }], 1),
        join({ dx: 214, dz: 126 }, [{ kind: SOLDIER, count: 24 }], 6),
        ...MOUTHS.map((m) => post(at(m.place), [{ kind: CHILE_INFANTE, count: 4, tag: 'plaza' }], 2.5)),
        look(C),
        say(GASTO, '—Primero las alturas. Hay tiempo hasta la noche.', 5),
        say(SALAZAR, '—Coronel, mi gente ha venido a bajar, no a mirar. Son cuatro bocacalles.', 6),
        ...MOUTHS.map((m) => open(m.id)),
      ],
    },
    {
      id: 't_carabinas_comas',
      condition: opened('a4_norte'),
      requiresAll: ['a1_comas'],
      unlessAny: ['a1_valle'],
      effects: [
        join({ dx: 212, dz: 116 }, [{ kind: RIFLEMAN, count: 7, tag: 'comunero' }], 4),
        say('Comuneros', '—Las carabinas de Sierralumi. Dijimos que bajarían.', 5),
      ],
    },
    // Riders slip out for Huancayo once the first guerrilleros set foot in the plaza.
    {
      id: 't_correos',
      condition: { type: 'enemy_in_area', owner: 0, pos: at(C), radius: 17 },
      requiresAll: ['a3_pucara'],
      unlessAny: ['a4_cerco'],
      effects: [
        post(at(BARRACKS, 6, 6), [{ kind: CAVALRY, count: 2, tag: 'correos' }], 1.5),
        walk(1, 'correos', at(P.huancayo), { pace: 3.4 }),
        say(GASTO, '—¡Dos jinetes, camino de Huancayo! Si llegan, mañana tenemos aquí a la división entera.', 6),
        open('a4_correos'),
      ],
    },
    {
      id: 't_correos_pasan',
      condition: { type: 'enemy_in_area', pos: at(P.huancayo), radius: 9 },
      requiresAll: ['a3_pucara'],
      unlessAny: ['a4_correos', 'a4_cerco'],
      effects: [close('a4_correos', 'fail'), say(GASTO, '—Han pasado. Ya no hay nada que hacer: a lo nuestro.', 5)],
    },
    ...MOUTHS.map((m, i): TriggerDef => ({
      id: `t_boca_${i}`,
      condition: done(m.id),
      requiresAll: MOUTHS.filter((o) => o.id !== m.id).map((o) => o.id),
      effects: [
        walk(1, 'plaza', at(BARRACKS, -2, 4)),
        say(SALAZAR, '—Las cuatro son nuestras. Se han metido todos en el cuartel, junto a la iglesia.', 6),
        open('a4_cerco'),
      ],
    })),
    // The garrison came out with the bayonet more than once.
    {
      id: 't_salidas',
      condition: opened('a4_cerco'),
      repeat: true,
      cooldown: 14,
      maxFires: 4,
      unlessAny: ['a4_cerco'],
      effects: [column(at(BARRACKS, -4, 5), at(C, -8, 9), [{ kind: CHILE_INFANTE, count: 3, tag: 'plaza' }])],
    },
    // --- Act V ---
    {
      id: 't_acto5',
      condition: done('a4_cerco'),
      effects: [
        close('a4_correos', 'fail'),
        ...clear(1),
        ...clear(0, 'gasto', 'salazar'),
        { type: 'site_phase', phase: 'concepcion' },
        {
          type: 'act',
          kicker: 'Acto V · 15 de julio de 1882',
          title: 'La niebla de Tarma',
          image: 'media/brena/intro-tarma.webp',
          pause: true,
          closing: {
            act: 'Acto IV · La plaza de Concepción',
            text: 'Al anochecer Gastó se retiró a las alturas; Salazar y los pueblos siguieron. El techo del cuartel ardió. Murieron los setenta y siete, el último ya de mañana, y con ellos dos mujeres y un recién nacido. Cuando llegó la división chilena fusiló a vecinos y quemó el pueblo.',
            basis: 'Documentado por ambos lados; difieren las horas y el número de atacantes.',
          },
          text: 'Del Canto se retira por el valle con cientos de enfermos y ha llegado a Tarma. Máximo Tafur no pudo cortarle el puente de La Oroya: la salida sigue abierta. A Cáceres le quedan pocos cartuchos y dos alturas desde donde apretar.',
        },
        { type: 'resources', amount: { silver: 500 } },
        join(at(P.jauja, 0, 0), [{ kind: RIFLEMAN, count: 1, tag: 'caceres' }], 1),
        join(at(P.jauja, -2, 3), [{ kind: RIFLEMAN, count: 16 }], 6),
        join(at(P.jauja, 5, 2), [{ kind: SOLDIER, count: 18 }], 6),
        post(at(P.tarmatambo), [{ kind: CHILE_INFANTE, count: 9, tag: 'lautaro' }], 5),
        post(at(P.sanJuanCruz), [{ kind: CHILE_INFANTE, count: 5, tag: 'lautaro' }], 4),
        post(at(P.tarma, 2, 2), [{ kind: CHILE_INFANTE, count: 8, tag: 'guarnicion' }], 7),
        look(P.jauja),
        say(
          CACERES,
          '—Tarmatambo es el camino, y lo han atrincherado. San Juan Cruz da más vuelta y mira a la plaza.',
          8,
        ),
        open('a5_tarmatambo'),
        open('a5_sanjuan'),
      ],
    },
    // Warned by the riders, Del Canto has more men at hand.
    {
      id: 't_avisados',
      condition: opened('a5_tarmatambo'),
      unlessAny: ['a4_correos'],
      effects: [
        post(at(P.tarmatambo, -4, 4), [{ kind: CHILE_INFANTE, count: 3, tag: 'lautaro' }], 3),
        post(at(P.sanJuanCruz, -3, 3), [{ kind: CHILE_INFANTE, count: 3, tag: 'lautaro' }], 3),
      ],
    },
    {
      id: 't_tarmatambo',
      condition: done('a5_tarmatambo'),
      unlessAny: ['a5_sanjuan'],
      effects: [
        close('a5_sanjuan', 'fail'),
        say(CACERES, '—Por el camino, entonces. Los tiradores delante y que cada cartucho valga.', 5),
        open('a5_ruinas'),
      ],
    },
    {
      id: 't_sanjuan',
      condition: done('a5_sanjuan'),
      unlessAny: ['a5_tarmatambo'],
      effects: [
        close('a5_tarmatambo', 'fail'),
        say(CACERES, '—Arriba. Quien tenga San Juan Cruz le ve los tejados a Tarma.', 5),
        open('a5_altura'),
      ],
    },
    {
      id: 't_auxilio_tarmatambo',
      condition: { type: 'enemy_in_area', owner: 0, pos: at(P.tarmatambo), radius: 14 },
      requiresAll: ['a5_tarmatambo'],
      unlessAny: ['a5_ruinas', 'a5_sanjuan'],
      effects: [column(at(P.tarma, 6, 6), at(P.tarmatambo), [{ kind: CHILE_INFANTE, count: 6, tag: 'lautaro' }])],
    },
    {
      id: 't_contraataque',
      condition: { type: 'enemy_in_area', owner: 0, pos: at(P.sanJuanCruz), radius: 13 },
      requiresAll: ['a5_sanjuan'],
      repeat: true,
      cooldown: 18,
      maxFires: 2,
      unlessAny: ['a5_altura', 'a5_tarmatambo'],
      effects: [column(at(P.tarma, 8, -2), at(P.sanJuanCruz), [{ kind: CHILE_INFANTE, count: 6, tag: 'lautaro' }])],
    },
    ...(['a5_ruinas', 'a5_altura'] as const).map((id): TriggerDef => ({
      id: `t_${id}`,
      condition: done(id),
      effects: [
        close(id === 'a5_ruinas' ? 'a5_altura' : 'a5_ruinas', 'fail'),
        walk(1, 'lautaro', at(P.tarma), { rout: id === 'a5_altura' }),
        ...(id === 'a5_ruinas' ? [walk(0, 'caceres', at(P.tarmatambo, 22, 12))] : []),
        { type: 'environment', event: 'nightfall' },
        say(
          CACERES,
          id === 'a5_ruinas'
            ? '—Sin cartuchos no se toman trincheras. ¡A las alturas! Mañana, todos a la vez.'
            : '—Desde aquí se les cuentan los fuegos. Mañana, todos a la vez.',
          7,
        ),
        open('a5_noche'),
      ],
    })),
    {
      id: 't_niebla',
      condition: done('a5_noche'),
      effects: [
        { type: 'environment', event: 'camanchaca' },
        say(CACERES, '—Han dejado los fuegos encendidos y no se oye a nadie. ¡Con esta niebla se nos van!', 7),
        { type: 'withdraw', owner: 1, entityTag: 'lautaro', pos: at(P.oroya), disband: true },
        ...STRETCHERS.flatMap((s, i) => [
          post(at(P.tarma, -8 + i * 3, 2 + i), [{ kind: CHILE_INFANTE, count: 1, tag: s.front }], 0.5),
          post(at(P.tarma, -5.4 + i * 3, 1.4 + i), [{ kind: CHILE_INFANTE, count: 1, tag: s.back }], 0.5),
          walk(1, s.front, at(P.oroya, -4, 2 * i), { pace: 1 }),
          walk(1, s.back, at(P.oroya, -1.4, 2 * i), { pace: 1 }),
        ]),
        post(at(P.tarma, -4, -3), [{ kind: CHILE_INFANTE, count: 6, tag: 'enfermos' }], 4),
        walk(1, 'enfermos', at(P.oroya, -4, -4), { pace: 1 }),
        walk(1, 'guarnicion', at(P.oroya), { pace: 1.2 }),
        post(at(P.tarma, 4, 4), [{ kind: CHILE_INFANTE, count: 7, tag: 'retaguardia' }], 4),
        walk(1, 'retaguardia', at(P.oroya, 6, 0), { pace: 0.9 }),
        open('a5_niebla'),
        open('a5_retaguardia'),
      ],
    },
    {
      id: 't_retaguardia',
      condition: done('a5_retaguardia'),
      effects: [
        join(at(P.tarma, -12, 6), [{ kind: CARAVAN, count: 4, tag: 'reses' }], 3),
        say(CACERES, '—Que suelten las reses y sigan. A los de las camillas, ni tocarlos.', 6),
      ],
    },
    {
      id: 't_amanece',
      condition: done('a5_niebla'),
      effects: [
        close('a5_retaguardia', 'fail'),
        ...clear(1),
        { type: 'environment', event: 'dawn' },
        { type: 'environment', event: 'camanchaca_lifts' },
        say(CACERES, '—Se han ido. Tarma está abierta. Vamos a entrar andando, que nos vean.', 7),
        open('a5_tarma'),
      ],
    },
  ],
};
