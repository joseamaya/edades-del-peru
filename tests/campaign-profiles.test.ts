import { describe, it, expect } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';
import {
  applyMapOverrides,
  resolveMapProfile,
  resolveWorldProfile,
  regionDefaultMap,
  type GeographicRegion,
} from '../src/model/defs/profiles';
import { getPeriod } from '../src/model/defs/periods';

type Mission = (typeof MISSIONS)[number];

/** Expected region per mission (documented in `docs/historia/fichas_campana.md`). */
const EXPECTED_REGION: Record<string, GeographicRegion> = {
  m1_caral: 'central_coast',
  m2_chavin: 'andean_valley',
  m3_moche_recuay: 'north_coast',
  m4_wari: 'high_andes',
  m_tambotoco: 'andean_valley',
  m5_yahuar_pampa: 'high_andes',
  m6_chimu_inca: 'north_coast',
  m6b_guerra_civil: 'high_andes',
  m_lima: 'central_coast',
  m_cusco_1536: 'high_andes',
  m_vilcabamba: 'amazon',
  m7_tupac_amaru: 'high_andes',
  m_junta_cusco: 'high_andes',
  m_lima_1821: 'central_coast',
  m8_independencia: 'high_andes',
  m_real_felipe: 'central_coast',
  m9_guerra_pacifico: 'south_coast',
  m_tarapaca: 'south_coast',
  m_miraflores: 'central_coast',
  m_brena: 'high_andes',
};

function resolve(mis: Mission) {
  return resolveMapProfile({
    period: mis.period,
    civ: mis.playerCiv,
    mapType: mis.map.type,
    region: mis.region,
  });
}

describe('campaign map profiles', () => {
  it('sets an explicit region on every mission', () => {
    for (const mis of MISSIONS) expect(mis.region, mis.id).toBeDefined();
  });

  it('documents an expected region for every mission', () => {
    for (const mis of MISSIONS) expect(EXPECTED_REGION[mis.id], mis.id).toBeDefined();
    expect(Object.keys(EXPECTED_REGION).sort()).toEqual(MISSIONS.map((m) => m.id).sort());
  });

  it('every mission resolves the expected region, consistent with its map type', () => {
    for (const mis of MISSIONS) {
      const map = resolve(mis);
      expect(map.region, mis.id).toBe(EXPECTED_REGION[mis.id]);
      expect(map.baseMapType, mis.id).toBe(mis.map.type);
      expect(regionDefaultMap(map.region), mis.id).toBe(mis.map.type);
    }
  });

  it('every mission resolves a valid map and architecture profile', () => {
    for (const mis of MISSIONS) {
      const world = resolveWorldProfile({
        period: mis.period,
        civ: mis.playerCiv,
        mapType: mis.map.type,
        region: mis.region,
      });
      expect(world.map.terrain.soil, mis.id).toBeTruthy();
      expect(world.map.provenance, mis.id).toBeTruthy();
      expect(world.architecture.provenance, mis.id).toBeTruthy();
    }
  });

  it('places a landmark on the missions whose culture has one for the region', () => {
    const withLandmark = MISSIONS.filter((mis) => resolve(mis).landmark).map((m) => m.id);
    expect(withLandmark).toEqual([
      'm1_caral',
      'm2_chavin',
      'm3_moche_recuay',
      'm4_wari',
      'm_tambotoco',
      'm5_yahuar_pampa',
      'm6b_guerra_civil',
      'm_junta_cusco',
      'm8_independencia',
      'm_tarapaca',
      'm9_guerra_pacifico',
      'm_miraflores',
    ]);
  });

  it('keeps the Inca campaign on the Chimú north coast (m6)', () => {
    const mis = MISSIONS.find((m) => m.id === 'm6_chimu_inca')!;
    const map = resolve(mis);
    expect(map.region).toBe('north_coast');
    expect(map.landmark).toBeNull();
  });

  it('every mission references a valid period', () => {
    for (const mis of MISSIONS) expect(getPeriod(mis.period), mis.id).toBeDefined();
  });

  it('gives Tambotoco the highland vegetation pack', () => {
    const mis = MISSIONS.find((m) => m.id === 'm_tambotoco')!;
    const map = applyMapOverrides(resolve(mis), mis.mapOverrides);
    expect(map.vegetationKit).toBe('andes');
    expect(map.vegetation.variants.molle).toBeGreaterThan(0);
    // The pacay grows below ~3,000 m: the Cusco basin keeps molle and the riverbank willow.
    expect(map.vegetation.variants.pacay ?? 0).toBe(0);
    expect(map.vegetation.variants.broad ?? 0).toBe(0);
    expect(map.vegetation.variants.needle ?? 0).toBe(0);
    // E3a trims the instance budget to fund the kit and shifts the mix to ichu.
    expect(map.vegetation.groundCover).toBe(0.08);
    expect(map.vegetation.groundCoverWeights?.ichu).toBeGreaterThan(map.vegetation.groundCoverWeights?.grass ?? 0);
  });

  it('gives the high-valley missions the andes vegetation pack', () => {
    for (const id of ['m2_chavin', 'm4_wari', 'm_cusco_1536', 'm7_tupac_amaru', 'm_junta_cusco', 'm_brena']) {
      const mis = MISSIONS.find((m) => m.id === id)!;
      expect(applyMapOverrides(resolve(mis), mis.mapOverrides).vegetationKit, id).toBe('andes');
    }
  });

  it('gives Caral only the kit-backed tree species and a documented fruit shrub', () => {
    const mis = MISSIONS.find((m) => m.id === 'm1_caral')!;
    const map = applyMapOverrides(resolve(mis), mis.mapOverrides);
    expect(map.berryShrub).toBe('pacae');
    expect(map.quarryStyle).toBe('granodiorite');
    expect(map.vegetation.variants.molle ?? 0).toBe(0);
    expect(map.vegetation.variants.pacay ?? 0).toBe(0);
    // KIT_TREE_VARIANTS only ships the huarango (algarrobo) and the willow (sauce).
    const positive = Object.entries(map.vegetation.variants)
      .filter(([, weight]) => (weight ?? 0) > 0)
      .map(([variant]) => variant)
      .sort();
    expect(positive).toEqual(['algarrobo', 'sauce']);
  });
});
