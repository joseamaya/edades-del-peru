#!/usr/bin/env python3
"""Generate the mission-scoped heightfields and their painted ground (geographic identity, phase 1-2).

These fields are applied through `MissionSite.heightField` on top of an authored site: the site
model, anchors and collision stay shared, the terrain geometry and its paint change per mission
(docs/design/mission-geographic-identity.md, docs/plan/geographic-identity-roadmap.md).

Every field:
- flattens a pad at the authored site anchor to `MissionSite.y`, so the landmark keeps its grounding;
- paints its own ground from that field's relief (height, slope, water) instead of inheriting another
  mission's painting, so a carved quebrada or valley is coloured as what it is.

The Rímac fields also carry the base river metadata so `isRiver`, the riparian grove and the
river-stone scatter keep working.

Run `python3 scripts/build_geographic_heightmaps.py`; the script formats its own output.
"""

from __future__ import annotations

import base64
import math
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Callable

from reencode_heightmaps import reencode_file

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'src/model/defs'

WORLD = 256.0
WATER = 2.2
GROUND_SIZE = 128
PALETTE_SIZE = 16


def segment_distance(x: float, z: float, a: tuple[float, float], b: tuple[float, float]) -> float:
    ax, az = a
    dx, dz = b[0] - ax, b[1] - az
    t = max(0.0, min(1.0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)))
    return math.hypot(x - (ax + t * dx), z - (az + t * dz))


def smooth(a: float, b: float, x: float) -> float:
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3.0 - 2.0 * t)


def noise(x: float, z: float, phase: float = 0.0) -> float:
    return (
        math.sin(x * 0.071 + z * 0.113 + 0.4 + phase) * 0.35
        + math.sin(x * 0.19 - z * 0.23 + 1.7 + phase * 1.7) * 0.2
        + math.sin(x * 0.41 + z * 0.37 - phase * 0.6) * 0.1
    )


def rimac_z(x: float) -> float:
    """Rímac centreline, matching scripts/build_lima_heightmap.py so LIMA_RIVER_PATH stays valid."""
    return 120.0 + 6.0 * math.sin(x * 0.028 + 0.5)


def site_pad(h: float, x: float, z: float, site: tuple[float, float], elevation: float) -> float:
    """Flatten a disc at the authored site anchor to the mission's `site.y`.

    The full-flat radius clears the largest site model footprint (half-diagonal ~11 m) with margin;
    the keepout rectangles are construction exclusions, not the pad.
    """
    m = 1.0 - smooth(15.0, 26.0, math.hypot(x - site[0], z - site[1]))
    return h * (1.0 - m) + elevation * m


# Site anchors and pad elevations, mirrored from AUTHORED_SITES (src/model/defs/sites.ts) and the
# `MissionSite.y` of every mission that uses the field. `tests/geographic-heightfields.test.ts` pins
# the pad against the real anchor, so a drift in either place fails CI.
QUIPAIPAN_SITE = (166.4, 174.1333)  # cuscoIncaPoint(124.8, 130.6)
QUIPAIPAN_Y = 5.0
LIMA_Y = 5.6
ARICA_SITE = (179.7333, 97.3333)  # aricaPoint(134.8, 73)
CALLAO_Y = 4.0
CHANCA_SITE = (179.84, 97.28)  # chancaPoint(112.4, 60.8)
VILCABAMBA_Y = 5.0
# The court's works (src/model/defs/vilcabambaWorks.ts): the galgas parapet on the slope north of the refuge,
# levelled as a terrace cut into it, and the cargo ramada by the south gate.
VILCABAMBA_GALGAS = (172.0, 77.0)
VILCABAMBA_GALGAS_Y = 9.0
VILCABAMBA_FARDOS = (164.0, 122.0)
VILCABAMBA_FARDOS_Y = 6.2

Height = Callable[[float, float], float]
Paint = Callable[[Height, float, float], tuple[float, float, float, float]]


def slope_at(h: Height, x: float, z: float, step: float = 2.0) -> float:
    dx = (h(x + step, z) - h(x - step, z)) / (2 * step)
    dz = (h(x, z + step) - h(x, z - step)) / (2 * step)
    return math.hypot(dx, dz)


def mottle(x: float, z: float) -> float:
    return 0.85 + 0.3 * (0.5 + 0.5 * math.sin(x * 0.11 + 1.3) * math.sin(z * 0.09 + 0.4))


def normalize(weights: tuple[float, float, float, float]) -> tuple[float, float, float, float]:
    total = max(1e-6, sum(weights))
    return tuple(max(0.0, w) / total for w in weights)  # type: ignore[return-value]


def paint_highland(h: Height, x: float, z: float) -> tuple[float, float, float, float]:
    """Puna grass on the flats, bare rock on the slopes and summits (Quipaipan, Cusco).

    The weights are zone-dominant on purpose: the game reads `grass > 0.6` to place groves and
    `rock > 0.6` / `sand > 0.45` to keep trees off cliffs and beaches (`WorldViewDecor.treeless`).
    """
    elevation = h(x, z)
    slope = slope_at(h, x, z)
    rock = max(smooth(0.26, 0.5, slope), smooth(7.4, 8.8, elevation))
    mottle_v = mottle(x, z)
    grass = (1.0 - rock) * 0.9 * mottle_v
    dirt = (1.0 - rock) * 0.14
    sand = (1.0 - rock) * 0.03
    return normalize((grass, dirt, sand, rock))


def paint_sierra(h: Height, x: float, z: float) -> tuple[float, float, float, float]:
    """The Mantaro in the dry season: pasture and stubble on the floor, gravel banks, ichu and rock above."""
    elevation = h(x, z)
    slope = slope_at(h, x, z)
    rock = max(smooth(0.28, 0.5, slope), 0.72 * smooth(11.0, 15.5, elevation))
    wash = math.exp(-((path_distance(x, z, MANTARO) / 11.0) ** 2)) * (1.0 - rock)
    valley = 1.0 - smooth(6.0, 9.5, elevation)
    grass = (1.0 - rock - wash) * (0.5 + 0.34 * valley) * mottle(x, z)
    sand = 0.7 * wash
    dirt = max(0.0, 1.0 - rock - grass - sand)
    return normalize((grass, dirt, sand, rock))


def paint_coastal_city(
    h: Height, x: float, z: float, city: tuple[float, float], river: bool = True, oasis: float = 0.85
) -> tuple[float, float, float, float]:
    """Irrigated green plain, urban dirt, gravel beach and rocky hills (Lima, Callao).

    `oasis` is how much of the non-beach plain reads green: the Lima valley is an oasis (groves grow
    where `grass > 0.6`), while the Callao sand plain stays dry like the base Arica field.
    """
    elevation = h(x, z)
    slope = slope_at(h, x, z)
    rock = max(smooth(0.28, 0.55, slope), smooth(8.0, 11.0, elevation))
    beach = 1.0 - smooth(WATER + 0.15, WATER + 1.6, elevation)
    urban = 1.0 - smooth(16.0, 40.0, math.hypot(x - city[0], z - city[1]))
    river_band = math.exp(-((z - rimac_z(x)) / 22.0) ** 2) if river else 0.0
    green = max(river_band, oasis * (1.0 - beach))
    free = 1.0 - rock
    grass = free * 0.9 * green
    dirt = free * 0.7 * urban * (1.0 - green)
    sand = free * max(0.8 * beach, 0.55 * (1.0 - green))
    return normalize((grass, dirt, sand, rock))


def urubamba_x(z: float) -> float:
    """Chontabamba/Urubamba centreline on the 320 m field: a wide meander around x=140."""
    return 140.0 + 8.0 * math.sin(z * 0.022 + 0.4) + 3.0 * math.sin(z * 0.05 + 1.3)


# The two crossings of the 320 m mission: the garrison's road to the pucará and the court's escape
# road. The mission's roads cross the river inside these reaches; tests pin the crossing against them.
VILCABAMBA_FORDS = ((140.0, 14.0), (178.0, 14.0))


def paint_cloud_forest(h: Height, x: float, z: float) -> tuple[float, float, float, float]:
    """Cloud-forest valley: green walls, a bare gravel floor and the wet Urubamba banks.

    The valley floor and the river bar are kept open (`treeless` fires on sand > 0.45 and on marsh), so
    the painted green — and therefore the groves, which grow where `grass > 0.6` — sits on the slopes
    where a closed canopy can read as the valley wall.
    """
    elevation = h(x, z)
    slope = slope_at(h, x, z)
    rock = max(smooth(0.30, 0.55, slope), smooth(13.0, 17.0, elevation))
    floor = 1.0 - smooth(5.0, 6.4, elevation)
    bank = max(math.exp(-((x - urubamba_x(z)) / 12.0) ** 2), 1.0 - smooth(2.3, 3.2, elevation))
    free = 1.0 - rock
    grass = free * (1.0 - floor) * 0.94
    sand = free * max(0.8 * bank, 0.22 * floor * (1.0 - bank))
    dirt = max(0.0, 1.0 - rock - grass - sand)
    return normalize((grass, dirt, sand, rock))


def quipaipan_wash(x: float, z: float) -> float:
    """Dry arroyo mask (0..1): one incision, carved and painted from the same shape."""
    return math.exp(-((z - 128.0) / 7.0) ** 2) * smooth(36, 60, x) * (1 - smooth(190, 220, x))


def quipaipan(x: float, z: float) -> float:
    h = 5.0 + 0.22 * noise(x, z)
    h += 3.4 * (1.0 - smooth(0.0, 1.0, math.hypot((x - 78) / 40, (z - 178) / 34)))
    h += 2.6 * (1.0 - smooth(0.0, 1.0, math.hypot((x - 184) / 46, (z - 74) / 38)))
    # A dry arroyo cuts the pampa: the only incision on an otherwise open puna floor.
    h -= quipaipan_wash(x, z) * 2.4
    h += smooth(224, 256, z) * 7 + smooth(232, 256, x) * 6
    return site_pad(max(2.7, h), x, z, QUIPAIPAN_SITE, QUIPAIPAN_Y)


def paint_pampa(h: Height, x: float, z: float) -> tuple[float, float, float, float]:
    """Puna grass, plus the gravel bed of the dry arroyo (Quipaipan)."""
    grass, dirt, sand, rock = paint_highland(h, x, z)
    wash = quipaipan_wash(x, z)
    free = 1.0 - rock
    sand = min(free, sand + free * 0.6 * wash)
    grass = max(0.0, free - dirt - sand - rock)
    return normalize((grass, dirt, sand, rock))


# El cerco de Lima on its own 320 m valley (src/model/defs/lima1821Valley.ts holds the same places).
LIMA_1821_SITE = (176.0, 150.0)
LIMA_1821_FORT = (50.0, 174.0)
# Where the Rimac can be crossed: Bocanegra, the bridge of Lima and the road to Late.
LIMA_1821_FORDS = (74.0, 176.0, 272.0)
# Low hills: (x, z, radius, rise): San Lorenzo, El Pino and the heights of Monterrico.
LIMA_1821_HILLS = ((118.0, 72.0, 20.0, 3.6), (228.0, 236.0, 14.0, 1.6), (282.0, 214.0, 20.0, 3.4))


def lima1821_coast(z: float) -> float:
    """Shoreline: straight past the Callao, then bending south-east to Chorrillos."""
    return 24.0 + 92.0 * smooth(196.0, 316.0, z)


def lima1821(x: float, z: float) -> float:
    shore = lima1821_coast(z)
    h = 4.8 + 0.3 * noise(x, z, 0.2)
    h = 0.7 + (h - 0.7) * smooth(shore - 2.0, shore + 14.0, x)
    sea = 1.0 - smooth(shore - 8.0, shore + 2.0, x)
    h = h * (1.0 - sea) + 0.4 * sea
    for hx, hz, radius, rise in LIMA_1821_HILLS:
        h += rise * (1.0 - smooth(0.0, 1.0, math.hypot(x - hx, z - hz) / radius))
    # The Andes close the east, open at the Rimac and at the Lurin valley (the Cieneguilla).
    gap = max(1.0 - smooth(12.0, 30.0, abs(z - 128.0)), 1.0 - smooth(12.0, 30.0, abs(z - 252.0)))
    h += smooth(286.0, 320.0, x) * (11.0 + 2.2 * math.sin(z * 0.1 + 0.7)) * (1.0 - gap)
    h += smooth(18.0, 0.0, z) * (4.0 + math.sin(x * 0.11)) * smooth(150.0, 190.0, x)
    fort = 1.0 - smooth(25.0, 36.0, math.hypot(x - LIMA_1821_FORT[0], z - LIMA_1821_FORT[1]))
    h = h * (1.0 - fort) + 4.0 * fort
    # A ford is a gravel bar above the wading margin of the path grid, with banks low enough to walk down (tests/lima-1821-played.test.ts).
    bar = max(1.0 - smooth(9.0, 16.0, abs(x - ford)) for ford in LIMA_1821_FORDS)
    mask = (1.0 - smooth(2.5, 6.5 + 7.0 * bar, abs(z - rimac_z(x)))) * smooth(26.0, 38.0, x)
    h = h * (1.0 - mask) + min(h, 1.0 + 2.0 * bar) * mask
    return site_pad(max(0.3, h), x, z, LIMA_1821_SITE, LIMA_Y)


# La Gran Rebelion on its own 320 m map (src/model/defs/tupacValley.ts holds the same places).
TUPAC_CUSCO = (84.0, 104.0)
TUPAC_CUSCO_Y = 6.0
TUPAC_BRIDGE = (88.0, 258.0)
# Where the Vilcanota can be waded, by z.
TUPAC_FORDS = ((156.0, 12.0),)
VILCANOTA = (
    (320.0, 262.0), (300.0, 246.0), (285.0, 228.0), (274.0, 208.0), (267.0, 180.0),
    (263.0, 150.0), (262.0, 110.0), (257.0, 70.0), (251.0, 30.0), (247.0, 0.0),
)  # fmt: skip
APURIMAC = (
    (184.0, 320.0), (154.0, 298.0), (126.0, 276.0), (106.0, 262.0), (88.0, 258.0),
    (70.0, 258.0), (40.0, 246.0), (0.0, 214.0),
)  # fmt: skip
# Flattened grounds: (x, z, full radius, outer radius, height). Picchu, Sangarara, Pomacanchi, the obraje, Acomayo,
# Acos, Tungasuca and the wall of Combapata.
TUPAC_FLATS = (
    (96.0, 40.0, 17.0, 34.0, 11.0),
    (196.0, 130.0, 24.0, 38.0, 6.4),
    (186.0, 182.0, 11.0, 20.0, 6.0),
    (154.0, 208.0, 15.0, 24.0, 5.8),
    (122.0, 172.0, 10.0, 18.0, 6.0),
    (106.0, 222.0, 10.0, 18.0, 5.6),
    (246.0, 264.0, 22.0, 34.0, 5.4),
    (238.0, 208.0, 18.0, 26.0, 5.2),
)


def path_distance(x: float, z: float, path: tuple[tuple[float, float], ...]) -> float:
    return min(segment_distance(x, z, a, b) for a, b in zip(path, path[1:]))


def tupac(x: float, z: float) -> float:
    h = 5.4 + 0.7 * noise(x * 0.8, z * 0.8, 1.9)
    # The hills over the Cusco (Picchu, Sacsayhuaman) rise north of the city; the climb is on their eastern side.
    ridge = (1.0 - smooth(46.0, 82.0, z)) * smooth(14.0, 44.0, x) * (1.0 - smooth(112.0, 178.0, x))
    h += 5.2 * ridge
    # The spur between Pomacanchi and the Vilcanota that narrows the valley at Combapata.
    h += 9.0 * (1.0 - smooth(0.0, 1.0, math.hypot((x - 200.0) / 17.0, (z - 214.0) / 22.0)))
    # The puna between the Cusco and Acomayo, and the heights over Pilpinto.
    h += 4.0 * (1.0 - smooth(0.0, 1.0, math.hypot((x - 34.0) / 40.0, (z - 176.0) / 34.0)))
    h += 3.4 * (1.0 - smooth(0.0, 1.0, math.hypot((x - 150.0) / 26.0, (z - 128.0) / 18.0)))
    for fx, fz, inner, outer, level in TUPAC_FLATS:
        m = 1.0 - smooth(inner, outer, math.hypot(x - fx, z - fz))
        h = h * (1.0 - m) + level * m
    # Cordilleras close the map: Ausangate's side to the east, the far bank of the Apurimac to the south-west.
    h += smooth(284.0, 316.0, x) * (1.0 - smooth(196.0, 236.0, z)) * (12.0 + 2.6 * math.sin(z * 0.09))
    h += smooth(16.0, 0.0, z) * (5.0 + 1.6 * math.sin(x * 0.08)) * (1.0 - smooth(214.0, 236.0, x))
    h += smooth(30.0, 4.0, x) * (5.0 + 1.4 * math.sin(z * 0.07)) * (1.0 - smooth(180.0, 206.0, z))
    m = 1.0 - smooth(34.0, 58.0, math.hypot(max(0.0, abs(x - TUPAC_CUSCO[0]) - 30.0), z - TUPAC_CUSCO[1]))
    h = h * (1.0 - m) + TUPAC_CUSCO_Y * m
    # The Vilcanota, with a gravel bar where the road crosses; the Apurimac in its gorge, crossed by one bridge.
    bar = max(1.0 - smooth(half - 3.0, half + 4.0, abs(z - fz)) for fz, half in TUPAC_FORDS)
    mask = 1.0 - smooth(3.0, 8.0 + 6.0 * bar, path_distance(x, z, VILCANOTA))
    h = h * (1.0 - mask) + min(h, 1.0 + 2.0 * bar) * mask
    deck = 1.0 - smooth(2.6, 4.2, abs(x - TUPAC_BRIDGE[0]))
    mask = 1.0 - smooth(4.0, 11.0, path_distance(x, z, APURIMAC))
    h = h * (1.0 - mask) + min(h, 0.8 + 2.4 * deck) * mask
    return max(0.3, h)


# La Junta del Cusco on its own 320 m map (src/model/defs/juntaValley.ts holds the same places).
JUNTA_CUSCO = (92.0, 62.0)
# One river: the Umachiri coming south and the Llalli going west.
JUNTA_RIVER = (
    (260.0, 0.0), (257.0, 60.0), (254.0, 110.0), (253.0, 150.0), (250.0, 184.0), (243.0, 208.0), (231.0, 226.0),
    (213.0, 239.0), (190.0, 246.0), (166.0, 251.0), (150.0, 264.0), (142.0, 290.0), (138.0, 320.0),
)  # fmt: skip
# Where it can be waded: (x, z, half length along the river).
JUNTA_BARS = ((190.0, 246.0, 11.0), (251.0, 176.0, 9.0), (254.0, 126.0, 9.0))
# Flattened grounds: (x, z, full radius, outer radius, height). The barracks, the Junta's house, the foundry, Chinchero,
# La Apacheta, the gap, the line of Umachiri, the heights behind it, the knoll, the crags and the headwaters.
JUNTA_FLATS = (
    (92.0, 118.0, 20.0, 32.0, 6.0),
    (46.0, 128.0, 18.0, 30.0, 6.0),
    (76.0, 154.0, 14.0, 24.0, 5.8),
    (20.0, 70.0, 11.0, 20.0, 6.8),
    (72.0, 240.0, 30.0, 46.0, 6.2),
    (130.0, 204.0, 9.0, 18.0, 6.6),
    (190.0, 226.0, 12.0, 24.0, 4.2),
    (176.0, 188.0, 11.0, 25.0, 8.6),
    (224.0, 210.0, 7.0, 17.0, 6.6),
    (194.0, 288.0, 18.0, 30.0, 4.6),
    (234.0, 126.0, 10.0, 20.0, 4.6),
)
# The marshes on the far bank, where the column bogs down.
JUNTA_MARSH = (266.0, 234.0)


def junta(x: float, z: float) -> float:
    h = 4.8 + 0.6 * noise(x * 0.8, z * 0.8, 3.1)
    # The basin of the Cusco stands a little higher than the plain of the south-east.
    h += 1.0 * (1.0 - smooth(150.0, 196.0, x)) * (1.0 - smooth(150.0, 190.0, z))
    # The cordillera between Arequipa's side and the plain, open only at the gap.
    spine = 126.0 + 7.0 * math.sin(z * 0.045)
    gap = 1.0 - smooth(9.0, 26.0, abs(z - 204.0))
    ridge = (1.0 - smooth(6.0, 27.0, abs(x - spine))) * smooth(160.0, 182.0, z) * (1.0 - gap)
    h += ridge * (10.0 + 2.0 * math.sin(z * 0.13))
    for fx, fz, inner, outer, level in JUNTA_FLATS:
        m = 1.0 - smooth(inner, outer, math.hypot(x - fx, z - fz))
        h = h * (1.0 - m) + level * m
    marsh = 1.0 - smooth(12.0, 24.0, math.hypot((x - JUNTA_MARSH[0]) * 1.1, z - JUNTA_MARSH[1]))
    h = h * (1.0 - marsh) + (2.95 + 0.9 * noise(x * 2.6, z * 2.6, 0.7)) * marsh
    # The mountains that close the map: over the Cusco, to the east, and west of the road to Arequipa.
    h += smooth(18.0, 0.0, z) * (7.0 + 1.6 * math.sin(x * 0.08)) * (1.0 - smooth(226.0, 244.0, x))
    h += smooth(296.0, 320.0, x) * (11.0 + 2.4 * math.sin(z * 0.09))
    h += smooth(24.0, 2.0, x) * (7.0 + 1.4 * math.sin(z * 0.07)) * smooth(156.0, 186.0, z)
    h += smooth(18.0, 2.0, x) * 5.0 * (1.0 - smooth(28.0, 48.0, z))
    m = 1.0 - smooth(34.0, 58.0, math.hypot(max(0.0, abs(x - JUNTA_CUSCO[0]) - 30.0), z - JUNTA_CUSCO[1]))
    h = h * (1.0 - m) + 6.0 * m
    bar = max(1.0 - smooth(half - 3.0, half + 4.0, math.hypot(x - bx, z - bz)) for bx, bz, half in JUNTA_BARS)
    mask = 1.0 - smooth(3.0, 8.0 + bar, path_distance(x, z, JUNTA_RIVER))
    # The bars stay under water, a metre deep in the March flood: they are waded, never walked dry.
    h = h * (1.0 - mask) + min(h, 0.7 + 0.95 * bar) * mask
    return max(0.3, h)


def paint_puna(
    h: Height,
    x: float,
    z: float,
    flats: tuple[tuple[float, float, float, float, float], ...] = TUPAC_FLATS,
    cusco: tuple[float, float] = TUPAC_CUSCO,
) -> tuple[float, float, float, float]:
    """High grassland between two rivers: ichu on the flats, rock on the slopes, trodden earth in the towns."""
    elevation = h(x, z)
    slope = slope_at(h, x, z)
    rock = max(smooth(0.26, 0.5, slope), 0.55 * smooth(9.4, 12.0, elevation))
    bank = 1.0 - smooth(WATER + 0.3, WATER + 1.9, elevation)
    trodden = max(1.0 - smooth(0.35 * outer, outer, math.hypot(x - fx, z - fz)) for fx, fz, _, outer, _ in flats)
    city = 1.0 - smooth(20.0, 44.0, math.hypot(max(0.0, abs(x - cusco[0]) - 30.0), z - cusco[1]))
    earth = max(0.75 * trodden, 0.9 * city)
    free = 1.0 - rock
    sand = free * 0.8 * bank
    grass = free * (1.0 - bank) * (1.0 - earth) * 0.95 * mottle(x, z)
    dirt = max(0.0, 1.0 - rock - sand - grass)
    return normalize((grass, dirt, sand, rock))


# Los reductos on its own 320 m map (src/model/defs/mirafloresValley.ts holds the same places).
MIRAFLORES_RAVINE = (
    (48.0, 230.0), (84.0, 226.0), (118.0, 230.0), (160.0, 238.0), (206.0, 236.0), (258.0, 226.0), (320.0, 214.0),
)  # fmt: skip
# Where the steep western ravine can be walked across: (x, half width).
MIRAFLORES_RAMP = (86.0, 7.0)
MIRAFLORES_VILLAGE = (98.0, 100.0)
MIRAFLORES_BARRANCO = (104.0, 290.0)


def miraflores_ravine(x: float, z: float) -> float:
    return min(segment_distance(x, z, a, b) for a, b in zip(MIRAFLORES_RAVINE, MIRAFLORES_RAVINE[1:]))


def miraflores_cliff(z: float) -> float:
    """The foot of the cliff: the beach lies west of it and the plateau some twelve metres east."""
    return 40.0 + 3.0 * math.sin(z * 0.035 + 0.8) + 1.5 * math.sin(z * 0.11)


def miraflores(x: float, z: float) -> float:
    """The cliff over the sea, a flat plain of fields, and the ravine that runs into the dry bed of the Surco."""
    plain = 8.4 + 0.22 * noise(x, z, 0.9) + 0.5 * smooth(180, 320, x)
    d = miraflores_ravine(x, z)
    # Deep and steep by the sea, a wide shallow bed of pebbles inland.
    inland = max(smooth(104.0, 132.0, x), 1.0 - smooth(MIRAFLORES_RAMP[1], MIRAFLORES_RAMP[1] + 9.0, abs(x - MIRAFLORES_RAMP[0])))
    depth = 4.6 - 3.1 * inland
    half = 7.0 + 6.0 * inland
    plain -= depth * (1.0 - smooth(half * 0.3, half, d))
    foot = miraflores_cliff(z)
    beach = 0.4 + 2.4 * smooth(foot - 16.0, foot - 3.0, x)
    rise = smooth(foot, foot + 11.0, x)
    return max(0.3, beach * (1.0 - rise) + plain * rise)


def paint_miraflores(h: Height, x: float, z: float) -> tuple[float, float, float, float]:
    """Dry January fields with green plots, trodden earth on the line, pebbles in the bed, bare cliff."""
    slope = slope_at(h, x, z)
    foot = miraflores_cliff(z)
    rock = max(smooth(0.3, 0.55, slope), 0.0)
    beach = 1.0 - smooth(foot - 1.0, foot + 5.0, x)
    bed = 1.0 - smooth(4.0, 9.0, miraflores_ravine(x, z))
    urban = max(
        1.0 - smooth(18.0, 38.0, math.hypot(x - cx, z - cz)) for cx, cz in (MIRAFLORES_VILLAGE, MIRAFLORES_BARRANCO)
    )
    line = 1.0 - smooth(6.0, 17.0, abs(z - 168.0))
    # Fields: long plots, some sown and some fallow.
    plot = 0.5 + 0.5 * math.sin(math.floor((x + 0.3 * z) / 23.0) * 2.4 + math.floor((z - 0.2 * x) / 31.0) * 4.1)
    open_ground = (1.0 - rock) * (1.0 - beach) * (1.0 - bed)
    green = open_ground * (1.0 - urban) * (1.0 - 0.85 * line)
    grass = green * (0.35 + 0.6 * plot)
    dirt = open_ground * (0.9 * urban + 0.8 * line) + green * (0.65 - 0.6 * plot)
    sand = (1.0 - rock) * max(beach, bed) + open_ground * 0.08
    return normalize((grass, dirt, sand, rock))


def callao(x: float, z: float) -> float:
    h = 3.5 + 0.28 * noise(x, z, 2.6)
    # The open sea west of the map plus the bay of Callao, which reaches the fortress terrace so the
    # maritime setting reads in the fortress frame. The siege camp and both battery sites stay dry.
    bay = 1.0 - smooth(26.0, 48.0, x + (z - 96) * 0.18)
    bight = 1.0 - smooth(0.0, 1.0, math.hypot((x - 110.0) / 75.0, (z - 80.0) / 65.0))
    # The bay mouth: without it the bight was a closed lagoon behind a ~27 m bar, so the fortress looked
    # inland and the squadron had no port to blockade. This ellipse opens south-west onto the Pacific
    # (tests/geographic-heightfields.test.ts floods the sampled grid and requires a single water body) and
    # leaves a dry east shore beside the fort for the blockade battery.
    mouth = 1.0 - smooth(0.0, 1.0, math.hypot((x - 62.0) / 50.0, (z - 106.0) / 30.0))
    bay = max(bay, bight, mouth)
    h = h * (1.0 - bay) + 0.4 * bay
    # San Lorenzo: the low island that shelters the bay (un-normalised metres, so it stays an islet).
    island = 1.0 - smooth(9.0, 14.0, math.hypot(x - 30, z - 122))
    h = h * (1.0 - island) + 2.9 * island
    # The Real Felipe terrace sits east of the bay, on the same pad elevation as the Arica fort.
    terrace = smooth(150.0, 170.0, x) * (1.0 - smooth(206.0, 222.0, x))
    terrace *= smooth(52.0, 72.0, z) * (1.0 - smooth(150.0, 170.0, z))
    h = h * (1.0 - terrace) + 4.0 * terrace
    h += smooth(226.0, 256.0, x) * 7.5
    h += smooth(238.0, 256.0, z) * 4.5
    # The hillock beside the Santa Rosa where the Caracas dug in on 7 January 1826 (`REAL_FELIPE_HUACA`).
    h += 2.8 * math.exp(-(((x - 160.0) ** 2 + (z - 141.0) ** 2) / (2 * 7.0**2)))
    return site_pad(max(0.4, h), x, z, ARICA_SITE, CALLAO_Y)


# La quebrada on its own 320 m map (src/model/defs/tarapacaValley.ts holds the same places).
TARAPACA_STREAM = (
    (262.0, 0.0), (246.0, 40.0), (224.0, 88.0), (200.0, 134.0), (174.0, 180.0), (146.0, 222.0), (120.0, 260.0), (96.0, 298.0),
)  # fmt: skip
TARAPACA_VILLAGE = (178.0, 128.0)
# The ways up the western wall: foot on the floor, top on the pampa, half width.
TARAPACA_WAYS = (
    ((153.0, 180.0), (116.0, 160.0), 6.0),  # the cuesta of Visagra
    ((224.0, 68.0), (188.0, 52.0), 6.0),  # past Quillahuasa
    ((132.0, 224.0), (98.0, 206.0), 4.5),  # the gully of San Lorenzo
)
TARAPACA_FLOOR = 4.6


def tarapaca_stream(x: float, z: float) -> float:
    """Signed metres from the stream: positive on the west bank."""
    d = min(segment_distance(x, z, a, b) for a, b in zip(TARAPACA_STREAM, TARAPACA_STREAM[1:]))
    # The valley runs from the north-east to the south-west: which bank follows from its general line.
    a, b = min(zip(TARAPACA_STREAM, TARAPACA_STREAM[1:]), key=lambda s: segment_distance(x, z, *s))
    side = (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0])
    return d if side > 0 else -d


def tarapaca(x: float, z: float) -> float:
    """A dry pampa cut by a sunken green valley: sheer walls, three ways up them and an open mouth in the south."""
    side = tarapaca_stream(x, z)
    # The floor widens into the terrace of the village.
    near = 1.0 - smooth(20.0, 52.0, math.hypot(x - TARAPACA_VILLAGE[0], z - TARAPACA_VILLAGE[1]))
    west = 18.0 + 28.0 * near + 1.8 * math.sin(z * 0.085) + 1.1 * math.sin(z * 0.21 + 1.0)
    floor = TARAPACA_FLOOR + 0.12 * noise(x, z, 1.3) + 0.4 * smooth(4.0, 14.0, abs(side))
    pampa = 14.2 + 0.35 * noise(x, z, 0.7) + 1.2 * smooth(90.0, 0.0, z)
    if side >= 0:
        rise = smooth(west, west + 8.0, side)
        # Huarasiña: the walls die away and the valley runs out on the plain.
        mouth = smooth(236.0, 292.0, z)
        if mouth > 0:
            open_rise = smooth(west - 4.0, west + 62.0, side)
            rise = rise * (1.0 - mouth) + open_rise * mouth
        h = floor + (pampa - floor) * rise
        for foot, top, half in TARAPACA_WAYS:
            dx, dz = top[0] - foot[0], top[1] - foot[1]
            length = math.hypot(dx, dz)
            along = ((x - foot[0]) * dx + (z - foot[1]) * dz) / length
            across = abs((x - foot[0]) * dz - (z - foot[1]) * dx) / length
            on = (1.0 - smooth(half, half + 5.0, across)) * smooth(-6.0, 0.0, along) * (1.0 - smooth(length, length + 6.0, along))
            grade = floor + (pampa - floor) * max(0.0, min(1.0, along / length))
            h = h * (1.0 - on) + grade * on
    else:
        e = 19.0 + 2.2 * math.sin(z * 0.07 + 2.0) + 1.2 * math.sin(z * 0.19)
        # The hills of the east bank: Cerro Redondo and its neighbours, out of everyone's reach.
        hill = 17.5 + 3.0 * math.sin(x * 0.045 + 0.6) * math.sin(z * 0.05 + 1.0) + 0.5 * noise(x, z, 2.2)
        h = floor + (hill - floor) * smooth(e, e + 12.0, -side)
    # The bed of the stream.
    h -= 0.5 * (1.0 - smooth(0.8, 3.2, abs(side)))
    pad = 1.0 - smooth(20.0, 30.0, math.hypot(x - TARAPACA_VILLAGE[0], (z - TARAPACA_VILLAGE[1]) * 1.2))
    return h * (1.0 - pad) + 5.0 * pad


def paint_tarapaca(h: Height, x: float, z: float) -> tuple[float, float, float, float]:
    """Bare gravel above, sheer rock walls, and crops along the water below."""
    slope = slope_at(h, x, z)
    side = tarapaca_stream(x, z)
    rock = smooth(0.3, 0.6, slope)
    low = 1.0 - smooth(6.4, 8.0, h(x, z))
    village = 1.0 - smooth(15.0, 27.0, math.hypot(x - TARAPACA_VILLAGE[0], (z - TARAPACA_VILLAGE[1]) * 1.3))
    patches = 0.5 + 0.5 * math.sin(x * 0.13 + z * 0.05) * math.sin(z * 0.11 - x * 0.04)
    green = low * (1.0 - rock) * (1.0 - village) * (1.0 - smooth(284.0, 306.0, z))
    grass = green * (0.62 + 0.38 * patches) * (1.0 - 0.5 * smooth(12.0, 22.0, abs(side)))
    bed = low * (1.0 - smooth(1.0, 3.5, abs(side)))
    grass *= 1.0 - 0.7 * bed
    rest = 1.0 - rock - grass * (1.0 - rock)
    sand = max(0.0, rest) * (0.45 + 0.2 * noise(x, z, 1.9) + 0.3 * bed)
    return normalize((grass * (1.0 - rock), max(0.0, rest - sand), sand, rock))


def vilcabamba(x: float, z: float) -> float:
    """Cloud-forest valley at 320 m: the refuge terrace, the pucará spur and the long escape corridor.

    The historical core (refuge, Huayna Pucará's galgas, the court's ramada) keeps its authored
    positions; the map grows around it instead of stretching it. The south-west stays low for the
    withdrawal and the north-east keeps the expedition's approach.
    """
    h = 5.0 + 0.3 * noise(x, z, 2.1)
    # West wall (opening into the south-west escape corridor) and east wall behind the approach.
    # Long wavelengths keep every cell under MAX_WALKABLE_SLOPE while the valley reads enclosed.
    h += 11.0 * smooth(74, 22, x) * (1.0 - smooth(190, 250, z))
    h += 10.0 * (0.5 + 0.5 * math.sin(x * 0.024 + 1.1)) * smooth(250, 300, x)
    h += 2.0 * (0.5 + 0.5 * math.sin(z * 0.022 + 0.3))
    # The pucará spur: high ground west of the expedition's road, where the galgas terrace is cut.
    h += 4.2 * (1.0 - smooth(0.0, 1.0, math.hypot((x - 168.0) / 44.0, (z - 84.0) / 34.0)))
    # The road from the expedition's camp is cut into the spur, so the crest stands above the men who
    # climb it. The cut fades out inside the refuge's pad, which keeps its own level.
    road = math.exp(-((segment_distance(x, z, (210.0, 60.0), (176.0, 84.0)) / 10.0) ** 2))
    h -= 2.6 * road * smooth(0.0, 1.0, math.hypot((x - 180.0) / 18.0, (z - 97.0) / 18.0))
    # Rims: the valley closes north and south, but the south-west stays low for the withdrawal.
    h += smooth(300, 320, z) * (6.0 + 3.0 * smooth(120, 200, x))
    h += smooth(0, 22, 22 - z) * 6.0 + smooth(0, 20, 20 - x) * 5.0
    # The river: a wet channel with two shallow fords where the mission roads cross. It widens
    # downstream, where the Chontabamba reaches the Urubamba the court follows.
    cx = urubamba_x(z)
    shoulder = math.exp(-((x - cx) / 24.0) ** 2)
    h = h * (1.0 - shoulder) + 3.9 * shoulder
    width = 7.0 + 3.0 * smooth(150, 230, z)
    channel = math.exp(-((x - cx) / width) ** 2)
    ford = max(smooth(hw + 3.0, hw - 5.0, abs(z - fz)) for fz, hw in VILCABAMBA_FORDS)
    bed = 0.7 + 1.2 * ford
    h = h * (1.0 - channel) + bed * channel
    h = site_pad(max(0.9, h), x, z, CHANCA_SITE, VILCABAMBA_Y)
    # The works' pads go over the site pad: the galgas terrace sits on the spur's rim.
    for (px, pz), y, (hx, hz) in ((VILCABAMBA_GALGAS, VILCABAMBA_GALGAS_Y, (8.0, 4.5)),
                                  (VILCABAMBA_FARDOS, VILCABAMBA_FARDOS_Y, (5.0, 5.0))):
        pad = (1.0 - smooth(hx, hx + 5.0, abs(x - px))) * (1.0 - smooth(hz, hz + 4.0, abs(z - pz)))
        h = h * (1.0 - pad) + y * pad
    return h


# The Mantaro valley of 1882 on its own 320 m map (src/model/defs/brenaValley.ts holds the same places).
MANTARO = (
    (0.0, 88.0), (36.0, 94.0), (74.0, 112.0), (104.0, 140.0), (120.0, 164.0), (129.0, 194.0),
    (131.0, 214.0), (127.0, 240.0), (114.0, 272.0), (102.0, 298.0), (96.0, 320.0),
)  # fmt: skip
# The one ford, below the hanging bridge of Sicaya: (z centre, half width).
MANTARO_FORD = (214.0, 14.0)
# The road of Sierralumi, from Comas down to the valley, with its height at every bend.
SIERRALUMI = ((282.0, 40.0, 14.0), (256.0, 66.0, 11.5), (238.0, 86.0, 9.5), (214.0, 104.0, 7.4), (190.0, 122.0, 5.4))
BRENA_GULLY = ((226.0, 60.0), (232.0, 74.0), (239.0, 86.0), (250.0, 96.0), (268.0, 106.0), (292.0, 112.0))
# Towns and posts: (x, z, height, flat radius).
BRENA_PADS = (
    (282.0, 40.0, 14.0, 13.0),  # Comas
    (172.0, 134.0, 5.0, 17.0),  # Concepcion
    (166.0, 198.0, 4.8, 15.0),  # Huancayo
    (176.0, 244.0, 5.4, 11.0),  # Pucara
    (194.0, 278.0, 6.6, 11.0),  # Marcavalle
    (88.0, 178.0, 5.0, 12.0),  # Sicaya
    (78.0, 226.0, 5.0, 14.0),  # Chupaca
    (56.0, 34.0, 6.4, 16.0),  # Tarma
    (88.0, 66.0, 10.4, 8.0),  # Tarmatambo
    (106.0, 26.0, 13.4, 9.0),  # San Juan Cruz
    (245.0, 51.0, 18.4, 7.0),  # the ledge of the galgas
)


def path_distance(x: float, z: float, path: tuple[tuple[float, ...], ...]) -> float:
    return min(segment_distance(x, z, a[:2], b[:2]) for a, b in zip(path, path[1:]))  # type: ignore[arg-type]


def sierralumi_road(x: float, z: float) -> tuple[float, float, float]:
    """Metres from the road, its height there, and the side: positive uphill, to the north-west."""
    best = (1e9, 0.0, 0.0)
    for a, b in zip(SIERRALUMI, SIERRALUMI[1:]):
        dx, dz = b[0] - a[0], b[1] - a[1]
        t = max(0.0, min(1.0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)))
        d = math.hypot(x - a[0] - t * dx, z - a[1] - t * dz)
        if d < best[0]:
            best = (d, a[2] + (b[2] - a[2]) * t, dx * (z - a[1]) - dz * (x - a[0]))
    return best


def mantaro(x: float, z: float) -> float:
    """A broad valley between two ranges, a basin for Tarma and a narrow cut under Comas."""
    river = path_distance(x, z, MANTARO)
    h = 4.7 + 0.22 * noise(x, z, 0.7) + 0.5 * smooth(10.0, 40.0, river)
    # The eastern range, open towards Concepcion; it holds the plateau of Comas.
    edge = 204.0 + 5.0 * math.sin(z * 0.045)
    h += (9.0 + 1.2 * math.sin(z * 0.07 + 1.0)) * smooth(edge, edge + 62.0, x)
    # The western range over Sicaya and Chupaca.
    h += (9.5 + 1.0 * math.sin(z * 0.06)) * smooth(62.0, 14.0, x) * smooth(120.0, 160.0, z)
    # The heights of Tayacaja close the south.
    h += 8.5 * smooth(276.0, 312.0, z + 0.12 * (x - 200.0)) * smooth(128.0, 172.0, x)
    # The northern range, and Tarma's basin sunk in it.
    north = smooth(104.0, 70.0, z - 0.18 * (x - 120.0)) * smooth(238.0, 200.0, x)
    basin = 1.0 - smooth(0.55, 1.25, math.hypot((x - 40.0) / 62.0, (z - 36.0) / 30.0))
    h += 7.6 * north * (1.0 - basin) + 1.6 * basin * north
    # The valley of Jauja, the way from the plain up to Tarmatambo.
    way = 1.0 - smooth(6.0, 22.0, min(segment_distance(x, z, (150.0, 112.0), (118.0, 82.0)), segment_distance(x, z, (118.0, 82.0), (88.0, 66.0))))
    along = max(0.0, min(1.0, (150.0 - x) / 62.0))
    h = h * (1.0 - way) + (5.2 + 5.2 * along) * way
    # The knolls over Concepcion: Piedra Parada to the north, El Leon to the south.
    h += 4.6 * math.exp(-(((x - 178.0) / 11.0) ** 2 + ((z - 104.0) / 8.0) ** 2))
    h += 4.4 * math.exp(-(((x - 180.0) / 11.0) ** 2 + ((z - 165.0) / 8.0) ** 2))
    # Sierralumi: the road is a shelf, with the slope over it and the drop beside it.
    d, road, side = sierralumi_road(x, z)
    near = smooth(196.0, 214.0, x) * (1.0 - smooth(246.0, 276.0, x + 0.7 * (40.0 - z)))
    if side > 0:
        up = smooth(5.0, 11.0, d) * (1.0 - smooth(26.0, 52.0, d)) * smooth(232.0, 242.0, x)
        h += 7.0 * up * near
    else:
        h -= 3.4 * smooth(4.5, 10.0, d) * (1.0 - smooth(24.0, 46.0, d)) * near * smooth(222.0, 236.0, x)
    shelf = (1.0 - smooth(4.0, 7.5, d)) * smooth(186.0, 200.0, x)
    h = h * (1.0 - shelf) + road * shelf
    gully = path_distance(x, z, BRENA_GULLY)
    h -= 1.0 * (1.0 - smooth(1.2, 4.5, gully)) * smooth(3.0, 6.0, d)
    for px, pz, y, r in BRENA_PADS:
        m = 1.0 - smooth(r, r + 11.0, math.hypot(x - px, z - pz))
        # The ledge hangs over the road: its pad must not spill onto it.
        if (px, pz) == (245.0, 51.0):
            m *= smooth(6.0, 11.0, d)
        h = h * (1.0 - m) + y * m
    h = max(2.95, h)
    ford = smooth(MANTARO_FORD[1], MANTARO_FORD[1] - 7.0, abs(z - MANTARO_FORD[0]))
    bank = math.exp(-((river / 15.0) ** 2))
    h = h * (1.0 - bank) + min(h, 3.7) * bank
    channel = math.exp(-((river / 6.5) ** 2))
    bed = 0.7 + 1.2 * ford
    return max(0.6, h * (1.0 - channel) + bed * channel)


# La Defensa de Arica: the places of src/model/defs/aricaPlaza.ts. Pads are (x, z, height, flat radius).
ARICA_PADS = (
    (72.0, 220.0, 18.0, 17.0), (150.0, 222.0, 16.0, 11.0), (212.0, 232.0, 13.6, 13.0), (214.0, 180.0, 10.6, 12.0),
    (84.0, 156.0, 4.6, 24.0), (58.0, 100.0, 3.9, 9.0), (56.0, 66.0, 3.9, 8.0), (54.0, 34.0, 3.9, 8.0), (82.0, 72.0, 4.3, 10.0),
)
ARICA_AZAPA = ((320.0, 112.0), (270.0, 104.0), (220.0, 112.0), (170.0, 120.0), (120.0, 116.0), (40.0, 122.0))
# The path from the town to the top of the Morro, with its heights.
ARICA_PATH = ((128.0, 184.0, 5.0), (108.0, 196.0, 11.0), (92.0, 208.0, 17.4), (84.0, 214.0, 18.0))


def arica_coast(z: float) -> float:
    """The beach of the bay, and the headland that juts out south of it."""
    head = math.exp(-(((z - 216.0) / 26.0) ** 2))
    return 45.0 + 2.2 * math.sin(z * 0.045) - 4.0 * head + 12.0 * smooth(244.0, 300.0, z)


def arica_back(x: float) -> float:
    """Height of the long back of the Morro along its spine: headland, hollow, Cerro Gordo, the eastern forts."""
    knots = ((40.0, 18.0), (92.0, 17.6), (114.0, 11.0), (132.0, 13.5), (150.0, 16.0), (180.0, 12.6), (212.0, 13.6), (250.0, 9.6), (290.0, 14.0), (320.0, 15.0))
    if x <= knots[0][0]:
        return knots[0][1]
    for (x0, h0), (x1, h1) in zip(knots, knots[1:]):
        if x <= x1:
            return h0 + (h1 - h0) * smooth(x0, x1, x)
    return knots[-1][1]


def arica(x: float, z: float) -> float:
    """The bay, the plain, the dry valley of Azapa and the Morro, sheer to the sea and long to the east."""
    foot = arica_coast(z)
    plain = 4.3 + 0.16 * noise(x, z, 0.4) + 2.4 * smooth(150.0, 300.0, x)
    # The heights over the north side of Azapa.
    plain += 7.0 * smooth(232.0, 292.0, x) * smooth(120.0, 150.0, z)
    plain += 6.0 * smooth(262.0, 316.0, x) * smooth(92.0, 60.0, z)
    plain -= 1.1 * (1.0 - smooth(4.0, 12.0, path_distance(x, z, ARICA_AZAPA))) * smooth(56.0, 90.0, x)
    # The back: steep on the side of the town, long and even on the south.
    spine = 220.0 + 6.0 * math.sin((x - 60.0) * 0.022)
    side = z - spine
    steep = 1.0 - smooth(120.0, 200.0, x)
    reach = 24.0 + 16.0 * (1.0 - steep) if side < 0 else 58.0
    flat = 14.0 if side < 0 else 20.0
    ridge = 1.0 - smooth(flat, flat + reach, abs(side))
    back = arica_back(x) + 0.3 * noise(x, z, 1.9)
    h = plain + max(0.0, back - plain) * ridge
    # South of it the ground stays high, a bare pampa.
    h = max(h, plain + 2.6 * smooth(236.0, 280.0, z))
    # The knoll of the Ciudadela, below the back.
    h = max(h, plain + (10.6 - plain) * (1.0 - smooth(13.0, 34.0, math.hypot(x - 214.0, z - 180.0))))
    # The path the garrison used, cut in the slope.
    for a, b in zip(ARICA_PATH, ARICA_PATH[1:]):
        dx, dz = b[0] - a[0], b[1] - a[1]
        t = max(0.0, min(1.0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)))
        d = math.hypot(x - a[0] - dx * t, z - a[1] - dz * t)
        m = 1.0 - smooth(3.0, 8.0, d)
        h = h * (1.0 - m) + (a[2] + (b[2] - a[2]) * t) * m
    for px, pz, y, r in ARICA_PADS:
        m = 1.0 - smooth(r, r + 9.0, math.hypot(x - px, z - pz))
        h = h * (1.0 - m) + y * m
    beach = 0.4 + 3.0 * smooth(foot - 15.0, foot + 2.0, x)
    cliff = smooth(180.0, 200.0, z) * (1.0 - smooth(250.0, 285.0, z))
    rise = smooth(foot, foot + 12.0 - 6.0 * cliff, x)
    return max(0.3, beach * (1.0 - rise) + h * rise)


def paint_arica(h: Height, x: float, z: float) -> tuple[float, float, float, float]:
    """Desert: sand on the plain, bare rock on the flanks of the Morro, trodden earth in town and round the works."""
    slope = slope_at(h, x, z)
    rock = smooth(0.26, 0.5, slope)
    worn = max(1.0 - smooth(r * 0.8, r + 12.0, math.hypot(x - px, z - pz)) for px, pz, _, r in ARICA_PADS)
    farms = (1.0 - smooth(9.0, 24.0, path_distance(x, z, ARICA_AZAPA))) * smooth(236.0, 262.0, x)
    high = smooth(8.0, 13.0, h(x, z))
    open_ground = 1.0 - rock
    grass = open_ground * 0.55 * farms
    dirt = open_ground * (0.65 * worn + 0.4 * high * (1.0 - worn) + 0.3 * farms + 0.1 * mottle(x, z))
    sand = open_ground * max(0.1, 1.0 - 0.6 * worn - 0.4 * high - 0.7 * farms)
    return normalize((grass, dirt, sand, rock + 0.15 * high))


# La Independencia on its own 320 m map (src/model/defs/independenceValley.ts holds the same places).
# Flattened grounds: (x, z, height, full radius).
INDEPENDENCE_PADS = (
    (62.0, 34.0, 6.6, 20.0), (40.0, 48.0, 6.6, 8.0), (24.0, 92.0, 7.0, 7.0), (118.0, 22.0, 6.2, 9.0),
    (44.0, 122.0, 5.6, 9.0), (104.0, 122.0, 5.2, 9.0), (144.0, 120.0, 5.2, 26.0), (98.0, 146.0, 5.2, 8.0),
    (214.0, 116.0, 5.6, 14.0), (40.0, 254.0, 9.0, 16.0), (86.0, 250.0, 9.0, 8.0), (138.0, 250.0, 8.6, 11.0),
    (26.0, 302.0, 10.0, 9.0), (176.0, 238.0, 8.2, 16.0), (226.0, 176.0, 8.6, 10.0), (282.0, 256.0, 13.0, 4.5),
)  # fmt: skip
CORPAHUAICO = ((122.0, 178.0), (117.0, 214.0), (109.0, 250.0), (111.0, 292.0), (118.0, 320.0))
CORPAHUAICO_CROSSINGS = ((109.0, 250.0), (111.0, 292.0))
QUINUA_NORTH = ((184.0, 200.0), (222.0, 194.0), (262.0, 192.0), (296.0, 186.0))
QUINUA_SOUTH = ((186.0, 282.0), (228.0, 285.0), (266.0, 284.0), (300.0, 290.0))
QUINUA_CROSSING = (222.0, 194.0)
RANCAS_LAKE = (122.0, 64.0, 40.0, 22.0)
JUNIN_MARSH = (90.0, 103.0)


def ravine(h: float, x: float, z: float, path: tuple[tuple[float, float], ...], floor: float, crossings: tuple[tuple[float, float], ...]) -> float:
    """A cut with walls too steep to walk, except where a way goes down and up again."""
    d = path_distance(x, z, path)
    way = max(1.0 - smooth(4.5, 9.0, abs(z - cz) if abs(path[0][0] - path[-1][0]) < 40.0 else abs(x - cx)) for cx, cz in crossings) if crossings else 0.0
    sheer = 1.0 - smooth(3.0, 8.5, d)
    gentle = 1.0 - max(0.0, min(1.0, (d - 2.0) / 16.0))
    m = sheer * (1.0 - way) + gentle * way
    return h * (1.0 - m) + min(h, floor) * m


def independence(x: float, z: float) -> float:
    """The puna of Junin with its lake, a cordillera, the ravine of Corpahuaico and the pampa of Quinua."""
    h = 5.4 + 0.35 * noise(x * 0.8, z * 0.8, 2.3)
    south = smooth(166.0, 196.0, z)
    h += 3.0 * south
    # The cordillera between the north and the south; the road goes through a gap in the west.
    spine = 172.0 - 18.0 * smooth(150.0, 226.0, x) + 4.0 * math.sin(x * 0.05)
    gap = 1.0 - smooth(6.0, 16.0, abs(x - 34.0))
    h += (1.0 - smooth(4.0, 22.0, abs(z - spine))) * (1.0 - gap) * (11.0 + 2.6 * math.sin(x * 0.09 + 1.0))
    # Hills either side of the strait, the height Bolivar watched from and the hillock that hides the reserve.
    h += 6.0 * (1.0 - smooth(0.0, 1.0, math.hypot((x - 58.0) / 22.0, (z - 146.0) / 14.0)))
    h += 5.0 * (1.0 - smooth(0.0, 1.0, math.hypot((x - 118.0) / 14.0, (z - 142.0) / 10.0)))
    h += 5.5 * (1.0 - smooth(0.0, 1.0, math.hypot((x - 58.0) / 18.0, (z - 98.0) / 13.0)))
    # Around the mine.
    h += smooth(26.0, 4.0, x) * (8.0 + 1.6 * math.sin(z * 0.08)) * (1.0 - smooth(108.0, 128.0, z) * (1.0 - south))
    h += smooth(16.0, 0.0, z) * (6.0 + 1.6 * math.sin(x * 0.08))
    h += smooth(262.0, 306.0, x) * (1.0 - smooth(82.0, 104.0, z)) * 9.0
    # The Condorcunca: one even slope over the pampa, a man can walk down it.
    foot = 266.0 + 1.5 * math.sin(z * 0.07)
    if z > 176.0:
        climb = max(0.0, min(1.0, (x - foot) / 44.0))
        h += climb * 14.5 * smooth(176.0, 204.0, z) + 5.0 * smooth(310.0, 320.0, x)
    # The pampa itself is level.
    flat = (1.0 - smooth(34.0, 42.0, abs(x - 228.0))) * (1.0 - smooth(34.0, 44.0, abs(z - 239.0)))
    h = h * (1.0 - flat) + (8.3 + 0.12 * noise(x, z, 0.4)) * flat
    for px, pz, y, r in INDEPENDENCE_PADS:
        m = 1.0 - smooth(r, r + 9.0, math.hypot(x - px, z - pz))
        h = h * (1.0 - m) + y * m
    h = ravine(h, x, z, CORPAHUAICO, 3.6, CORPAHUAICO_CROSSINGS) if z > 176.0 else h
    if x > 180.0:
        # Shallower as they climb the hill.
        rise = 9.0 * smooth(256.0, 300.0, x)
        h = ravine(h, x, z, QUINUA_NORTH, 3.8 + rise, (QUINUA_CROSSING,))
        h = ravine(h, x, z, QUINUA_SOUTH, 3.8 + rise, ())
        # The gully at the foot of the hill, shallow enough to step into.
        gully = (1.0 - smooth(1.5, 5.0, abs(x - 263.0))) * (1.0 - smooth(32.0, 42.0, abs(z - 238.0)))
        h -= 0.9 * gully
    # The lake, and the marsh that spills from it towards the strait.
    lake = math.hypot((x - RANCAS_LAKE[0]) / RANCAS_LAKE[2], (z - RANCAS_LAKE[1]) / RANCAS_LAKE[3])
    m = 1.0 - smooth(0.82, 1.18, lake + 0.05 * math.sin(x * 0.21) + 0.04 * math.sin(z * 0.33))
    h = h * (1.0 - m) + 1.0 * m
    marsh = 1.0 - smooth(9.0, 17.0, math.hypot((x - JUNIN_MARSH[0]) * 0.9, z - JUNIN_MARSH[1]))
    h = h * (1.0 - marsh) + (2.5 + 0.9 * noise(x * 2.6, z * 2.6, 0.7)) * marsh
    return max(0.3, h)


def paint_independence(h: Height, x: float, z: float) -> tuple[float, float, float, float]:
    """Pale ichu on the puna, wet earth round the lake, rock on the walls, and the dry short grass of Quinua."""
    elevation = h(x, z)
    slope = slope_at(h, x, z)
    rock = max(smooth(0.34, 0.6, slope), 0.5 * smooth(14.0, 19.0, elevation))
    wet = 1.0 - smooth(WATER + 0.2, WATER + 1.7, elevation)
    camps = ((62.0, 34.0, 20.0), (40.0, 48.0, 9.0), (118.0, 22.0, 8.0), (44.0, 122.0, 10.0), (40.0, 254.0, 14.0), (86.0, 250.0, 9.0), (138.0, 250.0, 10.0), (176.0, 238.0, 18.0), (222.0, 238.0, 14.0))
    worn = max(1.0 - smooth(0.4 * r, 1.4 * r, math.hypot(x - cx, z - cz)) for cx, cz, r in camps)
    dry = 0.3 * smooth(170.0, 200.0, z)
    free = 1.0 - rock
    sand = free * 0.5 * wet
    grass = free * (1.0 - 0.5 * wet) * (1.0 - 0.75 * worn) * (0.95 - dry) * mottle(x, z)
    dirt = max(0.0, 1.0 - rock - sand - grass)
    return normalize((grass, dirt, sand, rock))


@dataclass(frozen=True)
class Field:
    name: str
    size: int
    fn: Height
    paint: Paint
    base_module: str
    imports: tuple[str, ...]
    river: str | None = None
    # World extent of the field, in metres. The model-mission 320 m exceptions declare it; the
    # 256 m missions keep the default.
    world: float = WORLD
    # Inline river channel: written into the generated module as `<NAME>_RIVER_PATH`. Used by the fields
    # whose course is not a shared constant (the Urubamba).
    inline_river: tuple[tuple[float, float], ...] | None = None
    inline_half_width: float = 12.0
    # Shallow fords over the inline river: (z centre, half-width) in metres. The bed stays under the
    # waterline, so the pathfinder has to treat those cells as walkable water.
    fords: tuple[tuple[float, float], ...] = ()


FIELDS = (
    # Quipaipan's base (`quipaipan`, `paint_pampa`) is finished by scripts/build_quipaipan_heightmap.py.
    Field(
        'lima1821',
        161,
        lima1821,
        lambda h, x, z: paint_coastal_city(h, x, z, LIMA_1821_SITE),
        'heightmapCodec',
        (),
        world=320.0,
        inline_river=tuple((float(x), round(rimac_z(x), 1)) for x in range(28, 321, 4)),
        inline_half_width=4.5,
    ),
    Field(
        'tupac',
        161,
        tupac,
        paint_puna,
        'heightmapCodec',
        (),
        world=320.0,
        inline_river=tuple(reversed(VILCANOTA)),
        inline_half_width=5.0,
        fords=TUPAC_FORDS,
    ),
    Field(
        'junta',
        161,
        junta,
        lambda h, x, z: paint_puna(h, x, z, JUNTA_FLATS, JUNTA_CUSCO),
        'heightmapCodec',
        (),
        world=320.0,
        inline_river=JUNTA_RIVER,
        inline_half_width=5.0,
        fords=tuple((z, half) for _, z, half in JUNTA_BARS),
    ),
    Field('independence', 321, independence, paint_independence, 'heightmapCodec', (), world=320.0),
    Field('arica', 321, arica, paint_arica, 'heightmapCodec', (), world=320.0),
    Field('miraflores', 161, miraflores, paint_miraflores, 'heightmapCodec', (), world=320.0),
    Field(
        'callao',
        129,
        callao,
        lambda h, x, z: paint_coastal_city(h, x, z, ARICA_SITE, False, 0.12),
        'heightmapCodec',
        (),
    ),
    Field('tarapaca', 321, tarapaca, paint_tarapaca, 'heightmapCodec', (), world=320.0),
    Field(
        'vilcabamba',
        321,
        vilcabamba,
        paint_cloud_forest,
        'heightmapCodec',
        (),
        world=320.0,
        inline_river=tuple((round(urubamba_x(z), 1), float(z)) for z in range(0, 321, 4)),
        inline_half_width=12.0,
        # The garrison road and the escape road cross the Chontabamba at their own fords; the
        # channel stays continuous and the valley is still one walkable component.
        fords=VILCABAMBA_FORDS,
    ),
    Field(
        'mantaro',
        321,
        mantaro,
        paint_sierra,
        'heightmapCodec',
        (),
        world=320.0,
        inline_river=MANTARO,
        inline_half_width=11.0,
        fords=(MANTARO_FORD,),
    ),
)


def quantize_palette(cells: list[tuple[int, int, int, int]]) -> tuple[list[tuple[int, int, int, int]], list[int]]:
    """Pick the 16 most frequent 4-bit colours and map every cell to the nearest one.

    The grid is 128 x 128 x 4 bytes (64 KB), which the `dist` budget cannot pay per mission. A 4-bit
    palette index per cell keeps the 2 m painted-ground resolution the model-mission pattern requires.
    Bucketing the normalized cells (16 levels per channel) keeps pure colours pure and low mixtures
    alive, and the palette is taken from the data so every entry is a colour the field actually uses.
    """
    histogram: dict[tuple[int, int, int, int], int] = {}
    for cell in cells:
        key = tuple(min(255, round(channel / 17) * 17) for channel in cell)
        histogram[key] = histogram.get(key, 0) + 1  # type: ignore[index]
    palette: list[tuple[int, int, int, int]] = []
    for key, _ in sorted(histogram.items(), key=lambda item: -item[1]):
        total = max(1, sum(key))
        entry = tuple(round(channel * 255 / total) for channel in key)  # normalized weights
        if entry not in palette:
            palette.append(entry)  # type: ignore[arg-type]
        if len(palette) == PALETTE_SIZE:
            break
    indices: list[int] = []
    for cell in cells:
        best = 0
        best_distance = 1 << 30
        for i, entry in enumerate(palette):
            distance = sum((cell[c] - entry[c]) ** 2 for c in range(4))
            if distance < best_distance:
                best_distance = distance
                best = i
        indices.append(best)
    return palette, indices


def pack_indices(indices: list[int]) -> str:
    raw = bytearray()
    for i in range(0, len(indices), 2):
        raw.append((indices[i] & 0x0F) | ((indices[i + 1] if i + 1 < len(indices) else 0) & 0x0F) << 4)
    return base64.b64encode(raw).decode('ascii')


def encode_ground(field: Field) -> tuple[str, list[tuple[int, int, int, int]]]:
    cells: list[tuple[int, int, int, int]] = []
    for gz in range(GROUND_SIZE):
        z = (gz + 0.5) * field.world / GROUND_SIZE
        for gx in range(GROUND_SIZE):
            x = (gx + 0.5) * field.world / GROUND_SIZE
            cells.append(tuple(max(0, min(255, round(w * 255))) for w in field.paint(field.fn, x, z)))  # type: ignore[arg-type]
    palette, indices = quantize_palette(cells)
    return pack_indices(indices), palette


def write(field: Field) -> None:
    key = field.name.upper()
    size = field.size
    values = []
    for z in range(size):
        for x in range(size):
            wx = x / (size - 1) * field.world
            wz = z / (size - 1) * field.world
            values.append(max(300, round(field.fn(wx, wz) * 1000)))

    raw = bytearray()
    for value in values:
        raw.extend(int(value).to_bytes(2, 'little'))
    b64 = base64.b64encode(raw).decode('ascii')
    ground_b64, palette = encode_ground(field)
    palette_ts = ', '.join('[' + ', '.join(str(c) for c in entry) + ']' for entry in palette)

    imports = ''.join(f'  {name},\n' for name in field.imports)
    base_import = f"import {{\n{imports}}} from './{field.base_module}';\n" if field.imports else ''
    if field.inline_river:
        points = ''.join(f'  [{x:.1f}, {z:.1f}],\n' for x, z in field.inline_river)
        inline_ts = (
            "import type { Polyline } from '../../util/math';\n"
            f'export const {key}_RIVER_PATH: Polyline = [\n{points}];\n'
        )
        river = f'  river: {{ path: {key}_RIVER_PATH, halfWidth: {field.inline_half_width:.1f} }},\n'
    else:
        inline_ts = ''
        river = (
            f"  river: {{ path: {field.river}_RIVER_PATH, halfWidth: {field.river}_RIVER_HALF_WIDTH }},\n"
            if field.river
            else ''
        )
    fords = (
        '  fords: [\n'
        + ''.join(f'    {{ z: {z:.1f}, halfWidth: {half:.1f} }},\n' for z, half in field.fords)
        + '  ],\n'
        if field.fords
        else ''
    )
    text = (
        '// Generated by scripts/build_geographic_heightmaps.py. Do not edit by hand.\n'
        f'{base_import}'
        f'{inline_ts}'
        "import { decodePalettizedGround, type GroundPaletteEntry } from './groundCodec';\n"
        "import type { AuthoredHeightField } from './authoredTerrain';\n"
        '\n'
        f'export const {key}_HEIGHTMAP_SIZE = {size};\n'
        f'export const {key}_HEIGHTMAP_WORLD_SIZE = {field.world:g};\n'
        f'export const {key}_HEIGHTMAP_SCALE = 0.001;\n'
        'const B64 =\n'
        f"  '{b64}';\n"
        'function decode(): Float32Array {\n'
        '  const bin = atob(B64);\n'
        f'  const out = new Float32Array({len(values)});\n'
        '  for (let i = 0; i < out.length; i++) {\n'
        f'    out[i] = (bin.charCodeAt(i * 2) | (bin.charCodeAt(i * 2 + 1) << 8)) * {key}_HEIGHTMAP_SCALE;\n'
        '  }\n'
        '  return out;\n'
        '}\n'
        f'export const {key}_HEIGHTMAP = decode();\n'
        f'export const {key}_GROUND_SIZE = {GROUND_SIZE};\n'
        f'const {key}_GROUND_B64 =\n'
        f"  '{ground_b64}';\n"
        f'const {key}_GROUND_PALETTE: readonly GroundPaletteEntry[] = [{palette_ts}];\n'
        f'export const {key}_GROUND = decodePalettizedGround({key}_GROUND_B64, {key}_GROUND_PALETTE, {key}_GROUND_SIZE);\n'
        '/** Mission heightfield: this mission\'s relief and the paint derived from it. */\n'
        f'export const {key}_HEIGHTFIELD: AuthoredHeightField = {{\n'
        f'  size: {key}_HEIGHTMAP_SIZE,\n'
        f'  worldSize: {key}_HEIGHTMAP_WORLD_SIZE,\n'
        f'  heights: {key}_HEIGHTMAP,\n'
        f'  ground: {{ size: {key}_GROUND_SIZE, weights: {key}_GROUND }},\n'
        f'{river}'
        f'{fords}'
        '};\n'
    )
    path = OUT / f'{field.name}Heightmap.ts'
    path.write_text(text)
    reencode_file(path)
    print(f'wrote {field.name} ({size}x{size}, {len(b64)} height chars, {len(ground_b64)} ground chars)')


if __name__ == '__main__':
    # Names on the command line build only those fields.
    FIELDS = tuple(f for f in FIELDS if len(sys.argv) < 2 or f.name in sys.argv[1:])
    for item in FIELDS:
        write(item)
    # The generated TS must satisfy `yarn format:check` on its own, like the game's other generators.
    subprocess.run(
        [
            str(ROOT / 'node_modules' / '.bin' / 'prettier'),
            '--write',
            *[str(OUT / f'{item.name}Heightmap.ts') for item in FIELDS],
        ],
        check=True,
        stdout=subprocess.DEVNULL,
    )
