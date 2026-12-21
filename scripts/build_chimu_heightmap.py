#!/usr/bin/env python3
"""Generate the authored Chimú / Chan Chan heightfield (m6, 256 m map).

The map reads west to east as the lower Moche valley's north bank: the Pacific shore with its beach, the
wachaques (sunken gardens dug to the water table behind the beach), the desert plain crossed by the canal
of Chan Chan and its irrigated plots, the Inca camp terrace, the ciudadela terrace, and the dry foothills
that close the valley on the east. Low dunes run along the north and south edges.
"""

from __future__ import annotations

import base64
import math
from pathlib import Path

import numpy as np

import terrain_lib
from reencode_heightmaps import reencode_file

SIZE = 256
# The composition was authored for the former 192 m map; sample it 4/3 larger on the 256 m transect.
SOURCE_SIZE = 192
SCALE = SIZE / SOURCE_SIZE
N = SIZE + 1
# 2 m paint, as Moche: the gullies stay legible on the foothills.
GROUND_SIZE = 128
SITE_Y = 5.0
COAST = 1.0
VALLEY = 3.0
# The map's sea level (Terrain.waterLevel on the coast maps).
WATER = 2.2
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'src/model/defs/chimuHeightmap.ts'

# Terraces (x0, x1, z0, z1) in the 192 m frame, the flat cores the mission was laid on (feathered).
BASE = (56.0, 84.0, 112.0, 134.0)
SITE = (134.0, 158.0, 54.0, 78.0)
APPROACH = (92.0, 130.0, 74.0, 98.0)
# Mission points in the 192 m frame (world metres x 0.75): Paramonga, the canal intake, the Inca centre, the
# Chimú counter-column's start, the ciudadela's north doorway and the Chimú centre.
PARAMONGA = (112.5, 150.0)
INTAKE = (111.9, 92.8)
TAMBO = (117.0, 81.0)
COUNTER = (147.0, 85.5)
DOORWAY = (142.8, 51.0)
CITY = (156.3, 65.0)
CAMP = (67.2, 119.0)
# The canal of Chan Chan: its line at z = 96 from x = 84 to 154 (the mission canal sits on it).
CANAL_Z = 96.0
CANAL_X = (84.0, 154.0)
# Deepest gully the erosion may cut and highest fan it may build (metres).
MAX_CUT = 2.0
MAX_FILL = 0.9


def smoothstep(a: float, b: float, x: float) -> float:
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3.0 - 2.0 * t)


def rect_mask(x: float, z: float, r: tuple[float, float, float, float], feather: float) -> float:
    x0, x1, z0, z1 = r
    return smoothstep(x0 - feather, x0, x) * (1.0 - smoothstep(x1, x1 + feather, x)) * smoothstep(
        z0 - feather, z0, z
    ) * (1.0 - smoothstep(z1, z1 + feather, z))


def disc(x: float, z: float, p: tuple[float, float], r0: float, r1: float) -> float:
    return 1.0 - smoothstep(r0, r1, math.hypot(x - p[0], z - p[1]))


def segment(x: float, z: float, a: tuple[float, float], b: tuple[float, float]) -> float:
    vx, vz = b[0] - a[0], b[1] - a[1]
    t = max(0.0, min(1.0, ((x - a[0]) * vx + (z - a[1]) * vz) / (vx * vx + vz * vz)))
    return math.hypot(x - (a[0] + vx * t), z - (a[1] + vz * t))


def noise(x: float, z: float) -> float:
    return (
        math.sin(x * 0.18 + z * 0.12) * 0.2
        + math.sin(x * 0.057 - z * 0.16 + 1.2) * 0.13
        + math.sin(x * 0.33 + z * 0.27 + 0.5) * 0.06
    )


def coast(z: float) -> float:
    """x of the waterline (192 m frame): a gently curving shore, a little bay off the wachaques."""
    return 17.0 + 1.8 * math.sin(z * 0.04 + 0.6) + 0.9 * math.sin(z * 0.12 + 2.0)


def canal_band(x: float, z: float, width: float) -> float:
    along = smoothstep(CANAL_X[0] - 30.0, CANAL_X[0], x) * (1.0 - smoothstep(CANAL_X[1], CANAL_X[1] + 6.0, x))
    return math.exp(-(((z - CANAL_Z) / width) ** 2)) * along


def height(x: float, z: float) -> float:
    c = coast(z)
    # A sand beach rising out of the surf to the desert plain.
    shore = smoothstep(c - 7.0, c + 8.0, x)
    h = COAST + (VALLEY + 0.15 * noise(x, z) - COAST) * shore

    flat = max(rect_mask(x, z, BASE, 8.0), rect_mask(x, z, SITE, 8.0), rect_mask(x, z, APPROACH, 8.0))
    h = h * (1.0 - flat) + SITE_Y * flat

    # The dry foothills east of the ciudadela and the low dunes along the north and south edges.
    east = smoothstep(158.0, 186.0, x) * (8.0 + 2.4 * math.sin(z * 0.1 + 0.9))
    north = smoothstep(16.0, 0.0, z) * (2.5 + 1.2 * math.sin(x * 0.11))
    south = smoothstep(158.0, 188.0, z) * (4.0 + 1.8 * math.sin(x * 0.12 + 0.5))
    h += east + north + south

    # The canal corridor stays low and readable without becoming a wall.
    h -= 0.5 * math.exp(-((z - CANAL_Z) / 3.0) ** 2) * smoothstep(84.0, 100.0, x) * (1.0 - smoothstep(136.0, 154.0, x))
    return max(0.9, h)


def wachaque(x: float, z: float) -> float:
    """The sunken gardens behind the beach (paint only): a strip of plots between the beach and the plain."""
    c = coast(z)
    return smoothstep(c + 6.0, c + 9.0, x) * (1.0 - smoothstep(c + 24.0, c + 30.0, x)) * smoothstep(36.0, 46.0, z) * (
        1.0 - smoothstep(104.0, 114.0, z)
    )


def plots(x: float, z: float, w: float, d: float, ox: float, oz: float) -> float:
    fx, fz = (x + ox) / w, (z + oz) / d
    ux, uz = fx - math.floor(fx), fz - math.floor(fz)
    if min(ux, 1.0 - ux, uz, 1.0 - uz) < 0.14:
        return 0.0
    plot = (math.floor(fx) * 7 + math.floor(fz) * 13) % 5
    return 0.0 if plot == 0 else (0.35 if plot == 1 else 1.0)


def ground(x: float, z: float, relief: 'Relief') -> tuple[tuple[float, float, float, float], tuple[float, float, float, float]]:
    """(weights, variant) in the 192 m frame: grass, dirt, sand, rock weights, and the share of each drawn
    with the site's variant material (sites.ts `variants`: desert gravel, river cobbles, layered rock)."""
    c = coast(z)
    beach = 1.0 - smoothstep(c + 1.0, c + 8.0, x)
    terrace = max(rect_mask(x, z, BASE, 8.0), rect_mask(x, z, SITE, 8.0), rect_mask(x, z, APPROACH, 8.0))
    east = smoothstep(158.0, 186.0, x)
    dune = max(smoothstep(16.0, 0.0, z), smoothstep(158.0, 192.0, z))
    # The canal waters a band of plots on both banks; the wachaques are green squares behind the beach.
    canal = canal_band(x, z, 11.0) * (1.0 - terrace * 0.8)
    wach = wachaque(x, z)
    irrigated = max(canal * plots(x, z, 8.0, 6.0, 1.3, 0.7), wach * plots(x, z, 6.0, 9.0, 0.4, 2.1)) * (1.0 - dune)
    watered = max(canal, wach) * (1.0 - dune)
    desert = (1.0 - beach) * (1.0 - watered)
    mottle = 0.85 + 0.3 * (0.5 + 0.5 * math.sin(x * 0.11 + 0.8) * math.sin(z * 0.09 + 0.4))

    sand = max(0.03, beach * 1.1 + dune * 0.9 + desert * (1.0 - terrace) * 0.6 * mottle)
    dirt = max(0.04, terrace * 0.9 + watered * (1.0 - irrigated) * 0.8 + desert * 0.25 * (1.0 - irrigated))
    rock = max(0.02, east * 0.6 * (1.0 - dune))
    # The plots read green from the camera: the crop outweighs the earth between the rows.
    grass = max(0.02, irrigated * 2.2 * mottle)

    # Relief-driven paint on the foothills, as Moche's Cerro Blanco: bare rock on steep faces and crests,
    # sand down the gullies, scree at the foot.
    tx, tz = x * SCALE, z * SCALE
    s, cv, fa, hills = relief.sample(tx, tz)
    steep = smoothstep(0.25, 0.7, s)
    crest = smoothstep(0.03, 0.25, cv)
    gully = smoothstep(0.03, 0.2, -cv) * smoothstep(1.8, 4.0, fa)
    open_ground = (1.0 - watered) * (1.0 - beach) * (1.0 - terrace)
    rough = hills * open_ground
    sand *= 1.0 - 0.9 * rough
    dirt *= 1.0 - 0.85 * rough
    rock = rock * (1.0 - rough) + rough * (1.0 + 1.6 * steep + 1.2 * crest) * (1.0 - 0.8 * gully)
    sand += rough * 1.3 * gully
    grass *= 1.0 - rough
    foot = smoothstep(0.08, 0.3, hills) * (1.0 - smoothstep(0.45, 0.8, hills)) * open_ground
    dirt += foot * 0.5
    rock += foot * 0.25 * steep
    # Dry washes where the flow off the foothills gathers on the plain.
    wash = smoothstep(4.0, 6.5, fa) * (1.0 - rough) * open_ground * desert
    sand += wash * 1.3
    # Desert pavement: a fractal mottle of gravel over the sand plain; the dunes keep clean sand.
    pav = relief.mottle(tx, tz) * open_ground * (1.0 - rough) * desert * (1.0 - dune)
    dirt += pav * 0.7 * (1.0 - wash)
    sand *= 1.0 - 0.35 * pav * (1.0 - wash)
    # Under water the refraction shows the bed: keep it dark so the sea reads as water.
    under = 1.0 - smoothstep(WATER - 0.4, WATER + 0.1, relief.height(tx, tz))
    grass = grass * (1.0 - under) + under * 0.8
    sand *= 1.0 - under
    dirt = dirt * (1.0 - under) + under * 0.2
    rock *= 1.0 - under
    total = max(1e-6, grass + dirt + sand + rock)
    # Variants: desert gravel on the plain, the foothills and their scree (the terraces and the plots keep
    # plain earth); river cobbles in the washes, the gullies and the canal's banks; layered rock on the hills.
    dry = desert * (1.0 - terrace)
    v_dirt = min(1.0, 0.8 * dry + 0.7 * rough + 0.6 * foot)
    v_sand = min(1.0, wash * 0.8 + 0.95 * rough * gully + 0.5 * canal_band(x, z, 3.0))
    v_rock = min(1.0, 0.9 * rough + 0.6 * east)
    weights = (grass / total, dirt / total, sand / total, rock / total)
    return weights, (0.0, v_dirt * (1.0 - under), v_sand * (1.0 - under), v_rock * (1.0 - under))


def protect_mask(x: float, z: float) -> tuple[float, float]:
    """(keep, hills) in the 192 m frame. ``keep`` is 0 where the mission needs the authored shape (the
    terraces, the canal, the beach, Paramonga, the intake, the Inca centre, the Chimú column's march and
    the routes between them), 1 on open ground. ``hills`` is 1 on the eastern foothills."""
    shore = 1.0 - smoothstep(coast(z) + 10.0, coast(z) + 18.0, x)
    terraces = max(rect_mask(x, z, BASE, 14.0), rect_mask(x, z, SITE, 14.0), rect_mask(x, z, APPROACH, 12.0))
    canal = canal_band(x, z, 10.0)
    points = max(
        disc(x, z, PARAMONGA, 12.0, 20.0),
        disc(x, z, INTAKE, 8.0, 14.0),
        disc(x, z, TAMBO, 10.0, 16.0),
        disc(x, z, COUNTER, 10.0, 16.0),
        disc(x, z, DOORWAY, 8.0, 14.0),
        disc(x, z, CITY, 14.0, 22.0),
        disc(x, z, CAMP, 16.0, 24.0),
    )
    route = 1.0 - smoothstep(
        8.0,
        14.0,
        min(segment(x, z, CAMP, PARAMONGA), segment(x, z, PARAMONGA, INTAKE), segment(x, z, COUNTER, INTAKE)),
    )
    keep = (1.0 - shore) * (1.0 - terraces) * (1.0 - canal) * (1.0 - points) * (1.0 - route)
    hills = keep * smoothstep(6.5, 9.5, height(x, z)) * smoothstep(150.0, 166.0, x)
    return keep, hills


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

        # The foothills' granite: warped ridged noise gives spurs and saddles.
        wx, wz = terrain_lib.warp(xx / 30.0, zz / 30.0, 0.55, 0.6, seed=211)
        crests = terrain_lib.ridged(wx, wz, 5, seed=223) - 0.42
        rough = terrain_lib.fbm(xx / 12.0, zz / 12.0, 4, seed=227)
        relief = hills * (6.5 * crests + 1.4 * rough)
        # Open desert keeps a gentle swell; the dunes along the edges get wind-drawn crests across the
        # prevailing south wind (ridges run east-west), never on the mission's ground.
        swell = keep * (1.0 - hills) * (
            0.25 * terrain_lib.fbm(xx / 22.0, zz / 22.0, 3, seed=229) + 0.04 * terrain_lib.fbm(xx / 4.0, zz / 4.0, 2, seed=233)
        )
        src_z = zz / SCALE
        dunes = np.maximum(
            terrain_lib.smoothstep(16.0, 2.0, src_z), terrain_lib.smoothstep(156.0, 176.0, src_z)
        ) * keep * (1.0 - hills)
        dwx, dwz = terrain_lib.warp(xx / 18.0, zz / 18.0, 0.8, 0.5, seed=239)
        ripple = np.abs(np.sin(dwz * 2.4 + 0.6 * dwx)) - 0.5
        swell = swell + dunes * (1.1 * ripple + 0.6 * terrain_lib.fbm(xx / 14.0, zz / 14.0, 3, seed=241))
        shaped = self.base_grid + relief + swell

        eroded = terrain_lib.hydraulic_erosion(shaped, 50000, seed=251, spawn=hills + 0.02, radius=2, max_steps=80)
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
        self.pavement = terrain_lib.smoothstep(-0.2, 0.5, terrain_lib.fbm(xx / 9.0, zz / 9.0, 4, seed=257))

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
    rng = np.random.default_rng(263)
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

OUT.write_text(
    '// Generated by scripts/build_chimu_heightmap.py. Do not edit by hand.\n'
    'export const CHIMU_HEIGHTMAP_SIZE = ' + str(N) + ';\n'
    'export const CHIMU_HEIGHTMAP_WORLD_SIZE = ' + str(SIZE) + ';\n'
    'export const CHIMU_HEIGHTMAP_SCALE = 0.001;\n'
    'const B64 =\n  \'' + b64 + '\';\n'
    'function decode(): Float32Array {\n'
    '  const bin = atob(B64);\n'
    '  const out = new Float32Array(' + str(len(values)) + ');\n'
    '  for (let i = 0; i < out.length; i++) {\n'
    '    out[i] = (bin.charCodeAt(i * 2) | (bin.charCodeAt(i * 2 + 1) << 8)) * CHIMU_HEIGHTMAP_SCALE;\n'
    '  }\n'
    '  return out;\n'
    '}\n'
    'export const CHIMU_HEIGHTMAP = decode();\n'
    '/** RGBA ground weights (grass, dirt, sand, rock) on a ' + str(GROUND_SIZE) + ' x ' + str(GROUND_SIZE) + ' grid. */\n'
    'export const CHIMU_GROUND_SIZE = ' + str(GROUND_SIZE) + ';\n'
    'export const CHIMU_GROUND = Uint8Array.from(\n'
    '  atob(\n'
    "    '" + ground_b64 + "',\n"
    '  ),\n'
    '  (c) => c.charCodeAt(0),\n'
    ');\n'
    '/** RGBA share of grass, dirt, sand and rock drawn with the site variant (sites.ts `variants`), same grid. */\n'
    'export const CHIMU_GROUND_VARIANT = Uint8Array.from(\n'
    '  atob(\n'
    "    '" + variant_b64 + "',\n"
    '  ),\n'
    '  (c) => c.charCodeAt(0),\n'
    ');\n'
    '/** Rocks from the relief, 6 bytes each (authoredTerrain.ts `decodeAuthoredRocks`). */\n'
    'export const CHIMU_ROCKS = Uint8Array.from(\n'
    '  atob(\n'
    "    '" + rocks_b64 + "',\n"
    '  ),\n'
    '  (c) => c.charCodeAt(0),\n'
    ');\n',
    encoding='utf-8',
)
print(f'wrote {OUT} ({len(b64)} base64 chars, {len(values)} samples)')

reencode_file(OUT)
