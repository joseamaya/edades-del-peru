import * as THREE from 'three';
import { mergeColoredGeometry } from './rigAttire';
import type { WorkClipName } from './workClips';

/** A craft done sitting, one for each pre-Inca people (sources in `docs/historia/oficios-preincas.md`). */
export type CraftId = 'net';

export const CRAFT_CLIP: Readonly<Record<CraftId, WorkClipName>> = {
  net: 'Net_Loop',
};

/**
 * What each people makes at the workshop: cotton nets at Caral, bone and shell at Chavín (La Banda), cloth on the
 * backstrap loom among the Moche, pottery among the Wari (Conchopata).
 */
const CRAFT_OF: Readonly<Record<string, CraftId>> = { caral: 'net' };

export function craftOf(variant: string | null | undefined): CraftId | null {
  return CRAFT_OF[variant?.split('_')[0] ?? ''] ?? null;
}

type Piece = [THREE.BufferGeometry, THREE.Color];

const COTTON = new THREE.Color('#d9cdb0');
/** Netting in a heap, darker for its own shade. */
const HEAPED = new THREE.Color('#a8987a');
const CORD = new THREE.Color('#b8a27a');

/** A thin straight piece between two points. */
function rod(from: THREE.Vector3Tuple, to: THREE.Vector3Tuple, radius: number, color: THREE.Color): Piece {
  const a = new THREE.Vector3(...from);
  const b = new THREE.Vector3(...to);
  const line = b.clone().sub(a);
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), line.clone().normalize());
  const geometry = new THREE.CylinderGeometry(radius, radius, line.length(), 5)
    .applyQuaternion(turn)
    .translate(...a.add(b).multiplyScalar(0.5).toArray());
  return [geometry, color];
}

function netPieces(): Piece[] {
  const pieces: Piece[] = [
    // The finished net, heaped before the knees.
    [
      new THREE.SphereGeometry(0.3, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.3, 0.7).translate(0.04, 0, 0.72),
      HEAPED,
    ],
    [new THREE.SphereGeometry(0.05, 7, 5).translate(-0.24, 0.07, 0.86), CORD],
    [new THREE.SphereGeometry(0.05, 7, 5).translate(0.3, 0.07, 0.9), CORD],
  ];
  // The strip in hand: cords from the lap down to the heap, crossed by others.
  for (let i = 0; i < 6; i++) {
    const x = -0.16 + i * 0.064;
    pieces.push(rod([x * 0.7 + 0.01, 0.49, 0.37], [x * 1.4 + 0.04, 0.12, 0.62], 0.006, COTTON));
  }
  for (let i = 0; i < 4; i++) {
    const t = i / 3.4;
    const [y, z, w] = [0.47 - 0.33 * t, 0.38 + 0.23 * t, 0.13 + 0.1 * t];
    pieces.push(rod([-w + 0.02, y, z], [w + 0.03, y, z], 0.006, COTTON));
  }
  return pieces;
}

const PIECES: Readonly<Record<CraftId, () => Piece[]>> = {
  net: netPieces,
};

const geometries = new Map<CraftId, THREE.BufferGeometry>();
let material: THREE.MeshStandardMaterial | null = null;

/** The craft's things, set before whoever sits at it: one mesh, with geometry and material shared by all. */
export function createCraftProp(craft: CraftId): THREE.Mesh {
  let geometry = geometries.get(craft);
  if (!geometry) {
    geometry = mergeColoredGeometry(PIECES[craft]())!;
    geometries.set(craft, geometry);
  }
  material ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = `craft_${craft}`;
  mesh.userData.sharedGeometry = true;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.visible = false;
  return mesh;
}
