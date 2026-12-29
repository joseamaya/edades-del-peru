import { describe, expect, it } from 'vitest';
import { Fow } from '../src/game/Fow';
import { FowTexture } from '../src/rendering/FowTexture';

const make = () => {
  const fow = new Fow(128, 64);
  const texture = new FowTexture(fow);
  const at = (x: number, z: number) => (texture.texture.image.data as Uint8Array)[(z * 64 + x) * 4]!;
  return { fow, texture, at };
};

describe('fog of war texture', () => {
  it('keeps the three states whole away from the edges', () => {
    const { fow, texture, at } = make();
    expect(at(32, 32)).toBe(0);
    fow.reveal(65, 65, 20);
    texture.upload();
    expect(at(32, 32)).toBe(255);
    expect(at(2, 2)).toBe(0);
    fow.decay();
    texture.upload();
    expect(at(32, 32)).toBe(150);
  });

  it('fades across the edge of the sight, never rising outwards', () => {
    const { fow, texture, at } = make();
    fow.reveal(65, 65, 20);
    texture.upload();
    const ray = Array.from({ length: 18 }, (_, i) => at(32 + i, 32));
    for (let i = 1; i < ray.length; i++) expect(ray[i]).toBeLessThanOrEqual(ray[i - 1]!);
    expect(ray.filter((v) => v > 0 && v < 255).length).toBeGreaterThanOrEqual(3);
  });

  it('leaves the grid the rules read as it was', () => {
    const { fow, texture } = make();
    fow.reveal(65, 65, 20);
    texture.upload();
    expect(fow.isVisible(65 + 19, 65)).toBe(true);
    expect(fow.isExplored(65 + 25, 65)).toBe(false);
  });

  it('uploads nothing when a step ends with the same sight', () => {
    const { fow, texture } = make();
    fow.reveal(65, 65, 20);
    texture.upload();
    const { version } = texture.texture;
    fow.decay();
    fow.reveal(65, 65, 20);
    texture.upload();
    expect(texture.texture.version).toBe(version);
  });
});
