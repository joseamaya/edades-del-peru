"""Build the highland architecture kit: the Wari complex and the Chanca camp.

One script, seventeen pieces and two LODs, following the Caral method (art-direction §4.2): modelled volumes,
box-projected UVs, a per-vertex tint and shared PBR detail sets at runtime. Run with

    blender --background --python scripts/blender/build_wari_architecture_kit.py -- --only=d_temple

The Wari capital follows the documented sectors of Huari, compressed: the D-shaped temple of Vegachayoq
Moqo, the semi-subterranean temple of Moraduchayuq that was dismantled for the orthogonal patio groups built
over it (the foundation and the finished compound are separate pieces, as the mission's phases raise them),
the megalithic chambers of Cheqo Wasi and the high walls of the great enclosures.

The pieces are placed by `src/model/defs/wariChancaCity.ts`, which also derives the site blockers from the
same layout. Sources: `docs/historia/arquitectura.md`, `docs/design/wari-sacred-site.md`,
`docs/design/chanca-site.md` and the two campaign dossiers.
"""

from __future__ import annotations

import math
import os
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

import arch_kit as ak  # noqa: E402  (needs the script directory on sys.path)

KIT = 'wari'
EXPORT_DIR = os.path.join(ROOT, 'art-src', 'blender', 'exports', 'wari', 'architecture')
GAME_DIR = os.path.join(ROOT, 'src', 'assets', 'architecture', 'wari')
SOURCE_BLEND = os.path.join(ROOT, 'art-src', 'blender', 'scenes', 'wari_architecture_kit.blend')

# Eight materials: the field and cut stone of the highlands, lime plaster white and red for the Wari
# facades, packed earth, thatch, timber and the dark openings.
MATERIALS = {
    'stone': ('MAT-Arch_WariStone', ak.hex_rgb('#8f8577'), 0.95),
    'cutstone': ('MAT-Arch_WariCutstone', ak.hex_rgb('#a89c8a'), 0.92),
    'plaster_white': ('MAT-Arch_WariPlasterWhite', ak.hex_rgb('#cfc4ae'), 0.92),
    'plaster_red': ('MAT-Arch_WariPlasterRed', ak.hex_rgb('#8f3226'), 0.92),
    'earth': ('MAT-Arch_WariEarth', ak.hex_rgb('#8a6f4e'), 0.98),
    'thatch': ('MAT-Arch_WariThatch', ak.hex_rgb('#b08f52'), 1.0),
    'wood': ('MAT-Arch_WariWood', ak.hex_rgb('#6b4a33'), 0.9),
    'dark': ('MAT-Arch_WariDark', ak.hex_rgb('#241b15'), 1.0),
    # The host's tents: undyed cotton cloth, by analogy with the white tents of Atahualpa's camp (1532).
    'cloth': ('MAT-Arch_WariCloth', ak.hex_rgb('#c4b594'), 0.95),
}

TILE = {
    'MAT-Arch_WariStone': 2.4,
    'MAT-Arch_WariCutstone': 1.8,
    'MAT-Arch_WariPlasterWhite': 2.4,
    'MAT-Arch_WariPlasterRed': 2.0,
    'MAT-Arch_WariEarth': 4.0,
    'MAT-Arch_WariThatch': 2.2,
    'MAT-Arch_WariWood': 1.2,
    'MAT-Arch_WariDark': 1.5,
    'MAT-Arch_WariCloth': 1.6,
}

CONFIDENCE = {
    'd_temple': 'inferred',
    'room_row': 'inferred',
    'plaza': 'documented',
    'gallery': 'documented',
    'room': 'documented',
    'pukara_wall': 'documented',
    'tower': 'inferred',
    'mural': 'documented',
    'terrace': 'documented',
    'altar': 'inferred',
    'd_enclosure': 'documented',
    'sunken_temple': 'documented',
    'patio_foundation': 'inferred',
    'patio_group': 'documented',
    'chambers': 'documented',
    'great_wall': 'documented',
    'stone_yard': 'inferred',
    'camp_tent': 'assumed',
    'corral': 'assumed',
    'campfire': 'assumed',
    'idol': 'inferred',
}

BUDGET = {
    'd_temple': ak.MONUMENT_BUDGET,
    'room_row': ak.BLOCK_BUDGET,
    'd_enclosure': ak.MONUMENT_BUDGET,
    'sunken_temple': ak.MONUMENT_BUDGET,
    'patio_foundation': ak.BLOCK_BUDGET,
    'patio_group': ak.BLOCK_BUDGET,
    'chambers': ak.MONUMENT_BUDGET,
}


def d_temple(mats, lod):
    """The D-shaped temple: a plastered platform on the D plan, its red band and the stone facade with its
    three niches. A representative massing, not a survey."""
    kit = ak.Kit(mats, MATERIALS, lod, 201)
    radius = 9.0
    plan = [(math.cos(math.pi * i / 18) * radius, math.sin(math.pi * i / 18) * radius) for i in range(19)]
    plan += [(-radius, 0.0)]
    kit.prism(plan, 0.0, 2.0, 'plaster_white')
    kit.prism(plan, 2.0, 3.0, 'plaster_red')
    inner = [(x * 0.88, y * 0.88) for x, y in plan]
    kit.prism(inner, 3.0, 4.6, 'plaster_white')
    # The straight facade closes the D on the south, with the three niches and the entrance.
    kit.box(0.0, -radius + 0.15, 0.0, radius * 2, 0.9, 4.6, 'stone')
    for x in (-4.0, 0.0, 4.0):
        kit.box(x, -radius - 0.25, 1.1, 1.4, 0.35, 2.0, 'dark')
    # Altar on the summit.
    kit.box(0.0, 1.4, 4.6, 4.0, 2.6, 1.2, 'stone')
    kit.box(0.0, 1.4, 5.8, 2.6, 1.6, 0.9, 'plaster_red')
    return kit


def plaza(mats, lod):
    """The walled plaza floor: packed earth inside a cut-stone kerb; walkable, no footprint."""
    kit = ak.Kit(mats, MATERIALS, lod, 211)
    w, d = 26.0, 18.0
    kit.box(0.0, 0.0, 0.0, w, d, 0.12, 'earth')
    for sx, sy, lx, ly in ((0, -1, w, 0.5), (0, 1, w, 0.5), (-1, 0, 0.5, d), (1, 0, 0.5, d)):
        kit.box(sx * (w / 2 - 0.25), sy * (d / 2 - 0.25), 0.12, lx, ly, 0.24, 'cutstone')
    return kit


def gallery(mats, lod):
    """A Wari gallery: a long stone range with three niches and a flat stone roof ringed by a parapet."""
    kit = ak.Kit(mats, MATERIALS, lod, 221)
    w, d, height = 14.0, 5.0, 3.0
    ak.wall(kit, w, d, height, 0.7, front=[(3.5, 1.3, 2.1, 0.0), (7.0, 1.3, 2.1, 0.0), (10.5, 1.3, 2.1, 0.0)],
            wall_key='stone', hole_key='dark')
    ak.flat_roof(kit, w, d, height, 'earth', 'stone', height=0.45, thick=0.3)
    return kit


def room(mats, lod):
    """A highland house: stone footings, plastered walls and a deep-eave thatch roof."""
    kit = ak.Kit(mats, MATERIALS, lod, 231)
    w, d, height, thick = 6.0, 4.0, 2.6, 0.5
    ak.wall(kit, w, d, height, thick, front=[(3.0, 1.2, 1.9, 0.0)], wall_key='plaster_white', hole_key='dark')
    kit.box(3.0, -d / 2 - 0.02, 1.95, 1.5, 0.14, 0.18, 'wood')
    ak.gable_roof(kit, w, d, height, 1.5, 'thatch', overhang=0.7, end_overhang=0.45, thick=0.3)
    return kit


def room_row(mats, lod):
    """Three highland houses in a row: one placement for a street front. The 8.1 m centres leave 1.2 m
    between the thatch roofs, so each house reads as its own instead of one long barracks roof."""
    kit = ak.Kit(mats, MATERIALS, lod, 291)
    for dx in (-8.1, 0.0, 8.1):
        ak.merge_kit(kit, room(mats, lod), (dx, 0.0, 0.0))
    return kit


def pukara_wall(mats, lod):
    """A Chanca pucará wall: a thick stone run with merlons and a battered foot; the layout leaves the gate."""
    kit = ak.Kit(mats, MATERIALS, lod, 241)
    length, height, thick = 10.0, 2.8, 1.7
    kit.slab((-length / 2, 0.0), (length / 2, 0.0), thick + 0.4,
             [(0, 0), (length, 0), (length - 0.25, height * 0.55), (0.25, height * 0.55), (0.12, height),
              (length - 0.12, height)], 'stone')
    kit.box(0.0, 0.0, height, length - 0.2, thick, 0.18, 'cutstone')
    if lod == 0:
        kit.merlons(length, height + 0.18, 5, 0.9, 0.8, thick + 0.1, 'stone')
    return kit


def tower(mats, lod):
    """A round pucará tower with a thatch cone: the highland fortress silhouette."""
    kit = ak.Kit(mats, MATERIALS, lod, 251)
    kit.cylinder(0.0, 0.0, 0.0, 5.4, 1.7, 'stone', 10)
    kit.cylinder(0.0, 0.0, 5.4, 5.7, 1.85, 'cutstone', 10)
    ak.pyramid(kit, 0.0, 0.0, 3.7, 3.7, 5.7, 1.9, 'thatch')
    if lod == 0:
        kit.box(0.0, -1.75, 2.4, 0.9, 0.14, 1.5, 'dark')
    return kit


def mural(mats, lod):
    """A Wari facade panel: the red and cream registers, painted on both faces."""
    kit = ak.Kit(mats, MATERIALS, lod, 261)
    length, height, thick = 10.0, 2.4, 0.5
    kit.box(0.0, 0.0, 0.0, length, thick, height, 'plaster_white')
    for side in (-1, 1):
        kit.box(0.0, side * (thick / 2 + 0.04), 0.35, length - 0.6, 0.1, 0.6, 'plaster_red')
        kit.box(0.0, side * (thick / 2 + 0.04), 1.55, length - 0.6, 0.1, 0.4, 'plaster_red')
    kit.box(0.0, 0.0, height, length + 0.2, thick + 0.2, 0.18, 'cutstone')
    return kit


def terrace(mats, lod):
    """An andén: a stone-faced terrace carrying packed earth; the front face looks down the slope."""
    kit = ak.Kit(mats, MATERIALS, lod, 271)
    w, d, height = 12.0, 6.0, 1.2
    kit.box(0.0, 0.0, 0.0, w, d, height - 0.25, 'stone')
    kit.box(0.0, 0.0, height - 0.25, w + 0.3, d + 0.3, 0.25, 'earth')
    for i in range(4):
        kit.box(-w / 2 + w * (i + 0.5) / 4, -d / 2 - 0.02, 0.0, 0.8, 0.1, 0.6, 'cutstone')
    return kit


def altar(mats, lod):
    """A stepped stone altar at the plaza or the temple summit."""
    kit = ak.Kit(mats, MATERIALS, lod, 281)
    kit.box(0.0, 0.0, 0.0, 3.2, 2.4, 0.6, 'stone')
    kit.box(0.0, 0.0, 0.6, 2.2, 1.6, 0.5, 'cutstone')
    kit.box(0.0, 0.0, 1.1, 1.2, 0.9, 0.45, 'plaster_red')
    return kit


# ------------------------------------------------------------------------------------- the Wari capital

def arc_wall(kit, radius, thick, z0, height, a0, a1, segments, key):
    """A curved wall from angle a0 to a1 (radians, counter-clockwise from +X), as straight slabs whose ends
    overlap a little so the curve never shows a gap."""
    for i in range(segments):
        t0 = a0 + (a1 - a0) * i / segments
        t1 = a0 + (a1 - a0) * (i + 1) / segments
        pad = (t1 - t0) * 0.06
        p0 = (math.cos(t0 - pad) * radius, math.sin(t0 - pad) * radius)
        p1 = (math.cos(t1 + pad) * radius, math.sin(t1 + pad) * radius)
        length = math.dist(p0, p1)
        # slab() extrudes the outline in (u, v) from z = 0; lift it with the outline itself.
        kit.slab(p0, p1, thick, [(0, z0), (length, z0), (length, z0 + height), (0, z0 + height)], key)


def d_enclosure(mats, lod):
    """The D-shaped temple (Vegachayoq Moqo, Conchopata): a roofless precinct with a curved wall on the north
    and a straight wall on the south pierced by its single doorway; niches run round the inside of the curve.
    Plastered white with a red band under the coping. The origin is the middle of the straight wall."""
    kit = ak.Kit(mats, MATERIALS, lod, 301)
    radius, thick, height = 9.6, 1.1, 4.2
    segments = 14 if lod == 0 else 8
    # The fieldstone footing, the plastered body and the red band under the coping.
    arc_wall(kit, radius, thick + 0.3, 0.0, 0.7, 0.0, math.pi, segments, 'stone')
    arc_wall(kit, radius, thick, 0.7, height - 1.3, 0.0, math.pi, segments, 'plaster_white')
    arc_wall(kit, radius, thick + 0.06, height - 0.6, 0.6, 0.0, math.pi, segments, 'plaster_red')
    # The straight wall with the single doorway.
    door, door_h = 1.8, 2.5
    # It stops under the red band, like the curved wall: two tops at one height would flicker against each other.
    body = height - 0.6
    outline = [(0, 0), (radius - door / 2, 0), (radius - door / 2, door_h), (radius + door / 2, door_h),
               (radius + door / 2, 0), (2 * radius, 0), (2 * radius, body), (0, body)]
    kit.slab((radius + thick / 2, 0.0), (-radius - thick / 2, 0.0), thick, outline, 'plaster_white')
    kit.box(0.0, 0.0, 0.0, 2 * radius + thick + 0.3, thick + 0.3, 0.7, 'stone')
    kit.box(0.0, 0.0, height - 0.6, 2 * radius + thick + 0.06, thick + 0.06, 0.6, 'plaster_red')
    kit.box(0.0, -thick / 2 - 0.02, 0.0, door, 0.06, door_h, 'dark')
    # The plastered floor inside and the niches round the curve.
    floor = [(math.cos(math.pi * i / segments) * (radius - 0.4), math.sin(math.pi * i / segments) * (radius - 0.4))
             for i in range(segments + 1)]
    kit.prism(floor, 0.0, 0.08, 'plaster_white')
    niches = 9 if lod == 0 else 5
    for i in range(niches):
        a = math.pi * (i + 0.5) / niches
        r = radius - thick / 2 - 0.05
        cx, cy = math.cos(a) * r, math.sin(a) * r
        # A thin dark panel set on the inner face, turned to the centre.
        tx, ty = -math.sin(a), math.cos(a)
        p0 = (cx - tx * 0.45, cy - ty * 0.45)
        p1 = (cx + tx * 0.45, cy + ty * 0.45)
        kit.slab(p0, p1, 0.08, [(0, 1.3), (0.9, 1.3), (0.9, 2.6), (0, 2.6)], 'dark')
    return kit


def sunken_temple(mats, lod):
    """The semi-subterranean temple of Moraduchayuq: a square court lined with fine cut stone, its floor
    below the surrounding ground and a stair down on the south. The ground cannot be dug, so the court is
    raised inside a battered earth bank and its inner faces read as the sunken walls."""
    kit = ak.Kit(mats, MATERIALS, lod, 311)
    outer, inner, rim = 15.0, 11.0, 1.4
    # The bank: four battered runs faced with fieldstone, their earth tops level with the court's rim.
    half_o, half_i = outer / 2, inner / 2
    for sx, sy, lx, ly in ((0, -1, outer, half_o - half_i), (0, 1, outer, half_o - half_i),
                           (-1, 0, half_o - half_i, outer), (1, 0, half_o - half_i, outer)):
        cx = sx * (half_i + (half_o - half_i) / 2)
        cy = sy * (half_i + (half_o - half_i) / 2)
        kit.frustum(cx, cy, lx, ly, 0.0, rim, 0.25, 'stone', top_key='earth')
    # The cut-stone lining of the court and its coping.
    for sx, sy, lx, ly in ((0, -1, inner, 0.5), (0, 1, inner, 0.5), (-1, 0, 0.5, inner), (1, 0, 0.5, inner)):
        kit.box(sx * (half_i - 0.25), sy * (half_i - 0.25), 0.0, lx, ly, rim + 0.08, 'cutstone')
    if lod == 0:
        # The tenoned-in pilasters of the lining, spaced along each wall.
        for i in range(5):
            u = -half_i + inner * (i + 0.5) / 5
            for sx, sy in ((0, -1), (0, 1)):
                kit.box(u, sy * (half_i - 0.55), 0.0, 0.5, 0.2, rim, 'stone')
            for sx in (-1, 1):
                kit.box(sx * (half_i - 0.55), u, 0.0, 0.2, 0.5, rim, 'stone')
    kit.box(0.0, 0.0, 0.0, inner - 1.0, inner - 1.0, 0.06, 'stone')
    # The stair down from the south bank into the court.
    ak.stairs(kit, 0.0, -half_o - 0.2, -half_i + 0.4, 2.4, rim, 4 if lod == 0 else 2, 'cutstone')
    return kit


# The Moraduchayuq compound: two square patio groups side by side behind one enclosure wall, each a patio
# ringed by long narrow galleries, the cell the Wari repeated across the capital and the provinces.
PATIO_W, PATIO_D = 32.0, 16.0
GALLERY = 3.6


def patio_plan():
    """The gallery runs of each patio group: (cx, cy, length, along_x, inward) in model space, where `inward`
    is the unit step from the run toward its patio."""
    runs = []
    for gx in (-PATIO_W / 4, PATIO_W / 4):
        side = PATIO_W / 2
        runs.append((gx, -PATIO_D / 2 + GALLERY / 2, side, True, 1))
        runs.append((gx, PATIO_D / 2 - GALLERY / 2, side, True, -1))
        runs.append((gx - side / 2 + GALLERY / 2, 0.0, PATIO_D - 2 * GALLERY, False, 1))
        runs.append((gx + side / 2 - GALLERY / 2, 0.0, PATIO_D - 2 * GALLERY, False, -1))
    return runs


def patio_group(mats, lod):
    """The finished compound: the high plastered enclosure wall and, inside it, two patio groups whose
    galleries carry thatch roofs (the roof covering is inferred). Each group opens one doorway on the front."""
    kit = ak.Kit(mats, MATERIALS, lod, 321)
    height, thick = 5.6, 1.0
    # The enclosure: its front doorways are real holes into the patios.
    ak.wall(kit, PATIO_W, PATIO_D, height, thick,
            front=[(PATIO_W / 4, 1.4, 2.4, 0.0), (3 * PATIO_W / 4, 1.4, 2.4, 0.0)],
            wall_key='plaster_white', hole_key='dark')
    # The fieldstone footing round the outside.
    for sx, sy, lx, ly in ((0, -1, PATIO_W + 0.4, 0.4), (0, 1, PATIO_W + 0.4, 0.4),
                           (-1, 0, 0.4, PATIO_D), (1, 0, 0.4, PATIO_D)):
        kit.box(sx * (PATIO_W / 2 + 0.05), sy * (PATIO_D / 2 + 0.05), 0.0, lx, ly, 0.8, 'stone')
    # The wall between the two groups.
    kit.box(0.0, 0.0, 0.0, thick, PATIO_D - thick, height, 'plaster_white')
    # The galleries: an inner wall facing the patio and a thatch roof over each run.
    for cx, cy, length, along_x, off in patio_plan():
        inner = GALLERY - thick / 2
        if along_x:
            kit.box(cx, cy + off * (inner / 2), 0.0, length - 2 * GALLERY + 0.6, 0.6, height - 1.0, 'plaster_white')
        else:
            kit.box(cx + off * (inner / 2), cy, 0.0, 0.6, length + 0.6, height - 1.0, 'plaster_white')
        rise = 1.1
        w, d = (length - 0.2, GALLERY) if along_x else (GALLERY, length + 0.4)
        sub = ak.Kit(mats, MATERIALS, lod, 322)
        if along_x:
            ak.gable_roof(sub, w, d, height - 0.3, rise, 'thatch', overhang=0.25, end_overhang=0.0, thick=0.25)
        else:
            ak.gable_roof(sub, d, w, height - 0.3, rise, 'thatch', overhang=0.25, end_overhang=0.0, thick=0.25)
            rotate_kit(sub, math.pi / 2)
        ak.merge_kit(kit, sub, (cx, cy, 0.0))
    if lod == 0:
        # The gallery doorways onto each patio.
        for gx in (-PATIO_W / 4, PATIO_W / 4):
            for sy in (-1, 1):
                y = sy * (PATIO_D / 2 - GALLERY + 0.05 - 0.3)
                for dx in (-3.0, 3.0):
                    kit.box(gx + dx, y, 0.0, 1.0, 0.7, 1.9, 'dark')
    return kit


def rotate_kit(kit, angle):
    """Turn a kit's geometry about the Z axis."""
    c, s = math.cos(angle), math.sin(angle)
    for v in kit.bm.verts:
        x, y = v.co.x, v.co.y
        v.co.x, v.co.y = x * c - y * s, x * s + y * c


def patio_foundation(mats, lod):
    """The compound going up: the enclosure and gallery walls stand as fieldstone courses at different
    heights, with heaps of stone and earth mortar inside. The same plan as `patio_group`."""
    kit = ak.Kit(mats, MATERIALS, lod, 331)
    thick = 1.0
    hx, hy = PATIO_W / 2, PATIO_D / 2
    # The enclosure: the back wall highest, the front still low with its doorways left open.
    kit.box(0.0, hy - thick / 2, 0.0, PATIO_W, thick, 2.6, 'stone')
    kit.box(-hx + thick / 2, 0.0, 0.0, thick, PATIO_D - 2 * thick, 2.0, 'stone')
    kit.box(hx - thick / 2, 0.0, 0.0, thick, PATIO_D - 2 * thick, 1.4, 'stone')
    for x0, x1 in ((-hx, PATIO_W / 4 - hx - 0.7), (PATIO_W / 4 - hx + 0.7, 3 * PATIO_W / 4 - hx - 0.7),
                   (3 * PATIO_W / 4 - hx + 0.7, hx)):
        kit.box((x0 + x1) / 2, -hy + thick / 2, 0.0, x1 - x0, thick, 0.9, 'stone')
    kit.box(0.0, 0.0, 0.0, thick, PATIO_D - thick, 1.6, 'stone')
    # The gallery walls, laid out a course or two high.
    for cx, cy, length, along_x, off in patio_plan():
        inner = GALLERY - thick / 2
        if along_x:
            kit.box(cx, cy + off * (inner / 2), 0.0, length - 2 * GALLERY + 0.6, 0.6, 0.6, 'stone')
        else:
            kit.box(cx + off * (inner / 2), cy, 0.0, 0.6, length + 0.6, 0.6, 'stone')
    # A few courses capped with earth mortar where the masons are working.
    kit.box(-hx + thick / 2, -2.0, 2.0, thick + 0.1, 5.0, 0.12, 'earth')
    kit.box(4.0, hy - thick / 2, 2.6, 8.0, thick + 0.1, 0.12, 'earth')
    # Heaps of fieldstone and mortar in the patios.
    heaps = [(-PATIO_W / 4 - 1.5, 1.0, 2.2), (PATIO_W / 4 + 2.0, -0.5, 2.6), (-PATIO_W / 4 + 3.5, -1.5, 1.6)]
    for x, y, size in heaps:
        kit.frustum(x, y, size, size * 0.8, 0.0, size * 0.42, size * 0.28, 'stone')
    if lod == 0:
        rng = kit.rng
        for _ in range(14):
            x = rng.uniform(-hx + 2.5, hx - 2.5)
            y = rng.uniform(-hy + 2.5, hy - 2.5)
            kit.box(x, y, 0.0, rng.uniform(0.4, 0.8), rng.uniform(0.3, 0.6), rng.uniform(0.25, 0.45), 'stone')
        kit.frustum(PATIO_W / 4 - 2.5, 2.0, 2.0, 1.6, 0.0, 0.5, 0.45, 'earth')
    return kit


def chambers(mats, lod):
    """Cheqo Wasi: megalithic chambers of large cut slabs, each a box of dressed stone with its lid slab and
    a small opening, inside a low fieldstone enclosure."""
    kit = ak.Kit(mats, MATERIALS, lod, 341)
    w, d, wall_h, thick = 14.0, 10.0, 1.3, 0.8
    ak.wall(kit, w, d, wall_h, thick, front=[(w / 2, 2.0, wall_h, 0.0)], wall_key='stone', hole_key='earth')
    kit.box(0.0, 0.0, 0.0, w - 1.0, d - 1.0, 0.05, 'earth')
    cells = [(-4.2, 1.8, 0.2), (-0.6, 2.2, -0.1), (3.2, 1.6, 0.15), (-2.6, -1.8, -0.2), (2.0, -2.0, 0.05)]
    for x, y, turn in cells:
        sub = ak.Kit(mats, MATERIALS, lod, 342)
        # Four upright slabs, the lid laid across them and the small dark mouth on the front.
        sub.box(0.0, -0.95, 0.0, 2.6, 0.3, 1.1, 'cutstone')
        sub.box(0.0, 0.95, 0.0, 2.6, 0.3, 1.1, 'cutstone')
        sub.box(-1.15, 0.0, 0.0, 0.3, 1.6, 1.1, 'cutstone')
        sub.box(1.15, 0.0, 0.0, 0.3, 1.6, 1.1, 'cutstone')
        sub.box(0.0, 0.0, 1.1, 2.9, 2.3, 0.32, 'cutstone')
        sub.box(0.0, -1.12, 0.15, 0.7, 0.06, 0.6, 'dark')
        rotate_kit(sub, turn)
        ak.merge_kit(kit, sub, (x, y, 0.0))
    return kit


def great_wall(mats, lod):
    """A run of a great enclosure wall: fieldstone in mud mortar, battered, plastered above a stone footing
    and capped with dressed stone. Wari enclosure walls rose far higher; 7 m keeps them readable from the RTS
    camera."""
    kit = ak.Kit(mats, MATERIALS, lod, 351)
    length, height, thick = 10.0, 7.0, 1.4
    kit.slab((-length / 2, 0.0), (length / 2, 0.0), thick + 0.3, [(0, 0), (length, 0), (length, 1.2), (0, 1.2)],
             'stone')
    kit.slab((-length / 2, 0.0), (length / 2, 0.0), thick, [(0, 1.2), (length, 1.2), (length, height), (0, height)],
             'plaster_white')
    kit.box(0.0, 0.0, height, length, thick - 0.2, 0.2, 'cutstone')
    if lod == 0:
        # Put-log holes left by the scaffolding of the upper courses.
        for i in range(4):
            for side in (-1, 1):
                kit.box(-length / 2 + length * (i + 0.5) / 4, side * (thick / 2 + 0.01), 4.6, 0.25, 0.04, 0.25,
                        'stone')
    return kit


def stone_yard(mats, lod):
    """The masons' yard: the cut blocks salvaged from the dismantled temple stacked for reuse, heaps of
    fieldstone and a ramada for shade."""
    kit = ak.Kit(mats, MATERIALS, lod, 361)
    for x, y in ((-2.2, 0.6), (-0.8, 0.6), (-2.2, -0.6), (-1.5, 0.0)):
        kit.box(x, y, 0.0, 1.2, 1.0, 0.6, 'cutstone')
    kit.box(-1.5, 0.0, 0.6, 1.2, 1.0, 0.6, 'cutstone')
    kit.frustum(1.8, 1.0, 2.6, 2.0, 0.0, 1.0, 0.75, 'stone')
    kit.frustum(2.6, -1.3, 1.8, 1.5, 0.0, 0.7, 0.5, 'stone')
    # The ramada: four posts and a flat thatch roof.
    for x, y in ((-3.6, -2.2), (-0.4, -2.2), (-3.6, -0.6), (-0.4, -0.6)):
        kit.box(x, y, 0.0, 0.16, 0.16, 2.3, 'wood')
    kit.box(-2.0, -1.4, 2.3, 3.8, 2.2, 0.2, 'thatch')
    if lod == 0:
        rng = kit.rng
        for _ in range(8):
            kit.box(rng.uniform(0.0, 3.5), rng.uniform(-2.4, 2.4), 0.0, rng.uniform(0.3, 0.6), rng.uniform(0.3, 0.5),
                    rng.uniform(0.2, 0.4), 'stone')
    return kit


def _face(kit, points, key):
    """One face from its corner points, in the order that gives the outward normal."""
    verts = [kit.bm.verts.new(p) for p in points]
    face = kit.bm.faces.new(verts)
    face.material_index = kit.mat(key)
    return face


def _beam(kit, p, q, thick, key):
    """A square bar between two points: a leaning pole or a taut rope."""
    p, q = Vector(p), Vector(q)
    along = (q - p).normalized()
    side = along.cross(Vector((0.0, 0.0, 1.0)))
    side = (side if side.length > 0.01 else Vector((1.0, 0.0, 0.0))).normalized() * thick / 2
    up = side.cross(along).normalized() * thick / 2

    def build():
        ring = [[kit.bm.verts.new(end + a * side + b * up) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
                for end in (p, q)]
        for i in range(4):
            j = (i + 1) % 4
            face = kit.bm.faces.new((ring[0][i], ring[0][j], ring[1][j], ring[1][i]))
            face.material_index = kit.mat(key)
        for end in (ring[0][::-1], ring[1]):
            kit.bm.faces.new(end).material_index = kit.mat(key)

    kit.shell(build)


def camp_tent(mats, lod):
    """A soldier's field tent: light cloth over a ridge that sags between two poles, pegged and stayed with
    ropes, the door open on the front (-Y). Cieza gives the Chancas tents and nothing about them; the cloth
    follows Atahualpa's white tents (1532), and the shape is the game's. `campTent.ts` draws the same tent as
    the camp's buildings: change both."""
    kit = ak.Kit(mats, MATERIALS, lod, 371)
    hw, hd, ridge = 1.7, 2.0, 1.95
    rows, cols = (8, 4) if lod == 0 else (2, 2)

    def cloth(u, v, side):
        """The cloth at `u` along the ridge (0..1) and `v` from the ridge down to the hem (0..1)."""
        top = ridge - 0.2 * math.sin(math.pi * u)
        hem = 0.1 * abs(math.sin(math.pi * u * 4)) if lod == 0 else 0.0
        belly = 0.16 * math.sin(math.pi * v)
        return (side * hw * v - side * belly * 0.6, -hd + 2 * hd * u, top * (1 - v) + hem * v - belly)

    for side in (-1, 1):
        for i in range(rows):
            for j in range(cols):
                quad = [cloth(i / rows, j / cols, side), cloth(i / rows, (j + 1) / cols, side),
                        cloth((i + 1) / rows, (j + 1) / cols, side), cloth((i + 1) / rows, j / cols, side)]
                _face(kit, quad if side > 0 else quad[::-1], 'cloth')
    # The two gables close under the same curve; the door is a dark opening with its flap turned back.
    for y, face in ((-hd, -1), (hd, 1)):
        u = 0.0 if face < 0 else 1.0
        rim = [cloth(u, j / cols, -1) for j in range(cols, 0, -1)] + [cloth(u, j / cols, 1) for j in range(cols + 1)]
        base = [(x, y, z) for x, _, z in rim]
        for a, b in zip(base, base[1:]):
            tri = [a, b, (0.0, y, 0.0)]
            _face(kit, tri[::-1] if face < 0 else tri, 'cloth')
    door = -hd - 0.02
    _face(kit, [(-0.5, door, 0.0), (0.5, door, 0.0), (0.0, door, 1.5)], 'dark')
    _face(kit, [(0.5, door - 0.01, 0.0), (0.95, door - 0.35, 0.02), (0.02, door - 0.01, 1.52)], 'cloth')
    for y in (-hd - 0.06, hd + 0.06):
        kit.box(0.0, y, 0.0, 0.1, 0.1, ridge + 0.25, 'wood')
        out = 0.42 if y > 0 else -0.42
        for x in ((-0.9, 0.9) if lod == 0 else ()):
            _beam(kit, (0.0, y, ridge + 0.12), (x, y + out, 0.05), 0.035, 'thatch')
            kit.box(x, y + out, 0.0, 0.08, 0.08, 0.22, 'wood')
    if lod == 0:
        for side in (-1, 1):
            for u in (0.25, 0.5, 0.75):
                y = -hd + 2 * hd * u
                kit.box(side * (hw + 0.25), y, 0.0, 0.08, 0.08, 0.2, 'wood')
                _beam(kit, (side * (hw - 0.05), y, 0.12), (side * (hw + 0.25), y, 0.14), 0.03, 'thatch')
    return kit


def corral(mats, lod):
    """A llama pen: low fieldstone walls with a gate, a stone trough and stacked wool bundles."""
    kit = ak.Kit(mats, MATERIALS, lod, 372)
    w, d, h = 8.4, 6.0, 0.8
    ak.wall(kit, w, d, h, 0.5, front=[(w / 2, 2.0, h, 0.0)], wall_key='stone', hole_key='dark')
    kit.box(0.8, -1.2, 0.0, 1.6, 0.7, 0.45, 'cutstone')
    kit.box(0.8, -1.2, 0.45, 1.2, 0.5, 0.12, 'dark')
    if lod == 0:
        for x, y in ((-2.6, 1.4), (-2.2, 1.7), (2.4, -1.8)):
            kit.box(x, y, 0.0, 0.6, 0.5, 0.4, 'thatch')
    return kit


def hearth(kit, x, y, lod):
    """A hearth: a ring of fieldstones, crossed logs, a tripod and a hanging pot."""
    segments = 8 if lod == 0 else 5
    for i in range(segments):
        angle = 2 * math.pi * i / segments
        kit.box(x + math.cos(angle) * 0.7, y + math.sin(angle) * 0.7, 0.0, 0.3, 0.22, 0.24, 'stone')
    for k, angle in enumerate((0.4, 1.4, 2.4)):
        cos, sin = math.cos(angle), math.sin(angle)
        length, width = 1.3, 0.16
        pts = [
            (x - length / 2 * cos + width / 2 * sin, y - length / 2 * sin - width / 2 * cos),
            (x + length / 2 * cos + width / 2 * sin, y + length / 2 * sin - width / 2 * cos),
            (x + length / 2 * cos - width / 2 * sin, y + length / 2 * sin + width / 2 * cos),
            (x - length / 2 * cos - width / 2 * sin, y - length / 2 * sin + width / 2 * cos),
        ]
        kit.prism(pts, 0.1 + k * 0.07, 0.26 + k * 0.07, 'wood')
    for i in range(3):
        angle = 2 * math.pi * i / 3
        kit.box(x + math.cos(angle) * 0.55, y + math.sin(angle) * 0.55, 0.0, 0.1, 0.1, 1.35, 'wood')
    kit.frustum(x, y, 0.45, 0.45, 1.1, 0.32, 0.28, 'dark')


def campfire(mats, lod):
    """The camp's hearth, with the tripod and pot of the army's cooks."""
    kit = ak.Kit(mats, MATERIALS, lod, 373)
    hearth(kit, 0.0, 0.0, lod)
    return kit


def idol(mats, lod):
    """The image of Uscovilca: a wrapped bundle of cloth on a litter, a painted face and a feather fan.
    The bundle is an abstraction of a carried image, not a portrait."""
    kit = ak.Kit(mats, MATERIALS, lod, 373)
    kit.box(0.0, 0.0, 0.0, 1.6, 1.0, 0.18, 'dark')
    for y in (-0.35, 0.35):
        kit.box(0.0, y, 0.18, 2.4, 0.1, 0.1, 'dark')
    kit.frustum(0.0, 0.0, 0.9, 0.8, 0.18, 1.2, 0.55, 'plaster_red')
    kit.frustum(0.0, 0.0, 0.75, 0.68, 1.35, 0.35, 0.5, 'thatch')
    kit.box(0.0, -0.18, 1.5, 0.42, 0.3, 0.42, 'cutstone')
    for x in (-0.12, 0.12):
        kit.box(x, -0.34, 1.62, 0.08, 0.04, 0.06, 'dark')
    kit.box(0.0, -0.34, 1.55, 0.16, 0.04, 0.04, 'dark')
    for k in range(5 if lod == 0 else 3):
        angle = -0.6 + k * 0.3
        kit.box(math.sin(angle) * 0.25, 0.1, 1.85, 0.08, 0.08, 0.5, 'thatch')
    return kit


ASSETS = {
    'd_temple': d_temple,
    'plaza': plaza,
    'gallery': gallery,
    'room': room,
    'room_row': room_row,
    'pukara_wall': pukara_wall,
    'tower': tower,
    'mural': mural,
    'terrace': terrace,
    'altar': altar,
    'd_enclosure': d_enclosure,
    'sunken_temple': sunken_temple,
    'patio_foundation': patio_foundation,
    'patio_group': patio_group,
    'chambers': chambers,
    'great_wall': great_wall,
    'stone_yard': stone_yard,
    'camp_tent': camp_tent,
    'corral': corral,
    'campfire': campfire,
    'idol': idol,
}


def main():
    ak.run_kit(
        kit=KIT,
        materials=MATERIALS,
        tile=TILE,
        assets=ASSETS,
        budgets=BUDGET,
        confidence=CONFIDENCE,
        sources=[
            'docs/design/wari-chanca-sites.md',
            'docs/historia/arquitectura.md',
            'docs/design/wari-sacred-site.md',
            'docs/design/chanca-site.md',
            'docs/historia/campanas/wari_tiahuanaco.md',
            'docs/historia/campanas/yahuar_pampa.md',
        ],
        collision='wariCityBlockers / chancaCityBlockers / vilcabambaRefugeBlockers in src/model/defs/wariChancaCity.ts',
        export_dir=EXPORT_DIR,
        game_dir=GAME_DIR,
        source_blend=SOURCE_BLEND,
        tint_sets={'flat': ('earth',), 'earth': ('earth',), 'dark': ('dark', 'wood')},
    )


if __name__ == '__main__':
    main()
