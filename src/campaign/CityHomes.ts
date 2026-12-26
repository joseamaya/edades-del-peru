import { BuildingKind } from '../core/types';
import type { Building } from '../entities/Building';
import type { ModelSpec } from '../model/defs/units';
import { distance2D, nearestOnPath } from '../util/math';
import type { CityErrand } from './CityStreets';
import type { MissionContext } from './MissionContext';
import type { RigVariant } from '../model/defs/modelAssets';
import type { MissionPoint } from './types';

/** What a dwelling needs around it, or inside it, to reach and keep a level. */
export type HomeNeed = 'water' | 'food' | 'household' | 'workshop' | 'fire';
/** The needs that depend on where the dwelling stands. */
export type HomePlaceNeed = Extract<HomeNeed, 'water' | 'workshop' | 'fire'>;
/** The place needs the player meets by raising a building. */
export type HomeBuiltNeed = Exclude<HomePlaceNeed, 'water'>;
/** Whether what a dwelling wants near it can be built yet, is still to be built, or stands somewhere. */
export type HomeProvider = 'locked' | 'unbuilt' | 'standing';

export interface HomeLevelDef {
  name: string;
  icon: string;
  /** Families it lodges, and the people it adds to the population limit. */
  families: number;
  population: number;
  needs: readonly HomeNeed[];
  model: ModelSpec;
}

/** Dwellings improve on their own where life is good, so where the player builds them matters. */
export interface CityHomesDef {
  /** From the plainest to the finest; every new dwelling starts at the first. */
  levels: readonly HomeLevelDef[];
  /** A dwelling its families left; without it, it keeps the plainest level's model. */
  emptyModel?: ModelSpec;
  /** Who is seen rebuilding a dwelling over its old rooms when it improves; without it, the new model just appears. */
  builders?: readonly RigVariant[];
  /** Metres to an open canal, and to a workshop, that count as near. Without the first, the canal gives no water. */
  waterReach?: number;
  workshopReach: number;
  /** Rivers people fetch water from: their course, and metres from it to where somebody stoops at the bank. */
  rivers?: readonly { path: readonly MissionPoint[]; bank: number }[];
  /** Metres to a sacred-fire altar, where some level asks for one. */
  fireReach?: number;
  /** Springs, wetlands and river banks that give water without the canal, drought or not. */
  springs?: readonly { at: MissionPoint; radius: number }[];
  /** Seconds a dwelling takes to improve, and how long it bears a missing need before it falls back. */
  every: number;
  patience: number;
  /** The same, once a drought has dried the canal: they are given up one after another, each a while later. */
  dryPatience?: number;
  /** Extra pace a workshop gains per family living near it, and its limit. */
  handsPace: number;
  handsMax: number;
}

/** What the city as a whole gives every dwelling, whatever its place. */
export interface HomeSupply {
  fed: boolean;
  household: boolean;
  /** The mission has not asked for household pieces yet. */
  householdLater?: boolean;
  /** The canal carries water. */
  running: boolean;
  /** A drought has dried the canal. */
  dry: boolean;
  /** Hunger or thirst is driving families away: nobody moves into an empty dwelling. */
  leaving?: boolean;
  /** The dwellings left empty are given up for good: their people live elsewhere and still count as the community's. */
  gone?: boolean;
}

export interface HomeCheck {
  need: HomeNeed;
  ok: boolean;
  /** Not met, and nothing the player can do about it yet: its building opens later in the mission. */
  later: boolean;
}

export interface HomeState {
  level: number;
  def: HomeLevelDef;
  /** The level it is working toward, or null at the finest one. */
  next: HomeLevelDef | null;
  /** 0..1 of the way to `next`. */
  progress: number;
  checks: HomeCheck[];
  /** It lacks something its own level needs, and will fall back if it lasts. */
  failing: boolean;
  /** Its families left; others move in once the city can keep them. */
  empty: boolean;
}

interface Home {
  level: number;
  /** Seconds of good life toward the next level, and of a missing need toward the previous one. */
  growth: number;
  lapse: number;
  empty?: boolean;
}

export type HomeSave = [id: number, level: number, growth: number, lapse: number, empty?: boolean];

/** Metres from the middle of the canal to where somebody stoops for water. */
const CANAL_BANK = 1.9;

/** The point `gap` metres short of `at`, coming from `from`. */
function before(at: { x: number; z: number }, from: { x: number; z: number }, gap: number): { x: number; z: number } {
  const d = distance2D(at.x, at.z, from.x, from.z);
  const k = d > gap ? gap / d : 0;
  return { x: at.x + (from.x - at.x) * k, z: at.z + (from.z - at.z) * k };
}

/** The dwellings of a living city, each with its own level. */
export class CityHomes {
  private homes = new Map<number, Home>();
  private supply: HomeSupply = { fed: false, household: false, running: false, dry: false };

  constructor(
    private readonly game: MissionContext,
    readonly def: CityHomesDef,
    private readonly workshops: readonly BuildingKind[],
    private readonly unlocked: (kind: BuildingKind) => boolean,
    private readonly changed: (level: HomeLevelDef, improved: boolean, first: boolean) => void,
  ) {}

  private *dwellings(): Generator<Building> {
    for (const b of this.game.buildings.values())
      if (b.owner === 0 && b.kind === BuildingKind.HOUSE && b.constructionComplete && !b.dead) yield b as Building;
  }

  private levelOf(id: number): number {
    return this.homes.get(id)?.level ?? 0;
  }

  families(): number {
    let n = 0;
    for (const b of this.dwellings()) n += this.familiesIn(b.id);
    return n;
  }

  private familiesIn(id: number): number {
    return this.isEmpty(id) ? 0 : this.def.levels[this.levelOf(id)].families;
  }

  isEmpty(id: number): boolean {
    return !!this.homes.get(id)?.empty;
  }

  /** Dwellings nobody lives in. */
  empty(): number {
    let n = 0;
    for (const b of this.dwellings()) if (this.isEmpty(b.id)) n++;
    return n;
  }

  /** Where somebody lives. */
  lived(): { x: number; z: number }[] {
    return [...this.dwellings()].filter((b) => !this.isEmpty(b.id)).map((b) => ({ x: b.pos.x, z: b.pos.z }));
  }

  inhabited(): number {
    return this.census().reduce((a, b) => a + b, 0);
  }

  /** The families of one dwelling leave, the plainest and newest first; which one it was, or null if nobody is left. */
  vacate(near?: { x: number; z: number; radius: number }): Building | null {
    let last: Building | null = null;
    for (const b of this.dwellings())
      if (near && distance2D(b.pos.x, b.pos.z, near.x, near.z) > near.radius) continue;
      else if (!this.isEmpty(b.id) && (!last || this.levelOf(b.id) <= this.levelOf(last.id))) last = b;
    if (!last) return null;
    this.homes.set(last.id, { level: 0, growth: 0, lapse: 0, empty: true });
    this.dress(last, 0);
    last.providesPop = 0;
    return last;
  }

  /** Inhabited dwellings at each level, plainest first. */
  census(): number[] {
    const count = this.def.levels.map(() => 0);
    for (const b of this.dwellings()) if (!this.isEmpty(b.id)) count[this.levelOf(b.id)]++;
    return count;
  }

  private atSpring(x: number, z: number): boolean {
    return (this.def.springs ?? []).some(({ at, radius }) => {
      const p = this.game.resolveMissionPoint(at);
      return distance2D(x, z, p.x, p.z) <= radius;
    });
  }

  nearFire(x: number, z: number): boolean {
    for (const b of this.game.buildings.values()) {
      if (b.owner !== 0 || b.dead || !b.constructionComplete || b.kind !== BuildingKind.FIRE_ALTAR) continue;
      if (distance2D(x, z, b.pos.x, b.pos.z) <= (this.def.fireReach ?? 0)) return true;
    }
    return false;
  }

  nearWater(x: number, z: number): boolean {
    return this.atSpring(x, z) || this.nearCanal(x, z);
  }

  private nearCanal(x: number, z: number): boolean {
    const { waterReach } = this.def;
    return waterReach !== undefined && (this.game.runtime.canalDistance?.(x, z) ?? 0) <= waterReach;
  }

  nearWorkshop(x: number, z: number): boolean {
    for (const b of this.game.buildings.values()) {
      if (b.owner !== 0 || b.dead || !b.constructionComplete || !this.workshops.includes(b.kind)) continue;
      if (distance2D(x, z, b.pos.x, b.pos.z) <= this.def.workshopReach) return true;
    }
    return false;
  }

  /** Where the people of a dwelling go for water, and the water they stoop over. */
  private waterFor(home: { x: number; z: number }): Pick<CityErrand, 'to' | 'face'> | null {
    const canal = this.supply.running && this.nearCanal(home.x, home.z);
    const face = canal && this.game.runtime.canalPoint?.(home.x, home.z);
    if (face) return { to: before(face, home, CANAL_BANK), face };
    if (!this.atSpring(home.x, home.z)) return null;
    let best: Pick<CityErrand, 'to' | 'face'> | null = null;
    let bestD = Infinity;
    for (const { path, bank } of this.def.rivers ?? []) {
      const course = path.map((p) => this.game.resolveMissionPoint(p));
      const water = nearestOnPath(home.x, home.z, course);
      const d = water ? distance2D(home.x, home.z, water.x, water.z) : Infinity;
      if (!water || d >= bestD) continue;
      best = { to: before(water, home, bank), face: water };
      bestD = d;
    }
    return best;
  }

  /** Where the people of each inhabited dwelling go: the river or the running canal, the nearest workshop and the nearest fire. */
  errands(): CityErrand[][] {
    return this.lived().map((home) => {
      const errands: CityErrand[] = [];
      const water = this.waterFor(home);
      if (water) errands.push({ kind: 'water', home, ...water });
      const near = (kinds: readonly BuildingKind[], reach: number, kind: CityErrand['kind']) => {
        let best: Building | null = null;
        let bestD = reach;
        for (const b of this.game.buildings.values()) {
          if (b.owner !== 0 || b.dead || !b.constructionComplete || !kinds.includes(b.kind)) continue;
          const d = distance2D(home.x, home.z, b.pos.x, b.pos.z);
          if (d <= bestD) [best, bestD] = [b as Building, d];
        }
        if (!best) return;
        const face = { x: best.pos.x, z: best.pos.z };
        errands.push({ kind, home, to: before(face, home, best.radius + 0.7), face });
      };
      near(this.workshops, this.def.workshopReach, 'workshop');
      near([BuildingKind.FIRE_ALTAR], this.def.fireReach ?? 0, 'fire');
      return errands;
    });
  }

  /** Whether the dwellings have a past: some improved, or were left empty. */
  settled(): boolean {
    return [...this.homes.values()].some((home) => home.level > 0 || home.empty);
  }

  /** Where the player stands with the building behind a place need, whatever the dwelling. */
  provider(need: HomeBuiltNeed): HomeProvider {
    const kinds = need === 'fire' ? [BuildingKind.FIRE_ALTAR] : this.workshops;
    for (const b of this.game.buildings.values())
      if (b.owner === 0 && !b.dead && b.constructionComplete && kinds.includes(b.kind)) return 'standing';
    return kinds.some((kind) => this.unlocked(kind)) ? 'unbuilt' : 'locked';
  }

  private comesLater(need: HomeNeed): boolean {
    if (need === 'household') return !!this.supply.householdLater;
    return (need === 'workshop' || need === 'fire') && this.provider(need) === 'locked';
  }

  /** How fast a workshop works with the hands that live around it: 1 with nobody near. */
  workshopPace(at: { x: number; z: number }): number {
    let near = 0;
    for (const b of this.dwellings())
      if (distance2D(at.x, at.z, b.pos.x, b.pos.z) <= this.def.workshopReach) near += this.familiesIn(b.id);
    return 1 + Math.min(this.def.handsMax, near * this.def.handsPace);
  }

  private meets(need: HomeNeed, at: { x: number; z: number }): boolean {
    switch (need) {
      case 'water':
        return this.atSpring(at.x, at.z) || (this.supply.running && this.nearCanal(at.x, at.z));
      case 'fire':
        return this.nearFire(at.x, at.z);
      case 'workshop':
        return this.nearWorkshop(at.x, at.z);
      case 'food':
        return this.supply.fed;
      case 'household':
        return this.supply.household;
    }
  }

  stateOf(b: Building): HomeState | null {
    if (b.owner !== 0 || b.kind !== BuildingKind.HOUSE || !b.constructionComplete || b.dead) return null;
    const home = this.homes.get(b.id);
    const level = home?.level ?? 0;
    const { levels, every } = this.def;
    const next = levels[level + 1] ?? null;
    return {
      level,
      def: levels[level],
      next,
      progress: next ? Math.min(1, (home?.growth ?? 0) / every) : 1,
      checks: (next ?? levels[level]).needs.map((need) => {
        const ok = this.meets(need, b.pos);
        return { need, ok, later: !ok && this.comesLater(need) };
      }),
      failing: levels[level].needs.some((need) => !this.meets(need, b.pos)),
      empty: !!home?.empty,
    };
  }

  /** The need of place that holds back the most dwellings, with how many; null when none does. */
  heldBack(): { need: HomePlaceNeed; count: number } | null {
    const count: Record<HomePlaceNeed, number> = { water: 0, workshop: 0, fire: 0 };
    for (const b of this.dwellings()) {
      if (this.isEmpty(b.id)) continue;
      const missing = this.def.levels[this.levelOf(b.id) + 1]?.needs.filter((need) => !this.meets(need, b.pos)) ?? [];
      if (missing.includes('water')) count.water++;
      else if (missing.length === 1 && (missing[0] === 'workshop' || missing[0] === 'fire')) {
        if (!this.comesLater(missing[0])) count[missing[0]]++;
      }
    }
    const need = (['water', 'workshop', 'fire'] as const).reduce((a, b) => (count[b] > count[a] ? b : a));
    return count[need] > 0 ? { need, count: count[need] } : null;
  }

  update(dt: number, supply: HomeSupply): void {
    this.supply = supply;
    const { levels, every, patience, dryPatience } = this.def;
    const standing = new Set<number>();
    let giveUp = supply.dry && dryPatience ? dryPatience : patience;
    for (const b of this.dwellings()) {
      standing.add(b.id);
      let home = this.homes.get(b.id);
      if (!home) this.homes.set(b.id, (home = { level: 0, growth: 0, lapse: 0 }));
      if (home.empty) {
        home.growth = supply.leaving ? 0 : home.growth + (supply.fed ? dt : 0);
        b.providesPop = supply.gone ? levels[0].population : 0;
        if (home.growth < every) continue;
        Object.assign(home, { empty: false, growth: 0, lapse: 0 });
        this.dress(b, home.level);
      }
      const failing = levels[home.level].needs.some((need) => !this.meets(need, b.pos));
      home.lapse = failing ? home.lapse + dt : 0;
      const next = levels[home.level + 1];
      // A missing need stops the works; it does not undo them.
      if (next && next.needs.every((need) => this.meets(need, b.pos))) home.growth += dt;
      if (home.lapse >= giveUp) this.move(b, home, -1);
      else if (next && home.growth >= every) this.move(b, home, 1);
      b.providesPop = levels[home.level].population;
      if (supply.dry && dryPatience && failing) giveUp += dryPatience / 3;
    }
    for (const id of this.homes.keys()) if (!standing.has(id)) this.homes.delete(id);
  }

  private move(b: Building, home: Home, step: 1 | -1): void {
    const level = home.level + step;
    const first = step > 0 && ![...this.homes.values()].some((other) => other.level >= level);
    Object.assign(home, { level, growth: 0, lapse: 0 });
    this.dress(b, level, step > 0 ? this.def.builders : undefined);
    this.changed(this.def.levels[level], step > 0, first);
  }

  private dress(b: Building, level: number, builders?: readonly RigVariant[]): void {
    const { levels, emptyModel } = this.def;
    this.game.dressBuilding?.(b.id, (this.isEmpty(b.id) && emptyModel) || levels[level].model, builders);
  }

  toSave(): HomeSave[] {
    return [...this.homes].map(([id, h]) =>
      h.empty ? [id, h.level, h.growth, h.lapse, true] : [id, h.level, h.growth, h.lapse],
    );
  }

  applySave(saved: HomeSave[]): void {
    this.homes = new Map(saved.map(([id, level, growth, lapse, empty]) => [id, { level, growth, lapse, empty }]));
    for (const b of this.dwellings()) {
      const level = this.levelOf(b.id);
      b.providesPop = this.isEmpty(b.id) ? 0 : this.def.levels[level].population;
      if (level > 0 || this.isEmpty(b.id)) this.dress(b, level);
    }
  }
}
