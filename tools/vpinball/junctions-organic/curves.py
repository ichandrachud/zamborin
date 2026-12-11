# curves.py: the redesign's curve library (VP11 redesign, 2026-12-08).
#
# Every outline in the redesign is a CUBIC B-SPLINE: a chain of cubic Bezier segments whose joins match in position,
# tangent AND curvature (C2), by construction. A designer places control points (the curve does not pass through them; it
# is pulled toward them, so a corner of the control polygon becomes a curve whose bend rises and falls gently). Straight
# runs come from three or more control points in a line: the curve is then exactly straight there, and eases into the
# next bend with its curvature rising from zero, never snapping (the owner's "a straight eases into an arc").
#
# Units: table units (room-local x 0-600 right, y 0-1000 down; the ball is 30 across, the flipper's tip radius 7).
import numpy as np
np.seterr(all='ignore')      # (numpy 2 on Apple's BLAS raises false divide/overflow flags in matmul)

# ---------- cubic B-splines ----------
def _P(c):
    return np.asarray(c, dtype=float)

def bezier_closed(ctrl):
    """a closed uniform cubic B-spline (control points ctrl, in order) as its cubic Bezier segments, an (n, 4, 2) array.
    Segment i runs between the B-spline's knots i and i+1; the joins are C2."""
    C = _P(ctrl); n = len(C); out = []
    for i in range(n):
        P0, P1, P2, P3 = C[(i - 1) % n], C[i], C[(i + 1) % n], C[(i + 2) % n]
        out.append([(P0 + 4 * P1 + P2) / 6, (2 * P1 + P2) / 3, (P1 + 2 * P2) / 3, (P1 + 4 * P2 + P3) / 6])
    return np.array(out)

def bezier_open(ctrl):
    """an open cubic B-spline whose ends are pinned to the first and last control points (each repeated three times): it
    starts at ctrl[0] heading for ctrl[1], with zero curvature, and ends likewise. (n - 1) Bezier segments, C2 inside."""
    C = _P(ctrl); C = np.vstack([C[:1], C[:1], C, C[-1:], C[-1:]]); out = []
    for i in range(1, len(C) - 2):
        P0, P1, P2, P3 = C[i - 1], C[i], C[i + 1], C[i + 2]
        seg = [(P0 + 4 * P1 + P2) / 6, (2 * P1 + P2) / 3, (P1 + 2 * P2) / 3, (P1 + 4 * P2 + P3) / 6]
        if np.allclose(seg[0], seg[3]): continue          # (the degenerate spans at the pinned ends)
        out.append(seg)
    return np.array(out)

def bez_eval(seg, t):
    t = np.asarray(t, dtype=float)[:, None]; u = 1 - t
    return u ** 3 * seg[0] + 3 * u * u * t * seg[1] + 3 * u * t * t * seg[2] + t ** 3 * seg[3]

def bez_d1(seg, t):
    t = np.asarray(t, dtype=float)[:, None]; u = 1 - t
    return 3 * u * u * (seg[1] - seg[0]) + 6 * u * t * (seg[2] - seg[1]) + 3 * t * t * (seg[3] - seg[2])

def bez_d2(seg, t):
    t = np.asarray(t, dtype=float)[:, None]
    return 6 * (1 - t) * (seg[2] - 2 * seg[1] + seg[0]) + 6 * t * (seg[3] - 2 * seg[2] + seg[1])

def sample_segs(segs, step=0.5, closed=True):
    """dense points along a Bezier chain, about `step` apart (the last point dropped when closed)"""
    pts = []
    for s in segs:
        L = np.sum(np.hypot(*np.diff(bez_eval(s, np.linspace(0, 1, 33)), axis=0).T))
        k = max(4, int(np.ceil(L / step)))
        pts.append(bez_eval(s, np.linspace(0, 1, k, endpoint=False)))
    P = np.vstack(pts)
    if not closed: P = np.vstack([P, segs[-1][3][None]])
    return P

def closed_curve(ctrl, step=0.5):
    return sample_segs(bezier_closed(ctrl), step, True)

def open_curve(ctrl, step=0.5):
    return sample_segs(bezier_open(ctrl), step, False)

# ---------- polylines ----------
def arclen(P, closed=False):
    d = np.hypot(*np.diff(np.vstack([P, P[:1]]) if closed else P, axis=0).T)
    return np.concatenate([[0], np.cumsum(d)])

def resample(P, step, closed=False):
    """the same line, points `step` apart along it"""
    Q = np.vstack([P, P[:1]]) if closed else P
    s = arclen(P, closed); L = s[-1]; n = max(2, int(round(L / step)))
    u = np.linspace(0, L, n, endpoint=not closed)
    return np.stack([np.interp(u, s, Q[:, 0]), np.interp(u, s, Q[:, 1])], 1)

def normals(P, closed=False):
    """unit normals, to the LEFT of the direction of travel in table coordinates (x right, y down): (ty, -tx)"""
    if closed: T = np.roll(P, -1, 0) - np.roll(P, 1, 0)
    else: T = np.gradient(P, axis=0)
    T /= np.hypot(*T.T)[:, None]
    return np.stack([T[:, 1], -T[:, 0]], 1), T

def offset(P, d, closed=False):
    """the line moved d along its normals (d a number or one per point)"""
    N, _ = normals(P, closed); d = np.broadcast_to(np.asarray(d, dtype=float), (len(P),))
    return P + N * d[:, None]

def signed_area(P):
    x, y = P[:, 0], P[:, 1]
    return 0.5 * np.sum(x * np.roll(y, -1) - np.roll(x, -1) * y)

def ccw(P):
    """the outline counter-clockwise as drawn on screen (y down): positive signed area in x-right, y-down terms is
    clockwise on screen, so reverse those"""
    return P[::-1].copy() if signed_area(P) > 0 else P

# ---------- fitting: any outline -> a graceful closed cubic B-spline ----------
def _basis_w(f):
    return np.stack([(1 - f) ** 3, 3 * f ** 3 - 6 * f ** 2 + 4, -3 * f ** 3 + 3 * f ** 2 + 3 * f + 1, f ** 3], 1) / 6

def fit_closed(Q, n_ctrl, smooth=1.0, iters=2, order=2):
    """a closed uniform cubic B-spline with n_ctrl control points, fitted to the closed point loop Q by least squares with a
    penalty on the control points' second differences (a P-spline): the bigger `smooth`, the gentler the bend. Returns the
    control points. The result is C2 whatever Q was, so a polygon fitted this way comes out rounded, its corners eased.
    (Span i of the spline, local parameter f, is bezier_closed's segment i at t = f.)"""
    Q = resample(np.asarray(Q, float), 0.5, True); m = len(Q)
    s = arclen(Q, True); u = s[:-1] / s[-1]
    n = n_ctrl
    # the penalty: order 2 (second differences of the control points: the bend itself) or order 3 (third differences: the
    # CHANGE of the bend, a fairness penalty: straights and arcs cost nothing, a straight snapping into an arc costs a lot,
    # so the fit eases every such join)
    D = np.zeros((n, n))
    if order == 2:
        for i in range(n): D[i, (i - 1) % n] += 1; D[i, i] -= 2; D[i, (i + 1) % n] += 1
    else:
        for i in range(n): D[i, (i - 1) % n] -= 1; D[i, i] += 3; D[i, (i + 1) % n] -= 3; D[i, (i + 2) % n] += 1
    lam = smooth * m / n
    C = None
    for it in range(iters):
        t = (u % 1.0) * n; i0 = np.floor(t).astype(int) % n; f = t - np.floor(t)
        w = _basis_w(f); B = np.zeros((m, n))
        for k in range(4): np.add.at(B, (np.arange(m), (i0 - 1 + k) % n), w[:, k])
        C = np.linalg.solve(B.T @ B + lam * D.T @ D, B.T @ Q)
        if it < iters - 1:
            segs = bezier_closed(C); tt = np.linspace(0, 1, 48, endpoint=False)
            dense = np.vstack([bez_eval(sg, tt) for sg in segs]); par = np.concatenate([(i + tt) / n for i in range(n)])
            idx = np.array([np.argmin(np.sum((dense - q) ** 2, 1)) for q in Q])
            uu = np.unwrap(par[idx] * 2 * np.pi) / (2 * np.pi)
            if uu[-1] < uu[0]: uu = -np.unwrap(-par[idx] * 2 * np.pi) / (2 * np.pi)
            u = np.maximum.accumulate(uu)
    return C

def fit_open(Q, n_ctrl, smooth=1.0, order=2):
    """an open cubic B-spline (bezier_open's kind: ends pinned to the first and last control points) fitted to the polyline
    Q, its ends on Q's ends, by the same penalised least squares as fit_closed"""
    Q = resample(np.asarray(Q, float), 0.5, False); m = len(Q); n = n_ctrl; S = n + 1
    s = arclen(Q); t = s / s[-1] * S; sp = np.minimum(np.floor(t).astype(int), S - 1); f = t - sp
    w = _basis_w(f); B = np.zeros((m, n))
    for k in range(4):
        e = sp + k                                   # (span sp+1 uses E[sp..sp+3]; E[j] is C[clamp(j - 2)])
        np.add.at(B, (np.arange(m), np.clip(e - 2, 0, n - 1)), w[:, k])
    if order == 2:
        D = np.zeros((n - 2, n))
        for i in range(n - 2): D[i, i] = 1; D[i, i + 1] = -2; D[i, i + 2] = 1
    else:
        D = np.zeros((n - 3, n))
        for i in range(n - 3): D[i, i] = -1; D[i, i + 1] = 3; D[i, i + 2] = -3; D[i, i + 3] = 1
    A = B.T @ B + smooth * m / n * D.T @ D; b = B.T @ Q
    # pin C[0] = Q[0] and C[n-1] = Q[-1]
    keep = np.arange(1, n - 1); C = np.zeros((n, 2)); C[0] = Q[0]; C[-1] = Q[-1]
    rhs = b[keep] - A[np.ix_(keep, [0, n - 1])] @ C[[0, n - 1]]
    C[keep] = np.linalg.solve(A[np.ix_(keep, keep)], rhs)
    return C

def _split(seg, t):
    """de Casteljau: a cubic Bezier cut at t into its two halves"""
    P0, P1, P2, P3 = [np.asarray(p, float) for p in seg]
    a = P0 + (P1 - P0) * t; b = P1 + (P2 - P1) * t; c = P2 + (P3 - P2) * t
    d = a + (b - a) * t; e = b + (c - b) * t; f = d + (e - d) * t
    return np.array([P0, a, d, f]), np.array([f, e, c, P3])

def _carry_on(P, E, step=0.5, run=6.0):
    """P carried on past its last point for E units on its own end bend (the mean turning over its last `run` units)"""
    d = np.diff(P[-int(run / step) - 2:], axis=0); a = np.unwrap(np.arctan2(d[:, 1], d[:, 0]))
    L = np.hypot(*d.T).sum(); k = (a[-1] - a[0]) / max(L - np.hypot(*d[-1]), 1e-9)
    out = [P[-1]]; h = a[-1]
    for _ in range(int(E / step)):
        h += k * step; out.append(out[-1] + step * np.array([np.cos(h), np.sin(h)]))
    return np.array(out[1:])

def fit_open_free(Q, n_ctrl, smooth=1.0, order=3, E=14.0):
    """an open line fitted with FREE ends: the pinned open B-spline (fit_open) forces the bend to nothing at both ends,
    which rings when a line ends on a bend (a nose, a guide); so the line is carried on past each end on its own end bend
    by E units, fitted, and the Bezier chain cut back exactly at the line's own ends. Returns (control points of the
    carried-on spline, the cut Bezier segments)."""
    Q = resample(np.asarray(Q, float), 0.5, False); L = arclen(Q)[-1]
    X = np.vstack([_carry_on(Q[::-1], E)[::-1], Q, _carry_on(Q, E)])
    n = int(round(n_ctrl * arclen(X)[-1] / L))
    C = fit_open(X, n, smooth, order); segs = bezier_open(C)
    tt = np.linspace(0, 1, 201)
    pts = np.array([bez_eval(sg, tt) for sg in segs])                      # (segments, 201, 2)
    def nearest(p):
        d = np.hypot(pts[..., 0] - p[0], pts[..., 1] - p[1]); i, j = np.unravel_index(np.argmin(d), d.shape)
        lo, hi = max(tt[j] - 0.01, 0), min(tt[j] + 0.01, 1)
        for _ in range(30):                                                # (refined by ternary search)
            m1, m2 = lo + (hi - lo) / 3, hi - (hi - lo) / 3
            if np.hypot(*(bez_eval(segs[i], [m1])[0] - p)) < np.hypot(*(bez_eval(segs[i], [m2])[0] - p)): hi = m2
            else: lo = m1
        return i, (lo + hi) / 2
    i0, t0 = nearest(Q[0]); i1, t1 = nearest(Q[-1])
    if i0 == i1:
        out = [_split(_split(segs[i0], t1)[0], t0 / t1)[1]]
    else:
        out = [_split(segs[i0], t0)[1]] + [segs[k] for k in range(i0 + 1, i1)] + [_split(segs[i1], t1)[0]]
    out = [s for s in out if np.hypot(*(s[3] - s[0])) > 1e-6]
    return C, np.array(out)

# ---------- shapes the designer builds from ----------
def circle_pts(c, r, n=64, a0=0.0):
    a = a0 + np.linspace(0, 2 * np.pi, n, endpoint=False)
    return np.stack([c[0] + r * np.cos(a), c[1] + r * np.sin(a)], 1)

def stadium(a, b, r, n=24):
    """a capsule round the segment a-b, radius r, as a point loop"""
    a = np.asarray(a, float); b = np.asarray(b, float); d = b - a; L = np.hypot(*d); t = d / L; nrm = np.array([t[1], -t[0]])
    ang0 = np.arctan2(nrm[1], nrm[0])
    A = [a + r * np.array([np.cos(ang0 + k * np.pi / n), np.sin(ang0 + k * np.pi / n)]) for k in range(n + 1)]
    Bp = [b + r * np.array([np.cos(ang0 + np.pi + k * np.pi / n), np.sin(ang0 + np.pi + k * np.pi / n)]) for k in range(n + 1)]
    return np.array(A + Bp)

def lane_outline(centre, half, cap0=True, cap1=True):
    """the closed outline of a lane of half-width `half` (a number or one per point) round the polyline `centre`: its left
    side, a round end, its right side back, a round end (cap False: a square end)"""
    C = resample(np.asarray(centre, float), 1.0)
    h = np.interp(arclen(C) / arclen(C)[-1], np.linspace(0, 1, len(half)), half) if np.ndim(half) else np.full(len(C), float(half))
    N, T = normals(C)
    L = C + N * h[:, None]; R = C - N * h[:, None]
    def cap(p, t, n_, r, out):
        a0 = np.arctan2(n_[1], n_[0]); sgn = 1 if out else -1
        return [p + r * np.array([np.cos(a0 - sgn * k * np.pi / 16), np.sin(a0 - sgn * k * np.pi / 16)]) for k in range(1, 16)]
    pts = list(L)
    pts += cap(C[-1], T[-1], N[-1], h[-1], True) if cap1 else []
    pts += list(R[::-1])
    pts += cap(C[0], -T[0], -N[0], h[0], True) if cap0 else []
    return np.array(pts)
