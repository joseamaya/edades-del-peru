import { BuildingKind } from '../core/types';
import type { Building } from '../entities/Building';
import type { ModelSpec } from '../model/defs/units';
import { distance2D } from '../util/math';
import type { MissionContext } from './MissionContext';

/** What a dwelling needs around it, or inside it, to reach and keep a level. */
export type HomeNeed = 'water' | 'food' | 'household' | 'workshop';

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
  /** Metres to an open canal, and to a workshop, that count as near. */
  waterReach: number;
  workshopReach: number;
  /** Seconds a dwelling takes to improve, and how long it bears a missing need before it falls back. */
  every: number;
  patience: number;
  /** Extra pace a workshop gains per family living near it, and its limit. */
  handsPace: number;
  handsMax: number;
}

/** What the city as a whole gives every dwelling, whatever its place. */
export interface HomeSupply {
  fed: boolean;
  household: boolean;
}

export interface HomeCheck {
  need: HomeNeed;
  ok: boolean;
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
}

interface Home {
  level: number;
  /** Seconds of good life toward the next level, and of a missing need toward the previous one. */
  growth: number;
  lapse: number;
}

export type HomeSave = [id: number, level: number, growth: number, lapse: number];

/** The dwellings of a living city, each with its own level. */
export class CityHomes {
  private homes = new Map<number, Home>();
  private supply: HomeSupply = { fed: false, household: false };

  constructor(
    private readonly game: MissionContext,
    readonly def: CityHomesDef,
    private readonly workshops: readonly BuildingKind[],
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
    for (const b of this.dwellings()) n += this.def.levels[this.levelOf(b.id)].families;
    return n;
  }

  /** Dwellings standing at each level, plainest first. */
  census(): number[] {
    const count = this.def.levels.map(() => 0);
    for (const b of this.dwellings()) count[this.levelOf(b.id)]++;
    return count;
  }

  nearWater(x: number, z: number): boolean {
    return (this.game.runtime.canalDistance?.(x, z) ?? 0) <= this.def.waterReach;
  }

  nearWorkshop(x: number, z: number): boolean {
    for (const b of this.game.buildings.values()) {
      if (b.owner !== 0 || b.dead || !b.constructionComplete || !this.workshops.includes(b.kind)) continue;
      if (distance2D(x, z, b.pos.x, b.pos.z) <= this.def.workshopReach) return true;
    }
    return false;
  }

  /** How fast a workshop works with the hands that live around it: 1 with nobody near. */
  workshopPace(at: { x: number; z: number }): number {
    let near = 0;
    for (const b of this.dwellings())
      if (distance2D(at.x, at.z, b.pos.x, b.pos.z) <= this.def.workshopReach)
        near += this.def.levels[this.levelOf(b.id)].families;
    return 1 + Math.min(this.def.handsMax, near * this.def.handsPace);
  }

  private meets(need: HomeNeed, at: { x: number; z: number }): boolean {
    switch (need) {
      case 'water':
        return this.game.isCanalOpen() && this.nearWater(at.x, at.z);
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
      checks: (next ?? levels[level]).needs.map((need) => ({ need, ok: this.meets(need, b.pos) })),
      failing: levels[level].needs.some((need) => !this.meets(need, b.pos)),
    };
  }

  /** The need of place that holds back the most dwellings, with how many; null when none does. */
  heldBack(): { need: 'water' | 'workshop'; count: number } | null {
    const count = { water: 0, workshop: 0 };
    for (const b of this.dwellings()) {
      const missing = this.def.levels[this.levelOf(b.id) + 1]?.needs.filter((need) => !this.meets(need, b.pos)) ?? [];
      if (missing.includes('water')) count.water++;
      else if (missing.length === 1 && missing[0] === 'workshop') count.workshop++;
    }
    const need = count.water >= count.workshop ? 'water' : 'workshop';
    return count[need] > 0 ? { need, count: count[need] } : null;
  }

  update(dt: number, supply: HomeSupply): void {
    this.supply = supply;
    const { levels, every, patience } = this.def;
    const standing = new Set<number>();
    for (const b of this.dwellings()) {
      standing.add(b.id);
      let home = this.homes.get(b.id);
      if (!home) this.homes.set(b.id, (home = { level: 0, growth: 0, lapse: 0 }));
      const failing = levels[home.level].needs.some((need) => !this.meets(need, b.pos));
      home.lapse = failing ? home.lapse + dt : 0;
      const next = levels[home.level + 1];
      // A missing need stops the works; it does not undo them.
      if (next && next.needs.every((need) => this.meets(need, b.pos))) home.growth += dt;
      if (home.lapse >= patience) this.move(b, home, -1);
      else if (next && home.growth >= every) this.move(b, home, 1);
      b.providesPop = levels[home.level].population;
    }
    for (const id of this.homes.keys()) if (!standing.has(id)) this.homes.delete(id);
  }

  private move(b: Building, home: Home, step: 1 | -1): void {
    const level = home.level + step;
    const first = step > 0 && ![...this.homes.values()].some((other) => other.level >= level);
    Object.assign(home, { level, growth: 0, lapse: 0 });
    this.dress(b, level);
    this.changed(this.def.levels[level], step > 0, first);
  }

  private dress(b: Building, level: number): void {
    this.game.dressBuilding?.(b.id, this.def.levels[level].model);
  }

  toSave(): HomeSave[] {
    return [...this.homes].map(([id, h]) => [id, h.level, h.growth, h.lapse]);
  }

  applySave(saved: HomeSave[]): void {
    this.homes = new Map(saved.map(([id, level, growth, lapse]) => [id, { level, growth, lapse }]));
    for (const b of this.dwellings()) {
      const level = this.levelOf(b.id);
      b.providesPop = this.def.levels[level].population;
      if (level > 0) this.dress(b, level);
    }
  }
}
