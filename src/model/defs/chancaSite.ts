import {
  CHANCA_GROUND,
  CHANCA_GROUND_SIZE,
  CHANCA_HEIGHTMAP,
  CHANCA_HEIGHTMAP_SIZE,
  CHANCA_HEIGHTMAP_WORLD_SIZE,
} from './chancaHeightmap';
import { siteComposition } from './siteComposition';

/**
 * The Chanca pucará was authored for the former 160 m map. The shared field is sampled on 256 m;
 * Yahuar Pampa stretches it (and every point authored there) onto its 320 m pilot map, while
 * Vilcabamba keeps the 256 m frame.
 */
const composition = siteComposition(CHANCA_HEIGHTMAP_WORLD_SIZE, 160);

export const CHANCA_MAP_SIZE = composition.mapSize;
export const CHANCA_COMPOSITION_SCALE = composition.scale;

/** Scale a length in the former 160 m site frame into the 256 m map. */
export const chancaLength = composition.length;

/**
 * Move a point from the former 160 m site frame into the 256 m map, mirrored east-west.
 *
 * The field was authored with Cusco south-west and the Chanca camp north-east, which brought the Chancas in
 * from the east. They came from the west and north-west: Sarmiento (ch. XXVI) camps them at Ichupampa, five
 * leagues west of Cusco, and Cieza (Señorío, ch. XLV) brings them by Vilcaconga onto Carmenca, the hill over
 * the city's north-west. Yahuar Pampa therefore samples the field mirrored (`CHANCA_SITE_HEIGHTMAP`): Cusco
 * sits south-east and the camp north-west. Vilcabamba reuses the unmirrored field and keeps its own points.
 */
export const chancaPoint = <T extends { x: number; z: number }>(p: T): T =>
  composition.point({ ...p, x: composition.sourceSize - p.x });

/**
 * Yahuar Pampa's map: the 320 m pilot (`docs/design/model-mission-pattern.md` §3). The field and every
 * Yahuar position authored on the 256 m map stretch by the same factor, so the pampa, the camp and the
 * columns' approaches gain room while the buildings, the units and the kit offsets around each anchor keep
 * their size. Vilcabamba samples the same field and stays on 256 m.
 */
export const YAHUAR_MAP_SIZE = 320;
export const YAHUAR_STRETCH = YAHUAR_MAP_SIZE / CHANCA_HEIGHTMAP_WORLD_SIZE;

/** Stretch a point authored on the 256 m map onto Yahuar Pampa's 320 m map. */
export const yahuarPoint = <T extends { x: number; z: number }>(p: T): T => ({
  ...p,
  x: p.x * YAHUAR_STRETCH,
  z: p.z * YAHUAR_STRETCH,
});

/** Stretch a distance across the field (an approach, a column's entry) onto the 320 m map. */
export const yahuarLength = (metres: number) => metres * YAHUAR_STRETCH;

/** Mirror a row-major square grid east-west (column ix becomes column n-1-ix), `stride` values per cell. */
function mirrorColumns<T extends Float32Array | Uint8Array>(src: T, n: number, stride: number): T {
  const out = src.slice() as T;
  for (let iz = 0; iz < n; iz++) {
    for (let ix = 0; ix < n; ix++) {
      const from = (iz * n + ix) * stride;
      const to = (iz * n + (n - 1 - ix)) * stride;
      for (let k = 0; k < stride; k++) out[to + k] = src[from + k]!;
    }
  }
  return out;
}

/** The Yahuar Pampa heightfield: the authored field mirrored east-west (exact on the 257-sample grid). */
export const CHANCA_SITE_HEIGHTMAP = mirrorColumns(CHANCA_HEIGHTMAP, CHANCA_HEIGHTMAP_SIZE, 1);
/** The painted ground weights (grass, dirt, sand, rock per texel), mirrored with the heightfield. */
export const CHANCA_SITE_GROUND = mirrorColumns(CHANCA_GROUND, CHANCA_GROUND_SIZE, 4);
