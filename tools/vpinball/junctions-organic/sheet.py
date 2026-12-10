# The organic gym/pool junction's sheet (junction-organic, 2026-12-10), in the junction sheets' style (sheets.py, pass 1):
#   python3 sheet.py <renders dir> <notes.json> <out.jpg>
# Row 1, the junction camera (the gym's game camera raised to centre the join; rows 290-990 of its 780 x 1328 picture):
# today | drawn shut | drawn opening | drawn open, the ball going up; the phone (390 x 844) as the ball climbs, down the side.
# Row 2: the arrival in the pool (the pool's game camera, centred on y 1800), today | drawn; the rope's hatch close, shut,
# opening, open; the poolside close. Row 3: the notes (the numbers).
import json, sys
from PIL import Image, ImageDraw, ImageFont
R, NOTES, OUT = sys.argv[1:4]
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
CW, CH, LH, G = 780, 700, 46, 24
ph = 2 * (CH + LH) - LH; pw = round(780 * (ph - LH) / 1688)
W = 4 * CW + pw + 6 * G
# the notes' height first
tmp = ImageDraw.Draw(Image.new('RGB', (10, 10))); colw = (W - 2 * G - (len(N['cols']) - 1) * 40) // len(N['cols'])
nh = max(sum(44 if i == 0 else 34 for i, _ in enumerate([c['head']])) + 34 * len(wrap(tmp, c['text'], fr(25), colw)) for c in N['cols']) + 30
Hh = 130 + 2 * (CH + LH) + G + nh + G
S = Image.new('RGB', (W, Hh), BG); d = ImageDraw.Draw(S)
d.text((G, 26), N['title'], font=fb(48), fill=INK); d.text((G, 84), N['sub'], font=fr(26), fill=SOFT)
def panel(img, x, y, label, box=None, size=(CW, CH), col=INK):
    im = Image.open(img).convert('RGB') if isinstance(img, str) else img
    if box: im = im.crop(box)
    im = im.resize(size, Image.LANCZOS); S.paste(im, (x, y + LH)); d.text((x, y + 8), label, font=fb(27), fill=col)
y1 = 130; x = G
for f, lab in N['row1']:
    panel(f'{R}/{f}', x, y1, lab, (0, 290, 780, 990)); x += CW + G
panel(f'{R}/j0-organic-phone-phone.png', x, y1, N['phoneLabel'], None, (pw, ph - LH))
y2 = y1 + CH + LH + G; x = G
for f, lab in N['row2']:
    panel(f'{R}/{f}', x, y2, lab, (0, 150, 780, 850)); x += CW + G
# the hatch, three states, side by side in one panel
tri = Image.new('RGB', (780, 700), BG)
for k, s in enumerate(['shut', 'opening', 'open']):
    im = Image.open(f'{R}/hatch-{s}.png').convert('RGB').crop((150, 160, 630, 1160)).resize((256, 533), Image.LANCZOS); tri.paste(im, (k * 262, 0))
    dd = ImageDraw.Draw(tri); dd.text((k * 262 + 8, 545), s, font=fb(30), fill=ACC)
dd.text((8, 600), N['hatchNote'], font=fr(24), fill=SOFT)
panel(tri, x, y2, 'Close: the rope\'s hatch, shut, opening, open', None, (CW, CH)); x += CW + G
LF, LL, LB = N.get('last', ['lookM.png', 'Close: the footbath, the bench, the shower', [0, 330, 780, 1030]])
panel(f'{R}/{LF}', x, y2, LL, tuple(LB))
y3 = y2 + CH + LH + G; x = G
for c in N['cols']:
    d.text((x, y3), c['head'], font=fb(30), fill=ACC); yy = y3 + 44
    for ln in wrap(d, c['text'], fr(25), colw): d.text((x, yy), ln, font=fr(25), fill=INK); yy += 34
    x += colw + 40
S.save(OUT, quality=88); print(OUT, S.size)
