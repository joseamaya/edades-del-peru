import { Era, CivId, HistoricalPeriod, UnitKind, BuildingKind } from '../../../core/types';
import { JUNTA_HEIGHTFIELD } from '../../../model/defs/juntaHeightmap';
import { CUSCO_CABILDO } from '../../../model/defs/cuscoColonialCity';
import {
  JUNTA_APACHETA,
  JUNTA_CUARTEL,
  JUNTA_CUSCO,
  JUNTA_FUNDICION,
  JUNTA_PLACES,
  JUNTA_SIZE,
  JUNTA_UMACHIRI,
} from '../../../model/defs/juntaValley';
import {
  JUNTA_CUARTEL_GATE,
  JUNTA_FUNDICION_YARD,
  JUNTA_FURNACES,
  JUNTA_PRISON_DOOR,
} from '../../../model/defs/juntaWorks';
import type { MissionDef, MissionPoint, ObjectiveDef, TriggerDef, TriggerEffect } from '../../types';

// La Junta del Cusco in five acts. Documented: the bloodless coup of 3 August and the garrison that joined it, the
// three expeditions and their few hundred muskets, La Apacheta and its two prisoners, Ramírez marching on the other
// bank, the marshes and the gunfire of March 1815, and the crossing, the rout and the rally of Umachiri. The game's
// own: the night walk and how each guard is won, who shares the muskets out and what comes of it, the fords closed one
// by one, and how many are saved (docs/historia/campanas/junta_cusco.md).
type Place = { readonly x: number; readonly z: number };
type Troops = { kind: UnitKind; count: number; tag?: string }[];
const at = (p: Place, dx = 0, dz = 0): MissionPoint => ({ dx: p.x + dx, dz: p.z + dz });
const norm = (p: Place) => ({ x: p.x / JUNTA_SIZE, z: p.z / JUNTA_SIZE });
const P = JUNTA_PLACES;

const ANGULO = 'José Angulo';
const PUMACAHUA = 'Pumacahua';
const MELGAR = 'Mariano Melgar';

const say = (speaker: string, text: string, duration = 8): TriggerEffect => ({
  type: 'dialogue',
  speaker,
  text,
  duration,
});
const open = (objectiveId: string): TriggerEffect => ({
  type: 'objective',
  objectiveId,
  state: 'activate',
  announce: true,
});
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
const gone = (owner: 0 | 1, entityTag: string): TriggerEffect => ({
  type: 'withdraw',
  owner,
  entityTag,
  pos: at(P.base),
  disband: true,
});
const done = (objectiveId: string): TriggerDef['condition'] => ({ type: 'objective', objectiveId, state: 'completed' });
/** Met or lost: the story goes on either way. */
const over = (objectiveId: string): TriggerDef['condition'] => ({ type: 'objective', objectiveId, state: 'over' });
const opened = (objectiveId: string): TriggerDef['condition'] => ({
  type: 'objective',
  objectiveId,
  state: 'activate',
});
/** People who come to the player's side, standing at a place. */
const join = (place: MissionPoint, units: Troops, radius = 4): TriggerEffect => ({
  type: 'wave',
  owner: 0,
  units,
  pos: place,
  radius,
  quiet: true,
});
/** King's men who stand at a place. */
const post = (place: MissionPoint, units: Troops, radius = 3): TriggerEffect => ({
  type: 'wave',
  owner: 1,
  units,
  pos: place,
  objective: 'position',
  radius,
  quiet: true,
});
/** King's men who come and keep coming. */
const column = (spawn: MissionPoint, target: MissionPoint, units: Troops): TriggerEffect => ({
  type: 'wave',
  owner: 1,
  units,
  pos: target,
  spawn,
  target,
  formation: 'line',
  press: true,
});

// --- Act I: the streets of the Cusco by night ---
const PLAZA = { x: JUNTA_CUSCO.x, z: JUNTA_CUSCO.z + 7 } as const;
/** The street behind the Compañía: the bridge at its southern end is watched, the northern end is not. */
const CAJA = { x: JUNTA_CUSCO.x + 51, z: JUNTA_CUSCO.z - 4 } as const;
/** The patrol warms its hands at the two bridges over the river. */
const RONDAS = [
  { x: JUNTA_CUSCO.x - 35, z: JUNTA_CUSCO.z + 28 },
  { x: JUNTA_CUSCO.x + 52.8, z: JUNTA_CUSCO.z + 27 },
] as const;
const RONDA_SEES = 10;
/** The president's door is on the street west of the square; the regent's, on the one east of the cathedral. */
const PRESIDENTE = { x: JUNTA_CUSCO.x - 36, z: JUNTA_CUSCO.z - 2 } as const;
const REGENTE = { x: JUNTA_CUSCO.x + 24, z: JUNTA_CUSCO.z - 30 } as const;

const GUARDS = [
  {
    id: 'a1_cuartel',
    tag: 'guardia_cuartel',
    place: at(JUNTA_CUARTEL, 0, -4),
    muskets: 3,
    men: 5,
    title: 'Acto I · Gana a la guardia del cuartel: acércate con José Angulo',
    speaker: 'Guardia del cuartel',
    text: '—La puerta está abierta, don José, y no hemos visto a nadie. Vamos con vos.',
  },
  {
    id: 'a1_plaza',
    tag: 'guardia_plaza',
    place: at(PLAZA),
    muskets: 2,
    men: 5,
    title: 'Acto I · Gana a la guardia de la plaza: acércate con José Angulo',
    speaker: 'Guardia de la plaza',
    text: '—¿Sin tiros? Entonces contad con nosotros. Aquí somos todos del Cusco.',
  },
  {
    id: 'a1_caja',
    tag: 'guardia_caja',
    place: at(CAJA),
    muskets: 3,
    men: 4,
    title: 'Acto I · Gana a la guardia de la calle del este: lleva a José Angulo por el norte',
    speaker: 'Guardia de la calle',
    text: '—Si la plaza ya es vuestra, esta calle también. ¿A quién hay que despertar?',
  },
] as const;

/** Two houses to enter, each with its own party. */
const house = (id: string, place: Place, title: string): ObjectiveDef => ({
  id,
  kind: 'hold',
  pos: at(place),
  radius: 8,
  time: 5,
  minUnits: 4,
  fighters: true,
  hidden: true,
  title,
});

// --- Acts IV and V: Ramírez's column on the far bank, and where it stops ---
const LLANO = { x: JUNTA_UMACHIRI.x, z: JUNTA_UMACHIRI.z + 2 } as const;
const FAR = {
  campamento: at(P.penascos, 0, -4),
  llalli: at(P.vadoLlalli, 0, 19),
  pantanos: at(P.pantanos),
  umachiri: at(P.vadoUmachiri, 17, 0),
  cabeceras: at(P.cabeceras, 17, 0),
} as const;
const NEAR = {
  umachiri: at(P.vadoUmachiri, -15, 0),
  cabeceras: at(P.cabeceras, -17, 0),
} as const;
/** Where he has his rafts made, on the far bank below the ford, and where the guns reach them from. */
const BALSAS = [
  { x: 164.8, z: 263.5, yaw: 3.4 },
  { x: 169.2, z: 262, yaw: 3.2 },
  { x: 173.6, z: 260.8, yaw: 3 },
] as const;
const FRENTE_A_BALSAS = { x: 172, z: 238 } as const;
/** A ford to close before `deadline`: past it Ramírez is over the river, and the battle comes with more men. */
const ford = (id: string, pos: MissionPoint, deadline: number, title: string): ObjectiveDef => ({
  id,
  kind: 'hold',
  pos,
  radius: 15,
  time: 22,
  minUnits: 8,
  fighters: true,
  keepsTime: true,
  clearEnemies: true,
  deadline,
  survivable: true,
  hidden: true,
  title,
});
/** The goals of the race that let him over the river when they are lost. */
const FORDS = ['a4_llalli', 'a4_guardia', 'a4_umachiri', 'a4_cabeceras'] as const;
/** A company of light infantry that tries a ford. */
const probe = (spawn: MissionPoint, target: MissionPoint, muskets: number, men: number, horse = 0): TriggerEffect =>
  column(spawn, target, [
    { kind: UnitKind.MUSKETEER, count: muskets, tag: 'cazadores' },
    { kind: UnitKind.SOLDIER, count: men, tag: 'cazadores' },
    ...(horse ? [{ kind: UnitKind.REALISTA_DRAGON, count: horse, tag: 'cazadores' }] : []),
  ]);
/** Where the balls of the Junta's guns fall among the men stuck in the marsh. */
const MARSH_SHOTS = [
  { x: 260, z: 230 },
  { x: 268, z: 237 },
  { x: 272, z: 229 },
] as const;
/** The king's infantry over the Llalli. */
const crossing = (men: number, muskets: number): TriggerEffect =>
  column(at(P.vadoLlalli, 0, 26), at(LLANO), [
    { kind: UnitKind.SOLDIER, count: men, tag: 'infanteria_real' },
    { kind: UnitKind.MUSKETEER, count: muskets, tag: 'infanteria_real' },
  ]);

export const mJuntaCusco: MissionDef = {
  id: 'm_junta_cusco',
  commanders: ['jose_angulo', 'pumacahua', 'melgar', 'picoaga', 'moscoso', 'ramirez_orozco'],
  title: 'La Junta del Cusco',
  subtitle: 'Cusco–Umachiri · 1814–1815',
  history:
    'En la madrugada del 3 de agosto de 1814 los hermanos Angulo, presos por conspirar, salen del cuartel con la guarnición de su parte y deponen a la Real Audiencia sin derramar sangre. La Junta envía tres expediciones: a Huamanga, a Puno y La Paz, y a Arequipa.\n' +
    'La de Arequipa vence en La Apacheta. En marzo de 1815 el ejército de Ramírez la alcanza en el llano de Umachiri y la deshace. La campaña se gana salvando a parte de la gente; la batalla se pierde, como se perdió.',
  victory:
    'Una parte del ejército sale de Umachiri de noche, por el camino de Sicuani. La rebelión termina allí: Melgar es fusilado al día siguiente, Pumacahua muere en Sicuani días después y los hermanos Angulo y Béjar, en el Cusco, el 29 de mayo de 1815. Seis años más tarde se proclama la independencia en Lima.',
  defeat: 'La Junta se deshace antes de tiempo y nadie queda para contarlo. El Cusco vuelve al virrey.',
  outcome: 'retirada',
  period: HistoricalPeriod.INDEPENDENCE,
  periodNote: 'La misión se sitúa en 1814–1815',
  narrator: 'Junta del Cusco',
  playerCiv: CivId.PATRIOTAS,
  enemyCiv: CivId.REALISTAS,
  playerName: 'Junta del Cusco',
  enemyName: 'Realistas',
  region: 'high_andes',
  map: { seed: 1814, type: 'andes', size: JUNTA_SIZE },
  layout: {
    labels: [
      { text: 'Cusco', ...norm(JUNTA_CUSCO), kind: 'settlement' },
      { text: 'Cuartel', ...norm(JUNTA_CUARTEL), kind: 'region' },
      { text: 'Chinchero', ...norm(P.chinchero), kind: 'settlement' },
      { text: 'La Apacheta', ...norm(JUNTA_APACHETA), kind: 'region' },
      { text: 'Camino de Arequipa', ...norm(P.arequipa), kind: 'region' },
      { text: 'Umachiri', ...norm(JUNTA_UMACHIRI), kind: 'region' },
      { text: 'Río Llalli', x: 0.64, z: 0.765, kind: 'water' },
      { text: 'Río Umachiri', x: 0.795, z: 0.47, kind: 'water' },
      { text: 'Camino de Sicuani', ...norm(P.sicuani), kind: 'region' },
    ],
    base: norm(P.base),
    opening: norm({ x: 62, z: 116 }),
    departure: norm(P.sicuani),
    enemyBase: norm(P.penascos),
    discoveries: [{ heritageId: 'cusco_cabildo_1814', initial: true }],
    terrain: {
      flats: [
        { name: 'Casa de la Junta', ...norm(P.base), rx: 0.06, rz: 0.06 },
        { name: 'La Apacheta', ...norm(JUNTA_APACHETA), rx: 0.1, rz: 0.1 },
        { name: 'Llano de Umachiri', ...norm(JUNTA_UMACHIRI), rx: 0.05, rz: 0.04 },
      ],
    },
    site: {
      id: 'cusco_junta_site',
      y: 6,
      heightField: JUNTA_HEIGHTFIELD,
      phase: 'ciudad',
      focus: norm(JUNTA_CUSCO),
      // The heights of Arequipa and the altiplano, above 3,900 m.
      treeless: [
        { ...norm({ x: 232, z: 236 }), rx: 0.33, rz: 0.32 },
        { ...norm({ x: 66, z: 264 }), rx: 0.24, rz: 0.24 },
      ],
      keepout: [
        { ...norm(JUNTA_CUSCO), rx: 0.27, rz: 0.16 },
        { ...norm(JUNTA_CUARTEL), rx: 0.07, rz: 0.065 },
        { ...norm(JUNTA_FUNDICION), rx: 0.055, rz: 0.055 },
        { ...norm(P.chinchero), rx: 0.045, rz: 0.045 },
        // The armies form, march and fight on these grounds: no grove and no quarry.
        { ...norm(JUNTA_APACHETA), rx: 0.11, rz: 0.1 },
        { ...norm(JUNTA_UMACHIRI), rx: 0.1, rz: 0.06 },
        ...[P.cerros, P.loma, P.abra, P.sicuani, P.vadoUmachiri, P.cabeceras, P.pantanos, P.penascos].map((p) => ({
          ...norm(p),
          rx: 0.055,
          rz: 0.05,
        })),
      ],
    },
    roads: [
      { from: at(P.base), to: at(JUNTA_CUARTEL_GATE, -20, -6), width: 3 },
      { from: at(JUNTA_CUARTEL_GATE, -20, -6), to: at(JUNTA_CUSCO, -22, 40.5), width: 3 },
      { from: at(P.base), to: at(P.chinchero), width: 2.5 },
      { from: at(P.base), to: at(JUNTA_FUNDICION, -16, 14), width: 3 },
      { from: at(JUNTA_FUNDICION, -16, 14), to: at(P.abra, -56, 4), width: 3.5 },
      { from: at(P.abra, -56, 4), to: at(JUNTA_APACHETA), width: 3.5 },
      { from: at(JUNTA_APACHETA), to: at(P.arequipa), width: 3.5 },
      { from: at(P.abra, -56, 4), to: at(P.abra), width: 3 },
      { from: at(P.abra), to: at(JUNTA_UMACHIRI), width: 3 },
      { from: at(JUNTA_UMACHIRI), to: at(P.cerros, 20, 0), width: 3 },
      { from: at(P.cerros, 20, 0), to: at(P.sicuani), width: 3 },
      { from: at(P.sicuani), to: at(P.laPaz), width: 3 },
    ],
  },
  // At 3,400–3,900 m: a few molles and willows by the Cusco, and ichu everywhere else.
  mapOverrides: {
    culturalLandscape: null,
    vegetationKit: 'andes',
    vegetation: {
      density: 0.15,
      variants: { molle: 0.5, sauce: 0.5, pacay: 0, broad: 0, needle: 0 },
      groundCoverWeights: { grass: 0.4, ichu: 1.6, pebble: 0.4, gravel: 0.3 },
    },
  },
  atmosphere: {
    fogDensity: 0.001,
    sunWarmth: 1.0,
    skyTint: '#c9d3d5',
    naturalLight: { bounce: '#8a8468', ground: { trodden: '#8f7752', tilled: '#6c5a3d' } },
  },
  timeOfDay: 'morning',
  startingEra: Era.REPUBLIC,
  unitSpeedScale: 0.8,
  startingResources: { food: 260, wood: 60, silver: 300, stone: 60 },
  start: {
    enemyBase: false,
    enemyOpeningUnits: false,
    buildings: [{ kind: BuildingKind.FARM, dx: -10, dz: 14 }],
    units: [
      { kind: UnitKind.WORKER, dx: 2, dz: 9, count: 5 },
      { kind: UnitKind.SOLDIER, dx: 14, dz: -11, count: 8 },
    ],
  },
  // Every king's man follows the script: the guards of the Cusco, the militia of Arequipa and Ramírez's division.
  enemy: { active: true, difficulty: 'normal', aggression: 0.5, economy: false, attacks: false, scripted: true },
  tutorial: true,
  modelMission: true,
  introStyle: 'cinema',
  intro: [
    {
      kicker: 'Cusco · 2 de agosto de 1814',
      title: 'Los presos del cuartel',
      text: 'El cabildo del Cusco, elegido según la Constitución de Cádiz, lleva meses enfrentado a la Real Audiencia. José y Vicente Angulo, Béjar y Hurtado de Mendoza están presos por conspirar. Esta noche la guarnición, casi toda cusqueña, no quiere seguir guardándolos.',
      seconds: 17,
      source: 'docs/historia/campanas/junta_cusco.md',
      image: 'media/junta/cine-cusco.webp',
      motion: 'push',
    },
    {
      kicker: 'De agosto de 1814 a marzo de 1815',
      title: 'El camino de la Junta',
      text: 'Del Cusco saldrán tres columnas: a Huamanga, a Puno y La Paz, y a Arequipa. En el camino de Arequipa está La Apacheta. Del Alto Perú bajará Juan Ramírez con tropa veterana, y los ríos del llano de Umachiri quedarán entre los dos ejércitos.',
      seconds: 15,
      source: 'docs/historia/campanas/junta_cusco.md',
      map: {
        view: { x: 0, z: 0, size: 320 },
        marks: [
          { x: JUNTA_CUSCO.x, z: JUNTA_CUSCO.z - 14, label: 'Cusco', side: 'player' },
          { x: JUNTA_APACHETA.x, z: JUNTA_APACHETA.z - 10, label: 'La Apacheta', side: 'place', delay: 0.6 },
          { x: JUNTA_UMACHIRI.x, z: JUNTA_UMACHIRI.z - 10, label: 'Umachiri', side: 'place', delay: 1.1 },
          { x: P.penascos.x, z: P.penascos.z, label: 'Ramírez', side: 'enemy', delay: 5.2 },
        ],
        routes: [
          {
            side: 'player',
            label: 'Huamanga',
            points: [
              { x: JUNTA_CUSCO.x - 40, z: JUNTA_CUSCO.z + 36 },
              { x: P.huamanga.x, z: P.huamanga.z },
            ],
            delay: 1.6,
          },
          {
            side: 'player',
            label: 'Puno y La Paz',
            points: [
              { x: JUNTA_CUSCO.x + 30, z: JUNTA_CUSCO.z + 40 },
              { x: P.laPaz.x, z: P.laPaz.z },
            ],
            delay: 2.4,
          },
          {
            side: 'player',
            label: 'Arequipa',
            points: [
              { x: JUNTA_CUSCO.x - 24, z: JUNTA_CUSCO.z + 60 },
              { x: P.abra.x - 60, z: P.abra.z },
              { x: JUNTA_APACHETA.x, z: JUNTA_APACHETA.z },
            ],
            delay: 3.2,
          },
          {
            side: 'enemy',
            label: 'Por la otra orilla',
            dashed: true,
            points: [
              { x: P.penascos.x + 6, z: P.penascos.z - 10 },
              { x: 262, z: 236 },
              { x: 268, z: 130 },
            ],
            delay: 6,
          },
        ],
      },
    },
    {
      kicker: 'Tu mando',
      title: 'Sin un solo tiro',
      text: 'Llega de noche al cuartel, saca a los presos y gánate a la guarnición guardia por guardia. Dos rondas siguen fieles a la Audiencia y se calientan en sus hogueras: rodéalas. Si todo sale bien, el Cusco despertará con otro gobierno.',
      seconds: 14,
      source: 'docs/historia/campanas/junta_cusco.md',
      image: 'media/junta/cine-golpe.webp',
      motion: 'pan-right',
    },
  ],
  epilogueImage: 'media/junta/intro-epilogo.webp',
  // The muskets are the ones the garrison brought: nobody in the Cusco makes more.
  allowedUnits: [UnitKind.WORKER, UnitKind.SOLDIER],
  allowedBuildings: [
    BuildingKind.CENTER,
    BuildingKind.HOUSE,
    BuildingKind.FARM,
    BuildingKind.MILL,
    BuildingKind.SAWMILL,
    BuildingKind.BARRACKS,
  ],
  allowedTechs: ['irrigation_canal'],
  // Community levies with a few hundred muskets: no republic, no uniformed line (the model is the rebel outfit).
  unitNames: {
    [UnitKind.SOLDIER]: 'Miliciano',
    [UnitKind.MUSKETEER]: 'Fusilero',
    [UnitKind.CAVALRY]: 'Jinete',
    [UnitKind.PATRIOTA_MONTONERA]: 'Jinete de la Junta',
    [UnitKind.ARTILLERY]: 'Vivorón',
  },
  unitDescriptions: {
    [UnitKind.SOLDIER]:
      'Hombre de las comunidades del Cusco con lanza, honda y macana: la masa del ejército de la Junta.',
    [UnitKind.MUSKETEER]: 'Fusil de chispa: la Junta tenía entre 500 y 800 para miles de hombres. No se reemplazan.',
    [UnitKind.CAVALRY]: 'Jinete de las milicias de la Junta, con lanza y sable.',
    [UnitKind.PATRIOTA_MONTONERA]: 'Jinetes de las milicias y comunidades, con lanza: rápidos para hostigar.',
    [UnitKind.ARTILLERY]: 'Cañón fundido en el Cusco. Los realistas los llamaron «vivorones». Lentos y pocos.',
  },
  buildingModels: {
    [BuildingKind.FARM]: { type: 'anden' },
    [BuildingKind.CENTER]: { type: 'casona_cusco' },
    [BuildingKind.HOUSE]: { type: 'casa_paja' },
  },
  openingBuildingModels: true,
  buildingNames: {
    [BuildingKind.CENTER]: 'Casa de la Junta',
    [BuildingKind.BARRACKS]: 'Cuartel de milicias',
    [BuildingKind.FARM]: 'Andén',
  },
  tagNames: {
    caudillos: 'Vicente Angulo, Béjar y Hurtado de Mendoza',
    centinelas: 'Centinelas de los presos',
    guardia_cuartel: 'Guardia del cuartel',
    guardia_plaza: 'Guardia de la plaza',
    guardia_caja: 'Guardia de la calle del este',
    ronda: 'Ronda fiel a la Audiencia',
    columna_huamanga: 'Columna de Huamanga',
    columna_la_paz: 'Columna de Puno y La Paz',
    milicia: 'Miliciano de Arequipa',
    escolta: 'Escolta de Picoaga',
    tristan: 'Pío Tristán',
    ramirez: 'División de Ramírez',
    cazadores: 'Cazadores de Ramírez',
    vivorones: 'Cañón «vivorón»',
    jinetes: 'Caballería de la Junta',
    infanteria_real: 'Infantería de Ramírez',
    dispersos: 'Disperso que sube a los cerros',
  },
  fates: {
    pumacahua: 'wounded',
    picoaga: 'captive',
    moscoso: 'captive',
    tristan: 'untouchable',
    ramirez: 'untouchable',
    ramirez_orozco: 'untouchable',
    dispersos: 'untouchable',
  },
  // Nobody fights in the coup: guards who are talked round, a patrol that can only raise the alarm. The other two
  // columns leave the map, and Ramírez's division marches out of reach until it crosses.
  bystanders: [
    { tag: 'caudillos' },
    { tag: 'centinelas' },
    { tag: 'guardia_cuartel' },
    { tag: 'guardia_plaza' },
    { tag: 'guardia_caja' },
    { tag: 'ronda' },
    { tag: 'columna_huamanga' },
    { tag: 'columna_la_paz' },
    { tag: 'tristan' },
    { tag: 'ramirez' },
    { tag: 'ramirez_orozco' },
    { tag: 'dispersos' },
    { tag: 'jinetes', until: 'a5_cubrir' },
  ],
  fires: [
    ...RONDAS.map((p) => ({ objectiveId: 'a1_noche', pos: at(p, 0, 1.5), until: 'a1_presidente' })),
    ...JUNTA_FURNACES.map((p) => ({ objectiveId: 'a2_fundir', pos: at(p, 0, 1.2), height: 0.8, until: 'a3_marcha' })),
  ],
  markers: [
    { kind: 'rafts', at: BALSAS, from: 'a3_moscoso', until: 'a4_balsas' },
    {
      kind: 'camp',
      from: 'a3_moscoso',
      at: [
        { x: P.penascos.x - 8, z: P.penascos.z + 2 },
        { x: P.penascos.x + 8, z: P.penascos.z + 4 },
      ],
    },
  ],
  objectives: [
    // --- Act I: before dawn on 3 August ---
    {
      id: 'a1_presos',
      kind: 'hold',
      pos: at(JUNTA_PRISON_DOOR),
      radius: 7,
      time: 4,
      minUnits: 4,
      fighters: true,
      title: 'Acto I · Entra en el cuartel y saca a los presos: pasa por su puerta norte',
    },
    {
      id: 'a1_noche',
      kind: 'wait',
      time: 0.5,
      optional: true,
      hidden: true,
      title: 'Acto I · La ronda enciende sus hogueras',
    },
    ...GUARDS.map((g): ObjectiveDef => ({
      id: g.id,
      kind: 'hold',
      pos: g.place,
      radius: 9,
      time: 5,
      leadTag: 'jose_angulo',
      hidden: true,
      title: g.title,
    })),
    {
      id: 'bonus_ronda',
      kind: 'wait',
      tracked: true,
      time: 3600,
      optional: true,
      hidden: true,
      title: 'Acto I · Que la ronda no os vea: rodea sus dos hogueras',
      reward: 'La ronda se suma al amanecer con 6 fusiles',
    },
    house('a1_presidente', PRESIDENTE, 'Acto I · Entra en casa del presidente Concha, al oeste: manda allí a un grupo'),
    house(
      'a1_regente',
      REGENTE,
      'Acto I · Entra en casa del regente Pardo, junto a la catedral: manda allí a otro grupo',
    ),
    {
      id: 'a1_cabildo',
      kind: 'inspect',
      heritageIds: ['cusco_cabildo_1814'],
      inspectRadius: 16,
      pos: at(JUNTA_CUSCO, CUSCO_CABILDO.dx, CUSCO_CABILDO.dz),
      radius: 20,
      hidden: true,
      title: 'Acto I · Proclama la Junta en el Cabildo, en la plaza del Regocijo',
    },
    // --- Act II: three columns ---
    {
      id: 'a2_chinchero',
      kind: 'reach',
      entityTag: 'pumacahua',
      pos: at(P.chinchero, 2, 3),
      radius: 9,
      hidden: true,
      title: 'Acto II · Lleva a Pumacahua a Chinchero: su gente lo espera',
    },
    {
      id: 'a2_lena',
      kind: 'deliver',
      resource: 'wood',
      count: 150,
      step: 50,
      heritageId: 'junta_fundicion',
      pos: at(JUNTA_FUNDICION_YARD),
      radius: 12,
      hidden: true,
      title: 'Acto II · Lleva 150 de madera a la fundición: los hornos comen leña',
    },
    {
      id: 'a2_fundir',
      kind: 'hold',
      pos: at(JUNTA_FUNDICION_YARD),
      radius: 10,
      unitKind: UnitKind.WORKER,
      minUnits: 3,
      time: 30,
      consume: { resource: 'food', perSecond: 1.5 },
      raisesPhase: 'fundicion',
      hidden: true,
      title: 'Acto II · Levanta los hornos y funde los cañones: deja obreros en la fundición',
    },
    {
      id: 'a2_con_pumacahua',
      kind: 'signal',
      group: 'fusiles',
      hidden: true,
      title: 'Acto II · Da los fusiles a Pumacahua, para Arequipa',
      call: { label: 'Fusiles a Arequipa', hint: '10 fusileros más contigo desde ahora. De La Paz no volverá nadie.' },
    },
    {
      id: 'a2_a_la_paz',
      kind: 'signal',
      group: 'fusiles',
      hidden: true,
      title: 'Acto II · Da los fusiles a la columna de La Paz',
      call: {
        label: 'Fusiles a La Paz',
        hint: 'Irás a Arequipa con menos fuego. Los que vuelvan de La Paz se unirán a ti: 18 hombres.',
      },
    },
    {
      id: 'a2_salen',
      kind: 'wait',
      time: 12,
      hidden: true,
      title: 'Acto II · Las tres columnas salen del Cusco',
    },
    // --- Act III: La Apacheta ---
    {
      id: 'a3_marcha',
      kind: 'hold',
      pos: at(JUNTA_APACHETA, 0, -26),
      radius: 15,
      time: 3,
      minUnits: 12,
      fighters: true,
      hidden: true,
      title: 'Acto III · Marcha con el ejército a La Apacheta',
    },
    {
      id: 'a3_milicia',
      kind: 'destroy',
      entityTag: 'milicia',
      routCounts: true,
      hidden: true,
      title: 'Acto III · Rompe a la milicia de Arequipa en La Apacheta',
    },
    {
      id: 'a3_picoaga',
      kind: 'destroy',
      entityTag: 'picoaga',
      hidden: true,
      title: 'Acto III · Toma prisionero a Picoaga: que no llegue a Arequipa',
    },
    {
      id: 'a3_moscoso',
      kind: 'destroy',
      entityTag: 'moscoso',
      hidden: true,
      title: 'Acto III · Toma prisionero al intendente Moscoso',
    },
    // --- Act IV: the race along the rivers ---
    {
      id: 'a4_llano',
      kind: 'hold',
      pos: at(LLANO),
      radius: 16,
      time: 3,
      minUnits: 10,
      fighters: true,
      deadline: 85,
      survivable: true,
      hidden: true,
      title: 'Acto IV · Llega al vado del Llalli antes que Ramírez: cruza la cordillera por el abra',
    },
    ford('a4_llalli', at(LLANO), 110, 'Acto IV · Cierra el vado del Llalli a los cazadores de Ramírez'),
    {
      id: 'a4_guardia',
      kind: 'hold',
      pos: at(LLANO),
      radius: 16,
      time: 45,
      minUnits: 5,
      fighters: true,
      keepsTime: true,
      deadline: 170,
      survivable: true,
      hidden: true,
      title: 'Acto IV · Deja una guardia en el vado del Llalli: volverán a probarlo',
    },
    {
      id: 'a4_tanteo',
      kind: 'wait',
      time: 20,
      optional: true,
      hidden: true,
      title: 'Acto IV · Los cazadores vuelven a acercarse al Llalli',
    },
    {
      id: 'a4_balsas',
      kind: 'hold',
      pos: at(FRENTE_A_BALSAS),
      radius: 9,
      time: 8,
      minUnits: 2,
      unitKind: UnitKind.ARTILLERY,
      keepsTime: true,
      deadline: 75,
      optional: true,
      hidden: true,
      title: 'Acto IV · Cañonea las balsas de Ramírez: lleva dos cañones a la orilla, aguas abajo del vado',
      reward: 'Pierde horas: tardará 45 segundos más en llegar al vado del Umachiri',
    },
    {
      id: 'a4_canones',
      kind: 'hold',
      pos: at(P.loma),
      radius: 9,
      time: 10,
      minUnits: 2,
      unitKind: UnitKind.ARTILLERY,
      keepsTime: true,
      optional: true,
      hidden: true,
      title: 'Acto IV · Sube dos cañones a la loma: Ramírez se atasca en los pantanos',
      reward: 'Ramírez llegará al Llalli con menos infantería',
    },
    {
      id: 'a4_pantanos',
      kind: 'wait',
      time: 40,
      moreTime: [{ id: 'a4_balsas', seconds: 45 }],
      optional: true,
      countdown: true,
      hidden: true,
      title: 'Acto IV · Ramírez saca a su gente de los pantanos',
    },
    {
      id: 'a4_adelanto',
      kind: 'hold',
      pos: NEAR.umachiri,
      radius: 15,
      time: 2,
      minUnits: 8,
      fighters: true,
      survivable: true,
      hidden: true,
      title: 'Acto IV · Adelántate: llega al vado del Umachiri, río arriba, antes que él',
    },
    ford('a4_umachiri', NEAR.umachiri, 110, 'Acto IV · Cierra el vado del Umachiri'),
    ford('a4_cabeceras', NEAR.cabeceras, 130, 'Acto IV · Cierra a Ramírez el paso de las cabeceras'),
    {
      id: 'a4_pasa',
      kind: 'wait',
      time: 4,
      optional: true,
      hidden: true,
      title: 'Acto IV · Ramírez encuentra paso',
    },
    // --- Act V: Umachiri ---
    {
      id: 'a5_formar',
      kind: 'hold',
      pos: at(LLANO, 0, -4),
      radius: 20,
      time: 3,
      minUnits: 14,
      fighters: true,
      deadline: 90,
      survivable: true,
      hidden: true,
      title: 'Acto V · Vuelve al Llalli y forma la línea: Ramírez no va a esperar',
    },
    {
      id: 'a5_decidir',
      kind: 'wait',
      time: 45,
      optional: true,
      hidden: true,
      title: 'Acto V · Ramírez baja a la orilla',
    },
    {
      id: 'a5_flancos',
      kind: 'signal',
      group: 'caballeria',
      hidden: true,
      title: 'Acto V · Manda la caballería a los flancos de Ramírez',
      call: { label: 'A los flancos', hint: 'Cruzará menos infantería, pero esos jinetes no estarán en la retirada.' },
    },
    {
      id: 'a5_cubrir',
      kind: 'signal',
      group: 'caballeria',
      hidden: true,
      title: 'Acto V · Guarda la caballería para cubrir la retirada',
      call: { label: 'Guardar los jinetes', hint: '8 jinetes quedan a tus órdenes. Ramírez cruza con toda su gente.' },
    },
    {
      id: 'a5_linea',
      kind: 'hold',
      pos: at(LLANO, 0, -4),
      radius: 22,
      time: 40,
      minUnits: 6,
      fighters: true,
      keepsTime: true,
      deadline: 110,
      survivable: true,
      hidden: true,
      title: 'Acto V · Aguanta en la ribera: cruzan el Llalli con el agua al pecho',
    },
    {
      id: 'a5_apuro',
      kind: 'wait',
      time: 20,
      optional: true,
      hidden: true,
      title: 'Acto V · La línea empieza a ceder',
    },
    {
      id: 'bonus_rio',
      kind: 'reach',
      entityTag: 'vivorones',
      pos: at(P.vadoLlalli, 16, -13),
      radius: 8,
      optional: true,
      hidden: true,
      title: 'Acto V · Echa los cañones al río: que no los tome Ramírez',
      reward: 'Ningún cañón de la Junta queda en manos realistas',
    },
    {
      id: 'a5_cerros',
      kind: 'hold',
      pos: at(P.cerros),
      radius: 17,
      time: 40,
      minUnits: 6,
      fighters: true,
      keepsTime: true,
      deadline: 170,
      hidden: true,
      title: 'Acto V · Rehazte en los cerros y contraataca: la línea se rompe',
    },
    {
      id: 'a5_salvar',
      kind: 'hold',
      pos: at(P.sicuani),
      radius: 15,
      time: 12,
      minUnits: 10,
      fighters: true,
      keepsTime: true,
      deadline: 210,
      hidden: true,
      title: 'Acto V · Saca al menos a 10 hombres por el camino de Sicuani: cae la noche',
    },
    {
      id: 'bonus_muchos',
      kind: 'hold',
      pos: at(P.sicuani),
      radius: 15,
      time: 2,
      minUnits: 35,
      fighters: true,
      optional: true,
      hidden: true,
      title: 'Acto V · Saca a 35 hombres',
      reward: 'Más gente vuelve a sus pueblos',
    },
  ],
  triggers: [
    // --- Act I ---
    {
      id: 't_noche',
      condition: { type: 'time', seconds: 0.3 },
      effects: [
        { type: 'environment', event: 'nightfall' },
        ...RONDAS.map((p) => post(at(p), [{ kind: UnitKind.MUSKETEER, count: 3, tag: 'ronda' }], 2)),
        post(at(JUNTA_PRISON_DOOR, 0, -1), [{ kind: UnitKind.MUSKETEER, count: 2, tag: 'centinelas' }], 2),
        ...GUARDS.map((g) =>
          post(g.place, [
            { kind: UnitKind.SOLDIER, count: g.men, tag: g.tag },
            { kind: UnitKind.MUSKETEER, count: g.muskets, tag: g.tag },
          ]),
        ),
        { type: 'explore', pos: at(JUNTA_CUARTEL), radius: 24 },
        ...RONDAS.map((p): TriggerEffect => ({ type: 'explore', pos: at(p), radius: 12 })),
        open('a1_noche'),
      ],
    },
    {
      id: 't_intro',
      condition: { type: 'time', seconds: 5 },
      effects: [
        say(
          'Conjurados',
          '—La puerta del cuartel está sin tranca. Entrad despacio: al centinela ya se le ha hablado.',
          7,
        ),
      ],
    },
    {
      id: 't_presos',
      condition: done('a1_presos'),
      effects: [
        gone(1, 'centinelas'),
        join(at(JUNTA_PRISON_DOOR, 0, -1), [{ kind: UnitKind.MUSKETEER, count: 1, tag: 'jose_angulo' }], 1),
        join(at(JUNTA_PRISON_DOOR, 3, -1), [{ kind: UnitKind.MUSKETEER, count: 3, tag: 'caudillos' }], 2),
        say(ANGULO, '—Nadie dispara esta noche. A la guardia le hablo yo: llevadme junto a ellos.'),
        say('Junta del Cusco', 'Dos rondas siguen fieles a la Audiencia. Se ven sus hogueras: no os acerquéis.', 6),
        ...GUARDS.map((g) => open(g.id)),
        open('bonus_ronda'),
      ],
    },
    ...GUARDS.map((g): TriggerDef => ({
      id: `t_${g.tag}`,
      condition: done(g.id),
      effects: [
        gone(1, g.tag),
        join(
          g.place,
          [
            { kind: UnitKind.SOLDIER, count: g.men },
            { kind: UnitKind.MUSKETEER, count: g.muskets },
          ],
          3,
        ),
        say(g.speaker, g.text, 6),
      ],
    })),
    // The patrol cries out once, whichever corner sees them.
    ...RONDAS.map((p, i): TriggerDef => ({
      id: `t_ronda_${i}`,
      condition: { type: 'enemy_in_area', owner: 0, pos: at(p), radius: RONDA_SEES },
      requiresAll: ['a1_presos'],
      unlessAny: ['bonus_ronda', 'a1_presidente', 'a1_regente'],
      effects: [
        close('bonus_ronda', 'fail'),
        gone(1, 'ronda'),
        say('Ronda', '—¡Alto! ¿Quién vive? ¡Avisad a la Audiencia!', 5),
      ],
    })),
    {
      id: 't_casas',
      condition: done('a1_cuartel'),
      requiresAll: ['a1_plaza', 'a1_caja'],
      effects: [
        say(ANGULO, '—La tropa es nuestra. Quedan dos camas por despertar: la del presidente Concha y la del regente.'),
        open('a1_presidente'),
        open('a1_regente'),
      ],
    },
    {
      id: 't_presidente',
      condition: done('a1_presidente'),
      effects: [say('Martín de Concha', '—¿Con mi propia guardia? Está bien. Que nadie toque a mi familia.', 6)],
    },
    {
      id: 't_regente',
      condition: done('a1_regente'),
      effects: [say('Manuel Pardo', '—Esto lo sabrá el virrey antes de un mes.', 5)],
    },
    {
      id: 't_amanece',
      condition: done('a1_presidente'),
      requiresAll: ['a1_regente'],
      effects: [
        { type: 'environment', event: 'dawn' },
        say(ANGULO, '—Ni un muerto. Al Cabildo: que el Cusco sepa quién lo gobierna desde hoy.', 7),
        open('a1_cabildo'),
      ],
    },
    {
      // Still at its fires, so nobody woke it.
      id: 't_ronda_dormida',
      condition: { type: 'unit_near', entityTag: 'ronda', pos: at(RONDAS[0]), radius: 8 },
      requiresAll: ['a1_presidente', 'a1_regente'],
      effects: [close('bonus_ronda')],
    },
    {
      id: 't_ronda_se_suma',
      condition: done('bonus_ronda'),
      effects: [
        gone(1, 'ronda'),
        join(at(RONDAS[0]), [{ kind: UnitKind.MUSKETEER, count: 6 }], 3),
        say('Ronda', '—Hemos visto la plaza al salir el sol. Si toda la tropa está con vosotros, nosotros también.', 7),
      ],
    },
    // --- Act II ---
    {
      id: 't_acto2',
      condition: done('a1_cabildo'),
      effects: [
        { type: 'environment', event: 'daylight' },
        { type: 'site_phase', phase: 'fundicion_obras' },
        {
          type: 'act',
          kicker: 'Acto II · Agosto de 1814',
          title: 'Tres columnas',
          image: 'media/junta/intro-columnas.webp',
          text: 'Se forma la Junta y José Angulo es nombrado capitán general. Se le une Mateo Pumacahua, cacique de Chinchero, que en 1781 había combatido contra Túpac Amaru. Hay miles de voluntarios y unos cientos de fusiles.',
        },
        join(at(P.base, 12, -8), [{ kind: UnitKind.CAVALRY, count: 1, tag: 'pumacahua' }], 1),
        { type: 'resources', amount: { food: 80, wood: 40 } },
        { type: 'explore', pos: at(P.chinchero), radius: 16 },
        { type: 'explore', pos: at(JUNTA_FUNDICION), radius: 16 },
        { type: 'camera', pos: at(P.base, 14, 2), seconds: 2.5 },
        say(
          PUMACAHUA,
          '—He servido al rey toda mi vida y sé cómo pelea su tropa. En Chinchero tengo gente: iré yo.',
          9,
        ),
        say(ANGULO, '—Un inglés, George, dice que sabe fundir cañones. Dadle leña y brazos.', 7),
        open('a2_chinchero'),
        open('a2_lena'),
      ],
    },
    {
      id: 't_chinchero',
      condition: done('a2_chinchero'),
      effects: [
        join(at(P.chinchero, 4, 8), [
          { kind: UnitKind.SOLDIER, count: 14 },
          { kind: UnitKind.PATRIOTA_MONTONERA, count: 3 },
        ]),
        say('Comuneros de Chinchero', '—Lanza, honda y macana, don Mateo. Fusiles no tenemos.', 6),
      ],
    },
    {
      id: 't_lena',
      condition: done('a2_lena'),
      effects: [say('George', '—Leña hay. Ahora los hornos, y que nadie deje apagar el fuego.', 5), open('a2_fundir')],
    },
    {
      id: 't_fundicion',
      condition: done('a2_fundir'),
      effects: [
        { type: 'site_phase', phase: 'fundicion' },
        join(at(JUNTA_FUNDICION_YARD, 0, 5), [{ kind: UnitKind.ARTILLERY, count: 1 }], 2),
        say(ANGULO, '—El primero ya está. Los demás os alcanzarán en el camino cuando se enfríen.', 6),
      ],
    },
    {
      id: 't_reparto',
      condition: done('a2_fundir'),
      requiresAll: ['a2_chinchero'],
      effects: [
        gone(0, 'caudillos'),
        join(at(JUNTA_CUARTEL_GATE, -30, 4), [
          { kind: UnitKind.CAVALRY, count: 2, tag: 'columna_huamanga' },
          { kind: UnitKind.SOLDIER, count: 9, tag: 'columna_huamanga' },
        ]),
        join(at(JUNTA_CUARTEL_GATE, 30, 4), [
          { kind: UnitKind.CAVALRY, count: 1, tag: 'columna_la_paz' },
          { kind: UnitKind.SOLDIER, count: 9, tag: 'columna_la_paz' },
        ]),
        { type: 'camera', pos: at(JUNTA_CUARTEL_GATE, 0, 4), seconds: 2.5 },
        say(
          ANGULO,
          '—Béjar y Hurtado van a Huamanga. Pinelo y el cura Muñecas, a Puno y La Paz. Pumacahua y mi hermano Vicente, a Arequipa.',
          9,
        ),
        say(PUMACAHUA, '—Quedan diez fusiles buenos sin dueño. No alcanzan para todos: decidid.', 7),
        open('a2_con_pumacahua'),
        open('a2_a_la_paz'),
      ],
    },
    {
      id: 't_con_pumacahua',
      condition: done('a2_con_pumacahua'),
      unlessAny: ['a2_a_la_paz'],
      effects: [
        close('a2_a_la_paz', 'fail'),
        join(at(JUNTA_CUARTEL_GATE, -14, -4), [{ kind: UnitKind.MUSKETEER, count: 10 }]),
        say(PUMACAHUA, '—Con esto Arequipa no nos cierra la puerta.', 5),
        open('a2_salen'),
      ],
    },
    {
      id: 't_a_la_paz',
      condition: done('a2_a_la_paz'),
      unlessAny: ['a2_con_pumacahua'],
      effects: [
        close('a2_con_pumacahua', 'fail'),
        join(at(JUNTA_CUARTEL_GATE, 30, 9), [{ kind: UnitKind.MUSKETEER, count: 10, tag: 'columna_la_paz' }]),
        say('Ildefonso Muñecas', '—En La Paz hay gente esperando esto. Si nos va mal, os buscaremos en Arequipa.', 7),
        open('a2_salen'),
      ],
    },
    {
      id: 't_salen',
      condition: opened('a2_salen'),
      effects: [walk(0, 'columna_huamanga', at(P.huamanga, 3, 0)), walk(0, 'columna_la_paz', at(P.laPaz))],
    },
    // --- Act III ---
    {
      id: 't_acto3',
      condition: done('a2_salen'),
      effects: [
        { type: 'rest' },
        {
          type: 'act',
          kicker: 'Acto III · Noviembre de 1814',
          title: 'La Apacheta',
          image: 'media/junta/intro-apacheta.webp',
          text: 'La columna de La Paz ha tomado la ciudad y la ha perdido en Chacaltaya. Pumacahua y Vicente Angulo llegan a las alturas de Arequipa con cinco mil hombres y quinientos fusiles. En el camino se les une el poeta Mariano Melgar.',
        },
        join(at(P.abra, -62, -14), [
          { kind: UnitKind.MUSKETEER, count: 1, tag: 'melgar' },
          { kind: UnitKind.SOLDIER, count: 6 },
        ]),
        { type: 'explore', pos: at(P.abra, -58, 0), radius: 22 },
        say(
          MELGAR,
          '—En Arequipa han sacado a los peones de las haciendas para hacerlos soldados. No quieren estar ahí.',
          8,
        ),
        open('a3_marcha'),
      ],
    },
    {
      id: 't_huamanga_fuera',
      condition: { type: 'unit_near', entityTag: 'columna_huamanga', pos: at(P.huamanga, 3, 0), radius: 7 },
      effects: [gone(0, 'columna_huamanga')],
    },
    {
      id: 't_la_paz_fuera',
      condition: { type: 'unit_near', entityTag: 'columna_la_paz', pos: at(P.laPaz), radius: 7 },
      effects: [gone(0, 'columna_la_paz')],
    },
    {
      id: 't_apacheta',
      condition: done('a3_marcha'),
      effects: [
        { type: 'explore', pos: at(JUNTA_APACHETA, 0, 10), radius: 36 },
        column(at(JUNTA_APACHETA, -18, 34), at(JUNTA_APACHETA, 0, -6), [
          { kind: UnitKind.SOLDIER, count: 20, tag: 'milicia' },
          { kind: UnitKind.MUSKETEER, count: 6, tag: 'milicia' },
        ]),
        post(at(JUNTA_APACHETA, -20, 30), [
          { kind: UnitKind.CAVALRY, count: 1, tag: 'picoaga' },
          { kind: UnitKind.REALISTA_DRAGON, count: 3, tag: 'escolta' },
        ]),
        post(at(JUNTA_APACHETA, 2, 36), [{ kind: UnitKind.CAVALRY, count: 1, tag: 'moscoso' }]),
        post(at(JUNTA_APACHETA, -26, 38), [{ kind: UnitKind.CAVALRY, count: 1, tag: 'tristan' }]),
        say(PUMACAHUA, '—Podían esperarnos tras las tapias y han salido al llano. Dejad que se acerquen.', 7),
        open('a3_milicia'),
        open('a3_picoaga'),
        open('a3_moscoso'),
      ],
    },
    {
      id: 't_desbandada',
      condition: done('a3_milicia'),
      effects: [
        walk(1, 'tristan', at(P.arequipa), 6),
        walk(1, 'moscoso', at(P.arequipa, 14, -10), 2.2),
        say(MELGAR, '—¡Tiran las armas y corren! ¡Los jefes escapan hacia Arequipa: que los corten los jinetes!', 7),
      ],
    },
    {
      id: 't_tristan',
      condition: { type: 'unit_near', entityTag: 'tristan', pos: at(P.arequipa), radius: 8 },
      effects: [gone(1, 'tristan')],
    },
    {
      id: 't_prisioneros',
      condition: done('a3_moscoso'),
      requiresAll: ['a3_picoaga', 'a3_milicia'],
      effects: [
        say(PUMACAHUA, '—Vivos los dos. Picoaga peleó conmigo tantos años que me conoce la voz.', 7),
        say(
          'Junta del Cusco',
          'Arequipa abre sus puertas el 10 de noviembre y su Cabildo reconoce a la Junta. Veinte días después hay que dejarla: Ramírez baja del Alto Perú.',
          9,
        ),
        open('a4_llano'),
      ],
    },
    // --- Act IV ---
    {
      id: 't_acto4',
      condition: opened('a4_llano'),
      effects: [
        gone(1, 'picoaga'),
        gone(1, 'moscoso'),
        gone(1, 'escolta'),
        gone(1, 'milicia'),
        gone(1, 'tristan'),
        gone(0, 'columna_huamanga'),
        gone(0, 'columna_la_paz'),
        gone(0, 'jose_angulo'),
        { type: 'rest' },
        { type: 'environment', event: 'wet_season' },
        {
          type: 'act',
          kicker: 'Acto IV · Marzo de 1815',
          title: 'La carrera de los ríos',
          pause: true,
          image: 'media/junta/intro-rios.webp',
          text: 'Picoaga y Moscoso, prisioneros, han sido fusilados por los rebeldes. La columna de Huamanga ha sido vencida en Matará. Ramírez persigue a Pumacahua por el altiplano con mil doscientos veteranos, muchos de ellos cusqueños. Es tiempo de lluvias: los dos ejércitos marchan a la vista, con los ríos crecidos en medio.',
        },
        post(
          FAR.campamento,
          [
            { kind: UnitKind.CAVALRY, count: 1, tag: 'ramirez_orozco' },
            { kind: UnitKind.SOLDIER, count: 12, tag: 'ramirez' },
            { kind: UnitKind.MUSKETEER, count: 6, tag: 'ramirez' },
          ],
          6,
        ),
        join(at(P.abra, 12, 2), [{ kind: UnitKind.ARTILLERY, count: 3, tag: 'vivorones' }], 4),
        { type: 'explore', pos: at(P.abra, 10, 0), radius: 22 },
        { type: 'explore', pos: at(JUNTA_UMACHIRI), radius: 26 },
        { type: 'camera', pos: at(P.abra), seconds: 3 },
        say(MELGAR, '—Le escribimos el 28 de febrero para no derramar más sangre. Ha contestado marchando.', 7),
        say(
          PUMACAHUA,
          '—Él quiere pasar y nosotros no lo dejaremos. Los cañones nuevos esperan al otro lado del abra.',
          7,
        ),
      ],
    },
    {
      id: 't_vuelven',
      condition: opened('a4_llano'),
      unlessAny: ['a2_con_pumacahua'],
      effects: [
        join(at(P.abra, 0, -6), [
          { kind: UnitKind.SOLDIER, count: 12 },
          { kind: UnitKind.MUSKETEER, count: 6 },
        ]),
        say('Fugitivos de Chacaltaya', '—Venimos de La Paz. Somos los que quedamos, y traemos los fusiles.', 6),
      ],
    },
    {
      // By his own clock: whoever has not come down to the ford by then finds him already trying it.
      id: 't_llalli',
      condition: over('a4_llano'),
      effects: [
        walk(1, 'ramirez', FAR.llalli, 3),
        probe(FAR.campamento, at(LLANO), 6, 5),
        say(PUMACAHUA, '—¡Cazadores! Prueban el vado. ¡Que no pongan pie en esta orilla!', 6),
        open('a4_llalli'),
      ],
    },
    {
      id: 't_rio_arriba',
      condition: done('a4_llalli'),
      effects: [
        walk(1, 'ramirez', FAR.pantanos, 2),
        { type: 'explore', pos: at(P.pantanos), radius: 22 },
        { type: 'explore', pos: at(P.loma), radius: 16 },
        say(
          MELGAR,
          '—Se va río arriba. Para seguirnos tiene que meterse en los pantanos: desde la loma los tengo a tiro.',
        ),
        say(PUMACAHUA, '—Una guardia se queda aquí. Los demás, al vado siguiente antes que él.', 7),
        open('a4_guardia'),
        open('a4_tanteo'),
        open('a4_balsas'),
        open('a4_canones'),
        open('a4_adelanto'),
      ],
    },
    {
      id: 't_balsas',
      condition: opened('a4_balsas'),
      effects: [
        { type: 'explore', pos: at(BALSAS[1]), radius: 14 },
        say('Exploradores', '—Aguas abajo están armando balsas. Los cañones llegan de sobra desde esta orilla.', 7),
      ],
    },
    {
      id: 't_balsas_rotas',
      condition: done('a4_balsas'),
      effects: [
        ...BALSAS.map((b): TriggerEffect => ({ type: 'strike', pos: at(b), radius: 3, damage: 0, miss: true })),
        say(MELGAR, '—¡Deshechas! Tendrá que seguir a pie, río arriba.', 5),
      ],
    },
    {
      id: 't_otra_vez',
      condition: done('a4_tanteo'),
      effects: [probe(FAR.campamento, at(LLANO), 2, 3)],
    },
    {
      id: 't_atascados',
      condition: { type: 'unit_near', entityTag: 'ramirez', pos: FAR.pantanos, radius: 12 },
      requiresAll: ['a4_llalli'],
      effects: [open('a4_pantanos')],
    },
    ...MARSH_SHOTS.map((spot, i): TriggerDef => ({
      id: `t_bala_${i}`,
      condition: done('a4_canones'),
      unlessAny: ['a4_pantanos'],
      repeat: true,
      cooldown: 3 + i * 1.5,
      maxFires: 5,
      effects: [{ type: 'strike', pos: at(spot), radius: 4, damage: 0, miss: true }],
    })),
    {
      id: 't_canonazos',
      condition: done('a4_canones'),
      effects: [say(MELGAR, '—¡Fuego! Con el barro a la cintura no pueden ni formar.', 5)],
    },
    {
      id: 't_salen_del_barro',
      condition: done('a4_pantanos'),
      effects: [
        close('a4_canones', 'fail'),
        walk(1, 'ramirez', FAR.umachiri, 2.4),
        say('Exploradores', '—¡Salen de los pantanos! ¡Van al vado del Umachiri!', 5),
      ],
    },
    {
      id: 't_umachiri',
      condition: { type: 'unit_near', entityTag: 'ramirez', pos: FAR.umachiri, radius: 9 },
      requiresAll: ['a4_pantanos'],
      effects: [probe(FAR.umachiri, NEAR.umachiri, 6, 7), open('a4_umachiri')],
    },
    {
      // He gives the ford up only once he has come to it and been turned back.
      id: 't_cabeceras',
      condition: { type: 'unit_near', entityTag: 'ramirez', pos: FAR.umachiri, radius: 9 },
      requiresAll: ['a4_umachiri', 'a4_adelanto'],
      effects: [
        walk(1, 'ramirez', FAR.cabeceras, 2.4),
        { type: 'explore', pos: NEAR.cabeceras, radius: 18 },
        say(PUMACAHUA, '—Tampoco por aquí. Buscará donde el río es niño: a las cabeceras.', 6),
        open('a4_cabeceras'),
      ],
    },
    {
      id: 't_cabeceras_prueba',
      condition: { type: 'unit_near', entityTag: 'ramirez', pos: FAR.cabeceras, radius: 9 },
      requiresAll: ['a4_umachiri'],
      effects: [probe(FAR.cabeceras, NEAR.cabeceras, 4, 5, 4)],
    },
    // A ford nobody closed is a ford he is over, and the rest of the race is run.
    ...FORDS.map((id): TriggerDef => ({
      id: `t_vado_perdido_${id}`,
      condition: { type: 'objective', objectiveId: id, state: 'failed' },
      unlessAny: ['a4_pasa'],
      effects: [open('a4_pasa')],
    })),
    {
      id: 't_pasa',
      condition: opened('a4_pasa'),
      effects: [
        ...[...FORDS, 'a4_adelanto', 'a4_canones', 'a4_balsas'].map((id) => close(id, 'fail')),
        say('Exploradores', '—¡Ha pasado el río! ¡Ramírez está de este lado con toda su gente!', 5),
      ],
    },
    // --- Act V ---
    ...(
      [
        ['t_acto5', done('a4_cabeceras'), ['a4_guardia'], ['a4_pasa']],
        ['t_acto5_pasa', done('a4_pasa'), [], []],
      ] as const
    ).map(([id, condition, requiresAll, unlessAny]): TriggerDef => ({
      id,
      condition,
      requiresAll: [...requiresAll],
      unlessAny: [...unlessAny],
      effects: [
        close('a4_canones', 'fail'),
        close('a4_balsas', 'fail'),
        gone(1, 'ramirez'),
        gone(1, 'ramirez_orozco'),
        gone(1, 'cazadores'),
        { type: 'rest' },
        {
          type: 'act',
          kicker: 'Acto V · 11 de marzo de 1815',
          title: 'Umachiri',
          image: 'media/junta/intro-umachiri.webp',
          text: 'De noche, Ramírez ha encontrado paso y desalojado al piquete del Umachiri. Al amanecer está entre los peñascos, al sur del Llalli, con aire de no atreverse. La Junta forma en la otra ribera: miles de hombres, pocos fusiles.',
        },
        post(
          FAR.campamento,
          [
            { kind: UnitKind.CAVALRY, count: 1, tag: 'ramirez_orozco' },
            { kind: UnitKind.SOLDIER, count: 8, tag: 'ramirez' },
          ],
          6,
        ),
        join(at(P.cerros, 14, 10), [{ kind: UnitKind.SOLDIER, count: 12 }]),
        join(at(P.cerros, 24, 6), [{ kind: UnitKind.PATRIOTA_MONTONERA, count: 8, tag: 'jinetes' }]),
        { type: 'camera', pos: at(JUNTA_UMACHIRI), seconds: 3 },
        say(PUMACAHUA, '—Quiere que crucemos nosotros. No le demos ese gusto: aquí, en línea, con el río delante.', 8),
        open('a5_formar'),
      ],
    })),
    {
      // He does not wait for a line that never forms.
      id: 't_sin_formar',
      condition: { type: 'objective', objectiveId: 'a5_formar', state: 'failed' },
      effects: [
        say('Exploradores', '—¡Ya bajan al agua, y aquí no hay línea que los pare!', 5),
        close('a5_flancos', 'fail'),
        close('a5_cubrir'),
      ],
    },
    {
      id: 't_caballeria',
      condition: done('a5_formar'),
      effects: [
        say(
          'Vicente Angulo',
          '—La caballería puede amenazarle los costados, o esperar detrás por si esto sale mal.',
          7,
        ),
        open('a5_flancos'),
        open('a5_cubrir'),
        open('a5_decidir'),
      ],
    },
    {
      id: 't_sin_decidir',
      condition: done('a5_decidir'),
      unlessAny: ['a5_flancos', 'a5_cubrir'],
      effects: [close('a5_flancos', 'fail'), close('a5_cubrir')],
    },
    {
      id: 't_flancos',
      condition: done('a5_flancos'),
      unlessAny: ['a5_cubrir'],
      effects: [
        close('a5_cubrir', 'fail'),
        walk(0, 'jinetes', at(P.vadoLlalli, 0, 14), 6),
        say('Jinetes de la Junta', '—¡A los flancos! ¡Que miren a los lados y no al río!', 5),
        crossing(14, 6),
        open('a5_linea'),
      ],
    },
    {
      id: 't_jinetes_lejos',
      condition: { type: 'unit_near', entityTag: 'jinetes', pos: at(P.vadoLlalli, 0, 14), radius: 7 },
      unlessAny: ['a5_cubrir'],
      effects: [gone(0, 'jinetes')],
    },
    {
      id: 't_cubrir',
      condition: done('a5_cubrir'),
      unlessAny: ['a5_flancos'],
      effects: [
        close('a5_flancos', 'fail'),
        say(PUMACAHUA, '—Los jinetes, conmigo. Alguien tendrá que volver a casa.', 5),
        crossing(22, 9),
        open('a5_linea'),
      ],
    },
    {
      id: 't_cruzan',
      condition: opened('a5_linea'),
      effects: [
        say(MELGAR, '—¡Cruzan casi desnudos, con la cartuchera en la cabeza! ¡A los cañones!', 6),
        open('a5_apuro'),
      ],
    },
    // The second line is the one Ramírez kept, unless the guns caught it in the marsh.
    {
      id: 't_segunda',
      condition: opened('a5_linea'),
      repeat: true,
      cooldown: 14,
      maxFires: 2,
      unlessAny: ['a5_linea'],
      requiresAll: ['a5_formar'],
      effects: [crossing(10, 5)],
    },
    {
      id: 't_segunda_entera',
      condition: opened('a5_linea'),
      unlessAny: ['a4_canones'],
      effects: [crossing(8, 4)],
    },
    {
      // Those he brought over the ford that was left open.
      id: 't_segunda_vado',
      condition: opened('a5_linea'),
      requiresAll: ['a4_pasa'],
      effects: [crossing(8, 4)],
    },
    {
      id: 't_linea_rota',
      condition: over('a5_linea'),
      effects: [
        { type: 'desert', count: 8, pos: at(P.cerros, 0, -26), as: 'dispersos' },
        gone(0, 'melgar'),
        say('Milicianos', '—¡Se rompe la línea! ¡A los cerros, a los cerros!', 5),
        say(MELGAR, '—Id. Yo me quedo con las piezas hasta la última carga.', 6),
        crossing(12, 6),
        open('a5_cerros'),
      ],
    },
    {
      id: 't_apuro',
      condition: done('a5_apuro'),
      effects: [
        say('Vicente Angulo', '—¡Ya pisan la orilla! ¡Los cañones al agua antes que en sus manos!', 6),
        open('bonus_rio'),
      ],
    },
    {
      id: 't_rio_canones',
      condition: done('bonus_rio'),
      effects: [
        gone(0, 'vivorones'),
        { type: 'strike', pos: at(P.vadoLlalli, 18, -7), radius: 3, damage: 0, miss: true },
        say('Artilleros', '—¡Al agua con ellos! Ramírez no los tendrá.', 5),
      ],
    },
    {
      id: 't_rio_perdidos',
      condition: { type: 'entity_dead', entityTag: 'vivorones' },
      requiresAll: ['a5_apuro'],
      unlessAny: ['bonus_rio'],
      effects: [close('bonus_rio', 'fail')],
    },
    {
      id: 't_contraataque',
      condition: opened('a5_cerros'),
      repeat: true,
      cooldown: 26,
      maxFires: 5,
      requiresAll: ['a5_linea'],
      unlessAny: ['a5_cerros'],
      effects: [
        column(at(LLANO, 0, -4), at(P.cerros), [
          { kind: UnitKind.SOLDIER, count: 7, tag: 'infanteria_real' },
          { kind: UnitKind.MUSKETEER, count: 3, tag: 'infanteria_real' },
        ]),
      ],
    },
    {
      id: 't_noche_umachiri',
      condition: done('a5_cerros'),
      effects: [
        close('bonus_rio', 'fail'),
        { type: 'environment', event: 'nightfall' },
        walk(1, 'infanteria_real', at(LLANO)),
        gone(0, 'dispersos'),
        join(at(P.cerros, 0, -22), [{ kind: UnitKind.SOLDIER, count: 8 }]),
        say(PUMACAHUA, '—Han parado: la noche es nuestra. Al camino de Sicuani, y no miréis atrás.', 7),
        open('a5_salvar'),
        open('bonus_muchos'),
      ],
    },
    {
      id: 't_final',
      condition: done('a5_salvar'),
      effects: [
        say(
          PUMACAHUA,
          '—Los que han salido, que vuelvan a sus pueblos y callen. Los del Cusco preguntarán: contadles que estuvimos.',
          9,
        ),
      ],
    },
  ],
};
