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
// optional sierra frontier so the adobe crews are not raided while the player ignores that episode.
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
// The sierra route, where the optional frontier episode plays; the Recuay camp sits beyond it.
const MOCHE_ENEMY_ANCHOR = { x: 0.82, z: 0.72 } as const;
const MOCHE_FRONTIER = { x: 0.74, z: 0.66 } as const;
// The exchange post south of the urban core, where the valley's goods and the highland traders meet:
// clear of the Recuay camp's ground, so the caravan circuit is not a raid in disguise.
const MOCHE_PUESTO = { x: 0.55, z: 0.62 } as const;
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
const MOCHE_MUD_TIME = 15;
const MOCHE_FILL_MATERIALS = { stone: 60, wood: 20 } as const;
const MOCHE_TEMPLE_MATERIALS = { stone: 80, wood: 30 } as const;
const MOCHE_SOL_BODY_MATERIALS = { stone: 60, wood: 20 } as const;
const MOCHE_SOL_SUMMIT_MATERIALS = { stone: 80, wood: 30 } as const;
const MOCHE_RENOVATION_MATERIALS = { stone: 70, wood: 35 } as const;
/** The project's materials, all in the Depósito before the works start. Game quantities, not a volume. */
const MOCHE_WORKS_STOCK = { stone: 160, wood: 80, food: 120 } as const;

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
    'Vive cuatro momentos: el valle y el agua, los constructores de adobe, la ciudad de las huacas y el poder, el intercambio y la transformación.',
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
      text: 'Abre el canal, siembra campos regados y junta el barro: los adobes marcados por cada cuadrilla levantan la Luna y la Sol mientras la ciudad crece entre talleres.',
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
  layout: {
    labels: [
      { text: 'Valle de Moche', ...MOCHE_BASE, kind: 'settlement' },
      { text: 'Huacas del Sol y de la Luna', ...MOCHE_SITE_FOCUS, kind: 'region' },
      { text: 'Río Moche', ...MOCHE_RIVER_LABEL, kind: 'water' },
      { text: 'Cerro Blanco', ...MOCHE_CERRO_BLANCO, kind: 'region' },
      { text: 'Tendal de adobes', x: 0.71, z: 0.46, kind: 'region' },
      { text: 'Cantera de arcilla', ...MOCHE_CLAY, kind: 'region' },
      { text: 'Ruta de la sierra (hacia Áncash)', x: MOCHE_ENEMY_ANCHOR.x, z: MOCHE_ENEMY_ANCHOR.z, kind: 'region' },
    ],
    base: { ...MOCHE_BASE },
    // The Recuay camp sits on the sierra route; it only matters in the optional frontier episode.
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
          lockedUntilObjective: 'a1_acequia',
          lockedHint: 'Abre antes la compuerta principal del canal.',
        },
        {
          name: 'Acequia de la ciudad',
          path: MOCHE_ACEQUIA_CIUDAD.map((p) => ({ x: p.x, z: p.z })),
          width: 1.8,
          irrigationReach: mocheLength(16),
          lockedUntilObjective: 'a3_acequia',
          lockedHint: 'La ciudad aún no pide más agua: amplía la red en el Acto III.',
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
    // A community that builds, not an army: only the opening crew (workers and the scout that finds the canal
    // intake). The warriors for the optional sierra frontier are trained in the Casa del guerrero in Act IV.
    units: [],
  },
  // The Recuay camp on the sierra route: the optional frontier goal targets it.
  mark: [{ tag: 'campamento_recuay', kind: BuildingKind.CENTER, owner: 1 }],
  // A camp under pressure, not a skirmish player: no peasant economy behind the waves. Its own attacks
  // stay off, so the optional frontier episode is the only combat and the player chooses it.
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
  // Only what the acts use. No walls, gates, towers or fortress: the Recuay camp does not attack and the
  // frontier is an optional episode. No Casa de los ancestros: no objective gives it a role.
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
  // city's craft quarter opens (Act III); the warrior house, the metal workshop and the exchange plaza in the
  // apogee (Act IV).
  buildingUnlocks: {
    [BuildingKind.SMELTER]: 'a3_taller_ceramica',
    [BuildingKind.SAWMILL]: 'a3_taller_textil',
    [BuildingKind.BARRACKS]: 'a4_renovacion',
    [BuildingKind.ARSENAL]: 'a4_renovacion',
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
    {
      id: 'a1_acequia',
      kind: 'canal_open',
      branch: 0,
      // The branch's intake, where its gate opens off the main canal.
      pos: objectiveAt(MOCHE_ACEQUIA_COMUNIDAD[0]),
      radius: mocheLength(10),
      hidden: true,
      requires: 'obj_canal',
      title: 'Acto I · Abre la acequia de la comunidad desde la ficha del canal',
    },
    {
      id: 'a1_campos',
      kind: 'build',
      buildingKind: BuildingKind.FARM,
      count: 3,
      // On the community branch: the ring is the acequia's reach, so every plot in it is watered.
      pos: objectiveAt(MOCHE_BRANCH_COMUNIDAD),
      radius: mocheLength(14),
      hidden: true,
      requires: 'a1_acequia',
      title: 'Acto I · Siembra tres chacras regadas junto a la acequia',
    },
    {
      id: 'a1_deposito',
      kind: 'build',
      buildingKind: BuildingKind.MILL,
      count: 1,
      hidden: true,
      requires: 'a1_campos',
      title: 'Acto I · Construye un Depósito para guardar la cosecha y los adobes',
    },
    {
      id: 'a1_comida',
      kind: 'gather',
      resource: 'food',
      // Above the 500 the mission opens with: the reserve has to grow with the farms, not be handed over.
      count: 800,
      hidden: true,
      requires: 'a1_deposito',
      title: 'Acto I · Guarda 800 de comida para sostener a la comunidad',
    },
    // --- Act II: the adobe makers ---
    {
      id: 'a2_arcilla',
      kind: 'gather',
      resource: 'stone',
      count: 100,
      pos: { dx: MOCHE_CLAY_AT.x, dz: MOCHE_CLAY_AT.z },
      radius: MOCHE_CLAY_RADIUS,
      hidden: true,
      requires: 'a1_comida',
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
      title: 'Acto II · Reúne adobes, madera y comida en el Depósito para la obra',
    },
    {
      id: 'a2_luna_relleno',
      kind: 'hold',
      pos: { dx: MOCHE_LUNA_WORKS.x, dz: MOCHE_LUNA_WORKS.z },
      radius: mocheLength(16),
      ...mocheWorkTurn(MOCHE_FILL_MATERIALS),
      unitKind: UnitKind.WORKER,
      requires: 'a2_acopio',
      hidden: true,
      awaitsCall: true,
      startsAt: { heritageId: 'moche_huaca_luna', label: '🏗️ Iniciar construcción' },
      raisesPhase: 'new_temple_fill',
      title: 'Acto II · Inicia la obra en la Huaca de la Luna: rellena el Templo Viejo con una cuadrilla',
    },
    {
      id: 'a2_luna_nuevo',
      kind: 'hold',
      pos: { dx: MOCHE_LUNA_WORKS.x, dz: MOCHE_LUNA_WORKS.z },
      radius: mocheLength(16),
      ...mocheWorkTurn(MOCHE_TEMPLE_MATERIALS, 5),
      unitKind: UnitKind.WORKER,
      hidden: true,
      requires: 'a2_luna_relleno',
      raisesPhase: 'new_temple',
      title: 'Acto II · Levanta el Templo Nuevo al este del Viejo, con sus frisos',
    },
    {
      id: 'a2_sol_cuerpo',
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
      title: 'Acto II · Amplía la Huaca del Sol con su primer cuerpo y rampa',
    },
    {
      id: 'a2_recorrido',
      kind: 'inspect',
      heritageIds: ['moche_adobes', 'moche_nucleo_urbano'],
      optional: true,
      hidden: true,
      requires: 'a2_luna_relleno',
      title: 'Acto II · Recorre el tendal de adobes marcados y el núcleo urbano',
    },
    // --- Act III: the city of the huacas ---
    {
      id: 'a3_viviendas',
      kind: 'build',
      buildingKind: BuildingKind.HOUSE,
      count: 6,
      newOnly: true,
      pos: { dx: MOCHE_HOUSE_AT.x, dz: MOCHE_HOUSE_AT.z },
      radius: mocheLength(34),
      hidden: true,
      requires: 'a2_sol_cuerpo',
      title: 'Acto III · Levanta 6 viviendas en el sector residencial de la ciudad',
    },
    {
      id: 'a3_taller_ceramica',
      kind: 'build',
      buildingKind: BuildingKind.SMELTER,
      count: 1,
      pos: { dx: MOCHE_WORKSHOPS_AT.x, dz: MOCHE_WORKSHOPS_AT.z },
      radius: mocheLength(40),
      hidden: true,
      requires: 'a2_sol_cuerpo',
      title: 'Acto III · Abre el taller de cerámica en el barrio de talleres',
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
      // The potters' first firing pays for the next workshop: the craft quarter grows from its work.
      requires: 'a3_ceramica_lote',
      title: 'Acto III · Abre el taller textil junto al de cerámica',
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
      id: 'a3_acequia',
      kind: 'canal_open',
      branch: 1,
      pos: objectiveAt(MOCHE_ACEQUIA_CIUDAD[0]),
      radius: mocheLength(10),
      hidden: true,
      requires: 'a3_viviendas',
      title: 'Acto III · Amplía la red: abre la acequia de la ciudad',
    },
    {
      id: 'a3_campos',
      kind: 'build',
      buildingKind: BuildingKind.FARM,
      count: 2,
      pos: objectiveAt(MOCHE_BRANCH_CIUDAD),
      radius: mocheLength(16),
      hidden: true,
      requires: 'a3_acequia',
      title: 'Acto III · Siembra dos chacras en el sector sur, regadas por la nueva acequia',
    },
    {
      id: 'a3_sol_cumbre',
      kind: 'hold',
      pos: { dx: MOCHE_SOL_WORKS.x, dz: MOCHE_SOL_WORKS.z },
      radius: mocheLength(18),
      ...mocheWorkTurn(MOCHE_SOL_SUMMIT_MATERIALS, 5),
      unitKind: UnitKind.WORKER,
      hidden: true,
      requires: 'a2_sol_cuerpo',
      // The city's crafts and its watered fields gate the summit, not a list of buildings.
      requiresAll: ['a3_viviendas', 'a3_ceramica_lote', 'a3_textil_lote', 'a3_campos'],
      awaitsCall: true,
      startsAt: { heritageId: 'moche_huaca_sol', label: '🏗️ Ampliar la cima' },
      raisesPhase: 'sol_second',
      title: 'Acto III · Corona la Huaca del Sol: nueva plataforma y cima con la ciudad en pie',
    },
    // --- Act IV: power, exchange and transformation ---
    {
      id: 'a4_renovacion',
      kind: 'hold',
      pos: { dx: MOCHE_CITY_ANCHOR.x, dz: MOCHE_CITY_ANCHOR.z },
      radius: mocheLength(18),
      ...mocheWorkTurn(MOCHE_RENOVATION_MATERIALS, 5),
      unitKind: UnitKind.WORKER,
      // Hidden from the opening briefing only: `awaitsCall` still lists it once the Sol is crowned.
      hidden: true,
      requires: 'a3_sol_cumbre',
      awaitsCall: true,
      // The call sits on the Luna's own card: the thin frieze facade proxy is hard to find and click.
      startsAt: { heritageId: 'moche_huaca_luna', label: '🎨 Renovar los frisos' },
      raisesPhase: 'renovation',
      title: 'Acto IV · Renueva los frisos del Templo Nuevo de la Huaca de la Luna desde su ficha',
    },
    {
      id: 'a4_ceremonia',
      kind: 'hold',
      pos: { dx: MOCHE_CITY_ANCHOR.x, dz: MOCHE_CITY_ANCHOR.z },
      radius: mocheLength(18),
      time: 15,
      unitKind: UnitKind.WORKER,
      minUnits: 3,
      // The community drinks and eats through the rite: the plaza consumes the harvest.
      consume: { resource: 'food', perSecond: 1, store: BuildingKind.MILL },
      hidden: true,
      requires: 'a4_renovacion',
      title: 'Acto IV · Celebra la ceremonia en la plaza de las huacas con la comunidad reunida',
    },
    {
      id: 'a4_feria',
      kind: 'build',
      buildingKind: BuildingKind.MARKET,
      count: 1,
      pos: { dx: MOCHE_FERIA_AT.x, dz: MOCHE_FERIA_AT.z },
      radius: mocheLength(34),
      hidden: true,
      requires: 'a4_renovacion',
      title: 'Acto IV · Abre la Plaza de intercambio junto al núcleo urbano',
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
      requires: 'a4_feria',
      title: 'Acto IV · Construye una segunda Plaza de intercambio al sur del núcleo: el puesto de trueque',
    },
    {
      id: 'a4_metal_lote',
      kind: 'hold',
      time: 18,
      // Silver is the metal; wood stands for the charcoal. Clay is not the ore a smith works, even
      // where this mission's stone slot is named Arcilla.
      consume: { resource: 'food', perSecond: 1, store: BuildingKind.ARSENAL, materials: { silver: 30, wood: 20 } },
      awaitsCall: true,
      workAt: { buildingKind: BuildingKind.ARSENAL, label: 'Forjar pieza de metal', icon: '🔨' },
      yields: { good: 'metal' },
      hidden: true,
      requires: 'a4_renovacion',
      title: 'Acto IV · Forja una pieza de metal con mineral y carbón en el taller metalúrgico',
    },
    {
      id: 'a4_metalurgia',
      kind: 'research',
      tech: 'moche_metallurgy',
      hidden: true,
      requires: 'a4_metal_lote',
      title: 'Acto IV · Aprende la metalurgia moche en el Taller metalúrgico',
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
      requires: 'a4_puesto_sierra',
      title: 'Acto IV · Lleva víveres de la Plaza al puesto de trueque con una caravana',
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
      requires: 'a4_llevar_comida',
      requiresAll: ['a3_ceramica_lote', 'a3_textil_lote', 'a4_metal_lote'],
      title: 'Acto IV · Entrega en el núcleo urbano la cerámica, el textil y la pieza de metal',
    },
    {
      id: 'a4_transformacion',
      kind: 'wait',
      time: 15,
      hidden: true,
      requires: 'a4_entregar_bienes',
      title: 'Acto IV · La transformación del valle',
    },
    // --- Optional episodes ---
    {
      id: 'bonus_luna',
      kind: 'inspect',
      heritageIds: ['moche_huaca_luna'],
      optional: true,
      title: 'Acto I · Visita la Huaca de la Luna, el templo principal del valle',
    },
    {
      // The documented Recuay interaction stays an optional frontier episode, not an invasion of the
      // huacas: a warrior scouts the route first; only then the band appears and the route can be held.
      id: 'bonus_frontera',
      kind: 'reach',
      pos: { dx: MOCHE_FRONTIER_AT.x, dz: MOCHE_FRONTIER_AT.z },
      radius: mocheLength(16),
      unitKind: UnitKind.SOLDIER,
      optional: true,
      hidden: true,
      requires: 'a4_puesto_sierra',
      title: 'Acto IV · Explora la ruta de la sierra con un guerrero (opcional)',
    },
    {
      id: 'bonus_frontera_defensa',
      kind: 'hold',
      pos: { dx: MOCHE_FRONTIER_AT.x, dz: MOCHE_FRONTIER_AT.z },
      radius: mocheLength(18),
      time: 30,
      unitKind: UnitKind.SOLDIER,
      minUnits: 2,
      optional: true,
      hidden: true,
      requires: 'bonus_frontera',
      title: 'Acto IV · Sostén la ruta de la sierra 30 s frente a las partidas recuay (opcional)',
    },
  ],
  triggers: [
    {
      id: 't_dial_0',
      condition: { type: 'time', seconds: 8 },
      effects: [
        {
          type: 'dialogue',
          text: 'El río baja de la sierra y el valle lo espera. Busca la toma del canal y abre la compuerta: sin agua no hay chacras.',
        },
      ],
    },
    {
      id: 't_canal',
      condition: { type: 'objective', objectiveId: 'obj_canal', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'La compuerta está abierta y el agua corre hacia los campos. La acequia de la comunidad reparte ese caudal: ábrela desde la ficha del canal.',
        },
        { type: 'objective', objectiveId: 'a1_acequia', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_acequia',
      condition: { type: 'objective', objectiveId: 'a1_acequia', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'El agua llega al sector de la comunidad. Siembra tres chacras junto a la acequia: cada campo riega según su distancia al cauce y comparte el caudal con los demás.',
        },
        { type: 'objective', objectiveId: 'a1_campos', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_campos',
      condition: { type: 'objective', objectiveId: 'a1_campos', state: 'completed' },
      effects: [
        // Water for the mud: the adobe makers set up their yard beside the Luna.
        { type: 'site_phase', phase: 'adobe_yard' },
        { type: 'dialogue', text: 'Con las chacras regadas hay excedente. Guarda la cosecha en un Depósito.' },
        { type: 'objective', objectiveId: 'a1_deposito', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_deposito',
      condition: { type: 'objective', objectiveId: 'a1_deposito', state: 'completed' },
      effects: [
        { type: 'dialogue', text: 'El Depósito está listo. Reúne 800 de comida para sostener a la comunidad.' },
        { type: 'objective', objectiveId: 'a1_comida', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_comida',
      condition: { type: 'objective', objectiveId: 'a1_comida', state: 'completed' },
      effects: [
        {
          type: 'act',
          kicker: 'Acto II · Los constructores de adobe',
          title: 'Del barro al templo',
          image: 'media/moche/intro-huacas.webp',
          text: 'Las huacas se levantan con adobes de barro moldeados y secados al sol. Muchos llevan marcas de fabricante, que suelen leerse como la señal de los grupos que aportaban su trabajo. Extrae arcilla, prepara el barro y reúne los adobes para la obra.',
        },
        { type: 'explore', pos: { dx: MOCHE_CLAY_AT.x, dz: MOCHE_CLAY_AT.z }, radius: 40 },
        { type: 'objective', objectiveId: 'a2_arcilla', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a2_recorrido', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_arcilla',
      condition: { type: 'objective', objectiveId: 'a2_arcilla', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'La arcilla está en el Depósito. Lleva dos obreros a la cantera para preparar el barro y moldear los adobes.',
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
          text: 'La primera tanda se seca al sol. Reúne adobes, madera y comida en el Depósito para la obra de las huacas.',
        },
        { type: 'objective', objectiveId: 'a2_acopio', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_acopio',
      condition: { type: 'objective', objectiveId: 'a2_acopio', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Todo está reunido. Selecciona la Huaca de la Luna y pulsa «Iniciar construcción»; luego mantén a la cuadrilla en la obra.',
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
          text: 'Tras un episodio climático hacia el 600 d.C., el Templo Viejo se clausura bajo un relleno de adobes y la Luna se renueva: el Templo Nuevo se construye al este del anterior.',
        },
        { type: 'objective', objectiveId: 'a2_luna_nuevo', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_templo',
      condition: { type: 'objective', objectiveId: 'a2_luna_nuevo', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'new_temple' },
        {
          type: 'dialogue',
          text: 'El Templo Nuevo se alza al este del Viejo. Ahora amplía la Huaca del Sol: selecciona la Sol y pulsa «Iniciar construcción».',
        },
      ],
    },
    {
      id: 't_sol_cuerpo',
      condition: { type: 'objective', objectiveId: 'a2_sol_cuerpo', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'sol_first' },
        {
          type: 'act',
          kicker: 'Acto III · La ciudad de las huacas',
          title: 'La ciudad entre las huacas',
          image: 'media/moche/cine-plaza.webp',
          text: 'Entre las huacas crecen los conjuntos, los talleres y las calles. La ciudad necesita viviendas, cerámica, textiles y campos regados por la nueva acequia; con ella, la Sol corona su cima.',
        },
        { type: 'objective', objectiveId: 'a3_viviendas', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a3_taller_ceramica', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_ceramica',
      condition: { type: 'objective', objectiveId: 'a3_taller_ceramica', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'El taller de cerámica está listo. Selecciónalo y pulsa «Hornear hornada de cerámica» en su panel: la tanda consume arcilla y leña.',
        },
      ],
    },
    {
      id: 't_ceramica_lote',
      condition: { type: 'objective', objectiveId: 'a3_ceramica_lote', state: 'completed' },
      effects: [
        // The surplus is sold at the plaza: silver is the market value, while the batch itself is
        // recorded as the ceramic good (`yields`).
        { type: 'resources', player: 0, amount: { silver: 60 } },
        {
          type: 'dialogue',
          text: 'La hornada sale del taller y queda guardada como cerámica, y parte del excedente se cambia por mineral para los talleres. Vasijas para guardar y para intercambiar: el barrio de talleres puede abrir el taller textil.',
        },
        { type: 'objective', objectiveId: 'a3_taller_textil', state: 'activate', announce: true },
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
        { type: 'resources', player: 0, amount: { silver: 50 } },
        {
          type: 'dialogue',
          text: 'La pieza textil queda guardada para el intercambio, y parte de su excedente se cambia por mineral. Con la ciudad en pie, la Sol puede coronar su cima.',
        },
      ],
    },
    {
      id: 't_acequia_ciudad',
      condition: { type: 'objective', objectiveId: 'a3_viviendas', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'La ciudad crece y sus campos piden más agua. Amplía la red: abre la acequia de la ciudad desde la ficha del canal.',
        },
        { type: 'objective', objectiveId: 'a3_acequia', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_acequia_ciudad_done',
      condition: { type: 'objective', objectiveId: 'a3_acequia', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'La acequia de la ciudad riega el sector sur. Siembra allí dos chacras: más campos no siempre son más cosecha si el caudal no alcanza.',
        },
        { type: 'objective', objectiveId: 'a3_campos', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_sol_cumbre',
      condition: { type: 'objective', objectiveId: 'a3_sol_cumbre', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'sol_second' },
        {
          type: 'act',
          kicker: 'Acto IV · Poder e intercambio',
          title: 'El apogeo',
          image: 'media/moche/intro-sierra.webp',
          text: 'La ciudad se ha convertido en el centro político, productivo y ceremonial del valle. Quedan la renovación de los frisos, la ceremonia y el intercambio: las caravanas llevan víveres al puesto de trueque, los bienes de los talleres se reúnen en el núcleo urbano y de la sierra vuelven otros bienes.',
        },
        {
          type: 'dialogue',
          text: 'Los frisos del Templo Nuevo esperan su repintado. Abre la ficha de la Huaca de la Luna y pulsa «Renovar los frisos»: la cuadrilla trabajará en la plaza.',
        },
      ],
    },
    {
      id: 't_renovacion',
      condition: { type: 'objective', objectiveId: 'a4_renovacion', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'renovation' },
        {
          type: 'dialogue',
          text: 'Los frisos se repintan. Reúne a la comunidad para la ceremonia. El taller metalúrgico ya está disponible: constrúyelo, selecciónalo y pulsa «Forjar pieza de metal»; después aprende la metalurgia y abre la Plaza de intercambio.',
        },
        { type: 'objective', objectiveId: 'a4_ceremonia', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a4_feria', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_feria',
      condition: { type: 'objective', objectiveId: 'a4_feria', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'La Plaza de intercambio está abierta. Los bienes de los talleres saldrán de aquí: levanta una segunda Plaza al sur del núcleo urbano, que hará de puesto de trueque.',
        },
        { type: 'objective', objectiveId: 'a4_puesto_sierra', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_puesto_sierra',
      condition: { type: 'objective', objectiveId: 'a4_puesto_sierra', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'El puesto de trueque espera las caravanas. Forma una en la Plaza y llévala al puesto: cada llegada descarga bienes de tus reservas.',
        },
        { type: 'objective', objectiveId: 'a4_llevar_comida', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'bonus_frontera', state: 'activate', announce: true },
        {
          type: 'dialogue',
          text: 'La ruta de la sierra queda abierta al este. Un guerrero puede explorarla; la defensa de la ruta es opcional.',
        },
      ],
    },
    {
      id: 't_llevar_comida',
      condition: { type: 'objective', objectiveId: 'a4_llevar_comida', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'La primera caravana descargó víveres. Lleva ahora al núcleo urbano la cerámica, el textil y la pieza de metal: el intercambio es de ida y vuelta.',
        },
        { type: 'objective', objectiveId: 'a4_entregar_bienes', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_metal_lote',
      condition: { type: 'objective', objectiveId: 'a4_metal_lote', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'La pieza de metal está forjada y se guarda con la cerámica y el textil para el intercambio. El taller puede enseñar la metalurgia moche.',
        },
        { type: 'objective', objectiveId: 'a4_metalurgia', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_bienes_sierra',
      condition: { type: 'objective', objectiveId: 'a4_entregar_bienes', state: 'completed' },
      effects: [
        { type: 'resources', player: 0, amount: { silver: 80, wood: 40 } },
        {
          type: 'dialogue',
          text: 'La sierra responde con metal, lana de camélido y otros bienes de altura. La cerámica, el textil y la pieza de metal salieron hacia la sierra, y el centro moche vive su apogeo.',
        },
        { type: 'environment', event: 'drought' },
        { type: 'site_phase', phase: 'late' },
        {
          type: 'dialogue',
          text: 'Hacia 800–850 d.C. el centro de las Huacas de Moche pierde su poder y se abandona. Las causas se debaten: el clima por sí solo no las explica, y no hubo una conquista final.',
        },
        { type: 'objective', objectiveId: 'a4_transformacion', state: 'activate' },
      ],
    },
    {
      // Only the player's scouting warrior wakes the band: the episode is a choice, not a passive raid.
      id: 't_frontera',
      condition: { type: 'objective', objectiveId: 'bonus_frontera', state: 'completed' },
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.RECUAY_WARRIOR, count: 3 },
            { kind: UnitKind.MUSKETEER, count: 2 },
          ],
          formation: 'host',
          // From the camp to the route: the band deploys instead of appearing on the point it holds.
          spawn: { dx: world(MOCHE_ENEMY_ANCHOR).x, dz: world(MOCHE_ENEMY_ANCHOR).z },
          pos: { dx: MOCHE_FRONTIER_AT.x, dz: MOCHE_FRONTIER_AT.z },
          objective: 'position',
          radius: mocheLength(6),
        },
        {
          type: 'dialogue',
          text: 'Una partida recuay guarda la ruta. Sostenerla 30 s con dos guerreros es opcional; si lo logras, el intercambio con la sierra prospera.',
        },
        { type: 'objective', objectiveId: 'bonus_frontera_defensa', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_frontera_defensa',
      condition: { type: 'objective', objectiveId: 'bonus_frontera_defensa', state: 'completed' },
      effects: [
        { type: 'resources', player: 0, amount: { silver: 120 } },
        {
          type: 'dialogue',
          text: 'La ruta queda abierta y el intercambio con la sierra prospera. Las relaciones con Recuay fueron de contacto e intercambio, con episodios de conflicto. En la historia, ese contacto se dio en la frontera sur, en los valles de Santa y Nepeña; el mapa acerca esa frontera al valle de Moche.',
        },
      ],
    },
  ],
};
