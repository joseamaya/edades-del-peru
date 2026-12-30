"""Build the Cusco architecture kit as LOD0/LOD1 GLBs: the Inca capital of 1532-1536 around the Haukaypata
plaza, and the zig-zag terraces of Sacsayhuamán above it.

Pieces and their evidence (docs/historia/civilizaciones/inca.md, docs/historia/campanas/cusco_1536.md;
Hyslop, *Inka Settlement Planning*; Gasparini & Margolies, *Inca Architecture*; Protzen, *Inca Architecture
and Construction at Ollantaytambo*):

- Kallanka (great hall) and wasi (house). Documented: rectangular plan, coursed cut-stone walls with a slight
  inward batter, trapezoidal doorways, adobe upper walls and gable ends, steep thatched (ichu) gable roofs;
  kallankas open on the plaza with several doorways. Assumed: sizes, door count, the height of the stone
  socle.
- Kancha wall. Documented: the city blocks were walled enclosures of cut stone with trapezoidal gateways.
  Assumed: segment length and height.
- Ushnu. Documented: a stepped stone platform on the plaza, reached by a stair, used as a seat of the Inca and
  for offerings, with a basin and its drain. Assumed: tier count and proportions, the seat stone on top, the
  flagstone floors.
- Plaza floor. Documented: the Haukaypata was spread with sand. Assumed: the kerb.
- Sacsayhuamán. Documented: three superposed terraces with zig-zag fronts of very large polygonal stones
  facing the city, and towers on the summit (Muyuq Marka round, Sallaq Marka and Paucar Marka rectangular).
  Assumed: heights compressed for the RTS scale (9 m instead of ~18 m), one salient per 14 m section, the
  tower sizes, flat tower tops.

Game-safe output follows the Caral kit: Principled BSDF only, flat colours, irregularity in geometry and a
COLOR_0 tint, at most 8 materials for the whole kit. Units are game metres (a person is 1.86). +Z up in
Blender, exported Y-up; the front (doorways, stair, terrace faces) faces -Y in Blender, i.e. +Z in the game.
Origin at the footprint centre, ground level.

Run from the repository root:
  blender --background --python scripts/blender/build_cusco_architecture_kit.py -- [--only=kallanka]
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

EXPORT_DIR = os.path.join(ROOT, 'art-src', 'blender', 'exports', 'cusco', 'architecture')
GAME_DIR = os.path.join(ROOT, 'src', 'assets', 'architecture', 'cusco')
SOURCE_BLEND = os.path.join(ROOT, 'art-src', 'blender', 'scenes', 'cusco_architecture_kit.blend')

LOD0_BUDGET = 5000
LOD1_BUDGET = 1500
# A Sacsayhuamán section is a monument piece (three terraces and a tower); it keeps the Caral Pyramid
# Mayor's allowance.
MONUMENT_BUDGET = (8000, 2400)


def hex_rgb(value):
    value = value.lstrip('#')
    return tuple(((int(value[i:i + 2], 16) / 255.0) ** 2.2) for i in (0, 2, 4))


MATERIALS = {
    'ashlar': ('MAT-Arch_IncaAshlar', hex_rgb('#8f877c'), 0.9),
    'megalith': ('MAT-Arch_IncaMegalith', hex_rgb('#a9a294'), 0.92),
    'joint': ('MAT-Arch_IncaJoint', hex_rgb('#4a453f'), 0.98),
    'adobe': ('MAT-Arch_IncaAdobe', hex_rgb('#9a7a58'), 0.96),
    'thatch': ('MAT-Arch_IncaThatch', hex_rgb('#b49456'), 1.0),
    'earth': ('MAT-Arch_IncaEarth', hex_rgb('#7c6a4e'), 0.98),
    'sand': ('MAT-Arch_IncaSand', hex_rgb('#c2ad8a'), 0.97),
    'char': ('MAT-Arch_IncaChar', hex_rgb('#2a2420'), 1.0),
    # Vilcabamba only: the tiles, the painted plaster and the cedar of the Inca's house.
    'tile': ('MAT-Arch_IncaTile', hex_rgb('#a5523a'), 0.9),
    'paint': ('MAT-Arch_IncaPaint', hex_rgb('#a2452f'), 0.95),
    'cedar': ('MAT-Arch_IncaCedar', hex_rgb('#6b3f28'), 0.9),
}

# Set once by `main`, for the pieces that merge a house of their own.
MATS = {}

TILE = {
    'MAT-Arch_IncaAshlar': 2.4,
    'MAT-Arch_IncaMegalith': 3.2,
    'MAT-Arch_IncaJoint': 2.4,
    'MAT-Arch_IncaAdobe': 3.0,
    'MAT-Arch_IncaThatch': 1.4,
    'MAT-Arch_IncaEarth': 4.0,
    'MAT-Arch_IncaSand': 5.0,
    'MAT-Arch_IncaChar': 2.4,
    'MAT-Arch_IncaTile': 1.4,
    'MAT-Arch_IncaPaint': 2.6,
    'MAT-Arch_IncaCedar': 1.2,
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

    def stone(self, corners, normal, bulge, key):
        """One cushioned stone: the rim inset from the joint, the face pushed out. `corners` are four points
        on the wall plane (bottom-left, bottom-right, top-right, top-left seen from outside)."""
        c = sum(corners, Vector()) / 4
        inset = 0.035
        rim = [p + (c - p).normalized() * inset + normal * 0.03 for p in corners]
        if self.lod > 0:
            f = self.bm.faces.new([self.bm.verts.new(p) for p in rim])
            f.material_index = self.mat(key)
            return
        inner = [p + (c - p) * 0.28 + normal * bulge for p in rim]
        rv = [self.bm.verts.new(p) for p in rim]
        iv = [self.bm.verts.new(p) for p in inner]
        for i in range(4):
            j = (i + 1) % 4
            f = self.bm.faces.new((rv[i], rv[j], iv[j], iv[i]))
            f.material_index = self.mat(key)
        f = self.bm.faces.new(iv)
        f.material_index = self.mat(key)

    def coursed_face(self, p0, p1, z0, z1, key, course=0.42, width=(0.6, 1.1), bulge=0.05, batter=0.0,
                     gaps=(), skip_rows_above=None):
        """Coursed Inca ashlar on the outer face of the wall p0 -> p1 (CCW building): regular courses getting
        lower towards the top, stones of varied width, an inward batter. `gaps` are (u0(v), u1(v)) callables
        for doorways."""
        a = Vector((p0[0], p0[1], 0))
        d = Vector((p1[0] - p0[0], p1[1] - p0[1], 0))
        length = d.length
        d.normalize()
        out = Vector((d.y, -d.x, 0))
        z = z0
        row = 0
        while z < z1 - 0.12:
            h = min(course * max(0.7, 1.0 - 0.05 * row), z1 - z)
            zt = z + h
            vm = (z + zt) / 2 - z0
            spans = [(0.0, length)]
            for g0, g1 in gaps:
                lo_, hi_ = g0(vm), g1(vm)
                if lo_ >= hi_:
                    continue
                nxt = []
                for s0, s1 in spans:
                    if hi_ <= s0 or lo_ >= s1:
                        nxt.append((s0, s1))
                        continue
                    if lo_ > s0:
                        nxt.append((s0, lo_))
                    if hi_ < s1:
                        nxt.append((hi_, s1))
                spans = nxt
            for s0, s1 in spans:
                u = s0
                # Stagger the joints course by course.
                first = self.rng.uniform(*width) * (0.5 if row % 2 else 1.0)
                while u < s1 - 0.08:
                    w = first if u == s0 else self.rng.uniform(*width)
                    ue = min(s1, u + w)
                    if s1 - ue < 0.25:
                        ue = s1
                    lean0 = out * (-batter * (z - z0))
                    lean1 = out * (-batter * (zt - z0))
                    corners = [a + d * u + Vector((0, 0, z)) + lean0, a + d * ue + Vector((0, 0, z)) + lean0,
                               a + d * ue + Vector((0, 0, zt)) + lean1, a + d * u + Vector((0, 0, zt)) + lean1]
                    self.stone(corners, out, bulge, key)
                    u = ue
            z = zt
            row += 1

    def polygonal_face(self, p0, p1, z0, z1, key, bulge=0.12):
        """Sacsayhuamán's fitted polygonal megaliths on the outer face p0 -> p1: two or three rows whose
        joints wander, the largest stones at the foot."""
        a = Vector((p0[0], p0[1], 0))
        d = Vector((p1[0] - p0[0], p1[1] - p0[1], 0))
        length = d.length
        d.normalize()
        out = Vector((d.y, -d.x, 0))
        height = z1 - z0
        rows = [0.0, 0.58, 1.0] if height > 2.8 else [0.0, 1.0]
        rng = self.rng

        def bound(r, u):
            # The bed joint between two rows is one straight, tilted line: the stones above and below meet it
            # at different points, and only a straight joint gives them the same edge (a wavy one opens gaps).
            if r in (0, len(rows) - 1):
                return z0 + rows[r] * height
            tilt = 0.5 if (r + int(length)) % 2 else -0.5
            return z0 + rows[r] * height + tilt * (u / length - 0.5)

        for r in range(len(rows) - 1):
            # Joints of this row: positions along the wall and how far each one leans at the top. The first
            # and last joints are the wall's ends and stand upright; every stone shares its joints with its
            # neighbours, so no gap opens between them.
            big = (1.8, 3.0) if r == 0 else (1.1, 2.0)
            joints = [(0.0, 0.0)]
            u = 0.0
            while u < length - 0.1:
                u = min(length, u + rng.uniform(*big))
                if length - u < 0.7:
                    u = length
                joints.append((u, 0.0 if u >= length else rng.uniform(-0.25, 0.25)))
            for (u0, s0), (u1, s1) in zip(joints, joints[1:]):
                ut0, ut1 = max(0.0, u0 + s0), min(length, u1 + s1)
                corners = [a + d * u0 + Vector((0, 0, bound(r, u0))), a + d * u1 + Vector((0, 0, bound(r, u1))),
                           a + d * ut1 + Vector((0, 0, bound(r + 1, ut1))), a + d * ut0 + Vector((0, 0, bound(r + 1, ut0)))]
                self.stone(corners, out, bulge, key)

    def gable_roof(self, w, d, eave_z, rise, overhang=0.7, end_overhang=0.45, thick=0.32, key='thatch'):
        """A steep ichu thatch (or tiled) gable along X: two thick slopes with a ragged, drooping eave and a ridge roll.
        Each slope is a closed slab, so Blender can orient it."""
        segs = 10 if self.lod == 0 else 2
        hx = w / 2 + end_overhang
        hy = d / 2 + overhang
        ridge_z = eave_z + rise
        eave_drop = overhang * rise / (d / 2)

        for side in (-1, 1):
            def slope(side=side):
                nrm = Vector((0, side * rise, d / 2)).normalized()
                under = -nrm * thick
                top = [Vector((-hx + 2 * hx * i / segs, 0.0, ridge_z)) for i in range(segs + 1)]
                low = [Vector((-hx + 2 * hx * i / segs, side * hy,
                               eave_z - eave_drop - (0.0 if self.lod else self.rng.uniform(-0.06, 0.08))))
                       for i in range(segs + 1)]
                tv = [self.bm.verts.new(p) for p in top]
                lv = [self.bm.verts.new(p) for p in low]
                tb = [self.bm.verts.new(p + under) for p in top]
                lb = [self.bm.verts.new(p + under) for p in low]
                for i in range(segs):
                    for quad in ((tv[i], tv[i + 1], lv[i + 1], lv[i]), (tb[i], lb[i], lb[i + 1], tb[i + 1]),
                                 (lv[i], lv[i + 1], lb[i + 1], lb[i]), (tv[i], tb[i], tb[i + 1], tv[i + 1])):
                        f = self.bm.faces.new(quad)
                        f.material_index = self.mat(key)
                for end in (0, segs):
                    f = self.bm.faces.new((tv[end], lv[end], lb[end], tb[end]))
                    f.material_index = self.mat(key)
            self.shell(slope)
        # Ridge roll of bound grass.
        self.prism([(-hx, -0.22), (hx, -0.22), (hx, 0.22), (-hx, 0.22)], ridge_z - 0.12, ridge_z + 0.16, key)


# ---------------------------------------------------------------------------------------------- pieces

def earth_bank(kit, x0, x1, y0, y1, height, step=0.5):
    """Heaped earth as a height field: `height(x, y)` in metres, roughened so no edge or slope is straight. Cells
    that stay on the ground are left out, so the foot of the bank follows its own shape."""
    step = step if kit.lod == 0 else step * 2
    nx, ny = max(2, round((x1 - x0) / step)), max(2, round((y1 - y0) / step))
    verts = []
    for j in range(ny + 1):
        for i in range(nx + 1):
            x, y = x0 + (x1 - x0) * i / nx, y0 + (y1 - y0) * j / ny
            z = height(x, y)
            rough = noise.noise(Vector((x * 0.9, y * 0.9, 3.0))) * 0.22 + noise.noise(Vector((x * 2.3, y * 2.3, 9.0))) * 0.09
            verts.append((x, y, max(0.0, z + rough * min(1.0, max(0.0, z) * 2.5)) if z > 0 else z))
    made = {}

    def vert(k):
        if k not in made:
            x, y, z = verts[k]
            made[k] = kit.bm.verts.new((x, y, max(z, -0.05)))
        return made[k]

    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i
            quad = (a, a + 1, a + nx + 2, a + nx + 1)
            if max(verts[k][2] for k in quad) <= 0.0:
                continue
            f = kit.bm.faces.new([vert(k) for k in quad])
            f.material_index = kit.mat('earth')
            f.smooth = True


def log(kit, p0, p1, r, key='adobe'):
    """A round timber between two points."""
    a, b = Vector(p0), Vector(p1)
    d = (b - a).normalized()
    side = d.cross(Vector((0, 0, 1))).normalized()
    up = side.cross(d)
    n = 6 if kit.lod == 0 else 4

    def build():
        rings = [[kit.bm.verts.new(c + (side * math.cos(t) + up * math.sin(t)) * r)
                  for t in (2 * math.pi * i / n for i in range(n))] for c in (a, b)]
        for i in range(n):
            j = (i + 1) % n
            kit.bm.faces.new((rings[0][i], rings[0][j], rings[1][j], rings[1][i])).material_index = kit.mat(key)
        for ring in rings:
            kit.bm.faces.new(ring).material_index = kit.mat(key)

    kit.shell(build)


def rough_block(kit, centre, size, yaw, pitch, key):
    """A block of stone set at an angle, its upper edges worn; the face it rests on is left out."""
    turn = Matrix.Translation(Vector(centre)) @ Matrix.Rotation(yaw, 4, 'Z') @ Matrix.Rotation(pitch, 4, 'X')
    sx, sy, sz = (v / 2 for v in size)

    def build():
        lo = [kit.bm.verts.new(turn @ Vector((x * sx, y * sy, -sz))) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        mid = [kit.bm.verts.new(turn @ Vector((x * sx, y * sy, sz * 0.6))) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        hi = [kit.bm.verts.new(turn @ Vector((x * sx * 0.86, y * sy * 0.86, sz)))
              for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        for low, top in ((lo, mid), (mid, hi)):
            for i in range(4):
                j = (i + 1) % 4
                kit.bm.faces.new((low[i], low[j], top[j], top[i])).material_index = kit.mat(key)
        kit.bm.faces.new(hi).material_index = kit.mat(key)

    kit.shell(build)


def paving(kit, x0, x1, y0, y1, z, size):
    """Irregular flagstones over a rectangle, in rows of uneven depth, their earth joints showing between them."""
    rng = kit.rng
    size = size if kit.lod == 0 else size * 1.7
    y = y0
    while y < y1 - 0.05:
        dy = size * rng.uniform(0.75, 1.2)
        if y1 - (y + dy) < size * 0.5:
            dy = y1 - y
        x = x0
        while x < x1 - 0.05:
            dx = size * rng.uniform(0.75, 1.55)
            if x1 - (x + dx) < size * 0.5:
                dx = x1 - x
            g, w = 0.045, 0.07
            out = [(x + g + rng.uniform(0, w), y + g + rng.uniform(0, w)),
                   (x + dx - g - rng.uniform(0, w), y + g + rng.uniform(0, w)),
                   (x + dx - g - rng.uniform(0, w), y + dy - g - rng.uniform(0, w)),
                   (x + g + rng.uniform(0, w), y + dy - g - rng.uniform(0, w))]
            # Only the worn faces: the edges stand a few centimetres and never show from the game's camera.
            top = z + rng.uniform(0.035, 0.07)
            kit.face([(px, py, top) for px, py in out], 'ashlar')
            x += dx
        y += dy


def trapezoid_gap(u_center, bottom, top, height):
    """A trapezoidal doorway as two callables of the height above the wall foot."""
    def lo(v):
        if v > height:
            return 1e9
        return u_center - (bottom / 2 - (bottom - top) / 2 * (v / height))

    def hi(v):
        if v > height:
            return -1e9
        return u_center + (bottom / 2 - (bottom - top) / 2 * (v / height))
    return lo, hi


def door_outline(length, z_top, doors):
    """Wall outline in (u, v) with trapezoidal door notches cut into its foot."""
    pts = [(0.0, 0.0)]
    for uc, bottom, top, h in sorted(doors):
        pts += [(uc - bottom / 2, 0.0), (uc - top / 2, h), (uc + top / 2, h), (uc + bottom / 2, 0.0)]
    pts += [(length, 0.0), (length, z_top), (0.0, z_top)]
    return pts


def hall(kit, w, d, socle, wall_h, rise, door_count, thick=0.75):
    """Kallanka/wasi: stone socle with coursed ashlar outside, adobe above, adobe gable ends, ichu roof.
    Doorways on the front (-Y) wall."""
    hx, hy = w / 2, d / 2
    # Outer corners, counter-clockwise seen from above, starting at the front-left.
    c = [(-hx, -hy), (hx, -hy), (hx, hy), (-hx, hy)]
    door_h, door_b, door_t = 1.95, 1.05, 0.8
    spacing = w / (door_count + 1)
    front_doors = [(spacing * (i + 1), door_b, door_t, door_h) for i in range(door_count)]
    for i in range(4):
        p0, p1 = c[i], c[(i + 1) % 4]
        length = math.dist(p0, p1)
        doors = front_doors if i == 0 else []
        # Inset each wall by half its thickness so the outer face sits on the footprint.
        dx, dy = (p1[0] - p0[0]) / length, (p1[1] - p0[1]) / length
        nx, ny = dy, -dx
        q0 = (p0[0] - nx * thick / 2, p0[1] - ny * thick / 2)
        q1 = (p1[0] - nx * thick / 2, p1[1] - ny * thick / 2)
        stone_doors = [(uc, b, t, min(h, socle)) for uc, b, t, h in doors]
        kit.slab(q0, q1, thick, door_outline(length, socle, stone_doors), 'joint')
        upper = [(0.0, socle), (length, socle), (length, wall_h), (0.0, wall_h)]
        if doors:
            # The doorway rises into the adobe: notch the upper slab from below.
            upper = [(0.0, socle)]
            for uc, b, t, h in sorted(doors):
                if h > socle:
                    k = (socle / h)
                    wb = b - (b - t) * k
                    upper += [(uc - wb / 2, socle), (uc - t / 2, h), (uc + t / 2, h), (uc + wb / 2, socle)]
            upper += [(length, socle), (length, wall_h), (0.0, wall_h)]
        kit.slab(q0, q1, thick * 0.92, upper, 'adobe')
        gaps = [trapezoid_gap(uc, b, t, h) for uc, b, t, h in doors]
        kit.coursed_face(p0, p1, 0.0, socle, 'ashlar', course=0.4, width=(0.55, 1.05), bulge=0.045,
                         batter=0.0, gaps=gaps)
        # A cut-stone lintel over each doorway.
        for uc, b, t, h in doors:
            a = Vector((p0[0], p0[1], 0))
            dv = Vector((dx, dy, 0))
            centre = a + dv * uc + Vector((nx, ny, 0)) * 0.02
            kit.box(centre.x, centre.y, h, t + 0.5, thick + 0.06, 0.28, 'ashlar')
    # Gable ends in adobe up to the ridge.
    for sx in (-1, 1):
        def gable(sx=sx):
            x = sx * (hx - thick / 2)
            tri = [(-hy + thick / 2, wall_h), (hy - thick / 2, wall_h), (0.0, wall_h + rise - 0.25)]
            f0 = [kit.bm.verts.new((x - thick / 2, y, z)) for y, z in tri]
            f1 = [kit.bm.verts.new((x + thick / 2, y, z)) for y, z in tri]
            for face in (f0, list(reversed(f1))):
                f = kit.bm.faces.new(face)
                f.material_index = kit.mat('adobe')
            for i in range(3):
                j = (i + 1) % 3
                f = kit.bm.faces.new((f0[i], f0[j], f1[j], f1[i]))
                f.material_index = kit.mat('adobe')
        kit.shell(gable)
    kit.gable_roof(w, d, wall_h, rise)


def kallanka(mats, lod):
    kit = Kit(mats, lod, 11)
    hall(kit, 20.0, 7.0, socle=1.7, wall_h=3.0, rise=3.1, door_count=4)
    return kit


def wasi(mats, lod):
    kit = Kit(mats, lod, 23)
    hall(kit, 9.0, 5.0, socle=1.5, wall_h=2.6, rise=2.4, door_count=1, thick=0.65)
    return kit


def wasi_row(mats, lod):
    """Three wasi in a row along X, doors to +Z: one placement for a street front. The 1.2 m gap keeps the
    thatched roofs separate, so the row reads as three houses and not one long hall."""
    kit = Kit(mats, lod, 24)
    for dx in (-10.2, 0.0, 10.2):
        ak.merge_kit(kit, wasi(mats, lod), (dx, 0.0, 0.0))
    return kit


def kancha_wall(mats, lod):
    """A 12 m enclosure wall of coursed ashlar on both faces, battered, with a stone coping."""
    kit = Kit(mats, lod, 31)
    length, height, thick = 12.0, 2.4, 0.85
    kit.slab((-length / 2, 0.0), (length / 2, 0.0), thick, [(0, 0), (length, 0), (length, height), (0, height)], 'joint')
    kit.coursed_face((-length / 2, -thick / 2), (length / 2, -thick / 2), 0.0, height, 'ashlar', batter=0.02)
    kit.coursed_face((length / 2, thick / 2), (-length / 2, thick / 2), 0.0, height, 'ashlar', batter=0.02)
    for sx in (-1, 1):
        kit.coursed_face((sx * length / 2, -sx * thick / 2), (sx * length / 2, sx * thick / 2), 0.0, height,
                         'ashlar', width=(0.4, 0.45))
    kit.box(0.0, 0.0, height, length + 0.06, thick - 0.1, 0.16, 'ashlar')
    return kit


def ushnu(mats, lod):
    """Three battered tiers of coursed ashlar with a front stair and the Inca's seat stone on top."""
    kit = Kit(mats, lod, 41)
    tiers = [(20.0, 15.0), (16.0, 11.0), (12.0, 8.0)]
    tier_h = 1.35
    z = 0.0
    stair_w = 2.6
    for i, (w, d) in enumerate(tiers):
        hx, hy = w / 2, d / 2
        if i < 2:
            # The stair climbs through a slot in the two lower levels; whole, they buried its first treads.
            slot = -hy + (tiers[0][1] - tiers[-1][1]) / 2 - 2.0 * i
            for sx in (-1, 1):
                kit.box(sx * (stair_w / 2 + hx - 0.05) / 2, 0.0, z, hx - 0.05 - stair_w / 2, d - 0.1, tier_h, 'joint',
                        top_key='earth')
            kit.box(0.0, (slot + hy - 0.05) / 2, z, stair_w, hy - 0.05 - slot, tier_h, 'joint', top_key='earth')
        else:
            kit.box(0.0, 0.0, z, w - 0.1, d - 0.1, tier_h, 'joint', top_key='earth')
        c = [(-hx, -hy), (hx, -hy), (hx, hy), (-hx, hy)]
        for j in range(4):
            p0, p1 = c[j], c[(j + 1) % 4]
            gaps = []
            if j == 0:
                # The stair cuts the front of every tier.
                mid = w / 2
                gaps = [(lambda v, m=mid: m - stair_w / 2, lambda v, m=mid: m + stair_w / 2)]
            kit.coursed_face(p0, p1, z, z + tier_h, 'ashlar', course=0.46, width=(0.8, 1.5), bulge=0.05,
                             batter=0.03, gaps=gaps)
        z += tier_h
    # Stair from the plaza to the top, one tread per 0.27 m.
    steps = int(round(z / 0.27))
    run = (tiers[0][1] - tiers[-1][1]) / 2
    for s in range(steps):
        y = -tiers[0][1] / 2 + run * s / steps
        kit.box(0.0, y + run / steps / 2 + 0.05, s * z / steps, stair_w, run / steps + 0.12, z / steps, 'ashlar')
    # Every level is floored with flagstones over the earth fill, inside the kerb its own walls make.
    for i, (w, d) in enumerate(tiers):
        inner = tiers[i + 1] if i + 1 < len(tiers) else None
        level = (i + 1) * tier_h
        hx, hy = w / 2 - 0.12, d / 2 - 0.12
        if inner:
            ix, iy = inner[0] / 2, inner[1] / 2
            half = stair_w / 2
            for x0, x1, y0, y1 in ((-hx, -half, -hy, -iy), (half, hx, -hy, -iy), (-hx, hx, iy, hy),
                                   (-hx, -ix, -iy, iy), (ix, hx, -iy, iy)):
                paving(kit, x0, x1, y0, y1, level, 1.12)
        else:
            paving(kit, -hx, hx, -hy, hy, level, 1.12)
    # Seat stone (tiana), and the offering basin as a hollowed stone with its drain.
    kit.box(0.0, 1.2, z, 1.6, 0.9, 0.55, 'megalith')
    kit.box(0.0, 1.55, z + 0.55, 1.6, 0.25, 0.5, 'megalith')
    kit.box(0.0, -1.6, z, 1.0, 1.0, 0.12, 'joint')
    for cx, cy, sx, sy in ((0.0, -2.1, 1.3, 0.28), (0.0, -1.1, 1.3, 0.28), (-0.51, -1.6, 0.28, 0.72), (0.51, -1.6, 0.28, 0.72)):
        kit.box(cx, cy, z, sx, sy, 0.36, 'megalith')
    return kit


def plaza(mats, lod):
    """The Haukaypata floor: a sand spread inside a kerb of set stones."""
    kit = Kit(mats, lod, 51)
    w, d = 38.0, 30.0
    kit.box(0.0, 0.0, 0.0, w, d, 0.14, 'earth', top_key='sand')
    for sx, sy, lx, ly in ((0, -1, w, 0.45), (0, 1, w, 0.45), (-1, 0, 0.45, d), (1, 0, 0.45, d)):
        cx, cy = sx * (w / 2 - 0.22), sy * (d / 2 - 0.22)
        kit.box(cx, cy, 0.0, lx, ly, 0.24, 'ashlar')
    return kit


SECTION_W = 14.0
# Tier fronts (Blender y, front is -Y) at the section ends and at its salient, the height of each tier.
SACSAY_TIERS = [(-8.0, -10.5, 3.4), (-4.0, -6.2, 3.0), (0.0, -2.0, 2.6)]
SACSAY_BACK = 5.0


def sacsay_section(mats, lod, tower):
    """One 14 m section of the three zig-zag terraces, stacked; the summit carries a tower."""
    kit = Kit(mats, lod, 61 + (0 if tower == 'round' else 7))
    hx = SECTION_W / 2
    z = 0.0
    for front, salient, height in SACSAY_TIERS:
        # Counter-clockwise seen from above: along the zig-zag front, then back across the fill.
        outline = [(-hx, front), (0.0, salient), (hx, front), (hx, SACSAY_BACK), (-hx, SACSAY_BACK)]
        kit.prism(outline, z, z + height, 'joint', top_key='earth')
        kit.polygonal_face((-hx, front), (0.0, salient), z, z + height, 'megalith')
        kit.polygonal_face((0.0, salient), (hx, front), z, z + height, 'megalith')
        # A coping of flat stones along the parapet edge.
        for (ax, ay), (bx, by) in (((-hx, front), (0.0, salient)), ((0.0, salient), (hx, front))):
            mx, my = (ax + bx) / 2, (ay + by) / 2
            length = math.hypot(bx - ax, by - ay)
            yaw = math.atan2(by - ay, bx - ax)
            pts = []
            for su, sv in ((-0.5, -0.5), (0.5, -0.5), (0.5, 0.5), (-0.5, 0.5)):
                u, v = su * length, sv * 0.7 + 0.25
                pts.append((mx + u * math.cos(yaw) - v * math.sin(yaw), my + u * math.sin(yaw) + v * math.cos(yaw)))
            kit.prism(pts, z + height, z + height + 0.18, 'megalith')
        z += height
    top_y = (SACSAY_TIERS[-1][0] + SACSAY_BACK) / 2 + 0.5
    if tower == 'round':
        # Muyuq Marka: a round tower of coursed ashlar on the summit.
        sides = 18 if lod == 0 else 10
        r, h = 3.1, 4.2
        ring = [(r * math.cos(2 * math.pi * i / sides), top_y + r * math.sin(2 * math.pi * i / sides)) for i in range(sides)]
        kit.prism(ring, z, z + h, 'joint', top_key='earth')
        for i in range(sides):
            p0, p1 = ring[i], ring[(i + 1) % sides]
            kit.coursed_face(p0, p1, z, z + h, 'ashlar', course=0.45, width=(0.9, 1.2), bulge=0.04)
        ring2 = [(x * 1.02, top_y + (y - top_y) * 1.02) for x, y in ring]
        kit.prism(ring2, z + h, z + h + 0.22, 'ashlar')
    elif tower == 'square':
        # Sallaq / Paucar Marka: a rectangular tower with a doorway on the front.
        w, d, h = 5.0, 5.0, 3.6
        hx2, hy2 = w / 2, d / 2
        kit.box(0.0, top_y, z, w - 0.08, d - 0.08, h, 'joint', top_key='earth')
        c = [(-hx2, top_y - hy2), (hx2, top_y - hy2), (hx2, top_y + hy2), (-hx2, top_y + hy2)]
        for j in range(4):
            gaps = [trapezoid_gap(w / 2, 1.0, 0.75, 1.9)] if j == 0 else []
            kit.coursed_face(c[j], c[(j + 1) % 4], z, z + h, 'ashlar', course=0.44, width=(0.8, 1.3), gaps=gaps)
        kit.box(0.0, top_y - hy2 - 0.02, z, 0.95, 0.12, 1.9, 'joint')
        kit.box(0.0, top_y, z + h, w + 0.1, d + 0.1, 0.2, 'ashlar')
    return kit


# The walls over the esplanade: how thick the last one is. Behind it lies the hill's own ground.
SACSAY_PARAPET = 1.4


def sacsay_wall(mats, lod):
    """One 14 m stretch of the three zig-zag walls set into the hill, seen as much from the summit as from the esplanade:
    the last one is a wall of stone on both sides with the summit's own ground behind it, and the ends, which close
    the gateways between stretches, are faced with the same fitted stone."""
    kit = Kit(mats, lod, 68)
    hx = SECTION_W / 2
    z = 0.0
    for i, (front, salient, height) in enumerate(SACSAY_TIERS):
        last = i == len(SACSAY_TIERS) - 1
        top = z + height
        line = [(-hx, front), (0.0, salient), (hx, front)]
        thick = SACSAY_PARAPET if last else 0.6
        inner = [(x, y + thick) for x, y in line]
        # The gateways go down as a ramp: the last wall is founded below it, or its end would hang over the way.
        foot = z - 1.6 if last else z
        if last:
            kit.prism([*line, *reversed(inner)], foot, top, 'joint')
            kit.polygonal_face(inner[2], inner[1], foot, top, 'megalith')
            kit.polygonal_face(inner[1], inner[0], foot, top, 'megalith')
        else:
            kit.prism([*line, (hx, SACSAY_PARAPET), (-hx, SACSAY_PARAPET)], z, top, 'joint', top_key='earth')
        for a, b in zip(line, line[1:]):
            kit.polygonal_face(a, b, z, top, 'megalith')
        # The ends: the stretch buried behind the next wall is left bare.
        end = front + SACSAY_PARAPET if last else SACSAY_TIERS[i + 1][0] + 0.4
        kit.polygonal_face((hx, front), (hx, end), foot, top, 'megalith')
        kit.polygonal_face((-hx, end), (-hx, front), foot, top, 'megalith')
        # A coping of flat stones along the edge.
        lip = 0.1
        kit.prism([(x, y - lip) for x, y in line] + [(x, y + lip) for x, y in reversed(inner)], top, top + 0.18, 'megalith')
        z = top
    return kit


def turned(kit, angle, offset):
    """Rotate a piece's geometry about its origin (Blender Z), then translate it."""
    bmesh.ops.rotate(kit.bm, verts=kit.bm.verts, cent=(0.0, 0.0, 0.0), matrix=Matrix.Rotation(angle, 3, 'Z'))
    bmesh.ops.translate(kit.bm, verts=kit.bm.verts, vec=Vector(offset))
    return kit


# The rebuilt House of the Sun (Coricancha): a kancha of fine coursed masonry, 28 × 22 m in the game, its
# gateway on the front (-Y) and the curved wall closing the back.
CORI_W, CORI_D = 28.0, 22.0
CORI_WALL, CORI_THICK = 3.2, 1.0
CORI_APSE_R = 5.2
CORI_GATE = 2.4


def cori_ring():
    """The enclosure's outer corners, counter-clockwise from the front-left, the back wall bending out into
    the curved wall at its middle."""
    hx, hy = CORI_W / 2, CORI_D / 2
    return [(-hx, -hy), (hx, -hy), (hx, hy), (-hx, hy)]


def apse_points(segs):
    """The curved wall: a half circle bulging out of the back (+Y) wall, from its right end to its left."""
    hy = CORI_D / 2
    return [(CORI_APSE_R * math.cos(math.pi * i / segs), hy + CORI_APSE_R * 0.75 * math.sin(math.pi * i / segs))
            for i in range(segs + 1)]


def cori_core(p0, p1, top, batter):
    """The wall's core behind its coursed face: the stones lean inwards as they rise, so a core as wide as the
    wall stood out in front of the upper courses as a dark band. Returns its axis and thickness."""
    length = math.dist(p0, p1)
    nx, ny = (p1[1] - p0[1]) / length, -(p1[0] - p0[0]) / length
    inset = batter * top + 0.03
    back = (CORI_THICK + inset) / 2
    return ((p0[0] - nx * back, p0[1] - ny * back), (p1[0] - nx * back, p1[1] - ny * back), CORI_THICK - inset)


def cori_enclosure(kit, heights, coursed=True):
    """The outer walls. `heights` gives the front, right, back and left wall tops (the works phase leaves them
    at different courses); the front keeps its gateway open and the back opens into the curved wall."""
    hx, hy = CORI_W / 2, CORI_D / 2
    c = cori_ring()
    segs = 8 if kit.lod == 0 else 5
    apse = apse_points(segs)
    for i in range(4):
        p0, p1 = c[i], c[(i + 1) % 4]
        top = heights[i]
        if top <= 0:
            continue
        length = math.dist(p0, p1)
        dx, dy = (p1[0] - p0[0]) / length, (p1[1] - p0[1]) / length
        nx, ny = dy, -dx
        q0 = (p0[0] - nx * CORI_THICK / 2, p0[1] - ny * CORI_THICK / 2)
        q1 = (p1[0] - nx * CORI_THICK / 2, p1[1] - ny * CORI_THICK / 2)
        doors = []
        spans = [(0.0, length)]
        if i == 0:
            doors = [(length / 2, CORI_GATE, CORI_GATE * 0.78, min(top, 2.6))]
        if i == 2:
            # The back wall stops where the curved wall takes over.
            spans = [(0.0, length / 2 - CORI_APSE_R), (length / 2 + CORI_APSE_R, length)]
        for s0, s1 in spans:
            a = (q0[0] + dx * s0, q0[1] + dy * s0)
            b = (q0[0] + dx * s1, q0[1] + dy * s1)
            part = s1 - s0
            local = [(uc - s0, bw, tw, h) for uc, bw, tw, h in doors if s0 < uc < s1]
            pa = (p0[0] + dx * s0, p0[1] + dy * s0)
            pb = (p0[0] + dx * s1, p0[1] + dy * s1)
            # Worked stone too: the court sees the inner face.
            ca, cb, thick = cori_core(pa, pb, top, 0.025)
            kit.slab(ca, cb, thick, door_outline(part, top, local), 'ashlar')
            if coursed:
                gaps = [trapezoid_gap(uc, bw, tw, h) for uc, bw, tw, h in local]
                kit.coursed_face(pa, pb, 0.0, top, 'ashlar', course=0.55, width=(1.4, 2.2), bulge=0.035,
                                 batter=0.025, gaps=gaps)
            kit.box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, top, abs(b[0] - a[0]) + (CORI_THICK if i % 2 else 0.06),
                    abs(b[1] - a[1]) + (0.06 if i % 2 else CORI_THICK - 0.1), 0.14, 'ashlar')
    # The curved wall, as straight runs along the half circle; it stands as high as the back wall.
    top = heights[2]
    if top > 0:
        for j in range(segs):
            p0, p1 = apse[j], apse[j + 1]
            ca, cb, thick = cori_core(p0, p1, top, 0.03)
            kit.slab(ca, cb, thick, [(0, 0), (math.dist(p0, p1), 0), (math.dist(p0, p1), top), (0, top)], 'ashlar')
            # The coping, as on the straight walls: a run of flat stones over the course.
            mid = ((ca[0] + cb[0]) / 2, (ca[1] + cb[1]) / 2)
            run = math.dist(p0, p1)
            tx, ty = (p1[0] - p0[0]) / run, (p1[1] - p0[1]) / run
            half, across = run / 2 + 0.05, thick / 2 + 0.04
            kit.prism([(mid[0] + sx * tx * half + sy * ty * across, mid[1] + sx * ty * half - sy * tx * across)
                       for sx, sy in ((-1, 1), (1, 1), (1, -1), (-1, -1))], top, top + 0.14, 'ashlar')
            if coursed:
                # The outer face of the bulge runs right to left seen from outside, i.e. counter-clockwise.
                kit.coursed_face(p0, p1, 0.0, top, 'ashlar', course=0.46, width=(0.8, 1.2), bulge=0.03,
                                 batter=0.03)
    return hx, hy


def coricancha(mats, lod):
    """The House of the Sun as Pachacútec rebuilt it (Sarmiento, ch. XXXI): a walled kancha of fine coursed
    masonry, halls of ashlar and thatch round a sanded court, and the curved wall at the back (the surviving
    curved wall under Santo Domingo is the documented model). Assumed: the halls' number and sizes, the
    compression to 28 × 22 m, the curved wall's place on the plan."""
    kit = Kit(mats, lod, 71)
    hx, hy = cori_enclosure(kit, (CORI_WALL, CORI_WALL, CORI_WALL, CORI_WALL))
    # The court: sand inside a kerb, open towards the gateway.
    kit.box(0.0, -1.0, 0.0, 10.0, 9.0, 0.1, 'earth', top_key='sand')
    # The back hall faces the gateway across the court; the side halls face the court.
    ak.merge_kit(kit, turned(hall_kit(mats, lod, 12.0, 5.6, 2), 0.0, (0.0, hy - 4.2, 0.0)))
    for side in (-1, 1):
        ak.merge_kit(kit, turned(hall_kit(mats, lod, 9.0, 5.0, 1), side * math.pi / 2, (side * (hx - 3.8), -1.2, 0.0)))
    # The sanctuary inside the curved wall: a low ashlar dais under the bulge.
    kit.box(0.0, hy + 1.4, 0.0, 6.0, 2.4, 0.45, 'megalith')
    return kit


def hall_kit(mats, lod, w, d, doors):
    """A standalone hall (ashlar socle, adobe above, ichu roof) to place inside a compound."""
    kit = Kit(mats, lod, 72 + doors)
    hall(kit, w, d, socle=1.4, wall_h=2.9, rise=2.6, door_count=doors, thick=0.7)
    return kit


def coricancha_works(mats, lod):
    """The House of the Sun going up on the same plan: the enclosure at different courses, the gateway left
    open, the halls laid out a course or two high, heaps of cut blocks and an earth ramp against the back
    wall for hauling the upper courses."""
    kit = Kit(mats, lod, 81)
    hx, hy = cori_enclosure(kit, (1.2, 2.2, 2.6, 1.6))
    # The halls' footings.
    for cx, cy, w, d in ((0.0, hy - 4.2, 12.0, 5.6), (-(hx - 3.8), -1.2, 5.0, 9.0), (hx - 3.8, -1.2, 5.0, 9.0)):
        for sx in (-1, 1):
            kit.box(cx + sx * (w / 2 - 0.35), cy, 0.0, 0.7, d, 0.7, 'ashlar')
            kit.box(cx, cy + sx * (d / 2 - 0.35), 0.0, w, 0.7, 0.55, 'ashlar')
    # The earth ramp against the back wall, its head level with the highest course: heaped earth with sloping
    # shoulders, timbers laid across it and a block on its way up. Earth ramps against the wall are attested by Cobo and
    # by the one left at Sillustani; this one's place, size and timbers are assumed.
    rx, head, foot, crown = 9.4, hy - 1.0, hy - 7.4, 1.15
    rise = 2.35

    def ramp_top(y):
        return rise * max(0.0, min(1.0, (y - foot) / (head - 1.2 - foot)))

    def ramp(x, y):
        # The shoulders lie at the slope loose earth keeps; the foot fans out on the ground.
        wander = 0.35 * noise.noise(Vector((x * 0.6, y * 0.6, 17.0)))
        toe = max(0.0, foot + 1.6 - y) * ((x - rx) / 2.4) ** 2 * 0.5
        return ramp_top(y) + 0.12 - toe - max(0.0, abs(x - rx) - crown + wander) * 1.15

    earth_bank(kit, rx - 3.7, rx + 3.55, foot - 0.3, head, ramp, step=0.42)
    pitch = math.atan2(rise, head - 1.2 - foot)
    for i in range(5 if lod == 0 else 3):
        y = foot + 0.9 + i * (0.75 if lod == 0 else 1.4)
        skew = kit.rng.uniform(-0.12, 0.12)
        log(kit, (rx - 1.1, y - skew, ramp_top(y - skew) + 0.2), (rx + 1.1, y + skew, ramp_top(y + skew) + 0.2), 0.1)
    rough_block(kit, (rx, foot + 2.8, ramp_top(foot + 2.8) + 0.7), (1.1, 1.35, 0.8), 0.06, pitch, 'megalith')
    for side in (-1, 1):
        # Fieldstone at the foot of the shoulders holds the earth.
        for i in range(4 if lod == 0 else 2):
            y = head - 0.7 - i * (1.0 if lod == 0 else 2.2)
            x = rx + side * (crown + ramp_top(y) / 1.25 + 0.05)
            rough_block(kit, (x, y, 0.16), (kit.rng.uniform(0.5, 0.8), kit.rng.uniform(0.5, 0.9), 0.5),
                        kit.rng.uniform(-0.5, 0.5), 0.0, 'ashlar')
    # Cut blocks waiting to be set, and a heap of rubble fill.
    rng = kit.rng
    for x, y in ((-4.0, -3.0), (-2.6, -3.2), (-3.3, -1.8), (3.0, -4.0), (-7.0, 3.0), (6.5, 2.0)):
        kit.box(x, y, 0.0, rng.uniform(0.9, 1.3), rng.uniform(0.7, 1.0), rng.uniform(0.55, 0.8), 'megalith')
    kit.box(-3.2, -2.6, 0.7, 1.1, 0.9, 0.6, 'megalith')
    earth_bank(kit, -2.4, 2.8, 0.4, 5.2,
               lambda x, y: 1.05 - 0.62 * math.hypot((x - 0.2) * 0.85, (y - 2.7) * 1.05), step=0.55)
    for x, y in ((-1.5, 1.6), (1.9, 1.9), (0.6, 4.3), (-0.9, 3.9)):
        rough_block(kit, (x, y, 0.15), (0.6, 0.5, 0.42), rng.uniform(-0.6, 0.6), 0.0, 'ashlar')
    if lod == 0:
        for _ in range(12):
            kit.box(rng.uniform(-hx + 3, hx - 3), rng.uniform(-hy + 3, hy - 4), 0.0, rng.uniform(0.35, 0.7),
                    rng.uniform(0.3, 0.6), rng.uniform(0.2, 0.4), 'ashlar')
    return kit


def stone_yard(mats, lod):
    """The masons' yard: blocks brought from the quarries, dressed and stacked for the House of the Sun, a
    heap of rough stone, the hammerstones' spoil and a ramada for shade."""
    kit = Kit(mats, lod, 91)
    rng = kit.rng
    for x, y, z in ((-2.4, 0.8, 0), (-1.1, 0.8, 0), (-2.4, -0.4, 0), (-1.1, -0.4, 0), (-1.75, 0.2, 0.62)):
        kit.box(x, y, z, 1.2, 1.1, 0.62, 'megalith')
    kit.prism([(1.0, 0.0), (3.4, -0.6), (4.0, 1.6), (1.6, 2.4)], 0.0, 1.1, 'joint', top_key='ashlar')
    kit.box(3.0, -2.2, 0.0, 2.2, 1.4, 0.18, 'earth', top_key='sand')
    for x, y in ((-4.0, -2.6), (-0.6, -2.6), (-4.0, -1.0), (-0.6, -1.0)):
        kit.box(x, y, 0.0, 0.16, 0.16, 2.3, 'joint')
    kit.box(-2.3, -1.8, 2.3, 3.9, 2.1, 0.2, 'thatch')
    if lod == 0:
        for _ in range(8):
            kit.box(rng.uniform(0.0, 4.0), rng.uniform(-3.0, 2.8), 0.0, rng.uniform(0.3, 0.6), rng.uniform(0.3, 0.5),
                    rng.uniform(0.2, 0.4), 'ashlar')
    return kit


def cord(kit, p0, p1, z=0.8):
    """A taut cord between two stakes, as a thin plan quad."""
    dx, dy = p1[0] - p0[0], p1[1] - p0[1]
    length = math.hypot(dx, dy)
    nx, ny = -dy / length * 0.03, dx / length * 0.03
    quad = [(p0[0] + nx, p0[1] + ny), (p1[0] + nx, p1[1] + ny), (p1[0] - nx, p1[1] - ny), (p0[0] - nx, p0[1] - ny)]
    kit.prism(quad, z, z + 0.03, 'adobe')


def coricancha_plan(mats, lod):
    """The old shrine taken down: the new plan staked and corded over its ground, the rubble of the Killke
    walls heaped inside, dressed blocks set aside and the old enclosure left as a low scar with gaps."""
    kit = Kit(mats, lod, 82)
    hx, hy = CORI_W / 2, CORI_D / 2
    ring = cori_ring()
    for x, y in ring + [(CORI_APSE_R, hy), (-CORI_APSE_R, hy)]:
        kit.box(x, y, 0.0, 0.1, 0.1, 0.95, 'adobe')
    for i in range(4):
        cord(kit, ring[i], ring[(i + 1) % 4])
    apse = apse_points(8 if lod == 0 else 5)
    for p0, p1 in zip(apse, apse[1:]):
        cord(kit, p0, p1)
    # The old Inticancha's enclosure, taken down to its footing: two runs per side with a gap.
    old = [(-10.0, -9.0), (10.0, -9.0), (10.0, 9.0), (-10.0, 9.0)]
    for i in range(4):
        p0, p1 = old[i], old[(i + 1) % 4]
        for a, b in ((0.0, 0.38), (0.62, 1.0)):
            q0 = (p0[0] + (p1[0] - p0[0]) * a, p0[1] + (p1[1] - p0[1]) * a)
            q1 = (p0[0] + (p1[0] - p0[0]) * b, p0[1] + (p1[1] - p0[1]) * b)
            run = math.dist(q0, q1)
            kit.slab(q0, q1, 0.7, [(0.0, 0.0), (run, 0.0), (run, 0.35), (0.0, 0.35)], 'joint')
    # Rubble: heaps of fieldstone and earth where the shrine stood, a few dressed blocks kept aside.
    rng = kit.rng
    for x, y, r in ((-3.0, 1.0, 1.6), (2.2, -1.6, 1.3), (0.4, 3.2, 1.1)):
        kit.prism([(x - r, y - r * 0.7), (x + r, y - r * 0.6), (x + r * 0.8, y + r * 0.7), (x - r * 0.9, y + r * 0.5)],
                  0.0, 0.45, 'earth')
        if lod == 0:
            for _ in range(5):
                kit.box(x + rng.uniform(-r, r) * 0.7, y + rng.uniform(-r, r) * 0.5, 0.2, rng.uniform(0.3, 0.6),
                        rng.uniform(0.25, 0.45), rng.uniform(0.2, 0.35), 'megalith')
    for x, y in ((5.2, 2.4), (6.0, 2.0), (5.6, 1.2), (6.4, 1.0)):
        kit.box(x, y, 0.0, 1.0, 0.7, 0.5, 'megalith')
    return kit


def stub_wall(kit, p0, p1, top, thick=0.7, door=0.0):
    """One wall standing a course or two high, with its coursed face and an optional doorway."""
    length = math.dist(p0, p1)
    dx, dy = (p1[0] - p0[0]) / length, (p1[1] - p0[1]) / length
    nx, ny = dy, -dx
    q0 = (p0[0] - nx * thick / 2, p0[1] - ny * thick / 2)
    q1 = (p1[0] - nx * thick / 2, p1[1] - ny * thick / 2)
    doors = [(length / 2, door, door * 0.8, min(top, 1.9))] if door else []
    kit.slab(q0, q1, thick, door_outline(length, top, doors), 'joint')
    gaps = [trapezoid_gap(uc, b, t, h) for uc, b, t, h in doors]
    kit.coursed_face(p0, p1, 0.0, top, 'ashlar', course=0.5, width=(1.2, 1.9), bulge=0.03, gaps=gaps)


def coricancha_halls(mats, lod):
    """The enclosure at its full height and the halls' walls rising inside it: the back hall's doorway on
    the court, the side halls' inner walls, the sanctuary dais under the apse and the scaffolding."""
    kit = Kit(mats, lod, 83)
    hx, hy = cori_enclosure(kit, (CORI_WALL, CORI_WALL, CORI_WALL, CORI_WALL))
    stub_wall(kit, (-6.0, hy - 7.0), (6.0, hy - 7.0), 2.2, door=1.2)
    for side in (-1, 1):
        x = side * (hx - 3.8) - side * 2.5
        stub_wall(kit, (x, -5.7), (x, 3.3), 1.5)
        stub_wall(kit, (x, -5.7), (x + side * 1.2, -5.7), 1.1)
        stub_wall(kit, (x, 3.3), (x + side * 1.2, 3.3), 1.1)
    kit.box(0.0, hy + 1.4, 0.0, 6.0, 2.4, 0.45, 'megalith')
    if lod == 0:
        for x, y in ((-6.0, 4.0), (6.0, 4.0), (-6.0, 8.0), (6.0, 8.0), (-2.0, 6.5), (2.0, 6.5)):
            kit.box(x, y, 0.0, 0.12, 0.12, 3.1, 'adobe')
            kit.box(x, y, 3.1, 1.2, 0.1, 0.1, 'adobe')
    return kit


# ------------------------------------------------------------------ La Guerra Civil (`m6b_guerra_civil`)
# The army's qollqas on the Quito road (Act I) and the camp at Quiuipay where the victors held Huáscar, half a
# league from Cusco (Act IV; Sarmiento, ch. LXV). Storehouses in rows on a levelled terrace are documented
# along the Inca roads (LeVine, *Inka Storage Systems*); the camp's plan is inferred.

QOLLQA_W, QOLLQA_D = 4.2, 3.6
QOLLQA_STEP = 5.6
TERRACE = (23.6, 5.6, 0.5)


def qollqa_terrace(kit):
    """The levelled terrace the row stands on: an earth fill faced with fieldstone at the front."""
    w, d, h = TERRACE
    kit.box(0.0, 0.0, 0.0, w, d, h, 'joint', top_key='earth')
    kit.coursed_face((-w / 2, -d / 2), (w / 2, -d / 2), 0.0, h, 'ashlar', course=0.25, width=(0.5, 0.9),
                     bulge=0.03)
    return h


def low_walls(kit, cx, cy, w, d, top, thick=0.5, door=True):
    """A building's walls standing only `top` high: the works phase, a course or a few above the footing."""
    hx, hy = w / 2, d / 2
    c = [(cx - hx, cy - hy), (cx + hx, cy - hy), (cx + hx, cy + hy), (cx - hx, cy + hy)]
    for i in range(4):
        p0, p1 = c[i], c[(i + 1) % 4]
        length = math.dist(p0, p1)
        dx, dy = (p1[0] - p0[0]) / length, (p1[1] - p0[1]) / length
        nx, ny = dy, -dx
        q0 = (p0[0] - nx * thick / 2, p0[1] - ny * thick / 2)
        q1 = (p1[0] - nx * thick / 2, p1[1] - ny * thick / 2)
        doors = [(length / 2, 1.0, 0.8, min(top, 1.9))] if (i == 0 and door) else []
        kit.slab(q0, q1, thick, door_outline(length, top, doors), 'joint')
        if kit.lod == 0:
            kit.coursed_face(p0, p1, 0.0, top, 'ashlar', course=0.36, width=(0.5, 0.95), bulge=0.04,
                             gaps=[trapezoid_gap(uc, b, t, h) for uc, b, t, h in doors])


def ichu_bundles(kit, x, y, z=0.0, count=3):
    """Sheaves of ichu grass for the roofs, stacked."""
    for k in range(count):
        kit.box(x + (k % 2) * 0.15, y + k * 0.55, z + (k // 2) * 0.4, 1.6, 0.5, 0.42, 'thatch')


def fieldstone_heap(kit, x, y, w=2.2, d=1.6, h=0.8):
    kit.prism([(x - w / 2, y - d / 2), (x + w / 2, y - d / 2 + 0.2), (x + w / 2 - 0.2, y + d / 2),
               (x - w / 2 + 0.3, y + d / 2 - 0.1)], 0.0, h, 'joint', top_key='ashlar')


def qollqa_row(mats, lod):
    """Four storehouses in a row on their terrace: single rooms of stone and adobe under ichu gables, a
    small high doorway each. Assumed: the count, the sizes, the shared terrace."""
    kit = Kit(mats, lod, 101)
    z = qollqa_terrace(kit)
    for k in range(4):
        house = Kit(mats, lod, 102 + k)
        hall(house, QOLLQA_W, QOLLQA_D, socle=1.0, wall_h=2.3, rise=1.7, door_count=1, thick=0.5)
        ak.merge_kit(kit, house, ((k - 1.5) * QOLLQA_STEP, 0.2, z))
    return kit


def qollqa_works(mats, lod):
    """The same row going up: the terrace laid, two storehouses at the first courses, the other two marked
    out by their footings, ichu sheaves and fieldstone heaps waiting, and a ramada for the crew."""
    kit = Kit(mats, lod, 111)
    z = qollqa_terrace(kit)
    for k, top in enumerate((1.3, 0.9, 0.35, 0.35)):
        cx = (k - 1.5) * QOLLQA_STEP
        house = Kit(mats, lod, 112 + k)
        low_walls(house, 0.0, 0.0, QOLLQA_W, QOLLQA_D, top, door=top > 0.5)
        ak.merge_kit(kit, house, (cx, 0.2, z))
    ichu_bundles(kit, -7.5, -4.6, 0.0)
    ichu_bundles(kit, -5.4, -4.6, 0.0, 2)
    fieldstone_heap(kit, 4.6, -4.5)
    fieldstone_heap(kit, 8.0, -4.2, 1.6, 1.3, 0.6)
    for x, y in ((0.0, -5.6), (2.6, -5.6), (0.0, -3.9), (2.6, -3.9)):
        kit.box(x - 1.2, y, 0.0, 0.14, 0.14, 2.2, 'joint')
    kit.box(0.1, -4.75, 2.2, 3.2, 2.2, 0.18, 'thatch')
    return kit


QUIUIPAY_W, QUIUIPAY_D = 26.0, 20.0
QUIUIPAY_WALL, QUIUIPAY_THICK = 2.4, 0.85
QUIUIPAY_GATE = 2.6


def camp_enclosure(kit, heights):
    """The camp's walled kancha of fieldstone: `heights` are the front, right, back and left wall tops (the
    works leave them at different courses); the front keeps one gateway."""
    hx, hy = QUIUIPAY_W / 2, QUIUIPAY_D / 2
    c = [(-hx, -hy), (hx, -hy), (hx, hy), (-hx, hy)]
    for i in range(4):
        top = heights[i]
        if top <= 0:
            continue
        p0, p1 = c[i], c[(i + 1) % 4]
        length = math.dist(p0, p1)
        dx, dy = (p1[0] - p0[0]) / length, (p1[1] - p0[1]) / length
        nx, ny = dy, -dx
        q0 = (p0[0] - nx * QUIUIPAY_THICK / 2, p0[1] - ny * QUIUIPAY_THICK / 2)
        q1 = (p1[0] - nx * QUIUIPAY_THICK / 2, p1[1] - ny * QUIUIPAY_THICK / 2)
        doors = [(length / 2, QUIUIPAY_GATE, QUIUIPAY_GATE * 0.8, top + 1.0)] if i == 0 else []
        if doors:
            # The gateway is an open passage through the wall: split the run either side of it.
            half = QUIUIPAY_GATE / 2
            spans = [(0.0, length / 2 - half), (length / 2 + half, length)]
        else:
            spans = [(0.0, length)]
        for s0, s1 in spans:
            a = (q0[0] + dx * s0, q0[1] + dy * s0)
            b = (q0[0] + dx * s1, q0[1] + dy * s1)
            kit.slab(a, b, QUIUIPAY_THICK, [(0, 0), (s1 - s0, 0), (s1 - s0, top), (0, top)], 'joint')
            pa = (p0[0] + dx * s0, p0[1] + dy * s0)
            pb = (p0[0] + dx * s1, p0[1] + dy * s1)
            kit.coursed_face(pa, pb, 0.0, top, 'ashlar', course=0.48, width=(0.8, 1.4), bulge=0.05,
                             batter=0.02)
            kit.box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, top,
                    abs(b[0] - a[0]) + (QUIUIPAY_THICK if i % 2 else 0.06),
                    abs(b[1] - a[1]) + (0.06 if i % 2 else QUIUIPAY_THICK - 0.1), 0.14, 'ashlar')
    return hx, hy


def quiuipay(mats, lod):
    """The victors' camp at Quiuipay: a walled kancha with one gateway, the guard's hall across the court and
    a house on the side where the prisoner was kept. Assumed: the whole plan; Sarmiento only says they
    camped there with Huáscar."""
    kit = Kit(mats, lod, 121)
    # The court is the ground itself, trodden (`TroddenGround.ts`): a floor here showed as a slab with sawn edges.
    hx, hy = camp_enclosure(kit, (QUIUIPAY_WALL,) * 4)
    ak.merge_kit(kit, turned(hall_kit(mats, lod, 14.0, 5.6, 3), 0.0, (0.0, hy - 3.9, 0.0)))
    ak.merge_kit(kit, turned(hall_kit(mats, lod, 8.0, 5.0, 1), -math.pi / 2, (hx - 3.6, -1.8, 0.0)))
    return kit


def quiuipay_works(mats, lod):
    """The camp going up: the enclosure at different courses with its gateway open, the halls marked by
    their first courses, fieldstone heaps and ichu sheaves in the court."""
    kit = Kit(mats, lod, 131)
    hx, hy = camp_enclosure(kit, (1.2, 1.8, 2.0, 0.7))
    low_walls(kit, 0.0, hy - 3.9, 14.0, 5.6, 0.7, thick=0.7)
    low_walls(kit, hx - 3.6, -1.8, 5.0, 8.0, 0.4, thick=0.65, door=False)
    fieldstone_heap(kit, -6.0, -3.0, 2.6, 2.0, 0.9)
    fieldstone_heap(kit, -2.0, -5.5, 2.0, 1.6, 0.7)
    ichu_bundles(kit, -9.0, 1.0, 0.0)
    ichu_bundles(kit, 3.0, -5.5, 0.0, 2)
    if lod == 0:
        rng = kit.rng
        for _ in range(10):
            kit.box(rng.uniform(-hx + 3, hx - 6), rng.uniform(-hy + 3, hy - 7), 0.0, rng.uniform(0.35, 0.7),
                    rng.uniform(0.3, 0.6), rng.uniform(0.2, 0.4), 'ashlar')
    return kit


# The siege works of 1536 (Act III of `m_cusco_1536`): Manco's besiegers dug pits and flooded the fields against
# the horses and closed the approaches with barricades (Hemming, *The Conquest of the Incas*, ch. 10). The crónicas
# describe the practice, not a plan: a stretch of dry fieldstone pirca with its pits in front is inferred.

PIRCA_L, PIRCA_THICK, PIRCA_H = 12.0, 1.0, 1.5
PIRCA_PITS = (-4.0, 0.0, 4.0)
PIT_W, PIT_D, PIT_Y = 2.4, 1.6, -2.7


def pirca_run(kit, x0, x1, top):
    """A stretch of the dry fieldstone barricade from x0 to x1, `top` high: rough courses on its front (-Y,
    facing the city) and a ragged capping of loose stones."""
    if top <= 0:
        return
    kit.slab((x0, 0.0), (x1, 0.0), PIRCA_THICK, [(0, 0), (x1 - x0, 0), (x1 - x0, top), (0, top)], 'joint')
    if kit.lod == 0:
        kit.coursed_face((x0, -PIRCA_THICK / 2), (x1, -PIRCA_THICK / 2), 0.0, top, 'ashlar', course=0.32,
                         width=(0.35, 0.8), bulge=0.06, batter=0.03)
        rng = kit.rng
        x = x0 + 0.2
        while x < x1 - 0.4:
            w = rng.uniform(0.35, 0.7)
            kit.box(x + w / 2, rng.uniform(-0.2, 0.2), top, w, rng.uniform(0.4, 0.75), rng.uniform(0.12, 0.26),
                    'ashlar')
            x += w + rng.uniform(0.05, 0.25)


def ring(cx, cy, hx, hy, z):
    return [(cx - hx, cy - hy, z), (cx + hx, cy - hy, z), (cx + hx, cy + hy, z), (cx - hx, cy + hy, z)]


def pit(kit, x, y, dug=True):
    """A pit against the horses: a dark hollow inside a berm of its own spoil, sloped outside and in. Undug,
    only a low cord-marked bank of earth round the ground still to dig."""
    hx, hy = PIT_W / 2, PIT_D / 2
    ridge_h = 0.45 if dug else 0.16
    berm = 0.55 if dug else 0.3
    floor_z = 0.16 if dug else 0.12
    outer = ring(x, y, hx + berm, hy + berm, 0.0)
    ridge = ring(x, y, hx + berm * 0.45, hy + berm * 0.45, ridge_h)
    inner = ring(x, y, hx, hy, floor_z)
    for i in range(4):
        j = (i + 1) % 4
        kit.face((outer[i], outer[j], ridge[j], ridge[i]), 'earth')
        kit.face((ridge[i], ridge[j], inner[j], inner[i]), 'earth')
    # The hollow: dark where dug, the bare ground marked out where not.
    kit.face(inner, 'joint' if dug else 'earth')


def pirca(mats, lod):
    """The barricade standing: 12 m of dry fieldstone 1.5 m high, three pits dug in front of it. Assumed: the
    length, height and spacing; the crónicas give the practice, not the plan."""
    kit = Kit(mats, lod, 141)
    pirca_run(kit, -PIRCA_L / 2, PIRCA_L / 2, PIRCA_H)
    for x in PIRCA_PITS:
        pit(kit, x, PIT_Y)
    # The spoil of the pits thrown behind the wall.
    for x in (-3.0, 2.5):
        kit.prism([(x - 1.4, 1.0), (x + 1.4, 1.0), (x + 1.0, 2.0), (x - 1.0, 2.0)], 0.0, 0.4, 'earth')
    return kit


def pirca_works(mats, lod):
    """The barricade going up: the run at different courses with a gap still open, one pit dug and two marked
    out, fieldstone heaps and spoil waiting."""
    kit = Kit(mats, lod, 151)
    pirca_run(kit, -PIRCA_L / 2, -2.4, 0.9)
    pirca_run(kit, -2.4, 0.6, 0.45)
    pirca_run(kit, 2.4, PIRCA_L / 2, 0.6)
    pit(kit, PIRCA_PITS[0], PIT_Y)
    pit(kit, PIRCA_PITS[1], PIT_Y, dug=False)
    pit(kit, PIRCA_PITS[2], PIT_Y, dug=False)
    fieldstone_heap(kit, 1.4, 1.6, 2.2, 1.5, 0.75)
    fieldstone_heap(kit, 4.6, 1.8, 1.8, 1.3, 0.6)
    fieldstone_heap(kit, -4.2, 1.7, 1.6, 1.2, 0.55)
    kit.prism([(-1.6, -4.2), (0.8, -4.2), (0.5, -3.6), (-1.3, -3.6)], 0.0, 0.35, 'earth')
    if lod == 0:
        rng = kit.rng
        for _ in range(8):
            kit.box(rng.uniform(-5.5, 5.5), rng.uniform(0.9, 2.6), 0.0, rng.uniform(0.3, 0.6),
                    rng.uniform(0.3, 0.5), rng.uniform(0.18, 0.32), 'ashlar')
    return kit


# The neo-Inca works of 1572 (`m_vilcabamba`): the galgas of Huayna Pucará and the court's cargo for the flight.
# The defenders of Huayna Pucará had boulders ready on the ridge to roll down on the column (Hemming, *The
# Conquest of the Incas*; Bauer et al. 2016); the court left Vilcabamba with what it could carry
# (Murúa; Arbieto's report). The parapet, the heaps and the ramada are inferred.

GALGA_L = 12.0


def boulder(kit, x, y, r, h=None, z=0.0):
    """A rounded boulder: an irregular octagon swelling from its foot to the shoulder, capped by a smaller one."""
    rng = kit.rng
    h = h or r * 1.5
    sides = 7 if kit.lod == 0 else 5
    turn = rng.uniform(0.0, math.pi)

    def outline(scale):
        return [(x + math.cos(turn + 2 * math.pi * i / sides) * scale * rng.uniform(0.85, 1.1),
                 y + math.sin(turn + 2 * math.pi * i / sides) * scale * rng.uniform(0.85, 1.1))
                for i in range(sides)]

    kit.prism(outline(r), z, z + h * 0.62, 'megalith')
    kit.prism(outline(r * 0.7), z + h * 0.62, z + h, 'megalith')


def galga_heap(kit, x, y, count, r=0.45):
    """Boulders piled behind the parapet, held back by a stake and a cross-log until they are levered over."""
    rng = kit.rng
    for k in range(count):
        boulder(kit, x + rng.uniform(-0.9, 0.9), y + rng.uniform(-0.4, 0.5), r * rng.uniform(0.8, 1.2))
    if count >= 3:
        kit.box(x, y - 0.7, 0.0, 0.14, 0.14, 1.3, 'joint')
        kit.box(x, y - 0.7, 1.05, 2.0, 0.16, 0.16, 'joint')


def galgas(mats, lod):
    """The ridge parapet of Huayna Pucará, readied: 12 m of dry fieldstone, boulders heaped behind it at four
    places with stakes holding them, more set on the coping. Assumed: the length, height and heaps."""
    kit = Kit(mats, lod, 161)
    pirca_run(kit, -GALGA_L / 2, GALGA_L / 2, 1.1)
    for x in (-4.5, -1.5, 1.5, 4.5):
        galga_heap(kit, x, 1.6, 4 if lod == 0 else 3)
    if lod == 0:
        for x in (-3.0, 0.2, 3.4):
            boulder(kit, x, 0.0, 0.3, 0.4, z=1.1)
    # The lever poles laid ready by the heaps.
    for x in (-3.0, 3.0):
        kit.box(x, 2.8, 0.0, 2.6, 0.14, 0.14, 'joint')
    return kit


def galgas_works(mats, lod):
    """The parapet going up: low courses with a gap, the first boulders rolled up and fieldstone heaps waiting."""
    kit = Kit(mats, lod, 171)
    pirca_run(kit, -GALGA_L / 2, -1.5, 0.6)
    pirca_run(kit, 1.5, GALGA_L / 2, 0.35)
    galga_heap(kit, -4.0, 1.6, 2)
    boulder(kit, 3.5, 1.8, 0.5)
    fieldstone_heap(kit, 0.4, 2.0, 2.2, 1.5, 0.7)
    fieldstone_heap(kit, 4.8, 2.6, 1.6, 1.2, 0.55)
    if lod == 0:
        rng = kit.rng
        for _ in range(6):
            kit.box(rng.uniform(-5.5, 5.5), rng.uniform(1.0, 3.0), 0.0, rng.uniform(0.3, 0.6),
                    rng.uniform(0.3, 0.5), rng.uniform(0.18, 0.32), 'ashlar')
    return kit


FARDO_W, FARDO_D = 6.0, 4.0


def ramada(kit, w, d, h=2.3):
    """A thatched shelter on four posts, open on every side."""
    for x in (-w / 2 + 0.2, w / 2 - 0.2):
        for y in (-d / 2 + 0.2, d / 2 - 0.2):
            kit.box(x, y, 0.0, 0.16, 0.16, h, 'joint')
    kit.box(0.0, 0.0, h, w + 0.6, d + 0.6, 0.2, 'thatch')


def bundle(kit, x, y, z=0.0, w=0.9, d=0.6, h=0.55):
    """A cloth bundle tied for carrying: a soft block, its cord a dark band."""
    kit.box(x, y, z, w, d, h, 'adobe', top_key='sand')
    if kit.lod == 0:
        kit.box(x, y, z + h * 0.45, w + 0.02, 0.08, 0.08, 'joint')


def jar(kit, x, y, r=0.32, h=0.8):
    """An aríbalo: a narrow foot, a full body and a short neck."""
    sides = 7 if kit.lod == 0 else 5
    ring_at = lambda s: [(x + math.cos(2 * math.pi * i / sides) * s, y + math.sin(2 * math.pi * i / sides) * s)
                         for i in range(sides)]
    kit.prism(ring_at(r * 0.6), 0.0, h * 0.25, 'earth')
    kit.prism(ring_at(r), h * 0.25, h * 0.8, 'earth')
    kit.prism(ring_at(r * 0.4), h * 0.8, h, 'earth')


def fardos(mats, lod):
    """The court's cargo, ready: a ramada stacked with bundles, jars and rolled cloth, more loads lined up in
    front for the porters. Assumed: the whole arrangement."""
    kit = Kit(mats, lod, 181)
    ramada(kit, FARDO_W, FARDO_D)
    for i, x in enumerate((-2.0, -1.0, 0.0, 1.0, 2.0)):
        bundle(kit, x, 0.9, 0.0)
        bundle(kit, x + 0.1, 0.9, 0.55, 0.8, 0.55, 0.5)
        if i % 2 == 0:
            bundle(kit, x, -0.2, 0.0, 0.8, 0.6, 0.5)
    for x in (-2.4, -1.7, 2.3):
        jar(kit, x, -1.0)
    # The loads lined up in front of the shelter, each with its carrying frame.
    for x in (-2.2, -0.8, 0.6, 2.0):
        bundle(kit, x, -2.9, 0.0, 0.8, 0.55, 0.6)
        if lod == 0:
            kit.box(x, -3.2, 0.0, 0.7, 0.1, 0.9, 'joint')
    ichu_bundles(kit, 3.6, -1.0, 0.0, 2)
    return kit


# Cusco en llamas on its own map (`src/model/defs/cusco1536Works.ts`): the blocks of the city and what the fire
# leaves of them, the great walls of Sacsayhuamán without their towers, the towers, the refuge on the plaza and
# the terraces of Ollantaytambo.

KANCHA_W, KANCHA_D = 21.0, 17.0
KANCHA_WALL_H = 2.7


def kancha_block(mats, lod, burnt):
    """A city block: a walled kancha whose houses back onto the enclosure round a patio, one gateway on the
    street. Documented: the plan (Cusco, Ollantaytambo). Assumed: the sizes, compressed for the game. `burnt`:
    the same walls after the fire of May 1536, with no roofs and charred beams fallen across the rooms."""
    kit = Kit(mats, lod, 171 + (6 if burnt else 0))
    hx, hy = KANCHA_W / 2, KANCHA_D / 2
    c = [(-hx, -hy), (hx, -hy), (hx, hy), (-hx, hy)]
    gate = 2.2
    for i in range(4):
        p0, p1 = c[i], c[(i + 1) % 4]
        length = math.dist(p0, p1)
        dx, dy = (p1[0] - p0[0]) / length, (p1[1] - p0[1]) / length
        nx, ny = dy, -dx
        spans = [(0.0, length / 2 - gate / 2), (length / 2 + gate / 2, length)] if i == 0 else [(0.0, length)]
        for s0, s1 in spans:
            top = KANCHA_WALL_H - (kit.rng.uniform(0.0, 0.5) if burnt else 0.0)
            a = (p0[0] + dx * s0, p0[1] + dy * s0)
            b = (p0[0] + dx * s1, p0[1] + dy * s1)
            ia = (a[0] - nx * 0.4, a[1] - ny * 0.4)
            ib = (b[0] - nx * 0.4, b[1] - ny * 0.4)
            kit.slab(ia, ib, 0.8, [(0, 0), (s1 - s0, 0), (s1 - s0, top), (0, top)], 'joint')
            kit.coursed_face(a, b, 0.0, min(top, 1.7), 'ashlar', course=0.56, width=(0.8, 1.5), bulge=0.05,
                             batter=0.015)
            # Adobe over the cut stone, blackened where the thatch burnt against it.
            kit.slab((ia[0] + nx * 0.02, ia[1] + ny * 0.02), (ib[0] + nx * 0.02, ib[1] + ny * 0.02), 0.78,
                     [(0, 1.7), (s1 - s0, 1.7), (s1 - s0, top + 0.02), (0, top + 0.02)], 'char' if burnt else 'adobe')
    kit.box(0.0, -0.4, 0.0, KANCHA_W - 1.6, KANCHA_D - 1.6, 0.08, 'earth')
    # Houses: (centre, size, turned), the long side against the enclosure.
    houses = [((0.0, hy - 2.5), (15.0, 4.4), 0.0), ((-hx + 2.4, -1.2), (9.4, 4.2), math.pi / 2),
              ((hx - 2.4, -1.2), (9.4, 4.2), -math.pi / 2)]
    for (cx, cy), (w, d), yaw in houses:
        part = Kit(mats, lod, kit.rng.randrange(1000))
        x, y = w / 2, d / 2
        front = [(0, 0), (w / 2 - 0.55, 0), (w / 2 - 0.42, 1.9), (w / 2 + 0.42, 1.9), (w / 2 + 0.55, 0), (w, 0),
                 (w, 2.6), (0, 2.6)]
        wall = 'char' if burnt else 'adobe'
        part.slab((-x, -y + 0.25), (x, -y + 0.25), 0.5, front, 'adobe')
        for sx in (-1, 1):
            part.box(sx * (x - 0.25), 0.0, 0.0, 0.5, d, 2.6, 'adobe')
            if not burnt or kit.rng.random() < 0.6:
                part.prism([(sx * (x - 0.25) - 0.25, -y + 0.1), (sx * (x - 0.25) + 0.25, -y + 0.1),
                            (sx * (x - 0.25) + 0.25, y - 0.1), (sx * (x - 0.25) - 0.25, y - 0.1)], 2.6, 2.75, wall)

                def gable(sx=sx):
                    gx = sx * (x - 0.25)
                    top = 2.0 if not burnt else 1.5
                    f0 = [part.bm.verts.new((gx - 0.2, v, z)) for v, z in ((-y + 0.2, 2.6), (y - 0.2, 2.6), (0.0, 2.6 + top))]
                    f1 = [part.bm.verts.new((gx + 0.2, v, z)) for v, z in ((-y + 0.2, 2.6), (y - 0.2, 2.6), (0.0, 2.6 + top))]
                    faces = [f0, list(reversed(f1))] + [(f0[i], f0[(i + 1) % 3], f1[(i + 1) % 3], f1[i]) for i in range(3)]
                    for f in faces:
                        part.bm.faces.new(f).material_index = part.mat(wall)
                part.shell(gable)
        if burnt:
            part.box(0.0, 0.0, 0.05, w - 1.0, d - 1.0, 0.16, 'char')
            for _ in range(5 if lod == 0 else 2):
                bx, a = part.rng.uniform(-x + 1.4, x - 1.4), part.rng.uniform(-0.5, 0.5)
                q0 = (bx - a * 1.2, -y + 0.4, part.rng.uniform(0.3, 2.4))
                q1 = (bx + a * 1.2, y - 0.4, part.rng.uniform(0.3, 0.9))
                log(part, q0, q1, 0.13, 'char')
        else:
            part.gable_roof(w, d, 2.6, 2.3, overhang=0.45, end_overhang=0.25, thick=0.3)
        ak.merge_kit(kit, turned(part, yaw, (cx, cy, 0.0)))
    return kit


def ruined_hall(kit, w, d, door_count):
    """A hall of cut stone after a fire: its stone socle and gables standing, the thatch gone, beams across it."""
    hx, hy = w / 2, d / 2
    doors = [w / (door_count + 1) * (i + 1) for i in range(door_count)]
    c = [(-hx, -hy), (hx, -hy), (hx, hy), (-hx, hy)]
    for i in range(4):
        p0, p1 = c[i], c[(i + 1) % 4]
        length = math.dist(p0, p1)
        dx, dy = (p1[0] - p0[0]) / length, (p1[1] - p0[1]) / length
        nx, ny = dy, -dx
        marks = [(u, 1.05, 0.8, 1.7) for u in doors] if i == 0 else []
        q0, q1 = (p0[0] - nx * 0.37, p0[1] - ny * 0.37), (p1[0] - nx * 0.37, p1[1] - ny * 0.37)
        kit.slab(q0, q1, 0.74, door_outline(length, 1.7, marks), 'joint')
        kit.coursed_face(p0, p1, 0.0, 1.7, 'ashlar', course=0.46, width=(0.7, 1.3), bulge=0.045,
                         gaps=[trapezoid_gap(*m) for m in marks])
        # What is left of the adobe: stretches of uneven height, black on top.
        u = 0.0
        while u < length - 0.5:
            step = min(length - u, kit.rng.uniform(1.6, 3.2))
            top = kit.rng.uniform(1.8, 3.0)
            if not any(u < m[0] < u + step for m in marks):
                a = (q0[0] + dx * u, q0[1] + dy * u)
                b = (q0[0] + dx * (u + step), q0[1] + dy * (u + step))
                kit.slab(a, b, 0.66, [(0, 1.7), (step, 1.7), (step, top - 0.25), (step * 0.6, top), (0, top - 0.1)], 'char')
            u += step
    kit.box(0.0, 0.0, 0.0, w - 1.5, d - 1.5, 0.2, 'char')
    for _ in range(9 if kit.lod == 0 else 4):
        x, a = kit.rng.uniform(-hx + 1.5, hx - 1.5), kit.rng.uniform(-1.2, 1.2)
        log(kit, (x - a, -hy + 0.6, kit.rng.uniform(0.3, 2.6)), (x + a, hy - 0.6, kit.rng.uniform(0.3, 1.0)), 0.17, 'char')


def kallanka_burnt(mats, lod):
    """The great hall after the fire of 1536."""
    kit = Kit(mats, lod, 183)
    ruined_hall(kit, 20.0, 7.0, 4)
    return kit


def suntur_huasi(mats, lod):
    """The round hall on the plaza where the Spaniards held out. Documented: a tall round building with a conical
    roof beside the plaza (Garcilaso). Assumed: every measure."""
    kit = Kit(mats, lod, 191)
    sides = 20 if lod == 0 else 10
    r, h = 4.6, 4.4

    def circle(radius):
        return [(radius * math.cos(2 * math.pi * (i + 0.5) / sides), radius * math.sin(2 * math.pi * (i + 0.5) / sides))
                for i in range(sides)]
    kit.prism(circle(r - 0.05), 0.0, h, 'joint', top_key='earth')
    ring_ = circle(r)
    door = min(range(sides), key=lambda i: ring_[i][1] + ring_[(i + 1) % sides][1])
    for i in range(sides):
        kit.coursed_face(ring_[i], ring_[(i + 1) % sides], 2.1 if i == door else 0.0, h, 'ashlar', course=0.46,
                         width=(0.7, 1.5), bulge=0.05)
    kit.box(0.0, -r + 0.12, 0.0, 1.2, 0.5, 2.1, 'char')
    # Three rings of thatch, each lapping the one below.
    for z0, z1, r0, r1 in ((h - 0.5, h + 2.0, r + 0.9, r * 0.66), (h + 1.7, h + 4.0, r * 0.76, r * 0.34),
                           (h + 3.7, h + 5.9, r * 0.44, 0.12)):
        def cone(z0=z0, z1=z1, r0=r0, r1=r1):
            lo = [kit.bm.verts.new((x, y, z0 + (0 if lod else kit.rng.uniform(-0.1, 0.1)))) for x, y in circle(r0)]
            hi = [kit.bm.verts.new((x, y, z1)) for x, y in circle(r1)]
            for i in range(sides):
                kit.bm.faces.new((lo[i], lo[(i + 1) % sides], hi[(i + 1) % sides], hi[i])).material_index = kit.mat('thatch')
            kit.bm.faces.new(hi).material_index = kit.mat('thatch')
            kit.bm.faces.new(list(reversed(lo))).material_index = kit.mat('thatch')
        kit.shell(cone)
    return kit


def sacsay_tower(mats, lod, shape):
    """A tower of the summit on its own: Muyuq Marka (round, three rings) or Paucar and Sallaq Marka (square)."""
    kit = Kit(mats, lod, 201 if shape == 'round' else 207)
    if shape == 'round':
        sides = 20 if lod == 0 else 10
        z = 0.0
        for r, h in ((5.4, 2.6), (4.2, 2.6), (3.0, 3.2)):
            ring_ = [(r * math.cos(2 * math.pi * i / sides), r * math.sin(2 * math.pi * i / sides)) for i in range(sides)]
            kit.prism(ring_, z, z + h, 'joint', top_key='earth')
            for i in range(sides):
                kit.coursed_face(ring_[i], ring_[(i + 1) % sides], z, z + h, 'ashlar', course=0.5, width=(0.9, 1.7), bulge=0.05)
            z += h
        return kit
    z = 0.0
    for w, d, h in ((9.0, 8.0, 3.2), (6.6, 5.8, 3.4)):
        kit.box(0.0, 0.0, z, w - 0.08, d - 0.08, h, 'joint', top_key='earth')
        c = [(-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)]
        for j in range(4):
            door = (w / 2, 1.0, 0.75, 1.9)
            kit.coursed_face(c[j], c[(j + 1) % 4], z, z + h, 'ashlar', course=0.5, width=(0.9, 1.7),
                             gaps=[trapezoid_gap(*door)] if j == 0 else [])
        z += h
    return kit


BARRICADE_L = 8.0


def barricade(mats, lod):
    """A street closed in a hurry: beams and fieldstone, breast high. Documented: barricades across the streets of
    Cusco. Assumed: what they were made of."""
    kit = Kit(mats, lod, 211)
    half = BARRICADE_L / 2
    for x in (-3.0, -1.0, 1.0, 3.0):
        h = kit.rng.uniform(1.05, 1.5)
        fieldstone_heap(kit, x + kit.rng.uniform(-0.2, 0.2), kit.rng.uniform(-0.1, 0.1), 2.5, 1.7, h)
    if lod == 0:
        for _ in range(34):
            kit.box(kit.rng.uniform(-half + 0.3, half - 0.3), kit.rng.uniform(-0.8, 0.8), kit.rng.uniform(0.0, 0.9),
                    kit.rng.uniform(0.4, 0.8), kit.rng.uniform(0.35, 0.7), kit.rng.uniform(0.25, 0.45), 'ashlar')
    for i in range(6 if lod == 0 else 3):
        x = -half + 0.7 + i * (BARRICADE_L - 1.4) / (5 if lod == 0 else 2)
        log(kit, (x - 0.5, 0.9, 0.0), (x + 0.4, -1.0, kit.rng.uniform(1.7, 2.2)), 0.1, 'adobe')
    log(kit, (-half, -0.3, 1.25), (half, -0.2, 1.4), 0.12, 'adobe')
    return kit


def anden_wall(mats, lod):
    """Fourteen metres of a retaining wall of Ollantaytambo's terraces, its coping and the steps that stick out of
    the face. Documented: battered terraces of fitted fieldstone with flying steps. Assumed: the height."""
    kit = Kit(mats, lod, 221)
    length, height = 14.0, 2.7
    kit.prism([(-length / 2, -0.35), (length / 2, -0.35), (length / 2, 0.75), (-length / 2, 0.75)], -0.8, height, 'joint',
              top_key='earth')
    kit.coursed_face((-length / 2, -0.55), (length / 2, -0.55), -0.6, height, 'ashlar', course=0.5, width=(0.5, 1.25),
                     bulge=0.07, batter=0.06)
    kit.box(0.0, -0.2, height, length, 0.6, 0.14, 'ashlar')
    for i in range(5):
        kit.box(-1.6 + i * 0.7, -0.85, 0.35 + i * 0.5, 0.75, 0.75, 0.16, 'megalith')
    return kit


def monoliths(mats, lod):
    """The wall of the six monoliths on the temple hill of Ollantaytambo, unfinished in 1537, with blocks left on
    the ground beside it."""
    kit = Kit(mats, lod, 231)
    x = -5.6
    for i, w in enumerate((1.9, 1.5, 1.8, 1.4, 1.8, 1.7)):
        h = 4.1 + (0.35, 0.1, 0.4, 0.2, 0.0, -0.15)[i]
        kit.box(x + w / 2, 0.0, 0.0, w, 1.1, h, 'megalith')
        x += w
        if i < 5:
            kit.box(x + 0.09, 0.0, 0.0, 0.18, 0.95, h - 0.2, 'ashlar')
            x += 0.18
    for bx, by, sx, sy, sz in ((-7.6, -2.4, 2.4, 1.3, 1.0), (6.8, -2.0, 1.9, 1.2, 0.9), (3.0, -3.4, 2.1, 1.1, 0.8),
                               (-3.0, 2.6, 2.6, 1.2, 1.1)):
        kit.box(bx, by, 0.0, sx, sy, sz, 'megalith')
    return kit


def sluice(mats, lod):
    """The head of an irrigation canal: two stone jambs, a board between them and the lined channel."""
    kit = Kit(mats, lod, 241)
    for sx in (-1, 1):
        kit.box(sx * 1.25, 0.0, 0.0, 0.7, 1.1, 1.9, 'ashlar')
        kit.box(sx * 1.05, 0.0, 0.0, 0.35, 7.0, 0.55, 'ashlar')
    kit.box(0.0, 0.0, 1.9, 3.3, 0.9, 0.35, 'megalith')
    kit.box(0.0, 0.0, 0.0, 1.8, 0.16, 1.5, 'adobe')
    return kit


# The Yahuar Pampa rebuild of the House of the Sun (Act IV of `m5_yahuar_pampa`).
YAHUAR_PIECES = ('coricancha', 'coricancha_works', 'coricancha_plan', 'coricancha_halls', 'stone_yard')
CIVIL_WAR_PIECES = ('qollqa_row', 'qollqa_works', 'quiuipay', 'quiuipay_works')
# `qollqa_*` also serve Manco's army in `m_cusco_1536`; the pircas are its own.
VILCABAMBA_PIECES = ('galgas', 'galgas_works', 'fardos', 'casa_inca', 'casa_sol', 'casa_sol_burnt',
                     'deposito', 'deposito_burnt', 'buhios', 'fuerte', 'bohio_manari', 'balsa')


# The city of Vilcabamba and the war of 1572 (`src/model/defs/vilcabamba1572Works.ts`). Documented (Murúa, chapters 79
# to 84): houses under good thatch laid out after Cusco; the Inca's house of two storeys, tiled, painted, its doors of
# cedar; the House of the Sun and the stores of maize, burnt by the Incas themselves; the fort of stone and mud with
# heaps of stones at Huayna Pucara; the huge hut of twenty doors down the river. Assumed: every size and plan.

def cottage(kit, cx, cy, w, d, wall_h, rise, doors, burnt=False, turned_by=0.0, foot=1.2):
    """A house of fieldstone set in mud with adobe above it and thatch. `burnt`: walls, soot and fallen beams."""
    part = Kit(MATS, kit.lod, kit.rng.randrange(10000))
    hx, hy, thick = w / 2, d / 2, 0.55
    c = [(-hx, -hy), (hx, -hy), (hx, hy), (-hx, hy)]
    for i in range(4):
        p0, p1 = c[i], c[(i + 1) % 4]
        length = math.dist(p0, p1)
        dx, dy = (p1[0] - p0[0]) / length, (p1[1] - p0[1]) / length
        nx, ny = dy, -dx
        q0 = (p0[0] - nx * thick / 2, p0[1] - ny * thick / 2)
        q1 = (p1[0] - nx * thick / 2, p1[1] - ny * thick / 2)
        cuts = [(length / (doors + 1) * (k + 1), 1.0, 0.85, 1.75) for k in range(doors)] if i == 0 else []
        top = wall_h - (part.rng.uniform(0.0, 0.7) if burnt else 0.0)
        part.slab(q0, q1, thick, door_outline(length, top, cuts), 'char' if burnt else 'adobe')
        part.coursed_face(p0, p1, 0.0, foot, 'megalith', course=0.4, width=(0.45, 1.0), bulge=0.07,
                          gaps=[trapezoid_gap(*m) for m in cuts])
    for sx in (-1, 1):
        if burnt and part.rng.random() < 0.5:
            continue

        def gable(sx=sx):
            x = sx * (hx - thick / 2)
            peak = rise - (0.7 if burnt else 0.2)
            tri = [(-hy + 0.2, wall_h - 0.1), (hy - 0.2, wall_h - 0.1), (0.0, wall_h + peak)]
            f0 = [part.bm.verts.new((x - 0.22, y, z)) for y, z in tri]
            f1 = [part.bm.verts.new((x + 0.22, y, z)) for y, z in tri]
            for f in [f0, list(reversed(f1))] + [(f0[j], f0[(j + 1) % 3], f1[(j + 1) % 3], f1[j]) for j in range(3)]:
                part.bm.faces.new(f).material_index = part.mat('char' if burnt else 'adobe')
        part.shell(gable)
    if burnt:
        part.box(0.0, 0.0, 0.0, w - 1.1, d - 1.1, 0.18, 'char')
        for _ in range(6 if kit.lod == 0 else 3):
            x, a = part.rng.uniform(-hx + 1.0, hx - 1.0), part.rng.uniform(-0.9, 0.9)
            log(part, (x - a, -hy + 0.4, part.rng.uniform(0.3, wall_h)), (x + a, hy - 0.4, part.rng.uniform(0.3, 0.9)),
                0.12, 'char')
    else:
        part.gable_roof(w, d, wall_h, rise, overhang=0.6, end_overhang=0.4, thick=0.34)
    ak.merge_kit(kit, turned(part, turned_by, (cx, cy, 0.0)))


def casa_inca(mats, lod):
    """The Inca's house: two storeys, painted plaster over a stone foot, cedar doors and frames, a tiled roof."""
    kit = Kit(mats, lod, 401)
    w, d, first, top = 17.0, 7.6, 2.9, 5.6
    hx, hy = w / 2, d / 2
    doors = [(w / 4 * (i + 1), 1.35, 1.1, 2.1) for i in range(3)]
    c = [(-hx, -hy), (hx, -hy), (hx, hy), (-hx, hy)]
    for i in range(4):
        p0, p1 = c[i], c[(i + 1) % 4]
        length = math.dist(p0, p1)
        dx, dy = (p1[0] - p0[0]) / length, (p1[1] - p0[1]) / length
        nx, ny = dy, -dx
        q0, q1 = (p0[0] - nx * 0.35, p0[1] - ny * 0.35), (p1[0] - nx * 0.35, p1[1] - ny * 0.35)
        cuts = doors if i == 0 else []
        kit.slab(q0, q1, 0.7, door_outline(length, top, cuts), 'sand')
        kit.coursed_face(p0, p1, 0.0, 1.25, 'ashlar', course=0.42, width=(0.6, 1.1), bulge=0.045,
                         gaps=[trapezoid_gap(*m) for m in cuts])
        # The painted bands: one between the storeys and one under the eaves, with stepped figures on it.
        mid = ((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2)
        for z0, tall in ((first - 0.2, 0.62), (top - 0.5, 0.42)):
            across = (length + 0.06, 0.06) if dy == 0 else (0.06, length + 0.06)
            kit.box(mid[0] + nx * 0.02, mid[1] + ny * 0.02, z0, *across, tall, 'paint')
        if lod == 0:
            for k in range(int(length / 1.1)):
                u = 0.55 + k * 1.1 + (length % 1.1) / 2
                x, y = p0[0] + dx * u + nx * 0.06, p0[1] + dy * u + ny * 0.06
                for step, wide in enumerate((0.62, 0.4, 0.18)):
                    across = (wide, 0.05) if dy == 0 else (0.05, wide)
                    kit.box(x, y, first - 0.14 + step * 0.16, *across, 0.16, 'sand')
    # Cedar: the leaves of the doors, set back, their frames and the windows of the upper storey.
    for uc, _b, _t, h in doors:
        x = -hx + uc
        kit.box(x, -hy + 0.42, 0.0, 1.2, 0.12, h, 'cedar')
        kit.box(x, -hy - 0.04, h, 1.7, 0.18, 0.22, 'cedar')
        for side in (-1, 1):
            kit.box(x + side * 0.72, -hy - 0.03, 0.0, 0.16, 0.14, h, 'cedar')
    for x in [(-hx + w / 6 * (i + 1)) for i in range(5)]:
        kit.box(x, -hy - 0.02, 3.65, 0.95, 0.12, 1.1, 'char')
        for side in (-1, 1):
            kit.box(x + side * 0.54, -hy - 0.04, 3.6, 0.12, 0.16, 1.2, 'cedar')
        kit.box(x, -hy - 0.05, 4.78, 1.3, 0.2, 0.14, 'cedar')
    for sx in (-1, 1):
        def gable(sx=sx):
            x = sx * (hx - 0.35)
            tri = [(-hy + 0.2, top - 0.05), (hy - 0.2, top - 0.05), (0.0, top + 1.85)]
            f0 = [kit.bm.verts.new((x - 0.3, y, z)) for y, z in tri]
            f1 = [kit.bm.verts.new((x + 0.3, y, z)) for y, z in tri]
            for f in [f0, list(reversed(f1))] + [(f0[j], f0[(j + 1) % 3], f1[(j + 1) % 3], f1[j]) for j in range(3)]:
                kit.bm.faces.new(f).material_index = kit.mat('sand')
        kit.shell(gable)
    kit.gable_roof(w, d, top, 2.0, overhang=0.75, end_overhang=0.5, thick=0.16, key='tile')
    if lod == 0:
        # The rows of round tiles: a rib every half metre down both slopes.
        reach, drop = d / 2 + 0.7, (d / 2 + 0.7) * 2.0 / (d / 2)
        for k in range(int((w + 0.9) / 0.55) + 1):
            x = -hx - 0.42 + k * 0.55
            for side in (-1, 1):
                log(kit, (x, side * 0.1, top + 2.02), (x, side * reach, top + 2.06 - drop), 0.09, 'tile')
    # A step of cut stone along the front.
    kit.box(0.0, -hy - 0.8, 0.0, w + 1.0, 1.4, 0.22, 'ashlar')
    return kit


def casa_sol(mats, lod, burnt):
    """The House of the Sun: a hall of cut stone and thatch inside its own wall. `burnt`: as the column found it."""
    kit = Kit(mats, lod, 411 + (4 if burnt else 0))
    w, d, gate = 19.0, 15.0, 2.4
    hx, hy = w / 2, d / 2
    c = [(-hx, -hy), (hx, -hy), (hx, hy), (-hx, hy)]
    for i in range(4):
        p0, p1 = c[i], c[(i + 1) % 4]
        length = math.dist(p0, p1)
        dx, dy = (p1[0] - p0[0]) / length, (p1[1] - p0[1]) / length
        nx, ny = dy, -dx
        for s0, s1 in ([(0.0, length / 2 - gate / 2), (length / 2 + gate / 2, length)] if i == 0 else [(0.0, length)]):
            a, b = (p0[0] + dx * s0, p0[1] + dy * s0), (p0[0] + dx * s1, p0[1] + dy * s1)
            kit.slab((a[0] - nx * 0.35, a[1] - ny * 0.35), (b[0] - nx * 0.35, b[1] - ny * 0.35), 0.7,
                     [(0, 0), (s1 - s0, 0), (s1 - s0, 1.7), (0, 1.7)], 'joint')
            kit.coursed_face(a, b, 0.0, 1.7, 'ashlar', course=0.5, width=(0.8, 1.5), bulge=0.05)
    part = Kit(mats, lod, 413)
    if burnt:
        ruined_hall(part, 14.0, 6.0, 3)
    else:
        hall(part, 14.0, 6.0, socle=1.9, wall_h=3.1, rise=2.8, door_count=3)
    ak.merge_kit(kit, part, (0.0, 2.6, 0.0))
    # The block the image stood on, in the yard. Empty: the Incas took it with them.
    kit.box(0.0, -3.4, 0.0, 1.8, 1.8, 0.7, 'ashlar')
    kit.box(0.0, -3.4, 0.7, 1.1, 1.1, 0.35, 'ashlar')
    return kit


def deposito(mats, lod, burnt):
    """Three storehouses of maize side by side on a low step of stone."""
    kit = Kit(mats, lod, 421 + (4 if burnt else 0))
    kit.box(0.0, 0.0, 0.0, 17.4, 6.4, 0.3, 'megalith', top_key='earth')
    for x in (-5.7, 0.0, 5.7):
        cottage(kit, x, 0.0, 4.6, 4.4, 2.3, 1.9, 1, burnt=burnt, foot=1.0)
    if not burnt and lod == 0:
        for x in (-7.9, -2.8, 2.9, 8.0):
            bundle(kit, x, -3.0, 0.3, 0.7, 0.55, 0.5)
    return kit


def buhios(mats, lod):
    """A yard of three thatched houses, as the families of Vilcabamba lived: a shade, jars and a heap of firewood."""
    kit = Kit(mats, lod, 431)
    cottage(kit, 0.0, 4.6, 10.0, 4.6, 2.2, 2.3, 2, foot=1.0)
    cottage(kit, -7.0, -2.6, 6.6, 4.4, 2.1, 2.1, 1, turned_by=math.pi / 2, foot=1.0)
    cottage(kit, 7.0, -2.8, 6.2, 4.4, 2.1, 2.1, 1, turned_by=-math.pi / 2, foot=1.0)
    if lod == 0:
        for x, y in ((-3.6, 1.2), (-2.9, 0.9), (3.4, 1.1)):
            jar(kit, x, y)
        for k in range(5):
            log(kit, (2.0 + k * 0.24, -5.0, 0.12), (2.1 + k * 0.24, -3.6, 0.12), 0.1, 'cedar')
    return kit


def fuerte(mats, lod):
    """Huayna Pucara: a wall of stone and mud along the brow over the road, heaps of stones for hand and sling behind it
    and a shelter for the garrison. The gate is at the back (Blender -Y), where the way comes up."""
    kit = Kit(mats, lod, 441)
    n, r = (15 if lod == 0 else 9), 9.0
    a0, a1 = math.radians(-52), math.radians(232)
    pts = [(math.cos(a0 + (a1 - a0) * i / n) * r, math.sin(a0 + (a1 - a0) * i / n) * r * 0.78) for i in range(n + 1)]
    for p0, p1 in zip(pts, pts[1:]):
        length = math.dist(p0, p1)
        h = 1.75 + kit.rng.uniform(-0.12, 0.12)
        nx, ny = (p1[1] - p0[1]) / length, -(p1[0] - p0[0]) / length
        kit.slab((p0[0] - nx * 0.45, p0[1] - ny * 0.45), (p1[0] - nx * 0.45, p1[1] - ny * 0.45), 0.9,
                 [(0, 0), (length, 0), (length, h), (0, h)], 'earth')
        kit.coursed_face(p0, p1, 0.0, h - 0.1, 'megalith', course=0.46, width=(0.5, 1.1), bulge=0.09)
    for i in range(1, n, 2 if lod == 0 else 3):
        fieldstone_heap(kit, pts[i][0] * 0.8, pts[i][1] * 0.78, 1.7, 1.3, 0.75)
    ramada(kit, 5.0, 3.0, 2.1)
    return kit


def bohio_manari(mats, lod):
    """The huge hut of twenty doors where the court had rested: a frame of posts under one roof of palm down to a man's
    height, ten doors on each side."""
    kit = Kit(mats, lod, 451)
    w, d, h = 30.0, 9.0, 2.0
    for side in (-1, 1):
        y = side * (d / 2 - 0.15)
        for i in range(11):
            x = -w / 2 + 0.3 + (w - 0.6) * i / 10
            kit.box(x, y, 0.0, 0.2, 0.2, h + 0.4, 'cedar')
            if i < 10:
                bay = (w - 0.6) / 10
                # Cane between the posts, and the door in the middle of each bay.
                for off in (-1, 1):
                    kit.box(x + bay / 2 + off * 0.95, y, 0.0, bay / 2 - 0.55, 0.1, h, 'thatch')
        if lod == 0:
            kit.box(0.0, y, h + 0.3, w, 0.18, 0.18, 'cedar')
    for sx in (-1, 1):
        kit.box(sx * (w / 2 - 0.2), 0.0, 0.0, 0.14, d - 0.4, h + 0.3, 'thatch')
    kit.box(0.0, 0.0, 0.0, w - 0.8, d - 0.8, 0.05, 'char')
    kit.gable_roof(w, d, h + 0.35, 3.6, overhang=1.1, end_overhang=0.9, thick=0.42)
    for sx in (-1, 1):
        def end(sx=sx):
            x = sx * (w / 2 - 0.1)
            tri = [(-d / 2, h + 0.2), (d / 2, h + 0.2), (0.0, h + 3.7)]
            f0 = [kit.bm.verts.new((x - 0.08, y, z)) for y, z in tri]
            f1 = [kit.bm.verts.new((x + 0.08, y, z)) for y, z in tri]
            for f in [f0, list(reversed(f1))] + [(f0[j], f0[(j + 1) % 3], f1[(j + 1) % 3], f1[j]) for j in range(3)]:
                kit.bm.faces.new(f).material_index = kit.mat('thatch')
        kit.shell(end)
    return kit


def balsa(mats, lod):
    """A raft of light trunks lashed with vines, as those the pursuers built to go down the river."""
    kit = Kit(mats, lod, 461)
    for k in range(7):
        y = -1.05 + k * 0.35
        end = 2.9 - abs(k - 3) * 0.22
        log(kit, (-2.6, y, 0.2), (end, y, 0.2), 0.17, 'sand')
    for x in (-1.9, 0.1, 1.9):
        kit.box(x, 0.0, 0.34, 0.16, 2.5, 0.12, 'cedar')
    if lod == 0:
        log(kit, (-2.2, 0.7, 0.5), (2.4, 0.9, 0.56), 0.05, 'cedar')
    return kit


ASSETS = {
    'kallanka': kallanka,
    'wasi': wasi,
    'wasi_row': wasi_row,
    'kancha_wall': kancha_wall,
    'ushnu': ushnu,
    'plaza': plaza,
    'sacsay_round': lambda mats, lod: sacsay_section(mats, lod, 'round'),
    'sacsay_square': lambda mats, lod: sacsay_section(mats, lod, 'square'),
    'coricancha': coricancha,
    'coricancha_works': coricancha_works,
    'coricancha_plan': coricancha_plan,
    'coricancha_halls': coricancha_halls,
    'stone_yard': stone_yard,
    'qollqa_row': qollqa_row,
    'qollqa_works': qollqa_works,
    'quiuipay': quiuipay,
    'quiuipay_works': quiuipay_works,
    'pirca': pirca,
    'pirca_works': pirca_works,
    'galgas': galgas,
    'galgas_works': galgas_works,
    'fardos': fardos,
    'kancha': lambda mats, lod: kancha_block(mats, lod, False),
    'kancha_burnt': lambda mats, lod: kancha_block(mats, lod, True),
    'kallanka_burnt': kallanka_burnt,
    'suntur_huasi': suntur_huasi,
    'sacsay_wall': sacsay_wall,
    'tower_round': lambda mats, lod: sacsay_tower(mats, lod, 'round'),
    'tower_square': lambda mats, lod: sacsay_tower(mats, lod, 'square'),
    'barricade': barricade,
    'anden_wall': anden_wall,
    'monoliths': monoliths,
    'sluice': sluice,
    'casa_inca': casa_inca,
    'casa_sol': lambda mats, lod: casa_sol(mats, lod, False),
    'casa_sol_burnt': lambda mats, lod: casa_sol(mats, lod, True),
    'deposito': lambda mats, lod: deposito(mats, lod, False),
    'deposito_burnt': lambda mats, lod: deposito(mats, lod, True),
    'buhios': buhios,
    'fuerte': fuerte,
    'bohio_manari': bohio_manari,
    'balsa': balsa,
}

CONFIDENCE = {
    'kallanka': 'documented',
    'wasi': 'documented',
    'wasi_row': 'documented',
    'kancha_wall': 'documented',
    'ushnu': 'inferred',
    'plaza': 'inferred',
    'sacsay_round': 'inferred',
    'sacsay_square': 'inferred',
    'coricancha': 'inferred',
    'coricancha_works': 'inferred',
    'coricancha_plan': 'inferred',
    'coricancha_halls': 'inferred',
    'stone_yard': 'inferred',
    'qollqa_row': 'documented',
    'qollqa_works': 'inferred',
    'quiuipay': 'inferred',
    'quiuipay_works': 'inferred',
    'pirca': 'inferred',
    'pirca_works': 'inferred',
    'galgas': 'inferred',
    'galgas_works': 'inferred',
    'fardos': 'inferred',
    'kancha': 'inferred',
    'kancha_burnt': 'inferred',
    'kallanka_burnt': 'inferred',
    'suntur_huasi': 'inferred',
    'sacsay_wall': 'inferred',
    'tower_round': 'inferred',
    'tower_square': 'inferred',
    'barricade': 'inferred',
    'anden_wall': 'documented',
    'monoliths': 'documented',
    'sluice': 'inferred',
    'casa_inca': 'inferred',
    'casa_sol': 'inferred',
    'casa_sol_burnt': 'inferred',
    'deposito': 'inferred',
    'deposito_burnt': 'inferred',
    'buhios': 'inferred',
    'fuerte': 'inferred',
    'bohio_manari': 'inferred',
    'balsa': 'inferred',
}

BUDGET = {
    'sacsay_round': MONUMENT_BUDGET,
    'sacsay_square': MONUMENT_BUDGET,
    'wasi_row': ak.BLOCK_BUDGET,
    # The House of the Sun is a compound of three halls inside its enclosure: a block piece.
    'coricancha': ak.BLOCK_BUDGET,
    'coricancha_works': MONUMENT_BUDGET,
    'coricancha_halls': ak.BLOCK_BUDGET,
    'qollqa_row': ak.BLOCK_BUDGET,
    'qollqa_works': MONUMENT_BUDGET,
    'quiuipay': ak.BLOCK_BUDGET,
    'quiuipay_works': MONUMENT_BUDGET,
    'sacsay_wall': MONUMENT_BUDGET,
    'tower_round': MONUMENT_BUDGET,
    'kancha': ak.BLOCK_BUDGET,
    'kancha_burnt': ak.BLOCK_BUDGET,
    'casa_inca': ak.BLOCK_BUDGET,
    'casa_sol': ak.BLOCK_BUDGET,
    'casa_sol_burnt': ak.BLOCK_BUDGET,
    'deposito': ak.BLOCK_BUDGET,
    'deposito_burnt': ak.BLOCK_BUDGET,
    'buhios': ak.BLOCK_BUDGET,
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


def tint(mesh):
    """COLOR_0 over the material: grime at the foot of the walls, a per-stone shade so the cut blocks read
    individually, and low-frequency weathering; joints and the undersides of the thatch stay dark. Open ground
    (sand and earth facing up) skips the grime."""
    col = mesh.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
    rng = random.Random(7)
    for poly in mesh.polygons:
        name = mesh.materials[poly.material_index].name
        shade = 1.0
        if name in ('MAT-Arch_IncaAshlar', 'MAT-Arch_IncaMegalith'):
            shade = rng.uniform(0.84, 1.08)
        if name == 'MAT-Arch_IncaThatch' and poly.normal.z < -0.2:
            shade = 0.55
        # Grime gathers at the foot of a wall, not on open ground: the plaza sand and the terrace tops face the
        # sky, and darkening them by their low height turned the plaza grey at the mission's low sun.
        open_ground = name in ('MAT-Arch_IncaSand', 'MAT-Arch_IncaEarth') and poly.normal.z > 0.7
        for li in poly.loop_indices:
            co = mesh.vertices[mesh.loops[li].vertex_index].co
            grime = 1.0 if open_ground else 0.78 + 0.22 * max(0.0, min(1.0, co.z / 1.2))
            mottle = 0.9 + 0.1 * (noise.noise(co * 0.35) * 0.5 + 0.5)
            if name == 'MAT-Arch_IncaEarth' and poly.use_smooth:
                # Heaped earth: damp and dry clods, and paler where it is trodden flat.
                mottle = 0.86 + 0.3 * noise.noise(co * 1.1) + 0.22 * noise.noise(co * 3.1) + 0.12 * max(0.0, poly.normal.z)
            c = grime * mottle * shade
            col.data[li].color = (c, c, c, 1.0)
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
    name = f'GEO-Arch_cusco_{asset}_LOD{lod}'
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for mat in kept:
        mesh.materials.append(mat)
    tint(mesh)
    obj = bpy.data.objects.new(name, mesh)
    col = bpy.data.collections.get(f'COL-Arch_cusco_{asset}') or bpy.data.collections.new(f'COL-Arch_cusco_{asset}')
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
        manifest = {'asset_id': f'cusco_{asset}', 'source_scene': 'scenes/cusco_architecture_kit.blend',
                    'script': 'scripts/blender/build_cusco_architecture_kit.py', 'scale': 1.0, 'up': 'Y',
                    'front': '+Z', 'pivot': 'footprint centre at ground level',
                    'collision': 'layoutBlockers(CUSCO_CITY_LAYOUT, CUSCO_KIT_FOOTPRINTS) in src/model/defs/cuscoCity.ts',
                    'confidence': CONFIDENCE[asset],
                    'sources': ['docs/historia/civilizaciones/inca.md',
                                'docs/historia/campanas/yahuar_pampa.md' if asset in YAHUAR_PIECES
                                else 'docs/historia/campanas/guerra_civil_inca.md' if asset in CIVIL_WAR_PIECES
                                else 'docs/historia/campanas/vilcabamba.md' if asset in VILCABAMBA_PIECES
                                else 'docs/historia/campanas/cusco_1536.md'],
                    'license': 'project-owned procedural geometry (no third-party asset)',
                    'budget': {'LOD0': budgets[0], 'LOD1': budgets[1]}, 'reviewed': False, 'lods': {}}
        for lod in (0, 1):
            obj = build_object(asset, lod, mats)
            info = stats(obj)
            file = f'cusco_{asset}_lod{lod}.glb'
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
        with open(os.path.join(EXPORT_DIR, f'cusco_{asset}_manifest.json'), 'w') as fh:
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
