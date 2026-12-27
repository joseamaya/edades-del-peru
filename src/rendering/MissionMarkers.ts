import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { MissionMarker } from '../campaign/types';

/** Seconds a thrown staff is in the air, and how high it climbs over the straight line. */
const FLIGHT_SECONDS = 2.6;
const FLIGHT_ARC = 16;
const STAFF_LENGTH = 2.6;
/** The rainbow's radius in metres and its bands, from the outside in. */
const RAINBOW_RADIUS = 13;
const RAINBOW_BAND = 0.34;
const RAINBOW_BANDS = [0xd8574a, 0xe0954a, 0xe6d169, 0x6fb06a, 0x5b8fc4, 0x7a68b0] as const;

export type MarkerState = (objectiveId: string) => string | undefined;

interface Entry {
  readonly def: MissionMarker;
  readonly group: THREE.Group;
  shown: boolean;
  /** Seconds since the staff left the hand; null once it stands (or when a loaded match finds it standing). */
  flight: number | null;
}

/** Many small pieces of one material, drawn as one mesh. */
class Pieces {
  private readonly parts: THREE.BufferGeometry[] = [];

  add(part: THREE.BufferGeometry, x: number, y: number, z: number): void {
    const flat = part.index ? part.toNonIndexed() : part;
    if (flat !== part) part.dispose();
    this.parts.push(flat.translate(x, y, z));
  }

  into(group: THREE.Group, owner: MissionMarkers, material: THREE.Material): void {
    const merged = mergeGeometries(this.parts);
    for (const part of this.parts) part.dispose();
    const mesh = new THREE.Mesh(owner.own(merged), owner.own(material));
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
}

/**
 * Things the script leaves on the ground: a staff that is thrown and stands (or falls) where it lands, the landmarks
 * a people plants on its fields, a rainbow over a hill, the stakes and pits of a defence, a camp for one night. Each one follows the state of the objectives that raise and
 * remove it, so a loaded match shows the same ground without a save field. Presentation only.
 */
export class MissionMarkers {
  readonly group = new THREE.Group();
  private readonly entries: Entry[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private synced = false;

  constructor(
    scene: THREE.Scene,
    markers: readonly MissionMarker[],
    private readonly groundAt: (x: number, z: number) => number,
    decorate?: (root: THREE.Object3D) => void,
  ) {
    this.group.name = 'mission-markers';
    for (const def of markers) {
      const group = new THREE.Group();
      group.name = `mission-marker:${def.kind}:${def.from ?? 'opening'}`;
      group.visible = false;
      if (def.kind === 'staff') this.buildStaff(group);
      else if (def.kind === 'landmarks') this.buildLandmarks(group, def);
      else if (def.kind === 'rainbow') this.buildRainbow(group, def);
      else if (def.kind === 'spring') this.buildSpring(group, def);
      else if (def.kind === 'stakes') this.buildStakes(group, def);
      else if (def.kind === 'pits') this.buildPits(group, def);
      else this.buildCamp(group, def);
      // The rainbow hangs in the sky: the fog of war lies on the ground.
      if (def.kind !== 'rainbow') decorate?.(group);
      this.group.add(group);
      this.entries.push({ def, group, shown: false, flight: null });
    }
    scene.add(this.group);
  }

  /** Follow the objectives; `dt` in seconds. */
  update(dt: number, state: MarkerState): void {
    for (const entry of this.entries) {
      const { def, group } = entry;
      const shown = (!def.from || state(def.from) === 'completed') && !(def.until && state(def.until) === 'completed');
      if (shown !== entry.shown) {
        entry.shown = shown;
        group.visible = shown;
        // Only a staff thrown before our eyes flies: one found standing on the first pass was thrown before the save.
        entry.flight = shown && this.synced && def.kind === 'staff' ? 0 : null;
        if (shown && def.kind === 'staff' && entry.flight === null) this.landStaff(entry);
      }
      if (entry.flight === null) continue;
      entry.flight += dt;
      if (entry.flight >= FLIGHT_SECONDS) {
        entry.flight = null;
        this.landStaff(entry);
      } else this.flyStaff(entry, entry.flight / FLIGHT_SECONDS);
    }
    this.synced = true;
  }

  private landStaff({ def, group }: Entry): void {
    if (def.kind !== 'staff') return;
    group.position.set(def.pos.x, this.groundAt(def.pos.x, def.pos.z), def.pos.z);
    // Fertile ground swallows it whole and only the head shows; loose soil lets it fall over.
    if (def.sinks) {
      group.position.y -= STAFF_LENGTH * 0.45;
      group.rotation.set(0, 0, 0.05);
    } else {
      group.position.y += 0.12;
      group.rotation.set(0, 0.6, Math.PI / 2 - 0.08);
    }
  }

  private flyStaff({ def, group }: Entry, t: number): void {
    if (def.kind !== 'staff') return;
    const at = (k: number): THREE.Vector3 => {
      const y0 = this.groundAt(def.thrownFrom.x, def.thrownFrom.z) + 1.8;
      const y1 = this.groundAt(def.pos.x, def.pos.z);
      return new THREE.Vector3(
        def.thrownFrom.x + (def.pos.x - def.thrownFrom.x) * k,
        y0 + (y1 - y0) * k + Math.sin(Math.PI * k) * FLIGHT_ARC,
        def.thrownFrom.z + (def.pos.z - def.thrownFrom.z) * k,
      );
    };
    const here = at(t);
    group.position.copy(here);
    // The point leads: the staff lies along its own path.
    const heading = at(Math.min(1, t + 0.02))
      .sub(here)
      .normalize();
    group.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), heading);
  }

  private buildStaff(group: THREE.Group): void {
    const gold = this.material(
      new THREE.MeshStandardMaterial({ color: 0xd9a93a, metalness: 0.7, roughness: 0.32, emissive: 0x4a3208 }),
    );
    const shaft = new THREE.Mesh(this.geometry(new THREE.CylinderGeometry(0.075, 0.045, STAFF_LENGTH, 8)), gold);
    shaft.position.y = STAFF_LENGTH / 2;
    const head = new THREE.Mesh(this.geometry(new THREE.SphereGeometry(0.16, 8, 6)), gold);
    head.position.y = STAFF_LENGTH;
    for (const mesh of [shaft, head]) {
      mesh.castShadow = true;
      group.add(mesh);
    }
  }

  private buildLandmarks(group: THREE.Group, def: Extract<MissionMarker, { kind: 'landmarks' }>): void {
    const stone = this.material(
      new THREE.MeshStandardMaterial({ color: 0x8f8678, roughness: 0.95, flatShading: true }),
    );
    const upright = this.geometry(new THREE.CylinderGeometry(0.2, 0.34, 1.5, 6));
    const chock = this.geometry(new THREE.DodecahedronGeometry(0.3, 0));
    def.at.forEach((p, i) => {
      const y = this.groundAt(p.x, p.z);
      const post = new THREE.Mesh(upright, stone);
      post.position.set(p.x, y + 0.62, p.z);
      post.rotation.set(0.05 * ((i % 3) - 1), i * 1.7, 0.06 * ((i % 2) * 2 - 1));
      post.castShadow = true;
      group.add(post);
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2 + i;
        const x = p.x + Math.cos(a) * 0.42;
        const z = p.z + Math.sin(a) * 0.42;
        const foot = new THREE.Mesh(chock, stone);
        foot.position.set(x, this.groundAt(x, z) + 0.1, z);
        foot.rotation.set(i, k, 0);
        group.add(foot);
      }
    });
  }

  private buildRainbow(group: THREE.Group, def: Extract<MissionMarker, { kind: 'rainbow' }>): void {
    group.position.set(def.pos.x, this.groundAt(def.pos.x, def.pos.z) - 2, def.pos.z);
    group.rotation.y = def.yaw ?? 0;
    RAINBOW_BANDS.forEach((color, i) => {
      const outer = RAINBOW_RADIUS - i * RAINBOW_BAND;
      const band = new THREE.Mesh(
        this.geometry(new THREE.RingGeometry(outer - RAINBOW_BAND, outer, 72, 1, 0, Math.PI)),
        this.material(
          new THREE.MeshBasicMaterial({
            color,
            transparent: true,
            opacity: 0.3,
            side: THREE.DoubleSide,
            depthWrite: false,
            fog: false,
          }),
        ),
      );
      group.add(band);
    });
  }

  /** A spring at the foot of a slope: a ring of fieldstone, its water, and the runnel it leaves by. */
  private buildSpring(group: THREE.Group, def: Extract<MissionMarker, { kind: 'spring' }>): void {
    const yaw = def.yaw ?? 0;
    const y = this.groundAt(def.pos.x, def.pos.z);
    const stones = new Pieces();
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2 + 0.3;
      const x = def.pos.x + Math.cos(a) * 1.7;
      const z = def.pos.z + Math.sin(a) * 1.7;
      const block = new THREE.DodecahedronGeometry(0.42 + (i % 3) * 0.07, 0).scale(1.15, 0.8, 0.9).rotateY(i * 1.9);
      stones.add(block, x, Math.max(y, this.groundAt(x, z)) + 0.12, z);
    }
    // The upright slab the water comes out from under.
    stones.add(
      new THREE.BoxGeometry(1.5, 1.3, 0.34).rotateY(yaw),
      def.pos.x - Math.sin(yaw) * 1.8,
      y + 0.5,
      def.pos.z - Math.cos(yaw) * 1.8,
    );
    stones.into(group, this, new THREE.MeshStandardMaterial({ color: 0x8a8172, roughness: 0.95, flatShading: true }));
    const water = new Pieces();
    water.add(new THREE.CircleGeometry(1.5, 20).rotateX(-Math.PI / 2), def.pos.x, y + 0.2, def.pos.z);
    // The runnel wanders downhill and thins out in the grass.
    for (let k = 1; k <= 30; k++) {
      const turn = yaw + Math.sin(k * 0.33) * 0.22;
      const x = def.pos.x + Math.sin(turn) * (1.1 + k * 0.23);
      const z = def.pos.z + Math.cos(turn) * (1.1 + k * 0.23);
      const pool = new THREE.CircleGeometry(0.44 - k * 0.0085, 10).scale(1, 1.35, 1).rotateX(-Math.PI / 2);
      water.add(pool.rotateY(turn), x, this.groundAt(x, z) + 0.05, z);
    }
    water.into(group, this, new THREE.MeshStandardMaterial({ color: 0x35575a, roughness: 0.18, metalness: 0.15 }));
  }

  private buildStakes(group: THREE.Group, def: Extract<MissionMarker, { kind: 'stakes' }>): void {
    const wood = new Pieces();
    def.at.forEach((p, i) => {
      const stake = new THREE.CylinderGeometry(0.015, 0.075, 1.5, 6).translate(0, 0.55, 0);
      stake.rotateX(0.5 + (i % 3) * 0.08).rotateY(def.yaw + ((i % 5) - 2) * 0.09);
      wood.add(stake, p.x, this.groundAt(p.x, p.z), p.z);
    });
    wood.into(group, this, new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: 0.9 }));
  }

  private buildPits(group: THREE.Group, def: Extract<MissionMarker, { kind: 'pits' }>): void {
    const earth = new Pieces();
    const brush = new Pieces();
    def.at.forEach((p, i) => {
      const y = this.groundAt(p.x, p.z);
      earth.add(new THREE.CylinderGeometry(0.95, 1.5, 0.9, 11).rotateY(i), p.x, y - 0.37, p.z);
      // Boughs thrown over it any way they fell, thicker towards the middle.
      for (let k = 0; k < 22; k++) {
        const angle = i * 1.7 + k * 2.4;
        const out = 0.2 * (k % 5);
        const bough = new THREE.CylinderGeometry(0.02, 0.05, 1.5 - (k % 4) * 0.2, 4).rotateZ(Math.PI / 2 - 0.05);
        brush.add(bough.rotateY(angle), p.x + Math.cos(angle * 1.3) * out, y + 0.13, p.z + Math.sin(angle * 1.3) * out);
      }
    });
    earth.into(group, this, new THREE.MeshStandardMaterial({ color: 0x8a7a55, roughness: 1 }));
    brush.into(group, this, new THREE.MeshStandardMaterial({ color: 0x6b6638, roughness: 1, flatShading: true }));
  }

  private buildCamp(group: THREE.Group, def: Extract<MissionMarker, { kind: 'camp' }>): void {
    const hides = new Pieces();
    const logs = new Pieces();
    const embers = new Pieces();
    def.at.forEach((p, i) => {
      const y = this.groundAt(p.x, p.z);
      hides.add(new THREE.ConeGeometry(1.7, 2, 4, 1, true).rotateY(i * 1.1), p.x, y + 0.95, p.z);
      if (i % 2) return;
      const x = p.x + 2.6;
      const z = p.z + 1.2;
      const ground = this.groundAt(x, z);
      for (let k = 0; k < 4; k++)
        logs.add(new THREE.CylinderGeometry(0.06, 0.07, 0.95, 5).rotateZ(1.25).rotateY(k * 1.57), x, ground + 0.12, z);
      embers.add(new THREE.ConeGeometry(0.17, 0.5, 6), x, ground + 0.36, z);
    });
    hides.into(
      group,
      this,
      new THREE.MeshStandardMaterial({ color: 0x9a7f5b, roughness: 1, side: THREE.DoubleSide, flatShading: true }),
    );
    logs.into(group, this, new THREE.MeshStandardMaterial({ color: 0x33261b, roughness: 1 }));
    embers.into(group, this, new THREE.MeshStandardMaterial({ color: 0xff8a3a, emissive: 0xd9561a }));
  }

  /** Keep a geometry or a material for `dispose`. */
  own<T extends THREE.BufferGeometry | THREE.Material>(resource: T): T {
    if (resource instanceof THREE.Material) this.materials.push(resource);
    else this.geometries.push(resource);
    return resource;
  }

  private geometry<T extends THREE.BufferGeometry>(geometry: T): T {
    this.geometries.push(geometry);
    return geometry;
  }

  private material<T extends THREE.Material>(material: T): T {
    this.materials.push(material);
    return material;
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.entries.length = 0;
  }
}
