"""Build the Caral prop kit as LOD0/LOD1 GLBs.

Two families: the granodiorite outcrop that replaces the primitive quarry node, and the household
props of an Áspero base (hearth, drying rack, basket, gourds, bench, windbreak, cotton) plus the
loom (`loom`) shared with the Andean sets and the supply crate and barrel (`crate`, `barrel`) of the
post-1532 camps. The dossier documents the shicra baskets, the
cotton and gourd crops, the mates used as net floats and the stone-heated cooking pits; the shapes and
the arrangement are assumptions (issue 393). The loom follows the textile tradition documented for
Paracas, Wari and the Inca (`docs/historia/tecnologias.md`); the frame is the same four-post
abstraction the Tambotoco yard draws procedurally (`src/rendering/aylluKit.ts`), so both read as the
same object. It is a frame loom shorthand, not a reconstruction of a waist-tensioned backstrap loom.
The crate and barrel dress the colonial and republican camps and the 1780 rebel camp: `tupac_amaru.md`
documents the provisioning (`avituallamiento`), and `lima.md`, `independencia.md` and `real_felipe.md`
document the camps, while the coopered barrel and the nailed crate are assumed forms (no source describes
a campaign crate).

Game-safe output: shared architecture materials (``MAT-Arch_Stone``/``_Wood``/``_CaneMat``),
world-scale box-projected UVs, a COLOR_0 grime tint plus a per-piece tone, Principled BSDF only, no
textures. Units are game units; +Z up in Blender, exported Y-up; pivot at the footprint centre,
ground level.

Run from the repository root:
  blender --background --python scripts/blender/build_caral_props_kit.py -- [--only=hearth,basket]
"""

import argparse
import json
import math
import os
import random
import shutil
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_caral_architecture_kit as arch_kit  # noqa: E402  (shared materials, UVs, export)

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
EXPORT_DIR = os.path.join(ROOT, 'art-src', 'blender', 'exports', 'caral', 'props')
GAME_DIR = os.path.join(ROOT, 'src', 'assets', 'props', 'caral')
SOURCE_BLEND = os.path.join(ROOT, 'art-src', 'blender', 'scenes', 'caral_props_kit.blend')

# Per-piece triangle budgets: small scenery, not buildings.
BUDGETS = {
    'granodiorite': (1500, 400),
    'hearth': (600, 180),
    'drying_rack': (650, 200),
    'basket': (420, 130),
    'gourd': (380, 150),
    'bench': (420, 130),
    'windbreak': (560, 180),
    'cotton': (400, 120),
    'loom': (650, 220),
    'crate': (420, 180),
    'barrel': (340, 150),
    'fishing_net': (950, 340),
    'shell_pile': (700, 200),
}

CONFIDENCE = {
    'granodiorite': 'inferred',
    'hearth': 'documented',
    'drying_rack': 'assumed',
    'basket': 'inferred',
    'gourd': 'inferred',
    'bench': 'assumed',
    'windbreak': 'assumed',
    'cotton': 'documented',
    'loom': 'inferred',
    'crate': 'assumed',
    'barrel': 'assumed',
    'fishing_net': 'inferred',
    'shell_pile': 'inferred',
}

# COLOR_0 tone per piece: a shared palette still reads as ash-dark stone, raw cotton or a pale gourd.
TINTS = {
    'granodiorite': (1.0, 1.0, 1.0),
    'hearth': {'MAT-Arch_Stone': (0.78, 0.74, 0.7), 'MAT-Arch_Wood': (0.72, 0.66, 0.6)},
    'drying_rack': (1.0, 1.0, 1.0),
    'basket': (1.0, 1.0, 1.0),
    'gourd': {'MAT-Arch_PlasterWhite': (0.93, 0.95, 0.66)},
    'bench': (1.0, 1.0, 1.0),
    'windbreak': (1.0, 1.0, 1.0),
    'cotton': {'MAT-Arch_PlasterWhite': (1.0, 0.99, 0.95)},
    # A dyed panel on pale timber; the set tint shifts the cloth again (ochre Inca, warm Paracas).
    'loom': {
        'MAT-Arch_PlasterWhite': (0.82, 0.5, 0.38),
        'MAT-Arch_Wood': (0.95, 0.9, 0.82),
        'MAT-Arch_CaneMat': (0.9, 0.82, 0.68),
    },
    'crate': {'MAT-Arch_Wood': (0.98, 0.9, 0.78)},
    # Dark hoops over warm staves; the cane tile at this size reads as a bound band, not woven matting.
    'barrel': {'MAT-Arch_Wood': (0.93, 0.78, 0.6), 'MAT-Arch_CaneMat': (0.34, 0.33, 0.31)},
    # Undyed cotton cord, pale yellow mate floats, grey beach cobbles as sinkers.
    'fishing_net': {
        'MAT-Arch_PlasterWhite': (0.5, 0.46, 0.39),
        'MAT-Arch_Wood': (0.85, 0.78, 0.68),
        'MAT-Arch_Stone': (0.8, 0.8, 0.82),
        'MAT-Arch_CaneMat': (1.0, 0.82, 0.48),
    },
    # Bleached machas over a dark ash-and-sand core, with the blue-black choro zapato valves.
    'shell_pile': {
        'MAT-Arch_PlasterWhite': (1.0, 0.97, 0.92),
        'MAT-Arch_Stone': (0.42, 0.4, 0.46),
        'MAT-Arch_Earth': (0.48, 0.44, 0.4),
    },
}

# The household pieces are 0.2-1.2 m tall: the shared tiles are re-scaled so the weave, grain and
# stone read at that size instead of showing a coarse crop of a 2 m texture.
HOUSEHOLD_TILE = {
    'MAT-Arch_Stone': 1.5,
    'MAT-Arch_Wood': 0.7,
    'MAT-Arch_CaneMat': 0.8,
    'MAT-Arch_PlasterWhite': 1.1,
}

# A crate is a set of broad flat boards: the grain tile is stretched so it does not read as bark or wicker at
# this size, while the heavier barrel keeps the shared wood scale.
TILE_BY_ASSET = {
    'crate': {**HOUSEHOLD_TILE, 'MAT-Arch_Wood': 2.4},
}

SOURCES = ['docs/historia/campanas/caral.md', 'docs/historia/civilizaciones/caral.md']
# The loom is not an Áspero household piece: it enters the Andean sets, so its provenance is the textile
# tradition, not the Caral dossier.
LOOM_SOURCES = [
    'docs/historia/tecnologias.md',
    'docs/historia/atuendos.md',
    'docs/historia/civilizaciones/paracas.md',
    'docs/historia/civilizaciones/wari.md',
    'docs/historia/campanas/cusco_1536.md',
    'docs/historia/campanas/vilcabamba.md',
]
# The supply pieces are not Áspero household goods either: they dress the post-1532 camps, so their
# provenance is the campaign logistics (provisioning, sieges), not the Caral dossier.
CAMP_SOURCES = [
    'docs/historia/campanas/tupac_amaru.md',
    'docs/historia/campanas/lima.md',
    'docs/historia/campanas/independencia.md',
    'docs/historia/campanas/real_felipe.md',
]


def parse_args():
    argv = sys.argv[sys.argv.index('--') + 1 :] if '--' in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument('--only', default='')
    return parser.parse_args(argv)


# ------------------------------------------------------------------------ helpers


def prim(bm, tmp, mat, matrix):
    """Copy a temp bmesh into ``bm`` under a transform, with the material index on every face."""
    for v in tmp.verts:
        v.co = matrix @ v.co
    vmap = {v: bm.verts.new(v.co) for v in tmp.verts}
    for f in tmp.faces:
        bm.faces.new([vmap[v] for v in f.verts]).material_index = mat
    tmp.free()


def timber(bm, base, top, r0, r1, sides, mat):
    """Round timber between two points: posts, rails, cords and firewood."""
    a, b = Vector(base), Vector(top)
    d = b - a
    if d.length < 1e-4:
        return
    tmp = bmesh.new()
    bmesh.ops.create_cone(tmp, cap_ends=True, cap_tris=False, segments=sides, radius1=r0, radius2=r1,
                          depth=d.length)
    m = Matrix.Translation(a + d * 0.5) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    prim(bm, tmp, mat, m)


def cone(bm, center, r0, r1, height, sides, mat):
    """Upright tapered solid (baskets, gourds)."""
    tmp = bmesh.new()
    bmesh.ops.create_cone(tmp, cap_ends=True, cap_tris=False, segments=sides, radius1=r0, radius2=r1,
                          depth=height)
    prim(bm, tmp, mat, Matrix.Translation(center))


def ball(bm, center, radii, segs, rings, jitter, seed, mat):
    arch_kit.blob(bm, center, radii, segs, rings, jitter, seed, mat)


# ------------------------------------------------------------------------ pieces


def granodiorite(mats, lod):
    """Low, fractured granodiorite outcrop with a few loose blocks around the base."""
    bm = bmesh.new()
    stone = 0
    # (x, y, z, rx, ry, rz, seed) in game metres; z is up in Blender.
    chunks = [
        (-1.4, -0.7, 0.5, 1.55, 1.25, 0.95, 1),
        (0.2, -1.0, 0.45, 1.45, 1.15, 0.9, 2),
        (1.5, 0.4, 0.55, 1.65, 1.35, 1.0, 3),
        (-0.3, 1.2, 0.4, 1.55, 1.15, 0.85, 4),
        (1.2, -1.2, 0.3, 1.0, 0.9, 0.7, 5),
    ]
    loose = [
        (-2.4, 0.4, 0.25, 0.55, 0.5, 0.4, 11),
        (2.5, 0.8, 0.2, 0.45, 0.4, 0.35, 12),
        (0.4, 2.0, 0.25, 0.5, 0.45, 0.4, 13),
        (-0.8, -2.0, 0.2, 0.4, 0.35, 0.3, 14),
        (2.2, -1.8, 0.18, 0.35, 0.3, 0.25, 15),
    ]
    if lod == 1:
        chunks = [chunks[0], chunks[2], chunks[3]]
        loose = [loose[1]]
    for x, y, z, rx, ry, rz, seed in [*chunks, *loose]:
        ball(bm, (x, y, z), (rx, ry, rz), 7 if lod == 0 else 5, 4 if lod == 0 else 3, 0.28, seed, stone)
    return bm, [mats['stone']]


def hearth(mats, lod):
    """Stone-ringed hearth: burnt stones, ash bed and the last firewood (pachamanca pits are documented;
    the ring form is inferred)."""
    bm = bmesh.new()
    stone, wood = 0, 1
    rng = random.Random(31)
    ball(bm, (0, 0, 0.02), (0.44, 0.44, 0.03), 10 if lod == 0 else 7, 3, 0.04, 1, stone)
    ring = 9 if lod == 0 else 5
    for i in range(ring):
        a = i / ring * math.tau + rng.uniform(-0.1, 0.1)
        r = 0.5 + rng.uniform(-0.02, 0.03)
        ball(
            bm,
            (math.cos(a) * r, math.sin(a) * r, 0.07),
            (rng.uniform(0.09, 0.13), rng.uniform(0.08, 0.12), rng.uniform(0.07, 0.1)),
            6 if lod == 0 else 4,
            3,
            0.3,
            10 + i,
            stone,
        )
    logs = 3 if lod == 0 else 2
    for k in range(logs):
        a = (k / logs) * math.tau + 0.4
        z = 0.08 + k * 0.035
        timber(
            bm,
            (-math.cos(a) * 0.32, -math.sin(a) * 0.32, z),
            (math.cos(a) * 0.32, math.sin(a) * 0.32, z + 0.02),
            0.045,
            0.032,
            6 if lod == 0 else 4,
            wood,
        )
    return bm, [mats['stone'], mats['wood']]


def drying_rack(mats, lod):
    """Fish drying rack: four forked posts, a cane net and the catch hanging under it (Áspero's dried
    anchovy is documented; the rack itself is a plausible reconstruction)."""
    bm = bmesh.new()
    wood, cane = 0, 1
    rng = random.Random(32)
    posts = 4 if lod == 0 else 2
    for k in range(posts):
        sx = -1 if k % 2 == 0 else 1
        sz = -1 if k < 2 else 1
        base = (sx * 0.56, sz * 0.22, -0.04)
        top = (sx * 0.62, sz * 0.26, 1.0 + rng.uniform(-0.03, 0.03))
        timber(bm, base, top, 0.05, 0.035, 6 if lod == 0 else 4, wood)
    rails = 2 if lod == 0 else 1
    for k in range(rails):
        z = 0.99 - k * 0.0
        sz = -1 if k == 0 else 1
        timber(bm, (-0.64, sz * 0.26, z), (0.64, sz * 0.26, z), 0.035, 0.035, 5 if lod == 0 else 4, wood)
    arch_kit.box(bm, (0, 0, 0.86), (1.2, 0.5, 0.025), cane)
    fish = 4 if lod == 0 else 2
    for k in range(fish):
        x = -0.42 + (k / max(1, fish - 1)) * 0.84 if fish > 1 else 0.0
        ball(bm, (x, rng.uniform(-0.08, 0.08), 0.76), (0.055, 0.025, 0.11), 6, 3, 0.12, 40 + k, cane)
    return bm, [mats['wood'], mats['cane']]


def basket(mats, lod):
    """Fibre basket with a few gathered stones. Shicra bags are documented as construction fill
    (stones in a reed net); the domestic container is an inferred use of the same craft."""
    bm = bmesh.new()
    cane, stone = 0, 1
    sides = 12 if lod == 0 else 8
    cone(bm, (0, 0, 0.16), 0.17, 0.25, 0.32, sides, cane)
    cone(bm, (0, 0, 0.33), 0.27, 0.27, 0.045, sides, cane)
    rng = random.Random(33)
    stones = 5 if lod == 0 else 2
    for k in range(stones):
        a = (k / stones) * math.tau + rng.uniform(-0.3, 0.3)
        r = rng.uniform(0.02, 0.14)
        ball(
            bm,
            (math.cos(a) * r, math.sin(a) * r, 0.35 + rng.uniform(0, 0.04)),
            (rng.uniform(0.06, 0.09), rng.uniform(0.05, 0.08), rng.uniform(0.04, 0.07)),
            5 if lod == 0 else 4,
            3,
            0.25,
            50 + k,
            stone,
        )
    return bm, [mats['cane'], mats['stone']]


def gourd(mats, lod):
    """Gourds and mates: the dossier documents calabaza as a crop and mates as net floats; the cut
    bowl is an inferred household use, so the piece is `inferred`."""
    bm = bmesh.new()
    shell, wood = 0, 1
    ball(bm, (0, 0, 0.1), (0.15, 0.14, 0.11), 8 if lod == 0 else 6, 4 if lod == 0 else 3, 0.12, 60, shell)
    ball(bm, (0.21, 0.05, 0.075), (0.1, 0.09, 0.08), 7 if lod == 0 else 5, 3, 0.12, 61, shell)
    if lod == 0:
        ball(bm, (-0.18, 0.09, 0.06), (0.08, 0.08, 0.065), 6, 3, 0.14, 62, shell)
    # cut mate bowl: a squat ring of fibre with a dark hollow read from the rim. It is the far corner
    # of the footprint, so LOD1 keeps it to avoid a pop when the base switches at 30 units.
    cone(bm, (-0.02, -0.2, 0.045), 0.11, 0.13, 0.09, 8 if lod == 0 else 6, shell)
    if lod == 0:
        timber(bm, (0.02, -0.2, 0.08), (0.02, -0.2, 0.15), 0.018, 0.014, 4, wood)
    timber(bm, (0.02, 0.0, 0.17), (0.05, 0.02, 0.28), 0.02, 0.012, 4, wood)
    return bm, [mats['plaster_early'], mats['wood']]


def bench(mats, lod):
    """Dressed-stone bench beside a dwelling (no direct source; plausible furnishing)."""
    bm = bmesh.new()
    stone = 0
    if lod == 0:
        arch_kit.bevel_box(bm, (0, 0, 0.33), (1.0, 0.34, 0.1), stone, offset=0.03, jitter=0.008, seed=70)
        for x in (-0.32, 0.32):
            arch_kit.bevel_box(bm, (x, 0, 0.14), (0.2, 0.26, 0.26), stone, offset=0.02, jitter=0.01, seed=71)
    else:
        arch_kit.box(bm, (0, 0, 0.33), (1.0, 0.34, 0.12), stone)
        arch_kit.box(bm, (0, 0, 0.14), (0.5, 0.26, 0.28), stone)
    return bm, [mats['stone']]


def windbreak(mats, lod):
    """Reed windbreak behind a dwelling: three forked posts and a woven cane panel (juncus and caña
    brava are documented materials; the screen is assumed)."""
    bm = bmesh.new()
    wood, cane = 0, 1
    rng = random.Random(34)
    posts = 3 if lod == 0 else 2
    for k in range(posts):
        x = -0.52 + (k / max(1, posts - 1)) * 1.04
        timber(bm, (x, rng.uniform(-0.03, 0.03), -0.05), (x * 1.02, 0.02, 1.05), 0.05, 0.035, 5, wood)
    panels = 4 if lod == 0 else 2
    for k in range(panels):
        x = -0.45 + (k / max(1, panels - 1)) * 0.9
        z = 0.52 + rng.uniform(-0.02, 0.02)
        arch_kit.box(bm, (x, 0.03, z), (0.32, 0.03, 0.72), cane)
    timber(bm, (-0.58, 0.02, 1.02), (0.58, 0.02, 1.02), 0.035, 0.035, 4 if lod == 0 else 3, wood)
    return bm, [mats['wood'], mats['cane']]


def cotton(mats, lod):
    """Ginned cotton on a cane mat with the spindle: cotton is one of the documented crops and the
    fibre that paid for the valley's exchange."""
    bm = bmesh.new()
    cane, boll, wood = 0, 1, 2
    arch_kit.box(bm, (0, 0, 0.02), (0.72, 0.46, 0.03), cane)
    rng = random.Random(35)
    bolls = 6 if lod == 0 else 3
    for k in range(bolls):
        x = -0.24 + (k % 3) * 0.24 + rng.uniform(-0.04, 0.04)
        z = -0.08 + (k // 3) * 0.18 + rng.uniform(-0.03, 0.03)
        ball(bm, (x, z, 0.11), (0.1, 0.09, 0.075), 6 if lod == 0 else 4, 3, 0.18, 80 + k, boll)
    timber(bm, (0.3, 0.2, 0.03), (0.42, 0.26, 0.34), 0.016, 0.01, 4, wood)
    return bm, [mats['cane'], mats['plaster_early'], mats['wood']]


def loom(mats, lod):
    """Frame loom: four posts, two beams and a hanging panel with its warp. The textile tradition is
    documented for Paracas, Wari and the Inca; the four-post frame is an abstraction (a backstrap loom is
    waist-tensioned and a ground loom is staked horizontally), not a survey of a specific loom."""
    bm = bmesh.new()
    wood, cane, cloth = 0, 1, 2
    sides = 6 if lod == 0 else 4
    for ox in (-0.42, 0.42):
        for oz in (-0.3, 0.3):
            timber(bm, (ox, oz, -0.04), (ox, oz, 1.12), 0.045, 0.038, sides, wood)
    timber(bm, (-0.48, 0, 1.08), (0.48, 0, 1.08), 0.04, 0.04, sides, wood)
    timber(bm, (-0.48, 0, 0.42), (0.48, 0, 0.42), 0.035, 0.035, sides, wood)
    # Hanging cloth and its two woven bands; the warp runs from the top beam to the cloth's top edge.
    arch_kit.box(bm, (0, 0.03, 0.63), (0.72, 0.03, 0.42), cloth)
    arch_kit.box(bm, (0, 0.0, 0.55), (0.72, 0.01, 0.055), cane)
    if lod == 0:
        arch_kit.box(bm, (0, 0.0, 0.72), (0.72, 0.01, 0.055), cane)
    threads = 8 if lod == 0 else 3
    for k in range(threads):
        x = -0.3 + (k / max(1, threads - 1)) * 0.6
        timber(bm, (x, 0.02, 0.85), (x, 0.02, 1.06), 0.008, 0.008, 4, cane)
    timber(bm, (-0.38, 0.03, 0.9), (0.38, 0.03, 0.9), 0.018, 0.018, 4, wood)
    return bm, [mats['wood'], mats['cane'], mats['plaster_early']]


def crate(mats, lod):
    """Supply crate: four corner posts, plank sides and a nailed lid. `tupac_amaru.md` documents the
    provisioning; the crate itself is an assumed form (no source describes a campaign crate)."""
    bm = bmesh.new()
    wood = 0
    w, d, h = 0.66, 0.52, 0.46
    for x in (-w / 2 + 0.028, w / 2 - 0.028):
        for y in (-d / 2 + 0.028, d / 2 - 0.028):
            timber(bm, (x, y, 0.0), (x, y, h), 0.03, 0.028, 4, wood)
    levels = 3 if lod == 0 else 2
    for k in range(levels):
        z = 0.11 + k * (h - 0.22) / max(1, levels - 1)
        arch_kit.box(bm, (0, -d / 2, z), (w - 0.056, 0.024, 0.14), wood)
        arch_kit.box(bm, (0, d / 2, z), (w - 0.056, 0.024, 0.14), wood)
        arch_kit.box(bm, (-w / 2, 0, z), (0.024, d - 0.056, 0.14), wood)
        arch_kit.box(bm, (w / 2, 0, z), (0.024, d - 0.056, 0.14), wood)
    # Closed lid, two boards meeting at the centre line with a batten across each half.
    arch_kit.box(bm, (0, -d * 0.25, h + 0.016), (w + 0.035, d * 0.49, 0.028), wood)
    arch_kit.box(bm, (0, d * 0.25, h + 0.016), (w + 0.035, d * 0.49, 0.028), wood)
    if lod == 0:
        for y in (-d * 0.27, d * 0.27):
            arch_kit.box(bm, (0, y, h + 0.038), (w * 0.9, 0.05, 0.022), wood)
    return bm, [mats['wood']]


def barrel(mats, lod):
    """Bound supply barrel: bulging staves with two hoops and a lid. The provisioning is documented for the
    1780 campaign; the coopered form is assumed, and the hoops reuse the cane band tinted dark."""
    bm = bmesh.new()
    wood, hoop = 0, 1
    segs = 12 if lod == 0 else 8
    h = 0.72
    r0, r_bulge, r1 = 0.19, 0.235, 0.185
    split = h * 0.46
    arch_kit.band(bm, r0, 0.0, r_bulge, split, segs, None, 0.0, wood, True)
    arch_kit.band(bm, r_bulge, split, r1, h, segs, None, 0.0, wood, True)
    arch_kit.band(bm, r0 + 0.006, 0.0, r0 + 0.006, 0.03, segs, None, 0.0, wood, False)
    cone(bm, (0, 0, h - 0.012), r1, r1, 0.026, segs, wood)
    if lod == 0:
        cone(bm, (0, 0, 0.02), r0, r0, 0.04, segs, wood)
    for z, r in ((0.1, r0 + 0.026), (0.5, r1 + 0.036)):
        arch_kit.band(bm, r, z, r, z + 0.055, segs, None, 0.0, hoop, False)
    return bm, [mats['wood'], mats['cane']]


def fishing_net(mats, lod):
    """A cotton fishing net hung to dry on a line between two forked posts, mate floats along its head
    rope and beach-cobble sinkers along its foot, with a second net heaped on the sand. Áspero's nets of
    cotton, stone weights and mate floats are documented (caral.md, *Áspero, la ciudad pesquera*); drying them
    on a line on the beach is an inferred use, so the piece is `inferred`."""
    bm = bmesh.new()
    cord, wood, stone, gourd = 0, 1, 2, 3
    rng = random.Random(41)
    half = 1.2
    top = 1.02
    sag = 0.07
    sides = 5 if lod == 0 else 4

    def head(t):
        return top - sag * math.sin(math.pi * t)

    def foot(t):
        # The foot rope hangs lower in the middle, where the net bags towards the sand.
        return 0.2 - 0.1 * math.sin(math.pi * t)

    for sx in (-1, 1):
        x = sx * (half + 0.06)
        timber(bm, (x, 0.0, -0.05), (x + sx * 0.04, 0.0, top + 0.12), 0.045, 0.032, sides, wood)
        if lod == 0:
            # The fork that holds the line.
            timber(bm, (x + sx * 0.04, 0.0, top + 0.08), (x + sx * 0.1, 0.0, top + 0.22), 0.02, 0.014, 4, wood)
    segs = 6 if lod == 0 else 3
    for k in range(segs):
        t0, t1 = k / segs, (k + 1) / segs
        x0, x1 = -half + t0 * 2 * half, -half + t1 * 2 * half
        timber(bm, (x0, 0.0, head(t0)), (x1, 0.0, head(t1)), 0.022, 0.022, 4, cord)
        timber(bm, (x0, 0.01, foot(t0)), (x1, 0.01, foot(t1)), 0.02, 0.02, 4, cord)
    # Diamond mesh: two sets of diagonal cords between the head and the foot rope.
    lines = 12 if lod == 0 else 5
    run = 0.55
    for k in range(lines + 1):
        for d in (-1, 1):
            t_top = k / lines
            t_bot = t_top + d * run / (2 * half)
            if not 0.0 <= t_bot <= 1.0:
                continue
            x0 = -half + t_top * 2 * half
            x1 = -half + t_bot * 2 * half
            # Thicker than a real cord: at the RTS camera a true-to-scale mesh vanishes into the sand.
            r = 0.016 if lod == 0 else 0.024
            timber(bm, (x0, 0.0, head(t_top)), (x1, 0.0, foot(t_bot)), r, r, 3, cord)
    # Mate floats strung along the head rope.
    floats = 6 if lod == 0 else 3
    for k in range(floats):
        t = (k + 0.5) / floats
        ball(bm, (-half + t * 2 * half, 0.0, head(t) + 0.01), (0.08, 0.07, 0.07), 7 if lod == 0 else 5, 4, 0.1,
             140 + k, gourd)
    # Beach-cobble sinkers along the foot rope, resting on the sand.
    sinkers = 7 if lod == 0 else 3
    for k in range(sinkers):
        t = (k + 0.5) / sinkers
        x = -half + t * 2 * half + rng.uniform(-0.04, 0.04)
        ball(bm, (x, 0.02, max(0.05, foot(t) - 0.06)), (0.07, 0.06, 0.05), 5 if lod == 0 else 4, 3, 0.25, 160 + k,
             stone)
    # A second net heaped on the sand in front, its floats showing on top.
    ball(bm, (0.3, 0.6, 0.04), (0.5, 0.3, 0.08), 9 if lod == 0 else 6, 4 if lod == 0 else 3, 0.32, 170, cord)
    if lod == 0:
        ball(bm, (0.0, 0.72, 0.03), (0.3, 0.2, 0.05), 7, 3, 0.3, 171, cord)
        for k in range(3):
            ball(bm, (0.05 + k * 0.25, 0.58 + rng.uniform(-0.1, 0.1), 0.11), (0.075, 0.065, 0.06), 6, 3, 0.1,
                 180 + k, gourd)
    return bm, [mats['plaster_early'], mats['wood'], mats['stone'], mats['cane']]


def shell_pile(mats, lod):
    """A heap of discarded shells on the beach: the pale machas and the blue-black choro zapato valves of
    Áspero's documented diet over a low mound of ash and sand (caral.md). The heap itself is an inferred
    form of the middens the excavations describe."""
    bm = bmesh.new()
    shell, dark, core = 0, 1, 2
    rng = random.Random(42)
    ball(bm, (0, 0, 0.02), (0.5, 0.42, 0.2), 10 if lod == 0 else 7, 4 if lod == 0 else 3, 0.14, 190, core)
    count = 40 if lod == 0 else 10
    for k in range(count):
        a = rng.uniform(0, math.tau)
        r = math.sqrt(rng.uniform(0, 1)) * 0.5
        x, y = math.cos(a) * r, math.sin(a) * r * 0.82
        # On the mound's surface: higher towards the centre.
        z = 0.02 + 0.19 * max(0.0, 1 - (r / 0.5) ** 2) + 0.015
        choro = k % 3 == 0
        size = rng.uniform(0.06, 0.085) if not choro else rng.uniform(0.07, 0.1)
        ball(
            bm,
            (x, y, z),
            (size, size * (0.55 if choro else 0.8), 0.018),
            5 if lod == 0 else 4,
            2,
            0.12,
            200 + k,
            dark if choro else shell,
        )
    return bm, [mats['plaster_early'], mats['stone'], mats['earth']]


ASSETS = {
    'granodiorite': granodiorite,
    'hearth': hearth,
    'drying_rack': drying_rack,
    'basket': basket,
    'gourd': gourd,
    'bench': bench,
    'windbreak': windbreak,
    'cotton': cotton,
    'loom': loom,
    'crate': crate,
    'barrel': barrel,
    'fishing_net': fishing_net,
    'shell_pile': shell_pile,
}


def build_object(asset, lod, mats):
    arch_kit.LEDGES[:] = [0.0]
    bm, materials = ASSETS[asset](mats, lod)
    used = sorted({f.material_index for f in bm.faces})
    remap = {old: new for new, old in enumerate(used)}
    for f in bm.faces:
        f.material_index = remap[f.material_index]
    kept = [materials[i] for i in used]
    bm.normal_update()
    arch_kit.assign_uvs(bm, kept, None if asset == 'granodiorite' else TILE_BY_ASSET.get(asset, HOUSEHOLD_TILE))
    mesh = bpy.data.meshes.new(f'GEO-Props_{asset}_LOD{lod}')
    bm.to_mesh(mesh)
    bm.free()
    for mat in kept:
        mesh.materials.append(mat)
    arch_kit.tint(mesh, TINTS[asset])
    obj = bpy.data.objects.new(mesh.name, mesh)
    col = bpy.data.collections.get(f'COL-Props_{asset}') or bpy.data.collections.new(f'COL-Props_{asset}')
    if col.name not in bpy.context.scene.collection.children:
        bpy.context.scene.collection.children.link(col)
    col.objects.link(obj)
    return obj


def main():
    args = parse_args()
    only = [a for a in args.only.split(',') if a] or list(ASSETS)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mats = arch_kit.build_materials()
    os.makedirs(GAME_DIR, exist_ok=True)
    failures = []
    for asset in only:
        manifest = {
            'asset_id': f'caral_{asset}',
            'source_scene': 'scenes/caral_props_kit.blend',
            'script': 'scripts/blender/build_caral_props_kit.py',
            'scale': 1.0,
            'up': 'Y',
            'front': '+Z',
            'pivot': 'footprint centre at ground level',
            'confidence': CONFIDENCE[asset],
            'sources': CAMP_SOURCES if asset in ('crate', 'barrel') else LOOM_SOURCES if asset == 'loom' else SOURCES,
            'budget': {'LOD0': BUDGETS[asset][0], 'LOD1': BUDGETS[asset][1]},
            'reviewed': False,
            'lods': {},
        }
        for lod in (0, 1):
            obj = build_object(asset, lod, mats)
            info = arch_kit.stats(obj)
            file = f'caral_{asset}_lod{lod}.glb'
            path = os.path.join(EXPORT_DIR, file)
            arch_kit.export_glb(obj, path)
            shutil.copy2(path, os.path.join(GAME_DIR, file))
            info['file'] = file
            info['bytes'] = os.path.getsize(path)
            manifest['lods'][f'LOD{lod}'] = info
            budget = BUDGETS[asset][lod]
            if info['triangles'] > budget:
                failures.append(f'{asset} LOD{lod}: {info["triangles"]} > {budget}')
            print(
                f'PROP {asset} LOD{lod} tris={info["triangles"]} calls={info["draw_calls"]} '
                f'size={info["bounds"]["size"]} bytes={info["bytes"]}'
            )
        with open(os.path.join(EXPORT_DIR, f'caral_{asset}_manifest.json'), 'w') as fh:
            json.dump(manifest, fh, indent=2)
            fh.write('\n')
    os.makedirs(os.path.dirname(SOURCE_BLEND), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=SOURCE_BLEND, compress=True)
    if failures:
        raise SystemExit('over budget: ' + '; '.join(failures))


if __name__ == '__main__':
    main()
