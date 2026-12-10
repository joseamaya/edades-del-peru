import { Era, CivId, HistoricalPeriod, UnitKind, BuildingKind } from '../../../core/types';
import type { MissionDef } from '../../types';
import {
  CHAVIN_MAP_SIZE,
  CHAVIN_TEMPLE_A,
  CHAVIN_TEMPLE_B,
  chavinKeepout,
  chavinLength,
} from '../../../model/defs/chavinCity';
import { CHAVIN_LANDSCAPE } from '../../../model/defs/landscape';

// The geography of the Mosna valley, shared by the layout, the objectives and the cinema map (map fractions).
/** The Plaza Circular, between the arms of the Old Temple's U (what `ref: 'site'` resolves to). */
const CHAVIN_SITE_FOCUS = { x: 0.539, z: 0.4375 } as const;
/** The pilgrims' camp in the Callejón de Conchucos, where the mission starts. */
const CHAVIN_BASE = { x: 0.3, z: 0.61 } as const;
/**
 * The Huachecsa's course west to east, north of the terrace, and the pilgrims' crossing on it; the Mosna runs
 * north to south past the temple's east flank, and the two meet at the terrace's north-east corner
 * (UNESCO 330; scripts/build_chavin_heightmap.py draws both channels).
 */
const CHAVIN_RIVER_Z = 0.2;
const CHAVIN_FORD_X = 0.36;
const CHAVIN_MOSNA_X = 0.79;
/** World metres of a map fraction, for the cinema map. */
const world = (p: { x: number; z: number }) => ({ x: p.x * CHAVIN_MAP_SIZE, z: p.z * CHAVIN_MAP_SIZE });
const CHAVIN_BASE_AT = world(CHAVIN_BASE);
const CHAVIN_SITE_AT = world(CHAVIN_SITE_FOCUS);
const CHAVIN_FORD_AT = world({ x: CHAVIN_FORD_X, z: CHAVIN_RIVER_Z });
const CHAVIN_MOSNA_AT = world({ x: CHAVIN_MOSNA_X, z: 0.62 });

/**
 * The monumental project: the Old and New Temples are raised in work turns from materials gathered into the
 * Depósito. The numbers are game quantities, not a measured volume: the dossier records the phased construction
 * and the communal labour, not the exact counts.
 */
const CHAVIN_TURN_TIME = 20;
const CHAVIN_CREW_FOOD = 1.5;
const CHAVIN_OLD_WORKS = { stone: 160, wood: 80, food: 120 } as const;
const CHAVIN_NEW_WORKS = { stone: 220, wood: 110, food: 160 } as const;

function chavinWorkTurn(materials: { stone?: number; wood?: number }) {
  return {
    time: CHAVIN_TURN_TIME,
    // The crew eats from the Depósito and lays the turn's stone and timber from the same store.
    consume: { resource: 'food', perSecond: CHAVIN_CREW_FOOD, store: BuildingKind.MILL, materials },
  } as const;
}

export const m2Chavin: MissionDef = {
  id: 'm2_chavin',
  title: 'El Oráculo de Chavín',
  // Burger 2019 (AMS): Urabarriu 950–800, Chakinani 800–700, Janabarriu 700–400 cal a.C.; abandoned by 400.
  subtitle: 'Horizonte Temprano · c. 950–400 a.C.',
  periodNote: 'La misión se sitúa c. 950–400 a.C.',
  history:
    'Chavín de Huántar, a 3180 msnm en el Callejón de Conchucos, es el gran centro ceremonial de los Andes. Peregrinos de lejos traen ofrendas y brazos: con ellos se construye y se sostiene el templo.\n' +
    'No hay guerra documentada: tu poder es el prestigio del culto. Acompaña el crecimiento del Templo Viejo y del Templo Nuevo, recibe peregrinos y sostén el centro hasta el declive que las fuentes describen.',
  victory:
    'La influencia de Chavín se extendió por buena parte de los Andes centrales. Hacia 500–400 a.C. el centro ceremonial dejó de funcionar como oráculo; su influencia se fragmentó en tradiciones regionales.',
  defeat: 'El oráculo pierde su prestigio y el centro ceremonial declina antes de tiempo.',
  period: HistoricalPeriod.EARLY_HORIZON,
  narrator: 'Voz de los peregrinos',
  epilogueImage: 'media/chavin/intro-declive.webp',
  // Played as a letterboxed film (scripts/capture_cinema.mjs): the temple at the confluence, a map drawn
  // from this mission's own geometry (the pilgrims' camp, the two rivers and the ceremonial terrace), then the
  // pilgrims at the plaza. There is no documented war, so the map has no enemy. It does not tell the
  // decline: the act cards and the epilogue do.
  introStyle: 'cinema',
  intro: [
    {
      kicker: 'CALLEJÓN DE CONCHUCOS · c. 950 a.C.',
      title: 'Entre los ríos y las alturas',
      text: 'A 3180 msnm, donde el Huachecsa se une al Mosna, en un valle estrecho entre montañas, se cruzan los caminos que unen la costa, la sierra y la selva. Allí crece un centro ceremonial.',
      seconds: 12,
      source: 'docs/historia/campanas/chavin.md',
      image: 'media/chavin/cine-valle.webp',
      motion: 'push',
    },
    {
      kicker: 'EL ORÁCULO',
      title: 'Peregrinos y ofrendas',
      text: 'El oráculo atrae a peregrinos de lejos. Traen conchas spondylus y strombus del mar cálido, obsidiana y cerámica fina; buscan consejo y un culto que se extiende por los Andes.',
      seconds: 11,
      source: 'docs/historia/civilizaciones/chavin.md',
      map: {
        // The valley between the pilgrims' camp, the two rivers and the ceremonial terrace.
        view: { x: chavinLength(40), z: chavinLength(30), size: chavinLength(176) },
        marks: [
          {
            x: CHAVIN_SITE_AT.x,
            z: CHAVIN_SITE_AT.z - chavinLength(12),
            label: 'Chavín de Huántar',
            side: 'place',
          },
          {
            x: CHAVIN_SITE_AT.x - chavinLength(2),
            z: CHAVIN_RIVER_Z * CHAVIN_MAP_SIZE - chavinLength(8),
            label: 'Río Huachecsa',
            side: 'place',
          },
          { x: CHAVIN_MOSNA_AT.x - chavinLength(4), z: CHAVIN_MOSNA_AT.z, label: 'Río Mosna', side: 'place' },
          {
            x: CHAVIN_BASE_AT.x,
            z: CHAVIN_BASE_AT.z + chavinLength(8),
            label: 'Peregrinos',
            side: 'player',
            delay: 0.6,
          },
        ],
        routes: [
          {
            side: 'player',
            label: 'Al templo',
            points: [
              { x: CHAVIN_BASE_AT.x + chavinLength(4), z: CHAVIN_BASE_AT.z - chavinLength(4) },
              { x: CHAVIN_SITE_AT.x - chavinLength(8), z: CHAVIN_SITE_AT.z + chavinLength(8) },
            ],
            delay: 1.2,
          },
          {
            side: 'player',
            label: 'Camino del Huachecsa',
            dashed: true,
            points: [
              { x: CHAVIN_FORD_AT.x, z: CHAVIN_FORD_AT.z },
              { x: CHAVIN_SITE_AT.x - chavinLength(6), z: CHAVIN_SITE_AT.z - chavinLength(8) },
            ],
            delay: 3.6,
          },
        ],
      },
    },
    {
      kicker: 'TU PEREGRINACIÓN',
      title: 'Un templo que crece por fases',
      text: 'El Templo Viejo y luego el Templo Nuevo se levantan con trabajo comunal. Reúne piedra, madera y alimentos en el Depósito y pulsa «Iniciar construcción» en la ficha del templo: cada turno consume lo guardado.',
      seconds: 12,
      source: 'docs/historia/campanas/chavin.md',
      image: 'media/chavin/cine-plaza.webp',
      motion: 'pan-left',
    },
  ],
  tutorial: true,
  modelMission: true,
  playerCiv: CivId.CHAVIN,
  enemyCiv: CivId.PARACAS,
  region: 'andean_valley',
  map: { seed: 900, type: 'andes', size: CHAVIN_MAP_SIZE },
  timeOfDay: 'noon',
  // Callejón de Conchucos: cool highland mist around the ceremonial center.
  atmosphere: { fogDensity: 0.0042, skyTint: '#c8d6d0', sunWarmth: 0.9 },
  layout: {
    labels: [
      { text: 'Chavín de Huántar', ...CHAVIN_SITE_FOCUS, kind: 'settlement' },
      { text: 'Callejón de Conchucos', x: 0.22, z: 0.69, kind: 'region' },
      { text: 'Campamento de peregrinos', ...CHAVIN_BASE, kind: 'settlement' },
      { text: 'Río Huachecsa', x: 0.4, z: CHAVIN_RIVER_Z, kind: 'water' },
      { text: 'Río Mosna', x: CHAVIN_MOSNA_X, z: 0.62, kind: 'water' },
      // La Banda, the dwellings across the Mosna (chavinCity.ts), named only.
      { text: 'La Banda', x: 0.86, z: 0.46, kind: 'settlement' },
    ],
    base: { ...CHAVIN_BASE },
    // The opening frames the camp and the way up to the terrace, not the camp alone.
    opening: { x: 0.43, z: 0.56 },
    // The Sacred City is visible from the start; the New Temple appears with its act.
    discoveries: [
      { heritageId: 'chavin_plaza_circular', initial: true },
      { heritageId: 'chavin_edificio_a', radius: chavinLength(55) },
    ],
    // The temple stone was quarried close to the site (granite, sandstone and limestone from the valley
    // sides); the exact fronts are not mapped. Two outcrops on the valley floor by the camp and the
    // terrace's south apron keep the hauls short and walkable.
    quarries: [
      { x: 0.21, z: 0.55, amount: 360 },
      { x: 0.47, z: 0.6, amount: 360 },
    ],
    site: {
      id: 'chavin_site',
      y: 4.6,
      focus: { ...CHAVIN_SITE_FOCUS },
      keepout: [chavinKeepout({ ...CHAVIN_SITE_FOCUS, rx: 0.19, rz: 0.17 })],
      buildKeepout: [chavinKeepout({ ...CHAVIN_SITE_FOCUS, rx: 0.17, rz: 0.15 })],
      // The Old Temple starts as a foundation; acts II and III complete it and raise the New Temple.
      phase: 'old_temple_foundation',
    },
  },
  mapOverrides: {
    terrain: { riverCount: 0, terraceChance: 0.1 },
    // Quechua region of Conchucos (~3150 m), with a marked dry season (Pulgar Vidal 1987): molle and riverside
    // willows, no pacay (a lower-valley tree). Aliso and quishuar belong here too, but the andes kit has no
    // model for them yet.
    climate: { aridity: 0.2, moisture: 0.55, temperature: 0.3 },
    vegetation: { density: 0.7, variants: { molle: 0.65, sauce: 0.35, pacay: 0, broad: 0, needle: 0 } },
    // No silver mines in the Chavín mission: the 100 silver of the opening is a trade stock for the fair, not
    // an offering. Stone comes from the authored outcrops; food and wood from the valley.
    resources: { tree: 0.8, mine: 0, well: 0.5, hunt: 0.4, berry: 0.6 },
    culturalLandscape: CHAVIN_LANDSCAPE,
    // Dry-season ichu and grass at ~3150 m: a yellow-green, not a lawn.
    groundTint: '#c6c896',
    vegetationKit: 'andes',
  },
  startingEra: Era.REGIONAL_STATES,
  // Regional States is a technical level here (docs/design/chavin-model-mission.md): the stats show the period.
  statsPeriod: true,
  // The 320 m transect at nine tenths of the skirmish speed: the worker crossing stays ≈2:28 (pattern §3).
  unitSpeedScale: 0.9,
  // Offerings are food and labour; the 100 silver is the fair's trade stock, not an offering. The temple works
  // use stone and wood from the Depósito.
  startingResources: { food: 300, wood: 350, silver: 100, stone: 0 },
  // Chavín has no documented war: dwellings, storehouses, fields and the pilgrimage fair, no army.
  allowedBuildings: [BuildingKind.HOUSE, BuildingKind.MILL, BuildingKind.FARM, BuildingKind.MARKET],
  allowedUnits: [UnitKind.WORKER, UnitKind.SCOUT],
  // Only Early Horizon technologies, and only those its four buildings can host: no war techs, no later
  // Andean engineering, and none of the loom/metallurgy techs that need an institute or a smelter.
  allowedTechs: ['irrigation_canal', 'chavin_pilgrimage'],
  // The Depósito is the project's store: it takes food, wood and stone. The centre keeps food and wood, and
  // the fair handles the long-distance goods, so the stone for the temples is carried to the Depósito.
  buildingDropTypes: {
    [BuildingKind.MILL]: ['food', 'wood', 'stone'],
    [BuildingKind.CENTER]: ['food', 'wood'],
    [BuildingKind.MARKET]: ['food', 'wood', 'silver'],
  },
  // The fair is the mission's own institution, not a generic market; «troje» is a highland storage word.
  buildingNames: {
    [BuildingKind.CENTER]: 'Campamento de peregrinos',
    [BuildingKind.MILL]: 'Depósito',
    [BuildingKind.MARKET]: 'Feria de peregrinos',
    [BuildingKind.FARM]: 'Andén',
  },
  buildingIcons: { [BuildingKind.CENTER]: '🏕️', [BuildingKind.FARM]: '🌱' },
  start: {},
  enemy: { active: false, difficulty: 'easy', aggression: 0 },
  objectives: [
    // --- Act I: the oracle receives ---
    {
      id: 'a1_llegada',
      kind: 'reach',
      pos: { ref: 'site', dx: 0, dz: 0 },
      radius: chavinLength(16),
      title: 'Acto I · Llega al centro ceremonial de Chavín',
    },
    {
      id: 'a1_ofrenda',
      kind: 'deliver',
      resource: 'food',
      count: 100,
      step: 50,
      heritageId: 'chavin_edificio_b',
      pos: { dx: CHAVIN_TEMPLE_B.x, dz: CHAVIN_TEMPLE_B.z },
      radius: chavinLength(14),
      // Hidden so it waits for the arrival trigger: a visible goal opens with the mission, and the
      // offering could be handed over before the column reached the ceremonial centre.
      hidden: true,
      requires: 'a1_llegada',
      title: 'Acto I · Entrega 100 de alimentos como ofrenda en el Edificio B',
    },
    {
      id: 'a1_plaza',
      kind: 'inspect',
      heritageIds: ['chavin_plaza_circular'],
      optional: true,
      hidden: true,
      inspectRadius: chavinLength(10),
      title: 'Acto I · Visita la Plaza Circular Hundida',
    },
    // --- Act II: the Old Temple (Urabarriu–Chakinani) ---
    {
      id: 'a2_deposito',
      kind: 'build',
      buildingKind: BuildingKind.MILL,
      count: 1,
      hidden: true,
      title: 'Acto II · Construye un Depósito para la obra y las ofrendas',
    },
    {
      id: 'a2_campos',
      kind: 'build',
      buildingKind: BuildingKind.FARM,
      count: 2,
      pos: { ref: 'player', dx: 0, dz: 0 },
      radius: chavinLength(30),
      hidden: true,
      title: 'Acto II · Prepara dos andenes junto al campamento para sostener la obra',
    },
    {
      id: 'a2_acopio',
      kind: 'gather',
      stockpile: CHAVIN_OLD_WORKS,
      hidden: true,
      title: 'Acto II · Reúne piedra, madera y alimentos en el Depósito para el Templo Viejo',
    },
    {
      id: 'a2_obra_plataforma',
      kind: 'hold',
      pos: { dx: CHAVIN_TEMPLE_B.x, dz: CHAVIN_TEMPLE_B.z },
      radius: chavinLength(16),
      ...chavinWorkTurn({ stone: 60, wood: 40 }),
      unitKind: UnitKind.WORKER,
      requires: 'a2_acopio',
      hidden: true,
      awaitsCall: true,
      startsAt: { heritageId: 'chavin_edificio_b', label: '🏗️ Iniciar construcción' },
      // The wings' finished masonry grows while the crew works.
      raisesPhase: 'old_temple_wings',
      title: 'Acto II · Inicia la obra del Templo Viejo y levanta sus alas',
    },
    {
      id: 'a2_obra_cuerpo',
      kind: 'hold',
      pos: { dx: CHAVIN_TEMPLE_B.x, dz: CHAVIN_TEMPLE_B.z },
      radius: chavinLength(16),
      ...chavinWorkTurn({ stone: 100, wood: 40 }),
      unitKind: UnitKind.WORKER,
      hidden: true,
      raisesPhase: 'old_temple',
      title: 'Acto II · Completa el Edificio B del Templo Viejo',
    },
    {
      id: 'a2_peregrinaje',
      kind: 'hold',
      pos: { ref: 'site', dx: 0, dz: 0 },
      radius: chavinLength(14),
      time: 60,
      unitKind: UnitKind.WORKER,
      // Hosting pilgrims is a work turn, not a wait: the Depósito feeds them, so the economy has to keep up.
      consume: { resource: 'food', perSecond: 2, store: BuildingKind.MILL },
      hidden: true,
      requires: 'a2_obra_cuerpo',
      title: 'Acto II · Acoge a los peregrinos en la Plaza Circular',
    },
    {
      id: 'a2_feria',
      kind: 'build',
      buildingKind: BuildingKind.MARKET,
      count: 1,
      // East of the temple, on the pilgrims' way up from the Mosna ford, where the apogee fair later stands.
      // The ring marks it: the centre itself is reserved, so the fair goes on the open ground beside it.
      pos: { ref: 'site', dx: chavinLength(34), dz: chavinLength(10) },
      radius: chavinLength(16),
      hidden: true,
      title: 'Acto II · Abre la feria de peregrinos en la marca al este del templo',
    },
    {
      id: 'a2_galeria',
      kind: 'inspect',
      heritageIds: ['chavin_galeria'],
      optional: true,
      hidden: true,
      requires: 'a2_obra_cuerpo',
      inspectRadius: chavinLength(10),
      title: 'Acto II · Recorre la galería y sus ductos de ventilación',
    },
    {
      id: 'bonus_ofrenda_mayor',
      kind: 'deliver',
      resource: 'food',
      count: 200,
      step: 50,
      heritageId: 'chavin_edificio_b',
      pos: { dx: CHAVIN_TEMPLE_B.x, dz: CHAVIN_TEMPLE_B.z },
      radius: chavinLength(14),
      hidden: true,
      requires: 'a1_ofrenda',
      optional: true,
      title: 'Acto II · Ofrenda mayor: entrega 200 de alimentos en el Edificio B',
    },
    // --- Act III: the New Temple and the great pilgrimage (Janabarriu) ---
    {
      id: 'a3_acopio',
      kind: 'gather',
      stockpile: CHAVIN_NEW_WORKS,
      hidden: true,
      title: 'Acto III · Reúne piedra, madera y alimentos en el Depósito para el Templo Nuevo',
    },
    {
      id: 'a3_obra_cuerpo',
      kind: 'hold',
      pos: { dx: CHAVIN_TEMPLE_A.x, dz: CHAVIN_TEMPLE_A.z },
      radius: chavinLength(22),
      ...chavinWorkTurn({ stone: 150, wood: 70 }),
      unitKind: UnitKind.WORKER,
      requires: 'a3_acopio',
      hidden: true,
      awaitsCall: true,
      startsAt: { heritageId: 'chavin_edificio_a', label: '🏗️ Iniciar ampliación' },
      raisesPhase: 'new_temple_body',
      title: 'Acto III · Inicia la obra del Templo Nuevo sobre el ala sur',
    },
    {
      id: 'a3_obra_portada',
      kind: 'hold',
      pos: { dx: CHAVIN_TEMPLE_A.x, dz: CHAVIN_TEMPLE_A.z },
      radius: chavinLength(22),
      ...chavinWorkTurn({ stone: 70, wood: 40 }),
      unitKind: UnitKind.WORKER,
      hidden: true,
      requires: 'a3_obra_cuerpo',
      raisesPhase: 'new_temple',
      title: 'Acto III · Levanta la Portada de las Falcónidas y la Plaza Mayor',
    },
    {
      id: 'a3_intercambio',
      kind: 'research',
      tech: 'chavin_pilgrimage',
      hidden: true,
      requires: 'a2_feria',
      title: 'Acto III · Investiga el Peregrinaje al Lanzón',
    },
    {
      id: 'a3_peregrinaje',
      kind: 'hold',
      pos: { ref: 'site', dx: 0, dz: 0 },
      radius: chavinLength(14),
      time: 90,
      unitKind: UnitKind.WORKER,
      consume: { resource: 'food', perSecond: 3, store: BuildingKind.MILL },
      hidden: true,
      requires: 'a3_obra_portada',
      title: 'Acto III · Acoge la gran peregrinación en la Plaza Circular',
    },
    {
      id: 'a3_portada',
      kind: 'inspect',
      heritageIds: ['chavin_portada'],
      optional: true,
      hidden: true,
      requires: 'a3_obra_portada',
      inspectRadius: chavinLength(10),
      title: 'Acto III · Contempla la Portada de las Falcónidas',
    },
    // --- Act IV: the documented decline ---
    {
      id: 'a4_registro',
      kind: 'inspect',
      heritageIds: [
        'chavin_plaza_circular',
        'chavin_edificio_b',
        'chavin_edificio_a',
        'chavin_portada',
        'chavin_galeria',
      ],
      hidden: true,
      requires: 'a3_peregrinaje',
      inspectRadius: chavinLength(10),
      title: 'Acto IV · Recorre la Plaza, el Templo Viejo, sus galerías, el Templo Nuevo y la Portada',
    },
    {
      id: 'a4_silencio',
      kind: 'wait',
      time: 20,
      hidden: true,
      title: 'Acto IV · El centro se apaga: el último peregrinaje',
    },
  ],
  triggers: [
    {
      id: 't_a1_inicio',
      condition: { type: 'time', seconds: 4 },
      effects: [
        {
          type: 'dialogue',
          text: 'Somos peregrinos del oráculo. Traemos ofrendas de lejos: conchas spondylus y strombus del mar cálido, obsidiana de la sierra sur y cerámica fina. El templo nos recibe y nosotros lo sostenemos.',
          duration: 9,
        },
      ],
    },
    {
      id: 't_a1_llegada',
      condition: { type: 'objective', objectiveId: 'a1_llegada', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'La Plaza Circular y el Edificio B forman el Templo Viejo. Acércate a Edificio B con un obrero y entrega la primera ofrenda de alimentos.',
        },
        { type: 'objective', objectiveId: 'a1_ofrenda', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a1_plaza', state: 'activate', announce: false },
      ],
    },
    {
      id: 't_a1_ofrenda',
      condition: { type: 'objective', objectiveId: 'a1_ofrenda', state: 'completed' },
      effects: [
        {
          type: 'act',
          kicker: 'Acto II · Generaciones después',
          title: 'El Templo Viejo',
          image: 'media/chavin/intro-templo.webp',
          text: 'El Templo Viejo crece por etapas: plataformas, galerías y la cámara del Lanzón. La comunidad elige primero el Depósito y los andenes, reúne piedra, madera y alimentos, y desde la ficha del Edificio B pulsa «Iniciar construcción». Cada turno consume lo guardado; si el Depósito se vacía, la obra se detiene.',
        },
        { type: 'objective', objectiveId: 'a2_deposito', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a2_campos', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a2_acopio', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a2_feria', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'bonus_ofrenda_mayor', state: 'activate', announce: false },
      ],
    },
    {
      id: 't_a2_acopio',
      condition: { type: 'objective', objectiveId: 'a2_acopio', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Todo está reunido en el Depósito. Selecciona el Edificio B y pulsa «Iniciar construcción»; luego mantén a los obreros en la obra.',
        },
      ],
    },
    {
      id: 't_a2_obra_plataforma',
      condition: { type: 'objective', objectiveId: 'a2_obra_plataforma', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'old_temple_wings' },
        {
          type: 'dialogue',
          text: 'Las alas del Templo Viejo se alzan sobre sus cimientos. Falta completar el Edificio B y su Plaza Circular: mantén la cuadrilla en la obra.',
        },
        { type: 'objective', objectiveId: 'a2_obra_cuerpo', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a2_obra_cuerpo',
      condition: { type: 'objective', objectiveId: 'a2_obra_cuerpo', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'old_temple' },
        {
          type: 'dialogue',
          text: 'El Templo Viejo está terminado y llegan los peregrinos. Acógelos en la Plaza Circular: el Depósito debe tener comida para alimentarlos mientras dura la acogida.',
        },
        { type: 'objective', objectiveId: 'a2_peregrinaje', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a2_galeria', state: 'activate', announce: false },
        // The pilgrims themselves: a caravan train walks up the valley to the plaza.
        {
          type: 'reinforce',
          owner: 0,
          units: [{ kind: UnitKind.CARAVAN, count: 3 }],
          pos: { ref: 'site', dx: chavinLength(14), dz: chavinLength(4) },
          radius: chavinLength(8),
        },
      ],
    },
    {
      id: 't_a2_feria',
      condition: { type: 'objective', objectiveId: 'a2_feria', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'La feria reúne a peregrinos y artesanos. El intercambio de larga distancia forma parte del prestigio del centro ceremonial.',
        },
      ],
    },
    {
      id: 't_a2_peregrinaje',
      condition: { type: 'objective', objectiveId: 'a2_peregrinaje', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'new_temple_foundation' },
        { type: 'resources', player: 0, amount: { food: 150 } },
        // Some pilgrims stay to work on the New Temple: the stone haul of act III is shared by more hands.
        {
          type: 'reinforce',
          owner: 0,
          units: [{ kind: UnitKind.WORKER, count: 3 }],
          pos: { ref: 'site', dx: chavinLength(14), dz: chavinLength(10) },
          radius: chavinLength(6),
        },
        { type: 'reveal', heritageId: 'chavin_edificio_a' },
        {
          type: 'camera',
          pos: { dx: CHAVIN_TEMPLE_A.x, dz: CHAVIN_TEMPLE_A.z },
          zoom: chavinLength(44),
          seconds: 1.2,
        },
        {
          type: 'dialogue',
          text: 'Los peregrinos agradecen la acogida. Algunos se quedan a trabajar en el Templo Nuevo: el prestigio del oráculo también es mano de obra.',
        },
        {
          type: 'act',
          kicker: 'Acto III · c. 700 a.C.',
          title: 'El Templo Nuevo',
          image: 'media/chavin/intro-nuevo.webp',
          text: 'Con el prestigio del oráculo, la comunidad amplía el centro ceremonial: el Templo Nuevo, la Portada de las Falcónidas y nuevas plazas. La influencia de Chavín se extiende por los Andes. Reúne materiales en el Depósito e inicia la ampliación desde la ficha del Edificio A.',
        },
        { type: 'objective', objectiveId: 'a3_acopio', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a3_intercambio', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a3_portada', state: 'activate', announce: false },
      ],
    },
    {
      id: 't_a3_acopio',
      condition: { type: 'objective', objectiveId: 'a3_acopio', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'La piedra y la madera del Templo Nuevo esperan en el Depósito. Selecciona el Edificio A y pulsa «Iniciar ampliación».',
        },
      ],
    },
    {
      id: 't_a3_obra_cuerpo',
      condition: { type: 'objective', objectiveId: 'a3_obra_cuerpo', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'new_temple_body' },
        {
          type: 'dialogue',
          text: 'El Edificio A se alza sobre el ala sur. Falta la Portada de las Falcónidas y la Plaza Mayor: mantén a la cuadrilla en la obra.',
        },
        { type: 'objective', objectiveId: 'a3_obra_portada', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a3_obra_portada',
      condition: { type: 'objective', objectiveId: 'a3_obra_portada', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'new_temple' },
        {
          type: 'dialogue',
          text: 'El Templo Nuevo y su Portada miran al este. Llega la gran peregrinación: es más numerosa y come más. Llena el Depósito antes de acogerla.',
        },
        { type: 'objective', objectiveId: 'a3_peregrinaje', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a3_portada', state: 'activate', announce: false },
        {
          type: 'reinforce',
          owner: 0,
          units: [{ kind: UnitKind.CARAVAN, count: 5 }],
          pos: { ref: 'site', dx: chavinLength(14), dz: chavinLength(4) },
          radius: chavinLength(10),
        },
      ],
    },
    {
      id: 't_a3_peregrinaje',
      condition: { type: 'objective', objectiveId: 'a3_peregrinaje', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'apogee' },
        {
          type: 'act',
          kicker: 'Acto IV · c. 500–400 a.C.',
          title: 'El último peregrinaje',
          image: 'media/chavin/intro-declive.webp',
          text: 'La influencia de Chavín empieza a fragmentarse. Los peregrinos siguen llegando, pero los centros regionales crecen. Recorre el centro ceremonial y sus testimonios: el epílogo retoma el declive documentado.',
        },
        { type: 'objective', objectiveId: 'a4_registro', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a4_registro',
      condition: { type: 'objective', objectiveId: 'a4_registro', state: 'completed' },
      effects: [
        // The fair goes out and the fires die: the abandonment is shown, not told. No closing ritual is
        // invented (unlike Caral's documented sealing).
        { type: 'site_phase', phase: 'decline' },
        {
          type: 'dialogue',
          text: 'El centro se vacía. Las ramadas de la feria se desmontan, el fuego se apaga y los peregrinos toman otros caminos. La influencia de Chavín se fragmenta en tradiciones regionales.',
        },
        { type: 'objective', objectiveId: 'a4_silencio', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_a4_silencio',
      condition: { type: 'objective', objectiveId: 'a4_silencio', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Hacia 500–400 a.C. el oráculo deja de funcionar como centro de peregrinación. Su arte y su culto sobreviven en las tradiciones que vienen después.',
        },
      ],
    },
    {
      id: 't_a1_plaza',
      condition: { type: 'objective', objectiveId: 'a1_plaza', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'La Plaza Circular Hundida organiza el acceso ritual al Templo Viejo. Su pavimento y sus gradas son parte de la planta documentada.',
        },
      ],
    },
    {
      id: 't_a2_galeria',
      condition: { type: 'objective', objectiveId: 'a2_galeria', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Las galerías, ductos y drenajes recorren el interior del templo. El juego modela una secuencia representativa, no las más de treinta galerías conocidas: la cifra crece con cada temporada de excavación.',
        },
      ],
    },
    {
      id: 't_a3_portada',
      condition: { type: 'objective', objectiveId: 'a3_portada', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'La Portada de las Falcónidas reúne columnas, jambas y un friso partido. Las tallas del juego son una lectura geométrica, no una reproducción exacta.',
        },
      ],
    },
    {
      id: 't_declive',
      condition: { type: 'time', seconds: 360 },
      effects: [
        {
          type: 'dialogue',
          text: 'Los arqueólogos debaten la cronología de Chavín: Rick fecha el inicio de la construcción antes de 1200 a.C.; Burger, hacia 950 a.C. Ambos sitúan el abandono del centro hacia 500–400 a.C. La secuencia del juego es una síntesis divulgativa.',
        },
      ],
    },
  ],
};
