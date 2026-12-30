"""Render the posed, textured mesh from the sheet's angles plus a three-quarter view."""

import os
import math
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import WORK as D  # noqa: E402
TEX = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else D + 'tex_2048.png'
OUT = sys.argv[sys.argv.index('--') + 2] if '--' in sys.argv and len(sys.argv) > sys.argv.index('--') + 2 else D + 'debug/preview'


SHOTS = [name for name in os.environ.get('SHOTS', '').split(',') if name]  # only these, e.g. SHOTS=front,head_q


def build():
    data = np.load(D + 'stage_c.npz')
    co, tris = data['co'], data['tris']
    uvd = np.load(D + 'stage_c_uv.npz')
    corner_uv, tris = uvd['uv'], uvd['tris']
    mesh = bpy.data.meshes.new('hero')
    mesh.from_pydata(co.tolist(), [], tris.tolist())
    mesh.update()
    uv = mesh.uv_layers.new(name='UVMap')
    for poly in mesh.polygons:
        for k, li in enumerate(poly.loop_indices):
            uv.data[li].uv = corner_uv[poly.index, k]
    for poly in mesh.polygons:
        poly.use_smooth = True
    obj = bpy.data.objects.new('hero', mesh)
    bpy.context.scene.collection.objects.link(obj)
    mat = bpy.data.materials.new('hero')
    mat.use_nodes = True
    mat.use_backface_culling = False
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    img = nt.nodes.new('ShaderNodeTexImage')
    img.image = bpy.data.images.load(TEX)
    nt.links.new(img.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.75
    mesh.materials.append(mat)
    return obj


def shoot(scene):
    name = os.path.basename(scene.render.filepath)[len(os.path.basename(OUT)) + 1:-4]
    if not SHOTS or name in SHOTS:
        bpy.ops.render.render(write_still=True)


def main():
    bpy.ops.wm.read_homefile(use_empty=True)
    build()
    scene = bpy.context.scene
    try:
        scene.render.engine = 'BLENDER_EEVEE_NEXT'
    except TypeError:
        scene.render.engine = 'BLENDER_EEVEE'
    scene.render.resolution_x, scene.render.resolution_y = 520, 900
    scene.render.film_transparent = False
    world = bpy.data.worlds.new('w')
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.42, 0.42, 0.45, 1)
    world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.9
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy = 2.2
    sun.rotation_euler = (math.radians(50), 0, math.radians(-30))
    scene.collection.objects.link(sun)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = 2.05
    scene.collection.objects.link(cam)
    scene.camera = cam
    shots = {'front': 0, 'side': -90, 'back': 180, 'q': -35, 'q2': 140}
    for name, yaw in shots.items():
        a = math.radians(yaw)
        cam.location = (5 * math.sin(a), -5 * math.cos(a), 0.95)
        cam.rotation_euler = (math.radians(90), 0, a)
        scene.render.filepath = f'{OUT}_{name}.png'
        shoot(scene)
    # close portrait
    cam.data.ortho_scale = 0.55
    cam.location = (0, -5, 1.62)
    cam.rotation_euler = (math.radians(90), 0, 0)
    scene.render.resolution_x, scene.render.resolution_y = 520, 620
    scene.render.filepath = f'{OUT}_head.png'
    shoot(scene)
    a = math.radians(-40)
    cam.location = (5 * math.sin(a), -5 * math.cos(a), 1.62)
    cam.rotation_euler = (math.radians(90), 0, a)
    scene.render.filepath = f'{OUT}_head_q.png'
    shoot(scene)
    # from above, as the game's camera sees it: the crown shows
    tilt = math.radians(50)
    cam.location = (0, -5 * math.sin(tilt), 1.66 + 5 * math.cos(tilt))
    cam.rotation_euler = (tilt, 0, 0)
    scene.render.filepath = f'{OUT}_top.png'
    shoot(scene)


if __name__ == '__main__':
    main()
