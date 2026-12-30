#!/usr/bin/env python3
"""Generate the authored Guerra del Norte heightfield (m6, native 400 m map).

South to north the map crosses four valleys of the north coast, each with its river, its fields and the
desert that parts it from the next: Paramonga (Parmunca), Huarmey (Huallmi), the Santa, and the valley of
Chimu with Chan Chan at the back. The Pacific closes it on the west and the dry foothills on the east.
The order of the valleys is Garcilaso's (Comentarios reales, VI, 32-33); their distances are compressed.
World metres throughout: x east, z south.
"""

from __future__ import annotations

import base64
import math
from pathlib import Path

import numpy as np

import terrain_lib
from reencode_heightmaps import reencode_file

SIZE = 400
N = 321
CELL = SIZE / (N - 1)
# 2 m paint, so the plots' borders stay legible.
GROUND_SIZE = 200
WATER = 2.2
SEABED = 1.0
VALLEY_Y = 3.4
DESERT_Y = 4.6
CITY_Y = 5.0
CAMP_Y = 4.6
RIVER_BED = 1.05
# A ford's bed lies under the waterline and above `waterLevel - 0.75`, which is what `Game.isFordAt` reads.
FORD_BED = 2.15
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'src/model/defs/chimuHeightmap.ts'

# name -> (z at x = 130, meander phase, carved half-width, half-depth of the green valley)
RIVERS = {
    'paramonga': (338.0, 0.4, 4.0, 17.0),
    'huarmey': (278.0, 2.1, 3.4, 15.0),
    'santa': (176.0, 3.7, 6.0, 19.0),
    'chimu': (106.0, 5.2, 4.0, 15.0),
}
# Water and flow share one half-width (the site's `river`).
RIVER_HALF_WIDTH = 5.0
# Fords: x and half-length along the river. The road's, and one upstream where a flank can be turned.
FORDS = (130.0, 214.0)
FORD_HALF = 9.0
# The camp, the ground each act is fought on, and Chan Chan's terrace.
CAMP = (120.0, 365.0, 28.0)
CITY = (70.0, 238.0, 10.0, 62.0)
HILL = (172.0, 307.0)
GROUNDS = ((134.0, 314.0, 18.0), (134.0, 258.0, 20.0), (134.0, 197.0, 18.0), (138.0, 84.0, 22.0), (138.0, 124.0, 14.0))
# The fields of Chimu: watered from the old acequia, and the dry land the new one opens (x0, x1, z0, z1).
FIELDS = (74.0, 150.0, 68.0, 95.0)
NEW_FIELDS = (164.0, 208.0, 74.0, 94.0)
MAX_CUT = 2.2
MAX_FILL = 0.9

ss = terrain_lib.smoothstep


def rect(x, z, r, f):
    x0, x1, z0, z1 = r
    return ss(x0 - f, x0, x) * (1 - ss(x1, x1 + f, x)) * ss(z0 - f, z0, z) * (1 - ss(z1, z1 + f, z))


def disc(x, z, cx, cz, r0, r1):
    return 1 - ss(r0, r1, np.hypot(x - cx, z - cz))


def coast(z):
    """x of the waterline: a gently curving shore with a bay off each river mouth."""
    return 33.0 + 3.0 * np.sin(z * 0.022 + 0.6) + 1.6 * np.sin(z * 0.07 + 2.0)


def river_z(name, x):
    z0, phase, _, _ = RIVERS[name]
    bend = 3.0 * np.sin(x * 0.034 + phase) + 1.2 * np.sin(x * 0.085 + phase * 1.7)
    at = 3.0 * math.sin(130.0 * 0.034 + phase) + 1.2 * math.sin(130.0 * 0.085 + phase * 1.7)
    # Down from the sierra: the upper reach comes in from a little further north.
    return z0 + bend - at - 0.03 * (x - 130.0)


def plots(x, z, w, d):
    """1 on a sown plot, 0.35 on a resting one, 0 on the borders and the bare plots."""
    fx, fz = x / w, z / d
    ux, uz = fx - np.floor(fx), fz - np.floor(fz)
    border = np.minimum(np.minimum(ux, 1 - ux) * w, np.minimum(uz, 1 - uz) * d) < 1.1
    turn = np.mod(np.floor(fx) * 7 + np.floor(fz) * 13, 6)
    return np.where(border | (turn == 0), 0.0, np.where(turn == 1, 0.35, 1.0))


class Land:
    """The masks of the composition on a grid of points."""

    def __init__(self, x, z):
        self.x, self.z = x, z
        self.c = coast(z)
        self.valley = np.zeros_like(x)
        self.fields = np.zeros_like(x)
        self.bank = np.zeros_like(x)
        self.channel = np.zeros_like(x)
        # The plots follow each river's bends, sheared a little differently in every valley.
        self.plots = np.zeros_like(x)
        self.ford = np.zeros_like(x)
        for name, (_, _, half, reach) in RIVERS.items():
            d = np.abs(z - river_z(name, x))
            across = z - river_z(name, x)
            mine = d < reach + 4
            lie = 0.35 * math.sin(RIVERS[name][1] * 2.0)
            self.plots = np.where(mine, plots(x + across * lie + RIVERS[name][1] * 9, across + x * 0.02, 13.0, 6.5), self.plots)
            self.valley = np.maximum(self.valley, 1 - ss(reach - 4, reach + 6, d))
            self.fields = np.maximum(self.fields, ss(half + 3, half + 5, d) * (1 - ss(reach - 3, reach, d)))
            self.bank = np.maximum(self.bank, 1 - ss(half + 1.5, half + 5, d))
            # The channel opens to the sea and narrows to a stream in the foothills.
            self.channel = np.maximum(self.channel, 1 - ss(half - 1.2, half + 1.6, d))
        for fx in FORDS:
            # The bar shelves into the deep water on a ragged edge.
            off = np.abs(x - fx + 5.0 * terrain_lib.fbm(x / 9.0, z / 5.0, 3, seed=283))
            self.ford = np.maximum(self.ford, 1 - ss(FORD_HALF - 2, FORD_HALF + 8, off))
        self.city = rect(x, z, CITY, 8.0)
        edge = 7.0 * terrain_lib.fbm(x / 17.0, z / 17.0, 4, seed=271)
        # The trodden ground of the city and the camp frays into the desert.
        self.trodden = np.maximum(rect(x + edge, z + edge, CITY, 6.0), disc(x + edge, z - edge, CAMP[0], CAMP[1], 14.0, 30.0))
        self.camp = disc(x, z, CAMP[0], CAMP[1], CAMP[2] - 8, CAMP[2])
        self.old = rect(x, z, FIELDS, 1.0)
        self.new = rect(x, z, NEW_FIELDS, 1.0)
        self.shore = 1 - ss(self.c + 1, self.c + 12, x)
        grounds = np.zeros_like(x)
        for gx, gz, r in GROUNDS:
            grounds = np.maximum(grounds, disc(x, z, gx, gz, r, r + 8))
        # The coast road, from the camp to the fields of Chimu.
        # Only a trace: at 2 m a texel the paint reads as a shadow, so the walked line is `CHIMU_COAST_ROAD`.
        off = np.abs(x - road_x(z) + 3.0 * terrain_lib.fbm(x / 9.0, z / 9.0, 3, seed=293))
        self.road = (1 - ss(1.2, 4.6, off)) * (0.7 + 0.3 * ss(-0.35, 0.3, terrain_lib.fbm(x / 13.0, z / 13.0, 3, seed=307)))
        self.flat = np.max(np.stack([self.city, self.camp, grounds, 1 - ss(12, 20, np.abs(x - road_x(z)))]), axis=0)
        self.hill = disc(x, z, HILL[0], HILL[1], 15.0, 24.0)
        # The Andean foothills in the east, with a spur of them between each pair of valleys.
        self.east = ss(236.0, 292.0, x + 8 * np.sin(z * 0.05)) * (1 - self.valley)
        self.spur = ss(206.0, 256.0, x) * (1 - self.valley) * (1 - self.city) * (1 - self.camp)


def road_x(z):
    return 130.0 + 5.0 * np.sin(z * 0.045)


def base_height(land):
    x, z = land.x, land.z
    swell = 0.2 * np.sin(x * 0.12 + z * 0.09) + 0.12 * np.sin(x * 0.05 - z * 0.13 + 1.2)
    h = DESERT_Y + swell + (VALLEY_Y - DESERT_Y) * land.valley
    h = h + (CITY_Y - h) * land.city
    h = h + (CAMP_Y - h) * land.camp
    h = h + 9.0 * land.east + 5.0 * land.spur
    # The hill of Paramonga, flat on top.
    h = h + 6.5 * land.hill * (1 - land.valley * 0.4)
    # The Pacific and its beach.
    beach = ss(land.c - 9, land.c + 10, x)
    h = SEABED + (h - SEABED) * beach
    return h


class Relief:
    def __init__(self):
        axis = np.arange(N) * CELL
        zz, xx = np.meshgrid(axis, axis, indexing='ij')
        land = Land(xx, zz)
        base = base_height(land)
        keep = (1 - land.flat) * (1 - land.valley) * (1 - land.shore) * (1 - land.hill) * (1 - land.old) * (1 - land.new)
        hills = keep * np.clip(np.maximum(land.east, land.spur), 0, 1)
        wx, wz = terrain_lib.warp(xx / 34.0, zz / 34.0, 0.55, 0.6, seed=211)
        relief = hills * (8.0 * (terrain_lib.ridged(wx, wz, 5, seed=223) - 0.42) + 1.6 * terrain_lib.fbm(xx / 13.0, zz / 13.0, 4, seed=227))
        # Wind-drawn dunes on the open desert between the valleys, their crests across the south wind.
        dwx, dwz = terrain_lib.warp(xx / 20.0, zz / 20.0, 0.8, 0.5, seed=239)
        dunes = keep * (1 - hills) * (0.9 * (np.abs(np.sin(dwz * 2.4 + 0.6 * dwx)) - 0.45) + 0.5 * terrain_lib.fbm(xx / 16.0, zz / 16.0, 3, seed=241))
        shaped = base + relief + dunes
        eroded = terrain_lib.hydraulic_erosion(shaped, 50000, seed=251, spawn=hills + 0.01, radius=2, max_steps=80)
        eroded = terrain_lib.thermal_erosion(eroded, CELL, talus=1.1, iterations=12)
        change = np.clip(eroded - shaped, -MAX_CUT, MAX_FILL) * keep * ss(5.5, 8.5, base)
        grid = shaped + change
        # The rivers are carved last: a deep bed, and gravel bars at the fords.
        bed = RIVER_BED + (FORD_BED - RIVER_BED) * land.ford
        grid = grid + (bed - grid) * land.channel * (grid > bed)
        self.grid = np.maximum(0.9, grid)
        self.keep, self.hills = keep, hills
        self.slope = terrain_lib.slope(self.grid, CELL)
        self.curv = terrain_lib.curvature(self.grid, CELL, radius=2)
        self.flow = np.log1p(terrain_lib.flow_accumulation(self.grid))

    def at(self, a, x, z):
        fx = np.clip(np.asarray(x) / CELL, 0, N - 1.001)
        fz = np.clip(np.asarray(z) / CELL, 0, N - 1.001)
        ix, iz = fx.astype(int), fz.astype(int)
        tx, tz = fx - ix, fz - iz
        top = a[iz, ix] * (1 - tx) + a[iz, ix + 1] * tx
        low = a[iz + 1, ix] * (1 - tx) + a[iz + 1, ix + 1] * tx
        return top * (1 - tz) + low * tz


def paint(relief):
    axis = (np.arange(GROUND_SIZE) + 0.5) * SIZE / GROUND_SIZE
    zz, xx = np.meshgrid(axis, axis, indexing='ij')
    land = Land(xx, zz)
    s, cv, fa = (relief.at(a, xx, zz) for a in (relief.slope, relief.curv, relief.flow))
    hills, height = relief.at(relief.hills, xx, zz), relief.at(relief.grid, xx, zz)
    inland = ss(land.c + 14, land.c + 24, xx) * (1 - ss(236, 262, xx))
    clear = (1 - land.trodden) * (1 - land.road * 0.9) * (1 - land.hill)
    sown = np.maximum(land.fields * inland, land.old) * clear
    crop = sown * np.where(land.old > 0.5, plots(xx + zz * 0.12, zz - xx * 0.06, 14.0, 8.5), land.plots)
    # The new land is laid out in plots and bare: it waits for its water.
    tilled = land.new * (0.25 + 0.75 * (plots(xx + zz * 0.12, zz - xx * 0.06, 14.0, 8.5) > 0))
    riparian = land.bank * (1 - land.channel) * inland
    green = np.maximum(crop, riparian * 0.8)
    wet = np.maximum(np.maximum(sown, riparian), land.new)
    terrace = np.maximum(land.trodden * (0.65 + 0.35 * ss(-0.4, 0.4, terrain_lib.fbm(xx / 7.0, zz / 7.0, 3, seed=277))), land.road * 0.3)
    beach = 1 - ss(land.c + 2, land.c + 13, xx)
    desert = (1 - beach) * (1 - wet) * (1 - terrace)
    mottle = 0.85 + 0.3 * (0.5 + 0.5 * np.sin(xx * 0.11 + 0.8) * np.sin(zz * 0.09 + 0.4))
    steep, crest = ss(0.25, 0.7, s), ss(0.03, 0.25, cv)
    gully = ss(0.03, 0.2, -cv) * ss(1.8, 4.0, fa)
    rough = np.clip(hills * 1.3, 0, 1) * desert
    foot = ss(0.08, 0.3, hills) * (1 - ss(0.45, 0.8, hills)) * desert
    pav = ss(-0.2, 0.5, terrain_lib.fbm(xx / 9.0, zz / 9.0, 4, seed=257)) * desert * (1 - rough)

    sand = np.maximum(0.03, beach * 1.1 + desert * 0.95 * mottle) * (1 - 0.35 * pav) * (1 - 0.9 * rough) + rough * 1.3 * gully
    dirt = np.maximum(0.04, terrace * 0.9 + wet * (1 - green) * 0.8 + tilled * 0.6 + desert * 0.2) * (1 - 0.85 * rough) + pav * 0.7 + foot * 0.5
    rock = 0.02 + rough * (1.0 + 1.6 * steep + 1.2 * crest) * (1 - 0.8 * gully) + foot * 0.25 * steep + land.hill * steep * 0.8
    grass = np.maximum(0.02, green * 4.0 * mottle) * (1 - rough)
    # A trace of green marks the plots of the new land: the crops come up there (`CHIMU_DRY_LAND`).
    grass = grass + land.new * 0.35 * (plots(xx + zz * 0.12, zz - xx * 0.06, 14.0, 8.5) > 0)
    # Under water the refraction shows the bed: dark at sea, cobbles in the rivers.
    under = 1 - ss(WATER - 0.4, WATER + 0.1, height)
    river = under * land.channel * (xx > land.c + 4)
    sea = under * (1 - river)
    grass = grass * (1 - under) + sea * 0.8
    dirt = dirt * (1 - under) + sea * 0.2 + river * 0.3
    sand = sand * (1 - under) + river * 0.8
    rock = rock * (1 - under)
    weights = np.stack([grass, dirt, sand, rock], axis=-1)
    weights = weights / weights.sum(axis=-1, keepdims=True)
    variant = np.stack([
        np.zeros_like(xx),
        np.clip(0.8 * desert + 0.7 * rough + 0.6 * foot, 0, 1) * (1 - under),
        np.clip(0.95 * rough * gully + 0.8 * riparian + river, 0, 1) * (1 - sea),
        np.clip(0.9 * rough + 0.6 * land.east, 0, 1) * (1 - under),
    ], axis=-1)
    # 16 levels per channel (steps of 17), as Caral; the dominant one takes the rounding remainder.
    levels = np.clip(np.round(weights * 15) * 17, 0, 255).astype(int)
    top = weights.argmax(axis=-1)
    iz, ix = np.indices(top.shape)
    levels[iz, ix, top] = np.clip(levels[iz, ix, top] + 255 - levels.sum(axis=-1), 0, 255)
    return levels.astype(np.uint8), (np.round(variant * 15) * 17).astype(np.uint8)


# Rocks: 0 outcrop (a layered slab on the crests and steep faces), 1 boulder, 2 stone (scree, gully beds).
ROCK_SIZES = ((2.4, 5.0), (0.9, 1.8), (0.25, 0.6))


def plan_rocks(relief):
    """(x, z, size, kind, yaw), from the eroded relief, only on open ground."""
    rng = np.random.default_rng(263)
    rocks = []

    def add(x, z, kind):
        if not (1 < x < SIZE - 1 and 1 < z < SIZE - 1):
            return
        if relief.at(relief.keep, x, z) < 0.9 or relief.at(relief.grid, x, z) < WATER + 0.6:
            return
        lo, hi = ROCK_SIZES[kind]
        rocks.append((x, z, float(lo + (hi - lo) * rng.random() ** 1.6), kind, float(rng.random() * math.tau)))

    step = 2.5
    for gz in np.arange(step / 2, SIZE, step):
        for gx in np.arange(step / 2, SIZE, step):
            x, z = float(gx + (rng.random() - 0.5) * step), float(gz + (rng.random() - 0.5) * step)
            if relief.at(relief.keep, x, z) < 0.9:
                continue
            s, cv, fa, hills = (float(relief.at(a, x, z)) for a in (relief.slope, relief.curv, relief.flow, relief.hills))
            steep, crest = ss(0.25, 0.7, s), ss(0.03, 0.25, cv)
            gully = ss(0.03, 0.2, -cv) * ss(1.8, 4.0, fa)
            foot = ss(0.08, 0.3, hills) * (1 - ss(0.45, 0.8, hills))
            roll = rng.random()
            if roll < hills * (0.6 * crest + 0.45 * steep) * 0.07:
                add(x, z, 0)
                for _ in range(int(rng.integers(1, 4))):
                    a, r = rng.random() * math.tau, 1.6 + rng.random() * 2.6
                    add(x + math.cos(a) * r, z + math.sin(a) * r, 1)
            elif roll < hills * (0.25 + steep) * 0.045 + foot * 0.015:
                add(x, z, 1)
            elif roll < foot * 0.2 + hills * gully * 0.35 + hills * steep * 0.08:
                for _ in range(int(rng.integers(2, 5))):
                    add(x + (rng.random() - 0.5) * step, z + (rng.random() - 0.5) * step, 2)
    return rocks


def b64(data) -> str:
    return base64.b64encode(bytes(data)).decode('ascii')


def pairs(points) -> str:
    return '[\n' + ''.join(f'  [{x:.1f}, {z:.1f}],\n' for x, z in points) + ']'


def bytes_const(name, data) -> str:
    return f"export const {name} = Uint8Array.from(\n  atob(\n    '{b64(data)}',\n  ),\n  (c) => c.charCodeAt(0),\n);\n"


def main() -> None:
    relief = Relief()
    weights, variant = paint(relief)
    rocks = plan_rocks(relief)
    print('rocks:', [sum(1 for r in rocks if r[3] == k) for k in range(3)])
    packed = bytearray()
    for x, z, size, kind, yaw in rocks:
        # 6 bytes a rock: x and z as 16-bit fractions of the map, size in 2.5 cm steps, kind and yaw (64 steps).
        packed.extend(min(65535, round(x / SIZE * 65535)).to_bytes(2, 'little'))
        packed.extend(min(65535, round(z / SIZE * 65535)).to_bytes(2, 'little'))
        packed.append(max(1, min(255, round(size * 40))))
        packed.append((kind << 6) | (round(yaw / math.tau * 64) & 63))
    values = [round(float(v) * 1000.0) for v in relief.grid.ravel()]
    raw = bytearray()
    for v in values:
        raw.extend(v.to_bytes(2, 'little'))
    # Each river flows from the foothills (the east edge) to the sea.
    xs = list(range(SIZE + 4, 20, -8))
    paths = {name: [(float(x), float(river_z(name, float(x)))) for x in xs] for name in RIVERS}
    bands = []
    for name, points in paths.items():
        zs = [z for _, z in points]
        mid = (min(zs) + max(zs)) / 2
        bands.append(f'  {{ z: {mid:.1f}, halfWidth: {(max(zs) - min(zs)) / 2 + RIVER_HALF_WIDTH + 2:.1f} }}, // {name}\n')
    step = 10
    shore = ', '.join(f'{float(coast(float(z))):.1f}' for z in range(0, SIZE + 1, step))
    OUT.write_text(
        '// Generated by scripts/build_chimu_heightmap.py. Do not edit by hand.\n'
        "import type { Polyline } from '../../util/math';\n"
        f'export const CHIMU_HEIGHTMAP_SIZE = {N};\n'
        f'export const CHIMU_HEIGHTMAP_WORLD_SIZE = {SIZE};\n'
        'export const CHIMU_HEIGHTMAP_SCALE = 0.001;\n'
        f"const B64 =\n  '{b64(raw)}';\n"
        'function decode(): Float32Array {\n'
        f'  return new Float32Array({len(values)});\n'
        '}\n'
        'export const CHIMU_HEIGHTMAP = decode();\n'
        f'/** RGBA ground weights (grass, dirt, sand, rock) on a {GROUND_SIZE} x {GROUND_SIZE} grid. */\n'
        f'export const CHIMU_GROUND_SIZE = {GROUND_SIZE};\n'
        + bytes_const('CHIMU_GROUND', weights.tobytes())
        + '/** RGBA share of each material drawn with the site variant (sites.ts `variants`), same grid. */\n'
        + bytes_const('CHIMU_GROUND_VARIANT', variant.tobytes())
        + '/** Rocks from the relief, 6 bytes each (authoredTerrain.ts `decodeAuthoredRocks`). */\n'
        + bytes_const('CHIMU_ROCKS', packed)
        + '/** The four rivers, each from the foothills to the sea (world metres). */\n'
        + ''.join(f'export const CHIMU_RIVER_{n.upper()}: Polyline = {pairs(p)};\n' for n, p in paths.items())
        + f'export const CHIMU_RIVER_HALF_WIDTH = {RIVER_HALF_WIDTH};\n'
        '/** The z band of each river: only its gravel bars are shallow enough to wade (`Game.isFordAt`). */\n'
        'export const CHIMU_FORD_BANDS = [\n' + ''.join(bands) + '];\n'
        f'/** The waterline x every {step} m of z. */\n'
        f'export const CHIMU_COAST_STEP = {step};\n'
        f'export const CHIMU_COAST_X = [{shore}];\n',
        encoding='utf-8',
    )
    print(f'wrote {OUT} ({len(values)} samples)')
    reencode_file(OUT)


if __name__ == '__main__':
    main()
