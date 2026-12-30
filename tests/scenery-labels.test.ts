import { LIMA_1535_LAYOUT, LIMA_1535_SCENERY } from '../src/model/defs/lima1535Works';
import { describe, expect, it } from 'vitest';
import { getMission } from '../src/campaign/defs/campaign';
import {
  CARAL_SCENERY,
  CHAVIN_SCENERY,
  MOCHE_SCENERY,
  WARI_SCENERY,
  sceneryLabelFor,
} from '../src/model/defs/sceneryLabels';
import { ASPERO_LAYOUT, CARAL_CITY_LAYOUT, CARAL_FAIR_TENTS, SUPE_HAMLETS } from '../src/model/defs/caralCity';
import { CHAVIN_CITY_LAYOUT } from '../src/model/defs/chavinCity';
import { MOCHE_CITY_LAYOUT } from '../src/model/defs/mocheCity';
import { WARI_CITY_LAYOUT } from '../src/model/defs/wariChancaCity';
import { getAuthoredSite, type AuthoredSiteId } from '../src/model/defs/sites';

const CITIES = [
  [
    'm1_caral',
    'caral_site',
    CARAL_SCENERY,
    [...CARAL_CITY_LAYOUT, ...CARAL_FAIR_TENTS, ...ASPERO_LAYOUT, ...SUPE_HAMLETS],
  ],
  ['m2_chavin', 'chavin_site', CHAVIN_SCENERY, CHAVIN_CITY_LAYOUT],
  ['m_lima', 'lima_site', LIMA_1535_SCENERY, LIMA_1535_LAYOUT],
  ['m3_moche_recuay', 'moche_site', MOCHE_SCENERY, MOCHE_CITY_LAYOUT],
  ['m4_wari', 'wari_site', WARI_SCENERY, WARI_CITY_LAYOUT],
] as const;

describe("names of the place's own buildings", () => {
  it.each(CITIES)('%s names every piece that is not a monument with its own card', (mission, siteId, rules, layout) => {
    expect(getMission(mission)?.layout?.scenery).toBe(rules);
    const proxies = getAuthoredSite(siteId as AuthoredSiteId)!.heritageProxies;
    const nameless = layout.flatMap((p) => {
      const monument = proxies.some((h) => Math.abs(p.x - h.x) <= h.w / 2 + 1 && Math.abs(p.z - h.z) <= h.d / 2 + 1);
      if (monument) return [];
      return [p.asset, ...Object.values(p.phaseAssets ?? {})]
        .filter((asset) => !sceneryLabelFor(rules, { asset: asset!, x: p.x, z: p.z }))
        .map((asset) => `${asset} ${p.x},${p.z}`);
    });
    expect(nameless).toEqual([]);
  });

  it('uses every rule, so no name is written for a piece that is not there', () => {
    for (const [, , rules, layout] of CITIES) {
      const used = new Set(
        layout.flatMap((p) =>
          [p.asset, ...Object.values(p.phaseAssets ?? {})].map(
            (asset) => sceneryLabelFor(rules, { asset: asset!, x: p.x, z: p.z })?.detalle,
          ),
        ),
      );
      expect(rules.filter((r) => !used.has(r.detalle)).map((r) => r.title)).toEqual([]);
    }
  });

  it('tells neighbouring towns apart and leaves an unknown piece without a name', () => {
    const name = (asset: string, x: number, z: number) => sceneryLabelFor(CARAL_SCENERY, { asset, x, z })?.title;
    expect(name('house_common', 101, 49)).toBe('Casa de Miraya');
    expect(name('house_late', 103.5, 38.5)).toBe('Vivienda de Lurihuasi');
    expect(name('house_common', 45, 38)).toBe('Casa de Pueblo Nuevo');
    expect(name('nothing', 45, 38)).toBeUndefined();
  });
});
