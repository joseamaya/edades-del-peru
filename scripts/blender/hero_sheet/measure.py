"""Suggest the sheet calibration from the panel masks (run after segment.py).

For each full-body panel: the figure's top and sole rows, and the column of the body's vertical axis,
taken as the centre of the figure between the hips and the knees, where coats, hair and arms cut in
least. Prints a `calibration` block to paste into the hero config, plus the current values to compare.
"""

import json
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import CFG, WORK as D  # noqa: E402

AXIS_BAND = (0.55, 0.75)  # share of the height from the top: thighs to knees


def axis_column(mask, top, sole):
    a, b = (int(top + (sole - top) * f) for f in AXIS_BAND)
    centres = []
    for r in range(a, b):
        cols = np.flatnonzero(mask[r])
        if len(cols):
            centres.append((cols[0] + cols[-1] + 1) / 2)
    return float(np.median(centres))


def main():
    masks = np.load(D + 'masks.npz')
    old = CFG.get('calibration', {})
    out = {'model_top': old.get('model_top', 1.893), 'model_sole': old.get('model_sole', -0.008)}
    for view in ('front', 'side', 'back'):
        m = masks[view]
        rows = np.flatnonzero(m.any(1))
        top, sole = int(rows[0]), int(rows[-1])
        out[view] = [top, sole, round(axis_column(m, top, sole) * 2) / 2]
        print(f'{view:5s} measured {out[view]}  config {old.get(view)}')
    print(json.dumps({'calibration': out}))


if __name__ == '__main__':
    main()
