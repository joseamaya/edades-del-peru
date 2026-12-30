import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { CHIMU_COAST_ROAD } from '../src/model/defs/esplanades';
import { TAMBOTOCO_HEADWATER } from '../src/model/defs/tambotocoLayout';
import { YAHUAR_SITE_HEIGHTMAP } from '../src/model/defs/yahuarRelief';
import { TAMBOTOCO_HEIGHTMAP } from '../src/model/defs/tambotocoHeightmap';
import { canalFlowTexture } from '../src/rendering/canal';
import { streamGeometry } from '../src/rendering/warScenery';
import { distanceToPolyline } from '../src/util/math';

const MAP = 320;

/** Bilinear height of a square field over the 320 m map. */
function sampler(field: Float32Array) {
  const n = Math.sqrt(field.length);
  const cell = MAP / (n - 1);
  return (x: number, z: number) => {
    const [gx, gz] = [x / cell, z / cell];
    const [ix, iz] = [Math.min(n - 2, Math.floor(gx)), Math.min(n - 2, Math.floor(gz))];
    const [fx, fz] = [gx - ix, gz - iz];
    const h = (i: number, j: number) => field[j * n + i]!;
    return (
      (h(ix, iz) * (1 - fx) + h(ix + 1, iz) * fx) * (1 - fz) + (h(ix, iz + 1) * (1 - fx) + h(ix + 1, iz + 1) * fx) * fz
    );
  };
}

const mission = (id: string) => MISSIONS.find((m) => m.id === id)!;

describe("Tambotoco's water", () => {
  const ground = sampler(TAMBOTOCO_HEIGHTMAP);
  const canal = mission('m_tambotoco').layout!.canal!.path!.map((p) => ({ x: p.x * MAP, z: p.z * MAP }));

  it('takes the acequia from the stream and lets it fall all the way to the fields', () => {
    const stream = TAMBOTOCO_HEADWATER.map((p) => [p.x, p.z] as const);
    expect(distanceToPolyline(canal[0]!.x, canal[0]!.z, stream)).toBeLessThan(6);
    let lowest = Infinity;
    for (let i = 1; i < canal.length; i++) {
      const [a, b] = [canal[i - 1]!, canal[i]!];
      const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z));
      for (let k = 0; k < steps; k++) {
        const h = ground(a.x + ((b.x - a.x) * k) / steps, a.z + ((b.z - a.z) * k) / steps);
        expect(h, `leg ${i}, metre ${k}`).toBeLessThan(lowest + 0.15);
        lowest = Math.min(lowest, h);
      }
    }
    expect(ground(canal[0]!.x, canal[0]!.z) - lowest).toBeGreaterThan(1);
  });

  it('draws the stream facing up, never climbing, from a thread to its full breadth', () => {
    const stream = streamGeometry(TAMBOTOCO_HEADWATER, 3.4, ground);
    const at = stream.getAttribute('position');
    const rows = at.count / 5;
    const width = (r: number) => Math.hypot(at.getX(r * 5) - at.getX(r * 5 + 4), at.getZ(r * 5) - at.getZ(r * 5 + 4));
    for (let r = 1; r < rows; r++) expect(at.getY(r * 5)).toBeLessThanOrEqual(at.getY((r - 1) * 5) + 1e-6);
    expect(width(0)).toBeLessThan(0.8);
    expect(width(rows - 2)).toBeGreaterThan(2.8);
    const normals = stream.getAttribute('normal');
    for (let i = 0; i < normals.count; i++) expect(normals.getY(i)).toBeGreaterThan(0);
  });
});

it('runs the streaks of a canal along its flow, and those of a spring along theirs', () => {
  const spring = canalFlowTexture().image.data as Uint8Array;
  const canal = canalFlowTexture('u').image.data as Uint8Array;
  const size = canalFlowTexture().image.width;
  for (const [x, y] of [
    [3, 20],
    [40, 7],
    [11, 50],
  ] as const)
    expect(canal[(x * size + y) * 4]).toBe(spring[(y * size + x) * 4]);
});

it('keeps the coast road of La Guerra del Norte clear of trees', () => {
  const cleared = mission('m6_chimu_inca').layout!.site!.cleared!;
  const size = mission('m6_chimu_inca').map.size;
  for (const [x, z] of CHIMU_COAST_ROAD)
    for (const side of [-2.7, 0, 2.7])
      expect(
        cleared.some((c) => Math.abs(x + side - c.x * size) <= c.rx * size && Math.abs(z - c.z * size) <= c.rz * size),
        `road at ${x.toFixed(0)},${z}`,
      ).toBe(true);
});

it('opens a vale between Carmenca and the upper town, not a notch', () => {
  const ground = sampler(YAHUAR_SITE_HEIGHTMAP);
  for (let z = 146; z <= 170; z += 4) {
    const foot = Math.min(...[178, 180, 182, 184, 186].map((x) => ground(x, z)));
    // The floor lies little below its two sides, and falls gently towards the plaza.
    expect(Math.min(ground(174, z), ground(190, z)) - foot, `across z ${z}`).toBeLessThan(1.8);
    expect(Math.abs(ground(182, z) - ground(182, z + 4)), `down z ${z}`).toBeLessThan(1.8);
  }
});
