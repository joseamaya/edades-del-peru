import { Era, CivId, HistoricalPeriod, UnitKind, BuildingKind } from '../../../core/types';
import type { MissionDef } from '../../types';
import { CUSCO_COLONIAL } from '../../../model/defs/colonialLayout';
import { JUNTA_BATERIA, JUNTA_BATERIA_REAR, JUNTA_VIVERES_FRONT } from '../../../model/defs/juntaWorks';

// La Junta del Cusco: the Cusco cabildo, the Apacheta pass, Umachiri and the royalist base.
// A compressed transect, not a survey: the real campaign went Cusco → La Apacheta in the heights of Arequipa
// (November 1814, south-west of the Cusco) → retreat to the Puno altiplano → Umachiri (March 1815), which lies
// between the Cusco and the altiplano. The map strings the three fields on one road for play; the act cards
// say that months and a change of front separate them.
const JUNTA_CUSCO = CUSCO_COLONIAL.center;
// The Junta's base west of the city: the opening army and the cuartel start here.
const JUNTA_BASE = { x: 52, z: 96 } as const;
const JUNTA_APACHETA = { x: 140, z: 168 } as const;
const JUNTA_UMACHIRI = { x: 198, z: 214 } as const;
// The royalist columns enter on the roads and then occupy each point.
// Toward the royalist camp (south-east of both points), not behind the Junta's line.
const JUNTA_APACHETA_ENTRY = { dx: JUNTA_APACHETA.x + 28, dz: JUNTA_APACHETA.z + 24 } as const;
const JUNTA_UMACHIRI_ENTRY = { dx: JUNTA_UMACHIRI.x + 24, dz: JUNTA_UMACHIRI.z + 22 } as const;
const JUNTA_ENEMY = { x: 222, z: 238 } as const;
// The Junta's works (world metres, as objective points take them): the expedition ramada west of the city and
// Melgar's battery on the west bank of the Llalli, facing the ford (src/model/defs/juntaWorks.ts).
const VIVERES = { dx: JUNTA_VIVERES_FRONT.x, dz: JUNTA_VIVERES_FRONT.z } as const;
const BATERIA_REAR = { dx: JUNTA_BATERIA_REAR.x, dz: JUNTA_BATERIA_REAR.z } as const;
const BATERIA = { dx: JUNTA_BATERIA.x, dz: JUNTA_BATERIA.z } as const;
// Behind the battery, where the Junta's line holds while the royalist infantry crosses.
const LINE_HOLD = { dx: JUNTA_BATERIA.x - 7, dz: JUNTA_BATERIA.z } as const;
// The far bank of the ford, where the royalist infantry forms before crossing.
const LLALLI_FAR_BANK = { dx: 200, dz: 204 } as const;
// A work turn: the crew raising a work eats from the store while it stands at it.
const WORK_TURN = { consume: { resource: 'food' as const, perSecond: 1.5 } };

export const mJuntaCusco: MissionDef = {
  id: 'm_junta_cusco',
  commanders: ['pumacahua', 'melgar', 'ramirez_orozco'],
  title: 'La Junta del Cusco',
  subtitle: 'Cusco–Umachiri · 1814–1815',
  history:
    'En 1814 el Cusco se levanta contra la Real Audiencia: la junta de los hermanos Angulo nombra capitán general a José Angulo y jefe militar a Mateo García Pumacahua, y envía tres expediciones: a Huamanga, a Puno y La Paz, y a Arequipa.\n' +
    'La campaña se juega como la Junta la vivió: sostener el Cusco, ganar La Apacheta y resistir en Umachiri el tiempo suficiente para que los líderes no caigan todos. La historia terminó en derrota; el epílogo la cuenta.',
  victory:
    'La resistencia en Umachiri gana el tiempo que la Junta necesita para retirarse del campo. La historia documentada sigue su curso: la rebelión será derrotada, Pumacahua ejecutado en Sicuani y Melgar fusilado.',
  defeat:
    'La Junta se deshace en Umachiri. La represión realista alcanza a sus líderes y el Cusco vuelve al control virreinal.',
  outcome: 'retirada',
  period: HistoricalPeriod.INDEPENDENCE,
  periodNote: 'La misión se sitúa en 1814–1815',
  narrator: 'Junta del Cusco',
  playerCiv: CivId.PATRIOTAS,
  enemyCiv: CivId.REALISTAS,
  playerName: 'Junta del Cusco',
  enemyName: 'Realistas',
  region: 'high_andes',
  map: { seed: 1814, type: 'andes', size: 256 },
  layout: {
    labels: [
      { text: 'Cusco', x: JUNTA_CUSCO.x / 256, z: JUNTA_CUSCO.z / 256, kind: 'settlement' },
      { text: 'La Apacheta', x: JUNTA_APACHETA.x / 256, z: JUNTA_APACHETA.z / 256, kind: 'region' },
      { text: 'Umachiri', x: JUNTA_UMACHIRI.x / 256, z: JUNTA_UMACHIRI.z / 256, kind: 'region' },
      { text: 'Río Llalli', x: 178 / 256, z: 200 / 256, kind: 'water' },
      { text: 'Altiplano de Puno', x: 210 / 256, z: 240 / 256, kind: 'region' },
    ],
    base: { x: JUNTA_BASE.x / 256, z: JUNTA_BASE.z / 256 },
    opening: { x: 66 / 256, z: 80 / 256 },
    enemyBase: { x: JUNTA_ENEMY.x / 256, z: JUNTA_ENEMY.z / 256 },
    discoveries: [{ heritageId: 'cusco_cabildo_1814', initial: true }],
    // The Junta's camp at La Apacheta gives the pass a visual anchor and a documented military presence.
    decor: { model: 'patriotas_camp', at: 'player', dx: 72, dz: 70, yaw: 0.6, scale: 0.9 },
    terrain: {
      flats: [
        { name: 'Valle del Cusco', x: JUNTA_CUSCO.x / 256, z: JUNTA_CUSCO.z / 256, rx: 0.18, rz: 0.16 },
        { name: 'Paso de La Apacheta', x: JUNTA_APACHETA.x / 256, z: JUNTA_APACHETA.z / 256, rx: 0.12, rz: 0.1 },
        { name: 'Llano de Umachiri', x: JUNTA_UMACHIRI.x / 256, z: JUNTA_UMACHIRI.z / 256, rx: 0.16, rz: 0.12 },
      ],
    },
    site: {
      id: 'cusco_junta_site',
      y: 6,
      focus: { x: JUNTA_CUSCO.x / 256, z: JUNTA_CUSCO.z / 256 },
      // The city, and clear ground around the expedition ramada and the Llalli battery (no trees or nodes).
      keepout: [
        { x: JUNTA_CUSCO.x / 256, z: JUNTA_CUSCO.z / 256, rx: 0.1, rz: 0.11 },
        { x: JUNTA_VIVERES_FRONT.x / 256, z: JUNTA_VIVERES_FRONT.z / 256, rx: 0.05, rz: 0.05 },
        { x: JUNTA_BATERIA.x / 256, z: JUNTA_BATERIA.z / 256, rx: 0.06, rz: 0.07 },
      ],
      buildKeepout: [{ x: JUNTA_CUSCO.x / 256, z: JUNTA_CUSCO.z / 256, rx: 0.065, rz: 0.065 }],
    },
    roads: [
      {
        from: { dx: JUNTA_CUSCO.x, dz: JUNTA_CUSCO.z },
        to: { dx: JUNTA_APACHETA.x, dz: JUNTA_APACHETA.z },
        width: 3,
      },
      {
        from: { dx: JUNTA_APACHETA.x, dz: JUNTA_APACHETA.z },
        to: { dx: JUNTA_UMACHIRI.x, dz: JUNTA_UMACHIRI.z },
        width: 3,
      },
    ],
  },
  // The Cusco valley has molle and willow; La Apacheta and the Umachiri plain (~3900 m, suni/puna) are ichu
  // grassland without trees, and the pacay is a warm-valley fruit tree (Pulgar Vidal). The vegetation is not
  // zoned per area yet, so the whole map keeps a thin molle/willow cover and an ichu ground layer.
  mapOverrides: {
    vegetationKit: 'andes',
    vegetation: {
      density: 0.2,
      variants: { molle: 0.7, sauce: 0.3, pacay: 0, broad: 0, needle: 0 },
      groundCoverWeights: { grass: 0.4, ichu: 1.6 },
    },
  },
  atmosphere: { fogDensity: 0.001, sunWarmth: 1.0, skyTint: '#c9d3d5' },
  timeOfDay: 'morning',
  startingEra: Era.REPUBLIC,
  // 256 m / (2.4 m/s × 0.75) ≈ 2:22, the model-mission crossing band.
  unitSpeedScale: 0.75,
  // Below what the acts ask for: the expeditions' provisions and the battery's stone are gathered, not found.
  startingResources: { food: 150, wood: 600, silver: 800, stone: 40 },
  start: {
    enemyOpeningUnits: false,
    units: [
      { kind: UnitKind.WORKER, dx: 4, dz: 4, count: 5 },
      { kind: UnitKind.SOLDIER, dx: 8, dz: 0, count: 28 },
      // The Junta had a few hundred flintlock muskets for thousands of men (lances, slings, maces): no rifles.
      { kind: UnitKind.MUSKETEER, dx: 10, dz: 2, count: 6 },
      { kind: UnitKind.MUSKETEER, dx: 10, dz: -2, count: 4 },
      { kind: UnitKind.PATRIOTA_MONTONERA, dx: 14, dz: 0, count: 6 },
      { kind: UnitKind.ARTILLERY, dx: 6, dz: 8, count: 1, tag: 'artilleria_junta' },
      { kind: UnitKind.CAVALRY, dx: 6, dz: 0, count: 1, tag: 'pumacahua' },
      // Melgar was not in the Cusco in August 1814: he joined Pumacahua's column at Chuquibamba in November,
      // on the road to Arequipa, as auditor de guerra. He waits on that road, short of La Apacheta.
      { kind: UnitKind.MUSKETEER, dx: 56, dz: 62, count: 1, tag: 'melgar' },
    ],
  },
  mark: [{ tag: 'centro_realista', kind: BuildingKind.CENTER, owner: 1 }],
  // The royalist division is a scripted force: it keeps its centre and houses but no peasant economy,
  // and its offensive is the Apacheta/Umachiri waves.
  enemy: { active: true, difficulty: 'normal', aggression: 0.6, economy: false, attacks: false },
  tutorial: true,
  modelMission: true,
  // Played as a letterboxed film: two in-engine stills and a campaign map drawn from this terrain. The map
  // uses the mission's own geometry (the base, the Cabildo, the Apacheta and Umachiri holds and the royalist
  // entry points), so it shows the road the player will march. It does not tell the outcome: the act cards
  // and the epilogue do.
  introStyle: 'cinema',
  intro: [
    {
      kicker: 'Cusco · 3 de agosto de 1814',
      title: 'La Junta',
      text: 'En el Cusco chocan el cabildo, elegido según la Constitución de Cádiz, y la Real Audiencia. El 3 de agosto de 1814 los hermanos Angulo toman el gobierno y nombran capitán general a José Angulo. Días después se les une Mateo García Pumacahua, cacique de Chinchero, como jefe militar.',
      seconds: 17,
      source: 'docs/historia/campanas/junta_cusco.md',
      image: 'media/junta/cine-cusco.webp',
      motion: 'push',
    },
    {
      kicker: 'Expediciones · 1814–1815',
      title: 'Tres expediciones',
      text: 'La Junta envía expediciones a Huamanga, a Puno y La Paz, y a Arequipa. Desde el Alto Perú baja la división de Ramírez: tropa veterana y disciplinada frente a miles de hombres con pocos fusiles.',
      seconds: 12,
      source: 'docs/historia/campanas/junta_cusco.md',
      map: {
        // From the Junta's base in the north-west to the royalist camp in the south-east corner (z 238).
        view: { x: 36, z: 44, size: 200 },
        marks: [
          { x: JUNTA_CUSCO.x, z: JUNTA_CUSCO.z - 8, label: 'Cusco', side: 'place' },
          { x: JUNTA_APACHETA.x - 6, z: JUNTA_APACHETA.z - 8, label: 'La Apacheta', side: 'place' },
          { x: JUNTA_UMACHIRI.x - 10, z: JUNTA_UMACHIRI.z - 6, label: 'Umachiri', side: 'place' },
          { x: JUNTA_BASE.x, z: JUNTA_BASE.z + 8, label: 'Junta', side: 'player', delay: 0.6 },
          { x: JUNTA_ENEMY.x - 8, z: JUNTA_ENEMY.z - 2, label: 'Ramírez', side: 'enemy', delay: 1 },
        ],
        routes: [
          {
            side: 'player',
            label: 'Pumacahua',
            points: [
              { x: JUNTA_CUSCO.x, z: JUNTA_CUSCO.z },
              { x: JUNTA_APACHETA.x, z: JUNTA_APACHETA.z },
              { x: JUNTA_UMACHIRI.x, z: JUNTA_UMACHIRI.z },
            ],
            delay: 1.4,
            draw: 3.2,
          },
          {
            side: 'enemy',
            label: 'Picoaga y Moscoso',
            points: [
              { x: JUNTA_APACHETA_ENTRY.dx, z: JUNTA_APACHETA_ENTRY.dz },
              { x: JUNTA_APACHETA.x + 4, z: JUNTA_APACHETA.z + 4 },
            ],
            delay: 4.6,
          },
          {
            side: 'enemy',
            label: 'División de Ramírez',
            points: [
              { x: JUNTA_UMACHIRI_ENTRY.dx, z: JUNTA_UMACHIRI_ENTRY.dz },
              { x: JUNTA_UMACHIRI.x + 4, z: JUNTA_UMACHIRI.z + 4 },
            ],
            delay: 6.4,
          },
        ],
      },
    },
    {
      kicker: 'Tu mando',
      title: 'Reúne la Junta',
      text: 'Reúne la Junta en el Cabildo, levanta el cuartel y junta los víveres de las columnas. Pumacahua manda la columna: con pocos fusiles, cada hombre cuenta, y si él cae, la Junta se deshace.',
      seconds: 12,
      source: 'docs/historia/campanas/junta_cusco.md',
      image: 'media/junta/cine-apacheta.webp',
      motion: 'pan-right',
    },
  ],
  epilogueImage: 'media/junta/intro-epilogo.webp',
  allowedUnits: [
    UnitKind.WORKER,
    UnitKind.SOLDIER,
    UnitKind.MUSKETEER,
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
    BuildingKind.SMELTER,
    BuildingKind.REFINERY,
    BuildingKind.MARKET,
  ],
  // The few muskets are the Junta's scarce firearms; the trainable line is militia, muskets, montoneras,
  // cavalry and artillery.
  allowedTechs: ['shock_cavalry', 'siege_engines'],
  // Community levies with a few hundred muskets: no republic, no uniformed line (the model is the rebel outfit).
  unitNames: {
    [UnitKind.SOLDIER]: 'Miliciano',
    [UnitKind.CAVALRY]: 'Jinete',
    [UnitKind.PATRIOTA_MONTONERA]: 'Jinete de la Junta',
  },
  unitDescriptions: {
    [UnitKind.SOLDIER]:
      'Hombre de las comunidades del Cusco con lanza, honda y macana: la masa del ejército de la Junta.',
    [UnitKind.MUSKETEER]: 'Fusil de chispa: la Junta tenía entre 500 y 800 para miles de hombres.',
    [UnitKind.CAVALRY]: 'Jinete de las milicias de la Junta, con lanza y sable.',
    [UnitKind.PATRIOTA_MONTONERA]: 'Jinetes de las milicias y comunidades, con lanza: rápidos para hostigar.',
    [UnitKind.ARTILLERY]: 'Cañón de campaña de la Junta. Melgar dirigió su artillería en Umachiri.',
  },
  buildingNames: {
    [BuildingKind.CENTER]: 'Campamento',
    [BuildingKind.FORTRESS]: 'Fortín',
    [BuildingKind.BARRACKS]: 'Cuartel',
    [BuildingKind.FARM]: 'Andén',
  },
  objectives: [
    // --- Act I: the Junta and its expeditions ---
    {
      id: 'a1_cabildo',
      kind: 'inspect',
      heritageIds: ['cusco_cabildo_1814'],
      inspectRadius: 16,
      // The cabildo the colonial kit draws south of the plaza, not the cathedral proxy at the centre.
      pos: { dx: JUNTA_CUSCO.x, dz: JUNTA_CUSCO.z + 18.5 },
      radius: 20,
      title: 'Acto I · Reúne la Junta en el Cabildo del Cusco',
    },
    {
      id: 'a1_cuartel',
      kind: 'build',
      buildingKind: BuildingKind.BARRACKS,
      count: 1,
      hidden: true,
      requires: 'a1_cabildo',
      title: 'Acto I · Levanta el cuartel de la Junta',
    },
    {
      id: 'a1_viveres',
      kind: 'deliver',
      resource: 'food',
      count: 300,
      step: 50,
      heritageId: 'junta_viveres',
      pos: VIVERES,
      radius: 12,
      hidden: true,
      requires: 'a1_cuartel',
      title: 'Acto I · Lleva 300 de comida a la ramada de las expediciones',
    },
    {
      id: 'a1_expedicion',
      kind: 'hold',
      pos: VIVERES,
      radius: 10,
      unitKind: UnitKind.WORKER,
      time: 35,
      ...WORK_TURN,
      afterPhase: 'expedicion',
      hidden: true,
      requires: 'a1_viveres',
      title: 'Acto I · Arma las cargas de las columnas: mantén obreros en la ramada',
    },
    // --- Act II: La Apacheta ---
    {
      id: 'a2_apacheta',
      kind: 'reach',
      pos: { dx: JUNTA_APACHETA.x, dz: JUNTA_APACHETA.z },
      radius: 14,
      hidden: true,
      requires: 'a1_expedicion',
      title: 'Acto II · Avanza a La Apacheta',
    },
    {
      id: 'a2_batalla',
      kind: 'hold',
      pos: { dx: JUNTA_APACHETA.x, dz: JUNTA_APACHETA.z },
      radius: 18,
      time: 75,
      minUnits: 5,
      hidden: true,
      requires: 'a2_apacheta',
      title: 'Acto II · Sostén La Apacheta con la columna de Pumacahua',
    },
    // --- Act III: the battery on the Llalli ---
    {
      id: 'a3_piedra',
      kind: 'deliver',
      resource: 'stone',
      count: 300,
      step: 50,
      heritageId: 'junta_bateria',
      pos: BATERIA_REAR,
      radius: 12,
      hidden: true,
      requires: 'a2_batalla',
      title: 'Acto III · Lleva 300 de piedra a la batería del Llalli',
    },
    {
      id: 'a3_bateria',
      kind: 'hold',
      pos: BATERIA_REAR,
      radius: 10,
      unitKind: UnitKind.WORKER,
      time: 35,
      ...WORK_TURN,
      afterPhase: 'bateria',
      hidden: true,
      requires: 'a3_piedra',
      title: 'Acto III · Cava la batería de Melgar: mantén obreros en el parapeto',
    },
    // --- Act IV: Umachiri ---
    {
      id: 'a4_resistir',
      kind: 'hold',
      pos: LINE_HOLD,
      radius: 18,
      time: 105,
      minUnits: 4,
      hidden: true,
      requires: 'a3_bateria',
      title: 'Acto IV · Resiste en Umachiri: la Junta necesita tiempo para retirarse',
    },
    {
      id: 'a3_pumacahua',
      kind: 'protect',
      entityTag: 'pumacahua',
      title: 'Mantén con vida a Mateo Pumacahua',
    },
    {
      id: 'a3_melgar',
      kind: 'protect',
      entityTag: 'melgar',
      optional: true,
      hidden: true,
      title: 'Protege a Mariano Melgar',
      reward: 'Si cae, la misión sigue sin él',
    },
    {
      id: 'a3_artilleria',
      kind: 'protect',
      entityTag: 'artilleria_junta',
      optional: true,
      hidden: true,
      title: 'Conserva la artillería de la Junta',
      reward: 'Conservas tu cañón para la batalla',
    },
  ],
  triggers: [
    {
      id: 't_intro',
      condition: { type: 'time', seconds: 6 },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Pumacahua',
          duration: 9,
          text: '—El Cusco ha hablado. Reunámonos en el Cabildo y levantemos el cuartel: con pocos fusiles, pero con la sierra entera.',
        },
      ],
    },
    {
      id: 't_cabildo',
      condition: { type: 'objective', objectiveId: 'a1_cabildo', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Pumacahua',
          duration: 8,
          text: '—La Junta está formada y la Audiencia, presa. Organicemos el cuartel y preparemos las columnas antes de que Lima y el Alto Perú respondan.',
        },
        { type: 'objective', objectiveId: 'a1_cuartel', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_viveres',
      condition: { type: 'objective', objectiveId: 'a1_cuartel', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Pumacahua',
          duration: 8,
          text: '—El cuartel está en pie. Las columnas marchan lejos: llevad la comida a la ramada, que sin víveres no hay expedición.',
        },
        { type: 'objective', objectiveId: 'a1_viveres', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_expedicion',
      condition: { type: 'objective', objectiveId: 'a1_viveres', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Pumacahua',
          duration: 7,
          text: '—Los víveres están en la ramada. Que los obreros armen las cargas: la columna de Arequipa sale cuando estén listas.',
        },
        { type: 'objective', objectiveId: 'a1_expedicion', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_acto2',
      condition: { type: 'objective', objectiveId: 'a1_expedicion', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'expedicion' },
        {
          type: 'act',
          kicker: 'Acto II · 9–10 de noviembre de 1814',
          title: 'La Apacheta',
          image: 'media/junta/intro-apacheta.webp',
          text: 'La columna de Pumacahua marcha sobre Arequipa; en el camino se le une Mariano Melgar. En La Apacheta derrota a las fuerzas de Picoaga y del intendente Moscoso, que caen prisioneros. La ciudad se rinde, pero el ejército de Ramírez ya baja del Alto Perú.',
        },
        { type: 'objective', objectiveId: 'a2_apacheta', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_apacheta',
      condition: { type: 'objective', objectiveId: 'a2_apacheta', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Pumacahua',
          duration: 8,
          text: '—La Apacheta está a la vista. Picoaga y Moscoso salen de Arequipa a cerrarnos el paso: sostengan la posición.',
        },
        { type: 'objective', objectiveId: 'a2_batalla', state: 'activate', announce: true },
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 8 },
            { kind: UnitKind.MUSKETEER, count: 2 },
            { kind: UnitKind.REALISTA_DRAGON, count: 2 },
          ],
          formation: 'line',
          spawn: JUNTA_APACHETA_ENTRY,
          pos: { dx: JUNTA_APACHETA.x, dz: JUNTA_APACHETA.z },
          radius: 12,
          objective: 'position',
        },
      ],
    },
    {
      id: 't_acto3',
      condition: { type: 'objective', objectiveId: 'a2_batalla', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'bateria_obras' },
        {
          type: 'act',
          kicker: 'Acto III · Marzo de 1815',
          title: 'La batería del Llalli',
          image: 'media/junta/intro-bateria.webp',
          text: 'Meses después, ya en el altiplano de Puno, la división de Ramírez alcanza a la Junta junto al río Llalli, en el llano de Umachiri. Melgar dirige la artillería rebelde. En el juego, lleva piedra a la orilla y cava la batería frente al vado antes de que la infantería realista cruce.',
        },
        {
          type: 'dialogue',
          speaker: 'Mariano Melgar',
          duration: 8,
          text: '—Si cruzan por el vado, que lo hagan bajo nuestros cañones. Dadme piedra y brazos, y la batería estará lista.',
        },
        { type: 'objective', objectiveId: 'a3_piedra', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a3_melgar', state: 'activate' },
        { type: 'objective', objectiveId: 'a3_artilleria', state: 'activate' },
        { type: 'camera', pos: BATERIA, seconds: 2.5 },
      ],
    },
    {
      id: 't_bateria',
      condition: { type: 'objective', objectiveId: 'a3_piedra', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Mariano Melgar',
          duration: 7,
          text: '—La piedra está en la orilla. Que los obreros alcen el parapeto; los cañones irán detrás.',
        },
        { type: 'objective', objectiveId: 'a3_bateria', state: 'activate', announce: true },
      ],
    },
    {
      // Royalist skirmishers test the ford while the crew digs: a probe, not Ramírez's attack.
      id: 't_tanteo',
      condition: { type: 'objective', objectiveId: 'a3_bateria', state: 'activate' },
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 4 },
            { kind: UnitKind.MUSKETEER, count: 2 },
          ],
          formation: 'line',
          tactic: { kind: 'volley', seconds: 15, standoff: 14 },
          spawn: JUNTA_UMACHIRI_ENTRY,
          pos: BATERIA,
          target: BATERIA,
          radius: 6,
          // The small probe is not a general wave: keep the generic "¡Oleada enemiga!" toast out of it.
          objective: 'position',
        },
        {
          type: 'dialogue',
          speaker: 'Pumacahua',
          duration: 7,
          text: '—Tiradores realistas bajan al vado a tantear la orilla. ¡Que no toquen a los que cavan!',
        },
      ],
    },
    {
      id: 't_acto4',
      condition: { type: 'objective', objectiveId: 'a3_bateria', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'bateria' },
        {
          type: 'act',
          kicker: 'Acto IV · 11 de marzo de 1815',
          title: 'Umachiri',
          image: 'media/junta/intro-umachiri.webp',
          text: 'Por la mañana la infantería veterana de Ramírez cruza el Llalli bajo el fuego de la batería, con el agua al pecho, y carga. La línea de la Junta, con pocos fusiles, se rompe. En el juego, resiste el tiempo que los líderes necesitan para retirarse.',
        },
        {
          type: 'dialogue',
          speaker: 'Pumacahua',
          duration: 9,
          text: '—No podemos ganar el campo, pero podemos resistir. Que los líderes salgan con vida; el Cusco necesitará a alguien que recuerde.',
        },
        { type: 'objective', objectiveId: 'a4_resistir', state: 'activate', announce: true },
        {
          type: 'wave',
          owner: 1,
          units: [
            // Ramírez won with his veteran infantry crossing the Llalli and charging, not with horse or guns.
            { kind: UnitKind.SOLDIER, count: 16 },
            { kind: UnitKind.MUSKETEER, count: 6 },
            { kind: UnitKind.REALISTA_DRAGON, count: 2 },
          ],
          formation: 'line',
          tactic: { kind: 'volley', seconds: 15, standoff: 14 },
          spawn: JUNTA_UMACHIRI_ENTRY,
          pos: LLALLI_FAR_BANK,
          radius: 14,
          target: LINE_HOLD,
        },
      ],
    },
    {
      id: 't_final',
      condition: { type: 'objective', objectiveId: 'a4_resistir', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Pumacahua',
          duration: 8,
          text: '—Los líderes se retiran del campo. La Junta ha caído en Umachiri, pero el Cusco no olvidará que se levantó.',
        },
      ],
    },
  ],
};
