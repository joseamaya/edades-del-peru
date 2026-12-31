import { Era, CivId, HistoricalPeriod, UnitKind, BuildingKind } from '../../../core/types';
import type { MissionDef, MissionPoint, TriggerDef, TriggerEffect } from '../../types';
import { YAHUAR_MAP_SIZE, chancaLength, yahuarLength, yahuarPoint } from '../../../model/defs/chancaSite';
import {
  YAHUAR_CARMENCA,
  YAHUAR_IMAGE,
  YAHUAR_INTICANCHA,
  YAHUAR_INTICANCHA_GATE,
  YAHUAR_PIRCA_NODES,
  YAHUAR_PIRCA_NODE_RADIUS,
} from '../../../model/defs/yahuarCusco';

// The field is sampled mirrored east-west (`chancaPoint`, `CHANCA_SITE_HEIGHTMAP`): the Chancas came from the
// west and north-west (Sarmiento ch. XXVI: Ichupampa, five leagues west of Cusco; Cieza, Señorío ch. XLV: by
// Vilcaconga onto Carmenca, over the city's north-west), so Cusco sits south-east and their camp north-west.
/** Cusco and the player's base, the pampa between the armies and the Chanca camp's terrace (normalized). */
const CHANCA_CUSCO = { x: 0.64, z: 0.62 } as const;
const CHANCA_PAMPA = { x: 0.5, z: 0.5 } as const;
/** The Chanca camp, standing in for Ichupampa (normalized); its centre is tagged `centro_chanca`. */
const CHANCA_HEIGHTS = { x: 0.2975, z: 0.38 } as const;
const CHANCA_CITY = CHANCA_HEIGHTS;
const CHANCA_CAMP_WORLD = { x: CHANCA_HEIGHTS.x * YAHUAR_MAP_SIZE, z: CHANCA_HEIGHTS.z * YAHUAR_MAP_SIZE };
// The three columns' entries off the player's base: Carmenca (north-west), the Apurímac road (west) and the
// Chocos-chacona side (south-west; Sarmiento: «in four directions»).
const CHANCA_WAVE_CARMENCA = {
  ref: 'player' as const,
  dx: -yahuarLength(chancaLength(34)),
  dz: -yahuarLength(chancaLength(20)),
};
const CHANCA_WAVE_WEST = {
  ref: 'player' as const,
  dx: -yahuarLength(chancaLength(40)),
  dz: yahuarLength(chancaLength(4)),
};
const CHANCA_WAVE_SOUTH = {
  ref: 'player' as const,
  dx: -yahuarLength(chancaLength(26)),
  dz: yahuarLength(chancaLength(20)),
};
/**
 * What each column marches on: the Carmenca works, the west pucará and the south-west one. Each point sits
 * clear of the fortress footprint and of the column's entry, so a wave never lands inside the ring it attacks.
 */
const TARGET_CARMENCA = { x: YAHUAR_CARMENCA.x + 10, z: YAHUAR_CARMENCA.z + 10 };
const TARGET_WEST = { x: 173, z: 206 };
const TARGET_SOUTH = { x: 180, z: 233 };
/** A world point as a mission point: no reference means absolute. */
const point = (p: { x: number; z: number }) => ({ dx: p.x, dz: p.z });
/** The slopes over Carmenca and the pampa where the undecided stand and watch, clear of the columns' roads. */
const ONLOOKERS = [
  { x: 160, z: 126 },
  { x: 184, z: 150 },
] as const;
/** Chocos-chacona, the way in from the south-west: where Chañan Curi Coca and her neighbours stand. */
const CHOCOS_CHACONA = { dx: 180, dz: 238 };
/** The feint from the north: Sarmiento counts four directions and names only Chocos-chacona. */
const CHANCA_WAVE_NORTH = { dx: 232, dz: 118 };
const TARGET_NORTH = { dx: 226, dz: 184 };
/** The image of Uscovilca on the pampa, and where its guard marches in from. */
const IMAGE = { dx: YAHUAR_IMAGE.x, dz: YAHUAR_IMAGE.z };
const IMAGE_GUARD_ENTRY = { dx: 100, dz: 196 };
/** The two sides Apu Mayta and Vicaquirao attack on (Sarmiento, ch. XXVII), and how far the beaten are followed. */
const IMAGE_NORTH = { dx: 146, dz: 178 };
const IMAGE_SOUTH = { dx: 146, dz: 207 };
const PURSUIT = { dx: 124, dz: 180 };
/** The ground in front of the Carmenca line where the pits are dug (Cieza, Señorío ch. XLV). */
const CARMENCA_PITS = { dx: 164, dz: 167 };
const PITS_RADIUS = 9;
/** The palm-wood stakes on the west road's slope (Cieza, ibid.). The side they stand on is the game's. */
const WEST_STAKES = { dx: 158, dz: 206 };
const STAKES_RADIUS = 9;
/** The spring where Sarmiento sets the prince's vision (ch. XXVII); its place here is the game's. */
export const YAHUAR_SUSURPUQUIO = { x: 198, z: 138 } as const;
/** Before the pits: where the prince and Asto Huaraca meet, and the Chanca camp of that night (Cieza, ch. XLV). */
const PARLEY = { dx: 148, dz: 164 };
const PARLEY_CHANCAS = { dx: 140, dz: 159 };
const NIGHT_CAMP = { x: 140, z: 170 } as const;
/** The back of that camp, on the road they came by: where Asto Huaraca goes for the night, away from the line. */
const ASTO_CAMP = { x: 116, z: 172 } as const;
/** The Carmenca works and the House of the Sun's gateway, in world metres (`yahuarCusco.ts`). */
const CARMENCA = { dx: YAHUAR_CARMENCA.x, dz: YAHUAR_CARMENCA.z };
const INTICANCHA_GATE = { dx: YAHUAR_INTICANCHA_GATE.x, dz: YAHUAR_INTICANCHA_GATE.z };
/** The staging height on the road to Ichupampa, and the route the defeated take towards Andahuaylas. */
const YAHUAR_MARCHA = { dx: 136, dz: 208 };
/**
 * Ichupampa: the open grass west of the pampa, where the second battle is fought in the field (Sarmiento, ch.
 * XXVIII: the armies «encountered, and mixed together»). Each sinchi leads his own body; the order is a game choice.
 */
const ICHUPAMPA_TOMAY = { dx: 108, dz: 222 };
const ICHUPAMPA_ASTO = { dx: 88, dz: 194 };
/** The sinchis stand behind their men, on the side away from Cusco. */
const ICHUPAMPA_TOMAY_POST = { dx: ICHUPAMPA_TOMAY.dx - 9, dz: ICHUPAMPA_TOMAY.dz + 3 };
const ICHUPAMPA_ASTO_POST = { dx: ICHUPAMPA_ASTO.dx - 10, dz: ICHUPAMPA_ASTO.dz - 2 };
const ICHUPAMPA_FIELD = { dx: 98, dz: 208 };
/** Carmenca's height over the field, from which the two bodies can be told apart. */
const ICHUPAMPA_LOOKOUT = { dx: 150, dz: 166 };
/** Where the host gathers more men (Sarmiento, ch. XXVIII), and where the beaten run. */
const CHANCA_RECRUITS = { dx: 96, dz: 146 };
const CAMP_ROAD = { dx: 102, dz: 174 };
const CHANCA_FLIGHT = { dx: 30, dz: 112 };
/** Viracocha's retreat in the northern hills: the chronicles do not agree on the place (Sarmiento, ch. XXVIII). */
const VIRACOCHA_CAMP = { x: 172, z: 100 } as const;
/** Everyone who left with him: they walk out at the start, and stay in the hills until the fringe. */
const VIRACOCHA_COURT = ['inca_viracocha', 'inca_urco', 'corte_viracocha'] as const;
/** The wood on the way back where Urco's men wait (Betanzos, ch. IX), and the slopes over and under it. */
export const YAHUAR_WOOD = { x: 210, z: 116 } as const;
const WOOD_NORTH = { dx: 214, dz: 103 };
const WOOD_SOUTH = { dx: 209, dz: 130 };
/** A column is fighting while it stands this close to what it attacks; past it, its men have gone back to camp. */
const COLUMN_FIELD = 70;
/** Seconds the player has between the reconnaissance and the assault. */
const PREPARATION_TIME = 270;
/** The night the parley wins, counted from the choice: longer than what was left of the clock it replaces. */
const NIGHT_TIME = 290;
/** The posts beside the gate are the line itself; the two outer ones are the optional reinforcement. */
const PIRCA_LINE = YAHUAR_PIRCA_NODES.slice(1, -1);
const PIRCA_WINGS = [YAHUAR_PIRCA_NODES[0]!, YAHUAR_PIRCA_NODES[YAHUAR_PIRCA_NODES.length - 1]!];
const YAHUAR_ANDAHUAYLAS = { dx: 35.2, dz: 141.6 };
/** The stone depot of the works, on the plaza's east edge, and the court before the House of the Sun. */
const YAHUAR_DEPOT = { dx: 226, dz: 212 };
const YAHUAR_COURT = { dx: 228, dz: 192 };
/**
 * The Killke town's quarters round the pampa (`yahuarCusco.ts`): Carmenca's spur, the upper town to the north, the kanchas north and
 * south of the Inticancha with the masons' yard, the southern edge and the storehouses up the eastern slope.
 * Trees, stone and the player's buildings keep off them. World metres, normalised to the map.
 */
const townKeepout = (x: number, z: number, rx: number, rz: number) => ({
  x: x / YAHUAR_MAP_SIZE,
  z: z / YAHUAR_MAP_SIZE,
  rx: rx / YAHUAR_MAP_SIZE,
  rz: rz / YAHUAR_MAP_SIZE,
});
/** The House of the Sun's terrace from corner to corner, and how near the plaza the player's people look over it. */
const INTICANCHA_VIEW = { radius: 32, from: 60 } as const;
const TOWN_KEEPOUTS = [
  townKeepout(172.5, 137.5, 22.5, 22),
  townKeepout(216, 160, 19.5, 11),
  townKeepout(258, 155, 19, 11),
  townKeepout(258, 214.5, 19, 11),
  townKeepout(216, 246, 19.5, 11),
  townKeepout(294, 211.5, 4.5, 15),
];
/**
 * Open ground no tree or outcrop is scattered on: the plaza (Huacaypata) round the opening base and the pampa
 * west and south of it, where the columns fight, the parley, and Ichupampa, where the two hosts meet in the open. The stone is
 * cut up the hill (`quarries`).
 */
const OPEN_GROUND = [
  townKeepout(211, 206, 25, 26),
  townKeepout(153, 213, 33, 27),
  townKeepout(ICHUPAMPA_FIELD.dx - 2, ICHUPAMPA_FIELD.dz, 28, 27),
  // The parley, and the ground south of it, on the camera's side: a crown there covers the two men talking.
  townKeepout(PARLEY.dx - 3, PARLEY.dz + 1, 10, 10),
];
/** The player's seat on the plaza, in world metres (`CHANCA_CUSCO` on the 320 m map). */
const YAHUAR_SEAT = { x: CHANCA_CUSCO.x * YAHUAR_MAP_SIZE, z: CHANCA_CUSCO.z * YAHUAR_MAP_SIZE };
/**
 * The four pucarás on the plaza's rim, in world metres: two on the northern rim under the upper town (outside the
 * Carmenca ring the pircas go in), and west and south-west over the pampa. None stands on the plaza itself.
 */
const PLAZA_PUCARAS = [
  { x: 197, z: 178 },
  { x: 181, z: 206 },
  { x: 188, z: 231 },
  { x: 221, z: 177 },
];
/**
 * The Chanca columns fight as an Andean host (`waveFormation.ts`): the slingers open the battle as a screen
 * ahead of the club-and-mace mass, which holds behind them and then closes (Cobo, lib. XIV; Sarmiento
 * ch. XXVII). The three columns play different beats: the barrage at Carmenca, a flanking wing on the west
 * road and a charge from the south-west.
 */
const CHANCA_ASSAULT = { kind: 'barrage' as const, seconds: 15, standoff: 30 };
const CHANCA_FLANK = { kind: 'flank' as const, seconds: 10, standoff: 26, share: 0.4, reach: 16 };
const CHANCA_VOLLEY = { kind: 'volley' as const, seconds: 8, standoff: 18 };
/** The Inticancha's works: the crew eats from the depot while it lays the stored stone and wood. */
const YAHUAR_WORK_TURN_TIME = 25;
const YAHUAR_CREW_FOOD = 1.5;
/** The materials the work turn consumes, in the depot before the works start: more stone was a minute of nothing. */
const YAHUAR_WORKS_STOCK = { stone: 160, wood: 50, food: 100 } as const;

/** What Act I may leave unfinished: the assault closes it, so no stale goal stays on the panel. */
const ACT_I_PREPARATIONS = [
  'a1_mensajeros',
  'a1_pircas',
  'a1_acceso',
  'a1_hoyos',
  'a1_estacas',
  'a1_alas',
  'a1_tierras',
  'a1_fuente',
  'a1_listo',
  'a1_vista',
  'a1_encuentro',
  'a1_palabras',
  'a1_rina',
  'a1_oscurece',
] as const;
/** The bodies beaten before Cusco, and those of Ichupampa. */
const BEATEN_AT_CUSCO = [
  'columna_carmenca',
  'columna_oeste',
  'columna_sur',
  'columna_norte',
  'guardia_imagen',
  'guardia_norte',
  'guardia_sur',
] as const;
const ICHUPAMPA_HOST = ['ala_tomay', 'hueste_asto', 'refuerzo_chanca'] as const;

const at = (p: { x: number; z: number }): MissionPoint => ({ dx: p.x, dz: p.z });
/** A line on screen long enough to be read; without a speaker, the narrator's. */
const say = (text: string, speaker?: string, duration = Math.max(5, Math.ceil(text.length / 18))): TriggerEffect => ({
  type: 'dialogue',
  text,
  duration,
  ...(speaker ? { speaker } : {}),
});
/** A line that holds only while these goals are open: events may overtake it before its turn to be read. */
const whileOpen = (until: string[], line: TriggerEffect): TriggerEffect =>
  line.type === 'dialogue' ? { ...line, until } : line;
const activate = (...ids: string[]): TriggerEffect[] =>
  ids.map((objectiveId) => ({ type: 'objective', objectiveId, state: 'activate', announce: true }));
const objective = (objectiveId: string, state: 'complete' | 'fail'): TriggerEffect => ({
  type: 'objective',
  objectiveId,
  state,
});
/** What follows a goal, once and on its completion. */
const after = (
  id: string,
  objectiveId: string,
  effects: TriggerEffect[],
  gate: Partial<TriggerDef> = {},
): TriggerDef => ({ id, condition: { type: 'objective', objectiveId, state: 'completed' }, ...gate, effects });
/** The clock has run out: what was not finished is closed, and a man brings the warning (Sarmiento, ch. XXVII). */
const toArms = (): TriggerEffect[] => [
  ...ACT_I_PREPARATIONS.map((id) => objective(id, 'fail')),
  {
    type: 'wave',
    owner: 0,
    quiet: true,
    units: [{ kind: UnitKind.SCOUT, count: 1, tag: 'quilliscachi' }],
    spawn: { dx: CARMENCA.dx + 6, dz: CARMENCA.dz + 8 },
    pos: { ref: 'player', dx: 6, dz: -10 },
    objective: 'position',
  },
  {
    type: 'dialogue',
    speaker: 'Un quilliscachi',
    text: '¡A las armas! ¡Los chancas están encima! Yo los he visto.',
    urgent: true,
  },
  ...activate('a1_alarma'),
];
const pits = (id: string, maxFires: number, gate: Partial<TriggerDef>): TriggerDef => ({
  id,
  condition: { type: 'enemy_in_area', pos: CARMENCA_PITS, radius: PITS_RADIUS },
  requiresAll: ['a1_hoyos', 'a1_alarma'],
  repeat: true,
  cooldown: 3,
  maxFires,
  ...gate,
  effects: [{ type: 'strike', pos: CARMENCA_PITS, radius: PITS_RADIUS, damage: 26, quiet: true }],
});
/** One side of the image's guard, that breaks when a captain of Cusco takes its ground. */
const imageWing = (tag: string, pos: MissionPoint): TriggerEffect => ({
  type: 'wave',
  owner: 1,
  quiet: true,
  units: [
    { kind: UnitKind.CHANCA_WARRIOR, count: 2, tag },
    { kind: UnitKind.SOLDIER, count: 3, tag },
    { kind: UnitKind.MUSKETEER, count: 2, tag },
  ],
  spawn: IMAGE_GUARD_ENTRY,
  pos,
  radius: 4,
  objective: 'position',
  formation: 'host',
  tactic: { kind: 'hold_works' },
});
const neighbours = (soldiers: number, slingers: number): TriggerEffect => ({
  type: 'reinforce',
  owner: 0,
  units: [
    { kind: UnitKind.SOLDIER, count: soldiers },
    { kind: UnitKind.INCA_SLINGER, count: slingers },
  ],
  pos: { dx: 168, dz: 204 },
  radius: 6,
  objective: 'position',
});
/** Urco's men: with `chase` they come out of the wood and go after the prince; without it they lie in wait there. */
const urcosMen = (warriors: number, slingers: number, spawn: MissionPoint, chase?: MissionPoint): TriggerEffect => ({
  type: 'wave',
  owner: 1,
  units: [
    { kind: UnitKind.INCA_WARRIOR, count: warriors, tag: 'gente_urco' },
    { kind: UnitKind.INCA_SLINGER, count: slingers, tag: 'gente_urco' },
  ],
  spawn,
  radius: chancaLength(3),
  formation: 'host',
  ...(chase ? { pos: chase, target: chase } : { pos: spawn, objective: 'position' }),
});

/** Three rows of stakes across the slope, the pits in two staggered lines, and the tents of the night camp. */
const STAKE_ROWS = [0, 1, 2].flatMap((row) =>
  Array.from({ length: 13 }, (_, i) => ({
    x: WEST_STAKES.dx - 3 + row * 3,
    z: WEST_STAKES.dz - 9 + i * 1.5 + (row % 2) * 0.75,
  })),
);
const PIT_SPOTS = Array.from({ length: 9 }, (_, i) => ({
  x: CARMENCA_PITS.dx + (i - 4) * 1.5 + (i % 2) * 2.4,
  z: CARMENCA_PITS.dz - (i - 4) * 1.5 + (i % 2) * 2.4,
}));
const NIGHT_TENTS = [
  { x: 131, z: 160 },
  { x: 136, z: 155 },
  { x: 129, z: 168 },
  { x: 129, z: 178.5 },
  { x: 141, z: 179 },
  { x: 125, z: 162 },
] as const;

/** A normalized layout point, or an offset from the player's base, in world metres for the cinema map. */
const world = (p: { x: number; z: number }) => ({ x: p.x * YAHUAR_MAP_SIZE, z: p.z * YAHUAR_MAP_SIZE });
const fromCusco = (p: { dx: number; dz: number }) => ({
  x: CHANCA_CUSCO.x * YAHUAR_MAP_SIZE + p.dx,
  z: CHANCA_CUSCO.z * YAHUAR_MAP_SIZE + p.dz,
});

export const m5YahuarPampa: MissionDef = {
  id: 'm5_yahuar_pampa',
  commanders: [
    'cusi_yupanqui',
    'apu_mayta',
    'vicaquirao',
    'chanan_curi_coca',
    'inca_viracocha',
    'inca_urco',
    'asto_huaraca',
    'tomay_huaraca',
  ],
  commanderNotes: {
    asto_huaraca: 'Sinchi chanca · manda en Ichupampa',
    tomay_huaraca: 'Sinchi chanca · guarda con él la imagen de Uscovilca',
  },
  title: 'Yahuar Pampa',
  subtitle: 'Cusco · c. 1438 (cronología tradicional)',
  history:
    'Hacia 1438, según la cronología tradicional, los chancas de Andahuaylas, guiados por los sinchis Asto Huaraca y Tomay Huaraca y con la imagen de su fundador Uscovilca, marchan sobre el Cusco. El inca Viracocha y su heredero Urco huyen; el príncipe Cusi Yupanqui organiza la defensa.\n' +
    'Resiste el asalto al Cusco y vence a los sinchis en Ichupampa. De esta victoria nacerá el Tahuantinsuyo.',
  victory:
    'Cusi Yupanqui vence a los chancas, primero ante el Cusco y luego en Ichupampa, y asume el poder como Pachacútec, el que transforma el mundo. La casa del Sol se levanta de nuevo y comienza el imperio.',
  defeat: 'El Cusco cae ante los chancas y el imperio no llega a nacer.',
  period: HistoricalPeriod.LATE_HORIZON,
  statsPeriod: true,
  // The city is his: the House of the Sun is in plain view from the fringe to the last stone, not a black patch.
  lookouts: [{ pos: point(YAHUAR_INTICANCHA), ...INTICANCHA_VIEW, opens: 'a5_retorno' }],
  tutorial: true,
  modelMission: true,
  fates: {
    // The captains go on to serve Pachacútec (Sarmiento, chs. XXVII–XXXV): beaten, they leave the fight and mend.
    apu_mayta: 'wounded',
    vicaquirao: 'wounded',
    chanan_curi_coca: 'wounded',
    andas_uscovilca: 'untouchable',
  },
  bystanders: [
    ...VIRACOCHA_COURT.map((tag) => ({ tag })),
    { tag: 'quilliscachi' },
    // «Great numbers of men» came down from the hills once the prince had charged (Sarmiento, ch. XXVII).
    { tag: 'gente_cerros', until: 'a3_carga' },
    // They talk before they fight.
    { tag: 'comitiva_asto', until: 'a1_palabras' },
    // Both sinchis die at Ichupampa, not before: until then no one fights them.
    { tag: 'asto_huaraca', until: 'a3_persigue' },
    { tag: 'tomay_huaraca', until: 'a3_persigue' },
  ],
  markers: [
    { kind: 'spring', pos: YAHUAR_SUSURPUQUIO, yaw: 0.25 },
    { kind: 'stakes', from: 'a1_estacas', until: 'a5_borla', at: STAKE_ROWS, yaw: -Math.PI / 2 },
    { kind: 'pits', from: 'a1_hoyos', until: 'a5_borla', at: PIT_SPOTS },
    { kind: 'camp', from: 'a1_palabras', until: 'a3_persigue', at: NIGHT_TENTS, cloth: true },
  ],
  narrator: 'Cusi Yupanqui',
  // Played as a letterboxed film: two in-engine stills and a campaign map drawn from this terrain. The columns
  // on the map enter where the mission's waves spawn and march on the access each one attacks. The intro states
  // the siege, not its outcome: the counterattack and Pachacútec belong to the act cards and the epilogue.
  introStyle: 'cinema',
  intro: [
    {
      kicker: 'Cusco · c. 1438',
      title: 'La amenaza chanca',
      text: 'Los chancas, guiados por los sinchis Asto Huaraca y Tomay Huaraca y con la imagen de su fundador Uscovilca, marchan sobre el Cusco. El inca Viracocha y su heredero huyen; el príncipe Cusi Yupanqui organiza la defensa.',
      seconds: 13,
      source: 'docs/historia/campanas/yahuar_pampa.md',
      image: 'media/chanca/cine-cusco.webp',
      motion: 'push',
    },
    {
      kicker: 'Yahuar Pampa',
      title: 'La pampa de sangre',
      text: 'Desde su campamento de Ichupampa, a cinco leguas del Cusco en la geografía real y acercado aquí para poder jugarlo, las columnas chancas avanzan por Carmenca, por el oeste y por Chocos-chacona. Cusi resiste con los pocos que se quedaron; de esta defensa nace la tradición de los pururaucas.',
      seconds: 18,
      source: 'docs/historia/campanas/yahuar_pampa.md',
      map: {
        // From the Chanca camp in the west to the Cusco pucarás.
        view: { ...yahuarPoint({ x: 34, z: 56 }), size: yahuarLength(156) },
        marks: [
          { ...world(CHANCA_CUSCO), label: 'Cusco', side: 'place' },
          { ...world(CHANCA_PAMPA), label: 'Llano de Carmenca', side: 'place' },
          { ...world(CHANCA_HEIGHTS), label: 'Campamento de Ichupampa', side: 'place' },
          {
            ...fromCusco({ dx: chancaLength(8), dz: chancaLength(8) }),
            label: 'Cusi Yupanqui',
            side: 'player',
            delay: 0.6,
          },
          { ...world(CHANCA_CITY), label: 'Asto Huaraca', side: 'enemy', delay: 1 },
        ],
        routes: [
          {
            side: 'enemy',
            label: 'Por Carmenca',
            points: [fromCusco(CHANCA_WAVE_CARMENCA), TARGET_CARMENCA],
            delay: 1.8,
          },
          {
            side: 'enemy',
            label: 'Por el oeste',
            points: [fromCusco(CHANCA_WAVE_WEST), TARGET_WEST],
            delay: 4.4,
          },
          {
            side: 'enemy',
            label: 'Por Chocos-chacona',
            points: [fromCusco(CHANCA_WAVE_SOUTH), TARGET_SOUTH],
            delay: 6.6,
          },
        ],
      },
    },
    {
      kicker: 'Tu mando',
      title: 'Defiende el Cusco',
      text: 'Los chancas están a punto de llegar y no hay tiempo para todo: cierra Carmenca, cava hoyos o llama a más gente. Después, Cusi Yupanqui debe abrirse paso hasta la imagen de Uscovilca. Si el príncipe muere, la defensa se deshace.',
      seconds: 15,
      source: 'docs/historia/campanas/yahuar_pampa.md',
      image: 'media/chanca/cine-defensa.webp',
      motion: 'pan-right',
    },
  ],
  epilogueImage: 'media/chanca/intro-epilogo.webp',
  playerCiv: CivId.INCA,
  enemyCiv: CivId.CHANCA,
  region: 'high_andes',
  map: { seed: 1438, type: 'andes', size: YAHUAR_MAP_SIZE },
  // The 320 m pilot keeps the model-mission crossing band: 320 m / (2.4 m/s × 0.9) ≈ 2:28. The pampa gains
  // room, not walking time.
  unitSpeedScale: 0.9,
  layout: {
    labels: [
      { text: 'Cusco', x: CHANCA_CUSCO.x, z: CHANCA_CUSCO.z, kind: 'settlement' },
      { text: 'Llano de Carmenca', x: CHANCA_PAMPA.x, z: CHANCA_PAMPA.z, kind: 'region' },
      { text: 'Campamento de Ichupampa', x: CHANCA_HEIGHTS.x, z: CHANCA_HEIGHTS.z, kind: 'region' },
      {
        text: 'Ichupampa',
        x: ICHUPAMPA_FIELD.dx / YAHUAR_MAP_SIZE,
        z: ICHUPAMPA_FIELD.dz / YAHUAR_MAP_SIZE,
        kind: 'region',
      },
      {
        text: 'Camino a Andahuaylas',
        x: YAHUAR_ANDAHUAYLAS.dx / YAHUAR_MAP_SIZE,
        z: YAHUAR_ANDAHUAYLAS.dz / YAHUAR_MAP_SIZE,
        kind: 'region',
      },
    ],
    base: { x: CHANCA_CUSCO.x, z: CHANCA_CUSCO.z },
    enemyBase: { x: CHANCA_CITY.x, z: CHANCA_CITY.z },
    // The host's founder came on its men's shoulders and was left on the pampa (Sarmiento, ch. XXVII).
    litter: {
      tag: 'andas_uscovilca',
      halt: YAHUAR_IMAGE,
      image: true,
      until: 'a5_borla',
      bearers: 'chanca_worker_m',
    },
    groves: [
      {
        x: YAHUAR_WOOD.x / YAHUAR_MAP_SIZE,
        z: YAHUAR_WOOD.z / YAHUAR_MAP_SIZE,
        rx: 12 / YAHUAR_MAP_SIZE,
        rz: 11 / YAHUAR_MAP_SIZE,
        count: 13,
      },
    ],
    // The roads the armies and the stone use: the Carmenca approach, the Ichupampa road (compressed: five
    // leagues in the sources), the retreat towards Andahuaylas and the southern approach.
    roads: [
      { from: { ref: 'player', dx: 0, dz: 0 }, to: CARMENCA, width: 4 },
      {
        from: CARMENCA,
        to: { dx: CHANCA_CAMP_WORLD.x + 9, dz: CHANCA_CAMP_WORLD.z },
        width: 3.5,
        stonePath: true,
      },
      {
        from: { dx: CHANCA_CAMP_WORLD.x - 9, dz: CHANCA_CAMP_WORLD.z },
        to: YAHUAR_ANDAHUAYLAS,
        width: 3.5,
        stonePath: true,
      },
      { from: CHANCA_WAVE_SOUTH, to: { ref: 'player', dx: 0, dz: 0 }, width: 3 },
    ],
    site: {
      id: 'chanca_site',
      y: 5,
      focus: { x: CHANCA_HEIGHTS.x, z: CHANCA_HEIGHTS.z },
      // The camp, the House of the Sun's terrace, the Carmenca works and the town stay clear of trees and buildings.
      keepout: [
        { x: CHANCA_HEIGHTS.x, z: CHANCA_HEIGHTS.z, rx: 0.1, rz: 0.09 },
        { x: 0.8, z: 0.6, rx: 0.075, rz: 0.08 },
        { x: 0.543, z: 0.555, rx: 0.05, rz: 0.05 },
        ...TOWN_KEEPOUTS,
        ...OPEN_GROUND,
      ],
      buildKeepout: [
        { x: CHANCA_HEIGHTS.x, z: CHANCA_HEIGHTS.z, rx: 0.11, rz: 0.1 },
        { x: 0.8, z: 0.6, rx: 0.075, rz: 0.08 },
        // The Carmenca approach stays open to building: the player's pircas go there (Act I).
        ...TOWN_KEEPOUTS,
      ],
    },
    // The stone is cut on Sacsayhuamán's flank, over the city, as Cusco's builders did; the scatter leaves the
    // plaza open, so the pircas' and the House of the Sun's stone is carried down the hill.
    quarries: [
      { x: 250 / YAHUAR_MAP_SIZE, z: 122 / YAHUAR_MAP_SIZE, amount: 500 },
      { x: 272 / YAHUAR_MAP_SIZE, z: 136 / YAHUAR_MAP_SIZE, amount: 500 },
    ],
    terrain: {
      flats: [
        { name: 'Pampa de Yahuar', x: CHANCA_CUSCO.x, z: CHANCA_CUSCO.z, rx: 0.15, rz: 0.12 },
        { name: 'Alturas del Cusco', x: CHANCA_HEIGHTS.x, z: CHANCA_HEIGHTS.z, rx: 0.12, rz: 0.1 },
      ],
    },
  },
  mapOverrides: {
    // Food shrub and cactus of the highlands (`docs/historia/paisaje-inca.md`).
    berryShrub: 'aguaymanto',
    cactus: 'cusco',
    culturalLandscape: null,
    // No mines: the silver slot is prestige goods, which nobody digs up.
    resources: { noMines: true },
    // The Cusco pampa is high puna: the andes kit replaces the generic broadleaf/conifer mix with molle,
    // riverbank willow and an ichu ground cover. Density stays low so the battle line reads.
    vegetationKit: 'andes',
    vegetation: {
      density: 0.08,
      groundCover: 0.08,
      groundCoverWeights: { grass: 0, ichu: 1.6, pebble: 0, gravel: 0 },
      variants: { molle: 0.6, sauce: 0.4, broad: 0, needle: 0 },
    },
  },
  atmosphere: {
    fogDensity: 0.0012,
    sunWarmth: 0.94,
    skyTint: '#c9cdd2',
    naturalLight: { bounce: '#8a8468', ground: { trodden: '#8f7752', tilled: '#6c5a3d' } },
  },
  timeOfDay: 'morning',
  startingEra: Era.TAHUANTINSUYO,
  // The stone in store covers the line of pircas; the gate, the wings and, years later, the House of the Sun are
  // quarried by hand.
  startingResources: { food: 500, wood: 350, silver: 300, stone: 50 },
  start: {
    enemyOpeningUnits: false,
    // The pucarás stand on the plaza's rim, over the western approaches the columns come by, and the
    // Huacaypata between them stays open ground (`openPlaza`).
    buildings: PLAZA_PUCARAS.map((p) => ({
      kind: BuildingKind.FORTRESS,
      dx: p.x - YAHUAR_SEAT.x,
      dz: p.z - YAHUAR_SEAT.z,
    })),
    units: [
      { kind: UnitKind.INCA_WARRIOR, dx: chancaLength(8), dz: chancaLength(8), tag: 'cusi_yupanqui', count: 1 },
      { kind: UnitKind.INCA_WARRIOR, dx: chancaLength(5), dz: chancaLength(7), tag: 'apu_mayta', count: 1 },
      { kind: UnitKind.INCA_WARRIOR, dx: chancaLength(8), dz: chancaLength(5), tag: 'vicaquirao', count: 1 },
      { kind: UnitKind.SOLDIER, dx: chancaLength(6), dz: chancaLength(10), count: 12 },
      { kind: UnitKind.INCA_SLINGER, dx: chancaLength(10), dz: chancaLength(10), count: 8 },
      // The townspeople who stayed: they bring the stone for the Carmenca pircas.
      { kind: UnitKind.WORKER, dx: -chancaLength(4), dz: -chancaLength(2), count: 5 },
      // Viracocha, Urco and some of those who leave with them: they walk out as the mission opens.
      { kind: UnitKind.INCA_WARRIOR, dx: 2, dz: -14, tag: 'inca_viracocha', count: 1 },
      { kind: UnitKind.INCA_WARRIOR, dx: -1, dz: -15, tag: 'inca_urco', count: 1 },
      { kind: UnitKind.SOLDIER, dx: 0, dz: -19, tag: 'corte_viracocha', count: 3 },
      { kind: UnitKind.WORKER, dx: 3, dz: -10, tag: 'corte_viracocha', count: 4 },
    ],
  },
  mark: [
    { tag: 'cusco', kind: BuildingKind.CENTER, owner: 0 },
    { tag: 'centro_chanca', kind: BuildingKind.CENTER, owner: 1 },
  ],
  // The Chanca host is a marching army: its camp and a scripted city garrison, no peasant economy.
  // A field battle: the garrison opens at the centre and the host keeps the AI's own attacks, which can
  // pull it and the columns toward the player's base after their authored move.
  // The authored columns carry the offensive (`attacks: false`): the Act I works are not raided before the
  // assault, and the integrated Chancas stay quiet through the rebuild.
  enemy: { active: true, difficulty: 'hard', aggression: 1.3, economy: false, attacks: false },
  // The Inca line is melee and slings: no bow (RIFLEMAN) and no market economy in the Cusco defence.
  allowedUnits: [
    UnitKind.WORKER,
    UnitKind.SOLDIER,
    UnitKind.INCA_WARRIOR,
    UnitKind.INCA_SLINGER,
    UnitKind.SCOUT,
    UnitKind.COMMISSAR,
  ],
  allowedBuildings: [
    BuildingKind.HOUSE,
    BuildingKind.FARM,
    BuildingKind.MILL,
    BuildingKind.SAWMILL,
    BuildingKind.REFINERY,
    BuildingKind.BARRACKS,
    BuildingKind.ARSENAL,
    BuildingKind.WALL,
    BuildingKind.GATE,
    BuildingKind.TOWER,
    BuildingKind.FORTRESS,
    BuildingKind.INSTITUTE,
  ],
  allowedTechs: ['irrigation_canal', 'andean_loom', 'quipus_watchers', 'amauta_words', 'swift_chasquis'],
  // The pircas are piled up by the workers, not dropped in place like the generic wall segments.
  labouredBuildings: [BuildingKind.WALL, BuildingKind.GATE],
  // The seat stands on the Huacaypata, the town's open ground: no plots or household props round it.
  openPlaza: true,
  // A low fieldstone parapet, not the generic crenellated wall.
  buildingModels: { [BuildingKind.WALL]: { type: 'pirca' }, [BuildingKind.FARM]: { type: 'anden' } },
  // The host is on the march: Cieza gives it tents, never houses or walls.
  enemyBuildings: {
    [BuildingKind.CENTER]: { model: { type: 'chiefs_tent' }, name: 'Tienda de los capitanes' },
    [BuildingKind.HOUSE]: { model: { type: 'camp_tent' }, name: 'Tienda' },
  },
  // The silver slot is prestige goods (cumbi cloth and metal), never coin; the seat on the Huacaypata is no colonial
  // «Plaza Mayor».
  resourceNames: { silver: 'Bienes de prestigio' },
  resourceIcons: { silver: '🧶' },
  // The goods come with the war chest: what the workshops and the seat's works may ask for. Building costs ask for none.
  buildingCosts: {
    [BuildingKind.REFINERY]: { wood: 60 },
    [BuildingKind.BARRACKS]: { wood: 120 },
    [BuildingKind.ARSENAL]: { wood: 100 },
    [BuildingKind.INSTITUTE]: { wood: 100 },
    [BuildingKind.FORTRESS]: { wood: 200, stone: 80 },
  },
  buildingNames: {
    [BuildingKind.CENTER]: 'Sede del Inca',
    [BuildingKind.WALL]: 'Pirca',
    [BuildingKind.GATE]: 'Puerta de pirca',
    [BuildingKind.FORTRESS]: 'Pucará',
    [BuildingKind.ARSENAL]: 'Casa de armas',
    [BuildingKind.FARM]: 'Andén',
    [BuildingKind.MILL]: 'Depósito de la obra',
  },
  // Act V stockpiles stone, wood and food "in the depot", so the depot takes all three. As a plain troje it took
  // food only: a player whose centre fell to the Chanca assault had nowhere to unload stone, and the crew stood
  // at the quarry with full loads for good.
  buildingDropTypes: {
    [BuildingKind.MILL]: ['food', 'wood', 'stone'],
  },
  objectives: [
    // --- Act I: los que se quedaron (Sarmiento chs. XXVI–XXVII; Betanzos chs. VI–VIII; Cieza, Señorío ch. XLV) ---
    {
      // Walk the Carmenca spur first: the player sees the approach before choosing where the line goes.
      id: 'a1_carmenca',
      kind: 'reach',
      pos: CARMENCA,
      radius: 14,
      title: 'Acto I · Reconoce la entrada de Carmenca',
    },
    {
      // The clock of the act: the assault comes when it runs out, ready or not. No source gives the interval.
      // Talking to Asto Huaraca stops it for another (`a1_noche`): one of the two brings the host down.
      id: 'a1_plazo',
      kind: 'defend',
      group: 'hora',
      entityTag: 'cusco',
      time: PREPARATION_TIME,
      hidden: true,
      requires: 'a1_carmenca',
      title: 'Acto I · Prepara la defensa: los chancas llegarán pronto',
    },
    {
      // Betanzos (ch. VII): the lords round Cusco answer that they will help once the prince has men of his own.
      id: 'a1_mensajeros',
      kind: 'signal',
      optional: true,
      hidden: true,
      requires: 'a1_carmenca',
      title: 'Acto I · Pide ayuda a los pueblos vecinos',
      call: { label: 'Enviar mensajeros', hint: 'Vendrán después del asalto; más, si Carmenca resiste.' },
      reward: 'Más gente para la batalla de Ichupampa',
    },
    {
      // The townspeople quarry the stone and pile up the pircas themselves, post by post, where the player
      // chooses: across the Carmenca approach, leaving the gate gap to sally through. Optional only for the
      // engine: a player caught by the clock fights without a line, and is not defeated for it.
      id: 'a1_pircas',
      kind: 'network',
      buildingKind: BuildingKind.WALL,
      nodes: PIRCA_LINE.map((p) => ({ dx: p.x, dz: p.z })),
      count: PIRCA_LINE.length,
      radius: YAHUAR_PIRCA_NODE_RADIUS,
      optional: true,
      hidden: true,
      requires: 'a1_carmenca',
      title: `Acto I · Cierra Carmenca: cubre los ${PIRCA_LINE.length} puntos marcados con pircas`,
      reward: 'Un muro ante los chancas; abre la puerta y las alas',
    },
    {
      // A gap in the line with a gate: the Cusco forces sally and fall back in order.
      id: 'a1_acceso',
      kind: 'build',
      buildingKind: BuildingKind.GATE,
      count: 1,
      pos: CARMENCA,
      radius: 10,
      optional: true,
      hidden: true,
      requires: 'a1_pircas',
      title: 'Acto I · Levanta una puerta en el hueco de la línea',
      reward: 'Tus tropas salen sin abrir la línea; luego puedes adelantar el asalto',
    },
    {
      // Cieza (ch. XLV): deep holes in the approaches, covered on top. Nobody is recorded falling into them.
      id: 'a1_hoyos',
      kind: 'hold',
      pos: CARMENCA_PITS,
      radius: PITS_RADIUS,
      unitKind: UnitKind.WORKER,
      minUnits: 3,
      time: 50,
      consume: { resource: 'food', perSecond: 0.6, materials: { wood: 40 } },
      optional: true,
      hidden: true,
      requires: 'a1_carmenca',
      title: 'Acto I · Cava hoyos cubiertos ante Carmenca: mantén 3 obreros en la obra',
      reward: 'Dañan a los chancas al llegar a Carmenca',
    },
    {
      // Cieza (ch. XLV): the slopes were scarped, and stakes of palm wood set in them, «as hard as iron».
      id: 'a1_estacas',
      kind: 'hold',
      pos: WEST_STAKES,
      radius: STAKES_RADIUS,
      unitKind: UnitKind.WORKER,
      minUnits: 3,
      time: 40,
      consume: { resource: 'food', perSecond: 0.6, materials: { wood: 60 } },
      optional: true,
      hidden: true,
      requires: 'a1_carmenca',
      title: 'Acto I · Clava estacas de palma en la ladera del oeste: mantén 3 obreros en la obra',
      reward: 'Dañan a la columna que sube por el oeste',
    },
    {
      id: 'a1_alas',
      kind: 'network',
      buildingKind: BuildingKind.WALL,
      nodes: PIRCA_WINGS.map((p) => ({ dx: p.x, dz: p.z })),
      count: PIRCA_WINGS.length,
      radius: YAHUAR_PIRCA_NODE_RADIUS,
      optional: true,
      hidden: true,
      requires: 'a1_pircas',
      title: 'Acto I · Alarga la línea: una pirca más en cada extremo',
      reward: 'Un muro más largo ante los chancas',
    },
    {
      // Cieza (ch. XLV): land was offered to whoever came to be a citizen of Cusco.
      id: 'a1_tierras',
      kind: 'build',
      buildingKind: BuildingKind.HOUSE,
      count: 2,
      newOnly: true,
      optional: true,
      hidden: true,
      requires: 'a1_carmenca',
      title: 'Acto I · Ofrece tierras a quien venga: levanta 2 casas',
      reward: '8 defensores: 5 guerreros y 3 honderos',
    },
    {
      // Sarmiento (ch. XXVII): the vision at Susurpuquio, and the prince going back to put heart into his people.
      id: 'a1_fuente',
      kind: 'hold',
      pos: at(YAHUAR_SUSURPUQUIO),
      radius: 7,
      leadTag: 'cusi_yupanqui',
      time: 8,
      optional: true,
      hidden: true,
      requires: 'a1_carmenca',
      title: 'Acto I · Reza en Susurpuquio: lleva a Cusi Yupanqui a la fuente',
      reward: '4 guerreros que dudaban se quedan contigo',
    },
    {
      // The player who is ready does not wait for the clock.
      id: 'a1_listo',
      kind: 'hold',
      pos: CARMENCA,
      radius: 14,
      leadTag: 'cusi_yupanqui',
      minUnits: 10,
      time: 8,
      optional: true,
      hidden: true,
      requires: 'a1_acceso',
      title: 'Acto I · Adelanta el asalto: reúne en Carmenca a Cusi Yupanqui y 9 más si ya estás listo',
      reward: 'El asalto empieza sin esperar el reloj',
    },
    {
      id: 'a1_inticancha',
      kind: 'inspect',
      heritageIds: ['cusco_inticancha'],
      optional: true,
      title: 'Acto I · Visita la Inticancha, la casa del Sol',
      reward: 'Solo historia: cómo era la casa del Sol',
    },
    { id: 'a1_vista', kind: 'wait', time: 80, optional: true, hidden: true, title: 'Los chancas, a la vista' },
    // The first decision: Cieza has the prince ask for an agreement and meet Asto Huaraca; Sarmiento has no parley.
    {
      id: 'a1_parlamento',
      kind: 'signal',
      group: 'trato',
      hidden: true,
      title: 'Acto I · Parlamenta con Asto Huaraca',
      call: { label: 'Parlamentar', hint: 'Ganas una noche para preparar; ellos acampan junto a Carmenca.' },
    },
    {
      id: 'a1_esperar',
      kind: 'signal',
      group: 'trato',
      hidden: true,
      title: 'Acto I · Espéralos tras la línea',
      call: { label: 'Esperarlos aquí', hint: 'Hay menos tiempo; llegarán con furia y sin orden.' },
    },
    {
      id: 'a1_encuentro',
      kind: 'reach',
      entityTag: 'cusi_yupanqui',
      pos: PARLEY,
      radius: 6,
      optional: true,
      hidden: true,
      requires: 'a1_parlamento',
      title: 'Acto I · Sal a hablar con Asto Huaraca: lleva a Cusi Yupanqui con escolta',
      reward: 'Solo historia: lo que se dijeron ante el Cusco',
    },
    { id: 'a1_palabras', kind: 'wait', time: 15, optional: true, hidden: true, title: 'El parlamento' },
    {
      id: 'a1_rina',
      kind: 'destroy',
      entityTag: 'comitiva_asto',
      routCounts: true,
      optional: true,
      hidden: true,
      requires: 'a1_palabras',
      title: 'Acto I · Rechaza a la comitiva de Asto Huaraca',
      reward: 'Tus obreros trabajan tranquilos esta noche',
    },
    {
      id: 'a1_noche',
      kind: 'defend',
      group: 'hora',
      entityTag: 'cusco',
      time: NIGHT_TIME,
      hidden: true,
      title: 'Acto I · Aprovecha la noche: atacarán cuando acabe',
    },
    // Dark comes with the blows; a player who never went to the meeting sees it fall all the same.
    { id: 'a1_oscurece', kind: 'wait', time: 75, optional: true, hidden: true, title: 'Cae la noche' },
    { id: 'a1_alarma', kind: 'wait', tracked: true, time: 5, hidden: true, title: '¡A las armas!' },
    // --- Act II: por cuatro partes (Sarmiento ch. XXVII) ---
    {
      id: 'obj_defend',
      kind: 'destroy',
      entityTag: 'columna_carmenca',
      routCounts: true,
      pos: point(TARGET_CARMENCA),
      radius: COLUMN_FIELD,
      hidden: true,
      requires: 'a1_alarma',
      title: 'Acto II · Rechaza la columna que baja por Carmenca',
    },
    { id: 'a2_paso_oeste', kind: 'wait', time: 40, hidden: true, title: 'La columna del oeste se acerca' },
    {
      id: 'a2_oeste',
      kind: 'destroy',
      entityTag: 'columna_oeste',
      routCounts: true,
      pos: point(TARGET_WEST),
      radius: COLUMN_FIELD,
      hidden: true,
      requires: 'a1_alarma',
      title: 'Acto II · Rechaza la columna del oeste, junto a su pucará',
    },
    { id: 'a2_paso_sur', kind: 'wait', time: 85, hidden: true, title: 'La columna de Chocos-chacona se acerca' },
    {
      id: 'a2_sur',
      kind: 'destroy',
      entityTag: 'columna_sur',
      routCounts: true,
      pos: point(TARGET_SOUTH),
      radius: COLUMN_FIELD,
      hidden: true,
      requires: 'a1_alarma',
      title: 'Acto II · Ayuda a Chañan Curi Coca a cerrar Chocos-chacona',
    },
    // Bookkeeping: marks that the host broke through Carmenca, for who comes to help later. Never listed as a goal.
    { id: 'a2_cede', kind: 'wait', time: 0.1, optional: true, hidden: true, title: 'Carmenca cede' },
    // --- Act III: la imagen de Uscovilca (Sarmiento ch. XXVII) ---
    {
      id: 'a3_carga',
      kind: 'reach',
      entityTag: 'cusi_yupanqui',
      pos: IMAGE,
      radius: 26,
      hidden: true,
      requiresAll: ['obj_defend', 'a2_oeste', 'a2_sur'],
      title: 'Acto III · Carga contra la imagen de Uscovilca: lleva a Cusi Yupanqui a la pampa',
    },
    {
      // Sarmiento: «attacking on two sides, Inca Rocca, Apu Mayta, and Vicaquirau made great havock».
      id: 'a3_apu',
      kind: 'hold',
      pos: IMAGE_SOUTH,
      radius: 9,
      leadTag: 'apu_mayta',
      fighters: true,
      minUnits: 5,
      time: 5,
      optional: true,
      hidden: true,
      requires: 'a1_alarma',
      title: 'Acto III · Ataca por el sur con Apu Mayta y 4 más',
      reward: 'La guardia del sur huye',
    },
    {
      id: 'a3_vica',
      kind: 'hold',
      pos: IMAGE_NORTH,
      radius: 9,
      leadTag: 'vicaquirao',
      fighters: true,
      minUnits: 5,
      time: 5,
      optional: true,
      hidden: true,
      requires: 'a1_alarma',
      title: 'Acto III · Ataca por el norte con Vicaquirao y 4 más',
      reward: 'La guardia del norte huye',
    },
    {
      id: 'a3_imagen',
      kind: 'hold',
      pos: IMAGE,
      radius: 10,
      leadTag: 'cusi_yupanqui',
      minUnits: 5,
      time: 10,
      hidden: true,
      requires: 'a3_carga',
      clearEnemies: true,
      title: 'Acto III · Toma la imagen: vence a su guardia y lleva a Cusi Yupanqui y 4 más',
    },
    { id: 'a3_huida', kind: 'wait', time: 8, hidden: true, requires: 'a3_imagen', title: 'Los chancas huyen' },
    {
      id: 'a3_persigue',
      kind: 'reach',
      pos: PURSUIT,
      radius: 12,
      hidden: true,
      requires: 'a3_huida',
      title: 'Acto III · Persíguelos hasta el borde de la pampa',
    },
    // --- Act IV: Ichupampa (Sarmiento ch. XXVIII; Betanzos ch. X on the four squadrons) ---
    {
      // The four squadrons have to be there, not only the prince: the ones who have just come are still on the road.
      id: 'a4_marcha',
      kind: 'hold',
      pos: YAHUAR_MARCHA,
      radius: 16,
      leadTag: 'cusi_yupanqui',
      fighters: true,
      minUnits: 16,
      time: 6,
      hidden: true,
      requires: 'a3_persigue',
      title: 'Acto IV · Forma los escuadrones ante Ichupampa: Cusi Yupanqui y 15 más',
    },
    {
      id: 'a4_reconocer',
      kind: 'reach',
      pos: ICHUPAMPA_LOOKOUT,
      radius: 10,
      optional: true,
      hidden: true,
      requires: 'a3_persigue',
      title: 'Acto IV · Sube a la altura y mira dónde está cada sinchi',
      reward: 'Descubres los dos cuerpos enemigos',
    },
    {
      // Betanzos: the prince's squadrons took the enemy «en medio». Holding the camp's road is the game's way to say it.
      id: 'a4_corte',
      kind: 'hold',
      pos: CAMP_ROAD,
      radius: 9,
      leadTag: 'vicaquirao',
      fighters: true,
      minUnits: 6,
      time: 8,
      optional: true,
      hidden: true,
      requires: 'a3_persigue',
      title: 'Acto IV · Corta el camino del campamento: lleva a Vicaquirao y 5 más',
      reward: 'Los chancas no reciben más gente',
    },
    {
      // Sarmiento: Tomay Huaraca was already dead when Asto Huaraca fell. Beating him first breaks one body.
      id: 'a4_tomay',
      kind: 'destroy',
      entityTag: 'tomay_huaraca',
      optional: true,
      hidden: true,
      requires: 'a4_marcha',
      title: 'Acto IV · Vence antes a Tomay Huaraca',
      reward: 'Su ala huye del campo',
    },
    {
      id: 'obj_kill',
      kind: 'destroy',
      entityTag: 'asto_huaraca',
      hidden: true,
      requires: 'a4_marcha',
      title: 'Acto IV · Vence a Asto Huaraca en Ichupampa',
    },
    {
      // Optional for the engine: it only times the recruits, and is closed if Asto Huaraca falls before.
      id: 'a4_paso_refuerzo',
      kind: 'wait',
      time: 45,
      optional: true,
      hidden: true,
      requires: 'a4_marcha',
      title: 'Los chancas juntan más gente',
    },
    {
      id: 'a4_ruta',
      kind: 'reach',
      pos: YAHUAR_ANDAHUAYLAS,
      radius: 14,
      hidden: true,
      requires: 'obj_kill',
      title: 'Acto IV · Persigue a los vencidos por el camino de Andahuaylas',
    },
    // --- Act V: los despojos, la emboscada, la borla y la casa del Sol (Sarmiento chs. XXVIII–XXXI) ---
    {
      id: 'a5_despojos',
      kind: 'reach',
      entityTag: 'cusi_yupanqui',
      pos: at(VIRACOCHA_CAMP),
      radius: 10,
      hidden: true,
      requires: 'a4_ruta',
      title: 'Acto V · Lleva los despojos al inca Viracocha: Cusi Yupanqui lo busca en los cerros del norte',
    },
    { id: 'a5_pisa', kind: 'wait', time: 16, hidden: true, requires: 'a5_despojos', title: 'Viracocha y los despojos' },
    // The second decision: Sarmiento has the prince take no notice and go on; Betanzos has him ring the wood.
    {
      id: 'a5_seguir',
      kind: 'signal',
      group: 'urco',
      hidden: true,
      requires: 'a5_pisa',
      title: 'Acto V · Sigue hacia el Cusco sin detenerte',
      call: { label: 'Seguir adelante', hint: 'La escolta aguanta el golpe; gente de Viracocha se pasará a tu lado.' },
    },
    {
      id: 'a5_rodear',
      kind: 'signal',
      group: 'urco',
      hidden: true,
      requires: 'a5_pisa',
      title: 'Acto V · Rodea el monte de la emboscada',
      call: { label: 'Rodear el monte', hint: 'Los sorprendes tú; nadie de Viracocha querrá unirse.' },
    },
    {
      id: 'a5_cerco_norte',
      kind: 'hold',
      pos: WOOD_NORTH,
      radius: 8,
      leadTag: 'vicaquirao',
      fighters: true,
      minUnits: 4,
      time: 4,
      optional: true,
      hidden: true,
      requires: 'a5_rodear',
      title: 'Acto V · Cierra el monte por arriba con Vicaquirao y 3 más',
      reward: 'Con los dos lados cerrados, sorprendes a los emboscados',
    },
    {
      id: 'a5_cerco_sur',
      kind: 'hold',
      pos: WOOD_SOUTH,
      radius: 8,
      leadTag: 'apu_mayta',
      fighters: true,
      minUnits: 4,
      time: 4,
      optional: true,
      hidden: true,
      requires: 'a5_rodear',
      title: 'Acto V · Cierra el monte por abajo con Apu Mayta y 3 más',
      reward: 'Con los dos lados cerrados, sorprendes a los emboscados',
    },
    // Bookkeeping: whether the ring closed on the ambush, or the prince rode in before it did.
    { id: 'a5_cercado', kind: 'wait', time: 0.1, optional: true, hidden: true, title: 'El monte, cercado' },
    { id: 'a5_cerco_roto', kind: 'wait', time: 0.1, optional: true, hidden: true, title: 'La emboscada salta' },
    {
      id: 'a5_monte',
      kind: 'destroy',
      entityTag: 'gente_urco',
      routCounts: true,
      optional: true,
      hidden: true,
      requires: 'a5_rodear',
      title: 'Acto V · Vence a la gente de Urco en el monte',
      reward: 'El camino al Cusco queda libre',
    },
    {
      id: 'a5_retorno',
      kind: 'reach',
      entityTag: 'cusi_yupanqui',
      pos: INTICANCHA_GATE,
      radius: 11,
      hidden: true,
      requires: 'a5_pisa',
      title: 'Acto V · Vuelve con Cusi Yupanqui a la casa del Sol: el camino pasa por el monte',
    },
    {
      id: 'a5_borla',
      kind: 'hold',
      pos: INTICANCHA_GATE,
      radius: 11,
      leadTag: 'cusi_yupanqui',
      minUnits: 4,
      time: 8,
      hidden: true,
      requires: 'a5_retorno',
      title: 'Acto V · Cusi Yupanqui recibe la borla: reúne a 3 más con él ante la casa del Sol',
    },
    {
      id: 'a5_deposito',
      kind: 'build',
      buildingKind: BuildingKind.MILL,
      count: 1,
      pos: YAHUAR_DEPOT,
      radius: 12,
      hidden: true,
      requires: 'a5_borla',
      title: 'Acto V · Levanta el depósito de la obra: la piedra se acopia allí',
    },
    {
      id: 'a5_acopio',
      kind: 'gather',
      stockpile: YAHUAR_WORKS_STOCK,
      pos: YAHUAR_DEPOT,
      radius: 16,
      hidden: true,
      requires: 'a5_borla',
      title: 'Acto V · Acopia la piedra, la madera y la comida de la obra',
    },
    {
      id: 'a5_muros',
      kind: 'hold',
      pos: INTICANCHA_GATE,
      radius: 10,
      unitKind: UnitKind.WORKER,
      time: YAHUAR_WORK_TURN_TIME,
      consume: {
        resource: 'food',
        perSecond: YAHUAR_CREW_FOOD,
        store: BuildingKind.MILL,
        materials: { stone: YAHUAR_WORKS_STOCK.stone, wood: YAHUAR_WORKS_STOCK.wood },
      },
      afterPhase: 'muros',
      raisesPhase: 'muros',
      awaitsCall: true,
      startsAt: { heritageId: 'cusco_inticancha', label: '🏗️ Iniciar la casa del Sol' },
      hidden: true,
      requires: 'a5_acopio',
      requiresAll: ['a5_deposito'],
      title: 'Acto V · Levanta los muros del recinto: siguen la planta antigua',
    },
    {
      id: 'a5_recintos',
      kind: 'wait',
      time: 10,
      hidden: true,
      requires: 'a5_muros',
      title: 'Los recintos se levantan',
    },
    {
      id: 'a5_recorrido',
      kind: 'inspect',
      heritageIds: ['cusco_inticancha', 'chanca_pucara'],
      optional: true,
      hidden: true,
      requires: 'a5_borla',
      title: 'Acto V · Recorre la casa del Sol y el viejo campamento chanca',
      reward: 'Solo historia: qué cambió con Pachacútec',
    },
    {
      // The last phase rises while the city gathers in the court: the close is not one more shift of works.
      id: 'a5_plaza',
      kind: 'hold',
      pos: YAHUAR_COURT,
      radius: 12,
      time: 15,
      minUnits: 4,
      leadTag: 'cusi_yupanqui',
      afterPhase: 'coricancha',
      raisesPhase: 'coricancha',
      hidden: true,
      requires: 'a5_recintos',
      title: 'Acto V · Termina la casa del Sol: reúne a la ciudad con Pachacútec en el patio',
    },
    // Last on the list: the panel opens the first goal of the act, never a standing condition.
    { id: 'obj_cusi', kind: 'protect', entityTag: 'cusi_yupanqui', title: 'Mantén con vida a Cusi Yupanqui' },
    {
      // Carmenca may fall and the fight go on in the plaza; the Inca's seat may not.
      id: 'obj_sede',
      kind: 'protect',
      entityTag: 'cusco',
      hidden: true,
      requires: 'a1_alarma',
      title: 'No dejes caer la sede del Inca',
    },
  ],
  triggers: [
    {
      // The Chanca centre is not empty: with no peasant economy the host still garrisons it, holding its post.
      id: 't_guarnicion',
      condition: { type: 'time', seconds: 0.5 },
      effects: [
        {
          type: 'reinforce',
          owner: 1,
          // The sinchis' own guard: the Chanca warriors, whose long lances Sarmiento names (ch. XXVIII).
          units: [
            { kind: UnitKind.CHANCA_WARRIOR, count: 4 },
            { kind: UnitKind.SOLDIER, count: 4 },
            { kind: UnitKind.MUSKETEER, count: 3 },
          ],
          // On the open ground behind the captains' tent, never inside it. Before it, on the Cusco side, the guard
          // joins the battle of Ichupampa and tips it.
          pos: { dx: CHANCA_CAMP_WORLD.x - 9, dz: CHANCA_CAMP_WORLD.z - 9 },
          radius: chancaLength(4),
          objective: 'position',
          formation: 'host',
          tactic: { kind: 'hold_works' },
          facing: { ref: 'player', dx: 0, dz: 0 },
        },
      ],
    },
    {
      // Sarmiento (ch. XXVI): Viracocha leaves Cusco with Urco. The road north is their road to Chita.
      id: 't_partida',
      condition: { type: 'time', seconds: 1 },
      effects: VIRACOCHA_COURT.map((entityTag): TriggerEffect => ({
        type: 'withdraw',
        owner: 0,
        entityTag,
        pos: at(VIRACOCHA_CAMP),
        pace: 2,
      })),
    },
    {
      id: 't_acto_1',
      condition: { type: 'time', seconds: 8 },
      effects: [
        say(
          'Soy viejo para esta guerra. Me voy a los cerros con Urco. Que el Cusco se salve como pueda.',
          'inca_viracocha',
        ),
        say(
          'Mi padre se marcha con Urco y con casi todos. Apu Mayta y Vicaquirao se quedan conmigo. Miremos primero Carmenca.',
        ),
        { type: 'camera', pos: CARMENCA, zoom: 46, seconds: 2.5 },
      ],
    },
    after('t_carmenca', 'a1_carmenca', [
      ...activate(
        'a1_plazo',
        'a1_pircas',
        'a1_mensajeros',
        'a1_hoyos',
        'a1_estacas',
        'a1_tierras',
        'a1_fuente',
        'a1_vista',
      ),
      say(
        'Los chancas ya vienen y no alcanzará para todo. Primero, las pircas de Carmenca. Luego elige: hoyos ante la línea, estacas en la ladera o casas para quien venga a ser vecino del Cusco.',
        undefined,
        9,
      ),
    ]),
    after('t_mensajeros', 'a1_mensajeros', [
      say(
        'Los pueblos responden que vendrán de corazón, pero cuando vean que tengo gente. Que nos vean resistir en Carmenca.',
        undefined,
        7,
      ),
    ]),
    after('t_fuente', 'a1_fuente', [
      { type: 'ritual', pos: at(YAHUAR_SUSURPUQUIO) },
      say(
        'Vi en el aire a alguien como el Sol, con un espejo, y en él las tierras que ganaremos. Volved a la ciudad: venceremos.',
        undefined,
        8,
      ),
      {
        type: 'reinforce',
        owner: 0,
        units: [{ kind: UnitKind.SOLDIER, count: 4 }],
        pos: { ref: 'player', dx: -8, dz: 10 },
        radius: 3,
        objective: 'position',
      },
    ]),
    after('t_pircas', 'a1_pircas', [
      ...activate('a1_acceso', 'a1_alas'),
      say(
        'La línea está cubierta. Levanta la puerta en el hueco: tus tropas saldrán por ella y los chancas tendrán que romper la piedra.',
      ),
    ]),
    after('t_acceso', 'a1_acceso', [
      ...activate('a1_listo'),
      whileOpen(
        ['a1_listo'],
        say('Carmenca está cerrada. Usa el tiempo que queda, o reúnenos aquí si ya quieres esperarlos.'),
      ),
    ]),
    after('t_hoyos_listos', 'a1_hoyos', [
      say('Los hoyos están cavados y cubiertos. Que nadie de los nuestros los pise.'),
    ]),
    after('t_estacas_listas', 'a1_estacas', [say('Las estacas de palma son duras como el metal. Que suban por ahí.')]),
    after('t_tierras', 'a1_tierras', [
      {
        type: 'reinforce',
        owner: 0,
        units: [
          { kind: UnitKind.SOLDIER, count: 5 },
          { kind: UnitKind.INCA_SLINGER, count: 3 },
        ],
        pos: { ref: 'player', dx: 10, dz: 10 },
        radius: 4,
        objective: 'position',
      },
      say('Han oído la oferta y vienen a ser vecinos del Cusco. Traen sus hondas y macanas.'),
    ]),
    // The player who is ready ends whichever clock is running.
    after('t_listo', 'a1_listo', [objective('a1_plazo', 'complete')], { unlessAny: ['a1_parlamento'] }),
    after('t_listo_noche', 'a1_parlamento', [objective('a1_noche', 'complete')], { requiresAll: ['a1_listo'] }),
    after(
      't_vista',
      'a1_vista',
      [
        ...activate('a1_parlamento', 'a1_esperar'),
        say(
          'Su polvo ya se ve sobre Carmenca. Puedo salir a hablar con Asto Huaraca y ganar una noche, o esperarlo aquí, tras la piedra.',
          undefined,
          9,
        ),
      ],
      { unlessAny: ['a1_plazo'] },
    ),
    after('t_esperar', 'a1_esperar', [
      objective('a1_parlamento', 'fail'),
      say('No hay nada que hablar. Aquí los esperamos, tras la piedra.'),
    ]),
    after('t_parlamento', 'a1_parlamento', [
      objective('a1_esperar', 'fail'),
      objective('a1_plazo', 'fail'),
      ...activate('a1_noche', 'a1_encuentro', 'a1_oscurece'),
      whileOpen(
        ['a1_encuentro'],
        say('Saldré a hablar con él ante la línea. Que venga una escolta conmigo: no me fío.', undefined, 7),
      ),
      {
        type: 'wave',
        owner: 1,
        quiet: true,
        units: [
          { kind: UnitKind.CHANCA_WARRIOR, count: 1, tag: 'asto_huaraca' },
          { kind: UnitKind.CHANCA_WARRIOR, count: 3, tag: 'comitiva_asto' },
          { kind: UnitKind.SOLDIER, count: 4, tag: 'comitiva_asto' },
        ],
        spawn: { dx: 116, dz: 172 },
        pos: PARLEY_CHANCAS,
        objective: 'position',
        formation: 'host',
        tactic: { kind: 'hold_works', breaks: true },
      },
      { type: 'camera', pos: PARLEY, zoom: 46, seconds: 2.5, reveal: 16 },
    ]),
    after('t_encuentro', 'a1_encuentro', [
      ...activate('a1_palabras'),
      say('Evitemos la matanza, Asto Huaraca. Hablemos de un acuerdo.', undefined, 5),
      say(
        'El Cusco lo dejó su propio Inca. ¿Y tú, muchacho, qué me ofreces? Lo que hay detrás ya es mío.',
        'asto_huaraca',
        6,
      ),
    ]),
    after(
      't_palabras',
      'a1_palabras',
      [
        ...activate('a1_rina'),
        objective('a1_oscurece', 'complete'),
        { type: 'withdraw', owner: 1, entityTag: 'asto_huaraca', pos: at(ASTO_CAMP), rout: true },
        say(
          '¡De las palabras pasan a los golpes! Volved a la línea: esta noche acampan ahí mismo, sobre Carmenca.',
          undefined,
          8,
        ),
      ],
      { requiresAll: ['a1_encuentro'] },
    ),
    after('t_oscurece', 'a1_oscurece', [{ type: 'environment', event: 'nightfall' }]),
    {
      // He goes into his camp for the night: nobody stands before the line where no one may touch him.
      id: 't_asto_campo',
      condition: { type: 'unit_near', entityTag: 'asto_huaraca', pos: at(ASTO_CAMP), radius: 6 },
      requiresAll: ['a1_palabras'],
      unlessAny: ['a1_alarma'],
      effects: [{ type: 'withdraw', owner: 1, entityTag: 'asto_huaraca', pos: at(ASTO_CAMP), disband: true }],
    },
    // The assault, on either clock. What was not finished is closed: it no longer matters.
    after('t_plazo', 'a1_plazo', [
      objective('a1_parlamento', 'fail'),
      objective('a1_esperar', 'complete'),
      ...toArms(),
    ]),
    after('t_noche', 'a1_noche', toArms()),
    // Cieza: they come on the second day.
    after('t_amanece', 'a1_noche', [{ type: 'environment', event: 'dawn' }], { requiresAll: ['a1_oscurece'] }),
    after('t_asalto', 'a1_alarma', [
      { type: 'withdraw', owner: 1, entityTag: 'asto_huaraca', pos: at(ASTO_CAMP), disband: true },
      { type: 'withdraw', owner: 1, entityTag: 'comitiva_asto', pos: at(ASTO_CAMP), disband: true },
      { type: 'site_phase', phase: 'defences' },
      {
        type: 'act',
        kicker: 'Acto II · Por cuatro partes',
        title: 'El asalto al Cusco',
        speaker: 'Crónica',
        image: 'media/chanca/acto-asalto.webp',
        text: 'Los chancas atacan por cuatro partes, cuenta Sarmiento, que solo nombra una, Chocos-chacona, donde pelea Chañan Curi Coca; las otras entradas son del juego. Muchos miran desde los cerros sin decidirse.',
      },
      ...activate('obj_sede', 'obj_defend', 'a2_paso_oeste', 'a2_paso_sur'),
      // Sarmiento: the neighbours «from the hills round about» watched to see who won. They are people, seen all along.
      ...ONLOOKERS.map((p, i): TriggerEffect => ({
        type: 'wave',
        owner: 0,
        quiet: true,
        units: [
          { kind: UnitKind.SOLDIER, count: 4, tag: 'gente_cerros' },
          { kind: UnitKind.INCA_SLINGER, count: i + 1, tag: 'gente_cerros' },
        ],
        spawn: at(p),
        pos: at(p),
        radius: 4,
        objective: 'position',
      })),
      // Chañan Curi Coca and the neighbours who hold Chocos-chacona with her (Sarmiento has her fighting there;
      // that she commands them is the game's).
      {
        type: 'wave',
        owner: 0,
        units: [
          { kind: UnitKind.INCA_WARRIOR, count: 1, tag: 'chanan_curi_coca' },
          { kind: UnitKind.SOLDIER, count: 4 },
          { kind: UnitKind.INCA_SLINGER, count: 2 },
        ],
        spawn: { dx: 201, dz: 222 },
        pos: CHOCOS_CHACONA,
        radius: 3,
        objective: 'position',
        formation: 'host',
        tactic: { kind: 'hold_works' },
      },
    ]),
    // Sarmiento: they came on «in fury and without order». No barrage: they run straight at the line.
    after(
      't_columna_furia',
      'a1_alarma',
      [
        {
          type: 'wave',
          owner: 1,
          // `musketeer` is the legacy ranged id: in this era, the Chanca slingers.
          units: [
            { kind: UnitKind.SOLDIER, count: 24, tag: 'columna_carmenca' },
            { kind: UnitKind.MUSKETEER, count: 8, tag: 'columna_carmenca' },
          ],
          spawn: CHANCA_WAVE_CARMENCA,
          pos: point(TARGET_CARMENCA),
          target: point(TARGET_CARMENCA),
          radius: chancaLength(4),
          formation: 'host',
        },
      ],
      { unlessAny: ['a1_parlamento'] },
    ),
    // Cieza: the second day they come out of their camp on Carmenca «with the intention of forcing an entry».
    after(
      't_columna_campo',
      'a1_parlamento',
      [
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 24, tag: 'columna_carmenca' },
            { kind: UnitKind.MUSKETEER, count: 10, tag: 'columna_carmenca' },
          ],
          spawn: at(NIGHT_CAMP),
          pos: point(TARGET_CARMENCA),
          target: point(TARGET_CARMENCA),
          radius: chancaLength(4),
          formation: 'host',
          tactic: CHANCA_ASSAULT,
        },
      ],
      { requiresAll: ['a1_alarma'] },
    ),
    // The pits answer the first men who cross them, and only if they were dug. A host in order goes round some.
    pits('t_hoyos', 6, { unlessAny: ['a1_parlamento'] }),
    pits('t_hoyos_campo', 3, { unlessAny: ['a1_esperar'] }),
    {
      id: 't_estacas',
      condition: { type: 'enemy_in_area', pos: WEST_STAKES, radius: STAKES_RADIUS },
      requiresAll: ['a1_estacas', 'a1_alarma'],
      repeat: true,
      cooldown: 4,
      maxFires: 3,
      effects: [{ type: 'strike', pos: WEST_STAKES, radius: STAKES_RADIUS, damage: 24, quiet: true }],
    },
    {
      // Losing Carmenca is not losing the game: the fight goes on in the plaza.
      id: 't_carmenca_cede',
      condition: { type: 'enemy_in_area', pos: point(TARGET_CARMENCA), radius: 8 },
      requiresAll: ['a1_alarma'],
      unlessAny: ['obj_defend'],
      effects: [
        ...activate('a2_cede'),
        whileOpen(
          ['obj_defend'],
          say('¡Han pasado Carmenca! Replegaos a la plaza, bajo los pucarás: aún no nos han vencido.'),
        ),
      ],
    },
    {
      // The west road's column comes while Carmenca is still fighting.
      id: 't_oeste',
      condition: { type: 'objective', objectiveId: 'a2_paso_oeste', state: 'completed' },
      effects: [
        ...activate('a2_oeste'),
        whileOpen(['a2_oeste'], say('¡Otra columna sube por el oeste! Busca el pucará de la plaza.')),
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 14, tag: 'columna_oeste' },
            { kind: UnitKind.MUSKETEER, count: 6, tag: 'columna_oeste' },
          ],
          spawn: CHANCA_WAVE_WEST,
          pos: point(TARGET_WEST),
          target: point(TARGET_WEST),
          radius: chancaLength(4),
          formation: 'host',
          tactic: CHANCA_FLANK,
        },
      ],
    },
    {
      id: 't_sur',
      condition: { type: 'objective', objectiveId: 'a2_paso_sur', state: 'completed' },
      effects: [
        ...activate('a2_sur'),
        whileOpen(
          ['a2_sur'],
          say('¡Entran por Chocos-chacona! Somos pocos, pero de aquí no pasan.', 'chanan_curi_coca'),
        ),
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 14, tag: 'columna_sur' },
            { kind: UnitKind.MUSKETEER, count: 6, tag: 'columna_sur' },
          ],
          spawn: CHANCA_WAVE_SOUTH,
          pos: point(TARGET_SOUTH),
          target: point(TARGET_SOUTH),
          radius: chancaLength(4),
          formation: 'host',
          tactic: CHANCA_VOLLEY,
        },
        // The fourth direction: a feint on the northern rim that asks for a few men and no goal of its own.
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 6, tag: 'columna_norte' },
            { kind: UnitKind.MUSKETEER, count: 2, tag: 'columna_norte' },
          ],
          spawn: CHANCA_WAVE_NORTH,
          pos: TARGET_NORTH,
          target: TARGET_NORTH,
          radius: chancaLength(3),
          formation: 'host',
          tactic: CHANCA_VOLLEY,
        },
      ],
    },
    {
      // The prince fights in the front, and losing him ends the mission: the player is told in time.
      id: 't_cusi_herido',
      condition: { type: 'entity_hurt', entityTag: 'cusi_yupanqui', below: 0.5 },
      repeat: true,
      cooldown: 40,
      maxFires: 3,
      effects: [say('Estoy malherido. Sacadme de la línea, que si caigo yo cae el Cusco.')],
    },
    {
      id: 't_chanan_herida',
      condition: { type: 'entity_hurt', entityTag: 'chanan_curi_coca', below: 0.02 },
      effects: [say('Han herido a Chañan Curi Coca. ¡Que no pasen por donde ella los detuvo!')],
    },
    {
      // Every column turned back: the image comes onto the pampa with the two sinchis (Sarmiento ch. XXVII).
      id: 't_imagen',
      condition: { type: 'objective', objectiveId: 'a2_sur', state: 'completed' },
      requiresAll: ['obj_defend', 'a2_oeste'],
      effects: [
        {
          type: 'act',
          kicker: 'Acto III · La imagen de Uscovilca',
          title: 'La carga del príncipe',
          image: 'media/chanca/acto-imagen.webp',
          text: 'Las columnas ceden. Traen por la pampa la imagen de Uscovilca, con Asto Huaraca y Tomay Huaraca. Voy yo contra ella; Apu Mayta y Vicaquirao, por los dos lados.',
        },
        // The two captains lead this charge (Sarmiento): what they took at the line does not keep them out of it.
        { type: 'rest', entityTag: 'apu_mayta' },
        { type: 'rest', entityTag: 'vicaquirao' },
        { type: 'environment', event: 'daylight' },
        ...activate('a3_carga', 'a3_apu', 'a3_vica'),
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.CHANCA_WARRIOR, count: 1, tag: 'asto_huaraca' },
            { kind: UnitKind.CHANCA_WARRIOR, count: 1, tag: 'tomay_huaraca' },
            { kind: UnitKind.CHANCA_WARRIOR, count: 5, tag: 'guardia_imagen' },
            { kind: UnitKind.SOLDIER, count: 5, tag: 'guardia_imagen' },
            { kind: UnitKind.MUSKETEER, count: 4, tag: 'guardia_imagen' },
          ],
          spawn: IMAGE_GUARD_ENTRY,
          pos: IMAGE,
          radius: chancaLength(4),
          objective: 'position',
          formation: 'host',
          tactic: { kind: 'hold_works' },
        },
        // The man who walks before the image; its bearers follow him (`layout.litter`).
        {
          type: 'wave',
          owner: 1,
          quiet: true,
          units: [{ kind: UnitKind.CHANCA_WARRIOR, count: 1, tag: 'andas_uscovilca' }],
          spawn: { dx: IMAGE_GUARD_ENTRY.dx - 4, dz: IMAGE_GUARD_ENTRY.dz },
          pos: IMAGE,
          objective: 'position',
          formation: 'host',
          tactic: { kind: 'hold_works' },
        },
        imageWing('guardia_norte', IMAGE_NORTH),
        imageWing('guardia_sur', IMAGE_SOUTH),
        { type: 'camera', pos: IMAGE, zoom: 46, seconds: 3, reveal: 18 },
      ],
    },
    after('t_apu', 'a3_apu', [
      { type: 'withdraw', owner: 1, entityTag: 'guardia_sur', pos: ICHUPAMPA_FIELD, rout: true },
      whileOpen(['a3_imagen'], say('¡El lado del sur cede! Apu Mayta los ha roto.')),
    ]),
    after('t_vica', 'a3_vica', [
      { type: 'withdraw', owner: 1, entityTag: 'guardia_norte', pos: ICHUPAMPA_FIELD, rout: true },
      whileOpen(['a3_imagen'], say('¡Vicaquirao los echa por el norte!')),
    ]),
    {
      // The sinchis get away as soon as the men of Cusco come on: they have a second battle to lead. That they
      // leave before their guard does is the game's; Sarmiento only has them here first and at Ichupampa later.
      id: 't_sinchis',
      condition: { type: 'enemy_in_area', pos: IMAGE, radius: 32, owner: 0 },
      requiresAll: ['a2_sur', 'obj_defend', 'a2_oeste'],
      effects: [
        { type: 'withdraw', owner: 1, entityTag: 'tomay_huaraca', pos: ICHUPAMPA_TOMAY_POST, rout: true },
        { type: 'withdraw', owner: 1, entityTag: 'asto_huaraca', pos: ICHUPAMPA_ASTO_POST, rout: true },
        whileOpen(['a3_imagen'], say('Asto Huaraca y Tomay Huaraca se retiran, pero su guardia no suelta la imagen.')),
      ],
    },
    // Sarmiento's order: the prince charges, «great numbers of men» come down from the hills, the Chancas give
    // way and leave the image. The Cusco tradition turned those men into the pururaucas, stones become
    // warriors: the game shows the men, who have watched the whole assault, and names the legend as legend.
    after('t_cerros', 'a3_carga', [
      ...activate('a3_imagen'),
      { type: 'withdraw', owner: 0, entityTag: 'gente_cerros', pos: { dx: IMAGE.dx + 8, dz: IMAGE.dz - 4 } },
      say(
        '¡Bajan de los cerros a ayudarnos! La tradición dirá que eran piedras hechas guerreros, los pururaucas.',
        undefined,
        8,
      ),
      { type: 'ritual', pos: at(ONLOOKERS[0]), sound: 'pututu' },
    ]),
    // The guard breaks and leaves the image. The flight is played before the next act covers the field.
    after('t_huida', 'a3_imagen', [
      objective('a3_apu', 'fail'),
      objective('a3_vica', 'fail'),
      ...['guardia_imagen', 'guardia_norte', 'guardia_sur'].map((entityTag): TriggerEffect => ({
        type: 'withdraw',
        owner: 1,
        entityTag,
        pos: ICHUPAMPA_FIELD,
        rout: true,
      })),
      { type: 'environment', event: 'litter_down' },
      say('¡Huyen, y dejan a su fundador en el suelo! La imagen de Uscovilca es nuestra.'),
      ...activate('a3_huida'),
    ]),
    after('t_persigue', 'a3_huida', [
      { type: 'withdraw', owner: 1, entityTag: 'andas_uscovilca', pos: ICHUPAMPA_FIELD, disband: true },
      ...activate('a3_persigue'),
      whileOpen(['a3_persigue'], say('Seguidlos por la pampa, que no se junten tan pronto.')),
    ]),
    after('t_contra', 'a3_persigue', [
      // Time passes: the wounded recover, and the beaten columns are not a second enemy scattered over the pampa.
      { type: 'rest' },
      ...BEATEN_AT_CUSCO.map((entityTag): TriggerEffect => ({
        type: 'withdraw',
        owner: 1,
        entityTag,
        pos: ICHUPAMPA_FIELD,
        disband: true,
      })),
      { type: 'withdraw', owner: 0, entityTag: 'quilliscachi', pos: ICHUPAMPA_FIELD, disband: true },
      {
        type: 'act',
        kicker: 'Acto IV · Ichupampa',
        title: 'La segunda batalla',
        speaker: 'Crónica',
        image: 'media/chanca/intro-ichupampa.webp',
        text: 'Los chancas vuelven a Ichupampa y juntan más gente. Al Cusco llegan los pueblos que habían prometido ayuda, y Betanzos cuenta que el príncipe hizo cuatro escuadrones: uno para él y tres para sus amigos.',
      },
      whileOpen(
        ['obj_kill'],
        say('Que el Cusco se haga vasallo de los chancas, o teñiré mi lanza con sangre de inca.', 'asto_huaraca', 7),
      ),
      whileOpen(
        ['obj_kill'],
        say('Guardo esta ciudad por Ticci Viracocha, no por mí. No gastemos más palabras.', undefined, 6),
      ),
      ...activate('a4_marcha', 'a4_reconocer', 'a4_corte'),
      // The two bodies, with the long lances Sarmiento gives them.
      {
        type: 'wave',
        owner: 1,
        units: [
          { kind: UnitKind.CHANCA_WARRIOR, count: 9, tag: 'ala_tomay' },
          { kind: UnitKind.SOLDIER, count: 9, tag: 'ala_tomay' },
          { kind: UnitKind.MUSKETEER, count: 5, tag: 'ala_tomay' },
        ],
        spawn: ICHUPAMPA_TOMAY,
        pos: ICHUPAMPA_TOMAY,
        radius: chancaLength(4),
        objective: 'position',
        formation: 'host',
        // They hold the field and wait for the prince: left to themselves they would march past him on Cusco.
        tactic: { kind: 'hold_works' },
      },
      {
        type: 'wave',
        owner: 1,
        units: [
          { kind: UnitKind.CHANCA_WARRIOR, count: 13, tag: 'hueste_asto' },
          { kind: UnitKind.SOLDIER, count: 11, tag: 'hueste_asto' },
          { kind: UnitKind.MUSKETEER, count: 6, tag: 'hueste_asto' },
        ],
        spawn: ICHUPAMPA_ASTO,
        pos: ICHUPAMPA_ASTO,
        radius: chancaLength(4),
        objective: 'position',
        formation: 'host',
        // They hold the field and wait for the prince: left to themselves they would march past him on Cusco.
        tactic: { kind: 'hold_works' },
      },
      // The city's reserve joins the army on the road.
      neighbours(4, 2),
    ]),
    // The lords round Cusco keep their word, if they were asked; and more of them if they saw Carmenca hold.
    after(
      't_vecinos',
      'a3_persigue',
      [neighbours(6, 3), whileOpen(['obj_kill'], say('Llegan los pueblos vecinos, como prometieron.'))],
      {
        requiresAll: ['a1_mensajeros'],
      },
    ),
    after(
      't_vecinos_mas',
      'a3_persigue',
      [neighbours(6, 3), whileOpen(['obj_kill'], say('Vieron que Carmenca no cayó, y han traído a todos los suyos.'))],
      { requiresAll: ['a1_mensajeros'], unlessAny: ['a2_cede'] },
    ),
    after('t_reconocer', 'a4_reconocer', [
      { type: 'explore', pos: ICHUPAMPA_TOMAY, radius: 20 },
      { type: 'explore', pos: ICHUPAMPA_ASTO, radius: 20 },
      whileOpen(
        ['a4_tomay', 'obj_kill'],
        say(
          'Son dos cuerpos. Tomay Huaraca está al sur, con menos gente; Asto Huaraca, al norte, con las lanzas.',
          undefined,
          7,
        ),
      ),
      { type: 'camera', pos: ICHUPAMPA_FIELD, zoom: 52, seconds: 3 },
    ]),
    after('t_corte', 'a4_corte', [
      objective('a4_paso_refuerzo', 'fail'),
      whileOpen(['obj_kill'], say('Vicaquirao tiene el camino del campamento. Nadie más llegará a Ichupampa.')),
    ]),
    after('t_marcha', 'a4_marcha', [
      ...activate('obj_kill', 'a4_tomay'),
      whileOpen(
        ['a4_tomay', 'obj_kill'],
        say(
          'Si cae Tomay Huaraca, su ala huirá, pero daremos tiempo a que lleguen más chancas. Ir de frente contra Asto Huaraca es más corto y más duro.',
          undefined,
          8,
        ),
      ),
      { type: 'camera', pos: ICHUPAMPA_FIELD, zoom: 52, seconds: 3 },
    ]),
    {
      // The battle has begun: the Chancas' new men are on their way, unless their road is taken.
      id: 't_choque',
      condition: { type: 'enemy_in_area', pos: ICHUPAMPA_FIELD, radius: 28, owner: 0 },
      requiresAll: ['a4_marcha'],
      unlessAny: ['a4_corte'],
      effects: activate('a4_paso_refuerzo'),
    },
    after('t_refuerzo', 'a4_paso_refuerzo', [
      objective('a4_corte', 'fail'),
      whileOpen(['obj_kill'], say('¡Llega más gente del campamento chanca!')),
      {
        type: 'wave',
        owner: 1,
        units: [
          { kind: UnitKind.CHANCA_WARRIOR, count: 5, tag: 'refuerzo_chanca' },
          { kind: UnitKind.SOLDIER, count: 6, tag: 'refuerzo_chanca' },
        ],
        spawn: CHANCA_RECRUITS,
        pos: ICHUPAMPA_ASTO,
        target: ICHUPAMPA_ASTO,
        radius: chancaLength(3),
        formation: 'host',
      },
    ]),
    after('t_tomay', 'a4_tomay', [
      { type: 'withdraw', owner: 1, entityTag: 'ala_tomay', pos: CHANCA_FLIGHT, rout: true },
      whileOpen(['obj_kill'], say('Tomay Huaraca ha caído y su ala huye. Queda Asto Huaraca.')),
    ]),
    after('t_kill', 'obj_kill', [
      objective('a4_reconocer', 'fail'),
      objective('a4_tomay', 'fail'),
      objective('a4_paso_refuerzo', 'fail'),
      objective('a4_corte', 'fail'),
      // Sarmiento has both sinchis dead on the field.
      { type: 'strike', pos: ICHUPAMPA_FIELD, radius: 1, damage: 10_000, entityTag: 'tomay_huaraca' },
      // The whole host runs wherever it stands: men who slipped past to the city do not fight on without him.
      ...ICHUPAMPA_HOST.map((entityTag): TriggerEffect => ({
        type: 'withdraw',
        owner: 1,
        entityTag,
        pos: CHANCA_FLIGHT,
        rout: true,
      })),
      ...activate('a4_ruta'),
      whileOpen(
        ['a4_ruta'],
        say(
          'Asto Huaraca y Tomay Huaraca han muerto, y los suyos lo han visto. Seguidlos hacia Andahuaylas.',
          undefined,
          7,
        ),
      ),
    ]),
    after('t_ruta', 'a4_ruta', [
      // The fugitives are gone by the time the spoils reach Viracocha, before they rally on the prince's road;
      // the camp's own men stay in it.
      ...ICHUPAMPA_HOST.map((entityTag): TriggerEffect => ({
        type: 'withdraw',
        owner: 1,
        entityTag,
        pos: CHANCA_FLIGHT,
        disband: true,
      })),
      { type: 'withdraw', owner: 1, from: ICHUPAMPA_FIELD, radius: 60, pos: CHANCA_FLIGHT, disband: true },
      { type: 'withdraw', owner: 1, from: CHANCA_FLIGHT, radius: 50, pos: CHANCA_FLIGHT, disband: true },
      { type: 'rest' },
      {
        type: 'act',
        kicker: 'Acto V · Los despojos',
        title: 'El padre y el heredero',
        speaker: 'Crónica',
        image: 'media/chanca/acto-despojos.webp',
        text: 'Cusi Yupanqui lleva los despojos y los prisioneros al inca Viracocha para que los pise, como manda la costumbre. Tras la primera batalla, Viracocha había querido dar ese honor a Urco, su heredero. Los cronistas no coinciden en el lugar.',
      },
      ...activate('a5_despojos'),
      whileOpen(
        ['a5_despojos'],
        say('Llevaré los despojos a mi padre. Que me acompañe una escolta: la gente de Urco no nos quiere bien.'),
      ),
      { type: 'camera', pos: at(VIRACOCHA_CAMP), zoom: 50, seconds: 3, reveal: 20 },
    ]),
    after('t_despojos', 'a5_despojos', [
      ...activate('a5_pisa'),
      say('Padre, pisa los despojos de los chancas. La victoria es tuya.', undefined, 5),
      say('Que los pise Urco, que ha de sucederme.', 'inca_viracocha', 4),
      say('No peleé para el triunfo de otro.', undefined, 4),
    ]),
    after('t_pisa', 'a5_pisa', [
      { type: 'ritual', pos: at(VIRACOCHA_CAMP) },
      ...activate('a5_seguir', 'a5_rodear'),
      say('Los pisaré yo, por no ofenderte. Pero no volveré al Cusco: soy viejo.', 'inca_viracocha', 5),
      whileOpen(
        ['a5_seguir', 'a5_rodear'],
        say(
          'Han escondido gente de Urco en el monte de la quebrada, camino del Cusco. ¿Seguimos, o los rodeamos?',
          'vicaquirao',
          8,
        ),
      ),
      { type: 'camera', pos: at(YAHUAR_WOOD), zoom: 46, seconds: 2.5, reveal: 14 },
    ]),
    // Sarmiento (ch. XXVIII): a quarrel in the rear between Urco's men and the prince's, or an ambush; Yupanqui took
    // no notice and went on to Cusco. They play on the enemy side as Inca warriors, so the truce waits until it ends.
    after('t_seguir', 'a5_seguir', [
      objective('a5_rodear', 'fail'),
      ...activate('a5_retorno'),
      whileOpen(['a5_retorno'], say('No me detendré por mi hermano. Cubridme, y al Cusco.')),
    ]),
    {
      id: 't_emboscada',
      condition: { type: 'unit_near', entityTag: 'cusi_yupanqui', pos: at(YAHUAR_WOOD), radius: 24 },
      // A choice counts as made with either answer (`Mission.met`), so the other one is ruled out by name.
      requiresAll: ['a5_seguir'],
      unlessAny: ['a5_rodear', 'a5_retorno'],
      effects: [
        urcosMen(6, 3, WOOD_NORTH, INTICANCHA_GATE),
        urcosMen(6, 3, WOOD_SOUTH, INTICANCHA_GATE),
        whileOpen(['a5_retorno'], say('¡Una piedra desde el monte! Salen por los dos lados: no me detengo, cubridme.')),
      ],
    },
    // Betanzos (ch. IX): warned by his friends, he sent two parts of his men round the wood and rode into it with the third.
    after('t_rodear', 'a5_rodear', [
      objective('a5_seguir', 'fail'),
      ...activate('a5_cerco_norte', 'a5_cerco_sur', 'a5_retorno'),
      whileOpen(
        ['a5_cercado', 'a5_cerco_roto', 'a5_retorno'],
        say('Dos partes de la gente, una por cada lado del monte, sin ruido. Yo entraré por el camino.', undefined, 7),
      ),
    ]),
    after(
      't_cerco',
      'a5_cerco_norte',
      [
        ...activate('a5_cercado', 'a5_monte'),
        urcosMen(8, 4, at(YAHUAR_WOOD)),
        // Betanzos: taken from both sides while they waited for one man on the road.
        { type: 'strike', pos: at(YAHUAR_WOOD), radius: 14, damage: 40, entityTag: 'gente_urco', quiet: true },
        whileOpen(['a5_monte', 'a5_retorno'], say('¡Ahora, por los dos lados! No esperaban a nadie a su espalda.')),
      ],
      { requiresAll: ['a5_cerco_sur'], unlessAny: ['a5_cerco_roto'] },
    ),
    {
      // The prince went in before the ring was closed: they fall on him all the same.
      id: 't_cerco_roto',
      condition: { type: 'unit_near', entityTag: 'cusi_yupanqui', pos: at(YAHUAR_WOOD), radius: 14 },
      requiresAll: ['a5_rodear'],
      unlessAny: ['a5_seguir', 'a5_cercado', 'a5_retorno'],
      effects: [
        ...activate('a5_cerco_roto', 'a5_monte'),
        objective('a5_cerco_norte', 'fail'),
        objective('a5_cerco_sur', 'fail'),
        urcosMen(9, 5, at(YAHUAR_WOOD)),
        whileOpen(['a5_monte', 'a5_retorno'], say('¡Entramos antes de tiempo! Salen del monte: ¡a ellos!')),
      ],
    },
    after('t_retorno', 'a5_retorno', [
      objective('a5_cerco_norte', 'fail'),
      objective('a5_cerco_sur', 'fail'),
      objective('a5_monte', 'fail'),
      { type: 'withdraw', owner: 1, entityTag: 'gente_urco', pos: at(VIRACOCHA_CAMP), rout: true },
      ...activate('a5_borla'),
      say('La casa del Sol nos espera. Que se acerquen los que se quedaron cuando los demás se fueron.'),
      { type: 'camera', pos: INTICANCHA_GATE, zoom: 46, seconds: 2.5 },
    ]),
    // Sarmiento (ch. XXVIII): «many of those who were at Caquia Xaquixahuana left it and came to the new Inca».
    after(
      't_se_pasan',
      'a5_retorno',
      [
        {
          type: 'reinforce',
          owner: 0,
          units: [
            { kind: UnitKind.WORKER, count: 5 },
            { kind: UnitKind.SOLDIER, count: 4 },
          ],
          pos: { dx: 214, dz: 190 },
          radius: 5,
          objective: 'position',
        },
        say('Gente de mi padre lo ha dejado y viene con nosotros. No derramamos sangre de los suyos sin causa.'),
      ],
      { unlessAny: ['a5_rodear'] },
    ),
    // Sarmiento (ch. XXIX): the fringe is placed on him in the House of the Sun, without his father's consent.
    // The Chancas later march with the Inca, and the rebuild of Cusco follows (chs. XXX–XXXI, XXXVIII).
    after('t_borla', 'a5_borla', [
      { type: 'withdraw', owner: 1, entityTag: 'gente_urco', pos: at(VIRACOCHA_CAMP), disband: true },
      ...VIRACOCHA_COURT.map((entityTag): TriggerEffect => ({
        type: 'withdraw',
        owner: 0,
        entityTag,
        pos: at(VIRACOCHA_CAMP),
        disband: true,
      })),
      { type: 'truce' },
      { type: 'ritual', pos: INTICANCHA_GATE, sound: 'pututu' },
      {
        type: 'act',
        kicker: 'Acto V · Años después',
        title: 'El que transforma el mundo',
        pause: true,
        image: 'media/chanca/intro-coricancha.webp',
        text: 'Cusi Yupanqui recibe la borla en la casa del Sol, sin el consentimiento de su padre. Pasan los años. Reina como Pachacútec y los chancas luchan ya a su lado. Rehace el Cusco con piedra labrada: la vieja Inticancha se desmonta para levantar otra sobre su planta.',
      },
      { type: 'site_phase', phase: 'desmonte' },
      whileOpen(
        ['a5_acopio'],
        say("Llegan las cuadrillas de la mit'a. Levanta el depósito y acopia piedra de las canteras, madera y comida."),
      ),
      // Years have passed and the works are the state's: crews come by turns (mit'a), not only the townspeople
      // who carried stone to Carmenca and may have fallen in the assault (D'Altroy, The Incas, on labour duty).
      {
        type: 'reinforce',
        owner: 0,
        units: [{ kind: UnitKind.WORKER, count: 6 }],
        pos: INTICANCHA_GATE,
        radius: chancaLength(3),
        objective: 'position',
      },
      ...activate('a5_deposito', 'a5_acopio', 'a5_recorrido'),
      { type: 'camera', pos: INTICANCHA_GATE, zoom: 50, seconds: 2.5 },
    ]),
    after('t_deposito', 'a5_deposito', [{ type: 'site_phase', phase: 'acopio' }]),
    after(
      't_acopio',
      'a5_acopio',
      [
        whileOpen(
          ['a5_muros'],
          say('Los materiales están en el depósito. Abre la ficha de la Inticancha y pulsa «Iniciar la casa del Sol».'),
        ),
        { type: 'camera', pos: INTICANCHA_GATE, zoom: 46, seconds: 2.5 },
      ],
      { requiresAll: ['a5_deposito'] },
    ),
    after('t_muros', 'a5_muros', [
      { type: 'site_phase', phase: 'muros' },
      ...activate('a5_recintos'),
      whileOpen(
        ['a5_recintos'],
        say('Los muros se levantan sobre la planta antigua. Las cuadrillas siguen con las salas.'),
      ),
    ]),
    after('t_recintos', 'a5_recintos', [
      { type: 'site_phase', phase: 'recintos' },
      ...activate('a5_plaza'),
      whileOpen(
        ['a5_plaza'],
        say(
          'Falta la piedra fina, y esa la verá la ciudad entera. Reuníos en el patio: desde aquí empieza el Tahuantinsuyo.',
        ),
      ),
    ]),
    after('t_plaza', 'a5_plaza', [{ type: 'site_phase', phase: 'coricancha' }]),
  ],
};
