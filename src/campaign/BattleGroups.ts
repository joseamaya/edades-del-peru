import { OrderKind } from '../core/types';
import type { Unit } from '../entities/Unit';
import { distance2D } from '../util/math';
import { slotToWorld, type FormationSlot, type GroupTactic } from './waveFormation';

/** A wave man and his place in the formation. */
export interface BattleMember extends FormationSlot {
  id: number;
  ranged: boolean;
  /** A rider: he strikes a shock blow on his first contact after the charge. */
  mounted?: boolean;
  /** One of the `flank` tactic's wing, who make the detour instead of halting with the front. */
  wing?: boolean;
  /** A rider who has struck his shock blow. */
  struck?: boolean;
}

/**
 * Phases of a formed wave. `march`: to the halt line (the wing to its flank point). `barrage`: the slingers
 * shoot while the mass holds. `fire`: the line holds its ground and fires by ranks (the `flank` front pins the
 * objective while the wing goes round). `shock`: the charge is on and the riders have not all struck yet.
 */
export type BattlePhase = 'march' | 'barrage' | 'fire' | 'shock';

/** Saved state of a formed wave playing its tactic (`MissionSave.battleGroups`). */
export interface BattleGroupSave {
  owner: number;
  phase: BattlePhase;
  /** Seconds spent in the current phase. */
  elapsed: number;
  target: { x: number; z: number };
  fwd: { x: number; z: number };
  tactic: GroupTactic;
  /** Seconds the march may take before the next phase starts anyway (a blocked or straggling column). */
  marchLimit: number;
  members: BattleMember[];
}

export interface BattleHost {
  units: Map<number, Unit>;
  enemiesNear(x: number, z: number, radius: number, owner: number): Unit[];
}

/** How often the groups are re-evaluated (seconds): the phases are beats of several seconds. */
const TICK = 0.5;
/** Share of the living men that must stand at their halt slot before the next phase opens. */
const ARRIVED_SHARE = 0.7;
/** A man is at his halt slot within this distance (metres). */
const AT_SLOT = 3;
/** An enemy this close to the held mass brings the charge forward (metres). */
const CONTACT = 12;
/**
 * A firing line holds its ground until the enemy is this close (metres): it is being shot at by design, so
 * only an enemy at bayonet distance brings the charge forward.
 */
const CLOSE = 5;
/** The charge closes the files a little: the mass converges on the objective. */
const CHARGE_LATERAL = 0.6;
/** Squadrons trot to the launch line at this share of their speed, and gallop from it. */
const TROT = 0.6;
/** A galloping rider strikes the first enemy within this reach of his body (metres). */
const SHOCK_REACH = 1.5;
/** The shock blow, as a share of the rider's attack, on top of his normal blows. */
const SHOCK_BLOW = 1.5;
/** Seconds the riders have to reach the enemy before the group hands them over without a shock. */
const SHOCK_TIME = 12;

/** Seconds the wave holds its fire beat before it charges (none for a squadron's charge). */
function holdSeconds(t: GroupTactic): number {
  return 'seconds' in t ? t.seconds : 0;
}

/**
 * Formed enemy waves playing a period tactic (`GroupTactic`). The march, the fire and the charge are authored
 * beats; once the charge has landed, the group dissolves and the AI's combat micro and the attack-move carry
 * the melee.
 */
export class BattleGroups {
  private groups: BattleGroupSave[] = [];
  private tickTimer = 0;

  constructor(private readonly host: BattleHost) {}

  get count(): number {
    return this.groups.length;
  }

  /** Phase of the group that holds unit `id` (tests and the bench). */
  phaseOf(id: number): BattlePhase | null {
    for (const g of this.groups) if (g.members.some((m) => m.id === id)) return g.phase;
    return null;
  }

  /**
   * Start a formed wave: every man marches to his slot on the halt line, `tactic.standoff` metres short of
   * `target`, at the pace of the slowest so the body arrives together. A `flank` wing marches to its flank
   * point instead; a `charge` squadron trots.
   */
  add(
    owner: number,
    target: { x: number; z: number },
    fwd: { x: number; z: number },
    tactic: GroupTactic,
    members: BattleMember[],
  ): void {
    const group: BattleGroupSave = { owner, phase: 'march', elapsed: 0, target, fwd, tactic, marchLimit: 0, members };
    if (tactic.kind === 'flank') this.pickWing(group, tactic.share);
    let slowest = Infinity;
    let farthest = 0;
    for (const m of members) {
      const u = this.host.units.get(m.id);
      if (!u) continue;
      slowest = Math.min(slowest, u.stats.speed);
      const goal = this.marchGoal(group, m);
      farthest = Math.max(farthest, distance2D(u.pos.x, u.pos.z, goal.x, goal.z));
    }
    if (!Number.isFinite(slowest)) return;
    const pace = tactic.kind === 'charge' ? slowest * TROT : slowest;
    // Twice the time the slowest man needs at his pace, plus a margin for the paths around the works.
    group.marchLimit = (farthest / Math.max(0.1, pace)) * 2 + 10;
    for (const m of members) {
      const u = this.host.units.get(m.id);
      if (!u) continue;
      u.issueOrder({ kind: OrderKind.MOVE, target: this.marchGoal(group, m) });
      u.moveSpeedLimit = pace;
    }
    this.groups.push(group);
  }

  update(dt: number): void {
    if (this.groups.length === 0) return;
    // The shock is a moment, not a beat: the riders are checked every step while they gallop.
    for (const g of this.groups) if (g.phase === 'shock') this.strike(g);
    this.tickTimer += dt;
    if (this.tickTimer < TICK) return;
    const step = this.tickTimer;
    this.tickTimer = 0;
    const kept: BattleGroupSave[] = [];
    for (const g of this.groups) {
      g.elapsed += step;
      g.members = g.members.filter((m) => {
        const u = this.host.units.get(m.id);
        return !!u && !u.dead;
      });
      if (g.members.length === 0) continue;
      if (this.advance(g)) kept.push(g);
    }
    this.groups = kept;
  }

  /** Play one beat of the group; false when it has handed its men over. */
  private advance(g: BattleGroupSave): boolean {
    const front = g.members.filter((m) => !m.wing);
    switch (g.phase) {
      case 'march':
        if (this.arrived(g, front.length ? front : g.members) || g.elapsed >= g.marchLimit) return this.open(g);
        if (this.inContact(g, g.members, CONTACT, true)) return this.charge(g);
        return true;
      case 'barrage':
        // The mass holds until the time is up or the enemy closes on it.
        if (
          g.elapsed >= holdSeconds(g.tactic) ||
          this.inContact(
            g,
            g.members.filter((m) => !m.ranged),
            CONTACT,
            true,
          )
        ) {
          return this.charge(g);
        }
        return true;
      case 'fire': {
        const wing = g.members.filter((m) => m.wing);
        const wingReady = wing.length > 0 && this.arrived(g, wing);
        if (g.elapsed >= holdSeconds(g.tactic) || wingReady || this.inContact(g, front, CLOSE, false))
          return this.charge(g);
        return true;
      }
      case 'shock':
        // Every rider has struck, or the time is up: the men are the AI's now.
        return g.elapsed < SHOCK_TIME && g.members.some((m) => m.mounted && !m.struck);
    }
  }

  /** The halt line ahead of the objective. */
  private haltLine(g: BattleGroupSave): { x: number; z: number } {
    return { x: g.target.x - g.fwd.x * g.tactic.standoff, z: g.target.z - g.fwd.z * g.tactic.standoff };
  }

  /** Where a man marches: his slot on the halt line, or (a wing man) his place at the flank point. */
  private marchGoal(g: BattleGroupSave, m: BattleMember): { x: number; z: number } {
    if (m.wing && g.tactic.kind === 'flank') {
      // Level with the objective, `reach` metres to its right: the wing comes in from the side.
      return slotToWorld(g.target, g.fwd, { lateral: g.tactic.reach + m.lateral * 0.5, depth: m.depth * 0.5 });
    }
    return slotToWorld(this.haltLine(g), g.fwd, m);
  }

  /** The riders go first, then the right of the line, until `share` of the wave is in the wing. */
  private pickWing(g: BattleGroupSave, share: number): void {
    const want = Math.max(1, Math.round(g.members.length * share));
    const order = [...g.members].sort((a, b) => Number(!!b.mounted) - Number(!!a.mounted) || b.lateral - a.lateral);
    for (const m of order.slice(0, Math.min(want, g.members.length - 1))) m.wing = true;
  }

  private arrived(g: BattleGroupSave, members: BattleMember[]): boolean {
    let there = 0;
    for (const m of members) {
      const u = this.host.units.get(m.id)!;
      const goal = this.marchGoal(g, m);
      if (u.orderQueue.length === 0 || distance2D(u.pos.x, u.pos.z, goal.x, goal.z) <= AT_SLOT) there++;
    }
    return there >= members.length * ARRIVED_SHARE;
  }

  /** An enemy within `radius` of one of `members`; `hurt` also counts a man who has been hit. */
  private inContact(g: BattleGroupSave, members: BattleMember[], radius: number, hurt: boolean): boolean {
    for (const m of members) {
      const u = this.host.units.get(m.id)!;
      if (hurt && u.hp < u.maxHp) return true;
      if (this.host.enemiesNear(u.pos.x, u.pos.z, radius, g.owner).some((e) => !e.dead)) return true;
    }
    return false;
  }

  private hasRiders(g: BattleGroupSave): boolean {
    return g.members.some((m) => m.mounted);
  }

  /** The beat after the march, by tactic; false when the group hands its men over at once. */
  private open(g: BattleGroupSave): boolean {
    g.elapsed = 0;
    switch (g.tactic.kind) {
      case 'barrage':
        this.openBarrage(g);
        return true;
      case 'volley':
      case 'flank':
        this.openFire(g);
        return true;
      case 'charge':
        return this.charge(g);
    }
  }

  /** The ranged men go forward and shoot; the mass stays on the halt line. */
  private openBarrage(g: BattleGroupSave): void {
    g.phase = 'barrage';
    for (const m of g.members) {
      if (!m.ranged) continue;
      const u = this.host.units.get(m.id)!;
      u.issueOrder({
        kind: OrderKind.ATTACK_MOVE,
        target: slotToWorld(g.target, g.fwd, { lateral: m.lateral, depth: 0 }),
      });
    }
  }

  /**
   * The line holds its ground and fires. Each man stands on his slot in a defensive stance (he shoots what
   * comes within range and does not chase); the rear ranks start half a reload behind the rank in front, so
   * the ranks fire in turn.
   */
  private openFire(g: BattleGroupSave): void {
    g.phase = 'fire';
    const depths = [...new Set(g.members.filter((m) => !m.wing).map((m) => Math.round(m.depth)))].sort((a, b) => a - b);
    for (const m of g.members) {
      if (m.wing) continue;
      const u = this.host.units.get(m.id)!;
      u.setCombatStance('defensivo');
      u.issueOrder({ kind: OrderKind.MOVE, target: slotToWorld(this.haltLine(g), g.fwd, m) });
      const rank = depths.indexOf(Math.round(m.depth));
      if (m.ranged) u.attackCooldown = (rank % 2) * u.stats.attackSpeed * 0.5;
    }
  }

  /** Every man presses the objective; with riders in the wave, the group stays on to land their shock (false: handed over). */
  private charge(g: BattleGroupSave): boolean {
    const wasBarrage = g.phase === 'barrage';
    for (const m of g.members) {
      const u = this.host.units.get(m.id)!;
      if (u.combatStance === 'defensivo') u.setCombatStance('agresivo');
      // A slinger already shooting keeps his order; one still marching joins the advance.
      if (m.ranged && wasBarrage && u.orderQueue.length > 0) continue;
      // The wing turns in on the objective's flank; the mass closes its files; the shooters keep theirs.
      const lateral = m.wing ? 0 : m.ranged ? m.lateral : m.lateral * CHARGE_LATERAL;
      u.issueOrder({ kind: OrderKind.ATTACK_MOVE, target: slotToWorld(g.target, g.fwd, { lateral, depth: 0 }) });
    }
    if (!this.hasRiders(g)) return false;
    g.phase = 'shock';
    g.elapsed = 0;
    return true;
  }

  /** A galloping rider who reaches an enemy strikes him once with the weight of the horse. */
  private strike(g: BattleGroupSave): void {
    for (const m of g.members) {
      if (!m.mounted || m.struck) continue;
      const u = this.host.units.get(m.id);
      if (!u || u.dead) continue;
      const foe = this.host
        .enemiesNear(u.pos.x, u.pos.z, u.radius + SHOCK_REACH + 1, g.owner)
        .find((e) => !e.dead && distance2D(u.pos.x, u.pos.z, e.pos.x, e.pos.z) <= u.radius + e.radius + SHOCK_REACH);
      if (!foe) continue;
      foe.takeDamage(u.stats.attack * SHOCK_BLOW, u.id);
      m.struck = true;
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
