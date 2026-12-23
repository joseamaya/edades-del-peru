import type { SimWorld } from './SimContext';
import type { ResourceNode } from '../entities/ResourceNode';
import { UnitKind, OrderKind, Resources } from '../core/types';
import { distance2D } from '../util/math';

/** How far from where it appears a player's new worker looks for its first job. */
const NEW_WORKER_REACH = 70;

/**
 * Worker assignment to resources. Centralizes the logic that used to be
 * duplicated between the player (auto-assignment) and the AI.
 */
export class Economy {
  constructor(private game: SimWorld) {}

  /** Scarcest resource according to already-assigned workers and current resources. */
  neededResource(owner: number): keyof Resources {
    return this.rankedResources(owner)[0] ?? 'food';
  }

  /** The resources the player can store, the scarcest first. */
  private rankedResources(owner: number): (keyof Resources)[] {
    const p = this.game.players[owner];
    const counts: Record<string, number> = { food: 0, wood: 0, silver: 0, stone: 0 };
    for (const w of this.game.units.values()) {
      if (w.owner !== owner || w.kind !== UnitKind.WORKER || !w.isGathering()) continue;
      const node = w.orderQueue[0]?.entityId ? this.game.resourceNodes.get(w.orderQueue[0].entityId) : null;
      if (node) counts[node.resource]++;
      // A human player's farmers count as food hands; the AI seats keep the tally their build orders were tuned to.
      else if (!p.isAI) counts.food++;
    }
    const ratios: Record<string, number> = {
      food: p.resources.food < 300 ? 2 : 1,
      wood: p.resources.wood < 250 ? 2 : 1,
      silver: p.resources.silver < 200 ? 2 : 1,
      stone: p.resources.stone < 120 ? 2 : 1,
    };
    return (['food', 'wood', 'silver', 'stone'] as const)
      .filter((k) => this.playerHasDropsite(owner, k))
      .sort((a, b) => counts[a] / ratios[a] - counts[b] / ratios[b]);
  }

  /** A player's chacra with food in it that nobody tends, the nearest within `reach`. */
  private freeFarm(owner: number, x: number, z: number, reach: number): number | null {
    const tended = new Set<number>();
    for (const u of this.game.units.values())
      if (u.owner === owner && !u.dead)
        for (const o of u.orderQueue)
          if (o.kind === OrderKind.GATHER && o.entityId !== undefined) tended.add(o.entityId);
    let best: number | null = null;
    let bestD = reach;
    for (const b of this.game.buildings.values()) {
      if (!b.isFarm || b.dead || b.owner !== owner || !b.constructionComplete || b.foodAmount <= 0) continue;
      if (tended.has(b.id)) continue;
      const d = distance2D(x, z, b.pos.x, b.pos.z);
      if (d < bestD) {
        bestD = d;
        best = b.id;
      }
    }
    return best;
  }

  /** True if the player has a drop-off that accepts that resource. */
  playerHasDropsite(player: number, resource: keyof Resources): boolean {
    for (const b of this.game.buildings.values()) {
      if (b.owner !== player) continue;
      if (!b.isDropsite || !b.dropTypes?.includes(resource)) continue;
      return true;
    }
    return false;
  }

  /** Closest non-depleted resource node to a point. */
  findNearestNode(resource: keyof Resources, x: number, z: number): ResourceNode | null {
    let best: ResourceNode | null = null;
    let bestD = Infinity;
    for (const n of this.game.resourceNodes.values()) {
      if (n.dead || n.depleted || n.resource !== resource) continue;
      const d = distance2D(x, z, n.pos.x, n.pos.z);
      if (d < bestD) {
        bestD = d;
        best = n;
      }
    }
    return best;
  }

  /** The few nearest nodes of a resource a player's worker would walk to by itself (each is a route search). */
  private nodesNear(resource: keyof Resources, x: number, z: number): ResourceNode[] {
    const found: { n: ResourceNode; d: number }[] = [];
    for (const n of this.game.resourceNodes.values()) {
      if (n.dead || n.depleted || n.resource !== resource) continue;
      const d = distance2D(x, z, n.pos.x, n.pos.z);
      if (d <= NEW_WORKER_REACH) found.push({ n, d });
    }
    return found
      .sort((a, b) => a.d - b.d)
      .slice(0, 4)
      .map(({ n }) => n);
  }

  /** Assign an idle worker to the most needed resource (if a node exists). */
  assignWorker(unitId: number): void {
    const u = this.game.units.get(unitId);
    if (!u) return;
    if (!this.game.players[u.owner]?.isAI) {
      // Near home only: a player's new worker never walks off across the map by itself.
      u.waits = false;
      for (const resource of this.rankedResources(u.owner)) {
        const farm = resource === 'food' ? this.freeFarm(u.owner, u.pos.x, u.pos.z, NEW_WORKER_REACH) : null;
        const target = farm ?? this.nodesNear(resource, u.pos.x, u.pos.z).find((n) => u.canWork(n))?.id;
        if (target === undefined) continue;
        u.takeJob(target, resource);
        return;
      }
      return;
    }
    const resource = this.neededResource(u.owner);
    const node = this.findNearestNode(resource, u.pos.x, u.pos.z);
    if (node) u.issueOrder({ kind: OrderKind.GATHER, entityId: node.id });
  }
}
