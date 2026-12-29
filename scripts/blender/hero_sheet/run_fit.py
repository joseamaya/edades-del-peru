import os
import sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fit import apply_fit
from config import CFG, SHEET, WORK as D  # noqa: E402
a = np.load(D + 'stage_a.npz')
masks = np.load(D + 'masks.npz')
arm_mask = None
if CFG['fit'].get('arm_side_by_skin'):  # in profile the arm lies on the cloth: only its colour tells it apart
    from bake import material_masks  # noqa: E402
    sheet = np.asarray(Image.open(SHEET).convert('RGB')).astype(np.float32) / 255
    arm_mask = material_masks(sheet, {'side': masks['side']})['side']['skin']
co2, rep = apply_fit(a['co'], a['tris'], a['w'], a['bone_names'], masks, arm_mask)
print('FIT rows', rep)
print('max disp', np.abs(co2 - a['co']).max(0))
out = dict(a)
out['co'] = co2
np.savez_compressed(D + 'stage_b.npz', **out)
