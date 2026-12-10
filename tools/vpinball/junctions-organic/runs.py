# THE LONGEST STRAIGHT RUN (junction-organic v2, 2026-12-10): the longest straight horizontal edge in the picture, in pixels,
# per column band, across the WHOLE width (walls included). seam.py looks at columns 100-680 only and averages each row over all
# of them, so a line 40-60 px long between two objects, or at the walls, does not move it: v1 passed seam at 0.90 with them.
#   edge     at row r, column c: the colour (CIE Lab) of rows r-4..r-1 against rows r+1..r+4 over T (dE76), and the row the
#            local peak of that change (one edge, one row); and the change must PERSIST: rows r-10..r against rows r+30..r+40
#            also over T (a surface that gives way to another and stays changed; a tile's grout, a stripe, a lamp's rim do not)
#   run      in one row, the most columns in a row with an edge in rows r-1..r+1 (a straight horizontal line, held to 1 px)
#   painted  a run no longer than 70 px (a label's size) found in the same place (row within 2, 80 % overlap) in today's
#            picture AND in today's with the bar carved out is the rooms' own painting (a label, a lane guide, the capsule's
#            band): neither the bar nor the bare join. Listed, not counted.
#   per band the width in six bands of 130 px; in each, the longest counted run in the join's rows (a run is counted in every
#            band it touches, at its full length)
# FAILS where a band's longest counted run is over LIMIT px (40: about two-thirds of the ball's width, 30 units, at the join).
# Checks of the check: today's bar must fail; v1's flanks must fail (the coordinator's seams, 2026-12-10: right of the chair,
# the walls' steps); a band of the same rows inside the gym's own floor, 300 rows lower, must pass.
import sys, json
import numpy as np
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import seam

T, LIMIT, MINRUN, PAINTED_MAX = 14.0, 40, 20, 70
BANDS = [(i * 130, (i + 1) * 130) for i in range(6)]

def labfull(path):
    c0, c1 = seam.C0, seam.C1; seam.C0, seam.C1 = 0, None
    try: return seam.lab(path)
    finally: seam.C0, seam.C1 = c0, c1

def edges(LAB, W=4, G=30, W2=10):
    n = LAB.shape[0]; cs = np.cumsum(np.concatenate([np.zeros((1,) + LAB.shape[1:]), LAB], 0), 0)
    m = lambda a, b: (cs[b] - cs[a]) / (b - a)
    D = np.zeros(LAB.shape[:2]); P = np.zeros(LAB.shape[:2])
    for r in range(W2 + 1, n - G - W2 - 2):
        D[r] = np.sqrt(((m(r - W, r) - m(r + 1, r + 1 + W)) ** 2).sum(-1)); P[r] = np.sqrt(((m(r - W2, r) - m(r + G, r + G + W2)) ** 2).sum(-1))
    return (D > T) & (D >= np.roll(D, 1, 0)) & (D >= np.roll(D, -1, 0)) & (P > T)

def allruns(E, rows):
    out = []
    for r in rows:
        e = np.append(E[r - 1] | E[r] | E[r + 1], False); run = 0
        for i, v in enumerate(e):
            if v: run += 1
            else:
                if run >= MINRUN: out.append((run, r, i - run))
                run = 0
    return out

def same(a, B):
    for b in B:
        if abs(a[1] - b[1]) <= 2:
            ov = min(a[2] + a[0], b[2] + b[0]) - max(a[2], b[2])
            if ov >= 0.8 * min(a[0], b[0]): return True
    return False

def measure(path, band, today=None, carved=None, excl=None):
    rows = range(band[0], band[1] + 1)
    R = allruns(edges(labfull(path)), rows)
    painted = []
    if today and carved:
        Rt = allruns(edges(labfull(today)), rows); Rc = allruns(edges(labfull(carved)), rows)
        painted = [q for q in R if q[0] <= PAINTED_MAX and same(q, Rt) and same(q, Rc)]
    C = [q for q in R if q not in painted]
    out = []
    for c0, c1 in BANDS:
        inb = [q for q in C if q[2] < c1 and q[2] + q[0] > c0]; best = max(inb) if inb else (0, None, None)
        out.append(dict(cols=[c0, c1], run=best[0], row=best[1], x=best[2], verdict='FAIL' if best[0] > LIMIT else 'pass'))
    worst = max(C) if C else (0, None, None)
    pk = sorted(set(painted), reverse=True)
    return dict(bands=out, worst=worst[0], worst_at=[worst[2], worst[1]], verdict='FAIL' if worst[0] > LIMIT else 'pass',
                painted=[dict(run=q[0], row=q[1], x=q[2]) for q in pk[:6]], longest=[dict(run=q[0], row=q[1], x=q[2]) for q in sorted(C, reverse=True)[:6]])

def windows(path, wins):
    # the coordinator's named places: the longest run (painted or not) inside each window (x0, x1, row0, row1)
    E = edges(labfull(path)); out = {}
    for name, (x0, x1, r0, r1) in wins.items():
        R = [q for q in allruns(E[:, x0:x1], range(r0, r1 + 1))]
        out[name] = max(R)[0] if R else 0
    return out
