import { smoothstep } from '../../util/math';

/** Data-driven terrain palettes: material tints and macro height bands. */

export type TerrainPaletteId =
  | 'north_coast'
  | 'central_coast'
  | 'south_coast'
  | 'atacama'
  | 'andean_valley'
  | 'high_andes'
  | 'cusco_valley'
  | 'chavin_valley'
  | 'moche_coast'
  | 'ayacucho_basin'
  | 'altiplano'
  | 'amazon'
  | 'caral';

/** Shared landform thresholds (world units; slope is the raw height delta used by the mesh). */
const TERRAIN_BAND_RANGES = {
  valleyOffset: 1,
  valleyRange: 6,
  lomaStart: 4.5,
  lomaEnd: 12,
  slopeStart: 1.8,
  slopeEnd: 4.5,
} as const;

export interface TerrainBandWeights {
  valley: number;
  slope: number;
  loma: number;
  summit: number;
}

/** Normalized band weights; summit wins over slope so snowy peaks stay snowy. */
export function terrainBandWeights(
  height: number,
  slope: number,
  waterLevel: number,
  snowLine: number,
  suppressSnow = false,
): TerrainBandWeights {
  const r = TERRAIN_BAND_RANGES;
  const valley = 1 - smoothstep(waterLevel + r.valleyOffset, waterLevel + r.valleyOffset + r.valleyRange, height);
  const loma = smoothstep(r.lomaStart, r.lomaEnd, height);
  const summit = suppressSnow ? 0 : smoothstep(snowLine - 6, snowLine, height);
  const slopeBand = smoothstep(r.slopeStart, r.slopeEnd, slope);

  let wSummit = summit;
  let wSlope = slopeBand * (1 - summit);
  let wLoma = loma * (1 - summit) * (1 - slopeBand);
  let wValley = valley * (1 - loma) * (1 - slopeBand) * (1 - summit);
  const sum = wValley + wSlope + wLoma + wSummit;
  if (sum > 0) {
    const inv = 1 / sum;
    wValley *= inv;
    wSlope *= inv;
    wLoma *= inv;
    wSummit *= inv;
  } else {
    wValley = 1;
  }
  return { valley: wValley, slope: wSlope, loma: wLoma, summit: wSummit };
}

export interface TerrainPalette {
  /** Multipliers applied to the packed material albedo (near-white preserves detail). */
  materials: {
    grass: string;
    dirt: string;
    sand: string;
    rock: string;
    snow: string;
  };
  /** Macro colours blended by landform; muted so the albedo still reads. */
  bands: {
    valley: string;
    slope: string;
    loma: string;
    summit: string;
  };
  /** How much textured albedo replaces the band colour (0..1). */
  textureMix: number;
  /** Extra aerial-perspective cap on authored high-relief sites. */
  fogCapBoost?: number;
  /** Near/far macro blend, AO strength and contrast; lower values soften large turf patches. */
  macro?: { blend: number; ao: number; contrast: number };
}

export const TERRAIN_PALETTES: Record<TerrainPaletteId, TerrainPalette> = {
  north_coast: {
    materials: {
      grass: '#f8f0d8',
      dirt: '#f8e8d0',
      sand: '#fff0e0',
      rock: '#e8e0d8',
      snow: '#ffffff',
    },
    bands: { valley: '#7a9a5a', slope: '#b0a080', loma: '#c8b090', summit: '#d8d0c0' },
    textureMix: 0.82,
  },
  central_coast: {
    materials: {
      grass: '#f8f0d8',
      dirt: '#f8e8d0',
      sand: '#fff0e0',
      rock: '#e8e0d8',
      snow: '#ffffff',
    },
    bands: { valley: '#7a9a5a', slope: '#b0a080', loma: '#c8b090', summit: '#d8d0c0' },
    textureMix: 0.82,
  },
  south_coast: {
    materials: {
      grass: '#f8d890',
      dirt: '#f0c890',
      sand: '#f8d8a0',
      rock: '#e0c8a8',
      snow: '#ffffff',
    },
    bands: { valley: '#7a8a4a', slope: '#b09868', loma: '#c0a870', summit: '#d0c8b8' },
    textureMix: 0.82,
  },
  // Atacama quebrada (Tarapacá): ochre gravel, no green valley band and a dusty summit. Mission-scoped
  // through tarapaca_site so the shared south-coast palette keeps its Paracas/Nazca look.
  atacama: {
    materials: {
      grass: '#e8c890',
      dirt: '#d8a878',
      sand: '#e8c898',
      rock: '#c8a888',
      snow: '#ffffff',
    },
    bands: { valley: '#c09060', slope: '#a87850', loma: '#c8a070', summit: '#d8c8b0' },
    textureMix: 0.86,
  },
  andean_valley: {
    materials: {
      grass: '#d8f0b0',
      dirt: '#e8d0b0',
      sand: '#f0e0c0',
      rock: '#d8d0d0',
      snow: '#ffffff',
    },
    bands: { valley: '#4a7a2a', slope: '#7a8a4a', loma: '#9a9a60', summit: '#c0c8b8' },
    textureMix: 0.84,
  },
  // Cusco basin in the Intermedio Tardío: olive and ochre instead of the wet green valley used by
  // Chavín/Recuay. Mission-scoped through tambotoco_site so the shared andean_valley profile is untouched.
  cusco_valley: {
    // Less yellow and less washed out than the old wash: the puna reads olive, the earth ochre.
    materials: {
      grass: '#d8d8b0',
      dirt: '#d8c8a8',
      sand: '#e0d8b8',
      rock: '#d0ccc0',
      snow: '#ffffff',
    },
    bands: { valley: '#6b7444', slope: '#8f8660', loma: '#a09368', summit: '#c8c0aa' },
    textureMix: 0.82,
    // E7: the 1920 captures exposed large turf patches around the hamlet; soften the macro/AO blend
    // here instead of changing the shared terrain look for every campaign.
    macro: { blend: 0.45, ao: 0.45, contrast: 1.06 },
  },
  // Callejón de Conchucos (~3150 m) in the dry season: ichu and grass read yellow-green, the worn earth of the
  // ceremonial centre ochre. Mission-scoped through chavin_site, like cusco_valley.
  chavin_valley: {
    materials: {
      grass: '#dde0b0',
      dirt: '#dcc6a2',
      sand: '#e4d8b8',
      rock: '#d4d0c8',
      snow: '#ffffff',
    },
    bands: { valley: '#6c7a40', slope: '#857f52', loma: '#9a9068', summit: '#c4c0b0' },
    textureMix: 0.82,
    macro: { blend: 0.5, ao: 0.45, contrast: 1.06 },
  },
  // The Moche valley: the huacas stand on the dry coastal plain; only the irrigated plots and the river's
  // floodplain are green, so the valley band is sand, not grassland.
  moche_coast: {
    materials: {
      grass: '#9cc462',
      dirt: '#d2b48c',
      sand: '#f4e2c2',
      rock: '#d8ccc0',
      snow: '#ffffff',
    },
    bands: { valley: '#b49c72', slope: '#a48a68', loma: '#ae9470', summit: '#bcb2a0' },
    textureMix: 0.8,
  },
  // The Ayacucho–Huanta basin (~2800 m) in the dry season: semi-arid ground of ochre earth and pale ichu,
  // molle scrub rather than turf; the ridges grey rock. Mission-scoped through wari_site.
  ayacucho_basin: {
    materials: {
      grass: '#d4c890',
      dirt: '#d6b98e',
      sand: '#e6d4b0',
      rock: '#cfc6b8',
      snow: '#ffffff',
    },
    bands: { valley: '#8e8458', slope: '#9c8762', loma: '#a8946e', summit: '#c2b8a4' },
    textureMix: 0.82,
    macro: { blend: 0.5, ao: 0.45, contrast: 1.06 },
  },
  high_andes: {
    materials: {
      grass: '#f0d898',
      dirt: '#e8c898',
      sand: '#f0d8a8',
      rock: '#d8c8c8',
      snow: '#ffffff',
    },
    bands: { valley: '#7a7a4a', slope: '#a08860', loma: '#b89a68', summit: '#d0c8b8' },
    textureMix: 0.82,
  },
  altiplano: {
    materials: {
      grass: '#f0e0a8',
      dirt: '#f0d0a8',
      sand: '#f8e0b8',
      rock: '#e8d8c8',
      snow: '#ffffff',
    },
    bands: { valley: '#9a8a4a', slope: '#c0a060', loma: '#d0b070', summit: '#e0d8c0' },
    textureMix: 0.82,
  },
  amazon: {
    materials: {
      grass: '#b8f090',
      dirt: '#e0a888',
      sand: '#e8c8a8',
      rock: '#b8b0a0',
      snow: '#ffffff',
    },
    bands: { valley: '#2f6a2a', slope: '#6a5a32', loma: '#7a6538', summit: '#9a8a68' },
    textureMix: 0.84,
  },
  caral: {
    materials: {
      // The Supe valley in use: green floodplain and fields (art-direction §4, riparian #4d5a34).
      grass: '#8cc45a',
      // Darker loam so the irrigated plots read as fertile soil, not dry sand.
      dirt: '#c9a882',
      sand: '#fff0d8',
      rock: '#e8d8c8',
      snow: '#ffffff',
    },
    bands: { valley: '#5a7a3a', slope: '#a08a68', loma: '#b89a70', summit: '#c8c0b0' },
    textureMix: 0.78,
    fogCapBoost: 0.08,
  },
};
