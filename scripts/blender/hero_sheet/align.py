"""Suggest each panel's axis column by sliding the stage-A model sideways until it best overlaps the sheet.

The top and sole rows from measure.py are reliable; the axis column is not (coats, hair and arms make the
figure lopsided, most of all in profile). Run after stage_a.py; prints the best column per view and the
IoU there, to compare with the config's `calibration`.
"""

import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from calib import cameras  # noqa: E402
from config import WORK as D  # noqa: E402
from views import SHEET_H, SHEET_W, rasterize  # noqa: E402

SEARCH = 40  # pixels either side of the configured column


def main():
    data = np.load(D + 'stage_a.npz')
    masks = np.load(D + 'masks.npz')
    for name, cam in cameras().items():
        if name == 'side_l':
            continue
        model = np.zeros((SHEET_H, SHEET_W), bool)
        for ck, tk in (('co', 'tris'), ('hco', 'htris')):
            xy, depth = cam.project(data[ck])
            zb, _ = rasterize(xy, depth, data[tk], SHEET_W, SHEET_H)
            model |= np.isfinite(zb)
        ref = masks[name]
        x0, x1 = cam.panel
        best = None
        for dx in range(-SEARCH, SEARCH + 1):
            shifted = np.roll(model, dx, axis=1)
            both = (shifted & ref)[:, x0:x1].sum()
            union = (shifted | ref)[:, x0:x1].sum()
            iou = both / max(union, 1)
            if best is None or iou > best[1]:
                best = (dx, iou)
        print(f'{name:5s} column {cam.cx:.1f} -> {cam.cx + best[0]:.1f} (IoU {best[1]:.3f})')


if __name__ == '__main__':
    main()
