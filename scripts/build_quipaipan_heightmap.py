#!/usr/bin/env python3
"""Generate La Guerra Civil's heightfield (m6b, 320 m map) with the Caral look.

The map follows Sarmiento's account of the end of the war (chs. LXIV-LXVII), folded into one valley (x east,
z south; every place is a point of `src/model/defs/quipaipanCamp.ts`):

- the north-west plain, where the army camps on the road from Curahuasi and fills its qollqas;
- a high sierra from the north edge down to the river, which shuts the army's road off from the Cusco valley;
- the west bank going south to the ravine, between two low flanks, where the ambush is laid;
- the Cotabamba, one channel up the west side of Huanacu-pampa and east along its north side, with a ford at
  the foot of the ravine and a narrow bridge on the way to Cusco;
- Huanacu-pampa, the grass plateau of the first day's battle, with the small ravine that leads from it;
- the Cusco valley in the north-east, with the houses of Quiuipay, the hill of Yauina and the city.

Over that base the script adds what Caral, Tambotoco and Moche have: eroded relief on the hills, rocks from it
and regional ground paint with variants. The city, the works, the build keepouts and every mission point keep
their authored heights (`scripts/dump_mission_points.ts`). The river is carved last, so erosion never fills it.
"""

from __future__ import annotations

import base64
import json
import math
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np

import terrain_lib
from reencode_heightmaps import reencode_file

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'src/model/defs/quipaipanHeightmap.ts'
MISSION = 'm6b_guerra_civil'
SIZE = 320.0
N = int(SIZE) + 1
CELL = SIZE / (N - 1)
GROUND_SIZE = 128
WATER = 2.2
BED = 1.15
PLAIN = 5.0
PLATEAU = 7.2
# Deepest gully the erosion may cut and highest fan it may build (metres).
MAX_CUT = 2.0
MAX_FILL = 0.9


def run_json(args: list[str]) -> dict:
    with tempfile.TemporaryDirectory() as tmp:
        out = Path(tmp) / 'out.json'
        subprocess.run(['npx', 'tsx', *args, str(out)], cwd=ROOT, check=True)
        return json.loads(out.read_text())


GEO_SCRIPT = """
import { writeFileSync } from 'node:fs';
import * as camp from './src/model/defs/quipaipanCamp';
writeFileSync(process.argv[process.argv.length - 1], JSON.stringify(camp));
"""


def load_geography() -> dict:
    with tempfile.TemporaryDirectory() as tmp:
        script = Path(tmp) / 'geo.ts'
        script.write_text(GEO_SCRIPT.replace('./src/', str(ROOT / 'src') + '/'))
        out = Path(tmp) / 'geo.json'
        subprocess.run(['npx', 'tsx', str(script), str(out)], cwd=ROOT, check=True)
        return json.loads(out.read_text())


GEO = load_geography()
BASE = run_json(['scripts/dump_mission_points.ts', MISSION])
assert BASE['worldSize'] == SIZE, BASE['worldSize']


def pt(name: str) -> tuple[float, float]:
    p = GEO[name]
    return float(p['x']), float(p['z'])


RIVER = np.array(GEO['QUIPAIPAN_RIVER_PATH'], dtype=np.float64)
RIVER_HW = float(GEO['QUIPAIPAN_RIVER_HALF_WIDTH'])
FORD = pt('QUIPAIPAN_FORD')
FORD_HW = float(GEO['QUIPAIPAN_FORD_HALF_WIDTH'])
BRIDGE = pt('QUIPAIPAN_BRIDGE')
BRIDGE_W = float(GEO['QUIPAIPAN_BRIDGE_WIDTH'])
CUSCO = pt('QUIPAIPAN_CUSCO')
QUIUIPAY = pt('QUIPAIPAN_QUIUIPAY')
YAUINA = pt('QUIPAIPAN_YAUINA')
RAVINE = pt('QUIPAIPAN_RAVINE')
GULLY = pt('QUIPAIPAN_GULLY')
CAMP = pt('QUIPAIPAN_CAMP')

COORDS = np.arange(N) * CELL
ZZ, XX = np.meshgrid(COORDS, COORDS, indexing='ij')


def smoothstep(a: float, b: float, x: float) -> float:
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3.0 - 2.0 * t)


ss = terrain_lib.smoothstep


def polyline_distance(xx: np.ndarray, zz: np.ndarray, path: np.ndarray) -> np.ndarray:
    best = np.full(xx.shape, np.inf)
    for (ax, az), (bx, bz) in zip(path[:-1], path[1:]):
        vx, vz = bx - ax, bz - az
        t = np.clip(((xx - ax) * vx + (zz - az) * vz) / max(1e-9, vx * vx + vz * vz), 0.0, 1.0)
        best = np.minimum(best, np.hypot(xx - (ax + vx * t), zz - (az + vz * t)))
    return best


def bump(cx: float, cz: float, rx: float, rz: float) -> np.ndarray:
    """A smooth mound, 1 at the centre and 0 past the ellipse."""
    return 1.0 - ss(0.0, 1.0, np.hypot((XX - cx) / rx, (ZZ - cz) / rz))


RIVER_D = polyline_distance(XX, ZZ, RIVER)
STREAM = np.array(GEO['QUIPAIPAN_STREAM_PATH'], dtype=np.float64)
STREAM_HW = float(GEO['QUIPAIPAN_STREAM_HALF_WIDTH'])
STREAM_D = polyline_distance(XX, ZZ, STREAM)
SIERRA_CREST = 146.0 + 4.0 * np.sin(ZZ * 0.031)
SIERRA_ACROSS = np.abs(XX - SIERRA_CREST)
# The sierra between the stream and the Cusco valley, from the north edge down to the river: a long hump whose
# slopes stay walkable (a cliff would leave a summit no worker could reach).
SIERRA = (1.0 - ss(5.0, 34.0, SIERRA_ACROSS)) * (1.0 - ss(164.0, 186.0, ZZ))
# The two flanks of the ambush: from the floor (7 m to each side of its axis) up to a level crest, and down again
# outside. The ramps stay under the pathfinder's gradient of 1, so men climb out of it, but slowly and in sight.
RAVINE_ACROSS = np.abs(ZZ - RAVINE[1])
RAVINE_WALL = (
    ss(6.5, 21.0, RAVINE_ACROSS)
    * (1.0 - ss(28.0, 46.0, RAVINE_ACROSS))
    * ss(20.0, 40.0, XX)
    * (1.0 - ss(84.0, 101.0, XX))
)
# The south-north reach runs below z 190; the ford's band is on it, the bridge on the east-west reach.
FORD_BAND = (1.0 - ss(FORD_HW, FORD_HW + 16.0, np.abs(ZZ - FORD[1]))) * (ZZ > 196)
BRIDGE_BAND = (1.0 - ss(BRIDGE_W / 2, BRIDGE_W / 2 + 0.8, np.abs(XX - BRIDGE[0]))) * (ZZ < 190)
BRIDGE_APPROACH = (1.0 - ss(BRIDGE_W / 2 + 2.0, BRIDGE_W / 2 + 7.0, np.abs(XX - BRIDGE[0]))) * (ZZ < 190)


def base_heights() -> np.ndarray:
    n1 = terrain_lib.fbm(XX / 46.0, ZZ / 46.0, 4, seed=1532)
    h = PLAIN + 0.35 * n1

    # The edges: the western and southern ranges, the heights north of Cusco and the eastern range.
    # Wide ramps: the edge ranges stay walkable to their rim, so no summit is cut off.
    h += ss(22.0, 0.0, XX) * (7.0 + 1.6 * np.sin(ZZ * 0.05))
    h += ss(20.0, 0.0, ZZ) * (7.0 + 1.6 * np.sin(XX * 0.06 + 0.4))
    h += ss(298.0, 320.0, ZZ) * (6.0 + 1.4 * np.sin(XX * 0.07))
    h += ss(298.0, 320.0, XX) * (7.0 + 1.6 * np.sin(ZZ * 0.06 + 1.1))

    # The sierra between the army's road and the Cusco valley: steep sides from the north edge down to the
    # river's bend, where it falls into the water (units cannot climb it).
    h += SIERRA * (14.0 + 2.0 * terrain_lib.fbm(XX / 20.0, ZZ / 20.0, 3, seed=1533))

    # Huanacu-pampa: the grass plateau south-east of the river, rising from its banks.
    pampa = ss(124.0, 146.0, XX) * ss(184.0, 204.0, ZZ)
    h += pampa * (PLATEAU - PLAIN)
    # The small ravine that leads from the plateau, where Tomay Rima falls.
    gully = np.exp(-((XX - GULLY[0] - 0.12 * (ZZ - GULLY[1])) / 4.5) ** 2) * ss(266.0, 286.0, ZZ)
    h -= gully * 2.6

    # The ravine on the west bank, between two long flanks a host can climb and hide on, the north one higher.
    h += RAVINE_WALL * np.where(ZZ < RAVINE[1], 9.2, 8.2)
    h -= 0.9 * bump(RAVINE[0] + 10, RAVINE[1], 46.0, 11.0)

    # The hill of Yauina, south-east of the city.
    h += 6.5 * bump(YAUINA[0], YAUINA[1], 20.0, 16.0)

    # Level ground for the camp, the qollqas, Quiuipay and the city (the pad the city's kit stands on).
    for (cx, cz), r0, r1, level in (
        (CAMP, 18.0, 30.0, PLAIN),
        (pt('QUIPAIPAN_QOLLQAS'), 14.0, 24.0, PLAIN + 0.4),
        (QUIUIPAY, 20.0, 32.0, PLAIN),
    ):
        w = 1.0 - ss(r0, r1, np.hypot(XX - cx, ZZ - cz))
        h = h * (1.0 - w) + level * w
    city = 1.0 - ss(0.0, 1.0, np.maximum(np.abs(XX - (CUSCO[0] + 1)) / 52.0, np.abs(ZZ - (CUSCO[1] + 4)) / 56.0) ** 6)
    h = h * (1.0 - city) + PLAIN * city
    return h


def carve_river(h: np.ndarray) -> np.ndarray:
    """Cut the Cotabamba into the finished landform, with the ford's bar and the bridge's causeway."""
    # The stream from the north edge to the river's bend: shallow for the eye, but water the host cannot cross,
    # so the army's road and the Cusco valley meet only over the river's ford and bridge.
    stream_bank = 1.2 + 0.8 * np.maximum(STREAM_D - STREAM_HW, 0.0)
    h = np.minimum(h, stream_bank)
    d = RIVER_D
    # Banks a host can walk down (the pathfinder's limit is a gradient of 1); the water is what it cannot cross.
    bank = BED + 0.8 * np.maximum(d - RIVER_HW, 0.0)
    # At the ford and the bridge the banks come down gently, so the host can go down to the crossing.
    gentle = BED + 0.28 * np.maximum(d - RIVER_HW, 0.0) + 1.0
    bank = np.where(FORD_BAND > 0.0, bank * (1.0 - FORD_BAND) + np.minimum(bank, gentle) * FORD_BAND, bank)
    bank = bank * (1.0 - BRIDGE_APPROACH) + np.maximum(np.minimum(bank, gentle + 1.6), 0.0) * BRIDGE_APPROACH
    out = np.minimum(h, bank)
    # The ford: a gravel bar under a hand of water, wadeable (`Game.isFordAt`).
    bar = FORD_BAND * (d < RIVER_HW + 2.0)
    out = np.where(bar > 0.0, np.maximum(out, 1.75 * bar + out * (1.0 - bar)), out)
    # The narrow bridge: a deck over the channel, just above the water.
    deck = BRIDGE_BAND * (d < RIVER_HW + 6.0)
    out = np.where(deck > 0.0, np.maximum(out, 3.0 * deck + out * (1.0 - deck)), out)
    return out


def keep_grid() -> np.ndarray:
    """1 where the relief may change the ground; 0 on the works, round the points and by the river."""
    keep = np.ones_like(XX)
    for cx, cz, hw, hd in BASE['rects']:
        d = np.hypot(np.maximum(np.abs(XX - cx) - hw, 0.0), np.maximum(np.abs(ZZ - cz) - hd, 0.0))
        keep *= ss(6.0, 12.0, d)
    for px, pz in BASE['points']:
        keep *= ss(10.0, 18.0, np.hypot(XX - px, ZZ - pz))
    for ax, az, bx, bz, width in BASE['routes']:
        vx, vz = bx - ax, bz - az
        t = np.clip(((XX - ax) * vx + (ZZ - az) * vz) / max(1e-6, vx * vx + vz * vz), 0.0, 1.0)
        keep *= ss(width + 6.0, width + 12.0, np.hypot(XX - (ax + vx * t), ZZ - (az + vz * t)))
    keep *= ss(RIVER_HW + 4.0, RIVER_HW + 12.0, RIVER_D)
    keep *= ss(STREAM_HW + 3.0, STREAM_HW + 9.0, STREAM_D)
    # The sierra keeps its authored slopes: the relief's crags would wall off pockets on its top.
    keep *= 1.0 - ss(0.05, 0.3, SIERRA)
    keep *= 1.0 - 0.85 * ss(0.05, 0.3, RAVINE_WALL)
    return np.clip(keep, 0.0, 1.0)


class Relief:
    """The authored base heights plus fractal relief and erosion on the hills, and the carved river."""

    def __init__(self) -> None:
        self.base_grid = base_heights()
        keep = keep_grid()
        hills = keep * ss(8.0, 11.0, self.base_grid)

        wx, wz = terrain_lib.warp(XX / 34.0, ZZ / 34.0, 0.55, 0.6, seed=401)
        crests = terrain_lib.ridged(wx, wz, 5, seed=407) - 0.42
        rough = terrain_lib.fbm(XX / 13.0, ZZ / 13.0, 4, seed=411)
        relief = hills * (6.0 * crests + 1.4 * rough)
        # The open ground keeps a gentle swell: level enough to fight on, not a table.
        swell = keep * (1.0 - hills) * (
            0.24 * terrain_lib.fbm(XX / 24.0, ZZ / 24.0, 3, seed=413)
            + 0.04 * terrain_lib.fbm(XX / 4.0, ZZ / 4.0, 2, seed=417)
        )
        shaped = self.base_grid + relief + swell

        eroded = terrain_lib.hydraulic_erosion(shaped, 90000, seed=431, spawn=hills + 0.02, radius=2, max_steps=80)
        eroded = terrain_lib.thermal_erosion(eroded, CELL, talus=1.1, iterations=12)
        change = np.clip(eroded - shaped, -MAX_CUT, MAX_FILL)
        cut = np.minimum(change, 0.0) * ss(8.0, 11.0, self.base_grid)
        fill = np.maximum(change, 0.0) * ss(6.0, 9.0, self.base_grid)
        self.grid = carve_river(shaped + (cut + fill) * keep)

        self.slope = terrain_lib.slope(self.grid, CELL)
        self.curv = terrain_lib.curvature(self.grid, CELL, radius=2)
        self.flow = np.log1p(terrain_lib.flow_accumulation(self.grid))
        self.hills = hills
        self.keep = keep

    def _bilinear(self, a: np.ndarray, x: float, z: float) -> float:
        fx = min(N - 1.001, max(0.0, x / CELL))
        fz = min(N - 1.001, max(0.0, z / CELL))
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

    def protect(self, x: float, z: float) -> float:
        return self._bilinear(self.keep, x, z)

    def river(self, x: float, z: float) -> float:
        return self._bilinear(RIVER_D, x, z)


def ground(ix: int, iz: int, relief: Relief) -> tuple[list[float], list[float]]:
    """(weights, variant) for one ground texel: puna grass, rock on the sierra, cobbles by the water."""
    texel = SIZE / GROUND_SIZE
    x, z = (ix + 0.5) * texel, (iz + 0.5) * texel
    s, cv, fa, hills = relief.sample(x, z)
    h = relief.height(x, z)
    d = relief.river(x, z)
    steep = smoothstep(0.3, 0.75, s)
    crest = smoothstep(0.03, 0.25, cv)
    gully = smoothstep(0.03, 0.2, -cv) * smoothstep(1.8, 4.0, fa)
    summit = smoothstep(11.0, 15.0, h)
    high = smoothstep(9.0, 12.0, h)
    # The river: cobbles on the bed and the banks, the ford's bar and the bridge's causeway as gravel.
    wet = 1.0 - smoothstep(RIVER_HW + 1.0, RIVER_HW + 5.0, d)
    # The bridge's causeway reads as the dry-stone abutments under its deck.
    pier = (1.0 - smoothstep(BRIDGE_W / 2, BRIDGE_W / 2 + 1.5, abs(x - BRIDGE[0]))) * (1.0 - smoothstep(RIVER_HW + 2.0, RIVER_HW + 6.0, d)) * (z < 190)
    grass = 1.0
    rock = 1.4 * steep + 1.0 * crest * hills + 0.9 * summit + 0.6 * high * gully + 4.0 * pier
    sand = 1.2 * gully * (1.0 - high) + 2.4 * wet
    dirt = 0.15 + 0.25 * hills
    # The army's camp and the city's pad are trodden earth.
    for (cx, cz), r in ((CAMP, 24.0), (QUIUIPAY, 22.0)):
        dirt += 0.9 * (1.0 - smoothstep(r * 0.5, r, math.hypot(x - cx, z - cz)))
    grass = max(0.0, grass - 0.9 * (rock + sand) - 0.6 * dirt)
    total = max(1e-6, grass + dirt + sand + rock)
    weights = [grass / total, dirt / total, sand / total, rock / total]
    rough = hills
    foot = smoothstep(0.08, 0.3, hills) * (1.0 - smoothstep(0.45, 0.8, hills))
    wash = smoothstep(4.0, 6.5, fa) * (1.0 - rough) * relief.protect(x, z)
    valley = 1.0 - smoothstep(6.0, 8.5, h)
    v_grass = min(1.0, valley * (1.0 - rough) * 0.7)
    v_dirt = min(1.0, 0.7 * rough + 0.6 * foot)
    v_sand = min(1.0, 0.9 * wash + 0.95 * rough * gully + wet)
    v_rock = min(1.0, 0.9 * rough)
    return weights, [v_grass, v_dirt, v_sand, v_rock]


ROCK_OUTCROP, ROCK_BOULDER, ROCK_STONE = 0, 1, 2
ROCK_SIZES = {ROCK_OUTCROP: (2.4, 5.0), ROCK_BOULDER: (0.9, 1.8), ROCK_STONE: (0.25, 0.6)}


def plan_rocks(relief: Relief) -> list[tuple[float, float, float, int, float]]:
    """(x, z, size, kind, yaw) in world metres, from the eroded relief, only on open dry ground."""
    rng = np.random.default_rng(447)
    rocks: list[tuple[float, float, float, int, float]] = []
    step = 2.5

    def size(kind: int) -> float:
        lo, hi = ROCK_SIZES[kind]
        return float(lo + (hi - lo) * rng.random() ** 1.6)

    def add(x: float, z: float, kind: int) -> None:
        if not (1.0 < x < SIZE - 1.0 and 1.0 < z < SIZE - 1.0):
            return
        if relief.protect(x, z) < 0.9 or relief.height(x, z) < WATER + 0.4:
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
            elif roll < hills * (0.25 + steep) * 0.045 + foot * 0.012:
                add(x, z, ROCK_BOULDER)
            elif roll < foot * 0.25 + hills * gully * 0.4 + hills * steep * 0.08:
                for _ in range(int(rng.integers(2, 6))):
                    add(x + (rng.random() - 0.5) * step, z + (rng.random() - 0.5) * step, ROCK_STONE)
    return rocks


RELIEF = Relief()
changed = np.abs(RELIEF.grid - RELIEF.base_grid)
print(f'relief: max change {changed.max():.2f} m, height range {RELIEF.grid.min():.2f}..{RELIEF.grid.max():.2f} m')
for name in ('QUIPAIPAN_CAMP', 'QUIPAIPAN_FIELD', 'QUIPAIPAN_RAVINE', 'QUIPAIPAN_FORD', 'QUIPAIPAN_BRIDGE',
             'QUIPAIPAN_QUIUIPAY', 'QUIPAIPAN_CUSCO', 'QUIPAIPAN_LITTER', 'QUIPAIPAN_FLANK_NORTH',
             'QUIPAIPAN_FLANK_SOUTH', 'QUIPAIPAN_HUASCAR'):
    x, z = pt(name)
    print(f'  {name}: h={RELIEF.height(x, z):.2f}')

ground_bytes = bytearray()
variant_bytes = bytearray()
# 16 levels per channel (steps of 17), as Caral; the dominant channel takes the rounding remainder.
for iz in range(GROUND_SIZE):
    for ix in range(GROUND_SIZE):
        weights, variant = ground(ix, iz, RELIEF)
        levels = [max(0, min(255, round(w * 15) * 17)) for w in weights]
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

values = [max(0, round(float(v) * 1000.0)) for v in RELIEF.grid.ravel()]
raw = bytearray()
for v in values:
    raw.extend(int(v).to_bytes(2, 'little'))
b64 = base64.b64encode(raw).decode('ascii')

OUT.write_text(
    '// Generated by scripts/build_quipaipan_heightmap.py. Do not edit by hand.\n'
    "import type { AuthoredHeightField } from './authoredTerrain';\n"
    "import { QUIPAIPAN_FORD, QUIPAIPAN_FORD_HALF_WIDTH, QUIPAIPAN_RIVER_HALF_WIDTH, QUIPAIPAN_RIVER_PATH } from './quipaipanCamp';\n"
    'export const QUIPAIPAN_HEIGHTMAP_SIZE = ' + str(N) + ';\n'
    'export const QUIPAIPAN_HEIGHTMAP_WORLD_SIZE = ' + str(int(SIZE)) + ';\n'
    'export const QUIPAIPAN_HEIGHTMAP_SCALE = 0.001;\n'
    'const B64 =\n  \'' + b64 + '\';\n'
    'function decode(): Float32Array {\n'
    '  const bin = atob(B64);\n'
    '  const out = new Float32Array(' + str(len(values)) + ');\n'
    '  for (let i = 0; i < out.length; i++) {\n'
    '    out[i] = (bin.charCodeAt(i * 2) | (bin.charCodeAt(i * 2 + 1) << 8)) * QUIPAIPAN_HEIGHTMAP_SCALE;\n'
    '  }\n'
    '  return out;\n'
    '}\n'
    'export const QUIPAIPAN_HEIGHTMAP = decode();\n'
    '/** RGBA ground weights (grass, dirt, sand, rock) on a ' + str(GROUND_SIZE) + ' x ' + str(GROUND_SIZE) + ' grid. */\n'
    'export const QUIPAIPAN_GROUND_SIZE = ' + str(GROUND_SIZE) + ';\n'
    'export const QUIPAIPAN_GROUND = Uint8Array.from(\n'
    '  atob(\n'
    "    '" + ground_b64 + "',\n"
    '  ),\n'
    '  (c) => c.charCodeAt(0),\n'
    ');\n'
    '/** RGBA share of grass, dirt, sand and rock drawn with the site variant (sites.ts `variants`), same grid. */\n'
    'export const QUIPAIPAN_GROUND_VARIANT = Uint8Array.from(\n'
    '  atob(\n'
    "    '" + variant_b64 + "',\n"
    '  ),\n'
    '  (c) => c.charCodeAt(0),\n'
    ');\n'
    '/** Rocks from the relief, 6 bytes each (authoredTerrain.ts `decodeAuthoredRocks`). */\n'
    'export const QUIPAIPAN_ROCKS = Uint8Array.from(\n'
    '  atob(\n'
    "    '" + rocks_b64 + "',\n"
    '  ),\n'
    '  (c) => c.charCodeAt(0),\n'
    ');\n'
    '/** Mission heightfield: the road, the sierra, the Cotabamba round Huanacu-pampa and the Cusco valley. */\n'
    'export const QUIPAIPAN_HEIGHTFIELD: AuthoredHeightField = {\n'
    '  size: QUIPAIPAN_HEIGHTMAP_SIZE,\n'
    '  worldSize: QUIPAIPAN_HEIGHTMAP_WORLD_SIZE,\n'
    '  heights: QUIPAIPAN_HEIGHTMAP,\n'
    '  ground: { size: QUIPAIPAN_GROUND_SIZE, weights: QUIPAIPAN_GROUND, variant: QUIPAIPAN_GROUND_VARIANT },\n'
    '  rocks: QUIPAIPAN_ROCKS,\n'
    '  river: { path: QUIPAIPAN_RIVER_PATH, halfWidth: QUIPAIPAN_RIVER_HALF_WIDTH },\n'
    '  // The ford at the foot of the ravine is the only wadeable water; the bridge is a dry deck.\n'
    '  fords: [{ z: QUIPAIPAN_FORD.z, halfWidth: QUIPAIPAN_FORD_HALF_WIDTH }],\n'
    '};\n',
    encoding='utf-8',
)
print(f'wrote {OUT} ({len(b64)} base64 chars, {len(values)} samples)')

reencode_file(OUT)
sys.exit(0)
