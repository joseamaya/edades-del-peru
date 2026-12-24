import * as THREE from 'three';
import type { StonePatch } from '../model/defs/hazards';
import { applyFow, type FowUniforms } from './FowMaterial';

/** Metres between two timbers of a shored face, and the size of a dressed block of a buttress. */
const PROP_GAP = 2.2;
const BLOCK = { length: 1.15, height: 0.5, depth: 1.1 } as const;
/** Share of the event's time one stone takes to come down or go up. */
const PIECE_TIME = 0.35;

interface Piece {
  /** Where it ends, and where it comes from. */
  to: THREE.Vector3;
  from: THREE.Vector3;
  turn: THREE.Euler;
  scale: THREE.Vector3;
  /** 0..1: its place in the order they move. */
  order: number;
}

const scatter = (i: number, k: number): number => {
  const v = Math.sin(i * 91.7 + k * 217.3) * 43758.5453;
  return v - Math.floor(v);
};

const LOOK: Record<StonePatch['look'], { color: number; geometry: () => THREE.BufferGeometry }> = {
  rubble: { color: 0x9a9184, geometry: () => new THREE.DodecahedronGeometry(0.5, 0) },
  props: { color: 0x7a5a38, geometry: () => new THREE.CylinderGeometry(0.13, 0.17, 1, 7) },
  wall: { color: 0xa39a8b, geometry: () => new THREE.BoxGeometry(1, 1, 1) },
};

/**
 * The stones an earthquake brings down from a monument's face, the timbers that shore it and the wall that ends up
 * holding it. Drawn from the named events alone, so a loaded match finds them where they were.
 */
export class FallenStones {
  readonly mesh: THREE.InstancedMesh;
  private readonly pieces: Piece[];
  private shown = -1;
  private gone = -1;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly patch: StonePatch,
    size: number,
    heightAt: (x: number, z: number) => number,
    fow: FowUniforms,
  ) {
    const { color, geometry } = LOOK[patch.look];
    this.pieces = layOut(patch, size, heightAt);
    const material = new THREE.MeshStandardMaterial({
      color: patch.color ?? color,
      roughness: 0.95,
      flatShading: patch.look !== 'props',
    });
    applyFow(material, fow);
    this.mesh = new THREE.InstancedMesh(geometry(), material, this.pieces.length);
    this.mesh.name = `hazard_${patch.look}`;
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  /** `level`: how far the event has come; `cleared`: the share the crews have carried away. */
  set(level: number, cleared: number): void {
    if (level === this.shown && cleared === this.gone) return;
    [this.shown, this.gone] = [level, cleared];
    this.mesh.visible = level > 0 && cleared < 1;
    if (!this.mesh.visible) return;
    const at = new THREE.Object3D();
    this.pieces.forEach((piece, i) => {
      const t = Math.max(0, Math.min(1, (level - piece.order * (1 - PIECE_TIME)) / PIECE_TIME));
      // Out of sight until it moves, and the last down is the first one carried off.
      const there = t > 0 && 1 - piece.order >= cleared;
      at.scale.copy(piece.scale).multiplyScalar(there ? 1 : 0.0001);
      at.position.lerpVectors(piece.from, piece.to, t);
      // A stone falls faster and faster.
      if (this.patch.look === 'rubble') at.position.y = piece.from.y + (piece.to.y - piece.from.y) * t * t;
      const spin = this.patch.look === 'rubble' ? (1 - t) * 5 : 0;
      at.rotation.set(piece.turn.x + spin, piece.turn.y, piece.turn.z + spin, piece.turn.order);
      at.updateMatrix();
      this.mesh.setMatrixAt(i, at.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
  }
}

function layOut(patch: StonePatch, size: number, heightAt: (x: number, z: number) => number): Piece[] {
  const { out, top } = patch;
  // Half the length of the face, half the depth of the ground before it.
  const half = (out.x !== 0 ? patch.rz : patch.rx) * size;
  const deep = (out.x !== 0 ? patch.rx : patch.rz) * size;
  /** A point `along` the face and `away` from it, both in metres. */
  const point = (along: number, away: number, up: number): THREE.Vector3 => {
    const x = patch.x * size + out.x * (away - deep) + out.z * along;
    const z = patch.z * size + out.z * (away - deep) + out.x * along;
    return new THREE.Vector3(x, heightAt(x, z) + up, z);
  };
  const yaw = Math.atan2(out.x, out.z);
  if (patch.look === 'rubble') {
    const count = Math.min(150, Math.round(half * deep * 1.5));
    return Array.from({ length: count }, (_, i) => {
      const along = (scatter(i, 1) * 2 - 1) * half;
      // Most of it heaps against the foot of the wall; a few stones roll.
      const away = Math.pow(scatter(i, 2), 1.8) * deep * 2;
      const s = 0.4 + Math.pow(scatter(i, 3), 2) * 1.15;
      const heap = Math.max(0, 1 - away / deep) * 0.7 * scatter(i, 4);
      return {
        to: point(along, away, s * 0.24 + heap),
        from: point(along * 0.9, 0, top * (0.65 + 0.35 * scatter(i, 5))),
        turn: new THREE.Euler(scatter(i, 6) * 6, scatter(i, 7) * 6, scatter(i, 8) * 6),
        scale: new THREE.Vector3(s, s * (0.6 + scatter(i, 9) * 0.3), s * (0.8 + scatter(i, 10) * 0.4)),
        order: scatter(i, 11),
      };
    });
  }
  if (patch.look === 'props') {
    const count = Math.max(2, Math.floor((half * 2) / PROP_GAP));
    return Array.from({ length: count }, (_, i) => {
      const along = -half + (i + 0.5) * ((half * 2) / count);
      const foot = point(along, deep * 2, 0);
      const head = point(along, 0, top);
      const span = head.clone().sub(foot);
      const turn = new THREE.Euler().setFromQuaternion(
        new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), span.clone().normalize()),
      );
      const to = foot.clone().add(head).multiplyScalar(0.5);
      return {
        to,
        from: to.clone().addScaledVector(new THREE.Vector3(out.x, 0, out.z), 1.5),
        turn,
        scale: new THREE.Vector3(1, span.length(), 1),
        order: i / count,
      };
    });
  }
  const courses = Math.max(1, Math.round(top / BLOCK.height));
  const row = Math.max(1, Math.round((half * 2) / BLOCK.length));
  const pieces: Piece[] = [];
  for (let c = 0; c < courses; c++)
    for (let i = 0; i < row; i++) {
      const n = c * row + i;
      // Bonded courses that lean back on the old wall.
      const along = -half + (i + 0.5 + (c % 2 ? 0.25 : -0.25)) * BLOCK.length;
      const to = point(along, deep * (1 - (0.7 * c) / courses), BLOCK.height * (c + 0.5) - 0.15);
      pieces.push({
        to,
        from: to.clone().add(new THREE.Vector3(0, 0.6, 0)),
        turn: new THREE.Euler(0, yaw + (scatter(n, 1) - 0.5) * 0.05, 0),
        scale: new THREE.Vector3(
          BLOCK.length * (0.88 + scatter(n, 2) * 0.1),
          BLOCK.height * (0.88 + scatter(n, 3) * 0.1),
          BLOCK.depth,
        ),
        order: n / (courses * row),
      });
    }
  return pieces;
}
