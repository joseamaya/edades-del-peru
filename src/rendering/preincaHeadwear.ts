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

/** One cell of a ribbed cap: a colour for its column and row, both counted from 0 (front of the head, rim up). */
type CapPattern = (column: number, row: number) => THREE.Color;

/**
 * A cap whose surface runs in ribs from the rim to the crown, as canes bound with wool or braids lying on the skull
 * do. Every cell takes one flat colour, so a woven design is drawn by the cells themselves and needs no texture.
 */
function ribbedCap(
  skull: Skull,
  outline: readonly (readonly [radius: number, y: number])[],
  columns: number,
  relief: number,
  pattern: CapPattern,
): Pieces {
  const cells = new Map<THREE.Color, number[]>();
  const point = (column: number, row: number, raised: number): [number, number, number] => {
    const [radius, y] = outline[row]!;
    const theta = (column / columns) * Math.PI * 2;
    const r = radius * (1 + raised);
    return [Math.sin(theta) * r, y, skull.centreZ - 0.012 + Math.cos(theta) * r * 1.2];
  };
  for (let row = 0; row < outline.length - 1; row++) {
    for (let column = 0; column < columns; column++) {
      const color = pattern(column, row);
      let out = cells.get(color);
      if (!out) cells.set(color, (out = []));
      // A ridge down the middle of each rib, a groove on both sides.
      for (const [from, to, a, b] of [
        [column, column + 0.5, 0, relief],
        [column + 0.5, column + 1, relief, 0],
      ] as const) {
        const [p, q, r, s] = [point(from, row, a), point(to, row, b), point(to, row + 1, b), point(from, row + 1, a)];
        out.push(...p, ...q, ...r, ...p, ...r, ...s);
      }
    }
  }
  return [...cells].map(([color, positions]) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
    geometry.computeVertexNormals();
    return [geometry, color];
  });
}

/** How far the back of the helmet comes down below its front. */
const NAPE = 0.07;
const HAIR = new THREE.Color(0x1d1713);
const HAIR_SHEEN = new THREE.Color(0x3a2d24);
const SKIP = new THREE.Color();

/** The hooked fret of the Berlin helmet, one side of the head wide, from the crown down. */
const FRET = [
  '..........',
  '.########.',
  '.#......#.',
  '.#.###..#.',
  '.#.#....#.',
  '.#.######.',
  '.#........',
  '..........',
];

/**
 * Inca: a helmet of canes bound close together with wool, its fret in the natural brown and white of the fibre and a
 * fringed band at each side (Ethnologisches Museum Berlin, V A 42023, Pachacámac, Inca 1450-1550). Pedro Pizarro has
 * them of cane so tightly woven that no stone harmed the head. The disc on the brow and the plumes behind are those of
 * the soldier in Guaman Poma's drawing on p. 153.
 */
function caneHelmet(head: Skull): Pieces {
  // The skull as modelled is centred on its bone: the shared fit stands 4 cm ahead of it, which left the back of the
  // helmet clear of the head like a loose bowl.
  const skull: Skull = { ...head, centreZ: 0.014, radius: 0.094 };
  const brown = new THREE.Color(0x4a3426);
  const white = new THREE.Color(0xcfc2a2);
  const red = new THREE.Color(0x8a3528);
  const low = skull.brow + (skull.crown - skull.brow) * 0.17;
  const high = skull.crown + 0.06;
  const rows = FRET.length;
  /** The rim comes down behind to the nape: every height below the crown sinks with it, brow untouched. */
  const sink = (geometry: THREE.BufferGeometry): THREE.BufferGeometry => {
    const at = geometry.getAttribute('position');
    for (let i = 0; i < at.count; i++) {
      const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i) - skull.centreZ];
      const back = 0.5 - (0.5 * z) / (Math.hypot(x, z) || 1);
      at.setY(i, y - NAPE * back * back * Math.max(0, Math.min(1, (high - y) / (high - low))));
    }
    geometry.computeVertexNormals();
    return geometry;
  };
  // Steep sides that draw in to a narrow flat top: the outline of the piece, not a half sphere.
  const outline = Array.from({ length: rows + 1 }, (_, i): [number, number] => {
    const t = i / rows;
    return [skull.radius * (1.24 - 0.3 * t - 0.62 * t ** 3), low + (high - low) * t ** 0.92];
  });
  const width = FRET[0]!.length;
  const pieces = ribbedCap(skull, outline, width * 4, 0.035, (column, row) =>
    FRET[rows - 1 - row]![(column + width / 2) % width] === '#' ? white : brown,
  );
  for (const [cap] of pieces) sink(cap);
  // His own hair, cropped at the nape, shows under the rim behind the ears.
  const nape = [0, 0.5, 1].map((t): [number, number] => [skull.radius * (0.94 + 0.12 * t), low - 0.055 + 0.075 * t]);
  for (const [hair, tone] of ribbedCap(skull, nape, 28, 0.04, (column) =>
    column < 8 || column >= 20 ? SKIP : column % 2 ? HAIR_SHEEN : HAIR,
  ))
    if (tone === SKIP) hair.dispose();
    else pieces.push([sink(hair), tone]);
  const top = outline[rows]!;
  pieces.push([
    new THREE.CircleGeometry(top[0], 12)
      .rotateX(-Math.PI / 2)
      .scale(1, 1, 1.2)
      .translate(0, top[1], skull.centreZ - 0.012),
    brown,
  ]);
  pieces.push([sink(ring(skull, skull.radius * 1.24, 0.007, low, 24)), red]);
  for (const side of [-1, 1]) {
    // The band lies on the cheek before the ear, drawn in with it to the jaw, and ends in a fringe of loose yarn.
    const hang = (geometry: THREE.BufferGeometry, down: number, z: number): THREE.BufferGeometry =>
      geometry
        .translate(0, -down, z)
        .rotateZ(-side * 0.26)
        .translate(side * skull.radius * 1.16, low - 0.005, 0.03);
    pieces.push([hang(new THREE.BoxGeometry(0.01, 0.115, 0.036), 0.055, 0), brown]);
    pieces.push([hang(new THREE.BoxGeometry(0.013, 0.1, 0.008), 0.052, 0), white]);
    for (let i = -1; i <= 1; i++)
      pieces.push([
        hang(new THREE.ConeGeometry(0.008, 0.05, 4).rotateX(Math.PI + i * 0.12), 0.132, i * 0.012),
        i ? brown : red,
      ]);
  }
  pieces.push([
    new THREE.CylinderGeometry(0.026, 0.026, 0.01, 12)
      .rotateX(Math.PI / 2 - 0.12)
      .translate(0, low + 0.045, skull.centreZ + skull.radius * 1.42),
    new THREE.Color(0xa8803c),
  ]);
  // Three plumes with a blade to them, broad past the middle and bent back at the tip.
  for (let i = -1; i <= 1; i++) {
    const length = 0.2 - Math.abs(i) * 0.03;
    const plume = new THREE.PlaneGeometry(1, length, 2, 5).translate(0, length / 2, 0);
    const at = plume.getAttribute('position');
    for (let v = 0; v < at.count; v++) {
      const t = at.getY(v) / length;
      const half = 0.024 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.86)) ** 0.7;
      // The quill stands a little proud of the vane, and the tip leans back.
      at.setXYZ(v, at.getX(v) * 2 * half, at.getY(v), (at.getX(v) === 0 ? 0.005 : 0) - 0.05 * t * t);
    }
    plume.computeVertexNormals();
    plume
      .rotateX(-0.35)
      .rotateZ(-i * 0.3)
      .translate(i * 0.022, high - 0.055, skull.centreZ - skull.radius * 0.8);
    pieces.push([plume, i ? white : red]);
  }
  return pieces;
}

/**
 * Chanca of Andahuaylas: long hair in fine braids, and woollen cords wound round the head whose ends hang below the
 * chin (Cieza, I, ch. XC; Cobo, XII, 24).
 */
function woundCords(head: Skull, look: DressLook): Pieces {
  // On the skull itself, like the helmet: four centimetres ahead of it, the cords fell over the eyes.
  const skull: Skull = { ...head, centreZ: 0.016 };
  const wool = new THREE.Color(look.band);
  const dark = wool.clone().multiplyScalar(0.62);
  const hair = new THREE.Color(0x1d1713);
  const sheen = new THREE.Color(0x3a2d24);
  const span = skull.crown - skull.brow;
  const y = skull.brow + span * 0.52;
  // The hair itself: braids drawn back from the crown, close to the skull.
  const outline = [0, 0.3, 0.55, 0.78, 0.93, 1].map((t): [number, number] => [
    skull.radius * 1.15 * Math.sqrt(Math.max(0, 1 - t ** 3.4)),
    skull.brow + span * (0.3 + t * 0.78),
  ]);
  const pieces = ribbedCap(skull, outline, 30, 0.05, (column) => (column % 2 ? sheen : hair));
  // Many thin turns, each lying a little askew on the last, not one thick hoop.
  for (let turn = 0; turn < 5; turn++) {
    pieces.push([
      new THREE.TorusGeometry(skull.radius * 1.21, 0.0075, 4, 22)
        .rotateX(Math.PI / 2)
        .rotateZ((turn % 2 ? 1 : -1) * 0.05)
        .scale(1, 1, 1.2)
        .translate(0, y - 0.024 + turn * 0.012, skull.centreZ - 0.012),
      turn % 2 ? dark : wool,
    ]);
  }
  /** A cord or braid hanging `drop` from the ring at an angle from the front. */
  const hang = (theta: number, drop: number, thick: number, lean: number, color: THREE.Color): void => {
    pieces.push([
      new THREE.CylinderGeometry(thick, thick * 0.7, drop, 5, 1)
        .translate(0, -drop / 2, 0)
        .rotateX(-lean)
        .translate(0, y - 0.01, skull.radius * 1.16)
        .rotateY(theta)
        .scale(1, 1, 1.2)
        .translate(0, 0, skull.centreZ - 0.012),
      color,
    ]);
  };
  for (const side of [-1, 1]) {
    // The cords fall beside the jaw, clear of the face, and end in a tassel.
    hang(side * 1.42, 0.25, 0.007, 0.02, wool);
    hang(side * 1.54, 0.22, 0.007, 0.02, dark);
    for (let i = 0; i < 6; i++)
      hang(side * (1.72 + i * 0.25), 0.29 + (i % 2) * 0.025, 0.0105, 0.04, i % 2 ? sheen : hair);
  }
  return pieces;
}

/** One end of the turban, five cells wide, from the head down: the lozenges of the piece in the Met. */
const TURBAN_END = ['#####', '..#..', '.#.#.', '#.#.#', '.#.#.', '..#..', '.#.#.', '#.#.#', '.#.#.', '..#..', '#####'];

/**
 * Chimú: a strip of cotton several metres long wound round the head, dark and pale threads flecking the cloth, its
 * ends woven with lozenges and fringed in red (Metropolitan Museum, 1979.206.596, 12th-15th century; 4.57 m by 16.5 cm).
 * How it was wound is not recorded: the crossing turns are the game's. The half-moon edged with beads is the one on
 * the silver warrior of the same museum (1978.412.162).
 */
function chimuTurban(skull: Skull, look: DressLook): Pieces {
  const cloth = new THREE.Color(look.cloth ?? 0xb7a27c);
  const pale = cloth.clone().lerp(new THREE.Color(0xe0d4b6), 0.16);
  const deep = cloth.clone().multiplyScalar(0.62);
  const pieces: Pieces = [];
  const span = skull.crown - skull.brow;
  const back = skull.centreZ - 0.014;
  const cells = new Map<THREE.Color, number[]>();
  const quad = (color: THREE.Color, p: number[], q: number[], r: number[], s: number[]): void => {
    let out = cells.get(color);
    if (!out) cells.set(color, (out = []));
    out.push(...p, ...q, ...r, ...p, ...r, ...s);
  };
  // Each turn is a flat band that bulges a little and lies askew on the last, so its edge shows over the one below.
  const COLUMNS = 60;
  const turn = (radius: number, y: number, width: number, lean: number, roll: number): void => {
    const section = [
      [0.985, 0],
      [1.035, 0.28],
      [1.03, 0.7],
      [0.955, 1],
    ] as const;
    const at = (column: number, row: number): number[] => {
      const theta = (column / COLUMNS) * Math.PI * 2;
      const [bulge, up] = section[row]!;
      const slack = 1 + 0.012 * Math.sin(theta * 3 + roll * 5);
      const r = radius * bulge * slack;
      const tilt = lean * Math.sin(theta) + roll * Math.cos(theta);
      return [Math.sin(theta) * r, y + up * width + tilt * radius, back + Math.cos(theta) * r * 1.2];
    };
    // The fold a turn makes over the one below is in shade; the rest is one cloth, only lightly flecked.
    for (let row = 0; row < section.length - 1; row++)
      for (let column = 0; column < COLUMNS; column++) {
        const color = row === 0 ? deep : (column * 5 + row * 3) % 7 === 0 ? pale : cloth;
        quad(color, at(column, row), at(column + 1, row), at(column + 1, row + 1), at(column, row + 1));
      }
  };
  const low = skull.brow + span * 0.2;
  turn(skull.radius * 1.24, low, 0.058, 0.09, 0.05);
  turn(skull.radius * 1.2, low + 0.034, 0.056, -0.13, 0.03);
  turn(skull.radius * 1.1, low + 0.068, 0.054, 0.12, -0.05);
  turn(skull.radius * 0.93, low + 0.1, 0.05, -0.1, -0.02);
  // The crown shows between the turns, drawn in to a flat top.
  pieces.push([
    latheProfile(
      [
        [skull.radius * 1.12, low + 0.02],
        [skull.radius * 1.04, low + 0.1],
        [skull.radius * 0.78, skull.crown + 0.012],
        [skull.radius * 0.4, skull.crown + 0.03],
        [0, skull.crown + 0.026],
      ],
      16,
    )
      .scale(1, 1, 1.2)
      .translate(0, 0, back),
    deep,
  ]);
  const rear = back - skull.radius * 1.42;
  const figure = look.turbanEnds === undefined ? null : new THREE.Color(look.turbanEnds);
  const red = new THREE.Color(0x8f3036);
  const cream = new THREE.Color(0xcfc2a2);
  for (const side of [-1, 1]) {
    const cell = 0.0125;
    const rows = figure ? TURBAN_END.length : 5;
    const long = rows * 0.0165;
    // Falls from under the first turn and swings a little outwards.
    const at = (column: number, down: number): number[] => {
      const x = (column - 2.5) * cell;
      return [side * (0.04 + down * 0.1) + x, low + 0.03 - down, rear - 0.05 * down - 0.004 * Math.cos(column * 1.3)];
    };
    for (let row = 0; row < rows; row++)
      for (let column = 0; column < 5; column++) {
        const [top, bottom] = [row * 0.0165, (row + 1) * 0.0165];
        const color = figure ? (TURBAN_END[row]![column] === '#' ? figure : cream) : row === rows - 1 ? deep : cloth;
        quad(color, at(column, top), at(column + 1, top), at(column + 1, bottom), at(column, bottom));
      }
    if (!figure) continue;
    for (let i = 0; i < 5; i++) {
      const [x, y, z] = at(i + 0.5, long) as [number, number, number];
      const yarn = 0.05 + ((i * 7) % 3) * 0.006;
      pieces.push([new THREE.ConeGeometry(0.0062, yarn, 4).rotateX(Math.PI).translate(x, y - yarn / 2, z), red]);
    }
  }
  for (const [color, positions] of cells) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
    geometry.computeVertexNormals();
    pieces.push([geometry, color]);
  }
  if (look.halfMoon) {
    const metal = new THREE.Color(0xa8803c);
    const radius = skull.radius * 0.98;
    const front = back + skull.radius * 1.5;
    const stand = (geometry: THREE.BufferGeometry): THREE.BufferGeometry =>
      geometry.rotateX(-0.14).translate(0, low + 0.045, front);
    pieces.push([
      stand(
        new THREE.CylinderGeometry(radius, radius, 0.008, 18, 1, false, 0, Math.PI)
          .rotateX(Math.PI / 2)
          .rotateZ(Math.PI / 2),
      ),
      metal,
    ]);
    pieces.push([stand(new THREE.TorusGeometry(radius, 0.006, 4, 18, Math.PI)), metal.clone().multiplyScalar(0.7)]);
    for (let i = 0; i <= 10; i++) {
      const theta = (i / 10) * Math.PI;
      const bead = new THREE.SphereGeometry(0.0085, 6, 4).translate(
        Math.cos(theta) * radius * 0.82,
        Math.sin(theta) * radius * 0.82 + 0.004,
        0.006,
      );
      pieces.push([stand(bead), metal.clone().lerp(new THREE.Color(0xffe2a0), 0.35)]);
    }
  }
  return pieces;
}

/** The look's headwear in head-local space; null keeps the woven band. */
export function headwearPieces(skull: Skull, look: DressLook): Pieces | null {
  if (look.head === 'headcloth') return headcloth(skull, look);
  if (look.head === 'turban') return chimuTurban(skull, look);
  if (look.head === 'fibre') return fibreHeaddress(skull);
  if (look.head === 'forehead') return foreheadBand(skull, look);
  if (look.head === 'corners') return fourCorneredHat(skull);
  if (look.head === 'cane_helmet') return caneHelmet(skull);
  if (look.head === 'cords') return woundCords(skull, look);
  if (look.head === 'cropped' || look.head === 'bare') return [];
  return null;
}

/** Whether the hair is out of sight under the headwear. */
export function coversHair(look: DressLook): boolean {
  return ['headcloth', 'turban', 'cane_helmet', 'cords', 'cropped'].includes(look.head ?? '');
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
