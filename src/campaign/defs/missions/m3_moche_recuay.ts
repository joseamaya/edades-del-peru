import { Era, CivId, HistoricalPeriod, UnitKind, BuildingKind } from '../../../core/types';
import type { MissionDef } from '../../types';
import { MOCHE_MAP_SIZE, mocheLength } from '../../../model/defs/mocheSite';
import {
  MOCHE_CITY_ANCHOR,
  MOCHE_HUACA_SOL_ANCHOR,
  MOCHE_LUNA_WORKS,
  MOCHE_URBAN_CORE,
} from '../../../model/defs/mocheChimuCity';

// The Moche valley reads west to east: the sea and the fishing hamlet, the irrigated fan and the
// community, the huacas terrace at the foot of Cerro Blanco, and the sierra route in the south-east.
const MOCHE_BASE = { x: 0.3, z: 0.66 } as const;
const MOCHE_SITE_FOCUS = { x: 0.62, z: 0.38 } as const;
const MOCHE_RIVER_LABEL = { x: 0.42, z: 0.1 } as const;
const MOCHE_CERRO_BLANCO = { x: 0.87, z: 0.36 } as const;
// The canal's intake is on the river; its contour runs past the huacas' west side into the fields.
const MOCHE_CANAL = { x: 0.42, z: 0.52 } as const;
const MOCHE_CANAL_PATH = [
  { x: 0.5, z: 0.11 },
  { x: 0.48, z: 0.2 },
  { x: 0.45, z: 0.3 },
  { x: 0.43, z: 0.42 },
  { x: 0.42, z: 0.52 },
  { x: 0.4, z: 0.62 },
  { x: 0.36, z: 0.7 },
  { x: 0.31, z: 0.74 },
] as const;
// Secondary acequias drawn from the main canal: the community's fields (Act I) and the city's southern
// sector (Act III). They are fed by the same river, so they share its water, not add to it.
const MOCHE_ACEQUIA_COMUNIDAD = [
  { x: 0.428, z: 0.47 },
  { x: 0.39, z: 0.5 },
  { x: 0.34, z: 0.54 },
  { x: 0.3, z: 0.59 },
] as const;
const MOCHE_ACEQUIA_CIUDAD = [
  { x: 0.4, z: 0.6 },
  { x: 0.44, z: 0.57 },
  { x: 0.48, z: 0.53 },
  { x: 0.53, z: 0.5 },
] as const;
// The middle of each branch, where its fields count.
const MOCHE_BRANCH_COMUNIDAD = MOCHE_ACEQUIA_COMUNIDAD[2];
const MOCHE_BRANCH_CIUDAD = MOCHE_ACEQUIA_CIUDAD[2];
// The clay bank in the irrigated fan west of the huacas: earth for the moulded adobes, far from the
// sierra frontier so the fighting never reaches the adobe crews.
const MOCHE_CLAY = { x: 0.45, z: 0.65 } as const;
const MOCHE_CLAY_RADIUS = mocheLength(28);
// The residential sector west of the urban core, where the city's dwellings may rise.
const MOCHE_HOUSE_ZONE = { x: 0.48, z: 0.52, rx: 0.055, rz: 0.065 } as const;
// The workshop quarter south of the urban core, on reserved plots inside the site keepout.
const MOCHE_WORKSHOPS = { x: 0.6, z: 0.5 } as const;
// The exchange plaza on the valley edge south of the site keepout (a market cannot rise inside it).
const MOCHE_FERIA = { x: 0.6, z: 0.58 } as const;
// Reserved plots for the ceramic, textile and metal workshops (world metres), clear of the urban blockers.
const MOCHE_CERAMICA = { x: 188, z: 162 } as const;
const MOCHE_TEXTIL = { x: 205, z: 160 } as const;
const MOCHE_METAL = { x: 205, z: 177 } as const;
const MOCHE_WORKSHOP_PLOTS = [
  {
    ...MOCHE_CERAMICA,
    w: 12,
    d: 12,
    label: 'Solar reservado para el taller de cerámica',
    allows: BuildingKind.SMELTER,
  },
  { ...MOCHE_TEXTIL, w: 12, d: 12, label: 'Solar reservado para el taller textil', allows: BuildingKind.SAWMILL },
  { ...MOCHE_METAL, w: 12, d: 12, label: 'Solar reservado para el taller metalúrgico', allows: BuildingKind.ARSENAL },
] as const;
// The yard where the adobes dry, beside the Luna: what the El Niño rain threatens in Act II.
const MOCHE_TENDAL = { x: 0.71, z: 0.46 } as const;
// The sierra route, where Act IV is decided; the Recuay camp sits beyond it.
const MOCHE_ENEMY_ANCHOR = { x: 0.82, z: 0.72 } as const;
const MOCHE_FRONTIER = { x: 0.74, z: 0.66 } as const;
// The exchange post stands on the route the player opened, where the valley's goods meet the highland's.
const MOCHE_PUESTO = MOCHE_FRONTIER;
// Where the band holds the caravan of Act II: on the road up, short of the frontier and far from the huacas.
const MOCHE_RESCATE = { x: 0.68, z: 0.69 } as const;
// The dry quebrada south of the route: the second band comes round by it, behind the post.
const MOCHE_QUEBRADA = { x: 0.66, z: 0.84 } as const;
// Open apron west of the Huaca del Sol, where the crews work instead of on the monument's own mass.
const MOCHE_SOL_WORKS = { x: MOCHE_HUACA_SOL_ANCHOR.x - mocheLength(15), z: MOCHE_HUACA_SOL_ANCHOR.z } as const;

/** World metres of a map fraction, for the anchors that are not heritage points. */
const world = (p: { x: number; z: number }) => ({ x: p.x * MOCHE_MAP_SIZE, z: p.z * MOCHE_MAP_SIZE });
/** A normalized point as an absolute objective anchor. */
const objectiveAt = (p: { x: number; z: number }) => ({ dx: p.x * MOCHE_MAP_SIZE, dz: p.z * MOCHE_MAP_SIZE });
/** Map fraction of a world point, for the layout fields authored in metres. */
const fraction = (p: { x: number; z: number }) => ({ x: p.x / MOCHE_MAP_SIZE, z: p.z / MOCHE_MAP_SIZE });
const MOCHE_CLAY_AT = world(MOCHE_CLAY);
// Authored clay outcrops inside the ring: the circled ground always has clay to dig, whatever the
// seed scatters elsewhere. The stone slot is the adobes' material.
const MOCHE_CLAY_QUARRIES = [
  { x: MOCHE_CLAY_AT.x - mocheLength(14), z: MOCHE_CLAY_AT.z - mocheLength(6) },
  { x: MOCHE_CLAY_AT.x + mocheLength(12), z: MOCHE_CLAY_AT.z + mocheLength(10) },
  { x: MOCHE_CLAY_AT.x + mocheLength(1), z: MOCHE_CLAY_AT.z + mocheLength(20) },
] as const;
const MOCHE_FRONTIER_AT = world(MOCHE_FRONTIER);
const MOCHE_PUESTO_AT = world(MOCHE_PUESTO);
const MOCHE_HOUSE_AT = world(MOCHE_HOUSE_ZONE);
const MOCHE_WORKSHOPS_AT = world(MOCHE_WORKSHOPS);
const MOCHE_FERIA_AT = world(MOCHE_FERIA);

// The huacas' monumental project, as at Caral: the Depósito feeds the crew and gives up the turn's
// adobes and timber; the timer pauses (it does not reset) when the store runs short.
const MOCHE_TURN_TIME = 20;
const MOCHE_CREW_FOOD = 1.5;
/** One adobe-making turn at the yard: the crew prepares mud and moulds a batch. */
const MOCHE_MUD_WOOD = 20;
const MOCHE_MUD_TIME = 12;
const MOCHE_FILL_MATERIALS = { stone: 60, wood: 20 } as const;
const MOCHE_TEMPLE_MATERIALS = { stone: 80, wood: 30 } as const;
const MOCHE_SOL_BODY_MATERIALS = { stone: 60, wood: 20 } as const;
const MOCHE_SOL_SUMMIT_MATERIALS = { stone: 80, wood: 30 } as const;
const MOCHE_RENOVATION_MATERIALS = { stone: 70, wood: 35 } as const;
/** The project's materials, all in the Depósito before the works start. Game quantities, not a volume. */
const MOCHE_WORKS_STOCK = { stone: 160, wood: 80, food: 120 } as const;
/** The El Niño rain (Act II): game seconds the crews have, and what the yard loses if nobody covers it. */
const MOCHE_RAIN_TIME = 130;
// Staggered, so the loss of one is told before the next, and both before the sky clears.
const MOCHE_GATE_DEADLINE = 110;
const MOCHE_YARD_DEADLINE = 120;
const MOCHE_RAIN_LOSS = { stone: -100, wood: -20 } as const;

/** People on foot, 15 % above the model missions' 0.9. */
const MOCHE_FOOT_SPEED = 1.035;

function mocheWorkTurn(materials: { stone?: number; wood?: number }, minUnits = 4) {
  return {
    time: MOCHE_TURN_TIME,
    minUnits,
    consume: { resource: 'food', perSecond: MOCHE_CREW_FOOD, store: BuildingKind.MILL, materials },
  } as const;
}

export const m3MocheRecuay: MissionDef = {
  id: 'm3_moche_recuay',
  title: 'La Ciudad de las Huacas',
  subtitle: 'Moche · c. 100–800 d.C.',
  history:
    'En el valle bajo del río Moche, en la costa norte, una comunidad crece entre campos irrigados, talleres y las Huacas del Sol y de la Luna. El agua del río se reparte por canales; el barro del valle se vuelve adobe; y el adobe levanta los templos.\n' +
    'Vive cuatro momentos: el reparto del agua, las lluvias de El Niño sobre la obra, la ciudad de los talleres y la ruta de la sierra.',
  victory:
    'El centro de las Huacas de Moche alcanza su apogeo: el valle irrigado, los talleres y los templos sostenidos por el trabajo comunal. Hacia 800–850 d.C. el centro de las Huacas de Moche pierde su poder y se abandona; las causas se debaten y el juego no las reduce a una sola.',
  defeat: 'El valle no logra sostener su comunidad ni sus templos.',
  period: HistoricalPeriod.EARLY_INTERMEDIATE,
  tutorial: true,
  modelMission: true,
  narrator: 'Voz de los valles moche',
  introStyle: 'cinema',
  intro: [
    {
      kicker: 'VALLE DE MOCHE · c. 100–800 d.C.',
      title: 'El valle de las huacas',
      text: 'El río Moche baja de los Andes, cruza el desierto costero y llega al mar. Con canales, el agua convierte la arena en campos; con barro, el valle levanta sus templos.',
      seconds: 12,
      source: 'docs/historia/campanas/moche_recuay.md',
      image: 'media/moche/cine-huacas.webp',
      motion: 'push',
    },
    {
      kicker: 'ENTRE EL DESIERTO Y EL RÍO',
      title: 'Un valle que hay que repartir',
      text: 'La Huaca del Sol y la Huaca de la Luna se alzan a los pies del Cerro Blanco. Entre ellas crece el núcleo urbano de talleres y conjuntos: el centro que organiza el agua, la producción y el poder.',
      seconds: 13,
      source: 'docs/historia/campanas/moche_recuay.md',
      map: {
        view: { x: 60, z: 30, size: 260 },
        marks: [
          { x: world(MOCHE_SITE_FOCUS).x, z: world(MOCHE_SITE_FOCUS).z, label: 'Huacas', side: 'place' },
          { x: world(MOCHE_RIVER_LABEL).x, z: world(MOCHE_RIVER_LABEL).z, label: 'Río Moche', side: 'place' },
          { x: world(MOCHE_CLAY).x, z: world(MOCHE_CLAY).z, label: 'Arcilla', side: 'place' },
          { x: world(MOCHE_BASE).x, z: world(MOCHE_BASE).z + 8, label: 'Comunidad', side: 'player', delay: 0.6 },
        ],
        routes: [
          {
            side: 'player',
            label: 'Canal',
            dashed: true,
            points: MOCHE_CANAL_PATH.map((p) => world(p)),
            delay: 1.4,
          },
          {
            side: 'player',
            label: 'Adobes',
            points: [world(MOCHE_CLAY), MOCHE_CITY_ANCHOR],
            delay: 3.2,
          },
        ],
      },
    },
    {
      kicker: 'TU MANDO',
      title: 'Del barro al templo',
      text: 'Decide a quién llega primero el agua, protege los adobes cuando el cielo se cierre y abre los talleres en el orden que quieras: lo que salga de ellos irá contigo a la ruta de la sierra.',
      seconds: 15,
      source: 'docs/historia/campanas/moche_recuay.md',
      image: 'media/moche/cine-plaza.webp',
      motion: 'pan-right',
    },
  ],
  epilogueImage: 'media/moche/intro-epilogo.webp',
  playerCiv: CivId.MOCHE,
  enemyCiv: CivId.RECUAY,
  region: 'north_coast',
  map: { seed: 400, type: 'coast', size: MOCHE_MAP_SIZE },
  // 320 m / (2.4 m/s × 0.9) ≈ 2:28, the model-mission crossing band (pattern §3).
  unitSpeedScale: 0.9,
  // At the campaign pace (×1.5) people on foot cover 3.7–3.9 m a second, a brisk walk, and the scout 6: Age of Empires IV
  // moves its villager at 1.125 tiles/s and its mounted scout at 1.625, and ours outran it on foot. A loaded
  // worker keeps the 0.9 walk.
  unitSpeedByKind: {
    [UnitKind.WORKER]: MOCHE_FOOT_SPEED,
    [UnitKind.SOLDIER]: MOCHE_FOOT_SPEED,
    [UnitKind.MOCHE_WARRIOR]: MOCHE_FOOT_SPEED,
    [UnitKind.RECUAY_WARRIOR]: MOCHE_FOOT_SPEED,
    [UnitKind.MUSKETEER]: MOCHE_FOOT_SPEED,
    [UnitKind.SCOUT]: 0.71,
  },
  loadedPace: 0.9 / MOCHE_FOOT_SPEED,
  // Extra hands shorten the works: spare workers are worth training.
  crewSpeed: true,
  layout: {
    labels: [
      { text: 'Valle de Moche', ...MOCHE_BASE, kind: 'settlement' },
      { text: 'Huacas del Sol y de la Luna', ...MOCHE_SITE_FOCUS, kind: 'region' },
      { text: 'Río Moche', ...MOCHE_RIVER_LABEL, kind: 'water' },
      { text: 'Cerro Blanco', ...MOCHE_CERRO_BLANCO, kind: 'region' },
      { text: 'Tendal de adobes', ...MOCHE_TENDAL, kind: 'region' },
      { text: 'Cantera de arcilla', ...MOCHE_CLAY, kind: 'region' },
      { text: 'Ruta de la sierra (hacia Áncash)', x: MOCHE_ENEMY_ANCHOR.x, z: MOCHE_ENEMY_ANCHOR.z, kind: 'region' },
    ],
    base: { ...MOCHE_BASE },
    // The Recuay camp sits on the sierra route; it only matters once Act IV takes the road.
    enemyBase: { x: MOCHE_ENEMY_ANCHOR.x, z: MOCHE_ENEMY_ANCHOR.z },
    site: {
      id: 'moche_site',
      y: 6,
      focus: { ...MOCHE_SITE_FOCUS },
      keepout: [{ ...MOCHE_SITE_FOCUS, rx: 0.2, rz: 0.19 }],
      // The residential sector the city's families raise inside the archaeological keepout.
      houseZones: [{ ...MOCHE_HOUSE_ZONE }],
      // The workshop quarter's plots: only their own building may rise there.
      reservedPlots: [...MOCHE_WORKSHOP_PLOTS],
      // The Templo Viejo stands in use; the acts raise the fill, the Templo Nuevo (east), the Sol and the
      // renovation.
      phase: 'old_temple',
    },
    canal: {
      name: 'Canal del valle de Moche',
      ...MOCHE_CANAL,
      length: mocheLength(36),
      yaw: 0.08,
      // From the river intake past the huacas' west side into the fields.
      path: MOCHE_CANAL_PATH.map((p) => ({ x: p.x, z: p.z })),
      width: 2.4,
      irrigationReach: mocheLength(14),
      initiallyOpen: false,
      irrigation: true,
      heritageId: 'moche_canal',
      lockedHint: 'Primero abre la compuerta principal del canal; después las acequias reparten el agua.',
      // The river carries water for four fully watered plots: more fields than that share it.
      capacity: 4,
      branches: [
        {
          name: 'Acequia de la comunidad',
          path: MOCHE_ACEQUIA_COMUNIDAD.map((p) => ({ x: p.x, z: p.z })),
          width: 1.8,
          irrigationReach: mocheLength(14),
          lockedUntilObjective: ['a1_turno_comunidad', 'a3_acequia_comunidad'],
          lockedHint: 'El río no da para dos acequias todavía: esta esperará al Acto III.',
        },
        {
          name: 'Acequia de la ciudad',
          path: MOCHE_ACEQUIA_CIUDAD.map((p) => ({ x: p.x, z: p.z })),
          width: 1.8,
          irrigationReach: mocheLength(16),
          lockedUntilObjective: ['a1_turno_ciudad', 'a3_acequia_ciudad'],
          lockedHint: 'El río no da para dos acequias todavía: esta esperará al Acto III.',
        },
      ],
    },
    // The clay bank the adobe crews dig: drawn larger than the scattered stone so it reads from afar.
    quarries: MOCHE_CLAY_QUARRIES.map((q) => ({
      ...fraction(q),
      amount: 350,
      scale: 1.8,
    })),
    terrain: {
      flats: [
        { name: 'Valle de Moche', ...MOCHE_BASE, rx: 0.18, rz: 0.14 },
        { name: 'Huacas de Moche', ...MOCHE_SITE_FOCUS, rx: 0.2, rz: 0.17 },
        { name: 'Ruta de la sierra', x: MOCHE_ENEMY_ANCHOR.x, z: MOCHE_ENEMY_ANCHOR.z, rx: 0.1, rz: 0.08 },
      ],
    },
    // The highland piece marks the route to the sierra, not a Recuay occupation of the valley.
    decor: { model: 'recuay_pashash', at: 'enemy', dx: mocheLength(10), dz: 0, scale: 1.05 },
  },
  mapOverrides: {
    // The Moche river is carved in the authored heightfield, not by the procedural generator.
    terrain: { terraceChance: 0.08, riverCount: 0 },
    climate: { aridity: 0.78, moisture: 0.28 },
    // The valley's dry forest of algarrobo with riverside willows (Pulgar Vidal 1987, Chala/Yunga): the two
    // species the coastal kit draws, instead of the profile's generic broadleaf.
    // Ground cover as in Caral: grass tufts as blade cards and the coastal shrubs (chilca, pájaro bobo) from
    // the Blender kit; both grow on the north coast's irrigated valleys and river banks.
    vegetation: { density: 0.24, variants: { broad: 0, algarrobo: 0.7, sauce: 0.3 }, coverStyle: 'caral' },
    // The food shrubs are pacae, a fruit the Moche dossier documents, not the generic red-berry bush.
    berryShrub: 'pacae',
    // The adobes come from clay banks (the stone slot, `well` nodes), not from stone quarries: plenty of
    // scattered clay and only a few silver mines, which the workshops need but the huacas never do.
    resources: { tree: 0.45, mine: 0.25, well: 0.9, hunt: 0.25, scatter: 0.55 },
    culturalLandscape: null,
    // A light sand tint: the desert plain stays pale and the irrigated plots keep their green.
    groundTint: '#e2cc9a',
  },
  atmosphere: { fogDensity: 0.0018, sunWarmth: 1.05, skyTint: '#e2d8c6' },
  timeOfDay: 'dusk',
  // Mid-afternoon sun from the west (~40°), not the preset dusk (~11°): at 0.28 the flat pampa took a fifth of
  // the direct light and half the frame read near black. The warm sky and the side shadows stay.
  timeOfDayValue: 0.38,
  startingEra: Era.REGIONAL_STATES,
  // No stone: the adobes have to be made. A little silver is a workshop material (the smelter and the
  // market cost some), never the exchange currency: the exchange is a basket of goods.
  startingResources: { food: 500, wood: 400, silver: 320, stone: 0 },
  start: {
    enemyOpeningUnits: false,
    // A community that builds, not an army: the opening crew (four workers and the scout that finds the canal
    // intake) plus two more hands, so the water, the plots and the wood can go at once. The first escort comes
    // with the caravan's call for help; the workshops and the Casa del guerrero give the rest.
    units: [{ kind: UnitKind.WORKER, dx: 5, dz: 5, count: 2 }],
  },
  // The Recuay camp on the sierra route, beyond the frontier the player opens in Act IV.
  mark: [{ tag: 'campamento_recuay', kind: BuildingKind.CENTER, owner: 1 }],
  // A camp under pressure, not a skirmish player: no peasant economy behind the waves. Its own attacks
  // stay off: the bands on the sierra road are the only combat, and they fight for the route, never for the huacas.
  enemy: { active: true, difficulty: 'normal', aggression: 0.6, economy: false, attacks: false },
  // The dossier lists Moche warriors and honderos: the bow is not part of this roster.
  allowedUnits: [
    UnitKind.WORKER,
    UnitKind.CARAVAN,
    UnitKind.SOLDIER,
    UnitKind.MOCHE_WARRIOR,
    UnitKind.MUSKETEER,
    UnitKind.SCOUT,
  ],
  // Only what the acts use. No walls, gates, towers or fortress: the Recuay bands never come to the valley
  // floor, the player goes up to the route. No Casa de los ancestros: no objective gives it a role.
  allowedBuildings: [
    BuildingKind.CENTER,
    BuildingKind.HOUSE,
    BuildingKind.FARM,
    BuildingKind.MILL,
    BuildingKind.SAWMILL,
    BuildingKind.SMELTER,
    BuildingKind.BARRACKS,
    BuildingKind.ARSENAL,
    BuildingKind.MARKET,
  ],
  // The valley develops act by act: houses, chacras and the Depósito from the start; the workshops when the
  // city's craft quarter opens (Act III), all three at once so the player picks the order; the warrior house with
  // the caravan's call for help (Act II), so a lost escort can be raised again; the exchange plaza in Act IV.
  buildingUnlocks: {
    [BuildingKind.SMELTER]: 'a3_taller_ceramica',
    [BuildingKind.SAWMILL]: 'a3_taller_textil',
    [BuildingKind.ARSENAL]: 'a3_taller_metal',
    [BuildingKind.BARRACKS]: 'a2_rescate',
    [BuildingKind.MARKET]: 'a4_feria',
  },
  // The canal gate is the irrigation mechanic; the generic «Canal de Regadío» tech would duplicate it.
  // No generic loom bonus: it is learnt in the Casa de los ancestros, which this mission does not build.
  // Only the workshop's own metallurgy: the generic «Metalurgia de la Plata» (+10 % armour) would be researched in
  // the pottery workshop, the SMELTER slot here, and Moche warriors wore no metal armour.
  allowedTechs: ['moche_metallurgy'],
  // The Depósito is the works' store: it takes food, wood and adobes (the stone slot). The exchange plaza
  // takes the basket's goods.
  buildingDropTypes: {
    [BuildingKind.MILL]: ['food', 'wood', 'stone'],
    [BuildingKind.CENTER]: ['food', 'wood'],
    [BuildingKind.MARKET]: ['food', 'wood', 'stone'],
    // The ceramic workshop takes the clay and firewood it works; the textile one takes fibre; the metal one
    // its ore and charcoal. Cotton fibre is the engine's plant-fibre slot (`wood`), as in Caral: the game has
    // no separate fibre resource and the Moche dossier documents cotton at the loom
    // (docs/historia/campanas/moche_recuay.md).
    [BuildingKind.SMELTER]: ['stone', 'wood'],
    [BuildingKind.SAWMILL]: ['wood'],
  },
  buildingNames: {
    [BuildingKind.ARSENAL]: 'Taller metalúrgico',
    [BuildingKind.SMELTER]: 'Taller de cerámica',
    [BuildingKind.SAWMILL]: 'Taller textil',
    [BuildingKind.MARKET]: 'Plaza de intercambio',
    [BuildingKind.MILL]: 'Depósito',
    [BuildingKind.BARRACKS]: 'Casa del guerrero',
  },
  // The exchange plaza is an open Moche court with ramadas, not the shared Andean market box.
  buildingModels: { [BuildingKind.MARKET]: { type: 'market_moche', scale: 1 } },
  // The huacas are adobe: the stone slot is the clay bank, so the HUD and the node tooltip say so.
  // The silver slot is ore for the metal workshop (copper, silver and gold were all worked), never a coin.
  resourceNames: { stone: 'Arcilla', silver: 'Mineral' },
  resourceIcons: { stone: '🧱', silver: '⛏️' },
  // The workshops' finished goods. They are not resources: each one is the completed work turn that made it
  // (`yields`), and the exchange basket only checks that all three exist. No second inventory is stored.
  goodNames: { ceramica: 'cerámica', textil: 'textil', metal: 'pieza de metal' },
  objectives: [
    // --- Act I: the valley and its water ---
    {
      id: 'a1_explorar',
      kind: 'reach',
      pos: { ref: 'canal', dx: 0, dz: 0 },
      radius: mocheLength(22),
      title: 'Acto I · Sigue el río y encuentra la toma del canal',
    },
    {
      id: 'obj_canal',
      kind: 'canal_open',
      title: 'Acto I · Abre la compuerta del canal de Moche',
    },
    // The river is low and only one acequia can run: whoever drinks first pays the player back, the other
    // sector waits until Act III (`t_turno_*` closes the road not taken).
    {
      id: 'a1_turno_comunidad',
      kind: 'canal_open',
      branch: 0,
      // The branch's intake, where its gate opens off the main canal.
      pos: objectiveAt(MOCHE_ACEQUIA_COMUNIDAD[0]),
      radius: mocheLength(10),
      group: 'a1_turno',
      hidden: true,
      requires: 'obj_canal',
      title: 'Acto I · Da el primer turno de agua a la comunidad: dos familias se suman al trabajo',
    },
    {
      id: 'a1_turno_ciudad',
      kind: 'canal_open',
      branch: 1,
      // The branch's intake, where its gate opens off the main canal.
      pos: objectiveAt(MOCHE_ACEQUIA_CIUDAD[0]),
      radius: mocheLength(10),
      group: 'a1_turno',
      hidden: true,
      requires: 'obj_canal',
      title: 'Acto I · Da el primer turno de agua a los adoberos: tendrás 100 de arcilla ya extraída',
    },
    {
      id: 'a1_campos_comunidad',
      kind: 'build',
      buildingKind: BuildingKind.FARM,
      count: 3,
      // On the branch that carries the water: the ring is the acequia's reach.
      pos: objectiveAt(MOCHE_BRANCH_COMUNIDAD),
      radius: mocheLength(14),
      group: 'a1_campos',
      hidden: true,
      title: 'Acto I · Siembra tres chacras regadas junto a la acequia de la comunidad',
    },
    {
      id: 'a1_campos_ciudad',
      kind: 'build',
      buildingKind: BuildingKind.FARM,
      count: 3,
      // On the branch that carries the water: the ring is the acequia's reach.
      pos: objectiveAt(MOCHE_BRANCH_CIUDAD),
      radius: mocheLength(16),
      group: 'a1_campos',
      hidden: true,
      title: 'Acto I · Siembra tres chacras regadas junto a la acequia de los adoberos',
    },
    {
      id: 'a1_deposito',
      kind: 'build',
      buildingKind: BuildingKind.MILL,
      count: 1,
      hidden: true,
      requires: 'a1_campos_comunidad',
      title: 'Acto I · Construye un Depósito para guardar la cosecha y los adobes',
    },
    // --- Act II: the adobe makers and the rain ---
    {
      // The mission's first fight, beside the works and not after them; listed first so the panel and the
      // ground ring point at it. As in Act IV, the player goes up to it.
      id: 'a2_rescate',
      kind: 'reach',
      pos: objectiveAt(MOCHE_RESCATE),
      radius: mocheLength(16),
      unitKind: UnitKind.SOLDIER,
      clearEnemies: true,
      hidden: true,
      requires: 'a1_deposito',
      title: 'Acto II · Sube con la escolta y libera la caravana detenida en la ruta de la sierra',
    },
    {
      id: 'a2_arcilla',
      kind: 'gather',
      resource: 'stone',
      count: 100,
      pos: { dx: MOCHE_CLAY_AT.x, dz: MOCHE_CLAY_AT.z },
      radius: MOCHE_CLAY_RADIUS,
      hidden: true,
      requires: 'a1_deposito',
      title: 'Acto II · Extrae 100 de arcilla y tierra de la cantera marcada',
    },
    {
      id: 'a2_barro',
      kind: 'hold',
      pos: { dx: MOCHE_CLAY_AT.x, dz: MOCHE_CLAY_AT.z },
      radius: MOCHE_CLAY_RADIUS,
      time: MOCHE_MUD_TIME,
      unitKind: UnitKind.WORKER,
      minUnits: 2,
      consume: { resource: 'wood', perSecond: MOCHE_MUD_WOOD / MOCHE_MUD_TIME },
      hidden: true,
      requires: 'a2_arcilla',
      title: 'Acto II · Prepara el barro y moldea la primera tanda de adobes junto a la cantera',
    },
    {
      id: 'a2_acopio',
      kind: 'gather',
      stockpile: MOCHE_WORKS_STOCK,
      pos: { dx: MOCHE_CLAY_AT.x, dz: MOCHE_CLAY_AT.z },
      radius: MOCHE_CLAY_RADIUS,
      hidden: true,
      requires: 'a2_barro',
      title: 'Acto II · Reúne adobes, madera y comida en el Depósito para la obra de la Luna',
    },
    {
      // The storm's clock. Its end clears the sky and settles what was saved and what was lost.
      id: 'a2_lluvia',
      kind: 'wait',
      time: MOCHE_RAIN_TIME,
      hidden: true,
      requires: 'a2_acopio',
      title: 'Acto II · Las lluvias de El Niño',
    },
    {
      id: 'a2_tendal',
      kind: 'hold',
      pos: objectiveAt(MOCHE_TENDAL),
      radius: mocheLength(14),
      time: 10,
      unitKind: UnitKind.WORKER,
      minUnits: 4,
      deadline: MOCHE_YARD_DEADLINE,
      // Missing it costs adobes, not the mission.
      optional: true,
      hidden: true,
      requires: 'a2_acopio',
      title: 'Acto II · Cubre con esteras los adobes del tendal antes de que la lluvia los deshaga',
    },
    {
      id: 'a2_compuerta',
      kind: 'canal_closed',
      pos: { ref: 'canal', dx: 0, dz: 0 },
      radius: mocheLength(10),
      deadline: MOCHE_GATE_DEADLINE,
      optional: true,
      hidden: true,
      requires: 'a2_acopio',
      title: 'Acto II · Cierra la compuerta del canal antes de que la crecida arrase las chacras',
    },
    {
      id: 'a2_luna_relleno',
      kind: 'hold',
      pos: { dx: MOCHE_LUNA_WORKS.x, dz: MOCHE_LUNA_WORKS.z },
      radius: mocheLength(16),
      ...mocheWorkTurn(MOCHE_FILL_MATERIALS),
      unitKind: UnitKind.WORKER,
      requires: 'a2_lluvia',
      hidden: true,
      awaitsCall: true,
      startsAt: { heritageId: 'moche_huaca_luna', label: '🏗️ Iniciar construcción' },
      raisesPhase: 'new_temple_fill',
      title: 'Acto II · Inicia la obra en la Huaca de la Luna: rellena el Templo Viejo con una cuadrilla',
    },
    {
      // Shut against the flood, the canal has to run again: a gate left open meets this at once.
      id: 'a2_reabrir',
      kind: 'canal_open',
      hidden: true,
      requires: 'a2_luna_relleno',
      title: 'Acto II · Vuelve a abrir la compuerta: las chacras necesitan el agua',
    },
    {
      id: 'a2_luna_nuevo',
      kind: 'hold',
      pos: { dx: MOCHE_LUNA_WORKS.x, dz: MOCHE_LUNA_WORKS.z },
      radius: mocheLength(16),
      ...mocheWorkTurn(MOCHE_TEMPLE_MATERIALS, 5),
      unitKind: UnitKind.WORKER,
      hidden: true,
      requires: 'a2_reabrir',
      raisesPhase: 'new_temple',
      title: 'Acto II · Levanta el Templo Nuevo al este del Viejo, con sus frisos',
    },
    {
      id: 'a2_recorrido',
      kind: 'inspect',
      heritageIds: ['moche_adobes', 'moche_nucleo_urbano'],
      optional: true,
      hidden: true,
      requires: 'a1_deposito',
      title: 'Acto II · Recorre el tendal de adobes marcados y el núcleo urbano',
    },
    // --- Act III: the city of the huacas ---
    {
      id: 'a3_viviendas',
      kind: 'build',
      buildingKind: BuildingKind.HOUSE,
      count: 4,
      newOnly: true,
      pos: { dx: MOCHE_HOUSE_AT.x, dz: MOCHE_HOUSE_AT.z },
      radius: mocheLength(34),
      hidden: true,
      requires: 'a2_luna_nuevo',
      title: 'Acto III · Levanta 4 viviendas en el sector residencial de la ciudad',
    },
    {
      id: 'a3_sol_cuerpo',
      kind: 'hold',
      pos: { dx: MOCHE_SOL_WORKS.x, dz: MOCHE_SOL_WORKS.z },
      radius: mocheLength(18),
      ...mocheWorkTurn(MOCHE_SOL_BODY_MATERIALS),
      unitKind: UnitKind.WORKER,
      hidden: true,
      requires: 'a2_luna_nuevo',
      awaitsCall: true,
      startsAt: { heritageId: 'moche_huaca_sol', label: '🏗️ Iniciar construcción' },
      raisesPhase: 'sol_first',
      title: 'Acto III · Amplía la Huaca del Sol con su primer cuerpo y rampa',
    },
    // Three workshops, in the player's order: each one gives something the sierra road will ask for.
    {
      id: 'a3_taller_ceramica',
      kind: 'build',
      buildingKind: BuildingKind.SMELTER,
      count: 1,
      pos: { dx: MOCHE_WORKSHOPS_AT.x, dz: MOCHE_WORKSHOPS_AT.z },
      radius: mocheLength(40),
      hidden: true,
      requires: 'a2_luna_nuevo',
      title: 'Acto III · Abre el taller de cerámica: sus tinajas guardan 150 de comida más',
    },
    {
      id: 'a3_ceramica_lote',
      kind: 'hold',
      time: 15,
      // The turn is worked from the ceramic workshop's own panel, not a crew ring: the workshop is
      // both the workplace and the store (clay and firewood become pottery).
      awaitsCall: true,
      workAt: { buildingKind: BuildingKind.SMELTER, label: 'Hornear hornada de cerámica', icon: '🏺' },
      consume: { resource: 'food', perSecond: 1, store: BuildingKind.SMELTER, materials: { stone: 40, wood: 20 } },
      yields: { good: 'ceramica' },
      hidden: true,
      requires: 'a3_taller_ceramica',
      title: 'Acto III · Hornea una hornada de cerámica con arcilla y leña',
    },
    {
      id: 'a3_taller_textil',
      kind: 'build',
      buildingKind: BuildingKind.SAWMILL,
      count: 1,
      pos: { dx: MOCHE_WORKSHOPS_AT.x, dz: MOCHE_WORKSHOPS_AT.z },
      radius: mocheLength(40),
      hidden: true,
      requires: 'a2_luna_nuevo',
      title: 'Acto III · Abre el taller textil: teje las hondas de tres honderos',
    },
    {
      id: 'a3_textil_lote',
      kind: 'hold',
      time: 12,
      // Worked from the textile workshop's panel, as the ceramic batch is from the potters'.
      awaitsCall: true,
      workAt: { buildingKind: BuildingKind.SAWMILL, label: 'Tejer pieza textil', icon: '🧵' },
      // The loom works cotton: the engine has one plant-fibre slot (`wood`), the same abstraction Caral
      // uses for its cotton nets. The product is a named good, not a resource.
      consume: { resource: 'food', perSecond: 1, store: BuildingKind.SAWMILL, materials: { wood: 40 } },
      yields: { good: 'textil' },
      hidden: true,
      requires: 'a3_taller_textil',
      title: 'Acto III · Teje una pieza textil con fibra de algodón',
    },
    {
      id: 'a3_taller_metal',
      kind: 'build',
      buildingKind: BuildingKind.ARSENAL,
      count: 1,
      pos: { dx: MOCHE_WORKSHOPS_AT.x, dz: MOCHE_WORKSHOPS_AT.z },
      radius: mocheLength(40),
      hidden: true,
      requires: 'a2_luna_nuevo',
      title: 'Acto III · Abre el taller metalúrgico: arma a dos guerreros moche',
    },
    {
      id: 'a3_metal_lote',
      kind: 'hold',
      time: 18,
      // Silver is the metal; wood stands for the charcoal. Clay is not the ore a smith works, even
      // where this mission's stone slot is named Arcilla.
      consume: { resource: 'food', perSecond: 1, store: BuildingKind.ARSENAL, materials: { silver: 30, wood: 20 } },
      awaitsCall: true,
      workAt: { buildingKind: BuildingKind.ARSENAL, label: 'Forjar pieza de metal', icon: '🔨' },
      yields: { good: 'metal' },
      hidden: true,
      requires: 'a3_taller_metal',
      title: 'Acto III · Forja una pieza de metal con mineral y carbón en el taller metalúrgico',
    },
    {
      id: 'a3_metalurgia',
      kind: 'research',
      tech: 'moche_metallurgy',
      optional: true,
      hidden: true,
      requires: 'a3_metal_lote',
      title: 'Acto III · Aprende la metalurgia moche en el Taller metalúrgico: tus guerreros golpean más fuerte',
    },
    // The sector that waited in Act I gets its turn: only one of each pair ever opens.
    {
      id: 'a3_acequia_ciudad',
      kind: 'canal_open',
      branch: 1,
      pos: objectiveAt(MOCHE_ACEQUIA_CIUDAD[0]),
      radius: mocheLength(10),
      group: 'a3_acequia',
      hidden: true,
      requires: 'a2_luna_nuevo',
      title: 'Acto III · Amplía la red: abre la acequia de la ciudad, que esperaba su turno',
    },
    {
      id: 'a3_acequia_comunidad',
      kind: 'canal_open',
      branch: 0,
      pos: objectiveAt(MOCHE_ACEQUIA_COMUNIDAD[0]),
      radius: mocheLength(10),
      group: 'a3_acequia',
      hidden: true,
      requires: 'a2_luna_nuevo',
      title: 'Acto III · Amplía la red: abre la acequia de la comunidad, que esperaba su turno',
    },
    {
      id: 'a3_campos_ciudad',
      kind: 'build',
      buildingKind: BuildingKind.FARM,
      count: 2,
      newOnly: true,
      // On the branch that carries the water: the ring is the acequia's reach.
      pos: objectiveAt(MOCHE_BRANCH_CIUDAD),
      radius: mocheLength(16),
      group: 'a3_campos',
      hidden: true,
      title: 'Acto III · Siembra dos chacras más junto a la nueva acequia',
    },
    {
      id: 'a3_campos_comunidad',
      kind: 'build',
      buildingKind: BuildingKind.FARM,
      count: 2,
      newOnly: true,
      // On the branch that carries the water: the ring is the acequia's reach.
      pos: objectiveAt(MOCHE_BRANCH_COMUNIDAD),
      radius: mocheLength(14),
      group: 'a3_campos',
      hidden: true,
      title: 'Acto III · Siembra dos chacras más junto a la nueva acequia',
    },
    {
      id: 'a3_sol_cumbre',
      kind: 'hold',
      pos: { dx: MOCHE_SOL_WORKS.x, dz: MOCHE_SOL_WORKS.z },
      radius: mocheLength(18),
      ...mocheWorkTurn(MOCHE_SOL_SUMMIT_MATERIALS, 5),
      unitKind: UnitKind.WORKER,
      hidden: true,
      requires: 'a3_sol_cuerpo',
      // The city's crafts and its watered fields gate the summit, not a list of buildings.
      requiresAll: ['a3_viviendas', 'a3_ceramica_lote', 'a3_textil_lote', 'a3_metal_lote', 'a3_campos_ciudad'],
      awaitsCall: true,
      startsAt: { heritageId: 'moche_huaca_sol', label: '🏗️ Ampliar la cima' },
      raisesPhase: 'sol_second',
      title: 'Acto III · Corona la Huaca del Sol: nueva plataforma y cima con la ciudad en pie',
    },
    // --- Act IV: the sierra road ---
    {
      id: 'a4_feria',
      kind: 'build',
      buildingKind: BuildingKind.MARKET,
      count: 1,
      pos: { dx: MOCHE_FERIA_AT.x, dz: MOCHE_FERIA_AT.z },
      radius: mocheLength(34),
      hidden: true,
      requires: 'a3_sol_cumbre',
      title: 'Acto IV · Abre la Plaza de intercambio junto al núcleo urbano',
    },
    {
      id: 'a4_entregar_bienes',
      kind: 'deliver',
      // The workshops' basket, not a resource: the hand-over checks that each batch really exists.
      goods: { ceramica: 1, textil: 1, metal: 1 },
      count: 1,
      heritageId: 'moche_nucleo_urbano',
      // The hand-over happens at the urban core's card; the ring is not drawn for a deliver, but
      // the point documents where the carrier must stand.
      pos: { dx: MOCHE_URBAN_CORE.x, dz: MOCHE_URBAN_CORE.z },
      hidden: true,
      requires: 'a4_feria',
      requiresAll: ['a3_ceramica_lote', 'a3_textil_lote', 'a3_metal_lote'],
      title: 'Acto IV · Reúne en el núcleo urbano la canasta de la caravana: cerámica, textil y pieza de metal',
    },
    {
      id: 'a4_casa_guerrero',
      kind: 'build',
      buildingKind: BuildingKind.BARRACKS,
      count: 1,
      hidden: true,
      requires: 'a3_sol_cumbre',
      title: 'Acto IV · Levanta la Casa del guerrero y forma la escolta de la caravana',
    },
    {
      // The player goes up to the frontier: Recuay is never sent against the huacas.
      id: 'a4_frontera',
      kind: 'hold',
      pos: { dx: MOCHE_FRONTIER_AT.x, dz: MOCHE_FRONTIER_AT.z },
      radius: mocheLength(16),
      time: 3,
      unitKind: UnitKind.SOLDIER,
      minUnits: 4,
      hidden: true,
      requires: 'a4_casa_guerrero',
      title: 'Acto IV · Sube a la ruta de la sierra con cuatro guerreros o más',
    },
    {
      id: 'a4_ruta',
      kind: 'hold',
      pos: { dx: MOCHE_FRONTIER_AT.x, dz: MOCHE_FRONTIER_AT.z },
      radius: mocheLength(18),
      time: 8,
      unitKind: UnitKind.SOLDIER,
      minUnits: 2,
      clearEnemies: true,
      hidden: true,
      requires: 'a4_frontera',
      title: 'Acto IV · Rompe a la partida recuay y despeja la ruta',
    },
    {
      id: 'a4_puesto_sierra',
      kind: 'build',
      buildingKind: BuildingKind.MARKET,
      count: 1,
      // A new post on the route, not the plaza's market counted twice.
      newOnly: true,
      pos: { dx: MOCHE_PUESTO_AT.x, dz: MOCHE_PUESTO_AT.z },
      radius: mocheLength(24),
      hidden: true,
      requires: 'a4_ruta',
      title: 'Acto IV · Construye en la ruta despejada una segunda Plaza de intercambio: el puesto de trueque',
    },
    {
      id: 'a4_defensa',
      kind: 'hold',
      pos: { dx: MOCHE_PUESTO_AT.x, dz: MOCHE_PUESTO_AT.z },
      radius: mocheLength(22),
      time: 12,
      unitKind: UnitKind.SOLDIER,
      minUnits: 2,
      clearEnemies: true,
      hidden: true,
      requires: 'a4_puesto_sierra',
      title: 'Acto IV · Defiende el puesto: una partida baja de frente y otra rodea por la quebrada',
    },
    {
      id: 'a4_llevar_comida',
      kind: 'supply',
      pos: { dx: MOCHE_PUESTO_AT.x, dz: MOCHE_PUESTO_AT.z },
      radius: mocheLength(24),
      count: 1,
      resource: 'food',
      amount: 40,
      from: { dx: MOCHE_FERIA_AT.x, dz: MOCHE_FERIA_AT.z },
      fromRadius: mocheLength(34),
      hidden: true,
      requires: 'a4_defensa',
      requiresAll: ['a4_feria', 'a4_entregar_bienes'],
      title: 'Acto IV · Lleva la canasta y los víveres de la Plaza al puesto de trueque con una caravana',
    },
    {
      id: 'a4_renovacion',
      kind: 'hold',
      pos: { dx: MOCHE_CITY_ANCHOR.x, dz: MOCHE_CITY_ANCHOR.z },
      radius: mocheLength(18),
      ...mocheWorkTurn(MOCHE_RENOVATION_MATERIALS, 5),
      unitKind: UnitKind.WORKER,
      // Hidden from the opening briefing only: `awaitsCall` still lists it once the caravan is back.
      hidden: true,
      requires: 'a4_llevar_comida',
      awaitsCall: true,
      // The call sits on the Luna's own card: the thin frieze facade proxy is hard to find and click.
      startsAt: { heritageId: 'moche_huaca_luna', label: '🎨 Renovar los frisos' },
      raisesPhase: 'renovation',
      title: 'Acto IV · Renueva los frisos del Templo Nuevo desde la ficha de la Luna, con la comunidad en la plaza',
    },
    {
      id: 'a4_transformacion',
      kind: 'wait',
      time: 12,
      hidden: true,
      requires: 'a4_renovacion',
      title: 'Acto IV · La transformación del valle',
    },
    // --- Optional episode ---
    {
      id: 'bonus_luna',
      kind: 'inspect',
      heritageIds: ['moche_huaca_luna'],
      optional: true,
      title: 'Acto I · Visita la Huaca de la Luna, el templo principal del valle',
    },
  ],
  triggers: [
    // The voices are named by their trade: no Moche or Recuay person is known by name, and none is invented.
    {
      id: 't_dial_0',
      condition: { type: 'time', seconds: 8 },
      effects: [
        {
          type: 'dialogue',
          text: 'El río baja de la sierra y este año viene corto. Busca la toma del canal y abre la compuerta: sin agua no hay chacras.',
        },
      ],
    },
    {
      id: 't_canal',
      condition: { type: 'objective', objectiveId: 'obj_canal', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Repartidor del agua',
          text: 'El agua entra, pero no alcanza para dos acequias. La comunidad la pide para sus familias; los adoberos, para su barro. Decide quién riega primero: el otro sector esperará.',
        },
        { type: 'objective', objectiveId: 'a1_turno_comunidad', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a1_turno_ciudad', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_turno_comunidad',
      condition: { type: 'objective', objectiveId: 'a1_turno_comunidad', state: 'completed' },
      effects: [
        { type: 'objective', objectiveId: 'a1_turno_ciudad', state: 'fail' },
        {
          type: 'reinforce',
          owner: 0,
          units: [{ kind: UnitKind.WORKER, count: 2 }],
          pos: objectiveAt(MOCHE_BRANCH_COMUNIDAD),
          radius: 4,
        },
        {
          type: 'dialogue',
          speaker: 'Repartidor del agua',
          text: 'El agua llega a la comunidad y dos familias se suman a tu trabajo. Los adoberos tendrán que esperar. Siembra tres chacras junto a la acequia.',
        },
        { type: 'objective', objectiveId: 'a1_campos_comunidad', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_turno_ciudad',
      condition: { type: 'objective', objectiveId: 'a1_turno_ciudad', state: 'completed' },
      effects: [
        { type: 'objective', objectiveId: 'a1_turno_comunidad', state: 'fail' },
        { type: 'resources', player: 0, amount: { stone: 100 } },
        {
          type: 'dialogue',
          speaker: 'Repartidor del agua',
          text: 'El agua llega a los adoberos, que ya te guardan arcilla extraída. La comunidad tendrá que esperar. Siembra tres chacras junto a la acequia.',
        },
        { type: 'objective', objectiveId: 'a1_campos_ciudad', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_campos_comunidad',
      condition: { type: 'objective', objectiveId: 'a1_campos_comunidad', state: 'completed' },
      effects: [
        // Water for the mud: the adobe makers set up their yard beside the Luna.
        { type: 'site_phase', phase: 'adobe_yard' },
        {
          type: 'dialogue',
          text: 'Con las chacras regadas hay excedente. Construye un Depósito para guardarlo.',
        },
        { type: 'objective', objectiveId: 'a1_deposito', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_campos_ciudad',
      condition: { type: 'objective', objectiveId: 'a1_campos_ciudad', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'adobe_yard' },
        {
          type: 'dialogue',
          text: 'Con las chacras regadas hay excedente. Construye un Depósito para guardarlo.',
        },
        { type: 'objective', objectiveId: 'a1_deposito', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_deposito',
      condition: { type: 'objective', objectiveId: 'a1_deposito', state: 'completed' },
      effects: [
        {
          type: 'act',
          kicker: 'Acto II · Los constructores de adobe',
          title: 'Del barro al templo',
          image: 'media/moche/intro-huacas.webp',
          text: 'Las huacas se levantan con adobes de barro moldeados y secados al sol. Muchos llevan marcas de fabricante, que suelen leerse como la señal de los grupos que aportaban su trabajo. Extrae arcilla, prepara el barro y reúne los adobes para la obra.',
        },
        { type: 'explore', pos: { dx: MOCHE_CLAY_AT.x, dz: MOCHE_CLAY_AT.z }, radius: 40 },
        {
          type: 'reinforce',
          owner: 0,
          units: [
            { kind: UnitKind.MOCHE_WARRIOR, count: 4 },
            { kind: UnitKind.MUSKETEER, count: 2 },
          ],
          pos: objectiveAt(MOCHE_BASE),
          radius: 5,
        },
        // The band takes its post on the road well before the escort can climb from the community, and waits
        // there: it never comes down to the valley.
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.RECUAY_WARRIOR, count: 3 },
            { kind: UnitKind.MUSKETEER, count: 1 },
          ],
          formation: 'host',
          spawn: objectiveAt(MOCHE_ENEMY_ANCHOR),
          pos: objectiveAt(MOCHE_RESCATE),
          objective: 'position',
          radius: mocheLength(6),
        },
        { type: 'explore', pos: objectiveAt(MOCHE_RESCATE), radius: 18 },
        { type: 'objective', objectiveId: 'a2_rescate', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a2_arcilla', state: 'activate', announce: true },
        {
          type: 'dialogue',
          speaker: 'Guía de caravanas',
          duration: 10,
          text: 'Mi caravana volvía de la sierra con mineral y una partida recuay la tiene detenida en la ruta. Cuatro guerreros y dos honderos se presentan en tu plaza: sube con ellos y ábrenos paso.',
        },
        { type: 'objective', objectiveId: 'a2_recorrido', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_rescate',
      condition: { type: 'objective', objectiveId: 'a2_rescate', state: 'completed' },
      effects: [
        { type: 'resources', player: 0, amount: { silver: 100, food: 100 } },
        {
          type: 'reinforce',
          owner: 0,
          units: [{ kind: UnitKind.WORKER, count: 2 }],
          pos: objectiveAt(MOCHE_FERIA),
          radius: 5,
        },
        {
          type: 'dialogue',
          speaker: 'Guía de caravanas',
          duration: 10,
          text: 'Pasamos gracias a ustedes: aquí queda el mineral, y dos cargadores se suman a la obra. (La escena es del juego: los choques entre moches y recuay están atestiguados más al sur, en Santa y Nepeña.)',
        },
      ],
    },
    {
      id: 't_arcilla',
      condition: { type: 'objective', objectiveId: 'a2_arcilla', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Maestra de los adobes',
          text: 'Ya hay arcilla. Trae dos obreros a la cantera: prepararemos el barro y moldearemos la primera tanda.',
        },
        { type: 'objective', objectiveId: 'a2_barro', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_barro',
      condition: { type: 'objective', objectiveId: 'a2_barro', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Maestra de los adobes',
          text: 'La tanda se seca al sol en el tendal. Reúne adobes, madera y comida: la obra de la Luna pide mucho.',
        },
        { type: 'objective', objectiveId: 'a2_acopio', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_lluvia',
      condition: { type: 'objective', objectiveId: 'a2_acopio', state: 'completed' },
      effects: [
        { type: 'environment', event: 'el_nino' },
        {
          type: 'dialogue',
          speaker: 'Maestra de los adobes',
          duration: 9,
          text: 'El mar viene caliente y el cielo se cierra sobre el desierto. ¡Lluvia! Cuatro obreros al tendal con esteras y uno a la compuerta: si no llegamos, el agua se lleva los adobes y las chacras.',
        },
        { type: 'explore', pos: objectiveAt(MOCHE_TENDAL), radius: 24 },
        { type: 'objective', objectiveId: 'a2_lluvia', state: 'activate' },
        { type: 'objective', objectiveId: 'a2_tendal', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a2_compuerta', state: 'activate', announce: true },
      ],
    },
    {
      // Both saved: nothing is left to decide, so the sky clears without waiting out the clock.
      id: 't_lluvia_vencida',
      condition: { type: 'objective', objectiveId: 'a2_tendal', state: 'completed' },
      requiresAll: ['a2_compuerta'],
      effects: [{ type: 'objective', objectiveId: 'a2_lluvia', state: 'complete' }],
    },
    {
      id: 't_tendal_salvado',
      condition: { type: 'objective', objectiveId: 'a2_tendal', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Maestra de los adobes',
          text: 'Las esteras aguantan. Los adobes están a salvo.',
        },
      ],
    },
    {
      id: 't_tendal_perdido',
      condition: { type: 'objective', objectiveId: 'a2_tendal', state: 'failed' },
      effects: [
        { type: 'resources', player: 0, amount: MOCHE_RAIN_LOSS },
        {
          type: 'dialogue',
          speaker: 'Maestra de los adobes',
          text: 'La lluvia deshizo los adobes sin cubrir: hemos perdido cien de arcilla. Habrá que volver a moldear.',
        },
      ],
    },
    {
      id: 't_compuerta_cerrada',
      condition: { type: 'objective', objectiveId: 'a2_compuerta', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Repartidor del agua',
          text: 'La compuerta está cerrada y la crecida pasa de largo por el río.',
        },
      ],
    },
    {
      id: 't_compuerta_perdida',
      condition: { type: 'objective', objectiveId: 'a2_compuerta', state: 'failed' },
      effects: [
        {
          type: 'flood',
          pos: objectiveAt(MOCHE_CANAL),
          radius: mocheLength(80),
          buildingKind: BuildingKind.FARM,
          count: 2,
        },
        {
          type: 'dialogue',
          speaker: 'Repartidor del agua',
          text: 'La crecida entró por el canal abierto y se llevó dos chacras. Hay que volver a sembrarlas.',
        },
      ],
    },
    {
      id: 't_escampa',
      condition: { type: 'objective', objectiveId: 'a2_lluvia', state: 'completed' },
      effects: [
        { type: 'environment', event: 'clearing' },
        {
          type: 'dialogue',
          speaker: 'Sacerdotisa de la Luna',
          duration: 8,
          text: 'Escampa. El Templo Viejo ha cumplido su tiempo: ciérralo con adobes y levanta uno nuevo al este. Selecciona la Huaca de la Luna y pulsa «Iniciar construcción».',
        },
      ],
    },
    {
      id: 't_relleno',
      condition: { type: 'objective', objectiveId: 'a2_luna_relleno', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'new_temple_fill' },
        {
          type: 'dialogue',
          duration: 8,
          text: 'Tras un episodio de El Niño hacia el 600 d.C., el Templo Viejo se clausuró y el Templo Nuevo se levantó al este. El juego resume en una sola tormenta lo que fueron años de clima adverso.',
        },
        { type: 'objective', objectiveId: 'a2_reabrir', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_reabrir',
      condition: { type: 'objective', objectiveId: 'a2_reabrir', state: 'completed' },
      effects: [{ type: 'objective', objectiveId: 'a2_luna_nuevo', state: 'activate', announce: true }],
    },
    {
      id: 't_templo',
      condition: { type: 'objective', objectiveId: 'a2_luna_nuevo', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'new_temple' },
        {
          type: 'act',
          kicker: 'Acto III · La ciudad de las huacas',
          title: 'La ciudad entre las huacas',
          image: 'media/moche/cine-plaza.webp',
          text: 'Entre las huacas crecen los conjuntos, los talleres y las calles. Abre los tres talleres en el orden que prefieras: la cerámica guarda comida, el telar da honderos y el metal arma guerreros. Mientras tanto, la Huaca del Sol espera su primer cuerpo.',
        },
        { type: 'objective', objectiveId: 'a3_viviendas', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a3_taller_ceramica', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a3_taller_textil', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a3_taller_metal', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_acequia_ciudad',
      condition: { type: 'objective', objectiveId: 'a1_turno_comunidad', state: 'completed' },
      requiresAll: ['a2_luna_nuevo'],
      effects: [{ type: 'objective', objectiveId: 'a3_acequia_ciudad', state: 'activate', announce: true }],
    },
    {
      id: 't_acequia_comunidad',
      condition: { type: 'objective', objectiveId: 'a1_turno_ciudad', state: 'completed' },
      requiresAll: ['a2_luna_nuevo'],
      effects: [{ type: 'objective', objectiveId: 'a3_acequia_comunidad', state: 'activate', announce: true }],
    },
    {
      id: 't_acequia_ciudad_abierta',
      condition: { type: 'objective', objectiveId: 'a3_acequia_ciudad', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Repartidor del agua',
          text: 'Por fin les llega su turno. Siembra dos chacras aquí, pero ojo: todas beben del mismo río, y más campos no siempre son más cosecha.',
        },
        { type: 'objective', objectiveId: 'a3_campos_ciudad', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_acequia_comunidad_abierta',
      condition: { type: 'objective', objectiveId: 'a3_acequia_comunidad', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Repartidor del agua',
          text: 'Por fin les llega su turno. Siembra dos chacras aquí, pero ojo: todas beben del mismo río, y más campos no siempre son más cosecha.',
        },
        { type: 'objective', objectiveId: 'a3_campos_comunidad', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_sol_cuerpo',
      condition: { type: 'objective', objectiveId: 'a3_sol_cuerpo', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'sol_first' },
        {
          type: 'dialogue',
          speaker: 'Maestra de los adobes',
          text: 'La Huaca del Sol tiene ya su primer cuerpo. Con los talleres en marcha, las viviendas en pie y las chacras nuevas podremos coronarla.',
        },
      ],
    },
    {
      id: 't_ceramica',
      condition: { type: 'objective', objectiveId: 'a3_taller_ceramica', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'El taller de cerámica está listo. Selecciónalo y pulsa «Hornear hornada de cerámica» en su panel: consume arcilla y leña.',
        },
      ],
    },
    {
      id: 't_ceramica_lote',
      condition: { type: 'objective', objectiveId: 'a3_ceramica_lote', state: 'completed' },
      effects: [
        // The jars keep more of the harvest; the batch itself is recorded as the ceramic good (`yields`).
        { type: 'resources', player: 0, amount: { food: 150, silver: 60 } },
        {
          type: 'dialogue',
          text: 'Las tinajas nuevas guardan 150 de comida, y parte de la hornada se cambia por mineral. El resto espera en la canasta de la caravana.',
        },
      ],
    },
    {
      id: 't_textil',
      condition: { type: 'objective', objectiveId: 'a3_taller_textil', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'El telar funciona. El algodón llega como fibra vegetal, el recurso madera del depósito. Pulsa «Tejer pieza textil» en el panel del taller.',
        },
      ],
    },
    {
      id: 't_textil_lote',
      condition: { type: 'objective', objectiveId: 'a3_textil_lote', state: 'completed' },
      effects: [
        // Slings are woven: the loom arms the slingers.
        {
          type: 'reinforce',
          owner: 0,
          units: [{ kind: UnitKind.MUSKETEER, count: 3 }],
          pos: objectiveAt(MOCHE_FERIA),
          radius: 5,
        },
        { type: 'resources', player: 0, amount: { silver: 50 } },
        {
          type: 'dialogue',
          text: 'Del telar salen también hondas, y tres honderos se presentan al sur de los talleres.',
        },
      ],
    },
    {
      id: 't_metal',
      condition: { type: 'objective', objectiveId: 'a3_taller_metal', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'El taller metalúrgico está listo. Selecciónalo y pulsa «Forjar pieza de metal»: usa mineral y carbón.',
        },
      ],
    },
    {
      id: 't_metal_lote',
      condition: { type: 'objective', objectiveId: 'a3_metal_lote', state: 'completed' },
      effects: [
        {
          type: 'reinforce',
          owner: 0,
          units: [{ kind: UnitKind.MOCHE_WARRIOR, count: 2 }],
          pos: objectiveAt(MOCHE_FERIA),
          radius: 5,
        },
        {
          type: 'dialogue',
          text: 'La pieza de metal va a la canasta y dos guerreros moche se presentan al sur de los talleres. El taller puede enseñar ahora la metalurgia moche.',
        },
        { type: 'objective', objectiveId: 'a3_metalurgia', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_sol_cumbre',
      condition: { type: 'objective', objectiveId: 'a3_sol_cumbre', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'sol_second' },
        {
          type: 'act',
          kicker: 'Acto IV · La ruta de la sierra',
          title: 'El apogeo y la frontera',
          image: 'media/moche/intro-sierra.webp',
          text: 'Moche y Recuay fueron vecinos que comerciaron y también combatieron. Esos choques están atestiguados al sur, en los valles de Santa y Nepeña, no en el valle de Moche: el mapa acerca aquella frontera. Arma una caravana, forma su escolta y abre la ruta.',
        },
        { type: 'objective', objectiveId: 'a4_feria', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a4_casa_guerrero', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_feria',
      condition: { type: 'objective', objectiveId: 'a4_feria', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Guía de caravanas',
          text: 'La Plaza está abierta. Junta en el núcleo urbano lo mejor de los talleres: con las manos vacías nadie sube a la sierra.',
        },
        { type: 'objective', objectiveId: 'a4_entregar_bienes', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_canasta',
      condition: { type: 'objective', objectiveId: 'a4_entregar_bienes', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Guía de caravanas',
          text: 'La canasta está completa. Falta que la ruta sea segura.',
        },
      ],
    },
    {
      id: 't_casa_guerrero',
      condition: { type: 'objective', objectiveId: 'a4_casa_guerrero', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Guía de caravanas',
          text: 'Forma guerreros junto a los que ya armó el taller y sube a la ruta. La sierra no regala el paso.',
        },
        { type: 'objective', objectiveId: 'a4_frontera', state: 'activate', announce: true },
      ],
    },
    // The player's own climb wakes the band: the fight is for the road, not a raid on the valley.
    {
      id: 't_frontera',
      condition: { type: 'objective', objectiveId: 'a4_frontera', state: 'completed' },
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.RECUAY_WARRIOR, count: 4 },
            { kind: UnitKind.MUSKETEER, count: 2 },
          ],
          formation: 'host',
          spawn: objectiveAt(MOCHE_ENEMY_ANCHOR),
          pos: { dx: MOCHE_FRONTIER_AT.x, dz: MOCHE_FRONTIER_AT.z },
          objective: 'position',
          radius: mocheLength(6),
        },
        {
          type: 'dialogue',
          speaker: 'Guía de caravanas',
          text: '¡Una partida recuay cierra el paso! Porras y escudos al frente, honderos detrás.',
        },
        { type: 'objective', objectiveId: 'a4_ruta', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_ruta',
      condition: { type: 'objective', objectiveId: 'a4_ruta', state: 'completed' },
      effects: [
        {
          type: 'reinforce',
          owner: 0,
          units: [{ kind: UnitKind.MOCHE_WARRIOR, count: 2 }],
          pos: objectiveAt(MOCHE_FRONTIER),
          radius: 5,
        },
        // Wounded from this fight, the same escort lost the post about half the time.
        { type: 'rest' },
        // The relief carries the post's timber: the next fight follows the last one, not a gathering wait.
        { type: 'resources', player: 0, amount: { food: 100, wood: 200, silver: 80 } },
        {
          type: 'dialogue',
          duration: 9,
          text: 'La ruta está despejada y la escolta se repone de sus heridas. Suben de relevo dos guerreros con madera y mineral para el puesto. En las vasijas moche aparecen combates como este, cuerpo a cuerpo y con vencidos llevados cautivos. Volverán cuando vean el puesto de trueque: reúne ocho combatientes y levántalo aquí.',
        },
        { type: 'objective', objectiveId: 'a4_puesto_sierra', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_puesto_sierra',
      condition: { type: 'objective', objectiveId: 'a4_puesto_sierra', state: 'completed' },
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.RECUAY_WARRIOR, count: 4 },
            { kind: UnitKind.MUSKETEER, count: 1 },
          ],
          formation: 'host',
          spawn: objectiveAt(MOCHE_ENEMY_ANCHOR),
          pos: { dx: MOCHE_PUESTO_AT.x, dz: MOCHE_PUESTO_AT.z },
          objective: 'position',
          radius: mocheLength(6),
        },
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.RECUAY_WARRIOR, count: 2 },
            { kind: UnitKind.MUSKETEER, count: 1 },
          ],
          formation: 'host',
          spawn: objectiveAt(MOCHE_QUEBRADA),
          pos: { dx: MOCHE_PUESTO_AT.x, dz: MOCHE_PUESTO_AT.z },
          objective: 'position',
          radius: mocheLength(6),
        },
        {
          type: 'dialogue',
          speaker: 'Guía de caravanas',
          text: '¡Vuelven, y por dos lados! Unos bajan de frente y otros rodean por la quebrada seca, al sur. No dejes el puesto solo.',
        },
        { type: 'objective', objectiveId: 'a4_defensa', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_defensa',
      condition: { type: 'objective', objectiveId: 'a4_defensa', state: 'completed' },
      effects: [
        { type: 'truce', owner: 1 },
        {
          type: 'dialogue',
          speaker: 'Guía de caravanas',
          text: 'Dejan las armas y piden ver qué traemos. Ahora sí: forma una caravana en la Plaza y mándala al puesto; si lo derribaron, levántalo de nuevo. (La tregua es una escena del juego; el intercambio entre costa y sierra está documentado.)',
        },
        { type: 'objective', objectiveId: 'a4_llevar_comida', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_llevar_comida',
      condition: { type: 'objective', objectiveId: 'a4_llevar_comida', state: 'completed' },
      effects: [
        { type: 'resources', player: 0, amount: { silver: 80, wood: 40 } },
        {
          type: 'dialogue',
          speaker: 'Sacerdotisa de la Luna',
          duration: 9,
          text: 'La sierra responde con metal, lana de camélido y otros bienes de altura. Que la Luna lo celebre: abre la ficha de la huaca y pulsa «Renovar los frisos». La comunidad se reunirá en la plaza.',
        },
      ],
    },
    {
      id: 't_renovacion',
      condition: { type: 'objective', objectiveId: 'a4_renovacion', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'renovation' },
        { type: 'ritual', pos: { dx: MOCHE_CITY_ANCHOR.x, dz: MOCHE_CITY_ANCHOR.z } },
        { type: 'environment', event: 'drought' },
        {
          type: 'dialogue',
          duration: 9,
          text: 'Los frisos brillan y la plaza está llena en pleno apogeo. Hacia 800–850 d.C. el centro perderá su poder. Las causas se debaten: el clima por sí solo no las explica, y no hubo una conquista final.',
        },
        { type: 'objective', objectiveId: 'a4_transformacion', state: 'activate' },
      ],
    },
    {
      id: 't_transformacion',
      condition: { type: 'objective', objectiveId: 'a4_transformacion', state: 'completed' },
      effects: [{ type: 'site_phase', phase: 'late' }],
    },
  ],
};
