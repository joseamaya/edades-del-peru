import type { AuthoredHeightField } from './authoredTerrain';
import type { GroundPbrSlot } from './profiles';
import type { TerrainPaletteId } from './terrainPalettes';
import type { HeritageBuildingId } from './heritage';
import type { Polyline } from '../../util/math';
import { CARAL_PHASE_PLAN } from './caralPhases';
import {
  CHAVIN_CITY_BLOCKERS,
  CHAVIN_HERITAGE_SINCE,
  CHAVIN_MAP_SIZE,
  CHAVIN_PHASE_PLAN,
  CHAVIN_STRETCH,
  CHAVIN_GALLERY,
  CHAVIN_PLAZA_CIRCULAR,
  CHAVIN_PORTADA,
  CHAVIN_TEMPLE_A,
  CHAVIN_TEMPLE_B,
  chavinKeepout,
  chavinLength,
  chavinPoint,
} from './chavinCity';
import { CUSCO_CITY_BLOCKERS } from './cuscoCity';
import {
  QUIPAIPAN_CUSCO,
  QUIPAIPAN_FIELD,
  QUIPAIPAN_MAP_SIZE,
  QUIPAIPAN_PHASE_PLAN,
  QUIPAIPAN_QOLLQAS,
  QUIPAIPAN_QUIUIPAY,
  QUIPAIPAN_RIVER_HALF_WIDTH,
  QUIPAIPAN_RIVER_PATH,
  quipaipanCityBlockers,
  quipaipanWorksBlockers,
} from './quipaipanCamp';
import {
  CUSCO_1536_PHASE_PLAN,
  CUSCO_1536_PIRCA_GATE,
  CUSCO_1536_QOLLQAS,
  cusco1536WorksBlockers,
} from './cusco1536Works';
import { JUNTA_BATERIA, JUNTA_PHASE_PLAN, JUNTA_VIVERES, juntaWorksBlockers } from './juntaWorks';
import { LIMA_1821_PHASES, LIMA_1821_SITIO, lima1821WorksBlockers } from './lima1821Works';
import {
  REAL_FELIPE_BATTERY_A,
  REAL_FELIPE_BATTERY_B,
  REAL_FELIPE_PHASE_PLAN,
  realFelipeWorksBlockers,
} from './realFelipeWorks';
import { ARICA_EAST_WORKS, ARICA_MORRO_WORKS, ARICA_PHASE_PLAN, aricaWorksBlockers } from './aricaWorks';
import { TARAPACA_CONVOY, TARAPACA_PHASE_PLAN, TARAPACA_RANCHO, tarapacaWorksBlockers } from './tarapacaWorks';
import { BRENA_ACOPIO, BRENA_GALGAS, BRENA_PHASE_PLAN, brenaWorksBlockers } from './brenaWorks';
import {
  MIRAFLORES_AMBULANCIA,
  MIRAFLORES_PHASE_PLAN,
  MIRAFLORES_TRINCHERA,
  mirafloresWorksBlockers,
} from './mirafloresWorks';
import { AYACUCHO_PHASE_PLAN, QUINUA_VIVAC, RANCAS_CAMP, RANCAS_VIVERES, ayacuchoWorksBlockers } from './ayacuchoWorks';
import { TUPAC_PHASE_PLAN, TUPAC_TRINCHERA_GATE, TUPAC_VIVERES, tupacWorksBlockers } from './tupacWorks';
import {
  VILCABAMBA_FARDOS,
  VILCABAMBA_GALGAS,
  VILCABAMBA_PHASE_PLAN,
  vilcabambaWorksBlockers,
} from './vilcabambaWorks';
import { YAHUAR_CARMENCA, YAHUAR_INTICANCHA, YAHUAR_PHASE_PLAN, yahuarCuscoBlockers } from './yahuarCusco';
import {
  YAHUAR_GROUND,
  YAHUAR_GROUND_SIZE,
  YAHUAR_GROUND_VARIANT,
  YAHUAR_HEIGHTMAP,
  YAHUAR_HEIGHTMAP_SIZE,
  YAHUAR_ROCKS,
} from './yahuarHeightmap';
import type { SitePhasePlan } from './sitePhases';
import {
  CARAL_COAST_STEP,
  CARAL_COAST_X,
  CARAL_FORDS,
  CARAL_GROUND,
  CARAL_GROUND_VARIANT,
  CARAL_ROCKS,
  CARAL_GROUND_SIZE,
  CARAL_HEIGHTMAP,
  CARAL_HEIGHTMAP_SIZE,
  CARAL_HEIGHTMAP_WORLD_SIZE,
  CARAL_RIVER_HALF_WIDTH,
  CARAL_RIVER_PATH,
} from './caralHeightmap';
import {
  CHAVIN_FORDS,
  CHAVIN_GROUND,
  CHAVIN_GROUND_SIZE,
  CHAVIN_GROUND_VARIANT,
  CHAVIN_HEIGHTMAP,
  CHAVIN_HEIGHTMAP_SIZE,
  CHAVIN_RIVER_HALF_WIDTH,
  CHAVIN_MOSNA_PATH,
  CHAVIN_RIVER_PATH,
  CHAVIN_ROCKS,
  CHAVIN_WACHEQSA_PATH,
} from './chavinHeightmap';
import {
  MOCHE_COAST_STEP,
  MOCHE_COAST_X,
  MOCHE_FORDS,
  MOCHE_GROUND,
  MOCHE_GROUND_SIZE,
  MOCHE_GROUND_VARIANT,
  MOCHE_ROCKS,
  MOCHE_HEIGHTMAP,
  MOCHE_HEIGHTMAP_SIZE,
  MOCHE_RIVER_HALF_WIDTH,
  MOCHE_RIVER_PATH,
} from './mocheHeightmap';
import { MOCHE_MAP_SIZE, mocheLength, mochePoint, mocheTransectLength } from './mocheSite';
import {
  WARI_GROUND,
  WARI_GROUND_SIZE,
  WARI_GROUND_VARIANT,
  WARI_HEIGHTMAP,
  WARI_HEIGHTMAP_SIZE,
  WARI_ROCKS,
} from './wariHeightmap';
import { WARI_MAP_SIZE, wariLength, wariPoint } from './wariSite';
import {
  CHANCA_GROUND,
  CHANCA_GROUND_SIZE,
  CHANCA_HEIGHTMAP,
  CHANCA_HEIGHTMAP_SIZE,
  CHANCA_HEIGHTMAP_WORLD_SIZE,
} from './chancaHeightmap';
import { YAHUAR_MAP_SIZE, chancaLength, chancaPoint, yahuarPoint } from './chancaSite';
import {
  CHIMU_GROUND,
  CHIMU_GROUND_SIZE,
  CHIMU_GROUND_VARIANT,
  CHIMU_HEIGHTMAP,
  CHIMU_HEIGHTMAP_SIZE,
  CHIMU_HEIGHTMAP_WORLD_SIZE,
  CHIMU_ROCKS,
} from './chimuHeightmap';
import { CHIMU_COAST, CHIMU_FORDS, CHIMU_FORTRESS, CHIMU_MAP_SIZE, CHIMU_RIVER } from './chimuSite';
import {
  COLONIAL_GROUND,
  COLONIAL_GROUND_SIZE,
  COLONIAL_HEIGHTMAP,
  COLONIAL_HEIGHTMAP_SIZE,
  COLONIAL_HEIGHTMAP_WORLD_SIZE,
} from './colonialHeightmap';
import { colonialLength, colonialPoint } from './colonialSite';
import {
  INDEPENDENCE_GROUND,
  INDEPENDENCE_GROUND_SIZE,
  INDEPENDENCE_HEIGHTMAP,
  INDEPENDENCE_HEIGHTMAP_SIZE,
  INDEPENDENCE_HEIGHTMAP_WORLD_SIZE,
} from './independenceHeightmap';
import {
  ARICA_GROUND,
  ARICA_GROUND_SIZE,
  ARICA_HEIGHTMAP,
  ARICA_HEIGHTMAP_SIZE,
  ARICA_HEIGHTMAP_WORLD_SIZE,
} from './aricaHeightmap';
import { aricaLength } from './aricaSite';
import { cuscoIncaLength, cuscoIncaPoint } from './cuscoIncaSite';
import { independenceLength } from './independenceSite';
import {
  JUNTA_GROUND,
  JUNTA_GROUND_SIZE,
  JUNTA_HEIGHTMAP,
  JUNTA_HEIGHTMAP_SIZE,
  JUNTA_HEIGHTMAP_WORLD_SIZE,
  JUNTA_RIVER_HALF_WIDTH,
  JUNTA_RIVER_PATH,
} from './juntaHeightmap';
import {
  TAMBOTOCO_GROUND,
  TAMBOTOCO_GROUND_SIZE,
  TAMBOTOCO_GROUND_VARIANT,
  TAMBOTOCO_HEIGHTMAP,
  TAMBOTOCO_HEIGHTMAP_SIZE,
  TAMBOTOCO_HEIGHTMAP_WORLD_SIZE,
  TAMBOTOCO_ROCKS,
  TAMBOTOCO_STREAM_HALF_WIDTH,
  TAMBOTOCO_STREAM_PATH,
} from './tambotocoHeightmap';
import { TAMBOTOCO_INTICANCHA, TAMBOTOCO_SHRINE } from './tambotocoLayout';
import { TAMBOTOCO_PHASE_PLAN, tambotocoBlockers } from './tambotocoCity';
import { CUSCO_COLONIAL, LIMA_1821_COLONIAL, LIMA_COLONIAL, colonialHouseBlockers } from './colonialLayout';
import { LIMA_1821_CITY, LIMA_1821_FORT, LIMA_1821_SIZE } from './lima1821Valley';
import { LIMA1821_HEIGHTFIELD } from './lima1821Heightmap';
import { colonialCityBlockers } from './colonialCity';
import { citySkirtBlockers } from './cityFabric';
import {
  aricaCityBlockers,
  ARICA_BATTERY_ANCHOR,
  ARICA_CITY_ANCHOR,
  REAL_FELIPE_CITY_ANCHOR,
  SANTA_ROSA_ANCHOR,
  TARAPACA_CITY_ANCHOR,
  mirafloresCityBlockers,
  realFelipeCityBlockers,
  tarapacaCityBlockers,
} from './republicCity';
import {
  BRENA_CITY_ANCHOR,
  INDEPENDENCE_CHAPEL_ANCHOR,
  INDEPENDENCE_CITY_ANCHOR,
  brenaCityBlockers,
  independenceCityBlockers,
} from './independenceCity';
import {
  MOCHE_ADOBE_YARD,
  MOCHE_CITY_ANCHOR,
  MOCHE_HERITAGE_SINCE,
  MOCHE_HUACA_LUNA_ANCHOR,
  MOCHE_HUACA_LUNA_NEW_ANCHOR,
  MOCHE_HUACA_SOL_ANCHOR,
  MOCHE_LUNA_FACADE,
  MOCHE_PHASE_PLAN,
  MOCHE_URBAN_CORE,
  mocheCityBlockers,
} from './mocheCity';
import { CHIMU_CITY_ANCHOR, CHIMU_PHASE_PLAN, CHIMU_SITE_ANCHOR, chimuCityBlockers } from './chimuCity';
import {
  CHANCA_CITY_ANCHOR,
  WARI_BAUL_ENCLAVE,
  WARI_BAUL_TIAHUANACO,
  WARI_CHEQO_WASI,
  WARI_CITY_ANCHOR,
  WARI_CONCHOPATA_TEMPLE_D,
  WARI_ENCLOSURE,
  WARI_HERITAGE_SINCE,
  WARI_MORADUCHAYUQ,
  WARI_PHASE_PLAN,
  WARI_TEMPLE_D,
  chancaCityBlockers,
  vilcabambaRefugeBlockers,
  wariCityBlockers,
} from './wariChancaCity';

import {
  LIMA_GROUND,
  LIMA_GROUND_SIZE,
  LIMA_HEIGHTMAP,
  LIMA_HEIGHTMAP_SIZE,
  LIMA_HEIGHTMAP_WORLD_SIZE,
  LIMA_RIVER_HALF_WIDTH,
  LIMA_RIVER_PATH,
} from './limaHeightmap';

export type AuthoredSiteId =
  | 'caral_site'
  | 'chavin_site'
  | 'moche_site'
  | 'wari_site'
  | 'chanca_site'
  | 'chimu_site'
  | 'colonial_site'
  | 'independence_site'
  | 'arica_site'
  | 'real_felipe_site'
  | 'tarapaca_site'
  | 'brena_site'
  | 'cusco_inca_site'
  | 'quipaipan_site'
  | 'cusco_junta_site'
  | 'tambotoco_site'
  | 'lima_site'
  | 'lima_1821_site'
  | 'miraflores_site'
  | 'vilcabamba_site';

/** Dedicated visual-only decor GLBs for the later campaigns. */
export type DecorModelId =
  'chanca_fortress' | 'chimu_compound' | 'colonial_church' | 'independence_chapel' | 'arica_battery';

export interface SiteHeritageProxy {
  id: HeritageBuildingId;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
}

export interface SiteBlocker {
  x: number;
  z: number;
  w: number;
  d: number;
  /** First construction phase in which it stands; omitted means from the opening. */
  since?: string;
  /** Last phase in which it still stands (e.g. temporary fair tents); omitted means forever. */
  until?: string;
  /** A building the player raises on its own (Caral's smaller complexes): it blocks only once built. */
  build?: string;
}

/** Whether (x, z) lies inside the blocker footprint expanded by `pad` on every side. */
export function insideSiteBlocker(blocker: SiteBlocker, x: number, z: number, pad = 0): boolean {
  return Math.abs(x - blocker.x) <= blocker.w / 2 + pad && Math.abs(z - blocker.z) <= blocker.d / 2 + pad;
}

export interface SiteKeepoutRect {
  /** Normalized centre. */
  x: number;
  z: number;
  /** Normalized half-extents. */
  rx: number;
  rz: number;
}

export interface SiteWallCollision {
  /** Mesh-name patterns whose near-vertical faces become navigation walls. */
  meshPatterns: readonly RegExp[];
  /** Faces starting above this height above the site floor are roofs/details. */
  maxStartYAboveBase: number;
}

export interface SiteTerrainMoisture {
  valleyHeight: number;
  valleyRange: number;
  bankStart: number;
  bankRange: number;
}

export interface SiteTerrainStyle {
  /** Optional palette override (Caral keeps the authored desert/valley treatment). */
  palette?: TerrainPaletteId;
  pbr: Record<GroundPbrSlot, string>;
  /**
   * Optional second material for grass, dirt, sand or rock (a packed terrain slot), drawn where the
   * painted `ground.variant` asks for it, with an optional linear RGB multiplier (defaults to the palette's
   * tint of the base material; components may pass 1 to pull a photo's colour cast back towards neutral).
   * Caral: desert gravel for the dry earth, river cobbles in the washes, layered rock on the hills.
   */
  variants?: Partial<Record<'grass' | 'dirt' | 'sand' | 'rock', { slot: string; tint?: [number, number, number] }>>;
  /**
   * Optional relief shading (0 off .. 1 full): `cavity` darkens gullies and lifts crests from the mesh's
   * curvature, `rockSlope` shows rock from gentler slopes (about 20 degrees instead of 55), `wetBank` darkens
   * and glosses the low banks of the authored river. `meadow` breaks the grass into green, straw-dry and
   * bare-earth patches (greener by the river). `broadTone` lays a slow light/dark and warm/cool swell over
   * the whole ground (patches about 40 m across), so the valley floor does not read as one flat colour from
   * the game camera. Caral first; the other sites keep the old look.
   */
  shading?: { cavity?: number; rockSlope?: number; wetBank?: number; meadow?: number; broadTone?: number };
  /** Linear RGB tint of the relief's rock meshes (terrainRocks.ts); defaults to a warm grey. */
  rockTint?: [number, number, number];
  /** Disable photographic normal maps where they alias at RTS tiling. */
  flatNormals: boolean;
  suppressSnow: boolean;
  valleyHaze: boolean;
  moisture: SiteTerrainMoisture;
  /**
   * Dry out a painted ground that reads as turf: moves `amount` of the grass weight to bare earth, `sand` of
   * it to sand, except on the low wet banks (`wetBand` metres above the water) and in scattered irrigated
   * plots; `dirt` turns that share of the (dark loam) earth to sand too. The desert coast (Chan Chan, Lima,
   * Miraflores) was painted green around its cities.
   */
  dryGround?: { amount: number; sand: number; dirt?: number; wetBand?: number };
  /** Per-site override of the palette's ground grade (terrainPalettes.ts `grade`). */
  grade?: { saturation?: number; balance?: [number, number, number] };
  /**
   * A sea beach: the painted sand within `height` metres above the water takes `color` instead of the
   * valley band's green, and only the strip within `wetHeight` of the waterline darkens as wet sand
   * (the default shore darkening reaches 1.4 m up and turned a low beach into mud).
   */
  beach?: { color: string; height: number; wetHeight: number };
  /** Optional sea/river colours (art-direction palette) and sun sheen. */
  water?: {
    deep: string;
    shallow: string;
    sheen: number;
    foam: number;
    fog: number;
    refraction: number;
    /** Breaking surf on the sea's shallow shelf (0 none, 1 full), for a coast with a beach. */
    surf?: number;
    /**
     * Optional sea surface detail (0 off .. 1 full): smooth wave normals from the swell itself plus fine wind
     * ripples, and whitecaps broken into flecks, instead of the grid's flat-shaded facets (each ~6 m triangle
     * lit as one pale or dark polygon). Caral first; the other coasts keep the old look.
     */
    seaDetail?: number;
    /** Optional water-grid segments (default 128; Tambotoco uses 64 to pay for the site detail). */
    grid?: number;
    /**
     * Optional flowing river (Water.ts flow map): its channel, flowing from the first point of `path` to
     * the last, drawn with its own silty colours, calm surface, downstream ripples and riffle foam instead
     * of the sea's waves.
     */
    river?: RiverWaterStyle;
  };
}

/** A flowing river's channel and look (SiteTerrainStyle `water.river`). */
export interface RiverWaterStyle {
  path: Polyline;
  halfWidth: number;
  deep: string;
  shallow: string;
  /** Surface speed of the ripples, metres per second. */
  speed: number;
  /** Side streams that join the river, each flowing from its first point to its last (riverFlow.ts). */
  tributaries?: readonly Polyline[];
}

export interface SiteLife {
  /** Height of the sacred fire above the site anchor, in world metres. */
  fireHeight?: number;
  /** Phase in which the sacred fire burns. */
  firePhase?: string;
  /** Phase from which the daily life stops (cooking smoke); e.g. Caral's sealed city. */
  quietPhase?: string;
  /** Distance from the authored river within which the drought dries the riparian grove (m). */
  dryGroveRadius?: number;
  /** Mission objective whose activation lights the large offering blaze. */
  offeringObjective?: string;
}

export interface SiteEnvirons {
  /** The only current authored valley fabric: Caral's floodplain plots and paths. */
  valley?: 'caral';
  /** The only current authored opening deployment: Caral's camera-facing arc. */
  opening?: 'caral';
  suppressPropIds?: readonly string[];
  suppressFaunaIds?: readonly string[];
}

export interface SiteHeritageNodeMap {
  pattern: RegExp;
  id: HeritageBuildingId;
}

/** Source-backed campaign site: model transform, terrain, collision and heritage. */
export interface AuthoredSiteDef {
  id: AuthoredSiteId;
  label: string;
  modelName: string;
  /** Uniform source-to-game scale. */
  scale: number;
  /** Source origin in game coordinates. */
  origin: { x: number; z: number };
  /** Objective anchor in game coordinates. */
  anchor: { x: number; z: number };
  /** Opening/intro camera height. */
  cameraHeight: number;
  /**
   * How play opens over the player's people: the height the camera settles at (instead of cameraHeight plus
   * the framing's lift) and the seconds of the flight from the site, which waits for the title card to close.
   */
  openingSeat?: {
    height: number;
    flightSeconds: number;
    /** Where the flight starts, when the site itself is still unknown ground (Caral's empty terrace). */
    from?: { x: number; z: number; height: number };
  };
  /** Height of the opening hold (cave/title) before the flight to the base; defaults to cameraHeight. */
  openingHeight?: number;
  /** Frame the base alone or the midpoint between base and site. */
  framing?: 'midpoint' | 'site-biased' | 'site';
  heightField?: AuthoredHeightField;
  pathCellSize: number;
  heritageProxies: readonly SiteHeritageProxy[];
  /** Ordered construction phases of the site's main monument; omitted for a static site. */
  phases?: SitePhasePlan;
  /** Phase from which each heritage card stands; omitted entries stand from the opening. */
  heritageSince?: Partial<Record<HeritageBuildingId, string>>;
  blockers: readonly SiteBlocker[];
  /**
   * Apply these blockers in a headless match too. Most sites' blockers come from their kit layout; Caral
   * joins its heritage volumes with hand-written city/camp/hamlet arrays that `WorldViewDecor` applies.
   */
  simulationCollision?: boolean;
  blockerPadding: number;
  buildKeepout: readonly SiteKeepoutRect[];
  wallCollision: SiteWallCollision;
  terrain: SiteTerrainStyle;
  environs?: SiteEnvirons;
  /** Presentation-only living details (fire, smoke, fairground). */
  life?: SiteLife;
  /** Phase from which the authored GLB stands; omitted means from the opening. */
  modelSince?: string;
  /**
   * The authored GLB is a labelled abstraction that the mission replaces with a kit or a procedural
   * landmark (Arica, Real Felipe, Tarapacá, Independencia, Breña, Vilcabamba); do not load it.
   */
  hideModel?: boolean;
  /** Authored presentation family; the renderer picks the overlay from it. */
  style?: 'ayllu' | 'colonial' | 'republic' | 'independence' | 'moche' | 'wari';
  /** Source meshes hidden because the game heightfield/scene owns that layer. */
  hideNodePatterns?: readonly RegExp[];
  /** Clears an approach strip from the player base to the site anchor. */
  walkableCorridor?: { width: number };
  /** Source nodes that carry a heritage card. */
  heritageNodeMap?: readonly SiteHeritageNodeMap[];
  /** Thin source surfaces that need double-sided rendering and polygon offset. */
  doubleSidedPatterns?: readonly RegExp[];
}

const DEFAULT_SITE_TERRAIN: SiteTerrainStyle = {
  pbr: { grass: 'grass', dirt: 'dirt', sand: 'sand', rock: 'rock', snow: 'snow' },
  flatNormals: false,
  suppressSnow: false,
  valleyHaze: false,
  moisture: { valleyHeight: 6.2, valleyRange: 3.8, bankStart: 0.12, bankRange: 0.1 },
};

/** The Moche river's carved channel on the 320 m map (heightfield and flowing water). */
const MOCHE_RIVER = {
  path: MOCHE_RIVER_PATH.map(([x, z]): [number, number] => [mocheTransectLength(x), mocheTransectLength(z)]),
  halfWidth: mocheTransectLength(MOCHE_RIVER_HALF_WIDTH),
};

/** Uniform source-to-game scale for the Ciudades Sagradas Caral remaster. */
const CARAL_SITE_SCALE = 0.25;

/** Lima's plaza and cabildo: shared by the mission layout and the authored site. */
export const LIMA_SITE_ORIGIN = LIMA_COLONIAL.center;

/**
 * The Sacred City sits on the east of the Supe-valley transect (scripts/build_caral_heightmap.py): its
 * monuments keep the layout of the former 192 m site map, shifted east by this offset so the sea, Áspero
 * and the lower valley fit west of it.
 */
export const CARAL_CITY_OFFSET_X = 64;

/**
 * World size of the m1 transect map: 320 m since the Yahuar Pampa pilot (`docs/design/model-mission-pattern.md`
 * §3). The heightmap, the river, the coast and every position were authored on a 256 m transect
 * (`CARAL_TRANSECT_SIZE`) and stretch by `CARAL_STRETCH`, so the valley and the way from Áspero to the city
 * gain room while the monuments, the houses and the kit offsets around each anchor keep their size.
 */
export const CARAL_MAP_SIZE = 320;
export const CARAL_TRANSECT_SIZE = CARAL_HEIGHTMAP_WORLD_SIZE;
export const CARAL_STRETCH = CARAL_MAP_SIZE / CARAL_TRANSECT_SIZE;

/** Stretch a point authored on the 256 m transect onto the 320 m map. */
export const caralPoint = <T extends { x: number; z: number }>(p: T): T => ({
  ...p,
  x: p.x * CARAL_STRETCH,
  z: p.z * CARAL_STRETCH,
});

/** Stretch a distance across the transect (a reach, a river's width) onto the 320 m map. */
export const caralLength = (metres: number) => metres * CARAL_STRETCH;

/** Shift a point given in the former 192 m site frame into the transect, then onto the 320 m map. */
export function caralCityPoint<T extends { x: number; z: number }>(p: T): T {
  return caralPoint({ ...p, x: p.x + CARAL_CITY_OFFSET_X });
}

/** The Supe's channel, the coastline and the fords of the generated transect, on the 320 m map. */
export const CARAL_RIVER = {
  path: CARAL_RIVER_PATH.map(([x, z]) => [x * CARAL_STRETCH, z * CARAL_STRETCH] as [number, number]),
  halfWidth: caralLength(CARAL_RIVER_HALF_WIDTH),
};
export const CARAL_COAST = { step: caralLength(CARAL_COAST_STEP), x: CARAL_COAST_X.map(caralLength) };
export const CARAL_SUPE_FORDS: readonly { z: number; halfWidth: number }[] = CARAL_FORDS.map((f) => ({
  z: caralLength(f.z),
  halfWidth: caralLength(f.halfWidth),
}));

/** Source origin in game coordinates; the Great Pyramid ends at (164, 30). */
export const CARAL_SITE_ORIGIN = caralCityPoint({ x: 100, z: 69.2 });

/** Objective anchor at the Great Pyramid. */
export const CARAL_SITE_ANCHOR = caralCityPoint({ x: 100, z: 30 });

/** Opening framing: wide enough to read the valley, the base and the city. */
export const CARAL_SITE_CAMERA = { height: 54 } as const;

export type CaralHeritageProxy = SiteHeritageProxy;

/** Invisible raycast volumes for the authored site's named heritage nodes. */
export const CARAL_HERITAGE_PROXIES: readonly CaralHeritageProxy[] = (
  [
    // h follows the architecture kit's Pyramid Mayor (6 terraces, ~8.7 people; art-direction §3).
    { id: 'caral_pyramid_mayor', x: 100, z: 30, w: 43.4, d: 39.8, h: 16.2 },
    { id: 'caral_pyramid_central', x: 67.5, z: 57.5, w: 18, d: 23, h: 8 },
    { id: 'caral_pyramid_quarry', x: 75, z: 80, w: 17, d: 11, h: 6 },
    { id: 'caral_pyramid_lesser', x: 135, z: 20, w: 13, d: 11, h: 6 },
    { id: 'caral_pyramid_gallery', x: 132.5, z: 45, w: 18, d: 17, h: 12 },
    { id: 'caral_pyramid_huanca', x: 132.5, z: 67.5, w: 14, d: 13, h: 8 },
    { id: 'caral_anfiteatro', x: 100, z: 151.65, w: 37.6, d: 22.5, h: 11 },
  ] as const
).map((p) => caralCityPoint<CaralHeritageProxy>(p));

/**
 * Áspero's Huaca de los Ídolos, on the coast west of the city (matches ASPERO_HUACA in caralCity.ts). The mound
 * faces east: its 23.2 m width runs north-south, and it spans 20.8 m east-west with the stair.
 */
export const ASPERO_HERITAGE_PROXY: CaralHeritageProxy = {
  ...caralPoint({ id: 'aspero_huaca_idolos', x: 40, z: 148 }),
  w: 20.8,
  d: 23.2,
  h: 7,
};

/**
 * Lurihuasi's card: its largest pyramid, H1 (`LURIHUASI_LAYOUT`, world metres; 14 × 10 m turned 0.55 rad, so
 * the click volume is its turned bounds). The kit's own blocker already makes it solid.
 */
export const LURIHUASI_HERITAGE_PROXY: CaralHeritageProxy = {
  id: 'caral_lurihuasi',
  x: 106,
  z: 14,
  w: 17,
  d: 15,
  h: 7,
};

/** The circular altar is solid but has no heritage click proxy. */
export const CARAL_CIRCULAR_ALTAR = caralCityPoint({ x: 72.5, z: 144.55, w: 10.6, d: 7.7 });

/** Extra clearance around solid monument AABBs for unit footprints. */
const CARAL_SITE_BLOCKER_PADDING = 0.5;

/**
 * Phase from which each Caral monument answers clicks and shows its card. The physical blockers use
 * `CARAL_HERITAGE_BLOCK_SINCE` instead: the five smaller complexes block from foundation (their started
 * platform exists) but their cards wait for the finished model. The Mayor's card answers from the empty
 * terrace (it carries «Iniciar construcción»); Áspero stands throughout.
 */
export const CARAL_HERITAGE_SINCE: Partial<Record<HeritageBuildingId, string>> = {
  caral_pyramid_central: 'finished',
  caral_pyramid_quarry: 'finished',
  caral_pyramid_lesser: 'finished',
  caral_pyramid_gallery: 'finished',
  caral_pyramid_huanca: 'finished',
  caral_anfiteatro: 'in_use',
};

/**
 * Phase from which each Caral monument blocks the ground. The five smaller complexes are the player's own
 * work turns once the Mayor stands: their cards answer from `finished` (with «Iniciar construcción»), and
 * they block only once built (`CARAL_HERITAGE_BUILDS`), so the crew can stand on the empty site.
 */
export const CARAL_HERITAGE_BLOCK_SINCE: Partial<Record<HeritageBuildingId, string>> = {
  ...CARAL_HERITAGE_SINCE,
  // The Mayor's site is an empty terrace until the works raise its first platform.
  caral_pyramid_mayor: 'foundation',
};

/** The Caral monuments raised by their own work turn: each blocks once its build is done. */
export const CARAL_HERITAGE_BUILDS: ReadonlySet<HeritageBuildingId> = new Set<HeritageBuildingId>([
  'caral_pyramid_central',
  'caral_pyramid_quarry',
  'caral_pyramid_lesser',
  'caral_pyramid_gallery',
  'caral_pyramid_huanca',
]);

export const CARAL_SITE_BLOCKERS: readonly SiteBlocker[] = [
  ...CARAL_HERITAGE_PROXIES.map(({ id, x, z, w, d }) => ({
    x,
    z,
    w,
    d,
    since: CARAL_HERITAGE_BLOCK_SINCE[id],
    ...(CARAL_HERITAGE_BUILDS.has(id) ? { build: id } : {}),
  })),
  { x: ASPERO_HERITAGE_PROXY.x, z: ASPERO_HERITAGE_PROXY.z, w: ASPERO_HERITAGE_PROXY.w, d: ASPERO_HERITAGE_PROXY.d },
  { ...CARAL_CIRCULAR_ALTAR, since: 'in_use' },
];

/**
 * Normalized construction exclusion over the Upper Half, residential fabric, the gap between both
 * halves, and the Lower Half (given in the former 192 m frame, re-normalised to the transect map).
 * The player's Áspero base on the coast stays well outside it.
 */
export const CARAL_SITE_BUILD_KEEPOUT: readonly SiteKeepoutRect[] = [
  { x: 0.5216, z: 0.2583, rx: 0.2174, rz: 0.1885 },
  { x: 0.5078, z: 0.501, rx: 0.2474, rz: 0.1833 },
  { x: 0.5328, z: 0.7102, rx: 0.138, rz: 0.0268 },
  { x: 0.5328, z: 0.7992, rx: 0.138, rz: 0.0612 },
].map((r) => caralKeepout(r));

/**
 * Caral's periphery (sector X), on the terrace rim above the fields, where the workers' families lived
 * (Shady's plan): the one sector inside the build keepout where the player raises the city's dwellings.
 * World metres on the 320 m map.
 */
export const CARAL_HOUSE_ZONE = { x: 152, z: 142, rx: 12, rz: 28 } as const;

export const CARAL_HOUSE_ZONES: readonly SiteKeepoutRect[] = [CARAL_HOUSE_ZONE].map((r) => ({
  x: r.x / CARAL_MAP_SIZE,
  z: r.z / CARAL_MAP_SIZE,
  rx: r.rx / CARAL_MAP_SIZE,
  rz: r.rz / CARAL_MAP_SIZE,
}));

/**
 * Re-normalise a rectangle given in the former 192 m site frame to the transect map (a normalised rectangle
 * is the same on the 256 m transect and on the stretched 320 m map).
 */
export function caralKeepout(r: SiteKeepoutRect): SiteKeepoutRect {
  const k = 192 / CARAL_TRANSECT_SIZE;
  return { x: r.x * k + CARAL_CITY_OFFSET_X / CARAL_TRANSECT_SIZE, z: r.z * k, rx: r.rx * k, rz: r.rz * k };
}

/** The battery point in the former 192 m frame, scaled into the 256 m map. */
const ARICA_SITE_POINT = ARICA_CITY_ANCHOR;

// The Tarapacá village spans ~44 x 26 m around its own anchor; keep construction off it.
const TARAPACA_BUILD_KEEPOUT: readonly SiteKeepoutRect[] = [
  { x: TARAPACA_CITY_ANCHOR.x / 256, z: TARAPACA_CITY_ANCHOR.z / 256, rx: 0.095, rz: 0.075 },
];

/**
 * The Cusco plaza point in the former 192 m frame, scaled into the 256 m map. The field is mirrored east-west
 * (Cusco lies north-west of Tinta), so the authored x 134.8 becomes 192 - 134.8.
 */
export const COLONIAL_SITE_POINT = colonialPoint({ x: 57.2, z: 73 });

export const AUTHORED_SITES: Record<AuthoredSiteId, AuthoredSiteDef> = {
  caral_site: {
    id: 'caral_site',
    label: 'Ciudad Sagrada de Caral',
    modelName: 'caral_site',
    scale: CARAL_SITE_SCALE,
    origin: CARAL_SITE_ORIGIN,
    anchor: CARAL_SITE_ANCHOR,
    cameraHeight: CARAL_SITE_CAMERA.height,
    // From the mouth of the Supe and the beach up to the Huaca de los Ídolos and the houses of Áspero.
    openingSeat: { height: CARAL_SITE_CAMERA.height, flightSeconds: 4.5, from: { x: 34, z: 244, height: 84 } },
    heightField: {
      size: CARAL_HEIGHTMAP_SIZE,
      worldSize: CARAL_MAP_SIZE,
      heights: CARAL_HEIGHTMAP,
      ground: { size: CARAL_GROUND_SIZE, weights: CARAL_GROUND, variant: CARAL_GROUND_VARIANT },
      rocks: CARAL_ROCKS,
      river: CARAL_RIVER,
      coast: CARAL_COAST,
      fords: CARAL_SUPE_FORDS,
    },
    pathCellSize: 1,
    heritageProxies: [...CARAL_HERITAGE_PROXIES, ASPERO_HERITAGE_PROXY, LURIHUASI_HERITAGE_PROXY],
    phases: CARAL_PHASE_PLAN,
    heritageSince: CARAL_HERITAGE_SINCE,
    blockers: CARAL_SITE_BLOCKERS,
    // The heritage volumes opt in here; WorldViewDecor adds CARAL_KIT_BLOCKERS (the kit city's houses, plaza
    // basins and fair tents, the camp, Áspero and the Supe hamlets) to both the renderer and the headless match.
    simulationCollision: true,
    blockerPadding: CARAL_SITE_BLOCKER_PADDING,
    buildKeepout: CARAL_SITE_BUILD_KEEPOUT,
    // No wall collision from the ruins GLB: m1 draws the city in use (architecture kit), whose houses
    // block through CARAL_CITY_BLOCKERS; walls taken from the hidden ruins would be invisible obstacles.
    wallCollision: {
      meshPatterns: [],
      maxStartYAboveBase: 1.2,
    },
    terrain: {
      ...DEFAULT_SITE_TERRAIN,
      palette: 'caral',
      pbr: {
        grass: 'grass',
        dirt: 'dirt',
        sand: 'sand',
        rock: 'rock',
        snow: 'snow',
      },
      // The dry Norte Chico: ochre desert gravel on the terrace and the hills, river cobbles in the Supe's
      // strand and the dry quebradas, bare layered rock on the foothills (Poly Haven CC0, terrain-textures.json).
      // The tints pull the photos' red cast (cliff_side is red sandstone) towards the grey-brown granite hills.
      variants: {
        dirt: { slot: 'desert_gravel', tint: [0.95, 1.0, 1.1] },
        sand: { slot: 'river_cobbles', tint: [1.0, 1.0, 1.05] },
        rock: { slot: 'layered_rock', tint: [1.0, 1.3, 1.7] },
      },
      shading: { cavity: 1, rockSlope: 1, wetBank: 1, meadow: 1, broadTone: 1 },
      flatNormals: false,
      suppressSnow: true,
      valleyHaze: true,
      // Áspero's beach and the sandy hills its buildings stand on (ZAC): pale dry sand above a narrow wet strip
      // at the surf. The height reaches the low rise of the town (~2.4 m above the sea), not the city terrace.
      beach: { color: '#e6d3ae', height: 3.2, wetHeight: 0.45 },
      // art-direction §4: sea #3f5f5c -> #24413f, darkened for the high coastal sun; the Pacific off Áspero
      // reads blue-green over its shallow shelf, with the surf breaking white on the beach.
      water: {
        deep: '#123646',
        shallow: '#3f7c78',
        sheen: 0.08,
        foam: 0.5,
        fog: 0.3,
        refraction: 0.2,
        surf: 1,
        seaDetail: 1,
        // The Supe: a shallow, silty river over cobbles, olive-grey rather than the sea's blue-green.
        river: { ...CARAL_RIVER, deep: '#34514a', shallow: '#7a8a6e', speed: 1.1 },
      },
    },
    life: {
      fireHeight: 16.6,
      firePhase: 'in_use',
      quietPhase: 'sealed',
      dryGroveRadius: 26,
      offeringObjective: 'a3_fuego',
    },
    environs: {
      valley: 'caral',
      opening: 'caral',
      suppressPropIds: ['cactus'],
      suppressFaunaIds: ['llama', 'vicuna'],
    },
    hideNodePatterns: [/Infra_(Terrain|Reference)/],
    heritageNodeMap: [
      { pattern: /Caral_LOD[01]_Mayor$/, id: 'caral_pyramid_mayor' },
      { pattern: /Caral_LOD[01]_Anfiteatro$/, id: 'caral_anfiteatro' },
    ],
    doubleSidedPatterns: [/PlazaMayor_(BandaRoja|PisoAnilloRojo|PisoRojo)$/],
  },
  chavin_site: {
    id: 'chavin_site',
    label: 'Chavín de Huántar',
    modelName: 'chavin_site',
    scale: chavinLength(0.22),
    origin: chavinPoint({ x: 96, z: 96 }),
    anchor: chavinPoint({ x: 110, z: 84 }),
    cameraHeight: chavinLength(60),
    // From the terrace the community will build on, down to its people.
    openingSeat: { height: 60, flightSeconds: 4.5 },
    framing: 'site-biased',
    heightField: {
      size: CHAVIN_HEIGHTMAP_SIZE,
      // The 256 m transect stretches onto the 320 m map, like Caral's: the heights, the river and the fords
      // keep their authored composition while the valley gains room.
      worldSize: CHAVIN_MAP_SIZE,
      heights: CHAVIN_HEIGHTMAP,
      ground: { size: CHAVIN_GROUND_SIZE, weights: CHAVIN_GROUND, variant: CHAVIN_GROUND_VARIANT },
      rocks: CHAVIN_ROCKS,
      // The Huachecsa north of the terrace and the Mosna past its east flank, with one ford over the Mosna.
      river: {
        path: CHAVIN_RIVER_PATH.map(([x, z]): [number, number] => [x * CHAVIN_STRETCH, z * CHAVIN_STRETCH]),
        halfWidth: chavinLength(CHAVIN_RIVER_HALF_WIDTH),
      },
      fords: CHAVIN_FORDS.map((ford) => ({
        z: chavinLength(ford.z),
        halfWidth: chavinLength(ford.halfWidth),
      })),
    },
    pathCellSize: 1,
    heritageProxies: [
      { ...CHAVIN_PLAZA_CIRCULAR, id: 'chavin_plaza_circular', w: chavinLength(17), d: chavinLength(17), h: 2 },
      { ...CHAVIN_TEMPLE_A, id: 'chavin_edificio_a', w: chavinLength(18), d: chavinLength(26), h: 15 },
      { ...CHAVIN_TEMPLE_B, id: 'chavin_edificio_b', w: chavinLength(16), d: chavinLength(18), h: 11.5 },
      { ...CHAVIN_PORTADA, id: 'chavin_portada', w: chavinLength(4), d: chavinLength(10), h: 8.5 },
      { ...CHAVIN_GALLERY, id: 'chavin_galeria', w: chavinLength(2), d: chavinLength(10), h: 3 },
      // The drainage gate on the west terrace edge, where the Wacheqsa water enters the authored canal.
      { ...chavinPoint({ x: 90, z: 80 }), id: 'chavin_canal', w: chavinLength(6), d: chavinLength(6), h: 1 },
    ],
    phases: CHAVIN_PHASE_PLAN,
    heritageSince: CHAVIN_HERITAGE_SINCE,
    blockers: CHAVIN_CITY_BLOCKERS,
    // The kit draws three temple masses; the headless match must block the same walls.
    simulationCollision: true,
    blockerPadding: 0.5,
    buildKeepout: [chavinKeepout({ x: 0.539, z: 0.4375, rx: 0.17, rz: 0.15 })],
    // The kit draws the city; walls taken from the hidden source GLB would be invisible obstacles.
    wallCollision: {
      meshPatterns: [],
      maxStartYAboveBase: 1.2,
    },
    walkableCorridor: { width: chavinLength(8) },
    terrain: {
      ...DEFAULT_SITE_TERRAIN,
      palette: 'chavin_valley',
      // The Callejón de Conchucos as in Caral: ichu and rock on the valley sides (Poly Haven CC0,
      // terrain-textures.json), scree gravel at their foot, cobbles in the gullies and the river strands,
      // layered grey rock on the crests and steep faces.
      variants: {
        grass: { slot: 'puna_grass' },
        dirt: { slot: 'desert_gravel', tint: [0.95, 1.0, 1.1] },
        sand: { slot: 'river_cobbles', tint: [1.0, 1.0, 1.05] },
        rock: { slot: 'layered_rock', tint: [1.0, 1.3, 1.7] },
      },
      // Relief shading as in Caral: gullies and crests on the valley sides, rock on their steep faces, wet
      // banks along both rivers and the valley grass broken into green, dry and bare patches.
      shading: { cavity: 1, rockSlope: 1, wetBank: 1, meadow: 1, broadTone: 1 },
      // The rock meshes take the layered-rock photo, a red sandstone: less red reads as the valley's grey stone.
      rockTint: [0.84, 1.0, 0.96],
      flatNormals: false,
      suppressSnow: true,
      valleyHaze: true,
      // The Mosna and the Wacheqsa: clear, cold Andean rivers, green-grey over their cobbles, running fast.
      water: {
        deep: '#204a4a',
        shallow: '#4f7d72',
        sheen: 0.12,
        foam: 0.12,
        fog: 0.25,
        refraction: 0.15,
        river: {
          path: CHAVIN_MOSNA_PATH.map(([x, z]): [number, number] => [x * CHAVIN_STRETCH, z * CHAVIN_STRETCH]),
          tributaries: [
            CHAVIN_WACHEQSA_PATH.map(([x, z]): [number, number] => [x * CHAVIN_STRETCH, z * CHAVIN_STRETCH]),
          ],
          halfWidth: chavinLength(CHAVIN_RIVER_HALF_WIDTH),
          deep: '#24453f',
          shallow: '#6f8a78',
          speed: 1.4,
        },
      },
    },
    life: { fireHeight: chavinLength(6.2), firePhase: 'apogee', quietPhase: 'decline' },
    environs: { suppressPropIds: ['cactus'] },
    hideNodePatterns: [/Chavin_LOD[01]_(Terrain|Reference)/],
  },
  moche_site: {
    id: 'moche_site',
    label: 'Huacas de Moche',
    modelName: 'moche_site',
    hideModel: true,
    style: 'moche',
    // The 192 m composition scales into the 320 m map; the kit pieces keep their size while the site's
    // anchors, proxies and blockers stretch with the transect, like Caral and Chavín.
    scale: mocheLength(0.25),
    origin: mochePoint({ x: 119, z: 73 }),
    anchor: mochePoint({ x: 123, z: 81 }),
    cameraHeight: mocheLength(68),
    // The stretched composition height shows 60 % of the valley with 11 px people; play starts close enough
    // to read the families at work, and the wheel still pulls out to the whole valley.
    openingSeat: { height: 60, flightSeconds: 4.5 },
    framing: 'site-biased',
    heightField: {
      size: MOCHE_HEIGHTMAP_SIZE,
      // The 256 m transect stretches onto the 320 m map: the heights keep their authored composition while
      // the valley gains room. The river and the ford stretch with it.
      worldSize: MOCHE_MAP_SIZE,
      heights: MOCHE_HEIGHTMAP,
      ground: { size: MOCHE_GROUND_SIZE, weights: MOCHE_GROUND, variant: MOCHE_GROUND_VARIANT },
      rocks: MOCHE_ROCKS,
      // The Moche river north of the huacas, with one ford to the strip beyond it.
      river: MOCHE_RIVER,
      coast: { step: mocheTransectLength(MOCHE_COAST_STEP), x: MOCHE_COAST_X.map(mocheTransectLength) },
      fords: MOCHE_FORDS.map((ford) => ({
        z: mocheTransectLength(ford.z),
        halfWidth: mocheTransectLength(ford.halfWidth),
      })),
    },
    pathCellSize: 1,
    // The Luna rebuild runs with the mission's acts: the old temple, the adobe yard, the fill, the new temple.
    phases: MOCHE_PHASE_PLAN,
    heritageSince: MOCHE_HERITAGE_SINCE,
    heritageProxies: [
      // The Sol turns its ramp north: the proxy covers the body and the front arm.
      { id: 'moche_huaca_sol', ...MOCHE_HUACA_SOL_ANCHOR, w: 30, d: 30, h: 13.5 },
      { id: 'moche_huaca_luna', ...MOCHE_HUACA_LUNA_ANCHOR, w: 22, d: 24, h: 14.5 },
      // The Templo Nuevo opens its card once it stands east of the old one.
      { id: 'moche_templo_nuevo', ...MOCHE_HUACA_LUNA_NEW_ANCHOR, w: 30, d: 24, h: 14.5 },
      { id: 'moche_plaza', ...MOCHE_CITY_ANCHOR, w: 20, d: 26, h: 0.4 },
      // A thin slab on the Luna's stepped front, so the façade opens its own card.
      { id: 'moche_frisos', ...MOCHE_LUNA_FACADE, w: 1.6, d: 26, h: 10 },
      { id: 'moche_nucleo_urbano', ...MOCHE_URBAN_CORE, w: 26, d: 32, h: 2.6 },
      { id: 'moche_adobes', ...MOCHE_ADOBE_YARD, w: 12, d: 7, h: 1.4 },
    ],
    // The kit composition around the plaza; the same layout derives the blockers.
    blockers: mocheCityBlockers(),
    simulationCollision: true,
    blockerPadding: mocheLength(0.5),
    buildKeepout: [{ x: 0.62, z: 0.38, rx: 0.18, rz: 0.18 }],
    wallCollision: {
      // The Moche kit owns its own merged geometry and blockers; the hidden GLB is no longer loaded.
      meshPatterns: [],
      maxStartYAboveBase: 1.2,
    },
    walkableCorridor: { width: mocheLength(8) },
    terrain: {
      ...DEFAULT_SITE_TERRAIN,
      palette: 'moche_coast',
      // Regional ground as in Caral: desert gravel on the pampa, river cobbles in the Moche's bed and the
      // washes, layered granite on Cerro Blanco and the foothills (Poly Haven CC0, terrain-textures.json).
      variants: {
        dirt: { slot: 'desert_gravel', tint: [0.95, 1.0, 1.1] },
        sand: { slot: 'river_cobbles', tint: [1.0, 1.0, 1.05] },
        // Cerro Blanco is grey granite: the mission's warm sand tint (groundTint #e2cc9a) pulls blue out of the
        // ground, so the rock takes back more of it than Caral's does. Measured in game, the rock alone reads
        // neutral grey; the dusk light and haze still warm the whole scene.
        rock: { slot: 'layered_rock', tint: [0.95, 1.45, 2.9] },
      },
      // Relief shading as in Caral: gullies and crests on Cerro Blanco, rock on its steep faces, wet banks
      // along the Moche and the irrigated plots broken into green, straw and bare patches.
      shading: { cavity: 1, rockSlope: 1, wetBank: 1, meadow: 1, broadTone: 1 },
      // Cerro Blanco's loose rocks are granite too: less red than the layered-rock photo's sandstone.
      rockTint: [0.84, 1.0, 0.96],
      flatNormals: false,
      suppressSnow: true,
      pbr: {
        grass: 'grass',
        dirt: 'dirt',
        sand: 'sand',
        rock: 'rock',
        snow: 'snow',
      },
      // The fishing hamlet's beach: pale sand above a narrow wet strip at the surf.
      beach: { color: '#e2d0a8', height: 2.4, wetHeight: 0.4 },
      // The Pacific as off Áspero (smooth swell, wind ripples, whitecaps broken into flecks, surf on the
      // beach), and the Moche as a flowing river: a silty, brown-olive channel off the Andes.
      water: {
        deep: '#123646',
        shallow: '#3f7c78',
        sheen: 0.08,
        foam: 0.5,
        fog: 0.3,
        refraction: 0.2,
        surf: 1,
        seaDetail: 1,
        river: { ...MOCHE_RIVER, deep: '#3d4a3e', shallow: '#8a8364', speed: 1.0 },
      },
    },
    hideNodePatterns: [/Moche_LOD[01]_(Terrain|Apron)/],
  },
  wari_site: {
    id: 'wari_site',
    label: 'Complejo Arqueológico Wari',
    modelName: 'wari_site',
    hideModel: true,
    style: 'wari',
    // The retired 192 m composition's scale stays for the registry fallback; the kit draws in world metres.
    scale: wariLength(0.25),
    origin: wariPoint({ x: 107.5, z: 86.4 }),
    // The site anchor frames the kit composition (the mission focus is its own point).
    anchor: wariPoint({ x: 107.5, z: 86.4 }),
    cameraHeight: wariLength(74),
    // From the capital down to Conchopata's people, close enough to read them at work, as at Moche.
    openingSeat: { height: 60, flightSeconds: 4.5 },
    framing: 'site-biased',
    heightField: {
      size: WARI_HEIGHTMAP_SIZE,
      // The heightfield was authored on the 256 m transect; the mission samples it over the 320 m map.
      worldSize: WARI_MAP_SIZE,
      heights: WARI_HEIGHTMAP,
      ground: { size: WARI_GROUND_SIZE, weights: WARI_GROUND, variant: WARI_GROUND_VARIANT },
      rocks: WARI_ROCKS,
    },
    pathCellSize: 1,
    // Moraduchayuq is rebuilt with the mission's acts: the old temple, the works, the patio groups.
    phases: WARI_PHASE_PLAN,
    heritageSince: WARI_HERITAGE_SINCE,
    heritageProxies: [
      // The D-shaped precinct north of its straight wall.
      { id: 'wari_templo_d', x: WARI_TEMPLE_D.x, z: WARI_TEMPLE_D.z - 4.8, w: 21, d: 11, h: 4.2 },
      { id: 'wari_plaza', ...WARI_CITY_ANCHOR, w: 22, d: 18, h: 0.4 },
      { id: 'wari_galeria', ...WARI_ENCLOSURE, w: 25, d: 21, h: 7 },
      { id: 'wari_mural', x: WARI_CITY_ANCHOR.x - 8.3, z: WARI_CITY_ANCHOR.z + 11.5, w: 10.2, d: 0.7, h: 2.6 },
      // The compound turns its long side north-south; the same box covers the old temple.
      { id: 'wari_moraduchayuq', ...WARI_MORADUCHAYUQ, w: 16.5, d: 32.5, h: 6.5 },
      { id: 'wari_cheqo_wasi', ...WARI_CHEQO_WASI, w: 14, d: 10.1, h: 1.6 },
      { id: 'wari_conchopata_d', ...WARI_CONCHOPATA_TEMPLE_D, w: 15, d: 8, h: 3.5 },
      { id: 'wari_cerro_baul', ...WARI_BAUL_ENCLAVE, w: 22, d: 18, h: 6 },
      { id: 'wari_tiahuanaco_sector', ...WARI_BAUL_TIAHUANACO, w: 16, d: 14, h: 5 },
    ],
    // The kit composition around the ceremonial plaza; the same layout derives the blockers.
    blockers: [...wariCityBlockers(), ...citySkirtBlockers('wari_site')],
    simulationCollision: true,
    blockerPadding: wariLength(0.5),
    buildKeepout: [{ x: 0.56, z: 0.45, rx: 0.18, rz: 0.15 }],
    wallCollision: {
      // The Wari kit owns its own merged geometry and blockers; the hidden GLB is no longer loaded.
      meshPatterns: [],
      maxStartYAboveBase: wariLength(1.2),
    },
    walkableCorridor: { width: wariLength(8) },
    terrain: {
      ...DEFAULT_SITE_TERRAIN,
      palette: 'ayacucho_basin',
      // The Ayacucho basin as in Caral: ichu and rock on the puna rims (Poly Haven CC0, terrain-textures.json),
      // desert gravel on the dry basin and at the rims' foot, cobbles in the quebradas and the washes, layered
      // grey rock on the crests and steep faces.
      variants: {
        grass: { slot: 'puna_grass' },
        // The basin's gravel stays warm (ochre earth), unlike Caral's cooled desert.
        dirt: { slot: 'desert_gravel', tint: [1.05, 1.0, 0.9] },
        sand: { slot: 'river_cobbles', tint: [1.0, 1.0, 1.05] },
        rock: { slot: 'layered_rock', tint: [1.0, 1.3, 1.7] },
      },
      // Relief shading as in Caral: gullies and crests on the rims, rock on their steep faces and the basin's
      // ichu broken into green, dry and bare patches.
      shading: { cavity: 1, rockSlope: 1, meadow: 1, broadTone: 1 },
      // The rock meshes take the layered-rock photo, a red sandstone: less red reads as the puna's grey stone.
      rockTint: [0.84, 1.0, 0.96],
      flatNormals: false,
      suppressSnow: true,
    },
    hideNodePatterns: [/Wari_LOD[01]_(Terrain|Apron)/],
  },
  chanca_site: {
    id: 'chanca_site',
    label: 'Pucará chanca de Yahuar Pampa',
    modelName: 'chanca_site',
    hideModel: true,
    style: 'wari',
    // The retired 160 m composition's scale stays for the registry fallback; the kit draws in world metres.
    scale: chancaLength(0.7),
    origin: yahuarPoint(chancaPoint({ x: 112.4, z: 60.8 })),
    anchor: yahuarPoint(chancaPoint({ x: 112.4, z: 60.8 })),
    cameraHeight: chancaLength(48),
    framing: 'site-biased',
    // The Chanca field sampled mirrored east-west so the Chancas come from the west (see `chancaPoint`),
    // stretched over the 320 m pilot map (`YAHUAR_MAP_SIZE`), sculpted with Cusco's relief (`yahuarRelief.ts`:
    // Sacsayhuamán, Carmenca, the platforms) and given eroded hills, rocks and regional paint
    // (`build_yahuar_heightmap.py`). Vilcabamba keeps the authored field on 256 m.
    heightField: {
      size: YAHUAR_HEIGHTMAP_SIZE,
      worldSize: YAHUAR_MAP_SIZE,
      heights: YAHUAR_HEIGHTMAP,
      ground: { size: YAHUAR_GROUND_SIZE, weights: YAHUAR_GROUND, variant: YAHUAR_GROUND_VARIANT },
      rocks: YAHUAR_ROCKS,
    },
    pathCellSize: 1,
    // The Cusco of the mission: the Killke town, the Carmenca pircas, then Pachacútec's House of the Sun.
    phases: YAHUAR_PHASE_PLAN,
    heritageProxies: [
      {
        id: 'chanca_pucara',
        ...CHANCA_CITY_ANCHOR,
        w: 22,
        d: 24,
        h: 8,
      },
      { id: 'cusco_inticancha', ...YAHUAR_INTICANCHA, w: 26, d: 28, h: 5 },
      { id: 'yahuar_carmenca', ...YAHUAR_CARMENCA, w: 14, d: 14, h: 2 },
    ],
    // The kit compositions (the pucará and the pircas; the town and the House of the Sun) derive the blockers.
    blockers: [...chancaCityBlockers(), ...yahuarCuscoBlockers(), ...citySkirtBlockers('chanca_site')],
    simulationCollision: true,
    blockerPadding: chancaLength(0.5),
    buildKeepout: [
      { x: 0.2975, z: 0.38, rx: 0.085, rz: 0.075 },
      // The House of the Sun's terrace and the Carmenca works stay clear of player buildings.
      { x: 0.8, z: 0.6, rx: 0.075, rz: 0.08 },
      { x: 0.543, z: 0.555, rx: 0.05, rz: 0.05 },
    ],
    wallCollision: {
      // The Wari kit owns its own merged geometry and blockers; the hidden GLB is no longer loaded.
      meshPatterns: [],
      maxStartYAboveBase: chancaLength(1.2),
    },
    walkableCorridor: { width: chancaLength(8) },
    terrain: {
      ...DEFAULT_SITE_TERRAIN,
      // The same Cusco valley as Tambotoco's, a few generations later: its palette and regional ground.
      palette: 'cusco_valley',
      pbr: { grass: 'puna_grass', dirt: 'dirt', sand: 'sand', rock: 'rock', snow: 'snow' },
      // Ichu on the hills (the base grass), green grass on the valley floor, scree gravel on the hills and at
      // their foot, cobbles in the washes and gullies, layered grey rock on the crests (Poly Haven CC0).
      variants: {
        grass: { slot: 'caral_grass', tint: [0.95, 1.0, 0.9] },
        dirt: { slot: 'desert_gravel', tint: [1.0, 1.0, 1.0] },
        sand: { slot: 'river_cobbles', tint: [1.0, 1.0, 1.05] },
        rock: { slot: 'layered_rock', tint: [1.0, 1.3, 1.7] },
      },
      // Relief shading as in Caral: gullies and crests on the hills, rock on their steep faces and the
      // valley grass broken into green, dry and bare patches.
      shading: { cavity: 1, rockSlope: 1, wetBank: 1, meadow: 1, broadTone: 1 },
      rockTint: [0.84, 1.0, 0.96],
      // Yahuar's paint is mostly grass (Tambotoco's is ichu and earth): the valley grade's olive push turned it
      // acid yellow-green, so the site takes a quieter grade (measured live). No valley haze either: the town
      // stands on the valley floor and read through a veil.
      grade: { saturation: 0.92, balance: [0.98, 1.0, 0.9] },
      flatNormals: false,
      suppressSnow: true,
    },
  },
  chimu_site: {
    id: 'chimu_site',
    label: 'Conjunto chimú de Chan Chan',
    modelName: 'chimu_site',
    hideModel: true,
    style: 'moche',
    // The retired GLB's scale stays for the registry fallback; the kit draws in world metres.
    scale: 1,
    origin: CHIMU_CITY_ANCHOR,
    anchor: CHIMU_SITE_ANCHOR,
    phases: CHIMU_PHASE_PLAN,
    // The fortress answers once it stands.
    heritageSince: { chimu_paramonga: 'fortaleza' },
    cameraHeight: 90,
    // From the valley of Paramonga, the first goal, down to the army: never over Chan Chan, which is still fog.
    openingSeat: { height: 60, flightSeconds: 4.5, from: { x: 134, z: 300, height: 74 } },
    framing: 'site-biased',
    heightField: {
      size: CHIMU_HEIGHTMAP_SIZE,
      worldSize: CHIMU_HEIGHTMAP_WORLD_SIZE,
      heights: CHIMU_HEIGHTMAP,
      ground: { size: CHIMU_GROUND_SIZE, weights: CHIMU_GROUND, variant: CHIMU_GROUND_VARIANT },
      rocks: CHIMU_ROCKS,
      river: CHIMU_RIVER,
      coast: CHIMU_COAST,
      fords: CHIMU_FORDS,
    },
    pathCellSize: 1,
    heritageProxies: [
      { id: 'chimu_compound', ...CHIMU_CITY_ANCHOR, w: 24, d: 20, h: 11 },
      { id: 'chimu_paramonga', ...CHIMU_FORTRESS, w: 24, d: 20, h: 9 },
    ],
    // The kit composition of the city and the villages; the same layout derives the blockers.
    blockers: chimuCityBlockers(),
    simulationCollision: true,
    blockerPadding: 0.7,
    buildKeepout: [
      {
        x: CHIMU_CITY_ANCHOR.x / CHIMU_MAP_SIZE,
        z: 38 / CHIMU_MAP_SIZE,
        rx: 77 / CHIMU_MAP_SIZE,
        rz: 32 / CHIMU_MAP_SIZE,
      },
    ],
    wallCollision: {
      // The north-coast kit owns its own merged geometry and blockers; the hidden GLB is no longer loaded.
      meshPatterns: [],
      maxStartYAboveBase: 1.6,
    },
    walkableCorridor: { width: 10 },
    terrain: {
      ...DEFAULT_SITE_TERRAIN,
      // The same lower Moche valley as m3: pale grey-beige desert round the green plots.
      palette: 'moche_coast',
      // Regional ground as in Caral and Moche: desert gravel on the plain, river cobbles in the washes and
      // the canal's banks, layered granite on the eastern foothills (Poly Haven CC0, terrain-textures.json).
      variants: {
        dirt: { slot: 'desert_gravel', tint: [0.95, 1.0, 1.1] },
        sand: { slot: 'river_cobbles', tint: [1.0, 1.0, 1.05] },
        rock: { slot: 'layered_rock', tint: [0.95, 1.45, 2.9] },
      },
      // Relief shading as in Moche: gullies and crests on the foothills, rock on their steep faces, wet banks
      // along the canal; the plots are watered, so they stay greener than a dry meadow.
      shading: { cavity: 1, rockSlope: 1, wetBank: 1, meadow: 0.35, broadTone: 1 },
      rockTint: [0.84, 1.0, 0.96],
      flatNormals: false,
      suppressSnow: true,
      pbr: {
        grass: 'grass',
        dirt: 'dirt',
        sand: 'sand',
        rock: 'rock',
        snow: 'snow',
      },
      // The beach: pale sand above a narrow wet strip at the surf.
      beach: { color: '#e2d0a8', height: 2.4, wetHeight: 0.4 },
      // The Pacific as off Moche: smooth swell, wind ripples, whitecaps and surf on the beach.
      water: {
        deep: '#123646',
        shallow: '#3f7c78',
        sheen: 0.08,
        foam: 0.5,
        fog: 0.3,
        refraction: 0.2,
        surf: 1,
        seaDetail: 1,
        river: { ...CHIMU_RIVER, deep: '#3d4a3e', shallow: '#8a8364', speed: 1.0 },
      },
    },
  },
  colonial_site: {
    id: 'colonial_site',
    label: 'Plaza y templo colonial del Cusco',
    modelName: 'colonial_site',
    hideModel: true,
    style: 'colonial',
    // The 192 m composition is scaled by 4/3 into the 256 m transect; the model, proxies and blockers
    // scale with it so the church still covers its plaza.
    scale: colonialLength(0.65),
    origin: COLONIAL_SITE_POINT,
    anchor: COLONIAL_SITE_POINT,
    cameraHeight: colonialLength(52),
    framing: 'site-biased',
    heightField: {
      size: COLONIAL_HEIGHTMAP_SIZE,
      worldSize: COLONIAL_HEIGHTMAP_WORLD_SIZE,
      heights: COLONIAL_HEIGHTMAP,
      ground: { size: COLONIAL_GROUND_SIZE, weights: COLONIAL_GROUND },
    },
    // The rebellion's works by phase (`tupacWorks.ts`): the provisions at Tungasuca, then the siege parapets.
    phases: TUPAC_PHASE_PLAN,
    heritageSince: { tupac_trincheras: 'cerco_obras' },
    pathCellSize: 1,
    heritageProxies: [
      {
        id: 'colonial_church',
        ...COLONIAL_SITE_POINT,
        // The drawn cathedral (nave 24.9 x 13.4 m and its tower) sets the pick volume.
        w: 25,
        d: 13.5,
        h: 15,
      },
      { id: 'tupac_viveres', ...TUPAC_VIVERES, w: 6.6, d: 5.6, h: 2.5 },
      // The parapet line runs north-south across the road, its ditches in front.
      { id: 'tupac_trincheras', x: TUPAC_TRINCHERA_GATE.x - 1.5, z: TUPAC_TRINCHERA_GATE.z, w: 8, d: 30, h: 1.6 },
    ],
    // The kit composition around this anchor (the plaza stays open) and the rebellion's works.
    blockers: [
      ...colonialCityBlockers(COLONIAL_SITE_POINT),
      ...tupacWorksBlockers(),
      ...citySkirtBlockers('colonial_site'),
    ],
    simulationCollision: true,
    blockerPadding: colonialLength(0.5),
    // The city, the provisions at Tungasuca and the siege line.
    buildKeepout: [
      { x: 0.298, z: 0.38, rx: 0.1, rz: 0.11 },
      { x: 0.758, z: 0.752, rx: 0.02, rz: 0.022 },
      { x: 0.52, z: 0.492, rx: 0.025, rz: 0.06 },
    ],
    wallCollision: {
      meshPatterns: [/colonial/i],
      maxStartYAboveBase: 1.2,
    },
    walkableCorridor: { width: colonialLength(8) },
    terrain: {
      ...DEFAULT_SITE_TERRAIN,
      flatNormals: true,
      suppressSnow: true,
    },
  },
  independence_site: {
    id: 'independence_site',
    label: 'Capilla y campamento de la pampa de Ayacucho',
    modelName: 'independence_site',
    hideModel: true,
    style: 'independence',
    scale: independenceLength(0.65),
    origin: INDEPENDENCE_CITY_ANCHOR,
    anchor: INDEPENDENCE_CITY_ANCHOR,
    cameraHeight: independenceLength(54),
    framing: 'site-biased',
    heightField: {
      size: INDEPENDENCE_HEIGHTMAP_SIZE,
      worldSize: INDEPENDENCE_HEIGHTMAP_WORLD_SIZE,
      heights: INDEPENDENCE_HEIGHTMAP,
      ground: { size: INDEPENDENCE_GROUND_SIZE, weights: INDEPENDENCE_GROUND },
    },
    pathCellSize: 1,
    // The army's works by act: the rations, the review camp at Rancas (Act I's work turn), the bivouac's
    // firewood on the pampa (Act III) and the bivouac standing (Act III's work turn).
    phases: AYACUCHO_PHASE_PLAN,
    heritageProxies: [
      {
        id: 'independence_chapel',
        x: INDEPENDENCE_CHAPEL_ANCHOR.x,
        z: INDEPENDENCE_CHAPEL_ANCHOR.z,
        w: 14.8,
        d: 9.3,
        h: 11.6,
      },
      { id: 'rancas_viveres', ...RANCAS_VIVERES, w: 6.6, d: 5.6, h: 2.5 },
      { id: 'quinua_vivac', ...QUINUA_VIVAC, w: 5.6, d: 6.6, h: 2.5 },
    ],
    heritageSince: { quinua_vivac: 'vivac_obras' },
    blockers: [...independenceCityBlockers(), ...ayacuchoWorksBlockers()],
    simulationCollision: true,
    blockerPadding: independenceLength(0.5),
    buildKeepout: [
      { x: 0.702, z: 0.63, rx: 0.065, rz: 0.065 },
      { x: RANCAS_VIVERES.x / 256, z: RANCAS_VIVERES.z / 256, rx: 0.02, rz: 0.022 },
      { x: RANCAS_CAMP.x / 256, z: RANCAS_CAMP.z / 256, rx: 0.06, rz: 0.06 },
      { x: (QUINUA_VIVAC.x - 3) / 256, z: QUINUA_VIVAC.z / 256, rx: 0.035, rz: 0.04 },
    ],
    wallCollision: {
      meshPatterns: [],
      maxStartYAboveBase: independenceLength(1.2),
    },
    walkableCorridor: { width: independenceLength(8) },
    terrain: {
      ...DEFAULT_SITE_TERRAIN,
      flatNormals: true,
      suppressSnow: true,
    },
  },
  arica_site: {
    id: 'arica_site',
    label: 'Terraza portuaria y batería de Arica',
    modelName: 'arica_site',
    hideModel: true,
    style: 'republic',
    // The kit is modelled in game metres; the site point is the 256 m transect anchor.
    scale: aricaLength(0.8),
    origin: ARICA_SITE_POINT,
    anchor: ARICA_SITE_POINT,
    // With the site-biased +10 the opening settles at 64, close to the other campaigns' 54-60 (it was 74:
    // the garrison read as specks under the Morro).
    cameraHeight: 54,
    framing: 'site-biased',
    heightField: {
      size: ARICA_HEIGHTMAP_SIZE,
      worldSize: ARICA_HEIGHTMAP_WORLD_SIZE,
      heights: ARICA_HEIGHTMAP,
      ground: { size: ARICA_GROUND_SIZE, weights: ARICA_GROUND },
    },
    pathCellSize: 1,
    heritageProxies: [
      {
        id: 'arica_battery',
        x: ARICA_BATTERY_ANCHOR.x,
        z: ARICA_BATTERY_ANCHOR.z,
        w: aricaLength(6),
        d: aricaLength(10),
        h: aricaLength(4.5),
      },
      { id: 'arica_fuertes', ...ARICA_EAST_WORKS, w: 16, d: 12, h: 2 },
      { id: 'arica_morro', ...ARICA_MORRO_WORKS, w: 14, d: 12, h: 2 },
    ],
    // The garrison's works by act: the eastern forts' parapets (Act I), the Morro's last line (Act III).
    phases: ARICA_PHASE_PLAN,
    heritageSince: { arica_morro: 'morro_obras' },
    blockers: [...aricaCityBlockers(), ...aricaWorksBlockers()],
    simulationCollision: true,
    blockerPadding: aricaLength(0.5),
    buildKeepout: [
      { x: 0.702, z: 0.38, rx: 0.08, rz: 0.07 },
      { x: ARICA_EAST_WORKS.x / 256, z: ARICA_EAST_WORKS.z / 256, rx: 0.07, rz: 0.08 },
      { x: ARICA_MORRO_WORKS.x / 256, z: ARICA_MORRO_WORKS.z / 256, rx: 0.06, rz: 0.06 },
    ],
    wallCollision: {
      meshPatterns: [],
      maxStartYAboveBase: 1.2,
    },
    walkableCorridor: { width: aricaLength(8) },
    terrain: {
      ...DEFAULT_SITE_TERRAIN,
      flatNormals: true,
      suppressSnow: true,
      // The Arica transect is bare gravel and sand under the Morro; no turf.
      dryGround: { amount: 0.85, sand: 0.9, dirt: 0.5 },
    },
  },
  // Callao (1824–1826): the Arica battery GLB is kept as a registry fallback, and the Republican kit
  // draws the Real Felipe curtains, bastions and magazine.
  real_felipe_site: {
    id: 'real_felipe_site',
    label: 'Fortaleza del Real Felipe y el Callao',
    modelName: 'arica_site',
    hideModel: true,
    style: 'republic',
    scale: aricaLength(0.8),
    origin: REAL_FELIPE_CITY_ANCHOR,
    anchor: REAL_FELIPE_CITY_ANCHOR,
    cameraHeight: 64,
    framing: 'site-biased',
    heightField: {
      size: ARICA_HEIGHTMAP_SIZE,
      worldSize: ARICA_HEIGHTMAP_WORLD_SIZE,
      heights: ARICA_HEIGHTMAP,
      ground: { size: ARICA_GROUND_SIZE, weights: ARICA_GROUND },
    },
    pathCellSize: 1,
    // Salom's works by act: the Bellavista battery (Act II), then the covered way and the advanced battery (Act III).
    phases: REAL_FELIPE_PHASE_PLAN,
    heritageProxies: [
      { id: 'bellavista_bateria', ...REAL_FELIPE_BATTERY_A, w: 14, d: 14, h: 2 },
      { id: 'callao_bateria_avanzada', ...REAL_FELIPE_BATTERY_B, w: 14, d: 14, h: 2 },
    ],
    heritageSince: { callao_bateria_avanzada: 'zapa_1' },
    blockers: [...realFelipeCityBlockers(), ...realFelipeWorksBlockers()],
    simulationCollision: true,
    blockerPadding: aricaLength(0.5),
    buildKeepout: [
      { x: 0.702, z: 0.38, rx: 0.08, rz: 0.07 },
      { x: SANTA_ROSA_ANCHOR.x / 256, z: SANTA_ROSA_ANCHOR.z / 256, rx: 0.06, rz: 0.06 },
      // The covered way, from the Bellavista battery to the head of the sap.
      { x: 184 / 256, z: 148 / 256, rx: 0.06, rz: 0.07 },
      { x: REAL_FELIPE_BATTERY_A.x / 256, z: REAL_FELIPE_BATTERY_A.z / 256, rx: 0.06, rz: 0.06 },
      { x: REAL_FELIPE_BATTERY_B.x / 256, z: REAL_FELIPE_BATTERY_B.z / 256, rx: 0.06, rz: 0.06 },
    ],
    wallCollision: {
      meshPatterns: [],
      maxStartYAboveBase: 1.2,
    },
    walkableCorridor: { width: aricaLength(8) },
    terrain: {
      ...DEFAULT_SITE_TERRAIN,
      flatNormals: true,
      suppressSnow: true,
    },
  },
  // Tarapacá (1879): the site moved to the village in the quebrada. The Arica GLB is not loaded; the
  // Republican kit draws the adobe village, the crest and the Pachica hamlet on this heightfield.
  tarapaca_site: {
    id: 'tarapaca_site',
    label: 'Quebrada y pueblo de Tarapacá',
    modelName: 'arica_site',
    hideModel: true,
    style: 'republic',
    scale: aricaLength(0.8),
    origin: TARAPACA_CITY_ANCHOR,
    anchor: TARAPACA_CITY_ANCHOR,
    cameraHeight: 56,
    framing: 'site-biased',
    heightField: {
      size: ARICA_HEIGHTMAP_SIZE,
      worldSize: ARICA_HEIGHTMAP_WORLD_SIZE,
      heights: ARICA_HEIGHTMAP,
      ground: { size: ARICA_GROUND_SIZE, weights: ARICA_GROUND },
    },
    pathCellSize: 1,
    // The army's works by act: the rancho in the midday pause (Act III), the retreat's loads (Act IV).
    phases: TARAPACA_PHASE_PLAN,
    heritageProxies: [
      { id: 'tarapaca_rancho', ...TARAPACA_RANCHO, w: 12, d: 10, h: 2 },
      { id: 'tarapaca_convoy', ...TARAPACA_CONVOY, w: 14, d: 10, h: 2 },
    ],
    heritageSince: { tarapaca_rancho: 'rancho_obras', tarapaca_convoy: 'convoy_obras' },
    // The village is the battlefield: its plaza and the east street stay walkable so both lines can
    // close and fight; the houses, chapel, corral, parapet and outcrops block from the same layout.
    blockers: [...tarapacaCityBlockers(), ...citySkirtBlockers('tarapaca_site'), ...tarapacaWorksBlockers()],
    simulationCollision: true,
    blockerPadding: 0.5,
    buildKeepout: [
      ...TARAPACA_BUILD_KEEPOUT,
      { x: TARAPACA_RANCHO.x / 256, z: (TARAPACA_RANCHO.z - 5) / 256, rx: 0.06, rz: 0.06 },
      { x: TARAPACA_CONVOY.x / 256, z: TARAPACA_CONVOY.z / 256, rx: 0.06, rz: 0.05 },
    ],
    wallCollision: { meshPatterns: [], maxStartYAboveBase: 1.2 },
    walkableCorridor: { width: aricaLength(8) },
    terrain: { ...DEFAULT_SITE_TERRAIN, palette: 'atacama', flatNormals: true, suppressSnow: true },
  },
  // La Breña (1882–1883) draws its sierra camp from the Independence kit on the same Ayacucho heightfield.
  brena_site: {
    id: 'brena_site',
    label: 'Sierra central y campamento de la Breña',
    modelName: 'independence_site',
    hideModel: true,
    style: 'independence',
    scale: independenceLength(0.65),
    origin: BRENA_CITY_ANCHOR,
    anchor: BRENA_CITY_ANCHOR,
    cameraHeight: independenceLength(54),
    framing: 'site-biased',
    heightField: {
      size: INDEPENDENCE_HEIGHTMAP_SIZE,
      worldSize: INDEPENDENCE_HEIGHTMAP_WORLD_SIZE,
      heights: INDEPENDENCE_HEIGHTMAP,
      ground: { size: INDEPENDENCE_GROUND_SIZE, weights: INDEPENDENCE_GROUND },
    },
    pathCellSize: 1,
    // The resistance's works by act: the galgas above the pass (Act II), the communities' depot (Act IV).
    phases: BRENA_PHASE_PLAN,
    heritageProxies: [
      { id: 'brena_galgas', ...BRENA_GALGAS, w: 14, d: 8, h: 2 },
      { id: 'brena_acopio', ...BRENA_ACOPIO, w: 22, d: 12, h: 2 },
    ],
    heritageSince: { brena_galgas: 'galgas_obras', brena_acopio: 'acopio_obras' },
    blockers: [...brenaCityBlockers(), ...brenaWorksBlockers()],
    simulationCollision: true,
    blockerPadding: independenceLength(0.5),
    // The mission overrides this with its Concepción keepout (0.6); this default covers the camp.
    buildKeepout: [{ x: 0.702, z: 0.37, rx: 0.065, rz: 0.065 }],
    wallCollision: { meshPatterns: [], maxStartYAboveBase: independenceLength(1.2) },
    walkableCorridor: { width: independenceLength(8) },
    terrain: { ...DEFAULT_SITE_TERRAIN, flatNormals: true, suppressSnow: true },
  },
  cusco_inca_site: {
    id: 'cusco_inca_site',
    label: 'Cusco incaico y Quipaipan',
    modelName: 'cusco_inca_site',
    // The 192 m composition is scaled by 4/3 into the 256 m transect; the model, proxies and blockers
    // scale with it so the ushnu still covers its plaza.
    scale: cuscoIncaLength(0.7),
    origin: cuscoIncaPoint({ x: 124.8, z: 130.6 }),
    anchor: cuscoIncaPoint({ x: 124.8, z: 130.6 }),
    cameraHeight: cuscoIncaLength(58),
    framing: 'site-biased',
    // Cusco en llamas (`m_cusco_1536`) supplies its own field; the city is the shared composition plus Manco's
    // qollqas and the siege barricades by phase (`cusco1536Works.ts`).
    phases: CUSCO_1536_PHASE_PLAN,
    heritageSince: { cusco_pircas: 'pircas_obras' },
    pathCellSize: 1,
    heritageProxies: [
      {
        id: 'cusco_ushnu',
        // The drawn ushnu is the 20 x 15 m kit piece at 3/4: its pick volume matches the model, not the
        // old full-size footprint that stuck ~1 m out and 3 m up.
        ...cuscoIncaPoint({ x: 124.8, z: 130.6 }),
        w: cuscoIncaLength(11.4),
        d: cuscoIncaLength(8.55),
        h: cuscoIncaLength(3.9),
      },
      // The qollqa row faces west (its long side runs north-south); the barricade line runs north-south across
      // the road, its pits in front.
      { id: 'cusco_qollqas', ...CUSCO_1536_QOLLQAS, w: 5.6, d: 23.6, h: 4.7 },
      // The barricade line runs north-south along z, its pits east: the pick volume covers the walls and the
      // pit field, not a cross-street band.
      { id: 'cusco_pircas', x: CUSCO_1536_PIRCA_GATE.x + 1.5, z: CUSCO_1536_PIRCA_GATE.z, w: 8, d: 30, h: 1.6 },
    ],
    // Every building of the Blender composition (cuscoCity.ts), from the same layout the renderer bakes.
    blockers: [...CUSCO_CITY_BLOCKERS, ...cusco1536WorksBlockers(), ...citySkirtBlockers('cusco_inca_site')],
    simulationCollision: true,
    blockerPadding: 0.4,
    // The 320 m frame of `m_cusco_1536` (which repeats them in its own layout): the city, the qollqa
    // terrace by the camp and the barricade line. Only this mission runs on the site.
    buildKeepout: [
      { x: 0.52, z: 0.544, rx: 0.064, rz: 0.054 },
      { x: 0.263, z: 0.6, rx: 0.024, rz: 0.046 },
      { x: 0.35, z: 0.588, rx: 0.034, rz: 0.054 },
    ],
    wallCollision: {
      meshPatterns: [/cusco/i],
      maxStartYAboveBase: cuscoIncaLength(1.2),
    },
    walkableCorridor: { width: cuscoIncaLength(8) },
    terrain: {
      ...DEFAULT_SITE_TERRAIN,
      flatNormals: true,
      suppressSnow: true,
    },
  },
  quipaipan_site: {
    id: 'quipaipan_site',
    label: 'Huanacu-pampa, Quiuipay y el Cusco incaico',
    modelName: 'cusco_inca_site',
    // The shared Cusco composition, moved as a whole to the north-east of the civil war's 320 m map
    // (`quipaipanCamp.ts`): the model, proxies and blockers keep its 4/3 scale round the new plaza.
    scale: cuscoIncaLength(0.7),
    origin: { ...QUIPAIPAN_CUSCO },
    anchor: { ...QUIPAIPAN_CUSCO },
    cameraHeight: cuscoIncaLength(58),
    framing: 'site-biased',
    // La Guerra Civil's own copy of the Cusco site: the same city, plus the army's qollqas and the
    // houses of Quiuipay by phase. `m_cusco_1536` has its own works on `cusco_inca_site`.
    phases: QUIPAIPAN_PHASE_PLAN,
    pathCellSize: 1,
    heritageProxies: [
      {
        id: 'cusco_ushnu',
        // The drawn ushnu is the 20 x 15 m kit piece at 3/4: its pick volume matches the model.
        ...QUIPAIPAN_CUSCO,
        w: cuscoIncaLength(11.4),
        d: cuscoIncaLength(8.55),
        h: cuscoIncaLength(3.9),
      },
      // The qollqa row faces west (its long side runs north-south); the houses are one walled compound.
      { id: 'quipaipan_qollqas', ...QUIPAIPAN_QOLLQAS, w: 5.6, d: 23.6, h: 4.7 },
      { id: 'quiuipay', ...QUIPAIPAN_QUIUIPAY, w: 26, d: 20, h: 5.7 },
    ],
    // Every building of the moved city, from the same layout the renderer bakes, and the army's works.
    blockers: [...quipaipanCityBlockers(), ...quipaipanWorksBlockers(), ...citySkirtBlockers('quipaipan_site')],
    simulationCollision: true,
    blockerPadding: 0.4,
    // The battle line on Huanacu-pampa, the qollqa terrace and the houses of Quiuipay with their gateway.
    buildKeepout: [
      { x: QUIPAIPAN_FIELD.x / QUIPAIPAN_MAP_SIZE, z: QUIPAIPAN_FIELD.z / QUIPAIPAN_MAP_SIZE, rx: 0.07, rz: 0.06 },
      {
        x: (QUIPAIPAN_QOLLQAS.x - 4) / QUIPAIPAN_MAP_SIZE,
        z: QUIPAIPAN_QOLLQAS.z / QUIPAIPAN_MAP_SIZE,
        rx: 0.03,
        rz: 0.045,
      },
      {
        x: QUIPAIPAN_QUIUIPAY.x / QUIPAIPAN_MAP_SIZE,
        z: (QUIPAIPAN_QUIUIPAY.z + 6) / QUIPAIPAN_MAP_SIZE,
        rx: 0.05,
        rz: 0.05,
      },
    ],
    wallCollision: {
      meshPatterns: [/cusco/i],
      maxStartYAboveBase: cuscoIncaLength(1.2),
    },
    walkableCorridor: { width: cuscoIncaLength(8) },
    terrain: {
      ...DEFAULT_SITE_TERRAIN,
      palette: 'cusco_valley',
      pbr: { grass: 'puna_grass', dirt: 'dirt', sand: 'sand', rock: 'rock', snow: 'snow' },
      // Ichu on the hills (the base grass), green grass on the pampa floor, scree gravel on the hills and at
      // their foot, cobbles in the arroyo and the gullies, layered grey rock on the crests (Poly Haven CC0).
      variants: {
        grass: { slot: 'caral_grass', tint: [0.95, 1.0, 0.9] },
        dirt: { slot: 'desert_gravel', tint: [1.0, 1.0, 1.0] },
        sand: { slot: 'river_cobbles', tint: [1.0, 1.0, 1.05] },
        rock: { slot: 'layered_rock', tint: [1.0, 1.3, 1.7] },
      },
      shading: { cavity: 1, rockSlope: 1, wetBank: 1, meadow: 1, broadTone: 1 },
      rockTint: [0.84, 1.0, 0.96],
      // The pampa is mostly grass, like Yahuar Pampa's: the valley grade's olive push turns it acid
      // yellow-green, so it takes the same quieter grade (measured live).
      grade: { saturation: 0.92, balance: [0.98, 1.0, 0.9] },
      flatNormals: false,
      suppressSnow: true,
      // The Cotabamba: a cold Andean river, green-grey over its cobbles, running fast round Huanacu-pampa.
      water: {
        deep: '#204a4a',
        shallow: '#4f7d72',
        sheen: 0.12,
        foam: 0.12,
        fog: 0.25,
        refraction: 0.15,
        river: {
          path: QUIPAIPAN_RIVER_PATH,
          halfWidth: QUIPAIPAN_RIVER_HALF_WIDTH,
          deep: '#24453f',
          shallow: '#6f8a78',
          speed: 1.4,
        },
      },
    },
  },
  // 1814 Cusco reuses the colonial plaza model on a new 256 m Cusco–Umachiri transect
  // (scripts/build_junta_heightmap.py). The temple is the Junta's cabildo card.
  cusco_junta_site: {
    id: 'cusco_junta_site',
    label: 'Cusco y el camino de Umachiri',
    modelName: 'colonial_site',
    hideModel: true,
    style: 'colonial',
    scale: 0.65,
    origin: { ...CUSCO_COLONIAL.center },
    anchor: { ...CUSCO_COLONIAL.center },
    cameraHeight: 56,
    framing: 'site-biased',
    heightField: {
      size: JUNTA_HEIGHTMAP_SIZE,
      worldSize: JUNTA_HEIGHTMAP_WORLD_SIZE,
      heights: JUNTA_HEIGHTMAP,
      ground: { size: JUNTA_GROUND_SIZE, weights: JUNTA_GROUND },
      river: { path: JUNTA_RIVER_PATH, halfWidth: JUNTA_RIVER_HALF_WIDTH },
      // The crossing at Umachiri keeps the Lalli walkable on the campaign route.
      fords: [{ z: 200, halfWidth: 12 }],
    },
    pathCellSize: 1,
    heritageProxies: [
      { id: 'colonial_church', x: CUSCO_COLONIAL.center.x, z: CUSCO_COLONIAL.center.z, w: 25, d: 13.5, h: 15 },
      // The cabildo south of the plaza, the same placement the colonial kit draws (`colonialCity.ts`).
      {
        id: 'cusco_cabildo_1814',
        x: CUSCO_COLONIAL.center.x,
        z: CUSCO_COLONIAL.center.z + 18.5,
        w: 16,
        d: 9,
        h: 8,
      },
      { id: 'junta_viveres', ...JUNTA_VIVERES, w: 6.6, d: 5.6, h: 2.5 },
      // The battery runs north-south on the west bank of the Llalli, facing the ford.
      { id: 'junta_bateria', x: JUNTA_BATERIA.x + 0.5, z: JUNTA_BATERIA.z, w: 4, d: 23, h: 1.6 },
    ],
    // The city stands from the start; the Junta's works follow the acts (`juntaWorks.ts`).
    phases: JUNTA_PHASE_PLAN,
    heritageSince: { junta_bateria: 'bateria_obras' },
    blockers: [
      ...colonialCityBlockers(CUSCO_COLONIAL.center, 'ciudad'),
      ...colonialHouseBlockers(CUSCO_COLONIAL, 'ciudad'),
      ...juntaWorksBlockers(),
      ...citySkirtBlockers('cusco_junta_site'),
    ],
    simulationCollision: true,
    blockerPadding: 0.5,
    // The city, the expedition ramada and the Umachiri battery.
    buildKeepout: [
      { x: 72 / 256, z: 58 / 256, rx: 0.1, rz: 0.11 },
      { x: JUNTA_VIVERES.x / 256, z: JUNTA_VIVERES.z / 256, rx: 0.02, rz: 0.022 },
      { x: JUNTA_BATERIA.x / 256, z: JUNTA_BATERIA.z / 256, rx: 0.025, rz: 0.055 },
    ],
    wallCollision: {
      meshPatterns: [/colonial/i],
      maxStartYAboveBase: 1.2,
    },
    walkableCorridor: { width: 8 },
    terrain: {
      ...DEFAULT_SITE_TERRAIN,
      flatNormals: true,
      suppressSnow: true,
      // The Cusco basin (5.7 m) reads wet, the altiplano (4.0 m) reads as puna grass.
      moisture: { valleyHeight: 7.6, valleyRange: 3.4, bankStart: 0.12, bankRange: 0.1 },
      water: { deep: '#1c3a44', shallow: '#4f7a74', sheen: 0.12, foam: 0.1, fog: 0.22, refraction: 0.15, grid: 64 },
    },
  },
  // Lima (1535) reuses the colonial plaza/church model on a new 256 m coast transect.
  lima_site: {
    id: 'lima_site',
    label: 'La Ciudad de los Reyes y el Rímac',
    modelName: 'colonial_site',
    hideModel: true,
    style: 'colonial',
    modelSince: 'ciudad',
    scale: 0.65,
    origin: { ...LIMA_SITE_ORIGIN },
    anchor: { ...LIMA_SITE_ORIGIN },
    cameraHeight: 56,
    framing: 'site-biased',
    heightField: {
      size: LIMA_HEIGHTMAP_SIZE,
      worldSize: LIMA_HEIGHTMAP_WORLD_SIZE,
      heights: LIMA_HEIGHTMAP,
      ground: { size: LIMA_GROUND_SIZE, weights: LIMA_GROUND },
      river: { path: LIMA_RIVER_PATH, halfWidth: LIMA_RIVER_HALF_WIDTH },
    },
    pathCellSize: 1,
    // The founding (`m_lima`): the traced plaza, the city going up (Act I's work turn) and the city standing
    // (Act II's last turn).
    phases: { phases: ['traza', 'obras', 'ciudad'], initial: 'traza' },
    heritageProxies: [{ id: 'lima_plaza', x: LIMA_SITE_ORIGIN.x, z: LIMA_SITE_ORIGIN.z, w: 12, d: 10, h: 6 }],
    blockers: [
      ...colonialCityBlockers(LIMA_SITE_ORIGIN, 'ciudad', { works: 'obras' }),
      ...colonialHouseBlockers(LIMA_COLONIAL, 'ciudad'),
      ...citySkirtBlockers('lima_site'),
    ],
    simulationCollision: true,
    blockerPadding: 0.5,
    buildKeepout: [{ x: LIMA_SITE_ORIGIN.x / 256, z: LIMA_SITE_ORIGIN.z / 256, rx: 0.1, rz: 0.11 }],
    wallCollision: {
      meshPatterns: [/colonial/i],
      maxStartYAboveBase: 1.2,
    },
    walkableCorridor: { width: 8 },
    terrain: {
      ...DEFAULT_SITE_TERRAIN,
      flatNormals: true,
      suppressSnow: true,
      // The Rímac valley: irrigated plots and the river banks stay green, the rest is the pale desert of the
      // coast (the painted ground read as turf); a lighter grade than the central coast's, warm sand.
      dryGround: { amount: 0.85, sand: 0.9, dirt: 0.3 },
      grade: { saturation: 0.9, balance: [1.02, 1, 1.2] },
      moisture: { valleyHeight: 6.2, valleyRange: 3.2, bankStart: 0.12, bankRange: 0.1 },
      water: { deep: '#0f2a2e', shallow: '#2a5652', sheen: 0.15, foam: 0.12, fog: 0.3, refraction: 0.2 },
    },
  },
  // El cerco de Lima (1821): the built city, the Callao and its forts on their own 320 m valley.
  lima_1821_site: {
    id: 'lima_1821_site',
    label: 'Lima, el Callao y el valle del Rímac',
    modelName: 'colonial_site',
    hideModel: true,
    style: 'colonial',
    scale: 0.65,
    origin: { ...LIMA_1821_CITY },
    anchor: { ...LIMA_1821_CITY },
    cameraHeight: 56,
    framing: 'site-biased',
    heightField: LIMA1821_HEIGHTFIELD,
    pathCellSize: 1,
    // The battery on the royal road, going up (Act IV) and standing (Act V).
    phases: { phases: [...LIMA_1821_PHASES], initial: 'ciudad' },
    heritageProxies: [
      { id: 'lima_plaza', x: LIMA_1821_CITY.x, z: LIMA_1821_CITY.z, w: 12, d: 10, h: 6 },
      { id: 'lima_bateria_callao', x: LIMA_1821_SITIO.x, z: LIMA_1821_SITIO.z, w: 7, d: 34, h: 1.8 },
    ],
    heritageSince: { lima_bateria_callao: 'sitio_obras' },
    blockers: [
      ...colonialCityBlockers(LIMA_1821_CITY, 'ciudad'),
      ...colonialHouseBlockers(LIMA_1821_COLONIAL, 'ciudad'),
      ...citySkirtBlockers('lima_1821_site'),
      ...lima1821WorksBlockers(),
    ],
    simulationCollision: true,
    blockerPadding: 0.5,
    buildKeepout: [
      { x: LIMA_1821_CITY.x / LIMA_1821_SIZE, z: LIMA_1821_CITY.z / LIMA_1821_SIZE, rx: 0.08, rz: 0.088 },
      { x: LIMA_1821_FORT.x / LIMA_1821_SIZE, z: LIMA_1821_FORT.z / LIMA_1821_SIZE, rx: 0.08, rz: 0.08 },
      { x: (LIMA_1821_SITIO.x + 2) / LIMA_1821_SIZE, z: LIMA_1821_SITIO.z / LIMA_1821_SIZE, rx: 0.03, rz: 0.075 },
    ],
    wallCollision: {
      meshPatterns: [/colonial/i],
      maxStartYAboveBase: 1.2,
    },
    walkableCorridor: { width: 8 },
    terrain: {
      ...DEFAULT_SITE_TERRAIN,
      flatNormals: true,
      suppressSnow: true,
      // The Rímac valley: irrigated plots and the river banks stay green, the rest is the pale desert of the
      // coast (the painted ground read as turf); a lighter grade than the central coast's, warm sand.
      dryGround: { amount: 0.85, sand: 0.9, dirt: 0.3 },
      grade: { saturation: 0.9, balance: [1.02, 1, 1.2] },
      moisture: { valleyHeight: 6.2, valleyRange: 3.2, bankStart: 0.12, bankRange: 0.1 },
      water: { deep: '#0f2a2e', shallow: '#2a5652', sheen: 0.15, foam: 0.12, fog: 0.3, refraction: 0.2 },
    },
  },
  // Miraflores (1881) draws the Republican village kit; the redoubts are the player's forts at the
  // objective nodes. The Lima Plaza Mayor proxy is deliberately absent: it belongs to Lima.
  miraflores_site: {
    id: 'miraflores_site',
    label: 'Lima y la línea de Miraflores',
    modelName: 'colonial_site',
    hideModel: true,
    // The 1881 village the redoubts defended: the Republican kit, not the Lima Plaza Mayor.
    style: 'republic',
    scale: 0.65,
    origin: { ...LIMA_SITE_ORIGIN },
    anchor: { ...LIMA_SITE_ORIGIN },
    cameraHeight: 56,
    framing: 'site-biased',
    heightField: {
      size: LIMA_HEIGHTMAP_SIZE,
      worldSize: LIMA_HEIGHTMAP_WORLD_SIZE,
      heights: LIMA_HEIGHTMAP,
      ground: { size: LIMA_GROUND_SIZE, weights: LIMA_GROUND },
      river: { path: LIMA_RIVER_PATH, halfWidth: LIMA_RIVER_HALF_WIDTH },
    },
    pathCellSize: 1,
    // The defenders' works by act: the trench in the truce (Act II), the field ambulance (Act IV).
    phases: MIRAFLORES_PHASE_PLAN,
    heritageProxies: [
      { id: 'miraflores_trinchera', ...MIRAFLORES_TRINCHERA, w: 30, d: 6, h: 2 },
      { id: 'miraflores_ambulancia', ...MIRAFLORES_AMBULANCIA, w: 18, d: 16, h: 2 },
    ],
    heritageSince: { miraflores_trinchera: 'trinchera_obras', miraflores_ambulancia: 'ambulancia_obras' },
    blockers: [...mirafloresCityBlockers(), ...citySkirtBlockers('miraflores_site'), ...mirafloresWorksBlockers()],
    simulationCollision: true,
    blockerPadding: 0.5,
    buildKeepout: [
      { x: LIMA_SITE_ORIGIN.x / 256, z: LIMA_SITE_ORIGIN.z / 256, rx: 0.1, rz: 0.11 },
      { x: MIRAFLORES_TRINCHERA.x / 256, z: MIRAFLORES_TRINCHERA.z / 256, rx: 0.07, rz: 0.03 },
      { x: MIRAFLORES_AMBULANCIA.x / 256, z: (MIRAFLORES_AMBULANCIA.z - 4) / 256, rx: 0.05, rz: 0.05 },
    ],
    wallCollision: { meshPatterns: [/colonial/i], maxStartYAboveBase: 1.2 },
    walkableCorridor: { width: 8 },
    terrain: {
      ...DEFAULT_SITE_TERRAIN,
      flatNormals: true,
      suppressSnow: true,
      // The Rímac valley: irrigated plots and the river banks stay green, the rest is the pale desert of the
      // coast (the painted ground read as turf); a lighter grade than the central coast's, warm sand.
      dryGround: { amount: 0.85, sand: 0.9, dirt: 0.3 },
      grade: { saturation: 0.9, balance: [1.02, 1, 1.2] },
      moisture: { valleyHeight: 6.2, valleyRange: 3.2, bankStart: 0.12, bankRange: 0.1 },
      water: { deep: '#0f2a2e', shallow: '#2a5652', sheen: 0.15, foam: 0.12, fog: 0.3, refraction: 0.2 },
    },
  },
  // Vilcabamba (1572): the Chanca hillfort GLB is kept as a registry fallback but not loaded; the
  // mission draws a low cloud-forest platform and longhouses (Espíritu Pampa has no surveyed field here).
  vilcabamba_site: {
    id: 'vilcabamba_site',
    label: 'Vilcabamba y Huayna Pucará',
    modelName: 'chanca_site',
    hideModel: true,
    style: 'wari',
    scale: 1,
    origin: { x: 180, z: 97 },
    anchor: { x: 180, z: 97 },
    cameraHeight: 50,
    framing: 'site-biased',
    heightField: {
      size: CHANCA_HEIGHTMAP_SIZE,
      worldSize: CHANCA_HEIGHTMAP_WORLD_SIZE,
      heights: CHANCA_HEIGHTMAP,
      ground: { size: CHANCA_GROUND_SIZE, weights: CHANCA_GROUND },
    },
    // The court's works by phase (`vilcabambaWorks.ts`): the galgas on the ridge, then the cargo for the flight.
    phases: VILCABAMBA_PHASE_PLAN,
    heritageSince: { vilcabamba_fardos: 'carga' },
    pathCellSize: 1,
    heritageProxies: [
      // The parapet faces north; the heaps behind it are part of the pick volume.
      { id: 'vilcabamba_galgas', x: VILCABAMBA_GALGAS.x, z: VILCABAMBA_GALGAS.z + 0.9, w: 12, d: 3.4, h: 1.5 },
      { id: 'vilcabamba_fardos', ...VILCABAMBA_FARDOS, w: 6.6, d: 5.6, h: 2.5 },
    ],
    // The refuge drawn from the highland kit's domestic pieces; its perimeter wall keeps a wide south gate.
    blockers: [...vilcabambaRefugeBlockers(), ...vilcabambaWorksBlockers(), ...citySkirtBlockers('vilcabamba_site')],
    simulationCollision: true,
    blockerPadding: chancaLength(0.5),
    // The refuge, the galgas line north of it and the cargo by its south gate.
    buildKeepout: [
      { x: 0.7025, z: 0.38, rx: 0.085, rz: 0.075 },
      { x: 0.672, z: 0.3, rx: 0.03, rz: 0.016 },
      { x: 0.641, z: 0.479, rx: 0.02, rz: 0.02 },
    ],
    wallCollision: { meshPatterns: [], maxStartYAboveBase: chancaLength(1.2) },
    walkableCorridor: { width: chancaLength(8) },
    // The Chontabamba runs dark and quiet under the canopy: low foam keeps the narrow channel from reading
    // as a white ribbon, and the green water separates it from the coastal missions' turquoise sea.
    terrain: {
      ...DEFAULT_SITE_TERRAIN,
      flatNormals: true,
      suppressSnow: true,
      water: { deep: '#183a33', shallow: '#35685a', sheen: 0.12, foam: 0.1, fog: 0.3, refraction: 0.15 },
    },
  },
  // Huanacaure (legendary Ayar route) on the 320 m Pacaritambo–Cusco transect, the cave in the south-west
  // and the valley in the north-east, as the real geography runs. The hamlets, Inticancha and the shrine
  // platform are drawn from the Killke kit (`tambotocoCity.ts`); the cave and huaca heroes, the paved
  // plaza, the canchas and the fields stay in `AylluSite`.
  tambotoco_site: {
    id: 'tambotoco_site',
    label: 'Huanacaure y el valle del Cusco',
    modelName: 'ayllu_site',
    style: 'ayllu',
    // Kept for the site contract; the kit draws in world coordinates.
    scale: 0.7,
    origin: { x: TAMBOTOCO_SHRINE.x, z: TAMBOTOCO_SHRINE.z },
    anchor: { x: TAMBOTOCO_SHRINE.x, z: TAMBOTOCO_SHRINE.z },
    cameraHeight: 56,
    openingHeight: 30,
    framing: 'site-biased',
    heightField: {
      size: TAMBOTOCO_HEIGHTMAP_SIZE,
      worldSize: TAMBOTOCO_HEIGHTMAP_WORLD_SIZE,
      heights: TAMBOTOCO_HEIGHTMAP,
      ground: { size: TAMBOTOCO_GROUND_SIZE, weights: TAMBOTOCO_GROUND, variant: TAMBOTOCO_GROUND_VARIANT },
      rocks: TAMBOTOCO_ROCKS,
      river: { path: TAMBOTOCO_STREAM_PATH, halfWidth: TAMBOTOCO_STREAM_HALF_WIDTH },
      fords: [{ z: 122, halfWidth: 10 }],
    },
    pathCellSize: 1,
    phases: TAMBOTOCO_PHASE_PLAN,
    // Inticancha's card takes the Act IV deliveries; it is clickable once the plaza is traced.
    heritageSince: { tambotoco_inticancha: 'inticancha' },
    heritageProxies: [
      { id: 'tambotoco_huanacaure', x: TAMBOTOCO_SHRINE.x, z: TAMBOTOCO_SHRINE.z, w: 12, d: 10, h: 5 },
      { id: 'tambotoco_inticancha', x: TAMBOTOCO_INTICANCHA.x, z: TAMBOTOCO_INTICANCHA.z, w: 12, d: 12, h: 1.5 },
    ],
    // One source: the cave footprint plus every solid Killke piece, derived from the same layout that draws them.
    blockers: tambotocoBlockers(),
    simulationCollision: true,
    blockerPadding: 0.5,
    buildKeepout: [
      {
        x: TAMBOTOCO_SHRINE.x / TAMBOTOCO_HEIGHTMAP_WORLD_SIZE,
        z: TAMBOTOCO_SHRINE.z / TAMBOTOCO_HEIGHTMAP_WORLD_SIZE,
        rx: 0.07,
        rz: 0.065,
      },
    ],
    wallCollision: {
      // The ayllu kit owns its own merged geometry and blockers; the hidden GLB is no longer loaded.
      meshPatterns: [],
      maxStartYAboveBase: 1.2,
    },
    walkableCorridor: { width: 8 },
    terrain: {
      ...DEFAULT_SITE_TERRAIN,
      palette: 'cusco_valley',
      pbr: { grass: 'puna_grass', dirt: 'dirt', sand: 'sand', rock: 'rock', snow: 'snow' },
      // The Cusco valley as in Caral: ichu on the puna (the base grass), the irrigated valley floor and the
      // stream's banks green (Poly Haven CC0, terrain-textures.json), scree gravel on Huanacaure and at the
      // hills' foot, cobbles in the stream and the gullies, layered grey rock on the crests and steep faces.
      variants: {
        grass: { slot: 'caral_grass', tint: [0.95, 1.0, 0.9] },
        dirt: { slot: 'desert_gravel', tint: [1.0, 1.0, 1.0] },
        sand: { slot: 'river_cobbles', tint: [1.0, 1.0, 1.05] },
        rock: { slot: 'layered_rock', tint: [1.0, 1.3, 1.7] },
      },
      // Relief shading as in Caral: gullies and crests on the hills, rock on their steep faces, wet banks
      // along the stream and the valley grass broken into green, dry and bare patches.
      shading: { cavity: 1, rockSlope: 1, wetBank: 1, meadow: 1, broadTone: 1 },
      // The rock meshes take the layered-rock photo, a red sandstone: less red reads as the hills' grey stone.
      rockTint: [0.84, 1.0, 0.96],
      flatNormals: false,
      suppressSnow: true,
      valleyHaze: true,
      moisture: { valleyHeight: 6.4, valleyRange: 3.2, bankStart: 0.12, bankRange: 0.1 },
      // The stream off Huanacaure: a clear, cold mountain stream, green-grey over its cobbles.
      water: {
        deep: '#2c4748',
        shallow: '#4e6b65',
        sheen: 0.1,
        foam: 0.08,
        fog: 0.22,
        refraction: 0.15,
        grid: 64,
        river: {
          path: TAMBOTOCO_STREAM_PATH,
          halfWidth: TAMBOTOCO_STREAM_HALF_WIDTH,
          deep: '#28453f',
          shallow: '#6f8a78',
          speed: 1.2,
        },
      },
    },
  },
};

export function getAuthoredSite(id: AuthoredSiteId | null | undefined): AuthoredSiteDef | undefined {
  return id ? AUTHORED_SITES[id] : undefined;
}

/**
 * Whether an authored site is in its late period. Caral's Act IV drought is the documented cue for the
 * final period (granodiorite dwellings and a little maize; docs/historia/campanas/caral.md). No other site
 * reads it, so it derives from the saved environment state instead of adding a field of its own.
 */
export function isLatePeriod(siteId: AuthoredSiteId | undefined, environment: Record<string, number>): boolean {
  return siteId === 'caral_site' && (environment.drought ?? 0) > 0;
}
