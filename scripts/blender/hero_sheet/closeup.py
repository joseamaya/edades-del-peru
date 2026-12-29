"""Garment builders for heroes seen in close-up: a one-piece sleeveless tunic, a head of loose hair and a woven band.

Each one is a regular grid (rows down the piece, columns round it) in the posed sheet space. The grid gives the
piece an unwrap of its own (`uv.py`) and, for cloth, a continuous texture round the body (`cloth.py`).
Measures are sheet pixels, read off the sheet with a pixel grid.
"""

import numpy as np
from scipy.spatial import cKDTree

from calib import cameras

TAU = 2 * np.pi


def table(points, rows):
    """Interpolate a [[row, a, b, ...], ...] table at `rows`: one array per value column."""
    points = np.array(points, float)
    return [np.interp(rows, points[:, 0], points[:, k]) for k in range(1, points.shape[1])]


def smoothstep(t):
    t = np.clip(t, 0.0, 1.0)
    return t * t * (3 - 2 * t)


def ring_faces(rows, cols, closed, drop=()):
    """Quads of a grid; `drop` lists columns whose faces are left out (a cut down the piece)."""
    span = [j for j in range(cols if closed else cols - 1) if j not in drop]
    return np.array(
        [
            (i * cols + j, i * cols + (j + 1) % cols, (i + 1) * cols + (j + 1) % cols, (i + 1) * cols + j)
            for i in range(rows - 1)
            for j in span
        ],
        np.int32,
    )


def grid_params(rows, cols, closed, drop=()):
    """(u, v) of every face corner, in `ring_faces` order; u reaches 1 on the closing column."""
    span = cols if closed else cols - 1
    out = []
    for i in range(rows - 1):
        for j in range(span):
            if j in drop:
                continue
            u0, u1, v0, v1 = j / span, (j + 1) / span, i / (rows - 1), (i + 1) / (rows - 1)
            out.append(((u0, v0), (u1, v0), (u1, v1), (u0, v1)))
    return np.array(out, np.float32)


def vertex_normals(co, tris):
    fn = np.cross(co[tris[:, 1]] - co[tris[:, 0]], co[tris[:, 2]] - co[tris[:, 0]])
    vn = np.zeros_like(co)
    for k in range(3):
        np.add.at(vn, tris[:, k], fn)
    return vn / np.maximum(np.linalg.norm(vn, axis=1, keepdims=True), 1e-12)


def push_out(verts, body, normals, clearance, limit=0.05, passes=3):
    """Move each vertex out along the nearest body normals until it clears the skin."""
    tree = cKDTree(body)
    for _ in range(passes):
        _, near = tree.query(verts, k=4)
        gap = ((verts[:, None] - body[near]) * normals[near]).sum(2)
        worst = gap.min(1)
        n = normals[near[np.arange(len(verts)), gap.argmin(1)]]
        verts = verts + n * np.clip(clearance - worst, 0, limit)[:, None]
    return verts


def settle(grid, body, normals, clearance, cuts, rounds=6):
    """Lay a closed grid over the body: push it clear of the skin and even it out in turns, so no fold is torn
    by one stray body vertex. The first row keeps its place; columns on either side of a cut ignore each other."""
    cols = grid.shape[1]
    after, before = np.roll(np.arange(cols), -1), np.roll(np.arange(cols), 1)
    for j in cuts:
        after[j], before[j + 1] = j, j + 1
    for _ in range(rounds):
        pushed = push_out(grid.reshape(-1, 3), body, normals, clearance, limit=0.03, passes=1).reshape(grid.shape)
        move = pushed - grid
        for _ in range(3):  # spread each push over its neighbours
            move = (move * 2 + move[:, after] + move[:, before]
                    + np.concatenate([move[:1], move[:-1]]) + np.concatenate([move[1:], move[-1:]])) / 6
        grid = grid + move * 1.25
        mean = (grid[:, after] + grid[:, before])[1:-1] + grid[:-2] + grid[2:]
        grid[1:-1] += (mean / 4 - grid[1:-1]) * 0.35
    return grid


def tunic(ctx, neck, front, side, hem_row, neck_rows, armhole, chest_dip=34, quarter=19, step=9, clearance=0.011,
          thigh_share=0.5, waist_rows=(400, 470), squareness=0.72, hem_wave=0.004):
    """A sleeveless uncu in one piece from the neck to the hem, with a cut at each side the arm comes out of.

    `front` is [[row, left, right], ...] and `side` [[row, back, front], ...]: the cloth's edges in those panels,
    also where an arm hides them. `neck` is the neckline's half width and `neck_rows` its rows at the sides, the
    front and the back. `armhole` is [bottom row, half opening in degrees]; it starts at the shoulder's edge.
    """
    co, normals, core, W, bi = ctx['co'], ctx['normals'], ctx['core'], ctx['w'], ctx['bi']
    fc, sc = cameras()['front'], cameras()['side']
    top = front[0][0]
    # finer rows down the armhole, whose edge shows
    rows = np.concatenate([np.arange(top, armhole[0], step / 2), np.arange(armhole[0], hem_row - step / 2, step), [hem_row]])

    def around(opening):
        """Angles round the body; both columns of a cut meet at the side unless the armhole parts them."""
        q = np.linspace(0, 1, quarter)
        a = np.pi / 2 - opening
        return np.concatenate([q * a, np.pi - (1 - q) * a, np.pi + q[1:] * a, TAU - (1 - q[:-1]) * a])

    cuts = (quarter - 1, 3 * quarter - 2)
    depth_t = np.clip((rows - top) / (armhole[0] - top), 0, 1)
    openings = np.radians(armhole[1]) * np.sin(np.pi * depth_t) ** 0.85
    openings[np.sin(np.pi * depth_t) < 1e-6] = 0
    phi = around(0.0)
    segments = len(phi)
    s, c = np.sin(phi), -np.cos(phi)
    side_row, front_row, back_row = neck_rows
    across = np.abs(s) ** 1.5
    neck_line = side_row * across + np.where(c < 0, front_row, back_row) * (1 - across)
    # the neckline sits on the body: its depth is the neck's own at that height
    ring = []
    base = co[core]
    for k in range(segments):
        z = (fc.by - neck_line[k]) / fc.s
        near = base[(np.abs(base[:, 2] - z) < 0.02) & (np.abs(base[:, 0] - neck / fc.s * s[k]) < 0.03)]
        if not len(near):
            near = base[np.abs(base[:, 2] - z) < 0.03]
        y = near[:, 1].min() if c[k] < 0 else near[:, 1].max()
        ring.append((neck / fc.s * s[k], y * abs(c[k]) + near[:, 1].mean() * (1 - abs(c[k])), z))
    neck_ring = np.array(ring)
    for _ in range(12):  # an even neckline, whatever body vertices were near it
        neck_ring[:, 1] = (neck_ring[:, 1] * 2 + np.roll(neck_ring[:, 1], 1) + np.roll(neck_ring[:, 1], -1)) / 4
    neck_ring[:, 1] += np.where(c < 0, -1, 1) * np.abs(c) * clearance * 0.7
    grid = []
    for i, row in enumerate(rows):
        ang = around(openings[i])
        s, c = np.sin(ang), -np.cos(ang)
        across = np.abs(s) ** 1.5
        r = row + chest_dip * (1 - across) * (1 - smoothstep((row - top) / 150))  # front and back start lower
        left, right = table(front, r)
        back, face = table(side, r)
        x0, x1 = (left - fc.cx) / fc.s, (right - fc.cx) / fc.s
        y0, y1 = -(face - sc.cx) / sc.s, -(back - sc.cx) / sc.s
        fall = smoothstep((row - waist_rows[0]) / (hem_row - waist_rows[0])) * hem_wave
        wave = fall * (np.sin(ang * 5 + 0.6) + 0.6 * np.sin(ang * 9 + 2.1))  # a little fall towards the hem
        x = (x0 + x1) / 2 + ((x1 - x0) / 2 + wave) * np.sign(s) * np.abs(s) ** squareness
        y = (y0 + y1) / 2 + ((y1 - y0) / 2 + wave) * np.sign(c) * np.abs(c) ** squareness
        grid.append(np.stack([x, y, (fc.by - r) / fc.s], 1))
    first = grid[0]
    yoke = [neck_ring + (first - neck_ring) * t for t in (0.0, 0.12, 0.3, 0.5, 0.7, 0.86)]
    grid = np.array(yoke + grid)
    # the trunk, plus the tops of the shoulders the cloth hangs over
    under = core | ((normals[:, 2] > 0.45) & (co[:, 2] > row_z(fc, top + 40)) & (np.abs(co[:, 0]) < 0.24) & ~ctx['head'])
    grid = settle(grid, co[under], normals[under], clearance, cuts)
    for j in (cuts[0], cuts[0] + 1, cuts[1], cuts[1] + 1):  # an even edge
        for _ in range(8):
            grid[1:-1, j] = (grid[1:-1, j] * 2 + grid[:-2, j] + grid[2:, j]) / 4
    shut = np.concatenate([np.ones(len(yoke), bool), openings == 0])
    for j in cuts:
        grid[shut, j] = grid[shut, j + 1] = (grid[shut, j] + grid[shut, j + 1]) / 2
    n_rows = len(grid)
    verts = grid.reshape(-1, 3)
    # the hem turns in, so the cloth shows an edge and not a paper-thin line
    hem = verts[-segments:].copy()
    middle = hem[:, :2].mean(0)
    hem[:, :2] = middle + (hem[:, :2] - middle) * 0.975
    verts = np.concatenate([verts, hem + [0, 0, 0.006]])
    n_rows += 1

    bones = [i for n, i in bi.items() if n.startswith(('pelvis', 'spine', 'clavicle', 'neck', 'thigh'))]
    trunk = np.zeros_like(W)
    trunk[:, bones] = W[:, bones]
    usable = np.flatnonzero(core & (trunk.sum(1) > 0.5))
    dist, near = cKDTree(co[usable]).query(verts, k=10)
    share = 1 / np.maximum(dist, 0.01) ** 2
    upper = (trunk[usable[near]] * share[..., None]).sum(1)
    upper /= upper.sum(1, keepdims=True)
    row = fc.by - verts[:, 2] * fc.s
    lower = np.zeros_like(upper)
    down = thigh_share * np.clip((row - waist_rows[0]) / (hem_row - waist_rows[0]), 0, 1) ** 1.2
    left = smoothstep(0.5 + verts[:, 0] / 0.2)
    lower[:, bi['pelvis']] = 1 - down
    lower[:, bi['thigh_l']] = down * left
    lower[:, bi['thigh_r']] = down * (1 - left)
    k = smoothstep((row - waist_rows[0]) / (waist_rows[1] - waist_rows[0]))[:, None]
    return verts, (n_rows, segments, True, cuts), upper * (1 - k) + lower * k


def mane(ctx, rings, segments=64, rows=34, locks=13, relief=0.05, jag_px=12, clearance=0.006, power=0.86, seed=3):
    """Loose hair as one shell with volume: closed over the crown, open at the face, hanging in locks.

    `rings` is [[row, half_width, back, front, opening], ...]: the hair's half width in the front panel, its back and
    front edges in the side panel and the half width of the face opening (0 while the ring is closed).
    """
    co, normals, bi = ctx['co'], ctx['normals'], ctx['bi']
    fc, sc = cameras()['front'], cameras()['side']
    rng = np.random.default_rng(seed)
    first, last = rings[0][0], rings[-1][0]
    span = np.linspace(0, 1, rows)
    row_at = first + (last - first) * span
    half, back, face, opening = table(rings, row_at)
    u = np.linspace(0, 1, segments)
    phase = rng.uniform(0, TAU, 3)
    jag = np.interp(u * locks, np.arange(locks + 1), rng.uniform(-1, 1, locks + 1))
    grid = []
    for i, row in enumerate(row_at):
        hw = half[i] / fc.s
        start = np.arcsin(min(0.97, opening[i] / max(half[i], 1e-6))) if opening[i] else 0.0
        phi = start + u * (TAU - 2 * start)
        s, c = np.sin(phi), -np.cos(phi)
        y0, y1 = -(face[i] - sc.cx) / sc.s, -(back[i] - sc.cx) / sc.s
        hang = smoothstep((span[i] - 0.3) / 0.7)
        strand = 1 + relief * hang * (np.sin(u * locks * TAU + phase[0] + span[i] * 1.6)
                                      + 0.5 * np.sin(u * locks * 2.3 * TAU + phase[1])) / 1.5
        x = hw * np.sign(s) * np.abs(s) ** power * strand
        y = (y0 + y1) / 2 + (y1 - y0) / 2 * np.sign(c) * np.abs(c) ** power * strand
        z = (fc.by - row - jag * jag_px * hang**2) / fc.s
        grid.append(np.stack([x, y, np.broadcast_to(z, x.shape)], 1))
    head = ctx['head']
    verts = push_out(np.array(grid).reshape(-1, 3), co[head], normals[head], clearance, limit=0.025)
    # the ends turn in: hair with body, not a sheet
    ends = verts[-segments:].copy()
    middle = ends[:, :2].mean(0)
    ends[:, :2] = middle + (ends[:, :2] - middle) * 0.86
    verts = np.concatenate([verts, ends + [0, 0, 0.012]])
    w = np.zeros((len(verts), ctx['nb']), np.float32)
    loose = smoothstep((row_z(fc, 128) - verts[:, 2]) / 0.13)
    w[:, bi['Head']] = 1 - 0.55 * loose
    w[:, bi['neck_01']] = 0.35 * loose
    w[:, bi['spine_03']] = 0.2 * loose
    return verts, (rows + 1, segments, False), w


def row_z(cam, row):
    return (cam.by - row) / cam.s


def headband(ctx, rows_front, rows_side, rows_back, half, back, front, segments=56, power=0.92, thickness=0.007):
    """A woven band round the head: a closed strip with a rounded section, lower at the nape than at the brow."""
    fc, sc = cameras()['front'], cameras()['side']
    phi = np.arange(segments) / segments * TAU
    s, c = np.sin(phi), -np.cos(phi)
    y0, y1 = -(front - sc.cx) / sc.s, -(back - sc.cx) / sc.s
    end = np.where(c < 0, 1, 0)[:, None] * rows_front + np.where(c < 0, 0, 1)[:, None] * rows_back
    top, bottom = (np.array(rows_side) + (end - rows_side) * (c**2)[:, None]).T
    head = ctx['head']
    section = ((0.0, -1.0), (0.04, 0.35), (0.25, 0.9), (0.5, 1.0), (0.75, 0.9), (0.96, 0.35), (1.0, -1.0))
    grid = []
    for down, out in section:
        grow = thickness * out
        x = (half / fc.s + grow) * np.sign(s) * np.abs(s) ** power
        y = (y0 + y1) / 2 + ((y1 - y0) / 2 + grow) * np.sign(c) * np.abs(c) ** power
        grid.append(np.stack([x, y, (fc.by - (top + (bottom - top) * down)) / fc.s], 1))
    verts = np.array(grid).reshape(-1, 3)
    verts = push_out(verts, ctx['co'][head], ctx['normals'][head], 0.004, limit=0.02)
    w = np.zeros((len(verts), ctx['nb']), np.float32)
    w[:, ctx['bi']['Head']] = 1
    return verts, (len(section), segments, True), w


BUILDERS = {'tunic': tunic, 'mane': mane, 'headband': headband}


def build(spec, ctx):
    """(name, verts, faces, weights, corner params, grid shape) for one config `garments` entry."""
    args = {k: v for k, v in spec.items() if k not in ('type', 'name')}
    verts, (rows, cols, closed, *cut), w = BUILDERS[spec['type']](ctx, **args)
    return (
        spec.get('name', spec['type']),
        verts.astype(np.float32),
        ring_faces(rows, cols, closed, *cut),
        w.astype(np.float32),
        grid_params(rows, cols, closed, *cut),
        (rows, cols),
    )
