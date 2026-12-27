import { BuildingKind, OrderKind, UnitKind } from '../core/types';
import type { Resources } from '../core/types';
import type { Building } from '../entities/Building';
import type { Unit } from '../entities/Unit';
import { distance2D } from '../util/math';
import { t } from '../i18n';
import type { MissionContext } from './MissionContext';
import type { GoodBasket, MissionPoint } from './types';

/** A centre the state keeps far from its capital: what its people expect, and what their land gives back. */
export interface CityProvinceDef {
  id: string;
  name: string;
  at: MissionPoint;
  radius: number;
  /** Goods one caravan brings it. */
  asks: GoodBasket;
  /** What it asks for instead while a drought dries the city. */
  droughtAsks?: GoodBasket;
  /** What the caravan takes home. */
  gives: Partial<Resources>;
}

/**
 * The bonds of a state without a conquering army: each centre rules through local people, who stay close while the
 * capital's fine goods reach them. An idle caravan at the seat loads what the most neglected centre expects.
 */
export interface CityProvincesDef {
  /** Where the caravans start from: the capital's own centre. */
  seat: MissionPoint;
  seatRadius: number;
  centres: readonly CityProvinceDef[];
  /** Bond points a caravan adds, and those lost each second; a drought multiplies the loss. */
  bond: number;
  fade: number;
  droughtFade: number;
  /** A technology that slows the loss down (the quipus that keep count of what each centre is owed). */
  steady?: { tech: string; fade: number };
  /** Pieces the caravans leave in store for the city, by good. */
  reserve: GoodBasket;
}

export interface CityProvinceState {
  def: CityProvinceDef;
  bond: number;
  /** Caravans on their way there with goods. */
  coming: number;
  /** What its next caravan has to carry, and whether the drought changed it. */
  asks: GoodBasket;
  pressing: boolean;
  /** The first good the store lacks for its next caravan, or null. */
  short: string | null;
}

export interface CityProvincesSave {
  /** Centres that stand, with their bond (0..100). */
  bonds: [id: string, bond: number][];
  /** Loaded caravans and the centre each one goes to. */
  cargo: [unit: number, id: string][];
}

/** Bond a centre starts from when it is founded, and the one below which it reads as drifting away. */
export const START_BOND = 40;
export const WEAK_BOND = 30;
/** A centre that was warned about must come this close again before it is warned about once more. */
const STEADY_BOND = 40;
/** Above this bond a centre is content and no caravan is sent. */
const CONTENT_BOND = 90;
const CHECK_SECONDS = 1;

/** What the provinces need from the city's stores. */
export interface ProvinceStores {
  stockOf(good: string): number;
  spend(basket: GoodBasket): boolean;
}

/** The provincial centres of a living city and the caravans that keep them close. */
export class CityProvinces {
  private bonds = new Map<string, number>();
  private cargo = new Map<number, string>();
  private weak = new Set<string>();
  private timer = 0;
  private dry = false;

  constructor(
    private readonly game: MissionContext,
    readonly def: CityProvincesDef,
    private readonly stores: ProvinceStores,
  ) {}

  /** The player's centre standing at a point, or null. */
  private marketAt(point: MissionPoint, radius: number): Building | null {
    const at = this.game.resolveMissionPoint(point);
    for (const b of this.game.buildings.values()) {
      if (b.owner !== 0 || b.kind !== BuildingKind.MARKET || !b.constructionComplete || b.dead) continue;
      if (distance2D(b.pos.x, b.pos.z, at.x, at.z) <= radius) return b as Building;
    }
    return null;
  }

  private centreAt(x: number, z: number): CityProvinceDef | null {
    return (
      this.def.centres.find((c) => {
        const at = this.game.resolveMissionPoint(c.at);
        return distance2D(x, z, at.x, at.z) <= c.radius;
      }) ?? null
    );
  }

  /** The bond of a centre, or null while it does not stand. */
  bondOf(id: string): number | null {
    return this.bonds.get(id) ?? null;
  }

  /** Centres, among `ids` or all, whose bond reaches `bond`. */
  bonded(bond: number, ids?: readonly string[]): number {
    let n = 0;
    for (const [id, value] of this.bonds) if (value >= bond && (!ids || ids.includes(id))) n++;
    return n;
  }

  /** Whether the city's own caravans, not market trade, move goods at this place. */
  owns(x: number, z: number): boolean {
    const seat = this.game.resolveMissionPoint(this.def.seat);
    return distance2D(x, z, seat.x, seat.z) <= this.def.seatRadius || this.centreAt(x, z) !== null;
  }

  private asksOf(def: CityProvinceDef): GoodBasket {
    return (this.dry && def.droughtAsks) || def.asks;
  }

  private shortOf(def: CityProvinceDef): string | null {
    const lacks = Object.entries(this.asksOf(def)).find(
      ([good, n]) => this.stores.stockOf(good) - n < (this.def.reserve[good] ?? 0),
    );
    return lacks ? lacks[0] : null;
  }

  private comingTo(id: string): number {
    let n = 0;
    for (const to of this.cargo.values()) if (to === id) n++;
    return n;
  }

  /** The centres that stand, as the panel shows them. */
  states(): CityProvinceState[] {
    return this.def.centres.flatMap((def) => {
      const bond = this.bonds.get(def.id);
      if (bond === undefined) return [];
      const pressing = this.dry && !!def.droughtAsks;
      return [{ def, bond, coming: this.comingTo(def.id), asks: this.asksOf(def), pressing, short: this.shortOf(def) }];
    });
  }

  /** Bond points each centre loses per second now. */
  private fading(dry: boolean): number {
    const { fade, droughtFade, steady } = this.def;
    const kept = steady && this.game.players[0]?.techs?.has(steady.tech) ? steady.fade : 1;
    return fade * (dry ? droughtFade : 1) * kept;
  }

  /** Leaders feasted at the capital go home closer to it: every centre that stands gains. */
  celebrate(points: number): void {
    this.shift(points);
  }

  /** Every centre that stands comes closer or drifts away at once (what the capital shares, or keeps, in a drought). */
  shift(points: number): void {
    for (const [id, bond] of this.bonds) this.bonds.set(id, Math.max(0, Math.min(100, bond + points)));
  }

  /** The player's caravans, wherever they are. */
  caravans(): number {
    let n = 0;
    for (const u of this.game.units.values()) if (u.owner === 0 && !u.dead && u.kind === UnitKind.CARAVAN) n++;
    return n;
  }

  /** Whether the caravans have their centre in the capital to load at. */
  seated(): boolean {
    return this.marketAt(this.def.seat, this.def.seatRadius) !== null;
  }

  update(dt: number, dry: boolean): void {
    this.dry = dry;
    const fading = this.fading(dry);
    for (const [id, bond] of this.bonds) {
      const next = Math.max(0, bond - fading * dt);
      this.bonds.set(id, next);
      if (next >= STEADY_BOND) this.weak.delete(id);
      else if (next < WEAK_BOND && !this.weak.has(id)) {
        this.weak.add(id);
        const name = this.def.centres.find((c) => c.id === id)?.name ?? id;
        this.game.hud.showToast(t('city.toast.bondWeak', { name }), 'warning');
      }
    }
    this.timer += dt;
    if (this.timer < CHECK_SECONDS) return;
    this.timer = 0;
    const seat = this.marketAt(this.def.seat, this.def.seatRadius);
    const markets = new Map<string, Building>();
    for (const c of this.def.centres) {
      const market = this.marketAt(c.at, c.radius);
      if (!market) {
        this.bonds.delete(c.id);
        continue;
      }
      markets.set(c.id, market);
      if (!this.bonds.has(c.id)) this.bonds.set(c.id, START_BOND);
    }
    // A load whose caravan or centre is gone is lost with it.
    for (const [unit, id] of this.cargo) {
      const u = this.game.units.get(unit);
      if (!u || u.dead || !markets.has(id)) this.cargo.delete(unit);
    }
    if (seat) this.dispatch(seat, markets);
  }

  /** Idle caravans standing at a centre take the road; one parked elsewhere is left to the player. */
  private dispatch(seat: Building, markets: Map<string, Building>): void {
    for (const u of this.game.units.values()) {
      if (u.owner !== 0 || u.dead || u.kind !== UnitKind.CARAVAN || u.orderQueue.length > 0) continue;
      const at = (b: Building) => distance2D(u.pos.x, u.pos.z, b.pos.x, b.pos.z) <= (b.radius ?? 3) + 9;
      const loaded = this.cargo.get(u.id);
      const waiting = !loaded && at(seat);
      (u as Unit).unladen = waiting;
      if (loaded) this.send(u as Unit, seat, markets.get(loaded)!);
      else if (at(seat)) {
        const next = this.neediest();
        if (!next || !this.stores.spend(this.asksOf(next))) continue;
        (u as Unit).unladen = false;
        this.cargo.set(u.id, next.id);
        this.send(u as Unit, seat, markets.get(next.id)!);
      } else {
        const here = [...markets.values()].find(at);
        if (here) this.send(u as Unit, here, seat);
      }
    }
  }

  /** The centre that most needs a caravan the store can load, counting the ones already on the road. */
  private neediest(): CityProvinceDef | null {
    let best: CityProvinceDef | null = null;
    let lowest = CONTENT_BOND;
    for (const { def, bond, coming, short } of this.states()) {
      const due = bond + coming * this.def.bond;
      if (short || due >= lowest) continue;
      best = def;
      lowest = due;
    }
    return best;
  }

  private send(u: Unit, from: Building, to: Building): void {
    u.issueOrder({ kind: OrderKind.TRADE, entityId: to.id, origin: { x: from.pos.x, z: from.pos.z } });
  }

  /** A caravan reached a centre: a loaded one hands over its goods and takes home what the land gives. */
  arrived(x: number, z: number): void {
    const centre = this.centreAt(x, z);
    const bond = centre && this.bonds.get(centre.id);
    if (!centre || bond === null || bond === undefined) return;
    let nearest: number | null = null;
    let closest = Infinity;
    for (const [unit, id] of this.cargo) {
      const u = this.game.units.get(unit);
      if (id !== centre.id || !u) continue;
      const d = distance2D(u.pos.x, u.pos.z, x, z);
      if (d < closest) [nearest, closest] = [unit, d];
    }
    // One the player sent by hand carries nothing yet: it takes what the store can spare.
    if (nearest !== null) this.cargo.delete(nearest);
    else if (this.shortOf(centre) || !this.stores.spend(this.asksOf(centre))) return;
    this.bonds.set(centre.id, Math.min(100, bond + this.def.bond));
    this.game.runtime.adjustStock(0, centre.gives);
    this.game.hud.showToast(t('city.toast.bond', { name: centre.name }), 'success');
  }

  toSave(): CityProvincesSave {
    return { bonds: [...this.bonds], cargo: [...this.cargo] };
  }

  applySave(s: CityProvincesSave): void {
    this.bonds = new Map(s.bonds);
    this.cargo = new Map(s.cargo);
  }
}
