import * as THREE from 'three';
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

/**
 * Things the script leaves on the ground: a staff that is thrown and stands (or falls) where it lands, the landmarks
 * a people plants on its fields, a rainbow over a hill. Each one follows the state of the objectives that raise and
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
      group.name = `mission-marker:${def.kind}:${def.from}`;
      group.visible = false;
      if (def.kind === 'staff') this.buildStaff(group);
      else if (def.kind === 'landmarks') this.buildLandmarks(group, def);
      else this.buildRainbow(group, def);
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
      const shown = state(def.from) === 'completed' && !(def.until && state(def.until) === 'completed');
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
