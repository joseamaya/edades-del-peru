import { BuildingKind, OrderKind, UnitKind, type HarvestSource, type Resources } from '../core/types';
import { CANAL_DRY_DROUGHT } from '../model/defs/canal';
import type { Building } from '../entities/Building';
import type { CitySave } from '../game/saveTypes';
import { rainLevel } from '../core/environment';
import { distance2D } from '../util/math';
import { CityHomes, type CityHomesDef } from './CityHomes';
import { peopleOut, pickErrand, type CityStreets, type CityStreetsDef } from './CityStreets';
import type { RigVariant } from '../model/defs/modelAssets';
import type { MissionContext } from './MissionContext';
import { CityProvinces, type CityProvincesDef } from './CityProvinces';
import { CityHardship, type CityHardshipDef } from './CityHardship';
import type { GoodBasket, MissionPoint } from './types';
import { t } from '../i18n';

/** A workshop that keeps producing while it stands, has its materials and room for one more piece. */
export interface CityWorkshopDef {
  good: string;
  building: BuildingKind;
  /** Seconds one piece takes, and what it costs when the work begins. */
  time: number;
  cost: Partial<Resources>;
  /** Pieces of another workshop each one takes (the bone carver works the bones of the corral's llamas). */
  uses?: GoodBasket;
  /** Pieces the workshop keeps before it rests. */
  cap: number;
  icon: string;
}

/** The city turns a workshop's surplus into fighters: they present themselves at the warriors' house. */
export interface CityGuardDef {
  good: string;
  unit: UnitKind;
  /** Food each one takes to the road. */
  food: number;
  every: number;
  /** Fighters of this kind the city keeps under arms. */
  max: number;
}

/** How the mission names a need: its icon and label in the panel, and what to do when it is short. */
export interface CityNeedWords {
  icon: string;
  label: string;
  advice: string;
}

/**
 * Two sources of food the families need at once, as Caral's valley needed Áspero's fish and Áspero the valley's
 * crops. The communal stock stays one; each larder only remembers how much of its own food came in lately.
 */
export interface CityLarderDef {
  sea: readonly HarvestSource[];
  valley: readonly HarvestSource[];
  /** Food each larder holds at most. */
  cap: number;
  /** Seconds of eating below which a larder reads as running short. */
  short: number;
}

/** A step in the centre's fame: once this objective is done, bigger groups of visitors come. */
export interface CityVisitorStage {
  after: string;
  people: number;
}

/**
 * Visitors who come to the centre from afar. The city feeds each group from its store and serves it with what
 * its workshops make; a group well received leaves goods from its land and spreads the word, one that finds nothing does not.
 */
export interface CityVisitorsDef {
  /** From the first groups to the largest; none comes before the first step. */
  stages: readonly CityVisitorStage[];
  /** They stop coming for good once this objective is done. */
  until?: string;
  /** Seconds between two groups at half renown. */
  every: number;
  /** The wait after a group that was well received, when it is shorter: the word is out on the road. */
  soon?: number;
  /** Seconds a group waits to be received, and stays once it is. */
  patience: number;
  stay: number;
  foodEach: number;
  /** People one piece of each good serves at the feast. */
  serves: GoodBasket;
  /** What each visitor leaves, and how much more they leave with a place for the exchange. */
  gives: Partial<Resources>;
  exchange?: { building: BuildingKind; bonus: number };
  /** Bond each provincial centre gains when a group of its leaders is received (`CityProvinces`). */
  bond?: number;
  icon: string;
}

/** People seen walking away with their bundles, and where to. */
export interface CityLeaversDef {
  people: readonly RigVariant[];
  to: MissionPoint;
}

/**
 * A blow the mission deals the city once (a drought to share out, a quake's aftermath), from a trigger's `city`
 * effect. The families who go are seen leaving their dwellings.
 */
export interface CityBlow {
  wellbeing?: number;
  /** Points every provincial centre gains or loses. */
  bond?: number;
  leave?: CityLeaversDef & {
    /** Dwellings left empty; those within `radius` of `from`, when given. */
    homes: number;
    from?: MissionPoint;
    radius?: number;
    /** Workers who go with them. */
    hands?: number;
  };
}

/** While `from` is done and `until` is not, the centre receives nobody and its drain is choked. */
export interface CityClosureDef {
  from: string;
  until: string;
  /** What the panel advises meanwhile. */
  advice: string;
  /** The visitors who were there, seen leaving from the square. */
  leavers?: CityLeaversDef & { at: MissionPoint };
}

/** A living city: families that ask for things, workshops that never close and, where there was one, a trade road. */
export interface CityDef {
  /** The city wakes when this objective completes. */
  startsAfter: string;
  /** Dwellings that improve with what they have around them. */
  homes: CityHomesDef;
  /** Food one family eats per second. */
  foodPerFamily: number;
  /** Replaces the single `food` need with one per source. */
  larder?: CityLarderDef;
  /** Families also ask for this good once `after` is open; one piece lasts a family `lasts` seconds. */
  household: { good: string; lasts: number; after: string };
  workshops: CityWorkshopDef[];
  guards?: { house: BuildingKind; reserve: number; units: CityGuardDef[] };
  /** Content families bring new hands; neglected ones leave. */
  growth: { min: number; every: number; maxWorkers: number };
  decline: { below: number; every: number; minWorkers: number };
  /** What hunger and thirst do to the city; without it they only lower the wellbeing. */
  hardship?: CityHardshipDef;
  /** Caravans standing at either market go back and forth on their own and barter this good. */
  route?: {
    from: MissionPoint;
    to: MissionPoint;
    radius: number;
    good: string;
    amount: number;
    /** Pieces that never leave the store: the caravans only carry what the city can spare. */
    reserve: number;
    gives: Partial<Resources>;
  };
  /** Groups that come to see the centre and have to be received. */
  visitors?: CityVisitorsDef;
  closure?: CityClosureDef;
  /** Its people seen about the city. */
  streets?: CityStreetsDef;
  /** Provincial centres kept close by the caravans that leave the capital. */
  provinces?: CityProvincesDef;
  /**
   * The canal drains the city instead of bringing its water: the `water` need is that the gate stands open, and it
   * only counts once this objective is done. The dwellings drink from the springs and rivers of `homes`.
   */
  drains?: string;
  /** A drought dries the canal the dwellings drink from. */
  droughtDries?: boolean;
  /** The people leave the city for good at the end: there is nothing to stay in after the victory. */
  abandoned?: boolean;
  /** The mission's own words for its needs; the rest use the shared ones. */
  words?: Partial<Record<CityNeedId, CityNeedWords>>;
}

export type CityNeedId = 'water' | 'food' | 'sea' | 'valley' | 'household';

export interface CityNeed {
  id: CityNeedId;
  /** 0 unmet .. 1 fully met. */
  met: number;
}

export interface CityWorkshopState {
  def: CityWorkshopDef;
  stock: number;
  progress: number;
  paused: boolean;
  /** How fast it works with the families living near it: 1 with none. */
  pace: number;
  /** Why it is idle: the resource it lacks, another workshop's piece, a full store, hungry hands, or the player's own order. */
  idle: keyof Resources | 'full' | 'paused' | 'hungry' | { good: string } | null;
}

/** The group on its way or at the centre, as the panel tells it. */
export interface CityVisitorsState {
  /** People in the group, and what receiving it takes. */
  people: number;
  food: number;
  goods: GoodBasket;
  /** `coming`: on the road; `waiting`: at the centre, not received yet; `staying`: at the feast. */
  phase: 'coming' | 'waiting' | 'staying';
  /** Seconds left of that phase. */
  left: number;
  renown: number;
  hosted: number;
}

/** Wellbeing the city starts from, and how fast it moves toward what the needs deserve (points per second). */
const START_WELLBEING = 60;
const WELLBEING_SPEED = 0.7;
const ROUTE_CHECK_SECONDS = 2;
/** Renown the centre starts from, what a well-received group adds and what a neglected one takes (0..100). */
const START_RENOWN = 50;
const RENOWN_HOSTED = 10;
const RENOWN_MISSED = 15;
/** What each need weighs in the families' wellbeing. */
const NEED_WEIGHT: Record<CityNeedId, number> = { food: 3, sea: 2, valley: 2, water: 2, household: 2 };

/** How fast the monumental works go at a wellbeing of 0..100: 0.6 for a neglected city, 1.4 for a content one. */
export function cityWorkPace(wellbeing: number): number {
  return 0.6 + 0.8 * Math.max(0, Math.min(1, wellbeing / 100));
}

/** Where the needs pull the wellbeing: their weighted mean, 0..100. */
export function wellbeingTarget(needs: CityNeed[]): number {
  let sum = 0;
  let weight = 0;
  for (const need of needs) {
    sum += NEED_WEIGHT[need.id] * Math.max(0, Math.min(1, need.met));
    weight += NEED_WEIGHT[need.id];
  }
  return weight > 0 ? (100 * sum) / weight : 100;
}

/** The mission's city: its state lives here and travels in the mission save. */
export class City {
  readonly homes: CityHomes;
  /** The provincial centres, in the missions whose city keeps some. */
  readonly provinces: CityProvinces | null;
  readonly hardship: CityHardship | null;
  active = false;
  wellbeing = START_WELLBEING;
  needs: CityNeed[] = [];
  private goods = new Map<string, number>();
  /** Progress (0..1) of each workshop's piece in hand; absent while none is started. */
  private inHand = new Map<string, number>();
  private paused = new Set<string>();
  private idleReason = new Map<string, CityWorkshopState['idle']>();
  /** Fraction of a household piece already worn out. */
  private wear = 0;
  /** Food left of each source, and how much of it had been harvested at the last count. */
  private larder = { sea: { left: 0, seen: 0 }, valley: { left: 0, seen: 0 } };
  private growTimer = 0;
  private leaveTimer = 0;
  private guardTimers = new Map<string, number>();
  private routeTimer = 0;
  private warned = false;
  private guests = {
    phase: 'coming' as CityVisitorsState['phase'],
    timer: 0,
    people: 0,
    renown: START_RENOWN,
    hosted: 0,
    /** Whether the last group found its feast. */
    welcomed: false,
  };

  constructor(
    private readonly game: MissionContext,
    readonly def: CityDef,
    /** Whether an objective is met / open, read from the mission. */
    private readonly done: (id: string) => boolean,
    private readonly open: (id: string) => boolean,
    unlocked: (kind: BuildingKind) => boolean,
  ) {
    this.homes = new CityHomes(
      game,
      def.homes,
      def.workshops.map((w) => w.building),
      unlocked,
      (level, improved, first) => {
        // The first of its kind is news; the rest show on the map and in the panel.
        if (improved && !first) return;
        const text = t(improved ? 'city.toast.improved' : 'city.toast.worsened', {
          name: level.name,
          count: level.families,
        });
        game.hud.showToast(text, improved ? 'success' : 'warning');
      },
    );
    this.provinces = def.provinces
      ? new CityProvinces(game, def.provinces, {
          stockOf: (good) => this.stockOf(good),
          spend: (basket) => this.spend(basket),
        })
      : null;
    this.hardship = def.hardship
      ? new CityHardship(def.hardship, {
          inhabited: () => this.homes.inhabited(),
          dwellings: () => this.homes.census().reduce((a, b) => a + b, this.homes.empty()),
          vacate: () => this.vacate(),
          warn: (need, seconds) =>
            game.hud.showToast(t(need === 'water' ? 'city.toast.thirst' : 'city.toast.hunger', { seconds }), 'warning'),
        })
      : null;
  }

  stockOf(good: string): number {
    return this.goods.get(good) ?? 0;
  }

  /** Pieces in store by good, for baskets and goals. */
  stock(): Map<string, number> {
    return new Map([...this.goods].filter(([, n]) => n > 0));
  }

  spend(basket: GoodBasket): boolean {
    if (Object.entries(basket).some(([good, n]) => this.stockOf(good) < n)) return false;
    for (const [good, n] of Object.entries(basket)) this.goods.set(good, this.stockOf(good) - n);
    return true;
  }

  /** Families living in the city: better dwellings lodge more. */
  families(): number {
    return this.homes.families();
  }

  workPace(): number {
    return this.active ? cityWorkPace(this.wellbeing) : 1;
  }

  /** Seconds until the next family arrives, or null while none is on its way. */
  arrivalIn(): number | null {
    if (!this.active || !this.canGrow()) return null;
    return Math.max(0, this.def.growth.every - this.growTimer);
  }

  /** Whether the dwellings are full: content families stay away until there is room. */
  crowded(): boolean {
    const p = this.game.players[0];
    return !!p && p.populationUsed >= p.populationCap;
  }

  /** The workshop that makes the families' household pieces, while none stands; null once one does. */
  missingHouseholdShop(): BuildingKind | null {
    const shop = this.def.workshops.find((w) => w.good === this.def.household.good);
    return shop && !this.finished(shop.building) ? shop.building : null;
  }

  workshopAt(kind: BuildingKind): CityWorkshopState | null {
    const def = this.def.workshops.find((w) => w.building === kind);
    const shop = this.finished(kind);
    if (!def || !this.active || !shop) return null;
    return {
      def,
      stock: this.stockOf(def.good),
      progress: this.inHand.get(def.good) ?? 0,
      pace: this.homes.workshopPace(shop.pos),
      paused: this.paused.has(def.good),
      idle: this.paused.has(def.good) ? 'paused' : (this.idleReason.get(def.good) ?? null),
    };
  }

  /** Stop or resume a workshop, so its clay can go to the huaca instead. */
  toggleWorkshop(good: string): void {
    if (!this.paused.delete(good)) this.paused.add(good);
  }

  /** Whether a disaster keeps the centre shut (`CityDef.closure`). */
  closed(): boolean {
    const { closure } = this.def;
    return !!closure && this.done(closure.from) && !this.done(closure.until);
  }

  /** Take a blow from the mission's story. */
  suffer(blow: CityBlow): void {
    if (blow.wellbeing) this.wellbeing = Math.max(0, Math.min(100, this.wellbeing + blow.wellbeing));
    if (blow.bond) this.provinces?.shift(blow.bond);
    const { leave } = blow;
    if (!leave) return;
    const near = leave.from && { ...this.game.resolveMissionPoint(leave.from), radius: leave.radius ?? Infinity };
    for (let i = 0; i < leave.homes; i++) {
      const home = this.homes.vacate(near);
      if (!home) break;
      this.game.familyLeaves?.({ x: home.pos.x, z: home.pos.z }, leave.to, leave.people);
    }
    for (let i = 0; i < (leave.hands ?? 0); i++) {
      const hand = this.loseWorker();
      if (hand) this.game.familyLeaves?.(hand, leave.to, leave.people.slice(0, 1));
    }
  }

  update(dt: number): void {
    if (!this.active) {
      if (!this.done(this.def.startsAfter)) return;
      this.active = true;
      this.fillLarder();
    }
    this.updateNeeds(dt);
    this.hardship?.update(dt, this.needs);
    const met = (id: CityNeedId) => (this.needs.find((n) => n.id === id)?.met ?? 0) >= 1;
    const fed = this.def.larder ? met('sea') && met('valley') : met('food');
    this.homes.update(dt, {
      fed,
      household: met('household'),
      householdLater: !this.open(this.def.household.after),
      running: this.canalRuns(),
      dry: this.dry(),
      // Nobody moves into a city that is being given up while its valley has no water.
      leaving: !!this.hardship?.suffering() || (!!this.def.abandoned && this.dry()),
      gone: !!this.def.abandoned,
    });
    this.updateWorkshops(dt);
    this.updatePeople(dt);
    this.updateGuards(dt);
    this.updateRoute(dt);
    this.updateVisitors(dt);
    this.provinces?.update(dt, this.dry());
  }

  /** Whether the canal brings water: its gate is open and no drought has dried it. */
  canalRuns(): boolean {
    return this.game.isCanalOpen() && !this.dry();
  }

  dry(): boolean {
    return !!this.def.droughtDries && (this.game.environment?.drought ?? 0) >= CANAL_DRY_DROUGHT;
  }

  /** Whether the rains have the river in flood: the gate is better shut, and nobody should ask to open it. */
  flooded(): boolean {
    return rainLevel(this.game.environment ?? {}) > 0;
  }

  private harvested(kinds: readonly HarvestSource[]): number {
    return kinds.reduce((sum, kind) => sum + this.game.harvestedBy(0, kind), 0);
  }

  /** The city wakes on the surplus its people already gathered. */
  private fillLarder(): void {
    const def = this.def.larder;
    if (!def) return;
    for (const side of ['sea', 'valley'] as const)
      this.larder[side] = { left: def.cap, seen: this.harvested(def[side]) };
  }

  /** What the families eat, half from each source; an empty store feeds nobody, whatever came in before. */
  private larderNeeds(def: CityLarderDef, eaten: number, dt: number, fed: number): CityNeed[] {
    return (['sea', 'valley'] as const).map((id) => {
      const side = this.larder[id];
      const seen = this.harvested(def[id]);
      side.left = Math.max(0, Math.min(def.cap, side.left + seen - side.seen) - eaten / 2);
      side.seen = seen;
      const reserve = dt > 0 ? Math.min(def.cap, ((eaten / 2) * def.short) / dt) : 0;
      return { id, met: Math.min(fed, reserve <= 0 ? 1 : Math.min(1, side.left / reserve)) };
    });
  }

  private updateNeeds(dt: number): void {
    const p = this.game.players[0];
    if (!p) return;
    const families = this.families();
    const runs = this.canalRuns() && !(this.def.drains && this.closed());
    const water = runs ? (this.game.runtime.canalShare?.() ?? 1) : 0;
    const eaten = families * this.def.foodPerFamily * dt;
    // Nobody eats in a city that hunger emptied, but nobody comes back to an empty store either.
    const deserted = families === 0 && this.homes.empty() > 0;
    const fed = deserted ? Math.min(1, p.resources.food) : eaten <= 0 ? 1 : Math.min(1, p.resources.food / eaten);
    p.resources.food = Math.max(0, p.resources.food - eaten);
    const needs: CityNeed[] = [
      ...(!this.def.drains || this.done(this.def.drains) ? [{ id: 'water', met: water } as const] : []),
      ...(this.def.larder ? this.larderNeeds(this.def.larder, eaten, dt, fed) : [{ id: 'food', met: fed } as const]),
    ];
    const { good, lasts, after } = this.def.household;
    if (this.open(after)) {
      if (this.stockOf(good) > 0 || this.wear > 0) {
        this.wear += (families * dt) / lasts;
        while (this.wear >= 1 && this.stockOf(good) > 0) {
          this.goods.set(good, this.stockOf(good) - 1);
          this.wear -= 1;
        }
        this.wear = Math.min(this.wear, 1);
      }
      needs.push({ id: 'household', met: this.stockOf(good) > 0 ? 1 : 0 });
    }
    this.needs = needs;
    const target = wellbeingTarget(needs);
    const step = WELLBEING_SPEED * dt;
    this.wellbeing += Math.max(-step, Math.min(step, target - this.wellbeing));
  }

  private updateWorkshops(dt: number): void {
    const p = this.game.players[0];
    if (!p) return;
    for (const w of this.def.workshops) {
      const shop = this.finished(w.building);
      if (!shop) {
        this.idleReason.delete(w.good);
        continue;
      }
      if (this.paused.has(w.good)) continue;
      // The artisans eat what others grow: a piece in hand waits until there is food again.
      if (this.hardship?.isMissing('food')) {
        this.idleReason.set(w.good, 'hungry');
        continue;
      }
      if (this.idleReason.get(w.good) === 'hungry') this.idleReason.set(w.good, null);
      let progress = this.inHand.get(w.good);
      if (progress === undefined) {
        const costs = Object.entries(w.cost) as [keyof Resources, number][];
        const short = costs.find(([resource, cost]) => p.resources[resource] < cost);
        const piece = Object.entries(w.uses ?? {}).find(([good, n]) => this.stockOf(good) < n);
        const idle = this.stockOf(w.good) >= w.cap ? 'full' : (short?.[0] ?? (piece ? { good: piece[0] } : null));
        this.idleReason.set(w.good, idle);
        if (idle) continue;
        for (const [resource, cost] of costs) p.resources[resource] -= cost;
        this.spend(w.uses ?? {});
        progress = 0;
      }
      progress += (dt * this.homes.workshopPace(shop.pos)) / w.time;
      if (progress >= 1) {
        this.goods.set(w.good, this.stockOf(w.good) + 1);
        this.inHand.delete(w.good);
      } else this.inHand.set(w.good, progress);
    }
  }

  private workers(): number[] {
    const ids: number[] = [];
    for (const u of this.game.units.values())
      if (u.owner === 0 && !u.dead && u.kind === UnitKind.WORKER) ids.push(u.id);
    return ids;
  }

  private canGrow(): boolean {
    const { min, maxWorkers } = this.def.growth;
    return this.wellbeing >= min && !this.crowded() && this.workers().length < maxWorkers;
  }

  private updatePeople(dt: number): void {
    const { growth, decline } = this.def;
    this.growTimer = this.canGrow() ? this.growTimer + dt : 0;
    if (this.growTimer >= growth.every) {
      this.growTimer = 0;
      const at = this.game.playerCenter(0);
      const worker = this.game.spawnScriptedUnit(UnitKind.WORKER, 0, at.x + 5, at.z + 5);
      this.game.employ(worker.id);
      this.game.hud.showToast(t('city.toast.arrival'), 'success');
    }
    const neglected = this.wellbeing < decline.below;
    if (neglected && !this.warned) this.game.hud.showToast(t('city.toast.neglected'), 'warning');
    this.warned = neglected;
    // Families driven away by hunger already leave one by one.
    this.leaveTimer = neglected && !this.hardship?.suffering() ? this.leaveTimer + dt : 0;
    if (this.leaveTimer < decline.every) return;
    this.leaveTimer = 0;
    if (this.loseWorker()) this.game.hud.showToast(t('city.toast.departure'), 'warning');
  }

  /** The dwellings with a fire lit: those lived in, while there is food to cook. */
  hearths(): { x: number; z: number }[] {
    return !this.active || this.hardship?.isMissing('food') ? [] : this.homes.lived();
  }

  /** Who is about the city and where they go; null while it sleeps or in the missions that draw nobody. */
  streets(): CityStreets | null {
    const def = this.def.streets;
    if (!def || !this.active) return null;
    const hungry = this.needs.some((n) => (n.id === 'food' || n.id === 'sea' || n.id === 'valley') && n.met <= 0);
    return {
      people: peopleOut(def, {
        families: this.families(),
        dry: this.dry(),
        indoors: hungry || this.flooded(),
      }),
      settled: this.homes.settled(),
      errand: (turn) => pickErrand(this.homes.errands(), turn),
      all: () => this.homes.errands().flat(),
    };
  }

  /** Where the worker who leaves stood, or null when the city keeps its last hands. */
  private loseWorker(): { x: number; z: number } | null {
    const workers = this.workers();
    if (workers.length <= this.def.decline.minWorkers) return null;
    const id = workers[workers.length - 1];
    const { x, z } = this.game.units.get(id)!.pos;
    this.game.dismissUnit(id);
    return { x, z };
  }

  /** A dwelling is left empty, and one of its people stops working for the city. */
  private vacate(): void {
    const home = this.homes.vacate();
    if (!home) return;
    const hand = this.loseWorker();
    const leavers = this.def.hardship?.leavers;
    if (leavers) {
      this.game.familyLeaves?.({ x: home.pos.x, z: home.pos.z }, leavers.to, leavers.people);
      // The hand the city loses does not vanish: that figure walks off from the work it left.
      if (hand) this.game.familyLeaves?.(hand, leavers.to, leavers.people.slice(0, 1));
    }
    this.game.hud.showToast(t(hand ? 'city.toast.vacatedWorker' : 'city.toast.vacated'), 'warning');
  }

  private updateGuards(dt: number): void {
    const p = this.game.players[0];
    if (!this.def.guards) return;
    const { house, reserve, units } = this.def.guards;
    const home = this.finished(house);
    if (!p || !home) return;
    for (const guard of units) {
      let have = 0;
      for (const u of this.game.units.values()) if (u.owner === 0 && !u.dead && u.kind === guard.unit) have++;
      // The first pieces stay in store: the road's basket and the city's goals need them.
      const ready =
        have < guard.max && this.stockOf(guard.good) > reserve && p.resources.food >= guard.food && !this.crowded();
      const time = ready ? (this.guardTimers.get(guard.good) ?? 0) + dt : 0;
      this.guardTimers.set(guard.good, time);
      if (time < guard.every) continue;
      this.guardTimers.set(guard.good, 0);
      this.goods.set(guard.good, this.stockOf(guard.good) - 1);
      p.resources.food -= guard.food;
      this.game.spawnScriptedUnit(guard.unit, 0, home.pos.x + 4, home.pos.z + 4);
    }
  }

  /** On the city's own road goods are bartered, not sold: a trip pays only what its vessels buy. */
  barters(x: number, z: number): boolean {
    if (this.active && this.provinces?.owns(x, z)) return true;
    if (!this.active || !this.def.route) return false;
    const { from, to, radius } = this.def.route;
    return [from, to].some((end) => {
      const at = this.game.resolveMissionPoint(end);
      return distance2D(x, z, at.x, at.z) <= radius;
    });
  }

  /** The player's market standing at one end of the road. */
  private marketAt(point: MissionPoint, radius: number): Building | null {
    const at = this.game.resolveMissionPoint(point);
    for (const b of this.game.buildings.values()) {
      if (b.owner !== 0 || b.kind !== BuildingKind.MARKET || !b.constructionComplete || b.dead) continue;
      if (distance2D(b.pos.x, b.pos.z, at.x, at.z) <= radius) return b as Building;
    }
    return null;
  }

  /** Whether goods can travel: both ends of the road stand. */
  routeOpen(): boolean {
    const { route } = this.def;
    return !!route && !!this.marketAt(route.from, route.radius) && !!this.marketAt(route.to, route.radius);
  }

  /** An idle caravan beside either market takes the road to the other one. One parked elsewhere is left alone. */
  private updateRoute(dt: number): void {
    const { route } = this.def;
    if (!route) return;
    this.routeTimer += dt;
    if (this.routeTimer < ROUTE_CHECK_SECONDS) return;
    this.routeTimer = 0;
    const from = this.marketAt(route.from, route.radius);
    const to = this.marketAt(route.to, route.radius);
    if (!from || !to) return;
    for (const u of this.game.units.values()) {
      if (u.owner !== 0 || u.dead || u.kind !== UnitKind.CARAVAN || u.orderQueue.length > 0) continue;
      const near = (b: Building) => distance2D(u.pos.x, u.pos.z, b.pos.x, b.pos.z) <= (b.radius ?? 3) + 9;
      const origin = near(from) ? from : near(to) ? to : null;
      if (!origin) continue;
      const target = origin === from ? to : from;
      u.issueOrder({ kind: OrderKind.TRADE, entityId: target.id, origin: { x: origin.pos.x, z: origin.pos.z } });
    }
  }

  /** A caravan reached a market: at the far end it barters the valley's goods for the highland's. */
  caravanArrived(x: number, z: number): void {
    if (this.active) this.provinces?.arrived(x, z);
    if (!this.def.route) return;
    const { to, radius, good, amount, reserve, gives } = this.def.route;
    const at = this.game.resolveMissionPoint(to);
    if (!this.active || distance2D(x, z, at.x, at.z) > radius) return;
    if (this.stockOf(good) - amount < reserve || !this.spend({ [good]: amount })) return;
    this.game.runtime.adjustStock(0, gives);
    this.game.hud.showToast(t('city.toast.barter'), 'success');
  }

  /** People in the next group: 0 while nobody comes yet, or any more. */
  private groupSize(): number {
    const def = this.def.visitors;
    if (!def || (def.until && this.done(def.until)) || this.closed()) return 0;
    return def.stages.reduce((people, stage) => (this.done(stage.after) ? stage.people : people), 0);
  }

  /** A known centre is visited more often: 1.4 times the interval with no renown, 0.6 with all of it. */
  private visitInterval(def: CityVisitorsDef): number {
    const wait = def.every * (1.4 - (0.8 * this.guests.renown) / 100);
    return this.guests.welcomed && def.soon ? Math.min(def.soon, wait) : wait;
  }

  /** The visitors as the panel shows them, or null while nobody comes. */
  visitors(): CityVisitorsState | null {
    const def = this.def.visitors;
    if (!def || !this.active) return null;
    const { phase, timer, renown, hosted } = this.guests;
    const people = phase === 'coming' || this.closed() ? this.groupSize() : this.guests.people;
    if (!people) return null;
    const total = { coming: this.visitInterval(def), waiting: def.patience, staying: def.stay }[phase];
    return {
      people,
      food: people * def.foodEach,
      goods: Object.fromEntries(Object.entries(def.serves).map(([good, n]) => [good, Math.ceil(people / n)])),
      phase,
      left: Math.max(0, total - timer),
      renown,
      hosted,
    };
  }

  /** Groups the city has fed and served. */
  groupsHosted(): number {
    return this.guests.hosted;
  }

  /** The quake empties the square: whoever was there goes, and the wait starts over when it opens again. */
  private sendVisitorsHome(): void {
    const g = this.guests;
    const leavers = this.def.closure?.leavers;
    if (g.phase !== 'coming' && leavers) {
      const from = this.game.resolveMissionPoint(leavers.at);
      this.game.familyLeaves?.(from, leavers.to, leavers.people);
    }
    Object.assign(g, { phase: 'coming', people: 0, timer: 0, welcomed: false });
  }

  private updateVisitors(dt: number): void {
    const def = this.def.visitors;
    if (this.closed()) return this.sendVisitorsHome();
    const now = this.visitors();
    const p = this.game.players[0];
    if (!def || !now || !p) return;
    const g = this.guests;
    g.timer += dt;
    if (now.phase === 'waiting' && p.resources.food >= now.food && this.spend(now.goods)) {
      p.resources.food -= now.food;
      const bonus = def.exchange && this.finished(def.exchange.building) ? 1 + def.exchange.bonus : 1;
      const left = Object.entries(def.gives) as [keyof Resources, number][];
      this.game.runtime.adjustStock(
        0,
        Object.fromEntries(left.map(([resource, each]) => [resource, Math.round(each * now.people * bonus)])),
      );
      g.renown = Math.min(100, g.renown + RENOWN_HOSTED);
      g.hosted++;
      g.welcomed = true;
      if (def.bond) this.provinces?.celebrate(def.bond);
      Object.assign(g, { phase: 'staying', timer: 0 });
      this.game.hud.showToast(t('city.toast.hosted', { people: now.people }), 'success');
      return;
    }
    if (now.left > dt) return;
    g.timer = 0;
    if (now.phase === 'coming') {
      Object.assign(g, { phase: 'waiting', people: now.people });
      return;
    }
    if (now.phase === 'waiting') {
      g.renown = Math.max(0, g.renown - RENOWN_MISSED);
      g.welcomed = false;
      this.game.hud.showToast(t('city.toast.unhosted'), 'warning');
    }
    Object.assign(g, { phase: 'coming', people: 0 });
  }

  private finished(kind: BuildingKind): Building | null {
    for (const b of this.game.buildings.values())
      if (b.owner === 0 && b.kind === kind && b.constructionComplete && !b.dead) return b as Building;
    return null;
  }

  toSave(): CitySave {
    return {
      active: this.active,
      wellbeing: this.wellbeing,
      goods: [...this.goods],
      inHand: [...this.inHand],
      paused: [...this.paused],
      wear: this.wear,
      growTimer: this.growTimer,
      leaveTimer: this.leaveTimer,
      guardTimers: [...this.guardTimers],
      routeTimer: this.routeTimer,
      homes: this.homes.toSave(),
      ...(this.hardship ? { hardship: this.hardship.toSave() } : {}),
      ...(this.def.visitors ? { guests: { ...this.guests } } : {}),
      ...(this.provinces ? { provinces: this.provinces.toSave() } : {}),
      ...(this.def.larder
        ? { larder: [this.larder.sea.left, this.larder.sea.seen, this.larder.valley.left, this.larder.valley.seen] }
        : {}),
    };
  }

  applySave(s: CitySave): void {
    this.active = s.active;
    this.wellbeing = s.wellbeing;
    this.goods = new Map(s.goods);
    this.inHand = new Map(s.inHand);
    this.paused = new Set(s.paused);
    this.wear = s.wear;
    this.growTimer = s.growTimer;
    this.leaveTimer = s.leaveTimer;
    this.guardTimers = new Map(s.guardTimers);
    this.routeTimer = s.routeTimer;
    this.homes.applySave(s.homes ?? []);
    if (s.hardship) this.hardship?.applySave(s.hardship);
    if (s.guests) this.guests = { ...this.guests, ...s.guests };
    if (s.provinces) this.provinces?.applySave(s.provinces);
    if (s.larder) {
      const [sea, seaSeen, valley, valleySeen] = s.larder;
      this.larder = { sea: { left: sea, seen: seaSeen }, valley: { left: valley, seen: valleySeen } };
    }
  }
}
