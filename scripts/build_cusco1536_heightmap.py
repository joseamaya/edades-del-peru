#!/usr/bin/env python3
"""Generate the authored Cusco 1536 heightfield and its painted ground (320 m native map).

`m_cusco_1536` keeps the shared Cusco composition at its absolute 256 m anchor
(`cuscoIncaPoint(124.8, 130.6)` = `166.4, 174.13`): the extra 64 m of the 320 m map is new land for
Manco's camp, the campiña terraces, the Sacsayhuamán ridge, the siege approach and the retreat corridor.
The field spans the whole map and is applied through `MissionSite.heightField`.
"""

from __future__ import annotations

import math
import subprocess
from pathlib import Path

from build_geographic_heightmaps import GROUND_SIZE, PALETTE_SIZE, normalize, pack_indices, quantize_palette, smooth
from reencode_heightmaps import encode as encode_heights, reencode_file

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'src/model/defs/cusco1536Heightmap.ts'

SIZE = 320
N = 161
GROUND_SIZE = GROUND_SIZE
PALETTE_SIZE = PALETTE_SIZE

# Shared Cusco composition anchors in the mission frame (`cuscoCity.ts`, scaled 256/192) and their
# elevations (`MissionSite.y`).
CUSCO_SITE = (166.4, 174.1333)
CUSCO_Y = 5.0
SACSAY = (158.0, 141.0)
SACSAY_Y = 14.6
# Manco's camp terrace and the army's works (`cusco1536Works.ts`).
CAMP = (70.0, 178.0)
CAMP_Y = 6.2
PIRCAS = (112.0, 188.0)
PIRCAS_Y = 4.6
# The retreat road leaves the map toward Ollantaytambo (north-west in the map frame).
RETREAT = ((70.0, 178.0), (58.0, 132.0), (48.0, 92.0), (30.0, 54.0), (16.0, 24.0))
RETREAT_FLOOR = 4.4
# Dry gorge west of the city, between the camp and the siege works, crossed by the camp road.
RAVINE = ((96.0, 136.0), (98.0, 162.0), (100.0, 188.0), (99.0, 214.0))
RAVINE_FLOOR = 2.35
RAVINE_FORDS = ((98.0, 185.0), (99.0, 160.0))
# Rock outcrop west of the camp: the works' quarry (`layout.quarries`).
QUARRY = (36.0, 150.0)


def dist_to_segment(x: float, z: float, ax: float, az: float, bx: float, bz: float) -> float:
    dx, dz = bx - ax, bz - az
    length = dx * dx + dz * dz
    t = 0.0 if length == 0 else max(0.0, min(1.0, ((x - ax) * dx + (z - az) * dz) / length))
    return math.hypot(x - (ax + t * dx), z - (az + t * dz))


def dist_to_polyline(x: float, z: float, points: tuple[tuple[float, float], ...]) -> float:
    return min(dist_to_segment(x, z, *points[i], *points[i + 1]) for i in range(len(points) - 1))


def noise(x: float, z: float) -> float:
    return (
        math.sin(x * 0.071 + z * 0.113 + 0.4) * 0.35
        + math.sin(x * 0.19 - z * 0.23 + 1.7) * 0.2
        + math.sin(x * 0.41 + z * 0.37 - 0.6) * 0.1
    )


def site_pad(h: float, x: float, z: float, site: tuple[float, float], elevation: float) -> float:
    m = 1.0 - smooth(15.0, 26.0, math.hypot(x - site[0], z - site[1]))
    return h * (1.0 - m) + elevation * m


def cusco1536(x: float, z: float) -> float:
    h = 5.4 + 0.5 * noise(x, z)

    # Cusco: the city sits in a shallow basin round its plaza.
    basin = 1.0 - smooth(36.0, 92.0, math.hypot(x - CUSCO_SITE[0], z - CUSCO_SITE[1]))
    h = h * (1.0 - basin) + 5.0 * basin

    # Campiña: irrigated terraces south-west of the camp, stepped but walkable.
    fields = math.exp(-(((x - 60.0) / 34.0) ** 2 + ((z - 210.0) / 24.0) ** 2))
    h += fields * (0.35 * math.sin(x * 0.32) + 0.22 * math.sin(z * 0.27))

    # Sacsayhuamán: a broad ridge over the city with a level shoulder under the terraces. The mask falls
    # off before the city's north blocks (the terraces are 70 m wide, the hill only ~15 m deep).
    ridge = 1.0 - smooth(0.62, 1.18, math.hypot((x - SACSAY[0]) / 60.0, (z - SACSAY[1]) / 15.0))
    h = h * (1.0 - ridge) + (SACSAY_Y + 1.4 + 0.8 * math.sin(x * 0.09)) * ridge
    shoulder = 1.0 - smooth(0.0, 0.55, math.hypot((x - SACSAY[0]) / 46.0, (z - SACSAY[1]) / 10.0))
    h = h * (1.0 - shoulder * 0.7) + SACSAY_Y * shoulder * 0.7
    # The approach up the back of the hill: a walkable Inca road, the climb the army uses.
    ramp_d = dist_to_segment(x, z, SACSAY[0], 108.0, SACSAY[0], 136.0)
    ramp = 1.0 - smooth(4.0, 8.0, ramp_d)
    if ramp > 0.001:
        t = max(0.0, min(1.0, (z - 108.0) / 28.0))
        h = h * (1.0 - ramp) + (5.5 + (SACSAY_Y - 5.5) * t) * ramp
    # The city-side stairs at the east end of the terraces: the garrison's way out of Cusco.
    stair_d = dist_to_segment(x, z, 198.0, 166.0, 190.0, 150.0)
    stair = 1.0 - smooth(2.5, 6.0, stair_d)
    if stair > 0.001:
        t = max(0.0, min(1.0, (166.0 - z) / 16.0))
        h = h * (1.0 - stair) + (5.5 + (SACSAY_Y - 5.5) * t) * stair

    # The quarry knoll, a rocky shoulder west of the camp.
    quarry = 1.0 - smooth(7.0, 22.0, math.hypot(x - QUARRY[0], z - QUARRY[1]))
    h += 2.6 * quarry

    # The retreat corridor: a low road north-west toward Ollantaytambo, with a pass at its middle.
    corridor = 1.0 - smooth(7.0, 18.0, dist_to_polyline(x, z, RETREAT))
    h = h * (1.0 - corridor) + RETREAT_FLOOR * corridor
    pass_wall = math.exp(-(((x - 48.0) / 16.0) ** 2)) * math.exp(-(((z - 92.0) / 10.0) ** 2))
    h += 4.5 * pass_wall * (1.0 - corridor * 0.8)

    # Rim hills frame the basin; the north-west stays open for the retreat.
    h += smooth(252.0, 320.0, x) * 10.0
    h += smooth(258.0, 320.0, z) * 9.0
    h += smooth(24.0, 0.0, z) * 6.0 * smooth(8.0, 64.0, x)
    h += smooth(14.0, 0.0, x) * 7.0 * smooth(0.0, 40.0, z)

    # The dry gorge: steep sides, a walkable floor, two fords on the roads.
    gorge = 1.0 - smooth(0.0, 1.0, dist_to_polyline(x, z, RAVINE) / 10.0)
    if gorge > 0.001:
        bank = 1.0 - smooth(5.2, 8.0, dist_to_polyline(x, z, RAVINE))
        floor = min(h, RAVINE_FLOOR)
        h = h * (1.0 - bank) + floor * bank
        for fx, fz in RAVINE_FORDS:
            ford = 1.0 - smooth(5.0, 13.0, math.hypot(x - fx, z - fz))
            h = h * (1.0 - ford) + max(h, min(h + 2.4, 4.3)) * ford

    # Manco's camp: a levelled terrace in the campiña, wide enough for the centre, the depot and the qollqas.
    # Applied after the retreat corridor, which starts at the camp and would otherwise cut its terrace.
    camp = 1.0 - smooth(22.0, 42.0, math.hypot(x - CAMP[0], z - CAMP[1]))
    h = h * (1.0 - camp) + CAMP_Y * camp

    # The barricade line: a soft rectangular pad over the walls and their pits.
    px, pz = PIRCAS
    line = (1.0 - smooth(10.0, 18.0, abs(x - px))) * (1.0 - smooth(20.0, 30.0, abs(z - pz)))
    h = h * (1.0 - line) + PIRCAS_Y * line

    return site_pad(max(2.35, h), x, z, CUSCO_SITE, CUSCO_Y)


def slope_at(x: float, z: float, step: float = 2.0) -> float:
    dx = (cusco1536(x + step, z) - cusco1536(x - step, z)) / (2 * step)
    dz = (cusco1536(x, z + step) - cusco1536(x, z - step)) / (2 * step)
    return math.hypot(dx, dz)


def paint(x: float, z: float) -> tuple[float, float, float, float]:
    elevation = cusco1536(x, z)
    slope = slope_at(x, z)
    rock = max(smooth(0.26, 0.5, slope), smooth(13.0, 16.0, elevation))
    mottle = 0.85 + 0.3 * (0.5 + 0.5 * math.sin(x * 0.11 + 1.3) * math.sin(z * 0.09 + 0.4))

    city = 1.0 - smooth(22.0, 50.0, math.hypot(x - CUSCO_SITE[0], z - CUSCO_SITE[1]))
    camp = 1.0 - smooth(14.0, 34.0, math.hypot(x - CAMP[0], z - CAMP[1]))
    fields = math.exp(-(((x - 60.0) / 36.0) ** 2 + ((z - 210.0) / 26.0) ** 2))
    sacsay = 1.0 - smooth(18.0, 44.0, math.hypot(x - SACSAY[0], z - SACSAY[1]))
    gorge = 1.0 - smooth(4.0, 10.0, dist_to_polyline(x, z, RAVINE))
    quarry = 1.0 - smooth(6.0, 18.0, math.hypot(x - QUARRY[0], z - QUARRY[1]))

    grass = (1.0 - rock) * (0.55 + 0.55 * fields) * mottle
    dirt = (1.0 - rock) * 0.16 + 0.75 * city + 0.55 * camp + 0.25 * fields
    sand = (1.0 - rock) * 0.04 + 0.35 * gorge
    rock = rock + 0.8 * sacsay * rock + 0.55 * quarry * (1.0 - rock)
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
