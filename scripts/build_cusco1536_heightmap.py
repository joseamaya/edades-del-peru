#!/usr/bin/env python3
"""Generate the authored Cusco 1536 heightfield and its painted ground (320 m native map).

`m_cusco_1536` plays on its own map (`src/model/defs/cusco1536Valley.ts` holds the same places). The east is Cusco:
the city on the valley floor, the hill of Sacsayhuaman north of it with its walls towards an esplanade, the road of
Chinchaysuyu that goes round the hill by the west and the one of Calca by the east. The west is Ollantaytambo: a hill
cut in terraces over a plain, and the river. Tens of kilometres are pressed into the ridge between them.
"""

from __future__ import annotations

import math
import subprocess
from pathlib import Path

from build_geographic_heightmaps import GROUND_SIZE, normalize, pack_indices, quantize_palette, smooth
from reencode_heightmaps import encode as encode_heights, reencode_file

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'src/model/defs/cusco1536Heightmap.ts'

SIZE = 320
N = 321

PLAZA = (232.0, 206.0)
CITY_Y = 5.0
ESPLANADE_Y = 13.0
SUMMIT_Y = 21.0
# The walls of Sacsayhuaman run east-west; their two gates are ramps between the sections.
WALL_Z = 104.0
GATES = (213.0, 249.0)
# The stretches of the zig-zag walls (`cusco1536Works.ts`), their half length and how far their salients reach north.
WALLS = (188.0, 202.0, 224.0, 238.0, 260.0, 274.0)
WALL_HALF, SALIENT = 7.0, 2.0
SUMMIT = (181.0, 281.0, 106.0, 134.0)
# Roads as (x, z, y): the way round the hill by the west, the way to Calca by the east, the path from Colcampata.
WEST_ROAD = ((176.0, 200.0, 5.2), (152.0, 176.0, 6.0), (147.0, 124.0, 9.0), (154.0, 88.0, 12.4), (182.0, 76.0, 13.0))
EAST_ROAD = ((276.0, 122.0, 21.0), (294.0, 114.0, 17.6), (303.0, 82.0, 13.6), (305.0, 50.0, 12.0), (306.0, 18.0, 11.0))
EAST_CITY = ((284.0, 184.0, 5.4), (302.0, 160.0, 8.0), (306.0, 128.0, 13.0), (300.0, 104.0, 15.6))
HILL_PATH = ((200.0, 128.0, 21.0), (182.0, 138.0, 17.0), (190.0, 152.0, 11.2), (200.0, 166.0, 7.0))
# The terraces of Ollantaytambo: six walls 9 m apart, from the summit down to the plain, and the stair up the middle.
ANDEN_X = (31.0, 97.0)
ANDEN_TOP = 20.0
ANDEN_STEP = 2.4
ANDEN_Z = (146.0, 155.0, 164.0, 173.0, 182.0, 191.0)
STAIR_X = 64.0
PLAIN_Y = 5.6
RIVER_Z = 289.0
# The gap in the ridge where the road of the valley comes in from Cusco.
PASS = ((100.0, 248.0, 5.8), (128.0, 252.0, 6.6), (156.0, 256.0, 6.0), (190.0, 250.0, 5.2))


def noise(x: float, z: float) -> float:
    return (
        math.sin(x * 0.071 + z * 0.113 + 0.4) * 0.35
        + math.sin(x * 0.19 - z * 0.23 + 1.7) * 0.2
        + math.sin(x * 0.41 + z * 0.37 - 0.6) * 0.1
    )


def road(h: float, x: float, z: float, path: tuple[tuple[float, float, float], ...], half: float, soft: float) -> float:
    best, level = 1e9, 0.0
    for (ax, az, ay), (bx, bz, by) in zip(path, path[1:]):
        dx, dz = bx - ax, bz - az
        t = max(0.0, min(1.0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)))
        d = math.hypot(x - (ax + t * dx), z - (az + t * dz))
        if d < best:
            best, level = d, ay + (by - ay) * t
    m = 1.0 - smooth(half, half + soft, best)
    return h * (1.0 - m) + level * m


def distance(x: float, z: float, path: tuple[tuple[float, float, float], ...]) -> float:
    return min(
        math.hypot(x - (a[0] + t * (b[0] - a[0])), z - (a[1] + t * (b[1] - a[1])))
        for a, b in zip(path, path[1:])
        for t in [max(0.0, min(1.0, ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2)))]
    )


def wall_front(x: float) -> float | None:
    """The z of the last wall's face over x, None where no stretch stands."""
    off = min(abs(x - centre) for centre in WALLS)
    return WALL_Z - SALIENT * (1.0 - off / WALL_HALF) if off <= WALL_HALF else None


def cusco(x: float, z: float) -> float:
    """East of the ridge."""
    h = 5.2 + 0.35 * noise(x, z)
    city = 1.0 - smooth(60.0, 84.0, max(abs(x - PLAZA[0]), abs(z - 214.0)))
    h = h * (1.0 - city) + CITY_Y * city
    # The hill: a level summit with a steep face to the city, and behind the walls the esplanade.
    across = smooth(164.0, 180.0, x) * (1.0 - smooth(284.0, 296.0, x))
    face = 1.0 - smooth(135.0, 158.0, z)
    hill = SUMMIT_Y + 0.25 * noise(x * 1.3, z * 1.3)
    h = h + (hill - h) * across * face
    loose = 22.0 * (1.0 - across)
    north = 1.0 - smooth(100.0 - loose, 104.0 + loose, z)
    # The hill stands behind the last wall, inside its thickness: it never comes through the terraces below.
    front = wall_front(x)
    if front is not None:
        north = 1.0 - smooth(front + 0.5, front + 1.9, z)
    ground = ESPLANADE_Y + 0.25 * noise(x, z)
    # The rocks of Suchuna close the esplanade on the north.
    knoll = 1.0 - smooth(0.4, 1.0, math.hypot((x - 232.0) / 58.0, (z - 38.0) / 19.0))
    ground += 6.5 * knoll + 9.0 * smooth(26.0, 0.0, z)
    h = h * (1.0 - north) + ground * north
    for gx in GATES:
        way = (1.0 - smooth(4.0, 6.0, abs(x - gx))) * smooth(84.0, 88.0, z) * (1.0 - smooth(118.0, 122.0, z))
        ramp = ESPLANADE_Y + (SUMMIT_Y - ESPLANADE_Y) * max(0.0, min(1.0, (z - 90.0) / 26.0))
        h = h * (1.0 - way) + ramp * way
    # Colcampata: a terrace over the city at the foot of the hill.
    pad = 1.0 - smooth(0.75, 1.15, max(abs(x - 206.0) / 17.0, abs(z - 156.0) / 7.0))
    h = h * (1.0 - pad) + 9.4 * pad
    h = road(h, x, z, HILL_PATH, 4.0, 5.0)
    # The rim of the valley.
    h += smooth(300.0, 320.0, x) * 9.0 * smooth(20.0, 60.0, z) + smooth(292.0, 320.0, z) * 9.0
    h = road(h, x, z, WEST_ROAD, 7.0, 9.0)
    h = road(h, x, z, EAST_CITY, 5.0, 7.0)
    return road(h, x, z, EAST_ROAD, 6.0, 7.0)


def ollantaytambo(x: float, z: float) -> float:
    """West of the ridge."""
    plain = PLAIN_Y + 0.2 * noise(x, z)
    level = ANDEN_TOP
    for i, wall in enumerate(ANDEN_Z):
        below = ANDEN_TOP - ANDEN_STEP * (i + 1) if i < 5 else PLAIN_Y
        level += (below - level) * smooth(wall - 0.6, wall + 0.6, z)
    stair = 1.0 - smooth(4.0, 5.4, abs(x - STAIR_X))
    climb = PLAIN_Y + (ANDEN_TOP - PLAIN_Y) * max(0.0, min(1.0, (197.0 - z) / 52.0))
    level = level * (1.0 - stair) + climb * stair
    side = max(ANDEN_X[0] - x, x - ANDEN_X[1])
    # Crags on both sides of the terraces, and the mountain behind.
    crag = smooth(0.5, 9.0, side) * (1.0 - smooth(188.0, 208.0, z))
    rock = 21.0 + 5.0 * smooth(4.0, 26.0, side) + 1.2 * noise(x * 1.7, z * 1.7)
    h = level + (rock - level) * crag
    h += 15.0 * smooth(116.0, 84.0, z) + 1.5 * noise(x, z) * smooth(112.0, 90.0, z)
    h = h if z < 200.0 else h * (1.0 - smooth(200.0, 208.0, z)) + plain * smooth(200.0, 208.0, z)
    # A mountain on the west edge.
    h += 12.0 * smooth(16.0, 0.0, x) * (1.0 - smooth(258.0, 276.0, z))
    # The river, its bank low enough to be flooded from, and the far shore.
    bank = 1.0 - smooth(6.0, 13.0, abs(z - RIVER_Z - 2.5 * math.sin(x * 0.06)))
    h = h * (1.0 - bank) + 0.9 * bank
    return h + 13.0 * smooth(302.0, 318.0, z)


def cusco1536(x: float, z: float) -> float:
    west = 1.0 - smooth(112.0, 124.0, x)
    east = smooth(132.0, 142.0, x)
    ridge = 25.0 + 3.0 * math.sin(z * 0.06 + 0.7) + 1.4 * noise(x * 1.5, z * 1.5)
    h = ridge * (1.0 - west - east)
    if west > 0.0:
        h += west * ollantaytambo(x, z)
    if east > 0.0:
        h += east * cusco(x, z)
    h = road(h, x, z, PASS, 8.0, 11.0)
    return max(0.6, h)


def slope_at(x: float, z: float, step: float = 1.0) -> float:
    dx = (cusco1536(x + step, z) - cusco1536(x - step, z)) / (2 * step)
    dz = (cusco1536(x, z + step) - cusco1536(x, z - step)) / (2 * step)
    return math.hypot(dx, dz)


def paint(x: float, z: float) -> tuple[float, float, float, float]:
    elevation = cusco1536(x, z)
    slope = slope_at(x, z)
    rock = max(smooth(0.42, 0.8, slope), smooth(22.5, 26.0, elevation))
    mottle = 0.85 + 0.3 * (0.5 + 0.5 * math.sin(x * 0.11 + 1.3) * math.sin(z * 0.09 + 0.4))
    city = 1.0 - smooth(52.0, 74.0, max(abs(x - PLAZA[0]), abs(z - 216.0)))
    trodden = max(
        1.0 - smooth(3.0, 7.0, min(distance(x, z, p) for p in (WEST_ROAD, EAST_ROAD, EAST_CITY, PASS, HILL_PATH))),
        0.75 * (1.0 - smooth(0.7, 1.1, max(abs(x - 231.0) / 52.0, abs(z - 120.0) / 14.0))),
        0.45 * (1.0 - smooth(0.6, 1.1, max(abs(x - 231.0) / 56.0, abs(z - 78.0) / 16.0))),
    )
    shore = 1.0 - smooth(9.0, 17.0, abs(z - RIVER_Z)) if x < 118.0 else 0.0
    terraces = 1.0 if ANDEN_X[0] < x < ANDEN_X[1] and 146.0 < z < 192.0 else 0.0
    open_ground = 1.0 - rock
    worn = max(city, trodden)
    # Trampled earth in the streets and courts: no lawn inside the city.
    grass = open_ground * (0.8 + 0.4 * terraces) * (1.0 - 0.97 * worn) * (1.0 - 0.8 * shore) * mottle
    dirt = open_ground * (0.16 + 0.85 * worn)
    sand = open_ground * (0.04 + 0.7 * shore + 0.3 * city)
    return normalize((grass, dirt, sand, rock))


def main() -> None:
    values: list[int] = []
    for iz in range(N):
        z = iz * SIZE / (N - 1)
        for ix in range(N):
            x = ix * SIZE / (N - 1)
            values.append(max(300, round(cusco1536(x, z) * 1000.0)))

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
        '// Generated by scripts/build_cusco1536_heightmap.py. Do not edit by hand.\n'
        "import { decodeHeightmap } from './heightmapCodec';\n"
        "import { decodePalettizedGround, type GroundPaletteEntry } from './groundCodec';\n"
        "import type { AuthoredHeightField } from './authoredTerrain';\n"
        '\n'
        f'export const CUSCO1536_HEIGHTMAP_SIZE = {N};\n'
        f'export const CUSCO1536_HEIGHTMAP_WORLD_SIZE = {SIZE};\n'
        'export const CUSCO1536_HEIGHTMAP_SCALE = 0.001;\n'
        'const B64 =\n'
        f"  '{b64}';\n"
        f'export const CUSCO1536_HEIGHTMAP = decodeHeightmap(B64, {len(values)}, CUSCO1536_HEIGHTMAP_SCALE);\n'
        f'export const CUSCO1536_GROUND_SIZE = {GROUND_SIZE};\n'
        'const CUSCO1536_GROUND_B64 =\n'
        f"  '{ground_b64}';\n"
        f'const CUSCO1536_GROUND_PALETTE: readonly GroundPaletteEntry[] = [{palette_ts}];\n'
        'export const CUSCO1536_GROUND = decodePalettizedGround(\n'
        '  CUSCO1536_GROUND_B64,\n'
        '  CUSCO1536_GROUND_PALETTE,\n'
        '  CUSCO1536_GROUND_SIZE,\n'
        ');\n'
        "/** Mission heightfield: this mission's relief and the paint derived from it. */\n"
        'export const CUSCO1536_HEIGHTFIELD: AuthoredHeightField = {\n'
        '  size: CUSCO1536_HEIGHTMAP_SIZE,\n'
        '  worldSize: CUSCO1536_HEIGHTMAP_WORLD_SIZE,\n'
        '  heights: CUSCO1536_HEIGHTMAP,\n'
        '  ground: { size: CUSCO1536_GROUND_SIZE, weights: CUSCO1536_GROUND },\n'
        '};\n'
    )
    OUT.write_text(text, encoding='utf-8')
    reencode_file(OUT)
    subprocess.run(
        [str(ROOT / 'node_modules' / '.bin' / 'prettier'), '--write', str(OUT)],
        check=True,
        stdout=subprocess.DEVNULL,
    )
    print(f'wrote {OUT} ({N}x{N} over {SIZE} m, {len(b64)} height chars, {len(ground_b64)} ground chars)')


if __name__ == '__main__':
    main()
