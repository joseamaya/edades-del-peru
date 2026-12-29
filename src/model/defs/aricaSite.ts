import { siteComposition } from './siteComposition';

/**
 * The frame of the former Arica terrace, authored on 192 m and sampled on 256 m. The Callao of `m_real_felipe` still
 * stands on it; La Defensa de Arica has its own map (`aricaPlaza.ts`).
 */
const composition = siteComposition(256);

export const ARICA_MAP_SIZE = composition.mapSize;
export const ARICA_SOURCE_SIZE = composition.sourceSize;
export const ARICA_COMPOSITION_SCALE = composition.scale;

/** Scale a length in the former 192 m site frame into the 256 m map. */
export const aricaLength = composition.length;

/** Move a point from the former 192 m site frame into the 256 m map. */
export const aricaPoint = composition.point;
