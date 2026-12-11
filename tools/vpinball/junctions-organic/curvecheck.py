# curvecheck.py: does a drawn line bend gently? (VP11 redesign, 2026-12-08)
#
# Three faults, each counted as EVENTS (one run of flagged samples = one event, however long):
#   KINK       the tangent turns too far in too short a run: somewhere along the line, over a run of length w (tried at
#              w = 0.5, 1, 2, 4, 8, 16 units), it turns by more than an arc of the flipper tip's radius (7) would over that
#              run. A polygon's corner is a kink; a circle of radius 7 or more never is.
#   JUMP       the bend snaps: across a point, the mean curvature over a short run just before it and just after it differ
#              by more than 0.4 of the larger of the two, AND by more than the runs beyond them change (so a bend that grows
#              steadily, a clothoid's, or an S passing through straight, is not a jump), AND by more than 1/600 (a snap into
#              an arc gentler than radius 600 cannot be seen). The run is 8 units (a quarter of the ball), or half the bend's
#              own radius where that is tighter than 16. In plain words: the bend more than doubles within a quarter of a
#              ball. A stadium (straights and half circles, no easing) fails at its four joins; the same stadium fitted as a
#              C2 spline passes.
#   BREAK      the tangent breaks at a point: one sample turns more than 1 degree beyond the mean of its two neighbours
#              (on a Bezier chain, also measured exactly at every join: the angle between the two tangents there, and the
#              jump in curvature).
#   FAIRNESS   (added in pass 2: the kink, jump and break checks pass a lumpy line) the curvature along the line, k(s):
#              EXTREMA, its significant peaks and troughs (a change of at least 1/500 both ways, so a plateau or a
#              sampling ripple is not one); INFLECTIONS, the times it changes sign (crossing +-1/1000); TOTAL VARIATION,
#              the integral of |dk/ds|, and how much of it is more than the significant extrema need (EXCESS). An ellipse
#              has 4 extrema and 0 inflections; a circle 0 and 0; a circle with a small ripple as many as its ripple.
# The line is resampled every 0.5 units first. A drawing seen from the camera is checked the same way in screen pixels,
# with every length converted back to table units at the line's own local scale (px per unit along it), so the same
# thresholds hold and only the camera's own bending of the line is added.
import numpy as np
import curves as cv

R_TIP = 7.0
DELTA = 8.0
J = 1 / 600          # (the absolute floor of a jump)
REL = 0.4
DELTAS = (2.0, 3.0, 4.0, 6.0, 8.0)
BREAK_DEG = 1.0
WINDOWS = (0.5, 1, 2, 4, 8, 16)

def _runs(flag, closed):
    """number of runs of True (a run that wraps round a closed line counts once)"""
    if not flag.any(): return 0, []
    f = flag.astype(int); starts = np.nonzero(np.diff(np.concatenate([[0], f])) == 1)[0]
    ends = np.nonzero(np.diff(np.concatenate([f, [0]])) == -1)[0]
    runs = list(zip(starts, ends))
    if closed and len(runs) > 1 and flag[0] and flag[-1]: runs = [(runs[-1][0], runs[0][1])] + runs[1:-1]
    if closed and flag.all(): runs = [(0, len(flag) - 1)]
    return len(runs), runs

def check_polyline(P, closed, scale=None, step=0.5, name=''):
    """P: the line's points, dense (in table units, or screen px with `scale` the px per table unit at each point)"""
    P = np.asarray(P, float)
    if scale is not None:
        s0 = cv.arclen(P, closed)
        sc_full = np.concatenate([scale, scale[:1]]) if closed else np.asarray(scale, float)
    Q = cv.resample(P, step, closed)
    if scale is not None:
        sq = cv.arclen(Q, closed)[:len(Q)] * (s0[-1] / cv.arclen(Q, closed)[-1])
        sc = np.interp(sq, s0, sc_full)
    else:
        sc = np.ones(len(Q))
    N = len(Q)
    d = np.diff(np.vstack([Q, Q[:1]]) if closed else Q, axis=0)
    ang = np.arctan2(d[:, 1], d[:, 0])
    if closed: th = np.angle(np.exp(1j * (ang - np.roll(ang, 1))))       # th[i]: turn at vertex i
    else: th = np.concatenate([[0], np.angle(np.exp(1j * np.diff(ang))), [0]])
    h = step / sc                                                         # each sample's length in table units
    valid = np.ones(N, bool) if closed else np.r_[False, np.ones(N - 2, bool), False]
    def roll_sum(x, m):
        if closed:
            c = np.concatenate([[0], np.cumsum(np.concatenate([x, x[:m]]))]); return c[m:m + N] - c[:N]
        c = np.concatenate([[0], np.cumsum(x)]); out = np.full(N, np.nan); out[:N - m + 1] = c[m:] - c[:N - m + 1]; return out
    # kinks
    kink = np.zeros(N, bool); hmean = h.mean()
    for w in WINDOWS:
        m = max(1, int(round(w / hmean)))
        S = roll_sum(th, m); Lw = roll_sum(h, m)
        bad = np.abs(S) > Lw / R_TIP * 1.02 + 1e-9
        bad &= ~np.isnan(S)
        for i in np.nonzero(bad)[0]:
            idx = (np.arange(i, i + m) % N) if closed else np.arange(i, min(N, i + m))
            kink[idx] = True
    # jumps: for each run length d, the mean curvature over [i-2d, i-d), [i-d, i), [i, i+d), [i+d, i+2d)
    def shifted(x, k):
        if closed: return np.roll(x, k)
        out = np.full(N, np.nan)
        if k >= 0: out[k:] = x[:N - k]
        else: out[:N + k] = x[-k:]
        return out
    kb2 = roll_sum(th, max(1, int(round(2 / hmean)))) / roll_sum(h, max(1, int(round(2 / hmean))))
    m8 = max(1, int(round(8 / hmean)))
    kloc = np.nanmax(np.stack([np.abs(shifted(kb2, k)) for k in range(-m8, m8 + 1, max(1, m8 // 4))]), 0)
    dsel = np.clip(0.5 / np.maximum(kloc, 1e-9), DELTAS[0], DELTAS[-1])
    E = np.zeros(N); REF = np.zeros(N); DK = np.zeros(N)
    for d in DELTAS:
        m = max(2, int(round(d / hmean)))
        kf = roll_sum(th, m) / roll_sum(h, m)            # [i, i+m)
        kff = shifted(kf, -m); kbk = shifted(kf, m); kbb = shifted(kf, 2 * m)
        mid = np.abs(kf - kbk); side = (np.abs(kff - kf) + np.abs(kbk - kbb)) / 2
        e = np.nan_to_num(mid - side, nan=0.0); ref = np.nan_to_num(np.maximum(np.abs(kf), np.abs(kbk)), nan=0.0)
        use = np.abs(dsel - d) == np.min(np.abs(dsel[:, None] - np.array(DELTAS)[None]), 1)
        E = np.where(use, e, E); REF = np.where(use, ref, REF); DK = np.where(use, np.nan_to_num(mid, nan=0.0), DK)
    jump = (E > J) & (E > REL * REF)
    dk = DK
    # breaks: on a finer resampling (0.1), so that a bend into even a tight arc spreads over many samples and only a true
    # break in direction stands out above its neighbours
    Qf = cv.resample(P, step / 5, closed); Nf = len(Qf)
    df = np.diff(np.vstack([Qf, Qf[:1]]) if closed else Qf, axis=0); af = np.arctan2(df[:, 1], df[:, 0])
    if closed: tf = np.abs(np.angle(np.exp(1j * (af - np.roll(af, 1)))))
    else: tf = np.abs(np.concatenate([[0], np.angle(np.exp(1j * np.diff(af))), [0]]))
    exc = tf - (np.roll(tf, 1) + np.roll(tf, -1)) / 2
    brf = exc > np.radians(BREAK_DEG)
    if not closed: brf[:3] = False; brf[-3:] = False
    nbk, rbf = _runs(brf, closed)
    rb = [(int(round(i * (N - 1) / max(1, Nf - 1))), int(round(j * (N - 1) / max(1, Nf - 1)))) for i, j in rbf]
    kink &= valid
    nk, rk = _runs(kink, closed); nj, rj = _runs(jump, closed)
    # the tightest bend: the smallest radius over any 2-unit run
    m2 = max(1, int(round(2 / hmean))); S2 = np.abs(roll_sum(th, m2)); L2 = roll_sum(h, m2)
    with np.errstate(divide='ignore', invalid='ignore'): rad = np.nanmin(np.where(S2 > 1e-9, L2 / S2, np.inf))
    where = lambda runs: [[round(float(Q[(i + j) // 2 if j >= i else i][0]), 1), round(float(Q[(i + j) // 2 if j >= i else i][1]), 1)] for i, j in runs]
    return dict(name=name, kinks=nk, jumps=nj, breaks=nbk, min_radius=round(float(rad), 2),
                max_dk=round(float(np.nanmax(dk)), 5), max_jump_rel=round(float(np.nanmax(np.where(REF > J, E / np.maximum(REF, 1e-12), 0))), 3), length=round(float(np.sum(h)), 1),
                kinks_at=where(rk), jumps_at=where(rj), breaks_at=where(rb))

def check_joins(segs, closed=True):
    """a Bezier chain's joins, exactly: the largest tangent angle (degrees) and the largest curvature jump at any join"""
    segs = np.asarray(segs, float); n = len(segs); worst_a = 0.0; worst_k = 0.0; nbreak = 0
    def kap(seg, t):
        d1 = cv.bez_d1(seg, [t])[0]; d2 = cv.bez_d2(seg, [t])[0]
        return (d1[0] * d2[1] - d1[1] * d2[0]) / max(1e-12, np.hypot(*d1) ** 3), d1
    for i in range(n if closed else n - 1):
        A = segs[i]; B = segs[(i + 1) % n]
        ka, ta = kap(A, 1.0); kb, tb = kap(B, 0.0)
        if np.hypot(*ta) < 1e-9 or np.hypot(*tb) < 1e-9: ang = 180.0
        else: ang = np.degrees(abs(np.angle(complex(*tb) / complex(*ta))))
        worst_a = max(worst_a, ang); worst_k = max(worst_k, abs(ka - kb))
        if ang > BREAK_DEG or (abs(ka - kb) > J and abs(ka - kb) > REL * max(abs(ka), abs(kb))): nbreak += 1
    return dict(joins=n if closed else n - 1, join_breaks=nbreak, worst_join_deg=round(worst_a, 4), worst_join_dk=round(worst_k, 6))

def check_curve(segs, closed=True, name='', project=None):
    """a Bezier chain: its joins, its line in table units, and (project: (x, y) -> (px, py), with the local scale) the
    line as the camera draws it"""
    out = check_joins(segs, closed); out['name'] = name
    P = cv.sample_segs(segs, 0.1, closed)
    t = check_polyline(P, closed)
    out.update({k: t[k] for k in ('kinks', 'jumps', 'breaks', 'min_radius', 'max_dk', 'max_jump_rel', 'length', 'kinks_at', 'jumps_at', 'breaks_at')})
    if project is not None:
        S, sc = project(P)
        c = check_polyline(S, closed, scale=sc)
        out['cam'] = {k: c[k] for k in ('kinks', 'jumps', 'breaks', 'min_radius', 'max_dk', 'max_jump_rel')}
    return out


H_EXT = 1 / 500      # a curvature extremum counts when the curvature moves at least this far both ways
E_INF = 1 / 1000     # an inflection counts when the curvature crosses from below -E to above +E (or back)

def curvature_profile(P, closed, scale=None, step=0.5):
    """k(s) along a dense line, per table unit (screen lines: lengths taken back to table units at `scale`), sampled every
    `step` table units and smoothed over +-1 unit (sampling noise only)"""
    P = np.asarray(P, float)
    if scale is not None:
        s0 = cv.arclen(P, closed); scf = np.concatenate([scale, scale[:1]]) if closed else np.asarray(scale, float)
        Q = cv.resample(P, step * float(np.median(scale)), closed)
        sq = cv.arclen(Q, closed)[:len(Q)] * (s0[-1] / cv.arclen(Q, closed)[-1]); sc = np.interp(sq, s0, scf)
    else:
        Q = cv.resample(P, step, closed); sc = np.ones(len(Q))
    d = np.diff(np.vstack([Q, Q[:1]]) if closed else Q, axis=0)
    L = np.hypot(*d.T) / (sc if closed else 0.5 * (sc[1:] + sc[:-1]))
    a = np.unwrap(np.arctan2(d[:, 1], d[:, 0]))
    w = max(1, int(round(1.0 / step))); ker = np.ones(2 * w + 1) / (2 * w + 1)
    if closed:
        da = np.angle(np.exp(1j * (a - np.roll(a, 1)))); h = 0.5 * (L + np.roll(L, 1)); k = da / h
        k = np.convolve(np.concatenate([k[-w:], k, k[:w]]), ker, 'valid')
    else:
        da = np.diff(a); h = 0.5 * (L[1:] + L[:-1]); k = da / h
        k = np.convolve(np.concatenate([np.full(w, k[0]), k, np.full(w, k[-1])]), ker, 'valid')
    return k, None

def _extrema(k, closed, H):
    """indices of the significant extrema of k (hysteresis H: each must stand H above/below its neighbours)"""
    n = len(k)
    if closed:
        i0 = int(np.argmax(k)); kk = np.concatenate([k[i0:], k[:i0], k[i0:i0 + 1]]); idx = (np.arange(len(kk)) + i0) % n
    else:
        kk = k; idx = np.arange(n)
    ext = []; mode = None; cand = 0
    for j in range(1, len(kk)):
        if mode is None:
            if kk[j] - kk[cand] >= H: mode = 'up'; cand_lo = cand; cand = j
            elif kk[cand] - kk[j] >= H: mode = 'down'; cand = j
            elif (kk[j] > kk[cand]) == (kk[j] > kk[0]): pass
            continue
        if mode == 'up':
            if kk[j] > kk[cand]: cand = j
            elif kk[cand] - kk[j] >= H: ext.append(cand); mode = 'down'; cand = j
        else:
            if kk[j] < kk[cand]: cand = j
            elif kk[j] - kk[cand] >= H: ext.append(cand); mode = 'up'; cand = j
    if closed:
        # the start was the global maximum: it is an extremum when anything else is
        if ext or (kk.max() - kk.min() >= H):
            ext = [0] + [e for e in ext if e not in (0, len(kk) - 1)]
            if len(ext) % 2: ext = ext[:-1] if len(ext) > 1 else ext
        idx_e = sorted(set(int(idx[e]) for e in ext))
        return idx_e if len(idx_e) > 1 else []
    return [int(idx[e]) for e in ext]

def _inflections(k, closed, E):
    s = np.where(k > E, 1, np.where(k < -E, -1, 0)); s = s[s != 0]
    if len(s) == 0: return 0
    ch = int(np.sum(s[1:] != s[:-1]))
    if closed and s[0] != s[-1]: ch += 1
    return ch

def fairness(P, closed, scale=None, name=''):
    """the curvature's shape along a line: significant extrema, inflections, total variation and its excess"""
    k, h = curvature_profile(P, closed, scale)
    ext = _extrema(k, closed, H_EXT); inf = _inflections(k, closed, E_INF)
    kd = k[::4]                                                     # (the variation read every 2 units: sampling noise out)
    dk = np.abs(np.diff(np.concatenate([kd, kd[:1]]) if closed else kd)); TV = float(dk.sum())
    if ext:
        ke = k[ext]
        if closed: TVs = float(np.abs(np.diff(np.concatenate([ke, ke[:1]]))).sum())
        else: TVs = float(np.abs(np.diff(np.concatenate([[k[0]], ke, [k[-1]]]))).sum())
    else:
        TVs = float(abs(k[-1] - k[0])) if not closed else 0.0
    return dict(name=name, extrema=len(ext), inflections=inf, total_variation=round(TV, 4),
                excess=round(max(0.0, TV - TVs) / max(TVs, 0.01), 3),
                k_range=[round(float(k.min()), 4), round(float(k.max()), 4)])
