import { Era, CivId, HistoricalPeriod, UnitKind, BuildingKind } from '../../../core/types';
import type { MissionDef } from '../../types';
import { ARICA_MAP_SIZE, aricaLength, aricaPoint } from '../../../model/defs/aricaSite';
import { ARICA_EAST_REAR, ARICA_MORRO_REAR } from '../../../model/defs/aricaWorks';

// The authored Arica heightfield: the 192 m composition (sea to the west, the port terrace, the battery
// site, the eastern hills toward Azapa and the Morro headland south of the town) sampled 4/3 larger on the
// 256 m map.
const ARICA_BASE_SOURCE = { x: 73, z: 115 } as const;
const ARICA_BASE_WORLD = aricaPoint(ARICA_BASE_SOURCE);
/** A point authored in the former 192 m site frame, as an absolute mission point. */
const aricaWorldPoint = (x: number, z: number) => {
  const p = aricaPoint({ x, z });
  return { dx: p.x, dz: p.z };
};
const ARICA_BASE_ANCHOR = {
  x: ARICA_BASE_WORLD.x / ARICA_MAP_SIZE,
  z: ARICA_BASE_WORLD.z / ARICA_MAP_SIZE,
} as const;
// Elmore's mines on the eastern approach, in front of the eastern forts.
const ARICA_MINES_WORLD = { dx: aricaLength(124), dz: aricaLength(110) } as const;
// The Chilean army came down from Chacalluta and the Azapa valley: its camp is east of the town.
const ARICA_CAMP_ANCHOR = { x: 0.84, z: 0.58 } as const;
// The battery terrace (`arica_site`), shared by the layout and the cinema map.
const ARICA_SITE_ANCHOR = { x: 0.702, z: 0.38 } as const;
// The Morro summit: the plateau `scripts/build_arica_heightmap.py` raises south of the port, on the sea.
const ARICA_MORRO_SOURCE = { x: 44, z: 160 } as const;
const ARICA_MORRO_WORLD_POINT = aricaPoint(ARICA_MORRO_SOURCE);
const ARICA_MORRO_ANCHOR = {
  x: ARICA_MORRO_WORLD_POINT.x / ARICA_MAP_SIZE,
  z: ARICA_MORRO_WORLD_POINT.z / ARICA_MAP_SIZE,
} as const;
/** An anchor (0..1) as a world point on the cinema map. */
const aricaMapPoint = (a: { x: number; z: number }) => ({ x: a.x * ARICA_MAP_SIZE, z: a.z * ARICA_MAP_SIZE });
const ARICA_SITE_WORLD = aricaMapPoint(ARICA_SITE_ANCHOR);
const ARICA_MORRO_WORLD = aricaMapPoint(ARICA_MORRO_ANCHOR);
const ARICA_CAMP_WORLD = aricaMapPoint(ARICA_CAMP_ANCHOR);
// The two lines the mission defends: the eastern forts (the Ciudadela and the fuerte Este, on the high
// ground east of the town) and the last line on the Morro summit, where Bolognesi and More fell. Authored
// world points: anchored on `ref: 'player'` they followed the centre building, and the bombardment that
// razed it silently moved both objectives mid-act. Each line sits outside the other's hold radius.
const ARICA_EAST_LINE = aricaWorldPoint(104, 112);
const ARICA_LAST_LINE = aricaWorldPoint(ARICA_MORRO_SOURCE.x, ARICA_MORRO_SOURCE.z);
// Entry points: the main assault comes from the east (Azapa) onto the eastern forts and on to the Morro; a
// smaller column (the Lautaro) comes down the coast from the north, where it attacked the beach forts.
const ARICA_APPROACH_EAST = aricaWorldPoint(146, 118);
const ARICA_APPROACH_NORTH = aricaWorldPoint(40, 48);
const ARICA_COAST_BEND = aricaWorldPoint(40, 116);
// The Lautaro attacked the beach forts north of the town, not the Morro: its column goes for the port fort.
const ARICA_PORT_FORT = {
  dx: ARICA_BASE_WORLD.x - aricaLength(10),
  dz: ARICA_BASE_WORLD.z - aricaLength(6),
} as const;
/** Behind each line's parapet: the stone is delivered here and the crew works. */
const EAST_REAR = { dx: ARICA_EAST_REAR.x, dz: ARICA_EAST_REAR.z } as const;
const MORRO_REAR = { dx: ARICA_MORRO_REAR.x, dz: ARICA_MORRO_REAR.z } as const;
/** A work turn: the crew eats while it digs. */
const WORK_TURN = { consume: { resource: 'food', perSecond: 1.5 } } as const;

export const m9GuerraPacifico: MissionDef = {
  id: 'm9_guerra_pacifico',
  commanders: ['bolognesi'],
  title: 'La Defensa de Arica',
  subtitle: 'Arica · 1880',
  history:
    'Tras el combate de Angamos (8 de octubre de 1879), la Guerra del Pacífico continúa en tierra. La derrota aliada en Tacna (26 de mayo de 1880) deja a Arica aislada; el 7 de junio el ejército chileno asalta la plaza: la guarnición de Francisco Bolognesi defiende el puerto hasta la caída.\n' +
    'Rechaza el parlamento, ceba las minas que sembró Elmore y sostén la cumbre del Morro hasta el asalto final. La historia termina con la caída; el epílogo la cuenta.',
  victory:
    'La defensa de Arica cumple su deber: el asalto se cobra la plaza y Bolognesi y sus defensores quedan como símbolo de la resistencia peruana. La historia documentada sigue su curso.',
  defeat:
    'La defensa de Arica se quiebra antes del asalto final. La plaza cae sin que la guarnición llegue a sostener la cumbre del Morro.',
  outcome: 'resistencia',
  period: HistoricalPeriod.REPUBLIC,
  periodNote: 'La misión se sitúa entre el 5 y el 7 de junio de 1880',
  narrator: 'Defensores de Arica',
  playerCiv: CivId.REPUBLIC,
  enemyCiv: CivId.CHILE,
  playerName: 'Defensores de Arica',
  enemyName: 'Ejército de Chile',
  map: { seed: 1879, type: 'coast', size: ARICA_MAP_SIZE },
  region: 'south_coast',
  layout: {
    labels: [
      { text: 'Arica', x: ARICA_BASE_ANCHOR.x, z: ARICA_BASE_ANCHOR.z, kind: 'settlement' },
      // The Morro is the coastal headland south of the town, raised as a plateau in the heightfield.
      { text: 'Morro de Arica', x: ARICA_MORRO_ANCHOR.x, z: ARICA_MORRO_ANCHOR.z, kind: 'region' },
      { text: 'Posiciones chilenas (Azapa)', x: ARICA_CAMP_ANCHOR.x, z: ARICA_CAMP_ANCHOR.z, kind: 'region' },
    ],
    base: ARICA_BASE_ANCHOR,
    enemyBase: ARICA_CAMP_ANCHOR,
    terrain: {
      // The port terrace above the Pacific; the Morro is a symbolic 9 m plateau in the authored heightfield
      // (the real bluff is ~130 m), south of the town with a ramp from the east.
      flats: [
        { name: 'Terraza portuaria de Arica', x: ARICA_BASE_ANCHOR.x, z: ARICA_BASE_ANCHOR.z, rx: 0.15, rz: 0.12 },
      ],
    },
    site: {
      id: 'arica_site',
      y: 4,
      focus: ARICA_SITE_ANCHOR,
      keepout: [{ x: ARICA_SITE_ANCHOR.x, z: ARICA_SITE_ANCHOR.z, rx: 0.09, rz: 0.08 }],
      buildKeepout: [{ x: ARICA_SITE_ANCHOR.x, z: ARICA_SITE_ANCHOR.z, rx: 0.08, rz: 0.07 }],
    },
  },
  mapOverrides: { culturalLandscape: null, groundTint: '#e6cfa4' },
  atmosphere: { fogDensity: 0.0012, sunWarmth: 1.08, skyTint: '#e6e2d6' },
  timeOfDay: 'morning',
  startingEra: Era.REPUBLIC,
  // 256 m / (2.4 m/s × 0.75) ≈ 2:22, the model-mission crossing band.
  unitSpeedScale: 0.75,
  // The parapets of both lines are quarried: the two stone deliveries outweigh the starting stock.
  startingResources: { food: 1500, wood: 800, silver: 1500, stone: 150 },
  start: {
    // The Chilean camp is the staging area of the authored waves, not a settlement: no centre, houses or
    // crew for the enemy seat (the AI keeps its combat micro and defence).
    enemyBase: false,
    buildings: [{ kind: BuildingKind.FORTRESS, dx: -aricaLength(10), dz: -aricaLength(6), tag: 'puerto' }],
    units: [
      // Five hands: with three the Morro's parapet alone took the bot 7.7 min of quarrying with no combat.
      { kind: UnitKind.WORKER, dx: aricaLength(4), dz: aricaLength(6), count: 5 },
      {
        kind: UnitKind.RIFLEMAN,
        dx: aricaLength(6),
        dz: aricaLength(2),
        count: 1,
        tag: 'bolognesi',
        stance: 'defensivo',
      },
      // A garrison holds the line: `defensivo` sends it back to the ground it was ordered to hold, not to
      // wherever a pursuit ends.
      { kind: UnitKind.RIFLEMAN, dx: aricaLength(4), dz: aricaLength(8), count: 8, stance: 'defensivo' },
      { kind: UnitKind.REPUBLICA_DEFENSOR, dx: aricaLength(2), dz: aricaLength(6), count: 4, stance: 'defensivo' },
      { kind: UnitKind.SOLDIER, dx: aricaLength(8), dz: 0, count: 8, stance: 'defensivo' },
    ],
  },
  enemy: { active: true, difficulty: 'normal', aggression: 0.35, economy: false, attacks: false },
  tutorial: true,
  modelMission: true,
  // Played as a letterboxed film: two in-engine stills and a campaign map drawn from this terrain. The map
  // uses the mission's own geometry (Elmore's mines, the columns' entry points and the two lines they
  // attack), so what the player sees here is what the mission will throw at them. It does not tell the fall
  // of the plaza: the act cards and the epilogue do.
  introStyle: 'cinema',
  intro: [
    {
      kicker: 'Arica · 5 de junio de 1880',
      title: 'El parlamento',
      text: 'Tras la derrota aliada en Tacna, Arica queda aislada. El 5 de junio, el parlamentario Juan de la Cruz Salvo exige la rendición de la plaza; Bolognesi consulta a sus jefes —Inclán, Ugarte, More— y, según la tradición, responde que defenderán Arica hasta quemar el último cartucho.',
      seconds: 17,
      source: 'docs/historia/campanas/guerra_del_pacifico.md',
      image: 'media/arica/cine-puerto.webp',
      motion: 'push',
    },
    {
      kicker: 'Arica · 5 y 6 de junio de 1880',
      title: 'El bombardeo',
      text: 'Las minas de Elmore guardan los accesos; él mismo cayó prisionero el 2 de junio. La artillería chilena y la escuadra bombardean la plaza, y las columnas chilenas caerán desde el este sobre los fuertes y seguirán hacia el Morro.',
      seconds: 14,
      source: 'docs/historia/campanas/guerra_del_pacifico.md',
      map: {
        // The theatre from the northern beach to the Morro and the Chilean camp in the east.
        view: { x: 24, z: 44, size: 196 },
        marks: [
          { x: ARICA_BASE_WORLD.x, z: ARICA_BASE_WORLD.z + 8, label: 'Arica', side: 'place' },
          { x: ARICA_SITE_WORLD.x, z: ARICA_SITE_WORLD.z + 8, label: 'Batería', side: 'place' },
          { x: ARICA_MORRO_WORLD.x + 4, z: ARICA_MORRO_WORLD.z + 8, label: 'Morro de Arica', side: 'place' },
          {
            x: ARICA_MINES_WORLD.dx + 6,
            z: ARICA_MINES_WORLD.dz + 6,
            label: 'Minas de Elmore',
            side: 'place',
            delay: 1.6,
          },
          { x: ARICA_BASE_WORLD.x - 6, z: ARICA_BASE_WORLD.z - 8, label: 'Perú', side: 'player', delay: 0.6 },
          { x: ARICA_CAMP_WORLD.x, z: ARICA_CAMP_WORLD.z, label: 'Chile', side: 'enemy', delay: 0.9 },
        ],
        routes: [
          {
            // The sappers' road to the mines: the mark at its end names it, a second label would crowd it.
            side: 'player',
            dashed: true,
            points: [
              { x: ARICA_BASE_WORLD.x, z: ARICA_BASE_WORLD.z },
              { x: ARICA_MINES_WORLD.dx, z: ARICA_MINES_WORLD.dz },
            ],
            delay: 1,
          },
          {
            side: 'enemy',
            label: 'Asalto principal',
            points: [
              { x: ARICA_APPROACH_EAST.dx, z: ARICA_APPROACH_EAST.dz },
              { x: ARICA_EAST_LINE.dx, z: ARICA_EAST_LINE.dz },
              { x: ARICA_LAST_LINE.dx, z: ARICA_LAST_LINE.dz },
            ],
            delay: 3,
          },
          {
            side: 'enemy',
            label: 'Lautaro',
            points: [
              { x: ARICA_APPROACH_NORTH.dx, z: ARICA_APPROACH_NORTH.dz },
              { x: ARICA_COAST_BEND.dx, z: ARICA_COAST_BEND.dz },
              { x: ARICA_PORT_FORT.dx, z: ARICA_PORT_FORT.dz },
            ],
            delay: 5,
          },
        ],
      },
    },
    {
      kicker: 'Tu mando',
      title: 'Sostén la plaza',
      text: 'Bolognesi manda la guarnición a pie. Ceba las minas, aguanta el bombardeo en los fuertes del Este y sostén la cumbre del Morro cuando llegue el asalto: la defensa depende de que la línea no se rompa.',
      seconds: 13,
      source: 'docs/historia/campanas/guerra_del_pacifico.md',
      image: 'media/arica/cine-linea.webp',
      motion: 'pan-left',
    },
  ],
  epilogueImage: 'media/arica/intro-epilogo.webp',
  allowedUnits: [UnitKind.WORKER, UnitKind.SOLDIER, UnitKind.RIFLEMAN, UnitKind.REPUBLICA_DEFENSOR, UnitKind.SNIPER],
  // The port and fort keep an infantry garrison: no cavalry stable, artillery workshop or academy.
  allowedBuildings: [
    BuildingKind.CENTER,
    BuildingKind.HOUSE,
    BuildingKind.BARRACKS,
    BuildingKind.ARSENAL,
    BuildingKind.FORTRESS,
    BuildingKind.TOWER,
  ],
  allowedTechs: ['rifle_drill', 'hunters', 'republica_puerto'],
  buildingNames: {
    [BuildingKind.CENTER]: 'Comandancia',
    [BuildingKind.FORTRESS]: 'Fortín',
    [BuildingKind.BARRACKS]: 'Cuartel',
    [BuildingKind.TOWER]: 'Garita',
  },
  // Arica's forts were earth and sandbags, like the Miraflores redoubts: not a stone castle.
  buildingModels: { [BuildingKind.FORTRESS]: { type: 'redoubt_1881', scale: 1.06 } },
  resourceNames: { stone: 'Sacos y piedra' },
  unitNames: { [UnitKind.REPUBLICA_DEFENSOR]: 'Defensor de Arica' },
  unitDescriptions: {
    [UnitKind.RIFLEMAN]:
      'Infantería de la guarnición de Arica, con fusil de retrocarga; en su mayoría guardia nacional recién levantada.',
  },
  objectives: [
    {
      id: 'obj_puerto',
      kind: 'protect',
      entityTag: 'puerto',
      title: 'Sostén el fuerte y el puerto: aguanta hasta el asalto final',
    },
    {
      id: 'a1_parlamento',
      kind: 'wait',
      time: 15,
      title: 'Acto I · Escucha el parlamento: Arica no se rinde',
    },
    {
      id: 'a1_minas',
      kind: 'hold',
      pos: ARICA_MINES_WORLD,
      radius: aricaLength(7),
      time: 20,
      minUnits: 2,
      unitKind: UnitKind.WORKER,
      consume: { resource: 'food', perSecond: 1 },
      hidden: true,
      title: 'Acto I · Revisa y ceba las minas que sembró Elmore',
    },
    {
      id: 'a1_piedra',
      kind: 'deliver',
      resource: 'stone',
      count: 300,
      step: 50,
      heritageId: 'arica_fuertes',
      pos: EAST_REAR,
      radius: aricaLength(9),
      hidden: true,
      requires: 'a1_minas',
      title: 'Acto I · Lleva 300 de sacos y piedra: son para los parapetos de los fuertes del Este',
    },
    {
      id: 'a1_fuertes',
      kind: 'hold',
      pos: EAST_REAR,
      radius: aricaLength(8),
      unitKind: UnitKind.WORKER,
      time: 35,
      ...WORK_TURN,
      afterPhase: 'fuertes',
      hidden: true,
      requires: 'a1_piedra',
      title: 'Acto I · Levanta los parapetos: mantén obreros en la obra',
    },
    {
      id: 'bonus_bateria',
      kind: 'inspect',
      heritageIds: ['arica_battery'],
      inspectRadius: aricaLength(16),
      pos: { ref: 'site', dx: 0, dz: 0 },
      radius: aricaLength(18),
      optional: true,
      title: 'Acto I · Reconoce la batería de la terraza',
      reward: 'Solo historia: cómo se defendía el Morro',
    },
    {
      id: 'a2_bombardeo',
      kind: 'hold',
      // On the eastern forts, not on the start position: anchored on the spawn the act completed after
      // 60 s with the player doing nothing.
      pos: ARICA_EAST_LINE,
      radius: aricaLength(10),
      time: 60,
      minUnits: 3,
      hidden: true,
      requires: 'a1_fuertes',
      title: 'Acto II · Sostén los fuertes del Este durante el bombardeo',
    },
    {
      id: 'a2_bolognesi',
      kind: 'protect',
      entityTag: 'bolognesi',
      hidden: true,
      title: 'Acto II · Mantén con vida a Bolognesi durante el bombardeo',
    },
    {
      id: 'a3_piedra',
      kind: 'deliver',
      resource: 'stone',
      // One short night: half the load of the eastern forts.
      count: 150,
      step: 50,
      heritageId: 'arica_morro',
      pos: MORRO_REAR,
      radius: aricaLength(9),
      hidden: true,
      requires: 'a2_bombardeo',
      title: 'Acto III · Lleva 150 de sacos y piedra al parapeto del Morro',
    },
    {
      id: 'a3_parapeto',
      kind: 'hold',
      pos: MORRO_REAR,
      radius: aricaLength(8),
      unitKind: UnitKind.WORKER,
      time: 35,
      ...WORK_TURN,
      afterPhase: 'morro',
      hidden: true,
      requires: 'a3_piedra',
      title: 'Acto III · Levanta la última línea en la cumbre: mantén obreros en la obra',
    },
    {
      id: 'a4_asalto',
      kind: 'hold',
      // The last line is the Morro summit: a position to climb and keep, not the ground the player stands on.
      pos: ARICA_LAST_LINE,
      radius: aricaLength(12),
      time: 120,
      minUnits: 4,
      hidden: true,
      requires: 'a3_parapeto',
      title: 'Acto IV · Sostén la cumbre del Morro hasta el asalto final',
    },
  ],
  triggers: [
    // The reserve (the Buin) followed the 3.º and 4.º up the Morro: the garrison was outnumbered two to one,
    // and the summit's own mines did not fire when the defenders tried to blow them.
    {
      id: 't_reserva',
      condition: { type: 'enemy_in_area', pos: ARICA_LAST_LINE, radius: aricaLength(11) },
      effects: [
        {
          type: 'dialogue',
          duration: 8,
          text: 'El enemigo corona la cumbre. Se intenta volar las minas del Morro y no estallan; detrás sube la reserva chilena.',
        },
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.CHILE_INFANTE, count: 8 },
            { kind: UnitKind.SOLDIER, count: 4 },
          ],
          formation: 'open',
          tactic: { kind: 'volley', seconds: 15, standoff: 14 },
          spawn: ARICA_APPROACH_EAST,
          pos: ARICA_LAST_LINE,
          radius: aricaLength(7),
          target: ARICA_LAST_LINE,
        },
      ],
    },
    // Elmore's minefield is a real trap: each charge fires once when a Chilean unit steps on it.
    {
      id: 't_mina_1',
      condition: { type: 'enemy_in_area', pos: { dx: ARICA_MINES_WORLD.dx - 8, dz: ARICA_MINES_WORLD.dz }, radius: 14 },
      effects: [
        { type: 'strike', pos: { dx: ARICA_MINES_WORLD.dx - 8, dz: ARICA_MINES_WORLD.dz }, radius: 14, damage: 60 },
        { type: 'dialogue', text: 'Estalla una mina en el acceso del este; la columna chilena se rehace y sigue.' },
      ],
    },
    {
      id: 't_mina_2',
      condition: { type: 'enemy_in_area', pos: { dx: ARICA_MINES_WORLD.dx + 8, dz: ARICA_MINES_WORLD.dz }, radius: 14 },
      effects: [
        { type: 'strike', pos: { dx: ARICA_MINES_WORLD.dx + 8, dz: ARICA_MINES_WORLD.dz }, radius: 14, damage: 60 },
        { type: 'dialogue', text: 'Otra carga revienta en el arenal; muchas no llegan a estallar.' },
      ],
    },
    {
      id: 't_mina_3',
      condition: { type: 'enemy_in_area', pos: { dx: ARICA_MINES_WORLD.dx, dz: ARICA_MINES_WORLD.dz - 8 }, radius: 14 },
      effects: [
        { type: 'strike', pos: { dx: ARICA_MINES_WORLD.dx, dz: ARICA_MINES_WORLD.dz - 8 }, radius: 14, damage: 60 },
      ],
    },
    {
      id: 't_intro',
      condition: { type: 'time', seconds: 6 },
      effects: [
        {
          type: 'dialogue',
          speaker: 'bolognesi',
          duration: 8,
          text: '—El mayor Salvo exige la rendición de la plaza. Arica no se rinde: mis jefes y yo la defenderemos hasta el final.',
        },
      ],
    },
    {
      id: 't_parlamento',
      condition: { type: 'objective', objectiveId: 'a1_parlamento', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'bolognesi',
          duration: 7,
          text: '—Elmore ha caído prisionero; que los zapadores revisen los hilos de las minas. Cada hombre a su puesto: los fuertes y el Morro son la plaza.',
        },
        { type: 'objective', objectiveId: 'a1_minas', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_minas',
      condition: { type: 'objective', objectiveId: 'a1_minas', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'bolognesi',
          duration: 7,
          text: '—Las minas están cebadas. Ahora los sacos y la piedra a los fuertes del Este: que los parapetos aguanten el cañoneo.',
        },
        { type: 'objective', objectiveId: 'a1_piedra', state: 'activate', announce: true },
        { type: 'camera', pos: EAST_REAR, seconds: 2.5 },
      ],
    },
    {
      id: 't_fuertes',
      condition: { type: 'objective', objectiveId: 'a1_piedra', state: 'completed' },
      effects: [{ type: 'objective', objectiveId: 'a1_fuertes', state: 'activate', announce: true }],
    },
    {
      id: 't_acto2',
      condition: { type: 'objective', objectiveId: 'a1_fuertes', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'fuertes' },
        {
          type: 'act',
          kicker: 'Acto II · 6 de junio de 1880',
          title: 'El bombardeo',
          image: 'media/arica/intro-bombardeo.webp',
          text: 'La artillería chilena y la escuadra bombardean la plaza; el Manco Cápac responde. Los defensores se aferran a los fuertes del Este mientras la infantería enemiga se concentra para el asalto.',
        },
        {
          type: 'dialogue',
          speaker: 'bolognesi',
          duration: 7,
          text: '—Aguanten el cañoneo. Si los fuertes del Este ceden, el enemigo tendrá el camino abierto al Morro.',
        },
        { type: 'objective', objectiveId: 'a2_bombardeo', state: 'activate', announce: true },
        { type: 'objective', objectiveId: 'a2_bolognesi', state: 'activate' },
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 8 },
            { kind: UnitKind.RIFLEMAN, count: 4 },
          ],
          formation: 'open',
          tactic: { kind: 'volley', seconds: 15, standoff: 14 },
          // The bombardment batters the line the garrison holds, not the town behind it.
          spawn: ARICA_APPROACH_EAST,
          pos: ARICA_EAST_LINE,
          radius: aricaLength(6),
          target: ARICA_EAST_LINE,
        },
        {
          type: 'reinforce',
          owner: 0,
          units: [{ kind: UnitKind.REPUBLICA_DEFENSOR, count: 4 }],
          formation: 'open',
          pos: { dx: ARICA_BASE_WORLD.x + aricaLength(6), dz: ARICA_BASE_WORLD.z + aricaLength(6) },
          radius: aricaLength(4),
        },
      ],
    },
    {
      id: 't_acto3',
      condition: { type: 'objective', objectiveId: 'a2_bombardeo', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'morro_obras' },
        {
          type: 'act',
          kicker: 'Acto III · Noche del 6 de junio',
          title: 'El Morro',
          image: 'media/arica/intro-morro.webp',
          text: 'El bombardeo cesa por la tarde. Elmore, prisionero, trae una segunda propuesta de rendición, y Bolognesi no la acepta. De noche, Lagos mueve su infantería hacia el este sin que la plaza lo advierta. La última línea será la cumbre del Morro: lleva sacos y piedra a su parapeto y levántalo antes de que amanezca.',
        },
        // The night of 6 June: Lagos moved east in the dark, behind lit camp fires.
        { type: 'environment', event: 'nightfall' },
        { type: 'objective', objectiveId: 'a2_bolognesi', state: 'complete' },
        { type: 'objective', objectiveId: 'a3_piedra', state: 'activate', announce: true },
        { type: 'camera', pos: MORRO_REAR, seconds: 2.5 },
      ],
    },
    {
      id: 't_parapeto',
      condition: { type: 'objective', objectiveId: 'a3_piedra', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'bolognesi',
          duration: 7,
          text: '—Los sacos y la piedra están en la cumbre. Que los obreros levanten el parapeto; al alba no habrá tiempo.',
        },
        { type: 'objective', objectiveId: 'a3_parapeto', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_acto4',
      condition: { type: 'objective', objectiveId: 'a3_parapeto', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'morro' },
        {
          type: 'act',
          kicker: 'Acto IV · 7 de junio de 1880',
          title: 'El asalto',
          image: 'media/arica/intro-asalto.webp',
          text: 'Antes del alba, la infantería de Pedro Lagos asalta la Ciudadela y el fuerte Este y sigue hacia el Morro. Bolognesi se repliega a la cumbre, donde More manda las baterías: la resistencia no cambiará el desenlace, pero sí la memoria de Arica.',
        },
        // The assault opened before first light and ended in daylight.
        { type: 'environment', event: 'dawn' },
        { type: 'objective', objectiveId: 'a4_asalto', state: 'activate', announce: true },
        {
          type: 'dialogue',
          speaker: 'bolognesi',
          duration: 8,
          text: '—Al Morro. Sostengan la cumbre: que nadie diga que Arica cayó sin pelear.',
        },
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 8 },
            { kind: UnitKind.RIFLEMAN, count: 2 },
            { kind: UnitKind.CHILE_INFANTE, count: 2 },
          ],
          formation: 'open',
          tactic: { kind: 'flank', seconds: 25, standoff: 18, share: 0.35, reach: 26 },
          spawn: ARICA_APPROACH_EAST,
          pos: ARICA_LAST_LINE,
          radius: aricaLength(7),
          target: ARICA_LAST_LINE,
        },
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 6 },
            { kind: UnitKind.RIFLEMAN, count: 2 },
          ],
          formation: 'open',
          tactic: { kind: 'volley', seconds: 15, standoff: 14 },
          spawn: ARICA_APPROACH_NORTH,
          pos: ARICA_PORT_FORT,
          radius: aricaLength(6),
          target: ARICA_PORT_FORT,
        },
        {
          type: 'dialogue',
          duration: 8,
          text: 'La división de Ugarte llega a la carrera desde los fuertes del norte: los batallones Tarapacá e Iquique suben al Morro.',
        },
        {
          type: 'reinforce',
          owner: 0,
          units: [
            { kind: UnitKind.RIFLEMAN, count: 4 },
            { kind: UnitKind.REPUBLICA_DEFENSOR, count: 4 },
          ],
          formation: 'open',
          pos: { dx: ARICA_BASE_WORLD.x - aricaLength(6), dz: ARICA_BASE_WORLD.z + aricaLength(4) },
          radius: aricaLength(4),
        },
      ],
    },
  ],
};
