"""Garment pieces the body cannot carry, built in the posed (sheet) space from the sheet silhouettes and
the fitted body, with skin weights. Each config `garments` entry names one builder in BUILDERS:

- `coat_skirt`: a coat's skirts from the waist to the hem, open at the front (or `front_gap` [0, 0, 1]
  for a closed tunic skirt); width from the front silhouette, depth from the side one.
- `panel`: a flat hanging panel (sash end, apron, poncho flap) over sheet columns `front_cols`.
- `hair_curtain`: long hair hanging behind the head down to `z[1]`.
- `bun`: a knot of hair on the crown, a ball placed from sheet pixels (`center_row`, `radius_px`, `back_px`).
- `cape`: a short shoulder mantle (a lliclla) from the neck to its hem, over the shoulders and upper arms;
  width from the front silhouette, depth from the side one.
"""

import numpy as np
from scipy.spatial import cKDTree

from calib import cameras

ROW_STEP = 8


def row_to_z(cam, row):
    return (cam.by - row) / cam.s


def run_at(mask, row, x_hint):
    """The mask run on `row` containing (or nearest to) column x_hint."""
    line = mask[row]
    edges = np.flatnonzero(np.diff(np.concatenate([[0], line.astype(np.int8), [0]])))
    best = None
    for i in range(0, len(edges), 2):
        a, b = edges[i], edges[i + 1]
        d = 0 if a <= x_hint < b else min(abs(a - x_hint), abs(b - x_hint))
        if best is None or d < best[0]:
            best = (d, a, b)
    return best[1], best[2]


def grid_faces(rows, cols, closed=False):
    faces = []
    span = cols if closed else cols - 1
    for i in range(rows - 1):
        for j in range(span):
            k = (j + 1) % cols
            a, b, c, d = i * cols + j, i * cols + k, (i + 1) * cols + k, (i + 1) * cols + j
            faces.append((a, b, c, d))
    return np.array(faces, np.int32)


def body_extent(co, z, x_range=None, half=0.02):
    sel = np.abs(co[:, 2] - z) < half
    if x_range is not None:
        sel &= (co[:, 0] > x_range[0]) & (co[:, 0] < x_range[1])
    return co[sel]


def skirt(co, masks, bone_index, n_bones, core=None, rows=(392, 648), segments=40, front_gap=(0.04, 0.125, 2.2),
          side_trim_px=14, thigh_share=0.42, top_blend_px=0):
    cams = cameras()
    fc, sc = cams['front'], cams['side']
    top_row, hem_row = rows
    rows = list(range(top_row, hem_row + 1, ROW_STEP))
    segs = segments
    gap0, gap1, gap_rate = front_gap
    verts, weights = [], []
    for row in rows:
        z = row_to_z(fc, row)
        a, b = run_at(masks['front'], row, fc.cx)
        x_l, x_r = (a - fc.cx) / fc.s, (b - fc.cx) / fc.s
        srow = int(round(sc.by - z * sc.s))
        sa, sb = run_at(masks['side'], srow, sc.cx)
        # side image right = -Y; trim the sash tail that hangs past the coat front
        t = (row - top_row) / (hem_row - top_row)
        y_front = -(sb - side_trim_px * min(1, t * 3) - sc.cx) / sc.s
        y_back = -(sa - sc.cx) / sc.s
        # never inside the fitted body
        ring = body_extent(co[core] if core is not None else co, z)
        if len(ring):
            x_l = min(x_l, ring[:, 0].min() - 0.012)
            x_r = max(x_r, ring[:, 0].max() + 0.012)
            y_back = max(y_back, ring[:, 1].max() + 0.012)
            y_front = min(y_front, ring[:, 1].min() - 0.012)
            if top_blend_px:
                # a tunic wider than the torso under it: leave the body at the top row and reach the sheet's
                # width over `top_blend_px`, instead of a ledge round the waist
                k = min(1.0, (row - top_row) / top_blend_px)
                k = k * k * (3 - 2 * k)
                c = 0.003 + 0.009 * k
                x_l = ring[:, 0].min() - c + (x_l - ring[:, 0].min() + c) * k
                x_r = ring[:, 0].max() + c + (x_r - ring[:, 0].max() - c) * k
                y_back = ring[:, 1].max() + c + (y_back - ring[:, 1].max() - c) * k
                y_front = ring[:, 1].min() - c + (y_front - ring[:, 1].min() + c) * k
        cx, cy = (x_l + x_r) / 2, (y_front + y_back) / 2
        ax, by = (x_r - x_l) / 2, (y_back - y_front) / 2
        gap = gap0 + gap1 * min(1.0, t * gap_rate)  # half-width of the front opening
        phi_g = np.arcsin(min(0.98, gap / ax))
        phis = np.linspace(phi_g, 2 * np.pi - phi_g, segs)
        # a squarer section than an ellipse: coats hang flat at the back
        sx, sy = np.sin(phis), -np.cos(phis)
        px = cx + ax * np.sign(sx) * np.abs(sx) ** 0.8
        py = cy + by * np.sign(sy) * np.abs(sy) ** 0.8
        for x, y in zip(px, py):
            verts.append((x, y, z))
            w = np.zeros(n_bones, np.float32)
            share = thigh_share * t ** 1.3
            side_l = np.clip(0.5 + x / 0.16, 0, 1)
            w[bone_index['pelvis']] = 1 - share
            w[bone_index['thigh_l']] = share * side_l
            w[bone_index['thigh_r']] = share * (1 - side_l)
            weights.append(w)
    faces = grid_faces(len(rows), segs)
    return np.array(verts, np.float32), faces, np.array(weights)


def panel(co, bone_index, n_bones, rows=(396, 662), front_cols=(238, 334), columns=6, bone='thigh_l'):
    cams = cameras()
    fc = cams['front']
    top_row, bottom_row = rows
    x0, x1 = (front_cols[0] - fc.cx) / fc.s, (front_cols[1] - fc.cx) / fc.s
    rows = list(range(top_row, bottom_row + 1, ROW_STEP))
    cols = columns
    # one depth for the whole tail: in front of the waist and the thigh it hangs over
    band = co[(co[:, 0] > x0 - 0.02) & (co[:, 0] < x1 + 0.02) & (co[:, 2] > 0.6) & (co[:, 2] < 1.2)]
    sash_front = min(band[:, 1].min() - 0.03, -0.15)
    verts, weights = [], []
    for row in rows:
        z = row_to_z(fc, row)
        t = (row - top_row) / (bottom_row - top_row)
        for j in range(cols):
            u = j / (cols - 1)
            x = x0 + (x1 - x0) * u
            # the tail wraps back toward the hip along its outer edge, so it keeps some width seen from the side
            y = sash_front - 0.012 * np.sin(np.pi * u) - 0.03 * t + 0.075 * u ** 2
            verts.append((x, y, z))
            w = np.zeros(n_bones, np.float32)
            w[bone_index['pelvis']] = 1 - 0.35 * t
            w[bone_index[bone]] = 0.35 * t
            weights.append(w)
    return np.array(verts, np.float32), grid_faces(len(rows), cols), np.array(weights)


def hair(co, head_co, masks, bone_index, n_bones, z=(1.8, 1.36), rings=26, segments=22,
         half_width=((1.36, 0.085), (1.5, 0.12), (1.62, 0.13), (1.8, 0.11))):
    """A curtain of long hair: the back half of the skull, continued down to the shoulder blades."""
    cams = cameras()
    bc, sc = cams['back'], cams['side']
    z_top, z_bottom = z
    zs = np.linspace(z_top, z_bottom, rings)
    segs = segments
    hw_z, hw_v = [p[0] for p in half_width], [p[1] for p in half_width]
    verts, weights = [], []
    head_c = head_co.mean(0)
    for z in zs:
        brow = int(round(bc.by - z * bc.s))
        a, b = run_at(masks['back'], brow, bc.cx)
        # back view: image right = -X
        half_w = (b - a) / 2 / bc.s
        t = (z_top - z) / (z_top - z_bottom)
        # under the head the curtain narrows to the hair's own width, not the shoulders'
        hair_half = np.interp(z, hw_z, hw_v)
        half_w = min(half_w, hair_half) if z < 1.66 else max(half_w * 0.98, 0.09)
        srow = int(round(sc.by - z * sc.s))
        sa, sb = run_at(masks['side'], srow, sc.cx)
        y_back = -(sa - sc.cx) / sc.s
        body = body_extent(co, z, (-0.2, 0.2), 0.02)
        body_back = body[:, 1].max() if len(body) else head_c[1]
        y_back = max(y_back, body_back + 0.025)
        y_front_edge = head_c[1] + 0.02 if z > 1.62 else body_back - 0.03
        cy = (y_back + y_front_edge) / 2
        depth = max(0.03, (y_back - y_front_edge) / 2)
        phis = np.linspace(-1.75, 1.75, segs)  # around the back (+Y), ends just past the ears
        for p in phis:
            x = half_w * np.sin(p)
            y = cy + depth * np.cos(p)
            verts.append((x, y, z))
            w = np.zeros(n_bones, np.float32)
            head_share = np.clip((z - 1.56) / 0.12, 0, 1)
            w[bone_index['Head']] = head_share
            w[bone_index['neck_01']] = (1 - head_share) * 0.4
            w[bone_index['spine_03']] = (1 - head_share) * 0.6
            weights.append(w)
    return np.array(verts, np.float32), grid_faces(len(zs), segs), np.array(weights)


def cape(co, masks, body_w, rows=(190, 330), segments=36, clearance=0.014, neighbours=6):
    """A closed ring per sheet row round the shoulders. Each vertex takes the blended weights of the body
    vertices under it (chest, clavicles, upper arms), so the mantle moves with the body it lies on; weights of
    its own tore at the chest and the shoulders in the clips."""
    cams = cameras()
    fc, sc = cams['front'], cams['side']
    top_row, hem_row = rows
    rows = list(range(top_row, hem_row + 1, ROW_STEP))
    verts = []
    for row in rows:
        z = row_to_z(fc, row)
        a, b = run_at(masks['front'], row, fc.cx)
        x_l, x_r = (a - fc.cx) / fc.s, (b - fc.cx) / fc.s
        srow = int(round(sc.by - z * sc.s))
        sa, sb = run_at(masks['side'], srow, sc.cx)
        y_front, y_back = -(sb - sc.cx) / sc.s, -(sa - sc.cx) / sc.s
        # never inside the body or the arms it covers
        ring = body_extent(co, z)
        if len(ring):
            x_l = min(x_l, ring[:, 0].min() - clearance)
            x_r = max(x_r, ring[:, 0].max() + clearance)
            y_back = max(y_back, ring[:, 1].max() + clearance)
            y_front = min(y_front, ring[:, 1].min() - clearance)
        cx, cy = (x_l + x_r) / 2, (y_front + y_back) / 2
        ax, by = (x_r - x_l) / 2, (y_back - y_front) / 2
        phis = np.linspace(0, 2 * np.pi, segments, endpoint=False)
        sx, sy = np.sin(phis), -np.cos(phis)
        px = cx + ax * np.sign(sx) * np.abs(sx) ** 0.85
        py = cy + by * np.sign(sy) * np.abs(sy) ** 0.85
        for x, y in zip(px, py):
            verts.append((x, y, z))
    # Turn the hem in to the body it hangs over, so the mantle does not end in an open ledge.
    hem = np.array(verts[-segments:], np.float32)
    under = body_extent(co, hem[0, 2], half=0.03)
    if len(under):
        centre = under[:, :2].mean(0)
        reach = np.abs(under[:, :2] - centre).max(0) + 0.004
        for x, y, z in hem:
            d = np.array([x, y]) - centre
            scale = min(1.0, float(np.min(reach / np.maximum(np.abs(d), 1e-6))))
            verts.append((centre[0] + d[0] * scale, centre[1] + d[1] * scale, z - 0.004))
        rows = rows + [hem_row]
    verts = np.array(verts, np.float32)
    dist, near = cKDTree(co).query(verts, k=neighbours)
    share = 1.0 / np.maximum(dist, 1e-4) ** 2
    weights = (body_w[near] * share[..., None]).sum(1)
    weights /= weights.sum(1, keepdims=True)
    return verts, grid_faces(len(rows), segments, closed=True), weights.astype(np.float32)


def bun(bone_index, n_bones, center_row=55, radius_px=28, back_px=40, rings=7, segments=12, closed=False):
    """A ball of hair that follows the head: centre on the body axis at `center_row`, `back_px` behind it. `closed`
    leaves its two ends all but shut."""
    fc = cameras()['front']
    r = radius_px / fc.s
    centre = np.array([0.0, back_px / fc.s, row_to_z(fc, center_row)])
    verts = []
    for i in range(rings):
        lat = np.pi * (0.006 + 0.988 * i / (rings - 1) if closed else 0.06 + 0.88 * i / (rings - 1))  # small open caps instead of poles: quads only
        for j in range(segments):
            lon = 2 * np.pi * j / segments
            verts.append(centre + r * np.array([np.sin(lat) * np.cos(lon), np.sin(lat) * np.sin(lon), np.cos(lat)]))
    weights = np.zeros((len(verts), n_bones), np.float32)
    weights[:, bone_index['Head']] = 1.0
    return np.array(verts, np.float32), grid_faces(rings, segments, closed=True), weights


def build_garment(spec, co, masks, bone_index, n_bones, core, head_co, body_w=None):
    """(name, verts, faces, weights) for one config `garments` entry."""
    kind = spec['type']
    args = {k: (tuple(v) if isinstance(v, list) else v) for k, v in spec.items() if k not in ('type', 'name')}
    if kind == 'coat_skirt':
        return (spec.get('name', 'skirt'),) + skirt(co, masks, bone_index, n_bones, core, **args)
    if kind == 'panel':
        return (spec.get('name', 'panel'),) + panel(co, bone_index, n_bones, **args)
    if kind == 'hair_curtain':
        return (spec.get('name', 'hair'),) + hair(co, head_co, masks, bone_index, n_bones, **args)
    if kind == 'bun':
        return (spec.get('name', 'bun'),) + bun(bone_index, n_bones, **args)
    if kind == 'cape':
        return (spec.get('name', 'cape'),) + cape(co, masks, body_w, **args)
    raise SystemExit(f'unknown garment type {kind!r}')
