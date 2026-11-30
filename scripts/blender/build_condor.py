"""Build the project condor: the Andean flier for the highland ambient fauna.

The procedural condor in `src/rendering/faunaModels.ts` was the last Andean bird without a project model
(see #620). This is a stylised Andean condor in flight: a black body with a white neck ruff and a pale
hooked beak, a ~3 m wingspan split into an inner and an outer wing bone, and a fanned tail, so the rig can
soar and flap. Clips: `Soar` (the gliding loop the game plays as `idle`) and `Flap`.

Game-safe output: Principled BSDF, flat colours, three materials, one skinned mesh, one armature.
Blender Z-up, exported Y-up; the front faces -Y in Blender, i.e. +Z in the game. Origin at the body centre.

Run from the repository root:
  blender --background --python scripts/blender/build_condor.py
  yarn art:models --only=condor           # meshopt; the game copy must stay compressed
  blender --background --python scripts/blender/build_condor.py -- --stills=review/condor [--render-only]
"""

import os
import shutil
import sys

import bpy
import bmesh
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'art-src', 'blender', 'exports', 'condor', 'condor.glb')
GAME = os.path.join(ROOT, 'src', 'assets', 'models', 'condor.glb')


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


def ellipsoid(name, centre, radii, mat, group, segments=20, rings=12, smooth=True):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segments, v_segments=rings, radius=1.0)
    c = Vector(centre)
    for v in bm.verts:
        v.co = Vector((v.co.x * radii[0], v.co.y * radii[1], v.co.z * radii[2])) + c
    return object_from(name, bm, mat, group, smooth)


def capsule(name, a, b, radius_a, radius_b, mat, group, segments=12, smooth=True):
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


def plate(name, points, z, thickness, mat, group, smooth=False):
    """A flat planform in the XY plane (wing / tail), extruded `thickness` around `z`."""
    bm = bmesh.new()
    top = [bm.verts.new((x, y, z + thickness / 2)) for x, y in points]
    bottom = [bm.verts.new((x, y, z - thickness / 2)) for x, y in points]
    bm.faces.new(top)
    bm.faces.new(list(reversed(bottom)))
    n = len(points)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((top[i], top[j], bottom[j], bottom[i]))
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    return object_from(name, bm, mat, group, smooth)


def feather(name, root, tip, width, mat, group):
    """A tapered primary: a quad from `root` to `tip`, `width` wide at the root, in the wing plane."""
    a, b = Vector((*root, 0.0)), Vector((*tip, 0.0))
    direction = (b - a).normalized()
    normal = Vector((-direction.y, direction.x, 0.0))
    ra, rb = normal * (width / 2), normal * (width * 0.18)
    points = [
        (a.x + ra.x, a.y + ra.y),
        (b.x + rb.x, b.y + rb.y),
        (b.x - rb.x, b.y - rb.y),
        (a.x - ra.x, a.y - ra.y),
    ]
    return plate(name, points, 0.1, 0.02, mat, group)


def build_parts(mats):
    parts = []
    body, ruff, beak, skin = mats
    # Plump body and the white neck ruff that reads as a condor from below.
    parts.append(ellipsoid('body', (0, 0.02, 0), (0.19, 0.44, 0.2), body, 'Torso'))
    parts.append(ellipsoid('chest', (0, -0.3, 0.02), (0.17, 0.2, 0.17), body, 'Torso'))
    parts.append(ellipsoid('ruff', (0, -0.44, 0.09), (0.17, 0.09, 0.15), ruff, 'Torso', 16, 10))
    # Bare neck and head, with a hooked ivory beak; the iris is the only dark detail on the head.
    parts.append(capsule('neck', (0, -0.42, 0.09), (0, -0.63, 0.22), 0.075, 0.055, skin, 'Neck1', 10))
    parts.append(ellipsoid('head', (0, -0.71, 0.24), (0.075, 0.11, 0.08), skin, 'Head', 14, 9))
    parts.append(capsule('beak', (0, -0.78, 0.235), (0, -0.9, 0.215), 0.045, 0.022, beak, 'Head', 10))
    parts.append(capsule('beak_hook', (0, -0.9, 0.215), (0, -0.93, 0.16), 0.022, 0.005, beak, 'Head', 8))
    for side, sx in (('L', 1), ('R', -1)):
        parts.append(ellipsoid(f'eye_{side}', (sx * 0.058, -0.76, 0.265), (0.014, 0.018, 0.018), body, 'Head', 8, 6))
    # Wings: an inner plate and a swept outer plate per side, split at the elbow bone, plus splayed
    # primaries at the tip so the silhouette reads as a condor from below.
    inner = [(0.1, -0.26), (0.62, -0.22), (0.62, 0.26), (0.1, 0.22)]
    outer = [(0.62, -0.22), (1.02, -0.14), (1.36, 0.0), (1.42, 0.16), (1.02, 0.22), (0.62, 0.26)]
    primaries = [
        ((1.16, 0.02), (1.62, 0.24), 0.09),
        ((1.24, 0.08), (1.68, 0.38), 0.09),
        ((1.32, 0.14), (1.68, 0.5), 0.08),
        ((1.4, 0.2), (1.58, 0.6), 0.07),
    ]
    for side, sx in (('L', 1), ('R', -1)):
        shapes = [('inner', inner, f'Wing{side}1'), ('outer', outer, f'Wing{side}2')]
        for role, points, group in shapes:
            shape = points if sx > 0 else [(x * -1, y) for x, y in reversed(points)]
            parts.append(plate(f'wing_{side}_{role}', shape, 0.1, 0.03, body, group))
        for i, (root, tip, width) in enumerate(primaries):
            root, tip = (root[0] * sx, root[1]), (tip[0] * sx, tip[1])
            parts.append(feather(f'primary_{side}_{i}', root, tip, width, body, f'Wing{side}2'))
    # Fanned tail, split down the middle so each half follows the tail bone.
    tail = [(-0.04, 0.36), (0.04, 0.36), (0.2, 0.72), (-0.2, 0.72)]
    parts.append(plate('tail', tail, 0.02, 0.03, body, 'Tail'))
    # Tucked legs: the flier never stands, so these only read from below.
    for side, sx in (('L', 1), ('R', -1)):
        parts.append(capsule(f'leg_{side}', (sx * 0.08, 0.02, -0.16), (sx * 0.08, 0.16, -0.12), 0.035, 0.025, beak, f'Leg{side}', 8))
    return parts


def build_armature():
    data = bpy.data.armatures.new('CondorRig')
    arm = bpy.data.objects.new('CondorRig', data)
    bpy.context.scene.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    bones = [
        # name, head, tail, parent
        ('root', (0, 0, 0), (0, 0, 0.2), None),
        ('Torso', (0, -0.3, 0.02), (0, 0.4, 0.02), 'root'),
        ('Neck1', (0, -0.42, 0.09), (0, -0.53, 0.16), 'Torso'),
        ('Neck2', (0, -0.53, 0.16), (0, -0.64, 0.22), 'Neck1'),
        ('Head', (0, -0.64, 0.22), (0, -0.9, 0.2), 'Neck2'),
        ('WingL1', (0.12, -0.02, 0.1), (0.62, 0.02, 0.1), 'Torso'),
        ('WingL2', (0.62, 0.02, 0.1), (1.42, 0.14, 0.1), 'WingL1'),
        ('WingR1', (-0.12, -0.02, 0.1), (-0.62, 0.02, 0.1), 'Torso'),
        ('WingR2', (-0.62, 0.02, 0.1), (-1.42, 0.14, 0.1), 'WingR1'),
        ('Tail', (0, 0.36, 0.02), (0, 0.72, 0.02), 'Torso'),
        ('LegL', (0.08, 0.02, -0.16), (0.08, 0.16, -0.12), 'Torso'),
        ('LegR', (-0.08, 0.02, -0.16), (-0.08, 0.16, -0.12), 'Torso'),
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
    # Soar: wings held in a shallow dihedral with a slow roll and a scanning head; 120 frames at 24 fps.
    dihedral = 0.1
    make_action(
        arm,
        'Soar',
        [
            (0, {'WingL1': (dihedral, 0, 0), 'WingR1': (dihedral, 0, 0), 'WingL2': (-0.04, 0, 0),
                 'WingR2': (-0.04, 0, 0), 'Tail': (0.03, 0, 0), 'Head': (0, 0, 0.05)}),
            (30, {'WingL1': (dihedral + 0.04, 0, 0.03), 'WingR1': (dihedral + 0.04, 0, -0.03),
                  'WingL2': (-0.03, 0, 0), 'WingR2': (-0.03, 0, 0), 'Tail': (0.02, 0.05, 0),
                  'Torso': (0, 0, 0.04), 'Head': (0, 0, -0.06)}),
            (60, {'WingL1': (dihedral, 0, 0), 'WingR1': (dihedral, 0, 0), 'WingL2': (-0.04, 0, 0),
                  'WingR2': (-0.04, 0, 0), 'Tail': (0.03, 0, 0), 'Head': (0.02, 0, 0.06)}),
            (90, {'WingL1': (dihedral + 0.05, 0, -0.03), 'WingR1': (dihedral + 0.05, 0, 0.03),
                  'WingL2': (-0.05, 0, 0), 'WingR2': (-0.05, 0, 0), 'Tail': (0.02, -0.05, 0),
                  'Torso': (0, 0, -0.04), 'Head': (0, 0, 0.03)}),
            (120, {'WingL1': (dihedral, 0, 0), 'WingR1': (dihedral, 0, 0), 'WingL2': (-0.04, 0, 0),
                   'WingR2': (-0.04, 0, 0), 'Tail': (0.03, 0, 0), 'Head': (0, 0, 0.05)}),
        ],
    )
    # Flap: a two-beat wing beat that starts and ends near the soar pose, so switching in and out of the glide
    # is a lift, not a pop. The outer wing trails the inner one and the body rocks gently. 24 frames.
    make_action(
        arm,
        'Flap',
        [
            (0, {'WingL1': (dihedral, 0, 0), 'WingR1': (dihedral, 0, 0), 'WingL2': (-0.04, 0, 0),
                 'WingR2': (-0.04, 0, 0), 'Tail': (0.03, 0, 0)}),
            (6, {'WingL1': (0.6, 0, 0), 'WingR1': (0.6, 0, 0), 'WingL2': (0.2, 0, 0),
                 'WingR2': (0.2, 0, 0), 'Torso': (-0.05, 0, 0), 'Tail': (-0.05, 0, 0)}),
            (12, {'WingL1': (-0.24, 0, 0), 'WingR1': (-0.24, 0, 0), 'WingL2': (-0.16, 0, 0),
                  'WingR2': (-0.16, 0, 0), 'Torso': (0.03, 0, 0), 'Tail': (0.06, 0, 0), 'Head': (0.03, 0, 0)}),
            (18, {'WingL1': (0.24, 0, 0), 'WingR1': (0.24, 0, 0), 'WingL2': (0.04, 0, 0),
                  'WingR2': (0.04, 0, 0), 'Torso': (0.01, 0, 0), 'Head': (-0.02, 0, 0)}),
            (24, {'WingL1': (dihedral, 0, 0), 'WingR1': (dihedral, 0, 0), 'WingL2': (-0.04, 0, 0),
                  'WingR2': (-0.04, 0, 0), 'Tail': (0.03, 0, 0)}),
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
    cam.location = (3.2, -3.6, 1.6)
    cam.rotation_euler = (Vector((0, 0, 0.1)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    cam_data.lens = 45
    scene.camera = cam
    sun_data = bpy.data.lights.new('Sun', 'SUN')
    sun = bpy.data.objects.new('Sun', sun_data)
    scene.collection.objects.link(sun)
    sun.rotation_euler = (0.9, 0.2, 0.6)
    sun_data.energy = 3.0
    os.makedirs(directory, exist_ok=True)
    arm = bpy.data.objects['CondorRig']
    for action_name, frames in (('Soar', (0, 30)), ('Flap', (0, 6, 12))):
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
        material('MAT-Condor_Body', '#232022', 0.92),
        material('MAT-Condor_Ruff', '#efe9dd', 0.9),
        material('MAT-Condor_Beak', '#d9d2c2', 0.7),
        material('MAT-Condor_Skin', '#b0a094', 0.85),
    )
    parts = build_parts(mats)
    bpy.ops.object.select_all(action='DESELECT')
    for part in parts:
        part.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    mesh = bpy.context.view_layer.objects.active
    mesh.name = 'Condor'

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

    scene_path = os.path.join(ROOT, 'art-src', 'blender', 'scenes', 'condor.blend')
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
    print('CONDOR', OUT, 'tris', tris, 'verts', len(mesh.data.vertices), 'materials', len(mesh.data.materials))
    if stills:
        render_stills(stills)


if __name__ == '__main__':
    main()
