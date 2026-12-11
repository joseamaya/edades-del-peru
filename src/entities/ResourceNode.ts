import { Vec3 } from '../sim/Vec3';
import { allocId } from '../sim/ids';
import type { ResourceKey } from '../core/types';
import type { ResourceNodeSave } from '../game/saveTypes';
import type { ResourceNodeView } from '../rendering/ResourceNodeView';
import type { TreeVariant } from '../model/defs/profiles';
import type { ReedSpecies } from '../model/defs/caralValley';

/** Resource node simulation state; the model lives in ResourceNodeView. */
export class ResourceNode {
  id = allocId();
  pos = new Vec3();
  resource!: ResourceKey;
  amount: number;
  maxAmount: number;
  depleted = false;
  dead = false;
  radius = 0;
  /** Pathfinding footprint set when the obstacle is registered (0 until then). */
  navRadius = 0;
  /** Drawn size of the node: an authored quarry is a larger outcrop than the scattered stone. */
  scale = 1;
  kind: 'tree' | 'mine' | 'well' | 'hunt' | 'fishing' | 'berry';
  treeSlot = -1;
  /** A tree's species when the map authors it (Caral's riparian algarrobos and willows); else the profile picks. */
  variant?: TreeVariant;
  /** A cane brake or reed bed (Caral's riverbanks): fibre cut like a tree, drawn as its plants. */
  reed?: ReedSpecies;
  nodeView: ResourceNodeView | null = null;

  constructor(kind: ResourceNode['kind'], x: number, z: number, amount: number) {
    this.kind = kind;
    this.pos.set(x, 0, z);
    this.amount = this.maxAmount = amount;
    switch (kind) {
      case 'tree':
        this.resource = 'wood';
        this.radius = 0.6;
        break;
      case 'mine':
        this.resource = 'silver';
        this.radius = 1.1;
        break;
      case 'well':
        this.resource = 'stone';
        this.radius = 1.0;
        break;
      case 'hunt':
      case 'fishing':
      case 'berry':
        this.resource = 'food';
        this.radius = 0.7;
        break;
    }
  }

  placeTreeInstance(y: number): void {
    this.nodeView?.placeTreeInstance(y);
  }

  setVisibleEx(v: boolean): void {
    this.nodeView?.setVisible(v);
  }

  /** Subtract resource; if the tree is depleted, fell it. */
  subtract(amount: number): void {
    if (this.depleted) return;
    this.amount = Math.max(0, this.amount - amount);
    if (this.amount <= 0) {
      this.depleted = true;
      if (this.nodeView) this.nodeView.deplete();
      else this.dead = true;
    } else {
      this.nodeView?.syncHuntHerd();
    }
  }

  toSave(): ResourceNodeSave {
    return {
      id: this.id,
      kind: this.kind,
      x: this.pos.x,
      z: this.pos.z,
      amount: this.amount,
      maxAmount: this.maxAmount,
      ...(this.scale !== 1 ? { scale: this.scale } : {}),
      ...(this.variant ? { variant: this.variant } : {}),
      ...(this.reed ? { reed: this.reed } : {}),
    };
  }

  applySave(s: ResourceNodeSave): void {
    this.id = s.id;
    this.maxAmount = Math.max(1, s.maxAmount ?? s.amount);
    this.amount = s.amount;
    this.scale = s.scale ?? 1;
    this.variant = s.variant;
    this.reed = s.reed;
    this.nodeView?.syncHuntHerd();
  }

  remove(): void {
    if (this.dead) return;
    this.dead = true;
    this.nodeView?.dispose();
    this.nodeView = null;
  }

  update(time: number, camera?: { x: number; z: number }): void {
    this.nodeView?.update(time, camera);
  }
}
