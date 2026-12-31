import { Era, CivId, HistoricalPeriod, UnitKind, BuildingKind } from '../../../core/types';
import { LIMA1821_HEIGHTFIELD } from '../../../model/defs/lima1821Heightmap';
import type { MissionDef, MissionPoint, ObjectiveDef, TriggerDef, TriggerEffect } from '../../types';
import { LIMA_1821_SITIO } from '../../../model/defs/lima1821Works';
import {
  LIMA_1821_CITY,
  LIMA_1821_FORT,
  LIMA_1821_GATE,
  LIMA_1821_SIZE,
  VALLEY,
} from '../../../model/defs/lima1821Valley';

// El cerco de Lima: hunger and containment, not a pitched battle. The roads, Montemira's test, the rush of
// 14 August, Canterac's march (García Camba 1846, who rode in it) and the desertion at Copacabana are documented;
// the clocks of food, the convoys' roads and hours, the wheat saved at Chorrillos and the number of deserters are
// the game's (docs/historia/campanas/lima_1821.md).
type Place = { readonly x: number; readonly z: number };
const at = (p: Place, dx = 0, dz = 0): MissionPoint => ({ dx: p.x + dx, dz: p.z + dz });
const norm = (p: Place) => ({ x: p.x / LIMA_1821_SIZE, z: p.z / LIMA_1821_SIZE });
const PLAZA = at(LIMA_1821_CITY);
/** Outside the raised drawbridge: what reaches it is inside the fort for the story. */
const GATE = at(LIMA_1821_GATE, 6, 2);

const say = (speaker: string, text: string, duration = 9): TriggerEffect => ({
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
const march = (entityTag: string, pos: MissionPoint, pace?: number): TriggerEffect => ({
  type: 'withdraw',
  owner: 1,
  entityTag,
  pos,
  ...(pace === undefined ? {} : { pace }),
});
const gone = (entityTag: string, owner: 0 | 1 = 1): TriggerEffect => ({
  type: 'withdraw',
  owner,
  entityTag,
  pos: PLAZA,
  disband: true,
});
const done = (objectiveId: string): TriggerDef['condition'] => ({ type: 'objective', objectiveId, state: 'completed' });

/** The farms the army eats from, between Lima and its camp. */
const CHACRAS = { x: VALLEY.camp.x + 14, z: VALLEY.camp.z + 38 } as const;
const CANTERAC_PACE = 1.7;
const TRAIN_PACE = 1.5;

/**
 * A pack train and its escort on the road to a hungry place, over and over until the hunger wins. Without `maxFires`
 * the place never starves on its own: somebody has to cut its roads.
 */
const convoy = (
  id: string,
  first: TriggerDef['condition'],
  from: Place,
  to: MissionPoint,
  opts: { train: string; guard: string; goal: string; cooldown: number; maxFires?: number; unless?: string },
): TriggerDef => ({
  id,
  condition: first,
  unlessAny: [opts.goal, ...(opts.unless ? [opts.unless] : [])],
  repeat: true,
  cooldown: opts.cooldown,
  maxFires: opts.maxFires,
  effects: [
    {
      type: 'wave',
      owner: 1,
      units: [
        { kind: UnitKind.CARAVAN, count: 1, tag: opts.train },
        { kind: UnitKind.SOLDIER, count: 3, tag: opts.guard },
        { kind: UnitKind.REALISTA_DRAGON, count: 1, tag: opts.guard },
      ],
      pos: at(from),
      target: to,
      radius: 3,
      quiet: true,
    },
    // Laden beasts: slower than the men who guard them, and than the riders who come for them.
    march(opts.train, to, TRAIN_PACE),
  ],
});

/** One of San Martín's three positions between Canterac and Lima. */
const cover = (id: string, place: Place, deadline: number, title: string, requires?: string): ObjectiveDef => ({
  id,
  kind: 'hold',
  pos: at(place),
  radius: 18,
  time: 25,
  minUnits: 12,
  fighters: true,
  deadline,
  hidden: true,
  ...(requires ? { requires } : {}),
  title,
});

export const mLima1821: MissionDef = {
  id: 'm_lima_1821',
  commanders: ['san_martin'],
  title: 'El cerco de Lima',
  subtitle: 'Lima y Callao · 1821',
  history:
    'La Expedición Libertadora desembarca en Paracas en septiembre de 1820 y se reembarca hacia Huacho y Huaura, al norte de Lima. Las montoneras cortan los caminos de Lima, Cochrane bloquea el Callao y el virrey La Serna evacua la capital en julio de 1821.\n' +
    'San Martín entra en Lima y proclama la independencia el 28 de julio. El primer sitio del Callao se extiende hasta septiembre: Canterac baja de la sierra, entra en las fortalezas sin que San Martín le dé batalla y se retira; días después capitula la guarnición de La Mar.',
  victory:
    'Lima proclama la independencia y el primer sitio del Callao termina con la capitulación de La Mar. La guerra no ha terminado: la sierra sigue en manos realistas y la campaña final esperará a Bolívar y Sucre.',
  defeat:
    'El cerco se rompe. La Expedición Libertadora pierde la iniciativa en la costa y el Callao sigue en manos del rey.',
  period: HistoricalPeriod.INDEPENDENCE,
  periodNote: 'Campaña de Lima · 1821',
  narrator: 'Campaña de Lima',
  playerCiv: CivId.PATRIOTAS,
  enemyCiv: CivId.REALISTAS,
  playerName: 'Expedición Libertadora',
  enemyName: 'Realistas del Callao',
  region: 'central_coast',
  map: { seed: 1821, type: 'coast', size: LIMA_1821_SIZE },
  layout: {
    labels: [
      { text: 'Mar del Sur', x: 0.04, z: 0.8, kind: 'water' },
      { text: 'Río Rímac', x: 0.42, z: 0.37, kind: 'water' },
      { text: 'Lima', ...norm(LIMA_1821_CITY), kind: 'settlement' },
      { text: 'Real Felipe', ...norm(LIMA_1821_FORT), kind: 'settlement' },
      { text: 'Bellavista', ...norm(VALLEY.bellavista), kind: 'region' },
      { text: 'La Magdalena', ...norm(VALLEY.magdalena), kind: 'region' },
      { text: 'Chorrillos', ...norm(VALLEY.chorrillos), kind: 'region' },
      { text: 'Surco', ...norm(VALLEY.surco), kind: 'region' },
      { text: 'Monterrico', ...norm(VALLEY.monterrico), kind: 'region' },
      { text: 'Late', ...norm(VALLEY.late), kind: 'region' },
      { text: 'Copacabana', ...norm(VALLEY.copacabana), kind: 'region' },
    ],
    base: norm(VALLEY.camp),
    opening: { x: 168 / LIMA_1821_SIZE, z: 74 / LIMA_1821_SIZE },
    enemyBase: norm(LIMA_1821_FORT),
    discoveries: [{ heritageId: 'lima_plaza', initial: true }],
    decor: { model: 'patriotas_camp', at: 'player', dx: 7, dz: 4, yaw: 0.4, scale: 0.9 },
    terrain: {
      flats: [
        { name: 'Llano de Lima', ...norm(LIMA_1821_CITY), rx: 0.17, rz: 0.13 },
        { name: 'Callao', ...norm(LIMA_1821_FORT), rx: 0.1, rz: 0.1 },
        { name: 'Bellavista', ...norm(VALLEY.bellavista), rx: 0.06, rz: 0.06 },
      ],
    },
    site: {
      id: 'lima_1821_site',
      y: 5.6,
      heightField: LIMA1821_HEIGHTFIELD,
      phase: 'ciudad',
      focus: norm(LIMA_1821_CITY),
      keepout: [
        { ...norm(LIMA_1821_CITY), rx: 0.08, rz: 0.088 },
        { ...norm(LIMA_1821_FORT), rx: 0.075, rz: 0.075 },
        { ...norm(LIMA_1821_SITIO), rx: 0.045, rz: 0.065 },
        // The army forms on these grounds: no grove and no house.
        ...[VALLEY.bellavista, VALLEY.mirones, VALLEY.pino, VALLEY.mendoza, VALLEY.legua].map((p) => ({
          ...norm(p),
          rx: 0.045,
          rz: 0.045,
        })),
      ],
      buildKeepout: [
        { ...norm(LIMA_1821_CITY), rx: 0.08, rz: 0.088 },
        { ...norm(LIMA_1821_FORT), rx: 0.08, rz: 0.08 },
      ],
    },
    roads: [
      { from: at(VALLEY.camp), to: PLAZA, width: 3 },
      { from: PLAZA, to: at(LIMA_1821_GATE), width: 3 },
      { from: PLAZA, to: at(VALLEY.late), width: 3 },
      { from: at(VALLEY.late), to: at(VALLEY.sanMateo), width: 3 },
      { from: PLAZA, to: at(LIMA_1821_CITY, 0, 48), width: 3 },
      { from: at(LIMA_1821_CITY, 0, 48), to: at(VALLEY.surco), width: 3 },
      { from: at(VALLEY.surco), to: at(VALLEY.lurin), width: 3 },
      { from: at(VALLEY.surco), to: at(VALLEY.cieneguilla), width: 3 },
    ],
  },
  atmosphere: {
    fogDensity: 0.0014,
    sunWarmth: 0.96,
    skyTint: '#d7dcd8',
    naturalLight: { bounce: '#a09474', ground: { trodden: '#968462', tilled: '#6f5c42' } },
  },
  timeOfDay: 'morning',
  startingEra: Era.REPUBLIC,
  unitSpeedScale: 0.75,
  // The army lives off what it takes: each captured pack train is food.
  startingResources: { food: 400, wood: 600, silver: 700, stone: 200 },
  start: {
    enemyOpeningUnits: false,
    units: [
      { kind: UnitKind.WORKER, dx: 5, dz: 4, count: 5 },
      { kind: UnitKind.SOLDIER, dx: 9, dz: 0, count: 20 },
      { kind: UnitKind.MUSKETEER, dx: 11, dz: 2, count: 6 },
      { kind: UnitKind.RIFLEMAN, dx: 8, dz: 0, count: 4 },
      { kind: UnitKind.PATRIOTA_MONTONERA, dx: 14, dz: 1, count: 12 },
      { kind: UnitKind.CAVALRY, dx: 14, dz: -2, count: 4 },
      { kind: UnitKind.ARTILLERY, dx: 6, dz: 8, count: 1 },
      { kind: UnitKind.RIFLEMAN, dx: 6, dz: 0, count: 1, tag: 'san_martin' },
    ],
  },
  mark: [{ tag: 'callao_realista', kind: BuildingKind.CENTER, owner: 1 }],
  // A besieged fort: its pressure is the authored columns.
  enemy: { active: true, difficulty: 'normal', aggression: 0.7, economy: false, attacks: false },
  tutorial: true,
  modelMission: true,
  epilogueImage: 'media/lima-1821/intro-epilogo.webp',
  // Played as a letterboxed film: two in-engine stills and a campaign map drawn from this terrain. The map
  // uses the mission's own geometry (the camp, the Lurín cut, the capital, the Callao and the
  // relief column), so it shows the cerco the player will close. It does not tell the outcome.
  introStyle: 'cinema',
  intro: [
    {
      kicker: 'Costa peruana · 1820–1821',
      title: 'La Expedición Libertadora',
      text: 'San Martín desembarca en Paracas, se reembarca hacia Huaura, al norte, y extiende la campaña a la sierra. Lima, la capital del virreinato, vive de los caminos que la abastecen y del puerto del Callao.',
      seconds: 12,
      source: 'docs/historia/campanas/lima_1821.md',
      image: 'media/lima-1821/cine-lima.webp',
      motion: 'push',
    },
    {
      kicker: 'Lima · junio de 1821',
      title: 'El cerco',
      text: 'Cochrane bloquea el Callao. Por tierra, Lima aún come de las recuas que llegan por Lurín, por Late y por San Mateo, y de noche sus soldados salen a buscar más. El virrey La Serna no puede sostenerla sin pan.',
      seconds: 14,
      source: 'docs/historia/campanas/lima_1821.md',
      map: {
        view: { x: 16, z: 8, size: 304 },
        marks: [
          { x: LIMA_1821_CITY.x, z: LIMA_1821_CITY.z - 10, label: 'Lima', side: 'enemy' },
          { x: LIMA_1821_FORT.x, z: LIMA_1821_FORT.z - 10, label: 'Callao', side: 'enemy', delay: 0.4 },
          { x: VALLEY.camp.x, z: VALLEY.camp.z - 10, label: 'San Martín', side: 'player', delay: 0.8 },
        ],
        routes: [
          { from: VALLEY.lurin, label: 'Lurín', delay: 1.4 },
          { from: VALLEY.late, label: 'Late', delay: 3 },
          { from: VALLEY.sanMateo, label: 'San Mateo', delay: 4.6 },
        ].map(({ from, label, delay }) => ({
          side: 'enemy' as const,
          label,
          points: [
            { x: from.x, z: from.z },
            { x: LIMA_1821_CITY.x + 8, z: LIMA_1821_CITY.z },
          ],
          delay,
        })),
      },
    },
    {
      kicker: 'Tu mando',
      title: 'Lima sin pan',
      text: 'No vienes a asaltar Lima. Reparte las montoneras por los tres caminos, bate a las escoltas y quédate con las recuas: cada una que entra da días a la capital, cada una que tomas alimenta a tu ejército.',
      seconds: 14,
      source: 'docs/historia/campanas/lima_1821.md',
      image: 'media/lima-1821/cine-lurin.webp',
      motion: 'pan-left',
    },
  ],
  allowedUnits: [
    UnitKind.WORKER,
    UnitKind.SOLDIER,
    UnitKind.MUSKETEER,
    UnitKind.RIFLEMAN,
    UnitKind.PATRIOTA_MONTONERA,
    UnitKind.CAVALRY,
    UnitKind.HUSSAR,
    UnitKind.ARTILLERY,
    UnitKind.SCOUT,
  ],
  allowedBuildings: [
    BuildingKind.CENTER,
    BuildingKind.HOUSE,
    BuildingKind.FARM,
    BuildingKind.MILL,
    BuildingKind.SAWMILL,
    BuildingKind.BARRACKS,
    BuildingKind.ARSENAL,
    BuildingKind.STABLE,
    BuildingKind.FACTORY,
    BuildingKind.FORTRESS,
    BuildingKind.WALL,
    BuildingKind.GATE,
    BuildingKind.MARKET,
  ],
  allowedTechs: ['rifle_drill', 'shock_cavalry', 'siege_engines', 'patriota_sierra'],
  buildingNames: {
    // Two «Plaza Mayor» on the map (the camp and the Callao forts) while Act II sends the player to Lima's.
    [BuildingKind.CENTER]: 'Cuartel general',
    [BuildingKind.FORTRESS]: 'Fortín',
    [BuildingKind.BARRACKS]: 'Cuartel',
  },
  buildingModels: { [BuildingKind.CENTER]: { type: 'casa_costa' } },
  openingBuildingModels: true,
  enemyBuildings: { [BuildingKind.CENTER]: { model: { type: 'casa_costa' }, name: 'Real Felipe' } },
  // The 1820 expedition was flintlock line infantry; muzzle-loading rifle companies are plausible, a
  // telescopic «tirador de élite» is not.
  unitNames: { [UnitKind.RIFLEMAN]: 'Cazador' },
  unitDescriptions: {
    [UnitKind.SOLDIER]: 'Infantería de línea de la Expedición Libertadora, con fusil de chispa y bayoneta.',
    [UnitKind.MUSKETEER]: 'Fusilero de línea con fusil de chispa: el fuego de los batallones de Chile y de los Andes.',
  },
  // San Martín took the title of Protector on 3 August 1821, after the proclamation.
  commanderRoles: { san_martin: 'Patriotas · Expedición Libertadora' },
  // Pack trains are taken, not killed.
  fates: {
    recua: 'untouchable',
    reses: 'untouchable',
    forraje: 'untouchable',
    sueltos: 'captive',
    sueltos_puerta: 'captive',
  },
  // Canterac's army and San Martín's stood face to face and never fought: his columns march, strike no one and
  // cannot be struck.
  bystanders: [{ tag: 'canterac' }, { tag: 'salida' }, { tag: 'pasados' }, { tag: 'rendidos' }],
  objectives: [
    // --- Act I: Lima without bread ---
    {
      id: 'a1_hambre',
      kind: 'starve',
      pos: PLAZA,
      radius: 20,
      time: 190,
      siege: { carriers: [{ tag: 'recua', gives: 32 }], most: 230, seized: { food: 60 } },
      title: 'Acto I · Deja a Lima sin víveres: toma las recuas antes de que entren',
    },
    { id: 'a2_san_martin', kind: 'protect', entityTag: 'san_martin', title: 'Mantén con vida a José de San Martín' },
    {
      id: 'a1_salida',
      kind: 'wait',
      time: 45,
      hidden: true,
      optional: true,
      requires: 'a1_hambre',
      title: 'La Serna se aleja',
    },
    // --- Act II: the keys of Lima ---
    {
      id: 'a2_legua',
      kind: 'hold',
      pos: at(VALLEY.legua),
      radius: 16,
      time: 10,
      minUnits: 5,
      unitKind: UnitKind.PATRIOTA_MONTONERA,
      hidden: true,
      requires: 'a1_hambre',
      title: 'Acto II · Aleja las montoneras: retíralas una legua de Lima, como pide el gobernador',
    },
    {
      id: 'a2_trigo',
      kind: 'reach',
      entityTag: 'trigo',
      pos: PLAZA,
      radius: 18,
      optional: true,
      hidden: true,
      requires: 'a1_hambre',
      title: 'Acto II · Lleva a la Plaza Mayor el trigo de Chorrillos',
      reward: '300 de comida para el ejército',
    },
    {
      id: 'a2_plaza',
      kind: 'inspect',
      heritageIds: ['lima_plaza'],
      inspectRadius: 16,
      pos: PLAZA,
      radius: 20,
      hidden: true,
      requires: 'a2_legua',
      title: 'Acto II · Proclama la independencia en la Plaza Mayor',
    },
    // --- Act III: the rush of 14 August ---
    {
      id: 'a3_bellavista',
      kind: 'hold',
      pos: at(VALLEY.bellavista),
      radius: 16,
      time: 10,
      minUnits: 10,
      fighters: true,
      hidden: true,
      requires: 'a2_plaza',
      title: 'Acto III · Reúne la tropa en Bellavista: allí no alcanzan los cañones',
    },
    {
      id: 'a3_presos',
      kind: 'destroy',
      entityTag: 'sueltos',
      hidden: true,
      requires: 'a3_bellavista',
      // Lost once the first of them is back inside: see `t_sueltos_dentro`.
      survivable: true,
      title: 'Acto III · Corre al Callao: toma prisioneros a los soldados que siguen fuera del fuerte',
    },
    {
      id: 'a3_volver',
      kind: 'signal',
      group: 'asalto',
      hidden: true,
      title: 'Acto III · Vuelve ya con los prisioneros',
      call: {
        label: 'Retirarse ya',
        hint: 'Salvas a tu gente; la guarnición conserva hombres para salir a forrajear.',
      },
    },
    {
      id: 'a3_arriesgar',
      kind: 'signal',
      group: 'asalto',
      hidden: true,
      title: 'Acto III · Ve a por los que esperan ante la puerta',
      call: { label: 'Arriesgar más', hint: 'Más prisioneros y menos salidas en septiembre, pero bajo los cañones.' },
    },
    {
      id: 'a3_puerta',
      kind: 'destroy',
      entityTag: 'sueltos_puerta',
      optional: true,
      hidden: true,
      title: 'Acto III · Toma prisioneros a los que esperan ante la puerta',
      reward: 'La guarnición hará la mitad de salidas en septiembre',
    },
    {
      id: 'a3_retirada',
      kind: 'hold',
      pos: at(VALLEY.bellavista),
      radius: 16,
      time: 6,
      minUnits: 8,
      fighters: true,
      hidden: true,
      requires: 'a3_presos',
      title: 'Acto III · Retírate a Bellavista',
    },
    // --- Act IV: «mis medidas están tomadas» ---
    {
      id: 'a4_contener',
      kind: 'signal',
      group: 'canterac',
      hidden: true,
      title: 'Acto IV · Contente y conserva la fuerza',
      call: { label: 'Contenerse', hint: 'Tu gente descansa y se cura; el ganado de Canterac llegará al Callao.' },
    },
    {
      id: 'a4_hostigar',
      kind: 'signal',
      group: 'canterac',
      hidden: true,
      title: 'Acto IV · Hostiga su retaguardia en Monterrico',
      call: {
        label: 'Hostigar',
        hint: 'Se te unen 6 montoneros de Huarochirí para quitarle ganado; Canterac responderá con más fuerza.',
      },
    },
    cover('a4_mendoza', VALLEY.mendoza, 130, 'Acto IV · Cubre Lima en la chacra de Mendoza: llega antes que Canterac'),
    {
      id: 'a4_reses',
      kind: 'destroy',
      entityTag: 'guardia_reses',
      optional: true,
      hidden: true,
      title: 'Acto IV · Bate a la escolta del ganado y quédate con él',
      reward: 'El Callao tendrá menos víveres',
    },
    cover('a4_pino', VALLEY.pino, 110, 'Acto IV · Pasa al cerro del Pino: Canterac rodea por Surco', 'a4_mendoza'),
    cover('a4_mirones', VALLEY.mirones, 120, 'Acto IV · Cierra el camino del Callao en Mirones', 'a4_pino'),
    {
      id: 'a4_entra',
      kind: 'wait',
      tracked: true,
      time: 80,
      hidden: true,
      requires: 'a4_mirones',
      title: 'Acto IV · Canterac pasa hacia el Callao: no le des batalla',
    },
    // --- Act V: hunger in the Callao ---
    {
      id: 'a5_hambre',
      kind: 'starve',
      pos: GATE,
      radius: 12,
      time: 170,
      siege: {
        carriers: [
          { tag: 'reses', gives: 20 },
          { tag: 'forraje', gives: 30 },
        ],
        most: 320,
        seized: { food: 60 },
      },
      hidden: true,
      requires: 'a4_entra',
      title: 'Acto V · Deja al Callao sin víveres: corta las salidas a forrajear',
    },
    {
      id: 'a5_desertores',
      kind: 'sway',
      entityTag: 'salida',
      unitKind: UnitKind.PATRIOTA_MONTONERA,
      minUnits: 4,
      count: 12,
      sway: { every: 2.5, reach: 18, as: 'pasados' },
      pos: at(VALLEY.sanLorenzo),
      radius: 8,
      optional: true,
      hidden: true,
      requires: 'a5_hambre',
      title: 'Acto V · Sigue a Canterac: que tus montoneras llamen a sus soldados a desertar',
      reward: 'Menos realistas en la campaña de la sierra',
    },
    {
      id: 'a5_sale',
      kind: 'wait',
      time: 150,
      hidden: true,
      requires: 'a5_hambre',
      title: 'Acto V · Canterac se retira hacia Carabayllo',
    },
    {
      id: 'a5_honores',
      kind: 'hold',
      pos: at(VALLEY.bellavista),
      radius: 20,
      time: 30,
      minUnits: 8,
      fighters: true,
      hidden: true,
      requires: 'a5_sale',
      title: 'Acto V · Forma la tropa en Bellavista: La Mar entrega el Callao',
    },
  ],
  triggers: [
    {
      id: 't_intro',
      condition: { type: 'time', seconds: 5 },
      effects: [
        say(
          'San Martín',
          '—No quiero dar un paso más allá de donde vaya la opinión. Sin pan, el virrey no puede sostener Lima.',
        ),
      ],
    },
    convoy('t_recua_lurin', { type: 'time', seconds: 12 }, VALLEY.lurin, PLAZA, {
      train: 'recua',
      guard: 'escolta',
      goal: 'a1_hambre',
      cooldown: 84,
    }),
    convoy('t_recua_late', { type: 'time', seconds: 40 }, VALLEY.sanMateo, PLAZA, {
      train: 'recua',
      guard: 'escolta',
      goal: 'a1_hambre',
      cooldown: 84,
    }),
    convoy('t_recua_cieneguilla', { type: 'time', seconds: 68 }, VALLEY.cieneguilla, PLAZA, {
      train: 'recua',
      guard: 'escolta',
      goal: 'a1_hambre',
      cooldown: 84,
    }),
    ...(
      [
        [15, VALLEY.lurin, 'Una recua sube por el camino de Lurín, al sur.'],
        [43, VALLEY.sanMateo, 'Otra recua baja de San Mateo y entra por Late, al este.'],
        [
          71,
          VALLEY.cieneguilla,
          'También llegan por la Cieneguilla, al sureste. Son tres caminos: reparte a tu gente.',
        ],
      ] as const
    ).map(([seconds, from, text], i): TriggerDef => ({
      id: `t_aviso_${i}`,
      condition: { type: 'time', seconds },
      unlessAny: ['a1_hambre'],
      effects: [{ type: 'explore', pos: at(from), radius: 24 }, say('Montonero', `—${text}`, 6)],
    })),
    {
      // The city is as hungry as the army: its parties go out for food and carry it home unless somebody stops them.
      id: 't_partida',
      condition: { type: 'time', seconds: 110 },
      unlessAny: ['a1_hambre'],
      repeat: true,
      cooldown: 95,
      maxFires: 8,
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 5, tag: 'partida' },
            { kind: UnitKind.REALISTA_DRAGON, count: 3, tag: 'partida' },
          ],
          pos: PLAZA,
          target: at(CHACRAS),
          radius: 4,
          quiet: true,
        },
        { type: 'explore', pos: at(CHACRAS), radius: 16 },
        say('Montonero', '—Sale de Lima una partida a buscar comida. Va a las chacras de donde comemos nosotros.', 6),
      ],
    },
    {
      id: 't_partida_roba',
      condition: { type: 'unit_near', entityTag: 'partida', pos: at(CHACRAS), radius: 6 },
      unlessAny: ['a1_hambre'],
      repeat: true,
      cooldown: 60,
      effects: [
        { type: 'resources', amount: { food: -90 } },
        march('partida', PLAZA),
        say('Montonero', '—Se nos llevan noventa cargas de las chacras. Nadie las guardaba.', 5),
      ],
    },
    {
      id: 't_guarnicion_lima',
      condition: { type: 'time', seconds: 1 },
      effects: [
        {
          type: 'reinforce',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 14 },
            { kind: UnitKind.MUSKETEER, count: 8 },
          ],
          pos: at(LIMA_1821_CITY, 0, 6),
          radius: 8,
          objective: 'position',
        },
      ],
    },
    {
      id: 't_acto2',
      condition: done('a1_hambre'),
      effects: [
        gone('recua'),
        // Everything royalist in and around the city marches off with the viceroy (6 July).
        { type: 'withdraw', owner: 1, from: PLAZA, radius: 60, pos: at(VALLEY.lurin) },
        march('escolta', at(VALLEY.lurin)),
        open('a1_salida'),
        {
          type: 'act',
          kicker: 'Acto II · Julio de 1821',
          title: 'Las llaves de Lima',
          image: 'media/lima-1821/intro-plaza.webp',
          speaker: 'Campaña de Lima',
          text: 'La Serna deja Lima el 6 de julio. El gobernador, marqués de Montemira, teme el desorden y pone a prueba a San Martín: que su caballería se aleje una legua.',
        },
        {
          type: 'reinforce',
          owner: 0,
          units: [{ kind: UnitKind.PATRIOTA_MONTONERA, count: 6 }],
          pos: at(VALLEY.camp, 14, 6),
          radius: 4,
        },
        open('a2_legua'),
        {
          type: 'wave',
          owner: 0,
          units: [{ kind: UnitKind.CARAVAN, count: 3, tag: 'trigo' }],
          pos: at(VALLEY.chorrillos),
          radius: 3,
        },
        { type: 'explore', pos: at(VALLEY.chorrillos), radius: 26 },
        open('a2_trigo'),
      ],
    },
    {
      id: 't_serna_lejos',
      condition: done('a1_salida'),
      effects: [{ type: 'withdraw', owner: 1, from: at(VALLEY.lurin), radius: 90, pos: PLAZA, disband: true }],
    },
    {
      id: 't_trigo',
      condition: { type: 'objective', objectiveId: 'a2_trigo', state: 'activate' },
      effects: [
        say(
          'San Martín',
          '—El navío San Martín ha encallado en Chorrillos con el trigo para Lima. Salvad lo que se pueda y traedlo con escolta.',
        ),
      ],
    },
    {
      id: 't_trigo_asalto',
      // The Callao's horse comes out against the wheat once it is on the road to Lima.
      condition: { type: 'unit_near', entityTag: 'trigo', pos: at(VALLEY.chorrillos, 22, -30), radius: 20 },
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.REALISTA_DRAGON, count: 5 },
            { kind: UnitKind.SOLDIER, count: 3 },
          ],
          pos: at(VALLEY.magdalena),
          target: at(VALLEY.chorrillos, 22, -30),
          radius: 4,
        },
      ],
    },
    {
      id: 't_trigo_perdido',
      condition: { type: 'entity_dead', entityTag: 'trigo' },
      effects: [close('a2_trigo', 'fail')],
    },
    {
      id: 't_trigo_llega',
      condition: done('a2_trigo'),
      effects: [
        gone('trigo', 0),
        { type: 'resources', amount: { food: 300 } },
        say('San Martín', '—Que el pan llegue antes que los bandos.', 6),
      ],
    },
    {
      id: 't_legua',
      condition: done('a2_legua'),
      effects: [
        say('Montemira', '—El regimiento ha obedecido mi orden. Lima abre sus puertas: entrad sin temor.'),
        open('a2_plaza'),
      ],
    },
    {
      id: 't_acto3',
      condition: done('a2_plaza'),
      effects: [
        { type: 'rest' },
        {
          type: 'act',
          kicker: 'Acto III · 14 de agosto de 1821',
          title: 'El golpe de mano',
          image: 'media/lima-1821/intro-callao.webp',
          speaker: 'Campaña de Lima',
          text: 'La independencia está proclamada desde el 28 de julio, pero La Mar resiste en el Callao. Tras diez noches de obuses, Las Heras quiere sorprender la puerta del Real Felipe a plena luz.',
        },
        { type: 'camera', pos: at(VALLEY.bellavista), seconds: 2.5, reveal: 40 },
        open('a3_bellavista'),
      ],
    },
    {
      id: 't_carrera',
      condition: done('a3_bellavista'),
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: [{ kind: UnitKind.SOLDIER, count: 7, tag: 'sueltos' }],
          pos: at(LIMA_1821_GATE, 24, 12),
          objective: 'position',
          radius: 6,
          quiet: true,
        },
        {
          type: 'wave',
          owner: 1,
          units: [{ kind: UnitKind.SOLDIER, count: 6, tag: 'sueltos_puerta' }],
          pos: at(LIMA_1821_GATE, 9, 2),
          objective: 'position',
          radius: 4,
          quiet: true,
        },
        say('Las Heras', '—¡A la puerta, a la carrera! Hay soldados comprando en el pueblo: que no vuelvan al fuerte.'),
        open('a3_presos'),
      ],
    },
    {
      id: 't_sueltos_corren',
      condition: { type: 'objective', objectiveId: 'a3_presos', state: 'activate', after: 20 },
      unlessAny: ['a3_presos'],
      effects: [
        march('sueltos', GATE, 1.6),
        march('sueltos_puerta', GATE, 1.6),
        say('Las Heras', '—¡Corren hacia la puerta! ¡Cortadles el paso o se nos meten dentro!', 5),
      ],
    },
    {
      id: 't_sueltos_dentro',
      condition: { type: 'unit_near', entityTag: 'sueltos', pos: GATE, radius: 5 },
      requiresAll: ['a3_bellavista'],
      unlessAny: ['a3_presos'],
      effects: [
        close('a3_presos', 'fail'),
        gone('sueltos'),
        gone('sueltos_puerta'),
        say('Las Heras', '—Han entrado todos. En septiembre serán más los que salgan a forrajear. ¡Atrás!', 7),
        open('a3_retirada'),
      ],
    },
    {
      id: 't_rastrillo',
      condition: { type: 'enemy_in_area', owner: 0, pos: GATE, radius: 34 },
      requiresAll: ['a3_bellavista'],
      effects: [
        say('Las Heras', '—¡Han alzado el rastrillo! La puerta está cerrada. Tomad a los que quedan fuera.', 7),
      ],
    },
    // The fort's guns sweep the ground before the gate until it yields. They cost men, not the army: whoever takes
    // half a minute to decide there still has to be able to cover Lima in Act IV.
    ...[at(LIMA_1821_GATE, 6, 3), at(LIMA_1821_GATE, 14, 8), at(LIMA_1821_GATE, 13, -7)].map((pos, i): TriggerDef => ({
      id: `t_canones_${i}`,
      condition: { type: 'enemy_in_area', owner: 0, pos, radius: 8 },
      unlessAny: ['a5_sale'],
      repeat: true,
      cooldown: 5 + i,
      effects: [{ type: 'strike', owner: 0, pos, radius: 8, damage: 7 }],
    })),
    {
      id: 't_presos',
      condition: done('a3_presos'),
      effects: [
        gone('sueltos'),
        say('Las Heras', '—Ya son nuestros. Quedan más al pie de la puerta, bajo los cañones. ¿Volvemos o seguimos?'),
        open('a3_volver'),
        open('a3_arriesgar'),
      ],
    },
    {
      id: 't_volver',
      condition: done('a3_volver'),
      effects: [close('a3_arriesgar', 'fail'), gone('sueltos_puerta'), open('a3_retirada')],
    },
    {
      id: 't_arriesgar',
      condition: done('a3_arriesgar'),
      effects: [close('a3_volver', 'fail'), open('a3_puerta'), open('a3_retirada')],
    },
    { id: 't_puerta', condition: done('a3_puerta'), effects: [gone('sueltos_puerta')] },
    {
      id: 't_acto4',
      condition: done('a3_retirada'),
      effects: [
        close('a3_puerta', 'fail'),
        gone('sueltos_puerta'),
        { type: 'site_phase', phase: 'sitio_obras' },
        {
          type: 'act',
          kicker: 'Acto IV · 5 de septiembre de 1821',
          title: '«Mis medidas están tomadas»',
          image: 'media/lima-1821/intro-sitio.webp',
          pause: true,
          text: 'Canterac baja de Jauja con más de tres mil hombres y se reúne en la Cieneguilla. Cochrane y Las Heras piden atacarlo; San Martín se niega: el Callao no puede dar de comer a otro ejército. Para unos fue prudencia, para otros una ocasión perdida.',
        },
        { type: 'camera', pos: at(VALLEY.mendoza), seconds: 2.5, reveal: 46 },
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 26, tag: 'canterac' },
            { kind: UnitKind.REALISTA_DRAGON, count: 9, tag: 'canterac' },
          ],
          formation: 'column',
          pos: at(VALLEY.cieneguilla),
          target: at(VALLEY.monterrico),
          radius: 8,
        },
        march('canterac', at(VALLEY.monterrico), CANTERAC_PACE),
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.CARAVAN, count: 4, tag: 'reses' },
            { kind: UnitKind.REALISTA_DRAGON, count: 4, tag: 'guardia_reses' },
            { kind: UnitKind.SOLDIER, count: 5, tag: 'guardia_reses' },
          ],
          pos: at(VALLEY.cieneguilla, 4, 0),
          target: at(VALLEY.monterrico, 6, 20),
          radius: 5,
          quiet: true,
        },
        {
          type: 'reinforce',
          owner: 0,
          units: [
            { kind: UnitKind.SOLDIER, count: 8 },
            { kind: UnitKind.MUSKETEER, count: 4 },
          ],
          pos: at(VALLEY.mendoza),
          radius: 5,
        },
        say('Las Heras', '—Doce hombres de la línea se os unen en la chacra de Mendoza.', 6),
        open('a4_contener'),
        open('a4_hostigar'),
        open('a4_mendoza'),
      ],
    },
    { id: 't_contener', condition: done('a4_contener'), effects: [close('a4_hostigar', 'fail'), { type: 'rest' }] },
    {
      id: 't_hostigar',
      condition: done('a4_hostigar'),
      effects: [
        close('a4_contener', 'fail'),
        {
          type: 'reinforce',
          owner: 0,
          units: [{ kind: UnitKind.PATRIOTA_MONTONERA, count: 6 }],
          pos: at(VALLEY.late, 0, 14),
          radius: 4,
        },
        open('a4_reses'),
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 6 },
            { kind: UnitKind.REALISTA_DRAGON, count: 3 },
          ],
          pos: at(VALLEY.monterrico),
          target: at(VALLEY.mendoza),
          radius: 5,
        },
      ],
    },
    {
      id: 't_tiroteo',
      condition: { type: 'enemy_in_area', owner: 0, pos: at(VALLEY.mendoza), radius: 16 },
      requiresAll: ['a3_retirada'],
      unlessAny: ['a4_mendoza'],
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 6 },
            { kind: UnitKind.MUSKETEER, count: 4 },
          ],
          formation: 'line',
          tactic: { kind: 'volley', seconds: 10, standoff: 14 },
          pos: at(VALLEY.monterrico),
          target: at(VALLEY.mendoza),
          radius: 6,
        },
      ],
    },
    {
      id: 't_surco',
      condition: done('a4_mendoza'),
      effects: [
        march('canterac', at(VALLEY.surco), CANTERAC_PACE),
        march('reses', at(VALLEY.surco, 10, 6), CANTERAC_PACE),
        march('guardia_reses', at(VALLEY.surco, 10, 6), CANTERAC_PACE),
        say('San Martín', '—Canterac no ataca: rodea por Surco. Moveos con él, siempre entre su ejército y Lima.'),
        open('a4_pino'),
      ],
    },
    {
      id: 't_magdalena',
      condition: done('a4_pino'),
      effects: [
        march('canterac', at(VALLEY.magdalena, 0, 6), CANTERAC_PACE),
        march('reses', at(VALLEY.magdalena, 6, 12), CANTERAC_PACE),
        march('guardia_reses', at(VALLEY.magdalena, 6, 12), CANTERAC_PACE),
        {
          type: 'wave',
          owner: 1,
          units: [{ kind: UnitKind.REALISTA_DRAGON, count: 5, tag: 'amago' }],
          pos: at(VALLEY.surco),
          target: at(VALLEY.pino),
          radius: 4,
          quiet: true,
        },
        say(
          'Las Heras',
          '—Su caballería amaga sobre Cocharcas, pero la infantería va por la Magdalena hacia el Callao.',
        ),
        open('a4_mirones'),
      ],
    },
    {
      id: 't_entra',
      condition: done('a4_mirones'),
      effects: [
        march('canterac', GATE, 2.2),
        march('reses', GATE, 2.2),
        march('guardia_reses', GATE, 2.2),
        say('Cochrane', '—¡Os ruego que los ataquéis! No volveréis a tenerlos así.', 6),
        say('San Martín', '—Mis medidas están tomadas.', 6),
        open('a4_entra'),
      ],
    },
    {
      id: 't_en_la_puerta',
      condition: { type: 'unit_near', entityTag: 'canterac', pos: GATE, radius: 12 },
      requiresAll: ['a4_mirones'],
      repeat: true,
      cooldown: 1,
      effects: [
        { type: 'withdraw', owner: 1, entityTag: 'canterac', from: GATE, radius: 16, pos: GATE, disband: true },
      ],
    },
    {
      id: 't_acto5',
      condition: done('a4_entra'),
      effects: [
        gone('canterac'),
        gone('amago'),
        { type: 'site_phase', phase: 'sitio' },
        {
          type: 'act',
          kicker: 'Acto V · 11 de septiembre de 1821',
          title: 'Hambre en el Callao',
          speaker: 'Campaña de Lima',
          text: 'Canterac ha entrado en el Callao con salvas, pero ahora hay que alimentar a dos ejércitos. La línea patriota va del Rímac a la Magdalena, con una batería en el camino real.',
        },
        open('a5_hambre'),
      ],
    },
    convoy(
      't_forraje_sur',
      { type: 'objective', objectiveId: 'a5_hambre', state: 'activate' },
      VALLEY.magdalena,
      GATE,
      {
        train: 'forraje',
        guard: 'forrajeros',
        goal: 'a5_hambre',
        cooldown: 38,
      },
    ),
    // The prisoners taken before the gate in August are men who do not go out for food now.
    convoy(
      't_forraje_norte',
      { type: 'objective', objectiveId: 'a5_hambre', state: 'activate' },
      VALLEY.oquendo,
      GATE,
      {
        train: 'forraje',
        guard: 'forrajeros',
        goal: 'a5_hambre',
        unless: 'a3_puerta',
        cooldown: 46,
      },
    ),
    {
      // Canterac's men come out to open the road to their own foragers.
      id: 't_salida_viveres',
      condition: { type: 'objective', objectiveId: 'a5_hambre', state: 'activate', after: 25 },
      unlessAny: ['a5_hambre'],
      unlessAlive: 'abre_paso',
      repeat: true,
      cooldown: 45,
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 8, tag: 'abre_paso' },
            { kind: UnitKind.REALISTA_DRAGON, count: 3, tag: 'abre_paso' },
          ],
          formation: 'line',
          pos: GATE,
          target: at(VALLEY.magdalena, -6, -14),
          radius: 5,
          press: true,
        },
        say('Las Heras', '—¡Sale Canterac a abrir paso a sus víveres!', 5),
      ],
    },
    {
      id: 't_cerco_flojo',
      condition: { type: 'stores_above', objectiveId: 'a5_hambre', seconds: 260 },
      effects: [
        {
          type: 'dialogue',
          speaker: 'San Martín',
          text: '—Entran más víveres de los que se comen. Si llenan los almacenes, el cerco se ha roto.',
          duration: 8,
          urgent: true,
        },
      ],
    },
    {
      id: 't_cerco_roto',
      condition: { type: 'stores_above', objectiveId: 'a5_hambre', seconds: 319 },
      effects: [
        {
          type: 'defeat',
          text: 'El Callao tiene víveres para meses: Canterac ha roto el cerco y la guarnición ya no necesita rendirse.',
        },
      ],
    },
    {
      id: 't_salida',
      condition: done('a5_hambre'),
      effects: [
        gone('forraje'),
        march('forrajeros', GATE),
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 24, tag: 'salida' },
            { kind: UnitKind.REALISTA_DRAGON, count: 8, tag: 'salida' },
          ],
          spawn: GATE,
          pos: at(VALLEY.bocanegra),
          target: at(VALLEY.bocanegra),
          radius: 8,
          quiet: true,
        },
        march('salida', at(VALLEY.bocanegra), CANTERAC_PACE),
        {
          type: 'reinforce',
          owner: 0,
          units: [{ kind: UnitKind.PATRIOTA_MONTONERA, count: 6 }],
          pos: at(VALLEY.sanLorenzo),
          radius: 5,
        },
        say(
          'San Martín',
          '—Canterac se va como vino, sin víveres. Que las montoneras ocupen las alturas y llamen a los suyos a dejarlo.',
        ),
        open('a5_desertores'),
        open('a5_sale'),
      ],
    },
    ...(
      [
        ['bocanegra', 'oquendo'],
        ['oquendo', 'copacabana'],
        ['copacabana', 'carabayllo'],
      ] as const
    ).map(([from, to]): TriggerDef => ({
      id: `t_salida_${to}`,
      condition: { type: 'unit_near', entityTag: 'salida', pos: at(VALLEY[from]), radius: 10 },
      effects: [march('salida', at(VALLEY[to]), CANTERAC_PACE)],
    })),
    {
      id: 't_capitula',
      condition: done('a5_sale'),
      effects: [
        close('a5_desertores', 'fail'),
        gone('salida'),
        { type: 'truce' },
        say(
          'Campaña de Lima',
          'La Mar tiene víveres para tres días. El 19 de septiembre capitula; el 21 la guarnición saldrá con honores entre las tropas que la cercaban.',
        ),
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 12, tag: 'rendidos' },
            { kind: UnitKind.MUSKETEER, count: 4, tag: 'rendidos' },
          ],
          formation: 'column',
          pos: GATE,
          target: at(VALLEY.mirones),
          radius: 5,
          quiet: true,
        },
        open('a5_honores'),
      ],
    },
    {
      id: 't_honores',
      condition: { type: 'objective', objectiveId: 'a5_honores', state: 'activate' },
      effects: [march('rendidos', at(VALLEY.mirones), 1.4)],
    },
    {
      id: 't_final',
      condition: done('a5_honores'),
      effects: [
        say(
          'San Martín',
          '—El Callao es nuestro sin haberlo asaltado. La sierra todavía no: allí habrá que ganar la independencia.',
        ),
      ],
    },
  ],
};
