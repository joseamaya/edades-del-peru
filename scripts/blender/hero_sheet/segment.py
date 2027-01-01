"""Figure masks for the four panels of the reference sheet (front, side, back, face close-up).

The sheet's background is a soft gradient: a blurred estimate of it, taken around a loose first
mask, separates the figures; small holes are filled (but not the gap between the legs) and the floor
shadow is cut away.
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import CFG, SHEET, WORK as D  # noqa: E402

import numpy as np
from PIL import Image
from scipy import ndimage as ndi
im=np.asarray(Image.open(SHEET).convert('RGB')).astype(np.float32)/255
H,W,_=im.shape
# smooth background estimate: blur of the image with figures masked by a loose first pass
chroma=im.max(2)-im.min(2); val=im.mean(2)
band=CFG['sheet'].get('background_band')
if band is None:
    loose=(chroma>0.06)|(val<0.2)|(val>0.55)  # a mid-grey background
else:
    # any background tone: far from the sheet border's median value
    border=np.concatenate([val[:8].ravel(),val[-8:].ravel(),val[:,:8].ravel(),val[:,-8:].ravel()])
    loose=(chroma>0.06)|(np.abs(val-np.median(border))>band)
loose=ndi.binary_dilation(loose,iterations=6)
bgimg=im.copy()
w=(~loose).astype(np.float32)
num=np.stack([ndi.gaussian_filter(im[...,c]*w,40) for c in range(3)],-1)
den=ndi.gaussian_filter(w,40)[...,None]+1e-6
bg=num/den
diff=np.sqrt(((im-bg)**2).sum(2))
VIEWS={k:tuple(v) for k,v in CFG['sheet']['panels'].items()}
masks={}
for k,(a,b) in VIEWS.items():
    m=np.zeros((H,W),bool)
    sub=(diff[:,a:b]>0.075)|(chroma[:,a:b]>0.07)
    sub=ndi.binary_opening(sub,iterations=1)
    sub=ndi.binary_closing(sub,iterations=4)
    # white breeches fade into the light background: [top, bottom, reach] closes the figure harder on those rows
    if 'close_rows' in CFG['sheet']:
        r0,r1,reach=CFG['sheet']['close_rows']
        sub[r0:r1]|=ndi.binary_closing(np.pad(sub[r0:r1],reach),structure=np.ones((3,3),bool),iterations=reach)[reach:-reach,reach:-reach]
    filled=ndi.binary_fill_holes(sub)
    holes=filled&~sub
    hl,hn=ndi.label(holes); hs=ndi.sum(holes,hl,range(1,hn+1))
    sub=sub|np.isin(hl,1+np.where(hs<CFG['sheet'].get('hole_px',1500))[0])
    if 'hole_px' in CFG['sheet']:  # the closing bridged the narrow gap under the arm: what is plain background is not figure
        plain=ndi.binary_opening((diff[:,a:b]<0.045)&(chroma[:,a:b]<0.04),iterations=1)
        if 'close_rows' in CFG['sheet']: plain[CFG['sheet']['close_rows'][0]-60:]=False
        sub&=~ndi.binary_dilation(plain,iterations=1)
    # floor shadow: neutral grey near the feet that is neither the dark shoe nor the white stocking
    floor=np.zeros_like(sub); floor[CFG['sheet']['floor_row']:]=True
    v=val[:,a:b]; c=chroma[:,a:b]
    shadow=floor&(c<0.06)&(v>0.2)&(v<0.5)&(diff[:,a:b]<0.16)
    sub=sub&~shadow
    sub=ndi.binary_opening(sub,iterations=2)
    lab,n=ndi.label(sub); sizes=ndi.sum(sub,lab,range(1,n+1))
    sub=lab==(1+np.argmax(sizes))
    m[:,a:b]=sub; masks[k]=m
    rows=np.where(m.any(1))[0]; cols=np.where(m.any(0))[0]
    print(k,'x',cols.min(),cols.max(),'y',rows.min(),rows.max(),'area',m.sum())
np.savez_compressed(D + 'masks.npz',**masks)
