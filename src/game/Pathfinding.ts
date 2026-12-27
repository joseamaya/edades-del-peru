/** A* pathfinding over a grid with static obstacles. */

import { terrainSlope } from '../util/math';

export interface PathGrid {
  cols: number;
  rows: number;
  cell: number; // cell size in world units
  walkable: Uint8Array;
}

/** Optional stand-point search rules. */
export interface ApproachOptions {
  /** Let the line of sight cross water (fishing grounds sit offshore). */
  allowWater?: boolean;
  /** Rotate the candidate list so a group spreads over several stand cells. */
  slot?: number;
  /** Only count stand cells in this walkable component (for placement checks). */
  component?: number;
  /** Blocked cells inside this radius belong to the target's own footprint, not to a wall. */
  footprintRadius?: number;
}

export type Obstacle =
  | { x: number; z: number; radius: number; w?: never; d?: never }
  /** `byCentre` blocks the cells whose centre falls inside, like the round one, instead of every cell touched. */
  | { x: number; z: number; w: number; d: number; byCentre?: boolean; radius?: never };

const DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

/** Chebyshev cell distance to an obstacle goal accepted as "arrived" (see pathfind). */
export const GOAL_PROXIMITY = 2;

/** Extra cost, in cells, of each cell of water waded: a crossing a short way off is worth the detour. */
const WADE_COST = 10;

/** Stand-point cells tried when the direct A* endpoint is outside harvest range. */
const MAX_APPROACH_ATTEMPTS = 8;

/** World-space radius searched for the nearest walkable cell of a blocked endpoint. */
const REACH_SEARCH_DISTANCE = 24;

/** A walkable, approachable stand point near a harvest target. */
interface StandCandidate {
  x: number;
  z: number;
  targetDist: number;
  centerX: number;
  centerZ: number;
  startDist: number;
}

/**
 * Steepest terrain a unit may traverse (0 flat .. 1 cliff, same scale as
 * `Terrain.getSlope`). Cells above it are baked non-walkable, so units cannot
 * cross mountains/cliffs; `Game.canPlace` uses the same limit so anything
 * buildable stays reachable. Measured on the shipped maps, only the steepest
 * ~0.4–3.6% of land cells exceed it (valleys/terraces are well below).
 */
export const MAX_WALKABLE_SLOPE = 0.5;

/** Stand-point search rules for a fishing ground: the shoal sits in water. */
export function fishingApproach(opts: { slot?: number; component?: number } = {}): ApproachOptions {
  return { allowWater: true, ...opts };
}

/** Reusable min binary heap (avoids O(n) forEach per iteration). */
class MinHeap {
  private idx: number[] = [];
  private key: number[] = [];

  clear(): void {
    this.idx.length = 0;
    this.key.length = 0;
  }

  get size(): number {
    return this.idx.length;
  }

  push(i: number, k: number): void {
    this.idx.push(i);
    this.key.push(k);
    let c = this.idx.length - 1;
    while (c > 0) {
      const p = (c - 1) >> 1;
      if (this.key[p] <= this.key[c]) break;
      this.swap(p, c);
      c = p;
    }
  }

  pop(): number {
    const top = this.idx[0];
    const lastI = this.idx.pop()!;
    const lastK = this.key.pop()!;
    const n = this.idx.length;
    if (n > 0) {
      this.idx[0] = lastI;
      this.key[0] = lastK;
      let c = 0;
      for (;;) {
        const l = c * 2 + 1;
        const r = l + 1;
        let m = c;
        if (l < n && this.key[l] < this.key[m]) m = l;
        if (r < n && this.key[r] < this.key[m]) m = r;
        if (m === c) break;
        this.swap(m, c);
        c = m;
      }
    }
    return top;
  }

  private swap(a: number, b: number): void {
    const ti = this.idx[a];
    this.idx[a] = this.idx[b];
    this.idx[b] = ti;
    const tk = this.key[a];
    this.key[a] = this.key[b];
    this.key[b] = tk;
  }
}

export class Pathfinder {
  grid: PathGrid;
  /** Bumped whenever the walkable grid changes; used to invalidate approach caches. */
  revision = 0;
  private obstacles: Obstacle[] = [];
  private heap = new MinHeap();
  private gScore: Float64Array;
  private cameFrom: Int32Array;
  private closed: Uint8Array;
  /** Terrain-only blockage (water/steep), kept so `rebuild` does not lose it. */
  private terrainBlocked: Uint8Array | null = null;
  /**
   * Terrain-only water cells that block movement (a subset of `terrainBlocked`); approach lines may
   * cross them. Shallow fords are walkable and therefore not part of this mask.
   */
  private waterMask: Uint8Array | null = null;
  /** Static site geometry mask (walls/ruins) that must survive obstacle rebuilds. */
  private staticBlocked: Uint8Array | null = null;
  /** Water one can wade but would rather not: a canal away from its crossings. */
  private waded: Uint8Array | null = null;
  /** Connected components of walkable cells, recomputed lazily per revision. */
  private components: Int32Array | null = null;
  private componentsRevision = -1;
  private mainComponentId = 0;
  private mainComponentRevision = -1;
  /** Gate regions: solid for enemies, passable for the listed owners. */
  private gates: { x: number; z: number; radius: number; owners: number[] }[] = [];
  private gateMask = new Map<number, number>();

  constructor(size: number, cellSize: number) {
    const cols = Math.ceil(size / cellSize);
    this.grid = { cols, rows: cols, cell: cellSize, walkable: new Uint8Array(cols * cols).fill(1) };
    const n = cols * cols;
    this.gScore = new Float64Array(n);
    this.cameFrom = new Int32Array(n);
    this.closed = new Uint8Array(n);
  }

  addObstacle(o: Obstacle): void {
    this.obstacles.push(o);
    this.rasterize(o);
    this.revision++;
  }

  /** Merge a static per-cell mask (for collision baked from authored geometry). */
  blockCells(mask: Uint8Array): void {
    const n = this.grid.walkable.length;
    if (mask.length !== n) throw new Error(`collision mask must have ${n} cells`);
    if (!this.staticBlocked) this.staticBlocked = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      if (mask[i]) this.staticBlocked[i] = 1;
    }
    this.applyStaticBlocked();
    this.revision++;
  }

  /**
   * Mark the cells people wade only when no crossing is near. They stay walkable: nobody is ever trapped. Only the
   * ground within `reach` metres of the traces is looked at.
   */
  setWaded(
    traces: readonly (readonly { x: number; z: number }[])[],
    reach: number,
    wet: (x: number, z: number) => boolean,
  ): void {
    const { cols, rows, cell } = this.grid;
    const waded = new Uint8Array(cols * rows);
    const seen = new Uint8Array(cols * rows);
    // A cell half in the water counts: whoever walks by its middle would tread off the slabs.
    const probes = [0.2, 0.8];
    const half = Math.ceil(reach / cell) + 1;
    const lookAt = (px: number, pz: number): void => {
      const cx = Math.floor(px / cell);
      const cz = Math.floor(pz / cell);
      for (let z = Math.max(0, cz - half); z <= Math.min(rows - 1, cz + half); z++)
        for (let x = Math.max(0, cx - half); x <= Math.min(cols - 1, cx + half); x++) {
          const n = z * cols + x;
          if (seen[n]) continue;
          seen[n] = 1;
          if (probes.some((dx) => probes.some((dz) => wet((x + dx) * cell, (z + dz) * cell)))) waded[n] = 1;
        }
    };
    for (const trace of traces)
      for (let i = 1; i < trace.length; i++) {
        const [a, b] = [trace[i - 1]!, trace[i]!];
        const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / cell));
        for (let k = 0; k <= steps; k++) lookAt(a.x + ((b.x - a.x) * k) / steps, a.z + ((b.z - a.z) * k) / steps);
      }
    this.waded = waded;
    this.revision++;
  }

  private applyStaticBlocked(): void {
    if (!this.staticBlocked) return;
    const walkable = this.grid.walkable;
    for (let i = 0; i < walkable.length; i++) {
      if (this.staticBlocked[i]) walkable[i] = 0;
    }
  }

  removeObstacle(o: Obstacle): void {
    const i = this.obstacles.indexOf(o);
    if (i >= 0) this.obstacles.splice(i, 1);
    this.rebuild();
    this.revision++;
  }

  /** A gate blocks everyone except the listed owners (the owner's team). */
  addGate(gate: { x: number; z: number; radius: number; owners: number[] }): void {
    this.gates.push(gate);
    this.applyGates();
    this.revision++;
  }

  removeGate(gate: { x: number; z: number; radius: number; owners: number[] }): void {
    const i = this.gates.indexOf(gate);
    if (i >= 0) this.gates.splice(i, 1);
    this.applyGates();
    this.revision++;
  }

  private applyGates(): void {
    this.gateMask.clear();
    const { cols } = this.grid;
    for (const gate of this.gates) {
      const r = Math.max(1, Math.ceil(gate.radius / this.grid.cell));
      const cx = Math.floor(gate.x / this.grid.cell);
      const cz = Math.floor(gate.z / this.grid.cell);
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          const x = cx + dx;
          const z = cz + dz;
          if (x < 0 || z < 0 || x >= cols || z >= this.grid.rows) continue;
          if (Math.sqrt(dx * dx + dz * dz) > r) continue;
          const idx = z * cols + x;
          const bits = gate.owners.reduce((mask, owner) => mask | (1 << owner), 0);
          this.gateMask.set(idx, (this.gateMask.get(idx) ?? 0) | bits);
        }
      }
    }
  }

  /** Whether a cell is passable for `owner` (gates open only to their owner). */
  private cellOpen(idx: number, owner?: number): boolean {
    const mask = this.gateMask.get(idx);
    if (mask !== undefined) return owner !== undefined && owner >= 0 && (mask & (1 << owner)) !== 0;
    return this.grid.walkable[idx] === 1;
  }

  private rasterize(o: Obstacle): void {
    const { cols, cell } = this.grid;
    if (typeof o.w === 'number' && typeof o.d === 'number') {
      // A cell's centre is inside the plan when the cell touches the plan pulled in by half a cell.
      const inset = o.byCentre ? cell / 2 : 0;
      const x0 = Math.max(0, Math.floor((o.x - o.w / 2 + inset) / cell));
      const x1 = Math.min(cols - 1, Math.ceil((o.x + o.w / 2 - inset) / cell) - 1);
      const z0 = Math.max(0, Math.floor((o.z - o.d / 2 + inset) / cell));
      const z1 = Math.min(this.grid.rows - 1, Math.ceil((o.z + o.d / 2 - inset) / cell) - 1);
      for (let z = z0; z <= z1; z++) {
        for (let x = x0; x <= x1; x++) this.grid.walkable[z * cols + x] = 0;
      }
      return;
    }
    const r = Math.max(1, Math.ceil(o.radius / cell) + 1);
    const cx = Math.floor(o.x / cell);
    const cz = Math.floor(o.z / cell);
    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        const x = cx + dx;
        const z = cz + dz;
        if (x < 0 || z < 0 || x >= cols || z >= cols) continue;
        // Compare against the cell centre in world units. Rounding the radius
        // up to whole cells used to block a ring far wider than the building,
        // leaving melee units no stand point inside their attack range.
        const wx = (x + 0.5) * cell;
        const wz = (z + 0.5) * cell;
        if (Math.hypot(wx - o.x, wz - o.z) > o.radius) continue;
        this.grid.walkable[z * cols + x] = 0;
      }
    }
  }

  /** The building plan that covers a point, if any. */
  private planAt(x: number, z: number): { x: number; z: number; w: number; d: number } | null {
    for (const o of this.obstacles) {
      if (o.radius !== undefined || !o.byCentre) continue;
      if (Math.abs(x - o.x) <= o.w / 2 && Math.abs(z - o.z) <= o.d / 2) return o;
    }
    return null;
  }

  private rebuild(): void {
    // restore the terrain mask first: filling with 1 would otherwise turn water
    // (baked non-walkable) back into walkable whenever an obstacle is removed
    if (this.terrainBlocked) this.grid.walkable.set(this.terrainBlocked);
    else this.grid.walkable.fill(1);
    this.applyStaticBlocked();
    for (const o of this.obstacles) this.rasterize(o);
  }

  /**
   * Mark cells non-traversable due to water or too-steep terrain (call with terrain height). `wade`
   * exempts shallow fords: their bed is under the waterline but units cross them on foot.
   */
  bakeTerrain(
    heightFn: (x: number, z: number) => number,
    waterLevel: number,
    wade?: (x: number, z: number) => boolean,
  ): void {
    const { cols, cell } = this.grid;
    this.grid.walkable.fill(1);
    this.waterMask = new Uint8Array(cols * cols);
    for (let z = 0; z < cols; z++) {
      for (let x = 0; x < cols; x++) {
        const wx = x * cell + cell / 2;
        const wz = z * cell + cell / 2;
        const h = heightFn(wx, wz);
        // same scale as Terrain.getSlope (shared helper)
        const slope = terrainSlope(heightFn, wx, wz, cell);
        const shallow = h < waterLevel + 0.35 && !(wade?.(wx, wz) ?? false);
        if (shallow) this.waterMask[z * cols + x] = 1;
        if (shallow || slope > MAX_WALKABLE_SLOPE) {
          this.grid.walkable[z * cols + x] = 0;
        }
      }
    }
    // snapshot the terrain-only mask, then re-apply static site and dynamic obstacles
    this.terrainBlocked = this.grid.walkable.slice();
    this.applyStaticBlocked();
    for (const o of this.obstacles) this.rasterize(o);
    this.revision++;
  }

  isWalkable(wx: number, wz: number, owner?: number): boolean {
    const { cols, cell } = this.grid;
    const x = Math.floor(wx / cell);
    const z = Math.floor(wz / cell);
    if (x < 0 || z < 0 || x >= cols || z >= cols) return false;
    return this.cellOpen(z * cols + x, owner);
  }

  /**
   * Flood-fill the walkable cells into connected components (same 8-way
   * no-corner-cutting rule as A*), cached until the grid revision changes.
   */
  private ensureComponents(): Int32Array {
    const { cols } = this.grid;
    const walkable = this.grid.walkable;
    if (!this.components || this.components.length !== cols * cols) {
      this.components = new Int32Array(cols * cols);
    }
    const comp = this.components;
    if (this.componentsRevision === this.revision) return comp;

    comp.fill(0);
    const stack: number[] = [];
    let id = 0;
    for (let i = 0; i < comp.length; i++) {
      if (comp[i] !== 0 || walkable[i] === 0) continue;
      id++;
      comp[i] = id;
      stack.push(i);
      while (stack.length > 0) {
        const cur = stack.pop()!;
        const cx = cur % cols;
        const cz = Math.floor(cur / cols);
        for (let d = 0; d < 8; d++) {
          const nx = cx + DIRS[d][0];
          const nz = cz + DIRS[d][1];
          if (nx < 0 || nz < 0 || nx >= cols || nz >= cols) continue;
          const ni = nz * cols + nx;
          if (comp[ni] !== 0 || walkable[ni] === 0) continue;
          if (d >= 4 && (walkable[cz * cols + nx] === 0 || walkable[nz * cols + cx] === 0)) continue;
          comp[ni] = id;
          stack.push(ni);
        }
      }
    }
    this.componentsRevision = this.revision;
    return comp;
  }

  /** Id of the largest walkable component; used when spawning into a clear region. */
  mainComponent(): number {
    const comps = this.ensureComponents();
    if (this.mainComponentRevision === this.componentsRevision) return this.mainComponentId;
    const counts = new Map<number, number>();
    for (const c of comps) if (c !== 0) counts.set(c, (counts.get(c) ?? 0) + 1);
    let best = 0;
    let bestCount = 0;
    for (const [id, count] of counts) {
      if (count > bestCount) {
        best = id;
        bestCount = count;
      }
    }
    this.mainComponentId = best;
    this.mainComponentRevision = this.componentsRevision;
    return best;
  }

  /** Component id of the walkable region containing (wx, wz); 0 when blocked/out of bounds. */
  componentAt(wx: number, wz: number): number {
    const { cols, cell } = this.grid;
    const x = Math.floor(wx / cell);
    const z = Math.floor(wz / cell);
    if (x < 0 || z < 0 || x >= cols || z >= cols) return 0;
    return this.ensureComponents()[z * cols + x];
  }

  /**
   * Coarse O(1) reachability test: true when the nearest walkable cell to each
   * endpoint shares a component. It can report false negatives when a node's
   * nearest walkable cell sits in a different component than its harvest stand
   * point, so use `reachableToNode` to decide a harvest target; this is for
   * whole-region questions.
   */
  reachable(sx: number, sz: number, tx: number, tz: number, maxR = 0): boolean {
    maxR ||= this.reachCells();
    const start = this.resolveComponent(sx, sz, maxR);
    if (start === 0) return false;
    const goal = this.resolveComponent(tx, tz, maxR);
    return goal !== 0 && start === goal;
  }

  /** Component of the cell at (wx, wz), falling back to the nearest walkable cell. */
  private resolveComponent(wx: number, wz: number, maxR: number): number {
    const { cols } = this.grid;
    const x = this.clampCell(wx);
    const z = this.clampCell(wz);
    const comp = this.ensureComponents();
    const c = comp[z * cols + x];
    if (c !== 0) return c;
    const alt = this.nearestWalkableCell(x, z, maxR);
    if (!alt) return 0;
    return comp[alt.z * cols + alt.x];
  }

  private reachCells(): number {
    return Math.max(1, Math.ceil(REACH_SEARCH_DISTANCE / this.grid.cell));
  }

  /** Cell coordinate clamped to the grid (floor of a world coordinate / cell). */
  private clampCell(world: number): number {
    const { cols, cell } = this.grid;
    return Math.max(0, Math.min(cols - 1, Math.floor(world / cell)));
  }

  /** A* returning waypoints in world coordinates (cell centers). */
  pathfind(sx: number, sz: number, tx: number, tz: number, owner?: number): { x: number; z: number }[] {
    const { cols, cell } = this.grid;
    const start = { x: Math.floor(sx / cell), z: Math.floor(sz / cell) };
    const goal = { x: Math.floor(tx / cell), z: Math.floor(tz / cell) };
    start.x = Math.max(0, Math.min(cols - 1, start.x));
    start.z = Math.max(0, Math.min(cols - 1, start.z));
    goal.x = Math.max(0, Math.min(cols - 1, goal.x));
    goal.z = Math.max(0, Math.min(cols - 1, goal.z));

    // A goal sitting on an obstacle (building, resource node) is not directly
    // traversable: accept any cell within GOAL_PROXIMITY of it. Picking a single
    // `nearestWalkable` cell is not enough — it can be an isolated pocket.
    const destX = goal.x;
    const destZ = goal.z;
    const destWalkable = this.cellOpen(goal.z * cols + goal.x, owner);
    if (!destWalkable) {
      const alt = this.nearestWalkableCell(goal.x, goal.z, this.reachCells(), undefined, owner);
      if (!alt) return [];
      goal.x = alt.x;
      goal.z = alt.z;
    }
    if (!this.cellOpen(start.z * cols + start.x, owner)) {
      const alt = this.nearestWalkableCell(start.x, start.z, this.reachCells(), undefined, owner);
      if (!alt) return [];
      start.x = alt.x;
      start.z = alt.z;
    }
    if (start.x === goal.x && start.z === goal.z) return [];

    const startIdx = start.z * cols + start.x;
    const goalIdx = goal.z * cols + goal.x;

    // reused arrays (no allocations per call)
    this.gScore.fill(Infinity);
    this.cameFrom.fill(-1);
    this.closed.fill(0);
    this.heap.clear();

    this.gScore[startIdx] = 0;
    this.heap.push(startIdx, this.heuristic(start.x, start.z, goal.x, goal.z));

    while (this.heap.size > 0) {
      const best = this.heap.pop();
      if (this.closed[best]) continue;
      if (best === goalIdx) {
        return this.reconstruct(this.cameFrom, best, cell, owner);
      }
      if (!destWalkable) {
        const bx = best % cols;
        const bz = (best - bx) / cols;
        if (Math.max(Math.abs(bx - destX), Math.abs(bz - destZ)) <= GOAL_PROXIMITY) {
          return this.reconstruct(this.cameFrom, best, cell, owner);
        }
      }
      this.closed[best] = 1;

      const bx = best % cols;
      const bz = Math.floor(best / cols);
      const g = this.gScore[best];

      for (let d = 0; d < 8; d++) {
        const nx = bx + DIRS[d][0];
        const nz = bz + DIRS[d][1];
        if (nx < 0 || nz < 0 || nx >= cols || nz >= cols) continue;
        const ni = nz * cols + nx;
        if (this.closed[ni] || !this.cellOpen(ni, owner)) continue;
        const diag = d >= 4;
        if (diag) {
          // no corner cutting: reject the diagonal if EITHER orthogonal cell is
          // blocked, so a unit cannot slip through a one-cell corner gap
          const ax = bz * cols + nx;
          const az = nz * cols + bx;
          if (!this.cellOpen(ax, owner) || !this.cellOpen(az, owner)) continue;
        }
        const cost = g + (diag ? 1.4142 : 1) + (this.waded?.[ni] ? WADE_COST : 0);
        if (cost < this.gScore[ni]) {
          this.gScore[ni] = cost;
          this.cameFrom[ni] = best;
          this.heap.push(ni, cost + this.heuristic(nx, nz, goal.x, goal.z));
        }
      }
    }
    return [];
  }

  /**
   * Path to a stand point inside a walkable cell within `standRadius` world units
   * of (tx, tz). Resource nodes block their own cell (and, for now, the four
   * orthogonal neighbours), so a regular `pathfind` can end up to two cells away
   * — outside the worker's harvest range. This searches the cells around the
   * target and returns a path whose last waypoint is a point inside a walkable
   * cell, close enough to harvest from.
   *
   * The returned path is a normal path to the cell centre plus the stand point,
   * so movement code only needs to follow the waypoints. It returns [] when no
   * cell within range has a reachable stand point.
   */
  findApproachPath(
    sx: number,
    sz: number,
    tx: number,
    tz: number,
    standRadius: number,
    owner?: number,
    opts?: ApproachOptions,
  ): { x: number; z: number }[] {
    for (const candidate of this.orderedApproachCandidates(sx, sz, tx, tz, standRadius, owner, opts)) {
      const path = this.pathfind(sx, sz, candidate.centerX, candidate.centerZ, owner);
      if (path.length === 0) continue;
      const last = path[path.length - 1];
      if (Math.hypot(last.x - candidate.x, last.z - candidate.z) > 0.05) {
        path.push({ x: candidate.x, z: candidate.z });
      }
      return path;
    }
    return [];
  }

  /**
   * Number of distinct walkable, approachable stand cells within `standRadius` of a target.
   * Used to validate fishing-ground placement: a node whose shore only offers one cell
   * cannot feed a group of fishers.
   */
  standCapacity(tx: number, tz: number, standRadius: number, owner?: number, opts?: ApproachOptions): number {
    const cells = new Set<string>();
    for (const candidate of this.standCandidates(tx, tz, tx, tz, standRadius, owner, opts?.allowWater)) {
      if (opts?.component && this.componentAt(candidate.centerX, candidate.centerZ) !== opts.component) continue;
      cells.add(candidate.centerX + ',' + candidate.centerZ);
    }
    return cells.size;
  }

  /**
   * Walkable, approachable stand points within `standRadius` of (tx, tz). Shared by
   * `findApproachPath` (which then A*-searches to one) and `reachableToNode` (which
   * only needs the component of a stand point).
   */
  private standCandidates(
    sx: number,
    sz: number,
    tx: number,
    tz: number,
    standRadius: number,
    owner?: number,
    allowWater = false,
    footprintRadius = 0,
  ): StandCandidate[] {
    const { cols, cell } = this.grid;
    const candidates: StandCandidate[] = [];
    const plan = this.planAt(tx, tz);
    const minX = Math.max(0, Math.floor((tx - standRadius) / cell) - 1);
    const maxX = Math.min(cols - 1, Math.floor((tx + standRadius) / cell) + 1);
    const minZ = Math.max(0, Math.floor((tz - standRadius) / cell) - 1);
    const maxZ = Math.min(cols - 1, Math.floor((tz + standRadius) / cell) + 1);

    for (let cz = minZ; cz <= maxZ; cz++) {
      for (let cx = minX; cx <= maxX; cx++) {
        const idx = cz * cols + cx;
        if (this.grid.walkable[idx] === 0) continue;
        const x0 = cx * cell;
        const z0 = cz * cell;
        const px = Math.min(Math.max(tx, x0), x0 + cell);
        const pz = Math.min(Math.max(tz, z0), z0 + cell);
        const dx = px - tx;
        const dz = pz - tz;
        const targetDist = Math.sqrt(dx * dx + dz * dz);
        if (targetDist > standRadius) continue;

        const centreX = x0 + cell / 2;
        const centreZ = z0 + cell / 2;
        let standX: number;
        let standZ: number;
        if (targetDist < 1e-6) {
          const centreDist = Math.hypot(centreX - tx, centreZ - tz);
          if (centreDist > standRadius) continue;
          standX = centreX;
          standZ = centreZ;
        } else {
          // Stay just inside the cell: d + 0.12 is past the boundary, so the
          // point is unambiguously walkable and still as close as possible.
          const standDist = Math.min(standRadius, targetDist + 0.12);
          standX = tx + (dx / targetDist) * standDist;
          standZ = tz + (dz / targetDist) * standDist;
        }
        if (!this.isWalkable(standX, standZ, owner)) continue;
        if (footprintRadius > 0 && Math.hypot(standX - tx, standZ - tz) <= footprintRadius) continue;
        if (!this.approachClear(tx, tz, standX, standZ, owner, allowWater, footprintRadius, plan)) continue;
        candidates.push({
          x: standX,
          z: standZ,
          targetDist,
          centerX: centreX,
          centerZ: centreZ,
          startDist: Math.hypot(standX - sx, standZ - sz),
        });
      }
    }
    return candidates;
  }

  /**
   * Cheap reachability test for a harvest target: true when a walkable, approachable
   * stand point within `standRadius` shares the worker's connected component. It is a
   * superset of `findApproachPath` success (a stand point in the worker's component is
   * reachable by A*), so it can reject unreachable nodes without an A* search while
   * preserving the node the caller would otherwise have picked.
   */
  reachableToNode(
    sx: number,
    sz: number,
    tx: number,
    tz: number,
    standRadius: number,
    owner?: number,
    opts?: ApproachOptions,
  ): boolean {
    const start = this.resolveComponent(sx, sz, this.reachCells());
    if (start === 0) return false;
    const comp = this.ensureComponents();
    const { cols } = this.grid;
    for (const c of this.orderedApproachCandidates(sx, sz, tx, tz, standRadius, owner, opts)) {
      if (comp[this.clampCell(c.z) * cols + this.clampCell(c.x)] === start) return true;
    }
    return false;
  }

  /**
   * Stand-point candidates in the order `findApproachPath` searches them, capped and
   * de-duplicated the same way, so `reachableToNode` cannot accept a node the A*
   * helper would refuse.
   */
  private orderedApproachCandidates(
    sx: number,
    sz: number,
    tx: number,
    tz: number,
    standRadius: number,
    owner?: number,
    opts?: ApproachOptions,
  ): StandCandidate[] {
    if (!(standRadius > 0)) return [];
    const candidates = this.standCandidates(
      sx,
      sz,
      tx,
      tz,
      standRadius,
      owner,
      opts?.allowWater,
      opts?.footprintRadius,
    );
    candidates.sort((a, b) => a.targetDist - b.targetDist || a.startDist - b.startDist);
    const tried = new Set<string>();
    const ordered: StandCandidate[] = [];
    for (const candidate of candidates) {
      const key = candidate.centerX + ',' + candidate.centerZ;
      if (tried.has(key)) continue;
      tried.add(key);
      ordered.push(candidate);
      if (ordered.length >= MAX_APPROACH_ATTEMPTS) break;
    }
    // A group ordered to one node would otherwise all path to the nearest cell and shove
    // each other out of harvest range. Rotating by a stable per-unit slot spreads them.
    if (opts?.slot !== undefined && ordered.length > 1) {
      const k = Math.abs(Math.floor(opts.slot)) % ordered.length;
      ordered.push(...ordered.splice(0, k));
    }
    return ordered;
  }

  /**
   * Line of sight from a stand point toward a blocked target, ignoring the
   * target's own blocked cells (the worker stops at harvest range and never
   * enters it). `footprintRadius` extends that allowance over a large resource
   * node's own rasterized footprint; any wall just outside it still rejects the
   * candidate. Fishing grounds opt into crossing water, which is not a wall
   * between the shore and the shoal. `plan` is the building the target stands in: its own walls never hide it.
   */
  private approachClear(
    tx: number,
    tz: number,
    sx: number,
    sz: number,
    owner?: number,
    allowWater = false,
    footprintRadius = 0,
    plan: { x: number; z: number; w: number; d: number } | null = null,
  ): boolean {
    const { cell } = this.grid;
    const targetCx = Math.floor(tx / cell);
    const targetCz = Math.floor(tz / cell);
    const dist = Math.hypot(sx - tx, sz - tz);
    if (dist < 1e-6) return true;
    const steps = Math.max(1, Math.ceil(dist / 0.4));
    for (let i = steps; i >= 1; i--) {
      const s = (dist * i) / steps;
      const x = tx + ((sx - tx) / dist) * s;
      const z = tz + ((sz - tz) / dist) * s;
      const sampleCx = Math.floor(x / cell);
      const sampleCz = Math.floor(z / cell);
      if (sampleCx === targetCx && sampleCz === targetCz) break;
      if (plan) {
        const cx = (sampleCx + 0.5) * cell;
        const cz = (sampleCz + 0.5) * cell;
        if (Math.abs(cx - plan.x) <= plan.w / 2 + 1e-6 && Math.abs(cz - plan.z) <= plan.d / 2 + 1e-6) continue;
      }
      if (footprintRadius > 0) {
        // Only cells owned by the target's own rasterized footprint are ignored; a wall just outside
        // it still blocks the harvest line of sight.
        const cx = (sampleCx + 0.5) * cell;
        const cz = (sampleCz + 0.5) * cell;
        if (Math.hypot(cx - tx, cz - tz) <= footprintRadius + 1e-6) continue;
      }
      if (this.isWalkable(x, z, owner)) continue;
      if (allowWater && this.isWaterAt(x, z)) continue;
      return false;
    }
    return true;
  }

  /** Terrain-only water test (wet beach and open water); ignores obstacles and gates. */
  isWaterAt(wx: number, wz: number): boolean {
    if (!this.waterMask) return false;
    const { cols, cell } = this.grid;
    const x = Math.floor(wx / cell);
    const z = Math.floor(wz / cell);
    if (x < 0 || z < 0 || x >= cols || z >= cols) return false;
    return this.waterMask[z * cols + x] === 1;
  }

  private heuristic(x: number, z: number, gx: number, gz: number): number {
    const dx = Math.abs(x - gx);
    const dz = Math.abs(z - gz);
    return Math.max(dx, dz) + 0.41 * Math.min(dx, dz);
  }

  /** Nearest walkable cell centre in world coordinates (for resolving an embedded unit). */
  nearestWalkablePoint(
    wx: number,
    wz: number,
    maxCells = 0,
    component?: number,
    owner?: number,
  ): { x: number; z: number } | null {
    maxCells ||= this.reachCells();
    const cell = this.nearestWalkableCell(this.clampCell(wx), this.clampCell(wz), maxCells, component, owner);
    if (!cell) return null;
    return { x: (cell.x + 0.5) * this.grid.cell, z: (cell.z + 0.5) * this.grid.cell };
  }

  private nearestWalkableCell(
    x: number,
    z: number,
    maxR: number,
    component?: number,
    owner?: number,
  ): { x: number; z: number } | null {
    const { cols } = this.grid;
    const comps = component === undefined ? null : this.ensureComponents();
    for (let r = 1; r <= maxR; r++) {
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          const nx = x + dx;
          const nz = z + dz;
          if (nx < 0 || nz < 0 || nx >= cols || nz >= cols) continue;
          const idx = nz * cols + nx;
          if (this.cellOpen(idx, owner) && (!comps || comps[idx] === component)) return { x: nx, z: nz };
        }
      }
    }
    return null;
  }

  private reconstruct(cameFrom: Int32Array, end: number, cell: number, owner?: number): { x: number; z: number }[] {
    const pts: { x: number; z: number }[] = [];
    let cur = end;
    const { cols } = this.grid;
    let guard = 0;
    while (cur >= 0 && guard++ < 10000) {
      const cx = cur % cols;
      const cz = Math.floor(cur / cols);
      pts.push({ x: cx * cell + cell / 2, z: cz * cell + cell / 2 });
      cur = cameFrom[cur];
    }
    pts.reverse();
    return this.smoothLineOfSight(this.smooth(pts), owner);
  }

  /** Remove waypoints while the straight segment stays walkable for the owner. */
  private smoothLineOfSight(pts: { x: number; z: number }[], owner?: number): { x: number; z: number }[] {
    if (pts.length <= 2) return pts;
    const out = [pts[0]];
    let i = 0;
    while (i < pts.length - 1) {
      let j = pts.length - 1;
      while (j > i + 1 && (this.wades(pts[i], pts[j]) || !this.segmentClear(pts[i], pts[j], owner))) j--;
      out.push(pts[j]);
      i = j;
    }
    return out;
  }

  /** Whether a straight segment goes through water the search would rather walk round. */
  private wades(a: { x: number; z: number }, b: { x: number; z: number }): boolean {
    if (!this.waded) return false;
    const { cols, cell } = this.grid;
    const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.2));
    for (let i = 0; i <= steps; i++) {
      const x = Math.floor((a.x + ((b.x - a.x) * i) / steps) / cell);
      const z = Math.floor((a.z + ((b.z - a.z) * i) / steps) / cell);
      if (this.waded[z * cols + x]) return true;
    }
    return false;
  }

  /** Whether a unit can walk the straight segment a→b on open cells (no corner cutting). */
  segmentWalkable(ax: number, az: number, bx: number, bz: number, owner?: number): boolean {
    return this.segmentClear({ x: ax, z: az }, { x: bx, z: bz }, owner);
  }

  private segmentClear(a: { x: number; z: number }, b: { x: number; z: number }, owner?: number): boolean {
    const { cols, cell } = this.grid;
    const dist = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.max(1, Math.ceil(dist / 0.2));
    let prevX = Math.floor(a.x / cell);
    let prevZ = Math.floor(a.z / cell);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const x = Math.floor((a.x + (b.x - a.x) * t) / cell);
      const z = Math.floor((a.z + (b.z - a.z) * t) / cell);
      if (x < 0 || z < 0 || x >= cols || z >= this.grid.rows) return false;
      if (!this.cellOpen(z * cols + x, owner)) return false;
      const dx = x - prevX;
      const dz = z - prevZ;
      if (dx !== 0 && dz !== 0) {
        // same no-corner-cutting rule as A*
        if (!this.cellOpen(prevZ * cols + x, owner) || !this.cellOpen(z * cols + prevX, owner)) return false;
      }
      prevX = x;
      prevZ = z;
    }
    return true;
  }

  /** Smooth the path by removing collinear points. */
  private smooth(pts: { x: number; z: number }[]): { x: number; z: number }[] {
    if (pts.length <= 2) return pts;
    const out: { x: number; z: number }[] = [pts[0]];
    for (let i = 1; i < pts.length - 1; i++) {
      const a = out[out.length - 1];
      const b = pts[i];
      const c = pts[i + 1];
      const cross = (b.x - a.x) * (c.z - b.z) - (b.z - a.z) * (c.x - b.x);
      if (Math.abs(cross) > 0.05) {
        out.push(b);
      }
    }
    out.push(pts[pts.length - 1]);
    return out;
  }
}
