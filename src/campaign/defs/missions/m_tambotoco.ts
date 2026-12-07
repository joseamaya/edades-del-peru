import { Era, CivId, HistoricalPeriod, UnitKind, BuildingKind } from '../../../core/types';
import type { MissionDef } from '../../types';
import {
  TAMBOTOCO_CAVE,
  TAMBOTOCO_INTICANCHA,
  TAMBOTOCO_INTICANCHA_HUTS,
  TAMBOTOCO_SHRINE as TAMBOTOCO_HUANACAURE,
  TAMBOTOCO_TAMBO,
  TAMBOTOCO_VILLAGES,
} from '../../../model/defs/tambotocoLayout';
import { TAMBOTOCO_LANDSCAPE } from '../../../model/defs/landscape';

// Los hijos de Tambotoco: the cave, the Huanacaure huaca, the valley and Inticancha.
// Tambo Quiro and Haysquisro share one stop on the path: Sinchi Roca is born at Tambo Quiro, and at Haysquisro
// the brothers send Ayar Cachi back to the cave (Sarmiento ch. XII).
const TAMBOTOCO_TAMBO_QUIRO = TAMBOTOCO_TAMBO;
/** A work turn: the crew eats from the stores while it builds (Caral's pattern). */
const WORK_TURN = { consume: { resource: 'food' as const, perSecond: 1.5 } };
const INTICANCHA = { dx: TAMBOTOCO_INTICANCHA.x, dz: TAMBOTOCO_INTICANCHA.z };
/** Ayar Cachi's memory stands at the cave mouth, west of the cave's blocker (x 34.5–45.5, z 50.5–59.5). */
const TAMBOTOCO_CAPAC_TOCCO = { x: TAMBOTOCO_CAVE.x - 8, z: TAMBOTOCO_CAVE.z + 6 } as const;
/** Matahua, at the foot of Huanacaure on the way down to the valley (cinema map only). */
const TAMBOTOCO_MATAHUA = { x: 146, z: 140 } as const;
/** The party's start at the cave mouth (blocker z ≈ 50–60) and the Act I exit on the path. */
const TAMBOTOCO_START = { x: 44, z: 65 } as const;
const TAMBOTOCO_EXIT = { x: 60, z: 92 } as const;
/** Where the valley road ends, past Inticancha. */
const TAMBOTOCO_VALLEY_ROAD_END = { x: 186, z: 196 } as const;
const TAMBOTOCO_ENEMY = { x: 212, z: 200 } as const;
/** The stone plug sits at the canal's first point; the post-wave cue frames the gate, not the field intake. */
export const TAMBOTOCO_CANAL_GATE = { x: 152, z: 160 } as const;
/** Canal anchor for props/placement (the stone plug is `TAMBOTOCO_CANAL_GATE`), in world metres. */
const TAMBOTOCO_INTAKE = { x: 158, z: 176 } as const;
export const TAMBOTOCO_OUTLET = { x: 182, z: 194 } as const;
/** The valley sortie starts on the Huanacaure approach, not at the far enemy base. */
export const TAMBOTOCO_WAVE = { x: 142, z: 126 } as const;
/** The defended ring south of the huaca; the wave marches here. */
export const TAMBOTOCO_HOLD = { x: TAMBOTOCO_HUANACAURE.x, z: TAMBOTOCO_HUANACAURE.z + 12 } as const;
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
} as const;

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
    'La tradición recogida por Sarmiento, Cieza y Betanzos cuenta que ocho hermanos salieron de la cueva de Tambotoco, en Pacaritambo. Sus hermanos engañaron a Ayar Cachi y lo emparedaron en la misma cueva, Ayar Uchu se convirtió en piedra en Huanacaure y Ayar Auca, vuelto piedra, dio nombre al sitio del Cusco.\n' +
    'En el valle ya vivían huallas, sauaseray y alcabizas. Los recién llegados tomaron tierras, fundaron Inticancha y después quitaron el agua a los alcabizas; la misión adelanta este último episodio. Se cuenta como Leyenda: el Códice señala que Sarmiento escribió para desacreditar a los incas y que Garcilaso da otra versión.',
  victory:
    'Inticancha queda fundada y las cuatro canchas ordenan el sitio. La leyenda continúa: el señorío del Cusco crecerá hasta el Tahuantinsuyo.',
  defeat:
    'Los ayllus del valle rechazan a los recién llegados. Sin tierras ni agua, la peregrinación no funda Inticancha y la leyenda se pierde en la sierra.',
  period: HistoricalPeriod.LATE_INTERMEDIATE,
  periodNote: 'Leyenda · sin fecha histórica',
  narrator: 'Memoria de los Ayar',
  playerCiv: CivId.INCA_KILLKE,
  enemyCiv: CivId.AYLLUS,
  playerName: 'Ayllus de Ayar',
  enemyName: 'Ayllus del valle',
  region: 'andean_valley',
  map: { seed: 1200, type: 'andes', size: 256 },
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
      { text: 'Pacaritambo', x: 40 / 256, z: 58 / 256, kind: 'region' },
      { text: 'Tambotoco', x: TAMBOTOCO_CAVE.x / 256, z: TAMBOTOCO_CAVE.z / 256, kind: 'settlement' },
      {
        text: 'Tambo Quiro · Haysquisro',
        x: TAMBOTOCO_TAMBO_QUIRO.x / 256,
        z: TAMBOTOCO_TAMBO_QUIRO.z / 256,
        kind: 'region',
      },
      { text: 'Huanacaure', x: TAMBOTOCO_HUANACAURE.x / 256, z: TAMBOTOCO_HUANACAURE.z / 256, kind: 'region' },
      { text: 'Valle del Cusco', x: 196 / 256, z: 190 / 256, kind: 'region' },
    ],
    // Close to the cave mouth (blocker z ≈ 50–60): the party reads as just leaving Tambotoco.
    base: { x: TAMBOTOCO_START.x / 256, z: TAMBOTOCO_START.z / 256 },
    opening: { x: 41 / 256, z: 62 / 256 },
    enemyBase: { x: TAMBOTOCO_ENEMY.x / 256, z: TAMBOTOCO_ENEMY.z / 256 },
    discoveries: [{ heritageId: 'tambotoco_huanacaure' }],
    terrain: {
      flats: [
        { name: 'Tambotoco', x: 44 / 256, z: 70 / 256, rx: 0.1, rz: 0.1 },
        { name: 'Huanacaure', x: TAMBOTOCO_HUANACAURE.x / 256, z: TAMBOTOCO_HUANACAURE.z / 256, rx: 0.1, rz: 0.09 },
        { name: 'Valle del Cusco', x: 186 / 256, z: 196 / 256, rx: 0.2, rz: 0.15 },
      ],
    },
    site: {
      id: 'tambotoco_site',
      y: 12.4,
      focus: { x: TAMBOTOCO_HUANACAURE.x / 256, z: TAMBOTOCO_HUANACAURE.z / 256 },
      keepout: [
        { x: TAMBOTOCO_HUANACAURE.x / 256, z: TAMBOTOCO_HUANACAURE.z / 256, rx: 0.08, rz: 0.07 },
        // No trees or props in Inticancha's plaza and cancha plots (one grew in the middle of the plaza).
        { x: TAMBOTOCO_INTICANCHA.x / 256, z: TAMBOTOCO_INTICANCHA.z / 256, rx: 0.075, rz: 0.075 },
      ],
      buildKeepout: [
        { x: TAMBOTOCO_HUANACAURE.x / 256, z: TAMBOTOCO_HUANACAURE.z / 256, rx: 0.07, rz: 0.065 },
        // The tambo at Tambo Quiro and Inticancha's house plots rise in place: nothing is built on them.
        { x: 76 / 256, z: 84 / 256, rx: 0.035, rz: 0.02 },
        ...TAMBOTOCO_INTICANCHA_HUTS.map((hut) => ({ x: hut.x / 256, z: hut.z / 256, rx: 0.014, rz: 0.012 })),
      ],
    },
    canal: {
      name: 'Acequia de los alcabizas',
      x: TAMBOTOCO_INTAKE.x / 256,
      z: TAMBOTOCO_INTAKE.z / 256,
      width: 1.6,
      path: [
        { x: TAMBOTOCO_CANAL_GATE.x / 256, z: TAMBOTOCO_CANAL_GATE.z / 256 },
        { x: 156 / 256, z: 168 / 256 },
        { x: 162 / 256, z: 174 / 256 },
        // The channel skirts Inticancha on its north-east perimeter: it must not cross the plaza ring,
        // the four cancha plots or the west/east fields, and it reaches the outlet along the field edge.
        { x: 174 / 256, z: 166 / 256 },
        { x: 186 / 256, z: 176 / 256 },
        { x: 190 / 256, z: 182 / 256 },
        { x: 188 / 256, z: 186 / 256 },
        { x: 184 / 256, z: 188 / 256 },
        { x: TAMBOTOCO_OUTLET.x / 256, z: TAMBOTOCO_OUTLET.z / 256 },
      ],
      initiallyOpen: false,
      irrigation: true,
      // The farm keepout band is 3.2 m; a 4.5 m reach still gives a legal, irrigated farm on the bank.
      irrigationReach: 4.5,
      heritageId: 'tambotoco_acequia',
      // The gate is active only after t_oleada; the defended intake is the real lock.
      lockedUntilObjective: 'a3_acequia',
      lockedHint: 'La compuerta espera a los alcabizas: primero llega a Huanacaure y resiste su oleada.',
    },
    roads: [
      // The path starts at the cave mouth and passes the Act I exit marker (a1_salida), so «sigue el camino»
      // has a camino to follow: a stony footpath, since worn dirt does not show on the dry cave flat.
      { from: { dx: 42, dz: 61 }, to: { dx: TAMBOTOCO_EXIT.x, dz: TAMBOTOCO_EXIT.z }, width: 5, stonePath: true },
      {
        from: { dx: TAMBOTOCO_EXIT.x, dz: TAMBOTOCO_EXIT.z },
        to: { dx: TAMBOTOCO_HUANACAURE.x, dz: TAMBOTOCO_HUANACAURE.z },
        width: 5,
        stonePath: true,
      },
      {
        from: { dx: TAMBOTOCO_HUANACAURE.x, dz: TAMBOTOCO_HUANACAURE.z },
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
  // 256 m / (2.4 m/s × 0.75) ≈ 2:22, the model-mission crossing band.
  unitSpeedScale: 0.75,
  // The party leaves the cave with little: the hunt feeds the camp and its work turn, and Inticancha's
  // maize and timber are gathered in the valley.
  startingResources: { food: 120, wood: 140, silver: 0, stone: 0 },
  start: {
    // The Ayar leave the cave with their people and nothing built: the workers raise the first camp.
    base: false,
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
  enemy: { active: true, difficulty: 'normal', aggression: 0.7 },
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
      text: 'El camino pasa por Tambo Quiro y Haysquisro y sube al cerro de Huanacaure, donde la tradición dice que Ayar Uchu se convierte en piedra. Abajo, pasado Matahua, el valle del Cusco ya está habitado por huallas, sauaseray y alcabizas.',
      seconds: 14,
      source: 'docs/historia/campanas/tambotoco.md',
      map: {
        // From the cave mouth to the valley ayllus' base: every point of the pilgrimage fits the crop.
        view: { x: 24, z: 30, size: 204 },
        marks: [
          { x: TAMBOTOCO_CAVE.x, z: TAMBOTOCO_CAVE.z, label: 'Tambotoco', side: 'place' },
          { x: TAMBOTOCO_TAMBO_QUIRO.x, z: TAMBOTOCO_TAMBO_QUIRO.z, label: 'Tambo Quiro', side: 'place' },
          { x: TAMBOTOCO_HUANACAURE.x, z: TAMBOTOCO_HUANACAURE.z, label: 'Huanacaure', side: 'place' },
          { x: TAMBOTOCO_MATAHUA.x, z: TAMBOTOCO_MATAHUA.z, label: 'Matahua', side: 'place' },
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
              { x: TAMBOTOCO_WAVE.x, z: TAMBOTOCO_WAVE.z },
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
      text: 'Guía a los Ayar fuera de la cueva y levanta el tambo de Tambo Quiro. La tradición cuenta que quitaron el agua a los alcabizas para forzar la cesión; en el valle, con maíz y madera, levantarás Inticancha.',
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
  },
  // The party leaves the cave with its workers and scout; only the militia and slingers can be raised
  // once the barracks and the Casa de armas stand.
  allowedUnits: [UnitKind.SOLDIER, UnitKind.MUSKETEER],
  allowedBuildings: [
    BuildingKind.HOUSE,
    BuildingKind.FARM,
    BuildingKind.MILL,
    BuildingKind.SAWMILL,
    // A movement of families, not an army: the ayllu warriors and honderos can be raised, but no
    // fortresses, walls or towers; the valley yields to the water, not to a siege.
    BuildingKind.BARRACKS,
    BuildingKind.ARSENAL,
  ],
  // No centre and no research: the ayllu economy has no market, silver or imperial institute.
  allowedTechs: [],
  objectives: [
    {
      id: 'a1_salida',
      kind: 'reach',
      pos: { dx: TAMBOTOCO_EXIT.x, dz: TAMBOTOCO_EXIT.z },
      radius: 9,
      title: 'Sal de Tambotoco y toma el camino',
    },
    {
      id: 'a1_campamento',
      kind: 'build',
      buildingKind: BuildingKind.MILL,
      count: 1,
      hidden: true,
      title: 'Levanta un depósito comunal para el campamento',
    },
    {
      id: 'a1_caza',
      kind: 'gather',
      fromNode: 'hunt',
      count: 60,
      hidden: true,
      title: 'Caza 60 de comida y llévala al depósito para sostener a las familias',
    },
    {
      id: 'a1_tambo',
      kind: 'hold',
      pos: { dx: TAMBOTOCO_TAMBO.x, dz: TAMBOTOCO_TAMBO.z },
      radius: 8,
      unitKind: UnitKind.WORKER,
      time: 25,
      ...WORK_TURN,
      afterPhase: 'tambo',
      hidden: true,
      requires: 'a1_caza',
      title: 'Levanta el tambo de Tambo Quiro: mantén obreros en la obra',
    },
    {
      id: 'a1_manco',
      kind: 'protect',
      entityTag: 'manco_capac',
      optional: true,
      title: 'Mantén con vida a Ayar Manco',
    },
    {
      id: 'a2_huanacaure',
      kind: 'inspect',
      heritageIds: ['tambotoco_huanacaure'],
      inspectRadius: 14,
      pos: { dx: TAMBOTOCO_HUANACAURE.x, dz: TAMBOTOCO_HUANACAURE.z },
      radius: 18,
      hidden: true,
      title: 'Sube a Huanacaure y abre la ficha de la huaca',
    },
    {
      id: 'a3_oleada',
      kind: 'hold',
      pos: { dx: TAMBOTOCO_HOLD.x, dz: TAMBOTOCO_HOLD.z },
      radius: 10,
      minUnits: 3,
      time: 60,
      hidden: true,
      title: 'Resiste la oleada al pie de Huanacaure',
    },
    {
      id: 'a3_acequia',
      kind: 'canal_open',
      hidden: true,
      title: 'Desvía el agua de los alcabizas: abre la compuerta de la acequia hacia tus campos',
    },
    {
      id: 'a3_riego',
      kind: 'build',
      buildingKind: BuildingKind.FARM,
      pos: { dx: TAMBOTOCO_OUTLET.x, dz: TAMBOTOCO_OUTLET.z },
      radius: 4,
      count: 1,
      hidden: true,
      optional: true,
      title: 'Riega una chacra junto a la acequia',
    },
    {
      id: 'a3_hualla',
      kind: 'reach',
      pos: { dx: TAMBOTOCO_VILLAGES[0]!.x, dz: TAMBOTOCO_VILLAGES[0]!.z + 12 },
      radius: 10,
      optional: true,
      hidden: true,
      title: 'Ocupa las chacras de Huanaypata que abandonan los huallas',
    },
    {
      id: 'a4_traza',
      kind: 'hold',
      pos: INTICANCHA,
      radius: 8,
      unitKind: UnitKind.WORKER,
      time: 20,
      afterPhase: 'inticancha',
      hidden: true,
      requires: 'a3_acequia',
      title: 'Traza Inticancha: mantén obreros junto a la piedra de Ayar Auca',
    },
    {
      id: 'a4_maiz',
      kind: 'deliver',
      resource: 'food',
      count: 250,
      step: 50,
      heritageId: 'tambotoco_inticancha',
      pos: INTICANCHA,
      radius: 12,
      hidden: true,
      requires: 'a4_traza',
      title: 'Lleva 250 de maíz a Inticancha para la minka',
    },
    {
      id: 'a4_madera',
      kind: 'deliver',
      resource: 'wood',
      count: 160,
      step: 40,
      heritageId: 'tambotoco_inticancha',
      pos: INTICANCHA,
      radius: 12,
      hidden: true,
      requires: 'a4_maiz',
      title: 'Lleva 160 de madera para los techos de las canchas',
    },
    {
      id: 'a4_canchas',
      kind: 'hold',
      pos: INTICANCHA,
      radius: 9,
      unitKind: UnitKind.WORKER,
      time: 35,
      ...WORK_TURN,
      afterPhase: 'fundada',
      hidden: true,
      requires: 'a4_madera',
      title: 'Levanta las cuatro canchas: mantén obreros en la obra',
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
          text: '—Salimos de la cueva sin nada más que nuestra gente. Busquemos tierra y agua: donde el valle se abra, fundaremos.',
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
          duration: 8,
          text: 'Ayar Uchu se ha vuelto piedra en Huanacaure. Al bajar hacia el valle, los sauaseras de Copalimayta salen al paso.',
        },
        {
          type: 'act',
          kicker: 'Acto III · El valle',
          title: 'El agua de los alcabizas',
          image: 'media/tambotoco/intro-valle.webp',
          text: 'El valle del Cusco ya tiene ayllus: huallas, sauaseray y alcabizas. Según Sarmiento, Mama Huaco ideó quitar el agua a los alcabizas para obligarlos a ceder tierras; la tradición lo sitúa después de la fundación de Inticancha y la misión lo adelanta. El agua es la palanca.',
        },
        // Hold the camera on the wave/ring, not the far valley: the player must see what is coming.
        {
          type: 'camera',
          pos: { dx: TAMBOTOCO_WAVE.x, dz: TAMBOTOCO_WAVE.z },
          reveal: TAMBOTOCO_CAMERA_REVEAL,
          ...TAMBOTOCO_SHOT.valley,
        },
        { type: 'objective', objectiveId: 'a3_oleada', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a3_hualla', state: 'activate', announce: true },
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 3 },
            { kind: UnitKind.MUSKETEER, count: 2 },
          ],
          pos: { dx: TAMBOTOCO_WAVE.x, dz: TAMBOTOCO_WAVE.z },
          radius: 8,
          // They come out to meet the party at Huanacaure, as the tutorial says; the truce stops them.
          target: { dx: TAMBOTOCO_HOLD.x, dz: TAMBOTOCO_HOLD.z },
        },
      ],
    },
    {
      // The optional Huanaypata fields pay in stores, not in a new system: the huallas were driven out
      // (Sarmiento ch. XIII) and their chacras are taken.
      id: 't_hualla',
      condition: { type: 'objective', objectiveId: 'a3_hualla', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Memoria de los Ayar',
          duration: 7,
          text: 'Expulsados los huallas de Huanaypata, la partida ocupa sus chacras: comida y madera para el campamento.',
        },
        { type: 'resources', player: 0, amount: { food: 150, wood: 100 } },
      ],
    },
    {
      id: 't_oleada',
      condition: { type: 'objective', objectiveId: 'a3_oleada', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Mama Huaco',
          duration: 8,
          text: '—La toma resiste. Quitémosles el agua a los alcabizas y cederán sus tierras: abre la compuerta y llévala a nuestros campos.',
        },
        // Point the camera at the stone plug so the unlocked gate is the next thing the player sees. The plug
        // is a bar across the channel: aim a metre downstream so it sits in frame with the water.
        {
          type: 'camera',
          pos: { dx: TAMBOTOCO_CANAL_GATE.x + 1, dz: TAMBOTOCO_CANAL_GATE.z + 1 },
          reveal: TAMBOTOCO_CAMERA_REVEAL,
          ...TAMBOTOCO_SHOT.gate,
        },
        { type: 'objective', objectiveId: 'a3_acequia', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_acequia',
      condition: { type: 'objective', objectiveId: 'a3_acequia', state: 'completed' },
      effects: [
        // The documented leverage (Sarmiento): without the water the alcabizas cede their land. The valley
        // ayllus stop fighting, so the foundation is built in peace rather than under a siege.
        { type: 'truce' },
        {
          type: 'dialogue',
          speaker: 'Memoria de los Ayar',
          duration: 8,
          text: 'Sin el agua de la acequia, los alcabizas ceden sus tierras y se repliegan. La resistencia continuará bajo Mayta Cápac.',
        },
        // Sarmiento (ch. XIII): Ayar Auca flew from Matahua to the site and became its stone of possession
        // before the foundation, so his memory rises as Act IV opens, not after the store is built.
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
          // The traced plaza and plots, not the founded settlement the epilogue shows.
          image: 'media/tambotoco/intro-traza.webp',
          text: 'Ayar Auca ya es piedra de posesión del sitio y le da nombre. Los ayllus ocupan las tierras de huallas y sauaseras y fundan Inticancha en cuatro canchas. La leyenda del Cusco empieza aquí.',
        },
        {
          type: 'camera',
          pos: { dx: TAMBOTOCO_INTICANCHA.x, dz: TAMBOTOCO_INTICANCHA.z },
          reveal: TAMBOTOCO_CAMERA_REVEAL,
          ...TAMBOTOCO_SHOT.inticancha,
        },
        { type: 'objective', objectiveId: 'a4_traza', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a3_riego', state: 'activate', announce: true },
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
        { type: 'objective', objectiveId: 'a4_maiz', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_maiz',
      condition: { type: 'objective', objectiveId: 'a4_maiz', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Mama Huaco',
          duration: 7,
          text: '—El maíz está en la plaza. Ahora los palos y el ichu para los techos: que corten madera en el bosque del valle.',
        },
        { type: 'objective', objectiveId: 'a4_madera', state: 'activate', announce: true },
      ],
    },
    {
      // The materials are in: the canchas' walls start to rise and the last work turn opens.
      id: 't_madera',
      condition: { type: 'objective', objectiveId: 'a4_madera', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'inticancha_works' },
        {
          type: 'dialogue',
          speaker: 'Mama Ocllo',
          duration: 7,
          text: '—Ya suben los muros de las canchas. Que los obreros sigan en la obra hasta techarlas.',
        },
        { type: 'objective', objectiveId: 'a4_canchas', state: 'activate', announce: true },
      ],
    },
    {
      // The four canchas stand: only now does Inticancha read as a lived-in settlement.
      id: 't_fundada',
      condition: { type: 'objective', objectiveId: 'a4_canchas', state: 'completed' },
      effects: [{ type: 'site_phase', phase: 'fundada' }],
    },
  ],
};
