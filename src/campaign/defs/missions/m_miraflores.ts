import { Era, CivId, HistoricalPeriod, UnitKind } from '../../../core/types';
import { MIRAFLORES_HEIGHTFIELD } from '../../../model/defs/mirafloresHeightmap';
import {
  MIRAFLORES_FAR_REDOUBTS,
  MIRAFLORES_OLIVES,
  MIRAFLORES_PLACES,
  MIRAFLORES_PLOTS,
  MIRAFLORES_RAILWAY,
  MIRAFLORES_REDOUBTS,
  MIRAFLORES_SHIPS,
  MIRAFLORES_SIZE,
  MIRAFLORES_VILLAGE,
} from '../../../model/defs/mirafloresValley';
import { MIRAFLORES_EARTHWORKS, MIRAFLORES_FRONT, MIRAFLORES_REDOUBT_YARD } from '../../../model/defs/mirafloresWorks';
import type { MissionDef, MissionPoint, ObjectiveDef, TriggerDef, TriggerEffect } from '../../types';

// Los reductos in five acts. Documented: the Reserve marching out of Lima on 25 December, the ditches and sandbags
// raised by people of every trade, the olives cut down before redoubt 2, the men who came back from San Juan,
// the truce and the unanswered message to Piérola, the two counter-attacks, the reserve that never came, the wrong
// cartridges, the redoubts falling one after another, and the flag of Battalion 4 reaching Lima. The game's own: every
// figure of the ammunition and who is given it, the whole line stripping the fallen, which works are finished in time
// and what each one is worth, redoubt 2 closed during the truce if it was not before, the choice after the second charge, and how many are saved
// (docs/historia/campanas/miraflores.md). Nobody knows who fired first, and the mission does not say.
type Place = { readonly x: number; readonly z: number };
type Troops = { kind: UnitKind; count: number; tag?: string }[];
const at = (p: Place, dx = 0, dz = 0): MissionPoint => ({ dx: p.x + dx, dz: p.z + dz });
const norm = (p: Place) => ({ x: p.x / MIRAFLORES_SIZE, z: p.z / MIRAFLORES_SIZE });
const P = MIRAFLORES_PLACES;
const [R1, R2, R3] = MIRAFLORES_REDOUBTS;

const CACERES = 'Andrés A. Cáceres';
const RIBEYRO = 'Ramón Ribeyro';
const RESERVA = 'Reservistas';

const { CHILE_INFANTE, ARTILLERY, CAVALRY, REPUBLICA_DEFENSOR, RIFLEMAN, WORKER } = UnitKind;

const say = (speaker: string, text: string, duration = 7): TriggerEffect => ({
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
/** A beat of the script, not a goal: it opens without a word. */
const beat = (objectiveId: string): TriggerEffect => ({ type: 'objective', objectiveId, state: 'activate' });
const close = (objectiveId: string, state: 'complete' | 'fail' = 'complete'): TriggerEffect => ({
  type: 'objective',
  objectiveId,
  state,
});
const walk = (owner: 0 | 1, entityTag: string, pos: MissionPoint, rout = false): TriggerEffect => ({
  type: 'withdraw',
  owner,
  entityTag,
  pos,
  ...(rout ? { rout } : {}),
});
const gone = (owner: 0 | 1, entityTag: string): TriggerEffect => ({
  type: 'withdraw',
  owner,
  entityTag,
  pos: at(P.lima),
  disband: true,
});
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
});
/** A ship fires (the smoke at her side) and her shell falls on the plain, hurting no one. */
const broadside = (ship: number, dx: number, dz: number): TriggerEffect[] => [
  { type: 'strike', pos: at(MIRAFLORES_SHIPS[ship]!, 4), radius: 1, damage: 0, miss: true },
  { type: 'strike', pos: at(R1, dx, dz), radius: 3, damage: 0, miss: true },
];
/** A shell that falls among the men on the line. */
const shell = (p: Place, dx: number, dz: number, damage = 10): TriggerEffect => ({
  type: 'strike',
  pos: at(p, dx, dz),
  radius: 4,
  damage,
  owner: 0,
});

const wait = (id: string, time: number, title: string, countdown = false): ObjectiveDef => ({
  id,
  kind: 'wait',
  time,
  optional: true,
  hidden: true,
  ...(countdown ? { countdown } : {}),
  title,
});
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

/** The dispersed men of San Juan, and where each group is found. */
const STRAYS = [
  { id: 'a2_quebrada', tag: 'dispersos_mar', place: P.quebrada, count: 9 },
  { id: 'a2_lecho', tag: 'dispersos_vias', place: P.lecho, count: 9 },
  { id: 'bonus_barranco', tag: 'dispersos_barranco', place: { x: P.barranco.x, z: P.barranco.z - 12 }, count: 6 },
] as const;

/** The works of December: what is not finished when the men of San Juan arrive stays undone. */
const WORKS = ['a1_sacos_mar', 'a1_sacos_vias', 'a1_reducto', 'a1_olivar'] as const;
/** Where the last gun waits for someone to haul it to the line. */
const ANDEN = { x: 168, z: 116 } as const;
/** The gap the railway leaves in the line. */
const RIELES = { x: 164, z: 158 } as const;

/** The sally gate at Cáceres' post, the ground Lagos halts on, and the bed he falls back to. */
const PORTILLO = { x: P.tapiasMar.x, z: 184 } as const;
const VIAS = { x: 163, z: 188 } as const;
const LECHO = { x: 142, z: 234 } as const;
const PIEZAS = { x: 146, z: 254 } as const;

/** How each redoubt goes in Act IV: seconds after the cartridges run out. */
const FALLS = [
  { redoubt: R1, wait: 'a4_cae_1', time: 42, title: 'Acto IV · El reducto 1 no puede más' },
  { redoubt: R2, wait: 'a4_cae_2', time: 72, title: 'Acto IV · El reducto 2 no puede más' },
  { redoubt: R3, wait: 'a4_cae_3', time: 94, title: 'Acto IV · El reducto 3 no puede más' },
] as const;

export const mMiraflores: MissionDef = {
  id: 'm_miraflores',
  commanders: ['caceres'],
  title: 'Los reductos',
  subtitle: 'Miraflores · diciembre de 1880 y enero de 1881',
  history:
    'El 25 de diciembre de 1880 la Reserva de Lima ocupa los reductos de Miraflores, la última línea antes de la capital, y los vecinos con picos y lampas ayudan a cavarla. El 13 de enero el ejército es deshecho en San Juan y Chorrillos, y los que vuelven se suman a ellos.\n' +
    'El 15, en plena tregua, se rompe el fuego. La línea resiste varias horas, contraataca dos veces y cae sin cartuchos ni refuerzos. La misión se gana sacando de allí a Cáceres y a parte de su gente; la batalla se pierde, como se perdió.',
  victory:
    'Unos cuantos llegan de noche a Lima. Ribeyro contó que entró en la Plaza de Armas pasadas las ocho, con unos sesenta hombres y la bandera de su batallón. Miraflores arde. El ejército chileno ocupa la capital el 17 de enero. Cáceres, herido, se esconde en el convento de San Pedro y en abril sale hacia la sierra, donde empezará la Breña.',
  defeat: 'Nadie queda para sostener la línea ni para volver a Lima. La capital está abierta.',
  outcome: 'retirada',
  period: HistoricalPeriod.REPUBLIC,
  periodNote: 'La misión va del 25 de diciembre de 1880 al 15 de enero de 1881',
  narrator: 'Defensa de Lima',
  playerCiv: CivId.REPUBLIC,
  enemyCiv: CivId.CHILE,
  playerName: 'Perú',
  enemyName: 'Chile',
  region: 'central_coast',
  map: { seed: 1881, type: 'coast', size: MIRAFLORES_SIZE },
  layout: {
    labels: [
      { text: 'Miraflores', ...norm(MIRAFLORES_VILLAGE), kind: 'settlement' },
      { text: 'Estación', ...norm(P.estacion), kind: 'region' },
      { text: 'Barranco', ...norm({ x: 104, z: 290 }), kind: 'settlement' },
      { text: 'Reducto 1', ...norm(R1), kind: 'region' },
      { text: 'Reducto 2', ...norm(R2), kind: 'region' },
      { text: 'Reducto 3', ...norm(R3), kind: 'region' },
      { text: 'Quebrada de Armendáriz', ...norm({ x: 78, z: 228 }), kind: 'region' },
      { text: 'Cauce seco del Surco', ...norm({ x: 236, z: 232 }), kind: 'region' },
      { text: 'Océano Pacífico', x: 0.05, z: 0.35, kind: 'water' },
      { text: 'Camino de Lima', ...norm(P.lima), kind: 'region' },
    ],
    base: norm(P.puesto),
    opening: norm({ x: 130, z: 158 }),
    departure: norm(P.lima),
    enemyBase: norm(P.lagos),
    discoveries: [{ heritageId: 'miraflores_reducto', initial: true }],
    terrain: { flats: [{ name: 'Línea de Miraflores', x: 0.44, z: 0.52, rx: 0.24, rz: 0.04 }] },
    site: {
      id: 'miraflores_site',
      y: 8.43,
      heightField: MIRAFLORES_HEIGHTFIELD,
      phase: 'linea',
      focus: norm(R2),
      // The line's field of fire, the bed of the ravine and the beach grow nothing.
      treeless: [
        { x: 0.5, z: 0.63, rx: 0.5, rz: 0.15 },
        { x: 0.07, z: 0.5, rx: 0.1, rz: 0.5 },
      ],
      keepout: [
        { ...norm(MIRAFLORES_VILLAGE), rx: 0.12, rz: 0.09 },
        { x: 0.5, z: 0.52, rx: 0.5, rz: 0.07 },
        { x: 0.5, z: 0.72, rx: 0.36, rz: 0.13 },
        { ...norm({ x: 104, z: 290 }), rx: 0.13, rz: 0.09 },
        { ...norm(P.estacion), rx: 0.06, rz: 0.06 },
        { ...norm(P.lima), rx: 0.06, rz: 0.06 },
        { ...norm(P.ate), rx: 0.05, rz: 0.05 },
      ],
    },
    // Willows and molles along the ditches of the farms.
    groves: [
      { x: 0.2, z: 0.36, rx: 0.05, rz: 0.03, count: 9 },
      { x: 0.42, z: 0.2, rx: 0.03, rz: 0.07, count: 12 },
      { x: 0.6, z: 0.36, rx: 0.13, rz: 0.012, count: 14 },
      { x: 0.76, z: 0.2, rx: 0.02, rz: 0.13, count: 18 },
      { x: 0.62, z: 0.07, rx: 0.2, rz: 0.03, count: 18 },
      { x: 0.93, z: 0.3, rx: 0.04, rz: 0.1, count: 16 },
      { x: 0.6, z: 0.88, rx: 0.02, rz: 0.08, count: 10 },
      { x: 0.8, z: 0.8, rx: 0.12, rz: 0.012, count: 12 },
    ],
    roads: [
      { from: at(P.lima), to: at(P.schell, 12, 2), width: 4 },
      { from: at(P.schell, 12, 2), to: at(MIRAFLORES_VILLAGE, 4, 2), width: 3 },
      { from: at(P.schell, 12, 2), to: at(P.puesto, 4, 2), width: 4 },
      { from: at(P.puesto, 4, 2), to: at(PORTILLO), width: 3 },
      { from: at(P.puesto, 4, 2), to: at(R2, -4, -16), width: 3 },
      { from: at(R2, -4, -16), to: at(R3, 0, -14), width: 3 },
      { from: at(R3, 0, -14), to: at(P.ate), width: 3 },
      { from: at(PORTILLO), to: at({ x: 112, z: 270 }), width: 3 },
    ],
  },
  mapOverrides: {
    resources: { tree: 0, mine: 0, well: 0, berry: 0, hunt: 0, fishing: 0, scatter: 60 },
    culturalLandscape: null,
    vegetation: { density: 0.14, coverStyle: 'caral', variants: { sauce: 0.5, molle: 0.5, algarrobo: 0, pacay: 0 } },
  },
  atmosphere: {
    fogDensity: 0.0012,
    sunWarmth: 1.02,
    skyTint: '#deddd2',
    naturalLight: { bounce: '#a09474', ground: { trodden: '#968462', tilled: '#6f5c42' } },
  },
  timeOfDay: 'noon',
  startingEra: Era.REPUBLIC,
  unitSpeedScale: 0.75,
  startingResources: { food: 0, wood: 0, silver: 1500, stone: 0 },
  start: {
    playerBase: false,
    enemyBase: false,
    enemyOpeningUnits: false,
    units: [
      ...[R1, R2, R3].flatMap((r) => [
        { kind: REPUBLICA_DEFENSOR, dx: r.x - P.puesto.x, dz: r.z - P.puesto.z + 3, count: 8 },
      ]),
      ...[R1, R3].map((r) => ({ kind: ARTILLERY, dx: r.x - P.puesto.x, dz: r.z - P.puesto.z, count: 1 })),
      { kind: ARTILLERY, dx: ANDEN.x - P.puesto.x, dz: ANDEN.z - P.puesto.z, count: 1, tag: 'canon' },
      { kind: WORKER, dx: 20, dz: 5, count: 6 },
      { kind: WORKER, dx: 32, dz: 5, count: 6, tag: 'vecinos' },
    ],
  },
  // Every Chilean follows the script: Lagos's division, its reserve, Lynch's men and the horse.
  enemy: { active: true, difficulty: 'normal', aggression: 0.8, economy: false, attacks: false, scripted: true },
  tutorial: true,
  modelMission: true,
  introStyle: 'cinema',
  intro: [
    {
      kicker: 'Lima · 25 de diciembre de 1880',
      title: 'Picos y lampas',
      text: 'El ejército chileno ha desembarcado al sur y está en Lurín. Hoy la Reserva sale de Lima: comerciantes, abogados, estudiantes y artesanos con fusil. Su puesto es la segunda línea, en Miraflores: una fila de reductos de tierra unidos por tapias de huerta, y a medio hacer.',
      seconds: 16,
      source: 'docs/historia/campanas/miraflores.md',
      image: 'media/miraflores/cine-obras.webp',
      motion: 'push',
    },
    {
      kicker: 'Miraflores · la segunda línea',
      title: 'Entre el mar y los rieles',
      text: 'La primera línea está más al sur, en San Juan. Si cede, solo quedará esta: del acantilado a los rieles de Chorrillos, y de allí al valle de Ate. El olivar tapa la vista delante del reducto 2, y a ese reducto le falta el frente.',
      seconds: 16,
      source: 'docs/historia/campanas/miraflores.md',
      map: {
        view: { x: 0, z: 0, size: 320 },
        marks: [
          { x: MIRAFLORES_VILLAGE.x, z: MIRAFLORES_VILLAGE.z - 10, label: 'Miraflores', side: 'place' },
          { x: R1.x, z: R1.z, label: 'Reducto 1', side: 'player', delay: 0.6 },
          { x: R2.x, z: R2.z, label: 'Reducto 2', side: 'player', delay: 0.9 },
          { x: R3.x, z: R3.z, label: 'Reducto 3', side: 'player', delay: 1.2 },
          { x: P.olivar.x, z: P.olivar.z + 4, label: 'Olivar', side: 'place', delay: 2.6 },
          { x: P.estacion.x, z: P.estacion.z, label: 'Estación', side: 'place', delay: 3 },
        ],
        routes: [
          {
            side: 'player',
            label: 'La Reserva',
            points: [
              { x: P.lima.x, z: P.lima.z },
              { x: P.schell.x + 12, z: P.schell.z },
              { x: 138, z: 152 },
            ],
            delay: 1.6,
          },
          {
            side: 'enemy',
            label: 'Desde Lurín y San Juan',
            dashed: true,
            points: [
              { x: 200, z: 312 },
              { x: P.lynch.x - 16, z: 262 },
              { x: 168, z: 214 },
            ],
            delay: 4.6,
          },
        ],
      },
    },
    {
      kicker: 'Tu mando',
      title: 'Cada cartucho cuenta',
      text: 'Tienes tres cuadrillas y unas semanas: no llegarán a todo, y cada obra pesará el día de la batalla. Después habrá que recoger a los que vuelvan y contar los cartuchos: cada descarga los gasta, y no se fabrican más. La línea caerá; lo que hagas ahora decide cuántos vuelven.',
      seconds: 17,
      source: 'docs/historia/campanas/miraflores.md',
      image: 'media/miraflores/cine-linea.webp',
      motion: 'pan-left',
    },
  ],
  epilogueImage: 'media/miraflores/intro-epilogo.webp',
  allowedUnits: [],
  allowedBuildings: [],
  allowedTechs: [],
  unitNames: {
    [REPUBLICA_DEFENSOR]: 'Reservista de Lima',
    [RIFLEMAN]: 'Infante de línea',
    [WORKER]: 'Zapador de la Reserva',
    [CAVALRY]: 'Jinete de la escolta',
    [ARTILLERY]: 'Cañón del reducto',
    [CHILE_INFANTE]: 'Infante chileno',
  },
  unitDescriptions: {
    [REPUBLICA_DEFENSOR]:
      'Vecino de Lima en los batallones de la Reserva: comerciantes, abogados, estudiantes y artesanos con fusil. Sin cartuchos pelea a la bayoneta.',
    [RIFLEMAN]: 'Soldado de los batallones que volvieron de San Juan. Sin cartuchos pelea a la bayoneta.',
    [WORKER]: 'Con pico, lampa y hacha: cava fosos, llena sacos, tala el olivar y cierra el reducto 2.',
    [CAVALRY]: 'Jinete armado con sable y lanza: no gasta cartuchos.',
    [ARTILLERY]: 'Pieza de un reducto. Tiene su propia munición, pero es lenta de mover.',
  },
  resourceNames: { silver: 'Cartuchos' },
  resourceIcons: { silver: '🧨' },
  commanderRoles: { caceres: 'Perú · Sector del mar, reductos 1 y 2' },
  tagNames: {
    vecinos: 'Vecino con pico y lampa',
    canon: 'Cañón de la estación',
    dispersos_mar: 'Infante vuelto de San Juan',
    dispersos_vias: 'Infante vuelto de San Juan',
    dispersos_barranco: 'Rezagado de Barranco',
    flores: 'Capitán Flores',
    delvalle: 'Ambrosio del Valle',
    bandera: 'Abanderado del Batallón 4',
    marina: 'Guarnición de Marina',
    lagos: 'División Lagos',
    reserva_lagos: 'Reserva de Lagos',
    piezas: 'Artillería de campaña chilena',
    lynch: 'División Lynch',
    caballeria_chilena: 'Caballería chilena',
  },
  // Cáceres is wounded, never killed: the Breña waits for him. The messengers cross the field untouched.
  fates: { caceres: 'wounded', flores: 'untouchable', delvalle: 'untouchable', bandera: 'wounded' },
  bystanders: [
    ...STRAYS.map((s) => ({ tag: s.tag, until: s.id })),
    // They form in sight during the truce, and no one may touch them.
    { tag: 'lagos', until: 'a2_tregua' },
  ],
  ammunition: {
    resource: 'silver',
    kinds: [REPUBLICA_DEFENSOR, RIFLEMAN],
    perShot: 5,
    crates: [
      { pos: at({ x: 100, z: 166 }), radius: 36, from: 'a2_al_mar', until: 'a3_lynch' },
      { pos: at({ x: 164, z: 166 }), radius: 36, from: 'a2_a_las_vias', until: 'a4_cae_2' },
    ],
    pouches: {
      rounds: 25,
      from: 'a4_cajas',
      until: 'a5_salir',
      goal: 'a4_cananas',
      laid: [
        at(P.tapiasMar, -8, 3),
        at(P.tapiasMar, 5, 6),
        at(P.tapiasMar, 10, 1),
        at(P.tapiasMar, 15, 5),
        at(R2, -7, 1),
        at(R2, 2, 4),
        at(R2, 6, -3),
        at(R2, 16, -4),
        at(P.tapiasVias, -10, 2),
        at(P.tapiasVias, -2, 6),
        at(P.tapiasVias, 5, 3),
        at(P.tapiasVias, 11, 6),
      ],
    },
  },
  // Behind the parapets and the garden walls.
  shelters: [
    // Where the ditch and the sandbags were finished, a third gets through instead of half.
    { x0: 54, x1: 128, z0: 154, z1: 176, share: 0.33, from: 'a1_sacos_mar' },
    { x0: 128, x1: 156, z0: 154, z1: 176, share: 0.33, from: 'a1_reducto' },
    { x0: 156, x1: 252, z0: 154, z1: 176, share: 0.33, from: 'a1_sacos_vias' },
    { x0: 54, x1: 252, z0: 154, z1: 176, share: 0.5 },
  ],
  lookouts: [
    { pos: at(P.lagos), radius: 30, from: 110, opens: 'a2_manana', closes: 'a3_volver' },
    { pos: at(PIEZAS), radius: 14, from: 120, opens: 'a2_tregua', closes: 'a4_aguantar' },
  ],
  fires: [
    // Barranco burnt on the 14th; Miraflores, after the battle.
    ...[
      [108, 282],
      [100, 303],
      [84, 288],
    ].map(([x, z]) => ({ objectiveId: 'a2_incendio', pos: at({ x: x!, z: z! }), height: 3, until: 'a2_tregua' })),
    ...[
      [98, 86],
      [92, 115],
      [79, 96],
    ].map(([x, z]) => ({ objectiveId: 'a5_arde', pos: at({ x: x!, z: z! }), height: 3 })),
  ],
  markers: [
    // The squadron comes with the army: in December the sea in front is empty.
    { kind: 'warships', at: MIRAFLORES_SHIPS, from: 'a1_plazo' },
    { kind: 'rails', path: MIRAFLORES_RAILWAY },
    { kind: 'sown', plots: MIRAFLORES_PLOTS, crops: ['alfalfa', 'maize', 'bean'] },
    { kind: 'olives', at: MIRAFLORES_OLIVES, until: 'a1_olivar' },
    { kind: 'felled', at: MIRAFLORES_OLIVES, from: 'a1_olivar' },
    { kind: 'earthworks', runs: MIRAFLORES_EARTHWORKS.mar, grows: 'a1_sacos_mar' },
    { kind: 'earthworks', runs: MIRAFLORES_EARTHWORKS.vias, grows: 'a1_sacos_vias' },
    { kind: 'crates', at: [{ x: P.puesto.x + 9, z: P.puesto.z + 3 }], from: 'a2_flores', until: 'a2_reparto' },
    {
      kind: 'crates',
      at: [
        { x: 92, z: 160 },
        { x: 108, z: 157 },
      ],
      from: 'a2_al_mar',
      until: 'a3_lynch',
    },
    {
      kind: 'crates',
      at: [
        { x: 146, z: 157 },
        { x: 178, z: 158 },
      ],
      from: 'a2_a_las_vias',
      until: 'a4_cae_2',
    },
    {
      kind: 'crates',
      at: [
        { x: 126, z: 138 },
        { x: 129, z: 141 },
      ],
      from: 'a3_lynch',
    },
    ...[R1, R2, R3].flatMap((r, i) => {
      const spot = { x: r.x + 7, z: r.z + MIRAFLORES_FRONT - 1.6 };
      const fall = FALLS[i]!.wait;
      return [
        { kind: 'flag' as const, nation: 'peru' as const, at: spot, until: fall },
        { kind: 'flag' as const, nation: 'chile' as const, at: spot, from: fall },
      ];
    }),
    ...MIRAFLORES_FAR_REDOUBTS.map((r) => ({
      kind: 'flag' as const,
      nation: 'peru' as const,
      at: { x: r.x, z: r.z + 5 },
    })),
    { kind: 'flag', nation: 'peru', at: R2, tag: 'bandera', from: 'a5_bandera' },
  ],
  objectives: [
    // --- Act I: the works, from 25 December to the battle of San Juan ---
    {
      id: 'a1_plazo',
      kind: 'wait',
      time: 150,
      tracked: true,
      countdown: 'always',
      hidden: true,
      title: 'Acto I · Prepara la línea antes de que llegue el enemigo',
    },
    {
      id: 'a1_sacos_mar',
      kind: 'hold',
      pos: at(MIRAFLORES_EARTHWORKS.marYard),
      radius: 11,
      unitKind: WORKER,
      tool: 'pick',
      minUnits: 4,
      time: 80,
      keepsTime: true,
      optional: true,
      hidden: true,
      title: 'Acto I · Foso y sacos en el sector del mar: 4 hombres con pico',
      reward: 'Allí tu gente sufrirá un tercio del daño, y no la mitad',
    },
    {
      id: 'a1_sacos_vias',
      kind: 'hold',
      pos: at(MIRAFLORES_EARTHWORKS.viasYard),
      radius: 11,
      unitKind: WORKER,
      tool: 'pick',
      minUnits: 4,
      time: 80,
      keepsTime: true,
      optional: true,
      hidden: true,
      title: 'Acto I · Foso y sacos en el sector de los rieles: 4 hombres con pico',
      reward: 'Allí tu gente sufrirá un tercio del daño, y no la mitad',
    },
    {
      id: 'a1_reducto',
      kind: 'hold',
      pos: at(MIRAFLORES_REDOUBT_YARD),
      radius: 9,
      unitKind: WORKER,
      tool: 'pick',
      minUnits: 4,
      time: 65,
      keepsTime: true,
      raisesPhase: 'reducto',
      optional: true,
      hidden: true,
      title: 'Acto I · Levanta el frente del reducto 2: 4 hombres con pico',
      reward: 'El reducto llegará cerrado a la batalla, y mejor hecho que con prisas',
    },
    {
      id: 'a1_olivar',
      kind: 'hold',
      pos: at(P.olivar),
      radius: 15,
      unitKind: WORKER,
      tool: 'axe',
      minUnits: 4,
      time: 65,
      keepsTime: true,
      optional: true,
      hidden: true,
      title: 'Acto I · Tala el olivar delante del reducto 2: 4 hombres con hacha',
      reward: 'Los troncos frenarán a la caballería cuando os retiréis',
    },
    {
      id: 'a1_canon',
      kind: 'reach',
      entityTag: 'canon',
      pos: at(RIELES),
      radius: 7,
      optional: true,
      hidden: true,
      title: 'Acto I · Lleva el cañón de la estación al hueco de los rieles',
      reward: 'Batirá el paso de la vía, entre los reductos 2 y 3',
    },
    {
      id: 'a1_basta',
      kind: 'signal',
      optional: true,
      hidden: true,
      title: 'Acto I · Da las obras por acabadas',
      reward: 'Los que vuelven de San Juan llegan antes',
      call: {
        label: 'Acabar las obras',
        hint: 'Lo que no esté terminado se queda como está. Llegan los que vuelven de San Juan.',
      },
    },
    // --- Act II: the evening of the 14th ---
    {
      id: 'a2_quebrada',
      kind: 'reach',
      pos: at(P.quebrada),
      radius: 9,
      hidden: true,
      title: 'Acto II · Recoge a los dispersos de la quebrada: manda un grupo',
    },
    {
      id: 'a2_lecho',
      kind: 'reach',
      pos: at(P.lecho),
      radius: 9,
      hidden: true,
      title: 'Acto II · Recoge a los dispersos del cauce seco: junto a los rieles',
    },
    {
      id: 'bonus_barranco',
      kind: 'reach',
      pos: at(STRAYS[2].place),
      radius: 9,
      hidden: true,
      optional: true,
      title: 'Acto II · Busca a los rezagados de Barranco: antes de que amanezca',
      reward: '6 infantes más en la línea',
    },
    wait('a2_incendio', 0.5, 'Acto II · Barranco arde'),
    stand(
      'a2_mar',
      at(P.tapiasMar),
      13,
      8,
      3,
      'Acto II · Cubre las tapias entre los reductos 1 y 2: 8 hombres junto a Cáceres',
    ),
    stand(
      'a2_vias',
      at(P.tapiasVias),
      13,
      8,
      3,
      'Acto II · Cubre las tapias entre los reductos 2 y 3: otros 8 hombres',
    ),
    // The truce.
    wait('a2_manana', 4, 'Acto II · Amanece el día 15'),
    {
      id: 'a2_flores',
      kind: 'reach',
      entityTag: 'flores',
      pos: at(P.schell),
      radius: 8,
      hidden: true,
      title: 'Acto II · Manda al capitán Flores a casa del alcalde Schell: que Piérola diga qué hacer',
    },
    {
      id: 'a2_reducto',
      kind: 'hold',
      pos: at(MIRAFLORES_REDOUBT_YARD),
      radius: 9,
      unitKind: WORKER,
      tool: 'pick',
      minUnits: 4,
      time: 40,
      keepsTime: true,
      raisesPhase: 'reducto',
      hidden: true,
      title: 'Acto II · Cierra el frente del reducto 2: está a medio hacer. Deja allí a los zapadores',
    },
    wait('a2_reparto', 3600, 'Acto II · Los cartuchos buenos esperan dueño'),
    {
      id: 'a2_al_mar',
      kind: 'signal',
      group: 'cartuchos',
      hidden: true,
      title: 'Acto II · Da los cartuchos buenos al sector del mar',
      call: {
        label: 'Cartuchos al mar',
        hint: 'Entre los reductos 1 y 2 se disparará sin gastar la reserva hasta que llegue Lynch.',
      },
    },
    {
      id: 'a2_a_las_vias',
      kind: 'signal',
      group: 'cartuchos',
      hidden: true,
      title: 'Acto II · Da los cartuchos buenos al sector de los rieles',
      call: {
        label: 'Cartuchos a los rieles',
        hint: 'Entre los reductos 2 y 3 se disparará sin gastar la reserva hasta que caiga el reducto 2.',
      },
    },
    {
      id: 'a2_tregua',
      kind: 'wait',
      tracked: true,
      time: 14,
      hidden: true,
      title: 'Acto II · Espera en la línea: la tregua sigue en pie',
    },
    // --- Act III: the battle ---
    stand('a3_linea', at(P.tapiasMar), 24, 8, 55, 'Acto III · Aguanta en las tapias del mar: Lagos ataca'),
    {
      ...stand('a3_contra1', at(PORTILLO), 13, 8, 4, 'Acto III · ¡A la carga! Echa atrás a Lagos: sal por el portillo'),
      clearEnemies: true,
    },
    stand(
      'a3_rieles',
      at(P.tapiasVias, -12, 0),
      24,
      8,
      50,
      'Acto III · Aguanta junto a los rieles: entra la reserva de Lagos',
    ),
    {
      ...stand('a3_contra2', at(VIAS), 14, 10, 4, 'Acto III · ¡Otra vez a la carga! Despeja los rieles'),
      clearEnemies: true,
    },
    {
      id: 'a3_perseguir',
      kind: 'signal',
      group: 'carga',
      hidden: true,
      title: 'Acto III · Persigue a Lagos hasta el cauce',
      call: {
        label: 'Perseguir',
        hint: 'Al otro lado están sus cañones: si caen, dejarán de batir la línea. Pero Lynch viene al trote.',
      },
    },
    {
      id: 'a3_volver',
      kind: 'signal',
      group: 'carga',
      hidden: true,
      title: 'Acto III · Vuelve a las tapias',
      call: {
        label: 'A las tapias',
        hint: 'Lynch os encontrará a cubierto. Los cañones chilenos seguirán disparando.',
      },
    },
    {
      id: 'a3_piezas',
      kind: 'destroy',
      entityTag: 'piezas',
      optional: true,
      hidden: true,
      title: 'Acto III · Silencia los cañones chilenos al otro lado del cauce',
      reward: 'Sin granadas sobre la línea, y Lynch cruzará con menos gente',
    },
    {
      id: 'a3_lynch',
      kind: 'wait',
      time: 40,
      countdown: 'always',
      hidden: true,
      title: 'Acto III · Llega la división Lynch',
    },
    // --- Act IV: no cartridges ---
    {
      id: 'a4_refuerzos',
      kind: 'reach',
      entityTag: 'delvalle',
      pos: at(P.ate),
      radius: 9,
      hidden: true,
      title: 'Acto IV · Manda a Ambrosio del Valle por el camino del este: pide a la Reserva que venga',
    },
    {
      id: 'a4_cajas',
      kind: 'reach',
      pos: at({ x: 127, z: 141 }),
      radius: 8,
      hidden: true,
      title: 'Acto IV · Abre las cajas de cartuchos de Lima: están detrás de la línea',
    },
    {
      id: 'a4_cananas',
      kind: 'deliver',
      resource: 'silver',
      count: 250,
      optional: true,
      hidden: true,
      title: 'Acto IV · Recoge las cananas de los caídos: pasa junto a ellas',
      reward: 'Cada una da 25 cartuchos',
    },
    {
      ...stand('a4_aguantar', at({ x: 142, z: 160 }), 52, 6, 105, 'Acto IV · Aguanta en la línea lo que se pueda'),
      countdown: true,
    },
    ...FALLS.map((f) => wait(f.wait, f.time, f.title)),
    // --- Act V: the road to Lima ---
    stand('a5_cubrir', at(P.puesto, 6, -8), 22, 5, 28, 'Acto V · Cubre el puesto mientras salen los heridos'),
    {
      id: 'a5_bandera',
      kind: 'reach',
      pos: at(R2, 0, -14),
      radius: 9,
      optional: true,
      hidden: true,
      title: 'Acto V · Recoge la bandera del Batallón 4: detrás del reducto 2',
      reward: 'Ribeyro la llevó hasta la Plaza de Armas',
    },
    {
      id: 'a5_bandera_lima',
      kind: 'reach',
      entityTag: 'bandera',
      pos: at(P.lima),
      radius: 15,
      optional: true,
      hidden: true,
      title: 'Acto V · Lleva la bandera al camino de Lima',
      reward: 'No queda en manos chilenas',
    },
    {
      id: 'a5_caceres',
      kind: 'reach',
      entityTag: 'caceres',
      pos: at(P.lima),
      radius: 15,
      hidden: true,
      title: 'Acto V · Saca a Cáceres, herido, por el camino de Lima',
    },
    stand('a5_salir', at(P.lima), 16, 8, 6, 'Acto V · Saca al menos a 8 hombres por el camino de Lima'),
    {
      ...stand('bonus_muchos', at(P.lima), 16, 24, 2, 'Acto V · Saca a 24 hombres'),
      optional: true,
      reward: 'Más vecinos vuelven a su casa',
    },
    wait('a5_olivos', 50, 'Acto V · La caballería se enreda en los olivos talados', true),
    wait('a5_arde', 14, 'Acto V · Miraflores arde'),
  ],
  triggers: [
    // --- Act I ---
    {
      id: 't_obras',
      condition: { type: 'time', seconds: 0.3 },
      effects: [
        { type: 'explore', pos: at({ x: 142, z: 180 }), radius: 60 },
        open('a1_plazo'),
        ...WORKS.map(open),
        open('a1_canon'),
      ],
    },
    {
      id: 't_intro',
      condition: { type: 'time', seconds: 4 },
      effects: [
        say(RIBEYRO, '—Mi batallón sabe de leyes y de libros de cuentas. Hoy aprende a cavar. ¡A los picos!', 6),
        say('Vecinos de Lima', '—Hemos traído nuestras lampas. Decidnos dónde hace más falta.', 6),
      ],
    },
    {
      id: 't_basta_abre',
      condition: { type: 'time', seconds: 60 },
      unlessAny: ['a1_plazo'],
      effects: [beat('a1_basta')],
    },
    {
      id: 't_basta',
      condition: done('a1_basta'),
      effects: [close('a1_plazo')],
    },
    {
      id: 't_sacos_mar',
      condition: done('a1_sacos_mar'),
      effects: [say(RESERVA, '—El foso del mar está hecho, y los sacos en su sitio.', 5)],
    },
    {
      id: 't_sacos_vias',
      condition: done('a1_sacos_vias'),
      effects: [say(RESERVA, '—Junto a los rieles ya se puede tirar a cubierto.', 5)],
    },
    {
      id: 't_reducto_hecho',
      condition: done('a1_reducto'),
      effects: [
        { type: 'site_phase', phase: 'reducto' },
        // The truce will find it closed.
        close('a2_reducto'),
        say(RIBEYRO, '—Ya tenemos frente. Esta noche el batallón duerme detrás de algo.', 5),
      ],
    },
    {
      id: 't_canon',
      condition: done('a1_canon'),
      effects: [say(RIBEYRO, '—Es de fundición limeña. Veremos si tira derecho.', 5)],
    },
    {
      id: 't_olivar',
      condition: done('a1_olivar'),
      effects: [say(RIBEYRO, '—Dejad los troncos donde han caído. Que tropiece con ellos el que venga.', 6)],
    },
    // --- Act II ---
    {
      id: 't_vuelven',
      condition: done('a1_plazo'),
      effects: [
        close('a1_basta', 'fail'),
        ...WORKS.map((id) => close(id, 'fail')),
        close('a1_canon', 'fail'),
        gone(0, 'vecinos'),
        {
          type: 'act',
          kicker: 'Acto II · 14 de enero de 1881',
          title: 'Los que vuelven',
          image: 'media/miraflores/cine-lima.webp',
          text: 'Ayer cayeron San Juan y Chorrillos. Barranco arde. La segunda línea es ahora la última. Cáceres ha llegado con su escolta y manda el sector del mar; por la quebrada y por la vía van volviendo hombres sueltos.',
        },
        join(at(P.puesto, 0, 8), [{ kind: RIFLEMAN, count: 1, tag: 'caceres' }], 1),
        join(at(P.puesto, 5, 6), [{ kind: CAVALRY, count: 4 }], 3),
        ...STRAYS.map((s) => join(at(s.place), [{ kind: RIFLEMAN, count: s.count, tag: s.tag }], 5)),
        ...STRAYS.map((s): TriggerEffect => ({ type: 'explore', pos: at(s.place), radius: 14 })),
        beat('a2_incendio'),
        { type: 'camera', pos: at(P.puesto, 0, 14), zoom: 46, seconds: 2 },
        say(CACERES, '—Todavía vuelve gente de San Juan. Traedla a las tapias: aquí hace falta cada fusil.'),
        open('a2_quebrada'),
        open('a2_lecho'),
        open('bonus_barranco'),
      ],
    },
    {
      id: 't_quebrada',
      condition: done('a2_quebrada'),
      effects: [
        say('Dispersos', '—No hemos dejado los fusiles, mi coronel. Decidnos dónde ponernos.', 5),
        open('a2_mar'),
      ],
    },
    {
      id: 't_lecho',
      condition: done('a2_lecho'),
      effects: [
        say('Dispersos', '—Venimos de San Juan por la vía. Detrás no queda nadie que pelee.', 5),
        open('a2_vias'),
      ],
    },
    {
      id: 't_barranco',
      condition: done('bonus_barranco'),
      effects: [say('Rezagados', '—Barranco está ardiendo. Vámonos antes de que nos vean.', 5)],
    },
    {
      id: 't_acto2',
      condition: done('a2_mar'),
      requiresAll: ['a2_vias'],
      effects: [
        close('bonus_barranco', 'fail'),
        { type: 'environment', event: 'nightfall' },
        {
          type: 'act',
          kicker: 'Acto II · 15 de enero de 1881',
          title: 'La tregua',
          image: 'media/miraflores/intro-tregua.webp',
          text: 'Los diplomáticos han conseguido una tregua hasta la medianoche. A pocos cientos de metros la división de Lagos forma delante de todos. Nadie puede disparar.',
        },
        beat('a2_manana'),
      ],
    },
    {
      id: 't_manana',
      condition: done('a2_manana'),
      effects: [
        { type: 'environment', event: 'dawn' },
        ...[-18, -6, 6, 18].map((dx) =>
          post(at(P.lagos, dx, -6), [{ kind: CHILE_INFANTE, count: 6, tag: 'lagos' }], 4),
        ),
        join(at(R2, -3, -14), [{ kind: RIFLEMAN, count: 1, tag: 'flores' }], 1),
        { type: 'camera', pos: at(P.lagos, 0, -30), reveal: 34, zoom: 46, seconds: 3 },
        say(RIBEYRO, '—Forman a tiro de fusil y no podemos tocarlos. Capitán Flores: id a preguntar qué hacemos.', 8),
        open('a2_flores'),
      ],
    },
    // What December left undone is closed in a hurry under the enemy's eyes.
    {
      id: 't_reducto_abierto',
      condition: { type: 'objective', objectiveId: 'a1_reducto', state: 'failed' },
      requiresAll: ['a2_manana'],
      effects: [
        { type: 'site_phase', phase: 'reducto_obras' },
        say(RIBEYRO, '—Y el reducto sigue sin frente. Los zapadores, aquí, mientras dure la tregua.', 6),
        open('a2_reducto'),
      ],
    },
    {
      id: 't_flores',
      condition: done('a2_flores'),
      effects: [
        say(
          'Capitán Flores',
          '—El jefe supremo está a la mesa con los ministros extranjeros. He dado el recado. No hay respuesta.',
          8,
        ),
        say(CACERES, '—Entonces decidimos nosotros. Hay unas pocas cajas de cartuchos buenos: ¿a qué sector?', 7),
        beat('a2_reparto'),
        open('a2_al_mar'),
        open('a2_a_las_vias'),
      ],
    },
    {
      id: 't_al_mar',
      condition: done('a2_al_mar'),
      unlessAny: ['a2_a_las_vias'],
      effects: [
        close('a2_a_las_vias', 'fail'),
        close('a2_reparto'),
        say('Juan Fanning', '—La Guarnición de Marina os lo agradece. No tiraremos al aire.', 5),
      ],
    },
    {
      id: 't_a_las_vias',
      condition: done('a2_a_las_vias'),
      unlessAny: ['a2_al_mar'],
      effects: [
        close('a2_al_mar', 'fail'),
        close('a2_reparto'),
        say(RIBEYRO, '—Por los rieles es por donde pueden entrar de golpe. Bien repartidos están.', 5),
      ],
    },
    {
      id: 't_reducto',
      condition: done('a2_reducto'),
      effects: [
        { type: 'site_phase', phase: 'reducto' },
        say(RESERVA, '—El frente está cerrado. Falta altura, pero ya tapa.', 5),
      ],
    },
    {
      id: 't_espera',
      condition: done('a2_reducto'),
      requiresAll: ['a2_reparto'],
      effects: [
        { type: 'environment', event: 'daylight' },
        say(CACERES, '—Todo el mundo a su puesto, y nadie dispara mientras dure la tregua.', 6),
        open('a2_tregua'),
      ],
    },
    // --- Act III ---
    {
      id: 't_fuego',
      condition: done('a2_tregua'),
      effects: [
        gone(0, 'flores'),
        {
          type: 'act',
          kicker: 'Acto III · Pasadas las dos de la tarde',
          title: '¡A la carga!',
          image: 'media/miraflores/intro-carga.webp',
          text: 'Suena un disparo, luego una descarga, luego la escuadra. Cada bando dirá que empezó el otro. La tregua se ha roto.',
        },
        ...broadside(0, -4, 22),
        ...broadside(1, 12, 30),
        walk(1, 'lagos', at(PORTILLO, 0, 3)),
        post(at(PIEZAS), [{ kind: ARTILLERY, count: 2, tag: 'piezas' }], 6),
        say(CACERES, '—¡A las tapias! Que se acerquen, y tirad bajo.', 5),
        open('a3_linea'),
      ],
    },
    {
      id: 't_escuadra',
      condition: opened('a3_linea'),
      repeat: true,
      cooldown: 9,
      maxFires: 16,
      unlessAny: ['a4_aguantar'],
      effects: [...broadside(2, 8, 14), ...broadside(1, 26, 21), ...broadside(3, 40, 34)],
    },
    // The field guns beat the line until someone reaches them.
    {
      id: 't_granadas_mar',
      condition: opened('a3_linea'),
      repeat: true,
      cooldown: 11,
      maxFires: 24,
      unlessAny: ['a3_piezas', 'a4_aguantar'],
      effects: [shell(P.tapiasMar, -7, 4), shell(R2, 5, 3)],
    },
    {
      id: 't_granadas_vias',
      condition: opened('a3_rieles'),
      repeat: true,
      cooldown: 13,
      maxFires: 20,
      unlessAny: ['a3_piezas', 'a4_aguantar'],
      effects: [shell(P.tapiasVias, 3, 4), shell(R3, -4, 4)],
    },
    {
      id: 't_oleada',
      condition: opened('a3_linea'),
      repeat: true,
      cooldown: 14,
      maxFires: 3,
      unlessAny: ['a3_linea'],
      effects: [
        column(at(LECHO, -10, 0), at(PORTILLO), [{ kind: CHILE_INFANTE, count: 8, tag: 'lagos' }]),
        column(at(LECHO, 14, 2), at(R2, 12, 4), [{ kind: CHILE_INFANTE, count: 5, tag: 'lagos' }]),
      ],
    },
    {
      id: 't_contra1',
      condition: done('a3_linea'),
      effects: [
        join(at(P.puesto, -20, 4), [{ kind: RIFLEMAN, count: 8, tag: 'marina' }]),
        join(at(P.puesto, 3, -20), [{ kind: RIFLEMAN, count: 8 }]),
        say('Juan Fanning', '—¡La Marina y el Jauja, conmigo! ¡Por el portillo, a la bayoneta!', 6),
        open('a3_contra1'),
      ],
    },
    {
      id: 't_rechazo1',
      condition: done('a3_contra1'),
      effects: [
        walk(1, 'lagos', at(P.lagos, -34, 18), true),
        say(CACERES, '—¡Se van! Volved a la tapia: por los rieles viene su reserva.', 6),
        column(at({ x: 170, z: 262 }), at(P.tapiasVias, -14, 14), [
          { kind: CHILE_INFANTE, count: 16, tag: 'reserva_lagos' },
        ]),
        open('a3_rieles'),
      ],
    },
    {
      id: 't_reserva',
      condition: opened('a3_rieles'),
      repeat: true,
      cooldown: 15,
      maxFires: 3,
      unlessAny: ['a3_rieles'],
      effects: [
        column(at({ x: 178, z: 258 }), at(P.tapiasVias, -14, 14), [
          { kind: CHILE_INFANTE, count: 7, tag: 'reserva_lagos' },
        ]),
      ],
    },
    {
      id: 't_contra2',
      condition: done('a3_rieles'),
      effects: [
        join(at({ x: 152, z: 148 }), [{ kind: RIFLEMAN, count: 8 }]),
        join(at({ x: 172, z: 148 }), [{ kind: RIFLEMAN, count: 8 }]),
        say(CACERES, '—¡Concepción, Libertad, Paucarpata! ¡Otra vez, y con la gente de Suárez!', 6),
        open('a3_contra2'),
      ],
    },
    {
      id: 't_rechazo2',
      condition: done('a3_contra2'),
      effects: [
        walk(1, 'reserva_lagos', at(P.lynch, 14, 6), true),
        walk(1, 'lagos', at(P.lagos, -34, 18), true),
        say(RESERVA, '—¡Corren! ¡Los tenemos!', 4),
        say(CACERES, '—Aquella polvareda es Lynch. ¿Les damos alcance o volvemos a las tapias?', 7),
        open('a3_perseguir'),
        open('a3_volver'),
      ],
    },
    {
      id: 't_perseguir',
      condition: done('a3_perseguir'),
      unlessAny: ['a3_volver'],
      effects: [
        close('a3_volver', 'fail'),
        // The gunners limber up and try to get away: while they move, they do not fire.
        walk(1, 'piezas', at(PIEZAS, 6, 20)),
        say(CACERES, '—¡Al cauce! ¡Se quieren llevar los cañones! ¡Y que nadie se quede allí!', 5),
        open('a3_piezas'),
        open('a3_lynch'),
      ],
    },
    {
      id: 't_volver',
      condition: done('a3_volver'),
      unlessAny: ['a3_perseguir'],
      effects: [
        close('a3_perseguir', 'fail'),
        say(CACERES, '—Bastante hemos hecho. A las tapias, y recargad.', 5),
        open('a3_lynch'),
      ],
    },
    {
      id: 't_piezas',
      condition: done('a3_piezas'),
      effects: [say(CACERES, '—Esos ya no tiran. ¡Atrás, atrás, que llega Lynch!', 5)],
    },
    // --- Act IV ---
    {
      id: 't_acto4',
      condition: done('a3_lynch'),
      effects: [
        close('a3_piezas', 'fail'),
        {
          type: 'act',
          kicker: 'Acto IV · Cuatro de la tarde',
          title: 'Sin cartuchos',
          image: 'media/miraflores/intro-cartuchos.webp',
          text: 'Lynch entra en la batalla con tropa fresca. En las tapias los hombres rebuscan en las cananas vacías. Al este hay batallones enteros que no han disparado un tiro.',
        },
        { type: 'resources', amount: { silver: -250 } },
        join(at(P.puesto, 14, -2), [{ kind: CAVALRY, count: 1, tag: 'delvalle' }], 1),
        column(at(P.lynch, -40, -34), at(P.tapiasVias, -14, 4), [{ kind: CHILE_INFANTE, count: 9, tag: 'lynch' }]),
        column(at(LECHO, -16, 14), at(P.tapiasMar, 0, 8), [{ kind: CHILE_INFANTE, count: 6, tag: 'lynch' }]),
        say(CACERES, '—Del Valle: al este hay gente de sobra. Que vengan. Y ved qué traen esas cajas de Lima.', 8),
        open('a4_refuerzos'),
        open('a4_cajas'),
        open('a4_aguantar'),
        ...FALLS.map((f) => beat(f.wait)),
      ],
    },
    // With the guns lost, Lynch has to find another way over the bed.
    {
      id: 't_lynch_mar',
      condition: opened('a4_aguantar'),
      unlessAny: ['a3_piezas'],
      effects: [column(at(LECHO, -16, 18), at(P.tapiasMar, 0, 8), [{ kind: CHILE_INFANTE, count: 7, tag: 'lynch' }])],
    },
    {
      id: 't_cajas',
      condition: done('a4_cajas'),
      effects: [
        say(RESERVA, '—¡Son de Peabody! ¡No entran en el Remington! ¡No sirven!', 6),
        say(CACERES, '—Pues quitádselos a los caídos. Ellos nos los darían.', 5),
        open('a4_cananas'),
      ],
    },
    {
      id: 't_refuerzos',
      condition: done('a4_refuerzos'),
      effects: [
        gone(0, 'delvalle'),
        say(
          'Ambrosio del Valle',
          '—Están formados y con las armas en la mano. No tienen orden de moverse. No vendrán.',
          8,
        ),
      ],
    },
    {
      id: 't_lynch_sigue',
      condition: opened('a4_aguantar'),
      repeat: true,
      cooldown: 19,
      maxFires: 4,
      unlessAny: ['a4_aguantar'],
      requiresAll: ['a3_lynch'],
      effects: [column(at({ x: 176, z: 256 }), at(R2, 12, -4), [{ kind: CHILE_INFANTE, count: 4, tag: 'lynch' }])],
    },
    {
      id: 't_lynch_por_el_mar',
      condition: opened('a4_aguantar'),
      repeat: true,
      cooldown: 19,
      maxFires: 4,
      unlessAny: ['a4_aguantar', 'a3_piezas'],
      effects: [column(at({ x: 90, z: 244 }), at(R1, 0, -2), [{ kind: CHILE_INFANTE, count: 4, tag: 'lynch' }])],
    },
    {
      id: 't_cae_1',
      condition: done('a4_cae_1'),
      effects: [say(RESERVA, '—¡Han entrado en el 1! ¡Lecca se repliega!', 5)],
    },
    {
      id: 't_cae_2',
      condition: done('a4_cae_2'),
      effects: [say(RIBEYRO, '—Nos rodean por el lado del mar. ¡La bandera, que no se quede la bandera!', 6)],
    },
    {
      id: 't_cae_3',
      condition: done('a4_cae_3'),
      effects: [say('Narciso de la Colina', '—¡El 6, atrás por secciones! ¡Despacio!', 5)],
    },
    // --- Act V ---
    {
      id: 't_acto5',
      condition: done('a4_aguantar'),
      effects: [
        ...FALLS.map((f) => close(f.wait)),
        close('a4_cajas'),
        close('a4_refuerzos'),
        gone(0, 'delvalle'),
        { type: 'environment', event: 'nightfall' },
        {
          type: 'act',
          kicker: 'Acto V · Al caer la tarde',
          title: 'El camino de Lima',
          image: 'media/miraflores/intro-camino.webp',
          text: 'Los reductos han caído uno tras otro. Cáceres tiene una bala en la pierna. Queda sacar de aquí a los que se pueda antes de que cargue la caballería.',
        },
        { type: 'strike', pos: at(P.puesto), radius: 1, damage: 9999, owner: 0, entityTag: 'caceres', quiet: true },
        say(CACERES, '—No es nada. Nadie se para por mí. ¡Al camino de Lima!', 6),
        open('a5_bandera'),
        open('a5_cubrir'),
        beat('a5_arde'),
        column(at({ x: 120, z: 222 }), at(P.puesto), [{ kind: CHILE_INFANTE, count: 5, tag: 'lynch' }]),
      ],
    },
    {
      id: 't_heridos',
      condition: done('a5_cubrir'),
      effects: [
        say(CACERES, '—Ya han salido los que podían salir. Ahora nosotros. ¡Sin pararse!', 5),
        open('a5_caceres'),
        open('a5_salir'),
        open('bonus_muchos'),
        column(at({ x: 142, z: 178 }), at(P.schell, 12, 6), [{ kind: CHILE_INFANTE, count: 4, tag: 'lynch' }]),
      ],
    },
    {
      id: 't_bandera',
      condition: done('a5_bandera'),
      effects: [
        join(at(R2, 0, -14), [{ kind: REPUBLICA_DEFENSOR, count: 1, tag: 'bandera' }], 1),
        say(RIBEYRO, '—Aquí está. Mientras ande, el Batallón 4 no se ha rendido.', 5),
        open('a5_bandera_lima'),
      ],
    },
    // The horse charges at once over open ground, or loses its time among the trunks.
    {
      id: 't_caballeria',
      condition: { type: 'objective', objectiveId: 'a1_olivar', state: 'failed' },
      requiresAll: ['a4_aguantar'],
      effects: [
        say(RESERVA, '—¡Caballería! ¡Y el olivar en pie, que nos los tapaba!', 5),
        column(at({ x: 140, z: 226 }), at(P.schell, 12, 6), [{ kind: CAVALRY, count: 6, tag: 'caballeria_chilena' }]),
      ],
    },
    {
      id: 't_olivos',
      condition: done('a4_aguantar'),
      requiresAll: ['a1_olivar'],
      effects: [
        post(at(P.olivar, 0, 4), [{ kind: CAVALRY, count: 10, tag: 'caballeria_chilena' }], 9),
        say(RESERVA, '—¡La caballería se ha metido en los olivos! ¡No pueden pasar!', 5),
        open('a5_olivos'),
      ],
    },
    {
      id: 't_salen_de_los_olivos',
      condition: done('a5_olivos'),
      effects: [
        gone(1, 'caballeria_chilena'),
        column(at(P.olivar, 0, 4), at(P.schell, 12, 6), [{ kind: CAVALRY, count: 4, tag: 'caballeria_chilena' }]),
      ],
    },
    {
      id: 't_bandera_salva',
      condition: done('a5_bandera_lima'),
      effects: [say(RIBEYRO, '—Lima está a oscuras. Seguimos hasta la Plaza de Armas.', 5)],
    },
  ],
};
