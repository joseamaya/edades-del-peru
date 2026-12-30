#!/usr/bin/env python3
"""Generate the authored Pacaritambo-Huanacaure-Cusco valley transect (320 m map).

The legendary route runs from the cave of Tambotoco (Pacaritambo) in the south-west
to the Cusco valley in the north-east, with the huaca of Huanacaure on the pass between
them. That is the real direction: Pacaritambo lies south-south-west of Cusco
(Sarmiento ch. XI; Bauer 1991). Real distances are not to scale; the sequence is
(docs/design/tambotoco-model-mission.md).

The route, the pads, the hamlets, the fields, the acequia and the stream keep their authored shapes; the
Huanacaure massif, the Pacaritambo ridge and the hills that frame the valley gain real relief (spurs,
gullies, scree) and the ground paint follows it, as in Caral. Edit this script, never
`src/model/defs/tambotocoHeightmap.ts`.
"""

from __future__ import annotations

import base64
import math
from pathlib import Path

import numpy as np

import terrain_lib
from reencode_heightmaps import reencode_file

SIZE = 320
# Painted ground is sampled every 2.5 m; the heightfield keeps a 1 m grid, fine enough for the relief.
N = SIZE + 1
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

    # Off the valley floor the dry puna is ichu over ochre earth, not sand: sand is the stream's alone.
    grass = (valley * 1.0 + 0.18 + (1.0 - valley) * 0.32) * mottle
    dirt = road * 0.55 + cave * 0.45 + hill * 0.2 + (1.0 - valley) * 0.26 * (1.6 - mottle)
    sand = 0.0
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


# Deepest gully the erosion may cut and highest fan it may build (metres).
MAX_CUT = 2.2
MAX_FILL = 0.9
# Mission points the relief leaves as authored (tambotocoLayout.ts / m_tambotoco.ts): the start and the
# cave mouth, Tambo Quiro, the huaca and the defended ring, Matahua, the valley sortie, the hamlets, their
# fields and terraces, Inticancha, the acequia's head, second sector and outlet, and the slab bridge.
POINTS = [
    (96.0, 238.0, 10.0),
    (82.0, 246.0, 8.0),
    (178.0, 160.0, 12.0),
    (190.0, 148.0, 10.0),
    (212.0, 128.0, 10.0),
    (240.0, 114.0, 9.0),
    (286.0, 74.0, 9.0),
    (210.0, 96.0, 9.0),
    (250.0, 128.0, 9.0),
    (268.0, 126.0, 9.0),
    (244.0, 136.0, 11.0),
    (288.0, 114.0, 11.0),
    (270.0, 128.0, 8.0),
    (284.0, 90.0, 8.0),
    (214.0, 120.0, 8.0),
    (276.0, 120.0, 6.0),
    (280.0, 84.0, 14.0),
]
# The acequia (m_tambotoco.ts `canal.path`).
CANAL = [
    (214.0, 120.0),
    (220.0, 126.0),
    (228.0, 130.0),
    (240.0, 132.0),
    (252.0, 132.0),
    (264.0, 128.0),
    (274.0, 120.0),
    (280.0, 108.0),
    (283.0, 96.0),
    (284.0, 90.0),
]
# The mission's roads (m_tambotoco.ts `roads`) and the footpaths between the hamlets (tambotocoLayout.ts).
ROUTES = [
    [(92.0, 242.0), (116.0, 224.0), (140.0, 200.0), SITE, MATAHUA, (240.0, 122.0), (240.0, 104.0), (278.0, 96.0)],
    [SITE, (180.0, 156.0), (196.0, 140.0), (214.0, 132.0), (232.0, 126.0), (240.0, 122.0)],
    [INTICANCHA, (246.0, 102.0), (236.0, 103.0), (224.0, 104.0)],
    [INTICANCHA, (266.0, 94.0), (274.0, 88.0), (280.0, 84.0)],
    [INTICANCHA, (250.0, 108.0), (244.0, 116.0), (240.0, 122.0)],
]


# The acequia as it runs: it leaves the stream on its east bank and only goes down. `CANAL` above is the trace the
# relief was made with, kept so that the hills stay as they are; `m_tambotoco.ts` and this list change together.
ACEQUIA = [
    (219.7, 127.0, 6.1),
    (224.0, 129.5, 5.95),
    (230.0, 131.5, 5.7),
    (240.0, 132.0, 5.3),
    (252.0, 132.0, 4.95),
    (264.0, 128.0, 4.8),
    (274.0, 120.0, 4.7),
    (280.0, 108.0, 4.6),
    (283.0, 96.0, 4.55),
    (284.0, 90.0, 4.5),
]


def lay_acequia(grid: np.ndarray) -> np.ndarray:
    """Cut the acequia's grade: level across the ditch, then easing to the ground at a slope people can walk. The
    stream keeps its bed."""
    out = grid.copy()
    for iz in range(80, 146):
        for ix in range(205, 299):
            x, z = ix * SIZE / (N - 1), iz * SIZE / (N - 1)
            best, level = 1e9, 0.0
            for (ax, az, ay), (bx, bz, by) in zip(ACEQUIA, ACEQUIA[1:]):
                d, t, _ = _segment(x, z, ax, az, bx, bz)
                if d < best:
                    best, level = d, ay + (by - ay) * t
            # The deep cut is only at the head, through the stream's bank.
            reach = 13.0 - 6.0 * smoothstep(232.0, 246.0, x)
            w = (1.0 - smoothstep(2.6, reach, best)) * smoothstep(2.5, 4.0, stream_distance(x, z))
            out[iz, ix] += (level - out[iz, ix]) * w
    return out


def line_distance(x: float, z: float, line: list[tuple[float, float]]) -> float:
    return min(_segment(x, z, *line[i], *line[i + 1])[0] for i in range(len(line) - 1))


def protect_mask(x: float, z: float) -> tuple[float, float]:
    """(keep, hills). ``keep`` is 0 where the mission needs the authored shape (the route and the paths, the
    pads, the hamlets and fields, the acequia and the stream), 1 on open ground. ``hills`` is 1 on the high
    ground, where real relief belongs."""
    corridor, _ = route_distance(x, z)
    route = max(
        1.0 - smoothstep(10.0, 17.0, corridor),
        *[1.0 - smoothstep(6.0, 12.0, line_distance(x, z, line)) for line in ROUTES],
    )
    pads = max(
        1.0 - smoothstep(14.0, 22.0, math.hypot(x - CAVE[0], z - CAVE[1])),
        1.0 - smoothstep(16.0, 24.0, math.hypot(x - TAMBO[0], z - TAMBO[1])),
        1.0 - smoothstep(20.0, 28.0, math.hypot(x - SITE[0], z - SITE[1])),
        1.0 - smoothstep(22.0, 30.0, math.hypot(x - INTICANCHA[0], z - INTICANCHA[1])),
        *[1.0 - smoothstep(14.0, 20.0, math.hypot(x - hx, z - hz)) for hx, hz, _ in HAMLETS],
        *[1.0 - smoothstep(r, r + 6.0, math.hypot(x - px, z - pz)) for px, pz, r in POINTS],
    )
    water = max(
        1.0 - smoothstep(6.0, 11.0, line_distance(x, z, CANAL)),
        1.0 - smoothstep(9.0, 14.0, stream_distance(x, z)),
    )
    keep = (1.0 - route) * (1.0 - pads) * (1.0 - water)
    return keep, keep * smoothstep(6.4, 9.6, height(x, z))


class Relief:
    """The authored base heights plus fractal relief and erosion on the high ground, on the 1 m grid."""

    def __init__(self) -> None:
        coords = np.arange(N) * SIZE / (N - 1)
        self.base_grid = np.array([[height(x, z) for x in coords] for z in coords])
        masks = np.array([[protect_mask(x, z) for x in coords] for z in coords])
        keep = masks[..., 0]
        hills = masks[..., 1]
        zz, xx = np.meshgrid(coords, coords, indexing='ij')

        # Huanacaure, the Pacaritambo ridge and the valley's frame: warped ridged noise gives spurs, saddles
        # and side ravines.
        wx, wz = terrain_lib.warp(xx / 34.0, zz / 34.0, 0.6, 0.55, seed=131)
        crests = terrain_lib.ridged(wx, wz, 5, seed=137) - 0.42
        rough = terrain_lib.fbm(xx / 12.0, zz / 12.0, 4, seed=139)
        relief = hills * (7.5 * crests + 1.5 * rough)
        # The valley floor and the saddle country keep a gentle swell: open but not a table.
        swell = keep * (1.0 - hills) * (
            0.24 * terrain_lib.fbm(xx / 20.0, zz / 20.0, 3, seed=149) + 0.05 * terrain_lib.fbm(xx / 4.0, zz / 4.0, 2, seed=151)
        )
        shaped = self.base_grid + relief + swell

        eroded = terrain_lib.hydraulic_erosion(shaped, 70000, seed=157, spawn=hills + 0.02, radius=2, max_steps=80)
        eroded = terrain_lib.thermal_erosion(eroded, 1.0, talus=1.1, iterations=12)
        change = np.clip(eroded - shaped, -MAX_CUT, MAX_FILL)
        cut = np.minimum(change, 0.0) * terrain_lib.smoothstep(7.0, 9.5, self.base_grid)
        fill = np.maximum(change, 0.0) * terrain_lib.smoothstep(5.2, 7.5, self.base_grid)
        # Never below the old floor of the map, and never into the water plane off the stream.
        floor = np.where(keep > 0.5, WATER + 0.6, 0.8)
        self.grid = np.maximum(np.minimum(self.base_grid, floor), shaped + (cut + fill) * keep)
        self.grid = lay_acequia(np.maximum(0.8, self.grid))

        self.cell = SIZE / (N - 1)
        self.slope = terrain_lib.slope(self.grid, self.cell)
        self.curv = terrain_lib.curvature(self.grid, self.cell, radius=2)
        self.flow = np.log1p(terrain_lib.flow_accumulation(self.grid))
        self.hills = hills
        self.keep = keep
        self.patches = terrain_lib.smoothstep(-0.25, 0.45, terrain_lib.fbm(xx / 8.0, zz / 8.0, 4, seed=163))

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


def relief_ground(x: float, z: float, relief: Relief) -> tuple[tuple[float, float, float, float], tuple[float, float, float, float]]:
    """(weights, variant): grass, dirt, sand, rock weights, and the share of each drawn with the site's
    variant material (sites.ts `variants`: green valley grass, scree gravel, river cobbles, layered rock)."""
    grass, dirt, sand, rock = ground(x, z)
    s, cv, fa, hills = relief.sample(x, z)
    steep = smoothstep(0.3, 0.8, s)
    crest = smoothstep(0.03, 0.25, cv)
    gully = smoothstep(0.03, 0.2, -cv) * smoothstep(1.8, 4.0, fa)
    keep = relief.protect(x, z)
    rough = hills
    # The puna: ichu on the gentle ground, bare rock on the crests and steep faces, gravel and cobbles down
    # the gullies. The authored high-ground rock gives way to the relief's own.
    slope_grass = (1.0 - steep) * (1.0 - 0.7 * crest) * (0.7 + 0.5 * relief.mottle(x, z))
    grass = grass * (1.0 - rough) + rough * slope_grass * 1.1 * (1.0 - gully)
    rock = rock * (1.0 - rough) + rough * (0.08 + 1.8 * steep + 1.1 * crest) * (1.0 - 0.8 * gully)
    dirt = dirt * (1.0 - rough) + rough * (0.15 + 0.3 * steep * (1.0 - crest))
    sand = sand * (1.0 - rough) + rough * 1.2 * gully
    # Scree and gravel fans at the foot of the hills.
    foot = smoothstep(0.06, 0.3, hills) * (1.0 - smoothstep(0.45, 0.85, hills))
    dirt += foot * 0.4
    rock += foot * 0.2 * steep
    grass *= 1.0 - 0.35 * foot
    # Runoff off the hills gathers into shallow washes across the open ground.
    wash = smoothstep(4.4, 6.6, fa) * (1.0 - rough) * keep
    sand += wash * 0.8
    grass *= 1.0 - 0.5 * wash
    total = max(1e-6, grass + dirt + sand + rock)
    # Variants. The irrigated valley floor and the stream's banks take the green valley grass; the puna keeps
    # its ichu. Scree gravel on the hills and at their foot; cobbles in the stream, the gullies and the washes;
    # layered rock on the hills.
    valley = valley_mask(x, z)
    bank = 1.0 - smoothstep(4.0, 14.0, stream_distance(x, z))
    canal = 1.0 - smoothstep(3.0, 12.0, line_distance(x, z, CANAL))
    v_grass = min(1.0, (0.85 * valley + 0.6 * bank + 0.5 * canal) * (1.0 - rough))
    v_dirt = min(1.0, 0.9 * rough + 0.8 * foot)
    v_sand = min(1.0, 0.95 * rough * gully + 0.9 * wash + 0.9 * (1.0 - smoothstep(2.0, 8.0, stream_distance(x, z))))
    v_rock = min(1.0, 0.95 * rough + 0.6 * foot)
    weights = (grass / total, dirt / total, sand / total, rock / total)
    return weights, (v_grass, v_dirt, v_sand, v_rock)


# Rocks: 0 outcrop (a layered slab on the crests and steep faces), 1 boulder, 2 stone (scree, gully beds).
ROCK_OUTCROP, ROCK_BOULDER, ROCK_STONE = 0, 1, 2
ROCK_SIZES = {ROCK_OUTCROP: (2.2, 5.0), ROCK_BOULDER: (0.9, 1.8), ROCK_STONE: (0.25, 0.6)}


def plan_rocks(relief: Relief) -> list[tuple[float, float, float, int, float]]:
    """(x, z, size, kind, yaw) in world metres, from the eroded relief, only on open ground."""
    rng = np.random.default_rng(167)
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
            if roll < hills * (0.6 * crest + 0.5 * steep) * 0.05:
                add(x, z, ROCK_OUTCROP)
                for _ in range(int(rng.integers(1, 4))):
                    a = rng.random() * math.tau
                    r = 1.6 + rng.random() * 2.6
                    add(x + math.cos(a) * r, z + math.sin(a) * r, ROCK_BOULDER)
            elif roll < hills * (0.2 + steep) * 0.035 + foot * 0.012:
                add(x, z, ROCK_BOULDER)
            elif roll < foot * 0.2 + hills * gully * 0.3 + hills * steep * 0.05:
                for _ in range(int(rng.integers(2, 6))):
                    add(x + (rng.random() - 0.5) * step, z + (rng.random() - 0.5) * step, ROCK_STONE)
    return rocks


def b64_bytes(data: bytearray) -> str:
    return base64.b64encode(data).decode('ascii')


def main() -> None:
    relief = Relief()
    values = [round(float(v) * 1000.0) for v in relief.grid.ravel()]
    raw = bytearray()
    for v in values:
        raw.extend(int(v).to_bytes(2, 'little'))
    b64 = b64_bytes(raw)

    ground_bytes = bytearray()
    variant_bytes = bytearray()
    # 16 levels per channel (steps of 17), as Caral.
    for gz in range(GROUND_SIZE):
        z = (gz + 0.5) * SIZE / GROUND_SIZE
        for gx in range(GROUND_SIZE):
            x = (gx + 0.5) * SIZE / GROUND_SIZE
            weights, variant = relief_ground(x, z, relief)
            levels = [max(0, min(255, round(w * 15) * 17)) for w in weights]
            # The dominant channel takes the rounding remainder, so every texel's weights still sum to 255.
            top = max(range(4), key=lambda i: weights[i])
            levels[top] = max(0, min(255, levels[top] + 255 - sum(levels)))
            ground_bytes.extend(levels)
            for v in variant:
                variant_bytes.append(max(0, min(255, round(v * 15) * 17)))

    rocks = plan_rocks(relief)
    rock_bytes = bytearray()
    for rx, rz, rsize, rkind, ryaw in rocks:
        # 6 bytes a rock: x and z as 16-bit fractions of the map, size in 2.5 cm steps, kind and yaw (64 steps).
        rock_bytes.extend(min(65535, round(rx / SIZE * 65535)).to_bytes(2, 'little'))
        rock_bytes.extend(min(65535, round(rz / SIZE * 65535)).to_bytes(2, 'little'))
        rock_bytes.append(max(1, min(255, round(rsize * 40))))
        rock_bytes.append((rkind << 6) | (round(ryaw / math.tau * 64) & 63))
    print('rocks:', {k: sum(1 for r in rocks if r[3] == k) for k in (ROCK_OUTCROP, ROCK_BOULDER, ROCK_STONE)})

    def _num(v: float) -> str:
        text = f'{v:.2f}'
        return text[:-1] if text.endswith('0') else text

    stream_lines = '\n'.join('  [{x}, {z}],'.format(x=_num(x), z=_num(z)) for x, z in STREAM)

    def u8(name: str, doc: str, data: bytearray) -> str:
        return (
            f'/** {doc} */\n'
            f'export const {name} = Uint8Array.from(\n'
            '  atob(\n'
            "    '" + b64_bytes(data) + "',\n"
            '  ),\n'
            '  (c) => c.charCodeAt(0),\n'
            ');\n'
        )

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
        '/** Stream that feeds the valley acequia, centreline in world metres, from its source downstream. */\n'
        'export const TAMBOTOCO_STREAM_PATH: Polyline = [\n' + stream_lines + '\n];\n'
        '/** Half-width of the carved stream channel. */\n'
        'export const TAMBOTOCO_STREAM_HALF_WIDTH = 3.5;\n'
        'export const TAMBOTOCO_GROUND_SIZE = ' + str(GROUND_SIZE) + ';\n'
        + u8('TAMBOTOCO_GROUND', f'RGBA ground weights (grass, dirt, sand, rock) on a {GROUND_SIZE} x {GROUND_SIZE} grid.', ground_bytes)
        + u8(
            'TAMBOTOCO_GROUND_VARIANT',
            'RGBA share of grass, dirt, sand and rock drawn with the site variant (sites.ts `variants`), same grid.',
            variant_bytes,
        )
        + u8('TAMBOTOCO_ROCKS', 'Rocks from the relief, 6 bytes each (authoredTerrain.ts `decodeAuthoredRocks`).', rock_bytes),
        encoding='utf-8',
    )
    print(f'wrote {OUT} ({len(b64)} height chars, {len(values)} samples)')


if __name__ == '__main__':
    main()
    reencode_file(OUT)
