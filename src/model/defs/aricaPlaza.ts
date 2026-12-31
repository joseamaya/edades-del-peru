/**
 * La Defensa de Arica (`m9_guerra_pacifico`): the plaza of March and June 1880 on the mission's own 320 m map, in world
 * metres (+x east, +z south). More than three kilometres are pressed into it and the order is the real one: the Morro
 * falls sheer to the sea south of the town and stretches east as one long back, with Cerro Gordo half way and a hollow
 * before the headland; the Ciudadela and the fuerte Este close its eastern end, over the mouth of the Azapa valley; the
 * three low batteries follow the beach north, towards the Lluta.
 * The relief is `arica` in `scripts/build_geographic_heightmaps.py`, which repeats these places.
 */
export const ARICA_PLAZA_SIZE = 320;

export const ARICA_PLACES = {
  /** The open ground on top of the Morro, among its batteries. */
  morro: { x: 72, z: 220 },
  /** Where the steep path from the town comes out on top. */
  sendero: { x: 92, z: 208 },
  /** The foot of that path. */
  subida: { x: 128, z: 184 },
  hondonada: { x: 114, z: 220 },
  cerroGordo: { x: 150, z: 222 },
  este: { x: 212, z: 232 },
  ciudadela: { x: 214, z: 180 },
  pueblo: { x: 84, z: 154 },
  /** Bolognesi's house, where Salvo was received. */
  casa: { x: 98, z: 164 },
  sanJose: { x: 58, z: 100 },
  dosDeMayo: { x: 56, z: 66 },
  santaRosa: { x: 54, z: 34 },
  /** Behind the northern batteries, where the 8th Division slept on the 6th. */
  chinchorro: { x: 82, z: 72 },
  /** The American steamer the sea left on the beach in 1868. */
  wateree: { x: 72, z: 12 },
  chacalluta: { x: 168, z: 16 },
  /** The Chilean field batteries, on the heights over Azapa. */
  baterias: { x: 292, z: 134 },
  /** Where the 3rd and the 4th lay in the dark, and the Buin behind them. */
  tercero: { x: 288, z: 182 },
  cuarto: { x: 290, z: 236 },
  buin: { x: 310, z: 210 },
} as const;

/** The railway from Tacna, over the plain to its station by the mole. */
export const ARICA_RAILWAY = [
  { x: 142, z: 2 },
  { x: 132, z: 44 },
  { x: 118, z: 92 },
  { x: 100, z: 128 },
  { x: 74, z: 140 },
  { x: 58, z: 146 },
] as const;

/** The bed of the Azapa river, dry but for the farms upstream. */
export const ARICA_RIVER = [
  { x: 320, z: 112 },
  { x: 270, z: 104 },
  { x: 220, z: 112 },
  { x: 170, z: 120 },
  { x: 120, z: 116 },
  { x: 40, z: 122 },
] as const;

/** The farms of Azapa, upstream where the river still runs: rows of crops, `yaw` to the map. */
export const ARICA_FARMS: readonly { x: number; z: number; w: number; d: number; yaw: number }[] = [
  { x: 254, z: 97, w: 16, d: 9, yaw: 0.05 },
  { x: 262, z: 113, w: 20, d: 10, yaw: -0.08 },
  { x: 280, z: 98, w: 22, d: 10, yaw: -0.14 },
  { x: 290, z: 117, w: 20, d: 10, yaw: -0.14 },
  { x: 306, z: 103, w: 18, d: 11, yaw: -0.16 },
];

/** The *Manco Cápac* at her moorings, half a kilometre off the Morro in fact. */
export const ARICA_MONITOR = { x: 25, z: 170, yaw: 0.15 } as const;

/** Where the squadron lies, out of reach, and the course each ship steams to fire on the plaza and go back. */
export const ARICA_COURSE = {
  path: [
    { x: 10, z: 104 },
    { x: 15, z: 204 },
    { x: 5, z: 150 },
    { x: 10, z: 104 },
  ],
  seconds: 46,
} as const;

/** The water the guns of the Morro reach. */
export const ARICA_GUN_REACH = { x: 17, z: 199, radius: 13 } as const;

interface Course {
  readonly path: readonly { readonly x: number; readonly z: number }[];
  readonly seconds: number;
}

/**
 * 17 March 1880: the corvette *Unión* runs the blockade. She lies off the Morro in the dark, comes round to anchor
 * between the monitor and the mole with her port side to the beach, and leaves at five close by the Alacrán.
 */
export const ARICA_UNION = {
  sighted: {
    path: [
      { x: 3, z: 262 },
      { x: 7, z: 204 },
    ],
    seconds: 10,
  },
  enters: {
    path: [
      { x: 7, z: 204 },
      { x: 8, z: 150 },
      { x: 9, z: 122 },
      { x: 14, z: 114 },
      { x: 17, z: 122 },
      { x: 17, z: 140 },
    ],
    seconds: 25,
  },
  leaves: {
    path: [
      { x: 17, z: 140 },
      { x: 15, z: 176 },
      { x: 19, z: 202 },
      { x: 18, z: 240 },
      { x: 10, z: 316 },
    ],
    seconds: 36,
  },
  anchor: { x: 17, z: 140 },
} as const satisfies Record<string, Course | { x: number; z: number }>;

/** The *Huáscar*, under Chilean colours since Angamos: in from the south, and away by it. */
export const ARICA_HUASCAR = {
  comes: {
    path: [
      { x: 3, z: 306 },
      { x: 9, z: 250 },
      { x: 11, z: 226 },
    ],
    seconds: 26,
  },
  goes: {
    path: [
      { x: 11, z: 226 },
      { x: 7, z: 217 },
      { x: 3, z: 226 },
      { x: 3, z: 308 },
    ],
    seconds: 36,
  },
} as const satisfies Record<string, Course>;

/** The *Cochrane* crosses from north to south and is turned back. */
export const ARICA_COCHRANE = {
  path: [
    { x: 3, z: 60 },
    { x: 5, z: 112 },
    { x: 5, z: 136 },
    { x: 2, z: 130 },
    { x: 2, z: 60 },
  ],
  seconds: 54,
} as const satisfies Course;

/** The *Manco Cápac* leaves her moorings to meet the *Huáscar*, and comes back. */
export const ARICA_SORTIE = {
  path: [
    { x: 25, z: 170 },
    { x: 19, z: 188 },
    { x: 15, z: 200 },
    { x: 20, z: 186 },
    { x: 25, z: 170 },
  ],
  seconds: 60,
} as const satisfies Course;

/** The water the batteries of the north reach. */
export const ARICA_NORTH_REACH = { x: 6, z: 116, radius: 13 } as const;
/** Where the boxes come ashore, at the foot of the mole, and the coal waits, on the beach beside it. */
export const ARICA_LANDING = { x: 48, z: 151 } as const;
export const ARICA_COAL = { x: 47, z: 135 } as const;
/** The lighters: from the ship's side to the mole, and from the beach to her side. */
export const ARICA_LIGHTERS = {
  boxes: { a: { x: 24, z: 144 }, b: { x: 34, z: 146.5 } },
  coal: { a: { x: 37.5, z: 133 }, b: { x: 24.5, z: 132 } },
} as const;
/** The islet at the foot of the Morro, joined to the shore today. */
export const ARICA_ALACRAN = { x: 31, z: 201, rx: 3.6, rz: 5 } as const;

/** Where a ship is `seconds` after she weighs anchor. */
export function aricaShipAt(seconds: number, course: Course = ARICA_COURSE): { x: number; z: number } {
  const legs = course.path.slice(1).map((to, i) => {
    const from = course.path[i]!;
    return { from, to, length: Math.hypot(to.x - from.x, to.z - from.z) };
  });
  let left = Math.max(0, Math.min(1, seconds / course.seconds)) * legs.reduce((sum, l) => sum + l.length, 0);
  for (const { from, to, length } of legs) {
    if (left <= length) {
      const k = left / length;
      return { x: from.x + (to.x - from.x) * k, z: from.z + (to.z - from.z) * k };
    }
    left -= length;
  }
  return course.path[course.path.length - 1]!;
}

/** The seconds of her first crossing of a ring of water, between which she can be hit. */
function crossing(course: Course, ring: { x: number; z: number; radius: number }): { from: number; to: number } {
  const times = Array.from({ length: course.seconds * 10 }, (_, i) => i / 10);
  const inside = (s: number) => {
    const ship = aricaShipAt(s, course);
    return Math.hypot(ship.x - ring.x, ship.z - ring.z) < ring.radius;
  };
  const from = times.find(inside)!;
  return { from, to: (times.find((s) => s > from && !inside(s)) ?? course.seconds) - 0.1 };
}

export const ARICA_IN_REACH = crossing(ARICA_COURSE, ARICA_GUN_REACH);
export const ARICA_COCHRANE_IN_REACH = crossing(ARICA_COCHRANE, ARICA_NORTH_REACH);
