import { WARI_SCENERY } from '../../../model/defs/sceneryLabels';
import { Era, CivId, HistoricalPeriod, UnitKind, BuildingKind } from '../../../core/types';
import type { CityDef } from '../../City';
import type { MissionDef } from '../../types';
import { CITY_BUILDING_SCALE } from '../cityBuildingScale';
import { WARI_MAP_SIZE, wariLength } from '../../../model/defs/wariSite';
import {
  WARI_BAUL,
  WARI_BAUL_TIAHUANACO,
  WARI_CHEQO_WASI,
  WARI_CITY_ANCHOR,
  WARI_CONCHOPATA,
  WARI_CONCHOPATA_TEMPLE_D,
  WARI_ENCLOSURE,
  WARI_MORADUCHAYUQ,
} from '../../../model/defs/wariChancaCity';

// The places of the mission, in world metres on the 320 m map: Conchopata in the south-west, the capital in
// the middle, the two provincial nodes east and north-east and Cerro Baúl on the southern route. They are
// shared by the layout, the objectives and the cinema map.
const WARI_BASE = { x: WARI_CONCHOPATA.x / WARI_MAP_SIZE, z: WARI_CONCHOPATA.z / WARI_MAP_SIZE };
const WARI_SITE_FOCUS = { x: WARI_CITY_ANCHOR.x / WARI_MAP_SIZE, z: WARI_CITY_ANCHOR.z / WARI_MAP_SIZE };
// The junction south of the capital where the provincial roads meet.
const WARI_JUNCTION_OFFSET = { dx: 0, dz: wariLength(14) };
// Node A is the southern provincial centre, on the way to the enclave; node B the northern one.
const WARI_NODE_A_OFFSET = { dx: wariLength(38), dz: wariLength(34) };
const WARI_NODE_B_OFFSET = { dx: wariLength(40), dz: -wariLength(32) };
const WARI_BONUS_OFFSET = { dx: -wariLength(40), dz: -wariLength(10) };
// Objective anchors are absolute world points, so they resolve the same in the graphical game and in the
// headless contract (where `ref: 'site'` has no spawned site to point at).
const world = (p: { x: number; z: number }) => ({ dx: p.x, dz: p.z });
const WARI_NODE_A = world({
  x: WARI_CITY_ANCHOR.x + WARI_NODE_A_OFFSET.dx,
  z: WARI_CITY_ANCHOR.z + WARI_NODE_A_OFFSET.dz,
});
const WARI_NODE_B = world({
  x: WARI_CITY_ANCHOR.x + WARI_NODE_B_OFFSET.dx,
  z: WARI_CITY_ANCHOR.z + WARI_NODE_B_OFFSET.dz,
});
const WARI_BONUS_NODE = world({
  x: WARI_CITY_ANCHOR.x + WARI_BONUS_OFFSET.dx,
  z: WARI_CITY_ANCHOR.z + WARI_BONUS_OFFSET.dz,
});
const WARI_JUNCTION = world({
  x: WARI_CITY_ANCHOR.x + WARI_JUNCTION_OFFSET.dx,
  z: WARI_CITY_ANCHOR.z + WARI_JUNCTION_OFFSET.dz,
});
const WARI_BAUL_AT = world(WARI_BAUL);
const WARI_TIAHUANACO_AT = world(WARI_BAUL_TIAHUANACO);
// Moraduchayuq, where the old temple is razed and the patio groups go up (WARI_MORADUCHAYUQ in
// wariChancaCity.ts). The works' circle is wider on the 320 m map.
const WARI_PATIOS = world(WARI_MORADUCHAYUQ);
// The administrative sector and the funerary chambers, raised after the patios.
const WARI_SECTOR_AT = world(WARI_ENCLOSURE);
const WARI_CHEQO_AT = world(WARI_CHEQO_WASI);
// The plaza offering.
const WARI_PLAZA_AT = world(WARI_CITY_ANCHOR);
// The fields the canal waters, south of Conchopata.
const WARI_FIELDS_AT = { dx: 0.26 * WARI_MAP_SIZE, dz: 0.76 * WARI_MAP_SIZE };
// The outcrops beside the road from Conchopata to the capital, on known ground.
const WARI_QUARRIES_AT = { dx: 0.327 * WARI_MAP_SIZE, dz: 0.556 * WARI_MAP_SIZE };

/**
 * Ground Conchopata knows from the start: its houses, its fields and their canal, and the road to the capital. The
 * provincial centres and Cerro Baúl are still to be found. The extent is the game's.
 */
const WARI_HOME_GROUND = [
  { ...world(WARI_CONCHOPATA), radius: 56 },
  { ...WARI_FIELDS_AT, radius: 48 },
  { dx: 128, dz: 196, radius: 42 },
  { ...world(WARI_CITY_ANCHOR), radius: 50 },
] as const;

// A construction turn as at Caral: the masons stay on the works and eat from the depósito's stores.
const WARI_WORK_TURN = {
  time: 20,
  consume: { resource: 'food', perSecond: 1.2, store: BuildingKind.MILL },
} as const;

// The capital's own centre, where the caravans load: on the open shelf south of the ceremonial core.
const WARI_SEAT = world({ x: WARI_CITY_ANCHOR.x + 1, z: WARI_CITY_ANCHOR.z + 45 });
const WARI_SEAT_RADIUS = 24;
// The two residential sectors of the capital, by their water.
const WARI_HOMES_NORTH = world({ x: WARI_CITY_ANCHOR.x - 28.8, z: WARI_CITY_ANCHOR.z - 32 });
const WARI_HOMES_SOUTH = world({ x: WARI_CITY_ANCHOR.x - 28.8, z: WARI_CITY_ANCHOR.z + 32 });
/** The centres whose bond the acts ask for. */
const WARI_PROVINCES = ['sur', 'norte'] as const;
const WARI_BOND = { close: 80, held: 60 } as const;
/** Seconds of drought the network has to hold, in each of the two acts. */
const WARI_HOLD = 60;
/**
 * Sharing the store in the drought. The Quelccaya ice records the dry years (c. AD 562–594), before Wari's height; who
 * was given food, who left and how much of either are the game's (docs/historia/campanas/wari_tiahuanaco.md).
 * `time` is 100 real seconds at the campaign pace: the walk from Conchopata to the capital and the work there take
 * about 65 game seconds, and the player has to read the choice first. It may outlast Act III's hold (`WARI_HOLD`);
 * the drought goes on in Act IV, so the decision still stands there.
 */
const WARI_SHARE = { time: 150, crew: 3, bond: 18, home: 15 } as const;
/** Between Conchopata's seat and its temple: nobody waiting at the seat takes the decision by standing still. */
const WARI_LARDER_AT = { dx: 93, dz: 213 } as const;
/** The townspeople, as figures: whoever rebuilds a house, walks the streets or leaves in the drought. */
const WARI_PEOPLE = ['wari_worker_f', 'wari_worker_m'] as const;
const WARI_LEAVING = { to: { dx: 20, dz: 262 }, people: WARI_PEOPLE } as const;
/** The leaders' toast in the capital while the three centres are held (Act IV). */
const WARI_TOAST = { chicha: 4, bond: 12 } as const;
const WARI_FEAST = { chicha: 4, vasijas: 4 } as const;

/**
 * The living city (`City`): Conchopata's potters, the capital's weavers and brewers, and the provincial centres
 * their work keeps close. The state rules through local people and no war is documented, so its hold on a centre is
 * a bond that cools down, faster under the drought. Chicha spoils on the road: the leaders come to drink it. How
 * fast bonds cool, what a centre asks and what it returns are game numbers
 * (docs/historia/campanas/wari_tiahuanaco.md).
 */
const WARI_CITY: CityDef = {
  startsAfter: 'a1_deposito',
  homes: {
    levels: [
      {
        name: 'Cuarto de piedra y barro',
        icon: '🛖',
        families: 1,
        population: 5,
        needs: [],
        model: { type: 'house_wari_room', scale: 1 },
      },
      {
        name: 'Casa con patio',
        icon: '🏠',
        families: 2,
        population: 7,
        needs: ['water', 'food'],
        model: { type: 'house_wari_yard', scale: 1 },
      },
      {
        // The planned unit of the capital (Isbell, Brewster-Wray and Spickard 1991).
        name: 'Grupo de patio',
        icon: '🏘️',
        families: 3,
        population: 9,
        needs: ['water', 'food', 'household', 'workshop'],
        model: { type: 'house_wari_patio', scale: 1 },
      },
    ],
    // Conchopata renewed its rooms by demolition and rebuilding, over carefully buried ones (Tschauner and Isbell
    // 2012); that one family goes from room to patio group, in seconds, is the game's.
    builders: WARI_PEOPLE,
    waterReach: 24,
    // Conduits brought water into the capital; where each one ran is not known, so its two residential sectors and
    // the seat have it.
    springs: [
      { at: WARI_HOMES_NORTH, radius: 24 },
      { at: WARI_HOMES_SOUTH, radius: 24 },
      { at: WARI_SEAT, radius: 24 },
    ],
    workshopReach: 40,
    every: 55,
    patience: 90,
    dryPatience: 150,
    handsPace: 0.04,
    handsMax: 0.5,
  },
  // Canals brought drinking water to Wari's towns (Tschauner and Isbell 2012); who went, how many, their paths and
  // the jar are the game's. In the capital they only go to the workshops: where its water came out is not known.
  streets: {
    title: 'Vecinos de Wari',
    detail: 'Van por agua al canal o al taller',
    people: WARI_PEOPLE,
    familiesEach: 3.3,
    max: 6,
    vessel: 'jar',
    soil: 0xa88a58,
    ground: [
      { ...WARI_BASE, z: WARI_BASE.z + 0.01, rx: 0.12, rz: 0.115 },
      // The capital's quarters, west and south of the ceremonial core.
      { x: WARI_SITE_FOCUS.x - 0.06, z: WARI_SITE_FOCUS.z + 0.06, rx: 0.12, rz: 0.17 },
    ],
  },
  foodPerFamily: 0.1,
  household: { good: 'vasijas', lasts: 700, after: 'a1_excedente' },
  words: {
    food: {
      icon: '🌽',
      label: 'Comida',
      advice: 'Las familias pasan hambre: manda más obreros a los andenes.',
    },
    household: {
      icon: '🏺',
      label: 'Vasijas',
      advice: 'Faltan vasijas en las casas: los talleres de alfareros necesitan leña.',
    },
  },
  workshops: [
    { good: 'vasijas', building: BuildingKind.INSTITUTE, time: 16, cost: { wood: 6 }, cap: 10, icon: '🏺' },
    // The fibre is the herders', who eat from the store.
    { good: 'tunicas', building: BuildingKind.SAWMILL, time: 22, cost: { food: 14 }, cap: 8, icon: '🧵' },
    // Molle berries and maize: the molle bears fruit all year and stands the drought (Williams et al. 2019).
    { good: 'chicha', building: BuildingKind.SMELTER, time: 20, cost: { wood: 8, food: 4 }, cap: 8, icon: '🍶' },
  ],
  growth: { min: 60, every: 50, maxWorkers: 18 },
  decline: { below: 30, every: 45, minWorkers: 6 },
  droughtDries: true,
  provinces: {
    seat: WARI_SEAT,
    seatRadius: WARI_SEAT_RADIUS,
    centres: [
      {
        id: 'sur',
        name: 'Centro del sur',
        at: WARI_NODE_A,
        radius: wariLength(16),
        asks: { tunicas: 1, vasijas: 1 },
        // What each centre misses in the dry years is the game's: it makes the two of them ask for different work.
        droughtAsks: { vasijas: 2 },
        gives: { food: 40, silver: 15 },
      },
      {
        id: 'norte',
        name: 'Centro del norte',
        at: WARI_NODE_B,
        radius: wariLength(16),
        asks: { tunicas: 1, vasijas: 1 },
        droughtAsks: { tunicas: 2 },
        gives: { stone: 40, silver: 15 },
      },
      {
        id: 'oeste',
        name: 'Centro del oeste',
        at: WARI_BONUS_NODE,
        radius: wariLength(16),
        asks: { tunicas: 1 },
        gives: { wood: 30, silver: 15 },
      },
      {
        // Baúl made its own pots from clay nearby (Williams et al. 2019): only cloth takes the southern road.
        id: 'baul',
        name: 'Cerro Baúl',
        at: WARI_BAUL_AT,
        radius: 28,
        asks: { tunicas: 1 },
        gives: { silver: 35 },
      },
    ],
    bond: 16,
    fade: 0.15,
    droughtFade: 2,
    steady: { tech: 'quipus_watchers', fade: 0.7 },
    // The pots of the houses and of the feasts stay home; the cloth is made for the road.
    reserve: { vasijas: 4 },
  },
  // The leaders of the centres, feasted in the capital's patios.
  visitors: {
    stages: [
      { after: 'a3_red', people: 6 },
      { after: 'a3_vinculos', people: 9 },
    ],
    until: 'a4_sequia',
    every: 90,
    patience: 75,
    stay: 25,
    foodEach: 5,
    serves: { chicha: 3, vasijas: 6 },
    gives: { silver: 2 },
    bond: 8,
    icon: '🪶',
  },
};

export const m4Wari: MissionDef = {
  id: 'm4_wari',
  title: 'El Horizonte Medio',
  subtitle: 'Horizonte Medio · c. 600–1000 d.C.',
  history:
    'Wari, desde el valle de Ayacucho, levanta uno de los primeros estados expansivos andinos: centros provinciales planificados, unidos por caminos y sostenidos por andenes, talleres y caravanas. En el mismo valle, Conchopata crece como asentamiento productivo y ceremonial. Al sur, Tiahuanaco domina el altiplano y comparte con Wari la imagen del dios de los báculos.\n' +
    'La misión comprime el territorio: Conchopata está a unos 10 km de la capital y Cerro Baúl a unos 550–600 km al sureste, en Moquegua. No hay una guerra única documentada: tu ciudad y lo que hacen sus talleres mantienen unida la red.',
  victory:
    'Los centros siguen cerca de la capital y Cerro Baúl celebra su banquete. El Horizonte Medio transforma los Andes centrales: hacia 1000–1100 d.C. los grandes centros wari y tiahuanaco se debilitan y el Intermedio Tardío reorganiza el territorio.',
  defeat: 'La ciudad se queda sin gente y sus centros se alejan de la esfera wari.',
  period: HistoricalPeriod.MIDDLE_HORIZON,
  tutorial: true,
  modelMission: true,
  narrator: 'Voz de los Andes',
  farewell: [
    {
      pos: world(WARI_CONCHOPATA),
      raised: { kind: BuildingKind.HOUSE, radius: 40, given: 3 },
      zoom: 60,
      seconds: 4,
      title: 'Conchopata',
      text: 'Levantaste {count} casas. Aquí los cuartos viejos se enterraban con cuidado, y se volvía a construir encima.',
    },
    {
      // Between the ceremonial core and the quarter the player's dwellings stand in.
      pos: world({ x: WARI_CITY_ANCHOR.x - 10, z: WARI_CITY_ANCHOR.z + 14 }),
      zoom: 96,
      seconds: 5,
      title: 'La capital',
      text: 'Patio a patio creció una de las mayores ciudades de los Andes antiguos. Casi toda sigue bajo tierra.',
    },
    {
      pos: WARI_NODE_A,
      raised: { kind: BuildingKind.MARKET, radius: wariLength(16) },
      zoom: 48,
      seconds: 4,
      title: 'Un centro de provincia',
      text: 'Lejos de la capital, los centros repetían sus mismos patios y galerías.',
    },
    {
      pos: WARI_BAUL_AT,
      zoom: 66,
      seconds: 5,
      title: 'Cerro Baúl',
      text: 'Wari y Tiahuanaco vivieron aquí a la vista uno del otro. No se conoce una guerra entre ellos.',
    },
  ],
  introStyle: 'cinema',
  intro: [
    {
      kicker: 'VALLE DE AYACUCHO · c. 600–1000 d.C.',
      title: 'El Horizonte Medio',
      text: 'Wari, para muchos arqueólogos el primer estado expansivo andino, levanta centros planificados unidos por caminos. El templo en D, los patios rodeados de galerías y los grandes recintos amurallados articulan culto, administración y vida de élite.',
      seconds: 12,
      source: 'docs/historia/campanas/wari_tiahuanaco.md',
      image: 'media/wari/cine-complejo.webp',
      motion: 'push',
    },
    {
      kicker: 'UNA RED, NO UN SOLO LUGAR',
      title: 'El territorio wari',
      text: 'Conchopata produce y celebra junto a la capital; los centros provinciales articulan el resto. El mapa comprime ese territorio: las distancias reales son mucho mayores. Al sureste, en Cerro Baúl, Wari convivió con colonias tiahuanaco.',
      seconds: 13,
      source: 'docs/historia/campanas/wari_tiahuanaco.md',
      map: {
        // From Conchopata to the capital, the provincial nodes and the southern enclave.
        view: { x: 40, z: 70, size: 250 },
        marks: [
          {
            x: WARI_SITE_FOCUS.x * WARI_MAP_SIZE,
            z: WARI_SITE_FOCUS.z * WARI_MAP_SIZE - 12,
            label: 'Complejo Wari',
            side: 'place',
          },
          {
            x: WARI_BASE.x * WARI_MAP_SIZE,
            z: WARI_BASE.z * WARI_MAP_SIZE + 8,
            label: 'Conchopata',
            side: 'player',
            delay: 0.6,
          },
          { x: WARI_BAUL.x - 10, z: WARI_BAUL.z, label: 'Cerro Baúl', side: 'place', delay: 4.6 },
        ],
        routes: [
          {
            side: 'player',
            label: 'Camino',
            points: [
              { x: WARI_BASE.x * WARI_MAP_SIZE + 4, z: WARI_BASE.z * WARI_MAP_SIZE - 4 },
              { x: WARI_SITE_FOCUS.x * WARI_MAP_SIZE, z: WARI_SITE_FOCUS.z * WARI_MAP_SIZE },
            ],
            delay: 1.2,
          },
          {
            side: 'player',
            points: [
              { x: WARI_SITE_FOCUS.x * WARI_MAP_SIZE, z: WARI_SITE_FOCUS.z * WARI_MAP_SIZE },
              {
                x: WARI_SITE_FOCUS.x * WARI_MAP_SIZE + wariLength(38),
                z: WARI_SITE_FOCUS.z * WARI_MAP_SIZE + wariLength(34),
              },
            ],
            delay: 2.6,
          },
          {
            side: 'player',
            points: [
              { x: WARI_SITE_FOCUS.x * WARI_MAP_SIZE, z: WARI_SITE_FOCUS.z * WARI_MAP_SIZE },
              {
                x: WARI_SITE_FOCUS.x * WARI_MAP_SIZE + wariLength(40),
                z: WARI_SITE_FOCUS.z * WARI_MAP_SIZE - wariLength(32),
              },
            ],
            delay: 3.8,
          },
          {
            side: 'player',
            label: 'Ruta del sur',
            dashed: true,
            points: [
              {
                x: WARI_SITE_FOCUS.x * WARI_MAP_SIZE + wariLength(38),
                z: WARI_SITE_FOCUS.z * WARI_MAP_SIZE + wariLength(34),
              },
              { x: WARI_BAUL.x, z: WARI_BAUL.z },
            ],
            delay: 5.6,
          },
        ],
      },
    },
    {
      kicker: 'TU RED',
      title: 'La ciudad y el estado',
      text: 'Empiezas en Conchopata: da a las familias agua, comida y vasijas, y sus casas crecerán. En la capital se teje y se elabora chicha. Las caravanas llevan lo que hacen tus talleres a los centros de provincia: así siguen cerca, porque aquí no hay un ejército que los obligue.',
      seconds: 18,
      source: 'docs/historia/campanas/wari_tiahuanaco.md',
      image: 'media/wari/cine-camino.webp',
      motion: 'pan-right',
    },
  ],
  epilogueImage: 'media/wari/intro-epilogo.webp',
  playerCiv: CivId.WARI,
  enemyCiv: CivId.TIAHUANACO,
  region: 'high_andes',
  // Conchopata and the capital sit in a semi-arid valley at ~2700 m: the vicuña is a puna animal and alpacas are
  // herded, not wild, so the hunt is deer and the scatter keeps llamas (herds) and condors.
  fauna: { hunt: 'deer', weights: { alpaca: 0, vicuna: 0 } },
  map: { seed: 800, type: 'andes', size: WARI_MAP_SIZE },
  // 320 m on the Caral recipe (model-mission-pattern.md §3): a worker crosses in ≈2:28.
  unitSpeedScale: 0.9,
  buildingScale: CITY_BUILDING_SCALE,
  layout: {
    scenery: WARI_SCENERY,
    labels: [
      { text: 'Conchopata', ...WARI_BASE, kind: 'settlement' },
      { text: 'Complejo Wari', ...WARI_SITE_FOCUS, kind: 'settlement' },
      { text: 'Centro provincial', x: WARI_SITE_FOCUS.x + 0.21, z: WARI_SITE_FOCUS.z - 0.17, kind: 'settlement' },
      { text: 'Cerro Baúl', x: WARI_BAUL.x / WARI_MAP_SIZE, z: WARI_BAUL.z / WARI_MAP_SIZE, kind: 'settlement' },
      { text: 'Valle de Ayacucho', x: 0.34, z: 0.76, kind: 'region' },
      { text: 'Puna de Ayacucho', x: 0.72, z: 0.1, kind: 'region' },
      { text: 'Ruta hacia Moquegua', x: 0.8, z: 0.7, kind: 'region' },
    ],
    // Act I opens by the Conchopata settlement and its fields.
    opening: { x: 0.28, z: 0.72 },
    base: { ...WARI_BASE },
    site: {
      id: 'wari_site',
      y: 5.0,
      focus: { ...WARI_SITE_FOCUS },
      keepout: [
        // The capital, Conchopata and the Baúl mesa.
        { x: WARI_SITE_FOCUS.x, z: WARI_SITE_FOCUS.z, rx: 0.2, rz: 0.17 },
        { x: WARI_BASE.x, z: WARI_BASE.z, rx: 0.07, rz: 0.07 },
        { x: WARI_BAUL.x / WARI_MAP_SIZE, z: WARI_BAUL.z / WARI_MAP_SIZE, rx: 0.09, rz: 0.08 },
        // The provincial nodes are planned clearings: their centres and approaches stay free of scrub.
        {
          x: (WARI_CITY_ANCHOR.x + WARI_NODE_A_OFFSET.dx) / WARI_MAP_SIZE,
          z: (WARI_CITY_ANCHOR.z + WARI_NODE_A_OFFSET.dz) / WARI_MAP_SIZE,
          rx: 0.06,
          rz: 0.05,
        },
        {
          x: (WARI_CITY_ANCHOR.x + WARI_NODE_B_OFFSET.dx) / WARI_MAP_SIZE,
          z: (WARI_CITY_ANCHOR.z + WARI_NODE_B_OFFSET.dz) / WARI_MAP_SIZE,
          rx: 0.06,
          rz: 0.05,
        },
        {
          x: (WARI_CITY_ANCHOR.x + WARI_BONUS_OFFSET.dx) / WARI_MAP_SIZE,
          z: (WARI_CITY_ANCHOR.z + WARI_BONUS_OFFSET.dz) / WARI_MAP_SIZE,
          rx: 0.05,
          rz: 0.05,
        },
      ],
      buildKeepout: [
        // The ceremonial core of the capital and of Conchopata: houses are allowed in the residential zones.
        { x: WARI_SITE_FOCUS.x, z: WARI_SITE_FOCUS.z - 0.03, rx: 0.17, rz: 0.13 },
        {
          x: WARI_CONCHOPATA_TEMPLE_D.x / WARI_MAP_SIZE,
          z: WARI_CONCHOPATA_TEMPLE_D.z / WARI_MAP_SIZE,
          rx: 0.05,
          rz: 0.035,
        },
      ],
      houseZones: [
        // The capital's residential sectors, north-west and south-west of the plaza.
        { x: WARI_SITE_FOCUS.x - 0.09, z: WARI_SITE_FOCUS.z - 0.1, rx: 0.045, rz: 0.045 },
        { x: WARI_SITE_FOCUS.x - 0.09, z: WARI_SITE_FOCUS.z + 0.1, rx: 0.045, rz: 0.045 },
        // Conchopata's dwellings, round the base.
        { x: WARI_BASE.x, z: WARI_BASE.z, rx: 0.045, rz: 0.04 },
      ],
      // The capital opens with its ceremonial core and the old temple: the rest is the player's work.
      phase: 'capital',
    },
    terrain: {
      flats: [
        { name: 'Conchopata y andenes', ...WARI_BASE, rx: 0.1, rz: 0.11 },
        { name: 'Complejo Wari', ...WARI_SITE_FOCUS, rx: 0.15, rz: 0.14 },
        {
          name: 'Centro provincial norte',
          x: WARI_SITE_FOCUS.x + 0.21,
          z: WARI_SITE_FOCUS.z - 0.17,
          rx: 0.08,
          rz: 0.08,
        },
        { name: 'Centro provincial sur', x: WARI_SITE_FOCUS.x + 0.2, z: WARI_SITE_FOCUS.z + 0.18, rx: 0.08, rz: 0.08 },
        {
          name: 'Mesa de Cerro Baúl',
          x: WARI_BAUL.x / WARI_MAP_SIZE,
          z: WARI_BAUL.z / WARI_MAP_SIZE,
          rx: 0.09,
          rz: 0.08,
        },
      ],
    },
    roads: [
      { from: { ref: 'player', dx: 0, dz: 0 }, to: WARI_JUNCTION, width: wariLength(2.5) },
      { from: WARI_JUNCTION, to: { ref: 'site', dx: 0, dz: 0 }, width: wariLength(2.5) },
      { from: WARI_JUNCTION, to: WARI_NODE_A, width: wariLength(2.5) },
      { from: WARI_JUNCTION, to: WARI_NODE_B, width: wariLength(2.5) },
      { from: WARI_NODE_A, to: WARI_NODE_B, width: wariLength(2) },
      { from: WARI_NODE_A, to: WARI_BAUL_AT, width: wariLength(2) },
    ],
    canal: {
      // Wari's highland canals are stone-walled.
      lining: 'stone',
      name: 'Canal de riego del valle',
      // The intake is on the western edge; the gate the player opens sits by Conchopata's fields.
      x: 0.2,
      z: 0.71,
      length: 18,
      path: [
        { x: 0.12, z: 0.66 },
        { x: 0.16, z: 0.68 },
        { x: 0.2, z: 0.71 },
        { x: 0.24, z: 0.75 },
        { x: 0.28, z: 0.78 },
        { x: 0.33, z: 0.8 },
      ],
      width: 1.8,
      // Between Conchopata and its fields. Their place, number and form are the game's.
      crossings: [
        { x: 0.224, z: 0.735 },
        { x: 0.29, z: 0.785 },
      ],
      initiallyOpen: false,
      irrigation: true,
      heritageId: 'wari_canal',
      lockedUntilObjective: 'a1_canal',
    },
    // The Tiwanaku sphere at the southern enclave reuses the documented monumental-complex landmark.
    decor: {
      model: 'tiahuanaco_complex',
      at: 'site',
      dx: WARI_BAUL_TIAHUANACO.x - WARI_CITY_ANCHOR.x,
      dz: WARI_BAUL_TIAHUANACO.z - WARI_CITY_ANCHOR.z,
      yaw: -0.4,
      scale: 0.55,
      label: { title: 'Conjunto tiahuanaco', detalle: 'Vecinos de la frontera del sur; el mapa los acerca' },
    },
    quarries: [
      { x: 0.84, z: 0.12, amount: 300, scale: 2.2 },
      { x: 0.89, z: 0.18, amount: 300, scale: 2.0 },
    ],
  },
  mapOverrides: {
    terrain: { terraceChance: 0.6, riverCount: 0 },
    // The Ayacucho–Huanta valley (~2700–2900 m) is semi-arid, rains December–March, with molle-dominated
    // xerophytic scrub and riverside willows; no pacay (Pulgar Vidal 1987, Quechua baja).
    climate: { aridity: 0.4, moisture: 0.35, temperature: 0.25 },
    vegetation: {
      density: 0.4,
      variants: { molle: 0.85, sauce: 0.15, pacay: 0, broad: 0, needle: 0 },
      coverStyle: 'caral',
      wild: { dry: 0.8, dryScrub: true, highland: true },
      groundCoverWeights: { shrub: 0.25, pebble: 0.2, gravel: 0.15 },
      groundCover: 0.45,
    },
    // No food shrubs: the dossier documents no wild fruit for the valley, and the generic red-berry bush is not a
    // real plant. Food comes from the andenes, the chacras and the hunt.
    // No mines: the silver slot is prestige goods, which nobody digs up. The centres send them and the market
    // changes food, wood or stone for them. The weight stays so that the trees and the stone keep their places.
    resources: { tree: 0.55, mine: 0.7, noMines: true, well: 0.5, hunt: 0.35, berry: 0 },
    culturalLandscape: null,
    // Pale ochre earth, near Caral's: the darker #a89873 read the noon basin dim and muddy at the game camera
    // (luminance 69, Caral's 98); a linear grade can barely lift that once it reaches the screen's sRGB.
    groundTint: '#c8b48e',
    vegetationKit: 'andes',
  },
  atmosphere: {
    fogDensity: 0.001,
    sunWarmth: 1.0,
    skyTint: '#c9d2d4',
    naturalLight: { bounce: '#96866a', ground: { trodden: '#9a7c55', tilled: '#6f573a', stony: '#8a7350' } },
  },
  timeOfDay: 'noon',
  startingEra: Era.TAHUANTINSUYO,
  // Tahuantinsuyo is only the technical level of the Middle Horizon (periods.ts): the stats show the period.
  statsPeriod: true,
  startingResources: { food: 400, wood: 700, silver: 200, stone: 100 },
  start: {
    explored: WARI_HOME_GROUND.map(({ dx, dz, radius }) => ({ pos: { dx, dz }, radius })),
  },
  enemy: { active: false, difficulty: 'easy', aggression: 0 },
  // An administrative network with no enemy on the map: no war camp, no soldiers and no guardian (the
  // briefing says there is no documented war), and no arsenal, stable, pucará, walls or towers.
  allowedBuildings: [
    BuildingKind.HOUSE,
    BuildingKind.FARM,
    BuildingKind.MILL,
    BuildingKind.SAWMILL,
    BuildingKind.SMELTER,
    BuildingKind.INSTITUTE,
    BuildingKind.MARKET,
  ],
  allowedUnits: [UnitKind.WORKER, UnitKind.CARAVAN, UnitKind.SCOUT],
  // The workshops and the capital's centre open with the act that needs them.
  buildingUnlocks: {
    [BuildingKind.INSTITUTE]: 'a1_talleres',
    [BuildingKind.SAWMILL]: 'a2_tejedores',
    [BuildingKind.SMELTER]: 'a2_cerveceria',
    [BuildingKind.MARKET]: 'a3_sede',
  },
  // Prestige goods come back from the centres, so no workshop asks for them.
  buildingCosts: {
    [BuildingKind.INSTITUTE]: { wood: 80 },
    [BuildingKind.SAWMILL]: { wood: 60 },
    [BuildingKind.SMELTER]: { wood: 50, stone: 30 },
    [BuildingKind.MARKET]: { wood: 100, silver: 20 },
  },
  // Wari's farms are the andenes its bonus names: stepped plots, not flat valley fields.
  buildingModels: {
    [BuildingKind.FARM]: { type: 'anden' },
    [BuildingKind.HOUSE]: { type: 'house_wari_room', scale: 1 },
    [BuildingKind.INSTITUTE]: { type: 'institute_wari', scale: 1 },
    [BuildingKind.SAWMILL]: { type: 'sawmill_wari', scale: 1 },
    [BuildingKind.SMELTER]: { type: 'smelter_wari', scale: 1 },
  },
  goodNames: { vasijas: 'Vasijas', tunicas: 'Túnicas de tapiz', chicha: 'Chicha' },
  city: WARI_CITY,
  allowedTechs: ['irrigation_canal', 'quipus_watchers', 'wari_mitimaes', 'wari_ceramics'],
  // The depot takes everything the works and the caravan supply need; the provincial centres keep the rest.
  buildingDropTypes: {
    [BuildingKind.MILL]: ['food', 'wood', 'stone'],
    [BuildingKind.MARKET]: ['food', 'wood'],
    [BuildingKind.SAWMILL]: ['food'],
    [BuildingKind.SMELTER]: ['wood', 'food'],
    [BuildingKind.INSTITUTE]: ['wood'],
  },
  // The silver slot is prestige goods (tapestry, fine pottery, shell), never a coin.
  resourceNames: { silver: 'Bienes de prestigio' },
  resourceIcons: { silver: '🧶' },
  buildingNames: {
    [BuildingKind.MARKET]: 'Centro administrativo wari',
    [BuildingKind.INSTITUTE]: 'Talleres de alfareros',
    [BuildingKind.SMELTER]: 'Cervecería de chicha',
    [BuildingKind.MILL]: 'Depósito',
    [BuildingKind.SAWMILL]: 'Taller de tejedores',
    [BuildingKind.FARM]: 'Andén',
  },
  buildingIcons: {
    [BuildingKind.INSTITUTE]: '🏺',
    [BuildingKind.SAWMILL]: '🧵',
    [BuildingKind.SMELTER]: '🍶',
  },
  objectives: [
    // --- Act I: Conchopata, the productive community ---
    {
      id: 'a1_andenes',
      kind: 'build',
      buildingKind: BuildingKind.FARM,
      count: 3,
      // The terraced fields by the canal: a tight ring round the water, not the whole valley floor.
      pos: WARI_FIELDS_AT,
      radius: 14,
      title: 'Acto I · Prepara tres andenes junto al canal de Conchopata',
    },
    {
      id: 'a1_canal',
      kind: 'canal_open',
      hidden: true,
      title: 'Acto I · Abre la compuerta del canal de riego',
    },
    {
      id: 'a1_deposito',
      kind: 'build',
      buildingKind: BuildingKind.MILL,
      count: 1,
      hidden: true,
      title: 'Acto I · Levanta un depósito para las cosechas',
    },
    {
      id: 'a1_viviendas',
      kind: 'build',
      buildingKind: BuildingKind.HOUSE,
      count: 3,
      // Conchopata already has three houses: the goal asks for new ones.
      newOnly: true,
      pos: world(WARI_CONCHOPATA),
      radius: 30,
      hidden: true,
      title: 'Acto I · Levanta tres viviendas más cerca del canal',
    },
    {
      id: 'a1_talleres',
      kind: 'build',
      buildingKind: BuildingKind.INSTITUTE,
      count: 1,
      hidden: true,
      title: 'Acto I · Construye los talleres de Conchopata',
    },
    {
      id: 'a1_vasijas',
      kind: 'research',
      tech: 'wari_ceramics',
      hidden: true,
      title: 'Acto I · Aprende la técnica de los alfares de Conchopata',
    },
    {
      id: 'a1_excedente',
      kind: 'city',
      city: { families: 5, goods: { vasijas: 3 } },
      hidden: true,
      title: 'Acto I · Haz crecer Conchopata: 5 familias y 3 vasijas guardadas',
    },
    {
      id: 'a1_templo_d',
      kind: 'inspect',
      heritageIds: ['wari_conchopata_d'],
      optional: true,
      title: 'Acto I · Visita el templo en D de Conchopata',
      reward: 'Solo historia: qué se hacía en el templo en D',
    },
    // --- Act II: the capital ---
    {
      id: 'a2_acopio',
      kind: 'gather',
      stockpile: { stone: 160, wood: 100, food: 150 },
      // The ring marks the stone by the road; the stockpile counts in the depot.
      pos: WARI_QUARRIES_AT,
      radius: 18,
      hidden: true,
      title: 'Acto II · Reúne en el depósito: 160 de piedra, 100 de madera y 150 de comida',
    },
    {
      // The old sunken temple is dismantled before the patio groups go up over it: the first work turn.
      id: 'a2_desmonte',
      kind: 'hold',
      pos: WARI_PATIOS,
      radius: 22,
      ...WARI_WORK_TURN,
      unitKind: UnitKind.WORKER,
      raisesPhase: 'patio_works',
      afterPhase: 'patio_works',
      hidden: true,
      title: 'Acto II · Desmonta el viejo templo hundido de Moraduchayuq',
    },
    {
      id: 'a2_piedra',
      kind: 'deliver',
      resource: 'stone',
      count: 100,
      step: 50,
      heritageId: 'wari_moraduchayuq',
      pos: WARI_PATIOS,
      radius: 24,
      hidden: true,
      title: 'Acto II · Entrega 100 de piedra para los muros de Moraduchayuq',
    },
    {
      id: 'a2_obra',
      kind: 'hold',
      pos: WARI_PATIOS,
      radius: 22,
      ...WARI_WORK_TURN,
      consume: { ...WARI_WORK_TURN.consume, materials: { stone: 50 } },
      unitKind: UnitKind.WORKER,
      afterPhase: 'patio_groups',
      raisesPhase: 'patio_groups',
      requires: 'a2_piedra',
      hidden: true,
      title: 'Acto II · Levanta los patios y galerías de Moraduchayuq',
    },
    {
      id: 'a2_sector',
      kind: 'hold',
      pos: WARI_SECTOR_AT,
      radius: 24,
      time: 20,
      consume: { resource: 'food', perSecond: 1.0, store: BuildingKind.MILL, materials: { stone: 50, wood: 30 } },
      unitKind: UnitKind.WORKER,
      awaitsCall: true,
      startsAt: { heritageId: 'wari_galeria', label: '🏗️ Iniciar construcción' },
      raisesBuild: 'wari_galeria',
      requires: 'a2_obra',
      hidden: true,
      title: 'Acto II · Levanta el recinto administrativo y sus galerías',
    },
    {
      id: 'a2_cheqo',
      kind: 'hold',
      pos: WARI_CHEQO_AT,
      radius: 22,
      time: 15,
      consume: { resource: 'food', perSecond: 1.0, store: BuildingKind.MILL, materials: { stone: 50 } },
      unitKind: UnitKind.WORKER,
      awaitsCall: true,
      startsAt: { heritageId: 'wari_cheqo_wasi', label: '🏗️ Iniciar construcción' },
      raisesBuild: 'wari_cheqo_wasi',
      requires: 'a2_obra',
      optional: true,
      hidden: true,
      title: 'Acto II · Acondiciona las cámaras de Cheqo Wasi',
      reward: 'Las cámaras quedan en pie en tu capital',
    },
    {
      id: 'a2_viviendas',
      kind: 'build',
      buildingKind: BuildingKind.HOUSE,
      count: 4,
      newOnly: true,
      pos: { dx: 0.47 * WARI_MAP_SIZE, dz: 0.55 * WARI_MAP_SIZE },
      radius: 32,
      hidden: true,
      title: 'Acto II · Levanta cuatro viviendas en la capital',
    },
    {
      id: 'a2_tejedores',
      kind: 'build',
      buildingKind: BuildingKind.SAWMILL,
      count: 1,
      pos: WARI_HOMES_SOUTH,
      radius: 40,
      hidden: true,
      title: 'Acto II · Levanta el taller de tejedores en la capital',
    },
    {
      id: 'a2_cerveceria',
      kind: 'build',
      buildingKind: BuildingKind.SMELTER,
      count: 1,
      pos: WARI_HOMES_SOUTH,
      radius: 40,
      hidden: true,
      title: 'Acto II · Levanta una cervecería de chicha en la capital',
    },
    {
      id: 'a2_chicha',
      kind: 'city',
      city: { goods: { ...WARI_FEAST } },
      requires: 'a2_cerveceria',
      hidden: true,
      title: 'Acto II · Prepara el banquete: 4 de chicha y 4 vasijas',
    },
    {
      id: 'a2_ofrenda',
      kind: 'hold',
      pos: WARI_PLAZA_AT,
      radius: 20,
      time: 15,
      minUnits: 3,
      unitKind: UnitKind.WORKER,
      consume: { resource: 'food', perSecond: 1, store: BuildingKind.MILL, materials: { wood: 30 } },
      requiresAll: ['a2_sector', 'a2_viviendas', 'a2_tejedores', 'a2_chicha'],
      hidden: true,
      title: 'Acto II · Reúne a la ciudad y celebra la ofrenda en la plaza',
    },
    {
      id: 'a2_recorrido',
      kind: 'inspect',
      heritageIds: ['wari_cheqo_wasi', 'wari_galeria', 'wari_mural'],
      // Nobody is sent to see chambers and courts that are not built yet.
      requiresAll: ['a2_sector', 'a2_cheqo'],
      optional: true,
      hidden: true,
      inspectRadius: 10,
      title: 'Acto II · Recorre la capital: Cheqo Wasi, los grandes recintos y los muros pintados',
      reward: 'Solo historia: cómo era la capital wari',
    },
    // --- Act III: the territorial network ---
    {
      id: 'a3_sede',
      kind: 'build',
      buildingKind: BuildingKind.MARKET,
      count: 1,
      pos: WARI_SEAT,
      radius: WARI_SEAT_RADIUS,
      requires: 'a2_ofrenda',
      hidden: true,
      title: 'Acto III · Centro en la capital: donde cargan las caravanas',
    },
    {
      id: 'a3_red',
      kind: 'network',
      buildingKind: BuildingKind.MARKET,
      count: 2,
      nodes: [WARI_NODE_A, WARI_NODE_B],
      radius: wariLength(16),
      requires: 'a2_ofrenda',
      hidden: true,
      title: 'Acto III · Funda dos centros provinciales en la red de caminos',
    },
    {
      id: 'a3_vinculos',
      kind: 'city',
      city: { provinces: { count: 2, bond: WARI_BOND.close, ids: WARI_PROVINCES } },
      requiresAll: ['a3_sede', 'a3_red'],
      hidden: true,
      title: `Acto III · Estrecha el vínculo con los dos centros hasta ${WARI_BOND.close}: caravanas con túnicas y vasijas`,
    },
    {
      id: 'a3_quipus',
      kind: 'research',
      tech: 'quipus_watchers',
      optional: true,
      hidden: true,
      title: 'Acto III · Desarrolla la administración con quipus',
      reward: 'Los vínculos se enfrían un 30 % más despacio; abre el tercer centro',
    },
    {
      id: 'a3_mantener',
      kind: 'city',
      // The drought cools the bonds faster and dries Conchopata's canal: the city is held as a whole.
      city: { provinces: { count: 2, bond: WARI_BOND.held, ids: WARI_PROVINCES }, wellbeing: 50, sustain: WARI_HOLD },
      requires: 'a3_vinculos',
      hidden: true,
      title: `Acto III · Sostén la red en la sequía: los dos vínculos en ${WARI_BOND.held} o más y 50 de bienestar, ${WARI_HOLD} s`,
    },
    {
      id: 'a3_repartir',
      kind: 'hold',
      pos: WARI_SEAT,
      radius: 14,
      time: 20,
      consume: { resource: 'food', perSecond: 8, store: BuildingKind.MILL },
      minUnits: WARI_SHARE.crew,
      handsFree: true,
      unitKind: UnitKind.WORKER,
      optional: true,
      hidden: true,
      deadline: WARI_SHARE.time,
      title: `Acto III · Abre el depósito a los centros: ${WARI_SHARE.crew} obreros en la capital y 160 de comida`,
      reward: `+${WARI_SHARE.bond} de vínculo, pero dos casas se vacían`,
    },
    {
      id: 'a3_guardar',
      kind: 'hold',
      pos: WARI_LARDER_AT,
      radius: 11,
      time: 20,
      minUnits: WARI_SHARE.crew,
      handsFree: true,
      unitKind: UnitKind.WORKER,
      optional: true,
      hidden: true,
      deadline: WARI_SHARE.time,
      title: `Acto III · Guarda la comida para tus casas: ${WARI_SHARE.crew} obreros en Conchopata`,
      reward: `Nadie se va, pero los vínculos pierden ${WARI_SHARE.bond}`,
    },
    {
      id: 'bonus_riego',
      kind: 'research',
      tech: 'irrigation_canal',
      optional: true,
      hidden: true,
      title: 'Acto III · Investiga los canales de regadío: ayudan contra la sequía',
      reward: '+15% de recolección de comida',
    },
    {
      id: 'bonus_red',
      kind: 'build',
      buildingKind: BuildingKind.MARKET,
      count: 1,
      pos: WARI_BONUS_NODE,
      radius: wariLength(16),
      // The third centre is the reward of the administrative tech, not another copy of the loop.
      requires: 'a3_quipus',
      optional: true,
      hidden: true,
      title: 'Amplía la red con un tercer centro',
      reward: 'El centro del oeste devuelve madera y bienes de prestigio',
    },
    {
      id: 'bonus_sostener',
      kind: 'city',
      city: { provinces: { count: 1, bond: WARI_BOND.close, ids: ['oeste'] } },
      optional: true,
      hidden: true,
      title: `Estrecha el vínculo con el tercer centro hasta ${WARI_BOND.close}`,
      reward: 'Solo historia: una red wari de tres centros',
    },
    // --- Act IV: Cerro Baúl ---
    {
      id: 'a4_camino',
      kind: 'reach',
      pos: WARI_BAUL_AT,
      radius: 22,
      hidden: true,
      title: 'Acto IV · Llega a Cerro Baúl por la ruta del sur',
    },
    {
      id: 'a4_centro',
      kind: 'build',
      buildingKind: BuildingKind.MARKET,
      count: 1,
      pos: WARI_BAUL_AT,
      radius: 26,
      hidden: true,
      title: 'Acto IV · Levanta el centro wari en Cerro Baúl',
    },
    {
      id: 'a4_abastecer',
      kind: 'city',
      city: { provinces: { count: 1, bond: WARI_BOND.close, ids: ['baul'] } },
      requires: 'a4_centro',
      hidden: true,
      title: `Acto IV · Une Cerro Baúl a la capital: vínculo de ${WARI_BOND.close}`,
    },
    {
      id: 'a4_cerveceria',
      kind: 'build',
      buildingKind: BuildingKind.SMELTER,
      count: 1,
      newOnly: true,
      pos: WARI_BAUL_AT,
      radius: 28,
      hidden: true,
      title: 'Acto IV · Levanta la cervecería de Cerro Baúl',
    },
    {
      id: 'a4_convivencia',
      kind: 'deliver',
      resource: 'food',
      count: 100,
      step: 50,
      heritageId: 'wari_tiahuanaco_sector',
      pos: WARI_TIAHUANACO_AT,
      radius: 22,
      hidden: true,
      title: 'Acto IV · Establece contacto con el sector tiahuanaco',
    },
    {
      id: 'a4_sequia',
      kind: 'city',
      city: {
        provinces: { count: 3, bond: WARI_BOND.held, ids: [...WARI_PROVINCES, 'baul'] },
        wellbeing: 50,
        sustain: WARI_HOLD,
      },
      requires: 'a4_abastecer',
      hidden: true,
      title: `Acto IV · Sostén los tres centros: vínculos en ${WARI_BOND.held} o más y 50 de bienestar, ${WARI_HOLD} s`,
    },
    {
      // Chicha does not travel: the leaders come to drink it, in the patios where the capital feasted.
      id: 'a4_brindis',
      kind: 'deliver',
      goods: { chicha: WARI_TOAST.chicha },
      heritageId: 'wari_moraduchayuq',
      pos: WARI_PATIOS,
      radius: 24,
      requires: 'a4_abastecer',
      optional: true,
      hidden: true,
      title: `Acto IV · Brinda con los jefes en la capital: sirve ${WARI_TOAST.chicha} de chicha en los patios de Moraduchayuq`,
      reward: `+${WARI_TOAST.bond} de vínculo con cada centro`,
    },
    {
      id: 'a4_banquete',
      kind: 'deliver',
      goods: { ...WARI_FEAST },
      heritageId: 'wari_cerro_baul',
      pos: WARI_BAUL_AT,
      radius: 28,
      requiresAll: ['a4_sequia', 'a4_cerveceria', 'a4_convivencia'],
      hidden: true,
      title: 'Acto IV · Celebra el banquete en Cerro Baúl: sirve 4 de chicha en 4 vasijas',
    },
    {
      id: 'a4_recorrido',
      kind: 'inspect',
      heritageIds: ['wari_cerro_baul', 'wari_tiahuanaco_sector'],
      optional: true,
      hidden: true,
      inspectRadius: 12,
      title: 'Acto IV · Recorre el enclave y el sector tiahuanaco',
      reward: 'Solo historia: cómo convivían wari y tiahuanaco',
    },
  ],
  triggers: [
    {
      id: 't_dial_0',
      condition: { type: 'time', seconds: 20 },
      effects: [
        {
          type: 'dialogue',
          text: 'Conchopata vive del campo y del taller. Prepara andenes junto al canal: el agua del valle decide la cosecha.',
        },
      ],
    },
    {
      id: 't_a1_andenes',
      condition: { type: 'objective', objectiveId: 'a1_andenes', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Los andenes están listos. Abre la compuerta del canal para regarlos: su toma está al oeste del asentamiento.',
        },
        { type: 'objective', objectiveId: 'a1_canal', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a1_canal',
      condition: { type: 'objective', objectiveId: 'a1_canal', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'El agua corre hacia los campos. Falta un depósito donde guardar la cosecha: de ella comerán las familias, los canteros y los caminantes.',
        },
        { type: 'objective', objectiveId: 'a1_deposito', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a1_deposito',
      condition: { type: 'objective', objectiveId: 'a1_deposito', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Hay grano guardado y llega gente a Conchopata. Alfareros y familias vivían aquí en los mismos conjuntos: primero hacen falta casas.',
        },
        { type: 'objective', objectiveId: 'a1_viviendas', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a1_viviendas',
      condition: { type: 'objective', objectiveId: 'a1_viviendas', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Humo en los patios nuevos. Conchopata fue conocida por sus alfareros: es hora de darles un taller.',
        },
        { type: 'objective', objectiveId: 'a1_talleres', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a1_talleres',
      condition: { type: 'objective', objectiveId: 'a1_talleres', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Los alfares de Conchopata hacían desde grandes urnas ceremoniales, rotas a propósito en ofrendas, hasta tinajas de uso diario. Aprende su técnica.',
        },
        { type: 'objective', objectiveId: 'a1_vasijas', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a1_vasijas',
      condition: { type: 'objective', objectiveId: 'a1_vasijas', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Los alfareros ya no paran. Que cada familia tenga sus vasijas y que sobren: con eso se sostendrá la obra de la capital.',
        },
        { type: 'objective', objectiveId: 'a1_excedente', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a1_excedente',
      condition: { type: 'objective', objectiveId: 'a1_excedente', state: 'completed' },
      effects: [
        {
          type: 'act',
          kicker: 'Acto II · La capital',
          closing: {
            act: 'Acto I',
            text: 'De los talleres de Conchopata salieron urnas enormes que se rompieron a propósito, como ofrenda.',
            basis: 'Depósitos excavados en Conchopata (Ochatoma y Cabrera 2000)',
          },
          title: 'El corazón de Wari',
          image: 'media/wari/intro-complejo.webp',
          text: 'Con excedente, Conchopata sostiene la obra de la capital. Wari crece por sectores: patios, galerías, recintos amurallados y cámaras funerarias. Reúne materiales en el depósito y empieza por Moraduchayuq.',
        },
        { type: 'camera', pos: { ref: 'site', dx: 0, dz: 0 }, seconds: 3 },
        { type: 'reveal', heritageId: 'wari_moraduchayuq' },
        {
          type: 'dialogue',
          text: 'Hay piedra junto al camino, entre Conchopata y la capital. Un depósito a su lado ahorra viajes y queda más cerca de la obra.',
        },
        { type: 'objective', objectiveId: 'a2_acopio', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a2_acopio',
      condition: { type: 'objective', objectiveId: 'a2_acopio', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Los materiales esperan en el depósito. En Moraduchayuq, los canteros desmontan primero el viejo templo hundido: lleva obreros y mantén comida en el depósito.',
        },
        { type: 'objective', objectiveId: 'a2_desmonte', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a2_desmonte',
      condition: { type: 'objective', objectiveId: 'a2_desmonte', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'patio_works' },
        {
          type: 'dialogue',
          text: 'El templo viejo cayó. Los patios wari se construían por módulos: un patio cuadrado rodeado de galerías, repetido. Lleva piedra a la obra.',
          duration: 9,
        },
        { type: 'objective', objectiveId: 'a2_piedra', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a2_piedra',
      condition: { type: 'objective', objectiveId: 'a2_piedra', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'La piedra está en la obra. Deja obreros en Moraduchayuq y comida en el depósito: los canteros levantan los patios.',
        },
        { type: 'objective', objectiveId: 'a2_obra', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a2_obra',
      condition: { type: 'objective', objectiveId: 'a2_obra', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'patio_groups' },
        {
          type: 'dialogue',
          text: 'Los patios de Moraduchayuq están en pie. La capital necesita el recinto administrativo, las cámaras de Cheqo Wasi y las viviendas de quienes trabajan en ella.',
        },
        { type: 'objective', objectiveId: 'a2_viviendas', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a2_sector',
      condition: { type: 'objective', objectiveId: 'a2_sector', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Las galerías del recinto reúnen y administran. Los centros provinciales repetirán esa celda de patio y galerías; el depósito del juego es una abstracción, porque no se ha documentado un almacenamiento estatal a gran escala.',
        },
      ],
    },
    {
      id: 't_a2_cheqo',
      condition: { type: 'objective', objectiveId: 'a2_cheqo', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Las cámaras de Cheqo Wasi guardan los enterramientos de los principales. La piedra labrada de Wari no es la mampostería inca posterior.',
        },
      ],
    },
    {
      id: 't_a2_viviendas',
      condition: { type: 'objective', objectiveId: 'a2_viviendas', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'La capital ya tiene barrios. Sus túnicas de tapiz pedían kilómetros de hilo y eran tan parecidas entre sí que se piensa en talleres del estado, aunque ninguno se ha excavado todavía.',
          duration: 9,
        },
        { type: 'objective', objectiveId: 'a2_tejedores', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a2_cerveceria', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a2_recorrido', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a2_cerveceria',
      condition: { type: 'objective', objectiveId: 'a2_cerveceria', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Hierve la chicha de maíz y de molle. Se estropea pronto: no viaja con las caravanas, así que quien quiera beberla tendrá que venir.',
        },
        { type: 'objective', objectiveId: 'a2_chicha', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a2_chicha',
      condition: { type: 'objective', objectiveId: 'a2_chicha', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Las tinajas están llenas. Cuando los sectores estén listos, la ciudad se reunirá en la plaza.',
        },
        { type: 'objective', objectiveId: 'a2_ofrenda', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a2_ofrenda',
      condition: { type: 'objective', objectiveId: 'a2_ofrenda', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'in_use' },
        {
          type: 'act',
          kicker: 'Acto III · La red',
          closing: {
            act: 'Acto II',
            text: 'Bajo los patios de Moraduchayuq quedó un templo hundido: la capital se construyó sobre sí misma.',
            basis: 'Excavaciones en la capital (Isbell, Brewster-Wray y Spickard 1991)',
          },
          title: 'Los caminos del estado',
          image: 'media/wari/cine-camino.webp',
          text: 'La capital está en uso y el estado sale del valle. En cada centro mandan, probablemente, jefes de la tierra: siguen cerca mientras les lleguen las túnicas y las vasijas de Wari. Cada región se integró a su manera; no fue una conquista militar uniforme.',
        },
        { type: 'objective', objectiveId: 'a3_sede', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a3_red', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a3_quipus', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'bonus_riego', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a3_red',
      condition: { type: 'objective', objectiveId: 'a3_red', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Los dos centros repiten el patio y las galerías de la capital. Quizá vestir una túnica wari, o beber en un vaso wari, decía de quién se era aliado. Ahora esperan las caravanas.',
        },
        { type: 'objective', objectiveId: 'a3_vinculos', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'bonus_red', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a3_vinculos',
      condition: { type: 'objective', objectiveId: 'a3_vinculos', state: 'completed' },
      effects: [
        // The Quelccaya ice cores record a long drought around AD 562-594: the evidence is
        // palaeoclimatic, its relation to Wari's expansion a hypothesis (the dialogue says so).
        { type: 'environment', event: 'drought' },
        {
          type: 'dialogue',
          text: 'Las lluvias fallan y el canal se seca. El hielo del Quelccaya guarda la huella de una larga sequía hacia 562–594 d.C., anterior al auge wari: el juego la trae a este momento. Los centros piden comida y las casas también: ¿abrimos el depósito a los centros o lo guardamos para los nuestros?',
          duration: 12,
        },
        {
          type: 'dialogue',
          text: 'Las caravanas traen dos pedidos distintos. El sur quiere vasijas; el norte, túnicas. Que trabajen los dos talleres. (Los pedidos son del juego.)',
          duration: 8,
        },
        { type: 'objective', objectiveId: 'a3_mantener', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a3_repartir', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a3_guardar', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a3_repartir',
      condition: { type: 'objective', objectiveId: 'a3_repartir', state: 'completed' },
      effects: [
        { type: 'objective', objectiveId: 'a3_guardar', state: 'fail' },
        { type: 'city', bond: WARI_SHARE.bond, leave: { homes: 2, ...WARI_LEAVING } },
        {
          type: 'dialogue',
          text: 'Los centros reciben su parte y no olvidarán quién dio en los años malos. Aquí la ración mengua: dos casas cargan sus bultos y se van. (Este reparto es una escena del juego.)',
          duration: 9,
        },
      ],
    },
    {
      id: 't_a3_guardar',
      condition: { type: 'objective', objectiveId: 'a3_guardar', state: 'completed' },
      unlessAny: ['a3_repartir'],
      effects: [
        { type: 'objective', objectiveId: 'a3_repartir', state: 'fail' },
        { type: 'city', bond: -WARI_SHARE.bond, wellbeing: WARI_SHARE.home },
        {
          type: 'dialogue',
          text: 'La comida se queda en Conchopata y en la capital, y nadie se marcha. Pero los centros esperaban ayuda y se enfrían: hará falta más de una caravana. (Este reparto es una escena del juego.)',
          duration: 9,
        },
      ],
    },
    {
      id: 't_a3_sin_repartir',
      condition: { type: 'objective', objectiveId: 'a3_repartir', state: 'failed' },
      unlessAny: ['a3_guardar'],
      effects: [
        { type: 'city', bond: -WARI_SHARE.bond / 2, leave: { homes: 1, ...WARI_LEAVING } },
        {
          type: 'dialogue',
          text: 'El depósito siguió cerrado y sin dueño. Los centros se enfrían y una casa se va a buscar comida a otra parte. (Este reparto es una escena del juego.)',
          duration: 9,
        },
      ],
    },
    {
      id: 't_a3_mantener',
      condition: { type: 'objective', objectiveId: 'a3_mantener', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'frontier' },
        {
          type: 'act',
          kicker: 'Acto IV · Cerro Baúl',
          closing: {
            act: 'Acto III',
            text: 'Una sola túnica podía llevar casi treinta kilómetros de hilo: quizá vestirla decía de quién se era aliado.',
            basis: 'Hilo: Museo Metropolitano de Arte; que señalara una alianza es una interpretación',
          },
          title: 'Dos sociedades en la frontera',
          image: 'media/wari/intro-frontera.webp',
          text: 'En la ruta hacia Moquegua, Wari levantó Cerro Baúl junto a colonias tiahuanaco. No hubo allí una guerra permanente documentada: toca convivir a la vista del otro y mantener la mesa unida a la capital.',
        },
        { type: 'explore', pos: WARI_BAUL_AT, radius: 46 },
        { type: 'camera', pos: WARI_BAUL_AT, zoom: 42, seconds: 2.4 },
        { type: 'objective', objectiveId: 'a4_camino', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a4_recorrido', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a4_camino',
      condition: { type: 'objective', objectiveId: 'a4_camino', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Cerro Baúl domina el valle alto de Moquegua. Aquí se levantará un centro wari, a la vista de los pueblos tiahuanaco.',
        },
        { type: 'objective', objectiveId: 'a4_centro', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a4_convivencia', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a4_centro',
      condition: { type: 'objective', objectiveId: 'a4_centro', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'El centro wari está en la mesa. En su cumbre se excavó una gran cervecería, con salas para moler, hervir y fermentar. Las vasijas se hacían aquí mismo, con barro del valle.',
          duration: 9,
        },
        { type: 'objective', objectiveId: 'a4_abastecer', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a4_cerveceria', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a4_convivencia',
      condition: { type: 'objective', objectiveId: 'a4_convivencia', state: 'completed' },
      effects: [
        // The goods handed over come back as exchange silver: an abstraction of the frontier exchange.
        { type: 'resources', amount: { silver: 80 } },
        {
          type: 'dialogue',
          text: 'El contacto con el sector tiahuanaco se mantiene en paz. Las dos esferas convivieron a la vista una de otra, con poco intercambio documentado y sin guerra conocida; los bienes que recibes son una abstracción del juego.',
        },
      ],
    },
    {
      id: 't_a4_abastecer',
      condition: { type: 'objective', objectiveId: 'a4_abastecer', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'La mesa del sur ya es parte de la red. La sequía sigue, pero el molle da fruto aun sin lluvia: en Cerro Baúl la chicha no faltó.',
        },
        {
          type: 'dialogue',
          text: 'Los jefes de los centros suben a la capital y esperan chicha en los patios. Un obrero puede servirla desde la ficha de Moraduchayuq. (Este brindis es una escena del juego.)',
          duration: 9,
        },
        { type: 'objective', objectiveId: 'a4_brindis', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a4_sequia', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a4_brindis',
      condition: { type: 'objective', objectiveId: 'a4_brindis', state: 'completed' },
      effects: [
        { type: 'city', bond: WARI_TOAST.bond },
        {
          type: 'dialogue',
          text: 'Los jefes beben juntos y vuelven a su tierra con más ganas de seguir cerca.',
        },
      ],
    },
    {
      id: 't_a4_sequia',
      condition: { type: 'objective', objectiveId: 'a4_sequia', state: 'completed' },
      effects: [
        // The toast bought closeness for this hold: once it is over, the chicha is for the feast.
        { type: 'objective', objectiveId: 'a4_brindis', state: 'fail' },
        {
          type: 'dialogue',
          text: 'La red aguantó la sequía. Queda reunir a todos en la cumbre de Cerro Baúl y servir la chicha.',
        },
        { type: 'objective', objectiveId: 'a4_banquete', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a4_banquete',
      condition: { type: 'objective', objectiveId: 'a4_banquete', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'late' },
        {
          type: 'dialogue',
          text: 'Así terminó también la historia de la mesa: hacia el 1050 d.C. los wari quemaron su cervecería, rompieron los vasos sobre las brasas y dejaron collares en la ceniza. El Horizonte Medio no cayó por una sola causa: los grandes centros se debilitaron y el Intermedio Tardío reorganizó los Andes.',
          duration: 10,
        },
      ],
    },
    {
      id: 't_bonus_red',
      condition: { type: 'objective', objectiveId: 'bonus_red', state: 'completed' },
      effects: [{ type: 'objective', objectiveId: 'bonus_sostener', state: 'activate', announce: true }],
    },
    {
      id: 't_dial_1',
      condition: { type: 'time', seconds: 200 },
      effects: [
        {
          type: 'dialogue',
          text: 'En el altiplano, Tiahuanaco comparte con Wari la imagen del dios de los báculos: dos estados coetáneos que se vigilan a distancia, sin una guerra única documentada.',
        },
      ],
    },
    {
      id: 't_dial_2',
      condition: { type: 'time', seconds: 420 },
      effects: [
        {
          type: 'dialogue',
          text: 'Los caminos wari unieron valles y centros; muchos tramos fueron reutilizados siglos después por el Qhapaq Ñan inca. La extensión y la autoría de la red se discuten.',
        },
      ],
    },
  ],
};
