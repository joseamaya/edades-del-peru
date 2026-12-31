import { Era, CivId, HistoricalPeriod, UnitKind, BuildingKind } from '../../../core/types';
import { CALLAO_HEIGHTFIELD } from '../../../model/defs/callaoHeightmap';
import {
  REAL_FELIPE_BATTERY_A,
  REAL_FELIPE_BATTERY_A_REAR,
  REAL_FELIPE_BATTERY_B,
  REAL_FELIPE_BATTERY_B_REAR,
  REAL_FELIPE_FUSES,
  REAL_FELIPE_HUACA,
  REAL_FELIPE_LANDING,
  REAL_FELIPE_SAP,
  REAL_FELIPE_SAP_HEAD,
} from '../../../model/defs/realFelipeWorks';
import { CALLAO_LANDSCAPE } from '../../../model/defs/landscape';
import { REAL_FELIPE_CITY_ANCHOR, SANTA_ROSA_ANCHOR } from '../../../model/defs/republicCity';
import type { MissionDef, MissionPoint, ObjectiveDef, TriggerDef, TriggerEffect } from '../../types';

// The last siege of the Callao: cattle, trenches, mines and a white flag. What is documented, interpreted and
// invented, element by element, is in docs/historia/campanas/real_felipe.md. World metres on the 256 m map (+x east,
// +z south). Salom's headquarters were at Bellavista, east of the Callao on the road to Lima; west of the fort there is
// only the bay, the point and San Lorenzo.
type Place = { readonly x: number; readonly z: number };
const SIZE = 256;
const at = (p: Place, dx = 0, dz = 0): MissionPoint => ({ dx: p.x + dx, dz: p.z + dz });
const norm = (p: Place) => ({ x: p.x / SIZE, z: p.z / SIZE });

/** The fortress keeps its normalized anchor: the enemy seat and the walls stand on it. */
const REAL_FELIPE = { x: 0.702, z: 0.38 } as const;
const FORT = REAL_FELIPE_CITY_ANCHOR;
const CAMP = { x: 220.2, z: 179.2 } as const;
const BAY = { x: 102, z: 87 } as const;
/** The fields between the fortress and Bellavista where the garrison's cattle still grazed. */
const PASTURE = { x: 200, z: 132 } as const;
const PASTURE_EAST = { x: 214, z: 108 } as const;
/** Between the two lines, south of the fortress, where the people Rodil put out were left. */
const NO_MANS_LAND = { x: 172, z: 130 } as const;
/** Outside the south gate: what comes out of the fort for the story appears here. */
const SOUTH_GATE = { x: 188.5, z: 115 } as const;
const EAST_GATE = { x: 198, z: 104 } as const;
/** Where Rodil brings his guns out to the foot of the wall: against the Bolívar, then against the sap. */
const GUNS_EAST = { x: 193, z: 121 } as const;
const GUNS_FAR_EAST = { x: 206, z: 101 } as const;
const GUNS_SOUTH = { x: 184, z: 120 } as const;
/** The road from Bellavista to the gate, where the besiegers formed two ranks on 23 January. */
const ROAD = { x: 206, z: 143 } as const;
const [LEG_1, LEG_2, LEG_3] = REAL_FELIPE_SAP as [
  (typeof REAL_FELIPE_SAP)[number],
  (typeof REAL_FELIPE_SAP)[number],
  (typeof REAL_FELIPE_SAP)[number],
];

const say = (speaker: string, text: string, duration = 9): TriggerEffect => ({
  type: 'dialogue',
  speaker,
  text,
  duration,
});
const open = (objectiveId: string): TriggerEffect => ({
  type: 'objective',
  objectiveId,
  state: 'activate',
  announce: true,
});
const close = (objectiveId: string, state: 'complete' | 'fail'): TriggerEffect => ({
  type: 'objective',
  objectiveId,
  state,
});
const walk = (owner: 0 | 1, entityTag: string, pos: MissionPoint, pace: number): TriggerEffect => ({
  type: 'withdraw',
  owner,
  entityTag,
  pos,
  pace,
});
const gone = (owner: 0 | 1, entityTag: string): TriggerEffect => ({
  type: 'withdraw',
  owner,
  entityTag,
  pos: at(FORT),
  disband: true,
});
const done = (objectiveId: string): TriggerDef['condition'] => ({ type: 'objective', objectiveId, state: 'completed' });
const opened = (objectiveId: string, after = 0): TriggerDef['condition'] => ({
  type: 'objective',
  objectiveId,
  state: 'activate',
  after,
});

type Troops = { kind: UnitKind; count: number; tag?: string }[];
/** A sortie of Rodil's: it leaves by a gate, forms and falls on `target`. */
const sortie = (from: Place, target: MissionPoint, units: Troops): TriggerEffect => ({
  type: 'wave',
  owner: 1,
  units,
  formation: 'line',
  tactic: { kind: 'volley', seconds: 12, standoff: 14 },
  pos: at(from),
  target,
  radius: 6,
  press: true,
});
/** Fresh men from the camp: the battalions that came up in turn. */
const relief = (place: MissionPoint, units: Troops): TriggerEffect => ({
  type: 'reinforce',
  owner: 0,
  units,
  pos: place,
});
/** A battery of the besiegers firing on the pieces Rodil has brought out, until they fall silent. */
const batteryFire = (id: string, from: string, until: string, targets: readonly Place[]): TriggerDef[] =>
  targets.map((place, i) => ({
    id: `${id}_${i}`,
    condition: opened(until),
    requiresAll: [from],
    unlessAny: [until],
    repeat: true,
    cooldown: 5 + i * 2,
    effects: [{ type: 'strike', owner: 1, pos: at(place), radius: 6, damage: 30 }],
  }));
/**
 * Rodil's own clock on a goal nobody hurries: past `after` seconds his sorties stop at nothing until Salom's tent, one
 * after another. The first is announced; whoever has men in the way stops it there.
 */
const forSalom = (goal: string, after: number): TriggerDef[] => [
  {
    id: `t_salom_aviso_${goal}`,
    condition: opened(goal, after),
    effects: [
      {
        type: 'dialogue',
        speaker: 'Oficiales del sitio',
        text: '—¡Nadie los para! ¡Vienen a Bellavista, a por el general!',
        duration: 7,
        urgent: true,
      },
    ],
  },
  {
    id: `t_salom_salida_${goal}`,
    condition: opened(goal, after),
    unlessAny: [goal],
    unlessAlive: 'a_por_salom',
    repeat: true,
    cooldown: 20,
    effects: [
      sortie(SOUTH_GATE, at(CAMP), [
        { kind: UnitKind.SOLDIER, count: 14, tag: 'a_por_salom' },
        { kind: UnitKind.MUSKETEER, count: 6, tag: 'a_por_salom' },
        { kind: UnitKind.REALISTA_DRAGON, count: 4, tag: 'a_por_salom' },
      ]),
    ],
  },
];
/** Works the enemy stands on are works undone: what was dug or raised for `goal` goes back while he is there. */
const undone = (goal: string, after: string, place: Place, text: string): TriggerDef[] => [
  {
    id: `t_deshecho_aviso_${goal}`,
    condition: { type: 'enemy_in_area', pos: at(place), radius: 7 },
    requiresAll: [after],
    unlessAny: [goal],
    effects: [{ type: 'dialogue', speaker: 'Puller', text, duration: 6, urgent: true }],
  },
  {
    id: `t_deshecho_${goal}`,
    condition: { type: 'enemy_in_area', pos: at(place), radius: 7 },
    requiresAll: [after],
    unlessAny: [goal],
    repeat: true,
    cooldown: 4,
    effects: [{ type: 'setback', objectiveId: goal, seconds: 5 }],
  },
];
/** Men who hold a place and wait there. */
const post = (place: Place, units: Troops, radius = 5): TriggerEffect => ({
  type: 'wave',
  owner: 1,
  units,
  pos: at(place),
  objective: 'position',
  radius,
  quiet: true,
});

/** One leg of the covered way: hands dig it, and Rodil comes out to stop them. */
const dig = (n: 1 | 2 | 3, place: Place, requires: string, title: string): ObjectiveDef => ({
  id: `a3_zapa${n}`,
  kind: 'hold',
  pos: at(place),
  radius: 11,
  unitKind: UnitKind.WORKER,
  minUnits: 3,
  time: 40,
  consume: { resource: 'food', perSecond: 1.5 },
  afterPhase: `zapa_${n}`,
  raisesPhase: `zapa_${n}`,
  hidden: true,
  requires,
  title,
});

export const mRealFelipe: MissionDef = {
  id: 'm_real_felipe',
  commanders: ['salom', 'rodil'],
  title: 'El último bastión',
  subtitle: 'Callao · 1824–1826',
  history:
    'En febrero de 1824 la guarnición del Callao se sublevó y entregó la plaza a los realistas. José Ramón Rodil asumió el mando del Real Felipe y, tras Ayacucho, se negó a acogerse a la capitulación. El general Bartolomé Salom sitió la fortaleza por tierra desde Bellavista, y una escuadra combinada (la peruana de Martin Guise, la chilena de Manuel Blanco Encalada hasta junio de 1825 y buques grancolombianos) la bloqueó por mar.\n' +
    'Miles de civiles se refugiaron en la fortaleza y murieron de hambre y escorbuto; muchos quedaron entre las dos líneas, rechazados por ambos lados. Los sitiadores avanzaron con fosos cubiertos y baterías hasta el pie de los muros, tomaron el castillo de Santa Rosa y Rodil capituló en enero de 1826: fue el último bastión español en el Perú.',
  victory:
    'El Real Felipe capitula en enero de 1826. Rodil sale con honores y cae la última plaza española en el Perú: la guerra de independencia termina.',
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
  map: { seed: 1826, type: 'coast', size: SIZE },
  // Bare shingle between two armies: no sown plots or market squares.
  mapOverrides: { culturalLandscape: CALLAO_LANDSCAPE },
  layout: {
    labels: [
      { text: 'Mar del Sur', x: 0.12, z: 0.3, kind: 'water' },
      { text: 'Bahía del Callao', ...norm(BAY), kind: 'water' },
      { text: 'Real Felipe', x: REAL_FELIPE.x, z: REAL_FELIPE.z, kind: 'settlement' },
      { text: 'Bellavista', ...norm(CAMP), kind: 'settlement' },
      { text: 'Santa Rosa', ...norm(SANTA_ROSA_ANCHOR), kind: 'settlement' },
      { text: 'Camino de Lima', x: 0.93, z: 0.56, kind: 'region' },
    ],
    base: norm(CAMP),
    opening: { x: 0.8, z: 0.64 },
    enemyBase: REAL_FELIPE,
    discoveries: [],
    terrain: {
      flats: [
        { name: 'Bellavista', ...norm(CAMP), rx: 0.12, rz: 0.12 },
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
      keepout: [
        { x: REAL_FELIPE.x, z: REAL_FELIPE.z, rx: 0.075, rz: 0.075 },
        { ...norm(SANTA_ROSA_ANCHOR), rx: 0.06, rz: 0.06 },
        // No grove on the pasture, the covered way, the hillock or the landing: every act fights there.
        ...[PASTURE, LEG_1.mid, LEG_2.mid, LEG_3.mid, REAL_FELIPE_HUACA, REAL_FELIPE_LANDING].map((p) => ({
          ...norm(p),
          rx: 0.045,
          rz: 0.045,
        })),
      ],
      buildKeepout: [
        { x: REAL_FELIPE.x, z: REAL_FELIPE.z, rx: 0.065, rz: 0.065 },
        { ...norm(SANTA_ROSA_ANCHOR), rx: 0.06, rz: 0.06 },
      ],
    },
    roads: [
      { from: at(CAMP), to: at(FORT), width: 3 },
      // The road to Lima leaves Bellavista eastward.
      { from: at(CAMP), to: { dx: 252, dz: 150 }, width: 3 },
    ],
  },
  atmosphere: {
    fogDensity: 0.0014,
    sunWarmth: 0.95,
    skyTint: '#d7dcd8',
    naturalLight: { bounce: '#a89070', ground: { trodden: '#9c8866', tilled: '#6f5c42', pale: '#b09a72' } },
  },
  // The dusk palette stays, but 0.28 puts the sun at ~11° and the walls shadow the whole courtyard;
  // 0.33 lifts it to ~28° so the paved patio reads warm instead of navy.
  timeOfDay: 'dusk',
  timeOfDayValue: 0.33,
  startingEra: Era.REPUBLIC,
  // 256 m / (2.4 m/s × 0.75) ≈ 2:22, the model-mission crossing band.
  unitSpeedScale: 0.75,
  // The battery's earth is dug: its delivery outweighs the starting stock.
  startingResources: { food: 700, wood: 600, silver: 600, stone: 60 },
  start: {
    enemyOpeningUnits: false,
    buildings: [
      { kind: BuildingKind.FORTRESS, dx: 6, dz: 8, tag: 'campamento_sitiador' },
      // Bellavista was the besiegers' barracks: men lost in the trenches are replaced here.
      { kind: BuildingKind.BARRACKS, dx: 14, dz: -8 },
    ],
    units: [
      { kind: UnitKind.WORKER, dx: 4, dz: 4, count: 6 },
      { kind: UnitKind.SOLDIER, dx: 9, dz: 0, count: 16 },
      // Salom's foot was mostly flintlock line infantry; light companies were few.
      { kind: UnitKind.MUSKETEER, dx: 11, dz: 2, count: 8 },
      { kind: UnitKind.RIFLEMAN, dx: 8, dz: 0, count: 4 },
      { kind: UnitKind.PATRIOTA_MONTONERA, dx: 14, dz: 1, count: 4 },
      { kind: UnitKind.CAVALRY, dx: 14, dz: -2, count: 4 },
      { kind: UnitKind.ARTILLERY, dx: 6, dz: 8, count: 3 },
      { kind: UnitKind.RIFLEMAN, dx: 6, dz: 0, count: 1, tag: 'salom' },
    ],
  },
  mark: [{ tag: 'real_felipe', kind: BuildingKind.CENTER, owner: 1 }],
  // The fortress is a besieged garrison: it keeps its centre and houses but no peasant economy. Its
  // pressure is the authored sorties and its guns.
  enemy: { active: true, difficulty: 'normal', aggression: 0.5, economy: false, attacks: false },
  tutorial: true,
  modelMission: true,
  epilogueImage: 'media/real-felipe/intro-epilogo.webp',
  // Played as a letterboxed film: two in-engine stills and a campaign map drawn from this terrain and the mission's own
  // places. The outcome is not told here.
  introStyle: 'cinema',
  intro: [
    {
      kicker: 'Callao · después de Ayacucho',
      title: 'El último bastión',
      text: 'La capitulación de Ayacucho no termina la guerra. José Ramón Rodil, al mando del Real Felipe, se niega a acogerse a ella y se encierra con los últimos realistas y miles de civiles refugiados.',
      seconds: 12,
      source: 'docs/historia/campanas/real_felipe.md',
      image: 'media/real-felipe/cine-bastion.webp',
      motion: 'push',
    },
    {
      kicker: 'Callao · enero de 1825',
      title: 'El cerco',
      text: 'Bartolomé Salom sitia la plaza por tierra desde Bellavista y la escuadra patriota cierra el puerto. Pero la guarnición aún saca su ganado a pastar bajo los muros: mientras coma, no se rendirá.',
      seconds: 13,
      source: 'docs/historia/campanas/real_felipe.md',
      map: {
        // From the Bellavista camp to the two castles on the bay.
        view: { x: 90, z: 56, size: 156 },
        marks: [
          { ...BAY, label: 'Bahía del Callao', side: 'place' },
          { x: FORT.x, z: FORT.z - 9, label: 'Real Felipe', side: 'enemy', delay: 0.4 },
          { x: SANTA_ROSA_ANCHOR.x, z: SANTA_ROSA_ANCHOR.z + 9, label: 'Santa Rosa', side: 'enemy', delay: 0.8 },
          { x: CAMP.x, z: CAMP.z + 9, label: 'Salom', side: 'player', delay: 1.2 },
        ],
        routes: [
          {
            side: 'enemy',
            label: 'Ganado',
            points: [{ x: SOUTH_GATE.x, z: SOUTH_GATE.z }, { ...PASTURE }],
            delay: 2,
          },
          {
            side: 'player',
            label: 'Sitiadores',
            points: [{ x: CAMP.x - 4, z: CAMP.z - 4 }, { ...REAL_FELIPE_BATTERY_A }, { ...REAL_FELIPE_BATTERY_B }],
            delay: 4,
            draw: 2.8,
          },
          {
            side: 'player',
            label: 'Bloqueo',
            dashed: true,
            points: [
              { x: 100, z: 66 },
              { x: 112, z: 96 },
              { x: 104, z: 112 },
            ],
            delay: 6.4,
          },
        ],
      },
    },
    {
      kicker: 'Tu mando',
      title: 'Estrecha el cerco',
      text: 'Salom manda el sitio. Quítale a la plaza el ganado, acerca tus cañones y cava fosos cubiertos hasta el pie de los muros. Rodil no se rendirá por palabras.',
      seconds: 12,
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
  ],
  // The besiegers' centre is their house at Bellavista; the rival's is the Real Felipe (`enemyBuildings`).
  allowedBuildings: [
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
  ],
  allowedTechs: ['rifle_drill', 'shock_cavalry', 'siege_engines'],
  // A siege battery of 1825 was earth, fascines and gabions, not masonry.
  resourceNames: { stone: 'Tierra y fajinas' },
  buildingNames: {
    [BuildingKind.CENTER]: 'Cuartel de Bellavista',
    [BuildingKind.FORTRESS]: 'Fortín',
    [BuildingKind.BARRACKS]: 'Cuartel',
  },
  // The besiegers' house at Bellavista; within the walls, the house of the fortress.
  buildingModels: { [BuildingKind.CENTER]: { type: 'casa_costa' } },
  openingBuildingModels: true,
  enemyBuildings: { [BuildingKind.CENTER]: { model: { type: 'casa_costa' }, name: 'Real Felipe' } },
  tagNames: {
    ganado: 'Ganado de la plaza',
    familias: 'Familias del Callao',
    pasados: 'Pasados de la plaza',
    rendidos: 'Guarnición que se rinde',
  },
  // The herd is taken, not killed; the people between the lines and the men who lay down their arms are no one's target.
  bystanders: [{ tag: 'ganado' }, { tag: 'familias' }, { tag: 'pasados' }, { tag: 'rendidos' }],
  markers: [
    ...REAL_FELIPE_SAP.map((leg, i) => ({
      kind: 'sap' as const,
      from: `a3_zapa${i + 1}`,
      a: { ...leg.a },
      b: { ...leg.b },
      facing: { x: FORT.x, z: FORT.z },
    })),
    // Nine boats with 200 men of the squadron, on the night of 8 January 1826.
    {
      kind: 'boats',
      from: 'a4_collado',
      at: Array.from({ length: 9 }, (_, i) => ({ x: 82 + (i % 3) * 6, z: 74 + i * 3 })),
      to: { x: REAL_FELIPE_LANDING.x, z: REAL_FELIPE_LANDING.z - 5 },
      seconds: 26,
    },
  ],
  objectives: [
    // --- Act I: Rodil's cattle ---
    {
      id: 'a1_pastos',
      kind: 'destroy',
      entityTag: 'pastores',
      title: 'Acto I · Quita el ganado a Rodil: bate a las dos escoltas que lo cuidan',
    },
    {
      id: 'a1_canones',
      kind: 'hold',
      pos: at(PASTURE),
      radius: 13,
      time: 45,
      minUnits: 2,
      unitKind: UnitKind.ARTILLERY,
      keepsTime: true,
      hidden: true,
      requires: 'a1_pastos',
      title: 'Acto I · Cierra los pastos: planta tus cañones donde pacía el ganado',
    },
    { id: 'a4_salom', kind: 'protect', entityTag: 'salom', title: 'Mantén con vida a Bartolomé Salom' },
    // --- Act II: the battery and the white flags ---
    {
      id: 'a2_fajinas',
      kind: 'deliver',
      resource: 'stone',
      count: 200,
      step: 50,
      heritageId: 'bellavista_bateria',
      pos: at(REAL_FELIPE_BATTERY_A_REAR),
      radius: 12,
      hidden: true,
      requires: 'a1_canones',
      title: 'Acto II · Lleva 200 de tierra y fajinas a la batería Bolívar',
    },
    {
      id: 'a2_familias',
      kind: 'reach',
      entityTag: 'familias',
      pos: at(CAMP, -13, -12),
      radius: 20,
      deadline: 210,
      optional: true,
      hidden: true,
      requires: 'a1_canones',
      title: 'Acto II · Recoge a las familias: aparta al piquete que las empuja entre las dos líneas',
      reward: 'Llegan a Bellavista a tiempo. Darles de comer cuesta 120 de comida',
    },
    {
      id: 'a2_bateria',
      kind: 'hold',
      pos: at(REAL_FELIPE_BATTERY_A_REAR),
      radius: 10,
      unitKind: UnitKind.WORKER,
      time: 25,
      consume: { resource: 'food', perSecond: 1.5 },
      afterPhase: 'bateria_a',
      raisesPhase: 'bateria_a',
      hidden: true,
      requires: 'a2_fajinas',
      title: 'Acto II · Levanta la batería Bolívar: mantén obreros en la obra',
    },
    {
      id: 'a2_duelo',
      kind: 'destroy',
      entityTag: 'baluarte',
      hidden: true,
      requires: 'a2_bateria',
      title: 'Acto II · Calla los cañones que Rodil ha sacado',
    },
    // --- Act III: the sap ---
    dig(1, LEG_1.mid, 'a2_duelo', 'Acto III · Cava el primer tramo de la zanja: tres obreros, y la tropa delante'),
    dig(2, LEG_2.mid, 'a3_zapa1', 'Acto III · Cava el segundo tramo: Rodil vuelve a salir'),
    {
      id: 'a3_piezas',
      kind: 'destroy',
      entityTag: 'piezas',
      hidden: true,
      requires: 'a3_zapa2',
      title: 'Acto III · Calla los cañones que baten la zanja: usa los tuyos desde la batería Puller',
    },
    dig(3, LEG_3.mid, 'a3_piezas', 'Acto III · Cava el último tramo, al pie de los muros'),
    // --- Act IV: the mines of the Santa Rosa ---
    {
      id: 'a4_guias',
      kind: 'signal',
      group: 'minas',
      hidden: true,
      title: 'Acto IV · Corta antes las guías de las minas',
      call: {
        label: 'Cortar las guías',
        hint: 'Tus obreros las cortan de noche, bajo una ronda. El castillo no volará, pero tendrá más defensores.',
      },
    },
    {
      id: 'a4_asaltar',
      kind: 'signal',
      group: 'minas',
      hidden: true,
      title: 'Acto IV · Asalta ya el Santa Rosa',
      call: {
        label: 'Asaltar ya',
        hint: 'Rodil no tendrá tiempo de reforzarlo, pero las minas siguen armadas bajo el castillo.',
      },
    },
    {
      id: 'a4_corte',
      kind: 'hold',
      pos: at(REAL_FELIPE_FUSES),
      radius: 9,
      unitKind: UnitKind.WORKER,
      minUnits: 2,
      time: 15,
      keepsTime: true,
      hidden: true,
      optional: true,
      requires: 'a4_guias',
      title: 'Acto IV · Corta las guías: dos obreros junto a las mechas, entre los dos castillos',
      reward: 'Las minas del Santa Rosa no estallan',
    },
    {
      id: 'a4_collado',
      kind: 'hold',
      pos: at(REAL_FELIPE_HUACA),
      radius: 13,
      time: 70,
      minUnits: 10,
      fighters: true,
      keepsTime: true,
      hidden: true,
      title: 'Acto IV · Atrinchera a diez hombres en el collado: aguanta el fuego hasta la noche',
    },
    {
      id: 'a4_botes',
      kind: 'wait',
      time: 27,
      countdown: true,
      hidden: true,
      requires: 'a4_collado',
      title: 'Acto IV · Los botes de la escuadra reman hacia la playa',
    },
    {
      id: 'a4_santa_rosa',
      kind: 'destroy',
      entityTag: 'santa_rosa',
      hidden: true,
      requires: 'a4_botes',
      title: 'Acto IV · Toma el Santa Rosa: ataca con la marinería y el Caracas a la vez',
    },
    {
      id: 'a4_aguantar',
      kind: 'hold',
      pos: at(SANTA_ROSA_ANCHOR),
      radius: 20,
      time: 60,
      minUnits: 8,
      fighters: true,
      keepsTime: true,
      hidden: true,
      requires: 'a4_santa_rosa',
      title: 'Acto IV · Aguanta en el Santa Rosa: Rodil lo bombardea e intenta recobrarlo',
    },
    // --- Act V: the white flag ---
    {
      id: 'a5_toldo',
      kind: 'reach',
      entityTag: 'salom',
      pos: at(REAL_FELIPE_SAP_HEAD, 2, 5),
      radius: 9,
      hidden: true,
      requires: 'a4_aguantar',
      title: 'Acto V · Lleva a Salom al toldo, en la cabeza de la zapa: Rodil pide parlamento',
    },
    {
      id: 'a5_plazo',
      kind: 'wait',
      time: 30,
      countdown: 'always',
      hidden: true,
      requires: 'a5_toldo',
      title: 'Acto V · Rodil tiene tres horas para firmar',
    },
    {
      id: 'a5_filas',
      kind: 'hold',
      pos: at(ROAD),
      radius: 20,
      time: 12,
      minUnits: 12,
      fighters: true,
      hidden: true,
      requires: 'a5_toldo',
      title: 'Acto V · Forma la tropa en el camino de Bellavista',
    },
    {
      id: 'a5_salida',
      kind: 'wait',
      time: 34,
      hidden: true,
      requires: 'a5_plazo',
      title: 'Acto V · La guarnición sale con tambores y banderas y deja las armas',
    },
    {
      id: 'a5_llaves',
      kind: 'reach',
      entityTag: 'salom',
      pos: at(SOUTH_GATE, 0, 3),
      radius: 9,
      hidden: true,
      requires: 'a5_salida',
      title: 'Acto V · Lleva a Salom a la puerta: recibe las llaves del Real Felipe',
    },
  ],
  triggers: [
    {
      id: 't_pastos',
      condition: { type: 'time', seconds: 1 },
      effects: [
        ...[PASTURE, PASTURE_EAST].flatMap((field): TriggerEffect[] => [
          post(field, [{ kind: UnitKind.CARAVAN, count: 5, tag: 'ganado' }], 7),
          post(field, [
            { kind: UnitKind.SOLDIER, count: 6, tag: 'pastores' },
            { kind: UnitKind.REALISTA_DRAGON, count: 3, tag: 'pastores' },
          ]),
          { type: 'explore', pos: at(field), radius: 20 },
        ]),
      ],
    },
    {
      id: 't_intro',
      condition: { type: 'time', seconds: 5 },
      effects: [
        say(
          'Salom',
          '—Rodil no va a rendirse por palabras. Mirad: aún saca el ganado a pastar bajo sus muros. Quitádselo.',
        ),
      ],
    },
    {
      id: 't_ganado',
      condition: done('a1_pastos'),
      effects: [
        walk(1, 'ganado', at(CAMP, -13, -12), 2.6),
        say(
          'Salom',
          '—Llevad esas reses a Bellavista: comerá quien sitia. Y ahora, los cañones: que no vuelvan a salir.',
        ),
        open('a1_canones'),
      ],
    },
    {
      id: 't_ganado_llega',
      condition: { type: 'unit_near', entityTag: 'ganado', pos: at(CAMP, -13, -12), radius: 9 },
      requiresAll: ['a1_pastos'],
      effects: [gone(1, 'ganado'), { type: 'resources', amount: { food: 250 } }],
    },
    {
      id: 't_salida_pastos',
      condition: { type: 'enemy_in_area', owner: 0, unitKinds: [UnitKind.ARTILLERY], pos: at(PASTURE), radius: 16 },
      requiresAll: ['a1_pastos'],
      effects: [
        sortie(EAST_GATE, at(PASTURE), [
          { kind: UnitKind.SOLDIER, count: 8 },
          { kind: UnitKind.MUSKETEER, count: 4 },
          { kind: UnitKind.REALISTA_DRAGON, count: 4 },
        ]),
        say('Salom', '—¡Salen a recobrar los pastos! Infantería, delante de las piezas.', 6),
      ],
    },
    {
      id: 't_acto2',
      condition: done('a1_canones'),
      effects: [
        gone(1, 'ganado'),
        { type: 'rest' },
        {
          type: 'act',
          kicker: 'Acto II · Febrero de 1825',
          title: 'Las banderas blancas',
          image: 'media/real-felipe/intro-baterias.webp',
          text: 'La plaza ya no tiene pastos. Salom manda levantar la batería Bolívar. Rodil deja salir a los que no puede alimentar: hasta abril cruzan 2789 personas con permiso. Después, ninguna de las dos líneas las quiere.',
        },
        {
          type: 'wave',
          owner: 0,
          units: [{ kind: UnitKind.WORKER, count: 9, tag: 'familias' }],
          pos: at(NO_MANS_LAND),
          radius: 5,
          quiet: true,
        },
        post(
          { x: NO_MANS_LAND.x + 3, z: NO_MANS_LAND.z - 7 },
          [{ kind: UnitKind.SOLDIER, count: 6, tag: 'piquete' }],
          4,
        ),
        { type: 'explore', pos: at(NO_MANS_LAND), radius: 18 },
        open('a2_fajinas'),
        open('a2_familias'),
      ],
    },
    {
      id: 't_familias_aviso',
      condition: opened('a2_familias'),
      effects: [
        say('Salom', '—He mandado no dejar pasar a nadie: cada boca que recibimos alarga la vida de la plaza.', 7),
        say(
          'Oficiales del sitio',
          '—General, son mujeres y niños. Rodil los echa a bayonetazos y nosotros los devolvemos. Dejadnos ir por ellos.',
        ),
        say('Salom', '—Id. Que coman de lo nuestro.', 5),
      ],
    },
    {
      id: 't_familias_libres',
      condition: { type: 'entity_dead', entityTag: 'piquete' },
      requiresAll: ['a1_canones'],
      effects: [
        walk(0, 'familias', at(CAMP, -13, -12), 1.9),
        say('Oficiales del sitio', '—Ya vienen. Abridles paso hasta Bellavista.', 6),
      ],
    },
    {
      id: 't_familias_salvas',
      condition: done('a2_familias'),
      effects: [gone(0, 'familias'), { type: 'resources', amount: { food: -120 } }],
    },
    {
      // Nobody gains by leaving them there: they are brought in later, and eat the same.
      id: 't_familias_tarde',
      condition: { type: 'objective', objectiveId: 'a2_familias', state: 'failed' },
      effects: [
        gone(0, 'familias'),
        gone(1, 'piquete'),
        { type: 'resources', amount: { food: -120 } },
        say('Oficiales del sitio', '—Los hemos traído de noche. No todos han llegado.', 7),
      ],
    },
    {
      id: 't_fajinas',
      condition: done('a2_fajinas'),
      effects: [say('Salom', '—Ya están las fajinas. Levantad los parapetos.', 5), open('a2_bateria')],
    },
    // Anastasio's royalist volunteers go for the brushwood the battery is made of.
    ...(
      [
        ['t_anastasio', 'a2_bateria', 5],
        ['t_anastasio_lena', 'a2_fajinas', 45],
      ] as const
    ).map(([id, goal, after]): TriggerDef => ({
      id,
      condition: opened(goal, after),
      unlessAny: ['a2_bateria'],
      unlessAlive: 'voluntarios',
      repeat: true,
      cooldown: 50,
      effects: [
        sortie(EAST_GATE, at(REAL_FELIPE_BATTERY_A_REAR), [
          { kind: UnitKind.SOLDIER, count: 6, tag: 'voluntarios' },
          { kind: UnitKind.RIFLEMAN, count: 4, tag: 'voluntarios' },
        ]),
        say(
          'Oficiales del sitio',
          '—¡Los voluntarios de Anastasio! ¡Vienen con teas, a quemar la leña de la batería!',
          6,
        ),
      ],
    })),
    ...undone('a2_bateria', 'a2_fajinas', REAL_FELIPE_BATTERY_A_REAR, '—¡Arde la leña! ¡Apartadlos de la obra!'),
    {
      id: 't_lena_quemada',
      condition: { type: 'enemy_in_area', pos: at(REAL_FELIPE_BATTERY_A_REAR), radius: 9 },
      requiresAll: ['a1_canones'],
      unlessAny: ['a2_fajinas'],
      repeat: true,
      cooldown: 8,
      effects: [{ type: 'resources', amount: { stone: -20 } }],
    },
    {
      id: 't_duelo',
      condition: done('a2_bateria'),
      effects: [
        { type: 'site_phase', phase: 'bateria_a' },
        relief(at(REAL_FELIPE_BATTERY_A, 6, 10), [
          { kind: UnitKind.ARTILLERY, count: 1 },
          { kind: UnitKind.SOLDIER, count: 6 },
        ]),
        ...[GUNS_EAST, GUNS_FAR_EAST].flatMap((place): TriggerEffect[] => [
          post(place, [
            { kind: UnitKind.ARTILLERY, count: 1, tag: 'baluarte' },
            { kind: UnitKind.SOLDIER, count: 7, tag: 'baluarte' },
            { kind: UnitKind.MUSKETEER, count: 3, tag: 'baluarte' },
          ]),
          { type: 'explore', pos: at(place), radius: 14 },
        ]),
        say('Salom', '—La Bolívar abre fuego. Rodil contesta con piezas al pie del muro: calladlas.', 7),
        open('a2_duelo'),
      ],
    },
    ...batteryFire('t_bolivar', 'a2_bateria', 'a2_duelo', [GUNS_EAST, GUNS_FAR_EAST]),
    {
      id: 't_acto3',
      condition: done('a2_duelo'),
      effects: [
        close('a2_familias', 'fail'),
        { type: 'rest' },
        {
          type: 'act',
          kicker: 'Acto III · Mayo de 1825',
          title: 'La zapa',
          image: 'media/real-felipe/intro-salidas.webp',
          text: 'Los muros no caen a cañonazos. Durante cuatro meses, soldados pardos y morenos cavan fosos cubiertos hacia el Callao, y los ingenieros de Juan Jacinto Puller adelantan las piezas tras ellos.',
        },
        { type: 'camera', pos: at(LEG_1.mid), seconds: 2.5 },
        // Months go by between the acts, and Lima feeds the camp.
        { type: 'resources', amount: { food: 200 } },
        relief(at(LEG_1.a, 6, 6), [
          { kind: UnitKind.SOLDIER, count: 10 },
          { kind: UnitKind.MUSKETEER, count: 4 },
        ]),
        open('a3_zapa1'),
      ],
    },
    {
      id: 't_zapa2',
      condition: done('a3_zapa1'),
      effects: [
        { type: 'site_phase', phase: 'zapa_1' },
        say(
          'Sitio del Callao',
          'Los sitiadores vocean proclamas y las mandan en botellas por el mar. Los sitiados silban para no oírlas.',
        ),
        open('a3_zapa2'),
      ],
    },
    {
      // Rodil comes out against the trench by his own clock, dug or not, and again while it is unfinished.
      id: 't_salidas_oleadas',
      condition: opened('a3_zapa1', 12),
      unlessAny: ['a3_zapa1'],
      unlessAlive: 'salida',
      repeat: true,
      cooldown: 35,
      effects: [
        sortie(SOUTH_GATE, at(LEG_1.mid), [
          { kind: UnitKind.SOLDIER, count: 8, tag: 'salida' },
          { kind: UnitKind.REALISTA_DRAGON, count: 3, tag: 'salida' },
          { kind: UnitKind.RIFLEMAN, count: 3, tag: 'salida' },
        ]),
        say('Puller', '—¡Salida! Que nadie suelte la pala: la tropa, delante de la zanja.', 6),
      ],
    },
    {
      id: 't_salida_zapa2',
      condition: opened('a3_zapa2', 12),
      unlessAny: ['a3_zapa2'],
      unlessAlive: 'salida',
      repeat: true,
      cooldown: 40,
      effects: [
        sortie(SOUTH_GATE, at(LEG_2.mid), [
          { kind: UnitKind.SOLDIER, count: 8, tag: 'salida' },
          { kind: UnitKind.RIFLEMAN, count: 4, tag: 'salida' },
        ]),
        sortie(EAST_GATE, at(REAL_FELIPE_BATTERY_B_REAR), [
          { kind: UnitKind.REALISTA_DRAGON, count: 5, tag: 'salida' },
          { kind: UnitKind.MUSKETEER, count: 3, tag: 'salida' },
        ]),
        say('Puller', '—Vienen por dos puertas: a la zanja y a la batería nueva.', 6),
      ],
    },
    {
      id: 't_piezas',
      condition: done('a3_zapa2'),
      effects: [
        { type: 'site_phase', phase: 'zapa_2' },
        relief(at(REAL_FELIPE_BATTERY_B_REAR, 4, 8), [
          { kind: UnitKind.ARTILLERY, count: 1 },
          { kind: UnitKind.SOLDIER, count: 8 },
          { kind: UnitKind.MUSKETEER, count: 4 },
        ]),
        post(GUNS_SOUTH, [
          { kind: UnitKind.ARTILLERY, count: 2, tag: 'piezas' },
          { kind: UnitKind.SOLDIER, count: 6, tag: 'piezas' },
          { kind: UnitKind.MUSKETEER, count: 4, tag: 'piezas' },
        ]),
        say('Puller', '—Mi batería ya manda sobre el muro. Callad primero esas piezas y cavaremos el último tramo.', 7),
        open('a3_piezas'),
      ],
    },
    ...batteryFire('t_puller', 'a3_zapa2', 'a3_piezas', [GUNS_SOUTH]),
    {
      id: 't_zapa3',
      condition: done('a3_piezas'),
      effects: [
        say(
          'Sitio del Callao',
          'El general Juan Illingworth manda ya la escuadra. En el campo, las tercianas matan más sitiadores que las balas; dentro, el escorbuto no perdona a nadie.',
        ),
        open('a3_zapa3'),
      ],
    },
    {
      id: 't_salida_zapa3',
      condition: opened('a3_zapa3', 12),
      unlessAny: ['a3_zapa3'],
      unlessAlive: 'salida',
      repeat: true,
      cooldown: 45,
      effects: [
        sortie(SOUTH_GATE, at(LEG_3.mid), [
          { kind: UnitKind.SOLDIER, count: 12, tag: 'salida' },
          { kind: UnitKind.MUSKETEER, count: 5, tag: 'salida' },
          { kind: UnitKind.REALISTA_DRAGON, count: 3, tag: 'salida' },
        ]),
        say('Puller', '—¡Sale todo lo que le queda! Aguantad: este tramo es el último.', 6),
      ],
    },
    ...undone('a3_zapa1', 'a2_duelo', LEG_1.mid, '—¡Están cegando la zanja! ¡Echadlos o habrá que cavarla otra vez!'),
    ...undone('a3_zapa2', 'a3_zapa1', LEG_2.mid, '—¡Han entrado en la zanja y la deshacen! ¡La tropa, aquí!'),
    ...undone('a3_zapa3', 'a3_piezas', LEG_3.mid, '—¡Ciegan el último tramo! ¡Que no quede uno dentro!'),
    ...forSalom('a1_canones', 170),
    ...['a2_fajinas', 'a2_bateria', 'a2_duelo', 'a3_zapa1', 'a3_zapa2', 'a3_piezas', 'a3_zapa3'].flatMap((goal) =>
      forSalom(goal, 160),
    ),
    ...['a4_guias', 'a4_corte', 'a4_collado', 'a4_santa_rosa', 'a4_aguantar'].flatMap((goal) => forSalom(goal, 170)),
    {
      id: 't_acto4',
      condition: done('a3_zapa3'),
      effects: [
        { type: 'site_phase', phase: 'zapa_3' },
        { type: 'rest' },
        {
          type: 'act',
          kicker: 'Acto IV · 3 de enero de 1826',
          title: 'Las minas del Santa Rosa',
          image: 'media/real-felipe/intro-obras.webp',
          pause: true,
          text: 'Ha pasado un año de sitio. De noche cruzan el campo Ponce de León y Riera, gobernador del castillo pequeño, el San Rafael de los realistas y Santa Rosa de los patriotas, con siete soldados. Dicen que está minado y que las guías salen del Real Felipe.',
        },
        post(
          { x: NO_MANS_LAND.x - 2, z: NO_MANS_LAND.z + 5 },
          [{ kind: UnitKind.SOLDIER, count: 9, tag: 'pasados' }],
          3,
        ),
        relief(at(LEG_1.mid, 4, 8), [
          { kind: UnitKind.SOLDIER, count: 10 },
          { kind: UnitKind.MUSKETEER, count: 6 },
        ]),
        { type: 'resources', amount: { food: 200 } },
        open('a4_guias'),
        open('a4_asaltar'),
      ],
    },
    {
      id: 't_pasados',
      condition: opened('a4_guias'),
      effects: [
        walk(1, 'pasados', at(CAMP, -8, 0), 2),
        say('Riera', '—Yo mandaba ese castillo. Si entráis sin cortar las guías, Rodil lo volará con vosotros dentro.'),
        say('Salom', '—El batallón Caracas está listo. ¿Cortamos antes las guías o vamos ya?', 7),
      ],
    },
    {
      id: 't_guias',
      condition: done('a4_guias'),
      effects: [
        close('a4_asaltar', 'fail'),
        gone(1, 'pasados'),
        post(REAL_FELIPE_FUSES, [
          { kind: UnitKind.SOLDIER, count: 7, tag: 'ronda' },
          { kind: UnitKind.RIFLEMAN, count: 3, tag: 'ronda' },
        ]),
        { type: 'explore', pos: at(REAL_FELIPE_FUSES), radius: 14 },
        say('Riera', '—Yo sé dónde pasan. Quitad la ronda y las corto con vuestros hombres.', 7),
        open('a4_corte'),
      ],
    },
    {
      id: 't_corte',
      condition: done('a4_corte'),
      effects: [
        say('Riera', '—Cortadas. Que las prenda cuando quiera.', 6),
        relief(at(LEG_3.mid, -2, 8), [{ kind: UnitKind.SOLDIER, count: 8 }]),
        open('a4_collado'),
      ],
    },
    {
      id: 't_asaltar',
      condition: done('a4_asaltar'),
      effects: [close('a4_guias', 'fail'), gone(1, 'pasados'), open('a4_collado')],
    },
    {
      id: 't_collado',
      condition: opened('a4_collado'),
      repeat: true,
      cooldown: 36,
      maxFires: 4,
      effects: [
        sortie(SOUTH_GATE, at(REAL_FELIPE_HUACA), [
          { kind: UnitKind.SOLDIER, count: 10 },
          { kind: UnitKind.MUSKETEER, count: 5 },
        ]),
      ],
    },
    // The castles' guns sweep the hillock while the Caracas digs in.
    ...[at(REAL_FELIPE_HUACA, -4, -3), at(REAL_FELIPE_HUACA, 5, 2)].map((pos, i): TriggerDef => ({
      id: `t_fuego_collado_${i}`,
      condition: { type: 'enemy_in_area', owner: 0, pos, radius: 5 },
      requiresAll: ['a3_zapa3'],
      unlessAny: ['a4_collado'],
      repeat: true,
      cooldown: 9 + i * 2,
      effects: [{ type: 'strike', owner: 0, pos, radius: 5, damage: 9 }],
    })),
    {
      id: 't_botes',
      condition: done('a4_collado'),
      effects: [
        say('Illingworth', '—Nueve botes y doscientos hombres. A las diez de la noche estaremos en la playa.', 7),
        { type: 'explore', pos: at(REAL_FELIPE_LANDING), radius: 26 },
        { type: 'camera', pos: at(REAL_FELIPE_LANDING, -16, -14), seconds: 3, reveal: 34 },
        open('a4_botes'),
      ],
    },
    {
      id: 't_desembarco',
      condition: done('a4_botes'),
      effects: [
        {
          type: 'reinforce',
          owner: 0,
          units: [
            { kind: UnitKind.SOLDIER, count: 10 },
            { kind: UnitKind.MUSKETEER, count: 8 },
          ],
          pos: at(REAL_FELIPE_LANDING, 0, 3),
          radius: 5,
        },
        // It stays behind its walls until the boats land: the assault is by land and sea at once.
        post(
          SANTA_ROSA_ANCHOR,
          [
            { kind: UnitKind.SOLDIER, count: 11, tag: 'santa_rosa' },
            { kind: UnitKind.MUSKETEER, count: 6, tag: 'santa_rosa' },
          ],
          8,
        ),
        // The men behind breastworks who had thrown back a hundred and twenty of the Caracas on the 4th.
        post(
          { x: SANTA_ROSA_ANCHOR.x + 15, z: SANTA_ROSA_ANCHOR.z + 3 },
          [{ kind: UnitKind.MUSKETEER, count: 8, tag: 'santa_rosa' }],
          4,
        ),
        say('Illingworth', '—¡A tierra! ¡Al castillo!', 5),
        say('Riera', '—Cuidado con el parapeto de fuera: esos doscientos ya rechazaron al Caracas el día 4.', 7),
        open('a4_santa_rosa'),
      ],
    },
    {
      // The days spent on the fuses let Rodil strengthen the castle.
      id: 't_refuerzo_castillo',
      condition: done('a4_botes'),
      requiresAll: ['a4_corte'],
      effects: [post(SANTA_ROSA_ANCHOR, [{ kind: UnitKind.SOLDIER, count: 4, tag: 'santa_rosa' }], 8)],
    },
    {
      // The mines nobody disarmed: the fuses were lit from the Real Felipe.
      id: 't_minas',
      condition: { type: 'enemy_in_area', owner: 0, pos: at(SANTA_ROSA_ANCHOR), radius: 15 },
      requiresAll: ['a4_botes'],
      // Not `requiresAll: ['a4_asaltar']`: either answer of a decision meets its whole group.
      unlessAny: ['a4_corte', 'a4_santa_rosa'],
      effects: [
        { type: 'strike', owner: 0, pos: at(SANTA_ROSA_ANCHOR), radius: 18, damage: 75 },
        { type: 'strike', owner: 1, pos: at(SANTA_ROSA_ANCHOR), radius: 10, damage: 40 },
        {
          type: 'dialogue',
          speaker: 'Riera',
          text: '—¡Ha prendido las minas! ¡Fuera de los muros!',
          duration: 6,
          urgent: true,
        },
      ],
    },
    {
      id: 't_santa_rosa',
      condition: done('a4_santa_rosa'),
      effects: [
        say(
          'Sitio del Callao',
          'Al amanecer del 9 de enero ondea en el Santa Rosa la bandera peruana. Rodil lo bombardea desde el torreón de la Reina.',
        ),
        open('a4_aguantar'),
      ],
    },
    {
      id: 't_contraataque',
      condition: opened('a4_aguantar'),
      repeat: true,
      cooldown: 32,
      maxFires: 4,
      effects: [
        sortie(SOUTH_GATE, at(SANTA_ROSA_ANCHOR, 6, 4), [
          { kind: UnitKind.SOLDIER, count: 12 },
          { kind: UnitKind.MUSKETEER, count: 5 },
          { kind: UnitKind.REALISTA_DRAGON, count: 3 },
        ]),
      ],
    },
    {
      id: 't_guias_mudas',
      condition: opened('a4_aguantar'),
      requiresAll: ['a4_corte'],
      effects: [say('Riera', '—Mirad el humo: ha prendido las guías. No llega a ninguna parte.', 7)],
    },
    ...[at(SANTA_ROSA_ANCHOR, 12, -4), at(SANTA_ROSA_ANCHOR, -3, 13)].map((pos, i): TriggerDef => ({
      id: `t_bombardeo_${i}`,
      condition: { type: 'enemy_in_area', owner: 0, pos, radius: 6 },
      requiresAll: ['a4_santa_rosa'],
      unlessAny: ['a4_aguantar'],
      repeat: true,
      cooldown: 7 + i * 2,
      effects: [{ type: 'strike', owner: 0, pos, radius: 6, damage: 10 }],
    })),
    {
      id: 't_acto5',
      condition: done('a4_aguantar'),
      effects: [
        { type: 'withdraw', owner: 1, pos: at(FORT), disband: true },
        { type: 'truce' },
        { type: 'site_phase', phase: 'parlamento' },
        relief(at(CAMP, -12, -8), [{ kind: UnitKind.SOLDIER, count: 12 }]),
        {
          type: 'act',
          kicker: 'Acto V · 11 de enero de 1826',
          title: 'La bandera blanca',
          image: 'media/real-felipe/intro-capitulacion.webp',
          text: 'A Rodil le quedan víveres para pocos días y el Santa Rosa ya no es suyo. El 11 de enero alza bandera blanca. Los comisionados se reúnen bajo un toldo, en la cabeza de la zapa.',
        },
        open('a5_toldo'),
      ],
    },
    {
      id: 't_plazo',
      condition: done('a5_toldo'),
      effects: [
        say('Rodil', '—Saldré con mis banderas y a tambor batiente, o no saldré.', 6),
        say('Salom', '—Dos cláusulas no las firmo. Tenéis tres horas; después hablan las baterías.', 7),
        open('a5_plazo'),
        open('a5_filas'),
      ],
    },
    {
      id: 't_firma',
      condition: done('a5_filas'),
      requiresAll: ['a5_plazo'],
      effects: [
        say(
          'Sitio del Callao',
          'La capitulación se firma el 22. El 23, a las ocho de la mañana, los patriotas forman en dos filas desde Bellavista hasta la puerta.',
        ),
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 14, tag: 'rendidos' },
            { kind: UnitKind.MUSKETEER, count: 6, tag: 'rendidos' },
          ],
          formation: 'column',
          pos: at(SOUTH_GATE),
          target: at(CAMP, -12, -8),
          radius: 5,
          quiet: true,
        },
        { type: 'camera', pos: at(ROAD, -8, -12), seconds: 2.5 },
        open('a5_salida'),
      ],
    },
    {
      id: 't_rendidos',
      condition: opened('a5_salida'),
      effects: [walk(1, 'rendidos', at(CAMP, -12, -8), 1.7)],
    },
    {
      id: 't_llaves',
      condition: done('a5_salida'),
      effects: [say('Salom', '—Dejan las armas con honor. Vamos por las llaves.', 6), open('a5_llaves')],
    },
    {
      id: 't_final',
      condition: done('a5_llaves'),
      effects: [
        say(
          'Salom',
          '—El Real Felipe es del Perú. Que no se diga que fue barato: dentro hay más muertos de hambre que de bala.',
          11,
        ),
      ],
    },
  ],
};
