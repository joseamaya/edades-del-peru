"""Stage C: the fitted body, its hair cap and the config's garments as one mesh (quads kept for the unwrap)."""

import os
import sys

import numpy as np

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
    pieces = [('body', co, body_polys, W)]
    if not any(spec['type'] == 'mane' for spec in CFG.get('garments', [])):
        pieces.append(('haircap', hco, hair_polys, b['hw']))
    ctx = dict(co=co, normals=closeup.vertex_normals(co, b['tris']), w=W, bi=bi, nb=nb, core=core, head=head_sel, cloth=[])
    for spec in CFG.get('garments', []):
        if spec['type'] in closeup.BUILDERS:
            pieces.append(closeup.build(spec, ctx))
            continue
        pieces.append(build_garment(spec, co, masks, bi, nb, core, co[head_sel], W))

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
