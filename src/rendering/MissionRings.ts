import * as THREE from 'three';
import type { MissionGoal } from '../campaign/types';

/** Segments around a ring: enough for a 40 m hold zone to read as a circle. */
const SEGMENTS = 96;
/** Width of the band: a share of the radius, capped so a wide hold zone keeps a fine golden line. */
const BAND_SHARE = 0.18;
const BAND_MAX = 1.2;
/** Height of the band over the ground, so it never flickers into the terrain. */
const LIFT = 0.12;

/**
 * Ground rings under the active `reach`/`hold` objectives: the tutorial says "the valley marker",
 * so the marker has to exist in the world, not only as a diamond on the minimap. Purely visual.
 *
 * Each ring is draped over the terrain, one ground sample per vertex. A flat disc seated at the
 * centre's height floated over a dip on one side and sank under a rise on the other, so a wide hold
 * zone on rolling ground (Junín) showed as a loose golden arc.
 */
export class MissionRings {
  private readonly group = new THREE.Group();
  private readonly rings = new Map<string, THREE.Mesh>();
  private signature = '';
  private readonly material = new THREE.MeshBasicMaterial({
    color: 0xffd166,
    transparent: true,
    opacity: 0.5,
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

  /** Create, move and drop rings so they match the mission's active goals. */
  sync(goals: readonly MissionGoal[]): void {
    const signature = goals.map((g) => `${g.id}:${g.x.toFixed(1)}:${g.z.toFixed(1)}:${g.radius}`).join('|');
    if (signature === this.signature) return;
    this.signature = signature;
    const seen = new Set<string>();
    for (const goal of goals) {
      seen.add(goal.id);
      let ring = this.rings.get(goal.id);
      if (!ring) {
        ring = new THREE.Mesh(new THREE.BufferGeometry(), this.material);
        ring.renderOrder = 2;
        this.group.add(ring);
        this.rings.set(goal.id, ring);
      }
      ring.geometry.dispose();
      ring.geometry = this.drape(goal.x, goal.z, goal.radius);
    }
    for (const [id, ring] of this.rings) {
      if (seen.has(id)) continue;
      this.group.remove(ring);
      ring.geometry.dispose();
      this.rings.delete(id);
    }
  }

  /** A band just inside `radius` around (x, z), each vertex resting on the ground under it. */
  private drape(x: number, z: number, radius: number): THREE.BufferGeometry {
    const positions = new Float32Array((SEGMENTS + 1) * 2 * 3);
    for (let i = 0; i <= SEGMENTS; i++) {
      const a = (i / SEGMENTS) * Math.PI * 2;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      for (const [k, r] of [radius - Math.min(radius * BAND_SHARE, BAND_MAX), radius].entries()) {
        const px = x + cos * r;
        const pz = z + sin * r;
        positions.set([px, this.groundAt(px, pz) + LIFT, pz], (i * 2 + k) * 3);
      }
    }
    const index: number[] = [];
    for (let i = 0; i < SEGMENTS; i++) {
      const a = i * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setIndex(index);
    geometry.computeBoundingSphere();
    return geometry;
  }

  /** Pulse the shared material; the rings themselves only move when `sync` runs. */
  pulse(time: number): void {
    this.material.opacity = 0.42 + Math.sin(time * 2.2) * 0.12;
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const ring of this.rings.values()) ring.geometry.dispose();
    this.material.dispose();
  }
}
