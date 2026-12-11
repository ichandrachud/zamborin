# The organic gym/pool junction's sheet, v3 (junction-organic, 2026-12-11), in the junction sheets' style (sheets.py, pass 1):
#   python3 sheet.py <renders dir> <notes.json> <out.jpg> [<route pixels.json>]
# v3 redraws only the way up (the border is v2's, approved). Row 1, the junction camera (the gym's game camera raised to
# centre the join; rows 270-1050 of its 780 x 1328 picture, so the ROPE cup, the hatch and the arrival lid are all in):
# today | v3 shut (the whole route in view) | v3 opening | v3 open, the ball carried up; the phone shut (390 x 844) down the
# side. Row 2: the arrival in the pool | the route traced and numbered on the shut picture | the one block (the hatch: shut,
# opening, open) | the carrier (the cradle in the cup; the cradle carrying the ball). Row 3: the notes (the numbers).
# (v2's sheet: this file at ff7486c.)
import json, sys
from PIL import Image, ImageDraw, ImageFont
R, NOTES, OUT = sys.argv[1:4]
ROUTE = json.load(open(sys.argv[4])) if len(sys.argv) > 4 else None
BG = (14, 19, 27); INK = (240, 236, 226); SOFT = (170, 178, 190); ACC = (233, 180, 58)
fb = lambda n: ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Bold.ttf', n)
fr = lambda n: ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial.ttf', n)
N = json.load(open(NOTES))
def wrap(d, text, font, w):
    out = []
    for para in text.split('\n'):
        line = ''
        for word in para.split(' '):
            t = (line + ' ' + word).strip()
            if d.textlength(t, font=font) <= w: line = t
            else: out.append(line); line = word
        out.append(line)
    return out
CW, CH, LH, G = 780, 780, 46, 24
BOX = (0, 270, 780, 1050)
ph = 2 * (CH + LH) - LH; pw = round(780 * (ph - LH) / 1688)
W = 4 * CW + pw + 6 * G
tmp = ImageDraw.Draw(Image.new('RGB', (10, 10))); colw = (W - 2 * G - (len(N['cols']) - 1) * 40) // len(N['cols'])
nh = max(44 + 34 * len(wrap(tmp, c['text'], fr(25), colw)) for c in N['cols']) + 30
Hh = 130 + 2 * (CH + LH) + G + nh + G
S = Image.new('RGB', (W, Hh), BG); d = ImageDraw.Draw(S)
d.text((G, 26), N['title'], font=fb(48), fill=INK); d.text((G, 84), N['sub'], font=fr(26), fill=SOFT)
def panel(img, x, y, label, box=None, size=(CW, CH), col=INK):
    im = Image.open(img).convert('RGB') if isinstance(img, str) else img
    if box: im = im.crop(box)
    im = im.resize(size, Image.LANCZOS); S.paste(im, (x, y + LH)); d.text((x, y + 8), label, font=fb(27), fill=col)
y1 = 130; x = G
for f, lab in N['row1']:
    panel(f'{R}/{f}', x, y1, lab, BOX); x += CW + G
panel(f'{R}/{N["phone"]}', x, y1, N['phoneLabel'], None, (pw, ph - LH))
y2 = y1 + CH + LH + G; x = G
f, lab, box = N['arrival']; panel(f'{R}/{f}', x, y2, lab, tuple(box)); x += CW + G
# THE ROUTE, traced on the shut picture: the ball's path (solid: in the open, cup to hatch; dashed: under the pool's floor),
# numbered where each step happens. The picture is dimmed a little so the trace reads.
if ROUTE:
    im = Image.open(f'{R}/{N["routeOn"]}').convert('RGB').crop(BOX)
    im = Image.blend(im, Image.new('RGB', im.size, (10, 14, 20)), 0.35); dd = ImageDraw.Draw(im)
    P = [(px - BOX[0], py - BOX[1]) for px, py in ROUTE['px']]; k3 = ROUTE['hatch']
    def poly(pts, w, fill, dash=None):
        if not dash: dd.line(pts, fill=fill, width=w, joint='curve'); return
        acc, on = 0.0, True
        for (ax, ay), (bx, by) in zip(pts, pts[1:]):
            L = ((bx - ax) ** 2 + (by - ay) ** 2) ** 0.5; t = 0.0
            while t < L:
                step = min(dash - acc, L - t); x0, y0 = ax + (bx - ax) * t / L, ay + (by - ay) * t / L; x1_, y1_ = ax + (bx - ax) * (t + step) / L, ay + (by - ay) * (t + step) / L
                if on: dd.line([(x0, y0), (x1_, y1_)], fill=fill, width=w)
                t += step; acc += step
                if acc >= dash - 1e-6: acc, on = 0.0, not on
    poly(P[:k3 + 1], 13, (20, 14, 6)); poly(P[:k3 + 1], 7, ACC)
    poly(P[k3:], 11, (20, 14, 6), 16); poly(P[k3:], 6, (140, 236, 245), 16)
    # the arrow at the end of each stretch
    def arrow(a, b, colr):
        import math
        ang = math.atan2(b[1] - a[1], b[0] - a[0]); L = 20
        pts = [b, (b[0] - L * math.cos(ang - 0.45), b[1] - L * math.sin(ang - 0.45)), (b[0] - L * math.cos(ang + 0.45), b[1] - L * math.sin(ang + 0.45))]
        dd.polygon(pts, fill=colr, outline=(20, 14, 6))
    arrow(P[k3 - 2], P[k3], ACC); arrow(P[-3], P[-1], (140, 236, 245))
    for n, (i, txt, side) in enumerate(ROUTE['steps']):
        cx, cy = P[i]; r = 24
        dd.ellipse([cx - r, cy - r, cx + r, cy + r], fill=ACC, outline=(20, 14, 6), width=4)
        dd.text((cx, cy + 1), str(n + 1), font=fb(30), fill=(20, 14, 6), anchor='mm')
        tw = dd.textlength(txt, font=fb(26)); lx = cx + r + 12 if side > 0 else cx - r - 12 - tw - 16; ly = cy - 18
        dd.rounded_rectangle([lx, ly, lx + tw + 16, ly + 38], 8, fill=(10, 14, 20)); dd.text((lx + 8, ly + 5), txt, font=fb(26), fill=INK)
    panel(im, x, y2, N['routeLabel'], None, (CW, CH), ACC); x += CW + G
# the one block: the hatch, three states, side by side in one panel
tri = Image.new('RGB', (780, 780), BG); dd = ImageDraw.Draw(tri)
for k, s in enumerate(['shut', 'opening', 'open']):
    im = Image.open(f'{R}/hatch-{s}.png').convert('RGB').crop((150, 160, 630, 1160)).resize((256, 533), Image.LANCZOS); tri.paste(im, (k * 262, 0))
    dd.text((k * 262 + 8, 545), s, font=fb(30), fill=ACC)
for i, ln in enumerate(wrap(dd, N['hatchNote'], fr(24), 760)): dd.text((8, 600 + 32 * i), ln, font=fr(24), fill=SOFT)
panel(tri, x, y2, N['hatchLabel'], None, (CW, CH)); x += CW + G
# the carrier: the cradle in the cup (shut), and carrying the ball up the wall
duo = Image.new('RGB', (780, 780), BG); dd = ImageDraw.Draw(duo)
for k, (f, box, lab) in enumerate(N['carrier']):
    im = Image.open(f'{R}/{f}').convert('RGB').crop(tuple(box)); im = im.resize((386, round(386 * im.height / im.width)), Image.LANCZOS)
    duo.paste(im, (k * 394, 0)); dd.text((k * 394 + 8, im.height + 10), lab, font=fb(26), fill=ACC)
    hh = im.height
for i, ln in enumerate(wrap(dd, N['carrierNote'], fr(24), 760)): dd.text((8, hh + 56 + 32 * i), ln, font=fr(24), fill=SOFT)
panel(duo, x, y2, N['carrierLabel'], None, (CW, CH))
y3 = y2 + CH + LH + G; x = G
for c in N['cols']:
    d.text((x, y3), c['head'], font=fb(30), fill=ACC); yy = y3 + 44
    for ln in wrap(d, c['text'], fr(25), colw): d.text((x, yy), ln, font=fr(25), fill=INK); yy += 34
    x += colw + 40
S.save(OUT, quality=88); print(OUT, S.size)
