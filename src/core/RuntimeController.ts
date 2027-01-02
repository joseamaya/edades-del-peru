import { mireAt } from '../model/defs/hazards';
import type { Game } from './Game';
import type { GameSettings } from './Config';
import { getHeritageBuilding } from '../model/defs/heritage';
import { t } from '../i18n';
import { barterLabel, barterReturn } from '../campaign/barter';
import { saveToStorage, serializeGame } from '../game/SaveGame';
import * as THREE from 'three';
import { updateDrawnMatrices } from '../rendering/drawnMatrices';
import { isNaturalLook } from '../rendering/naturalLook';
import { bus } from './EventBus';
import type { Particles } from '../rendering/Particles';
import { cloudDensity } from '../rendering/Sky';
import { Unit, UnitContext } from '../entities/Unit';
import { Building } from '../entities/Building';
import { ResourceNode } from '../entities/ResourceNode';
import { Projectile } from '../entities/Projectile';
import { ProjectileView, updateProjectilePools } from '../rendering/ProjectileView';
import { EntityView, reserveIds } from '../entities/EntityView';
import { CAMPAIGN_LOADED_PACE, campaignSpeed } from '../game/campaignSpeed';
import { BRISK_WALK_SPEED } from '../model/defs/modelAssets';
import { detachBuilding, detachUnit, modernizeUnit } from '../rendering/RenderSync';
import { elevationDamageMultiplier, flankMultiplier, ArmorProfile } from '../game/combat';
import { Resources, PlayerState, UnitKind, BuildingKind, OrderKind, OrderTarget, RESOURCE_KEYS } from '../core/types';
import { distance2D, distanceToPath, nearestOnPath } from '../util/math';
import { CANAL_DRY_DROUGHT, CANAL_IRRIGATION_REACH, CANAL_WET_FLOW, canalIrrigationAt } from '../model/defs/canal';
import { getUnitStats, DamageClass, unitBaseKind, unitClassFor } from '../model/defs/units';
import { getTech } from '../model/defs/techs';
import { saveReplay } from '../game/replay';
import type { DiscoverySite } from '../game/Discoveries';
import { applyMarketSave, tickMarket, type MarketState } from '../game/market';
import type { MissionDef } from '../campaign/types';
import { applyPopulation, POP_HEADROOM } from '../game/systems/PopulationSystem';
import { resolveConquest } from '../game/systems/VictorySystem';
import { areaDamage, resolveAttackDamage, selectAreaTargets, selectNearestTarget } from '../game/systems/CombatSystem';
import type { SaveData } from '../game/saveTypes';
import type { RigInstance } from '../rendering/RigInstance';
import { CANAL_SLAB_RAISE } from '../rendering/canal';
import { playerColor } from '../rendering/playerColor';
import { waterLevelOffset } from './environment';
import { SHADOW_MAP_SIZE, viewFootprint } from '../rendering/shadowFrame';
import { HistoricalPeriod } from './types';
import { commanderById } from '../model/defs/commanders';
import { OccluderGrid, UnitSilhouette, mayBeOccluded } from '../rendering/UnitSilhouettes';

export interface DeathFx {
  view: EntityView;
  t: number;
  dur: number;
  topple: number;
  sink: number;
  baseY: number;
  radius: number;
  building: boolean;
  emitTimer: number;
  /** Seconds the fallen model stays in the scene before cleanup (units). */
  corpseDur?: number;
  /** Optional rig mixer so a dedicated Death clip keeps advancing during the topple. */
  rig?: RigInstance;
  cleanup: () => void;
}

/** Horizontal reach of a tree crown that can hide a man standing near its trunk. */
const TREE_CROWN_REACH = 3.5;
/** How far from a unit an occluder is looked for. */
const SILHOUETTE_REACH = 10;
/** Footprint radius from which a building is tall enough to hide a unit behind it. */
const SILHOUETTE_MIN_BUILDING = 4;

/** Render scale of the low preset on a 1x screen (`presetPixelRatio`). */
export const LOW_RENDER_SCALE = 0.85;

/**
 * The render scale a preset asks for when nothing overrides it. Low renders a 1x screen at 0.85: the integrated
 * GPUs it is for are fill-bound (the terrain shader over every pixel), and 0.85 saves about 3.7 ms a frame on an
 * Intel UHD 770 at 1600x900 while the DOM interface stays sharp. A HiDPI screen on low drops to 1x instead.
 */
export function presetPixelRatio(quality: GameSettings['quality'], devicePixelRatio: number): number {
  const dpr = Math.min(devicePixelRatio, 2);
  if (quality !== 'low') return dpr;
  return dpr > 1 ? 1 : dpr * LOW_RENDER_SCALE;
}

/** Samples per side when looking for water in the view, and how far over the level still counts (waves). */
const WATER_VIEW_STEPS = 32;
const WATER_VIEW_MARGIN = 0.5;

/** Pause between two looks at the scene for materials without a shader, under the briefing. */
const SHADER_PREPARE_MS = 1200;

/** Simulation/render loop, save mission and combat plumbing. Transitional host. */
export class RuntimeController {
  /** Frames drawn since the match started; the water refraction re-uses every other one. */
  private refractionFrame = 0;
  /** X-ray silhouettes of units standing behind a tree crown or a building (built on first need). */
  private readonly silhouettes = new Map<number, UnitSilhouette>();
  private readonly occluders = new OccluderGrid();
  private silhouetteTimer = 0;

  constructor(private readonly game: Game) {}

  applyMissionSetup(mis: MissionDef): void {
    const p = this.game.players[0];
    p.resources = { ...mis.startingResources };
    const c = this.game.playerCenter(0);
    for (const e of mis.start.buildings ?? []) {
      this.game.spawnScriptedBuilding(e.kind, 0, c.x + e.dx, c.z + e.dz, e.tag);
    }
    for (const u of mis.start.units ?? []) {
      for (let i = 0; i < (u.count ?? 1); i++) {
        const jx = this.game.rng.range(-1.5, 1.5);
        const jz = this.game.rng.range(-1.5, 1.5);
        const unit = this.game.spawnScriptedUnit(u.kind, 0, c.x + u.dx + jx, c.z + u.dz + jz, u.tag);
        if (u.stance) unit.setCombatStance(u.stance);
      }
    }
    // The authored roster always fits, with the usual headroom on top so the barracks can still train:
    // Tambotoco's party has no dwellings («20/7»), Lima, the Junta and m8 start with more people than
    // their houses hold («31/22»), and the period battles' doubled garrisons (Moche, Chimú, Arica) filled
    // the cap to the last man. The bonus lives in the save, so it is applied once, at setup.
    this.updatePopulation();
    p.bonus.population += Math.max(0, p.populationUsed + POP_HEADROOM - p.populationCap);
    this.updatePopulation();
    const focus = this.game.seatFocus(0);
    this.game.world.frameSeat(focus.x, focus.z);
  }

  /** Re-apply the authored-site opening framing after the briefing closes. */
  missionEnd(win: boolean): void {
    if (this.game.gameEnded) return;
    this.game.gameEnded = true;
    const mis = this.game.mission?.def;
    // The victory is safe before the farewell: closing the page during it loses nothing.
    if (win && mis) this.game.hud.saveCampaignProgress(mis.id);
    const shots = win ? (this.game.mission?.farewellShots() ?? []) : [];
    if (shots.length) this.game.hud.playFarewell(shots, () => this.showEnding(win));
    else this.showEnding(win);
  }

  private showEnding(win: boolean): void {
    const mis = this.game.mission?.def;
    if (mis) {
      this.game.hud.showVictory(win, mis.victory, this.game.mission?.lostTo ?? mis.defeat);
    } else {
      this.game.hud.showVictory(win);
    }
    this.game.loop.stop();
    this.game.audio.uiClick?.();
  }

  /** After the epilogue, go back to the living city: its goals are done, its people are not. */
  stayInCity(): void {
    if (!this.game.mission?.stay()) return;
    this.game.gameEnded = false;
    this.game.loop.start();
  }

  /** Water demand cache for the canal network (-1 = recompute). */
  private canalDemandCache = -1;

  /** Best raw irrigation strength (0..1) at a point from the open traces, before the water share. */
  canalReachAt(x: number, z: number): number {
    const spec = this.game.missionLayout?.canal;
    if (!spec?.irrigation) return 0;
    const reach = spec.irrigationReach ?? CANAL_IRRIGATION_REACH;
    let best = 0;
    const path = this.game.canalPath;
    if (path && path.length >= 2) best = canalIrrigationAt(path, x, z, reach);
    this.game.canalBranches.forEach((branch, i) => {
      if (!branch.open || branch.path.length < 2) return;
      best = Math.max(best, canalIrrigationAt(branch.path, x, z, spec.branches?.[i]?.irrigationReach ?? reach));
    });
    return best;
  }

  /** Metres from a point to the nearest trace with its own gate open; the main gate is the caller's to check. */
  canalDistance(x: number, z: number): number {
    const path = this.game.canalPath;
    let best = path && path.length >= 2 ? distanceToPath(x, z, path) : Infinity;
    for (const branch of this.game.canalBranches)
      if (branch.open && branch.path.length >= 2) best = Math.min(best, distanceToPath(x, z, branch.path));
    return best;
  }

  /** The nearest point of the canal or of an acequia with its own gate open. */
  canalPoint(x: number, z: number): { x: number; z: number } | null {
    const paths = [this.game.canalPath ?? [], ...this.game.canalBranches.filter((b) => b.open).map((b) => b.path)];
    let best: { x: number; z: number } | null = null;
    for (const path of paths) {
      const p = nearestOnPath(x, z, path);
      if (p && (!best || distance2D(x, z, p.x, p.z) < distance2D(x, z, best.x, best.z))) best = p;
    }
    return best;
  }

  /**
   * Farms fed by the open acequia traces, in plot units: the water demand. The main gate decides
   * whether water actually flows; a closed branch is left out because its fields get none.
   */
  canalDemand(): number {
    if (!this.game.missionLayout?.canal?.capacity) return 0;
    if (this.canalDemandCache >= 0) return this.canalDemandCache;
    let count = 0;
    for (const b of this.game.buildings.values()) {
      if (!b.isFarm || b.dead || b.owner !== 0) continue;
      if (this.canalReachAt(b.pos.x, b.pos.z) > 0) count++;
    }
    this.canalDemandCache = count;
    return count;
  }

  /** The farm set or a gate changed: the next demand read recounts. */
  invalidateCanalDemand(): void {
    this.canalDemandCache = -1;
  }

  /** Share of the irrigation each connected plot gets: 1 while the capacity covers the demand. */
  canalShare(): number {
    const capacity = this.game.missionLayout?.canal?.capacity;
    if (!capacity || capacity <= 0) return 1;
    const demand = this.canalDemand();
    return demand <= capacity ? 1 : capacity / demand;
  }

  authoredCanalAt(x: number, z: number): number {
    const spec = this.game.missionLayout?.canal;
    if (!spec?.irrigation) return 0;
    const path = this.game.canalPath;
    if (path && path.length >= 2) {
      if (!this.game.canalOpen) return 0;
      if ((this.game.environment.drought ?? 0) >= CANAL_DRY_DROUGHT) return 0;
      const reach = this.canalReachAt(x, z);
      return reach > 0 ? reach * this.canalShare() : 0;
    }
    if (!this.game.canalOpen || !this.game.canalSite) return 0;
    const yaw = spec.yaw ?? 0;
    const dx = x - this.game.canalSite.x;
    const dz = z - this.game.canalSite.z;
    const along = dx * Math.cos(yaw) + dz * Math.sin(yaw);
    const across = -dx * Math.sin(yaw) + dz * Math.cos(yaw);
    if (Math.abs(along) > (spec.length ?? 24) / 2) return 0;
    return Math.max(0, 1 - Math.abs(across) / (spec.irrigationReach ?? CANAL_IRRIGATION_REACH));
  }

  private applyCanalWater(water: THREE.Mesh | null, flowing: boolean, authored: boolean): void {
    if (!water) return;
    const material = water.material as THREE.MeshStandardMaterial;
    material.opacity = flowing ? 0.82 : authored ? 0.32 : 0.38;
    material.color.setHex(flowing ? this.canalFlowColor() : 0x5c4a33);
    material.transparent = true;
    material.needsUpdate = true;
  }

  /**
   * The acequia carries the river's own water, shallower and silted: the map's shallow river colour pulled
   * a third of the way to its deep one, a touch of silt and dimmed, so canal and river read as one water.
   */
  private canalFlowColor(): number {
    const colors = this.game.water?.colors();
    if (!colors) return 0x2f6f7a;
    return colors.shallow.lerp(colors.deep, 0.35).lerp(new THREE.Color(0x6b5a42), 0.18).multiplyScalar(0.8).getHex();
  }

  updateCanalVisual(): void {
    const authored = !!this.game.canalPath;
    const drought = this.game.environment.drought ?? 0;
    const wet = this.game.environment.wet_season ?? 0;
    const flowing = authored
      ? drought < CANAL_DRY_DROUGHT && (this.game.canalOpen || wet > CANAL_WET_FLOW)
      : this.game.canalOpen;
    this.applyCanalWater(this.game.canalWater, flowing, authored);
    this.showCanalFoam('canal_foam', flowing);
    this.game.aylluSite?.setIrrigated(flowing);
    if (this.game.canalGate) {
      if (authored) this.game.canalGate.visible = !flowing;
      // A straight canal's slab is drawn up into the lintel while the gate stands open.
      else this.game.canalGate.position.y = this.game.canalOpen ? CANAL_SLAB_RAISE : 0;
    }
    this.game.canalBranches.forEach((branch, i) => {
      const branchFlowing = this.game.canalOpen && branch.open && drought < CANAL_DRY_DROUGHT;
      this.applyCanalWater(branch.water, branchFlowing, true);
      this.showCanalFoam(`canal_foam_${i}`, branchFlowing);
      if (branch.gate) branch.gate.visible = !branchFlowing;
    });
  }

  /** White water below an open sluice. */
  private showCanalFoam(name: string, flowing: boolean): void {
    const foam = this.game.canalGroup?.getObjectByName(name);
    if (foam) foam.visible = flowing;
  }

  /** Scroll the acequia's ripples while the gate is open; visual only, no simulation state. */
  updateCanalFlow(dt: number): void {
    if (this.game.canalOpen) this.scrollCanalWater(this.game.canalWater, dt);
    this.scrollCanalWater(this.game.streamWater, dt);
    this.game.canalBranches.forEach((branch) => {
      if (branch.open) this.scrollCanalWater(branch.water, dt);
    });
  }

  private scrollCanalWater(water: THREE.Mesh | null, dt: number): void {
    if (!water) return;
    const material = water.material as THREE.MeshStandardMaterial;
    const ripple = material.normalMap;
    if (!ripple) return;
    ripple.offset.x = (ripple.offset.x + dt * 0.22) % 1;
    ripple.offset.y = (ripple.offset.y + dt * 0.05) % 1;
    const flow = material.map;
    if (flow) flow.offset.x = (flow.offset.x + dt * 0.16) % 1;
  }

  /** Train a unit in a completed building of player 0. */
  applySnapshot(data: SaveData): void {
    this.game.rng.setState(data.rngState);
    this.game.canalOpen = data.canalOpen ?? this.game.canalOpen;
    if (data.canalBranches) {
      this.game.canalBranches.forEach((branch, i) => {
        branch.open = data.canalBranches?.[i] ?? false;
      });
    }
    this.invalidateCanalDemand();
    if (data.sitePhase) {
      this.game.setSitePhase(data.sitePhase);
      this.game.sitePhaseRestored = true;
    }
    this.game.restoreSiteBuilds(data.siteBuilds ?? []);
    if (data.environment) this.game.restoreEnvironment(data.environment);

    for (const ps of data.players) {
      const p = this.game.players[ps.id];
      if (!p) continue;
      p.resources = { ...ps.resources };
      p.populationUsed = ps.populationUsed;
      p.era = ps.era;
      p.ageBuildings = ps.ageBuildings;
      p.techs = new Set(ps.techs);
      p.alive = ps.alive;
      p.kills = ps.kills;
      p.totalLost = ps.totalLost;
      p.wonderActive = ps.wonderActive;
      p.autoReplant = ps.autoReplant;
      p.stats = { ...ps.stats };
      p.bonus = { ...ps.bonus, gathering: { ...ps.bonus.gathering } };
    }

    this.game.matchStats.applySave(data.matchStats);
    this.game.restoreHarvested(data.harvested);

    this.game.markets.forEach((market: MarketState, index: number) => applyMarketSave(market, data.markets?.[index]));
    let maxId = 0;
    for (const u of data.units) maxId = Math.max(maxId, u.id);
    for (const b of data.buildings) maxId = Math.max(maxId, b.id);
    for (const n of data.resourceNodes) maxId = Math.max(maxId, n.id);
    reserveIds(maxId);

    for (const ns of data.resourceNodes) {
      const node = new ResourceNode(ns.kind, ns.x, ns.z, ns.amount);
      node.pos.y = ns.kind === 'fishing' ? 0 : this.game.terrain.getHeight(ns.x, ns.z);
      // Restore the saved id before attaching the view: the quarry instancer registers by node id.
      node.applySave(ns);
      this.game.attachResourceNode(
        node,
        this.game.mapProfile.baseMapType,
        this.game.trees,
        this.game.mapProfile.vegetation.variants,
      );
      this.game.resourceNodes.set(node.id, node);
      this.game.registerResourceObstacle(node.id, ns.x, ns.z, ns.kind);
    }
    // A game saved before the map left these nodes out still carries them.
    this.game.dropLeftOutNodes();

    for (const bs of data.buildings) {
      const b = new Building(bs.kind, bs.owner, bs.era, bs.scale);
      this.game.attachBuilding(b);
      b.applySave(bs);
      this.game.addBuilding(b);
      this.game.registerObstacle(b);
    }

    for (const us of data.units) {
      const u = new Unit(us.kind, us.owner, us.era, this.game.makeBuildContext(us.owner), us.id);
      // The tag is hero identity: the view picks body, garments and portrait from it when it is created.
      u.tag = us.tag;
      u.setContext(this.game.unitContext);
      if (us.tag) {
        u.fate = this.game.fateOf(us.tag);
        u.bystander = this.game.looksOn(us.tag);
      }
      this.applyPlayerBonuses(u, this.game.players[us.owner]);
      this.game.attachUnit(u);
      u.applySave(us);
      this.game.units.set(u.id, u);
    }

    this.game.camera.moveTo(data.camera.x, data.camera.z, true);
    this.game.camera.setHeight(data.camera.zoom);
    this.game.camera.setYaw(data.camera.yaw);
    this.game.fow.restore(data.fog);
    this.game.audio.setEra(this.game.players[0].era);

    // the settlement overlay is derived (not saved): rebuild it from each base's
    // restored center, exactly as on a fresh spawn
    for (const b of this.game.buildings.values()) {
      if (b.kind === BuildingKind.CENTER) {
        this.game.world.addSettlementOverlay(this.game.settlementPlanFor(b.owner, b.pos.x, b.pos.z));
      }
    }
    this.game.world.spawnMissionRoads();

    if (data.mission && this.game.mission) {
      this.game.mission.applySave(data.mission);
      // a save taken before the briefing: show it again so the mission can start
      if (!data.mission.started) this.game.mission.start();
    }
    if (data.tutorial && this.game.tutorial) this.game.tutorial.applySave(data.tutorial);
    // The dry grove is visual state rebuilt from the drought, never saved: nodes exist only now.
    if ((this.game.environment.drought ?? 0) >= 0.6) this.game.dryRiparianGrove();
    // A save taken before the gate was unlocked cannot leave it running ahead of its objective.
    // Restore the state it was authored with: closed for Caral's inert gate, open for m6's running canal.
    const canalLock = this.game.missionLayout?.canal?.lockedUntilObjective;
    if (canalLock) {
      const lockState = this.game.mission?.getObjectiveState(canalLock) ?? 'pendiente';
      if (lockState !== 'activo' && lockState !== 'completed') {
        this.game.canalOpen = this.game.missionLayout?.canal?.initiallyOpen ?? false;
        this.updateCanalVisual();
      }
    }
    if (this.game.canalSite) {
      this.updateCanalVisual();
      const savedById = new Map(data.buildings.map((saved) => [saved.id, saved]));
      for (const b of this.game.buildings.values()) {
        if (!b.isFarm) continue;
        const saved = savedById.get(b.id);
        if (saved?.terrainYield === undefined) {
          b.terrainYield = this.game.farmYieldAt(b.pos.x, b.pos.z);
        } else {
          b.applyTerrainYield(this.game.farmYieldAt(b.pos.x, b.pos.z));
        }
      }
    }
  }

  /** Show the victory/defeat screen. */
  ctxFor(): UnitContext {
    return {
      getHeight: (x: number, z: number) => this.game.terrain.getHeight(x, z),
      findPath: (sx, sz, tx, tz, owner) => this.game.pathfinder.pathfind(sx, sz, tx, tz, owner),
      findApproachPath: (sx, sz, tx, tz, standRadius: number, owner?: number, opts?) =>
        this.game.pathfinder.findApproachPath(sx, sz, tx, tz, standRadius, owner, opts),
      reachableToNode: (sx, sz, tx, tz, standRadius: number, owner?: number, opts?) =>
        this.game.pathfinder.reachableToNode(sx, sz, tx, tz, standRadius, owner, opts),
      isWalkable: (x, z, owner) => this.game.pathfinder.isWalkable(x, z, owner),
      segmentWalkable: (ax, az, bx, bz, owner) => this.game.pathfinder.segmentWalkable(ax, az, bx, bz, owner),
      isWater: (x, z) => this.game.pathfinder.isWaterAt(x, z),
      roadSpeedAt: (x, z) => this.game.roadSpeedAt(x, z),
      mireAt: (x, z) =>
        mireAt(this.game.missionLayout?.hazards, this.game.settings.mapSize, this.game.environment, x, z),
      nearestWalkable: (x, z, fromX?, fromZ?) => {
        const component =
          fromX === undefined || fromZ === undefined ? 0 : this.game.pathfinder.componentAt(fromX, fromZ);
        // Without a component (an embedded or missing unit) a whole-map search is the escape hatch;
        // with one, never fall back to land on the other side of the river.
        return component
          ? this.game.pathfinder.nearestWalkablePoint(x, z, 0, component)
          : this.game.pathfinder.nearestWalkablePoint(x, z);
      },
      unitsNear: (x, z, radius) => this.unitsNear(x, z, radius),
      entitiesById: this.game.units,
      resourceNodes: this.game.resourceNodes,
      buildings: this.game.buildings,
      resolveDamage: (a, t, d, from, type) => this.resolveDamage(a, t, d, from, type),
      spawnProjectile: (o) => this.spawnProjectile(o),
      particles: this.sightedParticles,
      players: this.game.players,
      getPlayer: (id) => this.game.players[id],
      event: (name, payload) => bus.emit(name, payload),
      gather: (dropId, unitId, amount, resource) => this.deliverGather(dropId, unitId, amount, resource),
      fired: (unit) => this.game.mission?.ammunition?.spend(unit),
      recordHarvest: (owner, kind, amount) => this.game.recordHarvest(owner, kind, amount),
      tradeIncome: (owner, amount, x, z, origin) => this.tradeIncome(owner, amount, x, z, origin),
      barterOffer: (owner, heritageId) => this.barterOffer(owner, heritageId),
      barterAt: (owner, heritageId, resource, amount) => this.barterAt(owner, heritageId, resource, amount),
      adjustStock: (owner, delta) => this.adjustStock(owner, delta),
      replantFarm: (buildingId, owner) =>
        this.game.players[owner]?.autoReplant !== false && this.game.replantFarm(buildingId, owner),
      taskWait: (unit) => this.game.mission?.taskWait(unit) ?? 0,
      employ: (unitId) => this.game.economy.assignWorker(unitId),
      worldSize: this.game.settings.mapSize,
      period: this.game.settings.period,
      unitSpawn: this.game.unitSpawn,
      techComplete: this.game.techComplete,
      enemiesNear: (x, z, radius, owner) => this.game.enemiesNear(x, z, radius, owner),
      mustLive: (tag) => this.game.mustLive(tag),
    };
  }

  unitsNear(x: number, z: number, radius: number): Unit[] {
    return this.game.match.unitsNear(x, z, radius);
  }

  rebuildSpatial(): void {
    this.game.match.rebuildSpatial();
  }

  deliverGather(dropId: number, unitId: number, amount: number, resource: string): void {
    void unitId;
    const drop = this.game.buildings.get(dropId);
    if (!drop) return;
    if (amount > 0) {
      const p = this.game.players[drop.owner];
      this.game.matchStats.recordGather(drop.owner, resource as keyof Resources, amount);
      p.resources[resource as keyof Resources] += amount;
      bus.emit('resources:changed', { player: drop.owner, resources: { ...p.resources } });
    }
  }

  /** What one merchant trip to a heritage partner carries: the barter's resource and step (player only). */
  barterOffer(owner: number, heritageId: string): { resource: keyof Resources; amount: number } | null {
    if (owner !== 0) return null;
    const def = this.game.mission?.barterFor(heritageId);
    if (!def?.resource) return null;
    return { resource: def.resource, amount: def.step ?? 50 };
  }

  /** A merchant's barter at the partner: counts toward the objective while it is open, returns the goods. */
  barterAt(owner: number, heritageId: string, resource: keyof Resources, amount: number): Partial<Resources> | null {
    const mission = this.game.mission;
    const def = owner === 0 ? mission?.barterFor(heritageId) : null;
    if (!mission || !def?.returns || def.resource !== resource) return null;
    if (mission.getObjectiveState(def.id) === 'activo') mission.recordDelivery(resource, amount, def.id);
    const back = barterReturn(def.returns, amount / (def.step ?? 50));
    this.game.hud?.showToast(
      t('hud.heritage.barter.done', {
        place: getHeritageBuilding(heritageId)?.name ?? '',
        amount,
        resource: this.game.resourceInfo(resource).name.toLowerCase(),
        back: barterLabel(back, def.returnsName),
      }),
      'success',
    );
    return back;
  }

  adjustStock(owner: number, delta: Partial<Resources>): void {
    const p = this.game.players[owner];
    if (!p) return;
    for (const [kind, value] of Object.entries(delta) as [keyof Resources, number][]) {
      p.resources[kind] = Math.max(0, p.resources[kind] + value);
    }
    bus.emit('resources:changed', { player: owner, resources: { ...p.resources } });
  }

  tradeIncome(owner: number, amount: number, x?: number, z?: number, origin?: { x: number; z: number }): void {
    if (!(amount > 0)) return;
    const p = this.game.players[owner];
    if (!p) return;
    // A living city's road pays in what its goods buy (`City.caravanArrived`), not by the distance walked.
    const bartered = owner === 0 && x !== undefined && z !== undefined && this.game.mission?.city?.barters(x, z);
    if (!bartered) {
      p.resources.silver += amount;
      bus.emit('resources:changed', { player: owner, resources: { ...p.resources } });
    }
    // A caravan's arrival also unloads into an active supply goal (the network's goods).
    if (owner === 0 && x !== undefined && z !== undefined) this.game.mission?.caravanArrived(x, z, origin);
  }

  resolveDamage(
    attackerId: number,
    targetId: number,
    damage: number,
    from: any,
    damageType: DamageClass = 'heavy',
  ): void {
    const target = this.game.units.get(targetId) ?? this.game.buildings.get(targetId);
    if (!target || target.dead) return;
    let armor: ArmorProfile;
    let armorMult = 1;
    if (target instanceof Unit) {
      armor = { light: target.stats.lightArmor, heavy: target.stats.heavyArmor };
      armorMult = target.armorMultiplier;
    } else {
      const a = (target as Building).stats.armor;
      armor = { light: a, heavy: a, building: a };
    }
    const targetClass = target instanceof Unit ? unitClassFor(target.kind) : 'building';
    const attackerClass =
      from instanceof Unit ? unitClassFor(from.kind) : from?.attackerKind ? unitClassFor(from.attackerKind) : null;
    const bonusVs = from instanceof Unit ? from.stats.bonusVs : from?.bonusVs;
    const classBonus = attackerClass && bonusVs ? (bonusVs[targetClass] ?? 0) : 0;
    const elevated = target instanceof Unit && from?.pos ? elevationDamageMultiplier(from.pos.y, target.pos.y) : 1;
    // The side the blow comes from: a man's own blow from where he stands, a shot from where it was fired.
    // Guns and towers have no flank to find: a shell or a tower's arrow falls the same from any side.
    // A named commander fights inside his guard, which closes round him: no one takes him from behind.
    const source = from instanceof Unit ? from.pos : from?.origin;
    const flanked =
      target instanceof Unit && !target.tag && source && attackerClass && attackerClass !== 'siege'
        ? flankMultiplier(target.yaw, target.pos, source, !(from instanceof Unit) || from.stats.range > 0)
        : 1;
    const wall = target instanceof Unit && source ? (this.game.mission?.shelter(target, source) ?? 1) : 1;
    const final = resolveAttackDamage({
      damage: damage * wall,
      damageType,
      armor,
      armorMultiplier: armorMult,
      classBonus,
      elevation: elevated,
      flank: flanked,
    });
    target.takeDamage(final, attackerId);
    bus.emit('fx:hit', { x: target.pos.x, z: target.pos.z });
    const dmgH = target instanceof Unit ? 2.2 : 2.6;
    if (this.inSight(target.pos.x, target.pos.z))
      this.game.hud?.addDamageNumber(
        target.pos.x,
        target.pos.y + dmgH,
        target.pos.z,
        final,
        final >= 40 ? 'big' : 'normal',
      );
    // impact per hit (blood on units, dust/sparks on structures)
    if (target instanceof Unit) {
      this.sightedParticles.emit({
        x: target.pos.x,
        y: target.pos.y + 0.9,
        z: target.pos.z,
        count: 4,
        color: 0x7a1010,
        kind: 'dust',
        speed: 1.5,
        life: 0.4,
        size: 0.7,
        grow: 0.3,
        gravity: 10,
        spread: 1.6,
      });
    } else {
      this.sightedParticles.emit({
        x: target.pos.x,
        y: target.pos.y + 1.3,
        z: target.pos.z,
        count: 5,
        color: 0xcbb086,
        kind: 'dust',
        speed: 1.2,
        life: 0.45,
        size: 0.9,
        grow: 1.0,
        gravity: 6,
        spread: 1.4,
      });
      if (this.game.fxRng.float() < 0.5)
        this.sightedParticles.emit({
          x: target.pos.x,
          y: target.pos.y + 1.4,
          z: target.pos.z,
          count: 2,
          color: 0xffaa55,
          kind: 'spark',
          speed: 2,
          life: 0.25,
          size: 0.9,
          gravity: 8,
          spread: 1.5,
        });
    }
    if (target.owner === 0) this.notifyUnderAttack(target);
    const owner = from?.owner ?? -1;
    if (owner === 0) {
      this.game.lastBattleEvent = targetId;
    }
    if (target.dead) {
      // The mirror of `kills`: the victory table reads it as "Pérdidas".
      const victim = this.game.players[target.owner];
      if (victim) victim.totalLost++;
    }
    if (target.dead && owner !== -1) {
      const attackerPlayer = this.game.players[owner];
      if (attackerPlayer) {
        attackerPlayer.kills++;
        attackerPlayer.stats.destroyed++;
      }
      bus.emit('fx:death', { x: target.pos.x, z: target.pos.z });
    }
  }

  notifyUnderAttack(target: Unit | Building): void {
    const now = performance.now();
    if (target instanceof Building) {
      if (now - this.game.lastBaseAlert > 4000) {
        this.game.lastBaseAlert = now;
        bus.emit('alert', {
          icon: '🚨',
          text: `¡${this.game.buildingName(target.kind)} bajo ataque!`,
          x: target.pos.x,
          z: target.pos.z,
          warn: true,
        });
      }
    } else if (target.hp / target.maxHp < 0.5 && now - this.game.lastUnitAlert > 3000) {
      this.game.lastUnitAlert = now;
      bus.emit('alert', { icon: '⚠️', text: 'Unidad bajo ataque', x: target.pos.x, z: target.pos.z, warn: true });
    }
  }

  spawnProjectile(o: any): void {
    const at = { x: o.from.x, z: o.from.z };
    if (o.kind === 'howitzer_shell' || o.kind === 'nuclear') bus.emit('fx:artillery', at);
    else if (o.kind === 'arrow') bus.emit('fx:bow', at);
    else if (o.kind === 'sling_stone') bus.emit('fx:sling', at);
    else bus.emit('fx:shot', at);
    const p = new Projectile({
      ...o,
      getTargetPos: () => {
        const t = this.game.units.get(o.targetId) ?? this.game.buildings.get(o.targetId);
        return t && !t.dead ? t.pos : null;
      },
      onHit: (targetId: number | undefined) => {
        this.applyProjectileDamage(o, targetId);
      },
    });
    this.game.projectiles.push(p);
    if (!this.game.headless) this.game.projectileViews.set(p.id, new ProjectileView(this.game.scene, p));
  }

  applyProjectileDamage(o: any, targetId: number | undefined): void {
    const impact = o.target as THREE.Vector3;
    const damageType: DamageClass = o.damageType ?? 'heavy';
    const from = { owner: o.owner, attackerKind: o.attackerKind, bonusVs: o.bonusVs, origin: o.from };
    const shooter: number = o.shooterId ?? -1;
    if (o.area && o.area > 0) {
      const ground = new THREE.Vector3(impact.x, this.game.terrain.getHeight(impact.x, impact.z), impact.z);
      const targets = selectAreaTargets<Unit | Building>(
        impact,
        o.area,
        this.game.units.values(),
        this.game.buildings.values(),
        o.owner,
        (owner) => this.game.players[owner]?.team,
      );
      for (const { target, distance } of targets) {
        this.resolveDamage(
          shooter,
          target.id,
          areaDamage(o.damage, distance, o.area),
          { ...from, pos: ground },
          damageType,
        );
      }
      // explosion smoke
      this.sightedParticles.emit({
        x: impact.x,
        y: impact.y + 1,
        z: impact.z,
        count: 14,
        color: 0x997755,
        kind: 'smoke',
        speed: 2,
        life: 1.8,
        size: 3,
      });
      this.game.camera.addShake(0.5);
      bus.emit('fx:explosion', { x: impact.x, z: impact.z });
    } else if (targetId !== undefined) {
      const target = this.game.units.get(targetId) ?? this.game.buildings.get(targetId);
      if (target && !target.dead) {
        this.resolveDamage(shooter, targetId, o.damage, from, damageType);
      }
    } else {
      // no targetId: damage the enemy closest to the impact point
      const best = selectNearestTarget<Unit | Building>(
        impact,
        this.game.units.values(),
        this.game.buildings.values(),
        o.owner,
        (owner) => this.game.players[owner]?.team,
        3,
      );
      if (best) this.resolveDamage(shooter, best.id, o.damage, from, damageType);
    }
  }

  /** Nearest walkable point in the main landmass, searching the whole map. */
  mainComponentPoint(x: number, z: number): { x: number; z: number } | null {
    const main = this.game.pathfinder.mainComponent();
    return this.game.pathfinder.nearestWalkablePoint(x, z, this.game.pathfinder.grid.cols, main);
  }

  /**
   * A walkable point in the main landmass. Spawns that would land in a pocket
   * enclosed by trees, houses or props are moved to the nearest main-component cell.
   */
  mainComponentSpot(x: number, z: number): { x: number; z: number } {
    const main = this.game.pathfinder.mainComponent();
    if (this.game.pathfinder.componentAt(x, z) === main) return { x, z };
    return this.mainComponentPoint(x, z) ?? { x, z };
  }

  /** Spawn around a building on the rally's landmass (or the main one), avoiding isolated pockets. */
  spawnPointAround(b: Building, component = this.game.pathfinder.mainComponent()): { x: number; z: number } {
    const startAngle = this.game.rng.float() * Math.PI * 2;
    const baseR = b.radius + 0.5;
    for (let i = 0; i < 12; i++) {
      const angle = startAngle + (i / 12) * Math.PI * 2;
      for (const pad of [0, 1.2, 2.4]) {
        const x = b.pos.x + Math.cos(angle) * (baseR + pad);
        const z = b.pos.z + Math.sin(angle) * (baseR + pad);
        if (this.game.pathfinder.componentAt(x, z) === component) return { x, z };
      }
    }
    return (
      this.game.pathfinder.nearestWalkablePoint(b.pos.x, b.pos.z, this.game.pathfinder.grid.cols, component) ?? {
        x: b.pos.x + baseR,
        z: b.pos.z,
      }
    );
  }

  // --- spawn from buildings ---

  unitSpawn = (buildingId: number, unit: UnitKind, rally: OrderTarget, hasRally: boolean): boolean => {
    const b = this.game.buildings.get(buildingId);
    if (!b) return false;
    const player = b.owner;
    const p = this.game.players[player];
    const stats = getUnitStats(unit, p.era);
    if (p.populationUsed + stats.population > p.populationCap) {
      return false;
    }
    const ctx = this.game.makeBuildContext(player);
    const u = new Unit(unit, player, p.era, ctx);
    const rallyComponent = hasRally && rally ? this.game.pathfinder.componentAt(rally.x, rally.z) : 0;
    const { x: px, z: pz } = this.spawnPointAround(b, rallyComponent || undefined);
    u.pos.set(px, this.game.terrain.getHeight(px, pz), pz);
    u.setContext(this.game.unitContext);
    this.applyPlayerBonuses(u, p);
    this.game.attachUnit(u);
    this.game.units.set(u.id, u);
    p.populationUsed += stats.population;
    p.stats.created++;
    if (hasRally) {
      u.lastJob = unit === UnitKind.WORKER && rally.job ? { ...rally.job } : null;
      if (!u.resumeJob()) u.issueOrder({ kind: OrderKind.MOVE, target: { x: rally.x, z: rally.z } });
    }
    // worker auto-gathering
    if (unit === UnitKind.WORKER && !hasRally) {
      this.game.economy.assignWorker(u.id);
    }
    return true;
  };

  techComplete = (playerId: number, techId: string): void => {
    const p = this.game.players[playerId];
    p.techs.add(techId);
    const tech = getTech(techId);
    if (tech) {
      if (tech.effect.attackMult) {
        p.bonus.attack += tech.effect.attackMult;
        this.applyAttackBonus(playerId, tech.effect.attackMult);
      }
      if (tech.effect.armorMult) {
        p.bonus.armor += tech.effect.armorMult;
        this.applyArmorBonus(playerId, tech.effect.armorMult);
      }
      if (tech.effect.gatheringMult) {
        for (const k of RESOURCE_KEYS) {
          const v = tech.effect.gatheringMult[k];
          if (v) {
            p.bonus.gathering[k] = (p.bonus.gathering[k] ?? 0) + v;
            this.applyGatherBonus(playerId, k, v);
          }
        }
      }
      if (tech.effect.capacityBonus) {
        p.bonus.carry += tech.effect.capacityBonus;
        for (const u of this.game.units.values()) {
          if (u.owner === playerId && u.kind === UnitKind.WORKER)
            u.setCarryCapacity(u.maxCarry + tech.effect.capacityBonus);
        }
      }
      if (tech.effect.losBonus) {
        p.bonus.los += tech.effect.losBonus;
        for (const u of this.game.units.values()) {
          if (u.owner === playerId) u.stats.los += tech.effect.losBonus;
        }
      }
      if (tech.effect.rangeBonus) {
        p.bonus.range += tech.effect.rangeBonus;
        for (const u of this.game.units.values()) {
          if (u.owner === playerId && u.stats.range > 0) u.stats.range += tech.effect.rangeBonus;
        }
      }
      if (tech.effect.speedBonus) {
        p.bonus.speed += tech.effect.speedBonus;
        for (const u of this.game.units.values()) {
          if (u.owner === playerId) u.stats.speed += tech.effect.speedBonus;
        }
      }
      if (tech.effect.priceDiscount) {
        p.bonus.training += tech.effect.priceDiscount;
      }
    }
    // Only the human player's research is news; the AI researches silently.
    if (playerId === 0) this.game.hud.showToast(`Tecnología completada: ${tech?.name ?? techId}`, 'info');
  };

  /** Apply the player's bonuses to a freshly built unit (stats straight from `getUnitStats`), once. */
  applyPlayerBonuses(u: Unit, p: PlayerState): void {
    u.attackMultiplier += p.bonus.attack;
    u.armorMultiplier += p.bonus.armor;
    for (const k of RESOURCE_KEYS) {
      const v = p.bonus.gathering[k];
      if (v) u.gatherMultiplier += v;
    }
    if (p.bonus.carry) u.setCarryCapacity(u.maxCarry + p.bonus.carry);
    u.stats.los += p.bonus.los;
    if (u.stats.range > 0) u.stats.range += p.bonus.range;
    const mission = this.game.missionDef;
    if (mission) {
      u.stats.speed = campaignSpeed(u.kind, u.stats.speed, this.game.unitSpeedScale);
      u.loadedPace = CAMPAIGN_LOADED_PACE;
    }
    u.stats.speed += p.bonus.speed;
    u.walksBriskly = u.stats.speed * this.game.loop.pace >= BRISK_WALK_SPEED;
  }

  applyAttackBonus(playerId: number, mult: number): void {
    for (const u of this.game.units.values()) {
      if (u.owner === playerId) u.attackMultiplier += mult;
    }
  }
  applyArmorBonus(playerId: number, mult: number): void {
    for (const u of this.game.units.values()) {
      if (u.owner === playerId) u.armorMultiplier += mult;
    }
  }
  applyGatherBonus(playerId: number, _res: keyof Resources, mult: number): void {
    for (const u of this.game.units.values()) {
      if (u.owner === playerId && u.kind === UnitKind.WORKER) u.gatherMultiplier += mult;
    }
  }

  // --- era advancement ---

  modernizeUnits(player: number): void {
    const p = this.game.players[player];
    const ctx = this.game.makeBuildContext(player);
    for (const u of this.game.units.values()) {
      if (u.owner !== player) continue;
      const hp = u.hp;
      u.stats = getUnitStats(u.kind, p.era);
      u.maxHp = u.stats.hp;
      u.hp = hp;
      u.applyHeroMight(false);
      if (u.hp > u.maxHp) u.hp = u.maxHp;
      modernizeUnit(u, ctx);
      // reset multipliers before re-applying (avoids double counting)
      u.attackMultiplier = 1;
      u.armorMultiplier = 1;
      u.gatherMultiplier = 1;
      u.setCarryCapacity(10);
      this.applyPlayerBonuses(u, p);
    }
  }

  // --- occlusion silhouettes ---

  /**
   * Show a unit's x-ray silhouette (its team colour, drawn only where something hides it) while a tree crown
   * or a building stands between it and the camera, as the classic RTS do. The test runs a few times a
   * second over a bucket grid; units in the clear draw no extra pass.
   */
  private updateSilhouettes(dt: number): void {
    if (this.game.headless) return;
    for (const s of this.silhouettes.values()) s.sync();
    this.silhouetteTimer -= dt;
    if (this.silhouetteTimer > 0) return;
    this.silhouetteTimer = 0.2;
    const grid = this.occluders;
    grid.clear();
    for (const n of this.game.resourceNodes.values()) {
      if (n.kind !== 'tree' || n.dead || n.depleted) continue;
      grid.add({ x: n.pos.x, z: n.pos.z, radius: TREE_CROWN_REACH });
    }
    for (const g of this.game.decorGroves) grid.add({ x: g.x, z: g.z, radius: TREE_CROWN_REACH });
    for (const b of this.game.buildings.values()) {
      // A house or a field is lower than a man seen from the campaign pitch; only large works hide one.
      if (b.dead || b.radius < SILHOUETTE_MIN_BUILDING) continue;
      grid.add({ x: b.pos.x, z: b.pos.z, radius: b.radius });
    }
    const cam = this.game.camera.camera.position;
    const target = this.game.camera.getTarget();
    const ex = cam.x - target.x;
    const ez = cam.z - target.z;
    const len = Math.hypot(ex, ez) || 1;
    const towardEye = { x: ex / len, z: ez / len };
    for (const [id, s] of this.silhouettes) {
      const u = this.game.units.get(id);
      if (!u || u.dead || !u.unitView) {
        s.dispose();
        this.silhouettes.delete(id);
      }
    }
    for (const u of this.game.units.values()) {
      const view = u.unitView;
      if (u.dead || !view || !view.view.group.visible) {
        this.silhouettes.get(u.id)?.setShown(false);
        continue;
      }
      const hidden = mayBeOccluded(u.pos.x, u.pos.z, towardEye, grid.near(u.pos.x, u.pos.z, SILHOUETTE_REACH));
      let s = this.silhouettes.get(u.id);
      if (!hidden) {
        s?.setShown(false);
        continue;
      }
      if (!s) {
        const owner = this.game.players[u.owner];
        if (!owner) continue;
        // Named characters, and the bare-chested people of Tambotoco's time, are drawn in pieces and read as naked
        // without their clothes. The other crowds are one piece, or keep the body alone: one draw each.
        const dressed = this.game.settings.period === HistoricalPeriod.LATE_INTERMEDIATE || !!commanderById(u.tag);
        s = new UnitSilhouette(view.view.group, playerColor(owner.colorHex), dressed);
        this.silhouettes.set(u.id, s);
      }
      s.setShown(true);
      s.sync();
    }
  }

  // --- fog of war ---

  /** Whether the player sees this spot now. */
  private inSight(x: number, z: number): boolean {
    return !this.game.settings.fogOfWar || this.game.fow.isVisible(x, z);
  }

  /** What units and fights throw up, only where the player is looking: dust in the fog gives a hidden army away. */
  private readonly sightedParticles: Pick<Particles, 'emit' | 'emitGunFlash'> = {
    emit: (opts) => {
      if (this.inSight(opts.x, opts.z)) this.game.particles.emit(opts);
    },
    emitGunFlash: (x, y, z, heavy) => {
      if (this.inSight(x, z)) this.game.particles.emitGunFlash(x, y, z, heavy);
    },
  };

  updateFow(dt: number): void {
    const fogOn = this.game.settings.fogOfWar;
    if (!fogOn) return;
    // Before revealing, not after: the minimap, the labels and the effects ask between two updates.
    this.game.fow.decay();
    for (const u of this.game.units.values()) {
      if (u.owner !== 0 || u.dead) continue;
      this.game.fow.reveal(u.pos.x, u.pos.z, u.stats.los + 2);
    }
    for (const b of this.game.buildings.values()) {
      if (b.owner !== 0 || b.dead) continue;
      this.game.fow.reveal(b.pos.x, b.pos.z, b.stats.los + 2);
    }
    for (const w of this.game.mission?.watched() ?? []) this.game.fow.reveal(w.x, w.z, w.radius);
    this.game.discoveries?.update(dt, this.game.fow, fogOn, this.game.isCinematicActive(), (site: DiscoverySite) => {
      this.game.hud?.showDiscovery(site.name, site.x, site.z);
    });
    // hide enemy entities that are not visible
    for (const u of this.game.units.values()) {
      if (u.owner === 0) continue;
      const vis = this.game.fow.isVisible(u.pos.x, u.pos.z) || !this.game.settings.fogOfWar;
      if (u.view) u.view.setVisible(vis);
    }
    for (const b of this.game.buildings.values()) {
      if (b.owner === 0) continue;
      const vis = this.game.fow.isVisible(b.pos.x, b.pos.z) || !this.game.settings.fogOfWar;
      if (b.view) b.view.setVisible(vis);
    }
    this.game.revealOpeningWhileCinematic();
    this.game.fowTexture.upload();
  }

  /** Hide distant and unexplored resource nodes (LOD). */
  applyLod(): void {
    const t = this.game.camera.getTarget();
    const lod = this.game.camera.getZoom() * 1.2 + 40;
    const lod2 = lod * lod;
    const fog = this.game.settings.fogOfWar;
    for (const n of this.game.resourceNodes.values()) {
      const dx = n.pos.x - t.x;
      const dz = n.pos.z - t.z;
      const near = dx * dx + dz * dz <= lod2;
      n.setVisibleEx(near && (!fog || this.game.fow.isExplored(n.pos.x, n.pos.z)));
    }
    // Decorative valley groves follow the same distance/fog rule as resource trees, but never fade
    // their resources or obstacles because they have none.
    for (const grove of this.game.decorGroves) {
      const dx = grove.x - t.x;
      const dz = grove.z - t.z;
      const near = dx * dx + dz * dz <= lod2;
      this.game.trees.setVisible(grove.slot, near && (!fog || this.game.fow.isExplored(grove.x, grove.z)));
    }
    // Rocks, cacti and reeds follow the fog too (they never fade with distance: they are cheap instances).
    this.game.props.updateFog((x, z) => !fog || this.game.fow.isExplored(x, z));
  }

  /** Enable/disable fog of war and reflect the change on the terrain. */
  setFogOfWar(on: boolean): void {
    this.game.settings.fogOfWar = on;
    this.game.fow.setEnabled(on);
    this.game.terrain.setFow(this.game.fowTexture.texture, on);
    this.game.water.setFow(this.game.fowTexture.texture, on);
    this.game.fowUniforms.fowEnabled.value = on ? 1 : 0;
    if (!on) {
      for (const u of this.game.units.values()) if (u.view) u.view.setVisible(true);
      for (const b of this.game.buildings.values()) if (b.view) b.view.setVisible(true);
      for (const n of this.game.resourceNodes.values()) n.setVisibleEx(true);
      for (const grove of this.game.decorGroves) this.game.trees.setVisible(grove.slot, true);
    }
  }

  // --- population ---

  /** Kept as a method so the perf probes can time the population pass. */
  updatePopulation(): void {
    applyPopulation(
      this.game.units.values(),
      this.game.buildings.values(),
      this.game.players,
      this.game.settings.populationCap,
    );
  }

  // --- victory ---

  checkVictory(): void {
    if (this.game.gameEnded) return;
    // in campaign, victory/defeat is decided by the mission
    if (this.game.mission) return;
    const result = resolveConquest(this.game.players, (id) => this.game.hasBuildings(id));
    if (!result) return;
    const defeated = this.game.players.find((p: { id: number }) => p.id === result.defeated);
    if (!defeated) return;
    defeated.alive = false;
    bus.emit('player:defeat', { player: defeated.id });
    if (result.winner !== null) this.endGame(result.winner);
  }

  /** True if the player still owns at least one standing building. */
  endGame(winner: number): void {
    if (this.game.gameEnded) return;
    this.game.gameEnded = true;
    this.finishRecording();
    bus.emit('game:end', { winner });
  }

  /** Persist the recorded replay (called when the match ends). */
  finishRecording(): void {
    if (!this.game.recorder) return;
    this.game.lastReplay = this.game.recorder.toReplay();
    saveReplay(this.game.lastReplay);
    this.game.recorder = null;
  }

  /** Save the current recording without clearing it (e.g. leaving a match early). */
  saveRecording(): void {
    if (!this.game.recorder) return;
    this.game.lastReplay = this.game.recorder.toReplay();
    saveReplay(this.game.lastReplay);
  }

  /** Last work ratio seen, and the dust/milestone clocks for the running turn. */
  private workRatio = 0;
  private workKey = '';
  private workDust = 0;
  private workMilestone = 0;

  /**
   * A running work turn (`raisesPhase`): the phase's new construction rises with the timer, the crew
   * idle inside its circle plays the build clip, and the site throws dust as the work advances, so the
   * platform fill is seen being made, not popped in.
   */
  private updateSiteWork(dt: number): void {
    const mission = this.game.mission;
    let work: {
      phase: string | null;
      build?: string;
      ratio: number;
      x: number;
      z: number;
      radius: number;
      kind?: UnitKind;
    } | null = null;
    for (const o of this.game.missionDef?.objectives ?? []) {
      if ((!o.raisesPhase && !o.raisesBuild) || !mission || mission.getObjectiveState(o.id) !== 'activo') continue;
      const anchor = mission.getObjectiveAnchor(o.id);
      const progress = mission.getObjectiveProgress(o.id);
      if (!anchor || !progress) continue;
      const ratio = progress.target > 0 ? progress.current / progress.target : 0;
      work = {
        phase: o.raisesPhase ?? null,
        build: o.raisesBuild,
        ratio,
        ...anchor,
        radius: o.radius ?? 8,
        kind: o.unitKind,
      };
      break;
    }
    // The work turn raises whichever kit city the site draws (Caral's Mayor, Chavín's temples, Moche's Luna).
    this.game.workCity?.setRising(work?.phase ?? null, work?.ratio ?? 0, work?.build);
    const key = work ? `${work.phase ?? ''}:${work.build ?? ''}` : '';
    if (key !== this.workKey) {
      this.workKey = key;
      this.workRatio = 0;
      this.workMilestone = 0;
      this.workDust = 0;
    }
    if (work && work.ratio > this.workRatio) {
      const ground = this.game.terrain.getHeight(work.x, work.z);
      this.workDust -= dt;
      if (this.workDust <= 0) {
        this.workDust = 0.35;
        this.game.particles.emit({
          x: work.x,
          y: ground + 0.4,
          z: work.z,
          count: 3,
          color: 0xc9b89a,
          kind: 'dust',
          speed: 0.5,
          life: 1.1,
          size: 0.5,
          spread: 1.8,
          grow: 1.3,
          gravity: 0.15,
        });
      }
      // A stone knock at each quarter of the turn, not a loop.
      const milestone = Math.floor(work.ratio * 4);
      if (milestone > this.workMilestone) {
        this.workMilestone = milestone;
        this.game.audio.build({ x: work.x, z: work.z });
      }
    }
    this.workRatio = work?.ratio ?? 0;
    for (const u of this.game.units.values()) {
      u.siteWork =
        work !== null &&
        u.owner === 0 &&
        !u.dead &&
        (!work.kind ||
          u.kind === work.kind ||
          (unitBaseKind(u.kind) !== u.kind && unitClassFor(u.kind) === unitClassFor(work.kind))) &&
        distance2D(u.pos.x, u.pos.z, work.x, work.z) <= work.radius;
      // Several works at once, or one that raises nothing of the site: their crews dig as well.
      const turn = !u.dead && u.kind === UnitKind.WORKER ? mission?.workOf(u) : undefined;
      if (turn) u.siteWork = true;
      u.siteTool = turn?.tool ?? null;
    }
  }

  /** Fit the sun's shadow frustum to the current view (src/rendering/shadowFrame.ts). */
  frameShadows(): void {
    const target = this.game.camera.getTarget();
    this.game.sky.setShadowFrame(
      viewFootprint(this.game.camera.camera, this.game.terrain.getHeight(target.x, target.z)),
    );
    // `shadowMap.autoUpdate` is off: the frustum just moved, so this is the frame that redraws the map.
    this.game.renderer.shadowMap.needsUpdate = true;
  }

  // --- main update ---
  /** Advance the match one step unless it is held; false when it was. */
  step(dt: number, time: number): boolean {
    // Reading the goals stops the match, as the pause does, without the pause menu over them.
    if (this.game.paused || (!this.game.headless && this.game.hud.isObjectivesOpen())) return false;
    this.stepSimulation(dt, time);
    return true;
  }

  private readonly viewFrustum = new THREE.Frustum();
  private readonly viewProjection = new THREE.Matrix4();
  /** A figure with the longest shadow it throws into the view. */
  private readonly figureBounds = new THREE.Sphere(new THREE.Vector3(), 8);

  /** Draw-side update, once per frame over the `dt` its steps covered; a held match only keeps its HUD alive. */
  present(dt: number, time: number, running: boolean): void {
    const realTime = performance.now() / 1000;
    if (!running) {
      this.game.hud.update(dt, realTime);
      return;
    }
    this.game.qualityGovernor.update(dt);
    this.updateScenery(dt, realTime);
    this.syncViews(dt, time, realTime);
  }

  /**
   * One fixed step of the match: the only place the rules advance, the same in the browser and headless.
   * It reads and writes simulation state only; anything drawn is synced afterwards by `syncViews`.
   */
  stepSimulation(dt: number, time: number): void {
    this.game.matchStats.update(dt, this.game.players, this.game.units.values(), this.game.buildings.values());
    for (const market of this.game.markets) tickMarket(market, dt);
    if (this.game.replay) {
      for (const cmd of this.game.replay.commandsFor(this.game.stepCount)) this.game.executeCommand(cmd, false);
    }
    this.rebuildSpatial();
    this.game.updateEnvironment(dt);
    for (const u of this.game.units.values()) {
      if (u.dead) continue;
      u.ctx = this.game.unitContext;
      u.update(dt, time);
    }
    for (const b of this.game.buildings.values()) {
      if (b.dead) continue;
      b.ctx = this.game.unitContext;
      b.update(dt, time);
    }
    for (const p of this.game.projectiles) p.update(dt);
    this.game.projectiles = this.game.projectiles.filter((p) => !p.dead);
    this.updatePopulation();
    // campaign mission: evaluate BEFORE cleaning up dead so that
    // objectives detect freshly destroyed entities (destroy/protect)
    this.game.mission?.update(dt, time);
    this.game.tutorial?.update(dt);
    this.cleanupDead(dt);
    for (const ai of this.game.ais) ai.update(dt, time);
    this.checkVictory();
    this.game.stepCount++;
  }

  /** The world around the match that the step does not touch: sky, water, terrain, props, camera, cities. */
  private updateScenery(d: number, realTime: number): void {
    this.game.sky.update(realTime);
    this.game.water.setSunDir(this.game.sky.sunDir);
    this.game.water.setDayFactor(this.game.sky.getDayFactor());
    this.game.water.update(realTime);
    this.updateCanalFlow(d);
    this.game.updateRain(realTime);
    this.game.updateHazards(d, realTime);
    const sunStrength = this.game.sky.getSunLight().intensity;
    this.game.terrain.setSunLight(this.game.sky.sunDir, this.game.sky.getSunColor(), sunStrength);
    const hemi = this.game.sky.getHemi();
    this.game.terrain.setHemisphere(hemi.color, hemi.groundColor, hemi.intensity);
    this.game.terrain.update(realTime);
    this.game.groundCover?.setLighting(
      this.game.sky.sunDir,
      this.game.sky.getSunColor(),
      hemi.color,
      hemi.groundColor,
      hemi.intensity,
      sunStrength,
    );
    this.game.groundCover?.update(realTime);
    // cloud shadows: dim the sun according to cloud density near the sun
    const cs = cloudDensity(this.game.sky.sunDir.x * 900 + realTime * 3, this.game.sky.sunDir.z * 900) * 0.22;
    this.game.terrain.setCloudShadow(1 - cs);
    this.game.particles.update(d);
    this.game.debris.update(d);
    this.game.markers.update(d);
    const focus = this.game.camera.getTarget();
    this.game.trees.update(d, focus);
    this.game.quarries?.update(focus);
    this.game.pacae?.update(focus, realTime);
    for (const mgr of Object.values(this.game.reeds)) mgr.update(focus, realTime);
    for (const crew of this.game.siteCrews) crew.update(d, focus, this.game.camera.camera.position);
    for (const dressing of this.game.settlementDressing) dressing.update(focus);
    this.game.wildlife.update(d, (x, z) => this.game.isExploredAt(x, z));
    this.updateSilhouettes(d);

    // a blocking menu/modal suppresses camera panning (edge/keyboard/drag)
    this.game.camera.setUiCaptured(this.game.hud.hasBlockingOverlay());
    // edge scrolling is off while the pointer is over a HUD panel or control
    this.game.camera.setPointerOverUi(this.game.isPointerOverUi());
    this.game.camera.update(d, realTime);
    this.game.aylluSite?.updateLod(this.game.camera.getZoom());
    // Fit the shadow frustum and the terrain LOD to where the camera is this frame, not the last one.
    this.frameShadows();
    this.game.terrain.updateLod(this.game.camera.camera.position);
    this.game.groundCover?.cull(this.game.camera.camera);
    this.game.props.cull(this.game.camera.camera);
    this.updateSiteWork(d);
    this.game.caralCity?.update(this.game.camera.camera.position);
    this.game.chavinCity?.update(this.game.camera.camera.position);
    this.game.cuscoCity?.update(this.game.camera.camera.position);
    this.game.colonialCity?.update(this.game.camera.camera.position);
    this.game.republicCity?.update(this.game.camera.camera.position);
    this.game.independenceCity?.update(this.game.camera.camera.position);
    this.game.mocheCity?.update(this.game.camera.camera.position);
    this.game.wariCity?.update(this.game.camera.camera.position);
    this.game.tambotocoCity?.update(this.game.camera.camera.position);
  }

  /** The enemy a man on foot fights hand to hand, when that one is on foot too. */
  private duelOf(u: Unit): Unit | null {
    if (u.targetEntityId === null || u.stats.range > 0 || unitClassFor(u.kind) !== 'infantry') return null;
    const foe = this.game.units.get(u.targetEntityId);
    return foe && !foe.dead && foe.owner !== u.owner && unitClassFor(foe.kind) === 'infantry' ? foe : null;
  }

  /** Bring everything drawn up to the state the step left: unit views, crowds, projectiles, fog, labels, HUD. */
  private syncViews(d: number, t: number, realTime: number): void {
    this.game.updateCityLife(d);
    const eye = this.game.camera.camera;
    eye.updateMatrixWorld();
    this.viewFrustum.setFromProjectionMatrix(
      this.viewProjection.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse),
    );
    // A script that stops the clock and moves the camera by hand expects every figure posed.
    const cull = this.game.loop.isRunning;
    for (const u of this.game.units.values()) {
      if (u.dead) continue;
      // show a health bar for selected or damaged units (all owners): makes fights
      // and wounded enemies readable without hovering
      u.view?.showHealthBar(u.selected || u.hp < u.maxHp, playerColor(this.game.players[u.owner].colorHex));
      this.figureBounds.center.set(u.pos.x, u.pos.y + 1, u.pos.z);
      u.unitView?.setDuel(this.duelOf(u));
      u.unitView?.sync(d, t, !cull || this.viewFrustum.intersectsSphere(this.figureBounds));
      u.unitView?.updateLod(eye.position);
      u.view?.faceHealthBar(eye.quaternion);
    }
    for (const n of this.game.resourceNodes.values()) {
      if (n.dead) continue;
      n.update(realTime, eye.position);
    }
    for (const [id, view] of this.game.projectileViews) {
      view.sync(d, (at) => this.inSight(at.x, at.z));
      if (view.dead) this.game.projectileViews.delete(id);
    }
    updateProjectilePools(d);

    this.updateFow(d);
    this.game.mapLabels?.update(this.game.camera, this.game.fow, this.game.settings.fogOfWar);
    this.game.characterLabels?.sync(
      this.game.units.values(),
      this.game.camera,
      this.game.fow,
      this.game.settings.fogOfWar,
    );
    this.game.heroMarkers?.sync(this.game.units.values());
    // The mission card and the opening flight own the screen: plates and banners over the text are noise.
    const cinematic = this.game.isCinematicActive();
    this.game.characterLabels?.setVisible(!cinematic);
    if (cinematic && this.game.heroMarkers) this.game.heroMarkers.group.visible = false;
    this.game.memoryStones?.update(t);
    this.game.missionMarkers?.update(d, (id) => this.game.mission?.getObjectiveState(id), {
      bearer: (tag) => [...this.game.units.values()].find((u) => u.tag === tag && !u.dead)?.pos,
      seen: (at) => !this.game.settings.fogOfWar || this.game.fow.isVisible(at.x, at.z),
      pouches: this.game.mission?.ammunition?.pouches,
      progress: (id) => {
        const p = this.game.mission?.getObjectiveProgress(id);
        return p && p.target > 0 ? p.current / p.target : 0;
      },
    });
    this.applyLod();

    // Alert of attack on the player base
    this.game.alertTimer -= d;
    if (this.game.alertTimer <= 0) {
      this.game.alertTimer = 3;
      this.checkBaseThreat();
    }

    this.game.hud.update(d, realTime);
  }

  cleanupDead(dt: number): void {
    for (const [id, u] of this.game.units) {
      if (u.dead) {
        if (u.view) this.spawnDeathFx(u.view, 'unit', u.radius, () => detachUnit(u), u.rig);
        this.game.units.delete(id);
      }
    }
    let lostFarm = false;
    for (const [id, b] of this.game.buildings) {
      if (b.dead) {
        if (b.isFarm) lostFarm = true;
        const h = this.game.obstacleHandles.get(b.id);
        if (h) {
          if (h.gate) this.game.pathfinder.removeGate(h as { x: number; z: number; radius: number; owners: number[] });
          else this.game.pathfinder.removeObstacle(h);
          this.game.obstacleHandles.delete(b.id);
        }
        if (b.view) this.spawnDeathFx(b.view, 'building', b.radius, () => detachBuilding(b));
        this.game.terrain.clearWear(b.pos.x, b.pos.z, b.radius * 1.6);
        this.game.terrain.trodden?.set(`b${b.id}`, []);
        this.game.buildings.delete(id);
      }
    }
    // A lost field frees its share of the canal for the ones still standing.
    if (lostFarm) this.game.refreshCanalWater();
    for (const [id, n] of this.game.resourceNodes) {
      if (n.dead) {
        const h = this.game.obstacleHandles.get(n.id);
        if (h) {
          this.game.pathfinder.removeObstacle(h);
          this.game.obstacleHandles.delete(n.id);
        }
        this.game.resourceNodes.delete(id);
      }
    }
    this.updateDeathFx(dt);
  }

  /** Register a topple/collapse animation for a just-removed entity's model. */
  spawnDeathFx(
    view: EntityView,
    kind: 'unit' | 'building',
    radius: number,
    cleanup: () => void,
    rig?: RigInstance | null,
  ): void {
    const building = kind === 'building';
    if (building && this.inSight(view.group.position.x, view.group.position.z)) {
      this.game.debris.spawn(
        view.group.position.x,
        view.group.position.y + 0.6,
        view.group.position.z,
        14,
        radius,
        view.group.position.y,
      );
    }
    this.game.deathFx.push({
      view,
      t: 0,
      dur: building ? 1.1 : 0.6,
      topple: building ? 0.12 : rig?.hasDeathClip() ? Math.PI * 0.25 : Math.PI * 0.5,
      sink: building ? radius * 0.55 : 0.06,
      baseY: view.group.position.y,
      radius,
      building,
      emitTimer: 0,
      rig: rig ?? undefined,
      corpseDur: building ? undefined : 30,
      cleanup,
    });
  }

  updateDeathFx(dt: number): void {
    if (!this.game.deathFx.length) return;
    const alive: DeathFx[] = [];
    for (const fx of this.game.deathFx) {
      fx.rig?.update(dt);
      fx.t += dt;
      const k = Math.min(1, fx.t / fx.dur);
      const e = k * k; // ease-in: the fall accelerates
      fx.view.group.rotation.x = fx.topple * e;
      fx.view.group.position.y = fx.baseY - fx.sink * e;
      if (fx.building) {
        const s = 1 - 0.18 * e;
        fx.view.group.scale.set(s, Math.max(0.12, 1 - e), s);
      }
      if (fx.building && k < 1) {
        fx.emitTimer -= dt;
        if (fx.emitTimer <= 0) {
          fx.emitTimer = 0.12;
          const px = fx.view.group.position.x;
          const pz = fx.view.group.position.z;
          this.sightedParticles.emit({
            x: px,
            y: fx.baseY + 1,
            z: pz,
            count: 2,
            color: 0x8a7a66,
            kind: 'dust',
            speed: 1.0,
            life: 1.4,
            size: 2.6,
            spread: Math.max(1, fx.radius),
            gravity: 0.5,
          });
          this.sightedParticles.emit({
            x: px,
            y: fx.baseY + 0.8,
            z: pz,
            count: 2,
            color: 0xff7a20,
            kind: 'fire',
            speed: 1.1,
            life: 0.7,
            size: 2.4,
            spread: Math.max(0.6, fx.radius * 0.7),
          });
        }
      }
      if (fx.t >= (fx.corpseDur ?? fx.dur)) {
        fx.cleanup();
      } else {
        alive.push(fx);
      }
    }
    this.game.deathFx = alive;
  }

  checkBaseThreat(): void {
    const center = [...this.game.buildings.values()].find(
      (b) => b.owner === 0 && b.kind === BuildingKind.CENTER && !b.dead,
    );
    if (!center) {
      this.game.alerted = false;
      return;
    }
    let threat = false;
    for (const u of this.game.units.values()) {
      if (u.owner === 0 || u.dead) continue;
      if (this.game.players[u.owner]?.team === this.game.players[0]?.team) continue;
      if (distance2D(u.pos.x, u.pos.z, center.pos.x, center.pos.z) < 22) {
        threat = true;
        break;
      }
    }
    if (threat && !this.game.alerted) {
      this.game.alerted = true;
      this.game.audio.alarm();
      bus.emit('alert', {
        icon: '🚨',
        text: '¡Tu base está bajo ataque!',
        x: center.pos.x,
        z: center.pos.z,
        warn: true,
      });
      this.game.camera.focusOn(center.pos.x, center.pos.z);
    } else if (!threat && this.game.alerted) {
      this.game.alerted = false;
    }
  }

  // --- render ---

  render(): void {
    // Under the briefing or a menu the canvas is hidden: drawing it cost an integrated GPU the whole frame
    // (Caral's briefing held 50 FPS of nothing on an Intel UHD 770). The canvas keeps the last frame drawn.
    if (this.game.hud?.isWorldCovered()) return;
    if (!this.game.loop.isRunning) for (const u of this.game.units.values()) u.unitView?.wake();
    if ((window as any).__directRender) {
      this.game.renderer.render(this.game.scene, this.game.camera.camera);
    } else {
      // The reflection and the main pass draw the same instant: walk the scene's matrices once for both.
      const { scene } = this.game;
      updateDrawnMatrices(scene);
      scene.matrixWorldAutoUpdate = false;
      this.renderWaterRefraction();
      this.game.postfx.render(0.016);
      scene.matrixWorldAutoUpdate = true;
    }
    // The HTML names follow the camera of the frame just drawn (capture scripts move it by hand).
    this.game.worldLabels?.project(this.game.camera.camera);
  }

  /**
   * While the briefing stops the match, and as the models arrive, get their shaders ready (`PostFX.prepareShaders`):
   * all of them used to be built in the match's first frame.
   */
  prepareShaders(): void {
    window.setTimeout(() => {
      if (this.game.loop.isRunning || !this.game.hud?.isWorldCovered()) return;
      this.game.postfx?.prepareShaders(this.game.scene, this.game.camera.camera);
      this.prepareShaders();
    }, SHADER_PREPARE_MS);
  }

  /**
   * Screen-space refraction source: render the scene with the water hidden into
   * the water's target, so its shader can sample the (distorted) seabed. Only
   * when the cinematic effects are on — it costs an extra scene pass.
   *
   * The pass is the most expensive thing in a late-view frame (~9 ms of 36 on the reference iGPU) and
   * the surface it feeds is a rippling, screen-distorted reflection, so it is re-drawn every second
   * frame instead of every frame: the reflection is one frame behind, which the water shader's own
   * distortion hides completely, and the frame gets the pass back.
   */
  renderWaterRefraction(): void {
    // extra full-scene pass: off in classic mode and once the preset drops to low
    if (!this.syncWaterRefraction()) return;
    // Natural light: a view with no water in it has nothing to bend. The first wet frame draws at once.
    if (isNaturalLook() && !this.waterInView()) {
      this.refractionFrame = 0;
      return;
    }
    // Frames 1, 3, 5…: the first frame primes the target, the rest reuse the previous reflection. Under natural
    // light every third, which leaves room for the contact shade.
    this.refractionFrame += 1;
    if (this.refractionFrame % (isNaturalLook() ? 3 : 2) !== 1) return;
    const prev = this.game.renderer.getRenderTarget();
    // Natural light: the surface only bends the bed under it, so the pass draws the ground alone instead of the
    // whole city again. That pays for the contact shade.
    // Until the first shadow map exists the pass stays whole, or the ground would sample a missing one.
    const groundOnly = isNaturalLook() && this.game.sky.getSunLight().shadow.map !== null;
    const hidden = groundOnly ? this.hideAllButGround() : [];
    const shadowMap = this.game.renderer.shadowMap;
    const shadowsDue = shadowMap.needsUpdate;
    // With the casters hidden this pass would draw an empty shadow map: the main pass draws the frame's.
    if (groundOnly) shadowMap.needsUpdate = false;
    this.game.water.mesh.visible = false;
    this.game.renderer.setRenderTarget(this.game.water.refractionRT);
    this.game.renderer.render(this.game.scene, this.game.camera.camera);
    this.game.renderer.setRenderTarget(prev);
    this.game.water.mesh.visible = true;
    for (const object of hidden) object.visible = true;
    if (groundOnly) shadowMap.needsUpdate = shadowsDue;
  }

  /** Whether the view shows any water: the seen ground, sampled on a grid finer than a river is wide. */
  private waterInView(): boolean {
    const { terrain, camera, settings } = this.game;
    const target = camera.getTarget();
    const [a, b, c, d] = viewFootprint(camera.camera, terrain.getHeight(target.x, target.z));
    const level = terrain.waterLevel + waterLevelOffset(this.game.environment) + WATER_VIEW_MARGIN;
    for (let i = 0; i <= WATER_VIEW_STEPS; i++) {
      const v = i / WATER_VIEW_STEPS;
      for (let j = 0; j <= WATER_VIEW_STEPS; j++) {
        const u = j / WATER_VIEW_STEPS;
        const x = (a.x * (1 - u) + b.x * u) * (1 - v) + (d.x * (1 - u) + c.x * u) * v;
        const z = (a.z * (1 - u) + b.z * u) * (1 - v) + (d.z * (1 - u) + c.z * u) * v;
        // The sea goes on past the edge of the map.
        if (x < 0 || z < 0 || x > settings.mapSize || z > settings.mapSize) return true;
        if (terrain.getHeight(x, z) < level) return true;
      }
    }
    return false;
  }

  /** Hide every top-level object but the terrain and the lights; returns what it hid. */
  private hideAllButGround(): THREE.Object3D[] {
    const hidden: THREE.Object3D[] = [];
    for (const object of this.game.scene.children) {
      if (!object.visible || object === this.game.terrain.group || (object as THREE.Light).isLight) continue;
      object.visible = false;
      hidden.push(object);
    }
    return hidden;
  }

  /** Apply the refraction gate to the water material; returns whether it is on. */
  syncWaterRefraction(): boolean {
    const on = this.game.shouldRenderWaterRefraction();
    // While the pass is off the target goes stale: restart the cadence so the first frame back redraws it.
    if (!on) this.refractionFrame = 0;
    this.game.water.setRefraction(on);
    return on;
  }

  /** The applied preset's render scale on this screen (`presetPixelRatio`). */
  defaultPixelRatio(): number {
    return presetPixelRatio(this.game.qualityGovernor.applied, window.devicePixelRatio);
  }

  onResize(): void {
    const ratio = this.game.pixelRatioOverride ?? this.defaultPixelRatio();
    this.game.renderer.setPixelRatio(ratio);
    this.game.camera.resize(window.innerWidth, window.innerHeight);
    this.game.postfx.setSize(window.innerWidth, window.innerHeight, ratio);
    this.game.renderer.setSize(window.innerWidth, window.innerHeight);
    this.syncWaterRefractionSize();
  }

  syncWaterRefractionSize(): void {
    if (!this.game.water) return;
    // `setSize` discards the target: redraw it on the next frame instead of reusing a blank one.
    this.refractionFrame = 0;
    const db = this.game.renderer.getDrawingBufferSize(new THREE.Vector2());
    this.game.water.setSize(db.x, db.y);
  }

  setQuality(q: GameSettings['quality']): void {
    this.game.settings.quality = q;
    this.game.qualityGovernor.setUserQuality(q);
  }

  /** Apply a preset to the renderer without touching the saved settings (governor). */
  applyQualityPreset(q: GameSettings['quality']): void {
    this.game.postfx.setQuality(q);
    // Medium keeps the full resolution and the bloom but takes low's terrain and water shaders: before, it only
    // softened the bloom and the shadow map and cost the same as high (27 ms against 27 on the Caral opening,
    // Intel UHD 770), so a governor step from high to medium bought nothing.
    this.game.terrain?.setLowDetail(q !== 'high');
    this.game.water?.setLowDetail(q !== 'high');
    this.game.sky?.setShadowMapSize(SHADOW_MAP_SIZE[q]);
    // A new map size disposes the map; if the game is paused nothing else will re-flag the pass and the
    // world would render unshadowed until it resumes.
    if (this.game.renderer) this.game.renderer.shadowMap.needsUpdate = true;
    // Ground cover stays on at every preset: it costs about 5% of a frame on an integrated GPU, and without
    // it the valleys read bare. Only the software renderer drops it.
    this.game.groundCover?.setEnabled(!this.game.usesSoftwareRenderer);
    this.game.groundCover?.setLowDetail(q === 'low');
    // The governor can apply a preset before the world (and its trees) exists.
    if (this.game.trees) this.game.trees.kitLod0Radius = this.game.kitLod0RadiusFor(q);
    // The preset's render scale (`defaultPixelRatio`), unless something overrides it.
    if (!this.game.headless && this.game.renderer && this.game.camera && this.game.pixelRatioOverride === null) {
      if (this.game.renderer.getPixelRatio() !== this.defaultPixelRatio()) this.onResize();
    }
  }

  /** Force a render scale (`null` restores the default) and apply it immediately. */
  setPixelRatioOverride(ratio: number | null): void {
    this.game.pixelRatioOverride = ratio;
    this.game.onResize();
  }

  /** The quality preset the adaptive governor currently applies (debug overlay). */
  getAppliedQuality(): GameSettings['quality'] {
    return this.game.qualityGovernor.applied;
  }

  /** Whether the water refraction pass runs this frame. */
  shouldRenderWaterRefraction(): boolean {
    // `__noWaterRefraction` isolates the water pass for the scene bench (#447); `__directRender` skips it too.
    if ((window as unknown as { __noWaterRefraction?: boolean }).__noWaterRefraction) return false;
    // High only: the pass re-draws the whole scene (about 9 ms of a 36 ms late view on an integrated GPU, even every
    // second frame), and it is what kept medium at high's cost.
    return this.game.postfx.cinematicEnabled && this.getAppliedQuality() === 'high';
  }

  /**
   * Apply the region's atmosphere (`HistoricalMapProfile.atmosphere`): the sky
   * tint/haze/sun-warmth plus the terrain/water aerial perspective. `scene.fog`
   * stays null; the effect is distance-bounded and buildings are not dimmed.
   */
  resetGame(): void {
    try {
      localStorage.setItem('peru-settings', JSON.stringify(this.game.settings));
    } catch {
      /* noop */
    }
    // A fresh match must not inherit menu/load/replay state from the previous screen.
    const url = new URL(location.href);
    url.searchParams.set('play', '1');
    url.searchParams.delete('menu');
    url.searchParams.delete('load');
    url.searchParams.delete('replay');
    if (this.game.settings.missionId) url.searchParams.set('mission', this.game.settings.missionId);
    else url.searchParams.delete('mission');
    location.href = url.toString();
  }

  /** Serialize the current match into the single save slot. Returns false if unavailable or the match is over. */
  saveMatch(): boolean {
    if (this.game.gameEnded) return false;
    return saveToStorage(serializeGame(this.game));
  }

  /** Reload the page into the saved match. */
  loadMatch(): void {
    const url = new URL(location.href);
    url.searchParams.set('load', '1');
    url.searchParams.delete('mission');
    url.searchParams.delete('menu');
    location.href = url.toString();
  }

  /** Reload the page into a recorded replay. */
  loadReplayMatch(): void {
    const url = new URL(location.href);
    url.searchParams.set('replay', '1');
    url.searchParams.delete('load');
    url.searchParams.delete('mission');
    url.searchParams.delete('menu');
    location.href = url.toString();
  }

  /**
   * Apply a player command, recording it for the replay when enabled. This is the
   * single entry point for player intent, so a replay only has to feed the same
   * commands back at the same steps.
   */
}
