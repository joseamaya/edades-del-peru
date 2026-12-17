"""Turn the Tripo Túpac Amaru sheet into an RTS hero on the shared humanoid rig.

The Tripo GLB is a character sheet in 3D: four separate figures (a front three-quarter body, a
profile, a back view and a bust) laid along glTF Z, each facing +X. Only the front body is kept.
It is turned to face -Y, put on the ground at the shared body's height, decimated to a unit
budget and its 4K textures are baked onto a single 1024 px atlas of the low mesh.

Rigging fits the shared 65-bone skeleton (tambotoco_hero.glb: same bones and clips as every
humanoid) to the figure's arms-down pose, weights the mesh there with bone heat on a manifold
proxy, then inverse-skins every vertex back into the skeleton's T rest pose. The shared clips
therefore play unchanged, and re-posing the rest reproduces the sculpt exactly.

Run (stage 1 = isolate/decimate/bake, stage 2 = rig/export):
  blender --background --python scripts/blender/build_tupac_tripo_hero.py -- --src=<tripo.glb>
The 50 MB Tripo source is not tracked; pass its path.
"""

import math
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
HERO_SRC = os.path.join(ROOT, 'src/assets/models/tambotoco_hero.glb')
WORKER_SRC = os.path.join(ROOT, 'src/assets/models/caral_worker.glb')
REVIEW = os.path.join(ROOT, 'review/tupac_tripo')
GLB_OUT = os.path.join(ROOT, 'src/assets/models/tupac_amaru_hero.glb')

# Blender Y slab (glTF -Z) of the front body in the sheet; the other three figures are dropped.
FRONT_SLAB = (-0.5, -0.222)
TARGET_HEIGHT = 1.84  # crown of the headband; the shared body tops out at 1.82 without hair
TARGET_TRIS = 14000
TWIST = math.radians(-15)
TEX_SIZE = 1024


def arg(name, default=None):
    argv = sys.argv[sys.argv.index('--') + 1 :] if '--' in sys.argv else []
    for item in argv:
        if item.startswith(f'--{name}='):
            return item.split('=', 1)[1]
    return default


def mesh_tris(obj):
    return sum(len(poly.vertices) - 2 for poly in obj.data.polygons)


def isolate_front_body(src):
    bpy.ops.wm.read_homefile(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src)
    obj = next(o for o in bpy.data.objects if o.type == 'MESH')
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    mesh = obj.data
    co = np.empty(len(mesh.vertices) * 3, dtype=np.float32)
    mesh.vertices.foreach_get('co', co)
    co = co.reshape(-1, 3)
    keep = (co[:, 1] > FRONT_SLAB[0]) & (co[:, 1] < FRONT_SLAB[1])
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[v for v, k in zip(bm.verts, keep) if not k], context='VERTS')
    # gltfpack splits vertices at every UV seam; weld them so decimation does not open cracks.
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    # Drop crumbs from the neighbouring figure: keep the largest connected parts only.
    bm.verts.ensure_lookup_table()
    seen = set()
    parts = []
    for vert in bm.verts:
        if vert.index in seen:
            continue
        stack = [vert]
        part = []
        seen.add(vert.index)
        while stack:
            cur = stack.pop()
            part.append(cur)
            for edge in cur.link_edges:
                other = edge.other_vert(cur)
                if other.index not in seen:
                    seen.add(other.index)
                    stack.append(other)
        parts.append(part)
    parts.sort(key=len, reverse=True)
    biggest = len(parts[0])
    doomed = [v for part in parts if len(part) < biggest * 0.002 for v in part]
    print('PARTS', len(parts), 'sizes', [len(p) for p in parts[:8]], 'dropped verts', len(doomed))
    bmesh.ops.delete(bm, geom=doomed, context='VERTS')
    bm.to_mesh(mesh)
    bm.free()

    # The sheet's front body faces +X: turn it a quarter to face -Y like every rig (on the vertices
    # themselves; the object stays unrotated).
    co = np.empty(len(mesh.vertices) * 3, dtype=np.float32)
    mesh.vertices.foreach_get('co', co)
    co = co.reshape(-1, 3)
    co = np.stack([co[:, 1], -co[:, 0], co[:, 2]], axis=1)
    # It stands a little turned to its right (left elbow and foot ~0.1 m behind the right ones); square
    # the shoulders and feet to X so the skeleton's T rest fits both sides alike.
    c, s_ = math.cos(TWIST), math.sin(TWIST)
    co = np.stack([c * co[:, 0] - s_ * co[:, 1], s_ * co[:, 0] + c * co[:, 1], co[:, 2]], axis=1)
    lo, hi = co.min(axis=0), co.max(axis=0)
    scale = TARGET_HEIGHT / (hi[2] - lo[2])
    feet = co[co[:, 2] < lo[2] + 0.05 * (hi[2] - lo[2])]
    center = feet[:, :2].mean(axis=0)
    co[:, 0] -= center[0]
    co[:, 1] -= center[1]
    co[:, 2] -= lo[2]
    co *= scale
    mesh.vertices.foreach_set('co', co.reshape(-1))
    mesh.update()
    obj.name = 'TripoHigh'
    print('HIGH tris', mesh_tris(obj), 'scale', scale, 'bbox', co.min(axis=0), co.max(axis=0))
    return obj


def make_low(high):
    low = high.copy()
    low.data = high.data.copy()
    low.name = 'GEO-Tupac_Body'
    low.data.name = 'GEO-Tupac_Body'
    bpy.context.scene.collection.objects.link(low)
    mod = low.modifiers.new('Decimate', 'DECIMATE')
    mod.ratio = TARGET_TRIS / mesh_tris(high)
    bpy.context.view_layer.objects.active = low
    bpy.ops.object.select_all(action='DESELECT')
    low.select_set(True)
    bpy.ops.object.modifier_apply(modifier=mod.name)
    # Fresh atlas for the bake: the Tripo UVs are hundreds of tiny islands.
    while low.data.uv_layers:
        low.data.uv_layers.remove(low.data.uv_layers[0])
    low.data.uv_layers.new(name='UVMap')
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.004, area_weight=0.0)
    bpy.ops.uv.pack_islands(margin=0.003, rotate=True)
    bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.shade_smooth()
    print('LOW tris', mesh_tris(low), 'verts', len(low.data.vertices))
    return low


def bake(high, low):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 8
    low.data.materials.clear()
    mat = bpy.data.materials.new('MAT-Tupac_Tripo')
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    bsdf = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Roughness'].default_value = 0.7
    low.data.materials.append(mat)
    images = {}
    for kind, colorspace in (('color', 'sRGB'), ('normal', 'Non-Color')):
        image = bpy.data.images.new(f'Tupac_{kind}', TEX_SIZE, TEX_SIZE, alpha=False)
        image.colorspace_settings.name = colorspace
        images[kind] = image
    tex_nodes = {}
    for kind, image in images.items():
        node = nodes.new('ShaderNodeTexImage')
        node.image = image
        tex_nodes[kind] = node
    bake_settings = scene.render.bake
    bake_settings.use_selected_to_active = True
    bake_settings.use_cage = False
    bake_settings.cage_extrusion = 0.03
    bake_settings.max_ray_distance = 0.08
    bake_settings.margin = 6
    bpy.ops.object.select_all(action='DESELECT')
    high.select_set(True)
    low.select_set(True)
    bpy.context.view_layer.objects.active = low
    for kind in ('color', 'normal'):
        nodes.active = tex_nodes[kind]
        if kind == 'color':
            bake_settings.use_pass_direct = False
            bake_settings.use_pass_indirect = False
            bake_settings.use_pass_color = True
            bpy.ops.object.bake(type='DIFFUSE')
        else:
            bake_settings.normal_space = 'TANGENT'
            bpy.ops.object.bake(type='NORMAL')
        path = os.path.join(REVIEW, f'tupac_{kind}.png')
        images[kind].filepath_raw = path
        images[kind].file_format = 'PNG'
        images[kind].save()
        print('BAKED', kind, path)
    links = mat.node_tree.links
    links.new(tex_nodes['color'].outputs['Color'], bsdf.inputs['Base Color'])
    normal_map = nodes.new('ShaderNodeNormalMap')
    links.new(tex_nodes['normal'].outputs['Color'], normal_map.inputs['Color'])
    links.new(normal_map.outputs['Normal'], bsdf.inputs['Normal'])


def stage1():
    os.makedirs(REVIEW, exist_ok=True)
    src = arg('src')
    if not src:
        raise SystemExit('pass --src=<tripo.glb>')
    high = isolate_front_body(src)
    low = make_low(high)
    bake(high, low)
    bpy.data.objects.remove(high, do_unlink=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(REVIEW, 'stage1.blend'))
    print('SAVED stage1')



def import_shared_rig():
    """The hero GLB's armature and clips, with its meshes dropped."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=HERO_SRC)
    imported = [o for o in bpy.data.objects if o not in before]
    arm = next(o for o in imported if o.type == 'ARMATURE')
    for obj in imported:
        if obj is not arm:
            bpy.data.objects.remove(obj, do_unlink=True)
    for action in bpy.data.actions:
        action.use_fake_user = True
    # The importer stores each clip as an NLA track: mute them while fitting (the pose must start at
    # rest) and unmute them for the export, which writes one glTF animation per track.
    if arm.animation_data:
        arm.animation_data.action = None
        for track in arm.animation_data.nla_tracks:
            track.mute = True
    print('NLA', [t.name for t in arm.animation_data.nla_tracks] if arm.animation_data else None)
    return arm


def mesh_coords(obj):
    co = np.empty(len(obj.data.vertices) * 3, dtype=np.float64)
    obj.data.vertices.foreach_get('co', co)
    return co.reshape(-1, 3)


def aim_bone(arm, name, target_dir):
    """Rotate a pose bone so its rest direction points along `target_dir` (armature space)."""
    pbone = arm.pose.bones[name]
    bpy.context.view_layer.update()
    head = pbone.head.copy()
    current = (pbone.tail - head).normalized()
    delta = current.rotation_difference(Vector(target_dir).normalized())
    # Apply the armature-space delta on top of the current pose matrix.
    mat = pbone.matrix.copy()
    loc = mat.to_translation()
    rot = (delta.to_matrix().to_4x4() @ mat.to_3x3().to_4x4())
    rot.translation = loc
    pbone.matrix = rot
    bpy.context.view_layer.update()


def vertex_colours(obj):
    """Mean baked colour per vertex: white stockings and cuffs, skin, against the dark cloth."""
    me = obj.data
    image = next(img for img in bpy.data.images if img.name.startswith('Tupac_color'))
    w, h = image.size
    px = np.empty(w * h * 4, dtype=np.float32)
    image.pixels.foreach_get(px)
    px = px.reshape(h, w, 4)
    uv = np.empty(len(me.loops) * 2)
    me.uv_layers[0].data.foreach_get('uv', uv)
    uv = uv.reshape(-1, 2)
    vi = np.empty(len(me.loops), dtype=np.int64)
    me.loops.foreach_get('vertex_index', vi)
    rgb = px[np.clip((uv[:, 1] * h).astype(int), 0, h - 1), np.clip((uv[:, 0] * w).astype(int), 0, w - 1), :3]
    total = np.zeros((len(me.vertices), 3))
    count = np.zeros(len(me.vertices))
    np.add.at(total, vi, rgb)
    np.add.at(count, vi, 1)
    return total / np.maximum(count, 1)[:, None]


def band_centre(co, mask, z, half=0.02):
    pts = co[mask & (np.abs(co[:, 2] - z) < half)]
    return pts.mean(axis=0) if len(pts) else None


def landmarks(low):
    """Joint positions of the sculpt, from its silhouette and its baked colours.

    Knee: the breeches end just below it, where the white stocking starts. Ankle: the top of the
    shoe, where the stocking ends. Hip: the crotch plus a hand's width. Shoulder: where the chest
    band narrows into the neck. Wrist: a hand above the fingertips of the hanging arm.
    """
    co = mesh_coords(low)
    rgb = vertex_colours(low)
    lum = rgb.mean(axis=1)
    skin = (rgb[:, 0] - rgb[:, 2] > 0.1) & (rgb[:, 0] > rgb[:, 1]) & (lum > 0.15) & (lum < 0.6)
    lm = {}
    for side, sign in (('l', 1.0), ('r', -1.0)):
        leg = (sign * co[:, 0] > 0.03) & (np.abs(co[:, 0]) < 0.3) & (co[:, 2] < 0.75)
        zs = np.arange(0.06, 0.6, 0.01)
        bright = [z for z in zs if (sel := leg & (np.abs(co[:, 2] - z) < 0.012)).sum() and lum[sel].mean() > 0.4]
        stocking_top, stocking_bottom = max(bright), min(bright)
        knee_z = stocking_top + 0.05
        ankle_z = stocking_bottom - 0.03
        lm[f'knee_{side}'] = band_centre(co, leg, knee_z, 0.03)
        lm[f'ankle_{side}'] = band_centre(co, leg, ankle_z, 0.025)
        lm[f'knee_{side}'][2] = knee_z
        lm[f'ankle_{side}'][2] = ankle_z
        shoe = co[leg & (co[:, 2] < 0.07)][:, :2]
        shoe = shoe - shoe.mean(axis=0)
        _, vecs = np.linalg.eigh(np.cov(shoe.T))
        toe = vecs[:, 1] if vecs[1, 1] < 0 else -vecs[:, 1]
        lm[f'toe_{side}'] = toe
    # The coat hides the hips and the hair widens the neck band, so both come from proportions:
    # the thigh 1.15 times the shin (femur to tibia, joint to joint; it puts the hips a hand below the
    # sash), and the shoulder joint as far below the headband as on the
    # shared body (0.29 m).
    shin = np.mean([lm[f'knee_{x}'][2] - lm[f'ankle_{x}'][2] for x in ('l', 'r')])
    lm['hip_z'] = np.mean([lm[f'knee_{x}'][2] for x in ('l', 'r')]) + 1.15 * shin
    lm['head_c'] = band_centre(co, np.ones(len(co), bool), 1.72, 0.02)
    lm['shoulder_z'] = lm['head_c'][2] - 0.29
    # Wrist: the white lace cuff. Hand: the skin just below it (the coat beside it is not the hand).
    for side, sign in (('l', 1.0), ('r', -1.0)):
        cuff = (lum > 0.55) & (sign * co[:, 0] > 0.18) & (co[:, 2] > 0.7) & (co[:, 2] < 1.2)
        wrist = co[cuff].mean(axis=0)
        wrist[2] -= 0.02
        near = np.linalg.norm(co[:, :2] - wrist[:2], axis=1) < 0.12
        hand = co[skin & near & (co[:, 2] < wrist[2]) & (co[:, 2] > wrist[2] - 0.25)]
        lm[f'wrist_{side}'] = wrist
        lm[f'hand_{side}'] = hand.mean(axis=0)
        lm[f'arm_len_{side}'] = (lm['shoulder_z'] - wrist[2]) + 0.02
    # Posture: pelvis band centre to the headband ring centre.
    torso = np.abs(co[:, 0]) < 0.16
    lm['pelvis_c'] = band_centre(co, torso, lm['hip_z'] + 0.05, 0.03)
    print('LANDMARKS', {k: np.round(v, 3).tolist() if hasattr(v, '__len__') else round(float(v), 3) for k, v in lm.items()})
    return lm


def refit_rest(arm, lm):
    """Give the shared skeleton the sculpt's proportions, keeping every bone's rest direction.

    Only lengths and offsets change, so each clip (rotations relative to the rest) still plays: the
    knees bend at the sculpt's knees, the elbows at its elbows. Feet keep their ground contact.
    """
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = arm
    arm.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm.data.edit_bones
    old = {b.name: (b.head.copy(), b.tail.copy()) for b in eb}
    vec = {n: t - h for n, (h, t) in old.items()}
    off = {b.name: (old[b.name][0] - old[b.parent.name][1]) if b.parent else old[b.name][0].copy() for b in eb}

    def layout(spine_scale):
        heads = {}
        tails = {}

        def walk(b):
            head = (tails[b.parent.name] + off[b.name]) if b.parent else off[b.name]
            heads[b.name] = head
            tails[b.name] = head + vec_new(b.name, spine_scale)
            for child in b.children:
                walk(child)

        walk(eb['root'])
        return heads, tails

    lengths = {}
    hip_z = lm['hip_z']
    for side in ('l', 'r'):
        knee_z = (lm[f'knee_{side}'][2])
        ankle_z = lm[f'ankle_{side}'][2]
        lengths[f'thigh_{side}'] = (hip_z - knee_z) / abs(vec[f'thigh_{side}'].z) * vec[f'thigh_{side}'].length
        lengths[f'calf_{side}'] = (knee_z - ankle_z) / abs(vec[f'calf_{side}'].z) * vec[f'calf_{side}'].length
        # The arm hangs nearly straight: its shoulder-to-wrist drop is its length, split like the rig's.
        upper, lower = vec[f'upperarm_{side}'].length, vec[f'lowerarm_{side}'].length
        reach = lm[f'arm_len_{side}']
        lengths[f'upperarm_{side}'] = reach * upper / (upper + lower)
        lengths[f'lowerarm_{side}'] = reach * lower / (upper + lower)
    spine_bones = ('pelvis', 'spine_01', 'spine_02', 'spine_03')

    def vec_new(name, spine_scale):
        if name in lengths:
            return vec[name].normalized() * lengths[name]
        if name in spine_bones:
            return vec[name] * spine_scale
        return vec[name]

    # Pelvis height puts the hips at hip_z; then the spine stretches until the shoulders reach theirs.
    thigh_off = off['thigh_l'].z
    lo_s, hi_s = 0.5, 1.8
    for _ in range(40):
        s = (lo_s + hi_s) / 2
        off['pelvis'] = Vector((off['pelvis'].x, off['pelvis'].y, 0))
        root_tail = old['root'][1]
        pelvis_head_z = hip_z - thigh_off - vec['pelvis'].z * s
        off['pelvis'].z = pelvis_head_z - root_tail.z
        heads, tails = layout(s)
        if heads['upperarm_l'].z < lm['shoulder_z']:
            lo_s = s
        else:
            hi_s = s
    heads, tails = layout(s)
    # Feet: the foot runs from the new ankle down to its old ground contact.
    for side in ('l', 'r'):
        tails[f'foot_{side}'] = old[f'foot_{side}'][1].copy()
        for name in (f'ball_{side}', f'ball_leaf_{side}'):
            heads[name] = old[name][0].copy()
            tails[name] = old[name][1].copy()
    for b in eb:
        b.use_connect = False
    for b in eb:
        b.head = heads[b.name]
        b.tail = tails[b.name]
    bpy.ops.object.mode_set(mode='OBJECT')
    print('REFIT spine x%.3f' % s, {n: round(lengths[n], 3) for n in lengths},
          'hip', round(heads['thigh_l'].z, 3), 'shoulder', round(heads['upperarm_l'].z, 3))


def rotate_pose_bone(arm, name, quat):
    pbone = arm.pose.bones[name]
    bpy.context.view_layer.update()
    mat = pbone.matrix.copy()
    loc = mat.to_translation()
    rot = quat.to_matrix().to_4x4() @ mat.to_3x3().to_4x4()
    rot.translation = loc
    pbone.matrix = rot
    bpy.context.view_layer.update()


def fit_pose(arm, low, lm):
    """Pose the refitted skeleton into the sculpt's stance: posture, arms down, legs and feet."""
    co = mesh_coords(low)
    # Posture: lean the spine so pelvis-to-head matches the sculpt (it stands a little back).
    bpy.context.view_layer.update()
    pb = arm.pose.bones
    skel = (pb['Head'].head + Vector((0, 0, 1.72 - pb['Head'].head.z))) - pb['pelvis'].head
    sculpt = Vector(lm['head_c']) - Vector(lm['pelvis_c'])
    lean = skel.normalized().rotation_difference(sculpt.normalized())
    angle = lean.angle
    for name in ('spine_01', 'spine_02', 'spine_03'):
        rotate_pose_bone(arm, name, Quaternion(lean.axis, angle / 3))
    for side in ('l', 'r'):
        aim_bone(arm, f'upperarm_{side}', Vector(lm[f'wrist_{side}']) - pb[f'upperarm_{side}'].head)
        # Elbow: the arm's own centre halfway down, then the forearm to the wrist.
        upper = pb[f'upperarm_{side}']
        # Only vertices near the shoulder-wrist line: the flared coat beside the arm is not the sleeve.
        a_ = np.array(upper.head)
        b_ = np.array(lm[f'wrist_{side}'])
        limb = np.array([segment_distance(p, a_, b_) < 0.09 for p in co])
        elbow = band_centre(co, limb, upper.tail.z, 0.03)
        if elbow is not None:
            aim_bone(arm, f'upperarm_{side}', Vector(elbow) - upper.head)
        aim_bone(arm, f'lowerarm_{side}', Vector(lm[f'wrist_{side}']) - pb[f'lowerarm_{side}'].head)
        aim_bone(arm, f'hand_{side}', Vector(lm[f'hand_{side}']) - pb[f'hand_{side}'].head)
        aim_bone(arm, f'thigh_{side}', Vector(lm[f'knee_{side}']) - pb[f'thigh_{side}'].head)
        aim_bone(arm, f'calf_{side}', Vector(lm[f'ankle_{side}']) - pb[f'calf_{side}'].head)
        # Toes out: turn the foot about the vertical to the shoe's own direction.
        foot = pb[f'ball_{side}']
        cur = foot.tail - foot.head
        cur2 = Vector((cur.x, cur.y, 0)).normalized()
        toe = Vector((lm[f'toe_{side}'][0], lm[f'toe_{side}'][1], 0)).normalized()
        rotate_pose_bone(arm, f'foot_{side}', cur2.rotation_difference(toe))
    print('FIT lean deg %.1f' % math.degrees(angle))


NON_DEFORM = ('root', '_leaf', 'index_', 'middle_', 'ring_', 'pinky_', 'thumb_')


ARM_BONES = ('clavicle_', 'upperarm_', 'lowerarm_', 'hand_')
# Sleeve radius around each arm bone (fitted pose); farther than this is coat, not arm.
LIMB_RADIUS = {'upperarm': 0.13, 'lowerarm': 0.115}


def segment_distance(point, head, tail):
    axis = tail - head
    t = max(0.0, min(1.0, np.dot(point - head, axis) / np.dot(axis, axis)))
    return np.linalg.norm(point - (head + t * axis))


def fix_cloth_weights(low, rest):
    """Bone heat binds by proximity, which suits a body but not loose cloth and long hair.

    - Hair down the back follows the head, neck and upper spine, never an arm.
    - The coat tails (well outside the thigh) share their thigh weight with the pelvis so they swing
      as one skirt instead of splitting with each stride.
    """
    groups = {g.name: g for g in low.vertex_groups}
    bones = {b.name: (np.array(b.head_local), np.array(b.tail_local)) for b in rest.data.bones}
    pelvis = groups['pelvis']
    spine = groups['spine_03']
    # The hand bone is only the palm root: the fingers reach about 0.22 m past it.
    hand_reach = {}
    for side in ('l', 'r'):
        head, tail = bones[f'hand_{side}']
        direction = (tail - head) / np.linalg.norm(tail - head)
        hand_reach[side] = (head, head + direction * 0.22)
    hair_fixed = coat_fixed = arm_fixed = 0
    for vert in low.data.vertices:
        co = np.array(vert.co)
        weights = {low.vertex_groups[e.group].name: e.weight for e in vert.groups}
        if co[1] > 0.03 and 1.15 < co[2] < 1.78 and abs(co[0]) < 0.2:
            moved = sum(w for n, w in weights.items() if n.startswith(ARM_BONES))
            if moved > 0:
                for name in list(weights):
                    if name.startswith(ARM_BONES):
                        groups[name].remove([vert.index])
                spine.add([vert.index], weights.get('spine_03', 0.0) + moved, 'REPLACE')
                hair_fixed += 1
        # The coat beside a hanging hand is not the hand: anything well away from the arm's bones
        # follows the torso at its height instead.
        side = 'l' if co[0] > 0 else 'r'
        palm, tip = hand_reach[side]
        in_hand = segment_distance(co, palm, tip) <= 0.11
        for name, w in list(weights.items()):
            radius = LIMB_RADIUS.get(name.rsplit('_', 1)[0])
            if radius is None or w <= 0 or in_hand or segment_distance(co, *bones[name]) <= radius:
                continue
            torso = 'pelvis' if co[2] < 1.0 else 'spine_01' if co[2] < 1.15 else 'spine_02'
            groups[name].remove([vert.index])
            weights.pop(name)
            weights[torso] = weights.get(torso, 0.0) + w
            groups[torso].add([vert.index], weights[torso], 'REPLACE')
            arm_fixed += 1
        if 0.4 < co[2] < 1.05:
            for side in ('l', 'r'):
                name = f'thigh_{side}'
                w = weights.get(name, 0.0)
                if w <= 0:
                    continue
                dist = segment_distance(co, *bones[name])
                share = min(1.0, max(0.0, (dist - 0.075) / 0.05)) * 0.92
                if share > 0:
                    groups[name].add([vert.index], w * (1 - share), 'REPLACE')
                    pelvis.add([vert.index], weights.get('pelvis', 0.0) + w * share, 'REPLACE')
                    weights['pelvis'] = weights.get('pelvis', 0.0) + w * share
                    coat_fixed += 1
    print('CLOTH hair verts', hair_fixed, 'coat verts', coat_fixed, 'off-arm verts', arm_fixed)


def weight_by_proxy(low, arm):
    """Bone-heat weights in the fitted pose, computed on a manifold proxy and copied to the mesh."""
    rest = arm.copy()
    rest.data = arm.data.copy()
    rest.name = 'FitRest'
    bpy.context.scene.collection.objects.link(rest)
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = rest
    rest.select_set(True)
    bpy.ops.object.mode_set(mode='POSE')
    bpy.ops.pose.armature_apply(selected=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    for bone in rest.data.bones:
        bone.use_deform = not any(token in bone.name for token in NON_DEFORM)

    proxy = low.copy()
    proxy.data = low.data.copy()
    proxy.name = 'WeightProxy'
    bpy.context.scene.collection.objects.link(proxy)
    remesh = proxy.modifiers.new('Remesh', 'REMESH')
    remesh.mode = 'VOXEL'
    remesh.voxel_size = 0.012
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = proxy
    proxy.select_set(True)
    bpy.ops.object.modifier_apply(modifier=remesh.name)
    proxy.vertex_groups.clear()
    proxy.select_set(True)
    rest.select_set(True)
    bpy.context.view_layer.objects.active = rest
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    empty = [g.name for g in proxy.vertex_groups if not any(g.index == e.group for v in proxy.data.vertices for e in v.groups)]
    print('PROXY verts', len(proxy.data.vertices), 'groups', len(proxy.vertex_groups))

    low.vertex_groups.clear()
    for group in proxy.vertex_groups:
        low.vertex_groups.new(name=group.name)
    transfer = low.modifiers.new('Weights', 'DATA_TRANSFER')
    transfer.object = proxy
    transfer.use_vert_data = True
    transfer.data_types_verts = {'VGROUP_WEIGHTS'}
    transfer.vert_mapping = 'POLYINTERP_NEAREST'
    transfer.layers_vgroup_select_src = 'ALL'
    transfer.layers_vgroup_select_dst = 'NAME'
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = low
    low.select_set(True)
    bpy.ops.object.modifier_apply(modifier=transfer.name)
    fix_cloth_weights(low, rest)
    bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=4)
    bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL', lock_active=False)
    bpy.data.objects.remove(proxy, do_unlink=True)
    bpy.data.objects.remove(rest, do_unlink=True)
    unweighted = sum(1 for v in low.data.vertices if sum(e.weight for e in v.groups) < 1e-6)
    print('WEIGHTS groups', len(low.vertex_groups), 'unweighted', unweighted)


def unpose_to_rest(low, arm):
    """Inverse linear-blend skinning: move every vertex from the fitted pose into the rest pose."""
    bpy.context.view_layer.update()
    deform = {}
    for pbone in arm.pose.bones:
        deform[pbone.name] = np.array(pbone.matrix @ pbone.bone.matrix_local.inverted())
    names = {g.index: g.name for g in low.vertex_groups}
    co = mesh_coords(low)
    out = np.empty_like(co)
    for i, vert in enumerate(low.data.vertices):
        mat = np.zeros((4, 4))
        total = 0.0
        for entry in vert.groups:
            name = names[entry.group]
            if name in deform and entry.weight > 0:
                mat += entry.weight * deform[name]
                total += entry.weight
        if total < 1e-6:
            out[i] = co[i]
            continue
        mat /= total
        out[i] = (np.linalg.inv(mat) @ np.append(co[i], 1.0))[:3]
    low.data.vertices.foreach_set('co', out.reshape(-1))
    low.data.update()
    for pbone in arm.pose.bones:
        pbone.matrix_basis = Matrix.Identity(4)
    bpy.context.view_layer.update()


def borrow_rifle_clip():
    """The shared Rifle_Shoot clip from the worker GLB (identical skeleton); nothing else of it."""
    before_objects = set(bpy.data.objects)
    before_actions = set(bpy.data.actions)
    bpy.ops.import_scene.gltf(filepath=WORKER_SRC)
    for obj in [o for o in bpy.data.objects if o not in before_objects]:
        bpy.data.objects.remove(obj, do_unlink=True)
    for action in [a for a in bpy.data.actions if a not in before_actions]:
        if action.name == 'Rifle_Shoot':
            action.use_fake_user = True
        else:
            bpy.data.actions.remove(action)
    print('ACTIONS', sorted(a.name for a in bpy.data.actions))


def stage2():
    bpy.ops.wm.open_mainfile(filepath=os.path.join(REVIEW, 'stage1.blend'))
    low = bpy.data.objects['GEO-Tupac_Body']
    arm = import_shared_rig()
    lm = landmarks(low)
    refit_rest(arm, lm)
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = arm
    arm.select_set(True)
    bpy.ops.object.mode_set(mode='POSE')
    fit_pose(arm, low, lm)
    bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(REVIEW, 'stage2_fit.blend'))
    weight_by_proxy(low, arm)
    unpose_to_rest(low, arm)
    low.parent = arm
    mod = low.modifiers.new('Armature', 'ARMATURE')
    mod.object = arm
    borrow_rifle_clip()
    for track in arm.animation_data.nla_tracks:
        track.mute = False
    for image in bpy.data.images:
        if image.name.startswith('Tupac_'):
            image.pack()
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(REVIEW, 'stage2.blend'))
    bpy.ops.object.select_all(action='DESELECT')
    for obj in bpy.data.objects:
        if obj.type in {'ARMATURE', 'MESH'}:
            obj.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.export_scene.gltf(
        filepath=GLB_OUT,
        export_format='GLB',
        use_selection=True,
        export_animations=True,
        export_animation_mode='ACTIONS',
        export_skins=True,
        export_apply=False,
        export_yup=True,
        export_image_format='JPEG',
        export_image_quality=85,
    )
    print('EXPORTED', GLB_OUT, os.path.getsize(GLB_OUT))


if __name__ == '__main__':
    stage = arg('stage', '1')
    if stage == '1':
        stage1()
    elif stage == '2':
        stage2()
