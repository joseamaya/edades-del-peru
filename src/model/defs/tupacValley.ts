import type { Polyline } from '../../util/math';

/**
 * La Gran Rebelión (`m7_tupac_amaru`): the places of the rebellion on the mission's own 320 m map, in world metres
 * (+x east, +z south). Distances are much compressed (the Cusco lies some 80 km from Tinta), the order is the real
 * one: the Cusco to the north-west under its hills, Sangarará and Pomacanchi between the Apurímac and the
 * Vilcanota, Pilpinto on the Apurímac, Combapata and Tungasuca up the Vilcanota, and the road to Langui south.
 * The relief is `tupac` in `scripts/build_geographic_heightmaps.py`, which repeats these places.
 */
export const TUPAC_SIZE = 320;

export const TUPAC_CUSCO = { x: 84, z: 104 } as const;
export const TUPAC_SANGARARA = { x: 196, z: 130 } as const;
/** The bridge over the Apurímac runs north-south; its deck is the only way across. */
export const TUPAC_PILPINTO = { x: 88, z: 258 } as const;
/** The gap in the wall of Combapata where the road goes through. */
export const TUPAC_COMBAPATA = { x: 238, z: 208 } as const;

export const REBELLION = {
  tungasuca: { x: 246, z: 264 },
  /** Where the Vilcanota road comes in from the Cusco, and the one from Canas. */
  norte: { x: 232, z: 84 },
  canas: { x: 204, z: 300 },
  pomacanchi: { x: 186, z: 182 },
  obraje: { x: 154, z: 208 },
  acomayo: { x: 122, z: 172 },
  acos: { x: 106, z: 222 },
  paruro: { x: 62, z: 304 },
  /** The hill over the Cusco where the rebels camped, and the slope that goes down to the city. */
  picchu: { x: 96, z: 40 },
  laderas: { x: 90, z: 66 },
  /** The way up the hill, on the far side of the city. */
  subida: { x: 152, z: 56 },
  /** The road south: Langui, and beyond it Azángaro. */
  langui: { x: 194, z: 310 },
} as const;

/** The Apurímac's course through its gorge, downstream (`APURIMAC` in the relief). */
export const TUPAC_APURIMAC_PATH: Polyline = [
  [184, 320],
  [154, 298],
  [126, 276],
  [106, 262],
  [88, 258],
  [70, 258],
  [40, 246],
  [0, 214],
];
