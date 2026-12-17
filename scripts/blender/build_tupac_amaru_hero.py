"""Build the Túpac Amaru II hero outfit on the shared humanoid rig.

The base is the shipped hero GLB (same skeleton, weights and clips as the shared
rig). Every garment is a shell derived from the body mesh, so it inherits the
skinning; new geometry extruded from a shell copies the deform weights too.

Historical notes (docs/historia/campanas/tupac_amaru.md, docs/historia/atuendos.md):
the 1780 rebels' garments are not documented; this is a presentation outfit
inspired by the user's reference sheet (late-colonial elite dress), not a
documented uniform or a portrait. No firearms, no hat: 1780 and a kuraka.

Run:
  blender --background --python scripts/blender/build_tupac_amaru_hero.py
`yarn models:tupac` runs it.
"""

import math

import bmesh
import bpy
from mathutils import Vector

SRC = '/home/jamaya/Projects/edades-del-peru/src/assets/models/tambotoco_hero.glb'
WORKER_SRC = '/home/jamaya/Projects/edades-del-peru/src/assets/models/caral_worker.glb'
BLEND_OUT = '/home/jamaya/Projects/edades-del-peru/review/tupac_amaru/tupac_amaru.blend'
GLB_OUT = '/home/jamaya/Projects/edades-del-peru/src/assets/models/tupac_amaru_hero.glb'


def srgb_to_linear(value):
    return value / 12.92 if value <= 0.04045 else ((value + 0.055) / 1.055) ** 2.4


def rgb(hex_value):
    r = ((hex_value >> 16) & 255) / 255
    g = ((hex_value >> 8) & 255) / 255
    b = (hex_value & 255) / 255
    return (srgb_to_linear(r), srgb_to_linear(g), srgb_to_linear(b), 1.0)


def material(name, hex_value, metallic=0.0, roughness=0.6):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = next(node for node in mat.node_tree.nodes if node.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Base Color'].default_value = rgb(hex_value)
    bsdf.inputs['Metallic'].default_value = metallic
    bsdf.inputs['Roughness'].default_value = roughness
    return mat


def duplicate_shell(name, region, offset, mat, extra_mats=()):
    """Copy the body, keep the faces in `region`, push them out along the normals."""
    src = bpy.data.objects['Body_m']
    obj = src.copy()
    obj.data = src.data.copy()
    obj.name = name
    obj.data.name = name
    src.users_collection[0].objects.link(obj)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.faces.ensure_lookup_table()
    doomed = [face for face in bm.faces if not region(face.calc_center_median())]
    bmesh.ops.delete(bm, geom=doomed, context='FACES')
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()
    for vert in bm.verts:
        vert.co += vert.normal * offset
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    for extra in extra_mats:
        obj.data.materials.append(extra)
    return obj


def extrude_down(obj, steps, drop, flare, front_open=None):
    """Extrude the lowest boundary ring downwards in steps, flaring as it goes."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    for _ in range(steps):
        bm.edges.ensure_lookup_table()
        boundary = [edge for edge in bm.edges if edge.is_boundary]
        if not boundary:
            break
        lowest = min(min(vert.co.z for vert in edge.verts) for edge in boundary)
        ring = [edge for edge in boundary if min(vert.co.z for vert in edge.verts) < lowest + 0.02]
        result = bmesh.ops.extrude_edge_only(bm, edges=ring)
        new_verts = [item for item in result['geom'] if isinstance(item, bmesh.types.BMVert)]
        new_faces = [item for item in result['geom'] if isinstance(item, bmesh.types.BMFace)]
        for vert in new_verts:
            vert.co.z -= drop
            vert.co.x *= flare
            vert.co.y = 0.02 + (vert.co.y - 0.02) * flare
        if front_open is not None:
            doomed = [
                face
                for face in new_faces
                if face.calc_center_median().y < -0.02 and abs(face.calc_center_median().x) < front_open
            ]
            bmesh.ops.delete(bm, geom=doomed, context='FACES')
    bm.to_mesh(obj.data)
    bm.free()


def trim_boundary(obj, predicate, mat_index, push=0.004):
    """Give a boundary a raised rim with another material (the coat's gilt edge)."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.normal_update()
    edges = [
        edge
        for edge in bm.edges
        if edge.is_boundary and predicate((edge.verts[0].co + edge.verts[1].co) / 2)
    ]
    if edges:
        result = bmesh.ops.extrude_edge_only(bm, edges=edges)
        for item in result['geom']:
            if isinstance(item, bmesh.types.BMVert):
                item.co += item.normal * push
            elif isinstance(item, bmesh.types.BMFace):
                item.material_index = mat_index
    bm.to_mesh(obj.data)
    bm.free()


def unweighted(obj):
    total = 0
    for vert in obj.data.vertices:
        if sum(group.weight for group in vert.groups) <= 1e-6:
            total += 1
    return total


def report(obj):
    tris = sum(len(poly.vertices) - 2 for poly in obj.data.polygons)
    print('MESH', obj.name, 'verts', len(obj.data.vertices), 'tris', tris, 'unweighted', unweighted(obj))


def strip_scene():
    bpy.ops.wm.read_homefile(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=SRC)
    arm = next(obj for obj in bpy.data.objects if obj.type == 'ARMATURE')
    for obj in list(bpy.data.objects):
        if obj.type == 'MESH' and obj.name.startswith('attire_'):
            bpy.data.objects.remove(obj, do_unlink=True)
        elif obj.type == 'MESH' and obj.name.startswith('Icosphere'):
            bpy.data.objects.remove(obj, do_unlink=True)
    return arm


def borrow_worker_gear(arm):
    """Bring the shared rifle clip and the musket mesh onto the hero's identical skeleton."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=WORKER_SRC)
    imported = [obj for obj in bpy.data.objects if obj not in before]
    weapon = next((obj for obj in imported if obj.type == 'MESH' and obj.name.startswith('attire_post_weapon')), None)
    if weapon is not None:
        for mod in weapon.modifiers:
            if mod.type == 'ARMATURE':
                mod.object = arm
        weapon.parent = arm
        weapon.matrix_parent_inverse = arm.matrix_world.inverted()
        weapon.name = 'GEO-Tupac_Musket'
        print('BORROWED', weapon.name)
    else:
        print('BORROW no musket mesh found')
    rifle = bpy.data.actions.get('Rifle_Shoot')
    if rifle is not None:
        rifle.use_fake_user = True
        print('BORROWED action', rifle.name)
    else:
        print('BORROW no Rifle_Shoot action found')
    for obj in imported:
        if obj is not weapon:
            bpy.data.objects.remove(obj, do_unlink=True)
    return weapon


def main():
    arm = strip_scene()

    coat_mat = material('MAT-Tupac_Coat', 0x14141c, roughness=0.72)
    gold_mat = material('MAT-Tupac_Gold', 0x9a7428, metallic=1.0, roughness=0.32)
    vest_mat = material('MAT-Tupac_Waistcoat', 0xd8c9a4, roughness=0.62)
    cravat_mat = material('MAT-Tupac_Cravat', 0xeeeae0, roughness=0.5)
    sash_mat = material('MAT-Tupac_Sash', 0x8c1f1a, roughness=0.62)
    breeches_mat = material('MAT-Tupac_Breeches', 0x1e1815, roughness=0.7)
    stocking_mat = material('MAT-Tupac_Stockings', 0xdedad0, roughness=0.68)
    shoe_mat = material('MAT-Tupac_Shoes', 0x0c0a09, roughness=0.38)
    hair_mat = material('MAT-Tupac_Hair', 0x0f0b08, roughness=0.55)

    def torso(center):
        return 0.86 <= center.z <= 1.52 and abs(center.x) <= 0.24

    def sleeves(center):
        return 1.33 <= center.z <= 1.52 and 0.24 < abs(center.x) <= 0.64

    coat = duplicate_shell('GEO-Tupac_Coat', lambda c: torso(c) or sleeves(c), 0.018, coat_mat, (gold_mat,))
    # Cuffs: the last stretch of the sleeve near the wrist.
    for poly in coat.data.polygons:
        center = sum((coat.data.vertices[i].co for i in poly.vertices), Vector()) / len(poly.vertices)
        if abs(center.x) > 0.55 and center.z > 1.3:
            poly.material_index = 1
    extrude_down(coat, steps=4, drop=0.1, flare=1.05, front_open=0.05)
    trim_boundary(
        coat,
        lambda c: c.y < -0.02 and abs(c.x) < 0.12 and 0.9 < c.z < 1.5,
        mat_index=1,
        push=0.003,
    )
    report(coat)

    vest = duplicate_shell(
        'GEO-Tupac_Waistcoat',
        lambda c: 0.94 <= c.z <= 1.46 and c.y < -0.01 and abs(c.x) <= 0.2,
        0.012,
        vest_mat,
    )
    report(vest)

    cravat = duplicate_shell(
        'GEO-Tupac_Cravat',
        lambda c: 1.36 <= c.z <= 1.55 and c.y < -0.01 and abs(c.x) <= 0.08,
        0.034,
        cravat_mat,
    )
    report(cravat)

    sash = duplicate_shell('GEO-Tupac_Sash', lambda c: 1.0 <= c.z <= 1.1, 0.028, sash_mat, (gold_mat,))
    for poly in sash.data.polygons:
        center = sum((sash.data.vertices[i].co for i in poly.vertices), Vector()) / len(poly.vertices)
        if 1.035 < center.z < 1.065:
            poly.material_index = 1
    report(sash)

    breeches = duplicate_shell('GEO-Tupac_Breeches', lambda c: 0.46 <= c.z <= 0.96, 0.012, breeches_mat)
    report(breeches)

    stockings = duplicate_shell('GEO-Tupac_Stockings', lambda c: 0.05 <= c.z < 0.48, 0.008, stocking_mat)
    report(stockings)

    shoes = duplicate_shell('GEO-Tupac_Shoes', lambda c: c.z < 0.1, 0.02, shoe_mat, (gold_mat,))
    for poly in shoes.data.polygons:
        center = sum((shoes.data.vertices[i].co for i in poly.vertices), Vector()) / len(poly.vertices)
        if center.y < -0.12 and center.z > 0.03:
            poly.material_index = 1
    report(shoes)

    headband = duplicate_shell('GEO-Tupac_Headband', lambda c: 1.69 <= c.z <= 1.75, 0.012, sash_mat, (gold_mat,))
    for poly in headband.data.polygons:
        center = sum((headband.data.vertices[i].co for i in poly.vertices), Vector()) / len(poly.vertices)
        if 1.715 < center.z < 1.73:
            poly.material_index = 1
    report(headband)

    hair = duplicate_shell('GEO-Tupac_HairLong', lambda c: c.y > 0.0 and 1.56 <= c.z <= 1.87, 0.02, hair_mat)
    extrude_down(hair, steps=3, drop=0.1, flare=0.96)
    report(hair)

    # Everything must be skinned to the shared armature before exporting.
    for obj in bpy.data.objects:
        if obj.type == 'MESH' and obj.name.startswith('GEO-Tupac'):
            if not any(mod.type == 'ARMATURE' for mod in obj.modifiers):
                mod = obj.modifiers.new('Armature', 'ARMATURE')
                mod.object = arm
                obj.parent = arm

    # The shared body texture dominates the GLB; 512 px is ample at RTS distance and keeps dist in budget.
    for image in bpy.data.images:
        if image.size[0] > 512 or image.size[1] > 512:
            image.scale(512, 512)
            print('SCALED', image.name, tuple(image.size))

    bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)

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
    )
    print('SAVED', BLEND_OUT)
    print('EXPORTED', GLB_OUT)


if __name__ == '__main__':
    main()
