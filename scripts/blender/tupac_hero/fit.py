"""Fit the posed body's parts to the sheet silhouettes, row by row, in the front and side views.

Each part (torso, arms, legs) is remapped per image row so its span matches the sheet's run there; rows
where the sheet cannot tell the part apart (arm against coat, legs under the skirt) borrow the nearest
reliable ratio. Parts blend by skin weight, so joints stay smooth.
"""

import numpy as np

from calib import cameras
from views import SHEET_H, SHEET_W, rasterize

PARTS = {
    'torso': ('pelvis', 'spine_01', 'spine_02', 'spine_03', 'clavicle_l', 'clavicle_r'),
    'arm_l': ('upperarm_l', 'lowerarm_l'),
    'arm_r': ('upperarm_r', 'lowerarm_r'),
    'leg_l': ('thigh_l', 'calf_l'),
    'leg_r': ('thigh_r', 'calf_r'),
}
# Rows (sheet y) where a part may be fitted in a view; elsewhere the ratio is interpolated.
ALLOWED = {
    ('torso', 'front'): (180, 420),
    ('torso', 'side'): (290, 420),
    ('leg_l', 'front'): (650, 900),
    ('leg_r', 'front'): (650, 900),
    ('leg_l', 'side'): (650, 900),
    ('leg_r', 'side'): (650, 900),
    ('arm_l', 'front'): (300, 500),
    ('arm_r', 'front'): (300, 500),
}
# Under the coat the thighs become breeches: a little fuller than the bare leg.
UNDER_COAT_SCALE = {'leg_l': 1.12, 'leg_r': 1.12}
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


def fit_view(view, cam, co, tris, part_w, sheet_mask):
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
                cands = [run for run in runs_of(sheet_mask[r]) if run[1] > lo[r] and run[0] < hi[r]]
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


def apply_fit(co, tris, W, bone_names, masks, under_coat_row=640):
    cams = cameras()
    part_w = part_weights(W, bone_names)
    out = co.copy().astype(np.float64)
    disp = np.zeros_like(out)
    report = {}
    front_ratio = {}
    for view, axis in (('front', 0), ('side', 1)):
        cam = cams[view]
        maps, xy = fit_view(view, cam, co, tris, part_w, masks[view])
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
    return out.astype(np.float32), report
