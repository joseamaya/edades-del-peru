import { usutaPieces } from './usuta';
import { CourtPoser, type CourtPose } from './courtPose';
import { CHARACTER_SCALE } from './characterScale';
import * as THREE from 'three';
import { EntityView } from '../entities/EntityView';
import { commanderAccent, commanderById, hasFieldMarker, type CommanderDef } from '../model/defs/commanders';
import { acquireRig } from './ModelAssets';
import { isMountedVariant } from '../model/defs/mountedCharacters';
import type { RigInstance } from './RigInstance';
import { RIG_FAR_DISTANCE, setRigFar } from './rigLod';
import { buildModel, disposeModel, type BuildContext } from '../model/ProceduralModel';
import { getUnitModel } from '../model/defs/units';
import {
  unitModelAsset,
  rigClipStateFor,
  type RigClipState,
  BRISK_MIN_SHARE,
  RUN_CLIP_RATE_MAX,
  WALK_CLIP_RATE_MIN,
  WALK_CLIP_RATE_MAX,
} from '../model/defs/modelAssets';
import type { Unit } from '../entities/Unit';
import { FishingNetFx } from './FishingNetFx';
import {
  HERO_HIDDEN_PARTS,
  HERO_WEAPON_PARTS,
  boneToRoot,
  createRigAttireTools,
  mergeColoredGeometry,
  type RigAttireTools,
} from './rigAttire';
import { HANDLE_IN_FIST, closeHands, holdInHand } from './handGrip';
import { GUARD, PARRY, SWINGS } from './meleeClips';
import { blowDelay, ownShare } from './meleeRhythm';
import { lungeBack, meleeStep } from './meleeStance';
import { limitShadowCasters } from './shadowCasters';
import { nobleHeadPieces } from './nobleDress';
import { isNaturalLook } from './naturalLook';
import { HEAD_FIT, andeanMacanaPieces, andeanSlingPieces, earSpoolGeometry, incaNobleHeadPieces } from './workerAttire';
import { dyeHeroCloth, heroClothTone, heroPatternTexture } from './heroCloth';
import { heroGarmentPieces } from './heroGarments';
import { clamp } from '../util/math';
import type { Resources } from '../core/types';

/** Nodes worked with a swing (stone axe, hammerstone) rather than the field harvest. */
const CHOP_NODES = new Set(['tree', 'well', 'mine']);

const CARRY_COLORS: Record<keyof Resources, number> = {
  food: 0xc8a04a,
  wood: 0x8a6a3a,
  silver: 0x9aa2aa,
  stone: 0x4ac6d8,
};

/**
 * Peoples whose soldiers draw as one piece (`onePiece.ts`): the Inca campaign, the largest armies on foot. Its
 * heroes and commanders keep separate pieces, which their own dress swaps and dyes.
 */
/** Lords in the cloth of their rank (`incaDress.ts`): the hero's dyed garments would hide it. */
const HIPS = new THREE.Vector3();
const NO_STEP = { x: 0, z: 0 };
/** How much larger than his men a hero stands. */
const heroScale = (hero: CommanderDef): number => (hero.stature ?? 1.16) * (hero.bulk ?? 1);
const NOBLE = /^(inca|inca_cusco|chimu)_noble_/;
const ONE_PIECE = /^(inca|chanca|chimu)_(?!.*_hero$)/;

/** Most of the time a figure spent out of view that is replayed when it returns: enough to end any crossfade. */
const MAX_MISSED = 1;

/** A unit stands 5 cm over the ground of the match (`Unit.pos`): a rig is drawn this much lower, its soles on the soil. */
const SOLE_GAP = 0.04;

/** Presentation for one simulated unit: model/rig, pivots, carry bundle and bob. */
export class UnitView {
  readonly view: EntityView;
  rig: RigInstance | null = null;
  /** The rig draws its far geometry. */
  private far = false;
  private gunPivot: THREE.Group | null = null;
  private turretPivot: THREE.Group | null = null;
  private legL: THREE.Group | null = null;
  private legR: THREE.Group | null = null;
  private armL: THREE.Group | null = null;
  private armR: THREE.Group | null = null;
  private headPivot: THREE.Group | null = null;
  private carryPivot: THREE.Group | null = null;
  private carryMat: THREE.MeshStandardMaterial | null = null;
  /** Kind of the node the carried load came from (presentation only). */
  private loadSource: string | null = null;
  private gunBaseZ = 0;
  private workAnim = 0;
  private bobY = 0;
  private scene: THREE.Scene | null = null;
  private net: FishingNetFx | null = null;
  private heroAttire: RigAttireTools | null = null;
  /** Keeps a hero's staff upright in the hand; null for every other prop. */
  private heroStaff: UprightStaff | null = null;
  /** How a lord's court holds him this frame (`RoyalLitter`); null for everyone else. */
  private court: CourtPose | null = null;
  private courtPoser: CourtPoser | null = null;
  private identityDressed = false;
  private duel: Unit | null = null;
  /** The hand-to-hand fight as drawn: the blow to come, the clip under way and its pace. */
  private readonly fight = { on: false, cooldown: 0, turn: 0, wait: -1, left: 0, guard: false, rate: 1, struck: -1 };
  /** Strikes with a hand weapon, so the combat clips are his; null until he is dressed. */
  private fencer: boolean | null = null;
  private readonly step = { x: 0, z: 0 };
  private mounted = false;
  private joined = false;

  constructor(
    private readonly unit: Unit,
    ctx: BuildContext,
  ) {
    // `Unit.gender` already resolves a tagged commander before the id split.
    // Seat 0 is the player; any other seat is the mission's rival, which a civil war dresses apart.
    const choice = unitModelAsset(
      unit.kind,
      unit.era,
      ctx.civ.id,
      unit.id,
      unit.gender,
      unit.tag ?? '',
      ctx.missionId,
      unit.owner !== 0,
    );
    this.rig = choice ? acquireRig(choice.asset, choice.variant) : null;
    this.mounted = !!this.rig && !!choice?.variant && isMountedVariant(choice.variant);
    const model = this.rig
      ? this.rig.root
      : buildModel({ ...getUnitModel(unit.kind, unit.era), gender: unit.gender }, ctx);
    this.view = new EntityView(model, unit.radius, unit, this.rig ? 'radius' : 'model');
    // Every person reads larger than life (`CHARACTER_SCALE`); the ring, bars and contact shadow follow.
    this.view.group.scale.setScalar(CHARACTER_SCALE);
    this.view.setBlobScale(CHARACTER_SCALE);
    if (!this.rig) this.findPivots(model);
    this.ensureHeroIdentity();
  }

  /** Apply the hero/field-commander identity once, also for units whose tag arrives after the view (save/load). */
  private ensureHeroIdentity(): void {
    if (this.identityDressed) return;
    const commander = commanderById(this.unit.tag);
    const noble = isNaturalLook() && NOBLE.test(this.rig?.variantId ?? '');
    if (!hasFieldMarker(commander) && !(commander && noble)) return;
    this.identityDressed = true;
    if (this.rig && this.joined) {
      // The pieces did not follow the level of detail while they were joined.
      this.rig.setOnePiece(false);
      setRigFar(this.rig.root, false);
      this.far = false;
    }
    if (noble) {
      if (commander.hero) this.view.group.scale.multiplyScalar(heroScale(commander));
      this.dressNoble(commander);
      limitShadowCasters(this.rig!.root);
      return;
    }
    this.view.group.scale.multiplyScalar(commander.hero ? heroScale(commander) : 1.12);
    if (!commander.hero) {
      if (this.mounted) this.dressMountedCommander(commander);
      else if (commander.uniform === 'military') this.dressFieldCommander(commander);
      // A rig built from a reference sheet already wears the lliclla in its texture.
      else if (commander.uniform === 'civil' && !this.rig?.variantId?.endsWith('_hero')) {
        this.dressCivilCommander(commander);
      }
      if (this.rig) limitShadowCasters(this.rig.root);
      return;
    }
    // A hero built from a reference sheet (`*_hero` rig) already wears its own garments in the texture; it
    // keeps the marker, the scale and its prop, not the shared rig's mantle, band and dye.
    if (this.rig?.variantId?.endsWith('_hero')) this.dressSheetHero(commander);
    else this.dressHero(commander);
    // The hero's mantle and band are attached after the rig was built; re-pick the shadow silhouette.
    if (this.rig) limitShadowCasters(this.rig.root);
  }

  /**
   * Post-colonial field commander: the ordinary uniform body stays (a modern officer must not wear the
   * Ayar attire), but the accent marks the rank and the firearm becomes a sabre. A rig built from a reference sheet
   * already wears its rank, so it only takes the sabre. Presentation only.
   */
  private dressFieldCommander(commander: CommanderDef): void {
    const root = this.rig?.root;
    if (!root) return;
    const tools = createRigAttireTools(root);
    this.heroAttire = tools;
    tools.show('attire_post_weapon', false);
    const accent = new THREE.Color(commanderAccent(commander));
    const steel = new THREE.Color(0xc8ccd0);
    const leather = new THREE.Color(0x2a1e16);
    const vertexMaterial = (metalness: number): THREE.MeshStandardMaterial => {
      const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness });
      tools.ownedMaterials.push(material);
      return material;
    };
    const ownDress = this.rig?.variantId?.endsWith('_hero') ?? false;
    const hand = (ownDress ? handGripPosition(root, 'hand_r') : null) ?? tools.bonePosition('hand_r');
    if (hand) {
      const saber = mergeColoredGeometry([
        // Beside a modelled hand the line officer's round bar reads as a stick: a flat blade and a brass guard.
        ownDress
          ? [new THREE.BoxGeometry(0.01, 0.82, 0.034).translate(0, -0.44, 0), steel]
          : [new THREE.CylinderGeometry(0.018, 0.024, 0.78, 6).translate(0, -0.42, 0), steel],
        [
          new THREE.TorusGeometry(0.055, 0.01, 4, 10).rotateX(Math.PI / 2).translate(0, -0.02, 0),
          ownDress ? new THREE.Color(0xb8924a) : accent,
        ],
        [new THREE.CylinderGeometry(0.022, 0.022, 0.16, 6).translate(0, 0.08, 0), leather],
      ]);
      if (saber) {
        const mesh = new THREE.Mesh(tools.track(saber), vertexMaterial(0.35));
        mesh.name = 'attire_field_sabre';
        mesh.rotation.z = 0.25;
        tools.enableShadows(mesh);
        tools.attach('hand_r', mesh, hand.clone());
      }
    }
    this.rig?.setClipOverride('attack', 'Sword_Regular_A');
    if (ownDress) return;
    for (const side of ['l', 'r'] as const) {
      const shoulder = tools.bonePosition(`upperarm_${side}`);
      if (!shoulder) continue;
      const chevron = mergeColoredGeometry([[new THREE.BoxGeometry(0.06, 0.02, 0.12), accent]]);
      if (!chevron) continue;
      const mesh = new THREE.Mesh(tools.track(chevron), vertexMaterial(0.1));
      mesh.name = `attire_field_chevron_${side}`;
      tools.enableShadows(mesh);
      tools.attach(`upperarm_${side}`, mesh, shoulder.clone());
    }
    // A command sash across the coat and a plume on the hat, both in the accent: from the RTS camera the
    // chevrons alone did not tell the commander from the line.
    const spine = tools.bonePosition('spine_03');
    if (spine) {
      const sash = mergeColoredGeometry([
        // Outside the coat's yoke (its chest is ~0.21 in front of the spine, its back ~0.11 behind).
        [new THREE.BoxGeometry(0.09, 0.56, 0.025).rotateZ(-0.6).translate(0, -0.06, 0.228), accent],
        [new THREE.BoxGeometry(0.09, 0.56, 0.025).rotateZ(-0.6).translate(0, -0.06, -0.13), accent],
      ]);
      if (sash) {
        const mesh = new THREE.Mesh(tools.track(sash), vertexMaterial(0.05));
        mesh.name = 'attire_field_sash';
        tools.attach('spine_03', mesh, spine.clone());
      }
    }
    const head = tools.bonePosition('Head');
    if (head && commander.headwear === 'bicorne') {
      const plume = mergeColoredGeometry(fieldPlumePieces(accent));
      if (plume) {
        const mesh = new THREE.Mesh(tools.track(plume), vertexMaterial(0.05));
        mesh.name = 'attire_field_plume';
        tools.attach('Head', mesh, head.clone());
      }
    }
  }

  /**
   * Mounted field commander: the rider keeps the line's uniform and reins, so the accent goes on a riding cape
   * and a plume on the morion. The rider is a body of its own seated on the mount, so its bones are found under
   * the seat and the pieces take the rider's frame, not the horse's. Presentation only.
   */
  private dressMountedCommander(commander: CommanderDef): void {
    const root = this.rig?.root;
    const spine = root?.getObjectByName('spine_03');
    const head = root?.getObjectByName('neck_01')?.children.find((child) => child.name === 'Head');
    if (!root || !spine) return;
    // Walk up through the rider's own bones to the object the seat bone carries.
    let riderRoot: THREE.Object3D = spine;
    while (riderRoot.parent && riderRoot.parent.name !== 'Torso2') riderRoot = riderRoot.parent;
    root.updateMatrixWorld(true);
    const tools = createRigAttireTools(root);
    this.heroAttire = tools;
    const accent = new THREE.Color(commanderAccent(commander));
    const riderQuaternion = riderRoot.getWorldQuaternion(new THREE.Quaternion());
    const riderScale = riderRoot.getWorldScale(new THREE.Vector3());
    const place = (bone: THREE.Object3D, mesh: THREE.Mesh): void => {
      bone.getWorldPosition(mesh.position);
      mesh.quaternion.copy(riderQuaternion);
      mesh.scale.copy(riderScale);
      mesh.updateMatrixWorld(true);
      bone.attach(mesh);
      tools.enableShadows(mesh);
    };
    // A montonero commander (Pumacahua) already wears the poncho: it takes the accent instead of a cape.
    const poncho = root.getObjectByName('attire_montonero_poncho') as THREE.Mesh | undefined;
    if (poncho?.isMesh) {
      const ponchoMaterial = tools.material(accent.getHex(), 0.9);
      poncho.material = ponchoMaterial;
      return;
    }
    const clothMaterial = tools.material(accent.getHex(), 0.9);
    clothMaterial.side = THREE.DoubleSide;
    // Open at the front, hanging from the shoulders over the horse's croup.
    const cape = new THREE.Mesh(
      tools.track(new THREE.CylinderGeometry(0.22, 0.36, 0.62, 14, 1, true, Math.PI * 0.3, Math.PI * 1.4)),
      clothMaterial,
    );
    cape.geometry.translate(0, -0.1, -0.02);
    cape.name = 'attire_field_cape';
    place(spine, cape);
    if (head) {
      const merged = mergeColoredGeometry(fieldPlumePieces(accent));
      if (merged) {
        const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
        tools.ownedMaterials.push(material);
        const mesh = new THREE.Mesh(tools.track(merged), material);
        mesh.name = 'attire_field_plume';
        place(head, mesh);
      }
    }
  }

  /**
   * Civilian field commander without a rig of her own (Micaela Bastidas wears hers in m7): the rebel's own civilian body stays, marked by a lliclla
   * (shoulder cloth) in the accent pinned with a tupu, and a montera, the flat Andean hat of the period.
   * Presentation only: no specific garment of hers is documented.
   */
  private dressCivilCommander(commander: CommanderDef): void {
    const root = this.rig?.root;
    if (!root) return;
    const tools = createRigAttireTools(root);
    this.heroAttire = tools;
    const accent = new THREE.Color(commanderAccent(commander));
    const female = this.unit.gender === 'female';
    const dark = new THREE.Color(0x2a1c12);
    const gold = new THREE.Color(0xd8b050);
    const vertexMaterial = (): THREE.MeshStandardMaterial => {
      const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, side: THREE.DoubleSide });
      tools.ownedMaterials.push(material);
      return material;
    };
    const spine = tools.bonePosition('spine_03');
    if (spine) {
      const lliclla = new THREE.CylinderGeometry(0.2, 0.31, 0.4, 14, 1, true, Math.PI * 0.22, Math.PI * 1.56);
      lliclla.translate(0, 0.02, -0.01);
      const border = new THREE.CylinderGeometry(0.31, 0.315, 0.04, 14, 1, true, Math.PI * 0.22, Math.PI * 1.56);
      border.translate(0, -0.16, -0.01);
      const merged = mergeColoredGeometry([
        [lliclla, accent],
        [border, accent.clone().lerp(new THREE.Color(0xd8c39c), 0.6)],
        [new THREE.CylinderGeometry(0.03, 0.03, 0.012, 10).rotateX(Math.PI / 2).translate(0, 0.14, 0.2), gold],
        [new THREE.CylinderGeometry(0.006, 0.006, 0.12, 5).translate(0, 0.2, 0.2), gold],
      ]);
      if (merged) {
        const mesh = new THREE.Mesh(tools.track(merged), vertexMaterial());
        mesh.name = 'attire_field_lliclla';
        tools.attach('spine_03', mesh, spine.clone());
      }
    }
    const head = tools.bonePosition('Head');
    if (head) {
      // Fitted to the skull (`HEAD_FIT`): the flat brim just over the brow, a low crown wide enough for the hair.
      const fit = HEAD_FIT[female ? 'f' : 'm'];
      const base = fit.brow + 0.06;
      const crownRadius = fit.radius * 1.3;
      const brim = new THREE.CylinderGeometry(0.21, 0.21, 0.025, 20);
      brim.translate(0, base, fit.centreZ * 0.5);
      const crown = new THREE.CylinderGeometry(crownRadius * 0.95, crownRadius, fit.crown + 0.05 - base, 16);
      crown.translate(0, (base + fit.crown + 0.05) / 2, fit.centreZ * 0.5);
      const band = new THREE.CylinderGeometry(0.212, 0.212, 0.01, 20, 1, true);
      band.translate(0, base - 0.012, fit.centreZ * 0.5);
      const merged = mergeColoredGeometry([
        [brim, dark],
        [crown, dark],
        [band, accent],
      ]);
      if (merged) {
        const mesh = new THREE.Mesh(tools.track(merged), vertexMaterial());
        mesh.name = 'attire_field_montera';
        tools.attach('Head', mesh, head.clone());
      }
    }
  }

  /**
   * Hero attire on the shared ayllu rig: the commander's accent on tunic, skirt/wrap and headband, a
   * cloth mantle that broadens the silhouette (longer on the Mamas) and a per-sibling prop/headdress.
   * The silhouette is a presentation abstraction; the dossier does not describe the Ayar's clothes.
   */
  private dressHero(commander: CommanderDef): void {
    const root = this.rig?.root;
    if (!root) return;
    const female = this.unit.gender === 'female';
    const accent = new THREE.Color(commanderAccent(commander));
    const cloth = heroClothTone(accent);
    const dark = cloth.clone().multiplyScalar(0.52);
    const cream = new THREE.Color('#d8c39c');
    // The mantle is undyed wool warmed by the hero's cloth: nearer white it read as a stiff board on the back.
    const light = cloth.clone().lerp(cream, 0.42);
    const tools = createRigAttireTools(root);
    this.heroAttire = tools;
    const accessoryMaterial = (): THREE.MeshStandardMaterial => {
      const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.05 });
      tools.ownedMaterials.push(material);
      return material;
    };
    const tint = (name: string, color: THREE.Color): void => tools.tint(name, color.getHex());
    tools.show(female ? 'attire_tunic_f' : 'attire_tunic_m', true);
    tools.show(female ? 'attire_skirt_f' : 'attire_wrap_m', true);
    // The hero's own headdress, sash and weapon replace the generic soldier kit; hiding it also
    // keeps the hero at a handful of draw calls at the strategic zoom. The lists are shared with the
    // consolidation's `dynamic` set so a new hero override cannot be merged into the rig.
    for (const name of HERO_HIDDEN_PARTS) tools.show(name, false);
    // His own macana comes with `attachHeroProp`: with the soldier's left on he carried two.
    for (const name of HERO_WEAPON_PARTS) tools.show(name, false);
    // Some rigs draw the named garments and others the consolidated merge; the helper dresses both.
    const pattern = heroPatternTexture(commander.pattern);
    const dyed = dyeHeroCloth(root, cloth, pattern, {
      onMaterial: (material) => tools.ownedMaterials.push(material),
      onGeometry: (geometry) => tools.track(geometry),
    });
    if (!dyed) console.warn(`[hero] ${commander.id}: no consolidated garment mesh to dye`);
    // The body under the tunic was painted with the palette tint when the rig was dressed; follow the hero
    // accent so a bulge through the longer uncu still reads as cloth, not as the soldier's tunic.
    this.rig?.setClothColors(cloth.getHex());
    const head = tools.bone('Head');
    if (head) {
      const pieces: [THREE.BufferGeometry, THREE.Color][] = [];
      const headdress = commander.headdress ?? 'band';
      // The band is the unit's own headband, fitted to its skull, in the hero's dark tone; the llauto is a fitted
      // head of its own. A free ring at the head bone sat round the neck, and one at a fixed height floated.
      if (headdress !== 'none' && headdress !== 'llauto') {
        tools.show('attire_headband', true);
        tint('attire_headband', dark);
      }
      if (headdress === 'feathers') {
        for (let i = 0; i < 3; i++) {
          const feather = new THREE.ConeGeometry(0.038, 0.3 - i * 0.04, 5).translate((i - 1) * 0.07, 0.24, -0.02);
          feather.rotateZ((i - 1) * 0.28);
          pieces.push([feather, i % 2 === 0 ? accent : cream]);
        }
      } else if (headdress === 'llauto') {
        pieces.push(...incaNobleHeadPieces(!female, accent, cloth));
      } else if (headdress === 'turban') {
        // Wound above the brow line (the Mamas' eyebrows end at y 0.18): lower, it covered the forehead and the
        // brows drew over it.
        pieces.push([new THREE.CylinderGeometry(0.088, 0.108, 0.075, 12).translate(0, 0.225, -0.012), accent]);
        pieces.push([new THREE.CylinderGeometry(0.11, 0.11, 0.014, 12).translate(0, 0.192, -0.012), dark]);
      }
      const hair = commander.hair ?? 'loose';
      if (hair === 'bun') {
        const bun = new THREE.SphereGeometry(0.09, 8, 6);
        bun.scale(1, 0.8, 1);
        bun.translate(0, 0.12, -0.1);
        pieces.push([bun, new THREE.Color(0x2a1e16)]);
        pieces.push([new THREE.TorusGeometry(0.06, 0.012, 5, 12).rotateX(Math.PI / 2).translate(0, 0.14, -0.11), dark]);
      } else if (hair === 'braids') {
        for (const side of [-1, 1]) {
          pieces.push([
            new THREE.CylinderGeometry(0.025, 0.04, 0.52, 5).translate(side * 0.075, -0.16, -0.12),
            new THREE.Color(0x2a1e16),
          ]);
          pieces.push([
            new THREE.TorusGeometry(0.035, 0.01, 4, 8).rotateX(Math.PI / 2).translate(side * 0.075, -0.38, -0.12),
            dark,
          ]);
        }
      } else if (hair === 'topknot') {
        pieces.push([new THREE.SphereGeometry(0.065, 7, 5).translate(0, 0.27, 0.02), new THREE.Color(0x2a1e16)]);
        pieces.push([new THREE.TorusGeometry(0.05, 0.01, 4, 10).rotateX(Math.PI / 2).translate(0, 0.22, 0.02), dark]);
      }
      const merged = mergeColoredGeometry(pieces);
      if (merged) {
        const mesh = new THREE.Mesh(tools.track(merged), accessoryMaterial());
        mesh.name = 'attire_hero_head';
        tools.enableShadows(mesh);
        head.add(mesh);
      }
    }
    const headPosition = tools.bonePosition('Head');
    if (commander.ears && headPosition) {
      const gold = new THREE.MeshStandardMaterial({ color: 0xd8b050, roughness: 0.45, metalness: 0.4 });
      tools.ownedMaterials.push(gold);
      const spools = earSpoolGeometry();
      if (spools) {
        const mesh = new THREE.Mesh(tools.track(spools), gold);
        mesh.name = 'attire_hero_ears';
        tools.enableShadows(mesh);
        tools.attach('Head', mesh, headPosition.clone());
      }
    }
    const spine = tools.bonePosition('spine_03');
    if (!spine) return;
    const stone = new THREE.Color(0x8a8172);
    const wood = new THREE.Color(0x6b4a2f);
    // A shoulder mantle that follows the torso (wider than deep, a slight flare) with a dark woven hem; a
    // round bell stood off the back like a board when the torso leaned.
    const mantleLength = commander.mantle === 'long' ? 0.56 : 0.44;
    const mantleArc = [Math.PI * 0.2, Math.PI * 1.5] as const;
    // The male torso is a hand wider: a mantle cut for the Mamas sank into it and showed as loose patches.
    const bulk = commander.bulk ?? 1;
    const [mantleTop, mantleHem] = female ? [0.235, 0.3] : [0.315 * bulk, 0.38 * bulk];
    const mantle = new THREE.CylinderGeometry(mantleTop, mantleHem, mantleLength, 14, 1, true, ...mantleArc);
    const hem = new THREE.CylinderGeometry(
      mantleHem + 0.001,
      mantleHem + 0.006,
      0.035,
      14,
      1,
      true,
      ...mantleArc,
    ).translate(0, -mantleLength / 2 + 0.03, 0);
    // The Mamas' torso is wider than deep; the men's is round and sits a little behind the spine bone.
    for (const geometry of [mantle, hem]) {
      if (female) geometry.scale(1.06, 1, 0.94);
      else geometry.translate(0, 0, -0.03);
    }
    const clothPieces: [THREE.BufferGeometry, THREE.Color][] =
      commander.mantle === 'none'
        ? []
        : [
            [mantle, light],
            [hem, dark],
            [new THREE.BoxGeometry(0.09, 0.46, 0.025).rotateZ(0.62).translate(0, -0.02, 0.14), dark],
          ];
    if (commander.mantle === 'none') for (const geometry of [mantle, hem]) geometry.dispose();
    if (commander.carryBundle) {
      clothPieces.push([new THREE.BoxGeometry(0.26, 0.3, 0.16).translate(0, -0.08, -0.22), cream]);
      clothPieces.push([new THREE.BoxGeometry(0.28, 0.06, 0.17).translate(0, 0.08, -0.22), dark]);
    }
    clothPieces.push(...heroGarmentPieces(commander.garment, { accent, cream, dark, stone, wood }));
    const torso = mergeColoredGeometry(clothPieces);
    if (torso) {
      const mesh = new THREE.Mesh(tools.track(torso), accessoryMaterial());
      mesh.name = 'attire_hero_cloth';
      tools.enableShadows(mesh);
      tools.attach('spine_03', mesh, new THREE.Vector3(spine.x, spine.y - 0.02, spine.z));
    }
    // Usuta sandals: the Ayar walked barefoot beside a sheet-built Ayar Manco who wears his.
    for (const side of ['l', 'r'] as const) {
      const foot = root.getObjectByName(`foot_${side}`);
      const usuta = foot && usutaPieces(root, side);
      const sandal = usuta && mergeColoredGeometry(usuta);
      if (!foot || !sandal) continue;
      const mesh = new THREE.Mesh(tools.track(sandal), accessoryMaterial());
      mesh.name = `attire_hero_sandal_${side}`;
      tools.enableShadows(mesh);
      foot.add(mesh);
    }
    this.attachHeroProp(tools, commander, { accent, dark, stone, wood }, accessoryMaterial);
  }

  /** A lord already in the cloth of his rank: his headdress and ear spools, and a mantle in the hero's own colour. */
  private dressNoble(commander: CommanderDef): void {
    const root = this.rig?.root;
    if (!root) return;
    const female = this.unit.gender === 'female';
    const chimu = this.rig?.variantId?.startsWith('chimu') ?? false;
    const tools = createRigAttireTools(root);
    this.heroAttire = tools;
    tools.show('attire_andean_shield', false);
    for (const name of HERO_WEAPON_PARTS) tools.show(name, commander.weapon !== 'none');
    const material = (): THREE.MeshStandardMaterial => {
      const made = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide });
      tools.ownedMaterials.push(made);
      return made;
    };
    const head = tools.bone('Head');
    const headGeometry = mergeColoredGeometry(nobleHeadPieces(commander, chimu) ?? []);
    if (head && headGeometry) {
      const mesh = new THREE.Mesh(tools.track(headGeometry), material());
      mesh.name = 'attire_hero_head';
      head.add(mesh);
    }
    const headPosition = tools.bonePosition('Head');
    const spools = !female && headPosition ? earSpoolGeometry() : null;
    if (spools && headPosition) {
      const gold = new THREE.MeshStandardMaterial({ color: 0xb8924a, roughness: 0.45, metalness: 0.4 });
      tools.ownedMaterials.push(gold);
      const mesh = new THREE.Mesh(tools.track(spools), gold);
      mesh.name = 'attire_hero_ears';
      tools.attach('Head', mesh, headPosition.clone());
    }
    // The mantle is the figure's own, fitted to its back; one without a colour of his own keeps his side's.
    if (commander.accent) {
      const hsl = { h: 0, s: 0, l: 0 };
      heroClothTone(new THREE.Color(commander.accent)).getHSL(hsl);
      tools.tint('attire_noble_mantle', new THREE.Color().setHSL(hsl.h, hsl.s * 0.7, hsl.l * 0.66).getHex());
    }
  }

  /** The prop of a hero whose garments come from a reference sheet: its staff, sling or tool, nothing else. */
  private dressSheetHero(commander: CommanderDef): void {
    const root = this.rig?.root;
    if (!root) return;
    const tools = createRigAttireTools(root);
    this.heroAttire = tools;
    const accent = new THREE.Color(commanderAccent(commander));
    const dark = heroClothTone(accent).multiplyScalar(0.52);
    const material = (): THREE.MeshStandardMaterial => {
      const made = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.05 });
      tools.ownedMaterials.push(made);
      return made;
    };
    this.attachHeroProp(
      tools,
      commander,
      { accent, dark, stone: new THREE.Color(0x8a8172), wood: new THREE.Color(0x6b4a2f) },
      material,
    );
  }

  /** The hero's hand prop on `hand_r` and the attack clip that goes with it. */
  private attachHeroProp(
    tools: ReturnType<typeof createRigAttireTools>,
    commander: CommanderDef,
    palette: { accent: THREE.Color; dark: THREE.Color; stone: THREE.Color; wood: THREE.Color },
    accessoryMaterial: () => THREE.MeshStandardMaterial,
  ): void {
    const { accent, dark, stone, wood } = palette;
    const root = this.rig?.root;
    const hand = (root && handGripPosition(root, 'hand_r')) ?? tools.bonePosition('hand_r');
    if (!hand) return;
    const propPieces: [THREE.BufferGeometry, THREE.Color][] = [];
    if (commander.weapon === 'staff') {
      propPieces.push([new THREE.CylinderGeometry(0.03, 0.036, 2.0, 6).translate(0, -0.55, 0), wood]);
      propPieces.push([new THREE.ConeGeometry(0.09, 0.26, 5).translate(0, 0.5, 0), accent]);
      propPieces.push([new THREE.SphereGeometry(0.05, 6, 5).translate(0, 0.38, 0), stone]);
    } else if (commander.weapon === 'maul') {
      propPieces.push([new THREE.CylinderGeometry(0.035, 0.04, 0.95, 6).translate(0, -0.3, 0), wood]);
      propPieces.push([new THREE.BoxGeometry(0.3, 0.2, 0.2).translate(0, -0.78, 0), stone]);
      propPieces.push([new THREE.CylinderGeometry(0.05, 0.05, 0.06, 6).translate(0, -0.68, 0), dark]);
    } else if (commander.weapon === 'sling') {
      propPieces.push(...andeanSlingPieces(accent));
    } else if (commander.weapon === 'macana') {
      propPieces.push(...andeanMacanaPieces(wood, stone));
    } else if (commander.weapon === 'digging') {
      propPieces.push([new THREE.CylinderGeometry(0.028, 0.034, 1.3, 6).translate(0, -0.35, 0), wood]);
      propPieces.push([new THREE.ConeGeometry(0.055, 0.22, 5).rotateX(Math.PI).translate(0, -1.0, 0), stone]);
    }
    const prop = mergeColoredGeometry(propPieces);
    if (prop) {
      const mesh = new THREE.Mesh(tools.track(prop), accessoryMaterial());
      mesh.name = 'attire_hero_weapon';
      tools.enableShadows(mesh);
      tools.attach('hand_r', mesh, hand);
      if (root && commander.weapon === 'staff') this.heroStaff = uprightStaff(root, mesh);
      if (root && commander.weapon === 'macana') {
        closeHands(root, ['r']);
        holdInHand(root, 'r', mesh, HANDLE_IN_FIST);
        this.rig?.carryWeapon(['r']);
      }
    }
    const attackClip = commander.weapon === 'sling' ? 'OverhandThrow' : 'Sword_Regular_A';
    this.rig?.setClipOverride('attack', attackClip);
  }

  private pelvis: THREE.Object3D | null = null;
  /** Out of view, with its body hidden and unposed (`sync`). */
  private asleep = false;
  private missed = 0;

  attach(scene: THREE.Scene): void {
    this.scene = scene;
    this.view.attachTo(scene);
    this.view.setPosition(this.unit.pos.x, this.unit.pos.y, this.unit.pos.z);
  }

  private findPivots(model: THREE.Group): void {
    model.traverse((o) => {
      if (o.name === 'pivot:gun') {
        this.gunPivot = o as THREE.Group;
        this.gunBaseZ = this.gunPivot.position.z;
      }
      if (o.name === 'pivot:turret') this.turretPivot = o as THREE.Group;
      if (o.name === 'pivot:legL') this.legL = o as THREE.Group;
      if (o.name === 'pivot:legR') this.legR = o as THREE.Group;
      if (o.name === 'pivot:armL') this.armL = o as THREE.Group;
      if (o.name === 'pivot:armR') this.armR = o as THREE.Group;
      if (o.name === 'pivot:head') this.headPivot = o as THREE.Group;
      if (o.name === 'pivot:carry') {
        this.carryPivot = o as THREE.Group;
        for (const child of this.carryPivot.children) {
          const mesh = child as THREE.Mesh;
          if (!mesh.isMesh) continue;
          const m = (mesh.material as THREE.MeshStandardMaterial).clone();
          m.vertexColors = false;
          m.needsUpdate = true;
          mesh.material = m;
          if (!this.carryMat) this.carryMat = m;
        }
      }
    });
  }

  /** Seat the figure on a litter or bow it to the ground (presentation only). */
  setCourtPose(court: CourtPose): void {
    this.court = court.seated > 0 || court.prostrate > 0 || (court.squat ?? 0) > 0 ? court : null;
    if (this.court && this.rig) this.courtPoser ??= new CourtPoser(this.rig);
    else if (this.courtPoser && this.rig) {
      this.courtPoser.reset();
      this.courtPoser = null;
    }
  }

  /** Pick the rig's level of detail from the camera position (rigLod.ts); procedural models have one. */
  updateLod(eye: THREE.Vector3): void {
    if (!this.rig) return;
    const far = this.view.group.position.distanceTo(eye) > RIG_FAR_DISTANCE;
    if (far === this.far) return;
    this.far = far;
    setRigFar(this.rig.root, far);
  }

  /**
   * `seen` is false for a figure well outside the view. That one, or one the fog covers, is left unposed, and
   * the time it missed is played at once when it comes back.
   */
  sync(dt: number, time: number, seen = true): void {
    this.ensureHeroIdentity();
    this.joinPieces();
    const u = this.unit;
    this.setAsleep(!seen || !this.view.group.visible);
    if (this.asleep) this.missed = Math.min(this.missed + dt, MAX_MISSED);
    else {
      this.animate(dt + this.missed, time);
      this.missed = 0;
    }
    this.carry();
    this.keepDistance(dt);
    this.view.setPosition(u.pos.x + this.step.x, u.pos.y, u.pos.z + this.step.z);
    this.view.setFacing(u.yaw);
    this.holdGround();
    this.view.group.position.y += this.bobY;
    this.view.updateHealth(u.hp / u.maxHp);
  }

  /** The man this one fights hand to hand, both on foot; null for everyone else. */
  setDuel(foe: Unit | null): void {
    this.duel = foe;
  }

  /** Strike, recover, stand on guard and parry, each at his own beat (`blowDelay`). */
  private tradeBlows(dt: number): void {
    const { unit: u, fight: f, rig } = this;
    if (!rig || !this.duel) return;
    const every = u.stats.attackSpeed;
    if (!f.on) Object.assign(f, { on: true, cooldown: 0, wait: -1, left: 0, guard: false, struck: -1 });
    if (u.attackCooldown > f.cooldown + 0.05) f.wait = blowDelay(u.id, this.duel.id, ++f.turn, every);
    f.cooldown = u.attackCooldown;
    // A blow about to fall is not broken off by the one received.
    if (f.struck >= 0 && (f.struck -= dt) < 0 && (f.wait < 0 || f.wait > 0.35)) rig.playHit();
    if (rig.hitPlaying) {
      if (f.wait >= 0) f.wait = Math.max(0, f.wait - dt);
      return;
    }
    f.left -= dt;
    if (f.wait >= 0 && (f.wait -= dt) < 0) {
      const pick = ownShare(u.id, f.turn + 31);
      // The long overhead blow only where there is time for it.
      const swing = SWINGS[pick < 0.45 ? 0 : pick < 0.85 || every < 1.3 ? 1 : 2];
      const length = rig.strike(swing);
      if (!length) return;
      f.rate = Math.min(1.35, Math.max(0.85, length / (every * 0.95))) * (0.94 + ownShare(u.id, 7) * 0.12);
      f.left = length / f.rate;
      f.guard = false;
      this.duel.unitView?.parry(ownShare(u.id, f.turn + 57));
    } else if (f.left <= 0 && !f.guard) {
      rig.strike(GUARD, true, 0.2);
      f.rate = 0.9 + ownShare(u.id, 11) * 0.25;
      f.guard = true;
    }
  }

  /** The rival's blow is coming: on guard he mostly parries it, or else it shakes him as it lands. */
  private parry(chance: number): void {
    const f = this.fight;
    if (!f.on || !f.guard || !this.rig) return;
    if (chance > 0.6) {
      f.struck = 0.26;
      return;
    }
    f.rate = 1.25;
    f.left = Math.min(0.75, this.rig.strike(PARRY) / f.rate);
    f.guard = false;
  }

  /** Ease the figure to arm's length of its rival. */
  private keepDistance(dt: number): void {
    const want = this.duel ? meleeStep(this.unit.pos, this.duel.pos) : NO_STEP;
    const ease = Math.min(1, dt * 7);
    this.step.x += (want.x - this.step.x) * ease;
    this.step.z += (want.z - this.step.z) * ease;
  }

  /** The strike clips carry the hips a stride forward: of two rivals, each ended up inside the other. */
  private holdGround(): void {
    if (this.asleep || !this.rig || (this.step.x === 0 && this.step.z === 0)) return;
    this.pelvis ??= this.rig.root.getObjectByName('pelvis') ?? null;
    if (!this.pelvis) return;
    const at = this.view.group.position;
    const back = lungeBack(this.pelvis.getWorldPosition(HIPS).sub(at), this.step);
    at.x += back.x;
    at.z += back.z;
  }

  /** On the first frame, once any commander's tag is known; the one tagged later is split again. */
  private joinPieces(): void {
    if (this.joined || this.identityDressed || !this.rig?.variantId) return;
    this.joined = true;
    if (!ONE_PIECE.test(this.rig.variantId)) return;
    // The new piece starts at full detail: give it the level the figure already had.
    this.rig.setOnePiece(true);
    if (this.far) setRigFar(this.rig.root, true);
  }

  /** Show a figure left out of view: the camera moved while the clock is stopped. */
  wake(): void {
    this.setAsleep(false);
  }

  /** The body stays on the field, in view or not: nothing syncs it after this. */
  die(): void {
    this.wake();
    this.rig?.playDeath();
  }

  private setAsleep(asleep: boolean): void {
    if (!this.rig || asleep === this.asleep) return;
    this.asleep = asleep;
    this.rig.setAsleep(asleep);
  }

  private animate(dt: number, time: number): void {
    const u = this.unit;
    if (this.rig) {
      const order = u.orderQueue[0]?.kind;
      const working = u.isWorkingNow();
      const speed = Math.hypot(u.vel.x, u.vel.z);
      // Preparing a field is digging with the stick, not raising a building: play the work clip.
      const onField = working && !!u.ctx?.buildings.get(u.orderQueue[0]?.entityId ?? -1)?.isFarm;
      const tilling = onField && order === 'build';
      // A mount charges at the gallop; anyone on foot hurrying keeps a brisk walk, since the jog slowed to
      // that pace floats between strides, as if hopping.
      const charging = (order === 'attack' || order === 'attack_move') && this.rig.chargeRuns();
      const brisk = u.walksBriskly && !this.rig.chargeRuns() && speed > u.stats.speed * BRISK_MIN_SHARE;
      const running = this.rig.hasState('run') && (charging || speed > this.rig.runSpeedThreshold());
      const onSite = u.siteWork && !order && speed <= 0.15;
      const tool = onSite ? u.siteTool : null;
      const state = rigClipStateFor({
        moving: speed > 0.15,
        gathering: (working && (order === 'gather' || tilling)) || tool !== null,
        building: (working && order === 'build' && !tilling) || onSite,
        attacking: u.isAttackingTarget() || (order === 'attack' && u.targetEntityId !== null),
        carrying: u.carryCountNow() > 0,
        running,
        brisk,
        chopping: tool ? tool === 'axe' : CHOP_NODES.has(u.lastGather?.kind ?? ''),
        // A field is a building: whoever works it has no `lastGather`.
        task: tool ? (tool === 'pick' ? 'mine' : 'tree') : onField ? 'farm' : u.lastGather?.kind,
      });
      this.rig.setWorkTool(tool);
      this.fencer ??= this.rig.fences();
      if (state === 'attack' && this.duel && !this.court && this.fencer) this.tradeBlows(dt);
      else {
        this.fight.on = false;
        this.rig.play(this.court ? 'idle' : state);
      }
      if (!u.dead && !this.fight.on && u.hitReact > 0 && !this.rig.hitPlaying) this.rig.playHit();
      this.animateFishing(state === 'gather', time);
      if (state === 'hunt' && this.rig.hasState('hunt') && u.lastGather)
        u.ctx?.resourceNodes.get(u.lastGather.id)?.nodeView?.shyFrom(u.pos);
      const reference = this.rig.referenceSpeed(state);
      const maxRate = state === 'run' ? RUN_CLIP_RATE_MAX : WALK_CLIP_RATE_MAX;
      this.rig.setPlaybackRate(
        reference ? clamp(speed / reference, WALK_CLIP_RATE_MIN, maxRate) : this.fight.on ? this.fight.rate : 1,
      );
      this.courtPoser?.reset();
      this.rig.update(dt);
      this.bobY = (this.court && this.courtPoser?.apply(this.court, this.view.group.scale.y)) || -SOLE_GAP;
      if (!u.dead) this.heroStaff?.(state);
      return;
    }
    const walk = u.walkCycle;
    if (this.gunPivot) {
      const recoil = u.attackCooldown > u.stats.attackSpeed - 0.12 ? -0.15 : 0;
      this.gunPivot.position.z = this.gunBaseZ + recoil;
    }
    if (this.turretPivot) {
      let aimYaw = Math.sin(time * 0.6) * 0.05;
      if (u.targetEntityId !== null) {
        const target = u.ctx?.entitiesById?.get(u.targetEntityId) ?? u.ctx?.buildings?.get(u.targetEntityId);
        if (target) aimYaw = u.aimYawAt(target.pos.x, target.pos.z);
      }
      this.turretPivot.rotation.y = aimYaw;
    }
    this.bobY = 0;
    if (walk > 0.01) {
      const phase = walk * 3.2;
      const s = Math.sin(phase);
      const c = Math.cos(phase);
      if (this.legL) this.legL.rotation.x = s * 0.55;
      if (this.legR) this.legR.rotation.x = -s * 0.55;
      if (this.armL) this.armL.rotation.x = -s * 0.42;
      if (this.armR) this.armR.rotation.x = s * 0.42;
      if (this.headPivot) this.headPivot.rotation.x = c * 0.05;
      this.bobY = Math.abs(s) * 0.045;
    } else if (u.isWorkingNow()) {
      this.workAnim += dt;
      const chop = Math.abs(Math.sin(this.workAnim * 5.5));
      if (this.legL) this.legL.rotation.x = 0.12;
      if (this.legR) this.legR.rotation.x = -0.12;
      if (this.armR) this.armR.rotation.x = -0.15 - chop * 0.85;
      if (this.armL) this.armL.rotation.x = -0.25 - chop * 0.15;
      if (this.headPivot) this.headPivot.rotation.x = 0.14 + chop * 0.08;
      this.bobY = -chop * 0.02;
    } else {
      this.workAnim = this.workAnim + (0 - this.workAnim) * Math.min(1, dt * 8);
      const idle = Math.sin(time * 1.6 + ((u.id * 1.61803398875) % 10));
      if (this.legL) this.legL.rotation.x = idle * 0.03;
      if (this.legR) this.legR.rotation.x = -idle * 0.03;
      if (this.armL) this.armL.rotation.x = idle * 0.02;
      if (this.armR) this.armR.rotation.x = idle * 0.02;
      if (this.headPivot) this.headPivot.rotation.x = idle * 0.02;
      this.bobY = idle * 0.014;
    }
    if (this.armR) {
      if (u.targetEntityId !== null && walk <= 0.01 && u.orderQueue[0]?.kind === 'attack') {
        const recoil = u.attackCooldown > u.stats.attackSpeed - 0.12 ? -0.25 : 0;
        this.armR.rotation.x = -1.05 + recoil;
      } else if (this.gunPivot && walk <= 0.01 && u.orderQueue[0]?.kind === 'attack') {
        this.armR.rotation.x = -0.9;
      }
    }
  }

  /** A fisher casts a cotton net over the fishing ground and drags it back (presentation only). */
  private animateFishing(gathering: boolean, time: number): void {
    const u = this.unit;
    const ground = gathering && u.lastGather?.kind === 'fishing' ? u.lastGather : null;
    this.rig?.setGatherKind(ground ? 'fishing' : (u.lastGather?.kind ?? null));
    if (!ground || !this.scene) {
      this.net?.hide();
      return;
    }
    this.net ??= new FishingNetFx(this.scene);
    this.rig?.setNetInHand(this.net.update(time, u.id, u.pos, ground));
  }

  private carry(): void {
    const u = this.unit;
    const carrying = u.carryCountNow() > 0;
    const res = u.carriedResource();
    // Remember where the food came from while it is carried: a catch shows as fish, not field produce.
    if (!carrying) this.loadSource = null;
    else if (u.lastGather?.kind) this.loadSource = u.lastGather.kind;
    const load = res === 'food' && this.loadSource === 'fishing' ? 'fish' : res;
    // A caravan is a load on legs: its bales go only when the capital has nothing to give it.
    // A mission's mules say what they carry with their tag.
    if (u.kind === 'caravan') this.rig?.setCarrying(!u.unladen, CARRY_COLORS[res], u.tag);
    else this.rig?.setCarrying(carrying, CARRY_COLORS[res], load);
    if (!this.carryPivot) return;
    this.carryPivot.visible = carrying;
    if (carrying && this.carryMat) this.carryMat.color.setHex(CARRY_COLORS[res]);
  }

  dispose(): void {
    this.net?.dispose();
    this.net = null;
    if (this.view.group.parent) this.view.group.parent.remove(this.view.group);
    this.view.dispose();
    if (this.rig) {
      this.rig.dispose();
      this.rig = null;
    } else {
      disposeModel(this.view.group);
    }
    this.heroAttire?.dispose();
    this.heroAttire = null;
    this.heroStaff = null;
  }
}

/** Three feathers swept back from the top of a morion or bicorn, in the commander's accent and white. */
function fieldPlumePieces(accent: THREE.Color): [THREE.BufferGeometry, THREE.Color][] {
  const plume: [THREE.BufferGeometry, THREE.Color][] = [];
  // Feathers swept back from the crown, not standing up like a spike.
  for (let i = 0; i < 3; i++) {
    const length = 0.34 - i * 0.04;
    const feather = new THREE.ConeGeometry(0.045, length, 6);
    feather.translate(0, length / 2, 0).scale(1, 1, 0.55);
    feather.rotateX(-1.15 - i * 0.2).rotateZ((i - 1) * 0.18);
    // Rooted at the top of the crown (a bicorn rises to ~0.35 over the head bone), so it clears the hat.
    plume.push([feather.translate(0, 0.335, 0.0 - i * 0.02), i === 1 ? new THREE.Color(0xe8e0d0) : accent]);
  }
  return plume;
}

type UprightStaff = (state: RigClipState) => void;

/**
 * Re-aim a staff after each clip frame so it stays plumb while its bearer stands or walks. Fixed to the wrist
 * it followed the arm's swing, and on every step it lay across the air in front of him. In a blow the clip
 * owns it.
 */
export function uprightStaff(root: THREE.Object3D, staff: THREE.Object3D): UprightStaff | null {
  const hand = staff.parent;
  if (!hand) return null;
  const held = staff.quaternion.clone();
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  return (state) => {
    if (state === 'attack') {
      staff.quaternion.copy(held);
      return;
    }
    boneToRoot(root, hand, matrix).decompose(position, rotation, scale);
    staff.quaternion.copy(rotation.invert());
  };
}

/**
 * Centre of the visible hand (the skinned vertices the hand bone leads), in world space. The hand bone sits at
 * the wrist, so a prop hung there floated beside the palm; from the hand's own vertices it lands in the grip.
 */
function handGripPosition(root: THREE.Object3D, boneName: string): THREE.Vector3 | null {
  let body: THREE.SkinnedMesh | null = null;
  root.traverse((object) => {
    const mesh = object as THREE.SkinnedMesh;
    if (body || !mesh.isSkinnedMesh || !mesh.visible || !/^(Body_|GEO-)/.test(mesh.name)) return;
    if (mesh.skeleton.bones.some((bone) => bone.name === boneName)) body = mesh;
  });
  if (!body) return null;
  const mesh: THREE.SkinnedMesh = body;
  const index = mesh.skeleton.bones.findIndex((bone) => bone.name === boneName);
  const skinIndex = mesh.geometry.getAttribute('skinIndex');
  const skinWeight = mesh.geometry.getAttribute('skinWeight');
  if (!skinIndex || !skinWeight) return null;
  // The bones are the mesh's siblings: bring the whole rig to its current pose before skinning the vertices.
  root.updateMatrixWorld(true);
  mesh.skeleton.update();
  const centre = new THREE.Vector3();
  const vertex = new THREE.Vector3();
  let count = 0;
  for (let i = 0; i < skinIndex.count; i++) {
    let best = 0;
    for (let k = 1; k < 4; k++) if (skinWeight.getComponent(i, k) > skinWeight.getComponent(i, best)) best = k;
    if (skinIndex.getComponent(i, best) !== index) continue;
    mesh.getVertexPosition(i, vertex);
    centre.add(vertex.applyMatrix4(mesh.matrixWorld));
    count++;
  }
  return count ? centre.divideScalar(count) : null;
}
