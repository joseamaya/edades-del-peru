import * as THREE from 'three';
import type { RigClipState, RigVariant } from '../model/defs/modelAssets';
import type { RigInstance } from './RigInstance';
import type { RigVariantHandle } from './rigVariants';
import { usutaPieces } from './usuta';
import {
  HERO_HIDDEN_PARTS,
  HERO_WEAPON_PARTS,
  bodyOnlyShadows,
  boneToRoot,
  createRigAttireTools,
  extrudedPlate,
  latheProfile,
  mergeColoredGeometry,
  mergePieces,
} from './rigAttire';
import { consolidateRig } from './modelConsolidation';
import {
  OUTLINE_BINS,
  bodySection,
  ellipticalShell,
  sectionReach,
  type BodySection,
  type ShellRow,
} from './bodySection';
import { createWorkerLoad, workerLoadFor, type WorkerLoadHandle, type WorkerLoadLook } from './workerLoads';
import { paintBodyUnderGarments, type BodyPaintHandle } from './bodyPaint';
import { applyGarmentPattern } from './garmentPatterns';
import {
  NATURAL_WEAVE,
  applyNaturalCloth,
  fillSash,
  loinclothFrom,
  type ClothPart,
  type ClothPattern,
} from './naturalCloth';
import { applyPaintedCloth, designGround } from './paintedCloth';
import { isNaturalLook } from './naturalLook';
import { coversHair, earDiscs, featheredBand, headwearPieces, woundHeadcloth, necklacePieces } from './preincaHeadwear';
import { incaLooks } from '../model/defs/incaDress';
import { preincaLooks, type DressLook } from '../model/defs/preincaDress';
import {
  ANDEAN_SPECS,
  andeanCultureForVariant,
  andeanPalette,
  andeanRoleForVariant,
  type AndeanCulture,
  type AndeanRole,
} from '../model/defs/andeanCharacters';

export interface CaralWorkerHandle extends RigVariantHandle {
  setCarrying(carrying: boolean, color?: number, resource?: string): void;
}

/**
 * Native Peruvian cotton grows in its own colours, from white through cream and fawn to light brown, and
 * Caral's cotton was used undyed (`docs/historia/civilizaciones/caral.md`). Each Caral worker's tunic and
 * skirt/wrap take one of these shades over the weave, so a crowd is not one uniform white. The shades are a
 * plausible abstraction; no Caral garment colour is documented.
 */
export const CARAL_COTTON_SHADES = [0xffffff, 0xf2e4c6, 0xdcc49c, 0xc4a585] as const;
let caralShadeCounter = 0;
/**
 * A villager's undyed cloth (`villager` role): the natural greys, browns and creams of camelid wool and cotton,
 * not the culture's dyed colours the player's workers wear.
 */
export const VILLAGER_UNDYED_SHADES = [0xeee2c8, 0xcdb894, 0xa88a66, 0x8f8a80] as const;
let villagerShadeCounter = 0;
/** Cycles each people and role through its looks as figures are dressed (presentation only). */
const lookCounters = new Map<string, number>();

/** A dye of the shared palettes, greyer, as natural light brings out colour. */
function naturalDye(color: number): number {
  const hsl = { h: 0, s: 0, l: 0 };
  const dye = new THREE.Color(color);
  dye.getHSL(hsl);
  return dye.setHSL(hsl.h, hsl.s * 0.72, hsl.l * 0.94).getHex();
}

/** Hand tool by the kind of node being worked. Presentation only. */
export type WorkerToolKind = 'stick' | 'axe' | 'maul';

/**
 * Felling swings a hafted stone axe, quarrying a hafted hammerstone; fields, gardens and everything else
 * keep the digging stick. A fisher holds the net instead (see `syncTool`).
 */
export function workerToolFor(gatherKind: string | null): WorkerToolKind {
  if (gatherKind === 'tree') return 'axe';
  if (gatherKind === 'well' || gatherKind === 'mine') return 'maul';
  return 'stick';
}

/**
 * A flat trapezoid plate centred on the origin and facing ±Z. The Moche back armour is a trapezoidal
 * backflap in the documented warrior set (`docs/historia/atuendos.md` §2, Museo Larco).
 */
function trapezoidPlate(
  topWidth: number,
  bottomWidth: number,
  height: number,
  thickness: number,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const half = height / 2;
  shape.moveTo(-topWidth / 2, half);
  shape.lineTo(topWidth / 2, half);
  shape.lineTo(bottomWidth / 2, -half);
  shape.lineTo(-bottomWidth / 2, -half);
  shape.closePath();
  return extrudedPlate(shape, thickness);
}

/**
 * A star/rosette club head in the XY plane. The dossier documents disc, star and rosette heads for the
 * Andean porra (Museo Larco, *Club Heads*); the exact point count is a game abstraction.
 */
function starPlate(outer: number, inner: number, points: number, thickness: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return extrudedPlate(shape, thickness);
}

/**
 * The shared worker head, measured once in its idle pose from the dominant-`Head` vertices of
 * `Body_m`/`Body_f` and the hair, relative to the `Head` bone (the jaw joint, not the crown):
 *
 * | measure            | male  | female |
 * | ------------------ | ----- | ------ |
 * | skull top          | 0.292 | 0.250 |
 * | half-width         | 0.102 | 0.105 |
 * | skull centre (+Z)  | 0.040 | 0.033 |
 * | hair front (+Z)    | 0.168 | 0.175 |
 *
 * A headpiece built around the bone origin instead of this centre reads as a bowl tipped back (the old
 * 0.145 dome was centred on the bone and 3 cm behind the skull). Everything on the head is fitted here,
 * as the sash is fitted to the waist.
 */
export interface HeadFit {
  crown: number;
  brow: number;
  radius: number;
  centreZ: number;
}

export const HEAD_FIT: Record<'m' | 'f', HeadFit> = {
  m: { crown: 0.292, brow: 0.12, radius: 0.102, centreZ: 0.04 },
  f: { crown: 0.25, brow: 0.11, radius: 0.105, centreZ: 0.033 },
};

/** Ear-spool base in head-local space: inside the skull at ear height, so only its flange reads. */
const EAR_FIT = { x: 0.088, y: 0.115, z: 0.02 } as const;

/**
 * Mean of the cotton weave texture baked into `human_base.glb` (the `#cdbb95` ground with the `#8d7a58`
 * threads at 16 %): the colour a garment material's tint is multiplied by. The body painted under a tunic
 * uses the same product, so a bulge reads as the cloth, not as skin.
 */
export const COTTON_WEAVE = 0xc3b18b;

/** The Chimú warrior's small square shield (silver vessel, Met 1978.412.162); the canes and the cloth edge are the game's. */
function squareShield(): [THREE.BufferGeometry, THREE.Color][] {
  const side = 0.34;
  const canes = 8;
  const pieces: [THREE.BufferGeometry, THREE.Color][] = [];
  for (let i = 0; i < canes; i++) {
    const width = side / canes;
    pieces.push([
      new THREE.CylinderGeometry(width * 0.52, width * 0.52, side, 6)
        .rotateX(Math.PI / 2)
        .translate((i + 0.5) * width - side / 2, 0.018, 0),
      new THREE.Color(i % 2 ? 0x9a7a4c : 0x876a40),
    ]);
  }
  const edge = new THREE.Color(0x5f3a28);
  for (const end of [-1, 1]) {
    pieces.push([new THREE.BoxGeometry(side + 0.03, 0.05, 0.026).translate(0, 0.018, (end * side) / 2), edge]);
    pieces.push([new THREE.BoxGeometry(0.026, 0.05, side + 0.03).translate((end * side) / 2, 0.018, 0), edge]);
  }
  return pieces;
}

type AndeanPaintRegion = 'tunic' | 'skirt' | 'hair';
/** The scalp under the hair: the shade the hair material shows, not its raw near-black. */
const SCALP = 0x241a14;

/** The colour a cotton garment renders at, for a material tint: the weave mean times the tint. */
function tintedCotton(tint: THREE.Color, weave = COTTON_WEAVE): number {
  return new THREE.Color(weave).multiply(tint).getHex();
}

const ORIGIN = new THREE.Vector3();

/** Two outlines merged angle by angle, keeping the wider reach (the centre is `a`'s). */
function widerOutline(a: BodySection, b: BodySection): BodySection {
  if (!a.radii || !b.radii) return a.hw * a.hd >= b.hw * b.hd ? a : b;
  const radii = a.radii.map((r, k) => {
    const theta = (k / a.radii!.length) * Math.PI * 2;
    const [x, z] = sectionReach(b, theta);
    // `b`'s reach is about its own centre; measured from `a`'s it shifts by the centres' offset.
    return Math.max(r, Math.hypot(b.cx + x - a.cx, b.cz + z - a.cz));
  });
  return { ...a, hw: Math.max(a.hw, b.hw), hd: Math.max(a.hd, b.hd), radii };
}

function growSection(section: BodySection, margin: number, depthMargin = margin): BodySection {
  return {
    ...section,
    hw: section.hw + margin,
    hd: section.hd + depthMargin,
    radii: section.radii?.map((r) => r + margin),
  };
}

function headFit(male: boolean): HeadFit {
  return HEAD_FIT[male ? 'm' : 'f'];
}

/** The same section, narrower from side to side and as deep. */
function narrowed(section: BodySection, share: number): BodySection {
  if (!section.radii) return { ...section, hw: section.hw * share };
  const radii = section.radii.map((r, i) => {
    const theta = (i / section.radii!.length) * Math.PI * 2;
    return r * Math.hypot(Math.sin(theta) * share, Math.cos(theta));
  });
  return { ...section, hw: section.hw * share, radii };
}

/** A fitted cap from the brow to the crown, as `[radius, y]` pairs; the caller scales and centres it. */
function capProfile(brow: number, crown: number, radius: number): [number, number][] {
  const span = crown - brow;
  return [
    [radius * 0.99, brow],
    [radius, brow + span * 0.2],
    [radius * 0.96, brow + span * 0.45],
    [radius * 0.84, brow + span * 0.65],
    [radius * 0.62, brow + span * 0.84],
    [radius * 0.33, brow + span * 0.95],
    [0, crown],
  ];
}

/**
 * The lathe cap and its rim, fitted to the head: shared by the quilted cotton cap and the conical helmet,
 * which differ only in how high they rise and what they add above the crown.
 */
export function fittedCap(
  fit: HeadFit,
  crown: number,
  radius: number,
  tube = 0.012,
): [THREE.BufferGeometry, THREE.BufferGeometry] {
  const cap = latheProfile(capProfile(fit.brow, crown, radius), 18);
  cap.scale(1, 1, 1.1).translate(0, 0, fit.centreZ);
  const rim = new THREE.TorusGeometry(radius, tube, 5, 18).rotateX(Math.PI / 2);
  rim.scale(1, 1, 1.1).translate(0, fit.brow + 0.006, fit.centreZ);
  return [cap, rim];
}

/**
 * A flared metal ear spool (orejón), the status insignia documented for Moche, Wari, Recuay and Chimú
 * (`atuendos.md` §1 §2). The lathe axis is +Y, so the caller turns it towards the side of the head.
 */
function earSpool(): THREE.BufferGeometry {
  return latheProfile(
    [
      [0, 0],
      [0.026, 0.005],
      [0.04, 0.014],
      [0.04, 0.026],
      [0.022, 0.036],
      [0, 0.04],
    ],
    14,
  );
}

/**
 * An Inca noble's head in head-local space: hair cropped short (the chroniclers' orejones wore it cut), the
 * llauto cord wound round it at the hairline, and an upright tuft of feathers at its front.
 */
export function incaNobleHeadPieces(
  male: boolean,
  cord: THREE.Color,
  feather: THREE.Color,
): [THREE.BufferGeometry, THREE.Color][] {
  const fit = headFit(male);
  const [hair] = fittedCap(fit, fit.crown + 0.006, fit.radius * 1.01);
  const bandY = fit.brow + (fit.crown - fit.brow) * 0.35;
  const pieces: [THREE.BufferGeometry, THREE.Color][] = [[hair, new THREE.Color(0x221810)]];
  for (const [dy, colour] of [
    [-0.012, cord],
    [0.012, cord.clone().multiplyScalar(0.6)],
  ] as const) {
    pieces.push([
      new THREE.TorusGeometry(fit.radius * 1.03, 0.013, 5, 22)
        .rotateX(Math.PI / 2)
        .scale(1, 1, 1.1)
        .translate(0, bandY + dy, fit.centreZ),
      colour,
    ]);
  }
  const front = fit.centreZ + fit.radius * 1.1;
  for (let i = 0; i < 3; i++) {
    const plume = new THREE.ConeGeometry(0.024, 0.2 - Math.abs(i - 1) * 0.04, 5).translate(0, 0.1, 0);
    plume.rotateZ((1 - i) * 0.25).translate((i - 1) * 0.022, bandY + 0.01, front);
    pieces.push([plume, i === 1 ? new THREE.Color(0xf0e8d8) : feather]);
  }
  return pieces;
}

/**
 * Both ear spools in head-local space, for `attach('Head', …, headBone)`. The spool base sits inside the skull
 * at ear height (the temples are only 0.08 wide there), so only the flange reads, instead of a hoop floating
 * behind the jaw.
 */
export function earSpoolGeometry(): THREE.BufferGeometry | null {
  const spools: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    spools.push(
      earSpool()
        .rotateZ((-side * Math.PI) / 2)
        .translate(side * EAR_FIT.x, EAR_FIT.y, EAR_FIT.z),
    );
  }
  return mergePieces(spools);
}

/**
 * A sling held at rest, built hanging from its grip at the origin: two cords (the retained one in the fibre
 * colour, the release one in the accent band of the braid) down to a woven pouch holding a stone.
 */
export function andeanSlingPieces(accent: THREE.Color): [THREE.BufferGeometry, THREE.Color][] {
  const fibre = new THREE.Color(0x8a7356);
  const length = 0.42;
  const cord = (x0: number, x1: number) => {
    const top = new THREE.Vector3(x0, 0, 0);
    const bottom = new THREE.Vector3(x1, -length, 0);
    // Thicker than a real braid (~6 mm) so the cords still read at the game camera's distance.
    const g = new THREE.CylinderGeometry(0.011, 0.011, top.distanceTo(bottom), 4, 1);
    g.rotateZ(Math.atan2(x1 - x0, length));
    g.translate((x0 + x1) / 2, -length / 2, 0);
    return g;
  };
  const pouch = new THREE.SphereGeometry(0.045, 8, 5).scale(1.25, 0.55, 0.8).translate(0, -length - 0.014, 0);
  const stone = new THREE.SphereGeometry(0.028, 6, 4).translate(0, -length + 0.006, 0);
  return [
    [cord(-0.008, -0.03), fibre],
    [cord(0.008, 0.03), accent.clone().multiplyScalar(0.75)],
    [pouch, fibre.clone().multiplyScalar(0.85)],
    [stone, new THREE.Color(0x8a8172)],
  ];
}

/** A long bow of chonta palm held upright at its middle, its cord on the archer's side. */
export function bowPieces(): [THREE.BufferGeometry, THREE.Color][] {
  const wood = new THREE.Color(0x4a3020);
  const reach = 0.62;
  const sag = 0.2;
  // The stave bends away from the cord: an arc of a wide circle through both tips.
  const radius = (reach * reach + sag * sag) / (2 * sag);
  const sweep = 2 * Math.asin(reach / radius);
  const stave = new THREE.TorusGeometry(radius, 0.014, 5, 14, sweep)
    .rotateZ(-sweep / 2)
    .translate(-radius, 0, 0)
    .rotateY(-Math.PI / 2);
  const cord = new THREE.CylinderGeometry(0.004, 0.004, reach * 2, 3).translate(0, 0, -sag);
  const grip = new THREE.CylinderGeometry(0.021, 0.021, 0.13, 6);
  return [
    [stave, wood],
    [cord, new THREE.Color(0xd8c8a0)],
    [grip, new THREE.Color(0x9a7a4e)],
  ];
}

/** Cane arrows tied in a sheaf across the back, their feathers over the right shoulder. */
function arrowSheafPieces(feather: THREE.Color): [THREE.BufferGeometry, THREE.Color][] {
  const cane = new THREE.Color(0xb39a62);
  const pieces: [THREE.BufferGeometry, THREE.Color][] = [];
  for (let i = 0; i < 6; i++) {
    const x = ((i % 3) - 1) * 0.026;
    const z = i < 3 ? 0 : -0.026;
    const lift = (i % 2) * 0.04;
    pieces.push([new THREE.CylinderGeometry(0.006, 0.006, 0.92, 4).translate(x, lift, z), cane]);
    pieces.push([
      new THREE.BoxGeometry(0.03, 0.12, 0.004).translate(x, 0.38 + lift, z),
      i % 3 === 1 ? new THREE.Color(0xe8dcc0) : feather,
    ]);
  }
  pieces.push([
    new THREE.CylinderGeometry(0.045, 0.045, 0.05, 7).translate(0, -0.12, -0.013),
    new THREE.Color(0x6b4a2f),
  ]);
  for (const [geometry] of pieces) geometry.rotateZ(-0.55).translate(0, 0.04, 0);
  return pieces;
}

/** The porra of the shared warrior, a quarter larger as every hero's: its shaft stands along +Y from the grip. */
export function andeanMacanaPieces(wood: THREE.Color, stone: THREE.Color): [THREE.BufferGeometry, THREE.Color][] {
  const plaque = starPlate(0.105, 0.05, 6, 0.05).rotateX(-Math.PI / 2);
  const pieces: [THREE.BufferGeometry, THREE.Color][] = [
    [new THREE.CylinderGeometry(0.018, 0.022, 0.62, 8).translate(0, 0.25, 0), wood],
    [plaque.clone().translate(0, 0.56, 0), stone],
    [plaque.rotateX(Math.PI / 2).translate(0, 0.56, 0), stone],
  ];
  for (const [geometry] of pieces) geometry.scale(1.25, 1.25, 1.25);
  return pieces;
}

/** A shallow domed round shield (rodela) with a raised rim; the lathe axis is +Y. */
function rodela(): THREE.BufferGeometry {
  // Points run rim-to-centre so the lathe winding faces outward; the reverse order culls the face.
  return latheProfile(
    [
      [0.19, 0],
      [0.19, 0.004],
      [0.17, 0.032],
      [0.13, 0.055],
      [0, 0.062],
    ],
    20,
  );
}

/** Gear that toggles visibility after dressing, so `consolidateRig` must leave it as its own draw. */
const WORKER_DYNAMIC_PARTS = [
  ...HERO_HIDDEN_PARTS,
  ...HERO_WEAPON_PARTS,
  'attire_tool',
  'attire_axe',
  'attire_maul',
  'attire_carry',
  'attire_net',
  'attire_noble_mantle',
] as const;

/**
 * Project-authored accessories on the finished Caral worker GLB. The body,
 * face, hair, cotton tunic, skirt and sash are part of the asset; this adds the
 * headband, the carry bundle and the digging stick on existing bones. The
 * Caral scout uses the commoner tunic/skirt or wrap plus a simple manta and
 * headband, with no chasqui belt, no gourd and no tool. The Inca chasqui set is
 * reserved (`inca_chasqui_*`) and keeps the long runner skirt and wide belt;
 * it is not assigned to Caral. Cotton is attested for Caral-Supe
 * (`docs/historia/atuendos.md`); the exact garments and props are plausible
 * abstractions, not reconstructions. No metal or footwear.
 */
/**
 * The rest basis shared by the dressed weapon and the per-frame grip: head up, leaning 25° out to the
 * character's right and just forward, so the club stands clear of the shoulder instead of across the jaw.
 */
const ANDEAN_REST_AIM = new THREE.Vector3(-0.42, 0.9, 0.1).normalize();
const ANDEAN_REST_UP = new THREE.Vector3(0.1, 0, 1).normalize();
/** The rest pose of that porra: head up and out of the face, as the shared warrior carries it (`andeanWeaponGrip`). */
export const MACANA_REST: THREE.Quaternion = new THREE.Quaternion().setFromUnitVectors(
  new THREE.Vector3(0, 1, 0),
  ANDEAN_REST_AIM,
);
/** In a blow the shaft runs along the hand's -Z, out of the fist. */
export const MACANA_SWING: THREE.Quaternion = new THREE.Quaternion().setFromUnitVectors(
  new THREE.Vector3(0, 1, 0),
  new THREE.Vector3(0, 0, -1),
);

interface AndeanWeaponGrip {
  update(task: RigClipState): void;
  /** The rig started dying: stop re-aiming so the club falls with the hand. */
  release(): void;
}

/**
 * Keep the porra/macana upright in the hand, the way `firearmGrip` keeps the musket's muzzle up.
 *
 * Fixed to the wrist, the club followed the hand: the shared clips swing the arm down and back, so the
 * star head dropped to the ankle on every run. Each frame after the clip the grip group is re-aimed from
 * the hand's local matrices (no world-matrix walk per unit): shaft up, head above the hand, at rest and
 * on the march. In a melee attack the clip owns the weapon, exactly as the musket's does.
 */
function andeanWeaponGrip(rig: RigInstance, weapon: THREE.Object3D): AndeanWeaponGrip | null {
  const root = rig.root;
  const hand = root.getObjectByName('hand_r');
  if (!hand || weapon.parent !== hand) return null;
  const toRoot = (bone: THREE.Object3D, out: THREE.Matrix4): THREE.Matrix4 => boneToRoot(root, bone, out);
  const handM = new THREE.Matrix4();
  const handQ = new THREE.Quaternion();
  const target = new THREE.Quaternion();
  const look = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const origin = new THREE.Vector3();
  // A melee swing keeps the club out of the fist (`dressed` in the musket's sense): the shaft runs along
  // the hand's -Z, so the clip's swing carries it. Holding the rest basis instead buried the star in the
  // torso when the arm extended.
  const alongFist = new THREE.Quaternion();
  let released = false;
  return {
    update(task) {
      if (released) return;
      if (task === 'attack') {
        weapon.quaternion.copy(alongFist);
        return;
      }
      toRoot(hand, handM).decompose(position, handQ, scale);
      look.lookAt(origin, ANDEAN_REST_AIM, ANDEAN_REST_UP);
      target.setFromRotationMatrix(look);
      weapon.quaternion.copy(handQ.invert().multiply(target));
    },
    release() {
      released = true;
    },
  };
}

/** Caral priest: a pale, finely woven cotton tunic and a red-ochre mantle (game abstraction). */
const CARAL_PRIEST_TUNIC = 0xf1e9d6;
const CARAL_PRIEST_MANTLE = 0x9e3b24;

export function dressCaralWorker(rig: RigInstance, variant: RigVariant = 'caral_worker_f'): CaralWorkerHandle {
  const root = rig.root;
  const chasqui = variant.startsWith('inca_chasqui');
  const scout = variant.startsWith('caral_scout');
  // Caral's priest: no tools or load, a fine pale cotton tunic and a long mantle in the red ochre of the
  // city's painted walls (the garment is a game abstraction: no Caral priestly dress is documented).
  const priest = variant.startsWith('caral_priest');
  const finishedCaralLook = variant.startsWith('caral_worker') || variant.startsWith('caral_scout') || priest;
  const andeanCulture: AndeanCulture | null = finishedCaralLook ? null : andeanCultureForVariant(variant);
  const spec = andeanCulture ? ANDEAN_SPECS[andeanCulture] : null;
  const palette = andeanCulture ? andeanPalette(andeanCulture) : null;
  const andean = spec !== null;
  const role: AndeanRole =
    (andeanCulture ? andeanRoleForVariant(variant) : null) ??
    (variant.includes('_worker_') ? 'worker' : variant.includes('_scout_') || priest ? 'scout' : 'ranged');
  const worker = !chasqui && !scout && !priest && (!andean || role === 'worker');
  const villager = andean && role === 'villager';
  const fighter = role === 'soldier' || role === 'elite' || role === 'noble';
  const male = variant.endsWith('_m');
  // Under natural light every one of these figures wears folded cloth, and the four pre-Inca peoples dress by rank.
  const natural = isNaturalLook() && (andean || finishedCaralLook);
  const people: AndeanCulture | null = finishedCaralLook ? 'caral' : andeanCulture;
  const rankLooks = natural && people ? incaLooks(people, role, male) : null;
  // The Inca age dressed by rank: every piece the culture's general outfit adds is left to the look.
  const ranked = rankLooks !== null;
  const looks = rankLooks ?? (natural && people ? preincaLooks(people, priest ? 'priest' : role, male) : null);
  let look: DressLook | null = null;
  let lookKey = '';
  if (looks) {
    const counter = `${people}_${priest ? 'priest' : role}_${male ? 'm' : 'f'}`;
    const index = (lookCounters.get(counter) ?? (male ? 0 : 1)) % looks.length;
    lookCounters.set(counter, index + 1);
    look = looks[index];
    lookKey = `|look${index}`;
  }
  const tools = createRigAttireTools(root);
  const {
    track: trackGeometry,
    material: makeMaterial,
    show,
    tint: tintGarment,
    bone,
    bonePosition,
    attach,
    enableShadows,
    vertexMaterial,
    dispose: disposeAttire,
  } = tools;
  show('Body_f', !male);
  show('Body_m', male);
  show('Hair_f', !male);
  show('Hair_m', male);
  // The eyes are a few pixels at any game camera distance but cost a draw call per unit.
  show('Eyes_f', false);
  show('Eyes_m', false);
  show('Eyebrows_f', !male);
  show('Eyebrows_m', male);
  show('attire_tunic_f', !male);
  show('attire_tunic_m', male);
  show('attire_skirt_f', !male && !chasqui);
  show('attire_skirt_chasqui_f', !male && chasqui);
  show('attire_wrap_m', male);
  // Each body has its own sash, fitted to its tunic. Andean cultures wear it in the lower garment's colour,
  // as the skirt's or wrap's waistband: the tunic hem tucks under it, and without it the open top of the
  // skirt showed. A soldier with a culture belt keeps that belt instead.
  const sashName = male ? 'attire_sash_m' : 'attire_sash';
  const sash = !chasqui && !(andean && fighter && spec?.belt && !ranked);
  show('attire_sash', !male && sash);
  show('attire_sash_m', male && sash);
  show('attire_belt_chasqui', chasqui);
  root.updateMatrixWorld(true);
  const tunicName = male ? 'attire_tunic_m' : 'attire_tunic_f';
  const lowerName = male ? 'attire_wrap_m' : 'attire_skirt_f';
  const dye = (name: string, part: ClothPart, color: number, pattern?: ClothPattern): void => {
    tintGarment(name, 0xffffff);
    const mesh = root.getObjectByName(name) as THREE.Mesh | null;
    if (!mesh) return;
    applyNaturalCloth(mesh, part, color, pattern);
    if (look?.painted) applyPaintedCloth(mesh, part, look.painted, male ? 'm' : 'f');
  };

  if (chasqui) {
    tintGarment(male ? 'attire_tunic_m' : 'attire_tunic_f', 0xe8d8b8);
  }
  if (look) {
    dye(tunicName, 'tunic', look.tunic, look.pattern);
    if (look.loincloth && male) {
      const wrap = root.getObjectByName(lowerName) as THREE.Mesh | null;
      if (wrap) loinclothFrom(wrap);
    }
    dye(lowerName, 'lower', look.lower);
    tintGarment(sashName, look.sash);
    const sashMesh = root.getObjectByName(sashName) as THREE.Mesh | null;
    if (sashMesh) fillSash(sashMesh);
    // In the tunic's own cloth: the garment runs on through the waist, and the figure keeps to one texture.
    if (ranked) dye(sashName, 'sash', look.sash);
  } else if (natural && palette) {
    dye(tunicName, 'tunic', naturalDye(palette.primary));
    dye(lowerName, 'lower', naturalDye(palette.secondary));
    tintGarment(sashName, new THREE.Color(naturalDye(palette.secondary)).multiplyScalar(0.7).getHex());
  } else if (palette) {
    // Moche women wear one long dress: the skirt in the tunic's colour reads as a single garment, which
    // also tells them from the men in the same red tunic and short wrap.
    const dress = andeanCulture === 'moche' && !male && role !== 'soldier';
    const lowerTint = dress ? palette.primary : palette.secondary;
    tintGarment(male ? 'attire_tunic_m' : 'attire_tunic_f', palette.primary);
    tintGarment(male ? 'attire_wrap_m' : 'attire_skirt_f', lowerTint);
    // The waistband: the lower garment's rendered colour, a shade darker where the cloth is rolled.
    tintGarment(sashName, new THREE.Color(tintedCotton(new THREE.Color(lowerTint))).multiplyScalar(0.82).getHex());
    if (spec?.tunicPattern && !villager) {
      const tunicMesh = root.getObjectByName(male ? 'attire_tunic_m' : 'attire_tunic_f') as THREE.Mesh | null;
      if (tunicMesh) applyGarmentPattern(tunicMesh, spec.tunicPattern);
    }
  }
  // Undyed native cotton in its natural shades: the tunic and the lower garment are picked independently,
  // cycling through the 16 pairs as workers are dressed (presentation only; no simulation input).
  let shadeKey = lookKey;
  if (look) {
    // Already dyed above.
  } else if (priest) {
    tintGarment(male ? 'attire_tunic_m' : 'attire_tunic_f', CARAL_PRIEST_TUNIC);
    tintGarment(male ? 'attire_wrap_m' : 'attire_skirt_f', CARAL_PRIEST_TUNIC);
    shadeKey = '|priest';
  } else if (finishedCaralLook) {
    const n = caralShadeCounter++;
    const tunicShade = n % CARAL_COTTON_SHADES.length;
    const lowerShade = Math.floor(n / CARAL_COTTON_SHADES.length) % CARAL_COTTON_SHADES.length;
    tintGarment(male ? 'attire_tunic_m' : 'attire_tunic_f', CARAL_COTTON_SHADES[tunicShade]);
    tintGarment(male ? 'attire_wrap_m' : 'attire_skirt_f', CARAL_COTTON_SHADES[lowerShade]);
    shadeKey = `|cotton${tunicShade}${lowerShade}`;
  }
  if (villager && !look) {
    const n = villagerShadeCounter++;
    const shades = VILLAGER_UNDYED_SHADES.length;
    const tunicShade = n % shades;
    const lowerShade = (Math.floor(n / shades) + 1 + n) % shades;
    tintGarment(male ? 'attire_tunic_m' : 'attire_tunic_f', VILLAGER_UNDYED_SHADES[tunicShade]);
    tintGarment(male ? 'attire_wrap_m' : 'attire_skirt_f', VILLAGER_UNDYED_SHADES[lowerShade]);
    tintGarment(
      sashName,
      new THREE.Color(tintedCotton(new THREE.Color(VILLAGER_UNDYED_SHADES[lowerShade]))).multiplyScalar(0.82).getHex(),
    );
    shadeKey = `|undyed${tunicShade}${lowerShade}`;
  }

  const bandColor = new THREE.Color(
    look ? look.band : palette ? palette.accent : chasqui ? 0xc8a040 : priest ? 0xd4a23a : scout ? 0x9a5a3a : 0x8a3b2a,
  );
  const woodMat = makeMaterial(0x6b4a2f, 0.9);
  // Warm grey under natural light: the blue-grey read as metal.
  const stoneMat = makeMaterial(natural ? 0x80705a : 0x8a8f94, 0.85);
  const gourdMat = makeMaterial(0xb98a4a, 0.95);

  const head = bone('Head');
  // A helmet replaces the headband: worn under it, the ring poked through the cap and, with the head
  // pitched into a swing, cut across the eyes.
  // The Inca slinger keeps the band: his spare sling is wound round it (below), and the quilted cap is the
  // infantry's.
  const incaArmy = andeanCulture === 'inca' || andeanCulture === 'inca_cusco';
  const helmeted = !ranked && fighter && (spec?.helmet === true || incaArmy);
  if (head) {
    // Band + face paint in one vertex-coloured mesh: the old two-to-four head attachments were
    // separate draws on every Andean unit. The band is fitted to the skull instead of the bone: the old
    // 0.098 ring sat inside the temples, so only its front arc showed as a bar across the face.
    const fit = headFit(male);
    // A woven cloth strip at the hairline, not a cord: a 2.6 cm band, lower over the nape than on the brow
    // as a band is tied. It follows the hair and skull outline angle by angle (the old torus, and then an
    // ellipse holding the boxy head, stood 2–5 cm off it and read as a floating halo), and both edges take
    // the wider of the two heights' outlines, so the band stands straight instead of flaring like a brim
    // where long hair widens below it.
    const bandY = fit.brow + (fit.crown - fit.brow) * 0.6;
    const BAND_DROP = 0.03;
    const BAND_HALF = 0.013;
    const headMeshes = male ? ['Hair_m', 'Body_m'] : ['Hair_f', 'Body_f'];
    const edge = (y: number, tag: string): BodySection | null =>
      bodySection(root, headMeshes, head, ORIGIN, y, 0.018, undefined, tag, { backDrop: BAND_DROP });
    const lower = edge(bandY - BAND_HALF, 'headband-low');
    const upper = edge(bandY + BAND_HALF, 'headband-high');
    const band = lower && upper ? widerOutline(lower, upper) : null;
    const bandGeometry = band
      ? ellipticalShell(
          [
            { y: bandY - BAND_HALF, section: growSection(band, 0.005) },
            { y: bandY + BAND_HALF, section: growSection(band, 0.005) },
          ],
          OUTLINE_BINS,
          0,
          BAND_DROP,
        )
      : new THREE.TorusGeometry(fit.radius * 1.06, 0.011, 6, 20)
          .rotateX(Math.PI / 2)
          .scale(1, 1, 1.12)
          .translate(0, bandY, fit.centreZ);
    const headwear =
      look && !helmeted
        ? headwearPieces(fit, look)
        : spec?.woundHeadcloth && palette
          ? woundHeadcloth(fit, palette.secondary, palette.accent)
          : spec?.feathers
            ? featheredBand(fit, bandColor.getHex())
            : null;
    const pieces: [THREE.BufferGeometry, THREE.Color][] = helmeted ? [] : (headwear ?? [[bandGeometry, bandColor]]);
    if (headwear) bandGeometry.dispose();
    if (look && headwear && coversHair(look)) show(male ? 'Hair_m' : 'Hair_f', false);
    if (look?.ears !== undefined) pieces.push(...earDiscs(look.ears, EAR_FIT));
    if (spec && role === 'ranged' && !helmeted && !spec.bow) {
      // A slinger wound his spare warak'a round the head, as Andean slingers still do: the cords run down
      // from the band behind the ear to the pouch hanging at the nape. At the game camera the hanging
      // pouch is what tells a slinger from the infantry beside him.
      const fibre = new THREE.Color(0xd8c8a0);
      const backZ = fit.centreZ - fit.radius - 0.012;
      const top = new THREE.Vector3(0.04, bandY - BAND_DROP, backZ + 0.01);
      const pouch = new THREE.Vector3(0.06, bandY - BAND_DROP - 0.14, backZ - 0.012);
      for (const dx of [-0.012, 0.012]) {
        const from = top.clone().setX(top.x + dx);
        const to = pouch.clone().setX(pouch.x + dx * 0.5);
        const cord = new THREE.CylinderGeometry(0.008, 0.008, from.distanceTo(to), 4, 1);
        cord.lookAt(to.clone().sub(from));
        cord.rotateX(Math.PI / 2);
        pieces.push([cord.translate((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2), fibre]);
      }
      pieces.push([
        new THREE.SphereGeometry(0.04, 8, 5).scale(1.15, 0.6, 0.7).translate(pouch.x, pouch.y, pouch.z),
        new THREE.Color(bandColor).multiplyScalar(0.8),
      ]);
    }
    if (spec?.facePaint && !look && (fighter || role === 'ranged')) {
      for (const side of [-1, 1]) {
        pieces.push([
          new THREE.BoxGeometry(0.026, 0.012, 0.006).translate(side * 0.034, 0.035, 0.1),
          new THREE.Color(0x6a2a22),
        ]);
      }
    }
    const merged = pieces.length ? mergeColoredGeometry(pieces) : null;
    if (merged) {
      const details = new THREE.Mesh(trackGeometry(merged), makeMaterial(0xffffff, 0.9));
      (details.material as THREE.MeshStandardMaterial).vertexColors = true;
      (details.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
      details.name = 'attire_headband';
      details.userData.facePaint = !!(spec?.facePaint && !look && (fighter || role === 'ranged'));
      head.add(details);
      enableShadows(details);
    }
  }

  const spine = bonePosition('spine_03');
  const hand = bonePosition('hand_r');

  /**
   * The rows of a mantle lying on the wide Inca-age tunic, sleeves included: measured on the torso alone it came out
   * from under the cloth. It rests on the shoulders and falls straight from the arms.
   */
  const drapedRows = (length: number): ShellRow[] | null => {
    const tunic = ranked && spine ? (root.getObjectByName(tunicName) as THREE.SkinnedMesh | null) : null;
    if (!tunic || !spine) return null;
    const top = (male ? 1.56 : 1.49) - spine.y;
    const at = (drop: number): BodySection | null =>
      bodySection(root, [tunicName], null, spine, top - drop, 0.02, undefined, `drape${drop}`);
    const sections = [0.015, 0.06, 0.11, 0.19].map(at);
    const [neck, slope, shoulder, arm] = sections;
    if (!neck || !slope || !shoulder || !arm) return null;
    // A man who fights throws it back over both shoulders: closed round the arms, a stiff bell stood out from him and
    // the sleeves broke through it at every swing. It hangs from the shoulder blades, as wide as his back.
    const fights = fighter || role === 'ranged';
    const open = fights ? [0.34, 0.66, 0.98, 1, 1] : [0.3, 0.42, 0.55, 0.7, 0.8];
    const fall = (grow: number): BodySection =>
      fights ? narrowed(growSection(shoulder, 0.02 + grow), 0.66) : growSection(arm, 0.024 + grow);
    const slung = growSection(shoulder, 0.022);
    return [
      { y: top + 0.012, section: growSection(neck, -0.01), gap: Math.PI * open[0]! },
      { y: top - 0.04, section: growSection(slope, 0.015), gap: Math.PI * open[1]! },
      { y: top - 0.1, section: fights ? narrowed(slung, 0.78) : slung, gap: Math.PI * open[2]! },
      { y: top - 0.19, section: fall(0), gap: Math.PI * open[3]! },
      { y: top - 0.19 - length, section: fall(0.011), gap: Math.PI * open[4]! },
    ];
  };

  /**
   * A mantle over the shoulders, tied at the chest and open in front: a tight ring at the base of the neck,
   * out over the deltoids, then straight down behind the arms. Fitted to this body's torso (and tunic), so
   * it rests on the shoulders instead of a free cylinder the arms passed through, which read as two flat
   * panels at the sides of the chest.
   */
  const addMantle = (color: number, length: number, hemGrow: number, name: string): void => {
    if (!spine) return;
    const mantleMat = makeMaterial(color, 0.95);
    mantleMat.side = THREE.DoubleSide;
    const neck = bonePosition('neck_01');
    const clavicle = bonePosition('clavicle_l');
    const torso = (y: number, tag: string): BodySection | null =>
      bodySection(
        root,
        // The tunic too: measured on the bare body, the cloth showed through the mantle's back.
        male ? ['Body_m', 'attire_tunic_m'] : ['Body_f', 'attire_tunic_f'],
        null,
        spine,
        y,
        0.015,
        (boneName) => boneName.startsWith('spine') || boneName.startsWith('neck') || boneName.startsWith('clavicle'),
        tag,
      );
    const neckY = neck ? neck.y - spine.y - 0.01 : 0.16;
    const shoulderY = clavicle ? clavicle.y - spine.y : 0.12;
    const neckRing = torso(neckY, 'mantle-neck');
    const chest = torso(shoulderY - 0.08, 'mantle-chest');
    if (neckRing && chest) {
      // The front edges run back from the knot at the chest to behind the arms at the hem, and the hem
      // hangs lower at the back. The shoulder rows clear the deltoids, which the torso filter leaves out.
      const rows = drapedRows(length) ?? [
        { y: neckY, section: growSection(neckRing, 0.012), gap: Math.PI * 0.35 },
        { y: shoulderY + 0.03, section: growSection(chest, 0.06, 0.03), gap: Math.PI * 0.5 },
        { y: shoulderY - 0.05, section: growSection(chest, 0.09, 0.04), gap: Math.PI * 0.7 },
        { y: shoulderY - 0.05 - length, section: growSection(chest, hemGrow, 0.05), gap: Math.PI * 0.85 },
      ];
      const shell = ellipticalShell(rows, 20, 0, 0.04);
      if (natural) {
        // Folds from the shoulders to the hem, as shade: every other column of the shell is a valley.
        const columns = shell.getAttribute('position').count / rows.length;
        const shade = Array.from({ length: rows.length * columns }, (_, i) => {
          const depth = Math.floor(i / columns) / (rows.length - 1);
          return (i % columns) % 2 ? 1 - 0.3 * depth : 1;
        });
        shell.setAttribute(
          'color',
          new THREE.Float32BufferAttribute(
            shade.flatMap((v) => [v, v, v]),
            3,
          ),
        );
        mantleMat.vertexColors = true;
      }
      const mantle = new THREE.Mesh(trackGeometry(shell), mantleMat);
      mantle.name = name;
      attach('spine_03', mantle, spine.clone());
    } else {
      // No measurable torso (a body without skin weights): the plain open cylinder.
      const geometry = new THREE.CylinderGeometry(
        0.2,
        0.27 + (hemGrow - 0.1),
        length + 0.16,
        10,
        1,
        true,
        Math.PI * 0.2,
        Math.PI * 1.6,
      );
      const mantle = new THREE.Mesh(trackGeometry(geometry), mantleMat);
      mantle.name = name;
      attach('spine_03', mantle, new THREE.Vector3(spine.x, spine.y - 0.01, spine.z));
    }
  };

  if (look) {
    // A lord's mantle takes the commander's colour afterwards, so it stays a piece of its own.
    const name = role === 'noble' ? 'attire_noble_mantle' : 'attire_mantle';
    if (look.mantle) addMantle(look.mantle.color, look.mantle.length, 0.1, name);
  } else if (scout || priest)
    addMantle(priest ? CARAL_PRIEST_MANTLE : 0xcfc0a2, priest ? 0.5 : 0.3, priest ? 0.105 : 0.1, 'attire_mantle');

  // A villager always wears the manta (a man's yacolla, a woman's lliklla) in the culture's colours, and so
  // does every unit of a culture whose dossier keeps it. A scout of a culture without one wears it too, in
  // the lighter ground colour, so it no longer looks like the worker it was dressed from.
  if (spec && palette && !look) {
    const cultureManta = spec.manta !== 'none' || villager;
    if (cultureManta) {
      const long = spec.manta === 'long' || (villager && !male);
      addMantle(role === 'scout' ? palette.secondary : palette.accent, long ? 0.24 : 0.16, 0.1, 'attire_andean_manta');
    } else if (role === 'scout') {
      addMantle(palette.secondary, 0.2, 0.1, 'attire_andean_manta');
    }
  }

  if (look?.necklace && spine) {
    const y = -0.01;
    const chest = bodySection(
      root,
      [male ? 'Body_m' : 'Body_f', tunicName],
      null,
      spine,
      y,
      0.02,
      (boneName) => boneName.startsWith('spine') || boneName.startsWith('clavicle'),
      'necklace',
    );
    if (chest) {
      const beads = mergeColoredGeometry(
        necklacePieces(look.necklace, y + 0.1, (theta) => {
          const [x, z] = sectionReach(growSection(chest, 0.012), theta);
          return [(chest.cx + x) * 0.62, chest.cz + z];
        }),
      );
      if (beads) {
        const necklace = new THREE.Mesh(trackGeometry(beads), vertexMaterial(0.9));
        necklace.name = 'attire_necklace';
        attach('spine_03', necklace, spine.clone());
      }
    }
  }

  // One vertex-coloured material for the tools, the net and the carried loads (`workerLoads.ts`).
  const gearMat = worker ? vertexMaterial(0.9) : null;
  let carry: WorkerLoadHandle | null = null;
  if (gearMat && spine) {
    // The lliklla is woven in the culture's colours: the skirt's ground, the accent stripes, a tunic band.
    const stripe = look?.tunic ?? palette?.primary ?? 0;
    const loadLook: WorkerLoadLook = palette
      ? { style: 'andean', cloth: [palette.secondary, palette.accent, stripe] }
      : { style: 'caral' };
    carry = createWorkerLoad('attire_carry', loadLook, gearMat);
    attach('spine_03', carry.group, new THREE.Vector3(spine.x, spine.y - 0.02, spine.z - 0.17));
  }

  if (chasqui) {
    const pelvis = bonePosition('pelvis');
    if (pelvis) {
      const canteen = new THREE.Group();
      canteen.name = 'attire_canteen';
      const body = new THREE.Mesh(trackGeometry(new THREE.SphereGeometry(0.07, 10, 8)), gourdMat);
      body.scale.set(1, 1.15, 0.9);
      canteen.add(body);
      const neck = new THREE.Mesh(trackGeometry(new THREE.CylinderGeometry(0.018, 0.024, 0.06, 6)), gourdMat);
      neck.position.y = 0.09;
      canteen.add(neck);
      attach('pelvis', canteen, new THREE.Vector3(pelvis.x + 0.15, pelvis.y - 0.02, pelvis.z - 0.1));
    }
    // Guaman Poma draws the chasqui with the pututo, the conch he blew to call the next runner, slung on
    // a cord at his chest, and a white plume on his head: the two marks of the office.
    const chest = bonePosition('spine_03');
    const pututoGeometry = mergeColoredGeometry([
      [new THREE.ConeGeometry(0.05, 0.17, 8).rotateZ(Math.PI / 2).translate(-0.03, 0, 0), new THREE.Color(0xe8d4c0)],
      [new THREE.SphereGeometry(0.055, 8, 6).scale(1, 0.9, 0.85).translate(0.06, 0, 0), new THREE.Color(0xd8b8a0)],
      [
        new THREE.TorusGeometry(0.03, 0.008, 4, 10).rotateY(Math.PI / 2).translate(0.1, 0, 0),
        new THREE.Color(0xc8a888),
      ],
    ]);
    if (chest && pututoGeometry) {
      const pututo = new THREE.Mesh(trackGeometry(pututoGeometry), vertexMaterial(0.7));
      pututo.name = 'attire_pututo';
      pututo.rotation.z = -0.5;
      enableShadows(pututo);
      attach('spine_03', pututo, new THREE.Vector3(chest.x + 0.1, chest.y - 0.12, chest.z + 0.15));
    }
    if (head) {
      const fit = headFit(male);
      const plume: [THREE.BufferGeometry, THREE.Color][] = [];
      for (let i = 0; i < 4; i++) {
        const feather = new THREE.ConeGeometry(0.022, 0.18, 5).translate(0, 0.09, 0);
        feather.rotateZ((i - 1.5) * 0.3).rotateX(-0.35);
        plume.push([
          feather.translate((i - 1.5) * 0.02, fit.crown - 0.03, fit.centreZ - 0.02),
          new THREE.Color(i % 2 ? 0xf4f0e6 : 0xe6e0d0),
        ]);
      }
      const plumeGeometry = mergeColoredGeometry(plume);
      if (plumeGeometry) {
        const mesh = new THREE.Mesh(trackGeometry(plumeGeometry), vertexMaterial(0.9));
        mesh.name = 'attire_chasqui_plume';
        enableShadows(mesh);
        head.add(mesh);
      }
    }
  }

  const toolSet = new Map<WorkerToolKind, THREE.Group>();
  let net: THREE.Group | null = null;
  let garmentTints: { tunic: THREE.Color; skirt: THREE.Color } | null = null;
  let carrying = false;
  let load: string | null = null;
  let task: RigClipState = 'idle';
  let weapon: AndeanWeaponGrip | null = null;
  let gatherKind: string | null = null;
  let netInHand = true;
  const syncTool = (): void => {
    const fishing = gatherKind === 'fishing' && task === 'gather';
    // The tool is out only while the worker works: the node's tool while gathering or chopping, and the
    // hammerstone while an Andean crew builds (the rig has no construction clip, so the hammer swing
    // stands in for it). Walking, idling and non-Andean builds keep it put away.
    // With the natural look a wall is laid by hand, on the knees, and the hunter throws a stone.
    const working = task === 'gather' || task === 'chop' || task === 'quarry' || task === 'dig';
    // The stone hammer belongs to the Andean worker bodies (Chavín, Moche, Wari… and Caral's own).
    const stoneWorker = andean || variant.startsWith('caral_worker');
    const active = working ? workerToolFor(gatherKind) : task === 'build' && stoneWorker && !natural ? 'maul' : null;
    for (const [kind, group] of toolSet) group.visible = !fishing && kind === active;
    if (net) net.visible = fishing && netInHand;
    carry?.set(carrying ? workerLoadFor(load) : null, task);
  };
  if (gearMat && hand) {
    const toolMat = gearMat;
    const wood = woodMat.color;
    const charred = new THREE.Color(0x3a2a1e);
    const fibreCord = new THREE.Color(0xb8a27a);
    const polished = new THREE.Color(0x4e5552);
    const cobble = new THREE.Color(0x9b968d);
    // Every tool hangs from the fist along -Y: the hand closes 0.1–0.15 m from the top of the shaft and the
    // working end is the far one, so the farm and chop clips swing it like the old stick.
    const toolGeometry: Record<WorkerToolKind, [THREE.BufferGeometry, THREE.Color][]> = {
      // Palo cavador: a straight hardwood stick, its point hardened in the fire. No stone blade: the old
      // stone-tipped stick read as a spear.
      stick: [
        [new THREE.CylinderGeometry(0.016, 0.019, 0.95, 6).translate(0, -0.33, 0), wood],
        [new THREE.ConeGeometry(0.019, 0.13, 6).rotateX(Math.PI).translate(0, -0.865, 0), charred],
      ],
      // Ground-stone axe: a polished wedge set through the haft and lashed above and below.
      axe: [
        [new THREE.CylinderGeometry(0.016, 0.019, 0.62, 6).translate(0, -0.21, 0), wood],
        [new THREE.BoxGeometry(0.17, 0.065, 0.032).translate(0.05, -0.47, 0), polished],
        [
          new THREE.ConeGeometry(0.034, 0.05, 4)
            .rotateZ(-Math.PI / 2)
            .scale(1, 1, 0.5)
            .translate(0.16, -0.47, 0),
          polished,
        ],
        [new THREE.CylinderGeometry(0.024, 0.024, 0.03, 6).translate(0, -0.42, 0), fibreCord],
        [new THREE.CylinderGeometry(0.024, 0.024, 0.03, 6).translate(0, -0.52, 0), fibreCord],
      ],
      // Hafted hammerstone: a river cobble bound in a bent haft, the quarry and dressing tool.
      maul: [
        [new THREE.CylinderGeometry(0.016, 0.019, 0.52, 6).translate(0, -0.16, 0), wood],
        [new THREE.SphereGeometry(0.075, 8, 6).scale(1.35, 0.95, 1).translate(0.02, -0.46, 0), cobble],
        [new THREE.TorusGeometry(0.07, 0.012, 4, 10).rotateY(Math.PI / 2).translate(0.02, -0.46, 0), fibreCord],
      ],
    };
    if (natural) {
      // Swung with both hands: the haft runs on behind the right fist to where the left one holds it.
      const butt = (): THREE.BufferGeometry => new THREE.CylinderGeometry(0.017, 0.016, 0.26, 6).translate(0, 0.22, 0);
      toolGeometry.axe.push([butt(), wood]);
      toolGeometry.maul.push([butt(), wood]);
    }
    const toBody = new THREE.Vector3(root.position.x - hand.x, 0, root.position.z - hand.z).normalize();
    for (const kind of ['stick', 'axe', 'maul'] as const) {
      const geometry = mergeColoredGeometry(toolGeometry[kind]);
      if (!geometry) continue;
      const group = new THREE.Group();
      // The stick keeps the old part name, so captures, tests and the hero path still find it.
      group.name = kind === 'stick' ? 'attire_tool' : `attire_${kind}`;
      group.add(new THREE.Mesh(trackGeometry(geometry), toolMat));
      group.rotation.set(-0.15, 0, 0);
      group.visible = kind === 'stick';
      attach('hand_r', group, hand.clone().addScaledVector(toBody, 0.03));
      toolSet.set(kind, group);
    }

    // Folded cotton net with two gourd floats (both documented at Áspero), held while fishing.
    net = new THREE.Group();
    net.name = 'attire_net';
    const netGeo = mergeColoredGeometry([
      [new THREE.SphereGeometry(0.11, 8, 6).scale(1, 1.5, 0.7).translate(0, -0.14, 0), new THREE.Color(0xe6dcc2)],
      [new THREE.SphereGeometry(0.035, 6, 5).translate(0.08, -0.28, 0.02), gourdMat.color],
      [new THREE.SphereGeometry(0.035, 6, 5).translate(-0.07, -0.3, -0.02), gourdMat.color],
    ]);
    if (netGeo) net.add(new THREE.Mesh(trackGeometry(netGeo), toolMat));
    net.visible = false;
    attach('hand_r', net, hand.clone().addScaledVector(toBody, 0.03));
  }

  if (spec && palette && (fighter || role === 'ranged')) {
    const soldier = fighter;
    const addMesh = (geometry: THREE.BufferGeometry, material: THREE.Material, name: string): THREE.Mesh => {
      const mesh = new THREE.Mesh(trackGeometry(geometry), material);
      mesh.name = name;
      enableShadows(mesh);
      return mesh;
    };
    const metalMat =
      spec.metal !== null && (spec.helmet || spec.ear) && (soldier || role === 'ranged')
        ? makeMaterial(natural ? naturalDye(spec.metal) : spec.metal, 0.5, 0.35)
        : null;
    const boneL = bonePosition('hand_l');
    const pelvis = bonePosition('pelvis');
    const headBone = bonePosition('Head');
    if (spec.shoulderSash && !ranked && spine) {
      const sashMat = makeMaterial(palette.secondary, 0.95);
      // Over the tunic, shoulder to hip: at 0.12 the draped cloth covered all but a corner of it. The Inca
      // army keeps it under the red V of the yoke, which is its chest mark.
      const sash = addMesh(new THREE.BoxGeometry(0.07, incaArmy ? 0.4 : 0.5, 0.02), sashMat, 'attire_andean_sash');
      sash.rotation.z = 0.6;
      attach('spine_03', sash, new THREE.Vector3(spine.x, spine.y - 0.02, spine.z + (incaArmy ? 0.12 : 0.185)));
    }
    if (spec.pectoral && spine) {
      // Wari: the chest and back plates form one cuirass joined over the shoulders (Museo Larco
      // ML301403). The plates sit outside the tunic; an earlier version buried the chest disc inside it.
      const plateMat = metalMat ?? makeMaterial(palette.accent, 0.55);
      const plateProfile = [
        [0.15, 0],
        [0.145, 0.022],
        [0.11, 0.046],
        [0, 0.052],
      ].map(([x, y]) => new THREE.Vector2(x, y));
      const plate = (): THREE.BufferGeometry | null =>
        mergePieces([
          new THREE.LatheGeometry(plateProfile, 20),
          new THREE.TorusGeometry(0.145, 0.011, 6, 22).rotateX(Math.PI / 2),
          new THREE.SphereGeometry(0.04, 10, 6).scale(1, 0.6, 1).translate(0, 0.05, 0),
        ]);
      const chestGeometry = plate();
      if (chestGeometry) {
        const chest = addMesh(chestGeometry, plateMat, 'attire_andean_pectoral');
        chest.rotation.x = Math.PI / 2;
        attach('spine_03', chest, new THREE.Vector3(spine.x, spine.y + 0.06, spine.z + 0.19));
        const back = addMesh(chestGeometry.clone(), plateMat, 'attire_andean_backplate');
        back.rotation.x = -Math.PI / 2;
        attach('spine_03', back, new THREE.Vector3(spine.x, spine.y + 0.06, spine.z - 0.19));
      }
      const strapPieces: THREE.BufferGeometry[] = [];
      for (const side of [-1, 1]) {
        // Two straps in one merged mesh: identical pieces, one draw call.
        strapPieces.push(new THREE.BoxGeometry(0.045, 0.03, 0.44).translate(side * 0.09, 0.235, -0.01));
      }
      const strapGeometry = mergePieces(strapPieces);
      if (strapGeometry) {
        const straps = addMesh(strapGeometry, plateMat, 'attire_andean_pectoral_strap');
        attach('spine_03', straps, new THREE.Vector3(spine.x, spine.y, spine.z));
      }
    }
    if (spec.helmet && soldier && headBone && metalMat) {
      // Conical metal helmet with a rim and a top knob; the dossier documents the conical shape. It is a
      // fitted cap that rises to a point, not a plain cone: a straight cone narrower than the skull sank
      // into the crown and only its tip showed.
      const fit = headFit(male);
      const [cap, rim] = fittedCap(fit, fit.crown + 0.11, fit.radius * 1.05, 0.014);
      const helmetGeometry = mergePieces([
        cap,
        rim,
        new THREE.SphereGeometry(0.026, 8, 6).translate(0, fit.crown + 0.112, fit.centreZ),
      ]);
      if (helmetGeometry) {
        const helmet = addMesh(helmetGeometry, metalMat, 'attire_andean_helmet');
        attach('Head', helmet, headBone);
      }
    }
    if (spec.crescent && soldier && headBone && metalMat) {
      // The half-disc stands on the brow, facing forward, and rises a hand above the crown.
      const fit = headFit(male);
      const plate = new THREE.CylinderGeometry(0.15, 0.15, 0.012, 18, 1, false, Math.PI / 2, Math.PI)
        .rotateX(Math.PI / 2)
        .translate(0, fit.brow + 0.07, fit.centreZ + fit.radius + 0.012);
      const band = new THREE.TorusGeometry(fit.radius * 1.02, 0.014, 5, 20)
        .rotateX(Math.PI / 2)
        .translate(0, fit.brow + 0.07, fit.centreZ);
      const crescentGeometry = mergePieces([plate, band]);
      if (crescentGeometry) {
        const crescent = addMesh(crescentGeometry, metalMat, 'attire_andean_crescent');
        attach('Head', crescent, headBone);
      }
    }
    if (spec.backflap && soldier && spine) {
      // Trapezoidal back armour, wider at the bottom, hanging behind the tunic. The dossier documents the
      // shape and calls it armour on the tunic, not the material: a contrasting textile panel reads at the
      // RTS zoom, and a shade of the tunic would disappear against the back.
      const backflapMat = makeMaterial(natural ? naturalDye(palette.accent) : palette.secondary, 0.95);
      const backflap = addMesh(trapezoidPlate(0.26, 0.38, 0.4, 0.035), backflapMat, 'attire_andean_backflap');
      attach('spine_03', backflap, new THREE.Vector3(spine.x, spine.y - 0.1, spine.z - 0.18));
    }
    if (spec.ear && (!ranked || look?.metalEars) && headBone && metalMat) {
      const spoolGeometry = earSpoolGeometry();
      if (spoolGeometry) {
        const ears = addMesh(spoolGeometry, metalMat, 'attire_andean_ear');
        attach('Head', ears, headBone);
      }
    }
    if (soldier && pelvis && spec.belt && !ranked) {
      const beltMat = makeMaterial(look ? look.sash : palette.accent, 0.9);
      // A sash around the waist of the tunic, measured on the shared body: the narrowest band is 0.25 above
      // the pelvis, ~0.18 (male) / 0.15 (female) half-wide, 0.13 half-deep and 3.5 cm forward of the spine.
      // It rides the waist bone so it bends with the torso; a 0.26 ring on the pelvis at chest height floated
      // off the body as soon as the unit leaned into a run or a swing.
      const beltGeometry = new THREE.CylinderGeometry(1, 1, 0.05, 20).scale(male ? 0.195 : 0.165, 1, 0.14);
      const belt = addMesh(beltGeometry, beltMat, 'attire_andean_belt');
      attach('spine_02', belt, new THREE.Vector3(pelvis.x, pelvis.y + 0.24, pelvis.z + 0.035));
    }
    // Xerez: the Inca slingers carried a rodela of narrow boards too.
    if ((soldier || (ranked && incaArmy)) && boneL && spec.shield) {
      // Wooden disc and stone umbo in one vertex-coloured mesh: still reads as two materials, one draw.
      const shieldGeometry = mergeColoredGeometry(
        look?.squareShield
          ? squareShield()
          : [
              [rodela(), new THREE.Color(0x7a4a2a)],
              [new THREE.SphereGeometry(0.035, 10, 6).translate(0, 0.055, 0), stoneMat.color],
            ],
      );
      if (shieldGeometry) {
        // Grip it at the hand, facing forward and a little outward: the old piece hung 0.28 below the
        // wrist and faced sideways, so it read as a plate floating at the thigh. The shield sits outboard
        // of the arm (the direction from the spine to the hand), so a swing carries it beside the torso
        // instead of through it.
        shieldGeometry.rotateX(Math.PI / 2);
        const shield = addMesh(shieldGeometry, vertexMaterial(0.92), 'attire_andean_shield');
        shield.rotation.y = 0.55;
        const outward = spine
          ? new THREE.Vector3(boneL.x - spine.x, 0, boneL.z - spine.z).normalize()
          : new THREE.Vector3(1, 0, 0);
        attach(
          'hand_l',
          shield,
          new THREE.Vector3(boneL.x + outward.x * 0.1, boneL.y - 0.05, boneL.z + outward.z * 0.1),
        );
      }
    }
    if (soldier && hand) {
      // One rigid weapon under a grip group, built like the musket: the shaft runs down local -Z, so the
      // per-frame grip only has to orient the group and the head can never drift off its handle. The two
      // meshes keep their names: the hero shows/hides them, and both stay out of the merged gear draw.
      const shaft = new THREE.Mesh(
        trackGeometry(new THREE.CylinderGeometry(0.018, 0.022, 0.62, 8).rotateX(Math.PI / 2).translate(0, 0, -0.25)),
        woodMat,
      );
      shaft.name = 'attire_andean_macana';
      const macanaHeadMat = spec.macanaHead === 'stone' || natural ? stoneMat : makeMaterial(palette.accent, 0.9);
      // Six-point stone head crossed on two planes, so it reads as a star from the front and from the RTS
      // camera instead of disappearing edge-on.
      const plaque = starPlate(0.105, 0.05, 6, 0.05);
      const macanaHeadGeometry = mergePieces([plaque, plaque.clone().rotateX(Math.PI / 2)]);
      if (macanaHeadGeometry) {
        const macanaHead = new THREE.Mesh(trackGeometry(macanaHeadGeometry), macanaHeadMat);
        macanaHead.name = 'attire_andean_macana_head';
        macanaHead.position.z = -0.56;
        const grip = new THREE.Group();
        grip.name = 'attire_andean_weapon';
        grip.add(shaft, macanaHead);
        enableShadows(grip);
        // The same rest basis the per-frame grip keeps: head up, tipped 10° forward.
        grip.quaternion.setFromRotationMatrix(
          new THREE.Matrix4().lookAt(new THREE.Vector3(), ANDEAN_REST_AIM, ANDEAN_REST_UP),
        );
        attach('hand_r', grip, new THREE.Vector3(hand.x, hand.y, hand.z));
        weapon = andeanWeaponGrip(rig, grip);
      }
    }
    if (role === 'ranged' && spec.bow) {
      const held = mergeColoredGeometry(bowPieces());
      if (held && boneL) attach('hand_l', addMesh(held, vertexMaterial(0.85), 'attire_andean_bow'), boneL);
      const sheaf = mergeColoredGeometry(arrowSheafPieces(new THREE.Color(palette.accent)));
      if (sheaf && spine) {
        const at = new THREE.Vector3(spine.x, spine.y, spine.z - 0.17);
        attach('spine_03', addMesh(sheaf, vertexMaterial(0.9), 'attire_andean_arrows'), at);
      }
    } else if (role === 'ranged' && hand) {
      // The warak'a hangs from the hand at rest: two thin braided cords down to a woven pouch with its stone.
      // A flat ring at the hand read as a floating hoop from the RTS camera.
      const slingGeometry = mergeColoredGeometry(andeanSlingPieces(new THREE.Color(palette.accent)));
      if (slingGeometry) {
        const sling = addMesh(slingGeometry, vertexMaterial(0.95), 'attire_andean_sling');
        attach('hand_r', sling, new THREE.Vector3(hand.x, hand.y - 0.04, hand.z));
      }
      // The stone bag on the left hip, clear of the sling hand: a slinger carried his ammunition, and the full bag is what tells him from
      // a worker or a scout at a glance (the sling itself is a few braided cords).
      const pelvis = bonePosition('pelvis');
      if (pelvis) {
        const stoneColor = new THREE.Color(0x8a8172);
        const bagGeometry = mergeColoredGeometry([
          [
            new THREE.SphereGeometry(0.075, 10, 7).scale(0.9, 1.05, 0.62),
            ranked ? new THREE.Color(0x6f5841) : new THREE.Color(palette.secondary).multiplyScalar(0.85),
          ],
          [
            new THREE.CylinderGeometry(0.069, 0.069, 0.035, 10, 1, true).scale(0.9, 1, 0.62),
            new THREE.Color(ranked ? 0xa98a55 : palette.accent),
          ],
          [new THREE.SphereGeometry(0.03, 6, 4).translate(-0.02, 0.07, 0), stoneColor],
          [
            new THREE.SphereGeometry(0.026, 6, 4).translate(0.025, 0.068, 0.005),
            stoneColor.clone().multiplyScalar(0.85),
          ],
        ]);
        if (bagGeometry) {
          const bag = addMesh(bagGeometry, vertexMaterial(0.95), 'attire_andean_stone_bag');
          attach('pelvis', bag, new THREE.Vector3(pelvis.x + 0.19, pelvis.y - 0.04, pelvis.z + 0.02));
        }
      }
    }
  }

  // Inca field infantry: a quilted cotton helmet, the red V yoke and usuta sandals. The dossier
  // documents the uncu, padded protection, rodela and porra; the exact pattern is an abstraction.
  if (incaArmy && palette && (fighter || role === 'ranged')) {
    const headBone = bonePosition('Head');
    const spineBone = bonePosition('spine_03');
    const cream = new THREE.Color(0xe0d2b4);
    // The quilted cotton cap covers the skull from the brow to the crown, so the hair goes under it. Only the
    // infantry wears it: the slinger keeps his hair and the band with the sling wound round it.
    if (helmeted) show(male ? 'Hair_m' : 'Hair_f', false);
    if (headBone && helmeted) {
      const fit = headFit(male);
      // An ellipsoidal cap on the measured skull, not a hemisphere on the bone: the old 0.145 dome with
      // three hoops sat on the crown like a bowl and left the hair showing under its rim.
      const [cap, rim] = fittedCap(fit, fit.crown, fit.radius);
      const seam = new THREE.TorusGeometry(fit.radius * 0.94, 0.009, 4, 18).rotateX(Math.PI / 2);
      seam.scale(1, 1, 1.1).translate(0, fit.brow + (fit.crown - fit.brow) * 0.45, fit.centreZ);
      const helmet = mergeColoredGeometry([
        [cap, cream],
        [rim, cream],
        [seam, cream],
      ]);
      if (helmet) {
        const mat = makeMaterial(0xffffff, 0.95);
        mat.vertexColors = true;
        const mesh = new THREE.Mesh(trackGeometry(helmet), mat);
        mesh.name = 'attire_andean_padded_helmet';
        enableShadows(mesh);
        attach('Head', mesh, headBone);
      }
    }
    // Dressed by rank, the yoke is woven in the cloth of those who wear one.
    if (spineBone && !ranked) {
      const red = new THREE.Color(palette.secondary);
      const yoke = mergeColoredGeometry([
        [new THREE.BoxGeometry(0.075, 0.32, 0.012).rotateZ(0.38).translate(-0.06, 0, 0.16), red],
        [new THREE.BoxGeometry(0.075, 0.32, 0.012).rotateZ(-0.38).translate(0.06, 0, 0.16), red],
      ]);
      if (yoke) {
        const mat = makeMaterial(0xffffff, 0.95);
        mat.vertexColors = true;
        const mesh = new THREE.Mesh(trackGeometry(yoke), mat);
        mesh.name = 'attire_andean_yoke';
        enableShadows(mesh);
        attach('spine_03', mesh, spineBone);
      }
    }
    for (const side of ['l', 'r'] as const) {
      const foot = bone(`foot_${side}`);
      const usuta = foot && usutaPieces(root, side);
      const sandal = usuta && mergeColoredGeometry(usuta);
      if (!foot || !sandal) continue;
      const mat = makeMaterial(0xffffff, 0.92);
      mat.vertexColors = true;
      const mesh = new THREE.Mesh(trackGeometry(sandal), mat);
      mesh.name = `attire_andean_sandal_${side}`;
      enableShadows(mesh);
      foot.add(mesh);
    }
  }

  /**
   * The tunic and the skirt/wrap are shells derived from the same body (`scripts/build_human_base.mjs`),
   * offset 3–4 cm along the normals and clipped to their volumes. Where the body bulges through them it
   * showed bare skin, so paint the covered vertices in the garment's own colour (weave × its tinted
   * material). The boxes come from the posed garment vertices, so the classification also follows the
   * hero's longer uncu and the chasqui skirt without a per-variant constant.
   */
  // The folds' shade darkens the cloth by about a tenth on average, so the body under it is painted to match.
  const weave = natural ? new THREE.Color(NATURAL_WEAVE).multiplyScalar(0.88).getHex() : COTTON_WEAVE;
  const paintAndeanGarments = (): BodyPaintHandle<AndeanPaintRegion> | null => {
    root.updateMatrixWorld(true);
    const body = root.getObjectByName(male ? 'Body_m' : 'Body_f') as THREE.SkinnedMesh | null;
    const tunic = root.getObjectByName(male ? 'attire_tunic_m' : 'attire_tunic_f') as THREE.Mesh | null;
    const lower = root.getObjectByName(chasqui && !male ? 'attire_skirt_chasqui_f' : lowerName) as THREE.Mesh | null;
    if (!body?.isSkinnedMesh || !tunic?.isMesh || !lower?.isMesh) return null;
    body.skeleton.update();
    /**
     * The garment's posed world box at dressing time. The tunic and skirt are skinned meshes in their own
     * bind spaces (the exported tunic is not in the body's axis order), so a raw geometry box is wrong;
     * asking the skeleton for the posed vertices puts them in the same space as the body's painted vertices.
     */
    const posedBox = (mesh: THREE.Mesh): THREE.Box3 => {
      const box = new THREE.Box3();
      const skinned = mesh as THREE.SkinnedMesh;
      const position = mesh.geometry.getAttribute('position');
      if (!skinned.isSkinnedMesh || !position) return box;
      const point = new THREE.Vector3();
      for (let i = 0; i < position.count; i++) {
        skinned.getVertexPosition(i, point).applyMatrix4(skinned.matrixWorld);
        box.expandByPoint(point);
      }
      return box.expandByScalar(0.01);
    };
    const tunicBox = posedBox(tunic);
    const lowerBox = posedBox(lower);
    const mean = new THREE.Color(NATURAL_WEAVE);
    const painted = (part: ClothPart): THREE.Color | null => {
      if (!look?.painted) return null;
      const ground = new THREE.Color(designGround(look.painted, part));
      return ground.setRGB(ground.r / mean.r, ground.g / mean.g, ground.b / mean.b);
    };
    const tunicTint = painted('tunic') ?? (tunic.material as THREE.MeshStandardMaterial).color.clone();
    const skirtTint = painted('lower') ?? (lower.material as THREE.MeshStandardMaterial).color.clone();
    garmentTints = { tunic: tunicTint, skirt: skirtTint };
    /**
     * The skirt's lowest vertex is not a flat hem: it dips at the sides and rises at the front. Sampling it
     * per angular bin around the pelvis lets the thigh paint stop above the local hem instead of above the
     * global lowest point, which left a cloth-coloured band on the bare thigh.
     */
    const HEM_BINS = 24;
    const pelvis = root.getObjectByName('pelvis');
    const hip = pelvis
      ? pelvis.getWorldPosition(new THREE.Vector3())
      : new THREE.Vector3().addVectors(lowerBox.min, lowerBox.max).multiplyScalar(0.5);
    const hem = new Array<number>(HEM_BINS).fill(Infinity);
    const hemBin = (point: THREE.Vector3): number => {
      const angle = Math.atan2(point.z - hip.z, point.x - hip.x);
      return Math.floor(((angle + Math.PI) / (Math.PI * 2)) * HEM_BINS) % HEM_BINS;
    };
    const skirt = lower as THREE.SkinnedMesh;
    const skirtPosition = lower.geometry.getAttribute('position');
    if (skirt.isSkinnedMesh && skirtPosition) {
      const point = new THREE.Vector3();
      for (let i = 0; i < skirtPosition.count; i++) {
        skirt.getVertexPosition(i, point).applyMatrix4(lower.matrixWorld);
        const bin = hemBin(point);
        hem[bin] = Math.min(hem[bin], point.y);
      }
    }
    // A low-poly skirt can leave a bin without a hem vertex; borrow the nearest finite bin, then fall
    // back to the global lowest vertex rather than treating the gap as a higher hem.
    for (let i = 0; i < HEM_BINS; i++) {
      if (Number.isFinite(hem[i])) continue;
      for (let step = 1; step < HEM_BINS; step++) {
        const before = hem[(i - step + HEM_BINS) % HEM_BINS];
        const after = hem[(i + step) % HEM_BINS];
        if (Number.isFinite(before)) {
          hem[i] = before;
          break;
        }
        if (Number.isFinite(after)) {
          hem[i] = after;
          break;
        }
      }
      if (!Number.isFinite(hem[i])) hem[i] = lowerBox.min.y;
    }
    const hemAt = (point: THREE.Vector3): number => hem[hemBin(point)];
    /**
     * The uncu is sleeveless: only the cap of the upper arm at the shoulder joint belongs to the tunic.
     * The rest of the upper arm stays skin, so the paint no longer draws a short sleeve.
     */
    const SHOULDER_PAINT = 0.04;
    const shoulder = { l: -Infinity, r: -Infinity };
    for (const side of ['l', 'r'] as const) {
      const bone = root.getObjectByName(`upperarm_${side}`);
      if (bone) shoulder[side] = bone.getWorldPosition(new THREE.Vector3()).y;
    }
    // The volume alone also catches a hand hanging inside the tunic's box (the arms are down in the bind
    // pose) and a calf inside the skirt's box, so the dominant bone gates each region. The skirt is the
    // outer layer at the waist and wins the overlap. Only the hero's uncu reaches below the wrap
    // (`tunicBox.min.y`); its leg bones join the tunic region, while the worker's thigh stays outside it
    // so a hip vertex inside the tunic box is not painted with the tunic colour over bare skin.
    const skirtBones = /^(pelvis|thigh_[lr]|spine_01|spine_02)$/;
    const longTunic = tunicBox.min.y < lowerBox.min.y - 0.02;
    const tunicBones = longTunic
      ? /^(spine_0[123]|clavicle_[lr]|upperarm_[lr]|pelvis|thigh_[lr])$/
      : /^(spine_0[123]|clavicle_[lr]|upperarm_[lr])$/;
    // The low-poly skull breaks through the low-poly hair in bald patches: what lies right under it takes its colour.
    const hairMesh = root.getObjectByName(male ? 'Hair_m' : 'Hair_f') as THREE.SkinnedMesh | null;
    const strands: THREE.Vector3[] = [];
    if (natural && hairMesh?.isSkinnedMesh && hairMesh.visible) {
      const count = hairMesh.geometry.getAttribute('position').count;
      for (let i = 0; i < count; i++) {
        strands.push(hairMesh.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(hairMesh.matrixWorld));
      }
    }
    const toHead = root.getObjectByName('Head')?.matrixWorld.clone().invert();
    const local = new THREE.Vector3();
    const underHair = (point: THREE.Vector3): boolean => {
      if (!strands.length || !toHead) return false;
      local.copy(point).applyMatrix4(toHead);
      // The brow and the face stay bare whatever lock falls over them.
      if (local.z > 0.05 && local.y < 0.205) return false;
      return strands.some((strand) => strand.distanceToSquared(point) < 0.03 * 0.03);
    };
    const regionOf = (bone: string, point: THREE.Vector3): AndeanPaintRegion | null => {
      const arm = /^upperarm_([lr])$/.exec(bone);
      if (arm && point.y < shoulder[arm[1] as 'l' | 'r'] - SHOULDER_PAINT) return null;
      if (skirtBones.test(bone) && lowerBox.containsPoint(point)) {
        const thigh = /^thigh_([lr])$/.exec(bone);
        // Stay skin below the local hem; a long uncu falls through to the tunic region below.
        if (!thigh || point.y >= hemAt(point) + 0.02) return 'skirt';
      }
      if (tunicBones.test(bone) && tunicBox.containsPoint(point)) return 'tunic';
      return null;
    };
    return paintBodyUnderGarments(
      body,
      `andean:${variant}`,
      { tunic: tintedCotton(tunicTint, weave), skirt: tintedCotton(skirtTint, weave), hair: SCALP },
      (bone, point) => regionOf(bone, point) ?? (bone === 'Head' && underHair(point) ? 'hair' : null),
      { dominant: true, sink: look ? { tunic: 0.02, skirt: look.painted ? 0.055 : 0.02 } : undefined },
    );
  };

  // The variant is final: merge the static body parts and the rigid gear into a few skinned draws.
  // Anything whose visibility changes at runtime (the tool, the net, the carry bundle and the pieces
  // the hero hides or re-shows) keeps its own draw.
  // The cotton shade is baked into the merged garment colours, so it is part of the shared-geometry key.
  const consolidated = consolidateRig(root, { dynamic: WORKER_DYNAMIC_PARTS, cacheKey: `${variant}${shadeKey}` });
  tools.ownedGeometries.push(...consolidated.geometries);
  tools.ownedMaterials.push(...consolidated.materials);
  // The body stays its own textured draw, so painting it here does not feed the merged garment geometry.
  const clothPaint = paintAndeanGarments();
  // Only the body is in the shadow pass: from the RTS camera the hair, garments and gear add nothing to its
  // shadow, and skinned meshes cannot be instanced, so each part was a shadow-pass draw per unit.
  bodyOnlyShadows(root);

  return {
    setCarrying(next: boolean, _color?: number, resource?: string): void {
      const nextLoad = next ? (resource ?? null) : null;
      if (next === carrying && nextLoad === load) return;
      carrying = next;
      load = nextLoad;
      syncTool();
    },
    setTask(next: RigClipState): void {
      task = next;
      syncTool();
    },
    setGatherKind(kind: string | null): void {
      if (kind === gatherKind) return;
      gatherKind = kind;
      syncTool();
    },
    setNetInHand(inHand: boolean): void {
      if (inHand === netInHand) return;
      netInHand = inHand;
      syncTool();
    },
    setClothColors(clothTint: number): void {
      // The hero's consolidated cloth multiplies the palette tints already baked into its vertex colours,
      // so the body under it needs weave × palette tint × the new cloth tint, not just the accent.
      if (!clothPaint || !garmentTints) return;
      const cloth = new THREE.Color(clothTint);
      clothPaint.setColors({
        tunic: tintedCotton(garmentTints.tunic.clone().multiply(cloth), weave),
        skirt: tintedCotton(garmentTints.skirt.clone().multiply(cloth), weave),
        hair: SCALP,
      });
    },
    update(): void {
      weapon?.update(task);
    },
    onDeath(): void {
      weapon?.release();
    },
    dispose(): void {
      disposeAttire();
    },
  };
}
