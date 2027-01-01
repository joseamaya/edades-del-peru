"""Stage C: the fitted body, its hair cap and the config's garments as one mesh (quads kept for the unwrap)."""

import os
import sys

import numpy as np
from scipy.spatial import cKDTree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from calib import cameras  # noqa: E402
from config import CFG, WORK as D  # noqa: E402
import closeup  # noqa: E402
from extras import build_garment  # noqa: E402

ARM_BONES = ('upperarm', 'lowerarm', 'hand', 'thumb', 'index', 'middle', 'ring', 'pinky')


def polys_of(counts, loops):
    out, i = [], 0
    for c in counts:
        out.append(list(loops[i:i + c]))
        i += c
    return out


def drop_under(pieces, cover, margin, arm_margin, arm_cols, reach=0.07):
    """Drop the faces of the body and its tunic that lie under the piece `cover`, further than `margin` from its collar
    and its hem: no clip can push through a mantle what is not there. The arms, which swing back against the cloth, go
    nearer to its hem (`arm_margin`)."""
    names = [p[0] for p in pieces]
    cloth, (rows, cols) = pieces[names.index(cover)][1], pieces[names.index(cover)][5]
    from_edge = cKDTree(np.concatenate([cloth[:cols], cloth[-cols:]])).query(cloth)[0]
    out = []
    for name, co, faces, w, *grid in pieces:
        if name in names[: names.index(cover)]:
            dist, near = cKDTree(cloth).query(co)
            arm = w[:, arm_cols].sum(1) > 0.35
            under = (dist < np.where(arm, reach + 0.04, reach)) & (from_edge[near] > np.where(arm, arm_margin, margin))
            keep = np.array([not under[list(f)].all() for f in faces])
            if grid:
                corner = np.repeat(keep, [len(f) for f in faces])
                grid = [np.asarray(grid[0]).reshape(-1, 2)[corner], *grid[1:]]
            faces = [f for f, k in zip(faces, keep) if k]
        out.append((name, co, faces, w, *grid))
    return out


def main():
    b = np.load(D + 'stage_b.npz')
    masks = np.load(D + 'masks.npz')
    names = list(b['bone_names'])
    bi = {n: i for i, n in enumerate(names)}
    nb = len(names)
    co, W = b['co'], b['w']
    head_sel = W[:, bi['Head']] > 0.5

    hco = b['hco'].copy()
    # flatten a top knot of the base hair cap: long loose hair lies flat on the skull
    flat = CFG.get('hair_cap_flatten')
    if flat is not None:
        skin_top = co[head_sel][:, 2].max()
        over = hco[:, 2] > skin_top + flat
        hco[over, 2] = skin_top + flat + (hco[over, 2] - skin_top - flat) * 0.25
    # hair gathered up (a bun, a knot): drop the locks the base cap hangs beside the face and the neck; the
    # skull under them is painted from the sheet
    hair_polys = polys_of(b['hpolys'], b['hloops'])
    cut = CFG.get('hair_cap_cut')
    if cut is not None:
        floor = co[head_sel][:, 2].max() - cut
        hair_polys = [f for f in hair_polys if hco[f, 2].min() > floor]
    arm_bones = [i for n, i in bi.items() if n.startswith(ARM_BONES)]
    core = W[:, arm_bones].sum(1) < 0.2  # the body without its arms: garments wrap this
    body_polys = polys_of(b['polys'], b['loops'])
    # a long closed skirt: drop the hips and legs it hides (sheet rows), so no clip can push them through it
    hidden = CFG.get('hide_body_rows')
    if hidden is not None:
        cam = cameras()['front']
        z_hi, z_lo = ((cam.by - row) / cam.s for row in hidden)
        under = core & (co[:, 2] < z_hi) & (co[:, 2] > z_lo)
        body_polys = [f for f in body_polys if not under[f].all()]
    # the same for the tops of the arms under a shawl: a raised arm came out through it
    sleeves = CFG.get('hide_arm_rows')
    if sleeves is not None:
        cam = cameras()['front']
        z_hi, z_lo = ((cam.by - row) / cam.s for row in sleeves)
        under = ~core & ~head_sel & (co[:, 2] < z_hi) & (co[:, 2] > z_lo)
        body_polys = [f for f in body_polys if not under[f].all()]
    if 'hide_seat' in CFG:  # the back and the sides under a coat's skirt, which a step pushed through the cloth
        rule, cam = CFG['hide_seat'], cameras()['front']
        z_hi, z_lo = ((cam.by - row) / cam.s for row in rule['rows'])
        under = core & (co[:, 2] < z_hi) & (co[:, 2] > z_lo)
        under &= (co[:, 1] > rule['behind']) | (np.abs(co[:, 0]) > rule['outside'])
        body_polys = [f for f in body_polys if not under[f].all()]
    if 'hide_feet_row' in CFG:  # the feet inside closed shoes
        cam = cameras()['front']
        under = co[:, 2] < (cam.by - CFG['hide_feet_row']) / cam.s
        body_polys = [f for f in body_polys if not under[f].all()]
    pieces = [('body', co, body_polys, W)]
    if not any(spec['type'] == 'mane' for spec in CFG.get('garments', [])):
        pieces.append(('haircap', hco, hair_polys, b['hw']))
    ctx = dict(co=co, normals=closeup.vertex_normals(co, b['tris']), w=W, bi=bi, nb=nb, core=core, head=head_sel, cloth=[])
    for spec in CFG.get('garments', []):
        if spec['type'] in closeup.BUILDERS:
            pieces.append(closeup.build(spec, ctx))
            continue
        pieces.append(build_garment(spec, co, masks, bi, nb, core, co[head_sel], W))

    if 'hide_under' in CFG:
        rule = CFG['hide_under']
        pieces = drop_under(pieces, rule['piece'], rule['margin'], rule.get('arm_margin', rule['margin']), arm_bones)

    allc, allp, allw, pid, params, off = [], [], [], [], [], 0
    for k, (name, c, faces, w, *grid) in enumerate(pieces):
        faces = [list(f) for f in faces]
        # grid pieces carry (u, v) per face corner, for their own unwrap and the cloth's picture
        params.append(grid[0].reshape(-1, 2) if grid else np.full((sum(map(len, faces)), 2), np.nan, np.float32))
        allc.append(c)
        allp += [[i + off for i in f] for f in faces]
        allw.append(w)
        pid += [k] * len(c)
        off += len(c)
        print('PIECE', name, len(c), 'verts', len(faces), 'faces')
    tris = np.array([[f[0], f[j], f[j + 1]] for f in allp for j in range(1, len(f) - 1)])
    out = dict(b)
    out.update(
        co=np.concatenate(allc).astype(np.float32),
        tris=tris.astype(np.int32),
        w=np.concatenate(allw).astype(np.float32),
        piece=np.array(pid, np.int32),
        pcount=np.array([len(f) for f in allp], np.int32),
        ploops=np.array([i for f in allp for i in f], np.int32),
        pparams=np.concatenate(params).astype(np.float32),
        grids=np.array([p[5] if len(p) > 5 else (0, 0) for p in pieces], np.int32),
        piece_names=np.array([p[0] for p in pieces]),
    )
    np.savez_compressed(D + 'stage_c.npz', **out)


if __name__ == '__main__':
    main()
