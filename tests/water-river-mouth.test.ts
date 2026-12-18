import { describe, expect, it } from 'vitest';
import { CARAL_COAST, CARAL_RIVER } from '../src/model/defs/sites';
import { riverMouth } from '../src/rendering/Water';

describe('riverMouth', () => {
  it('finds where the Supe meets the coastline, at its downstream end', () => {
    const size = 320;
    const mouth = riverMouth(CARAL_RIVER.path, CARAL_COAST.x, size);
    expect(mouth).not.toBeNull();
    const [x, z] = mouth!;
    // The Supe reaches the sea near the south of the map, on the coastline (x 16..27 m).
    expect(z).toBeGreaterThan(240);
    expect(x).toBeLessThan(30);
    expect(x).toBeGreaterThan(5);
  });

  it('is null without a coastline or when the river never reaches it', () => {
    expect(riverMouth(CARAL_RIVER.path, null, 320)).toBeNull();
    expect(
      riverMouth(
        [
          [200, 0],
          [210, 100],
        ],
        [20, 20, 20],
        320,
      ),
    ).toBeNull();
  });
});
