import { OrderKind } from '../core/types';
import type { Unit } from '../entities/Unit';
import { distance2D } from '../util/math';
import { slotToWorld, type FormationSlot, type WaveTactic } from './waveFormation';

/** A wave man and his place in the formation. */
export interface BattleMember extends FormationSlot {
  id: number;
  ranged: boolean;
}

/** Saved state of a formed wave playing its tactic (`MissionSave.battleGroups`). */
export interface BattleGroupSave {
  owner: number;
  phase: 'march' | 'barrage';
  /** Seconds spent in the current phase. */
  elapsed: number;
  target: { x: number; z: number };
  fwd: { x: number; z: number };
  tactic: WaveTactic;
  /** Seconds the march may take before the barrage starts anyway (a blocked or straggling column). */
  marchLimit: number;
  members: BattleMember[];
}

export interface BattleHost {
  units: Map<number, Unit>;
  enemiesNear(x: number, z: number, radius: number, owner: number): Unit[];
}

/** How often the groups are re-evaluated (seconds): the phases are beats of several seconds. */
const TICK = 0.5;
/** Share of the living men that must stand at their halt slot before the barrage opens. */
const ARRIVED_SHARE = 0.7;
/** A man is at his halt slot within this distance (metres). */
const AT_SLOT = 3;
/** An enemy this close to the held mass brings the charge forward (metres). */
const CONTACT = 12;
/** The charge closes the files a little: the mass converges on the objective. */
const CHARGE_LATERAL = 0.6;

/**
 * Formed enemy waves playing a period tactic (`WaveTactic`). The march and the barrage are authored beats;
 * once the mass charges, the group dissolves and the AI's combat micro and the attack-move carry the melee.
 */
export class BattleGroups {
  private groups: BattleGroupSave[] = [];
  private tickTimer = 0;

  constructor(private readonly host: BattleHost) {}

  get count(): number {
    return this.groups.length;
  }

  /** Phase of the group that holds unit `id` (tests and the bench). */
  phaseOf(id: number): BattleGroupSave['phase'] | null {
    for (const g of this.groups) if (g.members.some((m) => m.id === id)) return g.phase;
    return null;
  }

  /**
   * Start a formed wave: every man marches to his slot on the halt line, `tactic.standoff` metres short of
   * `target`, at the pace of the slowest so the body arrives together.
   */
  add(
    owner: number,
    target: { x: number; z: number },
    fwd: { x: number; z: number },
    tactic: WaveTactic,
    members: BattleMember[],
  ): void {
    const group: BattleGroupSave = { owner, phase: 'march', elapsed: 0, target, fwd, tactic, marchLimit: 0, members };
    const halt = this.haltLine(group);
    let slowest = Infinity;
    let farthest = 0;
    for (const m of members) {
      const u = this.host.units.get(m.id);
      if (u) {
        slowest = Math.min(slowest, u.stats.speed);
        const goal = slotToWorld(halt, fwd, m);
        farthest = Math.max(farthest, distance2D(u.pos.x, u.pos.z, goal.x, goal.z));
      }
    }
    if (!Number.isFinite(slowest)) return;
    // Twice the time the slowest man needs at his pace, plus a margin for the paths around the works.
    group.marchLimit = (farthest / Math.max(0.1, slowest)) * 2 + 10;
    for (const m of members) {
      const u = this.host.units.get(m.id);
      if (!u) continue;
      const goal = slotToWorld(halt, fwd, m);
      u.issueOrder({ kind: OrderKind.MOVE, target: goal });
      u.moveSpeedLimit = slowest;
    }
    this.groups.push(group);
  }

  update(dt: number): void {
    if (this.groups.length === 0) return;
    this.tickTimer += dt;
    if (this.tickTimer < TICK) return;
    const step = this.tickTimer;
    this.tickTimer = 0;
    const kept: BattleGroupSave[] = [];
    for (const g of this.groups) {
      g.elapsed += step;
      const alive = g.members.filter((m) => {
        const u = this.host.units.get(m.id);
        return !!u && !u.dead;
      });
      g.members = alive;
      if (alive.length === 0) continue;
      if (g.phase === 'march') {
        if (this.arrived(g) || g.elapsed >= g.marchLimit) this.openBarrage(g);
        else if (this.inContact(g, alive)) {
          this.charge(g);
          continue;
        }
        kept.push(g);
        continue;
      }
      // Barrage: the mass holds until the time is up or the enemy closes on it.
      if (
        g.elapsed >= g.tactic.seconds ||
        this.inContact(
          g,
          alive.filter((m) => !m.ranged),
        )
      ) {
        this.charge(g);
        continue;
      }
      kept.push(g);
    }
    this.groups = kept;
  }

  private haltLine(g: BattleGroupSave): { x: number; z: number } {
    return { x: g.target.x - g.fwd.x * g.tactic.standoff, z: g.target.z - g.fwd.z * g.tactic.standoff };
  }

  private arrived(g: BattleGroupSave): boolean {
    const halt = this.haltLine(g);
    let there = 0;
    for (const m of g.members) {
      const u = this.host.units.get(m.id)!;
      const goal = slotToWorld(halt, g.fwd, m);
      if (u.orderQueue.length === 0 || distance2D(u.pos.x, u.pos.z, goal.x, goal.z) <= AT_SLOT) there++;
    }
    return there >= g.members.length * ARRIVED_SHARE;
  }

  private inContact(g: BattleGroupSave, members: BattleMember[]): boolean {
    for (const m of members) {
      const u = this.host.units.get(m.id)!;
      if (u.hp < u.maxHp) return true;
      if (this.host.enemiesNear(u.pos.x, u.pos.z, CONTACT, g.owner).some((e) => !e.dead)) return true;
    }
    return false;
  }

  /** The ranged men go forward and shoot; the mass stays on the halt line. */
  private openBarrage(g: BattleGroupSave): void {
    g.phase = 'barrage';
    g.elapsed = 0;
    for (const m of g.members) {
      if (!m.ranged) continue;
      const u = this.host.units.get(m.id)!;
      u.issueOrder({
        kind: OrderKind.ATTACK_MOVE,
        target: slotToWorld(g.target, g.fwd, { lateral: m.lateral, depth: 0 }),
      });
    }
  }

  /** Every man presses the objective; the group hands over to the AI. */
  private charge(g: BattleGroupSave): void {
    for (const m of g.members) {
      const u = this.host.units.get(m.id)!;
      // A slinger already shooting keeps his order; one still marching joins the advance.
      if (m.ranged && g.phase === 'barrage' && u.orderQueue.length > 0) continue;
      const lateral = m.ranged ? m.lateral : m.lateral * CHARGE_LATERAL;
      u.issueOrder({ kind: OrderKind.ATTACK_MOVE, target: slotToWorld(g.target, g.fwd, { lateral, depth: 0 }) });
    }
  }

  toSave(): BattleGroupSave[] {
    return this.groups.map((g) => ({ ...g, members: g.members.map((m) => ({ ...m })) }));
  }

  /** Restore saved groups; men who no longer exist drop out on the next tick. */
  applySave(groups: BattleGroupSave[] | undefined): void {
    this.groups = (groups ?? []).map((g) => ({ ...g, members: g.members.map((m) => ({ ...m })) }));
    this.tickTimer = 0;
  }
}
