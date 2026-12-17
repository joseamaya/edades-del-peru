"""Silhouette check: overlay the posed model on the sheet masks and print the IoU per view.

Usage: python3 check.py [stage]   (stage_a, stage_b or stage_c; default stage_c)
Writes $HERO_WORK/debug/<stage>_overlay.png: yellow = both, red = model only, green = sheet only.
"""

import os
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from calib import cameras  # noqa: E402
from config import SHEET, WORK as D  # noqa: E402
from views import SHEET_H, SHEET_W, rasterize  # noqa: E402


def silhouettes(stage):
    data = np.load(D + stage + '.npz')
    masks = np.load(D + 'masks.npz')
    sheet = np.asarray(Image.open(SHEET).convert('RGB')).astype(np.float32)
    out = sheet * 0.35
    parts = [('co', 'tris')] + ([('hco', 'htris')] if stage != 'stage_c' else [])
    iou = {}
    for name, cam in cameras().items():
        if name == 'side_l':
            continue
        model = np.zeros((SHEET_H, SHEET_W), bool)
        for ck, tk in parts:
            xy, depth = cam.project(data[ck])
            zb, _ = rasterize(xy, depth, data[tk], SHEET_W, SHEET_H)
            model |= np.isfinite(zb)
        ref = masks[name]
        x0, x1 = cam.panel
        region = np.zeros_like(model)
        region[:, x0:x1] = True
        model &= region
        both, only_m, only_r = model & ref, model & ~ref, ref & ~model
        out[both] = out[both] * 0.4 + np.array([255, 230, 0]) * 0.6
        out[only_m] = out[only_m] * 0.3 + np.array([255, 40, 40]) * 0.7
        out[only_r] = out[only_r] * 0.3 + np.array([40, 255, 80]) * 0.7
        iou[name] = both.sum() / max(1, (model | ref).sum())
    Image.fromarray(out.clip(0, 255).astype(np.uint8)).save(f'{D}debug/{stage}_overlay.png')
    print('IOU', stage, {k: round(float(v), 3) for k, v in iou.items()})


if __name__ == '__main__':
    silhouettes(sys.argv[1] if len(sys.argv) > 1 else 'stage_c')
