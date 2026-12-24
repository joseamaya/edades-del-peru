import type { RigVariant } from '../model/defs/modelAssets';
import type { CityNeed, CityNeedId } from './City';
import type { MissionPoint } from './types';

/** What a city that is not fed, or left without water, goes through. */
export interface CityHardshipDef {
  /** Seconds each need can be missing before the first family leaves; the others only weigh on the wellbeing. */
  grace: Partial<Record<CityNeedId, number>>;
  /** Seconds between one dwelling left empty and the next. */
  every: number;
  /** Seconds every dwelling has to stay empty for the city to be lost, and what is said then. */
  collapse: number;
  defeat: string;
  /** Who is seen walking away from each dwelling left empty, and where to. */
  leavers?: { people: readonly RigVariant[]; to: MissionPoint };
}

/** Met below this, a need counts as missing: a shared canal is tight, not dry. */
const MISSING = 0.25;
/** A need that is met again is forgiven this many times faster than it was missed. */
const RELIEF = 3;
/** Seconds a need is missed before it is news: a basket that comes in at the last moment is no famine. */
const NOTICE = 4;

export type CityHardshipSave = { missing: [CityNeedId, number][]; leave: number; ruin: number };

/** Hunger and thirst: a warning first, then families that leave one by one, and in the end an empty city. */
export class CityHardship {
  private missing = new Map<CityNeedId, number>();
  private leave = 0;
  private ruin = 0;
  /** Needs already announced, until they are fully forgiven. */
  private noticed = new Set<CityNeedId>();
  /** Needs driving families away: from the end of their grace until half of it is forgiven. */
  private driving = new Set<CityNeedId>();

  constructor(
    readonly def: CityHardshipDef,
    private readonly city: {
      /** Dwellings with somebody in them, and all of them. */
      inhabited(): number;
      dwellings(): number;
      /** A family packs up and goes. */
      vacate(): void;
      /** The first moment a need starts to be missed. */
      warn(need: CityNeedId, seconds: number): void;
    },
  ) {}

  update(dt: number, needs: readonly CityNeed[]): void {
    for (const { id, met } of needs) {
      const grace = this.def.grace[id];
      if (grace === undefined) continue;
      const before = this.missing.get(id) ?? 0;
      // A single load delivered to an empty store lasts an instant, so it forgives an instant.
      const now = met < MISSING ? Math.min(grace, before + dt) : Math.max(0, before - dt * RELIEF);
      this.missing.set(id, now);
      if (now >= NOTICE && !this.noticed.has(id)) {
        this.noticed.add(id);
        this.city.warn(id, Math.ceil(grace - now));
      } else if (now === 0) this.noticed.delete(id);
      if (now >= grace) this.driving.add(id);
      else if (now <= grace / 2) this.driving.delete(id);
    }
    if (!this.suffering()) this.leave = 0;
    else if ((this.leave += dt) >= this.def.every) {
      this.leave = 0;
      this.city.vacate();
    }
    // Food or water back in time stops the count until the first family returns.
    if (this.city.dwellings() === 0 || this.city.inhabited() > 0) this.ruin = 0;
    else if (this.noticed.size) this.ruin += dt;
  }

  /** The need that is driving families away, or null. */
  suffering(): CityNeedId | null {
    return [...this.driving][0] ?? null;
  }

  isMissing(id: CityNeedId): boolean {
    return this.noticed.has(id);
  }

  /** The missing need closest to driving families away, with the seconds left (0 once they are leaving). */
  countdown(): { need: CityNeedId; left: number } | null {
    const left = [...this.noticed].map((need) => ({
      need,
      left: this.driving.has(need) ? 0 : (this.def.grace[need] ?? 0) - (this.missing.get(need) ?? 0),
    }));
    return left.sort((a, b) => a.left - b.left)[0] ?? null;
  }

  /** Seconds until an empty city is lost, or null while somebody lives in it. */
  ruinIn(): number | null {
    return this.ruin > 0 && this.noticed.size ? Math.max(0, this.def.collapse - this.ruin) : null;
  }

  fallen(): boolean {
    return this.ruin >= this.def.collapse;
  }

  toSave(): CityHardshipSave {
    return { missing: [...this.missing], leave: this.leave, ruin: this.ruin };
  }

  applySave(s: CityHardshipSave): void {
    this.missing = new Map(s.missing);
    this.noticed = new Set(s.missing.filter(([, time]) => time >= NOTICE).map(([id]) => id));
    this.driving = new Set(
      s.missing.filter(([id, time]) => time > (this.def.grace[id] ?? 0) / 2 && s.leave > 0).map(([id]) => id),
    );
    this.leave = s.leave;
    this.ruin = s.ruin;
  }
}
