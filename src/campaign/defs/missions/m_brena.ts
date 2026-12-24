import { Era, CivId, HistoricalPeriod, UnitKind, BuildingKind } from '../../../core/types';
import { highValleyVegetation } from '../../../model/defs/profiles';
import { MANTARO_HEIGHTFIELD } from '../../../model/defs/mantaroHeightmap';
import type { MissionDef } from '../../types';
import { BRENA_ACOPIO_FRONT, BRENA_GALGAS_REAR } from '../../../model/defs/brenaWorks';

// La Breña: the Mantaro communities, the ambush pass and the July 1882 offensive on the Chilean garrisons of
// the valley. Huamachuco (La Libertad, 1883) is ~540 km north and is told in the epilogue, not placed here.
// North to south the east bank runs Concepción, Huancayo, Pucará, Marcavalle. The three network nodes are
// communities that rose in 1882: Sicaya and Chupaca on the west bank, and Comas in the heights north-east of
// Concepción, behind the Chilean garrison. Pucará and Marcavalle were Chilean outposts on the road south of
// Huancayo, on the east bank, and are only labelled.
const BRENA_CAMP = { x: 0.35, z: 0.63 } as const;
const BRENA_ENEMY = { x: 0.772, z: 0.37 } as const;
const BRENA_COMMUNITY_1 = { x: 0.28, z: 0.46 } as const;
const BRENA_COMMUNITY_2 = { x: 0.46, z: 0.54 } as const;
const BRENA_COMMUNITY_3 = { x: 0.86, z: 0.17 } as const;
// The west-bank road down from Jauja: the requisition party comes this way, without crossing the pass.
const BRENA_JAUJA_ROAD = { x: 0.3, z: 0.06 } as const;
const BRENA_PASS = { x: 0.6, z: 0.55 } as const;
// Concepción, the Chilean garrison town attacked on 9–10 July 1882, 26 m west of the Chilean camp (at
// 0.702 the two overlapped and the objective contained the enemy base). East bank of the Mantaro.
const BRENA_CONCEPCION = { x: 0.6, z: 0.37 } as const;
const BRENA_AYACUCHO = { x: 0.28, z: 0.78 } as const;
// The road north out of the valley, toward Jauja and La Oroya: where the evacuating column is harassed.
const BRENA_OROYA = { x: 0.64, z: 0.2 } as const;
// On the east bank, south of Concepción.
const BRENA_HUANCAYO = { x: 0.7, z: 0.55 } as const;
// The outpost Cáceres attacked on 9 July: the evacuating column starts its march here, about 60 m south of the
// communities' depot, so the player sees it coming and can cover the crew or send it north (the way back to the camp crosses the column's road).
const BRENA_PUCARA = { x: 0.7, z: 0.72 } as const;
/** An anchor (0..1) as a world point on the 256 m map. */
const brenaWorld = (a: { x: number; z: number }) => ({ x: a.x * 256, z: a.z * 256 });
const brenaWorldOffset = (a: { x: number; z: number }) => ({ dx: a.x * 256, dz: a.z * 256 });
// Behind the galgas (Act II) and in front of the communities' depot (Act IV): deliveries and work turns.
const GALGAS = { dx: BRENA_GALGAS_REAR.x, dz: BRENA_GALGAS_REAR.z };
const ACOPIO = { dx: BRENA_ACOPIO_FRONT.x, dz: BRENA_ACOPIO_FRONT.z };
// A work turn feeds the crew: 1.5 food/s, like the other four-act missions.
const WORK_TURN = { consume: { resource: 'food', perSecond: 1.5 } } as const;

export const mBrena: MissionDef = {
  id: 'm_brena',
  commanders: ['caceres'],
  title: 'El brujo de los Andes',
  subtitle: 'Valle del Mantaro · 1882',
  history:
    'Tras la caída de Lima (1881), Andrés A. Cáceres sostiene la resistencia en la sierra central. La campaña de la Breña combina guerrillas, comunidades campesinas, emboscadas y galgas contra las columnas chilenas que ocupan el valle del Mantaro.\n' +
    'En julio de 1882 Cáceres lanza su ofensiva: el 9 de julio ataca Marcavalle y Pucará, y entre el 9 y el 10 la columna de Juan Gastó y los guerrilleros de Comas toman Concepción. La división chilena, que ya preparaba su retirada, evacúa el valle hostigada. Un año después la campaña terminará en Huamachuco, en el norte.',
  victory:
    'Diezmada por el tifus y las guerrillas, la división chilena ya preparaba su retirada; la ofensiva de julio de 1882 la convierte en una evacuación hostigada del valle del Mantaro. Un año después, perseguido por las divisiones de Lynch, Cáceres se retira al norte para unirse a Recavarren y golpear a la división de Alejandro Gorostiaga, que sostiene a Miguel Iglesias; en Huamachuco (10 de julio de 1883) Gorostiaga derrota a Cáceres, que escapa a Ayacucho. Tras la batalla, Gorostiaga hace fusilar a prisioneros y heridos, entre ellos el coronel Leoncio Prado. El Tratado de Ancón cierra la guerra en octubre, y Cáceres tardará meses en aceptarlo.',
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
      { text: 'Sicaya', x: BRENA_COMMUNITY_1.x, z: BRENA_COMMUNITY_1.z, kind: 'region' },
      { text: 'Chupaca', x: BRENA_COMMUNITY_2.x, z: BRENA_COMMUNITY_2.z, kind: 'region' },
      { text: 'Comas', x: BRENA_COMMUNITY_3.x, z: BRENA_COMMUNITY_3.z, kind: 'region' },
      { text: 'Huancayo', x: BRENA_HUANCAYO.x, z: BRENA_HUANCAYO.z, kind: 'region' },
      { text: 'Pucará', x: BRENA_PUCARA.x, z: BRENA_PUCARA.z, kind: 'region' },
      { text: 'Marcavalle', x: 0.68, z: 0.86, kind: 'region' },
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
        { name: 'Alturas de Comas', x: BRENA_COMMUNITY_3.x, z: BRENA_COMMUNITY_3.z, rx: 0.12, rz: 0.1 },
        { name: 'Concepción', x: BRENA_CONCEPCION.x, z: BRENA_CONCEPCION.z, rx: 0.12, rz: 0.1 },
      ],
    },
    site: {
      id: 'brena_site',
      y: 5,
      heightField: MANTARO_HEIGHTFIELD,
      focus: BRENA_CONCEPCION,
      keepout: [
        { x: BRENA_CONCEPCION.x, z: BRENA_CONCEPCION.z, rx: 0.075, rz: 0.075 },
        // No grove grows over the galgas' slope or the depot, so both read from the pass and the road.
        { x: 158 / 256, z: 150 / 256, rx: 0.07, rz: 0.06 },
        { x: 164 / 256, z: 116 / 256, rx: 0.06, rz: 0.05 },
      ],
      buildKeepout: [
        { x: BRENA_CONCEPCION.x, z: BRENA_CONCEPCION.z, rx: 0.065, rz: 0.065 },
        // The galgas above the pass and the communities' depot south of Concepción (`brenaWorks.ts`).
        { x: 158 / 256, z: 150 / 256, rx: 0.035, rz: 0.03 },
        { x: 164 / 256, z: 116 / 256, rx: 0.045, rz: 0.035 },
      ],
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
  // The galgas are quarried: the stone delivery outweighs the starting stone. The communities feed the depot.
  startingResources: { food: 700, wood: 900, silver: 1000, stone: 150 },
  start: {
    enemyOpeningUnits: false,
    units: [
      { kind: UnitKind.WORKER, dx: 4, dz: 4, count: 6 },
      { kind: UnitKind.REPUBLICA_DEFENSOR, dx: 8, dz: 0, count: 16 },
      { kind: UnitKind.RIFLEMAN, dx: 10, dz: 2, count: 8 },
      // The Ejército del Centro had very little horse: an escort. The rest are the communities' rejoneros.
      { kind: UnitKind.CAVALRY, dx: 12, dz: -2, count: 3 },
      { kind: UnitKind.SOLDIER, dx: 14, dz: 0, count: 7 },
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
      text: 'Tras la caída de Lima, Cáceres sostiene la guerra en la sierra central. En 1882 las comunidades del Mantaro se alzan contra las requisas chilenas y se suman a su ejército.',
      seconds: 11,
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
        view: { x: 48, z: 28, size: 196 },
        marks: [
          { x: brenaWorld(BRENA_CAMP).x, z: brenaWorld(BRENA_CAMP).z + 8, label: 'Valle del Mantaro', side: 'place' },
          {
            x: brenaWorld(BRENA_COMMUNITY_2).x,
            z: brenaWorld(BRENA_COMMUNITY_2).z + 7,
            label: 'Chupaca',
            side: 'place',
          },
          {
            x: brenaWorld(BRENA_COMMUNITY_3).x - 4,
            z: brenaWorld(BRENA_COMMUNITY_3).z - 7,
            label: 'Comas',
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
            points: [
              brenaWorld(BRENA_CAMP),
              brenaWorld(BRENA_COMMUNITY_2),
              brenaWorld(BRENA_PASS),
              brenaWorld(BRENA_COMMUNITY_3),
            ],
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
      text: 'Cáceres manda la resistencia. Suma a la red a las comunidades alzadas, embosca a la columna chilena en el paso y prepara la ofensiva contra las guarniciones del valle. Mantén con vida a tu jefe.',
      seconds: 12,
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
    BuildingKind.TOWER,
  ],
  allowedTechs: ['rifle_drill', 'shock_cavalry', 'hunters'],
  buildingNames: {
    [BuildingKind.CENTER]: 'Cuartel general',
    [BuildingKind.FORTRESS]: 'Fortín',
    [BuildingKind.BARRACKS]: 'Cuartel',
    [BuildingKind.TOWER]: 'Vigía',
  },
  // Two forces fought the Breña: Cáceres's regular battalions, with rifles, and the Mantaro communities'
  // guerrillas, with rejón and sling. The one mountain gun is scripted; there is no workshop in the valley.
  unitNames: {
    [UnitKind.REPUBLICA_DEFENSOR]: 'Infante del Ejército del Centro',
    [UnitKind.SOLDIER]: 'Rejonero',
    [UnitKind.ARTILLERY]: 'Cañón de montaña',
  },
  unitDescriptions: {
    [UnitKind.REPUBLICA_DEFENSOR]:
      'Soldado de los batallones de Cáceres —Tarapacá, Zepita, Junín—, con fusil de retrocarga.',
    [UnitKind.SOLDIER]:
      'Comunero del Mantaro con rejón, la lanza de las guerrillas; carga cuando el enemigo se desordena.',
    [UnitKind.ARTILLERY]: 'Pieza de montaña del Ejército del Centro, llevada a lomo de mula.',
  },
  commanderNotes: {
    caceres:
      'Mandó en persona en Marcavalle y Pucará; Concepción la tomaron Gastó y los guerrilleros de Comas. No lo lleves al asalto: si cae, la misión se pierde.',
  },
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
      title: 'Acto I · Suma a la red a las comunidades alzadas del Mantaro',
    },
    {
      id: 'a2_piedra',
      kind: 'deliver',
      resource: 'stone',
      count: 200,
      step: 50,
      heritageId: 'brena_galgas',
      pos: GALGAS,
      radius: 9,
      hidden: true,
      requires: 'a1_comunidades',
      title: 'Acto II · Lleva 200 de piedra a las galgas sobre el paso',
    },
    {
      id: 'a2_obra',
      kind: 'hold',
      pos: GALGAS,
      radius: 8,
      unitKind: UnitKind.WORKER,
      time: 35,
      ...WORK_TURN,
      afterPhase: 'galgas',
      hidden: true,
      requires: 'a2_piedra',
      title: 'Acto II · Amontona las galgas: mantén obreros en la obra',
    },
    {
      id: 'a2_galgas',
      kind: 'hold',
      pos: { dx: BRENA_PASS.x * 256, dz: BRENA_PASS.z * 256 },
      radius: 18,
      time: 45,
      minUnits: 5,
      hidden: true,
      requires: 'a2_obra',
      title: 'Acto II · Embosca la columna chilena en el paso',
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
      title: 'Acto III · Asalta la guarnición chilena de Concepción',
    },
    {
      id: 'a4_viveres',
      kind: 'deliver',
      resource: 'food',
      count: 400,
      step: 50,
      heritageId: 'brena_acopio',
      pos: ACOPIO,
      radius: 9,
      hidden: true,
      requires: 'a3_concepcion',
      title: 'Acto IV · Lleva 400 de comida al acopio de las comunidades',
    },
    {
      id: 'a4_acopio',
      kind: 'hold',
      pos: ACOPIO,
      radius: 8,
      unitKind: UnitKind.WORKER,
      time: 35,
      ...WORK_TURN,
      afterPhase: 'acopio',
      hidden: true,
      requires: 'a4_viveres',
      title: 'Acto IV · Arma las cargas de las montoneras: mantén obreros en el acopio',
    },
    {
      id: 'a4_oroya',
      kind: 'hold',
      pos: { dx: BRENA_OROYA.x * 256, dz: BRENA_OROYA.z * 256 },
      radius: 18,
      time: 40,
      minUnits: 5,
      hidden: true,
      requires: 'a4_acopio',
      title: 'Acto IV · Hostiga la retirada chilena hacia La Oroya',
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
    // The column only marches once the galgas stand (`t_galgas_listas`), and the trap is armed by the works:
    // the requisition party that opens Act II cannot spring it if it strays to the ford.
    {
      id: 't_galgas',
      requiresAll: ['a2_obra'],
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
          text: '—Todavía no podemos buscarlos en campo abierto. Seamos el terreno: comunidades, pasos y galgas. Que Chile no pueda dormir en la sierra.',
        },
      ],
    },
    {
      id: 't_comunidades',
      condition: { type: 'objective', objectiveId: 'a1_comunidades', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'galgas_obras' },
        {
          type: 'act',
          kicker: 'Acto II · Las galgas',
          title: 'La emboscada',
          image: 'media/brena/intro-galgas.webp',
          text: 'La red de comunidades está en pie. Una columna chilena saldrá de Concepción hacia el paso: lleva piedra a la ladera y que los comuneros amontonen las galgas antes de que llegue.',
        },
        { type: 'objective', objectiveId: 'a2_piedra', state: 'activate', announce: true },
        {
          type: 'reinforce',
          owner: 0,
          units: [{ kind: UnitKind.REPUBLICA_DEFENSOR, count: 8 }],
          formation: 'open',
          pos: { dx: BRENA_CAMP.x * 256, dz: BRENA_CAMP.z * 256 },
          radius: 12,
        },
        { type: 'camera', pos: GALGAS, seconds: 2.5 },
        {
          type: 'dialogue',
          duration: 8,
          text: 'Una partida chilena de requisa baja por la margen oeste hacia Sicaya: viene por el ganado y el grano de la comunidad.',
        },
        {
          // The requisitions are what raised the valley: a foraging party falls on Sicaya while the stone
          // is quarried. It keeps to the west bank, so it never walks under the galgas.
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.CHILE_INFANTE, count: 8 },
            { kind: UnitKind.CAVALRY, count: 2 },
          ],
          formation: 'open',
          pos: brenaWorldOffset(BRENA_JAUJA_ROAD),
          radius: 8,
          target: brenaWorldOffset(BRENA_COMMUNITY_1),
        },
      ],
    },
    {
      id: 't_piedra',
      condition: { type: 'objective', objectiveId: 'a2_piedra', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Cáceres',
          duration: 7,
          text: '—La piedra está en la ladera. Que los comuneros la amontonen tras el parapeto, sin que se vea desde el camino.',
        },
        { type: 'objective', objectiveId: 'a2_obra', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_galgas_listas',
      condition: { type: 'objective', objectiveId: 'a2_obra', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'galgas' },
        {
          type: 'dialogue',
          speaker: 'Cáceres',
          duration: 8,
          text: '—Las galgas están listas y la columna ya viene. Todos al paso: nadie dispara hasta que caigan las piedras.',
        },
        { type: 'objective', objectiveId: 'a2_galgas', state: 'activate', announce: true },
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
          text: 'Cáceres ataca Marcavalle y Pucará el 9 de julio. Al norte, la columna de Juan Gastó y los guerrilleros de Comas de Ambrosio Salazar cercan a la guarnición de Concepción, que resiste hasta el día siguiente.',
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
        { type: 'site_phase', phase: 'acopio_obras' },
        {
          type: 'act',
          kicker: 'Acto IV · 10 de julio de 1882',
          title: 'El acopio',
          image: 'media/brena/intro-acopio.webp',
          text: 'Concepción ha caído y la división de Del Canto apura su retirada hacia La Oroya. Las comunidades traen sus víveres: llévalos al acopio, arma las cargas y que las montoneras no les den respiro.',
        },
        { type: 'objective', objectiveId: 'a4_viveres', state: 'activate', announce: true },
        { type: 'camera', pos: ACOPIO, seconds: 2.5 },
      ],
    },
    {
      id: 't_viveres',
      condition: { type: 'objective', objectiveId: 'a4_viveres', state: 'completed' },
      effects: [{ type: 'objective', objectiveId: 'a4_acopio', state: 'activate', announce: true }],
    },
    {
      id: 't_acopio',
      condition: { type: 'objective', objectiveId: 'a4_acopio', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'acopio' },
        {
          type: 'dialogue',
          speaker: 'Cáceres',
          duration: 9,
          text: '—Las cargas están listas. Los chilenos suben desde Pucará por la margen este y pasarán junto al acopio. Que los comuneros se retiren al norte, más allá de Concepción; nosotros, a La Oroya, sin darles respiro.',
        },
        { type: 'objective', objectiveId: 'a4_oroya', state: 'activate', announce: true },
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
          spawn: { dx: BRENA_PUCARA.x * 256, dz: BRENA_PUCARA.z * 256 },
          pos: { dx: BRENA_OROYA.x * 256, dz: BRENA_OROYA.z * 256 },
          radius: 8,
          target: { dx: BRENA_OROYA.x * 256, dz: BRENA_OROYA.z * 256 },
        },
      ],
    },
    {
      id: 't_oroya',
      condition: { type: 'objective', objectiveId: 'a4_oroya', state: 'completed' },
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
