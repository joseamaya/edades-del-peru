/**
 * El último Inca (`m_vilcabamba`): the places of the war of 1572 on the mission's own 320 m map, in world metres (+x east,
 * +z south). Weeks of march and dozens of leagues are drawn as one road. It comes in at the north-west through the closed
 * forest of Cuyauchaca, meets the river at the split rock of Chuquillusca, bends in a half moon under the ridge of Huayna
 * Pucará, and reaches the fields of Marcanay and the city. The river goes on round the south, to the land of the Manaríes
 * and the clearing where the Inca was taken. It is a playable compression, not a survey of any of these places.
 * The relief is `scripts/build_vilcabamba1572_heightmap.py`, which repeats these places.
 */
export const VILCABAMBA_1572_SIZE = 320;

export const VILCABAMBA_1572_PLACES = {
  // --- Act I: the forest of Cuyauchaca
  entrada: { x: 12, z: 48 },
  sendaNorte: { x: 76, z: 24 },
  sendaMedio: { x: 78, z: 50 },
  sendaSur: { x: 76, z: 70 },
  bosque: { x: 112, z: 48 },
  salidaBosque: { x: 154, z: 50 },
  // --- Act II: the split rock over the river
  antePena: { x: 176, z: 50 },
  pena: { x: 224, z: 54 },
  trasPena: { x: 254, z: 68 },
  /** The ledge above the pass, out of the way of the light guns. */
  balcon: { x: 222, z: 78 },
  anonay: { x: 162, z: 56 },
  // --- Act III: the road in a half moon, the ridge and the fort
  curva: { x: 281, z: 118 },
  cuchilla: { x: 243, z: 122 },
  subida: { x: 190, z: 86 },
  alto: { x: 218, z: 95 },
  fuerte: { x: 236, z: 162 },
  puertaFuerte: { x: 246, z: 171 },
  otraOrilla: { x: 306, z: 122 },
  /** The rope bridge the archers use: it hangs over the one shallow the river has here. */
  puenteOeste: { x: 277, z: 148 },
  puenteEste: { x: 300, z: 148 },
  // --- Act IV: Machu Pucará, the fields and the city
  machuPucara: { x: 226, z: 208 },
  marcanay: { x: 194, z: 212 },
  entradaCiudad: { x: 172, z: 198 },
  plaza: { x: 136, z: 198 },
  casaInca: { x: 136, z: 174 },
  casaSol: { x: 112, z: 176 },
  depositos: { x: 160, z: 176 },
  salidaOeste: { x: 88, z: 198 },
  salidaNorte: { x: 122, z: 152 },
  monteOeste: { x: 60, z: 192 },
  monteNorte: { x: 122, z: 120 },
  // --- Act V: down the river
  embarcadero: { x: 208, z: 258 },
  playa: { x: 152, z: 268 },
  bohio: { x: 92, z: 257 },
  puertaBohio: { x: 92, z: 270 },
  ultimoTramo: { x: 44, z: 270 },
  claro: { x: 24, z: 218 },
} as const;

/** The river of the whole road: the drawing joins the Pampaconas and the rivers below it in one. */
export const VILCABAMBA_1572_RIVER = [
  [186, 0],
  [192, 20],
  [214, 36],
  [246, 44],
  [276, 62],
  [292, 92],
  [294, 126],
  [284, 158],
  [264, 182],
  [250, 208],
  [246, 232],
  [230, 260],
  [204, 276],
  [168, 284],
  [128, 280],
  [92, 286],
  [56, 290],
  [28, 284],
  [0, 292],
] as const;

/** The road from the edge of the forest to Machu Pucará: through the split rock and round the half moon over the river. */
export const VILCABAMBA_1572_ROAD = [
  [176, 50],
  [206, 52],
  [224, 54],
  [242, 59],
  [258, 71],
  [273, 92],
  [281, 118],
  [277, 142],
  [264, 162],
  [250, 178],
  [238, 196],
  [226, 208],
] as const;

/** The irrigation ditch of the city's fields: «maíz tres veces al año» (Murúa), with water led from the hill. */
export const VILCABAMBA_1572_ACEQUIAS = [
  [
    { x: 172, z: 158 },
    { x: 178, z: 180 },
    { x: 182, z: 204 },
    { x: 178, z: 226 },
    { x: 154, z: 234 },
    { x: 112, z: 232 },
    { x: 98, z: 222 },
  ],
] as const;
