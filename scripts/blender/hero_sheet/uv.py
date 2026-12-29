"""Unwrap the posed, fitted mesh into one atlas; the head gets extra texel density for the face."""

import os
import sys
import math

import bmesh
import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import CFG, WORK as D  # noqa: E402

HEAD_DENSITY = CFG['uv']['head_density']


LIMBS = {
    'neck': ('neck', 'spine', 'clavicle', 'pelvis'),
    'arm_l': ('upperarm_l', 'lowerarm_l'),
    'arm_r': ('upperarm_r', 'lowerarm_r'),
    'leg_l': ('thigh_l', 'calf_l'),
    'leg_r': ('thigh_r', 'calf_r'),
}


def rolled_parts(co, W, names, polys, body_faces):
    """Unroll the face, the neck and each limb as one island apiece: {part: (face ids, [corner uv, ...])}.

    The angle projection cut the face into dozens of islands whose edges showed as lines on the cheeks. Here a part
    wraps round its own axis, with one seam where it is least seen (the nape, the inside of a limb).
    """
    share = {'face': W[:, names.index('Head')]}
    for part, bones in LIMBS.items():
        share[part] = W[:, [i for i, n in enumerate(names) if n.startswith(bones)]].sum(1)
    out = {}
    for part, w in share.items():
        own = co[w > 0.6]
        if part.startswith('arm'):
            top, low = own[own[:, 2] > np.quantile(own[:, 2], 0.85)].mean(0), own[own[:, 2] < np.quantile(own[:, 2], 0.15)].mean(0)
        elif part.startswith('leg'):
            top, low = own[own[:, 2] > np.quantile(own[:, 2], 0.85)].mean(0), own[own[:, 2] < np.quantile(own[:, 2], 0.15)].mean(0)
        else:
            top, low = own.mean(0) + [0, 0, 0.1], own.mean(0) - [0, 0, 0.1]
        axis = (top - low) / np.linalg.norm(top - low)
        side = np.cross(axis, [0.0, -1.0, 0.0])
        side /= np.linalg.norm(side)
        front = np.cross(side, axis)
        # limbs: the seam goes inside (towards the other limb); face and neck: at the back
        turn = {'l': -0.5, 'r': 0.5}.get(part[-1], 0.0) * np.pi if '_' in part else 0.0
        faces, uvs = [], []
        for f in body_faces:
            c = polys[f]
            if w[c].mean() <= 0.5:
                continue
            d = co[c] - low
            ang = np.arctan2(d @ side, d @ front) - turn
            ang = (ang + np.pi) % (2 * np.pi) - np.pi
            if ang.max() - ang.min() > np.pi:
                ang = np.where(ang < 0, ang + 2 * np.pi, ang)
            if part == 'face' and np.abs(ang).mean() > 2.0:
                continue  # the back of the skull, under the hair
            radius = np.linalg.norm(own - low - ((own - low) @ axis)[:, None] * axis, axis=1).mean()
            faces.append(f)
            uvs.append(np.stack([ang * radius, d @ axis], 1))
        out[part] = (faces, uvs)
    return out


def main():
    data = np.load(D + 'stage_c.npz')
    co, W = data['co'], data['w']
    counts, loops = data['pcount'], data['ploops']
    polys, i = [], 0
    for c in counts:
        polys.append(loops[i:i + c].tolist()); i += c
    names = list(data['bone_names'])
    head_w = W[:, names.index('Head')]
    centre = co[head_w > 0.5].mean(0)
    warped = co + (HEAD_DENSITY - 1) * (co - centre) * head_w[:, None]

    bpy.ops.wm.read_homefile(use_empty=True)
    mesh = bpy.data.meshes.new('atlas')
    mesh.from_pydata(warped.tolist(), [], polys)
    mesh.update()
    obj = bpy.data.objects.new('atlas', mesh)
    bpy.context.scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    # Grid pieces (`closeup.py`) unroll as one strip each, in metres; only the rest needs the projection.
    params = data['pparams']
    piece, names_p = data['piece'], list(data['piece_names'])
    param_layer = mesh.uv_layers.new(name='param')
    atlas_layer = mesh.uv_layers.new(name='atlas')
    grid_face = np.zeros(len(mesh.polygons), bool)
    at = 0
    for poly in mesh.polygons:
        n = poly.loop_total
        if not np.isnan(params[at]).any():
            grid_face[poly.index] = True
            for k, li in enumerate(poly.loop_indices):
                param_layer.data[li].uv = params[at + k]
        at += n
    rolled = np.zeros(len(mesh.polygons), bool)
    if CFG['uv'].get('roll_parts'):
        body_faces = [p.index for p in mesh.polygons if piece[p.vertices[0]] == names_p.index('body')]
        # islands must not touch, or they would be one: each part gets its own stretch of the plane
        for n, (faces, uvs) in enumerate(rolled_parts(co, W, names, polys, body_faces).values()):
            for f, corners in zip(faces, uvs):
                if rolled[f]:
                    continue
                rolled[f] = True
                for li, (a, b) in zip(mesh.polygons[f].loop_indices, corners):
                    atlas_layer.data[li].uv = (a + 5 * (n + 1), b)
    first_vertex = np.array([p.vertices[0] for p in mesh.polygons])
    for k in range(len(names_p)):
        faces = np.flatnonzero(grid_face & (piece[first_vertex] == k))
        if not len(faces):
            continue
        area = sum(mesh.polygons[f].area for f in faces)
        height = float(warped[piece == k][:, 2].max() - warped[piece == k][:, 2].min())
        # rows are not evenly spaced: v follows the length down the piece, so the texels are
        rows, cols = data['grids'][k]
        grid = warped[piece == k].reshape(rows, cols, 3)
        down = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(grid, axis=0), axis=2).mean(1))])
        down /= down[-1]
        for f in faces:
            for li in mesh.polygons[f].loop_indices:
                u, v = param_layer.data[li].uv
                v = float(np.interp(v * (rows - 1), np.arange(rows), down))
                atlas_layer.data[li].uv = (u * area / height, -v * height)
    mesh.uv_layers.active = atlas_layer
    for poly in mesh.polygons:
        poly.select = not (grid_face | rolled)[poly.index]
    bpy.context.scene.tool_settings.mesh_select_mode = (False, False, True)
    bpy.ops.object.mode_set(mode='EDIT')
    if not grid_face.any():
        bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=0.004, area_weight=0.0, scale_to_bounds=False)
    if grid_face.any():
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.select_all(action='SELECT')
        bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(rotate=True, margin=0.004)
    bpy.ops.mesh.quads_convert_to_tris(quad_method='BEAUTY', ngon_method='BEAUTY')
    bpy.ops.object.mode_set(mode='OBJECT')
    uv, param = mesh.uv_layers['atlas'].data, mesh.uv_layers['param'].data
    tris = np.array([p.vertices[:] for p in mesh.polygons], np.int32)
    corner_uv = np.zeros((len(tris), 3, 2), np.float32)
    corner_param = np.zeros((len(tris), 3, 2), np.float32)
    for poly in mesh.polygons:
        for k, li in enumerate(poly.loop_indices):
            corner_uv[poly.index, k] = uv[li].uv
            corner_param[poly.index, k] = param[li].uv
    np.savez(D + 'stage_c_uv.npz', tris=tris, uv=corner_uv, param=corner_param)
    print('UV islands packed', corner_uv.min(), corner_uv.max())


if __name__ == '__main__':
    main()
