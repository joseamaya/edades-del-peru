import { Era, CivId, HistoricalPeriod, UnitKind, BuildingKind } from '../../../core/types';
import { whileOpen } from '../lines';
import type { MissionDef, ObjectiveDef, TriggerDef, TriggerEffect } from '../../types';
import {
  aylluVillage,
  TAMBOTOCO_CANCHAS,
  TAMBOTOCO_CAVE,
  TAMBOTOCO_CAVE_YAW,
  TAMBOTOCO_HEADWATER,
  TAMBOTOCO_INTICANCHA,
  TAMBOTOCO_SUN_HOUSE,
  TAMBOTOCO_SHRINE as TAMBOTOCO_HUANACAURE,
  TAMBOTOCO_TAMBO,
} from '../../../model/defs/tambotocoLayout';
import { TAMBOTOCO_LANDSCAPE } from '../../../model/defs/landscape';
import { TAMBOTOCO_HEIGHTMAP_WORLD_SIZE } from '../../../model/defs/tambotocoHeightmap';

/**
 * Los hijos de Tambotoco in five acts, in the order of Sarmiento (chs. XI-XIV): the way out of the cave and the birth
 * of Sinchi Roca; Ayar Cachi walled in and Ayar Uchu turned to stone on Huanacaure; Matahua, the huarachico, the two
 * gold staffs and Ayar Auca's flight; Huanaypata and Copalimayta; Inticancha and the alcabizas' water. The route runs
 * south-west to north-east, as Pacaritambo lies south-south-west of Cusco.
 *
 * Invention: the fight at the pass and the families who leave, the two choices, the figures and the clocks, and the
 * alcabizas' attacks on the intake. The violence Sarmiento tells is named in the card and not shown; Betanzos and
 * Cieza tell an arrival without conquest (docs/historia/campanas/tambotoco.md).
 */
const TAMBOTOCO_MAP_SIZE = TAMBOTOCO_HEIGHTMAP_WORLD_SIZE;
const TAMBOTOCO_TAMBO_QUIRO = TAMBOTOCO_TAMBO;
type Point = { readonly x: number; readonly z: number };
/** An absolute mission point. */
const at = (p: Point, dx = 0, dz = 0) => ({ dx: p.x + dx, dz: p.z + dz });
const INTICANCHA = at(TAMBOTOCO_INTICANCHA);
/** `out` metres from the hill's middle through Capac Tocco, its middle opening, and `along` metres to the side. */
const capacTocco = (out: number, along = 0): { x: number; z: number } => ({
  x: TAMBOTOCO_CAVE.x + Math.sin(TAMBOTOCO_CAVE_YAW) * out + Math.cos(TAMBOTOCO_CAVE_YAW) * along,
  z: TAMBOTOCO_CAVE.z + Math.cos(TAMBOTOCO_CAVE_YAW) * out - Math.sin(TAMBOTOCO_CAVE_YAW) * along,
});
/** Before the opening, clear of the hill's blocker: where Ayar Cachi is taken. */
const TAMBOTOCO_CAPAC_TOCCO = capacTocco(9.4);
/** The narrows between Haysquisro and Huanacaure, where the people of the road close the way. */
export const TAMBOTOCO_PASO = { x: 153, z: 187 } as const;
/** Matahua, at the foot of Huanacaure on the way down to the valley. */
export const TAMBOTOCO_MATAHUA = { x: 190, z: 148 } as const;
/** The party's start at the cave mouth and the Act I exit by Tambo Quiro. */
const TAMBOTOCO_START = { x: 96, z: 238 } as const;
const TAMBOTOCO_OPENING = { x: 92, z: 242 } as const;
const TAMBOTOCO_EXIT = { x: 116, z: 224 } as const;
/** Where the valley road ends, past Inticancha. */
const TAMBOTOCO_VALLEY_ROAD_END = { x: 278, z: 96 } as const;
export const TAMBOTOCO_ENEMY = { x: aylluVillage('alcabizas').x, z: aylluVillage('alcabizas').z } as const;
/**
 * Canal head on the stream's east bank, above the fields: the intake and the stone plug are the same place. The ground
 * falls all along the trace (`ACEQUIA` in scripts/build_tambotoco_heightmap.py).
 */
const TAMBOTOCO_CANAL_HEAD = { x: 219.7, z: 127 } as const;
export const TAMBOTOCO_CANAL_GATE = TAMBOTOCO_CANAL_HEAD;
/** Canal anchor for props/placement, in world metres. */
export const TAMBOTOCO_INTAKE = TAMBOTOCO_CANAL_HEAD;
export const TAMBOTOCO_OUTLET = { x: 284, z: 90 } as const;
/** The field by the acequia where the first watered maize is sown. */
export const TAMBOTOCO_SEMENTERA = { x: 268, z: 126 } as const;
/** Huanaypata, the huallas' fields the newcomers occupy. */
export const TAMBOTOCO_HUANAYPATA = { x: aylluVillage('hualla').x, z: aylluVillage('hualla').z } as const;
/** Haysquisro, a quarter league past Pallata: where the siblings agree to be rid of Ayar Cachi. */
export const TAMBOTOCO_HAYSQUISRO = { x: 140, z: 200 } as const;
/** Colcapampa, the loose unterraced field near Matahua where the first staff does not sink. */
export const TAMBOTOCO_COLCAPAMPA = { x: 208, z: 139 } as const;
/** The edge of Huanaypata, on the road in: where the second staff sinks whole. */
export const TAMBOTOCO_VARA = { x: 229, z: 128 } as const;
/** The sauaseray's hamlet, Copalimayta's seat. */
export const TAMBOTOCO_SAUASERAY = { x: aylluVillage('sauaseray').x, z: aylluVillage('sauaseray').z } as const;
/** Where the huallas run to when they leave Huanaypata: up the valley, away from every hamlet. */
const TAMBOTOCO_HUALLA_FLIGHT = { x: 300, z: 44 } as const;
/** How far towards the site of Cusco the party gets before Copalimayta comes out. */
export const TAMBOTOCO_AVANCE = { x: 250, z: 110 } as const;
/** The heap of stones Ayar Auca flies to: the stone of possession beside Inticancha's plaza. */
export const TAMBOTOCO_AUCA_STONE = { x: TAMBOTOCO_INTICANCHA.x + 6, z: TAMBOTOCO_INTICANCHA.z + 6 } as const;
/** Ground radius (m) revealed by the narrated camera beats. */
const TAMBOTOCO_CAMERA_REVEAL = 45;
/**
 * Shot grammar for the narrated beats. The RTS camera's closest framing is 28 m, so a detail shot uses
 * 32–34, a hero shot the 28–30 floor and a wide shot 46–52. The flight is presentation only: it does not
 * stall the mission clock.
 */
const TAMBOTOCO_SHOT = {
  tambo: { zoom: 32, seconds: 1.8 },
  huanacaure: { zoom: 34, seconds: 2.0 },
  pass: { zoom: 40, seconds: 2.0 },
  staff: { zoom: 38, seconds: 2.4 },
  valley: { zoom: 46, seconds: 2.4 },
  gate: { zoom: 36, seconds: 1.8 },
  inticancha: { zoom: 48, seconds: 2.4 },
  foundation: { zoom: 29, seconds: 2.2 },
  outlet: { zoom: 34, seconds: 2.0 },
} as const;

const line = (speaker: string, text: string, duration = 8, urgent?: boolean): TriggerEffect => ({
  type: 'dialogue',
  speaker,
  text,
  duration,
  ...(urgent ? { urgent } : {}),
});
const MEMORIA = 'Memoria de los Ayar';
const activate = (...ids: string[]): TriggerEffect[] =>
  ids.map((objectiveId) => ({ type: 'objective', objectiveId, state: 'activate', announce: true }));
const objective = (objectiveId: string, state: 'activate' | 'complete' | 'fail'): TriggerEffect => ({
  type: 'objective',
  objectiveId,
  state,
});
const shot = (p: Point, frame: { zoom: number; seconds: number }): TriggerEffect => ({
  type: 'camera',
  pos: at(p),
  reveal: TAMBOTOCO_CAMERA_REVEAL,
  ...frame,
});
/**
 * Seconds of the mission clock each scene of the legend holds the next goal back: what its lines take to be read, at
 * the pace campaigns run. The player keeps command of everyone meanwhile. The pauses are `optional`: a match saved
 * before they existed never plays the ones it is past, and must still be won.
 */
const SCENE = { cave: 21, summit: 12, rainbow: 10, valley: 11, uchu: 15, auca: 14 } as const;
/** What follows an objective, once and on its completion. */
const after = (
  id: string,
  objectiveId: string,
  effects: TriggerEffect[],
  gate: Partial<TriggerDef> = {},
): TriggerDef => ({
  id,
  condition: { type: 'objective', objectiveId, state: 'completed' },
  ...gate,
  effects,
});
const band = (soldiers: number, slingers: number, tag?: string) => [
  { kind: UnitKind.SOLDIER, count: soldiers, ...(tag ? { tag } : {}) },
  { kind: UnitKind.MUSKETEER, count: slingers, ...(tag ? { tag } : {}) },
];
/** Men of the valley who hold a place and wait to be attacked. */
const guard = (soldiers: number, slingers: number, pos: Point, facing: Point, radius = 6): TriggerEffect => ({
  type: 'reinforce',
  owner: 1,
  units: band(soldiers, slingers),
  pos: at(pos),
  radius,
  objective: 'position',
  formation: 'host',
  facing: at(facing),
  tactic: { kind: 'hold_works' },
});
/** Upstream of their village: the alcabizas gather there, out of sight of the intake. */
const ALCABIZA_MUSTER = { x: 207, z: 95 } as const;
/** A body of the alcabizas out of their village, against `target`. */
const alcabizas = (
  soldiers: number,
  slingers: number,
  target: Point,
  spawn: Point = ALCABIZA_MUSTER,
): TriggerEffect => ({
  type: 'wave',
  owner: 1,
  units: band(soldiers, slingers, 'alcabizas'),
  spawn: at(spawn),
  pos: at(target),
  target: at(target),
  radius: 5,
  formation: 'host',
  press: true,
});
/** One of the ayllus' own who joins the march, with no alarm on screen. */
const joins = (units: { kind: UnitKind; count: number; tag?: string }[], pos: Point): TriggerEffect => ({
  type: 'wave',
  owner: 0,
  units,
  pos: at(pos),
  spawn: at(pos),
  radius: 4,
  objective: 'position',
  quiet: true,
});

/** What each cancha's work turn asks of the store; the names are Sarmiento's (ch. XIV), the uses are the game's. */
const CANCHA_TURNS = [
  { id: 'a5_quinti', materials: { wood: 30 }, use: 'En el juego, allí viven las familias.' },
  { id: 'a5_chumpi', materials: { wood: 30, food: 30 }, use: 'En el juego, sus depósitos guardan el maíz.' },
  { id: 'a5_sayri', materials: { wood: 30 }, use: 'En el juego, allí se reúnen los ayllus.' },
  { id: 'a5_yaram', materials: { wood: 30, food: 30 }, use: 'En el juego, es la cocina y el taller.' },
] as const;

/** Each cancha on its own ground, in the order the player sends the crews. */
const CANCHA_OBJECTIVES: ObjectiveDef[] = TAMBOTOCO_CANCHAS.map((cancha, i) => ({
  id: CANCHA_TURNS[i]!.id,
  kind: 'hold',
  pos: { dx: cancha.dx, dz: cancha.dz },
  radius: 8,
  unitKind: UnitKind.WORKER,
  time: 15,
  consume: { resource: 'food', perSecond: 1, materials: { ...CANCHA_TURNS[i]!.materials } },
  raisesBuild: cancha.build,
  hidden: true,
  requires: 'a5_acopio',
  title: `Acto V · Levanta ${cancha.name}: mantén obreros en su barrio`,
}));

/** Copalimayta before his village, whole again: the man of the first clash went home with his host. */
function joinsCopalimayta(): TriggerEffect {
  return {
    type: 'wave',
    owner: 1,
    units: [{ kind: UnitKind.SOLDIER, count: 1, tag: 'copalimayta' }],
    pos: at(TAMBOTOCO_SAUASERAY),
    spawn: at(TAMBOTOCO_SAUASERAY),
    radius: 1,
    objective: 'position',
    quiet: true,
  };
}

/** Copalimayta's people met in their fields or behind him: the assault opens either way. */
const ASSAULT: TriggerEffect[] = [shot(TAMBOTOCO_SAUASERAY, TAMBOTOCO_SHOT.valley), ...activate('a4_asalto')];

export const mTambotoco: MissionDef = {
  id: 'm_tambotoco',
  commanders: [
    'manco_capac',
    'ayar_auca',
    'ayar_cachi',
    'ayar_uchu',
    'mama_huaco',
    'mama_ocllo',
    'mama_ipacura',
    'mama_raua',
    'sinchi_roca',
    'copalimayta',
  ],
  title: 'Los hijos de Tambotoco',
  subtitle: 'Pacaritambo–Cusco · Leyenda',
  history:
    'La tradición que recoge Sarmiento cuenta que ocho hermanos salieron de la cueva de Tambotoco, en Pacaritambo, y peregrinaron hacia el valle del Cusco. Sus hermanos engañaron a Ayar Cachi y lo emparedaron en la misma cueva, Ayar Uchu se convirtió en piedra en Huanacaure y Ayar Auca, vuelto piedra, dio nombre al sitio del Cusco.\n' +
    'En el valle ya vivían huallas, sauaseray y alcabizas. Según Sarmiento, los recién llegados tomaron las tierras por la fuerza: Mama Huaco mató a un hualla para espantar a los demás, y a los que quedaron los mataron sin piedad. El juego no lo muestra, pero lo dice.\n' +
    'Dos avisos. Sarmiento escribió por encargo del virrey Toledo, para probar que los incas eran tiranos. Y otros cronistas cuentan una llegada sin conquista: para Betanzos, Alcaviza los recibió en amistad; para Cieza, no hicieron daño a los naturales.',
  victory:
    'Inticancha queda fundada, sus cuatro canchas ordenan el sitio y el agua de los alcabizas riega las chacras del asentamiento. Aquí acaba la leyenda: el señorío del Cusco crecerá después, ya en la historia, hasta el Tahuantinsuyo.',
  defeat:
    'Los ayllus del valle rechazan a los recién llegados. Sin tierras ni agua, la peregrinación no funda Inticancha y la leyenda se pierde en la sierra.',
  period: HistoricalPeriod.LATE_INTERMEDIATE,
  periodNote: 'Leyenda · sin fecha histórica',
  // The internal era is a technical mapping: the end-of-match stats show the historical period.
  statsPeriod: true,
  narrator: 'Memoria de los Ayar',
  playerCiv: CivId.INCA_KILLKE,
  enemyCiv: CivId.AYLLUS,
  playerName: 'Ayllus de Ayar',
  enemyName: 'Ayllus del valle',
  region: 'andean_valley',
  // The Cusco valley at ~3400 m was farmed and settled: the vicuña is a puna animal and alpacas are herded, so the
  // hunt is deer (taruca) and the scatter keeps llamas and condors, as in Chavín and Wari.
  fauna: { hunt: 'deer', weights: { alpaca: 0, vicuna: 0 } },
  map: { seed: 1200, type: 'andes', size: TAMBOTOCO_MAP_SIZE },
  mapOverrides: {
    // Food shrub and cactus of the highlands (`docs/historia/paisaje-inca.md`).
    berryShrub: 'aguaymanto',
    cactus: 'cusco',
    culturalLandscape: TAMBOTOCO_LANDSCAPE,
    // Tambotoco is a highland valley (~3,400 m): the andes pack replaces the generic broad/needle trees with
    // molle and keeps the riverbank willow; the pacay grows below ~3,000 m, so it stays out. The puna mix
    // shifts towards ichu at the E2b budget.
    vegetationKit: 'andes',
    vegetation: {
      density: 0.22,
      groundCover: 0.08,
      groundCoverWeights: { grass: 0, ichu: 1.6, pebble: 0, gravel: 0 },
      variants: { molle: 0.75, sauce: 0.25, pacay: 0, broad: 0, needle: 0 },
    },
    // No mine or quarry: the party builds with timber, and its store takes neither ore nor stone.
    // The lower scatter keeps the shrubs at their old number instead of filling the gap with food.
    resources: { tree: 0.22, mine: 0, well: 0, scatter: 0.36 },
  },
  layout: {
    labels: [
      { text: 'Pacaritambo', x: 78 / TAMBOTOCO_MAP_SIZE, z: 260 / TAMBOTOCO_MAP_SIZE, kind: 'region' },
      {
        text: 'Tambotoco',
        x: TAMBOTOCO_CAVE.x / TAMBOTOCO_MAP_SIZE,
        z: TAMBOTOCO_CAVE.z / TAMBOTOCO_MAP_SIZE,
        kind: 'settlement',
      },
      {
        text: 'Tambo Quiro',
        x: TAMBOTOCO_TAMBO_QUIRO.x / TAMBOTOCO_MAP_SIZE,
        z: TAMBOTOCO_TAMBO_QUIRO.z / TAMBOTOCO_MAP_SIZE,
        kind: 'region',
      },
      { text: 'Haysquisro', x: 140 / TAMBOTOCO_MAP_SIZE, z: 200 / TAMBOTOCO_MAP_SIZE, kind: 'region' },
      {
        text: 'Huanacaure',
        x: TAMBOTOCO_HUANACAURE.x / TAMBOTOCO_MAP_SIZE,
        // In front of the huaca, so the name does not cover it.
        z: (TAMBOTOCO_HUANACAURE.z + 6) / TAMBOTOCO_MAP_SIZE,
        kind: 'region',
      },
      { text: 'Matahua', x: TAMBOTOCO_MATAHUA.x / TAMBOTOCO_MAP_SIZE, z: TAMBOTOCO_MATAHUA.z / TAMBOTOCO_MAP_SIZE },
      {
        text: 'Huanaypata',
        x: TAMBOTOCO_HUANAYPATA.x / TAMBOTOCO_MAP_SIZE,
        z: TAMBOTOCO_HUANAYPATA.z / TAMBOTOCO_MAP_SIZE,
        kind: 'region',
      },
      { text: 'Valle del Cusco', x: 262 / TAMBOTOCO_MAP_SIZE, z: 92 / TAMBOTOCO_MAP_SIZE, kind: 'region' },
    ],
    // Close to the cave mouth: the party reads as just leaving Tambotoco.
    base: { x: TAMBOTOCO_START.x / TAMBOTOCO_MAP_SIZE, z: TAMBOTOCO_START.z / TAMBOTOCO_MAP_SIZE },
    opening: { x: TAMBOTOCO_OPENING.x / TAMBOTOCO_MAP_SIZE, z: TAMBOTOCO_OPENING.z / TAMBOTOCO_MAP_SIZE },
    enemyBase: { x: TAMBOTOCO_ENEMY.x / TAMBOTOCO_MAP_SIZE, z: TAMBOTOCO_ENEMY.z / TAMBOTOCO_MAP_SIZE },
    discoveries: [{ heritageId: 'tambotoco_huanacaure' }],
    terrain: {
      flats: [
        { name: 'Tambotoco', x: 88 / TAMBOTOCO_MAP_SIZE, z: 248 / TAMBOTOCO_MAP_SIZE, rx: 0.09, rz: 0.08 },
        { name: 'Tambo Quiro', x: 124 / TAMBOTOCO_MAP_SIZE, z: 218 / TAMBOTOCO_MAP_SIZE, rx: 0.05, rz: 0.045 },
        {
          name: 'Huanacaure',
          x: TAMBOTOCO_HUANACAURE.x / TAMBOTOCO_MAP_SIZE,
          z: TAMBOTOCO_HUANACAURE.z / TAMBOTOCO_MAP_SIZE,
          rx: 0.09,
          rz: 0.085,
        },
        { name: 'Huanaypata', x: 210 / TAMBOTOCO_MAP_SIZE, z: 124 / TAMBOTOCO_MAP_SIZE, rx: 0.04, rz: 0.03 },
        { name: 'Valle del Cusco', x: 258 / TAMBOTOCO_MAP_SIZE, z: 100 / TAMBOTOCO_MAP_SIZE, rx: 0.18, rz: 0.14 },
      ],
    },
    site: {
      id: 'tambotoco_site',
      y: 16.4,
      focus: { x: TAMBOTOCO_HUANACAURE.x / TAMBOTOCO_MAP_SIZE, z: TAMBOTOCO_HUANACAURE.z / TAMBOTOCO_MAP_SIZE },
      keepout: [
        {
          x: TAMBOTOCO_HUANACAURE.x / TAMBOTOCO_MAP_SIZE,
          z: TAMBOTOCO_HUANACAURE.z / TAMBOTOCO_MAP_SIZE,
          rx: 0.08,
          rz: 0.07,
        },
        // No trees or props in Inticancha's plaza and cancha plots.
        {
          x: TAMBOTOCO_INTICANCHA.x / TAMBOTOCO_MAP_SIZE,
          z: TAMBOTOCO_INTICANCHA.z / TAMBOTOCO_MAP_SIZE,
          rx: 0.075,
          rz: 0.075,
        },
      ],
      buildKeepout: [
        {
          x: TAMBOTOCO_HUANACAURE.x / TAMBOTOCO_MAP_SIZE,
          z: TAMBOTOCO_HUANACAURE.z / TAMBOTOCO_MAP_SIZE,
          rx: 0.07,
          rz: 0.065,
        },
        // The tambo at Tambo Quiro, the House of the Sun and Inticancha's quarters rise in place: nothing is built on them.
        { x: 124 / TAMBOTOCO_MAP_SIZE, z: 218 / TAMBOTOCO_MAP_SIZE, rx: 0.035, rz: 0.02 },
        {
          x: TAMBOTOCO_SUN_HOUSE.x / TAMBOTOCO_MAP_SIZE,
          z: TAMBOTOCO_SUN_HOUSE.z / TAMBOTOCO_MAP_SIZE,
          rx: 0.013,
          rz: 0.011,
        },
        ...TAMBOTOCO_CANCHAS.map((cancha) => ({
          x: cancha.dx / TAMBOTOCO_MAP_SIZE,
          z: cancha.dz / TAMBOTOCO_MAP_SIZE,
          rx: 0.022,
          rz: 0.022,
        })),
      ],
    },
    canal: {
      // The Inca valley acequias are stone-walled.
      lining: 'stone',
      name: 'Acequia de los alcabizas',
      x: TAMBOTOCO_INTAKE.x / TAMBOTOCO_MAP_SIZE,
      z: TAMBOTOCO_INTAKE.z / TAMBOTOCO_MAP_SIZE,
      width: 1.6,
      path: [
        { x: TAMBOTOCO_CANAL_GATE.x / TAMBOTOCO_MAP_SIZE, z: TAMBOTOCO_CANAL_GATE.z / TAMBOTOCO_MAP_SIZE },
        { x: 224 / TAMBOTOCO_MAP_SIZE, z: 129.5 / TAMBOTOCO_MAP_SIZE },
        { x: 230 / TAMBOTOCO_MAP_SIZE, z: 131.5 / TAMBOTOCO_MAP_SIZE },
        { x: 240 / TAMBOTOCO_MAP_SIZE, z: 132 / TAMBOTOCO_MAP_SIZE },
        { x: 252 / TAMBOTOCO_MAP_SIZE, z: 132 / TAMBOTOCO_MAP_SIZE },
        { x: 264 / TAMBOTOCO_MAP_SIZE, z: 128 / TAMBOTOCO_MAP_SIZE },
        { x: 274 / TAMBOTOCO_MAP_SIZE, z: 120 / TAMBOTOCO_MAP_SIZE },
        { x: 280 / TAMBOTOCO_MAP_SIZE, z: 108 / TAMBOTOCO_MAP_SIZE },
        { x: 283 / TAMBOTOCO_MAP_SIZE, z: 96 / TAMBOTOCO_MAP_SIZE },
        { x: TAMBOTOCO_OUTLET.x / TAMBOTOCO_MAP_SIZE, z: TAMBOTOCO_OUTLET.z / TAMBOTOCO_MAP_SIZE },
      ],
      initiallyOpen: false,
      irrigation: true,
      // The canal's prop margin keeps farms ~6 m off the trace: a 9 m reach lets a legal bank farm
      // actually receive the water, and fades out before the next terrace.
      irrigationReach: 9,
      heritageId: 'tambotoco_acequia',
      // The gate belongs to the alcabizas until Inticancha is founded and its intake is taken.
      lockedUntilObjective: 'a5_acequia',
      lockedHint: 'La compuerta es de los alcabizas: funda Inticancha y toma la bocatoma.',
    },
    roads: [
      // The path starts at the cave mouth and passes the Act I exit marker (a1_salida), so «sigue el camino»
      // has a camino to follow: a stony footpath, since worn dirt does not show on the dry cave flat.
      {
        from: { dx: 92, dz: 242 },
        to: { dx: TAMBOTOCO_EXIT.x, dz: TAMBOTOCO_EXIT.z },
        width: 5,
        stonePath: true,
      },
      {
        from: { dx: TAMBOTOCO_EXIT.x, dz: TAMBOTOCO_EXIT.z },
        to: { dx: 140, dz: 200 },
        width: 5,
        stonePath: true,
      },
      {
        from: { dx: 140, dz: 200 },
        to: { dx: TAMBOTOCO_HUANACAURE.x, dz: TAMBOTOCO_HUANACAURE.z },
        width: 5,
        stonePath: true,
      },
      {
        from: { dx: TAMBOTOCO_HUANACAURE.x, dz: TAMBOTOCO_HUANACAURE.z },
        to: { dx: TAMBOTOCO_MATAHUA.x, dz: TAMBOTOCO_MATAHUA.z },
        width: 5,
        stonePath: true,
      },
      {
        from: { dx: TAMBOTOCO_MATAHUA.x, dz: TAMBOTOCO_MATAHUA.z },
        to: { dx: TAMBOTOCO_HUANAYPATA.x, dz: TAMBOTOCO_HUANAYPATA.z },
        width: 5,
        stonePath: true,
      },
      {
        from: { dx: TAMBOTOCO_HUANAYPATA.x, dz: TAMBOTOCO_HUANAYPATA.z },
        to: { dx: 240, dz: 104 },
        width: 5,
        stonePath: true,
      },
      {
        from: { dx: 240, dz: 104 },
        to: { dx: TAMBOTOCO_VALLEY_ROAD_END.x, dz: TAMBOTOCO_VALLEY_ROAD_END.z },
        width: 5,
        stonePath: true,
      },
    ],
  },
  atmosphere: {
    fogDensity: 0.0012,
    sunWarmth: 0.96,
    skyTint: '#c9d0d2',
    naturalLight: { bounce: '#8a8468', ground: { trodden: '#8f7b5c', tilled: '#6c5a3d' } },
  },
  timeOfDay: 'morning',
  // 0.5 is noon in Sky; 0.34 is a low mid-morning sun (~31°) from the east. The cave ring, the eaves
  // and the walls cast; the late phases drop flat earth/rock to keep the draw-call cap.
  timeOfDayValue: 0.34,
  startingEra: Era.TAHUANTINSUYO,
  // 320 m / (2.4 m/s × 0.9) ≈ 2:28, the 320 m model-mission crossing band.
  unitSpeedScale: 0.9,
  // The party leaves the cave with little: the hunt feeds the camp and its work turn, and Inticancha's
  // maize and timber are gathered in the valley.
  startingResources: { food: 120, wood: 140, silver: 0, stone: 0 },
  start: {
    // The Ayar leave the cave with their people and nothing built: the workers raise the first camp.
    base: false,
    // The valley ayllus are a scripted garrison, not a skirmish town: their hamlets are the authored
    // site and their warriors arrive with the encounters. No AI town harasses the minka.
    enemyBase: false,
    enemyOpeningUnits: false,
    units: [
      { kind: UnitKind.WORKER, dx: 4, dz: 4, count: 5 },
      { kind: UnitKind.WORKER, dx: 3, dz: 5, count: 1, tag: 'mama_ocllo' },
      { kind: UnitKind.WORKER, dx: 5, dz: 5, count: 1, tag: 'mama_ipacura' },
      { kind: UnitKind.WORKER, dx: 5, dz: 3, count: 1, tag: 'mama_raua' },
      { kind: UnitKind.SOLDIER, dx: 8, dz: 0, count: 6 },
      // The families Ayar Cachi has wronged the most: they leave if the ayllus lean on him once more.
      { kind: UnitKind.SOLDIER, dx: 12, dz: 1, count: 4, tag: 'ayllu_harto' },
      { kind: UnitKind.SOLDIER, dx: 9, dz: 1, count: 1, tag: 'manco_capac' },
      { kind: UnitKind.SOLDIER, dx: 6, dz: -2, count: 1, tag: 'mama_huaco' },
      // Sarmiento (ch. XII): Ayar Cachi was the strongest, and his sling brought down hills.
      { kind: UnitKind.MUSKETEER, dx: 10, dz: -3, count: 1, tag: 'ayar_cachi' },
      { kind: UnitKind.SOLDIER, dx: 9, dz: 3, count: 1, tag: 'ayar_uchu' },
      { kind: UnitKind.MUSKETEER, dx: 11, dz: 3, count: 5 },
      { kind: UnitKind.SCOUT, dx: 13, dz: -1, count: 1, tag: 'ayar_auca' },
    ],
  },
  enemy: {
    active: true,
    difficulty: 'normal',
    aggression: 0.4,
    // The ayllus keep their hamlets and defend them; the encounters are authored.
    economy: false,
    attacks: false,
    scripted: true,
  },
  tutorial: true,
  modelMission: true,
  fates: {
    // The legend still needs them: beaten, they leave the fight and mend at the next halt. Ayar Manco can fall.
    ayar_cachi: 'wounded',
    ayar_uchu: 'wounded',
    ayar_auca: 'wounded',
    mama_huaco: 'wounded',
    mama_ocllo: 'wounded',
    tambochacay: 'untouchable',
    sinchi_roca: 'untouchable',
    copalimayta: 'captive',
  },
  // From Huanacaure the whole valley is in view: the siblings see it before they walk down to it.
  lookouts: [
    { pos: at(TAMBOTOCO_HUANAYPATA), radius: 26, from: 92, opens: 'a2_huanacaure', closes: 'a3_auca' },
    { pos: INTICANCHA, radius: 26, from: 116, opens: 'a2_huanacaure', closes: 'a3_auca' },
    // Whoever holds Huanaypata watches the way Copalimayta comes and the fields of his people.
    { pos: at(TAMBOTOCO_SAUASERAY), radius: 24, from: 66, opens: 'a4_avance', closes: 'a4_asalto' },
  ],
  markers: [
    // The stream off Huanacaure, from the massif down to where it lies in its bed as a river.
    { kind: 'brook', path: TAMBOTOCO_HEADWATER, width: 3.4, look: 'stream' },
    // Sarmiento (ch. XII): a rainbow stood over the huaca when the siblings came up to it.
    {
      kind: 'rainbow',
      from: 'a2_tambochacay',
      until: 'a3_casas',
      pos: { x: TAMBOTOCO_HUANACAURE.x, z: TAMBOTOCO_HUANACAURE.z - 6 },
    },
    {
      kind: 'staff',
      from: 'a3_vara_colca',
      thrownFrom: TAMBOTOCO_MATAHUA,
      pos: TAMBOTOCO_COLCAPAMPA,
      sinks: false,
    },
    { kind: 'staff', from: 'a3_vara_huanay', thrownFrom: TAMBOTOCO_MATAHUA, pos: TAMBOTOCO_VARA, sinks: true },
    // The alcabizas' bounds, planted against the new houses until the water settles the matter.
    {
      kind: 'landmarks',
      from: 'a5_mojones',
      until: 'a5_defensa',
      at: [
        { x: 251, z: 94 },
        { x: 256, z: 91 },
        { x: 240, z: 100 },
        { x: 240, z: 112 },
        { x: 251, z: 116 },
        { x: 254, z: 123 },
      ],
    },
  ],
  // Played as a letterboxed film: two in-engine stills and a campaign map drawn from this terrain. The map uses
  // the mission's own geometry (the cave, the path, Huanacaure, the valley ayllus and Inticancha), so the route
  // the player sees is the one they will walk. It is told as legend and does not tell how the valley yields.
  introStyle: 'cinema',
  intro: [
    {
      kicker: 'Pacaritambo · Tiempo de la leyenda',
      title: 'La cueva de Tambotoco',
      text: 'Ocho hermanos salen de la cueva de Tambotoco: Manco, Auca, Cachi y Uchu, con Mama Ocllo, Mama Huaco, Mama Ipacura y Mama Raua. Buscan tierra fértil. La tradición no tiene fecha; el relato se cuenta como leyenda.',
      seconds: 13,
      source: 'docs/historia/campanas/tambotoco.md',
      image: 'media/tambotoco/cine-cueva.webp',
      motion: 'push',
    },
    {
      kicker: 'La peregrinación',
      title: 'De Tambotoco al valle',
      text: 'El camino sube hacia el norte, por Tambo Quiro y Haysquisro, hasta el cerro de Huanacaure, donde la tradición dice que Ayar Uchu se convierte en piedra. Abajo, pasado Matahua, el valle del Cusco ya tiene gente: huallas, sauaseray y alcabizas.',
      seconds: 14,
      source: 'docs/historia/campanas/tambotoco.md',
      map: {
        // From the cave mouth to the valley ayllus' hamlet: every point of the pilgrimage fits the crop.
        view: { x: 20, z: 20, size: 285 },
        marks: [
          { x: TAMBOTOCO_CAVE.x, z: TAMBOTOCO_CAVE.z, label: 'Tambotoco', side: 'place' },
          { x: TAMBOTOCO_TAMBO_QUIRO.x, z: TAMBOTOCO_TAMBO_QUIRO.z, label: 'Tambo Quiro', side: 'place' },
          { x: TAMBOTOCO_HUANACAURE.x, z: TAMBOTOCO_HUANACAURE.z, label: 'Huanacaure', side: 'place' },
          { x: TAMBOTOCO_MATAHUA.x, z: TAMBOTOCO_MATAHUA.z, label: 'Matahua', side: 'place' },
          {
            x: TAMBOTOCO_HUANAYPATA.x,
            z: TAMBOTOCO_HUANAYPATA.z,
            label: 'Huanaypata',
            side: 'place',
          },
          { x: TAMBOTOCO_INTICANCHA.x, z: TAMBOTOCO_INTICANCHA.z, label: 'Valle del Cusco', side: 'place' },
          { x: TAMBOTOCO_START.x, z: TAMBOTOCO_START.z, label: 'Ayar', side: 'player', delay: 0.6 },
          {
            x: TAMBOTOCO_SAUASERAY.x,
            z: TAMBOTOCO_SAUASERAY.z,
            label: 'Sauaseray',
            side: 'enemy',
            delay: 5,
          },
          { x: TAMBOTOCO_ENEMY.x, z: TAMBOTOCO_ENEMY.z, label: 'Alcabizas', side: 'enemy', delay: 5.4 },
        ],
        routes: [
          {
            side: 'player',
            label: 'Peregrinación',
            points: [
              { x: TAMBOTOCO_START.x, z: TAMBOTOCO_START.z },
              { x: TAMBOTOCO_EXIT.x, z: TAMBOTOCO_EXIT.z },
              { x: TAMBOTOCO_HUANACAURE.x, z: TAMBOTOCO_HUANACAURE.z },
            ],
            delay: 1.2,
            draw: 3,
          },
          {
            side: 'player',
            dashed: true,
            points: [
              { x: TAMBOTOCO_HUANACAURE.x, z: TAMBOTOCO_HUANACAURE.z },
              { x: TAMBOTOCO_INTICANCHA.x, z: TAMBOTOCO_INTICANCHA.z },
            ],
            delay: 4.4,
          },
          {
            side: 'enemy',
            label: 'Ayllus del valle',
            points: [
              { x: TAMBOTOCO_SAUASERAY.x, z: TAMBOTOCO_SAUASERAY.z },
              { x: TAMBOTOCO_HUANAYPATA.x, z: TAMBOTOCO_HUANAYPATA.z },
            ],
            delay: 6.4,
          },
        ],
      },
    },
    {
      kicker: 'Tu mando',
      title: 'Tierra y agua',
      text: 'Guía a los Ayar fuera de la cueva: cada hermano tiene su parte en la leyenda, y a algunos los perderás por el camino. Tú decides cuándo apartar a Ayar Cachi y cuándo ir contra Copalimayta. Después levantarás Inticancha y disputarás el agua de los alcabizas, como cuenta Sarmiento.',
      seconds: 17,
      source: 'docs/historia/campanas/tambotoco.md',
      image: 'media/tambotoco/cine-partida.webp',
      motion: 'pan-right',
    },
  ],
  epilogueImage: 'media/tambotoco/intro-epilogo.webp',
  // No mine in the valley: the goods come with the lands taken in Act IV.
  resourceNames: { silver: 'Bienes de prestigio' },
  resourceIcons: { silver: '🧶' },
  buildingNames: {
    [BuildingKind.MILL]: 'Depósito comunal',
    [BuildingKind.ARSENAL]: 'Casa de armas',
    [BuildingKind.FARM]: 'Chacra',
  },
  // The party leaves the cave with its workers and scout; only the militia and slingers can be raised
  // once the barracks and the Casa de armas stand.
  allowedUnits: [UnitKind.SOLDIER, UnitKind.MUSKETEER],
  allowedBuildings: [
    BuildingKind.HOUSE,
    BuildingKind.FARM,
    BuildingKind.MILL,
    // A movement of families, not an army: the ayllu warriors and honderos can be raised, but no
    // fortresses, walls or towers; the valley yields to the water, not to a siege.
    BuildingKind.BARRACKS,
    BuildingKind.ARSENAL,
  ],
  // The communal store is the one deposit: it takes food and wood, as Caral's does.
  buildingDropTypes: {
    [BuildingKind.MILL]: ['food', 'wood'],
  },
  // No centre, market or institute: the ayllus learn in the communal store, where the seed and the tools are kept.
  // Mama Huaco tests the land in person (Act III), so the store teaches only the valley's terraces.
  allowedTechs: ['killke_andenes'],
  objectives: [
    // Ayar Manco leads the ayllus to the end: without him there is no foundation.
    { id: 'a1_manco', kind: 'protect', entityTag: 'manco_capac', title: 'Mantén con vida a Ayar Manco' },
    // --- Act I: the way out (Sarmiento, chs. XI-XII) ---
    {
      id: 'a1_salida',
      kind: 'reach',
      pos: at(TAMBOTOCO_EXIT),
      radius: 9,
      title: 'Acto I · Sal de Tambotoco y toma el camino',
    },
    {
      id: 'a1_campamento',
      kind: 'build',
      buildingKind: BuildingKind.MILL,
      count: 1,
      hidden: true,
      title: 'Acto I · Levanta un depósito comunal para el campamento',
    },
    {
      id: 'a1_caza',
      kind: 'gather',
      fromNode: 'hunt',
      count: 60,
      hidden: true,
      title: 'Acto I · Caza 60 de comida: llévala al depósito para sostener a las familias',
    },
    {
      id: 'a1_tambo',
      kind: 'hold',
      pos: at(TAMBOTOCO_TAMBO),
      radius: 8,
      unitKind: UnitKind.WORKER,
      time: 20,
      consume: { resource: 'food', perSecond: 1.5, materials: { wood: 30 } },
      hidden: true,
      requires: 'a1_caza',
      title: 'Acto I · Levanta el tambo de Tambo Quiro: mantén obreros en la obra',
    },
    {
      id: 'a1_haysquisro',
      kind: 'hold',
      pos: at(TAMBOTOCO_HAYSQUISRO),
      radius: 12,
      minUnits: 10,
      fighters: true,
      time: 3,
      hidden: true,
      title: 'Acto I · Sigue el camino hasta Haysquisro con tus guerreros',
    },
    // Sarmiento (ch. XII): the siblings agree at Haysquisro to be rid of Ayar Cachi. When they do it is the player's.
    {
      id: 'a1_apartar',
      kind: 'signal',
      group: 'cachi',
      hidden: true,
      title: 'Acto I · Aparta ya a Ayar Cachi',
      call: { label: 'Apartarlo ahora', hint: 'Nadie se marcha; pelearás en el paso sin tu mejor hondero.' },
    },
    {
      id: 'a1_honda',
      kind: 'signal',
      group: 'cachi',
      hidden: true,
      title: 'Acto I · Que Ayar Cachi abra el paso con su honda',
      call: {
        label: 'Usar su honda',
        hint: 'Derriba peñas sobre los que cierran el paso; una parte de tu gente no lo perdonará.',
      },
    },
    // --- Act II: the cave and the hill (Sarmiento, ch. XII) ---
    {
      id: 'a2_paso',
      kind: 'reach',
      pos: at(TAMBOTOCO_PASO),
      radius: 11,
      clearEnemies: true,
      clearRadius: 18,
      hidden: true,
      title: 'Acto II · Abre el paso de la quebrada: la gente del camino lo ha cerrado',
    },
    { id: 'a2_marcha', kind: 'wait', time: 14, hidden: true, optional: true, title: 'Un ayllu se marcha' },
    {
      id: 'a2_cachi',
      kind: 'hold',
      pos: at(TAMBOTOCO_CAPAC_TOCCO),
      radius: 9,
      leadTag: 'ayar_cachi',
      minUnits: 2,
      time: 4,
      hidden: true,
      title: 'Acto II · Lleva a Ayar Cachi y a Tambochacay a la cueva: van por lo olvidado',
    },
    {
      id: 'a2_tambochacay',
      kind: 'wait',
      time: SCENE.cave,
      hidden: true,
      requires: 'a2_cachi',
      title: 'El grito de Ayar Cachi',
    },
    {
      id: 'a2_huanacaure',
      kind: 'hold',
      pos: at(TAMBOTOCO_HUANACAURE, -10, 9),
      radius: 10,
      minUnits: 8,
      fighters: true,
      // Long enough to hear what became of Tambochacay when the party already stood on the hill.
      time: SCENE.summit,
      hidden: true,
      requiresAll: ['a2_paso', 'a2_tambochacay'],
      title: 'Acto II · Sube con tus guerreros al cerro de Huanacaure',
    },
    { id: 'a2_arco', kind: 'wait', optional: true, time: SCENE.rainbow, hidden: true, title: 'El arco del cielo' },
    {
      id: 'a2_valle',
      kind: 'wait',
      optional: true,
      time: SCENE.valley,
      hidden: true,
      title: 'El valle, desde Huanacaure',
    },
    {
      id: 'a2_uchu',
      kind: 'reach',
      entityTag: 'ayar_uchu',
      pos: at(TAMBOTOCO_HUANACAURE, 0, 4),
      radius: 4,
      hidden: true,
      requires: 'a2_valle',
      title: 'Acto II · Envía a Ayar Uchu hasta la huaca de lo alto',
    },
    {
      id: 'a2_piedra',
      kind: 'wait',
      optional: true,
      time: SCENE.uchu,
      hidden: true,
      title: 'Ayar Uchu se hace piedra',
    },
    {
      id: 'a2_ofrenda',
      kind: 'hold',
      pos: at(TAMBOTOCO_HUANACAURE),
      radius: 14,
      minUnits: 2,
      time: 15,
      consume: { resource: 'food', perSecond: 1 },
      hidden: true,
      requires: 'a2_piedra',
      title: 'Acto II · Deja una ofrenda a Ayar Uchu en su huaca: maíz y caza',
    },
    // --- Act III: Matahua (Sarmiento, chs. XII-XIII) ---
    {
      id: 'a3_casas',
      kind: 'build',
      buildingKind: BuildingKind.HOUSE,
      count: 2,
      pos: at(TAMBOTOCO_MATAHUA),
      radius: 24,
      hidden: true,
      requires: 'a2_ofrenda',
      title: 'Acto III · Levanta dos casas en Matahua: aquí pasarán dos años',
    },
    {
      id: 'a3_huarachico',
      kind: 'hold',
      pos: at(TAMBOTOCO_MATAHUA),
      radius: 11,
      minUnits: 4,
      leadTag: 'mama_ocllo',
      time: 18,
      hidden: true,
      requires: 'a3_casas',
      title: 'Acto III · Celebra el huarachico de Sinchi Roca: reúne a tu gente con Mama Ocllo',
    },
    {
      id: 'a3_vara_colca',
      kind: 'signal',
      hidden: true,
      requires: 'a3_huarachico',
      title: 'Acto III · Lanza la primera vara de oro hacia Colcapampa',
      call: { label: 'Lanzar la vara', hint: 'Donde la vara se hinque entera, la tierra es buena.' },
    },
    { id: 'a3_vuelo', kind: 'wait', time: 11, hidden: true, requires: 'a3_vara_colca', title: 'La vara en Colcapampa' },
    {
      id: 'a3_vara_huanay',
      kind: 'signal',
      hidden: true,
      requires: 'a3_vuelo',
      title: 'Acto III · Lanza la segunda vara hacia Huanaypata',
      call: { label: 'Lanzar la otra vara', hint: 'Mama Huaco apunta más lejos, a las chacras del valle.' },
    },
    {
      id: 'a3_auca',
      kind: 'reach',
      entityTag: 'ayar_auca',
      pos: at(TAMBOTOCO_AUCA_STONE),
      radius: 8,
      hidden: true,
      requires: 'a3_vara_huanay',
      title: 'Acto III · Envía solo a Ayar Auca al montón de piedras',
    },
    { id: 'a3_piedra', kind: 'wait', optional: true, time: SCENE.auca, hidden: true, title: 'La piedra de Ayar Auca' },
    // --- Act IV: Huanaypata and Copalimayta (Sarmiento, ch. XIII) ---
    {
      id: 'a4_huallas',
      kind: 'reach',
      entityTag: 'mama_huaco',
      pos: at(TAMBOTOCO_HUANAYPATA),
      radius: 13,
      clearEnemies: true,
      clearRadius: 18,
      hidden: true,
      requires: 'a3_piedra',
      title: 'Acto IV · Toma Huanaypata con Mama Huaco al frente: los huallas la temen',
    },
    {
      id: 'a4_avance',
      kind: 'reach',
      entityTag: 'manco_capac',
      pos: at(TAMBOTOCO_AVANCE),
      radius: 9,
      hidden: true,
      requires: 'a4_huallas',
      title: 'Acto IV · Avanza con Ayar Manco hacia la piedra de Ayar Auca',
    },
    {
      id: 'a4_resiste',
      kind: 'hold',
      pos: at(TAMBOTOCO_HUANAYPATA),
      radius: 15,
      minUnits: 3,
      fighters: true,
      time: 35,
      keepsTime: true,
      hidden: true,
      requires: 'a4_avance',
      title: 'Acto IV · Repliégate a Huanaypata y resiste: Copalimayta trae demasiada gente',
    },
    // Sarmiento lets months pass before the second attack. How many is the player's.
    {
      id: 'a4_pronto',
      kind: 'signal',
      group: 'golpe',
      hidden: true,
      requires: 'a4_resiste',
      title: 'Acto IV · Vuelve sobre Copalimayta enseguida',
      call: { label: 'Atacar ya', hint: 'Su gente está repartida por las chacras; la tuya es la que queda en pie.' },
    },
    {
      id: 'a4_cosecha',
      kind: 'signal',
      group: 'golpe',
      hidden: true,
      requires: 'a4_resiste',
      title: 'Acto IV · Espera a la cosecha',
      call: {
        label: 'Esperar a la cosecha',
        hint: 'Siembras, curas y armas a más gente; él te esperará con toda la suya.',
      },
    },
    {
      id: 'a4_chacras',
      kind: 'build',
      buildingKind: BuildingKind.FARM,
      count: 2,
      optional: true,
      hidden: true,
      requires: 'a4_cosecha',
      title: 'Acto IV · Siembra dos chacras de maíz en Huanaypata',
      reward: 'Maíz para armar guerreros, y cuatro jóvenes más',
    },
    {
      id: 'a4_cuartel',
      kind: 'build',
      buildingKind: BuildingKind.BARRACKS,
      count: 1,
      optional: true,
      hidden: true,
      requires: 'a4_cosecha',
      title: 'Acto IV · Levanta un cuartel para armar guerreros',
      reward: 'Más guerreros para el asalto',
    },
    {
      id: 'a4_meses',
      kind: 'wait',
      time: 210,
      countdown: true,
      optional: true,
      hidden: true,
      requires: 'a4_cosecha',
      title: 'Acto IV · La cosecha: después, Copalimayta te esperará formado',
    },
    {
      // With the maize sown and the barracks up, the player ready does not wait for the clock.
      id: 'a4_segar',
      kind: 'signal',
      optional: true,
      hidden: true,
      title: 'Acto IV · Termina la cosecha cuando tu gente esté lista',
      reward: 'No esperas al final del plazo',
      call: { label: 'Terminar la cosecha', hint: 'Se acaba el tiempo de armar gente: Copalimayta te espera formado.' },
    },
    {
      id: 'a4_asalto',
      kind: 'reach',
      entityTag: 'manco_capac',
      pos: at(TAMBOTOCO_SAUASERAY),
      radius: 13,
      clearEnemies: true,
      clearRadius: 20,
      hidden: true,
      requires: 'a4_resiste',
      title: 'Acto IV · Prende a Copalimayta: entra con Ayar Manco en el pueblo de los sauaseray',
    },
    { id: 'a4_huida', kind: 'wait', time: 16, hidden: true, requires: 'a4_asalto', title: 'Copalimayta deja el valle' },
    // --- Act V: Inticancha and the water (Sarmiento, chs. XIII-XIV) ---
    {
      id: 'a5_traza',
      kind: 'hold',
      pos: INTICANCHA,
      radius: 8,
      unitKind: UnitKind.WORKER,
      time: 15,
      // Ayar Manco founds: the trace waits for him.
      leadTag: 'manco_capac',
      hidden: true,
      requires: 'a4_asalto',
      title: 'Acto V · Traza Inticancha: lleva a Ayar Manco y obreros junto a la piedra de Ayar Auca',
    },
    {
      id: 'a5_acopio',
      kind: 'gather',
      stockpile: { food: 150, wood: 120 },
      hidden: true,
      requires: 'a5_traza',
      title: 'Acto V · Reúne 150 de maíz y 120 de madera: el depósito pagará las canchas',
    },
    ...CANCHA_OBJECTIVES,
    {
      id: 'a5_mojones',
      kind: 'wait',
      time: 40,
      hidden: true,
      requires: 'a5_traza',
      title: 'Los mojones de los alcabizas',
    },
    {
      id: 'a5_incursion',
      kind: 'wait',
      time: 150,
      hidden: true,
      optional: true,
      requires: 'a5_traza',
      title: 'Vuelven los alcabizas',
    },
    {
      id: 'a5_fundada',
      kind: 'wait',
      time: 4,
      hidden: true,
      requiresAll: ['a5_mojones', ...CANCHA_TURNS.map((turn) => turn.id)],
      title: 'Las cuatro canchas en pie',
    },
    {
      id: 'a5_toma',
      kind: 'reach',
      pos: at(TAMBOTOCO_INTAKE),
      radius: 9,
      // The alcabizas guard their water: the intake is taken, not walked into. Their village lies some 23 m away and is
      // left alone.
      clearEnemies: true,
      clearRadius: 12,
      hidden: true,
      requires: 'a5_fundada',
      title: 'Acto V · Toma la bocatoma de la acequia: vence a los alcabizas que la guardan',
    },
    {
      id: 'a5_acequia',
      kind: 'canal_open',
      hidden: true,
      requires: 'a5_toma',
      title: 'Acto V · Abre la compuerta y desvía el agua hacia tus chacras',
    },
    {
      id: 'a5_defensa',
      kind: 'hold',
      pos: at(TAMBOTOCO_INTAKE),
      radius: 15,
      minUnits: 4,
      fighters: true,
      time: 80,
      keepsTime: true,
      hidden: true,
      requires: 'a5_acequia',
      title: 'Acto V · Defiende la bocatoma: los alcabizas vuelven por su agua',
    },
    {
      id: 'a5_ola2',
      kind: 'wait',
      time: 26,
      hidden: true,
      optional: true,
      requires: 'a5_acequia',
      title: 'Segundo ataque',
    },
    {
      id: 'a5_ola3',
      kind: 'wait',
      time: 54,
      hidden: true,
      optional: true,
      requires: 'a5_acequia',
      title: 'Tercer ataque',
    },
    {
      id: 'a5_siembra',
      kind: 'hold',
      pos: at(TAMBOTOCO_SEMENTERA),
      radius: 10,
      unitKind: UnitKind.WORKER,
      minUnits: 2,
      time: 15,
      consume: { resource: 'food', perSecond: 0.5 },
      hidden: true,
      requires: 'a5_defensa',
      title: 'Acto V · Siembra el maíz en la tierra regada: mantén obreros en el campo',
    },
    {
      id: 'a5_en_uso',
      kind: 'wait',
      time: 12,
      hidden: true,
      requires: 'a5_siembra',
      title: 'Acto V · Inticancha en uso: humo en las canchas, maíz en las qollqas y agua en las chacras',
    },
  ],
  triggers: [
    // --- Act I ---
    {
      id: 't_intro',
      condition: { type: 'time', seconds: 6 },
      effects: [
        line(
          'Mama Huaco',
          '—Salimos de la cueva con nuestra gente y las varas de oro. Busquemos tierra y agua: donde la vara se hunda, fundaremos.',
          9,
        ),
      ],
    },
    after('t_salida', 'a1_salida', [
      line(
        MEMORIA,
        'Los ayllus dejan la cueva y bajan hacia Tambo Quiro, la primera parada del camino. Allí harán su campamento.',
      ),
      ...activate('a1_campamento'),
    ]),
    after('t_campamento', 'a1_campamento', [
      whileOpen(
        ['a1_caza'],
        line(
          'Mama Ocllo',
          '—Ya tenemos dónde guardar lo que traigamos. Que los cazadores salgan: las familias necesitan comer.',
        ),
      ),
      // Told over the hunt, which has half a minute of silence.
      line(
        MEMORIA,
        'Ayar Cachi derriba cerros y abre quebradas con su honda, y maltrata a la gente de los pueblos por donde pasa. Sus hermanos empiezan a temerlo.',
        9,
      ),
      ...activate('a1_caza'),
    ]),
    after('t_caza', 'a1_caza', [
      whileOpen(
        ['a1_tambo'],
        line('Mama Ocllo', '—Hay comida en el depósito. Levantad el tambo junto al camino: mi hijo no nacerá al raso.'),
      ),
      shot({ x: TAMBOTOCO_TAMBO.x, z: TAMBOTOCO_TAMBO.z - 3 }, TAMBOTOCO_SHOT.tambo),
      ...activate('a1_tambo'),
    ]),
    after('t_tambo', 'a1_tambo', [
      { type: 'site_phase', phase: 'tambo' },
      line(MEMORIA, 'En Tambo Quiro nace Sinchi Roca, hijo de Ayar Manco y Mama Ocllo.', 7),
      ...activate('a1_haysquisro'),
    ]),
    after('t_haysquisro', 'a1_haysquisro', [
      guard(5, 4, TAMBOTOCO_PASO, TAMBOTOCO_HAYSQUISRO),
      shot(TAMBOTOCO_PASO, TAMBOTOCO_SHOT.pass),
      line(MEMORIA, 'La gente del camino, harta de Ayar Cachi, ha cerrado el paso de la quebrada.', 7),
      whileOpen(
        ['a1_apartar', 'a1_honda'],
        line(
          'Mama Huaco',
          '—Por él nos odian. Hay que apartarlo, hermanos: ahora, o cuando nos haya abierto el camino.',
        ),
      ),
      ...activate('a1_apartar', 'a1_honda'),
    ]),
    // --- Act II ---
    after('t_apartar', 'a1_apartar', [
      objective('a1_honda', 'fail'),
      {
        type: 'act',
        kicker: 'Acto II · La cueva y el cerro',
        title: 'Lo que quedó en Capac Tocco',
        image: 'media/tambotoco/acto-capac-tocco.webp',
        text: 'Le dicen a Ayar Cachi que en la cueva quedaron los vasos de oro, las semillas y el napa, la insignia de señores. Que vuelva por ellos.',
      },
      joins([{ kind: UnitKind.SCOUT, count: 1, tag: 'tambochacay' }], TAMBOTOCO_HAYSQUISRO),
      whileOpen(
        ['a2_cachi'],
        line('Mama Huaco', '—¿Tan fuerte y no te atreves a volver? Ve por lo que olvidamos: Tambochacay irá contigo.'),
      ),
      ...activate('a2_cachi', 'a2_paso'),
    ]),
    after('t_honda', 'a1_honda', [
      objective('a1_apartar', 'fail'),
      {
        type: 'act',
        kicker: 'Acto II · La cueva y el cerro',
        title: 'La honda de Ayar Cachi',
        image: 'media/tambotoco/acto-honda.webp',
        text: 'Ayar Cachi pone una piedra en la honda. La peña se abre y cae sobre los que cierran el paso.',
      },
      { type: 'environment', event: 'earthquake' },
      { type: 'strike', pos: at(TAMBOTOCO_PASO), radius: 14, damage: 45 },
      line('Ayar Cachi', '—¡Apartaos! ¡El camino es de quien puede tomarlo!', 6),
      ...activate('a2_paso'),
    ]),
    // The price of his sling (invention): the families he wronged do not go on with him.
    after(
      't_ayllu_harto',
      'a2_paso',
      [
        { type: 'withdraw', owner: 0, entityTag: 'ayllu_harto', pos: at(TAMBOTOCO_TAMBO, -4, 8) },
        line(
          MEMORIA,
          'Una parte de la gente ya no quiere andar con Ayar Cachi: toma sus armas y se vuelve por el camino.',
        ),
        joins([{ kind: UnitKind.SCOUT, count: 1, tag: 'tambochacay' }], TAMBOTOCO_HAYSQUISRO),
        whileOpen(
          ['a2_cachi'],
          line(
            'Mama Huaco',
            '—Basta. Ayar Cachi, en la cueva quedaron los vasos de oro, las semillas y el napa. ¿Te atreves a volver? Tambochacay irá contigo.',
            9,
          ),
        ),
        ...activate('a2_marcha', 'a2_cachi'),
      ],
      { unlessAny: ['a1_apartar'] },
    ),
    after('t_se_van', 'a2_marcha', [
      { type: 'withdraw', owner: 0, entityTag: 'ayllu_harto', pos: at(TAMBOTOCO_TAMBO), disband: true },
    ]),
    after('t_paso', 'a2_paso', [
      whileOpen(
        ['a2_cachi', 'a2_huanacaure'],
        line('Ayar Manco', '—El paso está libre. Arriba está Huanacaure: desde allí veremos la tierra que buscamos.'),
      ),
    ]),
    after('t_cachi', 'a2_cachi', [
      {
        type: 'memory',
        tag: 'ayar_cachi',
        pos: at(capacTocco(3.4)),
        label: 'Ayar Cachi, emparedado en Capac Tocco',
        form: 'boulder',
      },
      shot(TAMBOTOCO_CAPAC_TOCCO, TAMBOTOCO_SHOT.huanacaure),
      line(
        MEMORIA,
        'Ayar Cachi entra en Capac Tocco. Tambochacay cierra la ventana con una peña y se sienta encima.',
        7,
      ),
      line('Ayar Cachi', '—¡Traidor! ¡No volverás a verme, ni saldrás de aquí: serás piedra!', 6),
      ...activate('a2_tambochacay'),
    ]),
    // Sarmiento (ch. XII): at his shout the hills shook, and Tambochacay was a stone before he could stand up.
    after('t_tambochacay', 'a2_tambochacay', [
      { type: 'environment', event: 'aftershock' },
      { type: 'memory', tag: 'tambochacay', pos: at(capacTocco(6.6, 3)), label: 'Tambochacay, hecho piedra' },
      line(
        MEMORIA,
        'Al grito tiemblan los cerros. Tambochacay queda hecho piedra junto a la ventana, y así lo enseñaban siglos después.',
      ),
      ...activate('a2_huanacaure'),
    ]),
    // The scenes of the summit are told one by one: each goal opens when the last one has been read (`SCENE`).
    after('t_huanacaure', 'a2_huanacaure', [
      shot(TAMBOTOCO_HUANACAURE, TAMBOTOCO_SHOT.huanacaure),
      line('Ayar Manco', '—¡El arco del cielo! Buena señal: el mundo no volverá a perderse por agua.', 6),
      ...activate('a2_arco'),
    ]),
    after('t_valle', 'a2_arco', [
      shot(TAMBOTOCO_HUANAYPATA, TAMBOTOCO_SHOT.valley),
      line(MEMORIA, 'Desde Huanacaure se ve el valle entero. No está vacío: hay chacras, casas y humo.', 6),
      ...activate('a2_valle'),
    ]),
    after('t_huaca', 'a2_valle', [
      shot(TAMBOTOCO_HUANACAURE, TAMBOTOCO_SHOT.huanacaure),
      whileOpen(['a2_uchu'], line('Ayar Uchu', '—Allá, en lo alto, hay una huaca. Yo iré a ella.', 5)),
      ...activate('a2_uchu'),
    ]),
    after('t_uchu', 'a2_uchu', [
      { type: 'memory', tag: 'ayar_uchu', pos: at(TAMBOTOCO_HUANACAURE), label: 'Huaca de Ayar Uchu', form: 'name' },
      { type: 'site_phase', phase: 'huanacaure' },
      { type: 'ritual', pos: at(TAMBOTOCO_HUANACAURE), sound: 'pututu' },
      shot(TAMBOTOCO_HUANACAURE, TAMBOTOCO_SHOT.huanacaure),
      line(
        MEMORIA,
        'Ayar Uchu se sienta sobre la huaca y se vuelve piedra en Huanacaure. Pide a sus hermanos que lo honren primero en sus fiestas.',
        9,
      ),
      ...activate('a2_piedra'),
    ]),
    after('t_piedra', 'a2_piedra', activate('a2_ofrenda')),
    // --- Act III ---
    after('t_ofrenda', 'a2_ofrenda', [
      {
        type: 'act',
        kicker: 'Acto III · Matahua',
        title: 'Dos años al pie del cerro',
        image: 'media/tambotoco/acto-matahua.webp',
        text: 'Los ayllus bajan de Huanacaure y se detienen en Matahua, a las puertas del valle. Allí harán casas, porque se quedarán dos años.',
      },
      { type: 'rest', owner: 0 },
      { type: 'resources', amount: { wood: 60 } },
      shot(TAMBOTOCO_MATAHUA, TAMBOTOCO_SHOT.valley),
      ...activate('a3_casas'),
    ]),
    after('t_casas', 'a3_casas', [
      joins([{ kind: UnitKind.SCOUT, count: 1, tag: 'sinchi_roca' }], TAMBOTOCO_MATAHUA),
      whileOpen(
        ['a3_huarachico'],
        line('Mama Ocllo', '—Sinchi Roca ya no es un niño. Que le horaden las orejas y le den armas, ante Huanacaure.'),
      ),
      ...activate('a3_huarachico'),
    ]),
    after('t_huarachico', 'a3_huarachico', [
      { type: 'ritual', pos: at(TAMBOTOCO_MATAHUA), sound: 'pututu' },
      joins(band(4, 2), TAMBOTOCO_MATAHUA),
      line(
        MEMORIA,
        'Sinchi Roca ya está armado, y con él los jóvenes de los ayllus. Desde entonces, los del Cusco celebran el huarachico ante Huanacaure.',
        9,
      ),
      whileOpen(
        ['a3_vara_colca'],
        line('Mama Huaco', '—Probemos la tierra. Lanzaré dos varas de oro: donde una se hinque entera, sembraremos.'),
      ),
      ...activate('a3_vara_colca'),
    ]),
    after('t_vara_colca', 'a3_vara_colca', [
      shot(TAMBOTOCO_COLCAPAMPA, TAMBOTOCO_SHOT.staff),
      whileOpen(
        ['a3_vara_huanay'],
        line('Mama Huaco', '—En Colcapampa la vara no se hinca: la tierra está suelta y sin andenes. Aquí no.', 7),
      ),
      ...activate('a3_vuelo'),
    ]),
    after('t_vuelo', 'a3_vuelo', activate('a3_vara_huanay')),
    after('t_vara_huanay', 'a3_vara_huanay', [
      { type: 'explore', pos: at(TAMBOTOCO_AUCA_STONE), radius: 14 },
      shot(TAMBOTOCO_VARA, TAMBOTOCO_SHOT.staff),
      line('Mama Huaco', '—¡En Huanaypata entra entera! Esa tierra es buena, aunque la trabajen los huallas.', 7),
      whileOpen(
        ['a3_auca'],
        line(
          'Ayar Manco',
          '—Ayar Auca, hermano: ¿ves aquel montón de piedras? Ve allá volando y siéntate en él, que ese es nuestro sitio.',
          9,
        ),
      ),
      ...activate('a3_auca'),
    ]),
    after('t_auca', 'a3_auca', [
      { type: 'memory', tag: 'ayar_auca', pos: at(TAMBOTOCO_AUCA_STONE), label: 'Piedra de Ayar Auca' },
      shot(TAMBOTOCO_AUCA_STONE, TAMBOTOCO_SHOT.huanacaure),
      { type: 'explore', pos: at(TAMBOTOCO_HUANAYPATA), radius: 26 },
      { type: 'explore', pos: at(TAMBOTOCO_ENEMY), radius: 26 },
      line(
        MEMORIA,
        'Ayar Auca se sienta en el montón de piedras y queda hecho piedra de posesión: de ella, dicen, toma su nombre el Cusco.',
        9,
      ),
      {
        type: 'reinforce',
        owner: 1,
        units: band(7, 3),
        pos: at(TAMBOTOCO_HUANAYPATA),
        radius: 7,
        objective: 'position',
      },
      ...activate('a3_piedra'),
    ]),
    after('t_dueno', 'a3_piedra', [
      {
        type: 'act',
        kicker: 'Acto IV · Copalimayta',
        title: 'La tierra tiene dueño',
        image: 'media/tambotoco/acto-copalimayta.webp',
        text: 'El valle ya es de los huallas, los sauaseray y los alcabizas. Sarmiento cuenta que los recién llegados tomaron sus tierras por la fuerza.',
      },
      ...activate('a4_huallas'),
    ]),
    // --- Act IV ---
    {
      // Sarmiento (ch. XIII): Mama Huaco's cruelty makes the huallas flee. The card says what she did; it is not shown.
      id: 't_huallas_huyen',
      condition: { type: 'unit_near', entityTag: 'mama_huaco', pos: at(TAMBOTOCO_HUANAYPATA), radius: 17 },
      requiresAll: ['a3_auca'],
      effects: [
        {
          type: 'withdraw',
          owner: 1,
          from: at(TAMBOTOCO_HUANAYPATA),
          radius: 30,
          pos: at(TAMBOTOCO_HUALLA_FLIGHT),
          rout: true,
        },
        line(
          MEMORIA,
          'Al ver a Mama Huaco al frente, los huallas se espantan, huyen y dejan sus chacras. Sarmiento cuenta que a los que quedaron no les perdonaron la vida.',
          10,
        ),
      ],
    },
    after('t_huallas', 'a4_huallas', [
      line(
        MEMORIA,
        'Los ayllus ocupan Huanaypata. Más allá, a una milla, está la piedra de Ayar Auca, en tierras de los sauaseray.',
      ),
      ...activate('a4_avance'),
    ]),
    after('t_avance', 'a4_avance', [
      {
        type: 'withdraw',
        owner: 1,
        from: at(TAMBOTOCO_HUALLA_FLIGHT),
        radius: 40,
        pos: at(TAMBOTOCO_HUALLA_FLIGHT),
        disband: true,
      },
      {
        type: 'wave',
        owner: 1,
        units: [{ kind: UnitKind.SOLDIER, count: 1, tag: 'copalimayta' }, ...band(8, 5, 'sauaseray')],
        spawn: at(TAMBOTOCO_SAUASERAY, -6, 6),
        pos: at(TAMBOTOCO_HUANAYPATA),
        target: at(TAMBOTOCO_HUANAYPATA),
        radius: 7,
        formation: 'host',
      },
      shot({ x: TAMBOTOCO_SAUASERAY.x - 8, z: TAMBOTOCO_SAUASERAY.z + 6 }, TAMBOTOCO_SHOT.gate),
      whileOpen(['a4_resiste'], line('Ayar Manco', '—¡Son demasiados! ¡Atrás, a Huanaypata!', 6, true)),
      whileOpen(
        ['a4_resiste'],
        line(MEMORIA, 'Copalimayta, a quien los del valle han tomado por sinchi, sale al paso con toda su gente.', 7),
      ),
      ...activate('a4_resiste'),
    ]),
    after('t_resiste', 'a4_resiste', [
      { type: 'withdraw', owner: 1, pos: at(TAMBOTOCO_SAUASERAY), rout: true },
      line(MEMORIA, 'Copalimayta vuelve a su pueblo. Los de Manco conservan Huanaypata, y poco más.', 7),
      whileOpen(
        ['a4_pronto', 'a4_cosecha'],
        line(
          'Mama Huaco',
          '—Volveremos. La cuestión es cuándo: hoy, que su gente vuelve a las chacras, o tras la cosecha, con más de los nuestros.',
          9,
        ),
      ),
      // What the huallas left in Huanaypata: maize, timber and the goods a barracks and its slings cost.
      { type: 'resources', amount: { food: 120, wood: 120, silver: 100 } },
      ...activate('a4_pronto', 'a4_cosecha'),
    ]),
    after('t_pronto', 'a4_pronto', [
      objective('a4_cosecha', 'fail'),
      // The host goes home to its fields: a few men with their sinchi, the rest where the work is.
      { type: 'withdraw', owner: 1, entityTag: 'sauaseray', pos: at(TAMBOTOCO_SAUASERAY), disband: true },
      { type: 'withdraw', owner: 1, entityTag: 'copalimayta', pos: at(TAMBOTOCO_SAUASERAY), disband: true },
      joinsCopalimayta(),
      guard(2, 2, TAMBOTOCO_SAUASERAY, TAMBOTOCO_HUANAYPATA),
      guard(2, 1, { x: 272, z: 108 }, TAMBOTOCO_HUANAYPATA, 3),
      guard(2, 1, { x: 290, z: 106 }, TAMBOTOCO_HUANAYPATA, 3),
      guard(2, 1, { x: 298, z: 82 }, TAMBOTOCO_HUANAYPATA, 3),
      whileOpen(['a4_asalto'], line('Ayar Manco', '—¡Ahora, que cada cual anda en su chacra! ¡Sobre su pueblo!', 6)),
      ...ASSAULT,
    ]),
    after('t_cosecha', 'a4_cosecha', [
      objective('a4_pronto', 'fail'),
      { type: 'rest', owner: 0 },
      { type: 'withdraw', owner: 1, entityTag: 'sauaseray', pos: at(TAMBOTOCO_SAUASERAY), disband: true },
      { type: 'withdraw', owner: 1, entityTag: 'copalimayta', pos: at(TAMBOTOCO_SAUASERAY), disband: true },
      whileOpen(
        ['a4_meses'],
        line('Mama Ocllo', '—Sanemos a los heridos y sembremos. El maíz de esta tierra dará de comer a muchos.'),
      ),
      ...activate('a4_chacras', 'a4_cuartel', 'a4_meses'),
    ]),
    after('t_chacras', 'a4_chacras', [
      joins(band(3, 1), { x: TAMBOTOCO_HUANAYPATA.x - 8, z: TAMBOTOCO_HUANAYPATA.z + 10 }),
      line('Mama Ocllo', '—Con maíz para todos, cuatro jóvenes más toman las armas.', 6),
    ]),
    after('t_listos', 'a4_chacras', activate('a4_segar'), {
      requiresAll: ['a4_cuartel'],
      unlessAny: ['a4_meses'],
    }),
    after('t_segar', 'a4_segar', [objective('a4_meses', 'complete')]),
    after('t_meses', 'a4_meses', [
      objective('a4_segar', 'fail'),
      joinsCopalimayta(),
      guard(8, 5, TAMBOTOCO_SAUASERAY, TAMBOTOCO_HUANAYPATA, 8),
      // The barracks and the houses took the timber: the season's cutting is what the canchas will be roofed with.
      { type: 'resources', amount: { food: 100, wood: 60 } },
      whileOpen(
        ['a4_asalto'],
        line(
          MEMORIA,
          'Pasa la cosecha, y Huanaypata da mucho maíz. Copalimayta también ha juntado a los suyos y espera formado ante su pueblo.',
          9,
        ),
      ),
      ...ASSAULT,
    ]),
    after('t_asalto', 'a4_asalto', [
      // The men still out in the fields go with their sinchi.
      {
        type: 'withdraw',
        owner: 1,
        from: at(TAMBOTOCO_SAUASERAY),
        radius: 34,
        pos: at(TAMBOTOCO_HUALLA_FLIGHT),
        rout: true,
      },
      { type: 'withdraw', owner: 1, entityTag: 'copalimayta', pos: at(TAMBOTOCO_HUALLA_FLIGHT) },
      line(
        MEMORIA,
        'Prenden a Copalimayta. Por miedo a la muerte, él les deja sus tierras y se va del valle. Nunca más se le vio.',
        9,
      ),
      line('Mama Huaco', '—Sus casas, sus chacras y su gente son nuestras. Trabajarán para nosotros.', 7),
      ...activate('a4_huida'),
      // Sarmiento (ch. XIII): Manco and Mama Huaco take Copalimayta's people too: the hands the foundation needs.
      joins([{ kind: UnitKind.WORKER, count: 5 }], { x: TAMBOTOCO_SAUASERAY.x - 6, z: TAMBOTOCO_SAUASERAY.z + 8 }),
      { type: 'rest', owner: 0 },
      { type: 'resources', amount: { food: 40, wood: 60 } },
      {
        type: 'act',
        kicker: 'Acto V · El agua',
        title: 'Junto a la piedra de Ayar Auca',
        image: 'media/tambotoco/acto-agua.webp',
        text: 'Los ayllus trazan Inticancha en cuatro canchas. A medio tiro de arcabuz viven los alcabizas, que guardan el agua y no quieren a Manco por señor.',
      },
      shot(TAMBOTOCO_INTICANCHA, TAMBOTOCO_SHOT.inticancha),
      ...activate('a5_traza'),
    ]),
    after('t_huida', 'a4_huida', [
      {
        type: 'withdraw',
        owner: 1,
        from: at(TAMBOTOCO_HUALLA_FLIGHT),
        radius: 60,
        pos: at(TAMBOTOCO_HUALLA_FLIGHT),
        disband: true,
      },
      { type: 'withdraw', owner: 1, entityTag: 'copalimayta', pos: at(TAMBOTOCO_HUALLA_FLIGHT), disband: true },
    ]),
    // --- Act V ---
    after('t_traza', 'a5_traza', [
      { type: 'site_phase', phase: 'inticancha' },
      shot({ x: TAMBOTOCO_INTICANCHA.x + 3, z: TAMBOTOCO_INTICANCHA.z + 3 }, TAMBOTOCO_SHOT.inticancha),
      line(
        MEMORIA,
        'Primero se levanta la Casa del Sol, pequeña, de piedra y paja. Alrededor se reparten cuatro barrios, que llaman canchas: Quinticancha, Chumpicancha, Sayricancha y Yarampuycancha. Hacen falta maíz para la gente y madera para los techos.',
        9,
      ),
      ...activate('a5_acopio', 'a5_mojones', 'a5_incursion'),
    ]),
    after('t_acopio', 'a5_acopio', [
      whileOpen(
        ['a5_fundada'],
        line(
          'Mama Ocllo',
          '—El maíz y la madera están en el depósito. Empieza por la cancha que quieras: el depósito paga mientras los obreros trabajan.',
        ),
      ),
      ...activate(...CANCHA_TURNS.map((turn) => turn.id)),
      objective('a5_fundada', 'activate'),
    ]),
    // The chronicle names the four canchas and says nothing of their use.
    ...CANCHA_TURNS.map((turn, i) =>
      after(`t_${turn.id}`, turn.id, [line(MEMORIA, `${TAMBOTOCO_CANCHAS[i]!.name} ya está en pie. ${turn.use}`, 6)]),
    ),
    // Sarmiento (ch. XIII-XIV): the alcabizas set their bounds against the newcomers and cry them out of their land.
    after(
      't_mojones',
      'a5_mojones',
      [
        alcabizas(4, 2, TAMBOTOCO_INTICANCHA),
        whileOpen(
          ['a5_toma'],
          line(
            MEMORIA,
            'Los alcabizas plantan sus mojones junto a las canchas y gritan: «¡Fuera, fuera de nuestra tierra!».',
            8,
            true,
          ),
        ),
      ],
      { unlessAny: ['a5_toma'] },
    ),
    after(
      't_incursion',
      'a5_incursion',
      [
        alcabizas(5, 3, TAMBOTOCO_INTICANCHA),
        whileOpen(['a5_toma'], line('Mama Huaco', '—Vuelven. Mientras tengan el agua, no dejarán la tierra.', 7, true)),
      ],
      { unlessAny: ['a5_toma'] },
    ),
    after('t_fundada', 'a5_fundada', [
      { type: 'site_phase', phase: 'fundada' },
      { type: 'rest', owner: 0 },
      // The first maize in the round qollqas of Chumpicancha, and the timber left over from the roofs, arm whoever
      // is missing for the water.
      { type: 'resources', amount: { food: 120, wood: 80 } },
      // The raiders who got home put down their arms: the guard at the intake is what stands now.
      { type: 'withdraw', owner: 1, entityTag: 'alcabizas', pos: at(TAMBOTOCO_ENEMY), disband: true },
      guard(5, 3, TAMBOTOCO_INTAKE, TAMBOTOCO_INTICANCHA),
      whileOpen(
        ['a5_toma'],
        line('Mama Huaco', '—Inticancha está en pie. Ahora, el agua: quitémosles la acequia y harán lo que queramos.'),
      ),
      shot({ x: TAMBOTOCO_CANAL_GATE.x + 1, z: TAMBOTOCO_CANAL_GATE.z + 1 }, TAMBOTOCO_SHOT.gate),
      ...activate('a5_toma'),
    ]),
    after('t_toma', 'a5_toma', [
      whileOpen(
        ['a5_acequia'],
        line(MEMORIA, 'La bocatoma queda libre. Abre la compuerta y el agua correrá hacia las chacras nuevas.'),
      ),
      ...activate('a5_acequia'),
    ]),
    after('t_acequia', 'a5_acequia', [
      alcabizas(5, 2, TAMBOTOCO_INTAKE),
      whileOpen(
        ['a5_defensa'],
        line('Mama Huaco', '—¡El agua es nuestra! Ya vienen por ella: ¡que nadie se aparte de la bocatoma!', 7, true),
      ),
      ...activate('a5_defensa', 'a5_ola2', 'a5_ola3'),
    ]),
    after('t_ola2', 'a5_ola2', [
      alcabizas(5, 3, TAMBOTOCO_INTAKE),
      whileOpen(['a5_defensa'], line('Ayar Manco', '—¡Otra vez! ¡Cerrad el vado!', 5, true)),
    ]),
    after('t_ola3', 'a5_ola3', [
      alcabizas(6, 4, TAMBOTOCO_INTAKE),
      whileOpen(
        ['a5_defensa'],
        line(MEMORIA, 'Sus chacras ya se secan. Los alcabizas ponen en este ataque todo lo que les queda.', 6, true),
      ),
    ]),
    after('t_defensa', 'a5_defensa', [
      // The documented leverage (Sarmiento): without the water the alcabizas do as the newcomers wish.
      { type: 'truce' },
      line(
        MEMORIA,
        'Sin agua, los alcabizas ceden y dan tributo de sus frutos. No es el final: volverán a alzarse en tiempos de Mayta Cápac.',
        9,
      ),
      shot(TAMBOTOCO_SEMENTERA, TAMBOTOCO_SHOT.outlet),
      ...activate('a5_siembra'),
    ]),
    after('t_siembra', 'a5_siembra', [
      shot(TAMBOTOCO_INTICANCHA, TAMBOTOCO_SHOT.inticancha),
      line(
        'Ayar Manco',
        '—Cuatro hermanos salimos de la cueva, y tres son piedra en el camino. Que lo recuerde quien viva aquí.',
        10,
      ),
      ...activate('a5_en_uso'),
    ]),
    // The valley was inhabited: walking near each hamlet tells who lived there (no objective, no reward).
    {
      id: 't_vista_sauaseray',
      condition: { type: 'unit_near', entityTag: 'manco_capac', pos: at(TAMBOTOCO_SAUASERAY), radius: 16 },
      effects: [
        line(
          MEMORIA,
          'Los sauaseray ocupan el corazón del valle. Su identificación como grupo es plausible, no demostrada.',
          7,
        ),
      ],
    },
    {
      id: 't_vista_alcabizas',
      condition: { type: 'unit_near', entityTag: 'manco_capac', pos: at(TAMBOTOCO_ENEMY), radius: 16 },
      effects: [
        line(
          MEMORIA,
          'Los alcabizas cuidan la acequia. Para Betanzos, su señor Alcaviza recibió a los recién llegados en amistad.',
          7,
        ),
      ],
    },
  ],
};
