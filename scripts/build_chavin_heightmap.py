#!/usr/bin/env python3
"""Generate the authored Chavín de Huántar heightfield (m2, 256 m map)."""

from __future__ import annotations

import base64
import math
from pathlib import Path

from reencode_heightmaps import reencode_file

SIZE = 256
# The transect was authored for the former 192 m map. Sample it in that frame so the 256 m map keeps the
# same composition, with the river, terrace and ridges 4/3 larger in metres instead of a bare margin.
SOURCE_SIZE = 192
N = SIZE + 1
SITE_Y = 4.6
RIVER = 1.15
VALLEY = 3.3
WATER = 2.2
# Chavín stands where the Huachecsa (Wacheqsa) joins the Mosna, on the Mosna's west bank (UNESCO 330):
# the Huachecsa runs west to east north of the terrace and meets the Mosna, which flows north to south
# past the temple's east flank. Both channels are in the 192 m source frame.
RIVER_HALF = 3.4
# The Huachecsa is a narrower mountain stream than the Mosna.
HUACHECSA_HALF = 2.2
# One shallow gravel bar over the Mosna, east of the terrace, keeps the far bank reachable. Its bed stays
# under the waterline and above `waterLevel - 0.75`, which is what `isFordAt` reads.
FORD_Z = 118.0
FORD_HALF_WIDTH = 4.5
FORD_DEPTH = 0.22
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'src/model/defs/chavinHeightmap.ts'


def smoothstep(a: float, b: float, x: float) -> float:
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3.0 - 2.0 * t)


def noise(x: float, z: float) -> float:
    return (
        math.sin(x * 0.19 + z * 0.13) * 0.28
        + math.sin(x * 0.061 - z * 0.17 + 1.3) * 0.18
        + math.sin(x * 0.37 + z * 0.29 + 0.8) * 0.08
    )


def huachecsa_z(x: float) -> float:
    """Huachecsa centreline (z): west to east, north of the ceremonial terrace."""
    return 38.0 + 1.8 * math.sin(x * 0.045 + 0.4)


def mosna_x(z: float) -> float:
    """Mosna centreline (x): north to south, past the temple's east flank."""
    return 152.0 + 2.0 * math.sin(z * 0.05 + 0.7)


def height(x: float, z: float) -> float:
    # Broad ceremonial terrace and the Huachecsa valley north of it. The Huachecsa ends in the Mosna.
    h = SITE_Y + 0.12 * noise(x, z)
    valley_half = 18.0
    dz = abs(z - huachecsa_z(x))
    if x < mosna_x(z) and dz < valley_half:
        # The valley floor beside the stream rises gently to the terrace; the channel itself is carved last.
        bank_top = WATER + 0.45
        far = smoothstep(HUACHECSA_HALF + 1.2, valley_half, dz)
        h = bank_top + (VALLEY - bank_top) * far

    # The archaeological terrace and the southern base stay flat and connected.
    site = smoothstep(40.0, 47.0, x) * (1.0 - smoothstep(137.0, 145.0, x))
    site *= smoothstep(48.0, 56.0, z) * (1.0 - smoothstep(132.0, 140.0, z))
    base = smoothstep(38.0, 45.0, x) * (1.0 - smoothstep(73.0, 80.0, x))
    base *= smoothstep(104.0, 111.0, z) * (1.0 - smoothstep(130.0, 137.0, z))
    flat = max(site, base)
    h = h * (1.0 - 1.0 * flat) + SITE_Y * (1.0 * flat)

    # The Callejón de Conchucos is a deep valley: steep slopes rise on every side of the terrace, highest across
    # the Mosna, without cliffs at the site. The lower west and south slopes carry farming terraces (andenes).
    north = smoothstep(22.0, 0.0, z) * (18.0 + 3.0 * math.sin(x * 0.09))
    west = smoothstep(32.0, 4.0, x) * (20.0 + 3.0 * math.sin(z * 0.11 + 0.7))
    east = smoothstep(166.0, 190.0, x) * (26.0 + 4.0 * math.sin(z * 0.1 + 1.4))
    south = smoothstep(148.0, 190.0, z) * (16.0 + 3.0 * math.sin(x * 0.12 + 0.2))
    slope = west + south
    if 1.0 < slope < 14.0:
        step = 1.4
        stepped = math.floor((h + slope) / step) * step
        h = h + slope + (stepped - (h + slope)) * 0.75 * smoothstep(1.0, 3.0, slope) * (1.0 - smoothstep(10.0, 14.0, slope))
        h += north + east
    else:
        h += north + west + east + south

    # A shallow quebrada east of the ceremonial centre.
    h -= 1.4 * math.exp(-((x - 132.0) / 5.0) ** 2) * smoothstep(50.0, 70.0, z) * (1.0 - smoothstep(110.0, 130.0, z))

    # The Mosna, applied last so the ridges cannot fill it back in: a wet channel with low banks.
    d = abs(x - mosna_x(z))
    bank = 1.0 - smoothstep(RIVER_HALF, 14.0, d)
    h = h * (1.0 - bank) + VALLEY * bank
    channel = 1.0 - smoothstep(RIVER_HALF - 1.6, RIVER_HALF, d)
    h = h * (1.0 - channel) + RIVER * channel

    # The Huachecsa cuts its gorge through the west ridge and runs on into the Mosna: its channel is carved
    # after the ridges and the Mosna banks, so the stream neither climbs the slope nor stops short of the
    # confluence.
    if x < mosna_x(z) + 1.0:
        dz = abs(z - huachecsa_z(x))
        gorge = 1.0 - smoothstep(HUACHECSA_HALF + 1.2, HUACHECSA_HALF + 7.0, dz)
        floor = RIVER + (WATER + 0.45 - RIVER) * smoothstep(HUACHECSA_HALF - 0.4, HUACHECSA_HALF + 1.2, dz)
        h = h * (1.0 - gorge) + min(h, floor + max(0.0, dz - HUACHECSA_HALF - 1.2) * 0.9) * gorge
        if dz < HUACHECSA_HALF + 1.2:
            h = min(h, floor)
    ford = math.exp(-((z - FORD_Z) / FORD_HALF_WIDTH) ** 4) * (1.0 - smoothstep(9.0, 12.0, d))
    h = max(h, h * (1.0 - ford) + (WATER - FORD_DEPTH) * ford)
    return max(0.9, h)


GROUND_SIZE = 128


def ground_weights(x: float, z: float) -> tuple[float, float, float, float]:
    """Painted ground weights (grass, dirt, sand, rock) for the Chavín transect."""
    bank = (1.0 - smoothstep(4.0, 22.0, abs(z - huachecsa_z(x)))) * (1.0 - smoothstep(mosna_x(z), mosna_x(z) + 4.0, x))
    mosna = 1.0 - smoothstep(4.0, 14.0, abs(x - mosna_x(z)))
    bank = max(bank, mosna)
    ridge = max(
        smoothstep(156.0, 190.0, z),
        smoothstep(26.0, 4.0, x),
        smoothstep(168.0, 190.0, x),
        smoothstep(20.0, 0.0, z),
    )
    terrace = smoothstep(40.0, 47.0, x) * (1.0 - smoothstep(137.0, 145.0, x))
    terrace *= smoothstep(48.0, 56.0, z) * (1.0 - smoothstep(132.0, 140.0, z))
    base = smoothstep(38.0, 45.0, x) * (1.0 - smoothstep(73.0, 80.0, x))
    base *= smoothstep(104.0, 111.0, z) * (1.0 - smoothstep(130.0, 137.0, z))
    flat = max(terrace, base)
    # Trampled earth: the ceremonial core around the temples and plazas, and the pilgrims' path from the Mosna
    # ford to the Plaza Circular (chavinCity.ts CHAVIN_CREWS.pilgrims), worn bare by people and llamas.
    core = 1.0 - smoothstep(26.0, 44.0, math.hypot((x - 102.0) / 1.15, z - 88.0))
    path = 0.0
    route = [(146.0, 118.0), (138.0, 104.0), (128.0, 86.0), (117.0, 80.0), (108.0, 80.0)]
    for (ax, az), (bx, bz) in zip(route, route[1:]):
        vx, vz = bx - ax, bz - az
        t = max(0.0, min(1.0, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz)))
        d = math.hypot(x - (ax + vx * t), z - (az + vz * t))
        path = max(path, 1.0 - smoothstep(1.5, 4.0, d))
    worn = max(core * 0.85, path * 0.9)
    valley = 1.0 - ridge * (1.0 - mosna)
    grass = max(0.04, valley * 0.9 * (1.0 - bank) * (1.0 - flat * 0.55) * (1.0 - worn))
    dirt = max(0.02, flat * 0.4 + valley * bank * 0.35 + worn * 1.2)
    sand = max(0.0, bank * 0.35 + flat * 0.08)
    rock = max(0.02, (ridge * 0.85 + (1.0 - valley) * 0.2) * (1.0 - mosna))
    total = grass + dirt + sand + rock
    return (grass / total, dirt / total, sand / total, rock / total)


ground_values = []
for iz in range(GROUND_SIZE):
    z = iz * SIZE / (GROUND_SIZE - 1)
    for ix in range(GROUND_SIZE):
        x = ix * SIZE / (GROUND_SIZE - 1)
        weights = ground_weights(x * SOURCE_SIZE / SIZE, z * SOURCE_SIZE / SIZE)
        for w in weights:
            ground_values.append(max(0, min(255, round(w * 255))))

ground_raw = bytearray(ground_values)
ground_b64 = base64.b64encode(ground_raw).decode('ascii')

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


# The authored river polyline is the Huachecsa from the west edge to the confluence, then the Mosna south
# of it (the polyline cannot branch: the Mosna's short reach north of the confluence is left out).
CONFLUENCE_Z = huachecsa_z(mosna_x(38.0))
RIVER_PATH = [(float(x), huachecsa_z(float(x))) for x in range(0, int(mosna_x(CONFLUENCE_Z)), 4)]
RIVER_PATH += [(mosna_x(float(z)), float(z)) for z in range(int(CONFLUENCE_Z), SOURCE_SIZE + 1, 4)]
river_lines = '\n'.join(f'  [{_num(x * SCALE)}, {_num(z * SCALE)}],' for x, z in RIVER_PATH)

OUT.write_text(
    '// Generated by scripts/build_chavin_heightmap.py. Do not edit by hand.\n'
    "import type { Polyline } from '../../util/math';\n"
    '\n'
    'export const CHAVIN_HEIGHTMAP_SIZE = ' + str(N) + ';\n'
    'export const CHAVIN_HEIGHTMAP_WORLD_SIZE = ' + str(SIZE) + ';\n'
    'export const CHAVIN_HEIGHTMAP_SCALE = 0.001;\n'
    'const B64 =\n  \'' + b64 + '\';\n'
    'function decode(): Float32Array {\n'
    '  const bin = atob(B64);\n'
    '  const out = new Float32Array(' + str(len(values)) + ');\n'
    '  for (let i = 0; i < out.length; i++) {\n'
    '    out[i] = (bin.charCodeAt(i * 2) | (bin.charCodeAt(i * 2 + 1) << 8)) * CHAVIN_HEIGHTMAP_SCALE;\n'
    '  }\n'
    '  return out;\n'
    '}\n'
    'export const CHAVIN_HEIGHTMAP = decode();\n'
    '/** Huachecsa and Mosna centreline in world metres (west edge -> confluence -> south edge). */\n'
    'export const CHAVIN_RIVER_PATH: Polyline = [\n' + river_lines + '\n];\n'
    '/** Half-width of the carved channels (metres). */\n'
    'export const CHAVIN_RIVER_HALF_WIDTH = ' + _num(RIVER_HALF * SCALE) + ';\n'
    '/** The shallow ford over the Mosna: z centre and half-width (metres); its cells are walkable water. */\n'
    'export const CHAVIN_FORDS: readonly { z: number; halfWidth: number }[] = [\n'
    + f'  {{ z: {_num(FORD_Z * SCALE)}, halfWidth: {_num(FORD_HALF_WIDTH * SCALE)} }},\n'
    + '];\n'
    'export const CHAVIN_GROUND_SIZE = ' + str(GROUND_SIZE) + ';\n'
    'const GROUND_B64 =\n  \'' + ground_b64 + '\';\n'
    'function decodeGround(): Uint8Array {\n'
    '  const bin = atob(GROUND_B64);\n'
    '  const out = new Uint8Array(' + str(len(ground_values)) + ');\n'
    '  for (let i = 0; i < out.length; i++) out[i] = bin.charCodeAt(i);\n'
    '  return out;\n'
    '}\n'
    'export const CHAVIN_GROUND = decodeGround();\n',
    encoding='utf-8',
)
print(f'wrote {OUT} ({len(b64)} base64 chars, {len(values)} samples)')

reencode_file(OUT)
