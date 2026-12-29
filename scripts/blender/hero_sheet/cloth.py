"""One continuous picture of a woven garment, unrolled round the body, from the sheet's four views.

Blending the views doubles a pattern where they disagree by a few pixels. Here each stretch of cloth comes
from one view, and the joins follow the line where the two views already look alike. What an arm hides is
continued from the same column of cloth, above or below it (`period` keeps a repeating pattern in step).
"""

import numpy as np
from scipy import ndimage as ndi

from calib import cameras
from views import SHEET_H, SHEET_W

# order round the body: u = 0 at the front, 0.25 his left, 0.5 the back, 0.75 his right
ORDER = ('front', 'side_l', 'back', 'side')


def fill_columns(img, ok, period):
    """Complete every column from its own cloth; `period` (rows) repeats a pattern, 0 mirrors it."""
    out, h = img.copy(), len(img)
    for j in range(img.shape[1]):
        good = np.flatnonzero(ok[:, j])
        if not len(good):
            continue
        for i in np.flatnonzero(~ok[:, j]):
            if period:
                cands = np.arange(i % period, h, period)
                cands = cands[ok[cands, j]]
                src = cands[np.abs(cands - i).argmin()] if len(cands) else good[np.abs(good - i).argmin()]
            else:
                edge = good[np.abs(good - i).argmin()]
                src = 2 * edge - i
                src = src if 0 <= src < h and ok[src, j] else edge
            out[i, j] = img[src, j]
    empty = ~ok.any(0)
    if empty.any() and not empty.all():
        idx = ndi.distance_transform_edt(empty, return_distances=False, return_indices=True)[0]
        out = out[:, idx]
    return out


def seam(a, b, lo, hi):
    """The column where view `a` hands over to `b`, row by row: the cheapest top-to-bottom path in [lo, hi)."""
    cost = ndi.uniform_filter1d(np.abs(a[:, lo:hi] - b[:, lo:hi]).sum(2), 9, axis=0) + 0.01
    total = cost.copy()
    for i in range(1, len(cost)):
        total[i] += ndi.minimum_filter1d(total[i - 1], 3)
    path = np.zeros(len(cost), int)
    path[-1] = total[-1].argmin()
    for i in range(len(cost) - 2, -1, -1):
        k = path[i + 1]
        near = np.arange(max(0, k - 1), min(hi - lo, k + 2))
        path[i] = near[total[i, near].argmin()]
    return path + lo


def repeat_band(img, band, period):
    """The side of the cloth, which the arm covers, continued up from a clean band of rows near the hem."""
    h = len(img)
    lo, hi = (int(b * h) for b in band)
    i = np.arange(h)
    if period:
        src = lo + (i - lo) % period
    else:
        n = hi - lo
        k = np.abs((i - lo) % (2 * n))
        src = lo + np.where(k < n, k, 2 * n - 1 - k)
    out = img[src]
    out[lo:hi] = img[lo:hi]
    return out


def unrolled(points, sheet, cloth_masks, bilinear, size=(1024, 2048), window=(0.1, 0.23), period=0, side_band=None):
    """The garment's picture (rows x columns). `points` is its vertex grid, the closing column repeated."""
    h, w = size
    v, u = np.meshgrid(np.linspace(0, points.shape[0] - 1, h), np.linspace(0, points.shape[1] - 1, w), indexing='ij')
    pos = np.stack([ndi.map_coordinates(points[:, :, k], [v, u], order=1) for k in range(3)], 2).reshape(-1, 3)
    cams = cameras()
    views = {}
    for name in ORDER:
        xy, _ = cams[name].project(pos)
        mi = np.clip(xy.astype(int), 0, [SHEET_W - 1, SHEET_H - 1])
        ok = cloth_masks['side' if name == 'side_l' else name][mi[:, 1], mi[:, 0]].reshape(h, w)
        views[name] = fill_columns(bilinear(sheet, xy[:, 0], xy[:, 1]).reshape(h, w, 3), ok, int(period * h))
        if side_band and name.startswith('side'):
            views[name] = repeat_band(views[name], side_band, int(period * h))
    out = np.zeros((h, w, 3))
    cols = np.arange(w)
    cuts = []
    for k, name in enumerate(ORDER):
        nxt = ORDER[(k + 1) % 4]
        near = (k * 0.25 + window[0], k * 0.25 + window[1]) if k % 2 == 0 else (
            (k + 1) * 0.25 - window[1], (k + 1) * 0.25 - window[0])
        cuts.append(seam(views[name], views[nxt], int(near[0] * w), int(near[1] * w)))
    for k, name in enumerate(ORDER):
        lo = cuts[k - 1] if k else np.full(h, -1)
        sel = (cols[None] >= lo[:, None]) & (cols[None] < cuts[k][:, None])
        if k == 0:
            sel |= cols[None] >= cuts[3][:, None]
        out[sel] = views[name][sel]
    # two pixels of blend hide the cut
    soft = ndi.gaussian_filter(out, (0, 1.5, 0), mode='wrap')
    cut = np.zeros((h, w), bool)
    for c in cuts:
        cut[np.arange(h), np.clip(c, 0, w - 1)] = True
    near = ndi.gaussian_filter(ndi.binary_dilation(cut, iterations=2).astype(float), 1.5)[..., None]
    return out * (1 - near) + soft * near


def weave(sheet, crop, strength):
    """The close-up's thread, without its colour: a tile of brightness ratios round 1."""
    x0, y0, x1, y1 = crop
    grey = sheet[y0:y1, x0:x1].mean(2)
    ratio = grey / np.maximum(ndi.gaussian_filter(grey, 7), 0.02)
    tile = np.concatenate([ratio, ratio[::-1]], 0)
    tile = np.concatenate([tile, tile[:, ::-1]], 1)
    return 1 + (np.clip(tile, 0.6, 1.5) - 1) * strength
