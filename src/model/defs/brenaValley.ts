/**
 * El brujo de los Andes (`m_brena`): the Mantaro valley of March to July 1882 on the mission's own 320 m map, in world
 * metres (+x east, +z south). More than a hundred kilometres are pressed into it and the order is the real one: the
 * river comes in from La Oroya and turns south; Tarma lies in its own basin to the north-west, Concepción, Huancayo,
 * Pucará and Marcavalle follow each other down the east bank, Sicaya and Chupaca stand on the west one, and Comas in
 * the heights to the north-east, behind the narrow of Sierralumi.
 * The relief is `mantaro` in `scripts/build_geographic_heightmaps.py`, which repeats these places.
 */
export const BRENA_SIZE = 320;

export const BRENA_PLACES = {
  comas: { x: 282, z: 40 },
  /** The narrow road of Sierralumi, under the slope of the galgas, and the bridge that closes it. */
  sierralumi: { x: 256, z: 66 },
  puente: { x: 238, z: 86 },
  /** The ledge over the narrow, where the stones are heaped. */
  galgas: { x: 245, z: 51 },
  concepcion: { x: 172, z: 134 },
  huancayo: { x: 166, z: 198 },
  pucara: { x: 176, z: 244 },
  marcavalle: { x: 194, z: 278 },
  /** The heights of Tayacaja, where the army lay on the night of 8 July. */
  tayacaja: { x: 206, z: 308 },
  /** The heights over Marcavalle's flank, Manuel Tafur's way round. */
  flanco: { x: 234, z: 266 },
  sicaya: { x: 88, z: 178 },
  chupaca: { x: 78, z: 226 },
  /** Upstream and down of them on the same bank, facing Jauja and the crossing of Chacahuaro. */
  huaripampa: { x: 62, z: 142 },
  chongos: { x: 72, z: 274 },
  /** The plain of Carato, between Chupaca and Chongos, where April's battle was given. */
  carato: { x: 90, z: 250 },
  /** The heights of the west bank, where the people of the villages take shelter. */
  refugio: { x: 22, z: 206 },
  jauja: { x: 132, z: 92 },
  tarmatambo: { x: 88, z: 66 },
  sanJuanCruz: { x: 106, z: 26 },
  tarma: { x: 56, z: 34 },
  /** The road out of Tarma to La Oroya and Lima. */
  oroya: { x: 8, z: 44 },
} as const;

/** The hanging bridge of Sicaya, from bank to bank. Its people cut it on 18 April. */
export const BRENA_HANGING_BRIDGE = { a: { x: 105, z: 169 }, b: { x: 135, z: 160 } } as const;
/**
 * The bridges the villages up and down the river cut that same week, at Huaripampa and at Chacahuaro. Their form is not
 * documented: the game hangs them like Sicaya's.
 */
export const BRENA_NORTH_BRIDGE = { a: { x: 79, z: 137 }, b: { x: 100, z: 115 } } as const;
export const BRENA_SOUTH_BRIDGE = { a: { x: 96, z: 274 }, b: { x: 124, z: 286 } } as const;
/** The ford the Chilean horse found below it. */
export const BRENA_FORD = { x: 131, z: 214 } as const;

/** The gully the narrow road crosses. */
export const BRENA_GULLY = [
  { x: 226, z: 60 },
  { x: 232, z: 74 },
  { x: 239, z: 86 },
  { x: 250, z: 96 },
  { x: 268, z: 106 },
  { x: 292, z: 112 },
] as const;

/** Stubble and late fields of the valley floor: rows, `yaw` to the map. */
export const BRENA_PLOTS: readonly { x: number; z: number; w: number; d: number; yaw: number }[] = [
  { x: 143.5, z: 120, w: 16, d: 22, yaw: 0.2 },
  { x: 143.5, z: 186, w: 12, d: 22, yaw: -0.1 },
  { x: 156, z: 226, w: 16, d: 18, yaw: 0.15 },
  { x: 104, z: 200, w: 18, d: 14, yaw: 0.1 },
  { x: 62, z: 200, w: 16, d: 20, yaw: -0.2 },
  { x: 96, z: 246, w: 18, d: 16, yaw: 0.25 },
  { x: 40, z: 54, w: 14, d: 12, yaw: 0.3 },
];
