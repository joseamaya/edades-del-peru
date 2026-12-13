#!/usr/bin/env python3
"""Generate the authored Wari highland heightfield (m4).

The field is authored on the 256 m transect the site composition was sampled on; the mission
samples it over its 320 m map (`WARI_MAP_SIZE` in `src/model/defs/wariSite.ts`), so the horizontal
read stretches by 1.25 while the heights stay as authored. The transect is a compressed reading of
the Ayacucho basin and Wari's territorial network, not a survey: the Conchopata sector in the
south-west, the capital in the middle, the provincial nodes east and north-east and the southern
route to Cerro Baúl in the south-east, with high puna rims, dry quebradas and terraced slopes.

Coordinates below are in the former 192 m source frame (world metres x 0.6), the frame the first
Wari field was authored in. Edit this script, never `src/model/defs/wariHeightmap.ts`.
"""

from __future__ import annotations

import base64
import math
from pathlib import Path

from reencode_heightmaps import reencode_file

SIZE = 256
# The composition was authored for the former 192 m map; sample it on the 256 m transect.
SOURCE_SIZE = 192
N = SIZE + 1
GROUND_SIZE = 128
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'src/model/defs/wariHeightmap.ts'

# Flat pads, in the 192 m source frame: (x0, x1, z0, z1, height).
CAPITAL = (78.0, 138.0, 58.0, 116.0, 5.0)
CONCHOPATA = (27.0, 66.0, 114.0, 156.0, 4.6)
NODE_NORTH = (134.0, 163.0, 38.0, 70.0, 5.4)
NODE_SOUTH = (131.0, 160.0, 107.0, 136.0, 5.0)
BAUL = (156.0, 184.0, 146.0, 181.0, 8.6)
PADS = (CAPITAL, CONCHOPATA, NODE_NORTH, NODE_SOUTH, BAUL)


def smoothstep(a: float, b: float, x: float) -> float:
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3.0 - 2.0 * t)


def pad(x: float, z: float, rect: tuple[float, float, float, float, float], edge: float = 6.0) -> float:
    x0, x1, z0, z1, _ = rect
    return (
        smoothstep(x0, x0 + edge, x)
        * (1.0 - smoothstep(x1 - edge, x1, x))
        * smoothstep(z0, z0 + edge, z)
        * (1.0 - smoothstep(z1 - edge, z1, z))
    )


def pad_height(x: float, z: float) -> float:
    """Height of the dominant flat pad at a point, or None (the valley)."""
    best = 0.0
    value = 0.0
    for rect in PADS:
        m = pad(x, z, rect)
        if m > best:
            best = m
            value = rect[4]
    return value


def flatness(x: float, z: float) -> float:
    return max(pad(x, z, rect) for rect in PADS)


def noise(x: float, z: float) -> float:
    return (
        math.sin(x * 0.16 + z * 0.11) * 0.28
        + math.sin(x * 0.049 - z * 0.13 + 1.2) * 0.17
        + math.sin(x * 0.29 + z * 0.23 + 0.4) * 0.08
    )


def quebradas(x: float, z: float) -> float:
    """Dry ravines between the settlements, kept shallow enough to cross."""
    between = (
        math.exp(-(((z - 121.0) / 4.0) ** 2))
        * smoothstep(58.0, 74.0, x)
        * (1.0 - smoothstep(124.0, 140.0, x))
    )
    north = (
        math.exp(-(((x - 128.0) / 5.0) ** 2))
        * smoothstep(58.0, 74.0, z)
        * (1.0 - smoothstep(104.0, 120.0, z))
    )
    south = (
        math.exp(-(((z - 161.0) / 5.0) ** 2))
        * smoothstep(28.0, 44.0, x)
        * (1.0 - smoothstep(120.0, 138.0, x))
    )
    return max(0.0, between) * 1.15 + max(0.0, north) * 0.85 + max(0.0, south) * 0.95


def rim(x: float, z: float) -> float:
    """The high puna and cordillera framing the basin, opened for the southern route."""
    north = smoothstep(17.0, 0.0, z) * (9.0 + 2.4 * math.sin(x * 0.09))
    east = smoothstep(168.0, 186.0, x) * (10.0 + 2.6 * math.sin(z * 0.1 + 1.0))
    south = smoothstep(166.0, 186.0, z) * (8.0 + 2.2 * math.sin(x * 0.11 + 0.3))
    west = smoothstep(17.0, 4.0, x) * (6.0 + 1.8 * math.sin(z * 0.1 + 0.6))
    # A pass keeps the road to the southern enclave open.
    route = smoothstep(128.0, 142.0, x) * (1.0 - smoothstep(158.0, 172.0, x))
    return (north + east * (1.0 - 0.2 * route) + south * (1.0 - 0.75 * route) + west) * (1.0 - flatness(x, z))


def height(x: float, z: float) -> float:
    h = 3.2 + 0.22 * noise(x, z)
    pad_m = flatness(x, z)
    if pad_m > 0.0:
        h = h * (1.0 - pad_m) + pad_height(x, z) * pad_m
    # The Cerro Baúl mesa falls steeply to its terraces.
    baul = pad(x, z, BAUL, edge=5.0)
    h += baul * 0.8
    h += rim(x, z)
    h -= quebradas(x, z) * (1.0 - pad_m)
    return max(0.9, h)


def ground_weights(x: float, z: float) -> tuple[float, float, float, float]:
    """Painted ground weights (grass, dirt, sand, rock) in the 192 m source frame."""
    capital = pad(x, z, CAPITAL)
    conchopata = pad(x, z, CONCHOPATA)
    node_n = pad(x, z, NODE_NORTH)
    node_s = pad(x, z, NODE_SOUTH)
    baul = pad(x, z, BAUL, edge=5.0)
    urban = max(capital, conchopata, node_n, node_s, baul)
    # Terraced farmland: the lower slopes round Conchopata and the capital's south flank.
    farmland = (
        max(
            0.0,
            math.exp(-(((x - 48.0) / 20.0) ** 2 + ((z - 136.0) / 18.0) ** 2)),
        )
        * 0.8
        + max(0.0, math.exp(-(((x - 112.0) / 18.0) ** 2 + ((z - 108.0) / 14.0) ** 2)))
        * 0.7
    ) * (1.0 - urban)
    rims = max(
        smoothstep(17.0, 0.0, z),
        smoothstep(168.0, 186.0, x),
        smoothstep(166.0, 186.0, z),
        smoothstep(17.0, 4.0, x),
    ) * (1.0 - baul)
    # The southern route is drier, toward Moquegua.
    route = (
        smoothstep(120.0, 145.0, x)
        * smoothstep(100.0, 125.0, z)
        * (1.0 - smoothstep(175.0, 195.0, x))
        * (1.0 - urban)
    )
    quebrada = quebradas(x, z) * (1.0 - urban)
    mottle = 0.85 + 0.3 * (0.5 + 0.5 * math.sin(x * 0.11 + 0.6) * math.sin(z * 0.09 + 0.3))

    # Semi-arid Ayacucho: ichu and scrub over ochre earth; terraced fields are worn bare.
    grass = max(0.02, (1.0 - rims) * (1.0 - urban * 0.75) * (0.46 + farmland * 0.2) * mottle)
    dirt = max(0.03, urban * 0.92 + farmland * 0.4 + quebrada * 0.25 + (1.0 - rims) * 0.3 * (1.6 - mottle))
    sand = max(0.02, quebrada * 0.55 + route * 0.3 + (1.0 - rims) * 0.07)
    rock = max(0.02, rims * 1.0 + baul * 0.5)
    total = grass + dirt + sand + rock
    return (grass / total, dirt / total, sand / total, rock / total)


ground_values = []
# Texel centres at 2 m, matching `sampleAuthoredGround`.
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

OUT.write_text(
    '// Generated by scripts/build_wari_heightmap.py. Do not edit by hand.\n'
    'export const WARI_HEIGHTMAP_SIZE = ' + str(N) + ';\n'
    'export const WARI_HEIGHTMAP_WORLD_SIZE = ' + str(SIZE) + ';\n'
    'export const WARI_HEIGHTMAP_SCALE = 0.001;\n'
    'const B64 =\n  \'' + b64 + '\';\n'
    'function decode(): Float32Array {\n'
    '  const bin = atob(B64);\n'
    '  const out = new Float32Array(' + str(len(values)) + ');\n'
    '  for (let i = 0; i < out.length; i++) {\n'
    '    out[i] = (bin.charCodeAt(i * 2) | (bin.charCodeAt(i * 2 + 1) << 8)) * WARI_HEIGHTMAP_SCALE;\n'
    '  }\n'
    '  return out;\n'
    '}\n'
    'export const WARI_HEIGHTMAP = decode();\n'
    'export const WARI_GROUND_SIZE = ' + str(GROUND_SIZE) + ';\n'
    'const GROUND_B64 =\n  \'' + ground_b64 + '\';\n'
    'function decodeGround(): Uint8Array {\n'
    '  const bin = atob(GROUND_B64);\n'
    '  const out = new Uint8Array(' + str(len(ground_values)) + ');\n'
    '  for (let i = 0; i < out.length; i++) out[i] = bin.charCodeAt(i);\n'
    '  return out;\n'
    '}\n'
    'export const WARI_GROUND = decodeGround();\n',
    encoding='utf-8',
)

print(f'wrote {OUT} ({len(b64)} base64 chars, {len(values)} samples)')
reencode_file(OUT)
