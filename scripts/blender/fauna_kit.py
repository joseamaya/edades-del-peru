"""Shared bpy primitives for the project fauna models (llama, vicuña, condor).

Each fauna script keeps its own proportions, palette, rig and clips; this module owns the parts they repeat:
the sRGB conversion, the flat Principled material, the bmesh-to-object helper with one vertex group, and the
rounded primitives (ellipsoid, capsule, blended neck, box) plus the flat bird plates (wing, primary, tail, bill).

Usage from a fauna script:

    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import fauna_kit as fk  # noqa: E402  (needs the script directory on sys.path)

    mats = (fk.material('MAT-Fauna_Wool', '#e2c79c', 0.95), ...)
    parts.append(fk.ellipsoid('body', (0, 0, 1.9), (0.28, 0.75, 0.3), mats[0], 'Torso'))

The primitives take a `group` (a vertex group named after the bone that follows the whole part) or `None` when
the caller assigns the weights itself (`blended_neck`).
"""

import bmesh
import bpy
from mathutils import Vector

DEFAULT_SEGMENTS = 16
DEFAULT_RINGS = 10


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


def ellipsoid(name, centre, radii, mat, group, segments=DEFAULT_SEGMENTS, rings=DEFAULT_RINGS, smooth=True):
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
    span = max(1e-6, direction.length)
    for vertex in obj.data.vertices:
        t = min(1.0, max(0.0, (vertex.co - a).dot(direction) / (span * span)))
        low.add([vertex.index], 1.0 - t, 'REPLACE')
        high.add([vertex.index], t, 'REPLACE')
    return obj


def plate(name, points, z, thickness, mat, group, smooth=False):
    """A flat planform in the XY plane (wing / tail / bill), extruded `thickness` around `z`."""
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


def feather(name, root, tip, width, mat, group, z=0.1, thickness=0.02):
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
    return plate(name, points, z, thickness, mat, group)


def box(name, centre, size, mat, group):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    c = Vector(centre)
    for v in bm.verts:
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2])) + c
    return object_from(name, bm, mat, group, smooth=False)
