import { Era, CivId, HistoricalPeriod, UnitKind, BuildingKind } from '../../../core/types';
import type { MissionDef } from '../../types';
import { LIMA_SITE_ORIGIN } from '../../../model/defs/sites';

// La Ciudad de los Reyes: the plaza, the Rímac bridge and Quizu's camp in the hills.
const LIMA_CITY = LIMA_SITE_ORIGIN;
const LIMA_BRIDGE = { x: 120, z: 124 } as const;
const LIMA_ENEMY = { x: 205, z: 70 } as const;
// Contarhuacho's relief came from Huaylas, to the north: it reaches the valley on the north bank, by the
// coast road, and crosses to the city by the bridge.
const LIMA_HUAYLAS = { x: 60, z: 88 } as const;
const LIMA_SEA = { x: 24, z: 150 } as const;
// The hueste's camp on the llano south-west of the traza, and where the opening crew stands.
// Clear of the colonial kit's cabildo (x 81.9..98.1, z 163.3..173.7).
const LIMA_BASE = { x: 64, z: 176 } as const;
const LIMA_OPENING = { x: 96, z: 150 } as const;

// The relief column musters outside its camp instead of inside it.
const LIMA_RELIEF_ENTRY = { dx: LIMA_ENEMY.x + 30, dz: LIMA_ENEMY.z } as const;

/** The plaza, where the materials are handed over at the Plaza Mayor's card. */
const PLAZA = { dx: LIMA_CITY.x, dz: LIMA_CITY.z } as const;
/** The work crew stands on the plaza's south side, between the fountain's place and the cabildo's plot. */
const PLAZA_WORKS = { dx: LIMA_CITY.x, dz: LIMA_CITY.z + 7 } as const;
/** A work turn: the crew eats from the store while it works. */
const WORK_TURN = { consume: { resource: 'food' as const, perSecond: 1.5 } };

export const mLima: MissionDef = {
  id: 'm_lima',
  commanders: ['pizarro', 'quizu_yupanqui'],
  title: 'La Ciudad de los Reyes',
  subtitle: 'Lima · 1535–1536',
  history:
    'El 18 de enero de 1535 Francisco Pizarro funda la Ciudad de los Reyes junto al Rímac, en tierras del curacazgo de Lima, uno de los señoríos del valle, y con aliados andinos.\n' +
    'En agosto de 1536 el ejército de Quizu Yupanqui, enviado por Manco Inca, baja de los cerros y cerca la ciudad. La caballería y los aliados andinos, con el socorro que envía Contarhuacho, curaca de Huaylas, sostienen el llano; Quizu muere y el cerco se levanta. El Cusco sigue cercado.',
  victory:
    'El cerco de Lima se rompe: Quizu Yupanqui ha muerto y su ejército se retira de los cerros. La ciudad queda en pie. La victoria no termina la guerra: el Cusco sigue cercado y la conquista continuará.',
  defeat: 'Lima cae ante el ejército de Quizu. La Ciudad de los Reyes deja de ser la cabeza de la conquista.',
  period: HistoricalPeriod.VICEROYALTY,
  periodNote: 'Conquista · 1535–1536',
  narrator: 'Crónica de la Ciudad de los Reyes',
  playerCiv: CivId.HUESTE_INDIANA,
  enemyCiv: CivId.INCA,
  playerName: 'Hueste indiana',
  enemyName: 'Inca de Quizu Yupanqui',
  region: 'central_coast',
  map: { seed: 1535, type: 'coast', size: 256 },
  layout: {
    labels: [
      { text: 'Mar del Sur', x: LIMA_SEA.x / 256, z: LIMA_SEA.z / 256, kind: 'water' },
      { text: 'Río Rímac', x: LIMA_BRIDGE.x / 256, z: LIMA_BRIDGE.z / 256, kind: 'water' },
      { text: 'Ciudad de los Reyes', x: LIMA_CITY.x / 256, z: LIMA_CITY.z / 256, kind: 'settlement' },
      { text: 'Cerros de Quizu', x: LIMA_ENEMY.x / 256, z: LIMA_ENEMY.z / 256, kind: 'region' },
      { text: 'Camino de Huaylas', x: LIMA_HUAYLAS.x / 256, z: LIMA_HUAYLAS.z / 256, kind: 'region' },
    ],
    base: { x: LIMA_BASE.x / 256, z: LIMA_BASE.z / 256 },
    opening: { x: LIMA_OPENING.x / 256, z: LIMA_OPENING.z / 256 },
    enemyBase: { x: LIMA_ENEMY.x / 256, z: LIMA_ENEMY.z / 256 },
    discoveries: [{ heritageId: 'lima_plaza' }],
    terrain: {
      flats: [
        { name: 'Llano de Lima', x: LIMA_CITY.x / 256, z: LIMA_CITY.z / 256, rx: 0.2, rz: 0.16 },
        { name: 'Río Rímac', x: LIMA_BRIDGE.x / 256, z: LIMA_BRIDGE.z / 256, rx: 0.12, rz: 0.08 },
        { name: 'Cerros de Quizu', x: LIMA_ENEMY.x / 256, z: LIMA_ENEMY.z / 256, rx: 0.16, rz: 0.14 },
      ],
    },
    site: {
      id: 'lima_site',
      y: 5.6,
      focus: { x: LIMA_CITY.x / 256, z: LIMA_CITY.z / 256 },
      keepout: [{ x: LIMA_CITY.x / 256, z: LIMA_CITY.z / 256, rx: 0.1, rz: 0.11 }],
      buildKeepout: [{ x: LIMA_CITY.x / 256, z: LIMA_CITY.z / 256, rx: 0.04, rz: 0.04 }],
      // The player raises the cabildo: the kit leaves the plot empty and the traza marks it.
      kitOmit: ['cabildo'],
      reservedPlots: [
        {
          x: LIMA_CITY.x,
          z: LIMA_CITY.z + 18.5,
          w: 16,
          d: 9,
          label: 'Solar reservado para el cabildo',
          allows: BuildingKind.MARKET,
        },
      ],
    },
    roads: [
      { from: { dx: LIMA_BASE.x, dz: LIMA_BASE.z }, to: { dx: LIMA_CITY.x, dz: LIMA_CITY.z }, width: 3 },
      { from: { dx: LIMA_CITY.x, dz: LIMA_CITY.z }, to: { dx: LIMA_BRIDGE.x, dz: LIMA_BRIDGE.z }, width: 3 },
      { from: { dx: LIMA_BRIDGE.x, dz: LIMA_BRIDGE.z }, to: { dx: LIMA_ENEMY.x, dz: LIMA_ENEMY.z }, width: 3 },
    ],
  },
  atmosphere: { fogDensity: 0.0022, sunWarmth: 0.95, skyTint: '#d7dcd8' },
  timeOfDay: 'morning',
  startingEra: Era.VICEROYALTY,
  // 256 m / (2.4 m/s × 0.75) ≈ 2:22, the model-mission crossing band.
  unitSpeedScale: 0.75,
  // Timber and stone are short on the coastal plain: the city's deliveries are gathered, not drawn from stock.
  startingResources: { food: 600, wood: 200, silver: 400, stone: 60 },
  start: {
    units: [
      { kind: UnitKind.WORKER, dx: 4, dz: 4, count: 5 },
      { kind: UnitKind.SOLDIER, dx: 8, dz: 0, count: 12 },
      { kind: UnitKind.MUSKETEER, dx: 10, dz: 2, count: 6 },
      { kind: UnitKind.CAVALRY, dx: 12, dz: -2, count: 4 },
      { kind: UnitKind.CAVALRY, dx: 6, dz: 0, count: 1, tag: 'pizarro' },
      // The Andean allies were counted by the thousand (Huaylas alone sent 1000–4000): more than a token squad.
      { kind: UnitKind.INCA_WARRIOR, dx: 2, dz: 6, count: 10 },
    ],
  },
  mark: [{ tag: 'campamento_quizu', kind: BuildingKind.CENTER, owner: 1 }],
  // Quizu's army comes down in August 1536, more than a year after the foundation: the besieging camp keeps
  // its economy and garrison, but its assaults on the city are authored columns, so the founding works are
  // not raided before the siege.
  // The camp keeps its economy (a besieging army eats), but only as an Andean army of 1536: no stable, artillery
  // workshop or arquebusiers, and no research.
  enemy: {
    active: true,
    difficulty: 'normal',
    aggression: 0.8,
    attacks: false,
    roster: {
      units: [UnitKind.WORKER, UnitKind.SCOUT, UnitKind.INCA_WARRIOR, UnitKind.INCA_SLINGER],
      buildings: [
        BuildingKind.HOUSE,
        BuildingKind.FARM,
        BuildingKind.MILL,
        BuildingKind.SAWMILL,
        BuildingKind.BARRACKS,
        BuildingKind.ARSENAL,
      ],
      techs: [],
    },
  },
  tutorial: true,
  modelMission: true,
  epilogueImage: 'media/lima/intro-epilogo.webp',
  buildingNames: {
    // The plaza mayor is the traza's own card; both centres are camps (the hueste's and Quizu's).
    [BuildingKind.CENTER]: 'Campamento',
    [BuildingKind.MARKET]: 'Cabildo y plaza',
    [BuildingKind.BARRACKS]: 'Cuartel',
    [BuildingKind.STABLE]: 'Caballeriza',
  },
  // The Spanish used light pieces (falconetes) in the conquest; the generic siege model is only a stand-in.
  unitNames: {
    [UnitKind.SOLDIER]: 'Rodelero',
    [UnitKind.CAVALRY]: 'Jinete',
    [UnitKind.ARTILLERY]: 'Falconete',
    [UnitKind.INCA_WARRIOR]: 'Aliado andino',
  },
  // Played as a letterboxed film: two in-engine stills and a campaign map drawn from this terrain. The map
  // uses the mission's own geometry (the traza, the Rímac bridge, Quizu's camp and the relief columns'
  // entry), so what the player sees is what the siege will throw at Lima. It does not tell the outcome.
  introStyle: 'cinema',
  intro: [
    {
      kicker: 'Rímac · 18 de enero de 1535',
      title: 'La Ciudad de los Reyes',
      text: 'Pizarro funda Lima junto al Rímac, en tierras del curacazgo de Lima, uno de los señoríos del valle. La ciudad se levanta con aliados andinos: sin ellos no hay defensa posible.',
      seconds: 11,
      source: 'docs/historia/campanas/lima.md',
      image: 'media/lima/cine-ciudad.webp',
      motion: 'push',
    },
    {
      kicker: 'Agosto de 1536',
      title: 'El cerco',
      text: 'Manco Inca envía a Quizu Yupanqui contra Lima. Sus columnas destruyen los socorros que Pizarro manda al Cusco y el ejército baja de los cerros hacia el Rímac.',
      seconds: 11,
      source: 'docs/historia/campanas/lima.md',
      map: {
        // From the sea to the relief columns' entry east of Quizu's camp (x 235).
        view: { x: 16, z: 40, size: 226 },
        marks: [
          { x: LIMA_CITY.x, z: LIMA_CITY.z - 9, label: 'Ciudad de los Reyes', side: 'place' },
          { x: LIMA_BRIDGE.x + 6, z: LIMA_BRIDGE.z - 6, label: 'Río Rímac', side: 'place' },
          { x: LIMA_ENEMY.x, z: LIMA_ENEMY.z - 9, label: 'Cerros de Quizu', side: 'place' },
          { x: LIMA_HUAYLAS.x, z: LIMA_HUAYLAS.z - 8, label: 'Camino de Huaylas', side: 'place' },
          { x: LIMA_SEA.x + 4, z: LIMA_SEA.z, label: 'Mar del Sur', side: 'place' },
          { x: LIMA_BASE.x - 4, z: LIMA_BASE.z + 8, label: 'Hueste', side: 'player', delay: 0.6 },
          { x: LIMA_ENEMY.x + 4, z: LIMA_ENEMY.z + 8, label: 'Quizu', side: 'enemy', delay: 1 },
        ],
        routes: [
          {
            side: 'enemy',
            label: 'Ejército de Quizu',
            points: [
              { x: LIMA_ENEMY.x, z: LIMA_ENEMY.z },
              { x: LIMA_BRIDGE.x, z: LIMA_BRIDGE.z },
              { x: LIMA_CITY.x + 8, z: LIMA_CITY.z - 6 },
            ],
            delay: 1.6,
          },
          {
            side: 'enemy',
            label: 'Refuerzos',
            dashed: true,
            points: [
              { x: LIMA_RELIEF_ENTRY.dx, z: LIMA_RELIEF_ENTRY.dz },
              { x: LIMA_ENEMY.x + 8, z: LIMA_ENEMY.z },
            ],
            delay: 4.2,
          },
          {
            side: 'player',
            label: 'Socorro de Huaylas',
            dashed: true,
            points: [
              { x: LIMA_HUAYLAS.x, z: LIMA_HUAYLAS.z },
              { x: LIMA_BRIDGE.x - 4, z: LIMA_BRIDGE.z - 4 },
              { x: LIMA_CITY.x - 6, z: LIMA_CITY.z - 6 },
            ],
            delay: 5.6,
          },
        ],
      },
    },
    {
      kicker: 'Tu mando',
      title: 'Sostén Lima',
      text: 'Pizarro manda la hueste. Traza la plaza, reparte los solares y levanta la ciudad con adobe y madera: cuando el ejército baje de los cerros, la caballería y los aliados andinos deberán sostenerla.',
      seconds: 11,
      source: 'docs/historia/campanas/lima.md',
      image: 'media/lima/cine-llano.webp',
      motion: 'pan-right',
    },
  ],
  allowedUnits: [UnitKind.WORKER, UnitKind.SOLDIER, UnitKind.MUSKETEER, UnitKind.CAVALRY, UnitKind.SCOUT],
  // No walls, gates or fortress: the 1536 defence was fought on the llano and in the streets; Lima's wall is
  // of 1684–1687.
  allowedBuildings: [
    BuildingKind.CENTER,
    BuildingKind.HOUSE,
    BuildingKind.FARM,
    BuildingKind.MILL,
    BuildingKind.SAWMILL,
    BuildingKind.BARRACKS,
    BuildingKind.ARSENAL,
    BuildingKind.STABLE,
    BuildingKind.MARKET,
  ],
  // No siege train and no Inca research: the falconetes are a scripted reinforcement, not a workshop unit.
  allowedTechs: ['shock_cavalry'],
  objectives: [
    // --- Act I: the foundation (18 January 1535) ---
    {
      id: 'a1_traza',
      kind: 'inspect',
      heritageIds: ['lima_plaza'],
      inspectRadius: 16,
      pos: PLAZA,
      radius: 20,
      title: 'Acto I · Traza la Plaza Mayor junto al Rímac',
    },
    {
      id: 'a1_solares',
      kind: 'hold',
      pos: PLAZA_WORKS,
      radius: 9,
      unitKind: UnitKind.WORKER,
      time: 25,
      ...WORK_TURN,
      afterPhase: 'obras',
      hidden: true,
      requires: 'a1_traza',
      title: 'Acto I · Reparte los solares: mantén obreros en la traza',
    },
    {
      id: 'a1_cabildo',
      kind: 'build',
      buildingKind: BuildingKind.MARKET,
      // The reserved plot south of the plaza, where the colonial kit leaves the cabildo empty.
      pos: { dx: LIMA_CITY.x, dz: LIMA_CITY.z + 18.5 },
      radius: 24,
      hidden: true,
      requires: 'a1_solares',
      title: 'Acto I · Levanta la casa del cabildo en su solar',
    },
    // --- Act II: the city goes up (1535–1536), adobe on footings of river cobbles and timber for the beams ---
    {
      id: 'a2_madera',
      kind: 'deliver',
      resource: 'wood',
      count: 300,
      step: 50,
      heritageId: 'lima_plaza',
      pos: PLAZA,
      radius: 14,
      hidden: true,
      requires: 'a1_cabildo',
      title: 'Acto II · Entrega 300 de madera para las vigas',
    },
    {
      id: 'a2_piedra',
      kind: 'deliver',
      resource: 'stone',
      count: 150,
      step: 50,
      heritageId: 'lima_plaza',
      pos: PLAZA,
      radius: 14,
      hidden: true,
      requires: 'a2_madera',
      title: 'Acto II · Entrega 150 de piedra del Rímac para los cimientos',
    },
    {
      id: 'a2_obra',
      kind: 'hold',
      pos: PLAZA_WORKS,
      radius: 9,
      unitKind: UnitKind.WORKER,
      time: 35,
      ...WORK_TURN,
      afterPhase: 'ciudad',
      hidden: true,
      requires: 'a2_piedra',
      title: 'Acto II · Levanta la ciudad: mantén obreros en la obra',
    },
    // --- Act III: the siege (10–26 August 1536) ---
    {
      id: 'a3_cerco',
      kind: 'hold',
      pos: PLAZA,
      radius: 22,
      time: 90,
      minUnits: 6,
      hidden: true,
      requires: 'a2_obra',
      title: 'Acto III · Sostén Lima durante el cerco',
    },
    {
      id: 'a3_curacas',
      kind: 'reach',
      pos: { dx: LIMA_HUAYLAS.x, dz: LIMA_HUAYLAS.z },
      radius: 10,
      optional: true,
      hidden: true,
      requires: 'a2_obra',
      title: 'Recibe el socorro de Contarhuacho, curaca de Huaylas',
    },
    // --- Act IV: the break-out ---
    {
      id: 'a4_ruptura',
      kind: 'destroy',
      entityTag: 'campamento_quizu',
      hidden: true,
      requires: 'a3_cerco',
      title: 'Acto IV · Rompe el cerco: toma el campamento de Quizu',
    },
    {
      id: 'obj_pizarro',
      kind: 'protect',
      entityTag: 'pizarro',
      title: 'Mantén con vida a Francisco Pizarro',
    },
  ],
  triggers: [
    {
      id: 't_intro',
      condition: { type: 'time', seconds: 6 },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Pizarro',
          duration: 9,
          text: '—Este valle es la cabeza de la conquista. Tracemos la plaza, repartamos los solares y ganémonos a los curacas.',
        },
      ],
    },
    {
      id: 't_traza',
      condition: { type: 'objective', objectiveId: 'a1_traza', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Pizarro',
          duration: 8,
          text: '—La traza está hecha. Que los obreros tiren los cordeles y repartan los solares: cada vecino levantará su casa.',
        },
        { type: 'objective', objectiveId: 'a1_solares', state: 'activate', announce: true },
        { type: 'camera', pos: PLAZA_WORKS, zoom: 40, seconds: 2 },
      ],
    },
    {
      id: 't_solares',
      condition: { type: 'objective', objectiveId: 'a1_solares', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'obras' },
        {
          type: 'dialogue',
          speaker: 'Pizarro',
          duration: 8,
          text: '—Los solares están repartidos y los muros empiezan a subir. Falta la casa del cabildo, en su solar junto a la plaza.',
        },
        { type: 'objective', objectiveId: 'a1_cabildo', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_cabildo',
      condition: { type: 'objective', objectiveId: 'a1_cabildo', state: 'completed' },
      effects: [
        {
          type: 'act',
          kicker: 'Acto II · 1535–1536',
          title: 'La ciudad',
          image: 'media/lima/intro-obras.webp',
          text: 'El cabildo, venido de Jauja con la fundación, reparte solares y obliga a los vecinos a poblarlos. Las casas y la iglesia se levantan con adobe sobre cimientos de canto rodado, con madera para las vigas y con el trabajo de la gente del valle.',
        },
        { type: 'objective', objectiveId: 'a2_madera', state: 'activate', announce: true },
        { type: 'camera', pos: PLAZA, zoom: 46, seconds: 2.5 },
      ],
    },
    {
      id: 't_madera',
      condition: { type: 'objective', objectiveId: 'a2_madera', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Pizarro',
          duration: 7,
          text: '—Hay madera para las vigas. Traed ahora piedra del Rímac para los cimientos.',
        },
        { type: 'objective', objectiveId: 'a2_piedra', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_piedra',
      condition: { type: 'objective', objectiveId: 'a2_piedra', state: 'completed' },
      effects: [{ type: 'objective', objectiveId: 'a2_obra', state: 'activate', announce: true }],
    },
    {
      id: 't_obra',
      condition: { type: 'objective', objectiveId: 'a2_obra', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'ciudad' },
        {
          type: 'act',
          kicker: 'Acto III · Agosto de 1536',
          title: 'El cerco',
          image: 'media/lima/intro-rimac.webp',
          text: 'Las columnas de socorro al Cusco se pierden en la sierra. Quizu Yupanqui baja de los cerros con el ejército de Manco Inca. Lima debe resistir. Los falconetes de la hueste se suman a la defensa del llano.',
        },
        { type: 'objective', objectiveId: 'a3_cerco', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a3_curacas', state: 'activate', announce: true },
        // The artillery is documented for the 1536 siege, not for the 1535 foundation: it joins with Act III.
        {
          type: 'reinforce',
          owner: 0,
          units: [{ kind: UnitKind.ARTILLERY, count: 2 }],
          pos: { dx: LIMA_BASE.x, dz: LIMA_BASE.z },
          radius: 10,
        },
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.INCA_WARRIOR, count: 8 },
            { kind: UnitKind.INCA_SLINGER, count: 4 },
          ],
          formation: 'host',
          tactic: { kind: 'barrage', seconds: 12, standoff: 25 },
          pos: { dx: LIMA_ENEMY.x, dz: LIMA_ENEMY.z },
          radius: 10,
          // The siege column marches on the city: «Sostén Lima» was an uncontested wait otherwise.
          target: PLAZA,
        },
      ],
    },
    {
      // Two more assaults while the city holds, not an endless stream.
      id: 't_asalto',
      condition: { type: 'objective', objectiveId: 'a3_cerco', state: 'activate' },
      repeat: true,
      cooldown: 35,
      maxFires: 2,
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.INCA_WARRIOR, count: 3 },
            { kind: UnitKind.INCA_SLINGER, count: 1 },
          ],
          formation: 'host',
          tactic: { kind: 'barrage', seconds: 12, standoff: 25 },
          spawn: { dx: LIMA_ENEMY.x - 10, dz: LIMA_ENEMY.z + 12 },
          pos: { dx: LIMA_ENEMY.x, dz: LIMA_ENEMY.z },
          radius: 8,
          target: PLAZA,
        },
      ],
    },
    {
      id: 't_cerco',
      condition: { type: 'objective', objectiveId: 'a3_cerco', state: 'completed' },
      effects: [
        {
          type: 'act',
          kicker: 'Acto IV · El llano',
          title: 'La ruptura',
          image: 'media/lima/intro-cerco.webp',
          text: 'El asalto se detiene en el llano. Las crónicas cuentan que Quizu murió en su ataque a la ciudad, cargado por la caballería; en el juego, el cerco se rompe tomando su campamento en los cerros.',
        },
        { type: 'objective', objectiveId: 'a4_ruptura', state: 'activate', announce: true },
        // Two relief columns reach the camp from the sierra: the break-out meets them there.
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.INCA_WARRIOR, count: 4 },
            { kind: UnitKind.INCA_SLINGER, count: 2 },
          ],
          formation: 'host',
          spawn: LIMA_RELIEF_ENTRY,
          pos: { dx: LIMA_ENEMY.x, dz: LIMA_ENEMY.z },
          radius: 10,
          objective: 'position',
        },
      ],
    },
    {
      id: 't_curacas',
      condition: { type: 'objective', objectiveId: 'a3_curacas', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Pizarro',
          duration: 7,
          text: '—Llega la gente que envía Contarhuacho desde Huaylas. Sin ellos, Lima no aguanta.',
        },
        {
          type: 'reinforce',
          owner: 0,
          units: [{ kind: UnitKind.INCA_WARRIOR, count: 12 }],
          formation: 'column',
          pos: PLAZA,
          radius: 10,
        },
      ],
    },
  ],
};
