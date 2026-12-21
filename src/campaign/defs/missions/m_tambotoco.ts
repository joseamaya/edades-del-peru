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
/** The valley sortie starts at the valley mouth, so the party has time to form at Huanacaure. */
export const TAMBOTOCO_WAVE = { x: 212, z: 128 } as const;
/** The defended ring between the huaca and the descent; the wave marches here. */
export const TAMBOTOCO_HOLD = { x: 178, z: 160 } as const;
/** Huanaypata, the huallas' fields the newcomers occupy. */
export const TAMBOTOCO_HUANAYPATA = { x: aylluVillage('hualla').x, z: aylluVillage('hualla').z } as const;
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
    resources: { tree: 0.22 },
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
      { kind: UnitKind.SOLDIER, dx: 8, dz: 0, count: 3 },
      { kind: UnitKind.SOLDIER, dx: 9, dz: 1, count: 1, tag: 'manco_capac' },
      { kind: UnitKind.SOLDIER, dx: 6, dz: -2, count: 1, tag: 'mama_huaco' },
      { kind: UnitKind.SOLDIER, dx: 10, dz: -3, count: 1, tag: 'ayar_cachi' },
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
              { x: TAMBOTOCO_ENEMY.x, z: TAMBOTOCO_ENEMY.z },
              { x: TAMBOTOCO_HOLD.x, z: TAMBOTOCO_HOLD.z },
            ],
            delay: 6.4,
          },
        ],
      },
    },
    {
      kicker: 'Tu mando',
      title: 'Tierra y agua',
      text: 'Guía a los Ayar fuera de la cueva y levanta el tambo de Tambo Quiro. En el valle, con maíz y madera, levantarás Inticancha; solo entonces disputarás el agua de los alcabizas, como cuenta Sarmiento.',
      seconds: 13,
      source: 'docs/historia/campanas/tambotoco.md',
      image: 'media/tambotoco/cine-partida.webp',
      motion: 'pan-right',
    },
  ],
  epilogueImage: 'media/tambotoco/intro-epilogo.webp',
  buildingNames: {
    [BuildingKind.MILL]: 'Depósito comunal',
    [BuildingKind.ARSENAL]: 'Casa de armas',
    [BuildingKind.FARM]: 'Andén',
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
  allowedTechs: ['ayar_varas', 'killke_andenes'],
  objectives: [
    // --- Act I: the cave and Tambo Quiro ---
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
      title: 'Acto I · Caza 60 de comida y llévala al depósito para sostener a las familias',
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
    {
      id: 'a1_manco',
      kind: 'protect',
      entityTag: 'manco_capac',
      optional: true,
      title: 'Acto I · Mantén con vida a Ayar Manco',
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
    // Sarmiento (ch. XII): turned to stone, Ayar Uchu asks to be the first to receive the offerings. The party
    // leaves maize and game at the huaca while it stays there; the store pays the offering.
    {
      id: 'a2_ofrenda',
      kind: 'hold',
      pos: { dx: TAMBOTOCO_HUANACAURE.x, dz: TAMBOTOCO_HUANACAURE.z },
      radius: 14,
      minUnits: 2,
      time: 20,
      consume: { resource: 'food', perSecond: 1 },
      hidden: true,
      requires: 'a2_huanacaure',
      title: 'Acto II · Deja una ofrenda de maíz y caza en la huaca de Ayar Uchu',
    },
    {
      id: 'a2_manantial',
      kind: 'reach',
      pos: { dx: 196, dz: 154 },
      radius: 8,
      optional: true,
      hidden: true,
      title: 'Acto II · Explora la quebrada que baja de Huanacaure',
    },
    // --- Act III: the inhabited valley ---
    {
      id: 'a3_encuentro',
      kind: 'hold',
      pos: { dx: TAMBOTOCO_HOLD.x, dz: TAMBOTOCO_HOLD.z },
      radius: 10,
      minUnits: 2,
      time: 30,
      hidden: true,
      title: 'Acto III · Resiste el encuentro al pie de Huanacaure',
    },
    // Sarmiento (ch. XIII): at Matahua the party arms Sinchi Roca and bores his ears, the huarachico, and stays
    // there two years.
    {
      id: 'a3_huarachico',
      kind: 'hold',
      pos: { dx: TAMBOTOCO_MATAHUA.x, dz: TAMBOTOCO_MATAHUA.z },
      radius: 10,
      minUnits: 2,
      time: 20,
      hidden: true,
      requires: 'a3_encuentro',
      title: 'Acto III · Celebra en Matahua el huarachico de Sinchi Roca',
    },
    // Sarmiento (ch. XIII): Mama Huaco throws two gold staffs north; the one that sinks marks Huanaypata fertile.
    {
      id: 'a3_varas',
      kind: 'research',
      tech: 'ayar_varas',
      hidden: true,
      requires: 'a3_huarachico',
      title: 'Acto III · Prueba la tierra: investiga las varas de Mama Huaco en el depósito comunal',
    },
    {
      id: 'a3_huanaypata',
      kind: 'reach',
      pos: { dx: TAMBOTOCO_HUANAYPATA.x, dz: TAMBOTOCO_HUANAYPATA.z },
      radius: 12,
      hidden: true,
      requires: 'a3_varas',
      title: 'Acto III · Ocupa las chacras de Huanaypata que dejan los huallas',
    },
    // --- Act IV: Inticancha and the water ---
    {
      id: 'a4_traza',
      kind: 'hold',
      pos: INTICANCHA,
      radius: 8,
      unitKind: UnitKind.WORKER,
      time: 20,
      afterPhase: 'inticancha',
      hidden: true,
      requires: 'a3_huanaypata',
      title: 'Acto IV · Traza Inticancha: mantén obreros junto a la piedra de Ayar Auca',
    },
    {
      id: 'a4_acopio',
      kind: 'gather',
      stockpile: { food: 250, wood: 160 },
      hidden: true,
      requires: 'a4_traza',
      title: 'Acto IV · Reúne 250 de maíz y 160 de madera en el depósito comunal',
    },
    canchaWorkTurn({
      id: 'a4_obra_q',
      phase: 'cancha_q',
      label: '🏗️ Quinticancha',
      materials: { wood: 40 },
      requires: 'a4_acopio',
      title: 'Acto IV · Levanta Quinticancha, la primera cancha',
    }),
    canchaWorkTurn({
      id: 'a4_obra_ch',
      phase: 'cancha_ch',
      label: '🏗️ Chumpicancha',
      materials: { wood: 40, food: 40 },
      requires: 'a4_obra_q',
      title: 'Acto IV · Levanta Chumpicancha, la segunda cancha',
    }),
    canchaWorkTurn({
      id: 'a4_obra_s',
      phase: 'cancha_s',
      label: '🏗️ Sayricancha',
      materials: { wood: 40 },
      requires: 'a4_obra_ch',
      title: 'Acto IV · Levanta Sayricancha, la tercera cancha',
    }),
    canchaWorkTurn({
      id: 'a4_obra_y',
      phase: 'cancha_y',
      label: '🏗️ Yarampuycancha',
      materials: { wood: 40, food: 40 },
      requires: 'a4_obra_s',
      title: 'Acto IV · Levanta Yarampuycancha, la última cancha',
    }),
    {
      id: 'a5_toma',
      kind: 'reach',
      pos: { dx: TAMBOTOCO_INTAKE.x, dz: TAMBOTOCO_INTAKE.z },
      radius: 9,
      hidden: true,
      title: 'Acto IV · Toma la acequia de los alcabizas',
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
      title: 'Acto IV · Adopta los andenes y la chaquitaclla de los ayllus del valle en el depósito comunal',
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
      time: 20,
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
          text: 'En Tambo Quiro nace Sinchi Roca, hijo de Manco y Mama Ocllo. Más adelante, en Haysquisro, los hermanos engañan a Ayar Cachi y lo envían de vuelta a Tambotoco, donde queda emparedado en la cueva.',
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
          text: 'El camino sube al cerro de Huanacaure. La tradición cuenta que allí Ayar Uchu se convierte en piedra y queda como huaca: el lugar marca el paso de la peregrinación al valle.',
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
          type: 'memory',
          tag: 'ayar_uchu',
          pos: { dx: TAMBOTOCO_HUANACAURE.x, dz: TAMBOTOCO_HUANACAURE.z + 7 },
          label: 'Huaca de Ayar Uchu',
        },
        { type: 'site_phase', phase: 'huanacaure' },
        {
          type: 'dialogue',
          speaker: 'Memoria de los Ayar',
          duration: 9,
          text: 'Ayar Uchu se ha vuelto piedra en Huanacaure. Pide a sus hermanos que lo honren primero en sus fiestas y le den las ofrendas: deja maíz y caza en la huaca antes de bajar al valle.',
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
          text: 'La huaca de Huanacaure recibe su primera ofrenda. Al bajar hacia el valle, guerreros de los ayllus salen al paso.',
        },
        {
          type: 'act',
          kicker: 'Acto III · El valle',
          title: 'Un valle habitado',
          image: 'media/tambotoco/intro-valle.webp',
          text: 'El valle del Cusco ya tiene ayllus: huallas, sauaseray y alcabizas, con sus chacras, andenes y acequia. Los recién llegados buscan un lugar donde asentarse. La resistencia de los ayllus es una representación del juego, no una batalla documentada.',
        },
        // Hold the camera on the wave/ring, not the far valley: the player must see what is coming.
        {
          type: 'camera',
          pos: { dx: TAMBOTOCO_WAVE.x, dz: TAMBOTOCO_WAVE.z },
          reveal: TAMBOTOCO_CAMERA_REVEAL,
          ...TAMBOTOCO_SHOT.valley,
        },
        { type: 'objective', objectiveId: 'a3_encuentro', state: 'activate', announce: true },
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 2 },
            { kind: UnitKind.MUSKETEER, count: 1 },
          ],
          // They come out to meet the party on the Huanacaure descent, as the tutorial says, and hold
          // the ring: once the encounter is over they do not chase the minka across the valley.
          pos: { dx: TAMBOTOCO_HOLD.x, dz: TAMBOTOCO_HOLD.z },
          spawn: { dx: TAMBOTOCO_WAVE.x, dz: TAMBOTOCO_WAVE.z },
          radius: 8,
          objective: 'position',
        },
      ],
    },
    {
      id: 't_encuentro',
      condition: { type: 'objective', objectiveId: 'a3_encuentro', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Memoria de los Ayar',
          duration: 8,
          text: 'Los guerreros de los ayllus se repliegan hacia sus chacras. La partida baja a Matahua, al pie de Huanacaure: allí armarán a Sinchi Roca y le horadarán las orejas, el huarachico.',
        },
        {
          type: 'camera',
          pos: { dx: TAMBOTOCO_MATAHUA.x, dz: TAMBOTOCO_MATAHUA.z },
          reveal: TAMBOTOCO_CAMERA_REVEAL,
          ...TAMBOTOCO_SHOT.tambo,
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
          text: 'Sinchi Roca ya está armado; desde entonces los jóvenes del Cusco pasarán el huarachico ante Huanacaure. Los ayllus se quedan dos años en Matahua. Antes de bajar, prueban la tierra.',
        },
        { type: 'objective', objectiveId: 'a3_varas', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_varas',
      condition: { type: 'objective', objectiveId: 'a3_varas', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Mama Huaco',
          duration: 9,
          text: '—Lancé dos varas de oro hacia el norte. En Colcapampa no se hincó; en Huanaypata entró entera. Allí la tierra es buena, aunque los huallas la trabajen.',
        },
        {
          type: 'camera',
          pos: { dx: TAMBOTOCO_HUANAYPATA.x, dz: TAMBOTOCO_HUANAYPATA.z },
          reveal: TAMBOTOCO_CAMERA_REVEAL,
          ...TAMBOTOCO_SHOT.valley,
        },
        { type: 'objective', objectiveId: 'a3_huanaypata', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_huanaypata',
      condition: { type: 'objective', objectiveId: 'a3_huanaypata', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Memoria de los Ayar',
          duration: 9,
          text: 'Expulsados los huallas de Huanaypata, la partida ocupa sus chacras. Antes, desde Matahua, Ayar Auca se había adelantado al sitio del Cusco y se había vuelto su piedra de posesión.',
        },
        // Sarmiento (ch. XIII): Ayar Auca flew from Matahua to the site and became its stone of possession
        // before the ayllus enter the valley.
        {
          type: 'memory',
          tag: 'ayar_auca',
          pos: { dx: TAMBOTOCO_INTICANCHA.x + 6, dz: TAMBOTOCO_INTICANCHA.z + 6 },
          label: 'Piedra de Ayar Auca',
        },
        {
          type: 'act',
          kicker: 'Acto IV · La fundación',
          title: 'Ayar Auca en Inticancha',
          image: 'media/tambotoco/intro-traza.webp',
          text: 'Ayar Auca ya es piedra de posesión del sitio y le da nombre. Los ayllus ocupan las tierras de huallas y sauaseray y trazan Inticancha en cuatro canchas. La leyenda del Cusco empieza aquí.',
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
