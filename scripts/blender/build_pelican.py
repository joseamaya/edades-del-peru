"""Build the project pelican: the coastal flier for the shore ambient fauna.

The procedural pelican in `src/rendering/faunaModels.ts` was the last bird without a project model (see #620).
This is a stylised Peruvian pelican in flight: a white body, a pale crown, a long orange bill with its gular
pouch, grey wings with black primaries, and short tucked legs. The ~2.5 m wingspan splits into an inner and an
outer wing bone per side, like the condor's, so the rig can glide and flap. Clips: `Soar` (the glide loop the
game plays as `idle`) and `Flap`.

Game-safe output: Principled BSDF, flat colours, five materials baked to vertex colours at load, one skinned
mesh, one armature. Blender Z-up, exported Y-up; the front faces -Y in Blender, i.e. +Z in the game. Origin at
the body centre.

Run from the repository root:
  blender --background --python scripts/blender/build_pelican.py
  yarn art:models --only=pelican          # meshopt; the game copy must stay compressed
  blender --background --python scripts/blender/build_pelican.py -- --stills=review/pelican [--render-only]
"""

import os
import shutil
import sys

import bpy
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'art-src', 'blender', 'exports', 'pelican', 'pelican.glb')
GAME = os.path.join(ROOT, 'src', 'assets', 'models', 'pelican.glb')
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
    body, wing, primary, bill, skin = mats
    # Plump body, white with a pale grey wing mantle.
    parts.append(fk.ellipsoid('body', (0, 0.02, 0), (0.21, 0.5, 0.22), body, 'Torso', 20, 12))
    parts.append(fk.ellipsoid('mantle', (0, 0.04, 0.1), (0.2, 0.42, 0.14), wing, 'Torso', 16, 10))
    parts.append(fk.ellipsoid('breast', (0, -0.36, 0.02), (0.18, 0.18, 0.19), body, 'Torso', 16, 10))
    # Neck blended across both neck bones, then the small head with its crest.
    parts.append(fk.blended_neck('neck', (0, -0.42, 0.12), (0, -0.62, 0.32), 0.08, 0.06, body, 'Neck1', 'Neck2'))
    parts.append(fk.ellipsoid('head', (0, -0.7, 0.36), (0.085, 0.12, 0.1), body, 'Head', 14, 9))
    parts.append(fk.ellipsoid('crown', (0, -0.68, 0.44), (0.06, 0.09, 0.04), skin, 'Head', 12, 8))
    for side, sx in (('L', 1), ('R', -1)):
        parts.append(fk.ellipsoid(f'eye_{side}', (sx * 0.07, -0.76, 0.39), (0.014, 0.018, 0.018), primary, 'Head', 8, 6))
    # The long flat bill and the gular pouch that make a pelican read at distance.
    parts.append(fk.capsule('bill', (0, -0.78, 0.35), (0, -1.22, 0.3), 0.045, 0.012, bill, 'Head', 10))
    parts.append(fk.ellipsoid('pouch', (0, -0.96, 0.28), (0.05, 0.16, 0.07), bill, 'Head', 14, 9))
    # Wings: an inner and a swept outer plate, split at the elbow bone, with black primaries.
    inner = [(0.09, -0.28), (0.6, -0.24), (0.6, 0.26), (0.09, 0.24)]
    outer = [(0.6, -0.24), (0.98, -0.16), (1.24, 0.0), (1.28, 0.16), (0.98, 0.24), (0.6, 0.26)]
    primaries = [
        ((1.04, 0.02), (1.46, 0.2), 0.1),
        ((1.12, 0.08), (1.5, 0.32), 0.09),
        ((1.2, 0.14), (1.48, 0.42), 0.08),
    ]
    for side, sx in (('L', 1), ('R', -1)):
        for role, points, group in (('inner', inner, f'Wing{side}1'), ('outer', outer, f'Wing{side}2')):
            shape = points if sx > 0 else [(x * -1, y) for x, y in reversed(points)]
            parts.append(fk.plate(f'wing_{side}_{role}', shape, 0.1, 0.03, wing, group))
        # Black trailing edge along the outer wing.
        edge = [(0.62, 0.24), (1.0, 0.22), (1.26, 0.14), (1.26, 0.2), (1.0, 0.28), (0.62, 0.3)]
        edge = edge if sx > 0 else [(x * -1, y) for x, y in reversed(edge)]
        parts.append(fk.plate(f'wing_{side}_edge', edge, 0.1, 0.032, primary, f'Wing{side}2'))
        for i, (root, tip, width) in enumerate(primaries):
            root, tip = (root[0] * sx, root[1]), (tip[0] * sx, tip[1])
            parts.append(fk.feather(f'primary_{side}_{i}', root, tip, width, primary, f'Wing{side}2'))
    # Short fan tail.
    tail = [(-0.05, 0.4), (0.05, 0.4), (0.17, 0.66), (-0.17, 0.66)]
    parts.append(fk.plate('tail', tail, 0.03, 0.03, wing, 'Tail'))
    # Legs are tucked in flight: they read as short grey webs under the body.
    for side, sx in (('L', 1), ('R', -1)):
        parts.append(
            fk.capsule(f'leg_{side}', (sx * 0.09, 0.02, -0.16), (sx * 0.09, 0.18, -0.1), 0.04, 0.028, skin, f'Leg{side}', 8)
        )
        parts.append(fk.plate(f'foot_{side}', [(sx * 0.05, 0.14), (sx * 0.13, 0.14), (sx * 0.15, 0.24), (sx * 0.07, 0.24)], 0.036, 0.015, skin, f'Leg{side}'))
    return parts


def build_armature():
    data = bpy.data.armatures.new('PelicanRig')
    arm = bpy.data.objects.new('PelicanRig', data)
    bpy.context.scene.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    bones = [
        # name, head, tail, parent
        ('root', (0, 0, 0), (0, 0, 0.2), None),
        ('Torso', (0, -0.3, 0.02), (0, 0.45, 0.02), 'root'),
        ('Neck1', (0, -0.42, 0.12), (0, -0.53, 0.22), 'Torso'),
        ('Neck2', (0, -0.53, 0.22), (0, -0.62, 0.32), 'Neck1'),
        ('Head', (0, -0.62, 0.32), (0, -0.98, 0.31), 'Neck2'),
        ('WingL1', (0.09, -0.02, 0.1), (0.6, 0.02, 0.1), 'Torso'),
        ('WingL2', (0.6, 0.02, 0.1), (1.3, 0.12, 0.1), 'WingL1'),
        ('WingR1', (-0.09, -0.02, 0.1), (-0.6, 0.02, 0.1), 'Torso'),
        ('WingR2', (-0.6, 0.02, 0.1), (-1.3, 0.12, 0.1), 'WingR1'),
        ('Tail', (0, 0.4, 0.03), (0, 0.68, 0.03), 'Torso'),
        ('LegL', (0.09, 0.02, -0.16), (0.09, 0.2, -0.12), 'Torso'),
        ('LegR', (-0.09, 0.02, -0.16), (-0.09, 0.2, -0.12), 'Torso'),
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
    'WingL1',
    'WingL2',
    'WingR1',
    'WingR2',
    'Tail',
    'LegL',
    'LegR',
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
    # Soar: a heavy glide with the wings in a shallow dihedral, a slow roll, a tail sway and a scanning head;
    # 120 frames at 24 fps.
    dihedral = 0.08
    make_action(
        arm,
        'Soar',
        [
            (0, {'WingL1': (dihedral, 0, 0), 'WingR1': (dihedral, 0, 0), 'WingL2': (-0.05, 0, 0),
                 'WingR2': (-0.05, 0, 0), 'Tail': (0.02, 0, 0), 'Neck1': (0.03, 0, 0.05),
                 'Neck2': (0.02, 0, 0.04)}),
            (30, {'WingL1': (dihedral + 0.03, 0, 0.03), 'WingR1': (dihedral + 0.03, 0, -0.03),
                  'WingL2': (-0.04, 0, 0), 'WingR2': (-0.04, 0, 0), 'Tail': (0.02, 0.05, 0),
                  'Torso': (0, 0, 0.03), 'Neck1': (0.02, 0, -0.06), 'Neck2': (0.02, 0, -0.05)}),
            (60, {'WingL1': (dihedral, 0, 0), 'WingR1': (dihedral, 0, 0), 'WingL2': (-0.05, 0, 0),
                  'WingR2': (-0.05, 0, 0), 'Tail': (0.02, 0, 0), 'Neck1': (0.04, 0, 0.06),
                  'Neck2': (0.01, 0, 0.04), 'Head': (0.02, 0, 0.04)}),
            (90, {'WingL1': (dihedral + 0.04, 0, -0.03), 'WingR1': (dihedral + 0.04, 0, 0.03),
                  'WingL2': (-0.06, 0, 0), 'WingR2': (-0.06, 0, 0), 'Tail': (0.02, -0.05, 0),
                  'Torso': (0, 0, -0.03), 'Neck1': (0.03, 0, -0.04), 'Head': (0, 0, 0.03)}),
            (120, {'WingL1': (dihedral, 0, 0), 'WingR1': (dihedral, 0, 0), 'WingL2': (-0.05, 0, 0),
                   'WingR2': (-0.05, 0, 0), 'Tail': (0.02, 0, 0), 'Neck1': (0.03, 0, 0.05),
                   'Neck2': (0.02, 0, 0.04)}),
        ],
    )
    # Flap: a slower, deeper beat than the condor's; starts and ends on the soar pose. 30 frames.
    make_action(
        arm,
        'Flap',
        [
            (0, {'WingL1': (dihedral, 0, 0), 'WingR1': (dihedral, 0, 0), 'WingL2': (-0.05, 0, 0),
                 'WingR2': (-0.05, 0, 0), 'Tail': (0.02, 0, 0), 'Neck1': (0.03, 0, 0.05),
                 'Neck2': (0.02, 0, 0.04)}),
            (8, {'WingL1': (0.66, 0, 0), 'WingR1': (0.66, 0, 0), 'WingL2': (0.24, 0, 0),
                 'WingR2': (0.24, 0, 0), 'Torso': (-0.05, 0, 0), 'Tail': (-0.04, 0, 0),
                 'Neck1': (-0.03, 0, 0), 'Neck2': (-0.02, 0, 0), 'Head': (0.04, 0, 0)}),
            (15, {'WingL1': (-0.22, 0, 0), 'WingR1': (-0.22, 0, 0), 'WingL2': (-0.18, 0, 0),
                  'WingR2': (-0.18, 0, 0), 'Torso': (0.03, 0, 0), 'Tail': (0.05, 0, 0),
                  'Neck1': (0.04, 0, 0), 'Neck2': (0.03, 0, 0), 'Head': (-0.02, 0, 0)}),
            (23, {'WingL1': (0.3, 0, 0), 'WingR1': (0.3, 0, 0), 'WingL2': (0.06, 0, 0),
                  'WingR2': (0.06, 0, 0), 'Torso': (0.01, 0, 0), 'Neck1': (0.01, 0, 0.02),
                  'Neck2': (0.01, 0, 0.01)}),
            (30, {'WingL1': (dihedral, 0, 0), 'WingR1': (dihedral, 0, 0), 'WingL2': (-0.05, 0, 0),
                  'WingR2': (-0.05, 0, 0), 'Tail': (0.02, 0, 0), 'Neck1': (0.03, 0, 0.05),
                  'Neck2': (0.02, 0, 0.04)}),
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
    cam.location = (3.2, -3.8, 1.6)
    cam.rotation_euler = (Vector((0, -0.1, 0.15)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    cam_data.lens = 45
    scene.camera = cam
    sun_data = bpy.data.lights.new('Sun', 'SUN')
    sun = bpy.data.objects.new('Sun', sun_data)
    scene.collection.objects.link(sun)
    sun.rotation_euler = (0.9, 0.2, 0.6)
    sun_data.energy = 3.0
    os.makedirs(directory, exist_ok=True)
    arm = bpy.data.objects['PelicanRig']
    for action_name, frames in (('Soar', (0, 30)), ('Flap', (0, 8, 15))):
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
        fk.material('MAT-Pelican_Body', '#eef0ec', 0.9),
        fk.material('MAT-Pelican_Wing', '#d3d9da', 0.9),
        fk.material('MAT-Pelican_Primary', '#23262a', 0.92),
        fk.material('MAT-Pelican_Bill', '#e0a35a', 0.75),
        fk.material('MAT-Pelican_Skin', '#c9b48f', 0.85),
    )
    parts = build_parts(mats)
    bpy.ops.object.select_all(action='DESELECT')
    for part in parts:
        part.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    mesh = bpy.context.view_layer.objects.active
    mesh.name = 'Pelican'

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

    scene_path = os.path.join(ROOT, 'art-src', 'blender', 'scenes', 'pelican.blend')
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
    print('PELICAN', OUT, 'tris', tris, 'verts', len(mesh.data.vertices), 'materials', len(mesh.data.materials))
    if stills:
        render_stills(stills)


if __name__ == '__main__':
    main()
