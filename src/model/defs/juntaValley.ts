/**
 * La Junta del Cusco (`m_junta_cusco`): the places of 1814–1815 on the mission's own 320 m map, in world metres
 * (+x east, +z south). Distances are much compressed (La Apacheta lies some 300 km from the Cusco) and the order is
 * the real one: the Cusco to the north, La Apacheta and the road to Arequipa to the south-west behind a cordillera,
 * and the plain of Umachiri to the south-east. One river stands for two: it comes down as the Umachiri and turns
 * west as the Llalli, so whoever marches down its far bank ends up south of the Junta's army.
 * The relief is `junta` in `scripts/build_geographic_heightmaps.py`, which repeats these places.
 */
export const JUNTA_SIZE = 320;

export const JUNTA_CUSCO = { x: 92, z: 62 } as const;
/** The barracks where the prisoners were held, south of the city; its gate opens north. */
export const JUNTA_CUARTEL = { x: 92, z: 118 } as const;
export const JUNTA_FUNDICION = { x: 76, z: 154 } as const;
export const JUNTA_APACHETA = { x: 72, z: 240 } as const;
export const JUNTA_UMACHIRI = { x: 190, z: 228 } as const;

export const JUNTA_PLACES = {
  base: { x: 46, z: 128 },
  chinchero: { x: 20, z: 70 },
  /** The roads the three columns leave by. */
  huamanga: { x: 8, z: 104 },
  laPaz: { x: 176, z: 112 },
  arequipa: { x: 28, z: 298 },
  /** The gap in the cordillera between Arequipa's side and the plain. */
  abra: { x: 130, z: 204 },
  /** Fords: where the river can be waded. */
  vadoLlalli: { x: 190, z: 246 },
  vadoUmachiri: { x: 251, z: 176 },
  cabeceras: { x: 254, z: 126 },
  /** The knoll over the marshes of the far bank. */
  loma: { x: 224, z: 210 },
  pantanos: { x: 266, z: 234 },
  /** The crags where Ramírez drew up south of the Llalli. */
  penascos: { x: 194, z: 294 },
  /** The heights behind the line, where the rebels rallied, and the road out to Sicuani. */
  cerros: { x: 176, z: 188 },
  sicuani: { x: 176, z: 126 },
} as const;
