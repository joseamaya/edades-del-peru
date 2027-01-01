"""Fit the posed body's parts to the sheet silhouettes, row by row, in the front and side views.

Each part (torso, arms, legs) is remapped per image row so its span matches the sheet's run there; rows
where the sheet cannot tell the part apart (arm against coat, legs under the skirt) borrow the nearest
reliable ratio. Parts blend by skin weight, so joints stay smooth.
"""

import numpy as np
from scipy import ndimage as ndi
from scipy.interpolate import PchipInterpolator

from calib import cameras
from config import CFG
from views import SHEET_H, SHEET_W, rasterize

PARTS = {
    'torso': ('pelvis', 'spine_01', 'spine_02', 'spine_03', 'clavicle_l', 'clavicle_r'),
    'arm_l': ('upperarm_l', 'lowerarm_l'),
    'arm_r': ('upperarm_r', 'lowerarm_r'),
    'leg_l': ('thigh_l', 'calf_l'),
    'leg_r': ('thigh_r', 'calf_r'),
}
# Rows (sheet y) where a part may be fitted in a view; elsewhere the ratio is interpolated.
ALLOWED = {tuple(k.split('.')): tuple(v) for k, v in CFG['fit']['allowed_rows'].items()}
# Baseline width scale for the legs where the sheet cannot measure them (breeches under a coat, say).
UNDER_COAT_SCALE = {'leg_l': CFG['fit']['leg_scale'], 'leg_r': CFG['fit']['leg_scale']}
# In the side view the arms sit inside the torso and the legs overlap each other.
IGNORE_CLASH = {'side': {('torso', 'arm_l'), ('torso', 'arm_r'), ('leg_l', 'leg_r'), ('leg_r', 'leg_l')}}


def part_weights(W, bone_names):
    names = list(bone_names)
    out = {}
    for part, bones in PARTS.items():
        idx = [names.index(b) for b in bones]
        out[part] = W[:, idx].sum(1)
    return out


def runs_of(row):
    edges = np.flatnonzero(np.diff(np.concatenate([[0], row.astype(np.int8), [0]])))
    return [(edges[i], edges[i + 1]) for i in range(0, len(edges), 2)]


def span_rows(mask):
    """Per row (lo, hi) of a boolean image, nan where empty."""
    any_ = mask.any(1)
    lo = np.where(any_, mask.argmax(1), np.nan).astype(float)
    hi = np.where(any_, mask.shape[1] - mask[:, ::-1].argmax(1), np.nan).astype(float)
    return lo, hi


def smooth(values, valid, width=9):
    rows = np.arange(len(values))
    if valid.sum() < 2:
        return None
    filled = np.interp(rows, rows[valid], values[valid])
    kernel = np.ones(width) / width
    return np.convolve(np.pad(filled, width // 2, mode='edge'), kernel, mode='valid')


def fit_view(view, cam, co, tris, part_w, sheet_mask, arm_mask=None):
    xy, depth = cam.project(co)
    tri_part = {}
    for part, w in part_w.items():
        tri_part[part] = w[tris].mean(1) > 0.5
    spans = {}
    for part, sel in tri_part.items():
        zb, _ = rasterize(xy, depth, tris[sel], SHEET_W, SHEET_H)
        spans[part] = span_rows(np.isfinite(zb))
    maps = {}
    for part in PARTS:
        lo, hi = spans[part]
        rows = np.arange(SHEET_H)
        allowed = ALLOWED.get((part, view))
        t_lo = np.full(SHEET_H, np.nan)
        t_hi = np.full(SHEET_H, np.nan)
        if allowed:
            for r in range(*allowed):
                if np.isnan(lo[r]):
                    continue
                ref = arm_mask if arm_mask is not None and part.startswith('arm') else sheet_mask
                cands = [run for run in runs_of(ref[r]) if run[1] - run[0] > 6] if ref is arm_mask else runs_of(ref[r])
                cands = [run for run in cands if run[1] > lo[r] and run[0] < hi[r]]
                if len(cands) != 1:
                    continue
                a, b = cands[0]
                # reliable only if the run overlaps no other part's model span
                clash = False
                for other in PARTS:
                    if other == part or (part, other) in IGNORE_CLASH.get(view, ()):
                        continue
                    olo, ohi = spans[other]
                    if not np.isnan(olo[r]) and b > olo[r] + 2 and a < ohi[r] - 2:
                        clash = True
                if clash:
                    continue
                t_lo[r], t_hi[r] = a, b
        # under a mantle or hanging hair the profile is not the trunk's: its edges come from the config instead
        given = CFG['fit'].get('trunk_side') if (part, view) == ('torso', 'side') else None
        if given:
            row, back, face = np.array(given, float).T
            span = (rows >= row[0]) & (rows <= row[-1])
            t_lo = np.where(span, np.interp(rows, row, back), np.nan)
            t_hi = np.where(span, np.interp(rows, row, face), np.nan)
        model_valid = ~np.isnan(lo)
        valid = model_valid & ~np.isnan(t_lo)
        width_m = hi - lo
        ratio = np.where(valid, (t_hi - t_lo) / np.maximum(width_m, 1), np.nan)
        shift = np.where(valid, (t_hi + t_lo) / 2 - (hi + lo) / 2, np.nan)
        r_s = smooth(np.nan_to_num(ratio), valid)
        s_s = smooth(np.nan_to_num(shift), valid)
        if r_s is None:
            r_s = np.ones(SHEET_H)
            s_s = np.zeros(SHEET_H)
        # outside the measured rows the correction fades back to the baseline instead of carrying on
        base = UNDER_COAT_SCALE.get(part, 1.0) if view == 'front' or part.startswith('leg') else 1.0
        if valid.any():
            first, last = rows[valid][0], rows[valid][-1]
            dist = np.where(rows < first, first - rows, np.where(rows > last, rows - last, 0))
            fade = np.exp(-dist / 40.0)
            r_s = base + (r_s - base) * fade
            s_s = s_s * fade
        r_s = np.clip(r_s, 0.7, 1.9)
        maps[part] = dict(lo=lo, hi=hi, ratio=r_s, shift=s_s, n=int(valid.sum()), rows=rows)
    return maps, xy


def fit_face(co, W, bone_names, spec):
    """Register the head by its landmarks, before anything is painted on it.

    `rows` is [[row on the posed mesh, row on the sheet], ...] for the crown, eyes, nose base, mouth and chin (front
    panel); `depth` the same with the side panel's columns for the back of the skull, the ear and the nose tip;
    `wide` scales the head across. A painted eyebrow off its bone reads as two eyebrows in close-up.
    """
    front, side = cameras()['front'], cameras()['side']
    head = W[:, list(bone_names).index('Head')]

    def along(pairs, values):
        a, b = np.array(sorted(pairs), float).T
        curve = PchipInterpolator(a, b)
        inside = np.clip(values, a[0], a[-1])
        return curve(inside) + (values - inside)

    out = co.astype(np.float64).copy()
    row, col = front.by - co[:, 2] * front.s, side.cx - co[:, 1] * side.s
    out[:, 2] += head * (row - along(spec['rows'], row)) / front.s
    out[:, 1] += head * (col - along(spec['depth'], col)) / side.s
    out[:, 0] *= 1 + head * (spec.get('wide', 1.0) - 1)
    if 'ears' in spec:  # [half width where they start, pixels they go down]: the base's sit high beside short hair
        start, down = spec['ears']
        out[:, 2] -= head * np.clip((np.abs(out[:, 0]) * front.s - start) / 4, 0, 1) * down / front.s
    if 'across' in spec:  # the sheet's face is a little off the body's axis
        out[:, 0] += head * spec['across'] / front.s
    return out


def slim_neck(co, W, bone_names, rows):
    """Keep the neck inside its collar: `rows` is [[row, half width], ...] in the front panel."""
    cam = cameras()['front']
    names = list(bone_names)
    arms = W[:, [i for i, n in enumerate(names) if n.startswith(('upperarm', 'lowerarm', 'hand'))]].sum(1)
    at, half = np.array(rows, float).T
    row = cam.by - co[:, 2] * cam.s
    own = (1 - W[:, names.index('Head')]) * (1 - arms)
    limit = np.interp(row, at, half) / cam.s
    ends = np.clip((at[-1] + 8 - row) / 16, 0, 1) * np.clip((row - at[0] + 12) / 12, 0, 1)
    wide = np.abs(co[:, 0])
    inside = limit * np.tanh(wide / limit * 1.15) / np.tanh(1.5)
    out = co.astype(np.float64).copy()
    out[:, 0] = np.sign(co[:, 0]) * (wide + (np.minimum(inside, wide) - wide) * own * ends)
    return out


def fit_profile(co, tris, W, bone_names, masks, rows, crown=None):
    """Bring the face's profile to the sheet's, row by row: the nose, the lips and the chin move, the cheeks hardly.

    From row `crown` down to the profile the sheet shows hair, not skin: a forehead that sticks out is drawn in under it.
    """
    cam = cameras()['side']
    head = W[:, list(bone_names).index('Head')]
    xy, depth = cam.project(co)
    zb, _ = rasterize(xy, depth, tris[head[tris].mean(1) > 0.5], SHEET_W, SHEET_H)
    _, hi = span_rows(np.isfinite(zb))
    _, ref = span_rows(masks['side'])
    span = np.arange(SHEET_H)
    valid = (span >= rows[0]) & (span < rows[1]) & ~np.isnan(hi) & ~np.isnan(ref)
    # the profile's steps (nose to lip, lip to chin) belong to the middle of the face; off it only their trend is
    # followed, or each step runs across the cheek as a crease
    delta = np.nan_to_num(ref - hi)
    if crown is not None:
        above = (span >= crown) & (span < rows[0]) & ~np.isnan(hi) & ~np.isnan(ref)
        delta = np.where(above, np.minimum(delta - 8, 0), delta)
        valid = valid | above
    fade = np.exp(-np.maximum(np.maximum(rows[0] - span, span - rows[1] + 1), 0) / 6.0)
    sharp, trend = smooth(delta, valid, 9) * fade, smooth(smooth(delta, valid, 31), valid | True, 15) * fade
    middle = np.exp(-((co[:, 0] / 0.016) ** 2))
    r = np.clip(np.round(xy[:, 1]).astype(int), 0, SHEET_H - 1)
    if crown is not None:
        middle = np.where(r < rows[0], 1.0, middle)
        fade = np.exp(-np.maximum(np.maximum(crown - span, span - rows[1] + 1), 0) / 6.0)
        sharp, trend = smooth(delta, valid, 9) * fade, smooth(smooth(delta, valid, 31), valid | True, 15) * fade
    ear = cam.cx - cam.s * co[head > 0.9][:, 1].mean()
    reach = np.clip((xy[:, 0] - ear) / np.maximum(np.nan_to_num(hi, nan=ear + 60)[r] - ear, 20), 0, 1)
    out = co.copy()
    out[:, 1] -= head * (sharp[r] * middle + trend[r] * (1 - middle)) * reach**3 / cam.s
    return out


def fit_neck(co, W, bone_names, rows):
    """Bring the neck's back and front to the side panel's columns: `rows` is [[row, back, front], ...], from under the
    jaw to the shoulders. The base's neck stays behind when the head moves forward on it, and lifts a mantle's collar."""
    front, side = cameras()['front'], cameras()['side']
    names = list(bone_names)
    at, back, face = np.array(rows, float).T
    own = 1 - np.clip(W[:, names.index('Head')], 0, 1)
    arms = W[:, [i for i, n in enumerate(names) if n.startswith(('upperarm', 'lowerarm', 'hand'))]].sum(1)
    row, col = front.by - co[:, 2] * front.s, side.cx - co[:, 1] * side.s
    middle = (np.abs(co[:, 0]) < 0.075) & (own > 0.5) & (arms < 0.2)
    lo, hi = [], []
    for r in at:
        near = col[middle & (np.abs(row - r) < 7)]
        lo.append(near.min())
        hi.append(near.max())
    lo, hi = np.interp(row, at, lo), np.interp(row, at, hi)
    a, b = np.interp(row, at, back), np.interp(row, at, face)
    moved = a + (np.clip(col, lo, hi) - lo) / (hi - lo) * (b - a) + (col - np.clip(col, lo, hi))
    ends = np.exp(-np.maximum(np.maximum(at[0] - row, row - at[-1]), 0) / 12.0)
    share = own * (1 - arms) * ends * np.clip((0.16 - np.abs(co[:, 0])) / 0.08, 0, 1)
    out = co.copy()
    out[:, 1] -= share * (moved - col) / side.s
    return out


def dress(co, tris, W, bone_names, spec):
    """The clothed parts of the body turned into cloth: a coat and breeches do not show the muscles under them.

    `rows` = [first, last] sheet rows that are clothed and `rounds` how many times their surface is evened out. The arms
    and legs keep their hands and feet; the fit that follows brings the width back. The surface stays one with the body,
    so a shoulder has no seam and no arm comes out through a sleeve.
    """
    cam = cameras()['front']
    names = list(bone_names)
    bare = W[:, [i for i, n in enumerate(names) if n.startswith(('Head', 'hand', 'thumb', 'index', 'middle', 'ring', 'pinky', 'foot', 'ball'))]].sum(1)
    row = cam.by - co[:, 2] * cam.s
    soft = np.clip((row - spec['rows'][0]) / 12, 0, 1) * np.clip((spec['rows'][1] - row) / 12, 0, 1) * np.clip(1 - 2 * bare, 0, 1)
    pairs = np.unique(np.sort(np.concatenate([tris[:, [0, 1]], tris[:, [1, 2]], tris[:, [2, 0]]]), axis=1), axis=0)
    count = np.zeros(len(co))
    for a, b in (pairs.T, pairs.T[::-1]):
        np.add.at(count, a, 1)
    out = co.astype(np.float64).copy()
    for i in range(spec['rounds'] * 2):  # a step in and a smaller one out: the bumps go, the volume stays
        mean = np.zeros_like(out)
        for a, b in (pairs.T, pairs.T[::-1]):
            np.add.at(mean, a, out[b])
        mean /= np.maximum(count, 1)[:, None]
        out += (mean - out) * (soft * (0.55 if i % 2 == 0 else -0.5))[:, None]
    return out


def square_shoulders(co, W, bone_names, line):
    """Bring the top of the shoulders to the coat's: `line` is [[pixels from the axis, row], ...] in the front panel, from the
    collar to the sleeve's head. The base's shoulders slope more than a padded coat."""
    cam = cameras()['front']
    names = list(bone_names)
    low = W[:, [i for i, n in enumerate(names) if n.startswith(('Head', 'lowerarm', 'hand', 'thumb', 'index', 'middle', 'ring', 'pinky', 'thigh', 'calf'))]].sum(1)
    far, line_row = np.array(line, float).T
    px = np.abs(co[:, 0]) * cam.s
    at = np.arange(far[0], far[-1] + 1, 4)
    top = []
    for x in at:
        near = (np.abs(px - x) < 7) & (low < 0.3)
        top.append(co[near, 2].max())
    top = ndi.gaussian_filter1d(np.array(top), 1.5, mode='nearest')
    want = (cam.by - np.interp(at, far, line_row)) / cam.s
    lift = np.interp(px, at, want - top)
    surface = np.interp(px, at, top)
    reach = np.clip(1 - (surface - co[:, 2]) / 0.17, 0, 1)
    reach = reach * reach * (3 - 2 * reach)
    inside = np.clip((px - far[0] + 14) / 14, 0, 1) * np.clip((far[-1] + 30 - px) / 30, 0, 1)
    out = co.astype(np.float64).copy()
    out[:, 2] += lift * reach * inside * np.clip(1 - 2 * low, 0, 1)
    return out


def relief(co, tris, W, bone_names, spots):
    """Volume the base face has not: whiskers, a moustache. `spots` = [[column, row, half width, half height, metres], ...]
    in the front panel; the skin there comes out along its normal, most in the middle."""
    cam = cameras()['front']
    head = W[:, list(bone_names).index('Head')]
    normal = np.zeros_like(co, dtype=np.float64)
    face = np.cross(co[tris[:, 1]] - co[tris[:, 0]], co[tris[:, 2]] - co[tris[:, 0]])
    for k in range(3):
        np.add.at(normal, tris[:, k], face)
    normal /= np.maximum(np.linalg.norm(normal, axis=1, keepdims=True), 1e-12)
    col, row = cam.cx + co[:, 0] * cam.s, cam.by - co[:, 2] * cam.s
    out = np.zeros(len(co))
    for x, y, wide, tall, metres in spots:
        near = np.clip(1 - ((col - x) / wide) ** 2 - ((row - y) / tall) ** 2, 0, 1) ** 0.7
        out = np.maximum(out, near * metres)
    front = np.clip((0.35 - normal[:, 1]) / 0.3, 0, 1)  # not the nape
    return co + normal * (out * head * front)[:, None]


def apply_fit(co, tris, W, bone_names, masks, arm_mask=None, dressed=False, shape_head=True, last=True):
    if 'dress' in CFG['fit'] and not dressed:
        co, _ = apply_fit(co, tris, W, bone_names, masks, arm_mask, dressed=True, last=False)
        co = dress(co, tris, W, bone_names, CFG['fit']['dress'])
        if 'shoulders' in CFG['fit']:
            co = square_shoulders(co, W, bone_names, CFG['fit']['shoulders'])
        return apply_fit(co, tris, W, bone_names, masks, arm_mask, dressed=True, shape_head=False)
    if shape_head and 'face' in CFG['fit']:
        co = fit_face(co, W, bone_names, CFG['fit']['face'])
    if shape_head and 'neck_side' in CFG['fit']:
        co = fit_neck(co, W, bone_names, CFG['fit']['neck_side'])
    if shape_head and 'neck_half' in CFG['fit']:
        co = slim_neck(co, W, bone_names, CFG['fit']['neck_half'])
    cams = cameras()
    part_w = part_weights(W, bone_names)
    out = co.copy().astype(np.float64)
    disp = np.zeros_like(out)
    report = {}
    front_ratio = {}
    for view, axis in (('front', 0), ('side', 1)):
        cam = cams[view]
        maps, xy = fit_view(view, cam, co, tris, part_w, masks[view], arm_mask if view == 'side' else None)
        sign = 1.0 if view == 'front' else -1.0  # side: image right = -Y
        for part, m in maps.items():
            w = part_w[part]
            sel = w > 1e-4
            r = np.clip(np.round(xy[sel, 1]).astype(int), 0, SHEET_H - 1)
            lo = np.interp(r, m['rows'][~np.isnan(m['lo'])], m['lo'][~np.isnan(m['lo'])])
            hi = np.interp(r, m['rows'][~np.isnan(m['hi'])], m['hi'][~np.isnan(m['hi'])])
            centre = (lo + hi) / 2
            ratio = m['ratio'][r]
            shift = m['shift'][r]
            if view == 'side' and m['n'] == 0 and part in front_ratio:
                ratio = front_ratio[part][sel]
            new_x = centre + shift + (xy[sel, 0] - centre) * ratio
            d_img = new_x - xy[sel, 0]
            d_world = sign * d_img / cam.s
            disp[sel, axis] += w[sel] * d_world
            if view == 'front':
                full = np.ones(len(co))
                full[sel] = ratio
                front_ratio[part] = full
            report[(part, view)] = m['n']
    out += disp
    profile = CFG['fit'].get('profile_rows')
    if profile and last:
        out = fit_profile(out, tris, W, bone_names, masks, profile, CFG['fit'].get('profile_crown'))
    if last and 'relief' in CFG['fit']:
        out = relief(out, tris, W, bone_names, CFG['fit']['relief'])
    return out.astype(np.float32), report
