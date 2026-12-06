import { Era, CivId, HistoricalPeriod, UnitKind, BuildingKind } from '../../../core/types';
import type { MissionDef } from '../../types';
import { WARI_MAP_SIZE, wariLength } from '../../../model/defs/wariSite';

// The Conchopata base, the Wari complex and the provincial terraces (map fractions): shared by the layout and
// the cinema map. Conchopata lies south-west of the Wari capital, in the Ayacucho valley.
const WARI_BASE = { x: 0.3, z: 0.66 } as const;
const WARI_SITE_FOCUS = { x: 0.56, z: 0.45 } as const;
const WARI_NORTH_TERRACE = { x: 0.72, z: 0.35 } as const;
// The southern route toward Moquegua, where the one well-documented Wari–Tiwanaku frontier lay: the enclave
// of Cerro Baúl beside Tiwanaku colonies (Williams 2001), ~500 km south-east, brought close to play it.
const WARI_SOUTH_ROUTE = { x: 0.74, z: 0.62 } as const;
// The provincial nodes of the network, relative to the complex, and the road junction south of it. Node A
// is the southern enclave (south-east, toward Moquegua); node B is the northern provincial centre.
const WARI_NODE_A = { ref: 'site' as const, dx: wariLength(38), dz: wariLength(34) };
const WARI_NODE_B = { ref: 'site' as const, dx: wariLength(40), dz: -wariLength(32) };
const WARI_BONUS_NODE = { ref: 'site' as const, dx: -wariLength(40), dz: 0 };
const WARI_JUNCTION = { ref: 'site' as const, dx: 0, dz: wariLength(14) };
// Moraduchayuq, east of the D temple (WARI_MORADUCHAYUQ in wariChancaCity.ts, relative to the site focus):
// where the old temple is razed and the patio groups go up.
const WARI_PATIOS = { ref: 'site' as const, dx: 21.6, dz: -11.2 };
// A construction turn as at Caral: the masons stay on the works and eat from the depósito's stores.
const WARI_WORK_TURN = {
  time: 30,
  consume: { resource: 'food', perSecond: 1.5, store: BuildingKind.MILL },
} as const;

/** World metres of a map fraction or of a point relative to the complex, for the cinema map. */
const world = (p: { x: number; z: number }) => ({ x: p.x * WARI_MAP_SIZE, z: p.z * WARI_MAP_SIZE });
const WARI_SITE_AT = world(WARI_SITE_FOCUS);
const atSite = (p: { dx: number; dz: number }) => ({ x: WARI_SITE_AT.x + p.dx, z: WARI_SITE_AT.z + p.dz });
const WARI_BASE_AT = world(WARI_BASE);
const WARI_SOUTH_ROUTE_AT = world(WARI_SOUTH_ROUTE);
const WARI_NODE_A_AT = atSite(WARI_NODE_A);
const WARI_NODE_B_AT = atSite(WARI_NODE_B);
const WARI_BONUS_AT = atSite(WARI_BONUS_NODE);
const WARI_JUNCTION_AT = atSite(WARI_JUNCTION);

export const m4Wari: MissionDef = {
  id: 'm4_wari',
  title: 'El Horizonte Medio',
  subtitle: 'Horizonte Medio · c. 600–1000 d.C.',
  history:
    'Wari, desde el valle de Ayacucho, levanta lo que muchos arqueólogos consideran el primer estado expansivo de los Andes: centros provinciales planificados, unidos por caminos —muchos reutilizados después por los incas—, y una religión estatal. Al sur, Tiahuanaco domina el altiplano.\n' +
    'No hay una guerra única documentada: tu arma es la red de centros y caminos. Extiéndela y asegura los andenes frente a la influencia rival.',
  victory: 'Wari consolida su esfera de influencia. El Horizonte Medio unifica buena parte de los Andes centrales.',
  defeat: 'La expansión wari se detiene y sus centros provinciales se pierden.',
  period: HistoricalPeriod.MIDDLE_HORIZON,
  tutorial: true,
  modelMission: true,
  narrator: 'Voz de los Andes',
  // Played as a letterboxed film (scripts/capture_cinema.mjs): the Wari complex, a map drawn from this
  // mission's own geometry (the base, the roads and the provincial nodes the network must connect), then a
  // crew on the road. There is no enemy on the map, so the map draws roads, not armies; Tiahuanaco is the
  // frontier, a place. It does not tell the outcome: the act cards and the epilogue do.
  introStyle: 'cinema',
  intro: [
    {
      kicker: 'VALLE DE AYACUCHO · c. 600–1000 d.C.',
      title: 'El Horizonte Medio',
      text: 'Wari, para muchos arqueólogos el primer estado expansivo andino, levanta centros planificados unidos por caminos. El templo en D, los patios rodeados de galerías y los grandes recintos amurallados articulan culto, administración y almacenamiento.',
      seconds: 12,
      source: 'docs/historia/campanas/wari_tiahuanaco.md',
      image: 'media/wari/cine-complejo.webp',
      motion: 'push',
    },
    {
      kicker: 'LA FRONTERA DEL SUR',
      title: 'Dos estados coetáneos',
      text: 'Tiahuanaco comparte el culto del dios de los báculos y compite por influencia, sin una guerra única documentada. La frontera real estuvo en Moquegua, donde Wari levantó Cerro Baúl junto a colonias tiwanaku; el mapa la acerca.',
      seconds: 13,
      source: 'docs/historia/campanas/wari_tiahuanaco.md',
      map: {
        // From the Conchopata base to the provincial nodes and the southern route.
        view: { x: 56, z: 40, size: 160 },
        marks: [
          { x: WARI_SITE_AT.x, z: WARI_SITE_AT.z - 10, label: 'Complejo Wari', side: 'place' },
          { x: WARI_SOUTH_ROUTE_AT.x, z: WARI_SOUTH_ROUTE_AT.z + 16, label: 'Hacia Moquegua', side: 'place' },
          { x: WARI_NODE_A_AT.x - 6, z: WARI_NODE_A_AT.z, label: 'Enclave del sur', side: 'place', delay: 3.4 },
          { x: WARI_NODE_B_AT.x - 6, z: WARI_NODE_B_AT.z, label: 'Centro provincial', side: 'place', delay: 4.6 },
          { x: WARI_BASE_AT.x, z: WARI_BASE_AT.z + 8, label: 'Conchopata', side: 'player', delay: 0.6 },
        ],
        routes: [
          {
            side: 'player',
            label: 'Camino',
            points: [{ x: WARI_BASE_AT.x + 4, z: WARI_BASE_AT.z - 4 }, WARI_JUNCTION_AT],
            delay: 1.2,
          },
          { side: 'player', points: [WARI_JUNCTION_AT, WARI_NODE_A_AT], delay: 2.6 },
          { side: 'player', points: [WARI_JUNCTION_AT, WARI_NODE_B_AT], delay: 3.8 },
          {
            side: 'player',
            label: 'Tercer centro',
            dashed: true,
            points: [{ x: WARI_SITE_AT.x - 8, z: WARI_SITE_AT.z }, WARI_BONUS_AT],
            delay: 5.6,
          },
        ],
      },
    },
    {
      kicker: 'TU RED',
      title: 'La ciudad y el estado',
      text: 'Extender la red es extender el estado. Reúne suministros, acondiciona andenes y levanta centros administrativos en los nodos de la frontera: tu arma son los caminos, no una guerra.',
      seconds: 11,
      source: 'docs/historia/campanas/wari_tiahuanaco.md',
      image: 'media/wari/cine-camino.webp',
      motion: 'pan-right',
    },
  ],
  epilogueImage: 'media/wari/intro-epilogo.webp',
  playerCiv: CivId.WARI,
  enemyCiv: CivId.TIAHUANACO,
  region: 'high_andes',
  map: { seed: 800, type: 'andes', size: WARI_MAP_SIZE },
  // 256 m / (2.4 m/s × 0.75) ≈ 2:22, the model-mission crossing band.
  unitSpeedScale: 0.75,
  layout: {
    labels: [
      { text: 'Conchopata', ...WARI_BASE, kind: 'settlement' },
      { text: 'Complejo Wari', ...WARI_SITE_FOCUS, kind: 'settlement' },
      { text: 'Valle de Ayacucho', x: 0.3, z: 0.82, kind: 'region' },
      { text: 'Ruta del sur (hacia Moquegua)', ...WARI_SOUTH_ROUTE, kind: 'region' },
    ],
    base: { ...WARI_BASE },
    site: {
      id: 'wari_site',
      y: 5.0,
      focus: { ...WARI_SITE_FOCUS },
      keepout: [{ ...WARI_SITE_FOCUS, rx: 0.2, rz: 0.17 }],
      // The capital with Moraduchayuq's old temple; the acts raise the patio groups over it.
      phase: 'capital',
    },
    terrain: {
      flats: [
        { name: 'Andenes de Conchopata', ...WARI_BASE, rx: 0.16, rz: 0.12 },
        { name: 'Complejo Wari', ...WARI_SITE_FOCUS, rx: 0.2, rz: 0.17 },
        { name: 'Terraza provincial norte', ...WARI_NORTH_TERRACE, rx: 0.13, rz: 0.1 },
        { name: 'Terraza del enclave del sur', x: 0.7, z: 0.58, rx: 0.12, rz: 0.09 },
      ],
    },
    roads: [
      { from: { ref: 'player', dx: 0, dz: 0 }, to: WARI_JUNCTION, width: wariLength(2.5) },
      { from: WARI_JUNCTION, to: WARI_NODE_A, width: wariLength(2.5) },
      { from: WARI_JUNCTION, to: WARI_NODE_B, width: wariLength(2.5) },
      { from: WARI_NODE_A, to: WARI_NODE_B, width: wariLength(2) },
    ],
  },
  mapOverrides: {
    terrain: { terraceChance: 0.6, riverCount: 0 },
    // The Ayacucho–Huanta valley (~2700–2900 m) is semi-arid, rains December–March, with molle-dominated
    // xerophytic scrub and riverside willows; no pacay (Pulgar Vidal 1987, Quechua baja).
    climate: { aridity: 0.4, moisture: 0.35, temperature: 0.25 },
    vegetation: { density: 0.4, variants: { molle: 0.85, sauce: 0.15, pacay: 0, broad: 0, needle: 0 } },
    resources: { tree: 0.55, mine: 0.7, well: 0.5, hunt: 0.35 },
    culturalLandscape: null,
    groundTint: '#a99b78',
    vegetationKit: 'andes',
  },
  atmosphere: { fogDensity: 0.001, sunWarmth: 1.0, skyTint: '#c9d2d4' },
  timeOfDay: 'noon',
  startingEra: Era.TAHUANTINSUYO,
  // Tahuantinsuyo is only the technical level of the Middle Horizon (periods.ts): the stats show the period.
  statsPeriod: true,
  startingResources: { food: 350, wood: 300, silver: 100, stone: 40 },
  start: {},
  enemy: { active: false, difficulty: 'easy', aggression: 0 },
  // An administrative network with no enemy on the map: the Wari guardian (the briefing's unique unit)
  // can still be raised, but no arsenal, stable, pucará, walls or towers.
  allowedBuildings: [
    BuildingKind.HOUSE,
    BuildingKind.FARM,
    BuildingKind.MILL,
    BuildingKind.SAWMILL,
    BuildingKind.REFINERY,
    BuildingKind.SMELTER,
    BuildingKind.INSTITUTE,
    BuildingKind.MARKET,
    BuildingKind.BARRACKS,
  ],
  // No arsenal: the dossier's roster is workers, warriors, the Wari guardian and the road network.
  allowedUnits: [UnitKind.WORKER, UnitKind.CARAVAN, UnitKind.SOLDIER, UnitKind.WARI_GUARDIAN, UnitKind.SCOUT],
  allowedTechs: ['irrigation_canal', 'andean_loom', 'silver_metallurgy', 'quipus_watchers', 'wari_mitimaes'],
  buildingNames: {
    [BuildingKind.MARKET]: 'Centro administrativo wari',
    [BuildingKind.INSTITUTE]: 'Talleres estatales',
    [BuildingKind.SMELTER]: 'Taller de orfebrería',
    [BuildingKind.MILL]: 'Depósito',
  },
  objectives: [
    {
      id: 'obj_suministros',
      kind: 'gather',
      resource: 'food',
      count: 1000,
      // The closing act, not a stock that ticks in the background from the opening: once the enclave holds,
      // the network has to fill its stores through the drought.
      hidden: true,
      requires: 'obj_frontera',
      title: 'Acto IV · Llena los depósitos de la red pese a la sequía (1000 de comida)',
    },
    {
      id: 'obj_andenes',
      kind: 'build',
      buildingKind: BuildingKind.FARM,
      count: 2,
      title: 'Acto I · Acondiciona dos andenes para la red wari',
    },
    {
      id: 'a1_deposito',
      kind: 'build',
      buildingKind: BuildingKind.MILL,
      count: 1,
      hidden: true,
      requires: 'obj_andenes',
      title: 'Acto I · Levanta un depósito para guardar las cosechas de los andenes',
    },
    {
      id: 'a1_templo',
      kind: 'inspect',
      heritageIds: ['wari_templo_d'],
      optional: true,
      title: 'Acto I · Visita el templo en D de la capital',
    },
    // --- Act II: Moraduchayuq (Isbell, Brewster-Wray & Spickard 1991) ---
    {
      // The old sunken temple is dismantled before the patio groups go up over it: the first work turn.
      id: 'a2_desmonte',
      kind: 'hold',
      pos: WARI_PATIOS,
      radius: 18,
      ...WARI_WORK_TURN,
      unitKind: UnitKind.WORKER,
      afterPhase: 'patio_works',
      hidden: true,
      requires: 'a1_deposito',
      title: 'Acto II · Desmonta el viejo templo hundido de Moraduchayuq',
    },
    {
      id: 'a2_piedra',
      kind: 'deliver',
      resource: 'stone',
      count: 150,
      step: 50,
      heritageId: 'wari_moraduchayuq',
      pos: WARI_PATIOS,
      radius: 20,
      hidden: true,
      requires: 'a2_desmonte',
      title: 'Acto II · Entrega 150 de piedra para los muros de los patios de Moraduchayuq',
    },
    {
      id: 'a2_obra',
      kind: 'hold',
      pos: WARI_PATIOS,
      radius: 18,
      ...WARI_WORK_TURN,
      unitKind: UnitKind.WORKER,
      requires: 'a2_piedra',
      afterPhase: 'patio_groups',
      hidden: true,
      title: 'Acto II · Levanta los patios y sus galerías',
    },
    {
      id: 'a2_recorrido',
      kind: 'inspect',
      heritageIds: ['wari_cheqo_wasi', 'wari_galeria', 'wari_mural'],
      optional: true,
      hidden: true,
      title: 'Acto II · Recorre Cheqo Wasi, los grandes recintos y los muros pintados',
    },
    {
      id: 'obj_red',
      kind: 'network',
      buildingKind: BuildingKind.MARKET,
      count: 2,
      nodes: [WARI_NODE_A, WARI_NODE_B],
      radius: wariLength(16),
      hidden: true,
      requires: 'a2_obra',
      title: 'Acto III · Levanta dos centros provinciales en los nodos de la frontera',
    },
    {
      id: 'obj_frontera',
      kind: 'hold',
      pos: WARI_NODE_A,
      radius: wariLength(14),
      time: 60,
      minUnits: 2,
      // An enclave lives off the network's stores: the crew eats while it holds, so the drought bites here.
      consume: { resource: 'food', perSecond: 2 },
      hidden: true,
      requires: 'obj_red',
      title: 'Acto IV · Ocupa el enclave del sur, el que mira a la esfera de Tiahuanaco',
    },
    {
      id: 'obj_sostener',
      // A timed goal with no enemy on the map completes by itself, which is what it used to do. It now
      // asks for the third provincial centre to be occupied: build it and keep a crew there. It is hidden
      // because `requires` only gates trigger-driven activation, not the opening state.
      kind: 'hold',
      pos: WARI_BONUS_NODE,
      radius: wariLength(16),
      time: 120,
      minUnits: 2,
      consume: { resource: 'food', perSecond: 1 },
      optional: true,
      hidden: true,
      title: 'Abastece el tercer centro wari durante dos minutos (opcional)',
    },
    {
      // The drought's answer the Wari actually used: canals and terraces. Optional, it softens the harvest.
      id: 'bonus_riego',
      kind: 'research',
      tech: 'irrigation_canal',
      optional: true,
      hidden: true,
      title: 'Acto III · Investiga los canales de regadío para resistir la sequía',
    },
    {
      id: 'bonus_red',
      kind: 'build',
      buildingKind: BuildingKind.MARKET,
      count: 1,
      pos: WARI_BONUS_NODE,
      radius: wariLength(16),
      optional: true,
      title: 'Amplía la red con un tercer centro',
    },
  ],
  triggers: [
    {
      id: 't_acto_i',
      condition: { type: 'time', seconds: 12 },
      effects: [
        {
          type: 'act',
          kicker: 'Acto I · Los andenes',
          title: 'La despensa y la tierra',
          image: 'media/wari/intro-ayacucho.webp',
          text: 'La despensa está corta. Acondiciona andenes y guarda sus cosechas en un depósito: el estado wari se sostiene con lo que almacena.',
        },
      ],
    },
    {
      id: 't_dial_0',
      condition: { type: 'time', seconds: 20 },
      effects: [
        {
          type: 'dialogue',
          text: 'La despensa está corta, pero nuestros caminos no. Prepara los andenes; la capital y la red vendrán después.',
        },
      ],
    },
    {
      id: 't_andenes_listos',
      condition: { type: 'objective', objectiveId: 'obj_andenes', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Los andenes producen. Ahora levanta un depósito, porque sus reservas alimentarán a los canteros de la capital y, más tarde, a la red.',
        },
        { type: 'objective', objectiveId: 'a1_deposito', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_deposito',
      condition: { type: 'objective', objectiveId: 'a1_deposito', state: 'completed' },
      effects: [
        {
          type: 'act',
          kicker: 'Acto II · Moraduchayuq',
          title: 'Los patios del estado',
          image: 'media/wari/intro-complejo.webp',
          text: 'En la capital, los canteros desmontan el viejo templo hundido de Moraduchayuq para levantar encima los patios rodeados de galerías. Desmonta, lleva piedra a la obra y mantén a la cuadrilla trabajando.',
        },
        {
          type: 'dialogue',
          text: 'Primero hay que desmontar el viejo templo hundido. Deja obreros en Moraduchayuq y comida en el depósito mientras trabajan.',
        },
        { type: 'objective', objectiveId: 'a2_desmonte', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a2_recorrido', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_desmonte',
      condition: { type: 'objective', objectiveId: 'a2_desmonte', state: 'completed' },
      effects: [
        // The old temple is gone: foundations and a stone yard mark the patio works.
        { type: 'site_phase', phase: 'patio_works' },
        {
          type: 'dialogue',
          text: 'Los patios wari se construyeron por módulos: un patio cuadrado rodeado de galerías largas, repetido una y otra vez. La misma idea ordenará los centros provinciales. Lleva piedra para sus muros.',
          duration: 9,
        },
        { type: 'objective', objectiveId: 'a2_piedra', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_piedra',
      condition: { type: 'objective', objectiveId: 'a2_piedra', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'La piedra está en la obra. Deja obreros en Moraduchayuq y comida en el depósito: los canteros levantan los muros de los patios.',
        },
        { type: 'objective', objectiveId: 'a2_obra', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_obra',
      condition: { type: 'objective', objectiveId: 'a2_obra', state: 'completed' },
      effects: [
        // The patio groups are finished: the caravans will bring the provinces' goods home.
        { type: 'site_phase', phase: 'patio_groups' },
        {
          type: 'act',
          kicker: 'Acto III · La red',
          title: 'Los centros provinciales',
          image: 'media/wari/cine-camino.webp',
          text: 'Los patios de la capital están en pie. Ahora el estado sale del valle: levanta un centro administrativo wari en dos nodos de la red para articular la esfera.',
        },
        { type: 'objective', objectiveId: 'obj_red', state: 'activate' },
        // The Quelccaya ice cores record a long drought around AD 562-594, during the rise of Wari: the
        // harvests fall while the network is laid out.
        { type: 'environment', event: 'drought' },
        {
          type: 'dialogue',
          text: 'Las lluvias fallan. Los núcleos de hielo del Quelccaya registran una gran sequía hacia 562–594 d.C., en pleno auge wari: las cosechas bajan y la red tendrá que vivir de sus depósitos.',
          duration: 9,
        },
        { type: 'objective', objectiveId: 'bonus_riego', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_red',
      condition: { type: 'objective', objectiveId: 'obj_red', state: 'completed' },
      effects: [
        {
          type: 'act',
          kicker: 'Acto IV · La frontera',
          title: 'Dos esferas',
          image: 'media/wari/intro-frontera.webp',
          text: 'Los centros están enlazados. Sostén el enclave del sur frente a la influencia de Tiahuanaco con al menos dos personas y comida para ellas: presencia, caminos y andenes, no una guerra inventada. En la realidad esa frontera estuvo en Moquegua, en Cerro Baúl.',
        },
        {
          type: 'dialogue',
          text: 'Los centros provinciales están enlazados y los patios de Moraduchayuq ya reciben las caravanas. La frontera con Tiahuanaco se mide ahora en presencia y caminos.',
        },
        { type: 'objective', objectiveId: 'obj_frontera', state: 'activate' },
      ],
    },
    {
      id: 't_dial_1',
      condition: { type: 'time', seconds: 200 },
      effects: [
        {
          type: 'dialogue',
          text: 'En el altiplano, Tiahuanaco difunde el mismo culto del dios de los báculos: dos estados coetáneos que compiten por influencia, sin una guerra única documentada.',
        },
      ],
    },
    {
      id: 't_frontera',
      condition: { type: 'objective', objectiveId: 'obj_frontera', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'La frontera sostiene la red. Ahora llena los depósitos: la sequía sigue y la red solo aguanta si sus almacenes están llenos.',
        },
        { type: 'objective', objectiveId: 'obj_suministros', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_bonus',
      condition: { type: 'objective', objectiveId: 'bonus_red', state: 'completed' },
      effects: [{ type: 'objective', objectiveId: 'obj_sostener', state: 'activate', announce: true }],
    },
  ],
};
