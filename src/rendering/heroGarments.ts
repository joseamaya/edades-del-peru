import * as THREE from 'three';
import type { HeroGarment } from '../model/defs/commanders';

export interface HeroGarmentPalette {
  accent: THREE.Color;
  cream: THREE.Color;
  dark: THREE.Color;
  stone: THREE.Color;
}

/**
 * Hero-specific garment pieces, in the rig's bind space around the spine bone. The Ayar have no documented
 * costume, so each kit is an abstraction of the sibling's role in the myth and never a claim of a garment
 * (`docs/design/tambotoco-art-pilot.md`). Pieces merge with the shared hero cloth: one draw, no new asset.
 */
export function heroGarmentPieces(
  garment: HeroGarment | undefined,
  palette: HeroGarmentPalette,
): [THREE.BufferGeometry, THREE.Color][] {
  if (garment !== 'stone') return [];
  const { accent, cream, stone } = palette;
  return [
    // A collar of cut stone over the shoulders: Ayar Cachi is the brother buried by deceit at Tambo Quiro
    // (`docs/historia/campanas/tambotoco.md`). It sits outside the mantle so it reads from the strategic camera.
    [new THREE.TorusGeometry(0.235, 0.04, 6, 14).rotateX(Math.PI / 2).translate(0, 0.29, -0.02), stone],
    [new THREE.TorusGeometry(0.24, 0.011, 4, 14).rotateX(Math.PI / 2).translate(0, 0.315, -0.02), accent],
    // A stone-studded belt below the mantle hem (y −0.23), where the wrap is exposed, with three cut stones
    // on the front.
    [new THREE.TorusGeometry(0.32, 0.032, 5, 16).rotateX(Math.PI / 2).translate(0, -0.27, -0.02), stone],
    [new THREE.DodecahedronGeometry(0.04, 0).translate(-0.11, -0.27, 0.31), accent],
    [new THREE.DodecahedronGeometry(0.045, 0).translate(0, -0.26, 0.32), stone],
    [new THREE.DodecahedronGeometry(0.04, 0).translate(0.11, -0.27, 0.31), accent],
    // The charm stone at the left hip, on the wrap's outside, with its rope knot.
    [new THREE.DodecahedronGeometry(0.06, 0).translate(-0.24, -0.36, -0.3), stone],
    [new THREE.TorusGeometry(0.04, 0.011, 4, 8).rotateX(Math.PI / 2).translate(-0.24, -0.28, -0.3), cream],
  ];
}
