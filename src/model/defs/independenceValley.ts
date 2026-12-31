/**
 * La Independencia (`m8_independencia`): the four places of the campaign of 1824 on the mission's own 320 m map, in
 * world metres (+x east, +z south). Hundreds of kilometres are pressed into it. In the north, Rancas, the lake of Reyes
 * and the pampa of Junín, entered from the west by a strait between the hills and a marsh; in the south-west, the
 * ravine of Corpahuaico below Matará; in the south-east, the pampa of Quinua between its two ravines, with the
 * village behind it and the Condorcunca over it. A cordillera parts the north from the south.
 * The relief is `independence` in `scripts/build_geographic_heightmaps.py`, which repeats these places.
 */
export const INDEPENDENCE_SIZE = 320;

export const INDEPENDENCE_PLACES = {
  /** The review ground, and the smiths' fires beside it. */
  rancas: { x: 62, z: 34 },
  herreria: { x: 40, z: 48 },
  /** A worked-out mine that hides stores, and one of the sheds put up along the road. */
  socavon: { x: 24, z: 92 },
  cobertizo: { x: 118, z: 22 },
  lago: { x: 122, z: 64 },
  /** West of the strait, in it, and where it opens on the plain. */
  estrecho: { x: 44, z: 122 },
  pantano: { x: 88, z: 108 },
  salida: { x: 104, z: 122 },
  llano: { x: 144, z: 120 },
  /** Behind a hillock south of the way out: whoever waits here is not seen from the plain. */
  abrigo: { x: 98, z: 144 },
  /** A height over the strait, from where Bolívar watched. */
  altura: { x: 58, z: 142 },
  canterac: { x: 214, z: 116 },
  tarma: { x: 290, z: 112 },
  matara: { x: 40, z: 254 },
  /** The west lip of the ravine, its two crossings and the east bank. */
  ceja: { x: 86, z: 250 },
  vado: { x: 109, z: 250 },
  chonta: { x: 111, z: 292 },
  orilla: { x: 138, z: 250 },
  valdes: { x: 26, z: 302 },
  quinua: { x: 176, z: 238 },
  /** The middle of the patriot line, its left towards the northern ravine, its right towards the southern one. */
  pampa: { x: 226, z: 238 },
  izquierda: { x: 222, z: 212 },
  derecha: { x: 228, z: 260 },
  casa: { x: 232, z: 206 },
  /** The foot of the Condorcunca, its northern way round, the ledge of the guns and the summit. */
  pie: { x: 256, z: 238 },
  loma: { x: 226, z: 176 },
  paso: { x: 222, z: 194 },
  bateria: { x: 282, z: 256 },
  cumbre: { x: 306, z: 238 },
} as const;

/** The totora of the lake of Reyes and of the marsh that spills from it: where to look for it, and how many clumps. */
export const INDEPENDENCE_REEDS = [
  { ...INDEPENDENCE_PLACES.lago, rx: 64, rz: 36, count: 170 },
  { x: 90, z: 103, rx: 20, rz: 18, count: 40 },
] as const;

/** The rivulet of the marsh that the squadrons had to cross. */
export const INDEPENDENCE_RIVULET = [
  { x: 96, z: 86 },
  { x: 94.83, z: 89.6 },
  { x: 93.7, z: 93.2 },
  { x: 92.54, z: 96.8 },
  { x: 91.33, z: 100.4 },
  { x: 90, z: 104 },
  { x: 88.37, z: 107.6 },
  { x: 86.46, z: 111.3 },
  { x: 84.58, z: 114.9 },
  { x: 82.99, z: 118.5 },
  { x: 82, z: 122 },
  { x: 81.89, z: 125.4 },
  { x: 82.46, z: 128.6 },
  { x: 83.3, z: 131.8 },
  { x: 83.95, z: 135 },
  { x: 84, z: 138 },
  { x: 83.31, z: 140.9 },
  { x: 82.18, z: 143.7 },
  { x: 80.78, z: 146.5 },
  { x: 79.33, z: 149.2 },
  { x: 78, z: 152 },
] as const;
