/**
 * Los reductos (`m_miraflores`): the places of 13–15 January 1881 on the mission's own 320 m map, in world metres
 * (+x east, +z south). Distances are much compressed (the redoubts stood 600 to 1,000 m apart) and the order is the
 * real one: the sea and its cliff to the west, Barranco and the enemy to the south, a ravine and a dry river bed in
 * between, the railway from Chorrillos crossing the line beside redoubt 2, and the road to Lima leaving north.
 * The relief is `miraflores` in `scripts/build_geographic_heightmaps.py`, which repeats these places.
 */
export const MIRAFLORES_SIZE = 320;

/** The village behind the line. */
export const MIRAFLORES_VILLAGE = { x: 98, z: 100 } as const;
export const MIRAFLORES_REDOUBTS = [
  { x: 76, z: 168 },
  { x: 142, z: 168 },
  { x: 210, z: 168 },
] as const;
/** Redoubts 4 and 5: seen in the distance, no fight reaches them. */
export const MIRAFLORES_FAR_REDOUBTS = [
  { x: 262, z: 158 },
  { x: 304, z: 148 },
] as const;

/** The railway from Chorrillos to Lima, past the station of Miraflores. */
export const MIRAFLORES_RAILWAY = [
  { x: 176, z: 318 },
  { x: 168, z: 262 },
  { x: 162, z: 214 },
  { x: 162, z: 160 },
  { x: 166, z: 96 },
  { x: 164, z: 44 },
  { x: 156, z: 2 },
] as const;

/** Armendáriz ravine by the sea; inland it opens into the dry bed of the Surco. */
export const MIRAFLORES_RAVINE = [
  { x: 48, z: 230 },
  { x: 84, z: 226 },
  { x: 118, z: 230 },
  { x: 160, z: 238 },
  { x: 206, z: 236 },
  { x: 258, z: 226 },
  { x: 320, z: 214 },
] as const;

export const MIRAFLORES_PLACES = {
  /** Cáceres' post, behind the wall between redoubts 1 and 2. */
  puesto: { x: 110, z: 146 },
  /** The mayor's house, where Piérola received the diplomats. */
  schell: { x: 122, z: 100 },
  estacion: { x: 176, z: 104 },
  /** The grove in front of redoubt 2. */
  olivar: { x: 134, z: 198 },
  /** Between the redoubts: the walls Cáceres and Suárez held. */
  tapiasMar: { x: 109, z: 162 },
  tapiasVias: { x: 178, z: 162 },
  /** Where the men who came back from San Juan are found. */
  quebrada: { x: 84, z: 206 },
  lecho: { x: 186, z: 222 },
  barranco: { x: 104, z: 258 },
  /** The Chilean division forming in sight, and Lynch's coming up behind it. */
  lagos: { x: 132, z: 262 },
  lynch: { x: 206, z: 288 },
  /** The road the reserve of the left wing should have come by. */
  ate: { x: 286, z: 112 },
  lima: { x: 134, z: 20 },
} as const;

/** The squadron, off the cliff. */
export const MIRAFLORES_SHIPS = [
  { x: 12, z: 150, yaw: 0.12 },
  { x: 17, z: 190, yaw: 0.05 },
  { x: 11, z: 228, yaw: -0.06 },
  { x: 18, z: 266, yaw: 0.1 },
] as const;

/** Olive trees in rows, a little out of true. */
export const MIRAFLORES_OLIVES: readonly { x: number; z: number }[] = [0, 1, 2, 3].flatMap((row) =>
  [0, 1, 2, 3, 4, 5].map((i) => ({
    x: MIRAFLORES_PLACES.olivar.x - 17 + i * 6.6 + (row % 2) * 2.6 + Math.sin(i * 5.1 + row * 2.3) * 0.8,
    z: MIRAFLORES_PLACES.olivar.z - 9 + row * 6 + Math.sin(i * 3.7 + row) * 0.8,
  })),
);

/** The gardens and small farms round the village and in front of the line: rows of crops, `yaw` to the map. */
export const MIRAFLORES_PLOTS: readonly { x: number; z: number; w: number; d: number; yaw: number }[] = [
  { x: 62, z: 130, w: 26, d: 17, yaw: 0.08 },
  { x: 142, z: 128, w: 24, d: 15, yaw: 0 },
  { x: 139.5, z: 74, w: 15, d: 16, yaw: 0.05 },
  { x: 204, z: 134, w: 34, d: 20, yaw: -0.06 },
  { x: 214, z: 98.5, w: 40, d: 26, yaw: 0.04 },
  { x: 268, z: 78, w: 42, d: 28, yaw: 0.1 },
  { x: 214, z: 31, w: 44, d: 28, yaw: 0 },
  { x: 72, z: 192, w: 22, d: 13, yaw: 0.05 },
  { x: 206, z: 196, w: 44, d: 22, yaw: -0.05 },
  { x: 262, z: 192, w: 40, d: 24, yaw: -0.16 },
  { x: 222, z: 262, w: 46, d: 22, yaw: 0.08 },
  { x: 152, z: 288, w: 26, d: 28, yaw: 0.05 },
  { x: 278, z: 280, w: 46, d: 34, yaw: -0.05 },
];
