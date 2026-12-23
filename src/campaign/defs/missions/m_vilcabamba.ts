import { Era, CivId, HistoricalPeriod, UnitKind, BuildingKind } from '../../../core/types';
import { VILCABAMBA_HEIGHTFIELD, VILCABAMBA_RIVER_PATH } from '../../../model/defs/vilcabambaHeightmap';
import { VILCABAMBA_REFUGE_FIRES } from '../../../model/defs/wariChancaCity';
import { VILCABAMBA_FARDOS_FRONT, VILCABAMBA_GALGAS_REAR } from '../../../model/defs/vilcabambaWorks';
import type { MissionDef } from '../../types';

// Vilcabamba 1572: Huayna Pucará, the burning refuge and the escape route to the lower Urubamba.
const VILCABAMBA_SIZE = 320;
// The historical core keeps its authored positions; the 320 m map grows around it (see
// scripts/build_geographic_heightmaps.py). These are world metres on the 320 m field.
const VILCABAMBA_REFUGE = { x: 180, z: 97 } as const;
// The defended crest between the galgas terrace and the refuge's north wall.
const VILCABAMBA_FORT = { x: 176, z: 84 } as const;
const VILCABAMBA_SOUTH_GATE = { x: 180, z: 112 } as const;
// The settlement label sits below the refuge's south gate, clear of the Huayna Pucará name.
const VILCABAMBA_TOWN_LABEL = { x: VILCABAMBA_SOUTH_GATE.x - 2, z: VILCABAMBA_SOUTH_GATE.z } as const;
const VILCABAMBA_CAMP = { x: 96, z: 176 } as const;
// The depot the court gathers into: the camp's store, a few metres off the centre.
const VILCABAMBA_DEPOT = { x: VILCABAMBA_CAMP.x + 10, z: VILCABAMBA_CAMP.z + 8 } as const;
const VILCABAMBA_ENEMY = { x: 210, z: 60 } as const;
const VILCABAMBA_ESCAPE = { x: 64, z: 276 } as const;
const VILCABAMBA_RALLY = { x: 116, z: 214 } as const;
const VILCABAMBA_RETAGUARDIA = { x: 112, z: 205 } as const;
// Where the Cusco road leaves the valley, north-east of Arbieto's camp.
const VILCABAMBA_CUSCO_ROAD = { x: 272, z: 48 } as const;
// The court's way out of the refuge, where the escape road leaves for the lower Urubamba (Act III):
// past the cargo ramada, so the evacuation is a march and not a step from the porters.
const VILCABAMBA_EXIT = { x: 156, z: 150 } as const;
// The column is met on the road below the galgas; the kill zone is where the boulders fall.
const VILCABAMBA_ACCESS = { x: 186, z: 72 } as const;
const VILCABAMBA_KILL_ZONE = { x: 190, z: 74 } as const;
const VILCABAMBA_EAST_TRAIL = { x: 236, z: 118 } as const;
const VILCABAMBA_RAID_TRAIL = { x: 206, z: 112 } as const;
const at = (p: { x: number; z: number }) => ({ dx: p.x, dz: p.z });
const VILCABAMBA_FORT_POINT = at(VILCABAMBA_FORT);

// The stone quarry the court works in Act I, west of the Chontabamba and around its camp.
const VILCABAMBA_QUARRIES = [
  { x: 110, z: 150 },
  { x: 105, z: 195 },
  { x: 100, z: 200 },
] as const;
const VILCABAMBA_QUARRY_CENTER = {
  x: VILCABAMBA_QUARRIES.reduce((sum, q) => sum + q.x, 0) / VILCABAMBA_QUARRIES.length,
  z: VILCABAMBA_QUARRIES.reduce((sum, q) => sum + q.z, 0) / VILCABAMBA_QUARRIES.length,
} as const;
const VILCABAMBA_QUARRY_RADIUS = 32;

// The river's centreline is generated (it meanders): the labels and the ford anchors read it, never
// copy a constant.
const riverAt = (z: number) =>
  VILCABAMBA_RIVER_PATH.reduce((best, p) => (Math.abs(p[1]! - z) < Math.abs(best[1]! - z) ? p : best));
const VILCABAMBA_RIVER = riverAt(141);
const VILCABAMBA_URUBAMBA = riverAt(232);
const VILCABAMBA_FORD = { dx: riverAt(178)[0], dz: 178 } as const;
const VILCABAMBA_NORTH_FORD = { dx: riverAt(140)[0], dz: 140 } as const;

// The works' pads: the galgas terrace on the spur, the ramada by the refuge's south gate.
const GALGAS = { dx: VILCABAMBA_GALGAS_REAR.x, dz: VILCABAMBA_GALGAS_REAR.z } as const;
const FARDOS = { dx: VILCABAMBA_FARDOS_FRONT.x, dz: VILCABAMBA_FARDOS_FRONT.z } as const;

// A work turn is a worker hold that eats from the stores (Caral's pattern): the crew's food plus the
// materials the depot gives up as the timer runs. No hand-over at the site.
const CREW_FOOD = 1.5;
const CARGO_CREW_FOOD = 1.0;
const GALGAS_TURN = 20;
const FARDOS_TURN = 15;

const norm = (x: number, z: number) => ({ x: x / VILCABAMBA_SIZE, z: z / VILCABAMBA_SIZE });
const scaled = (x: number, z: number, rx: number, rz: number) => ({
  ...norm(x, z),
  rx: rx / VILCABAMBA_SIZE,
  rz: rz / VILCABAMBA_SIZE,
});
const rect = (name: string, x: number, z: number, rx: number, rz: number) => ({ name, ...scaled(x, z, rx, rz) });
const keep = (x: number, z: number, rx: number, rz: number) => scaled(x, z, rx, rz);
const grove = (x: number, z: number, rx: number, rz: number, count: number, minHeight: number) => ({
  ...scaled(x, z, rx, rz),
  count,
  minHeight,
});
// A work turn: the crew eats while the depot gives up the turn's materials. One shape for all four.
const workTurn = (
  time: number,
  foodPerSecond: number,
  materials: { stone?: number; wood?: number; food?: number },
) => ({
  time,
  consume: { resource: 'food' as const, perSecond: foodPerSecond, store: BuildingKind.MILL, materials },
});

export const mVilcabamba: MissionDef = {
  id: 'm_vilcabamba',
  commanders: ['tupac_amaru_i', 'curi_paucar'],
  title: 'El último Inca',
  subtitle: 'Vilcabamba · 1572',
  history:
    'En 1571 muere Titu Cusi y le sucede su hermano Túpac Amaru I. A comienzos de 1572 los incas matan a Atilano de Anaya, enviado del virrey, y en abril Francisco de Toledo declara la guerra a Vilcabamba. La expedición de Martín Hurtado de Arbieto, con aliados cañaris y chachapoyas, mestizos y nobles del Cusco, entra en la selva y combate en Huayna Pucará.\n' +
    'El 24 de junio la expedición entra en Vilcabamba y la encuentra desierta y humeante: la corte y sus habitantes la han incendiado antes de huir. Túpac Amaru I huye hacia el bajo Urubamba y es capturado; el epílogo cuenta su ejecución en el Cusco el 24 de septiembre. La misión no cambia el desenlace: se juega la resistencia, la evacuación y la huida de la corte.\n' +
    'Mapa comprimido: Huayna Pucará, a unos dos días del refugio en la documentación, se dibuja junto a él para hacer jugable el episodio; la entrada de la expedición se sitúa al noreste, aunque venía de Vitcos y Pampaconas. No es una planta arqueológica.',
  victory:
    'La corte sale de Vilcabamba antes de que llegue la expedición. Durante semanas evita a los españoles en la selva, pero sus miembros son capturados uno a uno; Martín García Óñez de Loyola alcanza a Túpac Amaru I más allá de Momorí. El epílogo cuenta su ejecución y el fin del Estado neoinca.',
  defeat:
    'La defensa de Huayna Pucará se quiebra y la corte no logra salir. La expedición de Toledo entra en Vilcabamba; semanas después, la corte y Túpac Amaru I son capturados en la selva y el Inca es ejecutado en el Cusco.',
  outcome: 'retirada',
  period: HistoricalPeriod.VICEROYALTY,
  periodNote: 'Campaña de Vilcabamba · 1572',
  narrator: 'Vilcabamba',
  playerCiv: CivId.INCA,
  // The 1572 hueste: no regimental uniform and no «realistas» (an 1810–1824 term); Arbieto's column marched
  // with Cañari allies and Cusco nobles, fielded as Andean units in its waves.
  enemyCiv: CivId.HUESTE_INDIANA,
  playerName: 'Corte de Vilcabamba',
  enemyName: 'Expedición de Toledo',
  region: 'amazon',
  map: { seed: 1572, type: 'jungle', size: VILCABAMBA_SIZE },
  layout: {
    labels: [
      { text: 'Vilcabamba', ...norm(VILCABAMBA_TOWN_LABEL.x, VILCABAMBA_TOWN_LABEL.z), kind: 'settlement' },
      { text: 'Huayna Pucará', ...norm(VILCABAMBA_FORT.x, VILCABAMBA_FORT.z), kind: 'region' },
      // Espíritu Pampa lies on the Chontabamba, a tributary; the Urubamba is the escape route downstream.
      { text: 'Río Chontabamba', ...norm(VILCABAMBA_RIVER[0], VILCABAMBA_RIVER[1]), kind: 'water' },
      { text: 'Río Urubamba', ...norm(VILCABAMBA_URUBAMBA[0], VILCABAMBA_URUBAMBA[1]), kind: 'water' },
      { text: 'Bajo Urubamba', ...norm(VILCABAMBA_ESCAPE.x, VILCABAMBA_ESCAPE.z), kind: 'region' },
      { text: 'Camino a Cusco', ...norm(VILCABAMBA_CUSCO_ROAD.x, VILCABAMBA_CUSCO_ROAD.z), kind: 'region' },
    ],
    base: norm(VILCABAMBA_CAMP.x, VILCABAMBA_CAMP.z),
    opening: norm(130, 150),
    enemyBase: norm(VILCABAMBA_ENEMY.x, VILCABAMBA_ENEMY.z),
    // The stone the works need comes from outcrops around the court's camp, not from a stocked store.
    quarries: VILCABAMBA_QUARRIES.map((q) => ({ ...norm(q.x, q.z), amount: 300, scale: 2.4 })),
    discoveries: [],
    terrain: {
      flats: [
        rect('Valle de Vilcabamba', 134, 186, 51, 42),
        rect('Huayna Pucará', 176, 84, 40, 32),
        rect('Bajo Urubamba', 64, 276, 38, 32),
      ],
    },
    site: {
      id: 'vilcabamba_site',
      y: 5,
      heightField: VILCABAMBA_HEIGHTFIELD,
      focus: norm(VILCABAMBA_FORT.x, VILCABAMBA_FORT.z),
      // The refuge, and the court's works: the galgas terrace and the cargo ramada stay clear of the canopy.
      keepout: [
        keep(VILCABAMBA_REFUGE.x, VILCABAMBA_REFUGE.z, 24, 22),
        keep(172, 72, 13, 8),
        keep(164, 118, 10, 10),
        // The crossing and the final camp stay readable on the retreat: trees at the ford and the
        // rally would hide the court exactly where the player has to make decisions.
        keep(134, 178, 18, 20),
        keep(VILCABAMBA_ESCAPE.x, VILCABAMBA_ESCAPE.z, 24, 20),
      ],
      buildKeepout: [keep(VILCABAMBA_REFUGE.x, VILCABAMBA_REFUGE.z, 17, 15.5)],
    },
    // The three historical directions stay verbal on the map: the court's camp, the expedition's road
    // from Cusco, and the escape road to the lower Urubamba.
    roads: [
      {
        from: { dx: VILCABAMBA_CAMP.x, dz: VILCABAMBA_CAMP.z },
        to: { dx: VILCABAMBA_FORT.x, dz: VILCABAMBA_FORT.z },
        width: 3,
      },
      {
        from: { dx: VILCABAMBA_FORT.x, dz: VILCABAMBA_FORT.z },
        to: { dx: VILCABAMBA_ESCAPE.x, dz: VILCABAMBA_ESCAPE.z },
        width: 3,
      },
      {
        from: { dx: VILCABAMBA_FORT.x, dz: VILCABAMBA_FORT.z },
        to: { dx: VILCABAMBA_ENEMY.x, dz: VILCABAMBA_ENEMY.z },
        width: 3,
      },
      {
        from: { dx: VILCABAMBA_CUSCO_ROAD.x, dz: VILCABAMBA_CUSCO_ROAD.z },
        to: { dx: VILCABAMBA_ENEMY.x, dz: VILCABAMBA_ENEMY.z },
        width: 3,
        stonePath: true,
      },
    ],
    // The cloud-forest walls: visual-only canopy above the walkable band, so the valley reads closed
    // without adding gatherable trees or obstacles to the mission's economy and routes.
    groves: [
      grove(51, 160, 32, 115, 265, 7.5),
      grove(275, 144, 26, 106, 235, 8.5),
      grove(160, 26, 102, 16, 125, 7),
      grove(90, 290, 55, 22, 90, 8),
    ],
  },
  mapOverrides: {
    culturalLandscape: null,
    // Cloud-forest floor: the amazon density already saturates the cover budget, so the lever is the
    // mix — more ferns and tall grass among fewer stones (docs/design/geographic-families.md).
    vegetation: { groundCoverWeights: { fern: 2.4, grass: 1.2, pebble: 0.25, gravel: 0.2 } },
    // No mines: the silver slot is the court's goods, which nobody digs. The lower scatter
    // keeps the shrubs and the quarries at their old number.
    resources: { mine: 0, scatter: 0.7 },
  },
  atmosphere: { fogDensity: 0.0032, sunWarmth: 0.9, skyTint: '#b9c6bc' },
  timeOfDay: 'dusk',
  startingEra: Era.VICEROYALTY,
  // 320 m / (2.4 m/s × 0.9) ≈ 2:28, the 320 m model-mission band.
  unitSpeedScale: 0.9,
  // The refuge lives on what it gathers: the galgas' stone and the court's food come from the valley
  // (the quarry and the berries by the camp), not from a stocked store.
  startingResources: { food: 150, wood: 20, silver: 300, stone: 0 },
  start: {
    enemyOpeningUnits: false,
    buildings: [{ kind: BuildingKind.MILL, dx: 10, dz: 8, tag: 'deposito' }],
    units: [
      { kind: UnitKind.WORKER, dx: 4, dz: 4, count: 4 },
      // The garrison holds Huayna Pucará: a defensive stance keeps the crest from unravelling when the
      // Spanish probe crosses the aggro radius and the line chases it downhill.
      { kind: UnitKind.INCA_WARRIOR, dx: 8, dz: 0, count: 14, stance: 'defensivo' },
      { kind: UnitKind.INCA_SLINGER, dx: 10, dz: -2, count: 5, stance: 'defensivo' },
      { kind: UnitKind.SOLDIER, dx: 12, dz: 2, count: 5, stance: 'defensivo' },
      { kind: UnitKind.SCOUT, dx: 14, dz: 0, count: 1 },
      { kind: UnitKind.INCA_WARRIOR, dx: 6, dz: 0, count: 1, tag: 'curi_paucar', stance: 'defensivo' },
    ],
  },
  // Arbieto's column is an expedition: it keeps its camp but its pressure is the authored waves, not a
  // peasant economy in the jungle.
  enemy: { active: true, difficulty: 'hard', aggression: 1.0, economy: false, attacks: false },
  tutorial: true,
  modelMission: true,
  epilogueImage: 'media/vilcabamba/intro-epilogo.webp',
  // Played as a letterboxed film: two in-engine stills and a campaign map drawn from this terrain. The map
  // uses the mission's own geometry, so what the player sees is what the expedition will throw at them. It
  // does not tell the outcome: the evacuation and the escape open as act cards, the capture in the epilogue.
  introStyle: 'cinema',
  intro: [
    {
      kicker: 'Vilcabamba · 1572',
      title: 'La última corte',
      text: 'Muerto Titu Cusi, gobierna su hermano Túpac Amaru I. Tras la muerte del enviado Atilano de Anaya, el virrey Toledo declara la guerra al Estado neoinca. La expedición de Arbieto entra en la selva; Vilcabamba es el último refugio de la corte.',
      seconds: 16,
      source: 'docs/historia/campanas/vilcabamba.md',
      image: 'media/vilcabamba/cine-selva.webp',
      motion: 'push',
    },
    {
      kicker: 'Huayna Pucará · 1572',
      title: 'La defensa',
      text: 'La expedición, con sus aliados cañaris, baja por el camino del Cusco. Huayna Pucará se dibuja junto al refugio: el mapa comprime días de selva. La resistencia debe ganar tiempo para la corte.',
      seconds: 12,
      source: 'docs/historia/campanas/vilcabamba.md',
      map: {
        view: { x: 30, z: 20, size: 260 },
        marks: [
          { x: VILCABAMBA_FORT.x - 4, z: VILCABAMBA_FORT.z + 4, label: 'Huayna Pucará', side: 'place' },
          { x: VILCABAMBA_TOWN_LABEL.x - 2, z: VILCABAMBA_TOWN_LABEL.z + 20, label: 'Vilcabamba', side: 'place' },
          { x: VILCABAMBA_RIVER[0], z: VILCABAMBA_RIVER[1], label: 'Río Chontabamba', side: 'place' },
          { x: VILCABAMBA_CUSCO_ROAD.x - 4, z: VILCABAMBA_CUSCO_ROAD.z - 8, label: 'Camino a Cusco', side: 'place' },
          { x: VILCABAMBA_CAMP.x, z: VILCABAMBA_CAMP.z + 9, label: 'Corte', side: 'player', delay: 0.6 },
          { x: VILCABAMBA_ENEMY.x + 6, z: VILCABAMBA_ENEMY.z + 6, label: 'Arbieto', side: 'enemy', delay: 1 },
        ],
        routes: [
          {
            side: 'enemy',
            label: 'Expedición de Toledo',
            points: [
              { x: VILCABAMBA_CUSCO_ROAD.x, z: VILCABAMBA_CUSCO_ROAD.z },
              { x: VILCABAMBA_ENEMY.x, z: VILCABAMBA_ENEMY.z },
              { x: VILCABAMBA_FORT.x + 6, z: VILCABAMBA_FORT.z - 6 },
            ],
            delay: 1.6,
          },
          {
            side: 'player',
            label: 'Guarnición',
            points: [
              { x: VILCABAMBA_CAMP.x, z: VILCABAMBA_CAMP.z },
              { x: VILCABAMBA_EXIT.x, z: VILCABAMBA_EXIT.z },
              { x: VILCABAMBA_FORT.x - 6, z: VILCABAMBA_FORT.z + 4 },
            ],
            delay: 4,
          },
        ],
      },
    },
    {
      kicker: 'Tu mando',
      title: 'Prepara la defensa',
      text: 'La guarnición sube al pucará con el capitán Curi Paucar. Reúne piedra y madera en el depósito, alza las galgas en la cresta y sostén la posición ante la columna española. La corte no sale si el pucará cae.',
      seconds: 14,
      source: 'docs/historia/campanas/vilcabamba.md',
      image: 'media/vilcabamba/cine-pucara.webp',
      motion: 'pan-right',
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
  // The Vilcabamba court keeps its own record-keeping and textile techs; no Spanish cavalry or siege.
  allowedTechs: ['irrigation_canal', 'andean_loom', 'quipus_watchers'],
  // The depot is the court's store: it takes the valley's food, wood and the quarry's stone.
  buildingDropTypes: {
    [BuildingKind.MILL]: ['food', 'wood', 'stone'],
    [BuildingKind.CENTER]: ['food', 'wood'],
  },
  buildingNames: {
    [BuildingKind.CENTER]: 'Recinto de la corte',
    [BuildingKind.MILL]: 'Depósito de la corte',
    [BuildingKind.FORTRESS]: 'Pucará',
    [BuildingKind.ARSENAL]: 'Casa de armas',
  },
  unitNames: { [UnitKind.SOLDIER]: 'Guerrero neoinca' },
  unitDescriptions: {
    [UnitKind.SOLDIER]: 'Guerrero de la resistencia neoinca, con porra, lanza y escudo.',
  },
  resourceNames: { silver: 'Bienes de la corte' },
  resourceIcons: { silver: '🧶' },
  commanderRoles: {
    tupac_amaru_i: 'Autoridad de la corte',
    curi_paucar: 'Capitán de la guarnición',
  },
  // The court and its people fire the refuge as they leave it (the expedition found it smoking on 24 June):
  // the fire follows `a3_evacua`, not a clock.
  fires: [...VILCABAMBA_REFUGE_FIRES.map((fire) => ({ objectiveId: 'a3_evacua', ...fire }))],
  objectives: [
    // --- Act I: the galgas. The garrison readies the ridge north of Huayna Pucará ---
    {
      id: 'a1_piedra',
      kind: 'gather',
      stockpile: { stone: 250, wood: 40 },
      pos: { dx: VILCABAMBA_QUARRY_CENTER.x, dz: VILCABAMBA_QUARRY_CENTER.z },
      radius: VILCABAMBA_QUARRY_RADIUS,
      title: 'Acto I · Reúne 250 de piedra y 40 de madera: se guardan en el depósito de la corte',
    },
    {
      id: 'a1_galgas_obras',
      kind: 'hold',
      pos: GALGAS,
      radius: 12,
      unitKind: UnitKind.WORKER,
      ...workTurn(GALGAS_TURN, CREW_FOOD, { stone: 125, wood: 20 }),
      afterPhase: 'galgas_obras',
      raisesPhase: 'galgas_obras',
      hidden: true,
      awaitsCall: true,
      startsAt: { heritageId: 'vilcabamba_galgas', label: '🏗️ Alzar el parapeto' },
      requires: 'a1_piedra',
      title: 'Acto I · Alza el parapeto: llama la obra y mantén obreros en la cresta',
    },
    {
      id: 'a1_galgas',
      kind: 'hold',
      pos: GALGAS,
      radius: 10,
      unitKind: UnitKind.WORKER,
      ...workTurn(GALGAS_TURN, CREW_FOOD, { stone: 125, wood: 20 }),
      afterPhase: 'galgas',
      raisesPhase: 'galgas',
      hidden: true,
      awaitsCall: true,
      startsAt: { heritageId: 'vilcabamba_galgas', label: '🪨 Subir las galgas' },
      requires: 'a1_galgas_obras',
      title: 'Acto I · Sube las galgas: mantén obreros en la cresta hasta montar los montones',
    },
    // --- Act II: the defence of Huayna Pucará ---
    {
      id: 'a2_acceso',
      kind: 'hold',
      pos: { dx: VILCABAMBA_ACCESS.x, dz: VILCABAMBA_ACCESS.z },
      radius: 12,
      time: 15,
      minUnits: 3,
      clearEnemies: true,
      clearRadius: 14,
      hidden: true,
      requires: 'a1_galgas',
      title: 'Acto II · Despeja el acceso norte de Huayna Pucará',
    },
    {
      id: 'a2_soltar',
      kind: 'hold',
      pos: GALGAS,
      radius: 10,
      unitKind: UnitKind.WORKER,
      time: 4,
      hidden: true,
      title: 'Acto II · Suelta las galgas: espera a que la columna esté bajo la cresta',
    },
    {
      id: 'a2_cresta',
      kind: 'hold',
      pos: GALGAS,
      radius: 12,
      unitKind: UnitKind.INCA_SLINGER,
      minUnits: 2,
      time: 10,
      optional: true,
      hidden: true,
      requires: 'a1_galgas',
      title: 'Acto II · Mantén dos honderos en la cresta y castiga la subida',
      reward: '2 honderos más',
    },
    {
      id: 'a2_ruta',
      kind: 'hold',
      pos: VILCABAMBA_NORTH_FORD,
      radius: 12,
      minUnits: 2,
      time: 10,
      optional: true,
      hidden: true,
      requires: 'a1_galgas',
      title: 'Acto II · Defiende el vado que une el pucará con el campamento',
      reward: '2 guerreros más',
    },
    {
      id: 'a2_huayna',
      kind: 'hold',
      pos: VILCABAMBA_FORT_POINT,
      radius: 18,
      time: 45,
      minUnits: 5,
      clearEnemies: true,
      clearRadius: 20,
      hidden: true,
      requiresAll: ['a2_acceso', 'a2_soltar'],
      title: 'Acto II · Defiende el pucará: despeja el recinto bajo el asalto',
    },
    {
      id: 'a2_repliegue',
      kind: 'hold',
      pos: { dx: VILCABAMBA_SOUTH_GATE.x, dz: VILCABAMBA_SOUTH_GATE.z },
      radius: 12,
      time: 8,
      minUnits: 4,
      hidden: true,
      requires: 'a2_huayna',
      title: 'Acto II · Repliega en orden a la puerta sur: la cresta ya no se sostiene',
    },
    // --- Act III: the court leaves Vilcabamba with what it can carry and fires the rest ---
    {
      id: 'a3_viveres',
      kind: 'gather',
      stockpile: { food: 360, wood: 80 },
      pos: { dx: VILCABAMBA_DEPOT.x, dz: VILCABAMBA_DEPOT.z },
      radius: 20,
      hidden: true,
      requires: 'a2_repliegue',
      title: 'Acto III · Guarda 360 de comida y 80 de madera: son la carga de la huida',
    },
    {
      id: 'a3_fardos_obras',
      kind: 'hold',
      pos: FARDOS,
      radius: 10,
      unitKind: UnitKind.WORKER,
      ...workTurn(FARDOS_TURN, CARGO_CREW_FOOD, { food: 150, wood: 40 }),
      afterPhase: 'fardos_obras',
      raisesPhase: 'fardos_obras',
      hidden: true,
      awaitsCall: true,
      startsAt: { heritageId: 'vilcabamba_fardos', label: '🏗️ Atar los fardos' },
      requires: 'a3_viveres',
      title: 'Acto III · Ata los fardos: mantén obreros junto a la ramada',
    },
    {
      id: 'a3_fardos',
      kind: 'hold',
      pos: FARDOS,
      radius: 10,
      unitKind: UnitKind.WORKER,
      ...workTurn(FARDOS_TURN, CARGO_CREW_FOOD, { food: 150, wood: 40 }),
      afterPhase: 'fardos',
      raisesPhase: 'fardos',
      hidden: true,
      awaitsCall: true,
      startsAt: { heritageId: 'vilcabamba_fardos', label: '🎒 Cerrar la carga' },
      requires: 'a3_fardos_obras',
      title: 'Acto III · Cierra la carga: los porteadores la llevarán al camino',
    },
    {
      id: 'a3_senderos',
      kind: 'reach',
      // The jungle trails south of the camp, towards the ford and the lower Urubamba.
      pos: { dx: 102, dz: 224 },
      radius: 12,
      optional: true,
      hidden: true,
      requires: 'a2_repliegue',
      title: 'Acto III · Abre los senderos de la selva hacia el bajo Urubamba',
      reward: '80 de comida y 60 de madera',
    },
    {
      id: 'a3_evacua',
      kind: 'hold',
      pos: { dx: VILCABAMBA_EXIT.x, dz: VILCABAMBA_EXIT.z },
      radius: 12,
      time: 6,
      minUnits: 4,
      hidden: true,
      requires: 'a3_fardos',
      title: 'Acto III · Evacúa Vilcabamba: forma la columna en la salida y abre la huida',
    },
    // --- Act IV: the flight to the lower Urubamba ---
    {
      id: 'a4_vado',
      kind: 'hold',
      pos: VILCABAMBA_FORD,
      radius: 14,
      time: 10,
      minUnits: 3,
      clearEnemies: true,
      clearRadius: 16,
      hidden: true,
      requires: 'a3_evacua',
      title: 'Acto IV · Cruza el vado del río y despeja la persecución',
    },
    {
      id: 'a4_retaguardia',
      kind: 'hold',
      pos: { dx: VILCABAMBA_RETAGUARDIA.x, dz: VILCABAMBA_RETAGUARDIA.z },
      radius: 10,
      time: 12,
      minUnits: 2,
      optional: true,
      hidden: true,
      requires: 'a3_evacua',
      title: 'Acto IV · Cubre la retaguardia en el paso estrecho',
      reward: 'La persecución se detiene',
    },
    {
      id: 'a4_reagrupa',
      kind: 'hold',
      pos: { dx: VILCABAMBA_RALLY.x, dz: VILCABAMBA_RALLY.z },
      radius: 12,
      time: 6,
      minUnits: 3,
      hidden: true,
      requires: 'a4_vado',
      title: 'Acto IV · Reagrupa la columna en el claro antes de seguir',
    },
    {
      id: 'a4_huida',
      kind: 'hold',
      pos: { dx: VILCABAMBA_ESCAPE.x, dz: VILCABAMBA_ESCAPE.z },
      radius: 16,
      time: 8,
      minUnits: 3,
      hidden: true,
      requires: 'a4_reagrupa',
      title: 'Acto IV · Alcanza el campamento del bajo Urubamba con la corte',
    },
    {
      id: 'obj_curi',
      kind: 'protect',
      entityTag: 'curi_paucar',
      // Optional: the captain is a military asset, not the mission's only way to lose it. Losing him
      // costs the rear-guard reinforcement his presence rallies, not the court.
      optional: true,
      title: 'Protege al capitán Curi Paucar',
      reward: 'Si llega vivo al vado, reúne a 3 guerreros',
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
          text: 'La corte prepara la salida. La expedición de Toledo sube por el camino del Cusco y Huayna Pucará es la puerta; la selva es el último aliado.',
        },
      ],
    },
    {
      id: 't_piedra',
      condition: { type: 'objective', objectiveId: 'a1_piedra', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'La piedra y la madera están en el depósito. Llama la obra desde la ficha de las galgas: los obreros subirán a la cresta y el depósito pagará los materiales.',
        },
      ],
    },
    {
      // The vanguard scouts the ridge while the crew works: a probe, not the column.
      id: 't_probe',
      condition: { type: 'objective', objectiveId: 'a1_galgas_obras', state: 'activate' },
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: [{ kind: UnitKind.SOLDIER, count: 2 }],
          spawn: { dx: VILCABAMBA_ENEMY.x, dz: VILCABAMBA_ENEMY.z },
          pos: GALGAS,
          target: GALGAS,
          radius: 8,
          // The small probe is not a general wave: keep the generic "¡Oleada enemiga!" toast out of it.
          objective: 'position',
        },
        { type: 'dialogue', text: 'La vanguardia española tantea la cresta. Son pocos: que no toquen a los obreros.' },
      ],
    },
    {
      id: 't_galgas_obras',
      condition: { type: 'objective', objectiveId: 'a1_galgas_obras', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'galgas_obras' },
        {
          type: 'dialogue',
          text: 'El parapeto toma cuerpo. Los montones esperan: vuelve a llamar la obra desde la ficha para subir las galgas.',
        },
      ],
    },
    {
      id: 't_galgas',
      condition: { type: 'objective', objectiveId: 'a1_galgas', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'galgas' },
        {
          type: 'act',
          kicker: 'Acto II · Huayna Pucará',
          title: 'La defensa',
          image: 'media/vilcabamba/intro-pucara.webp',
          text: 'Las galgas están listas sobre el camino. La columna, con sus aliados cañaris, carga contra el pucará: despeja el acceso, suelta las piedras cuando estén bajo la cresta y sostén el recinto el tiempo suficiente para que la corte prepare su salida.',
        },
        { type: 'objective', objectiveId: 'a2_acceso', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a2_soltar', state: 'activate' },
        { type: 'objective', objectiveId: 'a2_cresta', state: 'activate' },
        { type: 'objective', objectiveId: 'a2_ruta', state: 'activate' },
        { type: 'camera', pos: VILCABAMBA_FORT_POINT, seconds: 2.5 },
      ],
    },
    {
      id: 't_columna',
      condition: { type: 'objective', objectiveId: 'a2_acceso', state: 'activate' },
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 3 },
            { kind: UnitKind.INCA_WARRIOR, count: 2 },
            { kind: UnitKind.CAVALRY, count: 1 },
            { kind: UnitKind.MUSKETEER, count: 1 },
          ],
          spawn: { dx: VILCABAMBA_ENEMY.x, dz: VILCABAMBA_ENEMY.z },
          pos: VILCABAMBA_FORT_POINT,
          target: VILCABAMBA_FORT_POINT,
          formation: 'column',
          tactic: { kind: 'volley', seconds: 15, standoff: 14 },
        },
        {
          // The Cañari auxiliaries take the east trail: the refuge and its porters are the other front.
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.INCA_WARRIOR, count: 2 },
            { kind: UnitKind.INCA_SLINGER, count: 1 },
          ],
          spawn: at(VILCABAMBA_EAST_TRAIL),
          pos: { dx: VILCABAMBA_FARDOS_FRONT.x, dz: VILCABAMBA_FARDOS_FRONT.z },
          target: { dx: VILCABAMBA_FARDOS_FRONT.x, dz: VILCABAMBA_FARDOS_FRONT.z },
          radius: 6,
          formation: 'host',
        },
        {
          type: 'dialogue',
          text: 'La columna sube por el camino con los nobles del Cusco; los cañaris se desvían al refugio. Hay que elegir qué se defiende primero.',
        },
      ],
    },
    {
      id: 't_acceso',
      condition: { type: 'objective', objectiveId: 'a2_acceso', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'El acceso está despejado. La cresta sigue en pie: si aún quedan piedras, suéltalas sobre la columna.',
        },
      ],
    },
    {
      // The boulders go down on the column: a real strike on the enemy plus a withdraw of the survivors.
      id: 't_soltar',
      condition: { type: 'objective', objectiveId: 'a2_soltar', state: 'completed' },
      effects: [
        {
          type: 'strike',
          pos: { dx: VILCABAMBA_KILL_ZONE.x, dz: VILCABAMBA_KILL_ZONE.z },
          radius: 18,
          damage: 100,
        },
        {
          type: 'withdraw',
          owner: 1,
          from: { dx: VILCABAMBA_KILL_ZONE.x, dz: VILCABAMBA_KILL_ZONE.z },
          radius: 22,
          pos: { dx: VILCABAMBA_ENEMY.x, dz: VILCABAMBA_ENEMY.z },
        },
        {
          type: 'dialogue',
          text: 'Las galgas ruedan por la ladera. La columna se detiene y se rehace; el pucará gana horas para la corte, pero la expedición seguirá.',
        },
        { type: 'objective', objectiveId: 'a2_huayna', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_cresta',
      condition: { type: 'objective', objectiveId: 'a2_cresta', state: 'completed' },
      effects: [
        {
          type: 'reinforce',
          owner: 0,
          units: [{ kind: UnitKind.INCA_SLINGER, count: 2 }],
          pos: VILCABAMBA_FORT_POINT,
          radius: 8,
        },
        {
          type: 'dialogue',
          text: 'Los honderos de la cresta castigan la subida. Dos más llegan desde el pucará.',
        },
      ],
    },
    {
      id: 't_ruta',
      condition: { type: 'objective', objectiveId: 'a2_ruta', state: 'completed' },
      effects: [
        {
          type: 'reinforce',
          owner: 0,
          units: [{ kind: UnitKind.INCA_WARRIOR, count: 2 }],
          pos: VILCABAMBA_NORTH_FORD,
          radius: 8,
        },
        { type: 'dialogue', text: 'El vado sigue abierto. Refuerzos del campamento cruzan al pucará.' },
      ],
    },
    {
      // The expedition answers the fall of the galgas: a second, closer assault.
      id: 't_segunda_ola',
      condition: { type: 'objective', objectiveId: 'a2_huayna', state: 'activate' },
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 3 },
            { kind: UnitKind.INCA_WARRIOR, count: 2 },
            { kind: UnitKind.CAVALRY, count: 1 },
            { kind: UnitKind.MUSKETEER, count: 1 },
          ],
          spawn: { dx: VILCABAMBA_ENEMY.x, dz: VILCABAMBA_ENEMY.z },
          pos: VILCABAMBA_FORT_POINT,
          target: VILCABAMBA_FORT_POINT,
          formation: 'column',
          tactic: { kind: 'charge', standoff: 35 },
        },
        {
          type: 'dialogue',
          text: 'Los nobles del Cusco cierran la subida junto a los soldados: la cresta vuelve a ser el objetivo.',
        },
      ],
    },
    {
      id: 't_huayna',
      condition: { type: 'objective', objectiveId: 'a2_huayna', state: 'completed' },
      effects: [
        { type: 'objective', objectiveId: 'a2_repliegue', state: 'activate', announce: true },
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 3 },
            { kind: UnitKind.INCA_WARRIOR, count: 2 },
            { kind: UnitKind.CAVALRY, count: 1 },
          ],
          // From the road below the crest, not from the ground the player just held.
          spawn: { dx: VILCABAMBA_KILL_ZONE.x, dz: VILCABAMBA_KILL_ZONE.z },
          pos: { dx: VILCABAMBA_EXIT.x, dz: VILCABAMBA_EXIT.z },
          target: { dx: VILCABAMBA_EXIT.x, dz: VILCABAMBA_EXIT.z },
          radius: 8,
        },
        {
          type: 'dialogue',
          text: 'El recinto aguanta, pero la cresta ya no. La corte debe salir: repliega a los supervivientes a la puerta sur.',
        },
      ],
    },
    {
      id: 't_repliegue',
      condition: { type: 'objective', objectiveId: 'a2_repliegue', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'carga' },
        {
          type: 'act',
          kicker: 'Acto III · Vilcabamba',
          title: 'La salida de la corte',
          image: 'media/vilcabamba/intro-fardos.webp',
          text: 'Huayna Pucará ha ganado unas horas: un informante reveló la emboscada y la expedición sigue adelante. La corte y sus habitantes se preparan para abandonar Vilcabamba antes de que llegue la expedición: guarda víveres y madera en el depósito, prepara los fardos en la ramada y forma la columna en la salida.',
        },
        { type: 'objective', objectiveId: 'a3_viveres', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a3_senderos', state: 'activate' },
        { type: 'camera', pos: FARDOS, zoom: 50, seconds: 2.5 },
      ],
    },
    {
      id: 't_viveres',
      condition: { type: 'objective', objectiveId: 'a3_viveres', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Los víveres están en el depósito. Selecciona la ramada y pulsa «Atar los fardos»; los cargadores necesitan comida y madera, y también protección.',
        },
      ],
    },
    {
      id: 't_fardos_obras',
      condition: { type: 'objective', objectiveId: 'a3_fardos_obras', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'fardos_obras' },
        {
          type: 'dialogue',
          text: 'Los primeros fardos están atados. Cierra la carga: los porteadores la llevarán al camino cuando esté lista.',
        },
      ],
    },
    {
      // Cañari scouts find the porters while they load: guard the work turn.
      id: 't_canaris',
      condition: { type: 'objective', objectiveId: 'a3_fardos_obras', state: 'activate' },
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.INCA_WARRIOR, count: 2 },
            { kind: UnitKind.CAVALRY, count: 1 },
          ],
          spawn: at(VILCABAMBA_RAID_TRAIL),
          pos: FARDOS,
          target: FARDOS,
          radius: 6,
        },
        { type: 'dialogue', text: 'Exploradores cañaris y un jinete en la puerta del sur. Protege a los cargadores.' },
      ],
    },
    {
      id: 't_fardos',
      condition: { type: 'objective', objectiveId: 'a3_fardos', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'fardos' },
        { type: 'objective', objectiveId: 'a3_evacua', state: 'activate', announce: true },
        {
          type: 'dialogue',
          text: 'La carga está cerrada. Lo que no pueda llevarse no debe quedar para la expedición: la columna sale por el camino del río.',
        },
      ],
    },
    {
      id: 't_senderos',
      condition: { type: 'objective', objectiveId: 'a3_senderos', state: 'completed' },
      effects: [
        { type: 'resources', player: 0, amount: { wood: 60, food: 80 } },
        {
          type: 'dialogue',
          text: 'Quedan abiertos los senderos de la selva, con víveres y madera para la retirada.',
        },
      ],
    },
    {
      id: 't_evacua',
      condition: { type: 'objective', objectiveId: 'a3_evacua', state: 'completed' },
      effects: [
        {
          type: 'act',
          kicker: 'Acto IV · Junio de 1572',
          title: 'La ciudad en llamas',
          image: 'media/vilcabamba/cine-llamas.webp',
          text: 'Vilcabamba arde a sus espaldas: la corte le ha prendido fuego antes de partir, y la expedición la encontrará desierta y humeante. La corte corre hacia el bajo Urubamba; hay que cruzar el vado, reagruparse y cubrir a los que aún pueden resistir.',
        },
        { type: 'objective', objectiveId: 'a4_vado', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a4_retaguardia', state: 'activate' },
        { type: 'camera', pos: { dx: VILCABAMBA_REFUGE.x, dz: VILCABAMBA_REFUGE.z }, zoom: 42, seconds: 2.5 },
        {
          // The pursuit follows the court out: it spawns at the refuge gate, never mid-map.
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 3 },
            { kind: UnitKind.INCA_WARRIOR, count: 1 },
            { kind: UnitKind.CAVALRY, count: 1 },
          ],
          spawn: { dx: VILCABAMBA_SOUTH_GATE.x, dz: VILCABAMBA_SOUTH_GATE.z },
          pos: { dx: VILCABAMBA_RALLY.x, dz: VILCABAMBA_RALLY.z },
          target: { dx: VILCABAMBA_RALLY.x, dz: VILCABAMBA_RALLY.z },
          radius: 8,
          formation: 'column',
        },
      ],
    },
    {
      // Curi Paucar's military role: his presence at the ford rallies the rear guard.
      id: 't_curi',
      condition: { type: 'unit_near', entityTag: 'curi_paucar', pos: VILCABAMBA_FORD, radius: 18 },
      effects: [
        {
          type: 'reinforce',
          owner: 0,
          units: [{ kind: UnitKind.INCA_WARRIOR, count: 3 }],
          pos: VILCABAMBA_FORD,
          radius: 8,
        },
        {
          type: 'dialogue',
          text: 'Curi Paucar reúne a los suyos en el vado. La retaguardia cierra la huida.',
        },
      ],
    },
    {
      id: 't_vado',
      condition: { type: 'objective', objectiveId: 'a4_vado', state: 'completed' },
      effects: [
        { type: 'objective', objectiveId: 'a4_reagrupa', state: 'activate', announce: true },
        {
          type: 'dialogue',
          text: 'El vado está limpio. La columna puede reagruparse en el claro antes de seguir al campamento.',
        },
      ],
    },
    {
      id: 't_retaguardia',
      condition: { type: 'objective', objectiveId: 'a4_retaguardia', state: 'completed' },
      effects: [
        {
          type: 'withdraw',
          owner: 1,
          from: { dx: VILCABAMBA_RETAGUARDIA.x, dz: VILCABAMBA_RETAGUARDIA.z },
          radius: 22,
          pos: VILCABAMBA_FORD,
        },
        {
          type: 'dialogue',
          text: 'La retaguardia aguanta el paso. La persecución se detiene y la columna gana distancia.',
        },
      ],
    },
    {
      id: 't_reagrupa',
      condition: { type: 'objective', objectiveId: 'a4_reagrupa', state: 'completed' },
      effects: [
        { type: 'objective', objectiveId: 'a4_huida', state: 'activate', announce: true },
        {
          type: 'dialogue',
          text: 'La columna vuelve a ser una. El campamento del bajo Urubamba está al sur: la retirada se cierra cuando la corte llegue con sus fuerzas.',
        },
      ],
    },
  ],
};
