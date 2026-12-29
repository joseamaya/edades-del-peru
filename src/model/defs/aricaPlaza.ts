/**
 * La Defensa de Arica (`m9_guerra_pacifico`): the plaza of 5–7 June 1880 on the mission's own 320 m map, in world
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

const legs = ARICA_COURSE.path.slice(1).map((to, i) => {
  const from = ARICA_COURSE.path[i]!;
  return { from, to, length: Math.hypot(to.x - from.x, to.z - from.z) };
});

/** Where a ship is `seconds` after she weighs anchor. */
export function aricaShipAt(seconds: number): { x: number; z: number } {
  let left = Math.max(0, Math.min(1, seconds / ARICA_COURSE.seconds)) * legs.reduce((sum, l) => sum + l.length, 0);
  for (const { from, to, length } of legs) {
    if (left <= length) {
      const k = left / length;
      return { x: from.x + (to.x - from.x) * k, z: from.z + (to.z - from.z) * k };
    }
    left -= length;
  }
  return ARICA_COURSE.path[ARICA_COURSE.path.length - 1]!;
}

/** The seconds between which she can be hit. */
export const ARICA_IN_REACH = (() => {
  const inside = Array.from({ length: ARICA_COURSE.seconds * 10 }, (_, i) => i / 10).filter((s) => {
    const ship = aricaShipAt(s);
    return Math.hypot(ship.x - ARICA_GUN_REACH.x, ship.z - ARICA_GUN_REACH.z) < ARICA_GUN_REACH.radius;
  });
  return { from: inside[0]!, to: inside[inside.length - 1]! };
})();
