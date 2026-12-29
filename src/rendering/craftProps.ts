import * as THREE from 'three';
import { mergeColoredGeometry } from './rigAttire';
import type { WorkClipName } from './workClips';

/** A craft done sitting, one for each pre-Inca people (sources in `docs/historia/oficios-preincas.md`). */
export type CraftId = 'net' | 'bone' | 'loom' | 'pot';

export const CRAFT_CLIP: Readonly<Record<CraftId, WorkClipName>> = {
  net: 'Net_Loop',
  bone: 'Bone_Loop',
  loom: 'Loom_Loop',
  pot: 'Pot_Loop',
};

/**
 * What each people makes at the workshop: cotton nets at Caral, bone and shell at Chavín (La Banda), cloth on the
 * backstrap loom among the Moche, pottery among the Wari (Conchopata).
 */
const CRAFT_OF: Readonly<Record<string, CraftId>> = { caral: 'net', chavin: 'bone', moche: 'loom', wari: 'pot' };

export function craftOf(variant: string | null | undefined): CraftId | null {
  return CRAFT_OF[variant?.split('_')[0] ?? ''] ?? null;
}

type Piece = [THREE.BufferGeometry, THREE.Color];

const COTTON = new THREE.Color('#d9cdb0');
/** Netting in a heap, darker for its own shade. */
const HEAPED = new THREE.Color('#a8987a');
const CORD = new THREE.Color('#b8a27a');
const WOOD = new THREE.Color('#6b4a2f');
const STONE = new THREE.Color('#8d877c');
const BONE = new THREE.Color('#e4dcc6');
const SHELL = new THREE.Color('#c98a6a');
const CLAY = new THREE.Color('#a3623f');
const WET_CLAY = new THREE.Color('#7f4a30');
const ADOBE = new THREE.Color('#b08a62');
const STRIPE = new THREE.Color('#7a4a2c');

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

function bonePieces(): Piece[] {
  return [
    // The abrading slab, and what waits its turn and what is done beside it.
    [new THREE.BoxGeometry(0.34, 0.1, 0.46).translate(0, 0.05, 0.56), STONE],
    [new THREE.BoxGeometry(0.05, 0.03, 0.18).translate(0, 0.15, 0.56), BONE],
    rod([-0.34, 0.03, 0.42], [-0.3, 0.03, 0.66], 0.018, BONE),
    rod([-0.42, 0.03, 0.46], [-0.4, 0.03, 0.7], 0.015, BONE),
    rod([-0.36, 0.06, 0.5], [-0.44, 0.05, 0.62], 0.014, BONE),
    [new THREE.SphereGeometry(0.06, 7, 5).scale(1, 0.6, 1.3).translate(0.34, 0.03, 0.5), SHELL],
    [new THREE.SphereGeometry(0.05, 7, 5).scale(1.2, 0.6, 1).translate(0.4, 0.03, 0.66), SHELL],
  ];
}

function loomPieces(): Piece[] {
  // From the belt at the waist up to the post: cloth first, then the bare warp.
  const at = (t: number): [number, number] => [0.62 + 0.42 * t, 0.2 + 1.2 * t];
  const slope = -Math.atan2(0.42, 1.2);
  const band = (from: number, to: number, width: number, color: THREE.Color): Piece => {
    const [y0, z0] = at(from);
    const [y1, z1] = at(to);
    return [
      new THREE.BoxGeometry(width, 0.012, Math.hypot(y1 - y0, z1 - z0))
        .rotateX(slope)
        .translate(0, (y0 + y1) / 2, (z0 + z1) / 2),
      color,
    ];
  };
  const bar = (t: number, half: number, lift = 0, color = WOOD): Piece => {
    const [y, z] = at(t);
    return rod([-half, y + lift, z], [half, y + lift, z], 0.014, color);
  };
  const pieces: Piece[] = [
    [new THREE.BoxGeometry(0.9, 0.3, 0.36).translate(0, 0.15, -0.06), ADOBE],
    band(0, 0.26, 0.36, COTTON),
    band(0.05, 0.08, 0.364, STRIPE),
    band(0.15, 0.18, 0.364, STRIPE),
    bar(0, 0.24),
    bar(0.34, 0.27, 0.025),
    bar(0.5, 0.24, 0.02, CORD),
    bar(0.93, 0.24),
    rod([0, 0, 1.46], [0, 1.35, 1.46], 0.04, WOOD),
    rod([-0.24, at(0.93)[0], at(0.93)[1]], [0, 1.1, 1.46], 0.008, CORD),
    rod([0.24, at(0.93)[0], at(0.93)[1]], [0, 1.1, 1.46], 0.008, CORD),
    // The belt that keeps the warp taut.
    rod([-0.24, 0.62, 0.2], [-0.18, 0.55, -0.1], 0.014, CORD),
    rod([0.24, 0.62, 0.2], [0.18, 0.55, -0.1], 0.014, CORD),
  ];
  for (let i = 0; i < 9; i++) {
    const x = -0.17 + i * 0.0425;
    pieces.push(rod([x, ...at(0.26)], [x, ...at(0.93)], 0.004, COTTON));
  }
  return pieces;
}

function potPieces(): Piece[] {
  const jar = (points: [number, number][]): THREE.LatheGeometry =>
    new THREE.LatheGeometry(
      points.map(([x, y]) => new THREE.Vector2(x, y)),
      14,
    );
  return [
    [
      jar([
        [0.001, 0],
        [0.09, 0.01],
        [0.18, 0.12],
        [0.19, 0.22],
        [0.12, 0.33],
        [0.09, 0.36],
        [0.12, 0.42],
        [0.1, 0.42],
        [0.07, 0.36],
      ]).translate(0, 0.03, 0.5),
      WET_CLAY,
    ],
    // The dish it turns on, a finished bowl, and the clay.
    [new THREE.CylinderGeometry(0.15, 0.1, 0.05, 12).translate(0, 0.025, 0.5), CLAY],
    [
      jar([
        [0.001, 0],
        [0.07, 0.005],
        [0.13, 0.12],
        [0.115, 0.12],
        [0.06, 0.03],
      ]).translate(0.42, 0, 0.44),
      CLAY,
    ],
    [new THREE.SphereGeometry(0.12, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2).translate(-0.42, 0, 0.42), WET_CLAY],
  ];
}

const PIECES: Readonly<Record<CraftId, () => Piece[]>> = {
  net: netPieces,
  bone: bonePieces,
  loom: loomPieces,
  pot: potPieces,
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
