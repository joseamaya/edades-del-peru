#!/usr/bin/env python3
"""Generate the authored Chavín de Huántar heightfield (m2, 256 m transect stretched onto 320 m).

Chavín stands at about 3150 m where the Wacheqsa (Huachecsa) meets the Mosna, in the Callejón de Conchucos.
The terrace, the community, the rivers and the ford keep their authored shapes; the steep valley sides gain
real relief (spurs, gullies, scree) and the ground paint follows it: ichu grass on the slopes, bare rock on
the crests and steep faces, gravel at their foot and cobbles down the gullies and the river beds.
"""

from __future__ import annotations

import base64
import math
from pathlib import Path

import numpy as np

import terrain_lib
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
    # the Mosna, without cliffs at the site. The slopes are not stepped: no Formative agricultural terraces
    # (andenes) are documented at Chavín (docs/historia/campanas/chavin.md).
    north = smoothstep(22.0, 0.0, z) * (18.0 + 3.0 * math.sin(x * 0.09))
    west = smoothstep(32.0, 4.0, x) * (20.0 + 3.0 * math.sin(z * 0.11 + 0.7))
    east = smoothstep(166.0, 190.0, x) * (26.0 + 4.0 * math.sin(z * 0.1 + 1.4))
    south = smoothstep(148.0, 190.0, z) * (16.0 + 3.0 * math.sin(x * 0.12 + 0.2))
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
SCALE = SIZE / SOURCE_SIZE
# Deepest gully the erosion may cut and highest fan it may build (metres).
MAX_CUT = 2.5
MAX_FILL = 1.0
# Mission points in the 192 m frame (m2_chavin.ts map fractions x 192): the community, the opening, the two
# quarries, the canal to the Mosna and La Banda across it. The relief leaves them as authored.
BASE_AT = (63.4, 99.8)
QUARRY_LOCAL = (40.3, 105.6)
QUARRY_FINE = (57.6, 63.4)
LA_BANDA = (161.3, 88.3)
CANAL = [(46.1, 60.5), (61.4, 65.3), (78.7, 73.0), (91.6, 84.0), (107.5, 96.0), (126.7, 107.5), (145.9, 119.0)]


def segment_distance(x: float, z: float, line: list[tuple[float, float]]) -> float:
    best = 1e9
    for (ax, az), (bx, bz) in zip(line, line[1:]):
        vx, vz = bx - ax, bz - az
        t = max(0.0, min(1.0, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz)))
        best = min(best, math.hypot(x - (ax + vx * t), z - (az + vz * t)))
    return best


def terrace_masks(x: float, z: float) -> tuple[float, float]:
    terrace = smoothstep(40.0, 47.0, x) * (1.0 - smoothstep(137.0, 145.0, x))
    terrace *= smoothstep(48.0, 56.0, z) * (1.0 - smoothstep(132.0, 140.0, z))
    base = smoothstep(38.0, 45.0, x) * (1.0 - smoothstep(73.0, 80.0, x))
    base *= smoothstep(104.0, 111.0, z) * (1.0 - smoothstep(130.0, 137.0, z))
    return terrace, base


def ground_weights(x: float, z: float) -> tuple[tuple[float, float, float, float], dict[str, float]]:
    """Authored ground weights (grass, dirt, sand, rock) for the Chavín transect, and the masks the relief
    paint needs."""
    bank = (1.0 - smoothstep(4.0, 22.0, abs(z - huachecsa_z(x)))) * (1.0 - smoothstep(mosna_x(z), mosna_x(z) + 4.0, x))
    mosna = 1.0 - smoothstep(4.0, 14.0, abs(x - mosna_x(z)))
    bank = max(bank, mosna)
    ridge = max(
        smoothstep(156.0, 190.0, z),
        smoothstep(26.0, 4.0, x),
        smoothstep(168.0, 190.0, x),
        smoothstep(20.0, 0.0, z),
    )
    terrace, base = terrace_masks(x, z)
    flat = max(terrace, base)
    # Trampled earth: the ceremonial core around the temples and plazas, and the pilgrims' path from the Mosna
    # ford to the Plaza Circular (chavinCity.ts CHAVIN_CREWS.pilgrims), worn bare by people and llamas.
    core = 1.0 - smoothstep(26.0, 44.0, math.hypot((x - 102.0) / 1.15, z - 88.0))
    path = 1.0 - smoothstep(1.5, 4.0, segment_distance(x, z, [(146.0, 118.0), (138.0, 104.0), (128.0, 86.0), (117.0, 80.0), (108.0, 80.0)]))
    worn = max(core * 0.85, path * 0.9)
    valley = 1.0 - ridge * (1.0 - mosna)
    grass = max(0.04, valley * 0.9 * (1.0 - bank) * (1.0 - flat * 0.55) * (1.0 - worn))
    dirt = max(0.02, flat * 0.4 + valley * bank * 0.35 + worn * 1.2)
    sand = max(0.0, bank * 0.35 + flat * 0.08)
    rock = max(0.02, (ridge * 0.85 + (1.0 - valley) * 0.2) * (1.0 - mosna))
    return (grass, dirt, sand, rock), {'flat': flat, 'worn': worn, 'bank': bank}


def river_distance(x: float, z: float) -> float:
    """Distance to the nearer channel: the Wacheqsa (west of the Mosna) or the Mosna."""
    d = abs(x - mosna_x(z))
    if x < mosna_x(z) + 1.0:
        d = min(d, abs(z - huachecsa_z(x)))
    return d


def protect_mask(x: float, z: float) -> tuple[float, float]:
    """(keep, hills) in the 192 m frame. ``keep`` is 0 where the mission needs the authored shape (the terrace,
    the community, the rivers with their banks and the ford, the quarries, the canal and La Banda), 1 on open
    ground. ``hills`` is 1 on the valley sides, where real relief belongs."""
    terrace, base = terrace_masks(x, z)
    terraces = max(terrace, base)
    river = 1.0 - smoothstep(14.0, 22.0, river_distance(x, z))
    points = max(
        1.0 - smoothstep(10.0, 16.0, math.hypot(x - QUARRY_LOCAL[0], z - QUARRY_LOCAL[1])),
        1.0 - smoothstep(10.0, 16.0, math.hypot(x - QUARRY_FINE[0], z - QUARRY_FINE[1])),
        1.0 - smoothstep(10.0, 16.0, math.hypot(x - LA_BANDA[0], z - LA_BANDA[1])),
        1.0 - smoothstep(12.0, 20.0, math.hypot(x - BASE_AT[0], z - BASE_AT[1])),
    )
    canal = 1.0 - smoothstep(5.0, 10.0, segment_distance(x, z, CANAL))
    # The terrace's own feathered edge counts as authored ground too.
    near_terrace = max(terrace_masks(x - 6.0, z)[0], terrace_masks(x + 6.0, z)[0], terrace_masks(x, z - 6.0)[0], terrace_masks(x, z + 6.0)[0], terrace_masks(x, z)[1])
    keep = (1.0 - terraces) * (1.0 - near_terrace) * (1.0 - river) * (1.0 - points) * (1.0 - canal)
    return keep, keep * smoothstep(6.5, 10.0, height(x, z))


class Relief:
    """The authored base heights plus fractal relief and erosion on the valley sides, on the 256 m grid."""

    def __init__(self) -> None:
        coords = np.arange(N) * SIZE / (N - 1)
        src = coords / SCALE
        self.base_grid = np.array([[height(x, z) for x in src] for z in src])
        masks = np.array([[protect_mask(x, z) for x in src] for z in src])
        keep = masks[..., 0]
        hills = masks[..., 1]
        zz, xx = np.meshgrid(coords, coords, indexing='ij')

        # The Andean valley sides: warped ridged noise gives spurs, saddles and side quebradas.
        wx, wz = terrain_lib.warp(xx / 34.0, zz / 34.0, 0.6, 0.55, seed=29)
        crests = terrain_lib.ridged(wx, wz, 5, seed=31) - 0.42
        rough = terrain_lib.fbm(xx / 13.0, zz / 13.0, 4, seed=37)
        # The relief grows with the slope's height: gentle at its foot, rugged near the crest line.
        lift = 0.55 + 0.45 * terrain_lib.smoothstep(10.0, 22.0, self.base_grid)
        relief = hills * lift * (8.0 * crests + 1.8 * rough)
        # The valley floor keeps a gentle swell: flat but not a table.
        swell = keep * (1.0 - hills) * (
            0.22 * terrain_lib.fbm(xx / 20.0, zz / 20.0, 3, seed=41) + 0.04 * terrain_lib.fbm(xx / 4.0, zz / 4.0, 2, seed=43)
        )
        shaped = self.base_grid + relief + swell

        eroded = terrain_lib.hydraulic_erosion(shaped, 60000, seed=47, spawn=hills + 0.02, radius=2, max_steps=80)
        eroded = terrain_lib.thermal_erosion(eroded, 1.0, talus=1.2, iterations=12)
        change = np.clip(eroded - shaped, -MAX_CUT, MAX_FILL)
        cut = np.minimum(change, 0.0) * terrain_lib.smoothstep(7.0, 9.5, self.base_grid)
        fill = np.maximum(change, 0.0) * terrain_lib.smoothstep(5.5, 8.0, self.base_grid)
        self.grid = np.maximum(0.9, shaped + (cut + fill) * keep)

        self.cell = SIZE / (N - 1)
        self.slope = terrain_lib.slope(self.grid, self.cell)
        self.curv = terrain_lib.curvature(self.grid, self.cell, radius=2)
        self.flow = np.log1p(terrain_lib.flow_accumulation(self.grid))
        self.hills = hills
        self.keep = keep
        self.patches = terrain_lib.smoothstep(-0.25, 0.45, terrain_lib.fbm(xx / 8.0, zz / 8.0, 4, seed=53))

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
    with the site's variant material (sites.ts `variants`: puna grass, scree gravel, river cobbles, layered
    rock)."""
    (grass, dirt, sand, rock), m = ground_weights(x, z)
    flat, worn = m['flat'], m['worn']
    tx, tz = x * SCALE, z * SCALE
    s, cv, fa, hills = relief.sample(tx, tz)
    steep = smoothstep(0.3, 0.8, s)
    crest = smoothstep(0.03, 0.25, cv)
    gully = smoothstep(0.03, 0.2, -cv) * smoothstep(1.8, 4.0, fa)
    keep = relief.protect(tx, tz)
    rough = hills
    # The valley sides in the dry season: ichu and short grass on the gentle ground, bare rock on the crests
    # and steep faces, cobbles down the gullies. The authored ridge rock gives way to the relief's own.
    slope_grass = (1.0 - steep) * (1.0 - 0.7 * crest) * (0.75 + 0.5 * relief.mottle(tx, tz))
    grass = grass * (1.0 - rough) + rough * slope_grass * 1.2 * (1.0 - gully)
    rock = rock * (1.0 - rough) + rough * (0.08 + 1.8 * steep + 1.1 * crest) * (1.0 - 0.8 * gully)
    dirt = dirt * (1.0 - rough) + rough * (0.12 + 0.25 * steep * (1.0 - crest))
    sand = sand * (1.0 - rough) + rough * 1.3 * gully
    # Scree and gravel fans at the foot of the slopes, where the open valley floor meets them.
    foot = smoothstep(0.06, 0.3, hills) * (1.0 - smoothstep(0.45, 0.85, hills))
    dirt += foot * 0.45
    rock += foot * 0.2 * steep
    grass *= 1.0 - 0.4 * foot
    # Washes across the open valley floor where the flow off the slopes gathers.
    wash = smoothstep(4.2, 6.5, fa) * (1.0 - rough) * keep * (1.0 - flat)
    sand += wash * 1.1
    grass *= 1.0 - 0.6 * wash
    # Cobble strand along both rivers.
    d = river_distance(x, z)
    half = RIVER_HALF if abs(x - mosna_x(z)) <= d + 1e-6 else HUACHECSA_HALF
    strand = (1.0 - smoothstep(half + 0.4, half + 2.6, d)) * smoothstep(half - 1.2, half, d)
    sand += strand * 0.9
    grass *= 1.0 - 0.7 * strand
    # Under water the refraction shows the bed: keep it dark so the rivers read as water.
    under = 1.0 - smoothstep(WATER - 0.4, WATER + 0.1, relief.height(tx, tz))
    grass = grass * (1.0 - under) + under * 0.8
    sand *= 1.0 - under
    dirt = dirt * (1.0 - under) + under * 0.2
    rock *= 1.0 - under
    total = max(1e-6, grass + dirt + sand + rock)
    # Variants. Puna grass (aerial grass and rock) on the slopes; the valley floor keeps its meadow. Scree
    # gravel on the slopes' earth and at their foot; the terrace's worn earth stays plain. River cobbles in
    # the gullies, the washes and the river strands. Layered rock on the valley sides.
    v_grass = min(1.0, 0.95 * rough + 0.5 * foot)
    v_dirt = min(1.0, 0.9 * rough + 0.8 * foot) * (1.0 - worn)
    v_sand = min(1.0, 0.95 * rough * gully + 0.9 * wash + 1.2 * strand)
    v_rock = min(1.0, 0.95 * rough + 0.6 * foot)
    weights = (grass / total, dirt / total, sand / total, rock / total)
    return weights, (v_grass * (1.0 - under), v_dirt * (1.0 - under), v_sand * (1.0 - under), v_rock * (1.0 - under))


# Rocks: 0 outcrop (a layered slab on the crests and steep faces), 1 boulder, 2 stone (scree, gully beds).
ROCK_OUTCROP, ROCK_BOULDER, ROCK_STONE = 0, 1, 2
# Transect metres (the map stretches them to 320 m): (min, max) size per kind.
ROCK_SIZES = {ROCK_OUTCROP: (2.4, 5.5), ROCK_BOULDER: (0.9, 2.0), ROCK_STONE: (0.25, 0.6)}


def plan_rocks(relief: Relief) -> list[tuple[float, float, float, int, float]]:
    """(x, z, size, kind, yaw) in transect metres, from the eroded relief, only on open ground."""
    rng = np.random.default_rng(59)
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


# The authored river polyline is the Huachecsa from the west edge to the confluence, then the Mosna south
# of it (the polyline cannot branch: the Mosna's short reach north of the confluence is left out).
CONFLUENCE_Z = huachecsa_z(mosna_x(38.0))
RIVER_PATH = [(float(x), huachecsa_z(float(x))) for x in range(0, int(mosna_x(CONFLUENCE_Z)), 4)]
RIVER_PATH += [(mosna_x(float(z)), float(z)) for z in range(int(CONFLUENCE_Z), SOURCE_SIZE + 1, 4)]
river_lines = '\n'.join(f'  [{_num(x * SCALE)}, {_num(z * SCALE)}],' for x, z in RIVER_PATH)
# For the flowing water: the whole Mosna north to south, and the Wacheqsa joining it from the west.
MOSNA_PATH = [(mosna_x(float(z)), float(z)) for z in range(0, SOURCE_SIZE + 1, 4)]
WACHEQSA_PATH = [(float(x), huachecsa_z(float(x))) for x in range(0, int(mosna_x(CONFLUENCE_Z)) + 1, 4)]
WACHEQSA_PATH.append((mosna_x(CONFLUENCE_Z), CONFLUENCE_Z))
mosna_lines = '\n'.join(f'  [{_num(x * SCALE)}, {_num(z * SCALE)}],' for x, z in MOSNA_PATH)
wacheqsa_lines = '\n'.join(f'  [{_num(x * SCALE)}, {_num(z * SCALE)}],' for x, z in WACHEQSA_PATH)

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
    '/** The whole Mosna, north to south, for the flowing water (transect metres). */\n'
    'export const CHAVIN_MOSNA_PATH: Polyline = [\n' + mosna_lines + '\n];\n'
    '/** The Wacheqsa from the west edge to its confluence with the Mosna (transect metres). */\n'
    'export const CHAVIN_WACHEQSA_PATH: Polyline = [\n' + wacheqsa_lines + '\n];\n'
    '/** Half-width of the carved channels (metres). */\n'
    'export const CHAVIN_RIVER_HALF_WIDTH = ' + _num(RIVER_HALF * SCALE) + ';\n'
    '/** The shallow ford over the Mosna: z centre and half-width (metres); its cells are walkable water. */\n'
    'export const CHAVIN_FORDS: readonly { z: number; halfWidth: number }[] = [\n'
    + f'  {{ z: {_num(FORD_Z * SCALE)}, halfWidth: {_num(FORD_HALF_WIDTH * SCALE)} }},\n'
    + '];\n'
    '/** RGBA ground weights (grass, dirt, sand, rock) on a ' + str(GROUND_SIZE) + ' x ' + str(GROUND_SIZE) + ' grid. */\n'
    'export const CHAVIN_GROUND_SIZE = ' + str(GROUND_SIZE) + ';\n'
    'export const CHAVIN_GROUND = Uint8Array.from(\n'
    '  atob(\n'
    "    '" + ground_b64 + "',\n"
    '  ),\n'
    '  (c) => c.charCodeAt(0),\n'
    ');\n'
    '/** RGBA share of grass, dirt, sand and rock drawn with the site variant (sites.ts `variants`), same grid. */\n'
    'export const CHAVIN_GROUND_VARIANT = Uint8Array.from(\n'
    '  atob(\n'
    "    '" + variant_b64 + "',\n"
    '  ),\n'
    '  (c) => c.charCodeAt(0),\n'
    ');\n'
    '/** Rocks from the relief, 6 bytes each (authoredTerrain.ts `decodeAuthoredRocks`). */\n'
    'export const CHAVIN_ROCKS = Uint8Array.from(\n'
    '  atob(\n'
    "    '" + rocks_b64 + "',\n"
    '  ),\n'
    '  (c) => c.charCodeAt(0),\n'
    ');\n',
    encoding='utf-8',
)
print(f'wrote {OUT} ({len(b64)} base64 chars, {len(values)} samples)')

reencode_file(OUT)
