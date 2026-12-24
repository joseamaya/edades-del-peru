import { RNG } from '../util/rng';
import { distance2D } from '../util/math';

import type { ResourceNode } from '../entities/ResourceNode';
import {
  planSettlementSite,
  type SettlementPlan,
  type SettlementQuery,
  type SettlementScale,
} from '../model/defs/settlementPlan';
import type { SettlementShape } from '../model/defs/landscape';
import type { BuildingKind } from '../core/types';

export type ResourceNodeKind = ResourceNode['kind'];

export interface StartResourceOptions {
  player: number;
  x: number;
  z: number;
  seed: number;
  /** Authored Caral opening keeps the grove on the valley edge. */
  caralOpening?: boolean;
  /** Lower-city centre for the Caral setpiece plan. */
  setpieceLower?: { x: number; z: number };
  /** The map has no food shrubs (its berry weight is 0): the opening ring leaves the berry slot out. */
  noBerry?: boolean;
  /** No mine or quarry in the opening ring: the map's profile has none (its weight is 0). */
  noMine?: boolean;
  noWell?: boolean;
  /** No tree of the opening groves nearer the seat than this (m); the groves move out to respect it. */
  groveClear?: number;
  /** Ground a grove moved out by `groveClear` may not take: the authored site's walls. */
  groveBlocked?(x: number, z: number): boolean;
  isReserved(x: number, z: number): boolean;
  isWalkable(x: number, z: number): boolean;
  /** Fresh iterable per call, including nodes added earlier in this pass. */
  existing(): Iterable<{ pos: { x: number; z: number } }>;
  add(kind: ResourceNodeKind, amount: number, x: number, z: number): void;
}

/** Trees of an opening grove stand on a ring this wide (m). */
const GROVE_RADIUS = 8;

/**
 * Deterministic opening resource ring for one player. Placement rules, RNG
 * order and fallback spirals match the original Game implementation.
 */
export function placeStartResources(options: StartResourceOptions): void {
  const rng = new RNG(options.seed + options.player * 911);
  const place = (kind: ResourceNodeKind, amount: number, dx: number, dz: number): boolean => {
    const nx = options.x + dx;
    const nz = options.z + dz;
    if (options.isReserved(nx, nz) || !options.isWalkable(nx, nz)) return false;
    const gap = kind === 'tree' ? 6 : 3;
    for (const node of options.existing()) if (distance2D(node.pos.x, node.pos.z, nx, nz) < gap) return false;
    options.add(kind, amount, nx, nz);
    return true;
  };

  if (options.caralOpening) {
    for (let i = 0; i < 5; i++) {
      place('tree', rng.range(140, 200), -18 + rng.range(-1.5, 1.5), rng.range(-1.5, 1.5));
    }
    // Clear of the Act IV departure marker: the granodiorite footprint is much larger than a generic well.
    place('well', 400, 8, 20);
    place('berry', 150, 20, 20);
  } else if (options.setpieceLower) {
    const grove = options.setpieceLower;
    for (let i = 0; i < 8; i++) {
      const tx = grove.x - 14 + rng.range(-4, 4);
      const tz = grove.z - 22 + rng.range(-2, 2);
      place('tree', rng.range(140, 200), tx - options.x, tz - options.z);
    }
    if (!options.noMine) place('mine', 400, -13, -24);
    place('berry', 150, 12, -24);
  } else {
    const slots: Array<{ kind: ResourceNodeKind; amount: number; angle: number; radius: number }> = [
      { kind: 'berry', amount: 180, angle: Math.PI * 1.1, radius: 10 },
      { kind: 'hunt', amount: 180, angle: Math.PI * 1.55, radius: 12 },
      { kind: 'mine', amount: 450, angle: Math.PI * 0.85, radius: 13 },
      { kind: 'well', amount: 420, angle: Math.PI * 1.32, radius: 14 },
    ];
    for (const slot of slots) {
      if (slot.kind === 'berry' && options.noBerry) continue;
      if (slot.kind === 'mine' && options.noMine) continue;
      if (slot.kind === 'well' && options.noWell) continue;
      let done = false;
      for (let k = 0; k < 16 && !done; k++) {
        const angle = slot.angle + (k % 2 === 0 ? 1 : -1) * Math.ceil(k / 2) * 0.22;
        const radius = slot.radius + Math.floor(k / 8) * 3;
        done = place(slot.kind, slot.amount, Math.cos(angle) * radius, Math.sin(angle) * radius);
      }
      if (!done) {
        for (let r = slot.radius; r <= slot.radius + 18 && !done; r += 2) {
          for (let k = 0; k < 16 && !done; k++) {
            const angle = (k / 16) * Math.PI * 2;
            done = place(slot.kind, slot.amount, Math.cos(angle) * r, Math.sin(angle) * r);
          }
        }
      }
    }
    const groveAngle = Math.PI * 0.25;
    for (let gr = 0; gr < 3; gr++) {
      const out = Math.max(12 + gr * 4, (options.groveClear ?? 0) + GROVE_RADIUS);
      const gx = Math.cos(groveAngle + gr * 0.7) * out;
      const gz = Math.sin(groveAngle + gr * 0.7) * out;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const tx = gx + Math.cos(a) * GROVE_RADIUS;
        const tz = gz + Math.sin(a) * GROVE_RADIUS;
        if (options.groveClear && options.groveBlocked?.(options.x + tx, options.z + tz)) continue;
        place('tree', 210, tx, tz);
      }
    }
  }
}

/** Opening deployment: four workers and the scout, on the camera-facing arc. */
const STARTING_UNIT_COUNT = 5;
const STARTING_UNIT_ANGLES = [0, -0.52, 0.52, -1.05, 1.05, -1.6, 1.6] as const;
const STARTING_UNIT_RADII = [5.2, 6.1, 7.0, 7.9, 8.8, 9.7] as const;

export interface StartingUnitOptions {
  player: number;
  x: number;
  z: number;
  seed: number;
  /** Authored Caral deployment spots; otherwise the deterministic jitter ring is used. */
  spots?: { x: number; z: number }[];
  mainComponentSpot(x: number, z: number): { x: number; z: number };
  createUnit(kind: 'worker' | 'scout', x: number, z: number): void;
}

/** Place the four opening workers and the scout, preserving the original RNG order. */
export function placeStartingUnits(options: StartingUnitOptions): void {
  const rng = new RNG(options.seed + options.player * 100);
  for (let i = 0; i < STARTING_UNIT_COUNT - 1; i++) {
    const raw = options.spots?.[i] ?? { x: options.x + rng.range(-3, 3), z: options.z + rng.range(-3, 3) };
    const spot = options.mainComponentSpot(raw.x, raw.z);
    options.createUnit('worker', spot.x, spot.z);
  }
  const rawScout = options.spots?.[STARTING_UNIT_COUNT - 1] ?? { x: options.x + 4, z: options.z + 4 };
  const scout = options.mainComponentSpot(rawScout.x, rawScout.z);
  options.createUnit('scout', scout.x, scout.z);
}

export interface UnitSpotOptions {
  x: number;
  z: number;
  isClear(x: number, z: number, used: { x: number; z: number }[]): boolean;
  fallback(x: number, z: number, used: { x: number; z: number }[]): { x: number; z: number };
}

/** Free deployment spots around a new base; the first four face the camera. */
export function planStartingUnitSpots(options: UnitSpotOptions): { x: number; z: number }[] {
  const out: { x: number; z: number }[] = [];
  for (let i = 0; i < STARTING_UNIT_COUNT; i++) {
    let found: { x: number; z: number } | null = null;
    for (const radius of STARTING_UNIT_RADII) {
      for (const offset of STARTING_UNIT_ANGLES) {
        const angle = Math.PI / 2 + offset;
        const px = options.x + Math.cos(angle) * radius;
        const pz = options.z + Math.sin(angle) * radius;
        if (options.isClear(px, pz, out)) {
          found = { x: px, z: pz };
          break;
        }
      }
      if (found) break;
    }
    out.push(found ?? options.fallback(options.x, options.z, out));
  }
  return out;
}

export interface SettlementOptions {
  shape: SettlementShape;
  seed: number;
  player: number;
  x: number;
  z: number;
  terrain: SettlementQuery;
  scale?: SettlementScale;
}

/** Deterministic settlement plan for a base at (x, z). */
export function planStartSettlement(options: SettlementOptions): SettlementPlan {
  return planSettlementSite(
    {
      shape: options.shape,
      seed: options.seed * 131 + options.player * 100 + 1,
      anchor: { x: options.x, z: options.z },
      count: 3,
      scale: options.scale,
    },
    options.terrain,
  );
}

export interface StartBuildingOptions {
  plan: SettlementPlan;
  createBuilding(kind: BuildingKind, x: number, z: number): void;
}

/** Create the starting centre followed by the planned dwellings, in order. */
export function placeStartBuildings(options: StartBuildingOptions): void {
  options.createBuilding('center' as BuildingKind, options.plan.center.x, options.plan.center.z);
  for (const spot of options.plan.dwellings) options.createBuilding('house' as BuildingKind, spot.x, spot.z);
}
