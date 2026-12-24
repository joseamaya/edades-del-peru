import * as THREE from 'three';
import type { MissionGoal } from '../campaign/types';

/** Segments around a ring: enough for a 40 m hold zone to read as a circle. */
const SEGMENTS = 96;
/** Width of the band: a share of the radius, capped so a wide hold zone keeps a fine golden line. */
const BAND_SHARE = 0.18;
const BAND_MAX = 1.2;
/** From this radius the edge falls off the screen seen from the middle, so the centre gets a small ring too. */
const WIDE_RADIUS = 30;
const CENTRE_RADIUS = 5;
/** Height of the band over the ground, so it never flickers into the terrain. */
const LIFT = 0.12;
/** Steps the progress arc is redrawn in: a smooth ring without rebuilding it every frame. */
const PROGRESS_STEPS = 24;
/** Opacity of the open goals the player is not focused on: findable, never louder than the focused one. */
const FAINT_OPACITY = 0.24;

interface RingEntry {
  band: THREE.Mesh;
  /** The progress arc over the band; only exists while the goal reports progress. */
  arc: THREE.Mesh | null;
  baseKey: string;
  arcKey: string;
}

/**
 * Ground rings under the open objectives, the focused one brighter: the tutorial says "the valley marker", so the marker has to
 * exist in the world, not only as a diamond on the minimap. `?rings=all` feeds every goal at full strength.
 * Purely visual.
 *
 * Each ring is draped over the terrain, one ground sample per vertex. A flat disc seated at the
 * centre's height floated over a dip on one side and sank under a rise on the other, so a wide hold
 * zone on rolling ground (Junín) showed as a loose golden arc. A work turn adds a bright arc over
 * the band, growing with its timer, so the circle shows how far the crew is.
 */
export class MissionRings {
  private readonly group = new THREE.Group();
  private readonly rings = new Map<string, RingEntry>();
  private readonly material = new THREE.MeshBasicMaterial({
    color: 0xffd166,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  private readonly progressMaterial = new THREE.MeshBasicMaterial({
    color: 0xfff1bf,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  private readonly faintMaterial = new THREE.MeshBasicMaterial({
    color: 0xffd166,
    transparent: true,
    opacity: FAINT_OPACITY,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  constructor(
    scene: THREE.Scene,
    private readonly groundAt: (x: number, z: number) => number,
  ) {
    this.group.name = 'mission-rings';
    scene.add(this.group);
  }

  /** Create, move, update and drop rings so they match the mission's active goals. */
  sync(goals: readonly MissionGoal[]): void {
    const seen = new Set<string>();
    for (const goal of goals) {
      seen.add(goal.id);
      let entry = this.rings.get(goal.id);
      if (!entry) {
        entry = { band: this.addMesh(this.material, 2), arc: null, baseKey: '', arcKey: '' };
        this.rings.set(goal.id, entry);
      }
      entry.band.material = goal.faint ? this.faintMaterial : this.material;
      const baseKey = `${goal.x.toFixed(1)}:${goal.z.toFixed(1)}:${goal.radius}`;
      if (entry.baseKey !== baseKey) {
        entry.baseKey = baseKey;
        entry.band.geometry.dispose();
        entry.band.geometry = this.drape(goal.x, goal.z, goal.radius, 0, Math.PI * 2, 0, goal.radius >= WIDE_RADIUS);
      }
      const step = goal.progress === undefined ? 0 : Math.round(goal.progress * PROGRESS_STEPS);
      const arcKey = `${baseKey}:${step}`;
      if (step <= 0) {
        if (entry.arc) {
          this.group.remove(entry.arc);
          entry.arc.geometry.dispose();
          entry.arc = null;
          entry.arcKey = '';
        }
      } else {
        entry.arc ??= this.addMesh(this.progressMaterial, 3);
        if (entry.arcKey !== arcKey) {
          entry.arcKey = arcKey;
          entry.arc.geometry.dispose();
          entry.arc.geometry = this.drape(goal.x, goal.z, goal.radius, 0, (step / PROGRESS_STEPS) * Math.PI * 2, 0.05);
        }
      }
    }
    for (const [id, entry] of this.rings) {
      if (seen.has(id)) continue;
      this.group.remove(entry.band);
      entry.band.geometry.dispose();
      if (entry.arc) {
        this.group.remove(entry.arc);
        entry.arc.geometry.dispose();
      }
      this.rings.delete(id);
    }
  }

  private addMesh(material: THREE.Material, renderOrder: number): THREE.Mesh {
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
    mesh.renderOrder = renderOrder;
    this.group.add(mesh);
    return mesh;
  }

  /** A band just inside `radius` around (x, z) from `from` to `to`, each vertex on the ground under it. */
  private drape(
    x: number,
    z: number,
    radius: number,
    from = 0,
    to = Math.PI * 2,
    lift = 0,
    centre = false,
  ): THREE.BufferGeometry {
    const segments = Math.max(2, Math.ceil((SEGMENTS * (to - from)) / (Math.PI * 2)));
    const circles = centre ? [radius, CENTRE_RADIUS] : [radius];
    const positions: number[] = [];
    const index: number[] = [];
    for (const outer of circles) {
      const first = positions.length / 3;
      for (let i = 0; i <= segments; i++) {
        const a = from + ((to - from) * i) / segments;
        const cos = Math.cos(a);
        const sin = Math.sin(a);
        for (const r of [outer - Math.min(outer * BAND_SHARE, BAND_MAX), outer]) {
          const px = x + cos * r;
          const pz = z + sin * r;
          positions.push(px, this.groundAt(px, pz) + LIFT + lift, pz);
        }
      }
      for (let i = 0; i < segments; i++) {
        const a = first + i * 2;
        index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(index);
    geometry.computeBoundingSphere();
    return geometry;
  }

  /** Pulse the shared materials; the rings themselves only move when `sync` runs. */
  pulse(time: number): void {
    this.material.opacity = 0.42 + Math.sin(time * 2.2) * 0.12;
    this.progressMaterial.opacity = 0.78 + Math.sin(time * 2.2) * 0.12;
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const entry of this.rings.values()) {
      entry.band.geometry.dispose();
      entry.arc?.geometry.dispose();
    }
    this.material.dispose();
    this.faintMaterial.dispose();
    this.progressMaterial.dispose();
  }
}
