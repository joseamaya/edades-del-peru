import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CivId } from '../src/core/types';
import { planGroundCover, wildPatch, type GroundCoverQuery } from '../src/model/defs/groundCover';
import { MAP_PROFILES, type HistoricalMapProfile } from '../src/model/defs/profiles';
import { CROP_STEP, PREINCA_FIELD, cropParts, terraceMaize, type CropId } from '../src/model/preincaCrops';
import { getMission } from '../src/campaign/defs/campaign';

const RIVER = 48;
function query(overrides: Partial<GroundCoverQuery> = {}): GroundCoverQuery {
  return {
    size: 96,
    getHeight: () => 5,
    getSlope: () => 0.05,
    getMoisture: () => 0.6,
    isWater: (x) => Math.abs(x - RIVER) < 4,
    isBeach: () => false,
    getSplatWeights: () => ({ grass: 0.5, dirt: 0.1, sand: 0.2, rock: 0.2 }),
    isExcluded: () => false,
    ...overrides,
  };
}

const valley = (wild?: HistoricalMapProfile['vegetation']['wild']): HistoricalMapProfile => ({
  ...MAP_PROFILES.andean_valley,
  vegetation: { ...MAP_PROFILES.andean_valley.vegetation, wild, groundCoverWeights: { shrub: 0.3 } },
});
const plants = (profile: HistoricalMapProfile, q = query()) =>
  planGroundCover(profile, 777, 3000, q).filter((p) => p.species !== 'pebble' && p.species !== 'gravel');

describe('wild cover', () => {
  it('is deterministic and never stands in the water or on excluded ground', () => {
    const q = query({ isExcluded: (x) => x < 10 });
    const a = plants(valley({ dry: 0.3 }), q);
    expect(plants(valley({ dry: 0.3 }), q)).toEqual(a);
    expect(a.length).toBeGreaterThan(200);
    for (const p of a) {
      expect(q.isWater(p.x, p.z)).toBe(false);
      expect(p.x).toBeGreaterThanOrEqual(10);
    }
  });

  it('gathers plants in patches instead of an even scatter', () => {
    /** Variance over mean of the count per 6 m cell: about 1 for an even scatter. */
    const clumping = (list: { x: number; z: number }[]): number => {
      const cells = new Array<number>(256).fill(0);
      for (const p of list) cells[Math.floor(p.x / 6) * 16 + Math.floor(p.z / 6)]!++;
      const mean = list.length / cells.length;
      return cells.reduce((s, n) => s + (n - mean) ** 2, 0) / cells.length / mean;
    };
    const dry = query({ isWater: () => false });
    expect(clumping(plants(valley({ dry: 0 }), dry))).toBeGreaterThan(2 * clumping(plants(valley(), dry)));
  });

  it('puts the scrub on the banks', () => {
    const shrubs = plants(valley({ dry: 0.3 })).filter((p) => p.species === 'shrub');
    const near = shrubs.filter((p) => Math.abs(p.x - RIVER) < 16).length;
    // The banks are a quarter of the ground.
    expect(near / shrubs.length).toBeGreaterThan(0.45);
  });

  it('keeps patches between 0 and 1', () => {
    for (let i = 0; i < 400; i++) {
      const v = wildPatch(i * 1.7, i * 0.9, 777);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
  });

  it('is for the four pre-Inca missions and the northern war on the same coast', () => {
    for (const id of ['m1_caral', 'm2_chavin', 'm3_moche_recuay', 'm4_wari', 'm6_chimu_inca'])
      expect(getMission(id)?.mapOverrides?.vegetation?.wild, id).toBeDefined();
    for (const id of ['m5_yahuar_pampa', 'm_tambotoco', 'm7_tupac_amaru'])
      expect(getMission(id)?.mapOverrides?.vegetation?.wild, id).toBeUndefined();
  });
});

describe('pre-Inca crops', () => {
  const share = (civ: CivId, crop: CropId) => {
    const rows = PREINCA_FIELD[civ]!;
    return rows.filter((r) => r === crop).length / rows.length;
  };

  it('follows the excavated remains of each valley', () => {
    expect(share(CivId.CARAL, 'maize')).toBe(0);
    expect(share(CivId.CARAL, 'cotton')).toBe(0.5);
    // Maize is rare at Chavín: no ridge of its own.
    expect(share(CivId.CHAVIN, 'maize')).toBe(0);
    expect(share(CivId.CHAVIN, 'potato')).toBeGreaterThan(0.5);
    expect(share(CivId.MOCHE, 'maize')).toBe(0.5);
    expect(share(CivId.WARI, 'maize')).toBe(1);
  });

  it('keeps every plant light enough to repeat', () => {
    for (const crop of Object.keys(CROP_STEP) as CropId[]) {
      let triangles = 0;
      for (const part of cropParts(crop)) {
        const geometry = part.geometry();
        triangles += geometry.getAttribute('position').count / 3;
        geometry.computeBoundingBox();
        expect(geometry.boundingBox!.min.y).toBeGreaterThanOrEqual(-0.01);
      }
      expect(triangles, crop).toBeLessThan(100);
    }
  });

  it('plants a terrace inside its bed, and nothing on one too small', () => {
    const bed = new THREE.Box3(new THREE.Vector3(10, 2, 20), new THREE.Vector3(26, 3, 28));
    const maize = terraceMaize(bed)!;
    maize.computeBoundingBox();
    expect(maize.boundingBox!.min.x).toBeGreaterThan(9.9);
    expect(maize.boundingBox!.max.x).toBeLessThan(26.1);
    expect(maize.boundingBox!.min.y).toBeCloseTo(3, 1);
    expect(terraceMaize(new THREE.Box3(new THREE.Vector3(), new THREE.Vector3(1, 1, 1)))).toBeNull();
  });
});
