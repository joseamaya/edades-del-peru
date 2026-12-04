"""Build the project alpaca: the short, woolly highland camelid, on the llama's rig.

The llama (`build_llama.py`) is the tall pack animal; the alpaca is the fleece one: a metre at the
shoulder, a short neck, a low head, short upright ears and a wool fringe over the eyes. Herding of
llamas and alpacas is documented for the highlands (`docs/historia/comercio.md` §Ganadería y caminos;
`docs/historia/civilizaciones/recuay.md` §Economía). The proportions are a stylised game abstraction, not
a breed measurement.

Game-safe output: Principled BSDF, flat colours, four materials, one skinned mesh, one armature. Units are
game units (a person is 1.86; the alpaca is ~1.35 m at the head after the asset scale 0.40). Blender Z-up,
exported Y-up; the front faces -Y in Blender, i.e. +Z in the game. Origin between the hooves.

Run from the repository root:
  blender --background --python scripts/blender/build_alpaca.py
  yarn art:models --only=alpaca                  # meshopt; the game copy must stay compressed
  blender --background --python scripts/blender/build_alpaca.py -- --stills=review/alpaca [--render-only]
"""

import os
import shutil
import sys

import bmesh
import bpy
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'art-src', 'blender', 'exports', 'alpaca', 'alpaca.glb')
GAME = os.path.join(ROOT, 'src', 'assets', 'models', 'alpaca.glb')


def parse_args():
    argv = sys.argv[sys.argv.index('--') + 1 :] if '--' in sys.argv else []
    stills = ''
    render_only = '--render-only' in argv
    for value in argv:
        if value.startswith('--stills='):
            stills = value.split('=', 1)[1]
    return stills, render_only


def srgb(value):
    raw = value.lstrip('#')
    out = []
    for i in (0, 2, 4):
        c = int(raw[i : i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (*out, 1.0)


def material(name, colour, roughness=0.9):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Base Color'].default_value = srgb(colour)
    bsdf.inputs['Roughness'].default_value = roughness
    bsdf.inputs['Metallic'].default_value = 0.0
    mat.diffuse_color = srgb(colour)
    return mat


def object_from(name, bm, mat, group, smooth=True):
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mat)
    for poly in mesh.polygons:
        poly.use_smooth = smooth
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    if group:
        obj.vertex_groups.new(name=group).add(range(len(mesh.vertices)), 1.0, 'REPLACE')
    return obj


def ellipsoid(name, centre, radii, mat, group, segments=16, rings=10, smooth=True):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segments, v_segments=rings, radius=1.0)
    c = Vector(centre)
    for v in bm.verts:
        v.co = Vector((v.co.x * radii[0], v.co.y * radii[1], v.co.z * radii[2])) + c
    return object_from(name, bm, mat, group, smooth)


def capsule(name, a, b, radius_a, radius_b, mat, group, segments=10, smooth=True):
    a, b = Vector(a), Vector(b)
    direction = b - a
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segments,
        radius1=radius_a,
        radius2=radius_b,
        depth=direction.length,
    )
    rotation = direction.to_track_quat('Z', 'Y')
    mid = (a + b) / 2
    for v in bm.verts:
        v.co = rotation @ v.co + mid
    return object_from(name, bm, mat, group, smooth)


def blended_neck(name, a, b, radius_a, radius_b, mat, low_bone, high_bone):
    """One tapered neck whose vertices blend from `low_bone` at the chest to `high_bone` at the head."""
    a, b = Vector(a), Vector(b)
    direction = b - a
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=12,
        radius1=radius_a,
        radius2=radius_b,
        depth=direction.length,
    )
    rotation = direction.to_track_quat('Z', 'Y')
    mid = (a + b) / 2
    for v in bm.verts:
        v.co = rotation @ v.co + mid
    obj = object_from(name, bm, mat, None)
    low = obj.vertex_groups.new(name=low_bone)
    high = obj.vertex_groups.new(name=high_bone)
    span = max(1e-6, b.z - a.z)
    for vertex in obj.data.vertices:
        t = min(1.0, max(0.0, (vertex.co.z - a.z) / span))
        low.add([vertex.index], 1.0 - t, 'REPLACE')
        high.add([vertex.index], t, 'REPLACE')
    return obj


def box(name, centre, size, mat, group):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    c = Vector(centre)
    for v in bm.verts:
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2])) + c
    return object_from(name, bm, mat, group, smooth=False)


def build_parts(mats):
    """A metre-high fleece animal: deep barrel, short neck, low head, upright ears and a wool fringe."""
    wool, face, hoof, ear = mats
    parts = []
    # Barrel: bulkier than the llama and shorter, with a rounded chest and rump.
    parts.append(ellipsoid('body', (0, 0.1, 1.95), (0.64, 0.96, 0.62), wool, 'Torso'))
    parts.append(ellipsoid('chest', (0, -0.72, 2.0), (0.54, 0.5, 0.54), wool, 'Torso'))
    parts.append(ellipsoid('rump', (0, 0.92, 1.98), (0.5, 0.42, 0.5), wool, 'Torso'))
    # Short neck, held forward rather than up.
    parts.append(
        blended_neck('neck', (0, -0.78, 2.2), (0, -1.02, 2.92), 0.31, 0.18, wool, 'Neck1', 'Neck2')
    )
    parts.append(ellipsoid('neck_base', (0, -0.72, 2.2), (0.26, 0.24, 0.22), wool, 'Torso', 12, 8))
    # Low head and short muzzle.
    parts.append(ellipsoid('head', (0, -1.1, 3.0), (0.23, 0.3, 0.24), face, 'Head'))
    parts.append(ellipsoid('muzzle', (0, -1.36, 2.93), (0.13, 0.17, 0.12), face, 'Head'))
    for side, sx in (('L', 1), ('R', -1)):
        parts.append(
            ellipsoid(f'eye_{side}', (sx * 0.17, -1.2, 3.06), (0.035, 0.045, 0.045), hoof, 'Head', 8, 6)
        )
    # Wool fringe: the alpaca's signature tuft, a soft cap over the brow and between the ears.
    parts.append(ellipsoid('fringe', (0, -1.14, 3.2), (0.26, 0.13, 0.1), wool, 'Head', 12, 8))
    # Short upright ears, a single segment each.
    for side, sx in (('L', 1), ('R', -1)):
        parts.append(
            capsule(
                f'ear_{side}',
                (sx * 0.12, -1.0, 3.18),
                (sx * 0.26, -0.94, 3.42),
                0.07,
                0.018,
                ear,
                f'Ear.{side}',
                8,
            )
        )
    # Legs: short and sturdy.
    for side, sx in (('L', 1), ('R', -1)):
        for front, y in (('Front', -0.55), ('Back', 0.78)):
            upper = f'{front}UpperLeg.{side}'
            lower = f'{front}LowerLeg.{side}'
            top = 1.75 if front == 'Front' else 1.8
            parts.append(
                capsule(f'{front.lower()}_upper_{side}', (sx * 0.34, y, top), (sx * 0.34, y, 0.98), 0.16, 0.11, wool, upper)
            )
            parts.append(
                ellipsoid(f'{front.lower()}_knee_{side}', (sx * 0.34, y, 0.98), (0.11, 0.11, 0.11), face, upper, 10, 6)
            )
            parts.append(
                capsule(f'{front.lower()}_lower_{side}', (sx * 0.34, y, 1.0), (sx * 0.34, y, 0.24), 0.1, 0.07, face, lower)
            )
            parts.append(box(f'{front.lower()}_hoof_{side}', (sx * 0.32, y - 0.01, 0.12), (0.15, 0.19, 0.2), hoof, lower))
    # Short tail, tucked low.
    parts.append(capsule('tail', (0, 1.0, 2.15), (0, 1.18, 1.85), 0.09, 0.04, wool, 'Tail', 8))
    return parts


def build_armature():
    data = bpy.data.armatures.new('AlpacaRig')
    arm = bpy.data.objects.new('AlpacaRig', data)
    bpy.context.scene.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    bones = [
        # name, head, tail, parent
        ('root', (0, 0, 0), (0, 0.001, 0.35), None),
        ('Torso', (0, -0.72, 1.95), (0, 0.9, 1.95), 'root'),
        ('Back', (0, 0.5, 2.2), (0, 0.9, 2.2), 'Torso'),
        ('Neck1', (0, -0.78, 2.2), (0, -0.9, 2.6), 'Torso'),
        ('Neck2', (0, -0.9, 2.6), (0, -1.02, 2.92), 'Neck1'),
        ('Head', (0, -1.02, 2.92), (0, -1.36, 2.93), 'Neck2'),
        ('Ear.L', (0.13, -1.02, 3.18), (0.2, -1.0, 3.42), 'Head'),
        ('Ear.R', (-0.13, -1.02, 3.18), (-0.2, -1.0, 3.42), 'Head'),
        ('FrontUpperLeg.L', (0.34, -0.55, 1.75), (0.34, -0.55, 0.98), 'root'),
        ('FrontLowerLeg.L', (0.34, -0.55, 0.98), (0.34, -0.55, 0.24), 'FrontUpperLeg.L'),
        ('FrontUpperLeg.R', (-0.34, -0.55, 1.75), (-0.34, -0.55, 0.98), 'root'),
        ('FrontLowerLeg.R', (-0.34, -0.55, 0.98), (-0.34, -0.55, 0.24), 'FrontUpperLeg.R'),
        ('BackUpperLeg.L', (0.34, 0.78, 1.8), (0.34, 0.78, 0.98), 'root'),
        ('BackLowerLeg.L', (0.34, 0.78, 0.98), (0.34, 0.78, 0.24), 'BackUpperLeg.L'),
        ('BackUpperLeg.R', (-0.34, 0.78, 1.8), (-0.34, 0.78, 0.98), 'root'),
        ('BackLowerLeg.R', (-0.34, 0.78, 0.98), (-0.34, 0.78, 0.24), 'BackUpperLeg.R'),
        ('Tail', (0, 1.0, 2.0), (0, 1.16, 1.87), 'Torso'),
    ]
    for name, head, tail, parent in bones:
        bone = data.edit_bones.new(name)
        bone.head = head
        bone.tail = tail
        if parent:
            bone.parent = data.edit_bones[parent]
    bpy.ops.object.mode_set(mode='OBJECT')
    return arm


ANIMATED = (
    'Torso',
    'Neck1',
    'Neck2',
    'Head',
    'Ear.L',
    'Ear.R',
    'FrontUpperLeg.L',
    'FrontLowerLeg.L',
    'FrontUpperLeg.R',
    'FrontLowerLeg.R',
    'BackUpperLeg.L',
    'BackLowerLeg.L',
    'BackUpperLeg.R',
    'BackLowerLeg.R',
    'Tail',
)


def make_action(arm, name, keys):
    """`keys` is a list of (frame, {bone: (rx, ry, rz)}); every animated bone is keyed at every frame."""
    scene = bpy.context.scene
    action = bpy.data.actions.new(name)
    action.use_fake_user = True
    arm.animation_data.action = action
    if action.slots:
        arm.animation_data.action_slot = action.slots[0]
    for frame, pose in keys:
        scene.frame_set(frame)
        for bone in ANIMATED:
            pb = arm.pose.bones[bone]
            pb.rotation_mode = 'XYZ'
            pb.rotation_euler = pose.get(bone, (0.0, 0.0, 0.0))
            pb.keyframe_insert('rotation_euler', frame=frame)
    return action


def build_actions(arm):
    """The llama's three clips: a short-legged walk with a quicker cadence and a lower grazing fold."""
    make_action(
        arm,
        'Idle',
        [
            (0, {'Neck1': (0.0, 0.0, 0.0), 'Head': (0.0, 0.0, 0.0), 'Tail': (0.0, 0.0, 0.1)}),
            (25, {
                'Neck1': (0.02, 0.0, 0.02), 'Head': (-0.02, 0.0, 0.03), 'Tail': (0.0, 0.0, -0.1),
                'Ear.L': (0.0, 0.12, 0.0),
            }),
            (50, {'Neck1': (0.0, 0.0, 0.0), 'Head': (0.0, 0.0, 0.0), 'Tail': (0.0, 0.0, 0.1)}),
            (75, {'Neck1': (-0.02, 0.0, -0.02), 'Head': (0.02, 0.0, -0.03), 'Tail': (0.0, 0.0, -0.1)}),
            (100, {'Neck1': (0.0, 0.0, 0.0), 'Head': (0.0, 0.0, 0.0), 'Tail': (0.0, 0.0, 0.1)}),
        ],
    )
    swing = 0.46
    fold = 0.38
    make_action(
        arm,
        'Walk',
        [
            (0, {
                'FrontUpperLeg.L': (swing, 0, 0), 'FrontUpperLeg.R': (-swing, 0, 0),
                'BackUpperLeg.L': (-swing, 0, 0), 'BackUpperLeg.R': (swing, 0, 0),
                'FrontLowerLeg.L': (fold, 0, 0), 'FrontLowerLeg.R': (0.0, 0, 0),
                'BackLowerLeg.L': (0.0, 0, 0), 'BackLowerLeg.R': (fold, 0, 0),
                'Neck1': (0.02, 0, 0), 'Head': (-0.02, 0, 0),
            }),
            (8, {
                'FrontUpperLeg.L': (0, 0, 0), 'FrontUpperLeg.R': (0, 0, 0),
                'BackUpperLeg.L': (0, 0, 0), 'BackUpperLeg.R': (0, 0, 0),
                'FrontLowerLeg.L': (0.0, 0, 0), 'FrontLowerLeg.R': (fold, 0, 0),
                'BackLowerLeg.L': (fold, 0, 0), 'BackLowerLeg.R': (0.0, 0, 0),
                'Neck1': (0.0, 0, 0), 'Head': (0.0, 0, 0),
            }),
            (16, {
                'FrontUpperLeg.L': (-swing, 0, 0), 'FrontUpperLeg.R': (swing, 0, 0),
                'BackUpperLeg.L': (swing, 0, 0), 'BackUpperLeg.R': (-swing, 0, 0),
                'FrontLowerLeg.L': (0.0, 0, 0), 'FrontLowerLeg.R': (fold, 0, 0),
                'BackLowerLeg.L': (fold, 0, 0), 'BackLowerLeg.R': (0.0, 0, 0),
                'Neck1': (-0.02, 0, 0), 'Head': (0.02, 0, 0),
            }),
            (24, {
                'FrontUpperLeg.L': (0, 0, 0), 'FrontUpperLeg.R': (0, 0, 0),
                'BackUpperLeg.L': (0, 0, 0), 'BackUpperLeg.R': (0, 0, 0),
                'FrontLowerLeg.L': (fold, 0, 0), 'FrontLowerLeg.R': (0.0, 0, 0),
                'BackLowerLeg.L': (0.0, 0, 0), 'BackLowerLeg.R': (fold, 0, 0),
                'Neck1': (0.0, 0, 0), 'Head': (0.0, 0, 0),
            }),
            (32, {
                'FrontUpperLeg.L': (swing, 0, 0), 'FrontUpperLeg.R': (-swing, 0, 0),
                'BackUpperLeg.L': (-swing, 0, 0), 'BackUpperLeg.R': (swing, 0, 0),
                'FrontLowerLeg.L': (fold, 0, 0), 'FrontLowerLeg.R': (0.0, 0, 0),
                'BackLowerLeg.L': (0.0, 0, 0), 'BackLowerLeg.R': (fold, 0, 0),
                'Neck1': (0.02, 0, 0), 'Head': (-0.02, 0, 0),
            }),
        ],
    )
    down = {'Neck1': (0.5, 0, 0), 'Neck2': (0.32, 0, 0), 'Head': (-0.34, 0, 0)}
    make_action(
        arm,
        'Eating',
        [
            (0, {**down, 'Neck1': (0.5, 0, 0.04)}),
            (45, {**down, 'Neck1': (0.5, 0, -0.06), 'Head': (-0.3, 0, 0.05)}),
            (90, {**down, 'Neck1': (0.5, 0, 0.06), 'Head': (-0.36, 0, -0.04)}),
            (135, {**down, 'Neck1': (0.5, 0, -0.04)}),
            (180, {**down, 'Neck1': (0.5, 0, 0.04)}),
        ],
    )


def render_stills(directory):
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.render.resolution_x = 720
    scene.render.resolution_y = 540
    scene.render.image_settings.file_format = 'PNG'
    scene.display.shading.light = 'STUDIO'
    scene.display.shading.color_type = 'MATERIAL'
    scene.display.shading.show_shadows = True
    cam_data = bpy.data.cameras.new('Cam')
    cam = bpy.data.objects.new('Cam', cam_data)
    scene.collection.objects.link(cam)
    cam.location = (4.6, -6.6, 2.6)
    cam.rotation_euler = (Vector((0, -0.35, 1.75)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    cam_data.lens = 62
    scene.camera = cam
    sun_data = bpy.data.lights.new('Sun', 'SUN')
    sun = bpy.data.objects.new('Sun', sun_data)
    scene.collection.objects.link(sun)
    sun.rotation_euler = (0.9, 0.2, 0.6)
    sun_data.energy = 3.0
    os.makedirs(directory, exist_ok=True)
    arm = bpy.data.objects['AlpacaRig']
    for action_name, frames in (('Idle', (0, 50)), ('Walk', (0, 8, 16)), ('Eating', (0, 90))):
        arm.animation_data.action = bpy.data.actions[action_name]
        for frame in frames:
            scene.frame_set(frame)
            bpy.context.view_layer.update()
            scene.render.filepath = os.path.join(directory, f'{action_name.lower()}-{frame:03d}.png')
            bpy.ops.render.render(write_still=True)


def main():
    stills, render_only = parse_args()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mats = (
        material('MAT-Alpaca_Wool', '#e0d5c0', 0.96),
        material('MAT-Alpaca_Face', '#8a7562', 0.9),
        material('MAT-Alpaca_Hoof', '#332b24', 0.8),
        material('MAT-Alpaca_Ear', '#b9a58b', 0.92),
    )
    parts = build_parts(mats)
    bpy.ops.object.select_all(action='DESELECT')
    for part in parts:
        part.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    mesh = bpy.context.view_layer.objects.active
    mesh.name = 'Alpaca'

    arm = build_armature()
    mesh.parent = arm
    modifier = mesh.modifiers.new('Armature', 'ARMATURE')
    modifier.object = arm
    arm.animation_data_create()
    build_actions(arm)

    if render_only:
        if stills:
            render_stills(stills)
        return

    scene_path = os.path.join(ROOT, 'art-src', 'blender', 'scenes', 'alpaca.blend')
    os.makedirs(os.path.dirname(scene_path), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=scene_path, compress=True)

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')
    arm.select_set(True)
    mesh.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.export_scene.gltf(
        filepath=OUT,
        export_format='GLB',
        use_selection=True,
        export_animations=True,
        export_animation_mode='ACTIONS',
        export_skins=True,
        export_apply=False,
        export_yup=True,
    )
    os.makedirs(os.path.dirname(GAME), exist_ok=True)
    shutil.copy2(OUT, GAME)
    tris = sum(len(p.vertices) - 2 for p in mesh.data.polygons)
    print('ALPACA', OUT, 'tris', tris, 'verts', len(mesh.data.vertices), 'materials', len(mesh.data.materials))
    if stills:
        render_stills(stills)


if __name__ == '__main__':
    main()
