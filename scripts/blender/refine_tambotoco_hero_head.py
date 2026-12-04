"""Refine the Tambotoco hero's head: 6.5-7 heads and a geometric nose and brow.

The body sculpt (`sculpt_tambotoco_hero.py`) owns the shoulders, chest, limbs and jaw on the shared rig.
This second pass runs on the *simplified* hero (meshopt has already brought `Body_m` to its 3,000-triangle
budget), so the meshopt pass that follows has no reason to decimate the face again. It moves existing
vertices and repaints the body atlas: no new topology, bones, clips or weights.

- The head grows 4.5 % around the `Head` pivot (the body and the hair; the eye and brow meshes are removed)
  and lands at ~6.95 heads instead of 7.21, inside the art direction's 6.5-7 band
  (`docs/design/tambotoco-art-pilot.md` §2).
- The nose bridge/tip, the alae and a brow ridge are placed from fractions of the head height, so the
  strokes stay on the face if the proportion bake moves the head.
- The source texture's faint face is repainted in place (eyes, brows, a mouth line) over a soft skin base
  sampled from its own border, and the separate eye and brow meshes are removed. The paint is aligned with
  the mesh through UVs raycast on the face, so it cannot drift with the sculpt.
- The face is a stylized presentation abstraction, not a portrait; no historical likeness is claimed.

Run after the body sculpt and its meshopt pass, then meshopt once more:

  blender --background --python scripts/blender/refine_tambotoco_hero_head.py -- \
      --in=src/assets/models/tambotoco_hero.glb --out=src/assets/models/tambotoco_hero.glb
  node scripts/simplify_caral_worker.mjs --file=src/assets/models/tambotoco_hero.glb --hero

`yarn models:hero` runs the whole chain.
"""

import math
import sys

import bpy
import numpy as np
from mathutils import Vector

ARGS = sys.argv[sys.argv.index('--') + 1 :] if '--' in sys.argv else []


def arg(name, fallback):
    prefix = f'--{name}='
    for value in ARGS:
        if value.startswith(prefix):
            return value[len(prefix) :]
    return fallback


SRC = arg('in', 'src/assets/models/tambotoco_hero.glb')
OUT = arg('out', 'src/assets/models/tambotoco_hero.glb')
# 7.21 heads -> ~6.95: the art direction's 6.5-7 band, from a body-specific pass instead of a whole-body scale.
HEAD_BOOST = 1.045


def smoothstep(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3.0 - 2.0 * t)


def dominant_group(obj):
    names = {group.index: group.name for group in obj.vertex_groups}
    return {v.index: names.get(max(v.groups, key=lambda g: g.weight).group) for v in obj.data.vertices if v.groups}


def head_vertices(obj):
    groups = dominant_group(obj)
    return [v for v in obj.data.vertices if groups.get(v.index) == 'Head']


def boost_head(obj, pivot):
    """Grow the head around the Head bone; the hair is scaled with it so the hairline stays fitted."""
    if 'Head' not in [group.name for group in obj.vertex_groups]:
        return
    for vertex in head_vertices(obj):
        vertex.co = pivot + (vertex.co - pivot) * HEAD_BOOST
    obj.data.update()


def push(verts, centre, radius, offset):
    centre = Vector(centre)
    offset = Vector(offset)
    for vertex in verts:
        distance = (vertex.co - centre).length
        if distance > radius:
            continue
        vertex.co += offset * smoothstep(1.0 - distance / radius)


def refine_head(body):
    verts = body.data.vertices
    head = head_vertices(body)
    head_min = min(v.co.z for v in head)
    head_span = max(v.co.z for v in head) - head_min
    nose_z = head_min + 0.30 * head_span
    brow_z = head_min + 0.53 * head_span
    for vertex in head:
        # Nose bridge to tip: a midline band, widest at the bridge and tapering to the nostrils.
        if abs(vertex.co.x) > 0.034 or vertex.co.y > -0.03:
            continue
        t = (vertex.co.z - (nose_z - 0.040)) / 0.090
        if t < 0 or t > 1:
            continue
        side = 1 - min(1.0, abs(vertex.co.x) / 0.034)
        vertex.co.y -= 0.017 * math.sin(t * math.pi) ** 0.7 * side**0.8
    for side in (-1, 1):
        push(verts, (side * 0.020, -0.118, nose_z - 0.012), 0.015, (0.0, -0.005, 0.0))
        # A brow ridge above the eye; the socket is left shallow so the painted eye is not distorted.
        push(verts, (side * 0.043, -0.112, brow_z), 0.045, (0.0, -0.008, 0.0))
    body.data.update()


def barycentric(positions, point):
    """Weights of a triangle's corners for a point on its plane; the painted pixel must use the hit, not the average."""
    a, b, c = positions
    v0 = b - a
    v1 = c - a
    v2 = point - a
    d00 = v0.dot(v0)
    d01 = v0.dot(v1)
    d11 = v1.dot(v1)
    d20 = v2.dot(v0)
    d21 = v2.dot(v1)
    denominator = d00 * d11 - d01 * d01
    if abs(denominator) < 1e-12:
        return (1.0, 0.0, 0.0)
    v = (d11 * d20 - d01 * d21) / denominator
    w = (d00 * d21 - d01 * d20) / denominator
    return (1.0 - v - w, v, w)


def paint_face(body, eye_centers):
    """Repaint the source texture's faint face: landmark UVs are raycast on the mesh, then painted in the atlas."""
    material = body.material_slots[0].material
    image = next(
        node.image for node in material.node_tree.nodes if node.type == 'TEX_IMAGE' and node.image is not None
    )
    if image.size[0] != 1024 or image.size[1] != 1024:
        raise SystemExit(f'face paint expects the 1024² body atlas, got {image.size[0]}x{image.size[1]}')
    width, height = image.size
    pixels = np.array(image.pixels[:], dtype=np.float32).reshape(height, width, 4)
    xs, ys = np.meshgrid(np.arange(width), np.arange(height))
    uv_layer = body.data.uv_layers.active.data

    def image_row(y):
        return height - 1 - y

    def uv_pixel(x, z):
        """Where a front-facing point of the face lands in the atlas; keeps the paint on the sculpted head."""
        hit, location, _normal, index = body.ray_cast(Vector((x, -1.0, z)), Vector((0.0, 1.0, 0.0)))
        if not hit:
            raise SystemExit(f'face paint raycast missed the head at {x:.3f}, {z:.3f}')
        polygon = body.data.polygons[index]
        loops = list(polygon.loop_indices)
        if len(loops) != 3:
            raise SystemExit(f'face paint expects triangles, got a {len(loops)}-gon')
        positions = [body.data.vertices[body.data.loops[li].vertex_index].co for li in loops]
        corner = barycentric(positions, location)
        uv = sum((uv_layer[li].uv * weight for li, weight in zip(loops, corner)), Vector((0.0, 0.0)))
        return (round(uv.x * width), round((1 - uv.y) * height))

    def density(x, z):
        """Approximate texels per metre; clamped so a UV seam cannot turn an eye into a mask."""
        left = uv_pixel(x - 0.004, z)
        right = uv_pixel(x + 0.004, z)
        low = uv_pixel(x, z - 0.004)
        high = uv_pixel(x, z + 0.004)
        du = abs(right[0] - left[0]) / 0.008
        dv = abs(high[1] - low[1]) / 0.008
        return (min(1800.0, max(420.0, du)), min(1800.0, max(420.0, dv)))

    def ellipse(cx, cy, rx, ry, soft):
        d = np.sqrt(((xs - cx) / rx) ** 2 + ((ys - image_row(cy)) / ry) ** 2)
        return np.clip((1 - d) * min(rx, ry) / soft, 0, 1)

    def band(x0, y0, x1, y1, line_width, soft):
        ax, ay = x0, image_row(y0)
        bx, by = x1, image_row(y1)
        vx, vy = bx - ax, by - ay
        length2 = max(1e-6, vx * vx + vy * vy)
        t = np.clip(((xs - ax) * vx + (ys - ay) * vy) / length2, 0, 1)
        d = np.sqrt((xs - (ax + vx * t)) ** 2 + (ys - (ay + vy * t)) ** 2)
        return np.clip((line_width - d) / soft, 0, 1)

    def paint(mask, colour, alpha=1.0):
        a = (mask * alpha)[..., None]
        pixels[..., 0:3] = pixels[..., 0:3] * (1 - a) + np.array(colour, dtype=np.float32) * a

    def srgb(red, green, blue):
        values = []
        for value in (red, green, blue):
            value /= 255
            values.append(value / 12.92 if value <= 0.04045 else ((value + 0.055) / 1.055) ** 2.4)
        return values

    # The skin comes from the texture itself, at the face island's border, so the repaint cannot mismatch it.
    samples = [
        pixels[image_row(320) : image_row(220) + 1, 40:90, :3],
        pixels[image_row(320) : image_row(220) + 1, 290:330, :3],
        pixels[image_row(400) : image_row(380) + 1, 140:240, :3],
        pixels[image_row(160) : image_row(120) + 1, 60:100, :3],
    ]
    skin = np.median(np.concatenate([sample.reshape(-1, 3) for sample in samples]), axis=0)
    paint(ellipse(205, 215, 135, 115, 90), skin, 0.85)
    paint(ellipse(205, 225, 110, 90, 60), skin, 0.6)
    head = head_vertices(body)
    head_min = min(v.co.z for v in head)
    head_span = max(v.co.z for v in head) - head_min
    # The shared eye meshes are the anatomical anchors: paint where they sat, not where a guessed ratio lands.
    eyes = [uv_pixel(x, z) for x, z in eye_centers]
    mouth = uv_pixel(0.0, head_min + 0.165 * head_span)
    reference = density(eye_centers[0][0], eye_centers[0][1])
    for (cx, cy), (x, z) in zip(eyes, eye_centers):
        du, dv = density(x, z)
        scale = max(0.75, min(1.6, ((reference[0] + reference[1]) / (du + dv))))
        rx, ry = round(14 * scale), round(8 * scale)
        paint(ellipse(cx, cy - round(4 * scale), round(15 * scale), round(4.5 * scale), 1.6), srgb(44, 28, 20), 0.35)
        paint(ellipse(cx, cy, rx, ry, 1.2), srgb(238, 226, 210), 0.9)
        paint(ellipse(cx, cy, round(6.8 * scale), round(6.8 * scale), 0.9), srgb(88, 56, 32), 1.0)
        paint(ellipse(cx, cy, round(2.8 * scale), round(2.8 * scale), 0.6), srgb(18, 12, 9), 1.0)
        paint(ellipse(cx - round(2 * scale), cy - round(2 * scale), 1.2, 1.2, 0.5), srgb(252, 246, 236), 0.9)
        paint(ellipse(cx, cy - round(7 * scale), round(13 * scale), round(2 * scale), 0.8), srgb(36, 24, 16), 0.45)
        # The brow sits above the eye it belongs to; the eye's UV is the stable anchor on this atlas.
        paint(band(cx - round(28 * scale), cy - round(16 * scale), cx + round(28 * scale), cy - round(21 * scale), 3.2, 1.4), srgb(32, 22, 15), 0.7)
    paint(band(mouth[0] - 27, mouth[1], mouth[0] + 27, mouth[1], 1.7, 0.9), srgb(58, 34, 24), 0.9)
    paint(band(mouth[0] - 21, mouth[1] + 6, mouth[0] + 21, mouth[1] + 6, 3, 1.6), srgb(176, 120, 92), 0.18)
    image.pixels = pixels.ravel().tolist()
    image.pack()


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=SRC)
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    bones_before = len(arm.data.bones)
    clips_before = sorted(action.name for action in bpy.data.actions)
    # The glTF import can bring an unskinned helper from the source scene; only the skinned meshes survive.
    for obj in list(bpy.data.objects):
        if obj.type == 'MESH' and obj.parent != arm:
            bpy.data.objects.remove(obj, do_unlink=True)
    body = next(o for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith('Body'))
    groups_before = [group.name for group in body.vertex_groups]
    eye_meshes = [o for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith('Eyes')]
    pivot = arm.data.bones['Head'].head_local.copy()
    to_body = body.matrix_world.inverted()
    eye_verts = []
    if eye_meshes:
        # The eye meshes are authored in the rest pose, the same space the texture UVs belong to.
        eye_verts = [to_body @ (mesh.matrix_world @ vertex.co) for mesh in eye_meshes for vertex in mesh.data.vertices]
    for mesh in (o for o in bpy.data.objects if o.type == 'MESH' and o.parent == arm):
        boost_head(mesh, pivot)
    eye_centers = []
    if eye_verts:
        # The CC0 eye meshes are not quite symmetric; take their shared height and distance from the midline.
        eye_z = sum(co.z for co in eye_verts) / len(eye_verts)
        eye_x = sum(abs(co.x) for co in eye_verts) / len(eye_verts)
        for side in (-1, 1):
            centre = pivot + (Vector((side * eye_x, pivot.y, eye_z)) - pivot) * HEAD_BOOST
            eye_centers.append((centre.x, centre.z))
    # The painted face replaces the shared eye and brow meshes: one less material pair and no googly eyes.
    for obj in list(bpy.data.objects):
        if obj.type == 'MESH' and (obj.name.startswith('Eyes') or obj.name.startswith('Eyebrows')):
            bpy.data.objects.remove(obj, do_unlink=True)
    refine_head(body)
    print('HEAD refine eyes', [(round(x, 3), round(z, 3)) for x, z in eye_centers])
    paint_face(body, eye_centers)

    height = max(v.co.z for v in body.data.vertices) - min(v.co.z for v in body.data.vertices)
    head = head_vertices(body)
    head_height = max(v.co.z for v in head) - min(v.co.z for v in head)
    print('HEAD refine heads', round(height / head_height, 3), 'head_boost', HEAD_BOOST)
    # Vertex-only: a moved skeleton, clip set or weight table means this pass left the shared rig.
    if len(arm.data.bones) != bones_before or sorted(a.name for a in bpy.data.actions) != clips_before:
        raise SystemExit('head refine changed the skeleton or the clips')
    if [group.name for group in body.vertex_groups] != groups_before:
        raise SystemExit('head refine changed the weights')

    bpy.ops.object.select_all(action='DESELECT')
    for obj in bpy.data.objects:
        if obj.type in {'ARMATURE', 'MESH'}:
            obj.select_set(True)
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
    tris = sum(len(p.vertices) - 2 for p in body.data.polygons)
    print('HEAD refine', OUT, 'tris', tris, 'verts', len(body.data.vertices))


if __name__ == '__main__':
    main()
