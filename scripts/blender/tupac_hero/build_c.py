import os
import sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from extras import hair, sash_tail, skirt
from paths import WORK as D  # noqa: E402
b = np.load(D + 'stage_b.npz')
masks = np.load(D + 'masks.npz')
names = list(b['bone_names']); bi = {n: i for i, n in enumerate(names)}; nb = len(names)
co, tris, W = b['co'], b['tris'], b['w']
head_sel = W[:, bi['Head']] > 0.5
def polys_of(counts, loops):
    out, i = [], 0
    for c in counts:
        out.append(list(loops[i:i + c])); i += c
    return out

hco = b['hco'].copy()
# flatten the base hair's top knot: the sheet's hair lies flat under the headband
skin_top = co[W[:, bi['Head']] > 0.5][:, 2].max()
over = hco[:, 2] > skin_top + 0.012
hco[over, 2] = skin_top + 0.012 + (hco[over, 2] - skin_top - 0.012) * 0.25
pieces = [('body', co, polys_of(b['polys'], b['loops']), W), ('haircap', hco, polys_of(b['hpolys'], b['hloops']), b['hw'])]
arm_bones = [i for n, i in bi.items() if n.startswith(('upperarm', 'lowerarm', 'hand', 'thumb', 'index', 'middle', 'ring', 'pinky'))]
core = W[:, arm_bones].sum(1) < 0.2
pieces.append(('skirt',) + skirt(co, masks, bi, nb, core))
pieces.append(('sash',) + sash_tail(co, bi, nb))
pieces.append(('hair',) + hair(co, co[head_sel], masks, bi, nb))
allc, allp, allw, pid, off = [], [], [], [], 0
for k, (name, c, faces, w) in enumerate(pieces):
    faces = [list(f) for f in faces]
    allc.append(c); allp += [[i + off for i in f] for f in faces]; allw.append(w); pid += [k] * len(c); off += len(c)
    print('PIECE', name, len(c), 'verts', len(faces), 'faces')
allt = [np.array([[f[0], f[j], f[j + 1]] for f in allp for j in range(1, len(f) - 1)])]
pcount = np.array([len(f) for f in allp], np.int32)
ploops = np.array([i for f in allp for i in f], np.int32)
out = dict(b)
out.update(co=np.concatenate(allc).astype(np.float32), tris=np.concatenate(allt).astype(np.int32),
           w=np.concatenate(allw).astype(np.float32), piece=np.array(pid, np.int32), pcount=pcount, ploops=ploops,
           piece_names=np.array([p[0] for p in pieces]))
np.savez_compressed(D + 'stage_c.npz', **out)
