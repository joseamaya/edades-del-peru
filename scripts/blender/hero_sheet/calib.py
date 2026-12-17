"""Sheet camera calibration: one orthographic camera per panel, fitted to the figure's height and centre."""

from config import CFG
from views import Cam

_C = CFG['calibration']
# the model height the camera scale maps to: hair top and sole of the posed stage-A body
MODEL_TOP, MODEL_SOLE = _C['model_top'], _C['model_sole']
PANELS = {k: tuple(v) for k, v in CFG['sheet']['panels'].items() if k != 'close'}
# (top row, sole row, image column of the model's axis), from `measure.py` and checked by eye
FIT = {k: tuple(_C[k]) for k in ('front', 'side', 'back')}


def cameras():
    cams = {}
    for name, (top, sole, cx) in FIT.items():
        scale = (sole - top) / (MODEL_TOP - MODEL_SOLE)
        cam = Cam(name, scale, cx, sole + MODEL_SOLE * scale)
        cam.panel = PANELS[name]
        cams[name] = cam
    side = cams['side']
    cam = Cam('side_l', side.s, side.cx, side.by)
    cam.panel = PANELS['side']
    cams['side_l'] = cam
    return cams
