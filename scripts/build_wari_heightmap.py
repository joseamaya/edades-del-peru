#!/usr/bin/env python3
"""Generate the authored Wari highland heightfield (m4).

The field is authored on the 256 m transect the site composition was sampled on; the mission
samples it over its 320 m map (`WARI_MAP_SIZE` in `src/model/defs/wariSite.ts`), so the horizontal
read stretches by 1.25 while the heights stay as authored. The transect is a compressed reading of
the Ayacucho basin and Wari's territorial network, not a survey: the Conchopata sector in the
south-west, the capital in the middle, the provincial nodes east and north-east and the southern
route to Cerro Baúl in the south-east, with high puna rims, dry quebradas and terraced slopes.

The pads, the quebradas, the canal, the roads between the nodes and the puna quarries keep their authored
shapes; the puna rims gain real relief (spurs, gullies, scree) and the ground paint follows it, as in Caral.

Coordinates below are in the former 192 m source frame (world metres x 0.6), the frame the first
Wari field was authored in. Edit this script, never `src/model/defs/wariHeightmap.ts`.
"""

from __future__ import annotations

import base64
import math
from pathlib import Path

import numpy as np

import terrain_lib
from reencode_heightmaps import reencode_file

SIZE = 256
# The composition was authored for the former 192 m map; sample it on the 256 m transect.
SOURCE_SIZE = 192
N = SIZE + 1
GROUND_SIZE = 128
WATER = 2.2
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
    q = quebradas(x, z) * (1.0 - pad_m)
    h -= q
    # The quebradas are dry: their beds stay above the water plane (the one between the capital and
    # Conchopata used to dip under it and showed as a pond).
    if q > 0.0:
        h = max(h, min(h + q, WATER + 0.3))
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


SCALE = SIZE / SOURCE_SIZE
# Deepest gully the erosion may cut and highest fan it may build (metres).
MAX_CUT = 2.2
MAX_FILL = 0.9
# Mission points in the 192 m frame (wariChancaCity.ts / m4_wari.ts): the bonus node west of the capital,
# the puna quarries and their two deposits, and the canal at Conchopata. The relief leaves them as authored.
CITY = (107.5, 86.4)
CONCHOPATA_AT = (46.1, 134.4)
NODE_SOUTH_AT = (145.5, 120.4)
NODE_NORTH_AT = (147.5, 54.4)
BONUS_NODE = (67.5, 76.4)
BAUL_AT = (167.0, 161.3)
QUARRIES = [(166.1, 28.8), (161.3, 23.0), (170.9, 34.6)]
CANAL = [(23.0, 126.7), (30.7, 130.6), (38.4, 136.3), (46.1, 144.0), (53.8, 149.8), (63.4, 153.6)]
# Roads and walking routes between the nodes (straight reads of the mission's roads and objectives).
# The junction south of the plaza where the mission's roads meet (WARI_JUNCTION in m4_wari.ts).
JUNCTION_AT = (107.5, 100.4)
# The mission's roads (m4_wari.ts `roads`) plus the caravan and quarry runs: the provincial centres trade
# with each other along their own road, so the relief must leave that line walkable too.
ROUTES = [
    [CONCHOPATA_AT, (60.0, 118.0), CITY],
    [CONCHOPATA_AT, JUNCTION_AT, CITY],
    [JUNCTION_AT, NODE_SOUTH_AT],
    [JUNCTION_AT, NODE_NORTH_AT],
    [NODE_SOUTH_AT, NODE_NORTH_AT],
    [CITY, NODE_SOUTH_AT, BAUL_AT],
    [CITY, NODE_NORTH_AT, QUARRIES[0]],
    [CITY, BONUS_NODE],
]


def segment_distance(x: float, z: float, line: list[tuple[float, float]]) -> float:
    best = 1e9
    for (ax, az), (bx, bz) in zip(line, line[1:]):
        vx, vz = bx - ax, bz - az
        t = max(0.0, min(1.0, ((x - ax) * vx + (z - az) * vz) / max(1e-9, vx * vx + vz * vz)))
        best = min(best, math.hypot(x - (ax + vx * t), z - (az + vz * t)))
    return best


def protect_mask(x: float, z: float) -> tuple[float, float]:
    """(keep, hills) in the 192 m frame. ``keep`` is 0 where the mission needs the authored shape (the pads
    and their edges, the bonus node, the quarries, the canal and the routes between the nodes), 1 on open
    ground. ``hills`` is 1 on the puna rims, where real relief belongs."""
    pads = max(pad(x, z, (r[0] - 6.0, r[1] + 6.0, r[2] - 6.0, r[3] + 6.0, r[4]), edge=8.0) for r in PADS)
    points = max(
        1.0 - smoothstep(9.0, 15.0, math.hypot(x - BONUS_NODE[0], z - BONUS_NODE[1])),
        *[1.0 - smoothstep(9.0, 15.0, math.hypot(x - qx, z - qz)) for qx, qz in QUARRIES],
    )
    canal = 1.0 - smoothstep(5.0, 10.0, segment_distance(x, z, CANAL))
    route = max(1.0 - smoothstep(6.0, 12.0, segment_distance(x, z, line)) for line in ROUTES)
    keep = (1.0 - pads) * (1.0 - points) * (1.0 - canal) * (1.0 - route)
    return keep, keep * smoothstep(5.5, 8.5, height(x, z))


class Relief:
    """The authored base heights plus fractal relief and erosion on the puna rims, on the 256 m grid."""

    def __init__(self) -> None:
        coords = np.arange(N) * SIZE / (N - 1)
        src = coords / SCALE
        self.base_grid = np.array([[height(x, z) for x in src] for z in src])
        masks = np.array([[protect_mask(x, z) for x in src] for z in src])
        keep = masks[..., 0]
        hills = masks[..., 1]
        zz, xx = np.meshgrid(coords, coords, indexing='ij')

        # The puna rims: warped ridged noise gives spurs, saddles and side quebradas.
        wx, wz = terrain_lib.warp(xx / 32.0, zz / 32.0, 0.6, 0.55, seed=61)
        crests = terrain_lib.ridged(wx, wz, 5, seed=67) - 0.42
        rough = terrain_lib.fbm(xx / 12.0, zz / 12.0, 4, seed=71)
        relief = hills * (6.5 * crests + 1.5 * rough)
        # The basin floor keeps a gentle swell: flat but not a table.
        swell = keep * (1.0 - hills) * (
            0.22 * terrain_lib.fbm(xx / 20.0, zz / 20.0, 3, seed=73) + 0.04 * terrain_lib.fbm(xx / 4.0, zz / 4.0, 2, seed=79)
        )
        shaped = self.base_grid + relief + swell

        eroded = terrain_lib.hydraulic_erosion(shaped, 50000, seed=83, spawn=hills + 0.02, radius=2, max_steps=80)
        eroded = terrain_lib.thermal_erosion(eroded, 1.0, talus=1.1, iterations=12)
        change = np.clip(eroded - shaped, -MAX_CUT, MAX_FILL)
        cut = np.minimum(change, 0.0) * terrain_lib.smoothstep(6.0, 8.5, self.base_grid)
        fill = np.maximum(change, 0.0) * terrain_lib.smoothstep(4.5, 7.0, self.base_grid)
        self.grid = np.maximum(0.9, shaped + (cut + fill) * keep)

        self.cell = SIZE / (N - 1)
        self.slope = terrain_lib.slope(self.grid, self.cell)
        self.curv = terrain_lib.curvature(self.grid, self.cell, radius=2)
        self.flow = np.log1p(terrain_lib.flow_accumulation(self.grid))
        self.hills = hills
        self.keep = keep
        self.patches = terrain_lib.smoothstep(-0.25, 0.45, terrain_lib.fbm(xx / 8.0, zz / 8.0, 4, seed=89))

    def _bilinear(self, a: np.ndarray, x: float, z: float) -> float:
        fx = min(N - 1.001, max(0.0, x / self.cell))
        fz = min(N - 1.001, max(0.0, z / self.cell))
        ix, iz = int(fx), int(fz)
        tx, tz = fx - ix, fz - iz
        top = a[iz, ix] * (1 - tx) + a[iz, ix + 1] * tx
        bottom = a[iz + 1, ix] * (1 - tx) + a[iz + 1, ix + 1] * tx
        return float(top * (1 - tz) + bottom * tz)

    def height(self, x: float, z: float) -> float:
        return self._bilinear(self.grid, x, z)

    def sample(self, x: float, z: float) -> tuple[float, float, float, float]:
        return (
            self._bilinear(self.slope, x, z),
            self._bilinear(self.curv, x, z),
            self._bilinear(self.flow, x, z),
            self._bilinear(self.hills, x, z),
        )

    def mottle(self, x: float, z: float) -> float:
        return self._bilinear(self.patches, x, z)

    def protect(self, x: float, z: float) -> float:
        return self._bilinear(self.keep, x, z)


def ground(x: float, z: float, relief: Relief) -> tuple[tuple[float, float, float, float], tuple[float, float, float, float]]:
    """(weights, variant) in the 192 m frame: grass, dirt, sand, rock weights, and the share of each drawn
    with the site's variant material (sites.ts `variants`: puna grass, desert gravel, river cobbles, layered
    rock)."""
    grass, dirt, sand, rock = ground_weights(x, z)
    urban = max(pad(x, z, r) for r in PADS)
    tx, tz = x * SCALE, z * SCALE
    s, cv, fa, hills = relief.sample(tx, tz)
    steep = smoothstep(0.3, 0.8, s)
    crest = smoothstep(0.03, 0.25, cv)
    gully = smoothstep(0.03, 0.2, -cv) * smoothstep(1.8, 4.0, fa)
    keep = relief.protect(tx, tz)
    rough = hills
    # The puna in the dry season: ichu on the gentle ground, bare rock on the crests and steep faces, gravel
    # and cobbles down the gullies. The authored rim rock gives way to the relief's own.
    slope_grass = (1.0 - steep) * (1.0 - 0.7 * crest) * (0.7 + 0.5 * relief.mottle(tx, tz))
    grass = grass * (1.0 - rough) + rough * slope_grass * 1.1 * (1.0 - gully)
    rock = rock * (1.0 - rough) + rough * (0.08 + 1.8 * steep + 1.1 * crest) * (1.0 - 0.8 * gully)
    dirt = dirt * (1.0 - rough) + rough * (0.15 + 0.3 * steep * (1.0 - crest))
    sand = sand * (1.0 - rough) + rough * 1.2 * gully
    # Scree and gravel fans at the foot of the rims.
    foot = smoothstep(0.06, 0.3, hills) * (1.0 - smoothstep(0.45, 0.85, hills))
    dirt += foot * 0.45
    rock += foot * 0.2 * steep
    grass *= 1.0 - 0.4 * foot
    # Dry washes across the open basin where the flow off the rims gathers.
    wash = smoothstep(4.2, 6.5, fa) * (1.0 - rough) * keep * (1.0 - urban)
    sand += wash * 1.0
    grass *= 1.0 - 0.6 * wash
    total = max(1e-6, grass + dirt + sand + rock)
    # Variants. Puna grass on the rims; the basin keeps its ichu and scrub. Desert gravel on the open basin's
    # dry earth, the rims and their foot; the pads' worn earth and the fields stay plain. River cobbles in the
    # quebradas' beds, the gullies and the washes. Layered rock on the rims.
    quebrada = quebradas(x, z) * (1.0 - urban)
    v_grass = min(1.0, 0.95 * rough + 0.5 * foot)
    v_dirt = min(1.0, 0.5 * keep * (1.0 - urban) + 0.9 * rough + 0.8 * foot)
    v_sand = min(1.0, 0.95 * rough * gully + 0.9 * wash + 0.8 * quebrada)
    v_rock = min(1.0, 0.95 * rough + 0.6 * foot)
    weights = (grass / total, dirt / total, sand / total, rock / total)
    return weights, (v_grass, v_dirt, v_sand, v_rock)


# Rocks: 0 outcrop (a layered slab on the crests and steep faces), 1 boulder, 2 stone (scree, gully beds).
ROCK_OUTCROP, ROCK_BOULDER, ROCK_STONE = 0, 1, 2
# Transect metres (the map stretches them to 320 m): (min, max) size per kind.
ROCK_SIZES = {ROCK_OUTCROP: (2.2, 5.0), ROCK_BOULDER: (0.9, 1.8), ROCK_STONE: (0.25, 0.6)}


def plan_rocks(relief: Relief) -> list[tuple[float, float, float, int, float]]:
    """(x, z, size, kind, yaw) in transect metres, from the eroded relief, only on open ground."""
    rng = np.random.default_rng(97)
    rocks: list[tuple[float, float, float, int, float]] = []
    step = 2.0

    def size(kind: int) -> float:
        lo, hi = ROCK_SIZES[kind]
        return float(lo + (hi - lo) * rng.random() ** 1.6)

    def add(x: float, z: float, kind: int) -> None:
        if not (1.0 < x < SIZE - 1.0 and 1.0 < z < SIZE - 1.0):
            return
        if relief.protect(x, z) < 0.9:
            return
        rocks.append((x, z, size(kind), kind, float(rng.random() * math.tau)))

    for gz in np.arange(step / 2, SIZE, step):
        for gx in np.arange(step / 2, SIZE, step):
            x = float(gx + (rng.random() - 0.5) * step)
            z = float(gz + (rng.random() - 0.5) * step)
            if relief.protect(x, z) < 0.9:
                continue
            s, cv, fa, hills = relief.sample(x, z)
            steep = smoothstep(0.3, 0.8, s)
            crest = smoothstep(0.03, 0.25, cv)
            gully = smoothstep(0.03, 0.2, -cv) * smoothstep(1.8, 4.0, fa)
            foot = smoothstep(0.06, 0.3, hills) * (1.0 - smoothstep(0.45, 0.85, hills))
            roll = rng.random()
            if roll < hills * (0.6 * crest + 0.5 * steep) * 0.06:
                add(x, z, ROCK_OUTCROP)
                for _ in range(int(rng.integers(1, 4))):
                    a = rng.random() * math.tau
                    r = 1.6 + rng.random() * 2.6
                    add(x + math.cos(a) * r, z + math.sin(a) * r, ROCK_BOULDER)
            elif roll < hills * (0.2 + steep) * 0.04 + foot * 0.015:
                add(x, z, ROCK_BOULDER)
            elif roll < foot * 0.25 + hills * gully * 0.35 + hills * steep * 0.06:
                for _ in range(int(rng.integers(2, 6))):
                    add(x + (rng.random() - 0.5) * step, z + (rng.random() - 0.5) * step, ROCK_STONE)
    return rocks


RELIEF = Relief()

ground_bytes = bytearray()
variant_bytes = bytearray()
# Texel centres at 2 m, matching `sampleAuthoredGround`; 16 levels per channel (steps of 17), as Caral.
for iz in range(GROUND_SIZE):
    z = (iz + 0.5) * SIZE / GROUND_SIZE
    for ix in range(GROUND_SIZE):
        x = (ix + 0.5) * SIZE / GROUND_SIZE
        weights, variant = ground(x / SCALE, z / SCALE, RELIEF)
        levels = [max(0, min(255, round(w * 15) * 17)) for w in weights]
        # The dominant channel takes the rounding remainder, so every texel's weights still sum to 255.
        top = max(range(4), key=lambda i: weights[i])
        levels[top] = max(0, min(255, levels[top] + 255 - sum(levels)))
        ground_bytes.extend(levels)
        for v in variant:
            variant_bytes.append(max(0, min(255, round(v * 15) * 17)))
ground_b64 = base64.b64encode(ground_bytes).decode('ascii')
variant_b64 = base64.b64encode(variant_bytes).decode('ascii')

ROCKS = plan_rocks(RELIEF)
rock_bytes = bytearray()
for rx, rz, rsize, rkind, ryaw in ROCKS:
    # 6 bytes a rock: x and z as 16-bit fractions of the map, size in 2.5 cm steps, kind and yaw (64 steps).
    rock_bytes.extend(min(65535, round(rx / SIZE * 65535)).to_bytes(2, 'little'))
    rock_bytes.extend(min(65535, round(rz / SIZE * 65535)).to_bytes(2, 'little'))
    rock_bytes.append(max(1, min(255, round(rsize * 40))))
    rock_bytes.append((rkind << 6) | (round(ryaw / math.tau * 64) & 63))
rocks_b64 = base64.b64encode(rock_bytes).decode('ascii')
print('rocks:', {k: sum(1 for r in ROCKS if r[3] == k) for k in (ROCK_OUTCROP, ROCK_BOULDER, ROCK_STONE)})

values = [round(float(v) * 1000.0) for v in RELIEF.grid.ravel()]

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
    '/** RGBA ground weights (grass, dirt, sand, rock) on a ' + str(GROUND_SIZE) + ' x ' + str(GROUND_SIZE) + ' grid. */\n'
    'export const WARI_GROUND_SIZE = ' + str(GROUND_SIZE) + ';\n'
    'export const WARI_GROUND = Uint8Array.from(\n'
    '  atob(\n'
    "    '" + ground_b64 + "',\n"
    '  ),\n'
    '  (c) => c.charCodeAt(0),\n'
    ');\n'
    '/** RGBA share of grass, dirt, sand and rock drawn with the site variant (sites.ts `variants`), same grid. */\n'
    'export const WARI_GROUND_VARIANT = Uint8Array.from(\n'
    '  atob(\n'
    "    '" + variant_b64 + "',\n"
    '  ),\n'
    '  (c) => c.charCodeAt(0),\n'
    ');\n'
    '/** Rocks from the relief, 6 bytes each (authoredTerrain.ts `decodeAuthoredRocks`). */\n'
    'export const WARI_ROCKS = Uint8Array.from(\n'
    '  atob(\n'
    "    '" + rocks_b64 + "',\n"
    '  ),\n'
    '  (c) => c.charCodeAt(0),\n'
    ');\n',
    encoding='utf-8',
)

print(f'wrote {OUT} ({len(b64)} base64 chars, {len(values)} samples)')
reencode_file(OUT)
