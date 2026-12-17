"""Render a head close-up of a hero GLB for character evidence.

The RTS camera and the mission's morning light leave the face in shadow, so the asset's face is checked
with a neutral studio render instead (`docs/media/tambotoco-hero-face.webp`). This is a technical asset
render, not campaign art: no manifest entry is involved.

Usage:

  blender --background --python scripts/blender/render_hero_face.py -- \
      --in=src/assets/models/manco_capac_hero.glb --out=review/hero-face.png

The subject is the dominant-`Head` vertex cloud; the camera is orthographic and frontal. Workbench studio
lighting is deterministic and does not need a scene.
"""

import sys

import bpy
from mathutils import Vector

ARGS = sys.argv[sys.argv.index('--') + 1 :] if '--' in sys.argv else []


def arg(name, fallback):
    prefix = f'--{name}='
    for value in ARGS:
        if value.startswith(prefix):
            return value[len(prefix) :]
    return fallback


SRC = arg('in', 'src/assets/models/manco_capac_hero.glb')
OUT = arg('out', 'review/hero-face.png')
SIZE = int(arg('size', '640'))

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
body = next(o for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith('Body'))
groups = {group.index: group.name for group in body.vertex_groups}
head = [v.co for v in body.data.vertices if v.groups and groups.get(max(v.groups, key=lambda g: g.weight).group) == 'Head']
centre = Vector((0.0, sum(co.y for co in head) / len(head), sum(co.z for co in head) / len(head)))

scene = bpy.context.scene
scene.render.engine = 'BLENDER_WORKBENCH'
scene.display.shading.light = 'STUDIO'
scene.display.shading.color_type = 'TEXTURE'
scene.render.film_transparent = False
scene.world = bpy.data.worlds.new('world')
scene.world.color = (0.35, 0.35, 0.35)
scene.render.resolution_x = SIZE
scene.render.resolution_y = SIZE
camera_data = bpy.data.cameras.new('camera')
camera = bpy.data.objects.new('camera', camera_data)
scene.collection.objects.link(camera)
scene.camera = camera
camera_data.type = 'ORTHO'
camera_data.ortho_scale = 0.30
camera.location = (centre.x, centre.y - 2.0, centre.z + 0.02)
direction = Vector((centre.x, centre.y, centre.z + 0.02)) - camera.location
camera.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
scene.render.filepath = OUT
bpy.ops.render.render(write_still=True)
print('FACE RENDER', OUT)
