"""Generate the tileable wall sets of the pre-Inca missions (docs/design/art-direction.md §7).

Writes src/assets/textures/materials/<set>_{diffuse,normal,roughness}.webp:

- wall_ashlar: Chavín's dressed facing, wide courses of long blocks alternating with thin ones, tight joints.
- wall_caral: Caral's retaining walls, long quarried stones wedged with stacks of small ones in clay mortar.
- wall_pirca: highland fieldstone in mud mortar (Wari and the Chavín houses).
- floor_pavers: pillow-shaped pavers for Chavín's plazas and terraces, a light stone each floor tints.
- plaster_hand: clay plaster smoothed by hand, near white because it multiplies the wall's own paint.

The stone is near neutral: the photographed sets it replaces under natural light are blue or almost black. Fully
procedural and seeded, so the output is reproducible.

Run from the repository root:
  python3 scripts/art/make_preinca_walls.py
"""

import os

import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'src', 'assets', 'textures', 'materials')
SIZE = 512


def value_noise(rng, rows, cols):
    """Tileable value noise: a random grid upsampled with wrap-around cosine interpolation."""
    grid = rng.random((rows, cols))

    def axis(cells):
        t = np.arange(SIZE) / SIZE * cells
        i0 = np.floor(t).astype(int) % cells
        f = (1 - np.cos((t - np.floor(t)) * np.pi)) / 2
        return i0, (i0 + 1) % cells, f

    r0, r1, fr = axis(rows)
    c0, c1, fc = axis(cols)
    a = grid[r0] * (1 - fr)[:, None] + grid[r1] * fr[:, None]
    return a[:, c0] * (1 - fc)[None, :] + a[:, c1] * fc[None, :]


def fractal(rng, cells, octaves=4):
    total = sum(value_noise(rng, cells * 2**i, cells * 2**i) * 0.5**i for i in range(octaves))
    return total / sum(0.5**i for i in range(octaves))


def split(rng, total, low, high):
    """Cut `total` into random runs between low and high that add up exactly."""
    runs = []
    while sum(runs) < total:
        runs.append(rng.uniform(low, high))
    return np.array(runs) * total / sum(runs)


def lay(rng, stones, joint, warp, rounding, relief):
    """Height, tone and mortar mask of stones given as (x, y, width, height) in pixels; the wall wraps."""
    y, x = np.mgrid[0:SIZE, 0:SIZE].astype(float)
    x = x + (fractal(rng, 5, 4) - 0.5) * warp
    y = y + (fractal(rng, 5, 4) - 0.5) * warp
    inside = np.full((SIZE, SIZE), -1e3)
    tone = np.zeros((SIZE, SIZE))
    lean = np.zeros((SIZE, SIZE))
    for sx, sy, w, h in stones:
        dx = (x - (sx + w / 2) + SIZE / 2) % SIZE - SIZE / 2
        dy = (y - (sy + h / 2) + SIZE / 2) % SIZE - SIZE / 2
        r = min(rounding, w / 2 - joint, h / 2 - joint)
        qx = np.abs(dx) - (w / 2 - joint / 2 - r)
        qy = np.abs(dy) - (h / 2 - joint / 2 - r)
        depth = r - np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) - np.minimum(np.maximum(qx, qy), 0)
        mine = depth > inside
        inside = np.where(mine, depth, inside)
        tone = np.where(mine, np.clip(rng.normal(0, 1), -1.4, 1.6), tone)
        lean = np.where(mine, (dx / w * rng.normal(0, 1) + dy / h * rng.normal(0, 1)) * 0.25, lean)
    face = np.clip(inside / relief, 0, 1)
    face = 1 - (1 - face) ** 2
    return face, tone, lean


def write(name, rgb, height, strength, rough):
    Image.fromarray((np.clip(rgb, 0, 1) * 255).astype(np.uint8)).save(
        os.path.join(OUT, f'{name}_diffuse.webp'), quality=84, method=6)
    dx = (np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)) * strength
    dy = (np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) * strength
    n = np.stack([-dx, dy, np.ones_like(height)], axis=-1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    Image.fromarray(((n * 0.5 + 0.5) * 255).astype(np.uint8)).save(
        os.path.join(OUT, f'{name}_normal.webp'), quality=84, method=6)
    grey = Image.fromarray((np.stack([np.clip(rough, 0, 1)] * 3, axis=-1) * 255).astype(np.uint8))
    grey.resize((256, 256)).save(os.path.join(OUT, f'{name}_roughness.webp'), quality=70, method=6)
    print(name, 'mean', (rgb.mean(axis=(0, 1)) * 255).round())


def masonry(name, rng, stones, *, joint, warp, rounding, relief, colour, spread, warm, mortar, shade, strength):
    face, tone, lean = lay(rng, stones, joint, warp, rounding, relief)
    grain = fractal(rng, 24, 4) - 0.5
    broad = fractal(rng, 3, 3) - 0.5
    level = 1 + spread * tone + 0.42 * grain + 0.12 * broad
    stone = np.array(colour)[None, None] * level[..., None]
    # Some blocks are warmer than others: one quarry, several beds.
    stone *= 1 + warm * np.clip(tone, -1.5, 1.5)[..., None] * np.array([1.0, 0.1, -1.0])
    stone *= (1 - shade * (1 - face))[..., None]
    clay = np.array(mortar)[None, None] * (1 + 0.5 * grain + 0.2 * broad)[..., None]
    mix = np.clip(face * 6, 0, 1)[..., None]
    height = face * (0.8 + 0.12 * tone) + lean * face + 0.18 * grain
    write(name, clay * (1 - mix) + stone * mix, height, strength, 0.86 + 0.1 * (1 - face) - 0.1 * grain)


def ashlar_stones(rng):
    stones, y = [], 0.0
    for wide in split(rng, SIZE, 74, 88):
        for h, low, high in ((wide * 0.7, 120, 230), (wide * 0.3, 60, 130)):
            x = rng.uniform(0, SIZE)
            for w in split(rng, SIZE, low, high):
                stones.append((x, y, w, h))
                x += w
            y += h
    return stones


def caral_stones(rng):
    stones, y = [], 0.0
    for h in split(rng, SIZE, 46, 84):
        x = rng.uniform(0, SIZE)
        for i, w in enumerate(split(rng, SIZE, 90, 190)):
            wedge = rng.uniform(13, 30)
            stones.append((x, y + h * 0.04, w - wedge, h * 0.92))
            yy = y
            for part in split(rng, h, h / 4.6, h / 2.6):
                stones.append((x + w - wedge, yy, wedge, part))
                yy += part
            x += w
        y += h
    return stones


def pirca_stones(rng):
    stones, y = [], 0.0
    for h in split(rng, SIZE, 34, 62):
        x = rng.uniform(0, SIZE)
        for w in split(rng, SIZE, 34, 92):
            stones.append((x, y + rng.uniform(-5, 5), w, h * rng.uniform(0.82, 1.08)))
            x += w
        y += h
    return stones


def pavers(rng):
    stones, y = [], 0.0
    for h in split(rng, SIZE, 50, 124):
        x = rng.uniform(0, SIZE)
        for w in split(rng, SIZE, 56, 190):
            stones.append((x, y + rng.uniform(-9, 9), w, h * rng.uniform(0.9, 1.1)))
            x += w
        y += h
    return stones


def plaster(rng):
    # Finger-wide strokes, mostly sideways, over a slow swell; a few hairline cracks and straw flecks.
    swell = fractal(rng, 3, 3) - 0.5
    y, x = np.mgrid[0:SIZE, 0:SIZE] / SIZE * 2 * np.pi
    sweep = value_noise(rng, 4, 3) * 3.0
    strokes = 0.5 + 0.5 * np.sin(17 * y + 5 * sweep + 2 * np.sin(2 * x + sweep))
    strokes *= 0.35 + 0.65 * value_noise(rng, 14, 5)
    grit = fractal(rng, 48, 3) - 0.5
    ridge = np.abs(fractal(rng, 5, 3) - 0.5)
    cracks = np.clip(1 - ridge / 0.006, 0, 1) * (value_noise(rng, 3, 3) > 0.58)
    height = 0.5 * swell + 0.045 * strokes + 0.14 * grit - 0.07 * cracks
    level = 0.9 + 0.2 * swell + 0.02 * (strokes - 0.35) + 0.12 * grit - 0.07 * cracks
    write('plaster_hand', level[..., None] * np.array([1.0, 0.99, 0.97]), height, 4.0, 0.93 - 0.1 * swell)


def main():
    rng = np.random.default_rng(950)
    masonry('wall_ashlar', rng, ashlar_stones(rng), joint=2.6, warp=3.5, rounding=4, relief=5,
            colour=(0.56, 0.545, 0.51), spread=0.1, warm=0.025, mortar=(0.27, 0.25, 0.22), shade=0.35, strength=2.6)
    rng = np.random.default_rng(2627)
    masonry('wall_caral', rng, caral_stones(rng), joint=3, warp=24, rounding=10, relief=9,
            colour=(0.585, 0.56, 0.515), spread=0.1, warm=0.02, mortar=(0.5, 0.42, 0.31), shade=0.45, strength=3.2)
    rng = np.random.default_rng(650)
    masonry('wall_pirca', rng, pirca_stones(rng), joint=3, warp=34, rounding=14, relief=12,
            colour=(0.5, 0.46, 0.405), spread=0.12, warm=0.03, mortar=(0.44, 0.35, 0.25), shade=0.45, strength=3.2)
    rng = np.random.default_rng(500)
    masonry('floor_pavers', rng, pavers(rng), joint=3, warp=22, rounding=16, relief=9,
            colour=(0.7, 0.68, 0.635), spread=0.045, warm=0.012, mortar=(0.55, 0.51, 0.44), shade=0.16, strength=1.6)
    plaster(np.random.default_rng(1450))


if __name__ == '__main__':
    main()
