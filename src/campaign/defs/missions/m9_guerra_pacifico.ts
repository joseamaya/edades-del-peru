import { Era, CivId, HistoricalPeriod, UnitKind } from '../../../core/types';
import { ARICA_HEIGHTFIELD } from '../../../model/defs/aricaHeightmap';
import {
  ARICA_ALACRAN,
  ARICA_COAL,
  ARICA_COCHRANE,
  ARICA_COCHRANE_IN_REACH,
  ARICA_COURSE,
  ARICA_FARMS,
  ARICA_GUN_REACH,
  ARICA_HUASCAR,
  ARICA_IN_REACH,
  ARICA_LANDING,
  ARICA_LIGHTERS,
  ARICA_MONITOR,
  ARICA_NORTH_REACH,
  ARICA_PLACES,
  ARICA_PLAZA_SIZE,
  ARICA_RAILWAY,
  ARICA_SORTIE,
  ARICA_UNION,
} from '../../../model/defs/aricaPlaza';
import {
  ARICA_FORT_HALF,
  ARICA_MORRO_GUNS,
  ARICA_MORRO_MAST,
  ARICA_NORTH_BATTERIES,
} from '../../../model/defs/aricaWorks';
import type { MissionDef, MissionMarker, MissionPoint, ObjectiveDef, TriggerDef, TriggerEffect } from '../../types';

// La Defensa de Arica in five acts, 17 March and 5–7 June 1880. Documented: the Unión through the blockade by night,
// taken for an enemy from the Morro until More and Espinoza knew her; boxes landed and coal taken in from lighters under
// fire; the Manco Cápac going out against the Huáscar and the Cochrane turned by the guns of sea and land; the Chilean
// commanders met aboard the Cochrane, and the Unión away close by the Alacrán. Then Salvo's embassy and the council; the bombardment of the
// 6th, one hit on the Cochrane and two on the Covadonga, the Lautaro's feint by the north and Ugarte sent there;
// Elmore back that night with a second offer; the 3rd and the 4th of the Line on the eastern forts in the dark, the
// powder of the Ciudadela, the 8th Division at a run through the town, the northern batteries blown by their gunners,
// the great mine that failed and the Manco Cápac sunk by her crew.
// The game's own: the gangs of the mole and their hours, boxes landed by lighter, part of the cartridges staying in the
// plaza, the monitor and the guns ordered by the player; who mans each fort, the guns aimed by the player, bringing half a division over the night before,
// where the mines lay, the men saved from the forts, the counted cartridges of the last act and every number of men
// (docs/historia/campanas/guerra_del_pacifico.md). How Bolognesi and Ugarte died is told, never staged.
type Place = { readonly x: number; readonly z: number };
type Troops = { kind: UnitKind; count: number; tag?: string }[];
const at = (p: Place, dx = 0, dz = 0): MissionPoint => ({ dx: p.x + dx, dz: p.z + dz });
const spot = (p: Place, dx = 0, dz = 0): Place => ({ x: p.x + dx, z: p.z + dz });
const norm = (p: Place) => ({ x: p.x / ARICA_PLAZA_SIZE, z: p.z / ARICA_PLAZA_SIZE });
const P = ARICA_PLACES;

const BOLOGNESI = 'Francisco Bolognesi';
const UGARTE = 'Alfonso Ugarte';
const MORE = 'Juan Guillermo More';
const INCLAN = 'José Joaquín Inclán';
const SAENZ = 'Roque Sáenz Peña';
const SALVO = 'Juan de la Cruz Salvo';
const ELMORE = 'Teodoro Elmore';

const VILLAVICENCIO = 'Manuel Villavicencio';
const LAGOMARSINO = 'José Sánchez Lagomarsino';

const { ARTILLERY, CAVALRY, CHILE_INFANTE, REPUBLICA_DEFENSOR, RIFLEMAN, SOLDIER, WORKER } = UnitKind;

const say = (speaker: string, text: string, duration = 7): TriggerEffect => ({
  type: 'dialogue',
  speaker,
  text,
  duration,
});
const tell = (text: string, duration = 7): TriggerEffect => ({ type: 'dialogue', text, duration });
const open = (objectiveId: string): TriggerEffect => ({
  type: 'objective',
  objectiveId,
  state: 'activate',
  announce: true,
});
/** A clock the player is not told about. */
const beat = (objectiveId: string): TriggerEffect => ({ type: 'objective', objectiveId, state: 'activate' });
const close = (objectiveId: string, state: 'complete' | 'fail' = 'complete'): TriggerEffect => ({
  type: 'objective',
  objectiveId,
  state,
});
const walk = (owner: 0 | 1, entityTag: string, pos: MissionPoint): TriggerEffect => ({
  type: 'withdraw',
  owner,
  entityTag,
  pos,
});
const gone = (owner: 0 | 1, ...tags: string[]): TriggerEffect[] =>
  tags.map((entityTag) => ({ type: 'withdraw', owner, entityTag, pos: at(P.pueblo), disband: true }));
const done = (objectiveId: string): TriggerDef['condition'] => ({ type: 'objective', objectiveId, state: 'completed' });
const opened = (objectiveId: string): TriggerDef['condition'] => ({
  type: 'objective',
  objectiveId,
  state: 'activate',
});
const join = (place: MissionPoint, units: Troops, radius = 4): TriggerEffect => ({
  type: 'wave',
  owner: 0,
  units,
  pos: place,
  radius,
  quiet: true,
});
/** Chileans who stand at a place. */
const post = (place: MissionPoint, units: Troops, radius = 4): TriggerEffect => ({
  type: 'wave',
  owner: 1,
  units,
  pos: place,
  objective: 'position',
  radius,
  quiet: true,
});
/** Chileans who come and keep coming. */
const column = (spawn: MissionPoint, target: MissionPoint, units: Troops): TriggerEffect => ({
  type: 'wave',
  owner: 1,
  units,
  pos: target,
  spawn,
  target,
  formation: 'line',
  press: true,
  quiet: true,
});
/** A shell among the player's men. */
const shell = (p: Place, dx: number, dz: number, damage: number): TriggerEffect => ({
  type: 'strike',
  owner: 0,
  pos: at(p, dx, dz),
  radius: 3.6,
  damage,
  blast: true,
});
const blast = (p: Place, dx = 0, dz = 0): TriggerEffect => ({
  type: 'strike',
  pos: at(p, dx, dz),
  radius: 0,
  damage: 0,
  blast: true,
});
const splash = (p: Place, dx = 0, dz = 0): TriggerEffect => ({
  type: 'strike',
  pos: at(p, dx, dz),
  radius: 0,
  damage: 0,
  miss: true,
});
const look = (p: Place, zoom = 54): TriggerEffect => ({ type: 'camera', pos: at(p), reveal: 34, zoom, seconds: 2.5 });

const stand = (id: string, pos: MissionPoint, radius: number, minUnits: number, time: number, title: string) =>
  ({
    id,
    kind: 'hold',
    pos,
    radius,
    time,
    minUnits,
    fighters: true,
    keepsTime: true,
    hidden: true,
    title,
  }) satisfies ObjectiveDef;
const wait = (id: string, time: number, title: string): ObjectiveDef => ({
  id,
  kind: 'wait',
  time,
  hidden: true,
  optional: true,
  title,
});

/** Something that has happened, for what follows from it: completed by the script, never shown. */
const mark = (id: string): ObjectiveDef => wait(id, 0, 'Arica');

/** The gang's turns at the boxes, and what each one leaves in the plaza's store. */
const BOXES = [1, 2, 3] as const;
const BOX_ROUNDS = 45;
/** Where More looks out from, over the bay. */
const BORDE = { x: 63, z: 212 } as const;
const gang = (id: string, p: Place, radius: number, time: number, title: string) =>
  ({
    id,
    kind: 'hold',
    pos: at(p),
    radius,
    time,
    unitKind: WORKER,
    minUnits: 3,
    crewSpeed: true,
    keepsTime: true,
    hidden: true,
    title,
  }) satisfies ObjectiveDef;
/** The defenders' places in June, who do not leave them to chase. */
const garrison = (p: Place, units: Troops, radius: number): TriggerEffect => ({
  type: 'wave',
  owner: 0,
  units,
  pos: at(p),
  radius,
  stance: 'defensivo',
  quiet: true,
});

/** Both forts, by the order in which the assault reaches them. */
const FORTS = [
  { id: 'ciudadela', name: 'la Ciudadela', place: P.ciudadela, men: 6 },
  { id: 'este', name: 'el fuerte Este', place: P.este, men: 6 },
] as const;

/** Each time a ship steams in, the gunners of the Morro have one salvo: at her, or at a battery over Azapa. */
const ROUNDS = [
  { n: 1, ship: 'Covadonga', to: 'a la Covadonga', battery: 'krupp_1' },
  { n: 2, ship: 'Cochrane', to: 'al Cochrane', battery: 'krupp_2' },
  { n: 3, ship: 'Covadonga', to: 'a la Covadonga', battery: 'krupp_3' },
] as const;
const BATTERIES = {
  krupp_1: spot(P.baterias, -8, 20),
  krupp_2: spot(P.baterias, 6, 34),
  krupp_3: spot(P.baterias, 0, 4),
} as const;
const SHELLED = [
  { tag: 'krupp_1', at: P.ciudadela, falls: [spot(P.ciudadela, -3, -2), spot(P.ciudadela, 4, 3)] },
  { tag: 'krupp_2', at: P.este, falls: [spot(P.este, 3, -3), spot(P.este, -4, 2)] },
  { tag: 'krupp_3', at: P.cerroGordo, falls: [spot(P.cerroGordo, 2, 4), spot(P.cerroGordo, -4, -3)] },
] as const;

/** Fewer than these, the five chiefs among them, cannot close ranks on the summit. */
const HELD = 7;
/** Back to Cerro Gordo, where half a division may be waiting already. */
const RETREATS = [
  { id: 'a3_repliega', unless: 'a2_medio', men: 10 },
  { id: 'a3_repliega_media', unless: 'a2_norte', men: 16 },
] as const;
/** Mines on the slopes before the forts. Most of them never went off. */
const MINES = [spot(P.ciudadela, 24, 4), spot(P.este, 24, 2)] as const;
const WHOLE_PLAZA = { dx: ARICA_PLAZA_SIZE / 2, dz: ARICA_PLAZA_SIZE / 2 } as const;
const steamer = (n: number, from: string, until?: string): MissionMarker => ({
  kind: 'steamer',
  ...ARICA_COURSE,
  from,
  until,
  burns: `a2_impacto_${n}`,
});

export const m9GuerraPacifico: MissionDef = {
  id: 'm9_guerra_pacifico',
  commanders: ['bolognesi'],
  title: 'La Defensa de Arica',
  subtitle: 'Arica · marzo y junio de 1880',
  history:
    'El 17 de marzo de 1880 la corbeta «Unión» burla el bloqueo de Arica, descarga bajo el fuego y escapa.\n' +
    'El 26 de mayo el ejército aliado es vencido junto a Tacna y la plaza queda sola, con Francisco Bolognesi y unos 1.700 hombres.\n' +
    'Del 5 al 7 de junio recibes al parlamentario, aguantas el bombardeo y peleas de los fuertes del este a la cumbre del Morro. La misión termina con la caída de la plaza, como terminó.',
  victory:
    'Arica cae la mañana del 7 de junio, en poco menos de dos horas. Mueren Bolognesi, More, Ugarte, Inclán, Zavala y Arias con centenares de los suyos. Los partes peruanos y chilenos no cuentan igual las últimas muertes, y hasta relatos chilenos admiten que se mató a hombres rendidos. Roque Sáenz Peña, herido y prisionero, será treinta años después presidente de la Argentina. El Perú guarda la respuesta que dio Bolognesi a Salvo.',
  defeat:
    'La guarnición se deshace antes de tiempo. La plaza cae sin que nadie llegue a cerrar filas en la cumbre del Morro.',
  outcome: 'resistencia',
  period: HistoricalPeriod.REPUBLIC,
  periodNote: 'La misión va del 17 de marzo al 7 de junio de 1880',
  narrator: 'Defensa de Arica',
  playerCiv: CivId.REPUBLIC,
  enemyCiv: CivId.CHILE,
  playerName: 'Guarnición de Arica',
  enemyName: 'Ejército de Chile',
  map: { seed: 1880, type: 'coast', size: ARICA_PLAZA_SIZE },
  region: 'south_coast',
  layout: {
    labels: [
      { text: 'Arica', ...norm(P.pueblo), kind: 'settlement' },
      { text: 'Morro de Arica', ...norm(P.morro), kind: 'region' },
      { text: 'Isla del Alacrán', ...norm(ARICA_ALACRAN), kind: 'region' },
      { text: 'Cerro Gordo', ...norm(P.cerroGordo), kind: 'region' },
      { text: 'Fuerte Este', ...norm(P.este), kind: 'region' },
      { text: 'Ciudadela', ...norm(P.ciudadela), kind: 'region' },
      { text: 'San José', ...norm(P.sanJose), kind: 'region' },
      { text: 'Dos de Mayo', ...norm(P.dosDeMayo), kind: 'region' },
      { text: 'Santa Rosa', ...norm(P.santaRosa), kind: 'region' },
      { text: 'Chinchorro', ...norm(P.chinchorro), kind: 'region' },
      { text: 'Valle de Azapa', ...norm({ x: 250, z: 106 }), kind: 'region' },
      { text: 'Baterías chilenas', ...norm(P.baterias), kind: 'region' },
    ],
    base: norm(P.casa),
    opening: norm(spot(BORDE, 8, 4)),
    enemyBase: norm(P.buin),
    discoveries: [{ heritageId: 'arica_battery' }, { heritageId: 'arica_fuertes' }, { heritageId: 'arica_morro' }],
    site: {
      id: 'arica_site',
      y: 4.6,
      heightField: ARICA_HEIGHTFIELD,
      focus: norm(P.pueblo),
      keepout: [
        { ...norm(P.pueblo), rx: 0.16, rz: 0.12 },
        ...[P.morro, P.cerroGordo, P.este, P.ciudadela].map((p) => ({ ...norm(p), rx: 0.07, rz: 0.07 })),
        ...ARICA_NORTH_BATTERIES.map((p) => ({ ...norm(p), rx: 0.05, rz: 0.05 })),
      ],
      buildKeepout: [{ ...norm(P.pueblo), rx: 0.12, rz: 0.1 }],
    },
    roads: [
      { from: at(P.casa, 6, 10), to: at(P.subida), width: 3 },
      { from: at(P.subida), to: at(P.sendero), width: 2 },
      { from: at(P.casa, 10, -12), to: at(P.chinchorro), width: 3 },
      { from: at(P.chinchorro), to: at(P.chacalluta, -60, 0), width: 3 },
      { from: at(P.subida), to: { dx: 176, dz: 190 }, width: 3 },
      { from: { dx: 176, dz: 190 }, to: at(P.ciudadela, -12, 0), width: 3 },
      { from: { dx: 176, dz: 190 }, to: at(P.este, -13, 0), width: 2 },
      { from: at(P.este, -13, 0), to: at(P.cerroGordo, -6, 0), width: 2 },
      { from: at(P.cerroGordo, -6, 0), to: at(P.hondonada), width: 2 },
      { from: at(P.hondonada), to: at(P.morro, 14, 0), width: 2 },
    ],
  },
  mapOverrides: {
    climate: { aridity: 1, moisture: 0.12, temperature: 0.8 },
    vegetation: {
      density: 0,
      variants: { broad: 0, molle: 1 },
      groundCover: 0,
      groundCoverWeights: { grass: 0, ichu: 0, fern: 0, pebble: 1.6, gravel: 1.2 },
    },
    resources: { tree: 0, mine: 0, well: 0, berry: 0, hunt: 0, fishing: 0, scatter: 0 },
    culturalLandscape: null,
    groundTint: '#d8cab2',
  },
  atmosphere: {
    fogDensity: 0.0011,
    sunWarmth: 1.0,
    skyTint: '#dcdcd4',
    // The *Unión* comes in at five in the morning: enough light to read the town and the quay.
    nightHour: 0.29,
    naturalLight: { bounce: '#a89070', ground: { trodden: '#a68e6e', tilled: '#75624a', pale: '#b8a07a' } },
  },
  timeOfDay: 'morning',
  startingEra: Era.REPUBLIC,
  unitSpeedScale: 0.75,
  startingResources: { food: 0, wood: 0, silver: 300, stone: 0 },
  start: {
    playerBase: false,
    enemyBase: false,
    enemyOpeningUnits: false,
    openingUnits: false,
    units: [
      { kind: RIFLEMAN, dx: 88 - P.casa.x, dz: 222 - P.casa.z, count: 1, tag: 'more_marzo' },
      { kind: REPUBLICA_DEFENSOR, dx: 65 - P.casa.x, dz: 221 - P.casa.z, count: 5, tag: 'guardia' },
      { kind: WORKER, dx: 60 - P.casa.x, dz: 142 - P.casa.z, count: 14, tag: 'descargadores' },
      { kind: WORKER, dx: 50 - P.casa.x, dz: 143 - P.casa.z, count: 6, tag: 'vecinos' },
    ],
  },
  enemy: { active: true, difficulty: 'normal', aggression: 0.8, economy: false, attacks: false, scripted: true },
  tutorial: true,
  modelMission: true,
  introStyle: 'cinema',
  intro: [
    {
      kicker: 'Arica · 17 de marzo de 1880',
      title: 'Un barco sin luces',
      text: 'El «Huáscar», capturado en Angamos, vigila el puerto con la bandera de Chile. Esta madrugada la corbeta «Unión», al mando de Manuel Villavicencio, viene pegada a la costa con calzado, cartuchos y una lancha torpedera.',
      seconds: 17,
      source: 'docs/historia/campanas/guerra_del_pacifico.md',
      image: 'media/arica/cine-union.webp',
      motion: 'push',
    },
    {
      kicker: 'El puerto',
      title: 'Doce horas para descargar',
      text: 'En la plaza nadie sabe que viene. Si entra, tendrá que fondear entre el monitor «Manco Cápac» y el muelle, dejar la carga, llenarse de carbón y volver a salir. Para entonces los blindados estarán esperándola.',
      seconds: 16,
      source: 'docs/historia/campanas/guerra_del_pacifico.md',
      map: {
        view: { x: 0, z: 60, size: 220 },
        marks: [
          { x: P.pueblo.x + 6, z: P.pueblo.z - 6, label: 'Arica', side: 'place' },
          { x: P.morro.x, z: P.morro.z + 8, label: 'El Morro', side: 'player' },
          { x: ARICA_MONITOR.x + 4, z: ARICA_MONITOR.z + 6, label: 'Manco Cápac', side: 'player' },
          { x: P.sanJose.x + 8, z: P.sanJose.z, label: 'Baterías del norte', side: 'player' },
          { x: 14, z: 90, label: 'Cochrane', side: 'enemy', delay: 5 },
          { x: 14, z: 262, label: 'Huáscar', side: 'enemy', delay: 1.4 },
        ],
        routes: [
          {
            side: 'player',
            label: 'La «Unión»',
            points: [
              { x: 4, z: 276 },
              { x: 8, z: 204 },
              { x: 17, z: 140 },
            ],
            delay: 2.6,
          },
        ],
      },
    },
    {
      kicker: 'Tu mando',
      title: 'Lo que cuesta cada muro',
      text: 'Los cartuchos que bajes en marzo contarán en junio, cuando el ejército chileno rodee la plaza. No habrá más ayuda ni se levantan más tropas. Reparte la Séptima División, dirige los cañones del Morro y decide cuándo un fuerte ya no se puede sostener: cada hombre que repliegues peleará a tu lado en la cumbre.',
      seconds: 19,
      source: 'docs/historia/campanas/guerra_del_pacifico.md',
      image: 'media/arica/cine-linea.webp',
      motion: 'pan-left',
    },
  ],
  epilogueImage: 'media/arica/intro-epilogo.webp',
  allowedUnits: [],
  allowedBuildings: [],
  allowedTechs: [],
  unitNames: {
    [WORKER]: 'Descargador',
    [RIFLEMAN]: 'Fusilero',
    [REPUBLICA_DEFENSOR]: 'Artillero del Morro',
    [CHILE_INFANTE]: 'Infante chileno',
    [SOLDIER]: 'Infante de asalto',
    [ARTILLERY]: 'Batería Krupp',
    [CAVALRY]: 'Parlamentario',
  },
  unitDescriptions: {
    [WORKER]: 'Gente del puerto. Baja cajas y carga carbón donde la pongas; cuantos más juntos, antes acaban.',
    [RIFLEMAN]:
      'Infantería de la guarnición, con fusil de retrocarga; casi todos guardias nacionales de Tacna, Arica y Tarapacá.',
    [REPUBLICA_DEFENSOR]:
      'Sirviente de las piezas del Morro. Cuando el enemigo corona la cumbre, pelea al pie del cañón.',
  },
  resourceNames: { silver: 'Cartuchos' },
  resourceIcons: { silver: '🧨' },
  commanderRoles: { bolognesi: 'Perú · jefe de la plaza de Arica' },
  tagNames: {
    more_marzo: MORE,
    guardia: 'Artillero del Morro',
    vecinos: 'Vecino de Arica',
    inclan: INCLAN,
    granaderos: 'Granadero de Tacna',
    artesanos: 'Artesano de Tacna',
    cazadores: 'Cazador de Piérola',
    jefes: 'Jefe de la plaza',
    salvo: SALVO,
    elmore: ELMORE,
    ugarte_dia: UGARTE,
    ugarte: UGARTE,
    saenz: SAENZ,
    more: MORE,
    octava_dia: 'Soldado de la 8.ª División',
    octava: 'Soldado de la 8.ª División',
    media_octava: 'Soldado de la 8.ª División',
    artilleros: 'Artillero del Morro',
    lautaro: 'Infante del Lautaro',
    tercero: 'Infante del 3.º de Línea',
    cuarto: 'Infante del 4.º de Línea',
    buin: 'Infante del Buin',
    ...Object.fromEntries(ROUNDS.map((r) => [r.battery, 'Batería Krupp'])),
  },
  // How each of them died is told by the epilogue: the reports of the two sides do not agree.
  fates: {
    more_marzo: 'wounded',
    bolognesi: 'wounded',
    inclan: 'wounded',
    ugarte_dia: 'wounded',
    ugarte: 'wounded',
    saenz: 'wounded',
    more: 'wounded',
  },
  bystanders: [
    { tag: 'guardia' },
    // They came to the beach to cheer; under fire they lend a hand.
    { tag: 'vecinos', until: 'a1_en_linea' },
    { tag: 'jefes' },
    { tag: 'salvo' },
    { tag: 'elmore' },
    ...ROUNDS.map((r) => ({ tag: r.battery })),
    // Asleep in the north until the call comes.
    { tag: 'octava', until: 'a4_llamada' },
    { tag: 'ugarte', until: 'a4_llamada' },
    { tag: 'saenz', until: 'a4_llamada' },
    { tag: 'artilleros', until: 'a4_subida' },
    { tag: 'more', until: 'a4_subida' },
  ],
  // Boxes enough in every fort; on the summit, what each man brought up in his pouches.
  ammunition: {
    resource: 'silver',
    kinds: [RIFLEMAN],
    perShot: 5,
    crates: [{ pos: WHOLE_PLAZA, radius: 400, from: 'a0_plaza', until: 'a5_reune' }],
  },
  shelters: [
    ...[P.ciudadela, P.este].map((p) => ({
      x0: p.x - ARICA_FORT_HALF,
      x1: p.x + ARICA_FORT_HALF,
      z0: p.z - ARICA_FORT_HALF,
      z1: p.z + ARICA_FORT_HALF,
      share: 0.5,
    })),
    { x0: P.cerroGordo.x - 8, x1: P.cerroGordo.x + 10, z0: P.cerroGordo.z - 13, z1: P.cerroGordo.z + 13, share: 0.6 },
    { x0: 78, x1: 96, z0: 212, z1: 246, share: 0.6 },
  ],
  lookouts: [
    // By day a garrison sees its own plaza from the heights; on the night of the assault, only the ground before the forts.
    { pos: { dx: 110, dz: 140 }, radius: 150, from: 400, opens: 'a0_plaza', closes: 'a2_noche' },
    { pos: { dx: 110, dz: 140 }, radius: 150, from: 400, opens: 'a3_alba', closes: 'a5_cumbre' },
    { pos: { dx: 216, dz: 206 }, radius: 74, from: 400, opens: 'a2_noche', closes: 'a3_alba' },
    // From the height the batteries over Azapa are seen, and the beach as far as the wreck.
    { pos: at(P.baterias, 0, 18), radius: 26, from: 130, opens: 'a2_cerro', closes: 'a2_canoneo' },
    { pos: at(P.wateree, 10, 6), radius: 26, from: 90, opens: 'a2_aviso', closes: 'a2_noche' },
  ],
  fires: [
    { objectiveId: 'a3_polvorin', pos: at(P.ciudadela), count: 5, height: 0.4, until: 'a5_reune' },
    ...ARICA_NORTH_BATTERIES.map((p) => ({ objectiveId: 'a4_vuelan', pos: at(p), count: 3, height: 0.4 })),
    { objectiveId: 'a5_canones', pos: at(ARICA_MORRO_GUNS), count: 2, height: 1 },
  ],
  markers: [
    { kind: 'rails', path: ARICA_RAILWAY },
    { kind: 'sown', plots: ARICA_FARMS, crops: ['alfalfa', 'maize'] },
    { kind: 'hulk', at: P.wateree, yaw: 0.5 },
    { kind: 'islet', at: ARICA_ALACRAN, rx: ARICA_ALACRAN.rx, rz: ARICA_ALACRAN.rz },
    // 17 March: the corvette, the coal, the boxes and the ships that come for her.
    { kind: 'steamer', ...ARICA_UNION.sighted, ship: 'corvette', from: 'a0_plaza', until: 'a1_vigia' },
    {
      kind: 'steamer',
      ...ARICA_UNION.enters,
      ship: 'corvette',
      from: 'a1_vigia',
      until: 'a1_parte',
      burns: 'a1_norte_mal',
    },
    {
      kind: 'steamer',
      ...ARICA_UNION.leaves,
      ship: 'corvette',
      from: 'a1_parte',
      until: 'a1_fin',
      burns: 'a1_norte_mal',
    },
    { kind: 'coal', at: [spot(ARICA_COAL, -1.5, -2.5), spot(ARICA_COAL, 2.5, 1.5)], until: 'a1_fin' },
    ...BOXES.map((n): MissionMarker => ({
      kind: 'crates',
      at: [spot(ARICA_LANDING, 4, n * 2.6 - 6), spot(ARICA_LANDING, 6.6, n * 2.6 - 6)],
      from: `a1_cajas_${n}`,
      until: 'a1_fin',
    })),
    {
      kind: 'lighters',
      ...ARICA_LIGHTERS.boxes,
      cargo: 'boxes',
      seconds: 13,
      works: BOXES.map((n) => `a1_cajas_${n}`),
      from: 'a1_fondea',
      until: 'a1_parte',
    },
    {
      kind: 'lighters',
      ...ARICA_LIGHTERS.coal,
      cargo: 'coal',
      seconds: 19,
      works: ['a1_carbon'],
      from: 'a1_fondea',
      until: 'a1_parte',
    },
    { kind: 'steamer', ...ARICA_HUASCAR.comes, ship: 'huascar', from: 'a1_sur', until: 'a1_huye' },
    { kind: 'steamer', ...ARICA_HUASCAR.goes, ship: 'huascar', from: 'a1_huye', until: 'a1_fin' },
    { kind: 'steamer', ...ARICA_COCHRANE, from: 'a1_norte', until: 'a1_fin' },
    // At her moorings, out against the Huáscar if she is told to, and back at them in June.
    { kind: 'monitor', at: ARICA_MONITOR, yaw: ARICA_MONITOR.yaw, sinks: 'a5_manco', until: 'a1_monitor' },
    { kind: 'steamer', ...ARICA_SORTIE, ship: 'monitor', from: 'a1_monitor', until: 'a1_amarra' },
    { kind: 'monitor', at: ARICA_MONITOR, yaw: ARICA_MONITOR.yaw, sinks: 'a5_manco', from: 'a1_amarra' },
    // June.
    { kind: 'warships', at: [{ x: 4, z: 60, yaw: 0.2 }], from: 'a1_fin' },
    // The ship that comes in: the Covadonga, the Cochrane, and the Covadonga again.
    { kind: 'warships', at: [{ ...ARICA_COURSE.path[0], yaw: 0.05 }], from: 'a1_fin', until: 'a2_abren_1' },
    steamer(1, 'a2_abren_1', 'a2_abren_2'),
    steamer(2, 'a2_abren_2', 'a2_abren_3'),
    steamer(3, 'a2_abren_3'),
    { kind: 'flag', nation: 'peru', at: spot(P.ciudadela, -4, -4), until: 'a3_polvorin' },
    { kind: 'flag', nation: 'peru', at: spot(P.este, -4, 4), until: 'a3_alba' },
    { kind: 'flag', nation: 'chile', at: spot(P.este, -4, 4), from: 'a3_alba' },
    { kind: 'flag', nation: 'peru', at: ARICA_MORRO_MAST, until: 'a5_cumbre' },
    // Their fires went on burning in the camp while the regiments were already on the march.
    {
      kind: 'camp',
      at: [spot(P.baterias, -4, 16), spot(P.baterias, 10, 26), spot(P.baterias, -10, 34), spot(P.baterias, 12, 6)],
      from: 'a2_canoneo',
      until: 'a3_polvorin',
    },
  ],
  objectives: [
    ...['a0_plaza', 'a1_lleno', 'a1_huye', 'a1_norte_bien', 'a1_norte_mal', 'a1_parte', 'a1_amarra', 'a1_fin'].map(
      mark,
    ),
    ...['a2_aviso', 'a2_noche', 'a3_polvorin'].map(mark),
    ...ROUNDS.flatMap((r) => [
      mark(`a2_abren_${r.n}`),
      mark(`a2_agua_${r.n}`),
      mark(`a2_impacto_${r.n}`),
      mark(`a2_calla_${r.battery}`),
    ]),
    // --- Act I: the Unión ---
    {
      ...stand('a1_vigia', at(BORDE), 6, 1, 2, 'Acto I · Lleva a More al borde del Morro: hay un buque sin luces'),
      hidden: false,
      fighters: false,
      leadTag: 'more_marzo',
    },
    wait('a1_fondea', ARICA_UNION.enters.seconds - 1, 'Acto I · La «Unión» busca el fondeadero'),
    {
      ...gang('a1_carbon', ARICA_COAL, 6, 220, 'Acto I · Lleva carbón a las lanchas: 3 hombres o más en la playa'),
      survivable: true,
    },
    ...BOXES.map((n): ObjectiveDef => ({
      ...gang(
        `a1_cajas_${n}`,
        ARICA_LANDING,
        5.5,
        85,
        `Acto I · Baja cartuchos al pie del muelle: 3 hombres o más (tanda ${n} de ${BOXES.length})`,
      ),
      optional: true,
      tracked: true,
      reward: `${BOX_ROUNDS} cartuchos más para la cumbre del Morro, en junio`,
    })),
    wait('a1_sur', 40, 'Acto I · Humo al sur'),
    wait('a1_en_linea', ARICA_HUASCAR.comes.seconds, 'Acto I · El enemigo se pone a tiro'),
    {
      id: 'a1_monitor',
      kind: 'signal',
      hidden: true,
      optional: true,
      title: 'Acto I · Adelanta al «Manco Cápac» contra el barco del sur',
      reward: 'Dejarán de caer bombas sobre el carbón',
      call: {
        label: 'Adelante el «Manco Cápac»',
        hint: 'El monitor es lento, pero sus dos cañones pesan. Mientras no salga, seguirán tirando sobre la playa.',
      },
    },
    wait('a1_tiros', 12, 'Acto I · El monitor abre el fuego'),
    wait('a1_norte', 118, 'Acto I · Humo al norte'),
    wait('a1_a_tiro', ARICA_COCHRANE_IN_REACH.from, 'Acto I · El Cochrane se acerca'),
    wait('a1_se_va', ARICA_COCHRANE_IN_REACH.to, 'Acto I · El Cochrane pasa de largo'),
    {
      id: 'a1_salva',
      kind: 'signal',
      pos: at(ARICA_NORTH_REACH),
      radius: ARICA_NORTH_REACH.radius,
      hidden: true,
      optional: true,
      deadline: ARICA_COCHRANE_IN_REACH.to + 1,
      title: 'Acto I · Fuego al Cochrane: cuando cruce el círculo del mar',
      reward: 'Virará sin tirar sobre el muelle',
      call: { label: '¡Fuego al Cochrane!', hint: 'Una sola salva. Espera a que cruce el círculo del mar.' },
    },
    wait('a1_tarde', 205, 'Acto I · Cae la tarde'),
    wait('a1_tope', 280, 'Acto I · La máquina no puede esperar más'),
    {
      id: 'a1_junta',
      kind: 'wait',
      time: 45,
      countdown: 'always',
      optional: true,
      hidden: true,
      title: 'Acto I · Los comandantes chilenos siguen reunidos',
    },
    {
      id: 'a1_ahora',
      kind: 'signal',
      hidden: true,
      title: 'Acto I · Da la salida a la «Unión»',
      call: {
        label: '¡Ahora!',
        hint: 'Nadie manda en sus barcos mientras dure la reunión. Lo que no esté en tierra se irá con ella.',
      },
    },
    wait('a1_sale', ARICA_UNION.leaves.seconds - 4, 'Acto I · La «Unión» gana la mar'),
    // --- Act II: the answer ---
    {
      ...stand(
        'a2_salvo',
        at(P.casa, 6, -10),
        8,
        1,
        2,
        'Acto II · Recibe al parlamentario: lleva a Bolognesi a la puerta de su casa',
      ),
      fighters: false,
      leadTag: 'bolognesi',
    },
    wait('a2_consejo', 13, 'Acto II · Bolognesi consulta a sus jefes'),
    {
      id: 'a2_respuesta',
      kind: 'signal',
      hidden: true,
      title: 'Acto II · Da la respuesta de la plaza',
      call: { label: 'Arica no se rinde', hint: 'Los jefes han hablado. Salvo espera de pie.' },
    },
    ...FORTS.map((f) =>
      stand(
        `a2_${f.id}`,
        at(f.place),
        11,
        f.men,
        2,
        `Acto II · Guarnece ${f.name}: ${f.men} hombres de la 7.ª División`,
      ),
    ),
    stand(
      'a2_cerro',
      at(P.cerroGordo),
      12,
      4,
      2,
      'Acto II · Guarnece Cerro Gordo: 4 hombres. Los demás, donde quieras',
    ),
    // The bombardment, the day after.
    {
      id: 'a2_canoneo',
      kind: 'wait',
      time: ROUNDS.length * ARICA_COURSE.seconds + 2,
      countdown: 'always',
      hidden: true,
      title: 'Acto II · El bombardeo cesará hacia las cuatro',
    },
    ...ROUNDS.flatMap((r): ObjectiveDef[] => [
      {
        id: `a2_mar_${r.n}`,
        kind: 'signal',
        pos: at(ARICA_GUN_REACH),
        radius: ARICA_GUN_REACH.radius,
        hidden: true,
        optional: true,
        deadline: ARICA_COURSE.seconds - 2,
        title: `Acto II · Fuego ${r.to}: cuando cruce el círculo del mar`,
        reward: 'Los artilleros que no caigan pelearán en la cumbre: 3 hombres más',
        call: { label: `¡Fuego ${r.to}!`, hint: 'Una salva por pasada. Espera a que cruce el círculo del mar.' },
      },
      {
        id: `a2_tierra_${r.n}`,
        kind: 'signal',
        hidden: true,
        optional: true,
        deadline: ARICA_COURSE.seconds - 2,
        title: 'Acto II · O bate una batería de Azapa: no falla',
        reward: 'Una batería menos sobre los fuertes',
        call: {
          label: 'Fuego a las baterías',
          hint: `Calla la que bate ${placeName(r.battery)}. El barco se irá ileso.`,
        },
      },
      wait(`a2_a_tiro_${r.n}`, ARICA_IN_REACH.from, 'Acto II · El barco se acerca'),
      wait(`a2_se_va_${r.n}`, ARICA_IN_REACH.to, 'Acto II · El barco se aleja'),
      wait(`a2_pasa_${r.n}`, ARICA_COURSE.seconds, 'Acto II · El barco da la vuelta'),
    ]),
    {
      ...stand(
        'a2_chinchorro',
        at(P.chinchorro),
        16,
        8,
        3,
        'Acto II · Lleva a Ugarte y la 8.ª División al Chinchorro: asoman por la playa',
      ),
    },
    wait('a2_elmore', 13, 'Acto II · Elmore habla con Bolognesi'),
    {
      id: 'a2_norte',
      kind: 'signal',
      group: 'octava',
      hidden: true,
      title: 'Acto II · Deja a la 8.ª División en el norte',
      call: {
        label: 'Que siga en el norte',
        hint: 'Es lo que hizo Bolognesi. Hoy han venido por la playa. Mañana, si hace falta, tendrán que correr.',
      },
    },
    {
      id: 'a2_medio',
      kind: 'signal',
      group: 'octava',
      hidden: true,
      title: 'Acto II · Trae media división a Cerro Gordo',
      call: {
        label: 'Media división, al este',
        hint: 'Fía del aviso de Elmore: 8 hombres en Cerro Gordo esta noche. Mañana correrán menos hacia el Morro.',
      },
    },
    // --- Act III: half past five ---
    {
      id: 'a3_alba',
      kind: 'wait',
      time: 95,
      countdown: 'always',
      hidden: true,
      title: 'Acto III · Los fuertes no aguantarán más',
    },
    ...FORTS.map((f, i): ObjectiveDef => ({
      ...stand(`a3_${f.id}`, at(f.place), 11, 3, i ? 25 : 35, `Acto III · Aguanta en ${f.name} mientras puedas`),
      optional: true,
      reward: i
        ? 'Los de Cerro Gordo se preparan: la primera columna llegará con la mitad de la fuerza'
        : 'El fuego se oye en el norte: la 8.ª División saldrá antes',
    })),
    ...RETREATS.map((r): ObjectiveDef => ({
      ...stand(
        r.id,
        at(P.cerroGordo),
        14,
        r.men,
        2,
        `Acto III · Repliega a los de los fuertes: ${r.men} hombres en Cerro Gordo`,
      ),
      optional: true,
      reward: 'Los que salgan vivos del este pelearán en el Morro',
    })),
    wait('a3_sacos', 15, 'Acto III · Rajan los sacos con los corvos'),
    wait('a3_mecha', 6, 'Acto III · Alguien ha llegado al polvorín'),
    // --- Act IV: the race ---
    wait('a4_llamada', 14, 'Acto IV · La orden corre hacia el norte'),
    {
      ...stand('a4_subida', at(P.sendero, -4, 4), 13, 5, 1, 'Acto IV · Sube al Morro con Ugarte y 5 hombres más'),
      leadTag: 'ugarte',
    },
    {
      ...stand('a4_cerro', at(P.cerroGordo), 14, 3, 40, 'Acto IV · Aguanta en Cerro Gordo mientras cruzan la ciudad'),
      optional: true,
      reward: 'Nadie les cortará la subida',
    },
    wait('a4_corte', 58, 'Acto IV · El 4.º de Línea rodea por la ladera'),
    wait('a4_vuelan', 24, 'Acto IV · Los del norte se quedan solos'),
    // --- Act V: the last cartridge ---
    {
      id: 'a5_reune',
      kind: 'wait',
      time: 28,
      countdown: 'always',
      hidden: true,
      title: 'Acto V · Todos al Morro: ya vienen por el lomo',
    },
    {
      ...stand('a5_cumbre', at(P.morro, 4, 2), 27, HELD, 95, 'Acto V · Cierra filas en la explanada del Morro'),
      countdown: 'always',
    },
    {
      ...stand(
        'a5_canones',
        at(ARICA_MORRO_GUNS, 8, 0),
        9,
        3,
        10,
        'Acto V · Inutiliza los cañones: 3 hombres junto a las piezas',
      ),
      optional: true,
      reward: 'Que nadie los vuelva contra el puerto',
    },
    wait('a5_ultimo', 45, 'Acto V · Se acaban las cartucheras'),
    {
      id: 'a5_mina',
      kind: 'signal',
      optional: true,
      hidden: true,
      title: 'Acto V · Vuela la mina grande del Morro',
      reward: 'Si prende, nadie más subirá por el lomo',
      call: { label: 'Volad la mina', hint: 'Los hilos llegan hasta la explanada. Es lo último que queda por hacer.' },
    },
    wait('a5_manco', 60, 'Acto V · Lagomarsino abre las válvulas del Manco Cápac'),
  ],
  triggers: [
    // --- Act I ---
    {
      id: 't_plaza',
      condition: { type: 'time', seconds: 0.3 },
      effects: [
        // The garrison has been here for months: the ground is known, not who walks on it.
        { type: 'explore', pos: WHOLE_PLAZA, radius: ARICA_PLAZA_SIZE },
        { type: 'environment', event: 'nightfall', instant: true },
        close('a0_plaza'),
        say('Artillero del Morro', '—¡Buque al frente, y sin una luz! ¡Son los chilenos! ¡A las piezas!', 6),
        say(MORE, '—¡Quietos! Que nadie tire hasta que yo lo vea.', 5),
      ],
    },
    {
      id: 't_reconoce',
      condition: done('a1_vigia'),
      effects: [
        {
          type: 'dialogue',
          speaker: MORE,
          text: '—¡Esos palos los conozco! ¡Es la «Unión»! ¡Ha pasado entre los dos que vigilan!',
          duration: 7,
          urgent: true,
        },
        { type: 'environment', event: 'dawn' },
        beat('a1_fondea'),
        look(spot(ARICA_UNION.anchor, 16, 6), 62),
        tell('Son las cinco. La corbeta pasa por la proa del «Manco Cápac» y echa el ancla junto al muelle.', 7),
      ],
    },
    {
      id: 't_fondea',
      condition: done('a1_fondea'),
      effects: [
        { type: 'environment', event: 'daylight' },
        tell('El pueblo llena la playa y una banda toca dianas. A las ocho se iza la bandera en la corbeta.', 6),
        say(
          VILLAVICENCIO,
          '—Calzado, lona y cartuchos. Bájenlos mientras me llenan las carboneras: sin carbón no salgo de aquí.',
          7,
        ),
        open('a1_carbon'),
        open('a1_cajas_1'),
        beat('a1_sur'),
        beat('a1_norte'),
        beat('a1_tarde'),
        beat('a1_tope'),
      ],
    },
    ...BOXES.map((n): TriggerDef => ({
      id: `t_cajas_${n}`,
      condition: done(`a1_cajas_${n}`),
      effects: [
        { type: 'resources', amount: { silver: BOX_ROUNDS } },
        ...(n < BOXES.length
          ? [open(`a1_cajas_${n + 1}`)]
          : [
              // Nobody is left standing by the mole: there is coal to carry.
              ...(['descargadores', 'vecinos'] as const).map((entityTag): TriggerEffect => ({
                type: 'withdraw',
                owner: 0,
                entityTag,
                from: at(ARICA_LANDING),
                radius: 7,
                pos: at(ARICA_COAL),
              })),
              say(VILLAVICENCIO, '—Eso era lo último. ¡Todos al carbón!', 4),
            ]),
      ],
    })),
    {
      id: 't_sur',
      condition: done('a1_sur'),
      effects: [
        beat('a1_en_linea'),
        say(MORE, '—El «Huáscar» viene del sur. Era nuestro hace cinco meses. Hoy tira contra nosotros.', 7),
      ],
    },
    {
      id: 't_en_linea',
      condition: done('a1_en_linea'),
      effects: [
        blast(ARICA_HUASCAR.goes.path[0], 0, -8),
        splash(ARICA_UNION.anchor, 7, -9),
        open('a1_monitor'),
        say(LAGOMARSINO, '—Nos tira de lejos y no le alcanzamos. Si me lo ordenan, salgo a buscarlo.', 6),
        say('Vecinos de Arica', '—¡A las lanchas! ¡Nosotros también cargamos!', 5),
      ],
    },
    // Always on the same ground, so whoever is watching can keep his men off it.
    {
      id: 't_bombas_sur',
      condition: done('a1_en_linea'),
      repeat: true,
      cooldown: 9,
      maxFires: 9,
      unlessAny: ['a1_huye', 'a1_parte'],
      effects: [
        blast(ARICA_HUASCAR.goes.path[0], 0, -8),
        shell(ARICA_COAL, -3, 1, 9),
        splash(ARICA_LIGHTERS.coal.b, 7, 2),
      ],
    },
    {
      id: 't_monitor',
      condition: done('a1_monitor'),
      effects: [beat('a1_tiros'), say(LAGOMARSINO, '—¡Leven! ¡A media milla y fuego con los dos cañones!', 5)],
    },
    {
      id: 't_tiros',
      condition: done('a1_tiros'),
      unlessAny: ['a1_huye'],
      effects: [
        close('a1_huye'),
        splash(ARICA_HUASCAR.goes.path[0], 4, -10),
        splash(ARICA_HUASCAR.goes.path[0], -4, -3),
        say(MORE, '—¡Se aparta! El monitor lo ha hecho virar.', 5),
      ],
    },
    {
      id: 't_norte',
      condition: done('a1_norte'),
      effects: [
        beat('a1_a_tiro'),
        beat('a1_se_va'),
        open('a1_salva'),
        say(MORE, '—¡El Cochrane, por el norte! Esperen a que cruce por delante de las baterías.', 6),
      ],
    },
    {
      id: 't_salva_corta',
      condition: done('a1_salva'),
      unlessAny: ['a1_a_tiro'],
      effects: [
        close('a1_norte_mal'),
        splash(ARICA_NORTH_REACH, 0, -4),
        say(MORE, '—¡Corta! Todavía no estaba a tiro.', 4),
      ],
    },
    {
      id: 't_salva',
      condition: done('a1_salva'),
      requiresAll: ['a1_a_tiro'],
      unlessAny: ['a1_se_va', 'a1_norte_mal'],
      effects: [
        close('a1_norte_bien'),
        blast(P.sanJose, -6, 0),
        splash(ARICA_NORTH_REACH, -2, -2),
        splash(ARICA_NORTH_REACH, 2, 5),
        say(MORE, '—¡Encuadrado! ¡Vira! ¡El Cochrane vira!', 5),
      ],
    },
    {
      id: 't_sin_salva',
      condition: done('a1_se_va'),
      unlessAny: ['a1_norte_bien', 'a1_norte_mal'],
      effects: [close('a1_norte_mal'), say(MORE, '—Se nos ha pasado. Ahora tira él.', 4)],
    },
    {
      id: 't_bombas_norte',
      condition: done('a1_norte_mal'),
      repeat: true,
      cooldown: 8,
      maxFires: 4,
      unlessAny: ['a1_parte'],
      effects: [
        shell(ARICA_LANDING, -1.5, 1, 9),
        blast(ARICA_UNION.anchor, 0, -4),
        splash(ARICA_LIGHTERS.boxes.a, 2, 4),
      ],
    },
    {
      id: 't_averia',
      condition: done('a1_norte_mal'),
      effects: [say(VILLAVICENCIO, '—¡Nos han dado en la chimenea! ¡Agua ahí! ¡Y que no pare el carbón!', 6)],
    },
    {
      id: 't_lleno',
      condition: { type: 'objective', objectiveId: 'a1_carbon', state: 'over' },
      effects: [close('a1_lleno')],
    },
    {
      id: 't_tope',
      condition: done('a1_tope'),
      unlessAny: ['a1_lleno'],
      effects: [
        close('a1_carbon'),
        say(VILLAVICENCIO, '—Con lo que haya. La gente de a bordo acabará de cargarlo.', 5),
      ],
    },
    {
      id: 't_junta',
      condition: done('a1_tarde'),
      requiresAll: ['a1_lleno'],
      effects: [
        close('a1_tope'),
        close('a1_huye'),
        close('a1_monitor', 'fail'),
        say('Vigía de la «Unión»', '—¡Un bote pasa del «Huáscar» al «Cochrane»!', 5),
        say(VILLAVICENCIO, '—Los comandantes se reúnen. Es el momento de partir.', 5),
        open('a1_ahora'),
        beat('a1_junta'),
      ],
    },
    { id: 't_se_acaba', condition: done('a1_junta'), effects: [close('a1_ahora')] },
    {
      id: 't_parte',
      condition: done('a1_ahora'),
      effects: [
        close('a1_parte'),
        close('a1_junta'),
        ...BOXES.map((n) => close(`a1_cajas_${n}`, 'fail')),
        beat('a1_sale'),
        look(spot(ARICA_ALACRAN, 10, -8), 66),
        say(VILLAVICENCIO, '—¡Corten la cadena! ¡Todo el vapor que aguante!', 5),
        tell(
          'Son las cinco de la tarde. Pasa rozando la isla del Alacrán, y la vitorean desde el muelle, la playa y el Morro.',
          8,
        ),
      ],
    },
    { id: 't_fuera', condition: done('a1_sale'), effects: [close('a1_fin')] },
    { id: 't_amarra', condition: done('a1_fin'), requiresAll: ['a1_monitor'], effects: [close('a1_amarra')] },
    // --- Act II ---
    {
      id: 't_acto2',
      condition: done('a1_fin'),
      effects: [
        ...gone(0, 'more_marzo', 'guardia', 'descargadores', 'vecinos'),
        {
          type: 'act',
          kicker: 'Acto II · 5 de junio de 1880',
          title: 'La respuesta',
          pause: true,
          image: 'media/arica/cine-puerto.webp',
          text: 'La «Unión» llegó al Callao. El puerto sigue cerrado. El 26 de mayo el ejército aliado fue vencido junto a Tacna. Arica se queda sola, con Francisco Bolognesi al mando de unos 1.700 hombres.',
        },
        join(at({ x: 84, z: 164 }), [{ kind: RIFLEMAN, count: 1, tag: 'bolognesi' }], 1),
        garrison({ x: 176, z: 214 }, [{ kind: RIFLEMAN, count: 1, tag: 'inclan' }], 1),
        garrison({ x: 178, z: 210 }, [{ kind: RIFLEMAN, count: 8, tag: 'granaderos' }], 4),
        garrison({ x: 170, z: 216 }, [{ kind: RIFLEMAN, count: 10, tag: 'artesanos' }], 4),
        garrison({ x: 162, z: 220 }, [{ kind: RIFLEMAN, count: 6, tag: 'cazadores' }], 3),
        join(at(P.casa, 0, 8), [{ kind: RIFLEMAN, count: 4, tag: 'jefes' }], 3),
        post(at({ x: 128, z: 156 }), [{ kind: CAVALRY, count: 1, tag: 'salvo' }], 1),
        walk(1, 'salvo', at(P.casa, 9, -13)),
        look(P.casa, 50),
        open('a2_salvo'),
        tell(
          'Un oficial chileno llega con bandera blanca: el mayor Juan de la Cruz Salvo trae un recado de Baquedano.',
          7,
        ),
      ],
    },
    {
      id: 't_oferta',
      condition: done('a2_salvo'),
      effects: [
        say(
          SALVO,
          '—Señor: la plaza está rodeada y nadie vendrá a socorrerla. Mi general quiere evitar una matanza inútil.',
          7,
        ),
        say(BOLOGNESI, '—Tengo deberes sagrados que cumplir. Pero no hablaré solo por mí: que pasen mis jefes.', 6),
        beat('a2_consejo'),
      ],
    },
    {
      id: 't_consejo',
      condition: done('a2_consejo'),
      effects: [
        say('Consejo de jefes', '—Inclán, Ugarte, More, Zavala, Varela… Uno por uno contestan lo mismo.', 6),
        open('a2_respuesta'),
      ],
    },
    {
      id: 't_respuesta',
      condition: done('a2_respuesta'),
      effects: [
        say(BOLOGNESI, '—Dígale a su general que pelearemos hasta quemar el último cartucho.', 8),
        walk(1, 'salvo', at({ x: 190, z: 146 })),
        walk(0, 'jefes', at(P.subida, -14, -4)),
        say(INCLAN, '—La Séptima División está formada ahí arriba, mi coronel. ¿Cuántos a cada fuerte?', 7),
        look({ x: 184, z: 210 }, 62),
        ...FORTS.map((f) => open(`a2_${f.id}`)),
        open('a2_cerro'),
      ],
    },
    // The field guns felt for the range that same morning.
    {
      id: 't_tanteo',
      condition: opened('a2_cerro'),
      repeat: true,
      cooldown: 8,
      maxFires: 5,
      unlessAny: ['a2_cerro'],
      effects: [splash(P.ciudadela, 16, 9), splash(P.este, 18, -6)],
    },
    {
      id: 't_bombardeo',
      condition: done('a2_cerro'),
      requiresAll: ['a2_ciudadela', 'a2_este'],
      effects: [
        ...gone(1, 'salvo'),
        ...gone(0, 'jefes'),
        {
          type: 'act',
          kicker: 'Acto II · 6 de junio de 1880',
          title: 'El bombardeo',
          image: 'media/arica/intro-bombardeo.webp',
          text: 'A mediodía rompen el fuego las baterías de tierra y la escuadra. En el Morro, More manda ocho o nueve piezas viejas y ciento sesenta hombres.',
        },
        ...ROUNDS.map((r) => post(at(BATTERIES[r.battery]), [{ kind: ARTILLERY, count: 2, tag: r.battery }], 5)),
        join(at(ARICA_MORRO_GUNS, 9, 0), [{ kind: RIFLEMAN, count: 1, tag: 'more' }], 1),
        join(at(ARICA_MORRO_GUNS, 8, 0), [{ kind: REPUBLICA_DEFENSOR, count: 7, tag: 'artilleros' }], 4),
        join(at(P.casa, 14, 14), [{ kind: RIFLEMAN, count: 1, tag: 'ugarte_dia' }], 1),
        join(at(P.casa, 14, 16), [{ kind: RIFLEMAN, count: 16, tag: 'octava_dia' }], 5),
        look(P.morro, 60),
        say(
          MORE,
          '—Solo hay para una salva por pasada. O al barco que entra, o a las baterías que castigan a los fuertes. Ordene.',
          9,
        ),
        beat('a2_canoneo'),
        close('a2_abren_1'),
      ],
    },
    ...ROUNDS.flatMap((r): TriggerDef[] => [
      {
        id: `t_ronda_${r.n}`,
        condition: done(`a2_abren_${r.n}`),
        effects: [
          beat(`a2_a_tiro_${r.n}`),
          beat(`a2_se_va_${r.n}`),
          beat(`a2_pasa_${r.n}`),
          open(`a2_mar_${r.n}`),
          open(`a2_tierra_${r.n}`),
        ],
      },
      {
        id: `t_andanada_${r.n}`,
        condition: done(`a2_a_tiro_${r.n}`),
        effects: [
          // She fires as she turns.
          blast(ARICA_MORRO_GUNS, 4, -16),
          splash(ARICA_MONITOR, 7, 4),
          splash(P.sanJose, -10, 3),
        ],
      },
      // Too soon and too late fall in the water; what is hit once is not hit again.
      {
        id: `t_corto_${r.n}`,
        condition: done(`a2_mar_${r.n}`),
        unlessAny: [`a2_a_tiro_${r.n}`, `a2_impacto_${r.n}`],
        effects: [
          close(`a2_agua_${r.n}`),
          close(`a2_tierra_${r.n}`, 'fail'),
          splash(ARICA_GUN_REACH, 0, -6),
          splash(ARICA_GUN_REACH, 3, 2),
          say(MORE, '—¡Corta! Al agua. No estaba a tiro.', 5),
        ],
      },
      {
        id: `t_largo_${r.n}`,
        condition: done(`a2_mar_${r.n}`),
        requiresAll: [`a2_se_va_${r.n}`],
        unlessAny: [`a2_impacto_${r.n}`, `a2_agua_${r.n}`],
        effects: [
          close(`a2_agua_${r.n}`),
          close(`a2_tierra_${r.n}`, 'fail'),
          splash(ARICA_GUN_REACH, 0, 6),
          say(MORE, '—¡Tarde! Ya se iba.', 4),
        ],
      },
      {
        id: `t_blanco_${r.n}`,
        condition: done(`a2_mar_${r.n}`),
        requiresAll: [`a2_a_tiro_${r.n}`],
        unlessAny: [`a2_agua_${r.n}`, `a2_se_va_${r.n}`],
        effects: [
          close(`a2_impacto_${r.n}`),
          close(`a2_tierra_${r.n}`, 'fail'),
          blast(ARICA_GUN_REACH, 0, -2),
          blast(ARICA_GUN_REACH, 1, 4),
          say(
            MORE,
            r.ship === 'Cochrane'
              ? '—¡En el Cochrane! ¡Dentro de la batería! ¡Arde! ¡Se retira!'
              : '—¡Tocada la Covadonga! ¡Hace agua!',
            6,
          ),
        ],
      },
      {
        id: `t_tierra_${r.n}`,
        condition: done(`a2_tierra_${r.n}`),
        unlessAny: [`a2_mar_${r.n}`],
        effects: [
          close(`a2_mar_${r.n}`, 'fail'),
          close(`a2_calla_${r.battery}`),
          blast(BATTERIES[r.battery]),
          blast(BATTERIES[r.battery], 3, 2),
          walk(1, r.battery, at(BATTERIES[r.battery], 16, -10)),
          say(MORE, '—Esa batería engancha y se va. Los fuertes respirarán.', 5),
        ],
      },
    ]),
    { id: 't_otra_2', condition: done('a2_pasa_1'), effects: [close('a2_abren_2')] },
    { id: 't_otra_3', condition: done('a2_pasa_2'), effects: [close('a2_abren_3')] },
    ...SHELLED.map((s, i): TriggerDef => ({
      id: `t_granadas_${i + 1}`,
      condition: opened('a2_canoneo'),
      repeat: true,
      cooldown: 11 + i * 2,
      maxFires: 11,
      unlessAny: [`a2_calla_${s.tag}`, 'a2_canoneo'],
      effects: [
        ...s.falls.map((p) => shell(p, 0, 0, 11)),
        { type: 'strike', pos: at(BATTERIES[s.tag], -4, 0), radius: 0, damage: 0, miss: true },
      ],
    })),
    {
      id: 't_lautaro',
      condition: done('a2_abren_2'),
      effects: [
        close('a2_aviso'),
        column(at(P.chacalluta), at(P.wateree, 6, 4), [{ kind: CHILE_INFANTE, count: 12, tag: 'lautaro' }]),
        say('Juan Pablo Ayllón', '—¡Infantería por la playa! ¡Vienen de Chacalluta hacia el casco del Wateree!', 6),
        say(BOLOGNESI, '—Ugarte: al Chinchorro con la Octava. Que vean que hay quien los espere.', 6),
        open('a2_chinchorro'),
      ],
    },
    {
      id: 't_chinchorro',
      condition: done('a2_chinchorro'),
      effects: [
        walk(1, 'lautaro', at(P.chacalluta)),
        say(UGARTE, '—Dan media vuelta sin pelear. Han venido a mirar… o a que miremos nosotros.', 7),
      ],
    },
    {
      id: 't_tarde',
      condition: done('a2_canoneo'),
      requiresAll: ['a2_chinchorro'],
      effects: [
        ...gone(1, 'lautaro', ...ROUNDS.map((r) => r.battery)),
        { type: 'environment', event: 'nightfall' },
        beat('a2_elmore'),
        post(at({ x: 128, z: 156 }), [{ kind: CAVALRY, count: 1, tag: 'elmore' }], 1),
        walk(1, 'elmore', at(P.casa, 3, -7)),
        ...gone(0, 'bolognesi'),
        join(at(P.casa, 0, 0), [{ kind: RIFLEMAN, count: 1, tag: 'bolognesi' }], 1),
        look(P.casa, 46),
        tell(
          'A las cuatro callan los cañones. Ya de noche vuelve Teodoro Elmore, el ingeniero de las minas, preso desde el día 2: lo envía Baquedano con otra oferta.',
          9,
        ),
      ],
    },
    {
      id: 't_elmore',
      condition: done('a2_elmore'),
      effects: [
        say(BOLOGNESI, '—La respuesta es la misma. Vaya usted y dígala.', 6),
        say(
          ELMORE,
          '—Tengo palabra de volver, y vuelvo. Pero refuercen el Este y la Ciudadela, coronel. Por ahí será.',
          8,
        ),
        open('a2_norte'),
        open('a2_medio'),
      ],
    },
    // --- Act III ---
    ...(['a2_norte', 'a2_medio'] as const).map((way): TriggerDef => ({
      id: `t_acto3_${way}`,
      condition: done(way),
      unlessAny: [way === 'a2_norte' ? 'a2_medio' : 'a2_norte'],
      effects: [
        close(way === 'a2_norte' ? 'a2_medio' : 'a2_norte', 'fail'),
        close('a2_noche'),
        ...gone(1, 'elmore', 'lautaro'),
        ...gone(0, 'bolognesi', 'octava_dia', 'ugarte_dia'),
        { type: 'rest' },
        {
          type: 'act',
          kicker: 'Acto III · 7 de junio, cinco y media de la mañana',
          title: 'A oscuras',
          image: 'media/arica/intro-morro.webp',
          text: 'Las hogueras del campamento chileno han ardido hasta medianoche, pero no había nadie junto a ellas. El 3.º y el 4.º de Línea han pasado la noche tendidos a un kilómetro de los fuertes, sin fumar y sin hablar. Contra la Ciudadela y el Este viene el triple de gente de la que hay dentro.',
        },
        join(at(P.morro, 6, 2), [{ kind: RIFLEMAN, count: 1, tag: 'bolognesi' }], 1),
        join(
          at(P.chinchorro),
          [
            { kind: RIFLEMAN, count: 1, tag: 'ugarte' },
            { kind: RIFLEMAN, count: 1, tag: 'saenz' },
            { kind: RIFLEMAN, count: way === 'a2_norte' ? 18 : 10, tag: 'octava' },
          ],
          6,
        ),
        ...(way === 'a2_medio'
          ? [join(at(P.cerroGordo, -4, 0), [{ kind: RIFLEMAN, count: 8, tag: 'media_octava' }], 4)]
          : []),
        column(at(P.tercero), at(P.ciudadela), [
          { kind: CHILE_INFANTE, count: 9, tag: 'tercero' },
          { kind: SOLDIER, count: 7, tag: 'tercero' },
        ]),
        column(at(P.cuarto), at(P.este), [
          { kind: CHILE_INFANTE, count: 8, tag: 'cuarto' },
          { kind: SOLDIER, count: 7, tag: 'cuarto' },
        ]),
        look({ x: 218, z: 206 }, 64),
        say(INCLAN, '—¡A las armas! ¡Los tenemos encima! ¡Fuego!', 5),
        beat('a3_alba'),
        beat('a3_sacos'),
        ...FORTS.map((f) => open(`a3_${f.id}`)),
      ],
    })),
    ...MINES.map((m, i): TriggerDef => ({
      id: `t_mina_${i + 1}`,
      condition: { type: 'enemy_in_area', pos: at(m), radius: 5 },
      requiresAll: ['a2_noche'],
      effects: [
        { type: 'strike', pos: at(m), radius: 5, damage: 24, blast: true },
        ...(i ? [] : [tell('Revienta una mina; las demás no. La columna no se detiene.', 5)]),
      ],
    })),
    {
      id: 't_sacos',
      condition: done('a3_sacos'),
      effects: [
        { type: 'site_phase', phase: 'brechas' },
        say(INCLAN, '—¡Rajan los sacos con los corvos! ¡Se nos viene el muro abajo! El que pueda, a Cerro Gordo.', 7),
      ],
    },
    {
      id: 't_dentro',
      condition: { type: 'enemy_in_area', pos: at(P.ciudadela), radius: 6 },
      requiresAll: ['a3_sacos'],
      unlessAny: ['a3_alba'],
      effects: [
        beat('a3_mecha'),
        say('Justo Arias y Aragüez', '—¡No me rindo! ¡Viva el Perú!', 4),
        {
          type: 'dialogue',
          speaker: INCLAN,
          text: '—¡Fuera de la Ciudadela! ¡El polvorín!',
          duration: 5,
          urgent: true,
        },
      ],
    },
    {
      id: 't_polvorin',
      condition: done('a3_mecha'),
      effects: [
        close('a3_polvorin'),
        { type: 'site_phase', phase: 'ciudadela' },
        { type: 'environment', event: 'dawn' },
        { type: 'strike', owner: 0, pos: at(P.ciudadela), radius: 9, damage: 70, blast: true },
        { type: 'strike', owner: 1, pos: at(P.ciudadela), radius: 9, damage: 70 },
        blast(P.ciudadela, 4, -3),
        blast(P.ciudadela, -4, 4),
        tell('El polvorín de la Ciudadela vuela con los de dentro y los de fuera. Amanece.', 6),
      ],
    },
    ...RETREATS.flatMap((r): TriggerDef[] => [
      { id: `t_abre_${r.id}`, condition: done('a3_sacos'), unlessAny: [r.unless], effects: [open(r.id)] },
      // Everyone who could leave has left.
      {
        id: `t_hecho_${r.id}`,
        condition: done(r.id),
        requiresAll: ['a3_polvorin'],
        effects: [close('a3_alba')],
      },
    ]),
    // --- Act IV ---
    {
      id: 't_acto4',
      condition: done('a3_alba'),
      effects: [
        ...FORTS.map((f) => close(`a3_${f.id}`, 'fail')),
        ...RETREATS.map((r) => close(r.id, 'fail')),
        // The fort is gone by now, whoever put the match to it.
        { type: 'site_phase', phase: 'ciudadela' },
        { type: 'environment', event: 'dawn' },
        {
          type: 'act',
          kicker: 'Acto IV · Seis de la mañana',
          title: 'La carrera',
          image: 'media/arica/intro-asalto.webp',
          text: 'El norte no era. La Octava División tiene que cruzar la ciudad y subir al Morro antes que el enemigo. Cerro Gordo es lo único que hay en medio.',
        },
        open('a4_cerro'),
        beat('a4_llamada'),
        column(at(P.este, -6, -4), at(P.cerroGordo, 4, 0), [{ kind: CHILE_INFANTE, count: 5, tag: 'cuarto' }]),
        post(at({ x: 154, z: 194 }), [{ kind: CHILE_INFANTE, count: 4, tag: 'tercero' }], 5),
      ],
    },
    {
      id: 't_primera',
      condition: done('a3_alba'),
      unlessAny: ['a3_este'],
      effects: [column(at(P.este, -6, 4), at(P.cerroGordo, 4, 4), [{ kind: CHILE_INFANTE, count: 5, tag: 'cuarto' }])],
    },
    { id: 't_antes', condition: done('a3_ciudadela'), requiresAll: ['a3_alba'], effects: [close('a4_llamada')] },
    {
      id: 't_oleada',
      condition: opened('a4_cerro'),
      repeat: true,
      cooldown: 15,
      maxFires: 3,
      effects: [
        column(at(P.este, 2, -2), at(P.cerroGordo, 4, 0), [
          { kind: CHILE_INFANTE, count: 3, tag: 'cuarto' },
          { kind: SOLDIER, count: 3, tag: 'cuarto' },
        ]),
      ],
    },
    {
      id: 't_llamada',
      condition: done('a4_llamada'),
      effects: [
        look(P.chinchorro),
        say(UGARTE, '—¡Al Morro! ¡Zavala, el Tarapacá! ¡Sáenz Peña, el Iquique! ¡A la carrera, por la ciudad!', 7),
        open('a4_subida'),
        beat('a4_corte'),
        beat('a4_vuelan'),
      ],
    },
    {
      id: 't_vuelan',
      condition: done('a4_vuelan'),
      effects: [
        { type: 'site_phase', phase: 'norte' },
        ...ARICA_NORTH_BATTERIES.flatMap((p) => [blast(p), blast(p, -3, 5)]),
        say('Juan Pablo Ayllón', '—Sin infantería no se sostienen. Clavad las piezas y dad fuego. Que no las usen.', 7),
      ],
    },
    {
      id: 't_cerro',
      condition: done('a4_cerro'),
      effects: [say(INCLAN, '—¡Mirad la cuesta! ¡Van subiendo! ¡Ahora nosotros, al Morro!', 5)],
    },
    {
      id: 't_corte',
      condition: done('a4_corte'),
      unlessAny: ['a4_cerro', 'a4_subida'],
      effects: [
        close('a4_cerro', 'fail'),
        column(at({ x: 158, z: 196 }), at(P.subida, 2, 4), [{ kind: CHILE_INFANTE, count: 7, tag: 'tercero' }]),
        tell('Cerro Gordo ha cedido y tiradores chilenos bajan por la ladera a cortar la subida.', 6),
      ],
    },
    // --- Act V ---
    {
      id: 't_acto5',
      condition: done('a4_subida'),
      effects: [
        close('a4_cerro', 'fail'),
        close('a4_vuelan'),
        {
          type: 'act',
          kicker: 'Acto V · Poco antes de las siete',
          title: 'El último cartucho',
          image: 'media/arica/intro-cumbre.webp',
          text: 'Los que quedan de tres divisiones se juntan en la explanada. Detrás está el acantilado; abajo, el Manco Cápac. No hay más sitio adonde ir.',
        },
        say(SAENZ, '—Medio batallón ha llegado conmigo. Zavala quedó en la cuesta.', 6),
        look(P.morro, 60),
        { type: 'environment', event: 'daylight' },
        beat('a5_reune'),
        beat('a5_manco'),
        open('a5_canones'),
      ],
    },
    // The gunners the ships did not reach.
    ...ROUNDS.map((r): TriggerDef => ({
      id: `t_artilleros_${r.n}`,
      condition: done('a4_subida'),
      requiresAll: [`a2_impacto_${r.n}`],
      effects: [join(at(P.morro, -4, r.n * 4 - 8), [{ kind: REPUBLICA_DEFENSOR, count: 3 }], 3)],
    })),
    {
      id: 't_lomo',
      condition: opened('a5_cumbre'),
      repeat: true,
      cooldown: 20,
      maxFires: 4,
      effects: [
        column(at(P.cerroGordo, -4, 0), at(P.morro, 14, 4), [
          { kind: CHILE_INFANTE, count: 3, tag: 'cuarto' },
          { kind: SOLDIER, count: 2, tag: 'cuarto' },
        ]),
      ],
    },
    {
      id: 't_cuesta',
      condition: opened('a5_cumbre'),
      repeat: true,
      cooldown: 24,
      maxFires: 4,
      effects: [column(at(P.subida, 8, 0), at(P.sendero), [{ kind: CHILE_INFANTE, count: 3, tag: 'tercero' }])],
    },
    {
      id: 't_reune',
      condition: done('a5_reune'),
      effects: [
        open('a5_cumbre'),
        beat('a5_ultimo'),
        {
          type: 'dialogue',
          speaker: BOLOGNESI,
          text: '—No hay más cajas. Lo que cada uno lleve encima. ¡Apuntad!',
          duration: 6,
          urgent: true,
        },
      ],
    },
    {
      id: 't_de_la_union',
      condition: done('a5_reune'),
      requiresAll: ['a1_cajas_1'],
      effects: [say(MORE, '—Estos cartuchos los trajo la «Unión». Que no se pierda uno.', 5)],
    },
    {
      id: 't_canones',
      condition: done('a5_canones'),
      effects: [
        blast(ARICA_MORRO_GUNS, 0, -4),
        blast(ARICA_MORRO_GUNS, 0, 5),
        say(MORE, '—Doble carga y arena en la boca. Este ya no tira más, ni para ellos.', 6),
      ],
    },
    {
      id: 't_ultimo',
      condition: done('a5_ultimo'),
      effects: [
        open('a5_mina'),
        column(at(P.cerroGordo, -2, 4), at(P.morro, 12, 6), [{ kind: CHILE_INFANTE, count: 5, tag: 'buin' }]),
        say(MORE, '—El Buin sube por el lomo. Queda la mina grande, coronel.', 6),
      ],
    },
    {
      id: 't_mina_grande',
      condition: done('a5_mina'),
      effects: [say(MORE, '—¡Nada! ¡No prende! Han cortado los hilos, o la pólvora está muerta.', 6)],
    },
    {
      id: 't_manco',
      condition: done('a5_manco'),
      effects: [
        splash(ARICA_MONITOR, 0, 5),
        tell('En la bahía, Lagomarsino echa a pique el Manco Cápac para que no lo tomen.', 6),
      ],
    },
    {
      id: 't_vacios',
      condition: { type: 'stock_below', resource: 'silver', amount: 5 },
      requiresAll: ['a5_reune'],
      effects: [say(BOLOGNESI, '—Ese era el último. A la bayoneta.', 5)],
    },
    {
      id: 't_deshecha',
      condition: { type: 'army_below', count: HELD },
      requiresAll: ['a4_subida'],
      unlessAny: ['a5_cumbre'],
      effects: [
        {
          type: 'defeat',
          text: 'La explanada se queda sin defensores antes de que nadie cierre filas. Repliega a más gente del este y no la gastes en la cuesta.',
        },
      ],
    },
  ],
};

/** What each Chilean battery fires on, for its button. */
function placeName(battery: (typeof ROUNDS)[number]['battery']): string {
  return { krupp_1: 'la Ciudadela', krupp_2: 'el fuerte Este', krupp_3: 'Cerro Gordo' }[battery];
}
