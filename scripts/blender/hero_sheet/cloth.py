"""One continuous picture of a woven garment, unrolled round the body, from the sheet's four views.

Blending the views doubles a pattern where they disagree by a few pixels. Here each stretch of cloth comes
from one view, and the joins follow the line where the two views already look alike. What an arm hides is
continued from the same column of cloth, above or below it (`period` keeps a repeating pattern in step).
"""

import numpy as np
from scipy import ndimage as ndi
from scipy.spatial import cKDTree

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


def triangle(t):
    """A zigzag of period 1: 1 at whole numbers (a peak), -1 halfway."""
    return 4 * np.abs((t % 1) - 0.5) - 1


def edge_distance(points, spread=0.004):
    """Distance of every grid point to the garment's armhole edges, where the two columns of a cut part."""
    rows, cols = points.shape[:2]
    gap = np.linalg.norm(points[:, 1:] - points[:, :-1], axis=2)
    edge = []
    for j in (cols // 4, 3 * cols // 4):
        near = range(j - 3, j + 3)
        cut = max(near, key=lambda k: gap[:, k].max())
        opened = gap[:, cut] > np.median(gap[:, cut - 3 : cut + 4]) + spread
        edge += [points[opened, cut], points[opened, cut + 1]]
    edge = np.concatenate(edge)
    if not len(edge):
        return np.full((rows, cols), 1.0)
    return cKDTree(edge).query(points.reshape(-1, 3))[0].reshape(rows, cols)


def strip(sheet, spec):
    """Half a motif of a woven border, straightened: `line` is its lower edge on the sheet, two points, and `height`
    its width in pixels (`scale`: how much larger the close-up is, when it is read there). Laid out with its mirror image it repeats without a join.
    With `upper`, `line` and `upper` are the two edges as polylines, for a band the sheet draws curved; `mirror: false`
    keeps a cord's twist, and its two ends fade into each other."""
    if 'upper' in spec:
        k = 4
        low, high = np.array(spec['line'], float), np.array(spec['upper'], float)
        x = np.linspace(low[0, 0], low[-1, 0], 400)
        y = np.interp(x, *low.T)
        run = np.concatenate([[0], np.cumsum(np.hypot(np.diff(x), np.diff(y)))])
        x = np.interp(np.linspace(0, run[-1], round(run[-1] * k)), run, x)
        y0, y1 = np.interp(x, *low.T), np.interp(x, *high.T)
        down = np.linspace(0, 1, round(float((y0 - y1).mean()) * k))[:, None]
        at = [y1 + (y0 - y1) * down - 0.5, np.broadcast_to(x, (len(down), len(x))) - 0.5]
        tile = np.stack([ndi.map_coordinates(sheet[..., c], at, order=1) for c in range(3)], 2)
        if spec.get('mirror', True):
            return np.concatenate([tile, tile[:, ::-1]], 1), 2 * float(run[-1]) / spec.get('scale', 1)
        join = round(tile.shape[1] * 0.08)
        t = np.linspace(0, 1, join)[None, :, None]
        tile[:, :join] = tile[:, -join:] * (1 - t) + tile[:, :join] * t
        tile = tile[:, :-join]
        return tile, tile.shape[1] / k / spec.get('scale', 1)
    (x0, y0), (x1, y1) = spec['line']
    length, height, k = float(np.hypot(x1 - x0, y1 - y0)), spec['height'], 4
    along, up = np.meshgrid(np.linspace(0, 1, round(length * k)), np.linspace(height, 0, round(height * k)))
    ux, uy = (y1 - y0) / length, -(x1 - x0) / length
    x, y = x0 + (x1 - x0) * along + ux * up, y0 + (y1 - y0) * along + uy * up
    half = np.stack([ndi.map_coordinates(sheet[..., c], [y - 0.5, x - 0.5], order=3) for c in range(3)], 2)
    half = np.clip(ndi.gaussian_filter(half, (1.2, 1.2, 0)), 0, 1)
    return np.concatenate([half, half[:, ::-1]], 1), 2 * length / spec.get('scale', 1)


MOTIFS = (  # a tocapu's inside on a 6 x 6 loom: a, b and c are its three colours
    ('aaaaaa', 'abbbba', 'abccba', 'abccba', 'abbbba', 'aaaaaa'),  # a square within a square
    ('aaabbb', 'aaabbb', 'aaabbb', 'cccaaa', 'cccaaa', 'cccaaa'),  # four quarters
    ('bbaaaa', 'bbbbaa', 'ccbbbb', 'ccccbb', 'aacccc', 'aaaacc'),  # a stepped diagonal
    ('aabbaa', 'aabbaa', 'bbccbb', 'bbccbb', 'aabbaa', 'aabbaa'),  # a cross
    ('bbbbbb', 'baaaab', 'babbab', 'baabab', 'bbbbab', 'aaaaab'),  # a key
    ('accbba', 'caabbc', 'baacca', 'baacca', 'caabbc', 'accbba'),  # an eight-pointed figure
)


def tocapus(colors, spec, k=8):
    """A band of framed squares, each with a geometric motif, drawn here and not read off the sheet. `cell` is a square's
    side in sheet pixels; `colors` names the frame first and then the dyes; `lines` sets that many bands one under another.
    Returns the picture and its length."""
    frame, *dyes = [colors[name] for name in spec['colors']]
    count, n = 10, 8  # squares before it repeats; loom threads per square, one of frame on each side
    tile = np.empty((n + 2, count * n, 3))
    tile[:] = frame
    tile[[0, -1]] = dyes[0]
    for i in range(count):
        inks = [dyes[(i * 5 + j * (1 + i % 2)) % len(dyes)] for j in range(3)]
        if len({tuple(ink) for ink in inks}) < 3:
            inks = [dyes[(i + j) % len(dyes)] for j in range(3)]
        motif = np.array([['abc'.index(ch) for ch in line] for line in MOTIFS[(i * 5) % len(MOTIFS) if i < 6 else (i * 5 + 1) % len(MOTIFS)]])
        tile[2:8, i * n + 1 : i * n + 7] = np.array(inks)[motif]
    if 'lines' in spec:  # each band starts at another square; they share the line between them
        bands = [np.roll(tile, i * 3 * n, axis=1)[min(i, 1) :] for i in range(spec['lines'])]
        tile = np.concatenate(bands)
    return np.repeat(np.repeat(tile, k, 0), k, 1), count * spec['cell']


def woven(points, sheet, spec, size=(1024, 2048), seed=5):
    """The garment's picture woven afresh round the body, for a pattern an arm hides at the sides.

    The motif's rows, widths and colours are the sheet's; it closes round the body with a whole number of repeats.
    `spec`: `kind` (check, zigzag, stripes or plain), `width` (one cell in sheet pixels, at `at_row`), `colors` (name ->
    [x0, y0, x1, y1], a clean patch of the sheet), and
    - check: `rows` (the boundaries), `pair` (colours), `first` (which of the pair sits just right of the front's
      middle below rows[0]), `centred` (a cell, not a boundary, in the middle);
    - zigzag: `bands` [[top, bottom, colour], ...], `ground`, `rise` (half the zigzag's height); a peak at the middle;
    - stripes: `pair`, `centred`;
    - plain: `ground`.
    `border`: see `strip`; it follows the hem, or fills the whole piece with `fit`. `steps` cuts a zigzag into stairs.
    `inlay`: a `strip` (or, with `tocapus`, a band drawn by that function) woven across the cloth between two `rows` of the sheet (a tocapu band).
    `fringe`: threads in `bands` [[share of the length, colour], ...], for a tassel; `threads` counts its cords and `grain`
    roughens the bands' edges.
    `lower`: {"row", "color"}: the cloth is of another colour below that row of the sheet.
    `yoke`: {"color", "front", "back"}: a V over the chest and the back; each is [half width, its row, the tip's row].
    `fade`: {colour: share}, a dye duller than the sheet's.
    `trim`: [[neck | hem | arm, width in pixels, colour], ...].
    """
    cam = cameras()['front']
    h, w = size
    rng = np.random.default_rng(seed)
    colors = {k: np.median(sheet[y0:y1, x0:x1].reshape(-1, 3), axis=0) for k, (x0, y0, x1, y1) in spec['colors'].items()}
    for name, share in spec.get('fade', {}).items():  # a dye worn by the sun: towards its own grey
        colors[name] = colors[name] * (1 - share) + colors[name].mean() * np.array([1.12, 0.98, 0.9]) * share
    # where the cloth is, in sheet pixels: height below the chest, length of cloth over the shoulders
    height = cam.by - points[..., 2] * cam.s
    down = np.linalg.norm(np.diff(points, axis=0), axis=2) * cam.s
    chest = spec.get('chest_row', 250)
    rows = height.copy()
    for j in range(points.shape[1]):
        i0 = int(np.argmax(height[:, j] >= chest))
        rows[:i0, j] = height[i0, j] - np.cumsum(down[:i0, j][::-1])[::-1]
    # length round the body, each half on its own so that the back's middle stays in the middle
    step = np.linalg.norm(np.diff(points, axis=1), axis=2)
    arc = np.concatenate([np.zeros((len(points), 1)), np.cumsum(step, axis=1)], 1)
    mid = points.shape[1] // 2
    girth = arc[:, -1:] * cam.s
    turn = np.where(np.arange(points.shape[1]) <= mid, arc / arc[:, mid : mid + 1],
                    1 + (arc - arc[:, mid : mid + 1]) / (arc[:, -1:] - arc[:, mid : mid + 1])) / 2
    # one count for the whole garment; the cells widen with the cloth, as on the sheet
    at = int(np.argmin(np.abs(height[:, 0] - spec.get('at_row', chest))))
    pairs = 1 if spec['kind'] == 'zigzag' else 2
    count = pairs * max(1, round(float(girth[at, 0]) / spec.get('width', 40) / pairs))
    print('WOVEN', spec['kind'], 'girth', round(float(girth[at, 0])), 'cells', count)
    # over the shoulders the columns run straight on, as the loom left them, instead of closing in on the neck
    turn = turn * count
    line = int(np.argmin(np.abs(height[:, 0] - chest)))
    x = points[..., 0] * cam.s
    for j in range(points.shape[1]):
        front, right = j <= mid // 2 or j >= mid + mid // 2, j <= mid
        half = slice(0, mid // 2 + 1) if front else slice(mid // 2 + 1, mid + 1)
        px, cells = np.abs(x[line, half]), turn[line, half]
        away = cells if front else count / 2 - cells  # cells from the middle of this side
        order = np.argsort(px)
        i0 = int(np.argmax(height[:, j] >= chest))
        here = np.abs(x[:i0, j])
        n = np.interp(here, px[order], away[order]) + np.maximum(here - px.max(), 0) / spec.get('width', 40)
        n = n if front else count / 2 - n
        n = n if right else count - n
        blend = np.clip((chest - height[:i0, j]) / 25, 0, 1)
        turn[:i0, j] += (n - turn[:i0, j]) * blend
    v, u = np.meshgrid(np.linspace(0, points.shape[0] - 1, h), np.linspace(0, points.shape[1] - 1, w), indexing='ij')

    def fine(field):
        return ndi.map_coordinates(field, [v, u], order=1)

    def noise(scale):
        n = ndi.gaussian_filter(rng.standard_normal((h, w)), scale, mode=('nearest', 'wrap'))
        return n / n.std()

    row = fine(rows) + noise(3) * 0.3
    cell = fine(turn) + noise(3) * 0.007
    tone = np.ones((h, w))
    run_down = np.cumsum(np.concatenate([np.zeros((1, down.shape[1])), down]), 0)
    if spec['kind'] == 'fringe':
        length = fine(run_down / run_down[-1:]) + noise(2) * spec.get('grain', 0.012)
        out = np.zeros((h, w, 3))
        for start, name in spec['bands']:
            out[length >= start] = colors[name]
        thread = ndi.gaussian_filter(rng.standard_normal((h, w)), (60, 5), mode=('nearest', 'wrap'))
        tone = 1 + 0.13 * thread / thread.std()
        if 'threads' in spec:  # dark gaps between that many cords round the piece
            tone *= 0.5 + 0.5 * np.abs(np.sin(np.pi * spec['threads'] * u / (points.shape[1] - 1))) ** 0.6
    elif spec['kind'] == 'plain':
        out = np.broadcast_to(colors[spec['ground']], (h, w, 3)).copy()
    elif spec['kind'] == 'zigzag':
        wave = triangle(cell)
        if 'steps' in spec:
            wave = np.round(wave * spec['steps']) / spec['steps']
        y = row + wave * spec['rise']
        out = np.broadcast_to(colors[spec['ground']], (h, w, 3)).copy()
        for top, bottom, name in spec['bands']:
            out[(y >= top) & (y < bottom)] = colors[name]
    else:
        col = np.floor(cell + (0.5 if spec.get('centred') else 0)).astype(int) % count
        line = np.searchsorted(spec['rows'], row) if spec['kind'] == 'check' else np.ones((h, w), int)
        odd = (col + line + 1 + spec.get('first', 0)) % 2
        out = np.where(odd[..., None] == 0, colors[spec['pair'][0]], colors[spec['pair'][1]])
        if spec['kind'] == 'check':
            tone = 1 + rng.uniform(-0.05, 0.05, (64, count))[line % 64, col]
    run = run_down
    out = ndi.gaussian_filter(out, (0.8, 0.8, 0), mode=('nearest', 'wrap', 'nearest'))
    if 'lower' in spec:
        out[fine(rows) > spec['lower']['row']] = colors[spec['lower']['color']]
    if 'inlay' in spec:
        own = spec['inlay'].get('tocapus')
        tile, length = tocapus(colors, own) if own else strip(sheet, spec['inlay'])
        (top, bottom), line = spec['inlay']['rows'], int(np.argmin(np.abs(height[:, 0] - np.mean(spec['inlay']['rows']))))
        repeats = max(1, round(float(girth[line, 0]) / length))
        print('INLAY', repeats, 'motifs')
        across = (fine(rows) - top) / (bottom - top)
        around = (fine(turn) / count * repeats) % 1
        ty, tx = np.clip(across, 0, 1) * (tile.shape[0] - 1), around * tile.shape[1]
        picture = np.stack([ndi.map_coordinates(tile[..., c], [ty, tx], order=1, mode='grid-wrap') for c in range(3)], 2)
        out = np.where(((across > 0) & (across < 1))[..., None], picture, out)
    if 'yoke' in spec:
        across, level = np.abs(fine(points[..., 0] * cam.s)), fine(height) + noise(3) * 0.3
        behind = (u > (points.shape[1] - 1) / 4) & (u < (points.shape[1] - 1) * 3 / 4)
        for side_, here in (('front', ~behind), ('back', behind)):
            half, top, tip = spec['yoke'][side_]
            out[here & (level < tip - (tip - top) * across / half) & (across < half)] = colors[spec['yoke']['color']]
    if 'border' in spec:
        tile, length = strip(sheet, spec['border'])
        repeats = max(1, round(float(girth[-1, 0]) / length))
        print('BORDER', repeats, 'motifs')
        at_hem = np.linspace(0, points.shape[1] - 1, w * 2)
        hem = np.stack([np.interp(at_hem, np.arange(points.shape[1]), points[-1, :, k]) for k in range(3)], 1)
        hem = ndi.gaussian_filter1d(hem, w / 45, axis=0, mode='wrap')  # its small waves would tear the motif
        hem_turn = np.interp(at_hem, np.arange(points.shape[1]), turn[-1]) / count
        if spec['border'].get('fit'):
            across = fine(run[-1:] - run) / fine(np.broadcast_to(run[-1:], run.shape))
            around = np.interp(u, at_hem, hem_turn)
        else:  # square to the hem, wherever the cloth's own columns lead
            place = np.stack([fine(points[..., k]) for k in range(3)], 2).reshape(-1, 3)
            away, near = cKDTree(hem).query(place, workers=-1)
            across = away.reshape(h, w) * cam.s / spec['border']['height']
            if 'narrow' in spec['border']:  # [[degrees from the front, share of the height], ...]
                turned = np.minimum(u, points.shape[1] - 1 - u) / (points.shape[1] - 1) * 360
                across /= np.interp(turned, *np.array(spec['border']['narrow'], float).T)
            around = hem_turn[near].reshape(h, w)
        around = (around * repeats) % 1
        ty, tx = (1 - np.clip(across, 0, 1)) * (tile.shape[0] - 1), around * tile.shape[1]
        picture = np.stack([ndi.map_coordinates(tile[..., c], [ty, tx], order=1, mode='grid-wrap') for c in range(3)], 2)
        out = np.where((across < 1)[..., None] | bool(spec['border'].get('fit')), picture, out)
    for edge, width, name in spec.get('trim', []):
        if edge == 'arm':
            near = fine(edge_distance(points)) * cam.s
        else:
            near = fine(run if edge == 'neck' else run[-1:] - run)
        out[near < width] = colors[name]
    out = ndi.gaussian_filter(out, (0.6, 0.6, 0), mode=('nearest', 'wrap', 'nearest'))
    return out * (tone * (1 + 0.035 * noise(28) + 0.02 * noise(5)))[..., None]
