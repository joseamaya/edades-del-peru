#!/usr/bin/env python3
"""Generate the authored Arica port heightfield (m9, 256 m map)."""

from __future__ import annotations

import base64
import math
from pathlib import Path

from reencode_heightmaps import reencode_file

SIZE = 256
# The composition was authored for the former 192 m map. Sample it in that frame (4/3 larger in metres)
# so the 256 m transect keeps the same sea → terrace → battery → ridge sequence.
SOURCE_SIZE = 192
N = SIZE + 1
SITE_Y = 4.0
COAST = 0.8
BEACH = 1.7
TERRACE = 4.0
# The Morro de Arica: the coastal headland south of the town where the defence ended (7 June 1880). The real
# bluff is ~130 m; a symbolic 9 m plateau keeps its relative position (south of the port, on the sea) and a
# walkable ramp from the east, the side the Chilean assault climbed.
MORRO = (44.0, 160.0)
MORRO_TOP = 9.0
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'src/model/defs/aricaHeightmap.ts'


def smoothstep(a: float, b: float, x: float) -> float:
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3.0 - 2.0 * t)


def noise(x: float, z: float) -> float:
    return (
        math.sin(x * 0.18 + z * 0.12) * 0.14
        + math.sin(x * 0.051 - z * 0.15 + 1.1) * 0.09
        + math.sin(x * 0.29 + z * 0.24 + 0.4) * 0.04
    )


def morro(x: float, z: float) -> float:
    """Morro plateau mask (0..1): a flat summit, a long ramp east and a shorter seaward face."""
    rx = 26.0 if x > MORRO[0] else 14.0
    d = math.hypot((x - MORRO[0]) / rx, (z - MORRO[1]) / 16.0)
    return 1.0 - smoothstep(0.4, 1.0, d)


def height(x: float, z: float) -> float:
    if x < 18.0:
        h = COAST
    elif x < 28.0:
        h = COAST + (BEACH - COAST) * smoothstep(18.0, 28.0, x)
    else:
        h = 2.6 + 0.12 * noise(x, z)

    base = smoothstep(52.0, 60.0, x) * (1.0 - smoothstep(92.0, 100.0, x))
    base *= smoothstep(98.0, 106.0, z) * (1.0 - smoothstep(132.0, 140.0, z))
    site = smoothstep(116.0, 124.0, x) * (1.0 - smoothstep(154.0, 162.0, x))
    site *= smoothstep(53.0, 61.0, z) * (1.0 - smoothstep(85.0, 93.0, z))
    approach = smoothstep(88.0, 96.0, x) * (1.0 - smoothstep(124.0, 132.0, x))
    approach *= smoothstep(78.0, 86.0, z) * (1.0 - smoothstep(112.0, 120.0, z))
    flat = max(base, site, approach)
    h = h * (1.0 - flat) + TERRACE * flat

    # Low ridges frame the transect: the eastern hills, the northern edge and the southern coast.
    east = smoothstep(156.0, 186.0, x) * (7.0 + 2.0 * math.sin(z * 0.1 + 0.8))
    north = smoothstep(16.0, 0.0, z) * (1.8 + 0.8 * math.sin(x * 0.11))
    south = smoothstep(158.0, 188.0, z) * (3.0 + 1.2 * math.sin(x * 0.12 + 0.5))
    h += east + north + south
    h -= 0.4 * math.exp(-((z - 105.0) / 3.0) ** 2) * smoothstep(90.0, 108.0, x) * (1.0 - smoothstep(138.0, 156.0, x))
    m = morro(x, z)
    h = max(h, h * (1.0 - m) + MORRO_TOP * m)
    return max(0.7, h)


GROUND_SIZE = 128


def ground_weights(x: float, z: float) -> tuple[float, float, float, float]:
    """Painted ground weights (grass, dirt, sand, rock) for the Arica transect, in the 192 m frame."""
    coast = 1.0 - smoothstep(18.0, 34.0, x)
    base = smoothstep(52.0, 60.0, x) * (1.0 - smoothstep(92.0, 100.0, x))
    base *= smoothstep(98.0, 106.0, z) * (1.0 - smoothstep(132.0, 140.0, z))
    site = smoothstep(116.0, 124.0, x) * (1.0 - smoothstep(154.0, 162.0, x))
    site *= smoothstep(53.0, 61.0, z) * (1.0 - smoothstep(85.0, 93.0, z))
    approach = smoothstep(88.0, 96.0, x) * (1.0 - smoothstep(124.0, 132.0, x))
    approach *= smoothstep(78.0, 86.0, z) * (1.0 - smoothstep(112.0, 120.0, z))
    flat = max(base, site, approach)
    ridge = max(
        smoothstep(156.0, 186.0, x),
        smoothstep(16.0, 0.0, z),
        smoothstep(158.0, 188.0, z),
        0.8 * morro(x, z),
    )
    sand = max(0.0, coast * 0.75)
    dirt = max(0.04, flat * 0.6 + (1.0 - coast) * 0.08)
    grass = max(0.02, (1.0 - coast) * (1.0 - ridge) * (1.0 - flat) * 0.12)
    rock = max(0.02, ridge * 0.85 + flat * 0.04)
    total = sand + dirt + grass + rock
    return (grass / total, dirt / total, sand / total, rock / total)


ground_values = []
# Texel centres at 2 m, matching `sampleAuthoredGround` (the 0..SIZE corners would shift the paint 1 m).
for iz in range(GROUND_SIZE):
    z = (iz + 0.5) * SIZE / GROUND_SIZE
    for ix in range(GROUND_SIZE):
        x = (ix + 0.5) * SIZE / GROUND_SIZE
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

OUT.write_text(
    '// Generated by scripts/build_arica_heightmap.py. Do not edit by hand.\n'
    'export const ARICA_HEIGHTMAP_SIZE = ' + str(N) + ';\n'
    'export const ARICA_HEIGHTMAP_WORLD_SIZE = ' + str(SIZE) + ';\n'
    'export const ARICA_HEIGHTMAP_SCALE = 0.001;\n'
    'const B64 =\n  \'' + b64 + '\';\n'
    'function decode(): Float32Array {\n'
    '  const bin = atob(B64);\n'
    '  const out = new Float32Array(' + str(len(values)) + ');\n'
    '  for (let i = 0; i < out.length; i++) {\n'
    '    out[i] = (bin.charCodeAt(i * 2) | (bin.charCodeAt(i * 2 + 1) << 8)) * ARICA_HEIGHTMAP_SCALE;\n'
    '  }\n'
    '  return out;\n'
    '}\n'
    'export const ARICA_HEIGHTMAP = decode();\n'
    'export const ARICA_GROUND_SIZE = ' + str(GROUND_SIZE) + ';\n'
    'const GROUND_B64 =\n  \'' + ground_b64 + '\';\n'
    'function decodeGround(): Uint8Array {\n'
    '  const bin = atob(GROUND_B64);\n'
    '  const out = new Uint8Array(' + str(len(ground_values)) + ');\n'
    '  for (let i = 0; i < out.length; i++) out[i] = bin.charCodeAt(i);\n'
    '  return out;\n'
    '}\n'
    'export const ARICA_GROUND = decodeGround();\n',
    encoding='utf-8',
)
print(f'wrote {OUT} ({len(b64)} base64 chars, {len(values)} samples, {len(ground_values)} ground bytes)')

reencode_file(OUT)
