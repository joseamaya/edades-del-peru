import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import {
  BRISK_CLIP_REFERENCE_SPEED,
  RIG_CLIP_STATES,
  RIG_VARIANT_CLIPS,
  RUN_CLIP_SPEED_THRESHOLD,
  WALK_CLIP_REFERENCE_SPEED,
  type RigClipState,
  type RigVariant,
} from '../model/defs/modelAssets';
import type { LoadedModelAsset } from './ModelAssets';
import { applyRigVariant, type RigVariantHandle } from './rigVariants';
import { BRISK_WALK_CLIP } from './briskWalk';
import { CRAFT_CLIP, createCraftProp, type CraftId } from './craftProps';
import type { WorkTool } from '../campaign/types';
import { isNaturalLook } from './naturalLook';
import { buildWorkClip, type WorkClipName } from './workClips';
import { limitShadowCasters } from './shadowCasters';
import { armedClip, isCarriedClip, type Side } from './handGrip';
import { drawAsOnePiece, type OnePiece } from './onePiece';

/** The pre-Inca workers' own gestures, in the missions with the natural look; the rest keep the library's clips. */
const PREINCA_WORK: Partial<Record<RigClipState, WorkClipName>> = {
  chop: 'Fell_Loop',
  quarry: 'Quarry_Loop',
  dig: 'Dig_Loop',
  hunt: 'Hunt_Loop',
  build: 'Lay_Loop',
};
/** The swing of each tool a Republican crew takes up (`setWorkTool`). */
const TOOL_CLIP: Record<WorkTool, WorkClipName> = { pick: 'Quarry_Loop', axe: 'Fell_Loop' };
const PREINCA_WORKER = /^(caral|chavin|moche|wari)_worker_/;

/** A solved gesture, built the first time a figure needs it and shared with the asset's own clips. */
function workClip(asset: LoadedModelAsset, name: WorkClipName): THREE.AnimationClip {
  let clip = asset.clipNames.get(name);
  if (!clip) {
    clip = buildWorkClip(name, asset.scene, asset.clipNames.get(asset.definition.clips.idle!)!);
    asset.clipNames.set(name, clip);
  }
  return clip;
}

/**
 * One animated instance of a shared rigged asset. The clone owns its skeleton
 * and mixer; geometry, materials, textures and clips stay shared with the
 * asset cache, so `dispose()` must never dispose them.
 */
export class RigInstance {
  readonly root = new THREE.Group();
  private workTool: WorkTool | null = null;
  private readonly asset: LoadedModelAsset;
  private readonly model: THREE.Object3D;
  private readonly mixer: THREE.AnimationMixer;
  private readonly actions = new Map<RigClipState, THREE.AnimationAction>();
  private readonly deathAction: THREE.AnimationAction | null = null;
  private readonly hitAction: THREE.AnimationAction | null = null;
  private hitRemaining = 0;
  /** Minimum spacing between hit reactions so a burst of damage does not restart the flinch. */
  private hitCooldown = 0;
  private pendingState: RigClipState | null = null;
  private preHitState: RigClipState | null = null;
  private current: RigClipState | null = null;
  private variant: RigVariantHandle | null = null;
  readonly variantId: RigVariant | null;
  private onePiece: OnePiece | null = null;
  private craft: CraftId | null = null;
  private craftProp: THREE.Mesh | null = null;
  private disposed = false;
  private warnedMissingAttack = false;

  /** Seconds of the fall still to play; null while alive, negative once it lies still. */
  private deathLeft: number | null = null;

  constructor(asset: LoadedModelAsset, variant?: RigVariant) {
    this.asset = asset;
    asset.refs++;

    this.model = cloneSkeleton(asset.scene);
    this.model.scale.setScalar(asset.definition.scale);
    this.model.rotation.y += asset.definition.yawOffset;
    // Normalise the bind-pose feet to y=0 when the asset is terrain-bound; a
    // small clearance keeps walk clips from dipping below the ground.
    if (asset.definition.ground) {
      this.model.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(this.model);
      if (Number.isFinite(bounds.min.y)) this.model.position.y -= bounds.min.y;
      this.model.position.y += asset.definition.groundClearance ?? 0;
    }
    this.root.name = `rig:${asset.id}`;
    this.root.add(this.model);

    this.mixer = new THREE.AnimationMixer(this.model);
    const deathClip = asset.definition.deathClip ? asset.clipNames.get(asset.definition.deathClip) : undefined;
    if (deathClip) {
      this.deathAction = this.mixer.clipAction(deathClip);
      this.deathAction.setLoop(THREE.LoopOnce, 1);
      this.deathAction.clampWhenFinished = true;
    }
    const hitClip = asset.definition.hitClip ? asset.clipNames.get(asset.definition.hitClip) : undefined;
    if (hitClip) {
      this.hitAction = this.mixer.clipAction(hitClip);
      this.hitAction.setLoop(THREE.LoopOnce, 1);
      this.hitAction.clampWhenFinished = true;
    }
    // The shared states plus anything the asset or the variant maps (a variant can add a clip the base asset
    // omits, e.g. the Andean worker's felling swing); fauna add `eat` and fliers `flap`.
    const states = new Set<RigClipState>(RIG_CLIP_STATES);
    for (const state of Object.keys(asset.definition.clips) as RigClipState[]) states.add(state);
    const overrides = variant ? RIG_VARIANT_CLIPS[variant] : undefined;
    if (overrides) for (const state of Object.keys(overrides) as RigClipState[]) states.add(state);
    for (const state of states) {
      const override = variant ? RIG_VARIANT_CLIPS[variant]?.[state] : undefined;
      const name = override === null ? undefined : (override ?? asset.definition.clips[state]);
      const clip = name ? asset.clipNames.get(name) : undefined;
      if (!clip) continue;
      this.actions.set(state, this.mixer.clipAction(clip));
    }
    if (variant && isNaturalLook() && PREINCA_WORKER.test(variant)) {
      for (const [state, name] of Object.entries(PREINCA_WORK) as [RigClipState, WorkClipName][])
        this.actions.set(state, this.mixer.clipAction(workClip(asset, name)));
    }
    const brisk = asset.clipNames.get(BRISK_WALK_CLIP);
    if (brisk && this.actions.has('walk')) this.actions.set('brisk', this.mixer.clipAction(brisk));

    this.play('idle', 0);
    this.mixer.update(0);
    this.variantId = variant ?? null;
    if (variant) {
      this.model.updateMatrixWorld(true);
      this.variant = applyRigVariant(this, variant);
    }
    // A humanoid rig is ~14 materials; only its silhouette needs to cast. Variant dressing has already
    // shown/hidden parts, so this is the point where "visible" means what the player sees.
    limitShadowCasters(this.model);
  }

  get currentState(): RigClipState | null {
    return this.current;
  }

  /** Clip actually playing, useful for tests and diagnostics. */
  get currentClipName(): string | null {
    return this.current ? (this.actions.get(this.current)?.getClip().name ?? null) : null;
  }

  get time(): number {
    return this.mixer.time;
  }

  /** Whether the one-shot hit reaction is currently playing. */
  get hitPlaying(): boolean {
    return this.hitRemaining > 0;
  }

  /** Whether a dedicated death clip is registered for this asset. */
  hasDeathClip(): boolean {
    return this.deathAction !== null;
  }

  /** Whether the rig has a playable action for a state. */
  hasState(state: RigClipState): boolean {
    return this.actions.has(state);
  }

  /** Whether an attack order plays the run clip at any pace (`ModelAssetDefinition.chargeRuns`). */
  chargeRuns(): boolean {
    return this.asset.definition.chargeRuns === true;
  }

  /** Speed at which this rig should leave its walk/trot for the gallop. */
  runSpeedThreshold(): number {
    return this.asset.definition.runSpeedThreshold ?? RUN_CLIP_SPEED_THRESHOLD;
  }

  /** World units/s the locomotion clip was authored for, or null outside locomotion. */
  referenceSpeed(state: RigClipState): number | null {
    const actual = this.resolveState(state);
    if (actual === 'walk' || actual === 'walk_carry') {
      return this.asset.definition.walkReferenceSpeed ?? WALK_CLIP_REFERENCE_SPEED;
    }
    if (actual === 'brisk') return BRISK_CLIP_REFERENCE_SPEED;
    if (actual === 'run') {
      return (
        this.asset.definition.runReferenceSpeed ?? this.asset.definition.walkReferenceSpeed ?? WALK_CLIP_REFERENCE_SPEED
      );
    }
    return null;
  }

  /** Resolve a requested state to the action this rig actually has. */
  private resolveState(state: RigClipState): RigClipState {
    if (this.actions.has(state)) return state;
    // A rig without a gesture of its own for the task keeps the swing or the harvest clip.
    if (state === 'quarry') return this.resolveState('chop');
    if (state === 'dig' || state === 'hunt') return this.resolveState('gather');
    if (state === 'chop' && this.actions.has('gather')) return 'gather';
    // A rig without a gallop should keep its walk/trot, not freeze in idle.
    return (state === 'run' || state === 'brisk') && this.actions.has('walk') ? 'walk' : 'idle';
  }

  /** Crossfade to a gameplay state; missing states fall back to `idle` (or `run` to `walk`). */
  play(state: RigClipState, fade = 0.2): void {
    if (this.disposed) return;
    // A hit reaction owns the pose for a fraction of a second; keep the latest intent for the resume.
    if (this.hitRemaining > 0) {
      this.pendingState = state;
      return;
    }
    const actual = this.resolveState(state);
    if (state === 'attack' && actual === 'idle' && !this.warnedMissingAttack) {
      this.warnedMissingAttack = true;
      console.warn(`[rig] ${this.root.name} (${this.variantId ?? 'no variant'}) has no attack clip`);
    }
    const next = this.actions.get(actual);
    if (!next || this.current === actual) return;
    this.deathLeft = null;

    const previous = this.current ? this.actions.get(this.current) : undefined;
    next.reset();
    next.setEffectiveTimeScale(1);
    next.setEffectiveWeight(1);
    if (fade > 0) {
      next.fadeIn(fade).play();
      previous?.fadeOut(fade);
    } else {
      previous?.stop();
      next.play();
    }
    this.current = actual;
    if (this.craftProp) this.craftProp.visible = actual === 'craft';
    this.variant?.setTask?.(actual);
  }

  /** Whether its attack is the plain swing the combat clips go with (`meleeClips.ts`). */
  fences(): boolean {
    return this.actions.get('attack')?.getClip().name === 'Sword_Regular_A' && this.asset.clipNames.has('Swing_A');
  }

  /** Play a named combat clip as the attack state: once and held, or in a loop. Returns its length. */
  strike(name: string, loop = false, fade = 0.12): number {
    const clip = this.asset.clipNames.get(name);
    if (this.disposed || !clip || this.hitRemaining > 0) return 0;
    const next = this.mixer.clipAction(clip);
    const previous = this.current ? this.actions.get(this.current) : undefined;
    next.reset();
    next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
    next.clampWhenFinished = true;
    next.setEffectiveTimeScale(1);
    next.setEffectiveWeight(1);
    if (previous && previous !== next) previous.fadeOut(fade);
    next.fadeIn(previous === next ? 0 : fade).play();
    this.actions.set('attack', next);
    this.current = 'attack';
    return clip.duration;
  }

  /** Play a one-shot hit reaction over the current state; ignored when the asset has no clip. */
  playHit(fade = 0.08): void {
    if (this.disposed || !this.hitAction || this.hitRemaining > 0 || this.hitCooldown > 0 || !this.current) return;
    this.preHitState = this.current;
    this.pendingState = null;
    const previous = this.actions.get(this.current);
    this.hitAction.reset();
    this.hitAction.setEffectiveWeight(1);
    this.hitAction.fadeIn(fade).play();
    previous?.fadeOut(fade);
    this.hitRemaining = this.hitAction.getClip().duration;
    this.hitCooldown = 0.6;
  }

  /** Play the rig's death clip when it has one, otherwise freeze the current pose. */
  playDeath(): void {
    if (this.disposed) return;
    this.deathLeft = this.deathAction?.getClip().duration ?? 0;
    this.hitRemaining = 0;
    this.hitCooldown = 0;
    this.pendingState = null;
    this.preHitState = null;
    this.mixer.stopAllAction();
    this.current = null;
    this.variant?.onDeath?.();
    if (!this.deathAction) return;
    this.deathAction.reset();
    this.deathAction.setEffectiveWeight(1);
    this.deathAction.play();
  }

  /** Adjust the current clip's playback rate (walk speed matching). */
  setPlaybackRate(rate: number): void {
    if (this.disposed || !this.current) return;
    const action = this.actions.get(this.current);
    if (action) action.setEffectiveTimeScale(Math.max(0.1, rate));
  }

  /** Show/hide variant attachments (carried resources) without touching gameplay. */
  setCarrying(carrying: boolean, color?: number, resource?: string): void {
    this.variant?.setCarrying?.(carrying, color, resource);
  }

  /** Kind of the node being gathered (presentation: a fisher holds a net instead of the tool). */
  setGatherKind(kind: string | null): void {
    this.variant?.setGatherKind?.(kind);
  }

  /** Take up a pick or an axe for a work turn, with its two-handed swing, or put it away. */
  setWorkTool(tool: WorkTool | null): void {
    if (this.disposed || tool === this.workTool || !this.variant?.setWorkTool) return;
    this.workTool = tool;
    if (tool) this.setClip(tool === 'pick' ? 'quarry' : 'chop', workClip(this.asset, TOOL_CLIP[tool]));
    this.variant.setWorkTool(tool);
  }

  setNetInHand(inHand: boolean): void {
    this.variant?.setNetInHand?.(inHand);
  }

  /** Follow a hero accent on the body painted under the Andean tunic and skirt. */
  setClothColors(clothTint: number): void {
    this.variant?.setClothColors?.(clothTint);
  }

  /**
   * Re-map one gameplay state to another clip for this instance. The Ayar use it to give a slinger a
   * throw and a digging-stick bearer a tool swing without forking the shared rig or its variant table.
   */
  setClipOverride(state: RigClipState, clipName: string): void {
    if (this.disposed) return;
    const clip = this.asset.clipNames.get(clipName);
    if (clip) this.setClip(state, clip);
  }

  /** The arms its clips hold up on a weapon or a shield (`carryWeapon`). */
  raisedArms: readonly Side[] = [];

  /** Stand and walk with the named arms raised on what they hold (`armedClip`), from now on. */
  carryWeapon(sides: readonly Side[]): void {
    if (this.disposed) return;
    this.raisedArms = sides;
    const idle = this.asset.clipNames.get(this.asset.definition.clips.idle!)!;
    for (const [state, action] of [...this.actions]) {
      const clip = action.getClip();
      if (!isCarriedClip(clip.name)) continue;
      const key = `${clip.name}:armed-${sides.join('')}`;
      let armed = this.asset.clipNames.get(key);
      if (!armed) {
        armed = armedClip(this.asset.scene, this.asset.clipNames.get(clip.name)!, idle, sides);
        this.asset.clipNames.set(key, armed);
      }
      this.setClip(state, armed);
    }
    // Stopping the plain idle put the bones back in the bind pose: the rest of the dressing measures this one.
    this.mixer.update(0);
  }

  private setClip(state: RigClipState, clip: THREE.AnimationClip): void {
    const action = this.mixer.clipAction(clip);
    if (this.actions.get(state) === action) return;
    // The clip it replaces must not go on pulling at the pose.
    if (this.current === state) this.actions.get(state)?.stop();
    this.actions.set(state, action);
    if (this.current === state) {
      this.current = null;
      this.play(state, 0);
    }
  }

  /** Sit down to a craft, its things before the figure, until another state is played. */
  sitAt(craft: CraftId, fade = 0.4): void {
    if (this.disposed) return;
    if (this.craft !== craft) {
      this.craftProp?.removeFromParent();
      this.craftProp = createCraftProp(craft);
      this.root.add(this.craftProp);
      this.actions.set('craft', this.mixer.clipAction(workClip(this.asset, CRAFT_CLIP[craft])));
      this.craft = craft;
    }
    this.play('craft', fade);
  }

  update(dt: number): void {
    if (this.disposed) return;
    // A corpse lies for half a minute: once its fall has played, there is nothing left to pose.
    if (this.deathLeft !== null) {
      if (this.deathLeft < 0) return;
      this.deathLeft -= dt;
    }
    this.hitCooldown = Math.max(0, this.hitCooldown - dt);
    if (this.hitRemaining > 0) {
      this.hitRemaining = Math.max(0, this.hitRemaining - dt);
      if (this.hitRemaining === 0) {
        const resume = this.pendingState ?? this.preHitState ?? 'idle';
        this.pendingState = null;
        this.preHitState = null;
        this.hitAction?.fadeOut(0.15);
        // `fadeIn()` only schedules weight: an action that was never started stays at weight 0 and
        // `play()` would early-return on the current name. Clear the state so `play()` starts it.
        this.current = null;
        this.play(resume, 0.15);
      }
    }
    this.mixer.update(dt);
    this.variant?.update?.(dt);
  }

  /** Draw the whole figure with one call, or its separate pieces again. Off by default: see `onePiece.ts`. */
  setOnePiece(on: boolean): void {
    if (this.disposed || on === !!this.onePiece) return;
    if (on) this.onePiece = drawAsOnePiece(this.model, this.variantId ?? this.asset.id);
    else {
      this.onePiece?.split();
      this.onePiece = null;
    }
  }

  /**
   * Take the body out of the frame, or bring it back. Only the model under `root`: the fog owns `root.visible`,
   * and the ring and the health bar hang from it.
   */
  setAsleep(asleep: boolean): void {
    this.model.visible = !asleep;
    // three.js walks hidden objects too, some sixty bones a figure.
    if (asleep) this.model.updateMatrixWorld = () => {};
    else delete (this.model as Partial<THREE.Object3D>).updateMatrixWorld;
  }

  /** Release the instance's skeleton/mixer; shared resources stay cached. */
  dispose(): void {
    if (this.disposed) return;
    this.setOnePiece(false);
    this.disposed = true;
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.model);
    this.actions.clear();
    this.variant?.dispose();
    this.variant = null;
    this.root.removeFromParent();
    this.root.clear();
    this.asset.release();
  }
}
