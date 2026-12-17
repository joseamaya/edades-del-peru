"""Sheet camera calibration: one orthographic camera per panel, fitted to the figure's height and centre."""

from views import Cam

MODEL_TOP, MODEL_SOLE = 1.893, -0.008
PANELS = {'front': (15, 450), 'side': (450, 730), 'back': (730, 1118)}
# (top row, sole row, image column of the model's axis)
FIT = {
    'front': (19, 983, 229.0),
    'side': (24, 982, 600.0),
    'back': (34, 977, 938.0),
}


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
