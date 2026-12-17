"""Orthographic sheet cameras and a numpy triangle rasterizer (z-buffer + triangle ids)."""

import numpy as np

from config import CFG

SHEET_W, SHEET_H = CFG['sheet']['size']

# Each view: (image x from world, depth from world). Scale/offsets are calibrated per view.
VIEWS = {
    # camera at -Y looking +Y: image right = +X
    'front': dict(axis=lambda p: p[:, 0], depth=lambda p: p[:, 1], view_dir=np.array([0.0, -1.0, 0.0])),
    # camera at +Y looking -Y: image right = -X
    'back': dict(axis=lambda p: -p[:, 0], depth=lambda p: -p[:, 1], view_dir=np.array([0.0, 1.0, 0.0])),
    # camera at -X looking +X (his right side): image right = -Y (he faces right)
    'side': dict(axis=lambda p: -p[:, 1], depth=lambda p: p[:, 0], view_dir=np.array([-1.0, 0.0, 0.0])),
    # his left side, mirrored from the right-side panel: same image mapping, camera at +X
    'side_l': dict(axis=lambda p: -p[:, 1], depth=lambda p: -p[:, 0], view_dir=np.array([1.0, 0.0, 0.0])),
}


class Cam:
    def __init__(self, view, scale, cx, sole_row, flip_from=None):
        self.view, self.s, self.cx, self.by = view, scale, cx, sole_row
        self.cfg = VIEWS[view]
        self.flip_from = flip_from  # (x0, x1) of the panel when the image is mirrored

    def project(self, p):
        x = self.cx + self.s * self.cfg['axis'](p)
        y = self.by - self.s * p[:, 2]
        if self.flip_from is not None:
            x0, x1 = self.flip_from
            x = x0 + x1 - x
        return np.stack([x, y], 1), self.cfg['depth'](p)


def rasterize(xy, depth, tris, width, height, x_off=0, y_off=0):
    """Return (zbuf, tri_id) of shape (height, width); pixel centres at integer + 0.5."""
    zbuf = np.full((height, width), np.inf, np.float32)
    tid = np.full((height, width), -1, np.int32)
    P = xy[tris] - np.array([x_off, y_off])
    D = depth[tris]
    for i in range(len(tris)):
        (x0, y0), (x1, y1), (x2, y2) = P[i]
        minx = max(int(np.floor(min(x0, x1, x2))), 0)
        maxx = min(int(np.ceil(max(x0, x1, x2))), width - 1)
        miny = max(int(np.floor(min(y0, y1, y2))), 0)
        maxy = min(int(np.ceil(max(y0, y1, y2))), height - 1)
        if minx > maxx or miny > maxy:
            continue
        den = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2)
        if abs(den) < 1e-12:
            continue
        gx, gy = np.meshgrid(np.arange(minx, maxx + 1) + 0.5, np.arange(miny, maxy + 1) + 0.5)
        w0 = ((y1 - y2) * (gx - x2) + (x2 - x1) * (gy - y2)) / den
        w1 = ((y2 - y0) * (gx - x2) + (x0 - x2) * (gy - y2)) / den
        w2 = 1 - w0 - w1
        inside = (w0 >= -1e-6) & (w1 >= -1e-6) & (w2 >= -1e-6)
        if not inside.any():
            continue
        z = w0 * D[i, 0] + w1 * D[i, 1] + w2 * D[i, 2]
        sub = zbuf[miny : maxy + 1, minx : maxx + 1]
        better = inside & (z < sub)
        sub[better] = z[better]
        tid[miny : maxy + 1, minx : maxx + 1][better] = i
    return zbuf, tid
