import * as THREE from 'three';

/**
 * Woven or painted patterns on the shared garments, as per-vertex colours.
 *
 * The garment's material keeps one tint (the pattern's ground, which the body paint under the garment also
 * uses) and the vertex colours scale it to each cell's colour. `consolidateRig` already bakes the material
 * colour into the vertex colours, so a patterned garment still merges into the rig's one cloth draw. Each
 * triangle takes one colour (the cell at its centre), so the cells keep hard, stepped edges instead of the
 * blur that per-vertex colours smear across a 3 cm triangle: a reading of the textile at game distance, not
 * a reconstruction of a documented piece (presentation abstraction).
 */
export type GarmentPatternId = 'wari_tapestry' | 'chavin_painted';

interface PatternDef {
  /** The ground: the material tint and the body paint colour. */
  ground: number;
  /** The colour at a bind-space point, given the garment's bounding box. */
  color(point: THREE.Vector3, box: THREE.Box3): number;
}

// Wari tapestry: the field is laid out in vertical columns, here plain madder-red columns alternating with
// columns of tall blocks that step between gold and indigo.
const WARI_RED = 0xa8322a;
const WARI_BLOCKS = [0xd8a040, 0x34507a];
// Chavín painted cotton: brown designs on an undyed cream ground, as a band of stepped squares between two
// lines across the lower chest.
const CHAVIN_GROUND = 0xe2d2b0;
const CHAVIN_INK = 0x4a3020;

const PATTERNS: Record<GarmentPatternId, PatternDef> = {
  wari_tapestry: {
    ground: WARI_RED,
    color(point) {
      const col = Math.floor(point.x / 0.1 + 0.5);
      if (col % 2 === 0) return WARI_RED;
      const row = Math.floor(point.y / 0.14);
      return WARI_BLOCKS[(((row + (col >> 1)) % 2) + 2) % 2];
    },
  },
  chavin_painted: {
    ground: CHAVIN_GROUND,
    color(point, box) {
      // Heights as a fraction of the garment, since the hem is tucked under the sash and the body is scaled.
      const f = (point.y - box.min.y) / Math.max(box.max.y - box.min.y, 1e-3);
      if (f > 0.16 && f < 0.2) return CHAVIN_INK;
      if (f >= 0.2 && f < 0.32) {
        const cell = Math.floor(point.x / 0.06 + 0.5) + Math.floor(point.y / 0.06);
        return cell % 2 === 0 ? CHAVIN_INK : CHAVIN_GROUND;
      }
      if (f >= 0.32 && f < 0.36) return CHAVIN_INK;
      return CHAVIN_GROUND;
    },
  },
};

/** The ground tint of a pattern (the garment's material colour). */
export function patternGround(pattern: GarmentPatternId): number {
  return PATTERNS[pattern].ground;
}

// Every clone of the asset shares the garment geometry; the patterned copy is made once per garment and
// pattern and shared by every unit that wears it.
const patternedCache = new Map<string, THREE.BufferGeometry>();

/**
 * Give `mesh` the patterned copy of its geometry and the pattern's ground as its tint. The material must
 * already be the rig's own (`tint` clones it), since `vertexColors` is switched on here.
 */
export function applyGarmentPattern(mesh: THREE.Mesh, pattern: GarmentPatternId): void {
  const source = mesh.geometry;
  const key = `${pattern}|${source.uuid}`;
  let geometry = patternedCache.get(key);
  if (!geometry) {
    // Unshared vertices, so each triangle can carry its own flat colour (skin and normals are kept).
    geometry = source.index ? source.toNonIndexed() : source.clone();
    const def = PATTERNS[pattern];
    const position = geometry.getAttribute('position');
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    const ground = new THREE.Color(def.ground);
    const colors = new Float32Array(position.count * 3);
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    const cell = new THREE.Color();
    for (let i = 0; i + 2 < position.count; i += 3) {
      a.fromBufferAttribute(position, i);
      b.fromBufferAttribute(position, i + 1);
      c.fromBufferAttribute(position, i + 2);
      cell.setHex(
        def.color(
          a
            .add(b)
            .add(c)
            .multiplyScalar(1 / 3),
          box,
        ),
      );
      // Scale of the ground tint, so the material colour times the vertex colour is the cell's colour.
      for (let k = i; k < i + 3; k++) {
        colors[k * 3] = cell.r / Math.max(ground.r, 1e-3);
        colors[k * 3 + 1] = cell.g / Math.max(ground.g, 1e-3);
        colors[k * 3 + 2] = cell.b / Math.max(ground.b, 1e-3);
      }
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    patternedCache.set(key, geometry);
  }
  mesh.geometry = geometry;
  const material = mesh.material as THREE.MeshStandardMaterial;
  material.color.setHex(PATTERNS[pattern].ground);
  material.vertexColors = true;
  material.needsUpdate = true;
}
