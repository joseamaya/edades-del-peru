import * as THREE from 'three';
import type { RigClipState, RigVariant } from '../model/defs/modelAssets';
import {
  EARLY_SPANISH_COAT,
  EARLY_SPANISH_TROUSERS,
  postColonialWeaponFor,
  type PostColonialRole,
  type PostColonialSpec,
} from '../model/defs/postColonialCharacters';
import type { RigInstance } from './RigInstance';
import type { RigVariantHandle } from './rigVariants';
import {
  bodyOnlyShadows,
  boneToRoot,
  createRigAttireTools,
  extrudedPlate,
  mergeColoredGeometry,
  showSharedHumanoidBody,
  type RigAttireTools,
} from './rigAttire';
import { consolidateRig } from './modelConsolidation';
import { paintBodyUnderGarments, type PaintRegion } from './bodyPaint';
import { createWorkerLoad, workerLoadFor, type WorkerLoad, type WorkerLoadHandle } from './workerLoads';
import type { WorkTool } from '../campaign/types';
import { HEAD_FIT, andeanSlingPieces } from './workerAttire';
import { isRebeldeSlinger } from '../model/defs/rebeldeCharacters';

export { EARLY_SPANISH_COAT };

/** The white crossbelts sit on the coat's yoke, whose chest is ~0.21 in front of the spine bone. */
const CROSSBELT_Z = 0.218;
/** Undyed grey-brown wool of the friar's habit, cowl and sleeves. */
const FRIAR_HABIT = 0x6a5a48;
/** The knotted cord at the friar's waist. */
const FRIAR_CORD = 0xe0d6c0;
/** Knitted wool stockings under the civilian breeches. */
const CIVILIAN_STOCKINGS = 0xb8ab90;

/**
 * Shared uniform dresser for the documented post-1532 cultures and the m7 rebels.
 * Coat/hat/weapon colours and silhouettes follow the abstractions in
 * `docs/historia/atuendos.md` §3–4; no new historical claim is introduced.
 *
 * The worker tunic is the coat/doublet; the dresser adds the period lower
 * garments, headwear, belt/bandolier and the era's firearm as bone attachments.
 * This keeps the proven shared skeleton and clips untouched.
 */
export function dressUniform(
  rig: RigInstance,
  variant: RigVariant,
  spec: PostColonialSpec,
  role: PostColonialRole,
): RigVariantHandle {
  const armed = role === 'soldier' || role === 'ranged';
  const civilian = role === 'worker' || role === 'scout' || role === 'missionary';
  const root = rig.root;
  const male = variant.endsWith('_m');
  // 1532–1572 is a field kit (buff wool, leather, steel), not the 18th-century Bourbon blue.
  const earlySpanish = spec.hat === 'morion';
  // The 1780 rebels' line infantry fought with the pike/sling it could make, not with the royal musket:
  // the firearm is reserved for the ranged role.
  const weaponKind = postColonialWeaponFor(role, spec.weapon, variant.startsWith('rebelde_'));
  const rebel = variant.startsWith('rebelde_');
  const missionary = role === 'missionary';
  // Workers and scouts wear civilian clothes where the side declares them, not the army's coat colour.
  const plainClothes = (role === 'worker' || role === 'scout') && !earlySpanish;
  const coatColor = missionary
    ? FRIAR_HABIT
    : plainClothes && spec.civilianCoat !== undefined
      ? spec.civilianCoat
      : earlySpanish
        ? EARLY_SPANISH_COAT
        : spec.coat;
  const trouserColor = earlySpanish
    ? EARLY_SPANISH_TROUSERS
    : plainClothes && spec.civilianLower !== undefined
      ? spec.civilianLower
      : spec.trousers;
  const tools = createRigAttireTools(root);
  const { track, material, tint, show, bonePosition, attach, dispose } = tools;

  showSharedHumanoidBody(root, male);
  const tunic = male ? 'attire_tunic_m' : 'attire_tunic_f';
  tint(tunic, coatColor);
  // The tunic's brown weave multiplies the cloth's colour: beside plain sleeves and shoulders it patches a white coat.
  if (!civilian && (spec.hat === 'kepi' || spec.hat === 'felt')) {
    const cloth = (root.getObjectByName(tunic) as THREE.Mesh | undefined)?.material as THREE.MeshStandardMaterial;
    if (cloth) cloth.map = null;
  }
  // The coat covers the hips; the period breeches/trousers replace the Andean lower cloth. A civilian woman
  // keeps the long skirt (the saya, the rebels' wool pollera) and the friar's habit falls to the ankles; the
  // skirt is the skinned cloth, so it follows the stride instead of a rigid tube the knees cut through.
  const skirtShown = civilian && (!male || missionary);
  show('attire_skirt_f', skirtShown);
  show('attire_wrap_m', false);
  if (skirtShown)
    tint('attire_skirt_f', missionary ? FRIAR_HABIT : civilianSkirtColor(earlySpanish, rebel, trouserColor));
  root.updateMatrixWorld(true);

  const spine = bonePosition('spine_03');
  const pelvis = bonePosition('pelvis');
  // Felt hats sit on the skull, not on top of it: the band just over the brow and a crown wide enough to
  // take the hair (the shared male hair rises ~3 cm over the crown). Measured on the skinned head.
  const fit = HEAD_FIT[male ? 'm' : 'f'];
  const hatBase = fit.brow + 0.06;
  const hatCrownRadius = fit.radius * 1.28;
  const hatTop = fit.crown + (male ? 0.06 : 0.05);
  const head = bonePosition('Head');
  const hand = bonePosition('hand_r');
  const coatMat = material(coatColor, 0.95);
  const leatherMat = material(0x2a1e16, 0.92);
  const trouserMat = material(trouserColor, 0.95);

  /** A rigid tapered sleeve around one limb bone; the bone animation carries it. */
  const limbTube = (
    boneName: string,
    childName: string,
    rTop: number,
    rBottom: number,
    materialRef: THREE.Material,
    name: string,
    from = 0,
    to = 1,
  ): THREE.Mesh | null => {
    const a = bonePosition(boneName);
    const b = bonePosition(childName);
    if (!a || !b) return null;
    const full = b.clone().sub(a);
    const length = full.length() * (to - from);
    if (length < 0.02) return null;
    const dir = full.clone().normalize();
    const center = a.clone().addScaledVector(full, (from + to) / 2);
    const mesh = new THREE.Mesh(track(new THREE.CylinderGeometry(rTop, rBottom, length, 10, 1, true)), materialRef);
    mesh.name = name;
    mesh.position.copy(center);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    attach(boneName, mesh, center);
    return mesh;
  };

  const gearMat = material(0xffffff, 0.8, 0.15);
  gearMat.vertexColors = true;
  const metalGearMat = material(0xffffff, 0.35, 0.7);
  metalGearMat.vertexColors = true;
  /** Merge one bone's equipment into a single vertex-coloured draw. */
  const mergeGear = (
    parts: [THREE.BufferGeometry, number][],
    boneName: string,
    position: THREE.Vector3,
    name: string,
    meshMaterial: THREE.MeshStandardMaterial = gearMat,
  ): THREE.Mesh | null => {
    const source = parts.map(
      ([geometry, color]) => [geometry, new THREE.Color(color)] as [THREE.BufferGeometry, THREE.Color],
    );
    const merged = mergeColoredGeometry(source);
    if (!merged) return null;
    const mesh = new THREE.Mesh(track(merged), meshMaterial);
    mesh.name = name;
    attach(boneName, mesh, position);
    return mesh;
  };

  if (spine) {
    if (spec.sidearm === 'sword' && armed) {
      const scabbard = new THREE.Mesh(track(new THREE.BoxGeometry(0.025, 0.55, 0.04)), leatherMat);
      scabbard.name = 'attire_post_sword';
      scabbard.rotation.z = 0.35;
      attach('spine_03', scabbard, new THREE.Vector3(spine.x + 0.2, spine.y - 0.28, spine.z + 0.08));
    }
  }

  /** A ball over a joint, so a rigid sleeve or leg never opens a gap of skin when the limb bends. */
  const jointCap = (boneName: string, radius: number, materialRef: THREE.Material, name: string): void => {
    const at = bonePosition(boneName);
    if (!at) return;
    const mesh = new THREE.Mesh(track(new THREE.SphereGeometry(radius, 8, 6)), materialRef);
    mesh.name = name;
    mesh.position.copy(at);
    attach(boneName, mesh, at);
  };

  /** The seat of the breeches/trousers: it closes the hip between the coat and the legs. */
  const breechesSeat = (): void => {
    if (!pelvis) return;
    const seat = new THREE.Mesh(
      track(new THREE.CylinderGeometry(male ? 0.18 : 0.19, male ? 0.19 : 0.2, 0.26, 18, 1, false)),
      trouserMat,
    );
    seat.scale.set(1, 1, 0.78);
    seat.name = 'attire_post_seat';
    const seatAt = new THREE.Vector3(pelvis.x, pelvis.y - 0.07, pelvis.z + 0.06);
    seat.position.copy(seatAt);
    attach('pelvis', seat, seatAt);
  };

  /** Shoes over the whole foot: heel, instep and toe follow the foot and ball bones. */
  const shoes = (side: string): void => {
    jointCap(`foot_${side}`, 0.07, leatherMat, `attire_post_heel_${side}`);
    limbTube(`foot_${side}`, `ball_${side}`, 0.066, 0.058, leatherMat, `attire_post_shoe_${side}`, 0, 1);
    jointCap(`ball_${side}`, 0.056, leatherMat, `attire_post_toe_${side}`);
  };

  const feltHat = (color: number, ribbon: number, ribbonHeight: number, name: string): void => {
    if (!head) return;
    // A broad brim that droops a little at the edge and a rounded crown over the hair, not a top hat.
    const brimRadius = 0.24;
    const brim = new THREE.CylinderGeometry(brimRadius, brimRadius, 0.02, 24);
    const brimPosition = brim.getAttribute('position');
    for (let i = 0; i < brimPosition.count; i++) {
      const d = Math.hypot(brimPosition.getX(i), brimPosition.getZ(i));
      const t = Math.max(0, (d - hatCrownRadius) / (brimRadius - hatCrownRadius));
      brimPosition.setY(i, brimPosition.getY(i) - 0.035 * t * t);
    }
    brim.computeVertexNormals();
    brim.translate(0, hatBase, fit.centreZ);
    const crownHeight = hatTop - hatBase;
    const crown = new THREE.LatheGeometry(
      [
        [hatCrownRadius, 0],
        [hatCrownRadius * 0.97, crownHeight * 0.55],
        [hatCrownRadius * 0.86, crownHeight * 0.88],
        [hatCrownRadius * 0.5, crownHeight],
        [0, crownHeight],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
      16,
    );
    crown.translate(0, hatBase, fit.centreZ);
    const band = new THREE.CylinderGeometry(hatCrownRadius * 1.01, hatCrownRadius * 1.01, ribbonHeight, 16, 1, true);
    band.translate(0, hatBase + 0.008 + ribbonHeight / 2, fit.centreZ);
    mergeGear(
      [
        [brim, color],
        [crown, color],
        [band, ribbon],
      ],
      'Head',
      new THREE.Vector3(head.x, head.y, head.z),
      name,
    );
  };

  // A civilian man wears knee breeches over the bare Andean body, which read as undressed: the Spanish and
  // the realistas over wool stockings and shoes, the 1780 rebels barefoot below the knee (presentation
  // abstraction of the period's calzón; no specific garment is documented).
  if (civilian && male && !missionary) {
    breechesSeat();
    for (const side of ['l', 'r']) {
      limbTube(`thigh_${side}`, `calf_${side}`, 0.15, 0.1, trouserMat, `attire_post_breeches_${side}`, -0.12, 1.04);
      jointCap(`calf_${side}`, 0.094, trouserMat, `attire_post_knee_${side}`);
      if (!rebel && !spec.barefoot) {
        limbTube(
          `calf_${side}`,
          `foot_${side}`,
          0.082,
          0.064,
          material(CIVILIAN_STOCKINGS, 0.95),
          `attire_post_stocking_${side}`,
          0,
          0.95,
        );
        shoes(side);
      }
    }
  }

  if (hand && isRebeldeSlinger(variant)) {
    const sling = mergeColoredGeometry(andeanSlingPieces(new THREE.Color(spec.trim)));
    if (sling) {
      const mesh = new THREE.Mesh(track(sling), gearMat);
      mesh.name = 'attire_post_sling';
      attach('hand_r', mesh, new THREE.Vector3(hand.x, hand.y - 0.04, hand.z));
    }
  }

  if (role === 'scout' && spine) {
    if (rebel) {
      // The rebel runner: a short striped poncho over the shoulders and the chuspa (woven coca bag) at the hip.
      // The warp stripes run down the cloth, front and back, as on a woven poncho.
      const poncho = new THREE.CylinderGeometry(0.12, 0.3, 0.46, 16, 1, false);
      poncho.scale(1, 1, 0.72);
      const ponchoParts: [THREE.BufferGeometry, number][] = [[poncho.translate(0, -0.04, 0), REBEL_PONCHO]];
      for (const x of [-0.09, 0.09]) {
        for (const z of [1, -1]) {
          const stripe = new THREE.BoxGeometry(0.028, 0.4, 0.01);
          stripe.rotateX(-z * 0.33).translate(x, -0.05, z * 0.155);
          ponchoParts.push([stripe, 0xd8c39c]);
        }
      }
      mergeGear(ponchoParts, 'spine_03', new THREE.Vector3(spine.x, spine.y + 0.03, spine.z), 'attire_post_poncho');
      if (pelvis) {
        mergeGear(
          [
            [new THREE.BoxGeometry(0.14, 0.15, 0.04).translate(0, -0.03, 0), spec.trim],
            [new THREE.BoxGeometry(0.145, 0.03, 0.045).translate(0, -0.02, 0), REBEL_PONCHO],
            [new THREE.BoxGeometry(0.02, 0.42, 0.02).rotateZ(-0.5).translate(-0.1, 0.17, 0), 0x2a1e16],
          ],
          'pelvis',
          new THREE.Vector3(pelvis.x + 0.21, pelvis.y - 0.04, pelvis.z + 0.04),
          'attire_post_chuspa',
        );
      }
    } else {
      // The Spanish and realista explorer: a broad-brimmed felt hat and a short riding cape.
      const capeMat = material(trouserColor, 0.95);
      capeMat.side = THREE.DoubleSide;
      const cape = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.22, 0.33, 0.5, 14, 1, true, Math.PI * 0.3, Math.PI * 1.4)),
        capeMat,
      );
      cape.name = 'attire_post_cape';
      const capeAt = new THREE.Vector3(spine.x, spine.y - 0.04, spine.z);
      cape.position.copy(capeAt);
      attach('spine_03', cape, capeAt);
      if (head) {
        feltHat(SCOUT_HAT, spec.trim, 0.028, 'attire_post_scout_hat');
      }
    }
  }

  if (missionary && spine) {
    // The friar's habit: the coat-tinted tunic is its body and the skinned skirt its fall to the ankles; the
    // wide sleeves, the cowl at the back of the neck, the knotted cord at the waist and the cross on the chest
    // make the silhouette (the earlier plain cone read as a sack).
    const habitMat = material(FRIAR_HABIT, 0.95);
    for (const side of ['l', 'r']) {
      jointCap(`upperarm_${side}`, 0.11, habitMat, `attire_post_habit_shoulder_${side}`);
      limbTube(`upperarm_${side}`, `lowerarm_${side}`, 0.088, 0.1, habitMat, `attire_post_habit_sleeve_${side}`, 0, 1);
      jointCap(`lowerarm_${side}`, 0.098, habitMat, `attire_post_habit_elbow_${side}`);
      limbTube(`lowerarm_${side}`, `hand_${side}`, 0.1, 0.135, habitMat, `attire_post_habit_cuff_${side}`, 0, 0.82);
    }
    const neck = bonePosition('neck_01');
    const habitParts: [THREE.BufferGeometry, number][] = [];
    if (neck) {
      const cowl = new THREE.SphereGeometry(0.15, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
      cowl.scale(1, 0.75, 0.7);
      cowl.rotateX(-0.5);
      habitParts.push([cowl.translate(0, neck.y - spine.y - 0.02, -0.13), FRIAR_HABIT]);
      habitParts.push([
        new THREE.TorusGeometry(0.1, 0.035, 6, 14).rotateX(Math.PI / 2).translate(0, neck.y - spine.y - 0.04, -0.01),
        FRIAR_HABIT,
      ]);
    }
    habitParts.push([new THREE.BoxGeometry(0.035, 0.17, 0.015).translate(0, 0.04, 0.17), 0xc8a040]);
    habitParts.push([new THREE.BoxGeometry(0.12, 0.035, 0.015).translate(0, 0.07, 0.17), 0xc8a040]);
    mergeGear(habitParts, 'spine_03', new THREE.Vector3(spine.x, spine.y, spine.z), 'attire_post_habit');
    if (pelvis) {
      const cordParts: [THREE.BufferGeometry, number][] = [];
      const belt = new THREE.TorusGeometry(0.205, 0.016, 6, 22).rotateX(Math.PI / 2);
      belt.scale(1, 1, 0.82);
      cordParts.push([belt.translate(0, 0.1, 0.03), FRIAR_CORD]);
      cordParts.push([new THREE.CylinderGeometry(0.012, 0.012, 0.46, 6).translate(0.09, -0.13, 0.19), FRIAR_CORD]);
      for (const y of [-0.02, -0.14, -0.26]) {
        cordParts.push([new THREE.SphereGeometry(0.024, 6, 5).translate(0.09, y, 0.19), FRIAR_CORD]);
      }
      mergeGear(cordParts, 'pelvis', new THREE.Vector3(pelvis.x, pelvis.y, pelvis.z), 'attire_post_cord');
    }
  }

  // The worker tunic is the coat body; the shared tunic has a low neckline and no shoulders, and the earlier
  // short tubes left skin at the shoulder, elbow, hip, knee and foot. Everything below closes those gaps.
  if (!civilian) {
    const neck = bonePosition('neck_01');
    if (spine && neck) {
      // Yoke: chest, back and shoulders up to a standing collar.
      const bottom = spine.y - 0.08;
      // The trapezius rises above the neck joint: the yoke closes in a sloped shoulder line up to the collar.
      const top = neck.y + 0.07;
      const shoulderLine = neck.y - 0.03;
      const r = male ? 0.205 : 0.19;
      const profile = [
        [r * 0.98, bottom],
        [r, shoulderLine - 0.04],
        [r * 0.86, shoulderLine + 0.02],
        [r * 0.55, shoulderLine + 0.06],
        [0.085, top - 0.02],
        [0.08, top],
      ].map(([x, y]) => new THREE.Vector2(x, y - (top + bottom) / 2));
      const yoke = new THREE.LatheGeometry(profile, 18);
      yoke.scale(1, 1, male ? 0.8 : 0.9);
      const yokeMesh = new THREE.Mesh(track(yoke), coatMat);
      yokeMesh.name = 'attire_post_yoke';
      const yokeAt = new THREE.Vector3(spine.x, (top + bottom) / 2, spine.z + (male ? 0.05 : 0.065));
      yokeMesh.position.copy(yokeAt);
      attach('spine_03', yokeMesh, yokeAt);
      const collar = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.068, 0.078, 0.08, 12)),
        material(spec.trim, 0.9),
      );
      collar.name = 'attire_post_collar';
      const collarAt = new THREE.Vector3(neck.x, neck.y + 0.03, neck.z);
      collar.position.copy(collarAt);
      attach('neck_01', collar, collarAt);
    }
    for (const side of ['l', 'r']) {
      jointCap(`upperarm_${side}`, 0.12, coatMat, `attire_post_shoulder_${side}`);
      limbTube(`upperarm_${side}`, `lowerarm_${side}`, 0.084, 0.068, coatMat, `attire_post_sleeve_upper_${side}`, 0, 1);
      jointCap(`lowerarm_${side}`, 0.066, coatMat, `attire_post_elbow_${side}`);
      limbTube(`lowerarm_${side}`, `hand_${side}`, 0.066, 0.056, coatMat, `attire_post_sleeve_lower_${side}`, 0, 0.84);
      limbTube(
        `lowerarm_${side}`,
        `hand_${side}`,
        0.064,
        0.062,
        material(spec.trim, 0.9),
        `attire_post_cuff_${side}`,
        0.8,
        0.94,
      );
    }
    breechesSeat();
    for (const side of ['l', 'r']) {
      limbTube(`thigh_${side}`, `calf_${side}`, 0.148, 0.098, trouserMat, `attire_post_breeches_${side}`, -0.12, 1);
      jointCap(`calf_${side}`, 0.092, trouserMat, `attire_post_knee_${side}`);
      limbTube(`calf_${side}`, `foot_${side}`, 0.092, 0.08, trouserMat, `attire_post_leg_${side}`, 0, 0.4);
      limbTube(`calf_${side}`, `foot_${side}`, 0.1, 0.085, leatherMat, `attire_post_boot_${side}`, 0.3, 1.02);
      shoes(side);
    }
  }

  if (head && !civilian && spec.hat !== 'none') {
    const headPos = new THREE.Vector3(head.x, head.y, head.z);
    if (spec.hat === 'morion') {
      const profile = [
        [0, 0],
        [0.18, 0],
        [0.19, 0.015],
        [0.15, 0.04],
        [0.12, 0.1],
        [0.09, 0.16],
        [0, 0.19],
      ].map(([x, y]) => new THREE.Vector2(x, y));
      const dome = new THREE.LatheGeometry(profile, 18);
      dome.rotateZ(0.12);
      dome.translate(0, 0.11, 0);
      const comb = new THREE.BoxGeometry(0.025, 0.07, 0.22);
      comb.translate(0, 0.25, 0);
      mergeGear(
        [
          [dome, 0x9aa2aa],
          [comb, 0x9aa2aa],
        ],
        'Head',
        headPos,
        'attire_post_morion',
        metalGearMat,
      );
    } else if (spec.hat === 'bicorn') {
      // A two-cornered hat: from the RTS camera the top silhouette is the read, so the brim is a
      // lens with the points at the sides and a low crown in the middle. The earlier box brim read
      // as a top hat (see the pilot capture).
      const half = 0.24;
      const lens = new THREE.Shape();
      lens.moveTo(-half, 0);
      lens.quadraticCurveTo(0, 0.15, half, 0);
      lens.quadraticCurveTo(0, -0.15, -half, 0);
      const brim = extrudedPlate(lens, 0.03, 10);
      brim.rotateX(-Math.PI / 2);
      // Upswept corners: a flat plate reads as a sombrero; a bicorn's points curl up.
      const brimPosition = brim.getAttribute('position');
      for (let i = 0; i < brimPosition.count; i++) {
        // A gentle curl: steeper points read as horns from the front at close range.
        const lift = 0.05 * (Math.abs(brimPosition.getX(i)) / half) ** 2;
        brimPosition.setY(i, brimPosition.getY(i) + lift);
      }
      brim.computeVertexNormals();
      brim.translate(0, hatBase + 0.01, fit.centreZ * 0.5);
      // A low dome over the skull, wide enough to take the hair, its top just over it.
      const crown = new THREE.SphereGeometry(hatCrownRadius, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2);
      crown.scale(1, (hatTop - hatBase) / hatCrownRadius, 1.08);
      crown.translate(0, hatBase, fit.centreZ * 0.5);
      const bicornParts: [THREE.BufferGeometry, number][] = [
        [brim, spec.hatColor],
        [crown, spec.hatColor],
      ];
      if (spec.cockade) {
        // The side's cockade at the front of the crown, where the RTS camera sees it.
        const front = hatCrownRadius * 1.08 + fit.centreZ * 0.5;
        const cockadeY = hatBase + (hatTop - hatBase) * 0.4;
        bicornParts.push([
          new THREE.CylinderGeometry(0.04, 0.04, 0.012, 14).rotateX(Math.PI / 2).translate(0, cockadeY, front),
          spec.cockade[0],
        ]);
        bicornParts.push([
          new THREE.CylinderGeometry(0.02, 0.02, 0.014, 10).rotateX(Math.PI / 2).translate(0, cockadeY, front + 0.003),
          spec.cockade[1],
        ]);
      }
      mergeGear(bicornParts, 'Head', headPos, 'attire_post_bicorn');
    } else if (spec.hat === 'tricorn') {
      // The 1780 cocked hat: from the RTS camera the read is a three-pointed brim, one point forward
      // (+z is the face) and two behind, its sides bowed in toward a low crown. The cocked points are
      // turned up; the side midpoints stay just outside the crown so the triangle reads from above.
      const r = 0.25;
      const corners = [0, 1, 2].map((i) => {
        const a = Math.PI / 2 + (i * 2 * Math.PI) / 3;
        // Shape +y becomes world -z after the rotation below: the first corner is the front point.
        return new THREE.Vector2(Math.cos(a) * r, -Math.sin(a) * r);
      });
      const brimShape = new THREE.Shape();
      brimShape.moveTo(corners[0]!.x, corners[0]!.y);
      for (let i = 0; i < 3; i++) {
        const a = corners[i]!;
        const b = corners[(i + 1) % 3]!;
        // Bowed-in sides: the control point is pulled toward the crown.
        brimShape.quadraticCurveTo((a.x + b.x) * 0.42, (a.y + b.y) * 0.42, b.x, b.y);
      }
      const brim = extrudedPlate(brimShape, 0.03, 8);
      brim.rotateX(-Math.PI / 2);
      const brimPosition = brim.getAttribute('position');
      for (let i = 0; i < brimPosition.count; i++) {
        const d = Math.hypot(brimPosition.getX(i), brimPosition.getZ(i));
        const t = Math.max(0, Math.min(1, (d - 0.11) / 0.14));
        brimPosition.setY(i, brimPosition.getY(i) + 0.05 * t * t);
      }
      brim.computeVertexNormals();
      brim.translate(0, hatBase, fit.centreZ * 0.5);
      const crown = new THREE.SphereGeometry(hatCrownRadius, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2);
      crown.scale(1, (hatTop - hatBase) / hatCrownRadius, 1.08);
      crown.translate(0, hatBase, fit.centreZ * 0.5);
      mergeGear(
        [
          [brim, spec.hatColor],
          [crown, spec.hatColor],
        ],
        'Head',
        headPos,
        'attire_post_tricorn',
      );
    } else if (spec.hat === 'felt') {
      feltHat(spec.hatColor, spec.hatBand ?? spec.trim, 0.05, 'attire_post_felt_hat');
    } else {
      // Fitted to the skull and its hair, like the felt hats: a narrower one let the head out at the front and the top.
      const r = hatCrownRadius * 1.04;
      const z = fit.centreZ;
      const height = hatTop - hatBase;
      const band = new THREE.CylinderGeometry(r * 1.01, r * 1.01, 0.04, 16).translate(0, hatBase + 0.005, z);
      const crown = new THREE.CylinderGeometry(r * 0.94, r, height, 16).translate(0, hatBase + height / 2, z);
      const top = new THREE.CylinderGeometry(r * 0.97, r * 0.97, 0.014, 16).translate(0, hatTop, z);
      const visor = new THREE.BoxGeometry(0.17, 0.016, 0.1).rotateX(0.22).translate(0, hatBase - 0.016, z + r + 0.02);
      mergeGear(
        [
          [crown, spec.hatColor],
          [top, spec.hatColor],
          [visor, 0x2a1e16],
          [band, spec.hatBand ?? 0x2a1e16],
        ],
        'Head',
        headPos,
        'attire_post_kepi',
      );
    }
  }

  if (spine && armed) {
    const torsoParts: [THREE.BufferGeometry, number][] = [
      [new THREE.CylinderGeometry(0.1, 0.12, 0.06, 12).translate(0, 0.2, 0), coatColor],
    ];
    // The 16th-century arquebusier carries a powder bandolier; the 1879 rifleman carries the
    // cartridge belt and pouches instead, so the flasks stay out of the later uniform.
    if (weaponKind === 'musket') {
      const strapAngle = 0.62;
      const strapCenter = { x: 0.02, y: -0.05 };
      // The later realista line wears its two white crossbelts (cartridge box and bayonet) instead of the
      // single dark bandolier.
      const strapColor = spec.crossbelts ? 0xe8e4d8 : 0x2a1e16;
      torsoParts.push([
        new THREE.BoxGeometry(0.055, 0.5, 0.02)
          .rotateZ(strapAngle)
          .translate(strapCenter.x, strapCenter.y, spec.crossbelts ? CROSSBELT_Z : 0.14),
        strapColor,
      ]);
      if (spec.crossbelts) {
        torsoParts.push([
          new THREE.BoxGeometry(0.055, 0.5, 0.02)
            .rotateZ(-strapAngle)
            .translate(-strapCenter.x, strapCenter.y, CROSSBELT_Z + 0.004),
          strapColor,
        ]);
      }
      // The powder flasks follow the strap instead of a loose vertical column; the earlier row read as
      // oversized buttons on the chest.
      for (let i = 0; i < 5; i++) {
        const along = -0.2 + i * 0.1;
        torsoParts.push([
          new THREE.CylinderGeometry(0.017, 0.02, 0.05, 8)
            .rotateZ(strapAngle)
            .translate(
              strapCenter.x - Math.sin(strapAngle) * along,
              strapCenter.y + Math.cos(strapAngle) * along,
              0.155,
            ),
          0xb08a3a,
        ]);
      }
    }
    if (spec.crossbelts && weaponKind !== 'musket') {
      // The line infantry's white crossbelts, on the sword-armed soldier too.
      for (const side of [1, -1]) {
        torsoParts.push([
          new THREE.BoxGeometry(0.055, 0.5, 0.02)
            .rotateZ(side * 0.62)
            .translate(side * 0.02, -0.05, CROSSBELT_Z + side * 0.003),
          0xe8e4d8,
        ]);
      }
    }
    mergeGear(torsoParts, 'spine_03', new THREE.Vector3(spine.x, spine.y, spine.z), 'attire_post_gear_torso');
  }

  if (pelvis && !civilian) {
    const pelvisParts: [THREE.BufferGeometry, number][] = [
      [new THREE.CylinderGeometry(0.21, 0.22, 0.06, 16).translate(0, 0.02, 0), 0x2a1e16],
    ];
    if (variant.startsWith('realistas_')) {
      pelvisParts.push([new THREE.CylinderGeometry(0.2, 0.21, 0.08, 16).translate(0, 0.06, 0), spec.trim]);
    }
    if (spec.hat === 'kepi') {
      pelvisParts.push([new THREE.CylinderGeometry(0.235, 0.24, 0.06, 18).translate(0, 0.02, 0), 0x2a1e16]);
      for (const side of [-1, 1]) {
        pelvisParts.push([new THREE.BoxGeometry(0.1, 0.09, 0.05).translate(side * 0.16, -0.02, 0.15), 0x2a1e16]);
      }
    }
    mergeGear(pelvisParts, 'pelvis', new THREE.Vector3(pelvis.x, pelvis.y, pelvis.z), 'attire_post_gear_pelvis');
  }

  let firearm: FirearmGrip | null = null;
  if (hand && armed) {
    const parts: [THREE.BufferGeometry, number][] = [];
    const isRifle = weaponKind === 'rifle';
    switch (weaponKind) {
      case 'musket':
      case 'rifle': {
        parts.push([
          new THREE.CylinderGeometry(0.02, 0.023, 0.95, 8).rotateX(Math.PI / 2).translate(0, 0.05, -0.25),
          0x9aa2aa,
        ]);
        parts.push([new THREE.BoxGeometry(0.085, 0.12, 0.36).translate(0, -0.04, 0.14), 0x2a1e16]);
        parts.push([new THREE.BoxGeometry(0.09, 0.13, 0.03).translate(0, -0.04, 0.31), 0x2a1e16]);
        parts.push([new THREE.BoxGeometry(0.06, 0.08, 0.12).translate(0, 0.07, -0.12), 0x9aa2aa]);
        parts.push([
          new THREE.TorusGeometry(0.026, 0.008, 4, 8).rotateX(Math.PI / 2).translate(0, 0.05, -0.55),
          spec.trim,
        ]);
        if (isRifle) {
          parts.push([new THREE.BoxGeometry(0.012, 0.012, 0.3).translate(0, 0.05, -0.95), 0x9aa2aa]);
        }
        break;
      }
      case 'spear': {
        // The rebel line's spear: an ash shaft, an iron point and two rawhide bindings, held a quarter up.
        // The hand holds the musket along local −Z, so every melee prop is built on that axis too.
        const along = (g: THREE.BufferGeometry) => g.rotateX(Math.PI / 2);
        parts.push([along(new THREE.CylinderGeometry(0.016, 0.02, 2.05, 8)).translate(0, 0, -0.52), 0x6b4a2f]);
        parts.push([new THREE.ConeGeometry(0.026, 0.24, 8).rotateX(-Math.PI / 2).translate(0, 0, -1.63), 0x9aa2aa]);
        parts.push([along(new THREE.CylinderGeometry(0.024, 0.024, 0.05, 8)).translate(0, 0, -1.45), 0x8a6a3a]);
        parts.push([along(new THREE.CylinderGeometry(0.024, 0.024, 0.05, 8)).translate(0, 0, -0.42), 0x8a6a3a]);
        break;
      }
      case 'sword': {
        // One straight blade for the documented sword (1535–1572), the line sabre and Chile's «bayoneta
        // sable»; a brass guard and a wrapped grip, carried at rest and leaning a little forward.
        const lean = (g: THREE.BufferGeometry) => g.rotateX(0.12);
        parts.push([lean(new THREE.BoxGeometry(0.02, 0.62, 0.042).translate(0, -0.44, 0)), 0xb9c0c6]);
        parts.push([lean(new THREE.BoxGeometry(0.012, 0.62, 0.014).translate(0, -0.44, 0.028)), 0x8f979e]);
        parts.push([new THREE.TorusGeometry(0.055, 0.011, 4, 10).rotateX(Math.PI / 2), spec.trim]);
        parts.push([new THREE.CylinderGeometry(0.018, 0.02, 0.13, 8).translate(0, 0.09, 0), 0x2a1e16]);
        break;
      }
      default: {
        const exhaustive: never = weaponKind;
        throw new Error(`uniform: unknown weapon ${String(exhaustive)}`);
      }
    }
    const weapon = mergeGear(parts, 'hand_r', hand.clone(), 'attire_post_weapon');
    if (weapon) weapon.rotation.set(-0.2, 0, 0);
    if (weapon && (weaponKind === 'musket' || isRifle)) firearm = firearmGrip(rig, weapon, role === 'ranged');
  }

  // Cabuya sack, hide capacho, firewood bundle or basket (`workerLoads.ts`), one vertex-coloured draw.
  let carry: WorkerLoadHandle | null = null;
  if (role === 'worker' && spine) {
    carry = createWorkerLoad('attire_post_carry', { style: 'colonial' }, tools.vertexMaterial(0.95));
    attach('spine_03', carry.group, new THREE.Vector3(spine.x, spine.y - 0.02, spine.z - 0.17));
  }

  const workTools = variant.startsWith('republica_worker') && hand ? hangIronTools(tools, root, hand) : null;

  // The weapon, the tools and the carry bundle toggle visibility with the task, so they keep their own draw.
  const consolidated = consolidateRig(root, {
    dynamic: ['attire_post_weapon', 'attire_post_carry', 'attire_iron_pick', 'attire_iron_axe'],
    cacheKey: `uniform:${root.name}:${variant}`,
  });
  tools.ownedGeometries.push(...consolidated.geometries);
  tools.ownedMaterials.push(...consolidated.materials);
  if (spec.skin !== undefined) tintSkin(root, male, spec.skin);
  if (!civilian) paintCoveredBody(rig, variant, male, coatColor, trouserColor);
  // A civilian's skin shows at the arms and the shins; under the tunic, the skirt or the breeches the body takes
  // the cloth's colour, so a hip or a thigh through the skinned skirt never reads as bare skin.
  else
    paintCivilianBody(
      rig,
      variant,
      male,
      coatColor,
      skirtShown ? (missionary ? FRIAR_HABIT : civilianSkirtColor(earlySpanish, rebel, trouserColor)) : trouserColor,
      missionary,
    );
  // Only the body silhouette is in the shadow pass: the merged garments and gear would be a second copy of
  // every soldier in the shadow map (both flags go, as in the worker rule).
  bodyOnlyShadows(root);

  let task: RigClipState = 'idle';
  let carrying = false;
  let load: WorkerLoad = 'food';
  return {
    setCarrying(next: boolean, _color?: number, resource?: string): void {
      carrying = next;
      load = workerLoadFor(resource);
      carry?.set(carrying ? load : null, task);
    },
    setTask(next: RigClipState): void {
      task = next;
      carry?.set(carrying ? load : null, task);
      const weapon = root.getObjectByName('attire_post_weapon');
      if (weapon) weapon.visible = task !== 'build';
    },
    ...(workTools && {
      setWorkTool(tool: WorkTool | null): void {
        for (const [kind, group] of workTools) group.visible = kind === tool;
      },
    }),
    update(): void {
      firearm?.update(task);
    },
    dispose,
  };
}

/**
 * The pick and the axe of a Republican crew, hidden until a work turn asks for one. Each hangs from the right
 * fist along -Y, and its haft runs on behind it to where the left hand closes, as the swings are posed.
 */
function hangIronTools(tools: RigAttireTools, root: THREE.Object3D, hand: THREE.Vector3): Map<WorkTool, THREE.Group> {
  const [wood, iron] = [new THREE.Color(0x7a5a36), new THREE.Color(0x4a4d50)];
  const haft = (): THREE.BufferGeometry => new THREE.CylinderGeometry(0.016, 0.019, 0.9, 6).translate(0, -0.12, 0);
  const pieces: Record<WorkTool, [THREE.BufferGeometry, THREE.Color][]> = {
    pick: [
      [haft(), wood],
      [new THREE.BoxGeometry(0.09, 0.055, 0.05).translate(0, -0.54, 0), iron],
      ...[-1, 1].map((side): [THREE.BufferGeometry, THREE.Color] => [
        new THREE.ConeGeometry(0.026, 0.27, 4)
          .rotateX((side * Math.PI) / 2)
          .rotateX(side * -0.18)
          .translate(0, -0.52, side * 0.15),
        iron,
      ]),
    ],
    axe: [
      [haft(), wood],
      [new THREE.BoxGeometry(0.03, 0.09, 0.13).translate(0, -0.52, 0.05), iron],
      [new THREE.BoxGeometry(0.014, 0.14, 0.05).translate(0, -0.52, 0.13), iron],
    ],
  };
  const toBody = new THREE.Vector3(root.position.x - hand.x, 0, root.position.z - hand.z).normalize();
  const hung = new Map<WorkTool, THREE.Group>();
  for (const kind of ['pick', 'axe'] as const) {
    const geometry = mergeColoredGeometry(pieces[kind]);
    if (!geometry) continue;
    const group = new THREE.Group();
    group.name = `attire_iron_${kind}`;
    group.add(new THREE.Mesh(tools.track(geometry), tools.vertexMaterial(0.8)));
    group.rotation.set(-0.15, 0, 0);
    group.visible = false;
    tools.attach('hand_r', group, hand.clone().addScaledVector(toBody, 0.03));
    hung.set(kind, group);
  }
  return hung;
}

/**
 * The closed uniform covers the torso and arms to the cuffs (coat), the hips and legs (breeches) and the lower
 * calves and feet (boots): paint the body there, so a bulge through a rigid sleeve shows cloth, not skin.
 */
function paintCoveredBody(rig: RigInstance, variant: RigVariant, male: boolean, coat: number, trousers: number): void {
  const root = rig.root;
  const body = root.getObjectByName(male ? 'Body_m' : 'Body_f') as THREE.SkinnedMesh | undefined;
  if (!body?.isSkinnedMesh) return;
  const calf = { l: new THREE.Vector3(), r: new THREE.Vector3() };
  const foot = { l: new THREE.Vector3(), r: new THREE.Vector3() };
  for (const side of ['l', 'r'] as const) {
    root.getObjectByName(`calf_${side}`)?.getWorldPosition(calf[side]);
    root.getObjectByName(`foot_${side}`)?.getWorldPosition(foot[side]);
  }
  const along = new THREE.Vector3();
  const regionOf = (bone: string, position: THREE.Vector3): PaintRegion => {
    if (/^(spine_0[123]|clavicle_[lr]|upperarm_[lr]|lowerarm_[lr])$/.test(bone)) return 'coat';
    if (/^(pelvis|thigh_[lr])$/.test(bone)) return 'trousers';
    if (/^(foot_[lr]|ball_[lr]|ball_leaf_[lr])$/.test(bone)) return 'boots';
    const shin = /^calf_([lr])$/.exec(bone);
    if (shin) {
      // The boot starts 30% down the shin (`attire_post_boot_*`).
      const side = shin[1] as 'l' | 'r';
      const axis = along.copy(foot[side]).sub(calf[side]);
      const t = position.clone().sub(calf[side]).dot(axis) / Math.max(axis.lengthSq(), 1e-6);
      return t > 0.3 ? 'boots' : 'trousers';
    }
    return null;
  };
  paintBodyUnderGarments(body, `uniform:${variant}`, { coat, trousers, boots: 0x2a1e16 }, regionOf);
}

const tintedSkins = new Map<string, THREE.Material>();

/** Tint the shared body's skin. Before the garments are painted on it, for the paint keeps the material it finds. */
function tintSkin(root: THREE.Object3D, male: boolean, skin: number): void {
  const body = root.getObjectByName(male ? 'Body_m' : 'Body_f') as THREE.SkinnedMesh | undefined;
  if (!body?.isSkinnedMesh || Array.isArray(body.material)) return;
  const source = body.material as THREE.MeshStandardMaterial;
  const key = `${source.uuid}|${skin}`;
  let tinted = tintedSkins.get(key);
  if (!tinted) {
    const material = source.clone();
    material.color.multiply(new THREE.Color(skin));
    tintedSkins.set(key, (tinted = material));
  }
  body.material = tinted;
}

/** The civilian counterpart of `paintCoveredBody`: torso and hips only (the friar's arms too, under the sleeves). */
function paintCivilianBody(
  rig: RigInstance,
  variant: RigVariant,
  male: boolean,
  coat: number,
  lower: number,
  sleeves: boolean,
): void {
  const body = rig.root.getObjectByName(male ? 'Body_m' : 'Body_f') as THREE.SkinnedMesh | undefined;
  if (!body?.isSkinnedMesh) return;
  const regionOf = (bone: string): PaintRegion => {
    if (/^(spine_0[123]|clavicle_[lr])$/.test(bone)) return 'coat';
    if (sleeves && /^(upperarm_[lr]|lowerarm_[lr])$/.test(bone)) return 'coat';
    if (/^(pelvis|thigh_[lr])$/.test(bone)) return 'trousers';
    return null;
  };
  paintBodyUnderGarments(body, `uniform-civilian:${variant}`, { coat, trousers: lower, boots: 0x2a1e16 }, regionOf);
}

interface FirearmGrip {
  update(task: RigClipState): void;
}

/**
 * Hold the musket or rifle like a long arm, not like the pistol the shared clips were made for.
 *
 * Fixed to the hand bone, the gun followed the wrist: the pistol source clip turned it muzzle-down and the
 * idle hang left it pointing at the ground behind. Each frame, after the clip, the gun is re-aimed in the
 * hand: upright at the side, muzzle up (order/support arms) at rest and on the march; along the forearm, the
 * way the arm points, when a ranged soldier fires. The grip stays at the hand; only the orientation changes.
 */
function firearmGrip(rig: RigInstance, weapon: THREE.Object3D, ranged: boolean): FirearmGrip | null {
  const root = rig.root;
  const hand = root.getObjectByName('hand_r');
  const forearm = root.getObjectByName('lowerarm_r');
  if (!hand || !forearm || weapon.parent !== hand) return null;
  // Everything is solved in the rig root's space (+Z forward, +Y up, as the attire was dressed), from the
  // bones' local transforms only: no world-matrix walk per unit per frame.
  const toRoot = (bone: THREE.Object3D, out: THREE.Matrix4): THREE.Matrix4 => boneToRoot(root, bone, out);
  const handM = new THREE.Matrix4();
  const forearmM = new THREE.Matrix4();
  const handQ = new THREE.Quaternion();
  const target = new THREE.Quaternion();
  const look = new THREE.Matrix4();
  const aim = new THREE.Vector3();
  const up = new THREE.Vector3();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const origin = new THREE.Vector3();
  // At rest: muzzle up, tipped 12° forward so the barrel clears the shoulder, sights facing forward.
  const restAim = new THREE.Vector3(0, Math.cos(0.21), Math.sin(0.21));
  const restUp = new THREE.Vector3(0, -Math.sin(0.21), Math.cos(0.21));
  // The melee soldier's thrust/swing clip already carries the arm: keep the gun as dressed for it.
  const dressed = weapon.quaternion.clone();
  return {
    update(task) {
      if (!ranged && task === 'attack') {
        weapon.quaternion.copy(dressed);
        return;
      }
      toRoot(hand, handM).decompose(b, handQ, scale);
      if (ranged && task === 'attack') {
        a.setFromMatrixPosition(toRoot(forearm, forearmM));
        aim.copy(b).sub(a).normalize();
        up.set(0, 1, 0);
      } else {
        aim.copy(restAim);
        up.copy(restUp);
      }
      // A rotation whose -Z (the barrel, as modelled) is `aim` and whose +Y (the sights) is nearest `up`.
      look.lookAt(origin, aim, up);
      target.setFromRotationMatrix(look);
      weapon.quaternion.copy(handQ.invert().multiply(target));
    },
  };
}

/** The rebel runner's poncho: a madder-red wool, clear of the shared skin and of the realistas' blue. */
const REBEL_PONCHO = 0x9a3a2a;
/** The explorer's felt hat. */
const SCOUT_HAT = 0x2a2018;

/**
 * The civilian woman's skirt: a dark blue-grey saya under the early Spanish brown doublet, the rebels' dark wine
 * wool pollera under their undyed jacket, and the uniform's own dark cloth for the later realistas. Presentation
 * colours chosen to read apart from the coat; no specific garment is documented.
 */
function civilianSkirtColor(earlySpanish: boolean, rebel: boolean, trousers: number): number {
  if (rebel) return 0x4a2430;
  // `trousers` is already the side's civilian lower colour where it declares one.
  if (earlySpanish) return 0x2f3340;
  return trousers;
}
