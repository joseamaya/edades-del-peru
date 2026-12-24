import { Vec3 } from '../sim/Vec3';
import { Era, BuildingKind, UnitKind, Team, OrderTarget } from '../core/types';
import {
  getBuildingStats,
  BuildingStats,
  BUILDING_DEFS,
  defensiveProjectileFor,
  defensiveShotCount,
  defensiveShotDamage,
} from '../model/defs/buildings';
import {
  UNIT_ARCHETYPES,
  getUnitStats,
  projectileHasMuzzleFlash,
  requiredTechsFor,
  unitAvailableInPeriod,
  unitAvailableToCiv,
} from '../model/defs/units';
import type { ModelSpec } from '../model/defs/units';
import type { EntityView } from './EntityView';
import { allocId } from '../sim/ids';
import { getTech, techAvailable } from '../model/defs/techs';
import { clamp } from '../util/math';
import type { BuildingSave } from '../game/saveTypes';

interface ConstructionMaterial {
  transparent: boolean;
  opacity: number;
  needsUpdate: boolean;
}
import { cosmeticRandom } from '../util/rng';
import { advanceProduction } from '../game/systems/ProductionSystem';
import { DAMAGE_THRESHOLDS, damageStageFor } from '../model/defs/damage';

export class Building {
  id = allocId();
  owner: number;
  kind: BuildingKind;
  era: Era;
  stats: BuildingStats;
  pos = new Vec3();
  yaw = 0;
  view: EntityView | null = null;
  hp: number;
  maxHp: number;
  dead = false;
  selected = false;
  radius: number;

  constructionProgress = 0;
  constructionComplete = false;
  productionQueue: { unit: UnitKind; progress: number }[] = [];
  researchQueue: { tech: string; progress: number; playerId: number }[] = [];
  garrisonedIds: number[] = [];
  rallyPoint: OrderTarget = { x: 0, z: 0 };
  hasRallyPoint = false;
  attackCooldown = 0;
  buildingComplete = false;
  isDropsite = false;
  dropTypes: Array<'food' | 'wood' | 'silver' | 'stone'> = [];
  providesPop = 0;
  isWonder = false;
  wonderTimer = -1;
  trainMultiplier = 1;
  foodAmount = 0;
  /** Multiplier already folded into `foodAmount` (terrain + irrigation). */
  terrainYield = 1;
  isFarm = false;
  /** Its own model, over the one of its kind and era (a dwelling that improved). Rebuilt on load. */
  look?: ModelSpec;
  /** Mission tag (for objectives/triggers). */
  tag?: string;
  private smokeTimer = cosmeticRandom() * 1.5;
  private damageSmokeTimer = 0;
  private damageFireTimer = 0;
  /** Materials that were opaque, to restore them when construction finishes. */
  private constructionMats: Array<{ transparent: boolean; opacity: number; needsUpdate: boolean }> | null = null;

  ctx: any;
  garrisons = 0;
  /**
   * `scale` enlarges the building over its kind's size: the model, the ground it takes and the reach of its doors.
   * It is saved with the building, so a match begun at another scale keeps its town as it was.
   */
  constructor(
    kind: BuildingKind,
    owner: number,
    era: Era,
    readonly scale = 1,
  ) {
    this.kind = kind;
    this.owner = owner;
    this.era = era;
    this.stats = getBuildingStats(kind, era);
    this.radius = this.stats.size * scale;
    this.isDropsite = this.stats.isDropsite;
    this.providesPop = this.stats.providesPop;
    this.isWonder = kind === BuildingKind.WONDER;
    this.dropTypes = BUILDING_DEFS[kind].dropTypes ?? [];
    this.garrisons = this.stats.garrisons ?? 0;
    if (kind === BuildingKind.FARM) {
      this.isFarm = true;
      this.foodAmount = 500 + this.era * 200;
    }
    this.hp = this.maxHp = this.stats.hp;
  }

  get team(): Team {
    return this.ctx?.players?.find((p: any) => p.id === this.owner)?.team ?? 0;
  }

  /** Replant a depleted farm, restoring the reserve at its current terrain/irrigation/drought yield. */
  replant(): boolean {
    if (!this.isFarm || this.foodAmount > 0) return false;
    this.foodAmount = Math.max(1, Math.round((500 + this.era * 200) * this.terrainYield));
    return true;
  }

  applyTerrainYield(multiplier: number): void {
    if (!this.isFarm) return;
    // Drought can push the multiplier under 1, so the floor only guards against a zero reserve.
    const next = Math.max(0.1, multiplier);
    if (Math.abs(next - this.terrainYield) < 0.001) return;
    this.foodAmount = Math.round((this.foodAmount / this.terrainYield) * next);
    this.terrainYield = next;
  }

  setContext(ctx: any): void {
    this.ctx = ctx;
  }

  setView(view: EntityView | null): void {
    this.view = view;
    this.constructionMats = null;
  }

  beginConstruction(): void {
    this.constructionProgress = 0;
    this.constructionComplete = false;
    if (this.view) this.view.setVisible(true);
    // semi-transparent construction
    this.setConstructionOpacity(0.45);
  }

  setConstructionOpacity(opacity: number): void {
    // restore to opaque: return exactly the original state
    if (opacity >= 1) {
      if (this.constructionMats) {
        for (const mat of this.constructionMats) {
          mat.transparent = false;
          mat.opacity = 1;
          mat.needsUpdate = true;
        }
        this.constructionMats = null;
      }
      return;
    }
    // fade only the materials that were opaque (not windows/glass/glow)
    if (!this.constructionMats) this.constructionMats = [];
    this.view?.group.traverse((obj) => {
      const m = obj as unknown as {
        isMesh?: boolean;
        visible: boolean;
        material: ConstructionMaterial | ConstructionMaterial[];
      };
      if (!m.isMesh || !m.visible) return;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      for (const raw of mats) {
        const mat = raw as ConstructionMaterial;
        if (!mat || mat.transparent !== false) continue;
        if (this.constructionMats!.includes(mat)) continue;
        this.constructionMats!.push(mat);
        mat.transparent = true;
        mat.opacity = opacity;
        mat.needsUpdate = true;
      }
    });
  }

  /** Construction progress by workers. */
  addBuildProgress(amount: number): void {
    if (this.constructionComplete) return;
    this.constructionProgress += amount;
    if (this.constructionProgress >= this.stats.buildTime) {
      this.constructionComplete = true;
      this.setConstructionOpacity(1);
      if (this.view) this.view.group.scale.y = 1;
      if (this.owner === 0) {
        this.ctx?.event('alert', { icon: '✅', text: 'Edificio terminado', x: this.pos.x, z: this.pos.z });
      }
    }
  }

  /** Finish a wall/gate segment without a construction site or completion alert. */
  completeInstantly(): void {
    this.constructionProgress = this.stats.buildTime;
    this.constructionComplete = true;
    this.setConstructionOpacity(1);
    if (this.view) this.view.group.scale.y = 1;
  }

  get buildRatio(): number {
    return clamp(this.constructionProgress / this.stats.buildTime, 0, 1);
  }

  takeDamage(dmg: number): void {
    if (this.dead) return;
    this.hp -= dmg;
    if (this.hp <= 0) this.die();
  }

  die(): void {
    if (this.dead) return;
    this.dead = true;
    if (this.ctx?.particles) {
      this.ctx.particles.emit({
        x: this.pos.x,
        y: this.pos.y + 2,
        z: this.pos.z,
        count: 30,
        color: 0xaa8866,
        kind: 'explosion',
        speed: 4,
        life: 1.5,
        size: 3,
      });
      this.ctx.particles.emit({
        x: this.pos.x,
        y: this.pos.y + 2,
        z: this.pos.z,
        count: 24,
        color: 0x555555,
        kind: 'smoke',
        speed: 1.5,
        life: 2.5,
        size: 4,
      });
      this.ctx.particles.emit({
        x: this.pos.x,
        y: this.pos.y + 1.5,
        z: this.pos.z,
        count: 18,
        color: 0xff8020,
        kind: 'fire',
        speed: 1.2,
        life: 1.2,
        size: 3.5,
        spread: this.radius,
      });
    }
    if (this.ctx?.event) this.ctx.event('building:died', { id: this.id, owner: this.owner, kind: this.kind });
    // the model stays in the scene: `Game` plays a short collapse and disposes it
  }

  /** Train a unit (queues it). `authored`: the mission trains it here, whatever the building and civ usually do. */
  queueUnit(unit: UnitKind, authored = false): boolean {
    if (!this.constructionComplete) return false;
    const def = BUILDING_DEFS[this.kind];
    if (!authored && def.trainable && !def.trainable.includes(unit)) return false;
    const arch = UNIT_ARCHETYPES[unit];
    const civ = this.ctx?.getPlayer?.(this.owner)?.civ;
    if (!authored && !unitAvailableToCiv(unit, civ)) return false;
    const player = this.ctx?.players?.find((p: any) => p.id === this.owner);
    if (player) {
      const requiredTechs =
        this.ctx?.period !== undefined ? requiredTechsFor(unit, this.ctx.period) : (arch.requiresTech ?? []);
      if (!requiredTechs.every((tech) => player.techs.has(tech))) return false;
    }
    // chronology guard: no firearms/horses/etc. outside their historical window
    if (this.ctx?.period !== undefined && !unitAvailableInPeriod(unit, this.ctx.period)) return false;
    const stats = getUnitStats(unit, this.era);
    if (player && player.populationUsed + stats.population > player.populationCap) return false;
    this.productionQueue.push({ unit, progress: 0 });
    return true;
  }

  /** Start researching a technology. */
  queueTech(techId: string): boolean {
    if (!this.constructionComplete) return false;
    const tech = getTech(techId);
    if (!tech) return false;
    if (tech.building !== this.kind) return false;
    if (this.ctx?.period !== undefined && !techAvailable(tech, this.ctx.period, this.ctx.getPlayer?.(this.owner)?.civ))
      return false;
    this.researchQueue.push({ tech: techId, progress: 0, playerId: this.owner });
    return true;
  }

  garrisonUnit(unitId: number, owner: number): void {
    if (this.garrisonedIds.length >= (this.stats.garrisons || 0)) return;
    if (owner !== this.owner) return;
    this.garrisonedIds.push(unitId);
  }

  ungarrisonAll(): number[] {
    const out = this.garrisonedIds;
    this.garrisonedIds = [];
    return out;
  }

  update(dt: number, time: number): void {
    if (this.dead) return;
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);

    // phased construction: the model rises out of the ground as it is built
    if (this.view) {
      if (!this.constructionComplete) this.view.group.scale.y = 0.08 + 0.92 * clamp(this.buildRatio, 0, 1);
      else if (this.view.group.scale.y !== 1) this.view.group.scale.y = 1;
    }

    // ambient smoke from factories/smelters/refineries (map life)
    if (
      this.constructionComplete &&
      (this.kind === BuildingKind.FACTORY ||
        this.kind === BuildingKind.SMELTER ||
        this.kind === BuildingKind.REFINERY ||
        this.kind === BuildingKind.CENTER)
    ) {
      this.smokeTimer -= dt;
      if (this.smokeTimer <= 0) {
        this.smokeTimer = 0.35 + cosmeticRandom() * 0.3;
        this.ctx?.particles?.emit?.({
          x: this.pos.x + (cosmeticRandom() - 0.5) * this.radius * 0.4,
          y: this.pos.y + this.radius * 0.9,
          z: this.pos.z + (cosmeticRandom() - 0.5) * this.radius * 0.4,
          count: 1,
          color: 0x9a9a92,
          kind: 'smoke',
          speed: 0.6,
          life: 2.2,
          size: 1.6,
          grow: 0.8,
        });
      }
    }

    // black smoke when the building is damaged (denser at lower health)
    if (this.constructionComplete) {
      const dmgRatio = 1 - this.hp / this.maxHp;
      if (dmgRatio > 0.4) {
        this.damageSmokeTimer -= dt;
        if (this.damageSmokeTimer <= 0) {
          this.damageSmokeTimer = 0.5 - dmgRatio * 0.35;
          for (let i = 0; i < Math.floor(dmgRatio * 3); i++) {
            this.ctx?.particles?.emit?.({
              x: this.pos.x + (cosmeticRandom() - 0.5) * this.radius,
              y: this.pos.y + this.radius * 0.7 + cosmeticRandom() * this.radius * 0.8,
              z: this.pos.z + (cosmeticRandom() - 0.5) * this.radius,
              count: 1,
              color: dmgRatio > 0.7 ? 0x2a2a2a : 0x4a4a4a,
              kind: 'smoke',
              speed: 1.1,
              life: 1.8,
              size: 1.4,
              grow: 1.2,
            });
          }
        }
      }
      if (damageStageFor(1 - dmgRatio) === 2) {
        this.damageFireTimer -= dt;
        if (this.damageFireTimer <= 0) {
          this.damageFireTimer = 0.22 - (dmgRatio - DAMAGE_THRESHOLDS.critical) * 0.1;
          for (let i = 0; i < (dmgRatio > DAMAGE_THRESHOLDS.critical ? 2 : 1); i++) {
            this.ctx?.particles?.emit?.({
              x: this.pos.x + (cosmeticRandom() - 0.5) * this.radius,
              y: this.pos.y + this.radius * 0.7 + cosmeticRandom() * this.radius * 0.7,
              z: this.pos.z + (cosmeticRandom() - 0.5) * this.radius,
              count: 1,
              color: 0xff7a20,
              kind: 'fire',
              speed: 0.8,
              life: 0.55,
              size: 1.2,
              grow: 0.5,
            });
          }
        }
      }
    }

    // training queue: ProductionSystem owns the progress math
    const p = this.ctx?.players?.find((x: any) => x.id === this.owner);
    advanceProduction(
      this.productionQueue,
      dt,
      { era: this.era, trainMultiplier: this.trainMultiplier, trainingBonus: p?.bonus?.training ?? 0 },
      this.ctx?.unitSpawn
        ? (unit) => this.ctx.unitSpawn(this.id, unit, this.rallyPoint, this.hasRallyPoint)
        : undefined,
    );

    // research
    for (let i = this.researchQueue.length - 1; i >= 0; i--) {
      const item = this.researchQueue[i];
      const tech = getTech(item.tech);
      if (!tech) {
        this.researchQueue.splice(i, 1);
        continue;
      }
      item.progress += dt / tech.time;
      if (item.progress >= 1) {
        this.researchQueue.splice(i, 1);
        if (this.ctx?.techComplete) this.ctx.techComplete(item.playerId, item.tech);
      }
    }

    // defensive attack (fortresses)
    if (this.stats.attack && this.constructionComplete) {
      this.autoDefend(time);
    }

    // wonder clock
    if (this.isWonder && this.constructionComplete) {
      this.wonderTimer += dt;
      this.ctx?.event('wonder:time', { owner: this.owner, time: this.wonderTimer });
    }

    this.view?.updateHealth(this.hp / this.maxHp);
    this.view?.setDamageRatio(this.hp / this.maxHp);
    this.view?.animatePulse(time);
  }

  private autoDefend(time: number): void {
    if (!this.stats.attack) return;
    const range = this.stats.attack.range;
    const enemies = this.ctx?.enemiesNear(this.pos.x, this.pos.z, range + 4, this.owner) ?? [];
    if (enemies.length === 0) return;
    if (this.attackCooldown > 0) return;
    const target = enemies[0];
    this.attackCooldown = this.stats.attack.attackSpeed;
    const from = { x: this.pos.x, y: this.pos.y + 3, z: this.pos.z };
    const to = { x: target.pos.x, y: target.pos.y + 0.5, z: target.pos.z };
    const shot = defensiveProjectileFor(this.era);
    // Every garrisoned unit adds a projectile, so a manned tower punishes a push.
    const shots = defensiveShotCount(this.garrisonedIds.length);
    for (let i = 0; i < shots; i++) {
      this.ctx?.spawnProjectile?.({
        from,
        target: to,
        speed: shot.speed,
        damage: defensiveShotDamage(this.stats.attack.attack, i),
        kind: shot.kind,
        owner: this.owner,
        targetId: target.id,
      });
    }
    if (projectileHasMuzzleFlash(shot.kind)) {
      this.ctx?.particles?.emit?.({
        x: this.pos.x,
        y: this.pos.y + 3,
        z: this.pos.z,
        count: 4,
        color: 0xffcc66,
        kind: 'explosion',
        speed: 1,
        life: 0.15,
        size: 1.2,
      });
    }
    void time;
  }

  /** Snapshot the gameplay state (used by save/load). */
  toSave(): BuildingSave {
    return {
      id: this.id,
      owner: this.owner,
      kind: this.kind,
      era: this.era,
      pos: { x: this.pos.x, y: this.pos.y, z: this.pos.z },
      yaw: this.yaw,
      hp: this.hp,
      constructionProgress: this.constructionProgress,
      constructionComplete: this.constructionComplete,
      productionQueue: this.productionQueue.map((q) => ({ ...q })),
      researchQueue: this.researchQueue.map((q) => ({ ...q })),
      garrisonedIds: [...this.garrisonedIds],
      rallyPoint: { ...this.rallyPoint },
      hasRallyPoint: this.hasRallyPoint,
      attackCooldown: this.attackCooldown,
      wonderTimer: this.wonderTimer,
      foodAmount: this.foodAmount,
      terrainYield: this.terrainYield,
      tag: this.tag,
      ...(this.scale !== 1 && { scale: this.scale }),
    };
  }

  applySave(s: BuildingSave): void {
    this.id = s.id;
    this.hp = s.hp;
    this.pos.set(s.pos.x, s.pos.y, s.pos.z);
    this.yaw = s.yaw;
    this.productionQueue = s.productionQueue ?? [];
    this.researchQueue = s.researchQueue ?? [];
    this.garrisonedIds = s.garrisonedIds ?? [];
    this.rallyPoint = s.rallyPoint ?? { x: 0, z: 0 };
    this.hasRallyPoint = s.hasRallyPoint;
    this.attackCooldown = s.attackCooldown;
    this.wonderTimer = s.wonderTimer;
    this.foodAmount = s.foodAmount;
    this.terrainYield = s.terrainYield ?? 1;
    if (s.tag) this.tag = s.tag;
    this.constructionProgress = s.constructionProgress;
    this.constructionComplete = s.constructionComplete;
    this.setConstructionOpacity(this.constructionComplete ? 1 : 0.45);
    this.view?.setPosition(this.pos.x, this.pos.y, this.pos.z);
    this.view?.setRotationY(this.yaw);
  }
}
