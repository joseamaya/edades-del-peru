import { bus } from '../core/EventBus';
import { RESOURCE_KEYS, ZERO_RESOURCES, type PlayerState, type HarvestSource, type Resources } from '../core/types';
import type { Building } from '../entities/Building';
import type { Projectile } from '../entities/Projectile';
import type { ResourceNode } from '../entities/ResourceNode';
import type { Unit } from '../entities/Unit';
import { FARM_REPLANT_COST } from '../model/defs/buildings';
import { distance2D } from '../util/math';
import { RNG } from '../util/rng';
import { applyMarketTrade, createMarketState, marketQuote, type MarketQuote, type MarketState } from './market';
import type { Obstacle } from './Pathfinding';
import type { HarvestLedgerRow } from './saveTypes';
import { stateHashOf } from './stateHash';

/** A footprint the pathfinder routes around, keyed by its building or node id. */
export type ObstacleHandle = Obstacle & { gate?: boolean; owner?: number };

/**
 * The state of a match and the rules that only read or change that state: players and their stock, the
 * entities, markets, the harvest ledger, the unit spatial hash and the deterministic RNG. No renderer, HUD or
 * camera: it runs the same in the browser, in a headless test or in a worker. `Game` owns one and forwards to it.
 */
export class MatchState {
  /** Deterministic match RNG; `seed` derives it from the map seed before the match starts. */
  readonly rng = new RNG(0);
  players: PlayerState[] = [];
  units = new Map<number, Unit>();
  buildings = new Map<number, Building>();
  resourceNodes = new Map<number, ResourceNode>();
  projectiles: Projectile[] = [];
  obstacleHandles = new Map<number, ObstacleHandle>();
  markets: MarketState[] = [];
  /** Simulation step counter (fixed 60Hz ticks), used to time recorded commands. */
  stepCount = 0;
  /**
   * Monotonic amount harvested per player and node kind. Missions use it to count e.g. only
   * food fished (issue 378); unlike `resources` it never goes down when units are trained.
   */
  readonly harvested = new Map<number, Map<HarvestSource, number>>();
  /** Side of a spatial-hash cell (metres). */
  readonly spatialCell = 6;
  /** Living units bucketed by cell; rebuilt once per step by `rebuildSpatial`. */
  spatial = new Map<number, Unit[]>();

  /** Seed the match RNG from the map seed (same derivation the saves and replays were recorded with). */
  seed(mapSeed: number): void {
    this.rng.setState((mapSeed * 2654435761) >>> 0);
  }

  /** Fresh markets for both players, at the start of a match. */
  resetMarkets(): void {
    this.markets = [createMarketState(), createMarketState()];
  }

  // --- Stock -----------------------------------------------------------------

  /** Resources a cost is short of, with the amount missing (empty when the stock covers it). */
  missingResources(player: number, cost: Partial<Resources>): { resource: keyof Resources; missing: number }[] {
    const p = this.players[player];
    if (!p) return [];
    return RESOURCE_KEYS.filter((k) => p.resources[k] < (cost[k] ?? 0)).map((k) => ({
      resource: k,
      missing: Math.ceil((cost[k] ?? 0) - p.resources[k]),
    }));
  }

  /** Whether a player's stock covers a cost (no spending). */
  canAfford(player: number, cost: Partial<Resources>): boolean {
    return this.missingResources(player, cost).length === 0;
  }

  spendResource(player: number, res: Resources): boolean {
    const p = this.players[player];
    for (const k of RESOURCE_KEYS) {
      if (p.resources[k] < res[k]) return false;
    }
    for (const k of RESOURCE_KEYS) p.resources[k] -= res[k];
    bus.emit('resources:changed', { player, resources: { ...p.resources } });
    return true;
  }

  addResource(player: number, res: Resources): void {
    const p = this.players[player];
    for (const k of RESOURCE_KEYS) p.resources[k] += res[k];
    bus.emit('resources:changed', { player, resources: { ...p.resources } });
  }

  marketQuote(player: number, resource: keyof Resources, action: 'buy' | 'sell', amount = 100): MarketQuote {
    return marketQuote(this.markets[player] ?? createMarketState(), resource, action, amount);
  }

  /** Buy or sell at a player's market. AI uses it directly, player input via a recorded command. */
  tradeMarket(player: number, resource: keyof Resources, action: 'buy' | 'sell', amount = 100): boolean {
    const state = this.markets[player];
    if (!state || !applyMarketTrade(this.players[player].resources, state, resource, action, amount)) return false;
    bus.emit('resources:changed', { player, resources: { ...this.players[player].resources } });
    return true;
  }

  /** Restore a depleted farm's food reserve for a wood cost. */
  replantFarm(buildingId: number, player = 0): boolean {
    const b = this.buildings.get(buildingId);
    if (!b || b.owner !== player || !b.isFarm || b.foodAmount > 0 || b.dead) return false;
    if (!this.spendResource(player, { ...ZERO_RESOURCES, ...FARM_REPLANT_COST })) return false;
    b.replant();
    return true;
  }

  hasBuildings(player: number): boolean {
    for (const b of this.buildings.values()) {
      if (b.owner === player && !b.dead) return true;
    }
    return false;
  }

  // --- Harvest ledger --------------------------------------------------------

  /** Record a harvest into the monotonic ledger (see `harvested`). */
  recordHarvest(owner: number, kind: HarvestSource, amount: number): void {
    if (amount > 0) this.addHarvested(owner, kind, amount);
  }

  /** Total amount of one node kind harvested by a player. */
  harvestedBy(owner: number, kind: HarvestSource): number {
    return this.harvested.get(owner)?.get(kind) ?? 0;
  }

  harvestedSave(): HarvestLedgerRow[] {
    const out: HarvestLedgerRow[] = [];
    for (const [player, byKind] of this.harvested) {
      for (const [kind, amount] of byKind) out.push([player, kind, amount]);
    }
    return out;
  }

  restoreHarvested(entries: HarvestLedgerRow[] | undefined): void {
    this.harvested.clear();
    for (const [player, kind, amount] of entries ?? []) {
      if (!Number.isFinite(amount) || amount <= 0) continue;
      this.addHarvested(player, kind, amount);
    }
  }

  private addHarvested(owner: number, kind: HarvestSource, amount: number): void {
    let byKind = this.harvested.get(owner);
    if (!byKind) {
      byKind = new Map();
      this.harvested.set(owner, byKind);
    }
    byKind.set(kind, (byKind.get(kind) ?? 0) + amount);
  }

  // --- Spatial hash ----------------------------------------------------------

  /** Rebuild the unit spatial hash (once per step). */
  rebuildSpatial(): void {
    this.spatial.clear();
    const c = this.spatialCell;
    for (const u of this.units.values()) {
      if (u.dead) continue;
      const key = Math.floor(u.pos.z / c) * 1000 + Math.floor(u.pos.x / c);
      let bucket = this.spatial.get(key);
      if (!bucket) {
        bucket = [];
        this.spatial.set(key, bucket);
      }
      bucket.push(u);
    }
  }

  /** Living units whose body reaches within `radius` of a point. */
  unitsNear(x: number, z: number, radius: number): Unit[] {
    const out: Unit[] = [];
    this.forEachNear(x, z, radius, (u) => {
      if (distance2D(x, z, u.pos.x, u.pos.z) < radius + u.radius) out.push(u);
    });
    return out;
  }

  /** Living units of another team that can be aimed at and whose body reaches within `radius` of a point. */
  enemiesNear(x: number, z: number, radius: number, owner: number): Unit[] {
    const out: Unit[] = [];
    const team = this.players[owner]?.team;
    this.forEachNear(x, z, radius, (u) => {
      if (u.owner === owner) return;
      if (this.players[u.owner]?.team === team || !u.targetable) return;
      if (distance2D(x, z, u.pos.x, u.pos.z) < radius + u.radius) out.push(u);
    });
    return out;
  }

  private forEachNear(x: number, z: number, radius: number, visit: (u: Unit) => void): void {
    const c = this.spatialCell;
    const x0 = Math.floor((x - radius) / c);
    const x1 = Math.floor((x + radius) / c);
    const z0 = Math.floor((z - radius) / c);
    const z1 = Math.floor((z + radius) / c);
    for (let cz = z0; cz <= z1; cz++) {
      for (let cx = x0; cx <= x1; cx++) {
        const bucket = this.spatial.get(cz * 1000 + cx);
        if (!bucket) continue;
        for (const u of bucket) if (!u.dead) visit(u);
      }
    }
  }

  // --- Determinism -----------------------------------------------------------

  /** Hash of everything a replay must reproduce (see `stateHash.ts`). */
  stateHash(): number {
    return stateHashOf({
      units: this.units.values(),
      buildings: this.buildings.values(),
      nodes: this.resourceNodes.values(),
      players: this.players,
      rngState: this.rng.getState(),
      markets: this.markets.map((market) => market.pressure),
      harvested: this.harvestedSave(),
    });
  }
}
