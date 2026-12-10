import { Era, CivId, HistoricalPeriod, UnitKind, BuildingKind } from '../../../core/types';
import type { MissionDef } from '../../types';
import {
  ASPERO_HERITAGE_PROXY,
  CARAL_MAP_SIZE,
  CARAL_SITE_ANCHOR,
  CARAL_SITE_BUILD_KEEPOUT,
  CARAL_TRANSECT_SIZE,
  CARAL_SITE_ORIGIN,
  caralKeepout,
  caralLength,
  caralPoint,
} from '../../../model/defs/sites';
import { ASPERO_HUACA, CARAL_PLAZA_CENTER, PUEBLO_NUEVO_MOUND } from '../../../model/defs/caralCity';

// The geography of the transect, in world metres authored on the 256 m transect and stretched onto the 320 m map
// (`caralPoint`): shared by the mission layout, its objectives and the cinema map.
/** Act I base on Áspero's low coastal rise, north of the river mouth. */
const ASPERO_BASE = caralPoint({ x: 42, z: 172 });
/** Opening focus between the base and the Huaca de los Ídolos. */
const ASPERO_OPENING = caralPoint({ x: 42, z: 160 });
/**
 * The communal canal's gate (320 m map), up the valley on the Supe's left bank, the bank of Caral: the
 * floodplain between the river and the terrace, well inland from Áspero's shore.
 */
const CARAL_CANAL = { x: 104, z: 107.5 };
/**
 * Intake in the Supe itself (the stone plug sits at the left bank's waterline, so the water visibly comes
 * from the river), then a contour trace downstream across the floodplain fields (a game abstraction: the
 * sources document irrigation canals without a mapped line).
 */
const CARAL_CANAL_PATH = [
  { x: 86.5, z: 79 },
  { x: 91.5, z: 85 },
  { x: 97, z: 92 },
  { x: 102, z: 102 },
  { x: 106, z: 113 },
  { x: 109, z: 124 },
  { x: 111, z: 136 },
  { x: 113, z: 148 },
];
/** Act I's valley goal, by the canal's lower fields. */
const CARAL_VALLEY_REACH = { dx: 6, dz: 22 } as const;
/**
 * The Sacred City's site focus: the Pyramid Mayor's forecourt (what `ref: 'site'` resolves to), given from the
 * Mayor so it keeps to the monument, which does not stretch with the map.
 */
const CARAL_SITE_FOCUS = { x: CARAL_SITE_ANCHOR.x - 0.16, z: CARAL_SITE_ANCHOR.z + 23.184 } as const;

/**
 * The Pyramid Mayor's stone by work turn: the terrace is levelled and the first footing laid, the shicra
 * bags are filled with stones, and the retaining walls take the most. Game quantities, not a measured
 * volume.
 */
const CARAL_WORKS_STONE = { terrace: 60, fill: 60, walls: 120 } as const;
/** Caña and junco fibre (game wood) woven into the fill's shicra bags. */
const CARAL_WORKS_FIBRE = 120;
/** Stone that seals the Pyramid Mayor in act IV. */
const CARAL_SEALING_STONE = 100;
/** Food the crew eats per second of work (1.5/s). */
const CARAL_CREW_FOOD = 1.5;
/** A work turn's length in seconds. */
const CARAL_TURN_TIME = 20;
/**
 * The project's materials, all in the communal store before the works start: every turn's stone and fibre,
 * and the crew's food for the three turns of the Pyramid Mayor plus a margin.
 */
const CARAL_WORKS_STOCK = {
  stone: CARAL_WORKS_STONE.terrace + CARAL_WORKS_STONE.fill + CARAL_WORKS_STONE.walls,
  wood: CARAL_WORKS_FIBRE,
  food: 150,
} as const;

/**
 * Caral's work turns: workers hold the site while the communal store feeds the crew and gives up the turn's
 * materials as the timer runs; an empty store pauses the work.
 */
function caralWorkTurn(materials: { stone?: number; wood?: number }) {
  return {
    time: CARAL_TURN_TIME,
    // The communal store must stand: the crew eats from it and the materials come out of it.
    consume: { resource: 'food', perSecond: CARAL_CREW_FOOD, store: BuildingKind.MILL, materials },
  } as const;
}

export const m1Caral: MissionDef = {
  id: 'm1_caral',
  title: 'La Ciudad Sagrada',
  subtitle: 'Arcaico Tardío · c. 3000–1800 a.C.',
  history:
    'En Áspero, junto al mar, pescadores de anchoveta tejen sus redes con algodón que no crece en la playa. Río arriba, el valle de Supe guarda agua y tierra fértil.\n' +
    'Vive cuatro momentos de una de las ciudades más antiguas de América: el pueblo pesquero, los campos del valle, la construcción de la Ciudad Sagrada y la crisis que llevó a su abandono. No hay guerra documentada.',
  victory:
    'La comunidad sella la Pirámide Mayor y parte hacia la costa. En Vichama, en el valle de Huaura, los relieves de barro se interpretan como memoria de la crisis.',
  defeat:
    'El valle no logra sostener a su comunidad. Una de las ciudades más antiguas de América no llega a consolidarse.',
  period: HistoricalPeriod.ARCHAIC,
  tutorial: true,
  modelMission: true,
  // No rulers of Caral are known by name: an anonymous voice of the community tells the story.
  narrator: 'Voz del valle',
  // Saves made before the v32 rework of acts III and IV are dropped (saveMigrations.ts), so no legacy phase rules.
  // In-engine recreations (scripts/capture_caral_intro.mjs), never historical photographs.
  epilogueImage: 'media/caral/intro-partida.webp',
  // Played as a letterboxed film (scripts/capture_cinema.mjs): Áspero at dawn, a map of the transect drawn
  // from this mission's own geometry (the base, the canal, the valley goal and the site), then the crew at
  // the Pyramid Mayor. There is no documented war, so the map has no enemy: only the way up the valley and
  // the water. It does not tell the drought or the departure: the act cards and the epilogue do.
  introStyle: 'cinema',
  intro: [
    {
      kicker: 'VALLE DE SUPE · c. 3000 a.C.',
      title: 'Gente del mar',
      text: 'En Áspero, donde el río Supe llega al océano, los pescadores sacan anchoveta con redes de algodón y flotadores de mate. Pero el algodón y los mates no crecen en la playa.',
      seconds: 11,
      source: 'docs/historia/campanas/caral.md',
      image: 'media/caral/cine-aspero.webp',
      motion: 'push',
    },
    {
      kicker: 'RÍO ARRIBA',
      title: 'El valle',
      text: 'Tierra adentro, el río corre entre sauces y huarangos. Con canales, el valle puede dar algodón, mates, zapallos y frijoles: lo que la costa necesita. Más arriba, sobre una terraza del desierto, se levantará Caral.',
      seconds: 13,
      source: 'docs/historia/campanas/caral.md',
      map: {
        // The transect from the beach at Áspero to the Sacred City on its terrace.
        view: { x: caralLength(16), z: caralLength(28), size: caralLength(168) },
        marks: [
          { x: ASPERO_HERITAGE_PROXY.x, z: ASPERO_HERITAGE_PROXY.z - 10, label: 'Áspero', side: 'place' },
          {
            x: CARAL_CANAL.x + CARAL_VALLEY_REACH.dx,
            z: CARAL_CANAL.z + CARAL_VALLEY_REACH.dz - 6,
            label: 'Valle de Supe',
            side: 'place',
          },
          { x: CARAL_SITE_FOCUS.x, z: CARAL_SITE_FOCUS.z - 10, label: 'Caral', side: 'place' },
          { x: ASPERO_BASE.x + 2, z: ASPERO_BASE.z + 8, label: 'Comunidad', side: 'player', delay: 0.6 },
        ],
        routes: [
          {
            side: 'player',
            label: 'Río arriba',
            points: [
              { x: ASPERO_OPENING.x, z: ASPERO_OPENING.z },
              CARAL_CANAL_PATH[CARAL_CANAL_PATH.length - 1],
              { x: CARAL_CANAL.x, z: CARAL_CANAL.z },
              { x: CARAL_CANAL.x + CARAL_VALLEY_REACH.dx, z: CARAL_CANAL.z + CARAL_VALLEY_REACH.dz },
            ],
            delay: 1.2,
          },
          {
            side: 'player',
            label: 'Canal',
            dashed: true,
            points: [...CARAL_CANAL_PATH],
            delay: 3.6,
            draw: 1.8,
          },
          {
            side: 'player',
            dashed: true,
            points: [
              { x: CARAL_CANAL.x + CARAL_VALLEY_REACH.dx, z: CARAL_CANAL.z + CARAL_VALLEY_REACH.dz },
              { x: CARAL_SITE_FOCUS.x, z: CARAL_SITE_FOCUS.z + 6 },
            ],
            delay: 5.6,
          },
        ],
      },
    },
    {
      kicker: 'TU COMUNIDAD',
      title: 'Una ciudad hecha por todos',
      text: 'Empiezas en Áspero, sin ciudad en el valle. Pesca, abre el canal y guarda excedente; luego reúne materiales y levanta la Pirámide Mayor. Que Áspero fundara Caral es una suposición del juego.',
      seconds: 11,
      source: 'docs/historia/campanas/caral.md',
      image: 'media/caral/cine-obra.webp',
      motion: 'pan-right',
    },
  ],
  playerCiv: CivId.CARAL,
  enemyCiv: CivId.CARAL,
  // A compressed west-to-east transect of the Supe valley (scripts/build_caral_heightmap.py).
  region: 'central_coast',
  map: { seed: 3000, type: 'coast', size: CARAL_MAP_SIZE },
  // Light coastal haze: denser fog washed the green valley out from the RTS camera.
  atmosphere: { fogDensity: 0.0015, sunWarmth: 0.9, skyTint: '#cdd3d2' },
  layout: {
    // Geography of the west-to-east transect (docs/historia/campanas/caral.md, mapas.md):
    // the Supe runs south past Caral, then west through the wetlands to the Pacific. The sea
    // strip is too narrow for a readable label, so only the river, valley and settlements are named.
    labels: [
      { text: 'Río Supe', x: 70 / CARAL_TRANSECT_SIZE, z: 100 / CARAL_TRANSECT_SIZE, kind: 'water' },
      { text: 'Valle de Supe', x: 104 / CARAL_TRANSECT_SIZE, z: 138 / CARAL_TRANSECT_SIZE, kind: 'region' },
      { text: 'Áspero', x: 44 / CARAL_TRANSECT_SIZE, z: 160 / CARAL_TRANSECT_SIZE, kind: 'settlement' },
      // Pueblo Nuevo, on the right bank of the lower middle valley, opposite Lurihuasi on the left bank (Zona
      // Arqueológica Caral 2022; Plan Maestro Supe-Barranca, vol. II). Lurihuasi's stone centre is drawn
      // compressed round its open quebrada (`LURIHUASI_LAYOUT`); the label sits on that centre.
      {
        text: 'Pueblo Nuevo',
        x: (PUEBLO_NUEVO_MOUND.x - 14) / CARAL_MAP_SIZE,
        z: (PUEBLO_NUEVO_MOUND.z + 30) / CARAL_MAP_SIZE,
        kind: 'settlement',
      },
      { text: 'Lurihuasi', x: 120 / CARAL_MAP_SIZE, z: 24 / CARAL_MAP_SIZE, kind: 'settlement' },
      {
        text: 'Caral',
        x: CARAL_SITE_ORIGIN.x / CARAL_MAP_SIZE,
        z: CARAL_SITE_ORIGIN.z / CARAL_MAP_SIZE,
        kind: 'settlement',
      },
    ],
    // Act I starts at Áspero, on its low coastal rise north of the river mouth. The opening
    // focus sits between the base and the Huaca de los Ídolos so its summit reads from the start.
    base: { x: ASPERO_BASE.x / CARAL_MAP_SIZE, z: ASPERO_BASE.z / CARAL_MAP_SIZE },
    opening: { x: ASPERO_OPENING.x / CARAL_MAP_SIZE, z: ASPERO_OPENING.z / CARAL_MAP_SIZE },
    // Anchoveta shoals off Áspero (sea, west) only: the Supe is dry most of the year, so the game
    // has no permanent river banks (docs/historia/campanas/caral.md). Sea anchors sit north of the
    // base so the opening camera shows them above the minimap (issue 378).
    // The works' quarries: granodiorite outcrops at the foot of the hills just east of Caral Alto's reserve, so
    // the stone for the Pyramid Mayor is a short haul to a communal store built beside them, on any seed.
    quarries: [
      { x: 276 / CARAL_MAP_SIZE, z: 22 / CARAL_MAP_SIZE, amount: 300 },
      { x: 276 / CARAL_MAP_SIZE, z: 47 / CARAL_MAP_SIZE, amount: 300 },
      { x: 276 / CARAL_MAP_SIZE, z: 72 / CARAL_MAP_SIZE, amount: 300 },
    ],
    fishing: [
      // On the 320 m map, where the stretched beach's shallow band leaves room for a fishing group (each bank
      // is checked for four standing fishers): the former 256 m anchors, nudged onto the waterline.
      { x: 20.3 / CARAL_MAP_SIZE, z: 207 / CARAL_MAP_SIZE },
      { x: 21.3 / CARAL_MAP_SIZE, z: 211 / CARAL_MAP_SIZE },
      { x: 23.2 / CARAL_MAP_SIZE, z: 218 / CARAL_MAP_SIZE },
    ],
    // Act IV departure marker on the open beach south of the anchoveta banks; fishing placement
    // keeps this clear so fishers working the shoals cannot satisfy the hold by presence alone.
    departure: { x: 26 / CARAL_TRANSECT_SIZE, z: 190 / CARAL_TRANSECT_SIZE },
    discoveries: [
      { heritageId: 'aspero_huaca_idolos', initial: true },
      // Act III reveals the city with the camera (wide enough for the label and the whole upper half);
      // walking there early still rewards the scout.
      { heritageId: 'caral_pyramid_mayor', radius: caralLength(55) },
    ],
    site: {
      id: 'caral_site',
      y: 8,
      focus: { x: CARAL_SITE_FOCUS.x / CARAL_MAP_SIZE, z: CARAL_SITE_FOCUS.z / CARAL_MAP_SIZE },
      keepout: [caralKeepout({ x: 0.52, z: 0.45, rx: 0.27, rz: 0.43 })],
      buildKeepout: [...CARAL_SITE_BUILD_KEEPOUT],
      // An empty, reserved terrace: nothing of Caral Alto stands until the player starts the works in act III.
      // Áspero's Huaca de los Ídolos opens with two platforms; act I raises the third ('terrace' on).
      phase: 'aspero',
    },
    canal: {
      name: 'Canal comunal del valle',
      // Up the valley on the left bank, between the Supe and Caral's terrace.
      x: CARAL_CANAL.x / CARAL_MAP_SIZE,
      z: CARAL_CANAL.z / CARAL_MAP_SIZE,
      length: 18,
      // Intake at the Supe's left bank, then a contour trace past the valley fields. The exact
      // trace is a game abstraction; the sources document irrigation canals without a mapped line.
      path: CARAL_CANAL_PATH.map((p) => ({ x: p.x / CARAL_MAP_SIZE, z: p.z / CARAL_MAP_SIZE })),
      width: 1.8,
      initiallyOpen: false,
      irrigation: true,
      heritageId: 'caral_canal',
      // The gate answers once the fields are ready; before that it would complete the goal on sight.
      lockedUntilObjective: 'a2_canal',
    },
  },
  mapOverrides: {
    terrain: { terraceChance: 0.08, riverCount: 0 },
    climate: { aridity: 0.78, moisture: 0.34 },
    // Only the kit-backed species: molle and pacay have no Blender tree kit and read as a different
    // art style. The pacae shrub is the food node instead (docs/historia/campanas/caral.md).
    vegetation: { density: 0.06, variants: { algarrobo: 0.7, sauce: 0.3, molle: 0, pacay: 0 } },
    berryShrub: 'pacae',
    quarryStyle: 'granodiorite',
    // Caral has no documented silver extraction or coastal vicuña herds.
    // The 256 m transect keeps the former tree count: groves on the floodplain, none on beach or marsh,
    // and the scattered quarries stay at the former 192 m map's count.
    resources: { tree: 0.12, mine: 0, hunt: 0, scatter: 0.56 },
    culturalLandscape: null,
    groundTint: '#b7ab96',
  },
  guaranteedFishing: 8,
  timeOfDay: 'morning',
  startingEra: Era.FORMATIVE,
  // The 320 m transect (model-mission-pattern.md §3) at nine tenths of the skirmish speed: a worker still crosses
  // it in ≈2:28, as on the former 256 m map at 0.75 (caral-model-mission.md §Pacing and map scale).
  unitSpeedScale: 0.9,
  // Silver has no role in Caral; stone for the monuments comes from the hills.
  startingResources: { food: 150, wood: 150, silver: 0, stone: 0 },
  start: {},
  enemy: { active: false, difficulty: 'easy', aggression: 0 },
  // Caral-Supe: no metallurgy, no documented war and no permanent market (fairs were temporary), so the
  // player builds dwellings, storehouses and fields, and trains workers and scouts only.
  allowedBuildings: [BuildingKind.HOUSE, BuildingKind.MILL, BuildingKind.FARM],
  allowedUnits: [UnitKind.WORKER, UnitKind.SCOUT],
  // The canal gate is the irrigation mechanic; the generic «Canal de Regadío» tech would duplicate it.
  allowedTechs: ['cotton_nets', 'caral_shicras', 'caral_trade'],
  // «Troje» is a highland-storage word and «Plaza Mayor» a colonial urban term; Caral's fields were
  // chacras in the irrigated valley and its store a communal deposit.
  // The communal store is also the works' store: it takes the valley's food, the canes and fibre, and the
  // quarry stone. Áspero's centre keeps food and wood, so the stone for the works is stored at the store.
  buildingDropTypes: {
    [BuildingKind.MILL]: ['food', 'wood', 'stone'],
    [BuildingKind.CENTER]: ['food', 'wood'],
  },
  buildingNames: {
    [BuildingKind.CENTER]: 'Recinto comunal',
    [BuildingKind.MILL]: 'Depósito comunal',
  },
  buildingIcons: {
    [BuildingKind.CENTER]: '🏘️',
    [BuildingKind.FARM]: '🌱',
  },
  objectives: [
    // --- Act I: Áspero, the fishing village ---
    {
      id: 'a1_pesca',
      kind: 'gather',
      resource: 'food',
      fromNode: 'fishing',
      count: 300,
      // The ring marks the anchoveta banks off Áspero (layout.fishing); the catch counts from any bank.
      pos: { dx: 21.6, dz: 212 },
      radius: 12,
      title: 'Acto I · Reúne 300 de comida pescando en el litoral de Áspero',
    },
    {
      id: 'a1_vivienda',
      kind: 'build',
      buildingKind: BuildingKind.HOUSE,
      count: 1,
      // «One more»: the three Áspero houses the mission starts with do not count.
      newOnly: true,
      pos: { ref: 'player', dx: 0, dz: 0 },
      radius: 30,
      hidden: true,
      title: 'Acto I · Levanta una vivienda más en Áspero para las familias de pescadores',
    },
    {
      id: 'a1_valle',
      kind: 'reach',
      pos: { ref: 'canal', ...CARAL_VALLEY_REACH },
      radius: 12,
      hidden: true,
      title: 'Acto I · Remonta el río Supe hasta el valle',
    },
    // The Huaca de los Ídolos grew in superposed phases, with an offering of unfired clay figurines under a
    // floor before each new construction (Feldman 1985). Act I enlarges it: the same provisioning and work
    // turn as the Pyramid Mayor, small, before the valley. The quantities are game numbers.
    {
      id: 'a1_huaca_acopio',
      kind: 'gather',
      stockpile: { wood: 60, food: 60 },
      hidden: true,
      title: 'Acto I · Reúne caña y comida para ampliar la Huaca de los Ídolos',
    },
    {
      id: 'a1_huaca_obra',
      kind: 'hold',
      // In front of the stair (the mound itself is solid): the crew works from the forecourt.
      pos: { dx: ASPERO_HUACA.x, dz: ASPERO_HUACA.z + 14 },
      radius: 10,
      time: 20,
      unitKind: UnitKind.WORKER,
      // The crew eats from the Recinto comunal (there is no communal store in Áspero yet) and lays the cane.
      consume: { resource: 'food', perSecond: 1.5, store: BuildingKind.CENTER, materials: { wood: 60 } },
      requires: 'a1_huaca_acopio',
      hidden: true,
      awaitsCall: true,
      startsAt: { heritageId: 'aspero_huaca_idolos', label: '🏗️ Ampliar la huaca' },
      raisesPhase: 'terrace',
      title: 'Acto I · Deja la ofrenda y levanta la nueva plataforma de la Huaca de los Ídolos',
    },
    // --- Act II: the Supe valley ---
    {
      id: 'a2_campos',
      kind: 'build',
      buildingKind: BuildingKind.FARM,
      count: 2,
      pos: { ref: 'canal', dx: 0, dz: 0 },
      radius: 28,
      hidden: true,
      title: 'Acto II · Prepara dos campos de algodón y zapallo junto al canal',
    },
    {
      id: 'a2_canal',
      kind: 'canal_open',
      hidden: true,
      title: 'Acto II · Abre la compuerta del canal comunal',
    },
    {
      id: 'a2_troje',
      kind: 'build',
      buildingKind: BuildingKind.MILL,
      count: 1,
      hidden: true,
      title: 'Acto II · Construye un depósito comunal',
    },
    {
      id: 'a2_redes',
      kind: 'research',
      tech: 'cotton_nets',
      hidden: true,
      title: 'Acto II · Teje redes de algodón en el depósito comunal para los pescadores de Áspero',
    },
    {
      id: 'a2_excedente',
      kind: 'gather',
      resource: 'food',
      count: 500,
      hidden: true,
      title: 'Acto II · Guarda un excedente de 500 de comida',
    },
    // --- Act III: the monumental project ---
    // The works start from what is in store: the stone and the fibre travel from the quarries and the
    // valley to the communal store with the normal gathering, and the turns use them up. No hand-over.
    {
      id: 'a3_acopio',
      kind: 'gather',
      stockpile: CARAL_WORKS_STOCK,
      hidden: true,
      title: 'Acto III · Reúne piedra, madera y comida en el depósito comunal para la obra',
    },
    {
      id: 'a3_obra_terreno',
      kind: 'hold',
      pos: { ref: 'site', dx: 0, dz: 0 },
      radius: 18,
      ...caralWorkTurn({ stone: CARAL_WORKS_STONE.terrace }),
      unitKind: UnitKind.WORKER,
      requires: 'a3_acopio',
      hidden: true,
      awaitsCall: true,
      startsAt: { heritageId: 'caral_pyramid_mayor', label: '🏗️ Iniciar construcción' },
      // The first platform grows on the empty terrace while the crew works.
      raisesPhase: 'foundation',
      title: 'Acto III · Inicia la obra en el emplazamiento de la Pirámide Mayor y prepara el terreno',
    },
    {
      id: 'a3_obra_relleno',
      kind: 'hold',
      pos: { ref: 'site', dx: 0, dz: 0 },
      radius: 18,
      ...caralWorkTurn({ wood: CARAL_WORKS_FIBRE, stone: CARAL_WORKS_STONE.fill }),
      unitKind: UnitKind.WORKER,
      hidden: true,
      // The platform grows while the crew works, instead of appearing when the turn ends.
      raisesPhase: 'fill',
      title: 'Acto III · Rellena la plataforma con shicras',
    },
    {
      id: 'a3_obra_muros',
      kind: 'hold',
      pos: { ref: 'site', dx: 0, dz: 0 },
      radius: 18,
      ...caralWorkTurn({ stone: CARAL_WORKS_STONE.walls }),
      unitKind: UnitKind.WORKER,
      hidden: true,
      raisesPhase: 'finished',
      title: 'Acto III · Levanta los muros de contención',
    },
    {
      id: 'a3_fuego',
      kind: 'hold',
      pos: { ref: 'site', dx: 0, dz: 0 },
      radius: 18,
      time: 20,
      unitKind: UnitKind.WORKER,
      hidden: true,
      title: 'Acto III · Reúne a la comunidad junto a la Pirámide Mayor para la ofrenda del fuego',
    },
    {
      id: 'obj_complejos',
      kind: 'inspect',
      heritageIds: [
        'caral_pyramid_mayor',
        'caral_pyramid_central',
        'caral_pyramid_quarry',
        'caral_pyramid_lesser',
        'caral_pyramid_gallery',
        'caral_pyramid_huanca',
      ],
      optional: true,
      hidden: true,
      // The pyramids only stand once the walls are finished, and the visit is a walk through them,
      // not a click from the beach.
      requires: 'a3_obra_muros',
      inspectRadius: 8,
      title: 'Acto III · Recorre los seis complejos piramidales de Caral Alto',
    },
    {
      id: 'obj_asamblea',
      kind: 'hold',
      // The plaza's authored world point. `ref: 'site'` resolves to the intro camera focus (the Mayor's
      // forecourt), which is what put the assembly marker on the pyramid's stair.
      pos: { dx: CARAL_PLAZA_CENTER.x, dz: CARAL_PLAZA_CENTER.z },
      radius: 18,
      time: 20,
      unitKind: UnitKind.WORKER,
      // The plaza is laid out with the finished walls.
      requires: 'a3_obra_muros',
      hidden: true,
      optional: true,
      // Announced with Act III (listed in the panel and called from the pyramid card), but the
      // assembly only starts when the player calls it.
      awaitsCall: true,
      title: 'Acto III · Convoca una asamblea comunal en la Plaza Central',
    },
    {
      id: 'a3_prosperidad',
      kind: 'wait',
      time: 20,
      hidden: true,
      title: 'Acto III · La ciudad en uso: feria, peregrinos y fuego sagrado',
    },
    // --- Act IV: the drought ---
    {
      id: 'a4_sellar',
      kind: 'hold',
      pos: { ref: 'site', dx: 0, dz: 0 },
      radius: 18,
      ...caralWorkTurn({ stone: CARAL_SEALING_STONE }),
      unitKind: UnitKind.WORKER,
      hidden: true,
      title: 'Acto IV · Sella la Pirámide Mayor bajo piedra',
    },
    {
      id: 'a4_partida',
      kind: 'hold',
      // A dedicated beach marker south of the fishing banks: the fishers working the anchoveta
      // shoals must not complete the departure on their own.
      pos: { ref: 'departure', dx: 0, dz: 0 },
      radius: 10,
      time: 15,
      minUnits: 3,
      unitKind: UnitKind.WORKER,
      hidden: true,
      title: 'Acto IV · Reúne a la comunidad (3 obreros) en la playa para partir hacia Vichama',
    },
  ],
  triggers: [
    {
      id: 't_a1_inicio',
      condition: { type: 'time', seconds: 4 },
      effects: [
        {
          type: 'dialogue',
          text: 'Somos gente del mar. La anchoveta nos alimenta, pero las redes se gastan: el algodón y los mates crecen en el valle, río arriba.',
          duration: 8,
        },
      ],
    },
    {
      id: 't_a1_pesca',
      condition: { type: 'objective', objectiveId: 'a1_pesca', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Hay pescado de sobra para más familias. Levanten otra vivienda de quincha junto a la playa.',
        },
        { type: 'objective', objectiveId: 'a1_vivienda', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a1_vivienda',
      condition: { type: 'objective', objectiveId: 'a1_vivienda', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Nuestros abuelos levantaron la Huaca de los Ídolos por fases: antes de cada nueva plataforma enterraron ofrendas de arcilla bajo el piso. Reúnan caña y comida; luego, desde la huaca, inicien la ampliación.',
        },
        { type: 'objective', objectiveId: 'a1_huaca_acopio', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a1_huaca_acopio',
      condition: { type: 'objective', objectiveId: 'a1_huaca_acopio', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'La caña y la comida están reunidas. Selecciona la Huaca de los Ídolos y pulsa «Ampliar la huaca»; mantén a los obreros junto a ella mientras dura el turno.',
        },
      ],
    },
    {
      id: 't_a1_huaca_obra',
      condition: { type: 'objective', objectiveId: 'a1_huaca_obra', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'terrace' },
        {
          type: 'dialogue',
          text: 'La ofrenda quedó bajo el piso y la huaca tiene una plataforma más. Áspero crece, y las redes siguen gastándose: que un explorador remonte el río Supe y busque tierra fértil en el valle para el algodón.',
        },
        { type: 'objective', objectiveId: 'a1_valle', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a2_acto',
      condition: { type: 'objective', objectiveId: 'a1_valle', state: 'completed' },
      effects: [
        {
          type: 'act',
          kicker: 'Acto II · Generaciones después',
          title: 'El valle de Supe',
          image: 'media/caral/intro-valle.webp',
          text: 'Río arriba, el bosque de sauces y huarangos bordea un río que corre pocos meses al año. Con canales, el valle da algodón, mates, zapallos y frijoles; el pescado sube desde la costa y el algodón baja hacia las redes: pescadores y agricultores dependen unos de otros.',
        },
        { type: 'objective', objectiveId: 'a2_campos', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a2_campos',
      condition: { type: 'objective', objectiveId: 'a2_campos', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Los campos esperan el agua. Abre la compuerta del canal: la tierra húmeda rinde más.',
        },
        { type: 'objective', objectiveId: 'a2_canal', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a2_canal',
      condition: { type: 'objective', objectiveId: 'a2_canal', state: 'completed' },
      effects: [
        // Summer flood: the Supe rises with the sierra rains (the drought reverses it in act IV). The lomas
        // green with winter fog separately; the visual event tints both as a shorthand.
        { type: 'environment', event: 'wet_season' },
        {
          type: 'dialogue',
          text: 'La crecida del Supe cubre la vega y el agua corre por el canal; ahora hace falta un depósito comunal para guardar lo que sobra.',
        },
        { type: 'objective', objectiveId: 'a2_troje', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a2_troje',
      condition: { type: 'objective', objectiveId: 'a2_troje', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'El algodón del valle baja a la costa; con él, Áspero teje sus redes. El pescado sube a cambio.',
        },
        { type: 'objective', objectiveId: 'a2_redes', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a2_redes',
      condition: { type: 'objective', objectiveId: 'a2_redes', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Redes nuevas, más pesca; más pesca, más brazos para el valle. Con excedente, la comunidad puede dedicar brazos a obras que duran generaciones.',
        },
        { type: 'objective', objectiveId: 'a2_excedente', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a3_acto',
      condition: { type: 'objective', objectiveId: 'a2_excedente', state: 'completed' },
      effects: [
        {
          type: 'act',
          kicker: 'Acto III · c. 2600 a.C.',
          title: 'La gran obra',
          image: 'media/caral/intro-obra.webp',
          text: 'Con excedentes guardados, la comunidad puede dedicar brazos a una obra que dura generaciones. Sobre la terraza desértica, a salvo de las crecidas, se reserva el lugar de una gran pirámide. Antes de empezar, la piedra de las canteras, la madera y la fibra del valle y la comida deben reunirse en el depósito comunal.',
        },
        { type: 'camera', pos: { ref: 'site', dx: 0, dz: 0 } },
        // The camera opens on the empty terrace: clear its fog with the discovery animation, not a black screen.
        { type: 'reveal', heritageId: 'caral_pyramid_mayor' },
        { type: 'objective', objectiveId: 'a3_acopio', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a3_acopio',
      condition: { type: 'objective', objectiveId: 'a3_acopio', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Todo está reunido en el depósito. Selecciona el emplazamiento de la Pirámide Mayor y pulsa «Iniciar construcción»; luego lleva a los obreros a la obra.',
        },
      ],
    },
    {
      id: 't_a3_obra_terreno',
      condition: { type: 'objective', objectiveId: 'a3_obra_terreno', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'foundation' },
        {
          type: 'dialogue',
          text: 'El terreno está nivelado y la primera plataforma asienta sobre la terraza. Llega el turno de las shicras: bolsas de fibra llenas de piedras.',
        },
        { type: 'objective', objectiveId: 'a3_obra_relleno', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a3_obra_relleno',
      condition: { type: 'objective', objectiveId: 'a3_obra_relleno', state: 'completed' },
      effects: [
        { type: 'ritual', pos: { ref: 'site', dx: 0, dz: 0 } },
        { type: 'site_phase', phase: 'fill' },
        {
          type: 'dialogue',
          text: 'Bajo la nueva plataforma, la comunidad entierra las ofrendas quemadas antes de levantar la siguiente. Faltan los muros de piedra que la contienen.',
        },
        { type: 'objective', objectiveId: 'a3_obra_muros', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a3_obra_muros',
      condition: { type: 'objective', objectiveId: 'a3_obra_muros', state: 'completed' },
      effects: [
        { type: 'ritual', pos: { ref: 'site', dx: 0, dz: 0 } },
        { type: 'site_phase', phase: 'finished' },
        {
          type: 'dialogue',
          text: 'La pirámide está enlucida y pintada. Antes de usarla, la comunidad se reúne a quemar ofrendas en el fuego sagrado. La plaza ya puede acoger una asamblea: convócala desde la ficha de la pirámide.',
        },
        { type: 'objective', objectiveId: 'a3_fuego', state: 'activate', announce: true },
        // All six complexes stand now, so the tour can be announced with something to visit.
        { type: 'objective', objectiveId: 'obj_complejos', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a3_feria',
      condition: { type: 'objective', objectiveId: 'a3_fuego', state: 'completed' },
      effects: [
        // The city lives before it dies: the fair, the pilgrims, the sacred fire and the painted
        // Mayor exist from this phase, not from the drought that closes it.
        { type: 'site_phase', phase: 'in_use' },
        {
          type: 'dialogue',
          text: 'La ciudad está en uso; se abren las tiendas de la feria, llegan peregrinos de los valles y el fuego sagrado arde en la cima.',
        },
        { type: 'objective', objectiveId: 'a3_prosperidad', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a4_acto',
      condition: { type: 'objective', objectiveId: 'a3_prosperidad', state: 'completed' },
      effects: [
        { type: 'environment', event: 'drought' },
        // The dwellings are already granodiorite in the drought act; act III kept them in quincha.
        { type: 'site_phase', phase: 'late' },
        {
          type: 'act',
          kicker: 'Acto IV · c. 1800 a.C.',
          title: 'La crisis',
          image: 'media/caral/intro-sequia.webp',
          text: 'Tras siglos de vida, un gran sismo, las lluvias torrenciales de El Niño que desbordan los ríos y los años secos arruinan el valle; la arena avanza sobre los campos. La comunidad decide cerrar su ciudad: entierra sus pirámides bajo piedra y muchos parten hacia la costa. La piedra para sellarlas sale otra vez del depósito comunal.',
        },
        { type: 'objective', objectiveId: 'a4_sellar', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a4_sellar',
      condition: { type: 'objective', objectiveId: 'a4_sellar', state: 'completed' },
      effects: [
        // Buried under stone: the fire, the smoke and the fair go out with the phase.
        { type: 'site_phase', phase: 'sealed' },
        {
          type: 'dialogue',
          text: 'La pirámide queda sellada bajo piedra y arena, como un último acto de cuidado. Reúne a la gente en la playa.',
        },
        { type: 'objective', objectiveId: 'a4_partida', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_complejos',
      condition: { type: 'objective', objectiveId: 'obj_complejos', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Seis complejos piramidales. La escala se asocia al excedente y al trabajo comunal; es una interpretación arqueológica, no un registro escrito.',
        },
      ],
    },
  ],
};
