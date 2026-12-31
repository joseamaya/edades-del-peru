"""Build the colonial architecture kit as LOD0/LOD1 GLBs: the plaza, church, cabildo and houses shared by
Lima (1535, 1821), Cusco (1780, 1814) and Miraflores (1881).

Pieces and their evidence (docs/historia/arquitectura.md, docs/design/colonial-site.md,
docs/historia/campanas/{lima,lima_1821,junta_cusco,miraflores,tupac_amaru}.md; Harth-Terré, *Contribución al
estudio de la arquitectura colonial*; Gutiérrez, *Arquitectura virreinal*):

- Cathedral. Documented: a nave of adobe/quincha with a tiled gable roof, an attached bell tower and arched
  doorways; it fronts the Plaza Mayor. Assumed: the 24 x 12 m footprint, the 17 m tower, the number of side
  windows, compressed for the RTS scale.
- Cabildo. Documented: the town hall stood on the plaza with an arcade below and a gallery above (Lima's
  cabildo; the Cusco cabildo of 1814). Assumed: five arches, the balcony, the roof.
- Casona. Documented: two-storey adobe/quincha houses with tiled roofs; Lima's closed wooden balconies over
  the street (the «balcón de cajón»). Assumed: bay count, balcony depth and window rhythm.
- Portal (arcade). Documented: the portales around the Plaza Mayor sheltered the shops. Assumed: bay count.
- Plaza. Documented: an open, paved square with a fountain. Assumed: paving pattern and kerb.
- Fountain. Documented: the colonial plaza fountain (the Lima pileta). Assumed: basin and column profile.
- Patio wall. Documented: adobe/quincha walls with a stone coping. Assumed: height and length.
- The founding of Lima (`rancho`, `solar`, `iglesia`, `almacen`, `caballeriza`, `casa_curaca`, `traza`, `picota`,
  `adobera`, `amarradero`): see the block
  that builds them. No tile, no paving and no fountain: those came later.

- The city of the Cusco (`catedral_cusco`, `compania`, `merced`, `portales`, `manzana`, `manzana_adobe`, `plaza_cusco`,
  `plaza_regocijo`, `acequia`): see the block that builds them.
- The highland villages (`casa_paja`, `casas_paja`, `galeria`, `crujia`): see the block that builds them.

Game-safe output follows the Caral/Cusco kits: Principled BSDF only, flat colours, irregularity in geometry
and a COLOR_0 tint, at most 10 materials for the whole kit. Units are game metres (a person is 1.86). +Z up in
Blender, exported Y-up; the front (doors, arcades) faces -Y in Blender, i.e. +Z in the game. Origin at the
footprint centre, ground level.

Run from the repository root:
  blender --background --python scripts/blender/build_colonial_architecture_kit.py -- [--only=casona]
"""

import json
import math
import os
import random
import shutil
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector, noise

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import arch_kit as ak  # noqa: E402  (needs the script directory on sys.path)

EXPORT_DIR = os.path.join(ROOT, 'art-src', 'blender', 'exports', 'colonial', 'architecture')
GAME_DIR = os.path.join(ROOT, 'src', 'assets', 'architecture', 'colonial')
SOURCE_BLEND = os.path.join(ROOT, 'art-src', 'blender', 'scenes', 'colonial_architecture_kit.blend')

LOD0_BUDGET = 5000
LOD1_BUDGET = 1500
# The cathedral (nave, bell tower, atrium) is a monument piece and keeps the Caral Pyramid Mayor's allowance.
MONUMENT_BUDGET = (8000, 2400)


def hex_rgb(value):
    value = value.lstrip('#')
    return tuple(((int(value[i:i + 2], 16) / 255.0) ** 2.2) for i in (0, 2, 4))


MATERIALS = {
    'plaster': ('MAT-Arch_ColonialPlaster', hex_rgb('#e2d6bd'), 0.95),
    'adobe': ('MAT-Arch_ColonialAdobe', hex_rgb('#c9a878'), 0.96),
    'tile': ('MAT-Arch_ColonialTile', hex_rgb('#a5523a'), 0.9),
    'wood': ('MAT-Arch_ColonialWood', hex_rgb('#5a3b28'), 0.9),
    'stone': ('MAT-Arch_ColonialStone', hex_rgb('#9a958a'), 0.92),
    # The plaza floor has its own light paving set at runtime, so the kerb, fountain and bands keep the
    # wall stone and the floor does not inherit its dark mortar.
    'paving': ('MAT-Arch_ColonialPaving', hex_rgb('#b8a98f'), 0.95),
    'dark': ('MAT-Arch_ColonialDark', hex_rgb('#241b15'), 1.0),
    # The coursed blocks of the great churches.
    'ashlar': ('MAT-Arch_ColonialAshlar', hex_rgb('#a99c8c'), 0.92),
    # Small round stones set in earth: the squares of the Cusco.
    'cobble': ('MAT-Arch_ColonialCobble', hex_rgb('#9c8a6e'), 0.97),
    # The cane mats («esteras») of the first roofs.
    'mat': ('MAT-Arch_ColonialMat', hex_rgb('#b79a66'), 0.96),
}

# Set once by `main`, for the pieces that merge a house of their own.
MATS = {}

TILE = {
    'MAT-Arch_ColonialPlaster': 2.6,
    'MAT-Arch_ColonialAdobe': 2.8,
    'MAT-Arch_ColonialTile': 1.4,
    'MAT-Arch_ColonialWood': 1.2,
    'MAT-Arch_ColonialStone': 2.2,
    'MAT-Arch_ColonialPaving': 4.0,
    'MAT-Arch_ColonialAshlar': 3.0,
    'MAT-Arch_ColonialCobble': 4.2,
    'MAT-Arch_ColonialDark': 1.5,
    'MAT-Arch_ColonialMat': 1.6,
}


parse_args = ak.parse_args  # shared helper


def build_materials():
    mats = {}
    for key, (name, color, rough) in MATERIALS.items():
        mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
        mat.use_nodes = True
        bsdf = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        bsdf.inputs['Base Color'].default_value = (*color, 1.0)
        bsdf.inputs['Roughness'].default_value = rough
        bsdf.inputs['Metallic'].default_value = 0.0
        mats[key] = mat
    return mats


class Kit:
    """A bmesh plus the material slots it uses, with the shared building helpers."""

    def __init__(self, mats, lod, seed):
        self.bm = bmesh.new()
        self.order = list(MATERIALS)
        self.mats = [mats[k] for k in self.order]
        self.lod = lod
        self.rng = random.Random(seed)

    def mat(self, key):
        return self.order.index(key)

    def shell(self, build):
        """Build a closed volume in its own bmesh, let Blender orient its faces outward, then merge it."""
        main, self.bm = self.bm, bmesh.new()
        build()
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        mesh = bpy.data.meshes.new('shell')
        self.bm.to_mesh(mesh)
        self.bm.free()
        self.bm = main
        self.bm.from_mesh(mesh)
        bpy.data.meshes.remove(mesh)

    def face(self, verts, key):
        vs = [self.bm.verts.new(v) for v in verts]
        f = self.bm.faces.new(vs)
        f.material_index = self.mat(key)
        return f

    def prism(self, outline, z0, z1, key, top_key=None, bottom=False, side_key=None):
        """Extrude a closed XY outline (counter-clockwise seen from above) from z0 to z1."""
        n = len(outline)
        lo = [self.bm.verts.new((x, y, z0)) for x, y in outline]
        hi = [self.bm.verts.new((x, y, z1)) for x, y in outline]
        top = self.bm.faces.new(hi)
        top.material_index = self.mat(top_key or key)
        if bottom:
            b = self.bm.faces.new(list(reversed(lo)))
            b.material_index = self.mat(key)
        for i in range(n):
            j = (i + 1) % n
            f = self.bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
            f.material_index = self.mat(side_key or key)
        return top

    def box(self, cx, cy, z0, sx, sy, sz, key, top_key=None):
        hx, hy = sx / 2, sy / 2
        self.prism([(cx - hx, cy - hy), (cx + hx, cy - hy), (cx + hx, cy + hy), (cx - hx, cy + hy)],
                   z0, z0 + sz, key, top_key)

    def slab(self, p0, p1, thick, outline, key):
        """A vertical wall slab between XY points p0 -> p1 from a 2D outline in (u along the wall, v up)
        coordinates, extruded `thick` across the wall. Concave outlines (door notches) are fine."""
        a = Vector((p0[0], p0[1], 0))
        d = Vector((p1[0] - p0[0], p1[1] - p0[1], 0))
        length = d.length
        d.normalize()
        out = Vector((d.y, -d.x, 0))  # right-hand normal: the wall's outer side for a CCW building
        half = thick / 2
        front = [self.bm.verts.new(a + d * u + out * half + Vector((0, 0, v))) for u, v in outline]
        back = [self.bm.verts.new(a + d * u - out * half + Vector((0, 0, v))) for u, v in outline]
        f = self.bm.faces.new(front)
        f.material_index = self.mat(key)
        b = self.bm.faces.new(list(reversed(back)))
        b.material_index = self.mat(key)
        n = len(outline)
        for i in range(n):
            j = (i + 1) % n
            s = self.bm.faces.new((front[j], front[i], back[i], back[j]))
            s.material_index = self.mat(key)
        return length


# ---------------------------------------------------------------------------------------------- pieces

def opening_outline(length, height, openings):
    """A wall face in (u, v) with arched openings cut out of its foot. Openings are
    `(u_center, width, spring, rise)`; `rise = 0` gives a rectangular opening."""
    pts = [(0.0, 0.0)]
    for uc, width, spring, rise in sorted(openings):
        left, right = uc - width / 2, uc + width / 2
        pts += [(left, 0.0), (left, spring)]
        if rise > 0:
            steps = 6 if rise > 0.3 else 3
            for i in range(1, steps):
                a = math.pi - i * math.pi / steps
                pts.append((uc + (width / 2) * math.cos(a), spring + rise * math.sin(a)))
        pts += [(right, spring), (right, 0.0)]
    pts += [(length, 0.0), (length, height), (0.0, height)]
    return pts


def wall(kit, w, d, height, thick, front=(), sides=(), back=(), key='plaster'):
    """Four walls of a rectangular building; ground-level openings are real holes, the outer face sits on
    the footprint. Openings are `(u_center, width, spring, rise)` in wall coordinates."""
    hx, hy = w / 2, d / 2
    corners = [(-hx, -hy), (hx, -hy), (hx, hy), (-hx, hy)]
    for i in range(4):
        p0, p1 = corners[i], corners[(i + 1) % 4]
        length = math.dist(p0, p1)
        dx, dy = (p1[0] - p0[0]) / length, (p1[1] - p0[1]) / length
        nx, ny = dy, -dx
        q0 = (p0[0] - nx * thick / 2, p0[1] - ny * thick / 2)
        q1 = (p1[0] - nx * thick / 2, p1[1] - ny * thick / 2)
        openings = (front, sides, back, sides)[i]
        kit.slab(q0, q1, thick, opening_outline(length, height, openings), key)
        for uc, width, spring, rise in openings:
            ox, oz = p0[0] + dx * uc + nx * 0.02, p0[1] + dy * uc + ny * 0.02
            kit.box(ox, oz, 0.0, width, 0.06, spring + rise, 'dark')


def window(kit, face, u, z, width, height, side, w, d, sill='plaster'):
    """A dark window recess with a stone sill on one facade. `face` is 'front' (-Y), 'back' (+Y) or
    'side' (±X, `side` = -1/+1)."""
    if face == 'front':
        x, y, sx, sy = u, -d / 2 + 0.03, width, 0.08
    elif face == 'back':
        x, y, sx, sy = u, d / 2 - 0.03, width, 0.08
    else:
        x, y, sx, sy = side * (w / 2 - 0.03), u, 0.08, width
    kit.box(x, y, z, sx, sy, height, 'dark')
    kit.box(x, y, z - 0.08, sx + 0.16, sy + 0.08, 0.1, sill)


def pyramid(kit, cx, cy, w, d, z, height, key):
    """A four-sided pyramid cap with a thin base slab."""
    base = [(cx - w / 2, cy - d / 2), (cx + w / 2, cy - d / 2), (cx + w / 2, cy + d / 2), (cx - w / 2, cy + d / 2)]
    kit.prism(base, z, z + 0.06, key)
    bv = [kit.bm.verts.new((x, y, z + 0.06)) for x, y in base]
    apex = kit.bm.verts.new((cx, cy, z + height))
    for i in range(4):
        j = (i + 1) % 4
        f = kit.bm.faces.new((bv[i], bv[j], apex))
        f.material_index = kit.mat(key)


def tile_roof(kit, w, d, eave_z, rise, overhang=0.55, end_overhang=0.35, thick=0.22):
    """A tiled gable roof along X: two thick slopes, a ridge tile and a slight sag at the eave."""
    segs = 8 if kit.lod == 0 else 2
    hx = w / 2 + end_overhang
    hy = d / 2 + overhang
    ridge_z = eave_z + rise
    for side in (-1, 1):
        def slope(side=side):
            nrm = Vector((0, side * rise, d / 2)).normalized()
            under = -nrm * thick
            top = [Vector((-hx + 2 * hx * i / segs, 0.0, ridge_z)) for i in range(segs + 1)]
            low = [Vector((-hx + 2 * hx * i / segs, side * hy,
                           eave_z - (0.0 if kit.lod else kit.rng.uniform(-0.03, 0.04))))
                   for i in range(segs + 1)]
            tv = [kit.bm.verts.new(p) for p in top]
            lv = [kit.bm.verts.new(p) for p in low]
            tb = [kit.bm.verts.new(p + under) for p in top]
            lb = [kit.bm.verts.new(p + under) for p in low]
            for i in range(segs):
                for quad in ((tv[i], tv[i + 1], lv[i + 1], lv[i]), (tb[i], lb[i], lb[i + 1], tb[i + 1]),
                             (lv[i], lv[i + 1], lb[i + 1], lb[i]), (tv[i], tb[i], tb[i + 1], tv[i + 1])):
                    f = kit.bm.faces.new(quad)
                    f.material_index = kit.mat('tile')
            for end in (0, segs):
                f = kit.bm.faces.new((tv[end], lv[end], lb[end], tb[end]))
                f.material_index = kit.mat('tile')
        kit.shell(slope)
    kit.prism([(-hx, -0.18), (hx, -0.18), (hx, 0.18), (-hx, 0.18)], ridge_z - 0.04, ridge_z + 0.14, 'tile')


def balcony(kit, w, y, z, depth=1.0, rail=1.0):
    """A closed wooden balcony («balcón de cajón») across a facade: floor, corbels, rails and panels."""
    kit.box(0.0, y - depth / 2, z, w, depth, 0.14, 'wood')
    for sx in (-1, 1):
        kit.box(sx * (w / 2 - 0.2), y - depth / 2, z - 0.45, 0.18, 0.45, 0.5, 'wood')
    kit.box(0.0, y - depth + 0.06, z + 0.14, w, 0.08, 0.08, 'wood')
    kit.box(0.0, y - depth + 0.06, z + rail, w, 0.1, 0.1, 'wood')
    count = 7 if kit.lod == 0 else 3
    for i in range(count):
        x = -w / 2 + w * (i + 0.5) / count
        kit.box(x, y - depth + 0.06, z + 0.2, 0.07, 0.07, rail - 0.06, 'wood')
    for sx in (-1, 1):
        kit.box(sx * (w / 2 - 0.04), y - depth / 2, z + 0.14, 0.08, depth, rail, 'wood')


def catedral(mats, lod):
    """Nave and bell tower with arched doorways, a tiled gable roof and a stone cross."""
    kit = Kit(mats, lod, 101)
    w, d, wall_h, thick = 24.0, 12.0, 8.5, 0.9
    # Wall coordinates run 0..w from the front-left corner; the tower covers u 1.3..6.7.
    front = [(13.0, 2.8, 3.4, 1.3), (8.0, 1.8, 2.6, 0.9), (18.0, 1.8, 2.6, 0.9)]
    wall(kit, w, d, wall_h, thick, front=front)
    for face, u in (('front', -9.0), ('front', 9.0), ('back', -6.0), ('back', 6.0)):
        window(kit, face, u, 5.2, 1.3, 2.2, 1, w, d)
    for side in (-1, 1):
        for u in (-6.0, 0.0, 6.0):
            window(kit, 'side', u, 5.2, 1.3, 2.2, side, w, d)
    tile_roof(kit, w, d, wall_h, 3.2, overhang=0.7, end_overhang=0.45)
    # Tower at the front-left, above the nave.
    tw, td, th = 5.4, 5.4, 17.0
    tx, ty = -8.0, -3.0
    kit.box(tx, ty, 0.0, tw, td, th, 'plaster')
    belfry = 11.2
    for side in (-1, 1):
        kit.box(tx + side * (tw / 2 - 0.03), ty, belfry, 0.06, 1.5, 2.6, 'dark')
        kit.box(tx, ty + side * (td / 2 - 0.03), belfry, 1.5, 0.06, 2.6, 'dark')
    for z in (th - 0.5, belfry - 0.35, wall_h - 0.4):
        kit.box(tx, ty, z, tw + 0.5, td + 0.5, 0.22, 'stone')
    pyramid(kit, tx, ty, tw + 0.6, td + 0.6, th - 0.4, 4.6, 'tile')
    kit.box(tx, ty, th + 4.25, 0.16, 0.16, 1.4, 'stone')
    kit.box(tx, ty, th + 4.75, 0.8, 0.14, 0.16, 'stone')
    return kit


def cabildo(mats, lod):
    """Two-storey town hall: five-arched arcade below, gallery and balcony above, tiled roof."""
    kit = Kit(mats, lod, 111)
    w, d, height, thick = 16.0, 9.0, 7.2, 0.8
    arches = [(w * (i + 0.5) / 5, 2.1, 2.3, 0.8) for i in range(5)]
    wall(kit, w, d, height, thick, front=arches)
    for i in range(5):
        window(kit, 'front', w * (i + 0.5) / 5 - w / 2, 4.5, 1.1, 1.5, 1, w, d)
    kit.box(0.0, 0.0, 3.6, w + 0.4, d + 0.4, 0.2, 'plaster')
    balcony(kit, 6.0, -d / 2 - 0.04, 3.8, depth=1.0)
    tile_roof(kit, w, d, height, 2.0, overhang=0.6)
    return kit


def casona(mats, lod):
    """A two-storey house with a closed wooden balcony over the street and a tiled gable roof."""
    kit = Kit(mats, lod, 121)
    w, d, storey, thick = 9.0, 8.0, 3.2, 0.7
    wall(kit, w, d, storey * 2, thick, front=[(w / 2, 1.5, 2.6, 0.0)])
    for u in (-3.2, 3.2):
        window(kit, 'front', u, 1.0, 1.0, 1.1, 1, w, d)
    for u in (-2.9, 2.9):
        window(kit, 'front', u, 4.5, 1.1, 1.4, 1, w, d)
    kit.box(0.0, 0.0, storey, w + 0.3, d + 0.3, 0.16, 'plaster')
    balcony(kit, 6.0, -d / 2 - 0.04, storey + 0.16, depth=1.0)
    tile_roof(kit, w, d, storey * 2, 1.9, overhang=0.55)
    return kit


def casona_row(mats, lod):
    """Three casonas in a row: one placement for a street front. A 1.2 m gap keeps each tiled roof
    reading as its own house instead of one long barracks roof."""
    kit = Kit(mats, lod, 122)
    for dx in (-10.2, 0.0, 10.2):
        ak.merge_kit(kit, casona(mats, lod), (dx, 0.0, 0.0))
    return kit


def portal(mats, lod):
    """A covered arcade of four arches, open to the plaza, with a tiled roof."""
    kit = Kit(mats, lod, 131)
    w, d, height, thick = 10.0, 4.0, 4.4, 0.6
    arches = [(w * (i + 0.5) / 4, 2.0, 2.2, 0.7) for i in range(4)]
    wall(kit, w, d, height, thick, front=arches, back=[(w * (i + 0.5) / 4, 1.2, 2.4, 0.0) for i in range(4)])
    tile_roof(kit, w, d, height, 0.75, overhang=0.45)
    return kit


def plaza(mats, lod):
    """The Plaza Mayor floor: light paving inside a kerb of set stones."""
    kit = Kit(mats, lod, 141)
    w, d = 34.0, 26.0
    kit.box(0.0, 0.0, 0.0, w, d, 0.12, 'paving')
    for sx, sy, lx, ly in ((0, -1, w, 0.5), (0, 1, w, 0.5), (-1, 0, 0.5, d), (1, 0, 0.5, d)):
        kit.box(sx * (w / 2 - 0.25), sy * (d / 2 - 0.25), 0.0, lx, ly, 0.22, 'stone')
    return kit


def pileta(mats, lod):
    """The plaza fountain: octagonal basin, column, upper bowl and finial."""
    kit = Kit(mats, lod, 151)
    sides = 8
    ring = [(1.7 * math.cos(2 * math.pi * i / sides), 1.7 * math.sin(2 * math.pi * i / sides)) for i in range(sides)]
    kit.prism(ring, 0.0, 0.75, 'stone')
    inner = [(1.4 * math.cos(2 * math.pi * i / sides), 1.4 * math.sin(2 * math.pi * i / sides)) for i in range(sides)]
    kit.prism(inner, 0.69, 0.77, 'dark')
    kit.box(0.0, 0.0, 0.75, 0.5, 0.5, 1.5, 'stone')
    bowl = [(0.62 * math.cos(2 * math.pi * i / sides), 0.62 * math.sin(2 * math.pi * i / sides)) for i in range(sides)]
    kit.prism(bowl, 2.1, 2.35, 'stone')
    kit.prism([(0.2 * math.cos(2 * math.pi * i / sides), 0.2 * math.sin(2 * math.pi * i / sides)) for i in range(sides)],
              2.35, 2.95, 'stone')
    kit.prism([(0.06, 0.0), (0.0, -0.06), (-0.06, 0.0), (0.0, 0.06)], 2.95, 3.3, 'stone')
    return kit


def patio_wall(mats, lod):
    """A 10 m adobe wall with a stone coping, closing a patio or the atrium."""
    kit = Kit(mats, lod, 161)
    length, height, thick = 10.0, 2.3, 0.55
    kit.slab((-length / 2, 0.0), (length / 2, 0.0), thick,
             [(0, 0), (length, 0), (length, height), (0, height)], 'adobe')
    kit.box(0.0, 0.0, height, length + 0.08, thick + 0.08, 0.16, 'stone')
    return kit


# ------------------------------------------------------------------------------------------ the founding
# Lima in 1535-1536 (`src/model/defs/lima1535Works.ts`). Documented: a grid of lots round a square, first houses poor and
# covered with cane mats, adobe walls, flat roofs where it hardly rains (Cobo and Zarate, quoted in El Sous Zavala,
# Revista del Archivo General de la Nacion, 2023). Assumed: every plan, size and yard, the shape of the church, the
# store and the stable, and the look of the lord's compound.

def tapia(kit, w, d, height, thick=0.5, gate=3.2, gate_at=0.0):
    """The rammed-earth wall round a lot, open at the gate on the front."""
    hx, hy = w / 2 - thick / 2, d / 2 - thick / 2
    rng = kit.rng
    def run(x0, y0, x1, y1):
        length = math.dist((x0, y0), (x1, y1))
        count = max(1, round(length / 3.4)) if kit.lod == 0 else 1
        for i in range(count):
            a, b = i / count, (i + 1) / count
            cx, cy = x0 + (x1 - x0) * (a + b) / 2, y0 + (y1 - y0) * (a + b) / 2
            # Block after block of earth, never quite level.
            h = height + (rng.uniform(-0.1, 0.08) if kit.lod == 0 else 0.0)
            along = abs(x1 - x0) > abs(y1 - y0)
            kit.box(cx, cy, 0.0, length / count + 0.02 if along else thick, thick if along else length / count + 0.02, h,
                    'adobe')
    run(-hx, hy, hx, hy)
    run(-hx, -hy, -hx, hy)
    run(hx, -hy, hx, hy)
    run(-hx, -hy, gate_at - gate / 2, -hy)
    run(gate_at + gate / 2, -hy, hx, -hy)


def mat_roof(kit, cx, cy, w, d, z, slope=0.18):
    """Cane mats over poles laid across the walls: a thin sheet, hardly sloped, its edges uneven."""
    rng = kit.rng
    if kit.lod == 0:
        for i in range(max(2, round(w / 1.3))):
            n = max(2, round(w / 1.3))
            kit.box(cx - w / 2 + w * (i + 0.5) / n, cy, z, 0.13, d + 0.7, 0.13, 'wood')
    strips = max(1, round(w / 1.5)) if kit.lod == 0 else 1
    for i in range(strips):
        def sheet(i=i):
            x0, x1 = cx - w / 2 - 0.2 + (w + 0.4) * i / strips, cx - w / 2 - 0.2 + (w + 0.4) * (i + 1) / strips + 0.1
            y0 = cy - d / 2 - (0.4 + rng.uniform(-0.1, 0.16) if kit.lod == 0 else 0.4)
            y1 = cy + d / 2 + (0.25 + rng.uniform(-0.08, 0.12) if kit.lod == 0 else 0.25)
            lift = rng.uniform(0.0, 0.06) if kit.lod == 0 else 0.0
            lo, hi = z + 0.13 + lift, z + 0.13 + slope + lift
            v = [kit.bm.verts.new(p) for p in ((x0, y0, lo), (x1, y0, lo), (x1, y1, hi), (x0, y1, hi),
                                               (x0, y0, lo + 0.09), (x1, y0, lo + 0.09), (x1, y1, hi + 0.09),
                                               (x0, y1, hi + 0.09))]
            for q in ((0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
                f = kit.bm.faces.new([v[j] for j in q])
                f.material_index = kit.mat('mat')
        kit.shell(sheet)


def house_at(kit, cx, cy, w, d, height, turn=0, door=0.5):
    """A low adobe house under mats; `turn` is the quarter its door looks to (0 front, 1 right, 2 back, 3 left)."""
    house = Kit(MATS, kit.lod, kit.rng.randint(0, 10_000))
    span, deep = (w, d) if turn % 2 == 0 else (d, w)
    wall(house, span, deep, height, 0.45, front=[(span * door, 1.0, 1.9, 0.0)], key='adobe')
    for u in (-0.3, 0.3):
        if abs(u + 0.5 - door) > 0.18 and span > 5.0:
            window(house, 'front', u * span, 1.25, 0.5, 0.5, 1, span, deep, sill='adobe')
    mat_roof(house, 0.0, 0.0, span, deep, height)
    bmesh.ops.rotate(house.bm, verts=house.bm.verts, cent=(0, 0, 0),
                     matrix=Matrix.Rotation(turn * math.pi / 2, 3, 'Z'))
    ak.merge_kit(kit, house, (cx, cy, 0.0))


def woodpile(kit, x, y, count=5):
    for i in range(count):
        kit.box(x, y + (i % 3) * 0.22, 0.2 * (i // 3), 2.2, 0.18, 0.18, 'wood')


def oven(kit, x, y):
    """A clay bread oven in the yard."""
    sides = 9 if kit.lod == 0 else 6
    for radius, z0, z1 in ((0.95, 0.0, 0.7), (0.78, 0.7, 1.05), (0.46, 1.05, 1.3)):
        ring = [(x + radius * math.cos(2 * math.pi * i / sides), y + radius * math.sin(2 * math.pi * i / sides))
                for i in range(sides)]
        kit.prism(ring, z0, z1, 'adobe')
    kit.box(x, y - 0.93, 0.1, 0.5, 0.12, 0.5, 'dark')


def jars(kit, spots):
    sides = 8 if kit.lod == 0 else 5
    for x, y in spots:
        for radius, z0, z1 in ((0.24, 0.0, 0.25), (0.36, 0.25, 0.75), (0.2, 0.75, 0.95)):
            kit.prism([(x + radius * math.cos(2 * math.pi * i / sides), y + radius * math.sin(2 * math.pi * i / sides))
                       for i in range(sides)], z0, z1, 'adobe')


def rancho(mats, lod):
    """The one-room house of cane, mud and mats that the valley's people and the first settlers shared."""
    kit = Kit(mats, lod, 301)
    house_at(kit, 0.0, 0.0, 5.4, 4.2, 2.1, door=0.42)
    if lod == 0:
        jars(kit, ((2.1, -2.7), (1.5, -2.9)))
    return kit


def solar(mats, lod):
    """A settled lot: the wall round it, three low houses on the street and the yard, the oven and the kitchen garden."""
    kit = Kit(mats, lod, 311)
    tapia(kit, 26.0, 22.0, 1.9)
    house_at(kit, -7.6, -7.4, 9.2, 5.6, 2.7, turn=0, door=0.62)
    house_at(kit, 7.8, -7.6, 8.8, 5.2, 2.5, turn=0, door=0.36)
    house_at(kit, 8.8, 4.4, 5.2, 9.4, 2.4, turn=3)
    mat_roof(kit, -7.4, 6.4, 6.4, 4.6, 2.2)
    for x in (-10.4, -4.4):
        for y in (4.3, 8.5):
            kit.box(x, y, 0.0, 0.16, 0.16, 2.2, 'wood')
    oven(kit, -1.6, 7.4)
    if lod == 0:
        woodpile(kit, 3.0, 8.6)
        jars(kit, ((4.9, 0.4), (5.0, 1.3), (-3.9, -3.9)))
    return kit


def iglesia(mats, lod):
    """The first church: one bare adobe nave under mats, a bell on two posts and a timber cross."""
    kit = Kit(mats, lod, 321)
    w, d, h = 9.0, 17.0, 4.3
    nave = Kit(mats, lod, 322)
    wall(nave, w, d, h, 0.7, front=[(w / 2, 1.9, 2.9, 0.0)], key='adobe')
    for side in (-1, 1):
        for u in (-4.6, 0.6, 5.0):
            window(nave, 'side', u, 2.7, 0.6, 0.8, side, w, d, sill='adobe')
        for y in ((-5.2, 0.0, 5.2) if lod == 0 else ()):
            nave.box(side * (w / 2 + 0.35), y, 0.0, 0.8, 0.9, 3.2, 'adobe')
    # The front rises a little over the roof.
    nave.box(0.0, -d / 2 + 0.35, h, w, 0.7, 0.8, 'adobe')
    nave.box(0.0, -d / 2 + 0.35, h + 0.8, w * 0.46, 0.7, 0.7, 'adobe')
    mat_roof(nave, 0.0, 0.5, w - 0.5, d - 1.2, h)
    ak.merge_kit(kit, nave, (0.0, 1.8, 0.0))
    for x in (6.4, 8.4):
        kit.box(x, -5.6, 0.0, 0.24, 0.24, 4.4, 'wood')
    kit.box(7.4, -5.6, 4.2, 2.6, 0.22, 0.22, 'wood')
    for radius, z0, z1 in ((0.42, 3.3, 3.6), (0.3, 3.6, 4.1)):
        kit.prism([(7.4 + radius * math.cos(i * math.pi / 4), -5.6 + radius * math.sin(i * math.pi / 4))
                   for i in range(8)], z0, z1, 'dark')
    kit.box(-7.6, -7.6, 0.0, 0.26, 0.26, 4.2, 'wood')
    kit.box(-7.6, -7.6, 2.9, 1.8, 0.22, 0.24, 'wood')
    house_at(kit, 9.2, 5.6, 5.0, 7.6, 2.5, turn=3)
    return kit


def almacen(mats, lod):
    """The storehouse lot: a long house with a wide door and vents under the roof, bales and jars in the yard."""
    kit = Kit(mats, lod, 331)
    tapia(kit, 26.0, 22.0, 2.2, gate=4.4)
    store = Kit(mats, lod, 332)
    wall(store, 20.0, 7.0, 3.5, 0.65, front=[(10.0, 2.3, 2.5, 0.0)], key='adobe')
    for x in (-7.6, -4.6, 4.6, 7.6):
        window(store, 'front', x, 2.6, 0.7, 0.35, 1, 20.0, 7.0, sill='adobe')
    mat_roof(store, 0.0, 0.0, 20.0, 7.0, 3.5)
    ak.merge_kit(kit, store, (0.0, 5.6, 0.0))
    house_at(kit, 9.0, -5.4, 5.0, 7.4, 2.4, turn=3)
    for i in range(9 if lod == 0 else 3):
        x, y, z = -9.6 + (i % 3) * 1.5, -5.6 + (i // 3 % 2) * 1.2, 0.62 * (i // 6)
        kit.box(x, y, z, 1.35, 1.0, 0.6, 'mat')
    if lod == 0:
        jars(kit, [(-3.6 - k * 0.8, 1.2) for k in range(6)])
        woodpile(kit, 4.2, 0.9, 6)
    return kit


def caballeriza(mats, lod):
    """The horse yard: an open shed along the back wall, mangers under it and rails on the street."""
    kit = Kit(mats, lod, 341)
    w, d = 26.0, 22.0
    kit.box(0.0, d / 2 - 0.25, 0.0, w, 0.5, 2.4, 'adobe')
    for side in (-1, 1):
        kit.box(side * (w / 2 - 0.25), 0.0, 0.0, 0.5, d - 0.5, 1.9, 'adobe')
    mat_roof(kit, 0.0, 7.6, 24.6, 5.2, 2.75, slope=0.12)
    bays = 8 if lod == 0 else 4
    for i in range(bays + 1):
        kit.box(-12.2 + 24.4 * i / bays, 5.0, 0.0, 0.2, 0.2, 2.8, 'wood')
        if lod == 0 and i < bays:
            kit.box(-12.2 + 24.4 * (i + 0.5) / bays, 9.6, 0.0, 2.3, 0.7, 0.75, 'adobe')
            kit.box(-12.2 + 24.4 * (i + 0.5) / bays, 9.6, 0.75, 2.0, 0.5, 0.18, 'mat')
    for x0, x1 in ((-12.6, -3.0), (3.0, 12.6)):
        for z in (0.7, 1.35):
            kit.box((x0 + x1) / 2, -d / 2 + 0.3, z, x1 - x0, 0.13, 0.13, 'wood')
        for i in range(5):
            kit.box(x0 + (x1 - x0) * i / 4, -d / 2 + 0.3, 0.0, 0.17, 0.17, 1.6, 'wood')
    house_at(kit, -9.4, -2.4, 5.0, 6.4, 2.4, turn=1)
    kit.box(6.0, -2.0, 0.0, 3.4, 1.0, 0.6, 'adobe')
    kit.box(6.0, -2.0, 0.56, 3.0, 0.66, 0.05, 'dark')
    return kit


def casa_curaca(mats, lod):
    """The compound of the lord of Lima: thick, smooth rammed-earth walls, a low platform and a shade of mats on it."""
    kit = Kit(mats, lod, 351)
    tapia(kit, 25.0, 21.0, 2.9, thick=0.95, gate=3.0, gate_at=-5.0)
    kit.box(0.0, 5.2, 0.0, 20.0, 7.6, 0.8, 'adobe')
    kit.box(-5.0, 0.7, 0.0, 3.0, 1.6, 0.4, 'adobe')
    kit.box(0.0, 8.6, 0.8, 20.0, 0.7, 2.2, 'adobe')
    for side in (-1, 1):
        kit.box(side * 9.65, 5.6, 0.8, 0.7, 5.4, 2.2, 'adobe')
    mat_roof(kit, 0.0, 6.4, 19.0, 4.6, 3.0)
    for x in (-7.5, -2.5, 2.5, 7.5):
        kit.box(x, 4.2, 0.8, 0.22, 0.22, 2.25, 'wood')
    house_at(kit, 8.4, -5.0, 5.6, 7.0, 2.4, turn=3)
    if lod == 0:
        jars(kit, ((-9.6, 0.2), (-9.0, -0.6), (-9.8, -1.0), (3.2, -7.4), (4.0, -7.6)))
    return kit


def traza(mats, lod):
    """The grid staked out with cords: the square, its streets and the corners of the first lots. Centred on the square."""
    kit = Kit(mats, lod, 361)
    xs, ys = (-49.0, -23.0, -15.0, 15.0, 23.0, 49.0), (-45.0, -23.0, -15.0, 15.0, 23.0, 45.0)
    for x in xs:
        for y in ys:
            kit.box(x, y, 0.0, 0.16, 0.16, 1.15, 'wood')
    for i in (0, 2, 4):
        for j in (0, 2, 4):
            x0, x1, y0, y1 = xs[i], xs[i + 1], ys[j], ys[j + 1]
            for y in (y0, y1):
                kit.box((x0 + x1) / 2, y, 0.92, x1 - x0, 0.045, 0.045, 'mat')
            for x in (x0, x1):
                kit.box(x, (y0 + y1) / 2, 0.92, 0.045, y1 - y0, 0.045, 'mat')
    return kit


def picota(mats, lod):
    """The rollo in the middle of the square: one rough trunk, its bark gone and its top hewn, wedged with stakes."""
    kit = Kit(mats, lod, 371)
    rng = random.Random(371)
    sides = 9 if lod == 0 else 6
    levels = (0.0, 0.5, 1.3, 2.2, 3.1, 3.9) if lod == 0 else (0.0, 1.8, 3.9)

    def section(z):
        radius = 0.36 - 0.026 * z
        lean = 0.02 * z
        return [(lean + radius * (1 + rng.uniform(-0.1, 0.1)) * math.cos(2 * math.pi * i / sides),
                 0.05 * math.sin(z * 1.4) + radius * (1 + rng.uniform(-0.1, 0.1)) * math.sin(2 * math.pi * i / sides), z)
                for i in range(sides)]

    def trunk():
        rings = [[kit.bm.verts.new(p) for p in section(z)] for z in levels]
        for low, high in zip(rings, rings[1:]):
            for i in range(sides):
                j = (i + 1) % sides
                f = kit.bm.faces.new((low[i], low[j], high[j], high[i]))
                f.material_index = kit.mat('wood')
        # The top is cut with an axe, higher on one side.
        for i, v in enumerate(rings[-1]):
            v.co.z += 0.16 * math.cos(2 * math.pi * i / sides)
        f = kit.bm.faces.new(rings[-1])
        f.material_index = kit.mat('wood')
    kit.shell(trunk)
    if lod == 0:
        # The stubs of two boughs, and the stakes driven in round the foot.
        kit.box(0.36, 0.0, 2.5, 0.34, 0.15, 0.15, 'wood')
        kit.box(-0.3, 0.06, 1.7, 0.26, 0.13, 0.13, 'wood')
        for i in range(5):
            a = 2 * math.pi * i / 5 + 0.3
            kit.box(0.5 * math.cos(a), 0.5 * math.sin(a), 0.0, 0.16, 0.16, 0.34 + 0.05 * (i % 3), 'wood')
    return kit


def adobera(mats, lod):
    """Where the adobes of the first houses are made: a pit of wet mud, rows drying on the ground, the dry ones stacked
    and a shade of mats. The moulded adobes carry no maker's marks: those are of the huacas."""
    kit = Kit(mats, lod, 381)
    rng = random.Random(381)
    kit.box(-5.0, 1.4, 0.0, 3.0, 2.6, 0.08, 'dark')
    for x, y, w, d in ((-5.0, 2.85, 3.6, 0.36), (-5.0, -0.05, 3.6, 0.36), (-6.65, 1.4, 0.36, 2.6), (-3.35, 1.4, 0.36, 2.6)):
        kit.box(x, y, 0.0, w, d, 0.26, 'adobe')
    for r in range(7):
        y = -4.2 + r * 0.78
        if lod == 0:
            for i in range(10):
                if (r * 7 + i * 3) % 11 == 0:
                    continue
                kit.box(-1.6 + i * 0.72 + rng.uniform(-0.03, 0.03), y + rng.uniform(-0.03, 0.03), 0.0, 0.52, 0.3, 0.13, 'adobe')
        else:
            kit.box(1.64, y, 0.0, 7.0, 0.3, 0.13, 'adobe')
    for x, y, layers in ((1.0, 3.4, 6), (3.0, 3.5, 4), (5.0, 3.3, 7)):
        for k in range(layers if lod == 0 else 1):
            h = 0.14 if lod == 0 else 0.14 * layers
            for j in range(2 if lod == 0 else 1):
                kit.box(x + rng.uniform(-0.04, 0.04), y + ((j - 0.5) * 0.56 if lod == 0 else 0.0), k * 0.14,
                        1.4 - 0.04 * k, 0.52 if lod == 0 else 1.1, h - 0.01, 'adobe')
    mat_roof(kit, -5.0, -3.0, 3.2, 2.4, 2.0)
    for x in (-6.4, -3.6):
        for y in (-4.0, -2.0):
            kit.box(x, y, 0.0, 0.13, 0.13, 2.05, 'wood')
    if lod == 0:
        jars(kit, ((-2.7, 2.6), (-2.6, 1.9)))
    return kit


def amarradero(mats, lod):
    """A rail between posts to tie horses to, and the heap of cut grass they are fed."""
    kit = Kit(mats, lod, 391)
    for x in (-3.4, 0.0, 3.4):
        kit.box(x, 0.0, 0.0, 0.2, 0.2, 1.35, 'wood')
    kit.box(0.0, 0.0, 1.05, 7.4, 0.14, 0.14, 'wood')
    for i, x in enumerate((-2.2, 0.2, 2.3)):
        for k in range(3 if lod == 0 else 1):
            kit.box(x + 0.12 * k, 0.55 + 0.05 * (i % 2), 0.12 * k, 1.1 - 0.26 * k, 0.6 - 0.14 * k, 0.13, 'mat')
    return kit


# ------------------------------------------------------------------------------------------ the highland villages
# The Cusco's country in 1780 and 1814 (`src/model/defs/tupacWorks.ts`, `juntaWorks.ts`). Documented: adobe houses under
# a gable of ichu straw, entered stooping (Lazarillo de ciegos caminantes, 1773; Squier, 1877); obrajes as large houses
# of patios with corridors round them (Lazarillo). Assumed: every size, the yard, the roof of the obraje and its posts,
# the plan and the windows of the barracks.

def gabled(kit, cx, cy, w, d, eave, rise, key, door=None, windows=(), wall_key='adobe', thick=0.45):
    """Four walls whose two ends rise to the ridge. `door` is (u, width, height) on the front."""
    hx, hy = w / 2, d / 2
    front = [(door[0] + hx, door[1], door[2], 0.0)] if door else []
    kit.slab((cx - hx, cy - hy + thick / 2), (cx + hx, cy - hy + thick / 2), thick,
             opening_outline(w, eave, front), wall_key)
    kit.slab((cx + hx, cy + hy - thick / 2), (cx - hx, cy + hy - thick / 2), thick,
             [(0, 0), (w, 0), (w, eave), (0, eave)], wall_key)
    for sx in (-1, 1):
        x = cx + sx * (hx - thick / 2)
        ends = ((x, cy - hy), (x, cy + hy)) if sx > 0 else ((x, cy + hy), (x, cy - hy))
        kit.slab(*ends, thick, [(0, 0), (d, 0), (d, eave), (hy, eave + rise), (0, eave)], wall_key)
    if door:
        kit.box(cx + door[0], cy - hy + thick * 0.7, 0.0, door[1], 0.06, door[2], 'dark')
        kit.box(cx + door[0], cy - hy + 0.05, door[2], door[1] + 0.5, 0.2, 0.16, 'wood')
    for u, z, size in windows:
        kit.box(cx + u, cy - hy + 0.02, z, size, 0.1, size, 'dark')


def straw_roof(kit, cx, cy, w, d, eave, rise, over=0.42, end=0.3, thick=0.34):
    """A thick gable of ichu: a shaggy, uneven eave, a rounded back and a ridge bound down with rope."""
    rng = kit.rng
    segs, rows = (max(4, round(w / 0.9)), 3) if kit.lod == 0 else (2, 1)
    hx, hy = w / 2 + end, d / 2 + over
    fall = rise * over / (d / 2)
    wave = [rng.uniform(-0.05, 0.05) for _ in range(segs + 1)]
    for side in (-1, 1):
        def slope(side=side):
            top, low = [], []
            for i in range(segs + 1):
                x = cx - hx + 2 * hx * i / segs
                tops, lows = [], []
                for r in range(rows + 1):
                    t = r / rows
                    ragged = rng.uniform(-0.09, 0.09) if kit.lod == 0 and r == rows else 0.0
                    y = cy + side * (hy + ragged) * t
                    z = eave + rise + wave[i] * (1 - t) - (rise + fall) * t
                    # The straw is laid thicker towards the middle of the slope.
                    puff = thick + 0.1 * math.sin(math.pi * t)
                    tops.append(kit.bm.verts.new((x, y, z + puff)))
                    lows.append(kit.bm.verts.new((x, y, z)))
                top.append(tops)
                low.append(lows)
            quads = []
            for i in range(segs):
                for r in range(rows):
                    quads.append((top[i][r], top[i + 1][r], top[i + 1][r + 1], top[i][r + 1]))
                    quads.append((low[i][r], low[i][r + 1], low[i + 1][r + 1], low[i + 1][r]))
                quads.append((top[i][rows], top[i + 1][rows], low[i + 1][rows], low[i][rows]))
                quads.append((top[i][0], low[i][0], low[i + 1][0], top[i + 1][0]))
            for i in (0, segs):
                for r in range(rows):
                    quads.append((top[i][r], top[i][r + 1], low[i][r + 1], low[i][r]))
            for q in quads:
                f = kit.bm.faces.new(q)
                f.material_index = kit.mat('mat')
                f.smooth = False
        kit.shell(slope)
    ridge = eave + rise + thick
    kit.box(cx, cy, ridge - 0.1, 2 * hx + 0.06, 0.44, 0.2, 'mat')
    if kit.lod == 0:
        for i in range(max(2, round(w / 1.8))):
            n = max(2, round(w / 1.8))
            x = cx - hx + 2 * hx * (i + 0.5) / n
            for side in (-1, 1):
                kit.box(x, cy + side * 0.27, ridge - 0.24, 0.06, 0.06, 0.32, 'wood')


def casa_paja(mats, lod):
    """One room of adobe under straw, its low door in the long side, with a bench of earth and the jars by it."""
    kit = Kit(mats, lod, 401)
    gabled(kit, 0.0, 0.0, 6.4, 4.2, 2.1, 1.75, 'adobe', door=(-0.5, 0.95, 1.5), windows=((1.9, 1.25, 0.34),))
    straw_roof(kit, 0.0, 0.0, 6.4, 4.2, 2.1, 1.75)
    kit.box(1.9, -2.36, 0.0, 1.9, 0.5, 0.4, 'adobe')
    if lod == 0:
        jars(kit, ((-2.3, -2.6), (-2.75, -2.4)))
    return kit


def casas_paja(mats, lod):
    """A family's two houses set square to each other, the yard between them half closed by a low wall."""
    kit = Kit(mats, lod, 402)
    gabled(kit, -0.6, 2.4, 6.6, 4.0, 2.1, 1.7, 'adobe', door=(0.4, 0.95, 1.5), windows=((-1.9, 1.25, 0.32),))
    straw_roof(kit, -0.6, 2.4, 6.6, 4.0, 2.1, 1.7)
    side = Kit(mats, lod, 403)
    gabled(side, 0.0, 0.0, 4.6, 3.4, 1.9, 1.45, 'adobe', door=(0.3, 0.9, 1.45))
    straw_roof(side, 0.0, 0.0, 4.6, 3.4, 1.9, 1.45, over=0.36)
    # Its door looks into the yard, to the left.
    bmesh.ops.rotate(side.bm, verts=side.bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(-math.pi / 2, 3, 'Z'))
    ak.merge_kit(kit, side, (2.9, -2.75, 0.0))
    rng = kit.rng
    for i, (x, y, sx, sy) in enumerate(((-3.7, -1.6, 0.4, 2.0), (-3.7, -3.5, 0.4, 1.8), (-2.5, -4.3, 2.6, 0.4))):
        kit.box(x, y, 0.0, sx, sy, 0.95 + (rng.uniform(-0.12, 0.08) if lod == 0 else 0.0), 'adobe')
    if lod == 0:
        woodpile(kit, -2.7, -0.4)
        jars(kit, ((0.9, -0.2), (0.5, 0.0)))
    return kit


def lean_tile(kit, w, y0, z0, y1, z1, thick=0.2):
    """One slope of tile from the edge (y0, z0) up to (y1, z1), its lower edge a little uneven."""
    segs = 8 if kit.lod == 0 else 1
    hx = w / 2
    def build():
        cols = []
        for i in range(segs + 1):
            x = -hx + w * i / segs
            dz = kit.rng.uniform(-0.04, 0.03) if kit.lod == 0 and 0 < i < segs else 0.0
            cols.append([kit.bm.verts.new(p) for p in
                         ((x, y0, z0 + dz), (x, y1, z1), (x, y1, z1 - thick), (x, y0, z0 + dz - thick))])
        for a, b in zip(cols, cols[1:]):
            for k in range(4):
                n = (k + 1) % 4
                kit.bm.faces.new((a[k], a[n], b[n], b[k])).material_index = kit.mat('tile')
        for c in (cols[0], cols[-1]):
            kit.bm.faces.new(c).material_index = kit.mat('tile')
    kit.shell(build)


def galeria(mats, lod):
    """One bay-run of the obraje: workrooms of adobe and, along the patio, a corridor on wooden posts, all under tile.
    Runs are set end to end round the patio."""
    kit = Kit(mats, lod, 411)
    w, back, room, front = 9.6, 3.1, -0.7, -3.0
    thick, eave, ridge = 0.5, 3.1, 4.7
    doors = [(w * (i + 0.5) / 3, 1.3, 2.1, 0.0) for i in range(3)]
    kit.slab((-w / 2, room + thick / 2), (w / 2, room + thick / 2), thick, opening_outline(w, eave + 0.6, doors), 'adobe')
    kit.slab((w / 2, back - thick / 2), (-w / 2, back - thick / 2), thick,
             [(0, 0), (w, 0), (w, eave), (0, eave)], 'adobe')
    mid = (back + room) / 2
    for sx in (-1, 1):
        x = sx * (w / 2 - thick / 2)
        a, b = (x, room), (x, back)
        n = back - room
        outline = [(0, 0), (n, 0), (n, eave), (n / 2, ridge - 0.25), (0, eave + 0.6)]
        if sx < 0:
            a, b = b, a
            outline = [(0, 0), (n, 0), (n, eave + 0.6), (n / 2, ridge - 0.25), (0, eave)]
        kit.slab(a, b, thick, outline, 'adobe')
    for u, dw, dh, _ in doors:
        kit.box(u - w / 2, room + thick * 0.7, 0.0, dw, 0.06, dh, 'dark')
        kit.box(u - w / 2, room + 0.03, dh, dw + 0.5, 0.16, 0.16, 'wood')
    kit.box(0.0, (room + front) / 2, 0.0, w, room - front, 0.14, 'adobe')
    posts = 4
    for i in range(posts):
        x = -w / 2 + w * (i + 0.5) / posts
        kit.box(x, front + 0.25, 0.0, 0.42, 0.42, 0.34, 'adobe')
        kit.box(x, front + 0.25, 0.3, 0.2, 0.2, 2.1, 'wood')
        if lod == 0:
            kit.box(x, front + 0.25, 2.28, 0.8, 0.18, 0.16, 'wood')
    kit.box(0.0, front + 0.25, 2.42, w, 0.2, 0.2, 'wood')
    lean_tile(kit, w, front - 0.35, 2.7, mid, ridge)
    lean_tile(kit, w, back + 0.45, eave - 0.1, mid, ridge)
    kit.box(0.0, mid, ridge - 0.08, w, 0.34, 0.18, 'tile')
    return kit


def crujia(mats, lod):
    """One run of the barracks: a long whitewashed room, a door and four barred windows to the yard, under tile."""
    kit = Kit(mats, lod, 421)
    w, d, height, thick = 12.8, 5.8, 3.3, 0.6
    wall(kit, w, d, height, thick, front=[(w / 2, 1.5, 2.3, 0.0)])
    for u in (-4.7, -2.5, 2.5, 4.7):
        window(kit, 'front', u, 1.2, 0.8, 1.1, 1, w, d)
        if lod == 0:
            for k in (-0.2, 0.0, 0.2):
                kit.box(u + k, -d / 2 - 0.03, 1.2, 0.05, 0.05, 1.1, 'wood')
    for sx in (-1, 1):
        x = sx * (w / 2 - thick / 2)
        a, b = ((x, -d / 2), (x, d / 2)) if sx > 0 else ((x, d / 2), (x, -d / 2))
        kit.slab(a, b, thick, [(0, height), (d, height), (d / 2, height + 1.55)], 'plaster')
    tile_roof(kit, w, d, height, 1.75, overhang=0.5, end_overhang=0.0)
    return kit


# ------------------------------------------------------------------------------------------ the city of the Cusco
# The Cusco of 1780 and 1814 (`src/model/defs/cuscoColonialCity.ts`). Documented: the stone cathedral with two towers
# between the Triunfo and the Sagrada Familia; the Compania with two towers and a dome between its two chapels; portales
# round the square except before the cathedral and the Jesuit college, and poor houses over them (Lazarillo, 1773);
# houses round courts with open corridors, jalousies to the street and old stone at their feet, and the tower of La
# Merced (Squier, 1877). Assumed: every size, the order of the fronts, the arches and columns of the portales, the
# convent's wing, the plan of a block and the cobbles.

def opening(kit, x, y, w, h, rise=0.0, z0=0.0, key='dark', thick=0.12):
    """A flat, arched opening laid on a front that looks to -Y."""
    outline = [(0, 0), (w, 0), (w, h)]
    if rise > 0:
        steps = 6 if kit.lod == 0 else 3
        outline += [(w / 2 + w / 2 * math.cos(math.pi * i / steps), h + rise * math.sin(math.pi * i / steps))
                    for i in range(1, steps)]
    outline.append((0, h))
    kit.slab((x - w / 2, y), (x + w / 2, y), thick, [(u, z0 + v) for u, v in outline], key)


def vault(kit, cx, cy, w, d, eave, rise, key='tile'):
    """A low barrel of brick along Y."""
    steps = 8 if kit.lod == 0 else 4
    def build():
        rings = []
        for y in (cy - d / 2, cy + d / 2):
            rings.append([kit.bm.verts.new((cx - w / 2 * math.cos(math.pi * i / steps), y,
                                            eave + rise * math.sin(math.pi * i / steps))) for i in range(steps + 1)])
        for i in range(steps):
            kit.bm.faces.new((rings[0][i], rings[0][i + 1], rings[1][i + 1], rings[1][i])).material_index = kit.mat(key)
        for ring in rings:
            kit.bm.faces.new(ring).material_index = kit.mat(key)
        kit.bm.faces.new((rings[0][0], rings[1][0], rings[1][-1], rings[0][-1])).material_index = kit.mat(key)
    kit.shell(build)


def dome(kit, cx, cy, r, z, h, key='ashlar', lantern=True):
    """A cupola on its drum's edge, with a lantern of stone."""
    sides, rows = (12, 4) if kit.lod == 0 else (8, 2)
    def build():
        rings = []
        for k in range(rows):
            a = math.pi / 2 * k / rows
            rings.append([kit.bm.verts.new((cx + r * math.cos(a) * math.cos(2 * math.pi * i / sides),
                                            cy + r * math.cos(a) * math.sin(2 * math.pi * i / sides),
                                            z + h * math.sin(a))) for i in range(sides)])
        top = kit.bm.verts.new((cx, cy, z + h))
        for a, b in zip(rings, rings[1:]):
            for i in range(sides):
                j = (i + 1) % sides
                kit.bm.faces.new((a[i], a[j], b[j], b[i])).material_index = kit.mat(key)
        for i in range(sides):
            kit.bm.faces.new((rings[-1][i], rings[-1][(i + 1) % sides], top)).material_index = kit.mat(key)
        kit.bm.faces.new(rings[0]).material_index = kit.mat(key)
    kit.shell(build)
    if lantern:
        kit.box(cx, cy, z + h - 0.12, r * 0.34, r * 0.34, r * 0.4, 'ashlar')
        pyramid(kit, cx, cy, r * 0.44, r * 0.44, z + h + r * 0.26, r * 0.36, 'ashlar')


def cross(kit, x, y, z, size=0.9):
    kit.box(x, y, z, 0.12, 0.12, size, 'ashlar')
    kit.box(x, y, z + size * 0.55, size * 0.6, 0.12, 0.12, 'ashlar')


def tower(kit, x, y, side, shaft, belfry, cap):
    """A square tower of stone: a plain shaft, a belfry open on its four sides between columns, and a cupola with four
    pinnacles."""
    kit.box(x, y, 0.0, side, side, shaft, 'ashlar')
    kit.box(x, y, shaft, side + 0.5, side + 0.5, 0.35, 'ashlar')
    z = shaft + 0.35
    kit.box(x, y, z, side - 0.3, side - 0.3, belfry, 'ashlar')
    half = side / 2 - 0.13
    w, h = side * 0.3, belfry * 0.62
    for u in ((-0.2, 0.2) if side > 4.5 else (0.0,)):
        for s in (-1, 1):
            kit.box(x + u * side, y + s * half, z + belfry * 0.14, w, 0.08, h, 'dark')
            kit.box(x + s * half, y + u * side, z + belfry * 0.14, 0.08, w, h, 'dark')
    if kit.lod == 0:
        for sx in (-1, 1):
            for sy in (-1, 1):
                kit.box(x + sx * half, y + sy * half, z, 0.42, 0.42, belfry, 'ashlar')
    kit.box(x, y, z + belfry, side + 0.45, side + 0.45, 0.32, 'ashlar')
    top = z + belfry + 0.32
    dome(kit, x, y, side * 0.42, top, cap, 'ashlar')
    for sx in (-1, 1):
        for sy in (-1, 1):
            pyramid(kit, x + sx * side * 0.44, y + sy * side * 0.44, 0.5, 0.5, top, 1.15, 'ashlar')
    cross(kit, x, y, top + cap + side * 0.24)


def retable(kit, x, y, w, tiers, door):
    """The carved front of a church: tiers of paired columns round the door and the window over it."""
    z = 0.0
    for n, (h, share) in enumerate(tiers):
        tw = w * share
        kit.box(x, y - 0.22, z, tw, 0.7, h, 'ashlar')
        kit.box(x, y - 0.42, z + h - 0.28, tw + 0.4, 0.95, 0.28, 'ashlar')
        columns = (0.29, 0.44) if kit.lod == 0 else (0.42,)
        for s in (-1, 1):
            for u in columns:
                kit.box(x + s * u * tw, y - 0.68, z, 0.32, 0.32, h - 0.28, 'ashlar')
                if kit.lod == 0:
                    kit.box(x + s * u * tw, y - 0.68, z, 0.5, 0.46, 0.5, 'ashlar')
        z += h
        if n == 0:
            opening(kit, x, y - 0.6, door[0], door[1], door[0] * 0.42)
        elif n == 1:
            opening(kit, x, y - 0.6, door[0] * 0.55, h * 0.45, 0.4, z0=z - h * 0.8)
    return z


def crown(kit, x, y, w, z, h, thick=0.8):
    """The curved gable that closes a front."""
    steps = 10 if kit.lod == 0 else 5
    arc = [(w / 2 + w / 2 * math.cos(math.pi * i / steps), h * math.sin(math.pi * i / steps)) for i in range(steps + 1)]
    kit.slab((x - w / 2, y), (x + w / 2, y), thick, [(u, z + v) for u, v in [(0, -0.3), (w, -0.3), *arc[0:]]], 'ashlar')


def buttresses(kit, x, y0, y1, h, count):
    for i in range(count):
        kit.box(x, y0 + (y1 - y0) * (i + 0.5) / count, 0.0, 0.7, 0.9, h, 'ashlar')


def chapel(kit, x, y0, w, d, h, bells=2):
    """One of the smaller churches that lean on a great one: a stone front with its door, a round window and bells."""
    front = y0
    kit.box(x, y0 + d / 2, 0.0, w, d, h, 'ashlar')
    kit.box(x, y0 + d / 2, h, w + 0.3, d + 0.3, 0.25, 'ashlar')
    vault(kit, x, y0 + d / 2 + 0.6, w - 0.8, d - 1.6, h + 0.25, 1.1)
    retable(kit, x, front, w * 0.56, ((h * 0.62, 1.0), (h * 0.38, 0.8)), (1.5, 2.5))
    gw = w * 0.5
    kit.box(x, front + 0.2, h + 0.2, gw, 0.7, 1.9, 'ashlar')
    for i in range(bells):
        opening(kit, x + (i - (bells - 1) / 2) * gw * 0.42, front - 0.16, 0.62, 0.8, 0.3, z0=h + 0.5)
    pyramid(kit, x, front + 0.2, gw + 0.2, 0.9, h + 2.1, 0.9, 'ashlar')
    cross(kit, x, front + 0.2, h + 2.9, 0.7)


def catedral_cusco(mats, lod):
    """The cathedral between the Sagrada Familia (left) and the Triunfo (right)."""
    kit = Kit(mats, lod, 501)
    w, front, back, h = 23.0, -7.0, 7.4, 9.6
    kit.box(0.0, (front + back) / 2, 0.0, w, back - front, h, 'ashlar')
    kit.box(0.0, (front + back) / 2, h, w + 0.4, back - front + 0.4, 0.35, 'ashlar')
    # Three naves under low vaults of brick, the middle one a little higher.
    for x, vw, rise in ((-7.2, 6.2, 1.3), (0.0, 7.2, 2.0), (7.2, 6.2, 1.3)):
        vault(kit, x, 1.3, vw, back - front - 3.6, h + 0.35, rise)
    for s in (-1, 1):
        tower(kit, s * 8.7, front + 2.4, 5.4, h + 0.2, 3.7, 2.1)
        opening(kit, s * 4.6, front - 0.03, 1.7, 2.9, 0.7)
        opening(kit, s * 4.6, front - 0.03, 1.0, 1.3, 0.4, z0=6.0)
        opening(kit, s * 8.7, front - 0.33, 1.0, 1.4, 0.4, z0=5.6)
        kit.box(s * 8.7, front + 2.4, 4.6, 5.7, 5.7, 0.25, 'ashlar')
    top = retable(kit, 0.0, front, 6.6, ((5.2, 1.0), (4.0, 0.92)), (2.6, 3.3))
    crown(kit, 0.0, front - 0.1, 6.4, top, 2.3)
    cross(kit, 0.0, front - 0.1, top + 2.2)
    chapel(kit, -16.3, front + 1.2, 8.8, 11.5, 6.6, bells=2)
    chapel(kit, 16.3, front + 1.2, 8.8, 11.5, 6.2, bells=1)
    # The Triunfo's own dome.
    kit.box(16.3, 1.6, 6.2, 5.0, 5.0, 1.0, 'ashlar')
    dome(kit, 16.3, 1.6, 2.4, 7.2, 2.0)
    # The steps of the atrium.
    for i in range(2):
        kit.box(0.0, front - 1.25 + 0.4 * i, 0.0, 41.0 - i, 1.7, 0.16 + 0.16 * i, 'ashlar')
    return kit


def compania(mats, lod):
    """The Jesuits' church between the chapels of Loreto (left) and San Ignacio (right)."""
    kit = Kit(mats, lod, 502)
    front, back, h = -8.6, 10.8, 10.2
    kit.box(0.0, (front + back) / 2, 0.0, 9.4, back - front, h, 'ashlar')
    kit.box(0.0, (front + back) / 2, h, 9.8, back - front, 0.3, 'ashlar')
    vault(kit, 0.0, (front + back) / 2 + 0.8, 8.0, back - front - 2.4, h + 0.3, 1.7)
    for s in (-1, 1):
        # The side chapels, and the transept under the dome.
        kit.box(s * 6.2, 0.8, 0.0, 3.0, 14.0, 6.0, 'ashlar')
        vault(kit, s * 6.2, 0.8, 2.6, 13.4, 6.0, 0.8)
        buttresses(kit, s * 7.7, -4.5, 7.5, 5.2, 3 if lod == 0 else 2)
        kit.box(s * 5.6, 4.4, 0.0, 3.6, 6.4, 9.2, 'ashlar')
        tower(kit, s * 5.9, front + 1.6, 3.7, 10.9, 3.5, 1.8)
        for z in (3.4, 7.2):
            kit.box(s * 5.9, front + 1.6, z, 4.0, 4.0, 0.25, 'ashlar')
        opening(kit, s * 5.9, front - 0.33, 0.7, 1.2, 0.3, z0=8.2)
    kit.box(0.0, 4.4, h, 6.8, 6.8, 2.4, 'ashlar')
    for s in (-1, 1):
        kit.box(s * 3.42, 4.4, h + 0.7, 0.08, 1.2, 1.2, 'dark')
        kit.box(0.0, 4.4 + s * 3.42, h + 0.7, 1.2, 0.08, 1.2, 'dark')
    dome(kit, 0.0, 4.4, 3.3, h + 2.4, 3.0)
    top = retable(kit, 0.0, front, 7.6, ((5.6, 1.0), (4.2, 0.94), (1.7, 0.7)), (2.4, 3.4))
    crown(kit, 0.0, front - 0.1, 6.6, top, 2.0)
    cross(kit, 0.0, front - 0.1, top + 1.9)
    chapel(kit, -10.7, front + 1.0, 5.4, 10.0, 5.6, bells=1)
    chapel(kit, 10.7, front + 1.0, 5.4, 10.0, 5.6, bells=1)
    for i in range(2):
        kit.box(0.0, front - 1.0 + 0.4 * i, 0.0, 26.0 - i, 1.5, 0.16 + 0.16 * i, 'ashlar')
    return kit


def merced(mats, lod):
    """La Merced: a plain church of stone, the tower at the corner of its front and the convent's wing of two arcades."""
    kit = Kit(mats, lod, 503)
    front, back = -11.0, 11.0
    kit.box(-1.9, 0.0, 0.0, 7.6, back - front, 7.4, 'ashlar')
    kit.box(-1.9, 0.0, 7.4, 8.0, back - front + 0.3, 0.3, 'ashlar')
    vault(kit, -1.9, 0.9, 6.8, back - front - 2.4, 7.7, 1.7)
    top = retable(kit, -2.7, front, 4.4, ((4.6, 1.0), (3.2, 0.9)), (1.9, 2.9))
    crown(kit, -2.7, front - 0.1, 4.2, top, 1.5)
    tower(kit, 2.2, front + 1.9, 3.8, 8.8, 3.9, 2.0)
    # The convent looks south over two storeys of white arches.
    x0, x1, y0, y1 = 1.9, 5.6, front + 4.0, back
    length = y1 - y0
    kit.box((x0 + x1 - 1.5) / 2, (y0 + y1) / 2, 0.0, x1 - x0 - 1.5, length, 6.0, 'plaster')
    count = 7 if lod == 0 else 4
    arches = [(length * (i + 0.5) / count, length / count * 0.66, 1.75, 0.6) for i in range(count)]
    for z in (0.0, 3.05):
        kit.slab((x1 - 0.2, y0), (x1 - 0.2, y1), 0.4, [(u, v + z) for u, v in opening_outline(length, 3.0, arches)],
                 'ashlar')
        kit.box((x1 - 0.9), (y0 + y1) / 2, z + 2.86, 1.6, length, 0.2, 'ashlar')
    side = Kit(mats, lod, 504)
    lean_tile(side, length + 0.5, -2.35, 5.95, 1.95, 7.3)
    bmesh.ops.rotate(side.bm, verts=side.bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, 'Z'))
    ak.merge_kit(kit, side, ((x0 + x1) / 2 - 0.1, (y0 + y1) / 2, 0.0))
    return kit


def street_front(kit, x, y, w, z, count, balcony_every=2):
    """Shuttered windows along a front that looks to -Y, some of them behind a balcony of wood."""
    for i in range(count):
        u = x - w / 2 + w * (i + 0.5) / count
        kit.box(u, y - 0.02, z + 0.35, 1.0, 0.12, 1.55, 'wood')
        if i % balcony_every == 0:
            kit.box(u, y - 0.45, z + 0.08, 1.9, 0.9, 0.12, 'wood')
            kit.box(u, y - 0.86, z + 0.2, 1.9, 0.08, 0.85, 'wood')
            if kit.lod == 0:
                for s in (-1, 1):
                    kit.box(u + s * 0.9, y - 0.45, z + 0.2, 0.08, 0.9, 0.85, 'wood')
                    kit.box(u + s * 0.7, y - 0.3, z - 0.3, 0.14, 0.6, 0.4, 'wood')


def gable_ends(kit, x, y, w, d, eave, rise, key, thick=0.4):
    for s in (-1, 1):
        at = x + s * (w / 2 - thick / 2)
        a, b = ((at, y - d / 2), (at, y + d / 2)) if s > 0 else ((at, y + d / 2), (at, y - d / 2))
        kit.slab(a, b, thick, [(0, eave - 0.05), (d, eave - 0.05), (d / 2, eave + rise - 0.1)], key)


def placed_roof(kit, x, y, w, d, eave, rise, **options):
    roof = Kit(MATS, kit.lod, kit.rng.randrange(999))
    tile_roof(roof, w, d, eave, rise, **options)
    ak.merge_kit(kit, roof, (x, y, 0.0))


def portales(mats, lod):
    """Three poor houses of the square over one run of stone arches."""
    kit = Kit(mats, lod, 505)
    front, back, walk = -3.5, 3.5, 2.5
    floor = 3.55
    x = -10.0
    for w, h, count in ((6.6, 6.7, 3), (7.2, 7.15, 3), (6.2, 6.45, 3)):
        cx = x + w / 2
        arches = [(w * (i + 0.5) / 2, w / 2 - 0.85, 2.1, 0.85) for i in range(2)]
        kit.slab((x, front + 0.25), (x + w, front + 0.25), 0.5, opening_outline(w, floor, arches), 'stone')
        kit.box(cx, (front + walk + back) / 2, 0.0, w, back - front - walk, floor, 'plaster')
        kit.box(cx, front + walk - 0.03, 0.0, 1.4, 0.1, 2.3, 'wood')
        kit.box(cx, 0.0, floor, w, back - front, h - floor, 'plaster')
        kit.box(cx, front - 0.02, floor - 0.06, w, 0.2, 0.18, 'stone')
        street_front(kit, cx, front, w, floor + 0.1, count)
        for u in (-w / 4, w / 4):
            kit.box(cx + u, back + 0.02, floor + 0.7, 0.9, 0.1, 1.1, 'wood')
        kit.box(cx, back + 0.02, 0.0, 1.3, 0.1, 2.2, 'wood')
        gable_ends(kit, cx, 0.0, w, back - front, h, 1.55, 'plaster')
        placed_roof(kit, cx, 0.0, w, back - front, h, 1.6, overhang=0.45, end_overhang=0.06)
        x += w
    # The ends of the walk are arches too.
    return kit


def wing(kit, x, y, w, d, h, key, turn, count, court=True):
    """One side of a block: old stone at its foot, one or two storeys, and a corridor of posts to the court (+Y)."""
    side = Kit(MATS, kit.lod, kit.rng.randrange(999))
    side.box(0.0, 0.0, 0.0, w, d, 1.35, 'stone')
    side.box(0.0, 0.0, 1.35, w - 0.16, d - 0.16, h - 1.35, key)
    front = -d / 2
    side.box(w * 0.08, front + 0.02, 0.0, 1.7, 0.16, 2.7, 'wood')
    if h > 5:
        street_front(side, 0.0, front + 0.08, w - 1.2, 3.3, count)
    ground = count if kit.lod == 0 else max(2, count // 2)
    for i in range(ground):
        u = -w / 2 + w * (i + 0.5) / ground
        if abs(u - w * 0.08) > 1.6:
            side.box(u, front + 0.06, 1.6, 0.8, 0.1, 0.9, 'wood')
    if court:
        posts = 4 if kit.lod == 0 else 2
        side.box(0.0, d / 2 + 0.55, min(h, 6.0) / 2, w * 0.4, 1.1, 0.14, 'wood')
        for i in range(posts):
            side.box(-w * 0.2 + w * 0.4 * i / (posts - 1), d / 2 + 1.0, 0.0, 0.16, 0.16, h - 0.2, 'wood')
    gable_ends(side, 0.0, 0.0, w - 0.16, d - 0.16, h, 1.6, key)
    tile_roof(side, w, d, h, 1.65, overhang=0.5, end_overhang=0.12)
    if turn:
        bmesh.ops.rotate(side.bm, verts=side.bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(turn, 3, 'Z'))
    ak.merge_kit(kit, side, (x, y, 0.0))


def block(mats, lod, seed, heights, keys):
    """A block of 26 x 22 m closed round its court. `heights` and `keys` run front, right, back, left."""
    kit = Kit(mats, lod, seed)
    wing(kit, 0.0, -8.2, 26.0, 5.6, heights[0], keys[0], 0.0, 6)
    wing(kit, 10.2, 0.0, 10.6, 5.6, heights[1], keys[1], math.pi / 2, 3)
    wing(kit, 0.0, 8.2, 26.0, 5.6, heights[2], keys[2], math.pi, 6)
    wing(kit, -10.2, 0.0, 10.6, 5.6, heights[3], keys[3], -math.pi / 2, 3)
    return kit


def manzana(mats, lod):
    """A block of limewashed houses."""
    return block(mats, lod, 506, (6.4, 5.9, 3.7, 6.2), ('plaster',) * 4)


def manzana_adobe(mats, lod):
    """A block of houses of bare adobe."""
    return block(mats, lod, 507, (6.1, 3.6, 6.3, 3.8), ('adobe',) * 4)


def plaza_cusco(mats, lod):
    """The square's floor: small cobbles worn to earth, inside a kerb."""
    kit = Kit(mats, lod, 508)
    w, d = 50.0, 32.0
    nx, ny = (25, 16) if lod == 0 else (13, 8)
    grid = [[kit.bm.verts.new((-w / 2 + w * i / nx, -d / 2 + d * j / ny, 0.07)) for j in range(ny + 1)]
            for i in range(nx + 1)]
    for i in range(nx):
        for j in range(ny):
            kit.bm.faces.new((grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1])).material_index = \
                kit.mat('cobble')
    for sx, sy, lx, ly in ((0, -1, w, 0.4), (0, 1, w, 0.4), (-1, 0, 0.4, d), (1, 0, 0.4, d)):
        kit.box(sx * (w / 2 - 0.2), sy * (d / 2 - 0.2), 0.0, lx, ly, 0.13, 'stone')
    return kit


def acequia(mats, lod):
    """Ten metres of the channel that ran down the middle of a street, between two kerbs of stone."""
    kit = Kit(mats, lod, 509)
    kit.box(0.0, 0.0, 0.0, 10.0, 0.5, 0.1, 'dark')
    for s in (-1, 1):
        kit.box(0.0, s * 0.36, 0.0, 10.0, 0.24, 0.17, 'stone')
    return kit


def plaza_regocijo(mats, lod):
    """The floor of the Regocijo, the same cobbles on a smaller square."""
    kit = plaza_cusco(mats, lod)
    bmesh.ops.scale(kit.bm, verts=kit.bm.verts, vec=(24 / 50, 14 / 32, 1.0))
    return kit


# The towns of the Mantaro in 1882 (`src/model/defs/independenceCity.ts`). Documented: the barracks of Concepción, an
# ordinary building roofed with straw. Assumed: the rest, houses of adobe under straw or tile with their yards.
def valley_roof(kit, x, y, w, d, eave, rise, straw):
    if straw:
        straw_roof(kit, x, y, w, d, eave, rise)
    else:
        placed_roof(kit, x, y, w, d, eave, rise, overhang=0.5, end_overhang=0.3)


def valley_house(mats, lod, seed, straw):
    """One room of adobe, 6 by 4 m, its door in the long side."""
    kit = Kit(mats, lod, seed)
    eave, rise = (2.2, 1.7) if straw else (2.5, 1.25)
    gabled(kit, 0.0, 0.0, 6.0, 4.0, eave, rise, 'adobe', door=(-0.4, 1.0, 1.7), windows=((1.8, 1.2, 0.5),))
    valley_roof(kit, 0.0, 0.0, 6.0, 4.0, eave, rise, straw)
    if lod == 0:
        kit.box(1.8, -2.2, 0.0, 1.6, 0.4, 0.4, 'adobe')
        jars(kit, ((-2.3, -2.45),))
    return kit


def valley_yard(mats, lod, seed, straw):
    """A family's house and kitchen round a yard with its oven, closed by a wall of mud."""
    kit = Kit(mats, lod, seed)
    eave, rise = (2.2, 1.7) if straw else (2.5, 1.2)
    gabled(kit, 0.0, -2.0, 7.0, 4.0, eave, rise, 'adobe', door=(0.8, 1.0, 1.7), windows=((-1.7, 1.2, 0.5),))
    valley_roof(kit, 0.0, -2.0, 7.0, 4.0, eave, rise, straw)
    side = Kit(mats, lod, seed + 1)
    gabled(side, 0.0, 0.0, 3.8, 3.0, 1.9, 1.2, 'adobe', door=(0.2, 0.9, 1.5))
    valley_roof(side, 0.0, 0.0, 3.8, 3.0, 1.9, 1.2 if straw else 0.9, straw)
    bmesh.ops.rotate(side.bm, verts=side.bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(-math.pi / 2, 3, 'Z'))
    ak.merge_kit(kit, side, (2.0, 2.1, 0.0))
    rng = kit.rng
    for x, y, sx, sy in ((-3.3, 1.0, 0.4, 2.0), (-3.3, 2.9, 0.4, 1.8), (-2.2, 3.8, 2.6, 0.4), (-0.3, 3.8, 1.2, 0.4)):
        kit.box(x, y, 0.0, sx, sy, 1.25 + (rng.uniform(-0.18, 0.08) if lod == 0 else 0.0), 'adobe')
    oven(kit, -1.9, 2.5)
    if lod == 0:
        woodpile(kit, -0.9, 1.0)
        jars(kit, ((-2.7, 0.6),))
    return kit


def valle_paja(mats, lod):
    return valley_house(mats, lod, 821, True)


def valle_teja(mats, lod):
    return valley_house(mats, lod, 822, False)


def valle_patio_paja(mats, lod):
    return valley_yard(mats, lod, 831, True)


def valle_patio_teja(mats, lod):
    return valley_yard(mats, lod, 834, False)


def valle_ruina(mats, lod):
    """The same room after the fire: walls broken at the top and the charred poles of its roof across them."""
    kit = Kit(mats, lod, 841)
    rng = kit.rng
    for p0, p1, door in (((-3.0, -1.78), (3.0, -1.78), True), ((2.78, -2.0), (2.78, 2.0), False),
                         ((3.0, 1.78), (-3.0, 1.78), False), ((-2.78, 2.0), (-2.78, -2.0), False)):
        length = math.dist(p0, p1)
        n = max(3, round(length / 0.7))
        crest = [(length * i / n, rng.uniform(1.2, 2.3)) for i in range(n + 1)]
        foot = [(0, 0), (2.1, 0), (2.1, 1.15), (3.1, 1.15), (3.1, 0), (length, 0)] if door else [(0, 0), (length, 0)]
        kit.slab(p0, p1, 0.45, foot + list(reversed(crest)), 'adobe')
    for i in range(5):
        x = -2.2 + 1.1 * i
        a, b = Vector((x, -1.7, rng.uniform(0.2, 1.7))), Vector((x + rng.uniform(-0.9, 0.9), 1.7, rng.uniform(0.2, 2.0)))

        def pole(a=a, b=b):
            v = [kit.bm.verts.new(p + Vector((s * 0.08, 0, z))) for p in (a, b) for s in (-1, 1) for z in (0, 0.15)]
            for q in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (1, 5, 7, 3), (0, 2, 6, 4)):
                kit.bm.faces.new([v[k] for k in q]).material_index = kit.mat('dark')
        kit.shell(pole)
    kit.box(0.3, 0.2, 0.0, 4.2, 2.4, 0.14, 'dark')
    return kit


ASSETS = {
    'catedral': catedral,
    'cabildo': cabildo,
    'casona': casona,
    'casona_row': casona_row,
    'portal': portal,
    'plaza': plaza,
    'pileta': pileta,
    'patio_wall': patio_wall,
    'rancho': rancho,
    'solar': solar,
    'iglesia': iglesia,
    'almacen': almacen,
    'caballeriza': caballeriza,
    'casa_curaca': casa_curaca,
    'traza': traza,
    'picota': picota,
    'adobera': adobera,
    'amarradero': amarradero,
    'casa_paja': casa_paja,
    'casas_paja': casas_paja,
    'galeria': galeria,
    'crujia': crujia,
    'catedral_cusco': catedral_cusco,
    'compania': compania,
    'merced': merced,
    'portales': portales,
    'manzana': manzana,
    'manzana_adobe': manzana_adobe,
    'plaza_cusco': plaza_cusco,
    'plaza_regocijo': plaza_regocijo,
    'acequia': acequia,
    'valle_paja': valle_paja,
    'valle_teja': valle_teja,
    'valle_patio_paja': valle_patio_paja,
    'valle_patio_teja': valle_patio_teja,
    'valle_ruina': valle_ruina,
}

CONFIDENCE = {
    'catedral': 'inferred',
    'cabildo': 'inferred',
    'casona': 'documented',
    'casona_row': 'documented',
    'portal': 'inferred',
    'plaza': 'documented',
    'pileta': 'documented',
    'patio_wall': 'documented',
    'rancho': 'inferred',
    'solar': 'inferred',
    'iglesia': 'inferred',
    'almacen': 'inferred',
    'caballeriza': 'inferred',
    'casa_curaca': 'inferred',
    'traza': 'inferred',
    # The trunk stood in the square from the founding; its shape is assumed. So are the yard and the rail.
    'picota': 'documented',
    'adobera': 'inferred',
    'amarradero': 'inferred',
    'casa_paja': 'inferred',
    'casas_paja': 'inferred',
    'galeria': 'inferred',
    'crujia': 'inferred',
    'catedral_cusco': 'inferred',
    'compania': 'inferred',
    'merced': 'inferred',
    'portales': 'inferred',
    'manzana': 'inferred',
    'manzana_adobe': 'inferred',
    'plaza_cusco': 'inferred',
    'plaza_regocijo': 'inferred',
    'acequia': 'inferred',
    'valle_paja': 'inferred',
    'valle_teja': 'inferred',
    'valle_patio_paja': 'inferred',
    'valle_patio_teja': 'inferred',
    'valle_ruina': 'inferred',
}

BUDGET = {
    'catedral': MONUMENT_BUDGET,
    'casona_row': ak.BLOCK_BUDGET,
    'catedral_cusco': MONUMENT_BUDGET,
    'compania': MONUMENT_BUDGET,
    'merced': MONUMENT_BUDGET,
    # Three houses, and the four sides of a block.
    'portales': ak.BLOCK_BUDGET,
    'manzana': ak.BLOCK_BUDGET,
    'manzana_adobe': ak.BLOCK_BUDGET,
}

# Colour of the stone by piece, over the shared surface: the Compania is of pink basalt and andesite, the cathedral of
# andesite. The cobbles keep the shared surface.
STONE_TINT = {
    'catedral_cusco': (1.0, 0.92, 0.84),
    'compania': (1.0, 0.85, 0.76),
    'merced': (1.0, 0.96, 0.88),
    'manzana': (0.86, 0.80, 0.74),
    'manzana_adobe': (0.86, 0.80, 0.74),
}


def assign_uvs(bm, materials):
    """Box-projected UVs at world scale, as in the Caral kit."""
    uv = bm.loops.layers.uv.verify()
    for f in bm.faces:
        n = f.normal
        size = TILE.get(materials[f.material_index].name, 3.0)
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                u, v = co.x, co.y
            elif ax >= ay:
                u, v = co.y, co.z
            else:
                u, v = co.x, co.z
            loop[uv].uv = (u / size, v / size)


def tint(mesh, stone=(1.0, 1.0, 1.0)):
    """COLOR_0 over the material: grime at the foot of the walls, a shade per roof tile and low-frequency
    weathering; openings and the undersides of the roofs stay dark. Horizontal paving and stone up-faces
    skip the wall-foot grime, which would make the plaza at z 0 read nearly black."""
    col = mesh.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
    rng = random.Random(7)
    for poly in mesh.polygons:
        name = mesh.materials[poly.material_index].name
        shade = 1.0
        if name == 'MAT-Arch_ColonialTile':
            shade = rng.uniform(0.86, 1.06)
        if name == 'MAT-Arch_ColonialTile' and poly.normal.z < -0.2:
            shade = 0.55
        if name == 'MAT-Arch_ColonialMat':
            shade = 0.6 if poly.normal.z < -0.2 else rng.uniform(0.8, 1.08)
        if name == 'MAT-Arch_ColonialPaving':
            shade = rng.uniform(0.94, 1.04)
        if name in ('MAT-Arch_ColonialWood', 'MAT-Arch_ColonialDark'):
            shade = 0.92
        # The paving is horizontal ground at z 0; the wall-foot grime would make the whole plaza nearly
        # black. Stone up-faces (kerb, bowls, copings) get the same reprieve, the verticals keep the dirt.
        cobble = name == 'MAT-Arch_ColonialCobble'
        paint = stone if name in ('MAT-Arch_ColonialStone', 'MAT-Arch_ColonialAshlar') else (1.0, 1.0, 1.0)
        horizontal = cobble or name == 'MAT-Arch_ColonialPaving' or (
            name == 'MAT-Arch_ColonialStone' and poly.normal.z > 0.7
        )
        base, amp, noise_amp = (0.92, 0.08, 0.05) if horizontal else (0.74, 0.26, 0.10)
        for li in poly.loop_indices:
            co = mesh.vertices[mesh.loops[li].vertex_index].co
            grime = base + amp * max(0.0, min(1.0, co.z / 1.4))
            mottle = (1.0 - noise_amp) + noise_amp * (noise.noise(co * 0.35) * 0.5 + 0.5)
            c = grime * mottle * shade
            if cobble:
                # Worn to earth in patches.
                c *= 0.92 + 0.3 * noise.noise(co * 0.16)
            col.data[li].color = (c * paint[0], c * paint[1], c * paint[2], 1.0)
    mesh.color_attributes.active_color = col
    mesh.color_attributes.render_color_index = mesh.color_attributes.find('Col')


def build_object(asset, lod, mats):
    kit = ASSETS[asset](mats, lod)
    bm = kit.bm
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)
    used = sorted({f.material_index for f in bm.faces})
    remap = {old: new for new, old in enumerate(used)}
    for f in bm.faces:
        f.material_index = remap[f.material_index]
    kept = [kit.mats[i] for i in used]
    bm.normal_update()
    assign_uvs(bm, kept)
    name = f'GEO-Arch_colonial_{asset}_LOD{lod}'
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for mat in kept:
        mesh.materials.append(mat)
    tint(mesh, STONE_TINT.get(asset, (1.0, 1.0, 1.0)))
    obj = bpy.data.objects.new(name, mesh)
    col = bpy.data.collections.get(f'COL-Arch_colonial_{asset}') or bpy.data.collections.new(f'COL-Arch_colonial_{asset}')
    if col.name not in bpy.context.scene.collection.children:
        bpy.context.scene.collection.children.link(col)
    col.objects.link(obj)
    obj.location.x = list(ASSETS).index(asset) * 60.0
    obj.location.y = lod * 60.0
    return obj


export_glb = ak.export_glb  # shared helper


stats = ak.stats  # shared helper


def main():
    args = parse_args()
    only = [a for a in args.only.split(',') if a] or list(ASSETS)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mats = build_materials()
    MATS.update(mats)
    os.makedirs(GAME_DIR, exist_ok=True)
    failures = []
    for asset in only:
        budgets = BUDGET.get(asset, (LOD0_BUDGET, LOD1_BUDGET))
        manifest = {'asset_id': f'colonial_{asset}', 'source_scene': 'scenes/colonial_architecture_kit.blend',
                    'script': 'scripts/blender/build_colonial_architecture_kit.py', 'scale': 1.0, 'up': 'Y',
                    'front': '+Z', 'pivot': 'footprint centre at ground level',
                    'collision': 'colonialCityBlockers(anchor) in src/model/defs/colonialCity.ts',
                    'confidence': CONFIDENCE[asset],
                    'sources': ['docs/historia/arquitectura.md', 'docs/design/colonial-site.md',
                                'docs/historia/campanas/lima.md', 'docs/historia/campanas/lima_1821.md',
                                'docs/historia/campanas/junta_cusco.md', 'docs/historia/campanas/miraflores.md',
                                'docs/historia/campanas/brena.md'],
                    'license': 'project-owned procedural geometry (no third-party asset)',
                    'budget': {'LOD0': budgets[0], 'LOD1': budgets[1]}, 'reviewed': False, 'lods': {}}
        for lod in (0, 1):
            obj = build_object(asset, lod, mats)
            info = stats(obj)
            file = f'colonial_{asset}_lod{lod}.glb'
            path = os.path.join(EXPORT_DIR, file)
            export_glb(obj, path)
            shutil.copy2(path, os.path.join(GAME_DIR, file))
            info['file'] = file
            info['bytes'] = os.path.getsize(path)
            manifest['lods'][f'LOD{lod}'] = info
            if info['triangles'] > budgets[lod]:
                failures.append(f'{asset} LOD{lod}: {info["triangles"]} > {budgets[lod]}')
            print(f'ARCH {asset} LOD{lod} tris={info["triangles"]} calls={info["draw_calls"]} '
                  f'size={info["bounds"]["size"]} bytes={info["bytes"]}')
        with open(os.path.join(EXPORT_DIR, f'colonial_{asset}_manifest.json'), 'w') as fh:
            json.dump(manifest, fh, indent=2)
            fh.write('\n')
    # A targeted `--only` rebuild must not overwrite the kit scene with just those pieces.
    if not args.only:
        os.makedirs(os.path.dirname(SOURCE_BLEND), exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=SOURCE_BLEND, compress=True)
    if failures:
        raise SystemExit('over budget: ' + '; '.join(failures))


if __name__ == '__main__':
    main()
