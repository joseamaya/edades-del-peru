import type { Game } from './Game';
import type { MissionDecor } from '../campaign/types';
import * as THREE from 'three';
import { isNaturalLook, sceneHaze } from '../rendering/naturalLook';
import { applyGeneratedPbr } from '../rendering/Biomes';
import type { TerrainData } from '../sim/TerrainData';
import { CulturalLandscape } from '../rendering/CulturalLandscape';
import { SacredCity } from '../rendering/SacredCity';
import { applyFowToObject } from '../rendering/FowMaterial';
import { ResourceNode } from '../entities/ResourceNode';
import { FISHERS_PER_GROUND, HARVEST_STAND_RANGE } from '../entities/Unit';
import { disposeStaticGltf } from '../rendering/StaticModel';
import { loadSceneryModel } from '../rendering/sceneryModels';
import { loadSiteModel } from '../rendering/siteModels';
import { mergeStaticByMaterial } from '../rendering/mergeStatic';
import { ArchitectureCity, CaralCity, type StandingPiece } from '../rendering/architectureKit';
import { boxStroke, pieceStrokes, trackStrokes } from '../rendering/TroddenGround';
import { ESPLANADES } from '../model/defs/esplanades';
import type { ArchitectureKitId, ArchPlacement } from '../model/defs/architectureKit';
import { AylluSite } from '../rendering/AylluSite';
import { KILLKE_KIT, TAMBOTOCO_KIT_LAYOUT, TAMBOTOCO_PHASE_PLAN } from '../model/defs/tambotocoCity';
import { AYLLU_HERD } from '../model/defs/aylluHerd';
import { ColonialLife } from '../rendering/ColonialLife';
import { COLONIAL_LAYOUTS } from '../model/defs/colonialLayout';
import {
  ASPERO_LAYOUT,
  CARAL_CAMP_ROUTE,
  CARAL_CAMP_STATIONS,
  CARAL_FAIR_TENTS,
  CARAL_KIT_BLOCKERS,
  PUEBLO_NUEVO_CREW,
  AMPHITHEATRE_CREW,
  BEAD_WORKSHOP_CREW,
  SUPE_HAMLETS,
  CARAL_CITY_LAYOUT,
} from '../model/defs/caralCity';
import { CHAVIN_CITY_LAYOUT, CHAVIN_CREWS, CHAVIN_PHASE_PLAN } from '../model/defs/chavinCity';
import { CUSCO_1536_CREWS, CUSCO_1536_LAYOUT, CUSCO_1536_PHASE_PLAN } from '../model/defs/cusco1536Works';
import {
  TUPAC_CREWS,
  TUPAC_INDEPENDENCE_LAYOUT,
  TUPAC_PHASE_PLAN,
  TUPAC_REPUBLIC_LAYOUT,
  TUPAC_WORKS_LAYOUT,
} from '../model/defs/tupacWorks';
import { TUPAC_PILPINTO } from '../model/defs/tupacValley';
import {
  JUNTA_CREWS,
  JUNTA_CUSCO_WORKS_LAYOUT,
  JUNTA_INDEPENDENCE_LAYOUT,
  JUNTA_PHASE_PLAN,
  JUNTA_REPUBLIC_LAYOUT,
} from '../model/defs/juntaWorks';
import {
  LIMA_1821_CREWS,
  LIMA_1821_CUSCO_WORKS_LAYOUT,
  LIMA_1821_INDEPENDENCE_WORKS_LAYOUT,
  LIMA_1821_REPUBLIC_WORKS_LAYOUT,
} from '../model/defs/lima1821Works';
import { VILCABAMBA_CREWS, VILCABAMBA_PHASE_PLAN, VILCABAMBA_WORKS_LAYOUT } from '../model/defs/vilcabambaWorks';
import {
  QUIPAIPAN_BRIDGE,
  QUIPAIPAN_BRIDGE_WIDTH,
  QUIPAIPAN_CREWS,
  QUIPAIPAN_LAYOUT,
  QUIPAIPAN_PHASE_PLAN,
} from '../model/defs/quipaipanCamp';
import { logBridge } from '../rendering/logBridge';
import {
  COLONIAL_CITY_PHASE,
  COLONIAL_PHASE_PLAN,
  COLONIAL_WORKS_PHASE,
  colonialLayoutAt,
} from '../model/defs/colonialCity';
import { REPUBLIC_LAYOUTS, REPUBLIC_PHASE_PLAN } from '../model/defs/republicCity';
import { citySkirtPlacements, hasCitySkirt, insideCitySkirt } from '../model/defs/cityFabric';
import { INDEPENDENCE_LAYOUTS, INDEPENDENCE_PHASE_PLAN } from '../model/defs/independenceCity';
import {
  AYACUCHO_CREWS,
  AYACUCHO_CUSCO_WORKS_LAYOUT,
  AYACUCHO_INDEPENDENCE_WORKS_LAYOUT,
} from '../model/defs/ayacuchoWorks';
import {
  REAL_FELIPE_CREWS,
  REAL_FELIPE_CUSCO_WORKS_LAYOUT,
  REAL_FELIPE_INDEPENDENCE_WORKS_LAYOUT,
  REAL_FELIPE_REPUBLIC_WORKS_LAYOUT,
} from '../model/defs/realFelipeWorks';
import {
  TARAPACA_CREWS,
  TARAPACA_CUSCO_WORKS_LAYOUT,
  TARAPACA_INDEPENDENCE_WORKS_LAYOUT,
} from '../model/defs/tarapacaWorks';
import {
  MIRAFLORES_CREWS,
  MIRAFLORES_CUSCO_WORKS_LAYOUT,
  MIRAFLORES_INDEPENDENCE_WORKS_LAYOUT,
  MIRAFLORES_REPUBLIC_WORKS_LAYOUT,
} from '../model/defs/mirafloresWorks';
import { BRENA_CREWS, BRENA_CUSCO_WORKS_LAYOUT, BRENA_INDEPENDENCE_WORKS_LAYOUT } from '../model/defs/brenaWorks';
import {
  ARICA_CREWS,
  ARICA_CUSCO_WORKS_LAYOUT,
  ARICA_INDEPENDENCE_WORKS_LAYOUT,
  ARICA_REPUBLIC_WORKS_LAYOUT,
} from '../model/defs/aricaWorks';
import { MOCHE_CREWS, MOCHE_CITY_LAYOUT, MOCHE_PHASE_PLAN } from '../model/defs/mocheCity';
import { CHIMU_CITY_LAYOUT, CHIMU_CREWS, CHIMU_PHASE_PLAN } from '../model/defs/chimuCity';
import { HIGHLAND_PHASE_PLAN, WARI_CREWS, WARI_LAYOUTS, WARI_PHASE_PLAN } from '../model/defs/wariChancaCity';
import { YAHUAR_CREWS, YAHUAR_CUSCO_LAYOUT, YAHUAR_KILLKE_LAYOUT, YAHUAR_PHASE_PLAN } from '../model/defs/yahuarCusco';
import { standsIn, type SitePhasePlan } from '../model/defs/sitePhases';
import { fishingApproach, type Obstacle } from '../game/Pathfinding';
import { loadDecorModel } from '../rendering/decorModels';
import { SiteCrew, type CrewCast, type SiteCrewOptions } from '../rendering/SiteCrew';
import { HUMAN_BASE_ASSET_ID } from '../model/defs/modelAssets';
import { buildCanalGeometry, canalFlowTexture, canalFoamTexture, type CanalMeshGeometry } from '../rendering/canal';
import { MaterialTex } from '../rendering/Textures';
import { DEFAULT_CANAL_WIDTH } from '../model/defs/canal';
import { planProps, propCountFor, type PropPlacement } from '../model/defs/props';
import { planWildlife, faunaCountFor } from '../model/defs/wildlife';
import { attachFaunaKit } from '../rendering/faunaKit';
import { BuildingKind } from '../core/types';
import { getCiv } from '../model/defs/civs';
import type { MissionCanal, MissionSite } from '../campaign/types';
import type { TreeVariant } from '../model/defs/profiles';
import { archProfileFor } from '../model/defs/architecture';
import { LANDMARKS, PadSize, setpiecePadRadius } from '../model/defs/landmarks';
import { getPeriod } from '../model/defs/periods';
import { BuildContext, buildLandmarkModel } from '../model/ProceduralModel';
import type { SettlementPlan } from '../model/defs/settlementPlan';
import { type CaralCityPlan } from '../model/defs/setpieces';
import { SettlementOverlay } from '../rendering/SettlementOverlay';
import { SettlementDressing } from '../rendering/SettlementDressing';
import {
  DRESSING_SETS,
  planSettlementDressing,
  type SettlementDressingProfile,
} from '../model/defs/settlementDressing';
import { loadDressingKit } from '../rendering/propsKit';
import {
  CARAL_VALLEY_PATH_WIDTH,
  planCaralValley,
  planCaralValleyScenery,
  planCaralCoastFauna,
  planCaralValleyFauna,
  planCaralValleyProps,
  planAsperoShore,
  planCaralReedBeds,
  CARAL_REED_BED_FIBRE,
  CARAL_REED_BED_RADIUS,
  type CaralReedBed,
  type CaralValleyPlan,
  type CaralValleyQuery,
} from '../model/defs/caralValley';
import { distance2D, distanceToSegment } from '../util/math';
import { RNG, weightedPick } from '../util/rng';
import { type AuthoredSiteDef, type SiteBlocker, type SiteHeritageProxy } from '../model/defs/sites';
import { getMission } from '../campaign/defs/campaign';

const AMBIENT_PROP_SEED = 7;
/** The meshes of one authored acequia. */
interface CanalMeshes {
  bed: THREE.Mesh;
  water: THREE.Mesh;
  banks: THREE.Mesh;
  gate: THREE.Mesh;
  jambs: THREE.Mesh;
  foam: THREE.Mesh;
  crossings: THREE.Mesh[];
}
/**
 * Townspeople, pilgrims, processions and caravans draw up to this many times the figures their crew authors: the
 * people of a town, not a handful (`SiteCrew`). Work crews keep their authored size. Each rigged figure costs
 * about five draw calls, so a site whose scene bench has less room passes a smaller factor (`crowdFor`).
 */
const TOWN_CROWD = 2;
/** Width (m) of the road a town crowd walks abreast on; a work crew keeps a narrow file to its heap. */
const TOWN_LANES = 3;
const WORK_LANES = 1.2;
/** A crew's figures in a phase, multiplied for a town crowd (`factor`, `TOWN_CROWD` by default). */
const crowdFor =
  (phases: Record<string, number>, factor = TOWN_CROWD) =>
  (phase: string) =>
    Math.round((phases[phase] ?? 0) * factor);
/**
 * Room each site's scene bench leaves for the crowd (`scripts/bench_scene.mjs`, measured 2026-12-09): Chavín's
 * apogee and Huari's patio groups were already near their draw-call caps, and Yahuar Pampa's opening near its
 * triangle cap.
 */
const CROWD_WARI = 1;
const CROWD_YAHUAR = 1.6;
const CROWD_CHIMU = 1.8;
const AMBIENT_FAUNA_SEED = 13;
/** Visual-only ayllu stones: cap, minimum gap and seed salt (they reuse the `rock` instancer). */
const AYLLU_STONE_LIMIT = 24;
const AYLLU_STONE_MIN_GAP = 2.4;
const AYLLU_STONE_SEED = 271;
const FISHING_SCAN_MARGIN = 4;
/** Fishing banks keep a large reserve: the anchoveta shoals off Áspero fed the village. */
const FISHING_RESERVE = { min: 280, max: 380 } as const;
/** Procedural banks keep this far from an authored departure anchor (m). */
const DEPARTURE_FISHING_CLEARANCE = 22;
/** Authored maps keep tree clusters this far from the mission's start base. */
const GROVE_START_CLEARANCE = 72;

/** World/mission decoration and opening spawns. Transitional host while Game is decomposed. */
/** Riparian fauna roosts keep this far from trees (crown radius plus their grazing orbit). */
const FAUNA_TREE_CLEARANCE = 7;

// How close the army has to be to an authored opening point for that point to frame the settled camera.
const OPENING_HOLD_RADIUS = 20;
/**
 * Pueblo Nuevo's villagers per Caral site phase: a few from the opening (it is a separate settlement, not Caral),
 * more while Caral thrives, and most leave with the drought.
 */
const PUEBLO_NUEVO_PEOPLE: Record<string, number> = {
  terrace: 4,
  foundation: 6,
  fill: 7,
  finished: 8,
  in_use: 9,
  late: 5,
  sealed: 3,
};
/** Metres a resource keeps from a city-fabric house: the trunk and its branches stay off the wall. */
const FABRIC_SCATTER_CLEARANCE = 5;

/** Wood in each tree of Caral's riparian groves (the scattered valley trees hold 140–270). */
const CARAL_GROVE_TREE_WOOD = 180;

export class WorldViewDecor {
  /** The deterministic valley scenery is drawn once (opening base or loaded save), never twice. */
  private caralValleyDrawn = false;

  constructor(private readonly game: Game) {}

  reserveCaralValley(): void {
    if (this.game.siteDef?.environs?.valley !== 'caral' || this.game.caralValleyPlan) return;
    const base = this.game.missionLayout?.base;
    if (!base) return;
    const size = this.game.settings.mapSize;
    this.game.caralValleyBase = { x: base.x * size, z: base.z * size };
    this.game.caralValleyPlan = this.planCaralValleyAt(this.game.caralValleyBase.x, this.game.caralValleyBase.z);
  }

  applyAtmosphere(): void {
    const a = this.game.mapProfile.atmosphere;
    const o = this.game.missionAtmosphere;
    const skyTint = o?.skyTint ?? a.skyTint;
    const fogDensity = o?.fogDensity ?? a.fogDensity;
    const sunWarmth = o?.sunWarmth ?? a.sunWarmth;
    const tint = new THREE.Color(skyTint);
    this.game.terrain.setFogColor(tint);
    this.game.terrain.setFogDensity(fogDensity);
    this.game.water.setFog(skyTint, fogDensity);
    this.game.sky.setAtmosphere(skyTint, sunWarmth);
    if (isNaturalLook()) this.game.scene.fog = sceneHaze(tint, fogDensity);
  }

  addSiteHeritageProxies(parent: THREE.Group, proxies: readonly SiteHeritageProxy[]): void {
    // Pick-only volumes: the raycaster ignores material.visible, the renderer skips them (as an
    // invisible transparent double-sided box each one cost two draw calls).
    const material = new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide });
    for (const p of proxies) {
      const proxy = new THREE.Mesh(new THREE.BoxGeometry(p.w, p.h, p.d), material);
      proxy.name = p.id;
      // Stand on the terrain (the site's terrace is above the landmark group's origin).
      const ground = this.game.terrain.getHeight(p.x, p.z) - parent.position.y;
      proxy.position.set(p.x, ground + p.h / 2 + 0.02, p.z);
      proxy.userData.heritageId = p.id;
      proxy.frustumCulled = false;
      parent.add(proxy);
    }
  }

  /** Block the source's monumental volumes while leaving plazas and paths walkable. */
  addSiteObstacles(def: AuthoredSiteDef, blockers: readonly SiteBlocker[] = def.blockers): void {
    for (const blocker of blockers) this.addSiteBlocker(blocker, def.blockerPadding * 2);
  }

  /** Obstacles of buildings that only stand from a construction phase on (m1's growing city). */
  private readonly phasedBlockers: { blocker: SiteBlocker; obstacle: Obstacle; on: boolean }[] = [];

  addSiteBlocker(blocker: SiteBlocker, pad: number): void {
    const obstacle = { x: blocker.x, z: blocker.z, w: blocker.w + pad, d: blocker.d + pad };
    if (!blocker.since && !blocker.until && !blocker.build) {
      this.game.pathfinder.addObstacle(obstacle);
      return;
    }
    this.phasedBlockers.push({ blocker, obstacle, on: false });
    this.syncSitePhase(this.game.sitePhase);
  }

  /**
   * Block exactly the buildings that stand in `phase`; the ones still to be built stay walkable. Returns the
   * obstacles that just turned solid, so the units standing on them can step out.
   */
  syncSitePhase(phase: string): Obstacle[] {
    const plan = this.game.siteDef?.phases;
    const raised: Obstacle[] = [];
    for (const entry of this.phasedBlockers) {
      const stands =
        standsIn(entry.blocker.since, entry.blocker.until, phase, plan) &&
        (!entry.blocker.build || this.game.siteBuilds.has(entry.blocker.build));
      if (stands === entry.on) continue;
      if (stands) {
        this.game.pathfinder.addObstacle(entry.obstacle);
        raised.push(entry.obstacle);
      } else this.game.pathfinder.removeObstacle(entry.obstacle);
      entry.on = stands;
    }
    return raised;
  }

  /**
   * Bake the low residential/retaining walls into the navigation grid. Vertical
   * source faces that start near the floor are walls (including retaining
   * walls); roofs and plaza floors are horizontal, and the tall pyramid volumes
   * are already covered by the AABBs.
   */
  addSiteWallCollision(model: THREE.Object3D, baseY: number, def: AuthoredSiteDef): void {
    if (def.wallCollision.meshPatterns.length === 0) return;
    const corridor = def.walkableCorridor;
    const corridorFrom = corridor ? this.game.playerCenter(0) : null;
    const corridorTo = corridor ? def.anchor : null;
    const { cols, rows, cell } = this.game.pathfinder.grid;
    const mask = new Uint8Array(cols * rows);
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    const maxWallStartY = baseY + def.wallCollision.maxStartYAboveBase;
    model.updateWorldMatrix(true, true);
    model.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh || !mesh.visible || !mesh.geometry?.getAttribute('position')) return;
      if (!def.wallCollision.meshPatterns.some((pattern) => pattern.test(mesh.name))) return;
      const position = mesh.geometry.getAttribute('position');
      const index = mesh.geometry.getIndex();
      const count = index ? index.count : position.count;
      for (let i = 0; i < count; i += 3) {
        const ia = index ? index.getX(i) : i;
        const ib = index ? index.getX(i + 1) : i + 1;
        const ic = index ? index.getX(i + 2) : i + 2;
        a.fromBufferAttribute(position, ia).applyMatrix4(mesh.matrixWorld);
        b.fromBufferAttribute(position, ib).applyMatrix4(mesh.matrixWorld);
        c.fromBufferAttribute(position, ic).applyMatrix4(mesh.matrixWorld);
        const ux = b.x - a.x;
        const uy = b.y - a.y;
        const uz = b.z - a.z;
        const vx = c.x - a.x;
        const vy = c.y - a.y;
        const vz = c.z - a.z;
        const nx = uy * vz - uz * vy;
        const ny = uz * vx - ux * vz;
        const nz = ux * vy - uy * vx;
        const len = Math.hypot(nx, ny, nz);
        if (!len || Math.abs(ny) / len >= 0.35) continue;
        if (Math.min(a.y, b.y, c.y) > maxWallStartY) continue;
        const x0 = Math.max(0, Math.floor(Math.min(a.x, b.x, c.x) / cell));
        const x1 = Math.min(cols - 1, Math.floor(Math.max(a.x, b.x, c.x) / cell));
        const z0 = Math.max(0, Math.floor(Math.min(a.z, b.z, c.z) / cell));
        const z1 = Math.min(rows - 1, Math.floor(Math.max(a.z, b.z, c.z) / cell));
        for (let z = z0; z <= z1; z++) {
          for (let x = x0; x <= x1; x++) {
            if (corridor) {
              const px = (x + 0.5) * cell;
              const pz = (z + 0.5) * cell;
              if (
                corridorFrom &&
                corridorTo &&
                distanceToSegment(px, pz, corridorFrom, corridorTo) <= corridor.width / 2
              )
                continue;
            }
            mask[z * cols + x] = 1;
          }
        }
      }
    });
    this.game.pathfinder.blockCells(mask);
  }

  /**
   * Site collision for a match with no renderer. Only sites whose blockers come from their kit layout opt in
   * (`simulationCollision`): that layout is the single source of what blocks, so the headless simulation
   * must see it.
   */
  applyHeadlessSiteCollision(): void {
    const def = this.game.siteDef;
    if (!def) return;
    if (def.simulationCollision) this.addSiteObstacles(def);
    // Caral's city, camp and coastal hamlets are phased, hand-written blockers beside its heritage list;
    // the renderer adds them too. `sites.ts` cannot hold the combined array because `caralCity.ts` reads
    // the heritage constants from it (a runtime import cycle).
    if (def.id === 'caral_site') this.addSiteObstacles(def, CARAL_KIT_BLOCKERS);
  }

  /** Load the authored campaign site; monumental volumes block pathing, not the whole footprint. */
  spawnAuthoredSite(site: MissionSite): void {
    const def = this.game.siteDef;
    if (!def) {
      console.warn(`[site] missing authored definition for ${site.id}`);
      return;
    }
    const group = new THREE.Group();
    group.name = 'landmark';
    group.position.set(0, site.y ?? 0, 0);
    this.game.landmark = group;
    this.game.landmarkOwnsStatic = true;
    this.game.scene.add(group);
    if (site.focus) {
      this.game.siteFocus = {
        x: site.focus.x * this.game.settings.mapSize,
        z: site.focus.z * this.game.settings.mapSize,
      };
      this.game.siteCenter = { ...this.game.siteFocus };
    }
    this.game.siteAnchor = { ...def.anchor };
    this.addSiteObstacles(def);
    this.addSiteHeritageProxies(group, def.heritageProxies);
    if (def.hideModel || site.hideModel) {
      // Keep the authored site's name discoverable by tooling (bench_scene, capture scripts) even
      // when the procedural composition replaces its GLB.
      const marker = new THREE.Object3D();
      marker.name = def.modelName;
      marker.visible = false;
      marker.userData.siteModelMarker = true;
      group.add(marker);
    }
    const token = ++this.game.landmarkLoadToken;
    const current = (): boolean => token === this.game.landmarkLoadToken && this.game.landmark === group;
    let siteModel: THREE.Object3D | null = null;
    let cityShown = false;
    const attachCity = (city: ArchitectureCity, assign: () => void): void => {
      city.setPhase(this.game.sitePhase);
      city.setBuilds(this.game.siteBuilds);
      city.onStanding = (pieces) => this.wearCityGround(city.name, pieces);
      assign();
      void city.load().then((ok) => {
        if (!current()) {
          city.dispose();
          return;
        }
        if (!ok) return;
        group.add(city.group);
        applyFowToObject(city.group, this.game.fowUniforms);
        cityShown = true;
        if (siteModel) siteModel.visible = false;
      });
    };
    /** The site's urban fabric: authored per site, so a site without one keeps its plaza composition. */
    const skirtFor = (id: string) => (hasCitySkirt(id) ? citySkirtPlacements(id) : []);
    /** Load a kit city for this site and hand it to the game; one path for every converted site. */
    const spawnKitCity = (
      name: string,
      kit: ArchitectureKitId,
      layout: readonly ArchPlacement[],
      plan: SitePhasePlan,
      assign: (city: ArchitectureCity) => void,
    ): void => {
      if (this.game.headless) return;
      const city = new ArchitectureCity(
        name,
        kit,
        [...layout],
        (x, z) => this.game.terrain.getHeight(x, z) - (site.y ?? 0),
        plan,
      );
      attachCity(city, () => assign(city));
    };

    if (def.style === 'colonial') {
      // The kit draws the Plaza Mayor; the procedural life keeps the founding traza, the stalls and the
      // people, and no longer draws the houses the kit replaced.
      // Only a founding plan (Lima 1535) has a `ciudad` phase; a standing city (Cusco 1780) draws from the start.
      const since = def.phases?.phases.includes(COLONIAL_CITY_PHASE) ? COLONIAL_CITY_PHASE : undefined;
      // A founding plan with a works phase (Lima 1535) raises the buildings before they stand.
      const works = def.phases?.phases.includes(COLONIAL_WORKS_PHASE) ? COLONIAL_WORKS_PHASE : undefined;
      spawnKitCity(
        'colonial_city',
        'colonial',
        [...colonialLayoutAt(def.anchor, since, { omit: site.kitOmit, works }), ...skirtFor(def.id)],
        def.phases ?? COLONIAL_PHASE_PLAN,
        (city) => {
          this.game.colonialCity = city;
        },
      );
      const layout = COLONIAL_LAYOUTS[def.id as keyof typeof COLONIAL_LAYOUTS];
      if (layout && def.phases && !this.game.headless) {
        this.game.colonialSite?.dispose();
        const colonial = new ColonialLife(
          group,
          (x, z) => this.game.terrain.getHeight(x, z),
          site.y ?? 0,
          // The reserved plots belong to this mission, not to every mission that reuses the layout.
          site.reservedPlots ? layout : { ...layout, reserved: undefined },
          def.phases,
          // The kit draws the plaza frontage; the procedural houses fill the street behind it.
          true,
        );
        colonial.setPhase(this.game.sitePhase);
        applyFowToObject(colonial.group, this.game.fowUniforms);
        this.game.colonialSite = colonial;
      }
      if (def.id === 'lima_1821_site') {
        // El cerco de Lima: the Real Felipe, and the battery on the royal road going up (Cusco kit works), then the gun
        // platform (Republican kit) between two earthworks (Independence kit), by phase.
        const plan = def.phases ?? COLONIAL_PHASE_PLAN;
        spawnKitCity('cusco_city', 'cusco', LIMA_1821_CUSCO_WORKS_LAYOUT, plan, (city) => {
          this.game.cuscoCity = city;
        });
        spawnKitCity('republic_city', 'republic', LIMA_1821_REPUBLIC_WORKS_LAYOUT, plan, (city) => {
          this.game.republicCity = city;
        });
        spawnKitCity('independence_city', 'independence', LIMA_1821_INDEPENDENCE_WORKS_LAYOUT, plan, (city) => {
          this.game.independenceCity = city;
        });
        if (!this.game.headless) {
          const heightAt = (x: number, z: number) => this.game.terrain.getHeight(x, z);
          // The Expedition's soldiers dig the battery and keep watch behind it.
          const soldier = (): CrewCast => ({ asset: HUMAN_BASE_ASSET_ID, variant: 'patriotas_soldier_m' });
          const crew = (spec: (typeof LIMA_1821_CREWS)[keyof typeof LIMA_1821_CREWS], options = {}) =>
            new SiteCrew(this.game.scene, heightAt, spec.route, spec.stations, {
              countForPhase: (phase) => spec.phases[phase] ?? 0,
              cast: soldier,
              ...options,
            });
          this.spawnSiteCrews(current, [
            crew(LIMA_1821_CREWS.diggers, {
              label: { title: 'Soldados de la Expedición Libertadora', detalle: 'Cavan la batería' },
              laneWidth: WORK_LANES,
            }),
            crew(LIMA_1821_CREWS.watch, {
              label: { title: 'Centinelas de la Expedición', detalle: 'Vigilan la batería' },
              workersFor: () => 0,
              carry: false,
              speed: 0.8,
              dwell: [4, 9] as [number, number],
              dwellClip: 'idle' as const,
              visibleDistance: 120,
            }),
          ]);
        }
      }
      if (def.id === 'cusco_junta_site') {
        // La Junta del Cusco: the barracks and the foundry (Republican kit), Chinchero (Independence kit) and the
        // furnaces going up (Cusco kit), by phase.
        spawnKitCity('cusco_city', 'cusco', JUNTA_CUSCO_WORKS_LAYOUT, JUNTA_PHASE_PLAN, (city) => {
          this.game.cuscoCity = city;
        });
        spawnKitCity('republic_city', 'republic', JUNTA_REPUBLIC_LAYOUT, JUNTA_PHASE_PLAN, (city) => {
          this.game.republicCity = city;
        });
        spawnKitCity('independence_city', 'independence', JUNTA_INDEPENDENCE_LAYOUT, JUNTA_PHASE_PLAN, (city) => {
          this.game.independenceCity = city;
        });
        if (!this.game.headless) {
          const heightAt = (x: number, z: number) => this.game.terrain.getHeight(x, z);
          const { route, stations, phases } = JUNTA_CREWS.founders;
          this.spawnSiteCrews(current, [
            new SiteCrew(this.game.scene, heightAt, route, stations, {
              countForPhase: (phase) => phases[phase] ?? 0,
              cast: () => ({ asset: HUMAN_BASE_ASSET_ID, variant: 'inca_worker_m' }),
              laneWidth: WORK_LANES,
              label: { title: 'Fundidores', detalle: 'Funden los cañones de la Junta' },
            }),
          ]);
        }
      }
      if (def.id === 'colonial_site') {
        // La Gran Rebelión: the church and hamlets (Independence kit), Sangarará and the obraje (Republican kit), the
        // provisions and the wall going up (Cusco kit), by phase, and the bridge of Pilpinto.
        spawnKitCity('cusco_city', 'cusco', TUPAC_WORKS_LAYOUT, TUPAC_PHASE_PLAN, (city) => {
          this.game.cuscoCity = city;
        });
        spawnKitCity('republic_city', 'republic', TUPAC_REPUBLIC_LAYOUT, TUPAC_PHASE_PLAN, (city) => {
          this.game.republicCity = city;
        });
        spawnKitCity('independence_city', 'independence', TUPAC_INDEPENDENCE_LAYOUT, TUPAC_PHASE_PLAN, (city) => {
          this.game.independenceCity = city;
        });
        if (!this.game.headless) {
          const heightAt = (x: number, z: number) => this.game.terrain.getHeight(x, z);
          const landmark = this.game.landmark;
          if (landmark) {
            const bridge = logBridge(heightAt, { ...TUPAC_PILPINTO, width: 7.4, span: 20, deck: 3.32 });
            bridge.position.y = -landmark.position.y;
            applyFowToObject(bridge, this.game.fowUniforms);
            landmark.add(bridge);
          }
          // The communities' porters and diggers in Andean dress.
          const porter = (index: number): CrewCast => ({
            asset: HUMAN_BASE_ASSET_ID,
            variant: index % 2 === 0 ? 'inca_worker_m' : 'inca_worker_f',
          });
          const crew = (spec: (typeof TUPAC_CREWS)[keyof typeof TUPAC_CREWS], options = {}) =>
            new SiteCrew(this.game.scene, heightAt, spec.route, spec.stations, {
              countForPhase: (phase) => spec.phases[phase] ?? 0,
              cast: porter,
              laneWidth: WORK_LANES,
              ...options,
            });
          this.spawnSiteCrews(current, [
            crew(TUPAC_CREWS.porters, {
              label: { title: 'Cargadores de las comunidades', detalle: 'Llevan víveres a Tungasuca' },
            }),
            crew(TUPAC_CREWS.diggers, {
              label: { title: 'Comuneros rebeldes', detalle: 'Levantan el muro de Combapata' },
            }),
          ]);
        }
      }
    }
    if (def.style === 'republic') {
      // Arica's terrace, the Real Felipe trace and the Tarapacá village share one kit and one
      // placement/blocker source; the site's own composition is chosen by id.
      const layout = REPUBLIC_LAYOUTS[def.id as keyof typeof REPUBLIC_LAYOUTS];
      // The Real Felipe also draws Salom's siege batteries by phase: the works going up (Cusco kit), the gun
      // platforms (Republican kit) and the earthworks either side (Independence kit).
      const siege = def.id === 'real_felipe_site' && def.phases;
      // Arica draws the garrison's parapets by phase the same way: the eastern forts and the Morro.
      const arica = def.id === 'arica_site' && def.phases;
      // Miraflores draws the defenders' trench and field ambulance by phase.
      const miraflores = def.id === 'miraflores_site' && def.phases;
      if (layout) {
        const places = [
          ...layout,
          ...skirtFor(def.id),
          ...(siege ? REAL_FELIPE_REPUBLIC_WORKS_LAYOUT : []),
          ...(arica ? ARICA_REPUBLIC_WORKS_LAYOUT : []),
          ...(miraflores ? MIRAFLORES_REPUBLIC_WORKS_LAYOUT : []),
        ];
        spawnKitCity('republic_city', 'republic', places, def.phases ?? REPUBLIC_PHASE_PLAN, (city) => {
          this.game.republicCity = city;
        });
      }
      if (siege && def.phases) {
        spawnKitCity('cusco_city', 'cusco', REAL_FELIPE_CUSCO_WORKS_LAYOUT, def.phases, (city) => {
          this.game.cuscoCity = city;
        });
        spawnKitCity('independence_city', 'independence', REAL_FELIPE_INDEPENDENCE_WORKS_LAYOUT, def.phases, (city) => {
          this.game.independenceCity = city;
        });
        if (!this.game.headless) {
          const heightAt = (x: number, z: number) => this.game.terrain.getHeight(x, z);
          // Salom's soldiers dig the batteries and the gunners keep watch behind the finished works.
          const soldier = (): CrewCast => ({ asset: HUMAN_BASE_ASSET_ID, variant: 'patriotas_soldier_m' });
          const crew = (spec: (typeof REAL_FELIPE_CREWS)[keyof typeof REAL_FELIPE_CREWS], options = {}) =>
            new SiteCrew(this.game.scene, heightAt, spec.route, spec.stations, {
              countForPhase: (phase) => spec.phases[phase] ?? 0,
              cast: soldier,
              ...options,
            });
          this.spawnSiteCrews(current, [
            crew(REAL_FELIPE_CREWS.diggersA, {
              label: { title: 'Soldados de Salom', detalle: 'Cavan las baterías del sitio' },
              laneWidth: WORK_LANES,
            }),
            crew(REAL_FELIPE_CREWS.diggersB, {
              label: { title: 'Soldados de Salom', detalle: 'Cavan las baterías del sitio' },
              laneWidth: WORK_LANES,
            }),
            crew(REAL_FELIPE_CREWS.watch, {
              label: { title: 'Artilleros de Salom', detalle: 'Vigilan las baterías' },
              workersFor: () => 0,
              carry: false,
              speed: 0.8,
              dwell: [4, 9] as [number, number],
              dwellClip: 'idle' as const,
              visibleDistance: 120,
            }),
          ]);
        }
      }
      if (arica && def.phases) {
        spawnKitCity('cusco_city', 'cusco', ARICA_CUSCO_WORKS_LAYOUT, def.phases, (city) => {
          this.game.cuscoCity = city;
        });
        spawnKitCity('independence_city', 'independence', ARICA_INDEPENDENCE_WORKS_LAYOUT, def.phases, (city) => {
          this.game.independenceCity = city;
        });
        if (!this.game.headless) {
          const heightAt = (x: number, z: number) => this.game.terrain.getHeight(x, z);
          // The garrison's soldiers raise the parapets and keep watch behind them.
          const soldier = (): CrewCast => ({ asset: HUMAN_BASE_ASSET_ID, variant: 'republica_soldier_m' });
          const crew = (spec: (typeof ARICA_CREWS)[keyof typeof ARICA_CREWS], options = {}) =>
            new SiteCrew(this.game.scene, heightAt, spec.route, spec.stations, {
              countForPhase: (phase) => spec.phases[phase] ?? 0,
              cast: soldier,
              ...options,
            });
          this.spawnSiteCrews(current, [
            crew(ARICA_CREWS.diggersEast, {
              label: { title: 'Soldados de la guarnición', detalle: 'Levantan los parapetos de los fuertes' },
              laneWidth: WORK_LANES,
            }),
            crew(ARICA_CREWS.diggersMorro, {
              label: { title: 'Soldados de la guarnición', detalle: 'Levantan los parapetos del Morro' },
              laneWidth: WORK_LANES,
            }),
            crew(ARICA_CREWS.watch, {
              label: { title: 'Centinelas de la guarnición', detalle: 'Vigilan los fuertes' },
              workersFor: () => 0,
              carry: false,
              speed: 0.8,
              dwell: [4, 9] as [number, number],
              dwellClip: 'idle' as const,
              visibleDistance: 120,
            }),
          ]);
        }
      }
      if (def.id === 'tarapaca_site' && def.phases) {
        // Tarapacá also draws the army's works by phase: the rancho and the retreat's loads (Cusco kit), the
        // rancho's tents and wall (Independence kit).
        spawnKitCity('cusco_city', 'cusco', TARAPACA_CUSCO_WORKS_LAYOUT, def.phases, (city) => {
          this.game.cuscoCity = city;
        });
        spawnKitCity('independence_city', 'independence', TARAPACA_INDEPENDENCE_WORKS_LAYOUT, def.phases, (city) => {
          this.game.independenceCity = city;
        });
        if (!this.game.headless) {
          const heightAt = (x: number, z: number) => this.game.terrain.getHeight(x, z);
          // The rabonas and the soldiers carry the rations and make up the loads of the retreat.
          const cast = (index: number): CrewCast => ({
            asset: HUMAN_BASE_ASSET_ID,
            variant: index % 3 === 1 ? 'inca_worker_f' : 'republica_soldier_m',
          });
          const crew = (spec: (typeof TARAPACA_CREWS)[keyof typeof TARAPACA_CREWS], options = {}) =>
            new SiteCrew(this.game.scene, heightAt, spec.route, spec.stations, {
              countForPhase: (phase) => spec.phases[phase] ?? 0,
              cast,
              laneWidth: WORK_LANES,
              ...options,
            });
          this.spawnSiteCrews(current, [
            crew(TARAPACA_CREWS.rancho, { label: { title: 'Rabonas y soldados', detalle: 'Llevan el rancho' } }),
            crew(TARAPACA_CREWS.convoy, {
              label: { title: 'Rabonas y soldados', detalle: 'Arman las cargas de la retirada' },
            }),
          ]);
        }
      }
      if (miraflores && def.phases) {
        // The trench and the ambulance's supplies going up (Cusco kit), the ambulance's tents (Independence kit).
        spawnKitCity('cusco_city', 'cusco', MIRAFLORES_CUSCO_WORKS_LAYOUT, def.phases, (city) => {
          this.game.cuscoCity = city;
        });
        spawnKitCity('independence_city', 'independence', MIRAFLORES_INDEPENDENCE_WORKS_LAYOUT, def.phases, (city) => {
          this.game.independenceCity = city;
        });
        if (!this.game.headless) {
          const heightAt = (x: number, z: number) => this.game.terrain.getHeight(x, z);
          // The reservists raise the trench; soldiers and women of Lima tend the ambulance.
          const cast = (index: number): CrewCast => ({
            asset: HUMAN_BASE_ASSET_ID,
            variant: index % 3 === 1 ? 'inca_worker_f' : 'republica_soldier_m',
          });
          const crew = (spec: (typeof MIRAFLORES_CREWS)[keyof typeof MIRAFLORES_CREWS], options = {}) =>
            new SiteCrew(this.game.scene, heightAt, spec.route, spec.stations, {
              countForPhase: (phase) => spec.phases[phase] ?? 0,
              cast,
              laneWidth: WORK_LANES,
              ...options,
            });
          this.spawnSiteCrews(current, [
            crew(MIRAFLORES_CREWS.trinchera, { label: { title: 'Reservistas', detalle: 'Cavan la trinchera' } }),
            crew(MIRAFLORES_CREWS.ambulancia, {
              label: { title: 'Soldados y mujeres de Lima', detalle: 'Atienden la ambulancia' },
            }),
          ]);
        }
      }
    }
    if (def.style === 'independence') {
      // Ayacucho's chapel/camp and Breña's sierra camp share the Independence kit; the composition is
      // chosen by id, and the same layout owns its blockers.
      const layout = INDEPENDENCE_LAYOUTS[def.id as keyof typeof INDEPENDENCE_LAYOUTS];
      // Ayacucho also draws the army's works by phase: the review camp and the bivouac (Independence kit),
      // the rations and the firewood (Cusco kit).
      const works = def.id === 'independence_site';
      // The Breña draws the resistance's galgas and the communities' depot by phase.
      const brena = def.id === 'brena_site' && def.phases;
      if (layout) {
        const places = works
          ? [...layout, ...AYACUCHO_INDEPENDENCE_WORKS_LAYOUT]
          : brena
            ? [...layout, ...BRENA_INDEPENDENCE_WORKS_LAYOUT]
            : layout;
        spawnKitCity('independence_city', 'independence', places, def.phases ?? INDEPENDENCE_PHASE_PLAN, (city) => {
          this.game.independenceCity = city;
        });
      }
      if (works && def.phases) {
        spawnKitCity('cusco_city', 'cusco', AYACUCHO_CUSCO_WORKS_LAYOUT, def.phases, (city) => {
          this.game.cuscoCity = city;
        });
        if (!this.game.headless) {
          const heightAt = (x: number, z: number) => this.game.terrain.getHeight(x, z);
          // Community porters bring the rations; the army's soldiers drill on the review ground and stack the
          // bivouac's firewood.
          const porter = (index: number): CrewCast => ({
            asset: HUMAN_BASE_ASSET_ID,
            variant: index % 2 === 0 ? 'inca_worker_m' : 'inca_worker_f',
          });
          const soldier = (): CrewCast => ({ asset: HUMAN_BASE_ASSET_ID, variant: 'patriotas_soldier_m' });
          const crew = (spec: (typeof AYACUCHO_CREWS)[keyof typeof AYACUCHO_CREWS], options = {}) =>
            new SiteCrew(this.game.scene, heightAt, spec.route, spec.stations, {
              countForPhase: (phase) => spec.phases[phase] ?? 0,
              cast: porter,
              ...options,
            });
          this.spawnSiteCrews(current, [
            crew(AYACUCHO_CREWS.porters, {
              label: { title: 'Cargadores de las comunidades', detalle: 'Traen las raciones al ejército' },
              laneWidth: WORK_LANES,
            }),
            crew(AYACUCHO_CREWS.drill, {
              label: { title: 'Soldados del Ejército Unido', detalle: 'Hacen la instrucción' },
              workersFor: () => 0,
              cast: soldier,
              carry: false,
              speed: 0.9,
              dwell: [3, 6] as [number, number],
              dwellClip: 'idle' as const,
              visibleDistance: 120,
            }),
            crew(AYACUCHO_CREWS.bivouac, {
              cast: soldier,
              label: { title: 'Soldados del Ejército Unido', detalle: 'Apilan la leña del vivac' },
              laneWidth: WORK_LANES,
            }),
          ]);
        }
      }
      if (brena && def.phases) {
        spawnKitCity('cusco_city', 'cusco', BRENA_CUSCO_WORKS_LAYOUT, def.phases, (city) => {
          this.game.cuscoCity = city;
        });
        if (!this.game.headless) {
          const heightAt = (x: number, z: number) => this.game.terrain.getHeight(x, z);
          // The comuneros heap the galgas and bring the communities' supplies to the depot.
          const comunero = (index: number): CrewCast => ({
            asset: HUMAN_BASE_ASSET_ID,
            variant: index % 2 === 0 ? 'inca_worker_m' : 'inca_worker_f',
          });
          const crew = (spec: (typeof BRENA_CREWS)[keyof typeof BRENA_CREWS], options = {}) =>
            new SiteCrew(this.game.scene, heightAt, spec.route, spec.stations, {
              countForPhase: (phase) => spec.phases[phase] ?? 0,
              cast: comunero,
              laneWidth: WORK_LANES,
              ...options,
            });
          this.spawnSiteCrews(current, [
            crew(BRENA_CREWS.galgas, { label: { title: 'Comuneros', detalle: 'Amontonan galgas en la ladera' } }),
            crew(BRENA_CREWS.acopio, { label: { title: 'Comuneros', detalle: 'Llevan víveres al acopio' } }),
          ]);
        }
      }
    }
    if (def.style === 'moche') {
      // The Huacas de Moche and the Chimú compound share the north-coast adobe kit; the composition is
      // chosen by id, and the same layout owns its blockers.
      const [layout, plan] =
        def.id === 'moche_site' ? [MOCHE_CITY_LAYOUT, MOCHE_PHASE_PLAN] : [CHIMU_CITY_LAYOUT, CHIMU_PHASE_PLAN];
      spawnKitCity('moche_city', 'moche', layout, plan, (city) => {
        this.game.mocheCity = city;
      });
      if (def.id === 'moche_site' && !this.game.headless) {
        const heightAt = (x: number, z: number) => this.game.terrain.getHeight(x, z);
        const worker = (index: number): CrewCast => ({
          asset: HUMAN_BASE_ASSET_ID,
          variant: index % 2 === 0 ? 'moche_worker_m' : 'moche_worker_f',
        });
        // Townspeople and the procession: men and women of the valley, warriors and a priest, and llamas
        // carrying the offerings up from the valley.
        const townsfolk = (index: number): CrewCast => {
          if (index % 5 === 4) return { asset: 'llama', variant: 'caravan' };
          if (index % 6 === 2) return { asset: HUMAN_BASE_ASSET_ID, variant: 'moche_soldier_m' };
          if (index % 7 === 5) return { asset: HUMAN_BASE_ASSET_ID, variant: 'moche_amauta_m' };
          return { asset: HUMAN_BASE_ASSET_ID, variant: index % 2 === 0 ? 'moche_villager_m' : 'moche_villager_f' };
        };
        const crew = (spec: (typeof MOCHE_CREWS)[keyof typeof MOCHE_CREWS], options = {}) =>
          new SiteCrew(this.game.scene, heightAt, spec.route, spec.stations, {
            countForPhase: (phase) => spec.phases[phase] ?? 0,
            cast: worker,
            ...options,
          });
        const walkers = {
          workersFor: () => 0,
          cast: townsfolk,
          carry: false,
          speed: 0.9,
          dwell: [3, 8] as [number, number],
          dwellClip: 'idle' as const,
          visibleDistance: 120,
          laneWidth: TOWN_LANES,
        };
        this.spawnSiteCrews(current, [
          crew(MOCHE_CREWS.adobeMakers, {
            label: { title: 'Adoberos', detalle: 'Hacen adobes para la huaca' },
            laneWidth: WORK_LANES,
          }),
          crew(MOCHE_CREWS.fillCarriers, {
            label: { title: 'Cargadores', detalle: 'Rellenan la huaca' },
            laneWidth: WORK_LANES,
          }),
          crew(MOCHE_CREWS.townspeople, {
            ...walkers,
            countForPhase: crowdFor(MOCHE_CREWS.townspeople.phases),
            label: { title: 'Pobladores de Moche', detalle: 'Van y vienen entre las huacas' },
          }),
          crew(MOCHE_CREWS.celebrants, {
            ...walkers,
            cast: (index: number) => townsfolk(index % 4),
            workersFor: (target: number) => target,
            stationClip: 'idle' as const,
            label: { title: 'La comunidad en la plaza', detalle: 'Ha venido a ver los frisos nuevos' },
          }),
          crew(MOCHE_CREWS.procession, {
            ...walkers,
            countForPhase: crowdFor(MOCHE_CREWS.procession.phases),
            label: { title: 'Procesión', detalle: 'Suben ofrendas a la huaca' },
          }),
        ]);
      }
      if (def.id === 'chimu_site' && !this.game.headless) {
        const heightAt = (x: number, z: number) => this.game.terrain.getHeight(x, z);
        // North-coast dress: the farmers and the crews at the acequia, and the townspeople with a guard now and then.
        const farmer = (index: number): CrewCast => ({
          asset: HUMAN_BASE_ASSET_ID,
          variant: index % 2 === 0 ? 'chimu_worker_m' : 'chimu_worker_f',
        });
        const villager = (index: number): CrewCast => ({
          asset: HUMAN_BASE_ASSET_ID,
          variant: index % 3 === 0 ? 'chimu_villager_m' : 'chimu_villager_f',
        });
        const townsfolk = (index: number): CrewCast =>
          index % 6 === 2 ? { asset: HUMAN_BASE_ASSET_ID, variant: 'chimu_soldier_m' } : villager(index);
        // The crew at the new acequia: the Inca's men show the work, the people of the valley do it with them.
        const diggers = (index: number): CrewCast =>
          index % 3 === 0 ? { asset: HUMAN_BASE_ASSET_ID, variant: 'inca_worker_m' } : farmer(index);
        const crew = (spec: (typeof CHIMU_CREWS)[keyof typeof CHIMU_CREWS], options: SiteCrewOptions) =>
          new SiteCrew(this.game.scene, heightAt, spec.route, spec.stations, {
            countForPhase: (phase) => (spec.phases as Record<string, number>)[phase] ?? 0,
            ...options,
          });
        const walkers = {
          workersFor: () => 0,
          carry: false,
          speed: 0.9,
          dwell: [3, 8] as [number, number],
          dwellClip: 'idle' as const,
          visibleDistance: 120,
          laneWidth: TOWN_LANES,
        };
        this.spawnSiteCrews(current, [
          crew(CHIMU_CREWS.townspeople, {
            ...walkers,
            cast: townsfolk,
            countForPhase: crowdFor(CHIMU_CREWS.townspeople.phases, CROWD_CHIMU),
            label: { title: 'Pobladores de Chan Chan', detalle: 'Entran y salen de la ciudadela' },
          }),
          crew(CHIMU_CREWS.farmers, {
            cast: farmer,
            visibleDistance: 120,
            laneWidth: WORK_LANES,
            label: { title: 'Campesinos de Chimu', detalle: 'Trabajan las chacras de la acequia' },
          }),
          crew(CHIMU_CREWS.captives, {
            ...walkers,
            cast: villager,
            speed: 0.5,
            dwell: [25, 60],
            label: { title: 'Gente de Huarmey', detalle: 'Cautivos: esperan lo que decida el príncipe' },
          }),
          crew(CHIMU_CREWS.freed, {
            ...walkers,
            cast: villager,
            label: { title: 'Gente de Huarmey', detalle: 'Volvieron a su pueblo y a sus chacras' },
          }),
          crew(CHIMU_CREWS.acequia, {
            cast: diggers,
            visibleDistance: 120,
            laneWidth: WORK_LANES,
            label: { title: 'Cavadores de la acequia', detalle: 'Limpian el cauce hasta las tierras nuevas' },
          }),
        ]);
      }
    }
    if (def.style === 'wari') {
      // The Wari complex and the Chanca pucará share the highland kit; the composition is chosen by id,
      // and the same layout owns its blockers.
      const layout = WARI_LAYOUTS[def.id as keyof typeof WARI_LAYOUTS];
      if (layout) {
        const places = [...layout, ...skirtFor(def.id)];
        const plan = def.id === 'wari_site' ? WARI_PHASE_PLAN : (def.phases ?? HIGHLAND_PHASE_PLAN);
        spawnKitCity('wari_city', 'wari', places, plan, (city) => {
          this.game.wariCity = city;
        });
      }
      if (def.id === 'chanca_site') {
        // Yahuar Pampa's Cusco: the Killke town round the old Inticancha (Killke kit) and Pachacútec's House
        // of the Sun (Cusco kit), both following the mission's phases with the pucará.
        spawnKitCity('cusco_killke_city', KILLKE_KIT, YAHUAR_KILLKE_LAYOUT, YAHUAR_PHASE_PLAN, (city) => {
          this.game.tambotocoCity = city;
        });
        spawnKitCity('cusco_city', 'cusco', YAHUAR_CUSCO_LAYOUT, YAHUAR_PHASE_PLAN, (city) => {
          this.game.cuscoCity = city;
        });
        if (!this.game.headless) {
          const heightAt = (x: number, z: number) => this.game.terrain.getHeight(x, z);
          const mason = (index: number): CrewCast => ({
            asset: HUMAN_BASE_ASSET_ID,
            variant: index % 2 === 0 ? 'inca_worker_m' : 'inca_worker_f',
          });
          // The people who come to the House of the Sun: men and women of the town in undyed cloth, a priest, a
          // llama led to the offering and a warrior now and then.
          const townsfolk = (index: number): CrewCast => {
            if (index % 6 === 2) return { asset: 'llama', variant: 'caravan' };
            if (index % 6 === 4) return { asset: HUMAN_BASE_ASSET_ID, variant: 'inca_amauta_m' };
            if (index % 11 === 7) return { asset: HUMAN_BASE_ASSET_ID, variant: 'inca_soldier_m' };
            return { asset: HUMAN_BASE_ASSET_ID, variant: index % 2 === 0 ? 'inca_villager_m' : 'inca_villager_f' };
          };
          const crew = (spec: (typeof YAHUAR_CREWS)[keyof typeof YAHUAR_CREWS], options = {}) =>
            new SiteCrew(this.game.scene, heightAt, spec.route, spec.stations, {
              countForPhase: (phase) => spec.phases[phase] ?? 0,
              cast: mason,
              ...options,
            });
          this.spawnSiteCrews(current, [
            crew(YAHUAR_CREWS.masons, {
              label: { title: "Canteros de la mit'a", detalle: 'Llevan piedra labrada a la casa del Sol' },
              laneWidth: WORK_LANES,
            }),
            crew(YAHUAR_CREWS.townspeople, {
              label: { title: 'Vecinos del Cusco', detalle: 'Van a la casa del Sol' },
              countForPhase: crowdFor(YAHUAR_CREWS.townspeople.phases, CROWD_YAHUAR),
              laneWidth: TOWN_LANES,
              workersFor: () => 0,
              cast: townsfolk,
              carry: false,
              speed: 0.9,
              dwell: [3, 8] as [number, number],
              dwellClip: 'idle' as const,
              visibleDistance: 120,
            }),
          ]);
        }
      }
      if (def.id === 'vilcabamba_site') {
        // The court's works (the galgas, then the cargo for the flight) are Inca pieces of the Cusco kit, drawn
        // by phase beside the Wari kit's refuge.
        spawnKitCity('cusco_city', 'cusco', VILCABAMBA_WORKS_LAYOUT, VILCABAMBA_PHASE_PLAN, (city) => {
          this.game.cuscoCity = city;
        });
        if (!this.game.headless) {
          const heightAt = (x: number, z: number) => this.game.terrain.getHeight(x, z);
          const porter = (index: number): CrewCast => ({
            asset: HUMAN_BASE_ASSET_ID,
            variant: index % 2 === 0 ? 'inca_worker_m' : 'inca_worker_f',
          });
          const watch = (): CrewCast => ({ asset: HUMAN_BASE_ASSET_ID, variant: 'inca_soldier_m' });
          // The court on the move: porters under their loads, the women of the court and a noble now and then.
          const court = (index: number): CrewCast => {
            if (index % 5 === 2) return { asset: HUMAN_BASE_ASSET_ID, variant: 'inca_amauta_m' };
            return { asset: HUMAN_BASE_ASSET_ID, variant: index % 2 === 0 ? 'inca_worker_m' : 'inca_villager_f' };
          };
          const crew = (spec: (typeof VILCABAMBA_CREWS)[keyof typeof VILCABAMBA_CREWS], options = {}) =>
            new SiteCrew(this.game.scene, heightAt, spec.route, spec.stations, {
              countForPhase: (phase) => spec.phases[phase] ?? 0,
              cast: porter,
              ...options,
            });
          this.spawnSiteCrews(current, [
            crew(VILCABAMBA_CREWS.masons, {
              label: { title: 'Gente de la corte', detalle: 'Preparan las galgas' },
              laneWidth: WORK_LANES,
            }),
            crew(VILCABAMBA_CREWS.porters, {
              label: { title: 'Cargadores de la corte', detalle: 'Arman las cargas' },
              laneWidth: WORK_LANES,
            }),
            crew(VILCABAMBA_CREWS.watch, {
              label: { title: 'Guardia inca', detalle: 'Vigila el refugio' },
              workersFor: () => 0,
              cast: watch,
              carry: false,
              speed: 0.8,
              dwell: [4, 9] as [number, number],
              dwellClip: 'idle' as const,
              visibleDistance: 120,
            }),
            crew(VILCABAMBA_CREWS.court, {
              label: { title: 'La corte en marcha', detalle: 'Cargadores, mujeres de la corte y nobles' },
              countForPhase: crowdFor(VILCABAMBA_CREWS.court.phases),
              laneWidth: TOWN_LANES,
              workersFor: () => 0,
              cast: court,
              speed: 0.85,
              dwell: [1, 3] as [number, number],
              visibleDistance: 120,
            }),
          ]);
        }
      }
      if (def.id === 'wari_site' && !this.game.headless) {
        const heightAt = (x: number, z: number) => this.game.terrain.getHeight(x, z);
        const worker = (index: number): CrewCast => ({
          asset: HUMAN_BASE_ASSET_ID,
          variant: index % 2 === 0 ? 'wari_worker_m' : 'wari_worker_f',
        });
        // Townspeople of the capital: men and women, a guard now and then and an official.
        const townsfolk = (index: number): CrewCast => {
          if (index % 6 === 2) return { asset: HUMAN_BASE_ASSET_ID, variant: 'wari_soldier_m' };
          if (index % 7 === 5) return { asset: HUMAN_BASE_ASSET_ID, variant: 'wari_amauta_m' };
          return { asset: HUMAN_BASE_ASSET_ID, variant: index % 2 === 0 ? 'wari_villager_m' : 'wari_villager_f' };
        };
        // The officiants walking to the D-shaped temple.
        const officiants = (index: number): CrewCast => ({
          asset: HUMAN_BASE_ASSET_ID,
          variant: index % 3 === 0 ? 'wari_villager_f' : 'wari_amauta_m',
        });
        // Herders driving llama trains with the provinces' goods.
        const caravan = (index: number): CrewCast =>
          index % 3 === 0
            ? { asset: HUMAN_BASE_ASSET_ID, variant: index % 2 === 0 ? 'wari_villager_m' : 'wari_villager_f' }
            : { asset: 'llama', variant: 'caravan' };
        const crew = (spec: (typeof WARI_CREWS)[keyof typeof WARI_CREWS], options = {}) =>
          new SiteCrew(this.game.scene, heightAt, spec.route, spec.stations, {
            countForPhase: (phase) => spec.phases[phase] ?? 0,
            cast: worker,
            ...options,
          });
        const walkers = {
          workersFor: () => 0,
          carry: false,
          speed: 0.9,
          dwell: [3, 8] as [number, number],
          dwellClip: 'idle' as const,
          visibleDistance: 120,
          laneWidth: TOWN_LANES,
        };
        const town = (spec: { phases: Record<string, number> }) => crowdFor(spec.phases, CROWD_WARI);
        this.spawnSiteCrews(current, [
          crew(WARI_CREWS.masons, {
            label: { title: 'Albañiles wari', detalle: 'Levantan los patios' },
            laneWidth: WORK_LANES,
          }),
          crew(WARI_CREWS.townspeople, {
            ...walkers,
            cast: townsfolk,
            countForPhase: town(WARI_CREWS.townspeople),
            label: { title: 'Pobladores de Huari', detalle: 'Van y vienen por la capital' },
          }),
          crew(WARI_CREWS.mourners, {
            ...walkers,
            cast: townsfolk,
            countForPhase: town(WARI_CREWS.mourners),
            label: { title: 'Deudos', detalle: 'Van a las tumbas de Cheqo Wasi' },
          }),
          crew(WARI_CREWS.procession, {
            ...walkers,
            cast: officiants,
            speed: 0.7,
            countForPhase: town(WARI_CREWS.procession),
            label: { title: 'Oficiantes', detalle: 'Van al templo en D' },
          }),
          crew(WARI_CREWS.caravans, {
            ...walkers,
            cast: caravan,
            speed: 0.8,
            countForPhase: town(WARI_CREWS.caravans),
            label: { title: 'Caravaneros', detalle: 'Traen en llamas los bienes de las provincias' },
          }),
        ]);
      }
    }
    if (def.style === 'ayllu') {
      // The legend has its own places: the cave mouth, the Huanacaure shrine platform, the valley hamlets
      // and Inticancha. The hamlets, qollqas, ramadas and shrine platform are Killke kit pieces; the
      // ground site keeps the cave/huaca heroes, the paving, the fields and the people.
      spawnKitCity('tambotoco_city', KILLKE_KIT, TAMBOTOCO_KIT_LAYOUT, def.phases ?? TAMBOTOCO_PHASE_PLAN, (city) => {
        this.game.tambotocoCity = city;
      });
      if (!this.game.headless) {
        this.game.aylluSite?.dispose();
        const ayllu = new AylluSite(
          group,
          (x, z) => this.game.terrain.getHeight(x, z),
          site.y ?? 0,
          def.phases ?? { phases: ['cave'], initial: 'cave' },
        );
        ayllu.setPhase(this.game.sitePhase);
        // The site is fogged like every other cultural layer: the cave stays explored by the opening
        // reveal, while Huanacaure and the valley stay dark until reached or shown by the Act III/IV
        // camera beats.
        applyFowToObject(ayllu.group, this.game.fowUniforms);
        this.game.aylluSite = ayllu;
      }
      return;
    }
    if (def.id === 'caral_site') {
      // The in-use city's houses are part of the simulation (headless too), independent of the kit load.
      this.addSiteObstacles(def, CARAL_KIT_BLOCKERS);
      if (!this.game.headless) {
        // Blender architecture kit: the city in use replaces the ruins GLB, which stays the fallback until
        // the kit is ready and then only keeps its (hidden, still clickable) heritage nodes.
        // Áspero (act I) is baked with the city: they share the kit's materials, so it adds no draw calls.
        const city = new CaralCity(
          [...CARAL_CITY_LAYOUT, ...CARAL_FAIR_TENTS, ...ASPERO_LAYOUT, ...SUPE_HAMLETS],
          (x, z) => this.game.terrain.getHeight(x, z) - (site.y ?? 0),
        );
        attachCity(city, () => (this.game.caralCity = city));
        // Presentation-only crew: rigs in the scene, never units or obstacles (issue 422).
        const heightAt = (x: number, z: number) => this.game.terrain.getHeight(x, z);
        this.spawnSiteCrews(current, [
          new SiteCrew(this.game.scene, heightAt, CARAL_CAMP_ROUTE, CARAL_CAMP_STATIONS, {
            label: { title: 'Cargadores de Caral', detalle: 'Llevan shicras a la Pirámide Mayor' },
            laneWidth: WORK_LANES,
          }),
          // Pueblo Nuevo's villagers walk between their houses, the plaza and the river all through the
          // mission; most leave with the drought.
          new SiteCrew(this.game.scene, heightAt, PUEBLO_NUEVO_CREW.route, PUEBLO_NUEVO_CREW.stations, {
            countForPhase: (phase) => PUEBLO_NUEVO_PEOPLE[phase] ?? 6,
            workersFor: (target) => Math.min(2, target),
            craft: 'net',
            carry: false,
            speed: 0.85,
            dwell: [3, 9],
            dwellClip: 'idle',
            visibleDistance: 110,
            label: { title: 'Vecinos de Pueblo Nuevo', detalle: 'Van y vienen entre sus casas, la plaza y el río' },
          }),
          // The city in use: the artisans of the bead workshop in the lower half (Sector J).
          new SiteCrew(this.game.scene, heightAt, BEAD_WORKSHOP_CREW.route, BEAD_WORKSHOP_CREW.stations, {
            countForPhase: (phase) => BEAD_WORKSHOP_CREW.phases[phase] ?? 0,
            workersFor: (target) => Math.min(2, target),
            cast: (index: number): CrewCast => ({
              asset: HUMAN_BASE_ASSET_ID,
              variant: index % 2 === 0 ? 'caral_worker_f' : 'caral_worker_m',
            }),
            craft: 'bone',
            carry: false,
            speed: 0.5,
            dwell: [10, 20],
            dwellClip: 'idle',
            visibleDistance: 90,
            label: {
              title: 'Taller de cuentas',
              detalle: 'Artesanos que perforan cuentas de concha y piedra para los collares',
            },
          }),
          // The city in use: an officiant and musicians at the Amphitheatre's sunken plaza.
          new SiteCrew(this.game.scene, heightAt, AMPHITHEATRE_CREW.route, AMPHITHEATRE_CREW.stations, {
            countForPhase: (phase) => AMPHITHEATRE_CREW.phases[phase] ?? 0,
            workersFor: () => 0,
            cast: (index: number): CrewCast => ({
              asset: HUMAN_BASE_ASSET_ID,
              variant: index === 0 ? 'caral_priest_f' : index % 2 === 0 ? 'caral_worker_m' : 'caral_worker_f',
            }),
            carry: false,
            speed: 0.45,
            dwell: [6, 14],
            dwellClip: 'idle',
            visibleDistance: 90,
            label: {
              title: 'Músicos y oficiantes del Anfiteatro',
              detalle: 'Flautas de hueso de ave y cornetas en las ceremonias',
            },
          }),
        ]);
      }
    }
    if (def.id === 'chavin_site') {
      // The kit draws the temples in their construction phase, the dwellings and the fair; the source GLB
      // stays hidden and keeps the heritage click proxies.
      spawnKitCity('chavin_city', 'chavin', CHAVIN_CITY_LAYOUT, CHAVIN_PHASE_PLAN, (city) => {
        this.game.chavinCity = city;
      });
      if (!this.game.headless) {
        const heightAt = (x: number, z: number) => this.game.terrain.getHeight(x, z);
        const mason = (index: number): CrewCast => ({
          asset: HUMAN_BASE_ASSET_ID,
          variant: index % 2 === 0 ? 'chavin_worker_m' : 'chavin_worker_f',
        });
        // Pilgrims: men and women of the valley, a religious specialist, and llamas carrying the offerings.
        const pilgrim = (index: number): CrewCast => {
          if (index % 4 === 3) return { asset: 'llama', variant: 'caravan' };
          if (index % 7 === 5) return { asset: HUMAN_BASE_ASSET_ID, variant: 'chavin_amauta_m' };
          // Ahead of the specialist, the player of a shell trumpet, as on the cornice of Building A.
          if (index % 7 === 4) return { asset: HUMAN_BASE_ASSET_ID, variant: 'chavin_amauta_m', prop: 'shell_trumpet' };
          return { asset: HUMAN_BASE_ASSET_ID, variant: index % 2 === 0 ? 'chavin_villager_m' : 'chavin_villager_f' };
        };
        const camp = (crew: (typeof CHAVIN_CREWS)['oldTemple']) =>
          new SiteCrew(this.game.scene, heightAt, crew.route, crew.stations, {
            countForPhase: (phase) => crew.phases[phase] ?? 0,
            cast: mason,
            label: { title: 'Canteros de Chavín', detalle: 'Llevan piedra al templo' },
            laneWidth: WORK_LANES,
          });
        const walk = CHAVIN_CREWS.pilgrims;
        this.spawnSiteCrews(current, [
          camp(CHAVIN_CREWS.oldTemple),
          camp(CHAVIN_CREWS.newTemple),
          new SiteCrew(this.game.scene, heightAt, walk.route, walk.stations, {
            // The group the city is about to receive or has at its table, with a llama for every four people.
            group: () => {
              const guests = this.game.mission?.city?.visitors();
              if (!guests || (guests.phase === 'coming' && guests.left > walk.seconds)) return 0;
              return guests.people + Math.floor((guests.people - 1) / 3);
            },
            workersFor: () => 0,
            cast: pilgrim,
            label: { title: 'Visitantes', detalle: 'Vienen a la Plaza Circular con ofrendas' },
            laneWidth: TOWN_LANES,
            carry: false,
            speed: walk.speed,
            dwellClip: 'idle',
            visibleDistance: 120,
          }),
        ]);
      }
    }
    if (def.id === 'cusco_inca_site') {
      // Cusco en llamas: the Blender kit draws the plaza, its buildings and Sacsayhuamán (the bare source GLB
      // stays hidden) plus Manco's qollqas and the siege barricades, by phase.
      const places = [...CUSCO_1536_LAYOUT, ...skirtFor(def.id)];
      spawnKitCity('cusco_city', 'cusco', places, CUSCO_1536_PHASE_PLAN, (city) => {
        this.game.cuscoCity = city;
      });
      if (!this.game.headless) {
        const heightAt = (x: number, z: number) => this.game.terrain.getHeight(x, z);
        // Manco's army: porters and diggers in Inca dress, warriors watching the finished line.
        const porter = (index: number): CrewCast => ({
          asset: HUMAN_BASE_ASSET_ID,
          variant: index % 2 === 0 ? 'inca_worker_m' : 'inca_worker_f',
        });
        const watch = (): CrewCast => ({ asset: HUMAN_BASE_ASSET_ID, variant: 'inca_soldier_m' });
        const crew = (spec: (typeof CUSCO_1536_CREWS)[keyof typeof CUSCO_1536_CREWS], options = {}) =>
          new SiteCrew(this.game.scene, heightAt, spec.route, spec.stations, {
            countForPhase: (phase) => spec.phases[phase] ?? 0,
            cast: porter,
            ...options,
          });
        this.spawnSiteCrews(current, [
          crew(CUSCO_1536_CREWS.porters, {
            label: { title: 'Cargadores de Manco Inca', detalle: 'Llenan las qollqas' },
            laneWidth: WORK_LANES,
          }),
          crew(CUSCO_1536_CREWS.diggers, {
            label: { title: 'Gente de Manco Inca', detalle: 'Levantan las barricadas del cerco' },
            laneWidth: WORK_LANES,
          }),
          crew(CUSCO_1536_CREWS.watch, {
            label: { title: 'Guerreros de Manco Inca', detalle: 'Vigilan la línea' },
            workersFor: () => 0,
            cast: watch,
            carry: false,
            speed: 0.8,
            dwell: [4, 9] as [number, number],
            dwellClip: 'idle' as const,
            visibleDistance: 120,
          }),
        ]);
      }
    }
    if (def.id === 'quipaipan_site') {
      // La Guerra Civil: the same Cusco plus the army's qollqas and the camp at Quiuipay, by phase.
      const places = [...QUIPAIPAN_LAYOUT, ...skirtFor(def.id)];
      spawnKitCity('cusco_city', 'cusco', places, QUIPAIPAN_PHASE_PLAN, (city) => {
        this.game.cuscoCity = city;
      });
      if (!this.game.headless) {
        const heightAt = (x: number, z: number) => this.game.terrain.getHeight(x, z);
        // The narrow bridge of Cotabamba over the causeway the host walks; it goes with the site.
        const landmark = this.game.landmark;
        if (landmark) {
          const bridge = logBridge(heightAt, {
            ...QUIPAIPAN_BRIDGE,
            width: QUIPAIPAN_BRIDGE_WIDTH,
            span: 19,
            deck: 3.12,
          });
          bridge.position.y = -landmark.position.y;
          applyFowToObject(bridge, this.game.fowUniforms);
          landmark.add(bridge);
        }
        // Atahualpa's army: porters in Inca dress, the guard at the finished camp.
        const porter = (index: number): CrewCast => ({
          asset: HUMAN_BASE_ASSET_ID,
          variant: index % 2 === 0 ? 'inca_worker_m' : 'inca_worker_f',
        });
        const guard = (index: number): CrewCast => ({
          asset: HUMAN_BASE_ASSET_ID,
          variant: index % 4 === 1 ? 'inca_amauta_m' : 'inca_soldier_m',
        });
        const crew = (spec: (typeof QUIPAIPAN_CREWS)[keyof typeof QUIPAIPAN_CREWS], options = {}) =>
          new SiteCrew(this.game.scene, heightAt, spec.route, spec.stations, {
            countForPhase: (phase) => spec.phases[phase] ?? 0,
            cast: porter,
            ...options,
          });
        this.spawnSiteCrews(current, [
          crew(QUIPAIPAN_CREWS.porters, {
            label: { title: 'Cargadores del ejército de Atahualpa', detalle: 'Llenan las qollqas' },
            laneWidth: WORK_LANES,
          }),
          crew(QUIPAIPAN_CREWS.guard, {
            label: { title: 'Guardia de Atahualpa', detalle: 'Vigila el campamento' },
            workersFor: () => 0,
            cast: guard,
            carry: false,
            speed: 0.8,
            dwell: [4, 9] as [number, number],
            dwellClip: 'idle' as const,
            visibleDistance: 120,
          }),
        ]);
      }
    }
    if (def.hideModel || site.hideModel) return;
    void loadSiteModel(def.id)
      .then((model) => {
        if (!current()) {
          disposeStaticGltf(model);
          return;
        }
        siteModel = model;
        model.name = def.modelName;
        model.scale.setScalar(def.scale);
        model.position.set(def.origin.x, 0, def.origin.z);
        model.traverse((object) => {
          if (def.hideNodePatterns?.some((pattern: RegExp) => pattern.test(object.name))) object.visible = false;
          if (def.doubleSidedPatterns?.some((pattern: RegExp) => pattern.test(object.name))) {
            const mesh = object as THREE.Mesh;
            const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const material of materials) {
              material.side = THREE.DoubleSide;
              material.polygonOffset = true;
              material.polygonOffsetFactor = -2;
              material.polygonOffsetUnits = -2;
            }
          }
          const heritage = def.heritageNodeMap?.find((entry: { pattern: RegExp; id: string }) =>
            entry.pattern.test(object.name),
          );
          if (heritage) object.userData.heritageId = heritage.id;
        });
        group.add(model);
        group.updateMatrixWorld(true);
        this.addSiteWallCollision(model, site.y ?? 0, def);
        applyFowToObject(model, this.game.fowUniforms);
        this.enableLandmarkShadows(model);
        // After collision and heritage tagging: heritage nodes stay separate so they remain pickable.
        mergeStaticByMaterial(model, (mesh) => {
          for (let o: THREE.Object3D | null = mesh; o && o !== model; o = o.parent) {
            if (o.userData.heritageId) return true;
          }
          return false;
        });
        // Hidden objects stay raycastable, so the heritage nodes still answer clicks.
        if (cityShown) model.visible = false;
        this.game.siteModel = model;
        this.game.syncSiteModelVisibility();
      })
      .catch((error: unknown) => {
        console.warn(`[site] failed to load authored ${def.id} site`, error);
      });
  }

  /** Frame the base, or the base/site midpoint for sites that need both in shot. */
  missionFraming(x: number, z: number): { x: number; z: number; height?: number } {
    const opening = this.game.missionLayout?.opening;
    if (opening) {
      const size = this.game.settings.mapSize;
      const ox = opening.x * size;
      const oz = opening.z * size;
      // An authored opening frames the landmark the mission starts at; when the army is elsewhere (Lima,
      // the Real Felipe, Cusco 1536) framing it would leave the troops under the dialogue box.
      if (distance2D(ox, oz, x, z) <= OPENING_HOLD_RADIUS) {
        return { x: ox, z: oz, height: this.game.siteDef?.cameraHeight };
      }
    }
    const focus = this.game.siteFocus;
    if (this.game.siteDef?.framing === 'midpoint' && focus) {
      return { x: (x + focus.x) / 2, z: (z + focus.z) / 2, height: this.game.siteDef.cameraHeight };
    }
    if (this.game.siteDef?.framing === 'site-biased' && focus) {
      return {
        x: x * 0.75 + focus.x * 0.25,
        z: z * 0.75 + focus.z * 0.25,
        height: this.game.siteDef.cameraHeight + 10,
      };
    }
    if (this.game.siteDef?.framing === 'site' && focus) {
      return { x: focus.x, z: focus.z, height: this.game.siteDef.cameraHeight };
    }
    return { x, z, height: this.game.siteDef?.cameraHeight };
  }

  /** Frame the authored site relative to a point (the pre-briefing backdrop). */
  /**
   * Replace the site's presentation-only crews: each takes the current phase and loads its rigs; a crew whose
   * site was replaced while loading is disposed, and a rig that fails to load leaves its crew empty.
   */
  private spawnSiteCrews(current: () => boolean, crews: SiteCrew[]): void {
    for (const crew of this.game.siteCrews) crew.dispose();
    this.game.siteCrews = crews;
    for (const crew of crews) {
      crew.setPhase(this.game.sitePhase);
      void crew.load().then((ok) => {
        if (!current()) {
          crew.dispose();
          this.game.siteCrews = this.game.siteCrews.filter((c) => c !== crew);
          return;
        }
        if (!ok) console.warn('[site-crew] a crew rig did not load; that crew stays empty');
      });
    }
  }

  frameAuthoredSite(x: number, z: number): void {
    const framing = this.missionFraming(x, z);
    this.game.camera.moveTo(framing.x, framing.z, true);
    if (framing.height) this.game.camera.setHeight(framing.height);
  }

  /**
   * Where the camera settles on the army: the authored opening still wins when the army stands at it (Caral's
   * Huaca de los Ídolos, Tambotoco's cave), otherwise the troops frame the shot instead of a landmark or the
   * enemy's half of the map. `height` mirrors `missionFraming`, so a site-biased composition keeps its lift.
   */
  seatFraming(x: number, z: number): { x: number; z: number; height?: number } {
    const site = this.game.siteDef;
    const opening = this.game.missionLayout?.opening;
    if (opening) {
      const size = this.game.settings.mapSize;
      const ox = opening.x * size;
      const oz = opening.z * size;
      if (distance2D(ox, oz, x, z) <= OPENING_HOLD_RADIUS)
        return { x: ox, z: oz, height: site?.openingSeat?.height ?? site?.cameraHeight };
    }
    if (site?.openingSeat) return { x, z, height: site.openingSeat.height };
    const lift = site?.framing === 'site-biased' && site.cameraHeight !== undefined ? 10 : 0;
    return { x, z, height: site?.cameraHeight === undefined ? undefined : site.cameraHeight + lift };
  }

  /** Frame the army once the briefing closes (the settled view, not the intro's hold point). */
  frameSeat(x: number, z: number): void {
    const framing = this.seatFraming(x, z);
    this.game.camera.moveTo(framing.x, framing.z, true);
    if (framing.height) this.game.camera.setHeight(framing.height);
  }

  spawnLandmark(): void {
    const id = this.game.mapProfile.landmark;
    if (!id) return;
    const def = LANDMARKS[id as keyof typeof LANDMARKS];
    const civ = getCiv(def.civ);
    const era = getPeriod(def.period).level;
    const ctx: BuildContext = {
      era,
      civ,
      playerColor: new THREE.Color(civ.colors.primary),
      arch: archProfileFor(civ.id, era),
    };
    const size = this.game.settings.mapSize;
    const rng = new RNG(this.game.settings.mapSeed * 131 + 11);
    const LANDMARK_CLEAR_RADIUS = 9;
    const clearOf = (px: number, pz: number, radius: number): boolean => {
      for (const b of this.game.buildings.values()) if (Math.hypot(b.pos.x - px, b.pos.z - pz) < radius) return false;
      for (const n of this.game.resourceNodes.values())
        if (Math.hypot(n.pos.x - px, n.pos.z - pz) < radius) return false;
      return true;
    };
    // The landmark footprint (Caral ~14 x 16, others ~12 x 16) must sit on a
    // broad, gentle pad, not on a cliff edge where its platform would clip.
    const footprintClear = (px: number, pz: number, radius = LANDMARK_CLEAR_RADIUS): boolean => {
      const h0 = this.game.terrain.getHeight(px, pz);
      if (this.game.terrain.isWater(px, pz) || this.game.terrain.isBeach(px, pz)) return false;
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        for (const r of [4, radius]) {
          const x = px + Math.cos(a) * r;
          const z = pz + Math.sin(a) * r;
          if (this.game.terrain.isWater(x, z) || this.game.terrain.isBeach(x, z)) return false;
          if (Math.abs(this.game.terrain.getHeight(x, z) - h0) > 1.1) return false;
          if (this.game.terrain.getSlope(x, z) > 0.45) return false;
        }
      }
      return true;
    };
    const placeSetpiece = (radius: number): { x: number; z: number } | null => {
      const margin = radius + 4;
      for (let i = 0; i < 240; i++) {
        const a = rng.range(0, Math.PI * 2);
        const r = rng.range(26, 36);
        const px = x + Math.cos(a) * r;
        const pz = z + Math.sin(a) * r;
        if (px < margin || px > size - margin || pz < margin || pz > size - margin) continue;
        if (!footprintClear(px, pz, radius)) continue;
        if (!clearOf(px, pz, radius + 2)) continue;
        return { x: px, z: pz };
      }
      return null;
    };
    let x = size / 2;
    let z = size / 2;
    let found = false;
    if (this.game.setpiecePlan) {
      x = this.game.setpiecePlan.mainPyramid.x;
      z = this.game.setpiecePlan.mainPyramid.z;
      found = true;
    }
    if (!found) {
      for (let i = 0; i < 140; i++) {
        const a = rng.range(0, Math.PI * 2);
        const r = rng.range(0.22, 0.34) * size;
        const px = size / 2 + Math.cos(a) * r;
        const pz = size / 2 + Math.sin(a) * r;
        if (!footprintClear(px, pz)) continue;
        if (!clearOf(px, pz, LANDMARK_CLEAR_RADIUS)) continue;
        x = px;
        z = pz;
        found = true;
        break;
      }
    }
    if (!found) {
      const safe = this.game.findLandNear(size / 2, size / 2, Math.floor(size * 0.42));
      x = safe.x;
      z = safe.z;
    }
    const scenery = def.scenery;
    if (scenery) {
      const placeholder = new THREE.Group();
      placeholder.name = 'landmark';
      placeholder.position.set(x, this.landmarkPadHeight(x, z, scenery.padRadius) + 0.02, z);
      this.game.landmark = placeholder;
      this.game.landmarkOwnsStatic = true;
      this.game.scene.add(placeholder);
      const token = ++this.game.landmarkLoadToken;
      const mainRotation = this.game.setpiecePlan ? this.game.setpiecePlan.mainPyramid.yaw : rng.range(0, Math.PI * 2);
      void loadSceneryModel(scenery.model)
        .then((model) => {
          model.name = scenery.model;
          model.rotation.y = mainRotation;
          if (!this.attachScenery(placeholder, placeholder, model, token, undefined, scenery.model)) return;
          const pad = this.createLandmarkPad(scenery.padRadius, 'caral_landmark_pad');
          placeholder.add(pad);
          applyFowToObject(pad, this.game.fowUniforms);
        })
        .catch((error: unknown) => {
          console.warn('[landmark] failed to load Caral scenery; using procedural fallback', error);
          if (token !== this.game.landmarkLoadToken || this.game.landmark !== placeholder) return;
          this.game.landmarkLoadToken++;
          this.game.setpieceLoadToken++;
          this.clearLandmarkScenery(placeholder);
          const fallback = buildLandmarkModel(id, ctx);
          fallback.name = 'caral_ceremonial_fallback';
          fallback.rotation.y = mainRotation;
          this.enableLandmarkShadows(fallback);
          placeholder.add(fallback);
          applyFowToObject(fallback, this.game.fowUniforms);
          this.game.landmarkOwnsStatic = false;
          this.buildSacredCity(this.game.setpiecePlan);
        });
      const moduleToken = ++this.game.setpieceLoadToken;
      for (const setpiece of scenery.setpieces ?? []) {
        const planned = setpiece.placement
          ? this.game.setpiecePlan?.placements.find(
              (placement: { name?: string; modularAnchor?: boolean }) => placement.name === setpiece.placement,
            )
          : this.game.setpiecePlan?.placements.find(
              (placement: { name?: string; modularAnchor?: boolean }) => placement.modularAnchor,
            );
        const site = planned ?? placeSetpiece(setpiece.padRadius);
        if (!site || (this.game.setpiecePlan && setpiece.placement && !planned)) {
          console.warn(`[landmark] missing authored setpiece site for ${setpiece.model}`);
          this.fallbackSetpieces(placeholder);
          break;
        }
        const group = new THREE.Group();
        group.name = 'landmark_setpiece';
        group.position.set(
          site.x - x,
          this.landmarkPadHeight(site.x, site.z, setpiecePadRadius(setpiece)) + 0.02 - placeholder.position.y,
          site.z - z,
        );
        const rotation = planned?.yaw ?? rng.range(0, Math.PI * 2);
        group.rotation.y = rotation;
        placeholder.add(group);
        applyFowToObject(group, this.game.fowUniforms);
        void loadSceneryModel(setpiece.model)
          .then((model) => {
            model.name = setpiece.model;
            if (!this.attachScenery(placeholder, group, model, token, moduleToken, setpiece.model)) return;
            if (setpiece.platform === false) return;
            const pad = this.createLandmarkPad(setpiece.padRadius, 'caral_landmark_setpiece_pad', setpiece.padSize);
            group.add(pad);
            applyFowToObject(pad, this.game.fowUniforms);
          })
          .catch((error: unknown) => {
            console.warn(`[landmark] failed to load setpiece ${setpiece.model}; using procedural city`, error);
            if (token !== this.game.landmarkLoadToken || moduleToken !== this.game.setpieceLoadToken) return;
            this.fallbackSetpieces(placeholder);
          });
      }
      return;
    }
    const model = buildLandmarkModel(id, ctx);
    model.position.set(x, this.game.terrain.getHeight(x, z), z);
    model.rotation.y = this.game.setpiecePlan ? this.game.setpiecePlan.mainPyramid.yaw : rng.range(0, Math.PI * 2);
    model.name = 'landmark';
    this.enableLandmarkShadows(model);
    this.game.landmark = model;
    applyFowToObject(model, this.game.fowUniforms);
    this.game.scene.add(model);
  }

  attachScenery(
    placeholder: THREE.Group,
    parent: THREE.Object3D,
    model: THREE.Group,
    token: number,
    setpieceToken?: number,
    heritageId?: string,
  ): boolean {
    if (
      token !== this.game.landmarkLoadToken ||
      (setpieceToken !== undefined && setpieceToken !== this.game.setpieceLoadToken) ||
      this.game.landmark !== placeholder
    ) {
      disposeStaticGltf(model);
      return false;
    }
    if (heritageId) model.userData.heritageId = heritageId;
    parent.add(model);
    applyFowToObject(model, this.game.fowUniforms);
    return true;
  }

  clearLandmarkScenery(placeholder: THREE.Group): void {
    for (const child of [...placeholder.children]) {
      placeholder.remove(child);
      disposeStaticGltf(child);
    }
  }

  clearLandmarkSetpieces(placeholder: THREE.Group): void {
    for (const child of [...placeholder.children]) {
      if (child.name !== 'landmark_setpiece') continue;
      placeholder.remove(child);
      disposeStaticGltf(child);
    }
  }

  fallbackSetpieces(placeholder: THREE.Group): void {
    if (this.game.landmark !== placeholder) return;
    this.game.setpieceLoadToken++;
    this.clearLandmarkSetpieces(placeholder);
    this.buildSacredCity(this.game.setpiecePlan);
  }

  enableLandmarkShadows(root: THREE.Object3D): void {
    root.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    });
  }

  landmarkPadHeight(x: number, z: number, radius: number): number {
    let height = this.game.terrain.getHeight(x, z);
    for (let k = 0; k < 8; k++) {
      const angle = (k / 8) * Math.PI * 2;
      for (const r of [radius * 0.5, radius]) {
        height = Math.max(height, this.game.terrain.getHeight(x + Math.cos(angle) * r, z + Math.sin(angle) * r));
      }
    }
    return height;
  }

  createLandmarkPad(radius: number, name: string, size?: PadSize): THREE.Mesh {
    const material = new THREE.MeshStandardMaterial({ color: 0xc8b088, roughness: 1, metalness: 0 });
    let pad: THREE.Mesh;
    if (size) {
      const topX = size.x / 2;
      const topZ = size.z / 2;
      const bottomX = topX + 3;
      const bottomZ = topZ + 3;
      const vertices = new Float32Array([
        -topX,
        1.5,
        -topZ,
        topX,
        1.5,
        -topZ,
        topX,
        1.5,
        topZ,
        -topX,
        1.5,
        topZ,
        -bottomX,
        -1.5,
        -bottomZ,
        bottomX,
        -1.5,
        -bottomZ,
        bottomX,
        -1.5,
        bottomZ,
        -bottomX,
        -1.5,
        bottomZ,
      ]);
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
      geometry.setIndex([0, 3, 2, 0, 2, 1, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7]);
      geometry.computeVertexNormals();
      material.side = THREE.DoubleSide;
      material.flatShading = true;
      pad = new THREE.Mesh(geometry, material);
      pad.name = name;
      pad.position.y = -1.52;
      pad.receiveShadow = true;
      pad.userData.padSize = { ...size };
      pad.userData.padHeight = 3;
      return pad;
    }
    pad = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius + 2, 2.2, 32), material);
    pad.name = name;
    pad.position.y = -1.12;
    pad.receiveShadow = true;
    const rim = new THREE.Mesh(
      new THREE.RingGeometry(radius - 0.2, radius + 0.1, 32),
      new THREE.MeshStandardMaterial({ color: 0x8a7a5a, roughness: 1, metalness: 0, side: THREE.DoubleSide }),
    );
    rim.name = `${name}_rim`;
    rim.rotation.x = -Math.PI / 2;
    rim.position.y = -0.005;
    rim.receiveShadow = true;
    pad.add(rim);
    return pad;
  }

  /**
   * Build the visual-only city plan (Caral Alto and Caral Bajo). The Great
   * Pyramid is already the map landmark; this layer adds the other five
   * pyramids, plazas, residential compounds and lower-half temples.
   */
  spawnSacredCity(): void {
    if (!this.game.setpiecePlan) return;
    this.buildSacredCity({
      ...this.game.setpiecePlan,
      placements: this.game.setpiecePlan.placements.filter(
        (placement: { modularReplaced?: boolean }) => !placement.modularReplaced,
      ),
    });
  }

  buildSacredCity(plan: CaralCityPlan | null): void {
    if (!plan) return;
    this.game.setpiece?.dispose();
    this.game.setpiece = new SacredCity(this.game.makeBuildContext(0), plan, this.game.terrain);
    this.game.setpiece.group.userData.proceduralLower = plan === this.game.setpiecePlan;
    this.game.setpiece.group.userData.placements = plan.placements.map((placement) => placement.name ?? placement.kind);
    applyFowToObject(this.game.setpiece.group, this.game.fowUniforms);
    this.game.scene.add(this.game.setpiece.group);
  }

  /**
   * Place the map's cultural landscape (roads, fields, plazas, canals; visual
   * only, deterministic). Derived from `seed + profile`, so it is regenerated on
   * load and never saved (like the terrain and the landmark).
   */
  spawnMissionDecor(): void {
    const raw = this.game.missionLayout?.decor;
    const pieces: readonly MissionDecor[] = Array.isArray(raw) ? raw : raw ? [raw] : [];
    if (!pieces.length) return;
    if (pieces.length === 1) {
      // Single-piece layouts keep the historical shape: `scenarioDecor` is the piece itself.
      const group = this.placeDecor(null, pieces[0]!);
      if (group) this.game.scenarioDecor = group;
      return;
    }
    const parent = new THREE.Group();
    parent.name = 'mission_decor';
    this.game.scene.add(parent);
    this.game.scenarioDecor = parent;
    for (const decor of pieces) this.placeDecor(parent, decor);
  }

  /** One decor piece of the mission composition, placed relative to a player/enemy base or the site anchor. */
  private placeDecor(parent: THREE.Group | null, decor: MissionDecor): THREE.Group | null {
    const owner = decor.at === 'enemy' ? 1 : 0;
    const center =
      decor.at === 'site'
        ? this.game.siteDef?.anchor
        : [...this.game.buildings.values()].find((b) => b.owner === owner && b.kind === BuildingKind.CENTER && !b.dead)
            ?.pos;
    if (!center) return null;
    const x = center.x + decor.dx;
    const z = center.z + decor.dz;
    const site = this.game.findLandNear(x, z, 18);
    const group = new THREE.Group();
    group.name = `mission_decor_${decor.glb ?? decor.model}`;
    group.position.set(site.x, this.game.terrain.getHeight(site.x, site.z), site.z);
    group.rotation.y = decor.yaw ?? 0;
    group.scale.setScalar(decor.scale ?? 1);
    if (decor.glb) group.userData.authoredGlb = decor.glb;
    if (decor.label) group.userData.sceneryLabel = decor.label;
    if (parent) parent.add(group);
    else this.game.scene.add(group);
    const current = (): boolean =>
      parent ? this.game.scenarioDecor === parent && group.parent === parent : this.game.scenarioDecor === group;
    if (decor.glb) {
      void loadDecorModel(decor.glb)
        .then((model) => {
          if (!current()) return;
          model.name = decor.glb!;
          group.add(model);
          this.enableLandmarkShadows(model);
          applyFowToObject(model, this.game.fowUniforms);
        })
        .catch((error: unknown) => {
          console.warn(`[decor] failed to load ${decor.glb}; using procedural fallback`, error);
          if (!current()) return;
          if (!decor.model) return;
          const fallback = buildLandmarkModel(decor.model, this.game.makeBuildContext(owner));
          group.add(fallback);
          this.enableLandmarkShadows(fallback);
          applyFowToObject(fallback, this.game.fowUniforms);
        });
    } else if (decor.model) {
      const model = buildLandmarkModel(decor.model, this.game.makeBuildContext(owner));
      group.add(model);
      this.enableLandmarkShadows(model);
      applyFowToObject(model, this.game.fowUniforms);
    }
    return group;
  }

  spawnCanal(): void {
    const spec = this.game.missionLayout?.canal;
    if (!spec || !this.game.canalSite) return;
    const group = new THREE.Group();
    group.name = 'canal';
    if (spec.heritageId) group.userData.heritageId = spec.heritageId;
    const authored = this.game.canalPath ? this.spawnAuthoredCanal(group, spec) : false;
    if (!authored) this.spawnStraightCanal(group, spec);
    applyFowToObject(group, this.game.fowUniforms);
    this.game.scene.add(group);
    this.game.canalGroup = group;
    this.game.updateCanalVisual();
  }

  /** Natural light: the yards, plazas and planted terraces of a kit city, as its pieces come and go. */
  private wearCityGround(name: string, pieces: readonly StandingPiece[]): void {
    const { trodden } = this.game.terrain;
    if (!trodden) return;
    const standing = pieces.map(({ asset, box, matrix, yaw }) => {
      const at = box.getCenter(new THREE.Vector3()).applyMatrix4(matrix);
      const scale = new THREE.Vector3().setFromMatrixScale(matrix);
      const half = box.getSize(new THREE.Vector3()).multiply(scale).multiplyScalar(0.5);
      return { asset, at, half, yaw };
    });
    const plan = this.game.siteDef && ESPLANADES[this.game.siteDef.id];
    trodden.set(name, [
      ...standing.flatMap(({ asset, at, half, yaw }) => pieceStrokes(asset, at, half, yaw)),
      ...(plan ? trackStrokes(plan, standing) : []),
    ]);
    const floors = standing.map(({ at, half, yaw }) => boxStroke('trodden', at, half, yaw, 1, 1));
    this.game.groundCover?.excludeWhere(
      (x, z) => trodden.at(x, z).trodden > 0.6 || floors.some((floor) => floor.distance(x, z) <= 0),
    );
  }

  /** Bed, water, berms, sluice and intake foam of one acequia, each with its own materials. */
  private canalMeshes(geometry: CanalMeshGeometry, suffix = '', lining: 'earth' | 'stone' = 'earth'): CanalMeshes {
    const textured = (texture: THREE.Texture, repeat: number, color: THREE.ColorRepresentation, roughness = 1) => {
      const map = texture.clone();
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.repeat.set(repeat, repeat);
      map.needsUpdate = true;
      return new THREE.MeshStandardMaterial({ map, color, roughness, metalness: 0 });
    };
    // The berms take the map's own ground colour, pulled towards a neutral loam. The dirt map is warm
    // (#7a6045), so the tint divides that cast out: the product reads as the target, not orange.
    const target = new THREE.Color(this.game.mapProfile.groundTint ?? '#9a8462').lerp(new THREE.Color('#8a8274'), 0.4);
    const dirtBase = new THREE.Color('#7a6045');
    const earthColor = new THREE.Color(target.r / dirtBase.r, target.g / dirtBase.g, target.b / dirtBase.b);
    earthColor.multiplyScalar(1 / Math.max(earthColor.r, earthColor.g, earthColor.b));
    const earth = textured(MaterialTex.dirt(), 1, earthColor);
    const bed = new THREE.Mesh(geometry.bed, textured(MaterialTex.dirt(), 1, earthColor.clone().multiplyScalar(0.62)));
    bed.name = `canal_bed${suffix}`;
    bed.receiveShadow = true;
    const ripple = MaterialTex.normal(41).clone();
    ripple.wrapS = ripple.wrapT = THREE.RepeatWrapping;
    ripple.repeat.set(1.5, 1);
    ripple.needsUpdate = true;
    const waterMaterial = new THREE.MeshStandardMaterial({
      color: 0x2f6f7a,
      roughness: 0.12,
      metalness: 0,
      transparent: true,
      vertexColors: true,
      map: canalFlowTexture(),
      normalMap: ripple,
      normalScale: new THREE.Vector2(0.85, 0.85),
    });
    const water = new THREE.Mesh(geometry.water, waterMaterial);
    water.name = `canal_water${suffix}`;
    water.receiveShadow = true;
    // Inner walls: the damp earth of the cut, or fitted stone where the culture lined its channels.
    const stone = textured(MaterialTex.stone(), 1, 0xd8d6d0, 0.95);
    const wall =
      lining === 'stone'
        ? textured(MaterialTex.stone(), 1.6, 0xd4d0c6, 0.92)
        : textured(MaterialTex.dirt(), 1, earthColor.clone().multiplyScalar(0.8));
    // Rough-faced stone without joints: the slabs and the lining's blocks are cut in the geometry.
    if (lining === 'stone' && isNaturalLook())
      for (const material of [stone, wall]) applyGeneratedPbr(material, 'plaster_hand', { tint: '#9c9484' });
    const banks = new THREE.Mesh(geometry.banks, [earth, wall]);
    banks.name = `canal_bank${suffix}`;
    banks.castShadow = true;
    banks.receiveShadow = true;
    const gate = new THREE.Mesh(geometry.gate, stone);
    gate.name = `canal_gate${suffix}`;
    gate.castShadow = true;
    gate.receiveShadow = true;
    const jambs = new THREE.Mesh(geometry.jambs, stone);
    jambs.name = `canal_jambs${suffix}`;
    jambs.castShadow = true;
    jambs.receiveShadow = true;
    const crossings = geometry.crossings
      ? [
          new THREE.Mesh(
            geometry.crossings,
            lining === 'stone' ? [wall] : [textured(MaterialTex.bark(), 1, 0xb39a78), earth],
          ),
        ]
      : [];
    for (const mesh of crossings) {
      mesh.name = `canal_crossings${suffix}`;
      mesh.castShadow = mesh.receiveShadow = true;
    }
    const foam = new THREE.Mesh(
      geometry.foam,
      new THREE.MeshStandardMaterial({
        map: canalFoamTexture(),
        transparent: true,
        depthWrite: false,
        roughness: 0.6,
        metalness: 0,
      }),
    );
    foam.name = `canal_foam${suffix}`;
    foam.renderOrder = 2;
    return { bed, water, banks, gate, jambs, foam, crossings };
  }

  /** Earth acequia along the authored polyline: bed, water, berms and a stone plug at the intake. */
  private spawnAuthoredCanal(group: THREE.Group, spec: MissionCanal): boolean {
    const path = this.game.canalPath;
    if (!path || path.length < 2) return false;
    const width = spec.width ?? DEFAULT_CANAL_WIDTH;
    const heightAt = (x: number, z: number) => this.game.terrain.getHeight(x, z);
    const waterLevel = this.game.terrain.waterLevel;
    const covered = (x: number, z: number) =>
      (spec.covered ?? []).some((r) => Math.abs(x - r.x) <= r.halfX && Math.abs(z - r.z) <= r.halfZ);
    const geometry = buildCanalGeometry(
      path,
      width,
      heightAt,
      waterLevel,
      covered,
      this.game.canalCrossings,
      spec.lining,
      isNaturalLook(),
    );
    if (!geometry) return false;
    const main = this.canalMeshes(geometry, '', spec.lining);
    group.add(main.bed, main.water, main.banks, main.gate, main.jambs, main.foam, ...main.crossings);
    this.game.canalWater = main.water;
    this.game.canalGate = main.gate;
    (spec.branches ?? []).forEach((branch, i) => {
      const state = this.game.canalBranches[i];
      if (!state || state.path.length < 2) return;
      const branchGeometry = buildCanalGeometry(
        state.path,
        branch.width ?? width,
        heightAt,
        waterLevel,
        undefined,
        state.crossings,
        spec.lining,
        isNaturalLook(),
      );
      if (!branchGeometry) return;
      const meshes = this.canalMeshes(branchGeometry, `_${i}`, spec.lining);
      group.add(meshes.bed, meshes.water, meshes.banks, meshes.gate, meshes.jambs, meshes.foam, ...meshes.crossings);
      state.water = meshes.water;
      state.gate = meshes.gate;
    });
    return true;
  }

  /**
   * A straight canal for a mission that places it by centre, length and yaw (Chimú's Chan Chan canal): the
   * same channel as an authored trace, laid from the gate end (local +x, where the intake is) to the
   * other. The mission keeps its straight-canal rules; only the drawing is shared.
   */
  private spawnStraightCanal(group: THREE.Group, spec: MissionCanal): void {
    const site = this.game.canalSite!;
    const half = (spec.length ?? 24) / 2;
    const yaw = spec.yaw ?? 0;
    // A group turned by `yaw` maps local +x to world (cos yaw, -sin yaw).
    const ux = Math.cos(yaw);
    const uz = -Math.sin(yaw);
    const path = [
      { x: site.x + ux * half, z: site.z + uz * half },
      { x: site.x - ux * half, z: site.z - uz * half },
    ];
    const heightAt = (x: number, z: number) => this.game.terrain.getHeight(x, z);
    const geometry = buildCanalGeometry(
      path,
      spec.width ?? DEFAULT_CANAL_WIDTH,
      heightAt,
      this.game.terrain.waterLevel,
    );
    if (!geometry) return;
    const meshes = this.canalMeshes(geometry, '', spec.lining);
    group.add(meshes.bed, meshes.water, meshes.banks, meshes.gate, meshes.jambs, meshes.foam);
    this.game.canalWater = meshes.water;
    this.game.canalGate = meshes.gate;
  }

  spawnCulturalLandscape(): void {
    this.game.landscape = new CulturalLandscape(this.game.terrain, this.game.mapProfile, this.game.settings.mapSeed);
    applyFowToObject(this.game.landscape.group, this.game.fowUniforms);
    this.game.scene.add(this.game.landscape.group);
  }

  /** Keep authored city/canal footprints free of procedural resources and props. */
  spawnResources(): void {
    const s = this.game.settings;
    const rng = new RNG(this.game.settings.mapSeed * 31 + 1);
    const mapType = this.game.mapProfile.baseMapType;
    const variants = this.game.mapProfile.vegetation.variants;
    // Dense forests: a handful of tree clusters per biome instead of lone trees.
    // They also act as natural barriers, as in the reference RTS maps.
    const treeWeight = this.game.mapProfile.resources.tree;
    const fabricSite = this.game.siteDef?.id ?? '';
    // A resource under a fabric house keeps its node — the map's stream stays exactly what it was before
    // the fabric — but is not drawn: the house already blocks the ground it stands on. Re-rolling the
    // scatter moved the whole layout and broke a campaign playtest once.
    const insideFabric = (x: number, z: number): boolean => insideCitySkirt(fabricSite, x, z, FABRIC_SCATTER_CLEARANCE);
    /** Place the node without its mesh when a house stands over it. */
    const attach = (node: ResourceNode, kind: ResourceNode['kind']): void => {
      if (insideFabric(node.pos.x, node.pos.z)) return;
      this.game.attachResourceNode(node, mapType, kind === 'tree' ? this.game.trees : undefined, variants);
    };
    // A mission can zero its wood nodes (Tarapacá's single-day battle); do not force a minimum grove
    // into that map. Otherwise keep the usual 6-24 clusters.
    const clusters =
      treeWeight <= 0
        ? 0
        : Math.min(24, Math.max(6, Math.round(((s.mapSize * s.mapSize) / 1800) * (treeWeight / 0.4))));
    for (let c = 0; c < clusters; c++) {
      let cx = 0;
      let cz = 0;
      let found = false;
      for (let attempt = 0; attempt < 40 && !found; attempt++) {
        cx = rng.range(18, s.mapSize - 18);
        cz = rng.range(18, s.mapSize - 18);
        // On authored sites groves grow where the ground is painted green (the floodplain and fields).
        const painted = (this.game.terrain.data as TerrainData).getAuthoredGround(cx, cz);
        // They also keep clear of an authored start (the opening view is the scene budget's worst case).
        const start = this.game.missionLayout?.base;
        const nearStart =
          !!painted && !!start && distance2D(cx, cz, start.x * s.mapSize, start.z * s.mapSize) < GROVE_START_CLEARANCE;
        found =
          !this.game.terrain.isWater(cx, cz) &&
          !this.game.isReserved(cx, cz) &&
          (!painted || painted[0]! > 0.6) &&
          !nearStart;
      }
      if (!found) continue;
      const count = 20 + Math.floor(rng.float() * 9);
      const trees: { x: number; z: number }[] = [];
      for (let attempt = 0; attempt < count * 40 && trees.length < count; attempt++) {
        const x = cx + rng.range(-14, 14);
        const z = cz + rng.range(-14, 14);
        if (this.game.terrain.isWater(x, z) || this.game.isReserved(x, z)) continue;
        if (!this.game.pathfinder.isWalkable(x, z) || this.treeless(x, z)) continue;
        // Tree obstacles cover a 3x3 cell block; keep 6.5 m between trunks so
        // every tree keeps a free stand point.
        if (trees.some((t) => distance2D(t.x, t.z, x, z) < 6.5)) continue;
        if (
          [...this.game.resourceNodes.values()].some(
            (n) => n.kind === 'tree' && distance2D(n.pos.x, n.pos.z, x, z) < 6.5,
          )
        )
          continue;
        trees.push({ x, z });
      }
      for (const t of trees) {
        const amount = rng.range(210, 270);
        const node = new ResourceNode('tree', t.x, t.z, amount);
        node.pos.y = this.game.terrain.getHeight(t.x, t.z);
        attach(node, 'tree');
        this.game.resourceNodes.set(node.id, node);
        this.game.registerResourceObstacle(node.id, t.x, t.z, 'tree');
      }
    }
    const n = Math.floor(((s.mapSize * s.mapSize) / 1000) * (this.game.mapProfile.resources.scatter ?? 1));
    let placed = 0;
    let guard = 0;
    while (placed < n && guard++ < n * 4) {
      const x = rng.range(15, s.mapSize - 15);
      const z = rng.range(15, s.mapSize - 15);
      if (this.game.terrain.isWater(x, z) || this.game.isReserved(x, z) || !this.game.pathfinder.isWalkable(x, z))
        continue;
      const h = this.game.terrain.getHeight(x, z);
      const kind = this.pickResourceKind(rng, x, z, h);
      // A zeroed resource profile means this map carries no nodes at all.
      if (!kind) break;
      const minGap = kind === 'tree' ? 6 : 3;
      if ([...this.game.resourceNodes.values()].some((n) => distance2D(n.pos.x, n.pos.z, x, z) < minGap)) continue;
      const amount =
        kind === 'tree'
          ? rng.range(140, 220)
          : kind === 'mine'
            ? rng.range(300, 450)
            : kind === 'well'
              ? rng.range(250, 380)
              : kind === 'berry'
                ? rng.range(120, 180)
                : rng.range(200, 300);
      const node = new ResourceNode(kind, x, z, amount);
      node.pos.y = this.game.terrain.getHeight(x, z);
      attach(node, kind);
      this.game.resourceNodes.set(node.id, node);
      this.game.registerResourceObstacle(node.id, x, z, kind);
      placed++;
    }
    this.game.dropLeftOutNodes();
    // hunting and fishing (counts from the profile)
    const huntCount = Math.max(0, Math.round(this.game.mapProfile.resources.hunt));
    for (let i = 0; i < huntCount; i++) {
      const x = rng.range(20, s.mapSize - 20);
      const z = rng.range(20, s.mapSize - 20);
      if (this.game.terrain.isWater(x, z) || this.game.isReserved(x, z)) continue;
      const node = new ResourceNode('hunt', x, z, rng.range(120, 180));
      node.pos.y = this.game.terrain.getHeight(x, z);
      this.game.attachResourceNode(node, mapType, undefined, variants);
      this.game.resourceNodes.set(node.id, node);
    }
    const mis = s.missionId ? getMission(s.missionId) : undefined;
    // A scenario with a guaranteed supply places every bank on a checked shore; the random
    // samples only exist for skirmish maps, where no mission validation runs.
    if (!mis?.guaranteedFishing) {
      const fishingCount = Math.round(this.game.mapProfile.resources.fishing);
      for (let i = 0; i < fishingCount; i++) {
        const x = rng.range(20, s.mapSize - 20);
        const z = rng.range(20, s.mapSize - 20);
        if (!this.game.terrain.isWater(x, z)) continue;
        this.addFishingNode(x, z, rng.range(150, 220));
      }
    } else {
      this.ensureFishingGrounds(mis.guaranteedFishing);
    }
  }

  private fishingGroundUsable(node: { pos: { x: number; z: number } }): boolean {
    return this.fishingCapacity(node.pos.x, node.pos.z) >= FISHERS_PER_GROUND;
  }

  /** Stand cells a bank at (x, z) offers in the main component; shared by placement and the tests. */
  private fishingCapacity(x: number, z: number): number {
    const pf = this.game.pathfinder;
    return pf.standCapacity(x, z, HARVEST_STAND_RANGE, undefined, fishingApproach({ component: pf.mainComponent() }));
  }

  private addFishingNode(x: number, z: number, amount: number): void {
    const node = new ResourceNode('fishing', x, z, amount);
    node.pos.y = 0;
    this.game.attachResourceNode(node, this.game.mapProfile.baseMapType);
    this.game.resourceNodes.set(node.id, node);
  }

  private addFishingGround(x: number, z: number, rng: RNG): void {
    this.addFishingNode(x, z, rng.range(FISHING_RESERVE.min, FISHING_RESERVE.max));
  }

  private fishingNodes(): ResourceNode[] {
    return [...this.game.resourceNodes.values()].filter((n) => n.kind === 'fishing' && !n.dead);
  }

  /**
   * Stone outcrops the mission places by hand (`MissionLayout.quarries`): Chavín's temple stone was cut
   * close to the site, and the procedural scatter left every quarry a valley away from it. Each anchor
   * takes the nearest free spot, so a quarry never lands on a building or the terrace keep-out.
   */
  placeQuarries(): void {
    const size = this.game.settings.mapSize;
    for (const q of this.game.missionLayout?.quarries ?? []) {
      const spot = this.game.findFreeSpot(q.x * size, q.z * size, 2);
      if (!spot) continue;
      const node = new ResourceNode('well', spot.x, spot.z, q.amount ?? 400);
      node.scale = q.scale ?? 1;
      node.pos.y = this.game.terrain.getHeight(spot.x, spot.z);
      this.game.attachResourceNode(
        node,
        this.game.mapProfile.baseMapType,
        this.game.trees,
        this.game.mapProfile.vegetation.variants,
      );
      this.game.resourceNodes.set(node.id, node);
      this.game.registerResourceObstacle(node.id, spot.x, spot.z, 'well');
    }
  }

  /**
   * Place the mission's authored banks first (the Caral coast anchors), then fill the remaining
   * guaranteed supply procedurally from the sea, never from an authored river channel. Safe to call on
   * an older save.
   */
  ensureFishingGrounds(min: number): void {
    const rng = new RNG((this.game.settings.mapSeed * 2654435761 + 97) >>> 0);
    const size = this.game.settings.mapSize;
    for (const anchor of this.game.missionLayout?.fishing ?? []) {
      const x = anchor.x * size;
      const z = anchor.z * size;
      if (this.fishingNodes().some((n) => distance2D(x, z, n.pos.x, n.pos.z) < 3)) continue;
      if (!this.game.terrain.isSea(x, z)) continue;
      if (this.game.terrain.isRiver(x, z)) continue;
      if (!this.fishingGroundUsable({ pos: { x, z } })) continue;
      this.addFishingGround(x, z, rng);
    }
    const usable = () => this.fishingNodes().filter((n) => this.fishingGroundUsable(n)).length;
    let placed = usable();
    for (let guard = 0; placed < min && guard < min * 4; guard++) {
      if (!this.spawnFishingNearShore(rng)) break;
      placed = usable();
    }
  }

  /** Place one checked fishing bank near the player's base. */
  spawnFishingNearShore(rng: RNG): boolean {
    const size = this.game.settings.mapSize;
    const pf = this.game.pathfinder;
    const cell = pf.grid.cell;
    const cols = pf.grid.cols;
    const existing = this.fishingNodes();
    const departure = this.game.missionLayout?.departure;
    const departurePoint = departure ? { x: departure.x * size, z: departure.z * size } : null;
    const candidates: { x: number; z: number }[] = [];
    for (let cz = 0; cz < cols; cz++) {
      for (let cx = 0; cx < cols; cx++) {
        const x = (cx + 0.5) * cell;
        const z = (cz + 0.5) * cell;
        if (x < FISHING_SCAN_MARGIN || z < FISHING_SCAN_MARGIN) continue;
        if (x > size - FISHING_SCAN_MARGIN || z > size - FISHING_SCAN_MARGIN) continue;
        if (!this.game.terrain.isSea(x, z)) continue;
        if (this.game.terrain.isRiver(x, z)) continue;
        if (existing.some((n) => distance2D(x, z, n.pos.x, n.pos.z) < 5)) continue;
        if (departurePoint && distance2D(x, z, departurePoint.x, departurePoint.z) < DEPARTURE_FISHING_CLEARANCE) {
          continue;
        }
        const capacity = this.fishingCapacity(x, z);
        if (capacity < FISHERS_PER_GROUND) continue;
        candidates.push({ x, z });
      }
    }
    if (candidates.length === 0) return false;
    // A guaranteed supply serves the opening: pick among the best shores closest to the base.
    const layoutBase = this.game.missionLayout?.base;
    const base = layoutBase ? { x: layoutBase.x * size, z: layoutBase.z * size } : this.game.playerCenter(0);
    const cost = (p: { x: number; z: number }) => distance2D(p.x, p.z, base.x, base.z);
    candidates.sort((a, b) => cost(a) - cost(b));
    const spot = rng.pick(candidates.slice(0, 12));
    this.addFishingGround(spot.x, spot.z, rng);
    return true;
  }

  /**
   * Ambient life (visual only): scatter props and place fauna from the region
   * profile + seed. Deterministic and regenerated on load (not saved).
   */
  spawnAmbient(): void {
    const s = this.game.settings;
    const region = this.game.mapProfile.region;
    const heightAt = (x: number, z: number): number => this.game.terrain.getHeight(x, z);
    const propSeed = s.mapSeed * AMBIENT_PROP_SEED + 3;
    const faunaSeed = s.mapSeed * AMBIENT_FAUNA_SEED + 5;
    const query = {
      isWater: (x: number, z: number) => this.game.terrain.isWater(x, z) || this.game.isReserved(x, z),
      isBuildable: (x: number, z: number) =>
        this.game.terrain.isBuildable(x, z) && !this.game.isReserved(x, z) && !this.game.isStartReserved(x, z),
      getSlope: (x: number, z: number) => this.game.terrain.getSlope(x, z),
      getHeight: (x: number, z: number) => this.game.terrain.getHeight(x, z),
      isBeach: (x: number, z: number) => this.game.terrain.isBeach(x, z),
      getMoisture: (x: number, z: number) => this.game.terrain.getMoisture(x, z),
    };
    const propCount = propCountFor(s.mapSize);
    let placements = planProps(region, propSeed, s.mapSize, propCount, query);
    let fauna = planWildlife(
      region,
      faunaSeed,
      s.mapSize,
      faunaCountFor(region),
      query,
      this.game.missionDef?.fauna?.weights,
    );
    if (this.game.siteDef?.environs?.valley === 'caral') {
      const base = this.game.caralValleyBase ?? this.game.playerCenter(0);
      const suppressedProps = new Set(this.game.siteDef.environs.suppressPropIds ?? []);
      placements = placements.filter((p) => !suppressedProps.has(p.id));
      // The reeds standing where a cane brake or reed bed is are that bed's plants: the fibre node draws them.
      const beds = this.caralReedBeds(base);
      placements.push(
        ...planCaralValleyProps(this.game.settings.mapSeed, base, this.caralValleyQuery()).filter(
          (p) =>
            p.id === 'achupalla' || !beds.some((bed) => Math.hypot(bed.x - p.x, bed.z - p.z) < CARAL_REED_BED_RADIUS),
        ),
      );
      const suppressedFauna = new Set(this.game.siteDef.environs.suppressFaunaIds ?? []);
      fauna = fauna.filter((f) => !suppressedFauna.has(f.id));
      // Riparian deer and birds first, so the wildlife cap never drops them.
      // Keep the roosts out from under tree crowns so deer and birds stay readable from the camera.
      const valley = this.caralValleyQuery();
      const trees = [...this.game.resourceNodes.values()].filter((n) => n.kind === 'tree');
      const faunaQuery: CaralValleyQuery = {
        ...valley,
        isReserved: (x, z) =>
          valley.isReserved(x, z) || trees.some((t) => Math.hypot(t.pos.x - x, t.pos.z - z) < FAUNA_TREE_CLEARANCE),
      };
      this.addAsperoShore(base);
      fauna = [
        ...planCaralValleyFauna(this.game.settings.mapSeed, base, faunaQuery),
        ...planCaralCoastFauna(this.game.settings.mapSeed),
        ...fauna,
      ];
    }
    if (this.game.siteDef?.style === 'ayllu') {
      // A few camelids at the inhabited places: the ayllu world reads as lived-in, not as a set.
      fauna = [...fauna, ...AYLLU_HERD];
      placements = [...placements, ...this.planAylluStones()];
    }
    this.game.props.place(placements, heightAt);
    this.game.wildlife.spawn(fauna, heightAt);
    if (!this.game.headless) void attachFaunaKit(this.game.wildlife);
    this.spawnGroveBands();
  }

  /**
   * A mission's visual-only forest bands: the closed canopy of a valley wall. They are drawn by the tree
   * instancer (same batch, wind, LOD and fog rule as Caral's valley groves) and carry no resource,
   * obstacle or yield, so the slopes stay walkable and the mission's economy is untouched.
   */
  private spawnGroveBands(): void {
    const bands = this.game.missionLayout?.groves;
    if (!bands?.length || this.game.headless) return;
    const size = this.game.settings.mapSize;
    const mix = Object.entries(this.game.mapProfile.vegetation.variants)
      .filter(([, weight]) => (weight ?? 0) > 0)
      .map(([variant, weight]) => [variant as TreeVariant, weight ?? 0] as [TreeVariant, number]);
    if (!mix.length) return;
    const rng = new RNG(this.game.settings.mapSeed * 7919 + 11);
    const trees = [...this.game.resourceNodes.values()].filter((n) => n.kind === 'tree');
    const heightAt = (x: number, z: number): number => this.game.terrain.getHeight(x, z);
    for (const band of bands) {
      const cx = band.x * size;
      const cz = band.z * size;
      let placed = 0;
      for (let attempt = 0; attempt < band.count * 10 && placed < band.count; attempt++) {
        const angle = rng.range(0, Math.PI * 2);
        const radius = Math.sqrt(rng.float());
        // Soft rim: a band's canopy thins toward its edge instead of ending on a hard ellipse contour.
        if (rng.float() < radius * radius * 0.7) continue;
        const x = cx + Math.cos(angle) * band.rx * size * radius;
        const z = cz + Math.sin(angle) * band.rz * size * radius;
        if (x < 2 || z < 2 || x > size - 2 || z > size - 2) continue;
        if (this.game.terrain.isWater(x, z) || this.game.isReserved(x, z)) continue;
        if (!this.game.pathfinder.isWalkable(x, z) || this.treeless(x, z)) continue;
        if (band.minHeight !== undefined && heightAt(x, z) < band.minHeight) continue;
        // Visual-only trunks need no stand point, so they may sit closer than the 6.5 m of a gatherable tree.
        if (trees.some((n) => distance2D(n.pos.x, n.pos.z, x, z) < 3.5)) continue;
        const variant = band.variant ?? weightedPick(rng, mix);
        if (!variant) continue;
        const slot = this.game.trees.registerVisual(
          variant,
          x,
          heightAt(x, z),
          z,
          rng.range(0.8, 1.25),
          rng.range(0, Math.PI * 2),
        );
        if (slot >= 0) {
          this.game.decorGroves.push({ slot, x, z });
          placed++;
        }
      }
    }
  }

  /**
   * Visual-only stones on the ayllu path shoulders and the stream banks. It reuses the `rock` prop
   * mesh, so the additions cost no draw call; the cap keeps the triangle delta small.
   */
  private planAylluStones(): PropPlacement[] {
    const rng = new RNG(this.game.settings.mapSeed * AYLLU_STONE_SEED + 7);
    const out: PropPlacement[] = [];
    const tryStone = (x: number, z: number, scale: number): void => {
      if (out.length >= AYLLU_STONE_LIMIT) return;
      if (this.game.terrain.isWater(x, z)) return;
      if (this.game.isReserved(x, z)) return;
      if (out.some((p) => Math.hypot(p.x - x, p.z - z) < AYLLU_STONE_MIN_GAP)) return;
      out.push({ id: 'rock', x, z, rotY: rng.range(0, Math.PI * 2), scale });
    };
    const scatter = (
      ax: number,
      az: number,
      bx: number,
      bz: number,
      spacing: number,
      offset: number,
      jitter: number,
      chance: number,
      scale: readonly [number, number],
    ): void => {
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 1) return;
      const nx = -(bz - az) / len;
      const nz = (bx - ax) / len;
      const steps = Math.max(1, Math.round(len / spacing));
      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        for (const side of [-1, 1]) {
          if (!rng.chance(chance)) continue;
          const off = offset + rng.range(0, jitter);
          tryStone(ax + (bx - ax) * t + nx * off * side, az + (bz - az) * t + nz * off * side, rng.range(...scale));
        }
      }
    };
    for (const road of this.game.missionLayout?.roads ?? []) {
      if (!road.stonePath) continue;
      const a = this.game.resolveMissionPoint(road.from);
      const b = this.game.resolveMissionPoint(road.to);
      scatter(a.x, a.z, b.x, b.z, 10, (road.width ?? 4) / 2 + 0.8, 1.2, 0.55, [0.45, 0.75]);
    }
    const river = this.game.siteDef?.heightField?.river;
    if (river) {
      for (const line of [river.path, ...(river.tributaries ?? [])]) {
        for (let i = 0; i < line.length - 1; i++) {
          const [ax, az] = line[i];
          const [bx, bz] = line[i + 1];
          scatter(ax, az, bx, bz, 4, river.halfWidth + 0.7, 1.4, 0.5, [0.5, 1.0]);
        }
      }
    }
    return out;
  }

  /** Geography-driven resource pick: profile weights, gated by height, beach, moisture and slope. */
  /**
   * Authored sites paint where woods grow: no trees on beaches, marsh or bare rock. Rendered and
   * headless terrains share TerrainData, so the simulation stays identical.
   */
  treeless(x: number, z: number): boolean {
    const size = this.game.settings.mapSize;
    for (const r of this.game.missionLayout?.site?.treeless ?? [])
      if (Math.abs(x / size - r.x) <= r.rx && Math.abs(z / size - r.z) <= r.rz) return true;
    const painted = (this.game.terrain.data as TerrainData).getAuthoredGround(x, z);
    if (!painted) return false;
    const marsh = this.game.terrain.getHeight(x, z) < this.game.terrain.waterLevel + 0.9;
    return marsh || painted[2]! > 0.45 || painted[3]! > 0.6;
  }

  pickResourceKind(rng: RNG, x: number, z: number, h: number): ResourceNode['kind'] | null {
    const w = this.game.mapProfile.resources;
    const beach = this.game.terrain.isBeach(x, z);
    const high = h > 6;
    const mid = h > 3;
    const moist = this.game.terrain.getMoisture(x, z);
    const slope = this.game.terrain.getSlope(x, z);
    const bare = this.treeless(x, z);
    const options: Array<[ResourceNode['kind'], number]> = [
      ['mine', w.mine * (high ? 2.5 : mid ? 1.5 : 0.5) * (0.6 + slope * 1.4)],
      ['tree', bare ? 0 : w.tree * (high ? 0.3 : 1) * (0.4 + moist)],
      ['well', w.well * (beach ? 0.05 : 0.8) * (0.6 + slope * 1.8) * (high ? 1.4 : 1)],
      ['berry', w.berry * (beach ? 1.2 : 0.7) * (0.5 + moist)],
    ];
    // An all-zero profile (Tarapacá's one-day battle) means "no nodes", not "a tree by default".
    const total = options.reduce((sum, [, weight]) => sum + Math.max(0, weight), 0);
    if (total <= 0) return null;
    return weightedPick(rng, options);
  }

  /** Resolve a mission point against the player/enemy base, site, canal or landmark. */
  spawnMissionRoads(): void {
    const roads = this.game.missionLayout?.roads;
    if (!roads?.length) return;
    for (const overlay of this.game.settlements.filter((s: { group: { name: string } }) =>
      s.group.name.startsWith('mission-roads'),
    )) {
      overlay.dispose();
    }
    this.game.settlements = this.game.settlements.filter(
      (s: { group: { name: string } }) => !s.group.name.startsWith('mission-roads'),
    );
    const groups = new Map<number, typeof roads>();
    for (const road of roads) {
      const width = road.width ?? 4;
      groups.set(width, [...(groups.get(width) ?? []), road]);
    }
    let index = 0;
    for (const [width, group] of groups) {
      const plan: SettlementPlan = {
        center: this.game.siteCenter ?? this.game.playerCenter(0),
        dwellings: [],
        fields: [],
        roads: group.map((road) => ({
          from: this.game.resolveMissionPoint(road.from),
          to: this.game.resolveMissionPoint(road.to),
        })),
      };
      const overlay = new SettlementOverlay(plan, this.game.terrain, { roadWidth: width });
      overlay.group.name = index === 0 ? 'mission-roads' : `mission-roads-${width}`;
      applyFowToObject(overlay.group, this.game.fowUniforms);
      this.game.scene.add(overlay.group);
      this.game.settlements.push(overlay);
      this.game.excludeGroundCoverForOverlay(overlay);
      index++;
    }
    // After the overlays' «wear» paint, so the stone mix is what the path reads as.
    for (const road of roads) {
      if (!road.stonePath) continue;
      const points = [this.game.resolveMissionPoint(road.from), this.game.resolveMissionPoint(road.to)];
      const width = road.width ?? 4;
      // A wide dirt shoulder first, then a narrower stone core: the stones read as embedded in the
      // path instead of as a stone carpet with a hard cut on both sides.
      this.game.terrain.paintPath(points, width + 2.5, 0.45);
      this.game.terrain.paintStonePath(points, Math.max(2.4, width * 0.8), 0.95);
    }
  }

  /** Register a building as a pathfinding obstacle. */
  addSettlementOverlay(plan: SettlementPlan): void {
    if (this.game.headless) return;
    // Only the roads are drawn. The planned plots stay in the plan (they keep resources and props off that
    // ground) but are not painted: a flat textured square with ribbon rows reads as a sticker, not a field,
    // so the player's chacras are the only fields on the map (as in Caral).
    const overlay = new SettlementOverlay({ ...plan, fields: [] }, this.game.terrain);
    applyFowToObject(overlay.group, this.game.fowUniforms);
    this.game.scene.add(overlay.group);
    this.game.settlements.push(overlay);
    this.game.excludeGroundCoverForOverlay(overlay);
  }

  /** Household/ritual props around a base (visual only, deterministic, no obstacles). */
  addSettlementDressing(plan: SettlementPlan, player: number, profile: SettlementDressingProfile): void {
    if (this.game.headless) return;
    const placements = planSettlementDressing(
      plan,
      this.game.settings.mapSeed * 977 + player * 31 + 7,
      this.game.terrain,
      profile,
    );
    const dressing = new SettlementDressing(
      placements,
      (x, z) => this.game.terrain.getHeight(x, z),
      DRESSING_SETS[profile].tint,
    );
    applyFowToObject(dressing.group, this.game.fowUniforms);
    this.game.scene.add(dressing.group);
    this.game.settlementDressing.push(dressing);
    // Chavín's ritual set has no kit yet; every household set (Caral and the nine culture variants) uses the
    // Caral household pieces, tinted per culture, when the batch arrives (one GLB per piece, cached per match).
    if (profile !== 'chavin') {
      void loadDressingKit()
        .then((kit) => {
          if (dressing.attachKit(kit)) applyFowToObject(dressing.group, this.game.fowUniforms);
        })
        .catch((error) => console.warn('[props-kit] settlement dressing failed to load', error));
    }
  }

  /** Áspero's fishing camps on the beach (visual only, deterministic, no obstacles), drawn with the prop kit. */
  private addAsperoShore(base: { x: number; z: number }): void {
    if (this.game.headless) return;
    const placements = planAsperoShore(this.game.settings.mapSeed, base, this.caralValleyQuery());
    if (!placements.length) return;
    const dressing = new SettlementDressing(placements, (x, z) => this.game.terrain.getHeight(x, z), 0xffffff);
    dressing.group.name = 'aspero-shore';
    applyFowToObject(dressing.group, this.game.fowUniforms);
    this.game.scene.add(dressing.group);
    this.game.settlementDressing.push(dressing);
    void loadDressingKit()
      .then((kit) => {
        if (dressing.attachKit(kit)) applyFowToObject(dressing.group, this.game.fowUniforms);
      })
      .catch((error) => console.warn('[props-kit] Áspero shore failed to load', error));
  }

  caralValleyQuery(): CaralValleyQuery {
    return {
      isWater: (px, pz) => this.game.terrain.isWater(px, pz),
      isBuildable: (px, pz) => this.game.terrain.isBuildable(px, pz),
      getSlope: (px, pz) => this.game.terrain.getSlope(px, pz),
      isReserved: (px, pz) => this.game.isReserved(px, pz),
      isWalkable: (px, pz) => this.game.pathfinder.isWalkable(px, pz),
      getHeight: (px, pz) => this.game.terrain.getHeight(px, pz),
      getMoisture: (px, pz) => this.game.terrain.getMoisture(px, pz),
      isBlocked: (px, pz) =>
        [...(this.game.siteDef?.blockers ?? []), ...CARAL_KIT_BLOCKERS].some(
          (blocker: { x: number; z: number; w: number; d: number }) =>
            Math.abs(px - blocker.x) <= blocker.w / 2 + 1 && Math.abs(pz - blocker.z) <= blocker.d / 2 + 1,
        ),
      isOccupied: (px, pz) =>
        [...(this.game.siteDef?.blockers ?? []), ...CARAL_KIT_BLOCKERS].some(
          (blocker: { x: number; z: number; w: number; d: number }) =>
            Math.abs(px - blocker.x) <= blocker.w / 2 + 3 && Math.abs(pz - blocker.z) <= blocker.d / 2 + 3,
        ) ||
        [...this.game.resourceNodes.values()].some(
          (node: { pos: { x: number; z: number }; kind: string; dead: boolean; navRadius: number }) =>
            !node.dead &&
            Math.hypot(node.pos.x - px, node.pos.z - pz) <
              (node.kind === 'tree' ? 7.2 : Math.max(2.8, node.navRadius + 2.4)),
        ),
    };
  }

  planCaralValleyAt(x: number, z: number): CaralValleyPlan {
    return planCaralValley(
      this.game.settings.mapSeed * 97 + 31,
      { x, z },
      this.caralValleyQuery(),
      this.caralValleySiteTarget() ?? undefined,
    );
  }

  /** Recompute the decorative pieces once the base, resources and buildings are in place. */
  refreshCaralValleyScenery(x: number, z: number, plan: CaralValleyPlan): CaralValleyPlan {
    return {
      ...plan,
      ...planCaralValleyScenery(
        this.game.settings.mapSeed * 97 + 31,
        { x, z },
        this.caralValleySiteTarget() ?? undefined,
        plan.fields,
        this.caralValleyQuery(),
      ),
    };
  }

  /** Caral's cane brakes and reed beds, planned once from the seed and the terrain (`planCaralReedBeds`). */
  caralReedBeds(base: { x: number; z: number }): CaralReedBed[] {
    this.game.caralReedBeds ??= planCaralReedBeds(this.game.settings.mapSeed, base, this.caralValleyQuery());
    return this.game.caralReedBeds;
  }

  /** Open ground just west of the Anfiteatro, derived from the authored proxy. */
  caralValleySiteTarget(): { x: number; z: number } | null {
    const anf = this.game.siteDef?.heritageProxies.find(
      (p: { id: string; x: number; w: number; z: number }) => p.id === 'caral_anfiteatro',
    );
    return anf ? { x: anf.x - anf.w / 2 - 4, z: anf.z } : null;
  }

  /**
   * The riverside approach paths (painted) and the riparian groves. The groves are real trees, resource nodes
   * the workers can fell like any other: they are spawned on a new game, headless too, and a loaded save
   * already holds them among its nodes (`spawnGroves: false`).
   */
  addCaralValley(x: number, z: number, spawnGroves = true): void {
    const initial: CaralValleyPlan = this.game.caralValleyPlan ?? this.planCaralValleyAt(x, z);
    const planned = this.caralValleyDrawn ? initial : this.refreshCaralValleyScenery(x, z, initial);
    // Obstacles can still appear between the plan and this pass (the opening base is built in several
    // steps). Keep the final plan equal to what is actually drawn, never a tree on a blocked cell.
    const groves = planned.groves.filter((grove) => this.game.pathfinder.isWalkable(grove.x, grove.z));
    const valley = groves.length === planned.groves.length ? planned : { ...planned, groves };
    this.game.caralValleyPlan = valley;
    this.game.caralValleyBase ??= { x, z };
    if (!this.caralValleyDrawn) {
      this.caralValleyDrawn = true;
      // Approaches are painted channels in the terrain splat, the same mechanism as settlement roads;
      // they add no ribbon, collision or pathfinding entry.
      if (!this.game.headless) {
        for (const approach of valley.approaches) this.game.terrain.paintTrail(approach.points, approach.width, 0.98);
      }
      // Algarrobos and willows of the riparian forest: wood like the valley's other trees, with their species.
      if (spawnGroves) {
        for (const grove of valley.groves) {
          const node = new ResourceNode('tree', grove.x, grove.z, CARAL_GROVE_TREE_WOOD);
          node.variant = grove.species;
          node.pos.y = this.game.terrain.getHeight(grove.x, grove.z);
          this.game.attachResourceNode(
            node,
            this.game.mapProfile.baseMapType,
            this.game.trees,
            this.game.mapProfile.vegetation.variants,
          );
          this.game.resourceNodes.set(node.id, node);
          this.game.registerResourceObstacle(node.id, grove.x, grove.z, 'tree');
        }
        // The cane brakes and reed beds along the Supe: fibre for the quincha and the shicras.
        for (const bed of this.caralReedBeds(this.game.caralValleyBase ?? { x, z })) {
          const node = new ResourceNode('tree', bed.x, bed.z, CARAL_REED_BED_FIBRE);
          node.reed = bed.species;
          node.pos.y = this.game.terrain.getHeight(bed.x, bed.z);
          this.game.attachResourceNode(node, this.game.mapProfile.baseMapType, this.game.trees);
          this.game.resourceNodes.set(node.id, node);
          this.game.registerResourceObstacle(node.id, bed.x, bed.z, 'tree');
        }
      }
    }
    if (this.game.headless) return;
    // The valley plots are painted fertile ground in the authored terrain (scripts/build_caral_heightmap.py),
    // not decals: the plan only keeps their ground free of resources. The approach paths and groves are
    // the decoration; no field overlay is drawn on this map.
    if (this.game.siteDef?.environs?.valley === 'caral') return;
    if (!valley.fields.length && !valley.roads.length) return;
    const overlay = new SettlementOverlay(
      { center: { x, z }, dwellings: [], fields: valley.fields, roads: valley.roads },
      this.game.terrain,
      { roadWidth: CARAL_VALLEY_PATH_WIDTH, fieldBorders: true },
    );
    overlay.group.name = 'caral-valley';
    applyFowToObject(overlay.group, this.game.fowUniforms);
    this.game.scene.add(overlay.group);
    this.game.settlements.push(overlay);
    this.game.excludeGroundCoverForOverlay(overlay);
  }
}
