import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CivDef, ArchStyle, EmblemId } from './defs/civs';
import { ModelSpec } from './defs/units';
import { BuildingKind, CivId, Era } from '../core/types';
import { ERA_DEFS } from './defs/eras';
import { HUMAN_HAIR, HUMAN_SKIN, type PersonGender } from './defs/people';
import {
  isColonialAndeanProfile,
  usesAndeanArchitecture,
  type HistoricalArchitectureProfile,
  type SilhouetteMotif,
  type WallMaterial,
  type RoofMaterial,
} from './defs/architecture';
import type { LandmarkId } from './defs/landmarks';
import type { CaralCityPlan } from './defs/setpieces';
import { mixHex, rotateXZ } from '../util/math';
import { scaleUv } from '../util/uv';
import { MaterialTex } from '../rendering/Textures';
import { getGeneratedMaterial } from '../rendering/Biomes';
import { CHAVIN_MAIZE, CROP_STEP, PREINCA_FIELD, cropParts, type CropId } from './preincaCrops';
import { CAMP_CLOTH, CAMP_TENT, CHIEFS_TENT, tentCloth, tentDoor, tentFlap, type TentSize } from './campTent';
import { MASONRY_LIFT, applyArchTone, isNaturalLook, thatchTone, wallSet } from '../rendering/naturalLook';

/** Procedural texture types available for materials. */
type TexKind =
  | 'wood'
  | 'brick'
  | 'stone'
  | 'concrete'
  | 'metal'
  | 'metalDark'
  | 'metalWarm'
  | 'roof'
  | 'cloth'
  | 'textile'
  | 'leather'
  | 'dirt'
  // building materials (walls / foundations / roofs), by architectural style
  | 'adobe'
  | 'cutstone'
  | 'megalith'
  | 'fieldstone'
  | 'plaster'
  | 'thatch'
  | 'flatstone'
  | 'flatmetal'
  // historical Andean textiles (uncu patterns), per civilization
  | 'textile_inca'
  | 'textile_wari'
  | 'textile_tiahuanaco'
  | 'textile_moche'
  | 'textile_chavin'
  | 'textile_paracas'
  | 'textile_nazca'
  | 'textile_chimu';

export interface BuildContext {
  era: Era;
  civ: CivDef;
  playerColor: THREE.Color;
  /** Historical architecture profile of `civ` in this period (drives materials/structure). */
  arch: HistoricalArchitectureProfile;
  /** True while building the authored Caral set-piece mission. */
  caralSetpiece?: boolean;
  /** The late city (Caral Act IV): the fields sow a little maize. */
  caralLate?: boolean;
  /** Mission id, used by the Inca 1536/1572 vs 1780 outfit choice. */
  missionId?: string;
  /** Mission-scoped building visuals (e.g. Miraflores' earthwork redoubts instead of the stone fortress). */
  buildingModels?: Partial<Record<BuildingKind, ModelSpec>>;
}

const sharedGeo: Record<string, THREE.BufferGeometry> = {};
function cachedGeo<T extends THREE.BufferGeometry>(key: string, make: () => T): T {
  if (!sharedGeo[key]) sharedGeo[key] = make();
  return sharedGeo[key] as T;
}

/** Geometries with baked colour × AO, memoized by source geometry uuid + part colour. */
const bakedGeoCache = new Map<string, THREE.BufferGeometry>();
/** Materials shared by appearance (so equal parts can be merged into one draw). */
const matCache = new Map<string, THREE.MeshStandardMaterial>();

interface MatOpts {
  metalness?: number;
  roughness?: number;
  emissive?: number | string;
  emissiveIntensity?: number;
  opacity?: number;
  transparent?: boolean;
  flatShading?: boolean;
  /** Procedural texture to apply over the base color. */
  tex?: TexKind;
  /** UV repeat scale (1 = automatic). */
  texScale?: number;
  /** Apply a subtle normal map (on by default when there is a texture). */
  normal?: boolean;
}

/** PBR settings per texture type (intentional contrast). */
const TEX_DEFAULTS: Record<TexKind, { roughness: number; metalness: number }> = {
  wood: { roughness: 0.92, metalness: 0 },
  brick: { roughness: 0.95, metalness: 0 },
  stone: { roughness: 0.9, metalness: 0.05 },
  concrete: { roughness: 0.92, metalness: 0.02 },
  metal: { roughness: 0.35, metalness: 0.75 },
  metalDark: { roughness: 0.5, metalness: 0.7 },
  metalWarm: { roughness: 0.4, metalness: 0.6 },
  roof: { roughness: 0.85, metalness: 0.05 },
  cloth: { roughness: 0.95, metalness: 0 },
  textile: { roughness: 0.95, metalness: 0 },
  leather: { roughness: 0.8, metalness: 0 },
  dirt: { roughness: 0.98, metalness: 0 },
  adobe: { roughness: 0.95, metalness: 0 },
  cutstone: { roughness: 0.9, metalness: 0.05 },
  megalith: { roughness: 0.95, metalness: 0.05 },
  fieldstone: { roughness: 0.95, metalness: 0.03 },
  plaster: { roughness: 0.9, metalness: 0 },
  thatch: { roughness: 0.98, metalness: 0 },
  flatstone: { roughness: 0.92, metalness: 0.03 },
  flatmetal: { roughness: 0.45, metalness: 0.6 },
  textile_inca: { roughness: 0.95, metalness: 0 },
  textile_wari: { roughness: 0.95, metalness: 0 },
  textile_tiahuanaco: { roughness: 0.95, metalness: 0 },
  textile_moche: { roughness: 0.95, metalness: 0 },
  textile_chavin: { roughness: 0.95, metalness: 0 },
  textile_paracas: { roughness: 0.95, metalness: 0 },
  textile_nazca: { roughness: 0.95, metalness: 0 },
  textile_chimu: { roughness: 0.95, metalness: 0 },
};

/** Mapping of procedural type -> AI-generated PBR material (if present). */
const TEX_GEN: Partial<Record<TexKind, string>> = {
  wood: 'wood',
  roof: 'tile',
  adobe: 'wall_adobe',
  brick: 'wall_brick',
  cutstone: 'wall_cutstone',
  megalith: 'wall_megalith',
  fieldstone: 'wall_fieldstone',
  plaster: 'plaster_detail',
  concrete: 'wall_concrete',
  thatch: 'roof_thatch',
  flatstone: 'roof_flatstone',
  flatmetal: 'roof_flatmetal',
  textile: 'textile',
  textile_inca: 'textile_inca',
  textile_wari: 'textile_wari',
  textile_tiahuanaco: 'textile_tiahuanaco',
  textile_moche: 'textile_moche',
  textile_chavin: 'textile_chavin',
  textile_paracas: 'textile_paracas',
  textile_nazca: 'textile_nazca',
  textile_chimu: 'textile_chimu',
};

/**
 * Shared material for a set of parts. The part's own colour is baked into vertex
 * colours (see `bakeVertexAO`), so `color` is not part of the key: parts that
 * differ only by colour collapse into a single material and one merged mesh.
 */
/** How far the photographed tile is turned and faded under natural light, as in the kits' roofs. */
const OLD_CLAY = { saturation: 0.36, hue: 12 } as const;

function mat(opts: MatOpts = {}): THREE.MeshStandardMaterial {
  const key = `${opts.metalness ?? ''}|${opts.roughness ?? ''}|${opts.emissive ?? ''}|${opts.emissiveIntensity ?? ''}|${opts.opacity ?? ''}|${opts.transparent ? 1 : 0}|${opts.flatShading ? 1 : 0}|${opts.tex ? wallSet(TEX_GEN[opts.tex] ?? opts.tex) : ''}|${opts.tex ?? ''}|${opts.normal ?? ''}`;
  const cached = matCache.get(key);
  if (cached) return cached;
  const m = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    metalness: opts.metalness ?? 0.15,
    roughness: opts.roughness ?? 0.75,
    emissive: opts.emissive !== undefined ? opts.emissive : 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 1,
    opacity: opts.opacity ?? 1,
    transparent: opts.transparent ?? false,
    flatShading: opts.flatShading ?? false,
  });
  if (opts.tex) {
    const masonry = opts.tex === 'stone' && isNaturalLook();
    if (masonry) m.color.setScalar(MASONRY_LIFT);
    const genKey = masonry ? opts.tex : TEX_GEN[opts.tex];
    const gen = genKey ? getGeneratedMaterial(wallSet(genKey)) : null;
    if (gen) {
      // AI-generated PBR material (wood/adobe/tile)
      m.map = gen.diffuse;
      if (opts.roughness === undefined) m.roughness = 0.9;
      if (opts.metalness === undefined) m.metalness = 0.02;
      if (opts.normal !== false && gen.normal) {
        m.normalMap = gen.normal;
        m.normalScale = new THREE.Vector2(0.8, 0.8);
      }
      if (gen.roughness) {
        m.roughnessMap = gen.roughness;
        m.roughness = 1;
      }
    } else {
      const defaults = TEX_DEFAULTS[opts.tex] ?? TEX_DEFAULTS.metal;
      const base = (MaterialTex as unknown as Record<string, () => THREE.CanvasTexture>)[opts.tex]();
      m.map = base;
      if (opts.roughness === undefined) m.roughness = defaults.roughness;
      if (opts.metalness === undefined) m.metalness = defaults.metalness;
      if (opts.normal !== false) {
        m.normalMap = MaterialTex.normal(7);
        m.normalScale = new THREE.Vector2(0.7, 0.7);
      }
    }
  }
  // The photographed tile is red all through: a tint cannot make it the brown of old clay.
  if (opts.tex === 'roof' && isNaturalLook()) {
    applyArchTone(m, OLD_CLAY.saturation, OLD_CLAY.hue);
    m.userData.oldClay = true;
  }
  // The smooth twin of a flat-shaded material (see unflatten in mergeStaticParts).
  if (opts.flatShading) m.userData.smoothOpts = { ...opts, flatShading: false };
  matCache.set(key, m);
  return m;
}

interface PartOpts extends MatOpts {
  x?: number;
  y?: number;
  z?: number;
  ry?: number;
  rx?: number;
  rz?: number;
  /** Boxes only: plain corners (12 triangles) instead of the rounded box, on the same material. */
  sharp?: boolean;
}

/** The colour a part bakes: natural light's thatch set brings the straw colour, so the part only shades it. */
function partColor(color: string, o: PartOpts): string {
  return o.tex === 'thatch' && isNaturalLook() ? thatchTone(color) : color;
}

/** Walls whose stones keep one size under natural light, whatever the box they face. */
const LAID_TEX: ReadonlySet<TexKind> = new Set<TexKind>(['stone', 'fieldstone', 'cutstone', 'plaster']);
/** Width of one tile of masonry, in model units. */
const LAID_TILE = 2;

/** Project the UVs of a box from its own faces at a fixed scale, so courses run level and never stretch. */
function layUv(g: THREE.BufferGeometry, tile: number): void {
  const at = g.getAttribute('position');
  const normal = g.getAttribute('normal');
  const uv = g.getAttribute('uv');
  for (let i = 0; i < at.count; i++) {
    const nx = Math.abs(normal.getX(i));
    const ny = Math.abs(normal.getY(i));
    const nz = Math.abs(normal.getZ(i));
    const flat = ny >= nx && ny >= nz;
    uv.setXY(i, (nx > nz && !flat ? at.getZ(i) : at.getX(i)) / tile, (flat ? at.getZ(i) : at.getY(i)) / tile);
  }
}

class Builder {
  group = new THREE.Group();
  private ctx: BuildContext;
  pal: ReturnType<typeof eraPalette>;
  private civ: CivDef;

  constructor(ctx: BuildContext) {
    this.ctx = ctx;
    this.civ = ctx.civ;
    this.pal = eraPalette(ctx.era, ctx.civ);
  }

  get civId(): CivId {
    return this.civ.id;
  }

  box(w: number, h: number, d: number, color: string, o: PartOpts = {}): THREE.Mesh {
    const m = mat(o);
    // automatic UV repeat according to face size, baked into the geometry so the
    // texture (and therefore the material) can be shared
    let rx = 1;
    let ry = 1;
    let uvKey = '';
    if (o.tex) {
      const scale = o.texScale ?? 1;
      rx = Math.max(1, Math.min(6, Math.round(Math.max(w, d) * 2.2) * scale));
      ry = Math.max(1, Math.min(6, Math.round(h * 2.2) * scale));
      uvKey = `-${rx}x${ry}`;
    }
    const laid = o.tex !== undefined && LAID_TEX.has(o.tex) && isNaturalLook();
    if (laid) uvKey = `-laid${o.texScale ?? 1}`;
    const plain = o.flatShading || o.sharp;
    const geo = cachedGeo(`box-${w}-${h}-${d}-${o.flatShading ? 1 : o.sharp ? 2 : 0}${uvKey}`, () => {
      const g = plain ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 2, 0.045);
      if (o.flatShading) g.toNonIndexed();
      if (laid) layUv(g, LAID_TILE / (o.texScale ?? 1));
      else if (uvKey) scaleUv(g, rx, ry);
      return g;
    });
    const mesh = new THREE.Mesh(geo, m);
    mesh.userData.color = partColor(color, o);
    mesh.position.set(o.x ?? 0, o.y ?? 0, o.z ?? 0);
    if (o.ry) mesh.rotation.y = o.ry;
    if (o.rx) mesh.rotation.x = o.rx;
    if (o.rz) mesh.rotation.z = o.rz;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = 'part';
    this.group.add(mesh);
    return mesh;
  }

  cyl(rt: number, rb: number, h: number, seg: number, color: string, o: PartOpts = {}): THREE.Mesh {
    const m = mat(o);
    const geo = cachedGeo(`cyl-${rt}-${rb}-${h}-${seg}-${o.flatShading ? 1 : 0}`, () => {
      const g = new THREE.CylinderGeometry(rt, rb, h, seg);
      if (o.flatShading) g.toNonIndexed();
      return g;
    });
    const mesh = new THREE.Mesh(geo, m);
    mesh.userData.color = partColor(color, o);
    mesh.position.set(o.x ?? 0, o.y ?? 0, o.z ?? 0);
    if (o.ry) mesh.rotation.y = o.ry;
    if (o.rx) mesh.rotation.x = o.rx;
    if (o.rz) mesh.rotation.z = o.rz;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = 'part';
    this.group.add(mesh);
    return mesh;
  }

  /** One plant of a crop, turned and sized by its place so a ridge is not one stamp. */
  plant(crop: CropId, x: number, y: number, z: number, size = 1): void {
    const vary = Math.sin(x * 91.7 + z * 57.3) * 43758.5453;
    const t = vary - Math.floor(vary);
    for (const part of cropParts(crop)) {
      const mesh = new THREE.Mesh(
        cachedGeo(`crop-${crop}-${part.key}`, () => part.geometry()),
        mat(),
      );
      mesh.userData.color = part.color;
      mesh.position.set(x, y, z);
      mesh.rotation.y = t * Math.PI * 2;
      mesh.scale.setScalar(size * (0.82 + 0.36 * t));
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.name = 'part';
      this.group.add(mesh);
    }
  }

  /** A ridge of a crop along z. */
  ridge(crop: CropId, x: number, y: number, from: number, to: number): void {
    const n = Math.max(2, Math.round((to - from) / CROP_STEP[crop]));
    for (let k = 0; k <= n; k++) {
      const jitter = (((k * 7 + Math.round(x * 13)) % 5) - 2) * 0.018;
      this.plant(crop, x + jitter, y, from + ((to - from) * k) / n);
    }
  }

  cone(r: number, h: number, seg: number, color: string, o: PartOpts = {}): THREE.Mesh {
    return this.cyl(r, 0, h, seg, color, o);
  }

  sphere(r: number, color: string, o: PartOpts = {}): THREE.Mesh {
    const m = mat(o);
    const geo = cachedGeo(`sph-${r}-${o.flatShading ? 1 : 0}`, () => {
      const g = new THREE.SphereGeometry(r, 18, 14);
      if (o.flatShading) g.toNonIndexed();
      return g;
    });
    const mesh = new THREE.Mesh(geo, m);
    mesh.userData.color = partColor(color, o);
    mesh.position.set(o.x ?? 0, o.y ?? 0, o.z ?? 0);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = 'part';
    this.group.add(mesh);
    return mesh;
  }

  /** A piece with its own geometry, shared under `key`. */
  shape(key: string, make: () => THREE.BufferGeometry, color: string, o: PartOpts = {}): THREE.Mesh {
    const mesh = new THREE.Mesh(cachedGeo(key, make), mat(o));
    mesh.userData.color = partColor(color, o);
    mesh.position.set(o.x ?? 0, o.y ?? 0, o.z ?? 0);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = 'part';
    this.group.add(mesh);
    return mesh;
  }

  /** Named pivot for animation. */
  pivot(name: string): THREE.Group {
    const g = new THREE.Group();
    g.name = 'pivot:' + name;
    this.group.add(g);
    return g;
  }

  /** Torus (arches, rings, bow limbs). */
  torus(r: number, tube: number, arc: number, color: string, o: PartOpts = {}): THREE.Mesh {
    const m = mat(o);
    const geo = cachedGeo(`tor-${r}-${tube}-${arc}-${o.flatShading ? 1 : 0}`, () => {
      const g = new THREE.TorusGeometry(r, tube, 8, 20, arc);
      if (o.flatShading) g.toNonIndexed();
      return g;
    });
    const mesh = new THREE.Mesh(geo, m);
    mesh.userData.color = partColor(color, o);
    mesh.position.set(o.x ?? 0, o.y ?? 0, o.z ?? 0);
    if (o.ry) mesh.rotation.y = o.ry;
    if (o.rx) mesh.rotation.x = o.rx;
    if (o.rz) mesh.rotation.z = o.rz;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = 'part';
    this.group.add(mesh);
    return mesh;
  }

  /** Add a piece to a specific parent group (for animated pivots). */
  boxIn(parent: THREE.Object3D, w: number, h: number, d: number, color: string, o: PartOpts = {}): THREE.Mesh {
    const m = this.box(w, h, d, color, o);
    parent.add(m);
    return m;
  }
  cylIn(
    parent: THREE.Object3D,
    rt: number,
    rb: number,
    h: number,
    seg: number,
    color: string,
    o: PartOpts = {},
  ): THREE.Mesh {
    const m = this.cyl(rt, rb, h, seg, color, o);
    parent.add(m);
    return m;
  }
  sphereIn(parent: THREE.Object3D, r: number, color: string, o: PartOpts = {}): THREE.Mesh {
    const m = this.sphere(r, color, o);
    parent.add(m);
    return m;
  }
  torusIn(parent: THREE.Object3D, r: number, tube: number, arc: number, color: string, o: PartOpts = {}): THREE.Mesh {
    const m = this.torus(r, tube, arc, color, o);
    parent.add(m);
    return m;
  }

  /** Primary civic material. */
  get civPrimary(): string {
    return this.civ.colors.primary;
  }
  get civSecondary(): string {
    return this.civ.colors.secondary;
  }
  get civAccent(): string {
    return this.civ.colors.accent;
  }
  /** Architectural style of the owner civilization. */
  get style(): ArchStyle {
    return this.civ.visual.arch;
  }
  /** Historical architecture profile (materials, structure, ornaments). */
  get arch(): HistoricalArchitectureProfile {
    return this.ctx.arch;
  }
  /** Banner/shield emblem of the owner civilization. */
  get emblem(): EmblemId {
    return this.civ.visual.emblem;
  }
  /** True for Andean architecture: pre-Hispanic styles and the post-1532 colonial-andean profile. */
  get isAndean(): boolean {
    return usesAndeanArchitecture(this.ctx.arch, this.ctx.era, this.style);
  }
  /** Build context (era and civilization). */
  get context(): BuildContext {
    return this.ctx;
  }

  finish(): THREE.Group {
    return this.group;
  }
}

function eraPalette(era: Era, civ: CivDef) {
  const ed = ERA_DEFS[era];
  const p = ed.palette;
  return {
    primary: civ.colors.primary,
    secondary: civ.colors.secondary,
    accent: civ.colors.accent,
    // walls per era: clear and readable
    wood: mixHex(p.primary, '#c8a878', 0.5),
    darkWood: mixHex(p.primary, '#6a4a28', 0.55),
    brick: mixHex(p.primary, '#b04030', 0.45),
    stone: mixHex(p.primary, '#c8c2b4', 0.62),
    concrete: mixHex(p.primary, '#b0b6bc', 0.58),
    metal: mixHex(p.primary, '#c0c8d0', 0.6),
    darkMetal: mixHex(p.primary, '#5a626c', 0.55),
    roof: mixHex(ed.palette.roof, '#b0a080', 0.35),
    accent2: ed.palette.accent,
    emissive: ed.palette.emissive,
    emissiveIntensity: ed.palette.emissiveIntensity,
    detail: mixHex(ed.palette.detail, '#8a8068', 0.35),
  };
}

// ---------------------------------------------------------------------------
// Helpers by category
// ---------------------------------------------------------------------------

type UnitRole = 'worker' | 'melee' | 'ranged' | 'elite' | 'mounted' | 'officer';

interface Attire {
  tunic: string;
  accent: string;
  tex: TexKind;
  leg: string;
  boot: boolean;
  cloak: boolean;
  earOrnaments: boolean;
  metal: boolean;
  head: 'band' | 'llautu' | 'diadem' | 'fourPoints' | 'feathers' | 'morion' | 'kepi' | 'helmet' | 'none';
  facepaint: boolean;
}

/** Attested Andean textile (uncu) pattern per civilization; others use the generic weave. */
const CIV_TEXTILE: Record<string, TexKind> = {
  inca: 'textile_inca',
  wari: 'textile_wari',
  tiahuanaco: 'textile_tiahuanaco',
  moche: 'textile_moche',
  chavin: 'textile_chavin',
  paracas: 'textile_paracas',
  nazca: 'textile_nazca',
  chimu: 'textile_chimu',
};

/**
 * Historical attire profile per civilization, era and unit role.
 * Based on `docs/historia/atuendos.md` (with sources).
 */
function getAttire(b: Builder, role: UnitRole): Attire {
  const civ = b.context.civ.id;
  const era = b.context.era;
  const geo = b.context.civ.geography;
  const col = b.context.civ.colors.primary;
  const sec = b.context.civ.colors.secondary;
  const acc = b.context.civ.colors.accent;
  const elite = role === 'elite' || role === 'officer';
  if (era <= Era.TAHUANTINSUYO) {
    let head: Attire['head'];
    if (civ === 'inca') head = elite ? 'llautu' : 'band';
    else if (civ === 'tiahuanaco' || geo === 'altiplano') head = 'fourPoints';
    else if (geo === 'coast') head = elite ? 'feathers' : 'diadem';
    else head = elite ? 'diadem' : 'band';
    return {
      tunic: mixHex(col, sec, elite ? 0.25 : 0.5),
      accent: acc,
      tex: CIV_TEXTILE[civ] ?? 'textile',
      leg: mixHex(col, '#3a2f26', 0.55),
      boot: false,
      cloak: role === 'melee' || elite,
      earOrnaments: elite,
      metal: false,
      head,
      facepaint: civ === 'chanca',
    };
  }
  if (era === Era.VICEROYALTY) {
    return {
      tunic: '#3a527a',
      accent: '#b03028',
      tex: 'cloth',
      leg: '#e8e0d0',
      boot: true,
      cloak: false,
      earOrnaments: false,
      metal: role === 'mounted',
      head: 'morion',
      facepaint: false,
    };
  }
  if (era === Era.REPUBLIC) {
    return {
      tunic: '#33405a',
      accent: acc,
      tex: 'cloth',
      leg: '#5a5a62',
      boot: true,
      cloak: false,
      earOrnaments: false,
      metal: false,
      head: 'kepi',
      facepaint: false,
    };
  }
  return {
    tunic: '#4a5540',
    accent: acc,
    tex: 'cloth',
    leg: '#3e4636',
    boot: true,
    cloak: false,
    earOrnaments: false,
    metal: false,
    head: 'helmet',
    facepaint: false,
  };
}

function addHumanoid(
  b: Builder,
  opts: {
    role?: UnitRole;
    helmet?: boolean;
    backpack?: boolean;
    weapon?:
      'rifle' | 'musket' | 'arquebus' | 'sniper' | 'machete' | 'spear' | 'macana' | 'bow' | 'sling' | 'shield' | 'none';
    armor?: 'cloth' | 'metal';
    gadget?: boolean;
    tool?: 'axe' | 'pick';
    carry?: boolean;
    gender?: PersonGender;
    attire?: Partial<Attire>;
  },
): void {
  const attire = { ...getAttire(b, opts.role ?? 'melee'), ...opts.attire };
  const female = (opts.gender ?? 'male') === 'female';
  const hipX = female ? 0.09 : 0.11;
  const legW = female ? 0.1 : 0.125;
  const shinW = female ? 0.085 : 0.105;
  const hipTop = female ? 0.17 : 0.14;
  const hipBottom = female ? 0.145 : 0.115;
  const abdomenW = female ? 0.25 : 0.29;
  const chestW = female ? 0.32 : 0.38;
  const shoulderX = female ? 0.18 : 0.22;
  const armX = female ? 0.22 : 0.26;
  const armW = female ? 0.075 : 0.095;
  const foreW = female ? 0.065 : 0.085;
  const skin = HUMAN_SKIN;
  const hair = HUMAN_HAIR;
  const metalArmor = attire.metal;
  const tunic = attire.tunic;
  const limbTex = attire.tex;
  const bootCol = attire.boot ? '#2a2018' : '#241a12';

  // legs with pivots (hip at y=0.52): thigh + shin + foot
  const legL = b.pivot('legL');
  legL.position.set(-hipX, 0.52, 0);
  const legR = b.pivot('legR');
  legR.position.set(hipX, 0.52, 0);
  for (const leg of [legL, legR]) {
    b.boxIn(leg, legW, 0.3, 0.15, attire.leg, { y: -0.15, tex: limbTex, texScale: 2 });
    b.boxIn(leg, shinW, 0.24, 0.13, attire.leg, { y: -0.38, tex: limbTex, texScale: 2 });
    b.boxIn(leg, 0.12, attire.boot ? 0.12 : 0.07, 0.22, bootCol, { y: attire.boot ? -0.47 : -0.5, z: 0.03 });
  }
  // pelvis / loincloth
  b.cyl(hipTop, hipBottom, 0.18, 10, metalArmor ? '#7a828a' : mixHex(attire.leg, '#2a241e', 0.4), {
    y: 0.55,
    tex: limbTex,
    texScale: 2,
  });
  b.box(chestW, 0.05, 0.24, '#2a2118', { y: 0.63 });
  if (female) {
    b.cyl(0.17, 0.24, 0.26, 10, mixHex(tunic, '#ffffff', 0.32), { y: 0.44, tex: limbTex, texScale: 2 });
  }
  // tapered torso (abdomen + chest)
  b.box(abdomenW, 0.2, 0.21, tunic, { y: 0.74, tex: limbTex, texScale: 2 });
  b.box(chestW, 0.28, 0.23, tunic, { y: 0.96, tex: limbTex, texScale: 2 });
  if (metalArmor) {
    b.box(0.36, 0.3, 0.25, '#c9d2da', { y: 0.97, tex: 'metal', texScale: 2 });
    b.box(0.4, 0.08, 0.27, '#8a929a', { y: 1.08, tex: 'metal' });
  } else {
    b.box(0.08, 0.42, 0.25, attire.accent, { x: -0.02, y: 0.85, rz: 0.35 });
    // Andean cloak/poncho for warriors
    if (attire.cloak) {
      b.cyl(0.19, 0.25, 0.34, 12, tunic, { y: 0.8, tex: 'cloth', texScale: 2 });
      b.cyl(0.252, 0.252, 0.05, 12, attire.accent, { y: 0.66, tex: 'cloth' });
    }
  }
  // rounded shoulders
  b.sphere(0.075, metalArmor ? '#b8c0c8' : tunic, { x: -shoulderX, y: 1.06, tex: limbTex });
  b.sphere(0.075, metalArmor ? '#b8c0c8' : tunic, { x: shoulderX, y: 1.06, tex: limbTex });
  // arms with pivots (shoulder at y=1.02): upper arm + forearm + hand
  const armL = b.pivot('armL');
  armL.position.set(-armX, 1.02, 0);
  const armR = b.pivot('armR');
  armR.position.set(armX, 1.02, 0);
  for (const arm of [armL, armR]) {
    b.boxIn(arm, armW, 0.24, 0.1, tunic, { y: -0.12, tex: limbTex, texScale: 2 });
    b.boxIn(arm, foreW, 0.22, 0.09, tunic, { y: -0.34, tex: limbTex, texScale: 2 });
    b.sphereIn(arm, 0.05, skin, { y: -0.47 });
  }
  b.boxIn(armR, 0.1, 0.07, 0.12, attire.accent, { y: -0.24 });
  // work tool in the right hand (animatable while gathering/building)
  if (opts.tool) {
    const metal = '#8a929a';
    b.cylIn(armR, 0.022, 0.022, 0.44, 6, b.pal.darkWood, { y: -0.66, tex: 'wood' });
    if (opts.tool === 'axe') {
      b.boxIn(armR, 0.06, 0.15, 0.13, metal, { y: -0.86, z: 0.045, rx: 0.2 });
      b.boxIn(armR, 0.04, 0.1, 0.16, '#c9d2da', { y: -0.86, z: 0.11 });
    } else {
      b.cylIn(armR, 0.02, 0.02, 0.3, 6, metal, { y: -0.86, rx: Math.PI / 2 });
      b.cylIn(armR, 0, 0.03, 0.11, 6, metal, { y: -0.86, z: 0.2, rx: Math.PI / 2 });
      b.cylIn(armR, 0.03, 0, 0.11, 6, metal, { y: -0.86, z: -0.2, rx: Math.PI / 2 });
    }
  }
  // shield on the left arm (melee warriors)
  if (opts.weapon === 'macana' || opts.weapon === 'spear' || opts.weapon === 'shield') {
    b.cylIn(armL, 0.16, 0.16, 0.035, 16, tunic, { x: -0.07, y: -0.3, rz: Math.PI / 2, tex: 'wood' });
    b.cylIn(armL, 0.05, 0.05, 0.05, 10, attire.accent, { x: -0.1, y: -0.3, rz: Math.PI / 2 });
    shieldEmblem(b, armL);
  }
  // neck + head (pivot at y=1.26)
  b.cyl(0.045, 0.05, 0.09, 8, skin, { y: 1.15 });
  const head = b.pivot('head');
  head.position.set(0, 1.26, 0);
  b.sphereIn(head, 0.092, skin, { y: 0.02 });
  b.sphereIn(head, 0.018, skin, { x: -0.09, y: 0.02 });
  b.sphereIn(head, 0.018, skin, { x: 0.09, y: 0.02 });
  // face: eyes, nose, mouth
  b.boxIn(head, 0.022, 0.02, 0.02, '#241a12', { x: -0.032, y: 0.03, z: 0.082 });
  b.boxIn(head, 0.022, 0.02, 0.02, '#241a12', { x: 0.032, y: 0.03, z: 0.082 });
  b.boxIn(head, 0.016, 0.03, 0.025, skin, { y: 0.005, z: 0.088 });
  b.boxIn(head, 0.03, 0.008, 0.012, '#5a2a20', { y: -0.03, z: 0.086 });
  // ear ornaments (Andean elite insignia)
  if (attire.earOrnaments) {
    b.cylIn(head, 0.028, 0.028, 0.02, 10, '#c8a040', {
      x: -0.1,
      y: 0.0,
      rz: Math.PI / 2,
      metalness: 0.7,
      roughness: 0.3,
    });
    b.cylIn(head, 0.028, 0.028, 0.02, 10, '#c8a040', {
      x: 0.1,
      y: 0.0,
      rz: Math.PI / 2,
      metalness: 0.7,
      roughness: 0.3,
    });
  }
  // facial paint (chanca)
  if (attire.facepaint) {
    b.boxIn(head, 0.05, 0.012, 0.01, '#a03028', { x: -0.04, y: 0.01, z: 0.084 });
    b.boxIn(head, 0.05, 0.012, 0.01, '#a03028', { x: 0.04, y: 0.01, z: 0.084 });
  }
  // hair: long back hair for women, short cap/sideburns for men
  b.sphereIn(head, 0.093, hair, { y: 0.05, z: -0.014 });
  if (female) {
    b.boxIn(head, 0.14, 0.36, 0.06, hair, { y: -0.11, z: -0.09, rx: -0.08 });
    b.boxIn(head, 0.035, 0.28, 0.05, hair, { x: -0.09, y: -0.1, z: 0.015 });
    b.boxIn(head, 0.035, 0.28, 0.05, hair, { x: 0.09, y: -0.1, z: 0.015 });
  } else {
    b.boxIn(head, 0.02, 0.06, 0.015, hair, { x: -0.09, y: -0.02, z: 0.035 });
    b.boxIn(head, 0.02, 0.06, 0.015, hair, { x: 0.09, y: -0.02, z: 0.035 });
  }
  addHeadgear(b, head, attire);
  if (opts.gadget) {
    b.box(0.05, 0.05, 0.05, b.pal.emissive, { y: 1.22, z: 0.1, emissive: b.pal.emissive, emissiveIntensity: 1.5 });
  }
  if (opts.backpack) {
    b.box(0.2, 0.28, 0.18, '#5a4a34', { x: 0, y: 0.86, z: -0.24, tex: 'leather' });
    b.box(0.22, 0.06, 0.2, '#3a2a1a', { x: 0, y: 1.0, z: -0.25 });
  }
  // carried resource bundle (visible only while carrying)
  if (opts.carry) {
    const carry = b.pivot('carry');
    carry.position.set(0, 0.92, -0.26);
    b.boxIn(carry, 0.24, 0.26, 0.18, '#8a6a3a');
    b.boxIn(carry, 0.26, 0.05, 0.2, '#5a4630', { y: 0.14 });
    carry.visible = false;
  }
  // cape for officers/elites
  if (opts.gadget || opts.weapon === 'sniper') {
    b.box(0.36, 0.5, 0.03, attire.accent, { x: 0, y: 0.9, z: -0.15, rx: -0.08 });
  }
  // weapon (pivot for recoil animation)
  const gun = b.pivot('gun');
  gun.position.set(0.26, 0.86, 0.22);
  addWeapon(b, gun, opts.weapon ?? 'none');
}

/** Weapons and tools; Andean (bow, sling, spear, macana) and firearms. */
function addWeapon(b: Builder, gun: THREE.Group, weapon: string): void {
  switch (weapon) {
    case 'rifle':
      b.boxIn(gun, 0.07, 0.07, 0.6, b.pal.darkWood, { z: 0.22, tex: 'wood' });
      b.cylIn(gun, 0.026, 0.026, 0.5, 8, b.pal.darkMetal, { z: 0.62, rx: Math.PI / 2, metalness: 0.7 });
      b.boxIn(gun, 0.05, 0.1, 0.14, b.pal.darkWood, { y: -0.06, z: -0.06 });
      break;
    case 'musket':
      b.boxIn(gun, 0.075, 0.075, 0.7, b.pal.darkWood, { z: 0.26, tex: 'wood' });
      b.cylIn(gun, 0.024, 0.024, 0.64, 8, b.pal.darkMetal, { z: 0.7, rx: Math.PI / 2, metalness: 0.7 });
      b.boxIn(gun, 0.05, 0.09, 0.13, b.pal.darkWood, { y: -0.06, z: -0.08 });
      break;
    case 'arquebus':
      b.boxIn(gun, 0.075, 0.075, 0.72, b.pal.darkWood, { z: 0.28, tex: 'wood' });
      b.cylIn(gun, 0.022, 0.022, 0.62, 8, b.pal.darkMetal, { z: 0.72, rx: Math.PI / 2, metalness: 0.7 });
      b.boxIn(gun, 0.05, 0.09, 0.12, b.pal.darkWood, { y: -0.06, z: -0.1 });
      b.cylIn(gun, 0.018, 0.018, 0.08, 6, b.pal.metal, { x: 0.05, y: 0.02, z: 0.32, rz: Math.PI / 2 });
      break;
    case 'sniper':
      b.boxIn(gun, 0.06, 0.08, 0.8, b.pal.darkMetal, { z: 0.3, tex: 'metalDark' });
      b.cylIn(gun, 0.035, 0.035, 0.45, 8, b.pal.darkMetal, { z: 0.72, rx: Math.PI / 2 });
      b.cylIn(gun, 0.025, 0.025, 0.12, 8, '#2a2e34', { y: 0.06, z: 0.25, rx: Math.PI / 2 });
      break;
    case 'spear':
      b.cylIn(gun, 0.014, 0.014, 1.5, 6, b.pal.darkWood, { z: 0.35, rx: Math.PI / 2, tex: 'wood' });
      b.cylIn(gun, 0.0, 0.05, 0.22, 8, b.pal.metal, { z: 1.1, rx: Math.PI / 2, metalness: 0.6 });
      break;
    case 'macana':
      b.cylIn(gun, 0.02, 0.025, 0.42, 6, b.pal.darkWood, { rx: 1.0, z: 0.06, tex: 'wood' });
      b.boxIn(gun, 0.1, 0.1, 0.3, '#6a4a2a', { rx: 1.0, z: 0.32, tex: 'wood' });
      b.boxIn(gun, 0.12, 0.12, 0.05, b.civAccent, { rx: 1.0, z: 0.2 });
      break;
    case 'machete':
      b.cylIn(gun, 0.016, 0.016, 0.24, 6, '#3a2a1a', { y: -0.05, rx: 0.9 });
      b.boxIn(gun, 0.03, 0.11, 0.38, b.pal.metal, { y: 0.05, z: 0.24, rx: 0.9, metalness: 0.7, roughness: 0.3 });
      break;
    case 'bow': {
      b.torusIn(gun, 0.3, 0.018, Math.PI * 1.05, b.pal.darkWood, { y: -0.16, z: 0.2, rz: Math.PI });
      b.cylIn(gun, 0.004, 0.004, 0.58, 4, '#d8c8a0', { y: -0.16, z: 0.2 });
      break;
    }
    case 'sling':
      b.cylIn(gun, 0.006, 0.006, 0.32, 4, '#8a6a4a', { rz: 0.6, z: 0.08 });
      b.sphereIn(gun, 0.035, '#6a5a3a', { y: -0.2, z: 0.12 });
      break;
    default:
      break;
  }
}

/** Historical headwear according to the attire profile (civ/era). */
function addHeadgear(b: Builder, head: THREE.Group, attire: Attire): void {
  const civ = b.context.civ.id;
  const fabric = b.civPrimary;
  const acc = attire.accent;
  switch (attire.head) {
    case 'llautu': {
      // llawt'u (band) + mascapaicha (red tassel), Inca elite
      b.cylIn(head, 0.105, 0.105, 0.08, 12, fabric, { y: 0.08 });
      b.cylIn(head, 0.11, 0.1, 0.05, 12, acc, { y: 0.14 });
      b.boxIn(head, 0.03, 0.12, 0.03, '#b03028', { y: 0.2, z: 0.05 });
      break;
    }
    case 'diadem': {
      const crown = civ === 'chimu';
      const col = crown ? '#c8a040' : fabric;
      b.cylIn(head, 0.105, 0.105, crown ? 0.1 : 0.06, 12, col, {
        y: crown ? 0.09 : 0.08,
        metalness: crown ? 0.7 : 0,
        roughness: crown ? 0.35 : 0.8,
      });
      b.boxIn(head, 0.2, crown ? 0.1 : 0.04, 0.04, crown ? '#e0c060' : acc, { y: crown ? 0.2 : 0.12, z: 0.06 });
      if (!crown) b.boxIn(head, 0.04, 0.1, 0.03, acc, { y: 0.18, z: 0.04 });
      break;
    }
    case 'fourPoints': {
      // four-point hat (altiplano)
      b.cylIn(head, 0.11, 0.105, 0.07, 12, fabric, { y: 0.08 });
      b.boxIn(head, 0.2, 0.09, 0.2, fabric, { y: 0.16 });
      for (const sx of [-0.08, 0.08]) {
        for (const sz of [-0.08, 0.08]) {
          b.boxIn(head, 0.04, 0.1, 0.04, acc, { x: sx, y: 0.22, z: sz });
        }
      }
      break;
    }
    case 'feathers': {
      // feather headdress with a band (coast)
      b.cylIn(head, 0.105, 0.105, 0.07, 12, fabric, { y: 0.08 });
      b.boxIn(head, 0.22, 0.02, 0.22, acc, { y: 0.13 });
      for (let i = -2; i <= 2; i++) {
        b.boxIn(head, 0.03, 0.12, 0.03, acc, { x: i * 0.045, y: 0.2, z: 0.02 });
      }
      break;
    }
    case 'morion': {
      // colonial morion (metal) with crest
      b.sphereIn(head, 0.105, '#8a929a', { y: 0.04, tex: 'metal' });
      b.cylIn(head, 0.11, 0.1, 0.06, 12, '#8a929a', { y: 0.11, tex: 'metal' });
      b.boxIn(head, 0.03, 0.14, 0.16, acc, { y: 0.2, z: 0.02 });
      b.boxIn(head, 0.02, 0.02, 0.12, '#c8a040', { y: 0.05, z: 0.11, metalness: 0.6 });
      break;
    }
    case 'kepi': {
      // 19th-c. kepi with visor
      b.cylIn(head, 0.1, 0.1, 0.12, 12, attire.tunic, { y: 0.1, tex: 'cloth' });
      b.boxIn(head, 0.2, 0.02, 0.05, '#2a2a2a', { y: 0.05, z: 0.1 });
      b.boxIn(head, 0.06, 0.03, 0.01, acc, { y: 0.06, z: 0.105 });
      break;
    }
    case 'helmet': {
      // modern helmet
      b.sphereIn(head, 0.108, '#4a5540', { y: 0.03, tex: 'cloth' });
      b.cylIn(head, 0.112, 0.108, 0.05, 12, '#3e4636', { y: 0.1 });
      b.boxIn(head, 0.14, 0.05, 0.03, '#2a2a2a', { y: 0.02, z: 0.1 });
      break;
    }
    default: {
      // plain band/hat
      b.cylIn(head, 0.1, 0.1, 0.04, 12, fabric, { y: 0.08 });
      b.boxIn(head, 0.12, 0.02, 0.16, fabric, { y: 0.1 });
      break;
    }
  }
}

function addVehicleBody(
  b: Builder,
  hull: string,
  turret: string,
  opts: { treads?: boolean; antenna?: boolean },
): THREE.Group {
  const turretGroup = b.pivot('turret');
  turretGroup.position.set(0, 0.85, 0);
  if (opts.treads) {
    b.box(0.9, 0.34, 1.5, b.pal.darkMetal, { y: 0.22, metalness: 0.5 });
    b.cyl(0.16, 0.16, 1.5, 16, b.pal.darkMetal, { x: -0.44, y: 0.18, rx: Math.PI / 2 });
    b.cyl(0.16, 0.16, 1.5, 16, b.pal.darkMetal, { x: 0.44, y: 0.18, rx: Math.PI / 2 });
  }
  b.box(0.85, 0.4, 1.3, hull, { y: 0.55, metalness: 0.5, roughness: 0.45 });
  // turret as a child of the pivot (rotates)
  b.boxIn(turretGroup, 0.6, 0.28, 0.8, turret, { y: 0.14, metalness: 0.6, roughness: 0.4 });
  const barrel = b.pivot('gun');
  barrel.position.set(0, 0.14, 0.5);
  b.cylIn(barrel, 0.09, 0.11, 1.0, 12, b.pal.darkMetal, { y: 0, z: 0.75, rx: Math.PI / 2, metalness: 0.7 });
  turretGroup.add(barrel);
  if (opts.antenna) {
    b.cylIn(turretGroup, 0.01, 0.01, 0.5, 6, b.pal.metal, { y: 0.35, z: -0.2, metalness: 0.8 });
    b.sphereIn(turretGroup, 0.04, b.pal.emissive, { y: 0.63, z: -0.2, emissive: b.pal.emissive, emissiveIntensity: 2 });
  }
  return turretGroup;
}

// ---------------------------------------------------------------------------
// Unit constructors
// ---------------------------------------------------------------------------

function buildInfantry(type: string, ctx: BuildContext, gender: PersonGender): THREE.Group {
  const b = new Builder(ctx);
  switch (type) {
    case 'soldier_grunt':
      addHumanoid(b, { role: 'melee', helmet: false, weapon: 'macana', armor: 'cloth', gender });
      break;
    case 'soldier_modern':
      addHumanoid(b, { role: 'melee', helmet: true, weapon: 'spear', armor: 'cloth', backpack: true, gender });
      break;
    case 'soldier_elite':
      addHumanoid(b, {
        role: 'elite',
        helmet: true,
        weapon: 'rifle',
        armor: 'metal',
        backpack: true,
        gadget: true,
        gender,
      });
      break;
    default:
      addHumanoid(b, { role: 'melee', helmet: false, weapon: 'rifle', armor: 'cloth', gender });
  }
  return b.finish();
}

const RANGED_MODEL_TYPES = new Set([
  'musketeer',
  'rifleman',
  'arquebusier',
  'musketeer_line',
  'line_infantry',
  'veteran_rifleman',
  'advanced_rifleman',
]);

function buildRanged(type: string, ctx: BuildContext, gender: PersonGender): THREE.Group {
  const b = new Builder(ctx);
  const isSniper = type === 'advanced_rifleman' || type === 'veteran_rifleman';
  switch (type) {
    case 'musketeer':
      addHumanoid(b, { role: 'ranged', helmet: false, weapon: 'sling', armor: 'cloth', gender });
      break;
    case 'rifleman':
      addHumanoid(b, { role: 'ranged', helmet: false, weapon: 'bow', armor: 'cloth', gender });
      break;
    case 'arquebusier':
      addHumanoid(b, { role: 'ranged', helmet: true, weapon: 'arquebus', armor: 'metal', backpack: true, gender });
      break;
    case 'line_infantry':
      addHumanoid(b, { role: 'ranged', helmet: true, weapon: 'rifle', armor: 'cloth', backpack: true, gender });
      break;
    case 'musketeer_line':
      addHumanoid(b, { role: 'ranged', helmet: true, weapon: 'musket', armor: 'metal', backpack: true, gender });
      break;
    case 'veteran_rifleman':
      addHumanoid(b, { role: 'ranged', helmet: true, weapon: 'rifle', armor: 'metal', backpack: true, gender });
      break;
    case 'advanced_rifleman':
      addHumanoid(b, { role: 'ranged', helmet: true, weapon: 'rifle', armor: 'metal', gadget: true, gender });
      break;
    default:
      addHumanoid(b, { role: 'ranged', weapon: 'rifle', gender });
  }
  if (isSniper) {
    b.box(0.3, 0.06, 0.1, b.pal.darkMetal, { y: 0.6, z: 0.35 });
  }
  return b.finish();
}

function buildWorker(ctx: BuildContext, gender: PersonGender): THREE.Group {
  const b = new Builder(ctx);
  addHumanoid(b, { role: 'worker', weapon: 'none', armor: 'cloth', tool: 'axe', carry: true, gender });
  return b.finish();
}

function buildMounted(type: string, ctx: BuildContext, gender: PersonGender): THREE.Group {
  const b = new Builder(ctx);
  // mount in a raised group (legs + body + saddle)
  const mount = b.pivot('mount');
  mount.position.y = 0.42;
  b.boxIn(mount, 0.4, 0.6, 0.9, mixHex(b.civPrimary, '#3a2a18', 0.4), { y: 0.12, z: -0.1 });
  b.boxIn(mount, 0.16, 0.16, 0.5, b.pal.darkMetal, { y: 0.52, z: -0.05 });
  b.boxIn(mount, 0.12, 0.5, 0.14, b.pal.darkMetal, { x: -0.2, y: -0.15, z: 0.25 });
  b.boxIn(mount, 0.12, 0.5, 0.14, b.pal.darkMetal, { x: 0.2, y: -0.15, z: 0.25 });
  b.boxIn(mount, 0.12, 0.5, 0.14, b.pal.darkMetal, { x: -0.2, y: -0.15, z: -0.4 });
  b.boxIn(mount, 0.12, 0.5, 0.14, b.pal.darkMetal, { x: 0.2, y: -0.15, z: -0.4 });
  // rider on top of the saddle (in a raised group so as not to touch the mount)
  const before = b.group.children.length;
  addHumanoid(b, {
    role: 'mounted',
    gender,
    helmet: type === 'cavalry',
    weapon: 'machete',
    armor: type === 'cavalry' ? 'metal' : 'cloth',
  });
  const rider = new THREE.Group();
  for (const child of b.group.children.splice(before)) rider.add(child);
  rider.position.y = 0.55;
  b.group.add(rider);
  return b.finish();
}

function buildMotorcycle(ctx: BuildContext, gender: PersonGender): THREE.Group {
  const b = new Builder(ctx);
  b.cyl(0.22, 0.22, 0.35, 14, b.pal.darkMetal, { x: 0.3, rx: Math.PI / 2, metalness: 0.5 });
  b.cyl(0.22, 0.22, 0.35, 14, b.pal.darkMetal, { x: -0.3, rx: Math.PI / 2, metalness: 0.5 });
  b.box(0.3, 0.18, 1.1, b.pal.darkMetal, { y: 0.35, metalness: 0.5 });
  b.box(0.12, 0.4, 0.14, b.pal.metal, { y: 0.85, x: 0 });
  b.box(0.05, 0.5, 0.05, b.pal.darkMetal, { y: 1.3, x: -0.05 });
  const before = b.group.children.length;
  addHumanoid(b, { role: 'mounted', helmet: true, weapon: 'rifle', armor: 'cloth', gender });
  const rider = new THREE.Group();
  for (const child of b.group.children.splice(before)) rider.add(child);
  rider.position.y = 0.85;
  b.group.add(rider);
  return b.finish();
}

function buildDrone(ctx: BuildContext): THREE.Group {
  const b = new Builder(ctx);
  b.cyl(0.6, 0.6, 0.18, 8, b.pal.metal, { y: 0.55, metalness: 0.6, roughness: 0.4 });
  b.cyl(0.35, 0.35, 0.1, 8, b.pal.darkMetal, { y: 0.63, metalness: 0.7 });
  b.cyl(0.5, 0.5, 0.12, 8, b.pal.emissive, {
    y: 0.42,
    emissive: b.pal.emissive,
    emissiveIntensity: 1.2,
    transparent: true,
    opacity: 0.6,
  });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    b.cyl(0.06, 0.06, 0.04, 8, b.pal.darkMetal, { x: Math.cos(a) * 0.75, y: 0.7, z: Math.sin(a) * 0.75 });
  }
  b.sphere(0.06, b.pal.emissive, { y: 0.75, emissive: b.pal.emissive, emissiveIntensity: 2 });
  return b.finish();
}

function buildTank(type: string, ctx: BuildContext): THREE.Group {
  const b = new Builder(ctx);
  const scale = type.includes('liviano') ? 1 : type.includes('medium') ? 1.12 : type.includes('moderno') ? 1.2 : 1.3;
  b.group.scale.setScalar(scale);
  addVehicleBody(b, b.pal.darkMetal, b.pal.metal, { treads: true, antenna: true });
  return b.finish();
}

function buildAntiAir(ctx: BuildContext): THREE.Group {
  const b = new Builder(ctx);
  // chassis
  b.box(0.9, 0.34, 1.5, b.pal.darkMetal, { y: 0.22, metalness: 0.5 });
  b.cyl(0.16, 0.16, 1.5, 16, b.pal.darkMetal, { x: -0.44, y: 0.18, rx: Math.PI / 2 });
  b.cyl(0.16, 0.16, 1.5, 16, b.pal.darkMetal, { x: 0.44, y: 0.18, rx: Math.PI / 2 });
  b.box(0.85, 0.4, 1.3, b.pal.darkMetal, { y: 0.55, metalness: 0.5 });
  // turret with the two AA barrels as children
  const turret = b.pivot('turret');
  turret.position.set(0, 0.85, 0);
  b.boxIn(turret, 0.55, 0.26, 0.7, b.pal.metal, { y: 0.13, metalness: 0.6 });
  const gun = b.pivot('gun');
  gun.position.set(0, 0.13, 0.35);
  b.cylIn(gun, 0.05, 0.05, 0.8, 8, b.pal.darkMetal, { y: 0.07, z: 0.4, rx: Math.PI / 2 });
  b.cylIn(gun, 0.05, 0.05, 0.8, 8, b.pal.darkMetal, { y: 0.2, z: 0.4, rx: Math.PI / 2 });
  turret.add(gun);
  // antenna
  b.cylIn(turret, 0.01, 0.01, 0.5, 6, b.pal.metal, { y: 0.5, z: -0.2, metalness: 0.8 });
  b.sphereIn(turret, 0.04, b.pal.emissive, { y: 0.78, z: -0.2, emissive: b.pal.emissive, emissiveIntensity: 2 });
  return b.finish();
}

function buildRocketLauncher(ctx: BuildContext): THREE.Group {
  const b = new Builder(ctx);
  // truck chassis and wheels
  b.box(1.0, 0.34, 2.2, b.pal.darkMetal, { y: 0.24, metalness: 0.5 });
  for (const x of [-0.56, 0.56]) {
    for (const z of [-0.8, 0.8]) {
      b.cyl(0.22, 0.22, 0.14, 12, b.pal.darkMetal, { x, y: 0.22, z, ry: Math.PI / 2 });
    }
  }
  b.box(1.0, 0.7, 0.8, b.pal.darkMetal, { y: 0.85, z: 0.7, metalness: 0.5 });
  // elevating six-tube launcher
  const launcher = b.pivot('gun');
  launcher.position.set(0, 1.0, -0.2);
  b.boxIn(launcher, 0.95, 0.2, 0.8, b.pal.metal, { metalness: 0.6 });
  for (const y of [0.05, 0.32]) {
    for (const x of [-0.3, 0, 0.3]) {
      b.cylIn(launcher, 0.08, 0.08, 1.2, 10, b.pal.darkMetal, { x, y, z: 0.35, rx: Math.PI / 2, metalness: 0.6 });
    }
  }
  return b.finish();
}

function buildCannon(type: string, ctx: BuildContext): THREE.Group {
  const b = new Builder(ctx);
  const isHowitzer = type.includes('howitzer');
  // gun carriage
  b.cyl(0.55, 0.6, 0.5, 14, b.pal.darkWood, { y: 0.5, rx: Math.PI / 2 });
  b.cyl(0.28, 0.3, 0.5, 10, b.pal.darkMetal, { x: -0.4, y: 0.35, rx: Math.PI / 2 });
  b.cyl(0.28, 0.3, 0.5, 10, b.pal.darkMetal, { x: 0.4, y: 0.35, rx: Math.PI / 2 });
  // weapon on the pivot (aims at the target)
  const gun = b.pivot('gun');
  gun.position.set(0, 0.85, 0.2);
  if (isHowitzer) {
    b.boxIn(gun, 0.22, 0.24, 1.8, b.pal.darkMetal, { y: 0, z: 0.6, metalness: 0.7 });
    b.boxIn(gun, 0.3, 0.2, 1.9, b.pal.darkMetal, { y: -0.18, z: 0.65, metalness: 0.7 });
  } else {
    b.cylIn(gun, 0.11, 0.14, 1.9, 12, b.pal.darkMetal, { y: 0, z: 0.7, rx: Math.PI / 2, metalness: 0.7 });
    b.cylIn(gun, 0.16, 0.16, 0.5, 12, b.pal.darkWood, { y: -0.1, z: -0.3, rx: Math.PI / 2 });
  }
  return b.finish();
}

function buildMortar(ctx: BuildContext): THREE.Group {
  const b = new Builder(ctx);
  b.cyl(0.5, 0.55, 0.4, 12, b.pal.darkMetal, { y: 0.4, metalness: 0.5 });
  const gun = b.pivot('gun');
  gun.position.set(0, 0.5, 0);
  b.cylIn(gun, 0.2, 0.3, 1.4, 12, b.pal.darkMetal, { y: 0.6, rx: 0.3, metalness: 0.6 });
  b.cylIn(gun, 0.14, 0.14, 0.8, 10, b.pal.metal, { y: 1.5, rx: 0.3, metalness: 0.7 });
  return b.finish();
}

function buildCommisar(ctx: BuildContext, gender: PersonGender): THREE.Group {
  const b = new Builder(ctx);
  addHumanoid(b, { role: 'officer', helmet: true, weapon: 'none', armor: 'cloth', backpack: true, gender });
  b.box(0.2, 0.28, 0.1, b.civAccent, { y: 0.6, x: 0.3 });
  return b.finish();
}

function buildMissionary(ctx: BuildContext, gender: PersonGender): THREE.Group {
  const b = new Builder(ctx);
  // robed friar: brown habit, no military headwear
  addHumanoid(b, {
    role: 'officer',
    gender,
    weapon: 'none',
    armor: 'cloth',
    attire: { tunic: '#6b5236', accent: '#c8a040', tex: 'cloth', leg: '#5a4630', boot: false, head: 'none' },
  });
  // cross held at the chest
  b.box(0.06, 0.46, 0.06, b.civAccent, { y: 1.0, z: 0.16 });
  b.box(0.24, 0.06, 0.06, b.civAccent, { y: 1.1, z: 0.16 });
  return b.finish();
}

// ---------------------------------------------------------------------------
// Building constructors
// ---------------------------------------------------------------------------

function buildStructure(type: string, ctx: BuildContext): THREE.Group {
  const b = new Builder(ctx);
  if (buildIncaStructure(b, type)) return b.finish();
  if (buildCivDomestic(b, type)) return b.finish();
  switch (type) {
    case 'center_steam':
      if (b.civId === CivId.CARAL) buildCaralCenter(b, 3.4);
      else buildHouse(b, 3.4, true);
      break;
    case 'center_imperial':
      buildCivic(b, 3.6, 'stone', true);
      break;
    case 'center_war':
      buildConcrete(b, 3.4, true);
      break;
    // Legacy era models kept for mod overrides; no campaign era maps to *_atomic or *_information.
    case 'center_atomic':
      buildConcrete(b, 3.6, true);
      break;
    case 'center_information':
      buildModern(b, 3.6, true);
      break;
    case 'center_modern':
      buildModern(b, 3.8, true);
      break;

    // The Moche dwellings by level fall here for any other people in the mission, which keeps its own house.
    case 'house_steam':
    case 'house_moche_quincha':
    case 'house_moche_empty':
    case 'house_moche_adobe':
    case 'house_chavin_cane':
    case 'house_chavin_stone':
    case 'house_chavin_patio':
    case 'house_moche_fine':
    case 'house_wari_room':
    case 'house_wari_yard':
    case 'house_wari_patio':
      if (b.civId === CivId.CARAL) buildCaralHouse(b, 1.8);
      else buildHouse(b, 1.8, false);
      break;
    case 'house_imperial':
      buildCivic(b, 1.9, 'stone');
      break;
    case 'house_war':
      buildConcrete(b, 1.9, false);
      break;
    case 'house_atomic':
      buildConcrete(b, 2.0, false);
      break;
    case 'house_information':
      buildModern(b, 2.0, false);
      break;
    case 'house_modern':
      buildModern(b, 2.1, false);
      break;

    case 'fire_altar':
      buildCaralFireAltar(b, 1.9);
      break;
    case 'mill_steam':
      if (b.civId === CivId.CARAL) buildCaralDepot(b, 1.9);
      else buildDropsite(b, 1.9, 'wood');
      break;
    case 'mill_imperial':
      buildDropsite(b, 2.0, 'brick');
      break;
    case 'mill_modern':
      buildConcrete(b, 2.0, false);
      break;
    case 'plant_food':
      buildModern(b, 2.1, false);
      break;

    case 'sawmill_steam':
      buildDropsite(b, 1.9, 'wood');
      break;
    case 'sawmill_imperial':
      buildDropsite(b, 2.0, 'brick');
      break;
    case 'sawmill_modern':
      buildConcrete(b, 2.0, false);
      break;
    case 'plant_materials':
      buildModern(b, 2.1, false);
      break;

    case 'smelter_steam':
      buildDropsite(b, 1.9, 'brick');
      break;
    case 'smelter_imperial':
      buildDropsite(b, 2.0, 'stone');
      break;
    case 'smelter_modern':
      buildConcrete(b, 2.1, false);
      break;
    case 'plant_silver':
      buildModern(b, 2.2, false);
      break;

    case 'refinery':
      buildCivic(b, 2.2, 'stone');
      break;
    case 'plant_stone':
      buildModern(b, 2.3, true);
      break;

    case 'barracks_steam':
      buildBarracks(b, 2.6, 'wood');
      break;
    case 'barracks_imperial':
      buildBarracks(b, 2.7, 'brick');
      break;
    case 'barracks_war':
      buildMilitary(b, 2.7);
      break;
    case 'barracks_atomic':
      buildMilitary(b, 2.8);
      break;
    case 'barracks_information':
      buildModern(b, 2.8, false);
      break;
    case 'barracks_modern':
      buildModern(b, 2.9, false);
      break;

    case 'arsenal_steam':
      buildBarracks(b, 2.5, 'wood');
      break;
    case 'arsenal_imperial':
      buildBarracks(b, 2.6, 'brick');
      break;
    case 'arsenal_war':
      buildMilitary(b, 2.6);
      break;
    case 'arsenal_atomic':
      buildMilitary(b, 2.7);
      break;
    case 'arsenal_information':
      buildModern(b, 2.7, false);
      break;
    case 'arsenal_modern':
      buildModern(b, 2.8, false);
      break;

    case 'stable_steam':
      buildStable(b, 2.7, 'wood');
      break;
    case 'stable_imperial':
      buildStable(b, 2.8, 'brick');
      break;
    case 'stable_war':
      buildMilitary(b, 2.8);
      break;
    case 'stable_atomic':
      buildMilitary(b, 2.9);
      break;
    case 'stable_information':
      buildModern(b, 2.9, false);
      break;
    case 'stable_modern':
      buildModern(b, 3.0, false);
      break;

    case 'factory_imperial':
      buildFactory(b, 3.0, 'brick');
      break;
    case 'factory_war':
      buildMilitary(b, 3.0);
      break;
    case 'factory_atomic':
      buildMilitary(b, 3.1);
      break;
    case 'factory_information':
      buildModern(b, 3.1, true);
      break;
    case 'factory_modern':
      buildModern(b, 3.2, true);
      break;

    case 'wall':
    case 'wall_colonial':
    case 'wall_modern':
      buildWall(b, type.endsWith('_modern') ? 'modern' : type.endsWith('_colonial') ? 'colonial' : 'stone');
      break;
    case 'gate':
    case 'gate_colonial':
    case 'gate_modern':
      buildGate(b, type.endsWith('_modern') ? 'modern' : type.endsWith('_colonial') ? 'colonial' : 'stone');
      break;
    case 'tower':
    case 'tower_colonial':
    case 'tower_modern':
      buildTower(b, type.endsWith('_modern') ? 'modern' : type.endsWith('_colonial') ? 'colonial' : 'stone');
      break;

    case 'fortress_imperial':
      buildFortress(b, 3.4, 'stone');
      break;
    case 'fortress_war':
      buildFortress(b, 3.4, 'concrete');
      break;
    case 'fortress_atomic':
      buildFortress(b, 3.5, 'concrete');
      break;
    case 'fortress_information':
      buildModern(b, 3.5, false);
      break;
    case 'fortress_modern':
      buildModern(b, 3.6, false);
      break;
    case 'pirca':
      buildPirca(b);
      break;
    case 'camp_tent':
      buildCampTent(b, CAMP_TENT);
      return b.finish();
    case 'chiefs_tent':
      buildCampTent(b, CHIEFS_TENT);
      return b.finish();
    case 'casa_tungasuca':
      buildTungasucaHouse(b);
      return b.finish();
    case 'casona_cusco':
      buildCuscoCasona(b);
      return b.finish();
    case 'casa_paja':
      buildStrawHouse(b);
      return b.finish();
    case 'casa_costa':
      buildCoastHouse(b);
      return b.finish();

    case 'market_steam':
      buildMarket(b, 2.6, 'wood');
      break;
    case 'market_imperial':
      buildMarket(b, 2.7, 'brick');
      break;
    case 'market_moche':
      buildMocheExchange(b, 2.7);
      break;
    case 'market_modern':
      buildConcrete(b, 2.7, false);
      break;
    case 'exchange_information':
      buildModern(b, 2.8, false);
      break;
    case 'exchange_modern':
      buildModern(b, 2.9, false);
      break;

    case 'institute_imperial':
      buildCivic(b, 2.7, 'stone');
      break;
    case 'institute_war':
      buildMilitary(b, 2.7);
      break;
    case 'institute_atomic':
      buildMilitary(b, 2.8);
      break;
    case 'institute_information':
      buildModern(b, 2.8, true);
      break;
    case 'institute_modern':
      buildModern(b, 2.9, true);
      break;

    case 'farm':
      buildFarm(b);
      break;

    case 'anden':
      buildFarm(b, true);
      break;

    case 'wonder':
      buildWonder(b);
      break;

    default:
      buildHouse(b, 2.5, false);
  }
  // the wonder is a self-contained monument (no civic banner/glowing accent)
  if (type !== 'wonder') addCivAccent(b);
  return b.finish();
}

type FortStyle = 'stone' | 'colonial' | 'modern';

function buildWall(b: Builder, style: FortStyle): void {
  const wall = style === 'modern' ? b.pal.concrete : style === 'colonial' ? b.pal.brick : b.pal.stone;
  const cap = style === 'modern' ? b.pal.darkMetal : b.pal.detail;
  b.box(2.2, style === 'modern' ? 1.5 : 1.8, 0.9, wall, { y: style === 'modern' ? 0.75 : 0.9 });
  b.box(2.35, 0.18, 1.05, cap, { y: style === 'modern' ? 1.55 : 1.82 });
  if (style === 'modern') {
    b.box(1.2, 0.18, 1.05, b.pal.darkMetal, { y: 1.2 });
  } else {
    b.box(0.45, 0.6, 1.05, b.pal.darkWood, { x: -0.7, y: 2.1 });
    b.box(0.45, 0.6, 1.05, b.pal.darkWood, { x: 0.7, y: 2.1 });
  }
}

/**
 * A pirca: a low dry-stone parapet of fieldstone, chest-high and unplastered, with no crenels (Yahuar Pampa's
 * Carmenca defences). Two courses of irregular stones on a wider footing, a few capstones on top.
 */
function buildPirca(b: Builder): void {
  const stone = mixHex('#b3aa94', b.pal.stone, 0.2);
  const dark = mixHex(stone, '#5c5647', 0.3);
  const light = mixHex(stone, '#d2cab6', 0.35);
  b.box(2.3, 0.35, 1.05, dark, { y: 0.17, tex: 'fieldstone' });
  b.box(2.2, 0.45, 0.85, stone, { y: 0.55, tex: 'fieldstone' });
  b.box(2.1, 0.3, 0.7, light, { y: 0.92, tex: 'fieldstone' });
  const caps: [number, number, number, number][] = [
    [-0.75, 0.5, 0.06, 0.2],
    [-0.15, 0.42, -0.08, -0.15],
    [0.5, 0.55, 0.05, 0.35],
  ];
  for (const [x, w, z, ry] of caps) b.box(w, 0.18, 0.5, dark, { x, y: 1.15, z, ry, tex: 'fieldstone' });
}

/**
 * A tent of a host on the march (Yahuar Pampa's Chanca camp, which Cieza gives tents): light cloth on two poles, the
 * stays and their pegs. No banner or emblem: no source gives the camp one.
 */
function buildCampTent(b: Builder, size: TentSize): void {
  const { half, ridge } = size;
  const key = `tent-${half.w}`;
  const cloth = CAMP_CLOTH;
  const pole = '#6b4a33';
  const cord = '#b08f52';
  b.shape(`${key}-cloth`, () => tentCloth(size), cloth, { roughness: 0.95, metalness: 0 });
  b.shape(`${key}-flap`, () => tentFlap(size), cloth, { roughness: 0.95, metalness: 0 });
  b.shape(`${key}-door`, () => tentDoor(size), '#241b15', { roughness: 0.95, metalness: 0 });
  for (const end of [-1, 1]) {
    const z = end * (half.d + 0.06);
    b.box(0.1, ridge + 0.25, 0.1, pole, { y: (ridge + 0.25) / 2, z, sharp: true });
    // The stays lean out from the pole's head to a peg on each side.
    const reach = half.w * 0.55;
    const length = Math.hypot(reach, ridge);
    for (const side of [-1, 1]) {
      b.box(0.04, length, 0.04, cord, {
        x: (side * reach) / 2,
        y: ridge / 2 + 0.05,
        z: z + end * 0.25,
        rz: side * Math.atan2(reach, ridge),
        sharp: true,
      });
      b.box(0.08, 0.22, 0.08, pole, { x: side * reach, y: 0.11, z: z + end * 0.25, sharp: true });
    }
  }
  for (const side of [-1, 1]) {
    for (const u of [-0.5, 0, 0.5]) {
      b.box(0.08, 0.2, 0.08, pole, { x: side * (half.w + 0.25), y: 0.1, z: u * half.d, sharp: true });
    }
  }
}

/** A house of the southern highlands around 1800: its body, its two slopes and the ends that rise to the ridge. */
interface HighlandBody {
  x?: number;
  z?: number;
  /** Along the ridge and across it. */
  w: number;
  d: number;
  h: number;
  rise: number;
  /** The ridge runs across the front instead of along it. */
  turned?: boolean;
  roof: 'tile' | 'straw';
  wall: string;
  /** The ground floor in stone, up to this height. */
  stone?: number;
}

const HIGHLAND = { lime: '#ddd3bd', adobe: '#b39a76', stone: '#a49c8c', tile: '#d8c6a0', straw: '#c3ab78' } as const;

function highlandBody(b: Builder, o: HighlandBody): void {
  const { w, d, h, rise } = o;
  const x = o.x ?? 0;
  const z = o.z ?? 0;
  const straw = o.roof === 'straw';
  const thick = straw ? 0.17 : 0.1;
  const over = straw ? 0.2 : 0.24;
  const size = (along: number, up: number, across: number) =>
    o.turned ? ([across, up, along] as const) : ([along, up, across] as const);
  const stone = o.stone ?? 0;
  if (stone > 0)
    b.box(...size(w + 0.06, stone, d + 0.06), HIGHLAND.stone, { x, y: stone / 2, z, tex: 'cutstone', sharp: true });
  b.box(...size(w, h - stone, d), o.wall, { x, y: stone + (h - stone) / 2, z, tex: 'plaster', sharp: true });
  // The two ends, as one wedge under the slopes.
  const wedge = b.shape(
    `highland-gable-${w}-${d}-${rise}`,
    () => {
      const end = new THREE.Shape([
        new THREE.Vector2(-d / 2, 0),
        new THREE.Vector2(d / 2, 0),
        new THREE.Vector2(0, rise),
      ]);
      return new THREE.ExtrudeGeometry(end, { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2);
    },
    o.wall,
    { x, y: h, z, tex: 'plaster' },
  );
  if (!o.turned) wedge.rotation.y = Math.PI / 2;
  const pitch = Math.atan2(rise, d / 2);
  const slope = Math.hypot(rise, d / 2) + over;
  for (const s of [-1, 1]) {
    const across = (s * Math.cos(pitch) * slope) / 2;
    const y = h + rise - (Math.sin(pitch) * slope) / 2 + thick / 2;
    b.box(...size(w + 0.3, thick, slope), straw ? HIGHLAND.straw : HIGHLAND.tile, {
      x: o.turned ? x + across : x,
      y,
      z: o.turned ? z : z + across,
      ...(o.turned ? { rz: -s * pitch } : { rx: s * pitch }),
      tex: straw ? 'thatch' : 'roof',
      texScale: 2,
      sharp: true,
    });
  }
  b.box(...size(w + 0.32, 0.1, straw ? 0.26 : 0.16), straw ? HIGHLAND.straw : HIGHLAND.tile, {
    x,
    y: h + rise + thick,
    z,
    tex: straw ? 'thatch' : 'roof',
    sharp: true,
  });
}

/** A dark opening with its lintel on a wall that looks to the front (`z` is the wall's face). */
function highlandOpening(b: Builder, x: number, y: number, z: number, w: number, h: number, frame: string): void {
  b.box(w, h, 0.05, '#241b15', { x, y: y + h / 2, z, sharp: true });
  b.box(w + 0.16, 0.08, 0.1, frame, { x, y: y + h + 0.04, z, sharp: true });
}

/**
 * Túpac Amaru's house at Tungasuca. Documented: a main body of two storeys stands. The front, the roof of tile and the
 * low wing with its yard are the game's (`docs/historia/campanas/tupac_amaru.md`).
 */
function buildTungasucaHouse(b: Builder): void {
  const front = 0.42;
  highlandBody(b, {
    x: -0.45,
    z: -0.6,
    w: 3.5,
    d: 2,
    h: 2.5,
    rise: 0.75,
    roof: 'tile',
    wall: HIGHLAND.lime,
    stone: 0.3,
  });
  highlandOpening(b, -0.45, 0, front, 0.62, 1.15, b.pal.darkWood);
  for (const x of [-1.6, 0.7]) highlandOpening(b, x, 0.55, front, 0.34, 0.45, b.pal.darkWood);
  for (const x of [-1.6, -0.45, 0.7]) highlandOpening(b, x, 1.6, front, 0.38, 0.55, b.pal.darkWood);
  highlandBody(b, {
    x: 1.7,
    z: 0.75,
    w: 2.3,
    d: 1.3,
    h: 1.35,
    rise: 0.5,
    turned: true,
    roof: 'tile',
    wall: HIGHLAND.adobe,
  });
  // The yard's wall, open towards the road.
  for (const [x, z, w, d] of [
    [-2.05, 1.1, 0.18, 1.5],
    [-1.5, 1.85, 1.2, 0.18],
    [0.65, 1.85, 0.9, 0.18],
  ] as const) {
    b.box(w, 0.6, d, HIGHLAND.adobe, { x, y: 0.3, z, tex: 'plaster', sharp: true });
  }
  b.group.name = 'casa_tungasuca';
}

/**
 * The seat of the Junta: one of Cusco's casonas. Documented for the type: cut stone below, adobe above, tile, and wings
 * round a paved yard. No source says in which house the Junta sat (`docs/historia/campanas/junta_cusco.md`).
 */
function buildCuscoCasona(b: Builder): void {
  const front = 2.04;
  highlandBody(b, { z: 1.25, w: 4.2, d: 1.5, h: 2.6, rise: 0.6, roof: 'tile', wall: HIGHLAND.lime, stone: 1.25 });
  b.box(0.98, 1.24, 0.1, HIGHLAND.stone, { y: 0.62, z: front, tex: 'cutstone', sharp: true });
  highlandOpening(b, 0, 0, front + 0.05, 0.66, 1.06, HIGHLAND.stone);
  for (const x of [-1.45, 1.45]) highlandOpening(b, x, 0.5, front, 0.34, 0.42, HIGHLAND.stone);
  // One open balcony of wood over the door, and a window either side.
  highlandOpening(b, 0, 1.5, front - 0.02, 0.5, 0.75, b.pal.darkWood);
  b.box(1.3, 0.07, 0.36, b.pal.darkWood, { y: 1.44, z: front + 0.14, sharp: true });
  b.box(1.3, 0.05, 0.05, b.pal.darkWood, { y: 1.8, z: front + 0.29, sharp: true });
  for (let i = 0; i < 6; i++) {
    b.box(0.04, 0.36, 0.04, b.pal.darkWood, { x: -0.6 + i * 0.24, y: 1.62, z: front + 0.29, sharp: true });
  }
  for (const x of [-1.45, 1.45]) highlandOpening(b, x, 1.6, front - 0.02, 0.38, 0.6, b.pal.darkWood);
  for (const s of [-1, 1]) {
    highlandBody(b, {
      x: s * 1.55,
      z: -0.75,
      w: 2.5,
      d: 1.1,
      h: 1.9,
      rise: 0.42,
      turned: true,
      roof: 'tile',
      wall: HIGHLAND.lime,
    });
  }
  b.box(2, 0.05, 2.5, HIGHLAND.stone, { y: 0.03, z: -0.75, tex: 'cutstone', sharp: true });
  b.box(2.02, 1.3, 0.18, HIGHLAND.adobe, { y: 0.65, z: -1.95, tex: 'plaster', sharp: true });
  b.group.name = 'casona_cusco';
}

/** A comunero's room of adobe under ichu, the same house as the villages' (`casa_paja` of the colonial kit). */
function buildStrawHouse(b: Builder): void {
  highlandBody(b, { w: 2.5, d: 1.7, h: 1.05, rise: 0.8, roof: 'straw', wall: HIGHLAND.adobe });
  highlandOpening(b, -0.2, 0, 0.86, 0.42, 0.72, b.pal.darkWood);
  b.box(0.7, 0.2, 0.22, HIGHLAND.adobe, { x: 0.75, y: 0.1, z: 0.98, tex: 'plaster', sharp: true });
  b.group.name = 'casa_paja';
}

/** A body of the coast, where it does not rain: adobe walls and a flat roof of canes and clay behind a low coping. */
function coastBody(b: Builder, o: { x: number; z: number; w: number; d: number; h: number; wall: string }): void {
  const { x, z, w, d, h, wall } = o;
  b.box(w, h, d, wall, { x, y: h / 2, z, tex: 'plaster', sharp: true });
  b.box(w - 0.24, 0.06, d - 0.24, COAST_ROOF, { x, y: h + 0.02, z, tex: 'plaster', sharp: true });
  for (const s of [-1, 1]) {
    b.box(w, 0.2, 0.14, wall, { x, y: h + 0.1, z: z + s * (d / 2 - 0.07), tex: 'plaster', sharp: true });
    b.box(0.14, 0.2, d - 0.28, wall, { x: x + s * (w / 2 - 0.07), y: h + 0.1, z, tex: 'plaster', sharp: true });
  }
}

const COAST_ROOF = '#a8926c';

/**
 * A commander's house on the coast of Lima around 1821. Documented for the type: walls of adobe and flat roofs of canes
 * or mats under clay (Stevenson, 1825). Which house each army used, its plan and its yard are the game's
 * (`docs/historia/campanas/real_felipe.md`, `lima_1821.md`).
 */
function buildCoastHouse(b: Builder): void {
  const front = 0.55;
  coastBody(b, { x: -0.2, z: -0.5, w: 3.8, d: 2.1, h: 1.75, wall: HIGHLAND.lime });
  highlandOpening(b, -0.2, 0, front, 0.66, 1.2, b.pal.darkWood);
  // Windows with their turned bars.
  for (const x of [-1.45, 1.05]) {
    highlandOpening(b, x, 0.5, front, 0.5, 0.75, b.pal.darkWood);
    for (let i = 0; i < 4; i++) {
      b.box(0.04, 0.75, 0.05, b.pal.darkWood, { x: x - 0.18 + i * 0.12, y: 0.88, z: front + 0.05, sharp: true });
    }
  }
  // The lantern that lights the hall through the roof, and a lower wing along the yard.
  b.box(0.55, 0.36, 0.5, HIGHLAND.lime, { x: -0.2, y: 1.95, z: -0.6, tex: 'plaster', sharp: true });
  b.box(0.36, 0.22, 0.05, '#241b15', { x: -0.2, y: 1.97, z: -0.34, sharp: true });
  coastBody(b, { x: 1.6, z: 1.1, w: 1.1, d: 1.7, h: 1.3, wall: HIGHLAND.adobe });
  b.box(0.05, 0.85, 0.42, '#241b15', { x: 1.03, y: 0.43, z: 1.2, sharp: true });
  // The yard's wall, open towards the road.
  for (const [x, z, w, d] of [
    [-2.02, 1.25, 0.16, 1.4],
    [-1.4, 1.9, 1.4, 0.16],
    [0.68, 1.9, 0.75, 0.16],
  ] as const) {
    b.box(w, 0.7, d, HIGHLAND.adobe, { x, y: 0.35, z, tex: 'plaster', sharp: true });
  }
  // A bench of adobe and a shade of canes over the door.
  for (const x of [-0.95, 0.55]) b.box(0.07, 1.3, 0.07, b.pal.darkWood, { x, y: 0.65, z: 1.25, sharp: true });
  b.box(1.75, 0.06, 0.85, HIGHLAND.straw, { x: -0.2, y: 1.33, z: 0.95, rx: 0.07, tex: 'thatch', sharp: true });
  b.group.name = 'casa_costa';
}

function buildGate(b: Builder, style: FortStyle): void {
  const wall = style === 'modern' ? b.pal.concrete : style === 'colonial' ? b.pal.brick : b.pal.stone;
  const door = style === 'modern' ? b.pal.darkMetal : b.pal.darkWood;
  b.box(0.55, 2.4, 1.0, wall, { x: -0.95, y: 1.2 });
  b.box(0.55, 2.4, 1.0, wall, { x: 0.95, y: 1.2 });
  b.box(2.45, 0.35, 1.1, b.pal.detail, { y: 2.45 });
  b.box(1.2, 1.9, 0.35, door, { y: 0.95 });
  b.box(0.15, 0.5, 0.5, b.pal.metal, { x: 0.42, y: 1.0 });
}

function buildTower(b: Builder, style: FortStyle): void {
  const wall = style === 'modern' ? b.pal.concrete : style === 'colonial' ? b.pal.brick : b.pal.stone;
  b.cyl(1.1, 1.35, 3.0, style === 'modern' ? 8 : 10, wall, { y: 1.5 });
  b.cyl(1.3, 1.3, 0.35, style === 'modern' ? 8 : 10, b.pal.detail, { y: 3.15 });
  if (style === 'modern') {
    b.box(1.0, 0.5, 0.35, b.pal.darkMetal, { y: 3.3 });
  } else {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      b.box(0.28, 0.65, 0.28, b.pal.detail, { x: Math.cos(a) * 1.15, y: 3.55, z: Math.sin(a) * 1.15 });
    }
    b.box(0.9, 0.9, 0.9, b.pal.darkWood, { y: 2.5 });
  }
}

/** Civic accent: a banner with the player color. */
function addCivAccent(b: Builder): void {
  if (b.isAndean) return; // Andean buildings carry their own banner + emblem
  b.cyl(0.03, 0.03, 2.2, 6, b.pal.darkWood, { y: 3.0, x: -1.5, z: -0.4 });
  b.box(0.55, 0.22, 0.05, b.civPrimary, { y: 3.4, x: -1.2, z: -0.4, metalness: 0.4, roughness: 0.5 });
  b.box(0.2, 0.22, 0.05, b.civAccent, { y: 3.4, x: -1.45, z: -0.4, metalness: 0.4 });
}

// --- building pieces ---

/** Windows with frame and glowing glass, on one face of a box of width `w`. */
function addWindows(
  b: Builder,
  w: number,
  y: number,
  z: number,
  n: number,
  o: { span?: number; emissiveIntensity?: number } = {},
): void {
  const span = o.span ?? 0.24;
  const frameCol = '#26211c';
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * w * span;
    b.box(w * 0.15, w * 0.2, w * 0.05, frameCol, { x, y, z });
    b.box(w * 0.09, w * 0.13, w * 0.06, b.pal.emissive, {
      x,
      y,
      z,
      emissive: b.pal.emissive,
      emissiveIntensity: o.emissiveIntensity ?? 1.5,
      transparent: true,
      opacity: 0.9,
    });
    // ledge
    b.box(w * 0.17, w * 0.03, w * 0.06, frameCol, { x, y: y - w * 0.12, z });
  }
}

// ---------------------------------------------------------------------------
// Andean (pre-Hispanic) architecture. Style-driven so rival civilizations read
// as different at a glance (a Caral base is not a European cottage).
// Sources: docs/historia/arquitectura.md.
// ---------------------------------------------------------------------------

/** Wall colour for the civ's Andean architecture profile (earth / stone / masonry). */
function andeanWall(b: Builder): string {
  const p = b.pal.primary;
  // Caral's plastered stone reads light and sandy, not the darker adobe of the
  // later north-coast huacas (sources: caral.md, arquitectura.md).
  if (b.civId === CivId.CARAL && b.context.caralSetpiece) return mixHex(p, '#d8c8a8', 0.86);
  // Killke and the valley ayllus share the ayllu kit's warm fieldstone/plaster language.
  if (b.civId === CivId.INCA_KILLKE || b.civId === CivId.AYLLUS) return mixHex(p, '#d2c2a6', 0.65);
  // The post-1532 Inca keep fieldstone under a lighter lime/earth render.
  if (isColonialAndeanProfile(b.arch)) return mixHex(p, '#d8c8a8', 0.6);
  switch (b.arch.wall) {
    case 'megalithic':
      return mixHex(p, '#b4aca0', 0.78);
    case 'adobe':
      return mixHex(p, '#c8a878', 0.72);
    default:
      return mixHex(p, '#a89e8c', 0.72); // fieldstone / cut-stone
  }
}

/** Architecture wall material -> model texture kind (data-driven, one place). */
const WALL_TEX: Record<WallMaterial, TexKind> = {
  adobe: 'adobe',
  fieldstone: 'fieldstone',
  'cut-stone': 'cutstone',
  megalithic: 'megalith',
  brick: 'brick',
  concrete: 'concrete',
  metal: 'metal',
};

/** Architecture roof material -> model texture kind. */
const ROOF_TEX: Record<RoofMaterial, TexKind> = {
  thatch: 'thatch',
  'flat-stone': 'flatstone',
  tile: 'roof',
  'flat-metal': 'flatmetal',
};

function andeanTex(b: Builder): TexKind {
  // The post-1532 Inca keep fieldstone under a lighter lime/earth render.
  if (isColonialAndeanProfile(b.arch)) return 'plaster';
  // Chavín's carved stone reads better with the lighter procedural stone map
  // than with the near-black megalith AI texture. Caral uses the same light
  // stone for its plastered platforms and houses.
  if (b.civId === CivId.INCA_KILLKE || b.civId === CivId.AYLLUS) return 'plaster';
  if (b.civId === CivId.CHAVIN || (b.civId === CivId.CARAL && b.context.caralSetpiece)) return 'stone';
  return WALL_TEX[b.arch.wall];
}

/** Foundation texture: terraces are always fieldstone, else the wall material. */
function foundationTex(b: Builder): TexKind {
  if (b.arch.foundation !== 'terrace') return andeanTex(b);
  return b.civId === CivId.INCA_KILLKE || b.civId === CivId.AYLLUS ? 'stone' : 'fieldstone';
}

/** Facade texture from the architecture profile for the colonial/republican builders. */
function facadeTex(b: Builder, fallback: TexKind): TexKind {
  return WALL_TEX[b.arch.wall] ?? fallback;
}

/** Roof texture from the architecture profile (thatch / flat-stone / tile / flat-metal). */
function roofTex(b: Builder, fallback: TexKind): TexKind {
  return ROOF_TEX[b.arch.roof] ?? fallback;
}

function andeanStone(b: Builder): string {
  return mixHex(b.pal.primary, '#9c9182', 0.8);
}

/** Republican concrete facade colour + texture, shared by the republican builders. */
function concreteWall(b: Builder): { wall: string; tex: TexKind } {
  return { wall: mixHex(b.pal.concrete, '#ffffff', 0.6), tex: facadeTex(b, 'concrete') };
}

/** Thatch colour (straw) shared by the Andean roofs. */
function andeanThatch(b: Builder): string {
  return mixHex('#d8b65e', b.pal.primary, 0.18);
}

/** Stepped stone platform (the Andean "huaca" base). */
function andeanPlatform(b: Builder, w: number, tiers: number): void {
  const stone = andeanStone(b);
  const tex = foundationTex(b);
  for (let i = 0; i < tiers; i++) {
    const t = w * (1.24 - i * 0.08);
    b.box(t, w * 0.14, t, stone, { y: w * 0.07 + i * w * 0.14, tex });
  }
}

/** Terraced base (stepped retaining walls with flat surfaces) — highland / Inca. */
function andeanTerraceBase(b: Builder, w: number, tiers: number): number {
  const stone = andeanStone(b);
  const wall = andeanWall(b);
  const tex = andeanTex(b);
  const h = w * 0.14;
  let y = 0;
  for (let i = 0; i < tiers; i++) {
    const t = w * (1.3 - i * 0.1);
    b.box(t, h, t, stone, { y: y + h / 2, tex: 'fieldstone' });
    b.box(t * 0.84, h * 0.32, t * 0.84, wall, { y: y + h * 0.68, tex });
    y += h;
  }
  return y;
}

/** Base chosen by the architecture profile; returns the height of the platform top. */
function andeanFoundation(b: Builder, w: number, tiers: number): number {
  switch (b.arch.foundation) {
    case 'none':
      return 0;
    case 'plinth':
      b.box(w * 1.06, w * 0.1, w * 1.06, andeanStone(b), { y: w * 0.05, tex: foundationTex(b) });
      return w * 0.1;
    case 'terrace':
      return andeanTerraceBase(b, w, tiers);
    default:
      andeanPlatform(b, w, tiers);
      return tiers * w * 0.14;
  }
}

/** Cyclopean corner blocks (altiplano megalithic style). */
function andeanMegaliths(b: Builder, w: number, baseY: number): void {
  const stone = mixHex(b.pal.primary, '#c2baae', 0.82);
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const) {
    b.box(w * 0.22, w * 0.34, w * 0.22, stone, {
      x: sx * w * 0.5,
      y: baseY + w * 0.17,
      z: sz * w * 0.5,
      tex: andeanTex(b),
    });
  }
}

/** Hanging textile bands (Inca tapestries). */
function andeanTapestries(b: Builder, w: number, baseY: number): void {
  for (let i = -1; i <= 1; i++) {
    b.box(w * 0.16, w * 0.3, 0.05, i % 2 ? b.civSecondary : b.civAccent, {
      x: i * w * 0.3,
      y: baseY + w * 0.3,
      z: w * 0.48,
    });
  }
}

/** Thatch gable roof with a deep eave and a darker ridge bundle. */
function andeanThatchRoof(b: Builder, w: number, y: number): void {
  const thatch = andeanThatch(b);
  const ridge = mixHex(thatch, '#7a5a24', 0.38);
  const o = { tex: 'thatch' as TexKind, texScale: 2 };
  b.box(w * 1.18, w * 0.1, w * 0.68, thatch, { y, z: w * 0.26, rx: 0.6, ...o });
  b.box(w * 1.18, w * 0.1, w * 0.68, thatch, { y, z: -w * 0.26, rx: -0.6, ...o });
  b.box(w * 1.2, w * 0.1, w * 0.2, ridge, { y: y + w * 0.2, ...o });
  b.box(w * 1.19, w * 0.05, 0.07, mixHex(thatch, '#5a4018', 0.35), { y: y + w * 0.28 });
  // Colonial-era partial tiling: a short tile band on one slope and the ridge, the documented
  // hybrid of thatch with reused Spanish tile (docs/historia/arquitectura.md).
  if (isColonialAndeanProfile(b.arch)) {
    const tile = mixHex('#b0603c', b.pal.primary, 0.2);
    // Sit the tile patch on the front slope and the ridge, not inside the thatch.
    b.box(w * 0.62, 0.06, w * 0.36, tile, { x: w * 0.18, y: y + w * 0.06, z: w * 0.24, rx: 0.6, tex: 'roof' });
    b.box(w * 0.46, 0.07, w * 0.18, tile, { y: y + w * 0.27, tex: 'roof' });
  }
}

/** Recessed wall niches (Andean masonry / altiplano). */
function andeanNiches(b: Builder, w: number, tex: TexKind): void {
  const dark = mixHex(b.pal.primary, '#3a332a', 0.6);
  for (let i = -1; i <= 1; i++) {
    b.box(w * 0.14, w * 0.3, 0.06, dark, { x: i * w * 0.28, y: w * 0.42, z: w * 0.46, tex });
  }
}

/** Painted frieze band (coastal adobe — Moche/Chimú reliefs). */
function andeanFrieze(b: Builder, w: number): void {
  b.box(w * 0.96, w * 0.1, w * 0.96, b.civAccent, { y: w * 0.66 });
  for (let i = -1; i <= 1; i++) {
    b.box(w * 0.1, w * 0.1, 0.04, b.civSecondary, { x: i * w * 0.26, y: w * 0.66, z: w * 0.49 });
  }
}

/** Frontal staircase (stepped). */
function andeanStair(b: Builder, w: number, steps: number): void {
  const stone = andeanStone(b);
  for (let i = 0; i < steps; i++) {
    b.box(w * 0.34, w * 0.08, w * 0.14, stone, {
      y: w * 0.04 + i * w * 0.08,
      z: w * (0.5 + i * 0.07),
      tex: andeanTex(b),
    });
  }
}

/** A stone watchtower (chullpa-like). */
function andeanTower(b: Builder, w: number, x: number, z: number): void {
  const stone = andeanStone(b);
  b.cyl(w * 0.16, w * 0.2, w * 0.9, 8, stone, { x, y: w * 0.45, z, tex: andeanTex(b) });
  b.cyl(w * 0.2, w * 0.16, w * 0.12, 8, b.pal.darkMetal, { x, y: w * 0.95, z });
}

/** Civ banner: pole + cloth + the civ's emblem glyph. */
function andeanBanner(b: Builder, x: number, y: number, z: number, size: number): void {
  b.cyl(0.02, 0.02, size, 6, b.pal.darkWood, { x, y: y + size * 0.5, z });
  b.box(size * 0.5, size * 0.34, 0.02, b.civPrimary, { x: x + size * 0.24, y: y + size * 0.78, z });
  addEmblem(b, x + size * 0.24, y + size * 0.78, z + 0.03, size * 0.34);
}

/** The civ's procedural emblem, drawn as a small glyph facing +Z. */
function addEmblem(b: Builder, x: number, y: number, z: number, s: number): void {
  const c = b.civAccent;
  const c2 = b.civSecondary;
  const dark = mixHex(b.civPrimary, '#20180f', 0.5);
  switch (b.emblem) {
    case 'sun':
      b.cyl(s * 0.28, s * 0.28, 0.03, 12, c, { x, y, z, rx: Math.PI / 2 });
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        b.box(s * 0.1, s * 0.08, 0.03, c2, { x: x + Math.cos(a) * s * 0.42, y: y + Math.sin(a) * s * 0.42, z, rz: a });
      }
      break;
    case 'feline':
      b.box(s * 0.5, s * 0.42, 0.03, c, { x, y, z });
      b.box(s * 0.12, s * 0.14, 0.04, c, { x: x - s * 0.2, y: y + s * 0.3, z });
      b.box(s * 0.12, s * 0.14, 0.04, c, { x: x + s * 0.2, y: y + s * 0.3, z });
      b.box(s * 0.12, s * 0.1, 0.05, dark, { x: x - s * 0.12, y, z: z + 0.02 });
      b.box(s * 0.12, s * 0.1, 0.05, dark, { x: x + s * 0.12, y, z: z + 0.02 });
      break;
    case 'fret':
      for (let i = 0; i < 4; i++) {
        b.box(s * 0.16, s * 0.16, 0.03, c, { x: x - s * 0.3 + i * s * 0.22, y: y + (i % 2 ? 1 : -1) * s * 0.14, z });
      }
      b.box(s * 0.7, s * 0.1, 0.03, c2, { x, y: y - s * 0.32, z });
      break;
    case 'staff':
      b.box(s * 0.1, s * 0.8, 0.03, c2, { x, y, z });
      b.box(s * 0.34, s * 0.34, 0.03, c, { x, y: y + s * 0.34, z });
      b.box(s * 0.12, s * 0.12, 0.04, dark, { x: x - s * 0.09, y: y + s * 0.34, z: z + 0.02 });
      b.box(s * 0.12, s * 0.12, 0.04, dark, { x: x + s * 0.09, y: y + s * 0.34, z: z + 0.02 });
      break;
    case 'condor':
      b.box(s * 0.14, s * 0.5, 0.03, c, { x, y, z });
      b.box(s * 0.5, s * 0.16, 0.03, c2, { x: x - s * 0.3, y: y + s * 0.16, z, rz: 0.3 });
      b.box(s * 0.5, s * 0.16, 0.03, c2, { x: x + s * 0.3, y: y + s * 0.16, z, rz: -0.3 });
      b.box(s * 0.12, s * 0.12, 0.04, c, { x, y: y + s * 0.3, z });
      break;
    case 'wave':
      for (let i = 0; i < 3; i++) {
        b.box(s * 0.3, s * 0.08, 0.03, i % 2 ? c2 : c, { x, y: y - s * 0.2 + i * s * 0.2, z, rz: 0.4 });
        b.box(s * 0.3, s * 0.08, 0.03, i % 2 ? c : c2, { x: x + s * 0.28, y: y - s * 0.2 + i * s * 0.2, z, rz: -0.4 });
      }
      break;
    case 'geometric':
      b.box(s * 0.44, s * 0.44, 0.03, c, { x, y, z, rz: Math.PI / 4 });
      b.box(s * 0.18, s * 0.18, 0.04, c2, { x, y, z: z + 0.02, rz: Math.PI / 4 });
      break;
    case 'cross':
      b.box(s * 0.12, s * 0.6, 0.03, c, { x, y, z });
      b.box(s * 0.44, s * 0.12, 0.03, c, { x, y: y + s * 0.12, z });
      break;
    case 'sunburst':
      b.cyl(s * 0.22, s * 0.22, 0.03, 10, c, { x, y, z, rx: Math.PI / 2 });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        b.box(s * 0.08, s * 0.2, 0.03, c2, { x: x + Math.cos(a) * s * 0.4, y: y + Math.sin(a) * s * 0.4, z, rz: a });
      }
      break;
    case 'shield':
      b.box(s * 0.5, s * 0.42, 0.03, c, { x, y: y + s * 0.1, z });
      b.cone(s * 0.25, s * 0.3, 4, c, { x, y: y - s * 0.2, z, rz: Math.PI });
      b.box(s * 0.06, s * 0.5, 0.04, c2, { x, y, z: z + 0.02 });
      b.box(s * 0.4, s * 0.06, 0.04, c2, { x, y: y + s * 0.12, z: z + 0.02 });
      break;
  }
}

/** A small civ emblem on a warrior's shield (drawn in the arm's local frame). */
function shieldEmblem(b: Builder, parent: THREE.Object3D): void {
  const c = b.civAccent;
  const c2 = b.civSecondary;
  const x = -0.095;
  const y = -0.3;
  const em = b.emblem;
  if (em === 'sun' || em === 'sunburst') {
    b.cylIn(parent, 0.05, 0.05, 0.02, 10, c, { x, y, rz: Math.PI / 2 });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      b.boxIn(parent, 0.02, 0.02, 0.02, c2, { x, y: y + Math.cos(a) * 0.07, z: Math.sin(a) * 0.07 });
    }
  } else if (em === 'cross' || em === 'shield') {
    b.boxIn(parent, 0.02, 0.12, 0.02, c, { x, y });
    b.boxIn(parent, 0.02, 0.02, 0.1, c, { x, y: y + 0.02 });
  } else if (em === 'geometric' || em === 'fret' || em === 'wave') {
    b.boxIn(parent, 0.02, 0.08, 0.08, c, { x, y, rx: Math.PI / 4 });
    b.boxIn(parent, 0.02, 0.03, 0.03, c2, { x: x - 0.01, y });
  } else {
    b.boxIn(parent, 0.02, 0.06, 0.1, c, { x, y });
    b.boxIn(parent, 0.02, 0.025, 0.025, c2, { x: x - 0.01, y: y + 0.02, z: -0.03 });
    b.boxIn(parent, 0.02, 0.025, 0.025, c2, { x: x - 0.01, y: y + 0.02, z: 0.03 });
  }
}

interface AndeanOpts {
  size: number;
  tiers?: number;
  roof?: 'thatch' | 'flat' | 'shrine';
  tower?: boolean;
  stair?: boolean;
  banner?: boolean;
  /** Building role: only the center (and defensive buildings) carry a civ silhouette. */
  role?: 'center' | 'house' | 'civic' | 'military' | 'fortress' | 'market' | 'dropsite';
}

/** Parameterized Andean building: base + walls + roof, materials/ornament from the arch profile. */
function buildAndeanStructure(b: Builder, o: AndeanOpts): void {
  const w = o.size;
  const wall = andeanWall(b);
  const tex = andeanTex(b);
  const tiers = o.tiers ?? 1;
  const baseY = andeanFoundation(b, w, tiers);
  b.box(w * 0.9, w * 0.62, w * 0.9, wall, { y: baseY + w * 0.31, tex });
  const masonry = b.arch.wall === 'cut-stone' || b.arch.wall === 'megalithic' || b.arch.wall === 'fieldstone';
  if (masonry) {
    const pil = mixHex(b.pal.primary, '#8f8676', 0.8);
    for (let i = -1; i <= 1; i += 2) {
      b.box(0.12, w * 0.66, 0.12, pil, { x: i * w * 0.44, y: baseY + w * 0.33, z: w * 0.44, tex });
      b.box(0.12, w * 0.66, 0.12, pil, { x: i * w * 0.44, y: baseY + w * 0.33, z: -w * 0.44, tex });
    }
  }
  const dark = mixHex(b.pal.primary, '#2a2318', 0.55);
  const adobe = b.arch.wall === 'adobe';
  if (adobe) {
    const base = mixHex(wall, '#8a7a62', 0.38);
    const plaster = mixHex(wall, '#ffffff', 0.3);
    for (const sz of [1, -1]) {
      b.box(w * 0.94, w * 0.14, 0.05, base, { y: baseY + w * 0.07, z: sz * w * 0.452, tex });
      b.box(w * 0.94, w * 0.07, 0.05, plaster, { y: baseY + w * 0.6, z: sz * w * 0.452, tex });
    }
    for (const sx of [1, -1]) {
      b.box(0.05, w * 0.14, w * 0.94, base, { x: sx * w * 0.452, y: baseY + w * 0.07, tex });
      b.box(0.05, w * 0.07, w * 0.94, plaster, { x: sx * w * 0.452, y: baseY + w * 0.6, tex });
    }
  }
  b.box(w * 0.26, w * 0.4, 0.06, dark, { y: baseY + w * 0.2, z: w * 0.46 });
  b.box(w * 0.36, w * 0.08, 0.07, mixHex(b.pal.primary, '#6a5f4a', 0.6), { y: baseY + w * 0.42, z: w * 0.46 });
  if (adobe) {
    const frame = mixHex(wall, '#ffffff', 0.2);
    for (const sx of [-1, 1]) {
      b.box(w * 0.06, w * 0.46, 0.07, frame, { x: sx * w * 0.15, y: baseY + w * 0.23, z: w * 0.465, tex });
      b.box(0.06, w * 0.18, w * 0.16, dark, { x: sx * w * 0.451, y: baseY + w * 0.34, tex });
    }
    b.box(w * 0.36, w * 0.06, 0.07, frame, { y: baseY + w * 0.46, z: w * 0.465, tex });
    b.box(w * 0.3, w * 0.05, w * 0.22, andeanStone(b), { y: 0.025, z: w * 0.53 });
    if (o.role === 'house') {
      const ax = w * 0.62;
      const az = -w * 0.22;
      b.box(w * 0.34, w * 0.4, w * 0.4, wall, { x: ax, y: baseY + w * 0.2, z: az, tex });
      b.box(w * 0.42, w * 0.08, w * 0.5, andeanThatch(b), {
        x: ax,
        y: baseY + w * 0.44,
        z: az,
        ry: Math.PI / 2,
        tex: 'thatch',
      });
    }
  }
  if (b.arch.ornament.niches) andeanNiches(b, w, tex);
  if (b.arch.ornament.frieze) andeanFrieze(b, w);
  if (b.arch.ornament.megalithBlocks) andeanMegaliths(b, w, baseY);
  if (b.arch.ornament.tapestry) andeanTapestries(b, w, baseY);
  const roofY = baseY + w * 0.72;
  let roof = o.roof ?? 'thatch';
  if (roof !== 'shrine' && b.arch.roof === 'flat-stone') roof = 'flat';
  if (roof === 'flat') {
    b.box(w * 1.0, w * 0.12, w * 1.0, andeanStone(b), {
      y: roofY,
      tex: b.arch.roof === 'flat-stone' ? 'flatstone' : andeanTex(b),
    });
    for (let i = -1; i <= 1; i += 2)
      b.box(w * 0.12, w * 0.18, w * 1.0, wall, { x: i * w * 0.46, y: roofY + w * 0.1, tex });
  } else if (roof === 'shrine') {
    andeanThatchRoof(b, w * 0.7, roofY + w * 0.05);
    b.box(w * 0.4, w * 0.34, w * 0.4, wall, { y: roofY + w * 0.2, tex });
    b.box(w * 0.16, w * 0.16, 0.06, dark, { y: roofY + w * 0.18, z: w * 0.2 });
  } else {
    andeanThatchRoof(b, w, roofY);
  }
  if (o.tower) andeanTower(b, w, -w * 0.5, -w * 0.5);
  if (o.stair) andeanStair(b, w, tiers + 2);
  if (o.banner) andeanBanner(b, w * 0.5, baseY + w * 0.6, -w * 0.4, w * 0.9);
  const motif = b.arch.silhouette;
  if (o.role === 'center' || (o.role === 'fortress' && FORTRESS_MOTIFS.has(motif))) {
    addCivSilhouette(b, w, baseY, motif);
  }
}

function buildAndeanHouse(b: Builder, size: number, grand: boolean): void {
  buildAndeanStructure(b, {
    size,
    tiers: grand ? 2 : 1,
    roof: 'thatch',
    stair: grand,
    banner: true,
    role: grand ? 'center' : 'house',
  });
}

function buildAndeanCivic(b: Builder, size: number, tower: boolean, center = false): void {
  buildAndeanStructure(b, {
    size,
    tiers: b.arch.monumentalTiers,
    roof: 'shrine',
    tower,
    stair: true,
    banner: true,
    role: center ? 'center' : 'civic',
  });
}

function buildAndeanMilitary(b: Builder, size: number): void {
  buildAndeanStructure(b, { size, tiers: 1, roof: 'flat', tower: false, banner: true, role: 'military' });
}

function buildAndeanFortress(b: Builder, size: number): void {
  buildAndeanStructure(b, {
    size,
    tiers: Math.max(2, b.arch.monumentalTiers - 1),
    roof: 'flat',
    tower: true,
    stair: true,
    banner: true,
    role: 'fortress',
  });
}

/** Motifs that also read as defensive architecture (fortress). */
const FORTRESS_MOTIFS = new Set<SilhouetteMotif>([
  'ramp',
  'tenon-heads',
  'stone-heads',
  'perimeter-wall',
  'citadel',
  'pucara',
  'terraces',
]);

/**
 * Compact, historically grounded silhouette marker for the base center (and,
 * where it fits, the fortress). Vertical motifs sit on the platform top and
 * ground motifs ring the pad, so the building's shape — not just its colour —
 * identifies the civilization.
 * Sources: `docs/historia/arquitectura.md` §1 and the civ dossiers.
 */
function addCivSilhouette(b: Builder, w: number, baseY: number, motif: SilhouetteMotif): void {
  const stone = andeanStone(b);
  const wall = andeanWall(b);
  const tex = andeanTex(b);
  const dark = mixHex(b.pal.primary, '#2a2318', 0.55);
  const green = mixHex('#4a6a2a', b.pal.primary, 0.4);
  // Vertical motifs sit on the platform top; ground motifs ring the 1.5w pad
  // (radius ~0.8w) so they read around the base without touching the dwellings.
  const tx = w * 0.4;
  const tz = w * 0.35;
  switch (motif) {
    case 'circular-plaza': {
      // Caral: sunken circular plaza with upright stones around the platform.
      ringPlaza(b, 0, w * 0.8, stone, mixHex(b.pal.primary, '#8a7a5a', 0.5), 12, 0, 0.12);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        b.box(w * 0.09, w * 0.3, w * 0.09, stone, {
          x: Math.cos(a) * w * 0.82,
          y: w * 0.15,
          z: Math.sin(a) * w * 0.82,
          tex,
        });
        b.box(w * 0.11, w * 0.05, w * 0.11, dark, {
          x: Math.cos(a) * w * 0.82,
          y: w * 0.31,
          z: Math.sin(a) * w * 0.82,
        });
      }
      break;
    }
    case 'tenon-heads':
      // Chavín: cabezas clavas protruding from the temple wall.
      tenonHeadRow(b, stone, baseY + w * 0.26, w * 0.5, w * 0.16);
      break;
    case 'stone-heads': {
      // Cupisnique: stone heads set into the adobe facade.
      const head = mixHex(b.pal.primary, '#8f8676', 0.78);
      for (let i = -1; i <= 1; i++) {
        b.sphere(w * 0.12, head, { x: i * w * 0.28, y: baseY + w * 0.36, z: w * 0.52 });
        b.box(w * 0.16, w * 0.08, w * 0.06, dark, { x: i * w * 0.28, y: baseY + w * 0.3, z: w * 0.56 });
      }
      break;
    }
    case 'funerary-enclosure': {
      // Paracas: funerary enclosure with wrapped bundles around the platform.
      enclosure(b, w * 1.48, w * 0.18, w * 0.05, wall, tex, 0, 0, 0.02);
      for (const [sx, sz] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ] as const) {
        const x = sx * w * 0.55;
        const z = sz * w * 0.55;
        b.cyl(w * 0.08, w * 0.1, w * 0.26, 8, sz > 0 ? b.civAccent : b.civSecondary, {
          x,
          y: w * 0.26,
          z,
          tex: 'cloth',
        });
        b.sphere(w * 0.09, stone, { x, y: w * 0.42, z });
      }
      break;
    }
    case 'ramp': {
      // Moche / Chincha: access ramp on the front-right face of the platform.
      const adobe = andeanWall(b);
      for (let i = 0; i < 4; i++) {
        b.box(w * 0.3, w * 0.08, w * 0.16, adobe, {
          x: w * 0.28,
          y: w * 0.04 + i * w * 0.08,
          z: w * 0.66 - i * w * 0.08,
          tex: 'brick',
        });
      }
      break;
    }
    case 'low-mound': {
      // Nazca: a broad, low ceremonial mound (Cahuachi) around the platform.
      const earth = mixHex(b.pal.primary, '#c8a878', 0.72);
      b.cyl(w * 0.86, w * 0.9, w * 0.1, 24, earth, { y: w * 0.05, tex: 'dirt', flatShading: true });
      b.cyl(w * 0.7, w * 0.74, w * 0.08, 24, earth, { y: w * 0.14, tex: 'dirt', flatShading: true });
      break;
    }
    case 'stelae': {
      // Recuay: upright carved stelae (Pashash) on the platform top.
      for (const sx of [-1, 1]) {
        b.box(w * 0.12, w * 0.4, w * 0.08, stone, {
          x: tx + sx * w * 0.16,
          y: baseY + w * 0.2,
          z: tz,
          tex,
        });
        b.box(w * 0.16, w * 0.06, w * 0.1, b.civAccent, { x: tx + sx * w * 0.16, y: baseY + w * 0.42, z: tz });
      }
      break;
    }
    case 'perimeter-wall': {
      // Wari: walled compound — high walls with an accent cap and an open front.
      for (const sx of [-1, 1]) {
        b.box(w * 0.08, w * 0.8, w * 1.3, wall, { x: sx * w * 0.72, y: w * 0.4, z: 0, tex });
        b.box(w * 0.1, w * 0.08, w * 1.3, b.civAccent, { x: sx * w * 0.72, y: w * 0.82, z: 0 });
        for (const sz of [-1, 1]) {
          b.box(w * 0.14, w * 0.95, w * 0.14, wall, {
            x: sx * w * 0.7,
            y: w * 0.475,
            z: sz * w * 0.62,
            tex,
          });
          b.box(w * 0.16, w * 0.08, w * 0.16, b.civAccent, {
            x: sx * w * 0.7,
            y: w * 0.99,
            z: sz * w * 0.62,
          });
        }
      }
      b.box(w * 1.3, w * 0.8, w * 0.08, wall, { y: w * 0.4, z: -w * 0.72, tex });
      b.box(w * 1.3, w * 0.08, w * 0.1, b.civAccent, { y: w * 0.82, z: -w * 0.72 });
      b.box(w * 0.42, w * 0.8, w * 0.08, wall, { x: -w * 0.52, y: w * 0.4, z: w * 0.72, tex });
      b.box(w * 0.42, w * 0.8, w * 0.08, wall, { x: w * 0.52, y: w * 0.4, z: w * 0.72, tex });
      break;
    }
    case 'sunken-court': {
      // Tiahuanaco: rectangular sunken patio ring around the platform.
      const cw = w * 1.5;
      const floor = mixHex(b.pal.primary, '#6a6258', 0.6);
      b.box(cw, w * 0.06, cw, floor, { y: w * 0.12, tex });
      b.box(cw, w * 0.24, w * 0.06, stone, { y: w * 0.2, z: cw / 2, tex });
      b.box(cw, w * 0.24, w * 0.06, stone, { y: w * 0.2, z: -cw / 2, tex });
      b.box(w * 0.06, w * 0.24, cw, stone, { x: cw / 2, y: w * 0.2, tex });
      b.box(w * 0.06, w * 0.24, cw, stone, { x: -cw / 2, y: w * 0.2, tex });
      break;
    }
    case 'citadel': {
      // Chimú: walled citadel (Chan Chan) — taller walls, bastions and a gate.
      for (const sx of [-1, 1]) {
        b.box(w * 0.1, w * 1.0, w * 1.3, wall, { x: sx * w * 0.72, y: w * 0.5, z: 0, tex });
        b.box(w * 0.12, w * 0.1, w * 1.3, b.civAccent, { x: sx * w * 0.72, y: w * 1.02, z: 0 });
        for (const sz of [-1, 1]) {
          b.box(w * 0.18, w * 1.15, w * 0.18, wall, {
            x: sx * w * 0.7,
            y: w * 0.575,
            z: sz * w * 0.62,
            tex,
          });
          b.box(w * 0.2, w * 0.1, w * 0.2, b.civAccent, {
            x: sx * w * 0.7,
            y: w * 1.18,
            z: sz * w * 0.62,
          });
        }
      }
      b.box(w * 1.3, w * 1.0, w * 0.1, wall, { y: w * 0.5, z: -w * 0.72, tex });
      b.box(w * 1.3, w * 0.1, w * 0.12, b.civAccent, { y: w * 1.02, z: -w * 0.72 });
      b.box(w * 0.34, w * 1.0, w * 0.1, wall, { x: -w * 0.56, y: w * 0.5, z: w * 0.72, tex });
      b.box(w * 0.34, w * 1.0, w * 0.1, wall, { x: w * 0.56, y: w * 0.5, z: w * 0.72, tex });
      b.box(w * 0.12, w * 1.1, w * 0.12, wall, { x: -w * 0.2, y: w * 0.55, z: w * 0.72, tex });
      b.box(w * 0.12, w * 1.1, w * 0.12, wall, { x: w * 0.2, y: w * 0.55, z: w * 0.72, tex });
      b.box(w * 0.52, w * 0.1, w * 0.14, b.civAccent, { y: w * 1.1, z: w * 0.72 });
      break;
    }
    case 'pucara':
      // Chanca: stone watchtower on the platform, front-right.
      b.cyl(w * 0.12, w * 0.15, w * 0.72, 8, stone, { x: tx, y: baseY + w * 0.36, z: tz, tex });
      b.cyl(w * 0.17, w * 0.13, w * 0.09, 8, stone, { x: tx, y: baseY + w * 0.76, z: tz, tex });
      for (const sx of [-1, 0, 1]) {
        b.box(w * 0.05, w * 0.09, w * 0.05, stone, { x: tx + sx * w * 0.1, y: baseY + w * 0.85, z: tz, tex });
      }
      break;
    case 'chullpa':
      // Collas/Lupaca: square funerary tower (chullpa) on the platform.
      b.box(w * 0.2, w * 0.8, w * 0.2, stone, { x: tx, y: baseY + w * 0.4, z: tz, tex });
      b.box(w * 0.24, w * 0.07, w * 0.24, stone, { x: tx, y: baseY + w * 0.8, z: tz, tex });
      b.box(w * 0.08, w * 0.18, w * 0.03, dark, { x: tx, y: baseY + w * 0.14, z: tz + w * 0.11 });
      break;
    case 'terraces': {
      // Huanca / highland: andenes as projecting agricultural ledges on the facade.
      for (let i = 0; i < 3; i++) {
        b.box(w * 0.86, w * 0.06, w * 0.06, stone, {
          y: baseY + w * 0.08 + i * w * 0.12,
          z: w * 0.5,
          tex,
        });
        b.box(w * 0.8, w * 0.03, w * 0.03, green, {
          y: baseY + w * 0.11 + i * w * 0.12,
          z: w * 0.54,
        });
      }
      break;
    }
    case 'ushnu':
      // Inca: small stepped ushnu platform with a seat, on the platform top.
      b.box(w * 0.36, w * 0.18, w * 0.36, stone, { x: tx, y: baseY + w * 0.09, z: tz, tex });
      b.box(w * 0.24, w * 0.14, w * 0.24, stone, { x: tx, y: baseY + w * 0.25, z: tz, tex });
      b.box(w * 0.09, w * 0.2, w * 0.09, b.civAccent, { x: tx, y: baseY + w * 0.42, z: tz });
      break;
    default:
      break;
  }
  b.finish().userData.civSilhouette = motif;
}

function buildAndeanFarm(b: Builder, terraced = b.arch.foundation === 'terrace'): void {
  const w = 3.0;
  if (!terraced) {
    b.box(w * 0.78, 0.1, w * 0.78, mixHex(b.pal.primary, '#7a6a3a', 0.6), { y: 0.05, tex: 'dirt' });
    buildValleyField(b);
    return;
  }
  // An andén: fieldstone retaining walls with flat planting shelves, a side stair and an acequia.
  const stone = andeanStone(b);
  const wall = andeanWall(b);
  const tex = andeanTex(b);
  const soil = mixHex('#6e5236', b.pal.primary, 0.3);
  const crop = mixHex('#4a6a2a', b.pal.primary, 0.35);
  const tierH = 0.42;
  const shelves = [
    { z: 0.55, w },
    { z: -0.35, w: w * 0.94 },
  ];
  shelves.forEach((shelf, i) => {
    const y = tierH * (i + 1);
    b.box(shelf.w, tierH, 0.16, stone, { y: y - tierH / 2, z: shelf.z, tex: 'fieldstone' });
    b.box(shelf.w * 0.96, 0.07, 0.22, wall, { y: y - 0.035, z: shelf.z, tex });
    b.box(shelf.w * 0.92, 0.08, 0.8, soil, { y: y - 0.04, z: shelf.z - 0.48, tex: 'dirt' });
    const sown = isNaturalLook() ? PREINCA_FIELD[b.civId]?.[i] : undefined;
    if (sown) {
      // Two files along each shelf, set apart so the back one shows between the stalks of the front.
      const half = shelf.w * 0.42;
      const step = CROP_STEP[sown];
      for (const [file, dz] of [0.28, 0.66].entries())
        for (let x = -half + file * step * 0.5; x <= half; x += step) b.plant(sown, x, y, shelf.z - dz, 0.72);
      return;
    }
    for (let k = -1; k <= 1; k++) {
      b.cyl(0.045, 0.06, 0.22, 5, crop, { x: k * shelf.w * 0.26, y: y + 0.12, z: shelf.z - 0.48 });
    }
  });
  // Access stair on the east cheek, one step per shelf.
  for (let s = 0; s < 2; s++) {
    b.box(0.42, tierH, 0.36, stone, { x: w / 2 - 0.2, y: tierH / 2 + s * tierH, z: 0.5 - s * 0.5, tex: 'fieldstone' });
  }
  // The acequia along the top shelf, spilling over the front wall.
  const water = isNaturalLook() ? '#4d5748' : '#3a5a6a';
  b.box(w * 0.8, 0.06, 0.12, water, { y: tierH * 2 + 0.02, z: -0.92 });
  b.box(0.08, tierH, 0.08, water, { x: -w / 2 + 0.3, y: tierH / 2, z: 0.64 });
  // Loose stones cleared from the plots.
  for (const [x, z] of [
    [-1.1, 0.85],
    [0.85, 0.9],
  ] as const) {
    b.box(0.16, 0.12, 0.14, stone, { x, y: 0.06, z, tex: 'fieldstone' });
  }
}

/** The earth borders of a hand-dug plot: heaped by the basket, so no side runs straight nor level (natural light). */
function buildHeapedBanks(b: Builder, w: number, bank: string): void {
  const heaps = 6;
  const step = w / heaps;
  const wander = (n: number) => Math.sin(n * 12.9898) * 0.5;
  for (let side = 0; side < 4; side++) {
    for (let i = 0; i < heaps; i++) {
      const n = side * heaps + i + 1;
      const along = -w / 2 + step * (i + 0.5);
      const out = w / 2 - 0.1 + wander(n) * 0.2;
      const h = 0.16 + wander(n + 40) * 0.07;
      const [x, z] = side < 2 ? [along, side ? out : -out] : [side === 2 ? out : -out, along];
      const ry = (side < 2 ? 0 : Math.PI / 2) + wander(n + 80) * 0.35;
      b.box(step * 1.18, h, 0.27 + wander(n + 120) * 0.1, bank, { x, y: h / 2, z, ry, tex: 'dirt' });
    }
  }
}

/**
 * Irrigated valley field (coast and valley floors, e.g. the Supe): a plot of moist earth inside raised
 * earthen borders, furrow ridges planted with cotton and squash, and a small irrigation ditch along one
 * side. Crops documented for Caral-Supe (cotton, gourds, squash, beans; docs/historia/campanas/caral.md);
 * the plot layout is a game abstraction. Low-poly parts (5-6 sided) keep several fields cheap. In the late
 * city one ridge carries the little maize the dossier records for the final period instead of squash.
 * Caral's mission has no enemy farms, so the field does not need an owner check.
 */
function buildValleyField(b: Builder): void {
  const w = 3.4;
  const earth = '#6e5236';
  const ridge = '#5a3f27';
  const bank = '#8b6b47';
  b.box(w, 0.08, w, earth, { y: 0.04, tex: 'dirt' });
  // Raised earthen borders (bordos) that hold the irrigation water.
  if (isNaturalLook()) buildHeapedBanks(b, w, bank);
  else {
    for (const side of [-1, 1]) {
      b.box(w, 0.16, 0.22, bank, { z: side * (w / 2 - 0.11), y: 0.08, tex: 'dirt' });
      b.box(0.22, 0.16, w - 0.44, bank, { x: side * (w / 2 - 0.11), y: 0.08, tex: 'dirt' });
    }
  }
  // Irrigation ditch inside the upper border.
  b.box(w - 0.6, 0.03, 0.18, isNaturalLook() ? '#4d5748' : '#35534f', { z: -w / 2 + 0.36, y: 0.1, roughness: 0.3 });
  const rows = 6;
  const span = w - 1.0;
  const length = w - 1.1;
  const sown = isNaturalLook() ? PREINCA_FIELD[b.civId] : undefined;
  if (sown) {
    for (let r = 0; r < rows; r++) {
      const x = -span / 2 + (span / (rows - 1)) * r;
      b.box(0.26, 0.1, length, ridge, { x, y: 0.12, z: 0.12, tex: 'dirt' });
      // The late city grows a little maize (documented for the last period).
      const late = b.context.caralLate === true && r === rows - 1;
      b.ridge(late ? 'maize' : sown[r % sown.length]!, x, 0.15, 0.12 - length / 2 + 0.15, 0.12 + length / 2 - 0.15);
    }
    return;
  }
  for (let r = 0; r < rows; r++) {
    const x = -span / 2 + (span / (rows - 1)) * r;
    b.box(0.26, 0.1, length, ridge, { x, y: 0.12, z: 0.12, tex: 'dirt' });
    const cotton = r % 2 === 0;
    // The late city grows a little maize in place of one squash ridge (documented for the last period).
    const maize = b.context.caralLate === true && r === rows - 1;
    const plants = cotton ? 5 : 4;
    for (let k = 0; k < plants; k++) {
      const z = 0.12 - length / 2 + 0.3 + ((length - 0.6) / (plants - 1)) * k;
      if (maize) {
        // Maize plant: a stalk, two drooping leaves, one cob and the tassel. It reuses the field's existing
        // crop colours so the late variant adds no materials (and no draw calls) to the merged model.
        b.cyl(0.045, 0.085, 0.72, 5, '#4d7a2c', { x, y: 0.53, z });
        b.box(0.05, 0.22, 0.11, '#5f8a33', { x: x + 0.09, y: 0.5, z, rz: 0.5 });
        b.box(0.05, 0.22, 0.11, '#5f8a33', { x: x - 0.09, y: 0.62, z, rz: -0.5 });
        b.box(0.06, 0.14, 0.06, '#d08a2c', { x: x + 0.05, y: 0.6, z: z + 0.03 });
        b.box(0.03, 0.1, 0.03, '#f2eee3', { x, y: 0.93, z });
      } else if (cotton) {
        // Cotton shrub with a few open bolls.
        b.cyl(0.13, 0.16, 0.34, 5, '#4d7a2c', { x, y: 0.34, z });
        b.box(0.07, 0.07, 0.07, '#f2eee3', { x: x + 0.06, y: 0.5, z: z - 0.04 });
        b.box(0.06, 0.06, 0.06, '#f2eee3', { x: x - 0.07, y: 0.46, z: z + 0.05 });
      } else {
        // Squash vine: a low spread of leaves and a ripening fruit.
        b.cyl(0.24, 0.26, 0.08, 6, '#5f8a33', { x, y: 0.2, z });
        b.box(0.13, 0.11, 0.15, '#d08a2c', { x: x + 0.1, y: 0.22, z: z + 0.12 });
      }
    }
  }
}

function buildAndeanMarket(b: Builder, size: number): void {
  buildAndeanStructure(b, { size, tiers: 0, roof: 'thatch', banner: true, role: 'market' });
  b.box(size * 1.0, 0.1, size * 0.7, b.civPrimary, { y: size * 0.5, ry: Math.PI / 2 });
  b.box(0.3, 0.2, 0.3, '#efe6d2', { x: -0.25, y: size * 0.12, z: 0.1, tex: 'wood' });
}

function buildHouse(b: Builder, size: number, grand: boolean): void {
  if (b.isAndean) {
    buildAndeanHouse(b, size, grand);
    return;
  }
  const w = size;
  const wallTint = mixHex(b.pal.wood, '#ffffff', 0.52);
  // main wall with a wood grain
  b.box(w * 0.92, w * 0.72, w * 0.92, wallTint, { y: w * 0.36, tex: facadeTex(b, 'wood') });
  // corner posts / vertical beams
  for (let i = -1; i <= 1; i++) {
    b.box(0.09, w * 0.78, 0.09, b.pal.darkWood, { x: i * w * 0.3, y: w * 0.37 });
  }
  // plinth
  b.box(w * 0.96, w * 0.08, w * 0.96, b.pal.darkWood, { y: w * 0.05 });
  // gable roof with tiles
  const roofTint = mixHex(b.pal.roof, '#ffffff', 0.58);
  b.box(w * 1.06, w * 0.16, w * 0.62, roofTint, {
    y: w * 0.82,
    z: w * 0.24,
    rx: 0.55,
    ry: Math.PI / 2,
    tex: roofTex(b, 'roof'),
  });
  b.box(w * 1.06, w * 0.16, w * 0.62, roofTint, {
    y: w * 0.82,
    z: -w * 0.24,
    rx: -0.55,
    ry: Math.PI / 2,
    tex: roofTex(b, 'roof'),
  });
  b.box(w * 1.08, w * 0.12, w * 0.24, roofTint, { y: w * 1.06, ry: Math.PI / 2, tex: roofTex(b, 'roof') });
  // front/rear eave
  b.box(w * 1.06, 0.05, w * 0.16, b.pal.darkWood, { y: w * 0.72, z: w * 0.48 });
  b.box(w * 1.06, 0.05, w * 0.16, b.pal.darkWood, { y: w * 0.72, z: -w * 0.48 });
  // front and rear windows
  addWindows(b, w, w * 0.48, w * 0.47, grand ? 3 : 2);
  addWindows(b, w, w * 0.48, -w * 0.47, grand ? 2 : 1);
  // brick chimney
  b.box(0.24, w * 0.62, 0.24, '#f2e9d8', { x: w * 0.26, y: w * 0.95, z: -w * 0.2, tex: 'brick' });
  b.box(0.3, 0.06, 0.3, b.pal.darkWood, { x: w * 0.26, y: w * 1.26, z: -w * 0.2 });
  // door with frame
  b.box(0.36, w * 0.46, 0.06, b.pal.darkWood, { y: w * 0.21, z: w * 0.47 });
  b.box(0.42, 0.05, 0.07, b.pal.darkWood, { y: w * 0.45, z: w * 0.47 });
  // step
  b.box(0.5, 0.06, 0.18, b.pal.darkWood, { y: 0.03, z: w * 0.5 });
  // banner
  b.cyl(0.02, 0.02, w * 0.5, 6, b.pal.darkWood, { y: w * 1.1, x: -w * 0.3, z: -w * 0.3 });
  b.box(0.3, 0.14, 0.02, b.civPrimary, { y: w * 1.2, x: -w * 0.14, z: -w * 0.3 });
}

function buildCivic(b: Builder, size: number, matType: 'stone' | 'brick', center = false): void {
  if (b.isAndean) {
    buildAndeanCivic(b, size, false, center);
    return;
  }
  const wallTint = matType === 'stone' ? '#ece5d8' : '#f0e2d0';
  const w = size;
  b.box(w * 0.9, w * 0.6, w * 0.9, wallTint, { y: w * 0.3, tex: facadeTex(b, matType), roughness: 0.85 });
  // columns
  for (let i = 0; i < 4; i++) {
    b.cyl(0.08, 0.1, w * 0.55, 10, b.pal.stone, { x: (i - 1.5) * w * 0.28, y: w * 0.3, z: w * 0.42 });
  }
  // gable
  b.box(w * 1.0, 0.14, w * 0.42, b.pal.darkMetal, {
    y: w * 0.68,
    z: w * 0.28,
    ry: Math.PI / 2,
    tex: 'metalDark',
    texScale: 2,
  });
  b.box(w * 1.0, 0.14, w * 0.42, b.pal.darkMetal, {
    y: w * 0.68,
    z: -w * 0.28,
    ry: Math.PI / 2,
    tex: 'metalDark',
    texScale: 2,
  });
  b.box(w * 1.0, w * 0.4, 0.14, b.pal.darkMetal, { y: w * 0.86, ry: Math.PI / 4, tex: 'metalDark', texScale: 2 });
  b.box(0.18, w * 0.5, 0.18, b.pal.accent2, { y: w * 0.6, z: w * 0.45 });
  // lantern / clock
  b.box(0.3, 0.4, 0.2, b.pal.darkMetal, { y: w * 1.0, z: w * 0.45 });
  b.box(0.3, 0.1, 0.1, b.pal.emissive, { y: w * 1.05, z: w * 0.45, emissive: b.pal.emissive, emissiveIntensity: 1.5 });
  b.cyl(0.02, 0.02, w * 0.6, 6, b.pal.darkMetal, { y: w * 1.1, z: -w * 0.3 });
  // central door with frame
  b.box(0.3, w * 0.4, 0.06, b.pal.darkMetal, { y: w * 0.2, z: w * 0.46 });
  // side windows
  addWindows(b, w, w * 0.44, w * 0.46, 2, { span: 0.3 });
}

function buildConcrete(b: Builder, size: number, tower: boolean): void {
  if (b.isAndean) {
    // `tower` is only set for the center in the concrete family (center_war).
    buildAndeanCivic(b, size, tower, tower);
    return;
  }
  const w = size;
  b.box(w * 0.92, w * 0.55, w * 0.92, mixHex(b.pal.concrete, '#ffffff', 0.62), {
    y: w * 0.28,
    tex: facadeTex(b, 'concrete'),
  });
  b.box(w * 0.98, w * 0.18, w * 0.98, b.pal.darkMetal, { y: w * 0.09, tex: 'metalDark' });
  if (tower) {
    b.box(w * 0.4, w * 0.7, w * 0.4, mixHex(b.pal.concrete, '#ffffff', 0.62), { y: w * 0.9, tex: 'concrete' });
    b.box(w * 0.46, w * 0.12, w * 0.46, b.pal.darkMetal, { y: w * 1.25, tex: 'metalDark' });
  }
  // door
  b.box(0.32, w * 0.34, 0.06, b.pal.darkMetal, { y: w * 0.18, z: w * 0.47 });
}

function buildModern(b: Builder, size: number, tower: boolean): void {
  const w = size;
  b.box(w * 0.94, w * 0.6, w * 0.94, mixHex(b.pal.metal, '#ffffff', 0.45), {
    y: w * 0.3,
    tex: facadeTex(b, 'metal'),
    texScale: 2,
  });
  b.box(w * 0.96, w * 0.1, w * 0.96, b.pal.darkMetal, { y: w * 0.05, tex: 'metalDark' });
  // glass facade
  b.box(w * 0.86, w * 0.5, 0.06, b.civPrimary, {
    y: w * 0.32,
    z: w * 0.47,
    metalness: 0.7,
    roughness: 0.2,
    transparent: true,
    opacity: 0.6,
  });
  // LED strips
  for (let i = 0; i < 4; i++) {
    b.box(w * 0.82, 0.04, 0.04, b.pal.emissive, {
      y: w * 0.22 + i * w * 0.12,
      z: w * 0.47,
      emissive: b.pal.emissive,
      emissiveIntensity: 1.6,
    });
  }
  if (tower) {
    b.box(w * 0.3, w * 0.9, w * 0.3, mixHex(b.pal.metal, '#ffffff', 0.45), { y: w * 1.05, tex: 'metal', texScale: 2 });
    b.box(w * 0.36, w * 0.1, w * 0.36, b.pal.darkMetal, { y: w * 1.5, tex: 'metalDark' });
    b.cyl(0.04, 0.04, w * 0.5, 6, b.pal.darkMetal, { y: w * 1.75 });
    b.sphere(0.1, b.pal.emissive, { y: w * 2.0, emissive: b.pal.emissive, emissiveIntensity: 2 });
  }
  b.cyl(0.02, 0.02, w * 0.5, 6, b.pal.darkMetal, { y: w * 0.9, x: -w * 0.3 });
  b.box(w * 0.3, 0.14, 0.02, b.civPrimary, { y: w * 0.95, x: -w * 0.14 });
  // input
  b.box(0.36, w * 0.3, 0.06, b.pal.darkMetal, { y: w * 0.15, z: w * 0.47 });
}

function buildBarracks(b: Builder, size: number, wallType: 'wood' | 'brick'): void {
  if (b.isAndean) {
    buildAndeanMilitary(b, size);
    return;
  }
  const w = size;
  const wallTint = wallType === 'wood' ? mixHex(b.pal.wood, '#ffffff', 0.5) : mixHex(b.pal.brick, '#ffffff', 0.5);
  const roofTint = mixHex(b.pal.roof, '#ffffff', 0.58);
  b.box(w * 0.9, w * 0.5, w * 0.7, wallTint, { y: w * 0.25, tex: facadeTex(b, wallType) });
  b.box(w * 0.94, w * 0.07, w * 0.74, b.pal.darkWood, { y: w * 0.04 });
  b.box(w * 1.0, w * 0.14, w * 0.44, roofTint, {
    y: w * 0.56,
    z: w * 0.16,
    rx: 0.55,
    ry: Math.PI / 2,
    tex: roofTex(b, 'roof'),
  });
  b.box(w * 1.0, w * 0.14, w * 0.44, roofTint, {
    y: w * 0.56,
    z: -w * 0.16,
    rx: -0.55,
    ry: Math.PI / 2,
    tex: roofTex(b, 'roof'),
  });
  b.box(w * 1.02, w * 0.1, w * 0.2, roofTint, { y: w * 0.74, ry: Math.PI / 2, tex: roofTex(b, 'roof') });
  // wide door with frame
  b.box(0.4, w * 0.36, 0.07, b.pal.darkWood, { y: w * 0.16, z: w * 0.36 });
  b.box(0.46, 0.05, 0.08, b.pal.darkWood, { y: w * 0.35, z: w * 0.36 });
  b.box(0.08, 0.4, 0.08, b.pal.darkWood, { x: -0.26, y: w * 0.17, z: w * 0.36 });
  b.box(0.08, 0.4, 0.08, b.pal.darkWood, { x: 0.26, y: w * 0.17, z: w * 0.36 });
  b.cyl(0.02, 0.02, w * 0.5, 6, b.pal.darkWood, { y: w * 0.9, x: -w * 0.35 });
  b.box(0.34, 0.16, 0.02, b.civPrimary, { y: w * 0.92, x: -w * 0.18 });
}

function buildStable(b: Builder, size: number, wallType: 'wood' | 'brick'): void {
  if (b.isAndean) {
    buildAndeanMilitary(b, size);
    return;
  }
  const w = size;
  const wallTint = wallType === 'wood' ? mixHex(b.pal.wood, '#ffffff', 0.5) : mixHex(b.pal.brick, '#ffffff', 0.5);
  const roofTint = mixHex(b.pal.roof, '#ffffff', 0.58);
  b.box(w * 0.9, w * 0.55, w * 0.75, wallTint, { y: w * 0.28, tex: facadeTex(b, wallType) });
  b.box(w * 0.94, w * 0.07, w * 0.79, b.pal.darkWood, { y: w * 0.05 });
  b.box(w * 1.02, w * 0.16, w * 0.5, roofTint, {
    y: w * 0.62,
    z: w * 0.2,
    rx: 0.55,
    ry: Math.PI / 2,
    tex: roofTex(b, 'roof'),
  });
  b.box(w * 1.02, w * 0.16, w * 0.5, roofTint, {
    y: w * 0.62,
    z: -w * 0.2,
    rx: -0.55,
    ry: Math.PI / 2,
    tex: roofTex(b, 'roof'),
  });
  b.box(w * 1.04, w * 0.12, w * 0.22, roofTint, { y: w * 0.8, ry: Math.PI / 2, tex: roofTex(b, 'roof') });
  // wide doors
  b.box(0.4, w * 0.3, 0.07, b.pal.darkWood, { x: -0.22, y: w * 0.16, z: w * 0.38 });
  b.box(0.4, w * 0.3, 0.07, b.pal.darkWood, { x: 0.22, y: w * 0.16, z: w * 0.38 });
  b.box(0.08, w * 0.34, 0.08, b.pal.darkWood, { x: -0.43, y: w * 0.17, z: w * 0.38 });
  b.box(0.08, w * 0.34, 0.08, b.pal.darkWood, { x: 0.43, y: w * 0.17, z: w * 0.38 });
  addWindows(b, w, w * 0.46, w * 0.39, 2, { span: 0.26 });
  b.cyl(0.02, 0.02, w * 0.55, 6, b.pal.darkWood, { y: w * 0.9, x: -w * 0.3 });
}

function buildMilitary(b: Builder, size: number): void {
  if (b.isAndean) {
    buildAndeanMilitary(b, size);
    return;
  }
  const w = size;
  b.box(w * 0.92, w * 0.5, w * 0.8, mixHex(b.pal.concrete, '#ffffff', 0.62), {
    y: w * 0.25,
    tex: facadeTex(b, 'concrete'),
  });
  b.box(w * 0.98, w * 0.16, w * 0.9, b.pal.darkMetal, { y: w * 0.08, tex: 'metalDark' });
  // corner turret
  b.cyl(0.22, 0.28, w * 0.55, 10, mixHex(b.pal.concrete, '#ffffff', 0.62), {
    x: w * 0.34,
    y: w * 0.5,
    z: w * 0.32,
    tex: 'concrete',
  });
  b.box(w * 0.5, w * 0.22, 0.06, b.pal.darkMetal, { y: w * 0.4, z: w * 0.41 });
  b.box(0.34, w * 0.3, 0.06, b.pal.darkMetal, { y: w * 0.16, z: w * 0.41 });
  addWindows(b, w, w * 0.36, w * 0.41, 2, { span: 0.3 });
}

function buildFactory(b: Builder, size: number, wallType: 'brick' | 'wood'): void {
  if (b.isAndean) {
    buildAndeanStructure(b, { size, tiers: 1, roof: 'flat', banner: true });
    return;
  }
  const w = size;
  const wallTint = wallType === 'brick' ? mixHex(b.pal.brick, '#ffffff', 0.5) : mixHex(b.pal.wood, '#ffffff', 0.5);
  b.box(w * 1.0, w * 0.55, w * 0.8, wallTint, { y: w * 0.28, tex: facadeTex(b, wallType) });
  // flat metal roof
  b.box(w * 1.06, w * 0.1, w * 0.9, b.pal.darkMetal, { y: w * 0.55, tex: 'metalDark' });
  // chimneys
  for (let i = -1; i <= 1; i++) {
    b.cyl(0.1, 0.13, w * 0.8, 8, '#f0e2d0', { x: i * w * 0.26, y: w * 0.9, z: -w * 0.25, tex: 'brick' });
  }
  // door
  b.box(0.4, w * 0.34, 0.06, b.pal.darkMetal, { y: w * 0.18, z: w * 0.41, metalness: 0.5 });
  b.box(0.5, 0.1, 0.06, b.pal.emissive, { y: w * 0.5, z: w * 0.41, emissive: b.pal.emissive, emissiveIntensity: 1.2 });
  addWindows(b, w, w * 0.4, w * 0.41, 2, { span: 0.3 });
}

function buildFortress(b: Builder, size: number, matType: 'stone' | 'concrete'): void {
  if (b.isAndean) {
    buildAndeanFortress(b, size);
    return;
  }
  const w = size;
  const wallTint = matType === 'stone' ? mixHex(b.pal.stone, '#ffffff', 0.5) : mixHex(b.pal.concrete, '#ffffff', 0.62);
  // central tower
  b.cyl(w * 0.5, w * 0.62, w * 1.1, 16, wallTint, { y: w * 0.55, tex: facadeTex(b, matType), texScale: 2 });
  b.cyl(w * 0.56, w * 0.5, w * 0.16, 16, b.pal.darkMetal, { y: w * 1.1, tex: 'metalDark' });
  // battlements
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    b.box(0.12, w * 0.16, 0.12, wallTint, {
      x: Math.cos(a) * w * 0.5,
      y: w * 1.16,
      z: Math.sin(a) * w * 0.5,
      tex: facadeTex(b, matType),
    });
  }
  // bastions
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    b.cyl(0.24, 0.3, w * 0.7, 10, wallTint, {
      x: Math.cos(a) * w * 0.85,
      y: w * 0.35,
      z: Math.sin(a) * w * 0.85,
      tex: facadeTex(b, matType),
    });
  }
  // connecting walls
  b.box(w * 1.5, w * 0.45, w * 0.22, wallTint, { y: w * 0.22, z: w * 0.72, tex: facadeTex(b, matType) });
  b.box(w * 1.5, w * 0.45, w * 0.22, wallTint, { y: w * 0.22, z: -w * 0.72, tex: facadeTex(b, matType) });
  b.box(w * 0.22, w * 0.45, w * 1.5, wallTint, { x: w * 0.72, y: w * 0.22, tex: facadeTex(b, matType) });
  b.box(w * 0.22, w * 0.45, w * 1.5, wallTint, { x: -w * 0.72, y: w * 0.22, tex: facadeTex(b, matType) });
  // embrasures
  for (let i = -1; i <= 1; i++) {
    b.box(0.16, 0.1, 0.05, b.pal.darkMetal, { x: i * w * 0.3, y: w * 0.5, z: w * 0.83, metalness: 0.4 });
    b.box(0.16, 0.1, 0.05, b.pal.darkMetal, { x: i * w * 0.3, y: w * 0.5, z: -w * 0.83, metalness: 0.4 });
  }
  // banner
  b.cyl(0.02, 0.02, w * 0.7, 6, b.pal.darkWood, { y: w * 1.4 });
  b.box(w * 0.4, w * 0.2, 0.03, b.civPrimary, { y: w * 1.5, z: 0.2 });
  b.box(0.24, 0.1, 0.05, b.pal.emissive, {
    y: w * 1.08,
    x: w * 0.5,
    z: w * 0.5,
    emissive: b.pal.emissive,
    emissiveIntensity: 1.6,
  });
}

function buildMarket(b: Builder, size: number, wallType: 'wood' | 'brick'): void {
  if (b.isAndean) {
    buildAndeanMarket(b, size);
    return;
  }
  const w = size;
  const wallTint = wallType === 'wood' ? mixHex(b.pal.wood, '#ffffff', 0.5) : mixHex(b.pal.brick, '#ffffff', 0.5);
  b.box(w * 0.9, w * 0.4, w * 0.7, wallTint, { y: w * 0.2, tex: facadeTex(b, wallType) });
  // striped awning
  b.box(w * 1.0, 0.1, w * 0.7, b.civPrimary, { y: w * 0.5, ry: Math.PI / 2, x: 0 });
  for (let i = 0; i < 6; i++) {
    b.box(w * 0.16, 0.11, w * 0.66, i % 2 === 0 ? b.civSecondary : b.civPrimary, {
      y: w * 0.5,
      x: (i - 2.5) * w * 0.16,
      ry: Math.PI / 2,
    });
  }
  // posts
  for (let i = 0; i < 4; i++) {
    b.cyl(0.05, 0.05, w * 0.55, 8, b.pal.darkWood, {
      x: (i % 2 === 0 ? -1 : 1) * w * 0.4,
      y: w * 0.28,
      z: (i < 2 ? -1 : 1) * w * 0.3,
    });
  }
  // merchandise
  b.box(0.3, 0.2, 0.3, '#efe6d2', { x: -0.25, y: w * 0.12, z: 0.1, tex: 'wood' });
  b.box(0.25, 0.25, 0.25, '#e0e6ec', { x: 0.2, y: w * 0.13, z: -0.15, tex: 'metal' });
}

function buildDropsite(b: Builder, size: number, matType: 'wood' | 'brick' | 'stone'): void {
  if (b.isAndean) {
    buildAndeanStructure(b, { size, tiers: 0, roof: 'thatch', banner: true });
    return;
  }
  const w = size;
  const wallTint =
    matType === 'wood'
      ? mixHex(b.pal.wood, '#ffffff', 0.5)
      : matType === 'brick'
        ? mixHex(b.pal.brick, '#ffffff', 0.5)
        : mixHex(b.pal.stone, '#ffffff', 0.5);
  const roofTint = mixHex(b.pal.roof, '#ffffff', 0.58);
  b.box(w * 0.85, w * 0.5, w * 0.7, wallTint, { y: w * 0.25, tex: facadeTex(b, matType) });
  b.box(w * 0.95, w * 0.12, w * 0.42, roofTint, {
    y: w * 0.56,
    z: w * 0.15,
    rx: 0.55,
    ry: Math.PI / 2,
    tex: roofTex(b, 'roof'),
  });
  b.box(w * 0.95, w * 0.12, w * 0.42, roofTint, {
    y: w * 0.56,
    z: -w * 0.15,
    rx: -0.55,
    ry: Math.PI / 2,
    tex: roofTex(b, 'roof'),
  });
  b.box(w * 0.97, w * 0.1, w * 0.2, roofTint, { y: w * 0.72, ry: Math.PI / 2, tex: roofTex(b, 'roof') });
  // door
  b.box(0.3, w * 0.34, 0.05, b.pal.darkWood, { y: w * 0.17, z: w * 0.36 });
  b.cyl(0.02, 0.02, w * 0.4, 6, b.pal.darkWood, { y: w * 0.7, x: -w * 0.28 });
  // loading ramp
  b.box(w * 0.5, 0.06, 0.2, b.pal.darkWood, { y: 0.03, z: w * 0.38 });
}

function buildFarm(b: Builder, forceAnden = false): void {
  if (forceAnden) {
    buildAndeanFarm(b, true);
    return;
  }
  if (b.isAndean && b.civId === CivId.CHAVIN) {
    buildChavinField(b);
    return;
  }
  if (b.isAndean) {
    buildAndeanFarm(b);
    return;
  }
  const w = 3.0;
  b.box(w * 0.7, 0.1, w * 0.7, '#e9e0cd', { y: 0.05, tex: 'dirt' });
  // furrows
  for (let i = -1; i <= 1; i++) {
    b.box(0.1, 0.04, w * 0.62, mixHex(b.pal.wood, '#4a6a2a', 0.5), { z: i * 0.35, y: 0.09 });
  }
  for (let i = -1; i <= 1; i++) {
    b.box(w * 0.62, 0.04, 0.1, mixHex(b.pal.wood, '#4a6a2a', 0.5), { x: i * 0.35, y: 0.09 });
  }
  // shoots
  b.cyl(0.04, 0.05, 0.24, 6, mixHex('#3a6a2a', b.pal.primary, 0.3), { x: -0.4, y: 0.18, z: 0.3 });
  b.cyl(0.04, 0.05, 0.24, 6, mixHex('#3a6a2a', b.pal.primary, 0.3), { x: 0.4, y: 0.18, z: -0.3 });
  b.cyl(0.04, 0.05, 0.24, 6, mixHex('#4a8a2a', b.pal.primary, 0.2), { x: 0.1, y: 0.2, z: 0.2 });
  b.cyl(0.04, 0.05, 0.24, 6, mixHex('#4a8a2a', b.pal.primary, 0.2), { x: -0.2, y: 0.2, z: -0.2 });
  // fencing
  const fence = '#8a6a42';
  for (const [fx, fz] of [
    [-w * 0.36, 0],
    [w * 0.36, 0],
    [0, -w * 0.36],
    [0, w * 0.36],
  ] as const) {
    b.box(0.08, 0.34, 0.08, fence, { x: fx, y: 0.16, z: fz });
    b.box(0.7, 0.05, 0.06, fence, { x: fx, y: 0.2, z: fz });
  }
}

/** "Huaca Sagrada": a monumental stepped Andean platform (victory monument). */
function buildWonder(b: Builder): void {
  const stone = mixHex(b.pal.primary, '#b8ac96', 0.72);
  const head = mixHex(b.pal.primary, '#4a4238', 0.55);
  const w = 7;
  const tierH = 0.62;
  const baseY = tieredPlatform(b, w, 5, tierH, stone, andeanTex(b));
  // top shrine
  b.box(w * 0.32, 0.8, w * 0.32, stone, { y: baseY + 0.4, tex: andeanTex(b) });
  b.box(w * 0.2, 0.45, w * 0.2, b.civAccent, { y: baseY + 1.0, tex: andeanTex(b) });
  // tenon heads protruding from the front faces of the lower tiers
  for (let i = 0; i < 3; i++) {
    tenonHeadRow(b, head, tierH * i + tierH / 2, tierSize(w, i) / 2 + 0.1, w * 0.15);
  }
}

// ---------------------------------------------------------------------------
// Landmarks (visual only). Historically grounded abstractions; sources in
// `LANDMARKS` (`src/model/defs/landmarks.ts`).
// ---------------------------------------------------------------------------

/** Width of tier `i` of a stepped platform (shared by `tieredPlatform` and its ornaments). */
function tierSize(w: number, i: number): number {
  return w * (1.2 - i * 0.16);
}

/** A row of five tenon heads (cabezas clavas) along a front face. */
function tenonHeadRow(b: Builder, color: string, y: number, z: number, spacing: number): void {
  for (let i = -2; i <= 2; i++) b.box(0.34, 0.34, 0.5, color, { x: i * spacing, y, z, tex: andeanTex(b) });
}

/** Stepped platform shared by the monumental landmarks; returns the top height. */
function tieredPlatform(b: Builder, w: number, tiers: number, tierH: number, color: string, tex: TexKind): number {
  for (let i = 0; i < tiers; i++) {
    const t = tierSize(w, i);
    b.box(t, tierH, t, color, { y: tierH / 2 + i * tierH, tex });
  }
  return tiers * tierH;
}

/** Four walls forming a rectangular enclosure (open corners are hidden by the walls). */
function enclosure(
  b: Builder,
  w: number,
  h: number,
  thickness: number,
  color: string,
  tex: TexKind,
  cx = 0,
  cz = 0,
  y = 0,
): void {
  b.box(w, h, thickness, color, { x: cx, y: y + h / 2, z: cz + w / 2, tex });
  b.box(w, h, thickness, color, { x: cx, y: y + h / 2, z: cz - w / 2, tex });
  b.box(thickness, h, w, color, { x: cx + w / 2, y: y + h / 2, z: cz, tex });
  b.box(thickness, h, w, color, { x: cx - w / 2, y: y + h / 2, z: cz, tex });
}

/** Sunken circular plaza: outer ring, darker floor and upright stones. */
function ringPlaza(
  b: Builder,
  cx: number,
  r: number,
  stone: string,
  floor: string,
  blocks: number,
  cz = 0,
  y = 0,
): void {
  b.cyl(r, r, 0.3, 28, stone, { x: cx, y: y + 0.15, z: cz, tex: andeanTex(b), flatShading: true });
  b.cyl(r * 0.82, r * 0.82, 0.34, 28, floor, { x: cx, y: y + 0.17, z: cz, flatShading: true });
  for (let i = 0; i < blocks; i++) {
    const a = (i / blocks) * Math.PI * 2;
    b.box(0.4, 0.55, 0.4, stone, {
      x: cx + Math.cos(a) * r,
      y: y + 0.42,
      z: cz + Math.sin(a) * r,
      tex: andeanTex(b),
    });
  }
}

/** Painted frieze band shared by the adobe huacas (with optional modelled notches). */
function huacaFrieze(b: Builder, w: number, y: number, notches: boolean): void {
  b.box(w * 1.0, 0.34, 0.08, b.civAccent, { y, z: w * 0.62 });
  if (notches) {
    for (let i = -2; i <= 2; i++) {
      b.box(0.32, 0.3, 0.06, b.civSecondary, { x: i * w * 0.18, y, z: w * 0.63 });
    }
  }
}

/** Access ramp shared by the adobe huacas/citadels. */
function adobeRamp(b: Builder, w: number): void {
  const adobe = andeanWall(b);
  for (let i = 0; i < 4; i++) {
    b.box(1.0, 0.12, w * 0.3, adobe, { y: 0.06 + i * 0.12, z: w * 0.36 + i * 0.2, tex: 'brick' });
  }
}

/**
 * A local frame for Caral models: the structure is built in its own +Z-facing
 * coordinates and then rotated into the world. This keeps the pyramid stair,
 * sunken plaza and compound rooms aligned under any placement yaw.
 */
interface CaralFrame {
  x: number;
  z: number;
  y: number;
  yaw: number;
}

function caralFrame(x: number, y: number, z: number, yaw: number): CaralFrame {
  return { x, z, y, yaw };
}

function caralAt(f: CaralFrame, lx: number, lz: number): { x: number; z: number } {
  const p = rotateXZ(lx, lz, f.yaw);
  return { x: f.x + p.x, z: f.z + p.z };
}

function caralBox(
  b: Builder,
  f: CaralFrame,
  w: number,
  h: number,
  d: number,
  color: string,
  lx: number,
  ly: number,
  lz: number,
  tex?: TexKind,
  extraYaw = 0,
): void {
  const p = caralAt(f, lx, lz);
  b.box(w, h, d, color, {
    x: p.x,
    y: f.y + ly,
    z: p.z,
    ry: f.yaw + extraYaw,
    tex,
    flatShading: true,
  });
}

function caralCyl(
  b: Builder,
  f: CaralFrame,
  rt: number,
  rb: number,
  h: number,
  seg: number,
  color: string,
  lx: number,
  ly: number,
  lz: number,
  tex?: TexKind,
): void {
  const p = caralAt(f, lx, lz);
  b.cyl(rt, rb, h, seg, color, { x: p.x, y: f.y + ly, z: p.z, tex, flatShading: true });
}

function caralColors(b: Builder): {
  plaster: string;
  stone: string;
  earth: string;
  dark: string;
  red: string;
  yellow: string;
} {
  // The sources describe stone blocks plastered with clay and painted white,
  // yellow and red. Keep the plaster light and the accents restrained.
  return {
    plaster: mixHex(b.pal.primary, '#eadcc2', 0.92),
    stone: mixHex(b.pal.primary, '#b8ac98', 0.86),
    earth: mixHex(b.pal.primary, '#c8b088', 0.8),
    dark: mixHex(b.pal.primary, '#4a3a28', 0.6),
    red: mixHex(b.pal.primary, '#a24e36', 0.55),
    yellow: mixHex(b.pal.primary, '#c49a48', 0.45),
  };
}

/**
 * Caral pyramid: a broad, low rectangular platform mound with stone retaining
 * faces, plastered upper bands, a wide central staircase, a summit atrium with
 * a hearth, and (optionally) a sunken circular plaza at the foot of the stair.
 *
 * Proportions follow the documented Great Pyramid (broad and low, ~1:7 to 1:10
 * height:base) rather than a steep Egyptian silhouette. The exact dimensions
 * vary between publications; this is a readable RTS abstraction, marked
 * `plausible` in the design dossier.
 */
function buildCaralPyramid(
  b: Builder,
  spec: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    width: number;
    depth: number;
    tiers: number;
    stairWidth: number;
    sunkenPlaza?: boolean;
    roundAltar?: boolean;
  },
): void {
  const f = caralFrame(spec.x, spec.y, spec.z, spec.yaw);
  const { plaster, stone, earth, dark, red, yellow } = caralColors(b);
  const w = spec.width;
  const d = spec.depth;
  const tiers = Math.max(2, spec.tiers);
  const tierH = 0.58;
  const padH = 0.12;
  const stairWidth = spec.stairWidth;

  caralBox(b, f, w * 1.16, padH, d * 1.16, earth, 0, padH / 2, 0, 'dirt');
  for (let i = 0; i < tiers; i++) {
    const tW = w * (1 - i * 0.14);
    const tD = d * (1 - i * 0.14);
    const y = padH + i * tierH + tierH / 2;
    caralBox(b, f, tW, tierH, tD, plaster, 0, y, 0, undefined);
    // Stone retaining face at the base of every terrace.
    caralBox(b, f, tW * 1.015, 0.09, tD * 1.015, stone, 0, padH + i * tierH + 0.045, 0, 'stone');
  }
  const topW = w * (1 - (tiers - 1) * 0.14);
  const topD = d * (1 - (tiers - 1) * 0.14);
  const topY = padH + tiers * tierH;

  // Wide central staircase on the +Z face.
  const stepCount = 12;
  const stairRun = d * 0.2;
  const stepH = topY / stepCount;
  for (let i = 0; i < stepCount; i++) {
    const t = (i + 1) / stepCount;
    const z = d / 2 + stairRun * (1 - t);
    caralBox(b, f, stairWidth, stepH * 1.15, stairRun * 0.55, plaster, 0, stepH * (i + 0.5), z, undefined);
  }
  for (const sx of [-1, 1]) {
    caralBox(
      b,
      f,
      0.16,
      topY,
      stairRun * 0.9,
      stone,
      (sx * stairWidth) / 2,
      topY / 2,
      d / 2 + stairRun * 0.45,
      'stone',
    );
  }

  // Painted bands on the first terrace (white/yellow/red reading).
  caralBox(b, f, w * 1.002, 0.06, d * 1.002, yellow, 0, padH + tierH * 0.72, 0, undefined);
  caralBox(b, f, w * 0.92, 0.05, 0.04, red, 0, padH + tierH * 0.5, d * 0.5 + 0.03, undefined);

  // Summit platform and atrium enclosure, open toward the stair.
  caralBox(b, f, topW * 0.94, 0.1, topD * 0.94, stone, 0, topY + 0.05, 0, 'stone');
  const aw = topW * 0.46;
  const ad = topD * 0.44;
  const wallH = 0.45;
  const wy = topY + 0.1 + wallH / 2;
  caralBox(b, f, aw * 2, wallH, 0.12, stone, 0, wy, -ad, 'stone');
  caralBox(b, f, 0.12, wallH, ad * 2, stone, -aw, wy, 0, 'stone');
  caralBox(b, f, 0.12, wallH, ad * 2, stone, aw, wy, 0, 'stone');
  caralBox(b, f, aw * 0.7, wallH, 0.12, stone, -aw * 0.65, wy, ad, 'stone');
  caralBox(b, f, aw * 0.7, wallH, 0.12, stone, aw * 0.65, wy, ad, 'stone');
  caralBox(b, f, aw * 2.02, 0.06, ad * 2.02, plaster, 0, topY + 0.1, 0, undefined);
  caralCyl(b, f, 0.24, 0.3, 0.2, 10, dark, 0, topY + 0.2, 0, 'stone');
  if (spec.roundAltar) {
    caralCyl(b, f, 0.7, 0.8, 0.22, 16, stone, 0, topY + 0.2, 0, 'stone');
    caralCyl(b, f, 0.34, 0.4, 0.14, 12, dark, 0, topY + 0.37, 0, undefined);
  }

  // Low parapet around the summit edge.
  caralBox(b, f, topW * 0.98, 0.24, 0.14, stone, 0, topY + 0.12, -(topD / 2 - 0.07), 'stone');
  for (const sx of [-1, 1]) {
    caralBox(b, f, 0.14, 0.24, topD * 0.9, stone, sx * (topW / 2 - 0.07), topY + 0.12, 0, 'stone');
  }

  if (spec.sunkenPlaza) buildCaralSunkenPlaza(b, f, d / 2 + w * 0.46 + 0.9, w * 0.46);
}

/**
 * Sunken circular plaza: an earth platform, a stone ring with an opening toward
 * the pyramid, a plastered floor, a central altar and upright stones. The
 * largest one belongs to the Amphitheatre Temple in the Lower Half.
 */
function buildCaralSunkenPlaza(b: Builder, f: CaralFrame, cz: number, radius: number): void {
  const { stone, earth, plaster, dark } = caralColors(b);
  const floor = mixHex(plaster, '#efe4cf', 0.4);
  caralCyl(b, f, radius + 0.8, radius + 0.95, 0.18, 28, earth, 0, 0.09, cz, 'dirt');
  const segments = 24;
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    // opening on the platform side (-Z) for the entry steps
    if (Math.abs(Math.sin(a) + 1) < 0.34) continue;
    const lx = Math.cos(a) * (radius + 0.08);
    const lz = cz + Math.sin(a) * (radius + 0.08);
    caralBox(b, f, (2 * Math.PI * radius) / segments + 0.08, 0.48, 0.3, stone, lx, 0.42, lz, 'stone', -a - Math.PI / 2);
  }
  caralCyl(b, f, radius * 0.9, radius * 0.9, 0.1, 28, floor, 0, 0.22, cz);
  caralCyl(b, f, 0.5, 0.58, 0.34, 12, mixHex(stone, '#d8ccb0', 0.35), 0, 0.44, cz, 'stone');
  caralCyl(b, f, 0.2, 0.28, 0.12, 10, dark, 0, 0.67, cz);
  for (let i = 0; i < 3; i++) {
    caralBox(b, f, 1.4, 0.13, 0.45, floor, 0, 0.16 + i * 0.14, cz - radius - 0.45 + i * 0.4, undefined);
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.16;
    const lx = Math.cos(a) * (radius + 1.0);
    const lz = cz + Math.sin(a) * (radius + 1.0);
    caralBox(b, f, 0.28, 0.72, 0.28, stone, lx, 0.36, lz, 'stone');
    caralBox(b, f, 0.36, 0.07, 0.36, mixHex(stone, '#6a5f4c', 0.45), lx, 0.76, lz, 'stone');
  }
}

/**
 * Low residential compound: stone-and-mud walls around a central patio, with
 * interconnected rooms, a kitchen hearth and storage bins. The Upper Half has
 * larger elite units close to the pyramids; the Lower Half has smaller,
 * multi-purpose residences around the workshops.
 */
function buildCaralCompound(
  b: Builder,
  spec: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    width: number;
    depth: number;
    rooms: number;
    elite: boolean;
    wallHeight?: number;
    wallThickness?: number;
    doorHeadHeight?: number;
  },
): void {
  const f = caralFrame(spec.x, spec.y, spec.z, spec.yaw);
  const { stone, earth, plaster, dark, red, yellow } = caralColors(b);
  const w = spec.width;
  const d = spec.depth;
  const h = spec.wallHeight ?? (spec.elite ? 0.95 : 0.72);
  const t = spec.wallThickness ?? 0.22;
  const rooms = Math.max(3, spec.rooms);

  caralBox(b, f, w * 1.12, 0.1, d * 1.12, mixHex(earth, '#e0d0b0', 0.55), 0, 0.05, 0, undefined);
  // Outer walls; the front (+Z) leaves a doorway.
  caralBox(b, f, w, h, t, stone, 0, h / 2, -d / 2, undefined);
  caralBox(b, f, t, h, d, stone, -w / 2, h / 2, 0, undefined);
  caralBox(b, f, t, h, d, stone, w / 2, h / 2, 0, undefined);
  const door = Math.min(1.1, w * 0.3);
  const frontSegment = (w - door) / 2;
  caralBox(b, f, frontSegment, h, t, stone, -(w / 2 - frontSegment / 2), h / 2, d / 2, undefined);
  caralBox(b, f, frontSegment, h, t, stone, w / 2 - frontSegment / 2, h / 2, d / 2, undefined);
  const doorHead = Math.min(h, spec.doorHeadHeight ?? h);
  if (doorHead < h) {
    caralBox(b, f, door, h - doorHead, t, stone, 0, doorHead + (h - doorHead) / 2, d / 2, undefined);
  }

  // Painted band on the street facade (white/yellow/red reading).
  const bandY = doorHead < h ? Math.max(h * 0.7, doorHead + 0.06) : h * 0.7;
  caralBox(b, f, w * 0.9, 0.07, 0.035, yellow, 0, bandY, d / 2 + t / 2 + 0.02, undefined);
  caralBox(b, f, w * 0.55, 0.05, 0.035, red, 0, Math.min(h - 0.05, bandY + h * 0.15), d / 2 + t / 2 + 0.02, undefined);

  // Interior partitions: a back row of rooms and two side rooms around a patio.
  const innerW = w - 2 * t;
  const innerD = d - 2 * t;
  const backRooms = Math.max(2, Math.floor(rooms / 2));
  const backZ = -d / 2 + innerD * 0.3;
  const partitionH = h * 0.86;
  for (let i = 1; i < backRooms; i++) {
    const lx = -w / 2 + t + (innerW * i) / backRooms;
    caralBox(b, f, 0.11, partitionH, innerD * 0.32, stone, lx, partitionH / 2, backZ, undefined);
  }
  caralBox(b, f, innerW, partitionH, 0.11, stone, 0, partitionH / 2, backZ + innerD * 0.16, undefined);
  for (const side of [-1, 1]) {
    const sideRooms = Math.max(1, Math.floor((rooms - backRooms) / 2));
    for (let i = 1; i <= sideRooms; i++) {
      const lz = -d / 2 + t + (innerD * i) / (sideRooms + 1);
      caralBox(
        b,
        f,
        innerW * 0.3,
        partitionH,
        0.11,
        stone,
        side * (w / 2 - t - innerW * 0.15),
        partitionH / 2,
        lz,
        undefined,
      );
    }
  }
  // Patio floor and household furniture.
  caralBox(b, f, innerW * 0.48, 0.035, innerD * 0.4, mixHex(plaster, '#efe4cf', 0.5), 0, 0.02, d * 0.06, undefined);
  caralCyl(b, f, 0.2, 0.26, 0.18, 9, dark, -w * 0.18, 0.11, d * 0.06);
  if (spec.elite) {
    caralCyl(b, f, 0.3, 0.36, 0.38, 10, mixHex(earth, '#8a7450', 0.4), w * 0.22, 0.21, -d * 0.08, 'dirt');
    caralBox(b, f, 0.9, 0.22, 0.35, stone, w * 0.18, 0.11, d * 0.28, undefined);
    caralCyl(b, f, 0.28, 0.34, 0.32, 10, mixHex(earth, '#8a7450', 0.4), -w * 0.24, 0.18, -d * 0.1, 'dirt');
  } else {
    caralCyl(b, f, 0.26, 0.32, 0.3, 9, mixHex(earth, '#8a7450', 0.4), w * 0.22, 0.17, -d * 0.1, 'dirt');
  }
}

function caralCompoundRoof(
  b: Builder,
  w: number,
  d: number,
  wallTop: number,
  thickness: number,
  wallThickness: number,
): void {
  const group = new THREE.Group();
  group.name = 'caral_roof';
  b.group.add(group);
  const roof = andeanThatch(b);
  const panel = (panelW: number, panelD: number, x: number, z: number, rz = 0): void => {
    const mesh = b.boxIn(group, panelW, thickness, panelD, roof, {
      x,
      y: wallTop + thickness / 2,
      z,
      rz,
      tex: 'thatch',
      texScale: 2,
    });
    mesh.name = 'caral_roof_panel';
  };
  // Cover the enclosed rear and side rooms from the partition geometry, leaving
  // the central patio open.
  const innerW = w - 2 * wallThickness;
  const innerD = d - 2 * wallThickness;
  const rearEdge = -d / 2 + innerD * 0.46;
  const rearDepth = rearEdge + d / 2 + 0.06;
  const sideStart = rearEdge;
  const sideEnd = d / 2 - wallThickness / 2 + 0.04;
  const sideDepth = sideEnd - sideStart;
  const sideWidth = innerW * 0.3 + 0.08;
  const sideX = w / 2 - wallThickness - innerW * 0.15;
  panel(w * 0.96, rearDepth, 0, (rearEdge - d / 2) / 2);
  panel(sideWidth, sideDepth, -sideX, (sideStart + sideEnd) / 2, -0.04);
  panel(sideWidth, sideDepth, sideX, (sideStart + sideEnd) / 2, 0.04);
}

function caralEntryStep(b: Builder, w: number, d: number, color: string): void {
  b.box(w * 0.24, 0.05, d * 0.1, color, { y: 0.03, z: d * 0.56, tex: 'stone' });
}

const CARAL_HOUSE_WALL_HEIGHT = 1.5;
const CARAL_CENTER_WALL_HEIGHT = 1.9;

/** Game-side Caral dwelling: a low walled patio compound, not a generic thatched hut. */
// ---------------------------------------------------------------------------
// Killke (the Cusco valley before the empire): what the ayllus themselves raise.
// The pieces follow the Killke kit that dresses the valley (`src/assets/architecture/killke`): fieldstone
// set in mud, stone gables, steep straw thatch, round stores and open ramadas. No towers, parapets or
// banners: the generic Andean civic and military builders read as a state's buildings, and the Killke
// ayllus of the legend are families (docs/historia/campanas/tambotoco.md). The barracks and the armoury are
// game abstractions; their form is a dwelling and a work shed with the arms in view, not a documented type.
// ---------------------------------------------------------------------------

function killkeColors(b: Builder): { stone: string; wall: string; thatch: string; dark: string; wood: string } {
  return {
    stone: mixHex(b.pal.primary, '#9c907c', 0.88),
    wall: mixHex(b.pal.primary, '#c4ab84', 0.82),
    thatch: andeanThatch(b),
    dark: mixHex(b.pal.primary, '#2a2318', 0.7),
    wood: mixHex(b.pal.primary, '#7a5c46', 0.8),
  };
}

interface KillkeBlock {
  x: number;
  z: number;
  /** Length along the ridge and depth across it, in model units. */
  len: number;
  dep: number;
  wallH: number;
  /** The axis the ridge runs along. */
  along: 'x' | 'z';
  /** Side of the door across the ridge (+1 / -1), or 0 for a blind wall. */
  door: 1 | -1 | 0;
}

/** A Killke house body: fieldstone footing, mud-plastered wall, stepped stone gables and a two-slope thatch. */
function killkeBlock(b: Builder, o: KillkeBlock): void {
  const { stone, wall, thatch, dark, wood } = killkeColors(b);
  const X = o.along === 'x';
  const sx = X ? o.len : o.dep;
  const sz = X ? o.dep : o.len;
  const footH = o.wallH * 0.4;
  b.box(sx + 0.08, footH, sz + 0.08, stone, { x: o.x, y: footH / 2, z: o.z, tex: 'stone' });
  b.box(sx, o.wallH, sz, wall, { x: o.x, y: o.wallH / 2, z: o.z, tex: 'plaster' });
  // Stone gables, stepped: the roof poles rest on them.
  const rise = o.dep * 0.52;
  const steps = 3;
  for (const end of [-1, 1]) {
    for (let i = 0; i < steps; i++) {
      const width = o.dep * (0.8 - (0.62 * (i + 0.5)) / steps);
      const h = rise / steps;
      const y = o.wallH + h * (i + 0.5) - 0.02;
      const off = end * (o.len / 2 - 0.08);
      if (X) b.box(0.16, h, width, stone, { x: o.x + off, y, z: o.z, tex: 'stone' });
      else b.box(width, h, 0.16, stone, { x: o.x, y, z: o.z + off, tex: 'stone' });
    }
  }
  // Thatch: two slopes that overhang the wall, and a bound ridge.
  const overhang = 0.16;
  const run = o.dep / 2 + overhang;
  const pitch = Math.atan2(rise, o.dep / 2);
  const slope = run / Math.cos(pitch) + 0.04;
  const centre = run / 2;
  const y = o.wallH + rise - centre * Math.tan(pitch) + 0.05;
  const roof = { tex: 'thatch' as TexKind, texScale: 2 };
  for (const side of [-1, 1]) {
    if (X) b.box(o.len + 0.3, 0.1, slope, thatch, { x: o.x, y, z: o.z + side * centre, rx: side * pitch, ...roof });
    else b.box(slope, 0.1, o.len + 0.3, thatch, { x: o.x + side * centre, y, z: o.z, rz: -side * pitch, ...roof });
  }
  const ridge = mixHex(thatch, '#7a5a24', 0.4);
  if (X) b.box(o.len + 0.32, 0.1, 0.2, ridge, { x: o.x, y: o.wallH + rise + 0.07, z: o.z, ...roof });
  else b.box(0.2, 0.1, o.len + 0.32, ridge, { x: o.x, y: o.wallH + rise + 0.07, z: o.z, ...roof });
  if (o.door !== 0) {
    // A narrow doorway with a wooden lintel, on the long side.
    const doorH = Math.min(o.wallH * 0.8, 0.86);
    const face = o.door * (o.dep / 2 + 0.005);
    if (X) {
      b.box(0.34, doorH, 0.06, dark, { x: o.x, y: doorH / 2, z: o.z + face });
      b.box(0.52, 0.07, 0.08, wood, { x: o.x, y: doorH + 0.03, z: o.z + face, tex: 'wood' });
    } else {
      b.box(0.06, doorH, 0.34, dark, { x: o.x + face, y: doorH / 2, z: o.z });
      b.box(0.08, 0.07, 0.52, wood, { x: o.x + face, y: doorH + 0.03, z: o.z, tex: 'wood' });
    }
  }
}

/** A low dry-stone wall (pirca) between two points on an axis. */
function killkePirca(b: Builder, x: number, z: number, len: number, along: 'x' | 'z', h = 0.34): void {
  const { stone } = killkeColors(b);
  if (along === 'x') b.box(len, h, 0.2, stone, { x, y: h / 2, z, tex: 'stone' });
  else b.box(0.2, h, len, stone, { x, y: h / 2, z, tex: 'stone' });
}

/** A round store: fieldstone drum, a small high window and a conical thatch. */
function killkeQollqa(b: Builder, x: number, z: number, r: number, h: number): void {
  const { stone, thatch, dark } = killkeColors(b);
  b.cyl(r, r * 1.06, h, 14, stone, { x, y: h / 2, z, tex: 'stone' });
  b.box(0.2, 0.2, 0.06, dark, { x, y: h * 0.62, z: z + r * 0.98 });
  b.cyl(0.04, r * 1.32, h * 0.95, 14, thatch, { x, y: h + h * 0.45, z, tex: 'thatch', texScale: 2 });
  b.cyl(0.07, 0.09, 0.14, 8, mixHex(thatch, '#7a5a24', 0.45), { x, y: h + h * 0.95, z });
}

/** An open ramada: four posts and a flat cane-and-straw cover. */
function killkeRamada(b: Builder, x: number, z: number, w: number, d: number, h: number): void {
  const { thatch, wood } = killkeColors(b);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      b.cyl(0.05, 0.065, h, 6, wood, { x: x + sx * (w / 2 - 0.08), y: h / 2, z: z + sz * (d / 2 - 0.08), tex: 'wood' });
    }
  }
  b.box(w + 0.16, 0.08, d + 0.16, thatch, { x, y: h + 0.04, z, tex: 'thatch', texScale: 2 });
  b.box(w, 0.04, 0.06, wood, { x, y: h - 0.04, z: z + d / 2 - 0.08, tex: 'wood' });
  b.box(w, 0.04, 0.06, wood, { x, y: h - 0.04, z: z - d / 2 + 0.08, tex: 'wood' });
}

/** The dwelling: one gabled room, a pirca yard corner, the grinding stone and the firewood. */
function buildKillkeHouse(b: Builder, size: number): void {
  const w = size;
  const { stone, wood } = killkeColors(b);
  killkeBlock(b, { x: 0, z: -w * 0.12, len: w * 1.0, dep: w * 0.64, wallH: w * 0.52, along: 'x', door: 1 });
  killkePirca(b, -w * 0.5, w * 0.36, w * 0.36, 'z');
  killkePirca(b, -w * 0.26, w * 0.53, w * 0.5, 'x');
  // Batán and its rocking stone by the door.
  b.box(0.34, 0.1, 0.26, stone, { x: w * 0.3, y: 0.05, z: w * 0.36, tex: 'stone' });
  b.cyl(0.07, 0.07, 0.22, 8, stone, { x: w * 0.3, y: 0.14, z: w * 0.36, rz: Math.PI / 2 });
  for (let i = 0; i < 3; i++) {
    b.cyl(0.035, 0.035, 0.5, 6, wood, { x: -w * 0.3, y: 0.05 + i * 0.06, z: w * 0.34, rz: Math.PI / 2, tex: 'wood' });
  }
  b.group.name = 'killke_house';
}

/** The communal store: two round qollqas and the ramada where the hunt and the maize are sorted. */
function buildKillkeStore(b: Builder, size: number): void {
  const w = size;
  const { stone, wall } = killkeColors(b);
  // A swept stone floor ties the three pieces together.
  b.box(w * 1.16, 0.06, w * 1.0, mixHex(stone, '#8a7a62', 0.3), { y: 0.03, tex: 'stone' });
  killkeQollqa(b, -w * 0.3, -w * 0.2, w * 0.26, w * 0.56);
  killkeQollqa(b, w * 0.28, -w * 0.24, w * 0.23, w * 0.5);
  killkeRamada(b, 0, w * 0.26, w * 0.74, w * 0.36, w * 0.46);
  // What is kept: maize in sacks and large jars under the cover.
  for (const [x, r] of [
    [-w * 0.22, 0.13],
    [-w * 0.04, 0.11],
  ] as const) {
    b.cyl(r * 0.7, r, r * 2.1, 10, mixHex(wall, '#a8643c', 0.55), { x, y: r * 1.1, z: w * 0.26, tex: 'dirt' });
  }
  for (let i = 0; i < 3; i++) {
    b.box(0.2, 0.14, 0.26, mixHex(wall, '#c9a45a', 0.5), {
      x: w * 0.14 + i * 0.1,
      y: 0.1 + (i === 1 ? 0.12 : 0),
      z: w * 0.26 + (i === 1 ? 0 : 0.04),
      tex: 'cloth',
    });
  }
  b.group.name = 'killke_store';
}

/** A rack of maces and staves: two forked posts and a rail, the arms leaning on it. */
function killkeArmsRack(b: Builder, x: number, z: number, len: number): void {
  const { stone, wood } = killkeColors(b);
  for (const s of [-1, 1]) b.cyl(0.035, 0.045, 0.62, 6, wood, { x: x + (s * len) / 2, y: 0.31, z, tex: 'wood' });
  b.cyl(0.028, 0.028, len + 0.1, 6, wood, { x, y: 0.58, z, rz: Math.PI / 2, tex: 'wood' });
  const count = 4;
  for (let i = 0; i < count; i++) {
    const px = x - len / 2 + ((i + 0.5) * len) / count;
    b.cyl(0.02, 0.02, 0.7, 5, wood, { x: px, y: 0.33, z: z + 0.1, rx: -0.3, tex: 'wood' });
    // Star-headed stone mace.
    b.cyl(0.065, 0.065, 0.05, 6, stone, { x: px, y: 0.66, z: z + 0.0 });
  }
}

/** The warriors' house: a long gabled hall and a side room round a pirca yard, the maces racked outside. */
function buildKillkeWarriorHouse(b: Builder, size: number): void {
  const w = size;
  killkeBlock(b, { x: 0, z: -w * 0.3, len: w * 1.04, dep: w * 0.42, wallH: w * 0.42, along: 'x', door: 1 });
  killkeBlock(b, { x: -w * 0.36, z: w * 0.2, len: w * 0.5, dep: w * 0.34, wallH: w * 0.34, along: 'z', door: 1 });
  // The yard: closed on the right and the front, with a gap for the way in.
  killkePirca(b, w * 0.5, w * 0.14, w * 0.62, 'z');
  killkePirca(b, w * 0.3, w * 0.46, w * 0.42, 'x');
  killkePirca(b, -w * 0.12, w * 0.46, w * 0.16, 'x');
  killkeArmsRack(b, w * 0.2, w * 0.02, w * 0.4);
  // Two hide shields against the yard wall, in the ayllu's colour: the only sign of whose house it is.
  for (const [x, c] of [
    [w * 0.2, b.pal.primary],
    [w * 0.36, b.civSecondary],
  ] as const) {
    b.cyl(0.16, 0.16, 0.04, 10, c, { x, y: 0.2, z: w * 0.38, rx: Math.PI / 2 - 0.25, tex: 'leather' });
  }
  b.group.name = 'killke_warrior_house';
}

/** The house of arms: a small room and a ramada where slings are braided and the river stones are heaped. */
function buildKillkeArmoury(b: Builder, size: number): void {
  const w = size;
  const { stone, wood } = killkeColors(b);
  killkeBlock(b, { x: -w * 0.28, z: -w * 0.06, len: w * 0.78, dep: w * 0.42, wallH: w * 0.42, along: 'z', door: 1 });
  killkeRamada(b, w * 0.26, -w * 0.08, w * 0.52, w * 0.6, w * 0.42);
  killkePirca(b, w * 0.14, w * 0.42, w * 0.9, 'x');
  // Heaps of rounded sling stones.
  for (const [x, z, n] of [
    [w * 0.14, -w * 0.18, 5],
    [w * 0.36, w * 0.04, 4],
  ] as const) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      b.cyl(0.045, 0.07, 0.1, 6, stone, { x: x + Math.cos(a) * 0.1, y: 0.05, z: z + Math.sin(a) * 0.1 });
    }
    b.cyl(0.045, 0.07, 0.1, 6, stone, { x, y: 0.14, z });
  }
  // Slings hung from the ramada's beam: braided cord in the ayllu's colours.
  for (let i = 0; i < 4; i++) {
    b.box(0.025, 0.36, 0.025, i % 2 ? b.pal.primary : b.civSecondary, {
      x: w * 0.08 + i * w * 0.12,
      y: w * 0.42 - 0.22,
      z: w * 0.2,
      tex: 'cloth',
    });
  }
  // A bundle of staves against the wall.
  for (let i = 0; i < 3; i++) {
    b.cyl(0.02, 0.02, 0.8, 5, wood, { x: -w * 0.04 + i * 0.05, y: 0.38, z: -w * 0.34, rz: 0.2, tex: 'wood' });
  }
  b.group.name = 'killke_armoury';
}

function buildCaralHouse(b: Builder, size: number): void {
  const w = size * 1.8;
  const d = size * 1.55;
  buildCaralCompound(b, {
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    width: w,
    depth: d,
    rooms: 3,
    elite: false,
    wallHeight: CARAL_HOUSE_WALL_HEIGHT,
    wallThickness: 0.26,
    doorHeadHeight: 1.08,
  });
  const { stone, plaster } = caralColors(b);
  // Thatch roofs read as inhabited rooms without turning the whole footprint
  // into a generic gabled house; the patio itself stays open.
  caralCompoundRoof(b, w, d, CARAL_HOUSE_WALL_HEIGHT, 0.1, 0.26);
  caralEntryStep(b, w, d, stone);
  b.cyl(0.12, 0.16, 0.22, 8, mixHex(plaster, '#8a7450', 0.4), {
    x: w * 0.3,
    y: 0.11,
    z: d * 0.28,
    tex: 'dirt',
  });
  b.group.name = 'caral_house';
}

const CARAL_DEPOT_WALL_HEIGHT = 1.15;

/**
 * Caral's communal store: a wide, low walled patio with a covered rear room, stone and plaster
 * walls, an open cane porch and no heraldic banner. The dossier describes the store as a game
 * abstraction; the form follows the documented compound language (docs/historia/campanas/caral.md).
 */
function buildCaralDepot(b: Builder, size: number): void {
  const w = size * 2.1;
  const d = size * 1.65;
  buildCaralCompound(b, {
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    width: w,
    depth: d,
    rooms: 3,
    elite: false,
    wallHeight: CARAL_DEPOT_WALL_HEIGHT,
    wallThickness: 0.24,
    doorHeadHeight: 0.95,
  });
  const { stone, earth } = caralColors(b);
  const f = caralFrame(0, 0, 0, 0);
  caralCompoundRoof(b, w, d, CARAL_DEPOT_WALL_HEIGHT, 0.1, 0.24);
  caralEntryStep(b, w, d, stone);
  // The open porch is the store's readable feature: four posts and a cane-mat awning over the
  // sorting floor, where the surplus is weighed before it goes into the rear room.
  for (const x of [-w * 0.24, w * 0.24]) {
    for (const z of [d * 0.12, d * 0.4]) {
      b.cyl(0.06, 0.08, 1.12, 6, mixHex(earth, '#7a5c3e', 0.35), { x, y: 0.56, z, tex: 'wood' });
    }
  }
  b.box(w * 0.6, 0.06, d * 0.36, andeanThatch(b), { y: 1.16, z: d * 0.27, tex: 'thatch', texScale: 2 });
  // Stored surplus: large mates in the patio and bundles of shicra fibre along the front.
  for (const [x, z, r] of [
    [-w * 0.2, d * 0.08, 0.2],
    [w * 0.02, d * 0.12, 0.17],
    [w * 0.22, d * 0.02, 0.22],
  ] as const) {
    caralCyl(b, f, r * 1.15, r * 1.4, r * 1.5, 10, mixHex(earth, '#8a7450', 0.35), x, r * 0.75, z, 'dirt');
  }
  for (let i = 0; i < 5; i++) {
    caralBox(
      b,
      f,
      w * 0.16,
      0.16,
      0.26,
      mixHex(earth, '#c2a05c', 0.35),
      -w * 0.32 + i * w * 0.16,
      0.08,
      d * 0.32,
      undefined,
    );
  }
  b.group.name = 'caral_depot';
}

/**
 * Caral's sacred-fire altar: a low circular room of plastered stone with a bench, a sunken central hearth and
 * the ventilation duct that runs under the floor to the outside (the documented layout of the altars of the
 * public buildings and residences; the proportions are the game's).
 */
function buildCaralFireAltar(b: Builder, size: number): void {
  const { plaster, stone, dark, red } = caralColors(b);
  const f = caralFrame(0, 0, 0, 0);
  const r = size * 0.95;
  // Plastered floor and a ring of wall, left open at the entrance (south).
  caralCyl(b, f, r, r + 0.05, 0.1, 24, plaster, 0, 0.05, 0, 'stone');
  const segments = 14;
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    if (Math.abs(a - Math.PI / 2) < 0.3) continue;
    const len = ((2 * Math.PI * r) / segments) * 1.02;
    caralBox(
      b,
      f,
      len,
      0.7,
      0.22,
      i % 2 ? plaster : stone,
      Math.cos(a) * r,
      0.4,
      Math.sin(a) * r,
      'stone',
      -a + Math.PI / 2,
    );
  }
  // A painted band on the wall's crest, red as the city's painted walls.
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    if (Math.abs(a - Math.PI / 2) < 0.3) continue;
    const len = ((2 * Math.PI * r) / segments) * 1.02;
    caralBox(b, f, len, 0.06, 0.24, red, Math.cos(a) * r, 0.78, Math.sin(a) * r, undefined, -a + Math.PI / 2);
  }
  // Inner bench and the sunken hearth with its stone rim.
  caralCyl(b, f, r * 0.82, r * 0.82, 0.22, 24, stone, 0, 0.16, 0, 'stone');
  caralCyl(b, f, r * 0.64, r * 0.64, 0.24, 24, plaster, 0, 0.17, 0, 'stone');
  caralCyl(b, f, 0.42, 0.46, 0.2, 14, stone, 0, 0.3, 0, 'stone');
  caralCyl(b, f, 0.3, 0.3, 0.06, 14, dark, 0, 0.38, 0, 'stone');
  // The duct: a covered channel from the hearth out under the wall to the back.
  caralBox(b, f, 0.18, 0.06, r * 1.25, dark, 0, 0.3, -r * 0.62, 'stone');
  caralBox(b, f, 0.34, 0.12, 0.34, stone, 0, 0.12, -r * 1.12, 'stone');
  b.group.name = 'caral_fire_altar';
}

/** The player's Plaza Mayor: a low civic compound with a central hearth-altar and banner. */
function buildCaralCenter(b: Builder, size: number): void {
  const w = size * 1.9;
  const d = size * 1.55;
  buildCaralCompound(b, {
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    width: w,
    depth: d,
    rooms: 6,
    elite: true,
    wallHeight: CARAL_CENTER_WALL_HEIGHT,
    wallThickness: 0.3,
    doorHeadHeight: 1.3,
  });
  const { stone, dark } = caralColors(b);
  const f = caralFrame(0, 0, 0, 0);
  // A prepared central dais and hearth make the building read as a civic place,
  // while the surrounding rooms keep the same residential compound language.
  caralCyl(b, f, 0.92, 1.0, 0.18, 18, stone, 0, 0.09, d * 0.06, 'stone');
  caralCyl(b, f, 0.34, 0.42, 0.26, 12, dark, 0, 0.31, d * 0.06, 'stone');
  caralCompoundRoof(b, w, d, CARAL_CENTER_WALL_HEIGHT, 0.12, 0.3);
  caralEntryStep(b, w, d, stone);
  andeanBanner(b, w * 0.46, 0.62, d * 0.5 + 0.24, 1.15);
  b.group.name = 'caral_center';
}

/** Caral's cane, posts and paint for the player's quincha buildings. */
function caralQuincha(b: Builder): { daub: string; cane: string; wood: string; white: string; mat: string } {
  const { earth, plaster } = caralColors(b);
  return {
    daub: mixHex(earth, '#b08a5e', 0.55),
    cane: '#b99a5e',
    wood: '#6f5034',
    white: mixHex(plaster, '#f2e8d2', 0.6),
    mat: '#cdb98e',
  };
}

/** A gourd bowl or bottle: the vessels of a people without pottery. */
function caralGourd(b: Builder, x: number, y: number, z: number, r: number, bottle = false): void {
  const skin = '#b4803f';
  b.cyl(r, r * 0.62, r * 0.9, 9, skin, { x, y: y + r * 0.45, z });
  if (bottle) b.cyl(r * 0.24, r * 0.8, r * 0.9, 8, skin, { x, y: y + r * 1.3, z });
  else b.cyl(r * 0.86, r * 0.86, 0.02, 9, '#5f4021', { x, y: y + r * 0.9, z });
}

/** A flat roof of cane mats: pale, with the lashed battens showing, not the ochre ichu of the highlands. */
function caralMatRoof(b: Builder, w: number, d: number, top: number, x = 0, z = 0): void {
  const c = caralQuincha(b);
  b.box(w + 0.16, 0.08, d + 0.16, c.mat, { x, y: top + 0.04, z, rx: 0.05 });
  const battens = Math.max(3, Math.round(d / 0.45));
  for (let i = 0; i < battens; i++)
    b.box(w + 0.18, 0.035, 0.05, c.cane, {
      x,
      y: top + 0.09 - (i / (battens - 1) - 0.5) * d * 0.05,
      z: z + (i / (battens - 1) - 0.5) * d,
    });
  for (const s of [-1, 1]) b.box(0.05, 0.035, d + 0.1, c.cane, { x: x + s * w * 0.3, y: top + 0.1, z, rx: 0.05 });
}

/** One quincha room: posts at the corners, mud walls and a flat mat roof; `paint` whitens it and adds the red band. */
function caralQuinchaRoom(
  b: Builder,
  o: { x: number; z: number; w: number; d: number; h: number; y?: number; door?: number; paint?: boolean },
): void {
  const c = caralQuincha(b);
  const { red } = caralColors(b);
  const y = o.y ?? 0.05;
  const t = 0.12;
  const wall = o.paint ? c.white : c.daub;
  domesticWalls(b, o.w, o.d, o.h, t, wall, undefined, { x: o.x, z: o.z, y, door: o.door ?? 0.55, doorHead: 0.98 });
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      b.cyl(0.045, 0.055, o.h + 0.14, 6, c.wood, {
        x: o.x + (sx * o.w) / 2,
        y: y + (o.h + 0.14) / 2,
        z: o.z + (sz * o.d) / 2,
        tex: 'wood',
      });
  if (o.paint) {
    const side = (o.w - (o.door ?? 0.55)) / 2;
    for (const s of [-1, 1])
      b.box(side - 0.08, 0.16, 0.03, red, { x: o.x + s * (o.w / 2 - side / 2), y: y + 0.14, z: o.z + o.d / 2 + 0.012 });
  } else {
    // Bare mud leaves the cane rails showing.
    for (const ry of [0.35, 0.8])
      for (const s of [-1, 1]) b.box(0.03, 0.045, o.d, c.cane, { x: o.x + s * (o.w / 2 + 0.015), y: y + ry, z: o.z });
  }
  caralMatRoof(b, o.w + 0.06, o.d + 0.06, y + o.h + 0.06, o.x, o.z);
}

/**
 * The first dwelling: one room of cane daubed with mud under a mat roof, with its hearth outside. Walls of posts and
 * interwoven caña brava coated in mud are documented for Caral's early period (Shady 2006).
 */
function buildCaralQuinchaHouse(b: Builder, size: number): void {
  const c = caralQuincha(b);
  const { earth, stone } = caralColors(b);
  const w = size * 1.5;
  const d = size * 1.05;
  const z = -size * 0.25;
  b.box(size * 1.85, 0.05, size * 1.6, mixHex(earth, '#e2d4b4', 0.75), { y: 0.025 });
  caralQuinchaRoom(b, { x: 0, z, w, d, h: 1.15 });
  const front = z + d / 2;
  b.box(w * 0.6, 0.04, 0.7, c.mat, { x: -w * 0.18, y: 1.08, z: front + 0.36, rx: 0.12 });
  for (const s of [-1, 1])
    b.cyl(0.03, 0.04, 1.0, 6, c.wood, { x: -w * 0.18 + s * w * 0.26, y: 0.55, z: front + 0.66, tex: 'wood' });
  domesticHearth(b, w * 0.36, front + 0.5, stone, 0.05, 0.2);
  caralGourd(b, -w * 0.3, 0.05, front + 0.3, 0.15);
  caralGourd(b, -w * 0.06, 0.05, front + 0.36, 0.12, true);
  b.group.name = 'caral_quincha';
}

/**
 * Two dwellings wall to wall, plastered and painted: the coat of clay and the paint are documented, the red band
 * and the plan are representative.
 */
function buildCaralPaintedHouses(b: Builder, size: number): void {
  const c = caralQuincha(b);
  const { earth, stone } = caralColors(b);
  const w = size * 1.02;
  const d = size * 1.1;
  const z = -size * 0.28;
  const front = z + d / 2;
  b.box(size * 2.2, 0.06, size * 1.75, mixHex(earth, '#e2d4b4', 0.75), { y: 0.03 });
  for (const s of [-1, 1]) {
    caralQuinchaRoom(b, { x: (s * w) / 2 + s * 0.04, z, w, d, h: s < 0 ? 1.3 : 1.18, paint: true });
    domesticHearth(b, s * w * 0.72, front + 0.62, stone, 0.05, 0.18);
    caralGourd(b, s * w * 0.3, 0.06, front + 0.3, 0.13, s > 0);
  }
  // Cotton drying on a mat, and the low cane fence between the two yards.
  b.box(0.7, 0.03, 0.5, c.mat, { x: 0.42, y: 0.075, z: front + 0.8 });
  for (let i = 0; i < 4; i++)
    b.cyl(0.07, 0.09, 0.1, 6, '#f1ece0', {
      x: 0.24 + (i % 2) * 0.32,
      y: 0.13,
      z: front + 0.7 + Math.floor(i / 2) * 0.2,
    });
  b.box(0.05, 0.42, 0.9, c.cane, { x: 0, y: 0.26, z: front + 0.5 });
  b.group.name = 'caral_painted_houses';
}

/**
 * The rebuilt compound: a low stone platform over the buried rooms, a stair, and three painted dwellings round a
 * small court on top. Miraya's residential subgroup C1 grew this way (Shady et al. 2016); the plan is representative.
 */
function buildCaralPlatformHouses(b: Builder, size: number): void {
  const c = caralQuincha(b);
  const { stone, earth, red } = caralColors(b);
  const w = size * 2.3;
  const d = size * 1.95;
  const top = 0.5;
  // Two builds of the platform: the wider one uses larger stones, as in the last enlargement of the subgroup.
  b.box(w, top - 0.04, d, mixHex(stone, '#9d907a', 0.35), { y: (top - 0.04) / 2, tex: 'fieldstone' });
  b.box(w - 0.24, 0.06, d - 0.24, mixHex(earth, '#e6d8b8', 0.6), { y: top - 0.02 });
  for (let i = 0; i < 3; i++)
    b.box(0.95, top * (1 - i / 3), 0.2, mixHex(stone, '#cfc4ad', 0.4), {
      y: (top * (1 - i / 3)) / 2,
      z: d / 2 + 0.1 + i * 0.2,
      tex: 'fieldstone',
    });
  const rw = size * 0.86;
  caralQuinchaRoom(b, { x: 0, z: -d * 0.23, w: rw * 1.05, d: d * 0.46, h: 1.38, y: top, paint: true });
  for (const s of [-1, 1])
    caralQuinchaRoom(b, { x: s * w * 0.335, z: -d * 0.12, w: rw * 0.8, d: d * 0.62, h: 1.15, y: top, paint: true });
  // The dwelling's own small hearth, in the open court.
  b.cyl(0.24, 0.26, 0.1, 12, c.white, { y: top + 0.05, z: d * 0.22, tex: 'stone' });
  b.cyl(0.15, 0.15, 0.04, 10, '#2f2721', { y: top + 0.11, z: d * 0.22 });
  b.box(w * 0.3, 0.05, 0.03, red, { x: -w * 0.33, y: top - 0.12, z: d / 2 + 0.015 });
  b.box(w * 0.3, 0.05, 0.03, red, { x: w * 0.33, y: top - 0.12, z: d / 2 + 0.015 });
  caralGourd(b, -w * 0.36, top, d * 0.34, 0.16);
  caralGourd(b, -w * 0.24, top, d * 0.38, 0.13, true);
  caralGourd(b, w * 0.36, top, d * 0.36, 0.15);
  b.group.name = 'caral_platform_houses';
}

/**
 * The textile yard: spinners' mats under a ramada, raw cotton in heaps and the warps hung from a pole, where the
 * weft is twined by hand. Twined cloth, spindle whorls and needles are documented; a separate workshop is the game's.
 */
function buildCaralTextileYard(b: Builder, size: number): void {
  const c = caralQuincha(b);
  const { earth, red, yellow } = caralColors(b);
  const w = size * 1.9;
  const d = size * 1.6;
  const base = 0.06;
  const cotton = ['#f1ece0', '#d9c4a0', '#a97f55'];
  b.box(w + 0.1, base, d + 0.1, mixHex(earth, '#e2d4b4', 0.75), { y: base / 2 });
  caralQuinchaRoom(b, { x: -w * 0.29, z: -d * 0.2, w: w * 0.38, d: d * 0.52, h: 1.2, y: base });
  // The ramada.
  const rx = w * 0.2;
  const rz = -d * 0.16;
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      b.cyl(0.045, 0.055, 1.45, 6, c.wood, {
        x: rx + sx * w * 0.25,
        y: base + 0.72,
        z: rz + sz * d * 0.27,
        tex: 'wood',
      });
  caralMatRoof(b, w * 0.56, d * 0.62, base + 1.45, rx, rz);
  // Hanging warps, the twined cloth growing from the top.
  const frame = rz + d * 0.14;
  b.cyl(0.03, 0.03, w * 0.46, 6, c.wood, { x: rx, y: base + 1.15, z: frame, rz: Math.PI / 2, tex: 'wood' });
  for (let i = 0; i < 9; i++)
    b.box(0.018, 0.95, 0.018, cotton[0], { x: rx - w * 0.18 + (i * w * 0.36) / 8, y: base + 0.67, z: frame });
  b.box(w * 0.37, 0.4, 0.03, cotton[1], { x: rx, y: base + 0.94, z: frame, tex: 'cloth' });
  b.box(w * 0.37, 0.05, 0.036, red, { x: rx, y: base + 0.98, z: frame });
  b.box(w * 0.37, 0.05, 0.036, yellow, { x: rx, y: base + 0.86, z: frame });
  // Cotton in its natural colours, spindles in a gourd and a finished net on its pole.
  cotton.forEach((color, i) => {
    b.cyl(0.05, 0.26, 0.26, 8, color, { x: -w * 0.34 + i * 0.52, y: base + 0.13, z: d * 0.3 });
  });
  caralGourd(b, w * 0.34, base, d * 0.12, 0.15);
  for (let i = 0; i < 3; i++)
    b.cyl(0.012, 0.012, 0.42, 5, c.wood, {
      x: w * 0.34 + (i - 1) * 0.05,
      y: base + 0.3,
      z: d * 0.12,
      rz: (i - 1) * 0.25,
    });
  b.box(w * 0.3, 0.05, 0.55, c.mat, { x: w * 0.25, y: base + 0.03, z: d * 0.36 });
  b.group.name = 'caral_textile_yard';
}

/**
 * The bead workshop: three square rooms in a row with small sealed pits in their floors, knapping waste and stone
 * and bone tools, as excavated at the east end of the lower half (Shady 2006). It stands open so the work shows.
 */
function buildCaralBeadWorkshop(b: Builder, size: number): void {
  const c = caralQuincha(b);
  const { earth, stone, dark } = caralColors(b);
  const room = size * 0.72;
  const d = size * 1.0;
  const base = 0.08;
  const beads = ['#3f9a86', '#e6e2da', '#c8643a'];
  b.box(room * 3 + 0.5, base, d + 1.1, mixHex(earth, '#e2d4b4', 0.75), { y: base / 2 });
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * room;
    domesticWalls(b, room, d, i === 1 ? 0.95 : 0.8, 0.1, c.white, undefined, { x, y: base, z: -0.2, door: 0.5 });
    // Pits in the floor, capped with clay but for one that shows its beads.
    for (let k = 0; k < 3; k++) {
      const px = x + (k - 1) * room * 0.24;
      const pz = -0.2 - d * 0.22 + (k % 2) * 0.24;
      b.cyl(0.1, 0.1, 0.02, 9, k === i ? dark : mixHex(earth, '#a98d62', 0.6), { x: px, y: base + 0.015, z: pz });
      if (k === i)
        for (let n = 0; n < 4; n++)
          b.sphere(0.03, beads[(n + i) % 3], {
            x: px + ((n % 2) - 0.5) * 0.08,
            y: base + 0.04,
            z: pz + (n - 1.5) * 0.035,
          });
    }
  }
  // A mat roof over the back of the middle room, the only shade.
  caralMatRoof(b, room, d * 0.5, base + 1.02, 0, -0.2 - d * 0.25);
  // The work outside: an anvil stone, hammerstones, raw chrysocolla and Spondylus, and a string of beads on a mat.
  const z = d / 2 + 0.2;
  b.box(1.1, 0.03, 0.55, c.mat, { x: -room * 0.7, y: base + 0.02, z });
  for (let n = 0; n < 9; n++) {
    const a = (n / 8) * Math.PI;
    b.sphere(0.04, beads[n % 3], {
      x: -room * 0.7 + Math.cos(a) * 0.32,
      y: base + 0.07,
      z: z - 0.1 + Math.sin(a) * 0.18,
    });
  }
  b.box(0.4, 0.2, 0.32, stone, { x: room * 0.35, y: base + 0.1, z, tex: 'fieldstone' });
  b.cyl(0.07, 0.08, 0.1, 7, dark, { x: room * 0.35, y: base + 0.25, z });
  for (let n = 0; n < 4; n++)
    b.box(0.12, 0.09, 0.1, beads[n % 3], {
      x: room * 0.95 + (n % 2) * 0.16,
      y: base + 0.05,
      z: z - 0.1 + (n >> 1) * 0.18,
      ry: n,
    });
  caralGourd(b, room * 1.35, base, z, 0.13);
  b.group.name = 'caral_bead_workshop';
}

// ---------------------------------------------------------------------------
// Player-built economy buildings of Chavín, Moche and Wari. Like Caral's, each culture gets the domestic
// language of its own record instead of the generic stepped-platform structure: Chavín's fieldstone rooms
// of the residential periphery (Wacheqsa, La Banda), the Moche adobe compounds between the huacas, and
// the Wari patio group. Sources and the documented/abstraction split: docs/historia/campanas/chavin.md,
// moche_recuay.md and wari_tiahuanaco.md ("Arquitectura doméstica"). Built at the origin, front at +Z.
// ---------------------------------------------------------------------------

/** Four walls of a w×d room (outer size) with an optional doorway in the front (+Z) wall. */
function domesticWalls(
  b: Builder,
  w: number,
  d: number,
  h: number,
  t: number,
  color: string,
  tex: TexKind | undefined,
  o: { door?: number; doorHead?: number; x?: number; z?: number; y?: number } = {},
): void {
  const x = o.x ?? 0;
  const z = o.z ?? 0;
  const y = o.y ?? 0;
  b.box(w, h, t, color, { x, y: y + h / 2, z: z - d / 2 + t / 2, tex });
  b.box(t, h, d - 2 * t, color, { x: x - w / 2 + t / 2, y: y + h / 2, z, tex });
  b.box(t, h, d - 2 * t, color, { x: x + w / 2 - t / 2, y: y + h / 2, z, tex });
  domesticRun(
    b,
    'x',
    x - w / 2,
    x + w / 2,
    z + d / 2 - t / 2,
    y,
    h,
    t,
    color,
    tex,
    o.door ? [[x, o.door]] : [],
    o.doorHead,
  );
}

/**
 * A straight wall from `a0` to `a1` along X (or Z) at the fixed coordinate `c`, with doorways given as
 * [centre, width]. A doorway lower than the wall keeps a head over it; `sill` adds a raised threshold.
 */
function domesticRun(
  b: Builder,
  axis: 'x' | 'z',
  a0: number,
  a1: number,
  c: number,
  y: number,
  h: number,
  t: number,
  color: string,
  tex: TexKind | undefined,
  gaps: ReadonlyArray<readonly [number, number]>,
  doorHead = h,
  sill = 0,
): void {
  const piece = (from: number, to: number, py: number, ph: number): void => {
    if (to - from <= 0.01 || ph <= 0.01) return;
    const mid = (from + to) / 2;
    const len = to - from;
    if (axis === 'x') b.box(len, ph, t, color, { x: mid, y: py + ph / 2, z: c, tex });
    else b.box(t, ph, len, color, { x: c, y: py + ph / 2, z: mid, tex });
  };
  let cursor = a0;
  for (const [centre, width] of [...gaps].sort((p, q) => p[0] - q[0])) {
    const g0 = centre - width / 2;
    const g1 = centre + width / 2;
    piece(cursor, g0, y, h);
    const head = Math.min(h, doorHead);
    if (head < h) piece(g0, g1, y + head, h - head);
    if (sill > 0) piece(g0, g1, y, sill);
    cursor = g1;
  }
  piece(cursor, a1, y, h);
}

/**
 * A 45° pitched roof over a w×d room whose walls stop at `top`: the ridge runs along X (or Z), and the
 * gable ends are closed with a triangle of `fill` set in the end walls.
 */
function domesticGable(
  b: Builder,
  w: number,
  d: number,
  top: number,
  color: string,
  tex: TexKind,
  o: {
    alongZ?: boolean;
    x?: number;
    z?: number;
    eave?: number;
    thick?: number;
    fill?: string;
    fillTex?: TexKind;
    fillT?: number;
  } = {},
): void {
  const x = o.x ?? 0;
  const z = o.z ?? 0;
  const eave = o.eave ?? 0.25;
  const thick = o.thick ?? 0.12;
  const alongZ = o.alongZ === true;
  const span = alongZ ? w : d;
  const length = alongZ ? d : w;
  const rise = span / 2;
  const slope = (span / 2) * Math.SQRT2 + eave;
  const q = Math.PI / 4;
  const y = top + rise / 2 + thick / 2;
  for (const s of [-1, 1]) {
    if (alongZ) {
      b.box(slope, thick, length + 2 * eave, color, {
        x: x + s * (span / 4 + eave / 4),
        y,
        z,
        rz: -s * q,
        tex,
        texScale: 2,
      });
    } else {
      b.box(length + 2 * eave, thick, slope, color, {
        x,
        y,
        z: z + s * (span / 4 + eave / 4),
        rx: s * q,
        tex,
        texScale: 2,
      });
    }
  }
  if (o.fill) {
    const side = span / Math.SQRT2;
    const ft = o.fillT ?? 0.24;
    for (const s of [-1, 1]) {
      if (alongZ) {
        b.box(side, side, ft, o.fill, { x, y: top, z: z + s * (length / 2 - ft / 2), rz: q, tex: o.fillTex });
      } else {
        b.box(ft, side, side, o.fill, { x: x + s * (length / 2 - ft / 2), y: top, z, rx: q, tex: o.fillTex });
      }
    }
  }
}

/** A large storage jar standing on `y` (wide shoulder, narrow foot and neck). */
function domesticJar(
  b: Builder,
  x: number,
  z: number,
  r: number,
  h: number,
  color: string,
  y = 0,
  band?: string,
): void {
  b.cyl(r, r * 0.55, h * 0.5, 10, color, { x, y: y + h * 0.25, z, tex: 'dirt' });
  b.cyl(r * 0.5, r, h * 0.38, 10, color, { x, y: y + h * 0.69, z, tex: 'dirt' });
  b.cyl(r * 0.42, r * 0.46, h * 0.12, 8, color, { x, y: y + h * 0.94, z });
  if (band) b.cyl(r * 1.01, r * 0.98, h * 0.08, 10, band, { x, y: y + h * 0.52, z });
}

/** An open hearth: three stones around a dark ash bed. */
function domesticHearth(b: Builder, x: number, z: number, stone: string, y = 0, r = 0.26): void {
  b.cyl(r, r, 0.03, 10, '#2f2721', { x, y: y + 0.015, z });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    b.box(0.16, 0.14, 0.14, stone, {
      x: x + Math.cos(a) * r,
      y: y + 0.07,
      z: z + Math.sin(a) * r,
      ry: a,
      tex: 'fieldstone',
    });
  }
}

/** A filled sack or bundle. */
function domesticSack(b: Builder, x: number, z: number, color: string, y = 0, ry = 0): void {
  b.box(0.42, 0.3, 0.3, color, { x, y: y + 0.15, z, ry });
  b.box(0.14, 0.08, 0.14, color, { x: x + Math.cos(ry) * 0.18, y: y + 0.32, z: z - Math.sin(ry) * 0.18, ry });
}

/** A flat roof of cane mats with a thin mud cover, laid on algarrobo beams whose ends show at the front. */
function caneRoof(b: Builder, w: number, d: number, top: number, color: string, wood: string, x = 0, z = 0): void {
  b.box(w + 0.16, 0.09, d + 0.16, color, { x, y: top + 0.045, z, rx: 0.05, tex: 'thatch', texScale: 2 });
  const beams = Math.max(2, Math.round(w / 0.7));
  for (let i = 0; i < beams; i++) {
    const bx = x - w / 2 + (w * (i + 0.5)) / beams;
    b.box(0.08, 0.08, 0.22, wood, { x: bx, y: top - 0.02, z: z + d / 2 + 0.08, tex: 'wood' });
  }
}

// --- Chavín -------------------------------------------------------------------------------------

function chavinColors(b: Builder): {
  stone: string;
  footing: string;
  thatch: string;
  wood: string;
  dark: string;
  earth: string;
} {
  // Fieldstone set in mud mortar (pirca), greyer than Caral's plastered stone; thatch on a timber frame.
  return {
    stone: mixHex(b.pal.primary, '#b4aa96', 0.88),
    footing: mixHex(b.pal.primary, '#958b78', 0.86),
    thatch: andeanThatch(b),
    wood: '#6b4a33',
    dark: '#2e261d',
    earth: mixHex(b.pal.primary, '#8a7458', 0.78),
  };
}

/**
 * A Chavín dwelling: one fieldstone room on a low levelling terrace, a stone-lintel doorway and a 45°
 * thatch roof, with the hearth and the water jar outside. The domestic sectors around the centre are
 * documented (Wacheqsa, La Banda); the plan and the roof are inferred (the roof does not survive).
 * No tenoned heads, niches or dressed courses: those belong to the temple.
 */
function buildChavinHouse(b: Builder, size: number): void {
  const { stone, footing, thatch, wood, dark, earth } = chavinColors(b);
  const w = size * 1.85;
  const d = size * 1.35;
  const h = 1.45;
  const t = 0.26;
  const base = 0.24;
  b.box(w + 0.9, base, d + 1.2, footing, { y: base / 2, z: 0.15, tex: 'stone' });
  b.box(w - 2 * t, 0.02, d - 2 * t, dark, { y: base + 0.01 });
  domesticWalls(b, w, d, h, t, stone, 'stone', { y: base, door: 0.62, doorHead: 1.12 });
  b.box(0.95, 0.12, t + 0.06, footing, { y: base + 1.18, z: d / 2 - t / 2, tex: 'stone' });
  domesticGable(b, w, d, base + h, thatch, 'thatch', { eave: 0.3, fill: stone, fillTex: 'stone', fillT: t });
  domesticHearth(b, -w * 0.3, d / 2 + 0.45, footing, base);
  domesticJar(b, w * 0.18, d / 2 + 0.3, 0.2, 0.5, earth, base);
  for (let i = 0; i < 3; i++) {
    b.cyl(0.05, 0.05, 0.9, 5, wood, {
      x: w / 2 + 0.22,
      y: base + 0.06 + i * 0.1,
      z: -0.1 + (i % 2) * 0.12,
      rx: Math.PI / 2,
      tex: 'wood',
    });
  }
  b.group.name = 'chavin_house';
}

/**
 * The plainest dwelling: mud on a cane frame over a low footing of fieldstone, under thatch. Burnt clay with cane
 * imprints comes from the Middle Formative houses of the Wacheqsa sector (Mesía Montenegro 2023); plan inferred.
 */
function buildChavinCaneHouse(b: Builder, size: number): void {
  const { footing, thatch, wood, dark, earth } = chavinColors(b);
  const w = size * 1.45;
  const d = size * 1.15;
  const mud = mixHex(earth, '#b39468', 0.6);
  b.box(w + 0.7, 0.05, d + 1.0, mixHex(earth, '#a8916c', 0.45), { y: 0.025, z: 0.12, tex: 'dirt' });
  b.box(w - 0.2, 0.02, d - 0.2, dark, { y: 0.06 });
  domesticWalls(b, w + 0.12, d + 0.12, 0.32, 0.24, footing, 'stone', { y: 0.05, door: 0.6 });
  domesticWalls(b, w, d, 0.95, 0.12, mud, 'dirt', { y: 0.37, door: 0.6, doorHead: 0.78 });
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      b.cyl(0.045, 0.055, 1.35, 6, wood, { x: sx * (w / 2), y: 0.7, z: sz * (d / 2), tex: 'wood' });
  domesticGable(b, w, d, 1.32, thatch, 'thatch', { eave: 0.32, fill: mud, fillTex: 'dirt', fillT: 0.1 });
  domesticHearth(b, -w * 0.32, d / 2 + 0.4, footing, 0.05);
  domesticJar(b, w * 0.3, d / 2 + 0.3, 0.17, 0.42, earth, 0.05);
  b.group.name = 'chavin_cane_house';
}

/** A small fieldstone room with a thatch gable and its doorway to the front. */
function chavinRoom(b: Builder, o: { x: number; z: number; w: number; d: number; h: number; y: number }): void {
  const { stone, footing, thatch, dark } = chavinColors(b);
  const t = 0.22;
  b.box(o.w - 2 * t, 0.02, o.d - 2 * t, dark, { x: o.x, y: o.y + 0.01, z: o.z });
  domesticWalls(b, o.w, o.d, o.h, t, stone, 'stone', { x: o.x, y: o.y, z: o.z, door: 0.5, doorHead: o.h * 0.78 });
  b.box(0.8, 0.1, t + 0.05, footing, { x: o.x, y: o.y + o.h * 0.78 + 0.05, z: o.z + o.d / 2 - t / 2, tex: 'stone' });
  domesticGable(b, o.w, o.d, o.y + o.h, thatch, 'thatch', {
    x: o.x,
    z: o.z,
    eave: 0.22,
    fill: stone,
    fillTex: 'stone',
    fillT: t,
  });
}

/**
 * The patio group: several rooms about a stone-paved patio with its hearth, as excavated at La Banda (Rosenfeld
 * 2023; Sayre 2010). How many rooms, their roofs and that three families share it are the game's.
 */
function buildChavinPatioGroup(b: Builder, size: number): void {
  const { stone, footing, wood, earth } = chavinColors(b);
  const w = size * 2.3;
  const d = size * 1.95;
  const base = 0.22;
  b.box(w, base, d, footing, { y: base / 2, tex: 'stone' });
  b.box(w * 0.5, 0.03, d * 0.52, mixHex(stone, '#d2c8b2', 0.4), { y: base + 0.015, z: d * 0.2, tex: 'flatstone' });
  chavinRoom(b, { x: 0, z: -d * 0.28, w: w * 0.5, d: d * 0.4, h: 1.35, y: base });
  for (const s of [-1, 1]) chavinRoom(b, { x: s * w * 0.365, z: -d * 0.02, w: w * 0.25, d: d * 0.62, h: 1.1, y: base });
  // The hearth with its stone-lined air duct, in the patio.
  domesticHearth(b, 0, d * 0.2, stone, base + 0.03, 0.3);
  b.box(0.12, 0.05, 0.7, stone, { x: 0, y: base + 0.05, z: d * 0.36, tex: 'flatstone' });
  domesticJar(b, -w * 0.18, d * 0.36, 0.2, 0.5, earth, base);
  domesticJar(b, w * 0.18, d * 0.33, 0.16, 0.4, '#3a322c', base);
  b.box(0.5, 0.12, 0.3, mixHex(stone, '#8d8778', 0.5), { x: w * 0.16, y: base + 0.06, z: d * 0.12, tex: 'stone' });
  b.cyl(0.04, 0.04, 0.8, 5, wood, { x: -w * 0.16, y: base + 0.06, z: d * 0.1, rz: Math.PI / 2, tex: 'wood' });
  b.group.name = 'chavin_patio_group';
}

/** One llama standing in a pen: body, neck, head and legs, in the plain shapes of the yard's other props. */
function penLlama(b: Builder, x: number, z: number, ry: number, coat: string): void {
  const c = Math.cos(ry);
  const s = Math.sin(ry);
  const at = (f: number, r: number) => ({ x: x + f * c + r * s, z: z - f * s + r * c });
  b.box(0.72, 0.32, 0.3, coat, { ...at(0, 0), y: 0.72, ry });
  b.box(0.15, 0.55, 0.16, coat, { ...at(0.36, 0), y: 1.05, ry });
  b.box(0.27, 0.14, 0.15, coat, { ...at(0.44, 0), y: 1.35, ry });
  for (const r of [-0.045, 0.045]) b.box(0.04, 0.14, 0.03, coat, { ...at(0.37, r), y: 1.48, ry });
  for (const f of [-0.27, 0.27])
    for (const r of [-0.09, 0.09]) b.box(0.08, 0.56, 0.08, mixHex(coat, '#5c4a38', 0.3), { ...at(f, r), y: 0.28, ry });
}

/**
 * The llama corral: a fieldstone pen with its herd, a herder's shelter and meat and hide drying on a pole. The
 * bones show the turn from deer hunting to llama herding (Miller and Burger 1995); no pen is excavated.
 */
function buildChavinCorral(b: Builder, size: number): void {
  const { stone, footing, thatch, wood, earth } = chavinColors(b);
  const w = size * 2.1;
  const d = size * 1.7;
  const t = 0.28;
  b.box(w, 0.04, d, mixHex(earth, '#8d7950', 0.5), { y: 0.02, tex: 'dirt' });
  domesticWalls(b, w, d, 0.72, t, stone, 'stone', { door: 0.85 });
  for (const s of [-1, 1]) b.box(0.3, 0.86, 0.34, footing, { x: s * 0.55, y: 0.43, z: d / 2 - t / 2, tex: 'stone' });
  // The shelter in the back corner.
  const sx = -w * 0.28;
  const sz = -d * 0.26;
  for (const x of [-0.6, 0.6]) b.cyl(0.05, 0.06, 1.3, 6, wood, { x: sx + x, y: 0.65, z: sz + 0.5, tex: 'wood' });
  b.box(1.6, 0.09, 1.3, thatch, { x: sx, y: 1.32, z: sz, rx: 0.14, tex: 'thatch' });
  // Meat and a hide on the drying pole.
  for (const x of [w * 0.1, w * 0.4]) b.cyl(0.04, 0.05, 1.35, 6, wood, { x, y: 0.68, z: -d * 0.32, tex: 'wood' });
  b.cyl(0.03, 0.03, w * 0.32, 5, wood, { x: w * 0.25, y: 1.3, z: -d * 0.32, rz: Math.PI / 2, tex: 'wood' });
  for (let i = 0; i < 3; i++) b.box(0.09, 0.34, 0.03, '#7a3b2a', { x: w * 0.13 + i * 0.16, y: 1.12, z: -d * 0.32 });
  b.box(0.42, 0.55, 0.03, '#b99a70', { x: w * 0.33, y: 1.0, z: -d * 0.32 });
  penLlama(b, -w * 0.08, d * 0.12, 0.5, '#e6dcc6');
  penLlama(b, w * 0.24, d * 0.04, 2.6, '#8a6848');
  penLlama(b, -w * 0.3, d * 0.2, -0.7, '#c9b593');
  b.group.name = 'chavin_llama_corral';
}

/**
 * The potters' yard: clay, burnished dark bowls drying in rows and an open firing of dung and wood. The bowls of
 * the Wacheqsa midden served large gatherings (Mesía Montenegro 2023); the yard's plan is the game's.
 */
function buildChavinPottery(b: Builder, size: number): void {
  const { stone, thatch, wood, earth } = chavinColors(b);
  const w = size * 2.0;
  const d = size * 1.65;
  const dark = '#352d28';
  b.box(w, 0.05, d, mixHex(earth, '#a8916c', 0.45), { y: 0.025, tex: 'dirt' });
  chavinRoom(b, { x: -w * 0.27, z: -d * 0.22, w: w * 0.42, d: d * 0.46, h: 1.15, y: 0.05 });
  // The ramada over the drying bowls.
  const rx = w * 0.23;
  const rz = -d * 0.2;
  for (const x of [-0.75, 0.75])
    for (const z of [-0.55, 0.55]) b.cyl(0.045, 0.055, 1.45, 6, wood, { x: rx + x, y: 0.75, z: rz + z, tex: 'wood' });
  b.box(1.9, 0.08, 1.5, thatch, { x: rx, y: 1.5, z: rz, rx: -0.1, tex: 'thatch' });
  for (let i = 0; i < 8; i++)
    b.cyl(0.13, 0.08, 0.11, 10, i % 3 ? dark : mixHex(earth, '#9a5f3d', 0.5), {
      x: rx - 0.54 + (i % 4) * 0.36,
      y: 0.11,
      z: rz - 0.2 + (i >> 2) * 0.4,
    });
  domesticJar(b, rx + 0.85, rz + 0.85, 0.22, 0.56, dark, 0.05);
  // The firing: a bed of ash with pots under sherds and brushwood.
  const fx = w * 0.2;
  const fz = d * 0.28;
  b.cyl(0.55, 0.62, 0.08, 14, '#4a4038', { x: fx, y: 0.08, z: fz });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    b.sphere(0.14, i % 2 ? dark : '#8a5236', { x: fx + Math.cos(a) * 0.27, y: 0.2, z: fz + Math.sin(a) * 0.27 });
    b.cyl(0.025, 0.025, 0.75, 5, wood, {
      x: fx + Math.cos(a) * 0.4,
      y: 0.24,
      z: fz + Math.sin(a) * 0.4,
      rz: 1.1,
      ry: a,
    });
  }
  // Clay heap and the smoothing stones.
  b.cyl(0.12, 0.42, 0.3, 9, '#8c5f43', { x: -w * 0.32, y: 0.2, z: d * 0.3, tex: 'dirt' });
  b.box(0.3, 0.12, 0.24, stone, { x: -w * 0.1, y: 0.11, z: d * 0.32, tex: 'flatstone' });
  b.group.name = 'chavin_pottery_yard';
}

/**
 * The bone and shell carvers' patio of La Banda: a room, a bench and a hearth with an air duct, with camelid long
 * bones, tubes, beads and sea shell in different stages of work (Rosenfeld 2023).
 */
function buildChavinBoneWorkshop(b: Builder, size: number): void {
  const { stone, footing, thatch, wood, earth } = chavinColors(b);
  const w = size * 1.95;
  const d = size * 1.65;
  const base = 0.14;
  const bone = '#e9dfc6';
  b.box(w, base, d, mixHex(stone, '#cfc4ad', 0.3), { y: base / 2, tex: 'flatstone' });
  chavinRoom(b, { x: w * 0.25, z: -d * 0.22, w: w * 0.45, d: d * 0.48, h: 1.2, y: base });
  b.box(0.24, 0.55, d * 0.9, stone, { x: -w / 2 + 0.14, y: base + 0.27, tex: 'stone' });
  b.box(w * 0.5, 0.55, 0.24, stone, { x: -w * 0.24, y: base + 0.27, z: -d / 2 + 0.14, tex: 'stone' });
  for (const x of [-w * 0.4, -w * 0.06])
    b.cyl(0.045, 0.055, 1.4, 6, wood, { x, y: base + 0.7, z: d * 0.02, tex: 'wood' });
  b.box(w * 0.5, 0.08, d * 0.52, thatch, { x: -w * 0.23, y: base + 1.42, z: -d * 0.2, rx: 0.1, tex: 'thatch' });
  // The bench with finished tubes and spoons.
  b.box(w * 0.36, 0.28, 0.42, footing, { x: -w * 0.23, y: base + 0.14, z: -d * 0.28, tex: 'stone' });
  for (let i = 0; i < 5; i++)
    b.cyl(0.028, 0.028, 0.3, 6, bone, { x: -w * 0.36 + i * 0.2, y: base + 0.31, z: -d * 0.28, rx: Math.PI / 2 });
  // Raw long bones heaped by the hearth, and a mat of beads and Spondylus.
  for (let i = 0; i < 6; i++)
    b.cyl(0.04, 0.035, 0.52, 6, mixHex(bone, '#b9a57f', (i % 3) * 0.2), {
      x: -w * 0.34 + (i % 2) * 0.1,
      y: base + 0.05 + (i >> 1) * 0.07,
      z: d * 0.24 + (i % 3) * 0.07,
      rz: Math.PI / 2,
      ry: i * 0.5,
    });
  domesticHearth(b, 0, d * 0.22, stone, base, 0.26);
  b.box(0.12, 0.05, 0.6, stone, { x: 0, y: base + 0.03, z: d * 0.38, tex: 'flatstone' });
  b.box(0.9, 0.02, 0.5, mixHex(earth, '#a9773f', 0.5), {
    x: w * 0.27,
    y: base + 0.02,
    z: d * 0.28,
    tex: 'textile_chavin',
  });
  for (let i = 0; i < 10; i++)
    b.sphere(0.035, i % 3 === 2 ? '#c4552e' : bone, {
      x: w * 0.27 - 0.32 + (i % 5) * 0.15,
      y: base + 0.06,
      z: d * 0.28 - 0.1 + (i >> 2) * 0.09,
    });
  b.group.name = 'chavin_bone_workshop';
}

/**
 * The Depósito: a fieldstone storeroom with a thatch roof and, in front, a ramada where jars and sacks are
 * sorted and meat dries on a pole. No storehouse is documented at Chavín, so the building is a game
 * abstraction; camelid meat in the diet grows in the Janabarriu phase.
 */
function buildChavinDepot(b: Builder, size: number): void {
  const { stone, footing, thatch, wood, dark, earth } = chavinColors(b);
  const w = size * 1.7;
  const d = size * 1.15;
  const h = 1.3;
  const t = 0.26;
  const base = 0.2;
  const z0 = -0.6;
  b.box(w + 0.8, base, d + 2.0, footing, { y: base / 2, z: 0.25, tex: 'stone' });
  b.box(w - 2 * t, 0.02, d - 2 * t, dark, { y: base + 0.01, z: z0 });
  domesticWalls(b, w, d, h, t, stone, 'stone', { y: base, z: z0, door: 0.7, doorHead: 1.05 });
  b.box(1.0, 0.12, t + 0.06, footing, { y: base + 1.11, z: z0 + d / 2 - t / 2, tex: 'stone' });
  domesticGable(b, w, d, base + h, thatch, 'thatch', {
    z: z0,
    eave: 0.28,
    fill: stone,
    fillTex: 'stone',
    fillT: t,
  });
  // The ramada: four poles, a flat thatch cover and the drying pole between the front poles.
  const rz0 = z0 + d / 2 + 0.2;
  const rz1 = rz0 + 1.0;
  for (const px of [-1.15, 1.15]) {
    for (const pz of [rz0, rz1]) b.cyl(0.05, 0.06, 1.55, 6, wood, { x: px, y: base + 0.78, z: pz, tex: 'wood' });
  }
  b.box(2.6, 0.08, 1.3, thatch, { y: base + 1.58, z: (rz0 + rz1) / 2, rx: -0.08, tex: 'thatch' });
  b.cyl(0.03, 0.03, 2.3, 5, wood, { y: base + 1.3, z: rz1, rz: Math.PI / 2, tex: 'wood' });
  for (let i = 0; i < 5; i++) b.box(0.1, 0.32, 0.03, '#7a3b2a', { x: -0.8 + i * 0.4, y: base + 1.12, z: rz1 });
  domesticJar(b, -0.75, rz0 + 0.45, 0.24, 0.62, earth, base);
  domesticJar(b, -0.25, rz0 + 0.55, 0.2, 0.52, earth, base);
  domesticSack(b, 0.4, rz0 + 0.4, '#b39a6c', base, 0.3);
  domesticSack(b, 0.85, rz0 + 0.55, '#a88d60', base, -0.2);
  b.group.name = 'chavin_depot';
}

/**
 * The Recinto comunal of the first community: a pirca enclosure round a patio with a long room at the
 * back and a side room, a shared hearth, a grinding stone and a bench. The form follows the domestic
 * record (fieldstone rooms on levelled ground); its use as a communal place is the game's abstraction.
 */
function buildChavinCenter(b: Builder, size: number): void {
  const { stone, footing, thatch, dark, earth } = chavinColors(b);
  const w = size * 1.8;
  const d = size * 1.55;
  const t = 0.32;
  const base = 0.2;
  b.box(w + 0.6, base, d + 0.6, footing, { y: base / 2, tex: 'stone' });
  b.box(w - 2 * t, 0.02, d - 2 * t, mixHex(earth, '#b3a07c', 0.4), { y: base + 0.01, tex: 'dirt' });
  domesticWalls(b, w, d, 1.15, t, stone, 'stone', { y: base, door: 1.1 });
  // The long room along the back wall.
  const rw = w - 2 * t;
  const rd = 1.8;
  const rz = -d / 2 + t + rd / 2;
  domesticWalls(b, rw, rd, 1.75, 0.26, stone, 'stone', { y: base, z: rz, door: 0.7, doorHead: 1.25 });
  domesticGable(b, rw, rd, base + 1.75, thatch, 'thatch', {
    z: rz,
    eave: 0.22,
    fill: stone,
    fillTex: 'stone',
    fillT: 0.26,
  });
  // The side room, gable along the depth.
  const sw = 1.6;
  const sd = 2.0;
  const sx = -w / 2 + t + sw / 2;
  const sz = rz + rd / 2 + sd / 2 + 0.1;
  domesticWalls(b, sw, sd, 1.6, 0.24, stone, 'stone', { y: base, x: sx, z: sz, door: 0.6, doorHead: 1.15 });
  domesticGable(b, sw, sd, base + 1.6, thatch, 'thatch', {
    alongZ: true,
    x: sx,
    z: sz,
    eave: 0.2,
    fill: stone,
    fillTex: 'stone',
    fillT: 0.24,
  });
  // The patio: shared hearth with a cooking pot, a grinding stone, a bench and the jars.
  const hx = w * 0.12;
  const hz = d * 0.14;
  domesticHearth(b, hx, hz, footing, base, 0.42);
  b.cyl(0.22, 0.16, 0.26, 9, dark, { x: hx, y: base + 0.15, z: hz });
  b.box(0.62, 0.1, 0.42, footing, { x: hx + 1.0, y: base + 0.05, z: hz + 0.6, tex: 'stone' });
  b.box(0.22, 0.1, 0.16, stone, { x: hx + 1.0, y: base + 0.14, z: hz + 0.6, tex: 'stone' });
  b.box(0.42, 0.36, 1.9, footing, { x: w / 2 - t - 0.21, y: base + 0.18, z: hz, tex: 'stone' });
  domesticJar(b, w / 2 - t - 0.75, -d * 0.05, 0.24, 0.64, earth, base);
  domesticJar(b, w / 2 - t - 0.8, d * 0.33, 0.2, 0.54, earth, base);
  b.group.name = 'chavin_center';
}

/**
 * A Chavín chacra: a rain-fed plot on the valley floor with earthen borders (no stone retaining walls:
 * no Formative andenes are documented at Chavín), ridges of potato and quinoa and one of maize. The
 * isotopes put potato and quinoa at the base of the diet and maize as a minor food (Burger and van der
 * Merwe 1990); the plot itself is a game abstraction.
 */
function buildChavinField(b: Builder): void {
  const w = 3.2;
  const earth = '#5e4630';
  const ridge = '#4c3824';
  const bank = '#77603f';
  b.box(w, 0.08, w, earth, { y: 0.04, tex: 'dirt' });
  if (isNaturalLook()) buildHeapedBanks(b, w, bank);
  else {
    for (const side of [-1, 1]) {
      b.box(w, 0.14, 0.24, bank, { z: side * (w / 2 - 0.12), y: 0.07, tex: 'dirt' });
      b.box(0.24, 0.14, w - 0.48, bank, { x: side * (w / 2 - 0.12), y: 0.07, tex: 'dirt' });
    }
  }
  const rows = 5;
  const span = w - 1.0;
  const length = w - 0.9;
  for (let r = 0; r < rows; r++) {
    const x = -span / 2 + (span / (rows - 1)) * r;
    b.box(0.3, 0.12, length, ridge, { x, y: 0.12, tex: 'dirt' });
    const sown = isNaturalLook() ? PREINCA_FIELD[CivId.CHAVIN]?.[r] : undefined;
    if (sown) {
      const end = length / 2 - 0.15;
      const maize = r === rows - 2 ? CHAVIN_MAIZE * CROP_STEP.maize : 0;
      b.ridge(sown, x, 0.16, -end, end - maize);
      for (let k = 0; k < (maize ? CHAVIN_MAIZE : 0); k++) b.plant('maize', x, 0.16, end - k * CROP_STEP.maize, 0.85);
      continue;
    }
    const crop = r === rows - 1 ? 'maize' : r % 2 === 0 ? 'potato' : 'quinoa';
    const plants = crop === 'potato' ? 5 : 4;
    for (let k = 0; k < plants; k++) {
      const z = -length / 2 + 0.3 + ((length - 0.6) / (plants - 1)) * k;
      if (crop === 'potato') {
        // A low, bushy potato plant with a few pale flowers.
        b.cyl(0.13, 0.16, 0.2, 6, '#3f6a2a', { x, y: 0.28, z });
        b.box(0.05, 0.05, 0.05, '#e6dcef', { x: x + 0.08, y: 0.4, z: z - 0.05 });
        b.box(0.05, 0.05, 0.05, '#c9b3dc', { x: x - 0.07, y: 0.38, z: z + 0.06 });
      } else if (crop === 'quinoa') {
        // Quinoa: an upright stalk with a reddish seed head.
        b.cyl(0.03, 0.05, 0.5, 5, '#5f7f2f', { x, y: 0.43, z });
        b.cyl(0.07, 0.1, 0.22, 6, '#a3442f', { x, y: 0.75, z });
      } else {
        // A little maize: stalk, two leaves and a tassel.
        b.cyl(0.04, 0.07, 0.7, 5, '#4d7a2c', { x, y: 0.53, z });
        b.box(0.05, 0.2, 0.1, '#5f8a33', { x: x + 0.08, y: 0.5, z, rz: 0.5 });
        b.box(0.05, 0.2, 0.1, '#5f8a33', { x: x - 0.08, y: 0.62, z, rz: -0.5 });
        b.box(0.03, 0.1, 0.03, '#d9cf9a', { x, y: 0.92, z });
      }
    }
  }
  // Stones cleared from the plot, heaped at a corner.
  for (const [x, z, s] of [
    [w / 2 - 0.25, w / 2 - 0.25, 0.2],
    [w / 2 - 0.45, w / 2 - 0.2, 0.15],
    [w / 2 - 0.3, w / 2 - 0.45, 0.14],
  ] as const) {
    b.box(s, s * 0.7, s, '#8f8676', { x, y: 0.14 + s * 0.35, z, tex: 'stone' });
  }
  b.group.name = 'chavin_field';
}

/**
 * Where the visitors trade: an open ground edged with a low pirca, two ramadas of poles and a woven cover,
 * and the long-distance goods laid on cloths: Spondylus and Strombus shells from the warm sea of the
 * north, obsidian, cinnabar and pottery from other regions, with the sacks of the llama loads. The goods
 * are documented at Chavín (the Galería de las Ofrendas; obsidian from Quispisisa; the Strombus pututos);
 * a market or fair is not, so the place and its form are an abstraction. No banner.
 */
function buildChavinExchange(b: Builder, size: number): void {
  const { stone, footing, thatch, wood, dark, earth } = chavinColors(b);
  const w = size * 1.95;
  const d = size * 1.7;
  b.box(w, 0.04, d, mixHex(earth, '#a8916c', 0.45), { y: 0.02, tex: 'dirt' });
  // A low pirca on three sides; the front stays open to the path.
  const ph = 0.5;
  b.box(w, ph, 0.3, stone, { y: ph / 2, z: -d / 2 + 0.15, tex: 'stone' });
  for (const s of [-1, 1]) b.box(0.3, ph, d - 0.3, stone, { x: s * (w / 2 - 0.15), y: ph / 2, z: 0.15, tex: 'stone' });
  // Two ramadas.
  const ramada = (cx: number, cz: number): void => {
    const rw = 1.6;
    const rd = 1.5;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        b.cyl(0.05, 0.06, 1.7, 6, wood, { x: cx + sx * (rw / 2), y: 0.85, z: cz + sz * (rd / 2), tex: 'wood' });
      }
    }
    b.box(rw + 0.4, 0.08, rd + 0.4, thatch, { x: cx, y: 1.74, z: cz, rx: -0.12, tex: 'thatch' });
  };
  const leftX = -w * 0.24;
  const rightX = w * 0.24;
  const rz = -d * 0.16;
  ramada(leftX, rz);
  ramada(rightX, rz);
  // The goods, each on its cloth.
  const cloth = (cx: number, cz: number, color: string): void => {
    b.box(1.1, 0.02, 0.7, color, { x: cx, y: 0.05, z: cz, tex: 'textile_chavin' });
  };
  cloth(leftX, rz, '#a9773f');
  for (let i = 0; i < 4; i++) {
    // Spondylus: spiny red-orange valves.
    b.box(0.14, 0.06, 0.12, '#c4552e', { x: leftX - 0.35 + i * 0.12, y: 0.09, z: rz - 0.12, ry: i * 0.7 });
  }
  for (let i = 0; i < 2; i++) {
    // Strombus: the big white conch of the pututos.
    b.cyl(0.02, 0.1, 0.32, 7, '#efe4d0', { x: leftX + 0.2 + i * 0.22, y: 0.11, z: rz + 0.12, rz: Math.PI / 2 });
  }
  cloth(rightX, rz, '#7d5a3a');
  for (let i = 0; i < 4; i++) {
    // Obsidian nodules and a little cinnabar.
    b.box(0.11, 0.08, 0.1, '#16141a', {
      x: rightX - 0.35 + i * 0.13,
      y: 0.1,
      z: rz - 0.15,
      ry: i,
      metalness: 0.4,
      roughness: 0.25,
    });
  }
  b.box(0.16, 0.05, 0.16, '#b22a1e', { x: rightX + 0.3, y: 0.08, z: rz - 0.15 });
  for (let i = 0; i < 3; i++) {
    // Polished dark pottery from other regions.
    b.cyl(0.1, 0.12, 0.22, 9, dark, { x: rightX - 0.25 + i * 0.25, y: 0.17, z: rz + 0.16, roughness: 0.4 });
  }
  // The caravan's loads by the entrance and a tethering post.
  domesticSack(b, -w * 0.08, d * 0.28, '#b39a6c', 0.04, 0.3);
  domesticSack(b, w * 0.06, d * 0.32, '#a88d60', 0.04, -0.2);
  domesticSack(b, w * 0.18, d * 0.26, '#c2a97c', 0.04, 0.1);
  b.cyl(0.05, 0.06, 0.9, 6, wood, { x: w * 0.36, y: 0.45, z: d * 0.3, tex: 'wood' });
  domesticJar(b, -w * 0.36, d * 0.25, 0.22, 0.6, earth, 0.04);
  b.box(0.8, 0.3, 0.36, footing, { x: -w * 0.36, y: 0.15, z: -d * 0.02, tex: 'stone' });
  b.group.name = 'chavin_exchange';
}

// --- Moche --------------------------------------------------------------------------------------

function mocheColors(b: Builder): {
  adobe: string;
  plaster: string;
  red: string;
  footing: string;
  cane: string;
  wood: string;
  dark: string;
  earth: string;
  cream: string;
} {
  // Adobe walls on a footing of river cobbles, mud-plastered, some painted; cane-mat roofs.
  return {
    adobe: mixHex(b.pal.primary, '#c9a878', 0.86),
    plaster: mixHex(b.pal.primary, '#dcc39c', 0.88),
    red: '#8f3b2c',
    footing: '#958c7e',
    cane: '#c2a66c',
    wood: '#6b4a33',
    dark: '#3a2a1e',
    earth: mixHex(b.pal.primary, '#a8835c', 0.82),
    cream: '#d9c48f',
  };
}

/**
 * The Moche exchange plaza: an open adobe court with two ramadas where the valley's goods are laid
 * on cloth (bichrome pottery, textiles, pacae and spondylus), a bench and a painted banner. The
 * market is a game abstraction; the court and ramada follow the urban forms of the huacas' city
 * (Uceda and Morales 2010). It replaces the shared Andean market for this mission.
 */
function buildMocheExchange(b: Builder, size: number): void {
  const { adobe, plaster, red, footing, cane, wood, earth, cream } = mocheColors(b);
  const w = size * 2.0;
  const d = size * 1.7;
  const y0 = 0.18;
  const wallH = 0.5;
  const t = 0.22;
  // The court: a cobble footing, a painted floor and low adobe walls on three sides.
  b.box(w + 0.12, y0, d + 0.12, footing, { y: y0 / 2, tex: 'fieldstone' });
  b.box(w, 0.03, d, mixHex(earth, '#d8bd92', 0.55), { y: y0 + 0.015, tex: 'dirt' });
  b.box(w, wallH, t, adobe, { y: y0 + wallH / 2, z: -d / 2 + t / 2, tex: 'adobe' });
  for (const s of [-1, 1])
    b.box(t, wallH, d - t, adobe, { x: s * (w / 2 - t / 2), y: y0 + wallH / 2, z: t / 2, tex: 'adobe' });
  // Bichrome bands on the back wall: red on cream, the huacas' paint.
  b.box(w * 0.96, 0.09, 0.02, red, { y: y0 + wallH * 0.7, z: -d / 2 + t + 0.01 });
  b.box(w * 0.96, 0.04, 0.02, cream, { y: y0 + wallH * 0.3, z: -d / 2 + t + 0.01 });

  // Two ramadas over the goods.
  const ramada = (cx: number, cz: number): void => {
    const rw = 1.7;
    const rd = 1.4;
    for (const sx of [-1, 1])
      for (const sz of [-1, 1])
        b.cyl(0.05, 0.06, 1.55, 6, wood, {
          x: cx + sx * (rw / 2),
          y: y0 + 0.78,
          z: cz + sz * (rd / 2),
          tex: 'wood',
        });
    b.box(rw + 0.4, 0.07, rd + 0.4, cane, { x: cx, y: y0 + 1.56, z: cz, rx: -0.1, tex: 'thatch' });
  };
  const leftX = -w * 0.22;
  const rightX = w * 0.22;
  const rz = -d * 0.1;
  ramada(leftX, rz);
  ramada(rightX, rz);

  // Cloths, then what each stall lays on them.
  const cloth = (cx: number, cz: number, color: string): void => {
    b.box(1.2, 0.02, 0.75, color, { x: cx, y: y0 + 0.04, z: cz, tex: 'textile_moche' });
  };
  cloth(leftX, rz, '#b98a52');
  for (let i = 0; i < 3; i++) {
    // Bichrome vessels: cream slip, a red band and the neck.
    const vx = leftX - 0.35 + i * 0.35;
    b.cyl(0.11, 0.13, 0.24, 9, cream, { x: vx, y: y0 + 0.16, z: rz - 0.12 });
    b.cyl(0.12, 0.12, 0.05, 9, red, { x: vx, y: y0 + 0.25, z: rz - 0.12 });
    b.cyl(0.05, 0.06, 0.09, 8, cream, { x: vx, y: y0 + 0.32, z: rz - 0.12 });
  }
  // A portrait vessel: one round chamber under a stirrup spout.
  b.sphere(0.14, red, { x: leftX + 0.16, y: y0 + 0.15, z: rz + 0.18 });
  b.cyl(0.03, 0.03, 0.16, 6, cream, { x: leftX + 0.16, y: y0 + 0.31, z: rz + 0.18 });

  cloth(rightX, rz, '#8e5a3c');
  // Folded textiles and the produce of the valley.
  for (let i = 0; i < 3; i++)
    b.box(0.45, 0.05, 0.3, mixHex(red, '#e0c088', i * 0.3), {
      x: rightX - 0.3,
      y: y0 + 0.07 + i * 0.055,
      z: rz - 0.12,
      tex: 'textile_moche',
    });
  for (let i = 0; i < 4; i++)
    b.box(0.05, 0.05, 0.22, '#8a9a4a', { x: rightX + 0.08 + i * 0.1, y: y0 + 0.06, z: rz + 0.14, ry: 0.4 });
  for (let i = 0; i < 3; i++)
    b.box(0.12, 0.05, 0.1, '#c4552e', { x: rightX + 0.14 + i * 0.13, y: y0 + 0.05, z: rz - 0.22, ry: i * 0.7 });

  // The exchange's bench, its store jars and the banner.
  b.box(0.9, 0.22, 0.5, adobe, { y: y0 + 0.11, z: -d * 0.3, tex: 'adobe' });
  for (let i = 0; i < 3; i++)
    b.cyl(0.12, 0.16, 0.3, 8, plaster, { x: -0.5 + i * 0.4, y: y0 + 0.15, z: -d * 0.34, tex: 'adobe' });
  b.cyl(0.04, 0.04, 2.1, 6, wood, { x: -w * 0.38, y: y0 + 1.05, z: -d * 0.36, tex: 'wood' });
  b.box(0.05, 0.85, 0.5, b.civPrimary, { x: -w * 0.38, y: y0 + 1.45, z: -d * 0.36 + 0.27, tex: 'textile_moche' });
}

/**
 * A Moche house, after the adobe compounds of the urban core between the huacas: a walled patio with a
 * bench (banqueta), two rooms at the back under a cane-mat roof, the storage jars and the hearth. The
 * compounds are documented (Uceda and Morales 2010; Chapdelaine 2011); this plan is representative.
 */
function buildMocheHouse(b: Builder, size: number): void {
  const { plaster, footing, cane, wood, dark, earth } = mocheColors(b);
  const w = size * 2.0;
  const d = size * 1.7;
  const h = 1.4;
  const t = 0.22;
  const base = 0.2;
  b.box(w + 0.1, base + 0.02, d + 0.1, footing, { y: (base + 0.02) / 2, tex: 'fieldstone' });
  b.box(w - 2 * t, 0.02, d - 2 * t, mixHex(earth, '#c8b08a', 0.5), { y: base + 0.01, tex: 'dirt' });
  domesticWalls(b, w, d, h, t, plaster, undefined, { y: base, door: 0.7, doorHead: 1.2 });
  // The back rooms: a cross wall with two doorways and a partition between the rooms.
  const roomD = 1.15;
  const cz = -d / 2 + t + roomD;
  const xi = w / 2 - t;
  domesticRun(
    b,
    'x',
    -xi,
    xi,
    cz,
    base,
    h * 0.92,
    0.18,
    plaster,
    undefined,
    [
      [-w * 0.24, 0.5],
      [w * 0.24, 0.5],
    ],
    1.05,
  );
  b.box(0.18, h * 0.92, roomD, plaster, { y: base + (h * 0.92) / 2, z: cz - roomD / 2, tex: undefined });
  caneRoof(b, w - 0.1, roomD + t + 0.1, base + h, cane, wood, 0, cz - (roomD + t) / 2);
  // The patio: bench along the west wall, jars in the east corner, the hearth.
  b.box(0.44, 0.38, 1.1, plaster, { x: -xi + 0.22, y: base + 0.19, z: cz + 0.75, tex: undefined });
  domesticJar(b, xi - 0.32, cz + 0.4, 0.22, 0.6, earth, base);
  domesticJar(b, xi - 0.36, cz + 0.95, 0.18, 0.5, earth, base);
  // Two families share it, each with its hearth.
  domesticHearth(b, 0.75, d / 2 - 0.55, footing, base, 0.18);
  domesticHearth(b, 0.1, cz + 0.8, footing, base, 0.2);
  b.cyl(0.16, 0.12, 0.2, 9, dark, { x: 0.1, y: base + 0.12, z: cz + 0.8 });
  b.group.name = 'moche_house';
}

/**
 * The quincha house its families left: no hearth, jar or awning, the roof half stripped of its cane and sand
 * blown against the walls. A game drawing of an empty house, not a dig's.
 */
function buildMocheEmptyHouse(b: Builder, size: number): void {
  const { cane, wood, dark, earth, plaster } = mocheColors(b);
  const w = size * 1.45;
  const d = size * 1.15;
  const h = 1.25;
  const z = -size * 0.2;
  const daub = mixHex(mixHex(plaster, earth, 0.6), dark, 0.18);
  const sand = '#d8bc8b';
  b.box(size * 1.9, 0.05, size * 1.65, mixHex(earth, sand, 0.6), { y: 0.025, tex: 'dirt' });
  domesticWalls(b, w, d, h, 0.12, daub, undefined, { y: 0.05, z, door: 0.6, doorHead: 1.05 });
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      b.cyl(0.05, 0.06, h + 0.2, 6, wood, { x: (sx * w) / 2, y: (h + 0.2) / 2, z: z + (sz * d) / 2, tex: 'wood' });
  // Bare rafters over the open half, and the cane still up on the other, sagging.
  for (let i = 0; i < 5; i++)
    b.cyl(0.035, 0.035, d + 0.2, 5, wood, { x: -w / 2 + (w / 4) * i, y: h + 0.16, z, rx: Math.PI / 2, tex: 'wood' });
  b.box(w * 0.46, 0.06, d + 0.05, mixHex(cane, dark, 0.35), { x: w * 0.26, y: h + 0.17, z, rz: -0.07, tex: 'thatch' });
  // A mat of the roof fallen in the yard, a post of the awning still standing.
  const front = z + d / 2;
  b.box(0.95, 0.04, 0.6, mixHex(cane, dark, 0.45), { x: -0.35, y: 0.09, z: front + 0.55, ry: 0.5, tex: 'thatch' });
  b.cyl(0.035, 0.045, h - 0.2, 6, wood, { x: w * 0.34, y: (h - 0.2) / 2, z: front + 0.75, rz: 0.16, tex: 'wood' });
  // Sand piled where the wind leaves it.
  b.box(w * 0.8, 0.34, 0.5, sand, { x: -0.2, y: 0.06, z: z - d / 2 - 0.2, rx: 0.5, tex: 'dirt' });
  b.box(0.5, 0.3, d * 0.8, sand, { x: -w / 2 - 0.2, y: 0.05, z, rz: -0.5, tex: 'dirt' });
  b.box(0.7, 0.12, 0.5, sand, { x: 0.05, y: 0.06, z: front + 0.1, rx: 0.2, tex: 'dirt' });
  b.group.name = 'moche_empty';
}

/**
 * The plainest Moche dwelling: one room of quincha (cane daubed with mud) with its cane frame in sight, a
 * mat awning over the door, the hearth and one jar. Representative: cane walls leave little trace.
 */
function buildMocheQuincha(b: Builder, size: number): void {
  const { footing, cane, wood, dark, earth, plaster } = mocheColors(b);
  const w = size * 1.45;
  const d = size * 1.15;
  const h = 1.25;
  const t = 0.12;
  const z = -size * 0.2;
  const daub = mixHex(plaster, earth, 0.45);
  b.box(size * 1.9, 0.05, size * 1.65, mixHex(earth, '#c8b08a', 0.4), { y: 0.025, tex: 'dirt' });
  domesticWalls(b, w, d, h, t, daub, undefined, { y: 0.05, z, door: 0.6, doorHead: 1.05 });
  // The posts and the cane rails that hold the daub.
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      b.cyl(0.05, 0.06, h + 0.2, 6, wood, { x: (sx * w) / 2, y: (h + 0.2) / 2, z: z + (sz * d) / 2, tex: 'wood' });
  for (const y of [0.45, 0.95]) for (const s of [-1, 1]) b.box(0.03, 0.05, d, cane, { x: s * (w / 2 + 0.02), y, z });
  caneRoof(b, w + 0.1, d + 0.1, h + 0.1, cane, wood, 0, z);
  // The awning on two forked posts, and the yard under it.
  const front = z + d / 2;
  b.box(w * 0.75, 0.05, 0.8, mixHex(cane, dark, 0.12), { y: h - 0.02, z: front + 0.42, rx: 0.12, tex: 'thatch' });
  for (const s of [-1, 1])
    b.cyl(0.035, 0.045, h - 0.08, 6, wood, { x: s * w * 0.34, y: (h - 0.08) / 2, z: front + 0.75, tex: 'wood' });
  domesticHearth(b, w * 0.42, front + 0.55, footing, 0.05, 0.18);
  domesticJar(b, -w * 0.4, front + 0.35, 0.18, 0.5, earth, 0.05);
  b.group.name = 'moche_quincha';
}

/**
 * The finest dwelling: the same compound with white-painted walls, a raised room at the back, a roofed store with
 * its big jars, a bench and one hearth per family. Several families to a compound, rooms for storage (Chapdelaine
 * 2011) and white paint on the most elaborate houses (Donnan, Dos Cabezas) are documented; the plan is representative.
 */
function buildMocheFineHouse(b: Builder, size: number): void {
  const { adobe, red, footing, cane, wood, dark, earth, cream } = mocheColors(b);
  const plaster = '#e8e0cf';
  const w = size * 2.1;
  const d = size * 1.85;
  const h = 1.6;
  const t = 0.24;
  const base = 0.24;
  b.box(w + 0.12, base + 0.02, d + 0.12, footing, { y: (base + 0.02) / 2, tex: 'fieldstone' });
  b.box(w - 2 * t, 0.02, d - 2 * t, mixHex(earth, '#c8b08a', 0.5), { y: base + 0.01, tex: 'dirt' });
  domesticWalls(b, w, d, h, t, plaster, undefined, { y: base, door: 0.8, doorHead: 1.3 });
  // The raised room at the back, higher than the walls, with its own roof.
  const roomD = 1.25;
  const cz = -d / 2 + t + roomD;
  const xi = w / 2 - t;
  b.box(2 * xi, 0.3, roomD, adobe, { y: base + 0.15, z: cz - roomD / 2, tex: undefined });
  domesticRun(b, 'x', -xi, xi, cz, base + 0.3, h, 0.18, plaster, undefined, [[-w * 0.22, 0.55]], 1.1);
  b.box(w, 0.36, roomD + t, plaster, { y: base + h + 0.16, z: cz - (roomD + t) / 2, tex: undefined });
  caneRoof(b, w + 0.05, roomD + t + 0.1, base + h + 0.34, cane, wood, 0, cz - (roomD + t) / 2);
  // The store on the east side: a low roof over the big jars.
  const sx = xi - 0.5;
  for (const [i, r] of [0.24, 0.2, 0.24].entries())
    domesticJar(b, sx + 0.12, cz + 0.36 + i * 0.46, r, r * 2.6, earth, base, cream);
  caneRoof(b, 0.95, 1.35, base + 1.3, cane, wood, sx + 0.05, cz + 0.8);
  b.cyl(0.05, 0.06, 1.3, 6, wood, { x: sx - 0.4, y: base + 0.65, z: cz + 1.4, tex: 'wood' });
  // The bench along the west wall with folded cloth, and the hearth.
  b.box(0.46, 0.38, 1.3, plaster, { x: -xi + 0.23, y: base + 0.19, z: cz + 0.8, tex: undefined });
  b.box(0.36, 0.1, 0.42, red, { x: -xi + 0.23, y: base + 0.43, z: cz + 0.6, tex: 'textile_moche' });
  // One hearth per family: several in a compound are how excavators tell that more than one lived there.
  for (const [hx, hz] of [
    [-0.1, cz + 0.75],
    [-0.62, d / 2 - 0.62],
    [0.7, d / 2 - 0.55],
  ] as const)
    domesticHearth(b, hx, hz, footing, base, 0.18);
  b.cyl(0.16, 0.12, 0.2, 9, dark, { x: -0.1, y: base + 0.12, z: cz + 0.75 });
  b.group.name = 'moche_fine_house';
}

/**
 * The Depósito: an adobe compound with three storerooms in a row, each behind a raised sill, under a
 * cane roof, and big jars in the patio. Storage rooms inside the urban compounds are documented, and
 * at Pampa Grande in the late period; the layout is representative, not the Chimú storeroom block.
 */
function buildMocheDepot(b: Builder, size: number): void {
  const { plaster, footing, cane, wood, earth } = mocheColors(b);
  const w = size * 2.1;
  const d = size * 1.7;
  const h = 1.5;
  const t = 0.22;
  const base = 0.2;
  b.box(w + 0.1, base + 0.02, d + 0.1, footing, { y: (base + 0.02) / 2, tex: 'fieldstone' });
  b.box(w - 2 * t, 0.02, d - 2 * t, mixHex(earth, '#c8b08a', 0.5), { y: base + 0.01, tex: 'dirt' });
  domesticWalls(b, w, d, h, t, plaster, undefined, { y: base, door: 0.85, doorHead: 1.25 });
  const wi = w - 2 * t;
  const roomD = 1.2;
  const cz = -d / 2 + t + roomD;
  const cells = [-wi / 3, 0, wi / 3];
  domesticRun(
    b,
    'x',
    -wi / 2,
    wi / 2,
    cz,
    base,
    h,
    0.2,
    plaster,
    undefined,
    cells.map((c) => [c, 0.5] as const),
    1.0,
    0.32,
  );
  for (const px of [-wi / 6, wi / 6]) {
    b.box(0.18, h, roomD, plaster, { x: px, y: base + h / 2, z: cz - roomD / 2, tex: undefined });
  }
  caneRoof(b, w - 0.1, roomD + t + 0.1, base + h, cane, wood, 0, cz - (roomD + t) / 2);
  // Jars set in the patio floor and sacks waiting by the cells.
  const jz = cz + 0.75;
  for (const [x, r] of [
    [-wi * 0.32, 0.26],
    [-wi * 0.1, 0.22],
    [wi * 0.12, 0.26],
  ] as const) {
    domesticJar(b, x, jz, r, r * 2.6, earth, base - 0.08);
  }
  domesticSack(b, wi * 0.34, cz + 0.35, '#c9b48a', base, 0.15);
  domesticSack(b, wi * 0.36, cz + 0.8, '#bba27a', base, -0.3);
  b.group.name = 'moche_depot';
}

/**
 * The player's seat: a plastered enclosure with a red dado, a low adobe platform reached by a ramp with
 * a painted front, and a portico of posts with a cane roof on top, after the elite compounds of the urban
 * core. Painted walls, ramps and porticoes are documented; this combination is representative.
 */
function buildMocheCenter(b: Builder, size: number): void {
  const { adobe, plaster, red, footing, cane, wood, earth, cream } = mocheColors(b);
  const w = size * 1.8;
  const d = size * 1.55;
  const h = 1.6;
  const t = 0.3;
  const base = 0.2;
  b.box(w + 0.12, base + 0.02, d + 0.12, footing, { y: (base + 0.02) / 2, tex: 'fieldstone' });
  b.box(w - 2 * t, 0.02, d - 2 * t, mixHex(earth, '#c8b08a', 0.5), { y: base + 0.01, tex: 'dirt' });
  domesticWalls(b, w, d, h, t, plaster, undefined, { y: base, door: 1.2 });
  // Red dado on the outer faces.
  const dado = 0.5;
  b.box(w + 0.02, dado, 0.04, red, { y: base + dado / 2, z: -d / 2 - 0.01 });
  for (const s of [-1, 1]) {
    b.box(0.04, dado, d + 0.02, red, { x: s * (w / 2 + 0.01), y: base + dado / 2 });
    b.box((w - 1.2) / 2, dado, 0.04, red, { x: s * (w / 2 - (w - 1.2) / 4), y: base + dado / 2, z: d / 2 + 0.01 });
  }
  // The platform at the back, its painted front and the ramp.
  const pw = w - 2 * t - 0.3;
  const pd = 2.3;
  const ph = 0.75;
  const pz = -d / 2 + t + pd / 2;
  b.box(pw, ph, pd, adobe, { y: base + ph / 2, z: pz, tex: undefined });
  b.box(pw + 0.04, 0.16, 0.04, red, { y: base + ph - 0.14, z: pz + pd / 2 + 0.01 });
  b.box(pw + 0.04, 0.1, 0.04, cream, { y: base + ph - 0.3, z: pz + pd / 2 + 0.01 });
  const rampLen = 1.5;
  const angle = Math.atan2(ph, rampLen);
  b.box(1.0, 0.1, Math.hypot(ph, rampLen), adobe, {
    y: base + ph / 2,
    z: pz + pd / 2 + rampLen / 2,
    rx: angle,
    tex: undefined,
  });
  // On top: a back room and the portico.
  const top = base + ph;
  b.box(pw - 0.2, 1.3, 0.22, plaster, { y: top + 0.65, z: pz - pd / 2 + 0.2, tex: undefined });
  for (let i = 0; i < 4; i++) {
    const px = -pw / 2 + 0.35 + ((pw - 0.7) * i) / 3;
    b.cyl(0.07, 0.08, 1.3, 7, wood, { x: px, y: top + 0.65, z: pz + pd / 2 - 0.3, tex: 'wood' });
  }
  caneRoof(b, pw - 0.1, pd - 0.2, top + 1.3, cane, wood, 0, pz);
  // The patio: a bench along each side wall and the jars.
  for (const s of [-1, 1]) {
    b.box(0.4, 0.36, 1.3, plaster, { x: s * (w / 2 - t - 0.2), y: base + 0.18, z: d * 0.2, tex: undefined });
  }
  domesticJar(b, w * 0.28, d * 0.36, 0.22, 0.6, earth, base);
  domesticJar(b, -w * 0.28, d * 0.36, 0.22, 0.6, earth, base);
  b.group.name = 'moche_center';
}

/** A war club, head up, standing on `y`: the biconical stone head on its shaft, or its ceramic copy for a roof. */
function mocheClub(b: Builder, x: number, y: number, z: number, h: number, head: string, shaft: string): void {
  const r = h * 0.17;
  b.cyl(h * 0.045, h * 0.055, h * 0.62, 5, shaft, { x, y: y + h * 0.31, z });
  b.cyl(r, h * 0.06, h * 0.2, 8, head, { x, y: y + h * 0.7, z });
  b.cyl(h * 0.03, r, h * 0.2, 8, head, { x, y: y + h * 0.9, z });
}

/**
 * The Casa del guerrero: an adobe compound with a painted front of marching warriors, a drill yard with the
 * weapon bundles on their stand, and an open gabled hall on a low platform, crowned with ceramic war clubs and
 * step-shaped combs. The clubs are documented on roofs, in vessels and by hundreds of excavated pieces, some from
 * the urban sector of Huaca de la Luna (Wiersema 2010), and the warrior files on the plaza friezes of Luna and Cao
 * Viejo. No Moche barracks is known: the combination, and its use, are the game's.
 */
function buildMocheWarriorHouse(b: Builder, size: number): void {
  const { adobe, red, footing, cane, wood, dark, earth, cream } = mocheColors(b);
  const plaster = '#e8dcc4';
  const ochre = '#c98f3a';
  const w = size * 1.95;
  const d = size * 1.75;
  const h = 1.25;
  const t = 0.26;
  const base = 0.2;
  const door = 1.15;
  b.box(w + 0.12, base + 0.02, d + 0.12, footing, { y: (base + 0.02) / 2, tex: 'fieldstone' });
  b.box(w - 2 * t, 0.02, d - 2 * t, mixHex(earth, '#c8b08a', 0.5), { y: base + 0.01, tex: 'dirt' });
  domesticWalls(b, w, d, h, t, plaster, undefined, { y: base, door });

  // The painted front: a red field between ochre borders on each side of the door, warriors marching to it.
  const run = (w - door) / 2;
  const face = d / 2 + 0.02;
  for (const s of [-1, 1]) {
    const cx = s * (door / 2 + run / 2);
    b.box(run, 0.86, 0.04, red, { x: cx, y: base + 0.62, z: face, sharp: true });
    for (const y of [0.16, 1.08]) b.box(run, 0.08, 0.06, ochre, { x: cx, y: base + y, z: face, sharp: true });
    for (let i = 0; i < 3; i++) {
      const x = cx + (i - 1) * (run / 3);
      const z = face + 0.035;
      // Legs in stride, tunic, face, crested helmet; the shield ahead and the club on the shoulder.
      for (const l of [-1, 1])
        b.box(0.06, 0.24, 0.04, cream, { x: x + l * 0.07, y: base + 0.32, z, rz: l * 0.3, sharp: true });
      b.box(0.24, 0.26, 0.05, i % 2 ? ochre : cream, { x, y: base + 0.56, z, sharp: true });
      b.box(0.14, 0.13, 0.05, cream, { x, y: base + 0.75, z, sharp: true });
      b.box(0.22, 0.05, 0.05, ochre, { x, y: base + 0.84, z, sharp: true });
      b.box(0.05, 0.1, 0.05, ochre, { x, y: base + 0.91, z, sharp: true });
      b.cyl(0.09, 0.09, 0.05, 10, plaster, { x: x - s * 0.17, y: base + 0.56, z: z + 0.01, rx: Math.PI / 2 });
      b.box(0.04, 0.42, 0.04, dark, { x: x + s * 0.17, y: base + 0.68, z, rz: s * 0.35, sharp: true });
      b.box(0.1, 0.1, 0.05, dark, { x: x + s * 0.24, y: base + 0.88, z, rz: Math.PI / 4, sharp: true });
    }
  }
  // Two clubs on the gateposts.
  for (const s of [-1, 1]) mocheClub(b, s * (door / 2 + 0.18), base + h, d / 2 - t / 2, 0.6, cream, red);

  // The hall at the back: low platform with a painted edge and a ramp, three walls, painted posts in front.
  const hw = w - 2 * t - 0.5;
  const hd = 1.6;
  const ph = 0.4;
  const hz = -d / 2 + t + hd / 2;
  const top = base + ph;
  const wall = 1.35;
  const front = hz + hd / 2;
  b.box(hw + 0.3, ph, hd + 0.2, adobe, { y: base + ph / 2, z: hz + 0.1 });
  b.box(hw + 0.32, 0.12, 0.04, red, { y: top - 0.1, z: front + 0.21, sharp: true });
  b.box(0.95, 0.08, 1.0, adobe, { y: base + ph / 2, z: front + 0.62, rx: Math.atan2(ph, 0.9) });
  b.box(hw, wall, 0.2, plaster, { y: top + wall / 2, z: hz - hd / 2 + 0.1 });
  b.box(hw - 0.4, 0.5, 0.03, red, { y: top + 0.75, z: hz - hd / 2 + 0.22, sharp: true });
  for (const s of [-1, 1]) {
    b.box(0.2, wall, hd, plaster, { x: s * (hw / 2 - 0.1), y: top + wall / 2, z: hz });
    b.cyl(0.08, 0.09, wall, 8, red, { x: s * hw * 0.2, y: top + wall / 2, z: front - 0.1 });
    b.cyl(0.095, 0.095, 0.14, 8, cream, { x: s * hw * 0.2, y: top + wall - 0.2, z: front - 0.1 });
  }
  b.box(hw, 0.12, 0.14, wood, { y: top + wall - 0.04, z: front - 0.1, tex: 'wood' });
  domesticGable(b, hw, hd, top + wall, cane, 'thatch', { eave: 0.16, thick: 0.1, fill: plaster, fillT: 0.2 });
  b.group.children.slice(-4).forEach((part) => part.position.setZ(part.position.z + hz));
  // The crown of the roof: ceramic clubs along the ridge between two step-shaped combs.
  const ridge = top + wall + hd / 2 + 0.1;
  b.box(hw + 0.3, 0.1, 0.16, red, { y: ridge, z: hz, sharp: true });
  for (let i = 0; i < 5; i++) mocheClub(b, (i - 2) * hw * 0.17, ridge + 0.04, hz, 0.62, i % 2 ? red : cream, ochre);
  for (const s of [-1, 1])
    for (const [i, sw] of [0.5, 0.32, 0.15].entries())
      b.box(sw, 0.15, 0.12, i === 1 ? red : cream, {
        x: s * hw * 0.46,
        y: ridge + 0.1 + i * 0.15,
        z: hz,
        sharp: true,
      });

  // The yard: weapon bundles on their stand (club, shield and tunic tied together) and the bench of helmets.
  const xi = w / 2 - t;
  const yard = d * 0.2;
  b.cyl(0.04, 0.04, 1.5, 5, wood, { x: -xi + 0.45, y: base + 0.72, z: yard, rx: Math.PI / 2 });
  for (const s of [-1, 1])
    b.cyl(0.04, 0.05, 0.75, 5, wood, { x: -xi + 0.45, y: base + 0.37, z: yard + s * 0.7, tex: 'wood' });
  for (let i = 0; i < 3; i++) {
    const z = yard + (i - 1) * 0.46;
    mocheClub(b, -xi + 0.5, base + 0.04, z, 1.15, footing, wood);
    b.cyl(0.19, 0.19, 0.05, 12, i === 1 ? red : cream, { x: -xi + 0.6, y: base + 0.62, z, rz: Math.PI / 2 });
    b.cyl(0.08, 0.08, 0.07, 8, ochre, { x: -xi + 0.61, y: base + 0.62, z, rz: Math.PI / 2 });
    b.box(0.05, 0.3, 0.26, i === 1 ? cream : red, { x: -xi + 0.42, y: base + 0.5, z, tex: 'textile_moche' });
  }
  b.box(0.42, 0.34, 1.5, plaster, { x: xi - 0.21, y: base + 0.17, z: yard });
  for (let i = 0; i < 3; i++) {
    const z = yard + (i - 1) * 0.46;
    b.cyl(0.05, 0.13, 0.22, 8, i % 2 ? red : ochre, { x: xi - 0.21, y: base + 0.45, z });
    b.box(0.03, 0.12, 0.16, cream, { x: xi - 0.21, y: base + 0.6, z, sharp: true });
  }
  b.group.name = 'moche_warrior_house';
}

/**
 * A workshop of the urban core: a low-walled yard and a cane ramada over the work floor. Textile,
 * ceramic and metal workshops are documented between the huacas; the props are representative: a
 * backstrap loom and cotton for the weavers, a firing pit and stacked vessels for the potters (Moche
 * pottery was fired in the open, not in kilns), and a crucible hearth with hammerstones and worked
 * sheets for the metalworkers.
 */
function buildMocheWorkshop(b: Builder, size: number, craft: 'textile' | 'ceramics' | 'metal'): void {
  const { plaster, footing, cane, wood, dark, earth, red } = mocheColors(b);
  const w = size * 2.0;
  const d = size * 1.7;
  const h = 0.9;
  const t = 0.2;
  const base = 0.15;
  b.box(w + 0.1, base + 0.02, d + 0.1, footing, { y: (base + 0.02) / 2, tex: 'fieldstone' });
  b.box(w - 2 * t, 0.02, d - 2 * t, mixHex(earth, '#c8b08a', 0.5), { y: base + 0.01, tex: 'dirt' });
  domesticWalls(b, w, d, h, t, plaster, undefined, { y: base, door: 1.3 });
  const rz = -d * 0.18;
  const rd = d * 0.5;
  for (const px of [-w * 0.36, w * 0.36]) {
    for (const pz of [rz - rd / 2 + 0.1, rz + rd / 2]) {
      b.cyl(0.05, 0.06, 1.7, 6, wood, { x: px, y: base + 0.85, z: pz, tex: 'wood' });
    }
  }
  caneRoof(b, w * 0.8, rd + 0.2, base + 1.7, cane, wood, 0, rz);
  if (craft === 'textile') {
    // Backstrap loom: the far bar tied to a post, the warp, the cloth and the weaver's bar.
    b.cyl(0.03, 0.03, 0.9, 5, wood, { x: -0.2, y: base + 0.5, z: rz - rd / 2 + 0.1, rz: Math.PI / 2 });
    b.box(0.8, 0.02, 1.1, '#e8dcc2', { x: -0.2, y: base + 0.28, z: rz + 0.05, rx: 0.35 });
    b.box(0.8, 0.025, 0.45, red, { x: -0.2, y: base + 0.12, z: rz + 0.45, rx: 0.35, tex: 'textile_moche' });
    b.cyl(0.03, 0.03, 0.9, 5, wood, { x: -0.2, y: base + 0.05, z: rz + 0.68, rz: Math.PI / 2 });
    for (let i = 0; i < 4; i++)
      b.cyl(0.14, 0.16, 0.24, 7, '#f0ebe0', {
        x: w * 0.25,
        y: base + 0.12 + (i > 2 ? 0.22 : 0),
        z: rz - 0.3 + i * 0.22,
      });
  } else if (craft === 'ceramics') {
    // Firing pit with ash and fuel, and vessels waiting to be fired.
    b.cyl(0.55, 0.6, 0.12, 12, footing, { x: w * 0.18, y: base + 0.06, z: d * 0.22, tex: 'fieldstone' });
    b.cyl(0.45, 0.45, 0.13, 12, dark, { x: w * 0.18, y: base + 0.07, z: d * 0.22 });
    for (let i = 0; i < 5; i++) {
      domesticJar(b, -w * 0.3 + (i % 3) * 0.34, rz - 0.2 + Math.floor(i / 3) * 0.4, 0.13, 0.34, earth, base);
    }
    b.box(0.3, 0.18, 0.3, earth, { x: w * 0.3, y: base + 0.09, z: rz, tex: 'dirt' });
  } else {
    // Metal workshop: a low hearth with a ceramic crucible, hammerstones on a bench and worked sheets.
    domesticHearth(b, w * 0.2, d * 0.2, footing, base, 0.3);
    b.cyl(0.16, 0.13, 0.22, 8, earth, { x: w * 0.2, y: base + 0.11, z: d * 0.2, tex: 'dirt' });
    b.box(0.9, 0.28, 0.7, plaster, { x: -w * 0.28, y: base + 0.14, z: rz, tex: undefined });
    for (let i = 0; i < 3; i++) {
      b.box(0.3, 0.03, 0.22, '#b07a3a', {
        x: -w * 0.28 + (i - 1) * 0.22,
        y: base + 0.3,
        z: rz - 0.12 + i * 0.12,
        tex: 'metalWarm',
      });
    }
    b.box(0.2, 0.12, 0.2, wood, { x: -w * 0.28, y: base + 0.34, z: rz + 0.24, tex: 'wood' });
    for (let i = 0; i < 2; i++) {
      b.cyl(0.09, 0.11, 0.12, 6, footing, {
        x: w * 0.3,
        y: base + 0.06,
        z: rz - 0.1 + i * 0.24,
        tex: 'fieldstone',
      });
    }
    b.box(0.24, 0.05, 0.34, '#8a6a4a', { x: w * 0.3, y: base + 0.02, z: rz + 0.24, tex: 'metalDark' });
  }
  b.group.name = `moche_workshop_${craft}`;
}

// --- Wari ---------------------------------------------------------------------------------------

type WariPatioUse = 'house' | 'depot' | 'wood' | 'stone' | 'metal' | 'admin';

function wariColors(b: Builder): {
  stone: string;
  plaster: string;
  red: string;
  thatch: string;
  dark: string;
  earth: string;
  wood: string;
} {
  // Fieldstone in mud mortar under a white plaster, with red plaster on some faces (Huari, Conchopata).
  return {
    stone: mixHex(b.pal.primary, '#8f8577', 0.86),
    plaster: mixHex(b.pal.primary, '#d6ccb6', 0.9),
    red: '#8f3226',
    thatch: andeanThatch(b),
    dark: '#2e2620',
    earth: mixHex(b.pal.primary, '#8a7458', 0.8),
    wood: '#6b4a33',
  };
}

/**
 * The Wari patio group, the planned unit of Huari, Conchopata and the provincial centres: a square patio
 * ringed by long narrow rooms on three sides inside a high plastered enclosure with one doorway. Corbel
 * stones on the patio walls carry an upper floor. Documented (Isbell, Brewster-Wray and Spickard 1991;
 * McEwan); the roofs are inferred. What the patio holds tells the buildings apart. The storerooms are an
 * abstraction: Wari has no large-scale storage, and the small-room rows of Pikillacta and Azángaro were
 * shown not to be storehouses (Anders 1991; McEwan 1991), so the Depósito keeps jars in a patio group,
 * like the great urns of Conchopata.
 */
function buildWariPatioGroup(b: Builder, size: number, use: WariPatioUse): void {
  const { stone, plaster, red, thatch, dark, earth, wood } = wariColors(b);
  const S = size * 1.9;
  const admin = use === 'admin';
  const H = admin ? 2.6 : 2.3;
  const t = 0.28;
  const g = Math.min(1.25, S * 0.21);
  const hi = H - 0.3;
  const base = 0.0;
  // The fieldstone footing fills the plan: the patio floor sits on it at `fy`.
  const fy = 0.44;
  b.box(S + 0.14, 0.42, S + 0.14, stone, { y: 0.21, tex: 'fieldstone' });
  domesticWalls(b, S, S, H, t, plaster, 'plaster', {
    y: base,
    door: admin ? 0.9 : 0.62,
    doorHead: fy + (admin ? 1.5 : 1.25),
  });
  // A red plaster band under the wall top on the front, as on the red-painted Wari facades.
  if (admin) b.box(S + 0.02, 0.32, 0.04, red, { y: H - 0.3, z: S / 2 + 0.01 });
  const ix = S / 2 - t;
  const backZ = -S / 2 + t + g;
  // The inner walls of the three galleries, each with one doorway onto the patio.
  domesticRun(b, 'x', -ix, ix, backZ, base, hi, 0.22, plaster, 'plaster', [[0, 0.5]], fy + 1.15);
  for (const s of [-1, 1]) {
    domesticRun(
      b,
      'z',
      backZ,
      S / 2 - t,
      s * (ix - g),
      base,
      hi,
      0.22,
      plaster,
      'plaster',
      [[(backZ + S / 2 - t) / 2, 0.5]],
      fy + 1.15,
    );
  }
  // Gallery roofs.
  domesticGable(b, S - 2 * t, g, hi, thatch, 'thatch', { z: -S / 2 + t + g / 2, eave: 0.12, thick: 0.1 });
  const sideLen = S / 2 - t - backZ;
  for (const s of [-1, 1]) {
    domesticGable(b, g, sideLen, hi, thatch, 'thatch', {
      alongZ: true,
      x: s * (ix - g / 2),
      z: (backZ + S / 2 - t) / 2,
      eave: 0.12,
      thick: 0.1,
    });
  }
  // Corbels for the upper floor on the patio faces.
  const cy = fy + (hi - fy) * 0.55;
  const pw = 2 * (ix - g);
  for (let i = 0; i < 4; i++) {
    b.box(0.12, 0.1, 0.2, stone, { x: -pw / 2 + (pw * (i + 0.5)) / 4, y: cy, z: backZ + 0.18, tex: 'fieldstone' });
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      b.box(0.2, 0.1, 0.12, stone, {
        x: s * (ix - g - 0.18),
        y: cy,
        z: backZ + ((S / 2 - t - backZ) * (i + 0.5)) / 3,
        tex: 'fieldstone',
      });
    }
  }
  // The patio floor and what it holds.
  const pz0 = backZ;
  const pz1 = S / 2 - t;
  const pzc = (pz0 + pz1) / 2;
  b.box(pw, 0.02, pz1 - pz0, mixHex(plaster, '#bfb39a', 0.4), { y: fy - 0.01, z: pzc });
  if (use === 'house') {
    domesticHearth(b, -pw * 0.2, pzc, stone, fy, 0.22);
    domesticJar(b, pw * 0.26, pzc - 0.2, 0.2, 0.55, earth, fy);
    b.box(0.5, 0.09, 0.34, stone, { x: pw * 0.2, y: fy + 0.045, z: pzc + 0.45, tex: 'fieldstone' });
  } else if (use === 'depot') {
    const n = 3;
    for (let i = 0; i < n; i++) {
      domesticJar(b, -pw * 0.3 + (pw * 0.6 * i) / (n - 1), pzc - 0.1, 0.27, 0.78, earth, fy, red);
    }
    domesticSack(b, -pw * 0.2, pzc + 0.55, '#c2ad84', fy, 0.2);
    domesticSack(b, pw * 0.2, pzc + 0.55, '#b39c72', fy, -0.25);
  } else if (use === 'wood') {
    for (let layer = 0; layer < 3; layer++) {
      for (let i = 0; i < 4 - layer; i++) {
        b.cyl(0.09, 0.09, pw * 0.7, 6, wood, {
          x: 0,
          y: fy + 0.09 + layer * 0.16,
          z: pzc - 0.3 + (i + layer * 0.5) * 0.19,
          rz: Math.PI / 2,
          tex: 'wood',
        });
      }
    }
  } else if (use === 'stone') {
    for (let i = 0; i < 5; i++) {
      const x = -pw * 0.28 + (i % 3) * pw * 0.28;
      b.box(0.42, 0.3, 0.3, stone, {
        x,
        y: fy + 0.15 + (i > 2 ? 0.3 : 0),
        z: pzc + (i > 2 ? -0.05 : 0),
        ry: i * 0.2,
        tex: 'fieldstone',
      });
    }
  } else if (use === 'metal') {
    // A clay furnace with its blowpipes, crucibles and a work stone.
    b.cyl(0.26, 0.32, 0.44, 10, earth, { x: -pw * 0.18, y: fy + 0.22, z: pzc, tex: 'dirt' });
    b.cyl(0.16, 0.16, 0.05, 10, dark, { x: -pw * 0.18, y: fy + 0.45, z: pzc });
    for (const s of [-1, 1])
      b.cyl(0.02, 0.02, 0.6, 5, wood, { x: -pw * 0.18 + s * 0.38, y: fy + 0.35, z: pzc + 0.1, rz: s * 1.1 });
    for (let i = 0; i < 3; i++)
      b.cyl(0.07, 0.05, 0.1, 8, '#9a8a70', { x: pw * 0.15 + i * 0.18, y: fy + 0.05, z: pzc + 0.3 });
    b.box(0.5, 0.2, 0.36, stone, { x: pw * 0.22, y: fy + 0.1, z: pzc - 0.25, tex: 'fieldstone' });
  } else {
    // The administrative patio: niches along the patio face of the back gallery and a stone bench.
    const nn = 5;
    for (let i = 0; i < nn; i++) {
      const x = -pw / 2 + (pw * (i + 0.5)) / nn;
      if (Math.abs(x) < 0.4) continue;
      b.box(0.34, 0.5, 0.05, dark, { x, y: fy + 0.75, z: backZ + 0.12 });
    }
    b.box(pw * 0.8, 0.34, 0.36, stone, { y: fy + 0.17, z: pz1 - 0.3, tex: 'fieldstone' });
    domesticJar(b, -pw * 0.3, pzc, 0.24, 0.66, earth, fy, red);
    domesticJar(b, pw * 0.3, pzc, 0.24, 0.66, earth, fy, red);
  }
  // The high walls hide the patio from the camera, so each use also shows outside, beside the doorway.
  const ox = S * 0.3;
  const oz = S / 2 + 0.45;
  if (use === 'depot') {
    domesticJar(b, ox - 0.3, oz, 0.24, 0.7, earth, 0, red);
    domesticJar(b, ox + 0.3, oz + 0.1, 0.2, 0.6, earth, 0, red);
  } else if (use === 'wood') {
    for (let i = 0; i < 3; i++)
      b.cyl(0.1, 0.1, 1.3, 6, wood, {
        x: ox,
        y: 0.1 + (i === 2 ? 0.17 : 0),
        z: oz - 0.1 + (i === 2 ? 0.1 : i * 0.2),
        rz: Math.PI / 2,
        tex: 'wood',
      });
  } else if (use === 'stone') {
    b.box(0.5, 0.32, 0.36, stone, { x: ox - 0.2, y: 0.16, z: oz, ry: 0.2, tex: 'fieldstone' });
    b.box(0.42, 0.3, 0.34, stone, { x: ox + 0.35, y: 0.15, z: oz + 0.05, ry: -0.3, tex: 'fieldstone' });
  } else if (use === 'metal') {
    b.cyl(0.2, 0.26, 0.38, 9, earth, { x: ox, y: 0.19, z: oz, tex: 'dirt' });
    b.cyl(0.12, 0.12, 0.04, 9, dark, { x: ox, y: 0.39, z: oz });
  } else if (use === 'house') {
    b.box(0.5, 0.09, 0.34, stone, { x: ox, y: 0.045, z: oz, tex: 'fieldstone' });
  }
  b.group.name = `wari_${use}`;
}

/** One long narrow Wari room: fieldstone in mud mortar, washed white only where `plastered`, under a gable of ichu. */
function wariRoom(
  b: Builder,
  o: { x: number; z: number; w: number; d: number; h: number; plastered?: boolean; alongZ?: boolean },
): void {
  const { stone, plaster, thatch, dark } = wariColors(b);
  const t = 0.24;
  b.box(o.w + 0.1, 0.16, o.d + 0.1, stone, { x: o.x, y: 0.08, z: o.z, tex: 'fieldstone' });
  b.box(o.w - 2 * t, 0.02, o.d - 2 * t, dark, { x: o.x, y: 0.17, z: o.z });
  domesticWalls(b, o.w, o.d, o.h, t, o.plastered ? plaster : stone, o.plastered ? 'plaster' : 'fieldstone', {
    x: o.x,
    y: 0.16,
    z: o.z,
    door: 0.5,
    doorHead: Math.min(1.1, o.h * 0.8),
  });
  domesticGable(b, o.w, o.d, 0.16 + o.h, thatch, 'thatch', {
    alongZ: o.alongZ,
    x: o.x,
    z: o.z,
    eave: 0.18,
    thick: 0.1,
  });
}

/** A newcomers' room of fieldstone and mud with its work ground outside: hearth, jar and grinding stone. */
function buildWariRoomHouse(b: Builder, size: number): void {
  const { stone, earth } = wariColors(b);
  wariRoom(b, { x: 0, z: -size * 0.3, w: size * 1.7, d: size * 0.85, h: 1.25 });
  domesticHearth(b, -size * 0.45, size * 0.55, stone, 0, 0.24);
  domesticJar(b, size * 0.6, size * 0.42, 0.2, 0.52, earth);
  b.box(0.5, 0.1, 0.34, stone, { x: size * 0.12, y: 0.05, z: size * 0.62, tex: 'fieldstone' });
  b.group.name = 'wari_room';
}

/** Two rooms at right angles on a walled yard: a dwelling on its way to the planned patio group. */
function buildWariYardHouse(b: Builder, size: number): void {
  const { stone, plaster, earth, red } = wariColors(b);
  const w = size * 2;
  const d = size * 1.8;
  b.box(w, 0.06, d, mixHex(plaster, '#a8977a', 0.6), { y: 0.03, tex: 'dirt' });
  wariRoom(b, { x: 0, z: -d * 0.29, w, d: d * 0.4, h: 1.5, plastered: true });
  wariRoom(b, { x: -w * 0.34, z: d * 0.2, w: w * 0.32, d: d * 0.5, h: 1.25, plastered: true, alongZ: true });
  // The yard wall, open at the front.
  b.box(0.22, 0.8, d * 0.58, stone, { x: w / 2 - 0.11, y: 0.4, z: d * 0.2, tex: 'fieldstone' });
  b.box(w * 0.26, 0.8, 0.22, stone, { x: w * 0.36, y: 0.4, z: d / 2 - 0.11, tex: 'fieldstone' });
  domesticHearth(b, w * 0.08, d * 0.16, stone, 0.06, 0.24);
  domesticJar(b, w * 0.34, d * 0.1, 0.22, 0.6, earth, 0.06, red);
  b.box(0.5, 0.1, 0.34, stone, { x: w * 0.24, y: 0.11, z: d * 0.33, tex: 'fieldstone' });
  b.group.name = 'wari_yard_house';
}

/**
 * The potters' compound of Conchopata: a room on a work yard with clay, pots drying in the shade, an open firing
 * and one of the great face-neck urns the town is known for. Pottery making there is documented, inside or beside
 * the dwellings; this layout is the game's.
 */
function buildWariPottery(b: Builder, size: number): void {
  const { stone, plaster, red, thatch, earth, wood, dark } = wariColors(b);
  const w = size * 2.1;
  const d = size * 1.75;
  const clay = '#a8643f';
  b.box(w, 0.05, d, mixHex(earth, '#a8916c', 0.45), { y: 0.025, tex: 'dirt' });
  wariRoom(b, { x: -w * 0.22, z: -d * 0.28, w: w * 0.54, d: d * 0.4, h: 1.45, plastered: true });
  // The drying shade.
  const rx = w * 0.28;
  const rz = -d * 0.24;
  for (const x of [-0.75, 0.75])
    for (const z of [-0.55, 0.55]) b.cyl(0.05, 0.06, 1.5, 6, wood, { x: rx + x, y: 0.75, z: rz + z, tex: 'wood' });
  b.box(1.9, 0.09, 1.5, thatch, { x: rx, y: 1.54, z: rz, rx: -0.1, tex: 'thatch' });
  for (let i = 0; i < 6; i++)
    b.cyl(0.14, 0.09, 0.24, 10, i % 2 ? clay : mixHex(clay, plaster, 0.45), {
      x: rx - 0.5 + (i % 3) * 0.5,
      y: 0.17,
      z: rz - 0.25 + (i > 2 ? 0.5 : 0),
    });
  // The urn: twice the height of a household jar, with a painted band and a modelled face on the neck.
  const ux = -w * 0.3;
  const uz = d * 0.24;
  domesticJar(b, ux, uz, 0.44, 1.15, clay, 0.05, red);
  b.box(0.2, 0.05, 0.04, dark, { x: ux, y: 1.12, z: uz + 0.25 });
  b.cyl(0.1, 0.42, 0.3, 9, '#8c5f43', { x: w * 0.02, y: 0.2, z: d * 0.32, tex: 'dirt' });
  // The firing: pots under brushwood on a bed of ash.
  const fx = w * 0.32;
  const fz = d * 0.26;
  b.cyl(0.56, 0.62, 0.08, 14, '#4a4038', { x: fx, y: 0.08, z: fz });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    b.sphere(0.15, i % 2 ? clay : '#7a4a34', { x: fx + Math.cos(a) * 0.27, y: 0.22, z: fz + Math.sin(a) * 0.27 });
    b.cyl(0.025, 0.025, 0.75, 5, wood, {
      x: fx + Math.cos(a) * 0.42,
      y: 0.24,
      z: fz + Math.sin(a) * 0.42,
      rz: 1.1,
      ry: a,
    });
  }
  b.box(0.36, 0.14, 0.28, stone, { x: -w * 0.08, y: 0.12, z: d * 0.12, tex: 'fieldstone' });
  b.group.name = 'wari_pottery';
}

/**
 * The tapestry weavers' yard. The tunics survive in number and look planned; no workshop is excavated, so the wide
 * upright looms in the open front of a gallery, with their dyed skeins, are the game's reading.
 */
function buildWariWeavers(b: Builder, size: number): void {
  const { stone, plaster, red, thatch, wood } = wariColors(b);
  const w = size * 2.1;
  const d = size * 1.7;
  const H = 1.7;
  const cream = '#e6d8b4';
  b.box(w, 0.1, d, mixHex(stone, '#cfc4ad', 0.3), { y: 0.05, tex: 'fieldstone' });
  // A gallery open to the yard: back and side walls, posts in front.
  b.box(w, H, 0.24, plaster, { y: 0.1 + H / 2, z: -d / 2 + 0.12, tex: 'plaster' });
  for (const s of [-1, 1]) {
    b.box(0.24, H, d * 0.5, plaster, { x: s * (w / 2 - 0.12), y: 0.1 + H / 2, z: -d * 0.25, tex: 'plaster' });
    b.cyl(0.07, 0.08, H, 6, wood, { x: s * w * 0.17, y: 0.1 + H / 2, z: 0, tex: 'wood' });
  }
  domesticGable(b, w, d * 0.52, 0.1 + H, thatch, 'thatch', { z: -d * 0.24, eave: 0.14, thick: 0.1 });
  // Two looms at the gallery's edge, where the light is, each with a half-woven stepped cloth.
  const dyes = [red, '#d2a03c', '#2f4a63', cream];
  for (const s of [-1, 1]) {
    const lx = s * w * 0.27;
    const lz = d * 0.16;
    for (const x of [-0.62, 0.62]) b.cyl(0.04, 0.05, 1.35, 6, wood, { x: lx + x, y: 0.78, z: lz, tex: 'wood' });
    for (const y of [0.4, 1.36]) b.cyl(0.04, 0.04, 1.4, 6, wood, { x: lx, y, z: lz, rz: Math.PI / 2, tex: 'wood' });
    b.box(1.1, 0.44, 0.02, mixHex(cream, '#ffffff', 0.2), { x: lx, y: 1.12, z: lz });
    for (let c = 0; c < 4; c++)
      for (let r = 0; r < 2; r++)
        b.box(0.275, 0.25, 0.03, dyes[(c + r * 2) % 4], { x: lx - 0.41 + c * 0.275, y: 0.53 + r * 0.25, z: lz });
  }
  // Dyed skeins on a pole and baskets of fibre.
  for (const x of [-0.7, 0.7]) b.cyl(0.035, 0.045, 1.1, 6, wood, { x, y: 0.65, z: d * 0.4, tex: 'wood' });
  b.cyl(0.03, 0.03, 1.5, 5, wood, { y: 1.16, z: d * 0.4, rz: Math.PI / 2, tex: 'wood' });
  for (let i = 0; i < 5; i++) b.cyl(0.07, 0.09, 0.42, 7, dyes[i % 4], { x: -0.52 + i * 0.26, y: 0.93, z: d * 0.4 });
  for (const s of [-1, 1]) {
    b.cyl(0.24, 0.18, 0.26, 10, '#9a7a4c', { x: s * w * 0.38, y: 0.23, z: d * 0.38, tex: 'thatch' });
    b.sphere(0.19, s > 0 ? cream : '#8a6848', { x: s * w * 0.38, y: 0.38, z: d * 0.38 });
  }
  b.group.name = 'wari_weavers';
}

/**
 * The chicha brewery, after the one excavated on Cerro Baúl (Williams et al. 2019): a milling room, a row of
 * hearths along the wall where uprights hold the boiling vats, and the oversize jars of the fermenting room, shown
 * unroofed here. Dry molle drupes lie by the grinding stones.
 */
function buildWariBrewery(b: Builder, size: number): void {
  const { stone, plaster, red, earth, dark } = wariColors(b);
  const w = size * 2.2;
  const d = size * 1.75;
  const wall = 1.05;
  b.box(w, 0.12, d, mixHex(stone, '#cfc4ad', 0.25), { y: 0.06, tex: 'fieldstone' });
  // The boiling and fermenting rooms: low walls, open to the smoke and to the eye.
  b.box(w, wall, 0.24, plaster, { y: 0.12 + wall / 2, z: -d / 2 + 0.12, tex: 'plaster' });
  b.box(0.24, wall, d, plaster, { x: w / 2 - 0.12, y: 0.12 + wall / 2, tex: 'plaster' });
  b.box(0.2, wall * 0.75, d * 0.5, plaster, { x: w * 0.16, y: 0.12 + wall * 0.375, z: -d * 0.22, tex: 'plaster' });
  // The milling room.
  wariRoom(b, { x: -w * 0.32, z: d * 0.2, w: w * 0.34, d: d * 0.5, h: 1.35, plastered: true, alongZ: true });
  // Hearths along the back wall, each with its vat on two uprights.
  for (let i = 0; i < 4; i++) {
    const x = -w * 0.41 + i * w * 0.15;
    const z = -d * 0.32;
    b.cyl(0.24, 0.27, 0.05, 10, '#2f2721', { x, y: 0.145, z });
    b.sphere(0.07, '#d8702a', { x, y: 0.18, z });
    for (const s of [-1, 1]) b.box(0.09, 0.34, 0.16, stone, { x: x + s * 0.21, y: 0.29, z, tex: 'fieldstone' });
    b.sphere(0.27, dark, { x, y: 0.62, z });
    b.cyl(0.2, 0.16, 0.12, 10, dark, { x, y: 0.86, z });
    b.cyl(0.16, 0.16, 0.02, 10, '#c9a45a', { x, y: 0.925, z });
  }
  // The fermenting jars.
  for (let i = 0; i < 4; i++)
    domesticJar(b, w * 0.25 + (i % 2) * w * 0.13, -d * 0.3 + (i >> 1) * d * 0.27, 0.27, 0.85, earth, 0.12, red);
  // The yard: grinding stones, molle and the drinking vessels.
  b.box(0.6, 0.12, 0.42, stone, { x: 0, y: 0.18, z: d * 0.2, tex: 'fieldstone' });
  b.cyl(0.1, 0.34, 0.2, 9, '#a8465a', { x: w * 0.09, y: 0.22, z: d * 0.34 });
  for (let i = 0; i < 4; i++)
    b.cyl(0.1, 0.07, 0.26, 9, i % 2 ? red : '#caa777', { x: w * 0.2 + i * 0.27, y: 0.25, z: d * 0.38 });
  b.group.name = 'wari_brewery';
}

/**
 * Route the economy buildings of Chavín, Moche and Wari to their own domestic models. Returns false for
 * every other civilization, era or building, which keep the shared constructors.
 */
// ---------------------------------------------------------------------------
// Inca (Tahuantinsuyo and the first decades after 1532): what the Inca themselves raise.
// The generic Andean builders gave every civic building the same stepped block with a banner, every military
// one the same flat-roofed block, and a crenellated round keep and a hinged wooden door for tower and gate.
// These follow Inca building as the sources describe it (docs/historia/civilizaciones/inca.md,
// docs/historia/arquitectura.md): rectangular halls of battered masonry with steep stone gables and thick
// ichu thatch, trapezoidal doorways and niches, kanchas (halls round a walled yard), round qollqas on
// terraces, three-walled masmas for work, long kallankas for troops, and fitted-stone walls with no crenels.
// Workshops and the house of arms are game abstractions housed in documented forms (masma, rectangular store).
// After 1532 (the colonial-Andean profile) ordinary walls take a lime render; the fitted stone stays.
// ---------------------------------------------------------------------------

type Axis = 'x' | 'z';

/**
 * An Inca compound is many small masonry parts; the rounded box costs about 300 triangles each, so these
 * use plain corners.
 */
function incaBox(b: Builder, w: number, h: number, d: number, color: string, o: PartOpts = {}): THREE.Mesh {
  return b.box(w, h, d, color, { ...o, sharp: true });
}

function incaColors(b: Builder): {
  ashlar: string;
  wall: string;
  wallTex: TexKind;
  thatch: string;
  dark: string;
  wood: string;
  clay: string;
} {
  const colonial = isColonialAndeanProfile(b.arch);
  return {
    // Fitted andesite: grey with a warm cast.
    ashlar: mixHex(b.pal.primary, '#dccba8', 0.9),
    // Ordinary walls: fieldstone in clay mortar under a clay wash; a lime render after 1532.
    wall: colonial ? mixHex(b.pal.primary, '#dccfb4', 0.88) : mixHex(b.pal.primary, '#b89f7c', 0.86),
    wallTex: colonial ? 'plaster' : 'stone',
    // Ichu weathers from gold to grey-brown.
    thatch: mixHex(andeanThatch(b), '#9a8c6c', 0.7),
    dark: mixHex(b.pal.primary, '#17130e', 0.95),
    wood: mixHex(b.pal.primary, '#6f553f', 0.82),
    clay: mixHex(b.pal.primary, '#a8643c', 0.8),
  };
}

/** A trapezoidal opening on a wall face: three dark courses that narrow upward, under a stone lintel. */
function incaOpening(
  b: Builder,
  o: { x: number; y: number; z: number; w: number; h: number; normal: Axis; lintel?: boolean; double?: boolean },
): void {
  const { ashlar, dark } = incaColors(b);
  const courses = 3;
  const t = 0.07;
  const put = (w: number, h: number, y: number, color: string, depth: number, tex?: TexKind): void => {
    if (o.normal === 'z') incaBox(b, w, h, depth, color, { x: o.x, y, z: o.z, tex });
    else incaBox(b, depth, h, w, color, { x: o.x, y, z: o.z, tex });
  };
  if (o.double) {
    // Double jamb: a wider, shallower frame behind the opening marks a building of rank.
    put(o.w * 1.5, o.h * 1.08, o.y + (o.h * 1.08) / 2, mixHex(ashlar, '#5c554a', 0.35), t * 0.6, 'cutstone');
  }
  for (let i = 0; i < courses; i++) {
    const w = o.w * (1 - 0.14 * i);
    const h = o.h / courses;
    put(w, h + 0.005, o.y + h * (i + 0.5), dark, t);
  }
  if (o.lintel !== false) put(o.w * 1.25, Math.max(0.05, o.h * 0.1), o.y + o.h + o.h * 0.05, ashlar, t * 1.3);
}

interface IncaHall {
  x: number;
  z: number;
  /** Length along the ridge and depth across it. */
  len: number;
  dep: number;
  wallH: number;
  along: Axis;
  /** Doorways on the long side `side` (+1 / -1). */
  doors: number;
  side: 1 | -1;
  /** Fitted stone instead of fieldstone under a wash. */
  fine?: boolean;
  /** A double-jamb doorway. */
  rank?: boolean;
  /** Small trapezoidal niches between the doorways. */
  niches?: boolean;
}

/** An Inca hall: battered wall, steep stepped stone gables with a gable window, thick ichu thatch. */
function incaHall(b: Builder, o: IncaHall): void {
  const c = incaColors(b);
  const X = o.along === 'x';
  const color = o.fine ? c.ashlar : c.wall;
  const tex: TexKind = o.fine ? 'cutstone' : c.wallTex;
  const sx = X ? o.len : o.dep;
  const sz = X ? o.dep : o.len;
  // Batter: a wider lower course under the wall.
  const baseH = o.wallH * 0.45;
  incaBox(b, sx + 0.1, baseH, sz + 0.1, o.fine ? c.ashlar : mixHex(color, c.ashlar, 0.55), {
    x: o.x,
    y: baseH / 2,
    z: o.z,
    tex: o.fine ? 'cutstone' : 'stone',
  });
  incaBox(b, sx, o.wallH, sz, color, { x: o.x, y: o.wallH / 2, z: o.z, tex });
  // Steep gables in stepped courses.
  const rise = o.dep * 0.72;
  const steps = 4;
  for (const end of [-1, 1]) {
    const off = end * (o.len / 2 - 0.09);
    for (let i = 0; i < steps; i++) {
      const width = o.dep * (0.86 - (0.74 * (i + 0.5)) / steps);
      const h = rise / steps;
      const y = o.wallH + h * (i + 0.5) - 0.02;
      if (X) incaBox(b, 0.18, h, width, color, { x: o.x + off, y, z: o.z, tex });
      else incaBox(b, width, h, 0.18, color, { x: o.x, y, z: o.z + off, tex });
    }
    // The gable window that lit and aired the loft.
    const face = end * (o.len / 2 + 0.005);
    incaOpening(b, {
      x: X ? o.x + face : o.x,
      z: X ? o.z : o.z + face,
      y: o.wallH + rise * 0.12,
      w: o.dep * 0.16,
      h: rise * 0.3,
      normal: X ? 'x' : 'z',
      lintel: false,
    });
  }
  // Thatch: two thick slopes well past the wall, and a bound ridge.
  const run = o.dep / 2 + 0.2;
  const pitch = Math.atan2(rise, o.dep / 2);
  const slope = run / Math.cos(pitch) + 0.05;
  const centre = run / 2;
  const y = o.wallH + rise - centre * Math.tan(pitch) + 0.07;
  const roof = { tex: 'thatch' as TexKind, texScale: 2 };
  for (const s of [-1, 1]) {
    if (X) incaBox(b, o.len + 0.34, 0.15, slope, c.thatch, { x: o.x, y, z: o.z + s * centre, rx: s * pitch, ...roof });
    else incaBox(b, slope, 0.15, o.len + 0.34, c.thatch, { x: o.x + s * centre, y, z: o.z, rz: -s * pitch, ...roof });
  }
  const ridge = mixHex(c.thatch, '#5e4a26', 0.45);
  if (X) incaBox(b, o.len + 0.36, 0.12, 0.24, ridge, { x: o.x, y: o.wallH + rise + 0.1, z: o.z, ...roof });
  else incaBox(b, 0.24, 0.12, o.len + 0.36, ridge, { x: o.x, y: o.wallH + rise + 0.1, z: o.z + 0, ...roof });
  // Doorways, and niches between them.
  const doorH = Math.min(o.wallH * 0.84, 1.0);
  const doorW = Math.min(0.4, doorH * 0.48);
  const face = o.side * (o.dep / 2 + 0.05);
  for (let i = 0; i < o.doors; i++) {
    const along = ((i + 0.5) / o.doors - 0.5) * o.len * 0.86;
    incaOpening(b, {
      x: X ? o.x + along : o.x + face,
      z: X ? o.z + face : o.z + along,
      y: 0,
      w: doorW,
      h: doorH,
      normal: X ? 'z' : 'x',
      double: o.rank,
    });
  }
  if (o.niches) {
    const slots = o.doors + 1;
    for (let i = 0; i < slots; i++) {
      const along = (i / o.doors - 0.5) * o.len * 0.86;
      if (Math.abs(along) > o.len / 2 - 0.18) continue;
      incaOpening(b, {
        x: X ? o.x + along : o.x + o.side * (o.dep / 2 + 0.01),
        z: X ? o.z + o.side * (o.dep / 2 + 0.01) : o.z + along,
        y: o.wallH * 0.42,
        w: doorW * 0.5,
        h: doorH * 0.38,
        normal: X ? 'z' : 'x',
        lintel: false,
      });
    }
  }
}

/** A masma: three walls and a single slope of thatch, open to the yard along +z. */
function incaMasma(b: Builder, x: number, z: number, len: number, dep: number, wallH: number): void {
  const c = incaColors(b);
  const t = 0.16;
  incaBox(b, len, wallH, t, c.wall, { x, y: wallH / 2, z: z - dep / 2 + t / 2, tex: c.wallTex });
  for (const s of [-1, 1]) {
    incaBox(b, t, wallH * 0.86, dep, c.wall, {
      x: x + s * (len / 2 - t / 2),
      y: (wallH * 0.86) / 2,
      z,
      tex: c.wallTex,
    });
  }
  // The open front rests on a beam over two posts.
  const frontH = wallH * 0.7;
  for (const s of [-1, 1])
    b.cyl(0.05, 0.06, frontH, 6, c.wood, { x: x + s * len * 0.2, y: frontH / 2, z: z + dep / 2 - 0.06 });
  incaBox(b, len, 0.07, 0.08, c.wood, { x, y: frontH, z: z + dep / 2 - 0.06 });
  const pitch = Math.atan2(wallH - frontH + 0.1, dep);
  incaBox(b, len + 0.3, 0.14, dep / Math.cos(pitch) + 0.3, c.thatch, {
    x,
    y: (wallH + frontH) / 2 + 0.14,
    z: z + 0.04,
    rx: pitch,
    tex: 'thatch',
    texScale: 2,
  });
}

/** A yard or terrace wall, battered in two courses and without crenels. */
function incaYardWall(b: Builder, x: number, z: number, len: number, along: Axis, h: number, fine = false): void {
  const c = incaColors(b);
  const color = fine ? c.ashlar : mixHex(c.wall, c.ashlar, 0.6);
  const tex: TexKind = fine ? 'cutstone' : 'stone';
  const t = 0.2;
  if (along === 'x') {
    incaBox(b, len, h * 0.55, t + 0.06, color, { x, y: h * 0.275, z, tex });
    incaBox(b, len, h * 0.5, t, color, { x, y: h * 0.75, z, tex });
  } else {
    incaBox(b, t + 0.06, h * 0.55, len, color, { x, y: h * 0.275, z, tex });
    incaBox(b, t, h * 0.5, len, color, { x, y: h * 0.75, z, tex });
  }
}

/** A round qollqa: stone drum with a small high opening and a steep cone of thatch. */
function incaQollqa(b: Builder, x: number, z: number, r: number, h: number): void {
  const c = incaColors(b);
  b.cyl(r * 0.96, r * 1.06, h, 14, mixHex(c.wall, c.ashlar, 0.5), { x, y: h / 2, z, tex: 'stone' });
  incaOpening(b, { x, y: h * 0.5, z: z + r * 0.99, w: r * 0.5, h: h * 0.32, normal: 'z' });
  b.cyl(0.05, r * 1.34, h * 0.9, 14, c.thatch, { x, y: h + h * 0.43, z, tex: 'thatch', texScale: 2 });
  b.cyl(0.07, 0.09, 0.14, 8, mixHex(c.thatch, '#5e4a26', 0.5), { x, y: h + h * 0.9, z });
}

/** The unancha: a small square standard on a pole, in the player's colour. The one team mark a compound carries. */
function incaStandard(b: Builder, x: number, z: number, h: number): void {
  const { wood } = incaColors(b);
  b.cyl(0.025, 0.03, h, 6, wood, { x, y: h / 2, z });
  incaBox(b, 0.34, 0.34, 0.03, b.civPrimary, { x: x + 0.19, y: h - 0.2, z });
  incaBox(b, 0.34, 0.07, 0.035, b.civSecondary, { x: x + 0.19, y: h - 0.2, z });
}

/** A stack of logs lying along x. */
function incaLogs(b: Builder, x: number, z: number, len: number, rows: number): void {
  const { wood } = incaColors(b);
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < rows - r; i++) {
      b.cyl(0.06, 0.06, len, 6, r % 2 ? mixHex(wood, '#3c2c1c', 0.25) : wood, {
        x,
        y: 0.06 + r * 0.105,
        z: z + (i - (rows - r - 1) / 2) * 0.125,
        rz: Math.PI / 2,
        tex: 'wood',
      });
    }
  }
}

/** The dwelling: a kancha in small, two halls on a walled yard with one way in. */
function buildIncaHouse(b: Builder, w: number): void {
  const c = incaColors(b);
  incaHall(b, { x: 0, z: -w * 0.3, len: w * 0.96, dep: w * 0.4, wallH: w * 0.44, along: 'x', doors: 1, side: 1 });
  incaHall(b, {
    x: -w * 0.33,
    z: w * 0.2,
    len: w * 0.5,
    dep: w * 0.32,
    wallH: w * 0.37,
    along: 'z',
    doors: 1,
    side: 1,
  });
  incaYardWall(b, w * 0.5, w * 0.12, w * 0.72, 'z', w * 0.24);
  incaYardWall(b, w * 0.36, w * 0.5, w * 0.3, 'x', w * 0.24);
  incaYardWall(b, -w * 0.02, w * 0.5, w * 0.14, 'x', w * 0.24);
  // The hearth's pots and the grinding stone in the yard.
  b.cyl(0.07, 0.1, 0.16, 8, c.clay, { x: w * 0.2, y: 0.08, z: w * 0.02 });
  b.cyl(0.05, 0.08, 0.12, 8, c.clay, { x: w * 0.3, y: 0.06, z: w * 0.08 });
  incaBox(b, 0.3, 0.09, 0.22, c.ashlar, { x: w * 0.24, y: 0.045, z: w * 0.3, tex: 'stone' });
  b.group.name = 'inca_house';
}

/** The store: round qollqas in a row on a terrace, where the slope airs and drains them. */
function buildIncaStore(b: Builder, w: number): void {
  const c = incaColors(b);
  const stone = mixHex(c.wall, c.ashlar, 0.6);
  incaBox(b, w * 1.14, w * 0.12, w * 0.98, stone, { y: w * 0.06, tex: 'stone' });
  incaBox(b, w * 1.14, w * 0.12, w * 0.52, stone, { y: w * 0.18, z: -w * 0.23, tex: 'stone' });
  for (let i = 0; i < 3; i++) {
    const g = b.group.children.length;
    incaQollqa(b, (i - 1) * w * 0.38, -w * 0.24, w * 0.17, w * 0.44);
    for (const part of b.group.children.slice(g)) part.position.y += w * 0.24;
  }
  for (let i = 0; i < 2; i++) {
    const g = b.group.children.length;
    incaQollqa(b, (i - 0.5) * w * 0.42, w * 0.22, w * 0.16, w * 0.4);
    for (const part of b.group.children.slice(g)) part.position.y += w * 0.12;
  }
  // The steps between the two levels.
  for (let i = 0; i < 2; i++)
    incaBox(b, w * 0.2, w * 0.06, w * 0.1, c.ashlar, {
      x: w * 0.47,
      y: w * 0.15 + i * w * 0.06,
      z: w * 0.06 - i * w * 0.08,
    });
  b.group.name = 'inca_store';
}

/** The firewood store: a masma with the cut wood stacked under cover and in the yard. */
function buildIncaWoodStore(b: Builder, w: number): void {
  const c = incaColors(b);
  incaMasma(b, 0, -w * 0.18, w * 1.02, w * 0.5, w * 0.52);
  incaLogs(b, -w * 0.22, -w * 0.2, w * 0.4, 4);
  incaLogs(b, w * 0.26, -w * 0.22, w * 0.34, 3);
  incaLogs(b, w * 0.2, w * 0.32, w * 0.5, 3);
  incaYardWall(b, -w * 0.52, w * 0.3, w * 0.46, 'z', w * 0.2);
  // Chopping block and a trunk waiting for the axe.
  b.cyl(0.13, 0.15, 0.2, 8, c.wood, { x: -w * 0.24, y: 0.1, z: w * 0.3 });
  b.cyl(0.07, 0.08, w * 0.4, 6, mixHex(c.wood, '#3c2c1c', 0.3), {
    x: -w * 0.24,
    y: 0.08,
    z: w * 0.48,
    rz: Math.PI / 2,
  });
  b.group.name = 'inca_wood_store';
}

/** The metal workshop: huayras, the clay wind furnaces, in a yard beside the smiths' masma. */
function buildIncaMetalWorkshop(b: Builder, w: number): void {
  const c = incaColors(b);
  incaMasma(b, -w * 0.14, -w * 0.2, w * 0.76, w * 0.46, w * 0.5);
  incaYardWall(b, w * 0.5, w * 0.06, w * 0.86, 'z', w * 0.2);
  incaYardWall(b, w * 0.1, w * 0.5, w * 0.84, 'x', w * 0.2);
  for (const [x, z, s] of [
    [w * 0.3, -w * 0.18, 1],
    [w * 0.3, w * 0.14, 0.85],
    [w * 0.02, w * 0.26, 0.9],
  ] as const) {
    const h = w * 0.3 * s;
    b.cyl(0.09 * s, 0.14 * s, h, 8, c.clay, { x, y: h / 2, z });
    // The draught holes, and the charcoal alight at the mouth.
    incaBox(b, 0.05, 0.05, 0.03, c.dark, { x, y: h * 0.35, z: z + 0.12 * s });
    incaBox(b, 0.05, 0.05, 0.03, c.dark, { x, y: h * 0.65, z: z + 0.105 * s });
    b.cyl(0.07 * s, 0.07 * s, 0.03, 8, '#e8752a', { x, y: h + 0.01, z, emissive: '#e8752a', emissiveIntensity: 1.4 });
  }
  // Ore, charcoal and a few copper ingots on the work stone.
  b.cone(0.16, 0.14, 6, mixHex(c.ashlar, '#4f6a5c', 0.5), { x: -w * 0.3, y: 0.07, z: w * 0.3 });
  b.cone(0.14, 0.1, 6, '#2a2622', { x: -w * 0.12, y: 0.05, z: w * 0.4 });
  incaBox(b, 0.3, 0.12, 0.24, c.ashlar, { x: -w * 0.22, y: 0.06, z: -w * 0.16, tex: 'stone' });
  for (let i = 0; i < 2; i++)
    incaBox(b, 0.1, 0.03, 0.06, '#b8703c', {
      x: -w * 0.22 + (i - 0.5) * 0.13,
      y: 0.135,
      z: -w * 0.16,
    });
  b.group.name = 'inca_metal_workshop';
}

/** The stone yard: blocks hauled from the quarry on rollers and dressed with hammerstones. */
function buildIncaStoneYard(b: Builder, w: number): void {
  const c = incaColors(b);
  const rough = mixHex(c.ashlar, '#8a8070', 0.4);
  incaYardWall(b, 0, -w * 0.5, w * 1.04, 'x', w * 0.22, true);
  incaYardWall(b, -w * 0.52, -w * 0.12, w * 0.76, 'z', w * 0.22, true);
  incaMasma(b, -w * 0.2, -w * 0.3, w * 0.5, w * 0.3, w * 0.4);
  // A block on its rollers, half way up an earth ramp.
  incaBox(b, w * 0.5, 0.05, w * 0.34, mixHex(c.wall, '#7a6248', 0.5), {
    x: w * 0.22,
    y: 0.04,
    z: w * 0.22,
    rz: 0.05,
  });
  for (let i = 0; i < 3; i++)
    b.cyl(0.04, 0.04, w * 0.32, 6, c.wood, {
      x: w * 0.08 + i * w * 0.13,
      y: 0.1,
      z: w * 0.22,
      rx: Math.PI / 2,
    });
  incaBox(b, w * 0.3, w * 0.2, w * 0.22, c.ashlar, {
    x: w * 0.22,
    y: 0.14 + w * 0.1,
    z: w * 0.22,
    ry: 0.08,
    tex: 'cutstone',
  });
  // Dressed blocks stacked, rough ones waiting, and the chips.
  incaBox(b, w * 0.2, w * 0.13, w * 0.16, c.ashlar, { x: w * 0.3, y: w * 0.065, z: -w * 0.24, tex: 'cutstone' });
  incaBox(b, w * 0.2, w * 0.13, w * 0.16, c.ashlar, {
    x: w * 0.34,
    y: w * 0.195,
    z: -w * 0.24,
    ry: 0.1,
    tex: 'cutstone',
  });
  incaBox(b, w * 0.18, w * 0.14, w * 0.2, rough, { x: -w * 0.3, y: w * 0.07, z: w * 0.3, ry: 0.5 });
  incaBox(b, w * 0.13, w * 0.1, w * 0.12, rough, {
    x: -w * 0.12,
    y: w * 0.05,
    z: w * 0.42,
    ry: -0.3,
  });
  b.cone(0.13, 0.07, 6, rough, { x: -w * 0.08, y: 0.035, z: w * 0.14 });
  b.group.name = 'inca_stone_yard';
}

/** A rack of maces, with round shields leaning on it. */
function incaArmsRack(b: Builder, x: number, z: number, len: number): void {
  const c = incaColors(b);
  for (const s of [-1, 1]) b.cyl(0.03, 0.04, 0.6, 6, c.wood, { x: x + (s * len) / 2, y: 0.3, z });
  b.cyl(0.025, 0.025, len + 0.1, 6, c.wood, { x, y: 0.56, z, rz: Math.PI / 2 });
  const count = Math.max(3, Math.round(len / 0.2));
  for (let i = 0; i < count; i++) {
    const px = x - len / 2 + ((i + 0.5) * len) / count;
    b.cyl(0.018, 0.018, 0.68, 5, c.wood, { x: px, y: 0.32, z: z + 0.1, rx: -0.3 });
    b.cyl(0.06, 0.06, 0.045, 6, i % 2 ? c.ashlar : '#b8703c', { x: px, y: 0.64, z });
  }
}

/** The kallanka: one long hall with many doorways onto the parade ground, where troops on the march lodged. */
function buildIncaKallanka(b: Builder, w: number): void {
  const c = incaColors(b);
  incaBox(b, w * 1.2, w * 0.07, w * 1.04, mixHex(c.wall, c.ashlar, 0.6), { y: w * 0.035, tex: 'stone' });
  const g = b.group.children.length;
  incaHall(b, {
    x: 0,
    z: -w * 0.2,
    len: w * 1.1,
    dep: w * 0.46,
    wallH: w * 0.39,
    along: 'x',
    doors: 4,
    side: 1,
    niches: true,
  });
  for (const part of b.group.children.slice(g)) part.position.y += w * 0.07;
  incaArmsRack(b, -w * 0.3, w * 0.34, w * 0.36);
  for (let i = 0; i < 3; i++) {
    incaBox(b, 0.26, 0.3, 0.04, i === 1 ? b.civSecondary : b.civPrimary, {
      x: w * 0.14 + i * 0.3,
      y: w * 0.07 + 0.17,
      z: w * 0.1,
      rx: -0.2,
    });
  }
  incaStandard(b, w * 0.52, w * 0.4, w * 0.62);
  b.group.name = 'inca_kallanka';
}

/** The house of arms: two narrow state stores side by side, the spears and shields counted out in front. */
function buildIncaArmsStore(b: Builder, w: number): void {
  const c = incaColors(b);
  incaHall(b, { x: 0, z: -w * 0.32, len: w * 1.04, dep: w * 0.3, wallH: w * 0.35, along: 'x', doors: 2, side: 1 });
  incaHall(b, { x: 0, z: w * 0.06, len: w * 1.04, dep: w * 0.3, wallH: w * 0.35, along: 'x', doors: 2, side: 1 });
  incaYardWall(b, -w * 0.54, w * 0.14, w * 0.74, 'z', w * 0.2);
  incaYardWall(b, w * 0.54, w * 0.14, w * 0.74, 'z', w * 0.2);
  // Spears bundled upright, shields stacked.
  for (const x of [-w * 0.3, -w * 0.2]) {
    for (let i = 0; i < 3; i++)
      b.cyl(0.015, 0.015, 0.95, 5, c.wood, { x: x + i * 0.03, y: 0.47, z: w * 0.4, rz: (i - 1) * 0.08 });
  }
  for (let i = 0; i < 4; i++)
    incaBox(b, 0.26, 0.035, 0.3, i % 2 ? b.civSecondary : b.civPrimary, {
      x: w * 0.24,
      y: 0.03 + i * 0.04,
      z: w * 0.4,
      ry: i * 0.12,
    });
  incaArmsRack(b, 0, w * 0.42, w * 0.2);
  b.group.name = 'inca_arms_store';
}

/** The house of learning: a hall of fitted stone on a platform, double-jamb doorway and a row of niches. */
function buildIncaFineHall(b: Builder, w: number): void {
  const c = incaColors(b);
  incaBox(b, w * 1.16, w * 0.09, w * 0.96, c.ashlar, { y: w * 0.045, tex: 'cutstone' });
  incaBox(b, w * 1.04, w * 0.09, w * 0.76, c.ashlar, { y: w * 0.135, z: -w * 0.06, tex: 'cutstone' });
  const g = b.group.children.length;
  incaHall(b, {
    x: 0,
    z: -w * 0.12,
    len: w * 0.94,
    dep: w * 0.5,
    wallH: w * 0.46,
    along: 'x',
    doors: 1,
    side: 1,
    fine: true,
    rank: true,
    niches: true,
  });
  for (const part of b.group.children.slice(g)) part.position.y += w * 0.18;
  for (let i = 0; i < 3; i++)
    incaBox(b, w * 0.34, w * 0.06, w * 0.09, c.ashlar, {
      y: w * 0.03 + i * w * 0.06,
      z: w * 0.44 - i * w * 0.08,
      tex: 'cutstone',
    });
  // The quipus: knotted cords hung on a frame by the door.
  incaBox(b, w * 0.2, 0.03, 0.03, c.wood, { x: w * 0.34, y: w * 0.18 + 0.56, z: w * 0.2 });
  for (let i = 0; i < 5; i++)
    incaBox(b, 0.02, 0.26 + (i % 2) * 0.08, 0.02, i % 2 ? b.civPrimary : '#e6dcc0', {
      x: w * 0.34 + (i - 2) * 0.1,
      y: w * 0.18 + 0.42 - (i % 2) * 0.04,
      z: w * 0.2,
    });
  b.group.name = 'inca_fine_hall';
}

/** The seat: a royal kancha. Great hall at the back, two halls on the flanks, a walled court and a double-jamb gate. */
function buildIncaCourt(b: Builder, w: number): void {
  const c = incaColors(b);
  incaBox(b, w * 1.2, w * 0.06, w * 1.16, mixHex(c.wall, c.ashlar, 0.7), { y: w * 0.03, tex: 'stone' });
  const g = b.group.children.length;
  incaHall(b, {
    x: 0,
    z: -w * 0.36,
    len: w * 0.98,
    dep: w * 0.34,
    wallH: w * 0.35,
    along: 'x',
    doors: 3,
    side: 1,
    fine: true,
    rank: true,
    niches: true,
  });
  incaHall(b, {
    x: -w * 0.4,
    z: w * 0.12,
    len: w * 0.5,
    dep: w * 0.26,
    wallH: w * 0.28,
    along: 'z',
    doors: 2,
    side: 1,
    fine: true,
  });
  incaHall(b, {
    x: w * 0.4,
    z: w * 0.12,
    len: w * 0.5,
    dep: w * 0.26,
    wallH: w * 0.28,
    along: 'z',
    doors: 2,
    side: -1,
    fine: true,
  });
  // The court wall and its gate.
  incaYardWall(b, -w * 0.36, w * 0.54, w * 0.44, 'x', w * 0.22, true);
  incaYardWall(b, w * 0.36, w * 0.54, w * 0.44, 'x', w * 0.22, true);
  incaOpening(b, { x: 0, y: 0, z: w * 0.56, w: w * 0.13, h: w * 0.2, normal: 'z', double: true });
  // The stone seat in the middle of the court.
  incaBox(b, w * 0.16, w * 0.05, w * 0.16, c.ashlar, { y: w * 0.025, z: w * 0.14, tex: 'cutstone' });
  incaBox(b, w * 0.1, w * 0.05, w * 0.1, c.ashlar, { y: w * 0.075, z: w * 0.14, tex: 'cutstone' });
  for (const part of b.group.children.slice(g)) part.position.y += w * 0.06;
  incaStandard(b, -w * 0.12, w * 0.5, w * 0.5);
  b.group.name = 'inca_court';
}

/** The pucará: a hilltop strongpoint. Two rings of fitted wall, a hall and a round tower inside. */
function buildIncaPucara(b: Builder, w: number): void {
  const c = incaColors(b);
  const fill = mixHex(c.wall, '#7a6a50', 0.5);
  b.cyl(w * 0.6, w * 0.66, w * 0.24, 10, c.ashlar, { y: w * 0.12, tex: 'cutstone' });
  b.cyl(w * 0.56, w * 0.56, w * 0.02, 10, fill, { y: w * 0.245 });
  b.cyl(w * 0.42, w * 0.47, w * 0.22, 10, c.ashlar, { y: w * 0.35, tex: 'cutstone' });
  b.cyl(w * 0.39, w * 0.39, w * 0.02, 10, fill, { y: w * 0.465 });
  // The way up: a stair through a trapezoidal gate in each ring.
  for (let i = 0; i < 4; i++)
    incaBox(b, w * 0.16, w * 0.06, w * 0.08, c.ashlar, {
      y: w * 0.03 + i * w * 0.06,
      z: w * 0.7 - i * w * 0.06,
      tex: 'cutstone',
    });
  incaOpening(b, { x: 0, y: w * 0.02, z: w * 0.645, w: w * 0.1, h: w * 0.19, normal: 'z' });
  incaOpening(b, { x: 0, y: w * 0.25, z: w * 0.455, w: w * 0.09, h: w * 0.17, normal: 'z' });
  const g = b.group.children.length;
  incaHall(b, {
    x: -w * 0.1,
    z: -w * 0.06,
    len: w * 0.44,
    dep: w * 0.24,
    wallH: w * 0.23,
    along: 'x',
    doors: 1,
    side: 1,
    fine: true,
  });
  // The round tower: three storeys of fitted stone under a cone of thatch.
  b.cyl(w * 0.11, w * 0.135, w * 0.44, 12, c.ashlar, { x: w * 0.2, y: w * 0.22, z: w * 0.02, tex: 'cutstone' });
  incaOpening(b, {
    x: w * 0.2,
    y: w * 0.24,
    z: w * 0.02 + w * 0.118,
    w: w * 0.05,
    h: w * 0.09,
    normal: 'z',
    lintel: false,
  });
  b.cyl(0.04, w * 0.18, w * 0.2, 12, c.thatch, { x: w * 0.2, y: w * 0.54, z: w * 0.02, tex: 'thatch', texScale: 2 });
  for (const part of b.group.children.slice(g)) part.position.y += w * 0.47;
  incaStandard(b, -w * 0.3, w * 0.16, w * 0.47 + w * 0.36);
  b.group.name = 'inca_pucara';
}

/** The watchtower: a round tower of fitted stone, battered, with trapezoidal windows and a thatch cone. */
function buildIncaTower(b: Builder): void {
  const c = incaColors(b);
  b.cyl(1.22, 1.36, 0.5, 12, c.ashlar, { y: 0.25, tex: 'cutstone' });
  b.cyl(0.98, 1.2, 2.5, 12, c.ashlar, { y: 1.75, tex: 'cutstone' });
  incaOpening(b, { x: 0, y: 0.5, z: 1.17, w: 0.42, h: 0.85, normal: 'z' });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const r = 1.03;
    const g = b.group.children.length;
    incaOpening(b, { x: 0, y: 2.1, z: r, w: 0.28, h: 0.42, normal: 'z', lintel: false });
    for (const part of b.group.children.slice(g)) {
      part.position.set(Math.sin(a) * r, part.position.y, Math.cos(a) * r);
      part.rotation.y = a;
    }
  }
  b.cyl(0.08, 1.42, 1.15, 12, c.thatch, { y: 3.55, tex: 'thatch', texScale: 2 });
  b.cyl(0.1, 0.13, 0.2, 8, mixHex(c.thatch, '#5e4a26', 0.5), { y: 4.15 });
  b.group.name = 'inca_tower';
}

/** A wall of fitted stone: three battered courses, no crenels. */
function buildIncaWall(b: Builder): void {
  const c = incaColors(b);
  incaBox(b, 2.3, 0.7, 1.04, mixHex(c.ashlar, '#6e665a', 0.22), { y: 0.35, tex: 'cutstone' });
  incaBox(b, 2.25, 0.65, 0.92, c.ashlar, { y: 1.0, tex: 'cutstone' });
  incaBox(b, 2.2, 0.5, 0.8, mixHex(c.ashlar, '#cfc6b4', 0.2), { y: 1.55, tex: 'cutstone' });
  b.group.name = 'inca_wall';
}

/** A gateway: leaning jambs that narrow to a monolithic lintel, closed with lashed poles, not a hinged leaf. */
function buildIncaGate(b: Builder): void {
  const c = incaColors(b);
  for (const s of [-1, 1]) {
    incaBox(b, 0.62, 2.3, 1.02, c.ashlar, { x: s * 0.86, y: 1.15, rz: s * 0.07, tex: 'cutstone' });
    incaBox(b, 0.5, 0.6, 1.08, mixHex(c.ashlar, '#6e665a', 0.22), { x: s * 1.0, y: 0.3, tex: 'cutstone' });
  }
  incaBox(b, 2.3, 0.42, 1.1, mixHex(c.ashlar, '#cfc6b4', 0.15), { y: 2.42, tex: 'cutstone' });
  // The closure: a screen of poles lashed to two crossbars, set back in the passage.
  for (let i = 0; i < 8; i++) b.cyl(0.035, 0.04, 1.9, 5, c.wood, { x: (i - 3.5) * 0.14, y: 0.95 });
  for (const y of [0.55, 1.5])
    b.cyl(0.03, 0.03, 1.2, 5, mixHex(c.wood, '#3c2c1c', 0.4), { y, z: 0.05, rz: Math.PI / 2 });
  b.group.name = 'inca_gate';
}

/** The Inca's own buildings, by building role. Returns false for a role it does not model. */
function buildIncaStructure(b: Builder, type: string): boolean {
  if (b.civId !== CivId.INCA || !b.isAndean) return false;
  const is = (role: string): boolean => type === role || type.startsWith(role + '_');
  if (is('center')) buildIncaCourt(b, 3.4);
  else if (is('house')) buildIncaHouse(b, 1.9);
  else if (is('mill')) buildIncaStore(b, 2.0);
  else if (is('sawmill')) buildIncaWoodStore(b, 2.0);
  else if (is('smelter')) buildIncaMetalWorkshop(b, 2.1);
  else if (is('refinery')) buildIncaStoneYard(b, 2.2);
  else if (is('barracks')) buildIncaKallanka(b, 2.7);
  else if (is('arsenal')) buildIncaArmsStore(b, 2.6);
  else if (is('institute')) buildIncaFineHall(b, 2.7);
  else if (is('fortress')) buildIncaPucara(b, 3.4);
  else if (is('tower')) buildIncaTower(b);
  else if (is('wall')) buildIncaWall(b);
  else if (is('gate')) buildIncaGate(b);
  else return false;
  return true;
}

function buildCivDomestic(b: Builder, type: string): boolean {
  if (!b.isAndean) return false;
  const role = type.startsWith('center_')
    ? 'center'
    : type.startsWith('house_')
      ? 'house'
      : type.startsWith('mill_')
        ? 'mill'
        : type.startsWith('sawmill_')
          ? 'sawmill'
          : type.startsWith('smelter_')
            ? 'smelter'
            : type === 'refinery'
              ? 'refinery'
              : type.startsWith('market_')
                ? 'market'
                : type.startsWith('arsenal_')
                  ? 'arsenal'
                  : type.startsWith('barracks_')
                    ? 'barracks'
                    : type === 'institute_chavin' || type === 'institute_wari'
                      ? 'institute'
                      : null;
  if (!role) return false;
  switch (b.civId) {
    case CivId.CARAL:
      if (type === 'house_caral_quincha') buildCaralQuinchaHouse(b, 1.8);
      else if (type === 'house_caral_painted') buildCaralPaintedHouses(b, 1.8);
      else if (type === 'house_caral_platform') buildCaralPlatformHouses(b, 1.8);
      else if (role === 'sawmill') buildCaralTextileYard(b, 1.9);
      else if (role === 'smelter') buildCaralBeadWorkshop(b, 1.9);
      else return false;
      return true;
    case CivId.CHAVIN:
      if (role === 'center') buildChavinCenter(b, 3.6);
      else if (type === 'house_chavin_cane') buildChavinCaneHouse(b, 1.8);
      else if (type === 'house_chavin_patio') buildChavinPatioGroup(b, 1.8);
      else if (role === 'house') buildChavinHouse(b, 1.8);
      else if (role === 'sawmill') buildChavinPottery(b, 1.9);
      else if (role === 'smelter') buildChavinBoneWorkshop(b, 1.9);
      else if (role === 'institute') buildChavinCorral(b, 2.2);
      else if (role === 'mill') buildChavinDepot(b, 1.9);
      else if (role === 'market') buildChavinExchange(b, 2.7);
      else return false;
      return true;
    case CivId.MOCHE:
      if (role === 'center') buildMocheCenter(b, 3.6);
      else if (type === 'house_moche_quincha') buildMocheQuincha(b, 1.8);
      else if (type === 'house_moche_empty') buildMocheEmptyHouse(b, 1.8);
      else if (type === 'house_moche_fine') buildMocheFineHouse(b, 1.8);
      else if (role === 'house') buildMocheHouse(b, 1.8);
      else if (role === 'mill') buildMocheDepot(b, 1.9);
      else if (role === 'sawmill') buildMocheWorkshop(b, 1.9, 'textile');
      else if (role === 'smelter') buildMocheWorkshop(b, 1.9, 'ceramics');
      else if (role === 'arsenal') buildMocheWorkshop(b, 1.9, 'metal');
      else if (role === 'barracks') buildMocheWarriorHouse(b, 2.4);
      else return false;
      return true;
    case CivId.WARI: {
      const own: Record<string, () => void> = {
        house_wari_room: () => buildWariRoomHouse(b, 1.9),
        house_wari_yard: () => buildWariYardHouse(b, 1.9),
        institute_wari: () => buildWariPottery(b, 2.2),
        sawmill_wari: () => buildWariWeavers(b, 2.1),
        smelter_wari: () => buildWariBrewery(b, 2.2),
      };
      if (own[type]) {
        own[type]();
        return true;
      }
      const plan: Record<string, [number, WariPatioUse]> = {
        center: [3.4, 'admin'],
        market: [2.7, 'admin'],
        house: [1.9, 'house'],
        mill: [2.0, 'depot'],
        sawmill: [2.0, 'wood'],
        refinery: [2.2, 'stone'],
        smelter: [2.1, 'metal'],
      };
      const entry = plan[role];
      if (!entry) return false;
      const [size, use] = entry;
      buildWariPatioGroup(b, size, use);
      return true;
    }
    case CivId.INCA_KILLKE:
    case CivId.AYLLUS:
      if (role === 'house') buildKillkeHouse(b, 1.9);
      else if (role === 'mill') buildKillkeStore(b, 2.0);
      else if (role === 'barracks') buildKillkeWarriorHouse(b, 2.7);
      else if (role === 'arsenal') buildKillkeArmoury(b, 2.6);
      else return false;
      return true;
    default:
      return false;
  }
}

function buildCaralPlaza(
  b: Builder,
  spec: { x: number; y: number; z: number; yaw: number; width: number; depth: number },
): void {
  const { stone, plaster } = caralColors(b);
  const f = caralFrame(spec.x, spec.y, spec.z, spec.yaw);
  const floor = mixHex(plaster, '#cbb896', 0.45);
  caralBox(b, f, spec.width, 0.05, spec.depth, floor, 0, 0.025, 0, undefined);
  // A narrow stone kerb reads the plaza as a prepared public space.
  caralBox(b, f, spec.width, 0.06, 0.16, stone, 0, 0.03, -spec.depth / 2 + 0.08, 'stone');
  caralBox(b, f, spec.width, 0.06, 0.16, stone, 0, 0.03, spec.depth / 2 - 0.08, 'stone');
}

function buildCaralPath(
  b: Builder,
  spec: { x: number; y: number; z: number; yaw: number; width: number; depth: number },
): void {
  const { earth } = caralColors(b);
  const f = caralFrame(spec.x, spec.y, spec.z, spec.yaw);
  caralBox(b, f, spec.width, 0.04, spec.depth, mixHex(earth, '#b09470', 0.4), 0, 0.02, 0, 'dirt');
}

/** Dry stone causeway over the Supe: a flat, walkable crossing (visual only). */
function buildCaralFord(
  b: Builder,
  spec: { x: number; y: number; z: number; yaw: number; width: number; depth: number },
): void {
  const { stone } = caralColors(b);
  const f = caralFrame(spec.x, spec.y, spec.z, spec.yaw);
  const deck = mixHex(stone, '#e0d4bc', 0.35);
  caralBox(b, f, spec.width, 0.08, spec.depth, deck, 0, 0.04, 0, undefined);
  for (let i = -2; i <= 2; i++) {
    caralBox(
      b,
      f,
      spec.width * 0.92,
      0.02,
      0.12,
      mixHex(stone, '#8a7f6e', 0.45),
      0,
      0.09,
      (i * spec.depth) / 5,
      undefined,
    );
  }
  for (const sx of [-1, 1]) {
    caralBox(
      b,
      f,
      0.26,
      0.22,
      spec.depth,
      mixHex(stone, '#8a7f6e', 0.5),
      sx * (spec.width / 2 - 0.13),
      0.11,
      0,
      undefined,
    );
  }
}

function buildCaralMonolith(b: Builder, spec: { x: number; y: number; z: number; yaw: number; width: number }): void {
  const { stone, dark } = caralColors(b);
  const f = caralFrame(spec.x, spec.y, spec.z, spec.yaw);
  const height = spec.width * 5.5;
  caralBox(b, f, spec.width * 1.8, 0.12, spec.width * 1.8, stone, 0, 0.06, 0, 'stone');
  caralBox(b, f, spec.width, height, spec.width * 0.9, stone, 0, 0.12 + height / 2, 0, 'stone');
  caralBox(b, f, spec.width * 0.7, 0.08, spec.width * 0.7, dark, 0, 0.12 + height + 0.04, 0, 'stone');
}

/**
 * Build the whole source-backed Caral scene (Caral Alto + Caral Bajo) as a
 * single merged model. The Great Pyramid is the map landmark and is built by
 * `buildLandmarkModel`; this model adds the other five pyramids, the plazas,
 * the residential compounds and the lower-half temples.
 */
export function buildCaralCityModel(
  ctx: BuildContext,
  plan: CaralCityPlan,
  heightAt: (x: number, z: number) => number,
): THREE.Group {
  const b = new Builder(ctx);
  for (const p of plan.placements) {
    const y = heightAt(p.x, p.z);
    const frame = { x: p.x, y, z: p.z, yaw: p.yaw };
    if (p.kind === 'pyramid' || p.kind === 'temple') {
      buildCaralPyramid(b, {
        ...frame,
        width: p.width,
        depth: p.depth,
        tiers: p.tiers ?? 3,
        stairWidth: p.stairWidth ?? 1.7,
        roundAltar: p.name === 'round_altar',
      });
    } else if (p.kind === 'sunken_plaza') {
      buildCaralSunkenPlaza(b, caralFrame(p.x, y, p.z, p.yaw), 0, p.radius ?? p.width / 2);
    } else if (p.kind === 'plaza') {
      buildCaralPlaza(b, { ...frame, width: p.width, depth: p.depth });
    } else if (p.kind === 'path') {
      buildCaralPath(b, { ...frame, width: p.width, depth: p.depth });
    } else if (p.kind === 'compound') {
      buildCaralCompound(b, {
        ...frame,
        width: p.width,
        depth: p.depth,
        rooms: p.rooms ?? 4,
        elite: !!p.elite,
      });
    } else if (p.kind === 'monolith') {
      buildCaralMonolith(b, { ...frame, width: p.width });
    } else if (p.kind === 'ford') {
      buildCaralFord(b, { ...frame, width: p.width, depth: p.depth });
    }
  }
  bakeVertexAO(b.group);
  mergeStaticParts(b.group);
  b.group.name = 'sacred-city';
  return b.group;
}

/**
 * Caral's map landmark: the documented Great Pyramid (broad, low platform with
 * a wide central staircase, summit atrium and a sunken circular plaza). The
 * city plan positions and rotates it inside the Upper Half.
 */
function buildCaralLandmark(b: Builder): void {
  buildCaralPyramid(b, {
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    width: 15,
    depth: 9,
    tiers: 4,
    stairWidth: 2.2,
    sunkenPlaza: true,
  });
}

/** Moche: a tall stepped adobe huaca with a painted frieze and a ramp. */
function buildMocheLandmark(b: Builder): void {
  const adobe = andeanWall(b);
  const w = 6.5;
  const tiers = 4;
  for (let i = 0; i < tiers; i++) {
    const t = w * (1.26 - i * 0.15);
    b.box(t, 0.62, t, mixHex(adobe, '#ffffff', i * 0.04), { y: 0.31 + i * 0.62, tex: 'brick' });
  }
  const baseY = tiers * 0.62;
  b.box(w * 0.5, 0.72, w * 0.5, adobe, { y: baseY + 0.36, tex: 'brick' });
  huacaFrieze(b, w, baseY * 0.5, true);
  // access ramp
  for (let i = 0; i < 5; i++) {
    b.box(1.0, 0.14, w * 0.5, adobe, { y: 0.07 + i * 0.13, z: w * 0.68 + i * 0.26, tex: 'brick' });
  }
}

/** Inca: a cut-stone ushnu platform with a central seat and a stairway. */
function buildIncaLandmark(b: Builder): void {
  const stone = andeanStone(b);
  const w = 6;
  const baseY = tieredPlatform(b, w, 3, 0.52, stone, andeanTex(b));
  b.box(0.9, 1.4, 0.9, stone, { y: baseY + 0.7, tex: andeanTex(b) });
  b.box(1.3, 0.3, 1.3, mixHex(b.pal.primary, '#c8a040', 0.55), { y: baseY + 1.5, tex: andeanTex(b) });
  for (let i = 0; i < 4; i++) {
    b.box(1.5, 0.15, 0.44, stone, { y: 0.08 + i * 0.15, z: w * 0.52 + i * 0.24, tex: andeanTex(b) });
  }
}

/** Chavín: U-shaped stone temple, sunken circular plaza, tenon heads and the inner Lanzón gallery. */
function buildChavinTemple(b: Builder): void {
  const darkStone = mixHex(b.pal.primary, '#8a8378', 0.78);
  const lightStone = mixHex(b.pal.primary, '#e0d8c8', 0.9);
  const granite = mixHex(b.pal.primary, '#f0ece2', 0.94);
  const shadow = mixHex(b.pal.primary, '#3a342e', 0.6);
  const tex: TexKind = 'stone';
  const w = 7.5;
  const tierH = 0.55;
  const baseY = tieredPlatform(b, w, 3, tierH, darkStone, tex);

  // U-shaped sanctuary: tall rear block plus two forward wings around an open court.
  const rearZ = -w * 0.34;
  const wingZ = w * 0.08;
  b.box(w * 0.92, 2.3, w * 0.3, darkStone, { y: baseY + 1.15, z: rearZ, tex });
  for (const sx of [-1, 1]) {
    b.box(w * 0.22, 1.7, w * 0.74, darkStone, { x: sx * w * 0.35, y: baseY + 0.85, z: wingZ, tex });
  }

  // Central stair from the plaza to the court.
  const steps = 7;
  for (let i = 0; i < steps; i++) {
    const t = (i + 1) / steps;
    b.box(w * 0.26, tierH * 0.82, w * 0.2, lightStone, {
      y: ((i + 0.5) * baseY) / steps,
      z: w * 0.5 - t * w * 0.22,
      tex,
    });
  }

  // The Lanzón is an interior monolith in the Galería del Lanzón. The model
  // only hints at it through the deep doorway and lintel; it is not an outdoor
  // replica. The carving, proportions and exact visibility are abstractions.
  const doorW = w * 0.2;
  const doorH = 1.7;
  b.box(doorW, doorH, 0.12, shadow, { y: baseY + doorH / 2 + 0.1, z: rearZ + w * 0.151, tex });
  b.box(doorW * 1.3, 0.16, 0.22, granite, { y: baseY + doorH + 0.18, z: rearZ + w * 0.151, tex });
  b.box(doorW * 0.62, 1.5, 0.16, shadow, { y: baseY + 0.8, z: rearZ + w * 0.18, tex });
  for (const sx of [-1, 1]) {
    b.box(0.07, 0.07, 0.03, granite, { x: sx * 0.1, y: baseY + 1.25, z: rearZ + w * 0.19 });
  }
  b.box(0.2, 0.05, 0.03, granite, { y: baseY + 1.05, z: rearZ + w * 0.19 });

  // Cabezas clavas (tenon heads) protruding from the facade and the wings.
  for (const y of [baseY + 0.65, baseY + 1.45]) {
    for (let i = -3; i <= 3; i++) {
      if (Math.abs(i) <= 1) continue;
      b.box(0.55, 0.55, 0.85, granite, { x: i * w * 0.13, y, z: rearZ + w * 0.15 + 0.45, tex });
    }
  }
  for (const sx of [-1, 1]) {
    for (const zz of [wingZ - w * 0.16, wingZ + w * 0.16]) {
      b.box(0.62, 0.62, 0.58, granite, { x: sx * (w * 0.35 + 0.34), y: baseY + 1.0, z: zz, tex });
    }
  }

  // Sunken circular plaza with upright stones and a stone drainage channel.
  const plazaZ = w * 1.08;
  ringPlaza(b, 0, w * 0.52, lightStone, mixHex(darkStone, '#2a2622', 0.55), 12, plazaZ);
  b.box(w * 0.06, 0.03, w * 0.95, shadow, { y: 0.355, z: plazaZ, tex });
  b.box(w * 0.95, 0.03, w * 0.06, shadow, { y: 0.355, z: plazaZ, tex });

  // Two larger heads flank the stair at ground level.
  for (const sx of [-1, 1]) {
    b.box(0.5, 0.5, 0.7, lightStone, { x: sx * w * 0.28, y: 0.5, z: w * 0.55, tex });
  }
}

/** Wari: a walled urban compound with a gated front and a central platform. */
function buildWariCompound(b: Builder): void {
  const wall = andeanWall(b);
  const stone = andeanStone(b);
  const w = 8;
  const h = 1.1;
  enclosure(b, w, h, 0.4, wall, andeanTex(b));
  b.box(0.5, h * 1.25, 0.5, stone, { x: -0.9, y: h * 0.62, z: w / 2, tex: andeanTex(b) });
  b.box(0.5, h * 1.25, 0.5, stone, { x: 0.9, y: h * 0.62, z: w / 2, tex: andeanTex(b) });
  b.box(1.6, 0.5, w * 0.4, stone, { y: h + 0.25, z: 0, tex: andeanTex(b) });
  b.box(w * 0.28, 0.8, w * 0.28, wall, { y: h + 0.9, tex: andeanTex(b) });
}

/** Tiahuanaco: a megalithic platform with a monolith doorway and a sunken patio. */
function buildTiahuanacoComplex(b: Builder): void {
  const stone = mixHex(b.pal.primary, '#c2baae', 0.82);
  const w = 7;
  const baseY = tieredPlatform(b, w, 3, 0.6, stone, andeanTex(b));
  b.box(0.5, 1.6, 0.4, stone, { x: -0.6, y: baseY + 0.8, tex: andeanTex(b) });
  b.box(0.5, 1.6, 0.4, stone, { x: 0.6, y: baseY + 0.8, tex: andeanTex(b) });
  b.box(1.8, 0.4, 0.5, stone, { y: baseY + 1.8, tex: andeanTex(b) });
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const) {
    b.box(w * 0.24, w * 0.4, w * 0.24, stone, { x: sx * w * 0.5, y: baseY * 0.4, z: sz * w * 0.5, tex: andeanTex(b) });
  }
  ringPlaza(b, w * 1.5, w * 0.62, stone, mixHex(b.pal.primary, '#8a8478', 0.6), 0);
}

/** Chimú: a large adobe walled enclosure with a painted frieze and inner platform. */
function buildChimuCompound(b: Builder): void {
  const adobe = andeanWall(b);
  const w = 8.5;
  const h = 1.6;
  enclosure(b, w, h, 0.5, adobe, andeanTex(b));
  b.box(w * 0.9, 0.3, 0.1, b.civAccent, { y: h * 0.72, z: w / 2 + 0.05 });
  for (let i = 0; i < 3; i++) {
    const t = w * (0.5 - i * 0.1);
    b.box(t, 0.4, t, adobe, { y: 0.2 + i * 0.4, tex: 'brick' });
  }
  adobeRamp(b, w);
}

/** Colonial: a church with a tile roof, an arched door and a bell tower. */
function buildColonialChurch(b: Builder): void {
  const wall = mixHex(b.pal.brick, '#ffffff', 0.5);
  const roof = mixHex(b.pal.roof, '#ffffff', 0.5);
  const tex = facadeTex(b, 'brick');
  const w = 5;
  b.box(w * 0.8, w * 0.7, w * 1.5, wall, { y: w * 0.35, tex });
  b.box(w * 0.9, w * 0.14, w * 0.85, roof, { y: w * 0.78, z: w * 0.42, rx: 0.6, tex: 'roof' });
  b.box(w * 0.9, w * 0.14, w * 0.85, roof, { y: w * 0.78, z: -w * 0.42, rx: -0.6, tex: 'roof' });
  b.box(w * 0.36, w * 1.4, w * 0.36, wall, { x: -w * 0.5, y: w * 0.7, z: -w * 0.6, tex });
  b.box(w * 0.42, 0.16, w * 0.42, roof, { x: -w * 0.5, y: w * 1.45, z: -w * 0.6, tex: 'roof' });
  b.box(0.06, 0.4, 0.06, '#c8a040', { x: -w * 0.5, y: w * 1.7, z: -w * 0.6 });
  b.box(0.06, 0.06, 0.4, '#c8a040', { x: -w * 0.5, y: w * 1.62, z: -w * 0.6 });
  b.cyl(w * 0.18, w * 0.18, 0.12, 14, mixHex(b.pal.primary, '#2a2318', 0.5), {
    x: 0,
    y: w * 0.45,
    z: w * 0.75,
    rx: Math.PI / 2,
  });
}

/** Republican: a port fort with battlements, a corner bastion and a flag. */
function buildRepublicanFort(b: Builder): void {
  // the republican landmark always resolves the republican (concrete) look
  const { wall, tex } = concreteWall(b);
  const w = 7;
  const h = 1.6;
  enclosure(b, w, h, 0.6, wall, tex);
  for (let i = -2; i <= 2; i++) {
    b.box(0.32, 0.34, 0.32, wall, { x: i * w * 0.18, y: h + 0.17, z: w / 2, tex });
    b.box(0.32, 0.34, 0.32, wall, { x: i * w * 0.18, y: h + 0.17, z: -w / 2, tex });
  }
  b.cyl(w * 0.16, w * 0.2, 1.9, 12, wall, { x: w / 2, y: 0.95, z: w / 2, tex });
  b.cyl(0.04, 0.04, 1.4, 6, b.pal.darkWood, { y: w * 0.5, x: -w / 2, z: -w / 2 });
  b.box(0.6, 0.3, 0.05, b.civPrimary, { y: w * 0.5 + 0.5, x: -w / 2 + 0.3, z: -w / 2 });
}

/** Cupisnique: an early north-coast adobe huaca with modelled friezes. */
function buildCupisniqueHuaca(b: Builder): void {
  const adobe = andeanWall(b);
  const w = 6;
  const baseY = tieredPlatform(b, w, 3, 0.55, adobe, andeanTex(b));
  b.box(w * 0.5, 0.7, w * 0.5, adobe, { y: baseY + 0.35, tex: 'brick' });
  huacaFrieze(b, w, baseY * 0.5, true);
}

/** Paracas: a low funerary enclosure with wrapped bundles. */
function buildParacasNecropolis(b: Builder): void {
  const stone = mixHex(b.pal.primary, '#b8a888', 0.7);
  const w = 6;
  enclosure(b, w, 0.8, 0.35, stone, andeanTex(b));
  const n = 5;
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.7;
    b.cyl(0.28, 0.34, 1.0, 10, i % 2 ? b.civSecondary : b.civAccent, { x, y: 0.9, tex: 'cloth' });
    b.sphere(0.3, stone, { x, y: 1.45 });
  }
  ringPlaza(b, w * 1.3, w * 0.5, stone, mixHex(b.pal.primary, '#8a7a5a', 0.5), 0);
}

/** Nazca: a ground geoglyph — a stone-strip spiral beside a straight line. */
function buildNazcaGeoglyph(b: Builder): void {
  const dark = mixHex(b.pal.primary, '#5a4a3a', 0.5);
  for (let i = 0; i < 30; i++) {
    const a = i * 0.55;
    const r = 0.5 + i * 0.18;
    b.box(0.55, 0.12, 0.55, dark, {
      x: Math.cos(a) * r,
      z: Math.sin(a) * r,
      y: 0.06,
      rx: a,
      tex: andeanTex(b),
      flatShading: true,
    });
  }
  for (let i = 0; i < 10; i++) {
    b.box(0.5, 0.12, 5, dark, { x: -8, z: -2.5 + i * 0.55, y: 0.06, tex: andeanTex(b) });
  }
}

/** Chincha: an adobe ceremonial complex (La Centinela). */
function buildChinchaComplex(b: Builder): void {
  const adobe = andeanWall(b);
  const w = 7;
  const baseY = tieredPlatform(b, w, 3, 0.6, adobe, andeanTex(b));
  b.box(w * 0.5, 0.8, w * 0.5, adobe, { y: baseY + 0.4, tex: 'brick' });
  huacaFrieze(b, w, baseY * 0.5, false);
  adobeRamp(b, w);
}

/** Chanca: a hilltop stone fortress (pucará) with corner towers. */
function buildChancaFortress(b: Builder): void {
  const wall = andeanWall(b);
  const stone = andeanStone(b);
  const w = 7;
  enclosure(b, w, 1.4, 0.5, wall, andeanTex(b));
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const) {
    b.cyl(0.5, 0.6, 2.0, 8, stone, { x: (sx * w) / 2, y: 1.0, z: (sz * w) / 2, tex: andeanTex(b) });
  }
  b.box(1.6, 1.8, 0.4, stone, { y: 0.9, z: w / 2, tex: andeanTex(b) });
}

/** Collas/Lupaca: a cluster of funerary towers (chullpas). */
function buildCollasChullpa(b: Builder): void {
  const stone = mixHex(b.pal.primary, '#b4aca0', 0.78);
  const dark = mixHex(b.pal.primary, '#2a2318', 0.5);
  const w = 2.2;
  for (const [x, z] of [
    [-3, 0],
    [0, 0],
    [3, 0],
    [-1.5, 3],
    [1.5, 3],
  ] as const) {
    b.cyl(w * 0.5, w * 0.62, w * 1.7, 8, stone, { x, y: w * 0.85, z, tex: andeanTex(b) });
    b.cyl(w * 0.5, w * 0.5, 0.2, 8, mixHex(b.pal.primary, '#8a8478', 0.6), { x, y: w * 1.7 + 0.1, z });
    b.box(0.5, 0.7, 0.1, dark, { x, y: w * 1.0, z: z + w * 0.6 });
  }
}

/** Huanca: a modest valley settlement centre (Hatun Xauxa-like). */
function buildHuancaCenter(b: Builder): void {
  const wall = andeanWall(b);
  const house = mixHex(b.pal.primary, '#c8a878', 0.7);
  const thatch = mixHex('#c9a94e', b.pal.primary, 0.22);
  const w = 8;
  enclosure(b, w, 0.9, 0.4, wall, andeanTex(b));
  for (const [x, z] of [
    [-2, -1],
    [2, -1],
    [0, 2],
  ] as const) {
    b.box(1.6, 1.0, 1.6, house, { x, y: 0.5, z, tex: 'brick' });
    b.box(1.9, 0.3, 1.9, thatch, { x, y: 1.15, z });
  }
}

/** Patriotas: a campaign encampment with tents and a flag. */
function buildPatriotasCamp(b: Builder): void {
  const w = 6;
  enclosure(b, w, 1.0, 0.4, mixHex(b.pal.primary, '#8a7a5a', 0.6), 'wood');
  for (const [x, z] of [
    [-1.5, -1.5],
    [1.5, -1.5],
    [0, 1.5],
  ] as const) {
    b.cone(1.0, 1.2, 6, '#d8cdb8', { x, y: 0.6, z });
  }
  b.cyl(0.04, 0.04, 1.6, 6, b.pal.darkWood, { y: 2.0, x: -w / 2 });
  b.box(0.7, 0.35, 0.05, b.civPrimary, { y: 2.5, x: -w / 2 + 0.35 });
}

/** Recuay: a walled highland centre with carved stone stelae (Pashash-like). */
function buildRecuayPashash(b: Builder): void {
  const stone = andeanStone(b);
  const wall = andeanWall(b);
  const w = 7;
  enclosure(b, w, 1.0, 0.45, wall, andeanTex(b));
  const baseY = tieredPlatform(b, w * 0.5, 2, 0.6, stone, andeanTex(b));
  for (const [x, z] of [
    [-1.3, -1.3],
    [1.3, -1.3],
    [-1.3, 1.3],
    [1.3, 1.3],
  ] as const) {
    b.box(0.45, 1.4, 0.3, stone, { x, y: 0.7, z, tex: andeanTex(b) });
  }
  b.cyl(0.42, 0.52, 1.8, 10, stone, { y: baseY + 0.9, tex: andeanTex(b) });
  b.sphere(0.3, mixHex(b.civAccent, '#8a7a5a', 0.4), { y: baseY + 1.85 });
}

/** Chile: a naval station (dry dock) with a moored ironclad. */
function buildChileApostadero(b: Builder): void {
  const { wall, tex } = concreteWall(b);
  const hull = mixHex(b.civPrimary, '#3a3a3a', 0.4);
  const steel = mixHex(b.civPrimary, '#20242a', 0.45);
  const w = 7;
  // quay walls of the naval station
  enclosure(b, w, 1.1, 0.55, wall, tex);
  // dry-dock basin
  b.box(w * 0.62, 0.18, w * 0.74, mixHex(b.pal.concrete, '#2a3a4a', 0.5), { y: 0.09, tex });
  // ironclad hull moored in the dock, with a raised bow
  b.box(w * 0.36, 0.7, w * 0.72, hull, { y: 0.53, tex: 'metal' });
  b.box(w * 0.3, 0.45, w * 0.14, hull, { y: 0.5, z: w * 0.4, tex: 'metal' });
  // rotating turret with a gun barrel
  b.cyl(0.72, 0.78, 0.5, 12, steel, { y: 1.05, z: -w * 0.1, tex: 'metal' });
  b.box(0.14, 0.14, 1.5, b.pal.darkMetal, { y: 1.12, z: -w * 0.1 + 0.7 });
  // funnels
  for (const zFrac of [-0.1, 0.35]) {
    b.cyl(0.22, 0.26, 1.1, 8, steel, { y: 1.35, z: w * zFrac, tex: 'metal' });
  }
  // mast with the national flag
  b.cyl(0.04, 0.04, 1.8, 6, b.pal.darkWood, { y: 1.7, x: -w * 0.16, z: -w * 0.28 });
  b.box(0.7, 0.35, 0.05, b.civAccent, { y: 2.35, x: -w * 0.16 + 0.35, z: -w * 0.28 });
}

function buildLandmarkStructure(type: LandmarkId, ctx: BuildContext): THREE.Group {
  const b = new Builder(ctx);
  switch (type) {
    case 'caral_ceremonial':
      buildCaralLandmark(b);
      break;
    case 'chavin_temple':
      buildChavinTemple(b);
      break;
    case 'cupisnique_huaca':
      buildCupisniqueHuaca(b);
      break;
    case 'paracas_necropolis':
      buildParacasNecropolis(b);
      break;
    case 'moche_huaca':
      buildMocheLandmark(b);
      break;
    case 'nazca_geoglyph':
      buildNazcaGeoglyph(b);
      break;
    case 'wari_compound':
      buildWariCompound(b);
      break;
    case 'tiahuanaco_complex':
      buildTiahuanacoComplex(b);
      break;
    case 'chimu_compound':
      buildChimuCompound(b);
      break;
    case 'chincha_complex':
      buildChinchaComplex(b);
      break;
    case 'chanca_fortress':
      buildChancaFortress(b);
      break;
    case 'collas_chullpa':
      buildCollasChullpa(b);
      break;
    case 'huanca_center':
      buildHuancaCenter(b);
      break;
    case 'recuay_pashash':
      buildRecuayPashash(b);
      break;
    case 'inca_killke_center':
    case 'ayllus_village':
      buildHuancaCenter(b);
      break;
    case 'inca_ushnu':
      buildIncaLandmark(b);
      break;
    case 'colonial_church':
      buildColonialChurch(b);
      break;
    case 'patriotas_camp':
      buildPatriotasCamp(b);
      break;
    case 'republican_fort':
      buildRepublicanFort(b);
      break;
    case 'chile_apostadero':
      buildChileApostadero(b);
      break;
    default: {
      const exhaustive: never = type;
      throw new Error(`unknown landmark: ${String(exhaustive)}`);
    }
  }
  return b.finish();
}

// ---------------------------------------------------------------------------

/** Built model templates by signature (geometry is shared; materials are per instance). */
const modelCache = new Map<string, THREE.Group>();
const landmarkCache = new Map<string, THREE.Group>();

/** three's `clone` drops the shader hook, and with it the tone of the old tile. */
function cloneMaterial(source: THREE.Material): THREE.Material {
  const own = source.clone();
  if (own.userData.oldClay) applyArchTone(own as THREE.MeshStandardMaterial, OLD_CLAY.saturation, OLD_CLAY.hue);
  return own;
}

/** Clone a template; the instance owns its materials (geometry stays shared). */
function instantiateTemplate(template: THREE.Group): THREE.Group {
  const inst = template.clone();
  inst.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (Array.isArray(mesh.material)) mesh.material = mesh.material.map(cloneMaterial);
    else if (mesh.material) mesh.material = cloneMaterial(mesh.material);
  });
  return inst;
}

/** Build a parametric model. Returns a clone that owns its materials (geometry is shared). */
export function buildModel(spec: ModelSpec, ctx: BuildContext): THREE.Group {
  // Only the valley field changes with the late period (see buildValleyField) and with natural light, so only
  // it needs more than one cached template.
  const late = spec.type === 'farm' ? `${ctx.caralLate ? '|late' : ''}${isNaturalLook() ? '|heaped' : ''}` : '';
  const key = `${spec.type}|${spec.scale ?? 1}|${spec.barrel ?? ''}|${spec.gender ?? ''}|${ctx.era}|${ctx.civ.id}${late}`;
  let template = modelCache.get(key);
  if (!template) {
    template = buildModelTemplate(spec, ctx);
    modelCache.set(key, template);
  }
  return instantiateTemplate(template);
}

/** Build a landmark model (visual only). Cached by landmark/civ/era like `buildModel`. */
export function buildLandmarkModel(id: LandmarkId, ctx: BuildContext): THREE.Group {
  const key = `${id}|${ctx.era}|${ctx.civ.id}`;
  let template = landmarkCache.get(key);
  if (!template) {
    template = buildLandmarkStructure(id, ctx);
    bakeVertexAO(template);
    mergeStaticParts(template);
    landmarkCache.set(key, template);
  }
  return instantiateTemplate(template);
}

function buildModelTemplate(spec: ModelSpec, ctx: BuildContext): THREE.Group {
  const { type, scale } = spec;
  const gender = spec.gender ?? 'male';
  let g: THREE.Group;
  if (type.startsWith('worker')) g = buildWorker(ctx, gender);
  else if (type.startsWith('soldier')) g = buildInfantry(type, ctx, gender);
  else if (RANGED_MODEL_TYPES.has(type)) g = buildRanged(type, ctx, gender);
  else if (type === 'hussar' || type === 'cavalry') g = buildMounted(type, ctx, gender);
  else if (type === 'motorcycle') g = buildMotorcycle(ctx, gender);
  else if (type === 'recon_drone') g = buildDrone(ctx);
  else if (type.startsWith('tank')) g = buildTank(type, ctx);
  else if (type.startsWith('aa')) g = buildAntiAir(ctx);
  else if (type === 'rocket_launcher') g = buildRocketLauncher(ctx);
  else if (type === 'cannon' || type === 'artillery' || type === 'howitzer') g = buildCannon(type, ctx);
  else if (type === 'mortar') g = buildMortar(ctx);
  else if (type.startsWith('commissar')) g = buildCommisar(ctx, gender);
  else if (type === 'missionary') g = buildMissionary(ctx, gender);
  else g = buildStructure(type, ctx);

  if (scale) g.scale.setScalar(scale);
  bakeVertexAO(g);
  mergeStaticParts(g);
  return g;
}

/** Bake the part colour times AO into vertex colours, memoized by source geometry + colour. */
export function aoGeometry(geo: THREE.BufferGeometry, color: string): THREE.BufferGeometry {
  const key = `${geo.uuid}|${color}`;
  const owned = bakedGeoCache.get(key);
  if (owned) return owned;
  const posAttr = geo.getAttribute('position');
  const clone = geo.clone();
  if (posAttr) {
    const n = posAttr.count;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < n; i++) {
      const y = posAttr.getY(i);
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    const range = Math.max(0.001, maxY - minY);
    const base = new THREE.Color(color);
    const cols = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const t = (posAttr.getY(i) - minY) / range;
      const ao = 0.82 + 0.18 * t;
      cols[i * 3] = base.r * ao;
      cols[i * 3 + 1] = base.g * ao;
      cols[i * 3 + 2] = base.b * ao;
    }
    clone.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  }
  bakedGeoCache.set(key, clone);
  return clone;
}

function bakeVertexAO(root: THREE.Object3D): void {
  root.updateMatrixWorld(true);
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry.getAttribute('position')) return;
    const color = (mesh.userData.color as string | undefined) ?? '#ffffff';
    mesh.geometry = aoGeometry(mesh.geometry, color);
  });
}

/**
 * The material a part merges under: a flat-shaded part counts as its material's smooth twin, and the
 * merge gives its copy faceted normals (non-indexed, one normal per face), so it looks the same and
 * shares a draw call with the smooth parts of the same texture (a Caral house's boxy entry step and
 * its round jar were two draw calls for one dirt texture).
 */
function mergeMaterial(mesh: THREE.Mesh): THREE.Material {
  const material = mesh.material as THREE.MeshStandardMaterial;
  const smooth = material.userData?.smoothOpts as MatOpts | undefined;
  return material.flatShading && smooth ? mat(smooth) : material;
}

/** Merge each container's static parts by material, keeping pivot groups intact. */
function mergeStaticParts(container: THREE.Object3D): void {
  const byMat = new Map<THREE.Material, THREE.Mesh[]>();
  for (const child of container.children) {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || !mesh.visible || Array.isArray(mesh.material)) continue;
    // keep transparent parts separate so their draw order stays per part
    if ((mesh.material as THREE.Material).transparent) continue;
    const key = mergeMaterial(mesh);
    const group = byMat.get(key);
    if (group) group.push(mesh);
    else byMat.set(key, [mesh]);
  }
  for (const [material, meshes] of byMat) {
    if (meshes.length < 2) continue;
    const geos: THREE.BufferGeometry[] = [];
    for (const mesh of meshes) {
      mesh.updateMatrix();
      let geo = mesh.geometry.clone();
      if (geo.index) {
        const flat = geo.toNonIndexed();
        geo.dispose();
        geo = flat;
      }
      if (mesh.material !== material) geo.computeVertexNormals(); // faceted copy of a flat-shaded part
      ensureMergeAttrs(geo);
      geo.applyMatrix4(mesh.matrix);
      geos.push(geo);
    }
    const merged = mergeGeometries(geos, false);
    for (const geo of geos) geo.dispose();
    if (!merged) continue;
    const out = new THREE.Mesh(merged, material);
    out.castShadow = meshes[0].castShadow;
    out.receiveShadow = meshes[0].receiveShadow;
    out.name = 'part';
    out.userData.merged = true;
    for (const mesh of meshes) mesh.removeFromParent();
    container.add(out);
  }
  for (const child of [...container.children]) {
    if ((child as THREE.Group).isGroup) mergeStaticParts(child);
  }
}

/** Give a geometry the attributes the merge needs (position/normal/uv/color). */
function ensureMergeAttrs(geo: THREE.BufferGeometry): void {
  const count = geo.getAttribute('position')?.count ?? 0;
  if (!geo.getAttribute('normal')) geo.computeVertexNormals();
  if (!geo.getAttribute('uv')) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  if (!geo.getAttribute('color'))
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3).fill(1), 3));
}

/**
 * Free a model instance's materials (each instance owns clones). Geometries are
 * shared per template and textures are cached, so they are freed by
 * clearModelCaches() and clearTextureCache() respectively.
 */
export function disposeModel(g: THREE.Group): void {
  g.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const m = mesh.material;
    if (Array.isArray(m)) m.forEach((x) => x.dispose());
    else if (m && 'dispose' in m) m.dispose();
  });
}

/** Free all shared geometries/materials of the model generator (textures are separate). */
export function clearModelCaches(): void {
  for (const k of Object.keys(sharedGeo)) {
    sharedGeo[k].dispose();
    delete sharedGeo[k];
  }
  // template geometries (baked AO + merged) are the only owners of those buffers
  for (const tpl of [...modelCache.values(), ...landmarkCache.values()]) {
    tpl.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) mesh.geometry.dispose();
    });
  }
  modelCache.clear();
  landmarkCache.clear();
  bakedGeoCache.clear();
  for (const m of matCache.values()) m.dispose();
  matCache.clear();
}
