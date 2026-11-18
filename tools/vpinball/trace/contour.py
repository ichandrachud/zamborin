import json, math, numpy as np
from PIL import Image, ImageDraw
reg=np.load('region.npy').astype(np.uint8); H,W=reg.shape
a=reg[:-1,:-1]; b=reg[:-1,1:]; c=reg[1:,1:]; d=reg[1:,:-1]
case=a*8+b*4+c*2+d
iy,ix=np.nonzero((case>0)&(case<15))
T=lambda i,j:(j+1.0,i+0.5); Rr=lambda i,j:(j+1.5,i+1.0); B=lambda i,j:(j+1.0,i+1.5); L=lambda i,j:(j+0.5,i+1.0)
tab={1:[(L,B)],2:[(B,Rr)],3:[(L,Rr)],4:[(T,Rr)],5:[(L,T),(B,Rr)],6:[(T,B)],7:[(L,T)],8:[(L,T)],9:[(T,B)],10:[(T,Rr),(L,B)],11:[(T,Rr)],12:[(L,Rr)],13:[(B,Rr)],14:[(L,B)]}
adj={}
for i,j in zip(iy,ix):
    for p,q in tab[int(case[i,j])]:
        P=p(i,j);Q=q(i,j)
        adj.setdefault(P,[]).append(Q); adj.setdefault(Q,[]).append(P)
seen=set(); loops=[]
for s in list(adj):
    if s in seen: continue
    loop=[s]; seen.add(s); prev=None; cur=s
    while True:
        nx=[n for n in adj[cur] if n!=prev and n not in seen]
        if not nx: break
        prev,cur=cur,nx[0]; seen.add(cur); loop.append(cur)
    loops.append(loop)
def rdp(pts,eps):
    if len(pts)<3: return pts
    a=np.array(pts[0]);b=np.array(pts[-1]);ab=b-a;n=np.hypot(*ab)
    P=np.array(pts[1:-1])
    if n<1e-9: dd=np.hypot(*(P-a).T)
    else: dd=np.abs(np.cross(ab,P-a))/n
    k=int(dd.argmax())
    if dd[k]>eps:
        return rdp(pts[:k+2],eps)[:-1]+rdp(pts[k+1:],eps)
    return [pts[0],pts[-1]]
import sys; sys.setrecursionlimit(100000)
out=[]
for lp in loops:
    if len(lp)<20: continue
    # split closed loop at farthest point for rdp
    arr=np.array(lp); k=int(np.hypot(*(arr-arr[0]).T).argmax())
    s1=rdp(lp[:k+1],1.0); s2=rdp(lp[k:]+[lp[0]],1.0)
    poly=s1[:-1]+s2[:-1]
    area=0.5*sum(poly[i][0]*poly[(i+1)%len(poly)][1]-poly[(i+1)%len(poly)][0]*poly[i][1] for i in range(len(poly)))
    xs=[p[0] for p in poly]; ys=[p[1] for p in poly]
    out.append(dict(n=len(poly),area=area,bbox=(min(xs),min(ys),max(xs),max(ys)),pts=[[round(x,1),round(y,1)] for x,y in poly]))
out.sort(key=lambda o:-abs(o['area']))
for o in out: print(o['n'],round(o['area']),[round(v) for v in o['bbox']])
json.dump(out,open('loops.json','w'))
