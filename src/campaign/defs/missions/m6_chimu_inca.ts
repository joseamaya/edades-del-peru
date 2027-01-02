import { Era, CivId, HistoricalPeriod, UnitKind, BuildingKind } from '../../../core/types';
import { whileOpen } from '../lines';
import type { MissionAnchor, MissionDef, MissionPoint, TriggerEffect } from '../../types';
import {
  CHIMU_ACEQUIA,
  CHIMU_ALLIES_CAMP,
  CHIMU_CAMP,
  CHIMU_CAPTIVES,
  CHIMU_DRY_LAND,
  CHIMU_FORTRESS,
  CHIMU_GATE,
  CHIMU_HOMAGE,
  CHIMU_HUARMEY,
  CHIMU_LITTER_HALT,
  CHIMU_LITTER_TURN,
  CHIMU_MAP_SIZE,
  CHIMU_CROSSINGS,
  CHIMU_NEW_ACEQUIA,
  CHIMU_NEW_CROSSINGS,
  CHIMU_PARAMONGA,
  CHIMU_PRINCE,
  CHIMU_SANTA,
  CHIMU_SANTA_CAMP,
  CHIMU_SANTA_FORD,
  CHIMU_SANTA_UPSTREAM,
  CHIMU_SHORE,
  CHIMU_SOWN,
  CHIMU_TENTS,
  CHIMU_VALLEY,
  CHIMU_VALLEY_SOUTH,
} from '../../../model/defs/chimuSite';
import { CHIMU_COAST_ROAD } from '../../../model/defs/esplanades';
import { CHIMU_CITY_ANCHOR, CHIMU_VILLAGES } from '../../../model/defs/chimuCity';

type Ground = Readonly<{ x: number; z: number }>;
/** A world-metre place as the layout's fraction, and as an effect's absolute point. */
const fraction = (p: Ground): MissionAnchor => ({ x: p.x / CHIMU_MAP_SIZE, z: p.z / CHIMU_MAP_SIZE });
const at = (p: Ground, dx = 0, dz = 0): MissionPoint => ({ dx: p.x + dx, dz: p.z + dz });
const ellipse = (p: Ground & { rx: number; rz: number }) => ({
  ...fraction(p),
  rx: p.rx / CHIMU_MAP_SIZE,
  rz: p.rz / CHIMU_MAP_SIZE,
});

/** East of the ciudadelas, in the open quarter between them and the foothills. */
const CHIMU_SEAT = { x: 226, z: 34 } as const;
/** Where the men of the other valleys gather before they cross the fields. */
const HOST_WEST = { x: 60, z: 62 } as const;
const HOST_EAST = { x: 214, z: 64 } as const;
/** Where the litter comes into sight, round the east wall of the city. */
const CHIMU_LITTER_START = { x: 206, z: 48 } as const;
/** The last line of Chimor, between the fields and the walls. */
const CHIMU_GUARD = { x: 138, z: 61 } as const;

const line = (speaker: string, text: string, duration?: number): TriggerEffect => ({
  type: 'dialogue',
  speaker,
  text,
  ...(duration ? { duration } : {}),
});
const TUPAC = 'Túpac Yupanqui';
const objective = (
  objectiveId: string,
  state: 'activate' | 'complete' | 'fail',
  announce?: boolean,
): TriggerEffect => ({
  type: 'objective',
  objectiveId,
  state,
  ...(announce === undefined ? {} : { announce }),
});

/** A Chimú body: warriors in front, a third of them slingers. */
const chimu = (tag: string, soldiers: number, slingers: number, elite = 0) => [
  ...(elite ? [{ kind: UnitKind.CHIMU_FIXI, count: elite, tag }] : []),
  { kind: UnitKind.SOLDIER, count: soldiers, tag },
  { kind: UnitKind.MUSKETEER, count: slingers, tag },
];

/** One wave of the men called up from every valley (Garcilaso, VI, 33). */
const hostWave = (spawn: Ground, soldiers: number, slingers: number, elite: number): TriggerEffect => ({
  type: 'wave',
  owner: 1,
  units: chimu('hueste_chimu', soldiers, slingers, elite),
  spawn: at(spawn),
  pos: at(CHIMU_VALLEY),
  target: at(CHIMU_VALLEY),
  radius: 8,
  formation: 'host',
  tactic: { kind: 'barrage', seconds: 8, standoff: 22 },
  press: true,
});

/** The march to the Santa opens whichever way the captives were settled. */
const OPEN_SANTA: TriggerEffect[] = [
  objective('a3_marcha', 'activate'),
  { type: 'explore', pos: at(CHIMU_SANTA), radius: 26 },
];

/** Fewer than this after the Santa's first attack, and the prince asks for new men. */
const THIN_ARMY = 30;
/** Fewer than this when the relief comes, or while it fights, and more of the twenty thousand follow it. */
const BROKEN_ARMY = 15;

/** Twenty thousand more men came from Cusco (Garcilaso, VI, 32-33); here, a symbolic body. */
const RELIEF: TriggerEffect[] = [
  {
    type: 'wave',
    owner: 0,
    units: [
      { kind: UnitKind.INCA_WARRIOR, count: 10, tag: 'refuerzo_cusco' },
      { kind: UnitKind.SOLDIER, count: 12, tag: 'refuerzo_cusco' },
      { kind: UnitKind.INCA_SLINGER, count: 8, tag: 'refuerzo_cusco' },
    ],
    spawn: at(CHIMU_VALLEY_SOUTH),
    pos: at(CHIMU_VALLEY),
    target: at(CHIMU_VALLEY, 0, 8),
    radius: 8,
    formation: 'host',
  },
  // Garcilaso (VI, 33): the men of Chimu lost heart when they saw it. They break off and form again before the city.
  { type: 'withdraw', owner: 1, entityTag: 'hueste_chimu', pos: at(CHIMU_GUARD), rout: true },
  // The lord's own men stand there: the counterattack has ground to win.
  {
    type: 'wave',
    owner: 1,
    units: chimu('hueste_chimu', 13, 7, 6),
    spawn: at(CHIMU_GUARD, 28, -2),
    pos: at(CHIMU_GUARD),
    radius: 6,
    objective: 'position',
    formation: 'host',
    tactic: { kind: 'hold_works' },
  },
  { type: 'explore', pos: at(CHIMU_GUARD), radius: 22 },
  { type: 'ritual', pos: at(CHIMU_VALLEY_SOUTH), sound: 'pututu' },
  whileOpen(['a4_romper'], line(TUPAC, '¡Ahora! ¡Todos adelante!')),
  line(
    'Crónica',
    'Los veinte mil hombres pedidos al Cusco cruzan el vado. La gente de Chimu pierde el ánimo al verlos.',
  ),
  { type: 'camera', pos: at(CHIMU_VALLEY_SOUTH), zoom: 52, seconds: 2 },
  objective('a4_romper', 'activate'),
];

export const m6ChimuInca: MissionDef = {
  id: 'm6_chimu_inca',
  commanders: ['tupac_yupanqui', 'cuismancu', 'chuquimancu', 'minchancaman'],
  title: 'La Guerra del Norte',
  subtitle: 'Costa norte · c. 1460–1470',
  history:
    'Al norte de los valles ya ganados por el Tahuantinsuyo está Chimor, el reino más poderoso de la costa, con su capital en Chan Chan.\n' +
    'Según Garcilaso, el príncipe marcha con treinta mil hombres y con dos señores yungas, viejos enemigos de Chimu. Valle a valle, de Paramonga al valle de Chimu, la guerra es de las más duras que pelearon los incas.',
  victory:
    'Minchancaman se rinde y conserva su señorío. El agua corre hacia tierras nuevas, y en Paramonga se levanta una fortaleza como trofeo.',
  defeat: 'Túpac Yupanqui cae en el norte y el ejército vuelve al Cusco sin haber vencido a Chimor.',
  period: HistoricalPeriod.LATE_HORIZON,
  statsPeriod: true,
  tutorial: true,
  modelMission: true,
  narrator: 'Túpac Yupanqui',
  // Played as a letterboxed film: the prince, the campaign map drawn from this terrain and the order to march. The
  // intro says which chronicle it follows and does not give the outcome away.
  introStyle: 'cinema',
  intro: [
    {
      kicker: 'Costa norte · c. 1460–1470',
      title: 'La Guerra del Norte',
      text: 'Más allá de los valles ganados está Chimor. Túpac Yupanqui sube por la costa a pedirle obediencia. Garcilaso, a quien sigue esta historia, llama al jefe «príncipe Inca Yupanqui».',
      seconds: 12,
      source: 'docs/historia/campanas/chimu_inca.md',
      image: 'media/chimu/cine-costa.webp',
      motion: 'push',
    },
    {
      kicker: 'De sur a norte',
      title: 'Cuatro valles',
      text: 'Paramonga, Huarmey, el Santa y el valle de Chimu: ríos verdes separados por arena. El mapa junta unos 350 km de costa. Cieza cuenta la campaña al revés, de norte a sur.',
      seconds: 13,
      source: 'docs/historia/campanas/chimu_inca.md',
      map: {
        view: { x: 0, z: 0, size: CHIMU_MAP_SIZE },
        marks: [
          { ...CHIMU_PARAMONGA, label: 'Paramonga', side: 'place' },
          { ...CHIMU_HUARMEY, label: 'Huarmey', side: 'place' },
          { ...CHIMU_SANTA_FORD, label: 'Santa', side: 'place' },
          { ...CHIMU_CAMP, label: 'Túpac Yupanqui', side: 'player', delay: 0.6 },
          { ...CHIMU_CITY_ANCHOR, label: 'Minchancaman', side: 'enemy', delay: 1 },
        ],
        routes: [
          {
            side: 'player',
            label: 'Avance',
            points: [CHIMU_CAMP, CHIMU_PARAMONGA, CHIMU_HUARMEY, CHIMU_SANTA, CHIMU_VALLEY].map((p) => ({ ...p })),
            delay: 1.6,
            draw: 3.4,
          },
        ],
      },
    },
    {
      kicker: 'Tu mando',
      title: 'La entrada de Paramonga',
      text: 'Tú mandas con Túpac Yupanqui: si cae, la guerra termina. Los guerreros de Chimu esperan al otro lado del río. Cruza el vado y gana la entrada del valle.',
      seconds: 12,
      source: 'docs/historia/campanas/chimu_inca.md',
      image: 'media/chimu/cine-vanguardia.webp',
      motion: 'pan-right',
    },
  ],
  epilogueImage: 'media/chimu/intro-epilogo.webp',
  playerCiv: CivId.INCA,
  enemyCiv: CivId.CHIMU,
  map: { seed: 1470, type: 'coast', size: CHIMU_MAP_SIZE },
  // 400 m at a brisk walk: 2:39 of game time, the model-mission crossing band.
  unitSpeedScale: 0.91,
  region: 'north_coast',
  layout: {
    labels: [
      { text: 'Chan Chan', ...fraction(CHIMU_CITY_ANCHOR), kind: 'settlement' },
      { text: 'Paramonga', ...fraction(CHIMU_PARAMONGA), kind: 'region' },
      { text: 'Huarmey', ...fraction(CHIMU_HUARMEY), kind: 'region' },
      { text: 'Santa', ...fraction(CHIMU_SANTA), kind: 'region' },
      { text: 'Valle de Chimu', ...fraction(CHIMU_VALLEY), kind: 'region' },
    ],
    base: fraction(CHIMU_CAMP),
    enemyBase: fraction(CHIMU_SEAT),
    site: {
      id: 'chimu_site',
      y: 5,
      focus: fraction(CHIMU_CITY_ANCHOR),
      // The city with its quarters, the villages, the fields and the hill of the fortress: no scattered trees there.
      keepout: [
        { x: 138 / CHIMU_MAP_SIZE, z: 36 / CHIMU_MAP_SIZE, rx: 86 / CHIMU_MAP_SIZE, rz: 38 / CHIMU_MAP_SIZE },
        ...CHIMU_SOWN.map(ellipse),
        // The ground the army forms on, before the ford.
        ellipse({ x: 128, z: 344, rx: 14, rz: 7 }),
        ...[CHIMU_PARAMONGA, CHIMU_HUARMEY, CHIMU_SANTA, CHIMU_VALLEY].map((p) => ellipse({ ...p, rx: 16, rz: 11 })),
        // No scrub in the yards of the villages, nor on the sand by the sea: it grows by the rivers.
        ...CHIMU_VILLAGES.map(({ x, z }) => ellipse({ x, z, rx: 9.5, rz: 9.5 })),
        ...CHIMU_SHORE.map(ellipse),
        ellipse(CHIMU_DRY_LAND),
        ellipse({ ...CHIMU_FORTRESS, rx: 19, rz: 16 }),
      ],
      // The prince's camp: no tree over its tents. The first bushes and the stones stand from 9.5 m out.
      cleared: [
        ellipse({ ...CHIMU_CAMP, rx: 9, rz: 9 }),
        // The captives wait on bare ground.
        ellipse({ ...CHIMU_CAPTIVES, rx: 8, rz: 7 }),
        // The coast road is walked every day: nothing grows on it.
        ...CHIMU_COAST_ROAD.map(([x, z]) => ellipse({ x, z, rx: 4.5, rz: 5.5 })),
        ...Object.values(CHIMU_TENTS).flatMap(({ hearths }) => hearths.map((h) => ellipse({ ...h, rx: 11, rz: 11 }))),
      ],
      buildKeepout: [
        { x: 138 / CHIMU_MAP_SIZE, z: 36 / CHIMU_MAP_SIZE, rx: 86 / CHIMU_MAP_SIZE, rz: 38 / CHIMU_MAP_SIZE },
        ellipse(CHIMU_DRY_LAND),
        ellipse({ ...CHIMU_FORTRESS, rx: 16, rz: 14 }),
      ],
      phase: 'chimor',
    },
    // The old acequia already runs; the new one waits for the prince's order (Garcilaso, VI, 33).
    canal: {
      name: 'Acequia del valle de Chimu',
      ...fraction({ x: 150, z: 66 }),
      path: CHIMU_ACEQUIA.map(fraction),
      crossings: CHIMU_CROSSINGS.map(fraction),
      width: 2.2,
      initiallyOpen: true,
      irrigation: true,
      heritageId: 'chimu_canal',
      lockedUntilObjective: 'a5_acequia',
      lockedHint: 'Esta acequia ya riega las chacras del valle: no hay que tocarla.',
      branches: [
        {
          name: 'Acequia nueva',
          path: CHIMU_NEW_ACEQUIA.map(fraction),
          crossings: CHIMU_NEW_CROSSINGS.map(fraction),
          width: 1.8,
          lockedUntilObjective: 'a5_acequia',
          lockedHint: 'La acequia nueva se abrirá cuando el valle esté en paz.',
        },
      ],
    },
    hazards: [
      ...CHIMU_SOWN.map((field) => ({ kind: 'field' as const, ...ellipse(field) })),
      { kind: 'field', ...ellipse(CHIMU_DRY_LAND), grows: 'acequia_crop' },
    ],
    litter: { tag: 'minchancaman', halt: { ...CHIMU_LITTER_HALT } },
    terrain: {
      flats: [
        { name: 'Paramonga', ...fraction(CHIMU_PARAMONGA), rx: 26 / CHIMU_MAP_SIZE, rz: 16 / CHIMU_MAP_SIZE },
        { name: 'Valle de Chimu', ...fraction(CHIMU_VALLEY), rx: 38 / CHIMU_MAP_SIZE, rz: 16 / CHIMU_MAP_SIZE },
      ],
    },
  },
  mapOverrides: {
    // Food shrub and cactus of the north coast (`docs/historia/paisaje-inca.md`).
    berryShrub: 'pacae',
    cactus: 'giganton',
    culturalLandscape: null,
    // No mines: the silver slot is prestige goods, which nobody digs up.
    resources: { noMines: true },
    // The desert stays bare between valleys: the green is the riverside scrub and the willows by the water, as in
    // the Moche mission on this same coast (`docs/historia/paisaje-preinca.md`).
    vegetation: {
      density: 0.12,
      variants: { broad: 0, algarrobo: 0.7, sauce: 0.3 },
      coverStyle: 'caral',
      wild: { dry: 0.5 },
      groundCoverWeights: { grass: 1.6, shrub: 0.6, pebble: 0.4, gravel: 0.3 },
      groundCover: 1,
      riverbank: { reach: 24, variants: { sauce: 0.75, algarrobo: 0.25 } },
    },
  },
  atmosphere: {
    fogDensity: 0.0014,
    sunWarmth: 1.04,
    skyTint: '#e2d8c6',
    naturalLight: {
      bounce: '#a89070',
      ground: { trodden: '#a68868', tilled: '#806d57', pale: '#b8986c', adobe: 0.72 },
    },
  },
  timeOfDay: 'morning',
  startingEra: Era.TAHUANTINSUYO,
  // The army carries its food; the workers who follow it feed it again at the Santa.
  startingResources: { food: 900, wood: 500, silver: 300, stone: 120 },
  start: {
    enemyOpeningUnits: false,
    // Thirty-six fighters for Garcilaso's thirty thousand.
    units: [
      // Behind his line: the first charge breaks on his men, not on him.
      { kind: UnitKind.INCA_WARRIOR, dx: 6, dz: -3, count: 1, tag: 'tupac_yupanqui' },
      { kind: UnitKind.INCA_WARRIOR, dx: 9, dz: -14, count: 5 },
      { kind: UnitKind.SOLDIER, dx: 6, dz: -17, count: 18 },
      { kind: UnitKind.INCA_SLINGER, dx: 3, dz: -10, count: 12 },
      { kind: UnitKind.WORKER, dx: -8, dz: 4, count: 2 },
    ],
    // The opening flight crosses the valley to be won: without this it flew over black fog.
    explored: [
      { pos: at(CHIMU_PARAMONGA), radius: 34 },
      { pos: at(CHIMU_PARAMONGA, -4, 22), radius: 30 },
    ],
  },
  mark: [
    { tag: 'chan_chan', kind: BuildingKind.CENTER, owner: 1 },
    { tag: 'campamento', kind: BuildingKind.CENTER, owner: 0 },
  ],
  // The lord of Chimu fights with the hosts the script calls up, not with a skirmish economy.
  // Every man of Chimor follows the script (`press`, `hold_works`). The AI would turn a wave that sees no one yet
  // on the nearest building, a hundred metres behind the battle.
  enemy: { active: true, difficulty: 'hard', aggression: 1.2, economy: false, attacks: false, scripted: true },
  // The Inca line is melee and slings: no bow (RIFLEMAN) and no market economy in the northern war.
  allowedUnits: [
    UnitKind.WORKER,
    UnitKind.SOLDIER,
    UnitKind.INCA_WARRIOR,
    UnitKind.INCA_SLINGER,
    UnitKind.SCOUT,
    UnitKind.COMMISSAR,
  ],
  allowedBuildings: [
    BuildingKind.HOUSE,
    BuildingKind.FARM,
    BuildingKind.MILL,
    BuildingKind.SAWMILL,
    BuildingKind.REFINERY,
    BuildingKind.BARRACKS,
    BuildingKind.ARSENAL,
    BuildingKind.WALL,
    BuildingKind.GATE,
    BuildingKind.TOWER,
    BuildingKind.FORTRESS,
    BuildingKind.INSTITUTE,
  ],
  allowedTechs: ['irrigation_canal', 'andean_loom', 'quipus_watchers', 'amauta_words', 'swift_chasquis'],
  // The silver slot is prestige goods (metalwork and cloth), never coin; the sawmill is the valley's firewood.
  resourceNames: { silver: 'Bienes de prestigio' },
  resourceIcons: { silver: '🧶' },
  // The goods come with the war chest: what the workshops and the seat's works may ask for. Building costs ask for none.
  buildingCosts: {
    [BuildingKind.REFINERY]: { wood: 60 },
    [BuildingKind.BARRACKS]: { wood: 120 },
    [BuildingKind.ARSENAL]: { wood: 100 },
    [BuildingKind.INSTITUTE]: { wood: 100 },
    [BuildingKind.FORTRESS]: { wood: 200, stone: 80 },
  },
  // The army sleeps in tents: Tupac Inca had them made for his campaigns (Cieza, Señorío, ch. LX).
  buildingModels: {
    [BuildingKind.CENTER]: { type: 'chiefs_tent' },
    [BuildingKind.HOUSE]: { type: 'camp_tent' },
  },
  openingBuildingModels: true,
  markers: [
    { kind: 'field_camp', camp: CHIMU_TENTS.prince },
    { kind: 'field_camp', camp: CHIMU_TENTS.allies, from: 'a2_vuelven' },
    // Whichever way the captives go, the army marches on the Santa: only one of the two goals completes.
    { kind: 'field_camp', camp: CHIMU_TENTS.santa, from: 'a2_libres' },
    { kind: 'field_camp', camp: CHIMU_TENTS.santa, from: 'a2_llevados' },
  ],
  buildingNames: {
    [BuildingKind.CENTER]: 'Campamento del príncipe',
    [BuildingKind.HOUSE]: 'Tienda',
    [BuildingKind.FORTRESS]: 'Pucará',
    [BuildingKind.ARSENAL]: 'Casa de armas',
    [BuildingKind.SAWMILL]: 'Depósito de leña',
  },
  objectives: [
    {
      id: 'obj_comandante',
      kind: 'protect',
      entityTag: 'tupac_yupanqui',
      title: 'Mantén con vida a Túpac Yupanqui',
    },
    // --- Act I: Paramonga (Garcilaso, Comentarios reales, VI, 32) ---
    {
      // The embassy goes and comes back while the player reads the ground and forms the line.
      id: 'a1_formar',
      kind: 'wait',
      time: 60,
      countdown: true,
      title: 'Acto I · Forma tu línea ante el vado: guerreros delante, honderos detrás',
    },
    {
      id: 'a1_vado',
      kind: 'destroy',
      entityTag: 'vado_paramonga',
      routCounts: true,
      pos: at(CHIMU_PARAMONGA),
      radius: 100,
      hidden: true,
      requires: 'a1_formar',
      title: 'Acto I · Cruzan el vado: recházalos',
    },
    {
      id: 'a1_entrada',
      kind: 'hold',
      pos: at(CHIMU_PARAMONGA),
      radius: 15,
      leadTag: 'tupac_yupanqui',
      minUnits: 8,
      time: 12,
      clearEnemies: true,
      clearRadius: 24,
      hidden: true,
      requires: 'a1_vado',
      title: 'Acto I · Gana la entrada de Paramonga: Túpac Yupanqui y 7 más en el círculo, sin enemigos cerca',
    },
    {
      id: 'a1_paso1',
      kind: 'wait',
      time: 40,
      countdown: true,
      hidden: true,
      requires: 'a1_entrada',
      title: 'Acto I · Forma de cara al norte: los de Chimu se rehacen',
    },
    {
      id: 'a1_sostener',
      kind: 'destroy',
      entityTag: 'vuelven_paramonga',
      routCounts: true,
      pos: at(CHIMU_PARAMONGA),
      radius: 100,
      hidden: true,
      requires: 'a1_paso1',
      title: 'Acto I · Rechaza a los que vuelven por la entrada del valle',
    },
    { id: 'a1_paso2', kind: 'wait', time: 25, hidden: true, title: 'Otra columna rodea por el este' },
    {
      id: 'a1_este',
      kind: 'destroy',
      entityTag: 'vuelven_este',
      routCounts: true,
      pos: at(CHIMU_PARAMONGA),
      radius: 110,
      hidden: true,
      requires: 'a1_paso2',
      title: 'Acto I · Cierra el paso por el este: que no rodeen el valle',
    },
    {
      // Time to make good the losses: the only pause of the war long enough to raise a barracks.
      id: 'a1_filas',
      kind: 'wait',
      time: 120,
      countdown: true,
      hidden: true,
      title: 'Acto I · Rehaz tus filas: los señores de la costa están en camino',
    },
    {
      id: 'a1_cuartel',
      kind: 'build',
      buildingKind: BuildingKind.BARRACKS,
      count: 1,
      pos: at(CHIMU_PARAMONGA),
      radius: 30,
      optional: true,
      hidden: true,
      requires: 'a1_este',
      title: 'Acto I · Levanta un cuartel en Paramonga: repondrás allí a los caídos',
      reward: 'Guerreros y honderos nuevos más cerca del frente',
    },
    // --- Act II: Huarmey and the allied lords (VI, 32) ---
    {
      id: 'a2_huarmey',
      kind: 'destroy',
      entityTag: 'huarmey',
      routCounts: true,
      pos: at(CHIMU_HUARMEY),
      radius: 34,
      hidden: true,
      requires: 'a1_este',
      title: 'Acto II · Persíguelos y vuelve a romperlos en Huarmey',
    },
    {
      id: 'a2_paso',
      kind: 'wait',
      time: 50,
      countdown: true,
      hidden: true,
      requires: 'a2_huarmey',
      title: 'Acto II · Forma en Huarmey: la gente del valle se junta para volver',
    },
    {
      id: 'a2_vuelven',
      kind: 'destroy',
      entityTag: 'huarmey_vuelven',
      routCounts: true,
      pos: at(CHIMU_HUARMEY),
      radius: 100,
      hidden: true,
      requires: 'a2_paso',
      title: 'Acto II · Rechaza a los que vuelven por Huarmey',
    },
    {
      // The two ways are walked, not clicked: the prince goes to the captives or to the allies' camp.
      id: 'a2_libres',
      kind: 'hold',
      group: 'cautivos',
      pos: at(CHIMU_CAPTIVES),
      radius: 8,
      leadTag: 'tupac_yupanqui',
      time: 5,
      hidden: true,
      requires: 'a2_huarmey',
      title: 'Acto II · Protege a los cautivos: lleva a Túpac Yupanqui junto a ellos',
      reward: '8 aliados se marchan; el Santa resiste con menos gente',
    },
    {
      id: 'a2_llevados',
      kind: 'hold',
      group: 'cautivos',
      pos: at(CHIMU_ALLIES_CAMP),
      radius: 8,
      leadTag: 'tupac_yupanqui',
      time: 5,
      hidden: true,
      requires: 'a2_huarmey',
      title: 'Acto II · Deja que los aliados se los lleven: lleva a Túpac Yupanqui a su campamento',
      reward: 'Los aliados siguen todos; el Santa resiste con más gente',
    },
    // --- Act III: the Santa, the most warlike (VI, 32) ---
    // A man outside the radius counts as beaten: it reaches the far ford, but not the city where the wounded go.
    {
      id: 'a3_marcha',
      kind: 'reach',
      entityTag: 'tupac_yupanqui',
      pos: at(CHIMU_SANTA),
      radius: 12,
      hidden: true,
      title: 'Acto III · Lleva el ejército al Santa: Túpac Yupanqui debe ir con él',
    },
    {
      id: 'a3_vispera',
      kind: 'wait',
      time: 75,
      countdown: true,
      hidden: true,
      requires: 'a3_marcha',
      title: 'Acto III · Parte tu ejército: atacarán por el vado del camino y por el del este',
    },
    {
      id: 'a3_frente',
      kind: 'destroy',
      entityTag: 'santa_frente',
      routCounts: true,
      pos: at(CHIMU_SANTA),
      radius: 100,
      hidden: true,
      requires: 'a3_vispera',
      title: 'Acto III · Rechaza a los que cruzan el vado del camino',
    },
    {
      id: 'a3_flanco',
      kind: 'destroy',
      entityTag: 'santa_flanco',
      routCounts: true,
      pos: at(CHIMU_SANTA),
      radius: 100,
      hidden: true,
      requires: 'a3_vispera',
      title: 'Acto III · Rechaza a los que vienen por el vado del este',
    },
    {
      id: 'a3_rancho',
      kind: 'hold',
      pos: at(CHIMU_SANTA_CAMP),
      radius: 9,
      unitKind: UnitKind.WORKER,
      minUnits: 3,
      time: 20,
      consume: { resource: 'food', perSecond: 4 },
      optional: true,
      hidden: true,
      requires: 'a3_flanco',
      title: 'Acto III · Sostén el campamento: mantén 3 obreros en él',
      reward: 'Cura a todo el ejército',
    },
    {
      id: 'a3_paso1',
      kind: 'wait',
      time: 65,
      countdown: true,
      hidden: true,
      title: 'Acto III · Da de comer a la tropa: la gente del Santa se rehace',
    },
    {
      id: 'a3_vuelta1',
      kind: 'destroy',
      entityTag: 'santa_vuelta1',
      routCounts: true,
      pos: at(CHIMU_SANTA),
      radius: 100,
      hidden: true,
      requires: 'a3_paso1',
      title: 'Acto III · Rechaza a los que vuelven por el camino',
    },
    {
      id: 'a3_paso2',
      kind: 'wait',
      time: 60,
      countdown: true,
      hidden: true,
      title: 'Acto III · Vuelven a juntarse: esta vez vendrán por los dos vados a la vez',
    },
    {
      id: 'a3_vuelta2',
      kind: 'destroy',
      entityTag: 'santa_vuelta2',
      routCounts: true,
      pos: at(CHIMU_SANTA),
      radius: 100,
      hidden: true,
      requires: 'a3_paso2',
      title: 'Acto III · Resiste en los dos vados: vienen por ambos a la vez',
    },
    {
      id: 'a3_paso3',
      kind: 'wait',
      time: 60,
      countdown: true,
      hidden: true,
      title: 'Acto III · Cierra los dos vados: el Santa junta a sus últimos hombres',
    },
    {
      id: 'a3_vuelta3',
      kind: 'destroy',
      entityTag: 'santa_vuelta3',
      routCounts: true,
      pos: at(CHIMU_SANTA),
      radius: 100,
      hidden: true,
      requires: 'a3_paso3',
      title: 'Acto III · Rechaza el último ataque del Santa: vienen por los dos vados',
    },
    // --- Act IV: the valley of Chimu (Garcilaso, VI, 33; Cieza, Señorío, ch. LVIII) ---
    {
      // No clock here: the host answers the crossing, so the player rests and brings up men for as long as needed.
      id: 'a4_orilla',
      kind: 'reach',
      entityTag: 'tupac_yupanqui',
      pos: at(CHIMU_VALLEY_SOUTH),
      radius: 10,
      hidden: true,
      requires: 'a3_vuelta3',
      title: 'Acto IV · Reúne al ejército ante el río de Chimu: Túpac Yupanqui debe ir con él',
    },
    {
      id: 'a4_valle',
      kind: 'reach',
      entityTag: 'tupac_yupanqui',
      pos: at(CHIMU_VALLEY),
      radius: 12,
      hidden: true,
      requires: 'a4_orilla',
      title:
        'Acto IV · Cruza el río con Túpac Yupanqui: hazlo con el ejército listo, acudirán hombres de todos los valles',
    },
    {
      // `survive` counts from the start of the mission; this stand counts from the crossing of the river.
      id: 'a4_aguantar',
      kind: 'defend',
      entityTag: 'tupac_yupanqui',
      time: 235,
      hidden: true,
      requires: 'a4_valle',
      title: 'Acto IV · Aguanta: acude la gente de todos los valles',
    },
    { id: 'a4_ola2', kind: 'wait', time: 55, optional: true, hidden: true, title: 'Llega otra hueste por el este' },
    { id: 'a4_ola3', kind: 'wait', time: 115, optional: true, hidden: true, title: 'Llega la gente del oeste' },
    {
      id: 'a4_ola4',
      kind: 'wait',
      time: 170,
      optional: true,
      hidden: true,
      title: 'Llega la última hueste, por los dos lados',
    },
    {
      id: 'a4_romper',
      kind: 'destroy',
      entityTag: 'hueste_chimu',
      routCounts: true,
      pos: at(CHIMU_VALLEY),
      radius: 84,
      hidden: true,
      requires: 'a4_valle',
      title: 'Acto IV · Contraataca con el refuerzo del Cusco: rompe la hueste de Chimu',
    },
    // --- Act V: the surrender (Garcilaso, VI, 33) ---
    {
      id: 'a5_formar',
      kind: 'hold',
      pos: at(CHIMU_PRINCE, 0, 4),
      radius: 13,
      leadTag: 'tupac_yupanqui',
      minUnits: 10,
      time: 5,
      hidden: true,
      requires: 'a4_romper',
      title: 'Acto V · Recibe a Minchancaman: forma a Túpac Yupanqui y 9 más frente a la ciudad',
    },
    {
      id: 'a5_litera',
      kind: 'reach',
      entityTag: 'minchancaman',
      pos: at(CHIMU_LITTER_HALT),
      radius: 3,
      hidden: true,
      requires: 'a5_formar',
      title: 'Acto V · Espera a Minchancaman: viene en su litera',
    },
    { id: 'a5_baja', kind: 'wait', time: 6, hidden: true, title: 'Minchancaman baja de la litera' },
    { id: 'a5_homenaje', kind: 'wait', time: 16, hidden: true, title: 'Minchancaman se postra ante el príncipe' },
    {
      id: 'a5_acequia',
      kind: 'canal_open',
      branch: 0,
      pos: at(CHIMU_GATE),
      radius: 12,
      hidden: true,
      requires: 'a5_homenaje',
      title: 'Acto V · Abre la acequia nueva: lleva gente a su compuerta',
    },
    { id: 'a5_riego', kind: 'wait', time: 24, hidden: true, title: 'El agua llega a las tierras nuevas' },
  ],
  triggers: [
    // --- Act I ---
    {
      id: 't_entrada_guardia',
      condition: { type: 'time', seconds: 0.5 },
      effects: [
        {
          type: 'reinforce',
          owner: 1,
          units: [
            { kind: UnitKind.CHIMU_FIXI, count: 3 },
            { kind: UnitKind.SOLDIER, count: 11 },
            { kind: UnitKind.MUSKETEER, count: 6 },
          ],
          formation: 'host',
          facing: at(CHIMU_CAMP),
          tactic: { kind: 'hold_works' },
          pos: at(CHIMU_PARAMONGA),
          radius: 6,
          objective: 'position',
        },
        { type: 'explore', pos: at(CHIMU_PARAMONGA), radius: 30 },
      ],
    },
    {
      id: 't_embajada',
      condition: { type: 'time', seconds: 3 },
      effects: [
        line(
          TUPAC,
          'Decidle al señor de Chimu que deje sus ídolos y tome la ley de mi padre, el Sol. Si la acepta, seguirá mandando en su tierra.',
          7,
        ),
      ],
    },
    {
      id: 't_respuesta',
      condition: { type: 'time', seconds: 34 },
      effects: [
        line(
          'Minchancaman',
          'Moriré con las armas en la mano por mis leyes y mis costumbres. No quiero dioses nuevos.',
          7,
        ),
      ],
    },
    {
      // The Chimú do not wait to be attacked: a body crosses the ford on the Inca camp.
      id: 't_primer_choque',
      condition: { type: 'objective', objectiveId: 'a1_formar', state: 'completed' },
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: chimu('vado_paramonga', 9, 4),
          spawn: at(CHIMU_PARAMONGA, -2, 2),
          pos: at(CHIMU_CAMP, 6, -12),
          target: at(CHIMU_CAMP, 6, -18),
          radius: 5,
          formation: 'host',
          tactic: { kind: 'barrage', seconds: 4, standoff: 18 },
          press: true,
        },
        objective('a1_vado', 'activate'),
        whileOpen(['a1_vado'], line(TUPAC, '¡Cruzan el vado! ¡Guerreros adelante, honderos detrás!')),
      ],
    },
    {
      id: 't_entrada',
      condition: { type: 'objective', objectiveId: 'a1_vado', state: 'completed' },
      effects: [
        objective('a1_entrada', 'activate'),
        whileOpen(
          ['a1_entrada'],
          line(TUPAC, 'Ahora nosotros. Cruzad el vado: la entrada del valle tiene que ser nuestra.'),
        ),
      ],
    },
    {
      id: 't_paso_norte',
      condition: { type: 'objective', objectiveId: 'a1_entrada', state: 'completed' },
      effects: [
        objective('a1_paso1', 'activate'),
        whileOpen(
          ['a1_sostener'],
          line(TUPAC, 'No nos dejarán la entrada tan fácil. ¡Formad de cara al norte, y vigilad el este!'),
        ),
      ],
    },
    {
      // Garcilaso has them fight more than once for the entrance and for the site of the camp.
      id: 't_vuelven',
      condition: { type: 'objective', objectiveId: 'a1_paso1', state: 'completed' },
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: chimu('vuelven_paramonga', 13, 6, 2),
          spawn: at(CHIMU_PARAMONGA, 2, -34),
          pos: at(CHIMU_PARAMONGA),
          target: at(CHIMU_PARAMONGA),
          radius: 6,
          formation: 'host',
          tactic: { kind: 'barrage', seconds: 8, standoff: 20 },
          press: true,
        },
        objective('a1_sostener', 'activate'),
        // The second column sets out before the first is beaten: the line cannot chase it up the road.
        objective('a1_paso2', 'activate'),
      ],
    },
    {
      id: 't_vuelven_este',
      condition: { type: 'objective', objectiveId: 'a1_paso2', state: 'completed' },
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: chimu('vuelven_este', 10, 4),
          spawn: at({ x: 206, z: 292 }),
          pos: at(CHIMU_PARAMONGA, 10, 0),
          target: at(CHIMU_PARAMONGA, 8, 0),
          radius: 5,
          formation: 'host',
          tactic: { kind: 'barrage', seconds: 4, standoff: 20 },
          press: true,
        },
        objective('a1_este', 'activate'),
        whileOpen(['a1_este'], line(TUPAC, '¡Más por el este! ¡Que no nos rodeen!')),
      ],
    },
    {
      id: 't_filas',
      condition: { type: 'objective', objectiveId: 'a1_sostener', state: 'completed' },
      requiresAll: ['a1_este'],
      effects: [
        objective('a1_filas', 'activate'),
        objective('a1_cuartel', 'activate'),
        { type: 'rest', owner: 0 },
        whileOpen(
          ['a1_filas'],
          line(
            TUPAC,
            'Muchos han caído, de ellos y de los nuestros. Pedid al Cusco veinte mil hombres más, y rehaced las filas.',
          ),
        ),
      ],
    },
    {
      id: 't_acto2',
      condition: { type: 'objective', objectiveId: 'a1_filas', state: 'completed' },
      effects: [
        {
          type: 'act',
          kicker: 'Acto II · Huarmey',
          title: 'Dos señores contra Chimu',
          speaker: 'Crónica',
          image: 'media/chimu/acto-aliados.webp',
          text: 'La entrada se ganó con muchos muertos y heridos de los dos lados. Mientras llegan los hombres pedidos al Cusco, Cuismancu y Chuquimancu, señores de la costa y viejos enemigos de Chimu, pelean a su lado.',
        },
        { type: 'rest', owner: 0 },
        {
          type: 'wave',
          owner: 0,
          units: [
            { kind: UnitKind.INCA_WARRIOR, count: 1, tag: 'cuismancu' },
            { kind: UnitKind.INCA_WARRIOR, count: 5, tag: 'hombres_cuismancu' },
            { kind: UnitKind.INCA_SLINGER, count: 3, tag: 'hombres_cuismancu' },
            { kind: UnitKind.INCA_WARRIOR, count: 4, tag: 'parten_cuismancu' },
          ],
          spawn: at(CHIMU_CAMP, -4, -14),
          pos: at(CHIMU_PARAMONGA, -10, 2),
          target: at(CHIMU_PARAMONGA, -10, 2),
          radius: 5,
          formation: 'host',
        },
        {
          type: 'wave',
          owner: 0,
          units: [
            { kind: UnitKind.INCA_WARRIOR, count: 1, tag: 'chuquimancu' },
            { kind: UnitKind.INCA_WARRIOR, count: 5, tag: 'hombres_chuquimancu' },
            { kind: UnitKind.INCA_SLINGER, count: 3, tag: 'hombres_chuquimancu' },
            { kind: UnitKind.INCA_WARRIOR, count: 4, tag: 'parten_chuquimancu' },
          ],
          spawn: at(CHIMU_CAMP, 18, -14),
          pos: at(CHIMU_PARAMONGA, 10, 2),
          target: at(CHIMU_PARAMONGA, 10, 2),
          radius: 5,
          formation: 'host',
        },
        // The beaten men are seen running up the road; the others wait for them in Huarmey.
        {
          type: 'wave',
          owner: 1,
          units: chimu('retirada', 6, 2),
          spawn: at(CHIMU_PARAMONGA, 0, -26),
          pos: at(CHIMU_HUARMEY, 0, -2),
          radius: 5,
          objective: 'position',
        },
        { type: 'withdraw', owner: 1, entityTag: 'retirada', pos: at(CHIMU_HUARMEY, 0, -2), rout: true },
        {
          type: 'wave',
          owner: 1,
          units: chimu('huarmey', 14, 6, 3),
          spawn: at(CHIMU_HUARMEY, 0, -20),
          pos: at(CHIMU_HUARMEY),
          radius: 6,
          objective: 'position',
          formation: 'host',
          tactic: { kind: 'hold_works' },
        },
        objective('a2_huarmey', 'activate'),
        line('Cuismancu', 'Los de Chimu nos hacían guerra para llevarse esclavos. Hoy les toca a ellos.'),
      ],
    },
    {
      id: 't_huarmey_paso',
      condition: { type: 'objective', objectiveId: 'a2_huarmey', state: 'completed' },
      effects: [
        { type: 'withdraw', owner: 1, pos: at(CHIMU_HUARMEY, 0, -46), rout: true },
        objective('a2_paso', 'activate'),
        whileOpen(['a2_vuelven'], line('Cuismancu', 'No se han ido: se juntan más arriba. Volverán.')),
      ],
    },
    {
      id: 't_huarmey_vuelven',
      condition: { type: 'objective', objectiveId: 'a2_paso', state: 'completed' },
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: chimu('huarmey_vuelven', 13, 7, 2),
          spawn: at(CHIMU_HUARMEY, 0, -44),
          pos: at(CHIMU_HUARMEY),
          target: at(CHIMU_HUARMEY),
          radius: 6,
          formation: 'host',
          tactic: { kind: 'barrage', seconds: 8, standoff: 20 },
          press: true,
        },
        objective('a2_vuelven', 'activate'),
      ],
    },
    {
      id: 't_cautivos',
      condition: { type: 'objective', objectiveId: 'a2_vuelven', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'cautivos' },
        { type: 'withdraw', owner: 1, pos: at(CHIMU_SANTA_FORD, 0, -20), rout: true },
        { type: 'explore', pos: at(CHIMU_CAPTIVES), radius: 20 },
        whileOpen(
          ['a2_libres', 'a2_llevados'],
          line('Chuquimancu', 'Esta gente es nuestra. Se llevaron a nuestros hijos y mujeres: nos los cobraremos.'),
        ),
        whileOpen(['a2_libres', 'a2_llevados'], line(TUPAC, 'Decidiré yo.')),
        objective('a2_libres', 'activate'),
        objective('a2_llevados', 'activate'),
        { type: 'camera', pos: at(CHIMU_CAPTIVES), zoom: 46, seconds: 2.5 },
      ],
    },
    {
      id: 't_libres',
      condition: { type: 'objective', objectiveId: 'a2_libres', state: 'completed' },
      effects: [
        objective('a2_llevados', 'fail', false),
        { type: 'site_phase', phase: 'libres' },
        line(TUPAC, 'Nadie se lleva a nadie. Que vuelvan a su pueblo y a sus chacras.'),
        line('Cuismancu', 'Parte de mi gente no lo acepta: se vuelve a su valle.'),
        { type: 'withdraw', owner: 0, entityTag: 'parten_cuismancu', pos: at(CHIMU_PARAMONGA, -20, 0) },
        { type: 'withdraw', owner: 0, entityTag: 'parten_chuquimancu', pos: at(CHIMU_PARAMONGA, -14, 0) },
        ...OPEN_SANTA,
      ],
    },
    {
      id: 't_llevados',
      condition: { type: 'objective', objectiveId: 'a2_llevados', state: 'completed' },
      effects: [
        objective('a2_libres', 'fail', false),
        { type: 'site_phase', phase: 'llevados' },
        line(TUPAC, 'Lleváoslos. Os necesito a todos en el Santa.'),
        line('Crónica', 'La noticia llega al Santa antes que el ejército: allí ya nadie piensa en rendirse.'),
        ...OPEN_SANTA,
      ],
    },
    // --- Act III ---
    {
      id: 't_acto3',
      condition: { type: 'objective', objectiveId: 'a3_marcha', state: 'activate' },
      effects: [
        {
          type: 'act',
          kicker: 'Acto III · El Santa',
          title: 'Los más guerreros de la costa',
          speaker: 'Crónica',
          image: 'media/chimu/acto-santa.webp',
          text: 'La gente del Santa es la más guerrera del reino. Defienden su tierra con valor y vuelven al combate una y otra vez.',
        },
      ],
    },
    {
      id: 't_santa',
      condition: { type: 'objective', objectiveId: 'a3_marcha', state: 'completed' },
      effects: [
        objective('a3_vispera', 'activate'),
        { type: 'explore', pos: at(CHIMU_SANTA_FORD), radius: 16 },
        { type: 'explore', pos: at(CHIMU_SANTA_UPSTREAM, 0, 16), radius: 16 },
        whileOpen(
          ['a3_vispera'],
          line(TUPAC, 'Dos vados, y los dos son suyos. Partid el ejército antes de que crucen.'),
        ),
      ],
    },
    {
      id: 't_santa_ataca',
      condition: { type: 'objective', objectiveId: 'a3_vispera', state: 'completed' },
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: chimu('santa_frente', 14, 7, 2),
          spawn: at(CHIMU_SANTA_FORD, 0, -18),
          pos: at(CHIMU_SANTA),
          target: at(CHIMU_SANTA),
          radius: 6,
          formation: 'host',
          tactic: { kind: 'barrage', seconds: 9, standoff: 22 },
          press: true,
        },
        {
          type: 'wave',
          owner: 1,
          units: chimu('santa_flanco', 10, 5),
          spawn: at(CHIMU_SANTA_UPSTREAM, 0, -6),
          pos: at(CHIMU_SANTA, 16, 0),
          target: at(CHIMU_SANTA, 12, 0),
          radius: 5,
          formation: 'host',
          tactic: { kind: 'barrage', seconds: 4, standoff: 20 },
          press: true,
        },
        objective('a3_frente', 'activate'),
        objective('a3_flanco', 'activate'),
        whileOpen(
          ['a3_frente', 'a3_flanco'],
          line(TUPAC, '¡Vienen por el vado del camino, y otros por el de arriba! ¡Que no nos rodeen!'),
        ),
      ],
    },
    {
      id: 't_parten',
      condition: { type: 'objective', objectiveId: 'a3_marcha', state: 'completed' },
      unlessAny: ['a2_llevados'],
      effects: [
        // Those who left are far down the road by now, and no order brings them back.
        {
          type: 'withdraw',
          owner: 0,
          entityTag: 'parten_cuismancu',
          pos: at(CHIMU_CAMP),
          disband: true,
        },
        {
          type: 'withdraw',
          owner: 0,
          entityTag: 'parten_chuquimancu',
          pos: at(CHIMU_CAMP),
          disband: true,
        },
      ],
    },
    {
      id: 't_rancho',
      condition: { type: 'objective', objectiveId: 'a3_rancho', state: 'completed' },
      effects: [{ type: 'rest', owner: 0 }, whileOpen(['a3_paso1'], line(TUPAC, 'Comed y curad las heridas.'))],
    },
    {
      id: 't_paso1',
      condition: { type: 'objective', objectiveId: 'a3_frente', state: 'completed' },
      requiresAll: ['a3_flanco'],
      effects: [
        objective('a3_paso1', 'activate'),
        // The lull is for the camp: its food heals the army before the next attack.
        objective('a3_rancho', 'activate'),
        whileOpen(['a3_paso1'], line(TUPAC, 'Han huido, pero volverán. ¡Que los obreros den de comer a la gente!')),
      ],
    },
    {
      // Whoever does not fill the ranks here comes to the valley of Chimu too weak to hold it.
      id: 't_pocos',
      condition: { type: 'army_below', count: THIN_ARMY },
      requiresAll: ['a3_frente', 'a3_flanco'],
      unlessAny: ['a3_vuelta3'],
      effects: [
        whileOpen(
          ['a3_vuelta3'],
          line(TUPAC, 'Quedamos pocos y volverán. Pedid gente nueva al cuartel; si no lo hay, levantadlo.'),
        ),
      ],
    },
    {
      id: 't_vuelta1',
      condition: { type: 'objective', objectiveId: 'a3_paso1', state: 'completed' },
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: chimu('santa_vuelta1', 12, 6, 1),
          spawn: at(CHIMU_SANTA_FORD, 0, -18),
          pos: at(CHIMU_SANTA),
          target: at(CHIMU_SANTA),
          radius: 6,
          formation: 'host',
          tactic: { kind: 'barrage', seconds: 4, standoff: 20 },
          press: true,
        },
        objective('a3_vuelta1', 'activate'),
      ],
    },
    {
      id: 't_paso2',
      condition: { type: 'objective', objectiveId: 'a3_vuelta1', state: 'completed' },
      effects: [objective('a3_paso2', 'activate')],
    },
    {
      id: 't_vuelta2',
      condition: { type: 'objective', objectiveId: 'a3_paso2', state: 'completed' },
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: chimu('santa_vuelta2', 9, 4, 1),
          spawn: at(CHIMU_SANTA_FORD, 0, -18),
          pos: at(CHIMU_SANTA),
          target: at(CHIMU_SANTA),
          radius: 6,
          formation: 'host',
          tactic: { kind: 'barrage', seconds: 8, standoff: 20 },
          press: true,
        },
        {
          type: 'wave',
          owner: 1,
          units: chimu('santa_vuelta2', 8, 4),
          spawn: at(CHIMU_SANTA_UPSTREAM, 0, -6),
          pos: at(CHIMU_SANTA, 14, 0),
          target: at(CHIMU_SANTA, 10, 0),
          radius: 5,
          formation: 'host',
          tactic: { kind: 'barrage', seconds: 4, standoff: 20 },
          press: true,
        },
        objective('a3_vuelta2', 'activate'),
        line('Crónica', 'Los del Santa pelean todas las veces que se ofrece, y no reconocen ventaja a nadie.'),
      ],
    },
    {
      id: 't_paso3',
      condition: { type: 'objective', objectiveId: 'a3_vuelta2', state: 'completed' },
      effects: [objective('a3_paso3', 'activate')],
    },
    {
      id: 't_vuelta3',
      condition: { type: 'objective', objectiveId: 'a3_paso3', state: 'completed' },
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: chimu('santa_vuelta3', 9, 4),
          spawn: at(CHIMU_SANTA_UPSTREAM, 0, -6),
          pos: at(CHIMU_SANTA, 14, 0),
          target: at(CHIMU_SANTA, 10, 0),
          radius: 5,
          formation: 'host',
          tactic: { kind: 'barrage', seconds: 7, standoff: 20 },
          press: true,
        },
        objective('a3_vuelta3', 'activate'),
      ],
    },
    {
      // What the player allowed in Huarmey comes back here: more men, and the best ones, at the road ford.
      // `unlessAny`, not `requiresAll`: a goal of a group counts as met by the road not taken as well.
      id: 't_vuelta3_llevados',
      condition: { type: 'objective', objectiveId: 'a3_paso3', state: 'completed' },
      unlessAny: ['a2_libres'],
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: chimu('santa_vuelta3', 9, 3, 4),
          spawn: at(CHIMU_SANTA_FORD, 0, -18),
          pos: at(CHIMU_SANTA),
          target: at(CHIMU_SANTA),
          radius: 5,
          formation: 'host',
          tactic: { kind: 'barrage', seconds: 4, standoff: 20 },
          press: true,
        },
        line('Crónica', 'Gritan los nombres de los de Huarmey. Nadie quiere ser el próximo cautivo.'),
      ],
    },
    {
      id: 't_vuelta3_libres',
      condition: { type: 'objective', objectiveId: 'a3_paso3', state: 'completed' },
      unlessAny: ['a2_llevados'],
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: chimu('santa_vuelta3', 5, 2),
          spawn: at(CHIMU_SANTA_FORD, 0, -18),
          pos: at(CHIMU_SANTA),
          target: at(CHIMU_SANTA),
          radius: 4,
          formation: 'host',
          tactic: { kind: 'barrage', seconds: 4, standoff: 20 },
          press: true,
        },
        line('Crónica', 'Los de Huarmey volvieron a sus casas, y en el Santa se sabe: muchos ya no acuden.'),
      ],
    },
    // --- Act IV ---
    {
      id: 't_acto4',
      condition: { type: 'objective', objectiveId: 'a3_vuelta3', state: 'completed' },
      effects: [
        {
          type: 'act',
          kicker: 'Acto IV · El valle de Chimu',
          title: 'La gente de todos los valles',
          speaker: 'Crónica',
          image: 'media/chimu/acto-valle.webp',
          text: 'El señor de Chimu llama a los hombres de todos sus valles. Cieza cuenta que aquí los incas estuvieron a punto de perder la guerra.',
        },
        { type: 'rest', owner: 0 },
        { type: 'site_phase', phase: 'valles' },
        { type: 'withdraw', owner: 1, pos: at(HOST_WEST), rout: true },
        objective('a4_orilla', 'activate'),
      ],
    },
    {
      id: 't_orilla',
      condition: { type: 'objective', objectiveId: 'a4_orilla', state: 'completed' },
      effects: [
        { type: 'explore', pos: at(CHIMU_VALLEY), radius: 28 },
        objective('a4_valle', 'activate'),
        whileOpen(
          ['a4_valle'],
          line(TUPAC, 'Al otro lado está el valle de Chimu. Que nadie cruce hasta que estemos todos.'),
        ),
      ],
    },
    {
      id: 't_valle',
      condition: { type: 'objective', objectiveId: 'a4_valle', state: 'completed' },
      effects: [
        hostWave(HOST_WEST, 12, 6, 2),
        objective('a4_aguantar', 'activate'),
        objective('a4_ola2', 'activate'),
        objective('a4_ola3', 'activate'),
        objective('a4_ola4', 'activate'),
        whileOpen(['a4_aguantar'], line('Minchancaman', '¡Hombres de Chimor! ¡Que no beban de nuestro río!')),
        whileOpen(['a4_aguantar'], line(TUPAC, '¡Formad aquí! El refuerzo del Cusco ya está en camino.')),
      ],
    },
    {
      id: 't_ola2',
      condition: { type: 'objective', objectiveId: 'a4_ola2', state: 'completed' },
      unlessAny: ['a4_aguantar'],
      effects: [
        hostWave(HOST_EAST, 13, 6, 3),
        whileOpen(['a4_aguantar'], line(TUPAC, '¡Más por el este! ¡Cerrad la línea!')),
      ],
    },
    {
      id: 't_ola3',
      condition: { type: 'objective', objectiveId: 'a4_ola3', state: 'completed' },
      unlessAny: ['a4_aguantar'],
      effects: [
        hostWave(HOST_WEST, 13, 6, 3),
        whileOpen(['a4_aguantar'], line(TUPAC, '¡No cedáis! ¡El refuerzo ya está cerca!')),
      ],
    },
    {
      id: 't_ola4',
      condition: { type: 'objective', objectiveId: 'a4_ola4', state: 'completed' },
      unlessAny: ['a4_aguantar'],
      effects: [
        hostWave(HOST_WEST, 8, 4, 2),
        hostWave(HOST_EAST, 8, 4, 2),
        whileOpen(
          ['a4_aguantar'],
          line('Crónica', 'Vienen por los dos lados. Cieza cuenta que aquí estuvo a punto de perderse todo.'),
        ),
      ],
    },
    {
      // The prince about to fall: the relief does not wait for the clock.
      id: 't_apuro',
      condition: { type: 'entity_hurt', entityTag: 'tupac_yupanqui', below: 0.6 },
      requiresAll: ['a4_valle'],
      unlessAny: ['a4_aguantar'],
      effects: [objective('a4_aguantar', 'complete')],
    },
    {
      // Before `t_refuerzo`, so it counts the men who held, not the relief that has just come in.
      id: 't_refuerzo_pocos',
      condition: { type: 'army_below', count: BROKEN_ARMY },
      requiresAll: ['a4_aguantar'],
      unlessAny: ['a4_romper'],
      effects: [
        {
          type: 'wave',
          owner: 0,
          units: [
            { kind: UnitKind.INCA_WARRIOR, count: 4, tag: 'refuerzo_cusco' },
            { kind: UnitKind.SOLDIER, count: 4, tag: 'refuerzo_cusco' },
            { kind: UnitKind.INCA_SLINGER, count: 2, tag: 'refuerzo_cusco' },
          ],
          spawn: at(CHIMU_VALLEY_SOUTH, 14, 0),
          pos: at(CHIMU_VALLEY),
          target: at(CHIMU_VALLEY, 8, 8),
          radius: 6,
          formation: 'host',
        },
        line('Crónica', 'Detrás vienen más hombres del Cusco: no dejarán solo al príncipe.'),
      ],
    },
    {
      id: 't_refuerzo',
      condition: { type: 'objective', objectiveId: 'a4_aguantar', state: 'completed' },
      effects: RELIEF,
    },
    // --- Act V ---
    {
      id: 't_acto5',
      condition: { type: 'objective', objectiveId: 'a4_romper', state: 'completed' },
      effects: [
        {
          type: 'act',
          kicker: 'Acto V · La rendición',
          title: 'Los capitanes hablan con su señor',
          pause: true,
          image: 'media/chimu/acto-rendicion.webp',
          text: 'Los parientes y capitanes de Minchancaman le ruegan que no deje morir a más gente y le recuerdan que el Inca perdona a quien se rinde. Él se resiste, y al fin cede. No hay asalto a Chan Chan: su señor sale al encuentro del príncipe.',
        },
        { type: 'withdraw', owner: 1, pos: at(CHIMU_SEAT), disband: true },
        { type: 'truce' },
        { type: 'rest', owner: 0 },
        { type: 'site_phase', phase: 'rendicion' },
        { type: 'explore', pos: at(CHIMU_HOMAGE), radius: 40 },
        // The rest of the twenty thousand: a battle won with a handful of men still leaves enough to form before him.
        {
          type: 'wave',
          owner: 0,
          units: [{ kind: UnitKind.SOLDIER, count: 10, tag: 'refuerzo_cusco' }],
          spawn: at(CHIMU_VALLEY_SOUTH),
          pos: at(CHIMU_PRINCE, 0, 6),
          target: at(CHIMU_PRINCE, 0, 6),
          radius: 6,
          formation: 'host',
        },
        objective('a5_formar', 'activate'),
        { type: 'camera', pos: at(CHIMU_PRINCE), zoom: 48, seconds: 2 },
      ],
    },
    {
      id: 't_litera',
      condition: { type: 'objective', objectiveId: 'a5_formar', state: 'completed' },
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.CHIMU_FIXI, count: 1, tag: 'minchancaman' },
            { kind: UnitKind.CHIMU_FIXI, count: 2, tag: 'capitanes_chimu' },
          ],
          spawn: at(CHIMU_LITTER_START),
          pos: at(CHIMU_LITTER_HALT),
          radius: 3,
          objective: 'position',
        },
        { type: 'withdraw', owner: 1, entityTag: 'minchancaman', pos: at(CHIMU_LITTER_TURN) },
        { type: 'withdraw', owner: 1, entityTag: 'capitanes_chimu', pos: at(CHIMU_LITTER_TURN, 4, -1) },
        objective('a5_litera', 'activate'),
        whileOpen(['a5_litera'], line('Crónica', 'Minchancaman sale de la ciudad en su litera, con sus capitanes.')),
        { type: 'camera', pos: at(CHIMU_LITTER_HALT), zoom: 34, seconds: 3 },
      ],
    },
    {
      id: 't_cruza_acequia',
      condition: { type: 'unit_near', entityTag: 'minchancaman', pos: at(CHIMU_LITTER_TURN), radius: 1.6 },
      effects: [
        { type: 'withdraw', owner: 1, entityTag: 'minchancaman', pos: at(CHIMU_LITTER_HALT) },
        { type: 'withdraw', owner: 1, entityTag: 'capitanes_chimu', pos: at(CHIMU_LITTER_HALT, 4, 1) },
      ],
    },
    {
      id: 't_baja',
      condition: { type: 'unit_near', entityTag: 'minchancaman', pos: at(CHIMU_LITTER_HALT), radius: 1.6 },
      effects: [
        objective('a5_litera', 'complete', false),
        { type: 'environment', event: 'litter_down' },
        objective('a5_baja', 'activate'),
      ],
    },
    {
      id: 't_camina',
      condition: { type: 'objective', objectiveId: 'a5_baja', state: 'completed' },
      effects: [{ type: 'withdraw', owner: 1, entityTag: 'minchancaman', pos: at(CHIMU_HOMAGE) }],
    },
    {
      id: 't_homenaje',
      condition: { type: 'unit_near', entityTag: 'minchancaman', pos: at(CHIMU_HOMAGE), radius: 1.6 },
      requiresAll: ['a5_baja'],
      effects: [
        { type: 'environment', event: 'homage' },
        objective('a5_homenaje', 'activate'),
        line('Minchancaman', 'Perdona mi porfía. Serviré al hijo del Sol.', 6),
        line(TUPAC, 'No vine a quitarte tu señorío, sino a mejorarlo. Levantadlo.', 6),
        { type: 'camera', pos: at(CHIMU_HOMAGE), zoom: 26, seconds: 2 },
      ],
    },
    {
      id: 't_acequia',
      condition: { type: 'objective', objectiveId: 'a5_homenaje', state: 'completed' },
      effects: [
        whileOpen(['a5_acequia'], line(TUPAC, 'Que se saquen acequias y se siembre la tierra que hoy es arena.')),
        objective('a5_acequia', 'activate'),
        { type: 'camera', pos: at(CHIMU_GATE), reveal: 26, zoom: 42, seconds: 2.5 },
      ],
    },
    {
      id: 't_riego',
      condition: { type: 'objective', objectiveId: 'a5_acequia', state: 'completed' },
      effects: [
        { type: 'environment', event: 'acequia_crop' },
        { type: 'site_phase', phase: 'fortaleza' },
        objective('a5_riego', 'activate'),
        line(
          'Crónica',
          'El agua entra en las tierras nuevas. En Paramonga, donde empezó la guerra, se levanta la fortaleza.',
        ),
        { type: 'camera', pos: at(CHIMU_DRY_LAND), reveal: 26, zoom: 44, seconds: 3 },
      ],
    },
  ],
};
