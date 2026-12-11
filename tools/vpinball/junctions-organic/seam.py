# THE SEAM (pass 2): is the join a LINE across the table, or a change spread over a distance?
# In the junction camera's picture (780 x 1328): the playfield's columns 100-680 (inside the side walls).
#   LINE(r)   how hard an edge runs ACROSS THE TABLE at row r: in each column, the colour (CIE Lab, 3 rows averaged) just
#             above r against just below it (dE76), averaged over all the columns. One feature's edge (a target, a lamp) lifts
#             a few columns; a line from wall to wall lifts every column, so it scores high.
#   band      the junction's own rows: where the picture differs from today's with the bar carved out (column-mean dE over 3),
#             widened by 6 rows. The floors are the rows outside it (the pad's above, the hall's below, 20 rows clear).
#   seam      the hardest line in the band / the hardest line anywhere on the two floors. Over 1: the join draws a line across
#             the table harder than anything painted on either room's floor.
#   step      the change it has to make: the floor just above the band against just below it, against the same distance
#             within each floor (the rooms are what they are; this is the same for every option if the floors are).
# Checks of the check: today's bar (a known hard line) must read over 1; a band placed inside the hall's floor must read
# 1 or under.
import sys, json
import numpy as np
from PIL import Image
np.seterr(all='ignore')
C0, C1 = 100, 680

def lab(path):
    a = np.asarray(Image.open(path).convert('RGB'), dtype=np.float64) / 255.0
    a = np.where(a > 0.04045, ((a + 0.055) / 1.055) ** 2.4, a / 12.92)
    X = (a[..., 0] * 0.4124 + a[..., 1] * 0.3576 + a[..., 2] * 0.1805) / 0.95047
    Y = a[..., 0] * 0.2126 + a[..., 1] * 0.7152 + a[..., 2] * 0.0722
    Z = (a[..., 0] * 0.0193 + a[..., 1] * 0.1192 + a[..., 2] * 0.9505) / 1.08883
    f = lambda t: np.where(t > 0.008856, np.cbrt(t), 7.787 * t + 16 / 116)
    fx, fy, fz = f(X), f(Y), f(Z)
    return np.stack([116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)], -1)[:, C0:C1]

def line(LAB):
    n = LAB.shape[0]; L = np.zeros(n)
    for r in range(4, n - 4):
        a = LAB[r - 3:r].mean(0); b = LAB[r + 1:r + 4].mean(0)
        L[r] = np.sqrt(((a - b) ** 2).sum(-1)).mean()
    return L

def band_of(LAB, REF, lo=430, hi=760):
    d = np.sqrt(((LAB - REF) ** 2).sum(-1)).mean(1)
    rows = [r for r in range(lo, hi) if d[r] > 3]
    if not rows: return None
    return max(lo, min(rows) - 6), min(hi, max(rows) + 6)

def measure(path, ref, band=None, excl=None):
    LAB = lab(path); L = line(LAB)
    if band is None: band = band_of(LAB, lab(ref))
    b0, b1 = band
    keep = np.zeros(len(L), bool); keep[120:b0 - 20] = True; keep[b1 + 20:1300] = True
    if excl: keep[excl[0] - 20:excl[1] + 20] = False          # (the known-pass: the real junction's rows are not floor either)
    pad = L[120:b0 - 20][keep[120:b0 - 20]]; hall = L[b1 + 20:1300][keep[b1 + 20:1300]]
    fl = np.concatenate([pad, hall])
    j = L[b0:b1 + 1]; jr = int(b0 + j.argmax())
    above = LAB[b0 - 8:b0 - 2].mean(0); below = LAB[b1 + 2:b1 + 8].mean(0)
    stp = np.sqrt(((above - below) ** 2).sum(-1)).mean(); D = b1 - b0 + 10
    own = []
    for r in list(range(130, b0 - 20 - D, 25)) + list(range(b1 + 20, 1300 - D, 25)):
        if excl and r < excl[1] + 20 and r + D > excl[0] - 20: continue
        a = LAB[r:r + 6].mean(0); b = LAB[r + D - 6:r + D].mean(0); own.append(np.sqrt(((a - b) ** 2).sum(-1)).mean())
    return {'band': [int(b0), int(b1)], 'line_max': round(float(j.max()), 1), 'line_row': jr, 'floor_max': round(float(fl.max()), 1),
            'floor_p99': round(float(np.percentile(fl, 99)), 1), 'pad_max': round(float(pad.max()), 1), 'hall_max': round(float(hall.max()), 1),
            'seam': round(float(j.max() / fl.max()), 2), 'lines_over_floor_max': int((j > fl.max()).sum()),
            'step': round(float(stp), 1), 'step_floors_mean': round(float(np.mean(own)), 1), 'step_ratio': round(float(stp / np.mean(own)), 2),
            'profile': [round(float(x), 1) for x in L]}

if __name__ == '__main__':
    P = json.loads(sys.argv[1]); ref = P.pop('_carved'); out = {}
    tb = band_of(lab(P['today']), lab(ref))
    for name, p in P.items():
        b = band_of(lab(p), lab(ref))                   # (the band: the option's own rows and today's bar's, together)
        out[name] = measure(p, ref, (min(b[0], tb[0]), max(b[1], tb[1])) if b else tb)
        print(f"{name:8s}", {k: v for k, v in out[name].items() if k != 'profile'})
    # the check of the check: a band of the same height placed inside the hall's floor, 300 rows below today's
    b = out['today']['band']; fake = (b[0] + 300, b[1] + 300)
    kp = measure(P['today'], ref, fake, b); print('known-pass (a band inside the hall floor)', {k: v for k, v in kp.items() if k != 'profile'})
    out['_knownPass'] = kp
    if len(sys.argv) > 2: json.dump(out, open(sys.argv[2], 'w'))
