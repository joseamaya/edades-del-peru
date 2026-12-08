import { Era, CivId, HistoricalPeriod, UnitKind, BuildingKind } from '../../../core/types';
import { CALLAO_HEIGHTFIELD } from '../../../model/defs/callaoHeightmap';
import {
  REAL_FELIPE_BATTERY_A as WORKS_A,
  REAL_FELIPE_BATTERY_A_REAR,
  REAL_FELIPE_BATTERY_B as WORKS_B,
  REAL_FELIPE_BATTERY_B_REAR,
} from '../../../model/defs/realFelipeWorks';
import type { MissionDef } from '../../types';

// The Callao fortress and the patriot siege camp. Normalized coordinates over the 256 m map (+x east, +z south).
// Salom's headquarters were at Bellavista, east of the Callao on the road to Lima (Lima lies ~12 km east);
// west and south-west of the fort there is only the bay, the point and San Lorenzo. The camp, the batteries
// and the Lima road therefore sit east and south-east of the fortress.
const REAL_FELIPE = { x: 0.702, z: 0.38 } as const;
const REAL_FELIPE_CAMP = { x: 0.86, z: 0.7 } as const;
const REAL_FELIPE_BATTERY_A = { x: WORKS_A.x / 256, z: WORKS_A.z / 256 } as const;
const REAL_FELIPE_BATTERY_B = { x: WORKS_B.x / 256, z: WORKS_B.z / 256 } as const;
/** Behind each battery, away from the fortress: the stone is delivered here and the crew works. */
const REAR_A = { dx: REAL_FELIPE_BATTERY_A_REAR.x, dz: REAL_FELIPE_BATTERY_A_REAR.z } as const;
const REAR_B = { dx: REAL_FELIPE_BATTERY_B_REAR.x, dz: REAL_FELIPE_BATTERY_B_REAR.z } as const;
/** A work turn: the crew eats while it digs. */
const WORK_TURN = { consume: { resource: 'food', perSecond: 1.5 } } as const;
// The bay's east shore beside the fortress: the squadron blockades the port in front of the Real Felipe,
// not the Pacific shore 134 m away on the far side of the bay. Guarded by geographic-heightfields.
const REAL_FELIPE_BLOCKADE = { x: 0.613, z: 0.4 } as const;
const REAL_FELIPE_BAY = { x: 0.4, z: 0.34 } as const;

/** A normalized point in world metres, for the cinema map. */
const onMap = (p: { x: number; z: number }) => ({ x: p.x * 256, z: p.z * 256 });
const MAP_FORT = onMap(REAL_FELIPE);
const MAP_CAMP = onMap(REAL_FELIPE_CAMP);
const MAP_BATTERY_A = onMap(REAL_FELIPE_BATTERY_A);
const MAP_BATTERY_B = onMap(REAL_FELIPE_BATTERY_B);
const MAP_BLOCKADE = onMap(REAL_FELIPE_BLOCKADE);
const MAP_BAY = onMap(REAL_FELIPE_BAY);

export const mRealFelipe: MissionDef = {
  id: 'm_real_felipe',
  commanders: ['salom', 'rodil'],
  title: 'El último bastión',
  subtitle: 'Callao · 1824–1826',
  history:
    'En febrero de 1824 la guarnición del Callao se sublevó y entregó la plaza a los realistas. José Ramón Rodil asumió el mando del Real Felipe y, tras Ayacucho, se negó a acogerse a la capitulación. El general Bartolomé Salom sitió la fortaleza por tierra desde Bellavista, y la escuadra de Martin Guise, con buques chilenos y grancolombianos, la bloqueó por mar.\n' +
    'Miles de civiles se refugiaron en la fortaleza y la escasez de víveres provocó una crisis humanitaria. Rodil resistió hasta enero de 1826, cuando capituló y salió con honores: fue el último bastión español en el Perú.',
  victory:
    'El Real Felipe capitula en enero de 1826. Rodil sale con honores y la guerra de independencia termina en el Perú; la resistencia realista ya no tiene base en el país.',
  defeat:
    'El cerco se rompe y la guarnición de Rodil recibe socorro. El último bastión realista prolonga la guerra y la independencia queda en suspenso.',
  period: HistoricalPeriod.INDEPENDENCE,
  periodNote: 'Segundo sitio del Callao · 1824–1826',
  narrator: 'Sitio del Callao',
  playerCiv: CivId.PATRIOTAS,
  enemyCiv: CivId.REALISTAS,
  playerName: 'Ejército sitiador',
  enemyName: 'Guarnición del Real Felipe',
  region: 'central_coast',
  map: { seed: 1826, type: 'coast', size: 256 },
  layout: {
    labels: [
      { text: 'Mar del Sur', x: 0.12, z: 0.3, kind: 'water' },
      { text: 'Bahía del Callao', x: REAL_FELIPE_BAY.x, z: REAL_FELIPE_BAY.z, kind: 'water' },
      { text: 'Callao', x: REAL_FELIPE.x, z: REAL_FELIPE.z, kind: 'settlement' },
      { text: 'Real Felipe', x: REAL_FELIPE.x, z: REAL_FELIPE.z, kind: 'settlement' },
      { text: 'Bellavista', x: REAL_FELIPE_CAMP.x, z: REAL_FELIPE_CAMP.z, kind: 'settlement' },
      { text: 'Camino de Lima', x: 0.93, z: 0.56, kind: 'region' },
    ],
    base: REAL_FELIPE_CAMP,
    opening: { x: 0.8, z: 0.64 },
    enemyBase: REAL_FELIPE,
    discoveries: [],
    terrain: {
      flats: [
        { name: 'Bellavista', x: REAL_FELIPE_CAMP.x, z: REAL_FELIPE_CAMP.z, rx: 0.12, rz: 0.12 },
        { name: 'Real Felipe', x: REAL_FELIPE.x, z: REAL_FELIPE.z, rx: 0.12, rz: 0.1 },
        { name: 'Playas del Callao', x: 0.61, z: 0.41, rx: 0.07, rz: 0.07 },
      ],
    },
    site: {
      id: 'real_felipe_site',
      // The Arica battery GLB is not loaded: the mission draws a minimal bastioned trace instead.
      y: 4,
      heightField: CALLAO_HEIGHTFIELD,
      focus: REAL_FELIPE,
      keepout: [{ x: REAL_FELIPE.x, z: REAL_FELIPE.z, rx: 0.075, rz: 0.075 }],
      buildKeepout: [{ x: REAL_FELIPE.x, z: REAL_FELIPE.z, rx: 0.065, rz: 0.065 }],
    },
    roads: [
      {
        from: { dx: REAL_FELIPE_CAMP.x * 256, dz: REAL_FELIPE_CAMP.z * 256 },
        to: { dx: REAL_FELIPE.x * 256, dz: REAL_FELIPE.z * 256 },
        width: 3,
      },
      // The road to Lima leaves Bellavista eastward.
      {
        from: { dx: REAL_FELIPE_CAMP.x * 256, dz: REAL_FELIPE_CAMP.z * 256 },
        to: { dx: 252, dz: 150 },
        width: 3,
      },
    ],
  },
  atmosphere: { fogDensity: 0.0018, sunWarmth: 0.92, skyTint: '#d2d4ce' },
  // The dusk palette stays, but 0.28 puts the sun at ~11° and the walls shadow the whole courtyard;
  // 0.33 lifts it to ~28° so the paved patio reads warm instead of navy.
  timeOfDay: 'dusk',
  timeOfDayValue: 0.33,
  startingEra: Era.REPUBLIC,
  // 256 m / (2.4 m/s × 0.75) ≈ 2:22, the model-mission crossing band.
  unitSpeedScale: 0.75,
  // The siege is a hunger test: 800 food at 5/s under the two-minute capitulation hold leaves no idle margin, and the
  // stone of both batteries is quarried (the two deliveries outweigh the starting stock).
  startingResources: { food: 800, wood: 600, silver: 600, stone: 120 },
  start: {
    enemyOpeningUnits: false,
    buildings: [{ kind: BuildingKind.FORTRESS, dx: 6, dz: 8, tag: 'campamento_sitiador' }],
    units: [
      { kind: UnitKind.WORKER, dx: 4, dz: 4, count: 6 },
      { kind: UnitKind.SOLDIER, dx: 9, dz: 0, count: 16 },
      { kind: UnitKind.MUSKETEER, dx: 11, dz: 2, count: 4 },
      { kind: UnitKind.RIFLEMAN, dx: 8, dz: 0, count: 8 },
      { kind: UnitKind.PATRIOTA_MONTONERA, dx: 14, dz: 1, count: 4 },
      { kind: UnitKind.CAVALRY, dx: 14, dz: -2, count: 4 },
      { kind: UnitKind.ARTILLERY, dx: 6, dz: 8, count: 3 },
      { kind: UnitKind.RIFLEMAN, dx: 6, dz: 0, count: 1, tag: 'salom' },
    ],
  },
  mark: [{ tag: 'real_felipe', kind: BuildingKind.CENTER, owner: 1 }],
  // The fortress is a besieged garrison: it keeps its centre and houses but no peasant economy. Its
  // pressure is the authored sortie, the blockade and the capitulation clock.
  enemy: { active: true, difficulty: 'normal', aggression: 0.5, economy: false, attacks: false },
  tutorial: true,
  modelMission: true,
  epilogueImage: 'media/real-felipe/intro-epilogo.webp',
  // Played as a letterboxed film: two in-engine stills and a campaign map drawn from this terrain. The map
  // uses the mission's own geometry (the camp, the two battery nodes, the blockade shore and the sortie's
  // origin and target), so it shows the siege the player will tighten. The capitulation is not told here.
  introStyle: 'cinema',
  intro: [
    {
      kicker: 'Callao · después de Ayacucho',
      title: 'El último bastión',
      text: 'La capitulación de Ayacucho no termina la guerra. José Ramón Rodil, ya al mando del Real Felipe, se niega a acogerse a ella y mantiene la fortaleza con los últimos realistas.',
      seconds: 11,
      source: 'docs/historia/campanas/real_felipe.md',
      image: 'media/real-felipe/cine-bastion.webp',
      motion: 'push',
    },
    {
      kicker: 'Callao · 1824–1826',
      title: 'El cerco',
      text: 'Bartolomé Salom sitia la fortaleza por tierra desde Bellavista, y la escuadra de Guise la bloquea por mar. Miles de civiles se refugian dentro; la comida y el agua se vuelven el problema central.',
      seconds: 12,
      source: 'docs/historia/campanas/real_felipe.md',
      map: {
        // From the Bellavista camp (x 220, z 179) to the fortress on the bay (x 180, z 97).
        view: { x: 96, z: 56, size: 152 },
        marks: [
          { x: MAP_BAY.x, z: MAP_BAY.z, label: 'Bahía del Callao', side: 'place' },
          { x: MAP_FORT.x, z: MAP_FORT.z - 9, label: 'Real Felipe', side: 'enemy', delay: 0.4 },
          { x: MAP_CAMP.x, z: MAP_CAMP.z + 9, label: 'Salom', side: 'player', delay: 0.8 },
        ],
        routes: [
          {
            side: 'player',
            label: 'Baterías',
            points: [
              { x: MAP_CAMP.x - 4, z: MAP_CAMP.z - 4 },
              { x: MAP_BATTERY_A.x, z: MAP_BATTERY_A.z },
              { x: MAP_BATTERY_B.x, z: MAP_BATTERY_B.z },
            ],
            delay: 1.4,
            draw: 2.8,
          },
          {
            side: 'player',
            label: 'Bloqueo',
            dashed: true,
            points: [
              { x: MAP_BATTERY_B.x, z: MAP_BATTERY_B.z },
              { x: MAP_FORT.x - 4, z: MAP_FORT.z + 26 },
              { x: MAP_BLOCKADE.x, z: MAP_BLOCKADE.z },
            ],
            delay: 4.4,
          },
          {
            side: 'enemy',
            label: 'Salidas',
            points: [
              { x: MAP_FORT.x + 2, z: MAP_FORT.z + 8 },
              { x: MAP_BATTERY_B.x - 12, z: MAP_BATTERY_B.z + 12 },
              { x: MAP_CAMP.x - 10, z: MAP_CAMP.z - 2 },
            ],
            delay: 6.4,
            draw: 2.8,
          },
        ],
      },
    },
    {
      kicker: 'Tu mando',
      title: 'Estrecha el cerco',
      text: 'Salom manda el sitio. Levanta dos baterías en los accesos y cubre la playa para que la escuadra mantenga el bloqueo: Rodil no se rendirá por palabras, y cada bote con víveres que entra alarga el sitio meses.',
      seconds: 13,
      source: 'docs/historia/campanas/real_felipe.md',
      image: 'media/real-felipe/cine-baterias.webp',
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
    UnitKind.ARTILLERY,
    UnitKind.SCOUT,
    UnitKind.MISSIONARY,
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
    BuildingKind.TOWER,
    BuildingKind.MARKET,
  ],
  allowedTechs: [
    'irrigation_canal',
    'rifle_drill',
    'shock_cavalry',
    'siege_engines',
    'evangelization',
    'patriota_sierra',
  ],
  buildingNames: {
    [BuildingKind.FORTRESS]: 'Fortín',
    [BuildingKind.BARRACKS]: 'Cuartel',
  },
  objectives: [
    // --- Act I: the Bellavista battery ---
    {
      id: 'a1_piedra',
      kind: 'deliver',
      resource: 'stone',
      count: 400,
      step: 50,
      heritageId: 'bellavista_bateria',
      pos: REAR_A,
      radius: 12,
      title: 'Acto I · Lleva 400 de piedra a la batería de Bellavista',
    },
    {
      id: 'a1_bateria',
      kind: 'hold',
      pos: REAR_A,
      radius: 10,
      unitKind: UnitKind.WORKER,
      time: 35,
      ...WORK_TURN,
      afterPhase: 'bateria_a',
      hidden: true,
      requires: 'a1_piedra',
      title: 'Acto I · Levanta la batería: mantén obreros en la obra',
    },
    // --- Act II: the blockade ---
    {
      id: 'a2_bloqueo',
      kind: 'hold',
      pos: { dx: REAL_FELIPE_BLOCKADE.x * 256, dz: REAL_FELIPE_BLOCKADE.z * 256 },
      radius: 16,
      time: 60,
      minUnits: 2,
      unitKind: UnitKind.ARTILLERY,
      hidden: true,
      requires: 'a1_bateria',
      // The blockade itself was naval (Guise, Blanco Encalada, Illingworth): the land guns cover the beach.
      title: 'Acto II · Cubre la playa con la artillería para que la escuadra mantenga el bloqueo',
    },
    // --- Act III: the advanced battery under the sorties ---
    {
      id: 'a3_piedra',
      kind: 'deliver',
      resource: 'stone',
      count: 400,
      step: 50,
      heritageId: 'callao_bateria_avanzada',
      pos: REAR_B,
      radius: 12,
      hidden: true,
      requires: 'a2_bloqueo',
      title: 'Acto III · Lleva 400 de piedra a la batería avanzada',
    },
    {
      id: 'a3_bateria',
      kind: 'hold',
      pos: REAR_B,
      radius: 10,
      unitKind: UnitKind.WORKER,
      time: 35,
      ...WORK_TURN,
      afterPhase: 'bateria_b',
      hidden: true,
      requires: 'a3_piedra',
      title: 'Acto III · Levanta la batería avanzada bajo las salidas de Rodil',
    },
    // --- Act IV: the capitulation ---
    {
      id: 'a4_capitulacion',
      kind: 'hold',
      pos: { dx: REAL_FELIPE.x * 256, dz: REAL_FELIPE.z * 256 },
      radius: 20,
      time: 120,
      minUnits: 8,
      consume: { resource: 'food', perSecond: 5 },
      hidden: true,
      requires: 'a3_bateria',
      title: 'Acto IV · Fuerza la capitulación del Real Felipe',
    },
    {
      id: 'a4_salom',
      kind: 'protect',
      entityTag: 'salom',
      title: 'Mantén con vida a Bartolomé Salom',
    },
  ],
  triggers: [
    {
      id: 't_acto_i',
      condition: { type: 'time', seconds: 12 },
      effects: [
        {
          type: 'act',
          kicker: 'Acto I · Diciembre de 1824',
          title: 'La batería de Bellavista',
          image: 'media/real-felipe/intro-obras.webp',
          text: 'Rodil no acepta la capitulación de Ayacucho. Salom acampa en Bellavista y abre la primera batería frente al Real Felipe: lleva la piedra a la obra y levántala.',
        },
      ],
    },
    {
      id: 't_intro',
      condition: { type: 'time', seconds: 18 },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Salom',
          duration: 9,
          text: '—Rodil no va a rendirse por palabras. Cerremos el puerto, levantemos baterías y que el hambre decida lo que la pólvora no decidió en Ayacucho.',
        },
      ],
    },
    {
      id: 't_bateria_a',
      condition: { type: 'objective', objectiveId: 'a1_piedra', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Salom',
          duration: 7,
          text: '—La piedra está en la obra. Que los obreros levanten los parapetos y emplacen los cañones.',
        },
        { type: 'objective', objectiveId: 'a1_bateria', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_acto2',
      condition: { type: 'objective', objectiveId: 'a1_bateria', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'bateria_a' },
        {
          type: 'act',
          kicker: 'Acto II · 1825',
          title: 'El bloqueo',
          image: 'media/real-felipe/intro-baterias.webp',
          text: 'La batería de Bellavista apunta a la fortaleza. La escuadra de Guise cierra el puerto por mar: cubre la playa con la artillería para que ningún bote con víveres llegue al Real Felipe.',
        },
        { type: 'objective', objectiveId: 'a2_bloqueo', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_acto3',
      condition: { type: 'objective', objectiveId: 'a2_bloqueo', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'bateria_b_obras' },
        {
          type: 'act',
          kicker: 'Acto III · 1825',
          title: 'Las salidas',
          image: 'media/real-felipe/intro-salidas.webp',
          text: 'El bloqueo cierra el puerto. Dentro del Real Felipe se refugian miles de civiles y el hambre crece; Rodil intenta salidas para romper el cerco. Estrecha el cerco con una batería más cerca de la plaza.',
        },
        { type: 'objective', objectiveId: 'a3_piedra', state: 'activate', announce: true },
        { type: 'camera', pos: REAR_B, seconds: 2.5 },
      ],
    },
    {
      id: 't_bateria_b',
      condition: { type: 'objective', objectiveId: 'a3_piedra', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Salom',
          duration: 7,
          text: '—La piedra está en la batería avanzada. Que los obreros trabajen; la infantería, delante de ellos.',
        },
        { type: 'objective', objectiveId: 'a3_bateria', state: 'activate', announce: true },
      ],
    },
    {
      // Two sorties while the advanced battery goes up: the first leaves when the work starts, the second
      // 30 s later.
      id: 't_salidas_oleadas',
      condition: { type: 'objective', objectiveId: 'a3_bateria', state: 'activate' },
      repeat: true,
      cooldown: 30,
      maxFires: 2,
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 5 },
            { kind: UnitKind.REALISTA_DRAGON, count: 1 },
            { kind: UnitKind.RIFLEMAN, count: 2 },
          ],
          formation: 'line',
          tactic: { kind: 'volley', seconds: 15, standoff: 14 },
          pos: { dx: REAL_FELIPE.x * 256, dz: REAL_FELIPE.z * 256 },
          radius: 10,
          target: REAR_B,
        },
        { type: 'dialogue', text: 'Una salida de Rodil baja de la fortaleza contra la batería avanzada.' },
      ],
    },
    {
      id: 't_acto4',
      condition: { type: 'objective', objectiveId: 'a3_bateria', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'bateria_b' },
        {
          type: 'act',
          kicker: 'Acto IV · Enero de 1826',
          title: 'La capitulación',
          image: 'media/real-felipe/intro-capitulacion.webp',
          text: 'Las salidas fracasan y los víveres se agotan. Las dos baterías baten la plaza; Rodil sostiene el Real Felipe con lo que le queda de guarnición. La capitulación es cuestión de días, pero hay que forzarla.',
        },
        { type: 'objective', objectiveId: 'a4_capitulacion', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_capitulacion',
      condition: { type: 'objective', objectiveId: 'a4_capitulacion', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Salom',
          duration: 9,
          text: '—Rodil acepta capitular y sale con honores y dos banderas: el último bastión español en el Perú deja de existir. La independencia no se selló solo en Ayacucho; también se sostuvo aquí, con un sitio largo y sin gloria.',
        },
      ],
    },
  ],
};
