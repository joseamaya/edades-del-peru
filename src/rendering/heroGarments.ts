import * as THREE from 'three';
import type { HeroGarment } from '../model/defs/commanders';

export interface HeroGarmentPalette {
  accent: THREE.Color;
  cream: THREE.Color;
  dark: THREE.Color;
  stone: THREE.Color;
  wood: THREE.Color;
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
  const { accent, cream, dark, stone, wood } = palette;
  switch (garment) {
    // Ayar Cachi: the brother walled up by deceit in the Tambotoco cave (`docs/historia/campanas/tambotoco.md`).
    case 'stone':
      return [
        // A necklace of cut stones on a cord over the shoulders, outside the mantle so it reads from the
        // strategic camera. A solid stone ring read as a neck brace.
        [new THREE.TorusGeometry(0.24, 0.012, 4, 16).rotateX(Math.PI / 2).translate(0, 0.3, -0.02), dark],
        ...[-1.05, -0.52, 0, 0.52, 1.05].map((angle, i): [THREE.BufferGeometry, THREE.Color] => [
          new THREE.DodecahedronGeometry(i === 2 ? 0.05 : 0.04, 0).translate(
            Math.sin(angle) * 0.24,
            0.292,
            Math.cos(angle) * 0.24 - 0.02,
          ),
          i % 2 === 0 ? stone : accent,
        ]),
        // A stone-studded belt below the mantle hem (y −0.23), where the wrap is exposed, with three cut
        // stones on the front.
        [new THREE.TorusGeometry(0.32, 0.032, 5, 16).rotateX(Math.PI / 2).translate(0, -0.27, -0.02), stone],
        [new THREE.DodecahedronGeometry(0.04, 0).translate(-0.11, -0.27, 0.31), accent],
        [new THREE.DodecahedronGeometry(0.045, 0).translate(0, -0.26, 0.32), stone],
        [new THREE.DodecahedronGeometry(0.04, 0).translate(0.11, -0.27, 0.31), accent],
        // The charm stone at the left hip, on the wrap's outside, with its rope knot.
        [new THREE.DodecahedronGeometry(0.06, 0).translate(-0.24, -0.36, -0.3), stone],
        [new THREE.TorusGeometry(0.04, 0.011, 4, 8).rotateX(Math.PI / 2).translate(-0.24, -0.28, -0.3), cream],
      ];
    // Ayar Auca: turned to stone at the Cusco site, which took its name. A stele over one shoulder and a
    // name-stone at the chest read as a marker, not as a second collar.
    case 'stele':
      return [
        [new THREE.BoxGeometry(0.16, 0.5, 0.05).rotateZ(-0.08).translate(-0.2, 0.3, -0.34), stone],
        [new THREE.BoxGeometry(0.19, 0.05, 0.06).rotateZ(-0.08).translate(-0.2, 0.56, -0.34), accent],
        // Rope and bracket that hold the stele against the back, so it does not read as a floating slab.
        [new THREE.BoxGeometry(0.05, 0.26, 0.05).rotateX(0.55).translate(-0.12, 0.4, -0.2), cream],
        [new THREE.BoxGeometry(0.3, 0.05, 0.05).rotateZ(-0.08).translate(-0.2, 0.05, -0.32), cream],
        [new THREE.DodecahedronGeometry(0.055, 0).translate(0.19, 0.02, 0.24), stone],
        [new THREE.TorusGeometry(0.03, 0.008, 4, 8).translate(0.19, 0.09, 0.24), cream],
      ];
    // Ayar Uchu: turned to stone at Huanacaure, which became a huaca. A monolith pendant on a cord.
    case 'huaca':
      return [
        // The monolith lies on the chest and its cords lean back to the neck: hung straight down in front of
        // the chest they read as two white sticks.
        [new THREE.CylinderGeometry(0.028, 0.055, 0.22, 4).translate(0, 0.03, 0.3), stone],
        [new THREE.BoxGeometry(0.012, 0.26, 0.012).rotateZ(-0.2).rotateX(0.5).translate(-0.05, 0.25, 0.235), dark],
        [new THREE.BoxGeometry(0.012, 0.26, 0.012).rotateZ(0.2).rotateX(0.5).translate(0.05, 0.25, 0.235), dark],
        [new THREE.DodecahedronGeometry(0.035, 0).translate(0, 0.145, 0.3), accent],
        [new THREE.DodecahedronGeometry(0.045, 0).translate(0, -0.02, -0.29), stone],
      ];
    // Mama Huaco: boleadoras at the hip, one of the Andean ranged weapons in `docs/historia/combate.md`. The
    // sources do not attribute a specific weapon to her, so this is presentation, not an attested sidearm.
    case 'bolas':
      return [
        [new THREE.TorusGeometry(0.325, 0.014, 4, 16).rotateX(Math.PI / 2).translate(0, -0.26, -0.02), accent],
        [new THREE.CylinderGeometry(0.01, 0.01, 0.16, 4).rotateZ(0.5).translate(0.27, -0.32, 0.09), cream],
        [new THREE.CylinderGeometry(0.01, 0.01, 0.18, 4).rotateZ(-0.3).translate(0.31, -0.33, 0.02), cream],
        [new THREE.CylinderGeometry(0.01, 0.01, 0.15, 4).translate(0.28, -0.34, 0.14), cream],
        [new THREE.DodecahedronGeometry(0.055, 0).translate(0.37, -0.41, 0.12), stone],
        [new THREE.DodecahedronGeometry(0.055, 0).translate(0.34, -0.43, -0.05), stone],
        [new THREE.DodecahedronGeometry(0.055, 0).translate(0.29, -0.43, 0.2), stone],
      ];
    // Mama Ocllo: Garcilaso's version has her teach spinning; a spindle, its whorl and a ball of yarn.
    case 'spindle':
      return [
        [new THREE.TorusGeometry(0.32, 0.016, 4, 16).rotateX(Math.PI / 2).translate(0, -0.26, -0.02), cream],
        [new THREE.CylinderGeometry(0.016, 0.016, 0.44, 5).rotateZ(0.35).translate(-0.32, -0.3, 0.14), wood],
        [new THREE.CylinderGeometry(0.075, 0.075, 0.02, 8).rotateZ(0.35).translate(-0.38, -0.43, 0.14), stone],
        [new THREE.SphereGeometry(0.07, 7, 5).translate(-0.27, -0.22, 0.2), cream],
      ];
    // Mama Ipacura: a carrying frame over the back bundle the model-mission doc already gives her as a
    // presentation abstraction; the history only names her among the eight siblings.
    case 'basket':
      return [
        [new THREE.BoxGeometry(0.035, 0.4, 0.035).rotateX(0.25).translate(-0.14, 0.12, -0.3), wood],
        [new THREE.BoxGeometry(0.035, 0.4, 0.035).rotateX(0.25).translate(0.14, 0.12, -0.3), wood],
        [new THREE.BoxGeometry(0.34, 0.03, 0.03).translate(0, 0.31, -0.34), wood],
        [new THREE.BoxGeometry(0.34, 0.03, 0.18).translate(0, 0.02, -0.32), dark],
        [new THREE.BoxGeometry(0.36, 0.02, 0.2).translate(0, 0.08, -0.32), cream],
      ];
    default:
      return [];
  }
}
