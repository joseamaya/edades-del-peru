import { Era, CivId, HistoricalPeriod, UnitKind } from '../../../core/types';
import { INDEPENDENCE_HEIGHTFIELD } from '../../../model/defs/independenceHeightmap';
import { INDEPENDENCE_PLACES, INDEPENDENCE_RIVULET, INDEPENDENCE_SIZE } from '../../../model/defs/independenceValley';
import {
  INDEPENDENCE_COBERTIZO_FRONT,
  QUINUA_MESSES,
  RANCAS_MESSES,
  INDEPENDENCE_SOCAVON_FRONT,
} from '../../../model/defs/independenceWorks';
import type { WaveTactic } from '../../waveFormation';
import type { MissionDef, MissionPoint, ObjectiveDef, TriggerDef, TriggerEffect } from '../../types';

// La Independencia in five acts, August to December 1824. Documented (Miller's Memoirs, vol. 2, 1829; the report of
// Junín): stores hidden in old mines and sheds along the road, firearms turned into horseshoes, the review at Rancas;
// the squadrons caught as they came out of a strait, the rout, the unbroken squadron that struck the pursuers from
// behind, Necochea wounded and carried off, and no shot fired; the rearguard overrun at Corpahuaico; the bands
// playing at the foot of the Condorcunca; Valdés across the northern ravine and Córdova's charge while the royalists
// were still coming down.
// The game's own: which squadron waits behind and when it charges, the gun or the ammunition, where Lara's reserve
// spends the night, when Córdova is let go, and every number of men (docs/historia/campanas/independencia.md).
type Place = { readonly x: number; readonly z: number };
type Troops = { kind: UnitKind; count: number; tag?: string }[];
const at = (p: Place, dx = 0, dz = 0): MissionPoint => ({ dx: p.x + dx, dz: p.z + dz });
const spot = (p: Place, dx = 0, dz = 0): Place => ({ x: p.x + dx, z: p.z + dz });
const norm = (p: Place) => ({ x: p.x / INDEPENDENCE_SIZE, z: p.z / INDEPENDENCE_SIZE });
const P = INDEPENDENCE_PLACES;

const BOLIVAR = 'Simón Bolívar';
const SUCRE = 'Antonio José de Sucre';
const MILLER = 'Guillermo Miller';
const NECOCHEA = 'Mariano Necochea';
const CORDOVA = 'José María Córdova';
const LARA = 'Jacinto Lara';
const LA_MAR = 'José de La Mar';
const CANTERAC = 'José de Canterac';

const { ARTILLERY, CAVALRY, MUSKETEER, PATRIOTA_MONTONERA, REALISTA_DRAGON, RIFLEMAN, SOLDIER, WORKER } = UnitKind;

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
/** They break and run. */
const flee = (owner: 0 | 1, entityTag: string, pos: MissionPoint): TriggerEffect => ({
  type: 'withdraw',
  owner,
  entityTag,
  pos,
  rout: true,
});
const gone = (owner: 0 | 1, ...tags: string[]): TriggerEffect[] =>
  tags.map((entityTag) => ({ type: 'withdraw', owner, entityTag, pos: at(P.quinua), disband: true }));
/** A whole side leaves the board, or whoever of it stands near a place. */
const clear = (owner: 0 | 1, from?: Place, radius?: number): TriggerEffect => ({
  type: 'withdraw',
  owner,
  pos: at(P.quinua),
  disband: true,
  ...(from ? { from: at(from), radius } : {}),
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
/** King's men who stand at a place. */
const post = (place: MissionPoint, units: Troops, radius = 4): TriggerEffect => ({
  type: 'wave',
  owner: 1,
  units,
  pos: place,
  objective: 'position',
  radius,
  quiet: true,
});
/** King's men who come and keep coming. */
const column = (spawn: MissionPoint, target: MissionPoint, units: Troops, tactic?: WaveTactic): TriggerEffect => ({
  type: 'wave',
  owner: 1,
  units,
  pos: target,
  spawn,
  target,
  formation: 'line',
  ...(tactic ? { tactic } : {}),
  press: true,
  quiet: true,
});
const look = (p: Place, zoom = 56): TriggerEffect => ({ type: 'camera', pos: at(p), reveal: 34, zoom, seconds: 2.5 });
const splash = (p: Place, dx = 0, dz = 0): TriggerEffect => ({
  type: 'strike',
  pos: at(p, dx, dz),
  radius: 0,
  damage: 0,
  miss: true,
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
const wait = (id: string, time: number, title: string): ObjectiveDef => ({
  id,
  kind: 'wait',
  time,
  hidden: true,
  optional: true,
  title,
});
/** Something that has happened, for what follows from it: completed by the script, never shown. */
const mark = (id: string): ObjectiveDef => wait(id, 0, 'La Independencia');

/** Either squadron can wait behind; Suárez's did. */
const RESERVES = [
  {
    id: 'a1_suarez',
    other: 'a1_bruix',
    tag: 'husares_peru',
    chief: 'suarez',
    name: 'Isidoro Suárez',
    men: 8,
    call: {
      label: 'Que espere Suárez',
      hint: 'Los Húsares del Perú: 8 jinetes detrás de la loma. La primera línea saldrá con 18.',
    },
    title: 'Acto I · Deja atrás a los Húsares del Perú',
    names: 'los Húsares del Perú',
  },
  {
    id: 'a1_bruix',
    other: 'a1_suarez',
    tag: 'granaderos_andes',
    chief: 'bruix',
    name: 'Alejo Bruix',
    men: 6,
    call: {
      label: 'Que espere Bruix',
      hint: 'Los Granaderos de los Andes: 6 jinetes detrás de la loma. La primera línea saldrá con 20.',
    },
    title: 'Acto I · Deja atrás a los Granaderos de los Andes',
    names: 'los Granaderos de los Andes',
  },
] as const;
const COLOMBIANS = ['granaderos_colombia', 'husares_colombia'] as const;
const FRONT = [...COLOMBIANS, ...RESERVES.map((r) => r.tag), ...RESERVES.map((r) => r.chief), 'miller', 'silva'];

/** What the rearguard has time to bring over. */
const LOADS = [
  {
    id: 'a3_canon',
    other: 'a3_parque',
    tag: 'canon',
    saved: 'a3_va_canon',
    title: 'Acto III · Salva el segundo cañón',
    call: { label: 'El cañón', hint: 'Dos piezas en la pampa de Quinua en vez de una. La munición se queda aquí.' },
    text: '—El cañón ha pasado. El parque se queda en la otra orilla.',
  },
  {
    id: 'a3_parque',
    other: 'a3_canon',
    tag: 'arrieros',
    saved: 'a3_va_parque',
    title: 'Acto III · Salva las mulas del parque',
    call: { label: 'Las mulas del parque', hint: 'Más cartuchos para el último día. El segundo cañón se queda aquí.' },
    text: '—Las mulas han pasado, con sus cajas. El cañón se queda.',
  },
] as const;

/** Where Lara's battalion sleeps. */
const CAMPS = [
  {
    id: 'a4_izquierda',
    other: 'a4_centro',
    place: spot(P.izquierda, -10, 4),
    title: 'Acto IV · Deja la reserva de Lara a la izquierda',
    call: {
      label: 'A la izquierda, con La Mar',
      hint: 'Junto al barranco del norte. Si alguien lo cruza, encontrará a 10 hombres más.',
    },
  },
  {
    id: 'a4_centro',
    other: 'a4_izquierda',
    place: spot(P.pampa, -8, 8),
    title: 'Acto IV · Deja la reserva de Lara en el centro',
    call: {
      label: 'Al centro, con Córdova',
      hint: 'Diez hombres más para la carga. La izquierda tendrá que sostenerse sola.',
    },
  },
] as const;

/** The path of the pursuit, and the slope the divisions come down. */
const PURSUIT = { x: 72, z: 122 } as const;
const SLOPE = { x: 282, z: 238 } as const;
/** Fewer than these cannot win the day at Quinua. */
const HELD = 7;

export const m8Independencia: MissionDef = {
  id: 'm8_independencia',
  commanders: ['bolivar', 'sucre', 'miller'],
  title: 'La Independencia',
  subtitle: 'Junín–Ayacucho · 1824',
  history:
    'San Martín proclamó la independencia en Lima en 1821, pero en 1824 el virrey La Serna sigue dueño de la sierra y sus tropas han recuperado Lima y el Callao. Bolívar ha rehecho en el norte un ejército de peruanos y grancolombianos, con jinetes que cruzaron los Andes con San Martín.\n' +
    'De agosto a diciembre lo llevas de la revista de Rancas a Junín, por la quebrada de Corpahuaico, y hasta la pampa de Quinua, donde se decide la guerra.',
  victory:
    'La batalla duró poco más de una hora. La Serna, herido, pasa la noche en una choza de Quinua, y Canterac capitula en nombre del ejército del rey. Los patriotas cuentan 370 muertos; los realistas, entre 1.400 y 1.800. Muchos de los soldados que murieron en los dos bandos habían nacido en el Perú. En el Callao, Rodil no acepta la capitulación y resistirá hasta enero de 1826.',
  defeat: 'El ejército se deshace en la sierra. El virrey conserva el Perú, y la guerra tendrá que empezar otra vez.',
  period: HistoricalPeriod.INDEPENDENCE,
  periodNote: 'La misión se sitúa entre el 2 de agosto y el 9 de diciembre de 1824',
  narrator: 'Crónica de la campaña',
  playerCiv: CivId.PATRIOTAS,
  enemyCiv: CivId.REALISTAS,
  playerName: 'Ejército Unido Libertador',
  enemyName: 'Ejército del virrey',
  map: { seed: 1824, type: 'andes', size: INDEPENDENCE_SIZE },
  region: 'high_andes',
  layout: {
    labels: [
      { text: 'Pampa de Rancas', ...norm(spot(P.rancas, 0, -20)), kind: 'region' },
      { text: 'Lago de Reyes', ...norm(P.lago), kind: 'water' },
      { text: 'Pampa de Junín', ...norm(spot(P.llano, 14, 10)), kind: 'region' },
      { text: 'Matará', ...norm(P.matara), kind: 'region' },
      { text: 'Corpahuaico', ...norm(spot(P.vado, 2, 22)), kind: 'region' },
      { text: 'Quinua', ...norm(P.quinua), kind: 'settlement' },
      { text: 'Pampa de Ayacucho', ...norm(P.pampa), kind: 'region' },
      { text: 'Condorcunca', ...norm(P.cumbre), kind: 'region' },
    ],
    base: norm(P.rancas),
    opening: norm(spot(P.rancas, 0, 6)),
    enemyBase: norm(P.cumbre),
    discoveries: [
      { heritageId: 'rancas_viveres' },
      { heritageId: 'independence_chapel' },
      { heritageId: 'quinua_vivac' },
    ],
    site: {
      id: 'independence_site',
      y: 8.2,
      heightField: INDEPENDENCE_HEIGHTFIELD,
      focus: norm(P.quinua),
      keepout: [
        ...[P.rancas, P.quinua, P.pampa, P.izquierda, P.derecha, P.pie].map((p) => ({
          ...norm(p),
          rx: 0.08,
          rz: 0.08,
        })),
        ...[P.herreria, P.socavon, P.cobertizo, P.estrecho, P.salida, P.llano, P.abrigo, P.ceja, P.vado, P.chonta].map(
          (p) => ({ ...norm(p), rx: 0.05, rz: 0.05 }),
        ),
      ],
      buildKeepout: [{ ...norm(P.quinua), rx: 0.09, rz: 0.09 }],
    },
    roads: [
      { from: at(P.rancas, 14, 0), to: at(P.cobertizo, 0, 9), width: 3 },
      { from: at(P.rancas, -8, 14), to: at(P.herreria, 4, 4), width: 2.5 },
      { from: at(P.herreria), to: at(P.socavon, 10, -4), width: 2 },
      { from: at(P.socavon, 10, -4), to: at(P.estrecho), width: 3 },
      { from: at(P.estrecho), to: at(P.salida), width: 3 },
      { from: at(P.salida), to: at(P.canterac), width: 3 },
      { from: at(P.canterac), to: at(P.tarma, 24, 0), width: 3 },
      { from: at(P.estrecho), to: { dx: 34, dz: 172 }, width: 2.5 },
      { from: { dx: 34, dz: 172 }, to: at(P.matara), width: 2.5 },
      { from: at(P.matara), to: at(P.ceja), width: 3 },
      { from: at(P.ceja), to: at(P.orilla), width: 2.5 },
      { from: at(P.orilla), to: at(P.quinua), width: 3 },
      { from: at(P.quinua, 10, 0), to: at(P.pampa), width: 2.5 },
    ],
  },
  // Puna at four thousand metres and the short grass of Quinua: ichu, stones and no trees.
  mapOverrides: {
    vegetationKit: 'andes',
    vegetation: {
      density: 0,
      coverStyle: 'caral',
      wild: { dry: 0.85, highland: true },
      groundCover: 1.2,
      groundCoverWeights: { grass: 0.5, ichu: 1.8, fern: 0, pebble: 0.5, gravel: 0.4 },
    },
    resources: { tree: 0, mine: 0, well: 0, berry: 0, hunt: 0, fishing: 0, scatter: 0 },
    culturalLandscape: null,
  },
  atmosphere: {
    fogDensity: 0.0009,
    sunWarmth: 1.0,
    skyTint: '#c9d6dc',
    naturalLight: { bounce: '#8a8468', ground: { trodden: '#8f7b5c', tilled: '#6c5a3d' } },
  },
  timeOfDay: 'morning',
  startingEra: Era.REPUBLIC,
  unitSpeedScale: 0.75,
  startingResources: { food: 0, wood: 0, silver: 260, stone: 0 },
  start: {
    playerBase: false,
    enemyBase: false,
    enemyOpeningUnits: false,
    openingUnits: false,
    units: [
      { kind: CAVALRY, dx: 2, dz: 2, count: 1, tag: 'miller' },
      { kind: CAVALRY, dx: 6, dz: 0, count: 6, tag: 'granaderos_colombia' },
      { kind: CAVALRY, dx: -6, dz: 0, count: 6, tag: 'husares_colombia' },
      { kind: CAVALRY, dx: 12, dz: 6, count: 1, tag: 'suarez' },
      { kind: CAVALRY, dx: 14, dz: 4, count: 8, tag: 'husares_peru' },
      { kind: CAVALRY, dx: -12, dz: 6, count: 1, tag: 'bruix' },
      { kind: CAVALRY, dx: -14, dz: 4, count: 6, tag: 'granaderos_andes' },
    ],
  },
  enemy: { active: true, difficulty: 'normal', aggression: 0.8, economy: false, attacks: false, scripted: true },
  tutorial: true,
  modelMission: true,
  introStyle: 'cinema',
  intro: [
    {
      kicker: 'Sierra del Perú · agosto de 1824',
      title: 'El último ejército del rey',
      text: 'Diez años de guerra, y el virrey La Serna aún gobierna desde el Cusco. Ha recuperado Lima y el Callao, y Canterac espera en el valle del Mantaro con unos ocho mil hombres. Es el mayor ejército español que queda en América del Sur.',
      seconds: 16,
      source: 'docs/historia/campanas/independencia.md',
      image: 'media/independencia/cine-junin.webp',
      motion: 'push',
    },
    {
      kicker: 'De agosto a diciembre',
      title: 'Cuatro lugares',
      text: 'En Rancas el ejército pasa revista. En la pampa de Junín la caballería tendrá que salir por un paso estrecho. Meses después, en la quebrada de Corpahuaico, los realistas caerán sobre la retaguardia. Y en la pampa de Quinua, bajo el Condorcunca, nadie podrá ya retirarse.',
      seconds: 18,
      source: 'docs/historia/campanas/independencia.md',
      map: {
        view: { x: 0, z: 0, size: 320 },
        marks: [
          { x: P.rancas.x, z: P.rancas.z - 8, label: 'Rancas', side: 'player' },
          { x: P.llano.x, z: P.llano.z + 8, label: 'Junín', side: 'place', delay: 0.6 },
          { x: P.vado.x, z: P.vado.z + 10, label: 'Corpahuaico', side: 'place', delay: 1.1 },
          { x: P.pampa.x - 8, z: P.pampa.z + 10, label: 'Quinua', side: 'place', delay: 1.6 },
          { x: P.cumbre.x - 10, z: P.cumbre.z - 12, label: 'La Serna', side: 'enemy', delay: 6.4 },
        ],
        routes: [
          {
            side: 'player',
            label: 'La caballería',
            points: [P.herreria, P.estrecho, P.salida].map(({ x, z }) => ({ x, z })),
            delay: 2,
          },
          {
            side: 'enemy',
            label: 'Canterac',
            points: [P.canterac, P.llano].map(({ x, z }) => ({ x, z })),
            delay: 3.2,
          },
          {
            side: 'player',
            label: 'Sucre',
            dashed: true,
            points: [P.matara, P.ceja, P.orilla, P.quinua].map(({ x, z }) => ({ x, z })),
            delay: 4.6,
            draw: 2.4,
          },
        ],
      },
    },
    {
      kicker: 'Tu mando',
      title: 'Elegir el momento',
      text: 'No levantarás casas ni tropas: es un ejército en marcha. En Junín y en Quinua la batalla la decide una orden dada a tiempo. Demasiado pronto, el enemigo aún está formado. Demasiado tarde, ya no queda a quién socorrer.',
      seconds: 14,
      source: 'docs/historia/campanas/independencia.md',
      image: 'media/independencia/cine-ayacucho.webp',
      motion: 'pan-right',
    },
  ],
  epilogueImage: 'media/independencia/intro-epilogo.webp',
  allowedUnits: [],
  allowedBuildings: [],
  allowedTechs: [],
  // Junín was lance and sabre; in 1824 the line carried the smoothbore flintlock, the rifle was one battalion's.
  unitNames: {
    [CAVALRY]: 'Lancero',
    [PATRIOTA_MONTONERA]: 'Montonero',
    [RIFLEMAN]: 'Fusilero',
    [ARTILLERY]: 'Cañón de a cuatro',
    [WORKER]: 'Arriero',
  },
  unitDescriptions: {
    [CAVALRY]: 'Jinete con lanza y sable: granaderos y húsares del Ejército Unido. En Junín no se disparó un tiro.',
    [RIFLEMAN]: 'Infantería de línea con fusil de chispa y bayoneta: batallones peruanos y grancolombianos.',
    [ARTILLERY]: 'Pieza ligera que se lleva a lomo de mula. Sucre llegó con una sola a Quinua.',
    [PATRIOTA_MONTONERA]:
      'Guerrillero de la sierra. Rodea al enemigo, le corta las noticias y se dispersa si lo persiguen.',
  },
  resourceNames: { silver: 'Cartuchos' },
  resourceIcons: { silver: '🧨' },
  commanderRoles: {
    bolivar: 'Perú y Colombia · manda en Junín',
    sucre: 'Perú y Colombia · manda en Ayacucho',
    miller: 'Perú · caballería',
  },
  tagNames: {
    silva: 'Laurencio Silva',
    necochea: NECOCHEA,
    suarez: 'Isidoro Suárez',
    bruix: 'Alejo Bruix',
    lara: LARA,
    cordova: CORDOVA,
    la_mar: LA_MAR,
    canterac: CANTERAC,
    la_serna: 'José de La Serna',
    captor: 'Jinete del rey',
    granaderos_colombia: 'Granadero de Colombia',
    husares_colombia: 'Húsar de Colombia',
    husares_peru: 'Húsar del Perú',
    granaderos_andes: 'Granadero de los Andes',
    husares_junin: 'Húsar de Junín',
    montoneros: 'Montonero',
    division_la_mar: 'Soldado de la división peruana',
    division_cordova: 'Soldado de la división Córdova',
    rifles: 'Soldado del batallón Rifles',
    vargas: 'Soldado del batallón Vargas',
    vencedores: 'Soldado del batallón Vencedores',
    arrieros: 'Arriero del parque',
    canon: 'Cañón de a cuatro',
    pieza: 'Cañón de a cuatro',
    banda: 'Músico de batallón',
    tur_patria: 'Teniente coronel Tur',
    tur_rey: 'Brigadier Tur',
    caballeria_real: 'Jinete de Canterac',
    infanteria_real: 'Infante de Canterac',
    division_valdes: 'Soldado de Valdés',
    canones_valdes: 'Cañón de Valdés',
    centro_real: 'Soldado del virrey',
    piezas_real: 'Cañón del virrey',
    canones_real: 'Artillero del virrey',
    guardia_real: 'Guardia del virrey',
    avanzada: 'Cazador del virrey',
  },
  // None of them died in these two battles.
  fates: {
    miller: 'wounded',
    suarez: 'wounded',
    bruix: 'wounded',
    silva: 'wounded',
    sucre: 'wounded',
    cordova: 'wounded',
    la_mar: 'wounded',
    lara: 'wounded',
    la_serna: 'captive',
  },
  bystanders: [
    { tag: 'bolivar' },
    { tag: 'necochea' },
    { tag: 'canon', until: 'a5_manana' },
    { tag: 'arrieros' },
    { tag: 'tur_patria' },
    { tag: 'tur_rey' },
    { tag: 'infanteria_real' },
    { tag: 'canterac' },
    // He watches from the summit until he is taken.
    { tag: 'la_serna' },
    // The king's guns fire by the script, so that taking them is what silences them.
    { tag: 'piezas_real' },
    { tag: 'canones_valdes' },
    // Out of sight behind the hillock until the word is given.
    { tag: 'reserva', until: 'a2_carga' },
  ],
  ammunition: {
    resource: 'silver',
    kinds: [RIFLEMAN],
    perShot: 2,
    crates: [
      {
        pos: { dx: INDEPENDENCE_SIZE / 2, dz: INDEPENDENCE_SIZE / 2 },
        radius: 400,
        from: 'a0_campana',
        until: 'a5_manana',
      },
    ],
  },
  lookouts: [
    // The montoneros ring the royalists: the plain of Junín is watched from the first day.
    { pos: { dx: 120, dz: 96 }, radius: 124, from: 400, opens: 'a0_campana', closes: 'a2_noche' },
    { pos: { dx: 78, dz: 262 }, radius: 82, from: 400, opens: 'a2_noche', closes: 'a3_noche' },
    { pos: { dx: 236, dz: 236 }, radius: 96, from: 400, opens: 'a3_noche', closes: 'a4_tur' },
    // By night, their fires and the foot of the hill.
    { pos: { dx: 246, dz: 238 }, radius: 48, from: 400, opens: 'a4_tur', closes: 'a5_manana' },
    { pos: { dx: 240, dz: 234 }, radius: 104, from: 400, opens: 'a5_manana', closes: 'a5_fin' },
    { pos: at(P.pie), radius: 60, from: 400, opens: 'a5_fin', closes: 'a5_paz' },
  ],
  fires: [{ objectiveId: 'a0_campana', pos: at(P.herreria, 5, 2), count: 2, height: 0.3, until: 'a2_sale' }],
  markers: [
    { kind: 'brook', path: INDEPENDENCE_RIVULET, width: 1.8, look: 'rivulet' },
    // The patriots' nights in the open: at the review ground until they march, and behind their line at Quinua.
    { kind: 'camp', open: true, at: RANCAS_MESSES, until: 'a2_sale' },
    { kind: 'camp', open: true, at: QUINUA_MESSES, from: 'a4_quinua' },
    { kind: 'pirca', a: spot(P.casa, -7, 6), b: spot(P.casa, 8, 7) },
    { kind: 'crates', at: [spot(P.ceja, -10, -8), spot(P.ceja, -8, -10)], until: 'a3_noche' },
    {
      kind: 'camp',
      at: [spot(P.cumbre, -6, -22), spot(P.cumbre, -7, -4), spot(P.cumbre, -5, 12), spot(P.cumbre, -6, 26)],
      from: 'a4_quinua',
      until: 'a5_manana',
    },
    {
      kind: 'camp',
      open: true,
      at: [spot(P.pampa, -14, -14), spot(P.pampa, -16, 2), spot(P.pampa, -14, 18)],
      from: 'a4_tur',
      until: 'a5_manana',
    },
  ],
  objectives: [
    ...['a0_campana', 'a2_sale', 'a2_rebasa', 'a3_noche', 'a5_manana', 'a5_fin', ...LOADS.map((l) => l.saved)].map(
      mark,
    ),
    // --- Act I: Rancas ---
    {
      ...stand(
        'a1_socavon',
        at(INDEPENDENCE_SOCAVON_FRONT),
        9,
        4,
        5,
        'Acto I · Saca la cebada de la mina: 4 jinetes en el socavón',
      ),
      hidden: false,
    },
    {
      ...stand(
        'a1_cobertizo',
        at(INDEPENDENCE_COBERTIZO_FRONT),
        9,
        4,
        5,
        'Acto I · Carga maíz en el cobertizo del camino: 4 jinetes',
      ),
      hidden: false,
    },
    stand('a1_herraje', at(P.herreria, 2, 6), 11, 8, 14, 'Acto I · Hierra los caballos: 8 jinetes en la herrería'),
    stand('a1_revista', at(P.rancas), 15, 18, 3, 'Acto I · Forma la caballería ante Bolívar: 18 jinetes'),
    ...RESERVES.map((r): ObjectiveDef => ({
      id: r.id,
      kind: 'signal',
      group: 'reserva',
      hidden: true,
      title: r.title,
      call: r.call,
    })),
    // --- Act II: Junín ---
    {
      // Whoever lingers in the strait meets Canterac there: it costs the ground, not the mission.
      ...stand('a2_salir', at(P.salida, 6, 0), 14, 10, 1, 'Acto II · Saca a la caballería al llano: 10 jinetes'),
      optional: true,
      reward: 'Canterac os encontrará en el llano y no en el paso',
    },
    wait('a2_reloj', 34, 'Acto II · Canterac los ha visto'),
    wait('a2_choque', 7, 'Acto II · Lanza contra lanza'),
    wait('a2_tarde', 20, 'Acto II · Los alcanzan en el pantano'),
    {
      id: 'a2_carga',
      kind: 'signal',
      hidden: true,
      title: 'Acto II · Lanza a la reserva cuando estén en el pantano',
      call: {
        label: '¡A la carga!',
        hint: 'Espera a que los perseguidores entren en el pantano, de espaldas a la loma.',
      },
    },
    {
      id: 'a2_caballeria',
      kind: 'destroy',
      entityTag: 'caballeria_real',
      routCounts: true,
      hidden: true,
      title: 'Acto II · Rompe a la caballería de Canterac',
    },
    {
      id: 'a2_necochea',
      kind: 'destroy',
      entityTag: 'captor',
      hidden: true,
      optional: true,
      deadline: 60,
      title: 'Acto II · Alcanza al jinete que se lleva a Necochea',
      reward: 'Necochea vuelve con los suyos',
    },
    wait('a2_relato', 9, 'Acto II · Necochea vuelve'),
    wait('a2_noche', 34, 'Acto II · Cae la noche en la pampa'),
    // --- Act III: Corpahuaico ---
    {
      id: 'a3_tarde',
      kind: 'wait',
      time: 125,
      countdown: 'always',
      hidden: true,
      title: 'Acto III · Hasta que anochezca. Quien no haya cruzado se queda',
    },
    {
      ...stand('a3_cruza', at(P.orilla), 18, 24, 1, 'Acto III · Pasa la quebrada: 24 hombres en la otra orilla'),
      optional: true,
      reward: 'Los que crucen pelearán en Quinua',
    },
    ...LOADS.map((l): ObjectiveDef => ({
      id: l.id,
      kind: 'signal',
      group: 'bagaje',
      hidden: true,
      title: l.title,
      call: l.call,
    })),
    {
      ...stand('a3_ceja', at(P.ceja), 17, 4, 44, 'Acto III · Aguanta en el borde mientras pasa la carga: 4 hombres'),
      optional: true,
      reward: 'La carga llegará a la otra orilla',
    },
    wait('a3_ultimos', 26, 'Acto III · Los últimos bajan a la quebrada'),
    // --- Act IV: the night of the 8th ---
    stand('a4_quinua', at(P.quinua, 18, 0), 18, 8, 2, 'Acto IV · Marcha a la pampa de Quinua: 8 hombres'),
    wait('a3_duda', 30, 'Acto III · Lara espera una respuesta'),
    wait('a4_tur', 15, 'Acto IV · Dos hermanos entre las dos líneas'),
    {
      ...stand(
        'a4_ruido',
        at(P.pie, -2, 0),
        13,
        6,
        38,
        'Acto IV · Lleva las bandas al pie del cerro y que no callen: 6 hombres',
      ),
      leadTag: 'banda',
    },
    ...CAMPS.map((c): ObjectiveDef => ({
      id: c.id,
      kind: 'signal',
      group: 'reserva_lara',
      hidden: true,
      title: c.title,
      call: c.call,
    })),
    // --- Act V: Ayacucho ---
    stand('a5_izquierda', at(P.izquierda), 17, 4, 80, 'Acto V · Sostén la izquierda contra Valdés: 4 hombres'),
    wait('a5_bajan', 24, 'Acto V · Bajan del Condorcunca'),
    wait('a5_formados', 48, 'Acto V · Han formado en el llano'),
    {
      id: 'a5_cordova',
      kind: 'signal',
      hidden: true,
      optional: true,
      reward: 'El enemigo no llega a formar en la pampa',
      title: 'Acto V · Lanza a Córdova cuando haya bajado la mitad',
      call: {
        label: '¡Paso de vencedores!',
        hint: 'Con la mitad abajo no podrán formar. Si esperas demasiado, tendrás delante a todo un ejército en línea.',
      },
    },
    {
      id: 'a5_centro',
      kind: 'destroy',
      entityTag: 'centro_real',
      routCounts: true,
      hidden: true,
      title: 'Acto V · Rompe a las divisiones que bajan',
    },
    {
      ...stand('a5_canones', at(P.bateria), 11, 4, 3, 'Acto V · Toma los cañones de la ladera: 4 hombres'),
      clearEnemies: true,
      optional: true,
      reward: 'Dejan de tirar sobre la pampa',
    },
    {
      ...stand('a5_virrey', at(P.cumbre, -10, 0), 13, 4, 2, 'Acto V · Sube y toma prisionero al virrey: 4 hombres'),
      clearEnemies: true,
      clearRadius: 9,
    },
    { ...wait('a5_paz', 17, 'Acto V · Canterac baja a pedir condiciones'), optional: false },
  ],
  triggers: [
    // --- Act I ---
    {
      id: 't_campana',
      condition: { type: 'time', seconds: 0.3 },
      effects: [
        { type: 'explore', pos: { dx: INDEPENDENCE_SIZE / 2, dz: INDEPENDENCE_SIZE / 2 }, radius: INDEPENDENCE_SIZE },
        close('a0_campana'),
        join(at(P.rancas, 0, -5), [{ kind: CAVALRY, count: 1, tag: 'bolivar' }], 1),
      ],
    },
    {
      id: 't_viveres',
      condition: { type: 'time', seconds: 3 },
      effects: [
        say(
          MILLER,
          '—Hay cebada escondida en una mina abandonada y maíz en los cobertizos del camino. Mandad una partida a cada sitio.',
          8,
        ),
      ],
    },
    {
      id: 't_herraje',
      condition: done('a1_socavon'),
      requiresAll: ['a1_cobertizo'],
      effects: [
        say(
          MILLER,
          '—Pienso hay. Ahora, los cascos: hemos fundido casi todas las armas de fuego de la caballería para hacer clavos y herraduras.',
          8,
        ),
        open('a1_herraje'),
        look(P.herreria, 46),
      ],
    },
    {
      id: 't_montoneros',
      condition: done('a1_herraje'),
      effects: [
        join(at(P.herreria, -8, 12), [{ kind: PATRIOTA_MONTONERA, count: 5, tag: 'montoneros' }], 4),
        tell(
          'Bajan de los cerros los montoneros que rodean a Canterac: traen noticias. Ha salido de Jauja y viene al norte.',
          7,
        ),
        open('a1_revista'),
      ],
    },
    {
      id: 't_revista',
      condition: done('a1_revista'),
      effects: [
        look(P.rancas, 44),
        say(
          BOLIVAR,
          '—¡Soldados! Vais a completar la obra más grande que el cielo ha podido encargar a los hombres: la de salvar un mundo entero de la esclavitud.',
          9,
        ),
        say(
          MILLER,
          '—El llano de Junín se abre tras un paso estrecho, mi general. Conviene que un escuadrón se quede atrás.',
          7,
        ),
        ...RESERVES.map((r) => open(r.id)),
      ],
    },
    // --- Act II ---
    ...RESERVES.map((r): TriggerDef => {
      const front = RESERVES.find((o) => o.id !== r.id)!;
      return {
        id: `t_acto2_${r.id}`,
        condition: done(r.id),
        unlessAny: [r.other],
        effects: [
          close(r.other, 'fail'),
          clear(0),
          { type: 'site_phase', phase: 'sierra' },
          {
            type: 'act',
            kicker: 'Acto II · 6 de agosto de 1824, cuatro de la tarde',
            title: 'Junín',
            image: 'media/independencia/intro-junin.webp',
            text: 'Canterac se retira por el llano. La infantería patriota viene dos leguas atrás: solo la caballería puede alcanzarlo, y tiene que pasar entre el cerro y el pantano de uno en uno.',
          },
          join(at(P.altura), [{ kind: CAVALRY, count: 1, tag: 'bolivar' }], 1),
          join(
            at(P.estrecho, 6, 0),
            [
              { kind: CAVALRY, count: 1, tag: 'necochea' },
              { kind: CAVALRY, count: 1, tag: 'miller' },
            ],
            2,
          ),
          join(
            at(P.estrecho),
            [
              { kind: CAVALRY, count: 1, tag: 'silva' },
              { kind: CAVALRY, count: 5, tag: 'granaderos_colombia' },
              { kind: CAVALRY, count: 5, tag: 'husares_colombia' },
              { kind: CAVALRY, count: 1, tag: front.chief },
              { kind: CAVALRY, count: front.men - 1, tag: front.tag },
            ],
            7,
          ),
          join(at(P.abrigo), [{ kind: CAVALRY, count: r.men, tag: 'reserva' }], 4),
          post(at(P.canterac), [{ kind: REALISTA_DRAGON, count: 20, tag: 'espera' }], 9),
          post(at(P.canterac, 24, 0), [{ kind: SOLDIER, count: 14, tag: 'infanteria_real' }], 7),
          walk(1, 'infanteria_real', at(P.tarma, 22, 0)),
          walk(0, 'necochea', at(P.salida, 12, 0)),
          look(P.salida, 62),
          say(NECOCHEA, '—¡Al llano, al trote! Se nos van.', 5),
          open('a2_salir'),
          beat('a2_reloj'),
        ],
      };
    }),
    // Out on the plain or still coming out of the strait: he does not wait for them to form.
    ...['a2_salir', 'a2_reloj'].map((id): TriggerDef => ({
      id: `t_sale_${id}`,
      condition: done(id),
      unlessAny: ['a2_sale'],
      effects: [close('a2_sale')],
    })),
    {
      id: 't_canterac',
      condition: done('a2_sale'),
      effects: [
        ...gone(1, 'espera'),
        column(
          at(P.canterac),
          at(P.estrecho, 14, 0),
          [
            { kind: REALISTA_DRAGON, count: 17, tag: 'caballeria_real' },
            { kind: CAVALRY, count: 9, tag: 'caballeria_real' },
          ],
          { kind: 'charge', standoff: 35 },
        ),
        look(P.llano, 62),
        shout(NECOCHEA, '—¡Vuelven! ¡Canterac carga con toda su caballería! ¡Formad!', 5),
      ],
    },
    {
      id: 't_choque',
      condition: { type: 'enemy_in_area', pos: at(P.salida, 8, 0), radius: 16 },
      requiresAll: ['a2_sale'],
      effects: [beat('a2_choque')],
    },
    {
      id: 't_rota',
      condition: done('a2_choque'),
      effects: [
        close('a2_salir', 'fail'),
        ...FRONT.map((tag) => flee(0, tag, at(P.estrecho, -4, 0))),
        shout(MILLER, '—¡No hay sitio para desplegar! ¡Nos arrollan! ¡Al paso, atrás!', 5),
        open('a2_carga'),
        // Necochea is down with seven wounds; a king's man carries him off on his own horse.
        ...gone(0, 'necochea'),
        join(at(P.llano, -10, -6), [{ kind: CAVALRY, count: 1, tag: 'necochea' }], 1),
        post(at(P.llano, -8, -6), [{ kind: REALISTA_DRAGON, count: 1, tag: 'captor' }], 1),
        walk(0, 'necochea', at(P.tarma), 0.8),
        walk(1, 'captor', at(P.tarma), 0.8),
      ],
    },
    {
      id: 't_rebasa',
      condition: { type: 'enemy_in_area', pos: at(PURSUIT), radius: 12 },
      requiresAll: ['a2_choque'],
      effects: [
        close('a2_rebasa'),
        beat('a2_tarde'),
        tell('Los perseguidores entran en el pantano revueltos y sin orden. Nadie mira hacia la loma.', 5),
      ],
    },
    {
      id: 't_carga_pronto',
      condition: done('a2_carga'),
      unlessAny: ['a2_rebasa'],
      effects: [
        // Eight men against an unbroken line, lance to lance.
        { type: 'strike', owner: 0, entityTag: 'reserva', pos: at(P.salida), radius: 40, damage: 110, quiet: true },
        shout(MILLER, '—¡Demasiado pronto! ¡Aún vienen formados!', 5),
      ],
    },
    {
      id: 't_carga_a_tiempo',
      condition: done('a2_carga'),
      requiresAll: ['a2_rebasa'],
      unlessAny: ['a2_tarde'],
      effects: [
        // Taken from behind by men they had not seen.
        { type: 'strike', entityTag: 'caballeria_real', pos: at(PURSUIT), radius: 34, damage: 48, quiet: true },
        ...FRONT.map((entityTag): TriggerEffect => ({ type: 'rest', entityTag })),
        shout(MILLER, '—¡Caen sobre su espalda! ¡Volved caras! ¡Todos con ellos!', 6),
      ],
    },
    {
      id: 't_carga_tarde',
      condition: done('a2_carga'),
      requiresAll: ['a2_tarde'],
      effects: [
        ...COLOMBIANS.map((entityTag): TriggerEffect => ({
          type: 'strike',
          owner: 0,
          entityTag,
          pos: at(PURSUIT),
          radius: 40,
          damage: 40,
          quiet: true,
        })),
        shout(MILLER, '—¡Al fin! ¡Quedamos muy pocos en el pantano!', 5),
      ],
    },
    {
      id: 't_carga',
      condition: done('a2_carga'),
      effects: [open('a2_caballeria'), open('a2_necochea')],
    },
    {
      id: 't_necochea',
      condition: done('a2_necochea'),
      effects: [
        say(
          NECOCHEA,
          '—Ese hombre sirvió conmigo en el Ejército de los Andes. Me reconoció y me salvó la vida. No podíais saberlo.',
          8,
        ),
        walk(0, 'necochea', at(P.salida)),
        beat('a2_relato'),
      ],
    },
    // Nothing is left to wait for.
    {
      id: 't_anochece',
      condition: done('a2_relato'),
      requiresAll: ['a2_caballeria'],
      effects: [close('a2_noche')],
    },
    {
      id: 't_necochea_perdido',
      condition: { type: 'objective', objectiveId: 'a2_necochea', state: 'failed' },
      effects: [...gone(1, 'captor'), ...gone(0, 'necochea')],
    },
    {
      id: 't_junin',
      condition: done('a2_caballeria'),
      effects: [
        flee(1, 'caballeria_real', at(P.tarma)),
        tell(
          'En tres cuartos de hora no ha sonado un tiro: solo lanza y sable. La caballería del rey huye hasta las bayonetas de su infantería.',
          8,
        ),
        beat('a2_noche'),
      ],
    },
    {
      id: 't_junin_deshecha',
      condition: { type: 'army_below', count: 4 },
      requiresAll: ['a2_carga'],
      unlessAny: ['a2_caballeria'],
      effects: [
        {
          type: 'defeat',
          text: 'La caballería patriota muere en el pantano de Junín. Lanza a la reserva cuando los perseguidores hayan entrado en él, ni antes ni mucho después.',
        },
      ],
    },
    // --- Act III ---
    {
      id: 't_acto3',
      condition: done('a2_noche'),
      effects: [
        close('a2_necochea', 'fail'),
        clear(0),
        clear(1),
        {
          type: 'act',
          kicker: 'Acto III · 3 de diciembre de 1824',
          title: 'La retirada',
          pause: true,
          image: 'media/independencia/intro-corpahuaico.webp',
          text: 'Aquella noche el frío de la puna mató a casi todos los heridos de los dos bandos. Los Húsares del Perú se llaman desde entonces Húsares de Junín. En octubre Bolívar vuelve a la costa y deja el ejército a Sucre. La Serna ha reunido en el Cusco a todos los suyos y lleva semanas rodeándolo por los cerros. En los pueblos de Huanta y Huando hay quien pelea por el rey: han matado a enfermos y escoltas. Hoy hay que cruzar la quebrada de Corpahuaico.',
        },
        join(
          at(P.matara),
          [
            { kind: CAVALRY, count: 1, tag: 'sucre' },
            { kind: RIFLEMAN, count: 1, tag: 'la_mar' },
            { kind: RIFLEMAN, count: 9, tag: 'division_la_mar' },
            { kind: RIFLEMAN, count: 1, tag: 'cordova' },
            { kind: RIFLEMAN, count: 11, tag: 'division_cordova' },
          ],
          9,
        ),
        join(
          at(P.ceja, -8, 4),
          [
            { kind: RIFLEMAN, count: 1, tag: 'lara' },
            { kind: RIFLEMAN, count: 7, tag: 'rifles' },
            { kind: RIFLEMAN, count: 6, tag: 'vargas' },
          ],
          6,
        ),
        join(
          at(P.ceja, -14, 26),
          [
            { kind: CAVALRY, count: 1, tag: 'miller' },
            { kind: CAVALRY, count: 6, tag: 'husares_junin' },
          ],
          4,
        ),
        join(at(P.ceja, -8, -10), [{ kind: ARTILLERY, count: 1, tag: 'canon' }], 1),
        join(at(P.ceja, -12, -7), [{ kind: WORKER, count: 4, tag: 'arrieros' }], 3),
        look(P.ceja, 64),
        say(SUCRE, '—La Mar y Córdova, delante. La división Lara cubre el paso. Que nadie se detenga abajo.', 7),
        beat('a3_tarde'),
        open('a3_cruza'),
      ],
    },
    {
      id: 't_bagaje',
      condition: opened('a3_cruza'),
      effects: [
        say(LARA, '—Hay tiempo para una sola cosa: el segundo cañón o las mulas con la munición. ¿Cuál?', 8),
        ...LOADS.map((l) => open(l.id)),
        beat('a3_duda'),
      ],
    },
    // The rearguard cannot wait for an answer.
    {
      id: 't_duda',
      condition: done('a3_duda'),
      unlessAny: LOADS.map((l) => l.id),
      effects: [say(LARA, '—No hay más tiempo. ¡Las mulas primero!', 4), close('a3_parque')],
    },
    {
      id: 't_valdes',
      condition: opened('a3_cruza'),
      repeat: true,
      cooldown: 18,
      maxFires: 4,
      effects: [
        column(at(P.valdes, 18, -10), at(P.ceja, -2, 2), [
          { kind: SOLDIER, count: 7, tag: 'division_valdes' },
          { kind: MUSKETEER, count: 7, tag: 'division_valdes' },
        ]),
      ],
    },
    ...LOADS.map((l): TriggerDef => ({
      id: `t_${l.id}`,
      condition: done(l.id),
      unlessAny: [l.other],
      effects: [close(l.other, 'fail'), open('a3_ceja'), walk(0, l.tag, at(P.orilla, 14, 0), 1.3)],
    })),
    ...LOADS.map((l): TriggerDef => ({
      id: `t_pasa_${l.tag}`,
      condition: done('a3_ceja'),
      unlessAny: [l.other],
      effects: [close(l.saved), beat('a3_ultimos'), say(LARA, `${l.text} ¡Rifles, Vargas, atrás! ¡A la quebrada!`, 7)],
    })),
    {
      id: 't_aviso_noche',
      condition: { type: 'enemy_in_area', pos: at(P.ceja), radius: 14 },
      requiresAll: ['a2_noche'],
      unlessAny: ['a3_tarde'],
      effects: [shout('Arturo Sandes', '—¡Valdés, por el flanco! ¡Rifles, al borde!', 5)],
    },
    // Everybody is over, and what could be saved has been.
    { id: 't_todos', condition: done('a3_ultimos'), requiresAll: ['a3_cruza'], effects: [close('a3_tarde')] },
    {
      id: 't_corpahuaico',
      condition: done('a3_tarde'),
      effects: [
        close('a3_ceja', 'fail'),
        close('a3_cruza', 'fail'),
        close('a3_noche'),
        clear(1),
        // Whoever is still on the other side does not come back.
        clear(0, { x: 40, z: 262 }, 72),
        ...gone(0, 'canon', 'arrieros'),
        { type: 'rest' },
        {
          type: 'act',
          kicker: 'Acto IV · 8 de diciembre de 1824',
          title: 'La noche de las bandas',
          image: 'media/independencia/intro-bandas.webp',
          text: 'La quebrada costó unos doscientos muertos, un cañón y buena parte del parque. Cinco días después no quedan víveres ni camino de vuelta, y los realistas están encima.',
        },
        look(P.quinua, 60),
        open('a4_quinua'),
      ],
    },
    // --- Act IV ---
    {
      id: 't_quinua',
      condition: done('a4_quinua'),
      effects: [
        { type: 'site_phase', phase: 'vivac' },
        look(P.pie, 50),
        join(at(P.pie, -16, 0), [{ kind: RIFLEMAN, count: 1, tag: 'tur_patria' }], 1),
        post(at(P.pie, 18, 0), [{ kind: SOLDIER, count: 1, tag: 'tur_rey' }], 1),
        walk(0, 'tur_patria', at(P.pie, -2, 0)),
        walk(1, 'tur_rey', at(P.pie, 0.5, 0)),
        tell(
          'El virrey ha subido al Condorcunca. En un alto del tiroteo, dos hermanos se reconocen: el brigadier Tur, del rey, y el teniente coronel Tur, de la patria. Se abrazan.',
          9,
        ),
        beat('a4_tur'),
      ],
    },
    {
      id: 't_noche',
      condition: done('a4_tur'),
      effects: [
        ...gone(0, 'tur_patria'),
        ...gone(1, 'tur_rey'),
        { type: 'environment', event: 'nightfall' },
        join(at(P.pampa, -10, 0), [{ kind: RIFLEMAN, count: 8, tag: 'banda' }], 5),
        post(at(P.pie, 32, 0), [{ kind: MUSKETEER, count: 4, tag: 'avanzada' }], 8),
        say(
          SUCRE,
          '—Si bajan a oscuras, nos encuentran dormidos. Las bandas de dos batallones, al pie del cerro, y fuego sin parar. Que crean que atacamos.',
          9,
        ),
        open('a4_ruido'),
      ],
    },
    {
      id: 't_bajan_tiradores',
      condition: opened('a4_ruido'),
      repeat: true,
      cooldown: 16,
      maxFires: 2,
      effects: [
        column(at(P.pie, 40, -14), at(P.pie, 2, -4), [{ kind: MUSKETEER, count: 3, tag: 'avanzada' }]),
        splash(P.pie, 16, 10),
        splash(P.pie, 18, -12),
      ],
    },
    {
      id: 't_reserva',
      condition: done('a4_ruido'),
      effects: [
        walk(1, 'avanzada', at(P.cumbre)),
        // The bands and their escort go back to the line.
        { type: 'withdraw', owner: 0, from: at(P.pie), radius: 24, pos: at(P.pampa, -6, 0) },
        tell('Los realistas no se mueven de sus líneas en toda la noche.', 5),
        say(LARA, '—Mi general, falta decir dónde duerme la reserva. Mañana no habrá tiempo de cambiarla.', 7),
        ...CAMPS.map((c) => open(c.id)),
      ],
    },
    // --- Act V ---
    ...CAMPS.map((c): TriggerDef => ({
      id: `t_acto5_${c.id}`,
      condition: done(c.id),
      unlessAny: [c.other],
      effects: [
        close(c.other, 'fail'),
        close('a5_manana'),
        clear(1),
        { type: 'rest' },
        { type: 'environment', event: 'daylight' },
        {
          type: 'act',
          kicker: 'Acto V · 9 de diciembre de 1824, nueve de la mañana',
          title: 'Ayacucho',
          image: 'media/independencia/intro-ayacucho.webp',
          text: 'Las divisiones del virrey empiezan a bajar del Condorcunca con los caballos de la brida. Valdés ha dado un rodeo de una legua y va a salir por el barranco del norte, contra la izquierda.',
        },
        say(SUCRE, '—De los esfuerzos de hoy depende la suerte de la América del Sur.', 6),
        join(at(c.place), [{ kind: RIFLEMAN, count: 10, tag: 'vencedores' }], 5),
        join(at(P.pampa, -12, 0), [{ kind: ARTILLERY, count: 1, tag: 'pieza' }], 1),
        post(at(P.loma, 4, -4), [{ kind: ARTILLERY, count: 2, tag: 'canones_valdes' }], 5),
        post(
          at(P.cumbre, -8, 0),
          [
            { kind: CAVALRY, count: 1, tag: 'la_serna' },
            { kind: SOLDIER, count: 6, tag: 'guardia_real' },
          ],
          4,
        ),
        column(at(P.cumbre, -4, -14), at(P.pampa, 6, 0), [
          { kind: SOLDIER, count: 14, tag: 'centro_real' },
          { kind: MUSKETEER, count: 9, tag: 'centro_real' },
        ]),
        look(P.pampa, 66),
        beat('a5_bajan'),
        beat('a5_formados'),
        open('a5_izquierda'),
        open('a5_cordova'),
        open('a5_centro'),
      ],
    })),
    {
      id: 't_segundo_canon',
      condition: done('a5_manana'),
      requiresAll: ['a3_va_canon'],
      effects: [join(at(P.pampa, -12, -8), [{ kind: ARTILLERY, count: 1, tag: 'pieza' }], 1)],
    },
    {
      id: 't_parque',
      condition: done('a5_manana'),
      requiresAll: ['a3_va_parque'],
      effects: [{ type: 'resources', amount: { silver: 260 } }],
    },
    {
      id: 't_barranco',
      condition: opened('a5_izquierda'),
      repeat: true,
      cooldown: 25,
      maxFires: 3,
      unlessAny: ['a5_virrey'],
      effects: [
        column(at(P.loma, 16, 0), at(P.izquierda), [
          { kind: SOLDIER, count: 8, tag: 'division_valdes' },
          { kind: MUSKETEER, count: 6, tag: 'division_valdes' },
        ]),
      ],
    },
    {
      id: 't_segunda_mitad',
      condition: done('a5_bajan'),
      effects: [
        column(at(P.cumbre, -4, 12), at(P.pampa, 6, 8), [
          { kind: SOLDIER, count: 13, tag: 'centro_real' },
          { kind: MUSKETEER, count: 8, tag: 'centro_real' },
          { kind: REALISTA_DRAGON, count: 5, tag: 'centro_real' },
        ]),
        post(
          at(P.bateria),
          [
            { kind: ARTILLERY, count: 2, tag: 'piezas_real' },
            { kind: SOLDIER, count: 5, tag: 'canones_real' },
          ],
          4,
        ),
        open('a5_canones'),
        say(CORDOVA, '—Medio ejército abajo y medio arriba, mi general. ¡Ahora!', 5),
      ],
    },
    {
      id: 't_cordova_pronto',
      condition: done('a5_cordova'),
      unlessAny: ['a5_bajan'],
      effects: [
        { type: 'strike', entityTag: 'centro_real', pos: at(SLOPE), radius: 36, damage: 30, quiet: true },
        // Those still on the ridge fire down on them.
        {
          type: 'strike',
          owner: 0,
          entityTag: 'division_cordova',
          pos: at(P.pampa),
          radius: 40,
          damage: 42,
          quiet: true,
        },
        shout(CORDOVA, '—¡Son pocos los que han bajado! ¡El resto nos ve venir!', 5),
      ],
    },
    {
      id: 't_cordova_a_tiempo',
      condition: done('a5_cordova'),
      requiresAll: ['a5_bajan'],
      unlessAny: ['a5_formados'],
      effects: [
        // Caught on the slope, leading their horses, with no room to form.
        { type: 'strike', entityTag: 'centro_real', pos: at(SLOPE), radius: 40, damage: 62, quiet: true },
        shout(CORDOVA, '—¡División! ¡Adelante, con paso de vencedores!', 6),
      ],
    },
    {
      id: 't_cordova_tarde',
      condition: done('a5_cordova'),
      requiresAll: ['a5_formados'],
      effects: [
        {
          type: 'strike',
          owner: 0,
          entityTag: 'division_cordova',
          pos: at(P.pampa),
          radius: 40,
          damage: 60,
          quiet: true,
        },
        shout(CORDOVA, '—Ya están en línea. ¡Pues contra la línea!', 5),
      ],
    },
    {
      id: 't_canones_tiran',
      condition: done('a5_bajan'),
      repeat: true,
      cooldown: 9,
      maxFires: 14,
      unlessAny: ['a5_canones', 'a5_virrey'],
      effects: [
        { type: 'strike', owner: 0, pos: at(P.pampa, 2, -4), radius: 3.6, damage: 12, blast: true },
        { type: 'strike', owner: 0, pos: at(P.pampa, -3, 8), radius: 3.6, damage: 12, blast: true },
      ],
    },
    {
      id: 't_valdes_tira',
      condition: opened('a5_izquierda'),
      repeat: true,
      cooldown: 11,
      maxFires: 6,
      unlessAny: ['a5_izquierda'],
      effects: [
        { type: 'strike', owner: 0, pos: at(P.izquierda, 3, -3), radius: 3.4, damage: 11, blast: true },
        { type: 'strike', owner: 0, pos: at(P.izquierda, -5, 4), radius: 3.4, damage: 11, blast: true },
      ],
    },
    {
      id: 't_canones',
      condition: done('a5_canones'),
      effects: [say(CORDOVA, '—¡Los cañones son nuestros! ¡Que no vuelvan a tirar sobre la pampa!', 6)],
    },
    {
      id: 't_centro',
      condition: done('a5_centro'),
      effects: [
        flee(1, 'centro_real', at(P.cumbre, 4, -24)),
        close('a5_cordova', 'fail'),
        say(CORDOVA, '—¡Se rompen! ¡Cuesta arriba! ¡El virrey está con ellos!', 6),
        open('a5_virrey'),
      ],
    },
    {
      id: 't_izquierda',
      condition: done('a5_izquierda'),
      effects: [say(LA_MAR, '—Valdés no pasa. ¡Húsares de Junín, al barranco!', 6)],
    },
    {
      id: 't_virrey',
      condition: done('a5_virrey'),
      effects: [
        ...['guardia_real', 'centro_real'].map((tag) => flee(1, tag, at(P.cumbre, 6, -34))),
        say('José de La Serna', '—Soy el virrey. Estoy herido. No tiréis más.', 6),
      ],
    },
    // The field is won when the left has held and the viceroy is taken, in either order.
    ...[
      ['a5_virrey', 'a5_izquierda'],
      ['a5_izquierda', 'a5_virrey'],
    ].map(([last, first], i): TriggerDef => ({
      id: `t_paz_${i + 1}`,
      condition: done(last!),
      requiresAll: [first!],
      unlessAny: ['a5_fin'],
      effects: [
        close('a5_fin'),
        close('a5_canones', 'fail'),
        flee(1, 'division_valdes', at(P.loma, 20, -4)),
        ...gone(1, 'canones_valdes'),
        post(at(P.cumbre, -22, 6), [{ kind: CAVALRY, count: 1, tag: 'canterac' }], 1),
        walk(1, 'canterac', at(P.pie, -4, 4)),
        look(P.pie, 52),
        say(CANTERAC, '—Vengo a hablar con el general Sucre. No queda ejército que mandar.', 7),
        say(
          SUCRE,
          '—Vuestros oficiales conservarán la espada, y quien quiera volver a España volverá a nuestra costa.',
          8,
        ),
        beat('a5_paz'),
      ],
    })),
    {
      id: 't_vacios',
      condition: { type: 'stock_below', resource: 'silver', amount: 3 },
      requiresAll: ['a5_manana'],
      unlessAny: ['a5_fin'],
      effects: [say(LARA, '—No quedan cartuchos. A la bayoneta.', 5)],
    },
    {
      id: 't_deshecha',
      condition: { type: 'army_below', count: HELD },
      requiresAll: ['a5_manana'],
      unlessAny: ['a5_fin'],
      effects: [
        {
          type: 'defeat',
          text: 'La pampa se queda sin ejército. Pasa a más hombres por la quebrada, y lanza a Córdova cuando la mitad del enemigo esté todavía en la ladera.',
        },
      ],
    },
  ],
};
