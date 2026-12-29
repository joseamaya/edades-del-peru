import { CARAL_SCENERY } from '../../../model/defs/sceneryLabels';
import { ASPERO_CANE_BRAKE } from '../../../model/defs/caralValley';
import { Era, CivId, HistoricalPeriod, UnitKind, BuildingKind } from '../../../core/types';
import type { MissionDef } from '../../types';
import { CITY_BUILDING_SCALE } from '../cityBuildingScale';
import type { CityDef } from '../../City';
import {
  ASPERO_HERITAGE_PROXY,
  LURIHUASI_HERITAGE_PROXY,
  CARAL_HERITAGE_PROXIES,
  CARAL_HOUSE_ZONE,
  CARAL_HOUSE_ZONES,
  CARAL_MAP_SIZE,
  CARAL_SITE_ANCHOR,
  CARAL_SITE_BUILD_KEEPOUT,
  CARAL_TRANSECT_SIZE,
  CARAL_SITE_ORIGIN,
  caralKeepout,
  caralLength,
  caralPoint,
} from '../../../model/defs/sites';
import {
  ASPERO_HUACA,
  CARAL_COMPLEX_IDS,
  CARAL_PLAZA_CENTER,
  CHUPACIGARRO_MOUND,
  MIRAYA_MOUND,
  PUEBLO_NUEVO_MOUND,
} from '../../../model/defs/caralCity';

// The geography of the transect, in world metres authored on the 256 m transect and stretched onto the 320 m map
// (`caralPoint`): shared by the mission layout, its objectives and the cinema map.
/** Act I base on Áspero's low coastal rise, north of the river mouth. */
const ASPERO_BASE = caralPoint({ x: 42, z: 172 });
/** Opening focus between the base and the Huaca de los Ídolos. */
const ASPERO_OPENING = caralPoint({ x: 42, z: 162.4 });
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

/** The shore Áspero's fishers know from the start, on the 320 m map: up to the Supe's near bank, no farther. */
const ASPERO_HOME_GROUND = [
  { x: 42, z: 205, radius: 45 },
  { x: 40, z: 242, radius: 32 },
] as const;

/**
 * The Pyramid Mayor's stone by work turn: the terrace is levelled and the first footing laid, the shicra
 * bags are filled with stones, and the retaining walls take the most. Game quantities, not a measured
 * volume.
 */
/**
 * The works' quarries: granodiorite outcrops at the foot of the hills just east of Caral Alto's reserve (world
 * metres on the 320 m map). The city's stone came from the surrounding hills; the exact pits are not mapped.
 */
const CARAL_QUARRIES = [
  { x: 276, z: 22 },
  { x: 276, z: 47 },
  { x: 276, z: 72 },
] as const;
const CARAL_QUARRIES_CENTER = { x: 276, z: 47 } as const;
/** Ring around the three quarries for the provisioning objective. */
const CARAL_QUARRIES_RADIUS = 32;
const CARAL_WORKS_STONE = { terrace: 60, fill: 60, walls: 120 } as const;
/**
 * The interregional fair, among the fair tents (`CARAL_FAIR_TENTS`), once the city is in use: the merchants bring the
 * store's dried anchoveta and cotton, and the traders from the sierra, the selva and the far north coast leave oca,
 * feathers, snails and Spondylus. The goods are documented; that each group has its own tent and comes in its turn,
 * and every quantity, are the game's.
 */
const CARAL_FAIR = {
  sierra: caralPoint({ x: 150, z: 88.5 }),
  selva: caralPoint({ x: 164, z: 87 }),
  norte: caralPoint({ x: 178, z: 90 }),
} as const;
const CARAL_FAIR_CENTRE = caralPoint({ x: 164, z: 86 });
/** Game seconds of each barter, and of the wait for the next group: the houses are rebuilt meanwhile. */
const CARAL_FAIR_TIME = 8;
const CARAL_FAIR_WAIT = 25;
/** The sierra's oca the fair leaves in the store (game food). */
const CARAL_FAIR_OCA = 120;

/** One barter of the fair: two merchants at that group's tent, with what the communal store sends. */
function caralBarter(at: { x: number; z: number }, food: number, fibre: number) {
  return {
    kind: 'hold' as const,
    pos: { dx: at.x, dz: at.z },
    radius: 7,
    time: CARAL_FAIR_TIME,
    unitKind: UnitKind.MERCHANT,
    minUnits: 2,
    consume: {
      resource: 'food' as const,
      perSecond: food / CARAL_FAIR_TIME,
      store: BuildingKind.MILL,
      ...(fibre ? { materials: { wood: fibre } } : {}),
    },
    hidden: true,
  };
}
/** Lurihuasi's barter: food (dried anchoveta) handed over per trade, and the cotton fibre (game wood) it returns. */
const LURIHUASI_BARTER_FOOD = 50;
const LURIHUASI_BARTER_FIBRE = 40;
/** Stone and shicra fibre of each smaller complex's work turn. */
const CARAL_COMPLEX_STONE = 40;
const CARAL_COMPLEX_FIBRE = 20;
/** Dwellings the player raises in Caral for the families who come to work (act III). */
const CARAL_CITY_HOUSES = 4;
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

/** Objective id of a smaller complex's work turn. */
function caralComplexObjective(id: string): string {
  return `a3_${id.replace('caral_pyramid_', 'complejo_')}`;
}

const CARAL_COMPLEX_NAMES: Record<(typeof CARAL_COMPLEX_IDS)[number], string> = {
  caral_pyramid_central: 'la Pirámide Central',
  caral_pyramid_quarry: 'la Pirámide de la Cantera',
  caral_pyramid_lesser: 'la Pirámide Menor',
  caral_pyramid_gallery: 'la Pirámide de la Galería',
  caral_pyramid_huanca: 'la Pirámide de la Huanca',
};

/**
 * One smaller complex of Caral Alto as the player's own work: started from its card once the Mayor stands,
 * the crew holds its site while the store gives up stone and shicra fibre, and the pyramid rises out of the
 * ground with the timer (`raisesBuild`). Its order is the player's choice.
 */
function caralComplexTurn(id: (typeof CARAL_COMPLEX_IDS)[number]) {
  const proxy = CARAL_HERITAGE_PROXIES.find((p) => p.id === id)!;
  return {
    id: caralComplexObjective(id),
    kind: 'hold',
    pos: { dx: proxy.x, dz: proxy.z },
    radius: Math.max(proxy.w, proxy.d) / 2 + 6,
    ...caralWorkTurn({ stone: CARAL_COMPLEX_STONE, wood: CARAL_COMPLEX_FIBRE }),
    unitKind: UnitKind.WORKER,
    // Planned before it is raised: the El Molino model (the research opens with the finished Mayor).
    requires: 'a3_planificacion',
    hidden: true,
    awaitsCall: true,
    startsAt: { heritageId: id, label: '🏗️ Iniciar construcción' },
    raisesBuild: id,
    title: `Acto III · Levanta ${CARAL_COMPLEX_NAMES[id]}: mantén obreros al pie de la obra`,
  } as const;
}

/**
 * The crisis of Act IV (docs/historia/campanas/caral.md): the Mayor's summit and Áspero's temples were damaged by an
 * earthquake, El Niño rains left silt at Áspero and sand came over the valley (Sandweiss et al. 2009), over
 * generations. The choice, the move of the families and the minutes it all takes are the game's.
 */
const CARAL_RAIN_TIME = 40;
const CARAL_SAND_TIME = 18;
const CARAL_CHOICE_TIME = 100;
const CARAL_CHOICE_CREW = 3;
const CARAL_STAYING_HANDS = 4;
const CARAL_HOMES = { dx: 152, dz: 142 } as const;
const CARAL_FIELDS = { dx: 104, dz: 115 } as const;
/** Clear of the communal seat, so that nobody waiting there takes the decision by standing still. */
const ASPERO_HOMES = { dx: ASPERO_BASE.x + 17.5, dz: ASPERO_BASE.z - 12 } as const;
const CARAL_PEOPLE = ['caral_worker_f', 'caral_worker_m'] as const;
/** A patch of ground in metres, as the layout's fractions of the map. */
const caralGround = (x: number, z: number, rx: number, rz: number) => ({
  x: x / CARAL_MAP_SIZE,
  z: z / CARAL_MAP_SIZE,
  rx: rx / CARAL_MAP_SIZE,
  rz: rz / CARAL_MAP_SIZE,
});

/** What the city has to reach before its fire is lit, and how many dwellings end up on their stone platform. */
const CARAL_CITY_FAMILIES = 20;
const CARAL_CITY_WELLBEING = 60;
const CARAL_CITY_GOODS = { tejidos: 4, cuentas: 3 } as const;
const CARAL_CITY_PLATFORMS = 3;

const CARAL_QUINCHA = { type: 'house_caral_quincha', scale: 1 } as const;

/**
 * The living city (`City`): the coast and the valley feed it together, and its people spin, weave and polish beads.
 * No guards and no market: neither a war nor a permanent market is documented (docs/historia/campanas/caral.md).
 */
const CARAL_CITY: CityDef = {
  startsAfter: 'a2_excedente',
  // Dwellings were rebuilt again and again on the same spot (20 to 25 phases on average, Shady 2006): quincha of
  // cane and mud, plastered and painted, and at Miraya a stone platform that buried the old rooms and was later
  // widened (Shady et al. 2016). One, two and three families are game numbers.
  homes: {
    levels: [
      { name: 'Casa de quincha', icon: '🛖', families: 1, population: 5, needs: [], model: CARAL_QUINCHA },
      {
        name: 'Casas enlucidas y pintadas',
        icon: '🏠',
        families: 2,
        population: 7,
        needs: ['water', 'food'],
        model: { type: 'house_caral_painted', scale: 1 },
      },
      {
        name: 'Conjunto sobre plataforma de piedra',
        icon: '🏘️',
        families: 3,
        population: 9,
        needs: ['water', 'food', 'household', 'workshop', 'fire'],
        model: { type: 'house_caral_platform', scale: 1 },
      },
    ],
    // Each stage goes up on the same spot, over the rooms it replaces: that is documented, the works' pace is not.
    builders: CARAL_PEOPLE,
    // The canal reaches the half of the residential sector that looks at the valley, not the one by the pyramids.
    waterReach: 46,
    workshopReach: 34,
    fireReach: 34,
    // Áspero drinks from the wetland and the groundwater at the river's mouth, drought or not.
    springs: [{ at: { dx: ASPERO_BASE.x, dz: ASPERO_BASE.z }, radius: 45 }],
    every: 40,
    // Long enough to send fishers back to the coast; act IV's dry canal empties the city much faster.
    patience: 90,
    dryPatience: 18,
    handsPace: 0.04,
    handsMax: 0.5,
  },
  foodPerFamily: 0.07,
  // Caral ate the coast's anchoveta and shellfish 25 km inland, and Áspero wore and fished with the valley's cotton:
  // the families need both sources, not just a full store.
  larder: { sea: ['fishing'], valley: ['farm', 'berry'], cap: 200, short: 60 },
  household: { good: 'tejidos', lasts: 420, after: 'a3_bienes' },
  workshops: [
    { good: 'tejidos', building: BuildingKind.SAWMILL, time: 18, cost: { wood: 8 }, cap: 8, icon: '🧶' },
    // Chrysocolla, quartz and Spondylus came by exchange: the food pays for them, the stone slot is the rock itself.
    { good: 'cuentas', building: BuildingKind.SMELTER, time: 24, cost: { food: 12, stone: 4 }, cap: 5, icon: '📿' },
  ],
  growth: { min: 60, every: 55, maxWorkers: 16 },
  decline: { below: 30, every: 45, minWorkers: 6 },
  // Dwellings, workshops and hearths are documented; who went where, and how many, is the game's. The ground
  // that wears runs from the canal to the far side of the residential sector.
  streets: {
    title: 'Vecinos de Caral',
    detail: 'Van por agua, al taller o al fuego',
    people: CARAL_PEOPLE,
    familiesEach: 3.3,
    max: 6,
    ground: [caralGround(138, 141, 33, 42)],
  },
  droughtDries: true,
  abandoned: true,
  words: {
    valley: { icon: '🌱', label: 'Cosecha', advice: 'Falta cosecha del valle: manda más obreros a las chacras.' },
    sea: {
      icon: '🐟',
      label: 'Pescado',
      advice: 'Falta pescado de Áspero: manda más obreros a los bancos de anchoveta.',
    },
    household: {
      icon: '🧶',
      label: 'Tejidos',
      advice: 'Faltan tejidos en las casas: el taller de tejido necesita fibra, que se guarda con la madera y la caña.',
    },
  },
};

export const m1Caral: MissionDef = {
  id: 'm1_caral',
  title: 'La Ciudad Sagrada',
  subtitle: 'Arcaico Tardío · c. 3000–1800 a.C.',
  history:
    'En Áspero, junto al mar, pescadores de anchoveta tejen sus redes con algodón que no crece en la playa. Río arriba, el valle de Supe guarda agua y tierra fértil.\n' +
    'Vive cuatro momentos de una de las ciudades más antiguas de América: el pueblo pesquero, los campos del valle, la construcción de la Ciudad Sagrada y la crisis que llevó a su abandono. No hay guerra documentada.',
  victory:
    'La comunidad sella la Pirámide Mayor y muchos parten hacia la costa. En Vichama, en el valle de Huaura, los relieves de barro se interpretan como memoria de la crisis.',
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
  farewell: [
    {
      pos: { dx: ASPERO_OPENING.x, dz: ASPERO_OPENING.z },
      zoom: 62,
      seconds: 4,
      title: 'Áspero',
      text: 'Aquí, junto al mar, tejiste redes, llenaste el depósito de pescado e hiciste crecer la Huaca de los Ídolos.',
    },
    {
      pos: { ref: 'canal', dx: 0, dz: 0 },
      raised: { kind: BuildingKind.FARM, radius: 60 },
      zoom: 46,
      seconds: 5,
      title: 'Las chacras del valle',
      text: 'Con el agua del Supe, estos campos dieron algodón, mates, zapallos y frijoles.',
    },
    {
      pos: { dx: CARAL_HOUSE_ZONE.x, dz: CARAL_HOUSE_ZONE.z },
      raised: { kind: BuildingKind.HOUSE, radius: CARAL_HOUSE_ZONE.rz + 12 },
      zoom: 58,
      seconds: 5,
      title: 'Las casas de Caral',
      text: 'Levantaste {count} casas para las familias que vinieron a la obra. Las rehicieron una y otra vez sobre sus propios cuartos.',
    },
    {
      pos: { dx: CARAL_SITE_ANCHOR.x, dz: CARAL_SITE_ANCHOR.z },
      zoom: 118,
      seconds: 5,
      title: 'La Pirámide Mayor',
      text: 'La comunidad la cubrió de piedra antes de marcharse. Casi cuatro mil años después, sigue en pie.',
    },
  ],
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
      text: 'Tierra adentro, el Supe corre pocos meses al año entre sauces y cañaverales. Con canales, el valle puede dar algodón, mates, zapallos y frijoles: lo que la costa necesita. Más arriba, sobre una terraza del desierto, se levantará Caral.',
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
  atmosphere: {
    fogDensity: 0.0015,
    sunWarmth: 0.9,
    skyTint: '#cdd3d2',
    naturalLight: {
      bounce: '#a08a6c',
      ground: { trodden: '#b2976b', tilled: '#806a4a', stony: '#8a7556', pale: '#cbb084', masonry: 'wall_caral' },
    },
  },
  layout: {
    // Geography of the west-to-east transect (docs/historia/campanas/caral.md, mapas.md):
    // the Supe runs south past Caral, then west through the wetlands to the Pacific. The sea
    // strip is too narrow for a readable label, so only the river, valley and settlements are named.
    scenery: CARAL_SCENERY,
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
      // Caral's neighbours on the left bank, Chupacigarro (~1 km west) and Miraya (~2.5 km west), compressed.
      {
        text: 'Chupacigarro',
        // Below its mound, clear of Caral's label on the minimap.
        x: (CHUPACIGARRO_MOUND.x + 6) / CARAL_MAP_SIZE,
        z: (CHUPACIGARRO_MOUND.z + 30) / CARAL_MAP_SIZE,
        kind: 'settlement',
      },
      {
        text: 'Miraya',
        x: (MIRAYA_MOUND.x + 6) / CARAL_MAP_SIZE,
        z: (MIRAYA_MOUND.z + 18) / CARAL_MAP_SIZE,
        kind: 'settlement',
      },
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
    // Drawn as large outcrops (scale): the scattered stone is pebble-sized and these are the works' quarries.
    quarries: CARAL_QUARRIES.map((q) => ({
      x: q.x / CARAL_MAP_SIZE,
      z: q.z / CARAL_MAP_SIZE,
      amount: 300,
      scale: 2.4,
    })),
    fishing: [
      // On the 320 m map, where the stretched beach's shallow band leaves room for a fishing group (each bank
      // is checked for four standing fishers): the former 256 m anchors, nudged onto the waterline.
      { x: 20.3 / CARAL_MAP_SIZE, z: 207 / CARAL_MAP_SIZE },
      { x: 21.3 / CARAL_MAP_SIZE, z: 211 / CARAL_MAP_SIZE },
      { x: 23.2 / CARAL_MAP_SIZE, z: 218 / CARAL_MAP_SIZE },
    ],
    // Act IV departure marker on the open beach south of the anchoveta banks; fishing placement
    // keeps this clear so fishers working the shoals cannot satisfy the hold by presence alone.
    // On open sand with water on two sides and no house of Áspero inside its circle.
    departure: { x: 25.6 / CARAL_TRANSECT_SIZE, z: 196.8 / CARAL_TRANSECT_SIZE },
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
      // The city's dwellings are the player's (act III): houses may rise in its residential sectors.
      houseZones: [...CARAL_HOUSE_ZONES],
      // An empty, reserved terrace: nothing of Caral Alto stands until the player starts the works in act III.
      // Áspero's Huaca de los Ídolos opens with two platforms; act I raises the third ('terrace' on).
      phase: 'aspero',
    },
    hazards: [
      // The Mayor's summit comes down its south face, before the plaza.
      {
        kind: 'stones',
        look: 'rubble',
        ...caralGround(205, 62, 15, 5),
        out: { x: 0, z: 1 },
        event: 'earthquake',
        clears: 'rubble_cleared',
        top: 15,
        color: 0xb59c78,
      },
      // The Supe over its left bank, and the silt it leaves at its mouth, by Áspero.
      { kind: 'flood', ...caralGround(97, 122, 17, 34) },
      { kind: 'flood', ...caralGround(76, 222, 14, 13), silt: true },
      { kind: 'dunes', ...caralGround(112, 114, 27, 32), event: 'dunes', wind: { x: 0.8, z: -0.6 } },
    ],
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
      // Between the fields and Caral's terrace. Their place, number and form are the game's.
      crossings: [
        { x: 104 / CARAL_MAP_SIZE, z: 107 / CARAL_MAP_SIZE },
        { x: 111 / CARAL_MAP_SIZE, z: 134 / CARAL_MAP_SIZE },
      ],
      initiallyOpen: false,
      irrigation: true,
      heritageId: 'caral_canal',
      // The gate answers once the fields are ready; before that it would complete the goal on sight.
      lockedUntilObjective: 'a2_canal',
      lockedHint: 'La compuerta del canal aún no está lista: primero prepara los campos del valle.',
    },
  },
  mapOverrides: {
    terrain: { terraceChance: 0.08, riverCount: 0 },
    climate: { aridity: 0.78, moisture: 0.34 },
    // Only the kit-backed species: molle and pacay have no Blender tree kit and read as a different
    // art style. The pacae shrub is the food node instead (docs/historia/campanas/caral.md).
    // The irrigated valley floor is meadow and scrub, not gravel: most of the ground cover is grass, with low
    // shrubs on the field margins; pebbles and gravel stay on the dry terrace and the beach.
    vegetation: {
      density: 0.06,
      groundCoverWeights: { grass: 3.4, pebble: 0.14, gravel: 0.12, shrub: 0.45 },
      coverStyle: 'caral',
      wild: { dry: 0.1 },
      riverbank: { reach: 14, variants: { sauce: 0.7, algarrobo: 0.3 } },
      variants: { algarrobo: 0.7, sauce: 0.3, molle: 0, pacay: 0 },
    },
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
  buildingScale: CITY_BUILDING_SCALE,
  // Silver has no role in Caral; stone for the monuments comes from the hills.
  // The cane covers the first dwelling (30) and little more: the huaca's fill has to be cut on the riverbank.
  startingResources: { food: 150, wood: 40, silver: 0, stone: 0 },
  start: {
    // Áspero lives on its shore: the beach, the shoals and the mouth of the Supe are known from the start.
    // The valley and Caral's terrace are not: going up the river is act I's discovery.
    explored: ASPERO_HOME_GROUND.map(({ x, z, radius }) => ({ pos: { dx: x, dz: z }, radius })),
  },
  enemy: { active: false, difficulty: 'easy', aggression: 0 },
  // Caral-Supe: no metallurgy, no documented war and no permanent market (fairs were temporary), so the
  // player builds dwellings, storehouses and fields, and trains workers, scouts, merchants and priests only.
  // The sacred-fire altar trains the priests who lead the rites (altars are documented in Caral's public
  // buildings and residences).
  allowedBuildings: [
    BuildingKind.HOUSE,
    BuildingKind.MILL,
    BuildingKind.FARM,
    BuildingKind.FIRE_ALTAR,
    BuildingKind.SAWMILL,
    BuildingKind.SMELTER,
  ],
  buildingUnlocks: { [BuildingKind.SAWMILL]: 'a3_bienes', [BuildingKind.SMELTER]: 'a3_bienes' },
  // No metal and no silver in Caral: the bead workshop is cane and stone.
  // More people take more food; the cane is for building.
  unitCosts: { [UnitKind.WORKER]: { food: 50 } },
  buildingCosts: { [BuildingKind.SMELTER]: { wood: 40, stone: 20 }, [BuildingKind.SAWMILL]: { wood: 50 } },
  buildingModels: {
    [BuildingKind.HOUSE]: CARAL_QUINCHA,
    [BuildingKind.SAWMILL]: { type: 'sawmill_caral', scale: 1 },
    [BuildingKind.SMELTER]: { type: 'smelter_caral', scale: 1 },
  },
  goodNames: { tejidos: 'Tejidos de algodón', cuentas: 'Cuentas' },
  city: CARAL_CITY,
  // The merchant walks the barter route to Lurihuasi: on foot, with no pack animals in the Late Archaic.
  // The priest leads the rites: Shady describes a theocratic state coordinated with civil authorities.
  allowedUnits: [UnitKind.WORKER, UnitKind.SCOUT, UnitKind.MERCHANT, UnitKind.PRIEST],
  // The canal gate is the irrigation mechanic; the generic «Canal de Regadío» tech would duplicate it.
  allowedTechs: ['cotton_nets', 'caral_shicras', 'caral_trade', 'caral_planning', 'caral_astronomy'],
  // «Troje» is a highland-storage word and «Plaza Mayor» a colonial urban term; Caral's fields were
  // chacras in the irrigated valley and its store a communal deposit.
  // The communal store is also the works' store: it takes the valley's food, the canes and fibre, and the
  // quarry stone. Áspero's centre keeps food and wood, so the stone for the works is stored at the store.
  // The wood slot is what quincha walls are made of, wooden posts woven with caña brava (dossier), and it stands
  // for the plant fibre of the shicras too.
  resourceNames: { wood: 'Madera y caña' },
  buildingDropTypes: {
    [BuildingKind.MILL]: ['food', 'wood', 'stone'],
    [BuildingKind.CENTER]: ['food', 'wood'],
    [BuildingKind.SAWMILL]: ['wood'],
    [BuildingKind.SMELTER]: ['stone'],
  },
  buildingNames: {
    [BuildingKind.CENTER]: 'Recinto comunal',
    [BuildingKind.MILL]: 'Depósito comunal',
    [BuildingKind.SAWMILL]: 'Taller de tejido',
    [BuildingKind.SMELTER]: 'Taller de cuentas',
  },
  buildingIcons: {
    [BuildingKind.CENTER]: '🏘️',
    [BuildingKind.FARM]: '🌱',
    [BuildingKind.SAWMILL]: '🧶',
    [BuildingKind.SMELTER]: '📿',
  },
  objectives: [
    // --- Act I: Áspero, the fishing village ---
    {
      id: 'a1_pesca',
      kind: 'gather',
      resource: 'food',
      fromNode: 'fishing',
      // About two and a half minutes for the four fishers: enough to learn the coast and feed act I.
      count: 150,
      // The ring marks the anchoveta banks off Áspero (layout.fishing); the catch counts from any bank.
      pos: { dx: 21.6, dz: 212 },
      radius: 12,
      title:
        'Acto I · Reúne 150 de comida pescando en el litoral de Áspero: dará de comer a más familias y a la cuadrilla de la huaca',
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
      title: 'Acto I · Levanta una vivienda más en Áspero: la usarán las familias de pescadores',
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
      // The ring marks Áspero's cane brake on the Supe's bank; the stockpile counts from any plant.
      pos: { dx: ASPERO_CANE_BRAKE.x, dz: ASPERO_CANE_BRAKE.z },
      radius: 9,
      hidden: true,
      title: 'Acto I · Reúne madera y caña, y comida: la cuadrilla ampliará la Huaca de los Ídolos',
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
      title: 'Acto I · Amplía la Huaca de los Ídolos: deja la ofrenda y levanta la nueva plataforma',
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
      title: 'Acto II · Prepara dos campos junto al canal: algodón y zapallo',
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
      title: 'Acto II · Teje redes de algodón: se aprenden en el depósito comunal, para los pescadores de Áspero',
    },
    // Lurihuasi, a collection point of the valley's surpluses (ZAC 2025): the coast's fish goes up and comes
    // back as cotton fibre. The communal store's merchants (Intercambio Interregional) make the round trips;
    // the objective is met after three barters and the route stays open. Optional: the act never waits on it.
    {
      id: 'obj_lurihuasi',
      kind: 'deliver',
      resource: 'food',
      count: LURIHUASI_BARTER_FOOD * 3,
      step: LURIHUASI_BARTER_FOOD,
      returns: { wood: LURIHUASI_BARTER_FIBRE },
      returnsName: 'fibra de algodón',
      heritageId: 'caral_lurihuasi',
      pos: { dx: LURIHUASI_HERITAGE_PROXY.x, dz: LURIHUASI_HERITAGE_PROXY.z },
      radius: 18,
      optional: true,
      hidden: true,
      title: 'Acto II · Envía comerciantes a Lurihuasi: pescado seco a cambio de fibra de algodón',
      reward: 'Fibra de algodón a cambio de cada carga de pescado',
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
      // The ring marks the quarries at the foot of the hills: the stone's source, where a second communal
      // store keeps the haul short. The stockpile itself counts in any store.
      pos: { dx: CARAL_QUARRIES_CENTER.x, dz: CARAL_QUARRIES_CENTER.z },
      radius: CARAL_QUARRIES_RADIUS,
      hidden: true,
      title: 'Acto III · Reúne piedra, madera y caña, y comida: la obra se surte del depósito comunal',
    },
    {
      id: 'a3_shicras',
      kind: 'research',
      tech: 'caral_shicras',
      hidden: true,
      title: 'Acto III · Aprende a tejer shicras en el depósito comunal: sin ellas no hay relleno',
    },
    {
      id: 'a3_planificacion',
      kind: 'research',
      tech: 'caral_planning',
      hidden: true,
      title: 'Acto III · Planifica la ciudad: modela sus pirámides en arcilla en el recinto comunal',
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
      title: 'Acto III · Inicia la obra de la Pirámide Mayor: prepara el terreno en su emplazamiento',
    },
    {
      id: 'a3_obra_relleno',
      kind: 'hold',
      pos: { ref: 'site', dx: 0, dz: 0 },
      radius: 18,
      ...caralWorkTurn({ wood: CARAL_WORKS_FIBRE, stone: CARAL_WORKS_STONE.fill }),
      unitKind: UnitKind.WORKER,
      hidden: true,
      // The fill is shicra bags: the technique comes before the turn (the trigger's activation waits for it).
      requires: 'a3_shicras',
      // The platform grows while the crew works, instead of appearing when the turn ends.
      raisesPhase: 'fill',
      title: 'Acto III · Rellena la plataforma con shicras',
    },
    // Each construction stage was buried with burnt offerings before the next went up on top (Shady): a priest
    // leads the burial of the filled platform before the retaining walls.
    {
      // The priests the rites need are formed at a sacred-fire altar, which the residences had: the ring marks
      // the residential sector beside Caral Alto, where the build keepout lets it through.
      id: 'a3_altar',
      kind: 'build',
      buildingKind: BuildingKind.FIRE_ALTAR,
      count: 1,
      pos: { dx: CARAL_HOUSE_ZONE.x, dz: CARAL_HOUSE_ZONE.z },
      radius: CARAL_HOUSE_ZONE.rz + 4,
      countAnywhere: true,
      hidden: true,
      title: 'Acto III · Construye un altar del fuego sagrado: va en el barrio de viviendas de Caral',
    },
    {
      id: 'a3_entierro',
      kind: 'hold',
      pos: { ref: 'site', dx: 0, dz: 0 },
      radius: 18,
      time: 12,
      unitKind: UnitKind.PRIEST,
      hidden: true,
      title: 'Acto III · Entierra la plataforma con ofrendas quemadas: lleva un sacerdote a la obra',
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
    // After the Mayor, the city rises building by building: each smaller complex is its own work turn,
    // started from its card, with the crew at its foot; the families' dwellings are the player's houses.
    ...CARAL_COMPLEX_IDS.map((id) => caralComplexTurn(id)),
    {
      id: 'a3_viviendas',
      kind: 'build',
      buildingKind: BuildingKind.HOUSE,
      count: CARAL_CITY_HOUSES,
      newOnly: true,
      // The periphery's residential sector, the one part of the city open to the player's houses.
      pos: { dx: CARAL_HOUSE_ZONE.x, dz: CARAL_HOUSE_ZONE.z },
      radius: CARAL_HOUSE_ZONE.rz + 4,
      hidden: true,
      title: `Acto III · Levanta ${CARAL_CITY_HOUSES} viviendas en Caral: son para las familias que vienen a la obra`,
    },
    {
      id: 'a3_familias',
      kind: 'city',
      city: { families: CARAL_CITY_FAMILIES, wellbeing: CARAL_CITY_WELLBEING },
      pos: { dx: CARAL_HOUSE_ZONE.x, dz: CARAL_HOUSE_ZONE.z },
      radius: CARAL_HOUSE_ZONE.rz + 4,
      hidden: true,
      title: `Acto III · Que vivan bien ${CARAL_CITY_FAMILIES} familias: agua, pescado de la costa y cosecha del valle`,
    },
    {
      id: 'a3_bienes',
      kind: 'city',
      city: { goods: { ...CARAL_CITY_GOODS } },
      pos: { dx: CARAL_HOUSE_ZONE.x, dz: CARAL_HOUSE_ZONE.z },
      radius: CARAL_HOUSE_ZONE.rz + 4,
      hidden: true,
      title: 'Acto III · Talleres en marcha: tejidos de algodón para las casas y cuentas para las autoridades',
    },
    {
      id: 'a3_fuego',
      kind: 'hold',
      pos: { ref: 'site', dx: 0, dz: 0 },
      radius: 18,
      time: 20,
      unitKind: UnitKind.WORKER,
      // A priest lights the sacred fire: the rite does not start without one in the circle.
      leadKind: UnitKind.PRIEST,
      hidden: true,
      // The fire opens the city once every complex stands, its families live well and its workshops work.
      requiresAll: [
        ...CARAL_COMPLEX_IDS.map((id) => caralComplexObjective(id)),
        'a3_viviendas',
        'a3_familias',
        'a3_bienes',
      ],
      title: 'Acto III · Celebra la ofrenda del fuego: reúne a la comunidad y a un sacerdote junto a la Pirámide Mayor',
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
      // The pyramids only stand once the player has raised them, and the visit is a walk through them,
      // not a click from the beach.
      requires: 'a3_obra_muros',
      requiresAll: CARAL_COMPLEX_IDS.map((id) => caralComplexObjective(id)),
      inspectRadius: 8,
      title: 'Acto III · Recorre los seis complejos piramidales de Caral Alto',
      reward: 'Solo historia: qué se sabe de los seis complejos',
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
      reward: 'Solo historia: la plaza llena de gente',
    },
    {
      // Long-distance exchange is the consolidated city's: the merchants of the communal store take its dried
      // anchoveta and cotton to the fair, group by group (the store pays each barter as its timer advances).
      id: 'a3_feria',
      ...caralBarter(CARAL_FAIR.sierra, 40, 0),
      title: 'Acto III · Feria interregional: lleva 2 comerciantes con anchoveta seca a la tienda de la sierra',
    },
    {
      id: 'a3_feria_llega_selva',
      kind: 'wait',
      time: CARAL_FAIR_WAIT,
      optional: true,
      hidden: true,
      requires: 'a3_feria',
      countdown: true,
      title: 'Acto III · Llegan a la feria los comerciantes de la selva',
    },
    {
      id: 'a3_feria_selva',
      ...caralBarter(CARAL_FAIR.selva, 8, 20),
      requires: 'a3_feria',
      // A save past the city's best years does not go back to the fair.
      afterPhase: 'late',
      title: 'Acto III · Feria interregional: cambia algodón por plumas y caracoles en la tienda de la selva',
    },
    {
      id: 'a3_feria_llega_norte',
      kind: 'wait',
      time: CARAL_FAIR_WAIT,
      optional: true,
      hidden: true,
      requires: 'a3_feria_selva',
      countdown: true,
      title: 'Acto III · Llegan a la feria los comerciantes del norte',
    },
    {
      id: 'a3_feria_norte',
      ...caralBarter(CARAL_FAIR.norte, 12, 20),
      requires: 'a3_feria_selva',
      afterPhase: 'late',
      title: 'Acto III · Feria interregional: cambia algodón y anchoveta por Spondylus del Ecuador',
    },
    {
      id: 'a3_conjuntos',
      kind: 'city',
      city: { homes: { level: 2, count: CARAL_CITY_PLATFORMS } },
      pos: { dx: CARAL_HOUSE_ZONE.x, dz: CARAL_HOUSE_ZONE.z },
      radius: CARAL_HOUSE_ZONE.rz + 4,
      hidden: true,
      title: `Acto III · Que ${CARAL_CITY_PLATFORMS} conjuntos se rehagan sobre plataforma: agua, taller y altar cerca`,
    },
    {
      id: 'a3_prosperidad',
      kind: 'wait',
      time: 20,
      hidden: true,
      requires: 'a3_conjuntos',
      title: 'Acto III · La ciudad en uso: feria, peregrinos y fuego sagrado',
    },
    // --- Act IV: the quake, the rains, the sand and the drought ---
    { id: 'a4_sismo', kind: 'wait', time: 12, optional: true, hidden: true, title: 'Acto IV · Tiembla la tierra' },
    {
      id: 'a4_lluvias',
      kind: 'wait',
      time: CARAL_RAIN_TIME,
      optional: true,
      hidden: true,
      title: 'Acto IV · Las lluvias de El Niño',
    },
    {
      id: 'a4_arena',
      kind: 'wait',
      time: CARAL_SAND_TIME,
      optional: true,
      hidden: true,
      title: 'Acto IV · Escampa y avanza la arena',
    },
    {
      id: 'a4_llevar',
      kind: 'hold',
      pos: ASPERO_HOMES,
      radius: 11,
      time: 15,
      minUnits: CARAL_CHOICE_CREW,
      handsFree: true,
      unitKind: UnitKind.WORKER,
      optional: true,
      hidden: true,
      deadline: CARAL_CHOICE_TIME,
      title: `Acto IV · Lleva a las familias a Áspero: ${CARAL_CHOICE_CREW} obreros les preparan sitio junto al mar`,
      reward: 'Menos bocas y mejor ánimo, pero nadie más se suma a la obra',
    },
    {
      id: 'a4_despensa',
      kind: 'hold',
      pos: CARAL_HOMES,
      radius: 16,
      time: 25,
      consume: { resource: 'food', perSecond: 8, store: BuildingKind.MILL },
      minUnits: CARAL_CHOICE_CREW,
      handsFree: true,
      unitKind: UnitKind.WORKER,
      optional: true,
      hidden: true,
      deadline: CARAL_CHOICE_TIME,
      title: `Acto IV · Reparte la despensa en Caral: ${CARAL_CHOICE_CREW} obreros y 200 de comida`,
      reward: `${CARAL_STAYING_HANDS} vecinos se suman a la obra`,
    },
    {
      id: 'a4_sellar',
      kind: 'hold',
      pos: { ref: 'site', dx: 0, dz: 0 },
      radius: 18,
      ...caralWorkTurn({ stone: CARAL_SEALING_STONE }),
      unitKind: UnitKind.WORKER,
      // The burial of the pyramid is a rite as much as a work: a priest leads it.
      leadKind: UnitKind.PRIEST,
      hidden: true,
      title: 'Acto IV · Sella la Pirámide Mayor bajo piedra: un sacerdote debe dirigir el rito',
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
      title: 'Acto IV · Parte hacia Vichama: reúne a la comunidad (3 obreros) en la playa',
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
          text: 'La Huaca de los Ídolos crece por fases, y antes de cada nueva plataforma se entierran ofrendas de arcilla bajo el piso. Sus muros son de piedra de los cerros y guijarros de la playa, que la cuadrilla acarrea en la obra. Hacen falta caña, que crece a la orilla del río Supe, madera de los algarrobos y comida para la cuadrilla.',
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
          text: 'La madera, la caña y la comida están reunidas. Con ellas, la cuadrilla amplía la huaca. Nadie levanta una huaca solo; la obra avanza mientras haya brazos a su pie.',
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
          closing: {
            act: 'Acto I',
            text: 'La Huaca de los Ídolos creció sobre sí misma, y bajo el piso nuevo quedaron las ofrendas de arcilla.',
            basis: 'Áspero: figurillas de arcilla halladas bajo un piso (Feldman)',
          },
          title: 'El valle de Supe',
          text: 'Han pasado generaciones. Aquí el río corre pocos meses al año, entre sauces y huarangos. Con canales, el valle da algodón, mates, zapallos y frijoles; el pescado sube desde la costa y el algodón baja hacia las redes.',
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
          text: 'Los campos esperan el agua. Que el Supe corra por el canal comunal hasta las chacras.',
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
        // The barter waits for the store and the nets: its merchants need both («Intercambio Interregional»).
        {
          type: 'dialogue',
          text: 'Río arriba, al pie de los cerros del norte, Lurihuasi habría reunido los excedentes del valle. Si nuestros comerciantes llevan hasta allí pescado seco, volverán con fibra de algodón, viaje tras viaje.',
        },
        // The way up to Lurihuasi is known: its card can be found without scouting the fog first.
        {
          type: 'explore',
          pos: { dx: LURIHUASI_HERITAGE_PROXY.x + 8, dz: LURIHUASI_HERITAGE_PROXY.z + 6 },
          radius: 28,
        },
        { type: 'objective', objectiveId: 'obj_lurihuasi', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a3_acto',
      condition: { type: 'objective', objectiveId: 'a2_excedente', state: 'completed' },
      effects: [
        {
          type: 'act',
          kicker: 'Acto III · c. 2600 a.C.',
          closing: {
            act: 'Acto II',
            text: 'El pescado subió al valle y el algodón bajó al mar: ni la costa ni el campo vivieron solos.',
            basis: 'Intercambio entre Áspero y Caral (Shady; Zona Arqueológica Caral)',
          },
          title: 'La gran obra',
          text: 'Con excedentes guardados, la comunidad dedica brazos a una obra que dura generaciones. En la terraza desértica, a salvo de las crecidas, se reserva el lugar de una gran pirámide. Antes hay que reunir piedra, madera, fibra y comida en el depósito comunal.',
        },
        // A glide from wherever the player is to the empty terrace, which any pan of the player cancels.
        { type: 'camera', pos: { ref: 'site', dx: 0, dz: 0 }, zoom: 60, seconds: 4 },
        // It opens on the empty terrace: clear its fog with the discovery animation, not a black screen.
        { type: 'reveal', heritageId: 'caral_pyramid_mayor' },
        { type: 'explore', pos: { dx: CARAL_QUARRIES_CENTER.x, dz: CARAL_QUARRIES_CENTER.z }, radius: 40 },
        { type: 'explore', pos: { dx: CARAL_HOUSE_ZONE.x, dz: CARAL_HOUSE_ZONE.z }, radius: CARAL_HOUSE_ZONE.rz + 12 },
        {
          type: 'dialogue',
          text: 'La piedra sale de los cerros que rodean la ciudad. Con un depósito comunal cerca de las canteras, nadie tendrá que cargarla por todo el valle.',
        },
        {
          type: 'dialogue',
          text: 'Quienes vienen a la obra necesitan techo. Sus casas de quincha irán en la periferia, al borde de la terraza que mira al valle. Comen de dos despensas, el pescado de Áspero y la cosecha de las chacras: que no falte ninguna. Si viven bien, enlucen y pintan sus casas, llegan más familias y la obra avanza más rápido.',
        },
        { type: 'objective', objectiveId: 'a3_viviendas', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a3_acopio', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a3_shicras', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a3_acopio',
      condition: { type: 'objective', objectiveId: 'a3_acopio', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Todo está reunido en el depósito. Es la hora de empezar la Pirámide Mayor: primero, nivelar el terreno.',
        },
        {
          type: 'dialogue',
          text: 'La obra se consagra con ritos; según Shady, los dirigían autoridades religiosas. La obra necesita un altar del fuego en el barrio de viviendas y un sacerdote: él enterrará cada etapa de la obra con ofrendas y encenderá el fuego de la ciudad.',
        },
        { type: 'objective', objectiveId: 'a3_altar', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a3_altar',
      condition: { type: 'objective', objectiveId: 'a3_altar', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'El fuego sagrado arde en el altar. Falta el sacerdote: los ritos de la obra lo necesitan.',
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
          text: 'El terreno está nivelado y la primera plataforma asienta sobre la terraza. Llega el turno de las shicras: bolsas de fibra llenas de piedras. Si aún no saben tejerlas, apréndanlo en el depósito comunal.',
        },
        { type: 'objective', objectiveId: 'a3_obra_relleno', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a3_obra_relleno',
      condition: { type: 'objective', objectiveId: 'a3_obra_relleno', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'fill' },
        {
          type: 'dialogue',
          text: 'La plataforma está rellena. Antes de levantar la siguiente obra encima, la etapa se entierra con ofrendas quemadas, y el rito lo dirige un sacerdote: llévalo a la obra.',
        },
        { type: 'objective', objectiveId: 'a3_entierro', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a3_entierro',
      condition: { type: 'objective', objectiveId: 'a3_entierro', state: 'completed' },
      effects: [
        { type: 'ritual', pos: { ref: 'site', dx: 0, dz: 0 } },
        {
          type: 'dialogue',
          text: 'Bajo la nueva plataforma quedan enterradas las ofrendas quemadas. Faltan los muros de piedra que la contienen.',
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
          text: 'La Pirámide Mayor está enlucida y pintada. Ahora la ciudad crece obra por obra, y antes de construir se planifica: como hicieron en El Molino, los especialistas modelan en arcilla los edificios antes de levantarlos; en el recinto comunal se planifican las otras cinco pirámides de Caral Alto.',
        },
        {
          type: 'dialogue',
          text: 'La ciudad ya tiene quien trabaje fuera del campo. Entre las casas habrá un taller de tejido, donde se hila y se teje el algodón, y un taller de cuentas como los que se excavaron en Caral: crisocola, cuarzo y Spondylus llegados de lejos, para adornar a las autoridades.',
        },
        { type: 'objective', objectiveId: 'a3_planificacion', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a3_familias', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a3_bienes', state: 'activate', announce: true },
        // Both wait for the five complexes (`requiresAll`): the fire opens the finished city, the tour visits it.
        { type: 'objective', objectiveId: 'a3_fuego', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'obj_complejos', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a3_ciudad',
      condition: { type: 'objective', objectiveId: 'a3_fuego', state: 'activate' },
      effects: [
        {
          type: 'dialogue',
          text: 'Las seis pirámides y las casas de las familias están en pie. Antes de usar la ciudad, la comunidad se reúne a quemar ofrendas en el fuego sagrado, y el rito lo dirige un sacerdote al pie de la Pirámide Mayor. La plaza ya puede acoger una asamblea.',
        },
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
        {
          type: 'dialogue',
          text: 'A la feria llegan comerciantes y peregrinos del área norcentral, con productos de la sierra, la selva y la costa del norte. Que dos de nuestros comerciantes lleven anchoveta seca a los de la sierra. (La tienda y el turno de cada grupo son del juego.)',
        },
        {
          type: 'dialogue',
          text: 'Las casas también se rehacen. Donde hay agua, taller y un altar del fuego cerca, la gente entierra los cuartos viejos bajo una plataforma de piedra y levanta otros nuevos encima.',
        },
        { type: 'explore', pos: { dx: CARAL_FAIR_CENTRE.x, dz: CARAL_FAIR_CENTRE.z }, radius: 24 },
        { type: 'objective', objectiveId: 'a3_conjuntos', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a3_feria', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a3_feria_fin',
      condition: { type: 'objective', objectiveId: 'a3_feria', state: 'completed' },
      effects: [
        { type: 'resources', amount: { food: CARAL_FAIR_OCA } },
        {
          type: 'dialogue',
          text: 'De la sierra llega oca para la despensa. Por el camino vienen los de la selva: guarda algodón para ellos.',
        },
        { type: 'objective', objectiveId: 'a3_feria_llega_selva', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a3_feria_selva',
      condition: { type: 'objective', objectiveId: 'a3_feria_llega_selva', state: 'completed' },
      effects: [{ type: 'objective', objectiveId: 'a3_feria_selva', state: 'activate', announce: true }],
    },
    {
      id: 't_a3_feria_selva_fin',
      condition: { type: 'objective', objectiveId: 'a3_feria_selva', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'De la Amazonía quedan plumas de guacamayo y caracoles grandes. Faltan los que vienen de más lejos, por la costa del norte.',
        },
        { type: 'objective', objectiveId: 'a3_feria_llega_norte', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a3_feria_norte',
      condition: { type: 'objective', objectiveId: 'a3_feria_llega_norte', state: 'completed' },
      effects: [{ type: 'objective', objectiveId: 'a3_feria_norte', state: 'activate', announce: true }],
    },
    {
      id: 't_a3_feria_norte_fin',
      condition: { type: 'objective', objectiveId: 'a3_feria_norte', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Del Ecuador llegan conchas Spondylus para las cuentas de los principales. Caral participa de una red de intercambio que une la costa, la sierra y la selva.',
        },
        { type: 'objective', objectiveId: 'a3_prosperidad', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a4_acto',
      condition: { type: 'objective', objectiveId: 'a3_prosperidad', state: 'completed' },
      effects: [
        // The dwellings are already granodiorite in the drought act; act III kept them in quincha.
        { type: 'site_phase', phase: 'late' },
        {
          type: 'act',
          kicker: 'Acto IV · c. 1800 a.C.',
          closing: {
            act: 'Acto III',
            text: 'Caral vivió casi mil años: casas rehechas una y otra vez, pirámides cada vez más altas y ninguna guerra conocida.',
            basis: 'Caral, c. 3000–1800 a.C. (Shady; Zona Arqueológica Caral)',
          },
          title: 'La crisis',
          pause: true,
          image: 'media/caral/intro-sequia.webp',
          text: 'Tras siglos de vida, el valle se arruina. Los estudios apuntan a un gran sismo, a lluvias de El Niño que desbordan los ríos, a la arena que avanza sobre los campos y a años secos. Ocurrió a lo largo de generaciones; aquí pasa en minutos.',
        },
        { type: 'environment', event: 'earthquake' },
        { type: 'camera', pos: { dx: 205, dz: 58 }, zoom: 58, seconds: 1.4 },
        { type: 'objective', objectiveId: 'a4_sismo', state: 'activate' },
        {
          type: 'dialogue',
          text: '¡Tiembla la tierra! Se desploma parte de la cima de la Pirámide Mayor. En Áspero también sufren los templos.',
          duration: 8,
        },
      ],
    },
    {
      id: 't_a4_sismo',
      condition: { type: 'objective', objectiveId: 'a4_sismo', state: 'completed' },
      effects: [
        { type: 'environment', event: 'el_nino' },
        { type: 'camera', pos: CARAL_FIELDS, zoom: 58, seconds: 2 },
        { type: 'objective', objectiveId: 'a4_lluvias', state: 'activate' },
        {
          type: 'dialogue',
          text: 'Llueve donde casi nunca llueve. Las laderas sueltas bajan al río y el Supe se sale de su cauce.',
          duration: 8,
        },
      ],
    },
    {
      id: 't_a4_lluvias',
      condition: { type: 'objective', objectiveId: 'a4_lluvias', state: 'completed' },
      effects: [
        { type: 'environment', event: 'clearing' },
        { type: 'environment', event: 'silt' },
        { type: 'environment', event: 'silt_dry' },
        { type: 'environment', event: 'dunes' },
        { type: 'objective', objectiveId: 'a4_arena', state: 'activate' },
        {
          type: 'dialogue',
          text: 'Escampa. El río deja barro en Áspero, y el viento empuja la arena de la costa valle adentro, sobre las chacras y el canal.',
          duration: 9,
        },
      ],
    },
    {
      // The sky has cleared: the drought's own haze starts from the mission's light, not from the storm's.
      id: 't_a4_arena',
      condition: { type: 'objective', objectiveId: 'a4_arena', state: 'completed' },
      effects: [
        { type: 'environment', event: 'drought' },
        { type: 'objective', objectiveId: 'a4_llevar', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a4_despensa', state: 'activate', announce: true },
        {
          type: 'dialogue',
          text: 'El canal ya no trae agua. En Áspero los humedales todavía dan de beber: ¿llevamos allí a las familias, o repartimos la despensa para que se queden y ayuden a cerrar la ciudad? Si no decides, se irán por su cuenta.',
          duration: 12,
        },
      ],
    },
    {
      id: 't_a4_llevar',
      condition: { type: 'objective', objectiveId: 'a4_llevar', state: 'completed' },
      effects: [
        { type: 'objective', objectiveId: 'a4_despensa', state: 'fail' },
        {
          type: 'city',
          wellbeing: 20,
          leave: { homes: 5, from: CARAL_HOMES, radius: 60, to: ASPERO_HOMES, people: CARAL_PEOPLE },
        },
        {
          type: 'dialogue',
          text: 'Las familias bajan hacia el mar con sus bultos; en Áspero las esperan. Quedamos los de la obra, para cubrir de piedra la Pirámide Mayor. (Esta elección es del juego.)',
          duration: 9,
        },
        { type: 'objective', objectiveId: 'a4_sellar', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a4_despensa',
      condition: { type: 'objective', objectiveId: 'a4_despensa', state: 'completed' },
      unlessAny: ['a4_llevar'],
      effects: [
        { type: 'objective', objectiveId: 'a4_llevar', state: 'fail' },
        {
          type: 'reinforce',
          owner: 0,
          units: [{ kind: UnitKind.WORKER, count: CARAL_STAYING_HANDS }],
          pos: CARAL_HOMES,
          radius: 6,
        },
        {
          type: 'dialogue',
          text: 'Hay comida para unos días más. Los vecinos se quedan y se suman a la obra: entre todos, cerraremos la ciudad. (Esta elección es del juego.)',
          duration: 9,
        },
        { type: 'objective', objectiveId: 'a4_sellar', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a4_sin_decidir',
      condition: { type: 'objective', objectiveId: 'a4_llevar', state: 'failed' },
      unlessAny: ['a4_despensa'],
      effects: [
        {
          type: 'city',
          leave: { homes: 5, from: CARAL_HOMES, radius: 60, to: ASPERO_HOMES, people: CARAL_PEOPLE, hands: 2 },
        },
        {
          type: 'dialogue',
          text: 'Nadie decidió y las familias se marchan por su cuenta hacia el mar, y con ellas dos obreros.',
          duration: 8,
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
        { type: 'environment', event: 'rubble_cleared' },
        {
          type: 'dialogue',
          text: 'La pirámide queda sellada bajo capas de piedra. Reúne a la gente en la playa.',
        },
        // The beach is across the map from the Mayor, where all of Act IV happened: show where to go.
        { type: 'explore', pos: { ref: 'departure', dx: 0, dz: 0 }, radius: 24 },
        { type: 'camera', pos: { ref: 'departure', dx: 0, dz: 0 }, zoom: 42, seconds: 2.2 },
        {
          type: 'dialogue',
          text: 'Desde la costa, parte de la gente se dirige al sur, hacia Vichama, en el valle de Huaura.',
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
