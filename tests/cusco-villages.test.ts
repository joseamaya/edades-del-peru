import { describe, expect, it } from 'vitest';
import { getMission } from '../src/campaign/defs/campaign';
import { BuildingKind } from '../src/core/types';
import { JUNTA_COLONIAL_LAYOUT, juntaWorksBlockers } from '../src/model/defs/juntaWorks';
import { JUNTA_CUARTEL } from '../src/model/defs/juntaValley';
import { PEASANT_SPEC, PEASANT_VARIANTS } from '../src/model/defs/postColonialCharacters';
import { RIG_VARIANT_CLIPS } from '../src/model/defs/modelAssets';
import { sampleAuthoredHeight } from '../src/model/defs/authoredTerrain';
import { TUPAC_HEIGHTFIELD } from '../src/model/defs/tupacHeightmap';
import { REBELLION } from '../src/model/defs/tupacValley';
import { TUPAC_COLONIAL_LAYOUT, tupacWorksBlockers } from '../src/model/defs/tupacWorks';

const WATER = 2.2;
const inside = (blockers: ReadonlyArray<{ x: number; z: number; w: number; d: number }>, x: number, z: number) =>
  blockers.some((b) => Math.abs(x - b.x) < b.w / 2 + 0.5 && Math.abs(z - b.z) < b.d / 2 + 0.5);

describe('the villages and towns of the Cusco, 1780 and 1814', () => {
  it('roofs every village with straw and lights both missions like the Inca ones', () => {
    for (const p of [REBELLION.pomacanchi, REBELLION.acomayo, REBELLION.acos]) {
      const near = TUPAC_COLONIAL_LAYOUT.filter((q) => Math.hypot(q.x - p.x, q.z - p.z) < 16);
      expect(near).toHaveLength(4);
      for (const q of near) expect(q.asset).toMatch(/^casas?_paja$/);
    }
    for (const id of ['m7_tupac_amaru', 'm_junta_cusco'])
      expect(getMission(id)?.atmosphere?.naturalLight, id).toBeDefined();
  });

  it('leaves the patio of the obraje and the yard of the barracks open, with their way in', () => {
    const obraje = tupacWorksBlockers();
    for (const z of [-4, 0, 4, 8, 13])
      expect(inside(obraje, REBELLION.obraje.x, REBELLION.obraje.z + z), `${z}`).toBe(false);
    expect(inside(obraje, REBELLION.obraje.x, REBELLION.obraje.z - 10)).toBe(true);
    const barracks = juntaWorksBlockers();
    for (const z of [-13, -6, 0, 6]) expect(inside(barracks, JUNTA_CUARTEL.x, JUNTA_CUARTEL.z + z), `${z}`).toBe(false);
    expect(JUNTA_COLONIAL_LAYOUT.filter((p) => p.asset === 'crujia')).toHaveLength(6);
  });

  it('keeps the Vilcanota whole at the ford, and shallow enough to wade', () => {
    const ford = sampleAuthoredHeight(TUPAC_HEIGHTFIELD, 263.6, 156);
    expect(ford).toBeLessThan(WATER - 0.2);
    expect(ford).toBeGreaterThan(WATER - 0.75);
  });

  it('gives each side its own seat from the opening', () => {
    expect(getMission('m7_tupac_amaru')).toMatchObject({
      openingBuildingModels: true,
      buildingModels: { [BuildingKind.CENTER]: { type: 'casa_tungasuca' } },
    });
    expect(getMission('m_junta_cusco')).toMatchObject({
      openingBuildingModels: true,
      buildingModels: {
        [BuildingKind.CENTER]: { type: 'casona_cusco' },
        [BuildingKind.HOUSE]: { type: 'casa_paja' },
      },
    });
  });

  it('dresses the crews in plain clothes, with no arms or sign of an army', () => {
    expect(PEASANT_SPEC).toMatchObject({ hat: 'none', sidearm: 'none', barefoot: true });
    for (const variant of PEASANT_VARIANTS) expect(RIG_VARIANT_CLIPS[variant], variant).toBeDefined();
  });
});
