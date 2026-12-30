/**
 * La Ciudad de los Reyes (`m_lima`): the places of the founding of 1535 and the siege of 1536 on the mission's own 320 m
 * map, in world metres (+x east, +z south). The sea is west. The Rímac comes down from the east and splits in two arms
 * north of the city; both are waded, for the first bridge known is of about 1554. The hill later called San Cristóbal
 * stands on the far bank, El Agustino east of the city, and the plain of Ate beyond it, up the valley. The ravine of the
 * south-east corner stands for the ones of the sierra, hundreds of kilometres away, where the relief columns were lost.
 * The relief is `scripts/build_lima1535_heightmap.py`, which repeats these places.
 */
export const LIMA_1535_SIZE = 320;

export const LIMA_1535_PLACES = {
  // --- the city
  plaza: { x: 150, z: 186 },
  /** Taulichusco's compound when the Spaniards come, and Pizarro's lot afterwards. */
  curaca: { x: 150, z: 152 },
  puertaCuraca: { x: 150, z: 168 },
  iglesia: { x: 186, z: 186 },
  casas: { x: 186, z: 152 },
  casasSur: { x: 150, z: 220 },
  almacen: { x: 114, z: 186 },
  caballeriza: { x: 114, z: 220 },
  /** The street of the ford, where the host comes in, and its corner with the plaza. */
  calle: { x: 168, z: 150 },
  esquina: { x: 168, z: 172 },
  /** Where the horses wait out of sight: behind the church, and the street south of the plaza. */
  celadaEste: { x: 204, z: 196 },
  celadaSur: { x: 131, z: 224 },
  oeste: { x: 95, z: 206 },
  /** The east way out, towards Ate. */
  salidaEste: { x: 210, z: 168 },
  // --- the river and the north bank
  vadoSur: { x: 168, z: 130 },
  vadoNorte: { x: 168, z: 101 },
  isla: { x: 168, z: 115 },
  vadoOeste: { x: 78, z: 117 },
  huaylas: { x: 92, z: 48 },
  /** The hill later called San Cristóbal: its top, its foot and the heap of stones that shut the way up. */
  cristobal: { x: 190, z: 44 },
  reparo: { x: 172, z: 76 },
  // --- east
  agustino: { x: 262, z: 200 },
  pieAgustino: { x: 230, z: 186 },
  /** The narrow ground between the river and El Agustino. */
  paso: { x: 246, z: 148 },
  ate: { x: 292, z: 146 },
  // --- the fields of Taulichusco's people
  chacras: { x: 58, z: 232 },
  caserio: { x: 46, z: 206 },
  caminoSur: { x: 104, z: 292 },
  // --- the ravine of the relief columns
  boca: { x: 202, z: 264 },
  estrecho: { x: 238, z: 278 },
  columna: { x: 274, z: 286 },
  fondo: { x: 306, z: 300 },
} as const;

/** Rímac: the stem from the east, both arms round the gravel island and the stem down to the sea. */
export const LIMA_1535_RIVER = {
  norte: [
    [320, 112],
    [262, 116],
    [214, 114],
    [192, 104],
    [168, 101],
    [140, 102],
    [112, 111],
    [78, 117],
    [24, 112],
  ],
  sur: [
    [214, 114],
    [194, 126],
    [168, 130],
    [140, 128],
    [112, 111],
  ],
} as const;

/** The irrigation channels: the one that skirts the city by the east and south, and the one of the western fields. */
export const LIMA_1535_ACEQUIAS = [
  [
    { x: 218, z: 122 },
    { x: 214, z: 146 },
    { x: 216, z: 206 },
    { x: 206, z: 240 },
    { x: 160, z: 250 },
    { x: 110, z: 252 },
    { x: 74, z: 262 },
    { x: 44, z: 266 },
  ],
  [
    { x: 100, z: 119 },
    { x: 92, z: 146 },
    { x: 84, z: 186 },
    { x: 82, z: 214 },
    { x: 60, z: 218 },
    { x: 40, z: 222 },
  ],
] as const;
