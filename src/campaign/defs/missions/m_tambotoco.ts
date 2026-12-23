import { Era, CivId, HistoricalPeriod, UnitKind, BuildingKind } from '../../../core/types';
import type { MissionDef } from '../../types';
import {
  aylluVillage,
  TAMBOTOCO_CAVE,
  TAMBOTOCO_INTICANCHA,
  TAMBOTOCO_INTICANCHA_HUTS,
  TAMBOTOCO_SHRINE as TAMBOTOCO_HUANACAURE,
  TAMBOTOCO_TAMBO,
  TAMBOTOCO_VILLAGES,
} from '../../../model/defs/tambotocoLayout';
import { TAMBOTOCO_LANDSCAPE } from '../../../model/defs/landscape';
import { TAMBOTOCO_HEIGHTMAP_WORLD_SIZE } from '../../../model/defs/tambotocoHeightmap';

// Los hijos de Tambotoco: the cave, the Huanacaure huaca, the inhabited valley and Inticancha.
// The route runs south-west to north-east, as Pacaritambo lies south-south-west of Cusco.
const TAMBOTOCO_MAP_SIZE = TAMBOTOCO_HEIGHTMAP_WORLD_SIZE;
const TAMBOTOCO_TAMBO_QUIRO = TAMBOTOCO_TAMBO;
const INTICANCHA = { dx: TAMBOTOCO_INTICANCHA.x, dz: TAMBOTOCO_INTICANCHA.z };
/** Ayar Cachi's memory stands at the cave mouth, on the route side of the cave's blocker. */
const TAMBOTOCO_CAPAC_TOCCO = { x: TAMBOTOCO_CAVE.x - 6, z: TAMBOTOCO_CAVE.z - 2 } as const;
/** Matahua, at the foot of Huanacaure on the way down to the valley. */
export const TAMBOTOCO_MATAHUA = { x: 190, z: 148 } as const;
/** The party's start at the cave mouth and the Act I exit by Tambo Quiro. */
const TAMBOTOCO_START = { x: 96, z: 238 } as const;
const TAMBOTOCO_OPENING = { x: 92, z: 242 } as const;
const TAMBOTOCO_EXIT = { x: 116, z: 224 } as const;
/** Where the valley road ends, past Inticancha. */
const TAMBOTOCO_VALLEY_ROAD_END = { x: 278, z: 96 } as const;
const TAMBOTOCO_ENEMY = { x: aylluVillage('alcabizas').x, z: aylluVillage('alcabizas').z } as const;
/** Canal head on the stream bank: the intake and the stone plug are the same place. */
const TAMBOTOCO_CANAL_HEAD = { x: 214, z: 120 } as const;
export const TAMBOTOCO_CANAL_GATE = TAMBOTOCO_CANAL_HEAD;
/** Canal anchor for props/placement, in world metres. */
export const TAMBOTOCO_INTAKE = TAMBOTOCO_CANAL_HEAD;
export const TAMBOTOCO_OUTLET = { x: 284, z: 90 } as const;
/** The second irrigated sector, where the acequia turns east. */
export const TAMBOTOCO_SECOND_SECTOR = { x: 270, z: 128 } as const;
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
  valley: { zoom: 46, seconds: 2.4 },
  gate: { zoom: 36, seconds: 1.8 },
  inticancha: { zoom: 48, seconds: 2.4 },
  foundation: { zoom: 29, seconds: 2.2 },
  outlet: { zoom: 34, seconds: 2.0 },
} as const;

interface CanchaTurn {
  id: string;
  phase: string;
  label: string;
  title: string;
  materials: { wood?: number; food?: number };
  requires: string;
}

/** One cancha's work turn: the communal store pays the crew and the cancha's materials while workers hold. */
function canchaWorkTurn(turn: CanchaTurn) {
  return {
    id: turn.id,
    kind: 'hold' as const,
    pos: INTICANCHA,
    radius: 9,
    unitKind: UnitKind.WORKER,
    time: 15,
    consume: { resource: 'food' as const, perSecond: 1.5, materials: turn.materials },
    raisesPhase: turn.phase,
    hidden: true,
    awaitsCall: true,
    startsAt: { heritageId: 'tambotoco_inticancha' as const, label: turn.label },
    requires: turn.requires,
    title: turn.title,
  };
}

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
  ],
  title: 'Los hijos de Tambotoco',
  subtitle: 'Pacaritambo–Cusco · Leyenda',
  history:
    'La tradición que recoge Sarmiento cuenta que ocho hermanos salieron de la cueva de Tambotoco, en Pacaritambo, y peregrinaron hacia el valle del Cusco. Sus hermanos engañaron a Ayar Cachi y lo emparedaron en la misma cueva, Ayar Uchu se convirtió en piedra en Huanacaure y Ayar Auca, vuelto piedra, dio nombre al sitio del Cusco. Cieza y Betanzos cuentan versiones con otros nombres y otro orden.\n' +
    'En el valle ya vivían huallas, sauaseray y alcabizas. Los recién llegados tomaron tierras, fundaron Inticancha y después quitaron el agua a los alcabizas. Se cuenta como Leyenda: el Códice señala que Sarmiento escribió para desacreditar a los incas y que Garcilaso da otra versión.',
  victory:
    'Inticancha queda fundada, sus cuatro canchas ordenan el sitio y el agua riega las chacras del asentamiento. Aquí acaba la leyenda: el señorío del Cusco crecerá después, ya en la historia, hasta el Tahuantinsuyo.',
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
        z: TAMBOTOCO_HUANACAURE.z / TAMBOTOCO_MAP_SIZE,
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
        // The tambo at Tambo Quiro and Inticancha's house plots rise in place: nothing is built on them.
        { x: 124 / TAMBOTOCO_MAP_SIZE, z: 218 / TAMBOTOCO_MAP_SIZE, rx: 0.035, rz: 0.02 },
        ...TAMBOTOCO_INTICANCHA_HUTS.map((hut) => ({
          x: hut.x / TAMBOTOCO_MAP_SIZE,
          z: hut.z / TAMBOTOCO_MAP_SIZE,
          rx: 0.014,
          rz: 0.012,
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
        { x: 220 / TAMBOTOCO_MAP_SIZE, z: 126 / TAMBOTOCO_MAP_SIZE },
        { x: 228 / TAMBOTOCO_MAP_SIZE, z: 130 / TAMBOTOCO_MAP_SIZE },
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
      lockedHint: 'La compuerta es de los alcabizas: primero funda Inticancha junto a la piedra de Ayar Auca.',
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
      { kind: UnitKind.WORKER, dx: 4, dz: 4, count: 2 },
      { kind: UnitKind.WORKER, dx: 3, dz: 5, count: 1, tag: 'mama_ocllo' },
      { kind: UnitKind.WORKER, dx: 5, dz: 5, count: 1, tag: 'mama_ipacura' },
      { kind: UnitKind.WORKER, dx: 5, dz: 3, count: 1, tag: 'mama_raua' },
      { kind: UnitKind.SOLDIER, dx: 8, dz: 0, count: 5 },
      { kind: UnitKind.SOLDIER, dx: 9, dz: 1, count: 1, tag: 'manco_capac' },
      { kind: UnitKind.SOLDIER, dx: 6, dz: -2, count: 1, tag: 'mama_huaco' },
      // Sarmiento (ch. XII): Ayar Cachi was the strongest, and his sling brought down hills.
      { kind: UnitKind.MUSKETEER, dx: 10, dz: -3, count: 1, tag: 'ayar_cachi' },
      { kind: UnitKind.SOLDIER, dx: 9, dz: 3, count: 1, tag: 'ayar_uchu' },
      { kind: UnitKind.MUSKETEER, dx: 11, dz: 3, count: 2 },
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
  },
  tutorial: true,
  modelMission: true,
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
      text: 'El camino sube hacia el norte, por Tambo Quiro y Haysquisro, hasta el cerro de Huanacaure, donde la tradición dice que Ayar Uchu se convierte en piedra. Abajo, pasado Matahua, el valle del Cusco ya está habitado por huallas, sauaseray y alcabizas.',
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
            x: TAMBOTOCO_VILLAGES[0]!.x,
            z: TAMBOTOCO_VILLAGES[0]!.z,
            label: 'Huallas',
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
      text: 'Guía a los Ayar fuera de la cueva: cada hermano tiene su parte en la leyenda, y a algunos los perderás por el camino. En el valle tomarás las tierras de huallas y sauaseray, levantarás Inticancha y solo entonces disputarás el agua de los alcabizas, como cuenta Sarmiento.',
      seconds: 16,
      source: 'docs/historia/campanas/tambotoco.md',
      image: 'media/tambotoco/cine-partida.webp',
      motion: 'pan-right',
    },
  ],
  epilogueImage: 'media/tambotoco/intro-epilogo.webp',
  // No mine in the valley: the goods come with the lands taken in Act III.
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
    // --- Act I: the cave, Tambo Quiro and Haysquisro ---
    {
      id: 'a1_salida',
      kind: 'reach',
      pos: { dx: TAMBOTOCO_EXIT.x, dz: TAMBOTOCO_EXIT.z },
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
      pos: { dx: TAMBOTOCO_TAMBO.x, dz: TAMBOTOCO_TAMBO.z },
      radius: 8,
      unitKind: UnitKind.WORKER,
      time: 25,
      consume: { resource: 'food', perSecond: 1.5, materials: { wood: 30 } },
      afterPhase: 'tambo',
      hidden: true,
      requires: 'a1_caza',
      title: 'Acto I · Levanta el tambo de Tambo Quiro: mantén obreros en la obra',
    },
    // Ayar Manco leads the ayllus to the end: without him there is no foundation.
    {
      id: 'a1_manco',
      kind: 'protect',
      entityTag: 'manco_capac',
      title: 'Mantén con vida a Ayar Manco',
    },
    {
      id: 'a1_haysquisro',
      kind: 'reach',
      pos: { dx: TAMBOTOCO_HAYSQUISRO.x, dz: TAMBOTOCO_HAYSQUISRO.z },
      radius: 9,
      hidden: true,
      title: 'Acto I · Sigue el camino hasta Haysquisro',
    },
    // Sarmiento (ch. XII): at Haysquisro the siblings send Ayar Cachi back to Capac Tocco for the things left
    // behind, and Tambochacay walls him in. The player gives the order the legend tells.
    {
      id: 'a1_cachi',
      kind: 'reach',
      entityTag: 'ayar_cachi',
      pos: { dx: TAMBOTOCO_CAPAC_TOCCO.x, dz: TAMBOTOCO_CAPAC_TOCCO.z },
      radius: 9,
      hidden: true,
      requires: 'a1_haysquisro',
      title: 'Acto I · Envía a Ayar Cachi a Capac Tocco: debe volver a la cueva',
    },
    // --- Act II: Huanacaure ---
    {
      id: 'a2_huanacaure',
      kind: 'inspect',
      heritageIds: ['tambotoco_huanacaure'],
      inspectRadius: 14,
      pos: { dx: TAMBOTOCO_HUANACAURE.x, dz: TAMBOTOCO_HUANACAURE.z },
      radius: 18,
      hidden: true,
      title: 'Acto II · Sube a Huanacaure y abre la ficha de la huaca',
    },
    // Sarmiento (ch. XII): Ayar Uchu sits on the huaca and turns to stone. He is the one who must reach it.
    {
      id: 'a2_uchu',
      kind: 'reach',
      entityTag: 'ayar_uchu',
      pos: { dx: TAMBOTOCO_HUANACAURE.x, dz: TAMBOTOCO_HUANACAURE.z + 6 },
      radius: 9,
      hidden: true,
      requires: 'a2_huanacaure',
      title: 'Acto II · Lleva a Ayar Uchu hasta la huaca',
    },
    // Turned to stone, Ayar Uchu asks to be the first to receive the offerings. The party leaves maize and
    // game at the huaca while it stays there; the store pays the offering.
    {
      id: 'a2_ofrenda',
      kind: 'hold',
      pos: { dx: TAMBOTOCO_HUANACAURE.x, dz: TAMBOTOCO_HUANACAURE.z },
      radius: 14,
      minUnits: 2,
      time: 20,
      consume: { resource: 'food', perSecond: 1 },
      hidden: true,
      requires: 'a2_uchu',
      title: 'Acto II · Deja una ofrenda a Ayar Uchu: maíz y caza, en su huaca',
    },
    {
      id: 'a2_manantial',
      kind: 'reach',
      pos: { dx: 196, dz: 154 },
      radius: 8,
      optional: true,
      hidden: true,
      title: 'Acto II · Explora la quebrada que baja de Huanacaure',
      reward: 'Solo historia: de dónde viene el agua del valle',
    },
    // --- Act III: the inhabited valley ---
    // Sarmiento (ch. XIII): at Matahua the party arms Sinchi Roca and bores his ears, the huarachico, and stays
    // there two years. His mother brings him: the rite waits for Mama Ocllo.
    {
      id: 'a3_huarachico',
      kind: 'hold',
      pos: { dx: TAMBOTOCO_MATAHUA.x, dz: TAMBOTOCO_MATAHUA.z },
      radius: 10,
      minUnits: 2,
      leadTag: 'mama_ocllo',
      time: 20,
      hidden: true,
      title: 'Acto III · Celebra el huarachico de Sinchi Roca: baja a Matahua con Mama Ocllo',
    },
    // From Matahua, Ayar Manco sends Ayar Auca flying to the heap of stones at the site of Cusco.
    {
      id: 'a3_auca',
      kind: 'reach',
      entityTag: 'ayar_auca',
      pos: { dx: TAMBOTOCO_AUCA_STONE.x, dz: TAMBOTOCO_AUCA_STONE.z },
      radius: 8,
      hidden: true,
      requires: 'a3_huarachico',
      title: 'Acto III · Adelanta a Ayar Auca: llévalo solo hasta el montón de piedras del Cusco',
    },
    // Mama Huaco throws two gold staffs north from Matahua: she tests both fields, in either order.
    {
      id: 'a3_vara_colca',
      kind: 'reach',
      entityTag: 'mama_huaco',
      pos: { dx: TAMBOTOCO_COLCAPAMPA.x, dz: TAMBOTOCO_COLCAPAMPA.z },
      radius: 7,
      hidden: true,
      requires: 'a3_auca',
      title: 'Acto III · Lleva a Mama Huaco a probar la tierra de Colcapampa',
    },
    {
      id: 'a3_vara_huanay',
      kind: 'reach',
      entityTag: 'mama_huaco',
      pos: { dx: TAMBOTOCO_VARA.x, dz: TAMBOTOCO_VARA.z },
      radius: 7,
      hidden: true,
      requires: 'a3_auca',
      title: 'Acto III · Lleva a Mama Huaco a probar la tierra de Huanaypata',
    },
    {
      id: 'a3_huallas',
      kind: 'reach',
      pos: { dx: TAMBOTOCO_HUANAYPATA.x, dz: TAMBOTOCO_HUANAYPATA.z },
      radius: 12,
      clearEnemies: true,
      clearRadius: 18,
      hidden: true,
      requiresAll: ['a3_vara_colca', 'a3_vara_huanay'],
      title: 'Acto III · Toma Huanaypata: los huallas defienden sus chacras',
    },
    // Copalimayta comes out and turns the party back to Huanaypata; months later it attacks his hamlet.
    {
      id: 'a3_avance',
      kind: 'reach',
      entityTag: 'manco_capac',
      pos: { dx: TAMBOTOCO_AVANCE.x, dz: TAMBOTOCO_AVANCE.z },
      radius: 8,
      hidden: true,
      requires: 'a3_huallas',
      title: 'Acto III · Avanza con Ayar Manco hacia el sitio del Cusco',
    },
    {
      id: 'a3_resiste',
      kind: 'hold',
      pos: { dx: TAMBOTOCO_HUANAYPATA.x, dz: TAMBOTOCO_HUANAYPATA.z },
      radius: 14,
      minUnits: 3,
      time: 30,
      hidden: true,
      requires: 'a3_avance',
      title: 'Acto III · Repliégate a Huanaypata y resiste a Copalimayta',
    },
    {
      id: 'a3_cuartel',
      kind: 'build',
      buildingKind: BuildingKind.BARRACKS,
      count: 1,
      hidden: true,
      requires: 'a3_resiste',
      title: 'Acto III · Hazte fuerte en Huanaypata: levanta un cuartel para armar a tu gente',
    },
    {
      id: 'a3_chacras',
      kind: 'build',
      buildingKind: BuildingKind.FARM,
      count: 2,
      hidden: true,
      requires: 'a3_resiste',
      // Sarmiento (ch. XIII): Huanaypata gave the newcomers a good maize harvest. The valley's game does not
      // feed a host: the fields do.
      title: 'Acto III · Siembra dos chacras de maíz en Huanaypata: la caza no alimenta a tanta gente',
    },
    {
      id: 'a3_sauaseray',
      kind: 'reach',
      entityTag: 'manco_capac',
      pos: { dx: TAMBOTOCO_SAUASERAY.x, dz: TAMBOTOCO_SAUASERAY.z },
      radius: 12,
      clearEnemies: true,
      clearRadius: 18,
      hidden: true,
      requiresAll: ['a3_cuartel', 'a3_chacras'],
      title: 'Acto III · Entra en el pueblo de los sauaseray: vence a la guardia de Copalimayta y lleva a Ayar Manco',
    },
    // --- Act IV: Inticancha and the water ---
    {
      id: 'a4_traza',
      kind: 'hold',
      pos: INTICANCHA,
      radius: 8,
      unitKind: UnitKind.WORKER,
      time: 20,
      // Ayar Manco founds: the trace waits for him.
      leadTag: 'manco_capac',
      afterPhase: 'inticancha',
      hidden: true,
      requires: 'a3_sauaseray',
      title: 'Acto IV · Traza Inticancha: lleva a Ayar Manco y obreros junto a la piedra de Ayar Auca',
    },
    {
      id: 'a4_acopio',
      kind: 'gather',
      // Huanaypata already feeds the party (Act III), so the stockpile is the canchas' own share.
      stockpile: { food: 180, wood: 120 },
      hidden: true,
      requires: 'a4_traza',
      title: 'Acto IV · Reúne 180 de maíz y 120 de madera: se guardan en el depósito comunal',
    },
    canchaWorkTurn({
      id: 'a4_obra_q',
      phase: 'cancha_q',
      label: '🏗️ Quinticancha',
      materials: { wood: 30 },
      requires: 'a4_acopio',
      title: 'Acto IV · Levanta Quinticancha, la primera cancha',
    }),
    canchaWorkTurn({
      id: 'a4_obra_ch',
      phase: 'cancha_ch',
      label: '🏗️ Chumpicancha',
      materials: { wood: 30, food: 40 },
      requires: 'a4_obra_q',
      title: 'Acto IV · Levanta Chumpicancha, la segunda cancha',
    }),
    canchaWorkTurn({
      id: 'a4_obra_s',
      phase: 'cancha_s',
      label: '🏗️ Sayricancha',
      materials: { wood: 30 },
      requires: 'a4_obra_ch',
      title: 'Acto IV · Levanta Sayricancha, la tercera cancha',
    }),
    canchaWorkTurn({
      id: 'a4_obra_y',
      phase: 'cancha_y',
      label: '🏗️ Yarampuycancha',
      materials: { wood: 30, food: 40 },
      requires: 'a4_obra_s',
      title: 'Acto IV · Levanta Yarampuycancha, la última cancha',
    }),
    {
      id: 'a5_toma',
      kind: 'reach',
      pos: { dx: TAMBOTOCO_INTAKE.x, dz: TAMBOTOCO_INTAKE.z },
      radius: 9,
      // The alcabizas guard their water: the intake is taken, not walked into.
      clearEnemies: true,
      clearRadius: 16,
      hidden: true,
      title: 'Acto IV · Toma la bocatoma de la acequia: vence a los alcabizas que la guardan',
    },
    {
      id: 'a5_acequia',
      kind: 'canal_open',
      hidden: true,
      title: 'Acto IV · Abre la compuerta y desvía el agua hacia tus chacras',
    },
    {
      id: 'a4_andenes',
      kind: 'research',
      tech: 'killke_andenes',
      hidden: true,
      requires: 'a5_acequia',
      title: 'Acto IV · Adopta los andenes y la chaquitaclla: los ayllus del valle los enseñan en el depósito comunal',
    },
    {
      id: 'a5_riego',
      kind: 'build',
      buildingKind: BuildingKind.FARM,
      pos: { dx: TAMBOTOCO_OUTLET.x, dz: TAMBOTOCO_OUTLET.z },
      radius: 8,
      count: 1,
      hidden: true,
      requires: 'a4_andenes',
      title: 'Acto IV · Riega una chacra junto a la acequia',
    },
    {
      id: 'a5_riego_2',
      kind: 'build',
      buildingKind: BuildingKind.FARM,
      pos: { dx: TAMBOTOCO_SECOND_SECTOR.x, dz: TAMBOTOCO_SECOND_SECTOR.z },
      radius: 5,
      count: 1,
      optional: true,
      hidden: true,
      requires: 'a4_andenes',
      title: 'Acto IV · Lleva el agua al segundo sector de chacras',
      reward: 'Otra chacra con riego',
    },
    // The first sowing on the watered land: a work turn of the families, paid with the store's seed.
    {
      id: 'a4_siembra',
      kind: 'hold',
      pos: { dx: TAMBOTOCO_OUTLET.x, dz: TAMBOTOCO_OUTLET.z },
      radius: 10,
      unitKind: UnitKind.WORKER,
      minUnits: 2,
      time: 20,
      consume: { resource: 'food', perSecond: 0.5 },
      hidden: true,
      requires: 'a5_riego',
      title: 'Acto IV · Siembra el maíz en las chacras regadas: mantén obreros en el campo',
    },
    {
      id: 'a4_en_uso',
      kind: 'wait',
      time: 12,
      hidden: true,
      requires: 'a4_siembra',
      title: 'Acto IV · Inticancha en uso: humo en las canchas, maíz en las qollqas y agua en las chacras',
    },
  ],
  triggers: [
    {
      id: 't_intro',
      condition: { type: 'time', seconds: 6 },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Mama Huaco',
          duration: 9,
          text: '—Salimos de la cueva con nuestra gente y las varas de oro. Busquemos tierra y agua: donde la vara se hunda, fundaremos.',
        },
      ],
    },
    {
      id: 't_salida',
      condition: { type: 'objective', objectiveId: 'a1_salida', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Memoria de los Ayar',
          duration: 8,
          text: 'La partida deja la cueva y baja hacia Tambo Quiro, la primera parada del camino. Allí hará su campamento.',
        },
        { type: 'objective', objectiveId: 'a1_campamento', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_campamento',
      condition: { type: 'objective', objectiveId: 'a1_campamento', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Mama Ocllo',
          duration: 8,
          text: '—Ya tenemos dónde guardar lo que traigamos. Que los cazadores salgan: las familias necesitan comer.',
        },
        { type: 'objective', objectiveId: 'a1_caza', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_caza',
      condition: { type: 'objective', objectiveId: 'a1_caza', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Mama Ocllo',
          duration: 8,
          text: '—Hay comida en el depósito. Que los obreros levanten el tambo junto al camino: comerán de la reserva mientras trabajan.',
        },
        {
          type: 'camera',
          pos: { dx: TAMBOTOCO_TAMBO.x, dz: TAMBOTOCO_TAMBO.z - 3 },
          reveal: TAMBOTOCO_CAMERA_REVEAL,
          ...TAMBOTOCO_SHOT.tambo,
        },
        { type: 'objective', objectiveId: 'a1_tambo', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_tambo',
      condition: { type: 'objective', objectiveId: 'a1_tambo', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'tambo' },
        {
          type: 'dialogue',
          speaker: 'Memoria de los Ayar',
          duration: 9,
          text: 'En Tambo Quiro nace Sinchi Roca, hijo de Manco y Mama Ocllo. La partida sigue el camino: la honda de Ayar Cachi, dicen, derriba cerros y abre quebradas, y sus hermanos empiezan a temerlo.',
        },
        { type: 'objective', objectiveId: 'a1_haysquisro', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_haysquisro',
      condition: { type: 'objective', objectiveId: 'a1_haysquisro', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Memoria de los Ayar',
          duration: 10,
          text: 'En Haysquisro los hermanos se conciertan para apartar a Ayar Cachi. Le dicen que en Capac Tocco quedaron los vasos de oro, las semillas y el napa, la insignia de señores, y que vuelva por ellos.',
        },
        {
          type: 'dialogue',
          speaker: 'Mama Huaco',
          duration: 8,
          text: '—¿Tan fuerte y no te atreves a volver? Ve por lo que olvidamos: Tambochacay irá contigo.',
        },
        { type: 'objective', objectiveId: 'a1_cachi', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_cachi',
      condition: { type: 'objective', objectiveId: 'a1_cachi', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Memoria de los Ayar',
          duration: 10,
          text: 'Ayar Cachi entra en Capac Tocco. Tambochacay, que lo acompaña, cierra la ventana con una peña y se sienta encima; Ayar Cachi lo maldice y Tambochacay queda hecho piedra junto a ella.',
        },
        {
          type: 'memory',
          tag: 'ayar_cachi',
          pos: { dx: TAMBOTOCO_CAPAC_TOCCO.x, dz: TAMBOTOCO_CAPAC_TOCCO.z },
          label: 'Ayar Cachi, emparedado en Capac Tocco',
        },
        // Act II opens on the destination: a detail shot of the huaca, revealed so it never reads as a black cut.
        {
          type: 'camera',
          pos: { dx: TAMBOTOCO_HUANACAURE.x, dz: TAMBOTOCO_HUANACAURE.z },
          reveal: TAMBOTOCO_CAMERA_REVEAL,
          ...TAMBOTOCO_SHOT.huanacaure,
        },
        {
          type: 'act',
          kicker: 'Acto II · La peregrinación',
          title: 'Ayar Uchu en Huanacaure',
          image: 'media/tambotoco/intro-huanacaure.webp',
          text: 'Sin Ayar Cachi, el camino sube al cerro de Huanacaure. La tradición cuenta que allí Ayar Uchu se sienta sobre una huaca, se convierte en piedra y queda como huaca él mismo: el lugar marca el paso de la peregrinación al valle.',
        },
        { type: 'objective', objectiveId: 'a2_huanacaure', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a2_manantial', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_manantial',
      condition: { type: 'objective', objectiveId: 'a2_manantial', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Memoria de los Ayar',
          duration: 8,
          text: 'La quebrada baja del cerro hacia el valle. Esa agua riega las chacras de los alcabizas: quien la controle, manda en la tierra.',
        },
      ],
    },
    {
      id: 't_huanacaure',
      condition: { type: 'objective', objectiveId: 'a2_huanacaure', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Ayar Uchu',
          duration: 7,
          text: '—En lo alto hay una huaca con figura de persona. Yo iré a ella.',
        },
        { type: 'objective', objectiveId: 'a2_uchu', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_uchu',
      condition: { type: 'objective', objectiveId: 'a2_uchu', state: 'completed' },
      effects: [
        {
          type: 'memory',
          tag: 'ayar_uchu',
          pos: { dx: TAMBOTOCO_HUANACAURE.x, dz: TAMBOTOCO_HUANACAURE.z + 7 },
          label: 'Huaca de Ayar Uchu',
        },
        { type: 'site_phase', phase: 'huanacaure' },
        {
          type: 'dialogue',
          speaker: 'Memoria de los Ayar',
          duration: 10,
          text: 'Ayar Uchu se sienta sobre la huaca y se vuelve piedra en Huanacaure. Pide a sus hermanos que lo honren primero en sus fiestas y le den las ofrendas: deja maíz y caza en la huaca antes de bajar al valle.',
        },
        { type: 'objective', objectiveId: 'a2_ofrenda', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_ofrenda',
      condition: { type: 'objective', objectiveId: 'a2_ofrenda', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Memoria de los Ayar',
          duration: 8,
          text: 'La huaca de Huanacaure recibe su primera ofrenda. Abajo queda Matahua, y más allá el valle.',
        },
        {
          type: 'act',
          kicker: 'Acto III · El valle',
          title: 'Un valle habitado',
          image: 'media/tambotoco/intro-valle.webp',
          text: 'El valle del Cusco ya tiene ayllus: huallas, sauaseray y alcabizas, con sus chacras, andenes y acequia. Sarmiento cuenta que los recién llegados tomaron sus tierras por la fuerza; el número de guerreros y el curso de cada choque son una representación del juego.',
        },
        {
          type: 'camera',
          pos: { dx: TAMBOTOCO_MATAHUA.x, dz: TAMBOTOCO_MATAHUA.z },
          reveal: TAMBOTOCO_CAMERA_REVEAL,
          ...TAMBOTOCO_SHOT.valley,
        },
        { type: 'objective', objectiveId: 'a3_huarachico', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_huarachico',
      condition: { type: 'objective', objectiveId: 'a3_huarachico', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Memoria de los Ayar',
          duration: 9,
          text: 'Sinchi Roca ya está armado y con las orejas horadadas; desde entonces los jóvenes del Cusco pasarán el huarachico ante Huanacaure. Los ayllus se quedan dos años en Matahua.',
        },
        {
          type: 'dialogue',
          speaker: 'Ayar Manco',
          duration: 9,
          text: '—Hermano, ¿ves aquel montón de piedras? Ve allá volando y siéntate en él: tomarás posesión del sitio para todos.',
        },
        { type: 'explore', pos: { dx: TAMBOTOCO_AUCA_STONE.x, dz: TAMBOTOCO_AUCA_STONE.z }, radius: 14 },
        { type: 'objective', objectiveId: 'a3_auca', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_auca',
      condition: { type: 'objective', objectiveId: 'a3_auca', state: 'completed' },
      effects: [
        // Sarmiento (ch. XIII): Ayar Auca flew from Matahua to the heap of stones and became the stone of
        // possession before the ayllus entered the valley. What he sees on the way is the game's.
        {
          type: 'memory',
          tag: 'ayar_auca',
          pos: { dx: TAMBOTOCO_AUCA_STONE.x, dz: TAMBOTOCO_AUCA_STONE.z },
          label: 'Piedra de Ayar Auca',
        },
        { type: 'explore', pos: { dx: TAMBOTOCO_HUANAYPATA.x, dz: TAMBOTOCO_HUANAYPATA.z }, radius: 26 },
        { type: 'explore', pos: { dx: TAMBOTOCO_SAUASERAY.x, dz: TAMBOTOCO_SAUASERAY.z }, radius: 26 },
        { type: 'explore', pos: { dx: TAMBOTOCO_ENEMY.x, dz: TAMBOTOCO_ENEMY.z }, radius: 26 },
        {
          type: 'dialogue',
          speaker: 'Memoria de los Ayar',
          duration: 9,
          text: 'Ayar Auca se sienta en el montón de piedras y queda hecho piedra de posesión: de ella toma su nombre el Cusco. Desde lo alto se ven los pueblos del valle.',
        },
        {
          type: 'dialogue',
          speaker: 'Mama Huaco',
          duration: 8,
          text: '—Antes de bajar, probemos la tierra. Lanzaré las dos varas de oro: donde una se hinque entera, sembraremos.',
        },
        { type: 'objective', objectiveId: 'a3_vara_colca', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a3_vara_huanay', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_vara_colca',
      condition: { type: 'objective', objectiveId: 'a3_vara_colca', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Mama Huaco',
          duration: 8,
          text: '—En Colcapampa la vara no se hinca: la tierra está suelta y sin andenes. Aquí no.',
        },
      ],
    },
    {
      id: 't_vara_huanay',
      condition: { type: 'objective', objectiveId: 'a3_vara_huanay', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Mama Huaco',
          duration: 8,
          text: '—En Huanaypata la vara entra entera. Esta tierra es buena, aunque los huallas la trabajen.',
        },
      ],
    },
    {
      id: 't_varas',
      condition: { type: 'objective', objectiveId: 'a3_vara_huanay', state: 'completed' },
      requiresAll: ['a3_vara_colca'],
      effects: [
        {
          type: 'reinforce',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 3 },
            { kind: UnitKind.MUSKETEER, count: 1 },
          ],
          pos: { dx: TAMBOTOCO_HUANAYPATA.x, dz: TAMBOTOCO_HUANAYPATA.z },
          radius: 6,
          objective: 'position',
        },
        {
          type: 'dialogue',
          speaker: 'Memoria de los Ayar',
          duration: 7,
          text: 'Los huallas salen a defender Huanaypata: no dan su tierra ni su agua de grado.',
        },
        { type: 'objective', objectiveId: 'a3_huallas', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_huallas_huyen',
      // The first of the party to reach the hamlet is enough: the huallas do not stand.
      condition: {
        type: 'enemy_in_area',
        owner: 0,
        pos: { dx: TAMBOTOCO_HUANAYPATA.x, dz: TAMBOTOCO_HUANAYPATA.z },
        radius: 14,
      },
      requiresAll: ['a3_vara_colca', 'a3_vara_huanay'],
      effects: [
        // Sarmiento (ch. XIII): terrified, the huallas flee and leave their land. The violence that
        // frightens them is not shown.
        {
          type: 'withdraw',
          owner: 1,
          from: { dx: TAMBOTOCO_HUANAYPATA.x, dz: TAMBOTOCO_HUANAYPATA.z },
          radius: 26,
          // Out of the valley: they do not come back to fight for it.
          pos: { dx: TAMBOTOCO_HUALLA_FLIGHT.x, dz: TAMBOTOCO_HUALLA_FLIGHT.z },
          rout: true,
        },
        {
          type: 'dialogue',
          speaker: 'Memoria de los Ayar',
          duration: 8,
          text: 'Con Mama Huaco al frente, los huallas se espantan, huyen de Huanaypata y dejan sus chacras.',
        },
      ],
    },
    {
      id: 't_huallas',
      condition: { type: 'objective', objectiveId: 'a3_huallas', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Memoria de los Ayar',
          duration: 9,
          text: 'La partida ocupa las chacras de Huanaypata. Más allá, a una milla, está el montón de piedras de Ayar Auca: las tierras de los sauaseray.',
        },
        { type: 'objective', objectiveId: 'a3_avance', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_avance',
      condition: { type: 'objective', objectiveId: 'a3_avance', state: 'completed' },
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 3 },
            { kind: UnitKind.MUSKETEER, count: 2 },
          ],
          pos: { dx: TAMBOTOCO_HUANAYPATA.x, dz: TAMBOTOCO_HUANAYPATA.z },
          spawn: { dx: TAMBOTOCO_SAUASERAY.x - 8, dz: TAMBOTOCO_SAUASERAY.z + 6 },
          radius: 7,
          target: { dx: TAMBOTOCO_HUANAYPATA.x, dz: TAMBOTOCO_HUANAYPATA.z },
          // A host with ranks to lose: it breaks and runs home when half of it has fallen.
          formation: 'host',
        },
        {
          type: 'camera',
          pos: { dx: TAMBOTOCO_SAUASERAY.x - 8, dz: TAMBOTOCO_SAUASERAY.z + 6 },
          reveal: TAMBOTOCO_CAMERA_REVEAL,
          ...TAMBOTOCO_SHOT.gate,
        },
        {
          type: 'dialogue',
          speaker: 'Memoria de los Ayar',
          duration: 9,
          text: 'Copalimayta, a quien los sauaseray han elegido sinchi, sale al paso con su gente. Son demasiados: la partida tiene que volver a Huanaypata.',
        },
        { type: 'objective', objectiveId: 'a3_resiste', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_resiste',
      condition: { type: 'objective', objectiveId: 'a3_resiste', state: 'completed' },
      effects: [
        {
          type: 'withdraw',
          owner: 1,
          pos: { dx: TAMBOTOCO_SAUASERAY.x, dz: TAMBOTOCO_SAUASERAY.z },
          rout: true,
        },
        {
          type: 'dialogue',
          speaker: 'Memoria de los Ayar',
          duration: 9,
          text: 'Copalimayta vuelve a su pueblo. Sarmiento cuenta que pasaron meses antes de que los de Manco volvieran sobre los sauaseray: es tiempo de hacerse fuertes en Huanaypata.',
        },
        // What the huallas left in Huanaypata: maize, timber and the goods a barracks and its slings cost.
        { type: 'resources', amount: { food: 120, wood: 120, silver: 100 } },
        { type: 'objective', objectiveId: 'a3_cuartel', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a3_chacras', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_fuertes',
      condition: { type: 'objective', objectiveId: 'a3_cuartel', state: 'completed' },
      requiresAll: ['a3_chacras'],
      effects: [
        {
          type: 'reinforce',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 2 },
            { kind: UnitKind.MUSKETEER, count: 1 },
          ],
          pos: { dx: TAMBOTOCO_SAUASERAY.x, dz: TAMBOTOCO_SAUASERAY.z },
          radius: 7,
          objective: 'position',
          // Copalimayta's guard holds his hamlet: the newcomers have to come for it.
          formation: 'host',
          facing: { dx: TAMBOTOCO_HUANAYPATA.x, dz: TAMBOTOCO_HUANAYPATA.z },
          tactic: { kind: 'hold_works' },
        },
        {
          type: 'dialogue',
          speaker: 'Mama Huaco',
          duration: 9,
          text: '—Ya tenemos maíz sembrado y dónde armar a la gente. Arma guerreros en el cuartel, levanta casas si no caben y vamos sobre Copalimayta: Manco entrará en su pueblo.',
        },
        { type: 'objective', objectiveId: 'a3_sauaseray', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_fuertes_chacras',
      condition: { type: 'objective', objectiveId: 'a3_chacras', state: 'completed' },
      requiresAll: ['a3_cuartel'],
      effects: [{ type: 'objective', objectiveId: 'a3_sauaseray', state: 'activate', announce: true }],
    },
    {
      id: 't_sauaseray',
      condition: { type: 'objective', objectiveId: 'a3_sauaseray', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Memoria de los Ayar',
          duration: 11,
          text: 'Los de Manco entran en el pueblo de los sauaseray y prenden a Copalimayta. Preso y temiendo la muerte, huye y deja sus tierras; nunca más se le vio. Manco y Mama Huaco toman sus casas, sus chacras y su gente, que desde ahora trabaja para los Ayar.',
        },
        // Copalimayta's houses, lands and people pass to the newcomers: their timber and maize start the works.
        { type: 'resources', amount: { food: 80, wood: 120 } },
        // Sarmiento (ch. XIII): Manco and Mama Huaco take Copalimayta's people too. They are the hands the
        // foundation needs: the party cannot raise families of its own.
        {
          type: 'reinforce',
          owner: 0,
          units: [{ kind: UnitKind.WORKER, count: 4 }],
          pos: { dx: TAMBOTOCO_SAUASERAY.x - 6, dz: TAMBOTOCO_SAUASERAY.z + 8 },
          radius: 4,
        },
        {
          type: 'act',
          kicker: 'Acto IV · La fundación',
          title: 'Ayar Auca en Inticancha',
          image: 'media/tambotoco/intro-traza.webp',
          text: 'Ayar Auca ya es piedra de posesión del sitio y le da nombre. Los ayllus ocupan las tierras de huallas y sauaseray y trazan Inticancha en cuatro canchas. Cerca viven los alcabizas, que guardan el agua. La leyenda del Cusco empieza aquí.',
        },
        {
          type: 'camera',
          pos: { dx: TAMBOTOCO_INTICANCHA.x, dz: TAMBOTOCO_INTICANCHA.z },
          reveal: TAMBOTOCO_CAMERA_REVEAL,
          ...TAMBOTOCO_SHOT.inticancha,
        },
        { type: 'objective', objectiveId: 'a4_traza', state: 'activate', announce: true },
      ],
    },
    // Sarmiento (ch. XIV): the alcabizas live half an arquebus shot from Inticancha and never accept Manco
    // as lord. Their sorties against the works are the game's way to show it; they end with the water.
    {
      id: 't_alcabizas_1',
      condition: { type: 'objective', objectiveId: 'a4_acopio', state: 'activate' },
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 1 },
            { kind: UnitKind.MUSKETEER, count: 1 },
          ],
          pos: { dx: TAMBOTOCO_HUANAYPATA.x, dz: TAMBOTOCO_HUANAYPATA.z },
          spawn: { dx: TAMBOTOCO_ENEMY.x, dz: TAMBOTOCO_ENEMY.z },
          radius: 6,
          // They cross the ford and fall on Huanaypata, where the party's fields and store are.
          target: { dx: TAMBOTOCO_HUANAYPATA.x, dz: TAMBOTOCO_HUANAYPATA.z },
        },
        {
          type: 'dialogue',
          speaker: 'Memoria de los Ayar',
          duration: 8,
          text: 'Los alcabizas viven a medio tiro de arcabuz de Inticancha y no quieren a Manco por señor: una partida suya cruza el vado y cae sobre las chacras de Huanaypata. Deja guerreros que las guarden.',
        },
      ],
    },
    {
      id: 't_alcabizas_2',
      condition: { type: 'objective', objectiveId: 'a4_obra_ch', state: 'completed' },
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 1 },
            { kind: UnitKind.MUSKETEER, count: 1 },
          ],
          pos: { dx: TAMBOTOCO_HUANAYPATA.x, dz: TAMBOTOCO_HUANAYPATA.z },
          spawn: { dx: TAMBOTOCO_ENEMY.x, dz: TAMBOTOCO_ENEMY.z },
          radius: 6,
          // They cross the ford and fall on Huanaypata, where the party's fields and store are.
          target: { dx: TAMBOTOCO_HUANAYPATA.x, dz: TAMBOTOCO_HUANAYPATA.z },
        },
        {
          type: 'dialogue',
          speaker: 'Mama Huaco',
          duration: 8,
          text: '—Los alcabizas vuelven sobre Huanaypata. Mientras tengan el agua, no dejarán la tierra.',
        },
      ],
    },
    {
      // The plaza and the four cancha plots are traced around Ayar Auca's stone: the foundation's hero shot.
      id: 't_traza',
      condition: { type: 'objective', objectiveId: 'a4_traza', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'inticancha' },
        {
          type: 'camera',
          pos: { dx: TAMBOTOCO_INTICANCHA.x + 3, dz: TAMBOTOCO_INTICANCHA.z + 3 },
          reveal: TAMBOTOCO_CAMERA_REVEAL,
          ...TAMBOTOCO_SHOT.foundation,
        },
        {
          type: 'dialogue',
          speaker: 'Memoria de los Ayar',
          duration: 8,
          text: 'Junto a la piedra de Ayar Auca, Inticancha se traza en cuatro canchas: Quinticancha, Chumpicancha, Sayricancha y Yarampuycancha. Para levantarlas hacen falta maíz para la minka y madera para los techos.',
        },
        { type: 'objective', objectiveId: 'a4_acopio', state: 'activate', announce: true },
      ],
    },
    // Each cancha stands on its own turn: the site phase follows the finished work, not the last one only.
    {
      id: 't_cancha_q',
      condition: { type: 'objective', objectiveId: 'a4_obra_q', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'cancha_q' },
        {
          type: 'dialogue',
          speaker: 'Memoria de los Ayar',
          duration: 6,
          text: 'Quinticancha ya tiene sus casas en pie. Las crónicas no dicen qué guardaba cada cancha: el juego lo imagina.',
        },
      ],
    },
    {
      id: 't_cancha_ch',
      condition: { type: 'objective', objectiveId: 'a4_obra_ch', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'cancha_ch' },
        {
          type: 'dialogue',
          speaker: 'Memoria de los Ayar',
          duration: 6,
          text: 'Chumpicancha ya está en pie; en el juego, sus qollqas redondas guardan el maíz.',
        },
      ],
    },
    {
      id: 't_cancha_s',
      condition: { type: 'objective', objectiveId: 'a4_obra_s', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'cancha_s' },
        {
          type: 'dialogue',
          speaker: 'Memoria de los Ayar',
          duration: 6,
          text: 'Sayricancha ya está en pie; en el juego, allí se reúne el consejo de los ayllus.',
        },
      ],
    },
    {
      id: 't_cancha_y',
      condition: { type: 'objective', objectiveId: 'a4_obra_y', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'cancha_y' },
        {
          type: 'dialogue',
          speaker: 'Memoria de los Ayar',
          duration: 6,
          text: 'Yarampuycancha enciende su hogar; en el juego, es la cocina y el taller del asentamiento.',
        },
      ],
    },
    {
      id: 't_acopio',
      condition: { type: 'objective', objectiveId: 'a4_acopio', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Mama Ocllo',
          duration: 8,
          text: '—El maíz y la madera están en el depósito. Abre la ficha de Inticancha y empieza la obra de la primera cancha: el depósito pagará los materiales mientras los obreros trabajan.',
        },
      ],
    },
    {
      id: 't_canchas',
      condition: { type: 'objective', objectiveId: 'a4_obra_y', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'fundada' },
        {
          type: 'dialogue',
          speaker: 'Mama Huaco',
          duration: 9,
          text: '—Inticancha está fundada y el sitio queda dividido en cuatro canchas. Pero los alcabizas gobiernan el agua: quitémosles la acequia y cederán sus tierras.',
        },
        {
          type: 'camera',
          pos: { dx: TAMBOTOCO_CANAL_GATE.x + 1, dz: TAMBOTOCO_CANAL_GATE.z + 1 },
          reveal: TAMBOTOCO_CAMERA_REVEAL,
          ...TAMBOTOCO_SHOT.gate,
        },
        // The guard stands at the intake before the objective activates, so the empty ring never counts.
        {
          type: 'reinforce',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 2 },
            { kind: UnitKind.MUSKETEER, count: 2 },
          ],
          pos: { dx: TAMBOTOCO_INTAKE.x, dz: TAMBOTOCO_INTAKE.z },
          radius: 6,
          objective: 'position',
          // A guard on its water: it holds the intake and does not chase into the works.
          formation: 'host',
          facing: { dx: TAMBOTOCO_INTICANCHA.x, dz: TAMBOTOCO_INTICANCHA.z },
          tactic: { kind: 'hold_works' },
        },
        { type: 'objective', objectiveId: 'a5_toma', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_toma',
      condition: { type: 'objective', objectiveId: 'a5_toma', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Memoria de los Ayar',
          duration: 8,
          text: 'La toma queda libre. La compuerta de piedra retiene el agua de la acequia: ábrela y el cauce correrá hacia las chacras nuevas.',
        },
        { type: 'objective', objectiveId: 'a5_acequia', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_acequia',
      condition: { type: 'objective', objectiveId: 'a5_acequia', state: 'completed' },
      effects: [
        // The documented leverage (Sarmiento): without the water the alcabizas cede their land.
        { type: 'truce' },
        {
          type: 'dialogue',
          speaker: 'Memoria de los Ayar',
          duration: 8,
          text: 'Sin el agua de la acequia, los alcabizas ceden sus tierras y se repliegan. La resistencia continuará bajo Mayta Cápac. Para que el agua rinda, la ladera necesita andenes.',
        },
        { type: 'objective', objectiveId: 'a4_andenes', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_andenes',
      condition: { type: 'objective', objectiveId: 'a4_andenes', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Mama Ocllo',
          duration: 8,
          text: '—Con la chaquitaclla volteamos la tierra y los andenes sostienen la ladera. Levanta uno junto a la salida de la acequia.',
        },
        {
          type: 'camera',
          pos: { dx: TAMBOTOCO_OUTLET.x, dz: TAMBOTOCO_OUTLET.z },
          reveal: TAMBOTOCO_CAMERA_REVEAL,
          ...TAMBOTOCO_SHOT.outlet,
        },
        { type: 'objective', objectiveId: 'a5_riego', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a5_riego_2', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_riego',
      condition: { type: 'objective', objectiveId: 'a5_riego', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Mama Huaco',
          duration: 8,
          text: '—El agua corre por la acequia y el andén está listo. Que las familias siembren el maíz: el depósito da la semilla.',
        },
        { type: 'objective', objectiveId: 'a4_siembra', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_siembra',
      condition: { type: 'objective', objectiveId: 'a4_siembra', state: 'completed' },
      effects: [
        {
          type: 'camera',
          pos: { dx: TAMBOTOCO_INTICANCHA.x, dz: TAMBOTOCO_INTICANCHA.z },
          reveal: TAMBOTOCO_CAMERA_REVEAL,
          ...TAMBOTOCO_SHOT.inticancha,
        },
        {
          type: 'dialogue',
          speaker: 'Mama Huaco',
          duration: 10,
          text: '—Inticancha ya tiene canchas, tierras y agua. Humea un hogar y el maíz llena las qollqas: el asentamiento queda en pie.',
        },
        { type: 'objective', objectiveId: 'a4_en_uso', state: 'activate', announce: true },
      ],
    },
    // The valley was inhabited: walking near each hamlet tells who lived there (no objective, no reward).
    {
      id: 't_vista_hualla',
      condition: {
        type: 'unit_near',
        entityTag: 'manco_capac',
        pos: { dx: TAMBOTOCO_HUANAYPATA.x, dz: TAMBOTOCO_HUANAYPATA.z },
        radius: 16,
      },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Memoria de los Ayar',
          duration: 7,
          text: 'Los huallas ocupan Huanaypata. Las crónicas los cuentan entre los primeros ayllus del valle; sus aldeas y campos son una representación del juego.',
        },
      ],
    },
    {
      id: 't_vista_sauaseray',
      condition: { type: 'unit_near', entityTag: 'manco_capac', pos: { dx: 280, dz: 84 }, radius: 16 },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Memoria de los Ayar',
          duration: 7,
          text: 'Los sauaseray, guiados por Copalimayta según Sarmiento, ocupan el corazón del valle. Su identificación como grupo es plausible, no demostrada.',
        },
      ],
    },
    {
      id: 't_vista_alcabizas',
      condition: {
        type: 'unit_near',
        entityTag: 'manco_capac',
        pos: { dx: TAMBOTOCO_ENEMY.x, dz: TAMBOTOCO_ENEMY.z },
        radius: 16,
      },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Memoria de los Ayar',
          duration: 7,
          text: 'Los alcabizas cuidan la acequia. Sin su agua, sus chacras se secan: por eso la tradición dice que cederán la tierra cuando la pierdan.',
        },
      ],
    },
  ],
};
