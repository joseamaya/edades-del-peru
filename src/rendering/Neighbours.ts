import * as THREE from 'three';
import type { CityErrand, CityStreets } from '../campaign/CityStreets';
import { HUMAN_BASE_ASSET_ID, type RigVariant } from '../model/defs/modelAssets';
import { CHARACTER_SCALE } from './characterScale';
import { craftOf } from './craftProps';
import { acquireRig, loadModelAsset } from './ModelAssets';
import { isNaturalLook } from './naturalLook';
import type { RigInstance } from './RigInstance';
import { RIG_FAR_DISTANCE, rigLodReady, setRigFar } from './rigLod';
import { CREW_PICK_PX, type CrewLabel } from './SiteCrew';
import { WornGround, type GroundPatch } from './WornGround';
import type { FowUniforms } from './FowMaterial';

type Point = { x: number; z: number };

/** Metres per second of somebody about their own business. */
const PACE = 1.05;
/** Seconds spent at each place, and the fewest and most indoors between two errands. */
const STAY: Record<CityErrand['kind'], number> = { water: 7, workshop: 22, fire: 14 };
/** Metres between two people at their crafts. */
const SEAT_ROOM = 1.8;
const INDOORS = [5, 16] as const;
/** What one passage wears off the ground, and what a path already in use shows when a match is loaded. */
const WEAR = 0.075;
const WORN_PATH = 0.5;
/** Metres between two steps marked on the ground. */
const STEP = 0.35;
/** Metres from the middle of a dwelling to where somebody is indoors: under its roof, behind the open front. */
const THRESHOLD = 0.9;
/** Figures farther than this from the point the camera looks at are not drawn. */
const DRAWN = 100;

interface Neighbour {
  rig: RigInstance;
  state: 'indoors' | 'out' | 'there' | 'back';
  /** Seconds left indoors or at the place. */
  wait: number;
  errand: CityErrand | null;
  path: Point[];
  next: number;
  /** Metres walked since the last mark on the ground. */
  stride: number;
  pace: number;
  far: boolean;
}

export interface NeighboursWorld {
  scene: THREE.Scene;
  fow: FowUniforms;
  heightAt(x: number, z: number): number;
  seen(x: number, z: number): boolean;
  /** Where somebody comes out of a dwelling. */
  door(home: Point): Point | null;
  route(from: Point, to: Point): Point[];
  clear(from: Point, to: Point): boolean;
  /** An open canal, its banks included. */
  channel(x: number, z: number): boolean;
}

/**
 * The people of the player's dwellings about their day: out of the door for water, to the workshop or to the fire,
 * and home again, wearing the ground where they pass. Figures in the scene, never units: nothing depends on them.
 */
export class Neighbours {
  readonly grounds: readonly WornGround[];
  private people: Neighbour[] = [];
  private ready = false;
  private disposed = false;
  private started = false;
  private turn = 0;

  constructor(
    private readonly world: NeighboursWorld,
    private readonly variants: readonly RigVariant[],
    patches: readonly GroundPatch[],
    readonly label: CrewLabel,
    private readonly look: { soil?: number; vessel?: 'water' | 'jar' } = {},
  ) {
    this.grounds = patches.map(
      (patch) =>
        new WornGround(
          world.scene,
          patch,
          (x, z) => world.heightAt(x, z),
          world.fow,
          look.soil,
          (x, z) => world.channel(x, z),
        ),
    );
    void Promise.all([loadModelAsset(HUMAN_BASE_ASSET_ID), rigLodReady()]).then(([asset]) => {
      this.ready = !!asset && !this.disposed;
    });
  }

  /** People out of doors now. */
  get count(): number {
    return this.people.filter((p) => p.state !== 'indoors').length;
  }

  update(dt: number, streets: CityStreets, focus: Point, eye: THREE.Vector3): void {
    if (this.disposed) return;
    if (!this.started) {
      this.started = true;
      if (streets.settled) this.wearIn(streets);
    }
    for (const ground of this.grounds) ground.update(dt);
    if (!this.ready) return;
    this.gather(streets.people);
    for (const p of this.people) {
      this.live(p, dt, streets);
      const at = p.rig.root.position;
      const drawn =
        p.state !== 'indoors' && this.world.seen(at.x, at.z) && Math.hypot(at.x - focus.x, at.z - focus.z) < DRAWN;
      p.rig.root.visible = drawn;
      if (!drawn) continue;
      p.rig.update(dt);
      const far = at.distanceTo(eye) > RIG_FAR_DISTANCE;
      if (far !== p.far) setRigFar(p.rig.root, (p.far = far));
    }
  }

  /** As many as the streets ask for; whoever is one too many first walks home. */
  private gather(wanted: number): void {
    while (this.people.length < wanted) {
      const n = this.turn++;
      const rig = acquireRig(HUMAN_BASE_ASSET_ID, this.variants[n % this.variants.length]);
      if (!rig) return;
      rig.root.scale.setScalar(CHARACTER_SCALE);
      rig.root.visible = false;
      // Bent over the water or the work with empty hands: the gesture of the catch, without its net.
      rig.setGatherKind('fishing');
      rig.setNetInHand(false);
      this.world.scene.add(rig.root);
      const pace = PACE * (0.88 + ((n * 0.381966) % 1) * 0.24);
      const wait = (n % 4) * 3;
      this.people.push({ rig, state: 'indoors', wait, errand: null, path: [], next: 0, stride: 0, pace, far: false });
    }
    for (let i = this.people.length - 1; i >= 0 && this.people.length > wanted; i--) {
      if (this.people[i]!.state !== 'indoors') continue;
      this.people[i]!.rig.dispose();
      this.people.splice(i, 1);
    }
  }

  private live(p: Neighbour, dt: number, streets: CityStreets): void {
    if (p.state === 'out' || p.state === 'back') return this.walk(p, dt);
    p.wait -= dt;
    if (p.wait > 0) return;
    if (p.state === 'there') return this.goHome(p);
    this.setOut(p, streets);
  }

  private setOut(p: Neighbour, streets: CityStreets): void {
    const n = this.turn++;
    p.wait = INDOORS[0] + ((n * 0.618034) % 1) * (INDOORS[1] - INDOORS[0]);
    const errand = streets.errand(n);
    const door = errand && this.world.door(errand.home);
    if (!errand || !door) return;
    const path = this.world.route(door, errand.to);
    if (!path.length) return;
    p.errand = errand;
    const inside = indoors(errand.home);
    p.path = [inside, door, ...path];
    p.next = 1;
    p.state = 'out';
    p.rig.setCarrying(errand.kind === 'water', undefined, this.look.vessel ?? 'water');
    p.rig.play(errand.kind === 'water' ? 'walk_carry' : 'walk', 0);
    this.place(p, inside, door);
  }

  private goHome(p: Neighbour): void {
    const at = p.rig.root.position;
    const door = this.world.door(p.errand!.home);
    p.path = door ? [...this.world.route(at, door), indoors(p.errand!.home)] : [];
    p.next = 0;
    p.state = 'back';
    const loaded = p.errand!.kind === 'water';
    p.rig.setCarrying(loaded, undefined, this.look.vessel ?? 'water');
    p.rig.play(loaded ? 'walk_carry' : 'walk');
  }

  private walk(p: Neighbour, dt: number): void {
    const at = p.rig.root.position;
    let left = p.pace * dt;
    while (left > 0 && p.next < p.path.length) {
      const to = p.path[p.next]!;
      const gap = Math.hypot(to.x - at.x, to.z - at.z);
      const go = Math.min(gap, left, STEP - p.stride);
      if (gap > 1e-4) this.place(p, { x: at.x + ((to.x - at.x) * go) / gap, z: at.z + ((to.z - at.z) * go) / gap }, to);
      left -= Math.max(go, 1e-4);
      p.stride += go;
      if (p.stride >= STEP - 1e-6) {
        p.stride = 0;
        this.tread(at.x, at.z, WEAR);
      }
      if (gap - go > 1e-4) continue;
      p.next++;
      // Something was built across the way since they set out.
      const ahead = p.path[p.next];
      const entering = p.state === 'back' && p.next === p.path.length - 1;
      if (ahead && !entering && !this.world.clear(at, ahead)) {
        if (p.state === 'back') return this.goHome(p);
        p.path = this.world.route(at, p.errand!.to);
        p.next = 0;
        if (!p.path.length) return this.goHome(p);
      }
    }
    if (p.next < p.path.length) return;
    if (p.state === 'back') {
      p.state = 'indoors';
      return;
    }
    const { kind, face } = p.errand!;
    p.state = 'there';
    p.wait = STAY[kind];
    p.rig.root.rotation.y = Math.atan2(face.x - at.x, face.z - at.z);
    p.rig.setCarrying(false);
    const craft = kind === 'workshop' && isNaturalLook() ? craftOf(p.rig.variantId) : null;
    if (craft) {
      // Seated with the back to the workshop, each with room for his work.
      const seat = this.seat(p, at, face);
      p.rig.root.position.set(seat.x, this.world.heightAt(seat.x, seat.z), seat.z);
      p.rig.root.rotation.y = Math.atan2(seat.x - face.x, seat.z - face.z);
      p.rig.sitAt(craft);
    } else p.rig.play(kind === 'fire' ? 'idle' : 'gather');
  }

  /** The nearest place round the workshop where nobody sits yet; where he stands, if there is none. */
  private seat(p: Neighbour, at: Point, face: Point): Point {
    const taken = this.people.filter((o) => o !== p && o.state === 'there').map((o) => o.rig.root.position);
    const from = Math.atan2(at.x - face.x, at.z - face.z);
    const reach = Math.hypot(at.x - face.x, at.z - face.z);
    for (const step of [0, 1, -1, 2, -2]) {
      const angle = from + (step * SEAT_ROOM) / Math.max(reach, SEAT_ROOM);
      const spot = { x: face.x + Math.sin(angle) * reach, z: face.z + Math.cos(angle) * reach };
      if (taken.some((o) => Math.hypot(o.x - spot.x, o.z - spot.z) < SEAT_ROOM * 0.9)) continue;
      if (step === 0 || this.world.clear(at, spot)) return spot;
    }
    return at;
  }

  private place(p: Neighbour, at: Point, to: Point): void {
    p.rig.root.position.set(at.x, this.world.heightAt(at.x, at.z), at.z);
    if (Math.hypot(to.x - at.x, to.z - at.z) > 1e-3) p.rig.root.rotation.y = Math.atan2(to.x - at.x, to.z - at.z);
  }

  private tread(x: number, z: number, amount: number): void {
    for (const ground of this.grounds) ground.tread(x, z, amount);
  }

  /** A match loaded with the city lived in finds its paths already there. */
  private wearIn(streets: CityStreets): void {
    for (const { home, to } of streets.all()) {
      const door = this.world.door(home);
      if (!door) continue;
      let from = door;
      for (const point of this.world.route(door, to)) {
        const gap = Math.hypot(point.x - from.x, point.z - from.z);
        for (let d = 0; d < gap; d += STEP)
          this.tread(from.x + ((point.x - from.x) * d) / gap, from.z + ((point.z - from.z) * d) / gap, WORN_PATH);
        from = point;
      }
    }
  }

  /** As `SiteCrew.figureNear`, for the hover tooltip. */
  figureNear(
    sx: number,
    sy: number,
    project: (x: number, y: number, z: number) => { x: number; y: number },
    px = CREW_PICK_PX,
  ): number | null {
    let best = px;
    for (const { rig } of this.people) {
      if (!rig.root.visible) continue;
      const { x, y, z } = rig.root.position;
      const s = project(x, y + 1, z);
      best = Math.min(best, Math.hypot(s.x - sx, s.y - sy));
    }
    return best < px ? best : null;
  }

  dispose(): void {
    this.disposed = true;
    for (const { rig } of this.people) rig.dispose();
    this.people = [];
    for (const ground of this.grounds) ground.dispose();
  }
}

function indoors(home: Point): Point {
  return { x: home.x, z: home.z + THRESHOLD };
}
