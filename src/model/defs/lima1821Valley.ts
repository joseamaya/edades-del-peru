/**
 * El cerco de Lima (`m_lima_1821`): the places of the Rímac valley on the mission's own 320 m map, in world
 * metres (+x east, +z south). Distances are much compressed, the order is the real one (García Camba 1846):
 * the Callao on the sea, Lima in the middle, Late and the Cieneguilla to the east, Surco and Chorrillos to the
 * south, Copacabana and Carabayllo north of the river. The relief is `lima1821` in
 * `scripts/build_geographic_heightmaps.py`, which repeats the city, the fort, the fords and the hills.
 */
export const LIMA_1821_SIZE = 320;
export const LIMA_1821_CITY = { x: 176, z: 150 } as const;
/** The Real Felipe, the largest of the Callao's forts, and its gate towards Bellavista. */
export const LIMA_1821_FORT = { x: 50, z: 174 } as const;
export const LIMA_1821_GATE = { x: 65, z: 179 } as const;

export const VALLEY = {
  camp: { x: 160, z: 60 },
  /** A league from the walls, where Montemira's order sends the horse. */
  legua: { x: 226, z: 74 },
  bellavista: { x: 98, z: 188 },
  mirones: { x: 116, z: 176 },
  magdalena: { x: 108, z: 222 },
  chorrillos: { x: 126, z: 288 },
  surco: { x: 196, z: 260 },
  pino: { x: 228, z: 236 },
  mendoza: { x: 246, z: 184 },
  monterrico: { x: 280, z: 216 },
  late: { x: 272, z: 148 },
  cieneguilla: { x: 306, z: 252 },
  sanMateo: { x: 306, z: 142 },
  lurin: { x: 236, z: 304 },
  bocanegra: { x: 74, z: 123 },
  oquendo: { x: 72, z: 92 },
  sanLorenzo: { x: 118, z: 72 },
  copacabana: { x: 86, z: 52 },
  carabayllo: { x: 100, z: 14 },
} as const;
