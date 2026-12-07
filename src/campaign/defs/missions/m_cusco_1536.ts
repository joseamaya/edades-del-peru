import { Era, CivId, HistoricalPeriod, UnitKind, BuildingKind } from '../../../core/types';
import { highValleyVegetation } from '../../../model/defs/profiles';
import { CUSCO1536_HEIGHTFIELD } from '../../../model/defs/cusco1536Heightmap';
import { CUSCO_SITE_POINT, CUSCO_SITE_SACSAY } from '../cuscoSite';
import { CUSCO_CITY_FIRES } from '../../../model/defs/cuscoCity';
import { CUSCO_1536_PIRCA_REAR, CUSCO_1536_QOLLQA_FRONT } from '../../../model/defs/cusco1536Works';
import type { MissionDef } from '../../types';

// Cusco 1536: the Inca camp, Sacsayhuamán, the city and the withdrawal road. Ollantaytambo lies
// north-west of the city (north is -z), down the Sacred Valley.
const CUSCO_1536_CAMP = { x: 77, z: 77 } as const;
const CUSCO_1536_RETREAT = { x: 100, z: 60 } as const;
// The road bends west of Sacsayhuamán instead of crossing its tiered footprint.
const CUSCO_1536_ROAD_BEND = { x: 135, z: 150 } as const;
// The Act II sortie enters from the city outskirts, clear of both the 24 m siege ring and the spread it
// spawns over (40 m > 4√2 + 10, and 40 - 4√2 > 24), then marches on the closing ring.
const CUSCO_1536_SORTIE = { dx: CUSCO_SITE_POINT.x + 40, dz: CUSCO_SITE_POINT.z } as const;

/** In front of the qollqa row by the camp, and behind the barricade line on the approach (`cusco1536Works.ts`). */
const QOLLQAS = { dx: CUSCO_1536_QOLLQA_FRONT.x, dz: CUSCO_1536_QOLLQA_FRONT.z } as const;
const PIRCAS = { dx: CUSCO_1536_PIRCA_REAR.x, dz: CUSCO_1536_PIRCA_REAR.z } as const;
const SACSAY = { dx: CUSCO_SITE_SACSAY.x, dz: CUSCO_SITE_SACSAY.z } as const;
const PLAZA = { dx: CUSCO_SITE_POINT.x, dz: CUSCO_SITE_POINT.z } as const;
/** A work turn: the crew eats from the store while it works. */
const WORK_TURN = { consume: { resource: 'food' as const, perSecond: 1.5 } };

/** Metres east of the plaza anchor where the 1536 royalist headquarters stands. */
const ENEMY_BASE_OFFSET_X = 30;

export const mCusco1536: MissionDef = {
  id: 'm_cusco_1536',
  commanders: ['manco_inca'],
  title: 'Cusco en llamas',
  subtitle: 'Cusco · 1536',
  history:
    'En abril–mayo de 1536 Manco Inca se alza contra los conquistadores y reúne un gran ejército para cercar el Cusco. Los españoles y sus auxiliares cañaris y chachapoyas quedan encerrados en dos edificios de la plaza; los combates se extienden a Sacsayhuamán, que la salida de Juan Pizarro recupera a mediados de mayo.\n' +
    'Llena las qollqas del ejército, ocupa Sacsayhuamán, levanta pircas y cava hoyos contra los caballos, sostén el cerco hasta la siembra y retira el ejército hacia Ollantaytambo con Manco con vida. La ciudad no cae: la misión termina con la retirada, no con una victoria inventada.',
  victory:
    'El ejército inca disputa Sacsayhuamán y obliga a los españoles a pelear por la ciudad. La siembra afloja el cerco y a comienzos de 1537 termina: Manco no toma el Cusco, pero conserva el ejército y la resistencia continúa en Vilcabamba.',
  defeat:
    'Los contraataques rompen el cerco y Manco cae o es capturado antes de la retirada. La rebelión pierde a su jefe y el Cusco queda en manos de los Pizarro.',
  outcome: 'retirada',
  period: HistoricalPeriod.VICEROYALTY,
  periodNote: 'Rebelión de Manco Inca · 1536',
  narrator: 'Rebelión de Manco Inca',
  playerCiv: CivId.INCA,
  enemyCiv: CivId.HUESTE_INDIANA,
  playerName: 'Ejército de Manco Inca',
  enemyName: 'Hueste de los Pizarro y auxiliares cañaris',
  region: 'high_andes',
  map: { seed: 1536, type: 'andes', size: 256 },
  layout: {
    labels: [
      { text: 'Cusco', x: CUSCO_SITE_POINT.x / 256, z: CUSCO_SITE_POINT.z / 256, kind: 'settlement' },
      { text: 'Sacsayhuamán', x: CUSCO_SITE_SACSAY.x / 256, z: CUSCO_SITE_SACSAY.z / 256, kind: 'region' },
      { text: 'Campiña inca', x: 0.35, z: 0.4, kind: 'region' },
      { text: 'Camino a Ollantaytambo', x: CUSCO_1536_RETREAT.x / 256, z: CUSCO_1536_RETREAT.z / 256, kind: 'region' },
    ],
    base: { x: CUSCO_1536_CAMP.x / 256, z: CUSCO_1536_CAMP.z / 256 },
    opening: { x: 0.42, z: 0.42 },
    // The Spaniards hold the city: their headquarters stand on the open ground east of the plaza, outside the
    // kancha walls; on the plaza itself it would sink into the ushnu (cuscoCity.ts).
    // East of the ushnu, clear of its footprint (the kit's blockers cover the plaza centre).
    enemyBase: { x: (CUSCO_SITE_POINT.x + ENEMY_BASE_OFFSET_X) / 256, z: CUSCO_SITE_POINT.z / 256 },
    discoveries: [],
    terrain: {
      flats: [
        { name: 'Campiña del Cusco', x: 0.42, z: 0.45, rx: 0.18, rz: 0.14 },
        { name: 'Sacsayhuamán', x: CUSCO_SITE_SACSAY.x / 256, z: CUSCO_SITE_SACSAY.z / 256, rx: 0.1, rz: 0.08 },
        { name: 'Cusco', x: CUSCO_SITE_POINT.x / 256, z: CUSCO_SITE_POINT.z / 256, rx: 0.1, rz: 0.09 },
      ],
    },
    site: {
      id: 'cusco_inca_site',
      y: 5,
      // The bundled GLB is a bare grey ushnu; this mission draws the plaza, halls and platform.
      hideModel: true,
      heightField: CUSCO1536_HEIGHTFIELD,
      focus: { x: CUSCO_SITE_POINT.x / 256, z: CUSCO_SITE_POINT.z / 256 },
      // The city, the qollqa terrace by the camp and the barricade line on the approach (`cusco1536Works.ts`).
      keepout: [
        { x: CUSCO_SITE_POINT.x / 256, z: CUSCO_SITE_POINT.z / 256, rx: 0.09, rz: 0.08 },
        { x: 0.398, z: 0.297, rx: 0.04, rz: 0.06 },
        { x: 0.443, z: 0.455, rx: 0.065, rz: 0.065 },
      ],
      buildKeepout: [
        { x: CUSCO_SITE_POINT.x / 256, z: CUSCO_SITE_POINT.z / 256, rx: 0.08, rz: 0.07 },
        { x: 0.398, z: 0.297, rx: 0.035, rz: 0.055 },
        { x: 0.443, z: 0.455, rx: 0.06, rz: 0.06 },
      ],
    },
    // The Cusco platform is the ushnu; the plaza and the Sacsayhuamán wall front complete it. Shared with
    // Quipaipán so both missions show the same city instead of one of them keeping the grey placeholder GLB.
    roads: [
      {
        from: { dx: CUSCO_1536_CAMP.x, dz: CUSCO_1536_CAMP.z },
        to: { dx: CUSCO_SITE_POINT.x, dz: CUSCO_SITE_POINT.z },
        width: 3,
      },
      {
        from: { dx: CUSCO_SITE_POINT.x, dz: CUSCO_SITE_POINT.z },
        to: { dx: CUSCO_SITE_SACSAY.x, dz: CUSCO_SITE_SACSAY.z },
        width: 3,
      },
      {
        from: { dx: CUSCO_SITE_POINT.x, dz: CUSCO_SITE_POINT.z },
        to: { dx: CUSCO_1536_ROAD_BEND.x, dz: CUSCO_1536_ROAD_BEND.z },
        width: 3,
      },
      {
        from: { dx: CUSCO_1536_ROAD_BEND.x, dz: CUSCO_1536_ROAD_BEND.z },
        to: { dx: CUSCO_1536_RETREAT.x, dz: CUSCO_1536_RETREAT.z },
        width: 3,
      },
    ],
  },
  mapOverrides: {
    culturalLandscape: null,
    vegetationKit: 'andes',
    vegetation: highValleyVegetation(0.4),
  },
  atmosphere: { fogDensity: 0.001, sunWarmth: 0.98, skyTint: '#c6d0d2' },
  timeOfDay: 'morning',
  startingEra: Era.VICEROYALTY,
  // 256 m / (2.4 m/s × 0.75) ≈ 2:22, the model-mission crossing band.
  unitSpeedScale: 0.75,
  // The army lives on what it gathers: the maize for the qollqas and the siege, and the fieldstone for the
  // pircas, come from the campiña (berries and game by the camp, the quarry west of it), not from stock.
  startingResources: { food: 150, wood: 500, silver: 300, stone: 40 },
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
  // A besieged city, not a skirmish player: the Spanish sortie is the authored pressure, so the
  // centre and houses stay but no peasant economy runs inside the walls.
  enemy: { active: true, difficulty: 'normal', aggression: 0.8, economy: false, attacks: false },
  tutorial: true,
  modelMission: true,
  epilogueImage: 'media/cusco-1536/intro-epilogo.webp',
  // Played as a letterboxed film: two in-engine stills and a campaign map drawn from this terrain. The map
  // uses the mission's own geometry (Manco's camp, Sacsayhuamán, the plaza and the Spanish sorties), so what
  // the player sees is what the siege will throw at them. It does not tell the outcome: the withdrawal to
  // Ollantaytambo is an Act III card, and the epilogue closes it.
  introStyle: 'cinema',
  intro: [
    {
      kicker: 'Cusco · 1536',
      title: 'La rebelión',
      text: 'Manco Inca se alza contra los Pizarro y reúne un gran ejército. Los españoles quedan encerrados en la plaza; los combates se extienden a Sacsayhuamán.',
      seconds: 10,
      source: 'docs/historia/campanas/cusco_1536.md',
      image: 'media/cusco-1536/cine-ciudad.webp',
      motion: 'push',
    },
    {
      kicker: 'Sacsayhuamán · mayo de 1536',
      title: 'La fortaleza',
      text: 'La lucha por Sacsayhuamán decide el cerco. Los incas ocupan la fortaleza y los españoles salen de la plaza para recuperarla; Juan Pizarro es herido de muerte en el asalto y muere días después.',
      seconds: 12,
      source: 'docs/historia/campanas/cusco_1536.md',
      map: {
        // From Manco's camp to the eastern outskirts the sortie enters from (x 206).
        view: { x: 60, z: 52, size: 160 },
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
      title: 'Toma la fortaleza',
      text: 'Manco Inca manda el ejército desde su campamento. Llena sus qollqas, ocupa Sacsayhuamán y resiste las salidas de la plaza; luego cierra el cerco con pircas y hoyos contra los caballos. Si Manco cae, la rebelión pierde a su jefe.',
      seconds: 14,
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
  buildingNames: {
    [BuildingKind.FORTRESS]: 'Pucará',
    [BuildingKind.ARSENAL]: 'Casa de armas',
  },
  unitNames: { [UnitKind.SOLDIER]: 'Milicia inca' },
  // The documented fire: once Sacsayhuamán falls, the city roofs burn while the siege closes. The points
  // come from the kit (`CUSCO_CITY_FIRES`), so a moved house takes its fire with it.
  fires: CUSCO_CITY_FIRES.map((fire) => ({ objectiveId: 'a2_sacsay', ...fire })),
  objectives: [
    // --- Act I: the uprising. The army gathers in the valley and lives on its storehouses (LeVine 1992) ---
    {
      id: 'a1_maiz',
      kind: 'deliver',
      resource: 'food',
      count: 300,
      step: 50,
      heritageId: 'cusco_qollqas',
      pos: QOLLQAS,
      radius: 12,
      title: 'Acto I · Lleva 300 de maíz a las qollqas del ejército',
    },
    {
      id: 'a1_qollqas',
      kind: 'hold',
      pos: QOLLQAS,
      radius: 10,
      unitKind: UnitKind.WORKER,
      time: 25,
      ...WORK_TURN,
      afterPhase: 'qollqas',
      hidden: true,
      requires: 'a1_maiz',
      title: 'Acto I · Levanta las qollqas: mantén obreros en la terraza',
    },
    // --- Act II: Sacsayhuamán, occupied on 5 May 1536 ---
    {
      id: 'a2_sacsay',
      kind: 'hold',
      pos: SACSAY,
      radius: 18,
      time: 60,
      minUnits: 6,
      hidden: true,
      requires: 'a1_qollqas',
      title: 'Acto II · Ocupa Sacsayhuamán durante 60 segundos',
    },
    // --- Act III: the siege. Pits and barricades against the horses, then the ring on the plaza ---
    {
      id: 'a3_piedra',
      kind: 'deliver',
      resource: 'stone',
      count: 200,
      step: 50,
      heritageId: 'cusco_pircas',
      pos: PIRCAS,
      radius: 12,
      hidden: true,
      requires: 'a2_sacsay',
      title: 'Acto III · Entrega 200 de piedra para las pircas del cerco',
    },
    {
      id: 'a3_pircas',
      kind: 'hold',
      pos: PIRCAS,
      radius: 10,
      unitKind: UnitKind.WORKER,
      time: 35,
      ...WORK_TURN,
      afterPhase: 'pircas',
      hidden: true,
      requires: 'a3_piedra',
      title: 'Acto III · Levanta las pircas y cava los hoyos: mantén obreros en la obra',
    },
    {
      id: 'a3_cerco',
      kind: 'hold',
      pos: PLAZA,
      radius: 24,
      time: 75,
      minUnits: 6,
      consume: { resource: 'food', perSecond: 6 },
      hidden: true,
      requires: 'a3_pircas',
      title: 'Acto III · Sostén el cerco hasta la siembra',
    },
    {
      id: 'a3_suministros',
      kind: 'reach',
      pos: { dx: 120, dz: 150 },
      radius: 12,
      optional: true,
      hidden: true,
      requires: 'a2_sacsay',
      title: 'Acto III · Corta los suministros de la ciudad',
    },
    // --- Act IV: the withdrawal to Ollantaytambo (August 1536 – early 1537) ---
    {
      id: 'a4_retirada',
      kind: 'reach',
      // The retreat is Manco's own: any scout reaching the road used to end the mission for him.
      entityTag: 'manco_inca',
      pos: { dx: CUSCO_1536_RETREAT.x, dz: CUSCO_1536_RETREAT.z },
      radius: 16,
      hidden: true,
      requires: 'a3_cerco',
      title: 'Acto IV · Lleva a Manco Inca al camino de Ollantaytambo',
    },
    {
      // The withdrawal is the army's, not a dash by its leader: the warriors leave the ring round the plaza and
      // regroup on the road (the camp lies beside it, so Manco alone was there in seconds).
      id: 'a4_repliegue',
      kind: 'hold',
      pos: { dx: CUSCO_1536_RETREAT.x, dz: CUSCO_1536_RETREAT.z },
      radius: 18,
      time: 20,
      minUnits: 8,
      hidden: true,
      requires: 'a3_cerco',
      title: 'Acto IV · Reúne al ejército en el camino: ocho unidades durante 20 segundos',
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
          speaker: 'Manco Inca',
          duration: 9,
          text: '—El Cusco es nuestro. Llenad las qollqas: un cerco largo se sostiene con maíz antes que con hondas.',
        },
      ],
    },
    {
      id: 't_acto_i',
      condition: { type: 'time', seconds: 12 },
      effects: [
        {
          type: 'act',
          kicker: 'Acto I · Abril de 1536',
          title: 'El alzamiento',
          image: 'media/cusco-1536/intro-alzamiento.webp',
          text: 'Manco Inca ha huido del Cusco y reúne en el valle a los guerreros de las cuatro regiones. Un ejército así come durante meses: recoge maíz con los obreros, llévalo a las qollqas del campamento y levántalas antes de marchar sobre la fortaleza.',
        },
      ],
    },
    {
      id: 't_maiz',
      condition: { type: 'objective', objectiveId: 'a1_maiz', state: 'completed' },
      effects: [
        { type: 'objective', objectiveId: 'a1_qollqas', state: 'activate', announce: true },
        { type: 'dialogue', text: 'El maíz está en la terraza. Que los obreros levanten los depósitos y los techen.' },
      ],
    },
    {
      id: 't_qollqas',
      condition: { type: 'objective', objectiveId: 'a1_qollqas', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'qollqas' },
        {
          type: 'act',
          kicker: 'Acto II · 5 de mayo de 1536',
          title: 'Sacsayhuamán',
          image: 'media/cusco-1536/intro-sacsay.webp',
          text: 'Las qollqas están llenas y el ejército baja sobre la ciudad. Sacsayhuamán, sobre el Cusco, está casi vacía: ocúpala con seis unidades y resiste a la avanzada que sube desde la plaza.',
        },
        { type: 'objective', objectiveId: 'a2_sacsay', state: 'activate', announce: true },
        { type: 'camera', pos: SACSAY, seconds: 2.5 },
      ],
    },
    {
      // A small picket climbs from the plaza when Act II opens: the fortress is contested, not handed over.
      id: 't_probe',
      condition: { type: 'objective', objectiveId: 'a2_sacsay', state: 'activate' },
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: [{ kind: UnitKind.SOLDIER, count: 4 }],
          formation: 'column',
          spawn: PLAZA,
          pos: SACSAY,
          target: SACSAY,
          radius: 10,
          // The small probe is not a general wave: keep the generic "¡Oleada enemiga!" toast out of it.
          objective: 'position',
        },
        { type: 'dialogue', text: '—Una avanzada española sube a Sacsayhuamán. Son pocos: desalojadlos.' },
      ],
    },
    {
      id: 't_counter',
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
          pos: PLAZA,
          radius: 12,
          target: SACSAY,
        },
      ],
    },
    {
      id: 't_sacsay',
      condition: { type: 'objective', objectiveId: 'a2_sacsay', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'pircas_obras' },
        {
          type: 'act',
          kicker: 'Acto III · El cerco',
          title: 'La ciudad en llamas',
          image: 'media/cusco-1536/intro-pircas.webp',
          text: 'Los incas ocupan Sacsayhuamán y los techos de la ciudad arden. Antes de cerrar el anillo sobre la plaza, los sitiadores cavan hoyos y levantan pircas contra los caballos: trae piedra de la campiña y alza la línea a ambos lados del camino.',
        },
        { type: 'objective', objectiveId: 'a3_piedra', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a3_suministros', state: 'activate' },
        { type: 'camera', pos: PIRCAS, zoom: 50, seconds: 2.5 },
      ],
    },
    {
      id: 't_piedra',
      condition: { type: 'objective', objectiveId: 'a3_piedra', state: 'completed' },
      effects: [
        { type: 'objective', objectiveId: 'a3_pircas', state: 'activate', announce: true },
        { type: 'dialogue', text: 'La piedra está en la línea. Que los obreros alcen la pirca y caven los hoyos.' },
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
      id: 't_pircas',
      condition: { type: 'objective', objectiveId: 'a3_pircas', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'pircas' },
        { type: 'objective', objectiveId: 'a3_cerco', state: 'activate', announce: true },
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
          speaker: 'Manco Inca',
          text: '—La línea está en pie. Cerrad el cerco sobre la plaza y que el hambre haga el resto.',
        },
      ],
    },
    {
      // The optional supply raid pays in food and silver: an optional goal without a reward was dead weight.
      id: 't_suministros',
      condition: { type: 'objective', objectiveId: 'a3_suministros', state: 'completed' },
      effects: [
        { type: 'resources', player: 0, amount: { food: 200, silver: 100 } },
        {
          type: 'dialogue',
          text: 'Los almacenes de la ciudad quedan abiertos: comida y plata para sostener el cerco.',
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
          title: 'La retirada',
          image: 'media/cusco-1536/intro-retirada.webp',
          text: 'Tras una semana de lucha, la salida de Juan Pizarro recuperó Sacsayhuamán; el orejón Titu Cusi Gualpa resistió en las torres hasta el final, y el cerco siguió desde las alturas. En agosto buena parte del ejército vuelve a sus tierras para la siembra y el cerco se afloja. Manco se repliega a Ollantaytambo, desde donde sostendrá la presión hasta comienzos de 1537: la ciudad no cae y la resistencia continúa.',
        },
        { type: 'objective', objectiveId: 'a4_retirada', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a4_repliegue', state: 'activate', announce: true },
        { type: 'camera', pos: { dx: CUSCO_1536_RETREAT.x, dz: CUSCO_1536_RETREAT.z }, seconds: 2.5 },
      ],
    },
    {
      id: 't_retirada',
      condition: { type: 'objective', objectiveId: 'a4_repliegue', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Manco Inca',
          duration: 9,
          text: '—Dejamos el Cusco, pero no la guerra. Ollantaytambo y Vilcabamba nos esperan.',
        },
      ],
    },
  ],
};
