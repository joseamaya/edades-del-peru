import { Era, CivId, HistoricalPeriod, UnitKind, BuildingKind } from '../../../core/types';
import type { MissionDef } from '../../types';
import { MOCHE_MAP_SIZE, mocheLength } from '../../../model/defs/mocheSite';

// Recuay's camp, its label and its terrain pad sit on the same anchor so they cannot drift apart. The
// Recuay heartland is the Callejón de Huaylas, south-east of the Moche valley (Lau 2004): the camp and
// its columns come from the south-east, along the route toward Áncash.
const MOCHE_ENEMY_ANCHOR = { x: 0.8, z: 0.74 } as const;
// The Moche valley base and the huacas' site focus (map fractions), shared by the layout and the cinema map.
const MOCHE_BASE = { x: 0.3, z: 0.66 } as const;
const MOCHE_SITE_FOCUS = { x: 0.62, z: 0.38 } as const;
const MOCHE_CANAL = { x: 0.45, z: 0.56 } as const;
// The plaza the columns must reach: Plaza 1 in front of the Huaca de la Luna (MOCHE_CITY_ANCHOR), the same
// point the huacas hold defends.
const MOCHE_PLAZA = { ref: 'site' as const, dx: mocheLength(4), dz: -mocheLength(4) };
// The foot of the Huaca de la Luna's façade on the plaza, where the exchange is delivered.
const MOCHE_LUNA = { ref: 'site' as const, dx: mocheLength(10), dz: -mocheLength(4) };
// Where the three Recuay columns enter the valley (south-east and east of the huacas, from the sierra
// route toward Áncash): the dry quebrada south-east, the flank behind Cerro Blanco and the valley south.
const MOCHE_COLUMN_SOUTHEAST = { ref: 'site' as const, dx: mocheLength(26), dz: mocheLength(34) };
const MOCHE_COLUMN_EAST = { ref: 'site' as const, dx: mocheLength(34), dz: mocheLength(2) };
const MOCHE_COLUMN_SOUTH = { ref: 'site' as const, dx: mocheLength(8), dz: mocheLength(48) };
// The Moche river runs north of the huacas (scripts/build_moche_heightmap.py) and Cerro Blanco rises
// behind the Huaca de la Luna (Uceda & Morales 2010).
const MOCHE_RIVER_LABEL = { x: 0.4, z: 0.12 } as const;
const MOCHE_CERRO_BLANCO = { x: 0.87, z: 0.36 } as const;

/** World metres of a map fraction or of a point relative to the site, for the cinema map. */
const world = (p: { x: number; z: number }) => ({ x: p.x * MOCHE_MAP_SIZE, z: p.z * MOCHE_MAP_SIZE });
const MOCHE_SITE_AT = world(MOCHE_SITE_FOCUS);
const atSite = (p: { dx: number; dz: number }) => ({ x: MOCHE_SITE_AT.x + p.dx, z: MOCHE_SITE_AT.z + p.dz });
const MOCHE_BASE_AT = world(MOCHE_BASE);
const MOCHE_ENEMY_AT = world(MOCHE_ENEMY_ANCHOR);
const MOCHE_CANAL_AT = world(MOCHE_CANAL);
const MOCHE_PLAZA_AT = atSite(MOCHE_PLAZA);
// A construction turn at the Luna, as at Caral: the crew stays on the working tiers and eats from the
// reserve while it works; the timer pauses (it does not reset) when the food runs out.
const MOCHE_WORK_TURN = { time: 25, consume: { resource: 'food', perSecond: 1.5 } } as const;

export const m3MocheRecuay: MissionDef = {
  id: 'm3_moche_recuay',
  title: 'La Frontera de los Valles',
  // The overlap of the southern Moche (to c. 800–850 d.C.) and Recuay (c. 1–700 d.C., Lau 2004).
  subtitle: 'Intermedio Temprano · c. 300–650 d.C.',
  history:
    'Los señores del valle de Moche dominan Chicama, Moche y Virú, y extienden su poder hacia el sur, hasta Santa y Nepeña, donde chocan con los pueblos recuay de la sierra de Áncash. La misión condensa ese frente lejano en el valle de las huacas.\n' +
    'Asegura los valles y sus canales, defiende las huacas y sostén el intercambio de élite con la sierra.',
  victory:
    'Los señores del valle de Moche consolidan su dominio sobre los valles del sur de la costa norte. Sus huacas y su cerámica marcan el apogeo del Intermedio Temprano.',
  defeat: 'Los valles caen ante las incursiones de la sierra y el poder moche se desmorona.',
  period: HistoricalPeriod.EARLY_INTERMEDIATE,
  tutorial: true,
  modelMission: true,
  narrator: 'Voz de los valles moche',
  // Played as a letterboxed film (scripts/capture_cinema.mjs): the huacas at dusk, a map drawn from this
  // mission's own geometry (the base, the river, the canal, the plaza and the three Recuay columns' entry points),
  // then the Moche line at the plaza. It does not tell the outcome: the act cards and the epilogue do.
  introStyle: 'cinema',
  intro: [
    {
      kicker: 'VALLE DE MOCHE · c. 300–650 d.C.',
      title: 'La Frontera de los Valles',
      text: 'Los señores de Moche dominan Chicama, Moche y Virú. Los canales llevan el agua del río Moche a los campos: de ella viven las huacas y el poder del valle.',
      seconds: 10,
      source: 'docs/historia/campanas/moche_recuay.md',
      image: 'media/moche/cine-huacas.webp',
      motion: 'push',
    },
    {
      kicker: 'LA FRONTERA SUR',
      title: 'La presión recuay',
      text: 'Los recuay, de la sierra de Áncash, chocan con los moche en Santa y Nepeña, la frontera sur. El mapa acerca ese frente a las huacas: defender los valles y mantener abierto el intercambio, no una batalla única.',
      seconds: 13,
      source: 'docs/historia/campanas/moche_recuay.md',
      map: {
        // From the river to the Recuay camp south-east, wide enough for the three columns' entry points.
        view: { x: 48, z: 24, size: 176 },
        marks: [
          { x: MOCHE_SITE_AT.x - 14, z: MOCHE_SITE_AT.z + 16, label: 'Huacas', side: 'place' },
          { x: world(MOCHE_RIVER_LABEL).x, z: world(MOCHE_RIVER_LABEL).z + 6, label: 'Río Moche', side: 'place' },
          { x: MOCHE_CANAL_AT.x, z: MOCHE_CANAL_AT.z + 8, label: 'Canal', side: 'place' },
          { x: MOCHE_BASE_AT.x, z: MOCHE_BASE_AT.z + 8, label: 'Moche', side: 'player', delay: 0.6 },
          { x: MOCHE_ENEMY_AT.x, z: MOCHE_ENEMY_AT.z, label: 'Recuay', side: 'enemy', delay: 0.9 },
        ],
        routes: [
          {
            side: 'player',
            label: 'Al valle',
            points: [
              { x: MOCHE_BASE_AT.x + 6, z: MOCHE_BASE_AT.z - 4 },
              { x: MOCHE_CANAL_AT.x, z: MOCHE_CANAL_AT.z },
              { x: MOCHE_PLAZA_AT.x - 6, z: MOCHE_PLAZA_AT.z + 6 },
            ],
            delay: 1.2,
          },
          {
            side: 'enemy',
            label: 'Quebrada del sureste',
            points: [atSite(MOCHE_COLUMN_SOUTHEAST), MOCHE_PLAZA_AT],
            delay: 3,
          },
          {
            side: 'enemy',
            points: [atSite(MOCHE_COLUMN_SOUTH), MOCHE_PLAZA_AT],
            delay: 4.4,
            dashed: true,
          },
          {
            side: 'enemy',
            label: 'Flanco este',
            points: [atSite(MOCHE_COLUMN_EAST), MOCHE_PLAZA_AT],
            delay: 5.4,
            dashed: true,
          },
        ],
      },
    },
    {
      kicker: 'TU MANDO',
      title: 'El centro del valle',
      text: 'Entre las huacas del Sol y de la Luna se extiende el núcleo urbano. Abre el canal y sostén la plaza: sostenerla es sostener el orden del valle frente a la sierra.',
      seconds: 11,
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
  // 256 m / (2.4 m/s × 0.75) ≈ 2:22, the model-mission crossing band.
  unitSpeedScale: 0.75,
  layout: {
    labels: [
      { text: 'Valle de Moche', ...MOCHE_BASE, kind: 'settlement' },
      { text: 'Huacas del Sol y de la Luna', ...MOCHE_SITE_FOCUS, kind: 'region' },
      { text: 'Río Moche', ...MOCHE_RIVER_LABEL, kind: 'water' },
      { text: 'Cerro Blanco', ...MOCHE_CERRO_BLANCO, kind: 'region' },
      { text: 'Ruta de la sierra (hacia Áncash)', x: MOCHE_ENEMY_ANCHOR.x, z: MOCHE_ENEMY_ANCHOR.z, kind: 'region' },
    ],
    base: { ...MOCHE_BASE },
    // Recuay sits on the sierra route, under the authored label; without this the AI camp landed at random
    // and could appear next to the huacas.
    enemyBase: { x: MOCHE_ENEMY_ANCHOR.x, z: MOCHE_ENEMY_ANCHOR.z },
    site: {
      id: 'moche_site',
      y: 6,
      focus: { ...MOCHE_SITE_FOCUS },
      keepout: [{ ...MOCHE_SITE_FOCUS, rx: 0.2, rz: 0.19 }],
      // The older temple of the Huaca de la Luna; the acts open the adobe yard, raise the fill over the old
      // temple and finish the new one.
      phase: 'old_temple',
    },
    canal: {
      name: 'Canal del valle de Moche',
      ...MOCHE_CANAL,
      length: mocheLength(36),
      yaw: 0.08,
      initiallyOpen: false,
      irrigation: true,
      heritageId: 'moche_canal',
    },
    terrain: {
      flats: [
        { name: 'Valles de Moche y Chicama', ...MOCHE_BASE, rx: 0.18, rz: 0.14 },
        { name: 'Huacas de Moche', ...MOCHE_SITE_FOCUS, rx: 0.2, rz: 0.17 },
        { name: 'Ruta de la sierra', x: MOCHE_ENEMY_ANCHOR.x, z: MOCHE_ENEMY_ANCHOR.z, rx: 0.1, rz: 0.08 },
      ],
    },
    decor: { model: 'recuay_pashash', at: 'enemy', dx: mocheLength(10), dz: 0, scale: 1.05 },
  },
  mapOverrides: {
    // The Moche river is carved in the authored heightfield, not by the procedural generator.
    terrain: { terraceChance: 0.08, riverCount: 0 },
    climate: { aridity: 0.78, moisture: 0.24 },
    // The valley's dry forest of algarrobo with riverside willows (Pulgar Vidal 1987, Chala/Yunga): the two
    // species the coastal kit draws, instead of the profile's generic broadleaf.
    vegetation: { density: 0.24, variants: { broad: 0, algarrobo: 0.7, sauce: 0.3 } },
    resources: { tree: 0.45, mine: 0.8, well: 0.35, hunt: 0.25 },
    culturalLandscape: null,
    // A light sand tint: the desert plain stays pale and the irrigated plots keep their green.
    groundTint: '#e2cc9a',
  },
  atmosphere: { fogDensity: 0.0018, sunWarmth: 1.05, skyTint: '#e2d8c6' },
  timeOfDay: 'dusk',
  startingEra: Era.REGIONAL_STATES,
  // 100 silver: the exchange is a goal to sustain, not a treasury the player can hand over untouched. The
  // same for the stone: the Luna's adobes have to be made (quarried in the game), not taken from the stock.
  startingResources: { food: 700, wood: 600, silver: 100, stone: 60 },
  start: {
    enemyOpeningUnits: false,
    // `UnitKind.MUSKETEER` is the legacy id of the basic ranged slot: in this era it renders as a
    // hondero with a sling, not a firearm.
    units: [
      { kind: UnitKind.SOLDIER, dx: mocheLength(12), dz: mocheLength(4), count: 12 },
      { kind: UnitKind.MUSKETEER, dx: mocheLength(10), dz: mocheLength(10), count: 8 },
      { kind: UnitKind.SCOUT, dx: mocheLength(8), dz: mocheLength(8), count: 1 },
    ],
  },
  // The Recuay camp on the route to the sierra: the optional raid goal targets it.
  mark: [{ tag: 'campamento_recuay', kind: BuildingKind.CENTER, owner: 1 }],
  // A Recuay camp under pressure, not a skirmish player: no peasant economy behind the waves (its centre
  // and houses remain).
  // A field battle on the valley: the Recuay camp keeps the AI's own attacks, which can pull its watch and
  // columns toward the player's base after their authored move (launchAttack targets a building).
  enemy: { active: true, difficulty: 'normal', aggression: 1, economy: false },
  // The dossier lists Moche warriors and honderos: the bow is not part of this roster.
  allowedUnits: [
    UnitKind.WORKER,
    UnitKind.CARAVAN,
    UnitKind.SOLDIER,
    UnitKind.MOCHE_WARRIOR,
    UnitKind.MUSKETEER,
    UnitKind.SCOUT,
  ],
  allowedBuildings: [
    BuildingKind.CENTER,
    BuildingKind.HOUSE,
    BuildingKind.FARM,
    BuildingKind.MILL,
    BuildingKind.SAWMILL,
    BuildingKind.SMELTER,
    BuildingKind.BARRACKS,
    BuildingKind.ARSENAL,
    BuildingKind.WALL,
    BuildingKind.GATE,
    BuildingKind.TOWER,
    BuildingKind.FORTRESS,
    BuildingKind.MARKET,
    BuildingKind.INSTITUTE,
    BuildingKind.WONDER,
  ],
  allowedTechs: ['irrigation_canal', 'andean_loom', 'silver_metallurgy', 'moche_metallurgy'],
  buildingNames: {
    [BuildingKind.INSTITUTE]: 'Casa de los ancestros',
    [BuildingKind.ARSENAL]: 'Taller de armas',
    [BuildingKind.MARKET]: 'Plaza de intercambio',
    [BuildingKind.MILL]: 'Depósito',
  },
  objectives: [
    // --- Act I: the valley and its water ---
    {
      id: 'obj_canal',
      kind: 'canal_open',
      title: 'Acto I · Abre la compuerta del canal de Moche',
    },
    {
      id: 'a1_campos',
      kind: 'build',
      buildingKind: BuildingKind.FARM,
      count: 2,
      pos: { ref: 'canal', dx: 0, dz: 0 },
      radius: mocheLength(30),
      hidden: true,
      requires: 'obj_canal',
      title: 'Acto I · Siembra dos chacras regadas junto al canal',
    },
    {
      id: 'a1_luna',
      kind: 'inspect',
      heritageIds: ['moche_huaca_luna'],
      optional: true,
      title: 'Acto I · Visita la Huaca de la Luna, el templo principal del valle',
    },
    // --- Act II: the Luna's rebuild (Uceda & Morales 2010) ---
    {
      id: 'a2_adobes',
      kind: 'deliver',
      resource: 'stone',
      count: 160,
      step: 40,
      heritageId: 'moche_huaca_luna',
      pos: MOCHE_LUNA,
      radius: mocheLength(16),
      hidden: true,
      requires: 'a1_campos',
      title: 'Acto II · Entrega 160 de adobes (piedra en el juego) en la Huaca de la Luna',
    },
    {
      id: 'a2_obra',
      kind: 'hold',
      pos: MOCHE_LUNA,
      radius: mocheLength(14),
      ...MOCHE_WORK_TURN,
      unitKind: UnitKind.WORKER,
      requires: 'a2_adobes',
      afterPhase: 'new_temple_fill',
      hidden: true,
      title: 'Acto II · Rellena el templo viejo con cámaras de adobe',
    },
    {
      id: 'a2_recorrido',
      kind: 'inspect',
      heritageIds: ['moche_frisos', 'moche_nucleo_urbano', 'moche_adobes'],
      optional: true,
      hidden: true,
      title: 'Acto II · Recorre los frisos, el núcleo urbano y los adobes marcados',
    },
    // --- Act III: the frontier ---
    {
      id: 'obj_huacas',
      kind: 'hold',
      pos: MOCHE_PLAZA,
      radius: mocheLength(18),
      time: 90,
      hidden: true,
      requires: 'a2_obra',
      title: 'Acto III · Sostén la plaza de las huacas 90 segundos',
    },
    {
      id: 'obj_intercambio',
      kind: 'deliver',
      heritageId: 'moche_huaca_luna',
      pos: MOCHE_LUNA,
      resource: 'silver',
      count: 250,
      hidden: true,
      requires: 'obj_huacas',
      title: 'Acto IV · Ofrenda 250 de plata en la Huaca de la Luna para sellar la alianza',
    },
    {
      id: 'bonus_intercambio',
      kind: 'deliver',
      heritageId: 'moche_huaca_luna',
      pos: MOCHE_LUNA,
      resource: 'silver',
      count: 400,
      optional: true,
      hidden: true,
      requires: 'obj_huacas',
      title: 'Acto IV · Ofrenda mayor: completa 400 de plata en la Huaca de la Luna',
    },
    {
      // The Recuay raids come from one camp on the route to the sierra: taking it is the aggressive answer,
      // optional because the mission is about holding the valley, not conquering the highlands.
      id: 'bonus_campamento',
      kind: 'destroy',
      entityTag: 'campamento_recuay',
      optional: true,
      hidden: true,
      requires: 'obj_huacas',
      title: 'Acto III · Arrasa el campamento recuay de la ruta de la sierra',
    },
    {
      // A closing beat after the required exchange: it gives the optional 400 a real window instead of
      // ending the mission the instant the 250th silver arrives.
      id: 'obj_cierre',
      kind: 'hold',
      pos: MOCHE_PLAZA,
      radius: mocheLength(18),
      time: 45,
      hidden: true,
      requires: 'obj_intercambio',
      title: 'Acto IV · Sostén la plaza de las huacas mientras se cierra el intercambio',
    },
  ],
  triggers: [
    {
      id: 't_dial_0',
      condition: { type: 'time', seconds: 10 },
      effects: [
        {
          type: 'act',
          kicker: 'Acto I · El valle',
          title: 'El agua del valle',
          image: 'media/moche/intro-valle.webp',
          text: 'El canal alimenta los campos y las huacas. Ábrelo y siembra chacras regadas: sin cosechas no hay adoberos ni ofrendas.',
        },
        {
          type: 'dialogue',
          text: 'El agua del canal sostiene los campos y las huacas. ¡Nadie entra al valle sin nuestro permiso!',
        },
      ],
    },
    {
      id: 't_canal',
      condition: { type: 'objective', objectiveId: 'obj_canal', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'La compuerta está abierta y el agua llega a los campos. Siembra dos chacras junto al canal.',
        },
        { type: 'objective', objectiveId: 'a1_campos', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_campos',
      condition: { type: 'objective', objectiveId: 'a1_campos', state: 'completed' },
      effects: [
        // Water for the mud: the adobe makers set up their yard beside the Huaca de la Luna.
        { type: 'site_phase', phase: 'adobe_yard' },
        {
          type: 'act',
          kicker: 'Acto II · La obra de la Luna',
          title: 'Un templo sobre otro',
          image: 'media/moche/intro-huacas.webp',
          text: 'Cada generación rellenó el templo de la Luna y levantó otro encima. Lleva adobes al templo y mantén a la cuadrilla trabajando: el templo viejo quedará sellado dentro del nuevo.',
        },
        {
          type: 'dialogue',
          text: 'Los adoberos ya tienen barro junto a la Huaca de la Luna. Muchos adobes llevan marcas de fabricante, que suelen leerse como la señal de los grupos que aportaban su trabajo.',
          duration: 9,
        },
        { type: 'objective', objectiveId: 'a2_adobes', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a2_recorrido', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_adobes',
      condition: { type: 'objective', objectiveId: 'a2_adobes', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Los adobes están al pie del templo. Deja obreros en la obra y comida en la reserva: la cuadrilla rellena las salas del templo viejo.',
        },
        { type: 'objective', objectiveId: 'a2_obra', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_obra',
      condition: { type: 'objective', objectiveId: 'a2_obra', state: 'completed' },
      effects: [
        // The fill rises over the old temple: the rebuild is now under way.
        { type: 'site_phase', phase: 'new_temple_fill' },
        {
          type: 'act',
          kicker: 'Acto III · La frontera',
          title: 'Las huacas',
          image: 'media/moche/cine-plaza.webp',
          text: 'El relleno cubre el templo viejo. La obra atrae a la sierra: la plaza entre las huacas debe resistir las incursiones recuay.',
        },
        // The first column answers the rising temple.
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 6 },
            { kind: UnitKind.MUSKETEER, count: 2 },
          ],
          formation: 'host',
          spawn: MOCHE_COLUMN_SOUTHEAST,
          pos: MOCHE_PLAZA,
          target: MOCHE_PLAZA,
          radius: mocheLength(6),
        },
        { type: 'dialogue', text: '¡Los recuay bajan por la quebrada del sureste! Asegura la plaza entre las huacas.' },
        { type: 'objective', objectiveId: 'obj_huacas', state: 'activate' },
      ],
    },
    {
      id: 't_huacas',
      condition: { type: 'objective', objectiveId: 'obj_huacas', state: 'completed' },
      effects: [
        {
          type: 'act',
          kicker: 'Acto IV · El intercambio',
          title: 'El intercambio con la sierra',
          image: 'media/moche/intro-sierra.webp',
          text: 'La plaza resiste. La alianza con los señores de la sierra se sella con ofrendas en la Huaca de la Luna, el templo principal: plata y cerámica fina por prestigio.',
        },
        {
          type: 'dialogue',
          text: 'La plaza resiste y el relleno ya cubre el templo antiguo. Lleva las ofrendas a la Huaca de la Luna para sellar la alianza con la sierra.',
        },
        { type: 'objective', objectiveId: 'obj_intercambio', state: 'activate' },
        { type: 'objective', objectiveId: 'bonus_intercambio', state: 'activate' },
        { type: 'objective', objectiveId: 'bonus_campamento', state: 'activate', announce: true },
        // The escalation arrives with the act that opens it, not on a clock the player cannot influence.
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 4 },
            { kind: UnitKind.MUSKETEER, count: 2 },
          ],
          formation: 'host',
          spawn: MOCHE_COLUMN_EAST,
          pos: MOCHE_PLAZA,
          target: MOCHE_PLAZA,
          radius: mocheLength(6),
        },
        { type: 'dialogue', text: 'Otra columna recuay rodea el Cerro Blanco. ¡Refuerza el flanco este!' },
      ],
    },
    {
      id: 't_intercambio',
      condition: { type: 'objective', objectiveId: 'obj_intercambio', state: 'completed' },
      effects: [
        // The alliance sealed, the new temple is finished and its façade painted.
        { type: 'site_phase', phase: 'new_temple' },
        {
          type: 'dialogue',
          text: 'La alianza queda sellada y el templo nuevo luce sus frisos. La plaza entre las huacas debe quedar asegurada antes de dar el valle por sostenido.',
        },
        // The last column comes up the valley from the south once the offering is sealed: with the south-east
        // entries closer than the old northern ones, it no longer lands on the plaza together with the east one.
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 7 },
            { kind: UnitKind.MUSKETEER, count: 2 },
          ],
          formation: 'host',
          spawn: MOCHE_COLUMN_SOUTH,
          pos: MOCHE_PLAZA,
          target: MOCHE_PLAZA,
          radius: mocheLength(6),
        },
        { type: 'dialogue', text: 'Una última columna recuay sube por el valle desde el sur. ¡Sostén la plaza!' },
        { type: 'objective', objectiveId: 'obj_cierre', state: 'activate', announce: true },
      ],
    },
    {
      // While the plaza is held, the sierra keeps testing it: two small bands come down the east flank (the
      // first with the opening column, the second 40 s later).
      id: 't_huacas_hostigamiento',
      condition: { type: 'objective', objectiveId: 'obj_huacas', state: 'activate' },
      repeat: true,
      cooldown: 40,
      maxFires: 2,
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: [{ kind: UnitKind.SOLDIER, count: 3 }],
          formation: 'host',
          spawn: MOCHE_COLUMN_EAST,
          pos: MOCHE_PLAZA,
          target: MOCHE_PLAZA,
          radius: mocheLength(6),
        },
      ],
    },
    {
      // While the silver is gathered, raiders go for the valley's fields and workers, not the plaza: the
      // exchange has to be defended too. The first band waits a beat after the act card.
      id: 't_saqueo',
      condition: { type: 'objective', objectiveId: 'obj_intercambio', state: 'activate' },
      repeat: true,
      cooldown: 60,
      maxFires: 2,
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 3 },
            { kind: UnitKind.MUSKETEER, count: 1 },
          ],
          formation: 'host',
          spawn: MOCHE_COLUMN_SOUTH,
          pos: { ref: 'player', dx: 0, dz: 0 },
          target: { ref: 'player', dx: 0, dz: 0 },
          radius: mocheLength(6),
        },
        { type: 'dialogue', text: 'Una partida recuay baja a saquear los campos del valle. ¡Protege a los obreros!' },
      ],
    },
    {
      id: 't_campamento',
      condition: { type: 'objective', objectiveId: 'bonus_campamento', state: 'completed' },
      effects: [
        { type: 'resources', player: 0, amount: { silver: 120 } },
        {
          type: 'dialogue',
          text: 'El campamento recuay cae y su botín queda en el valle. La sierra pierde su base más cercana.',
        },
      ],
    },
    {
      id: 't_cierre',
      condition: { type: 'objective', objectiveId: 'obj_cierre', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'La plaza y el intercambio quedan en pie. Los valles moche sostienen su orden frente a la sierra.',
        },
      ],
    },
  ],
};
