"""Stage A: the base hero body re-proportioned to the sheet, posed in the sheet's stance.

Writes $HERO_WORK/stage_a.blend and stage_a.npz (posed mesh arrays for the fitting/projection).
"""

import math
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import CFG, ROOT, WORK  # noqa: E402

BASE = CFG['base']
SRC = f"{ROOT}/{BASE['glb']}"
OUT = WORK.rstrip('/')

# --- proportions (rest pose, metres) --------------------------------------------------------------
# Vertical map for the legs and torso: base z -> sheet z (sheet measured at 1.89 m to the hair top).
_P = CFG['proportions']
Z_POINTS = [tuple(p) for p in _P['z_points']]
HEAD_PIVOT_OLD, HEAD_PIVOT_NEW, HEAD_SCALE = _P['head_pivot_old'], _P['head_pivot_new'], _P['head_scale']
# The base skull is stylised tall: above the nose tip it is compressed so the eyes and nose land on the sheet's.
HEAD_CRANIUM_FROM, HEAD_CRANIUM_SCALE = _P['head_cranium_from'], _P['head_cranium_scale']
# Arm map along |x| in the T pose: shoulder joint, elbow, wrist.
X_POINTS = [tuple(p) for p in _P['x_points']]
HAND_SCALE = _P['hand_scale']
HEAD_SHIFT_Y = _P.get('head_shift_y', 0.0)  # the sheet's head sits further forward (negative) on the neck
JAW_WIDEN = _P.get('jaw_widen', 1.0)
ARM_Z_OLD, ARM_Y = _P['arm_z_old'], _P['arm_y']

# --- sheet stance (degrees) --------------------------------------------------------------------------
_S = CFG['stance']
ARM_DOWN = _S['arm_down']  # upper arm from horizontal toward vertical, as in the front view
ARM_FORWARD = _S['arm_forward']
ELBOW_BEND = _S['elbow_bend']
LEG_SPREAD = _S['leg_spread']
TOE_OUT = _S['toe_out']
FINGER_CURL = _S['finger_curl']  # relaxed hands


def zmap(z):
    pts = Z_POINTS
    if z <= pts[0][0]:
        return z
    for (a, a2), (b, b2) in zip(pts, pts[1:]):
        if z <= b:
            return a2 + (z - a) * (b2 - a2) / (b - a)
    a, a2 = pts[-1]
    return a2 + (z - a) * (HEAD_PIVOT_NEW - a2) / (HEAD_PIVOT_OLD - a)


def xmap(ax):
    pts = X_POINTS
    for (a, a2), (b, b2) in zip(pts, pts[1:]):
        if ax <= b:
            return a2 + (ax - a) * (b2 - a2) / (b - a)
    a, a2 = pts[-1]
    return a2 + (ax - a) * HAND_SCALE


# Optional: flatten the slope from the neck to the shoulders (the base body's trapezius is heroic).
TRAP_DROP = _P.get('trapezius_drop', 0.0)
# [half width where it starts, width of its ramp, height above the shoulder where it ends, height of that fade], metres.
TRAP_FROM, TRAP_RAMP, TRAP_END, TRAP_FADE = _P.get('trapezius_reach', (0.05, 0.08, 0.18, 0.08))


def f_vertical(p):
    z = zmap(p.z)
    if TRAP_DROP:
        sh = zmap(ARM_Z_OLD)
        if z > sh:
            d = z - sh
            across = min(max((abs(p.x) - TRAP_FROM) / TRAP_RAMP, 0.0), 1.0)
            fade = min(max((TRAP_END - d) / TRAP_FADE, 0.0), 1.0)  # full near the shoulder, none past TRAP_END
            z -= TRAP_DROP * across * d * fade
    return Vector((p.x, p.y, z))


def f_head(p):
    c_old = Vector((0.0, 0.011, HEAD_PIVOT_OLD))
    c_new = Vector((0.0, 0.011 + HEAD_SHIFT_Y, HEAD_PIVOT_NEW))
    d = p - c_old
    if d.z > HEAD_CRANIUM_FROM:
        d.z = HEAD_CRANIUM_FROM + (d.z - HEAD_CRANIUM_FROM) * HEAD_CRANIUM_SCALE
    if JAW_WIDEN != 1.0:
        # the base face narrows to a stylised V: widen it from the nose down (hair gathered up shows the jaw)
        d.x *= 1.0 + (JAW_WIDEN - 1.0) * min(max((HEAD_CRANIUM_FROM - d.z) / 0.06, 0.0), 1.0)
    return c_new + d * HEAD_SCALE


def f_arm(p):
    side = 1.0 if p.x >= 0 else -1.0
    ax = abs(p.x)
    dz = zmap(ARM_Z_OLD) - ARM_Z_OLD
    if ax <= X_POINTS[-1][0]:
        return Vector((side * xmap(ax), p.y, p.z + dz))
    # hand and fingers: uniform scale about the wrist
    wrist_old = Vector((side * X_POINTS[-1][0], ARM_Y, ARM_Z_OLD))
    wrist_new = Vector((side * X_POINTS[-1][1], ARM_Y, ARM_Z_OLD + dz))
    return wrist_new + (p - wrist_old) * HAND_SCALE


ARM_BONES = ('upperarm', 'lowerarm', 'hand', 'thumb', 'index', 'middle', 'ring', 'pinky')


def family(bone_name):
    if bone_name in ('Head',):
        return 'head'
    if bone_name.startswith(ARM_BONES):
        return 'arm'
    return 'vertical'


FAMILY_FN = {'vertical': f_vertical, 'head': f_head, 'arm': f_arm}


def reshape_mesh(obj):
    names = {g.index: g.name for g in obj.vertex_groups}
    for v in obj.data.vertices:
        p = v.co.copy()
        acc = Vector((0, 0, 0))
        total = 0.0
        for g in v.groups:
            if g.weight <= 0:
                continue
            fam = family(names[g.group])
            acc += FAMILY_FN[fam](p) * g.weight
            total += g.weight
        v.co = acc / total if total > 0 else f_vertical(p)
    obj.data.update()


def reshape_bones(arm):
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    for eb in arm.data.edit_bones:
        fn = FAMILY_FN[family(eb.name)]
        head, tail = eb.head.copy(), eb.tail.copy()
        eb.head = fn(head)
        eb.tail = (f_arm if eb.name.startswith('clavicle') else fn)(tail)
    bpy.ops.object.mode_set(mode='OBJECT')


def pose_stance(arm):
    pb = arm.pose.bones
    for side, sgn in (('l', 1), ('r', -1)):
        up = pb[f'upperarm_{side}']
        up.rotation_mode = 'XYZ'
        # bone local axes: Y along the bone; rotate in armature space then convert
        rot = Matrix.Rotation(math.radians(sgn * ARM_DOWN), 4, 'Y') @ Matrix.Rotation(
            math.radians(-ARM_FORWARD) * sgn, 4, 'Z'
        )
        set_world_rotation(arm, up, rot)
        lo = pb[f'lowerarm_{side}']
        set_world_rotation(arm, lo, Matrix.Rotation(math.radians(-ELBOW_BEND), 4, 'X') @ current_world_rot(arm, up))
        th = pb[f'thigh_{side}']
        set_world_rotation(arm, th, Matrix.Rotation(math.radians(-sgn * LEG_SPREAD), 4, 'Y'))
        ft = pb[f'foot_{side}']
        bpy.context.view_layer.update()
        set_world_rotation(arm, ft, Matrix.Rotation(math.radians(sgn * TOE_OUT), 4, 'Z') @ current_world_rot(arm, th))
        bpy.context.view_layer.update()
        curl_fingers(arm, side)


def tuck_thumb(arm, side):
    """Turn the thumb in along the hand: the T-pose thumb sticks out sideways once the arm hangs."""
    pb = arm.pose.bones
    thumb = pb[f'thumb_01_{side}']
    thumb.rotation_mode = 'XYZ'
    tip = pb[f'thumb_04_leaf_{side}']
    target_bone = pb[f'index_02_{side}']
    best = None
    for ax in range(-60, 61, 10):
        for az in range(-60, 61, 10):
            thumb.rotation_euler = (math.radians(ax), 0.0, math.radians(az))
            bpy.context.view_layer.update()
            target = arm.matrix_world @ target_bone.head
            d = ((arm.matrix_world @ tip.tail) - target).length
            if best is None or d < best[0]:
                best = (d, ax, az)
    thumb.rotation_euler = (math.radians(best[1]), 0.0, math.radians(best[2]))
    bpy.context.view_layer.update()
    print('THUMB', side, best)


def curl_fingers(arm, side):
    pb = arm.pose.bones
    tip = pb[f'middle_04_leaf_{side}']

    def tip_reach():
        bpy.context.view_layer.update()
        return abs((arm.matrix_world @ tip.tail).x)

    before = tip_reach()
    probe = pb[f'middle_01_{side}']
    probe.rotation_mode = 'XYZ'
    probe.rotation_euler.x = math.radians(FINGER_CURL)
    sign = 1.0 if tip_reach() < before else -1.0
    for finger in ('index', 'middle', 'ring', 'pinky'):
        for seg, share in (('01', 0.8), ('02', 1.0), ('03', 0.8)):
            bone = pb[f'{finger}_{seg}_{side}']
            bone.rotation_mode = 'XYZ'
            bone.rotation_euler.x = sign * math.radians(FINGER_CURL * share)
    tuck_thumb(arm, side)
    bpy.context.view_layer.update()
    print('CURL', side, 'sign', sign, 'reach', round(before, 3), '->', round(tip_reach(), 3))


def bake_fist(body, side, cfg):
    """Roll one hand's fingers round a staff-sized cylinder, in the base rest mesh (before the reshape).

    The male body is bound to the female skeleton: its fingers sit 9-17 cm past the finger bones and are
    weighted rigidly to the hand, so the bones cannot close it. Every vertex of this hand past the knuckle line
    is bent about an axis along y under the palm (the T rest hand points along x, palm down, thumb forward):
    a smooth fist with the palm and thumb untouched, and no clip can open it.
    """
    sgn = 1.0 if side == 'l' else -1.0
    knuckle, radius = cfg['knuckle_x'], cfg['radius']
    max_angle = math.radians(cfg.get('max_deg', 165.0))
    names = {g.index: g.name for g in body.vertex_groups}
    hand = f'hand_{side}'
    fingers = []
    for v in body.data.vertices:
        ws = {names[g.group]: g.weight for g in v.groups}
        if ws and max(ws, key=ws.get) == hand and sgn * v.co.x > knuckle:
            fingers.append(v)
    mid_z = float(np.median([v.co.z for v in fingers]))
    axis_z = mid_z - radius
    for v in fingers:
        t = sgn * v.co.x - knuckle
        h = v.co.z - axis_z
        theta = min(t / radius, max_angle)
        rest = t - theta * radius  # past the cap the finger runs straight on, along the tangent
        along = h * math.sin(theta) + rest * math.cos(theta)
        up = h * math.cos(theta) - rest * math.sin(theta)
        v.co.x = sgn * (knuckle + along)
        v.co.z = axis_z + up
    body.data.update()
    print('FIST', side, 'vertices', len(fingers), 'mid_z', round(mid_z, 3))


def current_world_rot(arm, pose_bone):
    bpy.context.view_layer.update()
    m = pose_bone.matrix @ pose_bone.bone.matrix_local.inverted()
    return m.to_3x3().to_4x4()


def set_world_rotation(arm, pose_bone, rot):
    """Rotate a pose bone so its armature-space transform is `rot` applied to its rest, about its own head."""
    bpy.context.view_layer.update()
    rest = pose_bone.bone.matrix_local
    head_now = pose_bone.matrix.to_translation()
    target = Matrix.Translation(head_now) @ rot.to_3x3().to_4x4() @ rest.to_3x3().to_4x4()
    pose_bone.matrix = target
    bpy.context.view_layer.update()


def weld(obj):
    """Join the vertices glTF splits along the UV seams, so the fit moves both sides of a seam together."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()


def posed_arrays(obj):
    dg = bpy.context.evaluated_depsgraph_get()
    ev = obj.evaluated_get(dg)
    mesh = ev.to_mesh()
    mesh.calc_loop_triangles()
    co = np.array([obj.matrix_world @ v.co for v in mesh.vertices], dtype=np.float32)
    tris = np.array([t.vertices[:] for t in mesh.loop_triangles], dtype=np.int32)
    ev.to_mesh_clear()
    return co, tris


def main():
    bpy.ops.wm.read_homefile(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=SRC)
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    if arm.animation_data:
        arm.animation_data.action = None
        for track in arm.animation_data.nla_tracks:
            track.mute = True
    for pb in arm.pose.bones:
        pb.matrix_basis.identity()
    bpy.context.view_layer.update()
    keep = BASE.get('clips')  # optional: only these clips ship (the worker base carries 14)
    if keep:
        for action in list(bpy.data.actions):
            if action.name not in keep:
                bpy.data.actions.remove(action)
        if arm.animation_data:
            for track in list(arm.animation_data.nla_tracks):
                if not any(strip.action for strip in track.strips):
                    arm.animation_data.nla_tracks.remove(track)
    for obj in list(bpy.data.objects):
        if obj.type == 'MESH' and obj.name.startswith(tuple(BASE['drop_prefixes'])):
            bpy.data.objects.remove(obj, do_unlink=True)
    body, hair = bpy.data.objects[BASE['body']], bpy.data.objects[BASE['hair']]
    if BASE.get('weld'):
        weld(body)
    # Optional: a hand closed round the hero's prop (`stance.fist`: {"sides": ["r"], "knuckle_x", "radius"}).
    fist = CFG['stance'].get('fist')
    for side in fist['sides'] if fist else []:
        bake_fist(body, side, fist)
    for obj in (body, hair):
        reshape_mesh(obj)
    reshape_bones(arm)
    bpy.context.view_layer.update()
    pose_stance(arm)
    co, tris = posed_arrays(body)
    hco, htris = posed_arrays(hair)
    bone_names = [b.name for b in arm.data.bones]
    pose_m = np.array([np.array(arm.pose.bones[n].matrix @ arm.data.bones[n].matrix_local.inverted()) for n in bone_names])
    extra = {}
    for key, obj in (('', body), ('h', hair)):
        names = {g.index: g.name for g in obj.vertex_groups}
        W = np.zeros((len(obj.data.vertices), len(bone_names)), np.float32)
        for v in obj.data.vertices:
            for g in v.groups:
                if g.weight > 0 and names[g.group] in bone_names:
                    W[v.index, bone_names.index(names[g.group])] = g.weight
        W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
        extra[key + 'w'] = W
        extra[key + 'rest'] = np.array([v.co[:] for v in obj.data.vertices], np.float32)
        extra[key + 'polys'] = np.array([len(p.vertices) for p in obj.data.polygons], np.int32)
        extra[key + 'loops'] = np.array([i for p in obj.data.polygons for i in p.vertices], np.int32)
    np.savez_compressed(
        f'{OUT}/stage_a.npz', co=co, tris=tris, hco=hco, htris=htris, bone_names=np.array(bone_names),
        pose_m=pose_m, **extra,
    )
    bones = {}
    for pb in arm.pose.bones:
        bones[pb.name] = (tuple(arm.matrix_world @ pb.head), tuple(arm.matrix_world @ pb.tail))
    np.save(f'{OUT}/stage_a_bones.npy', bones, allow_pickle=True)
    bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/stage_a.blend')
    print('STAGE_A verts', len(co), 'z', co[:, 2].min(), co[:, 2].max(), 'hair top', hco[:, 2].max())
    for name in ('upperarm_l', 'lowerarm_l', 'hand_l', 'thigh_l', 'calf_l', 'foot_l', 'Head'):
        h, t = bones[name]
        print('BONE', name, np.round(h, 3), np.round(t, 3))


if __name__ == '__main__':
    main()
