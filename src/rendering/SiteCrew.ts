import { CHARACTER_SCALE } from './characterScale';
import * as THREE from 'three';
import { CourtPoser, type CourtPose } from './courtPose';
import type { CraftId } from './craftProps';
import { acquireRig, loadModelAsset } from './ModelAssets';
import { isNaturalLook } from './naturalLook';
import { holdShellTrumpet } from './preincaHeadwear';
import type { RigInstance } from './RigInstance';
import { RIG_FAR_DISTANCE, rigLodReady, setRigFar } from './rigLod';
import { HUMAN_BASE_ASSET_ID, type ModelAssetId, type RigVariant } from '../model/defs/modelAssets';

/** Workers on the Caral construction site in each phase (the camp is gone once the city is in use). */
export function crewCountForPhase(phase: string): number {
  if (phase === 'foundation' || phase === 'fill') return 6;
  if (phase === 'finished') return 3;
  return 0;
}

/** What a walker brings. */
export type CrewLoad = 'stone' | 'food' | 'wood' | 'grass' | 'adobe';

/** One figure of a crew: the rig asset, its variant, and whether it walks the route or works at a station. */
export interface CrewCast {
  asset: ModelAssetId;
  variant?: RigVariant;
  /** Something in the figure's right hand. */
  prop?: 'shell_trumpet';
  /** What this figure carries, when it is not the crew's load. */
  load?: CrewLoad;
}

export interface SiteCrewOptions {
  /** Figures in each site phase (0 hides the crew). */
  countForPhase?: (phase: string) => number;
  /**
   * A group that comes, stays at the route's end and goes back: how many figures it has now (0 while nobody is
   * there). It replaces the phases' coming and going crowd, so the road is empty between two groups.
   */
  group?: () => number;
  /** Stationary workers out of `target` figures; the rest walk the route. */
  workersFor?: (target: number) => number;
  /** The rig of figure `index`. */
  cast?: (index: number) => CrewCast;
  /** What the walkers' load holds (dressed stone by default). */
  load?: CrewLoad;
  /** Walkers carry a load (masons) or walk empty-handed (pilgrims). */
  carry?: boolean;
  /** Metres per second along the route. */
  speed?: number;
  /** Seconds at the route's start and end before turning back. */
  dwell?: [number, number];
  /** The clip played while waiting at a route end. */
  dwellClip?: 'build' | 'idle';
  /** The clip of the figures at the stations: at work by default, or only standing there (a crowd). */
  stationClip?: 'build' | 'idle';
  /** The figures at the stations sit or kneel on the ground, waiting. */
  stationSeated?: boolean;
  /** The figures at the stations sit at this craft instead (natural look only). */
  craft?: CraftId;
  /** The crew hides when the camera focus is farther than this from the route's middle. */
  visibleDistance?: number;
  /**
   * Width (metres) of the road the walkers share: each keeps his own lane across it, narrowing to the route's
   * ends (a gateway, a heap), so a crowd walks abreast instead of in one file. 0 keeps the single file.
   */
  laneWidth?: number;
  /** What the hover tooltip calls the crew: who they are and what they do. */
  label?: CrewLabel;
}

/** The hover tooltip's text for a crew (`InputController.computeHover`). */
export interface CrewLabel {
  title: string;
  detalle: string;
}

/** Default label for a crew with none authored. */
export const CREW_LABEL_FALLBACK: CrewLabel = { title: 'Gente del lugar', detalle: 'Vida del lugar' };
/** Screen distance (px) from a figure's chest within which the tooltip names his crew. */
export const CREW_PICK_PX = 18;
/** Metres from each route end over which a walker's lane closes onto the route. */
const LANE_TAPER = 4;
/** Metres between two figures of a group that travels together. */
const GROUP_GAP = 0.9;

const CARAL_CAST = (index: number): CrewCast => ({
  asset: HUMAN_BASE_ASSET_ID,
  variant: index % 2 === 0 ? 'caral_worker_m' : 'caral_worker_f',
});

/** On the ground: the men sit with their knees drawn up, the women kneel in their long dresses. */
const SQUATTING: CourtPose = { seated: 0, seatHeight: 0, prostrate: 0, squat: 1 };
const KNEELING: CourtPose = { seated: 0, seatHeight: 0, prostrate: 0, kneel: 1 };

/** Longest frame the crew follows at full pace: 0.25 s of real time at the campaign pace. */
const MAX_DT = 0.4;

interface Actor {
  rig: RigInstance;
  mode: 'carry' | 'work';
  /** 0..1 along the route for walkers. */
  progress: number;
  dir: 1 | -1;
  /** Seconds left at a route end before turning back. */
  dwell: number;
  station: { x: number; z: number; yaw: number };
  walkClip: 'walk' | 'walk_carry';
  /** Drawing the far geometry. */
  far: boolean;
  /** Holds a seated figure down; null for everyone else. */
  poser: CourtPoser | null;
  kneels: boolean;
  /** A group's figure on the move, against one standing at the road's end. */
  walking: boolean;
  /** Offset (metres, across the route) of this walker's lane at full width. */
  lane: number;
  /** This walker's pace against the crew's (0.85–1.15): no two walk in step. */
  pace: number;
}

/**
 * Presentation-only crew: figures walking a route and kneeling or building at stations, shown only in the site
 * phases that ask for them. At Caral, carriers shuttle shicra bags from the camp heap to the Pyramid Mayor's
 * west retaining wall; at Chavín, masons haul stone to each temple while it goes up and pilgrims walk from the
 * Mosna ford to the Plaza Circular. They are rigs in the scene, not `Unit`s: they never enter `game.units`, the
 * pathfinder or the selection surface, and they stay at ground level (no ramp or scaffold is attested).
 */
export class SiteCrew {
  readonly group = new THREE.Group();
  private actors: Actor[] = [];
  private phase = 'foundation';
  private loaded = false;
  private disposed = false;
  private readonly center = new THREE.Vector2();
  /** Cumulative distance at each route point, for placing walkers along a polyline. */
  private readonly marks: number[] = [0];
  private readonly length: number;
  private readonly countFor: (phase: string) => number;
  private readonly groupSize?: () => number;
  private readonly workersFor: (target: number) => number;
  private readonly cast: (index: number) => CrewCast;
  private readonly carry: boolean;
  private readonly cargo: CrewLoad;
  private readonly speed: number;
  private readonly dwellTimes: [number, number];
  private readonly dwellClip: 'build' | 'idle';
  private readonly stationClip: 'build' | 'idle';
  private readonly stationSeated: boolean;
  private readonly craft: CraftId | null;
  private readonly visibleDistance: number;
  private readonly laneWidth: number;
  readonly label: CrewLabel;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly heightAt: (x: number, z: number) => number,
    private readonly route: readonly { x: number; z: number }[],
    private readonly stations: readonly { x: number; z: number; yaw: number }[],
    options: SiteCrewOptions = {},
  ) {
    this.countFor = options.countForPhase ?? crewCountForPhase;
    this.groupSize = options.group;
    // Four carriers and two kneeling workers at the full camp; two carriers and one worker when reduced.
    this.workersFor =
      options.workersFor ?? ((target) => (stations.length ? (target >= 6 ? 2 : target >= 3 ? 1 : 0) : 0));
    this.cast = options.cast ?? CARAL_CAST;
    this.carry = options.carry ?? true;
    this.cargo = options.load ?? 'stone';
    this.speed = options.speed ?? 1.05;
    this.dwellTimes = options.dwell ?? [1.2, 1.6];
    this.dwellClip = options.dwellClip ?? 'build';
    this.stationClip = options.stationClip ?? 'build';
    this.stationSeated = options.stationSeated ?? false;
    this.craft = isNaturalLook() ? (options.craft ?? null) : null;
    this.visibleDistance = options.visibleDistance ?? 90;
    this.laneWidth = options.laneWidth ?? 0;
    this.label = options.label ?? CREW_LABEL_FALLBACK;
    this.group.name = 'site-crew';
    this.scene.add(this.group);
    const first = route[0]!;
    const last = route[route.length - 1]!;
    this.center.set((first.x + last.x) / 2, (first.z + last.z) / 2);
    let total = 0;
    for (let i = 1; i < route.length; i++) {
      total += Math.hypot(route[i]!.x - route[i - 1]!.x, route[i]!.z - route[i - 1]!.z);
      this.marks.push(total);
    }
    this.length = Math.max(0.01, total);
  }

  get count(): number {
    return this.actors.length;
  }

  get currentPhase(): string {
    return this.phase;
  }

  /** Load the rigs once; the crew stays empty if an asset is unavailable. */
  async load(): Promise<boolean> {
    const ids = new Set<ModelAssetId>();
    for (let i = 0; i < 16; i++) ids.add(this.cast(i).asset);
    const [assets] = await Promise.all([Promise.all([...ids].map((id) => loadModelAsset(id))), rigLodReady()]);
    if (this.disposed || assets.every((a) => !a)) return false;
    this.loaded = true;
    this.syncActors();
    return this.actors.length > 0 || this.targetCount() === 0;
  }

  setPhase(phase: string): void {
    this.phase = phase;
    if (this.loaded) this.syncActors();
  }

  /**
   * Advance the figures. `eye` (the camera position) picks each figure's level of detail; without it the
   * figures keep the detail they had.
   */
  update(dt: number, focus?: { x: number; z: number }, eye?: THREE.Vector3): void {
    if (this.disposed || !this.loaded) return;
    const far = focus ? Math.hypot(this.center.x - focus.x, this.center.y - focus.z) > this.visibleDistance : false;
    const step = Math.min(Math.max(0, dt), MAX_DT);
    if (this.groupSize) this.updateGroup(this.groupSize(), step);
    this.group.visible = this.targetCount() > 0 && !far && this.actors.length > 0;
    if (!this.group.visible) return;
    for (const actor of this.actors) {
      // The pose is turned on top of the clip, so the last one comes off before the clip moves on.
      actor.poser?.reset();
      actor.rig.update(step);
      if (actor.poser) {
        const { x, z } = actor.station;
        actor.rig.root.position.y =
          this.heightAt(x, z) + actor.poser.apply(actor.kneels ? KNEELING : SQUATTING, CHARACTER_SCALE);
      }
      if (eye) {
        const far = actor.rig.root.position.distanceTo(eye) > RIG_FAR_DISTANCE;
        if (far !== actor.far) {
          actor.far = far;
          setRigFar(actor.rig.root, far);
        }
      }
      if (actor.mode === 'work' || this.groupSize) continue;
      if (actor.dwell > 0) {
        actor.dwell -= step;
        if (actor.dwell <= 0) {
          actor.dir = actor.dir === 1 ? -1 : 1;
          actor.rig.play(actor.walkClip);
        }
        continue;
      }
      actor.progress += ((this.speed * actor.pace * step) / this.length) * actor.dir;
      if (actor.progress >= 1) {
        actor.progress = 1;
        actor.dwell = this.dwellTimes[1];
        actor.rig.play(this.dwellClip);
      } else if (actor.progress <= 0) {
        actor.progress = 0;
        actor.dwell = this.dwellTimes[0];
        actor.rig.play(this.dwellClip);
      }
      this.placeWalker(actor);
    }
  }

  /** Figures the crew shows now: the phase's, or the group on the road. */
  private targetCount(): number {
    return this.groupSize ? Math.max(this.groupSize(), this.actors.length) : this.countFor(this.phase);
  }

  /** Walk the group in from the road's far end, keep it at the near one, and walk it out when it leaves. */
  private updateGroup(size: number, step: number): void {
    if (size > 0 && !this.actors.length) this.syncActors();
    if (!this.actors.length) return;
    this.actors.forEach((actor, index) => {
      // They stand one behind another at the end of the road, and set out in the same order.
      const gap = (index * GROUP_GAP) / this.length;
      const goal = size > 0 ? Math.max(0, 1 - gap) : -gap;
      const left = goal - actor.progress;
      const walking = Math.abs(left) > 1e-4;
      if (walking !== actor.walking) actor.rig.play(walking ? actor.walkClip : this.dwellClip);
      actor.walking = walking;
      if (!walking) return;
      actor.dir = left > 0 ? 1 : -1;
      actor.progress += Math.sign(left) * Math.min(Math.abs(left), (this.speed * step) / this.length);
      this.placeWalker(actor);
      actor.rig.root.visible = actor.progress >= 0;
    });
    if (size > 0 || this.actors.some((actor) => actor.progress > 0)) return;
    for (const actor of this.actors) actor.rig.dispose();
    this.actors = [];
  }

  /**
   * Screen distance from a point to the crew's nearest figure (his chest), given a projection of world points to
   * the screen; null when the crew is hidden or no figure is within `px`. The tooltip uses it to name the crew.
   */
  figureNear(
    sx: number,
    sy: number,
    project: (x: number, y: number, z: number) => { x: number; y: number },
    px = CREW_PICK_PX,
  ): number | null {
    if (!this.group.visible) return null;
    let best: number | null = null;
    let bestD = px;
    for (const actor of this.actors) {
      const p = actor.rig.root.position;
      const s = project(p.x, p.y + 1, p.z);
      const d = Math.hypot(s.x - sx, s.y - sy);
      if (d < bestD) {
        bestD = d;
        best = d;
      }
    }
    return best;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.loaded = false;
    this.group.visible = false;
    for (const actor of this.actors) actor.rig.dispose();
    this.actors = [];
    this.group.removeFromParent();
  }

  /**
   * Rebuild the crew when the phase changes. A phase transition is rare, and rebuilding keeps the walkers and
   * workers split correct when the crew shrinks and grows again after a save.
   */
  private syncActors(): void {
    if (this.disposed) return;
    if (this.groupSize && this.actors.length) return;
    const target = this.groupSize ? this.groupSize() : this.countFor(this.phase);
    if (this.actors.length === target) {
      if (!target) this.group.visible = false;
      return;
    }
    for (const actor of this.actors) actor.rig.dispose();
    this.actors = [];
    if (!target) {
      this.group.visible = false;
      return;
    }
    const workers = this.workersFor(target);
    const walkers = target - workers;
    for (let index = 0; index < target; index++) {
      const cast = this.cast(index);
      const rig = acquireRig(cast.asset, cast.variant);
      if (!rig) continue;
      rig.root.scale.setScalar(CHARACTER_SCALE);
      this.group.add(rig.root);
      if (cast.prop === 'shell_trumpet') holdShellTrumpet(rig.root);
      const mode: Actor['mode'] = index < walkers ? 'carry' : 'work';
      const station = this.stations[(index - walkers) % Math.max(1, this.stations.length)] ?? {
        x: this.route[0]!.x,
        z: this.route[0]!.z,
        yaw: 0,
      };
      const carrying = this.carry && cast.asset === HUMAN_BASE_ASSET_ID;
      const actor: Actor = {
        rig,
        mode,
        // A group enters the road in single file, one figure behind another.
        progress: this.groupSize
          ? -(index * GROUP_GAP) / this.length
          : mode === 'carry'
            ? (index % Math.max(1, walkers)) / Math.max(1, walkers)
            : 0,
        dir: this.groupSize || index % 2 === 0 ? 1 : -1,
        walking: true,
        dwell: 0,
        station,
        walkClip: carrying ? 'walk_carry' : 'walk',
        far: false,
        poser: mode === 'work' && this.stationSeated ? new CourtPoser(rig) : null,
        kneels: cast.variant?.endsWith('_f') ?? false,
        // Golden-ratio steps spread the lanes and paces evenly and the same way every time.
        lane: (((index * 0.618034) % 1) - 0.5) * this.laneWidth,
        pace: 0.85 + ((index * 0.381966 + 0.29) % 1) * 0.3,
      };
      this.actors.push(actor);
      // Masons carry stone (shicras at Caral, dressed stone at Chavín); pilgrims walk empty-handed.
      // A pilgrims' llama always travels with its bales.
      rig.setCarrying(cast.variant === 'caravan' || (mode === 'carry' && carrying), undefined, cast.load ?? this.cargo);
      if (mode === 'carry') {
        rig.play(actor.walkClip);
        this.placeWalker(actor);
      } else {
        if (this.craft) rig.sitAt(this.craft, 0);
        else rig.play(this.stationClip);
        rig.root.position.set(station.x, this.heightAt(station.x, station.z), station.z);
        rig.root.rotation.y = station.yaw;
      }
    }
    if (!this.actors.length) this.group.visible = false;
  }

  private placeWalker(actor: Actor): void {
    const d = actor.progress * this.length;
    let i = 1;
    while (i < this.route.length - 1 && this.marks[i]! < d) i++;
    const a = this.route[i - 1]!;
    const b = this.route[i]!;
    const span = Math.max(0.0001, this.marks[i]! - this.marks[i - 1]!);
    const t = Math.min(1, Math.max(0, (d - this.marks[i - 1]!) / span));
    const yaw = Math.atan2(b.x - a.x, b.z - a.z);
    // Each walker keeps his lane across the road, closing onto the route near its ends.
    const taper = Math.min(1, d / LANE_TAPER, (this.length - d) / LANE_TAPER);
    const offset = actor.lane * Math.max(0, taper);
    const x = a.x + (b.x - a.x) * t + Math.cos(yaw) * offset;
    const z = a.z + (b.z - a.z) * t - Math.sin(yaw) * offset;
    actor.rig.root.position.set(x, this.heightAt(x, z), z);
    actor.rig.root.rotation.y = actor.dir === 1 ? yaw : yaw + Math.PI;
  }
}
