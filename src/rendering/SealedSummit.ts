import * as THREE from 'three';
import { MaterialTex } from './Textures';

/** Summit of the Pyramid Mayor's last platform against the monument's centre (m), measured on its model. */
const SUMMIT = { x: 0, z: -5.5, width: 19.6, depth: 12.4, height: 15.7 } as const;
/** Spacing of the stones over the summit (m): close enough that no plaster shows between them. */
const SPACING = 0.72;
/** Height of the layer at the rim and how much it swells to the middle (m). */
const LAYER = { rim: 0.25, swell: 0.65 } as const;

/** Repeatable noise in 0..1 for stone `i`. */
const jitter = (i: number, salt: number): number => {
  const v = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

/** An irregular field stone about one unit across. */
function fieldStone(): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(0.5, 1);
  const position = geo.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    // Shared corners are repeated in the buffer: the noise reads the place, not the index, so faces stay closed.
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const k = 0.82 + 0.3 * jitter(Math.round(x * 50) + Math.round(y * 50) * 7 + Math.round(z * 50) * 13, 1);
    position.setXYZ(i, x * k, y * k * 0.7, z * k);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * The layer of stones that buries the Pyramid Mayor's summit when the city is sealed: field stones laid edge to
 * edge over the top terrace, a little higher in the middle. Which stones and how thick is the game's reading.
 */
export function buildSealedSummit(): THREE.InstancedMesh {
  const cols = Math.floor(SUMMIT.width / SPACING);
  const rows = Math.floor(SUMMIT.depth / SPACING);
  const map = MaterialTex.stone().clone();
  map.needsUpdate = true;
  const material = new THREE.MeshStandardMaterial({ map, roughness: 1, metalness: 0 });
  const mesh = new THREE.InstancedMesh(fieldStone(), material, cols * rows);
  const at = new THREE.Object3D();
  const color = new THREE.Color();
  for (let i = 0; i < cols * rows; i++) {
    const u = ((i % cols) + 0.5) / cols - 0.5;
    const v = (Math.floor(i / cols) + 0.5) / rows - 0.5;
    const swell = Math.max(0, 1 - 4 * u * u) * Math.max(0, 1 - 4 * v * v);
    at.position.set(
      SUMMIT.x + u * SUMMIT.width + (jitter(i, 2) - 0.5) * 0.3,
      SUMMIT.height + LAYER.rim + LAYER.swell * swell + (jitter(i, 3) - 0.5) * 0.14,
      SUMMIT.z + v * SUMMIT.depth + (jitter(i, 4) - 0.5) * 0.3,
    );
    at.rotation.set((jitter(i, 5) - 0.5) * 0.7, jitter(i, 6) * Math.PI * 2, (jitter(i, 7) - 0.5) * 0.7);
    at.scale.setScalar(1.1 + jitter(i, 8) * 0.5);
    at.updateMatrix();
    mesh.setMatrixAt(i, at.matrix);
    // Grey and ochre stones of the valley's slopes.
    mesh.setColorAt(
      i,
      color.setHSL(0.09 + jitter(i, 9) * 0.02, 0.14 + jitter(i, 10) * 0.12, 0.5 + jitter(i, 11) * 0.22),
    );
  }
  mesh.name = 'sealed_summit';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  return mesh;
}
