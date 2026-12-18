"""Grass-tuft card atlas for the ground-cover instancer (Caral first).

Draws four tufts of thin, curved blades into a 2x2 atlas, RGBA: lush green, mixed green with dry tips,
straw-dry and a sparse short grama. Each blade is a tapered quadratic curve, darker at the root (self-shadow
and soil) and lighter at the tip; a few dead blades are brown. Drawn 4x supersampled for anti-aliased edges,
then the colour is bled under the transparent pixels so mipmaps do not darken the blade edges.

Deterministic. Run from the repository root:
  python3 scripts/art/build_grass_cards.py
Writes src/assets/textures/cover/caral_grass_cards.webp (512 x 384, four 256 x 192 tiles).
"""

import math
import random

from PIL import Image, ImageDraw, ImageFilter

TILE_W, TILE_H = 256, 192
SS = 4
OUT = 'src/assets/textures/cover/caral_grass_cards.webp'

# (blades, max height share, root colour, mid colour, tip colour, dead share, spread)
VARIANTS = [
    (70, 0.95, (40, 58, 22), (92, 118, 46), (150, 162, 82), 0.05, 0.42),  # lush
    (62, 0.9, (46, 58, 24), (104, 116, 50), (178, 164, 96), 0.12, 0.44),  # mixed, dry tips
    (58, 0.85, (70, 62, 34), (150, 132, 76), (206, 188, 128), 0.3, 0.46),  # straw-dry
    (44, 0.55, (44, 56, 24), (98, 112, 48), (160, 158, 90), 0.15, 0.48),  # sparse short grama
]


def lerp(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def draw_tile(variant, seed):
    blades, height, root, mid, tip, dead, spread = variant
    rng = random.Random(seed)
    w, h = TILE_W * SS, TILE_H * SS
    img = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    order = sorted(range(blades), key=lambda _: rng.random())
    for k in order:
        # Roots gathered near the centre; blades lean out, the outer ones more.
        x0 = w * (0.5 + rng.gauss(0, 0.07))
        lean = (x0 / w - 0.5) * 2.2 + rng.uniform(-spread, spread)
        bh = h * height * rng.uniform(0.45, 1.0)
        x2 = x0 + lean * bh * rng.uniform(0.35, 0.75)
        y2 = h - bh
        cx = x0 + (x2 - x0) * 0.25
        cy = h - bh * rng.uniform(0.55, 0.8)
        width = SS * rng.uniform(2.2, 3.8)
        is_dead = rng.random() < dead
        tone = rng.uniform(0.82, 1.12)
        steps = 14
        left, right = [], []
        for i in range(steps + 1):
            t = i / steps
            px = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x2
            py = (1 - t) ** 2 * h + 2 * (1 - t) * t * cy + t * t * y2
            dx = 2 * (1 - t) * (cx - x0) + 2 * t * (x2 - cx)
            dy = 2 * (1 - t) * (cy - h) + 2 * t * (y2 - cy)
            n = math.hypot(dx, dy) or 1.0
            nx, ny = -dy / n, dx / n
            half = width * (1 - t) ** 0.8 * 0.5 + SS * 0.25
            left.append((px + nx * half, py + ny * half))
            right.append((px - nx * half, py - ny * half))
        # Colour by height along the blade, drawn as short segments.
        for i in range(steps):
            t = (i + 0.5) / steps
            col = lerp(root, mid, min(1.0, t * 1.8)) if t < 0.55 else lerp(mid, tip, (t - 0.55) / 0.45)
            if is_dead:
                col = lerp(col, (140, 112, 70), 0.75)
            col = tuple(int(max(0, min(255, c * tone))) for c in col)
            quad = [left[i], left[i + 1], right[i + 1], right[i]]
            draw.polygon(quad, fill=(*col, 255))
    img = img.resize((TILE_W, TILE_H), Image.LANCZOS)
    return img


def bleed(img):
    """Fill transparent pixels with the nearby blade colour (alpha unchanged)."""
    rgb = img.convert('RGB')
    alpha = img.getchannel('A')
    solid = alpha.point(lambda a: 255 if a > 8 else 0)
    grown = Image.composite(rgb, Image.new('RGB', img.size, (0, 0, 0)), solid)
    acc = grown
    mask = solid
    for _ in range(12):
        blur = acc.filter(ImageFilter.MaxFilter(3))
        acc = Image.composite(acc, blur, mask)
        mask = mask.filter(ImageFilter.MaxFilter(3))
    out = Image.composite(rgb, acc, solid)
    out.putalpha(alpha)
    return out


def main():
    atlas = Image.new('RGBA', (TILE_W * 2, TILE_H * 2), (0, 0, 0, 0))
    for i, variant in enumerate(VARIANTS):
        tile = draw_tile(variant, 101 + i)
        atlas.paste(tile, ((i % 2) * TILE_W, (i // 2) * TILE_H))
    bleed(atlas).save(OUT, 'WEBP', quality=90, method=6, exact=True)
    print('wrote', OUT)


if __name__ == '__main__':
    main()
