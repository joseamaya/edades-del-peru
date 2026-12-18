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

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from calib import cameras  # noqa: E402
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
    print('texels', len(xs))

    sheet = np.asarray(Image.open(SHEET).convert('RGB')).astype(np.float32) / 255
    masks = np.load(D + 'masks.npz')
    cams = cameras()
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
        col = bilinear(sheet, txy[:, 0], txy[:, 1])
        acc += col * w[:, None]
        wsum += w
        best[name] = w
        print(name, 'visible', int(visible.sum()), 'weighted', int((w > 0).sum()))
        if name == 'front':
            close_xy = CLOSE_TO + CLOSE_K * (txy - CLOSE_FROM)
            ci = np.clip(close_xy.astype(int), 0, [SHEET_W - 1, SHEET_H - 1])
            cmask = ndi.binary_erosion(masks['close'], iterations=3)[ci[:, 1], ci[:, 0]]
            x0, y0, x1, y1 = CLOSE_CROP
            in_crop = (close_xy[:, 0] > x0) & (close_xy[:, 0] < x1) & (close_xy[:, 1] > y0) & (close_xy[:, 1] < y1)
            wc = np.clip((facing - 0.2) / 0.8, 0, 1) ** 1.5 * np.clip((head_w - 0.4) / 0.4, 0, 1)
            wc = wc * visible * cmask * in_crop * CLOSE_GAIN
            acc += bilinear(sheet, close_xy[:, 0], close_xy[:, 1]) * wc[:, None]
            wsum += wc
            print('close', 'weighted', int((wc > 0).sum()))

    color = np.zeros((N, N, 3), np.float32)
    weight = np.zeros((N, N), np.float32)
    seen = wsum > 1e-6
    texel_color = acc / np.maximum(wsum, 1e-9)[:, None]
    # The hands are the base's thin open hands, narrower than the sheet's drawn hands: the views project the
    # sleeve, the garment or the background onto their backs. They take one skin tone instead, the median of
    # what the views gave the hands (mostly skin), so a stray patch cannot smear across the fingers.
    hand_cols = [i for i, n in enumerate(names) if n.startswith(('hand', 'thumb', 'index', 'middle', 'ring', 'pinky'))]
    hand_share = (W[:, hand_cols].sum(1)[vi] * bary).sum(1)
    on_hand = (hand_share > 0.5) & ~open_mask
    if (on_hand & seen).sum() > 50:
        skin = np.median(texel_color[on_hand & seen], axis=0)
        texel_color[on_hand] = skin
        seen = seen | on_hand
        print('hand skin', np.round(skin, 3), int(on_hand.sum()))
    color[ys[seen], xs[seen]] = texel_color[seen].astype(np.float32)
    weight[ys[seen], xs[seen]] = 1.0
    print('coverage', round(seen.mean(), 3))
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
