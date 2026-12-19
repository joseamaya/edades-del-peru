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

import numpy as np

import terrain_lib
from reencode_heightmaps import reencode_file

SIZE = 256
# The composition is authored on a 192 m frame and sampled 4/3 larger on the 256 m transect.
SOURCE_SIZE = 192
SCALE = SIZE / SOURCE_SIZE
N = SIZE + 1
# 2 m paint on the transect (2.5 m in game): the gullies stay legible, at a quarter of Caral's 1 m grid size.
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
# The Recuay camp and the frontier post east of the huacas (m3_moche_recuay.ts, normalised x 0.82/0.74,
# z 0.72/0.66): the waves gather and the columns march there, so the relief leaves them as authored.
RECUAY_CAMP = (157.0, 138.0)
FRONTIER = (142.0, 127.0)
# Deepest gully the erosion may cut and highest fan it may build (metres, 192 m frame heights).
MAX_CUT = 2.2
MAX_FILL = 1.0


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


def coast(z: float) -> float:
    """x of the waterline (192 m frame): a gently curving shore round the fishing hamlet."""
    return 25.0 + 1.6 * math.sin(z * 0.045 + 0.3) + 0.8 * math.sin(z * 0.11 + 1.2)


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
    # Pacific shore in the west: a sand beach rising gently out of the surf to the irrigated valley, along a
    # curving waterline (it used to step from the shallows straight onto the valley floor).
    c = coast(z)
    shore = smoothstep(c - 9.0, c + 7.0, x)
    h = COAST + (VALLEY + 0.15 * noise(x, z) - COAST) * shore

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


def ground(x: float, z: float, relief: 'Relief') -> tuple[tuple[float, float, float, float], tuple[float, float, float, float]]:
    """(weights, variant) in the 192 m frame: grass, dirt, sand, rock weights, and the share of each drawn
    with the site's variant material (sites.ts `variants`: desert gravel, river cobbles, layered rock)."""
    c = coast(z)
    beach = 1.0 - smoothstep(c, c + 9.0, x)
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
    field_band = smoothstep(c, c + 9.0, x) * (1.0 - smoothstep(132.0, 150.0, x)) * (1.0 - dune)
    clay = math.exp(-(((x - 86.0) / 13.0) ** 2 + ((z - 125.0) / 12.0) ** 2)) * field_band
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

    # Relief-driven paint, as in Caral: Cerro Blanco and the foothills read their own shape. Bare rock on
    # steep faces and crests, sand and gravel down the gullies, scree at the foot of the slopes.
    tx, tz = x * SCALE, z * SCALE
    s, cv, fa, hills = relief.sample(tx, tz)
    steep = smoothstep(0.25, 0.7, s)
    crest = smoothstep(0.03, 0.25, cv)
    gully = smoothstep(0.03, 0.2, -cv) * smoothstep(1.8, 4.0, fa)
    open_ground = (1.0 - irrigated) * (1.0 - floodplain) * (1.0 - beach) * (1.0 - terrace)
    rough = hills * open_ground
    # Cerro Blanco is bare grey granite: the desert's sand and earth thin out over it, and sand stays only
    # down its gullies.
    sand *= 1.0 - 0.95 * rough
    dirt *= 1.0 - 0.9 * rough
    rock = rock * (1.0 - rough) + rough * (1.0 + 1.6 * steep + 1.2 * crest) * (1.0 - 0.8 * gully)
    sand += rough * 1.4 * gully
    dirt += rough * 0.06
    grass *= 1.0 - rough
    foot = smoothstep(0.08, 0.3, hills) * (1.0 - smoothstep(0.45, 0.8, hills)) * open_ground
    dirt += foot * 0.5
    rock += foot * 0.25 * steep
    # Dry washes on the desert east and south of the huacas, where the flow off the hills gathers.
    wash = smoothstep(4.0, 6.5, fa) * (1.0 - rough) * open_ground * desert
    sand += wash * 1.4
    rock += wash * 0.1
    # Desert pavement: a fractal mottle of gravel over the sand plain.
    pav = relief.mottle(tx, tz) * open_ground * (1.0 - rough) * desert
    dirt += pav * 0.7 * (1.0 - wash)
    sand *= 1.0 - 0.35 * pav * (1.0 - wash)
    # Cobble strand where the Moche meets its green banks.
    strand = (1.0 - smoothstep(RIVER_HALF_WIDTH + 0.3, RIVER_HALF_WIDTH + 2.2, d)) * smoothstep(
        RIVER_HALF_WIDTH - 1.2, RIVER_HALF_WIDTH, d
    ) * (1.0 - beach)
    sand += strand * 0.8
    # Under water the refraction shows the bed: keep it dark so the sea and the river read as water.
    under = 1.0 - smoothstep(WATER - 0.4, WATER + 0.1, relief.height(tx, tz))
    grass = grass * (1.0 - under) + under * 0.8
    sand *= 1.0 - under
    dirt = dirt * (1.0 - under) + under * 0.2
    rock *= 1.0 - under
    total = max(1e-6, grass + dirt + sand + rock)
    # Variants. Desert gravel (dry_ground_rocks) for the desert's earth, the hills and their scree; the
    # terraces and the fields keep plain earth. River cobbles (dry_river_pebbles) in the river bed, its strand,
    # the washes and the gullies. Layered rock (cliff_side) on Cerro Blanco and the foothills.
    dry = desert * (1.0 - terrace)
    v_dirt = min(1.0, 0.8 * dry + 0.7 * rough + 0.6 * foot)
    v_sand = min(1.0, wash * 0.8 + 0.95 * rough * gully + 1.2 * strand + bed * 0.8 * (1.0 - beach))
    v_rock = min(1.0, 0.9 * max(rough, hill * (1.0 - floodplain)) + 0.6 * east)
    weights = (grass / total, dirt / total, sand / total, rock / total)
    return weights, (0.0, v_dirt * (1.0 - under), v_sand * (1.0 - under), v_rock * (1.0 - under))


def protect_mask(x: float, z: float) -> tuple[float, float]:
    """(keep, hills) in the 192 m frame. ``keep`` is 0 where the mission needs the authored shape exactly (the
    huacas, base and hamlet terraces, the river with its banks and ford, the beach, the quebrada the Recuay
    columns walk down, their camp and the frontier post), 1 on open ground. ``hills`` is 1 on Cerro Blanco
    and the dry foothills, where real relief belongs."""
    d = river_distance(x, z)
    river = 1.0 - smoothstep(16.0, 24.0, d)
    shore = 1.0 - smoothstep(coast(z) + 12.0, coast(z) + 20.0, x)
    terraces = max(rect_mask(x, z, SITE, 14.0), rect_mask(x, z, BASE, 12.0), rect_mask(x, z, HAMLET, 8.0))
    route = math.exp(-(((x - 151.0) / 8.0) ** 2)) * smoothstep(80.0, 92.0, z) * (1.0 - smoothstep(134.0, 146.0, z))
    camp = max(
        1.0 - smoothstep(12.0, 20.0, math.hypot(x - RECUAY_CAMP[0], z - RECUAY_CAMP[1])),
        1.0 - smoothstep(8.0, 14.0, math.hypot(x - FRONTIER[0], z - FRONTIER[1])),
    )
    keep = (1.0 - river) * (1.0 - shore) * (1.0 - terraces) * (1.0 - route) * (1.0 - camp)
    return keep, keep * smoothstep(6.5, 9.5, height(x, z))


class Relief:
    """The authored base heights plus fractal relief and erosion on the hills, on the 256 m transect grid."""

    def __init__(self) -> None:
        coords = np.arange(N) * SIZE / (N - 1)
        src = coords / SCALE
        self.base_grid = np.array([[height(x, z) for x in src] for z in src])
        masks = np.array([[protect_mask(x, z) for x in src] for z in src])
        keep = masks[..., 0]
        hills = masks[..., 1]
        zz, xx = np.meshgrid(coords, coords, indexing='ij')

        # Cerro Blanco's granite and the foothills: warped ridged noise gives spurs and saddles.
        wx, wz = terrain_lib.warp(xx / 30.0, zz / 30.0, 0.55, 0.6, seed=7)
        crests = terrain_lib.ridged(wx, wz, 5, seed=3) - 0.42
        rough = terrain_lib.fbm(xx / 12.0, zz / 12.0, 4, seed=5)
        relief = hills * (6.0 * crests + 1.4 * rough)
        # Open desert keeps a gentle swell: flat but not a table.
        swell = keep * (1.0 - hills) * (
            0.25 * terrain_lib.fbm(xx / 22.0, zz / 22.0, 3, seed=11) + 0.04 * terrain_lib.fbm(xx / 4.0, zz / 4.0, 2, seed=13)
        )
        shaped = self.base_grid + relief + swell

        eroded = terrain_lib.hydraulic_erosion(shaped, 50000, seed=17, spawn=hills + 0.02, radius=2, max_steps=80)
        eroded = terrain_lib.thermal_erosion(eroded, 1.0, talus=1.1, iterations=12)
        change = np.clip(eroded - shaped, -MAX_CUT, MAX_FILL)
        cut = np.minimum(change, 0.0) * terrain_lib.smoothstep(7.0, 9.5, self.base_grid)
        fill = np.maximum(change, 0.0) * terrain_lib.smoothstep(5.0, 8.0, self.base_grid)
        self.grid = np.maximum(0.9, shaped + (cut + fill) * keep)

        self.cell = SIZE / (N - 1)
        self.slope = terrain_lib.slope(self.grid, self.cell)
        self.curv = terrain_lib.curvature(self.grid, self.cell, radius=2)
        self.flow = np.log1p(terrain_lib.flow_accumulation(self.grid))
        self.hills = hills
        self.keep = keep
        self.pavement = terrain_lib.smoothstep(-0.2, 0.5, terrain_lib.fbm(xx / 9.0, zz / 9.0, 4, seed=19))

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
        return self._bilinear(self.pavement, x, z)

    def protect(self, x: float, z: float) -> float:
        return self._bilinear(self.keep, x, z)


# Rocks: 0 outcrop (a layered slab on the crests and steep faces), 1 boulder, 2 stone (scree, gully beds).
ROCK_OUTCROP, ROCK_BOULDER, ROCK_STONE = 0, 1, 2
# Transect metres (the map stretches them to 320 m): (min, max) size per kind.
ROCK_SIZES = {ROCK_OUTCROP: (2.4, 5.0), ROCK_BOULDER: (0.9, 1.8), ROCK_STONE: (0.25, 0.6)}


def plan_rocks(relief: Relief) -> list[tuple[float, float, float, int, float]]:
    """(x, z, size, kind, yaw) in transect metres, from the eroded relief, only on open ground."""
    rng = np.random.default_rng(43)
    rocks: list[tuple[float, float, float, int, float]] = []
    step = 2.0

    def size(kind: int) -> float:
        lo, hi = ROCK_SIZES[kind]
        return float(lo + (hi - lo) * rng.random() ** 1.6)

    def add(x: float, z: float, kind: int) -> None:
        if not (1.0 < x < SIZE - 1.0 and 1.0 < z < SIZE - 1.0):
            return
        if relief.protect(x, z) < 0.9 or relief.height(x, z) < WATER + 0.6:
            return
        rocks.append((x, z, size(kind), kind, float(rng.random() * math.tau)))

    for gz in np.arange(step / 2, SIZE, step):
        for gx in np.arange(step / 2, SIZE, step):
            x = float(gx + (rng.random() - 0.5) * step)
            z = float(gz + (rng.random() - 0.5) * step)
            if relief.protect(x, z) < 0.9:
                continue
            s, cv, fa, hills = relief.sample(x, z)
            steep = smoothstep(0.25, 0.7, s)
            crest = smoothstep(0.03, 0.25, cv)
            gully = smoothstep(0.03, 0.2, -cv) * smoothstep(1.8, 4.0, fa)
            foot = smoothstep(0.08, 0.3, hills) * (1.0 - smoothstep(0.45, 0.8, hills))
            roll = rng.random()
            if roll < hills * (0.6 * crest + 0.45 * steep) * 0.07:
                add(x, z, ROCK_OUTCROP)
                for _ in range(int(rng.integers(1, 4))):
                    a = rng.random() * math.tau
                    r = 1.6 + rng.random() * 2.6
                    add(x + math.cos(a) * r, z + math.sin(a) * r, ROCK_BOULDER)
            elif roll < hills * (0.25 + steep) * 0.045 + foot * 0.015:
                add(x, z, ROCK_BOULDER)
            elif roll < foot * 0.3 + hills * gully * 0.4 + hills * steep * 0.08:
                for _ in range(int(rng.integers(2, 6))):
                    add(x + (rng.random() - 0.5) * step, z + (rng.random() - 0.5) * step, ROCK_STONE)
    return rocks


RELIEF = Relief()

ground_bytes = bytearray()
variant_bytes = bytearray()
# Texel centres, matching `sampleAuthoredGround`; 16 levels per channel (steps of 17), as Caral.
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


def _num(v: float) -> str:
    """Shortest 2-decimal literal that Prettier keeps (2.00 -> 2.0)."""
    t = f'{v:.2f}'
    return t[:-1] if t.endswith('0') else t


def waterline(row: np.ndarray) -> float:
    """Transect x where the shore first rises above the water, scanning a grid row from the west."""
    for i in range(1, len(row)):
        if row[i] >= WATER:
            a, b = row[i - 1], row[i]
            return (i - 1 + (WATER - a) / max(1e-6, b - a)) * RELIEF.cell
    return 0.0


river_lines = '\n'.join(f'  [{_num(x * SCALE)}, {_num(z * SCALE)}],' for x, z in RIVER_PATH)
coast_step = 2
coast_lines = '\n'.join(
    f'  {_num(waterline(RELIEF.grid[round(z / RELIEF.cell)]))},' for z in range(0, SIZE + 1, coast_step)
)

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
    '/** Waterline x (transect metres) sampled every MOCHE_COAST_STEP metres along z; west of it is sea. */\n'
    'export const MOCHE_COAST_STEP = ' + str(coast_step) + ';\n'
    'export const MOCHE_COAST_X: readonly number[] = [\n' + coast_lines + '\n];\n'
    '/** RGBA ground weights (grass, dirt, sand, rock) on a ' + str(GROUND_SIZE) + ' x ' + str(GROUND_SIZE) + ' grid. */\n'
    'export const MOCHE_GROUND_SIZE = ' + str(GROUND_SIZE) + ';\n'
    'export const MOCHE_GROUND = Uint8Array.from(\n'
    '  atob(\n'
    "    '" + ground_b64 + "',\n"
    '  ),\n'
    '  (c) => c.charCodeAt(0),\n'
    ');\n'
    '/** RGBA share of grass, dirt, sand and rock drawn with the site variant (sites.ts `variants`), same grid. */\n'
    'export const MOCHE_GROUND_VARIANT = Uint8Array.from(\n'
    '  atob(\n'
    "    '" + variant_b64 + "',\n"
    '  ),\n'
    '  (c) => c.charCodeAt(0),\n'
    ');\n'
    '/** Rocks from the relief, 6 bytes each (authoredTerrain.ts `decodeAuthoredRocks`). */\n'
    'export const MOCHE_ROCKS = Uint8Array.from(\n'
    '  atob(\n'
    "    '" + rocks_b64 + "',\n"
    '  ),\n'
    '  (c) => c.charCodeAt(0),\n'
    ');\n',
    encoding='utf-8',
)
print(f'wrote {OUT} ({len(b64)} base64 chars, {len(values)} samples)')

reencode_file(OUT)
