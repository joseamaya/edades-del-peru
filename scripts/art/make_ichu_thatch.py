"""Generate the tileable ichu-thatch set for roofs under natural light.

Writes src/assets/textures/materials/roof_ichu_{diffuse,normal,roughness}.webp (1024 px). Bundled straw laid
in overlapping courses, the strands running down the slope (V). The mean albedo is the art guide's thatch,
`#b49b6a` (docs/design/art-direction.md §8), weathered to `#8c774d` under each course, so a roof needs no
warm tint on top. Fully procedural and seeded: the output is reproducible and no photograph is used.

Run from the repository root:
  python3 scripts/art/make_ichu_thatch.py
"""

import os

import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'src', 'assets', 'textures', 'materials')
SIZE = 1024
COURSES = 5
STRANDS = 26000
STRAW = np.array([0xB4, 0x9B, 0x6A]) / 255
WEATHERED = np.array([0x8C, 0x77, 0x4D]) / 255


def value_noise(rng, cells_y, cells_x):
    """Tileable value noise on a (cells_y, cells_x) grid."""
    grid = rng.random((cells_y, cells_x))

    def axis(cells):
        t = np.arange(SIZE) / SIZE * cells
        i0 = np.floor(t).astype(int) % cells
        f = (1 - np.cos((t - np.floor(t)) * np.pi)) / 2
        return i0, (i0 + 1) % cells, f

    y0, y1, fy = axis(cells_y)
    x0, x1, fx = axis(cells_x)
    rows = grid[y0] * (1 - fy)[:, None] + grid[y1] * fy[:, None]
    return rows[:, x0] * (1 - fx)[None, :] + rows[:, x1] * fx[None, :]


def main():
    rng = np.random.default_rng(1024)
    height = np.zeros((SIZE, SIZE))
    tone = np.full((SIZE, SIZE), 0.5)
    # Strands, bottom layer first: each is a thin, slightly leaning line that wraps around the tile.
    lengths = rng.integers(70, 210, STRANDS)
    xs = rng.random(STRANDS) * SIZE
    ys = rng.random(STRANDS) * SIZE
    leans = rng.normal(0, 0.075, STRANDS)
    shades = rng.normal(0.5, 0.27, STRANDS)
    widths = rng.choice([1, 2, 2, 3], STRANDS)
    for i in range(STRANDS):
        t = np.arange(lengths[i])
        row = (ys[i] + t).astype(int) % SIZE
        centre = xs[i] + t * leans[i]
        level = 0.35 + 0.65 * i / STRANDS
        for k in range(widths[i]):
            col = (centre + k).astype(int) % SIZE
            height[row, col] = level - 0.12 * abs(k - (widths[i] - 1) / 2)
            tone[row, col] = shades[i]

    # Courses: the butt ends stand proud and shade the top of the course below, along a ragged line.
    ragged = (value_noise(rng, 1, 40)[0] - 0.5) * 0.22 + (value_noise(rng, 1, 420)[0] - 0.5) * 0.4
    v = (np.arange(SIZE)[:, None] / SIZE * COURSES + ragged[None, :]) % 1.0
    course = v**1.6
    shade = 1 - 0.24 * np.exp(-v / 0.16)
    height = height * 0.7 + course * 0.3

    # Weather: broad patches greyer and darker, never a repeating blotch strong enough to read as a tile.
    weather = value_noise(rng, 3, 4) * 0.6 + value_noise(rng, 7, 9) * 0.4
    mix = np.clip(0.18 + 0.5 * (weather - 0.5) + 0.45 * (0.5 - tone), 0, 1)[..., None]
    rgb = STRAW * (1 - mix) + WEATHERED * mix
    rgb = rgb * (0.74 + 0.52 * np.clip(tone, 0, 1))[..., None] * shade[..., None]
    rgb *= STRAW / rgb.mean(axis=(0, 1))
    Image.fromarray((np.clip(rgb, 0, 1) * 255).astype(np.uint8)).save(
        os.path.join(OUT, 'roof_ichu_diffuse.webp'), quality=84, method=6)

    strength = 1.7
    dx = (np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)) * strength
    dy = (np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) * strength
    n = np.stack([-dx, dy, np.ones_like(height)], axis=-1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    Image.fromarray(((n * 0.5 + 0.5) * 255).astype(np.uint8)).save(
        os.path.join(OUT, 'roof_ichu_normal.webp'), quality=84, method=6)
    rough = np.clip(0.9 + 0.1 * (1 - height), 0, 1)
    Image.fromarray((np.stack([rough] * 3, axis=-1) * 255).astype(np.uint8)).resize((512, 512)).save(
        os.path.join(OUT, 'roof_ichu_roughness.webp'), quality=70, method=6)


if __name__ == '__main__':
    main()
