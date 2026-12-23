import { Era, CivId, HistoricalPeriod, UnitKind, BuildingKind } from '../../../core/types';
import { MIRAFLORES_HEIGHTFIELD } from '../../../model/defs/mirafloresHeightmap';
import type { MissionDef } from '../../types';
import { LIMA_SITE_ORIGIN } from '../../../model/defs/sites';
import { MIRAFLORES_AMBULANCIA_FRONT, MIRAFLORES_TRINCHERA_REAR } from '../../../model/defs/mirafloresWorks';

// Miraflores: Lima, the redoubt line south of the city and the Chilean approach from Barranco and Chorrillos.
const MIRAFLORES_LIMA = LIMA_SITE_ORIGIN;
// East of the village (its casonas reach x ~113), clear of the redoubt line at z 190.
const MIRAFLORES_CAMP = { x: 132, z: 162 } as const;
// Lagos' III Division, the nearest to the line, stood at Barranco and Chorrillos by the coast (south-west).
const MIRAFLORES_ENEMY = { x: 64, z: 238 } as const;
const MIRAFLORES_REDOUBT_1 = { x: 72, z: 190 } as const;
const MIRAFLORES_REDOUBT_2 = { x: 112, z: 190 } as const;
const MIRAFLORES_REDOUBT_3 = { x: 152, z: 190 } as const;
const MIRAFLORES_SIERRA = { x: 230, z: 150 } as const;
// The wounded Cáceres is carried back to Lima (he left for the sierra secretly weeks later): a point on the
// road just south of the village, clear of its houses.
const MIRAFLORES_LIMA_ROAD = { x: 98, z: 166 } as const;
// The line's centre (the Miraflores label, flat and road hub) and the San Juan and Chorrillos fields south of it.
// Chorrillos sits north-east of the Morro Solar, which closes its bay to the south-west.
const MIRAFLORES_LINE = { x: 112, z: 190 } as const;
const MIRAFLORES_SAN_JUAN = { x: 168, z: 214 } as const;
const MIRAFLORES_CHORRILLOS = { x: 50, z: 214 } as const;
// The camp plus its front rank: the settled camera frames the reservists, not the redoubts 30 m south.
const MIRAFLORES_OPENING = { x: MIRAFLORES_CAMP.x, z: MIRAFLORES_CAMP.z + 3 } as const;
// Behind the trench (Act II) and in front of the ambulance (Act IV): deliveries and work turns.
const TRINCHERA = { dx: MIRAFLORES_TRINCHERA_REAR.x, dz: MIRAFLORES_TRINCHERA_REAR.z };
const AMBULANCIA = { dx: MIRAFLORES_AMBULANCIA_FRONT.x, dz: MIRAFLORES_AMBULANCIA_FRONT.z };
// A work turn feeds the crew: 1.5 food/s, like the other four-act missions.
const WORK_TURN = { consume: { resource: 'food', perSecond: 1.5 } } as const;

export const mMiraflores: MissionDef = {
  id: 'm_miraflores',
  commanders: ['caceres'],
  title: 'Los reductos',
  subtitle: 'San Juan y Miraflores · 1881',
  history:
    'En enero de 1881 el ejército chileno avanza sobre Lima. Tras la derrota de San Juan y Chorrillos (13 de enero), Nicolás de Piérola reúne lo que queda del ejército en la línea de reductos de Miraflores, levantada antes de la batalla, con reservistas limeños y tropas de Cáceres.\n' +
    'El 15 de enero, en plena tregua, se rompe el fuego. La misión no pide ganar la guerra: pide sostener los reductos de la derecha el mayor tiempo posible y poner a salvo a Cáceres cuando la línea ceda.',
  victory:
    'La línea cede al caer la tarde y Piérola dispersa el ejército. Cáceres, herido, se oculta en Lima; tres meses después, en abril, escapa a la sierra, donde empezará la resistencia de la Breña. Lima es ocupada el 17 de enero.',
  defeat:
    'La línea se rompe y Cáceres cae o es capturado en el campo. La resistencia de la sierra pierde al jefe que habría de organizarla.',
  outcome: 'retirada',
  period: HistoricalPeriod.REPUBLIC,
  periodNote: 'Defensa de Lima · enero de 1881',
  narrator: 'Defensores de Lima',
  playerCiv: CivId.REPUBLIC,
  enemyCiv: CivId.CHILE,
  playerName: 'Ejército del Perú',
  enemyName: 'Ejército de Chile',
  region: 'central_coast',
  map: { seed: 1881, type: 'coast', size: 256 },
  layout: {
    labels: [
      { text: 'Lima', x: MIRAFLORES_LIMA.x / 256, z: MIRAFLORES_LIMA.z / 256, kind: 'settlement' },
      { text: 'Miraflores', x: MIRAFLORES_LINE.x / 256, z: MIRAFLORES_LINE.z / 256, kind: 'region' },
      { text: 'San Juan', x: MIRAFLORES_SAN_JUAN.x / 256, z: MIRAFLORES_SAN_JUAN.z / 256, kind: 'region' },
      { text: 'Chorrillos', x: MIRAFLORES_CHORRILLOS.x / 256, z: MIRAFLORES_CHORRILLOS.z / 256, kind: 'region' },
      // Barranco lies between Chorrillos and the line: Lagos's division attacked from it.
      { text: 'Barranco', x: 66 / 256, z: 204 / 256, kind: 'region' },
      { text: 'Camino a la sierra', x: MIRAFLORES_SIERRA.x / 256, z: MIRAFLORES_SIERRA.z / 256, kind: 'region' },
    ],
    base: { x: MIRAFLORES_CAMP.x / 256, z: MIRAFLORES_CAMP.z / 256 },
    // The camp and its front rank, not the redoubts 30 m south.
    opening: { x: MIRAFLORES_OPENING.x / 256, z: MIRAFLORES_OPENING.z / 256 },
    enemyBase: { x: MIRAFLORES_ENEMY.x / 256, z: MIRAFLORES_ENEMY.z / 256 },
    // The redoubts are the player's forts at the objective nodes (reductos 1-3); the old Arica
    // battery decor has been removed because it was a coastal battery from another battle.
    discoveries: [],
    terrain: {
      flats: [
        { name: 'Lima', x: MIRAFLORES_LIMA.x / 256, z: MIRAFLORES_LIMA.z / 256, rx: 0.18, rz: 0.14 },
        { name: 'Línea de Miraflores', x: MIRAFLORES_LINE.x / 256, z: MIRAFLORES_LINE.z / 256, rx: 0.22, rz: 0.06 },
        { name: 'San Juan', x: MIRAFLORES_SAN_JUAN.x / 256, z: MIRAFLORES_SAN_JUAN.z / 256, rx: 0.12, rz: 0.08 },
      ],
    },
    site: {
      id: 'miraflores_site',
      y: 5.6,
      heightField: MIRAFLORES_HEIGHTFIELD,
      // The site camera frames the redoubt line; the Lima colonial kit stays as the city backdrop north.
      focus: { x: MIRAFLORES_REDOUBT_2.x / 256, z: MIRAFLORES_REDOUBT_2.z / 256 },
      keepout: [
        { x: MIRAFLORES_LIMA.x / 256, z: MIRAFLORES_LIMA.z / 256, rx: 0.1, rz: 0.11 },
        // Clear of resources around the camp so no grove grows over the opening frame.
        { x: MIRAFLORES_CAMP.x / 256, z: MIRAFLORES_CAMP.z / 256, rx: 0.09, rz: 0.08 },
      ],
      buildKeepout: [{ x: MIRAFLORES_LIMA.x / 256, z: MIRAFLORES_LIMA.z / 256, rx: 0.1, rz: 0.11 }],
    },
    roads: [
      {
        from: { dx: MIRAFLORES_LIMA.x, dz: MIRAFLORES_LIMA.z },
        to: { dx: MIRAFLORES_LINE.x, dz: MIRAFLORES_LINE.z },
        width: 3,
      },
      {
        from: { dx: MIRAFLORES_LINE.x, dz: MIRAFLORES_LINE.z },
        to: { dx: MIRAFLORES_SIERRA.x, dz: MIRAFLORES_SIERRA.z },
        width: 3,
      },
      {
        from: { dx: MIRAFLORES_LINE.x, dz: MIRAFLORES_LINE.z },
        to: { dx: MIRAFLORES_ENEMY.x, dz: MIRAFLORES_ENEMY.z },
        width: 3,
      },
    ],
  },
  atmosphere: { fogDensity: 0.0018, sunWarmth: 1.02, skyTint: '#deddd2' },
  timeOfDay: 'morning',
  startingEra: Era.REPUBLIC,
  // 256 m / (2.4 m/s × 0.75) ≈ 2:22, the model-mission crossing band.
  unitSpeedScale: 0.75,
  // The redoubts spend most of the wood, so the fascine is cut in Act II; Lima's stores feed the ambulance.
  startingResources: { food: 800, wood: 900, silver: 900, stone: 900 },
  start: {
    enemyOpeningUnits: false,
    units: [
      { kind: UnitKind.WORKER, dx: 4, dz: 4, count: 4 },
      { kind: UnitKind.REPUBLICA_DEFENSOR, dx: 8, dz: 0, count: 20 },
      { kind: UnitKind.RIFLEMAN, dx: 10, dz: 2, count: 6 },
      { kind: UnitKind.CAVALRY, dx: 12, dz: -2, count: 4 },
      { kind: UnitKind.RIFLEMAN, dx: 6, dz: 0, count: 1, tag: 'caceres' },
    ],
  },
  // A Chilean field army, not a settlement: its camp stays, its pressure is the authored redoubt waves.
  enemy: { active: true, difficulty: 'normal', aggression: 0.8, economy: false, attacks: false },
  tutorial: true,
  modelMission: true,
  epilogueImage: 'media/miraflores/intro-epilogo.webp',
  // Played as a letterboxed film: two in-engine stills and a campaign map drawn from this terrain. The map
  // uses the mission's own geometry (Lima, the camp, the three redoubt nodes and the Chilean column's camp and
  // target). It states the mission, not its outcome: the collapse of the line and the optional fourth
  // redoubt are not shown; the act cards and the epilogue tell them.
  introStyle: 'cinema',
  intro: [
    {
      kicker: 'Lima · enero de 1881',
      title: 'La defensa de Lima',
      text: 'Tras San Juan y Chorrillos, Piérola reúne la defensa en Miraflores. La línea de reductos, unos diez trazados antes de San Juan y no todos acabados, cierra el camino a Lima desde la costa; muchos defensores son reservistas de la ciudad.',
      seconds: 14,
      source: 'docs/historia/campanas/miraflores.md',
      image: 'media/miraflores/cine-lima.webp',
      motion: 'push',
    },
    {
      kicker: 'Miraflores · 15 de enero de 1881',
      title: 'Los reductos',
      text: 'El 15 de enero, en plena tregua mediada por el cuerpo diplomático, se rompe el fuego hacia las 14:30; quién la rompió sigue en disputa. La división de Lagos ataca desde Barranco los reductos junto al mar, con apoyo de la escuadra.',
      seconds: 14,
      source: 'docs/historia/campanas/miraflores.md',
      map: {
        // South Lima from the city to Chorrillos and the Chilean camp by the coast, down to the map's edge.
        view: { x: 0, z: 76, size: 180 },
        marks: [
          { x: MIRAFLORES_LIMA.x, z: MIRAFLORES_LIMA.z - 8, label: 'Lima', side: 'place' },
          { x: MIRAFLORES_SAN_JUAN.x, z: MIRAFLORES_SAN_JUAN.z - 8, label: 'San Juan', side: 'place' },
          { x: MIRAFLORES_CHORRILLOS.x + 6, z: MIRAFLORES_CHORRILLOS.z - 6, label: 'Chorrillos', side: 'place' },
          { x: MIRAFLORES_CAMP.x, z: MIRAFLORES_CAMP.z - 6, label: 'Perú', side: 'player', delay: 0.6 },
          { x: MIRAFLORES_REDOUBT_1.x, z: MIRAFLORES_REDOUBT_1.z, label: 'Reducto 1', side: 'player', delay: 1.2 },
          { x: MIRAFLORES_REDOUBT_2.x, z: MIRAFLORES_REDOUBT_2.z, label: 'Reducto 2', side: 'player', delay: 1.6 },
          { x: MIRAFLORES_REDOUBT_3.x, z: MIRAFLORES_REDOUBT_3.z, label: 'Reducto 3', side: 'player', delay: 2 },
          { x: MIRAFLORES_ENEMY.x + 8, z: MIRAFLORES_ENEMY.z + 6, label: 'Chile', side: 'enemy', delay: 2.6 },
          { x: 14, z: 190, label: 'Escuadra', side: 'enemy', delay: 3 },
        ],
        routes: [
          {
            side: 'player',
            label: 'Reservistas',
            dashed: true,
            points: [
              { x: MIRAFLORES_LIMA.x, z: MIRAFLORES_LIMA.z },
              { x: MIRAFLORES_CAMP.x, z: MIRAFLORES_CAMP.z },
              { x: MIRAFLORES_LINE.x, z: MIRAFLORES_LINE.z - 6 },
            ],
            delay: 0.8,
          },
          {
            side: 'enemy',
            label: 'División Lagos',
            points: [
              { x: MIRAFLORES_ENEMY.x, z: MIRAFLORES_ENEMY.z },
              { x: MIRAFLORES_REDOUBT_1.x, z: MIRAFLORES_REDOUBT_1.z + 8 },
            ],
            delay: 3.4,
          },
          {
            side: 'enemy',
            points: [
              { x: MIRAFLORES_ENEMY.x + 8, z: MIRAFLORES_ENEMY.z - 4 },
              { x: MIRAFLORES_REDOUBT_2.x, z: MIRAFLORES_REDOUBT_2.z + 8 },
            ],
            delay: 3.8,
          },
        ],
      },
    },
    {
      kicker: 'Tu mando',
      title: 'Sostén la línea',
      text: 'Cáceres manda el sector derecho, junto al mar. Refuerza los reductos en la pausa del 14, mientras se parlamenta, sostén la línea con los reservistas y mantén con vida a Cáceres.',
      seconds: 11,
      source: 'docs/historia/campanas/miraflores.md',
      image: 'media/miraflores/cine-linea.webp',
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
    // The redoubt line historically had guns; the workshop is what lets the player replace them.
    BuildingKind.FACTORY,
    BuildingKind.FORTRESS,
  ],
  allowedTechs: ['rifle_drill', 'shock_cavalry', 'siege_engines', 'hunters'],
  buildingNames: {
    [BuildingKind.CENTER]: 'Cuartel general',
    [BuildingKind.FORTRESS]: 'Reducto',
    [BuildingKind.BARRACKS]: 'Cuartel',
  },
  // The Miraflores line was earth-and-fascine fieldwork with guns, not a stone castle (asset audit P1-2).
  buildingModels: { [BuildingKind.FORTRESS]: { type: 'redoubt_1881', scale: 1.06 } },
  // The Miraflores line was held by limeño reservists, not by the Arica garrison.
  unitNames: {
    [UnitKind.REPUBLICA_DEFENSOR]: 'Reservista de Miraflores',
    [UnitKind.RIFLEMAN]: 'Infante de línea',
  },
  unitDescriptions: {
    [UnitKind.REPUBLICA_DEFENSOR]:
      'Vecino de Lima encuadrado en los batallones de la Reserva: comerciantes, abogados, estudiantes y artesanos con fusil, que guarnecen los reductos.',
    [UnitKind.RIFLEMAN]: 'Infantería de línea con fusil de retrocarga: los restos del ejército de San Juan.',
  },
  commanderRoles: { caceres: 'Perú · Defensa de Lima' },
  objectives: [
    {
      id: 'a1_reductos',
      kind: 'network',
      buildingKind: BuildingKind.FORTRESS,
      count: 3,
      nodes: [
        { dx: MIRAFLORES_REDOUBT_1.x, dz: MIRAFLORES_REDOUBT_1.z },
        { dx: MIRAFLORES_REDOUBT_2.x, dz: MIRAFLORES_REDOUBT_2.z },
        { dx: MIRAFLORES_REDOUBT_3.x, dz: MIRAFLORES_REDOUBT_3.z },
      ],
      radius: 14,
      // The redoubts already stood (built before 13 January); after San Juan their garrisons and works had to be
      // made good. The build order is that repair, not a new line.
      title: 'Acto I · Refuerza y guarnece los reductos 1, 2 y 3',
    },
    {
      id: 'a1_cuarto',
      kind: 'build',
      buildingKind: BuildingKind.FORTRESS,
      pos: { dx: 192, dz: 190 },
      radius: 14,
      optional: true,
      title: 'Acto I · Refuerza un cuarto reducto: solo si te quedan madera y plata',
      reward: 'Un reducto más para sostener la línea',
    },
    {
      id: 'a2_fajina',
      kind: 'deliver',
      resource: 'wood',
      count: 500,
      step: 50,
      heritageId: 'miraflores_trinchera',
      pos: TRINCHERA,
      radius: 9,
      hidden: true,
      requires: 'a1_reductos',
      title: 'Acto II · Lleva 500 de madera para la fajina de la trinchera',
    },
    {
      id: 'a2_trinchera',
      kind: 'hold',
      pos: TRINCHERA,
      radius: 8,
      unitKind: UnitKind.WORKER,
      time: 35,
      ...WORK_TURN,
      afterPhase: 'trinchera',
      hidden: true,
      requires: 'a2_fajina',
      title: 'Acto II · Levanta la trinchera entre los reductos: mantén obreros en la obra',
    },
    {
      id: 'a3_linea',
      kind: 'hold',
      pos: { dx: MIRAFLORES_REDOUBT_2.x, dz: MIRAFLORES_REDOUBT_2.z },
      radius: 28,
      // Two hours of fire, from 14:30 until the line gave way towards 17:00, compressed.
      time: 120,
      // Eight was brittle against the reservist army: the line's core is six, and the Chilean battery
      // one-shots it, so the column is infantry and riflemen (same lesson as the Breña assault/Arica).
      minUnits: 6,
      hidden: true,
      requires: 'a2_trinchera',
      title: 'Acto III · Sostén la línea de Miraflores',
    },
    {
      id: 'a4_viveres',
      kind: 'deliver',
      resource: 'food',
      count: 500,
      step: 50,
      heritageId: 'miraflores_ambulancia',
      pos: AMBULANCIA,
      radius: 9,
      hidden: true,
      requires: 'a3_linea',
      title: 'Acto IV · Lleva 500 de comida a la ambulancia: está en el camino de Lima',
    },
    {
      id: 'a4_ambulancia',
      kind: 'hold',
      pos: AMBULANCIA,
      radius: 8,
      unitKind: UnitKind.WORKER,
      time: 35,
      ...WORK_TURN,
      afterPhase: 'ambulancia',
      hidden: true,
      requires: 'a4_viveres',
      title: 'Acto IV · Arma la ambulancia: mantén obreros en la obra',
    },
    {
      id: 'a4_retirada',
      kind: 'reach',
      // Cáceres' own: any scout reaching the point used to end the mission for him. He was wounded and
      // taken back to Lima, not marched off the field to the sierra.
      entityTag: 'caceres',
      pos: { dx: MIRAFLORES_LIMA_ROAD.x, dz: MIRAFLORES_LIMA_ROAD.z },
      radius: 14,
      hidden: true,
      requires: 'a4_ambulancia',
      title: 'Acto IV · Lleva a Cáceres, herido, de vuelta a Lima',
    },
    {
      id: 'a3_caceres',
      kind: 'protect',
      entityTag: 'caceres',
      title: 'Mantén con vida a Andrés A. Cáceres',
    },
  ],
  triggers: [
    {
      id: 't_intro',
      condition: { type: 'time', seconds: 6 },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Cáceres',
          duration: 9,
          text: '—No defendemos una muralla, defendemos tiempo. Refuercen los reductos mientras dure la tregua y sostengan la línea.',
        },
      ],
    },
    {
      id: 't_reductos',
      condition: { type: 'objective', objectiveId: 'a1_reductos', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'trinchera_obras' },
        {
          type: 'act',
          kicker: 'Acto II · Mañana del 15 de enero',
          title: 'La fajina',
          image: 'media/miraflores/intro-trinchera.webp',
          text: 'Los reductos de tierra y fajina están guarnecidos. En el sector de Cáceres, junto al mar, la obra entre los reductos 1 y 2 sigue abierta: lleva madera para la fajina y que los reservistas la cierren antes de que se rompa la tregua.',
        },
        { type: 'objective', objectiveId: 'a2_fajina', state: 'activate', announce: true },
        { type: 'camera', pos: TRINCHERA, seconds: 2.5 },
      ],
    },
    {
      id: 't_fajina',
      condition: { type: 'objective', objectiveId: 'a2_fajina', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Cáceres',
          duration: 7,
          text: '—La fajina está en la obra. Que los reservistas cierren la trinchera; la escuadra chilena tiene la costa a tiro.',
        },
        { type: 'objective', objectiveId: 'a2_trinchera', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_trinchera',
      condition: { type: 'objective', objectiveId: 'a2_trinchera', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'trinchera' },
        {
          type: 'act',
          kicker: 'Acto III · Miraflores, 14:30',
          title: 'La línea de fuego',
          image: 'media/miraflores/intro-reductos.webp',
          text: 'Hacia las 14:30 se rompe la tregua. La división de Lagos ataca desde Barranco los reductos junto al mar, con la escuadra batiendo la costa; los reservistas y el sector derecho de Cáceres deben sostenerlos.',
        },
        { type: 'objective', objectiveId: 'a3_linea', state: 'activate', announce: true },
        {
          type: 'wave',
          owner: 1,
          // Lagos' division strikes the seaward redoubt first (Cáceres' sector).
          units: [
            { kind: UnitKind.CHILE_INFANTE, count: 12 },
            { kind: UnitKind.RIFLEMAN, count: 4 },
          ],
          formation: 'open',
          tactic: { kind: 'volley', seconds: 15, standoff: 14 },
          pos: { dx: MIRAFLORES_ENEMY.x, dz: MIRAFLORES_ENEMY.z },
          radius: 14,
          target: { dx: MIRAFLORES_REDOUBT_1.x, dz: MIRAFLORES_REDOUBT_1.z },
        },
        // A second column presses redoubts 2 and 3, which Barceló's brigade took.
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.CHILE_INFANTE, count: 10 },
            { kind: UnitKind.RIFLEMAN, count: 4 },
          ],
          formation: 'open',
          tactic: { kind: 'flank', seconds: 25, standoff: 18, share: 0.35, reach: 26 },
          pos: { dx: MIRAFLORES_ENEMY.x, dz: MIRAFLORES_ENEMY.z },
          radius: 14,
          target: { dx: MIRAFLORES_REDOUBT_2.x, dz: MIRAFLORES_REDOUBT_2.z },
        },
      ],
    },
    {
      id: 't_linea',
      condition: { type: 'objective', objectiveId: 'a3_linea', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'ambulancia_obras' },
        {
          type: 'act',
          kicker: 'Acto IV · La dispersión',
          title: 'La línea cede',
          image: 'media/miraflores/intro-retirada.webp',
          text: 'La línea cede al caer la tarde y Piérola da el ejército por disuelto. Cáceres está herido: lleva víveres a la ambulancia del camino de Lima, ármala y llévalo de vuelta a la ciudad. La sierra tendrá que esperar.',
        },
        { type: 'objective', objectiveId: 'a4_viveres', state: 'activate', announce: true },
        // The Chilean horse sweeps the dispersed defenders behind the broken line.
        {
          type: 'wave',
          owner: 1,
          units: [{ kind: UnitKind.CAVALRY, count: 8 }],
          formation: 'open',
          tactic: { kind: 'charge', standoff: 35 },
          pos: { dx: MIRAFLORES_ENEMY.x, dz: MIRAFLORES_ENEMY.z },
          radius: 12,
          target: { dx: MIRAFLORES_LINE.x, dz: MIRAFLORES_LINE.z },
        },
        { type: 'dialogue', text: 'La caballería chilena carga sobre los dispersos; las tapias y la noche la frenan.' },
        { type: 'camera', pos: AMBULANCIA, seconds: 2.5 },
      ],
    },
    {
      id: 't_viveres',
      condition: { type: 'objective', objectiveId: 'a4_viveres', state: 'completed' },
      effects: [{ type: 'objective', objectiveId: 'a4_ambulancia', state: 'activate', announce: true }],
    },
    {
      id: 't_ambulancia',
      condition: { type: 'objective', objectiveId: 'a4_ambulancia', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'ambulancia' },
        {
          type: 'dialogue',
          speaker: 'Cáceres',
          duration: 7,
          text: '—Ya me han vendado. Llévenme a Lima por el camino; allí nadie debe saber quién soy.',
        },
        { type: 'objective', objectiveId: 'a4_retirada', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_retirada',
      condition: { type: 'objective', objectiveId: 'a4_retirada', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Cáceres',
          duration: 9,
          text: '—Me esconderé en Lima hasta poder salir a la sierra. Que nadie confunda la caída de la capital con el fin de la guerra.',
        },
      ],
    },
  ],
};
