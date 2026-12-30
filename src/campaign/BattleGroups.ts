import { OrderKind, UnitKind } from '../core/types';
import type { Unit } from '../entities/Unit';
import { distance2D } from '../util/math';
import { slotToWorld, type FormationSlot, type GroupTactic } from './waveFormation';

/** A wave man and his place in the formation. */
export interface BattleMember extends FormationSlot {
  id: number;
  ranged: boolean;
  /** A rider: the riders go first into a `flank` wing (and a squadron trots before its charge). */
  mounted?: boolean;
  /** One of the `flank` tactic's wing, who make the detour instead of halting with the front. */
  wing?: boolean;
}

/**
 * Phases of a formed wave. `wait`: it stands where it formed until its word comes or the enemy does. `march`: to the halt line (the wing to its flank point). `barrage`: the slingers
 * shoot while the mass holds. `fire`: the line holds its ground and fires by ranks (the `flank` front pins the
 * objective while the wing goes round). The charge ends the group.
 */
export type BattlePhase = 'wait' | 'march' | 'barrage' | 'fire';
const PHASES: readonly string[] = ['wait', 'march', 'barrage', 'fire'];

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

/**
 * A formed enemy wave, from its spawn until it breaks or dies (`MissionSave.waveBodies`): its morale outlives
 * the tactic's group, which hands its men to the AI at the charge.
 */
export interface WaveBodySave {
  owner: number;
  ids: number[];
  /** Men the wave started with. */
  start: number;
  /** Where it came from: a broken wave runs back here. */
  home: { x: number; z: number };
  /** Seconds since it broke; null while it still stands. */
  routedFor: number | null;
  /** Where a wave told to `press` keeps going: its idle men march on, and once rallied it comes back. */
  goal?: { x: number; z: number };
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
/** Enemies this near a waiting body (`CONTACT`), or this share of its men hurt, and it goes in without its word. */
const PROVOKED_BY = 8;
const PROVOKED_SHARE = 1 / 3;
/**
 * A firing line holds its ground until the enemy is this close (metres): it is being shot at by design, so
 * only an enemy at bayonet distance brings the charge forward.
 */
const CLOSE = 5;
/** The charge closes the files a little: the mass converges on the objective. */
const CHARGE_LATERAL = 0.6;
/**
 * Squadrons trot to the launch line at this share of their speed, and gallop from it: the gallop is what builds
 * a rider's charge (`Unit.chargeRun`).
 */
const TROT = 0.6;
/**
 * Morale (plan step 4): a formed wave that has lost this share of its men breaks. The survivors stop fighting
 * and run back the way they came; a column of the period did not fight to the last man once its ranks were gone.
 */
const ROUT_LOSS = 0.5;
/** A wave this small is a patrol, not a body with ranks to lose: it does not break. */
const ROUT_MIN = 4;
/** Seconds a broken wave runs before its officers rally it to hold its home. */
const RALLY = 25;
/** A pressing wave's man left without orders this far from the objective is sent on to it (metres). */
const AT_GOAL = 6;
/**
 * A pressing wave's man who reaches the objective and finds the army gone on looks for it this far (metres):
 * well past his own sight, or the wave would stand on the empty ground and its goal would never close.
 */
const SEEK = 45;

/** Seconds the wave holds its fire beat before it charges (none for a squadron's charge). */
function holdSeconds(t: GroupTactic): number {
  return 'seconds' in t ? t.seconds : 0;
}

/**
 * Formed enemy waves playing a period tactic (`GroupTactic`), and their morale. The march, the fire and the
 * charge are authored beats; at the charge the group dissolves and the AI's combat micro and the attack-move
 * carry the melee. A wave's morale is tracked from its spawn to the end: once it has lost half its men it
 * breaks and runs for home, where it rallies later to hold its ground.
 */
export class BattleGroups {
  private groups: BattleGroupSave[] = [];
  private bodies: WaveBodySave[] = [];
  private tickTimer = 0;

  constructor(private readonly host: BattleHost) {}

  get count(): number {
    return this.groups.length;
  }

  /** Whether the wave of unit `id` stands, has broken, or is not tracked (tests). */
  moraleOf(id: number): 'standing' | 'routed' | null {
    const body = this.bodies.find((b) => b.ids.includes(id));
    return body ? (body.routedFor === null ? 'standing' : 'routed') : null;
  }

  /** Track a formed enemy wave's morale from its spawn (`home`). */
  track(owner: number, ids: number[], home: { x: number; z: number }, goal?: { x: number; z: number }): void {
    if (ids.length < ROUT_MIN) return;
    this.bodies.push({
      owner,
      ids: [...ids],
      start: ids.length,
      home: { ...home },
      routedFor: null,
      ...(goal && { goal }),
    });
  }

  /**
   * Break these men by script: they run for `home` turning on no one, and rally there to hold it, as a wave
   * broken by its losses does. They leave any body they marched with.
   */
  routTo(owner: number, ids: number[], home: { x: number; z: number }): void {
    const alive = ids.map((id) => this.host.units.get(id)).filter((u): u is Unit => !!u && !u.dead && !u.yielded);
    if (alive.length === 0) return;
    const gone = new Set(alive.map((u) => u.id));
    for (const b of this.bodies) b.ids = b.ids.filter((id) => !gone.has(id));
    this.bodies = this.bodies.filter((b) => b.ids.length > 0);
    const body: WaveBodySave = { owner, ids: [...gone], start: gone.size, home: { ...home }, routedFor: null };
    this.rout(body, alive);
    this.bodies.push(body);
  }

  /** Phase of the group that holds unit `id` (tests and the bench). */
  phaseOf(id: number): BattlePhase | null {
    for (const g of this.groups) if (g.members.some((m) => m.id === id)) return g.phase;
    return null;
  }

  /**
   * Start a formed wave: every man marches to his slot on the halt line, `tactic.standoff` metres short of
   * `target`, at the pace of the slowest so the body arrives together. A `flank` wing marches to its flank
   * point instead; a `charge` squadron trots. One that `waits` stands where it formed until `advance`.
   */
  add(
    owner: number,
    target: { x: number; z: number },
    fwd: { x: number; z: number },
    tactic: GroupTactic,
    members: BattleMember[],
    waits = false,
  ): void {
    const group: BattleGroupSave = { owner, phase: 'wait', elapsed: 0, target, fwd, tactic, marchLimit: 0, members };
    if (tactic.kind === 'flank') this.pickWing(group, tactic.share);
    if (waits || this.setOut(group)) this.groups.push(group);
  }

  /** The word comes for the waiting body that unit `id` belongs to: it marches with its tactic. */
  release(id: number): void {
    const group = this.groups.find((g) => g.phase === 'wait' && g.members.some((m) => m.id === id));
    if (group) this.setOut(group);
  }

  /**
   * Call these men off the attack and send them to `to`: they leave their formed group and the pressing wave that
   * would send them back to it. A company called off together is still a body: standing, it counts its losses from
   * here; broken, it runs on and rallies at `to`. A man or two, such as a beaten captain, are no body to break. A
   * wave that does not press is only sent elsewhere.
   */
  callOff(ids: readonly number[], to: { x: number; z: number }): void {
    const gone = new Set(ids);
    for (const g of this.groups) g.members = g.members.filter((m) => !gone.has(m.id));
    this.groups = this.groups.filter((g) => g.members.length > 0);
    const called: WaveBodySave[] = [];
    for (const b of this.bodies) {
      if (!b.goal) continue;
      const men = b.ids.filter((id) => gone.has(id));
      if (men.length === 0) continue;
      b.ids = b.ids.filter((id) => !gone.has(id));
      if (men.length < ROUT_MIN) continue;
      const home = b.routedFor === null ? b.home : to;
      called.push({
        owner: b.owner,
        ids: men,
        start: men.length,
        home: { x: home.x, z: home.z },
        routedFor: b.routedFor,
      });
    }
    this.bodies = [...this.bodies.filter((b) => b.ids.length > 0), ...called];
  }

  /** March the body to its halt line; false when none of its men is left. */
  private setOut(group: BattleGroupSave): boolean {
    const { tactic, members } = group;
    group.phase = 'march';
    group.elapsed = 0;
    let slowest = Infinity;
    let farthest = 0;
    for (const m of members) {
      const u = this.host.units.get(m.id);
      if (!u) continue;
      slowest = Math.min(slowest, u.stats.speed);
      const goal = this.marchGoal(group, m);
      farthest = Math.max(farthest, distance2D(u.pos.x, u.pos.z, goal.x, goal.z));
    }
    if (!Number.isFinite(slowest)) return false;
    const pace = tactic.kind === 'charge' ? slowest * TROT : slowest;
    // Twice the time the slowest man needs at his pace, plus a margin for the paths around the works.
    group.marchLimit = (farthest / Math.max(0.1, pace)) * 2 + 10;
    for (const m of members) {
      const u = this.host.units.get(m.id);
      if (!u) continue;
      u.issueOrder({ kind: OrderKind.MOVE, target: this.marchGoal(group, m) });
      u.moveSpeedLimit = pace;
    }
    return true;
  }

  update(dt: number): void {
    if (this.groups.length === 0 && this.bodies.length === 0) return;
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
    this.bodies = this.bodies.filter((b) => this.morale(b, step));
  }

  /** One beat of a wave's morale; false when the wave is gone or has rallied. */
  private morale(b: WaveBodySave, step: number): boolean {
    const alive = b.ids.map((id) => this.host.units.get(id)).filter((u): u is Unit => !!u && !u.dead && !u.yielded);
    b.ids = alive.map((u) => u.id);
    if (alive.length === 0) return false;
    if (b.routedFor === null) {
      if (alive.length > b.start * (1 - ROUT_LOSS)) {
        this.press(b, alive);
        return true;
      }
      this.rout(b, alive);
      return true;
    }
    b.routedFor += step;
    if (b.routedFor < RALLY) return true;
    // Too few to form again: they stay beaten, out of the fight for good.
    if (b.goal && alive.length < ROUT_MIN) return false;
    if (b.goal) {
      // A pressing wave rallies to fight again, and breaks again once it has lost half of who is left.
      for (const u of alive) {
        u.routed = false;
        u.issueOrder({ kind: OrderKind.ATTACK_MOVE, target: { ...b.goal } });
      }
      b.start = alive.length;
      b.routedFor = null;
      return true;
    }
    // Rallied: the officers re-form the men at home and they hold it. A broken column of the period did not
    // go back into the same fight; left loose where they stood, the survivors would hunt the field one by one.
    for (const u of alive) {
      u.routed = false;
      u.setCombatStance('defensivo');
      u.issueOrder({ kind: OrderKind.MOVE, target: b.home });
    }
    return false;
  }

  /**
   * A man whose foe fell or slipped away has no orders left: with no AI to give them, he marches on to the
   * objective, and from there to the nearest fighting man still in reach.
   */
  private press(b: WaveBodySave, alive: Unit[]): void {
    // Men still under a tactic (waiting on the halt line, firing) answer to their group.
    if (!b.goal || this.groups.some((g) => g.members.some((m) => b.ids.includes(m.id)))) return;
    for (const u of alive) {
      if (u.orderQueue.length > 0) continue;
      const there = distance2D(u.pos.x, u.pos.z, b.goal.x, b.goal.z) <= AT_GOAL;
      const target = there ? this.nearestFighter(u, b.owner) : b.goal;
      if (target) u.issueOrder({ kind: OrderKind.ATTACK_MOVE, target: { x: target.x, z: target.z } });
    }
  }

  private nearestFighter(u: Unit, owner: number): { x: number; z: number } | null {
    let best: Unit | null = null;
    let bestD = Infinity;
    for (const e of this.host.enemiesNear(u.pos.x, u.pos.z, SEEK, owner)) {
      if (e.dead || e.kind === UnitKind.WORKER) continue;
      const d = distance2D(u.pos.x, u.pos.z, e.pos.x, e.pos.z);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best && best.pos;
  }

  /** The wave breaks: its men leave any formed group and run for home, turning on no one. */
  private rout(b: WaveBodySave, alive: Unit[]): void {
    b.routedFor = 0;
    const gone = new Set(b.ids);
    for (const g of this.groups) g.members = g.members.filter((m) => !gone.has(m.id));
    this.groups = this.groups.filter((g) => g.members.length > 0);
    for (const u of alive) {
      if (u.combatStance === 'defensivo') u.setCombatStance('agresivo');
      u.issueOrder({ kind: OrderKind.MOVE, target: b.home });
      u.routed = true;
    }
  }

  /** Play one beat of the group; false when it has handed its men over. */
  private advance(g: BattleGroupSave): boolean {
    const front = g.members.filter((m) => !m.wing);
    switch (g.phase) {
      case 'wait':
        // Attacked in earnest, a waiting body goes in without its word; a stray who strays near does not move it.
        return this.provoked(g) ? this.charge(g) : true;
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

  /** Whether a waiting body is under attack: a company upon it, or a third of its men struck. */
  private provoked(g: BattleGroupSave): boolean {
    const men = g.members.map((m) => this.host.units.get(m.id)!);
    if (men.filter((u) => u.hp < u.maxHp).length >= men.length * PROVOKED_SHARE) return true;
    const near = new Set<number>();
    for (const u of men)
      for (const e of this.host.enemiesNear(u.pos.x, u.pos.z, CONTACT, g.owner)) if (!e.dead) near.add(e.id);
    return near.size >= PROVOKED_BY;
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

  /**
   * Every man presses the objective and the group hands them to the AI (always false, for `advance`). The
   * riders gallop in at full pace, which lands their charging blow (`Unit.chargeRun`).
   */
  private charge(g: BattleGroupSave): false {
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
    return false;
  }

  toSave(): BattleGroupSave[] {
    return this.groups.map((g) => ({ ...g, members: g.members.map((m) => ({ ...m })) }));
  }

  /**
   * Restore saved groups; men who no longer exist drop out on the next tick. A group saved in the old `shock`
   * phase had already charged: its men are the AI's.
   */
  applySave(groups: BattleGroupSave[] | undefined): void {
    this.groups = (groups ?? [])
      .filter((g) => PHASES.includes(g.phase))
      .map((g) => ({ ...g, members: g.members.map((m) => ({ ...m })) }));
    this.tickTimer = 0;
  }

  bodiesToSave(): WaveBodySave[] {
    return this.bodies.map((b) => ({
      ...b,
      ids: [...b.ids],
      home: { ...b.home },
      ...(b.goal && { goal: { ...b.goal } }),
    }));
  }

  applyBodies(bodies: WaveBodySave[] | undefined): void {
    this.bodies = (bodies ?? []).map((b) => ({
      ...b,
      ids: [...b.ids],
      home: { ...b.home },
      ...(b.goal && { goal: { ...b.goal } }),
    }));
  }
}
