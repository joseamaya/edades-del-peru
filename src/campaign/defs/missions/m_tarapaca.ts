import { Era, CivId, HistoricalPeriod, UnitKind, BuildingKind } from '../../../core/types';
import { TARAPACA_HEIGHTFIELD } from '../../../model/defs/tarapacaHeightmap';
import {
  TARAPACA_CITY_ANCHOR,
  TARAPACA_HEIGHTS_ANCHOR,
  TARAPACA_PACHICA_ANCHOR,
} from '../../../model/defs/republicCity';
import { TARAPACA_CONVOY_FRONT, TARAPACA_RANCHO_FRONT } from '../../../model/defs/tarapacaWorks';
import type { MissionDef } from '../../types';

// Tarapacá: the village in the quebrada, the heights held by the Chilean columns and the Pachica road.
const TARAPACA_VILLAGE = TARAPACA_CITY_ANCHOR;
// The hold anchor is the village centre; the column marches to a walkable point inside the plaza so its
// path (and the melee around it) is not pinned to the decorative house geometry.
const TARAPACA_VILLAGE_EDGE = { x: TARAPACA_VILLAGE.x + 10, z: TARAPACA_VILLAGE.z } as const;
const TARAPACA_HEIGHTS = TARAPACA_HEIGHTS_ANCHOR;
const TARAPACA_PACHICA = TARAPACA_PACHICA_ANCHOR;
const TARAPACA_ARICA = { x: 150, z: 36 } as const;
const TARAPACA_ENEMY = { x: 210, z: 64 } as const;
// The three Chilean columns enter from different edges; none starts on the objective.
const TARAPACA_COLUMN_EAST = { x: 142, z: 168 } as const;
const TARAPACA_COLUMN_NORTH = { x: 200, z: 54 } as const;
const TARAPACA_COLUMN_SOUTH = { x: 214, z: 222 } as const;
// Bends of the columns on the cinema map: the arrows follow the valley, and the film and the map agree.
const TARAPACA_ROUTE_NORTH_BEND = { x: 186, z: 88 } as const;
const TARAPACA_ROUTE_SOUTH_BEND = { x: 196, z: 176 } as const;
const TARAPACA_ROUTE_REFUERZO_BEND = { x: 150, z: 186 } as const;
/** The rancho and the convoy: the food is delivered here and the crew works. */
const RANCHO = { dx: TARAPACA_RANCHO_FRONT.x, dz: TARAPACA_RANCHO_FRONT.z } as const;
const CONVOY = { dx: TARAPACA_CONVOY_FRONT.x, dz: TARAPACA_CONVOY_FRONT.z } as const;
/** A work turn: the crew eats while it works. */
const WORK_TURN = { consume: { resource: 'food', perSecond: 1.5 } } as const;

export const mTarapaca: MissionDef = {
  id: 'm_tarapaca',
  commanders: ['buendia', 'caceres'],
  title: 'La quebrada',
  subtitle: 'Tarapacá · 27 de noviembre de 1879',
  history:
    'Tras perder el mar y ser derrotado en San Francisco (19 de noviembre), el ejército peruano se repliega por el desierto hasta el oasis de Tarapacá. El 27 de noviembre de 1879, tres columnas chilenas atacan las alturas y el pueblo de la quebrada.\n' +
    'La resistencia peruana, sin caballería ni artillería, toma los cañones Krupp de la columna de las alturas y recibe refuerzos desde Pachica. La victoria táctica no cambia el curso de la guerra: la provincia se pierde y el ejército se retira por la sierra hasta Arica.',
  victory:
    'La quebrada queda en manos peruanas y se capturan cañones chilenos. La victoria es táctica: la provincia se pierde y la retirada, quebrada arriba y por la sierra, lleva al ejército hasta Arica.',
  defeat:
    'Las columnas chilenas toman el pueblo y las alturas. La resistencia se deshace en la quebrada y la retirada hacia Arica se vuelve una huida.',
  period: HistoricalPeriod.REPUBLIC,
  periodNote: 'Campaña de Tarapacá · 1879',
  narrator: 'Defensores de Tarapacá',
  playerCiv: CivId.REPUBLIC,
  enemyCiv: CivId.CHILE,
  playerName: 'Ejército del Perú',
  enemyName: 'Ejército de Chile',
  region: 'south_coast',
  map: { seed: 1879, type: 'coast', size: 256 },
  layout: {
    labels: [
      { text: 'Tarapacá', x: TARAPACA_VILLAGE.x / 256, z: TARAPACA_VILLAGE.z / 256, kind: 'settlement' },
      { text: 'Quebrada de Tarapacá', x: 132 / 256, z: 128 / 256, kind: 'region' },
      { text: 'Alturas de Tarapacá', x: TARAPACA_HEIGHTS.x / 256, z: TARAPACA_HEIGHTS.z / 256, kind: 'region' },
      { text: 'Pachica', x: TARAPACA_PACHICA.x / 256, z: TARAPACA_PACHICA.z / 256, kind: 'settlement' },
      { text: 'Camino de la sierra a Arica', x: TARAPACA_ARICA.x / 256, z: TARAPACA_ARICA.z / 256, kind: 'region' },
    ],
    // The battle opens in the village itself: there is no generic town and no rear base.
    base: { x: TARAPACA_VILLAGE.x / 256, z: TARAPACA_VILLAGE.z / 256 },
    opening: { x: TARAPACA_VILLAGE.x / 256, z: TARAPACA_VILLAGE.z / 256 },
    enemyBase: { x: TARAPACA_ENEMY.x / 256, z: TARAPACA_ENEMY.z / 256 },
    discoveries: [],
    terrain: {
      flats: [
        { name: 'Pueblo de Tarapacá', x: TARAPACA_VILLAGE.x / 256, z: TARAPACA_VILLAGE.z / 256, rx: 0.14, rz: 0.11 },
        { name: 'Quebrada de Tarapacá', x: 132 / 256, z: 128 / 256, rx: 0.09, rz: 0.07 },
      ],
    },
    site: {
      id: 'tarapaca_site',
      // The village pad is flat at 6.942 m in the mission heightfield; the test pins the pair.
      y: 6.942,
      heightField: TARAPACA_HEIGHTFIELD,
      focus: { x: TARAPACA_VILLAGE.x / 256, z: TARAPACA_VILLAGE.z / 256 },
      keepout: [
        { x: TARAPACA_VILLAGE.x / 256, z: TARAPACA_VILLAGE.z / 256, rx: 0.095, rz: 0.075 },
        { x: TARAPACA_PACHICA.x / 256, z: TARAPACA_PACHICA.z / 256, rx: 0.06, rz: 0.05 },
      ],
      buildKeepout: [{ x: TARAPACA_VILLAGE.x / 256, z: TARAPACA_VILLAGE.z / 256, rx: 0.095, rz: 0.075 }],
    },
    roads: [
      {
        from: { dx: TARAPACA_VILLAGE.x, dz: TARAPACA_VILLAGE.z },
        to: { dx: TARAPACA_HEIGHTS.x, dz: TARAPACA_HEIGHTS.z },
        width: 3,
      },
      {
        from: { dx: TARAPACA_VILLAGE.x, dz: TARAPACA_VILLAGE.z },
        to: { dx: TARAPACA_PACHICA.x, dz: TARAPACA_PACHICA.z },
        width: 3,
      },
      {
        from: { dx: TARAPACA_VILLAGE.x, dz: TARAPACA_VILLAGE.z },
        to: { dx: TARAPACA_ARICA.x, dz: TARAPACA_ARICA.z },
        width: 2,
      },
    ],
  },
  // Atacama: ochre ground, no palms and only a trace of scrub. The regional south-coast profile is
  // already arid, but its palette and coastal vegetation still read green from the RTS camera. The oasis of
  // the quebrada floor is painted in the heightfield (scripts/build_geographic_heightmaps.py).
  mapOverrides: {
    climate: { aridity: 1, moisture: 0.12, temperature: 0.9 },
    vegetation: {
      density: 0,
      variants: { broad: 0 },
      groundCover: 0,
      groundCoverWeights: { grass: 0, ichu: 0, fern: 0, pebble: 1.6, gravel: 1.2 },
    },
    // A single-day battle needs no harvestable ring and no generic fields: keep the quebrada bare.
    // `scatter: 0` is what actually stops the resource pass (all-zero weights already skip the kinds). The
    // army's food comes from the oasis's chacras beside its headquarters (`start.buildings`).
    resources: { tree: 0, mine: 0, well: 0, berry: 0, hunt: 0, fishing: 0, scatter: 0 },
    culturalLandscape: null,
    groundTint: '#d8b07a',
  },
  atmosphere: { fogDensity: 0.0018, sunWarmth: 1.16, skyTint: '#e6d2b0' },
  timeOfDay: 'morning',
  startingEra: Era.REPUBLIC,
  // 256 m / (2.4 m/s × 0.75) ≈ 2:22, the model-mission crossing band.
  unitSpeedScale: 0.75,
  // A battle of one day: the army lives off its train and the oasis, not a settlement economy. Its rations
  // are short (the deliveries outweigh them), as they were after San Francisco.
  startingResources: { food: 60, wood: 0, silver: 0, stone: 0 },
  start: {
    // The army is deployed in the village; neither side raises a base or a generic opening crew.
    playerBase: false,
    enemyBase: false,
    openingUnits: false,
    // The army's headquarters on the quebrada floor and two of the oasis's chacras beside it: the train's
    // rabonas and arrieros harvest them for the rancho and the convoy. They start beside it, out of the
    // first column's road.
    buildings: [
      { kind: BuildingKind.CENTER, dx: -18, dz: -26, tag: 'cuartel_tarapaca' },
      { kind: BuildingKind.FARM, dx: -32, dz: -26, tag: 'chacra' },
      { kind: BuildingKind.FARM, dx: -18, dz: -40, tag: 'chacra' },
    ],
    units: [
      { kind: UnitKind.WORKER, dx: -8, dz: -24, count: 6 },
      { kind: UnitKind.REPUBLICA_DEFENSOR, dx: 0, dz: 0, count: 16, stance: 'defensivo' },
      { kind: UnitKind.RIFLEMAN, dx: 3, dz: 2, count: 6, stance: 'defensivo' },
      { kind: UnitKind.SOLDIER, dx: -3, dz: 2, count: 8, stance: 'defensivo' },
      // Cáceres commands from the rear of the village, behind the line: the village hold is the
      // objective, not a race to put the protected commander in front of the first Chilean volley.
      { kind: UnitKind.RIFLEMAN, dx: -2, dz: 22, count: 1, tag: 'caceres', stance: 'defensivo' },
    ],
  },
  enemy: { active: true, difficulty: 'normal', aggression: 0.9, economy: false, attacks: false },
  tutorial: true,
  modelMission: true,
  epilogueImage: 'media/tarapaca/intro-epilogo.webp',
  // Played as a letterboxed film: two in-engine stills and a campaign map drawn from this terrain. The map
  // uses the battle's own geometry (the columns' entry points and objectives), so what the player sees
  // here is what the mission will throw at them. It does not tell the outcome: the epilogue does.
  introStyle: 'cinema',
  intro: [
    {
      kicker: 'Tarapacá · 27 de noviembre de 1879',
      title: 'La quebrada',
      text: 'Tras perder el mar y ser derrotado en San Francisco (19 de noviembre), el ejército peruano se repliega por el desierto hasta el oasis de Tarapacá, con poca agua y menos comida. Sin caballería ni artillería, la defensa se apoya en el pueblo y en las alturas de la quebrada.',
      seconds: 17,
      source: 'docs/historia/campanas/tarapaca.md',
      image: 'media/tarapaca/cine-quebrada.webp',
      motion: 'push',
    },
    {
      kicker: 'El plan chileno',
      title: 'Tres columnas',
      text: 'Arteaga divide su fuerza en tres columnas. La de Santa Cruz, extraviada en la niebla, aparece en las alturas; Ramírez avanza por el fondo de la quebrada sobre el pueblo, y Arteaga por el borde. Desde Pachica pueden llegar refuerzos.',
      seconds: 14,
      source: 'docs/historia/campanas/tarapaca.md',
      map: {
        // The theatre, wide enough to hold the columns' real entry points (the easternmost is at z 222).
        view: { x: 28, z: 16, size: 208 },
        marks: [
          { x: TARAPACA_VILLAGE.x, z: TARAPACA_VILLAGE.z - 9, label: 'Tarapacá', side: 'place' },
          { x: TARAPACA_HEIGHTS.x, z: TARAPACA_HEIGHTS.z - 9, label: 'Alturas', side: 'place' },
          { x: TARAPACA_PACHICA.x + 4, z: TARAPACA_PACHICA.z - 7, label: 'Pachica', side: 'place' },
          { x: TARAPACA_ARICA.x, z: TARAPACA_ARICA.z + 6, label: 'Camino de la sierra a Arica', side: 'place' },
          { x: TARAPACA_VILLAGE.x - 4, z: TARAPACA_VILLAGE.z + 8, label: 'Perú', side: 'player', delay: 0.6 },
        ],
        routes: [
          {
            side: 'enemy',
            label: 'Ramírez',
            points: [
              { x: TARAPACA_COLUMN_EAST.x, z: TARAPACA_COLUMN_EAST.z },
              { x: TARAPACA_VILLAGE_EDGE.x, z: TARAPACA_VILLAGE_EDGE.z },
            ],
            delay: 1.2,
          },
          {
            side: 'enemy',
            label: 'Santa Cruz',
            points: [
              { x: TARAPACA_COLUMN_NORTH.x, z: TARAPACA_COLUMN_NORTH.z },
              { x: TARAPACA_ROUTE_NORTH_BEND.x, z: TARAPACA_ROUTE_NORTH_BEND.z },
              { x: TARAPACA_HEIGHTS.x + 6, z: TARAPACA_HEIGHTS.z - 6 },
            ],
            delay: 3,
          },
          {
            side: 'enemy',
            label: 'Arteaga',
            points: [
              { x: TARAPACA_COLUMN_SOUTH.x, z: TARAPACA_COLUMN_SOUTH.z },
              { x: TARAPACA_ROUTE_SOUTH_BEND.x, z: TARAPACA_ROUTE_SOUTH_BEND.z },
              { x: TARAPACA_HEIGHTS.x + 8, z: TARAPACA_HEIGHTS.z + 8 },
            ],
            delay: 4.8,
          },
          {
            side: 'player',
            label: 'Refuerzos',
            dashed: true,
            points: [
              { x: TARAPACA_PACHICA.x, z: TARAPACA_PACHICA.z },
              { x: TARAPACA_ROUTE_REFUERZO_BEND.x, z: TARAPACA_ROUTE_REFUERZO_BEND.z },
              { x: TARAPACA_VILLAGE.x + 8, z: TARAPACA_VILLAGE.z + 6 },
            ],
            delay: 6.4,
          },
        ],
      },
    },
    {
      kicker: 'Tu mando',
      title: 'Sostén el pueblo',
      text: 'Cáceres manda la 2.ª División a pie. Aguanta a la columna de Ramírez en el pueblo, sube a tomar las alturas y mantén vivo al ejército: la quebrada se defiende con la línea que no se rompe.',
      seconds: 13,
      source: 'docs/historia/campanas/tarapaca.md',
      image: 'media/tarapaca/cine-linea.webp',
      motion: 'pan-right',
    },
  ],
  // The field force is fixed: the opening units and the Pachica/captured-gun reinforcements are scripted.
  allowedUnits: [],
  // No settlement construction and no research: the mission is a single-day battle, not a founding scenario.
  allowedBuildings: [],
  allowedTechs: [],
  buildingNames: { [BuildingKind.CENTER]: 'Cuartel general', [BuildingKind.FORTRESS]: 'Fortín' },
  unitNames: {
    [UnitKind.REPUBLICA_DEFENSOR]: 'Defensor de Tarapacá',
    [UnitKind.SOLDIER]: 'Infante a la bayoneta',
    [UnitKind.WORKER]: 'Arriero',
    [UnitKind.ARTILLERY]: 'Cañón Krupp',
  },
  unitDescriptions: {
    [UnitKind.SOLDIER]: 'Infantería del Zepita y el 2 de Mayo que carga a la bayoneta: así se tomaron los Krupp.',
    [UnitKind.WORKER]: 'Arrieros y rabonas del tren del ejército: cargan los víveres, cocinan y arman las cargas.',
    [UnitKind.ARTILLERY]: 'Pieza de montaña Krupp de retrocarga, tomada a la columna de Santa Cruz.',
  },
  // His division opened the battle on the heights; in the game he is kept behind the line, because the
  // mission is lost if he falls.
  commanderNotes: {
    buendia: 'General en jefe · dirige la defensa del pueblo; no es una unidad del mapa',
    caceres:
      'Su división abrió el combate en las alturas; aquí manda desde la retaguardia: no lo lleves al asalto. Si cae, la misión se pierde.',
  },
  commanderRoles: { caceres: 'Perú · Tarapacá' },
  objectives: [
    // --- Act I: the village ---
    {
      id: 'a1_pueblo',
      kind: 'hold',
      pos: { dx: TARAPACA_VILLAGE.x, dz: TARAPACA_VILLAGE.z },
      radius: 20,
      time: 90,
      minUnits: 6,
      title: 'Acto I · Sostén el pueblo de Tarapacá',
    },
    // --- Act II: the heights ---
    {
      id: 'a2_alturas',
      kind: 'reach',
      pos: { dx: TARAPACA_HEIGHTS.x, dz: TARAPACA_HEIGHTS.z },
      radius: 20,
      // The heights are held by the second column: arriving is not taking them, the crest must be cleared.
      // A wider clear radius stops a defender from stepping off the crest and letting the objective count.
      clearEnemies: true,
      clearRadius: 30,
      hidden: true,
      requires: 'a1_pueblo',
      title: 'Acto II · Toma las alturas de la quebrada',
    },
    {
      id: 'a2_pachica',
      kind: 'reach',
      pos: { dx: TARAPACA_PACHICA.x, dz: TARAPACA_PACHICA.z },
      radius: 10,
      optional: true,
      hidden: true,
      title: 'Enlaza con la columna de Pachica',
      reward: '8 soldados de la columna de Pachica',
    },
    // --- Act III: the midday pause and the afternoon ---
    {
      id: 'a3_viveres',
      kind: 'deliver',
      resource: 'food',
      count: 400,
      step: 50,
      heritageId: 'tarapaca_rancho',
      pos: RANCHO,
      radius: 12,
      hidden: true,
      requires: 'a2_alturas',
      title: 'Acto III · Lleva 400 de comida al rancho del oasis',
    },
    {
      id: 'a3_rancho',
      kind: 'hold',
      pos: RANCHO,
      radius: 10,
      unitKind: UnitKind.WORKER,
      time: 35,
      ...WORK_TURN,
      afterPhase: 'rancho',
      hidden: true,
      requires: 'a3_viveres',
      title: 'Acto III · Levanta el rancho: mantén arrieros en las raciones',
    },
    {
      id: 'a3_resistir',
      kind: 'hold',
      pos: { dx: TARAPACA_HEIGHTS.x, dz: TARAPACA_HEIGHTS.z },
      radius: 22,
      time: 75,
      minUnits: 4,
      hidden: true,
      requires: 'a3_rancho',
      title: 'Acto III · Domina las alturas: aguanta hasta que Chile se retire a la pampa',
    },
    // --- Act IV: the retreat ---
    {
      id: 'a4_viveres',
      kind: 'deliver',
      resource: 'food',
      count: 400,
      step: 50,
      heritageId: 'tarapaca_convoy',
      pos: CONVOY,
      radius: 12,
      hidden: true,
      requires: 'a3_resistir',
      title: 'Acto IV · Lleva 400 de comida al convoy de la retirada',
    },
    {
      id: 'a4_convoy',
      kind: 'hold',
      pos: CONVOY,
      radius: 10,
      unitKind: UnitKind.WORKER,
      time: 35,
      ...WORK_TURN,
      afterPhase: 'convoy',
      hidden: true,
      requires: 'a4_viveres',
      title: 'Acto IV · Arma el convoy: mantén arrieros en las cargas',
    },
    {
      id: 'a4_retirada',
      kind: 'reach',
      entityTag: 'caceres',
      pos: { dx: TARAPACA_ARICA.x, dz: TARAPACA_ARICA.z },
      radius: 16,
      hidden: true,
      requires: 'a4_convoy',
      title: 'Acto IV · Retira el ejército por la sierra hacia Arica',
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
      condition: { type: 'time', seconds: 8 },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Cáceres',
          duration: 9,
          text: '—Mi sector no tiene caballería ni cañones. Aguante el pueblo y suba a las alturas: el que domina la quebrada domina el campo.',
        },
      ],
    },
    {
      // Ramírez's column comes up the quebrada floor onto the village. It enters east of the village and
      // marches in; it never materialises on the hold position. The delay gives the player time to read
      // the card and the briefing, see the line and place the squads before contact. (Historically the fight
      // on the heights opened first, around 8:00; the acts play the two sectors in turn.)
      id: 't_apertura',
      condition: { type: 'time', seconds: 20 },
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.CHILE_INFANTE, count: 8 },
            { kind: UnitKind.RIFLEMAN, count: 2 },
          ],
          formation: 'open',
          tactic: { kind: 'volley', seconds: 15, standoff: 14 },
          spawn: { dx: TARAPACA_COLUMN_EAST.x, dz: TARAPACA_COLUMN_EAST.z },
          pos: { dx: TARAPACA_VILLAGE_EDGE.x, dz: TARAPACA_VILLAGE_EDGE.z },
          radius: 5,
          target: { dx: TARAPACA_VILLAGE_EDGE.x, dz: TARAPACA_VILLAGE_EDGE.z },
        },
      ],
    },
    {
      id: 't_pachica',
      condition: { type: 'objective', objectiveId: 'a2_pachica', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Cáceres',
          duration: 8,
          text: '—Pachica está avisada: su vanguardia ya está aquí, y Herrera y Dávila vienen en marcha. Toma las alturas mientras llegan.',
        },
        {
          type: 'reinforce',
          owner: 0,
          units: [{ kind: UnitKind.REPUBLICA_DEFENSOR, count: 8 }],
          formation: 'open',
          pos: { dx: TARAPACA_PACHICA.x, dz: TARAPACA_PACHICA.z },
          radius: 8,
        },
      ],
    },
    {
      id: 't_pueblo',
      condition: { type: 'objective', objectiveId: 'a1_pueblo', state: 'completed' },
      effects: [
        {
          type: 'act',
          kicker: 'Acto II · Las alturas',
          title: 'Los Krupp de Santa Cruz',
          image: 'media/tarapaca/intro-alturas.webp',
          text: 'En las alturas, la columna de Santa Cruz emplaza sus cañones Krupp. La división de Cáceres —batallones Zepita y 2 de Mayo— sube a tomarlos. A Pachica sale un propio para llamar a las divisiones de Herrera y Dávila.',
        },
        { type: 'objective', objectiveId: 'a2_alturas', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a2_pachica', state: 'activate' },
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.CHILE_INFANTE, count: 12 },
            { kind: UnitKind.RIFLEMAN, count: 2 },
            { kind: UnitKind.CAVALRY, count: 2 },
          ],
          formation: 'open',
          tactic: { kind: 'flank', seconds: 25, standoff: 18, share: 0.35, reach: 26 },
          spawn: { dx: TARAPACA_COLUMN_NORTH.x, dz: TARAPACA_COLUMN_NORTH.z },
          pos: { dx: TARAPACA_HEIGHTS.x, dz: TARAPACA_HEIGHTS.z },
          radius: 7,
          target: { dx: TARAPACA_HEIGHTS.x, dz: TARAPACA_HEIGHTS.z },
        },
      ],
    },
    {
      id: 't_alturas',
      condition: { type: 'objective', objectiveId: 'a2_alturas', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'rancho_obras' },
        {
          type: 'act',
          kicker: 'Acto III · Mediodía',
          title: 'La pausa',
          image: 'media/tarapaca/intro-rancho.webp',
          text: 'Las alturas y los cañones Krupp quedan en manos peruanas. Al mediodía el combate se detiene: los dos ejércitos están agotados y los chilenos bajan a beber a la quebrada. En el juego, lleva comida al rancho del oasis y que la tropa coma antes de volver al combate por la tarde.',
        },
        { type: 'objective', objectiveId: 'a3_viveres', state: 'activate', announce: true },
        {
          type: 'reinforce',
          owner: 0,
          units: [{ kind: UnitKind.ARTILLERY, count: 2 }],
          pos: { dx: TARAPACA_HEIGHTS.x, dz: TARAPACA_HEIGHTS.z },
          radius: 10,
        },
        { type: 'camera', pos: RANCHO, seconds: 2.5 },
      ],
    },
    {
      id: 't_rancho',
      condition: { type: 'objective', objectiveId: 'a3_viveres', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Cáceres',
          duration: 7,
          text: '—Las raciones están en el rancho. Que la tropa coma por turnos; la línea no baja de las alturas.',
        },
        { type: 'objective', objectiveId: 'a3_rancho', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_tarde',
      condition: { type: 'objective', objectiveId: 'a3_rancho', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'rancho' },
        {
          type: 'dialogue',
          speaker: 'Cáceres',
          duration: 8,
          text: '—Herrera y Dávila han llegado de Pachica. Los chilenos beben y descansan en la quebrada, creyendo ganada la jornada: volvemos al ataque.',
        },
        {
          // The Pachica divisions (Herrera, Dávila) were called when the battle opened and fought in the
          // afternoon: the Peruvian side was the reinforced one.
          type: 'reinforce',
          owner: 0,
          units: [{ kind: UnitKind.REPUBLICA_DEFENSOR, count: 12 }],
          formation: 'open',
          pos: { dx: TARAPACA_VILLAGE.x, dz: TARAPACA_VILLAGE.z },
          radius: 8,
        },
        { type: 'objective', objectiveId: 'a3_resistir', state: 'activate', announce: true },
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.CHILE_INFANTE, count: 12 },
            { kind: UnitKind.RIFLEMAN, count: 4 },
            { kind: UnitKind.CAVALRY, count: 2 },
            { kind: UnitKind.ARTILLERY, count: 1 },
          ],
          formation: 'open',
          tactic: { kind: 'volley', seconds: 15, standoff: 14 },
          spawn: { dx: TARAPACA_COLUMN_SOUTH.x, dz: TARAPACA_COLUMN_SOUTH.z },
          pos: { dx: TARAPACA_HEIGHTS.x, dz: TARAPACA_HEIGHTS.z },
          radius: 7,
          target: { dx: TARAPACA_HEIGHTS.x, dz: TARAPACA_HEIGHTS.z },
        },
      ],
    },
    {
      id: 't_resistir',
      condition: { type: 'objective', objectiveId: 'a3_resistir', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'convoy_obras' },
        {
          type: 'act',
          kicker: 'Acto IV · Noche del 27 de noviembre',
          title: 'La retirada',
          image: 'media/tarapaca/intro-convoy.webp',
          text: 'La quebrada es peruana, pero la provincia no: el ejército no tiene con qué sostenerla. Eleuterio Ramírez ha muerto en el pueblo y los cañones tomados se entierran por falta de mulas. Esa misma noche emprende la retirada hacia Arica por la sierra, veinte días de marcha. Lleva víveres al convoy y arma las cargas.',
        },
        { type: 'objective', objectiveId: 'a4_viveres', state: 'activate', announce: true },
        { type: 'camera', pos: CONVOY, seconds: 2.5 },
      ],
    },
    {
      id: 't_convoy',
      condition: { type: 'objective', objectiveId: 'a4_viveres', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Cáceres',
          duration: 7,
          text: '—Los víveres están en el camino. Que armen las cargas: la sierra es larga y no hay agua.',
        },
        { type: 'objective', objectiveId: 'a4_convoy', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_marcha',
      condition: { type: 'objective', objectiveId: 'a4_convoy', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'convoy' },
        {
          type: 'dialogue',
          speaker: 'Cáceres',
          duration: 9,
          text: '—La quebrada es nuestra, pero la provincia no. No hay mulas para los cañones: que los entierren. El general ordena la retirada por la sierra.',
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
          text: '—Arica nos espera. La victoria de hoy no salva Tarapacá, pero el ejército sigue en pie.',
        },
      ],
    },
  ],
};
