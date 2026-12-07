import { Era, CivId, HistoricalPeriod, UnitKind, BuildingKind } from '../../../core/types';
import { highValleyVegetation } from '../../../model/defs/profiles';
import { MANTARO_HEIGHTFIELD } from '../../../model/defs/mantaroHeightmap';
import type { MissionDef } from '../../types';

// La Breña: the Mantaro communities, the ambush pass and the July 1882 offensive on the Chilean garrisons of
// the valley. Huamachuco (La Libertad, 1883) is ~540 km north and is told in the epilogue, not placed here.
// North-south order on the map follows the valley: Concepción (north), Marcavalle, Pucará (south).
const BRENA_CAMP = { x: 0.35, z: 0.63 } as const;
const BRENA_ENEMY = { x: 0.772, z: 0.37 } as const;
const BRENA_COMMUNITY_1 = { x: 0.28, z: 0.46 } as const;
const BRENA_COMMUNITY_2 = { x: 0.46, z: 0.54 } as const;
const BRENA_COMMUNITY_3 = { x: 0.58, z: 0.42 } as const;
const BRENA_PASS = { x: 0.6, z: 0.55 } as const;
// Concepción, the Chilean garrison town attacked on 9–10 July 1882, 26 m west of the Chilean camp (at
// 0.702 the two overlapped and the objective contained the enemy base). East bank of the Mantaro.
const BRENA_CONCEPCION = { x: 0.6, z: 0.37 } as const;
const BRENA_AYACUCHO = { x: 0.28, z: 0.78 } as const;
// The road north out of the valley, toward Jauja and La Oroya: where the evacuating column is harassed.
const BRENA_OROYA = { x: 0.64, z: 0.2 } as const;
// South of Concepción on the east bank, toward Huancayo: where the evacuating column starts its march.
const BRENA_HUANCAYO_ROAD = { x: 0.7, z: 0.55 } as const;
/** An anchor (0..1) as a world point on the 256 m map. */
const brenaWorld = (a: { x: number; z: number }) => ({ x: a.x * 256, z: a.z * 256 });

export const mBrena: MissionDef = {
  id: 'm_brena',
  commanders: ['caceres'],
  title: 'El brujo de los Andes',
  subtitle: 'Valle del Mantaro · 1882',
  history:
    'Tras la caída de Lima (1881), Andrés A. Cáceres organiza la resistencia en la sierra central. La campaña de la Breña combina guerrillas, comunidades campesinas, emboscadas y galgas contra las columnas chilenas que ocupan el valle del Mantaro.\n' +
    'En julio de 1882 Cáceres lanza su ofensiva: el 9 de julio ataca Marcavalle y Pucará, y entre el 9 y el 10 cae la guarnición chilena de Concepción. Los chilenos evacúan el valle. Un año después la campaña terminará en Huamachuco, en el norte.',
  victory:
    'La ofensiva de julio de 1882 obliga a los chilenos a evacuar el valle del Mantaro. Un año después, Cáceres marcha al norte contra Miguel Iglesias, que desde Montán pide la paz con cesión territorial, y es derrotado en Huamachuco (10 de julio de 1883); escapa a Ayacucho. El Tratado de Ancón cierra la guerra en octubre, y Cáceres tardará meses en aceptarlo. Los fusilamientos de Huamachuco se recuerdan sin convertirlos en espectáculo.',
  defeat:
    'La red de comunidades se deshace y Cáceres cae antes de la ofensiva. La resistencia de la Breña queda sin jefe y sin capacidad de prolongar la guerra.',
  outcome: 'resistencia',
  period: HistoricalPeriod.REPUBLIC,
  periodNote: 'Campaña de la Breña · 1881–1883 · la misión se sitúa en 1882',
  narrator: 'Campaña de la Breña',
  playerCiv: CivId.REPUBLIC,
  enemyCiv: CivId.CHILE,
  playerName: 'Ejército de la Breña',
  enemyName: 'Ejército de Chile',
  region: 'high_andes',
  map: { seed: 1883, type: 'andes', size: 256 },
  layout: {
    labels: [
      { text: 'Valle del Mantaro', x: BRENA_CAMP.x, z: BRENA_CAMP.z, kind: 'region' },
      { text: 'Pucará', x: BRENA_COMMUNITY_2.x, z: BRENA_COMMUNITY_2.z, kind: 'region' },
      { text: 'Marcavalle', x: BRENA_COMMUNITY_3.x, z: BRENA_COMMUNITY_3.z, kind: 'region' },
      { text: 'Concepción', x: BRENA_CONCEPCION.x, z: BRENA_CONCEPCION.z, kind: 'region' },
      { text: 'Río Mantaro', x: 0.54, z: 0.24, kind: 'region' },
      { text: 'Camino a Ayacucho', x: BRENA_AYACUCHO.x, z: BRENA_AYACUCHO.z, kind: 'region' },
    ],
    base: BRENA_CAMP,
    opening: { x: 0.42, z: 0.58 },
    enemyBase: BRENA_ENEMY,
    discoveries: [],
    terrain: {
      flats: [
        { name: 'Valle del Mantaro', x: BRENA_CAMP.x, z: BRENA_CAMP.z, rx: 0.16, rz: 0.12 },
        { name: 'Paso de Marcavalle', x: BRENA_COMMUNITY_3.x, z: BRENA_COMMUNITY_3.z, rx: 0.12, rz: 0.1 },
        { name: 'Concepción', x: BRENA_CONCEPCION.x, z: BRENA_CONCEPCION.z, rx: 0.12, rz: 0.1 },
      ],
    },
    site: {
      id: 'brena_site',
      y: 5,
      heightField: MANTARO_HEIGHTFIELD,
      focus: BRENA_CONCEPCION,
      keepout: [{ x: BRENA_CONCEPCION.x, z: BRENA_CONCEPCION.z, rx: 0.075, rz: 0.075 }],
      buildKeepout: [{ x: BRENA_CONCEPCION.x, z: BRENA_CONCEPCION.z, rx: 0.065, rz: 0.065 }],
    },
    roads: [
      {
        from: { dx: BRENA_CAMP.x * 256, dz: BRENA_CAMP.z * 256 },
        to: { dx: BRENA_COMMUNITY_2.x * 256, dz: BRENA_COMMUNITY_2.z * 256 },
        width: 3,
      },
      {
        from: { dx: BRENA_COMMUNITY_2.x * 256, dz: BRENA_COMMUNITY_2.z * 256 },
        to: { dx: BRENA_PASS.x * 256, dz: BRENA_PASS.z * 256 },
        width: 3,
      },
      {
        from: { dx: BRENA_PASS.x * 256, dz: BRENA_PASS.z * 256 },
        to: { dx: BRENA_CONCEPCION.x * 256, dz: BRENA_CONCEPCION.z * 256 },
        width: 3,
      },
      {
        from: { dx: BRENA_PASS.x * 256, dz: BRENA_PASS.z * 256 },
        to: { dx: BRENA_AYACUCHO.x * 256, dz: BRENA_AYACUCHO.z * 256 },
        width: 3,
      },
    ],
  },
  mapOverrides: {
    vegetationKit: 'andes',
    vegetation: highValleyVegetation(0.4),
  },
  atmosphere: { fogDensity: 0.001, sunWarmth: 0.98, skyTint: '#c8d1d2' },
  timeOfDay: 'morning',
  startingEra: Era.REPUBLIC,
  // 256 m / (2.4 m/s × 0.75) ≈ 2:22, the model-mission crossing band.
  unitSpeedScale: 0.75,
  startingResources: { food: 1400, wood: 900, silver: 1000, stone: 700 },
  start: {
    enemyOpeningUnits: false,
    units: [
      { kind: UnitKind.WORKER, dx: 4, dz: 4, count: 4 },
      { kind: UnitKind.REPUBLICA_DEFENSOR, dx: 8, dz: 0, count: 16 },
      { kind: UnitKind.RIFLEMAN, dx: 10, dz: 2, count: 8 },
      { kind: UnitKind.CAVALRY, dx: 12, dz: -2, count: 6 },
      { kind: UnitKind.HUSSAR, dx: 14, dz: 0, count: 4 },
      { kind: UnitKind.ARTILLERY, dx: 6, dz: 8, count: 1 },
      { kind: UnitKind.RIFLEMAN, dx: 6, dz: 0, count: 1, tag: 'caceres' },
    ],
  },
  // The mission's aggression is wired to the AI now; 1.0 keeps the pre-wiring cadence until a dedicated
  // balance pass (0.8 let the AI grow a larger army before committing and broke the real-order playtest).
  // A counter-guerrilla column, not a town: it keeps its camp, its pressure is the authored columns.
  enemy: { active: true, difficulty: 'normal', aggression: 1.0, economy: false, attacks: false },
  tutorial: true,
  modelMission: true,
  epilogueImage: 'media/brena/intro-epilogo.webp',
  // Played as a letterboxed film: two in-engine stills and a campaign map drawn from this terrain. The map
  // uses the mission's own geometry (the camp, the three community nodes, the pass and the Chilean column's
  // camp and target). It states the mission, not its outcome: the July offensive is told by the act card.
  introStyle: 'cinema',
  intro: [
    {
      kicker: 'Sierra central · 1882',
      title: 'La Breña',
      text: 'Tras la caída de Lima, Cáceres organiza la resistencia en el valle del Mantaro. Las comunidades campesinas aportan guerrilleros, alimentos y conocimiento del terreno.',
      seconds: 9,
      source: 'docs/historia/campanas/brena.md',
      image: 'media/brena/cine-mantaro.webp',
      motion: 'push',
    },
    {
      kicker: 'Margen del Mantaro · 1882',
      title: 'Galgas y emboscadas',
      text: 'Galgas en los pasos, columnas móviles y las comunidades del Mantaro desgastan a las guarniciones chilenas del valle. Desde el nordeste, una columna chilena baja hacia el paso.',
      seconds: 10,
      source: 'docs/historia/campanas/brena.md',
      map: {
        // The valley from the camp to the Chilean column's camp in the north-east.
        view: { x: 48, z: 60, size: 168 },
        marks: [
          { x: brenaWorld(BRENA_CAMP).x, z: brenaWorld(BRENA_CAMP).z + 8, label: 'Valle del Mantaro', side: 'place' },
          {
            x: brenaWorld(BRENA_COMMUNITY_2).x,
            z: brenaWorld(BRENA_COMMUNITY_2).z + 7,
            label: 'Pucará',
            side: 'place',
          },
          {
            x: brenaWorld(BRENA_COMMUNITY_3).x - 4,
            z: brenaWorld(BRENA_COMMUNITY_3).z - 7,
            label: 'Marcavalle',
            side: 'place',
          },
          {
            x: brenaWorld(BRENA_CONCEPCION).x,
            z: brenaWorld(BRENA_CONCEPCION).z - 8,
            label: 'Concepción',
            side: 'place',
          },
          {
            x: brenaWorld(BRENA_CAMP).x - 6,
            z: brenaWorld(BRENA_CAMP).z - 6,
            label: 'Cáceres',
            side: 'player',
            delay: 0.6,
          },
          { x: brenaWorld(BRENA_ENEMY).x, z: brenaWorld(BRENA_ENEMY).z, label: 'Chile', side: 'enemy', delay: 1 },
        ],
        routes: [
          {
            side: 'player',
            label: 'Comunidades',
            dashed: true,
            points: [brenaWorld(BRENA_CAMP), brenaWorld(BRENA_COMMUNITY_1)],
            delay: 1.4,
          },
          {
            side: 'player',
            dashed: true,
            points: [brenaWorld(BRENA_CAMP), brenaWorld(BRENA_COMMUNITY_2), brenaWorld(BRENA_COMMUNITY_3)],
            delay: 1.8,
          },
          {
            side: 'enemy',
            label: 'Columna chilena',
            points: [brenaWorld(BRENA_ENEMY), brenaWorld(BRENA_PASS)],
            delay: 4,
          },
        ],
      },
    },
    {
      kicker: 'Tu mando',
      title: 'La red de la sierra',
      text: 'Cáceres manda la resistencia. Organiza la red de comunidades, embosca a la columna chilena en el paso y prepara la ofensiva contra las guarniciones del valle. Mantén con vida a tu jefe.',
      seconds: 11,
      source: 'docs/historia/campanas/brena.md',
      image: 'media/brena/cine-paso.webp',
      motion: 'pan-left',
    },
  ],
  allowedUnits: [
    UnitKind.WORKER,
    UnitKind.SOLDIER,
    UnitKind.RIFLEMAN,
    UnitKind.REPUBLICA_DEFENSOR,
    UnitKind.SNIPER,
    UnitKind.CAVALRY,
    UnitKind.HUSSAR,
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
    BuildingKind.FORTRESS,
    BuildingKind.WALL,
    BuildingKind.GATE,
    BuildingKind.TOWER,
    BuildingKind.MARKET,
  ],
  allowedTechs: ['irrigation_canal', 'rifle_drill', 'shock_cavalry', 'hunters', 'republica_puerto'],
  buildingNames: {
    [BuildingKind.FORTRESS]: 'Fortín',
    [BuildingKind.BARRACKS]: 'Cuartel',
  },
  // The Breña was fought by the Mantaro communities' guerrillas, not by the Arica garrison. The one
  // captured piece is scripted; there is no artillery workshop in the valley.
  unitNames: { [UnitKind.REPUBLICA_DEFENSOR]: 'Guerrillero de la Breña' },
  objectives: [
    {
      id: 'a1_comunidades',
      kind: 'network',
      buildingKind: BuildingKind.HOUSE,
      count: 3,
      nodes: [
        { dx: BRENA_COMMUNITY_1.x * 256, dz: BRENA_COMMUNITY_1.z * 256 },
        { dx: BRENA_COMMUNITY_2.x * 256, dz: BRENA_COMMUNITY_2.z * 256 },
        { dx: BRENA_COMMUNITY_3.x * 256, dz: BRENA_COMMUNITY_3.z * 256 },
      ],
      radius: 14,
      title: 'Organiza la red de comunidades del Mantaro',
    },
    {
      id: 'a2_galgas',
      kind: 'hold',
      pos: { dx: BRENA_PASS.x * 256, dz: BRENA_PASS.z * 256 },
      radius: 18,
      time: 45,
      minUnits: 5,
      hidden: true,
      requires: 'a1_comunidades',
      title: 'Embosca la columna chilena en el paso',
    },
    {
      id: 'a3_concepcion',
      kind: 'reach',
      pos: { dx: BRENA_CONCEPCION.x * 256, dz: BRENA_CONCEPCION.z * 256 },
      radius: 20,
      // The garrison holds the town: arriving is not taking it, the town must be cleared. A wider clear
      // radius stops a defender from stepping out and letting the objective count.
      clearEnemies: true,
      clearRadius: 28,
      hidden: true,
      requires: 'a2_galgas',
      title: 'Asalta la guarnición chilena de Concepción',
    },
    {
      id: 'a3_oroya',
      kind: 'hold',
      pos: { dx: BRENA_OROYA.x * 256, dz: BRENA_OROYA.z * 256 },
      radius: 18,
      time: 40,
      minUnits: 5,
      hidden: true,
      requires: 'a3_concepcion',
      title: 'Hostiga la retirada chilena hacia La Oroya',
    },
    {
      id: 'a3_caceres',
      kind: 'protect',
      entityTag: 'caceres',
      title: 'Mantén con vida a Andrés A. Cáceres',
    },
  ],
  triggers: [
    // The galgas are a prepared rockfall, not a 45 s wait: the first Chilean unit in the pass takes the hit.
    {
      id: 't_galgas',
      condition: { type: 'enemy_in_area', pos: { dx: BRENA_PASS.x * 256, dz: BRENA_PASS.z * 256 }, radius: 20 },
      effects: [
        { type: 'strike', pos: { dx: BRENA_PASS.x * 256, dz: BRENA_PASS.z * 256 }, radius: 20, damage: 60 },
        { type: 'dialogue', text: 'Las galgas caen sobre la columna chilena en el paso.' },
      ],
    },
    {
      id: 't_intro',
      condition: { type: 'time', seconds: 6 },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Cáceres',
          duration: 9,
          text: '—No podemos vencer a un ejército en campo abierto. Seamos el terreno: comunidades, pasos y galgas. Que Chile no pueda dormir en la sierra.',
        },
      ],
    },
    {
      id: 't_comunidades',
      condition: { type: 'objective', objectiveId: 'a1_comunidades', state: 'completed' },
      effects: [
        {
          type: 'act',
          kicker: 'Acto II · Las galgas',
          title: 'La emboscada',
          image: 'media/brena/intro-galgas.webp',
          text: 'La red de comunidades está en pie. Las columnas chilenas avanzan por los pasos; la resistencia prepara galgas y emboscadas.',
        },
        { type: 'objective', objectiveId: 'a2_galgas', state: 'activate', announce: true },
        {
          type: 'reinforce',
          owner: 0,
          units: [{ kind: UnitKind.REPUBLICA_DEFENSOR, count: 8 }],
          formation: 'open',
          pos: { dx: BRENA_CAMP.x * 256, dz: BRENA_CAMP.z * 256 },
          radius: 12,
        },
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.CHILE_INFANTE, count: 16 },
            { kind: UnitKind.CAVALRY, count: 4 },
          ],
          formation: 'open',
          tactic: { kind: 'flank', seconds: 25, standoff: 18, share: 0.35, reach: 26 },
          pos: { dx: BRENA_ENEMY.x * 256, dz: BRENA_ENEMY.z * 256 },
          radius: 14,
          target: { dx: BRENA_PASS.x * 256, dz: BRENA_PASS.z * 256 },
        },
      ],
    },
    {
      id: 't_acto3',
      condition: { type: 'objective', objectiveId: 'a2_galgas', state: 'completed' },
      effects: [
        {
          type: 'act',
          kicker: 'Acto III · 9 de julio de 1882',
          title: 'La ofensiva de julio',
          image: 'media/brena/intro-huamachuco.webp',
          text: 'Cáceres pasa a la ofensiva contra las guarniciones chilenas del valle: Marcavalle y Pucará son atacadas el 9 de julio, y la guarnición de Concepción, al norte, resiste hasta el día siguiente.',
        },
        { type: 'objective', objectiveId: 'a3_concepcion', state: 'activate', announce: true },
        {
          // The Concepción garrison: already in the town, it holds its ground instead of marching out.
          type: 'reinforce',
          owner: 1,
          units: [
            { kind: UnitKind.CHILE_INFANTE, count: 12 },
            { kind: UnitKind.RIFLEMAN, count: 4 },
          ],
          formation: 'open',
          tactic: { kind: 'hold_works' },
          pos: { dx: BRENA_CONCEPCION.x * 256, dz: BRENA_CONCEPCION.z * 256 },
          radius: 6,
          objective: 'position',
        },
      ],
    },
    {
      id: 't_concepcion',
      condition: { type: 'objective', objectiveId: 'a3_concepcion', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Cáceres',
          duration: 9,
          text: '—Concepción ha caído. Los chilenos evacúan el valle hacia La Oroya: que las montoneras no les den respiro.',
        },
        { type: 'objective', objectiveId: 'a3_oroya', state: 'activate', announce: true },
        {
          // The evacuating column marches north up the east bank, out of the valley.
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.CHILE_INFANTE, count: 12 },
            { kind: UnitKind.RIFLEMAN, count: 4 },
          ],
          formation: 'open',
          tactic: { kind: 'volley', seconds: 15, standoff: 14 },
          spawn: { dx: BRENA_HUANCAYO_ROAD.x * 256, dz: BRENA_HUANCAYO_ROAD.z * 256 },
          pos: { dx: BRENA_OROYA.x * 256, dz: BRENA_OROYA.z * 256 },
          radius: 8,
          target: { dx: BRENA_OROYA.x * 256, dz: BRENA_OROYA.z * 256 },
        },
      ],
    },
    {
      id: 't_oroya',
      condition: { type: 'objective', objectiveId: 'a3_oroya', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Cáceres',
          duration: 9,
          text: '—El valle del Mantaro vuelve a ser nuestro. No es el fin de la guerra: la sierra sigue en pie.',
        },
      ],
    },
  ],
};
