import * as THREE from 'three';
import type { DressLook } from '../model/defs/preincaDress';
import { latheProfile, mergeColoredGeometry } from './rigAttire';

type Pieces = [THREE.BufferGeometry, THREE.Color][];

/** The measured skull (`HEAD_FIT` in `workerAttire.ts`), in head-local space. */
interface Skull {
  crown: number;
  brow: number;
  radius: number;
  centreZ: number;
}

/** A shell over the hair, from the hairline to the crown. */
function wrap(skull: Skull, radius: number, crown: number, from = 0.1): THREE.BufferGeometry {
  const span = crown - skull.brow;
  const profile: [number, number][] = [
    [radius, skull.brow + span * from],
    [radius * 1.02, skull.brow + span * 0.35],
    [radius * 0.93, skull.brow + span * 0.62],
    [radius * 0.66, skull.brow + span * 0.86],
    [radius * 0.3, skull.brow + span * 0.97],
    [0, crown],
  ];
  return latheProfile(profile, 16).scale(1, 1, 1.14).translate(0, 0, skull.centreZ);
}

function ring(skull: Skull, radius: number, tube: number, y: number, segments = 18): THREE.BufferGeometry {
  return new THREE.TorusGeometry(radius, tube, 5, segments)
    .rotateX(Math.PI / 2)
    .scale(1, 1, 1.14)
    .translate(0, y, skull.centreZ);
}

/** Moche: a cloth over the hair, tied round the brow, that falls over the nape. */
function headcloth(skull: Skull, look: DressLook): Pieces {
  // Deeper than the shared cap: with the hair put away, the back of the skull came through it.
  const deep = (piece: THREE.BufferGeometry): THREE.BufferGeometry =>
    piece
      .translate(0, 0, -skull.centreZ)
      .scale(1, 1, 1.2)
      .translate(0, 0, skull.centreZ - 0.014);
  const cloth = new THREE.Color(look.cloth ?? 0xc4b38f);
  const edge = new THREE.Color(look.band);
  const y = skull.brow + (skull.crown - skull.brow) * 0.3;
  const drop = 0.15;
  // Open over the face: the cloth hangs from ear to ear behind the head.
  const nape = new THREE.CylinderGeometry(skull.radius * 1.14, skull.radius * 1.34, drop, 12, 2, true, 1.9, 2.48)
    .scale(1, 1, 1.14)
    .translate(0, y - drop / 2, skull.centreZ);
  return [
    [deep(wrap(skull, skull.radius * 1.17, skull.crown + 0.02, 0.12)), cloth],
    [deep(nape), cloth.clone().multiplyScalar(0.86)],
    [deep(ring(skull, skull.radius * 1.17, 0.019, y)), edge],
    [new THREE.SphereGeometry(0.03, 7, 5).translate(0, y, skull.centreZ - skull.radius * 1.54), edge],
  ];
}

/** Caral: bundles of twisted fibre wound round the head, their tied ends standing at the front. */
function fibreHeaddress(skull: Skull): Pieces {
  const pale = new THREE.Color(0xb39c70);
  const dark = new THREE.Color(0x7a6040);
  const y = skull.brow + (skull.crown - skull.brow) * 0.55;
  const pieces: Pieces = [];
  const bundles = 14;
  for (let i = 0; i < bundles; i++) {
    const theta = (i / bundles) * Math.PI * 2;
    // Each bundle leans over the next, as a twisted cord does.
    const bundle = new THREE.CylinderGeometry(0.029, 0.029, 0.09, 6)
      .rotateX(Math.PI / 2)
      .rotateX(0.75)
      .translate(skull.radius * 1.16, 0, 0)
      .rotateY(theta)
      .scale(1, 1, 1.14)
      .translate(0, y, skull.centreZ);
    pieces.push([bundle, i % 2 ? dark : pale]);
  }
  for (let i = -1; i <= 1; i++) {
    pieces.push([
      new THREE.CylinderGeometry(0.029, 0.014, 0.19 - Math.abs(i) * 0.03, 6)
        .translate(0, 0.085, 0)
        .rotateZ(-i * 0.26)
        .translate(i * 0.032, y + 0.01, skull.centreZ + skull.radius * 1.14),
      i % 2 ? dark : pale,
    ]);
  }
  return pieces;
}

/** Chavín's processional figures: a band with an ornament standing over the forehead. */
function foreheadBand(skull: Skull, look: DressLook): Pieces {
  const y = skull.brow + (skull.crown - skull.brow) * 0.5;
  const front = skull.centreZ + skull.radius * 1.22;
  return [
    [ring(skull, skull.radius * 1.1, 0.021, y), new THREE.Color(look.band)],
    [new THREE.BoxGeometry(0.075, 0.1, 0.018).translate(0, y + 0.035, front), new THREE.Color(0xded2b8)],
    [new THREE.BoxGeometry(0.036, 0.05, 0.022).translate(0, y + 0.035, front + 0.002), new THREE.Color(look.band)],
  ];
}

/** Wari: a square pile hat, a point at each corner and small lozenge-like blocks of colour on its faces. */
function fourCorneredHat(skull: Skull): Pieces {
  const red = new THREE.Color(0x8e3a30);
  const colours = [0xb98f4c, 0x3c4f6e, 0xc4b38f].map((hex) => new THREE.Color(hex));
  const low = skull.brow + (skull.crown - skull.brow) * 0.42;
  const high = skull.crown + 0.05;
  const half = skull.radius * 1.16;
  const height = high - low;
  const pieces: Pieces = [
    [new THREE.BoxGeometry(half * 2, height, half * 2.2).translate(0, (low + high) / 2, skull.centreZ), red],
  ];
  const cell = (half * 2) / 3;
  for (let side = 0; side < 4; side++) {
    const depth = side % 2 ? half : half * 1.1;
    for (let c = 0; c < 3; c++) {
      for (let r = 0; r < 2; r++) {
        if ((c + r) % 2) continue;
        pieces.push([
          new THREE.PlaneGeometry(cell * 0.92, height * 0.46)
            .translate((c - 1) * cell, low + height * (0.25 + r * 0.5), depth + 0.003)
            .rotateY((side * Math.PI) / 2)
            .translate(0, 0, skull.centreZ),
          colours[(c + r + side) % 3],
        ]);
      }
    }
  }
  // The top shows most from above: a cross of the same colours.
  for (const [w, d, c] of [
    [half * 1.7, half * 0.5, 0],
    [half * 0.5, half * 1.8, 1],
  ] as const) {
    pieces.push([
      new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(0, high + 0.003 + c * 0.002, skull.centreZ),
      colours[c],
    ]);
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      pieces.push([
        new THREE.ConeGeometry(0.046, 0.1, 4)
          .rotateY(Math.PI / 4)
          .translate(sx * (half - 0.024), high + 0.046, skull.centreZ + sz * (half * 1.1 - 0.024)),
        colours[sx === sz ? 0 : 2],
      ]);
    }
  }
  return pieces;
}

/**
 * The coast's allies of the Inca: a thick cotton roll wound twice round the head, one end hanging behind the ear.
 * Cieza (LXI-LXII, LXX) says each valley was known by its headdress, not what it looked like: this one is the game's.
 */
export function woundHeadcloth(skull: Skull, color: number, edge: number): Pieces {
  const cloth = new THREE.Color(color);
  const y = skull.brow + (skull.crown - skull.brow) * 0.42;
  return [
    [ring(skull, skull.radius * 1.16, 0.04, y), cloth],
    [ring(skull, skull.radius * 1.08, 0.036, y + 0.05).rotateZ(0.06), cloth.clone().multiplyScalar(1.12)],
    [
      new THREE.BoxGeometry(0.055, 0.19, 0.014)
        .rotateX(0.12)
        .translate(skull.radius * 0.75, y - 0.1, skull.centreZ - skull.radius * 1.12),
      cloth.clone().multiplyScalar(0.9),
    ],
    [
      new THREE.BoxGeometry(0.057, 0.03, 0.017)
        .rotateX(0.12)
        .translate(skull.radius * 0.75, y - 0.185, skull.centreZ - skull.radius * 1.13),
      new THREE.Color(edge),
    ],
  ];
}

/** The forest peoples of Antisuyu: a woven band with macaw feathers standing round the front (Guaman Poma's drawing). */
export function featheredBand(skull: Skull, color: number): Pieces {
  const y = skull.brow + (skull.crown - skull.brow) * 0.5;
  const feathers = [color, 0xc79a34, color, 0x3c5f7a].map((hex) => new THREE.Color(hex));
  const pieces: Pieces = [[ring(skull, skull.radius * 1.12, 0.02, y), new THREE.Color(0xcdb88e)]];
  for (let i = -4; i <= 4; i++) {
    const theta = i * 0.3;
    const plume = new THREE.ConeGeometry(0.022, 0.19 - Math.abs(i) * 0.012, 4)
      .scale(1, 1, 0.4)
      .translate(0, 0.09, 0)
      .rotateX(0.22)
      .translate(0, 0, skull.radius * 1.14)
      .rotateY(theta)
      .translate(0, y, skull.centreZ);
    pieces.push([plume, feathers[(i + 4) % 4]!]);
  }
  return pieces;
}

/** Inca: a bowl of wood down to the eyes over a thick lining of cotton (Xerez). Its outline is the game's. */
function woodHelmet(skull: Skull): Pieces {
  const wood = new THREE.Color(0x6e4c30);
  const y = skull.brow + (skull.crown - skull.brow) * 0.14;
  return [
    [wrap(skull, skull.radius * 1.24, skull.crown + 0.045, 0.1), wood],
    [ring(skull, skull.radius * 1.24, 0.014, y), wood.clone().multiplyScalar(0.72)],
    [ring(skull, skull.radius * 1.13, 0.02, y - 0.018), new THREE.Color(0xc6b998)],
  ];
}

/**
 * Chanca of Andahuaylas: long hair in fine braids, and woollen cords wound round the head whose ends hang below the
 * chin (Cieza, I, ch. XC; Cobo, XII, 24).
 */
function woundCords(skull: Skull, look: DressLook): Pieces {
  const wool = new THREE.Color(look.band);
  const dark = wool.clone().multiplyScalar(0.74);
  const hair = new THREE.Color(0x1d1713);
  const y = skull.brow + (skull.crown - skull.brow) * 0.42;
  const pieces: Pieces = [0, 1, 2].map((turn) => [
    ring(skull, skull.radius * (1.17 - turn * 0.02), 0.013, y + turn * 0.021, 16),
    turn % 2 ? dark : wool,
  ]);
  /** A cord or braid hanging `drop` from the ring at an angle from the front. */
  const hang = (theta: number, drop: number, thick: number, lean: number, color: THREE.Color): void => {
    const r = skull.radius * 1.15;
    pieces.push([
      new THREE.CylinderGeometry(thick, thick * 0.8, drop, 5, 1)
        .translate(0, -drop / 2, 0)
        .rotateX(-lean)
        .translate(0, y, r)
        .rotateY(theta)
        .scale(1, 1, 1.14)
        .translate(0, 0, skull.centreZ),
      color,
    ]);
  };
  for (const side of [-1, 1]) {
    hang(side * 1.12, 0.27, 0.011, 0.05, wool);
    hang(side * 1.3, 0.24, 0.011, 0.05, dark);
    for (let i = 0; i < 4; i++) hang(side * (1.75 + i * 0.36), 0.3 - i * 0.012, 0.014, 0.16, hair);
  }
  return pieces;
}

/** The look's headwear in head-local space; null keeps the woven band. */
export function headwearPieces(skull: Skull, look: DressLook): Pieces | null {
  if (look.head === 'headcloth') return headcloth(skull, look);
  if (look.head === 'fibre') return fibreHeaddress(skull);
  if (look.head === 'forehead') return foreheadBand(skull, look);
  if (look.head === 'corners') return fourCorneredHat(skull);
  if (look.head === 'wood_helmet') return woodHelmet(skull);
  if (look.head === 'cords') return woundCords(skull, look);
  if (look.head === 'cropped' || look.head === 'bare') return [];
  return null;
}

/** Whether the hair is out of sight under the headwear. */
export function coversHair(look: DressLook): boolean {
  return look.head === 'headcloth' || look.head === 'wood_helmet' || look.head === 'cropped';
}

/** Two discs at the ears, bone or shell: no metal is claimed for these. */
export function earDiscs(color: number, at: { x: number; y: number; z: number }): Pieces {
  const disc = new THREE.Color(color);
  return [-1, 1].map((side) => [
    new THREE.CylinderGeometry(0.034, 0.034, 0.03, 10)
      .rotateZ(Math.PI / 2)
      .translate(side * (at.x + 0.018), at.y - 0.012, at.z),
    disc,
  ]);
}

/** A string of beads lying on the chest: `reach` gives the chest's outline at an angle from the front. */
export function necklacePieces(
  colors: readonly [number, number],
  y: number,
  reach: (theta: number) => readonly [number, number],
): Pieces {
  const pair = colors.map((hex) => new THREE.Color(hex));
  const beads = 15;
  return Array.from({ length: beads }, (_, i) => {
    const t = (i / (beads - 1)) * 2 - 1;
    const [x, z] = reach(t * Math.PI * 0.42);
    // The string hangs lowest at the breastbone.
    return [new THREE.SphereGeometry(0.0175, 6, 4).translate(x, y - 0.075 * (1 - t * t), z), pair[i % 2]] as [
      THREE.BufferGeometry,
      THREE.Color,
    ];
  });
}

/** A Strombus shell trumpet for the hand: the spire at the mouthpiece end, the flared lip at the other. */
let trumpet: THREE.BufferGeometry | null = null;
let trumpetMaterial: THREE.MeshStandardMaterial | null = null;
function shellTrumpet(): THREE.Mesh | null {
  trumpet ??= mergeColoredGeometry([
    [new THREE.ConeGeometry(0.075, 0.17, 9).translate(0, 0.1, 0), new THREE.Color(0xc4ab88)],
    [new THREE.SphereGeometry(0.08, 9, 7).scale(1, 1.05, 0.9), new THREE.Color(0xb89a76)],
    [new THREE.ConeGeometry(0.06, 0.13, 7).rotateX(Math.PI).translate(0.02, -0.11, 0), new THREE.Color(0xb89a76)],
    [
      new THREE.SphereGeometry(0.075, 8, 6).scale(0.45, 1.35, 0.85).translate(0.07, -0.02, 0.02),
      new THREE.Color(0xb0745a),
    ],
  ]);
  if (!trumpet) return null;
  trumpetMaterial ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
  const mesh = new THREE.Mesh(trumpet, trumpetMaterial);
  mesh.name = 'attire_shell_trumpet';
  return mesh;
}

/** Put the conch in a figure's right hand, in front of the fist where the mantle does not hide it. */
export function holdShellTrumpet(root: THREE.Object3D): void {
  const shell = shellTrumpet();
  const hand = root.getObjectByName('hand_r');
  if (!shell || !hand) return;
  root.updateWorldMatrix(true, true);
  shell.scale.setScalar(1.25);
  shell.rotation.set(0.5, 0, 0.35);
  shell.position.copy(root.worldToLocal(hand.getWorldPosition(new THREE.Vector3())));
  shell.position.add(new THREE.Vector3(-0.05, -0.05, 0.1));
  root.add(shell);
  hand.attach(shell);
}
