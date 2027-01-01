"""Project the sheet's views onto the posed mesh and bake one colour atlas.

Every texel takes its colour from the views that face it and see it (z-buffer test), weighted by how
squarely they face it; the face uses the sheet's close-up. Texels no view sees are filled from their
neighbours (push-pull).
"""

import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from scipy.spatial import cKDTree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from calib import cameras  # noqa: E402
from cloth import unrolled, weave, woven  # noqa: E402
from views import SHEET_H, SHEET_W, VIEWS, rasterize  # noqa: E402

from config import CFG, SHEET, WORK as D  # noqa: E402

N = CFG['bake']['size']
SS = 2  # z-buffer supersampling
VIEW_GAIN = CFG['bake']['view_gain']
_CL = CFG['bake']['close']
CLOSE_GAIN = _CL['gain']
# close-up = front view scaled about the eyes: the pair of eye centres in each panel fixes scale and offset
(_FE0, _FE1), (_CE0, _CE1) = _CL['front_eyes'], _CL['close_eyes']
CLOSE_K = (_CE1[0] - _CE0[0]) / (_FE1[0] - _FE0[0])
CLOSE_FROM, CLOSE_TO = np.array(_FE0), np.array(_CE0)
CLOSE_CROP = _CL['crop']
PART_BONES = {'arm': ('upperarm', 'lowerarm', 'hand', 'thumb', 'index', 'middle', 'ring', 'pinky'), 'leg': ('thigh', 'calf', 'foot', 'ball')}


def vertex_normals(co, tris):
    fn = np.cross(co[tris[:, 1]] - co[tris[:, 0]], co[tris[:, 2]] - co[tris[:, 0]])
    vn = np.zeros_like(co)
    for k in range(3):
        np.add.at(vn, tris[:, k], fn)
    return vn / np.maximum(np.linalg.norm(vn, axis=1, keepdims=True), 1e-12)


def texel_geometry(co, tris, corner_uv, vn):
    uvp = corner_uv.reshape(-1, 2).copy()
    uvp[:, 0] *= N
    uvp[:, 1] = (1 - uvp[:, 1]) * N
    flat_tris = np.arange(len(tris) * 3).reshape(-1, 3)
    _, tid = rasterize(uvp, np.zeros(len(uvp)), flat_tris, N, N)
    ys, xs = np.nonzero(tid >= 0)
    t = tid[ys, xs]
    P = uvp[flat_tris[t]]  # (n,3,2)
    px, py = xs + 0.5, ys + 0.5
    (x0, y0), (x1, y1), (x2, y2) = P[:, 0].T, P[:, 1].T, P[:, 2].T
    den = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2)
    w0 = ((y1 - y2) * (px - x2) + (x2 - x1) * (py - y2)) / den
    w1 = ((y2 - y0) * (px - x2) + (x0 - x2) * (py - y2)) / den
    bary = np.stack([w0, w1, 1 - w0 - w1], 1)
    vi = tris[t]
    pos = (co[vi] * bary[:, :, None]).sum(1)
    nrm = (vn[vi] * bary[:, :, None]).sum(1)
    nrm /= np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-12)
    return ys, xs, t, vi, bary, pos, nrm


def bilinear(img, x, y):
    h, w = img.shape[:2]
    x = np.clip(x - 0.5, 0, w - 1.001)
    y = np.clip(y - 0.5, 0, h - 1.001)
    x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = (x - x0)[:, None], (y - y0)[:, None]
    a, b = img[y0, x0], img[y0, x0 + 1]
    c, d = img[y0 + 1, x0], img[y0 + 1, x0 + 1]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy


def material_masks(sheet, masks):
    """Which sheet pixels are skin, hair or cloth, by colour (`bake.materials`), so no piece is painted with another's.

    `skin` = {"sat": [lo, hi], "min": value}, `hair` = {"max": value, "red": max red-blue}; cloth is the rest of
    the figure between the rows of `cloth_rows`, and skin is only told apart on those rows (sandals are not skin).
    `tints` = {name: {"like", "reach", "most"}} are more materials told apart like `dyed`; `most` lets polished leather keep its shine.
    `dyed` = {"like": [x0, y0, x1, y1], "reach": distance} is the cloth of one colour, for a mantle over another's tunic.
    """
    rule = CFG['bake'].get('materials')
    if not rule:
        return None
    px = sheet * 255
    top = px.max(2)
    sat = 1 - px.min(2) / np.maximum(top, 1)
    lo, hi = rule['skin']['sat']
    skin = (sat > lo) & (sat < hi) & (top > rule['skin']['min'])
    if 'hue' in rule['skin']:  # (green - blue) / (red - blue): tells skin from an ochre cloth
        hue = (px[..., 1] - px[..., 2]) / np.maximum(px[..., 0] - px[..., 2], 1)
        skin &= (hue > rule['skin']['hue'][0]) & (hue < rule['skin']['hue'][1])
    skin = ndi.binary_opening(ndi.median_filter(skin.astype(np.uint8), 7) > 0, iterations=rule['skin'].get('open', 2))
    hair = (top < rule['hair']['max']) & (px[..., 0] - px[..., 2] < rule['hair']['red'])
    if 'open' in rule['hair']:  # the dark strands of a plaited headband are not hair
        hair = ndi.binary_opening(ndi.binary_closing(hair, iterations=2), iterations=rule['hair']['open'])
    rows = np.zeros(skin.shape, bool)
    rows[rule['cloth_rows'][0] : rule['cloth_rows'][1]] = True
    dyed = np.ones(skin.shape, bool)
    def of_colour(like, reach, most=1.9):
        x0, y0, x1, y1 = like
        own, level = np.median(sheet[y0:y1, x0:x1].reshape(-1, 3), axis=0), sheet.sum(2, keepdims=True)
        same = np.abs(sheet / np.maximum(level, 0.03) - own / own.sum()).sum(2) < reach
        same &= (level[..., 0] > own.sum() * 0.45) & (level[..., 0] < own.sum() * most)
        return ndi.median_filter(same.astype(np.uint8), 5) > 0

    if 'dyed' in rule:  # one garment's own colour: a tunic of another shows under a mantle's hem
        dyed = of_colour(**rule['dyed'])
    tints = {name: of_colour(**tint) for name, tint in rule.get('tints', {}).items()}
    out = {}
    for view, mask in masks.items():
        inside = ndi.binary_erosion(mask, iterations=2)
        cloth = ndi.binary_erosion(inside & rows & ~ndi.binary_dilation(skin, iterations=2) & ~hair, iterations=1)
        band = inside & ~skin & ~hair & (top < rule.get('band', {}).get('max', 150))
        if rule.get('band', {}).get('cool'):  # a blue or green band: no brown of the hairline at its edge
            band &= px[..., 0] < np.maximum(px[..., 1], px[..., 2])
        out[view] = {
            'cloth': cloth,
            'dyed': ndi.binary_erosion(inside & rows & dyed & ~skin, iterations=3),
            'skin': inside & (sat >= rule['skin'].get('grey', 0)) & (~rows | ndi.binary_erosion(skin, iterations=2)),
            'hair': ndi.binary_erosion(mask, iterations=4) & hair,
            'strands': hair,
            'bare': ndi.binary_erosion(mask & skin, iterations=3),
            'band': band,
            'any': inside,
            **{name: ndi.binary_erosion(inside & rows & tint & ~skin, iterations=3) for name, tint in tints.items()},
        }
    return out


def push_pull(color, weight):
    """Fill zero-weight texels from weighted neighbours across a pyramid."""
    levels = [(color * weight[..., None], weight)]
    while levels[-1][1].shape[0] > 4:
        c, w = levels[-1]
        h, wd = w.shape
        c2 = c.reshape(h // 2, 2, wd // 2, 2, 3).sum((1, 3))
        w2 = w.reshape(h // 2, 2, wd // 2, 2).sum((1, 3))
        levels.append((c2, w2))
    c, w = levels[-1]
    filled = c / np.maximum(w, 1e-9)[..., None]
    for c, w in reversed(levels[:-1]):
        up = np.repeat(np.repeat(filled, 2, 0), 2, 1)
        own = c / np.maximum(w, 1e-9)[..., None]
        alpha = np.clip(w, 0, 1)[..., None]
        filled = own * alpha + up * (1 - alpha)
    return filled


def bare_skin(sheet, masks, materials):
    """The sheet as the body sees it: under a jewel or a tassel (`bake.off_skin`, circles [column, row, radius]) the skin
    round it carries on. The piece has its own mesh, and its picture must not land on the cheek behind it."""
    circles = CFG['bake'].get('off_skin')
    if not circles:
        return sheet
    y, x = np.mgrid[:SHEET_H, :SHEET_W]
    hidden = np.zeros((SHEET_H, SHEET_W), bool)
    for cx, cy, r in circles:
        hidden |= (x - cx) ** 2 + (y - cy) ** 2 < r * r
    known = np.zeros_like(hidden)
    for view in masks:
        known |= materials[view]['bare']
    known &= ~ndi.binary_dilation(hidden, iterations=2)
    near = np.zeros_like(sheet)
    total = np.zeros_like(known, float)
    for size in (3, 8, 20):  # the nearest skin first, a broader mean where there is none
        share = ndi.gaussian_filter(known.astype(float), size) ** 2 / size
        total += share
        blur = np.stack([ndi.gaussian_filter(sheet[..., c] * known, size) for c in range(3)], 2)
        near += blur / np.maximum(ndi.gaussian_filter(known.astype(float), size), 1e-6)[..., None] * share[..., None]
    near /= np.maximum(total, 1e-9)[..., None]
    soft = ndi.gaussian_filter(ndi.binary_dilation(hidden, iterations=2).astype(np.float32), 1.5)[..., None]
    return (sheet * (1 - soft) + near * soft).astype(np.float32)


def recolored(sheet):
    """A garment the sheet drew in the wrong dye: `bake.recolor` = [[box, patch, [r, g, b]], ...] brings the pixels of `box`
    with the hue of `patch` to the new colour, folds and buttons kept."""
    for (x0, y0, x1, y1), (a0, b0, a1, b1), to in CFG['bake'].get('recolor', []):
        own = np.median(sheet[b0:b1, a0:a1].reshape(-1, 3), axis=0)
        part = sheet[y0:y1, x0:x1]
        level = np.maximum(part.sum(2, keepdims=True), 0.03)
        off = np.abs(part / level - own / own.sum()).sum(2)
        share = np.clip(1.6 - off / 0.05, 0, 1) * np.clip((level[..., 0] / own.sum() - 0.3) / 0.15, 0, 1)
        share = ndi.gaussian_filter(share, 0.7)[..., None]
        sheet[y0:y1, x0:x1] = np.clip(part * (1 - share) + part * (np.array(to) / 255 / own) * share, 0, 1)
    return sheet


def main():
    data = np.load(D + 'stage_c.npz')
    co, tris, W = data['co'].astype(np.float64), data['tris'], data['w']
    piece = data['piece']
    piece_names = list(data['piece_names'])
    names = list(data['bone_names'])
    uvd = np.load(D + 'stage_c_uv.npz')
    corner_uv, tris = uvd['uv'], uvd['tris']
    vn = vertex_normals(co, tris)
    ys, xs, t, vi, bary, pos, nrm = texel_geometry(co, tris, corner_uv, vn)
    t_of = t
    tex_piece = piece[vi[:, 0]]
    # garments are single surfaces, seen from both sides; the body and its hair cap are closed
    open_mask = np.isin(tex_piece, [i for i, n in enumerate(piece_names) if n not in ('body', 'haircap')])
    head_w = (W[:, names.index('Head')][vi] * bary).sum(1)
    # optional per-part view gains, e.g. arms that one view places badly against the sheet
    part_gain = {}
    for part, gains in CFG['bake'].get('part_view_gain', {}).items():
        cols = [i for i, n in enumerate(names) if n.startswith(PART_BONES[part])]
        share = (W[:, cols].sum(1)[vi] * bary).sum(1)
        for view, gain in gains.items():
            part_gain[view] = part_gain.get(view, 1.0) * (1.0 - share * (1.0 - gain))
    arm_cols = [i for i, n in enumerate(names) if n.startswith(PART_BONES['arm'])]
    arm_share = (W[:, arm_cols].sum(1)[vi] * bary).sum(1)
    print('texels', len(xs))

    def kept_out(view, xy):
        """Texels a stretch of the sheet must not paint: `bake.keep_out` = [[piece or "arm" or "trunk", view, x0, y0, x1, y1],
        ...]; with a seventh value, a clean patch [x0, y0, x1, y1] of the sheet, those no other view paints take its colour."""
        out = np.zeros(len(xy), bool)
        for what, where, x0, y0, x1, y1, *own in CFG['bake'].get('keep_out', []):
            if where != view:
                continue
            if what in ('arm', 'trunk'):
                of = (tex_piece == 0) & ((arm_share > 0.5) == (what == 'arm')) & (head_w < 0.5)
            else:
                of = tex_piece == piece_names.index(what)
            here = of & (xy[:, 0] > x0) & (xy[:, 0] < x1) & (xy[:, 1] > y0) & (xy[:, 1] < y1)
            out |= here
            if own:
                a0, b0, a1, b1 = own[0]
                instead[here] = np.median(sheet[b0:b1, a0:a1].reshape(-1, 3), axis=0)
        return out

    instead = np.full((len(xs), 3), np.nan)
    sheet = np.asarray(Image.open(SHEET).convert('RGB')).astype(np.float32) / 255
    sheet = recolored(sheet.copy())
    masks = np.load(D + 'masks.npz')
    cams = cameras()
    materials = material_masks(sheet, {k: masks[k] for k in ('front', 'side', 'back', 'close')})
    skin_sheet = bare_skin(sheet, masks, materials)
    on_body = (tex_piece == 0)[:, None]
    paint = CFG['bake'].get('piece_material', {})  # piece name -> material; e.g. {"body": "skin", "mane": "hair"}
    acc = np.zeros((len(xs), 3))
    wsum = np.zeros(len(xs))
    best = {}
    for name, cam in cams.items():
        view = 'side' if name == 'side_l' else name
        xy, depth = cam.project(co)
        zb, _ = rasterize(xy * SS, depth, tris, SHEET_W * SS, SHEET_H * SS)
        txy, tdepth = cam.project(pos)
        facing = nrm @ VIEWS[name]['view_dir']
        facing = np.where(open_mask, np.abs(facing), facing)
        zi = np.clip((txy * SS).astype(int), 0, [SHEET_W * SS - 1, SHEET_H * SS - 1])
        # a small window of the z-buffer: the nearest surface around the texel's pixel
        zmin = ndi.minimum_filter(zb, size=3)[zi[:, 1], zi[:, 0]]
        tol = 0.006 + 0.03 * (1 - np.clip(np.abs(facing), 0, 1))
        visible = tdepth <= zmin + tol
        mask = ndi.binary_erosion(masks[view], iterations=2)
        mi = np.clip(txy.astype(int), 0, [SHEET_W - 1, SHEET_H - 1])
        inside = mask[mi[:, 1], mi[:, 0]]
        w = np.clip((facing - 0.08) / 0.92, 0, 1) ** 2.5 * VIEW_GAIN[name]
        w = w * visible * inside * part_gain.get(name, 1.0)
        if 'arm_from_row' in CFG['bake']:  # the mantle's shadow on the arms is not their skin
            w = np.where((arm_share > 0.5) & (tex_piece == 0),
                         w * np.clip((cam.by - pos[:, 2] * cam.s - CFG['bake']['arm_from_row']) / CFG['bake'].get('arm_fade', 14), 0, 1), w)
        # hair that falls over the jaw and the neck in the sheet belongs to the mane, not to the skin under it
        if materials and 'loose_hair' in CFG['bake']:
            under_hair = (tex_piece == 0) & (np.abs(pos[:, 0]) > CFG['bake']['loose_hair']['x'])
            under_hair &= pos[:, 2] < (cams['front'].by - CFG['bake']['loose_hair']['row']) / cams['front'].s
            under_hair &= pos[:, 2] > (cams['front'].by - CFG['bake']['materials']['cloth_rows'][0] - 60) / cams['front'].s
            under_hair |= (tex_piece == 0) & (head_w > 0.5) & (nrm[:, 1] > 0.3)
            strands = ndi.binary_dilation(materials[view]['strands'], iterations=CFG['bake']['loose_hair'].get('reach', 9))
            if _CL.get('match'):  # a soft edge: a hard one shows on the cheek
                soft = ndi.gaussian_filter(strands.astype(np.float32), 5)[mi[:, 1], mi[:, 0]]
                cover = np.clip((np.abs(pos[:, 0]) - CFG['bake']['loose_hair']['x']) / 0.015, 0, 1)
                cover = np.where(nrm[:, 1] > 0.3, 1, cover)
                w = np.where(under_hair, w * (1 - cover * np.clip(1.6 * soft, 0, 1)), w)
            else:
                w = np.where(under_hair & strands[mi[:, 1], mi[:, 0]], 0.0, w)
        for piece_name, material in paint.items() if materials else []:
            of_piece = tex_piece == piece_names.index(piece_name)
            if piece_name == 'body':
                of_piece &= head_w < 0.5  # the face keeps the whole picture: brows, lips, hairline
            w = np.where(of_piece & ~materials[view][material][mi[:, 1], mi[:, 0]], 0.0, w)
            if piece_name == 'body' and CFG['bake'].get('soft_skin'):  # one view fades into the next near the cloth
                depth = ndi.distance_transform_edt(materials[view][material])[mi[:, 1], mi[:, 0]]
                w = np.where(of_piece, w * np.clip(depth / CFG['bake']['soft_skin'], 0.02, 1), w)
        w = np.where(kept_out(view, txy), 0.0, w)
        if 'backdrop' in CFG['bake']:  # the sheet's grey ground in the gap under an arm is not the coat's side
            rule, row = CFG['bake']['backdrop'], cams['front'].by - pos[:, 2] * cams['front'].s
            level = bilinear(sheet, txy[:, 0], txy[:, 1])
            grey = (level.max(1) > 0.45) & (level.max(1) - level.min(1) < 0.09)
            grey &= (tex_piece == 0) & (row > rule['rows'][0]) & (row < rule['rows'][1]) & (np.abs(pos[:, 0]) > rule['beyond'])
            w = np.where(grey, 0.0, w)
        col = bilinear(sheet, txy[:, 0], txy[:, 1])
        if skin_sheet is not sheet:
            col = np.where(on_body, bilinear(skin_sheet, txy[:, 0], txy[:, 1]), col)
        if _CL.get('match') and name != 'front' and name != 'back':
            # the panels are not lit alike: the profile takes the close-up's tone where the two meet
            both = (tex_piece == 0) & (head_w > 0.8) & (w > 0.05) & (wc > 0.05) & (col.max(1) > 0.4) & (close_col.max(1) > 0.4)
            if both.sum() > 200:
                tone = np.median(close_col[both] / col[both], axis=0)
                print('tone', name, np.round(tone, 2))
                col = col * (1 + (tone - 1) * np.where(tex_piece == 0, np.clip(head_w * 1.5, 0, 1), 0)[:, None])
        acc += col * w[:, None]
        wsum += w
        best[name] = w
        print(name, 'visible', int(visible.sum()), 'weighted', int((w > 0).sum()))
        if name == 'front':
            close_xy = CLOSE_TO + CLOSE_K * (txy - CLOSE_FROM)
            ci = np.clip(close_xy.astype(int), 0, [SHEET_W - 1, SHEET_H - 1])
            cmask = ndi.binary_erosion(masks['close'], iterations=9 if _CL.get('wrap') else 3)[ci[:, 1], ci[:, 0]]
            x0, y0, x1, y1 = CLOSE_CROP
            in_crop = (close_xy[:, 0] > x0) & (close_xy[:, 0] < x1) & (close_xy[:, 1] > y0) & (close_xy[:, 1] < y1)
            least = 0.08 if _CL.get('wrap') else 0.2
            wc = np.clip((facing - least) / (1 - least), 0, 1) ** 1.5 * np.clip((head_w - 0.4) / 0.4, 0, 1)
            wc = wc * visible * cmask * in_crop * CLOSE_GAIN
            if materials and 'loose_hair' in CFG['bake']:
                strands = ndi.binary_dilation(materials['close']['strands'], iterations=10)
                if _CL.get('match'):
                    soft = ndi.gaussian_filter(strands.astype(np.float32), 12)[ci[:, 1], ci[:, 0]]
                    wc = np.where(under_hair, wc * (1 - cover * np.clip(1.6 * soft, 0, 1)), wc)
                else:
                    wc = np.where(under_hair & strands[ci[:, 1], ci[:, 0]], 0.0, wc)
            if materials:
                for piece_name in paint:
                    if piece_name != 'body':
                        ok = materials['close'][paint[piece_name]][ci[:, 1], ci[:, 0]]
                        wc = np.where((tex_piece == piece_names.index(piece_name)) & ~ok, 0.0, wc)
            if _CL.get('wrap'):
                # under the nose and the lip no view looks: the face carries on with the close-up's own pixels
                fold = (tex_piece == 0) & (head_w > 0.6) & (nrm[:, 1] < 0.35) & cmask & in_crop
                fold &= np.abs(pos[:, 0]) < _CL['wrap']
                wc = np.where(fold, np.maximum(wc, 0.5), wc)
            wc = np.where(kept_out('close', close_xy), 0.0, wc)
            close_col = bilinear(sheet, close_xy[:, 0], close_xy[:, 1])
            if skin_sheet is not sheet:
                close_col = np.where(on_body, bilinear(skin_sheet, close_xy[:, 0], close_xy[:, 1]), close_col)
            acc += close_col * wc[:, None]
            wsum += wc
            print('close', 'weighted', int((wc > 0).sum()))

    color = np.zeros((N, N, 3), np.float32)
    weight = np.zeros((N, N), np.float32)
    seen = wsum > 1e-6
    texel_color = acc / np.maximum(wsum, 1e-9)[:, None]
    bare = (wsum < 0.02) & ~np.isnan(instead[:, 0])
    texel_color[bare] = instead[bare]
    seen = seen | bare
    # The hands are the base's thin open hands, narrower than the sheet's drawn hands: the views project the
    # sleeve, the garment or the background onto their backs. They take one skin tone instead, the median of
    # what the views gave the hands (mostly skin), so a stray patch cannot smear across the fingers.
    hand_cols = [i for i, n in enumerate(names) if n.startswith(('hand', 'thumb', 'index', 'middle', 'ring', 'pinky'))]
    hand_share = (W[:, hand_cols].sum(1)[vi] * bary).sum(1)
    on_hand = (hand_share > 0.5) & ~open_mask
    if (on_hand & seen).sum() > 50:
        skin = np.median(texel_color[on_hand & seen], axis=0)
        if 'hand_color' in CFG['bake']:  # under a coat's cuff most of what the hands get is sleeve: [x0, y0, x1, y1] of the sheet's hand
            x0, y0, x1, y1 = CFG['bake']['hand_color']
            skin = np.median(sheet[y0:y1, x0:x1].reshape(-1, 3), axis=0)
        if CFG['bake'].get('hand_blend'):  # the wrist passes into it instead of ending at a line
            near = np.clip((hand_share - 0.05) / 0.45, 0, 1)[:, None] * ~open_mask[:, None]
            texel_color = np.where(seen[:, None], texel_color * (1 - near) + skin * near, texel_color)
        texel_color[on_hand] = skin
        seen = seen | on_hand
        print('hand skin', np.round(skin, 3), int(on_hand.sum()))
    for bones in CFG['bake'].get('one_tone', []):  # e.g. [["calf", "foot"]]: ankles between a skirt's hem and the shoes
        cols = [i for i, n in enumerate(names) if n.startswith(tuple(bones))]
        part = ((W[:, cols].sum(1)[vi] * bary).sum(1) > 0.5) & ~open_mask
        texel_color[part] = np.median(texel_color[part & seen], axis=0)
        seen = seen | part
    for name, spec in CFG['bake'].get('cloth', {}).items():
        k = piece_names.index(name)
        rows_n, cols_n = data['grids'][k]
        grid = co[np.flatnonzero(piece == k)].reshape(rows_n, cols_n, 3)
        band = spec.get('side_rows')  # sheet rows near the hem where the side view shows the cloth clean
        if band:
            down = cams['front'].by - grid[:-1, 0, 2] * cams['front'].s
            band = [float(np.interp(r, down, np.arange(rows_n - 1))) / (rows_n - 1) for r in band]
        ring = np.concatenate([grid, grid[:, :1]], 1)
        if 'pattern' in spec:
            picture = woven(ring[:-1], sheet, spec['pattern'])  # the last row is the hem's turn
            picture = np.concatenate([picture, picture[-1:].repeat(len(picture) // (rows_n - 1), 0)])
        else:
            cloths = {v: m[spec.get('material', 'cloth')] for v, m in materials.items()}
            picture = unrolled(ring, sheet, cloths,
                               bilinear, period=spec.get('period', 0), side_band=band)
            if 'below' in spec:  # a skirt of another cloth in the same piece, from a row hidden by the belt
                skirt = unrolled(ring, sheet, {v: m[spec['below']['material']] for v, m in materials.items()}, bilinear)
                row = cams['front'].by - grid[:, 0, 2] * cams['front'].s
                row = np.interp(np.linspace(0, rows_n - 1, len(picture)), np.arange(rows_n), row)
                picture = np.where((row > spec['below']['row'])[:, None, None], skirt, picture)
        Image.fromarray((np.clip(picture, 0, 1) * 255).astype(np.uint8)).save(D + f'debug/cloth_{name}.png')
        sel = tex_piece == k
        uv = (uvd['param'][t[sel]] * bary[sel][:, :, None]).sum(1)
        texel_color[sel] = bilinear(picture, uv[:, 0] * picture.shape[1], uv[:, 1] * picture.shape[0])
        if 'weave' in spec:
            tile = weave(sheet, spec['weave']['crop'], spec['weave']['strength'])
            size = np.array([np.linalg.norm(np.diff(np.concatenate([grid, grid[:, :1]], 1)[rows_n // 2], axis=0), axis=1).sum(),
                             np.linalg.norm(np.diff(grid[:, 0], axis=0), axis=1).sum()])
            px = (uv * size * spec['weave']['px_per_m']).astype(int)
            texel_color[sel] *= tile[px[:, 1] % tile.shape[0], px[:, 0] % tile.shape[1]][:, None]
        seen = seen | sel
    if CFG['bake'].get('fill') == 'space':
        # what no view sees takes the colour of the nearest skin (or hair) on the figure, not of the nearest atlas
        # island: under the arms the atlas left hard-edged patches
        for k in np.unique(tex_piece):
            of = tex_piece == k
            have, need = np.flatnonzero(of & seen), np.flatnonzero(of & ~seen)
            if not len(have) or not len(need):
                continue
            have = have[:: max(1, len(have) // 120000)]
            dist, near = cKDTree(pos[have]).query(pos[need], k=min(24, len(have)), workers=-1)
            share = 1 / (dist + 0.004) ** 2
            fill = (texel_color[have][near] * share[..., None]).sum(1) / share.sum(1, keepdims=True)
            strands = CFG['bake'].get('strands', {}).get(piece_names[k])
            if (CFG['bake'].get('soft_skin') and piece_names[k] == 'body') or strands:
                # far from any seen skin its single texels repeat as blotches: a broad mean takes over
                cell, at = np.unique(np.round(pos[have] / 0.02).astype(int), axis=0, return_inverse=True)
                count = np.bincount(at.ravel(), minlength=len(cell)).astype(float)
                mean = lambda v: np.stack([np.bincount(at.ravel(), v[:, c], len(cell)) for c in range(3)], 1) / count[:, None]  # noqa: E731
                far, where = cKDTree(mean(pos[have])).query(pos[need], k=min(80, len(cell)), workers=-1)
                broad = ((1 - far / (far[:, -1:] + 1e-6)) / (far + 0.02)) ** 2  # none at the last: no steps
                broad = (mean(texel_color[have])[where] * broad[..., None]).sum(1) / broad.sum(1, keepdims=True)
                t = np.clip(dist[:, :1] / 0.01, 0, 1)
                fill = fill * (1 - t) + broad * t
                if strands:  # the crown no view sees: locks run down it instead of blotches
                    along = (uvd['param'][t_of[need]] * bary[need][:, :, None]).sum(1)
                    rng = np.random.default_rng(9)
                    grain = ndi.gaussian_filter(rng.standard_normal((48, 1024)), (2.2, 1.6), mode=('nearest', 'wrap'))
                    at = [along[:, 1] * 47, (along[:, 0] * 1023 + 26 * np.sin(along[:, 1] * 14)) % 1023]
                    fill = fill * (1 + strands * ndi.map_coordinates(grain / grain.std(), at, order=1, mode='nearest'))[:, None]
            texel_color[need] = fill
        seen = np.ones_like(seen)
    color[ys[seen], xs[seen]] = texel_color[seen].astype(np.float32)
    weight[ys[seen], xs[seen]] = 1.0
    print('coverage', round(seen.mean(), 3))
    if CFG['bake'].get('fill') == 'space':
        # the gutter repeats the island's edge; a blockier fill bled into it as lines
        near = ndi.distance_transform_edt(weight == 0, return_distances=False, return_indices=True)
        filled = color[near[0], near[1]]
    else:
        filled = push_pull(color, weight)
    out = np.clip(filled * 255, 0, 255).astype(np.uint8)
    Image.fromarray(out).save(D + 'tex_2048.png')
    cov = np.zeros((N, N, 3), np.uint8)
    cov[ys, xs] = [255, 0, 0]
    cov[ys[seen], xs[seen]] = [0, 200, 0]
    Image.fromarray(cov).resize((1024, 1024)).save(D + 'debug/coverage.png')
    Image.fromarray(out).resize((1024, 1024), Image.LANCZOS).save(D + 'tex_1024.png')


if __name__ == '__main__':
    main()
