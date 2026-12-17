import os
import sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fit import apply_fit
from config import WORK as D  # noqa: E402
a = np.load(D + 'stage_a.npz')
masks = np.load(D + 'masks.npz')
co2, rep = apply_fit(a['co'], a['tris'], a['w'], a['bone_names'], masks)
print('FIT rows', rep)
print('max disp', np.abs(co2 - a['co']).max(0))
out = dict(a)
out['co'] = co2
np.savez_compressed(D + 'stage_b.npz', **out)
