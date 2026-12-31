import { Era, CivId, HistoricalPeriod, UnitKind, BuildingKind } from '../../../core/types';
import { TUPAC_HEIGHTFIELD } from '../../../model/defs/tupacHeightmap';
import { CUSCO_1780_PLAZA } from '../../../model/defs/cuscoColonialCity';
import {
  REBELLION,
  TUPAC_COMBAPATA,
  TUPAC_CUSCO,
  TUPAC_PILPINTO,
  TUPAC_SANGARARA,
  TUPAC_SIZE,
} from '../../../model/defs/tupacValley';
import {
  TUPAC_CHURCH,
  TUPAC_CHURCH_DOOR,
  TUPAC_COMBAPATA_REAR,
  TUPAC_EXITS,
  TUPAC_VIVERES,
  TUPAC_VIVERES_FRONT,
  TUPAC_WALL_HEIGHT,
  TUPAC_WALL_RUNS,
  TUPAC_WALL_THICKNESS,
} from '../../../model/defs/tupacWorks';
import type { MissionDef, MissionPoint, ObjectiveDef, TriggerDef, TriggerEffect } from '../../types';

// La Gran Rebelión in five acts. Documented: the letters written in Arriaga's name, the obraje opened at Pomacanchi,
// the snow and the powder of Sangarará, Micaela's letter of 6 December, the siege and Moscoso's charge against
// Figueroa, the adobe wall with thorns at Combapata, and Diego Cristóbal's escape south. The game's own: the
// guards of the obraje, how many come out of the church, who holds Pilpinto and when, the player finding Figueroa
// out, and the wall held for Diego's sake (docs/historia/campanas/tupac_amaru.md).
type Place = { readonly x: number; readonly z: number };
type Troops = { kind: UnitKind; count: number; tag?: string }[];
const at = (p: Place, dx = 0, dz = 0): MissionPoint => ({ dx: p.x + dx, dz: p.z + dz });
const norm = (p: Place) => ({ x: p.x / TUPAC_SIZE, z: p.z / TUPAC_SIZE });

const TUPAC = 'Túpac Amaru II';
const MICAELA = 'Micaela Bastidas';
const TOMASA = 'Tomasa Tito Condemayta';
const DIEGO = 'Diego Cristóbal';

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
  pos: at(REBELLION.tungasuca),
  disband: true,
});
const done = (objectiveId: string): TriggerDef['condition'] => ({ type: 'objective', objectiveId, state: 'completed' });
/** Met or lost: the story goes on either way. */
const over = (objectiveId: string): TriggerDef['condition'] => ({ type: 'objective', objectiveId, state: 'over' });
const opened = (objectiveId: string, after = 0): TriggerDef['condition'] => ({
  type: 'objective',
  objectiveId,
  state: 'activate',
  after,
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
/** King's men who hold a place. */
const post = (place: MissionPoint, units: Troops, facing: 'line' | 'host' = 'line'): TriggerEffect => ({
  type: 'wave',
  owner: 1,
  units,
  pos: place,
  objective: 'position',
  formation: facing,
  tactic: { kind: 'hold_works' },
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

/** Where the two pack trains wait for whoever comes from Tungasuca. */
const TRAIN_NORTH = { x: 238, z: 168 } as const;
const TRAIN_SOUTH = { x: 206, z: 292 } as const;
/** The Cusco's side of the hill: its battery, and the ground its columns climb from. */
const CUSCO_BATTERY = { x: 82, z: 72 } as const;
const CUSCO_SORTIE = { x: 60, z: 72 } as const;
const GUNS = { x: 104, z: 50 } as const;
const BRIDGE_HEAD = { x: TUPAC_PILPINTO.x, z: TUPAC_PILPINTO.z - 15 } as const;
/** Food a fighter eats every ten seconds: more than the fields of Tungasuca give for the whole army. */
const RATION = 2;
/** In the siege, with the fields far behind: what comes up the road goes as it comes. */
const SIEGE_RATION = 1;
const VALLE_CAMP = { x: 234, z: 118 } as const;
/** Out of its own free range: its fire on the wall is the script's, slow enough to step aside from. */
const VALLE_BATTERY = { x: 237, z: 134 } as const;
/** The men who leave go home by the road to Canas. */
const HOME = at(REBELLION.canas, -8, 4);

const exit = (id: string, place: Place, title: string): ObjectiveDef => ({
  id,
  kind: 'hold',
  pos: at(place),
  radius: 9,
  time: 6,
  minUnits: 5,
  fighters: true,
  hidden: true,
  title,
});
const sentry = (id: string, place: MissionPoint, title: string): ObjectiveDef => ({
  id,
  kind: 'hold',
  pos: place,
  radius: 10,
  time: 15,
  minUnits: 4,
  fighters: true,
  keepsTime: true,
  hidden: true,
  title,
});
/** A community that takes the cloth, and sends its people. */
const cloth = (id: string, objective: string, place: Place, speaker: string, text: string): TriggerDef => ({
  id,
  condition: done(objective),
  effects: [
    join(at(place, 0, 1), [
      { kind: UnitKind.SOLDIER, count: 8 },
      { kind: UnitKind.INCA_SLINGER, count: 4 },
    ]),
    say(speaker, text),
  ],
});
/** Families who leave the church and walk out between the rebels. */
const OUT_OF_CHURCH: TriggerEffect[] = [
  {
    type: 'wave',
    owner: 1,
    units: [{ kind: UnitKind.WORKER, count: 5, tag: 'salen' }],
    pos: at(TUPAC_CHURCH_DOOR),
    objective: 'position',
    radius: 2,
    quiet: true,
  },
  walk(1, 'salen', at(REBELLION.pomacanchi, 6, 0), 2.4),
];
/** Landa's men come out of the church and form before its door. */
const sally = (soldiers: number, muskets: number): TriggerEffect =>
  post(at(TUPAC_SANGARARA, 0, -1), [
    { kind: UnitKind.SOLDIER, count: soldiers, tag: 'landa' },
    { kind: UnitKind.RIFLEMAN, count: muskets, tag: 'landa' },
  ]);
/** The guns under Figueroa: every shot falls short of the city. */
const SHORT_SHOTS = [
  { x: 98, z: 62 },
  { x: 88, z: 64 },
  { x: 108, z: 63 },
] as const;

/**
 * The siege wears out whoever only waits: past `after` seconds on one goal the city comes out to fight at `place`, and
 * every night takes more people home.
 */
const siegeWears = (goal: string, after: number, place: Place): TriggerDef[] => [
  {
    id: `t_noches_${goal}`,
    condition: opened(goal, after),
    unlessAny: [goal],
    repeat: true,
    cooldown: 30,
    effects: [
      { type: 'desert', count: 3, pos: HOME, as: 'desertores' },
      say('Comuneros', '—Otra noche al raso y sin rancho. Se han vuelto más a sus pueblos.', 5),
    ],
  },
  {
    id: `t_sale_el_cusco_${goal}`,
    condition: opened(goal, after),
    unlessAny: [goal],
    unlessAlive: 'salida',
    repeat: true,
    cooldown: 25,
    effects: [
      column(at(CUSCO_SORTIE, 6, 0), at(place), [
        { kind: UnitKind.SOLDIER, count: 12, tag: 'salida' },
        { kind: UnitKind.RIFLEMAN, count: 6, tag: 'salida' },
        { kind: UnitKind.REALISTA_DRAGON, count: 4, tag: 'salida' },
      ]),
      say('Comuneros', '—¡Se abre la ciudad! ¡Vienen por nosotros!', 5),
    ],
  },
];

/** Where the balls of Del Valle's battery land, behind the wall of Combapata. */
const WALL_SHOTS = [
  { x: 229, z: 213 },
  { x: 238, z: 217 },
  { x: 247, z: 213 },
] as const;

export const m7TupacAmaru: MissionDef = {
  id: 'm7_tupac_amaru',
  commanders: ['tupac_amaru', 'micaela_bastidas', 'tomasa_tito', 'diego_cristobal'],
  title: 'La Gran Rebelión',
  subtitle: 'Virreinato · 1780–1781',
  history:
    'El 4 de noviembre de 1780 José Gabriel Condorcanqui, Túpac Amaru II, apresa al corregidor Arriaga y se alza contra la mita, el reparto y los obrajes. Micaela Bastidas organiza desde Tungasuca los víveres, los correos y las guardias.\n' +
    'La rebelión vence en Sangarará, cerca el Cusco en enero sin poder tomarlo y se deshace en abril ante el ejército de José del Valle. Túpac Amaru y Micaela Bastidas son capturados; Diego Cristóbal escapa al sur y sigue la guerra hasta 1782.',
  victory:
    'Diego Cristóbal escapa hacia Azángaro y la rebelión sigue en el sur más de un año. Túpac Amaru II es entregado en Langui y Micaela Bastidas cae prisionera con sus hijos; el 18 de mayo de 1781 los ejecutan en el Cusco. La Corona suprimirá después el reparto y los corregimientos.',
  defeat:
    'La rebelión se deshace antes de tiempo. Nadie queda para llevarla al sur, y el virreinato la da por terminada.',
  outcome: 'retirada',
  period: HistoricalPeriod.VICEROYALTY,
  periodNote: 'La misión se sitúa en 1780–1781',
  narrator: 'La Gran Rebelión',
  playerCiv: CivId.INCA,
  enemyCiv: CivId.REALISTAS,
  playerName: 'Rebeldes de Túpac Amaru',
  enemyName: 'Tropas del virreinato',
  region: 'high_andes',
  map: { seed: 1780, type: 'andes', size: TUPAC_SIZE },
  layout: {
    labels: [
      { text: 'Cusco', ...norm(TUPAC_CUSCO), kind: 'settlement' },
      { text: 'Cerro Picchu', ...norm(REBELLION.picchu), kind: 'region' },
      { text: 'Sangarará', ...norm(TUPAC_SANGARARA), kind: 'settlement' },
      { text: 'Pomacanchi', ...norm(REBELLION.pomacanchi), kind: 'settlement' },
      { text: 'Acomayo', ...norm(REBELLION.acomayo), kind: 'settlement' },
      { text: 'Acos', ...norm(REBELLION.acos), kind: 'settlement' },
      { text: 'Pilpinto', ...norm(BRIDGE_HEAD), kind: 'region' },
      { text: 'Río Apurímac', x: 0.36, z: 0.85, kind: 'water' },
      { text: 'Combapata', ...norm(TUPAC_COMBAPATA), kind: 'region' },
      { text: 'Tungasuca', ...norm(REBELLION.tungasuca), kind: 'settlement' },
      { text: 'Río Vilcanota', x: 0.82, z: 0.42, kind: 'water' },
      { text: 'Camino a Langui', ...norm(REBELLION.langui), kind: 'region' },
    ],
    base: norm(REBELLION.tungasuca),
    departure: norm(REBELLION.langui),
    enemyBase: norm(TUPAC_CUSCO),
    discoveries: [{ heritageId: 'tupac_viveres', initial: true }],
    terrain: {
      flats: [
        { name: 'Tungasuca', ...norm(REBELLION.tungasuca), rx: 0.08, rz: 0.08 },
        { name: 'Sangarará', ...norm(TUPAC_SANGARARA), rx: 0.09, rz: 0.09 },
        { name: 'Cerro Picchu', ...norm(REBELLION.picchu), rx: 0.06, rz: 0.06 },
      ],
    },
    site: {
      id: 'colonial_site',
      y: 6,
      heightField: TUPAC_HEIGHTFIELD,
      phase: 'alzamiento',
      focus: norm(TUPAC_CUSCO),
      keepout: [
        { ...norm(CUSCO_1780_PLAZA), rx: 0.26, rz: 0.17 },
        { ...norm(TUPAC_SANGARARA), rx: 0.12, rz: 0.12 },
        { ...norm(REBELLION.obraje), rx: 0.06, rz: 0.06 },
        // The army forms, marches and fights on these grounds: no grove and no quarry.
        ...[REBELLION.picchu, REBELLION.laderas, REBELLION.subida, TUPAC_COMBAPATA, VALLE_BATTERY, BRIDGE_HEAD].map(
          (p) => ({ ...norm(p), rx: 0.06, rz: 0.05 }),
        ),
        ...[REBELLION.pomacanchi, REBELLION.acomayo, REBELLION.acos].map((p) => ({ ...norm(p), rx: 0.04, rz: 0.04 })),
        { ...norm(TUPAC_VIVERES), rx: 0.03, rz: 0.035 },
      ],
    },
    roads: [
      { from: at(REBELLION.tungasuca), to: at(TUPAC_COMBAPATA), width: 3.5 },
      { from: at(TUPAC_COMBAPATA), to: at(TUPAC_EXITS.nordeste, 14, 6), width: 3.5 },
      { from: at(TUPAC_EXITS.nordeste, 14, 6), to: at(TUPAC_EXITS.nordeste), width: 3 },
      { from: at(TUPAC_EXITS.nordeste, 14, 6), to: at(REBELLION.norte), width: 3.5 },
      { from: at(TUPAC_EXITS.sur), to: at(REBELLION.pomacanchi), width: 3 },
      { from: at(REBELLION.pomacanchi), to: at(REBELLION.obraje, 0, 18), width: 3 },
      { from: at(REBELLION.obraje, 0, 18), to: at(REBELLION.acos), width: 3 },
      { from: at(REBELLION.acomayo), to: at(REBELLION.acos), width: 3 },
      { from: at(REBELLION.acos), to: at(TUPAC_PILPINTO), width: 3 },
      { from: at(TUPAC_PILPINTO), to: at(REBELLION.paruro), width: 3 },
      { from: at(REBELLION.obraje, 0, 18), to: at(REBELLION.tungasuca, -20, -4), width: 3 },
      { from: at(REBELLION.tungasuca), to: at(REBELLION.langui), width: 3.5 },
      { from: at(TUPAC_EXITS.noroeste), to: at(REBELLION.subida), width: 3 },
      { from: at(REBELLION.subida), to: at(REBELLION.picchu), width: 3 },
    ],
  },
  mapOverrides: {
    // The fields and roads are authored; the generic plots would cover the grounds where the armies meet.
    culturalLandscape: null,
    vegetationKit: 'andes',
    vegetation: {
      // At 3,700 m: a few willows by the water and the villages, and ichu everywhere else.
      density: 0.13,
      variants: { sauce: 1, molle: 0, pacay: 0, broad: 0, needle: 0 },
      groundCoverWeights: { grass: 0.3, ichu: 1.6, pebble: 0.5, gravel: 0.3 },
    },
  },
  atmosphere: {
    fogDensity: 0.0012,
    sunWarmth: 0.95,
    skyTint: '#cbd0d0',
    naturalLight: { bounce: '#8a8468', ground: { trodden: '#8f7752', tilled: '#6c5a3d' } },
  },
  timeOfDay: 'morning',
  startingEra: Era.VICEROYALTY,
  unitSpeedScale: 0.8,
  startingResources: { food: 260, wood: 300, silver: 150, stone: 60 },
  start: {
    enemyBase: false,
    enemyOpeningUnits: false,
    buildings: [
      { kind: BuildingKind.FARM, dx: 12, dz: 10 },
      { kind: BuildingKind.FARM, dx: 3, dz: 15 },
    ],
    units: [
      { kind: UnitKind.RIFLEMAN, dx: -4, dz: -9, count: 1, tag: 'tupac_amaru' },
      { kind: UnitKind.WORKER, dx: -9, dz: 3, count: 1, tag: 'micaela_bastidas' },
      { kind: UnitKind.WORKER, dx: 6, dz: 9, count: 3 },
      { kind: UnitKind.SOLDIER, dx: -8, dz: -11, count: 12 },
      { kind: UnitKind.INCA_SLINGER, dx: 1, dz: -12, count: 6 },
    ],
  },
  // Every king's man follows the script: guards, the column of Landa, the sorties of the Cusco and Del Valle's army.
  enemy: { active: true, difficulty: 'normal', aggression: 0.5, economy: false, attacks: false, scripted: true },
  tutorial: true,
  modelMission: true,
  introStyle: 'cinema',
  intro: [
    {
      kicker: 'Tungasuca · noviembre de 1780',
      title: 'Las cartas de Arriaga',
      text: 'El 4 de noviembre, tras un convite, Túpac Amaru apresa al corregidor Antonio de Arriaga. Preso, Arriaga firma cartas que piden a sus oficiales fusiles, pólvora, mulas y la caja de los tributos. Nadie sospecha: las recuas ya vienen de camino.',
      seconds: 16,
      source: 'docs/historia/campanas/tupac_amaru.md',
      image: 'media/cusco/cine-valle.webp',
      motion: 'push',
    },
    {
      kicker: 'Del Vilcanota al Apurímac',
      title: 'El camino del Cusco',
      text: 'Tungasuca es el cacicazgo de Túpac Amaru. Río abajo están Combapata y Sangarará; al oeste, el obraje de Pomacanchi y el puente de Pilpinto. Al final del camino, el Cusco, con su guarnición y sus curacas leales al rey.',
      seconds: 14,
      source: 'docs/historia/campanas/tupac_amaru.md',
      map: {
        view: { x: 0, z: 0, size: 320 },
        marks: [
          { x: REBELLION.tungasuca.x, z: REBELLION.tungasuca.z + 10, label: 'Tungasuca', side: 'player' },
          { x: TUPAC_SANGARARA.x, z: TUPAC_SANGARARA.z - 12, label: 'Sangarará', side: 'place', delay: 0.5 },
          { x: REBELLION.obraje.x, z: REBELLION.obraje.z + 10, label: 'Pomacanchi', side: 'place', delay: 0.9 },
          { x: TUPAC_PILPINTO.x, z: TUPAC_PILPINTO.z + 10, label: 'Pilpinto', side: 'place', delay: 1.3 },
          { x: TUPAC_CUSCO.x, z: TUPAC_CUSCO.z - 10, label: 'Cusco', side: 'enemy', delay: 1.7 },
        ],
        routes: [
          {
            side: 'player',
            label: 'Las recuas',
            points: [
              { x: REBELLION.norte.x, z: REBELLION.norte.z },
              { x: TRAIN_NORTH.x, z: TRAIN_NORTH.z },
              { x: REBELLION.tungasuca.x, z: REBELLION.tungasuca.z - 8 },
            ],
            delay: 2.6,
          },
          {
            side: 'enemy',
            label: 'El camino del Cusco',
            dashed: true,
            points: [
              { x: TUPAC_CUSCO.x + 40, z: TUPAC_CUSCO.z - 20 },
              { x: TUPAC_EXITS.noroeste.x, z: TUPAC_EXITS.noroeste.z },
            ],
            delay: 5,
          },
        ],
      },
    },
    {
      kicker: 'Tu mando',
      title: 'Levanta la rebelión',
      text: 'Sal al encuentro de las recuas y tráelas a Tungasuca. Después abre el obraje de Pomacanchi: sus telas, repartidas, valen más que un bando. Y no olvides los víveres: un ejército que no come se vuelve a su casa.',
      seconds: 13,
      source: 'docs/historia/campanas/tupac_amaru.md',
      image: 'media/cusco/cine-rebelion.webp',
      motion: 'pan-right',
    },
  ],
  epilogueImage: 'media/cusco/intro-epilogo.webp',
  // The captured firelocks and horses are not replaced: the communities bring the slingers.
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
  // The farm is named an andén here, so it is drawn as one.
  buildingModels: {
    [BuildingKind.FARM]: { type: 'anden' },
    [BuildingKind.CENTER]: { type: 'casa_tungasuca' },
  },
  openingBuildingModels: true,
  buildingNames: { [BuildingKind.BARRACKS]: 'Cuartel', [BuildingKind.FARM]: 'Andén' },
  // 1780 infantry carried the flintlock fusil: «Fusilero», not the early-colonial «Mosquetero».
  unitNames: {
    [UnitKind.SOLDIER]: 'Comunero',
    [UnitKind.RIFLEMAN]: 'Fusilero',
    [UnitKind.INCA_SLINGER]: 'Hondero',
    [UnitKind.CAVALRY]: 'Jinete',
  },
  // 250 years after the empire, no army of the Inca and no viceroyalty pike line.
  unitDescriptions: {
    [UnitKind.SOLDIER]: 'Comunero armado con lanza o garrote; la masa del ejército rebelde.',
    [UnitKind.INCA_SLINGER]: 'Comunero con honda: hostiga de lejos sin gastar pólvora.',
    [UnitKind.RIFLEMAN]: 'Fusil de chispa pedido con las cartas de Arriaga. Son pocos y no se reemplazan.',
  },
  tagNames: {
    recua_norte: 'Recua con los fusiles',
    recua_sur: 'Recua de mulas',
    telas: 'Recua con las telas',
    guardia_obraje: 'Guardia del obraje',
    landa: 'Columna de Landa',
    guardia_landa: 'Guardia de Landa',
    salen: 'Gente que sale de la iglesia',
    desertores: 'Comunero que vuelve a su pueblo',
    canones: 'Cañón rebelde',
    canones_valle: 'Cañón de Del Valle',
    vanguardia: 'Indios de la vanguardia',
    bateria: 'Batería del Cusco',
    honderas: 'Hondera de Acos',
    familia: 'Escolta de Diego Cristóbal',
  },
  commanderRoles: {
    tupac_amaru: 'Rebelión · manda el ejército',
    micaela_bastidas: 'Rebelión · víveres, correos y guardias',
  },
  fates: { tomasa_tito: 'wounded', salen: 'untouchable', desertores: 'untouchable' },
  // People who obey the letters, leave the church or go home; the guns nobody can aim until Figueroa is sent away;
  // and the Indians the king's men put in front, whom Túpac Amaru would not attack.
  bystanders: [
    { tag: 'recua_norte' },
    { tag: 'recua_sur' },
    { tag: 'salen' },
    { tag: 'desertores' },
    { tag: 'canones', until: 'a4_figueroa' },
    { tag: 'vanguardia', until: 'a4_atacar' },
  ],
  fires: [{ objectiveId: 'a2_desorden', pos: at(TUPAC_CHURCH, -2, 0), count: 4, height: 9, until: 'a2_batalla' }],
  markers: TUPAC_WALL_RUNS.map((run) => ({
    kind: 'thorn_wall' as const,
    from: 'a5_muro',
    ...run,
    height: TUPAC_WALL_HEIGHT,
    thickness: TUPAC_WALL_THICKNESS,
  })),
  objectives: [
    // --- Act I: the letters of Arriaga ---
    {
      id: 'a1_fusiles',
      kind: 'reach',
      pos: at(TRAIN_NORTH),
      radius: 9,
      title: 'Acto I · Sal al encuentro de los fusiles: la recua espera en el camino del Vilcanota',
    },
    {
      id: 'a1_mulas',
      kind: 'reach',
      pos: at(TRAIN_SOUTH),
      radius: 9,
      title: 'Acto I · Recoge las mulas y la plata: esperan en el camino de Canas',
    },
    {
      id: 'a1_obraje',
      kind: 'destroy',
      entityTag: 'guardia_obraje',
      hidden: true,
      title: 'Acto I · Abre el obraje de Pomacanchi: vence a su guardia',
    },
    {
      id: 'a1_pomacanchi',
      kind: 'reach',
      entityTag: 'telas',
      pos: at(REBELLION.pomacanchi),
      radius: 9,
      hidden: true,
      title: 'Acto I · Reparte las telas en Pomacanchi: lleva allí la recua',
    },
    {
      id: 'a1_acomayo',
      kind: 'reach',
      entityTag: 'telas',
      pos: at(REBELLION.acomayo),
      radius: 9,
      hidden: true,
      title: 'Acto I · Reparte las telas en Acomayo: lleva allí la recua',
    },
    {
      id: 'bonus_acos',
      kind: 'reach',
      entityTag: 'telas',
      pos: at(REBELLION.acos),
      radius: 9,
      optional: true,
      hidden: true,
      title: 'Acto I · Lleva también telas a Acos: es el pueblo de Tomasa Tito Condemayta',
      reward: 'Se unen 8 comuneros de Acos',
    },
    { id: 'vida_tupac', kind: 'protect', entityTag: 'tupac_amaru', title: 'Mantén con vida a Túpac Amaru' },
    { id: 'vida_micaela', kind: 'protect', entityTag: 'micaela_bastidas', title: 'Mantén con vida a Micaela Bastidas' },
    // --- Act II: Sangarará ---
    exit('a2_noroeste', TUPAC_EXITS.noroeste, 'Acto II · Cierra la salida del Cusco, al noroeste del pueblo'),
    exit('a2_nordeste', TUPAC_EXITS.nordeste, 'Acto II · Cierra la salida del Vilcanota, al nordeste'),
    exit('a2_sur', TUPAC_EXITS.sur, 'Acto II · Cierra la salida del sur'),
    {
      id: 'a2_esperar',
      kind: 'signal',
      group: 'iglesia',
      hidden: true,
      title: 'Acto II · Espera a que salga más gente de la iglesia',
      call: {
        label: 'Esperar',
        hint: 'Saldrá más gente de la iglesia, pero los soldados de Landa tendrán tiempo de reforzarse.',
      },
    },
    {
      id: 'a2_atacar',
      kind: 'signal',
      group: 'iglesia',
      hidden: true,
      title: 'Acto II · Ataca antes de que se preparen',
      call: { label: 'Atacar ya', hint: 'Serán menos soldados, pero casi todos quedarán dentro.' },
    },
    {
      id: 'a2_salen',
      kind: 'wait',
      time: 45,
      optional: true,
      countdown: true,
      hidden: true,
      title: 'Acto II · Deja paso a los que salen de la iglesia',
    },
    {
      id: 'a2_batalla',
      kind: 'destroy',
      entityTag: 'landa',
      hidden: true,
      title: 'Acto II · Vence a la columna de Landa en la plaza de Sangarará',
    },
    // The fight has gone on for a while when the powder catches.
    {
      id: 'a2_desorden',
      kind: 'wait',
      time: 14,
      optional: true,
      hidden: true,
      title: 'Acto II · Disputa en la iglesia',
    },
    {
      id: 'a2_duelo',
      kind: 'wait',
      tracked: true,
      time: 9,
      hidden: true,
      title: 'Acto II · Entierra a los muertos de Sangarará',
    },
    // --- Act III: «harto te he encargado» ---
    {
      id: 'a3_viveres',
      kind: 'deliver',
      resource: 'food',
      count: 500,
      step: 100,
      heritageId: 'tupac_viveres',
      pos: at(TUPAC_VIVERES_FRONT),
      hidden: true,
      title: 'Acto III · Reúne víveres para la marcha: entrega 500 de comida en la ramada de Tungasuca',
    },
    sentry(
      'a3_centinela_norte',
      at(TUPAC_COMBAPATA, 0, -4),
      'Acto III · Pon centinelas en Combapata, en el camino del Cusco',
    ),
    sentry('a3_centinela_oeste', at(REBELLION.pomacanchi, 0, 2), 'Acto III · Pon centinelas en Pomacanchi'),
    {
      id: 'a3_puente',
      kind: 'hold',
      pos: at(BRIDGE_HEAD),
      radius: 15,
      time: 100,
      minUnits: 8,
      fighters: true,
      keepsTime: true,
      hidden: true,
      title: 'Acto III · Defiende el puente de Pilpinto: Tomasa Tito Condemayta ya está allí',
    },
    ...[1, 2].map((n): ObjectiveDef => ({
      id: `a3_ola_${n}`,
      kind: 'wait',
      time: 34,
      optional: true,
      hidden: true,
      title: 'Acto III · Llegan más soldados de Paruro',
    })),
    // --- Act IV: the siege of the Cusco ---
    {
      id: 'a4_subir',
      kind: 'hold',
      pos: at(REBELLION.picchu),
      radius: 18,
      time: 8,
      minUnits: 14,
      fighters: true,
      leadTag: 'tupac_amaru',
      hidden: true,
      title: 'Acto IV · Sube al cerro Picchu con Túpac Amaru y el ejército',
    },
    {
      id: 'a4_canones',
      kind: 'wait',
      time: 20,
      countdown: true,
      hidden: true,
      title: 'Acto IV · Los cañones tiran sobre el Cusco: aguanta en el cerro',
    },
    {
      id: 'a4_figueroa',
      kind: 'reach',
      entityTag: 'tupac_amaru',
      pos: at(GUNS),
      radius: 6,
      hidden: true,
      title: 'Acto IV · Lleva a Túpac Amaru junto a los cañones: ningún tiro acierta',
    },
    {
      id: 'a4_bateria',
      kind: 'destroy',
      entityTag: 'bateria',
      hidden: true,
      title: 'Acto IV · Calla la batería del Cusco al pie del cerro',
    },
    {
      id: 'a4_contener',
      kind: 'signal',
      group: 'vanguardia',
      hidden: true,
      title: 'Acto IV · Contén el fuego: los que van delante son indios',
      call: { label: 'Contener el fuego', hint: 'Nadie tira contra la vanguardia; aguantas en el cerro y te retiras.' },
    },
    {
      id: 'a4_atacar',
      kind: 'signal',
      group: 'vanguardia',
      hidden: true,
      title: 'Acto IV · Ataca también a la vanguardia',
      call: { label: 'Atacar', hint: 'Rompes su línea, pero parte de tu gente no lo aceptará y se irá.' },
    },
    {
      id: 'a4_sostener',
      kind: 'hold',
      pos: at(REBELLION.picchu),
      radius: 20,
      time: 60,
      minUnits: 8,
      fighters: true,
      keepsTime: true,
      hidden: true,
      group: 'cerro',
      title: 'Acto IV · Aguanta en el cerro sin tirar contra la vanguardia',
    },
    {
      id: 'a4_vanguardia',
      kind: 'destroy',
      entityTag: 'vanguardia',
      hidden: true,
      group: 'cerro',
      title: 'Acto IV · Rompe la vanguardia realista',
    },
    {
      id: 'a4_noche',
      kind: 'wait',
      time: 35,
      optional: true,
      countdown: true,
      hidden: true,
      title: 'Acto IV · La ciudad no abre: rehaz a tu gente en el cerro',
    },
    {
      id: 'a4_retirada',
      kind: 'reach',
      entityTag: 'tupac_amaru',
      pos: at(TUPAC_COMBAPATA_REAR, 0, 8),
      radius: 14,
      hidden: true,
      title: 'Acto IV · Levanta el cerco: lleva a Túpac Amaru de vuelta por Combapata',
    },
    // --- Act V: the wall of Combapata ---
    {
      id: 'a5_muro',
      kind: 'hold',
      pos: at(TUPAC_COMBAPATA_REAR),
      radius: 12,
      unitKind: UnitKind.WORKER,
      minUnits: 4,
      time: 40,
      consume: { resource: 'food', perSecond: 1.5 },
      raisesPhase: 'muro',
      deadline: 130,
      survivable: true,
      hidden: true,
      title: 'Acto V · Levanta el muro de Combapata: lleva obreros al paso antes de que llegue Del Valle',
    },
    {
      id: 'a5_resistir',
      kind: 'hold',
      pos: at(TUPAC_COMBAPATA_REAR, 0, 4),
      radius: 20,
      time: 90,
      minUnits: 8,
      fighters: true,
      keepsTime: true,
      hidden: true,
      title: 'Acto V · Resiste tras el muro: Diego Cristóbal necesita tiempo para salir al sur',
    },
    {
      id: 'a5_diego',
      kind: 'reach',
      entityTag: 'diego_cristobal',
      pos: at(REBELLION.langui, 2, -4),
      radius: 9,
      hidden: true,
      title: 'Acto V · Lleva a Diego Cristóbal al camino de Langui',
    },
    {
      id: 'bonus_canones',
      kind: 'destroy',
      entityTag: 'canones_valle',
      optional: true,
      hidden: true,
      title: 'Acto V · Sal del muro y calla los cinco cañones de Del Valle',
      reward: 'Dejan de caer balas sobre el muro',
    },
    {
      id: 'a5_ola',
      kind: 'wait',
      time: 26,
      optional: true,
      hidden: true,
      title: 'Acto V · Del Valle manda otra columna',
    },
    {
      id: 'vida_diego',
      kind: 'protect',
      entityTag: 'diego_cristobal',
      hidden: true,
      title: 'Mantén con vida a Diego Cristóbal',
    },
  ],
  triggers: [
    // --- Act I ---
    {
      id: 't_recuas',
      condition: { type: 'time', seconds: 0.5 },
      effects: [
        join(at(TRAIN_NORTH), [{ kind: UnitKind.CARAVAN, count: 3, tag: 'recua_norte' }], 3),
        join(at(TRAIN_SOUTH), [{ kind: UnitKind.CARAVAN, count: 4, tag: 'recua_sur' }], 3),
        { type: 'explore', pos: at(TRAIN_NORTH), radius: 14 },
        { type: 'explore', pos: at(TRAIN_SOUTH), radius: 14 },
        post(at(REBELLION.obraje, -2, 3), [
          { kind: UnitKind.SOLDIER, count: 7, tag: 'guardia_obraje' },
          { kind: UnitKind.RIFLEMAN, count: 3, tag: 'guardia_obraje' },
        ]),
      ],
    },
    {
      id: 't_intro',
      condition: { type: 'time', seconds: 4 },
      effects: [
        say(TUPAC, '—Las cartas llevan la firma de Arriaga. Los arrieros creen que obedecen al corregidor.'),
        say(MICAELA, '—Pues que nadie los haga esperar. Tú, a los fusiles; que otros bajen por las mulas.'),
      ],
    },
    {
      id: 't_fusiles_salen',
      condition: done('a1_fusiles'),
      effects: [
        walk(0, 'recua_norte', at(TUPAC_VIVERES_FRONT, 4, 2), 3),
        say('Arrieros', '—Fusiles y pólvora para el señor corregidor. ¿A Tungasuca, dice?', 6),
      ],
    },
    {
      id: 't_fusiles_llegan',
      condition: { type: 'unit_near', entityTag: 'recua_norte', pos: at(TUPAC_VIVERES_FRONT, 4, 2), radius: 7 },
      requiresAll: ['a1_fusiles'],
      effects: [
        gone(0, 'recua_norte'),
        join(at(TUPAC_VIVERES_FRONT, 4, 4), [{ kind: UnitKind.RIFLEMAN, count: 7 }]),
        say(TUPAC, '—Pocos fusiles y mucha gente que nunca tuvo uno. Repartidlos a quien sepa cargar.', 6),
      ],
    },
    {
      id: 't_mulas_salen',
      condition: done('a1_mulas'),
      effects: [walk(0, 'recua_sur', at(TUPAC_VIVERES_FRONT, -4, 2), 3)],
    },
    {
      id: 't_mulas_llegan',
      condition: { type: 'unit_near', entityTag: 'recua_sur', pos: at(TUPAC_VIVERES_FRONT, -4, 2), radius: 7 },
      requiresAll: ['a1_mulas'],
      effects: [
        gone(0, 'recua_sur'),
        { type: 'resources', amount: { food: 120, silver: 300 } },
        join(at(TUPAC_VIVERES_FRONT, -4, 4), [{ kind: UnitKind.CAVALRY, count: 3 }]),
        say(MICAELA, '—Mulas, bastimento y la caja de los tributos. Todo queda anotado.', 6),
      ],
    },
    {
      id: 't_obraje',
      condition: done('a1_fusiles'),
      requiresAll: ['a1_mulas'],
      effects: [
        { type: 'explore', pos: at(REBELLION.obraje), radius: 18 },
        say(
          MICAELA,
          '—En el obraje de Pomacanchi tejen encerrados los que deben al dueño. Abridlo, y que la ropa vuelva a quien la hizo.',
          9,
        ),
        open('a1_obraje'),
      ],
    },
    {
      id: 't_telas',
      condition: done('a1_obraje'),
      effects: [
        join(at(REBELLION.obraje, -4, 2), [{ kind: UnitKind.CARAVAN, count: 3, tag: 'telas' }], 3),
        join(at(REBELLION.obraje, -4, -2), [{ kind: UnitKind.WORKER, count: 4 }], 3),
        { type: 'explore', pos: at(REBELLION.acomayo), radius: 14 },
        { type: 'explore', pos: at(REBELLION.acos), radius: 14 },
        say(TUPAC, '—Estáis libres y vuestras deudas, pagadas. Cargad las telas: se reparten entre los pueblos.'),
        open('a1_pomacanchi'),
        open('a1_acomayo'),
        open('bonus_acos'),
      ],
    },
    cloth(
      't_pomacanchi',
      'a1_pomacanchi',
      REBELLION.pomacanchi,
      'Comuneros de Pomacanchi',
      '—Esta bayeta salió de nuestras manos y nunca la vestimos. Vamos con vosotros.',
    ),
    cloth(
      't_acomayo',
      'a1_acomayo',
      REBELLION.acomayo,
      'Comuneros de Acomayo',
      '—Si se acaban el reparto y el obraje, Acomayo también camina.',
    ),
    {
      id: 't_acos',
      condition: done('bonus_acos'),
      effects: [
        join(at(REBELLION.acos, 0, 1), [{ kind: UnitKind.SOLDIER, count: 8 }]),
        say(TOMASA, '—Acos no olvida esto. Cuando nos necesitéis, mandad aviso.', 6),
      ],
    },
    // --- Act II ---
    {
      id: 't_acto2',
      condition: done('a1_pomacanchi'),
      requiresAll: ['a1_acomayo'],
      effects: [
        close('bonus_acos', 'fail'),
        gone(0, 'telas'),
        { type: 'rest' },
        {
          type: 'act',
          kicker: 'Acto II · 17 de noviembre de 1780',
          title: 'Sangarará',
          image: 'media/cusco/intro-sangarara.webp',
          text: 'Arriaga ha muerto en la plaza de Tungasuca. Del Cusco sale contra la rebelión una columna de milicias al mando de Tiburcio Landa. Al caer la noche acampa en Sangarará, y se pone a nevar.',
        },
        { type: 'environment', event: 'nightfall' },
        { type: 'environment', event: 'snowfall' },
        // The column is inside the church, out of the snow: only its guard stands in the square.
        post(at(TUPAC_SANGARARA, 0, -1), [{ kind: UnitKind.SOLDIER, count: 5, tag: 'guardia_landa' }]),
        { type: 'explore', pos: at(TUPAC_SANGARARA), radius: 30 },
        say(TUPAC, '—Se han metido en la iglesia por el frío. Cerrad los tres caminos sin entrar en la plaza.'),
        open('a2_noroeste'),
        open('a2_nordeste'),
        open('a2_sur'),
      ],
    },
    {
      id: 't_cercados',
      condition: done('a2_noroeste'),
      requiresAll: ['a2_nordeste', 'a2_sur'],
      effects: [
        ...OUT_OF_CHURCH,
        say(TUPAC, '—¡Que salgan los criollos, las mujeres y los niños! ¡Nadie les hará daño!', 7),
        say('Milicianos de Landa', '—¡De aquí no sale nadie! ¡Atrancad esa puerta!', 6),
        open('a2_esperar'),
        open('a2_atacar'),
      ],
    },
    {
      id: 't_esperar',
      condition: done('a2_esperar'),
      unlessAny: ['a2_atacar'],
      effects: [
        close('a2_atacar', 'fail'),
        say(TUPAC, '—Esperad. Adentro disputan, y alguno más saldrá.', 6),
        open('a2_salen'),
      ],
    },
    {
      id: 't_salen',
      condition: opened('a2_salen'),
      unlessAny: ['a2_salen'],
      repeat: true,
      cooldown: 12,
      maxFires: 3,
      effects: OUT_OF_CHURCH,
    },
    {
      id: 't_reforzados',
      condition: done('a2_salen'),
      effects: [
        // Those Landa had brought from the villages by force come out with the rest, and stay.
        join(at(TUPAC_EXITS.sur), [{ kind: UnitKind.SOLDIER, count: 8 }]),
        sally(20, 11),
        open('a2_desorden'),
        say('Milicianos de Landa', '—¡Se nos van los indios auxiliares! ¡Formad en la plaza los demás!', 6),
        open('a2_batalla'),
      ],
    },
    {
      id: 't_atacar',
      condition: done('a2_atacar'),
      unlessAny: ['a2_esperar'],
      effects: [
        close('a2_esperar', 'fail'),
        sally(14, 8),
        open('a2_desorden'),
        say(TUPAC, '—No van a salir. ¡A la plaza!', 5),
        open('a2_batalla'),
      ],
    },
    {
      // Never a prize: it takes men of both sides and whoever stayed inside.
      id: 't_polvora',
      condition: { type: 'enemy_in_area', owner: 0, pos: at(TUPAC_SANGARARA), radius: 13 },
      requiresAll: ['a2_desorden'],
      effects: [
        { type: 'strike', owner: 1, pos: at(TUPAC_CHURCH_DOOR), radius: 9, damage: 25 },
        { type: 'strike', owner: 0, pos: at(TUPAC_CHURCH_DOOR), radius: 9, damage: 20 },
        { type: 'strike', pos: at(TUPAC_CHURCH, -7, 5), radius: 6, damage: 0, miss: true },
        { type: 'site_phase', phase: 'sangarara' },
        say('Comuneros', '—¡La pólvora! ¡Ha ardido la pólvora dentro de la iglesia!', 7),
      ],
    },
    {
      id: 't_sangarara',
      condition: done('a2_batalla'),
      effects: [
        gone(1, 'salen'),
        { type: 'environment', event: 'dawn' },
        { type: 'environment', event: 'snow_ends' },
        say(TUPAC, '—Hemos vencido y no hay de qué alegrarse. Sacad a los que queden vivos y enterrad a todos.', 9),
        open('a2_duelo'),
      ],
    },
    // --- Act III ---
    {
      id: 't_acto3',
      condition: done('a2_duelo'),
      effects: [
        gone(0, 'tupac_amaru'),
        { type: 'rest' },
        { type: 'environment', event: 'daylight' },
        {
          type: 'act',
          kicker: 'Acto III · Diciembre de 1780',
          title: '«Harto te he encargado»',
          image: 'media/cusco/intro-pilpinto.webp',
          text: 'Túpac Amaru lleva la rebelión al Collao y el Cusco gana tiempo. Micaela Bastidas le escribe el 6 de diciembre: los soldados se cansan y se vuelven a sus casas si no hay con qué mantenerlos. Mientras tanto, ella manda en Tungasuca.',
          speaker: MICAELA,
        },
        { type: 'camera', pos: at(TUPAC_VIVERES_FRONT), seconds: 2.5 },
        { type: 'resources', amount: { food: 60 } },
        join(at(REBELLION.acos, 0, 4), [
          { kind: UnitKind.INCA_SLINGER, count: 1, tag: 'tomasa_tito' },
          { kind: UnitKind.INCA_SLINGER, count: 9, tag: 'honderas' },
        ]),
        open('a3_viveres'),
        open('a3_centinela_norte'),
        open('a3_centinela_oeste'),
        open('a3_puente'),
        say(MICAELA, '—El ejército come todos los días. Si la despensa queda vacía, se irán, y tendrán razón.', 8),
        say(
          TOMASA,
          '—En la otra orilla de Pilpinto juntan soldados de Paruro. Mis mujeres tienen hondas; mandadnos gente.',
        ),
      ],
    },
    {
      id: 't_racion',
      condition: opened('a3_viveres'),
      repeat: true,
      cooldown: 10,
      effects: [{ type: 'ration', perHead: RATION }],
    },
    {
      id: 't_racion_puente',
      condition: opened('a3_puente'),
      requiresAll: ['a3_viveres'],
      repeat: true,
      cooldown: 10,
      effects: [{ type: 'ration', perHead: RATION }],
    },
    ...(['a3_viveres', 'a3_puente'] as const).map((goal, i): TriggerDef => ({
      id: `t_hambre_${i}`,
      condition: { type: 'stock_below', resource: 'food', amount: 1 },
      // One clock at a time: the second starts once the provisions are in.
      requiresAll: i === 0 ? ['a2_duelo'] : ['a3_viveres'],
      unlessAny: [goal],
      repeat: true,
      cooldown: 14,
      effects: [
        { type: 'desert', count: 2, pos: HOME, as: 'desertores' },
        say('Comuneros', '—Dos días sin rancho. Nos volvemos a la chacra: allí también esperan.', 5),
      ],
    })),
    {
      id: 't_desertores',
      condition: { type: 'unit_near', entityTag: 'desertores', pos: HOME, radius: 6 },
      repeat: true,
      cooldown: 2,
      effects: [
        { type: 'withdraw', owner: 0, entityTag: 'desertores', from: HOME, radius: 8, pos: HOME, disband: true },
      ],
    },
    ...[
      { after: 0, soldiers: 7, muskets: 2 },
      { after: 1, soldiers: 8, muskets: 3 },
      { after: 2, soldiers: 9, muskets: 4 },
    ].map(({ after, soldiers, muskets }): TriggerDef => ({
      id: `t_paruro_${after}`,
      // Paruro comes by its own clock, whoever is at the bridge.
      condition: opened('a3_puente', after === 0 ? 35 : 0),
      requiresAll: ['a2_duelo', ...(after === 0 ? [] : [`a3_ola_${after}`])],
      unlessAny: ['a3_puente'],
      effects: [
        column(at(REBELLION.paruro, 8, -4), at(BRIDGE_HEAD), [
          { kind: UnitKind.SOLDIER, count: soldiers, tag: 'paruro' },
          { kind: UnitKind.RIFLEMAN, count: muskets, tag: 'paruro' },
        ]),
        ...(after < 2 ? [open(`a3_ola_${after + 1}`)] : []),
      ],
    })),
    {
      // Nobody holds the bridge: what was gained there is lost again.
      id: 't_puente_perdido',
      condition: { type: 'enemy_in_area', pos: at(BRIDGE_HEAD), radius: 8 },
      requiresAll: ['a2_duelo'],
      unlessAny: ['a3_puente'],
      repeat: true,
      cooldown: 4,
      effects: [{ type: 'setback', objectiveId: 'a3_puente', seconds: 4 }],
    },
    {
      id: 't_paruro_pasa_aviso',
      condition: opened('a3_puente', 210),
      effects: [
        {
          type: 'dialogue',
          speaker: TOMASA,
          text: '—¡Pasan el puente! ¡Van a Tungasuca, a por los víveres y a por Micaela!',
          duration: 7,
          urgent: true,
        },
      ],
    },
    {
      id: 't_paruro_pasa',
      condition: opened('a3_puente', 210),
      unlessAny: ['a3_puente'],
      unlessAlive: 'a_tungasuca',
      repeat: true,
      cooldown: 30,
      effects: [
        column(at(REBELLION.paruro, 8, -4), at(TUPAC_VIVERES_FRONT), [
          { kind: UnitKind.SOLDIER, count: 14, tag: 'a_tungasuca' },
          { kind: UnitKind.RIFLEMAN, count: 6, tag: 'a_tungasuca' },
        ]),
      ],
    },
    {
      id: 't_saqueo',
      condition: { type: 'enemy_in_area', pos: at(TUPAC_VIVERES_FRONT), radius: 12 },
      requiresAll: ['a2_duelo'],
      unlessAny: ['a3_puente'],
      repeat: true,
      cooldown: 8,
      effects: [{ type: 'resources', amount: { food: -60 } }],
    },
    {
      id: 't_viveres',
      condition: done('a3_viveres'),
      effects: [say(MICAELA, '—Con esto comen quince días. Coca, maíz y tocino: contadlo otra vez.', 6)],
    },
    {
      id: 't_puente',
      condition: done('a3_puente'),
      effects: [say(TOMASA, '—El puente es nuestro. Que lo cuenten en Paruro.', 6)],
    },
    // --- Act IV ---
    {
      id: 't_acto4',
      condition: done('a3_puente'),
      requiresAll: ['a3_viveres', 'a3_centinela_norte', 'a3_centinela_oeste'],
      effects: [
        gone(1, 'paruro'),
        gone(0, 'desertores'),
        { type: 'rest' },
        {
          type: 'act',
          kicker: 'Acto IV · Enero de 1781',
          title: 'El cerco del Cusco',
          image: 'media/cusco/intro-cusco.webp',
          text: 'Túpac Amaru vuelve del Collao y sube a los cerros del Cusco. Pero el socorro de Lima entró en la ciudad el primer día de enero, y sus cartas al Cabildo no tienen respuesta.',
        },
        join(at(REBELLION.subida), [
          { kind: UnitKind.RIFLEMAN, count: 1, tag: 'tupac_amaru' },
          { kind: UnitKind.SOLDIER, count: 12 },
          { kind: UnitKind.INCA_SLINGER, count: 6 },
        ]),
        { type: 'explore', pos: at(REBELLION.picchu), radius: 34 },
        { type: 'explore', pos: at(REBELLION.subida), radius: 24 },
        { type: 'camera', pos: at(REBELLION.subida), seconds: 3 },
        say(TUPAC, '—No vengo a arrasar el Cusco. Desde el cerro lo entenderán. Subid conmigo.'),
        open('a4_subir'),
      ],
    },
    {
      id: 't_canones',
      condition: done('a4_subir'),
      effects: [
        join(at(GUNS), [{ kind: UnitKind.ARTILLERY, count: 2, tag: 'canones' }], 3),
        say(TUPAC, '—Figueroa, los cañones son tuyos. Que nos oigan ahí abajo.', 6),
        open('a4_canones'),
      ],
    },
    ...SHORT_SHOTS.map((spot, i): TriggerDef => ({
      id: `t_corto_${i}`,
      condition: opened('a4_canones'),
      repeat: true,
      cooldown: 5 + i * 1.5,
      maxFires: 4,
      effects: [{ type: 'strike', pos: at(spot), radius: 4, damage: 0, miss: true }],
    })),
    {
      id: 't_sospecha',
      condition: done('a4_canones'),
      effects: [
        say('Comuneros', '—Ni uno. O caen cortos o se van por alto. Y él dice que es la pólvora.', 6),
        open('a4_figueroa'),
      ],
    },
    {
      id: 't_figueroa',
      condition: done('a4_figueroa'),
      effects: [
        say(TUPAC, '—Las cuñas están mal puestas, Figueroa. Las dos. Apártate de las piezas.', 7),
        say(
          'La Gran Rebelión',
          'El obispo Moscoso escribirá que Juan Antonio de Figueroa torcía los tiros a propósito. Nadie más lo prueba.',
          9,
        ),
        // Now that ours shoot straight, the city brings its own guns out to answer.
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.ARTILLERY, count: 2, tag: 'bateria' },
            { kind: UnitKind.SOLDIER, count: 8, tag: 'bateria' },
            { kind: UnitKind.RIFLEMAN, count: 4, tag: 'bateria' },
          ],
          pos: at(CUSCO_SORTIE),
          objective: 'position',
          radius: 4,
          quiet: true,
        },
        walk(1, 'bateria', at(CUSCO_BATTERY), 2.6),
        open('a4_bateria'),
      ],
    },
    {
      id: 't_vanguardia',
      condition: done('a4_bateria'),
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: [{ kind: UnitKind.INCA_WARRIOR, count: 14, tag: 'vanguardia' }],
          pos: at(CUSCO_SORTIE),
          objective: 'position',
          radius: 5,
          quiet: true,
        },
        walk(1, 'vanguardia', at(REBELLION.laderas, 4, -4), 2.6),
        say(
          'Comuneros',
          '—¡Suben! Pero los que ponen delante son indios como nosotros, de los pueblos de Pumacahua.',
          8,
        ),
        say(TUPAC, '—Detrás vienen los fusiles. Saben muy bien a quién nos ponen enfrente.', 7),
        open('a4_contener'),
        open('a4_atacar'),
      ],
    },
    {
      id: 't_contener',
      condition: done('a4_contener'),
      unlessAny: ['a4_atacar'],
      effects: [
        close('a4_atacar', 'fail'),
        close('a4_vanguardia', 'fail'),
        say(TUPAC, '—No he levantado esta tierra para matar a los míos. Que nadie tire contra ellos.', 8),
        column(at(CUSCO_SORTIE, 6, 0), at(REBELLION.picchu), [
          { kind: UnitKind.SOLDIER, count: 10, tag: 'salida' },
          { kind: UnitKind.RIFLEMAN, count: 6, tag: 'salida' },
          { kind: UnitKind.REALISTA_DRAGON, count: 4, tag: 'salida' },
        ]),
        open('a4_sostener'),
      ],
    },
    {
      id: 't_atacar_vanguardia',
      condition: done('a4_atacar'),
      unlessAny: ['a4_contener'],
      effects: [
        close('a4_contener', 'fail'),
        close('a4_sostener', 'fail'),
        { type: 'desert', count: 8, pos: HOME, as: 'desertores' },
        say('Comuneros', '—Son nuestra gente. Con esto no podemos.', 6),
        {
          type: 'withdraw',
          owner: 1,
          entityTag: 'vanguardia',
          pos: at(REBELLION.picchu, 0, 10),
        },
        column(at(CUSCO_SORTIE, 6, 0), at(REBELLION.picchu), [
          { kind: UnitKind.SOLDIER, count: 8, tag: 'salida' },
          { kind: UnitKind.RIFLEMAN, count: 4, tag: 'salida' },
        ]),
        open('a4_vanguardia'),
      ],
    },
    {
      id: 't_vanguardia_rota',
      condition: done('a4_vanguardia'),
      effects: [
        say('Comuneros', '—Han vuelto a entrar y han cerrado. Allá abajo hay parientes nuestros, señor.', 7),
        { type: 'desert', count: 4, pos: HOME, as: 'desertores' },
        open('a4_noche'),
      ],
    },
    ...(['a4_sostener', 'a4_noche'] as const).map((goal, i): TriggerDef => ({
      id: `t_levantar_${i}`,
      condition: done(goal),
      effects: [
        say(
          TUPAC,
          i === 0
            ? '—La gente se va de noche, no hay qué comer y la ciudad no abre. Levantamos el cerco.'
            : '—Hemos roto su línea y la ciudad sigue cerrada. Y cada noche somos menos. Levantamos el cerco.',
          9,
        ),
        walk(1, 'vanguardia', at(CUSCO_SORTIE), 2.8),
        open('a4_retirada'),
      ],
    })),
    {
      id: 't_persecucion',
      condition: opened('a4_retirada'),
      effects: [
        column(at(CUSCO_BATTERY), at(REBELLION.subida), [{ kind: UnitKind.REALISTA_DRAGON, count: 6, tag: 'salida' }]),
      ],
    },
    ...['a4_subir', 'a4_canones', 'a4_figueroa', 'a4_bateria', 'a4_sostener', 'a4_noche', 'a4_retirada'].map(
      (goal): TriggerDef => ({
        id: `t_racion_${goal}`,
        condition: opened(goal),
        repeat: true,
        cooldown: 10,
        effects: [{ type: 'ration', perHead: SIEGE_RATION }],
      }),
    ),
    ...siegeWears('a4_subir', 80, REBELLION.subida),
    ...['a4_figueroa', 'a4_bateria', 'a4_contener', 'a4_sostener', 'a4_vanguardia', 'a4_retirada'].flatMap((goal) =>
      siegeWears(goal, 100, REBELLION.picchu),
    ),
    // --- Act V ---
    {
      id: 't_acto5',
      condition: done('a4_retirada'),
      effects: [
        gone(1, 'salida'),
        gone(1, 'vanguardia'),
        gone(0, 'desertores'),
        { type: 'rest' },
        { type: 'site_phase', phase: 'muro_obras' },
        {
          type: 'act',
          kicker: 'Acto V · Abril de 1781',
          title: 'El muro de Combapata',
          image: 'media/cusco/intro-muro.webp',
          text: 'José del Valle ha salido del Cusco con más de quince mil hombres en seis columnas. La rebelión rompe el puente y levanta un muro de adobe coronado de espinos en el camino de Tinta.',
        },
        { type: 'camera', pos: at(TUPAC_COMBAPATA_REAR), seconds: 2.5 },
        { type: 'resources', amount: { food: 160 } },
        join(at(TUPAC_COMBAPATA_REAR, 0, 14), [
          { kind: UnitKind.SOLDIER, count: 14 },
          { kind: UnitKind.INCA_SLINGER, count: 8 },
        ]),
        join(at(TUPAC_COMBAPATA_REAR, -8, 16), [
          { kind: UnitKind.RIFLEMAN, count: 1, tag: 'diego_cristobal' },
          { kind: UnitKind.CAVALRY, count: 5, tag: 'familia' },
        ]),
        say(TUPAC, '—Diego, si esto se rompe, tú no estarás aquí. Llévate a los muchachos a Azángaro.', 8),
        say(DIEGO, '—Me iré cuando el muro esté en pie. No antes.', 5),
        open('vida_diego'),
        open('a5_muro'),
      ],
    },
    { id: 't_muro', condition: done('a5_muro'), effects: [{ type: 'site_phase', phase: 'muro' }] },
    {
      id: 't_sin_muro',
      condition: { type: 'objective', objectiveId: 'a5_muro', state: 'failed' },
      effects: [say('Comuneros', '—¡Ya están aquí, y el muro a medio hacer! ¡A pecho, entonces!', 6)],
    },
    {
      id: 't_del_valle',
      condition: over('a5_muro'),
      effects: [
        { type: 'explore', pos: at(VALLE_BATTERY), radius: 16 },
        post(at(VALLE_BATTERY), [{ kind: UnitKind.ARTILLERY, count: 5, tag: 'canones_valle' }]),
        open('bonus_canones'),
        column(at(VALLE_CAMP), at(TUPAC_COMBAPATA_REAR), [
          { kind: UnitKind.SOLDIER, count: 12, tag: 'del_valle' },
          { kind: UnitKind.RIFLEMAN, count: 6, tag: 'del_valle' },
        ]),
        open('a5_resistir'),
        open('a5_diego'),
        open('a5_ola'),
        say(TUPAC, '—¡Cinco cañones! ¡Todos al pie del muro! ¡Diego, ahora!', 7),
      ],
    },
    // The five guns fire on the wall for as long as they stand.
    ...WALL_SHOTS.map((spot, i): TriggerDef => ({
      id: `t_bala_${i}`,
      condition: opened('a5_resistir'),
      unlessAny: ['bonus_canones', 'a5_resistir'],
      repeat: true,
      cooldown: 7 + i * 3,
      effects: [
        { type: 'strike', pos: at(spot), radius: 4, damage: 0, miss: true },
        { type: 'strike', owner: 0, pos: at(spot), radius: 3.5, damage: 8 },
      ],
    })),
    {
      id: 't_del_valle_2',
      condition: opened('a5_resistir'),
      unlessAny: ['a5_resistir'],
      repeat: true,
      cooldown: 28,
      maxFires: 6,
      requiresAll: ['a5_ola'],
      effects: [
        column(at(VALLE_CAMP), at(TUPAC_COMBAPATA_REAR), [
          { kind: UnitKind.SOLDIER, count: 7, tag: 'del_valle' },
          { kind: UnitKind.RIFLEMAN, count: 3, tag: 'del_valle' },
        ]),
      ],
    },
    {
      // Fifteen thousand men: the wall holds them for a while, not for ever.
      id: 't_del_valle_todos',
      condition: opened('a5_diego', 190),
      unlessAny: ['a5_diego'],
      repeat: true,
      cooldown: 24,
      effects: [
        column(at(VALLE_CAMP), at(TUPAC_COMBAPATA_REAR, 0, 10), [
          { kind: UnitKind.SOLDIER, count: 14, tag: 'del_valle' },
          { kind: UnitKind.RIFLEMAN, count: 6, tag: 'del_valle' },
          { kind: UnitKind.REALISTA_DRAGON, count: 4, tag: 'del_valle' },
        ]),
      ],
    },
    {
      id: 't_emboscada',
      condition: { type: 'unit_near', entityTag: 'diego_cristobal', pos: at(REBELLION.langui, 24, -26), radius: 16 },
      requiresAll: ['a5_muro'],
      effects: [
        column(at({ x: 166, z: 262 }), at(REBELLION.langui, 12, -14), [
          { kind: UnitKind.REALISTA_DRAGON, count: 4, tag: 'jinetes' },
        ]),
        say(DIEGO, '—¡Jinetes por la derecha! ¡No os paréis!', 5),
      ],
    },
    {
      id: 't_diego_libre',
      condition: done('a5_diego'),
      effects: [say(DIEGO, '—Desde Azángaro volveremos. Que lo sepan en el Cusco.', 7)],
    },
    {
      id: 't_final',
      condition: done('a5_resistir'),
      requiresAll: ['a5_diego'],
      effects: [say(TUPAC, '—Ya está lejos. Ahora, cada uno por su camino: esto no se acaba con nosotros.', 10)],
    },
  ],
};
