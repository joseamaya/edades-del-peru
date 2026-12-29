"""Build the Chavín de Huántar architecture kit (c. 950-400 BC) as LOD0/LOD1 GLBs, following the Caral method
(art-direction §4.2): modelled volumes, box-projected UVs, a per-vertex tint and the shared PBR detail sets at
runtime. The centre in use, not today's ruin.

Pieces and their evidence (docs/historia/campanas/chavin.md, docs/design/chavin-sacred-site.md):

- Old Temple: a U-shaped platform open to the east, Edificio B at its base and two wings, with the Plaza Circular
  between the arms. Documented in plan; heights inferred. Masonry of alternating wide and narrow courses, a
  projecting cornice and the tenoned heads (cabezas clavas) set in the upper walls are documented; the number
  of terraces, the stair and the duct openings drawn on the facade are a reading aid.
- New Temple (Edificio A): the enlargement of the Old Temple's south wing, larger and taller, same masonry.
  Documented; the sequence and the summit are inferred. No roof or summit building is invented.
- Portada de las Falcónidas: documented on the New Temple's east face. Its south half in white granite and
  its north half in black limestone, the stair split the same way, the two cylindrical columns and the jambs are documented; the frieze is
  drawn split over the columns because no surviving lintel is attested (chavin.md certainty table).
- Plaza Circular: documented, sunken, with two opposed stairs on the east-west axis and two bands of carved
  slabs in its wall. Depth compressed: the terrain is not carved, so the floor sits on the ground.
- Plaza Mayor (square sunken plaza) in front of the Portada: documented; platforms and stair layout assumed.
- Construction stages of each temple: low coursed walls going up around an earth and rubble fill, with dressed
  blocks and loose stone heaped beside them. Inferred; no scaffolding is drawn (none is attested).
- Dwellings: fieldstone houses with thatch, documented around the centre (residential sectors); plan assumed.
- Camp stores and the pilgrimage fair's ramadas: assumed forms, presentation only.

Game-safe output: Principled BSDF only, no textures in the GLB, at most 8 materials for the whole kit. Units
are game units (a person is 1.86); +Z up in Blender, exported Y-up; the front faces -Y in Blender (+Z in the
game). Origin at the footprint centre, ground level. The layout (`src/model/defs/chavinCity.ts`) turns each
piece to face the plaza.

Run from the repository root:
  blender --background --python scripts/blender/build_chavin_architecture_kit.py -- [--only=edificio_b]
"""

from __future__ import annotations

import math
import os
import random
import sys

import bmesh
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import arch_kit as ak  # noqa: E402  (needs the script directory on sys.path)

KIT = 'chavin'
EXPORT_DIR = os.path.join(ROOT, 'art-src', 'blender', 'exports', 'chavin', 'architecture')
GAME_DIR = os.path.join(ROOT, 'src', 'assets', 'architecture', 'chavin')
SOURCE_BLEND = os.path.join(ROOT, 'art-src', 'blender', 'scenes', 'chavin_architecture_kit.blend')

# Eight materials: the dressed quartzite/sandstone of the walls, the white granite of the thin courses, cornice
# and heads, the black limestone of the Portada's north half, the houses' fieldstone, the plaza paving, earth fill,
# thatch and timber. The yellow floor of the Circular Plaza and the dark openings are folded into the paving and
# the black stone (`FOLDS`).
MATERIALS = {
    'stone': ('MAT-Arch_ChavinStone', ak.hex_rgb('#9a9183'), 0.95),
    'granite': ('MAT-Arch_ChavinGranite', ak.hex_rgb('#d4cfc4'), 0.9),
    'black': ('MAT-Arch_ChavinBlack', ak.hex_rgb('#3b3836'), 0.85),
    'fieldstone': ('MAT-Arch_ChavinFieldstone', ak.hex_rgb('#8d8069'), 0.95),
    'paving': ('MAT-Arch_ChavinPlaster', ak.hex_rgb('#b2a48c'), 0.95),
    'earth': ('MAT-Arch_ChavinEarth', ak.hex_rgb('#7d6448'), 0.98),
    'thatch': ('MAT-Arch_ChavinThatch', ak.hex_rgb('#b39a62'), 1.0),
    'wood': ('MAT-Arch_ChavinWood', ak.hex_rgb('#6b4a33'), 0.9),
    'dark': ('MAT-Arch_ChavinDark', ak.hex_rgb('#1d1814'), 1.0),
    'yellow': ('MAT-Arch_ChavinYellow', ak.hex_rgb('#c9a24a'), 0.95),
}

# Yellow diatomite pavers over the same paving; openings as unlit black stone.
FOLDS = {'yellow': ('paving', (1.0, 0.84, 0.5)), 'dark': ('black', (0.12, 0.11, 0.1))}

TILE = {
    'MAT-Arch_ChavinStone': 3.0,
    'MAT-Arch_ChavinGranite': 2.4,
    'MAT-Arch_ChavinBlack': 2.4,
    'MAT-Arch_ChavinFieldstone': 2.6,
    'MAT-Arch_ChavinPlaster': 5.0,
    'MAT-Arch_ChavinYellow': 4.4,
    'MAT-Arch_ChavinEarth': 4.0,
    'MAT-Arch_ChavinThatch': 1.6,
    'MAT-Arch_ChavinWood': 1.2,
    'MAT-Arch_ChavinDark': 2.0,
}

# The alternating courses: a wide band of coursed stone, then a thin, slightly proud band of dressed granite.
WIDE_COURSE = 0.62
THIN_COURSE = 0.2
THIN_PROUD = 0.06

# ------------------------------------------------------------------------------------------- helpers


def coursed(kit, cx, cy, z0, w, d, h, top='stone'):
    """A platform body built of alternating wide and thin courses (the Chavín facade). LOD1 is one box."""
    if kit.lod:
        kit.box(cx, cy, z0, w, d, h, 'stone', top)
        return
    z, i = z0, 0
    while z < z0 + h - 0.01:
        thin = i % 2 == 1
        ch = min(THIN_COURSE if thin else WIDE_COURSE, z0 + h - z)
        grow = THIN_PROUD * 2 if thin else 0.0
        last = z + ch >= z0 + h - 0.01
        kit.box(cx, cy, z, w + grow, d + grow, ch, 'granite' if thin else 'stone', top if last else None)
        z += ch
        i += 1


def cornice(kit, cx, cy, z, w, d, overhang=0.35, height=0.34):
    """The projecting cornice slab that crowns each platform."""
    kit.box(cx, cy, z, w + overhang * 2, d + overhang * 2, height, 'granite', 'paving')


def heads(kit, cx, cy, w, d, z, spacing=2.6, faces=('front', 'left', 'right')):
    """Tenoned heads (cabezas clavas) set in a row below the cornice: a block head and a brow ridge."""
    if kit.lod:
        return
    def head(x, y, nx, ny):
        if nx:
            kit.box(x + nx * 0.22, y, z, 0.44, 0.5, 0.56, 'granite')
            kit.box(x + nx * 0.46, y, z + 0.36, 0.08, 0.54, 0.12, 'granite')
            kit.box(x + nx * 0.46, y, z + 0.1, 0.06, 0.2, 0.14, 'dark')
        else:
            kit.box(x, y + ny * 0.22, z, 0.5, 0.44, 0.56, 'granite')
            kit.box(x, y + ny * 0.46, z + 0.36, 0.54, 0.08, 0.12, 'granite')
            kit.box(x, y + ny * 0.46, z + 0.1, 0.2, 0.06, 0.14, 'dark')
    for face in faces:
        if face in ('front', 'back'):
            n = max(1, int(w / spacing))
            y = cy - d / 2 if face == 'front' else cy + d / 2
            ny = -1 if face == 'front' else 1
            for k in range(n):
                head(cx - w / 2 + w * (k + 0.5) / n, y, 0, ny)
        else:
            n = max(1, int(d / spacing))
            x = cx - w / 2 if face == 'left' else cx + w / 2
            nx = -1 if face == 'left' else 1
            for k in range(n):
                head(x, cy - d / 2 + d * (k + 0.5) / n, nx, 0)


def ducts(kit, cx, cy, w, d, z, spacing=3.2, face='front'):
    """Ventilation/drain duct mouths on a facade (galleries and ducts are documented; the rhythm is not)."""
    if kit.lod:
        return
    n = max(1, int(w / spacing))
    y = cy - d / 2 - 0.02
    for k in range(n):
        kit.box(cx - w / 2 + w * (k + 0.5) / n, y, z, 0.34, 0.06, 0.3, 'dark')


def stair(kit, cx, y_front, y_back, z0, z1, width, steps, key='granite', side_key='stone', north_key=None):
    """A stair with treads from y_front (at z0) to y_back (at z1), between two low side walls. With
    `north_key` the +X half is of that stone."""
    def tread(y0, z, width, rise):
        halves = ((cx, width, key),)
        if north_key:
            halves = ((cx - width / 4, width / 2, key), (cx + width / 4, width / 2, north_key))
        for x, w, k in halves:
            kit.box(x, (y0 + y_back) / 2, z, w, abs(y_back - y0), rise, k)

    run = (y_back - y_front) / steps
    rise = (z1 - z0) / steps
    if kit.lod:
        steps_lod = max(2, steps // 3)
        run = (y_back - y_front) / steps_lod
        rise = (z1 - z0) / steps_lod
        for s in range(steps_lod):
            y0 = y_front + run * s
            tread(y0, z0, width + 0.8, rise * (s + 1))
        return
    for s in range(steps):
        y0 = y_front + run * s
        tread(y0, z0 + rise * s, width, rise)
    for side in (-1, 1):
        sx = cx + side * (width / 2 + 0.25)
        lo = y_front
        v = [kit.bm.verts.new(c) for c in (
            (sx - 0.25, lo, z0), (sx + 0.25, lo, z0), (sx + 0.25, y_back, z0), (sx - 0.25, y_back, z0),
            (sx - 0.25, lo, z0 + 0.5), (sx + 0.25, lo, z0 + 0.5), (sx + 0.25, y_back, z1 + 0.4),
            (sx - 0.25, y_back, z1 + 0.4))]
        for idx in ((0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)):
            kit.bm.faces.new([v[i] for i in idx]).material_index = kit.mat(side_key)


def rock(kit, x, y, z, r, key, squash=0.7):
    """A rough stone: a jittered icosahedron (20 faces)."""
    res = bmesh.ops.create_icosphere(kit.bm, subdivisions=1, radius=1.0)
    for v in res['verts']:
        k = 1.0 + kit.rng.uniform(-0.22, 0.22)
        v.co = Vector((x + v.co.x * r * k, y + v.co.y * r * k, z + v.co.z * r * k * squash))
    for f in {f for v in res['verts'] for f in v.link_faces}:
        f.material_index = kit.mat(key)


def rock_heap(kit, x, y, count, spread, size=0.35, key='stone'):
    for _ in range(count if not kit.lod else max(2, count // 3)):
        a = kit.rng.random() * math.tau
        r = kit.rng.random() * spread
        z = size * 0.5 + (spread - r) * 0.3
        rock(kit, x + math.cos(a) * r, y + math.sin(a) * r, z, size * kit.rng.uniform(0.7, 1.2), key)


def block_stack(kit, x, y, rows=3, cols=3, rot=0.0):
    """Dressed blocks stacked to dry, ready for the facade."""
    ca, sa = math.cos(rot), math.sin(rot)
    for r in range(rows if not kit.lod else 1):
        for c in range(cols - r):
            u = (c - (cols - r - 1) / 2) * 0.95
            kit.box(x + u * ca, y + u * sa, r * 0.42, 0.85, 0.6, 0.4, 'granite' if (r + c) % 3 == 0 else 'stone')


def platform(kit, levels, front_stair=None, faces=('front', 'left', 'right', 'back')):
    """Stepped platform levels: each (w, d, h, back) with upper levels set back towards the rear (+Y)."""
    z = 0.0
    tops = []
    for k, (w, d, h, back) in enumerate(levels):
        cy = back
        coursed(kit, 0.0, cy, z, w, d, h, top='paving')
        cornice(kit, 0.0, cy, z + h - 0.02, w, d)
        # The terrace floor inside the cornice: packed and plastered, lighter than the walls.
        kit.box(0.0, cy, z + h + 0.3, w - 0.6, d - 0.6, 0.06, 'paving')
        heads(kit, 0.0, cy, w, d, z + h - 0.95, faces=faces)
        if k == 0:
            ducts(kit, 0.0, cy, w * 0.8, d, 1.1)
        z += h + 0.32
        tops.append((w, d, cy, z))
    return tops


def unfinished_walls(kit, w, d, height, seed, front_gap=0.0):
    """The first terrace going up: coursed walls, higher at the back corners, around an earth and rubble fill."""
    rng = random.Random(seed)
    t = 1.3
    runs = [((-w / 2, -d / 2), (w / 2, -d / 2)), ((w / 2, -d / 2), (w / 2, d / 2)),
            ((w / 2, d / 2), (-w / 2, d / 2)), ((-w / 2, d / 2), (-w / 2, -d / 2))]
    for i, (a, b) in enumerate(runs):
        length = math.dist(a, b)
        n = max(2, int(length / (2.4 if not kit.lod else 6.0)))
        for k in range(n):
            u0, u1 = k / n, (k + 1) / n
            mid = (u0 + u1) / 2
            # Higher at the back wall and the corners, lower towards the front centre (work in progress).
            corner = max(1.0 - mid * 2, mid * 2 - 1.0)
            h = height * (0.45 + 0.4 * corner + (0.25 if i == 2 else 0.0)) * rng.uniform(0.85, 1.05)
            if i == 0 and front_gap and abs(mid - 0.5) * length < front_gap / 2:
                continue
            x0, y0 = a[0] + (b[0] - a[0]) * u0, a[1] + (b[1] - a[1]) * u0
            x1, y1 = a[0] + (b[0] - a[0]) * u1, a[1] + (b[1] - a[1]) * u1
            cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
            horiz = abs(y1 - y0) < 1e-3
            sx = abs(x1 - x0) + (0 if horiz else t)
            sy = abs(y1 - y0) + (t if horiz else 0)
            coursed(kit, cx, cy, 0.0, sx, sy, h)
    # The fill inside: earth and rubble laid cell by cell, higher towards the back (work in progress), with
    # heaps of earth and stone on its surface and a work ramp from the front.
    iw, idp = w - t * 2 - 0.2, d - t * 2 - 0.2
    cols, rows = (4, 3) if not kit.lod else (2, 1)
    for c in range(cols):
        for r in range(rows):
            back = (r + 0.5) / rows
            fh = height * (0.25 + 0.35 * back) * rng.uniform(0.8, 1.15)
            cx = -iw / 2 + iw * (c + 0.5) / cols
            cy = -idp / 2 + idp * (r + 0.5) / rows
            kit.box(cx, cy, 0.0, iw / cols + 0.02, idp / rows + 0.02, fh, 'earth')
    if not kit.lod:
        for k in range(10):
            x, y = rng.uniform(-iw / 2.4, iw / 2.4), rng.uniform(-idp / 2.6, idp / 2.6)
            top = height * (0.25 + 0.35 * (y / idp + 0.5))
            rock(kit, x, y, top, rng.uniform(0.8, 1.4), 'earth', squash=0.35)
        for k in range(8):
            x, y = rng.uniform(-iw / 2.4, iw / 2.4), rng.uniform(-idp / 2.6, idp / 2.6)
            top = height * (0.25 + 0.35 * (y / idp + 0.5))
            rock(kit, x, y, top + 0.2, rng.uniform(0.35, 0.6), 'stone')
    v = [kit.bm.verts.new(c) for c in (
        (-1.4, -d / 2 - 4.0, 0.0), (1.4, -d / 2 - 4.0, 0.0), (1.4, -d / 2 + t, height * 0.3),
        (-1.4, -d / 2 + t, height * 0.3), (-1.4, -d / 2 + t, 0.0), (1.4, -d / 2 + t, 0.0))]
    for idx in ((0, 1, 2, 3), (1, 5, 2), (0, 3, 4)):
        kit.bm.faces.new([v[i] for i in idx]).material_index = kit.mat('earth')


def new_kit(lod, seed):
    return ak.Kit(MATS, ORDER, lod, seed)


# --------------------------------------------------------------------------------------------- pieces

# Edificio B: the Old Temple's core, 18 wide on its plaza front and 16 deep; three terraces, ~11 m.
B_LEVELS = [(18.0, 16.0, 4.4, 0.0), (14.6, 12.6, 3.4, 1.4), (11.0, 9.4, 2.8, 2.6)]


def edificio_b(mats, lod):
    kit = new_kit(lod, 201)
    platform(kit, B_LEVELS)
    # The stair from the Plaza Circular up to the first terrace, and the gallery mouths beside it (the Lanzón
    # gallery is reached from the temple; its position here is a reading aid).
    w, d, h, _ = B_LEVELS[0]
    stair(kit, 0.0, -d / 2 - 4.2, -d / 2 + 0.2, 0.0, h + 0.32, 3.2, 12)
    for side in (-1, 1):
        kit.box(side * 4.2, -d / 2 - 0.03, 0.0, 1.0, 0.08, 1.7, 'dark')
        kit.box(side * 4.2, -d / 2 - 0.06, 1.7, 1.5, 0.12, 0.28, 'granite')
    return kit


def edificio_b_foundation(mats, lod):
    kit = new_kit(lod, 202)
    w, d, h, _ = B_LEVELS[0]
    unfinished_walls(kit, w, d, h * 0.7, 202, front_gap=3.0)
    rock_heap(kit, -w / 2 - 2.4, -d / 2 + 2.0, 9, 1.4)
    block_stack(kit, w / 2 + 2.2, -d / 2 + 3.0, rot=math.pi / 2)
    block_stack(kit, w / 2 + 2.2, 2.0, rot=math.pi / 2)
    return kit


# The Old Temple's wings, the arms of the U: 16 long, 8 deep, two terraces.
WING_LEVELS = [(16.0, 8.0, 4.0, 0.0), (12.4, 5.4, 2.8, 0.9)]


def wing(mats, lod):
    kit = new_kit(lod, 211)
    platform(kit, WING_LEVELS)
    return kit


def wing_foundation(mats, lod):
    kit = new_kit(lod, 212)
    w, d, h, _ = WING_LEVELS[0]
    unfinished_walls(kit, w, d, h * 0.65, 212)
    rock_heap(kit, -w / 2 - 1.8, 0.0, 6, 1.0)
    return kit


# Edificio A: the New Temple, 26 on its east front and 18 deep; three terraces, ~15 m.
A_LEVELS = [(26.0, 18.0, 6.0, 0.0), (21.6, 14.6, 4.6, 1.4), (16.4, 10.6, 3.6, 2.8)]


def edificio_a(mats, lod):
    kit = new_kit(lod, 221)
    platform(kit, A_LEVELS)
    return kit


def edificio_a_foundation(mats, lod):
    kit = new_kit(lod, 222)
    w, d, h, _ = A_LEVELS[0]
    unfinished_walls(kit, w, d, h * 0.62, 222, front_gap=3.0)
    rock_heap(kit, -w / 2 - 2.6, -d / 2 + 3.0, 10, 1.6)
    rock_heap(kit, w / 2 + 2.6, d / 2 - 3.0, 8, 1.4)
    block_stack(kit, w / 2 + 2.4, -d / 2 + 2.5, rot=math.pi / 2)
    block_stack(kit, -w / 2 - 2.4, d / 2 - 2.0, rot=math.pi / 2)
    return kit


def portada(mats, lod):
    """The Portada de las Falcónidas: a stair to a landing, two cylindrical columns between rectangular jambs
    and the facade split in a white south half (-X) and a black north half (+X), its frieze broken over the
    columns. 10 wide, 4 deep, set against the New Temple's east wall (its back is at +Y)."""
    kit = new_kit(lod, 231)
    w, d = 10.0, 4.0
    landing = 1.8
    # The base and its stair (white steps to the south, black to the north, as the two halves).
    kit.box(0.0, 0.6, 0.0, w, d - 1.2, landing, 'stone', 'granite')
    stair(kit, 0.0, -d / 2 - 2.4, -d / 2 + 0.6, 0.0, landing, 4.4, 7, key='granite', north_key='black')
    # The two halves of the facade, up to the cornice.
    top = 8.2
    for side, key in ((-1, 'granite'), (1, 'black')):
        x0 = side * 1.9
        x1 = side * (w / 2)
        kit.box((x0 + x1) / 2, 1.2, landing, abs(x1 - x0), d - 2.4, top - landing, key)
        # The jamb and the frieze over its half, stopping short of the columns.
        kit.box(side * 1.75, 0.0, landing, 0.6, 0.7, 4.3, key)
        kit.box((side * 1.6 + x1) / 2, 0.0, landing + 4.3, abs(x1 - side * 1.6), 0.9, 0.7, key)
        kit.box((x0 + x1) / 2, 0.0, top - 0.02, abs(x1 - x0) + 0.4, 1.4, 0.34, key)
        if not lod:
            for k in range(3):
                kit.box((x0 + x1) / 2 + side * (k - 1) * 0.9, -0.45, landing + 4.45, 0.42, 0.08, 0.4, 'dark')
    # The doorway behind the columns and the two cylindrical columns.
    kit.box(0.0, 0.9, landing, 3.2, 0.2, 4.3, 'dark')
    for side, key in ((-1, 'granite'), (1, 'black')):
        kit.cylinder(side * 0.75, 0.1, landing, landing + 4.3, 0.36, key, sides=10 if not lod else 6)
        kit.box(side * 0.75, 0.1, landing, 0.86, 0.86, 0.18, key)
    return kit


def plaza_circular(mats, lod):
    """The sunken circular plaza: a paved floor inside a ring wall with two bands of carved slabs and two
    opposed stairs on the east-west axis (-Y and +Y here). 15 across, the rim 1.5 above the floor."""
    kit = new_kit(lod, 241)
    r_in, r_out = 6.4, 7.6
    rim = 1.5
    segs = 40 if not lod else 16
    gap = 0.2  # half-angle (radians) of each stair opening

    def arc_band(r0, r1, z0, z1, key, a0, a1, n, top=None):
        for k in range(n):
            t0, t1 = a0 + (a1 - a0) * k / n, a0 + (a1 - a0) * (k + 1) / n
            pts = [(r0 * math.cos(t0), r0 * math.sin(t0)), (r1 * math.cos(t0), r1 * math.sin(t0)),
                   (r1 * math.cos(t1), r1 * math.sin(t1)), (r0 * math.cos(t1), r0 * math.sin(t1))]
            kit.prism(pts, z0, z1, key, top)

    kit.prism([(r_in * math.cos(a), r_in * math.sin(a)) for a in
               (math.tau * k / segs for k in range(segs))], -0.3, 0.22, 'yellow')
    # The line of black limestone blocks along the plaza's east-west axis.
    kit.box(0.0, 0.0, 0.2, 0.42, 2 * r_in - 0.3, 0.05, 'black')
    for a0, a1 in ((-math.pi / 2 + gap, math.pi / 2 - gap), (math.pi / 2 + gap, 3 * math.pi / 2 - gap)):
        n = segs // 2
        if lod:
            arc_band(r_in, r_out, 0.0, rim, 'stone', a0, a1, n, 'paving')
        else:
            # Lower band of slabs, a stone course, the upper band of slabs, the coping.
            arc_band(r_in, r_out, 0.0, 0.62, 'granite', a0, a1, n)
            arc_band(r_in + 0.06, r_out, 0.62, 0.8, 'stone', a0, a1, n)
            arc_band(r_in, r_out, 0.8, 1.32, 'granite', a0, a1, n)
            arc_band(r_in - 0.08, r_out + 0.1, 1.32, rim, 'stone', a0, a1, n, 'paving')
            # Joints between the carved slabs read as thin dark lines on the inner face.
            for k in range(n):
                t = a0 + (a1 - a0) * (k + 0.5) / n
                for z0 in (0.05, 0.85):
                    kit.box((r_in - 0.01) * math.cos(t), (r_in - 0.01) * math.sin(t), z0, 0.05, 0.05, 0.42, 'dark')
        # The outer platform ring around the rim.
        arc_band(r_out, r_out + 1.2, 0.0, rim - 0.2, 'stone', a0, a1, n // 2 if lod else n, 'paving')
    # Stairs in the two openings, down from the rim to the floor (the floor is at ground level here).
    for sign in (-1, 1):
        y_out = sign * (r_out + 1.2)
        y_in = sign * (r_in - 0.4)
        steps = 4 if not lod else 2
        run = (y_in - y_out) / steps
        for s in range(steps):
            kit.box(0.0, y_out + run * (s + 0.5), 0.0, 2.6, abs(run) + 0.02, (rim - 0.2) * (1 - s / steps), 'granite')
    return kit


def plaza_mayor(mats, lod):
    """The square sunken plaza in front of the Portada: a paved floor, low platforms on three sides and a
    broad stair on its west side (-Y here, towards the Portada). 18 by 18."""
    kit = new_kit(lod, 251)
    s = 18.0
    kit.box(0.0, 0.0, -0.3, s - 2.4, s - 2.4, 0.52, 'paving')
    h = 1.2
    # North, south and east platforms (the west side opens on the stair).
    for cx, cy, sx, sy in ((0.0, s / 2 - 0.6, s, 1.2), (-(s / 2 - 0.6), 0.6, 1.2, s - 1.2),
                           ((s / 2 - 0.6), 0.6, 1.2, s - 1.2)):
        coursed(kit, cx, cy, 0.0, sx, sy, h)
    for side in (-1, 1):
        coursed(kit, side * (s / 2 - 2.6), -(s / 2 - 0.6), 0.0, 5.2, 1.2, h)
    steps = 4 if not lod else 2
    for k in range(steps):
        kit.box(0.0, -(s / 2 - 0.6) + (k - steps / 2) * 0.1, 0.0, s - 10.4, 1.2, h * (1 - k / steps), 'granite')
    return kit


def house(mats, lod):
    """A fieldstone dwelling with a thatch gable roof and a door on its front: 5.2 by 4.2."""
    kit = new_kit(lod, 261)
    w, d, h = 5.2, 4.2, 2.1
    ak.wall(kit, w, d, h, 0.42, front=((w / 2, 0.9, 1.5, 0.0),), wall_key='fieldstone', hole_key='dark')
    ak.gable_roof(kit, w, d, h, 1.7, 'thatch', overhang=0.45, end_overhang=0.3)
    # Gable ends under the thatch.
    for side in (-1, 1):
        x = side * (w / 2 - 0.21)
        v = [kit.bm.verts.new(c) for c in ((x, -d / 2, h), (x, d / 2, h), (x, 0.0, h + 1.6))]
        kit.bm.faces.new(v).material_index = kit.mat('fieldstone')
    if not lod:
        rock_heap(kit, w / 2 + 0.9, -d / 2 + 0.4, 3, 0.4, 0.25)
    return kit


def house_long(mats, lod):
    """A longer fieldstone house, two rooms under one roof: 8.4 by 4.2."""
    kit = new_kit(lod, 262)
    w, d, h = 8.4, 4.2, 2.1
    ak.wall(kit, w, d, h, 0.42, front=((w / 2 - 2.0, 0.9, 1.5, 0.0), (w / 2 + 2.0, 0.9, 1.5, 0.0)), wall_key='fieldstone',
            hole_key='dark')
    kit.box(0.0, 0.0, 0.0, 0.36, d - 0.6, h, 'fieldstone')
    ak.gable_roof(kit, w, d, h, 1.7, 'thatch', overhang=0.45, end_overhang=0.3)
    for side in (-1, 1):
        x = side * (w / 2 - 0.21)
        v = [kit.bm.verts.new(c) for c in ((x, -d / 2, h), (x, d / 2, h), (x, 0.0, h + 1.6))]
        kit.bm.faces.new(v).material_index = kit.mat('fieldstone')
    return kit


def camp_ramada(mats, lod):
    """The masons' shelter: four poles and a thatch cover over the tools and the water jars (assumed)."""
    kit = new_kit(lod, 271)
    w, d, h = 4.0, 3.2, 2.3
    for sx in (-1, 1):
        for sy in (-1, 1):
            kit.cylinder(sx * (w / 2 - 0.2), sy * (d / 2 - 0.2), 0.0, h, 0.09, 'wood', sides=6)
    kit.box(0.0, 0.0, h, w + 0.5, d + 0.5, 0.24, 'thatch')
    if not lod:
        for k in range(3):
            kit.cylinder(-1.0 + k * 0.7, 0.6, 0.0, 0.62, 0.24, 'earth', sides=8)
        block_stack(kit, 0.4, -0.6, rows=2, cols=2)
    return kit


def stone_yard(mats, lod):
    """Dressed blocks and loose stone waiting for the facade (inferred)."""
    kit = new_kit(lod, 281)
    block_stack(kit, -1.0, 0.0, rows=3, cols=4)
    block_stack(kit, 1.6, 0.8, rows=2, cols=3, rot=0.4)
    rock_heap(kit, 1.2, -1.0, 7, 0.9, 0.3)
    return kit


def fair_ramada(mats, lod):
    """A pilgrimage-fair ramada: poles, a woven cover and goods laid out under it (assumed form)."""
    kit = new_kit(lod, 291)
    w, d, h = 4.4, 3.4, 2.2
    for sx in (-1, 1):
        for sy in (-1, 1):
            kit.cylinder(sx * (w / 2 - 0.2), sy * (d / 2 - 0.2), 0.0, h, 0.08, 'wood', sides=6)
    # A sloped woven cover with some thickness (two faces would be one plane drawn twice).
    cover = ((-w / 2 - 0.3, -d / 2 - 0.3, h - 0.2), (w / 2 + 0.3, -d / 2 - 0.3, h - 0.2),
             (w / 2 + 0.3, d / 2 + 0.3, h + 0.35), (-w / 2 - 0.3, d / 2 + 0.3, h + 0.35))
    top = [kit.bm.verts.new((x, y, z + 0.12)) for x, y, z in cover]
    bot = [kit.bm.verts.new(c) for c in cover]
    kit.bm.faces.new(top).material_index = kit.mat('thatch')
    kit.bm.faces.new(list(reversed(bot))).material_index = kit.mat('thatch')
    for i in range(4):
        j = (i + 1) % 4
        kit.bm.faces.new((bot[i], bot[j], top[j], top[i])).material_index = kit.mat('thatch')
    kit.box(0.0, 0.2, 0.0, w - 0.8, d - 1.2, 0.08, 'earth')
    if not lod:
        for k in range(5):
            x = -1.5 + k * 0.75
            kit.cylinder(x, 0.4, 0.08, 0.5, 0.2 + 0.04 * (k % 2), 'earth' if k % 2 else 'black', sides=8)
        for k in range(3):
            kit.box(-1.0 + k * 1.0, -0.6, 0.08, 0.6, 0.45, 0.32, 'thatch')
    return kit


ASSETS = {
    'edificio_b': edificio_b,
    'edificio_b_foundation': edificio_b_foundation,
    'wing': wing,
    'wing_foundation': wing_foundation,
    'edificio_a': edificio_a,
    'edificio_a_foundation': edificio_a_foundation,
    'portada': portada,
    'plaza_circular': plaza_circular,
    'plaza_mayor': plaza_mayor,
    'house': house,
    'house_long': house_long,
    'camp_ramada': camp_ramada,
    'stone_yard': stone_yard,
    'fair_ramada': fair_ramada,
}

BUDGET = {name: ak.MONUMENT_BUDGET for name in (
    'edificio_b', 'edificio_b_foundation', 'edificio_a', 'edificio_a_foundation', 'portada', 'plaza_circular',
    'plaza_mayor', 'wing', 'wing_foundation')}

CONFIDENCE = {
    'edificio_b': 'inferred',
    'edificio_b_foundation': 'inferred',
    'wing': 'inferred',
    'wing_foundation': 'inferred',
    'edificio_a': 'inferred',
    'edificio_a_foundation': 'inferred',
    'portada': 'documented',
    'plaza_circular': 'documented',
    'plaza_mayor': 'inferred',
    'house': 'inferred',
    'house_long': 'inferred',
    'camp_ramada': 'assumed',
    'stone_yard': 'inferred',
    'fair_ramada': 'assumed',
}

ORDER = list(MATERIALS)
MATS: dict = {}


def main():
    import bpy
    # run_kit builds the materials itself; the piece builders read them through new_kit.
    original = ak.build_materials

    def build_and_keep(materials):
        mats = original(materials)
        MATS.update(mats)
        return mats

    ak.build_materials = build_and_keep
    try:
        ak.run_kit(
            kit=KIT,
            materials=MATERIALS,
            tile=TILE,
            assets=ASSETS,
            budgets=BUDGET,
            confidence=CONFIDENCE,
            sources=[
                'docs/historia/campanas/chavin.md',
                'docs/design/chavin-sacred-site.md',
                'docs/historia/arquitectura.md',
            ],
            collision='CHAVIN_CITY_BLOCKERS in src/model/defs/chavinCity.ts',
            export_dir=EXPORT_DIR,
            game_dir=GAME_DIR,
            source_blend=SOURCE_BLEND,
            folds=FOLDS,
            tint_sets={'flat': ('paving', 'yellow', 'earth'), 'earth': ('earth', 'thatch'), 'dark': ('dark', 'wood')},
        )
    finally:
        ak.build_materials = original
    del bpy


if __name__ == '__main__':
    main()
