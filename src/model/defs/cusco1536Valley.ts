/**
 * Cusco en llamas (`m_cusco_1536`): the places of the siege of 1536 and of Ollantaytambo on the mission's own 320 m map,
 * in world metres (+x east, +z south). The east is Cusco: the city, the hill of Sacsayhuamán north of it with its walls
 * towards an esplanade, the road of Chinchaysuyu round the hill by the west and the one of Calca by the east. The west is
 * Ollantaytambo, some 60 km away in truth: a hill cut in terraces over a plain, and the river. One gap in the ridge
 * between them stands for the road down the valley.
 * The relief is `scripts/build_cusco1536_heightmap.py`, which repeats these places.
 */
export const CUSCO_1536_SIZE = 320;

export const CUSCO_1536_PLACES = {
  // --- Cusco
  plaza: { x: 232, z: 206 },
  /** The round hall and the great enclosure where the Spaniards held out, east of the plaza. */
  suntur: { x: 254, z: 187 },
  hatunCancha: { x: 270, z: 208 },
  puertaHatun: { x: 252, z: 208 },
  /** Colcampata: its hall on the terrace, and the ground before it. */
  colcampataSala: { x: 209, z: 152 },
  colcampata: { x: 205, z: 160 },
  /** Cora Cora, the hall on the north side of the plaza, and the yard behind it. */
  coraCora: { x: 230, z: 183 },
  patio: { x: 229, z: 172 },
  /** The slope over Colcampata, where the army comes down. */
  ladera: { x: 186, z: 146 },
  fogones: { x: 189, z: 159 },
  /** The two streets the horses use, closed in Act I. */
  calleNorte: { x: 244.8, z: 185 },
  calleOeste: { x: 195, z: 177 },
  /** The Coricancha, at the south-east end of the city. */
  coricancha: { x: 272, z: 262 },
  // --- Sacsayhuamán
  cumbre: { x: 231, z: 120 },
  muyuq: { x: 231, z: 122 },
  sallaq: { x: 201, z: 124 },
  paucar: { x: 261, z: 124 },
  puertaOeste: { x: 213, z: 110 },
  puertaEste: { x: 249, z: 110 },
  explanada: { x: 231, z: 78 },
  /** The narrow ground the horsemen cross on the road of Chinchaysuyu. */
  hondonada: { x: 147, z: 124 },
  salidaOeste: { x: 169, z: 198 },
  /** The cañari line on the road of Calca, and where that road leaves the map. */
  canaris: { x: 302, z: 78 },
  calca: { x: 306, z: 30 },
  // --- the valley south of the city, in August
  campo: { x: 184, z: 268 },
  rebano: { x: 196, z: 282 },
  qollqas: { x: 294, z: 236 },
  salidaSur: { x: 236, z: 276 },
  // --- Ollantaytambo
  templo: { x: 64, z: 130 },
  puerta: { x: 64, z: 188 },
  escalera: { x: 64, z: 170 },
  llano: { x: 66, z: 236 },
  compuertaOeste: { x: 26, z: 212 },
  compuertaEste: { x: 100, z: 212 },
  entrada: { x: 124, z: 251 },
  camino: { x: 160, z: 256 },
} as const;

/** The terraces: six retaining walls, their first x and last x, and the stair that cuts them. */
export const OLLANTAYTAMBO_TERRACES = {
  walls: [146, 155, 164, 173, 182, 191],
  x: [38, 52, 76, 90],
  stairX: 64,
} as const;

/** The channels that bring the river's water to the plain, from each sluice along its edge. */
export const OLLANTAYTAMBO_CHANNELS = [
  [
    { x: 20, z: 203 },
    { x: 26, z: 212 },
    { x: 34, z: 220 },
    { x: 46, z: 224 },
    { x: 60, z: 224 },
  ],
  [
    { x: 107, z: 204 },
    { x: 100, z: 212 },
    { x: 92, z: 220 },
    { x: 80, z: 224 },
    { x: 66, z: 225 },
  ],
] as const;

/** The plain the water covers, in fractions of the map. */
export const OLLANTAYTAMBO_FLOOD = { x: 68 / 320, z: 231 / 320, rx: 47 / 320, rz: 33 / 320 } as const;
