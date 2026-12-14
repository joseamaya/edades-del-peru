#!/usr/bin/env python3
"""Generate the authored Pacaritambo-Huanacaure-Cusco valley transect (320 m map).

The legendary route runs from the cave of Tambotoco (Pacaritambo) in the south-west
to the Cusco valley in the north-east, with the huaca of Huanacaure on the pass between
them. That is the real direction: Pacaritambo lies south-south-west of Cusco
(Sarmiento ch. XI; Bauer 1991). Real distances are not to scale; the sequence is
(docs/design/tambotoco-model-mission.md).
"""

from __future__ import annotations

import base64
import math
from pathlib import Path

from reencode_heightmaps import reencode_file

SIZE = 320
# Painted ground is sampled every 2.5 m; the heightfield keeps a 2 m grid.
N = SIZE // 2 + 1
GROUND_SIZE = 128
WATER = 2.2
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'src/model/defs/tambotocoHeightmap.ts'

CAVE = (88.0, 248.0)
TAMBO = (124.0, 218.0)
HAYSQUISRO = (140.0, 200.0)
SITE = (170.0, 170.0)
MATAHUA = (190.0, 148.0)
VALLEY = (258.0, 100.0)
ENEMY = (224.0, 104.0)
INTICANCHA = (258.0, 100.0)
CAVE_Y = 8.6
SITE_Y = 16.4
VALLEY_Y = 5.2
ROUTE = [CAVE, TAMBO, HAYSQUISRO, SITE, MATAHUA, VALLEY]
# The stream comes down from the Huanacaure massif and drains the valley north-east.
STREAM = [
    (196.0, 154.0),
    (202.0, 146.0),
    (208.0, 138.0),
    (214.0, 130.0),
    (220.0, 122.0),
    (226.0, 112.0),
    (232.0, 102.0),
    (238.0, 92.0),
    (248.0, 82.0),
    (258.0, 72.0),
    (270.0, 60.0),
    (284.0, 48.0),
    (298.0, 38.0),
    (310.0, 32.0),
]
FORD_Z = 122.0
# Use-flats of the three valley ayllus' hamlets (x, z, height).
HAMLETS = [(240.0, 122.0, 5.4), (224.0, 104.0, 5.2), (280.0, 84.0, 4.8)]


def smoothstep(a: float, b: float, x: float) -> float:
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3.0 - 2.0 * t)


def noise(x: float, z: float) -> float:
    return (
        math.sin(x * 0.19 + z * 0.11) * 0.3
        + math.sin(x * 0.051 - z * 0.14 + 0.8) * 0.18
        + math.sin(x * 0.27 + z * 0.21 + 0.3) * 0.08
    )


def ellipse(x: float, z: float, cx: float, cz: float, rx: float, rz: float) -> float:
    return math.hypot((x - cx) / rx, (z - cz) / rz)


def _segment(x: float, z: float, ax: float, az: float, bx: float, bz: float) -> tuple[float, float, float]:
    dx, dz = bx - ax, bz - az
    length2 = dx * dx + dz * dz
    t = 0.0 if length2 == 0 else max(0.0, min(1.0, ((x - ax) * dx + (z - az) * dz) / length2))
    return math.hypot(x - (ax + t * dx), z - (az + t * dz)), t, math.sqrt(length2)


def route_distance(x: float, z: float) -> tuple[float, float]:
    """Distance to the legendary route and the 0..1 progress along it."""
    best = (1e9, 0.0)
    lengths = [_segment(ROUTE[i][0], ROUTE[i][1], *ROUTE[i], *ROUTE[i + 1])[2] for i in range(len(ROUTE) - 1)]
    total = sum(lengths)
    walked = 0.0
    for i in range(len(ROUTE) - 1):
        d, t, length = _segment(x, z, *ROUTE[i], *ROUTE[i + 1])
        if d < best[0]:
            best = (d, (walked + t * length) / total)
        walked += lengths[i]
    return best


def route_height(progress: float) -> float:
    """The pilgrimage's grade: a low start, the climb to Huanacaure, the descent to the valley."""
    stops = [(0.0, 8.6), (0.18, 8.1), (0.34, 9.4), (0.55, SITE_Y), (0.72, 10.4), (1.0, VALLEY_Y)]
    for (p0, h0), (p1, h1) in zip(stops, stops[1:]):
        if progress <= p1:
            t = max(0.0, min(1.0, (progress - p0) / (p1 - p0)))
            t = t * t * (3.0 - 2.0 * t)
            return h0 + (h1 - h0) * t
    return stops[-1][1]


def stream_distance(x: float, z: float) -> float:
    return min(_segment(x, z, *STREAM[i], *STREAM[i + 1])[0] for i in range(len(STREAM) - 1))


def valley_mask(x: float, z: float) -> float:
    return 1.0 - smoothstep(0.6, 1.0, ellipse(x, z, 250.0, 95.0, 78.0, 62.0))


def height(x: float, z: float) -> float:
    h = 4.8 + 0.5 * noise(x, z)

    valley = valley_mask(x, z)
    h = h * (1.0 - valley) + (4.6 + 0.3 * noise(x, z)) * valley

    # Huanacaure: a rounded massif with a flat summit for the huaca.
    hill = 1.0 - smoothstep(0.16, 1.0, ellipse(x, z, SITE[0], SITE[1], 38.0, 34.0))
    h += 11.0 * hill

    # Pacaritambo: a rocky ridge with a sheltered flat where the cave opens.
    ridge = 1.0 - smoothstep(0.2, 1.0, ellipse(x, z, 55.0, 275.0, 58.0, 46.0))
    h += 9.0 * ridge

    # The saddle country between the cave and the huaca, and the eastern flank of the route.
    mid = 1.0 - smoothstep(0.3, 1.0, ellipse(x, z, 108.0, 206.0, 72.0, 30.0))
    h += 5.5 * mid
    flank = 1.0 - smoothstep(0.3, 1.0, ellipse(x, z, 214.0, 204.0, 58.0, 34.0))
    h += 7.0 * flank

    corridor, progress = route_distance(x, z)
    flat = 1.0 - smoothstep(6.0, 16.0, corridor)
    h = h * (1.0 - flat) + route_height(progress) * flat

    # Frame the map without closing the north-east valley mouth.
    west = smoothstep(22.0, 0.0, x) * (9.0 + 2.0 * math.sin(z * 0.1 + 0.7))
    south = smoothstep(298.0, 320.0, z) * (8.0 + 2.0 * math.sin(x * 0.11 + 0.4))
    north = smoothstep(18.0, 0.0, z) * (6.0 + 1.8 * math.sin(x * 0.1 + 1.1))
    east = smoothstep(300.0, 320.0, x) * (4.0 + 1.5 * math.sin(z * 0.12))
    h += west + south + north + east

    cave = 1.0 - smoothstep(7.0, 15.0, math.hypot(x - CAVE[0], z - CAVE[1]))
    h = h * (1.0 - cave) + CAVE_Y * cave
    tambo = 1.0 - smoothstep(8.0, 16.0, math.hypot(x - TAMBO[0], z - TAMBO[1]))
    h = h * (1.0 - tambo) + 8.2 * tambo
    site = 1.0 - smoothstep(10.0, 20.0, math.hypot(x - SITE[0], z - SITE[1]))
    h = h * (1.0 - site) + SITE_Y * site
    plaza = 1.0 - smoothstep(9.0, 22.0, math.hypot(x - INTICANCHA[0], z - INTICANCHA[1]))
    h = h * (1.0 - plaza) + (VALLEY_Y + 0.6) * plaza
    # The three ayllus' hamlets stand on small use-flats cut into the valley slope.
    for hx, hz, hy in HAMLETS:
        hamlet = 1.0 - smoothstep(6.0, 16.0, math.hypot(x - hx, z - hz))
        h = h * (1.0 - hamlet) + hy * hamlet

    # The stream comes last: no hamlet or plaza pad may dam it. A shallow ravine upstream, a real
    # channel in the valley, a gravel bar at the ford.
    d = stream_distance(x, z)
    if d < 7.0:
        channel = 1.0 - smoothstep(2.5, 7.0, d)
        crossing = 1.0 - smoothstep(8.0, 14.0, abs(z - FORD_Z))
        target = 0.9 + crossing * 2.4
        bed = max(target, h - 3.6)
        h = h * (1.0 - channel) + min(h, bed) * channel
    return max(0.8, h)


def ground(x: float, z: float) -> tuple[float, float, float, float]:
    h = height(x, z)
    valley = valley_mask(x, z)
    corridor, _ = route_distance(x, z)
    cave = 1.0 - smoothstep(8.0, 22.0, math.hypot(x - CAVE[0], z - CAVE[1]))
    hill = 1.0 - smoothstep(10.0, 28.0, math.hypot(x - SITE[0], z - SITE[1]))
    road = 1.0 - smoothstep(2.0, 8.0, corridor)
    high = smoothstep(8.0, 15.0, h)
    mottle = 0.8 + 0.4 * (0.5 + 0.5 * math.sin(x * 0.12 + 1.2) * math.sin(z * 0.1 + 0.5))

    grass = (valley * 1.0 + 0.18) * mottle
    dirt = road * 0.55 + cave * 0.45 + hill * 0.2
    sand = (1.0 - valley) * 0.5
    rock = high * 1.15 + hill * 0.45 + cave * 0.3
    d = stream_distance(x, z)
    bar = (1.0 - smoothstep(3.0, 8.0, abs(z - FORD_Z))) * (1.0 - smoothstep(8.0, 12.0, d))
    wet_margin = (1.0 - smoothstep(2.8, 8.0, d)) * (1.0 - bar)
    sand += wet_margin * 0.9 + bar * 1.4
    rock += wet_margin * 0.08 + bar * 0.4
    dirt += bar * 0.2
    grass *= 1.0 - wet_margin * 0.85 - bar * 0.8
    grass *= 1.0 - high
    under = 1.0 - smoothstep(WATER - 0.4, WATER + 0.1, h)
    grass = grass * (1.0 - under) + under * 0.8
    sand *= 1.0 - under
    dirt = dirt * (1.0 - under) + under * 0.2
    rock *= 1.0 - under
    total = max(1e-6, grass + dirt + sand + rock)
    return grass / total, dirt / total, sand / total, rock / total


def main() -> None:
    values = []
    for iz in range(N):
        z = iz * SIZE / (N - 1)
        for ix in range(N):
            x = ix * SIZE / (N - 1)
            values.append(round(height(x, z) * 1000.0))

    raw = bytearray()
    for v in values:
        raw.extend(int(v).to_bytes(2, 'little'))
    b64 = base64.b64encode(raw).decode('ascii')

    ground_bytes = bytearray()
    for gz in range(GROUND_SIZE):
        z = (gz + 0.5) * SIZE / GROUND_SIZE
        for gx in range(GROUND_SIZE):
            x = (gx + 0.5) * SIZE / GROUND_SIZE
            for w in ground(x, z):
                ground_bytes.append(max(0, min(255, round(w * 255))))
    ground_b64 = base64.b64encode(ground_bytes).decode('ascii')

    def _num(v: float) -> str:
        text = f'{v:.2f}'
        return text[:-1] if text.endswith('0') else text

    stream_lines = '\n'.join('  [{x}, {z}],'.format(x=_num(x), z=_num(z)) for x, z in STREAM)

    OUT.write_text(
        '// Generated by scripts/build_tambotoco_heightmap.py. Do not edit by hand.\n'
        "import type { Polyline } from '../../util/math';\n"
        '\n'
        'export const TAMBOTOCO_HEIGHTMAP_SIZE = ' + str(N) + ';\n'
        'export const TAMBOTOCO_HEIGHTMAP_WORLD_SIZE = ' + str(SIZE) + ';\n'
        'export const TAMBOTOCO_HEIGHTMAP_SCALE = 0.001;\n'
        "const B64 =\n  '" + b64 + "';\n"
        'function decode(): Float32Array {\n'
        '  const bin = atob(B64);\n'
        '  const out = new Float32Array(' + str(len(values)) + ');\n'
        '  for (let i = 0; i < out.length; i++) {\n'
        '    out[i] = (bin.charCodeAt(i * 2) | (bin.charCodeAt(i * 2 + 1) << 8)) * TAMBOTOCO_HEIGHTMAP_SCALE;\n'
        '  }\n'
        '  return out;\n'
        '}\n'
        'export const TAMBOTOCO_HEIGHTMAP = decode();\n'
        '/** Stream that feeds the valley acequia, centreline in world metres. */\n'
        'export const TAMBOTOCO_STREAM_PATH: Polyline = [\n' + stream_lines + '\n];\n'
        '/** Half-width of the carved stream channel. */\n'
        'export const TAMBOTOCO_STREAM_HALF_WIDTH = 3.5;\n'
        '/** RGBA ground weights (grass, dirt, sand, rock) on a ' + str(GROUND_SIZE) + ' x ' + str(GROUND_SIZE) + ' grid. */\n'
        'export const TAMBOTOCO_GROUND_SIZE = ' + str(GROUND_SIZE) + ';\n'
        'export const TAMBOTOCO_GROUND = Uint8Array.from(\n'
        '  atob(\n'
        "    '" + ground_b64 + "',\n"
        '  ),\n'
        '  (c) => c.charCodeAt(0),\n'
        ');\n',
        encoding='utf-8',
    )
    print(f'wrote {OUT} ({len(b64)} height chars, {len(ground_b64)} ground chars, {len(values)} samples)')


if __name__ == '__main__':
    main()
    reencode_file(OUT)
