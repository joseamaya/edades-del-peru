import * as THREE from 'three';
import type { CommanderDef } from '../model/defs/commanders';
import { HEAD_FIT, fittedCap, type HeadFit } from './workerAttire';

type Pieces = [THREE.BufferGeometry, THREE.Color][];

const HAIR = 0x221810;
const RED = 0x86332a;
const YELLOW = 0xc79a3a;
/** Garcilaso (I, 22): the Inca's braid was of many colours, a finger wide, and went four or five times round. */
const BRAID = [RED, YELLOW, 0x3a5568, 0xc9bc9c, RED];

/**
 * The skull is longer than the shared cap and centred on its bone, not 4 cm ahead of it: set on the shared fit, the
 * fringe hung clear of the forehead and covered the eyes.
 */
const DEPTH = 1.08;
const SETBACK = 0.035;

function turn(fit: HeadFit, radius: number, tube: number, y: number): THREE.BufferGeometry {
  return new THREE.TorusGeometry(radius, tube, 5, 22)
    .rotateX(Math.PI / 2)
    .scale(1, 1, DEPTH)
    .translate(0, y, fit.centreZ - SETBACK);
}

/**
 * An Inca lord's head: cropped hair, the many-coloured braid and what hangs from it. The red fringe from temple to
 * temple is the reigning Inca's alone; his kin wore a small tassel, yellow and red, over the right temple.
 */
function llautu(fit: HeadFit, insignia: CommanderDef['insignia']): Pieces {
  const [hair, rim] = fittedCap(fit, fit.crown + 0.014, fit.radius * 1.1);
  rim.dispose();
  hair
    .translate(0, 0, -fit.centreZ)
    .scale(1, 1, DEPTH / 1.1)
    .translate(0, 0, fit.centreZ - SETBACK);
  const low = fit.brow + (fit.crown - fit.brow) * 0.55;
  // Cut at the braid over the brow; it comes down only behind the ears.
  const lock = hair.getAttribute('position');
  for (let i = 0; i < lock.count; i++) {
    const front = lock.getZ(i) > fit.centreZ - SETBACK - 0.02;
    if (front) lock.setY(i, Math.max(lock.getY(i), low - 0.004));
  }
  hair.computeVertexNormals();
  // Fuller than the shared cap over the back of the crown.
  const crown = new THREE.SphereGeometry(1, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2)
    .scale(fit.radius * 1.12, fit.crown + 0.022 - low, fit.radius * 1.12 * DEPTH)
    .translate(0, low, fit.centreZ - SETBACK);
  const pieces: Pieces = [
    [hair, new THREE.Color(HAIR)],
    [crown, new THREE.Color(HAIR)],
  ];
  BRAID.forEach((hex, i) =>
    pieces.push([turn(fit, fit.radius * (1.13 - i * 0.012), 0.0085, low + i * 0.013), new THREE.Color(hex)]),
  );
  const strand = (theta: number, length: number, width: number, color: number): void => {
    const reach = fit.radius * 1.2;
    pieces.push([
      new THREE.BoxGeometry(width, length, 0.014)
        .translate(0, low - length / 2, 0)
        .rotateY(theta)
        .translate(Math.sin(theta) * reach, 0, fit.centreZ - SETBACK + Math.cos(theta) * reach * DEPTH),
      new THREE.Color(color),
    ]);
  };
  if (insignia === 'fringe') {
    for (let i = -5; i <= 5; i++) strand(i * 0.2, 0.036, 0.02, i % 2 ? RED : 0x7d2119);
  } else if (insignia === 'tassel') {
    for (let i = 0; i < 4; i++) strand(-1.02 - i * 0.13, 0.066, 0.017, i % 2 ? RED : YELLOW);
  }
  return pieces;
}

/**
 * The lord of Chimor: a turban wound of the suit's red cloth, its two ends hanging behind, and a half-moon of feathers
 * standing over it (the ceremonial suits of the Museo Chileno de Arte Precolombino).
 */
function featheredTurban(fit: HeadFit): Pieces {
  const cloth = new THREE.Color(0x7f3a2e);
  const y = fit.brow + (fit.crown - fit.brow) * 0.48;
  const pieces: Pieces = [
    [turn(fit, fit.radius * 1.14, 0.036, y), cloth],
    [turn(fit, fit.radius * 1.02, 0.034, y + 0.045), cloth.clone().multiplyScalar(1.18)],
    [
      new THREE.SphereGeometry(fit.radius * 1.02, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2)
        .scale(1, 0.75, 1.12)
        .translate(0, y + 0.045, fit.centreZ),
      cloth,
    ],
    [turn(fit, fit.radius * 1.36, 0.009, y - 0.006), new THREE.Color(YELLOW)],
  ];
  const back = fit.centreZ - fit.radius * 1.62;
  for (const side of [-1, 1]) {
    const panel = (height: number, top: number, color: THREE.Color): void => {
      pieces.push([
        new THREE.BoxGeometry(0.075, height, 0.012)
          .translate(0, top - height / 2, 0)
          .rotateX(0.1)
          .translate(side * 0.05, y, back),
        color,
      ]);
    };
    panel(0.2, 0, cloth);
    panel(0.05, -0.2, new THREE.Color(0xc9bc9c));
  }
  const vanes = 13;
  for (let i = 0; i < vanes; i++) {
    const lean = (i / (vanes - 1) - 0.5) * Math.PI * 0.94;
    const feather = (length: number, width: number, depth: number, color: number): void => {
      pieces.push([
        new THREE.ConeGeometry(width, length, 4)
          .rotateX(Math.PI)
          .scale(1, 1, 0.3)
          .translate(0, 0.07 + length / 2, depth)
          .rotateZ(-lean)
          .translate(0, y + 0.03, fit.centreZ + fit.radius * 1.3),
        new THREE.Color(color),
      ]);
    };
    feather(0.17, 0.026, 0, i % 2 ? YELLOW : 0xc9bc9c);
    feather(0.075, 0.022, 0.008, RED);
  }
  return pieces;
}

/** What a lord wears on the head over the dress of his rank; null keeps the figure's own band. */
export function nobleHeadPieces(commander: CommanderDef, chimu: boolean): Pieces | null {
  if (chimu) return featheredTurban(HEAD_FIT.m);
  if (commander.gender === 'female') return null;
  return llautu(HEAD_FIT.m, commander.insignia);
}
