# Writes level.json: the traced walls and flippers, the holes, the start and
# exit, then ONE patch that makes the drawing play as pinball (below).
import json, math
loops=json.load(open('loops.json')); fl=json.load(open('flippers.json'))['flippers']
r=lambda v: round(v*2)/2
walls=[[ [r(x),r(y)] for x,y in o['pts']] for o in loops]
F=[]
for f in fl:
    side='L' if f['tx']-f['px']>0 else 'R'
    F.append([r(f['px']),r(f['py']),r(f['tx']),r(f['ty']),r(f['r1']),r(f['r2']),side])

# ---- PATCH: a guide from the wall onto each flipper (2026-11-18) ----
# In the drawing every flipper sits 3-16 px off its wall. A ball rolling down
# the wall above a flipper then comes to rest in the crook between wall and
# pivot, for ever (the bots found it at the bottom pair and at the right
# flipper by the third room). On a real table the wall runs ONTO the flipper.
# So for each flipper with wall above its pivot: walk up the wall from
# the point nearest the pivot (50 px) and add a straight guide from there to the top of
# the pivot. The crook behind the guide is too narrow for the ball to enter.
R=12.5
def nearest(p):
    best=None
    for li,loop in enumerate(walls):
        n=len(loop)
        for i in range(n):
            a=loop[i]; b=loop[(i+1)%n]; dx,dy=b[0]-a[0],b[1]-a[1]
            t=max(0,min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy or 1)))
            q=(a[0]+t*dx,a[1]+t*dy); d=math.hypot(p[0]-q[0],p[1]-q[1])
            if best is None or d<best[0]: best=(d,li,i,t,q)
    return best
def walk(li,i,t,dist,direction):
    loop=walls[li]; n=len(loop)
    a=loop[i]; b=loop[(i+1)%n]
    cur=(a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]))
    k=i+1 if direction>0 else i
    left=dist
    while True:
        nxt=loop[k%n]; seg=math.hypot(nxt[0]-cur[0],nxt[1]-cur[1])
        if seg>=left:
            f=left/seg if seg else 0; return (cur[0]+f*(nxt[0]-cur[0]),cur[1]+f*(nxt[1]-cur[1]))
        left-=seg; cur=nxt; k+=direction
guides=[]
for f in F:
    px,py,tx,ty,r1,r2,side=f
    ax,ay=(tx-px),(ty-py); L_=math.hypot(ax,ay); ax/=L_; ay/=L_
    if abs(ax)<0.5: up=(0.0,-1.0)
    else:
        up=(-ay,ax) if ax<0 else (ay,-ax)
        if up[1]>0: up=(-up[0],-up[1])
    T=(px+r1*up[0], py+r1*up[1]-1.5)
    d,li,i,t,q=nearest((px,py))
    # walk up the wall 50 px, further (to 150) where the wall is shallow, until
    # the guide's start is clearly above the pivot top
    W=None
    for dist in range(50,151,10):
        c=min([walk(li,i,t,dist,+1),walk(li,i,t,dist,-1)],key=lambda c:c[1])
        if c[1] < T[1]-8: W=c; break
    if W is not None and d-r1 < 2*R:
        guides.append([[r(W[0]),r(W[1])],[r(T[0]),r(T[1])],[px,py],[r(q[0]),r(q[1])]])   # guide W->T; W,T,pivot,Q is the filled block behind it
print('guides',len(guides))
L=dict(
  src='Owner drawing 2026-11-17, traced by tools/vpinball/trace (682 x 2000 px; the ball is 25 px)',
  walls=walls, guides=guides, flippers=F,
  # the four double rings are POP BUMPERS (owner, 2026-11-18; first read as holes)
  bumpers=[[165.5,1406],[228.5,1453.5],[220,1726],[169,1751]], holes=[],
  start=[366.5,1898], arrow=[447,200], arrowTri=[[435.5,195.5],[456.5,191.5],[450.5,211.5]],
  mouth=[[458,156],[490,197]], drainY=1897, bounds=[21,90,654,1940])
s=json.dumps(L,separators=(',',':'))
open('level.json','w').write(s); print(len(s),'bytes')
