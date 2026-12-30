import type { CactusId } from '../highlandPlants';
import { CivId, Geography, HistoricalPeriod, MapType } from '../../core/types';
import { getCiv } from './civs';
import { getPeriod } from './periods';
import { landmarkForCiv, LANDMARKS, type LandmarkId } from './landmarks';
import { archProfileFor, type HistoricalArchitectureProfile } from './architecture';
import { LANDSCAPE, type CulturalLandscapeProfile } from './landscape';

/**
 * Geographic region of a map. Finer than `MapType` (which stays as the playable
 * terrain family): several regions share one `MapType` (all coasts are `coast`).
 */
export type GeographicRegion =
  'north_coast' | 'central_coast' | 'south_coast' | 'andean_valley' | 'high_andes' | 'altiplano' | 'amazon';

export type SoilKind = 'sandy' | 'loam' | 'clay' | 'peaty' | 'rocky';

/** Tree/foliage variant (shared with the instancing manager). */
export type TreeVariant = 'broad' | 'needle' | 'frond' | 'algarrobo' | 'molle' | 'sauce' | 'pacay';

/** Documented high-valley mix used by the `andes` kit: molle, pacay and the shared riverbank willow. */
export const HIGH_VALLEY_TREE_MIX = {
  molle: 0.55,
  pacay: 0.25,
  sauce: 0.2,
  broad: 0,
  needle: 0,
} satisfies Partial<Record<TreeVariant, number>>;

/** High-valley vegetation override; the density is the only per-mission variable. */
export function highValleyVegetation(density: number): {
  density: number;
  variants: Partial<Record<TreeVariant, number>>;
} {
  return { density, variants: { ...HIGH_VALLEY_TREE_MIX } };
}

/** Low ground-cover species; the authoritative list is `GROUND_COVER_SPECIES` in `groundCover.ts`. */
export type GroundCoverSpecies = 'grass' | 'ichu' | 'fern' | 'pebble' | 'gravel' | 'shrub';

/** Regional Blender vegetation pack; the mission chooses one explicitly. */
export type VegetationPack = 'caral' | 'andes';

/** How a valley's low wild plants grow (`vegetation.wild`). */
export interface WildCover {
  /** Share of straw-dry tufts, 0 (a watered valley) .. 1 (the dry season's hillside). */
  dry: number;
  /** Scrub also stands on dry ground, not only on the valley's moist grass. */
  dryScrub?: boolean;
  /** Only the chilca: the pájaro bobo is a plant of the coastal rivers. */
  highland?: boolean;
}

/** Documented fruit shrub that replaces the generic berry bush on authored scenarios. */
export type BerryShrubId = 'pacae' | 'aguaymanto';

/** Blender kit used for the stone nodes of an authored scenario. */
export type QuarryStyle = 'granodiorite';

/** What the stone and mineral nodes are in a mission's valley, under natural light; omitted keeps the generic ones. */
export interface DepositLook {
  /** The stone slot is clay, dug from a bank. */
  well?: 'clay';
  /** The mineral is weathered ore at the surface. */
  mine?: 'ore';
}

/**
 * Circular pathfinding footprint of each kit outcrop, in game metres. Granodiorite LOD0 measures
 * 6.49 × 4.92 m and is scaled 0.6-0.8, so its largest half-diagonal is 3.25 m. Adding the 0.71 m
 * half-diagonal of a 1 m nav cell keeps every point of a walkable cell outside the visible hull.
 */
export const QUARRY_OBSTACLE_RADIUS: Record<QuarryStyle, number> = { granodiorite: 4.0 };

/** Generic stone-node radius for maps without a kit outcrop. */
export function quarryObstacleRadius(style?: QuarryStyle): number {
  return style ? QUARRY_OBSTACLE_RADIUS[style] : 1.1;
}

export interface ResourceProfile {
  /** Relative weight of each gatherable node (tree/mine/well/berry). */
  tree: number;
  mine: number;
  /** Leave the scattered mines out after placing them: everything else stays where the map had it. */
  noMines?: boolean;
  well: number;
  berry: number;
  /** Absolute counts of animals and fishing spots. */
  hunt: number;
  fishing: number;
  /** Scattered nodes per 1000 m² (default 1); a large authored map can keep a smaller scatter. */
  scatter?: number;
}

/**
 * Data-driven visual/natural identity of a map. Modifies the existing procedural
 * generator (it does not replace it): the same seed + profile is deterministic.
 */
export type GroundPbrSlot = 'grass' | 'dirt' | 'sand' | 'rock' | 'snow';

/** A mission's own earths, as display colours (natural light): packed by feet, turned for planting. */
export interface NaturalGround {
  trodden: string;
  tilled: string;
  /** Bare ground strewn with stones, and blown sand or sun-dried grass (`esplanades.ts`). */
  stony?: string;
  pale?: string;
  /** Generated set of the walls the people here laid; mud-set fieldstone when left out. */
  masonry?: 'wall_caral' | 'wall_pirca';
  /** Share of their colour the coast kit's earth walls keep (all when left out). */
  adobe?: number;
}

export interface HistoricalMapProfile {
  id: string;
  region: GeographicRegion;
  /** Playable terrain family (matches the region's default map). */
  baseMapType: MapType;
  terrain: {
    soil: SoilKind;
    fbmScale: number;
    fbmOctaves: number;
    fbmOffset: number;
    baseGain: number;
    baseBias: number;
    borderCarve: number;
    mtnAmp: number;
    riverCount: number;
    riverWidth: number;
    /** Chance of agricultural terracing (andenes) on buildable slopes. */
    terraceChance: number;
    /** Orientation of the main ridge/valley axis in radians (0 = east-west). */
    ridgeDirection?: number;
    /** Depth of the inter-Andean valley carved along `ridgeDirection` (world units). */
    valleyDepth?: number;
    /** Half-width of that valley in normalized map units (0..1). */
    valleyWidth?: number;
    /** Deterministic thermal-erosion passes (0 disables). */
    erosionIterations?: number;
  };
  elevation: {
    snowLine: number;
  };
  climate: {
    /** 0 humid .. 1 desert. */
    aridity: number;
    /** 0 dry .. 1 humid. */
    moisture: number;
    /** 0 cold .. 1 hot. */
    temperature: number;
  };
  water: {
    level: number;
    inland: boolean;
    /** Bofedales / humedales present. */
    wetland: boolean;
  };
  vegetation: {
    density: number;
    variants: Partial<Record<TreeVariant, number>>;
    /** Optional multiplier on the low ground-cover budget (0 = none; default 1). */
    groundCover?: number;
    /** Mission-scoped species mix on top of the regional weights. */
    groundCoverWeights?: Partial<Record<GroundCoverSpecies, number>>;
    /**
     * Ground-cover art set. `caral`: grass tufts as textured blade cards (four tuft kinds, the dry ones on
     * the meadow's dry patches) and shrubs drawn with the Blender kit (chilca, pájaro bobo) over a soft
     * contact shadow. Absent: the procedural tufts and bushes.
     */
    coverStyle?: 'caral';
    /** Wild plants in patches, thick by the water and thin on dry ground; absent: an even scatter. */
    wild?: WildCover;
    /** Trees within `reach` metres of open water draw their species from this mix. The look only, same wood. */
    riverbank?: { reach: number; variants: Partial<Record<TreeVariant, number>> };
  };
  /** Regional Blender vegetation pack; omitted derives it from `region`. */
  vegetationKit?: VegetationPack;
  /** A documented fruit shrub for the food nodes; omitted keeps the generic berry bush. */
  berryShrub?: BerryShrubId;
  /** The region's own cactus; omitted keeps the generic one. The gigantón only stands on dry slopes. */
  cactus?: CactusId;
  /** A Blender kit outcrop for stone nodes; omitted keeps the procedural quarry. */
  quarryStyle?: QuarryStyle;
  deposits?: DepositLook;
  resources: ResourceProfile;
  atmosphere: {
    /** Aerial-perspective density fed to the terrain/water shaders (~1e-3; 0 = crystal clear). */
    fogDensity: number;
    sunWarmth: number;
    skyTint: string;
  };
  /** Optional warm/cool multiplier for the ground albedo (authored scenarios). */
  groundTint?: string;
  /** Optional regional terrain texture slots; falls back to the base slot name. */
  groundPbr?: Partial<Record<GroundPbrSlot, string>>;
  landmark: LandmarkId | null;
  /** Cultural features (roads, canals, fields…); see `docs/design/cultural-landscape.md`. Optional for mods. */
  culturalLandscape?: CulturalLandscapeProfile;
  provenance: string;
}

/** The resolved visual world: natural map plus the architecture of the civilization. */
export interface WorldProfile {
  map: HistoricalMapProfile;
  architecture: HistoricalArchitectureProfile;
}

/**
 * Scenario-level tweaks on top of the resolved regional profile. Used by
 * campaign missions that need a documented local landscape (e.g. the flat
 * desert terraces of Caral-Supe) without changing the shared region profile.
 */
export interface MapOverrides {
  terrain?: Partial<HistoricalMapProfile['terrain']>;
  elevation?: Partial<HistoricalMapProfile['elevation']>;
  climate?: Partial<HistoricalMapProfile['climate']>;
  water?: Partial<HistoricalMapProfile['water']>;
  vegetation?: Partial<HistoricalMapProfile['vegetation']>;
  berryShrub?: BerryShrubId;
  cactus?: CactusId;
  quarryStyle?: QuarryStyle;
  deposits?: DepositLook;
  resources?: Partial<HistoricalMapProfile['resources']>;
  /** Regional Blender vegetation pack for this mission. */
  vegetationKit?: HistoricalMapProfile['vegetationKit'];
  /** Replace or disable the generic cultural landscape (authored scenes). */
  culturalLandscape?: CulturalLandscapeProfile | null;
  /** Ground albedo multiplier (e.g. the warm ochre terrace of Caral). */
  groundTint?: string;
  /** Optional regional terrain texture slots; omitted keeps the profile slots. */
  groundPbr?: Partial<Record<GroundPbrSlot, string>>;
}

/** Apply a mission's map overrides without mutating the regional profile. */
export function applyMapOverrides(
  profile: HistoricalMapProfile,
  overrides: MapOverrides | undefined,
): HistoricalMapProfile {
  if (!overrides) return profile;
  return {
    ...profile,
    terrain: { ...profile.terrain, ...overrides.terrain },
    elevation: { ...profile.elevation, ...overrides.elevation },
    climate: { ...profile.climate, ...overrides.climate },
    water: { ...profile.water, ...overrides.water },
    vegetation: {
      ...profile.vegetation,
      ...overrides.vegetation,
      variants: { ...profile.vegetation.variants, ...overrides.vegetation?.variants },
    },
    vegetationKit: overrides.vegetationKit ?? profile.vegetationKit,
    berryShrub: overrides.berryShrub ?? profile.berryShrub,
    cactus: overrides.cactus ?? profile.cactus,
    quarryStyle: overrides.quarryStyle ?? profile.quarryStyle,
    deposits: overrides.deposits ?? profile.deposits,
    resources: { ...profile.resources, ...overrides.resources },
    culturalLandscape:
      overrides.culturalLandscape === null ? undefined : (overrides.culturalLandscape ?? profile.culturalLandscape),
    groundTint: overrides.groundTint ?? profile.groundTint,
    groundPbr: overrides.groundPbr ? { ...profile.groundPbr, ...overrides.groundPbr } : profile.groundPbr,
  };
}

/** Sea/lake level shared by every map (matches `Terrain.waterLevel`). */
export const WATER_LEVEL = 2.2;

const MAPTYPE_REGION: Record<MapType, GeographicRegion> = {
  coast: 'central_coast',
  andes: 'andean_valley',
  altiplano: 'altiplano',
  jungle: 'amazon',
};

const REGION_MAP: Record<GeographicRegion, MapType> = {
  north_coast: 'coast',
  central_coast: 'coast',
  south_coast: 'coast',
  andean_valley: 'andes',
  high_andes: 'andes',
  altiplano: 'altiplano',
  amazon: 'jungle',
};

const GEOGRAPHY_REGION: Record<Geography, GeographicRegion> = {
  coast: MAPTYPE_REGION.coast,
  andes: MAPTYPE_REGION.andes,
  altiplano: MAPTYPE_REGION.altiplano,
};

/** Documented region of a civilization (from `docs/historia/mapas.md`). */
const CIV_REGION: Partial<Record<CivId, GeographicRegion>> = {
  [CivId.CUPISNIQUE]: 'north_coast',
  [CivId.MOCHE]: 'north_coast',
  [CivId.CHIMU]: 'north_coast',
  [CivId.PARACAS]: 'south_coast',
  [CivId.NAZCA]: 'south_coast',
  [CivId.CHINCHA]: 'south_coast',
  [CivId.WARI]: 'high_andes',
  [CivId.CHANCA]: 'high_andes',
  [CivId.INCA]: 'high_andes',
  [CivId.TIAHUANACO]: 'altiplano',
  [CivId.COLLAS_LUPACA]: 'altiplano',
  [CivId.CARAL]: 'central_coast',
};

export function regionDefaultMap(region: GeographicRegion): MapType {
  return REGION_MAP[region];
}

export function regionForCiv(id: CivId): GeographicRegion {
  return CIV_REGION[id] ?? GEOGRAPHY_REGION[getCiv(id).geography];
}

function regionForMapType(mapType: MapType): GeographicRegion {
  return MAPTYPE_REGION[mapType];
}

const COAST_TERRAIN = {
  fbmScale: 1.0,
  fbmOctaves: 4,
  fbmOffset: 13,
  baseGain: 0.16,
  baseBias: 0.74,
  borderCarve: 1.0,
  mtnAmp: 5,
  riverCount: 2,
  riverWidth: 1.6,
};

const ANDES_TERRAIN = {
  fbmScale: 1.1,
  fbmOctaves: 4,
  fbmOffset: 41,
  baseGain: 0.24,
  baseBias: 0.64,
  borderCarve: 0,
  mtnAmp: 16,
  ridgeDirection: 0.55,
  valleyDepth: 2.4,
  valleyWidth: 0.2,
  erosionIterations: 2,
  riverCount: 2,
  riverWidth: 1.6,
};

const ALTIPLANO_TERRAIN = {
  fbmScale: 0.9,
  fbmOctaves: 3,
  fbmOffset: 21,
  baseGain: 0.14,
  baseBias: 0.64,
  borderCarve: 0,
  mtnAmp: 8,
  ridgeDirection: 0.1,
  valleyDepth: 1.2,
  valleyWidth: 0.4,
  erosionIterations: 1,
  riverCount: 1,
  riverWidth: 1.4,
};

const JUNGLE_TERRAIN = {
  fbmScale: 1.1,
  fbmOctaves: 3,
  fbmOffset: 31,
  baseGain: 0.25,
  baseBias: 0.66,
  borderCarve: 0.7,
  mtnAmp: 9,
  riverCount: 3,
  riverWidth: 2.2,
};

export const MAP_PROFILES: Record<GeographicRegion, HistoricalMapProfile> = {
  north_coast: {
    id: 'north_coast',
    region: 'north_coast',
    baseMapType: 'coast',
    terrain: { ...COAST_TERRAIN, soil: 'sandy', terraceChance: 0.15 },
    elevation: { snowLine: 20 },
    climate: { aridity: 0.92, moisture: 0.28, temperature: 0.82 },
    water: { level: WATER_LEVEL, inland: false, wetland: true },
    // Desert-coast trees: algarrobo (huarango) along the dry riverbeds, a few molles.
    vegetation: { density: 0.06, variants: { algarrobo: 0.8, molle: 0.2 } },
    resources: { tree: 0.3, mine: 0.4, well: 0.2, berry: 0.15, hunt: 12, fishing: 8 },
    atmosphere: { fogDensity: 0.0016, sunWarmth: 1.05, skyTint: '#dfe4d8' },
    landmark: null,
    culturalLandscape: LANDSCAPE.north_coast,
    provenance: 'docs/historia/mapas.md (Moche: Chicama-Moche-Virú; Chimú: Chan Chan)',
  },
  central_coast: {
    id: 'central_coast',
    region: 'central_coast',
    baseMapType: 'coast',
    terrain: { ...COAST_TERRAIN, soil: 'loam', terraceChance: 0.2 },
    elevation: { snowLine: 20 },
    climate: { aridity: 0.82, moisture: 0.35, temperature: 0.8 },
    water: { level: WATER_LEVEL, inland: false, wetland: true },
    vegetation: { density: 0.18, variants: { algarrobo: 0.52, sauce: 0.18, molle: 0.2, pacay: 0.1 } },
    resources: { tree: 0.4, mine: 0.12, well: 0.28, berry: 0.25, hunt: 12, fishing: 8 },
    atmosphere: { fogDensity: 0.0018, sunWarmth: 1.0, skyTint: '#e2e6dc' },
    landmark: null,
    culturalLandscape: LANDSCAPE.central_coast,
    provenance: 'docs/historia/mapas.md (Caral-Supe: valle de Supe y Áspero)',
  },
  south_coast: {
    id: 'south_coast',
    region: 'south_coast',
    baseMapType: 'coast',
    terrain: { ...COAST_TERRAIN, soil: 'sandy', terraceChance: 0.1 },
    elevation: { snowLine: 20 },
    climate: { aridity: 0.95, moisture: 0.22, temperature: 0.85 },
    water: { level: WATER_LEVEL, inland: false, wetland: false },
    // Huarango groves of the southern quebradas, a few molles.
    vegetation: { density: 0.04, variants: { algarrobo: 0.85, molle: 0.15 } },
    groundPbr: { sand: 'coastal_gravel' },
    resources: { tree: 0.25, mine: 0.45, well: 0.15, berry: 0.1, hunt: 8, fishing: 10 },
    atmosphere: { fogDensity: 0.0012, sunWarmth: 1.08, skyTint: '#e6e2d6' },
    landmark: null,
    culturalLandscape: LANDSCAPE.south_coast,
    provenance: 'docs/historia/mapas.md (Paracas, Nazca, Chincha: costa desértica sur)',
  },
  andean_valley: {
    id: 'andean_valley',
    region: 'andean_valley',
    baseMapType: 'andes',
    terrain: { ...ANDES_TERRAIN, soil: 'loam', terraceChance: 0.45 },
    elevation: { snowLine: 15 },
    climate: { aridity: 0.1, moisture: 0.75, temperature: 0.45 },
    water: { level: WATER_LEVEL, inland: true, wetland: false },
    // No conifers in the native Andes: the high-valley molle, pacay and riverbank willow.
    vegetation: { density: 0.55, variants: { ...HIGH_VALLEY_TREE_MIX } },
    resources: { tree: 0.45, mine: 0.35, well: 0.2, berry: 0.2, hunt: 14, fishing: 0 },
    atmosphere: { fogDensity: 0.002, sunWarmth: 0.95, skyTint: '#cdd8d2' },
    landmark: null,
    culturalLandscape: LANDSCAPE.andean_valley,
    provenance: 'docs/historia/mapas.md (Chavín: Callejón de Conchucos; Recuay: Callejón de Huaylas)',
  },
  high_andes: {
    id: 'high_andes',
    region: 'high_andes',
    baseMapType: 'andes',
    terrain: { ...ANDES_TERRAIN, soil: 'rocky', baseBias: 0.62, mtnAmp: 17, terraceChance: 0.7, valleyDepth: 2.0 },
    elevation: { snowLine: 13 },
    climate: { aridity: 0.15, moisture: 0.6, temperature: 0.3 },
    water: { level: WATER_LEVEL, inland: true, wetland: false },
    // Molle on the dry slopes and willow by the streams; the warm-valley pacay stays below.
    vegetation: { density: 0.5, variants: { molle: 0.6, sauce: 0.4, pacay: 0, broad: 0, needle: 0 } },
    groundPbr: { grass: 'puna_grass' },
    resources: { tree: 0.4, mine: 0.4, well: 0.25, berry: 0.15, hunt: 12, fishing: 0 },
    atmosphere: { fogDensity: 0.0008, sunWarmth: 0.98, skyTint: '#c8d4d8' },
    landmark: null,
    culturalLandscape: LANDSCAPE.high_andes,
    provenance: 'docs/historia/mapas.md (Inca: Cusco/Urubamba; Wari: Ayacucho; Chanca: Andahuaylas)',
  },
  altiplano: {
    id: 'altiplano',
    region: 'altiplano',
    baseMapType: 'altiplano',
    terrain: { ...ALTIPLANO_TERRAIN, soil: 'peaty', terraceChance: 0.35 },
    elevation: { snowLine: 14 },
    climate: { aridity: 0.4, moisture: 0.5, temperature: 0.25 },
    water: { level: WATER_LEVEL, inland: true, wetland: true },
    // Sparse willow and molle by the lake shore and the hamlets; no conifers.
    vegetation: { density: 0.15, variants: { sauce: 0.6, molle: 0.4 } },
    groundPbr: { grass: 'puna_grass' },
    resources: { tree: 0.1, mine: 0.3, well: 0.4, berry: 0.15, hunt: 16, fishing: 6 },
    atmosphere: { fogDensity: 0.0015, sunWarmth: 0.9, skyTint: '#d2dadf' },
    landmark: null,
    culturalLandscape: LANDSCAPE.altiplano,
    provenance: 'docs/historia/mapas.md (Tiahuanaco, Collas/Lupaca: meseta del Titicaca)',
  },
  amazon: {
    id: 'amazon',
    region: 'amazon',
    baseMapType: 'jungle',
    terrain: { ...JUNGLE_TERRAIN, soil: 'clay', terraceChance: 0.05 },
    elevation: { snowLine: 22 },
    climate: { aridity: 0, moisture: 1, temperature: 0.95 },
    water: { level: WATER_LEVEL, inland: true, wetland: true },
    vegetation: { density: 1, variants: { frond: 0.7, broad: 0.3 } },
    groundPbr: { dirt: 'jungle_floor' },
    resources: { tree: 0.7, mine: 0.1, well: 0.15, berry: 0.25, hunt: 10, fishing: 8 },
    atmosphere: { fogDensity: 0.0028, sunWarmth: 0.92, skyTint: '#c4d2be' },
    landmark: null,
    culturalLandscape: LANDSCAPE.amazon,
    provenance: 'docs/historia/mapas.md (selva alta: ceja de selva / amazonía)',
  },
};

export function profileForMapType(mapType: MapType): HistoricalMapProfile {
  return MAP_PROFILES[regionForMapType(mapType)];
}

/**
 * Region used for a match. An explicit region wins; otherwise the civilization's
 * region is used when it matches the map type (e.g. Moche on a coast map →
 * north_coast), and the map type's default region otherwise (e.g. the Inca
 * fighting on a coastal scenario → central_coast, not the high Andes). This keeps
 * the map selector and the campaign's `map.type` authoritative over the terrain.
 */
function resolveRegion(opts: { civ: CivId; mapType: MapType; region?: GeographicRegion }): GeographicRegion {
  if (opts.region) return opts.region;
  const civRegion = regionForCiv(opts.civ);
  return regionDefaultMap(civRegion) === opts.mapType ? civRegion : regionForMapType(opts.mapType);
}

/**
 * Resolve the natural map profile from `HistoricalPeriod + GeographicRegion +
 * Civilization + MapType`. The region (map type + civ) drives terrain, climate,
 * vegetation and resources; the period gates the landmark.
 */
export function resolveMapProfile(opts: {
  period: HistoricalPeriod;
  civ: CivId;
  mapType: MapType;
  region?: GeographicRegion;
}): HistoricalMapProfile {
  const region = resolveRegion(opts);
  const landmark = landmarkForCiv(opts.civ, opts.period);
  const landmarkFits = landmark !== null && regionDefaultMap(LANDMARKS[landmark].region) === regionDefaultMap(region);
  return {
    ...MAP_PROFILES[region],
    baseMapType: regionDefaultMap(region),
    landmark: landmarkFits ? landmark : null,
  };
}

/**
 * Resolve the full visual world (natural map + civilization architecture) from
 * `HistoricalPeriod + GeographicRegion + Civilization + MapType`.
 */
export function resolveWorldProfile(opts: {
  period: HistoricalPeriod;
  civ: CivId;
  mapType: MapType;
  region?: GeographicRegion;
}): WorldProfile {
  return {
    map: resolveMapProfile(opts),
    architecture: archProfileFor(opts.civ, getPeriod(opts.period).level),
  };
}
