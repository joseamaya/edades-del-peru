"""Build the Republican architecture kit as LOD0/LOD1 GLBs: the Arica port terrace and battery, the Real
Felipe bastioned trace, and the Tarapacá adobe village.

Pieces and their evidence (docs/historia/arquitectura.md, docs/historia/campanas/guerra_del_pacifico.md,
docs/historia/campanas/real_felipe.md, docs/historia/campanas/tarapaca.md; docs/design/arica-site.md,
docs/design/real-felipe-model-mission.md, docs/design/tarapaca-model-mission.md):

- Battery. Documented: a low stone battery with gun positions on the port terrace. Assumed: the five gun
  embrasures, the terreplein and the small magazine, compressed for the RTS scale.
- Warehouse and pier. Documented: the port's storage and landing functions. Assumed: the warehouse bay
  count, the pier length and its piles.
- Real Felipe. Documented: an irregular pentagon with five bastions; walls of stone with lime, about 4.2 m high and
  sloping, under a very thick parapet of adobe; two round cavaliers of three storeys on the bastions that face the bay,
  and a rectangular one on the opposite bastion, the governor's house with twelve guns over it (Celis-Estrada et al.,
  2025; es.wikipedia, Fortaleza del Real Felipe). Assumed: a scale of about one to twelve in plan, the storeys' sizes,
  the guns of each bastion, the stone's colour and that there was no moat (the sources disagree).
- Tarapacá village. Documented: an adobe village in the quebrada with a chapel, flat-roofed houses and a
  stone corral; Pachica was a hamlet on the road. Assumed: house sizes, roof pitch, the chapel's espadaña.
- Streets (`calle_a`, `calle_b`, `casa_plana`, `casa_mojinete`). Documented: joined one-storey fronts of adobe and cane
  under flat or truncated-gable roofs (Devilat, 2010; Pizarro, 2007). Assumed: the bays, the yards and their contents.
- San Marcos and the customs house. Documented: the iron church of 1875 on raised ground (Gutiérrez-Pinto, 2020); brick
  with ashlar, a two-storey centre and one-storey wings (1871-74). Assumed: sizes and colours.
- Works (`sacos`, `foso`, `bateria_sacos`, `tapia`). Documented: walls of earth sacks, ditches and mud garden walls
  (Molinare; El Peruano, 2021). Assumed: every measure.
- Heights. Documented: a low trench/parapet line on the crest. Assumed: the segment length and the outcrops.

Game-safe output follows the Caral/Cusco/colonial kits: Principled BSDF only, flat colours, irregularity in
geometry and a COLOR_0 tint, at most 10 materials for the whole kit. Units are game metres (a person is
1.86). +Z up in Blender, exported Y-up; the front (guns, doors, arcades) faces -Y in Blender, i.e. +Z in the
game. Origin at the footprint centre, ground level.

Run from the repository root:
  blender --background --python scripts/blender/build_republic_architecture_kit.py -- [--only=battery]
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

EXPORT_DIR = os.path.join(ROOT, 'art-src', 'blender', 'exports', 'republic', 'architecture')
GAME_DIR = os.path.join(ROOT, 'src', 'assets', 'architecture', 'republic')
SOURCE_BLEND = os.path.join(ROOT, 'art-src', 'blender', 'scenes', 'republic_architecture_kit.blend')

LOD0_BUDGET = 5000
LOD1_BUDGET = 1500
# The chapel (nave, espadaña and atrium) and a Real Felipe bastion are monument pieces; they keep the
# Caral Pyramid Mayor's allowance.
MONUMENT_BUDGET = (8000, 2400)


def hex_rgb(value):
    value = value.lstrip('#')
    return tuple(((int(value[i:i + 2], 16) / 255.0) ** 2.2) for i in (0, 2, 4))


MATERIALS = {
    'brick': ('MAT-Arch_RepublicBrick', hex_rgb('#a2604a'), 0.92),
    'stone': ('MAT-Arch_RepublicStone', hex_rgb('#b8b0a0'), 0.92),
    'adobe': ('MAT-Arch_RepublicAdobe', hex_rgb('#c9a878'), 0.96),
    'earth': ('MAT-Arch_RepublicEarth', hex_rgb('#a98a62'), 0.98),
    'wood': ('MAT-Arch_RepublicWood', hex_rgb('#6b4a33'), 0.9),
    'paving': ('MAT-Arch_RepublicPaving', hex_rgb('#b7a98f'), 0.95),
    'plaza': ('MAT-Arch_RepublicPlaza', hex_rgb('#b8a98f'), 0.95),
    'dark': ('MAT-Arch_RepublicDark', hex_rgb('#241b15'), 1.0),
    # Painted plates and dressed stone, with no courses to read; and the sackcloth of the earthworks of 1880 and 1881.
    'smooth': ('MAT-Arch_RepublicSmooth', hex_rgb('#d3cab4'), 0.7),
    'sack': ('MAT-Arch_RepublicSack', hex_rgb('#93836a'), 0.98),
}

TILE = {
    'MAT-Arch_RepublicBrick': 1.8,
    'MAT-Arch_RepublicStone': 2.4,
    'MAT-Arch_RepublicAdobe': 2.8,
    'MAT-Arch_RepublicEarth': 4.0,
    'MAT-Arch_RepublicWood': 1.2,
    'MAT-Arch_RepublicPaving': 4.0,
    'MAT-Arch_RepublicPlaza': 4.0,
    'MAT-Arch_RepublicDark': 1.5,
    'MAT-Arch_RepublicSmooth': 2.0,
    'MAT-Arch_RepublicSack': 0.7,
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

    def cylinder(self, cx, cy, z0, z1, radius, key, sides=8):
        ring = [(cx + radius * math.cos(2 * math.pi * i / sides), cy + radius * math.sin(2 * math.pi * i / sides))
                for i in range(sides)]
        self.prism(ring, z0, z1, key)

    def merlons(self, length, z, count, width, height, thickness, key, centre_y=0.0):
        """A crenellated parapet along X, from the wall top at `z`."""
        for i in range(count):
            x = -length / 2 + length * (i + 0.5) / count
            self.box(x, centre_y, z, width, thickness, height, key)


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


def wall(kit, w, d, height, thick, front=(), sides=(), back=(), wall_key='plaster', hole_key='dark'):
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
        kit.slab(q0, q1, thick, opening_outline(length, height, openings), wall_key)
        for uc, width, spring, rise in openings:
            ox, oz = p0[0] + dx * uc + nx * 0.02, p0[1] + dy * uc + ny * 0.02
            kit.box(ox, oz, 0.0, width, 0.06, spring + rise, hole_key)


def window(kit, face, u, z, width, height, side, w, d, key='dark', frame='stone'):
    """A dark window recess with a stone sill on one facade."""
    if face == 'front':
        x, y, sx, sy = u, -d / 2 + 0.03, width, 0.08
    elif face == 'back':
        x, y, sx, sy = u, d / 2 - 0.03, width, 0.08
    else:
        x, y, sx, sy = side * (w / 2 - 0.03), u, 0.08, width
    kit.box(x, y, z, sx, sy, height, key)
    kit.box(x, y, z - 0.08, sx + 0.16, sy + 0.08, 0.1, frame)


def gable_roof(kit, w, d, eave_z, rise, key, overhang=0.55, end_overhang=0.35, thick=0.22, ridge_key=None):
    """A thick gable roof along X: two slopes and a ridge, for earth or thatch."""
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
                    f.material_index = kit.mat(key)
            for end in (0, segs):
                f = kit.bm.faces.new((tv[end], lv[end], lb[end], tb[end]))
                f.material_index = kit.mat(key)
        kit.shell(slope)
    kit.prism([(-hx, -0.18), (hx, -0.18), (hx, 0.18), (-hx, 0.18)], ridge_z - 0.04, ridge_z + 0.14,
              ridge_key or key)


def flat_roof(kit, w, d, z, key, parapet_key, height=0.42, thick=0.28):
    """A flat earth roof inside a low parapet, as in the quebrada houses."""
    kit.box(0.0, 0.0, z, w + 0.3, d + 0.3, thick, key)
    pw = 0.32
    for sx, sy, lx, ly in ((0, -1, w, pw), (0, 1, w, pw), (-1, 0, pw, d), (1, 0, pw, d)):
        kit.box(sx * (w / 2 - pw / 2), sy * (d / 2 - pw / 2), z + thick, lx, ly, height, parapet_key)


def crenellations(kit, length, z, count, width, height, thickness, key, centre_y=0.0):
    kit.merlons(length, z, count, width, height, thickness, key, centre_y)


def battery(mats, lod):
    """A low stone battery: a crenellated rampart, a terreplein with five guns, the magazine and the flag."""
    kit = Kit(mats, lod, 201)
    w, d, h = 13.0, 7.0, 2.4
    kit.box(0.0, 0.0, 0.0, w, d, 0.35, 'stone')
    # The rampart faces the sea (-Y in Blender), with the crenels as gun positions.
    kit.box(0.0, -2.55, 0.35, w, 1.7, 1.35, 'stone')
    crenellations(kit, w, 1.7, 6, 1.05, 0.75, 1.8, 'stone', centre_y=-2.55)
    kit.box(0.0, 0.35, 0.35, w - 0.6, 4.1, 0.5, 'stone')
    for i in range(5):
        x = -4.8 + i * 2.4
        kit.box(x, -1.35, 0.85, 0.95, 0.9, 0.5, 'wood')
        kit.box(x, -1.15, 1.2, 0.32, 1.5, 0.32, 'dark')
        kit.cylinder(x, -1.05, 1.05, 1.45, 0.26, 'dark', sides=6)
    # Magazine and stair at the back of the terreplein.
    kit.box(0.0, 2.25, 0.35, 4.2, 2.2, 1.35, 'stone')
    kit.box(0.0, 2.25, 1.7, 4.6, 2.6, 0.22, 'earth')
    kit.box(0.0, 3.35, 0.35, 2.4, 1.1, 0.7, 'stone')
    kit.box(-1.55, 2.25, 0.7, 0.08, 1.4, 0.9, 'dark')
    kit.cylinder(5.3, 2.2, 0.35, 6.0, 0.09, 'wood', sides=6)
    kit.box(5.95, 2.2, 4.9, 1.2, 0.06, 0.75, 'dark')
    return kit


def warehouse(mats, lod):
    """The port warehouse: adobe walls, a wide loading door, a gable earth roof and a timber lintel."""
    kit = Kit(mats, lod, 211)
    w, d, height, thick = 10.0, 6.0, 3.2, 0.6
    wall(kit, w, d, height, thick, front=[(w / 2, 2.6, 2.1, 0.7)], sides=[(2.6, 1.0, 1.2, 0.3)],
         wall_key='adobe')
    kit.box(0.0, -d / 2 - 0.02, 2.5, 3.2, 0.14, 0.28, 'wood')
    kit.box(-w / 2 + 0.04, 1.2, 1.5, 0.12, 1.6, 0.25, 'wood')
    gable_roof(kit, w, d, height, 1.55, 'earth', overhang=0.7, end_overhang=0.4)
    kit.box(3.2, -d / 2 - 0.02, 0.35, 1.2, 0.1, 1.5, 'wood')
    return kit


def pier(mats, lod):
    """A timber landing: a plank deck on piles, with bollards at the head. It is walkable (no footprint)."""
    kit = Kit(mats, lod, 221)
    length, width = 18.0, 4.0
    planks = 9 if kit.lod == 0 else 4
    for i in range(planks):
        y = -length / 2 + length * (i + 0.5) / planks
        kit.box(0.0, y, 0.48, width, length / planks - 0.04, 0.14, 'wood')
    for x in (-1.5, 1.5):
        for y in (-7.5, -2.5, 2.5, 7.5):
            kit.cylinder(x, y, -1.6, 0.55, 0.17, 'wood', sides=6)
    kit.box(0.0, length / 2 - 1.0, 0.62, width + 1.6, 2.2, 0.14, 'wood')
    for x in (-1.9, 1.9):
        kit.cylinder(x, length / 2 - 1.0, 0.62, 1.35, 0.15, 'dark', sides=6)
    return kit


def apron(mats, lod):
    """The paved port terrace: the apron that carries the battery and the warehouse, with a stone kerb."""
    kit = Kit(mats, lod, 231)
    w, d = 30.0, 22.0
    kit.box(0.0, 0.0, 0.0, w, d, 0.12, 'paving')
    for sx, sy, lx, ly in ((0, 1, w, 0.5), (-1, 0, 0.5, d), (1, 0, 0.5, d)):
        kit.box(sx * (w / 2 - 0.25), sy * (d / 2 - 0.25), 0.0, lx, ly, 0.22, 'stone')
    for i in range(5):
        kit.box(-w / 2 + 2 + i * 7, -d / 2 + 1.0, 0.12, 0.5, 0.5, 0.55, 'stone')
    return kit


def loft(kit, lo, hi, z0, z1, key, top_key=None):
    """A closed outline drawn in on its way up: the batter of a fortress wall."""
    n = len(lo)
    lv = [kit.bm.verts.new((x, y, z0)) for x, y in lo]
    hv = [kit.bm.verts.new((x, y, z1)) for x, y in hi]
    kit.bm.faces.new(hv).material_index = kit.mat(top_key or key)
    for i in range(n):
        j = (i + 1) % n
        kit.bm.faces.new((lv[i], lv[j], hv[j], hv[i])).material_index = kit.mat(key)


WALK = 2.7  # the height of the walk behind the parapet
PARAPET = 0.95


def rampart(kit, p0, p1, depth, batter, inner=True):
    """A stretch of the Real Felipe's wall from p0 to p1, its outer face on the right of the way: stone with lime
    drawn in as it rises, a rounded cordon, and over it a thick parapet of adobe whose top falls outwards."""
    a, b = Vector((*p0, 0)), Vector((*p1, 0))
    d = (b - a).normalized()
    out = Vector((d.y, -d.x, 0))
    up = Vector((0, 0, 1))

    def run(profile, key, tops=None):
        """Sweep a closed profile of (outwards, up) points along the stretch."""
        def build():
            ends = [[kit.bm.verts.new(p + out * u + up * v) for u, v in profile] for p in (a, b)]
            n = len(profile)
            for i in range(n):
                j = (i + 1) % n
                f = kit.bm.faces.new((ends[0][i], ends[0][j], ends[1][j], ends[1][i]))
                f.material_index = kit.mat(tops if tops and i == 1 else key)
            for end in ends:
                kit.bm.faces.new(end).material_index = kit.mat(key)
        kit.shell(build)

    run([(batter, 0.0), (0.0, WALK), (-depth, WALK), (-depth, 0.0)], 'stone', 'earth')
    if kit.lod == 0:
        run([(0.0, WALK - 0.12), (0.12, WALK - 0.02), (0.12, WALK + 0.06), (0.0, WALK + 0.14)], 'stone')
    run([(0.0, WALK), (0.0, WALK + PARAPET - 0.28), (-1.0, WALK + PARAPET), (-1.0, WALK)], 'adobe')


def gun(kit, x, y, z, yaw, size=1.0):
    """A garrison gun on its low carriage, firing over the parapet."""
    c, s = math.cos(yaw), math.sin(yaw)
    def at(u, v):
        return x + u * c - v * s, y + u * s + v * c
    def bar(u0, u1, half, z0, z1):
        kit.prism([at(-half, u0), at(half, u0), at(half, u1), at(-half, u1)], z0, z1, 'dark')
    bar(-0.1 * size, 0.95 * size, 0.3 * size, z, z + 0.42 * size)
    bar(-1.15 * size, 0.8 * size, 0.13 * size, z + 0.42 * size, z + 0.68 * size)


def curtain(mats, lod):
    """Four metres of the Real Felipe's curtain: sloping stone, the walk and the adobe parapet. The front (-Y) looks
    to the field."""
    kit = Kit(mats, lod, 241)
    rampart(kit, (-2.0, -0.85), (2.0, -0.85), 1.85, 0.5)
    return kit


BASTION = [(-5.0, -1.5), (0.0, -5.0), (5.0, -1.5), (4.5, 3.5), (-4.5, 3.5)]


def bastion(mats, lod):
    """A bastion: two faces and two flanks of the same wall round an earth platform, its guns firing over the parapet."""
    kit = Kit(mats, lod, 251)
    top = [(-4.5, -1.3), (0.0, -4.4), (4.5, -1.3), (4.1, 3.4), (-4.1, 3.4)]
    kit.shell(lambda: loft(kit, BASTION, top, 0.0, WALK, 'stone', 'earth'))
    # The parapet, as one band along the faces and the flanks, open at the gorge.
    outer = [(-4.1, 3.4), (-4.5, -1.3), (0.0, -4.4), (4.5, -1.3), (4.1, 3.4)]
    inner = [(-3.2, 3.4), (-3.55, -0.8), (0.0, -3.25), (3.55, -0.8), (3.2, 3.4)]
    hi_out, hi_in = WALK + PARAPET - 0.28, WALK + PARAPET

    def band():
        rows = [[kit.bm.verts.new((x, y, z)) for x, y in line]
                for line, z in ((outer, WALK), (outer, hi_out), (inner, hi_in), (inner, WALK))]
        for r in range(3):
            for i in range(4):
                kit.bm.faces.new((rows[r][i], rows[r][i + 1], rows[r + 1][i + 1], rows[r + 1][i])).material_index = \
                    kit.mat('adobe')
        for i in (0, 4):
            kit.bm.faces.new([row[i] for row in rows]).material_index = kit.mat('adobe')
        for i in range(4):
            kit.bm.faces.new((rows[3][i], rows[3][i + 1], rows[0][i + 1], rows[0][i])).material_index = kit.mat('adobe')
    kit.shell(band)
    for x, y, yaw in ((-1.55, -1.35, 0.6), (1.55, -1.35, -0.6)):
        gun(kit, x, y, WALK, yaw)
    return kit


def tower(kit, levels, sides):
    """Round storeys, each drawn in from the one below, with a ledge and an adobe breastwork round every top."""
    z = 0.0
    for i, (r, h) in enumerate(levels):
        ring = lambda q: [(q * math.cos(2 * math.pi * k / sides), q * math.sin(2 * math.pi * k / sides))
                          for k in range(sides)]
        kit.shell(lambda r=r, h=h, z=z: loft(kit, ring(r + 0.16), ring(r), z, z + h, 'stone', 'earth'))
        ports = 8 - i * 2
        for k in range(ports):
            a = 2 * math.pi * (k + 0.5) / ports
            c, s = math.cos(a), math.sin(a)
            x, y, w = (r + 0.02) * c, (r + 0.02) * s, 0.26
            kit.prism([(x - 0.14 * c + w * s, y - 0.14 * s - w * c), (x + 0.12 * c + w * s, y + 0.12 * s - w * c),
                       (x + 0.12 * c - w * s, y + 0.12 * s + w * c), (x - 0.14 * c - w * s, y - 0.14 * s + w * c)],
                      z + h * 0.42, z + h * 0.42 + 0.5, 'dark')

        def breast(r=r, top=z + h):
            rows = [[kit.bm.verts.new((x, y, zz)) for x, y in ring(q)]
                    for q, zz in ((r + 0.04, top - 0.08), (r + 0.04, top + 0.5), (r - 0.38, top + 0.6), (r - 0.38, top - 0.08))]
            for m in range(4):
                for k in range(sides):
                    j = (k + 1) % sides
                    lo, hi = rows[m], rows[(m + 1) % 4]
                    kit.bm.faces.new((lo[k], lo[j], hi[j], hi[k])).material_index = kit.mat('adobe')
        kit.shell(breast)
        z += h
    return z


def torreon(mats, lod):
    """One of the two round cavaliers of the bastions on the bay, of three storeys. It stands on a bastion."""
    kit = Kit(mats, lod, 253)
    top = tower(kit, ((3.05, 2.3), (2.3, 1.9), (1.5, 1.6)), 20 if lod == 0 else 10)
    if lod == 0:
        gun(kit, 0.0, -0.1, top, 0.0, 0.8)
    return kit


def casa_gobernador(mats, lod):
    """The rectangular cavalier over the bastion on the land side: the governor's house, with a battery of twelve guns
    on its roof."""
    kit = Kit(mats, lod, 257)
    w, d, h = 6.0, 4.6, 2.7
    def ring(q):
        return [(-w / 2 - q, -d / 2 - q), (w / 2 + q, -d / 2 - q), (w / 2 + q, d / 2 + q), (-w / 2 - q, d / 2 + q)]
    kit.shell(lambda: loft(kit, ring(0.12), ring(0.0), 0.0, h, 'stone', 'earth'))
    for sx, sy, lx, ly in ((0, -1, w, 0.45), (0, 1, w, 0.45), (-1, 0, 0.45, d - 0.9), (1, 0, 0.45, d - 0.9)):
        kit.box(sx * (w / 2 - 0.22), sy * (d / 2 - 0.22), h, lx, ly, 0.5, 'adobe')
    # The door and windows look to the courtyard.
    kit.box(0.0, d / 2 + 0.05, 0.0, 0.95, 0.12, 1.7, 'dark')
    for x in (-1.9, 1.9):
        kit.box(x, d / 2 + 0.05, 0.75, 0.7, 0.12, 1.0, 'dark')
        for side in (-1, 1):
            kit.box(side * (w / 2 + 0.05), x * 0.55, 0.9, 0.12, 0.6, 0.8, 'dark')
    for x in (-2.1, -0.7, 0.7, 2.1):
        gun(kit, x, -1.25, h, 0.0, 0.7)
        gun(kit, x, 1.25, h, math.pi, 0.7)
    for y in (-0.45, 0.45):
        gun(kit, -2.1, y, h, math.pi / 2, 0.7)
        gun(kit, 2.1, y, h, -math.pi / 2, 0.7)
    return kit


def magazine(mats, lod):
    """The fort magazine: brick walls, a timber door and vents, under an earth-covered gable."""
    kit = Kit(mats, lod, 261)
    w, d, height, thick = 8.0, 6.0, 2.6, 0.6
    wall(kit, w, d, height, thick, front=[(4.0, 1.6, 2.0, 0.4)], sides=[(1.6, 0.7, 1.5, 0.0)],
         back=[(4.0, 0.7, 1.5, 0.0)], wall_key='brick')
    kit.box(0.0, -d / 2 - 0.02, 2.0, 2.0, 0.1, 0.24, 'wood')
    gable_roof(kit, w, d, height, 1.0, 'earth', overhang=0.35, end_overhang=0.25, thick=0.35)
    return kit


def fort_plaza(mats, lod):
    """The fort courtyard: paved, with a stone kerb. Walkable; the well is its own piece."""
    kit = Kit(mats, lod, 271)
    w, d = 30.0, 24.0
    kit.box(0.0, 0.0, 0.0, w, d, 0.12, 'plaza')
    for sx, sy, lx, ly in ((0, -1, w, 0.5), (0, 1, w, 0.5), (-1, 0, 0.5, d), (1, 0, 0.5, d)):
        kit.box(sx * (w / 2 - 0.25), sy * (d / 2 - 0.25), 0.0, lx, ly, 0.22, 'stone')
    return kit


def well(mats, lod):
    """A stone well with two posts and a crossbar, on the fort courtyard."""
    kit = Kit(mats, lod, 281)
    kit.cylinder(0.0, 0.0, 0.0, 0.9, 1.1, 'stone', sides=8)
    kit.cylinder(0.0, 0.0, 0.72, 0.92, 0.82, 'dark', sides=8)
    for x in (-0.9, 0.9):
        kit.box(x, 0.0, 0.0, 0.16, 0.16, 2.2, 'wood')
    kit.box(0.0, 0.0, 2.05, 2.0, 0.14, 0.14, 'wood')
    return kit


def chapel(mats, lod):
    """The quebrada chapel: adobe nave, earth roof and an espadaña with a dark bell opening."""
    kit = Kit(mats, lod, 291)
    w, d, height, thick = 7.0, 10.0, 3.4, 0.6
    wall(kit, w, d, height, thick, front=[(w / 2, 1.7, 2.2, 0.9)], sides=[(5.0, 0.9, 1.6, 0.3)],
         wall_key='adobe')
    rise = 1.9
    for y in (-d / 2 + 0.3, d / 2 - 0.3):
        ends = ((-w / 2, y), (w / 2, y)) if y < 0 else ((w / 2, y), (-w / 2, y))
        kit.slab(*ends, thick, [(0, height), (w, height), (w / 2, height + rise)], 'adobe')
    # The ridge runs from the door to the altar.
    roof = Kit(mats, lod, 292)
    gable_roof(roof, d - 0.7, w, height, rise, 'earth', overhang=0.45, end_overhang=0.35)
    bmesh.ops.rotate(roof.bm, verts=roof.bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, 'Z'))
    ak.merge_kit(kit, roof, (0.0, 0.35, 0.0))
    # The face rises over the roof into the espadaña, with its bell opening over the door.
    front = -d / 2 + 0.3
    kit.slab((-w / 2, front), (w / 2, front), 0.7,
             [(0, height), (w, height), (w, height + 0.7), (w / 2 + 1.5, height + 1.5), (w / 2 + 1.5, height + 3.4),
              (w / 2, height + 4.1), (w / 2 - 1.5, height + 3.4), (w / 2 - 1.5, height + 1.5), (0, height + 0.7)], 'adobe')
    kit.box(0.0, front, height + 1.7, 1.1, 0.78, 1.3, 'dark')
    for side in (-1, 1):
        kit.box(side * 3.2, front, 0.0, 0.7, 0.9, height + 0.8, 'adobe')
    kit.box(0.0, front, height + 4.0, 0.12, 0.12, 0.8, 'wood')
    kit.box(0.0, front, height + 4.4, 0.6, 0.1, 0.12, 'wood')
    return kit


def adobe_house(mats, lod):
    """A flat-roofed quebrada house: adobe walls, a low parapet and a shaded door."""
    kit = Kit(mats, lod, 301)
    w, d, height, thick = 8.0, 6.0, 2.8, 0.55
    wall(kit, w, d, height, thick, front=[(w / 2, 1.4, 2.2, 0.0)], sides=[(2.0, 0.8, 1.4, 0.2)],
         wall_key='adobe')
    flat_roof(kit, w, d, height, 'earth', 'adobe')
    kit.box(0.0, -d / 2 - 0.02, 2.2, 1.8, 0.1, 0.22, 'wood')
    # A small outdoor hearth and chimney at the back corner (adobe, to keep the piece at four materials).
    kit.box(w / 2 - 1.2, d / 2 - 0.3, 0.0, 1.0, 1.0, 1.4, 'adobe')
    kit.box(w / 2 - 1.2, d / 2 - 0.3, 1.4, 0.5, 0.5, 0.9, 'earth')
    return kit


def adobe_row(mats, lod):
    """Three flat-roofed adobe houses in a row, doors to +Z: a street front in one placement, with a gap
    between the parapets so each house keeps its own silhouette."""
    kit = Kit(mats, lod, 302)
    for dx in (-8.8, 0.0, 8.8):
        ak.merge_kit(kit, adobe_house(mats, lod), (dx, 0.0, 0.0))
    return kit


def corral_wall(mats, lod):
    """A 10 m stone corral wall, low enough to read as a pen rather than a fort."""
    kit = Kit(mats, lod, 311)
    length, height, thick = 10.0, 1.1, 0.6
    kit.slab((-length / 2, 0.0), (length / 2, 0.0), thick,
             [(0, 0), (length, 0), (length, height), (0, height)], 'stone')
    for i in range(3):
        kit.box(-length / 2 + length * (i + 0.5) / 3, 0.0, height, 0.9, thick + 0.12, 0.16, 'stone')
    return kit


def parapet(mats, lod):
    """A 20 m stone parapet for the Tarapacá heights. It carries no ditch: the long thin strip would
    sample the crest's downhill slope and sink the wall, so the wall alone conforms to the crest."""
    kit = Kit(mats, lod, 321)
    length, height, thick = 20.0, 1.4, 0.9
    kit.slab((-length / 2, 0.0), (length / 2, 0.0), thick,
             [(0, 0), (length, 0), (length, height), (0, height)], 'stone')
    for i in range(5):
        kit.box(-length / 2 + length * (i + 0.5) / 5, 0.0, height, 1.0, thick + 0.1, 0.2, 'stone')
    return kit


def outcrop(mats, lod):
    """A low rock outcrop that gives the crest a defensible silhouette."""
    kit = Kit(mats, lod, 331)
    outline = [(-1.6, -1.3), (-0.9, -1.5), (0.4, -1.2), (1.5, -0.6), (1.3, 0.7), (0.5, 1.3),
               (-0.7, 1.2), (-1.5, 0.5)]
    kit.prism(outline, 0.0, 1.6, 'stone')
    kit.prism([(x * 0.62 + 0.9, y * 0.62 + 0.2) for x, y in outline], 0.0, 1.0, 'stone')
    return kit


# ------------------------------------------------------------------------ the towns and earthworks of 1879-1881
# Documented: Tarapacá's houses of adobe and quincha standing wall to wall, a few with steep gables and most with low or
# flat roofs (Devilat, 2010); Arica's low houses of adobe and cane, flat or with the *mojinete*, a gable whose peak is
# cut off; Miraflores' ranchos under planks and a cake of mud; the church of San Marcos, of iron plates shipped in 1875
# and set on raised ground, and the customs house of 1871-74, of brick with ashlar, two storeys between one-storey wings;
# forts and redoubts of sacks filled with earth. Assumed: every size, the number and order of the houses, their yards,
# the church's colour and the detail of its tower.

def sheet(kit, corners, key, thick=0.16, bumps=0.05, step=1.1):
    """A mud roof over four corners (counter-clockwise from above): uneven, thick at its edge, as hands left it."""
    a, b, c, d = (Vector(p) for p in corners)
    nu = max(1, round((b - a).length / step)) if kit.lod == 0 else 1
    nv = max(1, round((d - a).length / step)) if kit.lod == 0 else 1

    def build():
        grid = []
        for j in range(nv + 1):
            for i in range(nu + 1):
                u, v = i / nu, j / nv
                p = (a * (1 - u) + b * u) * (1 - v) + (d * (1 - u) + c * u) * v
                p.z += kit.rng.uniform(-bumps, bumps) if kit.lod == 0 else 0.0
                if kit.lod == 0 and (i in (0, nu) or j in (0, nv)):
                    p.x += kit.rng.uniform(-0.06, 0.06)
                    p.y += kit.rng.uniform(-0.06, 0.06)
                grid.append((kit.bm.verts.new(p), kit.bm.verts.new(p - Vector((0, 0, thick)))))
        at = lambda i, j, k: grid[j * (nu + 1) + i][k]
        def quad(*vs):
            f = kit.bm.faces.new(vs)
            f.material_index = kit.mat(key)
            f.smooth = True
        for j in range(nv):
            for i in range(nu):
                quad(at(i, j, 0), at(i + 1, j, 0), at(i + 1, j + 1, 0), at(i, j + 1, 0))
                quad(at(i, j, 1), at(i, j + 1, 1), at(i + 1, j + 1, 1), at(i + 1, j, 1))
        for i in range(nu):
            quad(at(i, 0, 1), at(i + 1, 0, 1), at(i + 1, 0, 0), at(i, 0, 0))
            quad(at(i + 1, nv, 1), at(i, nv, 1), at(i, nv, 0), at(i + 1, nv, 0))
        for j in range(nv):
            quad(at(0, j + 1, 1), at(0, j, 1), at(0, j, 0), at(0, j + 1, 0))
            quad(at(nu, j, 1), at(nu, j + 1, 1), at(nu, j + 1, 0), at(nu, j, 0))
    kit.shell(build)


def house_front(kit, w, d, h, door, windows):
    """The street face over the openings `wall` cut: lintel, step and shuttered windows."""
    kit.box(door, -d / 2 - 0.02, 2.05, 1.5, 0.16, 0.2, 'wood')
    if kit.lod == 0:
        kit.box(door, -d / 2 - 0.3, 0.0, 1.5, 0.6, 0.14, 'earth')
    for u in windows:
        kit.box(u, -d / 2 + 0.02, 0.95, 0.85, 0.12, 1.1, 'dark')
        if kit.lod == 0:
            for bar in (-0.2, 0.2):
                kit.box(u + bar, -d / 2 - 0.05, 0.95, 0.07, 0.07, 1.1, 'wood')
            kit.box(u, -d / 2 - 0.05, 2.02, 1.15, 0.14, 0.14, 'wood')


def beams(kit, w, d, z):
    """The ends of the roof poles over the street."""
    if kit.lod:
        return
    n = max(3, round(w / 0.85))
    for i in range(n):
        kit.box(-w / 2 + w * (i + 0.5) / n, -d / 2 - 0.14, z, 0.13, 0.34, 0.13, 'wood')


def house(mats, lod, seed, w, d, h, roof, door=0.5):
    """One house of the street, its door to the front. `roof`: 'flat', 'slope' (one low fall to the yard), 'gable' (low,
    along the street) or 'mojinete' (the cut gable, its face to the street)."""
    kit = Kit(mats, lod, seed)
    at = (door - 0.5) * w
    windows = [u for u in (at - 2.2, at + 2.2) if abs(u) < w / 2 - 0.75]
    wall(kit, w, d, h, 0.5, front=[(w * door, 1.1, 2.05, 0.0)], back=[(w / 2, 1.0, 1.9, 0.0)], wall_key='adobe')
    house_front(kit, w, d, h, at, windows)
    hx, hy = w / 2, d / 2
    if roof == 'flat':
        sheet(kit, [(-hx + 0.2, -hy + 0.2, h + 0.06), (hx - 0.2, -hy + 0.2, h + 0.06), (hx - 0.2, hy + 0.1, h - 0.1),
                    (-hx + 0.2, hy + 0.1, h - 0.1)], 'earth')
        kit.box(0.0, -hy + 0.2, h, w, 0.4, 0.42, 'adobe')
        for side in (-1, 1):
            kit.box(side * (hx - 0.16), 0.2, h, 0.32, d - 0.4, 0.26, 'adobe')
        beams(kit, w - 0.6, d, h - 0.3)
    elif roof == 'slope':
        kit.box(0.0, -hy + 0.22, h, w, 0.44, 0.75, 'adobe')
        for side in (-1, 1):
            x = side * (hx - 0.22)
            kit.slab(*(((x, -hy), (x, hy)) if side > 0 else ((x, hy), (x, -hy))), 0.44,
                     [(0, h), (d, h), (0.3, h + 0.62)] if side > 0 else [(0, h), (d, h), (d - 0.3, h + 0.62)], 'adobe')
        sheet(kit, [(-hx - 0.1, -hy + 0.35, h + 0.72), (hx + 0.1, -hy + 0.35, h + 0.72), (hx + 0.1, hy + 0.35, h + 0.1),
                    (-hx - 0.1, hy + 0.35, h + 0.1)], 'earth')
    elif roof == 'gable':
        rise = d * 0.17
        for side in (-1, 1):
            x = side * (hx - 0.25)
            kit.slab(*(((x, -hy), (x, hy)) if side > 0 else ((x, hy), (x, -hy))), 0.5,
                     [(0, h), (d, h), (hy, h + rise)], 'adobe')
        for side in (-1, 1):
            low, top = h - 0.02, h + rise + 0.14
            eave, ridge = side * (hy + 0.4), -side * 0.02
            ring = [(-hx - 0.1, eave, low), (hx + 0.1, eave, low), (hx + 0.1, ridge, top), (-hx - 0.1, ridge, top)]
            sheet(kit, ring if side < 0 else list(reversed(ring)), 'earth')
        beams(kit, w, d, h - 0.16)
    else:
        rise, cut = 1.15, w * 0.17
        for y in (-hy + 0.25, hy - 0.25):
            ends = ((-hx, y), (hx, y)) if y < 0 else ((hx, y), (-hx, y))
            kit.slab(*ends, 0.5, [(0, h), (w, h), (hx + cut, h + rise), (hx - cut, h + rise)], 'adobe')
        y0, y1 = -hy + 0.35, hy + 0.3
        for side in (-1, 1):
            foot, brow = side * (hx + 0.25), side * (cut - 0.05)
            ring = [(foot, y0, h - 0.02), (brow, y0, h + rise + 0.12), (brow, y1, h + rise + 0.12), (foot, y1, h - 0.02)]
            sheet(kit, ring if side < 0 else list(reversed(ring)), 'earth')
        sheet(kit, [(-cut, y0, h + rise + 0.13), (cut, y0, h + rise + 0.13), (cut, y1, h + rise + 0.13),
                    (-cut, y1, h + rise + 0.13)], 'earth')
    return kit


def mud_wall(kit, p0, p1, height, thick=0.45, key='adobe'):
    """A garden wall of rammed mud, its crest worn by the years."""
    length = math.dist(p0, p1)
    n = max(2, round(length / 0.8)) if kit.lod == 0 else 2
    crest = [(length * i / n, height + (kit.rng.uniform(-0.2, 0.08) if kit.lod == 0 else 0.0)) for i in range(n + 1)]
    kit.slab(p0, p1, thick, [(0, 0), (length, 0), *reversed(crest)], key)


def oven(kit, x, y):
    sides = 9 if kit.lod == 0 else 5
    for radius, z0, z1 in ((0.85, 0.0, 0.65), (0.68, 0.65, 0.98), (0.4, 0.98, 1.2)):
        kit.cylinder(x, y, z0, z1, radius, 'adobe', sides=sides)
    kit.box(x, y - 0.84, 0.1, 0.45, 0.12, 0.45, 'dark')


def jars(kit, spots):
    if kit.lod:
        return
    for x, y in spots:
        for radius, z0, z1 in ((0.2, 0.0, 0.2), (0.31, 0.2, 0.62), (0.17, 0.62, 0.8)):
            kit.cylinder(x, y, z0, z1, radius, 'adobe', sides=7)


def shade(kit, x, y, w, d, z=2.1):
    """A shade of poles and cane in the yard."""
    for sx in (-1, 1):
        for sy in (-1, 1):
            kit.box(x + sx * (w / 2 - 0.1), y + sy * (d / 2 - 0.1), 0.0, 0.14, 0.14, z, 'wood')
    n = max(3, round(w / 0.34)) if kit.lod == 0 else 1
    for i in range(n):
        kit.box(x - w / 2 + w * (i + 0.5) / n, y, z + 0.05 * (i % 2), w / n - (0.05 if n > 1 else 0.0), d + 0.5, 0.07, 'earth')


STREET_DEPTH = 5.6  # the houses; their yards run 4.5 m farther back


def street(mats, lod, seed, spec):
    """A street front 25.6 m long: houses wall to wall, no two alike, and their yards behind mud walls."""
    kit = Kit(mats, lod, seed)
    x = -12.8
    yard = 7.5
    back = -3.0 + STREET_DEPTH
    mud_wall(kit, (12.8, yard - 0.25), (-12.8, yard - 0.25), 1.75)
    for k, (w, h, roof, door) in enumerate(spec):
        # Fronts keep one line, but not to the inch.
        inset = 0.12 * (k % 2)
        one = house(mats, lod, seed + k + 1, w, STREET_DEPTH - inset, h, roof, door)
        ak.merge_kit(kit, one, (x + w / 2, -3.0 + (STREET_DEPTH + inset) / 2, 0.0))
        mud_wall(kit, (x + 0.25, yard - 0.4), (x + 0.25, back), 1.7)
        centre = x + w / 2
        if k % 3 == 0:
            oven(kit, centre + w * 0.22, back + 3.1)
            jars(kit, ((centre - 1.6, back + 0.6), (centre - 2.1, back + 0.9)))
        elif k % 3 == 1:
            shade(kit, centre - 0.2, back + 1.5, w * 0.6, 2.4)
        else:
            jars(kit, ((centre + 1.4, back + 0.6),))
            for i in range(3 if lod == 0 else 1):
                kit.box(centre - 0.6, yard - 0.75 - 0.2 * (i % 2), 0.2 * i, 2.0, 0.24, 0.2, 'wood')
        x += w
    mud_wall(kit, (12.55, back), (12.55, yard - 0.4), 1.7)
    return kit


def calle_a(mats, lod):
    """Four houses of a street: flat, cut gable, low gable and flat."""
    return street(mats, lod, 501, ((7.2, 3.1, 'flat', 0.4), (5.6, 2.8, 'mojinete', 0.5), (7.0, 2.9, 'gable', 0.6),
                                   (5.8, 3.4, 'flat', 0.5)))


def calle_b(mats, lod):
    """Four houses of another: one fall, flat, cut gable and flat."""
    return street(mats, lod, 521, ((6.0, 2.8, 'slope', 0.5), (7.4, 3.3, 'flat', 0.62), (5.4, 2.8, 'mojinete', 0.5),
                                   (6.8, 3.0, 'slope', 0.36)))


def casa_plana(mats, lod):
    """A house on its own, flat, with a bench of earth and the jars at the door."""
    kit = house(mats, lod, 541, 8.0, 6.0, 3.0, 'flat', 0.42)
    kit.box(2.6, -3.25, 0.0, 2.0, 0.5, 0.42, 'adobe')
    jars(kit, ((-2.9, -3.4), (-3.3, -3.25)))
    return kit


def casa_mojinete(mats, lod):
    """A house on its own with the cut gable of the southern coast."""
    kit = house(mats, lod, 551, 8.0, 6.0, 2.8, 'mojinete', 0.5)
    jars(kit, ((2.9, -3.35),))
    return kit


def san_marcos(mats, lod):
    """The iron church of Arica: plates between ribs, pointed openings, a steep roof and one tower with its spire over
    the door, all of it on a stone platform."""
    kit = Kit(mats, lod, 561)
    kit.box(0.0, 0.0, 0.0, 9.4, 17.6, 0.6, 'smooth')
    for i in range(3):
        kit.box(0.0, -8.8 - 0.35 * (i + 0.5), 0.0, 4.4, 0.36, 0.6 - 0.18 * (i + 0.5), 'smooth')
    w, y0, y1, h, rise = 7.4, -5.0, 8.0, 5.4, 3.6
    hx, mid, long = w / 2, (y0 + y1) / 2, y1 - y0
    kit.box(0.0, mid, 0.6, w, long, h, 'smooth')
    for y in (y0 + 0.15, y1 - 0.15):
        ends = ((-hx, y), (hx, y)) if y < 0 else ((hx, y), (-hx, y))
        kit.slab(*ends, 0.3, [(0, h + 0.6), (w, h + 0.6), (hx, h + 0.6 + rise)], 'smooth')
    for side in (-1, 1):
        ring = [(side * (hx + 0.35), y0 - 0.2, h + 0.42), (side * 0.02, y0 - 0.2, h + 0.7 + rise),
                (side * 0.02, y1 + 0.2, h + 0.7 + rise), (side * (hx + 0.35), y1 + 0.2, h + 0.42)]
        sheet(kit, ring if side < 0 else list(reversed(ring)), 'smooth', thick=0.12, bumps=0.0, step=20.0)
        if lod == 0:
            # The seams of the roof plates.
            for i in range(9):
                y = y0 + long * (i + 0.5) / 9
                a, b = Vector((side * (hx + 0.35), y, h + 0.45)), Vector((side * 0.05, y, h + 0.73 + rise))
                kit.shell(lambda a=a, b=b, y=y: strip(kit, a, b, 0.09, 0.07, 'smooth'))
        bays = 6
        for i in range(bays + 1):
            y = y0 + 0.25 + (long - 0.5) * i / bays
            kit.box(side * (hx + 0.16), y, 0.6, 0.34, 0.3, h - 0.25, 'smooth')
        for i in range(bays):
            pointed(kit, side * (hx + 0.03), y0 + 0.25 + (long - 0.5) * (i + 0.5) / bays, 2.0, 0.85, 2.0, 0.9, 'side')
    # The tower.
    tw, ty = 3.3, -6.4
    shaft = 9.4
    kit.box(0.0, ty, 0.6, tw, tw, shaft, 'smooth')
    for sx in (-1, 1):
        for sy in (-1, 1):
            kit.box(sx * tw / 2, ty + sy * tw / 2, 0.6, 0.5, 0.5, shaft + 0.5, 'smooth')
            spire(kit, sx * tw / 2, ty + sy * tw / 2, 0.3, shaft + 1.1, 1.3, 'smooth', 4)
    for z in (4.6, 7.2, shaft + 0.45):
        kit.box(0.0, ty, z, tw + 0.34, tw + 0.34, 0.2, 'smooth')
    pointed(kit, 0.0, ty - tw / 2 - 0.03, 0.6, 1.5, 2.3, 1.2, 'front', key='wood')
    pointed(kit, 0.0, ty - tw / 2 - 0.03, 5.0, 0.8, 1.2, 0.7, 'front')
    pointed(kit, 0.0, ty - tw / 2 - 0.03, 7.6, 1.1, 1.0, 0.8, 'front')
    for side in (-1, 1):
        pointed(kit, side * (tw / 2 + 0.03), ty, 7.6, 1.1, 1.0, 0.8, 'side')
        pointed(kit, side * 2.7, y0 - 0.03, 2.0, 0.75, 1.7, 0.8, 'front')
    spire(kit, 0.0, ty, tw / 2 - 0.05, shaft + 0.65, 6.2, 'smooth', 8)
    kit.box(0.0, ty, shaft + 6.7, 0.09, 0.09, 1.2, 'dark')
    kit.box(0.0, ty, shaft + 7.35, 0.6, 0.08, 0.09, 'dark')
    return kit


def strip(kit, a, b, width, height, key):
    """A bar from a to b, `width` along Y."""
    lo = [kit.bm.verts.new(p + Vector((0, s * width / 2, z))) for p in (a, b) for s in (-1, 1) for z in (0, height)]
    for q in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (1, 5, 7, 3), (0, 2, 6, 4)):
        kit.bm.faces.new([lo[i] for i in q]).material_index = kit.mat(key)


def pointed(kit, x, y, z, width, spring, rise, face, key='dark'):
    """A pointed opening laid on a wall: seen from the camera, a dark lancet in its frame."""
    half = width / 2
    outline = [(-half, 0), (half, 0), (half, spring), (half * 0.55, spring + rise * 0.62), (0, spring + rise),
               (-half * 0.55, spring + rise * 0.62), (-half, spring)]
    for grow, out, k in ((1.28, 0.0, 'smooth'), (1.0, 0.05, key)):
        def build(grow=grow, out=out, k=k):
            pts = [(u * grow, v * (1.04 if grow > 1 else 1.0)) for u, v in outline]
            rings = []
            for t in (-0.08, 0.05 + out):
                if face == 'front':
                    rings.append([kit.bm.verts.new((x + u, y - t, z + v)) for u, v in pts])
                else:
                    s = 1 if x > 0 else -1
                    rings.append([kit.bm.verts.new((x + s * t, y + u, z + v)) for u, v in pts])
            n = len(pts)
            for i in range(n):
                j = (i + 1) % n
                kit.bm.faces.new((rings[0][i], rings[0][j], rings[1][j], rings[1][i])).material_index = kit.mat(k)
            for ring in rings:
                kit.bm.faces.new(ring).material_index = kit.mat(k)
        if kit.lod == 0 or grow == 1.0:
            kit.shell(build)


def spire(kit, x, y, r, z, height, key, sides):
    def build():
        ring = [kit.bm.verts.new((x + r * math.cos(math.pi * (2 * i + 1) / sides) / math.cos(math.pi / sides),
                                  y + r * math.sin(math.pi * (2 * i + 1) / sides) / math.cos(math.pi / sides), z))
                for i in range(sides)]
        tip = kit.bm.verts.new((x, y, z + height))
        for i in range(sides):
            kit.bm.faces.new((ring[i], ring[(i + 1) % sides], tip)).material_index = kit.mat(key)
        kit.bm.faces.new(ring).material_index = kit.mat(key)
    kit.shell(build)


def aduana(mats, lod):
    """The customs house of Arica: brick with ashlar columns, two storeys in the middle and a one-storey wing each side."""
    kit = Kit(mats, lod, 571)
    d, low, high = 8.0, 4.4, 8.4
    kit.box(0.0, 0.0, 0.0, 20.4, d + 0.4, 0.35, 'smooth')
    for x, w, h in ((-6.9, 6.2, low), (6.9, 6.2, low), (0.0, 7.6, high)):
        kit.box(x, 0.0, 0.35, w, d - (0.0 if h == high else 0.5), h, 'brick')
        depth = d - (0.0 if h == high else 0.5)
        # Cornice, blocking course and the flat roof inside it.
        kit.box(x, 0.0, 0.35 + h - 0.1, w + 0.5, depth + 0.5, 0.28, 'smooth')
        for sx, sy, lx, ly in ((0, -1, w, 0.3), (0, 1, w, 0.3), (-1, 0, 0.3, depth), (1, 0, 0.3, depth)):
            kit.box(x + sx * (w / 2 - 0.15), sy * (depth / 2 - 0.15), 0.35 + h + 0.18, lx, ly, 0.5, 'smooth')
        kit.box(x, 0.0, 0.35 + h + 0.18, w - 0.6, depth - 0.6, 0.06, 'earth')
        bays = 3
        storeys = 2 if h == high else 1
        for face in (-1, 1):
            y = face * depth / 2
            for i in (0, bays):
                kit.box(x - w / 2 + 0.25 + (w - 0.5) * i / bays, y + face * 0.08, 0.35, 0.44, 0.34, h - 0.1, 'smooth')
            for s in range(storeys):
                z = 0.35 + s * 4.05
                for i in range(bays):
                    u = x - w / 2 + 0.25 + (w - 0.5) * (i + 0.5) / bays
                    door = s == 0 and i == 1
                    tall = 2.7 if door else 1.9
                    kit.box(u, y + face * 0.03, z + (0.0 if door else 0.95), 1.15, 0.12, tall, 'dark')
                    kit.box(u, y + face * 0.06, z + (0.0 if door else 0.95) + tall, 1.5, 0.2, 0.26, 'smooth')
                    if not door:
                        kit.box(u, y + face * 0.08, z + 0.82, 1.4, 0.24, 0.14, 'smooth')
            if storeys == 2:
                kit.box(x, y + face * 0.06, 4.15, w + 0.1, 0.26, 0.24, 'smooth')
    for side in (-1, 1):
        for i in range(3):
            y = -2.3 + 2.3 * i
            kit.box(side * 10.03, y, 1.3, 0.12, 1.1, 1.9, 'dark')
            kit.box(side * 10.06, y, 3.2, 0.2, 1.45, 0.24, 'smooth')
    kit.cylinder(0.0, -2.6, high, high + 4.4, 0.07, 'dark', sides=5)
    return kit


def sack(kit, x, y, z, sx, sy, sz, yaw=0.0):
    """One sack full of earth: a soft box, narrow at its top and foot."""
    c, s = math.cos(yaw), math.sin(yaw)
    rings = []
    for k, (grow, up) in enumerate(((0.86, 0.0), (1.0, 0.5), (0.8, 1.0))):
        hx, hy = sx / 2 * grow, sy / 2 * grow
        rings.append([kit.bm.verts.new((x + u * c - v * s, y + u * s + v * c, z + sz * up))
                      for u, v in ((-hx, -hy), (hx, -hy), (hx, hy), (-hx, hy))])
    def quad(vs):
        f = kit.bm.faces.new(vs)
        f.material_index = kit.mat('sack')
        f.smooth = True
    for lo, hi in zip(rings, rings[1:]):
        for i in range(4):
            j = (i + 1) % 4
            quad((lo[i], lo[j], hi[j], hi[i]))
    quad(rings[-1])


def sacks(kit, x0, x1, y0, y1, z, courses):
    """A pile of sacks laid like bricks, drawn in a little as it rises."""
    length = 0.72
    if kit.lod:
        kit.box((x0 + x1) / 2, (y0 + y1) / 2, z, x1 - x0, y1 - y0, courses * 0.25, 'sack')
        return
    for c in range(courses):
        pull = 0.045 * c
        n = max(1, round((x1 - x0) / length))
        size = (x1 - x0) / n
        shift = size / 2 if c % 2 else 0.0
        rows = max(1, round((y1 - y0) / 0.46))
        deep = (y1 - y0 - 2 * pull) / rows
        for r in range(rows):
            if 0 < r < rows - 1 and c < courses - 1:
                continue
            for i in range(n - (1 if c % 2 else 0)):
                sack(kit, x0 + shift + size * (i + 0.5), y0 + pull + deep * (r + 0.5), z + 0.24 * c, size * 1.06,
                     deep * 1.1, 0.28, kit.rng.uniform(-0.07, 0.07))


def sacos(mats, lod):
    """Six metres of a wall of earth-filled sacks, with the step its men stand on behind. The front (-Y) looks out."""
    kit = Kit(mats, lod, 581)
    kit.box(0.0, 0.05, 0.0, 5.7, 0.5, 1.1, 'earth')
    sacks(kit, -3.0, 3.0, -0.5, 0.45, 0.0, 6)
    kit.prism([(-3.0, 0.4), (3.0, 0.4), (3.0, 1.0), (-3.0, 1.0)], 0.0, 0.3, 'earth')
    return kit


def foso(mats, lod):
    """Six metres of ditch, drawn on the ground: its dark bed between the lips of earth thrown out of it."""
    kit = Kit(mats, lod, 591)
    n = 8 if lod == 0 else 1
    kit.box(0.0, 0.0, -0.3, 6.0, 1.1, 0.34, 'adobe')
    for side, size in ((-1, 0.95), (1, 0.7)):
        for i in range(n):
            x0, x1 = -3.0 + 6.0 * i / n, -3.0 + 6.0 * (i + 1) / n + 0.04
            a, b = side * (0.5 + kit.rng.uniform(-0.07, 0.07)), side * (0.5 + size + kit.rng.uniform(-0.15, 0.15))
            top = 0.2 + kit.rng.uniform(-0.05, 0.08)
            def lip(x0=x0, x1=x1, a=a, b=b, top=top):
                v = [kit.bm.verts.new((x, y, z)) for x in (x0, x1)
                     for y, z in ((a, -0.2), (a, 0.06), ((a * 0.6 + b * 0.4), top), (b, -0.02), (b, -0.2))]
                for i in range(5):
                    j = (i + 1) % 5
                    kit.bm.faces.new((v[i], v[j], v[5 + j], v[5 + i])).material_index = kit.mat('earth')
                kit.bm.faces.new(v[:5]).material_index = kit.mat('earth')
                kit.bm.faces.new(v[5:]).material_index = kit.mat('earth')
            kit.shell(lip)
    return kit


def bateria_sacos(mats, lod):
    """A low battery of earth and sacks: five guns between merlons of sacks, on platforms of planks."""
    kit = Kit(mats, lod, 601)
    w = 13.0
    kit.shell(lambda: loft(kit, [(-6.5, -2.0), (6.5, -2.0), (6.5, 3.7), (-6.5, 3.7)],
                           [(-6.2, -1.9), (6.2, -1.9), (6.0, 3.0), (-6.0, 3.0)], 0.0, 0.55, 'earth'))
    kit.shell(lambda: loft(kit, [(-6.5, -3.7), (6.5, -3.7), (6.5, -1.7), (-6.5, -1.7)],
                           [(-6.3, -3.1), (6.3, -3.1), (6.3, -1.8), (-6.3, -1.8)], 0.0, 1.0, 'earth'))
    for i in range(6):
        x = -w / 2 + 0.75 + (w - 1.5) * i / 5
        sacks(kit, x - 0.72, x + 0.72, -3.1, -1.75, 0.95, 4)
    for i in range(5):
        x = -w / 2 + 0.75 + (w - 1.5) * (i + 0.5) / 5
        for k in range(4 if lod == 0 else 1):
            kit.box(x - 0.6 + 0.4 * k if lod == 0 else x, -0.3, 0.55, 0.36 if lod == 0 else 1.6, 2.6, 0.08, 'wood')
        gun(kit, x, -1.0, 0.63, 0.0, 1.2)
    # Its little magazine, dug in and covered with earth.
    sacks(kit, -1.7, 1.7, 2.2, 3.4, 0.5, 4)
    kit.box(0.0, 2.8, 1.48, 3.7, 1.7, 0.24, 'earth')
    return kit


def tapia(mats, lod):
    """Ten metres of the mud garden wall between the plots of Miraflores, its crest worn and its foot eaten."""
    kit = Kit(mats, lod, 611)
    n = 6 if lod == 0 else 2
    for i in range(n):
        x0, x1 = -5.0 + 10.0 * i / n, -5.0 + 10.0 * (i + 1) / n
        # Cast in boxes, so each length stands a little out of line with the next.
        y = kit.rng.uniform(-0.05, 0.05) if lod == 0 else 0.0
        kit.box((x0 + x1) / 2, y, 0.0, x1 - x0, 0.72, 0.35, 'adobe')
        mud_wall(kit, (x0, y), (x1, y), 1.45, 0.58)
    return kit


ASSETS = {
    'battery': battery,
    'warehouse': warehouse,
    'pier': pier,
    'apron': apron,
    'curtain': curtain,
    'bastion': bastion,
    'torreon': torreon,
    'casa_gobernador': casa_gobernador,
    'magazine': magazine,
    'fort_plaza': fort_plaza,
    'well': well,
    'chapel': chapel,
    'adobe_house': adobe_house,
    'adobe_row': adobe_row,
    'corral_wall': corral_wall,
    'parapet': parapet,
    'outcrop': outcrop,
    'calle_a': calle_a,
    'calle_b': calle_b,
    'casa_plana': casa_plana,
    'casa_mojinete': casa_mojinete,
    'san_marcos': san_marcos,
    'aduana': aduana,
    'sacos': sacos,
    'foso': foso,
    'bateria_sacos': bateria_sacos,
    'tapia': tapia,
}

CONFIDENCE = {
    'battery': 'inferred',
    'warehouse': 'inferred',
    'pier': 'inferred',
    'apron': 'documented',
    'curtain': 'inferred',
    'bastion': 'inferred',
    'torreon': 'inferred',
    'casa_gobernador': 'inferred',
    'magazine': 'inferred',
    'fort_plaza': 'documented',
    'well': 'inferred',
    'chapel': 'inferred',
    'adobe_house': 'documented',
    'adobe_row': 'documented',
    'corral_wall': 'documented',
    'parapet': 'inferred',
    'outcrop': 'documented',
    'calle_a': 'inferred',
    'calle_b': 'inferred',
    'casa_plana': 'inferred',
    'casa_mojinete': 'inferred',
    'san_marcos': 'inferred',
    'aduana': 'inferred',
    'sacos': 'inferred',
    'foso': 'inferred',
    'bateria_sacos': 'inferred',
    'tapia': 'inferred',
}

BUDGET = {'chapel': MONUMENT_BUDGET, 'bastion': MONUMENT_BUDGET, 'torreon': MONUMENT_BUDGET, 'casa_gobernador': MONUMENT_BUDGET, 'adobe_row': ak.BLOCK_BUDGET, 'calle_a': ak.BLOCK_BUDGET, 'calle_b': ak.BLOCK_BUDGET,
          'san_marcos': MONUMENT_BUDGET, 'aduana': MONUMENT_BUDGET}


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


# The sun-baked ochre of the coast over the shared earth and adobe, on the pieces of 1879-1881 only: the forts keep theirs.
OCHRE = (1.0, 0.86, 0.72)
OCHRE_PIECES = {'calle_a', 'calle_b', 'casa_plana', 'casa_mojinete', 'chapel', 'aduana', 'sacos', 'foso', 'bateria_sacos', 'tapia'}


def tint(mesh, asset):
    """COLOR_0 over the material: grime at the foot of the walls, weather variation per roof and a
    low-frequency mottle. Horizontal paving and stone up-faces skip the wall-foot grime."""
    col = mesh.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
    rng = random.Random(7)
    for poly in mesh.polygons:
        name = mesh.materials[poly.material_index].name
        shade = 1.0
        if name == 'MAT-Arch_RepublicEarth':
            shade = rng.uniform(0.9, 1.06)
        if name == 'MAT-Arch_RepublicSack':
            shade = rng.uniform(0.82, 1.06)
        if name == 'MAT-Arch_RepublicEarth' and poly.normal.z < -0.2:
            shade = 0.6
        if name in ('MAT-Arch_RepublicPaving', 'MAT-Arch_RepublicPlaza'):
            shade = rng.uniform(0.94, 1.04)
        if name in ('MAT-Arch_RepublicWood', 'MAT-Arch_RepublicDark'):
            shade = 0.92
        ochre = asset in OCHRE_PIECES and name in ('MAT-Arch_RepublicEarth', 'MAT-Arch_RepublicAdobe')
        paint = OCHRE if ochre else (1.0, 1.0, 1.0)
        if asset == 'aduana' and name == 'MAT-Arch_RepublicBrick':
            paint = (0.86, 0.5, 0.38)  # bare brick; the forts' is limed
        horizontal = name in ('MAT-Arch_RepublicPaving', 'MAT-Arch_RepublicPlaza') or (
            name == 'MAT-Arch_RepublicStone' and poly.normal.z > 0.7
        )
        base, amp, noise_amp = (0.92, 0.08, 0.05) if horizontal else (0.74, 0.26, 0.10)
        for li in poly.loop_indices:
            co = mesh.vertices[mesh.loops[li].vertex_index].co
            grime = base + amp * max(0.0, min(1.0, co.z / 1.4))
            mottle = (1.0 - noise_amp) + noise_amp * (noise.noise(co * 0.35) * 0.5 + 0.5)
            c = grime * mottle * shade
            if asset == 'foso' and name == 'MAT-Arch_RepublicAdobe':
                c *= 0.38  # the bed of the ditch, in its own shade
            col.data[li].color = (min(1.0, c * paint[0]), c * paint[1], c * paint[2], 1.0)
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
    name = f'GEO-Arch_republic_{asset}_LOD{lod}'
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for mat in kept:
        mesh.materials.append(mat)
    tint(mesh, asset)
    obj = bpy.data.objects.new(name, mesh)
    col = bpy.data.collections.get(f'COL-Arch_republic_{asset}') or bpy.data.collections.new(f'COL-Arch_republic_{asset}')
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
    os.makedirs(GAME_DIR, exist_ok=True)
    failures = []
    for asset in only:
        budgets = BUDGET.get(asset, (LOD0_BUDGET, LOD1_BUDGET))
        manifest = {'asset_id': f'republic_{asset}', 'source_scene': 'scenes/republic_architecture_kit.blend',
                    'script': 'scripts/blender/build_republic_architecture_kit.py', 'scale': 1.0, 'up': 'Y',
                    'front': '+Z', 'pivot': 'footprint centre at ground level',
                    'collision': 'republicCityBlockers in src/model/defs/republicCity.ts',
                    'confidence': CONFIDENCE[asset],
                    'sources': ['docs/historia/arquitectura.md', 'docs/design/arica-site.md',
                                'docs/design/real-felipe-model-mission.md', 'docs/design/tarapaca-model-mission.md',
                                'docs/historia/campanas/guerra_del_pacifico.md',
                                'docs/historia/campanas/real_felipe.md', 'docs/historia/campanas/tarapaca.md'],
                    'license': 'project-owned procedural geometry (no third-party asset)',
                    'budget': {'LOD0': budgets[0], 'LOD1': budgets[1]}, 'reviewed': False, 'lods': {}}
        for lod in (0, 1):
            obj = build_object(asset, lod, mats)
            info = stats(obj)
            file = f'republic_{asset}_lod{lod}.glb'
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
        with open(os.path.join(EXPORT_DIR, f'republic_{asset}_manifest.json'), 'w') as fh:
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
