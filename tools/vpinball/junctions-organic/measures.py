# THE MEASURES of the organic gym/pool junction (junction-organic, 2026-12-10), from the pictures and ball-check.js's answer.
#   python3 measures.py <renders dir> <pass-1/2 renders dir> <ballcheck.json> <out.json> [<v1 renders dir>]
# 1. THE LINE TEST, two ways, each tried first on two known lines that must FAIL: today's grey bar (gym/pool) and option B
#    (hall/pad, rejected by the owner as "the same design with a different cover"); pass 1's bar (A) at gym/pool as a third.
#    SEAM (seam.py, pass 2, unchanged): the hardest row-wise line across the playfield in the join's band against the hardest
#      painted on either room's floor. Over 1 fails.
#    STRAIGHT EDGE (new): in each row of the band, the share of the playfield's 580 columns with an edge in that row (dE76 over
#      20 between the 3 rows above and the 3 below, a row either side allowed). A line across the table puts an edge in nearly
#      every column of one row (the drain's gap aside); objects at different heights spread their edges over many rows.
#      FAILS when the band's best row is over 0.8 of the width, or more than 0.1 over the best row painted on either floor.
#      Known pass: a band of the same height inside the gym's own floor, 300 rows lower.
#    LONGEST STRAIGHT RUN (runs.py, v2, 2026-12-10, after the coordinator saw seams that seam.py passed at 0.90): the longest
#      straight horizontal edge in pixels, per column band of 130, across the WHOLE width (walls included). FAILS over 40 px.
#      Must fail: today's bar, and v1's flanks (the walls' steps, right of the chair); the gym's own floor, 300 rows lower,
#      counting all of its painting, must pass. The coordinator's four places are also read one by one, v1 against v2.
# 2. COLOUR (colour2.py's method, unchanged): Hasler-Suesstrunk M and saturation S on the join's own pixels against the duller
#    room; passes at 0.8 of it. Known fail: today's bar. Known pass: a room against itself.
# 3. CURVES (curvecheck.py, unchanged) on every outline the drawing is built from, and on the gym's new ceiling (the front).
# 4. THE BALL CHECK and THE CEILING, summarised from ball-check.js.
import json, sys, os, re, numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import seam, curvecheck, runs
R, P, BC, OUT = sys.argv[1:5]
V1 = sys.argv[5] if len(sys.argv) > 5 else None
V2 = sys.argv[6] if len(sys.argv) > 6 else None   # (v3: v2's renders, to compare; the drawing's own states then read 'v3 ...')
TAG = 'v3' if V2 else 'v2'
pic = lambda d, n: os.path.join(d, n)
def coverage(path, band, excl=None):
    LAB = seam.lab(path); n, w = LAB.shape[:2]; E = np.zeros((n, w), bool)
    for r in range(4, n - 4): E[r] = np.sqrt(((LAB[r - 3:r].mean(0) - LAB[r + 1:r + 4].mean(0)) ** 2).sum(-1)) > 20
    run = np.zeros(n)
    for r in range(5, n - 5): run[r] = (E[r - 1] | E[r] | E[r + 1]).mean()
    b0, b1 = band; keep = np.zeros(n, bool); keep[120:b0 - 20] = True; keep[b1 + 20:1300] = True
    if excl: keep[excl[0] - 20:excl[1] + 20] = False
    return dict(band_run=round(float(run[b0:b1 + 1].max()), 3), band_row=int(b0 + run[b0:b1 + 1].argmax()), floor_run=round(float(run[keep].max()), 3), floor_row=int(np.where(keep)[0][run[keep].argmax()]))
def lineTest(today, carved, cases):
    tb = seam.band_of(seam.lab(today), seam.lab(carved)); out = {}
    for name, p in cases.items():
        b = seam.band_of(seam.lab(p), seam.lab(carved)); band = (min(b[0], tb[0]), max(b[1], tb[1])) if b else tb
        m = seam.measure(p, carved, band); m.pop('profile'); c = coverage(p, band)
        m.update(c); m['seam_verdict'] = 'FAIL (a line)' if m['seam'] > 1 else 'pass'
        m['edge_verdict'] = 'FAIL (a straight edge)' if (c['band_run'] > 0.8 or c['band_run'] > c['floor_run'] + 0.1) else 'pass'
        # (v3) the yardstick taken from TODAY's picture, on the same floor rows: the drawing's own picture moves it when it
        # changes something on a floor far from the join (v3's cup: today's gold ring at row 1018 was the gym floor's hardest
        # line, 24.0; v3 replaces it, and the ratio rose from 0.98 to 1.04 with the join's own line unchanged, 23.4 at row 524)
        mt = seam.measure(today, carved, band); m['floor_max_today'] = mt['floor_max']; m['seam_today_floor'] = round(m['line_max'] / mt['floor_max'], 2)
        m['seam_today_verdict'] = 'FAIL (a line)' if m['seam_today_floor'] > 1 else 'pass'
        out[name] = m; print(f"{name:28s} seam {m['seam']:5.2f} {m['seam_verdict']:14s} (against today's floors {m['seam_today_floor']:.2f} {m['seam_today_verdict']}) straight run {c['band_run']:.2f} (floors {c['floor_run']:.2f}) {m['edge_verdict']}")
    return out
res = {}
print('LINE TEST, checks of the check first (must FAIL):')
res['line_known'] = {**lineTest(pic(R, 'j0-today.png'), pic(R, 'j0-organic-carved.png'), {'today bar (gym/pool)': pic(R, 'j0-today.png')}),
    **lineTest(pic(P, 'j2-today.png'), pic(P, 'j2-carved.png'), {'option B (hall/pad)': pic(P, 'options/B-shut-cam.png')}),
    **lineTest(pic(P, 'j0-today.png'), pic(P, 'j0-carved.png'), {'pass-1 bar A (gym/pool)': pic(P, 'j0-shut.png')})}
tb = res['line_known']['today bar (gym/pool)']['band']; fake = (tb[0] + 300, tb[1] + 300)
kp = coverage(pic(R, 'j0-today.png'), fake, tb); kp['edge_verdict'] = 'FAIL' if (kp['band_run'] > 0.8 or kp['band_run'] > kp['floor_run'] + 0.1) else 'pass'
res['line_known']['known pass: a band inside the gym floor'] = kp; print('known pass (a band inside the gym floor)', kp)
print('LINE TEST, the drawing:')
res['line'] = lineTest(pic(R, 'j0-today.png'), pic(R, 'j0-organic-carved.png'), {f'organic {s}': pic(R, f'j0-organic-{s}.png') for s in ['shut', 'opening', 'open', 'climb']})
# THE LONGEST STRAIGHT RUN (runs.py): one band of rows for every case, the widest the line test found
band = [min([tb[0]] + [v['band'][0] for v in res['line'].values()]), max([tb[1]] + [v['band'][1] for v in res['line'].values()])]
TD, CV = pic(R, 'j0-today.png'), pic(R, 'j0-organic-carved.png')
print('LONGEST STRAIGHT RUN (px, limit', runs.LIMIT, ') rows', band)
lsr = {'band_rows': band, 'limit': runs.LIMIT}
cases = {'today bar (must FAIL)': TD}
if V1: cases['v1 shut (its flanks must FAIL)'] = pic(V1, 'j0-organic-shut.png')
if V2: cases['v2 shut'] = pic(V2, 'j0-organic-shut.png')
cases.update({f'{TAG} {s}': pic(R, f'j0-organic-{s}.png') for s in ['shut', 'opening', 'open', 'climb']})
for name, path in cases.items():
    m = runs.measure(path, band, TD, CV); lsr[name] = m
    print(f"  {name:32s} {m['verdict']:5s} longest {m['worst']:3d} at {m['worst_at']}  bands {[b['run'] for b in m['bands']]}")
# the known pass: the gym's own floor 300 rows lower, ALL its painting counted (no rule for painted details)
kpr = runs.measure(TD, (band[0] + 300, band[1] + 300)); lsr['known pass: gym floor, all painting counted'] = kpr
print(f"  known pass (gym floor, 300 rows lower) {kpr['verdict']} longest {kpr['worst']} bands {[b['run'] for b in kpr['bands']]}")
# the coordinator's four places (x0, x1, row0, row1 in the picture), the longest run in each, painted or not
WINS = {'(a) between the lockers and the bench': (225, 290, 540, 610), '(b) right of the chair': (690, 770, 560, 650),
        '(c) the walls': (0, 32, 560, 650), '(c) the walls, right': (745, 780, 560, 650), '(d) behind the bench and the footbath': (270, 450, 575, 625)}
lsr['places'] = {}
for name, path in [('v1', pic(V1, 'j0-organic-shut.png') if V1 else None), ('v2', pic(V2, 'j0-organic-shut.png') if V2 else pic(R, 'j0-organic-shut.png'))] + ([('v3', pic(R, 'j0-organic-shut.png'))] if V2 else []):
    if path: lsr['places'][name] = runs.windows(path, WINS)
print('  the four places (longest run, px):', json.dumps(lsr['places']))
res['longest_run'] = lsr
# COLOUR
def stats(px):
    a = px.astype(float).reshape(-1, 3); Rr, G, B = a[:, 0], a[:, 1], a[:, 2]; rg = Rr - G; yb = 0.5 * (Rr + G) - B
    M = np.sqrt(rg.std() ** 2 + yb.std() ** 2) + 0.3 * np.sqrt(rg.mean() ** 2 + yb.mean() ** 2)
    mx = a.max(-1); mn = a.min(-1); S = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-9), 0)
    return dict(M=round(float(M), 1), S=round(float(S.mean()), 3), V=round(float((mx / 255).mean()), 3), n=int(len(a)))
def verdict(j, rooms): lo = min(rooms, key=lambda r: r['M']); los = min(r['S'] for r in rooms); return 'PASS' if j['M'] >= 0.8 * lo['M'] and j['S'] >= 0.8 * los else 'FAIL'
L = lambda n: np.asarray(Image.open(pic(R, n)).convert('RGB')).astype(int)
t, d, o, c = L('j0-today.png'), L('j0-organic-shut.png'), L('j0-organic-open.png'), L('j0-organic-carved.png')
band = np.zeros(c.shape[:2], bool); band[470:700] = True
cosv = lambda a: ((a + 1) * (c + 1)).sum(-1) / (np.sqrt(((a + 1) ** 2).sum(-1)) * np.sqrt(((c + 1) ** 2).sum(-1)))
surf = lambda a: (np.abs(a - c).max(-1) > 24) & (cosv(a.astype(float)) < 0.995) & band
mb, md, mo = surf(t), surf(d), surf(o); ch = (np.abs(d - c).max(-1) > 24) | (np.abs(t - c).max(-1) > 24)
up = np.zeros_like(ch); up[130:470] = True; up &= ~ch; lo = np.zeros_like(ch); lo[760:1300] = True; lo &= ~ch
col = dict(bar_pixels=int(mb.sum()), join_pixels=int(md.sum()), today_bar=stats(t[mb]), drawn_shut=stats(d[md]), drawn_open=stats(o[mo]), pool_room=stats(d[up]), gym_room=stats(d[lo]))
rooms = [col['pool_room'], col['gym_room']]
# (at gym/pool the pass-2 rule cannot tell: its known fail, today's bar, passes it, the pool room being dull. A stricter form,
# against the MORE colourful room's M, is reported beside it: there today's bar fails and a room against itself passes)
hi = max(rooms, key=lambda r: r['M'])
strict = lambda j: 'PASS' if j['M'] >= 0.8 * hi['M'] and j['S'] >= 0.8 * min(r['S'] for r in rooms) else 'FAIL'
col.update(strict_today=strict(col['today_bar']), strict_shut=strict(col['drawn_shut']), strict_open=strict(col['drawn_open']), strict_known_pass=strict(col['gym_room']),
           ratio_M_to_gym={k: round(col[k]['M'] / col['gym_room']['M'], 2) for k in ['today_bar', 'drawn_shut', 'drawn_open']}, ratio_M_to_pool={k: round(col[k]['M'] / col['pool_room']['M'], 2) for k in ['today_bar', 'drawn_shut', 'drawn_open']})
col.update(verdict_today=verdict(col['today_bar'], rooms), verdict_shut=verdict(col['drawn_shut'], rooms), verdict_open=verdict(col['drawn_open'], rooms), known_pass_room_vs_itself=verdict(col['gym_room'], rooms),
           null_gym_today_vs_drawn_M=round(abs(stats(t[lo])['M'] - col['gym_room']['M']), 2))
res['colour'] = col
print('COLOUR', {k: v for k, v in col.items()})
# CURVES and THE BALL CHECK
B = json.load(open(BC))
cur = {}
for name, ol in B['outlines'].items():
    r = curvecheck.check_polyline(np.array(ol['P']), ol['closed'], name=name); cur[name] = {k: r[k] for k in ['kinks', 'jumps', 'breaks', 'min_radius', 'length', 'kinks_at']}
tf = dict((x, y) for x, y in B['todayFront']); fr = dict((x, y) for x, y in B['shut']['front'])
res['curves'] = cur
for k, v in cur.items(): print('CURVE', k, v)
seg = lambda a, b: [(x, tf.get(x), fr.get(x)) for x in sorted(fr) if a <= x <= b]
ceil = {}
for name, a, b in [('landing (deck, 80)', 55, 107), ('lockers (deck, 80)', 111, 167), ('bench (floor)', 225, 245), ('bench end and left kerb', 247, 281), ('throat (footbath, open)', 283, 317), ('right kerb', 319, 357), ('shower tongue', 359, 443)]:
    S = [(x, ty, dy) for x, ty, dy in seg(a, b) if dy is not None]
    ceil[name] = dict(x=[a, b], today=[min((q[1] for q in S if q[1] is not None), default=None), max((q[1] for q in S if q[1] is not None), default=None)], drawn=[min(q[2] for q in S), max(q[2] for q in S)],
                      mean_shift=round(float(np.mean([q[2] - (q[1] if q[1] is not None and q[1] > 2000 else 2027) for q in S])), 1))
res['ceiling'] = ceil; res['ball'] = {k: B[k] for k in ['selfTest', 'places', 'knownFail', 'knownPass']}
for st in ['shut', 'open']: res['ball'][st] = {k: B[st][k] for k in ['pool', 'gymFloor', 'gymDeck']}
res['ball']['v3'] = {k: ({kk: vv for kk, vv in v.items() if kk != 'cells'} if isinstance(v, dict) else v) for k, v in B.get('v3', {}).items() if k != 'placesAt'} if 'v3' in B else None
res['ball']['rails'] = B['open']['rails']; res['ball']['ropeFirstClash'] = B['open']['rope']['firstClash']; res['ball']['ropeRide'] = B['open']['rope']['ride']
for k, v in ceil.items(): print('CEILING', k, v)
# the strip of the gym's floor its ball gives up (the drawn ceiling below today's line, 2027), x step 2, the throat aside
# (columns where today's scan finds no room, a part of today's standing over the whole strip, e.g. the rope's trunk at x 55-63,
#  are left out: there the ball goes no further up today, so the drawing takes nothing from it)
xs2 = [x for x in sorted(fr) if fr[x] is not None and tf.get(x) is not None and not (283 <= x <= 317)]
base = lambda x: max(2027, tf.get(x) or 2027)        # (today: the physics' line, or a part of today's standing lower)
area = sum(max(0, fr[x] - base(x)) * 2 for x in xs2); deep = max((fr[x] - base(x), x) for x in xs2)
res['strip'] = dict(area=int(area), width=2 * len(xs2), pct=round(100 * area / (520 * 1000), 2), mean=round(area / (2 * len(xs2)), 1), deepest=round(deep[0], 1), deepest_x=deep[1])
# the border's depth along the table: the outlines, and the lifeguard's chair's turned footprint (its numbers from organic.js)
oy = [p[1] for ol in B['outlines'].values() for p in ol['P']]
mch = re.search(r"chair: \{ x: ([0-9.]+), y: ([0-9.]+), h0: [0-9.]+, seat: [0-9.]+, w: ([0-9.]+), d: ([0-9.]+), turn: (-?[0-9.]+)", open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'organic.js')).read())
cx, cy, cw, cd, ct = [float(v) for v in mch.groups()]; import math
ext = (cw / 2 + 4 + 4.6) * abs(math.sin(math.radians(ct))) + (cd / 2 + 4 + 4.6) * abs(math.cos(math.radians(ct)))   # (its feet: splayed 4, 4.6 round)
res['span'] = [round(min(min(oy), cy - ext), 1), round(max(max(oy), cy + ext), 1)]
import subprocess
AS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../lacerta')
src = lambda f: open(os.path.join(AS, f)).read()
res['grep'] = dict(y0_play=len(re.findall(r'ROOMS\[[0-9a-z.]*\]\.y0', src('play.js'))), y0_r3d=len(re.findall(r'ROOMS\[[0-9a-z.]*\]\.y0', src('render3d.js'))),
                   lit_play=len(re.findall(r'[^0-9.](?:1000|2000|3000)[^0-9]', src('play.js'))), lit_r3d=len(re.findall(r'[^0-9.](?:1000|2000|3000)[^0-9]', src('render3d.js'))))
print('STRIP', res['strip'], 'SPAN', res['span'], 'GREP', res['grep'])
json.dump(res, open(OUT, 'w'), indent=1)
