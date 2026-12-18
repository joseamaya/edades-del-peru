"""Build the Caral vegetation kit for the game (art-direction.md §7) as LOD0/LOD1 GLBs.

Species and zones come from the dossier (docs/historia/campanas/caral.md): huarango (Prosopis,
used by the game's ``algarrobo`` tree variant), riverbank willow (``sauce``), caña brava, carrizo
and totora; and the achupalla (Tillandsia), the grey-red bromeliad of the dunes and hills round the
city (Shady 2006: a terrace "covered by dunes with red bromeliads"). Shapes follow the vertical-slice diorama (scripts/blender/build_caral_slice.py) but are
cut down to the per-species triangle budgets, with game-safe materials: Principled BSDF only,
flat colours or a small generated leaf texture (alpha-masked), per-card tint in COLOR_0 and
crown-aware custom normals so the cards shade as one volume.

Units are game units (a person is 1.86); +Z up in Blender, exported Y-up; origin at the trunk base.

Run from the repository root:
  blender --background --python scripts/blender/build_caral_vegetation_kit.py -- [--only=huarango,sauce]
  yarn art:models --only=caral_huarango_lod0,...   (meshopt geometry)

The tree forms (huarango, huarango_b, huarango_c, sauce, sauce_b) carry their own bark and leaf textures,
so they also go to WebP (LOD1 textures halved to 128 px; the chilca and pájaro bobo shrubs to 64 px) to stay inside the kit budget (check-dist):
  npx gltf-transform resize IN OUT --width 128 --height 128      (LOD1 only)
  npx gltf-transform webp IN OUT --quality 88
  npx gltf-transform meshopt IN OUT                              (webp drops the meshopt extension)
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
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_caral_slice as slice_kit  # noqa: E402  (shared kit helpers and palette)

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
EXPORT_DIR = os.path.join(ROOT, 'art-src', 'blender', 'exports', 'caral', 'vegetation')
GAME_DIR = os.path.join(ROOT, 'src', 'assets', 'vegetation', 'caral')
SOURCE_BLEND = os.path.join(ROOT, 'art-src', 'blender', 'scenes', 'caral_vegetation_kit.blend')

PAL = slice_kit.PAL
V = slice_kit.V

# Per-species triangle budgets from docs/design/art-direction.md §7 (LOD0, LOD1).
BUDGETS = {
    'huarango': (1500, 400),
    'huarango_b': (1500, 400),
    'huarango_c': (1500, 400),
    'sauce': (1200, 350),
    'sauce_b': (1200, 350),
    'cana_brava': (600, 150),
    'carrizo': (400, 120),
    'totora': (400, 120),
    'pacae': (1100, 320),
    'achupalla': (400, 120),
    # Low valley scrub, drawn by the ground-cover instancer in the hundreds: kept light.
    'chilca': (700, 220),
    'pajaro_bobo': (800, 240),
}

# The provenance gate: species and zones come from the dossier; the pacae shrub itself is a
# reconstruction of a documented crop, so it is the only piece labelled `inferred`.
CONFIDENCE = {
    'huarango': 'documented',
    'huarango_b': 'documented',
    'huarango_c': 'documented',
    'sauce': 'documented',
    'sauce_b': 'documented',
    'cana_brava': 'documented',
    'carrizo': 'documented',
    'totora': 'documented',
    'pacae': 'inferred',
    # The plant and its dunes are documented; the clump of rosettes is a reconstruction.
    'achupalla': 'inferred',
    # The monte ribereño and its scrub are documented (Shady); these two species are the riparian scrub
    # of today's coastal valleys, so the choice of plant is a reconstruction.
    'chilca': 'inferred',
    'pajaro_bobo': 'inferred',
}
SOURCES = ['docs/historia/campanas/caral.md', 'docs/historia/civilizaciones/caral.md']


def parse_args():
    argv = sys.argv[sys.argv.index('--') + 1 :] if '--' in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument('--only', default='')
    return parser.parse_args(argv)


# ----------------------------------------------------------------------- materials


def leaf_texture(name, size, leaflets, elongation, rim, seed, lobes=0.0):
    """Leaf-cluster atlas: jittered grid of leaflets inside a disc, RGB tone, A = cut-out. ``lobes`` cuts
    the disc into an irregular sprig outline, so a crown's edge reads as leaves rather than coins."""
    rng = random.Random(seed)
    phases = [rng.uniform(0, math.tau) for _ in range(3)]
    cells = leaflets
    pts = {}
    for gy in range(cells):
        for gx in range(cells):
            pts[(gx, gy)] = ((gx + 0.15 + rng.random() * 0.7) / cells, (gy + 0.15 + rng.random() * 0.7) / cells,
                             rng.random())
    radius = 0.5 / cells * 0.95
    pixels = [0.0] * (size * size * 4)
    for py in range(size):
        v = (py + 0.5) / size
        for px in range(size):
            u = (px + 0.5) / size
            rc = math.hypot(u - 0.5, v - 0.5)
            a = math.atan2(v - 0.5, u - 0.5)
            edge = 1.0 - lobes * (0.5 + 0.25 * math.sin(3 * a + phases[0]) + 0.15 * math.sin(5 * a + phases[1])
                                  + 0.1 * math.sin(8 * a + phases[2]))
            if rc > rim * edge:
                continue
            gx, gy = int(u * cells), int(v * cells)
            best, tone = 9.0, 0.0
            for ox in (-1, 0, 1):
                for oy in (-1, 0, 1):
                    p = pts.get((gx + ox, gy + oy))
                    if p is None:
                        continue
                    du, dv = (u - p[0]) * elongation, (v - p[1])
                    d = math.hypot(du, dv)
                    if d < best:
                        best, tone = d, p[2]
            if best > radius:
                continue
            shade = 0.82 + 0.3 * tone - 0.25 * (best / radius) ** 2
            i = (py * size + px) * 4
            pixels[i] = pixels[i + 1] = pixels[i + 2] = shade
            pixels[i + 3] = 1.0
    img = bpy.data.images.new(name, size, size, alpha=True)
    img.pixels = pixels
    img.pack()
    return img


def _periodic_noise(rng, gw, gh):
    """Value noise on a gw x gh lattice that wraps in both directions (the bark tiles round the trunk
    and along it)."""
    grid = [[rng.random() for _ in range(gw)] for _ in range(gh)]

    def sample(u, v):
        x, y = u * gw, v * gh
        x0, y0 = int(math.floor(x)), int(math.floor(y))
        fx, fy = x - x0, y - y0
        fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
        a = grid[y0 % gh][x0 % gw]
        b = grid[y0 % gh][(x0 + 1) % gw]
        c = grid[(y0 + 1) % gh][x0 % gw]
        d = grid[(y0 + 1) % gh][(x0 + 1) % gw]
        return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy

    return sample


def bark_texture(name, width, height, ridges, seed):
    """Fissured bark, tileable: vertical plates split by dark furrows that wander and fork along the
    trunk, broken by the odd horizontal crack. u runs round the trunk, v along it."""
    rng = random.Random(seed)
    warp = _periodic_noise(rng, 4, 3)
    plates = _periodic_noise(rng, ridges, 6)
    grain = _periodic_noise(rng, 32, 48)
    cracks = _periodic_noise(rng, ridges, 10)
    pixels = [0.0] * (width * height * 4)
    for py in range(height):
        v = (py + 0.5) / height
        for px in range(width):
            u = (px + 0.5) / width
            w = u + (warp(u, v) - 0.5) * 0.08
            # Distance to the nearest furrow: ridges plates round the trunk, wandering with the warp.
            f = abs(math.sin(math.pi * ridges * w + (plates(w, v) - 0.5) * 1.3))
            # Broad furrows between raised plates, plus a finer split down some plates.
            plate = slice_kit.smoothstep(0.12, 0.62, f)
            fine = abs(math.sin(math.pi * ridges * 2 * w + (grain(w, v * 0.5) - 0.5) * 3.0))
            plate *= 0.72 + 0.28 * min(1.0, fine * 2.5)
            crack = 1.0 - 0.6 * max(0.0, (cracks(u, v * 1.0) - 0.78) / 0.22) * (1.0 - abs(math.sin(math.pi * v * 10)))
            tone = (0.3 + 0.7 * plate) * (0.84 + 0.3 * grain(u, v)) * crack
            tone = max(0.0, min(1.0, tone))
            i = (py * width + px) * 4
            pixels[i] = pixels[i + 1] = pixels[i + 2] = tone
            pixels[i + 3] = 1.0
    img = bpy.data.images.new(name, width, height, alpha=False)
    img.pixels = pixels
    img.pack()
    return img


def mat_textured(name, color, image, roughness=0.95):
    """Opaque material: texture tone x base colour (the glTF exporter writes the texture and factor)."""
    mat, nt, bsdf = slice_kit.new_mat(name)
    tex = nt.nodes.new('ShaderNodeTexImage')
    tex.image = image
    tint = nt.nodes.new('ShaderNodeMix')
    tint.data_type = 'RGBA'
    tint.blend_type = 'MULTIPLY'
    tint.inputs[0].default_value = 1.0
    tint.inputs[7].default_value = (*color, 1)
    nt.links.new(tex.outputs['Color'], tint.inputs[6])
    nt.links.new(tint.outputs[2], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = roughness
    return mat


def mat_basic(name, color, roughness=0.9):
    mat, nt, bsdf = slice_kit.new_mat(name)
    bsdf.inputs['Base Color'].default_value = (*color, 1)
    bsdf.inputs['Roughness'].default_value = roughness
    return mat


def mat_cards(name, color, image):
    """Alpha-masked card material: texture tone x base colour; the glTF exporter writes MASK."""
    mat, nt, bsdf = slice_kit.new_mat(name)
    tex = nt.nodes.new('ShaderNodeTexImage')
    tex.image = image
    tint = nt.nodes.new('ShaderNodeMix')
    tint.data_type = 'RGBA'
    tint.blend_type = 'MULTIPLY'
    tint.inputs[0].default_value = 1.0
    tint.inputs[7].default_value = (*color, 1)
    nt.links.new(tex.outputs['Color'], tint.inputs[6])
    nt.links.new(tint.outputs[2], bsdf.inputs['Base Color'])
    cut = nt.nodes.new('ShaderNodeMath')
    cut.operation = 'GREATER_THAN'
    cut.inputs[1].default_value = 0.5
    nt.links.new(tex.outputs['Alpha'], cut.inputs[0])
    nt.links.new(cut.outputs[0], bsdf.inputs['Alpha'])
    bsdf.inputs['Roughness'].default_value = 0.8
    mat.surface_render_method = 'DITHERED'
    return mat


def build_materials():
    # Prosopis: fine bipinnate leaflets in feathery sprigs. Willow: long narrow leaves.
    huarango_tex = leaf_texture('TEX-Kit_HuarangoLeaf', 256, 30, 2.2, 0.49, 1, lobes=0.55)
    willow_tex = leaf_texture('TEX-Kit_WillowLeaf', 256, 11, 3.2, 0.49, 2, lobes=0.4)
    plume_tex = leaf_texture('TEX-Kit_Plume', 64, 6, 3.5, 0.46, 3)
    pacae_tex = leaf_texture('TEX-Kit_PacaeLeaf', 256, 14, 1.6, 0.5, 4)
    # Chilca (Baccharis): narrow, willow-like leaves in upright sprays. Pájaro bobo (Tessaria): small
    # grey-green oblong leaves.
    chilca_tex = leaf_texture('TEX-Kit_ChilcaLeaf', 128, 12, 3.6, 0.49, 7, lobes=0.5)
    bobo_tex = leaf_texture('TEX-Kit_BoboLeaf', 128, 10, 2.3, 0.49, 8, lobes=0.45)
    # Prosopis bark: deep, stringy furrows; willow bark: shallower, closer ridges.
    huarango_bark = bark_texture('TEX-Kit_HuarangoBark', 128, 256, 13, 5)
    willow_bark = bark_texture('TEX-Kit_WillowBark', 128, 256, 17, 6)
    return {
        'huarango_bark': mat_textured('MAT-Kit_HuarangoBark', slice_kit.hex_rgb('#6f675e'), huarango_bark),
        'willow_bark': mat_textured('MAT-Kit_WillowBark', slice_kit.hex_rgb('#77705f'), willow_bark),
        # Weathered grey-brown bark (the old flat red-brown read as painted wood under the coastal sun).
        'bark': mat_basic('MAT-Kit_Bark', slice_kit.hex_rgb('#5c5750'), 0.95),
        # The huarango's deep, slightly grey green; the willow's fresher yellow-green.
        'huarango_leaf': mat_cards('MAT-Kit_HuarangoLeaf', slice_kit.hex_rgb('#7a9652'), huarango_tex),
        'willow_leaf': mat_cards('MAT-Kit_WillowLeaf', slice_kit.hex_rgb('#7f9a4e'), willow_tex),
        'reed': mat_basic('MAT-Kit_Reed', PAL['reed_green'], 0.8),
        'plume': mat_cards('MAT-Kit_Plume', V(PAL['cane']).lerp(V(PAL['cotton']), 0.35), plume_tex),
        'pacae_leaf': mat_cards('MAT-Kit_PacaeLeaf', V(PAL['huarango']) * 1.35, pacae_tex),
        'chilca_leaf': mat_cards('MAT-Kit_ChilcaLeaf', slice_kit.hex_rgb('#5f7b3c'), chilca_tex),
        'bobo_leaf': mat_cards('MAT-Kit_BoboLeaf', slice_kit.hex_rgb('#8b9878'), bobo_tex),
        'pacae_pod': mat_basic('MAT-Kit_PacaePod', V(PAL['reed_green']) * 1.45, 0.8),
        # Silvery grey-green leaves flushed red on the dunes (Tillandsia latiflora, "achupalla roja").
        'achupalla': mat_basic('MAT-Kit_Achupalla', V(PAL['lomas']).lerp(V(PAL['red']), 0.45), 0.85),
    }


# ------------------------------------------------------------------------- species


def _pads(kit, mats, lod, rng, tips, pad, cards, size):
    """Foliage in separate flattened pads at the branch ends (Prosopis carries its leaves in layered
    clumps with sky between them), cards turned mostly skywards so the crown reads layered from above."""
    blobs = []
    for tip, scale in tips:
        rx = pad[0] * scale * rng.uniform(0.85, 1.15)
        blobs.append((tuple(tip + Vector((0, 0, pad[1] * scale * 0.4))), (rx, rx * rng.uniform(0.8, 1.0), pad[1] * scale)))
    crown = sum((Vector(b[0]) for b in blobs), Vector()) / len(blobs)
    slice_kit.kcrown(kit, blobs, cards[0] if lod == 0 else cards[1], size[0] if lod == 0 else size[1], rng, 1,
                     surface=0.45)
    return crown


def _catmull(points, steps):
    """Smooth curve through ``points`` (Catmull-Rom), ``steps`` segments per span."""
    pts = [Vector(p) for p in points]
    if len(pts) < 3 or steps <= 1:
        return pts
    ext = [pts[0] * 2 - pts[1]] + pts + [pts[-1] * 2 - pts[-2]]
    out = []
    for i in range(1, len(ext) - 2):
        p0, p1, p2, p3 = ext[i - 1], ext[i], ext[i + 1], ext[i + 2]
        for k in range(steps):
            t = k / steps
            t2, t3 = t * t, t * t * t
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2
                              + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
    out.append(pts[-1])
    return out


def bark_tube(kit, points, radii, sides, flare=0.0, lobes=0, phase=0.0, tile=1.1):
    """Tapered tube with bark UVs (u once round, v along the length in ``tile``-metre repeats). ``flare``
    widens the foot and ``lobes`` gives it buttress roots that fade up the trunk."""
    bm = kit['bm']
    uv = kit['uv']
    rings = []
    length = 0.0
    prev = None
    side_ref = None
    n = len(points)
    for k, p in enumerate(points):
        p = Vector(p)
        if prev is not None:
            length += (p - prev).length
        prev = p
        t = k / max(1, n - 1)
        axis = (Vector(points[min(k + 1, n - 1)]) - Vector(points[max(k - 1, 0)])).normalized()
        # Parallel transport keeps the ring frame from twisting (no spiralling texture or pinched quads).
        if side_ref is None:
            side_ref = axis.cross(Vector((0, 0, 1)) if abs(axis.z) < 0.95 else Vector((1, 0, 0))).normalized()
        side = (side_ref - axis * side_ref.dot(axis)).normalized()
        side_ref = side
        up = axis.cross(side)
        r = radii(t)
        foot = math.exp(-t * 9.0) * flare
        ring = []
        for sdx in range(sides + 1):
            a = math.tau * sdx / sides
            rr = r * (1.0 + foot) * (1.0 + 0.22 * foot * math.sin(lobes * a + phase) if lobes else 1.0)
            ring.append((bm.verts.new(p + (side * math.cos(a) + up * math.sin(a)) * rr), sdx / sides,
                         length / tile))
        rings.append(ring)
    for k in range(len(rings) - 1):
        for sdx in range(sides):
            quad = (rings[k][sdx], rings[k][sdx + 1], rings[k + 1][sdx + 1], rings[k + 1][sdx])
            f = bm.faces.new([q[0] for q in quad])
            f.material_index = 0
            for loop, q in zip(f.loops, quad):
                loop[uv].uv = (q[1], q[2])
    # Weld the seam column (UVs live on the loops, so they keep their 0/1 split) so smooth shading has no
    # crease down the back of the trunk.
    seam = [v for ring in rings for v in (ring[0][0], ring[sides][0])]
    bmesh.ops.remove_doubles(bm, verts=seam, dist=1e-5)
    return rings


def _branch(kit, lod, rng, base, direction, length, rise, droop, r0, r1, sides0, sides1, wiggle=0.22, steps=2):
    """A curved branch: rises, arches over and (for ``droop``) sags at the tip. All random draws happen
    at both LODs. ``steps`` segments per half at LOD0; LOD1 keeps the elbow only when ``steps`` > 1.
    Returns points on the curve so children can leave from them."""
    d = Vector((direction.x, direction.y, 0)).normalized()
    side = Vector((-d.y, d.x, 0))
    ctrl = [base]
    for k in (1, 2):
        t = k / 2
        jit = side * rng.uniform(-wiggle, wiggle) * length + Vector((0, 0, rng.uniform(-0.12, 0.12)))
        h = rise * math.sin(t * math.pi * 0.62) / math.sin(math.pi * 0.62) - droop * t ** 2.2
        ctrl.append(base + d * length * t + Vector((0, 0, h)) + jit * (1.0 if k == 1 else 0.4))
    if lod == 0:
        pts = _catmull(ctrl, steps)
    else:
        pts = ctrl if steps > 1 else [ctrl[0], ctrl[2]]
    bark_tube(kit, pts, lambda t: r0 + (r1 - r0) * t ** 0.8, sides0 if lod == 0 else sides1)
    return _catmull(ctrl, 2)


def huarango_form(mats, lod, seed, stems, trunk_h, lean, limbs, reach, rise, droop, pad, budget):
    """Huarango (Prosopis pallida): a short gnarled trunk (or several) on buttress roots that forks low
    into curved, tapering limbs; side branches and twigs carry flat pads of fine leaflets, so the crown
    is wider than tall and each pad hangs on visible wood. Every random draw happens at both LODs, so
    LOD0 and LOD1 share their limbs and pads; the leaf cards take whatever the budget leaves."""
    rng = random.Random(seed)
    kit = slice_kit.new_kit()
    tips = []
    twigs = []
    for k in range(stems):
        a0 = k / stems * math.tau + rng.uniform(-0.4, 0.4)
        foot = Vector((math.cos(a0), math.sin(a0), 0)) * (0.25 if stems > 1 else 0.0)
        lean_v = Vector((lean[0], lean[1], 0)) + foot * 1.2
        ctrl = [foot + Vector((0, 0, -0.15))]
        for j in range(1, 4):
            t = j / 3
            wob = Vector((math.sin(j * 1.9 + seed + k) * 0.16, math.cos(j * 1.4 + seed + k) * 0.16, 0))
            ctrl.append(foot + lean_v * t * t + wob + Vector((0, 0, trunk_h * t)))
        trunk = _catmull(ctrl, 2 if lod == 0 else 1)
        r = 0.34 if stems == 1 else 0.26
        sides = (8 if stems == 1 else 6) if lod == 0 else (5 if stems == 1 else 4)
        bark_tube(kit, trunk, lambda t, r=r: r * (1.0 - 0.3 * t), sides,
                  flare=0.55 if stems == 1 else 0.3, lobes=4 if lod == 0 else 0, phase=seed + k)
        fork = Vector(trunk[-1])
        n = limbs if stems == 1 else max(2, limbs // stems + 1)
        for m in range(n):
            ang = m / n * math.tau + rng.uniform(-0.35, 0.35) + (a0 if stems > 1 else 0.0)
            dvec = Vector((math.cos(ang), math.sin(ang), 0))
            rch = reach * rng.uniform(0.75, 1.1)
            dr = droop * rng.random() ** 2
            # Limbs leave the fork at the trunk's own radius, so the wood reads as one piece.
            limb = _branch(kit, lod, rng, fork - Vector((0, 0, 0.12)), dvec, rch, rise * rng.uniform(0.85, 1.15), dr,
                           r * 0.62, r * 0.14, 5, 3)
            tips.append((limb[-1], 1.0))
            # A side branch from the elbow carries a smaller, lower pad: the crown gets depth and gaps.
            sa = ang + rng.choice((-1, 1)) * rng.uniform(0.6, 1.1)
            elbow = limb[len(limb) // 2]
            sub = _branch(kit, lod, rng, elbow, Vector((math.cos(sa), math.sin(sa), 0)), rch * 0.55, rise * 0.35,
                          0.1, r * 0.26, r * 0.08, 4, 3, steps=1)
            tips.append((sub[-1], 0.7))
            twigs.append((limb[-2], limb[-1]))
            twigs.append((sub[-2], sub[-1]))
    # A twig runs on from each branch end into its pad (LOD0 only: from afar the pad hides it).
    for a, b in twigs:
        dirn = (b - a).normalized()
        # Up into the pad (which sits above the branch end), never out past its edge.
        off = Vector((rng.uniform(-0.35, 0.35), rng.uniform(-0.35, 0.35), rng.uniform(0.25, 0.45)))
        end = b + Vector((dirn.x, dirn.y, 0)) * 0.15 + off
        if lod == 0:
            bark_tube(kit, [b, end], lambda t: 0.035 * (1 - 0.6 * t), 3)
    faces = len(kit['bm'].faces)
    wood_tris = faces * 2
    cards = max(60, (budget[lod] - wood_tris) // 2 - 8)
    crown = _pads(kit, mats, lod, rng, tips, pad, (cards, cards), (0.95, 1.85))
    return kit, [mats['huarango_bark'], mats['huarango_leaf']], crown - Vector((0, 0, 1.0))


def huarango(mats, lod):
    """Mature huarango: one trunk, five spreading limbs, a broad layered crown (~3 people tall)."""
    return huarango_form(mats, lod, seed=11, stems=1, trunk_h=1.9, lean=(0.2, 0.1), limbs=5, reach=2.6,
                         rise=2.3, droop=0.3, pad=(1.4, 0.52), budget=BUDGETS['huarango'])


def huarango_b(mats, lod):
    """Old leaning huarango: the trunk lies over, one limb sweeps down towards the ground."""
    return huarango_form(mats, lod, seed=23, stems=1, trunk_h=1.5, lean=(0.9, -0.35), limbs=4, reach=2.9,
                         rise=1.9, droop=1.3, pad=(1.45, 0.5), budget=BUDGETS['huarango_b'])


def huarango_c(mats, lod):
    """Huarango grown from several stems: a rounder, taller crown."""
    return huarango_form(mats, lod, seed=37, stems=3, trunk_h=1.7, lean=(0.0, 0.0), limbs=5, reach=1.9,
                         rise=2.7, droop=0.2, pad=(1.25, 0.56), budget=BUDGETS['huarango_c'])


def sauce(mats, lod, seed=12, height=6.2, lean=(0.22, 0.08)):
    """Riverbank willow: straight trunk, narrow crown of hanging leaf sprays."""
    rng = random.Random(seed)
    kit = slice_kit.new_kit()
    ctrl = [(0, 0, -0.12), (lean[0] * 0.2 + 0.05, lean[1] * 0.1, height * 0.3), (lean[0] * 0.45, lean[1] * 0.3, height * 0.55),
            (lean[0], lean[1], height)]
    trunk = _catmull(ctrl, 2 if lod == 0 else 1)
    bark_tube(kit, trunk, lambda t: 0.3 * (1.0 - 0.68 * t), 8 if lod == 0 else 5, flare=0.4,
              lobes=3 if lod == 0 else 0, phase=seed)
    blobs = []
    for k in range(8):
        ang = rng.random() * math.tau
        r = rng.random() * 1.0
        blobs.append(((math.cos(ang) * r + lean[0] * 0.6, math.sin(ang) * r + lean[1] * 0.6,
                       height * 0.55 + rng.random() * height * 0.48),
                      # LOD1's larger cards stick further out: pull them in so the narrow crown keeps its width.
                      (0.95, 0.95, 1.4) if lod == 0 else (0.45, 0.45, 1.1)))
        if lod == 0:
            # Twigs leave the (leaning) trunk and reach into the crown blob they carry.
            z0 = height * (0.48 + k * 0.056)
            t0 = z0 / height
            a = Vector((lean[0] * t0 * t0 + 0.05, lean[1] * t0 * t0 + 0.02, z0))
            b = Vector((math.cos(ang) * r * 1.1 + lean[0] * 0.6, math.sin(ang) * r * 1.1 + lean[1] * 0.6,
                        z0 + height * 0.13))
            bark_tube(kit, [a, a.lerp(b, 0.5) + Vector((0, 0, 0.12)), b], lambda t: 0.07 * (1 - 0.6 * t), 4)
    budget = BUDGETS['sauce'][lod]
    cards = (budget - len(kit['bm'].faces) * 2) // 2 - 8
    size = 1.1 if lod == 0 else 1.95
    slice_kit.kcrown(kit, blobs, cards, size, rng, 1, aspect=0.5, droop=0.7, surface=0.4)
    return kit, [mats['willow_bark'], mats['willow_leaf']], Vector((0, 0, 4.4))


def cane_clump(mats, lod, stalks, h, spread, blades, plume, seed):
    rng = random.Random(seed)
    kit = slice_kit.new_kit()
    n = stalks if lod == 0 else max(4, stalks // 2)
    for k in range(n):
        a = rng.random() * math.tau
        r = rng.random() ** 0.6 * spread
        x, y = math.cos(a) * r, math.sin(a) * r
        hh = h * rng.uniform(0.75, 1.1)
        tilt = Vector((x * 0.12 + rng.uniform(-0.15, 0.15), y * 0.12 + rng.uniform(-0.15, 0.15), 0))
        top = Vector((x, y, hh)) + tilt * hh
        slice_kit.ktube(kit, [(x, y, -0.05), tuple(top)], 0.035, 0.015, 4 if lod == 0 else 3, 0)
        for j in range(blades if lod == 0 else 1):
            t = 0.3 + j * 0.2
            p = Vector((x, y, 0)).lerp(top, t)
            ang = rng.random() * math.tau
            slice_kit.kblade(kit, tuple(p), hh * 0.3, (math.cos(ang) * hh * 0.32, math.sin(ang) * hh * 0.32), 0.05,
                             0, 1.2)
        if plume:
            for q in range(2 if lod == 0 else 1):
                nrm = Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), 0)).normalized()
                slice_kit.kcard(kit, tuple(top + Vector((0, 0, 0.3))), nrm, 0.75, rng, 1, aspect=0.4,
                                spin=rng.uniform(-0.3, 0.3))
    return kit, [mats['reed'], mats['plume']], None


def pacae(mats, lod):
    """Pacae (guaba): short multi-stemmed shrub with a broad crown and hanging pods. The dossier lists
    the fruit among the valley crops; the shrub's form is inferred."""
    rng = random.Random(16)
    kit = slice_kit.new_kit()
    # Same stems and crown blobs at both LODs: a smaller LOD1 crown would pop at the 30 m swap.
    stems = 6
    sides = 5 if lod == 0 else 3
    tips = []
    for k in range(stems):
        a = k / stems * math.tau + rng.uniform(-0.2, 0.2)
        reach = rng.uniform(0.38, 0.62)
        tip = (math.cos(a) * reach, math.sin(a) * reach, rng.uniform(0.65, 0.85))
        mid = (math.cos(a) * reach * 0.55, math.sin(a) * reach * 0.55, rng.uniform(0.45, 0.6))
        pts = [(0, 0, -0.08), mid, tip] if lod == 0 else [(0, 0, -0.08), tip]
        slice_kit.ktube(kit, pts, 0.055, 0.02, sides, 0)
        tips.append(Vector(tip))
    blobs = []
    for tip in tips:
        blobs.append((tuple(tip + Vector((0, 0, 0.12))), (0.42, 0.4, 0.3)))
        blobs.append((tuple(tip * 0.5 + Vector((0, 0, 0.55))), (0.3, 0.3, 0.24)))
    crown = sum((Vector(b[0]) for b in blobs), Vector()) / len(blobs)
    cards, size = (360, 0.42) if lod == 0 else (90, 0.5)
    slice_kit.kcrown(kit, blobs, cards, size, rng, 1, aspect=0.8, surface=0.45)
    # Pods hang on the outer crown where they read as the fruit, not lost under the leaves.
    pods = 10 if lod == 0 else 5
    for k in range(pods):
        a = k / pods * math.tau + rng.uniform(-0.25, 0.25)
        r = rng.uniform(0.5, 0.64)
        base = (math.cos(a) * r, math.sin(a) * r, rng.uniform(0.42, 0.56))
        lean = (math.cos(a) * 0.08, math.sin(a) * 0.08)
        slice_kit.kblade(kit, base, rng.uniform(0.3, 0.42), lean, 0.05, 2, bend=0.7)
    return kit, [mats['bark'], mats['pacae_leaf'], mats['pacae_pod']], crown


def totora(mats, lod):
    """Totora clump: round stems standing in shallow water."""
    rng = random.Random(15)
    kit = slice_kit.new_kit()
    for k in range(30 if lod == 0 else 12):
        a = rng.random() * math.tau
        r = rng.random() ** 0.5 * 1.1
        x, y = math.cos(a) * r, math.sin(a) * r
        hh = rng.uniform(1.4, 2.3)
        lean = (rng.uniform(-0.25, 0.25), rng.uniform(-0.25, 0.25))
        pts = [(x, y, -0.2), (x + lean[0] * 0.5, y + lean[1] * 0.5, hh * 0.6), (x + lean[0], y + lean[1], hh)]
        slice_kit.ktube(kit, pts if lod == 0 else [pts[0], pts[2]], 0.03, 0.007, 3, 0)
    return kit, [mats['reed']], None


def achupalla(mats, lod):
    """Achupalla: a clump of rootless Tillandsia rosettes lying on the sand, narrow arching leaves."""
    rng = random.Random(17)
    kit = slice_kit.new_kit()
    rosettes = [(0.0, 0.0, 0.32), (0.55, 0.2, 0.24), (-0.4, 0.38, 0.22), (0.1, -0.5, 0.2)]
    if lod == 1:
        rosettes = rosettes[:2]
    for cx, cy, size in rosettes:
        leaves = 9 if lod == 0 else 5
        for k in range(leaves):
            ang = k / leaves * math.tau + rng.uniform(-0.2, 0.2)
            reach = size * rng.uniform(1.4, 1.9)
            slice_kit.kblade(kit, (cx, cy, -0.02), size * rng.uniform(0.6, 0.9),
                             (math.cos(ang) * reach, math.sin(ang) * reach), 0.045, 0, bend=1.1)
    return kit, [mats['achupalla']], None


def _cards_left(kit, budget):
    """Leaf cards that fit in what the stems left of the triangle budget (two triangles a card)."""
    wood = sum(len(f.verts) - 2 for f in kit['bm'].faces)
    return max(40, (budget - wood) // 2 - 4)


def chilca(mats, lod):
    """Chilca (Baccharis salicifolia): a fountain of slender stems from one base, leafy in upright sprays
    along their upper half; about 1.5 m, on the field margins and ditch banks."""
    rng = random.Random(21)
    kit = slice_kit.new_kit()
    stems = []
    for k in range(11):
        a = k / 11 * math.tau + rng.uniform(-0.25, 0.25)
        tilt = rng.uniform(0.12, 0.42)
        h = rng.uniform(1.15, 1.65)
        base = Vector((math.cos(a) * rng.uniform(0.03, 0.12), math.sin(a) * rng.uniform(0.03, 0.12), -0.05))
        out = Vector((math.cos(a), math.sin(a), 0.0))
        mid = base + out * h * tilt * 0.4 + Vector((0, 0, h * 0.55))
        tip = base + out * h * tilt + Vector((0, 0, h))
        stems.append((base, mid, tip, out, h))
    # Same sprays at both LODs (a smaller LOD1 crown would pop); LOD1 draws every other stem.
    for k, (base, mid, tip, _, _) in enumerate(stems):
        if lod == 1 and k % 2:
            continue
        slice_kit.ktube(kit, [base, mid, tip] if lod == 0 else [base, tip], 0.022, 0.007, 3, 0)
    blobs = []
    for base, mid, tip, out, h in stems:
        blobs.append((tuple(mid.lerp(tip, 0.6)), (0.3, 0.3, h * 0.34)))
        blobs.append((tuple(base.lerp(mid, 0.7) + out * 0.06), (0.26, 0.26, 0.3)))
    blobs.append(((0.0, 0.0, 0.3), (0.5, 0.5, 0.32)))
    crown = sum((Vector(b[0]) for b in blobs), Vector()) / len(blobs)
    cards = _cards_left(kit, BUDGETS['chilca'][lod])
    slice_kit.kcrown(kit, blobs, cards, 0.5 if lod == 0 else 0.64, rng, 1, aspect=0.75, surface=0.55)
    return kit, [mats['bark'], mats['chilca_leaf']], crown


def pajaro_bobo(mats, lod):
    """Pájaro bobo (Tessaria integrifolia): a clump of slim, pale stems about 2.4 m tall with small grey-green
    crowns, the pioneer scrub of the river's sand bars and banks."""
    rng = random.Random(22)
    kit = slice_kit.new_kit()
    blobs = []
    for k in range(3):
        a = k / 3 * math.tau + rng.uniform(-0.3, 0.3)
        out = Vector((math.cos(a), math.sin(a), 0.0))
        h = rng.uniform(1.9, 2.6)
        base = out * 0.12 + Vector((0, 0, -0.05))
        mid = base + out * 0.18 + Vector((0, 0, h * 0.5))
        tip = base + out * rng.uniform(0.3, 0.5) + Vector((0, 0, h))
        slice_kit.ktube(kit, [base, mid, tip] if lod == 0 else [base, tip], 0.038, 0.014, 4 if lod == 0 else 3, 0)
        if lod == 0:
            twig = mid.lerp(tip, 0.45)
            side = Vector((math.cos(a + 1.3), math.sin(a + 1.3), 0.0))
            slice_kit.ktube(kit, [twig, twig + side * 0.35 + Vector((0, 0, 0.35))], 0.018, 0.008, 3, 0)
        blobs.append((tuple(tip + Vector((0, 0, -0.15))), (0.62, 0.58, 0.5)))
        blobs.append((tuple(mid.lerp(tip, 0.4) + out * 0.22), (0.46, 0.44, 0.42)))
        blobs.append((tuple(base.lerp(mid, 0.6) + out * 0.25), (0.36, 0.36, 0.34)))
    crown = sum((Vector(b[0]) for b in blobs), Vector()) / len(blobs)
    cards = _cards_left(kit, BUDGETS['pajaro_bobo'][lod])
    slice_kit.kcrown(kit, blobs, cards, 0.55 if lod == 0 else 0.85, rng, 1, surface=0.5)
    return kit, [mats['bark'], mats['bobo_leaf']], crown


SPECIES = {
    'huarango': huarango,
    'huarango_b': huarango_b,
    'huarango_c': huarango_c,
    'sauce': sauce,
    # A younger, shorter willow leaning towards the water.
    'sauce_b': lambda mats, lod: sauce(mats, lod, seed=19, height=5.0, lean=(-0.6, 0.35)),
    'cana_brava': lambda mats, lod: cane_clump(mats, lod, 12, 3.6, 1.0, 3, True, 13),
    'carrizo': lambda mats, lod: cane_clump(mats, lod, 14, 2.0, 0.8, 2, False, 14),
    'totora': totora,
    'pacae': pacae,
    'achupalla': achupalla,
    'chilca': chilca,
    'pajaro_bobo': pajaro_bobo,
}


# ------------------------------------------------------------------------- export


def tint_vertex_colors(mesh, blobs):
    """COLOR_0 on leaf/plume cards: random per-card tint, darker deep inside and under the crown (a
    cheap baked self-shadow); white elsewhere."""
    src = mesh.color_attributes.get('leafvar')
    blob = mesh.attributes.get('blob')
    col = mesh.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
    for poly in mesh.polygons:
        card = poly.material_index > 0
        shade = 1.0
        idx = blob.data[poly.index].value if blob else 0
        if card and idx > 0:
            c, r = blobs[idx - 1]
            p = poly.center
            d = Vector(((p.x - c.x) / r.x, (p.y - c.y) / r.y, (p.z - c.z) / r.z))
            up = max(0.0, min(1.0, d.z * 0.5 + 0.5))
            shade = (0.55 + 0.45 * min(1.0, d.length)) * (0.78 + 0.22 * up)
        for li in poly.loop_indices:
            v = src.data[li].color[0] if (src and card) else 1.0
            if not card and mesh.materials[poly.material_index].name.endswith('Bark'):
                # Bark: darker underneath and at the soil-stained foot, sun-bleached on top.
                p = poly.center
                up = max(0.0, min(1.0, poly.normal.z * 0.5 + 0.5))
                shade = (0.72 + 0.34 * up) * (0.78 + 0.22 * min(1.0, max(0.0, p.z / 0.8)))
            t = (0.85 + 0.15 * v) * shade if card else shade
            # Per-card hue: some sprigs drier and yellower, some fresher and bluer, as on a real crown.
            hue = (math.modf(v * 7.31)[0] * 2.0 - 1.0) if card else 0.0
            col.data[li].color = (t * (1 + 0.08 * hue), t, t * (1 - 0.1 * hue), 1.0)
    if src:
        mesh.color_attributes.remove(src)
    if blob:
        mesh.attributes.remove(blob)
    mesh.color_attributes.active_color = col
    mesh.color_attributes.render_color_index = mesh.color_attributes.find('Col')


def build_object(asset, lod, mats):
    kit, materials, crown = SPECIES[asset](mats, lod)
    name = f'GEO-Kit_{asset}_LOD{lod}'
    mesh = slice_kit.kfinish(kit, name, materials, crown=crown)
    tint_vertex_colors(mesh, kit['blobs'])
    obj = bpy.data.objects.new(name, mesh)
    col = bpy.data.collections.get(f'COL-Kit_{asset}') or bpy.data.collections.new(f'COL-Kit_{asset}')
    if col.name not in bpy.context.scene.collection.children:
        bpy.context.scene.collection.children.link(col)
    col.objects.link(obj)
    obj.location.x = (list(SPECIES).index(asset)) * 10.0
    obj.location.y = lod * 10.0
    return obj


def export_glb(obj, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    saved = obj.location.copy()
    obj.location = (0, 0, 0)
    bpy.context.view_layer.update()
    for o in bpy.context.view_layer.objects:
        o.select_set(o == obj)
    bpy.context.view_layer.objects.active = obj
    kwargs = dict(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
                  export_animations=False, export_materials='EXPORT', export_normals=True, export_tangents=False)
    try:
        bpy.ops.export_scene.gltf(**kwargs, export_vertex_color='ACTIVE')
    except TypeError:
        bpy.ops.export_scene.gltf(**kwargs)
    obj.location = saved


def stats(obj):
    mesh = obj.data
    tris = sum(len(p.vertices) - 2 for p in mesh.polygons)
    used = sorted({mesh.materials[p.material_index].name for p in mesh.polygons})
    lo = Vector([min(v.co[i] for v in mesh.vertices) for i in range(3)])
    hi = Vector([max(v.co[i] for v in mesh.vertices) for i in range(3)])
    return {'triangles': tris, 'draw_calls': len(used), 'materials': used,
            'bounds': {'min': [round(c, 4) for c in lo], 'max': [round(c, 4) for c in hi],
                       'size': [round(c, 4) for c in hi - lo]}}


def main():
    args = parse_args()
    only = [a for a in args.only.split(',') if a] or list(SPECIES)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mats = build_materials()
    os.makedirs(GAME_DIR, exist_ok=True)
    failures = []
    for asset in only:
        manifest = {'asset_id': f'caral_{asset}', 'source_scene': 'scenes/caral_vegetation_kit.blend',
                    'script': 'scripts/blender/build_caral_vegetation_kit.py', 'scale': 1.0, 'up': 'Y',
                    'pivot': 'trunk base at origin', 'confidence': CONFIDENCE[asset], 'sources': SOURCES,
                    'budget': {'LOD0': BUDGETS[asset][0], 'LOD1': BUDGETS[asset][1]},
                    'reviewed': False, 'lods': {}}
        for lod in (0, 1):
            obj = build_object(asset, lod, mats)
            info = stats(obj)
            file = f'caral_{asset}_lod{lod}.glb'
            path = os.path.join(EXPORT_DIR, file)
            export_glb(obj, path)
            shutil.copy2(path, os.path.join(GAME_DIR, file))
            info['file'] = file
            info['bytes'] = os.path.getsize(path)
            manifest['lods'][f'LOD{lod}'] = info
            if info['triangles'] > BUDGETS[asset][lod]:
                failures.append(f'{asset} LOD{lod}: {info["triangles"]} > {BUDGETS[asset][lod]}')
            print(f'KIT {asset} LOD{lod} tris={info["triangles"]} calls={info["draw_calls"]} bytes={info["bytes"]}')
        with open(os.path.join(EXPORT_DIR, f'caral_{asset}_manifest.json'), 'w') as fh:
            json.dump(manifest, fh, indent=2)
            fh.write('\n')
    os.makedirs(os.path.dirname(SOURCE_BLEND), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=SOURCE_BLEND, compress=True)
    if failures:
        raise SystemExit('over budget: ' + '; '.join(failures))


if __name__ == '__main__':
    main()
