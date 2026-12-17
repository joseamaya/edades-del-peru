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
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=0.004, area_weight=0.0, scale_to_bounds=False)
    bpy.ops.uv.pack_islands(rotate=True, margin=0.004)
    bpy.ops.mesh.quads_convert_to_tris(quad_method='BEAUTY', ngon_method='BEAUTY')
    bpy.ops.object.mode_set(mode='OBJECT')
    uv = mesh.uv_layers.active.data
    tris = np.array([p.vertices[:] for p in mesh.polygons], np.int32)
    corner_uv = np.zeros((len(tris), 3, 2), np.float32)
    for poly in mesh.polygons:
        for k, li in enumerate(poly.loop_indices):
            corner_uv[poly.index, k] = uv[li].uv
    np.savez(D + 'stage_c_uv.npz', tris=tris, uv=corner_uv)
    print('UV islands packed', corner_uv.min(), corner_uv.max())


if __name__ == '__main__':
    main()
