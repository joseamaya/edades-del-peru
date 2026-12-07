import { Era, CivId, HistoricalPeriod, UnitKind, BuildingKind } from '../../../core/types';
import { VILCABAMBA_HEIGHTFIELD, VILCABAMBA_RIVER_PATH } from '../../../model/defs/vilcabambaHeightmap';
import { VILCABAMBA_REFUGE_FIRES } from '../../../model/defs/wariChancaCity';
import { VILCABAMBA_FARDOS_FRONT, VILCABAMBA_GALGAS_REAR } from '../../../model/defs/vilcabambaWorks';
import type { MissionDef } from '../../types';

// Vilcabamba 1572: Huayna Pucará, the burning refuge and the escape route to the lower Urubamba.
const VILCABAMBA_FORT = { x: 180, z: 97 } as const;
// The court's way out of the refuge, where the escape road leaves for the lower Urubamba (Act III): past the
// cargo ramada, so the evacuation is a march and not a step from the porters.
const VILCABAMBA_EXIT = { x: 144, z: 138 } as const;
// The settlement label sits below the refuge's south gate, so it does not cover the Huayna Pucará name.
const VILCABAMBA_TOWN_LABEL = { x: VILCABAMBA_FORT.x - 2, z: VILCABAMBA_FORT.z + 15 } as const;
const VILCABAMBA_CAMP = { x: 90, z: 166 } as const;
const VILCABAMBA_ENEMY = { x: 198, z: 64 } as const;
const VILCABAMBA_ESCAPE = { x: 54, z: 220 } as const;
// Where the Cusco road leaves the valley, north-east of Arbieto's camp.
const VILCABAMBA_CUSCO_ROAD = { x: 0.78 * 256, z: 0.22 * 256 } as const;
const VILCABAMBA_FORT_POINT = { dx: VILCABAMBA_FORT.x, dz: VILCABAMBA_FORT.z } as const;
// Where the Act III column meets the escape road, instead of the Spanish camp 200 m away.
const VILCABAMBA_ESCAPE_ROAD = { dx: VILCABAMBA_ESCAPE.x + 55, dz: VILCABAMBA_ESCAPE.z - 45 } as const;
// The label sits on the generated centreline (the river meanders), not on a copied constant.
// Where the stone is delivered and the garrison raises the galgas (Act I), and where the court's food is
// delivered and the porters make up the cargo (Act III).
const GALGAS = { dx: VILCABAMBA_GALGAS_REAR.x, dz: VILCABAMBA_GALGAS_REAR.z } as const;
const FARDOS = { dx: VILCABAMBA_FARDOS_FRONT.x, dz: VILCABAMBA_FARDOS_FRONT.z } as const;
// A work turn is a worker hold that eats from the stores (Caral's pattern).
const WORK_TURN = { consume: { resource: 'food' as const, perSecond: 1.5 } };
const VILCABAMBA_RIVER = VILCABAMBA_RIVER_PATH.reduce((best, p) =>
  Math.abs(p[1]! - 141) < Math.abs(best[1]! - 141) ? p : best,
);

export const mVilcabamba: MissionDef = {
  id: 'm_vilcabamba',
  commanders: ['tupac_amaru_i', 'curi_paucar'],
  title: 'El último Inca',
  subtitle: 'Vilcabamba · 1572',
  history:
    'En abril de 1572 el virrey Francisco de Toledo declara la guerra a Vilcabamba. La expedición de Martín Hurtado de Arbieto, con aliados cañaris y nobles del Cusco, entra en la selva y combate en Huayna Pucará.\n' +
    'El 24 de junio la expedición entra en Vilcabamba y la encuentra desierta y humeante: la corte y sus habitantes la han incendiado antes de huir. Túpac Amaru I huye hacia el bajo Urubamba y es capturado; el epílogo cuenta su ejecución en el Cusco el 24 de septiembre. La misión no cambia el desenlace: se juega la resistencia, la evacuación y la huida de la corte.',
  victory:
    'La corte sale de Vilcabamba antes de que llegue la expedición. Durante semanas evita a los españoles en la selva, pero sus miembros son capturados uno a uno; Martín García Óñez de Loyola alcanza a Túpac Amaru I más allá de Momorí. El epílogo cuenta su ejecución y el fin del Estado neoinca.',
  defeat:
    'La defensa de Huayna Pucará se quiebra y la corte no logra salir. La expedición de Toledo ocupa Vilcabamba y captura a Túpac Amaru I.',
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
  map: { seed: 1572, type: 'jungle', size: 256 },
  layout: {
    labels: [
      { text: 'Vilcabamba', x: VILCABAMBA_TOWN_LABEL.x / 256, z: VILCABAMBA_TOWN_LABEL.z / 256, kind: 'settlement' },
      { text: 'Huayna Pucará', x: VILCABAMBA_FORT.x / 256, z: VILCABAMBA_FORT.z / 256, kind: 'region' },
      // Espíritu Pampa lies on the Chontabamba, a tributary; the Urubamba is the escape route downstream.
      { text: 'Río Chontabamba', x: VILCABAMBA_RIVER[0] / 256, z: VILCABAMBA_RIVER[1] / 256, kind: 'water' },
      { text: 'Bajo Urubamba', x: VILCABAMBA_ESCAPE.x / 256, z: VILCABAMBA_ESCAPE.z / 256, kind: 'region' },
      { text: 'Camino a Cusco', x: VILCABAMBA_CUSCO_ROAD.x / 256, z: VILCABAMBA_CUSCO_ROAD.z / 256, kind: 'region' },
    ],
    base: { x: VILCABAMBA_CAMP.x / 256, z: VILCABAMBA_CAMP.z / 256 },
    opening: { x: 0.42, z: 0.6 },
    enemyBase: { x: VILCABAMBA_ENEMY.x / 256, z: VILCABAMBA_ENEMY.z / 256 },
    discoveries: [],
    terrain: {
      flats: [
        { name: 'Valle de Vilcabamba', x: 0.42, z: 0.58, rx: 0.16, rz: 0.13 },
        { name: 'Huayna Pucará', x: VILCABAMBA_FORT.x / 256, z: VILCABAMBA_FORT.z / 256, rx: 0.11, rz: 0.09 },
        { name: 'Bajo Urubamba', x: VILCABAMBA_ESCAPE.x / 256, z: VILCABAMBA_ESCAPE.z / 256, rx: 0.12, rz: 0.1 },
      ],
    },
    site: {
      id: 'vilcabamba_site',
      y: 5,
      heightField: VILCABAMBA_HEIGHTFIELD,
      focus: { x: VILCABAMBA_FORT.x / 256, z: VILCABAMBA_FORT.z / 256 },
      // The refuge, and the court's works: the galgas terrace and the cargo ramada stay clear of the canopy.
      keepout: [
        { x: VILCABAMBA_FORT.x / 256, z: VILCABAMBA_FORT.z / 256, rx: 0.075, rz: 0.07 },
        { x: VILCABAMBA_GALGAS_REAR.x / 256, z: (VILCABAMBA_GALGAS_REAR.z - 4) / 256, rx: 0.04, rz: 0.025 },
        { x: VILCABAMBA_FARDOS_FRONT.x / 256, z: (VILCABAMBA_FARDOS_FRONT.z - 3) / 256, rx: 0.03, rz: 0.03 },
      ],
      buildKeepout: [{ x: VILCABAMBA_FORT.x / 256, z: VILCABAMBA_FORT.z / 256, rx: 0.065, rz: 0.06 }],
    },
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
    ],
    // The cloud-forest walls: visual-only canopy above the walkable band, so the valley reads closed
    // without adding gatherable trees or obstacles to the mission's economy and routes.
    groves: [
      { x: 0.19, z: 0.48, rx: 0.11, rz: 0.34, count: 170, minHeight: 7.5 },
      { x: 0.85, z: 0.44, rx: 0.085, rz: 0.31, count: 150, minHeight: 8.5 },
      { x: 0.5, z: 0.11, rx: 0.3, rz: 0.06, count: 80, minHeight: 7 },
    ],
  },
  mapOverrides: {
    culturalLandscape: null,
    // Cloud-forest floor: the amazon density already saturates the cover budget, so the lever is the
    // mix — more ferns and tall grass among fewer stones (docs/design/geographic-families.md).
    vegetation: { groundCoverWeights: { fern: 2.4, grass: 1.2, pebble: 0.25, gravel: 0.2 } },
    // No resource/economy override: the canopy is the visual-only `groves` above.
  },
  atmosphere: { fogDensity: 0.0036, sunWarmth: 0.9, skyTint: '#b9c6bc' },
  timeOfDay: 'dusk',
  startingEra: Era.VICEROYALTY,
  // 256 m / (2.4 m/s × 0.75) ≈ 2:22, the model-mission crossing band.
  unitSpeedScale: 0.75,
  // The refuge lives on what it gathers: the galgas' stone and the court's food come from the valley (the
  // quarry and the berries by the camp), not from a stocked store.
  startingResources: { food: 150, wood: 500, silver: 300, stone: 40 },
  start: {
    enemyOpeningUnits: false,
    units: [
      { kind: UnitKind.WORKER, dx: 4, dz: 4, count: 3 },
      // The garrison holds Huayna Pucará: a defensive stance keeps the forty-five second hold from
      // unravelling when the Spanish probe crosses the aggro radius and the line chases it downhill.
      { kind: UnitKind.INCA_WARRIOR, dx: 8, dz: 0, count: 20, stance: 'defensivo' },
      { kind: UnitKind.INCA_SLINGER, dx: 10, dz: -2, count: 6, stance: 'defensivo' },
      { kind: UnitKind.SOLDIER, dx: 12, dz: 2, count: 8, stance: 'defensivo' },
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
  // uses the mission's own geometry (the court's camp, Huayna Pucará, Vilcabamba and Arbieto's camp on the
  // Cusco road), so what the player sees is what the expedition will throw at them. It does not tell the
  // outcome: the evacuation and the escape to the lower Urubamba open as act cards, the capture in the epilogue.
  introStyle: 'cinema',
  intro: [
    {
      kicker: 'Vilcabamba · 1572',
      title: 'La última corte',
      text: 'El virrey Toledo declara la guerra al Estado neoinca. La expedición de Arbieto entra en la selva; Vilcabamba es el último refugio de la corte.',
      seconds: 10,
      source: 'docs/historia/campanas/vilcabamba.md',
      image: 'media/vilcabamba/cine-selva.webp',
      motion: 'push',
    },
    {
      kicker: 'Huayna Pucará · 1572',
      title: 'La defensa',
      text: 'La expedición, con sus aliados cañaris, baja por el camino del Cusco. La resistencia se apoya en Huayna Pucará y en los senderos de la selva: la defensa debe ganar tiempo para la corte.',
      seconds: 12,
      source: 'docs/historia/campanas/vilcabamba.md',
      map: {
        // From the court's camp to the Cusco road beyond Arbieto's camp (z 56).
        view: { x: 60, z: 36, size: 160 },
        marks: [
          { x: VILCABAMBA_FORT.x - 4, z: VILCABAMBA_FORT.z + 10, label: 'Huayna Pucará', side: 'place' },
          { x: VILCABAMBA_TOWN_LABEL.x - 6, z: VILCABAMBA_TOWN_LABEL.z + 8, label: 'Vilcabamba', side: 'place' },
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
      title: 'Defiende Huayna Pucará',
      text: 'La guarnición sube al pucará con el capitán Curi Paucar. Prepara las galgas en la cresta, sostén la posición ante la columna española y protege al capitán: sin él, la corte queda indefensa.',
      seconds: 11,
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
  buildingNames: {
    [BuildingKind.FORTRESS]: 'Pucará',
    [BuildingKind.ARSENAL]: 'Casa de armas',
  },
  unitNames: { [UnitKind.SOLDIER]: 'Milicia inca' },
  // The court and its people fire the refuge as they leave it (the expedition found it smoking on 24 June):
  // the fire follows `a3_evacua`, not a clock.
  fires: [
    // The refuge's longhouses, read from the kit layout: the fire burns houses, not the open valley floor.
    ...VILCABAMBA_REFUGE_FIRES.map((fire) => ({ objectiveId: 'a3_evacua', ...fire })),
  ],
  objectives: [
    // --- Act I: the galgas. The garrison readies the ridge north of Huayna Pucará ---
    {
      id: 'a1_piedra',
      kind: 'deliver',
      resource: 'stone',
      count: 250,
      step: 50,
      heritageId: 'vilcabamba_galgas',
      pos: GALGAS,
      radius: 12,
      title: 'Acto I · Lleva 250 de piedra al parapeto de Huayna Pucará',
    },
    {
      id: 'a1_galgas',
      kind: 'hold',
      pos: GALGAS,
      radius: 10,
      unitKind: UnitKind.WORKER,
      time: 35,
      ...WORK_TURN,
      afterPhase: 'galgas',
      hidden: true,
      requires: 'a1_piedra',
      title: 'Acto I · Alza el parapeto y sube las galgas: mantén obreros en la cresta',
    },
    // --- Act II: the defence of Huayna Pucará ---
    {
      id: 'a2_huayna',
      kind: 'hold',
      pos: { dx: VILCABAMBA_FORT.x, dz: VILCABAMBA_FORT.z },
      radius: 18,
      time: 75,
      minUnits: 6,
      hidden: true,
      requires: 'a1_galgas',
      title: 'Acto II · Defiende Huayna Pucará durante 75 segundos',
    },
    // --- Act III: the court leaves Vilcabamba with what it can carry and fires the rest ---
    {
      id: 'a3_maiz',
      kind: 'deliver',
      resource: 'food',
      count: 300,
      step: 50,
      heritageId: 'vilcabamba_fardos',
      pos: FARDOS,
      radius: 12,
      hidden: true,
      requires: 'a2_huayna',
      title: 'Acto III · Lleva 300 de comida a los fardos de la corte',
    },
    {
      id: 'a3_fardos',
      kind: 'hold',
      pos: FARDOS,
      radius: 10,
      unitKind: UnitKind.WORKER,
      time: 30,
      ...WORK_TURN,
      afterPhase: 'fardos',
      hidden: true,
      requires: 'a3_maiz',
      title: 'Acto III · Prepara la carga: mantén obreros junto a la ramada',
    },
    {
      id: 'a3_evacua',
      kind: 'reach',
      pos: { dx: VILCABAMBA_EXIT.x, dz: VILCABAMBA_EXIT.z },
      radius: 12,
      hidden: true,
      requires: 'a3_fardos',
      title: 'Acto III · Evacúa Vilcabamba y abre la huida',
    },
    {
      id: 'a3_senderos',
      kind: 'reach',
      // The jungle trails across the ford, west of the way out.
      pos: { dx: 112, dz: 128 },
      radius: 12,
      optional: true,
      hidden: true,
      requires: 'a2_huayna',
      title: 'Acto III · Abre los senderos de la selva',
    },
    // --- Act IV: the flight to the lower Urubamba ---
    {
      id: 'a4_huida',
      kind: 'hold',
      pos: { dx: VILCABAMBA_ESCAPE.x, dz: VILCABAMBA_ESCAPE.z },
      radius: 18,
      // Long enough for the column to reach the road and fight it: at 20 s the mission ended before it arrived.
      time: 60,
      minUnits: 5,
      hidden: true,
      requires: 'a3_evacua',
      title: 'Acto IV · Cubre la huida de la corte hacia el bajo Urubamba durante 60 segundos',
    },
    {
      id: 'obj_curi',
      kind: 'protect',
      entityTag: 'curi_paucar',
      // Required and visible from the start: the captain who opens the escape is the mission's own way to
      // lose the court, and the player must know he is at risk from Act I.
      title: 'Protege al capitán Curi Paucar',
    },
  ],
  triggers: [
    {
      id: 't_intro',
      condition: { type: 'time', seconds: 6 },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Túpac Amaru I',
          duration: 9,
          text: '—No podemos detener a Toledo en campo abierto. Preparad Huayna Pucará y salvemos a la corte; la selva es nuestro último aliado.',
        },
      ],
    },
    {
      id: 't_acto_i',
      condition: { type: 'time', seconds: 12 },
      effects: [
        {
          type: 'act',
          kicker: 'Acto I · Abril de 1572',
          title: 'Las galgas',
          image: 'media/vilcabamba/intro-galgas.webp',
          text: 'La expedición de Arbieto sube por el camino del Cusco. Sobre él, en la cresta de Huayna Pucará, los defensores juntan piedras grandes para echarlas sobre la columna: extrae piedra con los obreros, llévala al parapeto y súbela antes de que llegue.',
        },
      ],
    },
    {
      id: 't_piedra',
      condition: { type: 'objective', objectiveId: 'a1_piedra', state: 'completed' },
      effects: [
        { type: 'objective', objectiveId: 'a1_galgas', state: 'activate', announce: true },
        {
          type: 'dialogue',
          text: 'La piedra está en la cresta. Que los obreros alcen el parapeto y suban las galgas.',
        },
      ],
    },
    {
      // The vanguard scouts the ridge while the crew works: a probe, not the column.
      id: 't_probe',
      condition: { type: 'objective', objectiveId: 'a1_galgas', state: 'activate' },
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
        { type: 'dialogue', text: '—La vanguardia española tantea la cresta. Son pocos: que no toquen a los obreros.' },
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
          text: 'Las galgas están listas sobre el camino. La columna, con sus aliados cañaris, carga contra el pucará: sostén la posición con seis unidades el tiempo suficiente para que la corte prepare su salida.',
        },
        { type: 'objective', objectiveId: 'a2_huayna', state: 'activate', announce: true },
        { type: 'camera', pos: VILCABAMBA_FORT_POINT, seconds: 2.5 },
      ],
    },
    {
      id: 't_columna',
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
          pos: { dx: VILCABAMBA_ENEMY.x, dz: VILCABAMBA_ENEMY.z },
          radius: 12,
          target: VILCABAMBA_FORT_POINT,
        },
      ],
    },
    {
      // The column climbs into the galgas' reach: the boulders go down on it (narrated, presentation only).
      id: 't_soltar',
      condition: { type: 'enemy_in_area', pos: VILCABAMBA_FORT_POINT, radius: 26 },
      effects: [
        { type: 'dialogue', speaker: 'Curi Paucar', text: '—¡Soltad las galgas! Que el cerro baje sobre ellos.' },
      ],
    },
    {
      id: 't_huayna',
      condition: { type: 'objective', objectiveId: 'a2_huayna', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'carga' },
        {
          type: 'act',
          kicker: 'Acto III · Vilcabamba',
          title: 'La salida de la corte',
          image: 'media/vilcabamba/intro-fardos.webp',
          text: 'Huayna Pucará resiste el tiempo suficiente. La corte y sus habitantes se preparan para abandonar Vilcabamba antes de que llegue la expedición: lleva comida a la ramada de los fardos, deja que los cargadores preparen la carga y abre el camino al bajo Urubamba.',
        },
        { type: 'objective', objectiveId: 'a3_maiz', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a3_senderos', state: 'activate' },
        { type: 'camera', pos: FARDOS, zoom: 50, seconds: 2.5 },
      ],
    },
    {
      // The expedition answers the fall of the pucará: a column marches on the fortress behind the court.
      id: 't_persecucion',
      condition: { type: 'objective', objectiveId: 'a2_huayna', state: 'completed' },
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 2 },
            { kind: UnitKind.INCA_WARRIOR, count: 2 },
            { kind: UnitKind.CAVALRY, count: 1 },
          ],
          pos: { dx: VILCABAMBA_ENEMY.x, dz: VILCABAMBA_ENEMY.z },
          radius: 12,
          target: VILCABAMBA_FORT_POINT,
        },
      ],
    },
    {
      id: 't_maiz',
      condition: { type: 'objective', objectiveId: 'a3_maiz', state: 'completed' },
      effects: [
        { type: 'objective', objectiveId: 'a3_fardos', state: 'activate', announce: true },
        {
          type: 'dialogue',
          text: 'Los víveres están en la ramada. Que los cargadores aten los fardos para el camino.',
        },
      ],
    },
    {
      // Cañari scouts find the porters while they load: guard the work turn.
      id: 't_canaris',
      condition: { type: 'objective', objectiveId: 'a3_fardos', state: 'activate' },
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.INCA_WARRIOR, count: 2 },
            { kind: UnitKind.CAVALRY, count: 1 },
          ],
          spawn: VILCABAMBA_FORT_POINT,
          pos: FARDOS,
          target: FARDOS,
          radius: 6,
        },
        { type: 'dialogue', text: '—¡Exploradores cañaris en la puerta del sur! Proteged a los cargadores.' },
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
          speaker: 'Túpac Amaru I',
          text: '—Lo que no podamos llevar, que no lo encuentren. Sacad a la corte por el camino del río.',
        },
      ],
    },
    {
      id: 't_senderos',
      condition: { type: 'objective', objectiveId: 'a3_senderos', state: 'completed' },
      effects: [
        { type: 'resources', player: 0, amount: { wood: 150, food: 100 } },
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
          kicker: 'Acto IV · 24 de junio de 1572',
          title: 'La ciudad en llamas',
          image: 'media/vilcabamba/cine-llamas.webp',
          text: 'Vilcabamba arde a sus espaldas: la corte le ha prendido fuego antes de partir, y la expedición la encontrará desierta y humeante. La corte corre hacia el bajo Urubamba; la resistencia debe cubrir la huida el tiempo suficiente para que los suyos se adentren en la selva.',
        },
        { type: 'objective', objectiveId: 'a4_huida', state: 'activate', announce: true },
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 3 },
            { kind: UnitKind.INCA_WARRIOR, count: 1 },
            { kind: UnitKind.CAVALRY, count: 1 },
          ],
          // On the escape road, not back at the Spanish camp: a 200 m march never reached the hold.
          spawn: VILCABAMBA_ESCAPE_ROAD,
          pos: { dx: VILCABAMBA_ESCAPE.x, dz: VILCABAMBA_ESCAPE.z },
          target: { dx: VILCABAMBA_ESCAPE.x, dz: VILCABAMBA_ESCAPE.z },
          radius: 12,
        },
      ],
    },
    {
      id: 't_huida',
      condition: { type: 'objective', objectiveId: 'a4_huida', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Túpac Amaru I',
          duration: 9,
          text: '—La corte ha salido de Vilcabamba. Nos buscarán en la selva; lo que venga después, la memoria de Vilcabamba no se apaga.',
        },
      ],
    },
  ],
};
