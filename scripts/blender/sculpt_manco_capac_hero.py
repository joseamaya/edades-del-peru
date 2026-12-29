"""Sculpt the Tambotoco hero's body: authored forms on the shared rig, without re-skinning.

The base hero (`build_human_base.mjs --hero`) and the proportion bake own the skeleton and the weights; this
pass only moves existing vertices, so every clip keeps its skinning. The strokes are deterministic and
bone-anchored: shoulders and traps, chest and back mass, forearms and calves, a jaw and skull volume, and
slightly larger feet. It is a sculpt pass, not a retopologised body: no new topology and no new bones.

The forms are a Cusco-valley hero abstraction (`docs/historia/atuendos.md`), not a portrait or a measured body.

Run after the proportion bake, then meshopt:

  blender --background --python scripts/blender/sculpt_manco_capac_hero.py -- \
      --in=review/manco_capac_hero_baked.glb --out=src/assets/models/manco_capac_hero.glb
  node scripts/simplify_human_base.mjs --file=src/assets/models/manco_capac_hero.glb --hero

`yarn models:hero` runs the whole chain.
"""

import sys

import bmesh
import bpy
from mathutils import Vector

ARGS = sys.argv[sys.argv.index('--') + 1 :] if '--' in sys.argv else []


def arg(name, fallback):
    prefix = f'--{name}='
    for value in ARGS:
        if value.startswith(prefix):
            return value[len(prefix) :]
    return fallback


SRC = arg('in', 'review/manco_capac_hero_baked.glb')
OUT = arg('out', 'review/manco_capac_hero_sculpted.glb')


def smoothstep(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3.0 - 2.0 * t)


def segment_point(p, a, b):
    ab = b - a
    length2 = max(1e-9, ab.length_squared)
    t = max(0.0, min(1.0, (p - a).dot(ab) / length2))
    return a + ab * t


def outward(verts, bones, radius, amount, taper=None):
    """Push vertices away from a bone segment, with a soft radial falloff; `taper` scales along the segment."""
    a, b = bones
    for vertex in verts:
        closest = segment_point(vertex.co, a, b)
        offset = vertex.co - closest
        distance = offset.length
        if distance < 1e-5 or distance > radius:
            continue
        w = smoothstep(1.0 - distance / radius)
        if taper is not None:
            t = (closest - a).length / max(1e-6, (b - a).length)
            w *= taper(t)
        vertex.co += offset.normalized() * amount * w


def push(verts, centre, radius, offset):
    """Add mass: move the vertices inside a sphere by a fixed offset, smoothed to zero at the rim."""
    centre = Vector(centre)
    offset = Vector(offset)
    for vertex in verts:
        distance = (vertex.co - centre).length
        if distance > radius:
            continue
        vertex.co += offset * smoothstep(1.0 - distance / radius)


def widen(verts, centre, radius, axis, amount):
    """Spread vertices away from a plane through `centre` (a jaw, a brow) so a form gains width."""
    centre = Vector(centre)
    for vertex in verts:
        distance = (vertex.co - centre).length
        if distance > radius:
            continue
        side = vertex.co - centre
        component = side.dot(axis)
        vertex.co += axis * component * amount * smoothstep(1.0 - distance / radius)


def mirror(point, side):
    return Vector((point.x * side, point.y, point.z))


def sculpt_body(obj, bones):
    verts = obj.data.vertices
    neck = (bones['neck_01'].head_local, bones['neck_01'].tail_local)
    # The strokes hang off the skeleton, not off fixed heights: the proportion bake may move the spine or
    # the head without silently displacing the chest, the jaw or the occiput.
    spine3 = bones['spine_03'].head_local.z
    neck_z = bones['neck_01'].head_local.z
    head_z = bones['Head'].head_local.z
    for side in (-1, 1):
        shoulder = mirror(bones['upperarm_l'].head_local, side)
        upper = (mirror(bones['upperarm_l'].head_local, side), mirror(bones['upperarm_l'].tail_local, side))
        lower = (mirror(bones['lowerarm_l'].head_local, side), mirror(bones['lowerarm_l'].tail_local, side))
        thigh = (mirror(bones['thigh_l'].head_local, side), mirror(bones['thigh_l'].tail_local, side))
        calf = (mirror(bones['calf_l'].head_local, side), mirror(bones['calf_l'].tail_local, side))
        foot = mirror(bones['foot_l'].head_local, side)
        # Shoulders and traps: the base body slopes; the hero stands square.
        push(verts, (shoulder.x, shoulder.y, shoulder.z + 0.01), 0.19, (side * 0.04, 0.0, 0.042))
        push(verts, (side * 0.06, 0.01, neck_z - 0.015), 0.13, (side * 0.02, 0.0, 0.032))
        # Upper arms and forearms: a smith's build, not a mannequin's.
        outward(verts, upper, 0.13, 0.028)
        outward(verts, lower, 0.115, 0.026)
        # Calves and thighs.
        outward(verts, thigh, 0.18, 0.028)
        outward(verts, calf, 0.14, 0.026)
        # The base feet are stubs; a slightly longer, wider foot reads at 54.
        push(verts, (foot.x, foot.y - 0.09, 0.035), 0.17, (side * 0.01, -0.065, 0.0))
        # A cheekbone hint either side of the nose bridge.
        push(verts, (side * 0.05, -0.05, head_z + 0.105), 0.055, (side * 0.008, -0.006, 0.0))
        # Neck: thicker, so the head does not look pinned on.
        outward(verts, neck, 0.09, 0.016)
    # Chest and back: a deeper ribcage than the base's tube.
    push(verts, (0.0, -0.03, spine3 + 0.07), 0.22, (0.0, -0.045, 0.0))
    push(verts, (0.0, 0.06, spine3 + 0.03), 0.2, (0.0, 0.034, 0.0))
    # Head: wider jaw and a fuller occiput; the eye sockets are left untouched so the eyes stay seated.
    push(verts, (0.0, -0.01, head_z + 0.05), 0.09, (0.0, -0.014, 0.0))
    widen(verts, (0.0, -0.02, head_z + 0.03), 0.16, Vector((1.0, 0.0, 0.0)), 0.4)
    push(verts, (0.0, 0.07, head_z + 0.11), 0.11, (0.0, 0.02, 0.0))
    return obj


def metrics(obj):
    """Readable dimensions the strokes target: width at the shoulders, chest depth, jaw, feet."""
    verts = [v.co for v in obj.data.vertices]

    def span(axis, low, high, near_x=None):
        values = [
            getattr(co, axis)
            for co in verts
            if low <= co.z <= high and (near_x is None or abs(co.x) <= near_x)
        ]
        return (max(values) - min(values)) if values else 0.0

    arm = [co for co in verts if 0.22 <= abs(co.x) <= 0.5 and 1.35 <= co.z <= 1.48]
    calf = [co for co in verts if 0.2 <= co.z <= 0.4 and abs(co.x) <= 0.2]
    return {
        'shoulders': span('x', 1.40, 1.47, 0.26),
        'chest': span('y', 1.25, 1.4, 0.12),
        'arm': (max(co.y for co in arm) - min(co.y for co in arm)) if arm else 0.0,
        'calf': (max(co.x for co in calf) - min(co.x for co in calf)) if calf else 0.0,
        'jaw': span('x', 1.6, 1.68),
        'feet': span('y', 0.0, 0.06),
    }


def weld(obj):
    """Join the source body's UV seams. `relax` moves each side of an open seam on its own and tears it: heroes
    built on an unwelded base showed slits at the neck, the shoulders, the waist and the ankles."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    before = len(bm.verts)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    print('SCULPT weld', before, '->', len(bm.verts))
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()


def relax(obj, iterations=1, factor=0.25):
    """Light Laplacian smoothing so the strokes blend instead of stepping."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.verts.ensure_lookup_table()
    for _ in range(iterations):
        bmesh.ops.smooth_vert(bm, verts=bm.verts, factor=factor, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.to_mesh(obj.data)
    bm.free()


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
    if '--weld' in ARGS:
        weld(body)
    before = metrics(body)
    sculpt_body(body, arm.data.bones)
    middle = metrics(body)
    relax(body)
    body.data.update()
    after = metrics(body)
    print('SCULPT metrics baked', {k: round(v, 4) for k, v in before.items()})
    print('SCULPT metrics strokes', {k: round(v, 4) for k, v in middle.items()})
    print('SCULPT metrics final', {k: round(v, 4) for k, v in after.items()})
    # The pass is vertex-only: if any of this moved, the asset is not the shared rig's anymore.
    if len(arm.data.bones) != bones_before or sorted(a.name for a in bpy.data.actions) != clips_before:
        raise SystemExit('sculpt changed the skeleton or the clips')
    if [group.name for group in body.vertex_groups] != groups_before:
        raise SystemExit('sculpt changed the weights')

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
    print('SCULPT', OUT, 'tris', tris, 'verts', len(body.data.vertices))


if __name__ == '__main__':
    main()
