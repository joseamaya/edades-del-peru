import type { Game } from './Game';
import { MAX_WALKABLE_SLOPE } from '../game/Pathfinding';
import { Unit } from '../entities/Unit';
import { Building } from '../entities/Building';
import { ResourceNode } from '../entities/ResourceNode';
import { BuildingKind, UnitKind, OrderKind } from '../core/types';
import { distance2D } from '../util/math';
import {
  placeStartBuildings,
  placeStartResources,
  placeStartingUnits,
  planStartingUnitSpots,
} from '../sim/WorldBuilder';
import type { SettlementPlan } from '../model/defs/settlementPlan';
import { dressingProfileFor } from '../model/defs/settlementDressing';
import type { BuildContext } from '../model/ProceduralModel';

/**
 * Bare ground (m) kept between an enlarged seat's middle and the trunks round it: the
 * dwellings end at 12 m, a crown spreads 5 m and leans over the houses seen from the camera.
 */
const SEAT_GROVE_CLEAR = 20;
/** Metres a tree moved out by an enlarged seat keeps from the walls the authored site draws. */
const GROVE_SITE_MARGIN = 2.5;

/** Opening base, starting units, resources and initial worker assignment. */
export class StartBaseBuilder {
  constructor(private readonly game: Game) {}

  spawnStartBase(player: number, x: number, z: number): void {
    const ctx = this.game.makeBuildContext(player);
    // A party on the move (Tambotoco, Tarapacá) starts with nothing built: no centre, no dwellings, no plots.
    const hasBase = this.game.startBaseFor(player);
    // center and starting dwellings, laid out by the terrain-aware planner
    const plan = this.game.settlementPlanFor(player, x, z);
    if (hasBase) this.placeBase(player, plan);
    this.spawnStartUnits(player, x, z, ctx);
  }

  private placeBase(player: number, plan: SettlementPlan): void {
    placeStartBuildings({
      plan,
      createBuilding: (kind, bx, bz) => {
        const b = new Building(kind, player, this.game.players[player].era, this.game.buildingScale(kind, player));
        b.pos.set(bx, this.game.terrain.getHeight(bx, bz), bz);
        this.game.attachBuilding(b);
        b.beginConstruction();
        b.addBuildProgress(9999);
        this.game.addBuilding(b);
        this.game.registerObstacle(b);
      },
    });
    // No base draws decal plots (see addSettlementOverlay): the player's chacras are the only fields.
    // A seat on an open plaza (Yahuar Pampa's Huacaypata) keeps the ground round it clear: no props either.
    const openPlaza = player === 0 && this.game.missionDef?.openPlaza === true;
    this.game.world.addSettlementOverlay(plan);
    // Every documented culture with its own household or camp set dresses its base; the rest keep no props.
    // The mission is created after the opening bases spawn, so read `missionDef` (the def is already known).
    const state = this.game.players[player];
    const profile = dressingProfileFor(state.civ, this.game.missionDef?.id);
    this.game.dressingProfiles[player] = profile;
    if (profile && !openPlaza) this.game.world.addSettlementDressing(plan, player, profile);
  }

  private spawnStartUnits(player: number, x: number, z: number, ctx: BuildContext): void {
    const hasBase = this.game.startBaseFor(player);
    const openingUnits = this.game.openingUnitsFor(player);
    // Nearby resources to start. A pure battle (Tarapacá) has neither a base nor an opening crew, so it
    // also skips the opening resource ring.
    if (hasBase || openingUnits) {
      this.spawnStartResources(player, x, z);
      // Taken out once made, not skipped: every later unit keeps its number, and with it its place in the army.
      this.game.dropLeftOutNodes();
    }
    // After the opening nodes: the valley groves keep clear of every existing resource.
    if (player === 0 && this.game.siteDef?.environs?.valley === 'caral') this.game.world.addCaralValley(x, z);
    if (openingUnits) {
      // The Caral opening deploys outside the civic core, on the camera-facing
      // side where the frame reads. Other matches and AI seats keep their ring.
      const startingSpots =
        player === 0 && this.game.siteDef?.environs?.opening === 'caral' ? this.startingUnitSpots(x, z) : undefined;
      placeStartingUnits({
        player,
        x,
        z,
        seed: this.game.settings.mapSeed,
        spots: startingSpots,
        mainComponentSpot: (sx, sz) => this.game.mainComponentSpot(sx, sz),
        createUnit: (kind, sx, sz) => {
          const unit = new Unit(
            kind === 'worker' ? UnitKind.WORKER : UnitKind.SCOUT,
            player,
            this.game.players[player].era,
            ctx,
          );
          unit.pos.set(sx, this.game.terrain.getHeight(sx, sz), sz);
          unit.setContext(this.game.unitContext);
          this.game.applyPlayerBonuses(unit, this.game.players[player]);
          this.game.attachUnit(unit);
          this.game.units.set(unit.id, unit);
          this.game.players[player].populationUsed += unit.stats.population;
        },
      });
    }
    // auto-gathering
    // AI seats start gathering immediately; the human player keeps control of
    // the opening workers so they stay selectable at the base. AI-vs-AI seats
    // get their orders from the AI controller on its first update.
    if (this.game.players[player]?.isAI) this.assignInitialWorkers(player, x, z);
  }

  /**
   * Free deployment spots around a new base, away from every building and
   * resource. The first four sit on the camera-facing arc; the fifth is the scout.
   */
  startingUnitSpots(x: number, z: number): { x: number; z: number }[] {
    return planStartingUnitSpots({
      x,
      z,
      isClear: (px, pz, used) => this.startingUnitSpotClear(px, pz, used),
      fallback: (bx, bz, used) => this.startingUnitFallback(bx, bz, used),
    });
  }

  startingUnitFallback(x: number, z: number, used: { x: number; z: number }[]): { x: number; z: number } {
    const fallback = this.game.findFreeSpot(x, z, 2) ?? this.game.findLandNear(x, z, 24);
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const radius = 2 + i * 0.8;
      const px = fallback.x + Math.cos(angle) * radius;
      const pz = fallback.z + Math.sin(angle) * radius;
      if (this.startingUnitSpotClear(px, pz, used)) return { x: px, z: pz };
    }
    return fallback;
  }

  startingUnitSpotClear(x: number, z: number, used: { x: number; z: number }[]): boolean {
    if (this.game.terrain.isWater(x, z) || this.game.terrain.isBeach(x, z)) return false;
    if (this.game.terrain.getSlope(x, z) > MAX_WALKABLE_SLOPE) return false;
    for (const b of this.game.buildings.values()) {
      if (b.dead) continue;
      if (distance2D(x, z, b.pos.x, b.pos.z) < b.radius + 0.9) return false;
    }
    for (const n of this.game.resourceNodes.values()) {
      if (n.dead) continue;
      if (distance2D(x, z, n.pos.x, n.pos.z) < Math.max(n.radius, n.navRadius) + 0.6) return false;
    }
    return used.every((p) => distance2D(x, z, p.x, p.z) >= 1.1);
  }

  spawnStartResources(player: number, x: number, z: number): void {
    const seat = this.game.buildingScale(BuildingKind.CENTER, player);
    placeStartResources({
      player,
      x,
      z,
      seed: this.game.settings.mapSeed,
      caralOpening: this.game.siteDef?.environs?.opening === 'caral',
      setpieceLower: this.game.setpiecePlan?.lower,
      noBerry: this.game.mapProfile.resources.berry === 0,
      noMine: this.game.mapProfile.resources.mine === 0 || this.game.mapProfile.resources.noMines === true,
      noWell: this.game.mapProfile.resources.well === 0,
      groveClear: seat > 1 ? SEAT_GROVE_CLEAR : undefined,
      groveBlocked: (nx, nz) => this.game.nearSiteWall(nx, nz, GROVE_SITE_MARGIN),
      isReserved: (nx, nz) => this.game.isReserved(nx, nz, false) || this.game.inPlantedTerrace(nx, nz),
      isWalkable: (nx, nz) => this.game.pathfinder.isWalkable(nx, nz),
      existing: () => this.game.resourceNodes.values(),
      add: (kind, amount, nx, nz) => {
        const node = new ResourceNode(kind, nx, nz, amount);
        node.pos.y = this.game.terrain.getHeight(nx, nz);
        this.game.attachResourceNode(
          node,
          this.game.mapProfile.baseMapType,
          this.game.trees,
          this.game.mapProfile.vegetation.variants,
        );
        this.game.resourceNodes.set(node.id, node);
        this.game.registerResourceObstacle(node.id, nx, nz, kind);
      },
    });
  }

  assignInitialWorkers(player: number, x: number, z: number): void {
    const workers = [...this.game.units.values()].filter((u) => u.owner === player && u.kind === UnitKind.WORKER);
    const berries = [...this.game.resourceNodes.values()].filter((n) => n.resource === 'food' && n.kind === 'berry');
    // A map without food shrubs sends the food worker to the hunt instead.
    const foods = berries.length
      ? berries
      : [...this.game.resourceNodes.values()].filter((n) => n.resource === 'food' && n.kind === 'hunt');
    const woods = [...this.game.resourceNodes.values()].filter((n) => n.resource === 'wood');
    const steels = [...this.game.resourceNodes.values()].filter((n) => n.resource === 'silver');
    const stones = [...this.game.resourceNodes.values()].filter((n) => n.resource === 'stone');
    const nearest = (list: ResourceNode[], px: number, pz: number) =>
      list.reduce(
        (best, n) =>
          best ? (distance2D(px, pz, n.pos.x, n.pos.z) < distance2D(px, pz, best.pos.x, best.pos.z) ? n : best) : n,
        null as ResourceNode | null,
      );
    const foodNode = nearest(foods, x, z);
    const woodNode = nearest(woods, x, z);
    const mineralNode = nearest(steels.length ? steels : stones, x, z);
    const plan = [foodNode, woodNode, woodNode, mineralNode];
    workers.forEach((w, i) => {
      const node = plan[i] ?? foodNode;
      if (node) {
        w.issueOrder({ kind: OrderKind.GATHER, entityId: node.id });
      }
    });
  }
}
