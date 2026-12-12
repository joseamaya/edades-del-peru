#!/usr/bin/env python3
"""Generate the authored Moche valley heightfield (m3, 256 m transect stretched onto 320 m).

The transect reads west to east: Pacific shore and the fishing hamlet, the irrigated valley
fan with its clay banks, the Huacas del Sol y de la Luna terrace at the foot of Cerro Blanco,
the dry quebrada and the Andean foothills where the route to the sierra leaves the valley.
"""

from __future__ import annotations

import base64
import math
from pathlib import Path

from reencode_heightmaps import reencode_file

SIZE = 256
# The composition is authored on a 192 m frame and sampled 4/3 larger on the 256 m transect.
SOURCE_SIZE = 192
N = SIZE + 1
GROUND_SIZE = 128
SITE_Y = 6.0
COAST = 1.0
BEACH = 1.9
HAMLET_Y = 2.6
VALLEY = 3.2
# The Moche river (Uceda & Morales 2010): it comes down from the sierra in the north-east and runs past
# the huacas' north side to the sea. The huacas stand on its south bank, at the foot of Cerro Blanco.
RIVER_BED = 1.05
WATER = 2.2
RIVER_HALF_WIDTH = 4.5
# One shallow gravel bar keeps the strip north of the river reachable (x in the 192 m frame). Its bed
# stays under the waterline and above `waterLevel - 0.75`, which is what `isFordAt` reads.
FORD_X = 62.0
FORD_HALF_WIDTH = 4.5
FORD_DEPTH = 0.22
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'src/model/defs/mocheHeightmap.ts'

# Terraces (x0, x1, z0, z1) in the 192 m frame. The huacas terrace is wide enough for the monumental
# core, the urban blocks and the eastward Templo Nuevo; the community terrace sits south-west of it.
SITE = (78.0, 160.0, 34.0, 122.0)
BASE = (38.0, 84.0, 100.0, 148.0)
HAMLET = (20.0, 34.0, 118.0, 138.0)


def smoothstep(a: float, b: float, x: float) -> float:
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3.0 - 2.0 * t)


def rect_mask(x: float, z: float, r: tuple[float, float, float, float], feather: float) -> float:
    x0, x1, z0, z1 = r
    return smoothstep(x0 - feather, x0, x) * (1.0 - smoothstep(x1, x1 + feather, x)) * smoothstep(
        z0 - feather, z0, z
    ) * (1.0 - smoothstep(z1, z1 + feather, z))


def noise(x: float, z: float) -> float:
    return (
        math.sin(x * 0.17 + z * 0.12) * 0.22
        + math.sin(x * 0.053 - z * 0.16 + 1.1) * 0.14
        + math.sin(x * 0.31 + z * 0.27 + 0.5) * 0.06
    )


def river_z(x: float) -> float:
    """Moche river centreline (z) in the 192 m frame: from the north-east corner to the sea."""
    return 34.0 - 0.16 * (x - 20.0) + 2.5 * math.sin(x * 0.05 + 0.3)


def _river_path() -> list[tuple[float, float]]:
    return [(float(x), river_z(float(x))) for x in range(0, SOURCE_SIZE + 1, 4)]


RIVER_PATH = _river_path()


def river_distance(x: float, z: float) -> float:
    best = 1e9
    for (ax, az), (bx, bz) in zip(RIVER_PATH, RIVER_PATH[1:]):
        vx, vz = bx - ax, bz - az
        t = max(0.0, min(1.0, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz)))
        best = min(best, math.hypot(x - (ax + vx * t), z - (az + vz * t)))
    return best


CERRO = (170.0, 70.0)


def cerro_blanco(x: float, z: float) -> float:
    """A bare granite hill, steeper on its west face toward the huacas, with an uneven crest."""
    dx, dz = x - CERRO[0], z - CERRO[1]
    r = math.hypot(dx, dz)
    ang = math.atan2(dz, dx)
    radius = 13.5 * (1.0 + 0.12 * math.sin(ang * 3.0 + 0.6) + 0.06 * math.sin(ang * 7.0))
    return 27.0 * math.exp(-((r / radius) ** 2)) * (1.0 + 0.04 * noise(x * 2.0, z * 2.0))


def quebrada(x: float, z: float) -> float:
    """The dry ravine south-east of the huacas, the way down from the sierra route."""
    return math.exp(-(((x - 151.0) / 5.5) ** 2)) * smoothstep(88.0, 100.0, z) * (1.0 - smoothstep(118.0, 132.0, z))


def height(x: float, z: float) -> float:
    # Pacific shore in the west, irrigated valley and the Huacas terrace inland.
    if x < 16.0:
        h = COAST
    elif x < 25.0:
        h = COAST + (BEACH - COAST) * smoothstep(16.0, 25.0, x)
    else:
        h = VALLEY + 0.15 * noise(x, z)

    # The huacas and the community terraces, plus the low rise of the fishing hamlet on the shore.
    site = rect_mask(x, z, SITE, 9.0)
    base = rect_mask(x, z, BASE, 8.0)
    hamlet = rect_mask(x, z, HAMLET, 5.0)
    flat = max(site, base)
    h = h * (1.0 - flat) + SITE_Y * flat
    h = h * (1.0 - hamlet) + HAMLET_Y * hamlet

    # Andean foothills east of the valley and low dunes north/south.
    east = smoothstep(145.0, 180.0, x) * (10.0 + 3.0 * math.sin(z * 0.1 + 0.8))
    north = smoothstep(16.0, 0.0, z) * (2.0 + 1.2 * math.sin(x * 0.12))
    south = smoothstep(158.0, 188.0, z) * (3.0 + 1.5 * math.sin(x * 0.13 + 0.6))
    h += east + north + south

    # Cerro Blanco behind the Huaca de la Luna: the temple is built against its foot (Uceda and Morales 2010).
    h += cerro_blanco(x, z)

    # The dry quebrada south-east of the huacas, the Recuay columns' way down.
    h -= 1.2 * quebrada(x, z)

    # The Moche river: a wet channel with a low green floodplain, applied last so the dunes and the
    # foothills cannot fill it back in. The banks stay above the waterline (no stray ponds).
    d = river_distance(x, z)
    bank = (1.0 - smoothstep(RIVER_HALF_WIDTH, 16.0, d)) * smoothstep(25.0, 34.0, x)
    h = h * (1.0 - bank) + (VALLEY - 0.4) * bank
    channel = 1.0 - smoothstep(RIVER_HALF_WIDTH - 2.0, RIVER_HALF_WIDTH, d)
    h = h * (1.0 - channel) + RIVER_BED * channel
    ford = math.exp(-(((x - FORD_X) / FORD_HALF_WIDTH) ** 4)) * (1.0 - smoothstep(10.0, 14.0, d))
    h = max(h, h * (1.0 - ford) + (WATER - FORD_DEPTH) * ford)
    return max(0.9, h)


def ground_weights(x: float, z: float) -> tuple[float, float, float, float]:
    """Painted ground weights (grass, dirt, sand, rock) in the 192 m frame."""
    beach = 1.0 - smoothstep(25.0, 34.0, x)
    site = rect_mask(x, z, SITE, 9.0)
    base = rect_mask(x, z, BASE, 8.0)
    hamlet = rect_mask(x, z, HAMLET, 5.0)
    terrace = max(site, base, hamlet)
    east = smoothstep(145.0, 180.0, x)
    hill = min(1.0, cerro_blanco(x, z) / 3.0)
    ravine = quebrada(x, z)
    dune = max(smoothstep(16.0, 0.0, z), smoothstep(158.0, 192.0, z))
    # The river's floodplain is green; its bed and the ford are gravel.
    d = river_distance(x, z)
    floodplain = (1.0 - smoothstep(RIVER_HALF_WIDTH, 16.0, d)) * (1.0 - beach)
    bed = 1.0 - smoothstep(RIVER_HALF_WIDTH - 1.0, RIVER_HALF_WIDTH + 1.0, d)
    dune *= 1.0 - floodplain
    # The irrigated fan wraps the terraces: fields west and south of the huacas, stopping at the dry
    # desert and the dunes. The clay bank by the adobe yard is earth, not crop.
    field_band = smoothstep(25.0, 34.0, x) * (1.0 - smoothstep(132.0, 150.0, x)) * (1.0 - dune)
    clay = math.exp(-(((x - 128.0) / 13.0) ** 2 + ((z - 124.0) / 12.0) ** 2)) * field_band
    irrigated = field_band * (1.0 - terrace * 0.85) * (1.0 - clay)
    fx, fz = (x + 1.3) / 9.0, (z + 0.7) / 7.0
    ux, uz = fx - math.floor(fx), fz - math.floor(fz)
    border = min(ux, 1.0 - ux, uz, 1.0 - uz) < 0.14
    plot = (math.floor(fx) * 7 + math.floor(fz) * 13) % 5
    crop = 0.0 if border or plot == 0 else (0.35 if plot == 1 else 1.0)
    desert = (1.0 - beach) * (1.0 - irrigated) * (1.0 - floodplain)
    mottle = 0.85 + 0.3 * (0.5 + 0.5 * math.sin(x * 0.11 + 0.7) * math.sin(z * 0.09 + 0.4))

    sand = max(
        0.03,
        beach * 1.1 + dune * 0.8 + ravine * 0.25 + bed * 0.6 + desert * (1.0 - terrace) * 0.55 * mottle + hill * 0.25,
    )
    dirt = max(0.04, terrace * 0.85 + clay * 0.7 + ravine * 0.45 + irrigated * (1.0 - crop) * 0.8 + desert * 0.25)
    rock = max(0.02, (east * 0.7 + hill * 1.1 + ravine * 0.35) * (1.0 - floodplain) + bed * 0.3)
    grass = max(0.02, irrigated * crop * 1.1 * mottle + floodplain * (1.0 - bed) * 1.2)
    total = grass + dirt + sand + rock
    return (grass / total, dirt / total, sand / total, rock / total)


ground_values = []
# Texel centres at 2 m, matching `sampleAuthoredGround` (0..SIZE corners would shift the paint 1 m).
for iz in range(GROUND_SIZE):
    z = (iz + 0.5) * SIZE / GROUND_SIZE
    for ix in range(GROUND_SIZE):
        x = (ix + 0.5) * SIZE / GROUND_SIZE
        weights = ground_weights(x * SOURCE_SIZE / SIZE, z * SOURCE_SIZE / SIZE)
        for w in weights:
            ground_values.append(max(0, min(255, round(w * 255))))

ground_b64 = base64.b64encode(bytearray(ground_values)).decode('ascii')

values = []
for iz in range(N):
    z = iz * SIZE / (N - 1)
    for ix in range(N):
        x = ix * SIZE / (N - 1)
        values.append(round(height(x * SOURCE_SIZE / SIZE, z * SOURCE_SIZE / SIZE) * 1000.0))

raw = bytearray()
for v in values:
    raw.extend(int(v).to_bytes(2, 'little'))
b64 = base64.b64encode(raw).decode('ascii')

SCALE = SIZE / SOURCE_SIZE


def _num(v: float) -> str:
    """Shortest 2-decimal literal that Prettier keeps (2.00 -> 2.0)."""
    t = f'{v:.2f}'
    return t[:-1] if t.endswith('0') else t


river_lines = '\n'.join(f'  [{_num(x * SCALE)}, {_num(z * SCALE)}],' for x, z in RIVER_PATH)

OUT.write_text(
    '// Generated by scripts/build_moche_heightmap.py. Do not edit by hand.\n'
    "import type { Polyline } from '../../util/math';\n"
    '\n'
    'export const MOCHE_HEIGHTMAP_SIZE = ' + str(N) + ';\n'
    'export const MOCHE_HEIGHTMAP_WORLD_SIZE = ' + str(SIZE) + ';\n'
    'export const MOCHE_HEIGHTMAP_SCALE = 0.001;\n'
    'const B64 =\n  \'' + b64 + '\';\n'
    'function decode(): Float32Array {\n'
    '  const bin = atob(B64);\n'
    '  const out = new Float32Array(' + str(len(values)) + ');\n'
    '  for (let i = 0; i < out.length; i++) {\n'
    '    out[i] = (bin.charCodeAt(i * 2) | (bin.charCodeAt(i * 2 + 1) << 8)) * MOCHE_HEIGHTMAP_SCALE;\n'
    '  }\n'
    '  return out;\n'
    '}\n'
    'export const MOCHE_HEIGHTMAP = decode();\n'
    '/** Moche river centreline in world metres, for telling river water from the sea. */\n'
    'export const MOCHE_RIVER_PATH: Polyline = [\n' + river_lines + '\n];\n'
    '/** Half-width of the carved channel (metres): water inside it is the river, not the sea. */\n'
    'export const MOCHE_RIVER_HALF_WIDTH = ' + _num(RIVER_HALF_WIDTH * SCALE) + ';\n'
    '/** The shallow ford over the river: z centre and half-width (metres); its cells are walkable water. */\n'
    'export const MOCHE_FORDS: readonly { z: number; halfWidth: number }[] = [\n'
    + f'  {{ z: {_num(river_z(FORD_X) * SCALE)}, halfWidth: {_num(FORD_HALF_WIDTH * SCALE)} }},\n'
    + '];\n'
    'export const MOCHE_GROUND_SIZE = ' + str(GROUND_SIZE) + ';\n'
    'const GROUND_B64 =\n  \'' + ground_b64 + '\';\n'
    'function decodeGround(): Uint8Array {\n'
    '  const bin = atob(GROUND_B64);\n'
    '  const out = new Uint8Array(' + str(len(ground_values)) + ');\n'
    '  for (let i = 0; i < out.length; i++) out[i] = bin.charCodeAt(i);\n'
    '  return out;\n'
    '}\n'
    'export const MOCHE_GROUND = decodeGround();\n',
    encoding='utf-8',
)
print(f'wrote {OUT} ({len(b64)} base64 chars, {len(values)} samples)')

reencode_file(OUT)
