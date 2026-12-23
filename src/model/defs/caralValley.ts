import { RNG } from '../../util/rng';
import { distanceToPath, distanceToPolyline } from '../../util/math';
import { CARAL_COAST, CARAL_RIVER, CARAL_STRETCH, CARAL_SUPE_FORDS, caralLength } from './sites';
import type { DressingPlacement } from './settlementDressing';
import type { PropPlacement } from './props';
import type { WildlifeSpawn } from './wildlife';
import type { SettlementField, SettlementRoad } from './settlementPlan';
import { hasNearbyWater } from './scatter';
import type { TerrainQuery } from './terrainQuery';

/** Terrain and reservation queries used by the visual Caral valley plan. */
export interface CaralValleyQuery extends TerrainQuery {
  isReserved(x: number, z: number): boolean;
  /** Blockers and resource nodes a decorative tree must not grow through; optional for pure tests. */
  isOccupied?(x: number, z: number): boolean;
  /** Ground a decorative tree may stand on; it never adds its own obstacle. */
  isWalkable?(x: number, z: number): boolean;
  /** Terrain height, used to stop the approach at the foot of the terrace. */
  getHeight?(x: number, z: number): number;
  /** Inside a building's footprint (a huaca, a house, a plaza): a painted path never runs under one. */
  isBlocked?(x: number, z: number): boolean;
  /** Ground moisture (0 dry … 1 wet): the achupallas keep to the dry dunes. */
  getMoisture?(x: number, z: number): number;
}

export interface CaralApproach {
  id: 'aspero';
  /** Painted centreline, from the base across the Supe ford to the Lower Half. */
  points: { x: number; z: number }[];
  width: number;
}

export interface CaralGrovePlacement {
  /** The two tree variants the Caral vegetation kit draws (huarango/algarrobo and sauce). */
  species: 'algarrobo' | 'sauce';
  x: number;
  z: number;
  rotY: number;
  scale: number;
}

export interface CaralValleyPlan {
  fields: SettlementField[];
  roads: SettlementRoad[];
  approaches: CaralApproach[];
  groves: CaralGrovePlacement[];
}

/**
 * The village lane out of Áspero toward the valley fields (320 m map): between the Huaca de los Ídolos and
 * the houses east of it, then north along the west bank.
 */
const ASPERO_LANE: readonly { x: number; z: number }[] = [
  { x: 62, z: 206 },
  { x: 64, z: 197 },
  { x: 70.5, z: 190 },
  { x: 77, z: 176 },
];

/** Narrow dirt paths, visually distinct from the settlement's wider roads. */
export const CARAL_VALLEY_PATH_WIDTH = 0.65;
/** A road-scale painted approach, readable from the RTS camera without becoming a highway. */
const CARAL_APPROACH_WIDTH = 2.8;
/** Keep canopy and ground cover clear of a painted approach. */
const CARAL_APPROACH_CLEARANCE = 3.4;

/**
 * Plots on the west-bank floodplain of the Supe transect map (scripts/build_caral_heightmap.py), around
 * the communal canal: cotton, gourds, squash and beans in the lower valley.
 */
const FIELD_ANCHORS_256: ReadonlyArray<readonly [number, number]> = [
  // West bank, around the communal canal.
  [46, 104],
  [54, 96],
  [44, 128],
  [56, 136],
  [58, 112],
  [48, 88],
  [52, 72],
  [44, 60],
  [56, 52],
  // East bank: the floodplain between the river and the city's terrace.
  [84, 40],
  [90, 58],
  [84, 76],
  [92, 92],
  [86, 108],
  [92, 126],
  [84, 142],
  [90, 160],
];
/** Every anchor in this file is authored on the 256 m transect and stretched onto the 320 m map. */
const onMap = ([x, z]: readonly [number, number]) => [x * CARAL_STRETCH, z * CARAL_STRETCH] as const;
const FIELD_ANCHORS = FIELD_ANCHORS_256.map(onMap);
const VALLEY_FIELD_SIZE_MIN = 5.0;
const VALLEY_FIELD_SIZE_MAX = 7.5;
const VALLEY_FIELD_SLOPE_LIMIT = 0.32;
const VALLEY_FIELD_CLEARANCE = 7.5;
export const VALLEY_FIELD_MARGIN = 0.7;

/**
 * Small groves on the west edge of the valley, outside the city keep-out: algarrobos on the dry
 * terrace margin and willows along the Supe's bank. Counts are deliberately small so they read as
 * groves and stay inside the scene budget.
 */
const GROVE_CLUSTERS_256: ReadonlyArray<{
  x: number;
  z: number;
  species: CaralGrovePlacement['species'];
  count: number;
}> = [
  { x: 50, z: 160, species: 'algarrobo', count: 4 },
  { x: 60, z: 164, species: 'sauce', count: 4 },
  { x: 60, z: 145, species: 'sauce', count: 3 },
  { x: 48, z: 126, species: 'algarrobo', count: 4 },
  { x: 59, z: 122, species: 'sauce', count: 3 },
  { x: 50, z: 106, species: 'algarrobo', count: 3 },
  { x: 60, z: 98, species: 'sauce', count: 3 },
  { x: 46, z: 112, species: 'algarrobo', count: 3 },
  { x: 58, z: 86, species: 'sauce', count: 3 },
  { x: 47, z: 76, species: 'algarrobo', count: 3 },
  { x: 58, z: 62, species: 'sauce', count: 3 },
  { x: 46, z: 52, species: 'algarrobo', count: 3 },
  { x: 57, z: 44, species: 'sauce', count: 3 },
];
const GROVE_CLUSTERS = GROVE_CLUSTERS_256.map((c) => ({ ...c, x: c.x * CARAL_STRETCH, z: c.z * CARAL_STRETCH }));
const GROVE_SLOPE_LIMIT = 0.35;
const GROVE_CLEARANCE = 4.2;

/** Centreline of the Supe's north-south reach on the 256 m transect (mirrors the heightmap generator). */
function supeX(z: number): number {
  return 70 + 3 * Math.sin(z * 0.06 + 0.4);
}

/** Canes along both banks of the Supe, then totora across the wetlands at its mouth. */
const BANK_ANCHORS: ReadonlyArray<readonly [number, number]> = Array.from({ length: 14 }, (_, i) => {
  const z = 30 + i * 12;
  return [
    [supeX(z) - 6.5, z],
    [supeX(z + 6) + 6.5, z + 6],
  ] as const;
}).flat();
const WETLAND_ANCHORS: ReadonlyArray<readonly [number, number]> = Array.from({ length: 24 }, (_, i) => {
  const col = i % 6;
  const row = Math.floor(i / 6);
  return [22 + col * 6 + (row % 2) * 3, 198 + row * 7] as const;
});
const REED_ANCHORS: ReadonlyArray<readonly [number, number, 'bank' | 'wetland']> = [
  ...BANK_ANCHORS.map(onMap).map(([x, z]) => [x, z, 'bank'] as const),
  ...WETLAND_ANCHORS.map(onMap).map(([x, z]) => [x, z, 'wetland'] as const),
];
const VALLEY_PROP_CLEARANCE = 1.8;
const VALLEY_PROP_SLOPE_LIMIT = 0.35;

/**
 * Deterministic visual-only field/path plan for the green Supe valley beside the
 * Caral base. The plots sit on the floodplain, never on water, the authored site,
 * the canal or the starting settlement. They are scenery, not resource nodes:
 * no obstacle, no yield and no pathfinding entry is created.
 *
 * `siteTarget` is the open ground just short of the Lower Half; callers derive it
 * from the authored site rather than hard-coding world coordinates.
 */
export function planCaralValley(
  seed: number,
  base: { x: number; z: number },
  q: CaralValleyQuery,
  siteTarget?: { x: number; z: number },
): CaralValleyPlan {
  const rng = new RNG((seed * 2654435761 + 19) >>> 0);
  const fields: SettlementField[] = [];
  for (const [ax, az] of FIELD_ANCHORS) {
    const x = ax + rng.range(-1.4, 1.4);
    const z = az + rng.range(-1.4, 1.4);
    if (q.isWater(x, z) || !q.isBuildable(x, z) || q.isReserved(x, z)) continue;
    if (q.getSlope(x, z) > VALLEY_FIELD_SLOPE_LIMIT) continue;
    if (fields.some((f) => Math.hypot(f.x - x, f.z - z) < VALLEY_FIELD_CLEARANCE)) continue;
    fields.push({
      x,
      z,
      yaw: 0.18 + rng.range(-0.08, 0.08),
      size: rng.range(VALLEY_FIELD_SIZE_MIN, VALLEY_FIELD_SIZE_MAX),
    });
  }

  const roads: SettlementRoad[] = [];
  // Áspero's huacas and houses ring the base on the valley side: a path that would run under one takes
  // the village lane north instead, and the fields beyond it join the nearest path already drawn.
  const lane = [base, ...ASPERO_LANE];
  const laneOpen = lane.every((p, i) => i === 0 || segmentIsOpen(lane[i - 1]!, p, q));
  const network: { x: number; z: number }[] = [];
  const end = lane[lane.length - 1]!;
  const pending: SettlementField[] = [];
  for (const field of fields) {
    const to = fieldEdge(base, field);
    if (segmentIsOpen(base, to, q)) roads.push({ from: base, to });
    else pending.push(field);
  }
  if (laneOpen && pending.length) {
    for (let i = 1; i < lane.length; i++) roads.push({ from: lane[i - 1]!, to: lane[i]! });
    network.push(end);
    pending.sort((a, b) => Math.hypot(a.x - end.x, a.z - end.z) - Math.hypot(b.x - end.x, b.z - end.z));
    for (const field of pending) {
      const joins = [...network].sort(
        (a, b) => Math.hypot(a.x - field.x, a.z - field.z) - Math.hypot(b.x - field.x, b.z - field.z),
      );
      for (const from of joins) {
        const to = fieldEdge(from, field);
        if (!segmentIsOpen(from, to, q)) continue;
        roads.push({ from, to });
        network.push(to);
        break;
      }
    }
  }
  if (siteTarget && segmentIsOpen(base, siteTarget, q)) roads.push({ from: base, to: siteTarget });
  return { fields, roads, ...planCaralValleyScenery(seed, base, siteTarget, fields, q) };
}

/**
 * The occupancy-sensitive part of the plan: approaches and groves are recomputed after the opening
 * base, resources and buildings exist, while the reserved fields stay exactly where they were planned.
 */
export function planCaralValleyScenery(
  seed: number,
  base: { x: number; z: number },
  siteTarget: { x: number; z: number } | undefined,
  fields: readonly SettlementField[],
  q: CaralValleyQuery,
): Pick<CaralValleyPlan, 'approaches' | 'groves'> {
  const approaches = siteTarget ? planApproaches(base, siteTarget, fields, q) : [];
  return { approaches, groves: planGrovePlacements(seed, approaches, fields, q) };
}

/**
 * Visual-only totora and riverbank canes (caña brava, carrizo) along the Supe floodplain. Every candidate
 * must see water within a few metres, and is kept away from the fields, base,
 * canal and authored site; no collision or yield.
 */
export function planCaralValleyProps(
  seed: number,
  base: { x: number; z: number },
  q: CaralValleyQuery,
): PropPlacement[] {
  const rng = new RNG((seed * 2246822519 + 23) >>> 0);
  const out: PropPlacement[] = [];
  for (const [ax, az, zone] of REED_ANCHORS) {
    for (let attempt = 0; attempt < 10; attempt++) {
      const x = ax + rng.range(-2, 2);
      const z = az + rng.range(-2, 2);
      if (q.isWater(x, z) || !q.isBuildable(x, z) || q.isReserved(x, z)) continue;
      if (q.getSlope(x, z) > VALLEY_PROP_SLOPE_LIMIT) continue;
      if (!hasNearbyWater(x, z, q)) continue;
      if (Math.hypot(x - base.x, z - base.z) < 8) continue;
      if (q.isReserved(x, z)) continue;
      if (out.some((p) => Math.hypot(p.x - x, p.z - z) < VALLEY_PROP_CLEARANCE)) continue;
      const reed = zone === 'wetland' || rng.chance(0.4);
      // Riverbank canes instead of generic shrubs; the species alternates by position so the
      // random stream (and every placement) stays as before.
      const cane = (Math.floor(x + z) & 1) === 0 ? 'cana_brava' : 'carrizo';
      out.push({
        id: reed ? 'totora' : cane,
        x,
        z,
        rotY: rng.range(0, Math.PI * 2),
        scale: reed ? rng.range(1.0, 1.5) : rng.range(0.8, 1.15),
      });
      break;
    }
  }
  return [...out, ...planCaralPoolReeds(seed, q, out), ...planCaralDunes(seed, q)];
}

/** Waterline x of the authored coast at a given z (metres on the 320 m map). */
export function caralCoastX(z: number): number {
  const xs = CARAL_COAST.x;
  return xs[Math.min(xs.length - 1, Math.max(0, Math.round(z / CARAL_COAST.step)))] ?? 0;
}

/** Map side of the stretched Caral map: the authored coast spans it. */
const CARAL_MAP_SIZE = CARAL_COAST.x.length * CARAL_COAST.step;
/** Totora clumps round one marsh pool, at most. */
const POOL_REEDS_PER_POOL = 14;

/**
 * Totora and junco round the marsh pools behind the beach (the documented «oconales» of the lower valley,
 * docs/historia/campanas/caral.md): still water east of the coastline and outside the Supe's channel. Each
 * pool gets a ring of clumps on the wet ground at its edge, clear of the props already placed.
 */
export function planCaralPoolReeds(
  seed: number,
  q: CaralValleyQuery,
  placed: readonly PropPlacement[] = [],
): PropPlacement[] {
  const rng = new RNG((seed * 2246822519 + 61) >>> 0);
  const step = 2;
  const isPool = (x: number, z: number): boolean =>
    q.isWater(x, z) &&
    x > caralCoastX(z) + 3 &&
    distanceToPolyline(x, z, CARAL_RIVER.path) > CARAL_RIVER.halfWidth + 1.5;
  // Flood-fill the pool cells into pools, so every pool gets its own ring.
  const cells = new Map<string, [number, number]>();
  for (let z = 0; z <= CARAL_MAP_SIZE; z += step) {
    for (let x = 0; x <= CARAL_MAP_SIZE; x += step) if (isPool(x, z)) cells.set(`${x},${z}`, [x, z]);
  }
  const pools: [number, number][][] = [];
  const seen = new Set<string>();
  for (const [key, cell] of cells) {
    if (seen.has(key)) continue;
    const pool: [number, number][] = [];
    const stack = [cell];
    seen.add(key);
    while (stack.length) {
      const [x, z] = stack.pop()!;
      pool.push([x, z]);
      for (const [dx, dz] of [
        [step, 0],
        [-step, 0],
        [0, step],
        [0, -step],
      ] as const) {
        const k = `${x + dx},${z + dz}`;
        const next = cells.get(k);
        if (next && !seen.has(k)) {
          seen.add(k);
          stack.push(next);
        }
      }
    }
    pools.push(pool);
  }
  const out: PropPlacement[] = [];
  const taken = (x: number, z: number, d: number): boolean =>
    [...placed, ...out].some((p) => Math.hypot(p.x - x, p.z - z) < d);
  for (const pool of pools) {
    const cx = pool.reduce((a, c) => a + c[0], 0) / pool.length;
    const cz = pool.reduce((a, c) => a + c[1], 0) / pool.length;
    const radius = Math.sqrt((pool.length * step * step) / Math.PI);
    let count = 0;
    for (let attempt = 0; attempt < POOL_REEDS_PER_POOL * 6 && count < POOL_REEDS_PER_POOL; attempt++) {
      const a = rng.range(0, Math.PI * 2);
      const r = radius + rng.range(-0.5, 1.8);
      const x = cx + Math.cos(a) * r;
      const z = cz + Math.sin(a) * r;
      // The rim of a pool is wet, unbuildable ground: totora grows there, so only water, reservations and
      // steep banks rule a clump out. It must stand within 2.5 m of this pool's water.
      if (q.isWater(x, z) || q.isReserved(x, z) || q.getSlope(x, z) > VALLEY_PROP_SLOPE_LIMIT) continue;
      if (!pool.some(([px, pz]) => Math.hypot(px - x, pz - z) < 2.5)) continue;
      if (taken(x, z, 1.3)) continue;
      out.push({ id: 'totora', x, z, rotY: rng.range(0, Math.PI * 2), scale: rng.range(0.8, 1.25) });
      count++;
    }
  }
  return out;
}

/**
 * A fishing camp on Áspero's beach in local coordinates (`across` inland from the waterline, `along` the
 * coast). The nets hang on lines running inland, so the camera (looking along the coast) sees their mesh face
 * on instead of edge on.
 */
const SHORE_CAMP: readonly { kind: DressingPlacement['kind']; across: number; along: number; yaw: number }[] = [
  { kind: 'fishing_net', across: 1.5, along: 0, yaw: 0 },
  { kind: 'fishing_net', across: 1.8, along: 2.4, yaw: 0.1 },
  { kind: 'drying_rack', across: 5.2, along: -1.6, yaw: Math.PI / 2 },
  { kind: 'shell_pile', across: 5.6, along: 2.4, yaw: 0.6 },
  { kind: 'basket', across: 4.2, along: 0.6, yaw: 0.3 },
  { kind: 'gourd', across: 3.6, along: -2.8, yaw: 1.4 },
];
/**
 * Áspero's beach camps: the z of each along the coast, on the open strand between the town's buildings and
 * the surf (the Huaca Alta and the base hold the beach from z 204 to 240).
 */
const SHORE_CAMP_Z = [148, 170, 190, 247] as const;
/** How far inland from the waterline a camp's first net stands, so the fishers at the surf keep their room. */
const SHORE_CAMP_SETBACK = 5;

/**
 * Áspero's fishermen's beach: nets of cotton hung to dry with their mate floats and stone sinkers, a fish
 * drying rack, a heap of machas and choros, a basket and gourds. Nets, floats, sinkers, dried anchoveta and
 * shellfish are documented for Áspero (docs/historia/campanas/caral.md); laying them out on the beach is an
 * inference. Visual only and deterministic: a piece that would stand on water, a building, a reserved cell or
 * a steep bank is left out, never moved.
 */
export function planAsperoShore(
  seed: number,
  base: { x: number; z: number },
  q: CaralValleyQuery,
): DressingPlacement[] {
  const rng = new RNG((seed * 2654435761 + 4099) >>> 0);
  const out: DressingPlacement[] = [];
  for (const cz of SHORE_CAMP_Z) {
    const z0 = cz + rng.range(-2, 2);
    const x0 = caralCoastX(z0) + SHORE_CAMP_SETBACK + rng.range(0, 1.5);
    for (const piece of SHORE_CAMP) {
      const x = x0 + piece.across + rng.range(-0.3, 0.3);
      const z = z0 + piece.along + rng.range(-0.3, 0.3);
      if (q.isWater(x, z) || !q.isBuildable(x, z) || q.isReserved(x, z)) continue;
      if (q.getSlope(x, z) > VALLEY_PROP_SLOPE_LIMIT) continue;
      if (Math.hypot(x - base.x, z - base.z) < 12) continue;
      // The surf strip stays clear: nothing within 3 m of the sea.
      if (q.isWater(x - 3, z) || q.isWater(x - 2, z + 1.5) || q.isWater(x - 2, z - 1.5)) continue;
      out.push({ kind: piece.kind, x, z, yaw: piece.yaw + rng.range(-0.12, 0.12), scale: rng.range(1.05, 1.2) });
    }
  }
  return out;
}

/** The plants of the cane brakes and reed beds: the quincha's caña brava, the carrizo and the totora. */
export type ReedSpecies = 'totora' | 'cana_brava' | 'carrizo';

/** A cane brake or reed bed the workers cut for fibre (game wood). */
export interface CaralReedBed {
  x: number;
  z: number;
  species: ReedSpecies;
}

/** Fibre in one cane brake or reed bed (a valley tree holds 140–270). */
export const CARAL_REED_BED_FIBRE = 120;
/** Decorative reeds this close to a bed are its own plants: the bed draws them. */
export const CARAL_REED_BED_RADIUS = 3.5;

/**
 * Áspero's own cane, on the Supe's near bank and inside the ground its people know from the start (320 m map):
 * a brake of caña brava north-east of the houses, where act I sends the cutters, and two more stands downriver.
 */
export const ASPERO_CANE_BRAKE = { x: 76.5, z: 193.5 } as const;
const ASPERO_CANE_BEDS: ReadonlyArray<readonly [number, number]> = [
  [77.5, 187],
  [75.2, 191],
  [79, 191.5],
  [73.5, 194.5],
  [77.3, 195.5],
  [77, 200],
  [75.5, 228],
  [75, 236],
];

/**
 * Cane brakes along the Supe's banks and totora beds in the wetlands at its mouth, as fibre the workers cut:
 * the game's wood stands for the caña brava of the quincha walls and the junco and totora of the shicras
 * (docs/historia/campanas/caral.md). Every third bank anchor and every fourth wetland anchor holds a bed, on
 * dry ground beside the water and clear of the base, after Áspero's own brake (`ASPERO_CANE_BEDS`); the rest of the reeds stay scenery. Deterministic for a
 * seed and the terrain alone, so the rendered and the headless game plan the same beds.
 */
export function planCaralReedBeds(
  seed: number,
  base: { x: number; z: number },
  q: Pick<CaralValleyQuery, 'isWater' | 'isBuildable' | 'getSlope' | 'isReserved'>,
): CaralReedBed[] {
  const rng = new RNG((seed * 2654435761 + 977) >>> 0);
  const out: CaralReedBed[] = [];
  for (const [x, z] of ASPERO_CANE_BEDS) {
    if (q.isWater(x, z) || !q.isBuildable(x, z) || q.isReserved(x, z)) continue;
    if (q.getSlope(x, z) > VALLEY_PROP_SLOPE_LIMIT || Math.hypot(x - base.x, z - base.z) < 12) continue;
    out.push({ x, z, species: 'cana_brava' });
  }
  const anchors = [
    ...BANK_ANCHORS.map(onMap)
      .filter((_, i) => i % 3 === 1)
      .map(([x, z]) => [x, z, 'bank'] as const),
    ...WETLAND_ANCHORS.map(onMap)
      .filter((_, i) => i % 4 === 2)
      .map(([x, z]) => [x, z, 'wetland'] as const),
  ];
  for (const [ax, az, zone] of anchors) {
    for (let attempt = 0; attempt < 12; attempt++) {
      const x = ax + rng.range(-2.5, 2.5);
      const z = az + rng.range(-2.5, 2.5);
      if (q.isWater(x, z) || !q.isBuildable(x, z) || q.isReserved(x, z)) continue;
      if (q.getSlope(x, z) > VALLEY_PROP_SLOPE_LIMIT || !hasNearbyWater(x, z, q)) continue;
      if (Math.hypot(x - base.x, z - base.z) < 12) continue;
      if (out.some((b) => Math.hypot(b.x - x, b.z - z) < 8)) continue;
      const species: ReedSpecies =
        zone === 'wetland' ? 'totora' : (Math.floor(x + z) & 1) === 0 ? 'cana_brava' : 'carrizo';
      out.push({ x, z, species });
      break;
    }
  }
  return out;
}

/**
 * Dunes and hills where the achupallas grow (on the 320 m map): the desert south of the city, the
 * eastern foothills and the coastal lomas behind the river mouth. Shady (2006) describes Caral's terrace
 * as "encircled by hills and covered by dunes with red bromeliads"; the fields, the river and the city's
 * own ground stay bare of them.
 */
const DUNE_ZONES: ReadonlyArray<{ x0: number; x1: number; z0: number; z1: number }> = [
  { x0: 108, x1: 266, z0: 220, z1: 314 },
  { x0: 268, x1: 314, z0: 8, z1: 312 },
  { x0: 22, x1: 104, z0: 282, z1: 314 },
];
const DUNE_STEP = 12;
const DUNE_CHANCE = 0.5;
const DUNE_SLOPE_LIMIT = 0.7;
const DUNE_DRY = 0.45;

/** Achupalla clumps on a jittered grid over the dune zones; visual only, no collision or yield. */
function planCaralDunes(seed: number, q: CaralValleyQuery): PropPlacement[] {
  const rng = new RNG((seed * 2654435761 + 131) >>> 0);
  const out: PropPlacement[] = [];
  for (const zone of DUNE_ZONES) {
    for (let gz = zone.z0; gz < zone.z1; gz += DUNE_STEP) {
      for (let gx = zone.x0; gx < zone.x1; gx += DUNE_STEP) {
        const x = gx + rng.range(0, DUNE_STEP);
        const z = gz + rng.range(0, DUNE_STEP);
        const keep = rng.chance(DUNE_CHANCE);
        const rotY = rng.range(0, Math.PI * 2);
        const scale = rng.range(0.8, 1.35);
        if (!keep) continue;
        if (q.isWater(x, z) || q.isReserved(x, z)) continue;
        if (q.getSlope(x, z) > DUNE_SLOPE_LIMIT || (q.getMoisture?.(x, z) ?? 0) > DUNE_DRY) continue;
        out.push({ id: 'achupalla', x, z, rotY, scale });
      }
    }
  }
  return out;
}

/** Deer groups and bird flocks along the Supe (Shady: venados and aves in the riparian forest). */
const DEER_GROUPS = 2;
const DEER_PER_GROUP = 3;
const BIRD_FLOCKS = 2;
const BIRDS_PER_FLOCK = 3;
const FAUNA_BASE_CLEARANCE = 14;
const FAUNA_GROUP_CLEARANCE = 14;
/** Deer graze on an orbit of up to ~3.1 units: their roost needs dry land all around that ring. */
const DEER_LAND_RING = 4;
const DEER_WATER_RING = 9;

/**
 * Visual-only riparian fauna for the Supe floodplain: small deer groups grazing near the water and
 * bird flocks roosting over the reeds. Every roost must see water and stay clear of the base and of
 * the other groups; members share the roost so the group moves (and a flock lifts) together.
 * Deterministic for a seed; placed before the regional fauna so the wildlife cap keeps it.
 */
export function planCaralValleyFauna(
  seed: number,
  base: { x: number; z: number },
  q: CaralValleyQuery,
): WildlifeSpawn[] {
  const rng = new RNG((seed * 3266489917 + 29) >>> 0);
  const roosts: { x: number; z: number; deer: boolean }[] = [];
  const order = [...REED_ANCHORS.keys()];
  for (let i = order.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [order[i], order[j]] = [order[j], order[i]];
  }
  let deerGroups = 0;
  let birdFlocks = 0;
  for (const k of order) {
    if (deerGroups >= DEER_GROUPS && birdFlocks >= BIRD_FLOCKS) break;
    const [ax, az] = REED_ANCHORS[k];
    for (let attempt = 0; attempt < 6; attempt++) {
      const x = ax + rng.range(-4, 4);
      const z = az + rng.range(-4, 4);
      if (q.isWater(x, z) || !q.isBuildable(x, z) || q.isReserved(x, z)) continue;
      if (q.getSlope(x, z) > VALLEY_PROP_SLOPE_LIMIT) continue;
      if (Math.hypot(x - base.x, z - base.z) < FAUNA_BASE_CLEARANCE) continue;
      if (roosts.some((r) => Math.hypot(r.x - x, r.z - z) < FAUNA_GROUP_CLEARANCE)) continue;
      // Deer graze within sight of the water on a dry ring; birds roost right over the water's edge.
      const deerFits =
        deerGroups < DEER_GROUPS && ringIsDry(x, z, DEER_LAND_RING, q) && ringHasWater(x, z, DEER_WATER_RING, q);
      const birdFits = birdFlocks < BIRD_FLOCKS && hasNearbyWater(x, z, q);
      if (!deerFits && !birdFits) continue;
      roosts.push({ x, z, deer: deerFits });
      if (deerFits) deerGroups++;
      else birdFlocks++;
      break;
    }
  }
  const out: WildlifeSpawn[] = [];
  for (const r of roosts) {
    const members = r.deer ? DEER_PER_GROUP : BIRDS_PER_FLOCK;
    for (let m = 0; m < members; m++) {
      out.push({
        id: r.deer ? 'deer' : 'riparian_bird',
        x: r.x,
        z: r.z,
        rotY: rng.range(0, Math.PI * 2),
        // Birds are drawn about twice life size so a flock still reads from the default camera.
        scale: r.deer ? rng.range(0.9, 1.1) : rng.range(1.8, 2.2),
      });
    }
  }
  return out;
}

/** Pelicans working the sea off Áspero (the anchoveta shoals that fed the fishing village). */
export function planCaralCoastFauna(seed: number): WildlifeSpawn[] {
  const rng = new RNG((seed * 2246822519 + 71) >>> 0);
  const out: WildlifeSpawn[] = [];
  for (const [px, pz] of PELICAN_ROOSTS) {
    for (let m = 0; m < PELICANS_PER_FLOCK; m++) {
      out.push({ id: 'pelican', x: px, z: pz, rotY: rng.range(0, Math.PI * 2), scale: rng.range(0.9, 1.1) });
    }
  }
  return out;
}

/** Two pelican flocks over the sea west of Áspero (transect map of scripts/build_caral_heightmap.py). */
const PELICAN_ROOSTS: ReadonlyArray<readonly [number, number]> = (
  [
    [8, 160],
    [6, 196],
  ] as const
).map(onMap);
const PELICANS_PER_FLOCK = 3;

function ringHasWater(x: number, z: number, radius: number, q: CaralValleyQuery): boolean {
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    if (q.isWater(x + Math.cos(a) * radius, z + Math.sin(a) * radius)) return true;
  }
  return false;
}

function ringIsDry(x: number, z: number, radius: number, q: CaralValleyQuery): boolean {
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    if (q.isWater(x + Math.cos(a) * radius, z + Math.sin(a) * radius)) return false;
  }
  return true;
}

/**
 * The southern crossing: the approach from Áspero enters the city from the lower valley. Its x is
 * interpolated from the authored Supe centreline, so the painted route and the walkable ford share
 * the same data.
 */
function southernFord(): { x: number; z: number; halfWidth: number } {
  const ford = CARAL_SUPE_FORDS.reduce((south, f) => (f.z > south.z ? f : south), CARAL_SUPE_FORDS[0]!);
  const path = CARAL_RIVER.path;
  for (let i = 1; i < path.length; i++) {
    const [x0, z0] = path[i - 1]!;
    const [x1, z1] = path[i]!;
    if (ford.z < z0 || ford.z > z1) continue;
    const t = z1 === z0 ? 0 : (ford.z - z0) / (z1 - z0);
    return { x: x0 + (x1 - x0) * t, z: ford.z, halfWidth: ford.halfWidth };
  }
  return { x: path[0]![0], z: ford.z, halfWidth: ford.halfWidth };
}

/**
 * Stop at the foot of the terrace instead of painting up the escarpment. Scan west from the Lower
 * Half on the valley side; the first two-metre drop marks the scarp, so the path ends on the low side.
 */
function approachFoot(siteTarget: { x: number; z: number }, q: CaralValleyQuery): { x: number; z: number } {
  const z = siteTarget.z + 12;
  const high = q.getHeight?.(siteTarget.x, z);
  if (high !== undefined) {
    for (let x = siteTarget.x - 1; x >= siteTarget.x - caralLength(55); x--) {
      const h = q.getHeight?.(x, z);
      if (h !== undefined && high - h >= 2) return { x: x + 1, z };
    }
  }
  return { x: siteTarget.x - caralLength(30), z };
}

/** One painted approach from the base, across the Supe's southern ford, to the terrace foot. */
function planApproaches(
  base: { x: number; z: number },
  siteTarget: { x: number; z: number },
  fields: readonly SettlementField[],
  q: CaralValleyQuery,
): CaralApproach[] {
  const ford = southernFord();
  const foot = approachFoot(siteTarget, q);
  // The bends are authored on the 256 m transect and stretch with the valley.
  const s = CARAL_STRETCH;
  const points = [
    { x: base.x + 8 * s, z: base.z },
    { x: base.x + 16 * s, z: base.z - 2 * s },
    { x: ford.x - 9 * s, z: ford.z + 6 * s },
    { x: ford.x, z: ford.z },
    { x: ford.x + 10 * s, z: ford.z + 4 * s },
    { x: ford.x + 14 * s, z: ford.z + 20 * s },
    { x: ford.x + 24 * s, z: ford.z + 22 * s },
    { x: foot.x, z: foot.z },
  ];
  if (!approachIsOpen(points, fields, q)) return [];
  return [{ id: 'aspero', points, width: CARAL_APPROACH_WIDTH }];
}

/**
 * The path must stay on buildable dry ground except across the ford, and must not cut a field.
 * The last stretch enters the city keep-out, which is expected: it leads to the terrace foot.
 */
function approachIsOpen(
  points: readonly { x: number; z: number }[],
  fields: readonly SettlementField[],
  q: CaralValleyQuery,
): boolean {
  const ford = southernFord();
  for (let i = 1; i < points.length; i++) {
    const from = points[i - 1]!;
    const to = points[i]!;
    const steps = Math.max(2, Math.ceil(Math.hypot(to.x - from.x, to.z - from.z)));
    for (let step = 1; step <= steps; step++) {
      const t = step / steps;
      const x = from.x + (to.x - from.x) * t;
      const z = from.z + (to.z - from.z) * t;
      const atFord = Math.abs(z - ford.z) <= ford.halfWidth;
      if (!atFord && (q.isWater(x, z) || !q.isBuildable(x, z))) return false;
      if (fields.some((f) => Math.abs(x - f.x) <= f.size / 2 + 1.2 && Math.abs(z - f.z) <= f.size / 2 + 1.2)) {
        return false;
      }
    }
  }
  return true;
}

/** Algarrobo and willow groups on the valley edge, clear of the painted approach and existing props. */
function planGrovePlacements(
  seed: number,
  approaches: readonly CaralApproach[],
  fields: readonly SettlementField[],
  q: CaralValleyQuery,
): CaralGrovePlacement[] {
  const rng = new RNG((seed * 1103515245 + 0x433) >>> 0);
  const out: CaralGrovePlacement[] = [];
  for (const cluster of GROVE_CLUSTERS) {
    for (let i = 0; i < cluster.count; i++) {
      for (let attempt = 0; attempt < 40; attempt++) {
        const x = cluster.x + rng.range(-4.2, 4.2);
        const z = cluster.z + rng.range(-4.2, 4.2);
        if (q.isWater(x, z) || !q.isBuildable(x, z) || q.isReserved(x, z)) continue;
        if (q.getSlope(x, z) > GROVE_SLOPE_LIMIT || q.isWalkable?.(x, z) === false) continue;
        if (q.isOccupied?.(x, z)) continue;
        if (
          fields.some(
            (f) =>
              Math.abs(x - f.x) <= f.size / 2 + VALLEY_FIELD_MARGIN &&
              Math.abs(z - f.z) <= f.size / 2 + VALLEY_FIELD_MARGIN,
          )
        ) {
          continue;
        }
        if (approaches.some((a) => distanceToPath(x, z, a.points) <= CARAL_APPROACH_CLEARANCE)) continue;
        if (out.some((p) => Math.hypot(p.x - x, p.z - z) < GROVE_CLEARANCE)) continue;
        out.push({
          species: cluster.species,
          x,
          z,
          rotY: rng.range(0, Math.PI * 2),
          scale: rng.range(0.82, 1.18),
        });
        break;
      }
    }
  }
  return out;
}

/** Point on the field edge nearest the base, so a path never cuts the crops. */
function fieldEdge(base: { x: number; z: number }, field: SettlementField): { x: number; z: number } {
  const dx = field.x - base.x;
  const dz = field.z - base.z;
  const length = Math.hypot(dx, dz);
  const inset = field.size / 2 + VALLEY_FIELD_MARGIN;
  const t = length > inset ? (length - inset) / length : 0;
  return { x: base.x + dx * t, z: base.z + dz * t };
}

/** True when the drawn path stays on dry, buildable ground. */
function segmentIsOpen(from: { x: number; z: number }, to: { x: number; z: number }, q: CaralValleyQuery): boolean {
  const steps = Math.max(2, Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 2));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const x = from.x + (to.x - from.x) * t;
    const z = from.z + (to.z - from.z) * t;
    if (q.isWater(x, z) || !q.isBuildable(x, z) || q.isBlocked?.(x, z)) return false;
  }
  return true;
}
