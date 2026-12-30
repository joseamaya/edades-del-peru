import { Era, CivId, HistoricalPeriod, UnitKind } from '../../../core/types';
import type { EnvironmentEventId } from '../../../core/environment';
import { highValleyVegetation } from '../../../model/defs/profiles';
import { CUSCO1536_HEIGHTFIELD } from '../../../model/defs/cusco1536Heightmap';
import {
  CUSCO_1536_PLACES,
  CUSCO_1536_SIZE,
  OLLANTAYTAMBO_CHANNELS,
  OLLANTAYTAMBO_FLOOD,
} from '../../../model/defs/cusco1536Valley';
import { CUSCO_1536_BARRICADES, CUSCO_1536_FIRES } from '../../../model/defs/cusco1536Works';
import type { MissionDef, MissionPoint, ObjectiveDef, TriggerDef, TriggerEffect } from '../../types';

// Cusco en llamas in five acts, May 1536 to January 1537. Documented (Prescott, after Pedro Pizarro; Hemming, ch. 10-11):
// the descent from Sacsayhuamán, hot stones wrapped in cotton on the thatch, barricades in the streets and the refuge
// that did not burn; Juan Pizarro's ride out as if for Lima, his night assault and his wound; Villac Umu's way out for
// help and the noble who held the tower alone; the dispersion of August; the plain of Ollantaytambo flooded to the
// horses' girths, and Manco on horseback.
// The game's own: the order of the quarters, chasing the riders or not, how many leave with Villac Umu and how many go
// home to sow, when the water is let go, and every number of men (docs/historia/campanas/cusco_1536.md).
type Place = { readonly x: number; readonly z: number };
type Troops = { kind: UnitKind; count: number; tag?: string }[];
const P = CUSCO_1536_PLACES;
const at = (p: Place, dx = 0, dz = 0): MissionPoint => ({ dx: p.x + dx, dz: p.z + dz });
const spot = (p: Place, dx = 0, dz = 0): Place => ({ x: p.x + dx, z: p.z + dz });
const norm = (p: Place) => ({ x: p.x / CUSCO_1536_SIZE, z: p.z / CUSCO_1536_SIZE });

const { CARAVAN, CAVALRY, INCA_SLINGER, INCA_WARRIOR, SOLDIER, WORKER } = UnitKind;

const VILLAC = 'Villac Umu';
const PAUCAR = 'Paucar Huaman';
const CUSI = 'Titu Cusi Gualpa';
const JUAN = 'Juan Pizarro';
const HERNANDO = 'Hernando Pizarro';
const MANCO = 'Manco Inca';

const say = (speaker: string, text: string, duration = 7): TriggerEffect => ({
  type: 'dialogue',
  speaker,
  text,
  duration,
});
/** Said over whatever was being told: a word that would come too late. */
const shout = (speaker: string, text: string, duration = 5): TriggerEffect => ({
  type: 'dialogue',
  speaker,
  text,
  duration,
  urgent: true,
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
const walk = (owner: 0 | 1, entityTag: string, pos: MissionPoint, pace?: number): TriggerEffect => ({
  type: 'withdraw',
  owner,
  entityTag,
  pos,
  ...(pace === undefined ? {} : { pace }),
});
const flee = (owner: 0 | 1, entityTag: string, pos: MissionPoint): TriggerEffect => ({
  type: 'withdraw',
  owner,
  entityTag,
  pos,
  rout: true,
});
const gone = (owner: 0 | 1, ...tags: string[]): TriggerEffect[] =>
  tags.map((entityTag) => ({ type: 'withdraw', owner, entityTag, pos: at(P.plaza), disband: true }));
/** A whole side leaves the board. */
const clear = (owner: 0 | 1): TriggerEffect => ({ type: 'withdraw', owner, pos: at(P.plaza), disband: true });
const done = (objectiveId: string): TriggerDef['condition'] => ({ type: 'objective', objectiveId, state: 'completed' });
const failed = (objectiveId: string): TriggerDef['condition'] => ({ type: 'objective', objectiveId, state: 'failed' });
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
/** Enemies who stand at a place. */
const post = (place: MissionPoint, units: Troops, radius = 4): TriggerEffect => ({
  type: 'wave',
  owner: 1,
  units,
  pos: place,
  objective: 'position',
  radius,
  quiet: true,
});
/** Enemies who come and keep coming. */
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
/** `yaw` turns the view: the walls of Sacsayhuamán look north, away from the city. */
const look = (p: Place, zoom = 56, yaw?: number): TriggerEffect => ({
  type: 'camera',
  pos: at(p),
  reveal: 34,
  zoom,
  seconds: 2.5,
  ...(yaw === undefined ? {} : { yaw }),
});
const environment = (event: EnvironmentEventId): TriggerEffect => ({ type: 'environment', event });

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
/** The people of service at work on something. */
const work = (id: string, pos: MissionPoint, radius: number, hands: number, time: number, title: string) =>
  ({
    id,
    kind: 'hold',
    pos,
    radius,
    time,
    minUnits: hands,
    unitKind: WORKER,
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
const mark = (id: string): ObjectiveDef => wait(id, 0, 'Cusco en llamas');

/** The two quarters by which the army can come into the city; the other one has time to arm. */
const QUARTERS = [
  {
    id: 'a1_colcampata',
    other: 'a1_coracora',
    burn: 'a1_quema_colcampata',
    place: P.colcampata,
    name: 'Colcampata',
    title: 'Acto I · Entra por Colcampata',
    call: {
      label: 'Por Colcampata',
      hint: 'El barrio alto, a tus pies y mal guardado. Pero en Cora Cora tendrán tiempo de reunir caballos.',
    },
    fires: CUSCO_1536_FIRES.colcampata,
  },
  {
    id: 'a1_coracora',
    other: 'a1_colcampata',
    burn: 'a1_quema_coracora',
    place: P.patio,
    name: 'Cora Cora',
    title: 'Acto I · Entra por Cora Cora',
    call: {
      label: 'Por Cora Cora',
      hint: 'Pegado a la plaza, por sorpresa. Los jinetes saldrán enseguida, y los aliados se harán fuertes en Colcampata.',
    },
    fires: CUSCO_1536_FIRES.coraCora,
  },
] as const;

const BARRICADES = [
  { id: 'a1_norte', ...CUSCO_1536_BARRICADES.norte, name: 'la calle de Suntur Huasi' },
  { id: 'a1_oeste', ...CUSCO_1536_BARRICADES.oeste, name: 'la calle de Colcampata' },
] as const;

/** Who goes out with Villac Umu: each man is saved when he himself reaches the road of Calca. */
const ESCORT = Array.from({ length: 14 }, (_, i) => ({ tag: `escolta_${i + 1}`, saved: `a3_va_${i + 1}` }));
const FEW = 6;
const PARTIES = [
  {
    id: 'a3_pocos',
    other: 'a3_muchos',
    escort: ESCORT.slice(0, FEW),
    title: 'Acto III · Que salgan seis hombres',
    call: {
      label: 'Que salgan seis',
      hint: 'La torre se queda con más brazos. Los que lleguen a Calca, seis como mucho, pelearán en Ollantaytambo.',
    },
  },
  {
    id: 'a3_muchos',
    other: 'a3_pocos',
    escort: ESCORT,
    title: 'Acto III · Que salgan catorce hombres',
    call: {
      label: 'Que salgan catorce',
      hint: 'La torre quedará casi sola. Los que lleguen a Calca pelearán en Ollantaytambo.',
    },
  },
] as const;

/** Who goes home to sow in August. */
const SOWING = [
  {
    id: 'a4_mitad',
    other: 'a4_casi',
    leave: 8,
    back: 5,
    title: 'Acto IV · Manda a sembrar a ocho hombres',
    call: { label: 'Que vuelvan ocho', hint: 'Tendrás más gente para la última salida, y menos en enero.' },
  },
  {
    id: 'a4_casi',
    other: 'a4_mitad',
    leave: 15,
    back: 12,
    title: 'Acto IV · Manda a sembrar a quince hombres',
    call: { label: 'Que vuelvan quince', hint: 'Habrá maíz, y en enero volverán. Pero el cerco se queda muy flaco.' },
  },
] as const;

const SOUTH_VIEW = Math.PI;
/** Where the way from the river crosses the plain: the horses pass here on their way to the gate. */
const CROSSING = spot(P.llano, 22, -10);
/** Fewer than these cannot go on. */
const HELD = 4;

export const mCusco1536: MissionDef = {
  id: 'm_cusco_1536',
  commanders: ['manco_inca'],
  title: 'Cusco en llamas',
  subtitle: 'Cusco–Ollantaytambo · 1536–1537',
  history:
    'En 1533 los españoles coronaron a Manco Inca para gobernar a través de él. Lo humillaron, lo encadenaron y le pidieron oro sin fin. En abril de 1536 Manco escapa del Cusco y llama a los cuatro suyos. Decenas de miles de guerreros rodean la ciudad, donde resisten unos 190 españoles con cientos de cañaris, chachapoyas y otros aliados andinos.',
  victory:
    'Hernando Pizarro huye de noche y deja sus tiendas en el llano. Manco ha vencido, pero la guerra no termina ahí. En la primavera europea de 1537 Diego de Almagro vuelve de Chile con su ejército y toma el Cusco. Con dos ejércitos españoles en la sierra, Manco deja Ollantaytambo y se retira a las montañas de Vilcabamba. Desde allí, él y sus hijos resistirán treinta y cinco años.',
  defeat:
    'El ejército de Manco se deshace antes de tiempo. Los españoles salen del Cusco y persiguen a los que huyen por el valle.',
  outcome: 'resistencia',
  period: HistoricalPeriod.VICEROYALTY,
  periodNote: 'La misión va del 6 de mayo de 1536 a enero de 1537',
  narrator: 'Rebelión de Manco Inca',
  playerCiv: CivId.INCA,
  enemyCiv: CivId.HUESTE_INDIANA,
  playerName: 'Ejército de Manco Inca',
  enemyName: 'Hueste de los Pizarro y aliados andinos',
  region: 'high_andes',
  map: { seed: 1536, type: 'andes', size: CUSCO_1536_SIZE },
  layout: {
    labels: [
      { text: 'Haukaypata', ...norm(P.plaza), kind: 'settlement' },
      { text: 'Hatun Cancha', ...norm(P.hatunCancha), kind: 'region' },
      { text: 'Colcampata', ...norm(P.colcampataSala), kind: 'region' },
      { text: 'Coricancha', ...norm(P.coricancha), kind: 'region' },
      { text: 'Sacsayhuamán', ...norm(P.muyuq), kind: 'settlement' },
      { text: 'Camino de Chinchaysuyu', ...norm(P.hondonada), kind: 'region' },
      { text: 'Camino de Calca', ...norm(P.calca), kind: 'region' },
      { text: 'Ollantaytambo', ...norm(P.templo), kind: 'settlement' },
      { text: 'Río del valle', x: 60 / CUSCO_1536_SIZE, z: 290 / CUSCO_1536_SIZE, kind: 'water' },
    ],
    base: norm(P.ladera),
    opening: norm(spot(P.colcampata, -8, 0)),
    enemyBase: norm(P.hatunCancha),
    discoveries: [{ heritageId: 'suntur_huasi' }, { heritageId: 'sacsayhuaman' }, { heritageId: 'ollantaytambo' }],
    site: {
      id: 'cusco_inca_site',
      y: 5,
      hideModel: true,
      heightField: CUSCO1536_HEIGHTFIELD,
      focus: norm(P.plaza),
      keepout: [
        { x: 236 / CUSCO_1536_SIZE, z: 214 / CUSCO_1536_SIZE, rx: 0.24, rz: 0.21 },
        { x: 231 / CUSCO_1536_SIZE, z: 104 / CUSCO_1536_SIZE, rx: 0.19, rz: 0.13 },
        { x: 64 / CUSCO_1536_SIZE, z: 200 / CUSCO_1536_SIZE, rx: 0.17, rz: 0.24 },
        ...[P.hondonada, P.canaris, P.calca, P.entrada, P.campo, P.rebano, P.qollqas, P.ladera].map((p) => ({
          ...norm(p),
          rx: 0.05,
          rz: 0.05,
        })),
      ],
    },
    hazards: [{ kind: 'flood', ...OLLANTAYTAMBO_FLOOD, event: 'plain_flood', mires: 0.3 }],
    roads: [
      { from: at(P.ladera), to: at(P.colcampata), width: 2.5 },
      { from: at(P.colcampata, -10, 4), to: at(P.calleOeste), width: 2.5, stonePath: true },
      { from: at(P.calleOeste, 2, 10), to: at(P.plaza, -20, 0), width: 3, stonePath: true },
      { from: at(P.plaza, 12, 0), to: at(P.puertaHatun), width: 3, stonePath: true },
      { from: at(P.calleOeste, 0, 10), to: at(P.salidaOeste, 3, -8), width: 3, stonePath: true },
      { from: at(P.salidaOeste, 3, -8), to: at(P.hondonada, 2, 40), width: 3, stonePath: true },
      { from: at(P.hondonada, 2, 40), to: at(P.hondonada), width: 3, stonePath: true },
      { from: at(P.canaris, 0, -14), to: at(P.calca), width: 3, stonePath: true },
      { from: at(P.canaris, 0, -14), to: at(P.canaris, -2, 26), width: 3, stonePath: true },
      { from: at(P.camino, 30, -6), to: at(P.entrada), width: 3, stonePath: true },
      { from: at(P.entrada), to: at(P.llano, 20, 4), width: 3, stonePath: true },
      { from: at(P.llano, 20, 4), to: at(P.puerta, 0, 10), width: 3, stonePath: true },
    ],
  },
  mapOverrides: {
    culturalLandscape: null,
    vegetationKit: 'andes',
    vegetation: highValleyVegetation(0.34),
    resources: { tree: 0, mine: 0, well: 0, berry: 0, hunt: 0, fishing: 0, scatter: 0 },
  },
  atmosphere: {
    fogDensity: 0.001,
    sunWarmth: 0.98,
    skyTint: '#c6d0d2',
    naturalLight: { bounce: '#8a8468', ground: { trodden: '#8f7752', tilled: '#6c5a3d' } },
  },
  timeOfDay: 'morning',
  startingEra: Era.VICEROYALTY,
  unitSpeedScale: 0.9,
  startingResources: { food: 0, wood: 0, silver: 0, stone: 0 },
  start: {
    playerBase: false,
    enemyBase: false,
    enemyOpeningUnits: false,
    openingUnits: false,
    units: [
      { kind: INCA_WARRIOR, dx: 4, dz: 2, count: 1, tag: 'villac_umu' },
      { kind: INCA_WARRIOR, dx: 3, dz: 6, count: 14 },
      { kind: INCA_SLINGER, dx: -1, dz: 2, count: 10 },
      { kind: SOLDIER, dx: 6, dz: 0, count: 8 },
      { kind: WORKER, dx: 2, dz: 10, count: 6 },
    ],
  },
  enemy: { active: true, difficulty: 'normal', aggression: 0.8, economy: false, attacks: false, scripted: true },
  tutorial: true,
  modelMission: true,
  epilogueImage: 'media/cusco-1536/intro-epilogo.webp',
  introStyle: 'cinema',
  intro: [
    {
      kicker: 'Cusco · mayo de 1536',
      title: 'El Inca que coronaron',
      text: 'Los Pizarro coronaron a Manco para mandar en su nombre. Lo encadenaron, le escupieron y le exigieron oro. En abril sale del Cusco con la promesa de traerles una estatua de oro macizo. No vuelve. Vuelve su ejército.',
      seconds: 15,
      source: 'docs/historia/campanas/cusco_1536.md',
      image: 'media/cusco-1536/cine-ciudad.webp',
      motion: 'push',
    },
    {
      kicker: 'De mayo a enero',
      title: 'Una ciudad y un valle',
      text: 'La gente de Villac Umu bajará de Sacsayhuamán para quemar el Cusco. Los españoles, encerrados junto a la plaza, intentarán recuperar la fortaleza. Ocho meses después, Hernando Pizarro irá a buscar a Manco a Ollantaytambo.',
      seconds: 18,
      source: 'docs/historia/campanas/cusco_1536.md',
      map: {
        view: { x: 0, z: 0, size: 320 },
        marks: [
          { x: P.plaza.x, z: P.plaza.z + 24, label: 'Cusco', side: 'place' },
          { x: P.muyuq.x, z: P.muyuq.z, label: 'Sacsayhuamán', side: 'player', delay: 0.6 },
          { x: P.hatunCancha.x + 6, z: P.hatunCancha.z - 6, label: 'Los Pizarro', side: 'enemy', delay: 1.2 },
          { x: P.templo.x, z: P.templo.z + 10, label: 'Ollantaytambo', side: 'player', delay: 5 },
        ],
        routes: [
          {
            side: 'player',
            label: 'Villac Umu',
            points: [P.ladera, P.colcampata, P.patio].map(({ x, z }) => ({ x, z })),
            delay: 1.8,
          },
          {
            side: 'enemy',
            label: 'Juan Pizarro',
            points: [P.salidaOeste, P.hondonada, spot(P.explanada, -50, 0), P.explanada].map(({ x, z }) => ({ x, z })),
            delay: 3,
            draw: 2.4,
          },
          {
            side: 'enemy',
            label: 'Hernando Pizarro',
            dashed: true,
            points: [spot(P.salidaSur, -10, -6), P.camino, P.entrada, P.llano].map(({ x, z }) => ({ x, z })),
            delay: 5.6,
            draw: 2.4,
          },
        ],
      },
    },
    {
      kicker: 'Tu mando',
      title: 'Fuego, piedra y agua',
      text: 'Manco dirige la guerra desde Calca, así que en el Cusco mandas a los hombres de Villac Umu. No levantarás una ciudad: tu gente de servicio calienta piedras, cierra calles y prepara compuertas. Contra los caballos, eso vale más que una espada.',
      seconds: 16,
      source: 'docs/historia/campanas/cusco_1536.md',
      image: 'media/cusco-1536/cine-fortaleza.webp',
      motion: 'pan-left',
    },
  ],
  allowedUnits: [],
  allowedBuildings: [],
  allowedTechs: [],
  unitNames: { [SOLDIER]: 'Guerrero de leva', [WORKER]: 'Gente de servicio', [CARAVAN]: 'Llama' },
  unitDescriptions: {
    [SOLDIER]: 'Leva de los ayllus, con porra, lanza y rodela de madera: el grueso del ejército de Manco.',
    [WORKER]:
      'Hombres y mujeres que acompañan al ejército: calientan piedras, cierran calles y preparan las compuertas.',
    [CARAVAN]: 'Rebaño del ejército.',
  },
  commanderRoles: { manco_inca: 'Rebelión · manda en Ollantaytambo' },
  tagNames: {
    villac_umu: VILLAC,
    paucar_huaman: PAUCAR,
    cusi_gualpa: CUSI,
    juan_pizarro: JUAN,
    hernando_pizarro: HERNANDO,
    manco_a_caballo: MANCO,
    jinetes_de_manco: 'Jinete de Manco',
    ganado: 'Llama',
    avanzada: 'Guerrero de la avanzada',
    ...Object.fromEntries(ESCORT.map((g) => [g.tag, 'Guerrero de la escolta'])),
    sembradores: 'Guerrero que vuelve a su tierra',
  },
  // None of them died in these fights but Cusi Gualpa, who threw himself from the tower; Juan Pizarro, days later.
  fates: {
    villac_umu: 'wounded',
    paucar_huaman: 'wounded',
    cusi_gualpa: 'wounded',
    juan_pizarro: 'wounded',
    hernando_pizarro: 'wounded',
    manco_inca: 'untouchable',
    manco_a_caballo: 'wounded',
  },
  bystanders: [
    { tag: 'ganado' },
    { tag: 'sembradores' },
    // He commands from the temple until he takes his horse.
    { tag: 'manco_inca' },
    // They ride for the fortress, not for a fight on the road.
    { tag: 'juan_pizarro', until: 'a2_asalto' },
  ],
  lookouts: [
    // The whole city lies under the fortress.
    { pos: at(P.plaza, 0, -14), radius: 78, from: 400, opens: 'a0_alba', closes: 'a1_fin' },
    { pos: at(P.explanada, -20, 24), radius: 92, from: 400, opens: 'a1_fin', closes: 'a3_caida' },
    { pos: at(P.canaris, 0, -10), radius: 42, from: 400, opens: 'a2_fin', closes: 'a3_caida' },
    { pos: at(P.plaza, 6, 36), radius: 84, from: 400, opens: 'a3_caida', closes: 'a4_fin' },
    { pos: at(P.llano, 4, -14), radius: 78, from: 400, opens: 'a4_fin', closes: 'a5_paz' },
    { pos: at(P.templo), radius: 46, from: 400, opens: 'a4_fin', closes: 'a5_paz' },
  ],
  fires: [
    { objectiveId: 'a0_alba', pos: at(P.fogones), count: 2, height: 0.3, until: 'a1_fin' },
    ...QUARTERS.flatMap((q) => q.fires.map((f) => ({ objectiveId: q.burn, until: 'a2_ceniza', ...f }))),
    ...CUSCO_1536_FIRES.city.map((f) => ({ objectiveId: 'a1_arde', until: 'a2_ceniza', ...f })),
  ],
  markers: [
    ...OLLANTAYTAMBO_CHANNELS.map((path) => ({ kind: 'brook' as const, path, width: 1.4 })),
    {
      kind: 'ladders',
      height: 6.2,
      // Round the tower's north side, each one leaning on the wall behind it.
      at: [-0.5, 0, 0.5].map((a) => ({
        x: P.muyuq.x + Math.sin(a) * 7.2,
        z: P.muyuq.z - Math.cos(a) * 7.2,
        yaw: SOUTH_VIEW - a,
      })),
      from: 'a3_escalas',
      until: 'a3_caida',
    },
    {
      kind: 'pits',
      at: [-9, -5.4, -1.8, 1.8, 5.4, 9].map((dx, i) => ({ x: CROSSING.x + dx, z: CROSSING.z - 2 + (i % 2) * 4 })),
      from: 'a5_hoyos',
    },
    {
      kind: 'camp',
      at: [spot(P.campo, -10, -8), spot(P.campo, -14, 2), spot(P.campo, -8, 12)],
      from: 'a3_caida',
      until: 'a4_fin',
    },
    // January is the middle of the rains: the maize stands green on the terraces.
    {
      kind: 'sown',
      plots: [150.5, 159.5, 168.5, 177.5].flatMap((z) => [45, 83].map((x) => ({ x, z, w: 23, d: 4.6, yaw: 0 }))),
      from: 'a4_fin',
    },
    // Hernando's tents, which he leaves behind.
    {
      kind: 'camp',
      at: [spot(P.entrada, -12, 12), spot(P.entrada, -20, 9), spot(P.entrada, -17, 17)],
      from: 'a5_vanguardia',
    },
  ],
  objectives: [
    ...[
      'a0_alba',
      'a1_arde',
      'a1_fin',
      'a2_ceniza',
      'a2_fin',
      'a3_escalas',
      'a3_caida',
      'a4_fin',
      'a5_dentro',
      'a5_fin',
      ...ESCORT.map((g) => g.saved),
    ].map(mark),
    // --- Act I: the fire ---
    {
      ...work('a1_piedras', at(P.fogones), 8, 4, 9, 'Acto I · Calienta piedras en los fogones: 4 de servicio'),
      hidden: false,
    },
    ...QUARTERS.map((q): ObjectiveDef => ({
      id: q.id,
      kind: 'signal',
      group: 'barrio',
      hidden: true,
      title: q.title,
      call: q.call,
    })),
    ...QUARTERS.map((q): ObjectiveDef => ({
      ...stand(q.burn, at(q.place), 12, 4, 9, `Acto I · Quema los techos de ${q.name}: 4 honderos`),
      unitKind: INCA_SLINGER,
      clearEnemies: true,
      clearRadius: 9,
    })),
    ...BARRICADES.map((b): ObjectiveDef => ({
      ...work(b.id, at(b, 0, -3), 7, 3, 12, `Acto I · Cierra ${b.name}: 3 de servicio`),
      optional: true,
      raisesBuild: b.build,
      reward: 'Por ahí no pasarán más caballos',
    })),
    stand('a1_refugio', at(P.plaza, 6, 0), 17, 8, 45, 'Acto I · Rodea el refugio desde la plaza: 8 hombres'),
    wait('a1_noche', 14, 'Acto I · Cae la tarde en la plaza'),
    // --- Act II: the ruse ---
    ...[
      {
        id: 'a2_perseguir',
        title: 'Acto II · Persíguelos',
        call: {
          label: '¡A por ellos!',
          hint: 'Tu avanzada les cortará el paso en la hondonada. Podrías quitarles caballos antes del asalto, pero nadie subirá galgas a las puertas.',
        },
      },
      {
        id: 'a2_quedarse',
        title: 'Acto II · Quédate en los muros',
        call: {
          label: 'Nadie sale',
          hint: 'La avanzada vuelve a la fortaleza y tu gente amontona galgas sobre las puertas.',
        },
      },
    ].map((c): ObjectiveDef => ({ ...c, kind: 'signal', group: 'engano', hidden: true })),
    wait('a2_duda', 20, 'Acto II · Los jinetes no esperan'),
    {
      ...stand('a2_corta', at(P.hondonada), 13, 5, 4, 'Acto II · Corta el camino en la hondonada: 5 hombres'),
      optional: true,
      deadline: 45,
      reward: 'Menos caballos esta noche',
    },
    {
      ...work(
        'a2_galgas',
        at(P.cumbre, 0, -4),
        12,
        4,
        14,
        'Acto II · Amontona galgas sobre las puertas: 4 de servicio',
      ),
      optional: true,
      reward: 'Podrás soltarlas durante el asalto',
    },
    { ...wait('a2_tarde', 62, 'Acto II · Hasta que caiga la noche'), countdown: true },
    mark('a2_asalto'),
    {
      ...stand(
        'a2_puertas',
        at(P.cumbre, 0, -8),
        31,
        6,
        100,
        'Acto II · Defiende las dos puertas toda la noche: 6 hombres',
      ),
      optional: true,
      reward: 'Más hombres llegarán a las torres',
    },
    {
      id: 'a2_soltar',
      kind: 'signal',
      hidden: true,
      optional: true,
      title: 'Acto II · Suelta las galgas sobre las puertas',
      reward: 'Solo se puede hacer una vez',
      call: {
        label: '¡Soltad las galgas!',
        hint: 'Espera a que se amontonen en las rampas. No habrá una segunda carga.',
      },
    },
    wait('a2_pedrada', 34, 'Acto II · El asalto a las puertas'),
    wait('a2_reloj', 120, 'Acto II · Amanece'),
    // --- Act III: the towers ---
    ...PARTIES.map((p): ObjectiveDef => ({
      id: p.id,
      kind: 'signal',
      group: 'salida',
      hidden: true,
      title: p.title,
      call: p.call,
    })),
    wait('a3_duda', 32, 'Acto III · No queda agua'),
    {
      id: 'a3_villac',
      kind: 'reach',
      entityTag: 'villac_umu',
      pos: at(P.calca),
      radius: 13,
      hidden: true,
      title: 'Acto III · Lleva a Villac Umu y su escolta al camino de Calca',
    },
    {
      ...stand('a3_torre', at(P.muyuq, 0, 8), 14, 3, 55, 'Acto III · Resiste al pie de Muyuq Marca: 3 hombres'),
      optional: true,
      reward: 'Los jinetes dejarán de perseguir a los que salen',
    },
    {
      ...stand('a3_ultima', at(P.muyuq, 0, 8), 14, 1, 50, 'Acto III · Pelea junto a Cusi Gualpa hasta el final'),
      optional: true,
      reward: 'Hernando pagará cara la torre',
    },
    wait('a3_final', 62, 'Acto III · La última torre'),
    wait('a3_silencio', 11, 'Acto III · La torre calla'),
    wait('a3_encerrado', 150, 'Acto III · Se cierra el cerco de las torres'),
    // --- Act IV: the sowing ---
    {
      id: 'a4_llamas',
      kind: 'destroy',
      entityTag: 'forraje_llamas',
      routCounts: true,
      hidden: true,
      optional: true,
      deadline: 85,
      title: 'Acto IV · Echa a los jinetes que vienen por las llamas',
      reward: 'Hernando traerá menos jinetes en enero',
    },
    {
      id: 'a4_maiz',
      kind: 'destroy',
      entityTag: 'forraje_maiz',
      routCounts: true,
      hidden: true,
      optional: true,
      deadline: 95,
      title: 'Acto IV · Echa a los que vienen por el maíz guardado',
      reward: 'Hernando traerá menos auxiliares en enero',
    },
    ...SOWING.map((s): ObjectiveDef => ({
      id: s.id,
      kind: 'signal',
      group: 'siembra',
      hidden: true,
      title: s.title,
      call: s.call,
    })),
    wait('a4_duda', 40, 'Acto IV · Llega la siembra'),
    wait('a4_adios', 16, 'Acto IV · Vuelven a su tierra'),
    {
      ...stand('a4_cerco', at(P.campo), 18, 3, 32, 'Acto IV · Mantén el campamento con los que quedan: 3 hombres'),
      optional: true,
      reward: 'Cuatro honderos más en enero',
    },
    wait('a4_reloj', 85, 'Acto IV · La última salida'),
    // --- Act V: Ollantaytambo ---
    ...[
      { id: 'a5_oeste', place: P.compuertaOeste, name: 'la compuerta del oeste' },
      { id: 'a5_este', place: P.compuertaEste, name: 'la compuerta del este' },
    ].map(({ id, place, name }): ObjectiveDef => ({
      ...work(id, at(place, 0, -2), 7, 3, 12, `Acto V · Prepara ${name}: 3 de servicio`),
      optional: true,
      reward: 'Más agua sobre el llano',
    })),
    {
      ...work('a5_hoyos', at(CROSSING), 9, 3, 12, 'Acto V · Cava hoyos en el llano: 3 de servicio'),
      optional: true,
      reward: 'Los primeros caballos caerán en ellos',
    },
    { ...wait('a5_llegan', 62, 'Acto V · Hernando Pizarro viene por el valle'), countdown: 'always' },
    stand('a5_puerta', at(P.puerta, 0, 2), 15, 5, 45, 'Acto V · Cierra el paso a la escalera: 5 hombres'),
    {
      id: 'a5_agua',
      kind: 'signal',
      hidden: true,
      title: 'Acto V · Suelta el agua cuando los caballos estén en el llano',
      call: {
        label: '¡Soltad el agua!',
        hint: 'Con los caballos en medio del llano se hundirán. Antes, la verán venir. Después, ya estarán en tu puerta.',
      },
    },
    wait('a5_vanguardia', 48, 'Acto V · La vanguardia ataca la puerta'),
    wait('a5_tarde', 26, 'Acto V · Ya están en la puerta'),
    wait('a5_ordena', 26, 'Acto V · Manco da la orden'),
    {
      id: 'a5_carga',
      kind: 'destroy',
      entityTag: 'hueste',
      routCounts: true,
      hidden: true,
      title: 'Acto V · Carga con Manco y rompe a la hueste',
    },
    stand('a5_persigue', at(P.entrada, -6, -2), 14, 6, 14, 'Acto V · Persíguelos hasta el paso del río: 6 hombres'),
    wait('a5_huyen', 75, 'Acto V · La hueste cruza el río'),
    { ...wait('a5_paz', 15, 'Acto V · Hernando se retira de noche'), optional: false },
  ],
  triggers: [
    // --- Act I ---
    {
      id: 't_alba',
      condition: { type: 'time', seconds: 0.3 },
      effects: [
        { type: 'explore', pos: at(P.plaza, 0, -30), radius: 110 },
        close('a0_alba'),
        post(at(P.colcampata), [{ kind: INCA_WARRIOR, count: 4, tag: 'guardia_colcampata' }], 4),
        post(
          at(P.patio),
          [
            { kind: SOLDIER, count: 2, tag: 'guardia_coracora' },
            { kind: INCA_WARRIOR, count: 3, tag: 'guardia_coracora' },
          ],
          5,
        ),
        post(at(P.plaza, 14, 4), [{ kind: SOLDIER, count: 5, tag: 'refugio' }], 4),
      ],
    },
    {
      id: 't_piedras',
      condition: { type: 'time', seconds: 3 },
      effects: [
        say(
          VILLAC,
          '—Los techos son de paja seca y el viento sopla hacia la plaza. Poned las piedras al rojo y envolvedlas en algodón.',
          8,
        ),
      ],
    },
    {
      id: 't_barrio',
      condition: done('a1_piedras'),
      effects: [say(VILLAC, '—Ya arden. ¿Por dónde bajamos?', 5), ...QUARTERS.map((q) => open(q.id))],
    },
    {
      id: 't_por_colcampata',
      condition: done('a1_colcampata'),
      unlessAny: ['a1_coracora'],
      effects: [
        close('a1_coracora', 'fail'),
        open('a1_quema_colcampata'),
        look(P.colcampata, 50),
        // They hear it from the plaza, and arm.
        post(at(P.patio, 4, 2), [{ kind: CAVALRY, count: 4, tag: 'guardia_coracora' }], 4),
      ],
    },
    {
      id: 't_por_coracora',
      condition: done('a1_coracora'),
      unlessAny: ['a1_colcampata'],
      effects: [
        close('a1_colcampata', 'fail'),
        open('a1_quema_coracora'),
        look(P.patio, 50),
        column(at(P.plaza, 14, 0), at(P.patio), [{ kind: CAVALRY, count: 3, tag: 'salida' }]),
        post(at(P.colcampata, 4, 2), [{ kind: INCA_WARRIOR, count: 5, tag: 'guardia_colcampata' }], 4),
      ],
    },
    // The first quarter alight: the crews can close the streets, and the other quarter comes next.
    ...QUARTERS.map((q): TriggerDef => {
      const next = QUARTERS.find((o) => o.id !== q.id)!;
      return {
        id: `t_arde_${q.burn}`,
        condition: done(q.burn),
        unlessAny: [next.burn],
        effects: [
          tell(
            `Las piedras caen sobre los techos de ${q.name}. La paja prende como yesca y el humo ciega la calle.`,
            6,
          ),
          open(next.burn),
          ...BARRICADES.map((b) => open(b.id)),
          say(
            PAUCAR,
            '—En calle abierta un jinete vale por diez de los nuestros. ¡Vigas y piedras, cerrad las calles!',
            7,
          ),
        ],
      };
    }),
    ...BARRICADES.map((b, i): TriggerDef => ({
      id: `t_jinetes_${b.id}`,
      condition: opened(b.id),
      unlessAny: [b.id, 'a1_fin'],
      repeat: true,
      cooldown: 24 + i * 5,
      maxFires: 3,
      effects: [column(at(P.plaza, 16, i * 6), at(b, 0, -5), [{ kind: CAVALRY, count: 2, tag: 'salida' }])],
    })),
    ...QUARTERS.map((q): TriggerDef => {
      const first = QUARTERS.find((o) => o.id !== q.id)!;
      return {
        id: `t_ciudad_${q.burn}`,
        condition: done(q.burn),
        requiresAll: [first.burn],
        unlessAny: ['a1_arde'],
        effects: [
          close('a1_arde'),
          tell('El viento lleva el fuego de un techo a otro. En una hora arde la ciudad entera.', 6),
          look(P.plaza, 70),
          say(VILLAC, '—Se han encerrado en Hatun Cancha y en Suntur Huasi. ¡A la plaza!', 6),
          open('a1_refugio'),
        ],
      };
    }),
    {
      id: 't_salidas',
      condition: opened('a1_refugio'),
      unlessAny: ['a1_refugio'],
      repeat: true,
      cooldown: 17,
      maxFires: 5,
      effects: [
        column(at(P.puertaHatun, 6, 0), at(P.plaza, 2, 0), [
          { kind: CAVALRY, count: 2, tag: 'salida' },
          { kind: SOLDIER, count: 2, tag: 'salida' },
          { kind: INCA_WARRIOR, count: 2, tag: 'salida' },
        ]),
      ],
    },
    {
      id: 't_refugio',
      condition: done('a1_refugio'),
      effects: [
        ...['salida', 'refugio'].map((tag) => flee(1, tag, at(P.hatunCancha))),
        ...BARRICADES.map((b) => close(b.id, 'fail')),
        look(P.suntur, 44),
        tell(
          'Las piedras encendidas caen también sobre Suntur Huasi, pero su techo no arde. Los de dentro hablarán de un milagro. Un hijo de Manco contará que había hombres arriba apagando el fuego.',
          9,
        ),
        beat('a1_noche'),
      ],
    },
    {
      id: 't_deshecho_1',
      condition: { type: 'army_below', count: 5 },
      unlessAny: ['a1_fin'],
      effects: [
        {
          type: 'defeat',
          text: 'El asalto se rompe en las calles del Cusco. Avanza con todo el ejército junto y cierra las calles antes de bajar a la plaza.',
        },
      ],
    },
    // --- Act II ---
    {
      id: 't_acto2',
      condition: done('a1_noche'),
      effects: [
        close('a1_fin'),
        close('a2_ceniza'),
        clear(0),
        clear(1),
        { type: 'site_phase', phase: 'cenizas' },
        {
          type: 'act',
          kicker: 'Acto II · mediados de mayo de 1536',
          title: 'El engaño',
          image: 'media/cusco-1536/intro-engano.webp',
          text: 'Del Cusco quedan muros negros. Desde Sacsayhuamán, los hombres de Villac Umu dominan todo lo que se mueve en la ciudad. Los Pizarro lo saben: mientras la fortaleza sea inca, no aguantarán.',
        },
        join(
          at(P.cumbre, 0, 2),
          [
            { kind: INCA_WARRIOR, count: 1, tag: 'villac_umu' },
            { kind: INCA_WARRIOR, count: 1, tag: 'paucar_huaman' },
            { kind: INCA_WARRIOR, count: 1, tag: 'cusi_gualpa' },
            { kind: SOLDIER, count: 6 },
          ],
          4,
        ),
        ...[P.puertaOeste, P.puertaEste].map((p) =>
          join(
            at(p, 0, 8),
            [
              { kind: INCA_WARRIOR, count: 6 },
              { kind: INCA_SLINGER, count: 5 },
            ],
            4,
          ),
        ),
        join(at(P.cumbre, 8, 8), [{ kind: WORKER, count: 6 }], 3),
        join(
          at(P.hondonada, 8, -28),
          [
            { kind: INCA_WARRIOR, count: 5, tag: 'avanzada' },
            { kind: INCA_SLINGER, count: 3, tag: 'avanzada' },
          ],
          3,
        ),
        post(at(P.salidaOeste), [{ kind: CAVALRY, count: 1, tag: 'juan_pizarro' }], 1),
        look(P.explanada, 74, SOUTH_VIEW),
        beat('a2_duda'),
        ...['a2_perseguir', 'a2_quedarse'].map(open),
      ],
    },
    // Fewer horses ride out for whoever kept them out of the two streets.
    ...BARRICADES.map((b): TriggerDef => ({
      id: `t_mas_jinetes_${b.id}`,
      condition: opened('a2_duda'),
      unlessAny: [b.id],
      effects: [post(at(P.salidaOeste, 4, 4), [{ kind: CAVALRY, count: 2, tag: 'jinetes' }], 3)],
    })),
    {
      id: 't_galope',
      condition: opened('a2_duda'),
      effects: [
        post(at(P.salidaOeste, 2, 4), [{ kind: CAVALRY, count: 8, tag: 'jinetes' }], 4),
        walk(1, 'juan_pizarro', at(P.hondonada, 2, 0)),
        walk(1, 'jinetes', at(P.hondonada, 2, 0)),
        shout(PAUCAR, '—¡Salen jinetes al galope por el camino de Lima! ¡Huyen!', 5),
        say(VILLAC, '—O quieren que lo creamos. ¿Los seguimos?', 6),
      ],
    },
    {
      id: 't_engano_solo',
      condition: done('a2_duda'),
      unlessAny: ['a2_perseguir', 'a2_quedarse'],
      effects: [close('a2_quedarse')],
    },
    {
      id: 't_perseguir',
      condition: done('a2_perseguir'),
      unlessAny: ['a2_quedarse'],
      effects: [
        close('a2_quedarse', 'fail'),
        say(VILLAC, '—¡Que la avanzada les corte el camino en la hondonada!', 5),
        look(P.hondonada, 56, SOUTH_VIEW),
        open('a2_corta'),
        open('a2_tarde'),
      ],
    },
    {
      id: 't_quedarse',
      condition: done('a2_quedarse'),
      unlessAny: ['a2_perseguir'],
      effects: [
        close('a2_perseguir', 'fail'),
        walk(0, 'avanzada', at(P.cumbre, -8, 0)),
        say(VILLAC, '—Nadie se mueve de los muros. Subid galgas a las puertas: esos volverán.', 6),
        open('a2_galgas'),
        open('a2_tarde'),
      ],
    },
    {
      id: 't_cortados',
      condition: done('a2_corta'),
      effects: [
        { type: 'strike', pos: at(P.hondonada), radius: 40, entityTag: 'jinetes', damage: 45 },
        shout(PAUCAR, '—¡Boleadoras a las patas! ¡Al suelo con ellos!', 5),
      ],
    },
    // Through or not, they go round by the north and come out before the walls.
    ...[done('a2_corta'), failed('a2_corta')].map((condition, i): TriggerDef => ({
      id: `t_rodean_${i}`,
      condition,
      effects: [
        ...['juan_pizarro', 'jinetes'].map((tag) => walk(1, tag, at(P.explanada, -34, -6))),
        say(PAUCAR, '—No van a Lima. ¡Han dado la vuelta! ¡Vienen por la explanada!', 6),
      ],
    })),
    {
      id: 't_rodean_solos',
      condition: done('a2_quedarse'),
      effects: [...['juan_pizarro', 'jinetes'].map((tag) => walk(1, tag, at(P.explanada, -34, -6)))],
    },
    {
      id: 't_asalto',
      condition: done('a2_tarde'),
      effects: [
        close('a2_corta', 'fail'),
        close('a2_galgas', 'fail'),
        environment('nightfall'),
        ...gone(1, 'jinetes', 'juan_pizarro'),
        close('a2_asalto'),
        look(P.explanada, 70, SOUTH_VIEW),
        post(at(P.explanada, -6, 4), [{ kind: SOLDIER, count: 1, tag: 'juan_pizarro' }], 1),
        walk(1, 'juan_pizarro', at(P.puertaOeste, 2, -6)),
        tell(
          'Es de noche. Los españoles dejan los caballos y quitan en silencio las piedras que cerraban las puertas.',
          7,
        ),
        open('a2_puertas'),
        beat('a2_pedrada'),
        beat('a2_reloj'),
      ],
    },
    {
      id: 't_galgas_listas',
      condition: done('a2_asalto'),
      requiresAll: ['a2_galgas'],
      effects: [open('a2_soltar')],
    },
    ...[P.puertaOeste, P.puertaEste].map((gate, i): TriggerDef => ({
      id: `t_oleada_${i}`,
      condition: done('a2_asalto'),
      unlessAny: ['a2_reloj'],
      repeat: true,
      cooldown: 19 + i * 4,
      maxFires: 5,
      effects: [
        column(at(P.explanada, i ? 14 : -14, 0), at(gate, 0, 8), [
          { kind: SOLDIER, count: 2, tag: 'asalto' },
          { kind: INCA_WARRIOR, count: 3, tag: 'asalto' },
        ]),
      ],
    })),
    {
      id: 't_jinetes_enteros',
      condition: done('a2_asalto'),
      unlessAny: ['a2_corta'],
      effects: [column(at(P.explanada, 0, -4), at(P.puertaEste, 0, 8), [{ kind: CAVALRY, count: 5, tag: 'asalto' }])],
    },
    {
      id: 't_soltar',
      condition: done('a2_soltar'),
      effects: [
        ...[P.puertaOeste, P.puertaEste].map((gate): TriggerEffect => ({
          type: 'strike',
          pos: at(gate, 0, -4),
          radius: 13,
          damage: 130,
        })),
        shout(VILLAC, '—¡Que rueden!', 4),
      ],
    },
    {
      id: 't_pedrada',
      condition: done('a2_pedrada'),
      effects: [
        { type: 'strike', pos: at(P.puertaOeste), radius: 60, entityTag: 'juan_pizarro', damage: 999, quiet: true },
        tell(
          'Juan Pizarro pelea sin casco, porque una herida en la mandíbula no le deja ponérselo. Una piedra le abre la cabeza. Morirá días después.',
          8,
        ),
      ],
    },
    // --- Act III ---
    {
      id: 't_acto3',
      condition: done('a2_reloj'),
      effects: [
        close('a2_puertas', 'fail'),
        close('a2_soltar', 'fail'),
        close('a2_fin'),
        clear(0),
        clear(1),
        environment('dawn'),
        {
          type: 'act',
          kicker: 'Acto III · los días siguientes',
          title: 'Las torres',
          image: 'media/cusco-1536/intro-torres.webp',
          text: 'Los españoles han pasado las murallas. Los defensores se encierran en las tres torres de la cumbre. Se acaban el agua y las piedras. Hernando Pizarro manda hacer escalas.',
        },
        join(
          at(P.muyuq, 2, 9),
          [
            { kind: INCA_WARRIOR, count: 1, tag: 'villac_umu' },
            { kind: INCA_WARRIOR, count: 1, tag: 'paucar_huaman' },
            { kind: INCA_WARRIOR, count: 1, tag: 'cusi_gualpa' },
            { kind: INCA_WARRIOR, count: 4 },
            { kind: INCA_SLINGER, count: 4 },
          ],
          4,
        ),
        join(
          at(P.muyuq, 10, 9),
          ESCORT.map((g) => ({ kind: INCA_WARRIOR, count: 1, tag: g.tag })),
          4,
        ),
        post(at(P.canaris), [{ kind: INCA_WARRIOR, count: 5, tag: 'canaris' }], 6),
        look(P.muyuq, 58, SOUTH_VIEW),
        say(VILLAC, '—Sin agua no duraremos. Manco tiene gente en Calca. Alguien ha de llegar hasta él.', 7),
        say(CUSI, '—Id vosotros. Yo juré no salir vivo de aquí.', 5),
        ...PARTIES.map((p) => open(p.id)),
        beat('a3_duda'),
      ],
    },
    {
      id: 't_torre_llena',
      condition: opened('a3_duda'),
      requiresAll: ['a2_puertas'],
      effects: [
        join(at(P.muyuq, -6, 9), [{ kind: INCA_WARRIOR, count: 5 }], 3),
        tell('Los que aguantaron las puertas toda la noche llegan a las torres con sus armas.', 5),
      ],
    },
    {
      id: 't_salida_sola',
      condition: done('a3_duda'),
      unlessAny: PARTIES.map((p) => p.id),
      effects: [close('a3_pocos')],
    },
    ...PARTIES.map((p): TriggerDef => ({
      id: `t_${p.id}`,
      condition: done(p.id),
      unlessAny: [p.other],
      effects: [
        close(p.other, 'fail'),
        close('a3_escalas'),
        open('a3_villac'),
        open('a3_torre'),
        beat('a3_encerrado'),
        say(VILLAC, '—Por la puerta del este, y sin parar hasta el camino de Calca. Los cañaris vigilan la salida.', 7),
      ],
    })),
    // Only those who were told to leave count, and each one for himself.
    ...PARTIES.flatMap((p) =>
      p.escort.map((g): TriggerDef => ({
        id: `t_${p.id}_${g.tag}`,
        condition: { type: 'unit_near', entityTag: g.tag, pos: at(P.calca), radius: 13 },
        requiresAll: [p.id],
        unlessAny: [g.saved, 'a3_caida'],
        effects: [close(g.saved), ...gone(0, g.tag)],
      })),
    ),
    {
      id: 't_escalas',
      condition: opened('a3_villac'),
      unlessAny: ['a3_caida'],
      repeat: true,
      cooldown: 13,
      maxFires: 6,
      effects: [
        column(at(P.puertaOeste, 6, -4), at(P.muyuq, 0, 8), [
          { kind: SOLDIER, count: 2, tag: 'escalas' },
          { kind: INCA_WARRIOR, count: 1, tag: 'escalas' },
        ]),
      ],
    },
    {
      id: 't_persiguen',
      condition: opened('a3_villac'),
      unlessAny: ['a3_villac', 'a3_torre'],
      repeat: true,
      cooldown: 24,
      maxFires: 3,
      effects: [
        column(at(P.explanada, -20, -6), at(P.canaris, -10, -8), [{ kind: CAVALRY, count: 2, tag: 'persiguen' }]),
      ],
    },
    {
      id: 't_villac_llega',
      condition: done('a3_villac'),
      unlessAny: ['a3_encerrado'],
      effects: [
        ...gone(0, 'villac_umu'),
        tell('Villac Umu llega al camino de Calca. El socorro no volverá a tiempo.', 6),
        beat('a3_final'),
      ],
    },
    {
      id: 't_villac_solo',
      condition: done('a3_encerrado'),
      unlessAny: ['a3_villac'],
      effects: [
        close('a3_villac'),
        ...gone(0, 'villac_umu'),
        tell('Villac Umu espera a la noche y se escurre entre los cañaris. Llega a Calca sin su escolta.', 6),
        beat('a3_final'),
      ],
    },
    {
      id: 't_ultima',
      condition: opened('a3_final'),
      effects: [
        look(P.muyuq, 50, SOUTH_VIEW),
        close('a3_torre', 'fail'),
        open('a3_ultima'),
        say(CUSI, '—¡Los que quedéis, conmigo! ¡Por aquí no sube nadie!', 5),
      ],
    },
    {
      id: 't_ultimas_escalas',
      condition: opened('a3_final'),
      unlessAny: ['a3_final'],
      repeat: true,
      cooldown: 12,
      maxFires: 4,
      effects: [
        column(at(P.puertaEste, -6, -4), at(P.muyuq, 0, 8), [
          { kind: SOLDIER, count: 2, tag: 'escalas' },
          { kind: INCA_WARRIOR, count: 2, tag: 'escalas' },
        ]),
      ],
    },
    {
      id: 't_cusi',
      condition: done('a3_final'),
      effects: [
        close('a3_ultima', 'fail'),
        ...gone(0, 'cusi_gualpa'),
        look(P.muyuq, 42, SOUTH_VIEW),
        tell(
          'Titu Cusi Gualpa derriba con su porra a cuantos asoman por las escalas. Hernando ordena cogerlo vivo. Cuando ya no queda nada que defender, se cubre la cabeza con el manto y se arroja al vacío.',
          10,
        ),
        beat('a3_silencio'),
      ],
    },
    // --- Act IV ---
    {
      id: 't_acto4',
      condition: done('a3_silencio'),
      effects: [
        close('a3_caida'),
        clear(0),
        clear(1),
        {
          type: 'act',
          pause: true,
          kicker: 'Acto IV · agosto de 1536',
          title: 'La siembra',
          image: 'media/cusco-1536/intro-siembra.webp',
          text: 'Sacsayhuamán ha caído, pero el Cusco sigue cercado y los españoles pasan hambre. Salen a caballo a buscar comida. El ejército de Manco también tiene un límite: sus hombres son campesinos, y si no siembran ahora, el año que viene no habrá qué comer.',
        },
        join(
          at(P.campo),
          [
            { kind: INCA_WARRIOR, count: 1, tag: 'paucar_huaman' },
            { kind: INCA_WARRIOR, count: 9 },
            { kind: SOLDIER, count: 8 },
            { kind: INCA_SLINGER, count: 7 },
          ],
          6,
        ),
        join(at(P.rebano), [{ kind: CARAVAN, count: 8, tag: 'ganado' }], 6),
        look(P.campo, 66, 0),
        column(at(P.salidaSur), at(P.rebano), [{ kind: CAVALRY, count: 5, tag: 'forraje_llamas' }]),
        shout(PAUCAR, '—¡Jinetes! ¡Vienen por nuestras llamas!', 5),
        open('a4_llamas'),
      ],
    },
    {
      id: 't_llamas_salvadas',
      condition: done('a4_llamas'),
      effects: [say(PAUCAR, '—Se vuelven con las manos vacías. Caballo que no come no carga.', 6)],
    },
    {
      id: 't_llamas_perdidas',
      condition: failed('a4_llamas'),
      effects: [
        flee(1, 'forraje_llamas', at(P.salidaSur)),
        ...gone(0, 'ganado'),
        tell('Los jinetes arrean el rebaño hacia la ciudad. Esta semana comerán carne.', 6),
      ],
    },
    ...[done('a4_llamas'), failed('a4_llamas')].map((condition, i): TriggerDef => ({
      id: `t_maiz_${i}`,
      condition,
      effects: [
        {
          // The riders go round by the side of the field while the foot goes straight for the maize.
          type: 'wave',
          owner: 1,
          units: [
            { kind: CAVALRY, count: 3, tag: 'forraje_maiz' },
            { kind: SOLDIER, count: 3, tag: 'forraje_maiz' },
            { kind: INCA_WARRIOR, count: 4, tag: 'forraje_maiz' },
          ],
          formation: 'column',
          tactic: { kind: 'flank', seconds: 12, standoff: 14, share: 0.35, reach: 18 },
          spawn: at(P.salidaSur, 16, -4),
          pos: at(P.qollqas),
          radius: 10,
          target: at(P.qollqas),
          quiet: true,
        },
        say(PAUCAR, '—Otra salida, y esta trae cargadores. Van a los depósitos del este.', 6),
        open('a4_maiz'),
      ],
    })),
    {
      id: 't_maiz_perdido',
      condition: failed('a4_maiz'),
      effects: [
        flee(1, 'forraje_maiz', at(P.salidaSur)),
        tell('Vuelven al Cusco con el maíz a cuestas. Tienen para varias semanas.', 6),
      ],
    },
    ...[done('a4_maiz'), failed('a4_maiz')].map((condition, i): TriggerDef => ({
      id: `t_siembra_${i}`,
      condition,
      effects: [
        say(PAUCAR, '—Llega la siembra. La gente pide volver a sus tierras. ¿A cuántos dejamos ir?', 7),
        ...SOWING.map((o) => open(o.id)),
        beat('a4_duda'),
      ],
    })),
    {
      id: 't_siembra_sola',
      condition: done('a4_duda'),
      unlessAny: SOWING.map((o) => o.id),
      effects: [close('a4_mitad')],
    },
    ...SOWING.map((o): TriggerDef => ({
      id: `t_${o.id}`,
      condition: done(o.id),
      unlessAny: [o.other],
      effects: [
        close(o.other, 'fail'),
        { type: 'desert', count: o.leave, as: 'sembradores', pos: at(P.camino) },
        say(
          PAUCAR,
          '—Id con vuestros hijos y vuestra tierra. En enero os quiero de vuelta. Los demás, al campamento.',
          7,
        ),
        beat('a4_adios'),
      ],
    })),
    {
      id: 't_ultima_salida',
      condition: done('a4_adios'),
      effects: [
        ...gone(0, 'sembradores'),
        column(at(P.salidaSur), at(P.campo), [
          { kind: CAVALRY, count: 3, tag: 'salida_campo' },
          { kind: INCA_WARRIOR, count: 3, tag: 'salida_campo' },
        ]),
        shout(PAUCAR, '—Nos han visto marchar. ¡Vienen por el campamento!', 5),
        open('a4_cerco'),
        beat('a4_reloj'),
      ],
    },
    {
      id: 't_salida_segunda',
      condition: opened('a4_reloj'),
      unlessAny: ['a4_reloj'],
      repeat: true,
      cooldown: 28,
      maxFires: 2,
      effects: [column(at(P.salidaSur), at(P.campo), [{ kind: SOLDIER, count: 2, tag: 'salida_campo' }])],
    },
    // --- Act V ---
    {
      id: 't_acto5',
      condition: done('a4_reloj'),
      effects: [
        close('a4_cerco', 'fail'),
        close('a4_fin'),
        clear(0),
        clear(1),
        {
          type: 'act',
          kicker: 'Acto V · enero de 1537',
          title: 'Ollantaytambo',
          image: 'media/cusco-1536/intro-ollantaytambo.webp',
          text: 'Manco se ha hecho fuerte en Ollantaytambo, valle abajo. Hernando Pizarro sale del Cusco para capturarlo, con cien españoles, setenta de ellos a caballo, y muchos auxiliares. Manco lo espera sobre los andenes, con los canales llenos.',
        },
        join(at(P.templo), [{ kind: INCA_WARRIOR, count: 1, tag: 'manco_inca' }], 1),
        join(
          at(P.puerta, 0, 2),
          [
            { kind: INCA_WARRIOR, count: 8 },
            { kind: SOLDIER, count: 5 },
          ],
          5,
        ),
        join(at(P.escalera, 0, 6), [{ kind: INCA_SLINGER, count: 8 }], 4),
        join(at(P.llano, 0, -12), [{ kind: WORKER, count: 6 }], 4),
        look(P.llano, 70, 0),
        say(MANCO, '—Que crucen el río. Que entren al llano. Y entonces, el agua.', 7),
        ...['a5_oeste', 'a5_este', 'a5_hoyos', 'a5_llegan'].map(open),
      ],
    },
    ...ESCORT.map((g): TriggerDef => ({
      id: `t_vuelve_${g.tag}`,
      condition: opened('a5_llegan'),
      requiresAll: [g.saved],
      effects: [join(at(P.puerta, -10, 2), [{ kind: INCA_WARRIOR, count: 1 }], 4)],
    })),
    ...SOWING.map((o): TriggerDef => ({
      id: `t_vuelven_${o.id}`,
      condition: opened('a5_llegan'),
      requiresAll: [o.id],
      effects: [
        join(at(P.puerta, 10, 2), [{ kind: SOLDIER, count: o.back }], 4),
        tell('Con la tierra sembrada, muchos han vuelto.', 5),
      ],
    })),
    {
      id: 't_honderos',
      condition: opened('a5_llegan'),
      requiresAll: ['a4_cerco'],
      effects: [join(at(P.escalera, 0, 2), [{ kind: INCA_SLINGER, count: 4 }], 3)],
    },
    {
      id: 't_llegan',
      condition: done('a5_llegan'),
      effects: [
        ...['a5_oeste', 'a5_este', 'a5_hoyos'].map((id) => close(id, 'fail')),
        column(at(P.entrada, 2, 0), at(P.puerta, 0, 6), [
          { kind: SOLDIER, count: 9, tag: 'hueste' },
          { kind: INCA_WARRIOR, count: 17, tag: 'hueste' },
        ]),
        look(P.llano, 66),
        say(MANCO, '—Vienen a pie, con los auxiliares delante. Aguantad en la puerta. El agua, para los caballos.', 7),
        open('a5_puerta'),
        beat('a5_vanguardia'),
      ],
    },
    {
      id: 't_refuerzan',
      condition: opened('a5_vanguardia'),
      unlessAny: ['a5_vanguardia'],
      repeat: true,
      cooldown: 20,
      maxFires: 2,
      effects: [
        column(at(P.entrada, 4, 0), at(P.puerta, 0, 6), [
          { kind: SOLDIER, count: 3, tag: 'hueste' },
          { kind: INCA_WARRIOR, count: 5, tag: 'hueste' },
        ]),
      ],
    },
    {
      id: 't_caballeria',
      condition: done('a5_vanguardia'),
      effects: [
        column(at(P.entrada, 2, 0), at(P.puerta, 0, 6), [
          { kind: CAVALRY, count: 1, tag: 'hernando_pizarro' },
          { kind: CAVALRY, count: 17, tag: 'hueste' },
        ]),
        look(P.llano, 66),
        shout(HERNANDO, '—¡Santiago y a ellos! ¡A la puerta!', 4),
        open('a5_agua'),
      ],
    },
    // What the Spaniards carried off in August comes back on horseback, and with bearers.
    {
      id: 't_llegan_jinetes',
      condition: done('a5_vanguardia'),
      unlessAny: ['a4_llamas'],
      effects: [column(at(P.entrada, 8, 2), at(P.puerta, 6, 6), [{ kind: CAVALRY, count: 3, tag: 'hueste' }])],
    },
    {
      id: 't_llegan_auxiliares',
      condition: done('a5_llegan'),
      unlessAny: ['a4_maiz'],
      effects: [column(at(P.entrada, 8, 4), at(P.puerta, -6, 6), [{ kind: INCA_WARRIOR, count: 6, tag: 'hueste' }])],
    },
    {
      id: 't_en_el_llano',
      condition: { type: 'enemy_in_area', pos: at(CROSSING), radius: 12, unitKinds: [CAVALRY] },
      requiresAll: ['a5_vanguardia'],
      unlessAny: ['a5_dentro'],
      effects: [close('a5_dentro'), beat('a5_tarde')],
    },
    {
      id: 't_en_los_hoyos',
      condition: done('a5_dentro'),
      requiresAll: ['a5_hoyos'],
      effects: [
        { type: 'strike', pos: at(CROSSING), radius: 22, damage: 40, unitKinds: [CAVALRY] },
        tell('Los primeros caballos meten las patas en los hoyos y caen con sus jinetes.', 5),
      ],
    },
    {
      // Over dry ground the reserve follows the horses.
      id: 't_se_pasa',
      condition: done('a5_tarde'),
      unlessAny: ['a5_agua'],
      effects: [
        beat('a5_ordena'),
        column(at(P.entrada, 2, 0), at(P.puerta, 0, 6), [
          { kind: SOLDIER, count: 6, tag: 'hueste' },
          { kind: INCA_WARRIOR, count: 8, tag: 'hueste' },
        ]),
        shout(MANCO, '—¡Cruzan en seco! ¡El agua, ya!', 4),
      ],
    },
    { id: 't_ordena', condition: done('a5_ordena'), unlessAny: ['a5_agua'], effects: [close('a5_agua')] },
    {
      id: 't_agua',
      condition: done('a5_agua'),
      effects: [
        environment('plain_flood'),
        ...gone(0, 'manco_inca'),
        join(
          at(P.puerta, 0, -2),
          [
            { kind: CAVALRY, count: 1, tag: 'manco_a_caballo' },
            { kind: CAVALRY, count: 3, tag: 'jinetes_de_manco' },
          ],
          2,
        ),
        shout(MANCO, '—¡Ahora! ¡Conmigo, al llano!', 5),
        open('a5_carga'),
      ],
    },
    {
      id: 't_agua_a_tiempo',
      condition: done('a5_agua'),
      requiresAll: ['a5_dentro'],
      unlessAny: ['a5_tarde'],
      effects: [
        { type: 'strike', pos: at(CROSSING, -6, 0), radius: 28, damage: 70, unitKinds: [CAVALRY], quiet: true },
        tell('El agua cubre el llano en un momento. Los caballos se hunden hasta la cincha y nadie puede cargar.', 7),
      ],
    },
    // Each sluice made ready in time adds to the water that catches them.
    ...['a5_oeste', 'a5_este'].map((id): TriggerDef => ({
      id: `t_mas_agua_${id}`,
      condition: done('a5_agua'),
      requiresAll: [id, 'a5_dentro'],
      unlessAny: ['a5_tarde'],
      effects: [
        { type: 'strike', pos: at(CROSSING, -6, 0), radius: 28, damage: 20, unitKinds: [CAVALRY], quiet: true },
      ],
    })),
    {
      id: 't_agua_pronto',
      condition: done('a5_agua'),
      unlessAny: ['a5_dentro'],
      effects: [
        // The horses pull up at the edge, and their riders' foot come on through water that has surprised no one.
        {
          type: 'withdraw',
          owner: 1,
          entityTag: 'hueste',
          pos: at(P.entrada),
          from: at(P.entrada),
          radius: 40,
        },
        tell(
          'Han visto brillar el agua antes de entrar. Los jinetes se paran en la orilla y mandan por delante a los de a pie.',
          7,
        ),
        column(at(P.entrada, -4, 4), at(P.puerta, 0, 6), [
          { kind: SOLDIER, count: 9, tag: 'hueste' },
          { kind: INCA_WARRIOR, count: 4, tag: 'hueste' },
        ]),
      ],
    },
    {
      id: 't_agua_tarde',
      condition: done('a5_agua'),
      requiresAll: ['a5_tarde'],
      effects: [tell('El agua llega cuando los jinetes ya están al pie de la puerta. Aún les corta la retirada.', 6)],
    },
    {
      id: 't_rota',
      condition: done('a5_carga'),
      effects: [
        close('a5_puerta'),
        flee(1, 'hernando_pizarro', at(P.entrada, 20, 2)),
        environment('nightfall'),
        shout(MANCO, '—¡Se van! ¡Que no crucen tranquilos!', 5),
        open('a5_persigue'),
        beat('a5_huyen'),
        post(at(P.entrada, -4, -2), [{ kind: SOLDIER, count: 4, tag: 'retaguardia' }], 3),
      ],
    },
    {
      id: 't_huyen',
      condition: done('a5_huyen'),
      unlessAny: ['a5_persigue'],
      effects: [close('a5_persigue')],
    },
    {
      id: 't_vencido',
      condition: done('a5_persigue'),
      effects: [
        close('a5_fin'),
        ...['hernando_pizarro', 'retaguardia', 'hueste'].map((tag) => flee(1, tag, at(P.camino))),
        look(P.llano, 60),
        tell('Hernando Pizarro se retira en la oscuridad. Deja en el llano las tiendas y el bagaje.', 7),
        say(MANCO, '—Hoy huyen ellos. Mañana traerán más. Guardad los caballos: aprenderemos a usarlos.', 7),
        beat('a5_paz'),
      ],
    },
    {
      id: 't_deshecho_5',
      condition: { type: 'army_below', count: HELD },
      requiresAll: ['a5_llegan'],
      unlessAny: ['a5_fin'],
      effects: [
        {
          type: 'defeat',
          text: 'Los jinetes suben por la escalera de Ollantaytambo. Prepara compuertas y hoyos, cierra el paso en la puerta y suelta el agua con los caballos en medio del llano.',
        },
      ],
    },
  ],
};
