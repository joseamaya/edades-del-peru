import { Era, CivId, HistoricalPeriod, UnitKind, BuildingKind } from '../../../core/types';
import { highValleyVegetation } from '../../../model/defs/profiles';
import { CUSCO1536_HEIGHTFIELD } from '../../../model/defs/cusco1536Heightmap';
import { CUSCO_SITE_POINT, CUSCO_SITE_SACSAY } from '../cuscoSite';
import { CUSCO_CITY_FIRES } from '../../../model/defs/cuscoCity';
import { CUSCO_1536_PIRCA_REAR, CUSCO_1536_QOLLQA_FRONT } from '../../../model/defs/cusco1536Works';
import type { MissionDef } from '../../types';

// Cusco 1536 on the 320 m map. The shared Cusco composition keeps its absolute anchor
// (CUSCO_SITE_POINT = 166.4, 174.1); the extra land holds Manco's camp in the campiña, the
// Sacsayhuamán ridge, the gorge between them and the retreat corridor to Ollantaytambo
// (north-west in the map frame, north is -z).
const MAP = 320;
const CUSCO_1536_CAMP = { x: 70, z: 178 } as const;
const CUSCO_1536_OPENING = { x: 90, z: 168 } as const;
/** The road leaves the map here: Ollantaytambo is compressed into a march, not drawn beside Cusco. */
const CUSCO_1536_RETREAT = { x: 16, z: 24 } as const;
/** The pass where the rearguard covers the column. */
const CUSCO_1536_PASS = { x: 48, z: 92 } as const;
/** The ford over the gorge on the campiña road: the avenue the pircas overlook. */
const CUSCO_1536_CROSSING = { dx: 98, dz: 185 } as const;
/** The north foot of Sacsayhuamán's ridge, where the army forms before the climb up its road. */
const CUSCO_1536_SACSAY_FOOT = { x: 158, z: 120 } as const;
/** The Spanish stairs at the east end of the terraces: the garrison sallies form there. */
const CUSCO_1536_SACSAY_GUARD = { dx: 198, dz: 166 } as const;
/** The sowing fields in the campiña. */
const CUSCO_1536_FIELDS = { x: 60, z: 210 } as const;
/** Act III's plaza sortie enters from the city outskirts, clear of the ring and its spread; the intro map draws it. */
const CUSCO_1536_SORTIE = { dx: CUSCO_SITE_POINT.x + 40, dz: CUSCO_SITE_POINT.z } as const;
/** The ring round the plaza. */
const RING = { dx: CUSCO_SITE_POINT.x, dz: CUSCO_SITE_POINT.z } as const;
/** The army's rally after the fortress is lost, on the camp side of the gorge. */
const CUSCO_1536_RALLY = { x: 92, z: 168 } as const;
/** Where the Spanish column threatens the army's store during the siege. */
const CUSCO_1536_DEPOT = { x: 86, z: 164 } as const;
/** The pit field in front of the barricades: horses that charge it break. */
const CUSCO_1536_PITS = { dx: 115, dz: 188 } as const;

/** In front of the qollqa row by the camp, and behind the barricade line (`cusco1536Works.ts`). */
const QOLLQAS = { dx: CUSCO_1536_QOLLQA_FRONT.x, dz: CUSCO_1536_QOLLQA_FRONT.z } as const;
const PIRCAS = { dx: CUSCO_1536_PIRCA_REAR.x, dz: CUSCO_1536_PIRCA_REAR.z } as const;
const SACSAY = { dx: CUSCO_SITE_SACSAY.x, dz: CUSCO_SITE_SACSAY.z } as const;
const PLAZA = { dx: CUSCO_SITE_POINT.x, dz: CUSCO_SITE_POINT.z } as const;

/** A work turn: the crew eats from the store while it works and lays the stored materials. */
const CREW_FOOD = 1.5;

/** Metres east of the plaza anchor where the 1536 royalist headquarters stands. */
const ENEMY_BASE_OFFSET_X = 30;

export const mCusco1536: MissionDef = {
  id: 'm_cusco_1536',
  commanders: ['manco_inca'],
  title: 'Cusco en llamas',
  subtitle: 'Cusco · 1536',
  history:
    'En abril–mayo de 1536 Manco Inca se alza contra los conquistadores y reúne un gran ejército para cercar el Cusco. Los españoles y sus auxiliares andinos quedan encerrados en los edificios de la plaza; los incas ocupan Sacsayhuamán el 5 de mayo y la salida de Juan Pizarro la recupera a mediados de mes. En agosto parte del ejército se dispersa para sembrar, el cerco continúa y Manco se retira a Ollantaytambo; la resistencia sigue hasta 1537 y después en Vilcabamba.\n' +
    'Abastece el depósito del ejército, levanta las qollqas, disputa Sacsayhuamán, alza pircas y cava hoyos contra los caballos, sostén el cerco y retira el ejército hacia Ollantaytambo con Manco con vida. La ciudad no cae: la misión termina con la retirada, no con una victoria inventada.',
  victory:
    'El ejército inca disputó Sacsayhuamán, incendió los techos del Cusco y mantuvo el cerco hasta la siembra. Cusco no fue conquistado: Manco se retiró a Ollantaytambo, donde rechazó el ataque de Hernando Pizarro con el llano inundado, y la guerra continuó hasta 1537 y más tarde desde Vilcabamba.',
  defeat:
    'Los contraataques rompen el cerco y Manco cae o es capturado antes de la retirada. La rebelión pierde a su jefe y el Cusco queda en manos de los Pizarro.',
  outcome: 'retirada',
  period: HistoricalPeriod.VICEROYALTY,
  periodNote: 'Rebelión de Manco Inca · 1536',
  narrator: 'Rebelión de Manco Inca',
  playerCiv: CivId.INCA,
  enemyCiv: CivId.HUESTE_INDIANA,
  playerName: 'Ejército de Manco Inca',
  enemyName: 'Hueste de los Pizarro y auxiliares andinos',
  region: 'high_andes',
  map: { seed: 1536, type: 'andes', size: MAP },
  layout: {
    labels: [
      { text: 'Cusco', x: CUSCO_SITE_POINT.x / MAP, z: CUSCO_SITE_POINT.z / MAP, kind: 'settlement' },
      { text: 'Sacsayhuamán', x: CUSCO_SITE_SACSAY.x / MAP, z: CUSCO_SITE_SACSAY.z / MAP, kind: 'region' },
      { text: 'Campiña inca', x: 96 / MAP, z: 194 / MAP, kind: 'region' },
      { text: 'Camino a Ollantaytambo', x: 20 / MAP, z: 30 / MAP, kind: 'region' },
    ],
    base: { x: CUSCO_1536_CAMP.x / MAP, z: CUSCO_1536_CAMP.z / MAP },
    opening: { x: CUSCO_1536_OPENING.x / MAP, z: CUSCO_1536_OPENING.z / MAP },
    // The Spaniards hold the city: their headquarters stand on the open ground east of the plaza, outside
    // the kancha walls; on the plaza itself they would sink into the ushnu (cuscoCity.ts).
    enemyBase: { x: (CUSCO_SITE_POINT.x + ENEMY_BASE_OFFSET_X) / MAP, z: CUSCO_SITE_POINT.z / MAP },
    // The retreat exits the map here; Act IV rallies the army on it.
    departure: { x: CUSCO_1536_RETREAT.x / MAP, z: CUSCO_1536_RETREAT.z / MAP },
    discoveries: [],
    // The works' quarry west of the camp: big outcrops so the stone source reads from afar.
    quarries: [{ x: 36 / MAP, z: 150 / MAP, amount: 500, scale: 2.4 }],
    terrain: {
      flats: [
        { name: 'Campiña del Cusco', x: 90 / MAP, z: 190 / MAP, rx: 0.13, rz: 0.11 },
        { name: 'Sacsayhuamán', x: CUSCO_SITE_SACSAY.x / MAP, z: CUSCO_SITE_SACSAY.z / MAP, rx: 0.12, rz: 0.06 },
        { name: 'Cusco', x: CUSCO_SITE_POINT.x / MAP, z: CUSCO_SITE_POINT.z / MAP, rx: 0.08, rz: 0.07 },
        { name: 'Camino de Ollantaytambo', x: 36 / MAP, z: 60 / MAP, rx: 0.07, rz: 0.08 },
      ],
    },
    site: {
      id: 'cusco_inca_site',
      y: 5,
      // The bundled GLB is a bare grey ushnu; this mission draws the plaza, halls and platform.
      hideModel: true,
      heightField: CUSCO1536_HEIGHTFIELD,
      focus: { x: CUSCO_SITE_POINT.x / MAP, z: CUSCO_SITE_POINT.z / MAP },
      // The city, the qollqa terrace by the camp and the barricade line on the approach (`cusco1536Works.ts`).
      keepout: [
        { x: CUSCO_SITE_POINT.x / MAP, z: CUSCO_SITE_POINT.z / MAP, rx: 0.072, rz: 0.062 },
        { x: 84 / MAP, z: 192 / MAP, rx: 0.03, rz: 0.052 },
        { x: 112 / MAP, z: 188 / MAP, rx: 0.04, rz: 0.06 },
      ],
      buildKeepout: [
        { x: CUSCO_SITE_POINT.x / MAP, z: CUSCO_SITE_POINT.z / MAP, rx: 0.064, rz: 0.054 },
        { x: 84 / MAP, z: 192 / MAP, rx: 0.024, rz: 0.046 },
        { x: 112 / MAP, z: 188 / MAP, rx: 0.034, rz: 0.054 },
      ],
    },
    // The Cusco platform is the ushnu; the plaza and the Sacsayhuamán wall front complete it. Shared with
    // Quipaipán so both missions show the same city instead of one of them keeping the grey placeholder GLB.
    roads: [
      { from: { dx: CUSCO_1536_CAMP.x, dz: CUSCO_1536_CAMP.z }, to: CUSCO_1536_CROSSING, width: 3 },
      { from: CUSCO_1536_CROSSING, to: { dx: 112, dz: 188 }, width: 3 },
      { from: { dx: 112, dz: 188 }, to: { dx: CUSCO_SITE_POINT.x, dz: CUSCO_SITE_POINT.z }, width: 3 },
      {
        from: { dx: CUSCO_SITE_POINT.x, dz: CUSCO_SITE_POINT.z },
        to: { dx: CUSCO_SITE_SACSAY.x, dz: CUSCO_SITE_SACSAY.z },
        width: 3,
        stonePath: true,
      },
      {
        from: { dx: CUSCO_1536_CAMP.x, dz: CUSCO_1536_CAMP.z },
        to: { dx: CUSCO_1536_PASS.x, dz: CUSCO_1536_PASS.z },
        width: 4,
        stonePath: true,
      },
      {
        from: { dx: CUSCO_1536_PASS.x, dz: CUSCO_1536_PASS.z },
        to: { dx: CUSCO_1536_RETREAT.x, dz: CUSCO_1536_RETREAT.z },
        width: 4,
        stonePath: true,
      },
    ],
  },
  mapOverrides: {
    culturalLandscape: null,
    vegetationKit: 'andes',
    vegetation: highValleyVegetation(0.34),
  },
  atmosphere: { fogDensity: 0.001, sunWarmth: 0.98, skyTint: '#c6d0d2' },
  timeOfDay: 'morning',
  startingEra: Era.VICEROYALTY,
  // 320 m / (2.4 m/s × 0.9) ≈ 2:28, the 320 m model-mission crossing band.
  unitSpeedScale: 0.9,
  // The army lives on what it gathers: the maize for the qollqas and the siege, and the fieldstone for the
  // pircas, come from the campiña (berries and game by the camp, the quarry west of it), not from stock.
  startingResources: { food: 120, wood: 100, silver: 0, stone: 0 },
  start: {
    enemyOpeningUnits: false,
    units: [
      { kind: UnitKind.WORKER, dx: 4, dz: 4, count: 4 },
      { kind: UnitKind.INCA_WARRIOR, dx: 8, dz: 0, count: 24 },
      { kind: UnitKind.INCA_SLINGER, dx: 10, dz: -2, count: 8 },
      { kind: UnitKind.SOLDIER, dx: 12, dz: 2, count: 12 },
      { kind: UnitKind.SCOUT, dx: 14, dz: 0, count: 1 },
      { kind: UnitKind.INCA_WARRIOR, dx: 6, dz: 0, count: 1, tag: 'manco_inca' },
    ],
  },
  // A besieged city, not a skirmish player: the Spanish sorties are the authored pressure, so the centre
  // and houses stay but no peasant economy runs inside the walls.
  enemy: { active: true, difficulty: 'normal', aggression: 0.8, economy: false, attacks: false },
  tutorial: true,
  modelMission: true,
  epilogueImage: 'media/cusco-1536/intro-epilogo.webp',
  // Played as a letterboxed film: two in-engine stills and a campaign map drawn from this terrain. The map
  // uses the mission's own geometry, so what the player sees is what the siege will throw at them.
  introStyle: 'cinema',
  intro: [
    {
      kicker: 'Cusco · 1536',
      title: 'La rebelión',
      text: 'Tres meses antes del cerco de Lima, Manco Inca huye del Cusco, se alza contra los Pizarro y reúne en el valle a los guerreros de las cuatro regiones. Los españoles quedan encerrados en la plaza; los combates se extienden a Sacsayhuamán.',
      seconds: 14,
      source: 'docs/historia/campanas/cusco_1536.md',
      image: 'media/cusco-1536/cine-ciudad.webp',
      motion: 'push',
    },
    {
      kicker: 'Sacsayhuamán · mayo de 1536',
      title: 'La fortaleza',
      text: 'La lucha por Sacsayhuamán marca el cerco. Los incas ocupan la fortaleza el 5 de mayo; días después, la salida de Juan Pizarro toma las terrazas; él cae herido de una pedrada y muere poco después. El cerco sigue desde las alturas.',
      seconds: 14,
      source: 'docs/historia/campanas/cusco_1536.md',
      map: {
        view: { x: 20, z: 20, size: 280 },
        marks: [
          { x: CUSCO_SITE_POINT.x, z: CUSCO_SITE_POINT.z + 10, label: 'Cusco', side: 'place' },
          { x: CUSCO_SITE_SACSAY.x, z: CUSCO_SITE_SACSAY.z - 9, label: 'Sacsayhuamán', side: 'place' },
          { x: CUSCO_1536_CAMP.x + 4, z: CUSCO_1536_CAMP.z - 8, label: 'Campamento inca', side: 'place' },
          { x: CUSCO_1536_CAMP.x - 2, z: CUSCO_1536_CAMP.z + 8, label: 'Manco Inca', side: 'player', delay: 0.6 },
          { x: CUSCO_SITE_POINT.x + 6, z: CUSCO_SITE_POINT.z - 6, label: 'Pizarros', side: 'enemy', delay: 1 },
        ],
        routes: [
          {
            side: 'player',
            label: 'Ejército de Manco',
            points: [
              { x: CUSCO_1536_CAMP.x, z: CUSCO_1536_CAMP.z },
              { x: CUSCO_SITE_SACSAY.x - 8, z: CUSCO_SITE_SACSAY.z - 6 },
            ],
            delay: 1.6,
          },
          {
            side: 'enemy',
            label: 'Salidas',
            points: [
              { x: CUSCO_SITE_POINT.x, z: CUSCO_SITE_POINT.z },
              { x: CUSCO_SITE_SACSAY.x + 4, z: CUSCO_SITE_SACSAY.z + 6 },
            ],
            delay: 4,
          },
          {
            side: 'enemy',
            dashed: true,
            points: [
              { x: CUSCO_1536_SORTIE.dx, z: CUSCO_1536_SORTIE.dz },
              { x: CUSCO_SITE_POINT.x + 8, z: CUSCO_SITE_POINT.z },
            ],
            delay: 5.6,
          },
        ],
      },
    },
    {
      kicker: 'Tu mando',
      title: 'Sostén el cerco',
      text: 'Manco Inca manda el ejército; las crónicas lo sitúan en su cuartel de Calca, con Villac Umu al frente del cerco. En el juego, Manco manda en el campo. Aprovisiona el depósito, levanta las qollqas, disputa Sacsayhuamán, alza pircas y cava hoyos contra los caballos, sostiene el cerco y retira el ejército hacia Ollantaytambo. Si Manco cae, la rebelión pierde a su jefe.',
      seconds: 21,
      source: 'docs/historia/campanas/cusco_1536.md',
      image: 'media/cusco-1536/cine-fortaleza.webp',
      motion: 'pan-left',
    },
  ],
  allowedUnits: [UnitKind.WORKER, UnitKind.SOLDIER, UnitKind.INCA_WARRIOR, UnitKind.INCA_SLINGER, UnitKind.SCOUT],
  allowedBuildings: [
    BuildingKind.CENTER,
    BuildingKind.HOUSE,
    BuildingKind.FARM,
    BuildingKind.MILL,
    BuildingKind.SAWMILL,
    BuildingKind.REFINERY,
    BuildingKind.BARRACKS,
    BuildingKind.ARSENAL,
    BuildingKind.FORTRESS,
    BuildingKind.WALL,
    BuildingKind.GATE,
    BuildingKind.TOWER,
    BuildingKind.INSTITUTE,
  ],
  // The Inca state keeps its own record-keeping and textile techs; no Spanish cavalry, siege or doctrine.
  allowedTechs: ['irrigation_canal', 'andean_loom', 'quipus_watchers'],
  // The farm is named an andén here, so it is drawn as one.
  buildingModels: { [BuildingKind.FARM]: { type: 'anden' } },
  buildingNames: {
    [BuildingKind.CENTER]: 'Campamento de Manco',
    [BuildingKind.MILL]: 'Depósito del ejército',
    [BuildingKind.FORTRESS]: 'Pucará',
    [BuildingKind.ARSENAL]: 'Casa de armas',
    [BuildingKind.FARM]: 'Andén',
  },
  // Stone is stored at the army's depot, not at the city centre: the haul from the quarry has one destination.
  buildingDropTypes: {
    [BuildingKind.MILL]: ['food', 'wood', 'stone'],
    [BuildingKind.CENTER]: ['food', 'wood', 'silver'],
  },
  unitNames: { [UnitKind.SOLDIER]: 'Guerrero de leva' },
  unitDescriptions: {
    [UnitKind.SOLDIER]: 'Leva de los ayllus con porra, lanza y rodela de madera; el grueso del ejército de Manco.',
  },
  resourceNames: { silver: 'Ropa y bienes del Inca' },
  resourceIcons: { silver: '🧶' },
  // The documented fire: once Sacsayhuamán falls, the city roofs burn while the siege closes. The points
  // come from the kit (`CUSCO_CITY_FIRES`), so a moved house takes its fire with it.
  fires: CUSCO_CITY_FIRES.map((fire) => ({ objectiveId: 'a2_sacsay', ...fire })),
  objectives: [
    // --- Act I: the uprising. The army gathers and lives on its storehouses ---
    {
      id: 'a1_deposito',
      kind: 'build',
      buildingKind: BuildingKind.MILL,
      count: 1,
      pos: { dx: CUSCO_1536_DEPOT.x, dz: CUSCO_1536_DEPOT.z },
      radius: 14,
      title: 'Acto I · Levanta el depósito del ejército junto al campamento',
    },
    {
      id: 'a1_explorar',
      kind: 'reach',
      pos: CUSCO_1536_CROSSING,
      radius: 12,
      hidden: true,
      requires: 'a1_deposito',
      title: 'Acto I · Reconoce el paso del Cusco con el explorador',
    },
    {
      id: 'a1_maiz',
      kind: 'gather',
      stockpile: { food: 150 },
      hidden: true,
      requires: 'a1_explorar',
      title: 'Acto I · Reúne 150 de maíz en el depósito',
    },
    {
      id: 'a1_materiales',
      kind: 'gather',
      stockpile: { stone: 100, wood: 60 },
      hidden: true,
      requires: 'a1_maiz',
      title: 'Acto I · Acopia 100 de piedra y 60 de madera para las qollqas',
    },
    {
      id: 'a1_qollqas',
      kind: 'hold',
      pos: QOLLQAS,
      radius: 10,
      unitKind: UnitKind.WORKER,
      time: 25,
      consume: {
        resource: 'food',
        perSecond: CREW_FOOD,
        store: BuildingKind.MILL,
        materials: { stone: 100, wood: 60 },
      },
      afterPhase: 'qollqas',
      raisesPhase: 'qollqas',
      startsAt: { heritageId: 'cusco_qollqas', label: '🏗️ Levantar las qollqas' },
      awaitsCall: true,
      hidden: true,
      requiresAll: ['a1_maiz', 'a1_materiales'],
      title: 'Acto I · Levanta las qollqas: mantén obreros en la terraza',
    },
    // --- Act II: Sacsayhuamán, occupied on 5 May and recovered by the Spanish mid-month ---
    {
      id: 'a2_marcha',
      kind: 'reach',
      pos: { dx: CUSCO_1536_SACSAY_FOOT.x, dz: CUSCO_1536_SACSAY_FOOT.z },
      radius: 14,
      hidden: true,
      requires: 'a1_qollqas',
      title: 'Acto II · Lleva el ejército al pie de Sacsayhuamán',
    },
    {
      id: 'a2_sacsay',
      kind: 'hold',
      pos: SACSAY,
      radius: 18,
      clearEnemies: true,
      clearRadius: 24,
      time: 45,
      minUnits: 6,
      hidden: true,
      requires: 'a2_marcha',
      title: 'Acto II · Ocupa Sacsayhuamán: rechaza la partida y mantén seis unidades',
    },
    {
      // The documented recovery: the player can hold longer for a reward, but the withdrawal is the way out.
      id: 'a2_sostener',
      kind: 'hold',
      pos: SACSAY,
      radius: 16,
      time: 35,
      minUnits: 5,
      optional: true,
      hidden: true,
      requires: 'a2_sacsay',
      title: 'Acto II · Resiste el contraataque en las terrazas',
      reward: '100 de comida y 50 de piedra',
    },
    {
      id: 'a2_repliegue',
      kind: 'hold',
      pos: { dx: CUSCO_1536_RALLY.x, dz: CUSCO_1536_RALLY.z },
      radius: 12,
      time: 8,
      minUnits: 4,
      hidden: true,
      requires: 'a2_sacsay',
      title: 'Acto II · Repliega la guarnición al campamento',
    },
    // --- Act III: the siege. Pits and barricades against the horses, then the ring on the plaza ---
    {
      id: 'a3_acopio',
      kind: 'gather',
      stockpile: { stone: 150, wood: 50 },
      hidden: true,
      requires: 'a2_repliegue',
      title: 'Acto III · Acopia 150 de piedra y 50 de madera para las pircas',
    },
    {
      id: 'a3_pircas',
      kind: 'hold',
      pos: PIRCAS,
      radius: 10,
      unitKind: UnitKind.WORKER,
      time: 30,
      consume: {
        resource: 'food',
        perSecond: CREW_FOOD,
        store: BuildingKind.MILL,
        materials: { stone: 150, wood: 50 },
      },
      afterPhase: 'pircas',
      raisesPhase: 'pircas',
      startsAt: { heritageId: 'cusco_pircas', label: '🏗️ Alzar las pircas y cavar los hoyos' },
      awaitsCall: true,
      hidden: true,
      requires: 'a3_acopio',
      title: 'Acto III · Levanta las pircas y cava los hoyos: mantén obreros en la obra',
    },
    {
      id: 'a3_cerco',
      kind: 'hold',
      pos: RING,
      radius: 16,
      time: 30,
      minUnits: 6,
      consume: { resource: 'food', perSecond: 2 },
      hidden: true,
      requires: 'a3_pircas',
      title: 'Acto III · Cierra el anillo sobre la plaza y sostenlo',
    },
    {
      id: 'a3_suministros',
      kind: 'reach',
      pos: { dx: 210, dz: 150 },
      radius: 12,
      optional: true,
      hidden: true,
      requires: 'a3_pircas',
      title: 'Acto III · Corta los suministros de la ciudad',
      reward: '200 de comida y 100 de plata',
    },
    {
      id: 'a3_guarda',
      kind: 'hold',
      pos: { dx: CUSCO_1536_DEPOT.x, dz: CUSCO_1536_DEPOT.z },
      radius: 12,
      time: 15,
      minUnits: 3,
      optional: true,
      hidden: true,
      requires: 'a3_cerco',
      title: 'Acto III · Defiende el depósito del ejército',
      reward: 'La columna enemiga se repliega',
    },
    // --- Act IV: the sowing dispersion and the withdrawal to Ollantaytambo (August 1536 – early 1537) ---
    {
      id: 'a4_siembra',
      kind: 'hold',
      pos: { dx: CUSCO_1536_FIELDS.x, dz: CUSCO_1536_FIELDS.z },
      radius: 12,
      time: 15,
      minUnits: 2,
      unitKind: UnitKind.WORKER,
      hidden: true,
      requires: 'a3_cerco',
      title: 'Acto IV · Envía brazos a sembrar en la campiña',
    },
    {
      id: 'a4_reagrupa',
      kind: 'hold',
      pos: { dx: CUSCO_1536_RALLY.x, dz: CUSCO_1536_RALLY.z },
      radius: 12,
      time: 10,
      minUnits: 8,
      hidden: true,
      requires: 'a4_siembra',
      title: 'Acto IV · Reagrupa el ejército en el campamento',
    },
    {
      id: 'a4_retaguardia',
      kind: 'hold',
      pos: { dx: CUSCO_1536_PASS.x, dz: CUSCO_1536_PASS.z },
      radius: 14,
      time: 20,
      minUnits: 4,
      hidden: true,
      requires: 'a4_reagrupa',
      title: 'Acto IV · Cubre la retirada en el paso con la retaguardia',
    },
    {
      id: 'a4_salida',
      kind: 'reach',
      entityTag: 'manco_inca',
      pos: { dx: CUSCO_1536_RETREAT.x, dz: CUSCO_1536_RETREAT.z },
      radius: 14,
      hidden: true,
      requires: 'a4_retaguardia',
      title: 'Acto IV · Lleva a Manco Inca al camino de Ollantaytambo',
    },
    {
      id: 'a4_ejercito',
      kind: 'hold',
      pos: { dx: CUSCO_1536_RETREAT.x, dz: CUSCO_1536_RETREAT.z },
      radius: 16,
      time: 10,
      // Manco counts in the crew: nine means him and eight more, never the leader alone.
      minUnits: 9,
      hidden: true,
      requires: 'a4_retaguardia',
      title: 'Acto IV · Reúne al ejército en el camino de salida: Manco y ocho unidades más',
    },
    {
      id: 'obj_manco',
      kind: 'protect',
      entityTag: 'manco_inca',
      title: 'Mantén con vida a Manco Inca',
    },
  ],
  triggers: [
    {
      id: 't_intro',
      condition: { type: 'time', seconds: 6 },
      effects: [
        {
          type: 'dialogue',
          duration: 9,
          text: 'El Cusco es la meta. Antes de cerrar el cerco hay que levantar el depósito y llenar las qollqas: un ejército se sostiene con maíz antes que con hondas.',
        },
      ],
    },
    {
      id: 't_deposito',
      condition: { type: 'objective', objectiveId: 'a1_deposito', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'El depósito del ejército está en pie. La comida, la madera y la piedra se guardan aquí. Que el explorador reconozca el paso del Cusco.',
        },
        { type: 'objective', objectiveId: 'a1_explorar', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_explorar',
      condition: { type: 'objective', objectiveId: 'a1_explorar', state: 'completed' },
      effects: [
        { type: 'camera', pos: PLAZA, zoom: 55, seconds: 2.5 },
        {
          type: 'dialogue',
          text: 'La ciudad se asienta en la cuenca, con Sacsayhuamán sobre la cresta al norte y la campiña a tus espaldas. Para sostener el cerco hacen falta reservas: maíz para el ejército, piedra y madera para las qollqas.',
        },
        { type: 'objective', objectiveId: 'a1_maiz', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_maiz',
      condition: { type: 'objective', objectiveId: 'a1_maiz', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Hay maíz en el depósito. La terraza de las qollqas espera piedra y madera: la cantera está al oeste del campamento (el círculo dorado) y los bosques en la campiña.',
        },
        { type: 'objective', objectiveId: 'a1_materiales', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_materiales',
      condition: { type: 'objective', objectiveId: 'a1_materiales', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'La piedra y la madera están reunidas. Abre la ficha de las qollqas y pulsa «Levantar las qollqas»: los obreros trabajarán allí y el depósito pagará el material.',
        },
      ],
    },
    {
      id: 't_qollqas',
      condition: { type: 'objective', objectiveId: 'a1_qollqas', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'qollqas' },
        // The stoked reserve: the storehouses are the army's maize, not just a card.
        { type: 'resources', player: 0, amount: { food: 150 } },
        {
          type: 'act',
          kicker: 'Acto II · 5 de mayo de 1536',
          title: 'Sacsayhuamán',
          image: 'media/cusco-1536/intro-sacsay.webp',
          text: 'Las qollqas están llenas y el ejército sube a la fortaleza que domina el Cusco. El sumo sacerdote Villac Umu la ocupa el 5 de mayo; los españoles la recuperarán a mediados de mes. Tómala primero con seis unidades y decide después cuánto resistes antes de replegarte.',
        },
        { type: 'objective', objectiveId: 'a2_marcha', state: 'activate', announce: true },
        { type: 'camera', pos: SACSAY, seconds: 2.5 },
      ],
    },
    {
      id: 't_marcha',
      condition: { type: 'objective', objectiveId: 'a2_marcha', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'La fortaleza está delante, sobre las terrazas, vacía. Una partida sale de la plaza a estorbar la subida: rechazadla y manteneos seis unidades dentro.',
        },
        { type: 'objective', objectiveId: 'a2_sacsay', state: 'activate', announce: true },
        {
          type: 'wave',
          owner: 1,
          units: [{ kind: UnitKind.SOLDIER, count: 4 }],
          formation: 'column',
          spawn: CUSCO_1536_SACSAY_GUARD,
          pos: SACSAY,
          target: SACSAY,
          radius: 10,
          // The small probe is not a general wave: keep the generic "¡Oleada enemiga!" toast out of it.
          objective: 'position',
        },
      ],
    },
    {
      id: 't_sacsay',
      condition: { type: 'objective', objectiveId: 'a2_sacsay', state: 'completed' },
      effects: [
        {
          type: 'wave',
          owner: 1,
          // The defenders fought with thousands of Andean auxiliaries (Cañaris, Chachapoyas, Huancas).
          units: [
            { kind: UnitKind.SOLDIER, count: 4 },
            { kind: UnitKind.INCA_WARRIOR, count: 4 },
            { kind: UnitKind.CAVALRY, count: 2 },
          ],
          formation: 'column',
          tactic: { kind: 'flank', seconds: 25, standoff: 18, share: 0.35, reach: 26 },
          spawn: CUSCO_1536_SACSAY_GUARD,
          pos: PLAZA,
          radius: 12,
          target: SACSAY,
        },
        {
          type: 'dialogue',
          text: 'La fortaleza es vuestra, pero los Pizarro no la dejan así: la salida de Juan Pizarro sube por las terrazas. Resiste un tiempo para desgastarlos o repliega la guarnición al campamento y conserva tus hombres.',
        },
        { type: 'objective', objectiveId: 'a2_sostener', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a2_repliegue', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_sostener',
      condition: { type: 'objective', objectiveId: 'a2_sostener', state: 'completed' },
      effects: [
        { type: 'resources', player: 0, amount: { food: 100, stone: 50 } },
        {
          type: 'dialogue',
          text: 'La guarnición desgasta al español en las terrazas: los depósitos abandonados dejan maíz y piedra en vuestras manos.',
        },
      ],
    },
    {
      // The documented recovery: the Spanish retake the fortress; the mission never pretends the Incas kept it.
      id: 't_repliegue',
      condition: { type: 'objective', objectiveId: 'a2_repliegue', state: 'completed' },
      effects: [
        { type: 'objective', objectiveId: 'a2_sostener', state: 'fail' },
        { type: 'site_phase', phase: 'pircas_obras' },
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 3 },
            { kind: UnitKind.INCA_WARRIOR, count: 3 },
          ],
          formation: 'line',
          tactic: { kind: 'hold_works' },
          spawn: CUSCO_1536_SACSAY_GUARD,
          pos: SACSAY,
          radius: 8,
          objective: 'position',
        },
        {
          type: 'act',
          kicker: 'Acto III · El cerco',
          title: 'La ciudad en llamas',
          image: 'media/cusco-1536/intro-pircas.webp',
          text: 'A mediados de mayo los españoles recuperan Sacsayhuamán; un orejón, al que la tradición llama Titu Cusi Gualpa, resiste en las torres. La ciudad arde desde el asalto del 6 de mayo y el cerco sigue desde las alturas. Alza pircas y cava hoyos contra los caballos en el paso de la campiña: acopia piedra y madera en el depósito y empieza la obra desde su ficha.',
        },
        { type: 'objective', objectiveId: 'a3_acopio', state: 'activate', announce: true },
        { type: 'camera', pos: PIRCAS, zoom: 50, seconds: 2.5 },
      ],
    },
    {
      id: 't_acopio_pircas',
      condition: { type: 'objective', objectiveId: 'a3_acopio', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'La piedra y la madera están en el depósito. Abre la ficha de las pircas y pulsa «Alzar las pircas y cavar los hoyos»; los jinetes saldrán a estorbarlo.',
        },
      ],
    },
    {
      // The horses answer the works: a cavalry sally from the plaza rides at the crew while it digs.
      id: 't_jinetes',
      condition: { type: 'objective', objectiveId: 'a3_pircas', state: 'activate' },
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.CAVALRY, count: 4 },
            { kind: UnitKind.INCA_WARRIOR, count: 4 },
          ],
          formation: 'column',
          tactic: { kind: 'charge', standoff: 35 },
          spawn: PLAZA,
          pos: PIRCAS,
          target: PIRCAS,
          radius: 6,
        },
        { type: 'dialogue', text: '—¡Jinetes desde la plaza! Proteged a los obreros de la pirca.' },
      ],
    },
    {
      // The pits are not scenery: a horse that charges the field in front of the barricades breaks there.
      // Pits, berms and stakes against the cavalry are documented (Hemming ch. 10); their plan is inferred.
      id: 't_hoyos',
      condition: {
        type: 'enemy_in_area',
        pos: CUSCO_1536_PITS,
        radius: 10,
        owner: 1,
        unitKinds: [UnitKind.CAVALRY],
      },
      repeat: true,
      cooldown: 8,
      maxFires: 8,
      // The pit field is armed by the works: no strike before the barricades stand.
      requiresAll: ['a3_pircas'],
      effects: [
        {
          type: 'strike',
          pos: CUSCO_1536_PITS,
          radius: 10,
          damage: 40,
          owner: 1,
          unitKinds: [UnitKind.CAVALRY],
        },
        { type: 'dialogue', text: 'Un caballo cae en los hoyos. La carga se rompe contra la línea.' },
      ],
    },
    {
      id: 't_pircas',
      condition: { type: 'objective', objectiveId: 'a3_pircas', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'pircas' },
        { type: 'objective', objectiveId: 'a3_cerco', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a3_suministros', state: 'activate', announce: true },
        {
          // The plaza sorties against the closing ring.
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 4 },
            { kind: UnitKind.INCA_WARRIOR, count: 2 },
            { kind: UnitKind.CAVALRY, count: 2 },
          ],
          formation: 'column',
          spawn: CUSCO_1536_SORTIE,
          pos: PLAZA,
          target: PLAZA,
          radius: 4,
          // A sally, not a general wave: suppress the generic wave toast and announce it as a sortie.
          objective: 'position',
        },
        {
          type: 'dialogue',
          text: 'La línea está en pie. Es hora de cerrar el cerco sobre la plaza y no dejarles salida.',
        },
      ],
    },
    {
      id: 't_cerco_guarda',
      condition: { type: 'objective', objectiveId: 'a3_cerco', state: 'activate' },
      effects: [
        { type: 'objective', objectiveId: 'a3_guarda', state: 'activate', announce: true },
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.CAVALRY, count: 3 },
            { kind: UnitKind.SOLDIER, count: 3 },
          ],
          formation: 'column',
          tactic: { kind: 'charge', standoff: 30 },
          spawn: PLAZA,
          pos: { dx: CUSCO_1536_DEPOT.x, dz: CUSCO_1536_DEPOT.z },
          target: { dx: CUSCO_1536_DEPOT.x, dz: CUSCO_1536_DEPOT.z },
          radius: 6,
        },
        { type: 'dialogue', text: '—Una columna sale contra el depósito: si cae, la obra se queda sin materiales.' },
      ],
    },
    {
      id: 't_guarda',
      condition: { type: 'objective', objectiveId: 'a3_guarda', state: 'completed' },
      effects: [
        {
          type: 'withdraw',
          owner: 1,
          pos: PLAZA,
          from: { dx: CUSCO_1536_DEPOT.x, dz: CUSCO_1536_DEPOT.z },
          radius: 18,
        },
        { type: 'dialogue', text: 'La columna se repliega. El depósito sigue en pie y la obra puede continuar.' },
      ],
    },
    {
      id: 't_suministros',
      condition: { type: 'objective', objectiveId: 'a3_suministros', state: 'completed' },
      effects: [
        { type: 'resources', player: 0, amount: { food: 200, silver: 100 } },
        {
          type: 'dialogue',
          text: 'Cortáis el paso a los cargadores que llevan maíz a la plaza: su carga queda en vuestras manos.',
        },
      ],
    },
    {
      id: 't_cerco',
      condition: { type: 'objective', objectiveId: 'a3_cerco', state: 'completed' },
      effects: [
        {
          type: 'act',
          kicker: 'Acto IV · Agosto de 1536',
          title: 'La siembra y la retirada',
          image: 'media/cusco-1536/intro-retirada.webp',
          text: 'El cerco no termina de golpe. En agosto buena parte del ejército vuelve a sus tierras para la siembra y el asedio se afloja, pero la presión continúa hasta comienzos de 1537. Manco se repliega a Ollantaytambo: organiza la retirada, reagrupa a los que quedan y cubre la salida. La ciudad no cae.',
        },
        { type: 'objective', objectiveId: 'a4_siembra', state: 'activate', announce: true },
        { type: 'camera', pos: { dx: CUSCO_1536_FIELDS.x, dz: CUSCO_1536_FIELDS.z }, seconds: 2.5 },
      ],
    },
    {
      id: 't_siembra',
      condition: { type: 'objective', objectiveId: 'a4_siembra', state: 'completed' },
      effects: [
        { type: 'resources', player: 0, amount: { food: 250 } },
        {
          type: 'dialogue',
          text: 'La siembra devuelve comida al ejército, pero aparta brazos del cerco. Los que quedan deben reagruparse en el campamento.',
        },
        { type: 'objective', objectiveId: 'a4_reagrupa', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_reagrupa',
      condition: { type: 'objective', objectiveId: 'a4_reagrupa', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'El ejército está reunido. La columna parte hacia Ollantaytambo por el camino del noroeste; la retaguardia debe cubrir el paso.',
        },
        { type: 'objective', objectiveId: 'a4_retaguardia', state: 'activate', announce: true },
        { type: 'camera', pos: { dx: CUSCO_1536_PASS.x, dz: CUSCO_1536_PASS.z }, seconds: 2.5 },
      ],
    },
    {
      id: 't_retaguardia',
      condition: { type: 'objective', objectiveId: 'a4_retaguardia', state: 'activate' },
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.CAVALRY, count: 3 },
            { kind: UnitKind.SOLDIER, count: 4 },
            { kind: UnitKind.INCA_WARRIOR, count: 2 },
          ],
          formation: 'column',
          // The pursuit is already on the retreat road when the rearguard forms, so the hold is a fight.
          spawn: { dx: 56, dz: 112 },
          pos: { dx: CUSCO_1536_PASS.x, dz: CUSCO_1536_PASS.z },
          target: { dx: CUSCO_1536_PASS.x, dz: CUSCO_1536_PASS.z },
          radius: 8,
        },
        { type: 'dialogue', text: 'Una partida española sale tras la retirada. Que el paso aguante.' },
      ],
    },
    {
      id: 't_retaguardia_done',
      condition: { type: 'objective', objectiveId: 'a4_retaguardia', state: 'completed' },
      effects: [
        { type: 'objective', objectiveId: 'a4_salida', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a4_ejercito', state: 'activate', announce: true },
        { type: 'camera', pos: { dx: CUSCO_1536_RETREAT.x, dz: CUSCO_1536_RETREAT.z }, seconds: 2.5 },
        { type: 'dialogue', text: 'El paso aguanta. Manco y el ejército pueden salir por el camino de Ollantaytambo.' },
      ],
    },
    {
      id: 't_salida',
      condition: { type: 'objective', objectiveId: 'a4_salida', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          duration: 9,
          text: 'Dejamos el Cusco, pero no la guerra. Ollantaytambo y Vilcabamba esperan, y la resistencia sigue.',
        },
      ],
    },
    {
      id: 't_ejercito',
      condition: { type: 'objective', objectiveId: 'a4_ejercito', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'La columna sale del mapa con Manco y el ejército reunido. El cerco del Cusco continuará hasta comienzos de 1537: la ciudad no fue tomada.',
        },
      ],
    },
  ],
};
