import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { isKnownPhase, phaseOrder, standsAt, type SitePhasePlan } from '../model/defs/sitePhases';
import {
  TAMBOTOCO_CAVE,
  TAMBOTOCO_CAVE_YAW,
  TAMBOTOCO_HILL,
  TAMBOTOCO_BRIDGES,
  TAMBOTOCO_CANCHAS,
  TAMBOTOCO_FIELDS,
  TAMBOTOCO_INTICANCHA,
  TAMBOTOCO_INTICANCHA_HUTS,
  TAMBOTOCO_PATHS,
  TAMBOTOCO_PLAZA_RADIUS,
  TAMBOTOCO_SHRINE,
  TAMBOTOCO_SHRINE_HUTS,
  TAMBOTOCO_SUMMIT_RADIUS,
  TAMBOTOCO_TAMBO_HUTS,
  TAMBOTOCO_TERRACES,
  TAMBOTOCO_VILLAGES,
  TAMBOTOCO_YARD_RADIUS,
  type AylluHut,
} from '../model/defs/tambotocoLayout';
import { hutApex } from '../model/defs/tambotocoCity';
import {
  AYLLU,
  ageSurface,
  ayarOffering,
  caveHill,
  HUACA_SHOULDERS,
  plazaJars,
  retainingTerrace,
  shrineOfferings,
  shrineStone,
  stoneBridge,
  stonePath,
  summitHuaca,
  surfaceDetail,
  terracedField,
  troddenYard,
  fieldCairn,
  villageDressing,
  type Parts,
  type SurfaceFamily,
} from './aylluKit';
import { getGeneratedMaterial } from './Biomes';
import { breakTiles } from './architectureKit';
import { isNaturalLook, naturalFootpath } from './naturalLook';
import { discStroke, pathStroke, type TroddenGround } from './TroddenGround';
import type { Particles } from './Particles';

const PHASE_CAVE = 'cave';
const PHASE_TAMBO = 'tambo';
const PHASE_SHRINE = 'huanacaure';
const PHASE_INTICANCHA = 'inticancha';
const PHASE_FOUNDED = 'fundada';

/** Families without a generated detail map; they also drop out at strategic zoom. */
const NO_DETAIL_FAMILIES: ReadonlySet<SurfaceFamily> = new Set(['crops', 'cropsWet', 'people']);

/** Surface families that add nothing readable to the shadow silhouette (see `addPhase`). */
const NO_SHADOW_FAMILIES: ReadonlySet<SurfaceFamily> = new Set(['crops', 'cropsWet', 'people', 'wood']);
/** The late Inticancha phases also drop plaster, earth and loose rock to stay inside the 360-call cap. */
const NO_SHADOW_FAMILIES_LATE: ReadonlySet<SurfaceFamily> = new Set([
  ...NO_SHADOW_FAMILIES,
  'earth',
  'rock',
  'plaster',
]);

/**
 * The photographed set of each family under natural light, with the lift that keeps the vertex colours' brightness
 * under it. The floors take the mission's own trodden earth instead.
 */
const NATURAL_SETS: Partial<Record<SurfaceFamily, { set: string; lift: number }>> = {
  stone: { set: 'wall_pirca', lift: 5 },
  rock: { set: 'plaster_hand', lift: 1.3 },
  earth: { set: 'plaster_detail', lift: 1 },
  plaster: { set: 'plaster_hand', lift: 1.05 },
};

interface LifeSource {
  readonly x: number;
  readonly z: number;
  readonly y: number;
  readonly phase: string;
  readonly kind: 'smoke' | 'fire';
}

interface PhaseGroup {
  readonly phase: string;
  readonly group: THREE.Group;
}

/**
 * The ayllu ground of the Tambotoco mission: the cave mouth, Huanacaure's rock and offerings, the three valley
 * hamlets' yards and fields, Inticancha's plaza and yards, and the paths. No drawn people: whoever stands
 * in the valley is a unit.
 * The buildings themselves are Killke kit pieces (`tambotocoCity.ts`); this layer keeps the continuous
 * ground, the hill of the three windows, the huaca and the life particles, all sampling the terrain vertex by vertex.
 * Positions live in `model/defs/tambotocoLayout.ts`.
 */
export class AylluSite {
  readonly group = new THREE.Group();
  private readonly phases: PhaseGroup[] = [];
  private readonly life: LifeSource[] = [];
  private readonly materials = new Map<SurfaceFamily, THREE.MeshStandardMaterial>();
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly heroRoot = new THREE.Group();
  private readonly caveRoot = new THREE.Group();
  private readonly huacaRoot = new THREE.Group();
  private phase = PHASE_CAVE;
  private detailVisible = true;

  constructor(
    parent: THREE.Object3D,
    private readonly heightAt: (x: number, z: number) => number,
    private readonly baseY: number,
    private readonly plan: SitePhasePlan,
    /** The ground people wear, under natural light: the paths are walked earth, not strips of slabs. */
    private readonly trodden: TroddenGround | null = null,
  ) {
    this.group.name = 'ayllu_site';
    // Everything is built here, with no asset to wait for: the capture scripts read this flag.
    this.group.userData.heroesReady = true;
    parent.add(this.group);
    this.heroRoot.name = 'ayllu_hero';
    this.caveRoot.name = 'ayllu_hero_cave';
    this.huacaRoot.name = 'ayllu_hero_huaca';
    this.heroRoot.add(this.caveRoot, this.huacaRoot);
    this.group.add(this.heroRoot);
    const ground = (x: number, z: number): number => this.heightAt(x, z) - baseY;

    const caveParts: Parts = [];
    const caveHero: Parts = [];
    caveHill(caveHero, TAMBOTOCO_CAVE.x, TAMBOTOCO_CAVE.z, TAMBOTOCO_CAVE_YAW, TAMBOTOCO_HILL, ground);
    this.addHeroParts('cave', caveHero);
    // No huts at the cave: the Ayar leave it with nothing built, and their workers raise the first camp.
    // Two fires before the windows, clear of the three openings.
    for (const along of [-2.7, 2.7]) {
      const ahead = TAMBOTOCO_HILL.depth + 1.5;
      const x = TAMBOTOCO_CAVE.x + Math.cos(TAMBOTOCO_CAVE_YAW) * along + Math.sin(TAMBOTOCO_CAVE_YAW) * ahead;
      const z = TAMBOTOCO_CAVE.z - Math.sin(TAMBOTOCO_CAVE_YAW) * along + Math.cos(TAMBOTOCO_CAVE_YAW) * ahead;
      this.life.push({ x, z, y: this.heightAt(x, z) + 0.4, phase: PHASE_CAVE, kind: 'fire' });
    }
    // Huanacaure is a summit with a huaca older than the Ayar: nothing built, only rock, bare ground and offerings.
    const summit = TAMBOTOCO_SHRINE;
    summitHuaca(caveParts, summit.x, summit.z, ground);
    shrineOfferings(caveParts, summit.x, summit.z, ground);
    if (!trodden) troddenYard(caveParts, summit.x, summit.z, TAMBOTOCO_SUMMIT_RADIUS, ground);
    for (const h of TAMBOTOCO_SHRINE_HUTS) this.smoke(h, ground, PHASE_CAVE);
    // The tambo at Tambo Quiro smokes once Act I's work turn has raised it.
    for (const h of TAMBOTOCO_TAMBO_HUTS) this.smoke(h, ground, PHASE_TAMBO);
    for (const village of TAMBOTOCO_VILLAGES) {
      for (const h of village.huts) this.smoke(h, ground, PHASE_CAVE);
      // The household detail (loom, jars) and the field cairn merge into the stone/earth families: triangles
      // only, no draw call. E7 had reverted them at 842 triangles of late headroom; the late view now has ~90k.
      villageDressing(caveParts, village.x, village.z, ground, 'village', true, undefined, true);
      terracedField(caveParts, village.field, ground);
      fieldCairn(caveParts, village.field, ground);
    }
    if (!trodden)
      for (const path of TAMBOTOCO_PATHS.filter((p) => p.since === 'cave')) stonePath(caveParts, path, ground);
    for (const bridge of TAMBOTOCO_BRIDGES) stoneBridge(caveParts, bridge, ground);
    this.addPhase(PHASE_CAVE, caveParts);

    // Ayar Uchu's stone appears on the older huaca when he sits on it: the phase is the deed, not a label.
    const shrineParts: Parts = [];
    shrineStone(shrineParts, summit.x, summit.z + HUACA_SHOULDERS.z, ground(summit.x, summit.z) + HUACA_SHOULDERS.y);
    ayarOffering(shrineParts, summit.x, summit.z + 2.6, ground);
    this.addHeroParts('huaca', shrineParts);
    this.life.push({
      x: summit.x,
      z: summit.z + 4.2,
      y: this.heightAt(summit.x, summit.z + 4.2) + 0.3,
      phase: PHASE_SHRINE,
      kind: 'fire',
    });

    // Inticancha in two steps. Tracing it bares the plaza and the four yards (the House of the Sun is a kit piece);
    // the living settlement (terraces, fields, fire) appears once the four quarters stand, never before the
    // ayllus have built anything.
    const plaza = TAMBOTOCO_INTICANCHA;
    const inticancha: Parts = [];
    if (!trodden) {
      troddenYard(inticancha, plaza.x, plaza.z, TAMBOTOCO_PLAZA_RADIUS, ground);
      for (const { dx, dz } of TAMBOTOCO_CANCHAS) troddenYard(inticancha, dx, dz, TAMBOTOCO_YARD_RADIUS, ground);
    }
    const plazaPath = TAMBOTOCO_PATHS.find((p) => p.since === 'inticancha');
    if (plazaPath && !trodden) stonePath(inticancha, plazaPath, ground);
    this.addPhase(PHASE_INTICANCHA, inticancha, false);

    const founded: Parts = [];
    for (const terrace of TAMBOTOCO_TERRACES) retainingTerrace(founded, terrace, ground);
    for (const f of TAMBOTOCO_FIELDS) {
      terracedField(founded, f, ground);
      fieldCairn(founded, f, ground);
    }
    plazaJars(founded, plaza.x, plaza.z, TAMBOTOCO_PLAZA_RADIUS, ground);
    for (const h of TAMBOTOCO_INTICANCHA_HUTS) this.smoke(h, ground, PHASE_FOUNDED);
    villageDressing(
      founded,
      plaza.x - 6.4,
      plaza.z + 4.4,
      ground,
      'village',
      false,
      ground(plaza.x - 6.4, plaza.z + 4.4),
      true,
    );
    // The fire burns on the yard's own hearth.
    const hearth = { x: plaza.x - 5.8, z: plaza.z + 4.8 };
    this.life.push({ ...hearth, y: this.heightAt(hearth.x, hearth.z) + 0.3, phase: PHASE_FOUNDED, kind: 'fire' });
    this.addPhase(PHASE_FOUNDED, founded);

    this.setPhase(this.plan.initial);
  }

  /** Register the smoke of a kit hut at its roof apex; the kit draws the piece itself. */
  private smoke(h: AylluHut, ground: (x: number, z: number) => number, phase: string): void {
    if (!h.smoke) return;
    this.life.push({
      x: h.x,
      z: h.z,
      y: this.baseY + ground(h.x, h.z) + hutApex(h) - 0.08,
      phase,
      kind: 'smoke',
    });
  }

  /** One material per surface family; the generated detail set breaks the flat faces. */
  private materialFor(family: SurfaceFamily): THREE.MeshStandardMaterial {
    let material = this.materials.get(family);
    if (material) return material;
    const detail = surfaceDetail(family);
    const textured = !NO_DETAIL_FAMILIES.has(family);
    material = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: detail.roughness,
      metalness: 0,
      map: textured ? detail.map : null,
      normalMap: textured ? detail.normalMap : null,
      normalScale: new THREE.Vector2(detail.normalScale, detail.normalScale),
    });
    const natural = isNaturalLook() ? NATURAL_SETS[family] : undefined;
    const set = natural && getGeneratedMaterial(natural.set);
    if (natural && set) {
      material.map = set.diffuse;
      material.color.setScalar(natural.lift);
      if (set.normal) {
        material.normalMap = set.normal;
        material.normalScale.setScalar(0.8);
      }
      if (family === 'earth') {
        const earth = new THREE.Color(naturalFootpath());
        const { r, g, b } = AYLLU.packedEarth;
        material.color.setRGB(earth.r / r, earth.g / g, earth.b / b);
        breakTiles(material);
      }
    }
    this.materials.set(family, material);
    return material;
  }

  /** One group per phase; the meshes inside are split by place so frustum culling can drop them. */
  private phaseGroup(phase: string): THREE.Group {
    const existing = this.phases.find((entry) => entry.phase === phase);
    if (existing) return existing.group;
    const group = new THREE.Group();
    group.name = `ayllu:${phase}`;
    this.group.add(group);
    this.phases.push({ phase, group });
    return group;
  }

  /**
   * Merge one place of one phase per surface family. A single merged mesh per phase had a bounding
   * box across the whole 256 m site, so the cave drew the valley hamlets and the shadow pass with it.
   */
  private addPhase(phase: string, parts: Parts, castShadow = true): void {
    if (!parts.length) return;
    // Crops, villagers and wood add nothing to the shadow silhouette. The late Inticancha phases
    // also drop plaster/earth/rock; the cave and shrine keep their rock and earth shadows.
    const noShadow =
      phase === PHASE_INTICANCHA || phase === PHASE_FOUNDED ? NO_SHADOW_FAMILIES_LATE : NO_SHADOW_FAMILIES;
    this.addMergedParts(this.phaseGroup(phase), `ayllu:${phase}`, parts, castShadow, noShadow);
  }

  /** The hill and the huaca hang from their own roots: they are the site's landmarks, not a phase's dressing. */
  private addHeroParts(kind: 'cave' | 'huaca', parts: Parts): void {
    const group = kind === 'cave' ? this.caveRoot : this.huacaRoot;
    this.addMergedParts(group, `ayllu:hero:${kind}`, parts, true, NO_SHADOW_FAMILIES);
  }

  private addMergedParts(
    group: THREE.Group,
    name: string,
    parts: Parts,
    castShadow: boolean,
    noShadow: ReadonlySet<SurfaceFamily>,
  ): void {
    // Each sown plot is a mesh of its own: together their plants would be drawn from anywhere in the valley.
    const batches = new Map<string, { family: SurfaceFamily; geometries: THREE.BufferGeometry[] }>();
    for (const geometry of parts) {
      const family = (geometry.userData.surface as SurfaceFamily | undefined) ?? 'stone';
      const key = `${family}|${(geometry.userData.plot as string | undefined) ?? ''}`;
      const batch = batches.get(key);
      if (batch) batch.geometries.push(geometry);
      else batches.set(key, { family, geometries: [geometry] });
    }
    for (const { family, geometries } of batches.values()) {
      const merged = mergeGeometries(geometries, false);
      geometries.forEach((g) => g.dispose());
      if (!merged) continue;
      // Bake contact AO and macro colour variation into the merged surface: a single material and
      // draw call per family, but the wall bases, roof edges and paved floors stop reading flat.
      // The ground callback is essential: the site uses absolute terrain heights, so a fixed Y would
      // never find the footing on the Pacaritambo slope.
      if (!NO_DETAIL_FAMILIES.has(family)) {
        ageSurface(merged, (x, z) => this.heightAt(x, z) - this.baseY);
      }
      const mesh = new THREE.Mesh(merged, this.materialFor(family));
      mesh.name = `${name}:${family}`;
      mesh.userData.family = family;
      mesh.castShadow = castShadow && !noShadow.has(family);
      mesh.receiveShadow = true;
      group.add(mesh);
      this.geometries.push(merged);
    }
  }

  /** Strategic-zoom LOD: the tiny crop rows vanish before the site reads as a blob. */
  updateLod(zoom: number): void {
    const detail = zoom < 82;
    if (detail === this.detailVisible) return;
    this.detailVisible = detail;
    for (const phase of this.phases) {
      for (const child of phase.group.children) {
        const family = child.userData.family as SurfaceFamily | undefined;
        if (family && NO_DETAIL_FAMILIES.has(family)) child.visible = detail;
      }
    }
  }

  /** Show the pieces whose phase has been reached; the order is the site plan's, not the engine's. */
  setPhase(phase: string): void {
    this.phase = isKnownPhase(this.plan, phase) ? phase : this.plan.initial;
    for (const entry of this.phases) {
      entry.group.visible = phaseOrder(this.plan, entry.phase) <= phaseOrder(this.plan, this.phase);
    }
    this.huacaRoot.visible = standsAt(PHASE_SHRINE, this.phase, this.plan);
    this.wearGround();
  }

  /** The paths, the bare summit, and the earth of the plaza and the four yards with the ways between them. */
  private wearGround(): void {
    if (!this.trodden) return;
    const traced = standsAt(PHASE_INTICANCHA, this.phase, this.plan);
    this.trodden.set('ayllu_ground', [
      ...TAMBOTOCO_PATHS.filter((p) => standsAt(p.since, this.phase, this.plan)).map((p) =>
        pathStroke(p.points, p.width * 1.7, 0.9),
      ),
      discStroke(TAMBOTOCO_SHRINE, TAMBOTOCO_SUMMIT_RADIUS, 3, 0.8),
      ...(traced
        ? [
            discStroke(TAMBOTOCO_INTICANCHA, TAMBOTOCO_PLAZA_RADIUS, 2.6, 0.9),
            ...TAMBOTOCO_CANCHAS.flatMap(({ dx, dz }) => [
              discStroke({ x: dx, z: dz }, TAMBOTOCO_YARD_RADIUS, 2.2, 0.85),
              pathStroke([TAMBOTOCO_INTICANCHA, { x: dx, z: dz }], 2.4, 0.85),
            ]),
          ]
        : []),
    ]);
  }

  /**
   * Emit one cooking puff or altar flame near the camera, round-robin. Called from `Game.updateCityLife`
   * (the same presentation path as Caral), so the site inherits its distance cap and quiet phases.
   */
  updateLife(
    focus: { x: number; z: number },
    particles: Particles,
    lifeTurn: number,
    visibleAt: (x: number, z: number) => boolean,
  ): void {
    const nearby = this.life.filter(
      (s) =>
        phaseOrder(this.plan, s.phase) <= phaseOrder(this.plan, this.phase) &&
        Math.hypot(s.x - focus.x, s.z - focus.z) < 55 &&
        visibleAt(s.x, s.z),
    );
    if (!nearby.length) return;
    const emit = (source: LifeSource, count: number): void => {
      particles.emit({
        x: source.x,
        y: source.y,
        z: source.z,
        count,
        color: source.kind === 'fire' ? 0xff8a2a : 0x9a9488,
        kind: source.kind,
        speed: source.kind === 'fire' ? 0.45 : 0.7,
        life: source.kind === 'fire' ? 0.8 : 4,
        size: source.kind === 'fire' ? 0.5 : 0.7,
        grow: source.kind === 'fire' ? 1 : 1.3,
        spread: source.kind === 'fire' ? 0.3 : 0.5,
      });
    };
    // Every nearby altar burns; two huts smoke per tick so the hamlet reads alive from the camera.
    for (const source of nearby) if (source.kind === 'fire') emit(source, 1);
    const smokes = nearby.filter((s) => s.kind === 'smoke');
    if (smokes.length) {
      emit(smokes[lifeTurn % smokes.length]!, 1);
      emit(smokes[(lifeTurn + 1) % smokes.length]!, 1);
    }
  }

  /** Show the canal's effect on the crops: a visible wet-green shift when the acequia is flowing. */
  setIrrigated(wet: boolean): void {
    const crops = this.materials.get('cropsWet');
    if (crops) crops.color.setHex(wet ? 0xd8f0c4 : 0xffffff);
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const g of this.geometries) g.dispose();
    this.geometries.length = 0;
    for (const material of this.materials.values()) material.dispose();
    this.materials.clear();
  }
}
