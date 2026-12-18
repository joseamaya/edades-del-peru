#!/usr/bin/env python3
"""Generate the authored Supe-valley heightfield used by m1 (Caral).

The map is a compressed west-to-east transect of the valley as it was in use
(docs/design/caral-model-mission.md, "Geography"):

    sea | beach + Áspero + totora wetlands at the river mouth | lower valley
        | Supe river (north-south, then west to the sea) with its floodplain
        | Caral on the desert terrace | dry lomas and quebradas

Game metres, 256 x 256, 1 m grid. The Sacred City keeps the geometry it had on
the former 192 m site map, shifted east by CITY_OFFSET_X (sites.ts uses the
same offset for the city model, its blockers and heritage cards). Heights are
serialised as a base64 Uint16 array so the browser decodes them synchronously. The emitted TS is
Prettier-formatted afterwards (`npx prettier --write src/model/defs/caralHeightmap.ts`).
"""
from __future__ import annotations

import base64
import math
from pathlib import Path

import numpy as np

import terrain_lib
from reencode_heightmaps import reencode_file

SIZE = 256
N = SIZE + 1
CITY_OFFSET_X = 64.0
TERRACE = 8.0
VALLEY = 3.9
RIVER = 1.05
SEA = 0.2
WATER = 2.2
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'src/model/defs/caralHeightmap.ts'

# Fords across the north-south reach of the Supe (z), linking Áspero and the valley with the city.
# They are shallow gravel bars: the bed sits just under the water so the river reads as continuous and
# units wade across (the pathfinder marks these cells walkable).
FORDS_Z = (64.0, 150.0)
FORD_HALF_WIDTH = 4.5
FORD_DEPTH = 0.22

# Áspero sits on a low coastal rise north of the river mouth.
ASPERO = (42.0, 176.0)

# The stone quarries at the foot of the eastern hills (m1_caral.ts CARAL_QUARRIES, on the 320 m map, /1.25):
# workers walk up to them, so the relief and the erosion leave their ground as authored.
QUARRIES = ((220.8, 17.6), (220.8, 37.6), (220.8, 57.6))
# Deepest gully the erosion may cut and highest fan it may build (metres).
MAX_CUT = 2.5
MAX_FILL = 1.2


def smoothstep(a: float, b: float, x: float) -> float:
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3.0 - 2.0 * t)


def noise(x: float, z: float) -> float:
    return (
        math.sin(x * 0.23 + z * 0.11) * 0.36
        + math.sin(x * 0.071 - z * 0.19 + 1.7) * 0.28
        + math.sin(x * 0.41 + z * 0.37 + 0.6) * 0.12
    )


def coast(z: float) -> float:
    """x of the waterline: a gently curving shore."""
    return 17.0 + 3.0 * math.sin(z * 0.035 + 0.8) + 1.5 * math.sin(z * 0.11)


def _river_path() -> list[tuple[float, float]]:
    """Supe centreline: south past the city's west flank, then a bend west to the sea."""
    pts = [(70.0 + 3.0 * math.sin(z * 0.06 + 0.4), float(z)) for z in range(0, 190, 2)]
    for i in range(1, 9):
        t = i / 9.0
        ang = t * math.pi / 2.0
        pts.append((58.0 + 12.0 * math.cos(ang) + 0.4, 190.0 + 18.0 * math.sin(ang)))
    for x in range(58, -12, -2):
        pts.append((float(x), 208.0 + 4.0 * math.sin(x * 0.07 + 1.0)))
    return pts


RIVER_PATH = _river_path()


def river_distance(x: float, z: float) -> float:
    best = 1e9
    for (ax, az), (bx, bz) in zip(RIVER_PATH, RIVER_PATH[1:]):
        if abs(x - ax) > 40 and abs(z - az) > 40:
            continue
        vx, vz = bx - ax, bz - az
        t = max(0.0, min(1.0, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz)))
        best = min(best, math.hypot(x - (ax + vx * t), z - (az + vz * t)))
    return best


def _river_segments() -> list[tuple[float, float, float, float, float, float]]:
    """(ax, az, vx, vz, length, arc length at a) per segment of the centreline."""
    segs = []
    s0 = 0.0
    for (ax, az), (bx, bz) in zip(RIVER_PATH, RIVER_PATH[1:]):
        length = math.hypot(bx - ax, bz - az)
        segs.append((ax, az, bx - ax, bz - az, length, s0))
        s0 += length
    return segs


RIVER_SEGMENTS = _river_segments()
# Alternate bars: a straight sandy-gravel river leaves its low-water thread snaking between cobble bars on
# alternating banks, about five widths apart. The corridor stays where it was (fields, fords and hamlets
# follow the centreline); the water inside it meanders.
BAR_WAVELENGTH = 46.0


def river_frame(x: float, z: float) -> tuple[float, float, float]:
    """(distance, signed offset (+ on the right bank), arc length) to the Supe's centreline."""
    best = (1e9, 0.0, 0.0)
    for ax, az, vx, vz, length, s0 in RIVER_SEGMENTS:
        if abs(x - ax) > 40 and abs(z - az) > 40:
            continue
        t = max(0.0, min(1.0, ((x - ax) * vx + (z - az) * vz) / (length * length)))
        px, pz = ax + vx * t, az + vz * t
        d = math.hypot(x - px, z - pz)
        if d < best[0]:
            side = 1.0 if vx * (z - az) - vz * (x - ax) >= 0 else -1.0
            best = (d, side * d, s0 + t * length)
    return best


def channel_shape(t: float, s: float) -> tuple[float, float, float]:
    """(half-width, bed height, bar) of the Supe's channel at signed offset ``t`` and arc length ``s``.

    The width breathes between ~3 and ~6 m; the bed is a trough whose deepest line (the thalweg) swings
    away from each bar; the bars rise just above the low water as cobble banks."""
    w = 4.6 + 0.9 * math.sin(s * 0.083 + 0.7) + 0.5 * math.sin(s * 0.21 + 2.1)
    phase = math.sin(s * math.tau / BAR_WAVELENGTH + 0.6 * math.sin(s * 0.05))
    side = 1.0 if phase >= 0 else -1.0
    amp = abs(phase) ** 0.7
    bar = amp * (1.0 - smoothstep(w * 0.22, w * 0.62, abs(t - side * w * 0.55)))
    thalweg = -side * w * 0.35 * amp
    bed = RIVER + 1.1 * min(1.0, ((t - thalweg) / w) ** 2)
    bed = bed * (1.0 - bar) + max(bed, WATER + 0.12) * bar
    return w, bed, bar


def city_local(x: float, z: float) -> tuple[float, float]:
    return x - CITY_OFFSET_X, z


def city_mask(x: float, z: float) -> float:
    lx, lz = city_local(x, z)
    # The west edge is wide: it overlaps the meandering terrace scarp, and a narrow blend there added a
    # second steep step on top of the scarp (the pathfinder seam must stay below 1 m per cell).
    return smoothstep(40.0, 52.0, lx) * (1.0 - smoothstep(166.0, 170.0, lz)) * (1.0 - smoothstep(145.5, 148.5, lx))


def height(x: float, z: float) -> float:
    lx, lz = city_local(x, z)

    # Valley floor everywhere west of the terrace, with low relief.
    h = VALLEY + 0.18 * noise(x * 0.8, z * 0.8)

    # Desert terrace of the Sacred City (its edge descends over ~12 m to the floodplain). The scarp
    # meanders with the same shift as the painted ground so grass never climbs the terrace wall.
    edge = smoothstep(36.0 + boundary_shift(z), 52.0 + boundary_shift(z), lx)
    h = h * (1.0 - edge) + TERRACE * edge

    # Dry Andean foothills frame the city north, east and south (east of the river only).
    north = smoothstep(9.0, 0.0, z) * (12.0 + 3.6 * math.sin(x * 0.12 + 0.4) + 2.0 * math.sin(x * 0.33))
    east = smoothstep(148.0, 170.0, lx) * (15.0 + 4.6 * math.sin(z * 0.13 + 1.2) + 2.5 * math.sin(z * 0.31 + 0.4))
    south = (
        smoothstep(166.0, 184.0, lz)
        * smoothstep(86.0, 100.0, x)
        * (12.5 + 4.0 * math.sin(x * 0.14 + 1.1) + 2.0 * math.sin(x * 0.37))
    )
    h += north + east + south
    h -= smoothstep(150.0, 176.0, lx) * 2.4 * math.exp(-((z - 112.0) / 4.5) ** 2)
    h -= smoothstep(8.0, 0.0, z) * 1.8 * math.exp(-((lx - 118.0) / 5.0) ** 2)
    ravine = math.exp(-((z - 91.0) / 2.2) ** 2) * smoothstep(46.0, 58.0, lx) * (1.0 - smoothstep(140.0, 158.0, lx))
    h -= ravine * 0.75

    # Coastal lomas south of the river mouth: they turn green in the foggy winter.
    lomas = smoothstep(226.0, 252.0, z) * smoothstep(coast(z) + 6.0, coast(z) + 26.0, x)
    h += lomas * (7.5 + 2.5 * math.sin(x * 0.09 + 0.7) + 1.2 * math.sin(x * 0.27))

    # Áspero: a low rise above the wetlands, flat enough to build on.
    ax, az = ASPERO
    rise = 1.0 - smoothstep(10.0, 22.0, math.hypot(x - ax, z - az))
    h += rise * 0.9

    # Totora wetlands at the river mouth: just above the water, with shallow ponds.
    wet = (1.0 - smoothstep(18.0, 30.0, math.hypot((x - 34.0) * 0.8, z - 208.0))) * (1.0 - rise)
    marsh = 2.45 + 0.25 * math.sin(x * 0.4 + z * 0.3)
    ponds = max(0.0, math.sin(x * 0.31 + 1.1) * math.sin(z * 0.27 + 0.4)) * 0.75
    h = h * (1.0 - wet) + (marsh - ponds) * wet

    # The Supe: a channel of varying width with cobble bars and a broad green floodplain.
    d, t, s_arc = river_frame(x, z)
    w, bed, _ = channel_shape(t, s_arc)
    channel = 1.0 - smoothstep(w, w + 1.8, d)
    bank = 1.0 - smoothstep(w + 1.0, 18.0, d)
    h = h * (1.0 - bank) + (VALLEY - 0.6) * bank
    h = h * (1.0 - channel) + bed * channel

    # Fords: shallow gravel bars where people and llama-less caravans cross the Supe on foot. The bed
    # stays just under the waterline, so the river is continuous there and a thin sheet of water marks
    # the crossing.
    for fz in FORDS_Z:
        ford = math.exp(-((z - fz) / FORD_HALF_WIDTH) ** 4) * (1.0 - smoothstep(10.0, 14.0, d))
        h = max(h, h * (1.0 - ford) + (WATER - FORD_DEPTH) * ford)

    # Beach and sea.
    c = coast(z)
    beach = 1.0 - smoothstep(c, c + 12.0, x)
    h = h * (1.0 - beach) + (WATER + 0.35 + (x - c) * 0.08) * beach
    # The sea floor shelves gently off the beach instead of dropping 2 m at the waterline: a short wet
    # step one sample wide (it keeps the unwalkable band below `waterLevel + 0.35` narrow, so fishers stand
    # within reach of the water), then a shallow surf band a few metres wide where the waves break.
    if x < c:
        d = c - x
        h = max(SEA, WATER + 0.35 - min(d, 1.0) * 0.9 - max(0.0, d - 1.0) * 0.12)
    sea = 1.0 if x < c else 0.0
    # The river mouth cuts through the beach into the sea.
    mouth = channel * max(beach, sea)
    if mouth > 0.0:
        h = min(h, h * (1.0 - mouth) + RIVER * mouth)

    # Keep the archaeological terrace flat; the sunken Plaza Mayor gets a shallow basin.
    flat = city_mask(x, z)
    h = h * (1.0 - 0.9 * flat) + TERRACE * 0.9 * flat
    h -= 0.55 * (1.0 - smoothstep(4.8, 7.2, math.hypot(lx - 100.0, lz - 53.0)))

    # Small wind-blown relief outside the built core and the water.
    dry = (1.0 - flat) * (1.0 - channel) * (1.0 - sea) * (1.0 - wet)
    h += dry * 0.22 * math.sin(x * 0.52 + z * 0.21) * math.sin(z * 0.17)
    return max(0.3, h)


# Ground materials per zone as (grass, dirt, sand, rock) weights, following the art-direction palette:
# wet sand on the beach, dense green in the totora wetlands and the floodplain, a dry huarango scrub
# between the river banks and the terrace, ochre desert on the terrace and bare rock on the lomas.
GROUND_SIZE = 256


# Cultivated ground of the valley (cotton, gourds, squash, beans): irregular patches of dark, moist
# loam with grass, painted where src/model/defs/caralValley.ts reserves its plots (FIELD_ANCHORS).
FIELD_PATCHES = (
    (46, 104), (54, 96), (44, 128), (56, 136), (58, 112), (48, 88), (52, 72), (44, 60),
    (56, 52), (84, 40), (90, 58), (84, 76), (92, 92), (86, 108), (92, 126), (84, 142), (90, 160),
)


def fertile(x: float, z: float) -> float:
    best = 0.0
    for k, (fx, fz) in enumerate(FIELD_PATCHES):
        r = 6.0 + 1.5 * math.sin(k * 1.7)
        wobble = 1.0 + 0.22 * math.sin(math.atan2(z - fz, x - fx) * 3.0 + k) + 0.1 * math.sin(x * 0.7 + z * 0.5)
        d = math.hypot(x - fx, z - fz) / wobble
        best = max(best, 1.0 - smoothstep(r * 0.55, r, d))
    return best


def boundary_shift(z: float) -> float:
    """Meander of the valley/terrace edge; the paint must not be a vertical line."""
    return (
        6.0 * math.sin(z * 0.055 + 0.7)
        + 2.5 * math.sin(z * 0.13 - 0.9)
        + 1.2 * math.sin(z * 0.31 + 0.3)
    )


def ground(x: float, z: float, relief: Relief) -> tuple[tuple[float, float, float, float], tuple[float, float, float, float]]:
    """(weights, variant): grass, dirt, sand, rock weights, and the share of each drawn with the site's variant
    material (sites.ts `variants`: desert gravel, river cobbles, layered rock)."""
    h = relief.base(x, z)
    lx, _ = city_local(x, z)
    c = coast(z)
    d = river_distance(x, z)
    shift = boundary_shift(z)
    floodplain = 1.0 - smoothstep(6.0, 22.0, d)
    wet = 1.0 - smoothstep(18.0, 30.0, math.hypot((x - 34.0) * 0.8, z - 208.0))
    beach = (1.0 - smoothstep(c + 2.0, c + 13.0, x)) * (1.0 - wet * 0.8)
    ax, az = ASPERO
    aspero = 1.0 - smoothstep(8.0, 16.0, math.hypot(x - ax, z - az))
    # Warped edge: the green floodplain gives way to the ochre terrace in inlets and spurs, not a ruler line.
    # The beach and coastal bands keep their authored width: carving them changes the opening's node mix.
    terrace = smoothstep(40.0 + shift, 52.0 + shift, lx)
    high = smoothstep(9.0, 14.0, h)
    coastal = (1.0 - smoothstep(c + 30.0, c + 46.0, x)) * (1.0 - wet) * (1.0 - floodplain)
    # Lower valley: fields and huarango groves on the west bank, drier towards the terrace.
    valley = (1.0 - terrace) * (1.0 - beach) * (1.0 - coastal)
    # Irrigated plots and riparian meadow make a mottled green; the floodplain is the lushest band.
    mottle = 0.8 + 0.4 * (0.5 + 0.5 * math.sin(x * 0.11 + 1.3) * math.sin(z * 0.09 + 0.4))
    grass = valley * (0.7 + 0.8 * floodplain) * mottle + wet * 1.4
    dirt = valley * 0.14 * (1.6 - mottle) + aspero * 0.5 + terrace * 0.25
    sand = beach * 1.2 + terrace * 0.7 + aspero * 0.2
    rock = high * 1.1 + terrace * 0.05
    # The coastal strip around Áspero is dry desert edge: sand and gravel, no groves.
    sand += coastal * 1.1
    dirt += coastal * 0.3
    # Fertile plots: dark loam under a green cover.
    f = fertile(x, z) * (1.0 - terrace) * (1.0 - high)
    grass = grass * (1.0 - f) + f * 0.75
    dirt = dirt * (1.0 - f) + f * 0.55
    sand *= 1.0 - f
    grass *= 1.0 - high
    # Áspero's public buildings and houses stood on sandy hills and dunes (ZAC, *Áspero, ciudad pesquera*):
    # bare sand and ash-grey ground around the huacas, not meadow; the floodplain and the totoral stay green.
    site = (1.0 - smoothstep(16.0, 26.0, math.hypot(x - 46.0, (z - 168.0) * 0.85))) * (1.0 - floodplain)
    grass *= 1.0 - 0.9 * site
    sand += site * 0.9
    dirt += site * 0.25
    # Lurihuasi stood on the dry ground of a quebrada at the foot of the hills (ZAC, *Lurihuasi*): bare
    # earth and sand round its stone buildings; the river's bank stays green.
    lurihuasi = (1.0 - smoothstep(14.0, 22.0, math.hypot((x - 98.0) * 0.95, (z - 18.0) * 1.1))) * (1.0 - floodplain)
    grass *= 1.0 - 0.85 * lurihuasi
    sand += lurihuasi * 0.6
    dirt += lurihuasi * 0.5
    # Relief-driven paint: the hills and the desert read their own shape. Bare rock on steep faces and
    # convex crests, pale sand and gravel down the gullies and the dry washes (quebradas) that fan out
    # over the terrace, brown scree at the foot of the slopes.
    s, cv, fa, hills = relief.sample(x, z)
    steep = smoothstep(0.25, 0.7, s)
    crest = smoothstep(0.03, 0.25, cv)
    gully = smoothstep(0.03, 0.2, -cv) * smoothstep(1.8, 4.0, fa)
    # The paint may cross the city terrace (only its height must stay flat); it spares the fields and the water.
    open_ground = (1.0 - f) * (1.0 - floodplain) * (1.0 - wet) * (1.0 - beach)
    keep = open_ground * (1.0 - city_mask(x, z))
    hill = hills * keep
    rock = rock * (1.0 - hill) + hill * (0.25 + 1.6 * steep + 1.2 * crest) * (1.0 - 0.85 * gully)
    sand += hill * (0.2 * (1.0 - steep) + 1.6 * gully)
    dirt += hill * (0.35 + 0.3 * (1.0 - crest))
    grass *= 1.0 - hill
    foot = smoothstep(0.08, 0.3, hills) * (1.0 - smoothstep(0.45, 0.8, hills)) * keep
    dirt += foot * 0.5
    rock += foot * 0.25 * steep
    # Dry washes over the open desert: only where the flow gathers and the ground is not tilled or built.
    flow_wash = smoothstep(4.0, 6.5, fa)
    wash = max(flow_wash, relief.wash(x, z)) * (1.0 - hill) * open_ground * min(1.0, terrace + coastal)
    sand += wash * 1.6
    dirt += wash * 0.15
    rock += wash * 0.12
    # Desert pavement: a fractal mottle of gravel and sand, not the regular sine of the valley plots.
    pav = relief.mottle(x, z) * open_ground * (1.0 - hill) * (terrace + coastal * 0.6)
    dirt += pav * 0.9 * (1.0 - wash)
    sand *= 1.0 - 0.45 * pav * (1.0 - wash)
    # Cobble strand: a narrow band of river stones where the Supe's water meets its green banks, and the
    # bars the low water leaves dry inside the channel.
    _, t_river, s_river = river_frame(x, z)
    w_river, _, bar = channel_shape(t_river, s_river)
    strand = (1.0 - smoothstep(w_river + 0.5, w_river + 3.0, d)) * smoothstep(w_river - 1.5, w_river, d) * (1.0 - beach)
    bar_dry = bar * smoothstep(WATER - 0.05, WATER + 0.08, h) * (1.0 - beach)
    strand = max(strand, bar_dry)
    sand += strand * 0.9 + bar_dry * 2.0
    grass *= 1.0 - bar_dry
    # Under water the refraction shows the bed: keep it dark so the sea and the river read as water.
    under = 1.0 - smoothstep(WATER - 0.4, WATER + 0.1, h)
    grass = grass * (1.0 - under) + under * 0.8
    sand *= 1.0 - under
    dirt = dirt * (1.0 - under) + under * 0.2
    rock *= 1.0 - under
    total = max(1e-6, grass + dirt + sand + rock)
    # Variants. Desert gravel (dry_ground_rocks) for the open desert's earth, the hills and their scree;
    # the valley's dark loam stays loam. River cobbles (dry_river_pebbles) down the washes, the gullies and
    # the strand. Layered rock (cliff_side) on the dry hills: the photographed base rock is mossy.
    dry = min(1.0, terrace + coastal * 0.8) * (1.0 - f) * (1.0 - floodplain * 0.8)
    v_dirt = min(1.0, 0.85 * dry + 0.7 * hill + 0.6 * foot)
    # The noise-drawn washes keep some sand between their stones; the gathered flow is all cobbles.
    v_sand = min(1.0, wash * (0.65 + 0.3 * flow_wash) + 0.95 * hill * gully + 1.2 * strand)
    v_rock = min(1.0, 0.95 * high + 0.9 * hill)
    weights = (grass / total, dirt / total, sand / total, rock / total)
    return weights, (0.0, v_dirt * (1.0 - under), v_sand * (1.0 - under), v_rock)


def protect_mask(x: float, z: float) -> tuple[float, float]:
    """(keep, hills): ``keep`` is 0 where the mission needs the authored shape exactly (the city terrace,
    the Supe with its banks and fords, the beach and the surf, the totora wetlands), 1 on open ground.
    ``hills`` is 1 on the dry foothills and lomas that frame the valley, where real relief belongs."""
    c = coast(z)
    d = river_distance(x, z)
    river = 1.0 - smoothstep(14.0, 22.0, d)
    shore = 1.0 - smoothstep(c + 12.0, c + 20.0, x)
    wet = 1.0 - smoothstep(26.0, 36.0, math.hypot((x - 34.0) * 0.8, z - 208.0))
    quarry = max(1.0 - smoothstep(9.0, 16.0, math.hypot(x - qx, z - qz)) for qx, qz in QUARRIES)
    keep = (1.0 - city_mask(x, z)) * (1.0 - river) * (1.0 - shore) * (1.0 - wet) * (1.0 - quarry)
    return keep, keep * smoothstep(9.0, 12.5, height(x, z))


class Relief:
    """The authored base heights plus fractal relief and erosion on the hills, with the maps the paint reads."""

    def __init__(self) -> None:
        coords = np.arange(N) * SIZE / (N - 1)
        self.base_grid = np.array([[height(x, z) for x in coords] for z in coords])
        masks = np.array([[protect_mask(x, z) for x in coords] for z in coords])
        keep = masks[..., 0]
        hills = masks[..., 1]
        zz, xx = np.meshgrid(coords, coords, indexing='ij')

        # Foothills and lomas: warped ridged noise gives spurs and saddles instead of sine waves.
        wx, wz = terrain_lib.warp(xx / 34.0, zz / 34.0, 0.55, 0.6, seed=7)
        crests = terrain_lib.ridged(wx, wz, 5, seed=3) - 0.42
        rough = terrain_lib.fbm(xx / 13.0, zz / 13.0, 4, seed=5)
        relief = hills * (8.0 * crests + 1.6 * rough)
        # Open ground keeps a gentle swell (a few decimetres over tens of metres): flat but not a table.
        swell = keep * (1.0 - hills) * (
            0.3 * terrain_lib.fbm(xx / 22.0, zz / 22.0, 3, seed=11) + 0.05 * terrain_lib.fbm(xx / 4.0, zz / 4.0, 2, seed=13)
        )
        shaped = self.base_grid + relief + swell

        # Rain on the hills: gullies, spurs and small fans at their foot. Scree softens the cuts.
        eroded = terrain_lib.hydraulic_erosion(shaped, 60000, seed=17, spawn=hills + 0.02, radius=2, max_steps=80)
        eroded = terrain_lib.thermal_erosion(eroded, 1.0, talus=1.1, iterations=12)
        # Cuts stay on the hills and never dig more than a gully's depth; fill (fans, scree) may spill a
        # little onto the desert at their foot. The protected ground keeps its authored shape.
        change = np.clip(eroded - shaped, -MAX_CUT, MAX_FILL)
        cut = np.minimum(change, 0.0) * terrain_lib.smoothstep(9.0, 11.5, self.base_grid)
        fill = np.maximum(change, 0.0) * terrain_lib.smoothstep(6.5, 10.0, self.base_grid)
        self.grid = np.maximum(0.3, shaped + (cut + fill) * keep)

        self.cell = SIZE / (N - 1)
        self.slope = terrain_lib.slope(self.grid, self.cell)
        self.curv = terrain_lib.curvature(self.grid, self.cell, radius=2)
        self.flow = np.log1p(terrain_lib.flow_accumulation(self.grid))
        self.hills = hills
        self.keep = keep
        self.pavement = terrain_lib.smoothstep(-0.2, 0.5, terrain_lib.fbm(xx / 9.0, zz / 9.0, 4, seed=19))
        # Dry quebradas: sinuous, braided washes running from the eastern hills down to the valley (west).
        # The terrace is a flat plateau where computed flow does not gather, so they are drawn from noise
        # stretched along x and bent by a strong warp; a broad gate leaves stretches of plain gravel between
        # them, so they read as a few braided channels and not as ploughed rows (their cobbles show it).
        qx, qz = terrain_lib.warp(xx / 60.0, zz / 22.0, 0.9, 1.1, seed=29)
        line = 1.0 - np.abs(terrain_lib.fbm(qx, qz, 3, seed=31))
        gate = terrain_lib.smoothstep(-0.45, 0.05, terrain_lib.fbm(xx / 55.0, zz / 55.0, 3, seed=37))
        self.washes = terrain_lib.smoothstep(0.86, 0.96, line) * gate

    def _bilinear(self, a: np.ndarray, x: float, z: float) -> float:
        fx = min(N - 1.001, max(0.0, x / self.cell))
        fz = min(N - 1.001, max(0.0, z / self.cell))
        ix, iz = int(fx), int(fz)
        tx, tz = fx - ix, fz - iz
        top = a[iz, ix] * (1 - tx) + a[iz, ix + 1] * tx
        bottom = a[iz + 1, ix] * (1 - tx) + a[iz + 1, ix + 1] * tx
        return float(top * (1 - tz) + bottom * tz)

    def base(self, x: float, z: float) -> float:
        return self._bilinear(self.base_grid, x, z)

    def sample(self, x: float, z: float) -> tuple[float, float, float, float]:
        return (
            self._bilinear(self.slope, x, z),
            self._bilinear(self.curv, x, z),
            self._bilinear(self.flow, x, z),
            self._bilinear(self.hills, x, z),
        )

    def mottle(self, x: float, z: float) -> float:
        return self._bilinear(self.pavement, x, z)

    def wash(self, x: float, z: float) -> float:
        return self._bilinear(self.washes, x, z)

    def protect(self, x: float, z: float) -> float:
        return self._bilinear(self.keep, x, z)


# Rocks: 0 outcrop (a layered slab on the crests and steep faces), 1 boulder, 2 stone (scree, gully beds).
ROCK_OUTCROP, ROCK_BOULDER, ROCK_STONE = 0, 1, 2
# World metres (the map is the transect stretched to 320 m): (min, max) size per kind.
ROCK_SIZES = {ROCK_OUTCROP: (2.6, 5.5), ROCK_BOULDER: (0.9, 1.9), ROCK_STONE: (0.25, 0.6)}


def plan_rocks(relief: Relief) -> list[tuple[float, float, float, int, float]]:
    """(x, z, size, kind, yaw) in transect metres, from the eroded relief: outcrops break the hill crests and
    steep faces with a few boulders round them, boulders strew the hills, stones gather at the foot of the
    slopes and down the gullies. Only on ground the protect mask leaves open (no city, river, beach,
    wetland or quarry)."""
    rng = np.random.default_rng(41)
    rocks: list[tuple[float, float, float, int, float]] = []
    step = 2.0

    def size(kind: int) -> float:
        lo, hi = ROCK_SIZES[kind]
        return float(lo + (hi - lo) * rng.random() ** 1.6)

    def add(x: float, z: float, kind: int, s: float | None = None) -> None:
        if not (1.0 < x < SIZE - 1.0 and 1.0 < z < SIZE - 1.0):
            return
        if relief.protect(x, z) < 0.9 or relief.base(x, z) < WATER + 0.6:
            return
        rocks.append((x, z, s if s is not None else size(kind), kind, float(rng.random() * math.tau)))

    for gz in np.arange(step / 2, SIZE, step):
        for gx in np.arange(step / 2, SIZE, step):
            x = float(gx + (rng.random() - 0.5) * step)
            z = float(gz + (rng.random() - 0.5) * step)
            s, cv, fa, hills = relief.sample(x, z)
            keep = relief.protect(x, z)
            if keep < 0.9:
                continue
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
for gz in range(GROUND_SIZE):
    z = (gz + 0.5) * SIZE / GROUND_SIZE
    for gx in range(GROUND_SIZE):
        x = (gx + 0.5) * SIZE / GROUND_SIZE
        # 16 levels per channel (steps of 17): the splat blends them smoothly, and the 256 x 256 grid
        # compresses to about a third of its full-precision size in the bundle.
        weights, variant = ground(x, z, RELIEF)
        for w in weights:
            ground_bytes.append(max(0, min(255, round(w * 15) * 17)))
        for v in variant:
            variant_bytes.append(max(0, min(255, round(v * 15) * 17)))
ground_b64 = base64.b64encode(ground_bytes).decode('ascii')

ROCKS = plan_rocks(RELIEF)
rock_bytes = bytearray()
for rx, rz, rsize, rkind, ryaw in ROCKS:
    # 6 bytes a rock: x and z as 16-bit fractions of the map, size in 2.5 cm steps, kind and yaw (64 steps).
    rock_bytes.extend(min(65535, round(rx / SIZE * 65535)).to_bytes(2, 'little'))
    rock_bytes.extend(min(65535, round(rz / SIZE * 65535)).to_bytes(2, 'little'))
    rock_bytes.append(max(1, min(255, round(rsize * 40))))
    rock_bytes.append((rkind << 6) | (round(ryaw / math.tau * 64) & 63))
rocks_b64 = base64.b64encode(rock_bytes).decode('ascii')
print(
    'rocks:',
    {k: sum(1 for r in ROCKS if r[3] == k) for k in (ROCK_OUTCROP, ROCK_BOULDER, ROCK_STONE)},
)
variant_b64 = base64.b64encode(variant_bytes).decode('ascii')

values = [round(float(v) * 1000.0) for v in RELIEF.grid.ravel()]

raw = bytearray()
for v in values:
    raw.extend(int(v).to_bytes(2, 'little'))
b64 = base64.b64encode(raw).decode('ascii')

def _num(v: float) -> str:
    """Shortest 2-decimal literal that Prettier keeps (2.00 -> 2.0)."""
    s = f'{v:.2f}'
    return s[:-1] if s.endswith('0') else s


river_lines = '\n'.join(f'  [{_num(x)}, {_num(z)}],' for x, z in RIVER_PATH)
coast_step = 2
coast_values = [coast(z) for z in range(0, SIZE + 1, coast_step)]
coast_lines = '\n'.join(f'  {_num(v)},' for v in coast_values)

OUT.write_text(
    '// Generated by scripts/build_caral_heightmap.py. Do not edit by hand.\n'
    "import type { Polyline } from '../../util/math';\n"
    '\n'
    'export const CARAL_HEIGHTMAP_SIZE = ' + str(N) + ';\n'
    'export const CARAL_HEIGHTMAP_WORLD_SIZE = ' + str(SIZE) + ';\n'
    'export const CARAL_HEIGHTMAP_SCALE = 0.001;\n'
    'const B64 =\n  \'' + b64 + '\';\n'
    'function decode(): Float32Array {\n'
    '  const bin = atob(B64);\n'
    '  const out = new Float32Array(' + str(len(values)) + ');\n'
    '  for (let i = 0; i < out.length; i++) {\n'
    '    out[i] = (bin.charCodeAt(i * 2) | (bin.charCodeAt(i * 2 + 1) << 8)) * CARAL_HEIGHTMAP_SCALE;\n'
    '  }\n'
    '  return out;\n'
    '}\n'
    'export const CARAL_HEIGHTMAP = decode();\n'
    '/** Supe channel centreline in world metres, for telling river water from the sea. */\n'
    'export const CARAL_RIVER_PATH: Polyline = [\n' + river_lines + '\n];\n'
    '/** Half-width of the carved Supe channel: water inside it is the river, not the sea. */\n'
    'export const CARAL_RIVER_HALF_WIDTH = 6.0;\n'
    '/** Waterline x sampled every CARAL_COAST_STEP metres along z; west of it is sea. */\n'
    'export const CARAL_COAST_STEP = ' + str(coast_step) + ';\n'
    'export const CARAL_COAST_X: readonly number[] = [\n' + coast_lines + '\n];\n'
    '/** Shallow fords over the Supe: z centre and half-width (metres); their cells are walkable water. */\n'
    'export const CARAL_FORDS: readonly { z: number; halfWidth: number }[] = [\n'
    + ''.join(f'  {{ z: {_num(fz)}, halfWidth: {_num(FORD_HALF_WIDTH)} }},\n' for fz in FORDS_Z)
    + '];\n'
    '/** RGBA ground weights (grass, dirt, sand, rock) on a ' + str(GROUND_SIZE) + ' x ' + str(GROUND_SIZE) + ' grid. */\n'
    'export const CARAL_GROUND_SIZE = ' + str(GROUND_SIZE) + ';\n'
    'export const CARAL_GROUND = Uint8Array.from(\n'
    '  atob(\n'
    "    '" + ground_b64 + "',\n"
    '  ),\n'
    '  (c) => c.charCodeAt(0),\n'
    ');\n'
    '/** RGBA share of grass, dirt, sand and rock drawn with the site variant (sites.ts `variants`), same grid. */\n'
    'export const CARAL_GROUND_VARIANT = Uint8Array.from(\n'
    '  atob(\n'
    "    '" + variant_b64 + "',\n"
    '  ),\n'
    '  (c) => c.charCodeAt(0),\n'
    ');\n'
    '/** Rocks from the relief, 6 bytes each (authoredTerrain.ts `decodeAuthoredRocks`). */\n'
    'export const CARAL_ROCKS = Uint8Array.from(\n'
    '  atob(\n'
    "    '" + rocks_b64 + "',\n"
    '  ),\n'
    '  (c) => c.charCodeAt(0),\n'
    ');\n',
    encoding='utf-8',
)
print(f'wrote {OUT} ({len(b64)} base64 chars, {len(values)} samples)')

reencode_file(OUT)
