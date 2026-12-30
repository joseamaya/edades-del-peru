#!/usr/bin/env python3
"""Generate the authored Vilcabamba 1572 heightfield and its painted ground (320 m native map).

`m_vilcabamba` plays on its own map (`src/model/defs/vilcabamba1572Valley.ts` holds the same places): one road through
the forest of Cuyauchaca, the split rock over the river, the half moon under the ridge of Huayna Pucara, the fields and
the city on its terrace, and the river bank that the court follows in its flight. Forested hills close the rest.
"""

from __future__ import annotations

import math
import subprocess
from pathlib import Path

from build_geographic_heightmaps import GROUND_SIZE, normalize, pack_indices, quantize_palette, smooth
from reencode_heightmaps import encode as encode_heights, reencode_file

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'src/model/defs/vilcabamba1572Heightmap.ts'

SIZE = 320
N = 321
RIVER = ((186, 0), (192, 20), (214, 36), (246, 44), (276, 62), (292, 92), (294, 126), (284, 158), (264, 182), (250, 208),
         (246, 232), (230, 260), (204, 276), (168, 284), (128, 280), (92, 286), (56, 290), (28, 284), (0, 292))  # fmt: skip
# Ways with their height: x, z, metres. The half width of each follows it.
ROAD = ((0.0, 48.0, 5.6), (44.0, 46.0, 5.6), (78.0, 50.0, 5.6), (112.0, 48.0, 5.6), (154.0, 50.0, 5.8), (184.0, 50.0, 6.0),
        (206.0, 52.0, 6.6), (224.0, 54.0, 7.0), (242.0, 59.0, 6.8), (258.0, 71.0, 6.4), (273.0, 92.0, 6.4),
        (281.0, 118.0, 6.6), (277.0, 142.0, 6.4), (264.0, 162.0, 6.2), (250.0, 178.0, 6.0), (238.0, 196.0, 5.8),
        (226.0, 208.0, 5.8), (194.0, 206.0, 5.8), (172.0, 198.0, 6.0))  # fmt: skip
TRAILS = (
    ((12.0, 48.0, 5.6), (40.0, 28.0, 5.8), (76.0, 24.0, 5.8), (108.0, 32.0, 5.7), (124.0, 46.0, 5.6)),
    ((12.0, 48.0, 5.6), (40.0, 66.0, 5.8), (76.0, 70.0, 5.8), (106.0, 64.0, 5.7), (124.0, 50.0, 5.6)),
)  # fmt: skip
# The way up behind the ridge, along its crest and down to the fort; the ledge over the pass hangs from it.
CREST = ((166.0, 58.0, 5.8), (178.0, 74.0, 8.0), (190.0, 86.0, 11.5), (204.0, 92.0, 14.8), (218.0, 95.0, 16.6), (234.0, 104.0, 17.4),
         (243.0, 122.0, 17.4), (242.0, 142.0, 14.8), (236.0, 162.0, 10.5), (246.0, 171.0, 7.4), (252.0, 176.0, 6.0))  # fmt: skip
# From the fort's gate down to the road.
GATE = ((236.0, 162.0, 10.5), (238.0, 164.5, 10.2), (242.5, 169.5, 8.2), (247.0, 174.0, 6.1), (253.0, 182.0, 6.0))
LEDGE = ((218.0, 95.0, 16.6), (222.0, 86.0, 14.6), (222.0, 78.0, 13.0))
WAYS_OUT = (
    ((122.0, 166.0, 6.0), (122.0, 152.0, 6.4), (120.0, 136.0, 7.6), (122.0, 120.0, 8.4)),
    ((92.0, 198.0, 6.0), (76.0, 196.0, 6.6), (60.0, 192.0, 7.6)),
)
BANK = ((224.0, 214.0, 5.8), (225.0, 232.0, 5.6), (217.0, 248.0, 5.2), (208.0, 258.0, 5.0), (184.0, 266.0, 4.8), (152.0, 268.0, 4.8), (122.0, 266.0, 4.8),
        (92.0, 270.0, 5.0), (62.0, 274.0, 5.0), (44.0, 270.0, 5.2), (28.0, 250.0, 5.6), (24.0, 218.0, 6.0))  # fmt: skip
# A crag between the forest and the city: whoever wants to reach it goes by the road.
CRAG = ((-10.0, 101.0), (60.0, 99.0), (122.0, 95.0), (150.0, 96.0), (182.0, 112.0), (212.0, 120.0), (222.0, 140.0), (216.0, 166.0), (218.0, 186.0))
# The shallow under the archers' rope bridge: bed under a hand of water from bank to bank, as wide as the river above it.
CROSSING = ((272.0, 148.0, 6.4), (277.0, 148.0, 4.4), (281.5, 148.0, 2.0), (283.5, 148.0, 1.75), (291.0, 148.0, 1.75),
            (293.0, 148.0, 2.0), (297.5, 148.0, 4.4), (303.0, 148.0, 7.0))  # fmt: skip
CITY = (136.0, 197.0)
CITY_Y = 6.0
FORT = (236.0, 162.0)
BOHIO = (92.0, 259.0)
CLEARING = (24.0, 218.0)
MARCANAY = (200.0, 212.0)


def noise(x: float, z: float) -> float:
    return (
        math.sin(x * 0.067 + z * 0.103 + 0.9) * 0.36
        + math.sin(x * 0.17 - z * 0.21 + 2.1) * 0.22
        + math.sin(x * 0.39 + z * 0.35 - 0.3) * 0.11
    )


def nearest(x: float, z: float, path) -> tuple[float, float]:
    """Distance to a path and, for paths that carry a height, the height there."""
    best, level = 1e9, 0.0
    for a, b in zip(path, path[1:]):
        dx, dz = b[0] - a[0], b[1] - a[1]
        t = max(0.0, min(1.0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)))
        d = math.hypot(x - (a[0] + t * dx), z - (a[1] + t * dz))
        if d < best:
            best = d
            level = a[2] + (b[2] - a[2]) * t if len(a) > 2 else 0.0
    return best, level


def patch(x: float, z: float, centre: tuple[float, float], rx: float, rz: float, edge: float = 0.35) -> float:
    """1 inside an ellipse, fading out past its rim."""
    r = math.hypot((x - centre[0]) / rx, (z - centre[1]) / rz) + 0.06 * noise(x * 1.7, z * 1.7)
    return 1.0 - smooth(1.0, 1.0 + edge, r)


def far_bank(x: float, z: float) -> float:
    """1 on the outer side of the river: the shelf of the archers and the wall of forest behind it."""
    return smooth(288.0, 296.0, x) * smooth(66.0, 84.0, z) * (1.0 - smooth(156.0, 172.0, z))


def city_floor(x: float, z: float) -> float:
    d = max(abs(x - CITY[0]) - 38.0, abs(z - CITY[1]) - 34.0)
    return 1.0 - smooth(0.0, 11.0, d + 3.0 * noise(x, z))


def z_at(path, x: float) -> float:
    """The path's z over `x`; only for the eastward stretch between the forest and the bend."""
    for p, q in zip(path, path[1:]):
        if p[0] <= x <= q[0] and q[0] > p[0]:
            return p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0])
    return 0.0


def river_z(x: float) -> float:
    return z_at(RIVER, x) if x >= 186.0 else 999.0


def road_z(x: float) -> float:
    return z_at(ROAD, x)


def vilcabamba(x: float, z: float) -> float:
    # Forested hills everywhere the road does not go.
    h = 14.0 + 3.0 * noise(x * 0.8, z * 0.8) + 3.0 * math.sin(x * 0.031 + 0.5) * math.sin(z * 0.037)
    # The floor of the forest of Cuyauchaca: flat, room to fight among the trees.
    floor = (1.0 - smooth(148.0, 172.0, x + 5.0 * noise(x, z))) * smooth(6.0, 18.0, z) * (1.0 - smooth(76.0, 92.0, z))
    h = h * (1.0 - floor) + (5.6 + 0.35 * noise(x * 1.6, z * 1.6)) * floor
    d, _ = nearest(x, z, CRAG)
    h += 10.0 * (1.0 - smooth(1.0, 11.0, d))
    for centre, rx, rz, level in (
        (MARCANAY, 34.0, 20.0, 5.8),
        (BOHIO, 27.0, 17.0, 5.0),
        (CLEARING, 15.0, 16.0, 6.0),
        ((122.0, 120.0), 15.0, 12.0, 8.4),
        ((60.0, 192.0), 13.0, 13.0, 7.6),
        ((208.0, 256.0), 14.0, 10.0, 5.0),
        ((152.0, 266.0), 20.0, 8.0, 4.8),
        ((166.0, 54.0), 14.0, 10.0, 5.9),
    ):
        k = patch(x, z, centre, rx, rz)
        h = h * (1.0 - k) + (level + 0.15 * noise(x * 2.0, z * 2.0)) * k
    k = city_floor(x, z)
    h = h * (1.0 - k) + CITY_Y * k
    shelf = far_bank(x, z)
    h = h * (1.0 - shelf) + (7.0 + 9.0 * smooth(312.0, 320.0, x)) * shelf
    # The ridge: a narrow back, bare on the river side.
    d, level = nearest(x, z, CREST)
    ridge = 1.0 - smooth(5.0, 11.0, d + 1.0 * noise(x * 2.0, z * 2.0))
    h = h * (1.0 - ridge) + level * ridge
    d, level = nearest(x, z, LEDGE)
    k = 1.0 - smooth(4.5, 8.5, d)
    h = h * (1.0 - k) + level * k
    k = patch(x, z, FORT, 14.5, 12.5, 0.3)
    h = h * (1.0 - k) + 10.5 * k
    d, level = nearest(x, z, GATE)
    k = 1.0 - smooth(3.5, 8.5, d)
    h = h * (1.0 - k) + level * k
    # The road narrows at the split rock and along the half moon.
    d, level = nearest(x, z, ROAD)
    pinch = smooth(196.0, 210.0, x) * (1.0 - smooth(236.0, 250.0, x)) * (1.0 - smooth(80.0, 90.0, z))
    # On the river side the rock falls straight to the water: nothing stands between the ledge and the drop.
    if river_z(x) < z < road_z(x):
        open_side = smooth(192.0, 202.0, x) * (1.0 - smooth(246.0, 258.0, x))
        h = h * (1.0 - open_side) + min(h, level - 0.4) * open_side
    half = 7.0 - 3.2 * pinch
    k = 1.0 - smooth(half, half + 4.5 - 2.0 * pinch, d)
    h = h * (1.0 - k) + level * k
    for way, half in ((TRAILS[0], 4.0), (TRAILS[1], 4.0), (WAYS_OUT[0], 6.0), (WAYS_OUT[1], 6.0), (BANK, 6.5)):
        d, level = nearest(x, z, way)
        k = 1.0 - smooth(half, half + 6.0, d)
        h = h * (1.0 - k) + level * k
    bed = 1.0 - smooth(4.2, 8.6 + 1.2 * noise(x * 2.0, z * 2.0), nearest(x, z, RIVER)[0])
    h = h * (1.0 - bed) + min(h, 0.8) * bed
    d, level = nearest(x, z, CROSSING)
    k = 1.0 - smooth(2.6, 6.0, d)
    h = h * (1.0 - k) + level * k
    return max(0.4, h)


def line(path) -> str:
    return '[' + ', '.join(f'[{p[0]:g}, {p[1]:g}]' for p in path) + ']'


def slope_at(x: float, z: float) -> float:
    return math.hypot(vilcabamba(x + 1, z) - vilcabamba(x - 1, z), vilcabamba(x, z + 1) - vilcabamba(x, z - 1)) / 2.0


def paint(x: float, z: float) -> tuple[float, float, float, float]:
    slope = slope_at(x, z)
    # The bare rock of the pass and of the ridge over the road; the rest of the slopes are under forest.
    crag = max(
        patch(x, z, (226.0, 58.0), 30.0, 17.0, 0.5),
        smooth(246.0, 254.0, x) * (1.0 - smooth(150.0, 166.0, z)) * smooth(60.0, 70.0, z),
    )
    rock = smooth(0.35, 0.7, slope) * (0.25 + 0.75 * crag)
    mottle = 0.85 + 0.3 * (0.5 + 0.5 * math.sin(x * 0.11 + 1.3) * math.sin(z * 0.09 + 0.4))
    gravel = 1.0 - smooth(8.0, 13.0, nearest(x, z, RIVER)[0])
    trodden = max(
        1.0 - smooth(1.6, 4.4, nearest(x, z, ROAD)[0]),
        0.8 * (1.0 - smooth(1.2, 3.4, min(nearest(x, z, p)[0] for p in (*TRAILS, *WAYS_OUT, BANK)))),
        0.7 * (1.0 - smooth(1.5, 4.0, min(nearest(x, z, CREST)[0], nearest(x, z, LEDGE)[0]))),
        0.55 * city_floor(x, z),
        0.8 * patch(x, z, (136.0, 198.0), 14.0, 11.0, 0.3),
        0.7 * patch(x, z, FORT, 10.0, 8.0, 0.4),
        0.6 * patch(x, z, BOHIO, 21.0, 12.0, 0.4),
        0.5 * patch(x, z, CLEARING, 7.0, 7.0, 0.6),
    )
    open_ground = 1.0 - rock
    grass = open_ground * 0.95 * (1.0 - 0.9 * trodden) * (1.0 - 0.8 * gravel) * mottle
    dirt = open_ground * (0.16 + 0.8 * trodden)
    sand = open_ground * (0.02 + 0.75 * gravel + 0.08 * trodden)
    return normalize((grass, dirt, sand, rock))


def main() -> None:
    step = SIZE / (N - 1)
    values = [max(300, round(vilcabamba(ix * step, iz * step) * 1000.0)) for iz in range(N) for ix in range(N)]
    b64 = encode_heights(values)
    cells: list[tuple[int, int, int, int]] = []
    for gz in range(GROUND_SIZE):
        z = (gz + 0.5) * SIZE / GROUND_SIZE
        for gx in range(GROUND_SIZE):
            x = (gx + 0.5) * SIZE / GROUND_SIZE
            cells.append(tuple(max(0, min(255, round(w * 255))) for w in paint(x, z)))  # type: ignore[arg-type]
    palette, indices = quantize_palette(cells)
    ground_b64 = pack_indices(indices)
    palette_ts = ', '.join('[' + ', '.join(str(c) for c in entry) + ']' for entry in palette)

    text = (
        '// Generated by scripts/build_vilcabamba1572_heightmap.py. Do not edit by hand.\n'
        "import { decodeHeightmap } from './heightmapCodec';\n"
        "import { decodePalettizedGround, type GroundPaletteEntry } from './groundCodec';\n"
        "import type { AuthoredHeightField } from './authoredTerrain';\n"
        '\n'
        f'export const VILCABAMBA1572_HEIGHTMAP_SIZE = {N};\n'
        f'export const VILCABAMBA1572_HEIGHTMAP_WORLD_SIZE = {SIZE};\n'
        'export const VILCABAMBA1572_HEIGHTMAP_SCALE = 0.001;\n'
        'const B64 =\n'
        f"  '{b64}';\n"
        f'export const VILCABAMBA1572_HEIGHTMAP = decodeHeightmap(B64, {len(values)}, VILCABAMBA1572_HEIGHTMAP_SCALE);\n'
        f'export const VILCABAMBA1572_GROUND_SIZE = {GROUND_SIZE};\n'
        'const VILCABAMBA1572_GROUND_B64 =\n'
        f"  '{ground_b64}';\n"
        f'const VILCABAMBA1572_GROUND_PALETTE: readonly GroundPaletteEntry[] = [{palette_ts}];\n'
        'export const VILCABAMBA1572_GROUND = decodePalettizedGround(\n'
        '  VILCABAMBA1572_GROUND_B64,\n'
        '  VILCABAMBA1572_GROUND_PALETTE,\n'
        '  VILCABAMBA1572_GROUND_SIZE,\n'
        ');\n'
        "/** Mission heightfield: this mission's relief and the paint derived from it. */\n"
        'export const VILCABAMBA1572_HEIGHTFIELD: AuthoredHeightField = {\n'
        '  size: VILCABAMBA1572_HEIGHTMAP_SIZE,\n'
        '  worldSize: VILCABAMBA1572_HEIGHTMAP_WORLD_SIZE,\n'
        '  heights: VILCABAMBA1572_HEIGHTMAP,\n'
        '  ground: { size: VILCABAMBA1572_GROUND_SIZE, weights: VILCABAMBA1572_GROUND },\n'
        f'  river: {{ path: {line(RIVER)}, halfWidth: 7 }},\n'
        '  fords: [{ z: 148, halfWidth: 3 }],\n'
        '};\n'
    )
    OUT.write_text(text, encoding='utf-8')
    reencode_file(OUT)
    subprocess.run(
        [str(ROOT / 'node_modules' / '.bin' / 'prettier'), '--write', str(OUT)], check=True, stdout=subprocess.DEVNULL
    )
    print(f'wrote {OUT} ({N}x{N} over {SIZE} m)')


if __name__ == '__main__':
    main()
