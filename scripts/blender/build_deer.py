"""Build the project deer: the hunt animal of the coast and jungle herds.

The hunt herd reused the procedural deer template; this gives it a project-authored rig with an articulated
neck and head (see #620). It is a stylised white-tailed deer: a tan coat with a pale belly and rump, dark legs
and muzzle, large ears and a simple two-pronged antler rack, on the same four-legged bone layout as the
camelids, with `Idle`, `Walk` and `Eating` clips.

The species is documented for the Supe riparian forest (Shady, `docs/historia/campanas/caral.md`); reusing it as
the generic coast/jungle hunt animal is an inferred game abstraction, recorded in `docs/historia/fauna.md`.

Game-safe output: Principled BSDF, flat colours, five materials baked to vertex colours at load, one skinned
mesh, one armature. Blender Z-up, exported Y-up; the front faces -Y in Blender, i.e. +Z in the game. Origin
between the hooves.

Run from the repository root:
  blender --background --python scripts/blender/build_deer.py
  yarn art:models --only=deer            # meshopt; the game copy must stay compressed
  blender --background --python scripts/blender/build_deer.py -- --stills=review/deer [--render-only]
"""

import os
import shutil
import sys

import bpy
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'art-src', 'blender', 'exports', 'deer', 'deer.glb')
GAME = os.path.join(ROOT, 'src', 'assets', 'models', 'deer.glb')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import fauna_kit as fk  # noqa: E402  (needs the script directory on sys.path)


def parse_args():
    argv = sys.argv[sys.argv.index('--') + 1 :] if '--' in sys.argv else []
    stills = ''
    render_only = '--render-only' in argv
    for value in argv:
        if value.startswith('--stills='):
            stills = value.split('=', 1)[1]
    return stills, render_only


def build_parts(mats):
    parts = []
    coat, belly, leg, antler, hoof = mats
    # Compact body with the pale belly and rump patch.
    parts.append(fk.ellipsoid('body', (0, 0.02, 1.05), (0.24, 0.58, 0.3), coat, 'Torso'))
    parts.append(fk.ellipsoid('chest', (0, -0.42, 1.02), (0.22, 0.26, 0.25), coat, 'Torso'))
    parts.append(fk.ellipsoid('belly', (0, 0.0, 0.86), (0.2, 0.5, 0.12), belly, 'Torso'))
    parts.append(fk.ellipsoid('rump', (0, 0.56, 1.05), (0.18, 0.07, 0.17), belly, 'Torso', 14, 9))
    # Neck blended across both neck bones, a small head with big ears and an antler rack.
    parts.append(fk.blended_neck('neck', (0, -0.5, 1.1), (0, -0.76, 1.46), 0.13, 0.08, coat, 'Neck1', 'Neck2'))
    parts.append(fk.ellipsoid('head', (0, -0.84, 1.5), (0.11, 0.17, 0.12), coat, 'Head', 14, 9))
    parts.append(fk.ellipsoid('muzzle', (0, -1.0, 1.44), (0.06, 0.1, 0.07), leg, 'Head', 12, 8))
    parts.append(fk.ellipsoid('nose', (0, -1.09, 1.43), (0.035, 0.03, 0.03), hoof, 'Head', 8, 6))
    parts.append(fk.ellipsoid('throat', (0, -0.92, 1.36), (0.06, 0.1, 0.05), belly, 'Head', 10, 6))
    for side, sx in (('L', 1), ('R', -1)):
        parts.append(fk.ellipsoid(f'eye_{side}', (sx * 0.085, -0.94, 1.52), (0.02, 0.025, 0.025), hoof, 'Head', 8, 6))
        parts.append(
            fk.capsule(f'ear_{side}', (sx * 0.07, -0.8, 1.58), (sx * 0.2, -0.76, 1.74), 0.045, 0.012, coat, f'Ear.{side}', 8)
        )
        # A simple two-pronged antler: the main beam sweeping back, plus one brow tine.
        parts.append(
            fk.capsule(f'antler_{side}', (sx * 0.06, -0.79, 1.6), (sx * 0.17, -0.62, 2.02), 0.028, 0.008, antler, 'Head', 8)
        )
        parts.append(
            fk.capsule(f'antler_tine_{side}', (sx * 0.11, -0.71, 1.82), (sx * 0.3, -0.66, 1.98), 0.016, 0.005, antler, 'Head', 8)
        )
    # Slender legs with dark lower legs and hooves.
    for side, sx in (('L', 1), ('R', -1)):
        for front, y, top in (('Front', -0.35, 0.92), ('Back', 0.45, 0.95)):
            upper = f'{front}UpperLeg.{side}'
            lower = f'{front}LowerLeg.{side}'
            parts.append(fk.capsule(f'{front.lower()}_upper_{side}', (sx * 0.17, y, top), (sx * 0.17, y, 0.5), 0.07, 0.045, coat, upper))
            parts.append(fk.ellipsoid(f'{front.lower()}_knee_{side}', (sx * 0.17, y, 0.5), (0.05, 0.05, 0.05), leg, upper, 10, 6))
            parts.append(fk.capsule(f'{front.lower()}_lower_{side}', (sx * 0.17, y, 0.5), (sx * 0.17, y, 0.1), 0.04, 0.025, leg, lower))
            parts.append(fk.box(f'{front.lower()}_hoof_{side}', (sx * 0.16, y - 0.01, 0.05), (0.07, 0.1, 0.1), hoof, lower))
    # Short white tail.
    parts.append(fk.capsule('tail', (0, 0.56, 1.18), (0, 0.68, 1.0), 0.05, 0.02, belly, 'Tail', 8))
    return parts


def build_armature():
    data = bpy.data.armatures.new('DeerRig')
    arm = bpy.data.objects.new('DeerRig', data)
    bpy.context.scene.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    bones = [
        # name, head, tail, parent
        ('root', (0, 0, 0), (0, 0.001, 0.3), None),
        ('Torso', (0, -0.5, 1.05), (0, 0.55, 1.05), 'root'),
        ('Neck1', (0, -0.5, 1.1), (0, -0.63, 1.28), 'Torso'),
        ('Neck2', (0, -0.63, 1.28), (0, -0.76, 1.46), 'Neck1'),
        ('Head', (0, -0.76, 1.46), (0, -1.0, 1.44), 'Neck2'),
        ('Ear.L', (0.07, -0.8, 1.58), (0.2, -0.76, 1.74), 'Head'),
        ('Ear.R', (-0.07, -0.8, 1.58), (-0.2, -0.76, 1.74), 'Head'),
        ('FrontUpperLeg.L', (0.17, -0.35, 0.92), (0.17, -0.35, 0.5), 'root'),
        ('FrontLowerLeg.L', (0.17, -0.35, 0.5), (0.17, -0.35, 0.1), 'FrontUpperLeg.L'),
        ('FrontUpperLeg.R', (-0.17, -0.35, 0.92), (-0.17, -0.35, 0.5), 'root'),
        ('FrontLowerLeg.R', (-0.17, -0.35, 0.5), (-0.17, -0.35, 0.1), 'FrontUpperLeg.R'),
        ('BackUpperLeg.L', (0.17, 0.45, 0.95), (0.17, 0.45, 0.5), 'root'),
        ('BackLowerLeg.L', (0.17, 0.45, 0.5), (0.17, 0.45, 0.1), 'BackUpperLeg.L'),
        ('BackUpperLeg.R', (-0.17, 0.45, 0.95), (-0.17, 0.45, 0.5), 'root'),
        ('BackLowerLeg.R', (-0.17, 0.45, 0.5), (-0.17, 0.45, 0.1), 'BackUpperLeg.R'),
        ('Tail', (0, 0.56, 1.18), (0, 0.68, 1.0), 'Torso'),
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
    # Idle: a breath, a tail flick and one ear twitch; 100 frames at 24 fps.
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
    # Walk: a light two-beat diagonal gait; the lower legs fold on the return swing.
    swing = 0.38
    fold = 0.32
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
    # Eating: the neck folds down and the head sways while grazing (a loop that starts and ends down).
    down = {'Neck1': (0.95, 0, 0), 'Neck2': (0.5, 0, 0), 'Head': (-0.62, 0, 0)}
    make_action(
        arm,
        'Eating',
        [
            (0, {**down, 'Neck1': (0.95, 0, 0.03)}),
            (45, {**down, 'Neck1': (0.95, 0, -0.05), 'Head': (-0.58, 0, 0.04)}),
            (90, {**down, 'Neck1': (0.95, 0, 0.05), 'Head': (-0.66, 0, -0.03)}),
            (135, {**down, 'Neck1': (0.95, 0, -0.03)}),
            (180, {**down, 'Neck1': (0.95, 0, 0.03)}),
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
    cam.location = (3.6, -4.4, 2.2)
    cam.rotation_euler = (Vector((0, -0.15, 1.0)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    cam_data.lens = 50
    scene.camera = cam
    sun_data = bpy.data.lights.new('Sun', 'SUN')
    sun = bpy.data.objects.new('Sun', sun_data)
    scene.collection.objects.link(sun)
    sun.rotation_euler = (0.9, 0.2, 0.6)
    sun_data.energy = 3.0
    os.makedirs(directory, exist_ok=True)
    arm = bpy.data.objects['DeerRig']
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
        fk.material('MAT-Deer_Coat', '#a9764a', 0.95),
        fk.material('MAT-Deer_Belly', '#efe7d8', 0.95),
        fk.material('MAT-Deer_Leg', '#6f4f34', 0.92),
        fk.material('MAT-Deer_Antler', '#d9cfb8', 0.8),
        fk.material('MAT-Deer_Hoof', '#2e2620', 0.8),
    )
    parts = build_parts(mats)
    bpy.ops.object.select_all(action='DESELECT')
    for part in parts:
        part.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    mesh = bpy.context.view_layer.objects.active
    mesh.name = 'Deer'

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

    scene_path = os.path.join(ROOT, 'art-src', 'blender', 'scenes', 'deer.blend')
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
    print('DEER', OUT, 'tris', tris, 'verts', len(mesh.data.vertices), 'materials', len(mesh.data.materials))
    if stills:
        render_stills(stills)


if __name__ == '__main__':
    main()
