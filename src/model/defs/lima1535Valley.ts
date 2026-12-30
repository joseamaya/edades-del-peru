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
  /** Where the adobes are made before that lot is given out, and the rail for the horses on the west of the square. */
  adobera: { x: 114, z: 152 },
  amarradero: { x: 138, z: 192 },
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

type Path = readonly { readonly x: number; readonly z: number }[];

/** Cut the corners twice, for water that turns instead of bending at an angle. */
const eased = (path: Path): Path =>
  [0, 1].reduce<Path>(
    (p) => [
      p[0]!,
      ...p.slice(1).flatMap((b, i) => {
        const a = p[i]!;
        return [0.25, 0.75].map((t) => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }));
      }),
      p.at(-1)!,
    ],
    path,
  );

/**
 * The channel that ran down the street and across the square, spilling into it, until an ordinance of 1536 sent it from
 * lot to lot (Augustin Burneo, 2017). That was the street of Aliaga, west of the square; its line here is the game's.
 */
export const LIMA_1535_PLAZA_ACEQUIA: Path = eased([
  { x: 131, z: 130 },
  { x: 131, z: 152 },
  { x: 133, z: 168 },
  { x: 141, z: 177 },
  { x: 153, z: 178.5 },
  { x: 161, z: 187 },
  { x: 167, z: 199 },
  { x: 168, z: 216 },
  { x: 169, z: 236 },
  { x: 166, z: 249 },
]);
/** Where it spills over in the square. */
export const LIMA_1535_PUDDLES = [
  { x: 141.5, z: 180, r: 2.1 },
  { x: 158.5, z: 180.5, r: 1.7 },
  { x: 149, z: 176, r: 1.3 },
] as const;
/** Afterwards: along the backs of the western lots, with a branch into each. */
export const LIMA_1535_LOT_ACEQUIAS: readonly Path[] = [
  [
    { x: 99, z: 130 },
    { x: 98.5, z: 150 },
    { x: 98.5, z: 186 },
    { x: 98.5, z: 220 },
    { x: 101, z: 240 },
    { x: 106, z: 251 },
  ],
  [
    { x: 99, z: 153 },
    { x: 112, z: 153 },
  ],
  [
    { x: 99, z: 187.5 },
    { x: 111, z: 187.5 },
  ],
  [
    { x: 99, z: 218 },
    { x: 105.5, z: 218 },
  ],
];
/** Willows planted by the new channel. Each householder owed dozens; few obeyed, so they are few. */
export const LIMA_1535_SAPLINGS: Path = Array.from({ length: 14 }, (_, i) => ({
  x: 94.5 + 1.3 * Math.sin(i * 2.7) - (i % 2) * 3,
  z: 142 + i * 5.6 + Math.sin(i * 1.9),
}));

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
