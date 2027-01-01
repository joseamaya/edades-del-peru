"""Garment builders for heroes seen in close-up: a one-piece sleeveless tunic, a head of loose hair and a woven band;
for the women also a belt, a pinned shawl, its pin and braids.

Each one is a regular grid (rows down the piece, columns round it) in the posed sheet space. The grid gives the
piece an unwrap of its own (`uv.py`) and, for cloth, a continuous texture round the body (`cloth.py`).
Measures are sheet pixels, read off the sheet with a pixel grid.
"""

import numpy as np
from scipy.spatial import ConvexHull, cKDTree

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
          thigh_share=0.5, waist_rows=(400, 470), squareness=0.72, hem_wave=0.004, neck_round=False, neck_v=False, shoulder=0.24):
    """A sleeveless uncu in one piece from the neck to the hem, with a cut at each side the arm comes out of.

    `front` is [[row, left, right], ...] and `side` [[row, back, front], ...]: the cloth's edges in those panels,
    also where an arm hides them. `neck` is the neckline's half width and `neck_rows` its rows at the sides, the
    front and the back. `armhole` is [bottom row, half opening in degrees]; it starts at the shoulder's edge.
    `shoulder` = how far out (metres) the arm's top still lifts the cloth.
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
    if neck_round:  # a scooped neckline instead of a slit that opens in a V
        across = 1 - np.abs(c) ** 0.8
    if neck_v:  # two straight edges that meet at a point
        across = np.abs(s)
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
        dip = np.where(c < 0, *chest_dip) if isinstance(chest_dip, list) else chest_dip  # [front, back]
        r = row + dip * (1 - across) * (1 - smoothstep((row - top) / 150))  # front and back start lower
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
    under = core | ((normals[:, 2] > 0.45) & (co[:, 2] > row_z(fc, top + 40)) & (np.abs(co[:, 0]) < shoulder) & ~ctx['head'])
    grid = settle(grid, co[under], normals[under], clearance, cuts)
    if neck_v:  # the neckline itself clears the skin, or the V comes out of it jagged
        edge = push_out(grid[0], co[under], normals[under], clearance * 0.5, limit=0.03)
        for _ in range(3):
            edge[:, 1:] = (edge[:, 1:] * 2 + np.roll(edge, 1, 0)[:, 1:] + np.roll(edge, -1, 0)[:, 1:]) / 4
        rise = edge - grid[0]
        for i, t in enumerate((1, 0.8, 0.5, 0.25)):
            grid[i] += rise * t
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


def mane(ctx, rings, segments=64, rows=34, locks=13, relief=0.05, jag_px=12, clearance=0.006, power=0.86, seed=3,
         open_degrees=None, gathered=False, clear_neck=False, closed=False, over_cloth=None, ears=None, taper=0.0):
    """Loose hair as one shell with volume: closed over the crown, open at the face, hanging in locks.

    `rings` is [[row, half_width, back, front, opening], ...]: the hair's half width in the front panel, its back and
    front edges in the side panel and the half width of the face opening (0 while the ring is closed).
    `open_degrees` [[row, degrees], ...] opens it wider than the face, behind the ears; `gathered` hair is combed up:
    it stays on the head and its locks are only a fine relief. `clear_neck` keeps hanging hair off the neck and the shoulders.
    `closed` gathers the first ring until its hole is half a millimetre wide: it showed the skin from above. Not to
    one point: triangles without area have no normal and the crown went dark.
    `ears` = distance from the middle: what stands out further (the ears) does not push the hair out.
    `over_cloth` = [first row, row] is for hair longer than the shoulders: between those rows it passes from the head to
    the back, lies on the clothes built before it and moves with them.
    """
    co, normals, bi = ctx['co'], ctx['normals'], ctx['bi']
    fc, sc = cameras()['front'], cameras()['side']
    rng = np.random.default_rng(seed)
    first, last = rings[0][0], rings[-1][0]
    span = np.linspace(0, 1, rows)
    row_at = first + (last - first) * (span**1.6 if over_cloth else span)  # long hair: finer rows at the crown
    half, back, face, opening = table(rings, row_at)
    u = np.linspace(0, 1, segments)
    phase = rng.uniform(0, TAU, 3)
    jag = np.interp(u * locks, np.arange(locks + 1), rng.uniform(-1, 1, locks + 1))
    grid = []
    for i, row in enumerate(row_at):
        hw = half[i] / fc.s
        start = np.arcsin(min(0.97, opening[i] / max(half[i], 1e-6))) if opening[i] else 0.0
        if open_degrees:
            start = np.radians(table(open_degrees, row)[0])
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
    skull = head & (np.abs(co[:, 0]) < ears) if ears else head
    verts = push_out(np.array(grid).reshape(-1, 3), co[skull], normals[skull], clearance, limit=0.025)
    if taper:  # short hair lies down on the skin at its edges: the hairline, the temples and the nape
        opens = np.array([table(open_degrees, row)[0] for row in row_at])
        line = row_at[opens > 0][0]
        edge = smoothstep(1 - np.minimum(u, 1 - u) / taper)[None] * (opens > 0)[:, None]
        above = smoothstep((row_at - line + 9) / 9)[:, None] * smoothstep((np.cos(u * TAU) - 0.35) / 0.4)[None] * (opens == 0)[:, None]
        nape = np.broadcast_to(smoothstep((span - 0.86) / 0.14)[:, None], edge.shape) * 0.7
        lie = np.maximum(np.maximum(edge, above), nape).reshape(-1)[:, None] * 0.9
        sk, sn = co[head], normals[head]
        dist, near = cKDTree(sk).query(verts, k=6)
        share = 1 / np.maximum(dist, 0.004) ** 2
        share /= share.sum(1, keepdims=True)
        skin = (sk[near] * share[..., None]).sum(1) + (sn[near] * share[..., None]).sum(1) * 0.004
        flat = np.column_stack([skin[:, :2], verts[:, 2]])
        verts = verts * (1 - lie) + flat * lie
    if clear_neck:
        rest = ctx['core'] & ~head & (co[:, 2] > row_z(fc, last + 60))
        low = np.flatnonzero(verts[:, 2] < row_z(fc, last - 45))
        close = cKDTree(co[rest]).query(verts[low])[0] < 0.04
        verts[low[close]] = push_out(verts[low[close]], co[rest], normals[rest], clearance, limit=0.02)
    if over_cloth:
        worn, worn_w = (np.concatenate([layer[k] for layer in ctx['cloth']]) for k in (0, 2))
        shape = verts.reshape(rows, segments, 3)
        hang = smoothstep((row_at - over_cloth[0] + 60) / 40)[1:-1, None, None]
        for _ in range(10):  # the ears and the jaw pushed single strands out
            mean = (shape[2:, 1:-1] + shape[:-2, 1:-1] + shape[1:-1, 2:] + shape[1:-1, :-2]) / 4
            shape[1:-1, 1:-1] += (mean - shape[1:-1, 1:-1]) * 0.4 * hang
            for j in (0, -1):
                shape[1:-1, j] += ((shape[2:, j] + shape[:-2, j]) / 2 - shape[1:-1, j]) * 0.6 * hang[:, 0]
        low = row_at > over_cloth[0]
        rest = shape[low]
        lie = surface_y(rest.reshape(-1, 3), worn, front=False).reshape(rest.shape[:2]) + 0.012
        over = np.maximum(np.nan_to_num(lie, nan=-9.0) - rest[..., 1], 0)  # straight back, off the cloth
        for _ in range(12):  # and hanging free from where the cloth holds it out furthest, with no fold at the hem
            over[1:-1] = np.maximum(over[1:-1], (over[:-2] + over[2:]) / 2)
            over[:, 1:-1] = np.maximum(over[:, 1:-1], (over[:, :-2] + over[:, 2:]) / 2)
        rest[..., 1] += over
        rest = rest.reshape(-1, 3)
        verts[np.repeat(low, segments)] = rest
    if closed:
        top = verts[:segments].mean(0)
        verts[:segments] = top + (verts[:segments] - top) * [0.04, 0.04, 0]
    ctx['hair'], ctx['hair_cols'] = verts.copy(), segments
    # the ends turn in: hair with body, not a sheet
    ends = verts[-segments:].copy()
    middle = ends[:, :2].mean(0)
    ends[:, :2] = middle + (ends[:, :2] - middle) * 0.86
    verts = np.concatenate([verts, ends + [0, 0, 0.012]])
    w = np.zeros((len(verts), ctx['nb']), np.float32)
    loose = smoothstep((row_z(fc, 128) - verts[:, 2]) / 0.13) * (not gathered)
    w[:, bi['Head']] = 1 - 0.55 * loose
    w[:, bi['neck_01']] = 0.35 * loose
    w[:, bi['spine_03']] = 0.2 * loose
    if over_cloth:
        arms = [i for n, i in bi.items() if n.startswith(('upperarm', 'lowerarm', 'hand', 'clavicle'))]
        dist, near = cKDTree(worn).query(verts, k=24)
        share = 1 / np.maximum(dist, 0.03) ** 2
        back = (worn_w[near] * share[..., None]).sum(1)
        back[:, bi['spine_03']] += back[:, arms].sum(1)
        back[:, arms] = 0
        back /= back.sum(1, keepdims=True)
        row = fc.by - verts[:, 2] * fc.s
        t = smoothstep((row - over_cloth[0]) / (over_cloth[1] - over_cloth[0]))[:, None]
        w = (w * (1 - t) + back * t).astype(np.float32)
    return verts, (rows + 1, segments, False), w


def row_z(cam, row):
    return (cam.by - row) / cam.s


def headband(ctx, rows_front, rows_side, rows_back, half, back, front, segments=56, power=0.92, thickness=0.007, even=False,
             ropes=0, bend=2.0):
    """A woven band round the head: a closed strip with a rounded section, lower at the nape than at the brow.
    `ropes` rounds it into that many turns of a plaited cord, one over the other (a llautu).
    `bend` = 1 tilts it as a flat ring; 2 keeps it level at the sides and drops it at the nape."""
    fc, sc = cameras()['front'], cameras()['side']
    phi = np.arange(segments) / segments * TAU
    s, c = np.sin(phi), -np.cos(phi)
    y0, y1 = -(front - sc.cx) / sc.s, -(back - sc.cx) / sc.s
    end = np.where(c < 0, 1, 0)[:, None] * rows_front + np.where(c < 0, 0, 1)[:, None] * rows_back
    top, bottom = (np.array(rows_side) + (end - rows_side) * (np.abs(c) ** bend)[:, None]).T
    head = ctx['head']
    section = ((0.0, -1.0), (0.04, 0.35), (0.25, 0.9), (0.5, 1.0), (0.75, 0.9), (0.96, 0.35), (1.0, -1.0))
    if ropes:
        turns = np.linspace(0, 1, ropes * 4 + 1)
        section = [(t, 0.2 + 0.8 * abs(np.sin(np.pi * ropes * t))) for t in turns]
        section = [(0.0, -1.0), *section, (1.0, -1.0)]
    grid = []
    for down, out in section:
        grow = thickness * out
        x = (half / fc.s + grow) * np.sign(s) * np.abs(s) ** power
        y = (y0 + y1) / 2 + ((y1 - y0) / 2 + grow) * np.sign(c) * np.abs(c) ** power
        grid.append(np.stack([x, y, (fc.by - (top + (bottom - top) * down)) / fc.s], 1))
    verts = np.array(grid).reshape(-1, 3)
    pushed = push_out(verts, ctx['co'][head], ctx['normals'][head], 0.004, limit=0.02)
    if even:  # each column moves as one and like its neighbours, so the band keeps its section and its edges
        move = (pushed - verts).reshape(len(section), segments, 3)
        move = np.take_along_axis(move, np.linalg.norm(move, axis=2).argmax(0)[None, :, None], 0)[0]
        move[:, 2] = 0
        for _ in range(4):
            move = (move * 2 + np.roll(move, 1, 0) + np.roll(move, -1, 0)) / 4
        pushed = verts + np.tile(move * 1.15, (len(section), 1))
        if 'hair' in ctx:  # its top edge turns in to the hair, or the gap between them shows from above
            hair, middle = ctx['hair'], np.array([0, (y0 + y1) / 2])
            level = hair[np.abs(hair[:, 2] - pushed[:segments, 2].mean()) < 0.025]
            place = cKDTree(np.arctan2(*(level[:, :2] - middle).T)[:, None])
            out = pushed[:segments, :2] - middle
            reach = np.linalg.norm(out, axis=1)
            near = place.query(np.arctan2(*out.T)[:, None], k=3)[1]
            lie = np.linalg.norm(level[near, :2] - middle, axis=2).mean(1) - 0.004
            pushed[:segments, :2] = middle + out * np.clip(lie / reach, 0.6, 1)[:, None]
    verts = pushed
    w = np.zeros((len(verts), ctx['nb']), np.float32)
    w[:, ctx['bi']['Head']] = 1
    return verts, (len(section), segments, True), w


def turban(ctx, curve, front, side, segments=80, thickness=0.011, folds=3, relief=0.004, turns=2):
    """A cloth wound round the head over the hair, high at the brow and low at the nape; the crown stays bare.

    `curve` is [[c, top row, bottom row], ...] with c from -1 at the brow to 1 at the nape; `front` [[row, half width],
    ...] and `side` [[row, back, front], ...] are its outline by rows, so it leans with the skull instead of standing
    up like a crown. `folds` rolls of cloth run along it and climb `turns` times round. Needs a `mane` before it.
    """
    fc, sc = cameras()['front'], cameras()['side']
    phi = np.arange(segments) / segments * TAU
    s, c = np.sin(phi), -np.cos(phi)
    top, bottom = table(curve, c)
    grid = []
    downs = np.linspace(0, 1, 15)
    for down in downs:
        r = top + (bottom - top) * down
        half = table(front, r)[0] / fc.s
        back, face = table(side, r)
        y0, y1 = -(face - sc.cx) / sc.s, -(back - sc.cx) / sc.s
        grid.append(np.stack([half * s, (y0 + y1) / 2 + (y1 - y0) / 2 * c, (fc.by - r) / fc.s], 1))
    grid = np.array(grid)
    hair = ctx['hair']
    cols = ctx['hair_cols']
    faces = ring_faces(len(hair) // cols, cols, False)
    normals = vertex_normals(hair, np.concatenate([faces[:, [0, 1, 2]], faces[:, [0, 2, 3]]]))
    middle = hair.mean(0)
    if (normals * (hair - middle)).sum() < 0:
        normals = -normals
    head = ctx['head']
    under, under_n = np.concatenate([hair, ctx['co'][head]]), np.concatenate([normals, ctx['normals'][head]])
    grid = settle(grid, under, under_n, 0.003, (), rounds=5)
    ring = ring_faces(len(grid), segments, True)
    out = vertex_normals(grid.reshape(-1, 3), np.concatenate([ring[:, [0, 1, 2]], ring[:, [0, 2, 3]]]))
    if (out * (grid.reshape(-1, 3) - middle)).sum() < 0:
        out = -out
    body = np.sqrt(np.clip(1 - (2 * downs - 1) ** 4, 0, 1))[:, None]
    roll = np.abs(np.sin(np.pi * (downs[:, None] * folds + turns * phi[None] / TAU)))
    swell = body * (thickness + relief * (roll - 0.6))
    swell[[0, -1]] = -0.006  # both edges tuck into the hair
    verts = grid.reshape(-1, 3) + out * swell.reshape(-1, 1)
    w = np.zeros((len(verts), ctx['nb']), np.float32)
    w[:, ctx['bi']['Head']] = 1
    return verts, (len(grid), segments, True), w


def dressed(ctx):
    """The body and whatever cloth is already on it: (positions, normals, weights) a further layer lies on."""
    layers = [(ctx['co'], ctx['normals'], ctx['w'])] + ctx['cloth']
    return [np.concatenate([layer[k] for layer in layers]) for k in range(3)]


def coat(ctx):
    """What a belt lies on: the first garment, or the body itself where the coat is painted on it (`fit.dress`)."""
    if ctx['cloth']:
        return ctx['cloth'][0]
    own = ctx['core'] & ~ctx['head']
    return ctx['co'][own], ctx['normals'][own], ctx['w'][own]


def nearest_weights(ctx, verts, k=10, without=(), of=None):
    """Skin weights of the body nearest to a piece; those of bones that start with `without` go to the rest."""
    pick = np.arange(len(ctx['co'])) if of is None else np.flatnonzero(of)
    dist, near = cKDTree(ctx['co'][pick]).query(verts, k=k)
    share = 1 / np.maximum(dist, 0.01) ** 2
    w = (ctx['w'][pick][near] * share[..., None]).sum(1)
    if without:
        w[:, [i for n, i in ctx['bi'].items() if n.startswith(without)]] = 0
    return w / np.maximum(w.sum(1, keepdims=True), 1e-9)


def skirt(ctx, front, side, gap, step=11, columns=73, squareness=0.78, clearance=0.012, thigh_share=0.72, wave=0.004,
          full=0.55):
    """The skirt of a frock coat, from under the belt to the hem, open down the front.

    `front` is [[row, left, right], ...] and `side` [[row, back, front], ...], the cloth's edges as in `tunic`; `gap` is
    [[row, left, right], ...], the columns of its two front edges. Each half goes with its own thigh; `full` is the share
    of the way down where the thighs have it all.
    """
    co, bi = ctx['co'], ctx['bi']
    fc, sc = cameras()['front'], cameras()['side']
    top, hem = front[0][0], front[-1][0]
    rows = np.append(np.arange(top, hem - step / 2, step), hem).astype(float)
    u = np.linspace(0, 1, columns)
    grid = []
    for row in rows:
        left, right = table(front, row)
        back, face = table(side, row)
        x0, x1 = (left - fc.cx) / fc.s, (right - fc.cx) / fc.s
        y0, y1 = -(face - sc.cx) / sc.s, -(back - sc.cx) / sc.s
        half, middle = (x1 - x0) / 2, (x0 + x1) / 2
        ends = [np.clip(((c - fc.cx) / fc.s - middle) / half, -0.98, 0.98) for c in table(gap, row)]
        a, b = (np.arcsin(np.sign(e) * np.abs(e) ** (1 / squareness)) for e in ends)
        phi = b + u * (TAU + a - b)  # from his left edge round the back to his right one
        s, c = np.sin(phi), -np.cos(phi)
        fall = (row - top) / (hem - top)
        fold = wave * fall * (np.sin(phi * 6 + 0.4) + 0.5 * np.sin(phi * 11 + 1.3)) * np.sin(np.pi * u) ** 0.4
        x = middle + (half + fold) * np.sign(s) * np.abs(s) ** squareness
        y = (y0 + y1) / 2 + ((y1 - y0) / 2 + fold) * np.sign(c) * np.abs(c) ** squareness
        grid.append(np.stack([x, y, np.full(columns, row_z(fc, row))], 1))
    grid = np.array(grid)
    own = ctx['core'] & ~ctx['head'] & (co[:, 2] > row_z(fc, hem + 30))
    eased = push_out(grid.reshape(-1, 3), co[own], ctx['normals'][own], clearance, limit=0.03).reshape(grid.shape)
    # close under the belt, which holds it in; the whole clearance a hand below
    snug = push_out(grid.reshape(-1, 3), co[own], ctx['normals'][own], min(clearance, 0.004), limit=0.03).reshape(grid.shape)
    down = smoothstep((rows - top - 8) / 32)[:, None, None]
    grid = snug * (1 - down) + eased * down
    for _ in range(3):
        grid[1:-1, 1:-1] = (grid[1:-1, 1:-1] * 4 + grid[1:-1, 2:] + grid[1:-1, :-2] + grid[2:, 1:-1] + grid[:-2, 1:-1]) / 8
    turn = grid[-1].copy()  # the hem turns in, so the cloth shows an edge
    middle = turn[:, :2].mean(0)
    turn[:, :2] = middle + (turn[:, :2] - middle) * 0.975
    verts = np.concatenate([grid.reshape(-1, 3), turn + [0, 0, 0.006]])
    row = fc.by - verts[:, 2] * fc.s
    down = thigh_share * np.clip((row - top) / ((hem - top) * full), 0, 1) ** 1.1
    left = smoothstep(0.5 + verts[:, 0] / np.where(verts[:, 1] < grid[..., 1].mean(), 0.06, 0.2))
    lower = np.zeros((len(verts), ctx['nb']))
    lower[:, bi['pelvis']] = 1 - down
    lower[:, bi['thigh_l']] = down * left
    lower[:, bi['thigh_r']] = down * (1 - left)
    trunk = nearest_weights(ctx, verts, of=own & (co[:, 2] > row_z(fc, top + 40)))
    k = smoothstep((row - top) / 45)[:, None]
    return verts, (len(rows) + 1, columns, False), trunk * (1 - k) + lower * k


def collar(ctx, top, bottom, half, back, front, gap, columns=61, thickness=0.004, power=0.95, neck=0.55, bulge=0.0,
           nape=None):
    """A standing collar round the neck, open at the throat, with an inside and an edge.

    `top` and `bottom` are its rows at [the throat, the sides, the nape]; `half`, `back` and `front` its half width and its
    columns in the side panel, each at [top, bottom]; `gap` the degrees its two ends stay from the middle at [top, bottom].
    `bulge` rounds it out halfway (a wound cravat). `neck` is the share of the neck in its weights; the rest is the chest's.
    `nape` keeps the back of it that far outside the body, whose neck is thicker there than the sheet's.
    """
    fc, sc = cameras()['front'], cameras()['side']
    u = np.linspace(0, 1, columns)
    grid = []
    for down, out in ((1.0, 0.0), (0.75, 1.0), (0.5, 1.0), (0.25, 1.0), (0.04, 1.0), (0.0, 0.3), (0.04, -0.6), (0.4, -0.6), (0.8, -0.6)):
        at = lambda pair: pair[0] + (pair[1] - pair[0]) * down  # noqa: E731
        start = np.radians(at(gap))
        phi = start + u * (TAU - 2 * start)
        s, c = np.sin(phi), -np.cos(phi)
        ends = [np.where(c < 0, r[1] + (r[0] - r[1]) * np.abs(c) ** 1.5, r[1] + (r[2] - r[1]) * np.abs(c) ** 1.5) for r in (top, bottom)]
        row = ends[0] + (ends[1] - ends[0]) * down
        y0, y1 = -(at(front) - sc.cx) / sc.s, -(at(back) - sc.cx) / sc.s
        grow = thickness * out + bulge * np.sin(np.pi * down) * (out > 0)
        x = (at(half) / fc.s + grow) * np.sign(s) * np.abs(s) ** power
        y = (y0 + y1) / 2 + ((y1 - y0) / 2 + grow) * np.sign(c) * np.abs(c) ** power
        grid.append(np.stack([x, y, row_z(fc, row)], 1))
    grid = np.array(grid)
    if nape is not None:
        outer = grid[1:5]
        near = (ctx['co'][:, 2] > outer[..., 2].min() - 0.05) & (ctx['co'][:, 2] < outer[..., 2].max() + 0.05)
        near &= (ctx['core'] | ctx['head']) & (np.abs(ctx['co'][:, 0]) < 0.14)
        move = push_out(outer.reshape(-1, 3), ctx['co'][near], ctx['normals'][near], nape, limit=0.03).reshape(outer.shape) - outer
        most = np.linalg.norm(move, axis=2).argmax(0)
        move = move[most, np.arange(columns)] * [1, 1, 0]
        for _ in range(4):
            move[1:-1] = (move[:-2] + 2 * move[1:-1] + move[2:]) / 4
        behind = smoothstep((np.sin(np.pi * u) - 0.5) / 0.35)
        grid = grid + move * behind[:, None]  # a column moves as one
    verts = grid.reshape(-1, 3)
    w = nearest_weights(ctx, verts, k=24, without=('Head', 'neck', 'upperarm'), of=ctx['core'] & ~ctx['head'])
    down = np.repeat([1.0, 0.75, 0.5, 0.25, 0.04, 0.0, 0.04, 0.4, 0.8], columns)
    share = (neck * (1 - down))[:, None]
    w *= 1 - share
    w[:, ctx['bi']['neck_01']] += share[:, 0]
    if nape is not None:  # the back of it goes with the nape, which sank it when the head came up over a bent chest
        with_neck = nearest_weights(ctx, verts, k=12, without=('Head', 'upperarm'), of=near)
        behind = np.tile(behind, len(grid))[:, None]
        w = w * (1 - behind) + with_neck * behind
    return verts, (len(grid), columns, False), w


def board(ctx, arm, inner, outer, column, width, thickness=0.007, rise=0.003, slices=16, turn=0.0, round_end=0.0, arc=0.0):
    """A shoulder board: a stiff strap from the collar to the shoulder's edge. `inner` and `outer` are [column, row] of its
    top edge in the front panel for his right shoulder (`arm` = "r"; "l" mirrors it round the axis), `column` its middle in
    the side panel at [inner, outer] and `width` its half width in pixels at both ends. `round_end` rounds the outer end,
    `arc` bends it over the shoulder (pixels)."""
    fc, sc = cameras()['front'], cameras()['side']
    side = -1 if arm == 'r' else 1
    t = np.linspace(0, 1, slices)
    x = side * np.abs(inner[0] + (outer[0] - inner[0]) * t - fc.cx) / fc.s
    y = -(column[0] + (column[1] - column[0]) * t - sc.cx) / sc.s
    z = row_z(fc, inner[1] + (outer[1] - inner[1]) * t - arc * np.sin(np.pi * t)) - thickness
    half = (width[0] + (width[1] - width[0]) * t) / fc.s
    half *= np.where(t > 1 - round_end, np.sqrt(np.clip(1 - ((t - 1 + round_end) / max(round_end, 1e-6)) ** 2, 0.02, 1)), 1) if round_end else 1
    # the strap's ring: over its top from the front edge to the back one, then back underneath
    ring = [(-1.0, 0.0), (-0.97, 0.75), (-0.88, 1.0), (-0.45, 1.05), (0.0, 1.1), (0.45, 1.05), (0.88, 1.0), (0.97, 0.75), (1.0, 0.0),
            (0.9, -1.2), (0.0, -1.2), (-0.9, -1.2)]
    slope = np.gradient(z, x)
    grid = []
    for i in range(slices):
        n = np.array([-slope[i], 0, 1]) / np.hypot(slope[i], 1)
        grid.append([[x[i], y[i], z[i]] + np.array([0, across * half[i], 0]) + n * thickness * up
                     - np.array([0, 0, turn * half[i] * across**2]) for across, up in ring])
    ends = [np.array(g).mean(0) + (np.array(g) - np.array(g).mean(0)) * 0.03 for g in (grid[0], grid[-1])]
    verts = np.concatenate([ends[:1], np.array(grid), ends[1:]]).reshape(-1, 3)
    middle = np.stack([x, y, z], 1)
    w = nearest_weights(ctx, middle, k=40, without=('Head', 'neck', 'lowerarm', 'hand'))
    w = np.repeat(np.concatenate([w[:1], w, w[-1:]]), len(ring), 0)
    return verts, (slices + 2, len(ring), True), w


def epaulette(ctx, arm, center, column, half, drop, strands=26, segments=104, tilt=0.0, depth=0.1):
    """The end of an epaulette: a rounded pad on the shoulder's edge with a rim of cord and a fringe hanging from it.
    `center` = [column, row] of the pad's top in the front panel for his right shoulder, `column` its middle in the side panel,
    `half` = [across, front to back] in pixels, `drop` the fringe's length in pixels; `tilt` = pixels the outer side hangs lower."""
    fc, sc = cameras()['front'], cameras()['side']
    side = -1 if arm == 'r' else 1
    x, y, z = side * abs(center[0] - fc.cx) / fc.s, -(column - sc.cx) / sc.s, row_z(fc, center[1])
    a, b = half[0] / fc.s, half[1] / fc.s
    phi = np.arange(segments) / segments * TAU
    s, c = np.sin(phi), -np.cos(phi)
    thread = np.abs(np.sin(phi * strands / 2)) ** 0.7
    grid = []
    # radius, height, share of the threads' relief
    profile = [(0.03, 0.0, 0), (0.5, -0.001, 0), (0.8, -0.003, 0), (0.86, 0.001, 0), (0.93, 0.004, 0), (1.0, 0.001, 0), (1.03, -0.006, 0), (1.0, -0.012, 0.3)]
    length = drop / fc.s
    profile += [(1.02 + 0.02 * t, -0.012 - (length - 0.012) * t, 1) for t in (0.15, 0.4, 0.7, 1.0)] + [(0.86, -length + 0.002, 0)]
    for r, up, share in profile:
        r = r * (1 - depth * share * (1 - thread))
        lean = tilt / fc.s * side * s * min(r.max() if hasattr(r, 'max') else r, 1)
        grid.append(np.stack([x + a * r * s, y + b * r * c, z + up - lean], 1))
    verts = np.array(grid).reshape(-1, 3)
    w = nearest_weights(ctx, np.array([[x, y, z - 0.02]]), k=60, without=('Head', 'neck', 'lowerarm', 'hand'))
    return verts, (len(grid), segments, True), np.repeat(w, len(verts), 0)


def sash(ctx, rows, front, side, segments=72, squareness=0.72, thickness=0.006):
    """A wide woven belt over the dress; `front` and `side` are its edges on the first and last of `rows`."""
    fc, sc = cameras()['front'], cameras()['side']
    phi = np.arange(segments) / segments * TAU
    s, c = np.sin(phi), -np.cos(phi)
    grid = []
    for down, out in ((0.0, -1.2), (0.01, 0.4), (0.12, 1.0), (0.4, 1.0), (0.6, 1.0), (0.88, 1.0), (0.99, 0.4), (1.0, -1.2)):
        left, right = (a + (b - a) * down for a, b in zip(*front))
        back, face = (a + (b - a) * down for a, b in zip(*side))
        x0, x1 = (left - fc.cx) / fc.s, (right - fc.cx) / fc.s
        y0, y1 = -(face - sc.cx) / sc.s, -(back - sc.cx) / sc.s
        grow = thickness * out
        x = (x0 + x1) / 2 + ((x1 - x0) / 2 + grow) * np.sign(s) * np.abs(s) ** squareness
        y = (y0 + y1) / 2 + ((y1 - y0) / 2 + grow) * np.sign(c) * np.abs(c) ** squareness
        grid.append(np.stack([x, y, np.full(segments, row_z(fc, rows[0] + (rows[1] - rows[0]) * down))], 1))
    grid = np.array(grid)
    under, normals, weights = coat(ctx)
    ring = push_out(grid[1:-1].reshape(-1, 3), under, normals, 0.007, limit=0.02).reshape(-1, segments, 3)
    out = (ring - grid[1:-1]).max(0, keepdims=True) * 0.5 + (ring - grid[1:-1]).min(0, keepdims=True) * 0.5
    grid = grid + out  # the belt keeps its section: a column moves as one
    verts = grid.reshape(-1, 3)
    dist, near = cKDTree(under).query(verts, k=12)
    share = 1 / np.maximum(dist, 0.01) ** 2
    w = (weights[near] * share[..., None]).sum(1)
    return verts, (len(grid), segments, True), w / w.sum(1, keepdims=True)


def sleeve(ctx, arm, front, side, cuff, segments=30, step=5, relief=0.025, clearance=0.005):
    """A long sleeve gathered into a cuff. `arm` is "l" or "r"; `front` is [[row, half width], ...] and `side` the same in
    the side panel, from under the shawl to the wrist; `cuff` is the cuff's first row. It hangs round the body's own arm,
    which `hide_arm_rows` drops under it, and moves with it."""
    fc = cameras()['front']
    co, W, bi = ctx['co'], ctx['w'], ctx['bi']
    own = [i for n, i in bi.items() if n in (f'upperarm_{arm}', f'lowerarm_{arm}')]
    hand = [i for n, i in bi.items() if n.endswith('_' + arm) and n.startswith(('hand', 'thumb', 'index', 'middle', 'ring', 'pinky'))]
    limb = np.flatnonzero(W[:, own + hand].sum(1) > 0.6)
    rows = np.append(np.arange(front[0][0], front[-1][0], step), front[-1][0]).astype(float)
    middle = []
    for row in rows:
        near = co[limb][np.abs(co[limb][:, 2] - row_z(fc, row)) < 0.014]
        middle.append((near[:, :2].min(0) + near[:, :2].max(0)) / 2 if len(near) else (np.nan, np.nan))
    middle = np.array(middle)
    found = ~np.isnan(middle[:, 0])  # above the shoulder there is no arm: the sleeve starts straight over it
    middle = np.stack([np.interp(rows, rows[found], middle[found, k]) for k in (0, 1)], 1)
    for _ in range(6):
        middle[1:-1] = (middle[1:-1] * 2 + middle[:-2] + middle[2:]) / 4
    phi = np.arange(segments) / segments * TAU
    s, c = np.sin(phi), -np.cos(phi)
    grid = []
    for row, at in zip(rows, middle):
        loose = np.clip((cuff - row) / 60, 0, 1) * np.clip((row - rows[0]) / 40, 0, 1)
        gather = np.exp(-(((cuff - row) / 14) ** 2)) * (row < cuff)
        fold = 1 + relief * loose * np.sin(2 * phi + row / 17) + relief * 1.4 * gather * np.sin(9 * phi)
        x = at[0] + table(front, row)[0] / fc.s * s * fold
        y = at[1] + table(side, row)[0] / fc.s * c * fold
        grid.append(np.stack([x, y, np.full(segments, row_z(fc, row))], 1))
    grid = np.array(grid)
    verts = push_out(grid.reshape(-1, 3), co[limb], ctx['normals'][limb], clearance, limit=0.01, passes=2)
    even = verts.reshape(grid.shape)
    for _ in range(3):  # the arm's own bumps do not show through the cloth
        even = (even * 2 + np.roll(even, 1, 1) + np.roll(even, -1, 1)) / 4
    verts = even.reshape(-1, 3)
    last = verts[-segments:]
    for share, up in ((0.93, 0.0), (0.6, 0.012)):  # the cuff's edge, then its inside up to the wrist
        verts = np.concatenate([verts, np.append(middle[-1], last[0, 2]) + (last - np.append(middle[-1], last[0, 2])) * [share, share, 1]
                                + [0, 0, up]])
    dist, near = cKDTree(co[limb]).query(verts, k=12)
    share = 1 / np.maximum(dist, 0.012) ** 2
    w = (W[limb][near] * share[..., None]).sum(1)
    w[:, bi[f'lowerarm_{arm}']] += w[:, hand].sum(1)  # the cuff does not bend with the hand
    w[:, hand] = 0
    return verts, (len(rows) + 2, segments, True), w / w.sum(1, keepdims=True)


def shoe(ctx, foot, top_row, slices=26, segments=28, clearance=0.005, slim=1.0, toe=None):
    """A plain closed shoe over the bare foot of the base ("l" or "r"), up to `top_row`: the toes do not show. Each slice
    along the foot is the convex outline of the foot there."""
    fc = cameras()['front']
    co, W, bi = ctx['co'], ctx['w'], ctx['bi']
    top = row_z(fc, top_row)
    leg = W[:, [bi[f'{n}_{foot}'] for n in ('foot', 'ball', 'calf')]].sum(1) > 0.6
    own = np.flatnonzero(leg & (co[:, 2] < top + 0.012))
    p = co[own].copy()
    p[:, 2] = np.minimum(p[:, 2], top)
    flat = p[:, :2] - p[:, :2].mean(0)
    axis = np.linalg.eigh(flat.T @ flat)[1][:, -1]
    axis = axis if axis[1] < 0 else -axis  # towards the toes
    across = np.array([-axis[1], axis[0]])
    a, b = flat @ axis, flat @ across
    lo, hi, floor = a.min() - clearance, a.max() + clearance, p[:, 2].min()
    phi = np.arange(segments) / segments * TAU
    ray = np.stack([np.sin(phi), np.cos(phi)], 1)
    ts = 0.5 - 0.5 * np.cos(np.linspace(0, np.pi, slices))  # finer at the heel and the toe
    outline = []
    for t in ts:
        at = lo + (hi - lo) * t
        reach = 0.012
        near = np.abs(a - at) < reach
        while near.sum() < 8:
            reach *= 1.4
            near = np.abs(a - at) < reach
        outline.append((b[near].min(), b[near].max(), p[near, 2].max()))
    outline = np.array(outline)
    if slim != 1.0:  # a boot is narrower than the base's bare, spread foot
        outline[:, :2] = outline[:, :2].mean(1, keepdims=True) + (outline[:, :2] - outline[:, :2].mean(1, keepdims=True)) * slim
    if toe:  # [share of the length where the vamp starts, height of the toe cap in metres]
        fall = np.clip((ts - toe[0]) / (1 - toe[0]), 0, 1) ** 0.8
        outline[:, 2] = np.minimum(outline[:, 2], floor + (outline[:, 2].max() - floor) * (1 - fall) + toe[1] * fall)
    for _ in range(4):
        outline[1:-1] = (outline[1:-1] * 2 + outline[:-2] + outline[2:]) / 4
    grid = []
    for t, (left, right, high) in zip(ts, outline):
        end = min(1.0, t / 0.1, (1 - t) / 0.16)
        round_ = np.sqrt(max(1 - (1 - end) ** 2, 0.0004))  # both ends close in a curve
        half, tall = ((right - left) / 2 + clearance) * round_, (high + clearance - floor) * (0.45 + 0.55 * round_)
        s, c = np.sign(ray).T * np.abs(ray).T ** 0.75
        where = lo + (hi - lo) * t
        flat_xy = p[:, :2].mean(0) + axis * where + across * ((left + right) / 2 + half * s)[:, None]
        grid.append(np.column_stack([flat_xy, floor + tall / 2 + tall / 2 * c]))
    verts = np.array(grid).reshape(-1, 3)
    dist, near = cKDTree(co[own]).query(verts, k=10)
    share = 1 / np.maximum(dist, 0.01) ** 2
    w = (W[own][near] * share[..., None]).sum(1)
    return verts, (slices, segments, True), w / w.sum(1, keepdims=True)


def wrap(ctx, foot, profile, row=None, ahead=0.0, height=0.0, tilt=0.0, segments=48, jag=0.0, reach=0.012, seed=5):
    """A band tied round one leg or foot ("l" or "r"): a fringed garter, or a strap of a sandal.

    It lies in a plane through the leg's middle at `row` of the front panel, or through the point `ahead` metres in front
    of the ankle and `height` metres over the ground. `tilt` = degrees the plane's front goes up from level (90 = a strap
    square to the foot). `profile` = [[metres along the leg, metres off the skin], ...], from the band's top edge to its
    bottom edge; `jag` roughens the bottom one. `reach` = how far along the leg
    each row of the band looks for skin to clear.
    """
    co, W, bi = ctx['co'], ctx['w'], ctx['bi']
    own = np.flatnonzero(W[:, [bi[f'{n}_{foot}'] for n in ('foot', 'ball', 'calf', 'thigh')]].sum(1) > 0.6)
    p = co[own]
    sole = p[p[:, 2] < p[:, 2].min() + 0.03, :2]
    axis = np.linalg.eigh(np.cov(sole.T))[1][:, -1]
    axis = axis if axis[1] < 0 else -axis  # towards the toes
    if row is None:
        shin = p[np.abs(p[:, 2] - p[:, 2].min() - 0.12) < 0.02, :2].mean(0)
        middle = np.array([*(shin + axis * ahead), p[:, 2].min() + height])
    else:
        z = row_z(cameras()['front'], row)
        middle = np.array([*p[np.abs(p[:, 2] - z) < 0.02, :2].mean(0), z])
    t = np.radians(tilt)
    fore = np.array([*(axis * np.cos(t)), np.sin(t)])
    side = np.array([-axis[1], axis[0], 0])
    up = np.cross(side, fore)
    up = up if up[2] > 0 or (up[2] > -1e-6 and up[:2] @ axis < 0) else -up
    away = p - middle
    reached = np.linalg.norm(away, axis=1) < 0.14
    phi = np.arange(segments) / segments * TAU
    ray = np.stack([np.sin(phi), np.cos(phi)], 1)
    rng = np.random.default_rng(seed)
    grid = []
    for k, (along, off) in enumerate(profile):
        wide = reach
        while True:  # few points at a level: look wider until they go all the way round
            near = reached & (np.abs(away @ up - along) < wide)
            flat = np.stack([away[near] @ side, away[near] @ fore], 1)
            hull = ConvexHull(flat).equations if len(flat) > 5 else np.zeros((1, 3))
            if hull[:, 2].max() < -0.012 or wide > 0.05:
                break
            wide *= 1.3
        toward = ray @ hull[:, :2].T
        far = np.where(toward > 1e-6, -hull[:, 2] / np.maximum(toward, 1e-6), np.inf).min(1) + off
        ragged = rng.uniform(-jag, jag, segments) if k >= len(profile) - 2 else np.zeros(segments)
        grid.append(middle + far[:, None] * (ray[:, :1] * side + ray[:, 1:] * fore) + (along + ragged)[:, None] * up)
    verts = np.array(grid).reshape(-1, 3)
    dist, near = cKDTree(p).query(verts, k=8)
    share = 1 / np.maximum(dist, 0.01) ** 2
    w = (W[own][near] * share[..., None]).sum(1)
    return verts, (len(profile), segments, True), w / w.sum(1, keepdims=True)


def surface_y(points, co, front, reach=0.018):
    """Depth of the foremost (or rearmost) surface at each point's x and z; nan where there is none."""
    found = cKDTree(co[:, [0, 2]]).query_ball_point(points[:, [0, 2]], reach)
    pick = np.min if front else np.max
    middle = co[:, 1].mean()
    out = np.full(len(points), np.nan)
    for i, near in enumerate(found):
        y = co[near, 1]
        y = y[y < middle] if front else y[y > middle]
        if len(y):
            out[i] = pick(y)
    return out


def shawl(ctx, neck, hem, front, side, segments=88, rows=26, squareness=0.8, clearance=0.014, arm_share=0.9, ease=0, arm_follow=None,
          iron=0):
    """A lliclla pinned at the breast: one ring from the collar to the hem, over the shoulders and upper arms.

    `ease` evens the cloth out that many times over the shoulders, where it would cling to the arm's muscles.
    `arm_follow` = [near, far], distances from the middle: from one to the other the cloth passes to the arm under it, which
    otherwise came out behind the hem when it swung back.
    `iron` smooths the finished cloth that many times, its two edges too: they came out ragged on a V neck.
    `neck` is [[degrees from the front, row, distance from the middle, column in the side panel], ...], `hem` is
    [[degrees, row], ...]; `front` and `side` are the cloth's edges, as in `tunic`.
    """
    fc, sc = cameras()['front'], cameras()['side']
    phi = np.arange(segments) / segments * TAU
    s, c = np.sin(phi), -np.cos(phi)
    degrees = np.degrees(np.minimum(phi, TAU - phi))
    (top, off, col), low = table(neck, degrees), table(hem, degrees)[0]
    collar = np.stack([np.sign(s) * off / fc.s, -(col - sc.cx) / sc.s], 1)
    grid = []
    for t in np.linspace(0, 1, rows):
        r = top + (low - top) * t
        left, right = table(front, r)
        back, face = table(side, r)
        x0, x1 = (left - fc.cx) / fc.s, (right - fc.cx) / fc.s
        y0, y1 = -(face - sc.cx) / sc.s, -(back - sc.cx) / sc.s
        x = (x0 + x1) / 2 + (x1 - x0) / 2 * np.sign(s) * np.abs(s) ** squareness
        y = (y0 + y1) / 2 + (y1 - y0) / 2 * np.sign(c) * np.abs(c) ** squareness
        out = np.sin(np.pi / 2 * min(1.0, t / 0.45))  # from the collar out to the shoulders, then down
        flat = collar + (np.stack([x, y], 1) - collar) * out
        grid.append(np.column_stack([flat, row_z(fc, r)]))
    grid = np.array(grid)
    rise = grid[..., 2].copy()
    co, normals, weights = dressed(ctx)
    bi = ctx['bi']
    lower = [i for n, i in bi.items() if n.startswith(('lowerarm', 'hand', 'thumb', 'index', 'middle', 'ring', 'pinky', 'Head'))]
    arms = [i for n, i in bi.items() if n.startswith('upperarm')]
    under = np.flatnonzero((weights[:, lower].sum(1) < 0.3) & (co[:, 2] > row_z(fc, low.max() + 40)))
    held = smoothstep((100 - degrees) / 75)  # at the breast the cloth keeps its height: the pin holds it
    for _ in range(4):
        grid = settle(grid, co[under], normals[under], clearance, (), rounds=3)
        grid[..., 2] += (rise - grid[..., 2]) * held
    for _ in range(ease):
        mean = (np.roll(grid, 1, 1) + np.roll(grid, -1, 1))[1:-1] + grid[:-2] + grid[2:]
        grid[1:-1] += (mean / 4 - grid[1:-1]) * (0.6 * (1 - held))[None, :, None]
        grid = push_out(grid.reshape(-1, 3), co[under], normals[under], clearance * 0.5, limit=0.006, passes=1).reshape(grid.shape)
    verts = push_out(grid.reshape(-1, 3), co[under], normals[under], clearance * 0.8, limit=0.02, passes=2)
    hold = np.tile(held, rows)
    verts[:, 2] += (rise.reshape(-1) - verts[:, 2]) * hold
    lie = surface_y(verts, co[under], front=True) - clearance * 0.7
    verts[:, 1] += np.where(np.isnan(lie), 0, lie - verts[:, 1]) * hold
    for _ in range(4):
        y = verts[:, 1].reshape(rows, segments)
        even = (y * 2 + np.roll(y, 1, 1) + np.roll(y, -1, 1)) / 4
        even[1:-1] = (even[1:-1] * 2 + even[:-2] + even[2:]) / 4
        verts[:, 1] += (even.reshape(-1) - verts[:, 1]) * hold
        lie = surface_y(verts, co[under], front=True) - clearance * 0.7
        verts[:, 1] += np.where(np.isnan(lie), 0, np.minimum(lie - verts[:, 1], 0)) * (hold > 0.05)
    verts = push_out(verts, co[under], normals[under], clearance * 0.5, limit=0.01, passes=2)
    for _ in range(iron):
        grid = verts.reshape(rows, segments, 3)
        round_ = (np.roll(grid, 1, 1) + np.roll(grid, -1, 1)) / 2
        even = round_.copy()
        even[1:-1] = (round_[1:-1] * 2 + grid[:-2] + grid[2:]) / 4
        verts = (grid + (even - grid) * 0.5).reshape(-1, 3)
        verts = push_out(verts, co[under], normals[under], clearance * 0.35, limit=0.004, passes=1)
    if iron:  # the last word is the tunic's: its corners showed through as specks
        verts = push_out(verts, co[under], normals[under], clearance * 0.5, limit=0.01, passes=3)
    ends = verts[-segments:].copy()  # the hem turns in, as on the tunic
    middle = ends[:, :2].mean(0)
    ends[:, :2] = middle + (ends[:, :2] - middle) * 0.975
    verts = np.concatenate([verts, ends + [0, 0, 0.006]])
    dist, near = cKDTree(co[under]).query(verts, k=28)
    share = 1 / np.maximum(dist, 0.03) ** 2
    w = (weights[under][near] * share[..., None]).sum(1)
    w[:, lower] = 0
    if arm_follow:
        sleeve = np.flatnonzero((ctx['w'][:, arms].sum(1) > 0.6) & (ctx['co'][:, 2] > row_z(fc, low.max() + 40)))
        off, by = cKDTree(ctx['co'][sleeve]).query(verts, k=16)
        share = 1 / np.maximum(off, 0.02) ** 2
        arm_w = (ctx['w'][sleeve][by] * share[..., None]).sum(1)
        arm_w[:, lower] = 0
        t = smoothstep((np.abs(verts[:, 0]) * fc.s - arm_follow[0]) / (arm_follow[1] - arm_follow[0]))[:, None]
        w = w / w.sum(1, keepdims=True) * (1 - t) + arm_w / arm_w.sum(1, keepdims=True) * t
        w = w.reshape(rows + 1, segments, -1)
        for _ in range(6):  # no crease where the arm takes over
            w = (w * 2 + np.roll(w, 1, 1) + np.roll(w, -1, 1)) / 4
            w[1:-1] = (w[1:-1] * 2 + w[:-2] + w[2:]) / 4
        w = w.reshape(len(verts), -1)
    held = w[:, arms].sum(1) * (1 - arm_share)  # cloth slides over a raised arm: part of it stays with the trunk
    w[:, arms] *= arm_share
    w[:, bi['spine_03']] += held
    return verts, (rows + 1, segments, True), w / w.sum(1, keepdims=True)


def pin(ctx, center, radius, segments=28, depth=0.012, lean=False, follow=False):
    """The round head of the pin that holds the shawl; `center` is [column, row] in the front panel. `lean` lays it on
    the slope of the breast instead of upright; `follow` moves it with the cloth under it instead of the chest alone."""
    fc = cameras()['front']
    x, z = (center[0] - fc.cx) / fc.s, row_z(fc, center[1])
    co = ctx['cloth'][-1][0]
    near = np.hypot(co[:, 0] - x, co[:, 2] - z) < radius / fc.s * 1.3
    y = co[near][:, 1].min()
    phi = np.arange(segments) / segments * TAU
    grid = [np.stack([x + np.sin(phi) * radius / fc.s * r, np.full(segments, y - depth * d), z + np.cos(phi) * radius / fc.s * r], 1)
            for r, d in ((0.03, 0.75), (0.18, 0.7), (0.22, 0.45), (0.75, 0.55), (0.9, 0.75), (1.0, 0.5), (1.0, -0.6))]
    if lean:
        front = near & (co[:, 1] < y + 0.05)
        slope, level = np.polyfit(co[front][:, 2] - z, co[front][:, 1], 1)
        away = np.array([-1.0, slope]) / np.hypot(1, slope)  # (y, z) out of the cloth
        along = np.array([slope, 1.0]) / np.hypot(1, slope)
        for ring in grid:
            out, up = y - ring[:, 1] + 0.004, ring[:, 2] - z
            ring[:, 1], ring[:, 2] = level + away[0] * out + along[0] * up, z + away[1] * out + along[1] * up
    w = np.zeros((len(grid) * segments, ctx['nb']), np.float32)
    if follow:
        w[:] = ctx['cloth'][-1][2][near].mean(0)
    else:
        w[:, ctx['bi']['spine_03']] = 1
    return np.array(grid).reshape(-1, 3), (len(grid), segments, True), w


def braid(ctx, path, knots=11, segments=14, rows=66):
    """One braid hanging from the nape: `path` is [[row, offset from the middle, column in the side panel, radius], ...];
    a negative offset is his right. Its three strands show as lumps that alternate from side to side."""
    fc, sc = cameras()['front'], cameras()['side']
    row = np.linspace(path[0][0], path[-1][0], rows)
    off, col, radius = table(path, row)
    phi = np.arange(segments) / segments * TAU
    middle = np.stack([off / fc.s, -(col - sc.cx) / sc.s, row_z(fc, row)], 1)
    if ctx['cloth']:  # it hangs over the shawl, not through it
        back = surface_y(middle, ctx['cloth'][-1][0], front=False)
        over = np.maximum(0, np.nan_to_num(back + radius / fc.s * 0.8 - middle[:, 1]))
        for _ in range(25):  # it curves out from the nape
            over[1:-1] = np.maximum(over[1:-1], (over[:-2] + over[2:]) / 2 * 0.985)
        middle[:, 1] += over
    grid = []
    for i, t in enumerate(np.linspace(0, 1, rows)):
        beat = np.abs(np.sin(np.pi * (t * knots + 0.5 * smoothstep(0.5 + np.cos(phi) * 1.2) + 0.12 * np.abs(np.sin(phi)))))
        r = radius[i] / fc.s * (0.8 + 0.3 * beat)
        grid.append(np.stack([middle[i, 0] + r * np.cos(phi), middle[i, 1] + r * 0.85 * np.sin(phi),
                              np.full(segments, middle[i, 2])], 1))
    bi = ctx['bi']
    w = np.zeros((rows * segments, ctx['nb']), np.float32)
    down = np.repeat(smoothstep((row - row[0]) / 45), segments)
    w[:, bi['Head']] = (1 - down) * 0.8
    w[:, bi['neck_01']] = (1 - down) * 0.2
    w[:, bi['spine_03']] = down
    return np.array(grid).reshape(-1, 3), (rows, segments, True), w


def follow(ctx, verts, layer=-1):
    """Skin weights of the garment `layer` under a piece laid on it."""
    under, _, weights = ctx['cloth'][layer] if ctx['cloth'] else coat(ctx)
    dist, near = cKDTree(under).query(verts, k=8)
    share = 1 / np.maximum(dist, 0.01) ** 2
    w = (weights[near] * share[..., None]).sum(1)
    return w / w.sum(1, keepdims=True)


def knot(ctx, center, size, depth=0.024, wraps=2, segments=28, rows=15):
    """The knot of a mantle tied at the breast, a rounded lump with a turn of cloth over it. `center` is [column, row] in
    the front panel and `size` its half width and half height there."""
    fc = cameras()['front']
    x, z = (center[0] - fc.cx) / fc.s, row_z(fc, center[1])
    worn = dressed(ctx)[0]
    y = np.nanmin(surface_y(np.array([[x, 0, z]]), worn, front=True, reach=size[0] / fc.s))
    phi = np.arange(segments) / segments * TAU
    grid = []
    for t in np.linspace(0.03, np.pi - 0.03, rows):
        r = np.sin(t) ** 0.8 * (1 + 0.06 * np.sin(wraps * 2 * t + np.sin(phi) * 1.5))
        grid.append(np.stack([x + size[0] / fc.s * r * np.sin(phi), y - depth * 0.2 - depth * r * np.cos(phi),
                              np.full(segments, z + size[1] / fc.s * np.cos(t))], 1))
    verts = np.array(grid).reshape(-1, 3)
    w = follow(ctx, np.array([[x, y, z]]))
    return verts, (rows, segments, True), np.repeat(w, len(verts), 0)


def tail(ctx, path, thickness=0.009, segments=14, rows=22):
    """One end of a tied mantle, hanging over the clothes built before it. `path` is [[row, column, half width], ...] in
    the front panel, from the knot to the tip."""
    fc = cameras()['front']
    row = np.linspace(path[0][0], path[-1][0], rows)
    col, half = table(path, row)
    x, half, z = (col - fc.cx) / fc.s, half / fc.s, row_z(fc, row)
    lie = surface_y(np.stack([x, x * 0, z], 1), dressed(ctx)[0], front=True)
    lie = np.interp(row, row[~np.isnan(lie)], lie[~np.isnan(lie)]) - thickness * 1.1
    for _ in range(12):
        lie[1:-1] = np.minimum(lie[1:-1], (lie[:-2] + lie[2:]) / 2)
    phi = np.arange(segments) / segments * TAU
    s, c = np.sin(phi), -np.cos(phi)
    plump = thickness * np.clip(half / half.max(), 0.15, 1)
    fold = 1 - 0.35 * np.exp(-((s / 0.25) ** 2)) * (c < 0)  # a crease down the middle
    grid = [np.stack([x[i] + half[i] * s, lie[i] + plump[i] * c * fold, np.full(segments, z[i])], 1) for i in range(rows)]
    verts = np.array(grid).reshape(-1, 3)
    return verts, (rows, segments, True), follow(ctx, verts, 0)


def ear_disc(ctx, center, column, radius, turn=38.0, depth=0.007, segments=32):
    """A gold ear disc at the lobe: `center` is [column, row] in the front panel, `column` its middle in the side panel;
    `turn` is how far its face looks forward from straight out."""
    fc, sc = cameras()['front'], cameras()['side']
    x = (center[0] - fc.cx) / fc.s
    middle = np.array([x, -(column - sc.cx) / sc.s, row_z(fc, center[1])])
    a = np.radians(turn)
    out = np.array([np.sign(x) * np.cos(a), -np.sin(a), 0])
    across = np.array([-out[1], out[0], 0])
    phi = np.arange(segments) / segments * TAU
    r = radius / fc.s
    profile = ((0.03, 1.5), (0.22, 1.35), (0.3, 0.9), (0.62, 0.75), (0.7, 1.0), (0.86, 0.95), (0.97, 0.6), (1.0, 0.1),
               (0.94, -0.6), (0.25, -0.8), (0.2, -2.2))
    grid = [middle + (np.sin(phi)[:, None] * across + np.cos(phi)[:, None] * [0, 0, 1]) * r * k + out * depth * d
            for k, d in profile]
    verts = np.array(grid).reshape(-1, 3)
    w = np.zeros((len(verts), ctx['nb']), np.float32)
    w[:, ctx['bi']['Head']] = 1
    return verts, (len(profile), segments, True), w


def tassel(ctx, path, segments=22, rows=26, strands=11, seed=7):
    """A tassel hanging from the headband: `path` is [[row, column in the front panel, column in the side panel, radius],
    ...]. It ends in uneven threads."""
    fc, sc = cameras()['front'], cameras()['side']
    row = np.linspace(path[0][0], path[-1][0], rows)
    col, back, radius = table(path, row)
    phi = np.arange(segments) / segments * TAU
    t = np.linspace(0, 1, rows)
    jag = np.random.default_rng(seed).uniform(0, 5, segments)
    grid = []
    for i in range(rows):
        r = radius[i] / fc.s * (1 + 0.12 * smoothstep(t[i] * 3) * np.sin(strands * phi))
        grid.append(np.stack([(col[i] - fc.cx) / fc.s + r * np.sin(phi), -(back[i] - sc.cx) / sc.s - r * np.cos(phi),
                              row_z(fc, row[i] - jag * t[i] ** 4)], 1))
    end = grid[-1].copy()
    end[:, :2] = end[:, :2].mean(0) + (end[:, :2] - end[:, :2].mean(0)) * 0.1
    end[:, 2] += 0.006
    verts = np.array(grid + [end]).reshape(-1, 3)
    w = np.zeros((len(verts), ctx['nb']), np.float32)
    w[:, ctx['bi']['Head']] = 1
    return verts, (rows + 1, segments, True), w


def fringe(ctx, top, bottom, half, back, front, span=84.0, strands=34, columns=103, rows=7, depth=0.0035, clearance=0.004,
           power=0.92, seed=11, bend=2.0):
    """A maskapaycha: a row of threads from temple to temple, hanging from the headband built before it.

    `top` and `bottom` are its rows at [the brow, the temples] in the sheet; `half`, `back` and `front` are the headband's.
    `span` = degrees from the brow to each end. It is a flat tube: the outer face from side to side, then the inner one.
    """
    fc, sc = cameras()['front'], cameras()['side']
    u = np.linspace(-1, 1, columns)
    phi = np.radians(span) * u
    s, c = np.sin(phi), -np.cos(phi)
    y0, y1 = -(front - sc.cx) / sc.s, -(back - sc.cx) / sc.s
    middle = np.array([0, (y0 + y1) / 2])
    jag = np.interp((u + 1) / 2 * strands, np.arange(strands + 1), np.random.default_rng(seed).uniform(-1.6, 1.6, strands + 1))
    # between the brow and the temples the rows follow the band's own curve
    fall = (1 - np.abs(c) ** bend) / (1 - np.cos(np.radians(span)) ** bend)
    high, low = (ends[0] + (ends[1] - ends[0]) * fall for ends in (top, bottom))
    sheet = []
    for t in np.linspace(0, 1, rows):
        row = high + (low - high) * t + jag * t**4
        x = half / fc.s * np.sign(s) * np.abs(s) ** power
        y = middle[1] + (y1 - y0) / 2 * np.sign(c) * np.abs(c) ** power
        sheet.append(np.stack([x, y, (fc.by - row) / fc.s], 1))
    sheet = np.array(sheet)
    out = sheet[..., :2] - middle
    reach = np.linalg.norm(out, axis=2)
    ray = out / reach[..., None]
    worn = np.concatenate([ctx['co'][ctx['head']], ctx['hair']]) if 'hair' in ctx else ctx['co'][ctx['head']]
    flat = worn[:, :2] - middle
    turn, far = np.arctan2(flat[:, 0], -flat[:, 1]), np.linalg.norm(flat, axis=1)
    near = cKDTree(np.column_stack([turn * 0.1, worn[:, 2]])).query_ball_point(
        np.column_stack([np.tile(phi, rows) * 0.1, sheet[..., 2].ravel()]), 0.009)
    lie = np.array([far[k].max() if len(k) else 0 for k in near]).reshape(rows, columns) + clearance
    reach = np.maximum(reach, lie)
    for _ in range(6):  # threads hang straight from what holds them out furthest
        reach[1:] = np.maximum(reach[1:], reach[:-1] - 0.0012)
        reach[:, 1:-1] = np.maximum(reach[:, 1:-1], (reach[:, :-2] + reach[:, 2:]) / 2)
    thread = np.abs(np.sin(np.pi * strands * (u + 1) / 2)) ** 0.6
    grid = []
    for i in range(rows):
        lift = depth * (0.25 + 0.75 * thread) * (0.6 if i in (0, rows - 1) else 1)
        faces = [np.column_stack([middle + ray[i] * (reach[i] + d)[:, None], sheet[i, :, 2]]) for d in (lift, -0.4 * depth + 0 * lift)]
        grid.append(np.concatenate([faces[0], faces[1][::-1]]))
    end = (grid[-1] + grid[-1][::-1]) / 2  # the threads' ends close
    verts = np.array(grid + [end + [0, 0, -0.001]]).reshape(-1, 3)
    w = np.zeros((len(verts), ctx['nb']), np.float32)
    w[:, ctx['bi']['Head']] = 1
    return verts, (rows + 1, 2 * columns, True), w


BUILDERS = {'tunic': tunic, 'mane': mane, 'headband': headband, 'turban': turban, 'sash': sash, 'shawl': shawl, 'pin': pin, 'braid': braid,
            'knot': knot, 'tail': tail, 'ear_disc': ear_disc, 'tassel': tassel, 'sleeve': sleeve, 'shoe': shoe, 'fringe': fringe, 'wrap': wrap,
            'skirt': skirt, 'collar': collar, 'board': board, 'epaulette': epaulette}
CLOTH = ('tunic', 'sash', 'shawl', 'sleeve')


def build(spec, ctx):
    """(name, verts, faces, weights, corner params, grid shape) for one config `garments` entry."""
    args = {k: v for k, v in spec.items() if k not in ('type', 'name')}
    verts, (rows, cols, closed, *cut), w = BUILDERS[spec['type']](ctx, **args)
    faces = ring_faces(rows, cols, closed, *cut)
    if spec['type'] in CLOTH:
        tris = np.concatenate([faces[:, [0, 1, 2]], faces[:, [0, 2, 3]]])
        normals = vertex_normals(verts, tris)
        middle = verts[:, :2].mean(0)
        if (normals[:, :2] * (verts[:, :2] - middle)).sum() < 0:
            normals = -normals
        ctx['cloth'].append((verts, normals, w))
    return (
        spec.get('name', spec['type']),
        verts.astype(np.float32),
        faces,
        w.astype(np.float32),
        grid_params(rows, cols, closed, *cut),
        (rows, cols),
    )
