import type { Unit } from '../entities/Unit';
import type { Resources } from '../core/types';
import type { MissionAmmunition, MissionPoint, ObjState } from './types';
import { distance2D } from '../util/math';

/** How close a man passes to a fallen comrade to take the cartridges he no longer needs. */
export const POUCH_REACH = 2.6;

type Point = { x: number; z: number };

/** What the ammunition needs from the mission and the match. */
export interface AmmunitionHost {
  units(): Iterable<Unit>;
  stock(): Resources;
  state(objectiveId: string): ObjState | undefined;
  resolve(point: MissionPoint): Point;
  /** Rounds taken from the fallen, for the goal that counts them. */
  collected(rounds: number, objectiveId: string): void;
}

export type AmmunitionSave = { laid: boolean; pouches: [number, number][] };

/**
 * A line that shoots what it has (`MissionDef.ammunition`): every shot of the player's riflemen spends
 * the common stock, the men beside a crate of their own spend none, and whoever has nothing left fights with the
 * bayonet. The fallen leave their pouches on the ground for the living.
 */
export class Ammunition {
  /** Pouches lying on the field. */
  readonly pouches: Point[] = [];
  private laid = false;
  /** Each rifleman's reach with cartridges, kept while he has none. */
  private readonly reach = new WeakMap<Unit, number>();
  private readonly fallen = new WeakSet<Unit>();

  constructor(
    readonly def: MissionAmmunition,
    private readonly host: AmmunitionHost,
  ) {}

  /** A rifleman of the player fired. */
  spend(unit: Unit): void {
    if (!this.counts(unit) || this.supplied(unit)) return;
    const stock = this.host.stock();
    stock[this.def.resource] = Math.max(0, stock[this.def.resource] - (this.def.perShot ?? 1));
  }

  update(): void {
    const taking = this.taking();
    if (taking && !this.laid) {
      this.laid = true;
      for (const p of this.def.pouches?.laid ?? []) this.pouches.push(this.host.resolve(p));
    }
    const empty = this.host.stock()[this.def.resource] <= 0;
    for (const unit of this.host.units()) {
      if (!this.counts(unit)) continue;
      if (unit.dead) {
        if (taking && !this.fallen.has(unit)) this.pouches.push({ x: unit.pos.x, z: unit.pos.z });
        this.fallen.add(unit);
        continue;
      }
      if (taking && !unit.bystander) this.pick(unit);
      this.arm(unit, !empty || this.supplied(unit));
    }
  }

  private taking(): boolean {
    const p = this.def.pouches;
    return !!p && this.host.state(p.from) === 'completed' && this.host.state(p.until) !== 'completed';
  }

  private counts(unit: Unit): boolean {
    return unit.owner === 0 && this.def.kinds.includes(unit.kind);
  }

  /** Whether he stands by a crate opened for his stretch of the line. */
  private supplied(unit: Unit): boolean {
    return (this.def.crates ?? []).some((c) => {
      if (this.host.state(c.from) !== 'completed' || this.host.state(c.until) === 'completed') return false;
      const at = this.host.resolve(c.pos);
      return distance2D(unit.pos.x, unit.pos.z, at.x, at.z) <= c.radius;
    });
  }

  private arm(unit: Unit, loaded: boolean): void {
    if (!this.reach.has(unit)) this.reach.set(unit, unit.stats.range);
    unit.stats.range = loaded ? this.reach.get(unit)! : 0;
  }

  private pick(unit: Unit): void {
    const { rounds, goal } = this.def.pouches!;
    for (let i = this.pouches.length - 1; i >= 0; i--) {
      const p = this.pouches[i]!;
      if (distance2D(unit.pos.x, unit.pos.z, p.x, p.z) > POUCH_REACH) continue;
      this.pouches.splice(i, 1);
      this.host.stock()[this.def.resource] += rounds;
      this.host.collected(rounds, goal);
    }
  }

  toSave(): AmmunitionSave {
    return { laid: this.laid, pouches: this.pouches.map((p) => [p.x, p.z]) };
  }

  applySave(s: AmmunitionSave): void {
    this.laid = s.laid;
    this.pouches.splice(0, this.pouches.length, ...s.pouches.map(([x, z]) => ({ x, z })));
  }
}
