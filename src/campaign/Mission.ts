import type { MissionContext } from './MissionContext';
import { unitSpacing, Unit } from '../entities/Unit';
import type { Building } from '../entities/Building';
import {
  FarewellShot,
  FarewellStop,
  MissionDef,
  MissionShelter,
  ObjectiveDef,
  ObjectiveKind,
  ObjectiveProgress,
  ObjState,
  TriggerDef,
  TriggerEffect,
  MissionPoint,
  MissionGoal,
  GoodBasket,
  GoodStock,
  isGoodShort,
  seatStartsWithBase,
} from './types';
import type { HeritageBuildingId } from '../model/defs/heritage';
import { BuildingKind, OrderKind, Resources, UnitKind } from '../core/types';
import { bus } from '../core/EventBus';
import { angleTo, distance2D } from '../util/math';
import { t } from '../i18n';
import { commanderFor } from '../model/defs/commanders';
import { BUILDING_DEFS } from '../model/defs/buildings';
import { splitSpeaker } from './dialogueLine';
import { isStoryBeat } from './storyBeat';
import { unitBaseKind, unitClassFor, unitTrainableInPeriod } from '../model/defs/units';
import { phaseOrder } from '../model/defs/sitePhases';
import type { MissionSave } from '../game/saveTypes';
import { CAMERA_PITCH } from '../core/cameraMath';
import { BattleGroups, type BattleMember } from './BattleGroups';
import { City } from './City';
import { Ammunition } from './Ammunition';
import { BURN_BAND, burnAt, type BurnPatch } from '../model/defs/hazards';
import { facing, formationSlots, slotToWorld } from './waveFormation';

/** Seconds between fire emissions. A shared tick keeps a burning skyline cheap and evenly paced. */
const FIRE_TICK = 0.12;
/** Seconds stones let go from a slope take to reach the ground below; `RollingRocks` draws them for as long. */
const ROCKS_ROLL = 1.7;
/** Seconds between two looks at who lies hidden, and between two bites of a grass fire. */
const COVER_TICK = 0.2;
/** Nearer than this a wall is no shelter: the man on the other side reaches over it. */
const SHELTER_MELEE = 3;
const BURN_TICK = 0.25;
/** Seconds between two looks at a siege's convoys and at the men who may leave their column. */
const SIEGE_TICK = 0.25;
/** A pack train falls to fighters this close, unless an enemy fighter stands within the guard distance (metres). */
const SIEGE_TAKE = 7;
const SIEGE_GUARD = 14;
const SIEGE_FIGHTERS: readonly string[] = ['infantry', 'ranged', 'cavalry'];
/** Tongues of flame each bite lights along the front. */
const BURN_TONGUES = 22;
/** The two effects that put men on the board. */
type WaveEffect = Extract<TriggerEffect, { type: 'wave' | 'reinforce' }>;

/** Seconds an idle worker waits on the ground of a task the player could call or pay for right now. */
const TASK_WAIT = 30;
/** Goals that ask for someone at a place: the player walks a unit there. */
const GO_THERE: ReadonlySet<ObjectiveDef['kind']> = new Set(['reach', 'inspect', 'canal_open', 'canal_closed']);

/** A hold that workers do with their hands on the ground: not a watch, nor a workshop's turn. */
function isWorkTurn(o: ObjectiveDef): boolean {
  return (
    o.kind === 'hold' && !!o.pos && !o.workAt && (o.unitKind === UnitKind.WORKER || !!o.raisesPhase || !!o.raisesBuild)
  );
}

/**
 * Work speed of a hold's crew: a second pair of hands helps, four give at most double (diminishing
 * returns), and the minimum crew is always 1x.
 */
function holdSpeed(crew: number, need: number): number {
  return Math.min(2, Math.sqrt(Math.max(1, crew) / Math.max(1, need)));
}

/**
 * Mission controller: evaluates objectives and triggers every frame,
 * spawns waves/reinforcements and declares victory or narrative defeat.
 */
export class Mission {
  def: MissionDef;
  ended = false;
  /** Set while the victory tick fires its closing triggers, so a `victory` effect cannot re-enter. */
  private winning = false;
  /** Result once `ended` is true: `true` won, `false` lost, `null` still running. */
  won: boolean | null = null;
  private game: MissionContext;
  private timer = 0;
  private started = false;
  private objState = new Map<string, ObjState>();
  private fired = new Set<string>();
  private lastFired = new Map<string, number>();
  /** Times each trigger has fired, so a repeating trigger can be capped (`maxFires`). */
  private fireCounts = new Map<string, number>();
  private spawnedCount = new Map<string, number>();
  private holdTimers = new Map<string, number>();
  /** Mission time at which each objective was activated (for `wait` beats). */
  private activatedAt = new Map<string, number>();
  /** Count of matching buildings standing when each `newOnly` build objective activated. */
  private buildBaseline = new Map<string, number>();
  private stalledHolds = new Set<string>();
  /** The objective the player focused from the HUD; null follows the automatic pick. */
  private focusId: string | null = null;
  /** Activations a one-shot trigger requested before their `requires` prerequisite completed. */
  private deferredActivations = new Map<string, boolean>();
  private delivered = new Map<string, number>();
  private fireTimer = 0;
  /** Fire ticks elapsed, so embers can be periodic without a second timer. */
  private fireTicks = 0;
  private onEnd: (win: boolean) => void;
  /** Formed enemy waves playing their period tactic (`waveFormation.ts`). */
  readonly battleGroups: BattleGroups;
  /** The living city, in the missions that build one. */
  readonly city: City | null;
  /** The cartridges the player's riflemen spend, in the missions that count them. */
  readonly ammunition: Ammunition | null;

  constructor(game: MissionContext, def: MissionDef, onEnd: (win: boolean) => void) {
    this.game = game;
    this.def = def;
    this.onEnd = onEnd;
    this.battleGroups = new BattleGroups(game);
    this.city = def.city
      ? new City(
          game,
          def.city,
          (id) => this.objState.get(id) === 'completed',
          (id) => this.isOpenOrDone(id),
          (kind) => this.isBuildingUnlocked(kind),
        )
      : null;
    this.ammunition = def.ammunition
      ? new Ammunition(def.ammunition, {
          units: () => this.game.units.values(),
          stock: () => this.game.players[0]!.resources,
          state: (id) => this.objState.get(id),
          resolve: (p) => this.resolvePoint(p),
          collected: (rounds, id) => void this.recordDelivery(def.ammunition!.resource, rounds, id),
        })
      : null;
    for (const o of def.objectives) this.objState.set(o.id, this.defaultState(o));
    if (def.layout?.site?.phase) game.setSitePhase(def.layout.site.phase);
  }

  private defaultState(o: ObjectiveDef): ObjState {
    return o.hidden || o.awaitsCall ? 'pendiente' : 'activo';
  }

  get activeObjectives(): { def: ObjectiveDef; state: ObjState }[] {
    return this.def.objectives
      .filter(
        (o) =>
          this.objState.get(o.id) === 'activo' ||
          this.objState.get(o.id) === 'completed' ||
          this.objState.get(o.id) === 'failed' ||
          // A pending call is listed only once every gate lets it start.
          (o.awaitsCall === true && this.canActivateObjective(o.id)),
      )
      .map((o) => ({ def: o, state: this.objState.get(o.id) as ObjState }));
  }

  /**
   * Ground markers of one objective, when it is open: `reach`/`hold` (the tutorial text "hasta la marca del
   * valle" only makes sense if the marker is drawn), a located `build`/`gather`, the canal gate, and each
   * unbuilt `network` node, so the player sees where the building has to stand. Without the ring a "build
   * the fair beside the temple" goal reads as anywhere near it, and a building outside the radius never
   * counts.
   */
  private goalsOf(o: ObjectiveDef): MissionGoal[] {
    if (this.objState.get(o.id) !== 'activo' && !this.offeredAtCard(o)) return [];
    // A workshop action lives in its building's panel: a ring would send the crew to the wrong place.
    if (o.workAt) return [];
    if (
      o.pos &&
      (o.kind === 'reach' ||
        o.kind === 'hold' ||
        o.kind === 'build' ||
        o.kind === 'gather' ||
        o.kind === 'supply' ||
        o.kind === 'signal')
    ) {
      const p = this.resolvePoint(o.pos);
      const progress =
        o.kind === 'hold' && o.time ? Math.min(1, (this.holdTimers.get(o.id) ?? 0) / (o.time ?? 1)) : undefined;
      return [{ id: o.id, x: p.x, z: p.z, radius: o.radius ?? (o.kind === 'build' ? 12 : 8), progress }];
    }
    if ((o.kind === 'canal_open' || o.kind === 'canal_closed') && this.game.canalSite) {
      // The canal gate is the place to act on, even when the goal itself has no position.
      const p = o.pos ? this.resolvePoint(o.pos) : this.game.canalSite;
      return [{ id: o.id, x: p.x, z: p.z, radius: o.radius ?? 8 }];
    }
    if (o.kind !== 'network' || !o.nodes) return [];
    const goals: MissionGoal[] = [];
    o.nodes.forEach((node, i) => {
      const p = this.resolvePoint(node);
      if (this.builtAt(o, p)) return;
      goals.push({ id: `${o.id}:${i}`, x: p.x, z: p.z, radius: o.radius ?? 12 });
    });
    return goals;
  }

  /** Every ground marker of the open objectives, overlaps included, for the `?rings=all` debug view. */
  activeGoals(): MissionGoal[] {
    return this.def.objectives.flatMap((o) => this.goalsOf(o));
  }

  /**
   * The one objective whose ring stands out: the player's pick while it is still open, else the first
   * required goal with a ring (the panel's top row), else the first optional one. See `ringGoals`.
   */
  focusedObjectiveId(): string | null {
    if (this.focusId) {
      const picked = this.objective(this.focusId);
      if (picked && this.goalsOf(picked).length > 0) return this.focusId;
      this.focusId = null;
    }
    const candidates = this.def.objectives.filter((o) => this.goalsOf(o).length > 0);
    return (candidates.find((o) => !o.optional) ?? candidates[0])?.id ?? null;
  }

  /** Focus one objective's ring (a HUD row click); null returns to the automatic pick. */
  setFocusedObjective(id: string | null): void {
    this.focusId = id;
  }

  /** Where the focused goal is, or null when it has no position. */
  focusedGoal(): MissionGoal | null {
    const id = this.focusedObjectiveId();
    const o = id ? this.objective(id) : undefined;
    return o ? (this.goalsOf(o)[0] ?? null) : null;
  }

  /**
   * The ground markers the world draws: the focused goal in full and every other open one faint, so a player
   * who leaves the first goal for later still sees where the next ones are. A goal on the same ground as one
   * already drawn adds no second circle.
   */
  ringGoals(): MissionGoal[] {
    const focusedId = this.focusedObjectiveId();
    const focused = this.def.objectives.find((o) => o.id === focusedId);
    const drawn = focused ? this.goalsOf(focused) : [];
    const rest = this.def.objectives.filter((o) => o !== focused);
    for (const o of [...rest.filter((r) => !r.optional), ...rest.filter((r) => r.optional)]) {
      for (const goal of this.goalsOf(o)) {
        const taken = drawn.some((d) => distance2D(d.x, d.z, goal.x, goal.z) < Math.max(d.radius, goal.radius) / 2);
        if (!taken) drawn.push({ ...goal, faint: true });
      }
    }
    return drawn;
  }

  /** Whether an open objective has something to mark in the world (a HUD row can focus it). */
  hasGroundMarker(id: string): boolean {
    const o = this.objective(id);
    return !!o && this.goalsOf(o).length > 0;
  }

  /**
   * A work turn the monument card already offers («Iniciar construcción»): it is still pending, but the player
   * has to know where to go before pressing the button, so its ring shows with the button (as `callableAt`).
   */
  private offeredAtCard(o: ObjectiveDef): boolean {
    if (o.awaitsCall !== true || this.objState.get(o.id) !== 'pendiente') return false;
    // A work turn waits for every gate, not only its first prerequisite: a ring on a call the card
    // would refuse reads as "go here" and then does nothing.
    if ((o.requiresAll ?? []).some((id) => !this.met(id))) return false;
    if (!o.requires) return true;
    const before = this.objState.get(o.requires);
    // A monument card offers its work turn while the provisioning runs; other calls wait for it to finish.
    return o.startsAt ? before !== 'pendiente' : before === 'completed';
  }

  /** Radius an active `inspect` objective demands around a card, or null when the visit is free. */
  inspectRadiusFor(id: HeritageBuildingId): number | null {
    for (const o of this.def.objectives) {
      if (o.kind !== 'inspect' || !o.inspectRadius || !(o.heritageIds ?? []).includes(id)) continue;
      if (this.objState.get(o.id) === 'activo') return o.inspectRadius;
    }
    return null;
  }

  private resolvePoint(p: MissionPoint): { x: number; z: number } {
    return this.game.resolveMissionPoint(p);
  }

  /**
   * Where the camera must look to frame a point. The RTS camera looks at sea level, so a subject on an elevated
   * site projects above the screen centre: aim `ground / tan(pitch)` short of it along the current yaw.
   */
  private framed(p: { x: number; z: number }): { x: number; z: number } {
    const lift = (this.game.terrain?.getHeight(p.x, p.z) ?? 0) / Math.tan(CAMERA_PITCH);
    const yaw = this.game.camera.getYaw();
    return { x: p.x - Math.sin(yaw) * lift, z: p.z - Math.cos(yaw) * lift };
  }

  /** A farewell shot looks a little short of its subject, which stands clear of the words under it. */
  private shotAt(p: { x: number; z: number }, stop: FarewellStop, text: string): FarewellShot {
    const aim = this.framed(p);
    const yaw = this.game.camera.getYaw();
    const { zoom, seconds, title } = stop;
    const short = zoom * 0.1;
    return { x: aim.x + Math.sin(yaw) * short, z: aim.z + Math.cos(yaw) * short, zoom, seconds, title, text };
  }

  /** The farewell of a won mission, over what the player really raised. */
  farewellShots(): FarewellShot[] {
    return (this.def.farewell ?? []).flatMap((stop) => {
      const at = this.resolvePoint(stop.pos);
      const { raised, text } = stop;
      if (!raised) return [this.shotAt(at, stop, text)];
      const works = [...this.game.buildings.values()].filter(
        (b) =>
          b.owner === 0 &&
          b.kind === raised.kind &&
          b.constructionComplete &&
          !b.dead &&
          Math.hypot(b.pos.x - at.x, b.pos.z - at.z) <= raised.radius,
      );
      const count = works.length - (raised.given ?? 0);
      if (count <= 0) return [];
      const mean = (axis: 'x' | 'z') => works.reduce((sum, b) => sum + b.pos[axis], 0) / works.length;
      const middle = { x: mean('x'), z: mean('z') };
      return [this.shotAt(middle, stop, text.replace('{count}', String(count)))];
    });
  }

  private objective(id: string): ObjectiveDef | undefined {
    return this.def.objectives.find((o) => o.id === id);
  }

  private byTag(tag: string): (Unit | Building)[] {
    const units = [...this.game.units.values()].filter((u) => u.tag === tag);
    const buildings = [...this.game.buildings.values()].filter((b) => b.tag === tag);
    return [...units, ...buildings];
  }

  /** The `count` living units nearest a place; ties by id, so a replay picks the same ones. */
  private nearest(units: readonly Unit[], to: { x: number; z: number }, count: number): Unit[] {
    const off = (u: Unit): number => distance2D(u.pos.x, u.pos.z, to.x, to.z);
    return units
      .filter((u) => !u.dead)
      .sort((a, b) => off(a) - off(b) || a.id - b.id)
      .slice(0, count);
  }

  /** The closing lines of what the player did (`MissionDef.aftermath`), with their numbers in. */
  aftermath(): string[] {
    const after = this.def.aftermath;
    if (!after) return [];
    const met = (id: string): boolean => this.objState.get(id) === 'completed';
    const behind = [...this.game.units.values()].filter(
      (u) => !u.dead && u.bystander && after.behind.includes(u.tag ?? ''),
    ).length;
    const carried = (after.also ?? []).reduce(
      (sum, a) => sum + (met(a.goal) && !(a.unless && met(a.unless)) ? a.men : 0),
      0,
    );
    return after.lines
      .filter(
        (l) =>
          (l.requiresAll ?? []).every(met) &&
          !(l.unlessAny ?? []).some(met) &&
          (l.left === undefined || l.left === behind > 0),
      )
      .map((l) => l.text.replace('{men}', String(this.playerFighters() + carried)).replace('{behind}', String(behind)));
  }

  private countAlive(tag: string): number {
    return this.byTag(tag).filter((e) => !e.dead).length;
  }

  /** Units a `destroy` goal still has to beat: the living, less the fled when it counts a rout as a win. */
  private countStanding(o: ObjectiveDef): number {
    if (!o.entityTag) return 0;
    const field = o.routCounts && o.pos && o.radius ? this.resolvePoint(o.pos) : null;
    return this.byTag(o.entityTag).filter((e) => {
      if (e.dead || (e instanceof Unit && e.yielded) || (o.routCounts && 'routed' in e && e.routed)) return false;
      return !field || distance2D(e.pos.x, e.pos.z, field.x, field.z) <= o.radius!;
    }).length;
  }

  /** Buildings that satisfy a `build` objective, including its optional location. */
  /** Progress of a build objective: every matching building, or only those added since it activated. */
  private builtProgress(o: ObjectiveDef): number {
    const built = this.countBuilt(o);
    return o.newOnly ? Math.max(0, built - (this.buildBaseline.get(o.id) ?? 0)) : built;
  }

  private countBuilt(o: ObjectiveDef): number {
    if (!o.buildingKind) return 0;
    const tp = o.pos ? this.resolvePoint(o.pos) : null;
    return [...this.game.buildings.values()].filter(
      (b) =>
        b.owner === 0 &&
        b.kind === o.buildingKind &&
        b.constructionComplete &&
        !b.dead &&
        (!tp || o.countAnywhere || distance2D(b.pos.x, b.pos.z, tp.x, tp.z) < (o.radius ?? 12)),
    ).length;
  }

  /** Whether a completed player building of the objective's kind stands within its radius of `p`. */
  private builtAt(o: ObjectiveDef, p: { x: number; z: number }): boolean {
    return [...this.game.buildings.values()].some(
      (b) =>
        b.owner === 0 &&
        b.kind === o.buildingKind &&
        b.constructionComplete &&
        !b.dead &&
        distance2D(b.pos.x, b.pos.z, p.x, p.z) < (o.radius ?? 12),
    );
  }

  /** Completed player buildings at each `network` node. */
  private countNetwork(o: ObjectiveDef): number {
    if (!o.buildingKind || !o.nodes) return 0;
    return o.nodes.filter((node) => this.builtAt(o, this.resolvePoint(node))).length;
  }

  /** Whether the gate is in the state the canal goal asks for (and a crew is there when scoped). */
  private canalDone(o: ObjectiveDef): boolean {
    const open = this.game.isCanalOpen(o.branch);
    const state = o.kind === 'canal_open' ? open : !open;
    return state && (!o.pos || this.reached(o));
  }

  /**
   * Whether a canal goal still waits for a crew at its ring: while it is open, its gate does not answer
   * the card until a player unit stands where the water has to arrive. Only the move toward the goal is
   * gated, so closing a branch that is already open stays free.
   */
  gateCrewNeeded(branch: number | undefined, gateOpen: boolean): boolean {
    const o = this.canalGoal(branch);
    if (!o || !o.pos) return false;
    if (o.kind === 'canal_open' && gateOpen) return false;
    if (o.kind === 'canal_closed' && !gateOpen) return false;
    return this.unitsInside(o) === 0;
  }

  /** The open canal goal that owns a gate: a branch index, or the main gate when omitted. */
  private canalGoal(branch?: number): ObjectiveDef | undefined {
    return this.def.objectives.find(
      (o) =>
        (o.kind === 'canal_open' || o.kind === 'canal_closed') &&
        o.branch === branch &&
        this.objState.get(o.id) === 'activo',
    );
  }

  /** Resolved world point of a position-scoped objective. */
  private objectivePoint(o: ObjectiveDef): { x: number; z: number } | null {
    return o.pos ? this.resolvePoint(o.pos) : null;
  }

  /** Player units standing inside an objective's ring. */
  private unitsInside(o: ObjectiveDef): number {
    const tp = this.objectivePoint(o);
    if (!tp) return 0;
    const pts = o.entityTag
      ? this.byTag(o.entityTag).filter((e) => !e.dead && 'owner' in e && (e as Unit).owner === 0)
      : [...this.game.units.values()].filter((u) => u.owner === 0 && !u.dead && !u.bystander);
    return pts.filter((e) => distance2D(e.pos.x, e.pos.z, tp.x, tp.z) < (o.radius ?? 6)).length;
  }

  /** A `reach` objective with no tag accepts any living player unit. */
  private reached(o: ObjectiveDef): boolean {
    return this.unitsInside(o) > 0;
  }

  /** How long a `wait` lasts: its own time and what the goals already met have added to it. */
  private waitTime(o: ObjectiveDef): number {
    const won = (o.moreTime ?? []).filter((m) => this.objState.get(m.id) === 'completed');
    return won.reduce((sum, m) => sum + m.seconds, o.time ?? 0);
  }

  /** Hostile units standing inside an objective's radius (a contested reconquest is not taken). */
  private enemiesInside(o: ObjectiveDef): number {
    const tp = this.objectivePoint(o);
    if (!tp) return 0;
    const radius = o.clearRadius ?? o.radius ?? 6;
    const team = this.game.players[0]?.team;
    let enemies = 0;
    for (const u of this.game.units.values()) {
      if (u.dead || u.owner === 0 || u.targetable === false) continue;
      if (team !== undefined && this.game.players[u.owner]?.team === team) continue;
      if (distance2D(u.pos.x, u.pos.z, tp.x, tp.z) < radius) enemies++;
    }
    return enemies;
  }

  private spawned(tag: string): boolean {
    const n = this.spawnedCount.get(tag) ?? 0;
    return n > 0 || this.byTag(tag).length > 0;
  }

  start(): void {
    if (this.started) return;
    this.started = true;
    // remember which tags exist at start so that objectives/triggers that
    // keep references valid even if the entity dies later
    for (const e of this.def.start.buildings ?? []) if (e.tag) this.spawnedCount.set(e.tag, 1);
    for (const u of this.def.start.units ?? []) if (u.tag) this.spawnedCount.set(u.tag, 1);
    for (const m of this.def.mark ?? []) this.spawnedCount.set(m.tag, 1);
    for (const m of this.def.mark ?? []) {
      const b = [...this.game.buildings.values()].find((x) => x.owner === m.owner && x.kind === m.kind && !x.dead);
      if (b) b.tag = m.tag;
    }
    const briefing = () => this.showBriefing();
    if (this.def.intro?.length && this.game.introEnabled && !this.game.headless) {
      this.game.hud.playMissionIntro(this.def, briefing);
    } else briefing();
  }

  private showBriefing(): void {
    this.game.hud.showBriefing(this.def, () => {
      // start the match
      if (this.game.getPaused()) this.game.togglePause();
      this.game.loop.start();
      for (const ground of this.def.start.explored ?? []) {
        const p = this.resolvePoint(ground.pos);
        this.game.fow?.explore(p.x, p.z, ground.radius);
      }
      this.game.reframeMissionOpening?.();
      this.game.playIntro();
      // With the intro on, the title card narrates this line; without it, the dialogue carries the start.
      if (!this.game.introEnabled) {
        this.triggerDialogue(this.def.history.split('\n')[0] ?? 'Comienza la misión.', 4);
      }
    });
  }

  update(dt: number, t: number): void {
    if (this.staying && !this.game.isCinematicActive()) {
      this.timer += dt;
      this.city?.update(dt);
      return;
    }
    if (this.ended || !this.started) return;
    void t;
    // The title card and the opening camera flight are not gameplay time. A mid-mission camera beat does
    // not hold the clock: it is a framed look, not a pause.
    if (this.game.isCinematicActive()) return;
    this.timer += dt;
    this.updateHoldTimers(dt);
    this.city?.update(dt);
    if (this.city?.hardship?.fallen()) {
      this.lostTo = this.city.hardship.def.defeat;
      return this.defeat();
    }
    this.updateFires(dt);
    this.updateCovers(dt);
    this.ammunition?.update();
    this.updateSieges(dt);
    this.updateBystanders();
    this.burn(dt);
    this.updateRocks(dt);
    this.battleGroups.update(dt);
    this.evalObjectives();
    if (this.ended) return;
    this.evalTriggers();
  }

  /** People who only looked on take their place in the ranks once their moment comes, a loaded match included. */
  private updateBystanders(): void {
    if (!this.def.bystanders?.length) return;
    for (const u of this.game.units.values()) {
      if (!u.tag || u.dead) continue;
      const looksOn = this.game.looksOn(u.tag);
      if (u.bystander === looksOn) continue;
      u.bystander = looksOn;
      u.fate = this.game.fateOf(u.tag);
    }
  }

  /** The share of a shot's harm that reaches one of the player's men behind a wall (`MissionDef.shelters`). */
  shelter(target: Unit, source: { x: number; z: number }): number {
    if (target.owner !== 0 || !this.def.shelters) return 1;
    if (distance2D(target.pos.x, target.pos.z, source.x, source.z) <= SHELTER_MELEE) return 1;
    const inside = (s: MissionShelter, p: { x: number; z: number }) =>
      p.x >= s.x0 && p.x <= s.x1 && p.z >= s.z0 && p.z <= s.z1;
    const stands = (s: MissionShelter) => !s.from || this.objState.get(s.from) === 'completed';
    return this.def.shelters.find((s) => stands(s) && inside(s, target.pos) && !inside(s, source))?.share ?? 1;
  }

  private coverTimer = COVER_TICK;

  /** Who of the player's men lies unseen now. */
  private updateCovers(dt: number): void {
    const covers = this.def.covers;
    if (!covers?.length) return;
    this.coverTimer += dt;
    if (this.coverTimer < COVER_TICK) return;
    this.coverTimer = 0;
    const open = covers.flatMap((c) => {
      if (this.objState.get(c.from) !== 'completed' || this.objState.get(c.until) === 'completed') return [];
      const at = c.pos ? this.resolvePoint(c.pos) : this.byTag(c.tag ?? '').find((e) => !e.dead)?.pos;
      return at ? [{ x: at.x, z: at.z, radius: c.radius, spot: c.spot }] : [];
    });
    for (const u of this.game.units.values()) {
      if (u.owner !== 0 || u.dead) continue;
      const order = u.orderQueue[0]?.kind;
      const quiet = order !== OrderKind.ATTACK && order !== OrderKind.ATTACK_MOVE;
      const place = quiet && open.find((c) => distance2D(u.pos.x, u.pos.z, c.x, c.z) <= c.radius);
      u.hidden = !!place && this.game.enemiesNear(u.pos.x, u.pos.z, place.spot, 0).length === 0;
    }
  }

  /** The ground watched from the heights now (`MissionDef.lookouts`), for the fog of war. */
  watched(): { x: number; z: number; radius: number }[] {
    return (this.def.lookouts ?? []).flatMap((l) => {
      if (this.objState.get(l.opens) !== 'completed' || (l.closes && this.objState.get(l.closes) === 'completed'))
        return [];
      const at = this.resolvePoint(l.pos);
      const manned = [...this.game.units.values()].some(
        (u) => u.owner === 0 && !u.dead && distance2D(u.pos.x, u.pos.z, at.x, at.z) <= l.from,
      );
      return manned ? [{ x: at.x, z: at.z, radius: l.radius }] : [];
    });
  }

  private siegeTimer = 0;

  /** Convoys that reach a besieged place or fall into the player's hands, and soldiers who leave their column. */
  private updateSieges(dt: number): void {
    this.siegeTimer += dt;
    if (this.siegeTimer < SIEGE_TICK) return;
    this.siegeTimer = 0;
    for (const o of this.def.objectives) {
      const state = this.objState.get(o.id);
      if (o.siege && (state === 'activo' || state === 'pendiente')) this.updateConvoys(o, state === 'activo');
      if (o.sway) this.updateSway(o, state === 'activo');
    }
  }

  private updateConvoys(o: ObjectiveDef, open: boolean): void {
    const at = this.objectivePoint(o);
    if (!at || !o.siege) return;
    for (const { tag, gives } of o.siege.carriers) {
      for (const u of this.unitsTagged(tag)) {
        if (distance2D(u.pos.x, u.pos.z, at.x, at.z) <= (o.radius ?? 10)) {
          const room = Math.max(0, (o.siege.most ?? Infinity) - this.storesLeft(o));
          this.delivered.set(o.id, (this.delivered.get(o.id) ?? 0) + Math.min(gives, room));
          this.game.dismissUnit(u.id);
          if (open) this.game.hud.showToast(t('hud.siege.arrived'), 'warning');
        } else if (this.seizedByPlayer(u)) {
          this.game.dismissUnit(u.id);
          this.game.runtime.adjustStock(0, o.siege.seized ?? {});
          this.game.hud.showToast(t('hud.siege.seized', { food: o.siege.seized?.food ?? 0 }), 'info');
        }
      }
    }
  }

  private unitsTagged(tag: string): Unit[] {
    return [...this.game.units.values()].filter((u) => u.tag === tag && !u.dead);
  }

  /** A pack train is taken when the player's fighters reach it and no enemy fighter still guards it. */
  private seizedByPlayer(train: Unit): boolean {
    let taken = false;
    for (const u of this.game.units.values()) {
      if (u.dead || u.bystander || !SIEGE_FIGHTERS.includes(unitClassFor(u.kind))) continue;
      const near = distance2D(u.pos.x, u.pos.z, train.pos.x, train.pos.z);
      if (u.owner !== 0) {
        if (near <= SIEGE_GUARD && u.targetable && !u.routed) return false;
      } else if (near <= SIEGE_TAKE) taken = true;
    }
    return taken;
  }

  /** Seconds of food a besieged place still has. Before its goal opens the stores only grow. */
  private storesLeft(o: ObjectiveDef): number {
    const since = this.activatedAt.get(o.id);
    const eaten = this.objState.get(o.id) === 'pendiente' ? 0 : this.timer - (since ?? 0);
    return Math.max(0, (o.time ?? 0) + (this.delivered.get(o.id) ?? 0) - eaten);
  }

  private updateSway(o: ObjectiveDef, open: boolean): void {
    const home = this.objectivePoint(o);
    if (!o.sway || !home) return;
    for (const u of this.unitsTagged(o.sway.as)) {
      if (distance2D(u.pos.x, u.pos.z, home.x, home.z) <= (o.radius ?? 6)) this.game.dismissUnit(u.id);
    }
    if (!open || this.timer - (this.holdTimers.get(o.id) ?? -Infinity) < o.sway.every) return;
    const callers = [...this.game.units.values()].filter((u) => this.holdsFor(u, o));
    const man = this.unitsTagged(o.entityTag ?? '').find(
      (e) =>
        callers.filter((u) => distance2D(u.pos.x, u.pos.z, e.pos.x, e.pos.z) <= o.sway!.reach).length >=
        (o.minUnits ?? 1),
    );
    if (!man) return;
    this.holdTimers.set(o.id, this.timer);
    this.delivered.set(o.id, (this.delivered.get(o.id) ?? 0) + 1);
    this.leaveRanks(man, o.sway.as, home);
  }

  /** A soldier walks out of his army to `to`: no one commands him, strikes him or fears him any more. */
  private leaveRanks(man: Unit, as: string, to: { x: number; z: number }): void {
    man.tag = as;
    man.fate = 'untouchable';
    man.bystander = true;
    man.orderQueue.length = 0;
    man.issueOrder({ kind: OrderKind.MOVE, target: to });
  }

  /** A shot that bursts on the ground and reaches no one. */
  private fallShort(p: { x: number; z: number }): void {
    const wet = this.surfaceAt(p) > this.game.terrain.getHeight(p.x, p.z);
    const at = { x: p.x, y: this.surfaceAt(p) + 0.3, z: p.z };
    // Over the sea it throws up a column of water.
    this.game.particles?.emit({
      ...at,
      count: wet ? 26 : 14,
      color: wet ? 0xd9e4e6 : 0x7d6a50,
      kind: 'dust',
      speed: 3.2,
      life: 1.1,
      size: 1.6,
      spread: 1.4,
    });
    this.game.particles?.emit({ ...at, count: 5, color: 0x6a6258, kind: 'smoke', speed: 1.2, life: 1.8, size: 1.5 });
  }

  /** A shell in a ship's side, a magazine: fire and a column of smoke whether anyone stands there or not. */
  private blowUp(p: { x: number; z: number }): void {
    const at = { x: p.x, y: this.surfaceAt(p) + 1.4, z: p.z };
    const particles = this.game.particles;
    particles?.emit({
      ...at,
      count: 26,
      color: 0xffaa55,
      kind: 'explosion',
      speed: 6,
      life: 0.6,
      size: 3.2,
      spread: 3,
    });
    particles?.emit({ ...at, count: 16, color: 0x7d6a50, kind: 'dust', speed: 5, life: 1.6, size: 2.4, spread: 3 });
    particles?.emit({ ...at, count: 14, color: 0x55504a, kind: 'smoke', speed: 2, life: 4.5, size: 3.4, grow: 2.2 });
    if (!this.game.headless) bus.emit('fx:explosion', p);
  }

  /** The ground there, or the water over it. */
  private surfaceAt(p: { x: number; z: number }): number {
    return Math.max(this.game.terrain.getHeight(p.x, p.z), this.game.terrain.waterLevel ?? -Infinity);
  }

  /** Stones on their way down a slope; a save forgets them, and the next ones come soon. */
  private rolling: { left: number; blow: TriggerEffect }[] = [];

  private updateRocks(dt: number): void {
    if (!this.rolling.length) return;
    for (const r of this.rolling) r.left -= dt;
    const landed = this.rolling.filter((r) => r.left <= 0);
    this.rolling = this.rolling.filter((r) => r.left > 0);
    for (const { blow } of landed) this.applyEffect(blow);
  }

  private burnTimer = 0;
  private burnTurn = 0;

  /** The front of a grass fire: it burns whoever stands in the band alight, on either side. */
  private burn(dt: number): void {
    const patch = this.def.layout?.hazards?.find((h): h is BurnPatch => h.kind === 'burn');
    const level = patch ? (this.game.environment?.[patch.event] ?? 0) : 0;
    if (!patch || level <= 0 || level >= 1) return;
    this.burnTimer += dt;
    if (this.burnTimer < BURN_TICK) return;
    const step = this.burnTimer;
    this.burnTimer = 0;
    const size = this.def.map.size;
    for (const u of this.game.units.values()) {
      if (u.dead) continue;
      const since = burnAt(patch, size, level, u.pos.x, u.pos.z);
      if (since !== null && since >= 0 && since <= 1) u.takeDamage(patch.damage * step);
    }
    // Flames and smoke along the front, on a low-discrepancy walk so the line fills evenly.
    const wind = Math.hypot(patch.wind.x, patch.wind.z) || 1;
    const [wx, wz] = [patch.wind.x / wind, patch.wind.z / wind];
    for (let i = 0; i < BURN_TONGUES; i++) {
      const turn = ++this.burnTurn;
      const side = ((turn * 0.618034) % 1) * 2 - 1;
      const back = ((turn * 0.754877) % 1) * BURN_BAND;
      const along = (level * (1 + BURN_BAND) - back) * 2 - 1;
      const x = (patch.x + (wx * along - wz * side) * patch.rx) * size;
      const z = (patch.z + (wz * along + wx * side) * patch.rz) * size;
      if (burnAt(patch, size, level, x, z) === null) continue;
      const y = this.game.terrain?.getHeight(x, z) ?? 0;
      this.game.particles?.emit({
        x,
        y,
        z,
        count: 1,
        color: 0xff6a1e,
        kind: 'fire',
        emissive: false,
        plume: true,
        speed: 1.1,
        life: 0.8,
        size: 3,
        grow: 0.4,
        spread: 2,
        gravity: -12,
      });
      if (i % 4 === 0)
        this.game.particles?.emit({
          x,
          y: y + 1.4,
          z,
          count: 1,
          color: 0x6f6a62,
          kind: 'smoke',
          speed: 1.4,
          life: 4,
          size: 3.2,
          grow: 1.9,
        });
    }
  }

  /** The player gives the word a `signal` goal waits for. */
  signal(id: string): boolean {
    const o = this.objective(id);
    if (o?.kind !== 'signal' || !o.call || this.ended || this.objState.get(id) !== 'activo') return false;
    this.complete(id);
    return true;
  }

  /** The words the player can give now, in mission order. */
  openSignals(): ObjectiveDef[] {
    return this.def.objectives.filter((o) => o.kind === 'signal' && o.call && this.objState.get(o.id) === 'activo');
  }

  /** Presentation fires, keyed to the objective that lights them; no save field is needed. */
  private updateFires(dt: number): void {
    const fires = this.def.fires;
    if (!fires?.length) return;
    this.fireTimer += dt;
    if (this.fireTimer < FIRE_TICK) return;
    this.fireTimer = 0;
    this.fireTicks += 1;
    for (const fire of fires) {
      if (this.objState.get(fire.objectiveId) !== 'completed') continue;
      if (fire.until && this.objState.get(fire.until) === 'completed') continue;
      if (fire.requires && this.objState.get(fire.requires) !== 'completed') continue;
      const p = this.resolvePoint(fire.pos);
      const y = (this.game.terrain?.getHeight(p.x, p.z) ?? 0) + (fire.height ?? 0);
      const count = fire.count ?? 1;
      this.game.particles?.emit({
        x: p.x,
        y,
        z: p.z,
        count,
        color: 0xff6a1e,
        kind: 'fire',
        // Normal-blended: an additive flame washes out over sunlit roofs. The embers keep the glow.
        emissive: false,
        plume: true,
        speed: 1.2,
        life: 0.7,
        size: 3.4,
        grow: 0.4,
        spread: 2,
        // Negative gravity keeps the tongues climbing against the per-frame drag, so they read as a plume.
        gravity: -14,
      });
      this.game.particles?.emit({
        x: p.x,
        y: y + 1.4,
        z: p.z,
        count: 1,
        color: 0x8c857a,
        kind: 'smoke',
        speed: 1.3,
        life: 3.6,
        size: 2.8,
        grow: 1.8,
      });
      // Embers every sixth tick, so the plume is not a constant sparkle.
      if (this.fireTicks % 6 === 0) {
        this.game.particles?.emit({
          x: p.x,
          y: y + 0.9,
          z: p.z,
          count: 2,
          color: 0xffb15a,
          kind: 'spark',
          life: 1.2,
          size: 0.7,
          spread: 1.4,
          gravity: 1.4,
          plume: true,
        });
      }
    }
  }

  private updateHoldTimers(dt: number): void {
    for (const o of this.def.objectives) {
      if (o.kind === 'city' && o.city?.sustain && this.objState.get(o.id) === 'activo' && this.cityReached(o)) {
        this.holdTimers.set(o.id, (this.holdTimers.get(o.id) ?? 0) + dt);
      }
      if (o.kind !== 'hold' || this.objState.get(o.id) !== 'activo') continue;
      if (!o.pos && !o.workAt) continue;
      const need = this.holdNeed(o);
      const crew = o.workAt ? 0 : this.holdCrewCount(o);
      // A workshop turn needs no crew on the ground: the finished workshop is the workplace.
      const held = o.workAt ? this.ownsFinished(o.workAt.buildingKind) : crew >= need && this.holdLeadPresent(o);
      const contested = o.clearEnemies === true && this.enemiesInside(o) > 0;
      const current = this.holdTimers.get(o.id) ?? 0;
      if (!held || contested) {
        // A work turn that already paid its upkeep keeps its progress while the crew steps away; only
        // objectives without an upkeep restart from zero. Contested ground is never held.
        if (!o.consume && !o.keepsTime) this.holdTimers.set(o.id, 0);
        this.stalledHolds.delete(o.id);
        continue;
      }
      // More hands raise the works faster, with diminishing returns (only missions tuned for it).
      const hands = o.workAt ? 1 : this.def.crewSpeed || o.crewSpeed ? holdSpeed(crew, need) : 1;
      // A content city raises its monuments faster; a neglected one drags its feet.
      const speed = (o.raisesPhase || o.raisesBuild) && this.city ? hands * this.city.workPace() : hands;
      const paid = current >= (o.time ?? 0) ? 1 : this.payHoldCost(o, dt * speed, (o.time ?? 0) - current);
      if (paid > 0) {
        this.stalledHolds.delete(o.id);
        this.holdTimers.set(o.id, Math.min(o.time ?? 0, current + dt * speed * paid));
      } else {
        this.holdTimers.set(o.id, current);
      }
    }
  }

  /** Whether a hold's leading unit (a rite's priest) stands inside its circle; true when it names none. */
  private holdLeadPresent(o: ObjectiveDef): boolean {
    if (o.leadTag && o.pos) {
      const tp = this.resolvePoint(o.pos);
      const lead = this.byTag(o.leadTag).find((e) => !e.dead && 'owner' in e && (e as Unit).owner === 0);
      if (!lead || distance2D(lead.pos.x, lead.pos.z, tp.x, tp.z) > (o.radius ?? 8)) return false;
    }
    if (!o.leadKind || !o.pos) return true;
    const tp = this.resolvePoint(o.pos);
    const radius = o.radius ?? 8;
    for (const u of this.game.units.values()) {
      if (u.owner !== 0 || u.dead || u.kind !== o.leadKind) continue;
      if (distance2D(u.pos.x, u.pos.z, tp.x, tp.z) <= radius) return true;
    }
    return false;
  }

  /**
   * Seconds an idle worker stays where it stands for the mission's sake: for as long as a hold under way needs it
   * there, and for a while where the player may have walked it on purpose: the ground of a work turn that could be
   * called or a delivery that could be paid with what is in store, a place to reach or a monument to visit. 0 when nothing on this ground wants it.
   */
  taskWait(u: Unit): number {
    if (this.isAtWork(u)) return Infinity;
    const stock = this.game.players[0]!.resources;
    let wait = 0;
    for (const o of this.def.objectives) {
      const active = this.objState.get(o.id) === 'activo';
      if (active && GO_THERE.has(o.kind)) {
        if (this.standsWhereAsked(u, o)) wait = TASK_WAIT;
        continue;
      }
      if (o.kind !== 'hold' && o.kind !== 'deliver') continue;
      if (!active && !(isWorkTurn(o) && this.isAwaitingCall(o.id))) continue;
      const at = o.pos ? this.resolvePoint(o.pos) : o.kind === 'deliver' ? this.game.siteCenter : null;
      const radius = o.radius ?? (o.kind === 'deliver' ? 18 : 8);
      if (!at || distance2D(u.pos.x, u.pos.z, at.x, at.z) > radius) continue;
      if (o.kind === 'deliver') {
        const ready = o.goods
          ? !this.basketGoods(o.goods).some(isGoodShort)
          : !!o.resource && stock[o.resource] >= Math.min(o.step ?? 50, o.count ?? 0);
        if (ready) wait = TASK_WAIT;
      } else if (active) {
        // A watch any unit can keep holds only the hands it is short of.
        if (!o.workAt && this.holdsFor(u, o) && this.holdCrewCount(o) <= this.holdNeed(o)) return Infinity;
      } else if (
        Object.entries(o.consume?.materials ?? {}).every(([k, v]) => stock[k as keyof Resources] >= (v ?? 0))
      ) {
        wait = TASK_WAIT;
      }
    }
    return wait;
  }

  /** Whether a unit stands at the place, or by one of the monuments still to visit, that a goal names. */
  private standsWhereAsked(u: Unit, o: ObjectiveDef): boolean {
    if (o.pos) {
      const at = this.resolvePoint(o.pos);
      if (distance2D(u.pos.x, u.pos.z, at.x, at.z) <= (o.radius ?? 8)) return true;
    }
    const radius = o.inspectRadius;
    return (
      radius !== undefined &&
      (o.heritageIds ?? []).some(
        (id) => !this.game.isHeritageVisited(id) && !!this.game.isNearHeritage?.(u, id, radius),
      )
    );
  }

  /** Whether a unit stands in the ring of a work turn under way: it has no order, but it is not idle. */
  isAtWork(u: Unit): boolean {
    return this.workOf(u) !== undefined;
  }

  /** The work turn under way in whose ring a unit stands. */
  workOf(u: Unit): ObjectiveDef | undefined {
    return this.def.objectives.find((o) => {
      if (this.objState.get(o.id) !== 'activo' || !isWorkTurn(o) || !this.holdsFor(u, o)) return false;
      const p = this.resolvePoint(o.pos!);
      return distance2D(u.pos.x, u.pos.z, p.x, p.z) <= (o.radius ?? 8);
    });
  }

  /** Player units inside a hold's circle that count for it (its unit kind, or any). */
  private holdCrewCount(o: ObjectiveDef): number {
    if (!o.pos) return 0;
    const tp = this.resolvePoint(o.pos);
    const radius = o.radius ?? 8;
    let crew = 0;
    for (const u of this.game.units.values()) {
      if (this.holdsFor(u, o) && distance2D(u.pos.x, u.pos.z, tp.x, tp.z) <= radius) crew++;
    }
    return crew;
  }

  /** How many a hold asks for: `minUnits`, or its share of the men still alive when that is more. */
  private holdNeed(o: ObjectiveDef): number {
    const least = o.minUnits ?? 1;
    if (!o.crewShare) return least;
    let alive = 0;
    for (const u of this.game.units.values()) if (this.holdsFor(u, o)) alive++;
    return Math.max(least, Math.ceil(alive * o.crewShare));
  }

  /** Whether a unit counts toward a hold: the player's, alive, and of its unit kind when it names one. */
  private holdsFor(u: Unit, o: ObjectiveDef): boolean {
    return (
      u.owner === 0 &&
      !u.dead &&
      !u.bystander &&
      (!o.handsFree || !u.orderQueue?.length || u.orderQueue[0].kind === OrderKind.MOVE) &&
      (!o.crewTag || u.tag === o.crewTag) &&
      (!o.fighters || ['infantry', 'ranged', 'cavalry'].includes(unitClassFor(u.kind))) &&
      (!o.unitKind ||
        u.kind === o.unitKind ||
        (unitBaseKind(u.kind) !== u.kind && unitClassFor(u.kind) === unitClassFor(o.unitKind)))
    );
  }

  /**
   * A required hold the player can no longer man: fewer qualifying units alive than it needs, nothing that
   * can train more, and no reinforcement still to come. The mission would otherwise wait forever on a goal
   * that cannot be met (an army lost down to its commander), so it ends in defeat and says why.
   */
  private checkHoldOutOfReach(): void {
    for (const o of this.def.objectives) {
      if (o.kind !== 'hold' || o.optional || o.workAt || this.objState.get(o.id) !== 'activo') continue;
      const need = o.minUnits ?? 1;
      let alive = 0;
      for (const u of this.game.units.values()) if (this.holdsFor(u, o)) alive++;
      if (alive >= need || this.canStillTrain() || alive + this.reinforcementsPending(o.id) >= need) continue;
      this.fail(o.id);
      if (o.survivable) continue;
      this.defeat(t('hud.defeat.holdShort', { objective: o.title.replace(/^Acto [IVX]+ · /, '') }));
      return;
    }
  }

  /** Whether a goal is open, or some trigger could still open it without the stalled one. */
  private canStillMeet(id: string, stalled: string, seen = new Set<string>()): boolean {
    if (id === stalled || seen.has(id)) return false;
    seen.add(id);
    const state = this.objState.get(id) ?? 'pendiente';
    if (state !== 'pendiente') return state === 'activo';
    const openers = this.def.triggers.filter((tr) =>
      tr.effects.some((e) => e.type === 'objective' && e.objectiveId === id && e.state === 'activate'),
    );
    // Opened by something other than a trigger (its own card, a game command): it may come any time.
    if (!openers.length) return true;
    return openers.some(
      (tr) =>
        !this.fired.has(tr.id) &&
        !tr.requiresAll?.includes(stalled) &&
        (tr.condition.type !== 'objective' || this.canStillMeet(tr.condition.objectiveId, stalled, seen)),
    );
  }

  /**
   * How many men the triggers that have not fired could still send the player: those whose condition is not an
   * objective, or names one that can still be met without the stalled hold.
   */
  private reinforcementsPending(stalled: string): number {
    let men = 0;
    for (const tr of this.def.triggers) {
      if (this.fired.has(tr.id)) continue;
      if (tr.condition.type === 'objective' && !this.canStillMeet(tr.condition.objectiveId, stalled)) continue;
      for (const e of tr.effects)
        if ((e.type === 'wave' || e.type === 'reinforce') && e.owner === 0)
          for (const u of e.units) men += u.count * (tr.repeat ? (tr.maxFires ?? Infinity) : 1);
    }
    return men;
  }

  /**
   * Charge a work turn's upkeep for `dt` of work and return the fraction the store could pay: 1 when it
   * covers the step, 0 when it is empty. A short store slows the crew instead of stopping it dead.
   */
  private payHoldCost(o: ObjectiveDef, dt: number, remaining: number): number {
    if (!o.consume) return 1;
    if (o.consume.store && !this.ownsFinished(o.consume.store)) {
      this.stall(o, t('hud.toast.workTurnNeedsStore', { store: this.game.buildingName(o.consume.store) }));
      return 0;
    }
    const player = this.game.players[0];
    if (!player) return 0;
    const step = Math.min(dt, remaining);
    const costs = new Map<keyof Resources, number>([[o.consume.resource, o.consume.perSecond * step]]);
    const time = o.time ?? 0;
    for (const [resource, total] of Object.entries(o.consume.materials ?? {}) as [keyof Resources, number][]) {
      if (time > 0) costs.set(resource, (costs.get(resource) ?? 0) + (total * step) / time);
    }
    // Pay what the store can: with a material half in store the crew lays half a step, not none.
    let paid = 1;
    for (const [resource, cost] of costs) {
      if (cost > 0) paid = Math.min(paid, Math.max(0, player.resources[resource] / cost));
    }
    if (paid <= 0) {
      const short = [...costs].find(([resource, cost]) => cost > 0 && player.resources[resource] < cost);
      const resource = short?.[0] ?? o.consume.resource;
      // A material the store lacks names it; the crew's food keeps the generic message.
      this.stall(
        o,
        resource === o.consume.resource && !o.consume.materials?.[resource]
          ? t('hud.toast.constructionStalled')
          : t('hud.toast.workTurnNeedsMaterial', {
              resource: this.game.resourceInfo(resource).name.toLowerCase(),
            }),
      );
      return 0;
    }
    for (const [resource, cost] of costs) player.resources[resource] -= cost * paid;
    return paid;
  }

  /** A work turn's stored materials: the total and what is still to be laid at the current timer. */
  private materialsLeft(o: ObjectiveDef): { resource: keyof Resources; total: number; left: number }[] {
    const time = o.time ?? 0;
    const done = time > 0 ? Math.min(1, (this.holdTimers.get(o.id) ?? 0) / time) : 1;
    return (Object.entries(o.consume?.materials ?? {}) as [keyof Resources, number][]).map(([resource, total]) => ({
      resource,
      total,
      left: Math.ceil(total * (1 - done)),
    }));
  }

  /** Whether player 0 owns a finished building of this kind (Caral's communal store feeds the crew). */
  private ownsFinished(kind: BuildingKind): boolean {
    for (const b of this.game.buildings.values()) {
      if (b.owner === 0 && b.kind === kind && b.constructionComplete && !b.dead) return true;
    }
    return false;
  }

  /** Announce a stalled turn once, until it moves again. */
  private stall(o: ObjectiveDef, message: string): false {
    if (!this.stalledHolds.has(o.id)) {
      this.stalledHolds.add(o.id);
      this.game.hud.showToast(message, 'warning');
    }
    return false;
  }

  private complete(id: string): void {
    if (this.objState.get(id) === 'completed') return;
    this.objState.set(id, 'completed');
    const def = this.objective(id);
    // A finished building turn leaves its building standing (Caral's smaller complexes).
    if (def?.raisesBuild) this.game.addSiteBuild?.(def.raisesBuild);
    // A `wait` beat is narrative, not a goal the player chases: it closes without a banner.
    if (def && def.kind !== 'wait')
      this.game.hud.announceObjective('completed', def.title, this.getObjectiveAnchor(id), id);
    this.retryDeferredActivations();
  }

  private fail(id: string): void {
    if (this.objState.get(id) === 'failed' || this.objState.get(id) === 'completed') return;
    this.objState.set(id, 'failed');
    // Always announced: by the time a protect goal fails, its unit is already gone, so naming it reveals
    // nothing the player has not just lost.
    const title = this.objective(id)?.title ?? id;
    this.game.hud.announceObjective('failed', title);
  }

  // --- objectives ---

  private evalObjectives(): void {
    for (const o of this.def.objectives) {
      const st = this.objState.get(o.id);
      if (st === 'pendiente') {
        // A commander on the field is already at risk before his act opens. If he falls while the goal is
        // still pending it would only fail when a trigger finally activates it — a late defeat with no
        // explanation. Fail now, so the same tick ends the mission and names the objective.
        this.failPendingProtect(o);
        continue;
      }
      if (st !== 'activo') continue;
      const done = this.evalObjective(o);
      if (done === 'win') this.complete(o.id);
      else if (done === 'fail' || this.secondsLeft(o) === 0) this.fail(o.id);
    }
    this.checkAllComplete();
    this.checkBaseLost();
    this.checkHoldOutOfReach();
  }

  /** Seconds left of a goal's deadline (0 once it ran out), or null when it has none. */
  private secondsLeft(o: ObjectiveDef): number | null {
    if (o.deadline === undefined) return null;
    return Math.max(0, o.deadline - (this.timer - (this.activatedAt.get(o.id) ?? 0)));
  }

  /** A `protect` goal guards its entity from the moment that entity exists, not from its act card. */
  private failPendingProtect(o: ObjectiveDef): void {
    if (o.kind !== 'protect' || !o.entityTag) return;
    if (!this.spawned(o.entityTag)) return;
    if (this.countAlive(o.entityTag) > 0) return;
    this.fail(o.id);
  }

  /** Current value of a `gather` objective: fished/harvested from its node kind, or the resource reserve. */
  /** A stockpile's resources: what is in store (capped at the need) against what the project needs. */
  private stockOf(o: ObjectiveDef): { resource: keyof Resources; have: number; need: number }[] {
    const resources = this.game.players[0].resources;
    return (Object.entries(o.stockpile ?? {}) as [keyof Resources, number][]).map(([resource, need]) => ({
      resource,
      have: Math.min(need, Math.floor(resources[resource])),
      need,
    }));
  }

  /** The objectives a monument's field card can start, and whether each can start now. */
  callableAt(heritageId: HeritageBuildingId): { def: ObjectiveDef; ready: boolean }[] {
    return (
      this.def.objectives
        // Offered once its prerequisite is under way (the provisioning), never from the opening.
        .filter(
          (o) =>
            o.startsAt?.heritageId === heritageId &&
            this.objState.get(o.id) === 'pendiente' &&
            (!o.requires || this.objState.get(o.requires) !== 'pendiente'),
        )
        .map((def) => ({ def, ready: this.canActivateObjective(def.id) }))
    );
  }

  /** Workshop turns offered or running at a building kind; their button lives in that building's panel. */
  workTurnsAt(kind: BuildingKind): { def: ObjectiveDef; state: ObjState; ready: boolean }[] {
    return this.def.objectives
      .filter((o) => o.workAt?.buildingKind === kind)
      .map((def) => ({
        def,
        state: this.objState.get(def.id) ?? 'pendiente',
        ready: this.canActivateObjective(def.id),
      }))
      .filter(({ state }) => state === 'pendiente' || state === 'activo');
  }

  private gatherCurrent(o: ObjectiveDef): number {
    if (o.stockpile) return this.stockOf(o).reduce((sum, s) => sum + s.have, 0);
    if (o.fromNode) return this.game.harvestedBy(0, o.fromNode);
    return this.game.players[0].resources[o.resource ?? 'food'];
  }

  private evalObjective(o: ObjectiveDef): 'ok' | 'win' | 'fail' {
    const p = this.game.players[0];
    switch (o.kind as ObjectiveKind) {
      case 'destroy': {
        if (!o.entityTag) return 'ok';
        if (!this.spawned(o.entityTag)) return 'ok';
        return this.countStanding(o) === 0 ? 'win' : 'ok';
      }
      case 'eliminate_all': {
        const enemyUnits = [...this.game.units.values()].filter(
          (u) => u.owner !== 0 && !u.dead && this.game.players[u.owner]?.team !== this.game.players[0]?.team,
        );
        const enemyBlds = [...this.game.buildings.values()].filter(
          (b) => b.owner !== 0 && !b.dead && this.game.players[b.owner]?.team !== this.game.players[0]?.team,
        );
        return enemyUnits.length === 0 && enemyBlds.length === 0 ? 'win' : 'ok';
      }
      case 'survive':
        return this.timer >= (o.time ?? 0) ? 'win' : 'ok';
      case 'wait':
        // A beat measured from activation, not from the mission start.
        return this.timer - (this.activatedAt.get(o.id) ?? 0) >= this.waitTime(o) ? 'win' : 'ok';
      case 'reach': {
        if (!o.pos) return 'ok';
        if (!this.reached(o)) return 'ok';
        return o.clearEnemies && this.enemiesInside(o) > 0 ? 'ok' : 'win';
      }
      case 'hold':
        return (this.holdTimers.get(o.id) ?? 0) >= (o.time ?? 0) ? 'win' : 'ok';
      case 'defend': {
        if (!o.entityTag) return 'ok';
        if (!this.spawned(o.entityTag)) return 'ok';
        if (this.countAlive(o.entityTag) === 0) return 'fail';
        return this.timer - (this.activatedAt.get(o.id) ?? 0) >= (o.time ?? 0) ? 'win' : 'ok';
      }
      case 'protect': {
        if (!o.entityTag) return 'ok';
        if (!this.spawned(o.entityTag)) return 'ok';
        return this.countAlive(o.entityTag) === 0 ? 'fail' : 'ok';
      }
      case 'build':
        return this.builtProgress(o) >= (o.count ?? 1) ? 'win' : 'ok';
      case 'deliver':
        // A craft hand-over counts its basket, and only when the workshops' goods really exist.
        if (o.goods) return (this.delivered.get(o.id) ?? 0) > 0 && this.goodsReady(o) ? 'win' : 'ok';
        return (this.delivered.get(o.id) ?? 0) >= (o.count ?? 0) ? 'win' : 'ok';
      case 'starve':
        return this.storesLeft(o) <= 0 ? 'win' : 'ok';
      case 'supply':
      case 'sway':
        return (this.delivered.get(o.id) ?? 0) >= (o.count ?? 0) ? 'win' : 'ok';
      case 'network':
        return this.countNetwork(o) >= (o.count ?? o.nodes?.length ?? 0) ? 'win' : 'ok';
      case 'gather':
        if (o.stockpile) return this.stockOf(o).every((s) => s.have >= s.need) ? 'win' : 'ok';
        return this.gatherCurrent(o) >= (o.count ?? 0) ? 'win' : 'ok';
      case 'inspect': {
        const ids = o.heritageIds ?? [];
        const visited = ids.length > 0 && ids.every((id) => this.game.isHeritageVisited(id));
        // with a location, the card must also be observed from the site
        return visited && (!o.pos || this.reached(o)) ? 'win' : 'ok';
      }
      case 'city': {
        if (o.city?.sustain) return (this.holdTimers.get(o.id) ?? 0) >= o.city.sustain ? 'win' : 'ok';
        return this.cityReached(o) ? 'win' : 'ok';
      }
      case 'canal_open':
      case 'canal_closed':
        return this.canalDone(o) ? 'win' : 'ok';
      case 'reach_era':
        return p.era >= (o.era ?? 0) ? 'win' : 'ok';
      case 'research':
        return o.tech && p.techs.has(o.tech) ? 'win' : 'ok';
      default:
        return 'ok';
    }
  }

  private checkAllComplete(): void {
    const objs = this.def.objectives;
    if (objs.length === 0) return;
    const state = (o: ObjectiveDef): ObjState => this.objState.get(o.id) ?? 'pendiente';
    // 'protect' is a continuous guard: counts as satisfied while the entity is alive
    const satisfied = (o: ObjectiveDef): boolean => {
      const st = state(o);
      if (st === 'completed') return true;
      if (st === 'activo' && o.kind === 'protect' && o.entityTag) return this.countAlive(o.entityTag) > 0;
      return false;
    };
    // bonus objectives never gate victory and never cause defeat
    const optional = (o: ObjectiveDef): boolean => o.optional === true || (!!o.survivable && state(o) === 'failed');

    // objectives sharing a `group` are alternatives: satisfying any one wins the
    // group. A failed required objective — or a group whose every branch failed —
    // ends the mission.
    const groups = new Map<string, ObjectiveDef[]>();
    for (const o of objs) {
      if (!o.group || optional(o)) continue;
      const g = groups.get(o.group) ?? [];
      g.push(o);
      groups.set(o.group, g);
    }
    const lost = objs.find((o) => !optional(o) && !o.group && state(o) === 'failed');
    if (lost) {
      // Name the goal that lost the mission instead of ending on a bare "derrota".
      return this.defeat(t('hud.defeat.objective', { objective: lost.title }));
    }
    for (const g of groups.values()) {
      if (g.every((o) => state(o) === 'failed')) return this.defeat();
    }

    const groupsOk = [...groups.values()].every((g) => g.some(satisfied));
    const looseOk = objs.filter((o) => !optional(o) && !o.group).every(satisfied);
    if (groupsOk && looseOk) this.win();
  }

  private checkBaseLost(): void {
    const units = [...this.game.units.values()].filter((u) => u.owner === 0 && !u.dead);
    const hasUnits = units.length > 0;
    if (this.game.hasBuildings(0)) {
      // A standing house is not an army: with no unit and nothing left that can train one, the mission
      // can never advance (issue 596).
      if (hasUnits || this.canStillTrain()) return;
      this.defeat();
      return;
    }
    // A party that starts with no base (Tambotoco, Tarapacá) is lost only when no one of it is left.
    if (!seatStartsWithBase(this.def.start, 0) && hasUnits) return;
    if (this.def.outcome === 'retirada' && hasUnits) {
      // A withdrawal survives the fall of its camp, but not a required build/network goal that can no
      // longer be produced: no camp and no worker left is a dead end, not a retreat.
      const hasWorker = units.some((u) => u.kind === UnitKind.WORKER);
      const stuck =
        !hasWorker &&
        this.def.objectives.some(
          (o) =>
            !o.optional &&
            (o.kind === 'build' || o.kind === 'network') &&
            (this.objState.get(o.id) ?? 'pendiente') !== 'completed',
        );
      if (!stuck) return;
    }
    this.defeat();
  }

  /** True while a completed building of the player can still train a period-legal army or worker. */
  private canStillTrain(): boolean {
    const civ = this.game.players[0]?.civ;
    for (const b of this.game.buildings.values()) {
      if (b.owner !== 0 || b.dead || !b.constructionComplete) continue;
      for (const kind of BUILDING_DEFS[b.kind].trainable ?? []) {
        // A market's caravan cannot gather or fight, and a roster outside this period or mission
        // cannot rebuild the party either: only a trainable unit counts.
        if (kind === UnitKind.CARAVAN || kind === UnitKind.MERCHANT || kind === UnitKind.PRIEST) continue;
        if (this.def.allowedUnits && !this.def.allowedUnits.includes(kind)) continue;
        if (unitTrainableInPeriod(kind, this.def.period, civ)) return true;
      }
    }
    return false;
  }

  // --- triggers ---

  /** Record a firing in one place, so `fired`, `lastFired` and the `maxFires` counter never diverge. */
  private markFired(tr: TriggerDef): void {
    this.fired.add(tr.id);
    this.lastFired.set(tr.id, this.timer);
    this.fireCounts.set(tr.id, (this.fireCounts.get(tr.id) ?? 0) + 1);
  }

  /** Triggers waiting on an objective that is now completed (used on the victory tick). */
  private fireCompletionTriggers(): void {
    for (const tr of this.def.triggers) {
      if (this.fired.has(tr.id) || tr.condition.type !== 'objective' || !this.evalCond(tr.condition)) continue;
      // The road not taken stays closed on the last tick as well.
      if (tr.requiresAll?.some((id) => !this.met(id))) continue;
      if (tr.unlessAny?.some((id) => this.settled(id))) continue;
      this.markFired(tr);
      for (const fx of tr.effects) this.applyEffect(fx);
    }
  }

  /**
   * Fire an authored trigger now, as if its condition held. The scene bench and the battle tests stage a
   * mission's battles with it instead of playing the acts that lead to them.
   */
  runTrigger(id: string): boolean {
    const tr = this.def.triggers.find((t) => t.id === id);
    if (!tr) return false;
    this.markFired(tr);
    for (const fx of tr.effects) this.applyEffect(fx);
    return true;
  }

  private evalTriggers(): void {
    for (const tr of this.def.triggers) {
      if (tr.requiresAll?.some((id) => !this.met(id))) continue;
      if (tr.unlessAny?.some((id) => this.settled(id))) continue;
      if (tr.unlessAlive && this.byTag(tr.unlessAlive).some((e) => !e.dead)) {
        if (this.fired.has(tr.id)) this.lastFired.set(tr.id, this.timer);
        continue;
      }
      const last = this.lastFired.get(tr.id);
      if (this.fired.has(tr.id)) {
        if (!tr.repeat) continue;
        if (tr.maxFires !== undefined && (this.fireCounts.get(tr.id) ?? 0) >= tr.maxFires) continue;
        if (last !== undefined && this.timer - last < (tr.cooldown ?? 2)) continue;
      }
      if (this.evalCond(tr.condition)) {
        this.markFired(tr);
        for (const fx of tr.effects) this.applyEffect(fx);
      }
    }
  }

  private evalCond(c: TriggerDef['condition']): boolean {
    switch (c.type) {
      case 'time':
        return this.timer >= c.seconds;
      case 'objective': {
        const st = this.objState.get(c.objectiveId);
        // `activo` means active, not pending: a hidden goal that waits for an act card must not fire
        // its waves at the opening bell.
        if (c.state === 'over') return st === 'completed' || st === 'failed';
        if (c.state === 'activate')
          return st === 'activo' && this.timer - (this.activatedAt.get(c.objectiveId) ?? 0) >= (c.after ?? 0);
        return st === c.state;
      }
      case 'entity_dead':
        if (!c.entityTag) return false;
        if (!this.spawned(c.entityTag)) return false;
        return this.countAlive(c.entityTag) === 0;
      case 'entity_hurt':
        return this.byTag(c.entityTag).some((e) => !e.dead && e.hp < e.maxHp * c.below);
      case 'unit_near': {
        const tp = this.resolvePoint(c.pos);
        return this.byTag(c.entityTag).some((e) => !e.dead && distance2D(e.pos.x, e.pos.z, tp.x, tp.z) < c.radius);
      }
      case 'enemy_in_area': {
        const tp = this.resolvePoint(c.pos);
        const owner = c.owner ?? 1;
        for (const unit of this.game.units.values()) {
          if (unit.owner !== owner || unit.dead || unit.bystander) continue;
          if (c.unitKinds && !c.unitKinds.includes(unit.kind)) continue;
          if (distance2D(unit.pos.x, unit.pos.z, tp.x, tp.z) <= c.radius) return true;
        }
        return false;
      }
      case 'stores_above': {
        const o = this.objective(c.objectiveId);
        return !!o && this.objState.get(o.id) === 'activo' && this.storesLeft(o) >= c.seconds;
      }
      case 'army_below':
        return this.playerFighters() < c.count;
      case 'stock_below':
        return (this.game.players[0]?.resources[c.resource] ?? 0) < c.amount;
      default:
        return false;
    }
  }

  /** The player's living fighters, the named ones included. */
  private playerFighters(): number {
    let count = 0;
    for (const u of this.game.units.values())
      if (u.owner === 0 && !u.dead && !u.bystander && SIEGE_FIGHTERS.includes(unitClassFor(u.kind))) count++;
    return count;
  }

  private applyEffect(fx: TriggerEffect): void {
    if (fx.type === 'wave' || fx.type === 'reinforce') {
      // `pos` is the wave's objective/position; `spawn` (when authored) is where it enters the map.
      // Reinforcements keep spawning at `pos`, next to the unit they join.
      const origin = this.resolvePoint(fx.type === 'wave' ? (fx.spawn ?? fx.pos) : fx.pos);
      const position = this.resolvePoint(fx.pos);
      if (fx.formation) {
        this.spawnFormed(fx, origin, position);
      } else {
        this.spawnScattered(fx, origin, position);
      }
      // Only an enemy wave that comes for the player announces the danger, unless it is meant to go unnoticed.
      if (
        fx.type === 'wave' &&
        fx.owner === 1 &&
        !fx.quiet &&
        !fx.waits &&
        (fx.objective === undefined || fx.objective === 'base')
      ) {
        this.game.hud.showToast('⚠ ¡Oleada enemiga en camino!', 'warning');
      }
      return;
    }
    this.applyOtherEffect(fx);
  }

  /** Where an enemy wave presses: an explicit point, its objective position, or the player base. */
  private waveObjective(fx: WaveEffect, position: { x: number; z: number }): { x: number; z: number } {
    return fx.type === 'wave' && fx.target
      ? this.resolvePoint(fx.target)
      : fx.objective === 'position'
        ? position
        : this.game.playerCenter(0);
  }

  /**
   * A formed wave: the men stand in their period's battle order at the spawn, facing the objective, and
   * march as one body. An enemy wave with a tactic hands over to `BattleGroups`; without one each man
   * attack-moves to his own file at the objective, at the slowest man's pace.
   */
  private spawnFormed(fx: WaveEffect, origin: { x: number; z: number }, position: { x: number; z: number }): void {
    const order = fx.formation!;
    const kinds = fx.units.flatMap((u) => new Array<UnitKind>(u.count).fill(u.kind));
    const tags = fx.units.flatMap((u) => new Array<string | undefined>(u.count).fill('tag' in u ? u.tag : undefined));
    const ranged = kinds.map((k) => unitClassFor(k) === 'ranged');
    const mounted = kinds.map((k) => unitClassFor(k) === 'cavalry');
    const objective = fx.owner === 1 ? this.waveObjective(fx, position) : null;
    // A standing force (a reinforcement, a garrison) faces where it is told; a wave faces its objective. A
    // force that forms where it spawns, with nowhere to march, faces the other side's base.
    const away = this.game.playerCenter(fx.owner === 1 ? 0 : 1);
    const faceTo =
      fx.type === 'reinforce' && fx.facing
        ? this.resolvePoint(fx.facing)
        : objective && distance2D(origin.x, origin.z, objective.x, objective.z) > 1
          ? objective
          : away;
    const fwd = facing(origin, faceTo);
    const spacing = Math.max(1.5, ...kinds.map((k) => unitSpacing(k) + 0.1));
    const slots = formationSlots(ranged, order, spacing);
    // The Andean host is a crowd, not a drilled rank: loosen each man's place a little.
    const jitter = order === 'host' ? spacing * 0.35 : 0;
    const members: BattleMember[] = [];
    const units: Unit[] = [];
    kinds.forEach((kind, i) => {
      const jx = (this.game.rng.float() - 0.5) * 2 * jitter;
      const jz = (this.game.rng.float() - 0.5) * 2 * jitter;
      const slot = { lateral: slots[i].lateral + jx, depth: slots[i].depth + jz };
      const at = slotToWorld(origin, fwd, slot);
      const tag = tags[i];
      const unit = this.game.spawnScriptedUnit(kind, fx.owner, at.x, at.z, tag);
      if (tag) this.spawnedCount.set(tag, (this.spawnedCount.get(tag) ?? 0) + 1);
      unit.yaw = unit.targetYaw = angleTo(0, 0, fwd.x, fwd.z);
      members.push({ id: unit.id, ranged: ranged[i], mounted: mounted[i], ...slot });
      units.push(unit);
    });
    if (fx.tactic?.kind === 'hold_works') {
      // A garrison on its works: each man takes his place on the position and holds it, shooting from it
      // and answering what comes close, never leaving it to chase (the defensive stance's leash).
      units.forEach((unit, i) => {
        unit.setCombatStance('defensivo');
        unit.issueOrder({ kind: OrderKind.MOVE, target: slotToWorld(position, fwd, members[i]) });
      });
      if (fx.tactic.breaks)
        this.battleGroups.track(
          fx.owner,
          units.map((u) => u.id),
          origin,
        );
      return;
    }
    if (!objective) return;
    const march = distance2D(origin.x, origin.z, objective.x, objective.z);
    // A wave that marches into battle has ranks to lose: its morale is watched until it breaks or dies.
    if (fx.type === 'wave')
      this.battleGroups.track(
        fx.owner,
        units.map((u) => u.id),
        origin,
        fx.press ? { ...objective } : undefined,
      );
    if (fx.type === 'wave' && fx.tactic) {
      // The halt line never falls behind the spawn: a short approach halts half way.
      const tactic = fx.tactic;
      const standoff = Math.min(tactic.standoff, march / 2);
      this.battleGroups.add(fx.owner, objective, fwd, { ...tactic, standoff }, members, fx.waits);
      return;
    }
    // A force told to hold (`objective: 'position'`) forms its ranks on that position; a wave marches its
    // files onto the objective at the pace of its slowest man on foot or horse (guns follow at their own).
    const holds = fx.objective === 'position' && !(fx.type === 'wave' && fx.target);
    const marching = units.filter((u) => unitClassFor(u.kind) !== 'siege');
    const slowest = Math.min(...(marching.length ? marching : units).map((u) => u.stats.speed));
    units.forEach((unit, i) => {
      const goal = holds
        ? slotToWorld(objective, fwd, members[i])
        : slotToWorld(objective, fwd, { lateral: members[i].lateral, depth: 0 });
      unit.issueOrder({ kind: OrderKind.ATTACK_MOVE, target: goal });
      if (!holds && unitClassFor(unit.kind) !== 'siege') unit.moveSpeedLimit = slowest;
    });
  }

  /** The legacy wave: each man at a random point inside `radius`, each on his own attack-move. */
  private spawnScattered(fx: WaveEffect, origin: { x: number; z: number }, position: { x: number; z: number }): void {
    for (const u of fx.units) {
      for (let i = 0; i < u.count; i++) {
        const jitter = (this.game.rng.float() - 0.5) * (fx.radius ?? 6) * 2;
        const k = (this.game.rng.float() - 0.5) * (fx.radius ?? 6) * 2;
        const tag = 'tag' in u ? u.tag : undefined;
        const unit = this.game.spawnScriptedUnit(u.kind, fx.owner, origin.x + jitter, origin.z + k, tag);
        if (fx.type === 'wave' && fx.stance) unit.setCombatStance(fx.stance);
        if (tag) this.spawnedCount.set(tag, (this.spawnedCount.get(tag) ?? 0) + 1);
        if (fx.owner === 1) {
          // enemy waves attack a target: an explicit point, the objective position, or the player base
          const t = this.waveObjective(fx, position);
          unit.issueOrder({ kind: OrderKind.ATTACK_MOVE, target: { x: t.x, z: t.z } });
        }
      }
    }
  }

  private applyOtherEffect(fx: Exclude<TriggerEffect, WaveEffect>): void {
    switch (fx.type) {
      case 'strike': {
        const p = this.resolvePoint(fx.pos);
        if (fx.rocks) {
          const { rocks, ...blow } = fx;
          this.rolling.push({ left: ROCKS_ROLL, blow: { ...blow, quiet: true } });
          this.game.rollRocks?.(this.resolvePoint(rocks), p, fx.radius);
          break;
        }
        if (fx.miss) {
          this.fallShort(p);
          break;
        }
        if (fx.blast) this.blowUp(p);
        const owner = fx.owner ?? 1;
        let struck = this.game.units.values() as Iterable<Unit>;
        if (fx.entityTag && fx.count !== undefined) struck = this.nearest(this.unitsTagged(fx.entityTag), p, fx.count);
        for (const unit of struck) {
          if (unit.owner !== owner || unit.dead) continue;
          if (fx.unitKinds && !fx.unitKinds.includes(unit.kind)) continue;
          if (fx.entityTag) {
            if (unit.tag !== fx.entityTag) continue;
          } else if (distance2D(unit.pos.x, unit.pos.z, p.x, p.z) > fx.radius) continue;
          unit.takeDamage(fx.damage, -1);
          if (fx.quiet) continue;
          this.game.particles?.emit({
            x: unit.pos.x,
            y: unit.pos.y + 0.6,
            z: unit.pos.z,
            count: 12,
            color: 0xffaa55,
            kind: 'explosion',
            speed: 3,
            life: 0.35,
            size: 1.4,
            spread: 2.2,
          });
          this.game.particles?.emit({
            x: unit.pos.x,
            y: unit.pos.y + 0.8,
            z: unit.pos.z,
            count: 6,
            color: 0x6a6258,
            kind: 'smoke',
            speed: 1.4,
            life: 1.6,
            size: 1.4,
          });
        }
        break;
      }
      case 'ration': {
        const mouths = this.playerFighters();
        const store = this.game.players[0].resources;
        store.food = Math.max(0, store.food - Math.ceil(mouths * fx.perHead));
        break;
      }
      case 'setback':
        if (this.objState.get(fx.objectiveId) === 'activo')
          this.holdTimers.set(fx.objectiveId, Math.max(0, (this.holdTimers.get(fx.objectiveId) ?? 0) - fx.seconds));
        break;
      case 'desert': {
        const to = this.resolvePoint(fx.pos);
        const ranks = [...this.game.units.values()].filter(
          (u) =>
            u.owner === 0 &&
            (!u.tag || !!fx.tags?.includes(u.tag)) &&
            !u.bystander &&
            SIEGE_FIGHTERS.includes(unitClassFor(u.kind)),
        );
        this.nearest(ranks, to, fx.count).forEach((u) => this.leaveRanks(u, fx.as, to));
        break;
      }
      case 'load': {
        this.nearest(this.unitsTagged(fx.from), this.resolvePoint(fx.pos), fx.count).forEach((u) => (u.tag = fx.as));
        if (this.countAlive(fx.from) > 0) {
          if (fx.next) this.activate(fx.next, false);
          break;
        }
        for (const id of fx.spent) if (this.objState.get(id) === 'activo') this.objState.set(id, 'failed');
        break;
      }
      case 'advance':
        for (const unit of this.byTag(fx.entityTag)) this.battleGroups.release(unit.id);
        break;
      case 'withdraw': {
        const to = this.resolvePoint(fx.pos);
        const from = fx.from ? this.resolvePoint(fx.from) : null;
        const radius = fx.radius ?? Infinity;
        const routed: number[] = [];
        const called: number[] = [];
        for (const unit of this.game.units.values()) {
          if (unit.owner !== fx.owner || unit.dead) continue;
          if (fx.entityTag && unit.tag !== fx.entityTag) continue;
          if (from && distance2D(unit.pos.x, unit.pos.z, from.x, from.z) > radius) continue;
          if (fx.disband) this.game.dismissUnit(unit.id);
          else if (fx.rout) routed.push(unit.id);
          else {
            called.push(unit.id);
            unit.issueOrder({ kind: OrderKind.MOVE, target: { x: to.x, z: to.z } });
            if (fx.pace !== undefined) unit.moveSpeedLimit = fx.pace;
          }
        }
        this.battleGroups.callOff(called, to);
        if (routed.length) this.battleGroups.routTo(fx.owner, routed, to);
        // A person sent away is not a person lost: the goal that guards them waits for their return.
        if (fx.disband && fx.owner === 0 && fx.entityTag && this.countAlive(fx.entityTag) === 0)
          this.spawnedCount.delete(fx.entityTag);
        break;
      }
      case 'flood': {
        const p = this.resolvePoint(fx.pos);
        const reach = (b: Building): number => distance2D(b.pos.x, b.pos.z, p.x, p.z);
        [...this.game.buildings.values()]
          .filter((b) => b.owner === 0 && !b.dead && b.kind === fx.buildingKind && reach(b) <= fx.radius)
          .sort((a, b) => reach(a) - reach(b) || a.id - b.id)
          .slice(0, fx.count)
          .forEach((b) => b.takeDamage(b.maxHp * 100));
        break;
      }
      case 'rest': {
        const at = fx.pos ? this.resolvePoint(fx.pos) : null;
        for (const unit of this.game.units.values()) {
          if (unit.owner !== (fx.owner ?? 0) || unit.dead) continue;
          if (fx.entityTag && unit.tag !== fx.entityTag) continue;
          if (at && distance2D(unit.pos.x, unit.pos.z, at.x, at.z) > (fx.radius ?? 8)) continue;
          unit.hp = unit.maxHp;
        }
        break;
      }
      case 'dialogue':
        this.triggerDialogue(fx.text, fx.duration ?? 5, fx.speaker, fx.urgent, this.closedCheck(fx.until));
        break;
      case 'act':
        if (fx.pause) this.game.hud.showActCard(fx.kicker, fx.title, fx.text, fx.image, fx.closing);
        else {
          this.game.hud.showActPlaque(fx.kicker, fx.title, fx.closing);
          this.triggerDialogue(fx.text, 5, fx.speaker);
        }
        break;
      case 'site_phase':
        this.game.setSitePhase(fx.phase);
        break;
      case 'reveal':
        this.game.revealDiscovery(fx.heritageId);
        break;
      case 'explore': {
        const p = this.resolvePoint(fx.pos);
        this.game.fow?.explore(p.x, p.z, fx.radius);
        break;
      }
      case 'ritual': {
        const p = this.resolvePoint(fx.pos);
        this.game.playSiteRitual(p.x, p.z, fx.sound);
        break;
      }
      case 'memory': {
        this.game.retireCharacter(fx.tag);
        const p = this.resolvePoint(fx.pos);
        this.game.raiseMemoryStone(fx.tag, p.x, p.z, fx.label, fx.form);
        break;
      }
      case 'environment':
        this.game.startEnvironmentalEvent(fx.event, fx.instant);
        break;
      case 'city':
        this.city?.suffer(fx);
        break;
      case 'resources': {
        const p = this.game.players[fx.player ?? 0];
        if (p) {
          for (const [key, value] of Object.entries(fx.amount)) {
            // A loss takes what there is: a store never goes below empty.
            const kind = key as keyof typeof p.resources;
            p.resources[kind] = Math.max(0, p.resources[kind] + value);
          }
        }
        break;
      }
      case 'objective': {
        if (fx.state === 'activate') {
          this.activate(fx.objectiveId, fx.announce === true);
          break;
        }
        // A finished goal is never un-finished: an act's scripted "fail" must not flip a bonus the
        // player already earned.
        const next = fx.state === 'complete' ? 'completed' : 'failed';
        const current = this.objState.get(fx.objectiveId);
        if (current === 'completed' || current === next) break;
        this.objState.set(fx.objectiveId, next);
        break;
      }
      case 'camera': {
        const p = this.resolvePoint(fx.pos);
        if (fx.yaw !== undefined) this.game.camera.setYaw(fx.yaw);
        if (fx.zoom === undefined && fx.seconds === undefined) this.game.camera.focusOn(p.x, p.z);
        else {
          // `seconds` without `zoom` glides at the current framing.
          const aim = this.framed(p);
          const zoom = fx.zoom ?? this.game.camera.getZoom();
          this.game.camera.flyTo(aim.x, aim.z, zoom, fx.seconds ?? 1.8, false);
        }
        if (fx.reveal) {
          // A narrated look at the valley/Inticancha: show it explored even before a unit walks there,
          // so the fogged site never becomes a black cut in the chapter-card beat. The next frame's
          // `RuntimeController.updateFow` upload sends the change.
          this.game.fow.explore(p.x, p.z, fx.reveal);
        }
        break;
      }
      case 'truce':
        this.game.declareTruce(fx.owner ?? 1);
        break;
      case 'victory':
        this.win();
        break;
      case 'defeat':
        this.defeat(fx.text);
        break;
    }
  }

  /** Show a line under a speaker, with that commander's portrait when the name resolves. */
  private speak(name: string, text: string, duration: number, urgent?: boolean, stale?: () => boolean): void {
    const cmd = commanderFor(name);
    this.game.hud.showDialogue(cmd?.name ?? name, text, duration, cmd?.id, urgent, stale);
  }

  /** Whether any of these goals has closed, met or lost: what was said about them is old news. */
  private closedCheck(ids?: readonly string[]): (() => boolean) | undefined {
    if (!ids?.length) return undefined;
    return () => ids.some((id) => ['completed', 'failed'].includes(this.objState.get(id) ?? ''));
  }

  private triggerDialogue(text: string, duration = 5, speaker?: string, urgent?: boolean, stale?: () => boolean): void {
    if (speaker) {
      // A named speaker keeps their (stylized) portrait even when the mission has a narrator.
      this.speak(speaker, text, duration, urgent, stale);
      return;
    }
    // A line may be written as `Nombre: —texto`. Only a prefix that resolves to a commander is a speaker:
    // anything else is prose and stays with the narrator.
    const line = splitSpeaker(text);
    if (line) {
      this.game.hud.showDialogue(line.commander.name, line.text, duration, line.commander.id, urgent, stale);
      return;
    }
    this.speak(this.def.narrator ?? 'Comandante', text, duration, urgent, stale);
  }

  private win(): void {
    if (this.ended || this.winning) return;
    this.winning = true;
    // The goal that ends the mission may also own a closing beat (Tambotoco's founded Inticancha):
    // fire the triggers on goals completed this tick before the mission stops evaluating them.
    this.fireCompletionTriggers();
    this.ended = true;
    this.won = true;
    // A protect goal can only fail while the match runs; reaching victory with the
    // escort alive is what completes it, so the victory card credits it as achieved.
    for (const o of this.def.objectives) {
      if (o.kind === 'protect' && this.objState.get(o.id) === 'activo') this.objState.set(o.id, 'completed');
    }
    this.onEnd(true);
  }

  /** The mission is won and the player stays in its living city: it goes on, with no goals left. */
  staying = false;

  stay(): boolean {
    this.staying = !!this.city?.active && !this.city.def.abandoned && this.won === true;
    return this.staying;
  }

  /** Why the mission was lost, when it has words of its own for the end screen. */
  lostTo: string | null = null;

  private defeat(text?: string): void {
    if (this.ended) return;
    this.ended = true;
    this.won = false;
    if (text) this.game.hud.showDialogue(this.def.narrator ?? 'Comandante', text, 4);
    this.onEnd(false);
  }

  /**
   * Record a resource handed over at a site. A hand-over scoped to a heritage (`deliverToHeritage`)
   * credits every active goal of that resource at that monument, so the required goal and a concurrent
   * optional one both track the same load and the player pays it once. Without a scope, the legacy
   * behaviour fills the required goals first and then the optional ones.
   */
  recordDelivery(resource: keyof Resources, amount: number, objectiveId?: string, heritageId?: string): number {
    const ordered = objectiveId
      ? this.def.objectives.filter((objective) => objective.id === objectiveId)
      : heritageId
        ? this.def.objectives.filter((objective) => objective.heritageId === heritageId)
        : [
            ...this.def.objectives.filter((objective) => !objective.optional),
            ...this.def.objectives.filter((objective) => objective.optional),
          ];
    if (!objectiveId && !heritageId) {
      let remaining = amount;
      for (const objective of ordered) {
        if (remaining <= 0) break;
        if (objective.kind !== 'deliver' || objective.resource !== resource) continue;
        if (this.objState.get(objective.id) !== 'activo') continue;
        const target = objective.count ?? 0;
        const current = this.delivered.get(objective.id) ?? 0;
        if (current >= target) continue;
        const delta = Math.min(remaining, target - current);
        this.delivered.set(objective.id, current + delta);
        remaining -= delta;
        if (current + delta >= target) this.complete(objective.id);
      }
      const recorded = amount - remaining;
      if (recorded > 0) this.checkAllComplete();
      return recorded;
    }
    let recorded = 0;
    for (const objective of ordered) {
      if (objective.kind !== 'deliver' || objective.resource !== resource) continue;
      if (this.objState.get(objective.id) !== 'activo') continue;
      const target = objective.count ?? 0;
      const current = this.delivered.get(objective.id) ?? 0;
      if (current >= target) continue;
      const delta = Math.min(amount, target - current);
      this.delivered.set(objective.id, current + delta);
      recorded = Math.max(recorded, delta);
      if (current + delta >= target) this.complete(objective.id);
    }
    if (recorded > 0) this.checkAllComplete();
    return recorded;
  }

  /**
   * Finished goods the completed work turns have produced. A good is not a resource and has no store of its
   * own: it is read back from the `yields` objective that made it, whose state the save already carries. A
   * restored save therefore cannot duplicate it, and a repeated objective cannot produce it twice.
   */
  /** Goods the completed work turns produced, before any hand-over spends them. */
  producedGoods(): Map<string, number> {
    const goods = new Map<string, number>();
    for (const o of this.def.objectives) {
      if (!o.yields || this.objState.get(o.id) !== 'completed') continue;
      goods.set(o.yields.good, (goods.get(o.yields.good) ?? 0) + 1);
    }
    return goods;
  }

  /**
   * Goods still available: the work turns' products minus every basket already handed over. The basket is
   * spent by its `deliver` objective (recorded in `delivered`, which the save carries), so a second hand-over
   * cannot reuse the same batch, and a restored save neither duplicates nor refunds it.
   */
  craftedGoods(): Map<string, number> {
    // A living city keeps its goods in store: the hand-over spends them there.
    if (this.city) return this.city.stock();
    const goods = this.producedGoods();
    for (const o of this.def.objectives) {
      if (!o.goods || (this.delivered.get(o.id) ?? 0) <= 0) continue;
      for (const [good, need] of Object.entries(o.goods)) {
        const left = (goods.get(good) ?? 0) - need;
        if (left > 0) goods.set(good, left);
        else goods.delete(good);
      }
    }
    return goods;
  }

  /** A basket read against a stock of goods. */
  private basketAgainst(made: Map<string, number>, basket: GoodBasket): GoodStock[] {
    return Object.entries(basket).map(([good, need]) => ({ good, have: made.get(good) ?? 0, need }));
  }

  /** Each good a basket needs with what the workshops have produced and not yet handed over. */
  basketGoods(basket: GoodBasket): GoodStock[] {
    return this.basketAgainst(this.craftedGoods(), basket);
  }

  /** Each good a basket needs with the available count and the shortfall (empty when it is ready). */
  basketShortfall(basket: GoodBasket): GoodStock[] {
    return this.basketGoods(basket).filter(isGoodShort);
  }

  /** The shortfall of a basket against what was produced, ignoring baskets already handed over. */
  private producedShortfall(basket: GoodBasket): GoodStock[] {
    return this.basketAgainst(this.producedGoods(), basket).filter(isGoodShort);
  }

  /** Whether every good of a hand-over basket has been produced. */
  goodsReady(o: ObjectiveDef): boolean {
    return !!o.goods && this.basketShortfall(o.goods).length === 0;
  }

  /**
   * Record a craft hand-over at a field card: the basket of a `deliver` objective whose goods the workshops
   * produced. Nothing moves in the four-resource economy and the basket is not spent from a stock (the goods
   * are the completed work turns themselves), so one objective can hand it over exactly once, even across a
   * save and restore.
   */
  recordGoodsDelivery(objectiveId: string): number {
    const o = this.objective(objectiveId);
    if (!o || o.kind !== 'deliver' || !o.goods) return 0;
    if (this.objState.get(o.id) !== 'activo') return 0;
    if ((this.delivered.get(o.id) ?? 0) > 0) return 0;
    if (!this.goodsReady(o)) return 0;
    if (this.city && !this.city.spend(o.goods)) return 0;
    this.delivered.set(o.id, 1);
    this.complete(o.id);
    this.checkAllComplete();
    return 1;
  }

  /** The active `deliver` objective a field card collects materials for, if any. */
  /**
   * The barter a heritage partner offers (a `deliver` objective with `returns`): open once its objective is
   * active, and it stays open after the objective is met, so merchants keep trading.
   */
  barterFor(heritageId: string): ObjectiveDef | null {
    return (
      this.def.objectives.find(
        (objective) =>
          objective.kind === 'deliver' &&
          objective.returns &&
          objective.heritageId === heritageId &&
          (this.objState.get(objective.id) === 'activo' || this.objState.get(objective.id) === 'completed'),
      ) ?? null
    );
  }

  /** Heritage partners whose barter is open (the merchants' destinations). */
  barterPartners(): string[] {
    return this.def.objectives
      .filter((objective) => objective.heritageId && this.barterFor(objective.heritageId) === objective)
      .map((objective) => objective.heritageId!);
  }

  activeDeliveryFor(heritageId: string): { def: ObjectiveDef; delivered: number } | null {
    const o = this.def.objectives.find(
      (objective) =>
        objective.kind === 'deliver' &&
        objective.heritageId === heritageId &&
        this.objState.get(objective.id) === 'activo',
    );
    return o ? { def: o, delivered: this.delivered.get(o.id) ?? 0 } : null;
  }

  /**
   * A caravan unloaded at (x, z) after a trade run: the first active `supply` goal whose circle contains the
   * market takes its goods from the player's stores and counts the arrival. Without the goods the trip is
   * wasted, not counted, so the network really has to be provisioned. A goal with `from` also checks the
   * run's origin market, so goods travel the authored way between centres instead of appearing at the target.
   */
  caravanArrived(x: number, z: number, origin?: { x: number; z: number }): void {
    const p = this.game.players[0];
    if (!p) return;
    this.city?.caravanArrived(x, z);
    for (const o of this.def.objectives) {
      if (o.kind !== 'supply' || !o.pos) continue;
      if (this.objState.get(o.id) !== 'activo') continue;
      const done = this.delivered.get(o.id) ?? 0;
      if (done >= (o.count ?? 0)) continue;
      const at = this.resolvePoint(o.pos);
      if (Math.hypot(x - at.x, z - at.z) > (o.radius ?? 12)) continue;
      if (o.from) {
        const from = this.resolvePoint(o.from);
        const reach = o.fromRadius ?? o.radius ?? 12;
        if (!origin || Math.hypot(origin.x - from.x, origin.z - from.z) > reach) {
          this.game.hud.showToast(t('hud.supply.wrongOrigin'), 'warning');
          return;
        }
      }
      const resource = o.resource ?? 'food';
      const amount = o.amount ?? 0;
      if (p.resources[resource] < amount) {
        this.game.hud.showToast(t('hud.supply.empty'), 'warning');
        return;
      }
      const cost: Partial<Resources> = { [resource]: -amount };
      this.game.runtime.adjustStock(0, cost);
      this.delivered.set(o.id, done + 1);
      this.game.hud.showToast(t('hud.supply.delivered', { current: done + 1, target: o.count ?? 0 }), 'info');
      return;
    }
  }

  /** Re-apply the latest monument phase set by an already fired trigger (after a load). */
  private restoreSitePhase(): void {
    if (this.game.sitePhaseRestored) {
      // A save's phase is authoritative and triggers are not replayed, but a phase added later leaves older
      // saves behind: an explicit migration moves only that one transition forward.
      for (const rule of this.def.sitePhaseMigrations ?? []) {
        if (this.game.sitePhase !== rule.fromPhase || !this.fired.has(rule.triggerId)) continue;
        this.game.setSitePhase(rule.toPhase);
      }
      return;
    }
    let phase: Extract<TriggerEffect, { type: 'site_phase' }>['phase'] | null = null;
    let at = -Infinity;
    for (const tr of this.def.triggers) {
      if (!this.fired.has(tr.id)) continue;
      const firedAt = this.lastFired.get(tr.id) ?? 0;
      for (const fx of tr.effects) {
        if (fx.type === 'site_phase' && firedAt >= at) {
          phase = fx.phase;
          at = firedAt;
        }
      }
    }
    if (phase) this.game.setSitePhase(phase);
    else {
      let best = -1;
      for (const rule of this.def.legacyPhases ?? []) {
        if (this.objState.get(rule.objectiveId) !== 'completed') continue;
        const order = phaseOrder(this.game.sitePhasePlan, rule.phase);
        if (order > best) {
          phase = rule.phase;
          best = order;
        }
      }
      if (phase) this.game.setSitePhase(phase);
    }
  }

  /**
   * Re-apply what fired triggers left on the world but the save does not hold: environmental events and
   * truces. It runs whether or not the save carried its site phase (a save's phase used to end the restore
   * early, so a truce was lost on load and the integrated side fought again).
   */
  private restoreTriggerWorldState(): void {
    const events = new Set<string>();
    for (const tr of this.def.triggers) {
      if (!this.fired.has(tr.id)) continue;
      for (const fx of tr.effects) {
        if (fx.type === 'environment') events.add(fx.event);
        // A truce is not in the save: re-apply it without marching the warriors home again.
        if (fx.type === 'truce') this.game.declareTruce(fx.owner ?? 1, true);
      }
    }
    if (!this.game.environmentRestored) for (const event of events) this.game.startEnvironmentalEvent(event, true);
  }

  /** World anchor of an active objective, for the minimap. */
  getObjectiveAnchor(id: string): { x: number; z: number } | null {
    const o = this.objective(id);
    if (!o) return null;
    if (o.kind === 'canal_open' || o.kind === 'canal_closed')
      return o.pos ? this.resolvePoint(o.pos) : this.game.canalSite;
    if (o.kind === 'network') {
      const node = o.nodes?.find((point) => {
        const p = this.resolvePoint(point);
        return ![...this.game.buildings.values()].some(
          (b) =>
            b.owner === 0 &&
            b.kind === o.buildingKind &&
            b.constructionComplete &&
            !b.dead &&
            distance2D(b.pos.x, b.pos.z, p.x, p.z) < (o.radius ?? 12),
        );
      });
      return node ? this.resolvePoint(node) : null;
    }
    return o.pos ? this.resolvePoint(o.pos) : null;
  }

  /** For HUD: state of an objective by id. */
  getObjectiveState(id: string): ObjState {
    return this.objState.get(id) ?? 'pendiente';
  }

  /** A building with an unlock opens once its objective is active or done; the rest are always open. */
  isBuildingUnlocked(kind: BuildingKind): boolean {
    const id = this.def.buildingUnlocks?.[kind];
    return !id || this.isOpenOrDone(id);
  }

  /** The units this mission trains at a building on top of its usual ones, once each is open. */
  unitsTrainedAt(kind: BuildingKind): UnitKind[] {
    return (this.def.unitTraining ?? [])
      .filter((t) => t.building === kind && (!t.after || this.isOpenOrDone(t.after)))
      .map((t) => t.unit);
  }

  private isOpenOrDone(id: string): boolean {
    const state = this.objState.get(id);
    return state === 'activo' || state === 'completed';
  }

  /** Whether the city meets everything a `city` goal asks right now. */
  private cityReached(o: ObjectiveDef): boolean {
    const { current, target, wellbeing } = this.cityProgress(o);
    return current >= target && (!wellbeing || wellbeing.current >= wellbeing.need);
  }

  /** How much of a `city` goal the city has reached: families, wellbeing points and pieces in store. */
  private cityProgress(o: ObjectiveDef): ObjectiveProgress {
    const { families, wellbeing, goods, homes, hosted, provinces } = o.city ?? {};
    const basket = goods ? this.basketGoods(goods) : [];
    const have = this.city?.families() ?? 0;
    const mood = Math.floor(this.city?.wellbeing ?? 0);
    const fine = homes
      ? (this.city?.homes
          .census()
          .slice(homes.level)
          .reduce((sum, n) => sum + n, 0) ?? 0)
      : 0;
    const bonded = provinces
      ? Math.min(provinces.count, this.city?.provinces?.bonded(provinces.bond, provinces.ids) ?? 0)
      : 0;
    const counts = [
      { id: 'families' as const, have, need: families ?? 0 },
      { id: 'homes' as const, have: fine, need: homes?.count ?? 0 },
      { id: 'hosted' as const, have: this.city?.groupsHosted() ?? 0, need: hosted ?? 0 },
      { id: 'provinces' as const, have: bonded, need: provinces?.count ?? 0 },
    ]
      .filter((part) => part.need > 0)
      .map((part) => ({ ...part, have: Math.min(part.have, part.need) }));
    return {
      current:
        counts.reduce((sum, part) => sum + part.have, 0) + basket.reduce((sum, g) => sum + Math.min(g.have, g.need), 0),
      target: counts.reduce((sum, part) => sum + part.need, 0) + basket.reduce((sum, g) => sum + g.need, 0),
      format: 'count',
      ...(goods ? { goods: basket } : {}),
      ...(wellbeing ? { wellbeing: { current: mood, need: wellbeing } } : {}),
      ...(counts.length > 1 ? { parts: counts } : {}),
    };
  }

  /** Signature of the opened buildings and units, so the command panel redraws when one opens. */
  unlockedBuildingsKey(): string {
    const buildings = Object.keys(this.def.buildingUnlocks ?? {}) as BuildingKind[];
    const units = this.def.unitTraining ?? [];
    return [
      ...buildings.map((k) => (this.isBuildingUnlocked(k) ? 1 : 0)),
      ...units.map((t) => (!t.after || this.isOpenOrDone(t.after) ? 1 : 0)),
    ].join('');
  }

  /** Whether a goal is met, or lost and left behind (`survivable`). */
  private settled(id: string): boolean {
    const state = this.objState.get(id);
    return state === 'completed' || (state === 'failed' && !!this.objective(id)?.survivable);
  }

  /** Whether a prerequisite is done: itself, or any alternative of its `group` (the road not taken counts). */
  private met(id: string): boolean {
    if (this.settled(id)) return true;
    const group = this.objective(id)?.group;
    return !!group && this.def.objectives.some((o) => o.group === group && this.objState.get(o.id) === 'completed');
  }

  /** Whether a hidden/pending objective has met its prerequisites. */
  canActivateObjective(id: string): boolean {
    const def = this.objective(id);
    if (!def || this.objState.get(id) !== 'pendiente') return false;
    if (def.requires && !this.met(def.requires)) return false;
    return (def.requiresAll ?? []).every((other) => this.met(other));
  }

  /**
   * Whether an `awaitsCall` objective only waits for the player's call: its prerequisite is done and the
   * monument card already offers the button (the tutorial treats it as under way, so its tip shows first).
   */
  isAwaitingCall(id: string): boolean {
    return this.objective(id)?.awaitsCall === true && this.canActivateObjective(id);
  }

  /** Activate a hidden or pending objective (e.g. a field-card action). */
  activateObjective(id: string): boolean {
    return this.activate(id, true);
  }

  /** Shared activation path; triggers can opt out of the new-goal toast. */
  private activate(id: string, announce: boolean): boolean {
    const def = this.objective(id);
    if (!def || this.objState.get(id) !== 'pendiente') return false;
    if (!this.canActivateObjective(id)) {
      // A one-shot trigger may fire before the objective it gates on completes; retry on that completion.
      // An objective the player calls is never queued: an early call must not start it on its own later.
      if (!def.awaitsCall) this.deferredActivations.set(id, announce);
      return false;
    }
    this.deferredActivations.delete(id);
    this.activatedAt.set(id, this.timer);
    if (def.kind === 'build' && def.newOnly) this.buildBaseline.set(id, this.countBuilt(def));
    this.objState.set(id, 'activo');
    if (this.evalObjective(def) === 'win') {
      this.complete(id);
      return true;
    }
    // A beat of the story («night falls») asks nothing of the player: it is no new goal.
    if (announce && !isStoryBeat(def))
      this.game.hud?.announceObjective('new', def.title, this.getObjectiveAnchor(id), id);
    return true;
  }

  /** Activate any objective whose prerequisite completed after its trigger had already fired. */
  private retryDeferredActivations(): void {
    for (const [id, announce] of [...this.deferredActivations]) {
      if (this.objState.get(id) !== 'pendiente') {
        this.deferredActivations.delete(id);
        continue;
      }
      this.activate(id, announce);
    }
  }

  /** Numeric progress for the HUD, or null for objectives without a meter. */
  getObjectiveProgress(id: string): ObjectiveProgress | null {
    const o = this.objective(id);
    if (!o) return null;
    const progress = this.kindProgress(o);
    const secondsLeft = this.objState.get(id) === 'activo' ? this.secondsLeft(o) : null;
    return progress && secondsLeft !== null ? { ...progress, secondsLeft } : progress;
  }

  /** A goal's own meter, by its kind. */
  private kindProgress(o: ObjectiveDef): ObjectiveProgress | null {
    const p = this.game.players[0];
    switch (o.kind) {
      case 'gather':
        if (o.stockpile) {
          const stock = this.stockOf(o);
          return {
            current: stock.reduce((sum, s) => sum + s.have, 0),
            target: stock.reduce((sum, s) => sum + s.need, 0),
            format: 'count',
            stock,
          };
        }
        return {
          current: this.gatherCurrent(o),
          target: o.count ?? 0,
          format: 'count',
        };
      case 'build':
        return { current: this.builtProgress(o), target: o.count ?? 1, format: 'count' };
      case 'deliver':
        return {
          current: Math.min(this.delivered.get(o.id) ?? 0, o.count ?? 0),
          target: o.count ?? 0,
          format: 'count',
          ...(o.goods ? { goods: this.basketGoods(o.goods) } : {}),
        };
      case 'starve':
        return {
          current: this.storesLeft(o),
          target: o.siege?.most ?? o.time ?? 0,
          format: 'time',
          stores: true,
        };
      case 'supply':
      case 'sway':
        return {
          current: Math.min(this.delivered.get(o.id) ?? 0, o.count ?? 0),
          target: o.count ?? 0,
          format: 'count',
        };
      case 'network':
        return { current: this.countNetwork(o), target: o.count ?? o.nodes?.length ?? 0, format: 'count' };
      case 'wait':
        return {
          current: Math.min(this.timer - (this.activatedAt.get(o.id) ?? 0), this.waitTime(o)),
          target: this.waitTime(o),
          format: 'time',
        };
      case 'survive':
      case 'defend':
        return {
          current: Math.min(this.timer - (this.activatedAt.get(o.id) ?? 0), o.time ?? 0),
          target: o.time ?? 0,
          format: 'time',
        };
      case 'hold': {
        const need = this.holdNeed(o);
        return {
          current: this.holdTimers.get(o.id) ?? 0,
          target: o.time ?? 0,
          format: 'time',
          ...(!o.workAt && (need > 1 || o.unitKind)
            ? { crew: { current: this.holdCrewCount(o), need, unitKind: o.unitKind } }
            : {}),
          ...(o.clearEnemies ? { enemies: this.enemiesInside(o) } : {}),
          ...(o.leadKind ? { lead: { unitKind: o.leadKind, present: this.holdLeadPresent(o) } } : {}),
          ...(o.consume ? { upkeep: { resource: o.consume.resource, perSecond: o.consume.perSecond } } : {}),
          ...(o.consume?.materials ? { materials: this.materialsLeft(o) } : {}),
        };
      }
      case 'inspect': {
        const ids = o.heritageIds ?? [];
        const visited = ids.filter((hid) => this.game.isHeritageVisited(hid)).length;
        if (!ids.length) return null;
        if (o.pos) return { current: visited === ids.length && this.reached(o) ? 1 : 0, target: 1, format: 'count' };
        return { current: visited, target: ids.length, format: 'count' };
      }
      case 'canal_open':
      case 'canal_closed': {
        // A goal scoped to the intake needs a crew there: the panel says so instead of a mute 0/1.
        return {
          current: this.canalDone(o) ? 1 : 0,
          target: 1,
          format: 'count',
          ...(o.pos ? { crew: { current: this.unitsInside(o), need: 1 } } : {}),
        };
      }
      case 'reach':
        return {
          current: this.reached(o) ? 1 : 0,
          target: 1,
          format: 'count',
          ...(o.clearEnemies ? { enemies: this.enemiesInside(o) } : {}),
        };
      case 'city': {
        const progress = this.cityProgress(o);
        if (!o.city?.sustain) return progress;
        // Every condition is met: the time it has lasted is what is left to see.
        if (progress.current >= progress.target)
          return { ...progress, current: this.holdTimers.get(o.id) ?? 0, target: o.city.sustain, format: 'time' };
        return progress;
      }
      case 'reach_era':
        return { current: p.era, target: o.era ?? 0, format: 'count' };
      case 'research':
        return { current: o.tech && p.techs.has(o.tech) ? 1 : 0, target: 1, format: 'count' };
      default:
        return null;
    }
  }

  /** Snapshot the mission state (used by save/load). */
  toSave(): MissionSave {
    return {
      started: this.started,
      ended: this.ended,
      won: this.won,
      ...(this.staying ? { staying: true } : {}),
      timer: this.timer,
      objState: [...this.objState.entries()],
      fired: [...this.fired],
      lastFired: [...this.lastFired.entries()],
      fireCounts: [...this.fireCounts.entries()],
      spawnedCount: [...this.spawnedCount.entries()],
      holdTimers: [...this.holdTimers.entries()],
      activatedAt: [...this.activatedAt.entries()],
      buildBaseline: [...this.buildBaseline.entries()],
      delivered: [...this.delivered.entries()],
      heritage: this.game.getVisitedHeritage(),
      deferredActivations: [...this.deferredActivations.entries()],
      battleGroups: this.battleGroups.toSave(),
      waveBodies: this.battleGroups.bodiesToSave(),
      ...(this.city ? { city: this.city.toSave() } : {}),
      ...(this.ammunition ? { ammunition: this.ammunition.toSave() } : {}),
    };
  }

  applySave(s: MissionSave): void {
    this.started = s.started;
    this.ended = s.ended;
    this.won = s.won ?? null;
    this.staying = s.staying ?? false;
    this.timer = s.timer;
    this.objState = new Map(s.objState);
    // Campaign objectives can change between versions; a loaded save keeps the
    // states it knows and starts any new objective in its default state.
    for (const o of this.def.objectives) {
      if (!this.objState.has(o.id)) this.objState.set(o.id, this.defaultState(o));
    }
    this.fired = new Set(s.fired);
    this.lastFired = new Map(s.lastFired);
    // Older saves have no per-trigger counts: a repeating trigger that already fired counts as one.
    this.fireCounts = new Map(s.fireCounts ?? [...this.fired].map((id) => [id, 1] as [string, number]));
    this.spawnedCount = new Map(s.spawnedCount);
    this.holdTimers = new Map(s.holdTimers ?? []);
    this.activatedAt = new Map(s.activatedAt ?? []);
    this.buildBaseline = new Map(s.buildBaseline ?? []);
    // Older saves have no timestamps: a beat that was already running restarts from the load, never
    // completing instantly. A newer save keeps a beat active from the start without one (it counts from 0).
    for (const o of this.def.objectives) {
      if (s.activatedAt || o.kind !== 'wait' || this.objState.get(o.id) !== 'activo') continue;
      if (!this.activatedAt.has(o.id)) this.activatedAt.set(o.id, this.timer);
    }
    this.stalledHolds.clear();
    this.deferredActivations = new Map(s.deferredActivations ?? []);
    this.delivered = new Map(s.delivered ?? []);
    // A craft hand-over counts a basket, not raw materials. An older save may carry stone progress on it,
    // or may have completed it with stone: drop that progress, and reopen a completed hand-over whose
    // workshop goods were never made (unless the mission already ended with it). The goods themselves are
    // read from the completed work turns, so a batch already finished is not lost.
    for (const o of this.def.objectives) {
      if (o.kind !== 'deliver' || !o.goods) continue;
      if (this.objState.get(o.id) !== 'completed') {
        this.delivered.set(o.id, 0);
        continue;
      }
      if (this.ended || this.city || this.producedShortfall(o.goods).length === 0) continue;
      this.objState.set(o.id, 'activo');
      this.delivered.set(o.id, 0);
    }
    this.battleGroups.applySave(s.battleGroups);
    this.battleGroups.applyBodies(s.waveBodies);
    if (s.city) this.city?.applySave(s.city);
    if (s.ammunition) this.ammunition?.applySave(s.ammunition);
    this.game.setVisitedHeritage(s.heritage ?? []);
    this.restoreSitePhase();
    this.restoreTriggerWorldState();
    // The huaca markers are presentation only and are not saved: rebuild the ones whose trigger
    // already ran, so a loaded match keeps the legend's places on the board.
    for (const trigger of this.def.triggers) {
      if (!this.fired.has(trigger.id)) continue;
      for (const fx of trigger.effects) {
        if (fx.type === 'memory') this.applyEffect(fx);
      }
    }
    // New hidden objectives can be added after a save was written. Their activation trigger may
    // already be in `fired`, so repair them from the saved site phase or their prerequisite. The
    // prerequisite branch only fires when the activating trigger already ran; otherwise the normal
    // trigger evaluation will activate it on the next update (and command-only objectives like the
    // optional assembly stay pending until the player asks for them).
    const repaired = new Set<string>();
    for (const o of this.def.objectives) {
      if (this.objState.get(o.id) !== 'pendiente') continue;
      if (this.defaultState(o) === 'activo') {
        // It opens with the mission now, though it was hidden when this save was written.
        this.objState.set(o.id, 'activo');
        repaired.add(o.id);
      } else if (o.afterPhase && this.phaseReached(o.afterPhase)) {
        this.objState.set(o.id, 'completed');
        repaired.add(o.id);
      } else if (o.requires && this.objState.get(o.requires) === 'completed' && this.activationTriggerFired(o.id)) {
        this.objState.set(o.id, 'activo');
        repaired.add(o.id);
      }
    }
    // A save whose site already reached a phase must not replay the trigger that raised it.
    const plan = this.game.sitePhasePlan;
    for (const tr of this.def.triggers) {
      const phase = tr.effects.find((fx) => fx.type === 'site_phase');
      if (phase?.type !== 'site_phase') continue;
      if (phaseOrder(plan, this.game.sitePhase) >= phaseOrder(plan, phase.phase)) this.fired.add(tr.id);
    }
    // A repaired objective must not replay the one-shot trigger that already produced its state.
    for (const id of repaired) {
      if (this.objState.get(id) !== 'completed') continue;
      for (const tr of this.def.triggers) {
        if (
          tr.condition.type === 'objective' &&
          tr.condition.objectiveId === id &&
          tr.condition.state === 'completed'
        ) {
          this.fired.add(tr.id);
        }
      }
    }
  }

  /** Whether a one-shot trigger that activates this objective already fired in the save. */
  private activationTriggerFired(id: string): boolean {
    return this.def.triggers.some(
      (tr) =>
        this.fired.has(tr.id) &&
        tr.effects.some((fx) => fx.type === 'objective' && fx.objectiveId === id && fx.state === 'activate'),
    );
  }

  /** Whether the authored site stands at `phase` or later. */
  private phaseReached(phase: string): boolean {
    const plan = this.game.sitePhasePlan;
    if (!plan) return false;
    const target = phaseOrder(plan, phase);
    return target >= 0 && phaseOrder(plan, this.game.sitePhase) >= target;
  }
}
