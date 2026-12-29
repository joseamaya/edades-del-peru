"""Build the Killke/ayllu architecture kit: the domestic language of Tambotoco and Inticancha.

One script, twelve pieces and two LODs, following the Caral method (art-direction §4.2): modelled volumes,
box-projected UVs, a per-vertex tint and shared PBR detail sets at runtime. Run with

    blender --background --python scripts/blender/build_killke_architecture_kit.py -- --only=house

The pieces are placed by `src/model/defs/tambotocoCity.ts`, which derives every hut, qollqa and ramada
from the authored positions in `tambotocoLayout.ts` and yields the site blockers from the same layout.
Sources: `docs/historia/arquitectura.md` §1, `docs/design/tambotoco-model-mission.md` and
`docs/historia/campanas/tambotoco.md`.
"""

from __future__ import annotations

import math
import os
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import arch_kit as ak  # noqa: E402  (needs the script directory on sys.path)

KIT = 'killke'
EXPORT_DIR = os.path.join(ROOT, 'art-src', 'blender', 'exports', 'killke', 'architecture')
GAME_DIR = os.path.join(ROOT, 'src', 'assets', 'architecture', 'killke')
SOURCE_BLEND = os.path.join(ROOT, 'art-src', 'blender', 'scenes', 'killke_architecture_kit.blend')

# Seven materials: warm fieldstone and its cut threshold stones, the earth or plaster wall, the packed
# earth, straw thatch, the exposed ridge poles and the dark door/vent recesses.
MATERIALS = {
    'stone': ('MAT-Arch_KillkeStone', ak.hex_rgb('#8a8174'), 0.95),
    'cutstone': ('MAT-Arch_KillkeCutstone', ak.hex_rgb('#9b9284'), 0.92),
    'plaster': ('MAT-Arch_KillkePlaster', ak.hex_rgb('#b49a78'), 0.94),
    'earth': ('MAT-Arch_KillkeEarth', ak.hex_rgb('#8a7358'), 0.98),
    'thatch': ('MAT-Arch_KillkeThatch', ak.hex_rgb('#b49b6a'), 1.0),
    'wood': ('MAT-Arch_KillkeWood', ak.hex_rgb('#6a5238'), 0.9),
    'dark': ('MAT-Arch_KillkeDark', ak.hex_rgb('#2a211a'), 1.0),
}

TILE = {
    'MAT-Arch_KillkeStone': 2.4,
    'MAT-Arch_KillkeCutstone': 1.8,
    'MAT-Arch_KillkePlaster': 2.4,
    'MAT-Arch_KillkeEarth': 4.0,
    'MAT-Arch_KillkeThatch': 2.2,
    'MAT-Arch_KillkeWood': 1.2,
    'MAT-Arch_KillkeDark': 1.5,
}

CONFIDENCE = {
    'house': 'plausible',
    'house_earth': 'plausible',
    'qollqa': 'plausible',
    'ramada': 'inferred',
    'shrine': 'stylized',
    'hut_works': 'inferred',
    'kancha_wall': 'plausible',
    'hut_straight': 'inferred',
    'hut_apse': 'inferred',
    'hut_oval': 'inferred',
    'store_round': 'inferred',
    'sun_house': 'inferred',
}

# The plinth reaches 4.2 m below the model datum; each piece is seated at the ground under its centre,
# so a hillside hut cuts into the slope and shows a coursed foundation downhill instead of floating.
PLINTH = -4.2


def gable_ends(kit, w, d, eave, rise, key, width=0.22):
    """Fill the two triangular gable ends with stepped thatch, so the roof reads solid from the sides."""
    steps = 3 if kit.lod == 0 else 2
    for sx in (-1, 1):
        for i in range(steps):
            z0 = eave + rise * i / steps
            z1 = eave + rise * (i + 1) / steps
            span = (d + 0.5) * (1.0 - (i + 0.5) / steps)
            kit.box(sx * (w / 2 - 0.06), 0.0, z0, width, span, z1 - z0, key)


def cone(kit, cx, cy, z, radius, height, key, sides=10, top=0.12):
    """A tapered round roof (a qollqa's straw cap), with a small flat top so it does not end in a needle."""

    def build():
        ring = [
            kit.bm.verts.new((cx + radius * math.cos(2 * math.pi * i / sides),
                              cy + radius * math.sin(2 * math.pi * i / sides), z))
            for i in range(sides)
        ]
        cap = [
            kit.bm.verts.new((cx + top * math.cos(2 * math.pi * i / sides),
                              cy + top * math.sin(2 * math.pi * i / sides), z + height))
            for i in range(sides)
        ]
        for i in range(sides):
            j = (i + 1) % sides
            f = kit.bm.faces.new((ring[i], ring[j], cap[j], cap[i]))
            f.material_index = kit.mat(key)
        f = kit.bm.faces.new(cap)
        f.material_index = kit.mat(key)

    kit.shell(build)


def dwelling(
    mats,
    lod,
    *,
    seed,
    wall_key,
    thick,
    door_width,
    door_height,
    corner,
    lintel_width,
    base_height,
    rise,
    overhang,
    end_overhang,
    roof_thick,
    vent=False,
    ridge_poles=False,
):
    """A Killke dwelling: fieldstone footing, a battered wall, a deep-eave thatch roof, a lintelled door and
    (optionally) a vent. 6.4 x 4.4 m, front -Y; the two wall finishes share every mass."""
    kit = ak.Kit(mats, MATERIALS, lod, seed)
    w, d, height = 6.4, 4.4, 2.55
    # Buried footing: wider at the bottom, so the downhill face reads as coursed stonework.
    kit.frustum(0.0, 0.0, w + 0.4, d + 0.4, PLINTH, 4.65, 0.12, 'stone')
    kit.box(0.0, 0.0, 0.45, w + 0.16, d + 0.16, 0.22, 'stone')
    ak.wall(kit, w, d, height, thick, front=[(w / 2, door_width, door_height, 0.0)], wall_key=wall_key,
            hole_key='dark')
    kit.box(0.0, 0.0, 0.62, w + 0.06, d + 0.06, base_height, 'dark')
    if lod == 0:
        for sx, sz in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
            kit.box(sx * w / 2, sz * d / 2, 0.45, 0.42, corner, 0.42, 'stone')
        kit.box(0.0, -d / 2 - 0.02, door_height + 0.03, lintel_width, 0.14, 0.18, 'dark')
        kit.box(0.0, -d / 2 - 0.16, 0.45, lintel_width, 0.5, 0.16, 'stone')
        if vent:
            kit.box(w / 2 + 0.02, 0.6, 1.72, 0.12, 0.3, 0.3, 'dark')
            kit.box(w / 2 + 0.03, 0.6, 1.68, 0.1, 0.42, 0.1, 'stone')
    kit.box(0.0, 0.0, height - 0.06, w + 0.18, d + 0.18, 0.14, 'stone')
    ak.gable_roof(kit, w, d, height + 0.06, rise, 'thatch', overhang=overhang, end_overhang=end_overhang,
                  thick=roof_thick, ridge_key='dark')
    gable_ends(kit, w, d, height + 0.06, rise, 'thatch')
    if lod == 0 and ridge_poles:
        for sx in (-2.1, 2.1):
            kit.box(sx, 0.0, height + 0.04, 0.12, d + 1.2, 0.12, 'dark')
        kit.box(0.0, 0.0, height + 1.55, w + 0.9, 0.16, 0.14, 'dark')
    return kit


def house(mats, lod):
    """The plastered dwelling."""
    return dwelling(mats, lod, seed=301, wall_key='plaster', thick=0.45, door_width=1.05, door_height=1.95,
                    corner=0.6, lintel_width=1.5, base_height=0.28, rise=1.65, overhang=0.55,
                    end_overhang=0.4, roof_thick=0.32, vent=True, ridge_poles=True)


def house_earth(mats, lod):
    """The packed-earth variant, so the hamlets do not read as one repeated model."""
    return dwelling(mats, lod, seed=311, wall_key='earth', thick=0.5, door_width=1.0, door_height=1.9,
                    corner=0.56, lintel_width=1.4, base_height=0.26, rise=1.6, overhang=0.52,
                    end_overhang=0.38, roof_thick=0.3)


def qollqa(mats, lod):
    """A round Killke storehouse: a stone barrel, a corbel ring, a raised threshold and a thatch cone."""
    kit = ak.Kit(mats, MATERIALS, lod, 321)
    sides = 10 if lod == 0 else 8
    radius, barrel = 1.6, 2.35
    kit.cylinder(0.0, 0.0, PLINTH, 0.35, radius + 0.3, 'stone', sides)
    kit.cylinder(0.0, 0.0, 0.35, 0.35 + barrel, radius, 'stone', sides)
    # Corbel ring and dark footing keep the granary silhouette at RTS distance.
    kit.cylinder(0.0, 0.0, 0.28, 0.55, radius + 0.06, 'dark', sides)
    kit.cylinder(0.0, 0.0, 0.32 + barrel, 0.55 + barrel, radius + 0.14, 'dark', sides)
    # Raised threshold and the dark door on the front face.
    kit.box(0.0, -radius - 0.12, 0.35, 0.95, 0.5, 0.18, 'stone')
    kit.box(0.0, -radius - 0.02, 0.5, 0.62, 0.16, 0.85, 'dark')
    kit.box(0.0, -radius - 0.03, 1.38, 0.92, 0.3, 0.16, 'dark')
    if lod == 0:
        kit.box(0.0, radius - 0.02, 1.95, 0.28, 0.12, 0.22, 'dark')
    roof_base = 0.35 + barrel + 0.16
    cone(kit, 0.0, 0.0, roof_base, radius + 0.45, 1.35, 'thatch', sides)
    kit.cylinder(0.0, 0.0, roof_base - 0.05, roof_base + 0.08, radius + 0.52, 'dark', sides)
    return kit


def ramada(mats, lod):
    """An open ramada: a low stone platform, four timber posts, a stone back and side and a brush roof."""
    kit = ak.Kit(mats, MATERIALS, lod, 331)
    w, d, post = 3.6, 2.8, 2.45
    kit.frustum(0.0, 0.0, w + 0.4, d + 0.4, PLINTH, 4.38, 0.1, 'stone')
    kit.box(0.0, 0.0, 0.18, w + 0.16, d + 0.16, 0.16, 'earth')
    for sx, sz in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
        kit.box(sx * (w / 2 - 0.18), sz * (d / 2 - 0.18), 0.34, 0.18, 0.18, post, 'wood')
    # Stone back (+Z) and western side; the front stays open.
    kit.box(0.0, d / 2 - 0.05, 0.34, w, 0.28, 1.25, 'stone')
    kit.box(-w / 2 + 0.05, 0.0, 0.34, 0.28, d, 0.95, 'stone')
    kit.box(0.0, 0.0, 0.34 + post - 0.16, w + 0.1, 0.16, 0.16, 'wood')
    ak.gable_roof(kit, w, d, 0.34 + post, 0.85, 'thatch', overhang=0.34, end_overhang=0.2,
                  thick=0.24, ridge_key='thatch')
    if lod == 0:
        kit.box(0.0, 0.0, 0.3, w * 0.7, 0.42, 0.14, 'earth')
    return kit


def shrine(mats, lod):
    """Huanacaure's stepped platform: three fieldstone tiers, cut-stone caps, a stair on the south and four
    corner stones around the summit where the huaca rises."""
    kit = ak.Kit(mats, MATERIALS, lod, 341)
    tiers = ((9.0, 7.5), (7.0, 5.5), (5.0, 4.0))
    height = 0.75
    kit.frustum(0.0, 0.0, 9.4, 7.9, -0.9, 0.9, 0.2, 'stone')
    for i, (tw, td) in enumerate(tiers):
        kit.box(0.0, 0.0, i * height, tw, td, height, 'stone')
        kit.box(0.0, 0.0, (i + 1) * height - 0.1, tw + 0.14, td + 0.14, 0.12, 'cutstone')
    top = len(tiers) * height
    ak.stairs(kit, 0.0, -tiers[0][1] / 2 - 1.7, -tiers[0][1] / 2, 2.4, top, 6 if lod == 0 else 3, 'cutstone')
    # The summit slab carries the huaca in both LODs and sets the base `tambotocoCity.ts` seats it on.
    kit.box(0.0, 0.0, top, 3.4, 2.6, 0.16, 'cutstone')
    if lod == 0:
        for sx, sz in ((-2.4, -1.8), (2.4, -1.8), (-2.4, 1.8), (2.4, 1.8)):
            kit.box(sx, sz, top, 0.7, 0.7, 0.72, 'stone')
            kit.box(sx, sz, top + 0.72, 0.8, 0.8, 0.1, 'cutstone')
    return kit


def hut_works(mats, lod):
    """A dwelling going up, the works phase of Tambotoco's tambo and of Inticancha's canchas: the footing
    laid, the fieldstone walls raised unevenly to about a metre around the doorway gap, fieldstone heaped
    inside, sheaves of ichu and the roof poles waiting. Same 6.4 x 4.4 m frame as `house`, so
    `tambotocoCity.ts` scales it to each hut. Assumed: the order of work and the heights."""
    kit = ak.Kit(mats, MATERIALS, lod, 351)
    w, d, thick = 6.4, 4.4, 0.45
    base = 0.56
    kit.frustum(0.0, 0.0, w + 0.4, d + 0.4, PLINTH, 4.65, 0.12, 'stone')
    kit.box(0.0, 0.0, 0.45, w + 0.16, d + 0.16, 0.11, 'stone')
    door = 1.05
    side = (w - door) / 2
    # Uneven courses: the back wall is highest, the front stands lowest beside the doorway gap.
    for cx, cy, sx, sy, h in (
        (-(door + side) / 2, -d / 2 + thick / 2, side, thick, 0.75),
        ((door + side) / 2, -d / 2 + thick / 2, side, thick, 0.55),
        (0.0, d / 2 - thick / 2, w, thick, 1.15),
        (-w / 2 + thick / 2, 0.0, thick, d - 2 * thick, 0.95),
        (w / 2 - thick / 2, 0.0, thick, d - 2 * thick, 0.8),
    ):
        kit.box(cx, cy, base, sx, sy, h, 'stone', top_key='cutstone')
    # Door jamb stones mark where the lintel will sit.
    kit.box(-door / 2 - 0.12, -d / 2 + thick / 2, base, 0.3, thick + 0.06, 0.95, 'cutstone')
    kit.box(door / 2 + 0.12, -d / 2 + thick / 2, base, 0.3, thick + 0.06, 0.95, 'cutstone')
    # Fieldstone heaped inside the room, waiting for the next courses.
    kit.prism([(-1.9, -0.9), (0.2, -1.1), (0.5, 0.6), (-1.6, 0.9)], base, base + 0.62, 'stone')
    # Sheaves of ichu for the roof and the poles laid along the back wall.
    for k in range(3 if lod == 0 else 2):
        kit.box(1.55 + (k % 2) * 0.12, -0.9 + k * 0.5, base + (k // 2) * 0.36, 1.3, 0.44, 0.36, 'thatch')
    for k in range(3 if lod == 0 else 1):
        kit.box(-0.4 + k * 0.16, 1.25, base + k * 0.12, w - 1.6, 0.12, 0.12, 'wood')
    if lod == 0:
        # Loose stones set on the wall heads: the next course being laid.
        for x, y, z in ((-2.0, d / 2 - thick / 2, 1.15), (0.9, d / 2 - thick / 2, 1.15),
                        (-w / 2 + thick / 2, 0.8, 0.95), (w / 2 - thick / 2, -0.6, 0.8)):
            kit.box(x, y, base + z, 0.5, 0.36, 0.22, 'stone')
    return kit


def kancha_wall(mats, lod):
    """A 6 m run of a kancha's enclosure wall, the unit the Cusco layouts repeat round each compound: a buried
    fieldstone footing, a battered fieldstone wall laid in mud, a course of adobe on top and a rounded mud cap
    over it. Front -Y (game +Z); the layout leaves the gateways as gaps between runs.
    Assumed: the heights, the adobe course and the cap (fieldstone and mud-mortar walls are what the Killke
    levels under Inca Cusco show)."""
    kit = ak.Kit(mats, MATERIALS, lod, 361)
    length, thick = 6.0, 0.8
    stone_top, adobe_top = 1.45, 1.85
    kit.frustum(0.0, 0.0, length + 0.1, thick + 0.3, PLINTH, 4.55, 0.1, 'stone')
    kit.frustum(0.0, 0.0, length, thick, 0.35, stone_top - 0.35, 0.07, 'stone')
    kit.box(0.0, 0.0, stone_top, length - 0.06, thick - 0.18, adobe_top - stone_top, 'earth')
    # A mud cap over the adobe, rounded off and overhanging both faces a little.
    kit.box(0.0, 0.0, adobe_top, length + 0.04, thick - 0.06, 0.1, 'earth')
    kit.box(0.0, 0.0, adobe_top + 0.1, length - 0.1, thick * 0.6, 0.08, 'earth')
    if lod == 0:
        rng = kit.rng
        # Through-stones and larger blocks breaking the face, so the run does not read as a plastered box.
        for side in (-1, 1):
            for k in range(5):
                x = -length / 2 + 0.6 + k * (length - 1.2) / 4 + rng.uniform(-0.25, 0.25)
                z = 0.5 + rng.uniform(0.0, 0.7)
                kit.box(x, side * (thick / 2 - 0.02), z, rng.uniform(0.45, 0.75), 0.12, rng.uniform(0.25, 0.4),
                        'stone', top_key='cutstone')
    return kit


def corner_plan(w, d, radii, steps):
    """A rectangle whose four corners are rounded by their own radius, counter-clockwise from above, starting at the
    front left corner (front -Y). A radius of half the depth turns a whole end into a curve."""
    points = []
    for (sx, sy, start), radius in zip(((-1, -1, math.pi), (1, -1, 1.5 * math.pi), (1, 1, 0.0), (-1, 1, 0.5 * math.pi)),
                                       radii):
        cx, cy = sx * (w / 2 - radius), sy * (d / 2 - radius)
        for i in range(steps + 1):
            a = start + 0.5 * math.pi * i / steps
            point = (cx + radius * math.cos(a), cy + radius * math.sin(a))
            if not points or math.dist(points[-1], point) > 0.02:
                points.append(point)
    # Long straight sides get middle points, so a wall or an eave can bend.
    out = []
    for i, a in enumerate(points):
        b = points[(i + 1) % len(points)]
        cuts = max(1, round(math.dist(a, b) / (0.9 if steps > 2 else 2.4)))
        out += [(a[0] + (b[0] - a[0]) * k / cuts, a[1] + (b[1] - a[1]) * k / cuts) for k in range(cuts)]
    return out


def loft(kit, rings, key, cap=True):
    """Skin a stack of rings with the same number of points, each a list of (x, y, z)."""
    rows = [[kit.bm.verts.new(p) for p in ring] for ring in rings]
    n = len(rows[0])
    for lo, hi in zip(rows, rows[1:]):
        for i in range(n):
            j = (i + 1) % n
            quad = kit.bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
            quad.material_index = kit.mat(key)
            quad.smooth = False
    if cap:
        top = kit.bm.faces.new(rows[-1])
        top.material_index = kit.mat(key)


def grown(plan, out):
    """The plan pushed `out` metres outwards, each point along the line from the middle of its own side."""
    n = len(plan)
    ring = []
    for i, (x, y) in enumerate(plan):
        (ax, ay), (bx, by) = plan[i - 1], plan[(i + 1) % n]
        tx, ty = bx - ax, by - ay
        length = math.hypot(tx, ty) or 1.0
        ring.append((x + ty / length * out, y - tx / length * out))
    return ring


def thatch_roof(kit, plan, eave, rise, ridge, overhang, courses):
    """A thatched roof over any rounded plan: courses of ichu from the eave to a short ridge along X, each hanging a
    little over the one below, with an uneven edge."""
    rng = kit.rng
    edge = grown(plan, overhang)

    def toward(t, drop=0.0, ragged=0.0):
        ring = []
        for x, y in edge:
            rx = max(-ridge, min(ridge, x))
            # Straw sags between the wall and the ridge.
            z = eave + rise * (t - 0.09 * math.sin(math.pi * t)) - drop + rng.uniform(-ragged, ragged)
            ring.append((x + (rx - x) * t, y * (1.0 - t), z))
        return ring

    top = 0.93
    under = [(x, y, eave + 0.04) for x, y in grown(plan, -0.05)]
    low = toward(0.0, 0.2, 0.05)
    rings = [under, low]
    for c in range(courses):
        t0, t1 = top * c / courses, top * (c + 1) / courses
        rings.append(toward(t0, -0.05, 0.04))
        last = c == courses - 1
        rings.append(toward(t1, 0.0 if last else 0.09, 0.02))
    kit.shell(lambda: loft(kit, rings, 'thatch'))
    # The ridge is the same straw, bundled and pressed down.
    bundles = 4 if kit.lod == 0 else 1
    z = eave + rise * 0.9
    span = 2 * ridge + 0.5
    for i in range(bundles):
        x = -span / 2 + span * (i + 0.5) / bundles
        kit.box(x, rng.uniform(-0.05, 0.05), z + rng.uniform(-0.03, 0.05), span / bundles + 0.05, 0.42, 0.24, 'thatch')


def fieldstone_hut(mats, lod, *, seed, radii, wall=2.55, w=6.4, d=4.4, rise=2.0, ridge=1.5, mud=None, door=(1.05, 1.8),
                   overhang=0.5):
    """A small house of field stones laid in mud under thatch, front -Y. The plan follows the little that is known
    (straight and curved corners at Salapunku); the heights, the roof and the door are the game's."""
    kit = ak.Kit(mats, MATERIALS, lod, seed)
    rng = kit.rng
    plan = corner_plan(w, d, radii, 4 if lod == 0 else 2)
    wobble = [rng.uniform(-0.05, 0.05) if lod == 0 else 0.0 for _ in plan]

    def ring(out, z):
        return [(x + k, y + k, z) for (x, y), k in zip(grown(plan, out), wobble)]

    # Buried footing, then a battered wall. A mud render may cover the upper courses.
    seam = mud if mud is not None else wall
    kit.shell(lambda: loft(kit, [ring(0.32, PLINTH), ring(0.2, 0.3), ring(0.08, 0.42), ring(0.0, seam)], 'stone'))
    if mud is not None:
        kit.shell(lambda: loft(kit, [ring(0.03, seam - 0.05), ring(-0.03, wall)], 'earth'))
    width, height = door
    front = -d / 2
    kit.box(0.0, front + 0.02, 0.2, width, 0.3, height, 'dark')
    # Jambs of longer stones, a slab over them and a worn step.
    for side in (-1, 1):
        for k in range(3 if lod == 0 else 1):
            part = height / (3 if lod == 0 else 1)
            kit.box(side * (width / 2 + 0.16), front - 0.05, 0.2 + k * part, 0.34 - 0.06 * (k % 2), 0.36, part - 0.03,
                    'stone')
    kit.box(0.0, front - 0.06, 0.2 + height, width + 0.75, 0.4, 0.24, 'stone')
    kit.box(0.05, front - 0.42, -0.2, width + 0.3, 0.6, 0.36, 'stone')
    if lod == 0:
        # Larger stones standing proud of the face, so the wall reads as laid by hand.
        n = len(plan)
        for k in range(12):
            i = (k * 5 + seed) % n
            x, y = grown(plan, 0.02)[i]
            if y < front + 0.3 and abs(x) < width / 2 + 0.7:
                continue
            z = rng.uniform(0.35, seam - 0.45)
            kit.box(x, y, z, rng.uniform(0.35, 0.6), rng.uniform(0.35, 0.6), rng.uniform(0.2, 0.34), 'stone')
    thatch_roof(kit, plan, wall, rise, ridge, overhang, 4 if lod == 0 else 2)
    return kit


def hut_straight(mats, lod):
    """Four corners barely rounded."""
    return fieldstone_hut(mats, lod, seed=401, radii=(0.5, 0.35, 0.6, 0.45), ridge=1.9, rise=1.95)


def hut_apse(mats, lod):
    """One end straight, the other a curve; mud over the upper courses."""
    return fieldstone_hut(mats, lod, seed=411, radii=(0.4, 2.0, 2.1, 0.5), ridge=1.4, rise=2.1, mud=1.35)


def hut_oval(mats, lod):
    """Both ends curved."""
    return fieldstone_hut(mats, lod, seed=421, radii=(1.9, 2.1, 1.8, 2.05), ridge=0.9, rise=2.2, overhang=0.46)


def store_round(mats, lod):
    """A round store: the same wall in a ring, a small raised door and a steep cap of straw. Kept round for the
    game's sake; no store of the period is securely known."""
    return fieldstone_hut(mats, lod, seed=431, radii=(1.6,) * 4, w=3.2, d=3.2, wall=2.35, rise=1.75, ridge=0.12,
                          door=(0.66, 0.95), overhang=0.42)


def sun_house(mats, lod):
    """The small stone house with a roof of straw that Cieza makes the beginning of Cusco. The huts' own masonry, a
    little larger and higher; its size and plan are the game's."""
    return fieldstone_hut(mats, lod, seed=441, radii=(0.45, 0.45, 0.4, 0.5), w=7.0, d=4.8, wall=2.9, rise=2.35,
                          ridge=2.1, door=(1.2, 2.0), overhang=0.55)


ASSETS = {
    'house': house,
    'house_earth': house_earth,
    'qollqa': qollqa,
    'ramada': ramada,
    'shrine': shrine,
    'hut_works': hut_works,
    'kancha_wall': kancha_wall,
    'hut_straight': hut_straight,
    'hut_apse': hut_apse,
    'hut_oval': hut_oval,
    'store_round': store_round,
    'sun_house': sun_house,
}


def main():
    ak.run_kit(
        kit=KIT,
        materials=MATERIALS,
        tile=TILE,
        assets=ASSETS,
        budgets={},
        confidence=CONFIDENCE,
        sources=[
            'docs/historia/arquitectura.md',
            'docs/design/tambotoco-model-mission.md',
            'docs/design/art-direction.md',
            'docs/historia/campanas/tambotoco.md',
        ],
        collision='tambotocoBlockers in src/model/defs/tambotocoCity.ts',
        export_dir=EXPORT_DIR,
        game_dir=GAME_DIR,
        source_blend=SOURCE_BLEND,
        tint_sets={'flat': ('earth',), 'earth': ('earth',), 'dark': ('dark', 'wood')},
    )


if __name__ == '__main__':
    main()
