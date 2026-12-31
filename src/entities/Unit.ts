import { Vec3 } from '../sim/Vec3';
import {
  Era,
  UnitKind,
  Resources,
  ZERO_RESOURCES,
  Team,
  GameEvents,
  PlayerState,
  HistoricalPeriod,
  CombatStance,
  AlertReason,
  HarvestSource,
  ResourceKind,
} from '../core/types';
import {
  getUnitStats,
  projectileHasMuzzleFlash,
  shotOf,
  unitClassFor,
  UnitStats,
  DamageClass,
  UnitClass,
} from '../model/defs/units';
import type { BuildContext } from '../model/ProceduralModel';
import type { RigInstance } from '../rendering/RigInstance';
import type { UnitView } from '../rendering/UnitView';
import type { EntityView } from '../entities/EntityView';
import { allocId } from '../sim/ids';
import { Order, OrderKind, OrderTarget, GatherAnchor } from '../core/types';
import { angleDelta, angleTo, distance2D, clamp, facingRotation, lerp } from '../util/math';
import { tradeIncomeForDistance } from '../game/market';
import { commanderById } from '../model/defs/commanders';
import { HEARTENED_ATTACK } from '../model/defs/heroCalls';
import { withHeroMight } from '../model/defs/heroMight';
import { unitGenderFor, type PersonGender } from '../model/defs/people';
import type { UnitSave } from '../game/saveTypes';
import { fishingApproach, GOAL_PROXIMITY, type ApproachOptions } from '../game/Pathfinding';

/** Reach of a melee attack from the edge of the target footprint. */
export const MELEE_ATTACK_RANGE = 0.9;
/** Extra reach against a building so a blocked edge cell does not make it untouchable. */
const BUILDING_ATTACK_PAD = 0.5;

/** Structural view of a resource node, enough for gather retargeting. */
/** How far a builder looks for the next unfinished building of its owner. */
const BUILD_FOLLOWUP_RADIUS = 30;
/** How far a worker looks for a replacement when its resource node runs out (AoE-style). */
const GATHER_RETARGET_RADIUS = 24;
/** How far from a new store's edge its builder looks for the resource it was raised for. */
const STORE_WORK_REACH = 12;
/** How far a worker walks back to its old trade by itself. Beyond it (the army's march, another camp) it works where it is. */
const JOB_RETURN_REACH = 70;
/** The most nodes a worker looking for a new one tries for a route: each try is a search. */
const NODE_CHOICES = 12;
/** Seconds a player's worker stands with no order before it goes back to work by itself. */
const IDLE_WAIT = 5;
/** Enemies this close to a worker, to the work it would go to or to the way there keep it where it is. */
const JOB_DANGER_REACH = 30;
/** Food gathered in the wild on land: when one kind runs out, the other will do. */
const WILD_FOOD: ReadonlySet<string> = new Set(['berry', 'hunt']);

interface GatherNodeRef {
  id: number;
  pos: { x: number; z: number };
  resource: keyof Resources;
  /** Node kind (fishing, berry, tree...), so a depleted node is replaced by one of the same kind. */
  kind?: string;
  amount?: number;
  dead?: boolean;
  depleted?: boolean;
  /** Pathfinding footprint when it is larger than a standard resource. */
  navRadius?: number;
  farm?: { radius?: number };
}

/** Context that Game provides to units (avoids circular dependencies). */
export interface UnitContext {
  getHeight(x: number, z: number): number;
  findPath(sx: number, sz: number, tx: number, tz: number, owner?: number): { x: number; z: number }[];
  /** Path to a stand point within `standRadius` of a blocked target (resource/farm). */
  findApproachPath(
    sx: number,
    sz: number,
    tx: number,
    tz: number,
    standRadius: number,
    owner?: number,
    opts?: ApproachOptions,
  ): { x: number; z: number }[];
  /** Cheap reachability test using the same stand-point criteria as `findApproachPath`. */
  reachableToNode(
    sx: number,
    sz: number,
    tx: number,
    tz: number,
    standRadius: number,
    owner?: number,
    opts?: ApproachOptions,
  ): boolean;
  /** Terrain navigability (water/steep/obstacles); guards the pathless fallback. */
  isWalkable(x: number, z: number, owner?: number): boolean;
  /** Whether the straight segment stays on walkable cells (the path smoother's own test). */
  segmentWalkable?(ax: number, az: number, bx: number, bz: number, owner?: number): boolean;
  /** Terrain-only water test (ignores obstacles and gates), for clamping orders off the sea. */
  isWater(x: number, z: number): boolean;
  /** Speed multiplier on the authored mission roads (caravans move goods faster on the network). */
  roadSpeedAt?(x: number, z: number): number;
  /** Share of its pace a horse keeps there: a flooded plain holds it. */
  mireAt?(x: number, z: number): number;
  /**
   * Nearest walkable point used to resolve a unit embedded in a solid footprint. Passing the
   * unit's `fromX`/`fromZ` restricts the search to its reachable pathfinding component; a blocked
   * or missing origin (`0`) falls back to the whole map.
   */
  nearestWalkable(x: number, z: number, fromX?: number, fromZ?: number): { x: number; z: number } | null;
  unitsNear(x: number, z: number, radius: number): Unit[];
  enemiesNear(x: number, z: number, radius: number, owner: number): Unit[];
  /** Whether the mission is lost with this character. */
  mustLive?(tag: string): boolean;
  entitiesById: Map<number, any>;
  resourceNodes: Map<number, any>;
  buildings: Map<number, any>;
  resolveDamage(attackerId: number, targetId: number, damage: number, fromEntity: any, damageType: DamageClass): void;
  spawnProjectile(opts: {
    from: { x: number; y: number; z: number };
    target: { x: number; y: number; z: number };
    speed: number;
    damage: number;
    kind: string;
    owner: number;
    /** Who fired it, so that whoever it hits knows whom to answer; a tower has nobody to go after. */
    shooterId?: number;
    area?: number;
    arc?: number;
    trail?: string;
    targetId?: number;
    damageType?: DamageClass;
    attackerKind?: UnitKind;
    bonusVs?: Partial<Record<UnitClass, number>>;
  }): void;
  particles: any;
  players: PlayerState[];
  getPlayer(playerId: number): PlayerState;
  event<K extends keyof GameEvents>(name: K, payload: GameEvents[K]): void;
  gather(nodeId: number, unitId: number, amount: number, resource: string): void;
  /** A shot left this man's weapon (missions that count their cartridges). */
  fired?(unit: Unit): void;
  /** Monotonic harvest ledger by node kind (missions count e.g. only fished food). */
  recordHarvest(owner: number, kind: HarvestSource, amount: number): void;
  tradeIncome(owner: number, amount: number, x: number, z: number, origin?: { x: number; z: number }): void;
  /**
   * A merchant's barter with a heritage partner (Caral → Lurihuasi): how much surplus one trip carries (0 when
   * the partner takes nothing), and the goods it gives back for `amount` of `resource` (null: no deal).
   */
  barterOffer?(owner: number, heritageId: string): { resource: keyof Resources; amount: number } | null;
  barterAt?(owner: number, heritageId: string, resource: keyof Resources, amount: number): Partial<Resources> | null;
  /** Add (or, negative, take) goods to a player's stock: a merchant loading or unloading at the store. */
  adjustStock?(owner: number, delta: Partial<Resources>): void;
  /** Sow a depleted chacra again for its cost; false when the player turned that off or cannot pay. */
  replantFarm?(buildingId: number, owner: number): boolean;
  /** Seconds a mission task on this ground (a work turn, a delivery) keeps an idle worker standing; 0 for none. */
  taskWait?(unit: Unit): number;
  /** Put a worker that found nothing of its own trade to the scarcest resource near it. */
  employ?(unitId: number): void;
  worldSize: number;
  /** The match's historical period (for the chronology guard on training). */
  period: HistoricalPeriod;
  unitSpawn(buildingId: number, unit: any, rally: OrderTarget, hasRally: boolean): boolean;
  techComplete(playerId: number, techId: string): void;
}

const MOVE_STOP_DIST = 0.6;
/** How close to the trading partner's point a merchant has to come to barter. */
const BARTER_REACH = 12;
/** Distance from a resource node at which a worker can harvest it. */
export const HARVEST_RANGE = 2.8;
/** Stand point inside a walkable cell: close enough that the final 0.6 stop still harvests. */
export const HARVEST_STAND_RANGE = HARVEST_RANGE - MOVE_STOP_DIST;

/** Reach at which a worker can use a node, widened when its visible footprint needs a bigger obstacle. */
export function gatherRangeFor(node: Pick<GatherNodeRef, 'farm' | 'navRadius'>): number {
  if (node.farm) return (node.farm.radius ?? 1.5) + 1.4;
  return Math.max(HARVEST_RANGE, (node.navRadius ?? 0) + 1.0);
}

/** Walkable stand radius outside the node footprint; farms keep their old edge margin. */
export function gatherStandRangeFor(node: Pick<GatherNodeRef, 'farm' | 'navRadius'>): number {
  return Math.max(node.farm ? 0.5 : HARVEST_STAND_RANGE, gatherRangeFor(node) - MOVE_STOP_DIST);
}

/** Approach rules for a resource node: fishing crosses water; a large outcrop owns its footprint. */
export function gatherApproachFor(
  node: Pick<GatherNodeRef, 'kind' | 'navRadius'>,
  slot?: number,
  allowWater = false,
): ApproachOptions | undefined {
  const fishing = allowWater && node.kind === 'fishing' ? fishingApproach({ slot }) : undefined;
  if ((node.navRadius ?? 0) <= 1.1) return fishing;
  return { ...fishing, footprintRadius: node.navRadius };
}
/** Fishers a checked bank must fit, and the cap a group order assigns to one bank (issue 378). */
export const FISHERS_PER_GROUND = 4;
/** Distance at which a plain move/attack-move order counts as arrived. */
const MOVE_ARRIVAL_DIST = 1.2;
/** Personal space of a soldier on foot: two units closer than this push apart while they move. */
const SEPARATION = 1.4;
/**
 * Share of a pair's spacing that positional separation keeps once units stop or fight. A melee ring is
 * tighter than the marching spacing, so the full spacing cannot be enforced around a target.
 */
const SEPARATION_RELAX = 0.8;
/**
 * Share of the spacing an idle foot soldier keeps out of combat: 0.98 m. It only opens units that ended a
 * move on the same point. It must stay under the 1.0 m of a packed line (the m6b hold at Quipaipan stands
 * that way between waves, with no enemy near), or the idle pass would open the line. At 0.6 (0.84 m) the
 * men drawn at `CHARACTER_SCALE` touched and a company at rest read as one mass of helmets.
 */
export const SEPARATION_IDLE_FOOT = 0.7;
/** Share of the spacing idle workers keep: 1.19 m, clear of the 0.84 m at which their bodies touched. */
const SEPARATION_IDLE_WORKER = 0.85;
/** Workers walking the same way keep 1.05 m: enough to read as people in file, not one body with many legs. */
const SEPARATION_WALK_WORKER = 0.75;
/** Workers open to their full 1.4 m round what they harvest or build, while the ring has room. */
const SEPARATION_WORK = 1;
/** Correction per tick for workers (1.2 m a second): they drift apart instead of being shoved. */
const WORKER_PUSH = 0.02;
/** Margin kept inside the reach of a building site, so opening the ring never puts a builder out of it. */
const BUILD_RING_MARGIN = 0.1;
/** The same round a resource, deeper: a woodcutter pushed out to the full reach would chop the air. */
const GATHER_RING_MARGIN = 0.5;
/**
 * No idle opening with an enemy this close: a line packed between waves is the battle's shape, and opening
 * it (even to one body) lost the m6b hold at Quipaipan and let the Tambotoco wave reach the workers.
 */
const IDLE_SEPARATION_ENEMY_RADIUS = 20;
/**
 * Share of the spacing two enemy riders keep in a melee: under the 0.9 m reach plus the target's body, so
 * they still strike, but the horses no longer run through each other.
 */
const SEPARATION_ENEMY_MOUNTED = 0.5;
/** Largest positional correction per tick, so a crowded melee settles instead of snapping. */
const SEPARATION_PUSH = 0.14;
/**
 * Personal space by body: a horse is ~2.4 m nose to tail and a gun carriage or a tank ~2 m, so with the foot
 * soldier's 1.4 m a squadron marched and charged with the horses run through each other.
 */
export function unitSpacing(kind: UnitKind): number {
  const unitClass = unitClassFor(kind);
  if (unitClass === 'cavalry') return 2.4;
  if (unitClass === 'siege') return 2.0;
  return SEPARATION;
}
/** Look-ahead (world units) validated before a pathless direct approach. */
const DIRECT_LOOKAHEAD = 3;
/** Seconds without a route before a stuck move/combat order gives up. */
const NO_ROUTE_GIVEUP = 1.5;
/** Gather orders get a longer grace: a blocked stand point can free up as other workers leave. */
const NO_ROUTE_GIVEUP_ECONOMY = 4.5;
/** Consecutive failed re-routes before a stuck economy order is dropped. */
const STUCK_GIVEUP_RETRIES = 3;
/** Seconds a failed fishing bank is avoided when the worker is ordered back to it (issue 378). */
const FAILED_GATHER_MEMORY = 20;
/** Seconds with a full load and no dropsite before warning the player. */
const NO_DROPSITE_GIVEUP = 2.5;
/** A move whose target sits on an obstacle counts as arrived once the unit is this close to it (m). */
const BLOCKED_GOAL_ARRIVAL_DIST = 12;
/** Minimum defensive leash around the stance origin. */
const LEASH_MIN_RADIUS = 6;
/**
 * The charge (plan step 4): a rider who has galloped this far (metres) at three quarters of his pace or more
 * lands his first blow with the weight of the horse behind it.
 */
const CHARGE_RUN = 8;
/** The charging blow, as a multiple of the rider's attack. */
const CHARGE_BLOW = 1.5;
/** Share of his top speed a rider must keep for the run to count; below a third he has reined in. */
const CHARGE_PACE = 0.75;
const CHARGE_STALL = 0.33;
/** How near an armed friend has to be for a leader to leave the running out to them. */
const ESCORT_RADIUS = 14;
/** Distance from the leash origin at which a defensive unit stops returning. */
const LEASH_RETURN_DIST = 1.5;
/**
 * A ranged unit fires at up to this much past its nominal reach. Acquisition uses the same slack, so a
 * defender never watches a shooter park just outside the radius it uses to look for enemies.
 */
const ATTACK_STOP_SLACK = 1.15;
/**
 * `untouchable`: no one strikes him, and he strikes no one (a lord on his litter). `captive`: beaten, he is taken alive.
 * `wounded`: beaten, he is out of the fight but still walks, until a rest heals him: someone the story needs later.
 */
export type UnitFate = 'mortal' | 'untouchable' | 'captive' | 'wounded';
/** Health a captain is taken alive with. */
const CAPTIVE_HP = 1;

/** Extra reach on top of the firing envelope, so an attacker parked at the edge is still acquired. */
const ACQUIRE_MARGIN = 4;
/** A unit answers the attacker that just hit it from further out, then returns to its post. */
const RETALIATION_RADIUS = 6;
/** Seconds a unit keeps its attacker in mind when it has no other order. */
const RETALIATION_MEMORY = 6;
/** How near a comrade has to stand to answer a blow on this unit as if it were on them. */
const HELP_RADIUS = 8;
/** Re-path cadence while walking back to the defensive anchor. */
const LEASH_REPATH = 0.6;
/** Extra build reach so large buildings remain constructible from their approach cell. */
const BUILD_REACH_PAD = 3;

/** Economy orders a worker may abandon when it cannot make progress. */
const isEconomyOrder = (kind: OrderKind): boolean => kind === OrderKind.GATHER || kind === OrderKind.BUILD;

/** Color of the worker's load bundle according to the carried resource. */
export class Unit {
  id: number;
  owner: number;
  kind: UnitKind;
  era: Era;
  stats: UnitStats;
  pos = new Vec3();
  vel = new Vec3();
  yaw = 0;
  targetYaw = 0;
  view: EntityView | null = null;
  unitView: UnitView | null = null;
  hp: number;
  maxHp: number;
  dead = false;
  selected = false;
  radius = 0.42;
  /** Personal space kept from other units while moving (`unitSpacing`). */
  spacing = SEPARATION;
  /** Mission tag (for objectives/triggers). */
  tag?: string;

  /** A caravan that waits with nothing to carry (`CityProvinces`): drawn without its bales. */
  unladen = false;

  orderQueue: Order[] = [];
  private path: { x: number; z: number }[] = [];
  private pathIdx = 0;
  private repathTimer = 0;
  /** Seconds spent with a live order but no route and no clear direct step. */
  private noRouteTimer = 0;
  private noDropsiteTimer = 0;
  /** One block alert per order; reset when the order changes. */
  private blockedNotified = false;
  /** One-shot fallback: the regular path/direct approach could not reach a node. */
  private approachTried = false;
  private attackApproachTried = false;
  private buildApproachTried = false;
  /** Last fishing bank that could not be reached, and the simulation time to avoid it until. */
  private failedGatherNodeId: number | null = null;
  private failedGatherUntil = 0;
  /** Simulation time of the order currently executing (for the failed-bank grace window). */
  private orderTime = 0;

  targetEntityId: number | null = null;
  attackCooldown = 0;
  /** Presentation-only hit reaction timer; set by damage, never read by the simulation. */
  hitReact = 0;
  /** Presentation only: idle inside an active work turn (Caral's platform fill), so it plays the build clip. */
  siteWork = false;
  /** Presentation only: the tool that work turn is done with, or null for bare hands. */
  siteTool: 'pick' | 'axe' | null = null;
  gatherCarry: Resources = { ...ZERO_RESOURCES };
  /**
   * The carried load by node kind (fishing bank, tree…), recorded into the harvest ledger only when it is
   * delivered, so a «fish N food» goal moves with the stockpile and not ahead of it.
   */
  harvestCarry: Partial<Record<HarvestSource, number>> = {};
  carryCapacity = 10;
  private gatherTimer = 0;
  private currentResource: keyof Resources | null = null;
  walkCycle = 0;
  private footstepTimer = 0;
  /** Set by `directStep` for this tick: integrate the direct approach in `updateMovement`. */
  private directApproach = false;
  convertProgress = 0;
  garrisonedIn: number | null = null;
  isConstructing: number | null = null;
  rallyPoint: OrderTarget | null = null;
  combatStance: CombatStance = 'agresivo';
  /** Anchor a defensive unit returns to after a short pursuit. */
  leashOrigin: { x: number; z: number } | null = null;
  /** Last unit that damaged this one; a defensive unit returns fire even from outside its leash. */
  private retaliationId: number | null = null;
  private retaliationTimer = 0;
  /** The blow it answers fell on a comrade: it may stand further from the attacker than the one hit. */
  private helping = false;
  /** Share of the speed kept while carrying a load (mission pacing). */
  loadedPace = 1;
  /** Covers ground faster than a walk, so its view plays the longer brisk stride. */
  walksBriskly = false;
  /** Group move speed cap (the slowest member), cleared by any non-move order. */
  moveSpeedLimit: number | null = null;
  /** Metres a rider has galloped without striking (`CHARGE_RUN`); 0 for everyone else. */
  chargeRun = 0;
  /** A man of a broken wave running for the rear (`BattleGroups`): he does not turn to fight. */
  routed = false;
  /** What a fight can do to this character: a mission decides it from the tag, so it is not saved. */
  fate: UnitFate = 'mortal';
  /** Someone who only looks on (`MissionDef.bystanders`): takes no orders, no blows and no part until they join. */
  bystander = false;
  /** Out of the enemy's sight in a prepared ambush (`MissionDef.covers`); worked out again on every mission tick. */
  hidden = false;
  buildEfficiency = 1;
  gatherMultiplier = 1;
  attackMultiplier = 1;
  armorMultiplier = 1;
  /** Seconds left of the heart a commander's call gave (`callMen`). */
  heartened = 0;
  /** Seconds until this commander can call again. */
  callCooldown = 0;

  /** Rigged presentation lives in UnitView. */

  constructor(kind: UnitKind, owner: number, era: Era, _ctx: BuildContext, id?: number) {
    this.id = id ?? allocId();
    this.kind = kind;
    this.owner = owner;
    this.era = era;
    // Deterministic spawn facing: no Math.random here, so saves/replays and
    // AI-vs-AI runs keep the same yaw. The golden angle gives visual variety.
    this.yaw = (this.id * 2.399963229728653) % (Math.PI * 2);
    this.targetYaw = this.yaw;
    this.stats = getUnitStats(kind, era);
    this.hp = this.maxHp = this.stats.hp;
    this.radius = this.stats.range === 0 ? 0.45 : 0.5;
    if (kind === UnitKind.TANK) this.radius = 0.9;
    if (kind === UnitKind.ARTILLERY || kind === UnitKind.MORTAR || kind === UnitKind.NUCLEAR) this.radius = 0.8;
    this.spacing = unitSpacing(kind);
  }

  removeFromScene(): void {
    this.unitView?.dispose();
    this.unitView = null;
    this.view = null;
  }

  get rig(): RigInstance | null {
    return this.unitView?.rig ?? null;
  }

  /**
   * Presentation gender. A named commander's declared gender wins, so the eight Ayar keep their real
   * bodies and garments instead of the unit-id split; everyone else keeps the deterministic split (the
   * colonial missionary is always a man, `unitGenderFor`).
   */
  get gender(): PersonGender {
    return commanderById(this.tag)?.gender ?? unitGenderFor(this.kind, this.era, this.id, this.tag);
  }

  /** Presentation hooks used by UnitView. */
  isWorkingNow(): boolean {
    return this.isWorking();
  }

  /** Walking speed right now: a load slows the unit where the mission says so. */
  private pacedSpeed(): number {
    return this.stats.speed * (this.carryCountNow() > 0 ? this.loadedPace : 1);
  }

  carryCountNow(): number {
    const load = this.barterLoad();
    if (load) return Object.values(load).reduce((sum, v) => sum + (v ?? 0), 0);
    return this.carryCount();
  }

  carriedResource(): keyof Resources {
    const load = this.barterLoad();
    if (load) return (Object.keys(load)[0] as keyof Resources | undefined) ?? 'food';
    return this.currentResource ?? this.dominantResource();
  }

  /** The bundle a merchant carries on its barter trip, if any (shown with the worker's carry pose). */
  private barterLoad(): Partial<Resources> | null {
    const order = this.orderQueue[0];
    if (order?.kind !== OrderKind.BARTER || !order.barter) return null;
    return Object.values(order.barter.load).some((v) => (v ?? 0) > 0) ? order.barter.load : null;
  }

  private dominantResource(): keyof Resources {
    if (this.gatherCarry.food > 0) return 'food';
    if (this.gatherCarry.wood > 0) return 'wood';
    if (this.gatherCarry.silver > 0) return 'silver';
    return 'stone';
  }

  isAttackingTarget(): boolean {
    return this.attackingTarget;
  }

  aimYawAt(x: number, z: number): number {
    const targetYaw = angleTo(this.pos.x, this.pos.z, x, z);
    return angleDelta(facingRotation(this.yaw), facingRotation(targetYaw));
  }

  private attackingTarget = false;
  private stuckTimer = 0;
  private lastStuckX = 0;
  private lastStuckZ = 0;
  /** Consecutive re-routes while stuck; a worker yields its order past the limit. */
  private stuckRetries = 0;

  get team(): Team {
    return this.ctx?.players.find((p) => p.id === this.owner)?.team ?? 0;
  }

  ctx!: UnitContext;

  setContext(ctx: UnitContext): void {
    this.ctx = ctx;
  }

  get posX(): number {
    return this.pos.x;
  }
  get posZ(): number {
    return this.pos.z;
  }

  /** Bring the position onto the terrain. */
  snapToGround(): void {
    this.pos.y = this.ctx.getHeight(this.pos.x, this.pos.z);
    this.view?.setPosition(this.pos.x, this.pos.y, this.pos.z);
  }

  /**
   * True when the straight segment from the unit toward (tx, tz), up to
   * `DIRECT_LOOKAHEAD` and stopping `stopRange` short of the target, stays on
   * walkable ground. `stopRange` is the attack/harvest range, so sampling never
   * runs into the target's own blocked cell (a building/resource node). Guards the
   * pathless fallback so a unit never crosses terrain the pathfinder blocks.
   */
  private directAheadClear(tx: number, tz: number, stopRange = 0): boolean {
    const dx = tx - this.pos.x;
    const dz = tz - this.pos.z;
    const dist = Math.hypot(dx, dz);
    const reach = dist - stopRange;
    if (reach <= 0.01) return true;
    const look = Math.min(reach, DIRECT_LOOKAHEAD);
    const steps = Math.max(1, Math.ceil(look / 0.5));
    for (let i = 1; i <= steps; i++) {
      const s = (look * i) / steps;
      if (!this.ctx.isWalkable(this.pos.x + (dx / dist) * s, this.pos.z + (dz / dist) * s, this.owner)) return false;
    }
    return true;
  }

  /** Nearest walkable point to (x, z) inside this unit's reachable component. */
  private nearestReachable(x: number, z: number): { x: number; z: number } | null {
    return this.ctx.nearestWalkable(x, z, this.pos.x, this.pos.z);
  }

  /**
   * Goal of a move order onto ground nobody can stand on: the sea (it ends on the shore) or the middle of a
   * monument (it ends at its foot). It moves to the nearest walkable ground the unit can reach. A goal just
   * inside a small obstacle keeps its point: the pathfinder already accepts any cell within `GOAL_PROXIMITY`.
   */
  private resolveMoveGoal(target: OrderTarget): OrderTarget {
    if (this.ctx.isWalkable(target.x, target.z, this.owner)) return target;
    const near = this.nearestReachable(target.x, target.z);
    if (!near) return target;
    const deep = distance2D(near.x, near.z, target.x, target.z) > GOAL_PROXIMITY;
    return deep || this.ctx.isWater(target.x, target.z) ? near : target;
  }

  /** Warn the player once per order that it cannot make progress. */
  private notifyBlocked(reason: AlertReason): void {
    if (this.owner !== 0 || this.dead || this.blockedNotified) return;
    this.blockedNotified = true;
    const order = this.orderQueue[0];
    const worker = this.kind === UnitKind.WORKER;
    const subject = worker ? 'Un obrero' : 'Una unidad';
    let text: string;
    if (reason === 'stuck') {
      text = `${subject} no puede avanzar`;
    } else if (reason === 'no-dropsite') {
      text = `${subject} no tiene dónde entregar la carga`;
    } else if (order?.kind === OrderKind.GATHER && order.entityId !== undefined) {
      const node = this.ctx.resourceNodes.get(order.entityId);
      const resource: Record<string, string> = {
        food: 'los alimentos',
        wood: 'la madera',
        silver: 'la plata',
        stone: 'la piedra',
      };
      text = `${subject} no encuentra camino a ${resource[node?.resource] ?? 'ese recurso'}`;
    } else if (order?.kind === OrderKind.BUILD) {
      text = `${subject} no encuentra camino a la obra`;
    } else {
      text = `${subject} no encuentra camino a su destino`;
    }
    this.ctx.event('alert', {
      icon: '⚠️',
      text,
      x: this.pos.x,
      z: this.pos.z,
      warn: true,
      unitId: this.id,
      reason,
      order: order?.kind,
    });
  }

  /** Compatibility wrapper for the original no-route call sites. */
  private notifyNoRoute(): void {
    this.notifyBlocked('no-route');
  }

  /**
   * Head straight for (tx, tz) when the ground ahead is walkable (or the unit is
   * escaping a blocked cell). Returns false when the direct approach is blocked, so
   * the caller can re-path and, after a grace, warn. Movement integration (and the
   * blocked-cell collision) is left to `updateMovement`.
   */
  private directStep(tx: number, tz: number, stopRange = 0): boolean {
    if (!this.ctx.isWalkable(this.pos.x, this.pos.z, this.owner)) {
      const exit = this.ctx.nearestWalkable(this.pos.x, this.pos.z);
      if (!exit) return false;
      tx = exit.x;
      tz = exit.z;
    } else if (!this.directAheadClear(tx, tz, stopRange)) {
      return false;
    }
    this.noRouteTimer = 0;
    this.targetYaw = angleTo(this.pos.x, this.pos.z, tx, tz);
    const spd = this.stats.speed;
    this.vel.x = Math.cos(this.targetYaw) * spd;
    this.vel.z = Math.sin(this.targetYaw) * spd;
    this.directApproach = true;
    return true;
  }

  /**
   * True when moving from the current position to (tx, tz) never samples a
   * blocked cell. Escape is allowed when the unit already stands on a blocked
   * cell (e.g. an obstacle was placed under it), otherwise the segment is
   * sampled at ~0.5-unit intervals so a thin barrier cannot be tunnelled.
   */
  private stepAllowed(tx: number, tz: number): boolean {
    // A unit embedded in a solid footprint may only move toward the nearest
    // walkable cell; normal movement never enters a blocked cell below.
    if (!this.ctx.isWalkable(this.pos.x, this.pos.z, this.owner)) {
      const exit = this.ctx.nearestWalkable(this.pos.x, this.pos.z);
      if (!exit) return false;
      const before = Math.hypot(exit.x - this.pos.x, exit.z - this.pos.z);
      const after = Math.hypot(exit.x - tx, exit.z - tz);
      return after < before - 1e-4;
    }
    // Check the destination before the tiny-step shortcut: a stopped unit can accumulate millimetres
    // per tick and creep across a cell boundary into a blocked cell.
    if (!this.ctx.isWalkable(tx, tz, this.owner)) return false;
    const dx = tx - this.pos.x;
    const dz = tz - this.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 1e-4) return true;
    const steps = Math.max(1, Math.ceil(dist / 0.5));
    for (let i = 1; i <= steps; i++) {
      const s = (dist * i) / steps;
      if (!this.ctx.isWalkable(this.pos.x + (dx / dist) * s, this.pos.z + (dz / dist) * s, this.owner)) return false;
    }
    return true;
  }

  /**
   * A building just raised over a unit walks it out to the nearest open ground, with or without an order: the
   * route it had, or its own push from the others, can point through the walls and would leave it inside.
   */
  private leaveFootprint(dt: number, walking: boolean): void {
    if (this.ctx.isWalkable(this.pos.x, this.pos.z, this.owner)) return;
    const exit = this.ctx.nearestWalkable(this.pos.x, this.pos.z);
    if (!exit) return;
    this.targetYaw = angleTo(this.pos.x, this.pos.z, exit.x, exit.z);
    this.vel.x = Math.cos(this.targetYaw) * this.stats.speed;
    this.vel.z = Math.sin(this.targetYaw) * this.stats.speed;
    if (!walking) this.walkCycle += dt * this.stats.speed;
  }

  /** Integrate `vel` without ever entering blocked terrain (slides along walls). */
  private integrateSafely(dt: number): void {
    const size = this.ctx.worldSize;
    const nx = clamp(this.pos.x + this.vel.x * dt, 2, size - 2);
    const nz = clamp(this.pos.z + this.vel.z * dt, 2, size - 2);
    if (this.stepAllowed(nx, nz)) {
      this.pos.x = nx;
      this.pos.z = nz;
    } else if (this.stepAllowed(nx, this.pos.z)) {
      this.pos.x = nx;
      this.vel.z = 0;
    } else if (this.stepAllowed(this.pos.x, nz)) {
      this.pos.z = nz;
      this.vel.x = 0;
    } else {
      this.vel.x = 0;
      this.vel.z = 0;
    }
    this.pos.y = this.ctx.getHeight(this.pos.x, this.pos.z) + 0.05;
  }

  clearOrders(): void {
    this.orderQueue.length = 0;
    this.path.length = 0;
    this.targetEntityId = null;
    this.currentResource = null;
    this.lastGather = null;
    this.convertProgress = 0;
    this.attackingTarget = false;
    this.moveSpeedLimit = null;
    this.noDropsiteTimer = 0;
    this.blockedNotified = false;
    this.resetApproachState();
    this.clearRetaliation();
    if (this.combatStance === 'defensivo') this.leashOrigin = { x: this.pos.x, z: this.pos.z };
  }

  /** One-shot fallbacks belong to a single order attempt, never to the next trip. */
  private resetApproachState(): void {
    this.noRouteTimer = 0;
    this.directApproach = false;
    this.approachTried = false;
    this.attackApproachTried = false;
    this.buildApproachTried = false;
  }

  issueOrder(order: Order, clear = true): void {
    // No one may strike a bystander, so a bystander strikes no one, whoever gives the order.
    if (this.bystander && order.kind === OrderKind.ATTACK) return;
    if (this.bystander && order.kind === OrderKind.ATTACK_MOVE) order = { ...order, kind: OrderKind.MOVE };
    this.waits = false;
    this.idleFor = 0;
    // Every unit owns its order: `startOrder` resolves a move goal in the unit's own reachable
    // component, while a command (and its recorded replay) is shared by the whole selection.
    const owned: Order = {
      ...order,
      target: order.target ? { ...order.target } : undefined,
      origin: order.origin ? { ...order.origin } : undefined,
      // The trip's stage and load change as the merchant walks: never share them with the recorded command.
      barter: order.barter ? { ...order.barter, load: { ...order.barter.load } } : undefined,
    };
    if (clear) {
      // A build keeps the gather anchor so the worker can resume work afterwards (issue 381).
      const anchor = order.kind === OrderKind.BUILD ? this.lastGather : null;
      this.clearOrders();
      this.lastGather = anchor;
      this.orderQueue.push(owned);
    } else {
      this.orderQueue.push(owned);
    }
    this.startOrder();
  }

  private startOrder(): void {
    const order = this.orderQueue[0];
    if (!order) return;
    this.stuckRetries = 0;
    this.blockedNotified = false;
    this.noDropsiteTimer = 0;
    this.resetApproachState();
    this.moveSpeedLimit = null;
    this.rememberGatherOrder(order);
    switch (order.kind) {
      case OrderKind.MOVE: {
        const goal = this.resolveMoveGoal(order.target!);
        order.target = goal;
        if (this.combatStance === 'defensivo') this.leashOrigin = { ...goal };
        this.setPath(goal.x, goal.z);
        break;
      }
      case OrderKind.ATTACK_MOVE: {
        const goal = this.resolveMoveGoal(order.target!);
        order.target = goal;
        // An attack-move is an advance, not a post: keep the old leash from cancelling the fight next
        // to the squad. The unit sets a new anchor when the march is done.
        if (this.combatStance === 'defensivo') this.leashOrigin = null;
        this.setPath(goal.x, goal.z);
        break;
      }
      case OrderKind.GATHER:
        if (order.entityId !== undefined) this.setPathToEntity(order.entityId);
        break;
      case OrderKind.BUILD:
        if (order.entityId !== undefined) this.setPathToEntity(order.entityId);
        break;
      case OrderKind.PATROL: {
        order.origin = { x: this.pos.x, z: this.pos.z };
        const goal = this.resolveMoveGoal(order.target!);
        order.target = goal;
        this.setPath(goal.x, goal.z);
        break;
      }
      case OrderKind.ATTACK:
        this.targetEntityId = order.entityId ?? null;
        break;
      case OrderKind.CONVERT:
        this.targetEntityId = order.entityId ?? null;
        this.convertProgress = 0;
        break;
      case OrderKind.GARRISON:
        if (order.entityId !== undefined) this.setPathToEntity(order.entityId);
        break;
      case OrderKind.DELIVER:
        if (order.entityId !== undefined) this.setPathToEntity(order.entityId);
        break;
      case OrderKind.TRADE:
        if (order.entityId !== undefined) this.setPathToEntity(order.entityId);
        break;
      case OrderKind.BARTER:
        this.path = [];
        this.repathTimer = 0;
        break;
    }
  }

  /**
   * Tie retargeting and the fisher's net to the order being started, never to the previous task: a
   * worker ordered from fishing to wood must not fall back to the old fishing ground when its tree
   * turns out to be gone.
   */
  private rememberGatherOrder(order: Order): void {
    if (order.kind === OrderKind.GATHER && order.entityId !== undefined) {
      const node = this.ctx.resourceNodes.get(order.entityId) as GatherNodeRef | undefined;
      // It ran out while the load was on its way: the place is what finds the next bank.
      if (!node && this.lastGather?.id === order.entityId) return;
      this.rememberGatherNode(node);
      if (!node) this.rememberJob(order.entityId);
      return;
    }
    if (order.kind !== OrderKind.BUILD) this.lastGather = null;
  }

  /** Single writer for the retarget anchor, shared by the order start and the arrival at the node. */
  private rememberGatherNode(node: GatherNodeRef | undefined | null): void {
    this.lastGather = node?.kind ? { id: node.id, kind: node.kind, x: node.pos.x, z: node.pos.z } : null;
    if (this.lastGather) this.lastJob = { ...this.lastGather };
  }

  /** Remember a chacra as this worker's trade (nodes go through `rememberGatherNode`). */
  private rememberJob(farmId: number): void {
    const farm = this.ctx.buildings.get(farmId);
    if (farm?.isFarm) this.lastJob = { id: farmId, kind: 'farm', x: farm.pos.x, z: farm.pos.z };
  }

  /**
   * Shared-path group move: every member follows one A* corridor and only the
   * final point is offset, so a group arrives together instead of computing N paths.
   */
  issueGroupMove(
    target: OrderTarget,
    shared: { x: number; z: number }[],
    offset: { x: number; z: number },
    speedLimit: number,
    clear = true,
  ): void {
    this.waits = false;
    this.idleFor = 0;
    const goal = this.resolveMoveGoal({ x: target.x + offset.x, z: target.z + offset.z });
    if (!clear && this.orderQueue.length > 0) {
      this.orderQueue.push({ kind: OrderKind.MOVE, target: goal });
      return;
    }
    if (clear) this.clearOrders();
    this.orderQueue.push({ kind: OrderKind.MOVE, target: goal });
    this.moveSpeedLimit = speedLimit;
    this.stuckRetries = 0;
    this.blockedNotified = false;
    this.resetApproachState();
    if (this.combatStance === 'defensivo') this.leashOrigin = { ...goal };
    const pts = shared.map((p) => ({ ...p }));
    if (pts.length > 0) {
      const last = pts[pts.length - 1];
      if (Math.hypot(last.x - goal.x, last.z - goal.z) > 0.1) pts.push(goal);
      else pts[pts.length - 1] = goal;
    } else {
      pts.push(goal);
    }
    this.path = pts;
    this.pathIdx = 0;
    if (pts.length > 1) this.advanceToNextWaypoint();
  }

  setPath(tx: number, tz: number): void {
    const pts = this.ctx.findPath(this.pos.x, this.pos.z, tx, tz, this.owner);
    this.path = pts;
    this.pathIdx = 0;
    if (pts.length > 1) {
      this.advanceToNextWaypoint();
    }
  }

  setPathToEntity(id: number): void {
    const ent = this.ctx.entitiesById.get(id) ?? this.ctx.resourceNodes.get(id) ?? this.ctx.buildings.get(id);
    if (ent) {
      const targetPos = ent.pos ?? ent.view?.group?.position;
      if (targetPos) this.setPath(targetPos.x, targetPos.z);
    }
  }

  /** Head for a stand point when the regular path ended outside harvesting range. */
  private followApproachPath(pts: { x: number; z: number }[]): void {
    this.path = pts;
    this.pathIdx = 0;
    this.repathTimer = 0.9;
    this.noRouteTimer = 0;
    if (pts.length > 1) this.advanceToNextWaypoint();
  }

  private advanceToNextWaypoint(): void {
    if (this.pathIdx < this.path.length) {
      const wp = this.path[this.pathIdx];
      this.targetYaw = angleTo(this.pos.x, this.pos.z, wp.x, wp.z);
    }
  }

  isBusy(): boolean {
    return this.orderQueue.length > 0;
  }

  /** True when an attack order has been unable to reach its target for a while. */
  isAttackBlocked(): boolean {
    if (this.orderQueue[0]?.kind !== OrderKind.ATTACK) return false;
    const target =
      this.targetEntityId !== null
        ? (this.ctx.entitiesById.get(this.targetEntityId) ?? this.ctx.buildings.get(this.targetEntityId))
        : null;
    if (!target) return true;
    if (this.noRouteTimer > NO_ROUTE_GIVEUP) return true;
    const range =
      (this.stats.range > 0 ? this.stats.range : MELEE_ATTACK_RANGE) +
      target.radius +
      (this.ctx.buildings.get(target.id) ? BUILDING_ATTACK_PAD : 0);
    return (
      this.attackApproachTried &&
      this.path.length === 0 &&
      distance2D(this.pos.x, this.pos.z, target.pos.x, target.pos.z) > range
    );
  }

  /** A captain taken alive: beaten down to his last breath, he drops his weapon and no one strikes him again. */
  get yielded(): boolean {
    return this.fate === 'captive' && this.hp <= CAPTIVE_HP;
  }

  /** Beaten and spared, prisoner or not: no one strikes this unit again and it picks no fight. */
  get beaten(): boolean {
    return (this.fate === 'captive' || this.fate === 'wounded') && this.hp <= CAPTIVE_HP;
  }

  /** Whether the other side can aim at this unit: not one lying in ambush, nor a lord nobody may strike. */
  get targetable(): boolean {
    return !this.hidden && this.fate !== 'untouchable' && !this.beaten;
  }

  setCombatStance(stance: CombatStance): void {
    this.combatStance = stance;
    this.clearRetaliation();
    if (stance === 'defensivo') this.leashOrigin = { x: this.pos.x, z: this.pos.z };
  }

  private leashRadius(): number {
    return Math.max(this.stats.range, LEASH_MIN_RADIUS);
  }

  /** Nominal reach of this unit's weapon; melee uses the shared edge range. */
  private nominalRange(): number {
    return this.stats.range > 0 ? this.stats.range : MELEE_ATTACK_RANGE;
  }

  /**
   * A leader the mission is lost with, on the defensive and with armed friends around, fights whoever comes to
   * them and leaves the rest to those friends: running out to the first foe in sight, they met the host alone.
   */
  private waitsAmongTheirOwn(): boolean {
    if (this.combatStance !== 'defensivo' || !this.tag || !this.ctx?.mustLive?.(this.tag)) return false;
    for (const u of this.ctx.entitiesById.values())
      if (
        u !== this &&
        u instanceof Unit &&
        !u.dead &&
        u.stats.attack > 0 &&
        u.kind !== UnitKind.WORKER &&
        u.owner === this.owner &&
        distance2D(this.pos.x, this.pos.z, u.pos.x, u.pos.z) <= ESCORT_RADIUS
      )
        return true;
    return false;
  }

  /**
   * Reach used to acquire and chase. Ranged units fire up to `(nominal + target radius) × slack`; the
   * margin is wider than any target radius, so a shooter is never outside the look radius. Melee keeps
   * its sight-based pick (`los + 1`), the pre-existing behaviour.
   */
  private attackEnvelope(): number {
    if (this.waitsAmongTheirOwn()) return LEASH_MIN_RADIUS;
    if (this.stats.range === 0) return Math.max(MELEE_ATTACK_RANGE + 1, this.stats.los + 1);
    return this.nominalRange() * ATTACK_STOP_SLACK + ACQUIRE_MARGIN;
  }

  /**
   * True when `enemy` is close enough that it could already be firing on this unit. A sling (9 m) cannot
   * answer a rifleman that opens fire from 15 m with its own reach alone; the response is bounded by the
   * same radius a retaliation uses, so a melee unit does not chase a distant gun across the map.
   */
  private withinEnemyReach(enemy: Unit, distance: number): boolean {
    if (enemy.stats.range <= 0 || this.waitsAmongTheirOwn()) return false;
    const reach = enemy.stats.range * ATTACK_STOP_SLACK + ACQUIRE_MARGIN;
    return distance <= Math.min(reach, this.attackEnvelope() + RETALIATION_RADIUS);
  }

  /** Living enemy that damaged this unit recently; cleared once it dies, changes sides or the memory lapses. */
  private retaliationTarget(): Unit | null {
    if (this.retaliationTimer <= 0 || this.retaliationId === null) return null;
    if (this.waitsAmongTheirOwn()) return null;
    const target = this.ctx?.entitiesById?.get(this.retaliationId) as Unit | undefined;
    // A converted shooter is an ally now: the remembered attacker must still be on the other side, or the
    // unit would answer a Misionero by attacking the soldier it just converted.
    if (!target || target.dead || this.sameSide(target) || !target.targetable) {
      this.clearRetaliation();
      return null;
    }
    return target;
  }

  private clearRetaliation(): void {
    this.retaliationId = null;
    this.retaliationTimer = 0;
    this.helping = false;
  }

  /** True when `unit` is the attacker this unit is currently answering. */
  private isRetaliationTarget(unit: { id: number }): boolean {
    return this.retaliationId === unit.id && this.retaliationTimer > 0;
  }

  /** The recent attacker when it is still inside the bounded response radius. */
  private retaliationInRange(): Unit | null {
    const target = this.retaliationTarget();
    if (!target) return null;
    const d = distance2D(this.pos.x, this.pos.z, target.pos.x, target.pos.z);
    const reach = this.attackEnvelope() + RETALIATION_RADIUS + (this.helping ? HELP_RADIUS : 0);
    if (d <= reach) return target;
    this.clearRetaliation();
    return null;
  }

  private withinLeash(x: number, z: number): boolean {
    const origin = this.leashOrigin;
    return !!origin && distance2D(origin.x, origin.z, x, z) <= this.leashRadius();
  }

  /** Walk back to the stance anchor when there is nothing left to defend. */
  private returnToLeash(): void {
    const origin = this.leashOrigin;
    if (!origin) return;
    if (distance2D(this.pos.x, this.pos.z, origin.x, origin.z) <= LEASH_RETURN_DIST) {
      this.path.length = 0;
      this.pathIdx = 0;
      return;
    }
    if (this.pathIdx >= this.path.length && this.repathTimer <= 0) {
      this.setPath(origin.x, origin.z);
      this.repathTimer = LEASH_REPATH;
    }
  }

  /** Nearest enemy inside the defensive leash and the unit's acquisition range. */
  private defensiveTarget(): Unit | null {
    const origin = this.leashOrigin ?? { x: this.pos.x, z: this.pos.z };
    const envelope = this.attackEnvelope();
    const responder = this.retaliationTarget();
    if (responder) {
      const fromOrigin = distance2D(origin.x, origin.z, responder.pos.x, responder.pos.z);
      if (fromOrigin <= envelope + RETALIATION_RADIUS) return responder;
    }
    const candidates =
      this.ctx?.enemiesNear?.(
        origin.x,
        origin.z,
        Math.max(this.leashRadius(), envelope + RETALIATION_RADIUS),
        this.owner,
      ) ?? [];
    return (
      candidates
        .filter((u) => {
          const d = distance2D(this.pos.x, this.pos.z, u.pos.x, u.pos.z);
          return d <= envelope || this.withinEnemyReach(u, d);
        })
        .sort(
          (a, b) =>
            distance2D(this.pos.x, this.pos.z, a.pos.x, a.pos.z) - distance2D(this.pos.x, this.pos.z, b.pos.x, b.pos.z),
        )[0] ?? null
    );
  }

  isGathering(): boolean {
    return this.orderQueue[0]?.kind === OrderKind.GATHER;
  }

  /** Is it running a manual task (gather/build) near the target? */
  private isWorking(): boolean {
    const k = this.orderQueue[0]?.kind;
    return (k === OrderKind.GATHER || k === OrderKind.BUILD) && this.walkCycle <= 0.01;
  }

  /**
   * A gun keeps to the target its crew was given: were it to turn on whoever hit it, two batteries would duel until
   * one was left alone to shell the line at leisure.
   */
  private answersShots(): boolean {
    return unitClassFor(this.kind) !== 'siege';
  }

  /**
   * A post answers together: a sling reaches further than a warrior at rest looks, so the comrades beside the one
   * hit went on watching him fall. Whoever is already fighting, marching or answering someone keeps to it, and a unit
   * told to hold its post (`defensivo`) still goes no further from it than for a blow of its own.
   */
  private callForHelp(attackerId: number): void {
    for (const u of this.ctx?.unitsNear?.(this.pos.x, this.pos.z, HELP_RADIUS) ?? []) {
      if (u === this || u.dead || u.owner !== this.owner || !u.answersShots()) continue;
      if (u.orderQueue.length > 0 || u.retaliationTimer > 0) continue;
      u.retaliationId = attackerId;
      u.retaliationTimer = RETALIATION_MEMORY;
      u.helping = true;
    }
  }

  takeDamage(dmg: number, fromId?: number): void {
    if (this.dead || this.fate === 'untouchable' || this.beaten) return;
    this.hitReact = 0.3;
    // Fire is answered: remember the shooter so an idle defensive unit can return fire from just
    // outside its leash instead of watching its squad die without reacting.
    if (fromId !== undefined && fromId >= 0 && fromId !== this.id) {
      if (this.answersShots()) {
        this.retaliationId = fromId;
        this.retaliationTimer = RETALIATION_MEMORY;
        this.helping = false;
      }
      this.callForHelp(fromId);
    }
    this.hp -= dmg;
    if (this.beaten) {
      this.hp = CAPTIVE_HP;
      this.clearOrders();
    } else if (this.hp <= 0) {
      this.die();
    }
  }

  die(): void {
    if (this.dead) return;
    this.dead = true;
    this.hitReact = 0;
    if (this.ctx) {
      this.ctx.particles?.emit({
        x: this.pos.x,
        y: this.pos.y + 0.5,
        z: this.pos.z,
        count: this.radius > 0.7 ? 18 : 8,
        color: 0x887766,
        kind: 'smoke',
        speed: 1.2,
        life: 1.4,
        size: 2,
      });
      this.ctx.event('unit:died', { id: this.id, owner: this.owner, kind: this.kind });
    }
    this.unitView?.die();
    this.unitView?.view.hideCombatUi();
    // the model stays in the scene: `Game` topples it and keeps the corpse briefly
  }

  getGatherRate(resource: keyof Resources): number {
    let base = 0.8;
    if (resource === 'food') base = 1.0;
    if (resource === 'wood') base = 0.9;
    if (resource === 'silver') base = 0.7;
    if (resource === 'stone') base = 0.6;
    return base * this.gatherMultiplier;
  }

  update(dt: number, time: number): void {
    if (this.dead) return;
    if (this.garrisonedIn !== null) return;

    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.retaliationTimer = Math.max(0, this.retaliationTimer - dt);
    this.hitReact = Math.max(0, this.hitReact - dt);
    this.heartened = Math.max(0, this.heartened - dt);
    this.callCooldown = Math.max(0, this.callCooldown - dt);
    this.repathTimer -= dt;

    const order = this.orderQueue[0];
    if (order) this.executeOrder(order, dt, time);
    else {
      this.updateIdle(dt);
      this.autoAttack(dt, time);
    }

    // movement
    this.updateMovement(dt);
  }

  private updateIdle(dt: number): void {
    this.vel.multiplyScalar(0);
    this.walkCycle = 0;
    this.backToWork(dt);
  }

  /** Seconds a player's worker has stood with no order. */
  private idleFor = 0;

  /**
   * A worker the player has not put to anything yet, or told to stop: it stands until its next order. Every
   * other one goes back to work by itself (`backToWork`).
   */
  waits = true;

  /** The player's stop order: drop everything and stay. */
  stop(): void {
    this.clearOrders();
    this.waits = true;
  }

  /**
   * No worker of a human player stands about: after a walk, a work turn, a shelter or a job that ran out it goes
   * back to its trade, or to the scarcest resource near when that trade is over. It stays while the mission needs
   * it where it stands, and while there are enemies by it, by its work or on the way. A named character (a tag: Mama Ocllo, Micaela Bastidas) only
   * moves on the player's word.
   */
  private backToWork(dt: number): void {
    if (this.waits || this.tag || !this.keepsWorking()) return;
    this.idleFor += dt;
    if (this.idleFor < Math.max(IDLE_WAIT, this.ctx.taskWait?.(this) ?? 0)) return;
    this.idleFor = 0;
    if (this.inDanger(this.pos.x, this.pos.z) || this.resumeJob()) return;
    this.ctx.employ?.(this.id);
  }

  /** Whether enemies stand by the way to a place: a worker never walks through a fight, nor leads a pursuer home. */
  private dangerOnTheWay(x: number, z: number): boolean {
    const legs = Math.max(1, Math.ceil(distance2D(this.pos.x, this.pos.z, x, z) / (JOB_DANGER_REACH / 2)));
    for (let i = 1; i <= legs; i++) {
      const k = i / legs;
      if (this.inDanger(this.pos.x + (x - this.pos.x) * k, this.pos.z + (z - this.pos.z) * k)) return true;
    }
    return false;
  }

  private inDanger(x: number, z: number): boolean {
    return this.ctx.enemiesNear(x, z, JOB_DANGER_REACH, this.owner).some((e) => !e.dead);
  }

  /** Auto-attack of idle military units (AoE2 style). */
  private autoAttack(dt: number, time: number): void {
    if (this.combatStance === 'pasivo' || this.routed || !this.targetable) return;
    if (
      this.kind === UnitKind.WORKER ||
      this.kind === UnitKind.SCOUT ||
      this.kind === UnitKind.CARAVAN ||
      this.kind === UnitKind.MERCHANT ||
      this.kind === UnitKind.PRIEST
    )
      return;
    if (this.combatStance === 'defensivo') {
      // An attack-move ends without a post: it is where the unit stopped.
      this.leashOrigin ??= { x: this.pos.x, z: this.pos.z };
      const enemy = this.defensiveTarget();
      if (!enemy) {
        this.returnToLeash();
        return;
      }
      if (this.attackCooldown <= 0) {
        this.issueOrder({ kind: OrderKind.ATTACK, entityId: enemy.id }, false);
        this.updateAttack(this.orderQueue[0], dt, time);
      }
      return;
    }
    if (this.attackCooldown <= 0) {
      // An idle aggressive unit keeps its historic pick (ranged reach + 1, melee sight + 1), but a
      // unit that was just shot answers the shooter even from beyond that pick.
      const range = this.stats.range > 0 ? this.nominalRange() + 1 : this.stats.los + 1;
      const responder = this.retaliationInRange();
      const enemy =
        responder ??
        (this.ctx?.enemiesNear ? this.ctx.enemiesNear(this.pos.x, this.pos.z, range, this.owner)[0] : null);
      if (enemy) {
        this.issueOrder({ kind: OrderKind.ATTACK, entityId: enemy.id }, true);
        this.updateAttack(this.orderQueue[0], dt, time);
      }
    }
  }

  private executeOrder(order: Order, dt: number, time: number): void {
    this.orderTime = time;
    switch (order.kind) {
      case OrderKind.MOVE:
        this.updateMove(order, dt);
        break;
      case OrderKind.ATTACK_MOVE:
        this.updateAttackMove(order, dt, time);
        break;
      case OrderKind.ATTACK:
        this.updateAttack(order, dt, time);
        break;
      case OrderKind.GATHER:
        this.updateGather(order, dt);
        break;
      case OrderKind.BUILD:
        this.updateBuild(order, dt);
        break;
      case OrderKind.CONSTRUCT:
        this.updateConstruct(order, dt);
        break;
      case OrderKind.DELIVER:
        this.updateDeliver(order, dt);
        break;
      case OrderKind.TRADE:
        this.updateTrade(order);
        break;
      case OrderKind.BARTER:
        this.updateBarter(order);
        break;
      case OrderKind.PATROL:
        this.updatePatrol(dt);
        break;
      case OrderKind.GARRISON:
        this.updateGarrison(order, dt);
        break;
      case OrderKind.CONVERT:
        this.updateConvert(order, dt, time);
        break;
      default:
        this.finishOrder();
    }
  }

  /** Drop the current order and start the next one (shift-queue fix). */
  private finishOrder(): void {
    this.orderQueue.shift();
    if (this.orderQueue.length > 0) {
      this.startOrder();
    }
  }

  private isPathDone(): boolean {
    return this.pathIdx >= this.path.length;
  }

  private updateMovement(dt: number): void {
    // stuck detection: if it does not advance with an active path, re-route
    const moved = Math.hypot(this.pos.x - this.lastStuckX, this.pos.z - this.lastStuckZ);
    this.stuckTimer += dt;
    if (moved > 0.4) {
      this.stuckTimer = 0;
      this.stuckRetries = 0;
      this.lastStuckX = this.pos.x;
      this.lastStuckZ = this.pos.z;
    } else if (this.stuckTimer > 1.2 && this.path.length > 0 && !this.isPathDone() && this.orderQueue.length > 0) {
      const o = this.orderQueue[0];
      const target = o.target;
      this.stuckTimer = 0;
      // stop re-pathing forever: drop the order so the AI (or the player) can
      // reassign the worker, and clear the stale path so it is truly idle
      if (isEconomyOrder(o.kind) && ++this.stuckRetries >= STUCK_GIVEUP_RETRIES) {
        this.notifyBlocked('stuck');
        this.path.length = 0;
        this.pathIdx = 0;
        if (o.kind === OrderKind.GATHER) this.abandonGatherOrder();
        else this.finishOrder();
      } else if (o.kind === OrderKind.BARTER) {
        // The trip's current leg (store or partner) re-routes itself; `target` is only the partner.
        this.path.length = 0;
        this.pathIdx = 0;
      } else if (target) {
        this.setPath(target.x, target.z);
      } else if (o.entityId !== undefined) {
        const building = this.ctx.buildings.get(o.entityId);
        if (building) {
          // A building centre is not walkable: let updateAttack pick a stand
          // point outside the footprint instead of repathing into the wall.
          this.path.length = 0;
          this.pathIdx = 0;
        } else {
          this.setPathToEntity(o.entityId);
        }
      }
    }

    const direct = this.directApproach;
    this.directApproach = false;
    // Authored roads move goods faster: a caravan reads the mission network under it.
    const roadFactor =
      this.kind === UnitKind.CARAVAN
        ? (this.ctx.roadSpeedAt?.(this.pos.x, this.pos.z) ?? 1)
        : unitClassFor(this.kind) === 'cavalry'
          ? (this.ctx.mireAt?.(this.pos.x, this.pos.z) ?? 1)
          : 1;

    if (direct) {
      // `directStep` already set the velocity/targetYaw; just animate the walk.
      this.walkCycle += dt * this.stats.speed;
      this.emitFootstep(dt);
    } else {
      if (this.orderQueue.length === 0 || (this.isGathering() && this.pathIdx >= this.path.length)) {
        this.vel.multiplyScalar(Math.pow(0.0001, dt));
      }
      // reach the waypoint
      if (this.pathIdx < this.path.length) {
        const wp = this.path[this.pathIdx];
        const dx = wp.x - this.pos.x;
        const dz = wp.z - this.pos.z;
        const dist = Math.sqrt(dx * dx + dz * dz);
        // A waypoint counts as reached only when the leg from here to the next one is clear: the smoother
        // checked the leg from the waypoint itself, and a unit turning up to MOVE_STOP_DIST early can clip a
        // house corner and slide along it until the order is dropped as stuck.
        const next = this.path[this.pathIdx + 1];
        const clear =
          !next ||
          !this.ctx.segmentWalkable ||
          this.ctx.segmentWalkable(this.pos.x, this.pos.z, next.x, next.z, this.owner);
        if (dist < MOVE_STOP_DIST && (clear || dist < 0.12)) {
          this.pathIdx++;
          if (this.pathIdx < this.path.length) {
            const nw = this.path[this.pathIdx];
            this.targetYaw = angleTo(this.pos.x, this.pos.z, nw.x, nw.z);
          }
        }
      }

      if (this.pathIdx < this.path.length) {
        const wp = this.path[this.pathIdx];
        this.targetYaw = angleTo(this.pos.x, this.pos.z, wp.x, wp.z);
        // speed: a group marches at its slowest member
        const spd = Math.min(this.pacedSpeed(), this.moveSpeedLimit ?? Infinity) * roadFactor;
        this.vel.x = Math.cos(this.targetYaw) * spd;
        this.vel.z = Math.sin(this.targetYaw) * spd;
        this.walkCycle += dt * spd;
        this.emitFootstep(dt);
      } else {
        this.vel.multiplyScalar(Math.pow(0.02, dt));
        this.walkCycle = lerp(this.walkCycle, 0, dt * 6);
      }
    }

    // separation
    this.applySeparation(dt);

    this.leaveFootprint(dt, direct);

    // separation must not make a unit faster than its (possibly capped) speed
    const cap = Math.min(this.pacedSpeed(), this.moveSpeedLimit ?? Infinity) * 1.25 * roadFactor;
    const speed = Math.hypot(this.vel.x, this.vel.z);
    if (speed > cap) {
      const k = cap / speed;
      this.vel.x *= k;
      this.vel.z *= k;
    }

    // integrate without entering blocked terrain (slides along walls; escape allowed)
    this.integrateSafely(dt);
    this.trackCharge(speed > cap ? cap : speed, dt);

    // smooth rotation
    let dy = this.targetYaw - this.yaw;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    this.yaw += dy * Math.min(1, dt * 10);
  }

  /** A rider's gallop builds the charge; reining in spends it (`CHARGE_RUN`). */
  private trackCharge(speed: number, dt: number): void {
    if (unitClassFor(this.kind) !== 'cavalry') return;
    if (speed >= this.stats.speed * CHARGE_PACE) this.chargeRun += speed * dt;
    else if (speed < this.stats.speed * CHARGE_STALL) this.chargeRun = 0;
  }

  /** Walking dust (shared by path and direct-approach movement). */
  private emitFootstep(dt: number): void {
    this.footstepTimer -= dt;
    if (this.footstepTimer > 0) return;
    this.footstepTimer = 0.34;
    this.ctx.particles?.emit({
      x: this.pos.x,
      y: this.pos.y + 0.12,
      z: this.pos.z,
      count: 1,
      color: 0xbfae8e,
      kind: 'dust',
      speed: 0.5,
      life: 0.5,
      size: 1.0,
      grow: 1.7,
      spread: 0.5,
    });
  }

  private applySeparation(dt: number): void {
    // Each pair keeps the larger of the two spacings. The query stays at the unit's own spacing (a foot
    // soldier's search does not grow), so a horse or a gun clears the room it needs from its own side.
    const nearby = this.ctx.unitsNear(this.pos.x, this.pos.z, this.spacing);
    const walking = this.walkCycle > 0.01;
    if (walking) {
      let fx = 0;
      let fz = 0;
      for (const u of nearby) {
        if (u.id === this.id) continue;
        if (u.garrisonedIn !== null) continue;
        const dx = this.pos.x - u.pos.x;
        const dz = this.pos.z - u.pos.z;
        const d = Math.sqrt(dx * dx + dz * dz);
        const space = Math.max(this.spacing, u.spacing);
        if (d < space && d > 0.001) {
          const f = (space - d) / space;
          fx += (dx / d) * f;
          fz += (dz / d) * f;
        }
      }
      this.vel.x += fx * 4.5 * dt;
      this.vel.z += fz * 4.5 * dt;
      // The path rewrites the velocity every tick, so that force alone let a crew walk inside one another.
      // Not once it has arrived: its step may still be fading, and the push would take it out of reach again.
      if (this.kind === UnitKind.WORKER && !this.isPathDone())
        this.relaxSeparation(nearby, false, SEPARATION_WALK_WORKER, WORKER_PUSH);
    }
    // A stopped unit damps its velocity and walk cycle every tick, so the walking force cannot keep it
    // apart. Mounted bodies take the full positional correction whenever they stop or fight. A foot line is
    // meant to stand shoulder to shoulder, and opening it in combat changed the m6b hold enough that the
    // army lost the field, so foot soldiers only open when idle, and only from a shared point.
    const mounted = unitClassFor(this.kind) === 'cavalry';
    const chasing = this.targetEntityId !== null;
    if (mounted && (!walking || chasing)) this.relaxSeparation(nearby, !walking || chasing, SEPARATION_RELAX);
    else if (
      !mounted &&
      !walking &&
      !chasing &&
      this.orderQueue.length === 0 &&
      nearby.length > 1 &&
      this.ctx.enemiesNear(this.pos.x, this.pos.z, IDLE_SEPARATION_ENEMY_RADIUS, this.owner).length === 0
    )
      this.relaxSeparation(
        nearby,
        false,
        this.kind === UnitKind.WORKER ? SEPARATION_IDLE_WORKER : SEPARATION_IDLE_FOOT,
        this.kind === UnitKind.WORKER ? WORKER_PUSH : SEPARATION_PUSH,
      );
  }

  /**
   * Keep stop-and-fight groups from collapsing into the same point. A walking unit's velocity force is
   * not enough here: an attack damps `vel` and the walk cycle every tick, so jockeys ordered onto the same
   * target used to end up inside each other. This pushes the position itself against units on the same side
   * at `share` of the pair's spacing. Enemies are left alone (a melee attacker must stay in contact with its
   * target), except two riders, who keep a contact distance inside the melee reach.
   */
  private relaxSeparation(
    nearby: Unit[],
    cancelClosing: boolean,
    share: number,
    maxPush = SEPARATION_PUSH,
    work?: { x: number; z: number; reach: number },
  ): void {
    const mounted = unitClassFor(this.kind) === 'cavalry';
    let px = 0;
    let pz = 0;
    for (const u of nearby) {
      if (u.id === this.id || u.garrisonedIn !== null) continue;
      const ally = this.sameSide(u);
      if (!ally && !(mounted && unitClassFor(u.kind) === 'cavalry')) continue;
      const dx = this.pos.x - u.pos.x;
      const dz = this.pos.z - u.pos.z;
      const d = Math.sqrt(dx * dx + dz * dz);
      const space = Math.max(this.spacing, u.spacing) * (ally ? share : SEPARATION_ENEMY_MOUNTED);
      if (d >= space) continue;
      if (d > 0.001) {
        // Stop pressing into the neighbour, or its walk toward a shared target would compress the pair
        // faster than the positional correction can open it.
        const nx = dx / d;
        const nz = dz / d;
        const closing = cancelClosing ? -(this.vel.x * nx + this.vel.z * nz) : 0;
        if (closing > 0) {
          this.vel.x += nx * closing;
          this.vel.z += nz * closing;
        }
        const push = (space - d) * 0.75;
        px += nx * push;
        pz += nz * push;
      } else {
        // Exactly co-located units need a deterministic direction, or the pair never separates.
        const angle = (this.id * 2.399963229728653 + u.id * 0.7) % (Math.PI * 2);
        const push = space * 0.5;
        px += Math.cos(angle) * push;
        pz += Math.sin(angle) * push;
      }
    }
    const length = Math.sqrt(px * px + pz * pz);
    if (length < 1e-4) return;
    const scale = Math.min(1, maxPush / length);
    let dx = px * scale;
    let dz = pz * scale;
    if (work) {
      // Past the reach the step slides along its edge: the crew opens round the target and keeps working.
      const wx = this.pos.x + dx - work.x;
      const wz = this.pos.z + dz - work.z;
      const reach = Math.max(work.reach, Math.hypot(this.pos.x - work.x, this.pos.z - work.z));
      const over = Math.hypot(wx, wz) / reach;
      if (over > 1) {
        dx += wx / over - wx;
        dz += wz / over - wz;
      }
    }
    this.pushOut(dx, dz);
  }

  /** Open a crew round the resource or the building it works, instead of piling it on the nearest point. */
  private spreadAtWork(centre: { x: number; z: number }, reach: number): void {
    const mates = this.ctx
      .unitsNear(this.pos.x, this.pos.z, this.spacing)
      .filter((u: Unit) => u.id === this.id || u.walkCycle <= 0.01);
    if (mates.length < 2) return;
    // The route ends where a mate already works: walking on would press into it until the order gave up.
    this.path.length = 0;
    this.pathIdx = 0;
    this.relaxSeparation(mates, false, SEPARATION_WORK, WORKER_PUSH, { x: centre.x, z: centre.z, reach });
  }

  /** The same player or an ally on the same team: bodies on one side of a battle keep their spacing. */
  private sameSide(other: { owner: number }): boolean {
    if (other.owner === this.owner) return true;
    const mine = this.ctx.getPlayer(this.owner);
    const theirs = this.ctx.getPlayer(other.owner);
    return mine !== undefined && theirs !== undefined && mine.team === theirs.team;
  }

  /** Move positionally, never into blocked terrain (the same contract as `integrateSafely`). */
  private pushOut(dx: number, dz: number): void {
    const size = this.ctx.worldSize;
    const fromX = this.pos.x;
    const fromZ = this.pos.z;
    const nx = clamp(fromX + dx, 2, size - 2);
    const nz = clamp(fromZ + dz, 2, size - 2);
    if (this.stepAllowed(nx, nz)) {
      this.pos.x = nx;
      this.pos.z = nz;
    } else if (this.stepAllowed(nx, fromZ)) {
      this.pos.x = nx;
    } else if (this.stepAllowed(fromX, nz)) {
      this.pos.z = nz;
    } else {
      return;
    }
    this.pos.y = this.ctx.getHeight(this.pos.x, this.pos.z) + 0.05;
  }

  // --- specific orders ---

  /**
   * Plain move order. It must not complete while the unit is still far from its
   * destination: a path can come back empty (a blocked start cell / an isolated
   * pocket) and the unit would otherwise freeze where it stands. Re-path, and if
   * there is still no route head straight for the target (movement integration is
   * left to `updateMovement`, so it must not move the position here).
   */
  private updateMove(order: Order, dt: number): void {
    const t = order.target;
    if (!this.isPathDone()) {
      this.noRouteTimer = 0;
      return;
    }
    if (!t || distance2D(this.pos.x, this.pos.z, t.x, t.z) <= MOVE_ARRIVAL_DIST) {
      this.finishOrder();
      return;
    }
    if (this.repathTimer <= 0) {
      this.setPath(t.x, t.z);
      this.repathTimer = 0.5;
    }
    if (!this.isPathDone()) {
      this.noRouteTimer = 0;
      return;
    }
    // still no route: only head straight in over walkable ground, else wait and warn
    if (this.directStep(t.x, t.z)) return;
    // The destination itself is blocked (a huaca, a building footprint): the edge the path reached is
    // the arrival, not a missing route, so the order ends quietly instead of warning.
    if (
      !this.ctx.isWalkable(t.x, t.z, this.owner) &&
      distance2D(this.pos.x, this.pos.z, t.x, t.z) <= BLOCKED_GOAL_ARRIVAL_DIST
    ) {
      this.finishOrder();
      return;
    }
    this.noRouteTimer += dt;
    if (this.noRouteTimer <= NO_ROUTE_GIVEUP) return;
    // No route at all: end the order where the unit got to. Keeping it queued would hide the unit
    // from the idle-worker button and from anything that waits for `isBusy() === false`.
    this.notifyNoRoute();
    this.path.length = 0;
    this.pathIdx = 0;
    this.finishOrder();
  }

  private updateAttackMove(order: Order, dt: number, time: number): void {
    // Look for enemies along the path. Attack-move keeps its historic engagement distance (nominal
    // range + 2 m) so it still reaches its destination; the wider acquisition envelope belongs to
    // idle/defensive fire, not to a march.
    const engage = this.nominalRange() + 2;
    const enemies = this.ctx.unitsNear(this.pos.x, this.pos.z, engage + 2);
    let best: Unit | null = null;
    let bestD = Infinity;
    for (const e of enemies) {
      if (e.owner === this.owner || !e.targetable) continue;
      if (this.ctx.players.find((p) => p.id === e.owner)?.team === this.team) continue;
      const d = distance2D(this.pos.x, this.pos.z, e.pos.x, e.pos.z);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    if (best && bestD < engage && this.fate !== 'untouchable' && !this.beaten) {
      // engage combat without destroying the attack-move order
      this.targetEntityId = best.id;
      this.attackingTarget = true;
      this.updateAttack({ kind: OrderKind.ATTACK, entityId: best.id }, dt, time);
      return;
    }
    if (this.attackingTarget) {
      // The engagement ended mid-march (the enemy died, left the envelope or changed sides): drop the id,
      // or the mounted separation would keep reading the unit as chasing for the rest of the advance.
      this.attackingTarget = false;
      this.targetEntityId = null;
    }
    if (this.isPathDone()) {
      // The advance has arrived: from here the unit holds this ground as its defensive post.
      if (this.combatStance === 'defensivo' && !this.leashOrigin) {
        this.leashOrigin = { x: this.pos.x, z: this.pos.z };
      }
      // same no-freeze guarantee as a plain move when the route came back empty
      this.updateMove(order, dt);
    }
  }

  private updateAttack(order: Order, dt: number, time: number): void {
    const target =
      this.targetEntityId !== null
        ? (this.ctx.entitiesById.get(this.targetEntityId) ?? this.ctx.buildings.get(this.targetEntityId))
        : null;
    if (
      !target ||
      target.dead ||
      (target.hp !== undefined && target.hp <= 0) ||
      this.sameSide(target) ||
      (target instanceof Unit && !target.targetable)
    ) {
      this.targetEntityId = null;
      if (this.attackingTarget) {
        // resume the attack-move march toward its original destination
        this.attackingTarget = false;
        const am = this.orderQueue[0];
        if (am && am.kind === OrderKind.ATTACK_MOVE && am.target) {
          this.setPath(am.target.x, am.target.z);
        }
      } else if (order.kind === OrderKind.ATTACK) {
        this.finishOrder();
      }
      return;
    }
    if (this.combatStance === 'defensivo' && !this.withinLeash(target.pos.x, target.pos.z)) {
      const origin = this.leashOrigin ?? { x: this.pos.x, z: this.pos.z };
      const fromOrigin = distance2D(origin.x, origin.z, target.pos.x, target.pos.z);
      const responding = this.isRetaliationTarget(target) && fromOrigin <= this.attackEnvelope() + RETALIATION_RADIUS;
      // A target the unit can already be shot from is a legitimate engagement even when it stands
      // past the leash: fire, then walk back. Anything farther cancels the order and returns home.
      const inEnvelope = fromOrigin <= this.attackEnvelope();
      const exposed = this.withinEnemyReach(target, fromOrigin);
      if (!responding && !inEnvelope && !exposed) {
        const am = this.orderQueue[0];
        if (am?.kind === OrderKind.ATTACK_MOVE && am.target) {
          // an out-of-leash target must not cancel the attack-move march
          this.attackingTarget = false;
          this.targetEntityId = null;
          this.setPath(am.target.x, am.target.z);
        } else {
          this.finishOrder();
          this.returnToLeash();
        }
        return;
      }
      if (responding) this.retaliationTimer = RETALIATION_MEMORY;
    }
    const tpos = target.pos;
    const dx = tpos.x - this.pos.x;
    const dz = tpos.z - this.pos.z;
    const dist = Math.sqrt(dx * dx + dz * dz);
    const building = this.ctx.buildings.get(target.id);
    const range =
      (this.stats.range > 0 ? this.stats.range : MELEE_ATTACK_RANGE) +
      target.radius +
      (building ? BUILDING_ATTACK_PAD : 0);

    if (dist > range * ATTACK_STOP_SLACK) {
      // chase (with a direct-approach fallback if there is no path)
      if (this.repathTimer <= 0 && !building) {
        this.setPath(tpos.x, tpos.z);
        this.repathTimer = 0.8;
      }
      if (this.pathIdx >= this.path.length) {
        // route exhausted but still out of range (a building's goal cell is not
        // walkable, so the path can stop a couple of cells short): head straight in
        // only over walkable ground, else hold and warn
        if (building && this.repathTimer <= 0) {
          // A building centre is blocked; do not let directStep press against
          // the wall forever. Retry a stand point outside the footprint.
          this.repathTimer = 0.8;
          const pts = this.buildingApproach(tpos.x, tpos.z, target.radius, range);
          if (pts.length > 0) {
            this.path = pts;
            this.pathIdx = 0;
            this.noRouteTimer = 0;
            if (pts.length > 1) this.advanceToNextWaypoint();
            return;
          }
        }
        if (this.directStep(tpos.x, tpos.z, range)) return;
        if (!building && !this.attackApproachTried) {
          this.attackApproachTried = true;
          const pts = this.ctx.findApproachPath(this.pos.x, this.pos.z, tpos.x, tpos.z, range, this.owner);
          if (pts.length > 0) {
            this.path = pts;
            this.pathIdx = 0;
            this.repathTimer = 0.8;
            this.noRouteTimer = 0;
            if (pts.length > 1) this.advanceToNextWaypoint();
            return;
          }
        }
        this.noRouteTimer += dt;
        if (this.noRouteTimer > NO_ROUTE_GIVEUP) this.notifyNoRoute();
        this.vel.multiplyScalar(Math.pow(0.02, dt));
        return;
      }
      this.noRouteTimer = 0;
      this.targetYaw = angleTo(this.pos.x, this.pos.z, tpos.x, tpos.z);
    } else {
      // stop cleanly to shoot/strike
      this.path.length = 0;
      this.pathIdx = 0;
      this.vel.multiplyScalar(Math.pow(0.05, dt));
      this.targetYaw = angleTo(this.pos.x, this.pos.z, tpos.x, tpos.z);
      if (this.stats.range === 0) {
        this.attackTarget(target, time);
      } else if (this.attackCooldown <= 0) {
        this.fireAt(target, time);
        this.attackCooldown = this.stats.attackSpeed;
      }
    }
  }

  /** Path to a walkable point just outside a building footprint. */
  private buildingApproach(tx: number, tz: number, radius: number, stopRange: number): { x: number; z: number }[] {
    const stand = Math.max(radius + MELEE_ATTACK_RANGE, stopRange - 0.1);
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2;
      const px = tx + Math.cos(angle) * stand;
      const pz = tz + Math.sin(angle) * stand;
      if (!this.ctx.isWalkable(px, pz, this.owner)) continue;
      const pts = this.ctx.findPath(this.pos.x, this.pos.z, px, pz, this.owner);
      if (pts.length > 0) {
        const last = pts[pts.length - 1];
        if (Math.hypot(last.x - px, last.z - pz) > 0.05) pts.push({ x: px, z: pz });
        return pts;
      }
      // Same-cell stand point: pathfind returns [] even though the unit only
      // needs to step a few tenths into attack range.
      if (Math.hypot(px - this.pos.x, pz - this.pos.z) > 0.1) return [{ x: px, z: pz }];
    }
    return [];
  }

  /** Damage of one blow or shot, before the target's armour. */
  private blow(): number {
    return this.stats.attack * this.attackMultiplier * (this.heartened > 0 ? HEARTENED_ATTACK : 1);
  }

  private attackTarget(target: any, time: number): void {
    if (this.attackCooldown <= 0) {
      let dmg = this.blow();
      // A rider at the end of a gallop strikes with the horse's weight, once; then the melee is a melee.
      if (this.chargeRun >= CHARGE_RUN) dmg *= CHARGE_BLOW;
      this.chargeRun = 0;
      this.ctx.resolveDamage(this.id, target.id, dmg, this, this.stats.damageType);
      this.attackCooldown = this.stats.attackSpeed;
    }
    void time;
  }

  private fireAt(target: any, time: number): void {
    const pKind = shotOf(this.stats.projectile, this.tag ?? '');
    const from = { x: this.pos.x, y: this.pos.y + 0.8, z: this.pos.z };
    const to = { x: target.pos.x, y: target.pos.y + 0.5, z: target.pos.z };
    const arc =
      pKind === 'howitzer_shell' || pKind === 'nuclear'
        ? 1
        : pKind === 'arrow'
          ? 0.25
          : pKind === 'sling_stone'
            ? 0.4
            : 0;
    const speed =
      pKind === 'bullet' ? 40 : pKind === 'tracer' ? 60 : pKind === 'arrow' ? 34 : pKind === 'sling_stone' ? 26 : 28;
    this.ctx.spawnProjectile({
      from,
      target: to,
      speed,
      damage: this.blow(),
      kind: pKind,
      owner: this.owner,
      shooterId: this.id,
      area: this.stats.area,
      arc,
      trail: pKind === 'tracer' ? 'tracer' : undefined,
      targetId: target.id,
      damageType: this.stats.damageType,
      attackerKind: this.kind,
      bonusVs: this.stats.bonusVs,
    });
    this.ctx.fired?.(this);
    // Gunpowder flash only: an arrow or a sling stone does not ignite at the muzzle.
    if (projectileHasMuzzleFlash(pKind)) {
      const angle = facingRotation(this.yaw);
      const muzzle = {
        x: 0.28 * Math.cos(angle) + 0.62 * Math.sin(angle),
        y: 0.9,
        z: -0.28 * Math.sin(angle) + 0.62 * Math.cos(angle),
      };
      this.ctx.particles?.emitGunFlash(
        this.pos.x + muzzle.x,
        this.pos.y + muzzle.y,
        this.pos.z + muzzle.z,
        pKind === 'howitzer_shell',
      );
    }
    void time;
  }

  private updateGather(order: Order, dt: number): void {
    // if the load is full, deliver before continuing to harvest
    if (this.carryCount() >= this.carryCapacity) {
      const current = this.orderQueue[0];
      this.deliverOrder();
      if (this.orderQueue[0] === current) {
        this.noDropsiteTimer += dt;
        if (this.noDropsiteTimer > NO_DROPSITE_GIVEUP) this.notifyBlocked('no-dropsite');
      } else {
        this.noDropsiteTimer = 0;
      }
      return;
    }
    // A bank that just stranded this worker is skipped while the grace window lasts (issue 378).
    if (order.entityId === this.failedGatherNodeId && this.orderTime < this.failedGatherUntil) {
      if (this.tryAlternativeGatherNode(order)) return;
    }
    // the target can be a resource node or a farm (building)
    let node: any = this.ctx.resourceNodes.get(order.entityId!);
    if ((!node || node.depleted || node.dead) && this.ctx.buildings.has(order.entityId!)) {
      const bld = this.ctx.buildings.get(order.entityId!);
      if (bld && !bld.dead && bld.constructionComplete && bld.isFarm && bld.foodAmount > 0) {
        node = { pos: bld.pos, amount: bld.foodAmount, resource: 'food', farm: bld };
      }
    }
    if (!node || node.dead) {
      if (this.keepFarming(order)) return;
      // nonexistent or dead target: move on to a nearby node of the same kind, as AoE villagers do,
      // and deliver the partial load if there is any
      if (this.retargetNearbyGather(order)) {
        if (this.carryCount() > 0) this.deliverOrder();
        return;
      }
      if (this.carryCount() > 0) {
        this.deliverOrder();
      } else {
        this.finishOrder();
      }
      return;
    }
    if (node.amount !== undefined && node.amount <= 0) {
      // depleted target: remove the real node (or mark the farm) and deliver
      if (node.farm) {
        node.farm.foodAmount = 0;
      } else if (typeof node.subtract === 'function') {
        node.subtract(0);
      }
      if (!node.farm && this.retargetNearbyGather(order)) {
        if (this.carryCount() > 0) this.deliverOrder();
        return;
      }
      if (this.carryCount() > 0) {
        this.deliverOrder();
      } else {
        this.finishOrder();
      }
      return;
    }
    const dx = node.pos.x - this.pos.x;
    const dz = node.pos.z - this.pos.z;
    const dist = Math.sqrt(dx * dx + dz * dz);
    const harvestRange = gatherRangeFor(node);

    if (dist > harvestRange) {
      if (this.pathIdx >= this.path.length && this.repathTimer <= 0) {
        this.setPath(node.pos.x, node.pos.z);
        this.repathTimer = 0.9;
      }
      if (this.pathIdx >= this.path.length) {
        // no route: only close in over a validated direct segment
        if (this.directStep(node.pos.x, node.pos.z, harvestRange)) return;
        // Last resort for nodes whose blocked footprint pushed the A* endpoint
        // outside harvest range: path to a stand point inside range instead.
        if (!this.approachTried) {
          this.approachTried = true;
          const standRadius = gatherStandRangeFor(node);
          const pts = this.ctx.findApproachPath(
            this.pos.x,
            this.pos.z,
            node.pos.x,
            node.pos.z,
            standRadius,
            this.owner,
            gatherApproachFor(node, this.id, true),
          );
          if (pts.length > 0) {
            this.followApproachPath(pts);
            return;
          }
        }
        this.vel.multiplyScalar(Math.pow(0.02, dt));
        this.noRouteTimer += dt;
        if (this.noRouteTimer > NO_ROUTE_GIVEUP_ECONOMY) {
          if (this.tryAlternativeGatherNode(order)) return;
          this.notifyNoRoute();
          this.abandonGatherOrder();
        }
      }
      return;
    }
    this.vel.multiplyScalar(Math.pow(0.05, dt));
    this.targetYaw = angleTo(this.pos.x, this.pos.z, node.pos.x, node.pos.z);
    this.spreadAtWork(node.pos, harvestRange - GATHER_RING_MARGIN);
    if (!node.farm) this.rememberGatherNode(node);

    this.gatherTimer += dt;
    const interval = 1.4;
    if (this.gatherTimer >= interval) {
      this.gatherTimer = 0;
      if (!this.currentResource) this.currentResource = node.resource;
      const rate = this.getGatherRate(node.resource as keyof Resources);
      const amount = Math.min(rate, node.amount, this.carryCapacity - this.carryCount());
      if (amount <= 0) return;
      if (node.farm) {
        node.amount -= amount;
        node.farm.foodAmount = node.amount;
      } else if (typeof node.subtract === 'function') {
        node.subtract(amount);
      } else {
        node.amount -= amount;
      }
      this.gatherCarry[node.resource as keyof Resources] += amount;
      const kind = node.farm ? 'farm' : (node.kind as ResourceKind | undefined);
      if (kind) {
        this.harvestCarry[kind] = (this.harvestCarry[kind] ?? 0) + amount;
      }
      // Axe for wood, pick for stone/silver. Fishing, hunting and fields are silent: they used to play the
      // axe too, a «tic» every 1.4 s per worker all match long.
      const stroke = { x: node.pos.x, z: node.pos.z, owner: this.owner };
      if (node.resource === 'wood') this.ctx.event?.('fx:wood', stroke);
      else if (node.resource === 'silver' || node.resource === 'stone') this.ctx.event?.('fx:mine', stroke);
      // gather effect according to the resource
      if (node.resource === 'wood') {
        this.ctx.particles?.emit({
          x: node.pos.x,
          y: node.pos.y + 0.5,
          z: node.pos.z,
          count: 3,
          color: 0x8a6a3a,
          kind: 'spark',
          speed: 0.7,
          life: 0.45,
          size: 0.9,
          spread: 0.6,
        });
      } else if (node.resource === 'silver' || node.resource === 'stone') {
        this.ctx.particles?.emit({
          x: node.pos.x,
          y: node.pos.y + 0.5,
          z: node.pos.z,
          count: 3,
          color: 0xffd27a,
          kind: 'spark',
          speed: 0.9,
          life: 0.35,
          size: 0.8,
          spread: 0.7,
        });
      } else {
        this.ctx.particles?.emit({
          x: node.pos.x,
          y: node.pos.y + 0.5,
          z: node.pos.z,
          count: 2,
          color: 0x9bbf6a,
          kind: 'dust',
          speed: 0.6,
          life: 0.5,
          size: 1.1,
        });
      }
      if (this.carryCount() >= this.carryCapacity) {
        this.deliverOrder();
      }
    }
  }

  /**
   * Kind and place of the node this unit is working or heading to, so a replacement can be found
   * when it runs out. Kept in step with the current gather order (`startOrder`) and written again
   * when the worker reaches the node.
   */
  lastGather: GatherAnchor | null = null;

  /**
   * The last thing this worker gathered from (a node, or a chacra as `farm`). Unlike `lastGather` it survives a
   * walk or a work turn, so a player's worker goes back to its trade when the job in between ends.
   */
  lastJob: GatherAnchor | null = null;

  /** A human player's worker keeps itself busy; the AI seats plan their own economy. */
  private keepsWorking(): boolean {
    const player = this.ctx.players[this.owner];
    return this.kind === UnitKind.WORKER && !!player && !player.isAI;
  }

  /**
   * The nearest live node of the anchor's kind within `radius` of it that this worker can reach: one with room
   * first for the fishing banks, and one nobody works yet for the rest, so a crew spreads over a grove. A bush
   * and an animal stand in for each other; a fisher stays a fisher.
   */
  private nodeLike(anchor: GatherAnchor, radius = GATHER_RETARGET_RADIUS): GatherNodeRef | null {
    const kinds = WILD_FOOD.has(anchor.kind) ? WILD_FOOD : new Set([anchor.kind]);
    const options: { node: GatherNodeRef; d: number; room: boolean }[] = [];
    for (const node of this.ctx.resourceNodes.values() as Iterable<GatherNodeRef>) {
      if (node.id === anchor.id || node.dead || node.depleted || !node.kind || !kinds.has(node.kind)) continue;
      if (node.amount !== undefined && node.amount <= 0) continue;
      if (this.fishingNodeBlocked(node)) continue;
      const d = distance2D(anchor.x, anchor.z, node.pos.x, node.pos.z);
      if (d >= radius) continue;
      options.push({ node, d, room: node.kind === 'fishing' ? this.fishingNodeHasRoom(node) : !this.nodeTaken(node) });
    }
    options.sort((a, b) => (a.room === b.room ? 0 : a.room ? -1 : 1) || a.d - b.d);
    // A bank whose shore is blocked by a building is no replacement: the worker would walk at the wall and
    // abandon the order. Checked in order of preference, since each check is a search.
    return options.slice(0, NODE_CHOICES).find(({ node }) => this.canReachNode(node))?.node ?? null;
  }

  private nodeTaken(node: GatherNodeRef): boolean {
    return this.ctx
      .unitsNear(node.pos.x, node.pos.z, 32)
      .some(
        (u) =>
          u !== this &&
          !u.dead &&
          u.owner === this.owner &&
          u.orderQueue.some((o) => o.kind === OrderKind.GATHER && o.entityId === node.id),
      );
  }

  /** Whether this worker can go and work a node now: safe, reachable, and not the one that just stranded it. */
  canWork(node: GatherNodeRef): boolean {
    return !this.justFailed(node.id) && !this.dangerOnTheWay(node.pos.x, node.pos.z) && this.canReachNode(node);
  }

  private justFailed(id: number): boolean {
    return id === this.failedGatherNodeId && this.orderTime < this.failedGatherUntil;
  }

  private canReachNode(node: GatherNodeRef): boolean {
    return this.ctx.reachableToNode(
      this.pos.x,
      this.pos.z,
      node.pos.x,
      node.pos.z,
      node.kind === 'fishing' ? HARVEST_STAND_RANGE : gatherStandRangeFor(node),
      this.owner,
      node.kind === 'fishing' ? fishingApproach() : gatherApproachFor(node, this.id, true),
    );
  }

  /** Send the current gather order to another target, with a fresh approach. */
  private redirectGather(order: Order, id: number): void {
    order.entityId = id;
    this.path.length = 0;
    this.pathIdx = 0;
    this.approachTried = false;
    this.noRouteTimer = 0;
  }

  /**
   * Point a gather order at the nearest live node of its kind when the one being worked runs out (within
   * GATHER_RETARGET_RADIUS of it), as AoE villagers do. Returns false when there is none, so the order ends.
   * An AI seat's workers only do it at the fishing banks: it reassigns the others itself.
   */
  private retargetNearbyGather(order: Order): boolean {
    const last = this.lastGather;
    if (!last || (last.kind !== 'fishing' && !this.keepsWorking())) return false;
    const next = this.nodeLike({ ...last, id: order.entityId ?? last.id });
    if (!next) return false;
    this.redirectGather(order, next.id);
    this.rememberGatherNode(next);
    return true;
  }

  /** Whether someone else of this player already tends a chacra. */
  private farmTaken(farm: { id: number }): boolean {
    for (const u of this.ctx.entitiesById.values())
      if (
        u !== this &&
        !u.dead &&
        u.owner === this.owner &&
        u.orderQueue?.some((o: Order) => o.kind === OrderKind.GATHER && o.entityId === farm.id)
      )
        return true;
    return false;
  }

  /** The chacra this worker tends ran out: sow it again if the player lets it and can pay, or take a free one near. */
  private keepFarming(order: Order): boolean {
    if (!this.keepsWorking()) return false;
    const farm = this.ctx.buildings.get(order.entityId!);
    if (!farm?.isFarm || farm.owner !== this.owner || !farm.constructionComplete) return false;
    if (!farm.dead && this.ctx.replantFarm?.(farm.id, this.owner)) return true;
    const next = this.freeFarmNear(farm.pos.x, farm.pos.z);
    if (next === null) return false;
    this.redirectGather(order, next);
    this.rememberJob(next);
    return true;
  }

  private freeFarmNear(x: number, z: number): number | null {
    let best: number | null = null;
    let bestD = GATHER_RETARGET_RADIUS;
    for (const b of this.ctx.buildings.values()) {
      if (!b.isFarm || b.dead || b.owner !== this.owner || !b.constructionComplete || b.foodAmount <= 0) continue;
      const d = distance2D(x, z, b.pos.x, b.pos.z);
      if (d >= bestD || this.farmTaken(b)) continue;
      best = b.id;
      bestD = d;
    }
    return best;
  }

  /**
   * Where this worker's trade goes on: its old node or chacra, or the nearest one like it. Too far from the old
   * place it looks around itself instead, and never crosses the map alone.
   */
  private jobTarget(): number | null {
    const job = this.lastJob;
    if (!job) return null;
    if (distance2D(this.pos.x, this.pos.z, job.x, job.z) > JOB_RETURN_REACH) {
      if (job.kind === 'farm') return this.freeFarmNear(this.pos.x, this.pos.z);
      return this.nodeLike({ ...job, x: this.pos.x, z: this.pos.z })?.id ?? null;
    }
    if (job.kind === 'farm') {
      const farm = this.ctx.buildings.get(job.id);
      if (farm && !farm.dead && farm.owner === this.owner && !this.farmTaken(farm)) {
        if (farm.foodAmount > 0 || this.ctx.replantFarm?.(farm.id, this.owner)) return farm.id;
      }
      return this.freeFarmNear(job.x, job.z);
    }
    const node = this.ctx.resourceNodes.get(job.id) as GatherNodeRef | undefined;
    const live = node && !node.dead && !node.depleted && (node.amount === undefined || node.amount > 0);
    if (live && !this.justFailed(node.id) && this.canReachNode(node)) return node.id;
    return (this.nodeLike(job) ?? this.nodeLike(job, JOB_RETURN_REACH))?.id ?? null;
  }

  /** Go back to the last trade when nothing else is ordered. False when there is none, or nowhere to do it. */
  resumeJob(): boolean {
    if (!this.keepsWorking() || this.orderQueue.length > 0) return false;
    const target = this.jobTarget();
    if (target === null) return false;
    const work = this.ctx.resourceNodes.get(target) ?? this.ctx.buildings.get(target);
    if (work && this.dangerOnTheWay(work.pos.x, work.pos.z)) return false;
    this.takeJob(target, work?.resource ?? 'food');
    return true;
  }

  /** Go to work at a node or a chacra, leaving a load of another resource at the store on the way. */
  takeJob(target: number, resource: keyof Resources): void {
    const load = this.carryCount() > 0 ? this.carriedResource() : null;
    const store = load && load !== resource ? this.findDropsite(load) : null;
    if (store) this.issueOrder({ kind: OrderKind.DELIVER, entityId: store.id });
    this.issueOrder({ kind: OrderKind.GATHER, entityId: target }, !store);
  }

  /** A fishing bank that just stranded this worker is skipped while its grace window lasts. */
  private fishingNodeBlocked(node: GatherNodeRef): boolean {
    return node.kind === 'fishing' && this.justFailed(node.id);
  }

  /** True when a fishing bank still has a free fisher slot (AoE-style crowd control). */
  private fishingNodeHasRoom(node: GatherNodeRef): boolean {
    if (node.kind !== 'fishing') return true;
    let count = 0;
    for (const other of this.ctx.unitsNear(node.pos.x, node.pos.z, 32)) {
      if (other.dead || other.owner !== this.owner) continue;
      if (other.orderQueue.some((o) => o.kind === OrderKind.GATHER && o.entityId === node.id)) count++;
    }
    return count < FISHERS_PER_GROUND;
  }

  /**
   * A node whose free stand points are taken (or blocked by other props) should not
   * cost the whole gather order: switch to the nearest reachable node of the same
   * resource, as AoE does. Only runs after the route grace expires, so the extra
   * approach searches are rare.
   */
  private tryAlternativeGatherNode(order: Order): boolean {
    const current = this.ctx.resourceNodes.get(order.entityId!) as GatherNodeRef | undefined;
    if (!current) return false;
    const options: { node: GatherNodeRef; d: number; room: boolean }[] = [];
    for (const node of this.ctx.resourceNodes.values() as Iterable<GatherNodeRef>) {
      if (node.id === current.id || node.dead || node.depleted) continue;
      if (node.resource !== current.resource) continue;
      // A fisher stays a fisher: never switch a fishing order to a berry bush (or a farm order to fish).
      if (current.kind && node.kind !== current.kind) continue;
      if (node.amount !== undefined && node.amount <= 0) continue;
      if (this.fishingNodeBlocked(node)) continue;
      options.push({
        node,
        d: distance2D(this.pos.x, this.pos.z, node.pos.x, node.pos.z),
        room: this.fishingNodeHasRoom(node),
      });
    }
    // A bank with a free slot first, then the closest reachable one.
    options.sort((a, b) => (a.room === b.room ? 0 : a.room ? -1 : 1) || a.d - b.d);
    for (const { node, d } of options) {
      const opts = gatherApproachFor(node, this.id, true);
      if (
        !this.ctx.reachableToNode(
          this.pos.x,
          this.pos.z,
          node.pos.x,
          node.pos.z,
          gatherStandRangeFor(node),
          this.owner,
          opts,
        )
      )
        continue;
      if (d <= gatherRangeFor(node)) {
        order.entityId = node.id;
        this.path.length = 0;
        this.pathIdx = 0;
        this.approachTried = false;
        this.noRouteTimer = 0;
        return true;
      }
      const pts = this.ctx.findApproachPath(
        this.pos.x,
        this.pos.z,
        node.pos.x,
        node.pos.z,
        gatherStandRangeFor(node),
        this.owner,
        opts,
      );
      if (pts.length === 0) continue;
      order.entityId = node.id;
      this.approachTried = false;
      this.followApproachPath(pts);
      return true;
    }
    return false;
  }

  private carryCount(): number {
    return this.gatherCarry.food + this.gatherCarry.wood + this.gatherCarry.silver + this.gatherCarry.stone;
  }

  /**
   * Drop a gather order that cannot make progress. Unlike `finishOrder`, a worker holding
   * a load queues the delivery first instead of standing idle with it (issue 378).
   */
  private abandonGatherOrder(): void {
    const failed = this.orderQueue[0]?.entityId;
    if (failed !== undefined) {
      this.failedGatherNodeId = failed;
      this.failedGatherUntil = this.orderTime + FAILED_GATHER_MEMORY;
    }
    this.orderQueue.shift();
    if (this.carryCount() > 0) this.deliverOrder();
    if (this.orderQueue.length > 0) this.startOrder();
  }

  private deliverOrder(): void {
    const res = this.carryCount() > 0 ? this.carriedResource() : null;
    if (!res) return;
    const dropsite = this.findDropsite(res);
    if (dropsite) {
      this.orderQueue.unshift({ kind: OrderKind.DELIVER, entityId: dropsite.id });
      this.setPath(dropsite.pos.x, dropsite.pos.z);
      this.currentResource = res;
      this.noDropsiteTimer = 0;
    }
    // no dropsite: keep the load and stay waiting
  }

  private findDropsite(resource: keyof Resources): any | null {
    let best: any | null = null;
    let bestD = Infinity;
    for (const b of this.ctx.buildings.values()) {
      if (b.owner !== this.owner) continue;
      if (!b.isDropsite || !b.dropTypes?.includes(resource)) continue;
      const d = distance2D(this.pos.x, this.pos.z, b.pos.x, b.pos.z);
      if (d < bestD) {
        bestD = d;
        best = b;
      }
    }
    return best;
  }

  private updateDeliver(order: Order, dt: number): void {
    const dropsite = this.ctx.buildings.get(order.entityId!);
    if (!dropsite || dropsite.dead) {
      // dropsite destroyed: re-find another dropsite for the current load
      const res = this.currentResource ?? 'food';
      const alt = this.findDropsite(res);
      if (alt) {
        order.entityId = alt.id;
        this.setPath(alt.pos.x, alt.pos.z);
        return;
      }
      // no dropsite: keep the load and wait
      this.vel.multiplyScalar(Math.pow(0.05, dt));
      return;
    }
    const dx = dropsite.pos.x - this.pos.x;
    const dz = dropsite.pos.z - this.pos.z;
    const dist = Math.sqrt(dx * dx + dz * dz);
    // approach radius scales with the building: a large dropsite (e.g. the center)
    // is reachable from further out, and the fixed 2.4 range used to force units
    // into its blocked footprint
    const deliverRange = (dropsite.radius ?? 1) + 1.4;
    if (dist > deliverRange) {
      if (this.pathIdx >= this.path.length && this.repathTimer <= 0) {
        this.setPath(dropsite.pos.x, dropsite.pos.z);
        this.repathTimer = 0.8;
      }
      if (this.pathIdx >= this.path.length) {
        if (this.directStep(dropsite.pos.x, dropsite.pos.z, deliverRange)) return;
        this.vel.multiplyScalar(Math.pow(0.02, dt));
        this.noRouteTimer += dt;
        if (this.noRouteTimer > NO_ROUTE_GIVEUP) this.notifyNoRoute();
      }
      return;
    }
    this.vel.multiplyScalar(Math.pow(0.05, dt));
    // delivery
    this.ctx.gather(dropsite.id, this.id, 0, this.currentResource ?? 'food');
    for (const k of ['food', 'wood', 'silver', 'stone'] as const) {
      if (this.gatherCarry[k] > 0) {
        this.ctx.gather(dropsite.id, this.id, this.gatherCarry[k], k);
        this.gatherCarry[k] = 0;
      }
    }
    for (const [kind, amount] of Object.entries(this.harvestCarry) as [HarvestSource, number][]) {
      this.ctx.recordHarvest(this.owner, kind, amount);
    }
    this.harvestCarry = {};
    this.currentResource = null;
    this.finishOrder();
  }

  private updateBuild(order: Order, dt: number): void {
    const bld = this.ctx.buildings.get(order.entityId!);
    if (!bld || bld.dead || bld.constructionComplete) {
      this.finishOrder();
      if (bld && !bld.dead && bld.constructionComplete) this.followUpAfterBuild(bld);
      return;
    }
    const dx = bld.pos.x - this.pos.x;
    const dz = bld.pos.z - this.pos.z;
    const dist = Math.sqrt(dx * dx + dz * dz);
    if (dist > bld.radius + BUILD_REACH_PAD) {
      if (this.pathIdx >= this.path.length && this.repathTimer <= 0) {
        this.setPath(bld.pos.x, bld.pos.z);
        this.repathTimer = 0.7;
      }
      if (this.pathIdx >= this.path.length) {
        if (this.directStep(bld.pos.x, bld.pos.z, bld.radius + BUILD_REACH_PAD)) return;
        if (!this.buildApproachTried) {
          this.buildApproachTried = true;
          const pts = this.buildingApproach(bld.pos.x, bld.pos.z, bld.radius, bld.radius + BUILD_REACH_PAD);
          if (pts.length > 0) {
            this.path = pts;
            this.pathIdx = 0;
            this.repathTimer = 0.7;
            this.noRouteTimer = 0;
            if (pts.length > 1) this.advanceToNextWaypoint();
            return;
          }
        }
        this.vel.multiplyScalar(Math.pow(0.02, dt));
        this.noRouteTimer += dt;
        if (this.noRouteTimer > NO_ROUTE_GIVEUP) this.notifyNoRoute();
      }
      return;
    }
    this.vel.multiplyScalar(Math.pow(0.05, dt));
    this.spreadAtWork(bld.pos, bld.radius + BUILD_REACH_PAD - BUILD_RING_MARGIN);
    bld.addBuildProgress(this.buildEfficiency * dt);
    this.targetYaw = angleTo(this.pos.x, this.pos.z, bld.pos.x, bld.pos.z);
  }

  /** What a new store was raised for: the nearest node it takes, of the builder's own trade when there is one. */
  private nodeByStore(bld: any): number | null {
    if (!bld.isDropsite) return null;
    let best: GatherNodeRef | null = null;
    let bestScore = Infinity;
    for (const node of this.ctx.resourceNodes.values() as Iterable<GatherNodeRef>) {
      if (node.dead || node.depleted || (node.amount !== undefined && node.amount <= 0)) continue;
      if (!bld.dropTypes?.includes(node.resource)) continue;
      const d = distance2D(bld.pos.x, bld.pos.z, node.pos.x, node.pos.z);
      if (d > bld.radius + STORE_WORK_REACH) continue;
      const mine = this.lastJob?.kind === node.kind;
      // With a trade of its own the builder only stays for that; without one it takes whatever is nearest.
      if (this.lastJob && !mine) continue;
      const score = d + (this.nodeTaken(node) ? 4 : 0);
      if (score >= bestScore || !this.canReachNode(node)) continue;
      best = node;
      bestScore = score;
    }
    return best?.id ?? null;
  }

  /**
   * A human player's builder with nothing queued keeps working, as in AoE: it delivers the load it was
   * carrying, then farms the field it just prepared (when nobody else does), works by the store it just raised,
   * goes back to its trade or helps the nearest unfinished building of its owner. AI seats keep their own
   * economy planning, so their simulations are unchanged.
   */
  private followUpAfterBuild(bld: any): void {
    if (this.kind !== UnitKind.WORKER || this.orderQueue.length > 0) return;
    if (this.ctx.players[this.owner]?.isAI) return;
    const ownField = bld.isFarm && bld.owner === this.owner && bld.foodAmount > 0 && !this.farmTaken(bld);
    const work = ownField ? (bld.id as number) : (this.nodeByStore(bld) ?? this.jobTarget());
    if (this.carryCount() > 0) {
      this.deliverOrder();
      if (work !== null) this.orderQueue.push({ kind: OrderKind.GATHER, entityId: work });
      if (this.orderQueue.length > 0) {
        this.startOrder();
        return;
      }
    } else if (work !== null) {
      this.issueOrder({ kind: OrderKind.GATHER, entityId: work });
      return;
    }
    let next: any = null;
    let best = BUILD_FOLLOWUP_RADIUS;
    for (const other of this.ctx.buildings.values()) {
      if (other.owner !== this.owner || other.dead || other.constructionComplete) continue;
      const d = distance2D(this.pos.x, this.pos.z, other.pos.x, other.pos.z);
      if (d < best) {
        best = d;
        next = other;
      }
    }
    if (next) this.issueOrder({ kind: OrderKind.BUILD, entityId: next.id });
  }

  private updateConstruct(order: Order, dt: number): void {
    void order;
    void dt;
    this.finishOrder();
  }

  private updateGarrison(order: Order, dt: number): void {
    const bld = this.ctx.buildings.get(order.entityId!);
    if (!bld || bld.dead) {
      this.finishOrder();
      return;
    }
    const dx = bld.pos.x - this.pos.x;
    const dz = bld.pos.z - this.pos.z;
    const dist = Math.sqrt(dx * dx + dz * dz);
    if (dist < bld.radius + 0.4) {
      const capacity = bld.stats?.garrisons ?? 0;
      if (bld.garrisonedIds.length < capacity) {
        bld.garrisonUnit(this.id, this.owner);
        this.garrisonedIn = bld.id;
        if (this.view) this.view.setVisible(false);
        this.finishOrder();
      } else {
        // building full: stay nearby waiting
        this.vel.multiplyScalar(Math.pow(0.05, dt));
      }
    } else {
      if (this.repathTimer <= 0) {
        this.setPath(bld.pos.x, bld.pos.z);
        this.repathTimer = 0.6;
      }
      if (this.pathIdx >= this.path.length) {
        if (this.directStep(bld.pos.x, bld.pos.z, bld.radius + 0.4)) return;
        this.vel.multiplyScalar(Math.pow(0.02, dt));
        this.noRouteTimer += dt;
        if (this.noRouteTimer > NO_ROUTE_GIVEUP) this.notifyNoRoute();
      }
    }
  }

  private updatePatrol(_dt: number): void {
    if (this.pathIdx >= this.path.length) {
      const first = this.orderQueue[0];
      if (first && first.target) {
        // ping-pong between origin and destination
        const next = first.origin ?? { x: this.pos.x, z: this.pos.z };
        this.setPath(next.x, next.z);
        if (first.origin) {
          // we already have the origin: toggle
          const tmp = first.origin;
          first.origin = { ...first.target };
          first.target = { ...tmp };
        }
      }
    }
  }

  /**
   * Walk toward (x, z) and report arrival within `reach`. Shared by the merchant's legs; the path is an
   * approach path so a blocked target (a store, a pyramid) is reached at its edge.
   */
  private approachPoint(x: number, z: number, reach: number): boolean {
    if (distance2D(this.pos.x, this.pos.z, x, z) <= reach) {
      // Arrived: drop the rest of the path, or the stuck check would re-route a merchant waiting at the
      // store toward the order's target (the partner).
      this.path.length = 0;
      this.pathIdx = 0;
      return true;
    }
    if (this.pathIdx >= this.path.length && this.repathTimer <= 0) {
      this.repathTimer = 0.8;
      const approach = this.ctx.findApproachPath(this.pos.x, this.pos.z, x, z, Math.max(0.5, reach - 0.6), this.owner);
      // Open ground (the partner's stand point) takes a plain path.
      const pts = approach.length > 0 ? approach : this.ctx.findPath(this.pos.x, this.pos.z, x, z, this.owner);
      if (pts.length > 0) {
        this.path = pts;
        this.pathIdx = 0;
        if (pts.length > 1) this.advanceToNextWaypoint();
      }
    }
    return false;
  }

  /**
   * A merchant's round trip, repeated while the partner takes the surplus: load it at the store, carry it to
   * the partner, barter, bring the goods back and unload them. Nothing is lost: a trip with no deal at the
   * end brings the surplus home again.
   */
  private updateBarter(order: Order): void {
    const leg = order.barter;
    const goal = order.target;
    if (!leg || !goal) {
      this.finishOrder();
      return;
    }
    const store = this.barterStore(order);
    if (leg.stage === 'go') {
      if (!this.approachPoint(goal.x, goal.z, BARTER_REACH)) return;
      const carried = Object.entries(leg.load).find(([, v]) => (v ?? 0) > 0) as [keyof Resources, number] | undefined;
      const back = carried ? this.ctx.barterAt?.(this.owner, leg.heritageId, carried[0], carried[1]) : null;
      if (back) leg.load = back;
      leg.stage = 'back';
      this.path = [];
      this.repathTimer = 0;
      return;
    }
    if (!store) {
      // The store is gone: unload at once (in the field) and stop trading.
      this.ctx.adjustStock?.(this.owner, leg.load);
      leg.load = {};
      this.finishOrder();
      return;
    }
    if (!this.approachPoint(store.pos.x, store.pos.z, (store.radius ?? 1) + 1.4)) return;
    if (leg.stage === 'back') {
      this.ctx.adjustStock?.(this.owner, leg.load);
      leg.load = {};
      leg.stage = 'load';
    }
    // At the store: load the next trip's surplus, or wait for it; stop once the partner takes nothing more.
    const offer = this.ctx.barterOffer?.(this.owner, leg.heritageId);
    if (!offer) {
      this.finishOrder();
      return;
    }
    const stock = this.ctx.getPlayer(this.owner)?.resources;
    if (!stock || stock[offer.resource] < offer.amount) return;
    this.ctx.adjustStock?.(this.owner, { [offer.resource]: -offer.amount });
    leg.load = { [offer.resource]: offer.amount };
    leg.stage = 'go';
    this.path = [];
    this.repathTimer = 0;
  }

  /** The merchant's store: the order's own, or else the nearest standing store that takes food. */
  private barterStore(order: Order): { id: number; pos: { x: number; z: number }; radius?: number } | null {
    const own = order.entityId === undefined ? undefined : this.ctx.buildings.get(order.entityId);
    if (own && !own.dead && own.owner === this.owner && own.constructionComplete) return own;
    let best: any = null;
    let bestD = Infinity;
    for (const b of this.ctx.buildings.values()) {
      if (b.dead || b.owner !== this.owner || !b.constructionComplete || !b.dropTypes?.includes('food')) continue;
      const d = distance2D(this.pos.x, this.pos.z, b.pos.x, b.pos.z);
      if (d < bestD) {
        best = b;
        bestD = d;
      }
    }
    if (best) order.entityId = best.id;
    return best;
  }

  private updateTrade(order: Order): void {
    const target = order.entityId === undefined ? undefined : this.ctx.buildings.get(order.entityId);
    if (!target || target.dead || target.owner !== this.owner) {
      this.finishOrder();
      return;
    }
    const dist = distance2D(this.pos.x, this.pos.z, target.pos.x, target.pos.z);
    const reach = (target.radius ?? 1) + 1.4;
    if (dist > reach) {
      if (this.pathIdx >= this.path.length && this.repathTimer <= 0) {
        this.repathTimer = 0.8;
        const pts = this.ctx.findApproachPath(
          this.pos.x,
          this.pos.z,
          target.pos.x,
          target.pos.z,
          Math.max(0.5, reach - 0.6),
          this.owner,
        );
        if (pts.length > 0) {
          this.path = pts;
          this.pathIdx = 0;
          if (pts.length > 1) this.advanceToNextWaypoint();
        }
      }
      return;
    }
    const origin = order.origin ?? { x: this.pos.x, z: this.pos.z };
    const route = distance2D(origin.x, origin.z, target.pos.x, target.pos.z);
    const income = tradeIncomeForDistance(route);
    if (income <= 0) {
      this.finishOrder();
      return;
    }
    this.ctx.tradeIncome(this.owner, income, target.pos.x, target.pos.z, origin);
    this.finishOrder();
  }

  private updateConvert(_order: Order, dt: number, time: number): void {
    const target = this.targetEntityId !== null ? this.ctx.entitiesById.get(this.targetEntityId) : null;
    if (!target || target.dead) {
      this.targetEntityId = null;
      this.finishOrder();
      return;
    }
    const dist = distance2D(this.pos.x, this.pos.z, target.pos.x, target.pos.z);
    if (dist > this.stats.range) {
      if (this.repathTimer <= 0) {
        this.setPath(target.pos.x, target.pos.z);
        this.repathTimer = 0.6;
      }
      this.convertProgress = 0;
      return;
    }
    this.vel.multiplyScalar(Math.pow(0.05, dt));
    this.targetYaw = angleTo(this.pos.x, this.pos.z, target.pos.x, target.pos.z);
    this.convertProgress += dt / 5;
    this.ctx.particles?.emit({
      x: target.pos.x,
      y: target.pos.y + 1,
      z: target.pos.z,
      count: 1,
      color: 0x66ffaa,
      kind: 'flare',
      speed: 0.2,
      life: 0.8,
      size: 1.4,
    });
    if (this.convertProgress >= 1) {
      // conversion: `team` is derived from `owner`, so reassigning owner is enough
      const from = target.owner;
      target.owner = this.owner;
      target.clearOrders?.();
      this.targetEntityId = null;
      this.ctx.event('unit:converted', { id: target.id, from, to: this.owner });
      this.finishOrder();
    }
    void time;
  }

  get maxCarry(): number {
    return this.carryCapacity;
  }

  setCarryCapacity(v: number): void {
    this.carryCapacity = v;
  }

  /** Snapshot the gameplay state (used by save/load). */
  toSave(): UnitSave {
    return {
      id: this.id,
      owner: this.owner,
      kind: this.kind,
      era: this.era,
      pos: { x: this.pos.x, y: this.pos.y, z: this.pos.z },
      yaw: this.yaw,
      hp: this.hp,
      orders: this.orderQueue.map((o) => ({
        ...o,
        barter: o.barter ? { ...o.barter, load: { ...o.barter.load } } : undefined,
      })),
      targetEntityId: this.targetEntityId,
      attackCooldown: this.attackCooldown,
      gatherCarry: { ...this.gatherCarry },
      harvestCarry: { ...this.harvestCarry },
      carryCapacity: this.carryCapacity,
      convertProgress: this.convertProgress,
      garrisonedIn: this.garrisonedIn,
      isConstructing: this.isConstructing,
      rallyPoint: this.rallyPoint,
      combatStance: this.combatStance,
      leashOrigin: this.leashOrigin ? { ...this.leashOrigin } : null,
      moveSpeedLimit: this.moveSpeedLimit,
      chargeRun: this.chargeRun,
      routed: this.routed,
      heartened: this.heartened || undefined,
      callCooldown: this.callCooldown || undefined,
      buildEfficiency: this.buildEfficiency,
      gatherMultiplier: this.gatherMultiplier,
      attackMultiplier: this.attackMultiplier,
      armorMultiplier: this.armorMultiplier,
      tag: this.tag,
      lastGather: this.lastGather ? { ...this.lastGather } : null,
      lastJob: this.lastJob ? { ...this.lastJob } : null,
      waits: this.waits,
    };
  }

  applySave(s: UnitSave): void {
    this.id = s.id;
    this.hp = s.hp;
    this.pos.set(s.pos.x, s.pos.y, s.pos.z);
    this.yaw = s.yaw;
    this.targetYaw = s.yaw;
    this.orderQueue = s.orders ?? [];
    this.targetEntityId = s.targetEntityId;
    this.attackCooldown = s.attackCooldown;
    this.gatherCarry = { ...s.gatherCarry };
    this.harvestCarry = { ...(s.harvestCarry ?? {}) };
    this.carryCapacity = s.carryCapacity;
    this.convertProgress = s.convertProgress;
    this.garrisonedIn = s.garrisonedIn;
    this.isConstructing = s.isConstructing;
    this.rallyPoint = s.rallyPoint;
    this.combatStance = s.combatStance ?? 'agresivo';
    this.leashOrigin = s.leashOrigin
      ? { ...s.leashOrigin }
      : this.combatStance === 'defensivo'
        ? { x: s.pos.x, z: s.pos.z }
        : null;
    this.chargeRun = s.chargeRun ?? 0;
    this.routed = s.routed ?? false;
    this.heartened = s.heartened ?? 0;
    this.callCooldown = s.callCooldown ?? 0;
    this.buildEfficiency = s.buildEfficiency;
    this.gatherMultiplier = s.gatherMultiplier;
    this.attackMultiplier = s.attackMultiplier;
    this.armorMultiplier = s.armorMultiplier;
    this.lastGather = s.lastGather ? { ...s.lastGather } : null;
    this.lastJob = s.lastJob ? { ...s.lastJob } : null;
    this.waits = s.waits ?? !this.lastJob;
    if (s.tag) this.tag = s.tag;
    this.applyHeroMight(false);
    this.view?.setPosition(this.pos.x, this.pos.y, this.pos.z);
    this.view?.setFacing(this.yaw);
    if (this.view) this.view.setVisible(this.garrisonedIn === null);
    this.view?.updateHealth(this.hp / this.maxHp);
  }

  /** The stats object `applyHeroMight` produced, so it is never applied twice to the same stats. */
  private mightyStats: UnitStats | null = null;

  /**
   * Give a named character the strength the legend tells of them (`heroMight`). Call once on freshly
   * computed stats: when the unit is spawned (`heal`), restored from a save or re-equipped for a new era.
   */
  applyHeroMight(heal: boolean): void {
    // Already applied to these stats: a second call must not compound the strength.
    if (this.stats === this.mightyStats) return;
    const stats = withHeroMight(this.stats, this.tag);
    if (stats === this.stats) return;
    this.mightyStats = stats;
    this.stats = stats;
    this.maxHp = stats.hp;
    this.hp = heal ? this.maxHp : Math.min(this.hp, this.maxHp);
  }
}
