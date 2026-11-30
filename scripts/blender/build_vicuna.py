"""Build the project vicuña: a slender rigged camelid for the Andean puna.

The procedural vicuña was the last camelid without a project model (see #620). This reuses the llama rig
(`scripts/blender/build_llama.py`) with vicuña proportions: a compact body, a long slender neck, a small head
and pointed ears, tan wool with a pale belly, on the same 15-bone rig and the three clips the game asks for
(`Idle`, `Walk`, `Eating`).

Game-safe output: Principled BSDF, flat colours, at most four materials, one skinned mesh, one armature.
Blender Z-up, exported Y-up; the front faces -Y in Blender, i.e. +Z in the game. Origin between the hooves.

Run from the repository root:
  blender --background --python scripts/blender/build_vicuna.py
  yarn art:models --only=vicuna           # meshopt; the game copy must stay compressed
  blender --background --python scripts/blender/build_vicuna.py -- --stills=review/vicuna [--render-only]
"""

import os
import shutil
import sys

import bpy
import bmesh
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'art-src', 'blender', 'exports', 'vicuna', 'vicuna.glb')
GAME = os.path.join(ROOT, 'src', 'assets', 'models', 'vicuna.glb')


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
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=12, radius1=radius_a, radius2=radius_b,
                          depth=direction.length)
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
    parts = []
    wool, belly, face, hoof = mats
    # Compact body with a pale chest and belly.
    parts.append(ellipsoid('body', (0, 0.1, 1.9), (0.28, 0.75, 0.3), wool, 'Torso'))
    parts.append(ellipsoid('chest', (0, -0.5, 1.95), (0.26, 0.28, 0.28), wool, 'Torso'))
    parts.append(ellipsoid('bib', (0, -0.52, 1.82), (0.23, 0.24, 0.22), belly, 'Torso'))
    parts.append(ellipsoid('belly', (0, 0.0, 1.72), (0.24, 0.62, 0.14), belly, 'Torso'))
    # Long, slender neck blended between the two neck bones.
    parts.append(blended_neck('neck', (0, -0.55, 2.0), (0, -0.95, 3.6), 0.13, 0.07, wool, 'Neck1', 'Neck2'))
    parts.append(ellipsoid('neck_base', (0, -0.57, 2.05), (0.16, 0.16, 0.15), wool, 'Torso', 12, 8))
    # Small head and short muzzle.
    parts.append(ellipsoid('head', (0, -1.0, 3.7), (0.13, 0.2, 0.15), face, 'Head'))
    parts.append(ellipsoid('muzzle', (0, -1.18, 3.66), (0.08, 0.11, 0.08), face, 'Head'))
    for side, sx in (('L', 1), ('R', -1)):
        parts.append(ellipsoid(f'eye_{side}', (sx * 0.1, -1.07, 3.73), (0.022, 0.03, 0.03), hoof, 'Head', 8, 6))
    # Pointed ears: two segments, not the llama's banana ears.
    for side, sx in (('L', 1), ('R', -1)):
        group = f'Ear.{side}'
        parts.append(
            capsule(f'ear_{side}_1', (sx * 0.07, -0.95, 3.76), (sx * 0.13, -0.98, 3.96), 0.035, 0.025, face, group, 8)
        )
        parts.append(
            capsule(f'ear_{side}_2', (sx * 0.13, -0.98, 3.96), (sx * 0.18, -1.03, 4.08), 0.025, 0.004, face, group, 8)
        )
    # Slender legs.
    for side, sx in (('L', 1), ('R', -1)):
        for front, y in (('Front', -0.45), ('Back', 0.6)):
            upper = f'{front}UpperLeg.{side}'
            lower = f'{front}LowerLeg.{side}'
            top = 1.8 if front == 'Front' else 1.85
            parts.append(capsule(f'{front.lower()}_upper_{side}', (sx * 0.2, y, top), (sx * 0.2, y, 0.95),
                                 0.065, 0.045, wool, upper))
            parts.append(ellipsoid(f'{front.lower()}_knee_{side}', (sx * 0.2, y, 0.95), (0.055, 0.055, 0.055),
                                   face, upper, 10, 6))
            parts.append(capsule(f'{front.lower()}_lower_{side}', (sx * 0.2, y, 0.97), (sx * 0.2, y, 0.2),
                                 0.045, 0.03, face, lower))
            parts.append(box(f'{front.lower()}_hoof_{side}', (sx * 0.18, y - 0.01, 0.1), (0.08, 0.11, 0.14), hoof, lower))
    # Short tail.
    parts.append(capsule('tail', (0, 0.75, 2.05), (0, 0.9, 1.9), 0.04, 0.015, wool, 'Tail', 8))
    return parts


def build_armature():
    data = bpy.data.armatures.new('VicunaRig')
    arm = bpy.data.objects.new('VicunaRig', data)
    bpy.context.scene.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    bones = [
        # name, head, tail, parent
        ('root', (0, 0, 0), (0, 0.001, 0.3), None),
        ('Torso', (0, -0.5, 1.9), (0, 0.7, 1.9), 'root'),
        ('Back', (0, 0.35, 2.1), (0, 0.7, 2.1), 'Torso'),
        ('Neck1', (0, -0.55, 2.0), (0, -0.7, 2.7), 'Torso'),
        ('Neck2', (0, -0.7, 2.7), (0, -0.95, 3.6), 'Neck1'),
        ('Head', (0, -0.95, 3.6), (0, -1.18, 3.66), 'Neck2'),
        ('Ear.L', (0.07, -0.95, 3.76), (0.18, -1.03, 4.08), 'Head'),
        ('Ear.R', (-0.07, -0.95, 3.76), (-0.18, -1.03, 4.08), 'Head'),
        ('FrontUpperLeg.L', (0.2, -0.45, 1.8), (0.2, -0.45, 0.95), 'root'),
        ('FrontLowerLeg.L', (0.2, -0.45, 0.95), (0.2, -0.45, 0.2), 'FrontUpperLeg.L'),
        ('FrontUpperLeg.R', (-0.2, -0.45, 1.8), (-0.2, -0.45, 0.95), 'root'),
        ('FrontLowerLeg.R', (-0.2, -0.45, 0.95), (-0.2, -0.45, 0.2), 'FrontUpperLeg.R'),
        ('BackUpperLeg.L', (0.2, 0.6, 1.85), (0.2, 0.6, 0.95), 'root'),
        ('BackLowerLeg.L', (0.2, 0.6, 0.95), (0.2, 0.6, 0.2), 'BackUpperLeg.L'),
        ('BackUpperLeg.R', (-0.2, 0.6, 1.85), (-0.2, 0.6, 0.95), 'root'),
        ('BackLowerLeg.R', (-0.2, 0.6, 0.95), (-0.2, 0.6, 0.2), 'BackUpperLeg.R'),
        ('Tail', (0, 0.75, 2.05), (0, 0.88, 1.92), 'Torso'),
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
    # Idle: a slow breath, a tail flick and one ear twitch; 100 frames at 24 fps.
    make_action(
        arm,
        'Idle',
        [
            (0, {'Neck1': (0.0, 0.0, 0.0), 'Head': (0.0, 0.0, 0.0), 'Tail': (0.0, 0.0, 0.1)}),
            (25, {'Neck1': (0.02, 0.0, 0.02), 'Head': (-0.02, 0.0, 0.03), 'Tail': (0.0, 0.0, -0.1), 'Ear.L': (0.0, 0.1, 0.0)}),
            (50, {'Neck1': (0.0, 0.0, 0.0), 'Head': (0.0, 0.0, 0.0), 'Tail': (0.0, 0.0, 0.1)}),
            (75, {'Neck1': (-0.02, 0.0, -0.02), 'Head': (0.02, 0.0, -0.03), 'Tail': (0.0, 0.0, -0.1)}),
            (100, {'Neck1': (0.0, 0.0, 0.0), 'Head': (0.0, 0.0, 0.0), 'Tail': (0.0, 0.0, 0.1)}),
        ],
    )
    # Walk: a two-beat diagonal gait; diagonal pairs alternate, the lower legs fold on the return swing.
    swing = 0.42
    fold = 0.35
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
            (9, {
                'FrontUpperLeg.L': (0, 0, 0), 'FrontUpperLeg.R': (0, 0, 0),
                'BackUpperLeg.L': (0, 0, 0), 'BackUpperLeg.R': (0, 0, 0),
                'FrontLowerLeg.L': (0.0, 0, 0), 'FrontLowerLeg.R': (fold, 0, 0),
                'BackLowerLeg.L': (fold, 0, 0), 'BackLowerLeg.R': (0.0, 0, 0),
                'Neck1': (0.0, 0, 0), 'Head': (0.0, 0, 0),
            }),
            (18, {
                'FrontUpperLeg.L': (-swing, 0, 0), 'FrontUpperLeg.R': (swing, 0, 0),
                'BackUpperLeg.L': (swing, 0, 0), 'BackUpperLeg.R': (-swing, 0, 0),
                'FrontLowerLeg.L': (0.0, 0, 0), 'FrontLowerLeg.R': (fold, 0, 0),
                'BackLowerLeg.L': (fold, 0, 0), 'BackLowerLeg.R': (0.0, 0, 0),
                'Neck1': (-0.02, 0, 0), 'Head': (0.02, 0, 0),
            }),
            (27, {
                'FrontUpperLeg.L': (0, 0, 0), 'FrontUpperLeg.R': (0, 0, 0),
                'BackUpperLeg.L': (0, 0, 0), 'BackUpperLeg.R': (0, 0, 0),
                'FrontLowerLeg.L': (fold, 0, 0), 'FrontLowerLeg.R': (0.0, 0, 0),
                'BackLowerLeg.L': (0.0, 0, 0), 'BackLowerLeg.R': (fold, 0, 0),
                'Neck1': (0.0, 0, 0), 'Head': (0.0, 0, 0),
            }),
            (35, {
                'FrontUpperLeg.L': (swing, 0, 0), 'FrontUpperLeg.R': (-swing, 0, 0),
                'BackUpperLeg.L': (-swing, 0, 0), 'BackUpperLeg.R': (swing, 0, 0),
                'FrontLowerLeg.L': (fold, 0, 0), 'FrontLowerLeg.R': (0.0, 0, 0),
                'BackLowerLeg.L': (0.0, 0, 0), 'BackLowerLeg.R': (fold, 0, 0),
                'Neck1': (0.02, 0, 0), 'Head': (-0.02, 0, 0),
            }),
        ],
    )
    # Eating: the neck folds down to the ground and sways while grazing (a loop that starts and ends down).
    down = {'Neck1': (0.6, 0, 0), 'Neck2': (0.4, 0, 0), 'Head': (-0.4, 0, 0)}
    make_action(
        arm,
        'Eating',
        [
            (0, {**down, 'Neck1': (0.6, 0, 0.04)}),
            (45, {**down, 'Neck1': (0.6, 0, -0.06), 'Head': (-0.36, 0, 0.05)}),
            (90, {**down, 'Neck1': (0.6, 0, 0.06), 'Head': (-0.42, 0, -0.04)}),
            (135, {**down, 'Neck1': (0.6, 0, -0.04)}),
            (180, {**down, 'Neck1': (0.6, 0, 0.04)}),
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
    cam.location = (5.0, -7.0, 4.0)
    cam.rotation_euler = (Vector((0, -0.1, 2.0)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    cam_data.lens = 55
    scene.camera = cam
    sun_data = bpy.data.lights.new('Sun', 'SUN')
    sun = bpy.data.objects.new('Sun', sun_data)
    scene.collection.objects.link(sun)
    sun.rotation_euler = (0.9, 0.2, 0.6)
    sun_data.energy = 3.0
    os.makedirs(directory, exist_ok=True)
    arm = bpy.data.objects['VicunaRig']
    for action_name, frames in (('Idle', (0, 50)), ('Walk', (0, 9, 18)), ('Eating', (0, 90))):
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
        material('MAT-Vicuna_Wool', '#e2c79c', 0.95),
        material('MAT-Vicuna_Belly', '#f5eee0', 0.95),
        material('MAT-Vicuna_Face', '#c09a70', 0.9),
        material('MAT-Vicuna_Hoof', '#2e2620', 0.8),
    )
    parts = build_parts(mats)
    bpy.ops.object.select_all(action='DESELECT')
    for part in parts:
        part.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    mesh = bpy.context.view_layer.objects.active
    mesh.name = 'Vicuna'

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

    # Keep the authoring scene next to the other Blender sources (`.blend` is Git LFS).
    scene_path = os.path.join(ROOT, 'art-src', 'blender', 'scenes', 'vicuna.blend')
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
    print('VICUNA', OUT, 'tris', tris, 'verts', len(mesh.data.vertices), 'materials', len(mesh.data.materials))
    if stills:
        render_stills(stills)


if __name__ == '__main__':
    main()
