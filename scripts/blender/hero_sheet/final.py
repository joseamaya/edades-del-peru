"""Assemble the hero GLB: the fitted, textured mesh unposed into the shared T rest, skinned, with the clips."""

import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import CFG, ROOT, WORK as D  # noqa: E402
GLB_OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else ROOT + '/' + CFG['out']
MESH_NAME = CFG['mesh_name']
MAX_INFLUENCES = 4
OPEN_PIECES = ('skirt', 'sash', 'hair')


def unpose(co, W, pose_m):
    """Inverse linear-blend skinning: rest = (sum w_i M_i)^-1 posed."""
    blend = np.einsum('vb,bij->vij', W.astype(np.float64), pose_m.astype(np.float64))
    homo = np.concatenate([co, np.ones((len(co), 1))], 1)
    rest = np.linalg.solve(blend, homo[:, :, None])[:, :, 0]
    return rest[:, :3]


def even_normals(co, tris, soft, rounds):
    """Vertex normals weighted by the faces' area, evened out `rounds` times where `soft`: the corner of an eye turned
    its own, and a long cheek triangle carried that down the face as a scratch. The texture holds the face's relief."""
    face = np.cross(co[tris[:, 1]] - co[tris[:, 0]], co[tris[:, 2]] - co[tris[:, 0]])
    out = np.zeros_like(co)
    for k in range(3):
        np.add.at(out, tris[:, k], face)
    out /= np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-12)
    area = np.linalg.norm(face, axis=1)[:, None]
    for _ in range(rounds):
        mean = np.zeros_like(co)
        for k in range(3):
            np.add.at(mean, tris[:, k], out[tris].sum(1) * area)
        mean /= np.maximum(np.linalg.norm(mean, axis=1, keepdims=True), 1e-12)
        out[soft] = mean[soft]
    return out


def limit_weights(W, k=MAX_INFLUENCES):
    W = W.copy()
    if W.shape[1] > k:
        drop = np.argsort(W, axis=1)[:, :-k]
        np.put_along_axis(W, drop, 0.0, axis=1)
    return W / np.maximum(W.sum(1, keepdims=True), 1e-9)


def main():
    data = np.load(D + 'stage_c.npz')
    uvd = np.load(D + 'stage_c_uv.npz')
    names = list(data['bone_names'])
    W = limit_weights(data['w'])
    rest = unpose(data['co'], W, data['pose_m'])

    bpy.ops.wm.open_mainfile(filepath=D + 'stage_a.blend')
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    for obj in list(bpy.data.objects):
        if obj.type == 'MESH':
            bpy.data.objects.remove(obj, do_unlink=True)
    for pb in arm.pose.bones:
        pb.matrix_basis.identity()
        pb.rotation_mode = 'QUATERNION'
    bpy.context.view_layer.update()

    tris, corner_uv = uvd['tris'], uvd['uv']
    mesh = bpy.data.meshes.new(MESH_NAME)
    mesh.from_pydata(rest.tolist(), [], tris.tolist())
    mesh.update()
    uv = mesh.uv_layers.new(name='UVMap')
    loop_uv = corner_uv.reshape(-1, 2)
    uv.data.foreach_set('uv', loop_uv.ravel())
    mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
    if 'even_normals' in CFG:
        face = (data['piece'] == 0) & (W[:, names.index('Head')] > 0.5)
        mesh.normals_split_custom_set_from_vertices(even_normals(rest, tris, face, CFG['even_normals']).tolist())
    obj = bpy.data.objects.new(MESH_NAME, mesh)
    bpy.context.scene.collection.objects.link(obj)

    mat = bpy.data.materials.new(CFG['material_name'])
    mat.use_nodes = True
    mat.use_backface_culling = False  # the coat skirts, hair and sash are single surfaces
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    tex = nt.nodes.new('ShaderNodeTexImage')
    tex.image = bpy.data.images.load(D + f"tex_{CFG['bake'].get('ship_size', 1024)}.png")
    tex.image.name = CFG['id'] + '_color'
    nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.8
    bsdf.inputs['Metallic'].default_value = 0.0
    mesh.materials.append(mat)

    groups = {}
    for b, name in enumerate(names):
        col = W[:, b]
        idx = np.flatnonzero(col > 1e-4)
        if not len(idx):
            continue
        g = obj.vertex_groups.new(name=name)
        groups[name] = g
        for i in idx:
            g.add([int(i)], float(col[i]), 'REPLACE')
    obj.parent = arm
    mod = obj.modifiers.new('Armature', 'ARMATURE')
    mod.object = arm

    if arm.animation_data:
        arm.animation_data.action = None
        for track in arm.animation_data.nla_tracks:
            track.mute = False
    bpy.ops.object.select_all(action='DESELECT')
    arm.select_set(True)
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
        export_image_quality=82,
        export_tangents=False,
    )
    print('EXPORTED', GLB_OUT, 'verts', len(rest), 'tris', len(tris), 'bones', len(groups))
    print('rest z range', rest[:, 2].min().round(3), rest[:, 2].max().round(3))


if __name__ == '__main__':
    main()
