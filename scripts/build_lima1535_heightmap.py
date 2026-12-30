#!/usr/bin/env python3
"""Generate the authored Lima 1535 heightfield and its painted ground (320 m native map).

`m_lima` plays on its own map (`src/model/defs/lima1535Valley.ts` holds the same places): the sea on the west, the Rimac
in two arms with gravel fords, the hill later called San Cristobal on the north bank, El Agustino east of the city, the
plain of Ate up the valley and, in the south-east corner, a ravine that stands for those of the sierra.
"""

from __future__ import annotations

import math
import subprocess
from pathlib import Path

from build_geographic_heightmaps import GROUND_SIZE, normalize, pack_indices, quantize_palette, smooth
from reencode_heightmaps import encode as encode_heights, reencode_file

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'src/model/defs/lima1535Heightmap.ts'

SIZE = 320
N = 321
PLAZA = (150.0, 186.0)
CITY_Y = 5.2
NORTH_ARM = ((320, 112), (262, 116), (214, 114), (192, 104), (168, 101), (140, 102), (112, 111), (78, 117), (24, 112))
SOUTH_ARM = ((214, 114), (194, 126), (168, 130), (140, 128), (112, 111))
# Gravel fords, by x: the one of the city crosses both arms, the one of the coast road the stem.
FORDS = ((168.0, 11.0), (78.0, 9.0))
CRISTOBAL = (190.0, 44.0)
AGUSTINO = (262.0, 200.0)
RAVINE = ((190.0, 262.0, 5.4), (202.0, 264.0, 5.6), (222.0, 269.0, 6.2), (238.0, 278.0, 7.0), (256.0, 288.0, 7.8),
          (274.0, 286.0, 8.6), (292.0, 291.0, 9.4), (306.0, 300.0, 10.0), (320.0, 306.0, 10.6))  # fmt: skip
# The ways up the two hills.
CLIMBS = (
    ((172.0, 78.0, 5.6), (166.0, 62.0, 9.6), (178.0, 50.0, 14.4), (190.0, 44.0, 18.0)),
    ((230.0, 186.0, 5.8), (242.0, 194.0, 9.4), (252.0, 206.0, 12.6), (262.0, 200.0, 15.0)),
)  # fmt: skip
ROADS = (
    ((168, 172), (168, 88), (172, 78)),
    ((210, 168), (246, 148), (320, 146)),
    ((131, 205), (95, 206), (58, 232)),
    ((78, 128), (78, 104), (92, 48), (100, 0)),
    ((95, 206), (78, 128)),
    ((131, 224), (150, 246), (190, 262)),
    ((131, 224), (104, 292), (100, 320)),
)  # fmt: skip
STREETS_X = (131.0, 169.0)
STREETS_Z = (167.0, 205.0)


def noise(x: float, z: float) -> float:
    return (
        math.sin(x * 0.071 + z * 0.113 + 0.4) * 0.35
        + math.sin(x * 0.19 - z * 0.23 + 1.7) * 0.2
        + math.sin(x * 0.41 + z * 0.37 - 0.6) * 0.1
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


def river(x: float, z: float) -> float:
    return min(nearest(x, z, NORTH_ARM)[0], nearest(x, z, SOUTH_ARM)[0])


def hill(x: float, z: float, centre: tuple[float, float], rx: float, rz: float, rise: float) -> float:
    """A bare rocky hill with ribs down its sides."""
    dx, dz = (x - centre[0]) / rx, (z - centre[1]) / rz
    r = math.hypot(dx, dz)
    ribs = 0.07 * math.sin(math.atan2(dz, dx) * 7.0 + 0.8) + 0.06 * noise(x * 1.9, z * 1.9)
    return rise * (1.0 - smooth(0.12, 1.0, r + ribs * min(1.0, r * 2.0)))


def lima(x: float, z: float) -> float:
    h = 4.9 + 0.0045 * x + 0.3 * noise(x, z)
    city = 1.0 - smooth(62.0, 82.0, max(abs(x - PLAZA[0]), abs(z - PLAZA[1]) + 8.0))
    h = h * (1.0 - city) + CITY_Y * city
    # The gravel island between the arms lies low.
    gravel = 1.0 - smooth(0.62, 1.0, math.hypot((x - 163.0) / 46.0, (z - 116.0) / 13.0))
    h = h * (1.0 - gravel) + (3.9 + 0.2 * noise(x * 2.0, z * 2.0)) * gravel
    h += hill(x, z, CRISTOBAL, 46.0, 33.0, 13.4)
    h += hill(x, z, AGUSTINO, 37.0, 34.0, 10.2)
    # The spurs of the sierra close the north and the east, open at the valley of Ate.
    gap = 1.0 - smooth(34.0, 54.0, abs(z - 140.0))
    h += smooth(286.0, 318.0, x) * (13.0 + 2.5 * math.sin(z * 0.1 + 0.7)) * (1.0 - gap)
    h += smooth(20.0, 0.0, z) * (6.0 + 1.5 * math.sin(x * 0.11)) * smooth(122.0, 160.0, x)
    # The block the ravine is cut in.
    block = smooth(206.0, 226.0, x + 3.0 * noise(x, z)) * smooth(236.0, 254.0, z + 3.0 * noise(z, x))
    crest = 20.5 + 2.2 * noise(x * 1.7, z * 1.7) + 2.0 * math.sin(x * 0.07)
    h = h * (1.0 - block) + max(h, crest) * block
    d, level = nearest(x, z, RAVINE)
    cut = 1.0 - smooth(7.0 + 0.8 * noise(x * 2.0, z * 2.0), 15.0, d)
    h = h * (1.0 - cut) + level * cut
    for climb in CLIMBS:
        d, level = nearest(x, z, climb)
        way = 1.0 - smooth(4.5, 9.5, d)
        h = h * (1.0 - way) + level * way
    # The two arms, with a gravel bar at each ford and banks low enough to walk down.
    bar = max(1.0 - smooth(half - 3.0, half + 4.0, abs(x - fx + 2.5 * noise(x * 3.0, z * 3.0))) for fx, half in FORDS)
    bed = 1.0 - smooth(3.2, 7.5 + 5.0 * bar, river(x, z))
    h = h * (1.0 - bed) + min(h, 0.9 + 1.0 * bar) * bed
    shore = 24.0 + 5.0 * math.sin(z * 0.02 + 0.6)
    h = 0.6 + (h - 0.6) * smooth(shore - 6.0, shore + 14.0, x)
    return max(0.4, h)


def line(path) -> str:
    return '[' + ', '.join(f'[{p[0]:g}, {p[1]:g}]' for p in path) + ']'


def slope_at(x: float, z: float) -> float:
    return math.hypot(lima(x + 1, z) - lima(x - 1, z), lima(x, z + 1) - lima(x, z - 1)) / 2.0


def paint(x: float, z: float) -> tuple[float, float, float, float]:
    elevation = lima(x, z)
    rock = max(smooth(0.4, 0.75, slope_at(x, z)), 0.75 * smooth(9.0, 13.0, elevation))
    mottle = 0.85 + 0.3 * (0.5 + 0.5 * math.sin(x * 0.11 + 1.3) * math.sin(z * 0.09 + 0.4))
    beach = 1.0 - smooth(40.0, 54.0, x)
    water = river(x, z)
    gravel = 1.0 - smooth(6.0, 12.0, water)
    # The valley floor the acequias reach is green; the foot of the hills and the south are desert.
    hills = max(
        1.0 - smooth(0.85, 1.25, math.hypot((x - CRISTOBAL[0]) / 46.0, (z - CRISTOBAL[1]) / 33.0)),
        1.0 - smooth(0.85, 1.25, math.hypot((x - AGUSTINO[0]) / 37.0, (z - AGUSTINO[1]) / 34.0)),
        smooth(196.0, 212.0, x) * smooth(224.0, 240.0, z),
        smooth(262.0, 284.0, z),
        1.0 - smooth(16.0 + 18.0 * smooth(90.0, 130.0, x), 50.0 + 24.0 * smooth(90.0, 130.0, x), z),
    )
    oasis = (1.0 - hills) * (1.0 - beach)
    city = 1.0 - smooth(50.0, 64.0, max(abs(x - PLAZA[0]), abs(z - PLAZA[1])))
    trodden = max(
        1.0 - smooth(2.0, 5.0, min(nearest(x, z, p)[0] for p in ROADS)),
        1.0 - smooth(3.0, 7.0, min(nearest(x, z, p)[0] for p in CLIMBS)),
        0.8 * (1.0 - smooth(4.0, 9.0, nearest(x, z, RAVINE)[0])),
        # The traced streets show through the lots.
        city * (1.0 - smooth(3.0, 5.0, min([abs(x - s) for s in STREETS_X] + [abs(z - s) for s in STREETS_Z]))),
        city * (1.0 if abs(x - PLAZA[0]) < 15.0 and abs(z - PLAZA[1]) < 15.0 else 0.62),
    )
    open_ground = 1.0 - rock
    grass = open_ground * 0.92 * oasis * (1.0 - 0.95 * trodden) * (1.0 - 0.85 * gravel) * mottle
    dirt = open_ground * (0.1 + 0.75 * trodden)
    sand = open_ground * (0.06 + 0.8 * beach + 0.75 * gravel + 0.6 * hills + 0.25 * trodden)
    return normalize((grass, dirt, sand, rock))


def main() -> None:
    values = [
        max(300, round(lima(ix * SIZE / (N - 1), iz * SIZE / (N - 1)) * 1000.0)) for iz in range(N) for ix in range(N)
    ]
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
        '// Generated by scripts/build_lima1535_heightmap.py. Do not edit by hand.\n'
        "import { decodeHeightmap } from './heightmapCodec';\n"
        "import { decodePalettizedGround, type GroundPaletteEntry } from './groundCodec';\n"
        "import type { AuthoredHeightField } from './authoredTerrain';\n"
        '\n'
        f'export const LIMA1535_HEIGHTMAP_SIZE = {N};\n'
        f'export const LIMA1535_HEIGHTMAP_WORLD_SIZE = {SIZE};\n'
        'export const LIMA1535_HEIGHTMAP_SCALE = 0.001;\n'
        'const B64 =\n'
        f"  '{b64}';\n"
        f'export const LIMA1535_HEIGHTMAP = decodeHeightmap(B64, {len(values)}, LIMA1535_HEIGHTMAP_SCALE);\n'
        f'export const LIMA1535_GROUND_SIZE = {GROUND_SIZE};\n'
        'const LIMA1535_GROUND_B64 =\n'
        f"  '{ground_b64}';\n"
        f'const LIMA1535_GROUND_PALETTE: readonly GroundPaletteEntry[] = [{palette_ts}];\n'
        'export const LIMA1535_GROUND = decodePalettizedGround(\n'
        '  LIMA1535_GROUND_B64,\n'
        '  LIMA1535_GROUND_PALETTE,\n'
        '  LIMA1535_GROUND_SIZE,\n'
        ');\n'
        "/** Mission heightfield: this mission's relief and the paint derived from it. */\n"
        'export const LIMA1535_HEIGHTFIELD: AuthoredHeightField = {\n'
        '  size: LIMA1535_HEIGHTMAP_SIZE,\n'
        '  worldSize: LIMA1535_HEIGHTMAP_WORLD_SIZE,\n'
        '  heights: LIMA1535_HEIGHTMAP,\n'
        '  ground: { size: LIMA1535_GROUND_SIZE, weights: LIMA1535_GROUND },\n'
        f"  river: {{ path: {line(NORTH_ARM)}, tributaries: [{line(SOUTH_ARM)}], halfWidth: 6 }},\n"
        f"  fords: [{', '.join(f'{{ x: {x:g}, halfWidth: {half:g} }}' for x, half in FORDS)}],\n"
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
