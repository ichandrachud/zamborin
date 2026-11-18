import sys, numpy as np
from PIL import Image
from collections import deque
D=sys.argv[1]
im=Image.open(D+'/drawing.webp').convert('L'); g=np.asarray(im).astype(int)
H,W=g.shape
def label(mask):
    lab=np.zeros(mask.shape,int); n=0
    ys,xs=np.nonzero(mask)
    for y0,x0 in zip(ys,xs):
        if lab[y0,x0]: continue
        n+=1; q=deque([(y0,x0)]); lab[y0,x0]=n
        while q:
            y,x=q.popleft()
            for dy in (-1,0,1):
                for dx in (-1,0,1):
                    yy,xx=y+dy,x+dx
                    if 0<=yy<H and 0<=xx<W and mask[yy,xx] and not lab[yy,xx]:
                        lab[yy,xx]=n; q.append((yy,xx))
    return lab,n
mask=g<245
lab,n=label(mask)
np.save(D+'/lab.npy',lab)
rows=[]
for i in range(1,n+1):
    ys,xs=np.nonzero(lab==i)
    if len(ys)<4: continue
    bw=xs.max()-xs.min()+1; bh=ys.max()-ys.min()+1
    rows.append((i,len(ys),xs.min(),ys.min(),bw,bh,round(g[ys,xs].mean()),round(len(ys)/(bw*bh),2)))
rows.sort(key=lambda r:r[3])
print('n comps',n,'kept',len(rows))
for r in rows: print(r)
