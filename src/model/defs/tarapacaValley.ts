/**
 * La quebrada (`m_tarapaca`): the places of 27 November 1879 on the mission's own 320 m map, in world metres (+x east,
 * +z south). Distances are much compressed (Pachica is some 12 km up the real valley) and the order is the real one:
 * the stream comes down from the north-east past Quillahuasa, Tarapacá, the cuesta of Visagra and San Lorenzo to
 * Huarasiña, where the walls open; the dry pampa lies above to the west and the hills to the east. The road to the sierra
 * climbs those hills from Pachica in zigzags; its shape is the game's own.
 * The relief is `tarapaca` in `scripts/build_geographic_heightmaps.py`, which repeats these places.
 */
export const TARAPACA_SIZE = 320;

/** The village, on the west bank under the wall of the quebrada. */
export const TARAPACA_VILLAGE = { x: 178, z: 128 } as const;

/** The stream, from the sierra to the pampa, where it is lost. */
export const TARAPACA_STREAM = [
  { x: 262, z: 0 },
  { x: 246, z: 40 },
  { x: 224, z: 88 },
  { x: 200, z: 134 },
  { x: 174, z: 180 },
  { x: 146, z: 222 },
  { x: 120, z: 260 },
  { x: 96, z: 298 },
] as const;

export const TARAPACA_PLACES = {
  /** Santa Cruz's column, halted on the pampa above the village. */
  santaCruz: { x: 112, z: 108 },
  /** The cuesta of Visagra: its foot on the floor and its top on the pampa. */
  visagraPie: { x: 153, z: 180 },
  visagra: { x: 116, z: 160 },
  /** The way up by the north, past Quillahuasa. */
  norte: { x: 188, z: 52 },
  quillahuasa: { x: 236, z: 78 },
  sanLorenzo: { x: 134, z: 230 },
  /** The brow of the wall over San Lorenzo, where the Chilean guns were left. */
  borde: { x: 88, z: 206 },
  huarasina: { x: 104, z: 276 },
  /** Out of the quebrada, on the road back to Dibujo. */
  dibujo: { x: 26, z: 300 },
  /** Arteaga's column comes over the pampa from the south-west. */
  arteaga: { x: 34, z: 196 },
  /** The road up the valley to Pachica and the sierra. */
  pachica: { x: 256, z: 16 },
} as const;

/** The cuesta over Pachica, from its foot to the edge of the high pampa, bend by bend. */
export const TARAPACA_CUESTA = [
  { x: 270, z: 31 },
  { x: 254, z: 89 },
  { x: 288, z: 36 },
  { x: 274, z: 94 },
  { x: 303, z: 59 },
] as const;

/** The four guns that change hands on the pampa. */
export const TARAPACA_GUNS = [
  { x: 100, z: 104 },
  { x: 100, z: 112 },
  { x: 106, z: 119 },
  { x: 97, z: 121 },
] as const;

/** Maize, alfalfa and gardens on the watered floor: rows of crops, `yaw` to the map. */
export const TARAPACA_PLOTS: readonly { x: number; z: number; w: number; d: number; yaw: number }[] = [
  { x: 250, z: 52, w: 13, d: 22, yaw: -0.42 },
  { x: 229, z: 106, w: 12, d: 24, yaw: -0.48 },
  { x: 212, z: 78, w: 11, d: 20, yaw: -0.46 },
  { x: 210, z: 142, w: 12, d: 26, yaw: -0.5 },
  { x: 188, z: 178, w: 12, d: 26, yaw: -0.54 },
  { x: 160, z: 220, w: 12, d: 24, yaw: -0.56 },
  { x: 128, z: 264, w: 12, d: 20, yaw: -0.58 },
];

/** Metres from the middle of the cuesta's road. */
export function offTheCuesta(x: number, z: number): number {
  return nearestOn(TARAPACA_CUESTA, x, z);
}

function nearestOn(path: readonly { x: number; z: number }[], x: number, z: number): number {
  let best = Infinity;
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1]!, path[i]!];
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - a.x - t * dx, z - a.z - t * dz));
  }
  return best;
}

/** The open ground at the top of the cuesta. */
export const TARAPACA_TOP_RADIUS = 13;

/**
 * The loose scree on both sides of the cuesta, which no loaded column climbs: rows of rectangles over the eastern hills,
 * all but the road and the top.
 */
export function tarapacaScree(): { x: number; z: number; w: number; d: number }[] {
  const cell = 2;
  const top = TARAPACA_CUESTA[TARAPACA_CUESTA.length - 1]!;
  const loose = (x: number, z: number): boolean => {
    const bank = TARAPACA_STREAM.findIndex((p) => p.z > z);
    const [a, b] = [TARAPACA_STREAM[bank - 1]!, TARAPACA_STREAM[bank]!];
    if (x < a.x + ((b.x - a.x) * (z - a.z)) / (b.z - a.z) || nearestOn(TARAPACA_STREAM, x, z) < 21) return false;
    return offTheCuesta(x, z) > 4.4 && Math.hypot(x - top.x, z - top.z) > TARAPACA_TOP_RADIUS;
  };
  const rows: { x: number; z: number; w: number; d: number }[] = [];
  for (let z = cell / 2; z < 140; z += cell) {
    let from: number | null = null;
    for (let x = 210 + cell / 2; x <= TARAPACA_SIZE + cell; x += cell) {
      const blocked = x < TARAPACA_SIZE && loose(x, z);
      if (blocked) from ??= x - cell / 2;
      else if (from !== null) {
        const to = x - cell / 2;
        rows.push({ x: (from + to) / 2, z, w: to - from, d: cell });
        from = null;
      }
    }
  }
  return rows;
}
