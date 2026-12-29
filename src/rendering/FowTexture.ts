import * as THREE from 'three';
import type { Fow } from '../game/Fow';

/**
 * Owns the GPU texture for a fog-of-war grid: the grid with its edges softened. The cells are 2.5 m wide on the
 * large maps and a circle of them, drawn as they are, has teeth. Only the drawing is softened: what the player
 * sees and which enemies are hidden still come from `Fow`.
 */
export class FowTexture {
  readonly texture: THREE.DataTexture;
  private readonly image: Uint8Array;
  /** The states last drawn: the grid is touched on every step, mostly to end as it was. */
  private readonly drawn: Uint8Array;
  private readonly rows: Uint16Array;

  constructor(private readonly fow: Fow) {
    const { cells } = fow;
    this.image = new Uint8Array(cells * cells * 4);
    this.drawn = new Uint8Array(cells * cells);
    this.rows = new Uint16Array(cells * cells);
    this.texture = new THREE.DataTexture(this.image, cells, cells, THREE.RGBAFormat);
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.wrapS = THREE.ClampToEdgeWrapping;
    this.texture.wrapT = THREE.ClampToEdgeWrapping;
    this.fow.flush();
    this.changed();
    this.soften();
    this.texture.needsUpdate = true;
  }

  /** Upload to the GPU only when the grid changed. */
  upload(): void {
    if (!this.fow.flush() || !this.changed()) return;
    this.soften();
    this.texture.needsUpdate = true;
  }

  dispose(): void {
    this.texture.dispose();
  }

  /** Take the grid's new states; false when they are the ones already drawn. */
  private changed(): boolean {
    const { drawn } = this;
    const { data } = this.fow;
    let changed = false;
    for (let i = 0; i < drawn.length; i++) {
      if (drawn[i] === data[i * 4]) continue;
      drawn[i] = data[i * 4]!;
      changed = true;
    }
    return changed;
  }

  /** A 1-2-3-2-1 blur along the rows, then along the columns: about two cells to each side of an edge. */
  private soften(): void {
    const { drawn, rows, image } = this;
    const n = this.fow.cells;
    const last = n - 1;
    for (let z = 0; z < n; z++) {
      const row = z * n;
      for (let x = 0; x < n; x++)
        rows[row + x] =
          drawn[row + Math.max(0, x - 2)]! +
          2 * drawn[row + Math.max(0, x - 1)]! +
          3 * drawn[row + x]! +
          2 * drawn[row + Math.min(last, x + 1)]! +
          drawn[row + Math.min(last, x + 2)]!;
    }
    for (let z = 0; z < n; z++) {
      const a = Math.max(0, z - 2) * n;
      const b = Math.max(0, z - 1) * n;
      const c = z * n;
      const d = Math.min(last, z + 1) * n;
      const e = Math.min(last, z + 2) * n;
      for (let x = 0; x < n; x++) {
        const sum = rows[a + x]! + 2 * rows[b + x]! + 3 * rows[c + x]! + 2 * rows[d + x]! + rows[e + x]!;
        image[(c + x) * 4] = Math.round(sum / 81);
        image[(c + x) * 4 + 3] = 255;
      }
    }
  }
}
