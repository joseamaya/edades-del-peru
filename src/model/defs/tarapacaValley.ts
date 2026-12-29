/**
 * La quebrada (`m_tarapaca`): the places of 27 November 1879 on the mission's own 320 m map, in world metres (+x east,
 * +z south). Distances are much compressed (Pachica is some 12 km up the real valley) and the order is the real one:
 * the stream comes down from the north-east past Quillahuasa, Tarapacá, the cuesta of Visagra and San Lorenzo to
 * Huarasiña, where the walls open; the dry pampa lies above to the west and the hills to the east.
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
