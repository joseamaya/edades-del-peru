import * as THREE from 'three';
import { HUMAN_BASE_ASSET_ID, type RigVariant } from '../model/defs/modelAssets';
import { CHARACTER_SCALE } from './characterScale';
import { acquireRig, loadModelAsset } from './ModelAssets';
import type { RigInstance } from './RigInstance';
import { CREW_PICK_PX, type CrewLabel } from './SiteCrew';

/** Metres per second of people who carry what they own. */
const PACE = 1.15;
/** Seconds between one figure of a family and the next. */
const FILE_GAP = 1.3;

interface Walker {
  rig: RigInstance;
  path: readonly { x: number; z: number }[];
  next: number;
  wait: number;
}

/**
 * The families hunger or thirst drives out: they come out of the house just left empty and walk away along the
 * valley with their bundles. Figures in the scene, not units: they are the people the city has already lost.
 */
export class LeavingFamilies {
  readonly label: CrewLabel = { title: 'Familia que se marcha', detalle: 'Busca otro lugar donde vivir' };
  private walkers: Walker[] = [];
  private disposed = false;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly heightAt: (x: number, z: number) => number,
    private readonly seen: (x: number, z: number) => boolean,
  ) {}

  get count(): number {
    return this.walkers.length;
  }

  async leave(path: readonly { x: number; z: number }[], people: readonly RigVariant[]): Promise<void> {
    if (path.length < 2) return;
    const asset = await loadModelAsset(HUMAN_BASE_ASSET_ID);
    if (!asset || this.disposed) return;
    people.forEach((variant, i) => {
      const rig = acquireRig(HUMAN_BASE_ASSET_ID, variant);
      if (!rig) return;
      rig.root.scale.setScalar(CHARACTER_SCALE);
      rig.root.visible = false;
      rig.setCarrying(true, undefined, 'food');
      rig.play('walk_carry');
      this.scene.add(rig.root);
      this.walkers.push({ rig, path, next: 1, wait: i * FILE_GAP });
      this.place(rig, path[0]!, path[1]!);
    });
  }

  update(dt: number): void {
    if (!this.walkers.length) return;
    this.walkers = this.walkers.filter((w) => {
      if (w.wait > 0) {
        w.wait -= dt;
        return true;
      }
      const at = w.rig.root.position;
      let left = PACE * dt;
      while (left > 0 && w.next < w.path.length) {
        const to = w.path[w.next]!;
        const gap = Math.hypot(to.x - at.x, to.z - at.z);
        if (gap <= left) {
          left -= gap;
          at.set(to.x, 0, to.z);
          w.next++;
          continue;
        }
        const t = left / gap;
        this.place(w.rig, { x: at.x + (to.x - at.x) * t, z: at.z + (to.z - at.z) * t }, to);
        left = 0;
      }
      w.rig.root.visible = this.seen(at.x, at.z);
      w.rig.update(dt);
      if (w.next < w.path.length) return true;
      w.rig.dispose();
      return false;
    });
  }

  private place(rig: RigInstance, at: { x: number; z: number }, to: { x: number; z: number }): void {
    rig.root.position.set(at.x, this.heightAt(at.x, at.z), at.z);
    if (at.x !== to.x || at.z !== to.z) rig.root.rotation.y = Math.atan2(to.x - at.x, to.z - at.z);
  }

  /** As `SiteCrew.figureNear`, for the hover tooltip. */
  figureNear(
    sx: number,
    sy: number,
    project: (x: number, y: number, z: number) => { x: number; y: number },
    px = CREW_PICK_PX,
  ): number | null {
    let best = px;
    for (const { rig } of this.walkers) {
      if (!rig.root.visible) continue;
      const p = rig.root.position;
      const s = project(p.x, p.y + 1, p.z);
      best = Math.min(best, Math.hypot(s.x - sx, s.y - sy));
    }
    return best < px ? best : null;
  }

  dispose(): void {
    this.disposed = true;
    for (const { rig } of this.walkers) rig.dispose();
    this.walkers = [];
  }
}
