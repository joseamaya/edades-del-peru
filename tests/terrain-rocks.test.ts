import { describe, expect, it } from 'vitest';
import { decodeAuthoredRocks, sampleAuthoredHeight } from '../src/model/defs/authoredTerrain';
import { getAuthoredSite } from '../src/model/defs/sites';

describe('authored relief rocks', () => {
  const field = getAuthoredSite('caral_site')!.heightField!;
  const rocks = decodeAuthoredRocks(field);

  it('decodes outcrops, boulders and stones inside the map', () => {
    const kinds = new Set(rocks.map((r) => r.kind));
    expect(kinds).toEqual(new Set(['outcrop', 'boulder', 'stone']));
    for (const rock of rocks) {
      expect(rock.x).toBeGreaterThan(0);
      expect(rock.x).toBeLessThan(field.worldSize);
      expect(rock.z).toBeGreaterThan(0);
      expect(rock.z).toBeLessThan(field.worldSize);
      expect(rock.size).toBeGreaterThan(0.2);
      expect(rock.size).toBeLessThan(6);
    }
  });

  it('keeps the rocks out of the water', () => {
    for (const rock of rocks) expect(sampleAuthoredHeight(field, rock.x, rock.z)).toBeGreaterThan(2.6);
  });

  it('puts the big outcrops on the hills, not on the city terrace', () => {
    const outcrops = rocks.filter((r) => r.kind === 'outcrop');
    expect(outcrops.length).toBeGreaterThan(50);
    // The terrace sits at 8 m; the foothills and lomas rise above it.
    for (const rock of outcrops) expect(sampleAuthoredHeight(field, rock.x, rock.z)).toBeGreaterThan(8.5);
  });
});
