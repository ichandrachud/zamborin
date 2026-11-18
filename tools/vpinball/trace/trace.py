import json, math, numpy as np
from PIL import Image, ImageDraw
from collections import deque, defaultdict
im=Image.open('drawing.webp').convert('L'); g=np.asarray(im).astype(int); H,W=g.shape
lab=np.load('lab.npy')
# classify components (threshold 245 labels)
info={}
for i in range(1,lab.max()+1):
    ys,xs=np.nonzero(lab==i)
    if len(ys)==0: continue
    info[i]=dict(n=len(ys),x0=xs.min(),y0=ys.min(),w=xs.max()-xs.min()+1,h=ys.max()-ys.min()+1,mean=g[ys,xs].mean(),ys=ys,xs=xs)
flip=[i for i,c in info.items() if c['mean']<185 and c['n']>700]
arrow=[i for i,c in info.items() if c['mean']<80 and c['n']>100]
ball=[i for i,c in info.items() if 195<c['mean']<212 and c['n']>400 and c['w']<30]
# ring components: lie within the four hole boxes
HB=[(142,1382,48,49),(204,1429,49,49),(196,1702,48,48),(145,1727,48,48)]
def inbox(c,b,pad=2): return c['x0']>=b[0]-pad and c['y0']>=b[1]-pad and c['x0']+c['w']<=b[0]+b[2]+pad and c['y0']+c['h']<=b[1]+b[3]+pad
ring=[i for i,c in info.items() if any(inbox(c,b) for b in HB)]
excl=set(flip+arrow+ball+ring)
print('flippers',len(flip),'arrow',arrow,'ball',ball,'ring comps',len(ring))
barrier=(g<245)&~np.isin(lab,list(excl))
def dil(m,r):
    o=m.copy()
    for dy in range(-r,r+1):
        for dx in range(-r,r+1):
            if dx*dx+dy*dy>r*r+r: continue
            o|=np.roll(np.roll(m,dy,0),dx,1)
    return o
R=3
bd=dil(barrier,R)
fill=np.zeros_like(barrier); q=deque([(1850,366)]); fill[1850,366]=True
while q:
    y,x=q.popleft()
    for yy,xx in ((y+1,x),(y-1,x),(y,x+1),(y,x-1)):
        if 0<=yy<H and 0<=xx<W and not bd[yy,xx] and not fill[yy,xx]:
            fill[yy,xx]=True; q.append((yy,xx))
ys,xs=np.nonzero(fill)
print('fill px',fill.sum(),'bbox',xs.min(),ys.min(),xs.max(),ys.max(),'touches border',bool(fill[0].any() or fill[-1].any() or fill[:,0].any() or fill[:,-1].any()))
reg=dil(fill,R)&~barrier | fill
reg=dil(fill,R)
np.save('region.npy',reg)
# flipper geometry by PCA
fl=[]
for i in flip:
    c=info[i]; P=np.stack([c['xs'],c['ys']],1).astype(float)+0.5
    m=P.mean(0); U,S,Vt=np.linalg.svd(P-m,full_matrices=False); ax=Vt[0]
    t=(P-m)@ax; nrm=np.array([-ax[1],ax[0]]); s=(P-m)@nrm
    lo,hi=t.min(),t.max()
    def width(a,b):
        sel=(t>=a)&(t<=b); return s[sel].max()-s[sel].min() if sel.any() else 0
    wlo=width(lo,lo+8); whi=width(hi-8,hi)
    if wlo<whi: ax=-ax; t=-t; lo,hi=-hi,-lo; wlo,whi=whi,wlo
    # pivot end at t=lo side. circle radii
    r1=width(lo+3,lo+12)/2; r2=width(hi-10,hi-3)/2
    piv=m+ax*(lo+r1); tip=m+ax*(hi-r2)
    fl.append(dict(id=i,px=round(piv[0],1),py=round(piv[1],1),tx=round(tip[0],1),ty=round(tip[1],1),r1=round(r1,1),r2=round(r2,1)))
fl.sort(key=lambda f:-f['py'])
for f in fl: print(f)
c=info[ball[0]]; print('ball',(c['xs'].mean()+.5,c['ys'].mean()+.5),'r',c['w']/2)
c=info[arrow[0]]; print('arrow centroid',(c['xs'].mean()+.5,c['ys'].mean()+.5), 'bbox',c['x0'],c['y0'],c['w'],c['h'])
json.dump(dict(flippers=fl),open('flippers.json','w'))
