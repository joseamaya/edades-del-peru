"""Build the Tambotoco fieldstone rock cluster as LOD0/LOD1 GLBs.

The highlands were the one region still drawing the primitive `rock` prop: three untextured
icosahedra, the same mesh the coast uses. Tambotoco's Killke ayllus are built of fieldstone
(`docs/historia/arquitectura.md` §Killke), so the scatter gets a low, fractured cluster of five
fieldstone boulders instead. The forms are inferred, not a reconstruction of a documented outcrop;
no petrology is claimed.

Game-safe output: one Principled BSDF material, a COLOR_0 tone per boulder for the two fieldstone
tones, no textures, no UVs, flat-shaded facets — one draw call for the whole cluster. Units are game units (a person is 1.86); +Z up in Blender,
exported Y-up; pivot at the footprint centre, ground level, so the scatter's `scale` still applies
unchanged. Run from the repository root:

  blender --background --python scripts/blender/build_andes_rocks_kit.py
"""

import argparse
import json
import os
import random
import shutil
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_caral_slice as slice_kit  # noqa: E402
import build_caral_vegetation_kit as caral  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
EXPORT_DIR = os.path.join(ROOT, 'art-src', 'blender', 'exports', 'tambotoco', 'vegetation')
GAME_DIR = os.path.join(ROOT, 'src', 'assets', 'vegetation', 'andes')
SOURCE_BLEND = os.path.join(ROOT, 'art-src', 'blender', 'scenes', 'tambotoco_rocks_kit.blend')

# Small scenery, not a landmark: the primitive cluster it replaces is 60 triangles.
BUDGETS = {'rock': (700, 200)}
CONFIDENCE = {'rock': 'inferred'}
SOURCES = {'rock': ['docs/historia/arquitectura.md', 'docs/design/tambotoco-art-pilot.md']}

# (x, y, z, rx, ry, rz, yaw, tilt, seed, material) in game metres; z is up in Blender. Wide, low
# slabs with one upright shard: fieldstone, not pebbles. The near footprint (≈1.4 × 0.9 × 0.45)
# matches the primitive cluster the scatter was tuned against.
CHUNKS = [
    (-0.24, -0.05, 0.23, 0.47, 0.38, 0.23, 0.35, 0.06, 11, 0),
    (0.30, 0.15, 0.19, 0.33, 0.28, 0.19, 2.20, -0.10, 12, 1),
    (0.44, -0.28, 0.23, 0.18, 0.14, 0.30, 3.30, 0.25, 13, 0),
    (-0.06, -0.38, 0.07, 0.14, 0.12, 0.08, 0.90, -0.16, 14, 1),
    (0.68, 0.07, 0.05, 0.11, 0.10, 0.06, 2.40, 0.10, 15, 1),
]


def parse_args():
    argv = sys.argv[sys.argv.index('--') + 1 :] if '--' in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument('--only', default='')
    return parser.parse_args(argv)


def build_materials():
    """One flat fieldstone material: the boulder tones come from COLOR_0, so the cluster stays one draw.

    The boulders are closed volumes, so the material culls backfaces: the game keeps the glTF
    `doubleSided` flag for stems and cards and does not need to pay for it here.
    """
    stone = caral.mat_basic('MAT-Andes_Fieldstone', slice_kit.hex_rgb('#958d7e'), 0.94)
    stone.use_backface_culling = True
    return {'stone': stone}


# COLOR_0 multiplier per boulder: the weathered stone and the chips read lighter than the body.
TONES = {0: 0.80, 1: 1.0}


def chunk(kit, x, y, z, rx, ry, rz, yaw, tilt, seed, tone, subdivisions):
    tone_layer = kit['bm'].faces.layers.int.get('tone') or kit['bm'].faces.layers.int.new('tone')
    """One boulder: a low-subdivision icosphere, lightly knocked out of round and turned into place.

    The facets stay large on purpose — a fieldstone block reads by its planes, not by noise. `kfinish`
    keeps every face flat-shaded.
    """
    rng = random.Random(seed)
    res = bmesh.ops.create_icosphere(kit['bm'], subdivisions=subdivisions, radius=1.0)
    turn = Matrix.Rotation(yaw, 3, 'Z') @ Matrix.Rotation(tilt, 3, 'X')
    centre = Vector((x, y, z))
    for v in res['verts']:
        knock = 1.0 + rng.uniform(-0.22, 0.22)
        v.co = centre + turn @ Vector((v.co.x * rx, v.co.y * ry, v.co.z * rz)) * knock
    for f in {f for v in res['verts'] for f in v.link_faces}:
        f[tone_layer] = tone


def rock(mats, lod):
    """Fieldstone cluster: three boulders with two chips at the base."""
    kit = slice_kit.new_kit()
    # bmesh counts 1 as the bare icosahedron (20 faces): twenty planes per boulder is what reads as
    # fieldstone; a subdivision smooths the facets away at gameplay distance.
    subdivisions = 1
    # LOD1 drops the smallest stone and grows the rest, so the footprint holds under 0.14.
    chunks = CHUNKS if lod == 0 else CHUNKS[:4]
    grow = 1.0 if lod == 0 else 1.06
    rng = random.Random(31)
    for x, y, z, rx, ry, rz, yaw, tilt, seed, tone in chunks:
        chunk(kit, x, y, z, rx * grow, ry * grow, rz * grow, yaw, tilt, seed, tone, subdivisions)
    # A couple of loose slivers keep the base from reading as three balls on a plane.
    for k in range(2 if lod == 0 else 0):
        a = rng.uniform(0, 6.28)
        chunk(
            kit,
            rng.uniform(-0.5, 0.6),
            rng.uniform(-0.45, 0.3),
            0.03,
            0.11,
            0.13,
            0.04,
            a,
            0.0,
            20 + k,
            1 if k else 0,
            1,
        )
    return kit, [mats['stone']]


ASSETS = {'rock': rock}


def tint_boulders(mesh):
    """COLOR_0 per face from the boulder tone slot, so one material carries stone and weathered faces."""
    slots = mesh.attributes['tone'].data
    col = mesh.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
    for poly in mesh.polygons:
        tone = TONES.get(slots[poly.index].value, 1.0)
        for li in poly.loop_indices:
            col.data[li].color = (tone, tone, tone, 1.0)
    mesh.color_attributes.active_color = col
    mesh.color_attributes.render_color_index = mesh.color_attributes.find('Col')


def build_object(asset, lod, mats):
    kit, materials = ASSETS[asset](mats, lod)
    name = f'GEO-Andes_{asset}_LOD{lod}'
    mesh = slice_kit.kfinish(kit, name, materials, smooth=False)
    tint_boulders(mesh)
    obj = bpy.data.objects.new(name, mesh)
    col = bpy.data.collections.get(f'COL-Andes_{asset}') or bpy.data.collections.new(f'COL-Andes_{asset}')
    if col.name not in bpy.context.scene.collection.children:
        bpy.context.scene.collection.children.link(col)
    col.objects.link(obj)
    obj.location.x = lod * 2.0
    return obj


def main():
    args = parse_args()
    only = [a for a in args.only.split(',') if a] or list(ASSETS)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mats = build_materials()
    os.makedirs(GAME_DIR, exist_ok=True)
    failures = []
    for asset in only:
        manifest = {
            'asset_id': f'andes_{asset}',
            'source_scene': 'scenes/tambotoco_rocks_kit.blend',
            'script': 'scripts/blender/build_andes_rocks_kit.py',
            'scale': 1.0,
            'up': 'Y',
            'front': '+Z',
            'pivot': 'footprint centre at ground level',
            'collision': 'none in the GLB; visual-only prop',
            'confidence': CONFIDENCE[asset],
            'sources': SOURCES[asset],
            'budget': {'LOD0': BUDGETS[asset][0], 'LOD1': BUDGETS[asset][1]},
            'reviewed': False,
            'lods': {},
        }
        for lod in (0, 1):
            obj = build_object(asset, lod, mats)
            info = caral.stats(obj)
            file = f'andes_{asset}_lod{lod}.glb'
            path = os.path.join(EXPORT_DIR, file)
            caral.export_glb(obj, path)
            shutil.copy2(path, os.path.join(GAME_DIR, file))
            obj.name = f'{obj.name}_source'
            info['file'] = file
            info['bytes'] = os.path.getsize(path)
            manifest['lods'][f'LOD{lod}'] = info
            if info['triangles'] > BUDGETS[asset][lod]:
                failures.append(f'{asset} LOD{lod}: {info["triangles"]} > {BUDGETS[asset][lod]}')
            print(
                f'PROP {asset} LOD{lod} tris={info["triangles"]} calls={info["draw_calls"]} '
                f'size={info["bounds"]["size"]} bytes={info["bytes"]}'
            )
        with open(os.path.join(EXPORT_DIR, f'andes_{asset}_manifest.json'), 'w') as fh:
            json.dump(manifest, fh, indent=2)
            fh.write('\n')
    os.makedirs(os.path.dirname(SOURCE_BLEND), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=SOURCE_BLEND, compress=True)
    if failures:
        raise SystemExit('over budget: ' + '; '.join(failures))


if __name__ == '__main__':
    main()
